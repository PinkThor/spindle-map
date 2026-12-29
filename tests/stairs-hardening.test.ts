import { describe, expect, test } from "bun:test";
import {
  hardenStairTopology,
  isStairBannedRoom,
  isStairCoreRoom,
  sharedWall,
} from "../src/core/floorplanLayout.ts";
import { layoutVariant } from "../src/core/isoLayout.ts";
import type { VariantDef } from "../src/core/schema.ts";
import { repairGeneratedVariant } from "../src/backend/ai/generator.ts";
import { validateVariant } from "../src/core/validation.ts";

function variant(partial: Partial<VariantDef>): VariantDef {
  return {
    schemaVersion: 1,
    id: "stairs_test",
    slotId: "slot_test",
    name: "Stairs test",
    floors: [
      { z: 0, name: "Ground" },
      { z: 1, name: "Upper" },
    ],
    rooms: [],
    anchors: [],
    doors: [],
    stairs: [],
    ...partial,
  };
}

function overlapping(a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }): boolean {
  const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return ox > 0.001 && oy > 0.001;
}

function overlapRatio(wedge: { x: number; y: number; w: number; h: number }, room: { x: number; y: number; w: number; h: number }): number {
  const ox = Math.max(0, Math.min(wedge.x + wedge.w, room.x + room.w) - Math.max(wedge.x, room.x));
  const oy = Math.max(0, Math.min(wedge.y + wedge.h, room.y + room.h) - Math.max(wedge.y, room.y));
  return (ox * oy) / (wedge.w * wedge.h);
}

function assertCleanTopology(v: VariantDef): void {
  const byId = new Map(v.rooms.map((room) => [room.id, room]));
  for (const stair of v.stairs) {
    const from = byId.get(stair.fromRoomId);
    const to = byId.get(stair.toRoomId);
    expect(from).toBeDefined();
    expect(to).toBeDefined();
    if (!from || !to) continue;
    expect(from.floor ?? 0).not.toBe(to.floor ?? 0);
    if (stair.kind !== "elevator") {
      expect(Math.abs((from.floor ?? 0) - (to.floor ?? 0))).toBe(1);
    }
    expect(isStairBannedRoom(from)).toBe(false);
    expect(isStairBannedRoom(to)).toBe(false);
    expect(isStairCoreRoom(from) || isStairCoreRoom(to)).toBe(true);
  }
  // Every consecutive floor pair is connected, and every stair component has
  // at most one room per floor (the condition the solver needs to stack it).
  const floors = [...new Set(v.rooms.map((room) => room.floor ?? 0))].sort((a, b) => a - b);
  for (let index = 0; index < floors.length - 1; index += 1) {
    const lower = floors[index]!;
    const upper = floors[index + 1]!;
    expect(
      v.stairs.some((stair) => {
        const a = byId.get(stair.fromRoomId)?.floor ?? 0;
        const b = byId.get(stair.toRoomId)?.floor ?? 0;
        return (a === lower && b === upper) || (a === upper && b === lower);
      }),
    ).toBe(true);
  }
  const visited = new Set<string>();
  for (const stair of v.stairs) {
    if (visited.has(stair.fromRoomId)) continue;
    const component = new Set<string>([stair.fromRoomId, stair.toRoomId]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const candidate of v.stairs) {
        if (
          (component.has(candidate.fromRoomId) || component.has(candidate.toRoomId)) &&
          (!component.has(candidate.fromRoomId) || !component.has(candidate.toRoomId))
        ) {
          component.add(candidate.fromRoomId);
          component.add(candidate.toRoomId);
          changed = true;
        }
      }
    }
    for (const roomId of component) visited.add(roomId);
    const floorsSeen = new Map<number, string>();
    for (const roomId of component) {
      const floor = byId.get(roomId)?.floor ?? 0;
      if (floorsSeen.has(floor) && floorsSeen.get(floor) !== roomId) {
        throw new Error(`stair component has two rooms on floor ${floor}: ${floorsSeen.get(floor)}, ${roomId}`);
      }
      floorsSeen.set(floor, roomId);
    }
  }
}

describe("stair topology hardening", () => {
  test("splits a shared landing so two stairs from different rooms stack cleanly", () => {
    const source = variant({
      rooms: [
        { id: "entrance", name: "Entrance Hall", role: "entry", size: "large", floor: 0, sizeOverride: { w: 4, h: 3 } },
        { id: "service_corridor", name: "Service Corridor", role: "hall", size: "medium", floor: 0, sizeOverride: { w: 4, h: 2 } },
        { id: "upper_landing", name: "First Floor Landing", role: "hall", size: "large", floor: 1, sizeOverride: { w: 5, h: 3 } },
        { id: "upper_bed", name: "Bedroom", role: "sleep", size: "medium", floor: 1 },
      ],
      stairs: [
        { id: "main", fromRoomId: "entrance", toRoomId: "upper_landing", kind: "stairs" },
        { id: "service", fromRoomId: "service_corridor", toRoomId: "upper_landing", kind: "stairs" },
      ],
    });
    const hardened = hardenStairTopology(source);
    expect(hardened.stairs).toHaveLength(2);
    assertCleanTopology(hardened);
    const upperEndpoints = new Set(
      hardened.stairs.map((stair) => {
        const from = hardened.rooms.find((room) => room.id === stair.fromRoomId)!;
        return (from.floor ?? 0) === 1 ? stair.fromRoomId : stair.toRoomId;
      }),
    );
    expect(upperEndpoints.size).toBe(2);
    const layout = layoutVariant(hardened);
    for (const stair of hardened.stairs) {
      const from = layout.rooms.find((room) => room.room.id === stair.fromRoomId)!;
      const to = layout.rooms.find((room) => room.room.id === stair.toRoomId)!;
      expect(Math.abs(from.x + from.w / 2 - (to.x + to.w / 2))).toBeLessThan(0.001);
      expect(Math.abs(from.y + from.h / 2 - (to.y + to.h / 2))).toBeLessThan(0.001);
    }
  });

  test("reroutes a stair out of wet/private rooms and adds missing floor transitions", () => {
    const source = variant({
      floors: [
        { z: 0, name: "Ground" },
        { z: 1, name: "Upper" },
        { z: 2, name: "Attic" },
      ],
      rooms: [
        { id: "kitchen", name: "Kitchen", role: "kitchen", size: "medium", floor: 0 },
        { id: "ground_hall", name: "Hall", role: "hall", size: "medium", floor: 0 },
        { id: "bedroom", name: "Bedroom", role: "sleep", size: "medium", floor: 1 },
        { id: "upper_hall", name: "Landing", role: "hall", size: "medium", floor: 1 },
        { id: "attic", name: "Attic Store", role: "storage", size: "small", floor: 2 },
      ],
      stairs: [
        { id: "bad", fromRoomId: "kitchen", toRoomId: "bedroom", kind: "stairs" },
      ],
    });
    const hardened = hardenStairTopology(source);
    assertCleanTopology(hardened);
    expect(hardened.stairs.some((stair) => stair.fromRoomId === "kitchen" || stair.toRoomId === "kitchen")).toBe(false);
    expect(hardened.stairs.some((stair) => stair.fromRoomId === "bedroom" || stair.toRoomId === "bedroom")).toBe(false);
    expect(validateVariant(repairGeneratedVariant(source)).ok).toBe(true);
  });

  test("hardens a generated variant so every stair has a visible, aligned wedge", () => {
    const source = variant({
      rooms: [
        { id: "entry", name: "Entry", role: "entry", size: "small", floor: 0 },
        { id: "kitchen", name: "Kitchen", role: "kitchen", size: "medium", floor: 0 },
        { id: "upper_bed", name: "Bedroom", role: "sleep", size: "medium", floor: 1 },
        { id: "upper_bath", name: "Bath", role: "bath", size: "small", floor: 1 },
      ],
      links: undefined,
      stairs: [{ id: "bad", fromRoomId: "kitchen", toRoomId: "upper_bed", kind: "stairs" }],
    } as Partial<VariantDef>);
    const repaired = repairGeneratedVariant(source);
    assertCleanTopology(repaired);
    const layout = layoutVariant(repaired);
    expect(repaired.stairs.length).toBeGreaterThan(0);
    for (const stair of repaired.stairs) {
      if (stair.kind !== "stairs") continue;
      const from = layout.rooms.find((room) => room.room.id === stair.fromRoomId)!;
      const to = layout.rooms.find((room) => room.room.id === stair.toRoomId)!;
      const wedge = layout.wedges.find((candidate) => candidate.stairId === stair.id)!;
      expect(wedge).toBeDefined();
      expect(overlapRatio({ x: wedge.x, y: wedge.y, w: wedge.w, h: wedge.d }, from)).toBeCloseTo(1, 3);
      expect(overlapRatio({ x: wedge.x, y: wedge.y, w: wedge.w, h: wedge.d }, to)).toBeCloseTo(1, 3);
    }
  });
});

describe("stair wedge placement", () => {
  test("stair wedges avoid door swing clearance and stay out of the middle of a room", () => {
    const source = variant({
      rooms: [
        { id: "lower_hall", name: "Lower Hall", role: "hall", size: "large", floor: 0, sizeOverride: { w: 6, h: 5 } },
        { id: "lower_living", name: "Living Room", role: "living", size: "medium", floor: 0, links: [{ to: "lower_hall", relation: "east_of" }] },
        { id: "upper_hall", name: "Upper Hall", role: "hall", size: "large", floor: 1, sizeOverride: { w: 6, h: 5 } },
        { id: "upper_bed", name: "Bedroom", role: "sleep", size: "medium", floor: 1, links: [{ to: "upper_hall", relation: "east_of" }] },
      ],
      doors: [
        { id: "d_lower", aRoomId: "lower_hall", bRoomId: "lower_living", state: "open" },
        { id: "d_upper", aRoomId: "upper_hall", bRoomId: "upper_bed", state: "open" },
      ],
      stairs: [{ id: "st", fromRoomId: "lower_hall", toRoomId: "upper_hall", kind: "stairs" }],
    });
    const layout = layoutVariant(source);
    const wedge = layout.wedges[0]!;
    for (const door of layout.doors) {
      const center = { x: door.center.x - 0.475, y: door.center.y - 0.475, w: 0.95, h: 0.95 };
      expect(overlapping({ x: wedge.x, y: wedge.y, w: wedge.w, h: wedge.d }, center)).toBe(false);
    }
    const hall = layout.rooms.find((room) => room.room.id === "lower_hall")!;
    // Not parked in the central walking area.
    const middle = {
      x: hall.x + hall.w / 2 - wedge.w / 2,
      y: hall.y + hall.h / 2 - wedge.d / 2,
      w: wedge.w,
      h: wedge.d,
    };
    expect(overlapping({ x: wedge.x, y: wedge.y, w: wedge.w, h: wedge.d }, middle)).toBe(false);
    // Flush with a wall.
    const gap = Math.min(
      wedge.x - hall.x,
      hall.x + hall.w - (wedge.x + wedge.w),
      wedge.y - hall.y,
      hall.y + hall.h - (wedge.y + wedge.d),
    );
    expect(gap).toBeCloseTo(0.08, 4);
  });

  test("corridor stairs leave a clear 0.75-unit walking lane", () => {
    const source = variant({
      rooms: [
        { id: "lower_corridor", name: "Main Corridor", role: "hall", size: "large", floor: 0, sizeOverride: { w: 7, h: 2 } },
        { id: "lower_room", name: "Store", role: "storage", size: "small", floor: 0, links: [{ to: "lower_corridor", relation: "south_of" }] },
        { id: "upper_corridor", name: "Upper Corridor", role: "hall", size: "large", floor: 1, sizeOverride: { w: 7, h: 2 } },
        { id: "upper_room", name: "Store", role: "storage", size: "small", floor: 1, links: [{ to: "upper_corridor", relation: "south_of" }] },
      ],
      doors: [
        { id: "d1", aRoomId: "lower_corridor", bRoomId: "lower_room", state: "open" },
        { id: "d2", aRoomId: "upper_corridor", bRoomId: "upper_room", state: "open" },
      ],
      stairs: [{ id: "st", fromRoomId: "lower_corridor", toRoomId: "upper_corridor", kind: "stairs" }],
    });
    const layout = layoutVariant(source);
    const hall = layout.rooms.find((room) => room.room.id === "lower_corridor")!;
    const wedge = layout.wedges[0]!;
    const clear = 0.75;
    const leavesTopOrBottom =
      wedge.y + wedge.d <= hall.y + hall.h - clear + 0.001 ||
      wedge.y >= hall.y + clear - 0.001;
    expect(leavesTopOrBottom).toBe(true);
    expect(wedge.x).toBeGreaterThanOrEqual(hall.x);
    expect(wedge.x + wedge.w).toBeLessThanOrEqual(hall.x + hall.w);
  });

  test("a smaller upper hall still contains the full stair footprint", () => {
    const source = variant({
      rooms: [
        { id: "lower_corridor", name: "Main Corridor", role: "hall", size: "large", floor: 0, sizeOverride: { w: 6, h: 2 } },
        { id: "upper_hall", name: "Upper Landing", role: "hall", size: "large", floor: 1, sizeOverride: { w: 4, h: 2 } },
      ],
      stairs: [{ id: "st", fromRoomId: "lower_corridor", toRoomId: "upper_hall", kind: "stairs" }],
    });
    const layout = layoutVariant(source);
    const upper = layout.rooms.find((room) => room.room.id === "upper_hall")!;
    const lower = layout.rooms.find((room) => room.room.id === "lower_corridor")!;
    const wedge = layout.wedges[0]!;
    expect(wedge).toBeDefined();
    expect(overlapRatio({ x: wedge.x, y: wedge.y, w: wedge.w, h: wedge.d }, upper)).toBeCloseTo(1, 3);
    expect(overlapRatio({ x: wedge.x, y: wedge.y, w: wedge.w, h: wedge.d }, lower)).toBeCloseTo(1, 3);
    // Both rooms share the same center after the solver stacks the shaft.
    expect(lower.x + lower.w / 2).toBeCloseTo(upper.x + upper.w / 2, 9);
    expect(lower.y + lower.h / 2).toBeCloseTo(upper.y + upper.h / 2, 9);
  });
});

describe("stair core isolation", () => {
  test("re-seats an isolated upper core room against its same-floor linked neighbour", () => {
    const source = variant({
      floors: [
        { z: 0, name: "Ground" },
        { z: 1, name: "Upper" },
      ],
      rooms: [
        { id: "entry", name: "Entry", role: "entry", size: "medium", floor: 0, zone: "public", sizeOverride: { w: 6, h: 5 } },
        { id: "stair_a", name: "Public Stair", role: "hall", size: "medium", floor: 0, zone: "circulation", sizeOverride: { w: 4, h: 3 }, links: [{ to: "entry", relation: "east_of" }] },
        { id: "stair_b", name: "Service Stair", role: "hall", size: "medium", floor: 0, zone: "circulation", sizeOverride: { w: 4, h: 3 }, links: [{ to: "entry", relation: "south_of" }] },
        { id: "lounge", name: "Lounge", role: "living", size: "large", floor: 0, zone: "public", sizeOverride: { w: 10, h: 7 }, links: [{ to: "entry", relation: "west_of" }] },
        { id: "stair_a_up", name: "Public Stair Upper", role: "hall", size: "medium", floor: 1, zone: "circulation", sizeOverride: { w: 4, h: 3 } },
        { id: "stair_b_up", name: "Service Stair Upper", role: "hall", size: "medium", floor: 1, zone: "circulation", sizeOverride: { w: 4, h: 3 }, links: [{ to: "stair_a_up", relation: "west_of" }] },
        { id: "office", name: "Office", role: "study", size: "medium", floor: 1, zone: "private", sizeOverride: { w: 5, h: 4 }, links: [{ to: "stair_a_up", relation: "east_of" }] },
      ],
      stairs: [
        { id: "s_a", fromRoomId: "stair_a", toRoomId: "stair_a_up", kind: "stairs" },
        { id: "s_b", fromRoomId: "stair_b", toRoomId: "stair_b_up", kind: "stairs" },
      ],
    });
    const layout = layoutVariant(source);
    const upper = layout.rooms.filter((placement) => placement.floor === 1);
    for (const placement of upper) {
      const touches = upper.some(
        (other) => other.room.id !== placement.room.id && sharedWall(placement, other),
      );
      expect(touches, placement.room.id).toBe(true);
    }
  });
});
