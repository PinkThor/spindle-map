import { describe, expect, test } from "bun:test";
import { repairGeneratedVariant } from "../src/backend/ai/generator.ts";
import {
  createGreatHouseVariant,
  createLoftVariant,
  createStudioVariant,
} from "../src/core/fixtures.ts";
import {
  connectKitchenToDining,
  sharedWall,
} from "../src/core/floorplanLayout.ts";
import { layoutVariant, type IsoLayout } from "../src/core/isoLayout.ts";
import type { VariantDef } from "../src/core/schema.ts";
import { validateVariant } from "../src/core/validation.ts";

function roomsReachableFromEntry(layout: IsoLayout, variant: VariantDef): Set<string> {
  const roomById = new Map(layout.rooms.map((room) => [room.room.id, room]));
  const adjacency = new Map<string, Set<string>>();
  const connect = (a: string, b: string) => {
    if (!adjacency.has(a)) adjacency.set(a, new Set());
    if (!adjacency.has(b)) adjacency.set(b, new Set());
    adjacency.get(a)!.add(b);
    adjacency.get(b)!.add(a);
  };
  for (const door of layout.doors) connect(door.aId, door.bId);
  for (const stair of variant.stairs ?? []) connect(stair.fromRoomId, stair.toRoomId);
  const entry =
    layout.rooms.find((room) => room.room.role === "entry") ?? layout.rooms[0];
  if (!entry) return new Set();
  const seen = new Set([entry.room.id]);
  const queue = [entry.room.id];
  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const next of adjacency.get(current) ?? []) {
      if (seen.has(next) || !roomById.has(next)) continue;
      seen.add(next);
      queue.push(next);
    }
  }
  return seen;
}

function denseCorridorVariant(): VariantDef {
  const rooms: VariantDef["rooms"] = [
    { id: "entry", name: "Entry", role: "entry", size: "medium", floor: 0 },
    {
      id: "hall",
      name: "Hall",
      role: "hall",
      size: "medium",
      floor: 0,
      links: [{ to: "entry", relation: "north_of" }],
    },
  ];
  for (let index = 0; index < 6; index += 1) {
    rooms.push({
      id: `room${index}`,
      name: `Room ${index}`,
      role: index % 2 === 0 ? "living" : "study",
      size: "medium",
      floor: 0,
      links: [{ to: "hall", relation: "east_of" }],
    });
  }
  return {
    schemaVersion: 1,
    id: "dense_corridor",
    slotId: "slot",
    name: "Dense corridor",
    floors: [{ z: 0, name: "Ground floor" }],
    rooms,
    anchors: [],
    doors: [],
    stairs: [],
  };
}

describe("Interior layout logic", () => {
  for (const [name, make] of [
    ["studio", createStudioVariant],
    ["loft", createLoftVariant],
    ["great house", createGreatHouseVariant],
  ] as const) {
    test(`${name}: every room is reachable through real door openings`, () => {
      const variant = repairGeneratedVariant(make());
      const layout = layoutVariant(variant);
      const reachable = roomsReachableFromEntry(layout, variant);
      expect(reachable.size).toBe(variant.rooms.length);
      const byId = new Map(layout.rooms.map((room) => [room.room.id, room]));
      for (const door of variant.doors) {
        const a = byId.get(door.aRoomId);
        const b = byId.get(door.bRoomId);
        if (!a || !b || a.floor !== b.floor) continue;
        expect(sharedWall(a, b), `${door.id} (${door.aRoomId}->${door.bRoomId})`).not.toBeNull();
      }
    });
  }

  test("a crowded corridor is repaired so no same-floor link floats away from its target", () => {
    const repaired = repairGeneratedVariant(denseCorridorVariant());
    const layout = layoutVariant(repaired);
    const byId = new Map(layout.rooms.map((room) => [room.room.id, room]));
    let checked = 0;
    for (const room of repaired.rooms) {
      for (const link of room.links ?? []) {
        if (link.relation === "above" || link.relation === "below") continue;
        const a = byId.get(room.id);
        const b = byId.get(link.to);
        if (!a || !b || a.floor !== b.floor) continue;
        checked += 1;
        expect(sharedWall(a, b), `${room.id} -> ${link.to}`).not.toBeNull();
      }
    }
    expect(checked).toBeGreaterThan(0);
    expect(roomsReachableFromEntry(layout, repaired).size).toBe(repaired.rooms.length);
  });

  test("duplicate directional hints stay warnings, not validation failures", () => {
    const variant: VariantDef = {
      schemaVersion: 1,
      id: "duplicate_hints",
      slotId: "slot",
      name: "Duplicate hints",
      floors: [{ z: 0, name: "Ground floor" }],
      rooms: [
        { id: "entry", name: "Entry", role: "entry", size: "small", floor: 0 },
        {
          id: "a",
          name: "A",
          role: "living",
          size: "medium",
          floor: 0,
          links: [{ to: "entry", relation: "east_of" }],
        },
        {
          id: "b",
          name: "B",
          role: "kitchen",
          size: "medium",
          floor: 0,
          links: [{ to: "entry", relation: "east_of" }],
        },
      ],
      anchors: [],
      doors: [],
      stairs: [],
    };
    const layout = layoutVariant(variant);
    expect(layout.warnings.some((warning) => warning.code === "LAYOUT_CONFLICT")).toBe(true);
    expect(validateVariant(variant).ok).toBe(true);
  });

  test("a combined kitchen/dining room never becomes a self-door", () => {
    const variant: VariantDef = {
      schemaVersion: 1,
      id: "combined_room",
      slotId: "slot",
      name: "Combined room",
      floors: [{ z: 0, name: "Ground floor" }],
      rooms: [
        { id: "entry", name: "Entry", role: "entry", size: "small", floor: 0 },
        {
          id: "kitchen_dining",
          name: "Kitchen & Dining",
          role: "dining",
          size: "medium",
          floor: 0,
          links: [{ to: "entry", relation: "east_of" }],
        },
      ],
      anchors: [],
      doors: [],
      stairs: [],
    };
    const linked = connectKitchenToDining(variant);
    expect(linked.doors.some((door) => door.aRoomId === door.bRoomId)).toBe(false);
    expect(
      linked.rooms
        .find((room) => room.id === "kitchen_dining")!
        .links?.some((link) => link.to === "kitchen_dining"),
    ).toBe(false);
    expect(validateVariant(linked).ok).toBe(true);
  });
});
