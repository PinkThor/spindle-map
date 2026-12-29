import { describe, expect, test } from "bun:test";
import { repairGeneratedVariant } from "../src/backend/ai/generator.ts";
import { createStudioVariant } from "../src/core/fixtures.ts";
import {
  exteriorSegments,
  sharedWall,
} from "../src/core/floorplanLayout.ts";
import { layoutVariant } from "../src/core/isoLayout.ts";
import type { VariantDef } from "../src/core/schema.ts";
import { validateVariant } from "../src/core/validation.ts";

function base(partial: Partial<VariantDef>): VariantDef {
  return {
    schemaVersion: 1,
    id: "access_test",
    slotId: "slot_test",
    name: "Access test",
    floors: [{ z: 0, name: "Ground floor" }],
    rooms: [],
    anchors: [],
    doors: [],
    stairs: [],
    ...partial,
  };
}

function reachableByUnlockedDoors(variant: VariantDef): Set<string> {
  const layout = layoutVariant(variant);
  const placed = new Map(layout.rooms.map((placement) => [placement.room.id, placement]));
  const adjacency = new Map<string, Set<string>>();
  const link = (a: string, b: string) => {
    if (!adjacency.has(a)) adjacency.set(a, new Set());
    if (!adjacency.has(b)) adjacency.set(b, new Set());
    adjacency.get(a)!.add(b);
    adjacency.get(b)!.add(a);
  };
  for (const door of variant.doors) {
    if (door.exterior || door.bRoomId === "__exterior__") continue;
    if (door.locked || door.state === "locked") continue;
    const a = placed.get(door.aRoomId);
    const b = placed.get(door.bRoomId);
    if (!a || !b || a.floor !== b.floor || !sharedWall(a, b)) continue;
    link(door.aRoomId, door.bRoomId);
  }
  for (const stair of variant.stairs ?? []) {
    if (!stair.locked) link(stair.fromRoomId, stair.toRoomId);
  }
  const entry =
    variant.rooms.find((room) => room.role === "entry") ?? variant.rooms[0];
  if (!entry) return new Set();
  const seen = new Set([entry.id]);
  const queue = [entry.id];
  for (let head = 0; head < queue.length; head += 1) {
    for (const next of adjacency.get(queue[head]!) ?? []) {
      if (seen.has(next)) continue;
      seen.add(next);
      queue.push(next);
    }
  }
  return seen;
}

describe("exterior access and walkability", () => {
  test("validation accepts an explicit exterior door to __exterior__", () => {
    const variant = createStudioVariant();
    variant.doors.push({
      id: "door_ext_test",
      aRoomId: variant.rooms[0]!.id,
      bRoomId: "__exterior__",
      exterior: true,
      state: "closed",
    });
    const result = validateVariant(variant);
    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
  });

  test("entry and loading bay get exterior doors and the loading bay stays on the perimeter", () => {
    const variant = base({
      rooms: [
        { id: "entry", name: "Entry", role: "entry", size: "medium", floor: 0, zone: "public", sizeOverride: { w: 5, h: 4 } },
        { id: "hall", name: "Hall", role: "hall", size: "medium", floor: 0, zone: "circulation", sizeOverride: { w: 8, h: 2 }, links: [{ to: "entry", relation: "east_of" }] },
        { id: "loading", name: "Loading Bay", role: "storage", size: "medium", floor: 0, zone: "service", sizeOverride: { w: 5, h: 4 }, links: [{ to: "hall", relation: "south_of" }] },
        { id: "store", name: "Stockroom", role: "storage", size: "small", floor: 0, zone: "service", sizeOverride: { w: 3, h: 2 }, links: [{ to: "loading", relation: "east_of" }] },
      ],
    });
    const repaired = repairGeneratedVariant(variant);
    const exteriorDoors = repaired.doors.filter(
      (door) => door.exterior === true || door.bRoomId === "__exterior__",
    );
    expect(exteriorDoors.some((door) => door.aRoomId === "entry")).toBe(true);
    expect(exteriorDoors.some((door) => door.aRoomId === "loading")).toBe(true);
    const layout = layoutVariant(repaired);
    const exteriorRooms = new Set(
      exteriorSegments(layout.rooms).map((segment) => segment.roomId),
    );
    expect(exteriorRooms.has("loading")).toBe(true);
  });

  test("a stockroom behind a kitchen opens onto the safe spine instead of through the kitchen", () => {
    const variant = base({
      rooms: [
        { id: "entry", name: "Entry", role: "entry", size: "medium", floor: 0, zone: "public", sizeOverride: { w: 5, h: 4 } },
        { id: "hall", name: "Hall", role: "hall", size: "medium", floor: 0, zone: "circulation", sizeOverride: { w: 8, h: 2 }, links: [{ to: "entry", relation: "east_of" }] },
        { id: "kitchen", name: "Kitchen", role: "kitchen", size: "medium", floor: 0, zone: "service", sizeOverride: { w: 5, h: 4 }, links: [{ to: "hall", relation: "south_of" }] },
        { id: "store", name: "Stockroom", role: "storage", size: "small", floor: 0, zone: "service", sizeOverride: { w: 3, h: 2 }, links: [{ to: "kitchen", relation: "east_of" }] },
      ],
      doors: [
        { id: "door_entry_hall", aRoomId: "entry", bRoomId: "hall", state: "open" },
        { id: "door_hall_kitchen", aRoomId: "hall", bRoomId: "kitchen", state: "open" },
        { id: "door_kitchen_store", aRoomId: "kitchen", bRoomId: "store", state: "open" },
      ],
    });
    const repaired = repairGeneratedVariant(variant);
    const storeDoors = repaired.doors.filter(
      (door) =>
        (door.aRoomId === "store" || door.bRoomId === "store") &&
        door.bRoomId !== "__exterior__",
    );
    expect(
      storeDoors.some(
        (door) =>
          door.aRoomId === "hall" ||
          door.bRoomId === "hall" ||
          door.aRoomId === "entry" ||
          door.bRoomId === "entry",
      ),
    ).toBe(true);
    expect(reachableByUnlockedDoors(repaired).has("store")).toBe(true);
  });

  test("a locked door that is the only route is unlocked", () => {
    const variant = base({
      rooms: [
        { id: "entry", name: "Entry", role: "entry", size: "medium", floor: 0, zone: "public", sizeOverride: { w: 5, h: 4 } },
        { id: "hall", name: "Hall", role: "hall", size: "medium", floor: 0, zone: "circulation", sizeOverride: { w: 8, h: 2 }, links: [{ to: "entry", relation: "east_of" }] },
        { id: "store", name: "Stockroom", role: "storage", size: "small", floor: 0, zone: "service", sizeOverride: { w: 3, h: 2 }, links: [{ to: "hall", relation: "south_of" }] },
      ],
      doors: [
        { id: "door_entry_hall", aRoomId: "entry", bRoomId: "hall", state: "open" },
        { id: "door_hall_store", aRoomId: "hall", bRoomId: "store", state: "locked", locked: true },
      ],
    });
    const repaired = repairGeneratedVariant(variant);
    const storeDoor = repaired.doors.find(
      (door) =>
        (door.aRoomId === "hall" && door.bRoomId === "store") ||
        (door.aRoomId === "store" && door.bRoomId === "hall"),
    )!;
    expect(storeDoor.locked).not.toBe(true);
    expect(storeDoor.state).not.toBe("locked");
    expect(reachableByUnlockedDoors(repaired).has("store")).toBe(true);
  });

  test("an above link without a stair gets a real stair", () => {
    const variant = base({
      floors: [
        { z: 0, name: "Ground floor" },
        { z: 1, name: "Upper floor" },
      ],
      rooms: [
        { id: "entry", name: "Entry", role: "entry", size: "medium", floor: 0, zone: "public", sizeOverride: { w: 5, h: 4 } },
        { id: "hall", name: "Hall", role: "hall", size: "medium", floor: 0, zone: "circulation", sizeOverride: { w: 8, h: 2 }, links: [{ to: "entry", relation: "east_of" }] },
        { id: "landing", name: "Landing", role: "hall", size: "small", floor: 1, zone: "circulation", sizeOverride: { w: 4, h: 3 }, links: [{ to: "hall", relation: "above" }] },
        { id: "bedroom", name: "Bedroom", role: "sleep", size: "medium", floor: 1, zone: "private", sizeOverride: { w: 5, h: 4 }, links: [{ to: "landing", relation: "east_of" }] },
      ],
      doors: [
        { id: "door_entry_hall", aRoomId: "entry", bRoomId: "hall", state: "open" },
        { id: "door_landing_bedroom", aRoomId: "landing", bRoomId: "bedroom", state: "open" },
      ],
    });
    const repaired = repairGeneratedVariant(variant);
    expect((repaired.stairs ?? []).length).toBeGreaterThan(0);
    expect(reachableByUnlockedDoors(repaired).has("bedroom")).toBe(true);
  });

  test("a living room opens onto an adjacent garden with a door", () => {
    const variant = base({
      rooms: [
        { id: "entry", name: "Entry", role: "entry", size: "medium", floor: 0, zone: "public", sizeOverride: { w: 5, h: 4 } },
        { id: "hall", name: "Hall", role: "hall", size: "medium", floor: 0, zone: "circulation", sizeOverride: { w: 8, h: 2 }, links: [{ to: "entry", relation: "east_of" }] },
        { id: "living", name: "Living Room", role: "living", size: "large", floor: 0, zone: "public", sizeOverride: { w: 8, h: 6 }, links: [{ to: "hall", relation: "south_of" }] },
        { id: "garden", name: "Garden", role: "other", size: "large", floor: 0, zone: "outdoor", sizeOverride: { w: 8, h: 6 }, links: [{ to: "living", relation: "east_of" }] },
      ],
      doors: [
        { id: "door_entry_hall", aRoomId: "entry", bRoomId: "hall", state: "open" },
        { id: "door_hall_living", aRoomId: "hall", bRoomId: "living", state: "open" },
      ],
    });
    const repaired = repairGeneratedVariant(variant);
    expect(
      repaired.doors.some(
        (door) =>
          (door.aRoomId === "living" && door.bRoomId === "garden") ||
          (door.aRoomId === "garden" && door.bRoomId === "living"),
      ),
    ).toBe(true);
  });

  test("an open-ground restroom opens onto the promenade instead of through the cafe", () => {
    const variant = base({
      rooms: [
        { id: "promenade", name: "Promenade", role: "hall", size: "medium", floor: 0, zone: "outdoor", sizeOverride: { w: 8, h: 2 } },
        { id: "lawn", name: "Great Lawn", role: "living", size: "large", floor: 0, zone: "outdoor", sizeOverride: { w: 8, h: 6 }, links: [{ to: "promenade", relation: "north_of" }] },
        { id: "cafe", name: "Kiosk Cafe", role: "kitchen", size: "small", floor: 0, zone: "service", sizeOverride: { w: 2, h: 2 }, links: [{ to: "promenade", relation: "east_of" }] },
        { id: "restrooms", name: "Public Restrooms", role: "bath", size: "small", floor: 0, zone: "service", sizeOverride: { w: 2, h: 2 }, links: [{ to: "cafe", relation: "south_of" }] },
      ],
      doors: [
        { id: "door_promenade_lawn", aRoomId: "promenade", bRoomId: "lawn", state: "open" },
        { id: "door_promenade_cafe", aRoomId: "promenade", bRoomId: "cafe", state: "open" },
        { id: "door_cafe_restrooms", aRoomId: "cafe", bRoomId: "restrooms", state: "open" },
      ],
    });
    const repaired = repairGeneratedVariant(variant, { openSpace: true });
    const restroomDoors = repaired.doors.filter(
      (door) => door.aRoomId === "restrooms" || door.bRoomId === "restrooms",
    );
    expect(
      restroomDoors.some(
        (door) =>
          door.aRoomId === "promenade" ||
          door.bRoomId === "promenade" ||
          door.aRoomId === "lawn" ||
          door.bRoomId === "lawn",
      ),
    ).toBe(true);
  });
});
