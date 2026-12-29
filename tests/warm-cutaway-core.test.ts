import { describe, expect, test } from "bun:test";
import {
  createGreatHouseVariant,
  createLoftVariant,
  createStudioVariant,
} from "../src/core/fixtures.ts";
import {
  connectKitchenToDining,
  doorOpenings,
  exteriorSegments,
  horizontalRelation,
  inferRoomZone,
  isOpenDoor,
  isPrivateRole,
  isSpineRoom,
  isWetName,
  repairCirculation,
  resolveWindows,
  roomFootprintFor,
  sharedWall,
  stairWedges,
} from "../src/core/floorplanLayout.ts";
import { layoutVariant, type IsoLayout } from "../src/core/isoLayout.ts";
import {
  FALLBACK_ARCHETYPES,
  fallbackParts,
  furniturePresets,
  inferFurnitureKind,
  inferFurnitureSpec,
  isKnownFurnitureKind,
  type FallbackArchetype,
} from "../src/core/furnitureKit.ts";
import type { DoorDef, RoomDef, VariantDef, WindowDef } from "../src/core/schema.ts";
import { validateVariant } from "../src/core/validation.ts";

const fixtures: Array<{ name: string; make: () => VariantDef }> = [
  { name: "studio", make: createStudioVariant },
  { name: "loft", make: createLoftVariant },
  { name: "great house", make: createGreatHouseVariant },
  { name: "synthetic manor", make: createManorVariant },
];

type NamedFloorRect = {
  room: { id: string };
  x: number;
  y: number;
  w: number;
  h: number;
  floor: number;
};

function overlappingPairs(rooms: NamedFloorRect[]): string[] {
  const pairs: string[] = [];
  for (let i = 0; i < rooms.length; i += 1) {
    for (let j = i + 1; j < rooms.length; j += 1) {
      const a = rooms[i]!;
      const b = rooms[j]!;
      if (a.floor !== b.floor) continue;
      if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) {
        pairs.push(`${a.room.id} overlaps ${b.room.id}`);
      }
    }
  }
  return pairs;
}

function roomSnapshot(layout: IsoLayout) {
  return layout.rooms.map((room) => ({
    id: room.room.id,
    x: room.x,
    y: room.y,
    w: room.w,
    h: room.h,
    floor: room.floor,
  }));
}

function createManorVariant(): VariantDef {
  return {
    schemaVersion: 1,
    id: "manor_core",
    slotId: "test_slot",
    name: "Core Manor",
    floors: [{ z: 0, name: "Ground floor" }],
    rooms: [
      { id: "front_entry", name: "Front Entry", role: "entry", size: "medium", floor: 0 },
      { id: "drawing_room", name: "Drawing Room", role: "living", size: "large", floor: 0 },
      { id: "dining_room", name: "Dining Room", role: "dining", size: "large", floor: 0 },
      { id: "corridor", name: "Corridor", role: "hall", size: "large", floor: 0 },
      { id: "servants_hall", name: "Servants Hall", role: "hall", size: "medium", floor: 0 },
      { id: "kitchen", name: "Kitchen", role: "kitchen", size: "large", floor: 0 },
      { id: "larder", name: "Larder", role: "storage", size: "small", floor: 0 },
      { id: "scullery", name: "Scullery", role: "other", size: "small", floor: 0 },
      { id: "bath", name: "Bath", role: "bath", size: "small", floor: 0 },
      { id: "study", name: "Study", role: "study", size: "medium", floor: 0 },
      { id: "bedroom", name: "Bedroom", role: "sleep", size: "large", floor: 0 },
      { id: "nursery", name: "Nursery", role: "sleep", size: "small", floor: 0 },
    ],
    anchors: [],
    doors: [],
    stairs: [],
  };
}

/** A minimal public/service pair used to probe kitchen adjacency behaviour. */
function createKitchenDiningVariant(offset?: { x: number; y: number }): VariantDef {
  return {
    schemaVersion: 1,
    id: "kitchen_dining_core",
    slotId: "test_slot",
    name: "Kitchen Dining",
    floors: [{ z: 0, name: "Ground floor" }],
    rooms: [
      { id: "entry", name: "Entry", role: "entry", size: "small", floor: 0 },
      {
        id: "dining",
        name: "Dining Room",
        role: "dining",
        size: "medium",
        floor: 0,
        links: [{ to: "entry", relation: "east_of" }],
      },
      {
        id: "kitchen",
        name: "Kitchen",
        role: "kitchen",
        size: "medium",
        floor: 0,
        links: [{ to: "dining", relation: "south_of" }],
        ...(offset ? { manualLayoutOffset: offset } : {}),
      },
    ],
    anchors: [],
    doors: [{ id: "door_dining_kitchen", aRoomId: "dining", bRoomId: "kitchen", state: "open" }],
    stairs: [],
  };
}

/** Two identical footprints on separate floors, used to check stair alignment. */
function createAlignedStairVariant(): VariantDef {
  return {
    schemaVersion: 1,
    id: "stairs_aligned_core",
    slotId: "test_slot",
    name: "Aligned Stairs",
    floors: [
      { z: 0, name: "Floor 1" },
      { z: 1, name: "Floor 2" },
    ],
    rooms: [
      {
        id: "lower_hall",
        name: "Lower Hall",
        role: "hall",
        size: "large",
        floor: 0,
        sizeOverride: { w: 6, h: 6 },
      },
      {
        id: "upper_hall",
        name: "Upper Hall",
        role: "hall",
        size: "large",
        floor: 1,
        sizeOverride: { w: 6, h: 6 },
      },
    ],
    anchors: [],
    doors: [],
    stairs: [{ id: "stairs_up", fromRoomId: "lower_hall", toRoomId: "upper_hall", kind: "stairs" }],
  };
}

function adjacencyFor(variant: VariantDef): Map<string, Set<string>> {
  const graph = new Map<string, Set<string>>();
  const add = (a: string, b: string) => {
    const from = graph.get(a) ?? new Set<string>();
    from.add(b);
    graph.set(a, from);
    const to = graph.get(b) ?? new Set<string>();
    to.add(a);
    graph.set(b, to);
  };
  for (const door of variant.doors) add(door.aRoomId, door.bRoomId);
  for (const room of variant.rooms) {
    for (const link of room.links ?? []) add(room.id, link.to);
  }
  return graph;
}

function blockedWetRooms(variant: VariantDef): Set<string> {
  return new Set(
    variant.rooms
      .filter((room) => room.role === "kitchen" || room.role === "bath" || isWetName(room))
      .map((room) => room.id),
  );
}

/** BFS over doors and links that refuses to enter kitchens, baths or other wet rooms. */
function safePathAvoidingWetRooms(
  variant: VariantDef,
  fromId: string,
  entryId: string,
): string[] | null {
  const blocked = blockedWetRooms(variant);
  if (blocked.has(fromId)) return null;
  const graph = adjacencyFor(variant);
  const parent = new Map<string, string | null>([[fromId, null]]);
  const queue = [fromId];
  while (queue.length > 0) {
    const current = queue.shift()!;
    if (current === entryId) {
      const path: string[] = [];
      let cursor: string | null = entryId;
      while (cursor !== null) {
        path.push(cursor);
        cursor = parent.get(cursor) ?? null;
      }
      return path.reverse();
    }
    for (const next of graph.get(current) ?? []) {
      if (blocked.has(next) || parent.has(next)) continue;
      parent.set(next, current);
      queue.push(next);
    }
  }
  return null;
}

function windowAxisAndOutward(window: WindowDef): { axis: "x" | "y"; outward: -1 | 1 } {
  const axis = window.wall === "e" || window.wall === "w" ? "x" : "y";
  const outward =
    window.wall === "e" ? 1 : window.wall === "w" ? -1 : window.wall === "s" ? 1 : -1;
  return { axis, outward };
}

function windowWallIsExterior(layout: IsoLayout, window: WindowDef): boolean {
  const room = layout.rooms.find((candidate) => candidate.room.id === window.roomId);
  if (!room) return false;
  const { axis, outward } = windowAxisAndOutward(window);
  return exteriorSegments(layout.rooms).some(
    (segment) =>
      segment.roomId === window.roomId &&
      segment.floor === room.floor &&
      segment.axis === axis &&
      segment.outward === outward,
  );
}

function windowCenterIsExterior(layout: IsoLayout, window: WindowDef): boolean {
  const room = layout.rooms.find((candidate) => candidate.room.id === window.roomId);
  if (!room) return false;
  const { axis, outward } = windowAxisAndOutward(window);
  const offset = window.offset ?? 0.5;
  const along = axis === "x" ? room.y + offset * room.h : room.x + offset * room.w;
  return exteriorSegments(layout.rooms).some(
    (segment) =>
      segment.roomId === window.roomId &&
      segment.floor === room.floor &&
      segment.axis === axis &&
      segment.outward === outward &&
      along >= segment.start - 1e-9 &&
      along <= segment.end + 1e-9,
  );
}

function nonExteriorWindowWalls(layout: IsoLayout): string[] {
  return layout.windows
    .filter((window) => !windowWallIsExterior(layout, window))
    .map((window) => window.id);
}

function nonExteriorWindowCenters(layout: IsoLayout): string[] {
  return layout.windows
    .filter((window) => !windowCenterIsExterior(layout, window))
    .map((window) => window.id);
}

describe("Warm Cutaway core: room packing", () => {
  for (const fixture of fixtures) {
    test(`${fixture.name}: rooms pack without AABB overlap and coordinates are deterministic`, () => {
      const firstVariant = fixture.make();
      const first = layoutVariant(firstVariant);
      const second = layoutVariant(fixture.make());

      expect(first.rooms).toHaveLength(firstVariant.rooms.length);
      expect(overlappingPairs(first.rooms)).toEqual([]);
      expect(roomSnapshot(second)).toEqual(roomSnapshot(first));
      expect(second.warnings).toEqual(first.warnings);
    });
  }

  test("the synthetic manor covers 10+ rooms across public, circulation, service and private zones", () => {
    const manor = createManorVariant();
    expect(manor.rooms.length).toBeGreaterThanOrEqual(10);
    expect(
      [...new Set(manor.rooms.map((room) => inferRoomZone(room)))].sort(),
    ).toEqual(["circulation", "private", "public", "service"]);
    for (const name of [
      "study",
      "bedroom",
      "kitchen",
      "bath",
      "larder",
      "scullery",
      "servants hall",
      "corridor",
    ]) {
      expect(
        manor.rooms.some((room) => room.name.toLowerCase().includes(name)),
        `missing manor room matching "${name}"`,
      ).toBe(true);
    }
  });

  // Known core bug: nearestFree() only checks already-placed rooms, so a
  // snapped room can land on a room that is still waiting in the placement
  // order (the manor's snapped larder overlaps the later bedroom).
  test("a manualLayoutOffset that collides with another room is re-seated with zero overlaps", () => {
    const variant = createManorVariant();
    const base = layoutVariant(createManorVariant());
    const kitchen = base.rooms.find((room) => room.room.id === "kitchen")!;
    const larder = base.rooms.find((room) => room.room.id === "larder")!;
    // Move the larder's base slot exactly onto the kitchen to force a conflict.
    variant.rooms.find((room) => room.id === "larder")!.manualLayoutOffset = {
      x: kitchen.x - larder.x,
      y: kitchen.y - larder.y,
    };
    const layout = layoutVariant(variant);
    expect(overlappingPairs(layout.rooms)).toEqual([]);
    expect(
      layout.warnings.some(
        (warning) => warning.code === "MANUAL_OVERLAP" && warning.roomId === "larder",
      ),
    ).toBe(true);
    expect(layout.rooms).toHaveLength(variant.rooms.length);
    expect(roomSnapshot(layoutVariant(variant))).toEqual(roomSnapshot(layout));
  });
});

describe("Warm Cutaway core: zoning and proportions", () => {
  for (const fixture of fixtures.filter((candidate) => candidate.name !== "synthetic manor")) {
    test(`${fixture.name}: linked rooms on a floor share a wall`, () => {
      const variant = fixture.make();
      for (const room of variant.rooms) delete room.manualLayoutOffset;
      const layout = layoutVariant(variant);
      const byId = new Map(layout.rooms.map((room) => [room.room.id, room]));
      let checked = 0;
      for (const room of variant.rooms) {
        for (const link of room.links ?? []) {
          if (!horizontalRelation(link.relation)) continue;
          const a = byId.get(room.id);
          const b = byId.get(link.to);
          if (!a || !b || a.floor !== b.floor) continue;
          checked += 1;
          expect(sharedWall(a, b), `${room.id} <-> ${link.to}`).not.toBeNull();
        }
      }
      expect(checked).toBeGreaterThan(0);
    });
  }

  for (const fixture of fixtures.filter((candidate) => candidate.name !== "studio")) {
    test(`${fixture.name}: circulation rooms are elongated narrow spines`, () => {
      const layout = layoutVariant(fixture.make());
      const circulation = layout.rooms.filter(
        (room) => inferRoomZone(room.room) === "circulation",
      );
      expect(circulation.length).toBeGreaterThan(0);
      for (const room of circulation) {
        expect(room.w).toBeGreaterThan(room.h);
        expect(room.w).toBeGreaterThanOrEqual(room.h * 2);
      }
    });
  }

  test("corridor footprints stay elongated for small, medium and large rooms", () => {
    const expected: Array<[RoomDef["size"], { w: number; h: number }]> = [
      ["small", { w: 4, h: 2 }],
      ["medium", { w: 6, h: 2 }],
      ["large", { w: 8, h: 2 }],
    ];
    for (const [size, footprint] of expected) {
      const corridor: RoomDef = {
        id: `corridor_${size}`,
        name: "Corridor",
        role: "hall",
        size,
        zone: "circulation",
      };
      expect(roomFootprintFor(corridor)).toEqual(footprint);
    }
  });

  test("kitchen and dining share the requested wall with a real door opening", () => {
    const layout = layoutVariant(createKitchenDiningVariant());
    expect(layout.warnings).toEqual([]);
    const dining = layout.rooms.find((room) => room.room.id === "dining")!;
    const kitchen = layout.rooms.find((room) => room.room.id === "kitchen")!;
    const wall = sharedWall(dining, kitchen);
    expect(wall).not.toBeNull();
    if (!wall) throw new Error("expected the dining room and kitchen to share a wall");
    expect(wall.axis).toBe("y");
    expect(kitchen.y).toBe(dining.y + dining.h);
    expect(kitchen.x).toBeGreaterThanOrEqual(dining.x);
    expect(kitchen.x + kitchen.w).toBeLessThanOrEqual(dining.x + dining.w);

    const placement = layout.doors.find(
      (candidate) => candidate.door.id === "door_dining_kitchen",
    )!;
    expect(placement).toBeDefined();
    expect(placement.wall).toEqual(wall);
    expect(placement.center.y).toBe(placement.wall.at);
    expect(placement.center.x).toBeGreaterThanOrEqual(placement.wall.start);
    expect(placement.center.x).toBeLessThanOrEqual(placement.wall.end);
  });

  test("a colliding kitchen offset snaps clear and reports MANUAL_OVERLAP", () => {
    const variant = createKitchenDiningVariant({ x: 2, y: -1 });
    const layout = layoutVariant(variant);
    expect(layout.warnings.map((warning) => `${warning.code}:${warning.roomId}`)).toEqual([
      "MANUAL_OVERLAP:kitchen",
    ]);
    expect(overlappingPairs(layout.rooms)).toEqual([]);
    expect(layout.rooms).toHaveLength(variant.rooms.length);
  });

  test("repairCirculation restores a safe route to the study that avoids kitchen and bath", () => {
    const variant = createGreatHouseVariant();
    const before = JSON.stringify(variant);
    const originalStudy = variant.rooms.find((room) => room.id === "late_lord_study")!;
    expect(originalStudy.links).toHaveLength(1);

    expect(safePathAvoidingWetRooms(variant, "late_lord_study", "entrance_hall")).toBeNull();

    const repaired = repairCirculation(variant);
    expect(repaired).not.toBe(variant);
    expect(JSON.stringify(variant)).toBe(before);
    expect(
      variant.rooms.find((room) => room.id === "late_lord_study")!.links,
    ).toHaveLength(1);

    const path = safePathAvoidingWetRooms(repaired, "late_lord_study", "entrance_hall");
    expect(path).not.toBeNull();
    expect(path![0]).toBe("late_lord_study");
    expect(path![path!.length - 1]).toBe("entrance_hall");
    const blocked = blockedWetRooms(repaired);
    expect(path!.filter((roomId) => blocked.has(roomId))).toEqual([]);

    const repairedStudy = repaired.rooms.find((room) => room.id === "late_lord_study")!;
    const addedLink = repairedStudy.links![repairedStudy.links!.length - 1]!;
    expect(addedLink.to).toBe("long_corridor");
    expect(isSpineRoom(repaired.rooms.find((room) => room.id === addedLink.to)!)).toBe(true);
  });
});

describe("Warm Cutaway core: stairs", () => {
  test("loft stair wedge is inside the from-room and aligned across the two floors", () => {
    const variant = createLoftVariant();
    const layout = layoutVariant(variant);
    const stairs = variant.stairs.filter((stair) => stair.kind === "stairs");
    expect(layout.wedges).toHaveLength(stairs.length);
    expect(layout.wedges.length).toBeGreaterThan(0);

    const wedge = layout.wedges[0]!;
    const stair = stairs[0]!;
    expect(wedge.stairId).toBe(stair.id);
    expect(wedge.roomId).toBe(stair.fromRoomId);

    const from = layout.rooms.find((room) => room.room.id === stair.fromRoomId)!;
    const to = layout.rooms.find((room) => room.room.id === stair.toRoomId)!;
    expect(wedge.floor).toBe(from.floor);
    expect(wedge.x).toBeGreaterThanOrEqual(from.x);
    expect(wedge.y).toBeGreaterThanOrEqual(from.y);
    expect(wedge.x + wedge.w).toBeLessThanOrEqual(from.x + from.w);
    expect(wedge.y + wedge.d).toBeLessThanOrEqual(from.y + from.h);
    expect(wedge.w).toBeGreaterThan(0);
    expect(wedge.d).toBeGreaterThan(0);
    expect(wedge.hHigh).toBeGreaterThan(wedge.hLow);

    // The same world-space footprint reaches the upper room, proving both
    // floors share one x/y basis rather than separate local coordinates.
    const overlapX =
      Math.min(wedge.x + wedge.w, to.x + to.w) - Math.max(wedge.x, to.x);
    const overlapY =
      Math.min(wedge.y + wedge.d, to.y + to.h) - Math.max(wedge.y, to.y);
    expect(overlapX).toBeGreaterThan(0);
    expect(overlapY).toBeGreaterThan(0);
  });

  test("stair wedge attaches to a perimeter wall and aligns across floors", () => {
    const variant = createAlignedStairVariant();
    const layout = layoutVariant(variant);
    expect(layout.warnings).toEqual([]);
    expect(layout.wedges).toHaveLength(1);
    const wedge = layout.wedges[0]!;
    const from = layout.rooms.find((room) => room.room.id === "lower_hall")!;
    const to = layout.rooms.find((room) => room.room.id === "upper_hall")!;

    // Shared vertical core slot: both landings share one center exactly.
    expect(from.x + from.w / 2).toBeCloseTo(to.x + to.w / 2, 9);
    expect(from.y + from.h / 2).toBeCloseTo(to.y + to.h / 2, 9);
    // Empty upper floor stays over the lower footprint (no cantilever drift).
    expect(to.x).toBeCloseTo(from.x, 9);
    expect(to.y).toBeCloseTo(from.y, 9);
    // The flight is flush against a room perimeter wall, not floating in the
    // middle of the room.
    const wallGap = Math.min(
      wedge.x - from.x,
      from.x + from.w - (wedge.x + wedge.w),
      wedge.y - from.y,
      from.y + from.h - (wedge.y + wedge.d),
    );
    expect(wallGap).toBeCloseTo(0.08, 4);
    expect(wedge.x).toBeGreaterThanOrEqual(from.x);
    expect(wedge.x + wedge.w).toBeLessThanOrEqual(from.x + from.w);
    expect(wedge.y).toBeGreaterThanOrEqual(from.y);
    expect(wedge.y + wedge.d).toBeLessThanOrEqual(from.y + from.h);
    const overlapX =
      Math.min(wedge.x + wedge.w, to.x + to.w) - Math.max(wedge.x, to.x);
    const overlapY =
      Math.min(wedge.y + wedge.d, to.y + to.h) - Math.max(wedge.y, to.y);
    expect(overlapX).toBeGreaterThan(0);
    expect(overlapY).toBeGreaterThan(0);
  });

  test("stair wedge alignment is deterministic and matches layout.wedges", () => {
    const variant = createLoftVariant();
    const first = layoutVariant(variant);
    const second = layoutVariant(createLoftVariant());
    expect(second.wedges).toEqual(first.wedges);
    expect(stairWedges(variant, first.rooms)).toEqual(first.wedges);
  });
});

describe("Warm Cutaway core: exterior-only windows", () => {
  for (const fixture of fixtures) {
    test(`${fixture.name}: every window wall direction matches an exterior segment`, () => {
      const variant = fixture.make();
      const layout = layoutVariant(variant);
      expect(layout.windows.length).toBeGreaterThan(0);
      expect(nonExteriorWindowWalls(layout)).toEqual([]);
      expect(resolveWindows(variant, layout.rooms)).toEqual(layout.windows);
    });
  }

  // Known core bug: auto windows pin offset 0.5 to the whole wall even when the
  // chosen exterior segment only covers part of it. The Great House's
  // long-corridor south window therefore lands on the master-bedchamber wall.
  for (const fixture of fixtures) {
    test(`${fixture.name}: every window center lies on an exterior wall segment`, () => {
      const layout = layoutVariant(fixture.make());
      expect(nonExteriorWindowCenters(layout)).toEqual([]);
    });
  }

  test("explicit interior windows are dropped and explicit exterior flags are preserved", () => {
    const variant = createLoftVariant();
    variant.windows = [
      {
        id: "explicit_entry_w",
        roomId: "l_entry",
        wall: "w",
        offset: 0.5,
        width: 0.4,
        style: "tall",
        frosted: false,
        curtain: false,
      },
      {
        id: "explicit_entry_e_interior",
        roomId: "l_entry",
        wall: "e",
        offset: 0.5,
        width: 0.4,
      },
      {
        id: "explicit_bath_w_frosted",
        roomId: "l_bath",
        wall: "w",
        offset: 0.5,
        width: 0.4,
        style: "bay",
        frosted: true,
        curtain: true,
      },
      {
        id: "explicit_living_s",
        roomId: "l_living",
        wall: "s",
        offset: 0.5,
        width: 0.6,
        style: "wide",
        frosted: true,
        curtain: true,
      },
    ];
    const layout = layoutVariant(variant);
    expect(layout.warnings).toEqual([]);
    expect(layout.windows.find((window) => window.id === "explicit_entry_e_interior")).toBeUndefined();
    expect(
      layout.windows.filter((window) => window.roomId === "l_entry").map((window) => window.id),
    ).toEqual(["explicit_entry_w"]);
    expect(
      layout.windows.filter((window) => window.roomId === "l_bath").map((window) => window.id),
    ).toEqual(["explicit_bath_w_frosted"]);
    expect(
      layout.windows.filter((window) => window.roomId === "l_living").map((window) => window.id),
    ).toEqual(["explicit_living_s"]);
    expect(
      layout.windows.find((window) => window.id === "explicit_bath_w_frosted"),
    ).toMatchObject({ frosted: true, curtain: true, style: "bay", width: 0.4 });
    expect(
      layout.windows.find((window) => window.id === "explicit_living_s"),
    ).toMatchObject({ frosted: true, curtain: true, style: "wide", width: 0.6 });
    expect(nonExteriorWindowCenters(layout)).toEqual([]);
  });

  test("bath windows are frosted and smaller than living windows", () => {
    const layout = layoutVariant(createLoftVariant());
    const bathWindow = layout.windows.find((window) => window.roomId === "l_bath")!;
    const livingWindow = layout.windows.find(
      (window) => window.roomId === "l_living" && window.wall === "s",
    )!;
    expect(bathWindow.frosted).toBe(true);
    expect(bathWindow.style).toBe("small");
    expect(livingWindow.frosted).toBe(false);
    expect(livingWindow.style).toBe("wide");
    expect(bathWindow.width!).toBeLessThan(livingWindow.width!);
  });
});

describe("Warm Cutaway core: dynamic doors", () => {
  for (const fixture of fixtures) {
    test(`${fixture.name}: doorOpenings returns one placement for every door`, () => {
      const variant = fixture.make();
      const layout = layoutVariant(variant);
      const placements = doorOpenings(variant, layout.rooms);
      expect(placements).toHaveLength(variant.doors.length);
      expect(layout.doors).toEqual(placements);
      expect(new Set(placements.map((placement) => placement.door.id))).toEqual(
        new Set(variant.doors.map((door) => door.id)),
      );
      for (const placement of placements) {
        expect(placement.width).toBeGreaterThan(0);
        expect(placement.wall.end - placement.wall.start).toBeGreaterThan(0);
        if (placement.wall.axis === "x") {
          expect(placement.center.x).toBeCloseTo(placement.wall.at, 9);
          expect(placement.center.y).toBeGreaterThanOrEqual(placement.wall.start - 1e-9);
          expect(placement.center.y).toBeLessThanOrEqual(placement.wall.end + 1e-9);
        } else {
          expect(placement.center.y).toBeCloseTo(placement.wall.at, 9);
          expect(placement.center.x).toBeGreaterThanOrEqual(placement.wall.start - 1e-9);
          expect(placement.center.x).toBeLessThanOrEqual(placement.wall.end + 1e-9);
        }
      }
    });
  }

  test("shared-wall door openings use the shared wall axis and midpoint", () => {
    let checked = 0;
    for (const fixture of fixtures) {
      const variant = fixture.make();
      const layout = layoutVariant(variant);
      const byId = new Map(layout.rooms.map((room) => [room.room.id, room]));
      for (const placement of layout.doors) {
        const a = byId.get(placement.aId);
        const b = byId.get(placement.bId);
        if (!a || !b) continue;
        const wall = sharedWall(a, b);
        if (!wall) continue;
        checked += 1;
        expect(placement.wall).toEqual(wall);
        const span = wall.end - wall.start;
        const center =
          wall.axis === "x"
            ? { x: wall.at, y: wall.start + span / 2 }
            : { x: wall.start + span / 2, y: wall.at };
        expect(placement.center).toEqual(center);
        expect(placement.width).toBeCloseTo(
          Math.min(1.1, Math.max(0.7, span * 0.35)),
          9,
        );
      }
    }
    expect(checked).toBeGreaterThan(0);
  });

  test("non-adjacent door pairs fall back to a synthetic wall on the a-room", () => {
    const variant = createGreatHouseVariant();
    variant.rooms.find((room) => room.id === "kitchens")!.manualLayoutOffset = { x: 0, y: 6 };
    const layout = layoutVariant(variant);
    const byId = new Map(layout.rooms.map((room) => [room.room.id, room]));
    const door = variant.doors.find((candidate) => candidate.id === "door_corridor_kitchens")!;
    const a = byId.get(door.aRoomId)!;
    const b = byId.get(door.bRoomId)!;
    expect(sharedWall(a, b)).toBeNull();

    const placement = layout.doors.find((candidate) => candidate.door.id === door.id)!;
    expect(placement).toBeDefined();
    const aCenterX = a.x + a.w / 2;
    const aCenterY = a.y + a.h / 2;
    const bCenterX = b.x + b.w / 2;
    const bCenterY = b.y + b.h / 2;
    const dx = bCenterX - aCenterX;
    const dy = bCenterY - aCenterY;
    if (Math.abs(dy) >= Math.abs(dx)) {
      const south = dy >= 0;
      expect(placement.wall.axis).toBe("y");
      expect(placement.wall.at).toBe(south ? a.y + a.h : a.y);
      expect(placement.wall.start).toBeGreaterThanOrEqual(a.x);
      expect(placement.wall.end).toBeLessThanOrEqual(a.x + a.w);
      expect(placement.center.y).toBe(placement.wall.at);
      expect(placement.center.x).toBeGreaterThanOrEqual(placement.wall.start);
      expect(placement.center.x).toBeLessThanOrEqual(placement.wall.end);
    } else {
      const east = dx >= 0;
      expect(placement.wall.axis).toBe("x");
      expect(placement.wall.at).toBe(east ? a.x + a.w : a.x);
      expect(placement.wall.start).toBeGreaterThanOrEqual(a.y);
      expect(placement.wall.end).toBeLessThanOrEqual(a.y + a.h);
      expect(placement.center.x).toBe(placement.wall.at);
      expect(placement.center.y).toBeGreaterThanOrEqual(placement.wall.start);
      expect(placement.center.y).toBeLessThanOrEqual(placement.wall.end);
    }
  });

  test("a door between two floors is never drawn as a wall opening", () => {
    const variant = createLoftVariant();
    variant.doors.push({
      id: "ld_cross_floor",
      aRoomId: "l_living",
      bRoomId: "l_bedroom",
      state: "open",
    });
    const layout = layoutVariant(variant);
    expect(layout.doors.some((placement) => placement.door.id === "ld_cross_floor")).toBe(
      false,
    );
  });

  test("door state, hinge and locked flags survive doorOpenings", () => {
    const variant = createLoftVariant();
    const states: Record<string, DoorDef["state"]> = {
      ld_entry_living: "open",
      ld_living_kitchen: "closed",
      ld_entry_bath: "locked",
      ld_hall_bedroom: "archway",
      ld_hall_bath: "open",
    };
    for (const door of variant.doors) {
      const state = states[door.id];
      if (!state) throw new Error(`missing test state for ${door.id}`);
      door.state = state;
      if (door.id === "ld_entry_bath" || door.id === "ld_hall_bath") door.locked = true;
    }
    const layout = layoutVariant(variant);
    for (const door of variant.doors) {
      const placement = layout.doors.find((candidate) => candidate.door.id === door.id)!;
      expect(placement.door.state).toBe(door.state);
      expect(Boolean(placement.door.locked)).toBe(Boolean(door.locked));
    }
    const isOpen = (id: string) =>
      isOpenDoor(layout.doors.find((candidate) => candidate.door.id === id)!.door);
    expect(isOpen("ld_entry_living")).toBe(true);
    expect(isOpen("ld_living_kitchen")).toBe(false);
    expect(isOpen("ld_entry_bath")).toBe(false);
    expect(isOpen("ld_hall_bedroom")).toBe(false);
    expect(isOpen("ld_hall_bath")).toBe(false);
  });

  test("repairCirculation never borrows a passage room from another floor", () => {
    const variant: VariantDef = {
      schemaVersion: 1,
      id: "stacked_private",
      slotId: "test_slot",
      name: "Stacked Private",
      floors: [
        { z: 0, name: "Ground floor" },
        { z: 1, name: "Upper floor" },
      ],
      rooms: [
        { id: "entry", name: "Entry", role: "entry", size: "small", floor: 0 },
        { id: "kitchen", name: "Kitchen", role: "kitchen", size: "medium", floor: 1 },
        {
          id: "study",
          name: "Study",
          role: "study",
          size: "small",
          floor: 1,
          links: [{ to: "kitchen", relation: "east_of" }],
        },
      ],
      anchors: [],
      doors: [],
      stairs: [],
    };
    const repaired = repairCirculation(variant);
    expect(repaired.rooms.find((room) => room.id === "study")!.links).toEqual([
      { to: "kitchen", relation: "east_of" },
    ]);
    expect(repaired.doors).toEqual([]);
  });

  test("connectKitchenToDining does not invent a cross-floor serving door", () => {
    const variant: VariantDef = {
      schemaVersion: 1,
      id: "stacked_kitchen",
      slotId: "test_slot",
      name: "Stacked Kitchen",
      floors: [
        { z: 0, name: "Ground floor" },
        { z: 1, name: "Upper floor" },
      ],
      rooms: [
        { id: "entry", name: "Entry", role: "entry", size: "small", floor: 0 },
        { id: "kitchen", name: "Kitchen", role: "kitchen", size: "medium", floor: 0 },
        { id: "dining", name: "Dining Room", role: "dining", size: "medium", floor: 1 },
      ],
      anchors: [],
      doors: [],
      stairs: [],
    };
    const linked = connectKitchenToDining(variant);
    expect(linked.doors).toEqual([]);
    expect(linked.rooms.find((room) => room.id === "kitchen")!.links).toBeUndefined();
  });

  test("repairCirculation adds closed doors for the repaired circulation links", () => {
    const repaired = repairCirculation(createGreatHouseVariant());
    const autoDoors = repaired.doors.filter((door) => door.id.startsWith("auto_door_"));
    expect(autoDoors).toHaveLength(2);
    const studyDoor = autoDoors.find(
      (door) => door.id === "auto_door_late_lord_study_long_corridor",
    )!;
    expect(studyDoor.state).toBe("closed");
    expect([studyDoor.aRoomId, studyDoor.bRoomId].sort()).toEqual([
      "late_lord_study",
      "long_corridor",
    ]);
    const bedchamberDoor = autoDoors.find(
      (door) => door.id === "auto_door_master_bedchamber_long_corridor",
    )!;
    expect(bedchamberDoor.state).toBe("closed");
    expect([bedchamberDoor.aRoomId, bedchamberDoor.bRoomId].sort()).toEqual([
      "long_corridor",
      "master_bedchamber",
    ]);
    expect(
      repaired.doors.filter((door) => !door.id.startsWith("auto_door_")).map((door) => door.id),
    ).toEqual(createGreatHouseVariant().doors.map((door) => door.id));
  });
});

describe("Warm Cutaway core: furniture inference", () => {
  const corePresets: Array<[string, string, string]> = [
    ["sofa", "Sofa", "sofa"],
    ["armchair", "Armchair", "armchair"],
    ["dining_chair", "Dining chair", "dining_chair"],
    ["dining_table", "Dining table", "dining_table"],
    ["desk", "Desk", "desk"],
    ["bed_canopy", "Canopy bed", "bed_canopy"],
    ["wardrobe", "Wardrobe", "wardrobe"],
    ["fridge", "Fridge", "fridge"],
    ["stove", "Stove", "stove"],
    ["hearth_range", "Hearth range", "hearth_range"],
    ["bathtub", "Bathtub", "bathtub"],
    ["sink", "Sink", "sink"],
    ["toilet", "Toilet", "toilet"],
    ["bookshelf", "Bookshelf", "bookshelf"],
    ["fireplace", "Fireplace", "fireplace"],
    ["piano", "Piano", "piano"],
    ["floor_lamp", "Floor lamp", "floor_lamp"],
    ["potted_plant", "Potted plant", "potted_plant"],
  ];

  const fallbackCases: Array<[string, FallbackArchetype]> = [
    ["statue", "pedestal_object"],
    ["portrait", "wall_fixture"],
    ["boiler", "machinery_unit"],
    ["crate", "container_crate"],
    ["fountain", "organic_form"],
    ["tea tray", "surface_clutter"],
    ["trapdoor", "flat_zone"],
  ];

  test("inferFurnitureKind maps core semantic tags and labels to presets", () => {
    for (const [semanticTag, label, expected] of corePresets) {
      const spec = inferFurnitureSpec({ semanticTag, label });
      expect(spec.kind).toBe(expected);
      expect(spec.archetype).toBeUndefined();
      expect(inferFurnitureKind({ semanticTag, label })).toBe(expected);
    }
  });

  test("core preset labels alone resolve to the right presets", () => {
    for (const [, label, expected] of corePresets) {
      expect(inferFurnitureKind({ semanticTag: "fixture", label })).toBe(expected);
    }
  });

  test("every fallback archetype is reachable from a tag or label", () => {
    expect([...FALLBACK_ARCHETYPES].sort()).toEqual(
      fallbackCases.map(([, archetype]) => archetype).sort(),
    );
    for (const [label, archetype] of fallbackCases) {
      const spec = inferFurnitureSpec({ semanticTag: label, label });
      expect(spec.kind).toBe(archetype);
      expect(spec.archetype).toBe(archetype);
      expect(isKnownFurnitureKind(archetype)).toBe(true);
      expect(spec.parts.length).toBeGreaterThanOrEqual(3);
      expect(spec.parts.length).toBeLessThanOrEqual(8);
      expect(spec.parts).toEqual(fallbackParts(archetype));
      for (const part of spec.parts) {
        expect(part.x).toBeGreaterThanOrEqual(0);
        expect(part.y).toBeGreaterThanOrEqual(0);
        expect(part.x + part.w).toBeLessThanOrEqual(1 + 1e-9);
        expect(part.y + part.d).toBeLessThanOrEqual(1 + 1e-9);
      }
    }
  });

  test("explicit furnitureKind overrides tag and label inference", () => {
    expect(
      inferFurnitureKind({ semanticTag: "statue", label: "Statue", furnitureKind: "sofa" }),
    ).toBe("sofa");
    const crate = inferFurnitureSpec({
      semanticTag: "sofa",
      label: "Sofa",
      furnitureKind: "container_crate",
    });
    expect(crate.kind).toBe("container_crate");
    expect(crate.archetype).toBe("container_crate");
    expect(crate.parts).toEqual(fallbackParts("container_crate"));
    expect(
      inferFurnitureKind({ semanticTag: "sofa", label: "Sofa", furnitureKind: "not_a_real_kind" }),
    ).toBe("sofa");
  });

  test("preset parts keep normalized x/y coordinates", () => {
    const kinds = furniturePresets();
    expect(kinds.length).toBeGreaterThanOrEqual(50);
    for (const kind of kinds) {
      const spec = inferFurnitureSpec({ semanticTag: kind, label: kind, furnitureKind: kind });
      expect(spec.kind).toBe(kind);
      expect(spec.footprint.w).toBeGreaterThan(0);
      expect(spec.footprint.d).toBeGreaterThan(0);
      expect(spec.height).toBeGreaterThan(0);
      expect(spec.parts.length).toBeGreaterThanOrEqual(2);
      for (const part of spec.parts) {
        expect(Number.isFinite(part.x)).toBe(true);
        expect(Number.isFinite(part.y)).toBe(true);
        expect(part.x).toBeGreaterThanOrEqual(0);
        expect(part.x).toBeLessThanOrEqual(1);
        expect(part.y).toBeGreaterThanOrEqual(0);
        expect(part.y).toBeLessThanOrEqual(1);
        expect(part.w).toBeGreaterThan(0);
        expect(part.d).toBeGreaterThan(0);
        expect(part.h).toBeGreaterThanOrEqual(0);
      }
    }
  });

  test("container and surface flags describe how each piece is used", () => {
    const cases: Array<[string, string, boolean, boolean]> = [
      ["Sofa", "sofa", true, false],
      ["Wardrobe", "wardrobe", false, true],
      ["Fridge", "fridge", false, true],
      ["Desk", "desk", true, true],
      ["Dining table", "dining_table", true, false],
      ["Trunk", "trunk", false, true],
      ["Sideboard", "sideboard", true, true],
      ["Stove", "stove", false, false],
      ["Rug", "rug", false, false],
    ];
    for (const [label, kind, surface, container] of cases) {
      const spec = inferFurnitureSpec({ semanticTag: kind, label });
      expect(spec.kind).toBe(kind);
      expect(spec.surface).toBe(surface);
      expect(spec.container).toBe(container);
    }
    const crate = inferFurnitureSpec({ semanticTag: "crate", label: "crate" });
    expect(crate.surface).toBe(true);
    expect(crate.container).toBe(true);
    const trapdoor = inferFurnitureSpec({ semanticTag: "trapdoor", label: "trapdoor" });
    expect(trapdoor.surface).toBe(true);
    expect(trapdoor.container).toBe(false);
  });
});

describe("Warm Cutaway core: under-stair anchors", () => {
  test("under-stair anchors stay inside their room and the staircase wedge", () => {
    const variant = createLoftVariant();
    variant.anchors.push(
      {
        id: "l_under_stair_shelf",
        roomId: "l_living",
        label: "Under-stair shelving",
        semanticTag: "shelving",
      },
      {
        id: "l_under_stair_crate",
        roomId: "l_living",
        label: "Storage crate",
        semanticTag: "crate",
        placement: "under_stair",
      },
    );
    const layout = layoutVariant(variant);
    const living = layout.rooms.find((room) => room.room.id === "l_living")!;
    const wedge = layout.wedges.find((candidate) => candidate.roomId === "l_living");
    expect(wedge).toBeDefined();
    expect(layout.warnings).toEqual([]);
    for (const id of ["l_under_stair_shelf", "l_under_stair_crate"]) {
      const placed = layout.anchors.find((candidate) => candidate.anchor.id === id);
      expect(placed).toBeDefined();
      expect(placed!.roomId).toBe("l_living");
      expect(placed!.x).toBeGreaterThanOrEqual(living.x + 0.2);
      expect(placed!.x).toBeLessThanOrEqual(living.x + living.w - 0.2);
      expect(placed!.y).toBeGreaterThanOrEqual(living.y + 0.2);
      expect(placed!.y).toBeLessThanOrEqual(living.y + living.h - 0.2);
      // Under-stair storage is placed inside the tapered staircase footprint.
      expect(placed!.x).toBeGreaterThanOrEqual(wedge!.x);
      expect(placed!.x).toBeLessThanOrEqual(wedge!.x + wedge!.w);
      expect(placed!.y).toBeGreaterThanOrEqual(wedge!.y);
      expect(placed!.y).toBeLessThanOrEqual(wedge!.y + wedge!.d);
    }
  });

  test("no anchor is placed outside its room footprint", () => {
    for (const fixture of fixtures) {
      const layout = layoutVariant(fixture.make());
      for (const anchor of layout.anchors) {
        const room = layout.rooms.find((candidate) => candidate.room.id === anchor.roomId);
        expect(room).toBeDefined();
        expect(anchor.x).toBeGreaterThanOrEqual(room!.x);
        expect(anchor.x).toBeLessThanOrEqual(room!.x + room!.w);
        expect(anchor.y).toBeGreaterThanOrEqual(room!.y);
        expect(anchor.y).toBeLessThanOrEqual(room!.y + room!.h);
      }
    }
  });
});

describe("Warm Cutaway core: contents persistence and validation", () => {
  test("anchor contents survive layoutVariant unchanged", () => {
    const variant = createStudioVariant();
    const desk = variant.anchors.find((anchor) => anchor.id === "s_desk")!;
    desk.contents = ["letter", "quill"];
    const bed = variant.anchors.find((anchor) => anchor.id === "s_bed")!;
    bed.contents = ["spare blanket"];
    const before = JSON.stringify(variant.anchors);
    const layout = layoutVariant(variant);
    expect(JSON.stringify(variant.anchors)).toBe(before);
    expect(
      layout.anchors.find((candidate) => candidate.anchor.id === "s_desk")!.anchor.contents,
    ).toEqual(["letter", "quill"]);
    expect(
      layout.anchors.find((candidate) => candidate.anchor.id === "s_bed")!.anchor.contents,
    ).toEqual(["spare blanket"]);
  });

  test("anchor contents survive repairCirculation unchanged", () => {
    const variant = createGreatHouseVariant();
    variant.anchors.find((anchor) => anchor.id === "anchor_study_desk")!.contents = [
      "ledger",
      "sealed letter",
    ];
    variant.anchors.find((anchor) => anchor.id === "anchor_kitchen_hearth")!.contents = [
      "firewood",
    ];
    const before = JSON.stringify(variant);
    const repaired = repairCirculation(variant);
    expect(JSON.stringify(variant)).toBe(before);
    expect(
      repaired.anchors.find((anchor) => anchor.id === "anchor_study_desk")!.contents,
    ).toEqual(["ledger", "sealed letter"]);
    expect(
      repaired.anchors.find((anchor) => anchor.id === "anchor_kitchen_hearth")!.contents,
    ).toEqual(["firewood"]);
  });

  test("validation accepts contents, furnitureKind, placement, windows, door fields and room zones", () => {
    const variant = createStudioVariant();
    variant.rooms.find((room) => room.id === "s_entry")!.zone = "circulation";
    variant.anchors.push({
      id: "s_wardrobe",
      roomId: "s_sleep",
      label: "Wardrobe",
      semanticTag: "wardrobe",
      furnitureKind: "wardrobe",
      contents: ["linen", "winter coat"],
      placement: "wall",
    });
    variant.windows = [
      {
        id: "win_entry_w",
        roomId: "s_entry",
        wall: "w",
        offset: 0.5,
        width: 0.4,
        style: "tall",
        frosted: false,
        curtain: true,
      },
    ];
    const door = variant.doors[0]!;
    door.state = "archway";
    door.hinge = "b";
    door.exterior = true;

    const result = validateVariant(variant);
    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
    const value = result.value!;
    expect(value.anchors.find((anchor) => anchor.id === "s_wardrobe")).toMatchObject({
      furnitureKind: "wardrobe",
      placement: "wall",
      contents: ["linen", "winter coat"],
    });
    expect(value.windows).toEqual(variant.windows);
    expect(value.doors[0]).toMatchObject({
      state: "archway",
      hinge: "b",
      exterior: true,
    });
    expect(value.rooms.find((room) => room.id === "s_entry")!.zone).toBe("circulation");
  });

  const malformedContents: Array<[string, unknown]> = [
    ["a string instead of an array", "bread"],
    ["a non-string entry", ["ok", 42]],
    ["an empty entry", [""]],
    ["an over-long entry", ["x".repeat(121)]],
    ["more than 64 entries", Array.from({ length: 65 }, () => "item")],
    ["an object instead of an array", { item: "bread" }],
  ];

  for (const [label, contents] of malformedContents) {
    test(`validation rejects malformed contents: ${label}`, () => {
      const variant = createStudioVariant();
      variant.anchors[0]!.contents = contents as string[];
      const result = validateVariant(variant);
      expect(result.ok).toBe(false);
      expect(
        result.errors.some((error) => error.includes("variant.anchors[0].contents")),
      ).toBe(true);
    });
  }
});

describe("Warm Cutaway core: legacy Great House compatibility", () => {
  test("great house keeps revision 17, ids and live manual offsets", () => {
    const variant = createGreatHouseVariant();
    expect(variant.revision).toBe(17);
    expect(variant.id).toBe("variant_great_house_starter");
    expect(variant.slotId).toBe("slot_willford_great_house");
    expect(variant.rooms.map((room) => room.id)).toEqual([
      "entrance_hall",
      "long_corridor",
      "breakfast_room",
      "dining_room",
      "kitchens",
      "late_lord_study",
      "master_bedchamber",
    ]);
    expect(variant.anchors.map((anchor) => anchor.id)).toEqual([
      "anchor_hall_table",
      "anchor_corridor_bench",
      "anchor_breakfast_sideboard",
      "anchor_dining_table",
      "anchor_kitchen_hearth",
      "anchor_study_desk",
      "anchor_bedchamber_bed",
    ]);
    expect(variant.doors.map((door) => door.id)).toEqual([
      "door_hall_corridor",
      "door_corridor_breakfast",
      "door_corridor_dining",
      "door_corridor_kitchens",
      "door_kitchens_study",
      "door_breakfast_bedchamber",
    ]);

    const offsets = new Map(
      variant.rooms.map((room) => [room.id, room.manualLayoutOffset] as const),
    );
    for (const id of [
      "entrance_hall",
      "long_corridor",
      "breakfast_room",
      "dining_room",
      "kitchens",
      "late_lord_study",
    ]) {
      expect(offsets.get(id)).toEqual({ x: 5, y: 4 });
    }
    // The live rev 17 fixture stores the bedchamber offset at (2, 0), not (5, 4).
    expect(offsets.get("master_bedchamber")).toEqual({ x: 2, y: 0 });
  });

  test("great house layers without overlap and stays deterministic", () => {
    const variant = createGreatHouseVariant();
    const layout = layoutVariant(variant);
    expect(layout.rooms).toHaveLength(7);
    expect(overlappingPairs(layout.rooms)).toEqual([]);
    for (const room of layout.rooms) expect(room.floor).toBe(0);
    expect(layout.rooms.map((room) => room.room.id).sort()).toEqual(
      variant.rooms.map((room) => room.id).sort(),
    );
    expect(layout.warnings).toEqual([]);
    const again = layoutVariant(createGreatHouseVariant());
    expect(roomSnapshot(again)).toEqual(roomSnapshot(layout));
    expect(again.warnings).toEqual(layout.warnings);
  });

  test("layoutVariant does not mutate any variant JSON", () => {
    for (const fixture of fixtures) {
      const variant = fixture.make();
      const before = JSON.stringify(variant);
      layoutVariant(variant);
      expect(JSON.stringify(variant)).toBe(before);
    }
  });
});

describe("Warm Cutaway core: door-swing and walkway clearance", () => {
  test("loft door openings stay clear of the under-stair wedge", () => {
    const layout = layoutVariant(createLoftVariant());
    expect(layout.wedges).toHaveLength(1);
    const wedge = layout.wedges[0]!;
    const sameFloorDoors = layout.doors.filter((placement) => {
      const room = layout.rooms.find((candidate) => candidate.room.id === placement.aId);
      return room?.floor === wedge.floor;
    });
    expect(sameFloorDoors.length).toBeGreaterThan(0);
    for (const placement of sameFloorDoors) {
      const insideWedge =
        placement.center.x >= wedge.x &&
        placement.center.x <= wedge.x + wedge.w &&
        placement.center.y >= wedge.y &&
        placement.center.y <= wedge.y + wedge.d;
      expect(insideWedge).toBe(false);
    }
  });
});


describe("Warm Cutaway core: kitchen service link and furniture budget", () => {
  test("kitchen connects directly to dining/breakfast without mutating the source", () => {
    const original = createGreatHouseVariant();
    const snapshot = JSON.stringify(original);
    const linked = connectKitchenToDining(original);
    const kitchen = linked.rooms.find((room) => room.role === "kitchen")!;
    const dining = linked.rooms.find((room) => room.role === "dining")!;
    expect(
      linked.doors.some(
        (door) =>
          (door.aRoomId === kitchen.id && door.bRoomId === dining.id) ||
          (door.bRoomId === kitchen.id && door.aRoomId === dining.id),
      ),
    ).toBe(true);
    expect((kitchen.links ?? []).some((link) => link.to === dining.id)).toBe(true);
    expect(JSON.stringify(original)).toBe(snapshot);
  });

  test("every named preset and fallback stays within 3-8 normalized sub-volumes", () => {
    for (const kind of furniturePresets()) {
      const spec = inferFurnitureSpec({ semanticTag: kind, label: kind, furnitureKind: kind });
      expect(spec.parts.length).toBeGreaterThanOrEqual(3);
      expect(spec.parts.length).toBeLessThanOrEqual(8);
      for (const part of spec.parts) {
        expect(part.x).toBeGreaterThanOrEqual(0);
        expect(part.y).toBeGreaterThanOrEqual(0);
        expect(part.x + part.w).toBeLessThanOrEqual(1.0001);
        expect(part.y + part.d).toBeLessThanOrEqual(1.0001);
      }
    }
    for (const archetype of FALLBACK_ARCHETYPES) {
      const parts = fallbackParts(archetype);
      expect(parts.length).toBeGreaterThanOrEqual(3);
      expect(parts.length).toBeLessThanOrEqual(8);
    }
  });
});
