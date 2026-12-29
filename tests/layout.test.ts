import { describe, expect, test } from "bun:test";
import { createLoftVariant } from "../src/core/fixtures.ts";
import {
  healManualOverlaps,
  layoutVariant,
  sharedWallMidpoint,
  type RoomPlacement,
} from "../src/core/isoLayout.ts";
import type { VariantDef } from "../src/core/schema.ts";

function overlap(a: RoomPlacement, b: RoomPlacement): boolean {
  if (a.floor !== b.floor) return false;
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

describe("isometric layout", () => {
  test("resolves duplicate directional requests deterministically with a conflict warning", () => {
    const variant: VariantDef = {
      schemaVersion: 1,
      id: "conflict",
      slotId: "test",
      name: "Conflict",
      floors: [{ z: 0, name: "Floor 1" }],
      rooms: [
        { id: "entry", name: "Entry", role: "entry", size: "small", floor: 0 },
        {
          id: "a_room",
          name: "A Room",
          role: "living",
          size: "medium",
          floor: 0,
          links: [{ to: "entry", relation: "east_of" }],
        },
        {
          id: "b_room",
          name: "B Room",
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
    expect(layout.rooms).toHaveLength(3);
    expect(layout.warnings.some((warning) => warning.code === "LAYOUT_CONFLICT")).toBe(true);
    expect(layout.warnings.some((warning) => warning.roomId === "b_room")).toBe(true);
    for (let i = 0; i < layout.rooms.length; i += 1) {
      for (let j = i + 1; j < layout.rooms.length; j += 1) {
        expect(overlap(layout.rooms[i]!, layout.rooms[j]!)).toBe(false);
      }
    }
    const first = layoutVariant(variant);
    expect(first.rooms.map((room) => [room.room.id, room.x, room.y])).toEqual(
      layout.rooms.map((room) => [room.room.id, room.x, room.y]),
    );
  });

  test("applies manualLayoutOffset after automatic placement", () => {
    const base = layoutVariant(createLoftVariant());
    const adjusted = createLoftVariant();
    adjusted.rooms.find((room) => room.id === "l_kitchen")!.manualLayoutOffset = { x: 2, y: -1 };
    const next = layoutVariant(adjusted);
    const beforePlacement = base.rooms.find((room) => room.room.id === "l_kitchen")!;
    const afterPlacement = next.rooms.find((room) => room.room.id === "l_kitchen")!;
    expect(afterPlacement.x).toBe(beforePlacement.x + 2);
    expect(afterPlacement.y).toBe(beforePlacement.y - 1);
    expect(next.rooms).toHaveLength(base.rooms.length);
  });

  test("healManualOverlaps drops colliding offsets so the warning clears", () => {
    const variant = createLoftVariant();
    const base = layoutVariant(variant);
    const kitchen = base.rooms.find((room) => room.room.id === "l_kitchen")!;
    const living = base.rooms.find((room) => room.room.id === "l_living")!;
    variant.rooms.find((room) => room.id === "l_kitchen")!.manualLayoutOffset = {
      x: Math.round(living.x - kitchen.x),
      y: Math.round(living.y - kitchen.y),
    };
    const colliding = layoutVariant(variant);
    expect(colliding.warnings.some((warning) => warning.code === "MANUAL_OVERLAP")).toBe(true);

    const healed = healManualOverlaps(variant);
    expect(healed.changed).toBe(true);
    const next = layoutVariant(healed.variant);
    expect(next.warnings.some((warning) => warning.code === "MANUAL_OVERLAP")).toBe(false);
    expect(healed.variant.rooms.find((room) => room.id === "l_kitchen")!.manualLayoutOffset).toBe(
      undefined,
    );
    expect(healManualOverlaps(healed.variant).changed).toBe(false);
  });

  test("infers a floor from an above link when floor is omitted", () => {
    const variant: VariantDef = {
      schemaVersion: 1,
      id: "floors",
      slotId: "test",
      name: "Floors",
      floors: [
        { z: 0, name: "Floor 1" },
        { z: 1, name: "Floor 2" },
      ],
      rooms: [
        { id: "entry", name: "Entry", role: "entry", size: "small", floor: 0 },
        {
          id: "upper",
          name: "Upper",
          role: "sleep",
          size: "small",
          links: [{ to: "entry", relation: "above" }],
        },
      ],
      anchors: [],
      doors: [],
      stairs: [],
    };
    const layout = layoutVariant(variant);
    expect(layout.rooms.find((room) => room.room.id === "upper")!.floor).toBe(1);
  });

  test("finds shared wall midpoints for adjacent rooms", () => {
    const layout = layoutVariant(createLoftVariant());
    const entry = layout.rooms.find((room) => room.room.id === "l_entry")!;
    const living = layout.rooms.find((room) => room.room.id === "l_living")!;
    const midpoint = sharedWallMidpoint(entry, living);
    expect(midpoint).not.toBeNull();
    expect(midpoint!.floor).toBe(0);
    expect(midpoint!.point.x).toBe(entry.x + entry.w);
    expect(midpoint!.point.y).toBeGreaterThanOrEqual(entry.y);
    expect(midpoint!.point.y).toBeLessThanOrEqual(entry.y + entry.h);
  });

  test("keeps all expanded floor entries and anchor positions outside degenerate bounds", () => {
    const layout = layoutVariant(createLoftVariant());
    expect(layout.bounds.maxX).toBeGreaterThan(layout.bounds.minX);
    expect(layout.bounds.maxY).toBeGreaterThan(layout.bounds.minY);
    for (const anchor of layout.anchors) {
      expect(Number.isFinite(anchor.point.x)).toBe(true);
      expect(Number.isFinite(anchor.point.y)).toBe(true);
    }
  });
});
