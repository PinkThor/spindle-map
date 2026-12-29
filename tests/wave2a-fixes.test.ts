import { describe, expect, test } from "bun:test";
import {
  auditFurnitureLayout,
  resolveFurnitureInstances,
} from "../src/core/furnitureLayout.ts";
import {
  repairCirculation,
  stairWedges,
} from "../src/core/floorplanLayout.ts";
import { layoutVariant } from "../src/core/isoLayout.ts";
import type { AnchorDef, RoomDef, VariantDef } from "../src/core/schema.ts";
import {
  detectBriefScope,
  interiorProgramFor,
  repairGeneratedVariant,
} from "../src/backend/ai/generator.ts";
import { roomLabelWordSets } from "../src/frontend/canvas/warmRenderer.ts";
import { evaluateInteriorQuality } from "../scripts/interior_lab/critic.ts";

function variant(rooms: RoomDef[], anchors: AnchorDef[] = []): VariantDef {
  return {
    schemaVersion: 1,
    id: "wave2a_test",
    slotId: "wave2a_slot",
    name: "Wave 2A test",
    floors: [{ z: 0, name: "Ground floor" }],
    rooms,
    anchors,
    doors: [],
    stairs: [],
  };
}

describe("Fix 1: thin door-to-centre walk corridor", () => {
  test("a multi-door room keeps wall-snapped furniture while blocking only the walk path", () => {
    const layoutVariantDef: VariantDef = {
      ...variant([
        {
          id: "lounge",
          name: "Lounge",
          role: "living",
          size: "large",
          floor: 0,
        },
        {
          id: "west_room",
          name: "West Room",
          role: "entry",
          size: "small",
          floor: 0,
          links: [{ to: "lounge", relation: "west_of" }],
        },
        {
          id: "east_room",
          name: "East Room",
          role: "dining",
          size: "small",
          floor: 0,
          links: [{ to: "lounge", relation: "east_of" }],
        },
        {
          id: "south_room",
          name: "South Room",
          role: "kitchen",
          size: "small",
          floor: 0,
          links: [{ to: "lounge", relation: "south_of" }],
        },
      ], [
        { id: "sofa", roomId: "lounge", label: "Sofa", semanticTag: "sofa" },
        { id: "shelf", roomId: "lounge", label: "Bookshelf", semanticTag: "bookshelf" },
        { id: "desk", roomId: "lounge", label: "Writing desk", semanticTag: "desk" },
        { id: "chair", roomId: "lounge", label: "Dining chair", semanticTag: "dining_chair" },
      ]),
    };
    layoutVariantDef.doors = [
      { id: "d_w", aRoomId: "lounge", bRoomId: "west_room", state: "open" },
      { id: "d_e", aRoomId: "lounge", bRoomId: "east_room", state: "open" },
      { id: "d_s", aRoomId: "lounge", bRoomId: "south_room", state: "open" },
    ];
    const layout = layoutVariant(layoutVariantDef);
    const lounge = layout.rooms.find((room) => room.room.id === "lounge")!;
    const loungeDoors = layout.doors.filter(
      (door) => door.aId === "lounge" || door.bId === "lounge",
    );
    expect(loungeDoors.length).toBe(3);
    // The old centre-to-door AABB swallowed most of the lounge floor; with a
    // thin sampled corridor every requested piece still resolves.
    const instances = resolveFurnitureInstances(layout);
    expect(instances).toHaveLength(4);
    for (const instance of instances) {
      expect(instance.room.room.id).toBe("lounge");
      expect(instance.w).toBeGreaterThan(0);
      expect(instance.d).toBeGreaterThan(0);
      expect(instance.x - instance.w / 2).toBeGreaterThanOrEqual(lounge.x - 0.02);
      expect(instance.x + instance.w / 2).toBeLessThanOrEqual(lounge.x + lounge.w + 0.02);
      expect(instance.y - instance.d / 2).toBeGreaterThanOrEqual(lounge.y - 0.02);
      expect(instance.y + instance.d / 2).toBeLessThanOrEqual(lounge.y + lounge.h + 0.02);
    }
    const audit = auditFurnitureLayout(layout, instances);
    expect(audit.issues.filter((issue) => issue.severity === "error")).toEqual([]);
    expect(audit.issues.some((issue) => issue.code === "ROOM_PATH_BLOCKED")).toBe(false);
  });
});

describe("Fix 2: detectBriefScope multi-floor guard", () => {
  test("multi-storey briefs are never clamped to one floor", () => {
    expect(detectBriefScope("A 4-floor hotel with a grand lobby and rooftop bar")).toBeNull();
    expect(detectBriefScope("A 3-storey house with a basement bar and upstairs suite")).toBeNull();
    expect(detectBriefScope("A 2f office with a lobby")).toBeNull();
    expect(detectBriefScope("A duplex with mezzanine and second floor bedrooms")).toBeNull();
  });

  test("explicit single-space framing still clamps", () => {
    expect(detectBriefScope("Only the lobby of a cinema: ticket desk, snack counter and WC")).toBe(
      "lobby",
    );
    expect(detectBriefScope("Just the suite: bedroom, bath and sitting room")).toBe("suite");
    expect(detectBriefScope("A single-floor clinic with reception and two exam rooms")).toBe(
      "floor",
    );
  });

  test("one-to-two floor kinds default to one storey unless stairs are requested", () => {
    for (const kind of ["shop", "cafe", "market"] as const) {
      const location = { kind, scale: "small" as const, category: "commercial" as const };
      expect(interiorProgramFor(location).floors).toBe("1");
      expect(interiorProgramFor(location, "A small shop with stairs to an upstairs stockroom.").floors).toBe(
        "1-2",
      );
    }
    const diner = { kind: "diner", scale: "small", category: "commercial" } as never;
    const salon = { kind: "salon", scale: "small", category: "commercial" } as never;
    expect(interiorProgramFor(diner).floors).toBe("1");
    expect(interiorProgramFor(salon).floors).toBe("1");
  });
});

describe("Fix 3: shared vertical core slots", () => {
  test("two disjoint stair cores align on every floor with zero drift", () => {
    const twoStairVariant: VariantDef = {
      schemaVersion: 1,
      id: "two_stair_core",
      slotId: "slot",
      name: "Two stair core",
      floors: [
        { z: 0, name: "Ground" },
        { z: 1, name: "First" },
        { z: 2, name: "Second" },
      ],
      rooms: [
        { id: "main_hall_0", name: "Main Hall", role: "hall", size: "medium", floor: 0 },
        { id: "main_hall_1", name: "Main Hall", role: "hall", size: "medium", floor: 1 },
        { id: "main_hall_2", name: "Main Hall", role: "hall", size: "medium", floor: 2 },
        { id: "back_hall_0", name: "Back Stair Landing", role: "hall", size: "small", floor: 0 },
        { id: "back_hall_1", name: "Back Stair Landing", role: "hall", size: "small", floor: 1 },
        { id: "back_hall_2", name: "Back Stair Landing", role: "hall", size: "small", floor: 2 },
        { id: "entry", name: "Entry", role: "entry", size: "small", floor: 0 },
      ],
      anchors: [],
      doors: [],
      stairs: [
        { id: "main_01", fromRoomId: "main_hall_0", toRoomId: "main_hall_1", kind: "stairs" },
        { id: "main_12", fromRoomId: "main_hall_1", toRoomId: "main_hall_2", kind: "stairs" },
        { id: "back_01", fromRoomId: "back_hall_0", toRoomId: "back_hall_1", kind: "stairs" },
        { id: "back_12", fromRoomId: "back_hall_1", toRoomId: "back_hall_2", kind: "stairs" },
      ],
    };
    const layout = layoutVariant(twoStairVariant);
    for (const stair of twoStairVariant.stairs) {
      const from = layout.rooms.find((room) => room.room.id === stair.fromRoomId)!;
      const to = layout.rooms.find((room) => room.room.id === stair.toRoomId)!;
      expect(to.x + to.w / 2 - (from.x + from.w / 2)).toBeCloseTo(0, 9);
      expect(to.y + to.h / 2 - (from.y + from.h / 2)).toBeCloseTo(0, 9);
    }
  });
});

describe("Fix 4: stair placement bans", () => {
  test("stair wedges are never drawn inside a kitchen, bath or study", () => {
    for (const bad of ["kitchen", "bath", "study"] as const) {
      const badRoom: VariantDef = {
        schemaVersion: 1,
        id: `bad_stair_${bad}`,
        slotId: "slot",
        name: "Bad stair",
        floors: [
          { z: 0, name: "Ground" },
          { z: 1, name: "Upper" },
        ],
        rooms: [
          { id: "bad", name: bad === "bath" ? "Bath" : bad === "kitchen" ? "Kitchen" : "Study", role: bad, size: "medium", floor: 0 },
          { id: "landing", name: "Landing", role: "hall", size: "small", floor: 1 },
        ],
        anchors: [],
        doors: [],
        stairs: [{ id: "st", fromRoomId: "bad", toRoomId: "landing", kind: "stairs" }],
      };
      const layout = layoutVariant(badRoom);
      expect(stairWedges(badRoom, layout.rooms)).toEqual([]);
      const report = evaluateInteriorQuality(badRoom);
      expect(report.hardFailureTags).toContain("stair_placement");
      expect(report.structurallyValid).toBe(false);
    }
  });
});

describe("Fix 5: spatial spine repair and privacy", () => {
  test("non-residential private rooms connect to the nearest circulation room in the real direction", () => {
    const source: VariantDef = {
      schemaVersion: 1,
      id: "non_residential_spine",
      slotId: "slot",
      name: "Office spine",
      floors: [{ z: 0, name: "Ground" }],
      rooms: [
        { id: "entry", name: "Entrance", role: "entry", size: "small", floor: 0 },
        {
          id: "living",
          name: "Staff Lounge",
          role: "living",
          size: "medium",
          floor: 0,
          links: [{ to: "entry", relation: "south_of" }],
        },
        {
          id: "corridor",
          name: "Corridor",
          role: "hall",
          size: "medium",
          floor: 0,
          links: [{ to: "entry", relation: "east_of" }],
        },
        {
          id: "bedroom",
          name: "Bedroom",
          role: "sleep",
          size: "small",
          floor: 0,
          links: [{ to: "living", relation: "east_of" }],
        },
      ],
      anchors: [],
      doors: [
        { id: "d_entry_living", aRoomId: "entry", bRoomId: "living", state: "open" },
        { id: "d_entry_corridor", aRoomId: "entry", bRoomId: "corridor", state: "open" },
        { id: "d_living_bedroom", aRoomId: "living", bRoomId: "bedroom", state: "open" },
      ],
      stairs: [],
    };
    const repaired = repairCirculation(source, { residential: false });
    const room = repaired.rooms.find((candidate) => candidate.id === "bedroom")!;
    const added = room.links![room.links!.length - 1]!;
    expect(added.to).toBe("corridor");
    expect(["north_of", "south_of", "east_of", "west_of"]).toContain(added.relation);
    expect(
      repaired.doors.some(
        (door) =>
          (door.aRoomId === "entry" && door.bRoomId === "bedroom") ||
          (door.aRoomId === "bedroom" && door.bRoomId === "entry"),
      ),
    ).toBe(false);
    expect(
      repaired.doors.some(
        (door) =>
          (door.aRoomId === "corridor" && door.bRoomId === "bedroom") ||
          (door.aRoomId === "bedroom" && door.bRoomId === "corridor"),
      ),
    ).toBe(true);
  });
});

describe("Fix 6: readable narrow room labels", () => {
  test("label word sets use known abbreviations or a key word, never 2-char chops", () => {
    const kitchen = roomLabelWordSets("Kitchen");
    expect(kitchen.some((stage) => stage.join(" ") === "KITCH")).toBe(true);
    const conservatory = roomLabelWordSets("Conservatory");
    for (const stage of conservatory) {
      for (const token of stage) {
        expect(token.length).toBeGreaterThan(2);
        expect("CONSERVATORY".startsWith(token)).toBe(true);
      }
    }
    const conference = roomLabelWordSets("Conference Room");
    expect(conference.some((stage) => stage.includes("CONF"))).toBe(true);
    for (const stage of conference) {
      for (const token of stage) {
        if (token.length <= 2) expect(["CONF", "BR", "WC"]).toContain(token);
      }
    }
  });
});

describe("Fix 7: zero-LLM fixture backfill and hard/soft separation", () => {
  test("room programs get essential fixtures without deleting or duplicating anchors", () => {
    const base: VariantDef = {
      schemaVersion: 1,
      id: "fixture_backfill",
      slotId: "slot",
      name: "Fixture backfill",
      floors: [{ z: 0, name: "Ground" }],
      rooms: [
        { id: "entry", name: "Entry", role: "entry", size: "small", floor: 0 },
        { id: "bath", name: "Bathroom", role: "bath", size: "small", floor: 0, links: [{ to: "entry", relation: "east_of" }] },
        { id: "kitchen", name: "Kitchen", role: "kitchen", size: "medium", floor: 0, links: [{ to: "entry", relation: "south_of" }] },
        { id: "classroom", name: "Classroom", role: "study", size: "medium", floor: 0, links: [{ to: "entry", relation: "north_of" }] },
        { id: "cafe", name: "Cafe", role: "dining", size: "medium", floor: 0, links: [{ to: "entry", relation: "west_of" }] },
        { id: "bedroom", name: "Bedroom", role: "sleep", size: "medium", floor: 0, links: [{ to: "entry", relation: "south_of" }] },
      ],
      anchors: [
        { id: "existing_toilet", roomId: "bath", label: "Toilet", semanticTag: "toilet" },
      ],
      doors: [
        { id: "d1", aRoomId: "entry", bRoomId: "bath", state: "open" },
        { id: "d2", aRoomId: "entry", bRoomId: "kitchen", state: "open" },
        { id: "d3", aRoomId: "entry", bRoomId: "classroom", state: "open" },
        { id: "d4", aRoomId: "entry", bRoomId: "cafe", state: "open" },
        { id: "d5", aRoomId: "entry", bRoomId: "bedroom", state: "open" },
      ],
      stairs: [],
    };
    const repaired = repairGeneratedVariant(base, { residential: false });
    const roomAnchors = (roomId: string) =>
      repaired.anchors.filter((anchor) => anchor.roomId === roomId);
    expect(repaired.anchors.some((anchor) => anchor.id === "existing_toilet")).toBe(true);
    expect(roomAnchors("bath").filter((anchor) => anchor.label === "Toilet")).toHaveLength(1);
    const bathLabels = roomAnchors("bath").map((anchor) => anchor.label);
    expect(bathLabels).toContain("Sink");
    expect(bathLabels.some((label) => /desk/i.test(label))).toBe(false);
    const kitchenLabels = roomAnchors("kitchen").map((anchor) => anchor.label);
    expect(kitchenLabels).toContain("Counter");
    expect(kitchenLabels).toContain("Sink");
    expect(kitchenLabels).toContain("Stove");
    const classroomLabels = roomAnchors("classroom").map((anchor) => anchor.label);
    expect(classroomLabels).toContain("Desk");
    expect(classroomLabels).toContain("Board");
    const cafeLabels = roomAnchors("cafe").map((anchor) => anchor.label);
    expect(cafeLabels).toContain("Counter");
    expect(cafeLabels).toContain("Table");
    expect(cafeLabels).toContain("Bench");
    expect(roomAnchors("bedroom").map((anchor) => anchor.label)).toContain("Bed");
    // Running the repair again must not duplicate the generated fixtures.
    const again = repairGeneratedVariant(repaired, { residential: false });
    expect(again.anchors.length).toBe(repaired.anchors.length);
  });

  test("soft missing-prop warnings never fail structure scoring", () => {
    const missingChair: VariantDef = {
      schemaVersion: 1,
      id: "museum_gallery",
      slotId: "slot",
      name: "Museum gallery",
      floors: [{ z: 0, name: "Ground" }],
      rooms: [
        { id: "entry", name: "Entry", role: "entry", size: "small", floor: 0 },
        {
          id: "gallery",
          name: "Living Room",
          role: "living",
          size: "large",
          floor: 0,
          links: [{ to: "entry", relation: "east_of" }],
        },
      ],
      anchors: [],
      doors: [{ id: "d1", aRoomId: "entry", bRoomId: "gallery", state: "open" }],
      stairs: [],
    };
    const report = evaluateInteriorQuality(missingChair);
    expect(report.structurallyValid).toBe(true);
    expect(report.hardErrors).toBe(0);
    expect(report.softWarnings).toBeGreaterThan(0);
    expect(report.hardFailureTags).not.toContain("missing_fixture");
    expect(report.softFailureTags).toContain("missing_fixture");
    expect(report.structuralScore).toBe(100);
    expect(report.qualityScore).toBeGreaterThanOrEqual(55);
  });
});

describe("Fix 2b: bidirectional public-venue / open-space brief guards", () => {
  test("venue briefs with upper balconies or stands never clamp to one floor", () => {
    expect(
      detectBriefScope(
        "a massive concert hall with a ground-floor concourse and upper balconies",
      ),
    ).toBeNull();
    expect(
      detectBriefScope("a single grand concourse with two balcony rings and VIP suites"),
    ).toBeNull();
    expect(
      detectBriefScope("grand city stadium with stands, press boxes, and loading dock"),
    ).toBeNull();
    expect(
      detectBriefScope("modern municipal museum with sculpture atrium and archive"),
    ).toBeNull();
  });

  test("open-space briefs never upscale or clamp and stay one floor", () => {
    for (const brief of [
      "an open-air amphitheater in a pocket park with a gazebo",
      "covered plaza with fountain and espresso kiosk",
      "harbor ferry terminal with three covered piers and waiting lounge",
    ]) {
      expect(detectBriefScope(brief)).toBeNull();
    }
    for (const kind of ["park", "plaza", "waterfront", "bridge"] as const) {
      const program = interiorProgramFor(
        { kind, scale: "monumental", category: "park" },
        "An upper balcony and grand multi-level complex",
      );
      expect(program.floors).toBe("1");
      expect(program.openAir).toBe(true);
      expect(program.verticalLinks).toBe("none");
    }
  });

  test("explicit single-floor venue scope still clamps", () => {
    expect(
      detectBriefScope("Only the ground floor of the library: reading hall and stacks"),
    ).toBe("floor");
  });
});
