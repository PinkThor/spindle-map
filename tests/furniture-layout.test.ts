import { describe, expect, test } from "bun:test";
import {
  createGreatHouseVariant,
  createLoftVariant,
  createStudioVariant,
} from "../src/core/fixtures.ts";
import {
  FALLBACK_ARCHETYPES,
  furniturePresets,
  inferFurnitureSpec,
  type FallbackArchetype,
} from "../src/core/furnitureKit.ts";
import {
  auditFurnitureLayout,
  FURNITURE_FOOTPRINT_SCALE,
  resolveFurnitureInstances,
  type FurnitureInstance,
} from "../src/core/furnitureLayout.ts";
import { layoutVariant } from "../src/core/isoLayout.ts";
import type { AnchorDef, VariantDef } from "../src/core/schema.ts";

function singleRoomVariant(
  size: "small" | "medium" | "large",
  anchors: AnchorDef[] = [],
): VariantDef {
  return {
    schemaVersion: 1,
    id: "furniture_test",
    slotId: "furniture_slot",
    name: "Furniture test",
    floors: [{ z: 0, name: "Ground floor" }],
    rooms: [{ id: "room", name: "Room", role: "living", size, floor: 0 }],
    anchors,
    doors: [],
    stairs: [],
  };
}

function twoRoomVariant(): VariantDef {
  return {
    schemaVersion: 1,
    id: "furniture_path_test",
    slotId: "furniture_slot",
    name: "Furniture path test",
    floors: [{ z: 0, name: "Ground floor" }],
    rooms: [
      { id: "a", name: "Room A", role: "entry", size: "small", floor: 0 },
      {
        id: "b",
        name: "Room B",
        role: "living",
        size: "small",
        floor: 0,
        links: [{ to: "a", relation: "east_of" }],
      },
    ],
    anchors: [],
    doors: [{ id: "d_ab", aRoomId: "a", bRoomId: "b", state: "open" }],
    stairs: [],
  };
}

function fakeInstance(
  room: ReturnType<typeof layoutVariant>["rooms"][number],
  x: number,
  y: number,
  w: number,
  d: number,
): FurnitureInstance {
  return {
    anchorId: "fake",
    label: "Test couch",
    spec: inferFurnitureSpec({ semanticTag: "sofa", label: "Sofa" }),
    x,
    y,
    w,
    d,
    floor: room.floor,
    room,
    underStair: false,
  };
}

describe("Furniture layout: resolver", () => {
  for (const [name, make] of [
    ["studio", createStudioVariant],
    ["loft", createLoftVariant],
    ["great house", createGreatHouseVariant],
  ] as const) {
    test(`${name}: every anchor resolves inside its room with no hard audit errors`, () => {
      const variant = make();
      const layout = layoutVariant(variant);
      const instances = resolveFurnitureInstances(layout);
      const audit = auditFurnitureLayout(layout, instances);
      expect(instances).toHaveLength(layout.anchors.length);
      expect(audit.ok).toBe(true);
      expect(audit.issues.filter((issue) => issue.severity === "error")).toEqual([]);
      for (const instance of instances) {
        const room = instance.room;
        expect(instance.x - instance.w / 2).toBeGreaterThanOrEqual(room.x - 0.02);
        expect(instance.x + instance.w / 2).toBeLessThanOrEqual(room.x + room.w + 0.02);
        expect(instance.y - instance.d / 2).toBeGreaterThanOrEqual(room.y - 0.02);
        expect(instance.y + instance.d / 2).toBeLessThanOrEqual(room.y + room.h + 0.02);
        expect(instance.w).toBeGreaterThan(0);
        expect(instance.d).toBeGreaterThan(0);
      }
    });
  }

  test("placement is deterministic for the same layout", () => {
    const layout = layoutVariant(createLoftVariant());
    const first = resolveFurnitureInstances(layout);
    const second = resolveFurnitureInstances(layout);
    expect(
      second.map((instance) => [
        instance.anchorId,
        instance.x,
        instance.y,
        instance.w,
        instance.d,
      ]),
    ).toEqual(
      first.map((instance) => [
        instance.anchorId,
        instance.x,
        instance.y,
        instance.w,
        instance.d,
      ]),
    );
  });

  test("every preset and fallback archetype places in a single room without errors", () => {
    const kinds = [...furniturePresets(), ...FALLBACK_ARCHETYPES];
    for (const kind of kinds) {
      const variant = singleRoomVariant("large", [
        {
          id: "a",
          roomId: "room",
          label: kind.replace(/_/g, " "),
          semanticTag: kind,
          furnitureKind: kind,
        },
      ]);
      const layout = layoutVariant(variant);
      const instances = resolveFurnitureInstances(layout);
      const audit = auditFurnitureLayout(layout, instances);
      expect(audit.ok, kind).toBe(true);
      expect(audit.issues.filter((issue) => issue.severity === "error"), kind).toEqual([]);
      if (instances.length > 0) {
        expect(instances[0]!.w).toBeGreaterThan(0);
        expect(instances[0]!.d).toBeGreaterThan(0);
      }
    }
  });

  test("wall-snapped pieces sit flush when the room has space", () => {
    const variant = singleRoomVariant("large", [
      { id: "sofa", roomId: "room", label: "Sofa", semanticTag: "sofa" },
    ]);
    const layout = layoutVariant(variant);
    const [instance] = resolveFurnitureInstances(layout);
    expect(instance).toBeDefined();
    expect(instance!.spec.wallSnap).toBe(true);
    const room = instance!.room;
    const gap = Math.min(
      Math.abs(instance!.x - instance!.w / 2 - room.x),
      Math.abs(instance!.x + instance!.w / 2 - (room.x + room.w)),
      Math.abs(instance!.y - instance!.d / 2 - room.y),
      Math.abs(instance!.y + instance!.d / 2 - (room.y + room.h)),
    );
    expect(gap).toBeLessThanOrEqual(0.12);
  });

  test("a table is centred in an empty room", () => {
    const variant = singleRoomVariant("large", [
      {
        id: "dining_table",
        roomId: "room",
        label: "Dining table",
        semanticTag: "dining_table",
      },
    ]);
    const layout = layoutVariant(variant);
    const [instance] = resolveFurnitureInstances(layout);
    const room = instance!.room;
    expect(instance!.x).toBeCloseTo(room.x + room.w / 2, 5);
    expect(instance!.y).toBeCloseTo(room.y + room.h / 2, 5);
  });

  test("under-stair furniture is contained by the stair wedge", () => {
    const variant: VariantDef = {
      schemaVersion: 1,
      id: "under_stair_test",
      slotId: "slot",
      name: "Under stair",
      floors: [
        { z: 0, name: "Ground floor" },
        { z: 1, name: "Upper floor" },
      ],
      rooms: [
        { id: "lower_hall", name: "Lower Hall", role: "hall", size: "large", floor: 0 },
        {
          id: "upper_hall",
          name: "Upper Hall",
          role: "hall",
          size: "large",
          floor: 1,
          links: [{ to: "lower_hall", relation: "above" }],
        },
      ],
      anchors: [
        {
          id: "coat_closet",
          roomId: "lower_hall",
          label: "Under-stair coat cupboard",
          semanticTag: "coat_closet",
          placement: "under_stair",
        },
      ],
      doors: [],
      stairs: [
        {
          id: "main_stair",
          fromRoomId: "lower_hall",
          toRoomId: "upper_hall",
          kind: "stairs",
        },
      ],
    };
    const layout = layoutVariant(variant);
    const instances = resolveFurnitureInstances(layout);
    const wedge = layout.wedges[0]!;
    const audit = auditFurnitureLayout(layout, instances);
    expect(wedge).toBeDefined();
    expect(instances).toHaveLength(1);
    const instance = instances[0]!;
    expect(instance.underStair).toBe(true);
    expect(instance.x - instance.w / 2).toBeGreaterThanOrEqual(wedge.x - 0.02);
    expect(instance.x + instance.w / 2).toBeLessThanOrEqual(wedge.x + wedge.w + 0.02);
    expect(instance.y - instance.d / 2).toBeGreaterThanOrEqual(wedge.y - 0.02);
    expect(instance.y + instance.d / 2).toBeLessThanOrEqual(wedge.y + wedge.d + 0.02);
    expect(audit.issues.some((issue) => issue.code === "UNDERSTAIR_OUTSIDE_WEDGE")).toBe(
      false,
    );
  });

  test("tiny rooms clamp furniture and preserve positive dimensions", () => {
    const variant = singleRoomVariant("small", [
      {
        id: "bed",
        roomId: "room",
        label: "Canopy bed",
        semanticTag: "bed",
        furnitureKind: "bed_canopy",
      },
    ]);
    const layout = layoutVariant(variant);
    const instances = resolveFurnitureInstances(layout);
    expect(instances).toHaveLength(1);
    const instance = instances[0]!;
    const room = instance.room;
    const nominalW =
      inferFurnitureSpec({ semanticTag: "bed", label: "Canopy bed", furnitureKind: "bed_canopy" })
        .footprint.w * FURNITURE_FOOTPRINT_SCALE;
    expect(instance.w).toBeGreaterThan(0);
    expect(instance.d).toBeGreaterThan(0);
    expect(instance.w).toBeLessThanOrEqual(nominalW + 1e-9);
    expect(instance.x - instance.w / 2).toBeGreaterThanOrEqual(room.x - 0.02);
    expect(instance.x + instance.w / 2).toBeLessThanOrEqual(room.x + room.w + 0.02);
  });
});

describe("Furniture layout: tester audit", () => {
  test("detects a footprint moved outside its room", () => {
    const variant = singleRoomVariant("medium", [
      { id: "a", roomId: "room", label: "Sofa", semanticTag: "sofa" },
    ]);
    const layout = layoutVariant(variant);
    const [instance] = resolveFurnitureInstances(layout);
    const broken = { ...instance!, x: roomX(instance!) - 1 };
    const audit = auditFurnitureLayout(layout, [broken]);
    expect(audit.issues.some((issue) => issue.code === "OUTSIDE_ROOM")).toBe(true);
    expect(audit.ok).toBe(false);
  });

  test("detects two pieces overlapping in one room", () => {
    const layout = layoutVariant(twoRoomVariant());
    const room = layout.rooms.find((candidate) => candidate.room.id === "a")!;
    const left = fakeInstance(room, room.x + 1, room.y + 1, 0.8, 0.6);
    const right = fakeInstance(room, room.x + 1.2, room.y + 1.1, 0.8, 0.6);
    const audit = auditFurnitureLayout(layout, [left, right]);
    expect(audit.issues.some((issue) => issue.code === "FURNITURE_OVERLAP")).toBe(true);
    expect(audit.ok).toBe(false);
  });

  test("detects furniture blocking a door swing", () => {
    const layout = layoutVariant(twoRoomVariant());
    const door = layout.doors[0]!;
    const room = layout.rooms.find((candidate) => candidate.room.id === door.aId)!;
    const blocker = fakeInstance(room, door.center.x, door.center.y, 0.5, 0.5);
    const audit = auditFurnitureLayout(layout, [blocker]);
    expect(audit.issues.some((issue) => issue.code === "DOOR_CLEARANCE")).toBe(true);
  });

  test("detects furniture that cuts the path between the room and its door", () => {
    const layout = layoutVariant(twoRoomVariant());
    const door = layout.doors[0]!;
    const room = layout.rooms.find((candidate) => candidate.room.id === door.aId)!;
    // A full-height bar across the room separates the centre from the east door.
    const bar = fakeInstance(
      room,
      room.x + room.w * 0.7,
      room.y + room.h / 2,
      0.3,
      room.h - 0.06,
    );
    const audit = auditFurnitureLayout(layout, [bar]);
    expect(audit.issues.some((issue) => issue.code === "ROOM_PATH_BLOCKED")).toBe(true);
    expect(audit.ok).toBe(false);
  });

  test("reports wall-snap drift as a warning, not a hard error", () => {
    const layout = layoutVariant(singleRoomVariant("medium", [
      { id: "a", roomId: "room", label: "Sofa", semanticTag: "sofa" },
    ]));
    const room = layout.rooms[0]!;
    const offWall = fakeInstance(room, room.x + room.w / 2, room.y + room.h / 2, 0.8, 0.6);
    const audit = auditFurnitureLayout(layout, [offWall]);
    const warning = audit.issues.find((issue) => issue.code === "WALL_SNAP");
    expect(warning).toBeDefined();
    expect(warning!.severity).toBe("warning");
  });
});

function roomX(instance: FurnitureInstance): number {
  return instance.room.x;
}
