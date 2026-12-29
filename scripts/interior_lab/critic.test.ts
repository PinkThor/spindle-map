import { describe, expect, test } from "bun:test";
import {
  createGreatHouseVariant,
  createLoftVariant,
  createStudioVariant,
} from "../../src/core/fixtures.ts";
import type { VariantDef } from "../../src/core/schema.ts";
import {
  evaluateInteriorQuality,
  healInteriorVariant,
  layoutAndCritique,
} from "./critic.ts";
import type { CriticReport } from "./types.ts";

function synthetic(partial: Partial<VariantDef>): VariantDef {
  return {
    schemaVersion: 1,
    id: "synthetic",
    slotId: "synthetic_slot",
    name: "Synthetic variant",
    floors: [{ z: 0, name: "Floor 0" }],
    rooms: [],
    anchors: [],
    doors: [],
    stairs: [],
    ...partial,
  };
}

function errorsOf(report: CriticReport) {
  return report.violations.filter((violation) => violation.severity === "error");
}

// ---------------------------------------------------------------------------
// Synthetic bad variants (one per failure family the critic must catch)
// ---------------------------------------------------------------------------

/** A manual offset that pushes a room into its neighbour; the solver snaps it. */
function overlapVariant(): VariantDef {
  return synthetic({
    id: "bad_overlap",
    rooms: [
      { id: "entry", name: "Entry", role: "entry", size: "small", floor: 0 },
      {
        id: "living",
        name: "Living Room",
        role: "living",
        size: "medium",
        floor: 0,
        links: [{ to: "entry", relation: "east_of" }],
        manualLayoutOffset: { x: -1, y: 0 },
      },
    ],
    doors: [{ id: "d1", aRoomId: "entry", bRoomId: "living", state: "open" }],
  });
}

/** Pantry has no link, door, or stair to anything: it is an island. */
function disconnectedVariant(): VariantDef {
  return synthetic({
    id: "bad_disconnected",
    rooms: [
      { id: "entry", name: "Entry", role: "entry", size: "small", floor: 0 },
      {
        id: "living",
        name: "Living Room",
        role: "living",
        size: "medium",
        floor: 0,
        links: [{ to: "entry", relation: "east_of" }],
      },
      { id: "pantry", name: "Pantry", role: "storage", size: "small", floor: 0 },
    ],
    anchors: [
      { id: "a_sofa", roomId: "living", label: "Sofa", semanticTag: "sofa" },
      { id: "a_pantry", roomId: "pantry", label: "Pantry shelf", semanticTag: "pantry_shelves" },
    ],
    doors: [{ id: "d1", aRoomId: "entry", bRoomId: "living", state: "open" }],
  });
}

/** A bathroom with its required toilet/sink plus a conference table. */
function bathroomConferenceVariant(): VariantDef {
  return synthetic({
    id: "bad_bath_conference",
    rooms: [
      { id: "entry", name: "Entry", role: "entry", size: "small", floor: 0 },
      {
        id: "bath",
        name: "Bathroom",
        role: "bath",
        size: "medium",
        floor: 0,
        links: [{ to: "entry", relation: "east_of" }],
      },
    ],
    anchors: [
      { id: "a_toilet", roomId: "bath", label: "Toilet", semanticTag: "toilet" },
      { id: "a_sink", roomId: "bath", label: "Bath sink", semanticTag: "bath_sink" },
      { id: "a_conf", roomId: "bath", label: "Conference table", semanticTag: "conference_table" },
    ],
    doors: [{ id: "d1", aRoomId: "entry", bRoomId: "bath", state: "open" }],
  });
}

/** A classroom with only a teacher's chair: no desks, no board. */
function classroomVariant(): VariantDef {
  return synthetic({
    id: "bad_classroom",
    rooms: [
      { id: "entry", name: "Entry", role: "entry", size: "small", floor: 0 },
      {
        id: "class",
        name: "Classroom",
        role: "other",
        size: "large",
        floor: 0,
        links: [{ to: "entry", relation: "east_of" }],
      },
    ],
    anchors: [{ id: "a_chair", roomId: "class", label: "Teacher's chair", semanticTag: "chair" }],
    doors: [{ id: "d1", aRoomId: "entry", bRoomId: "class", state: "open" }],
  });
}

/** A 1x8 study: the classic hallway masquerading as a room. */
function absurdAspectVariant(): VariantDef {
  return synthetic({
    id: "bad_aspect",
    rooms: [
      { id: "entry", name: "Entry", role: "entry", size: "small", floor: 0 },
      {
        id: "study",
        name: "Study",
        role: "study",
        size: "medium",
        floor: 0,
        links: [{ to: "entry", relation: "east_of" }],
        sizeOverride: { w: 1, h: 8 },
      },
    ],
    anchors: [{ id: "a_desk", roomId: "study", label: "Desk", semanticTag: "desk" }],
    doors: [{ id: "d1", aRoomId: "entry", bRoomId: "study", state: "open" }],
  });
}

/** Floor 0 living is far east; the floor-1 landing sits at the origin. */
function misalignedStairVariant(): VariantDef {
  return synthetic({
    id: "bad_stair",
    floors: [
      { z: 0, name: "Floor 0" },
      { z: 1, name: "Floor 1" },
    ],
    rooms: [
      { id: "entry", name: "Entry", role: "entry", size: "small", floor: 0 },
      {
        id: "hall_a",
        name: "West Hall",
        role: "hall",
        size: "small",
        floor: 0,
        links: [{ to: "entry", relation: "east_of" }],
      },
      {
        id: "hall_b",
        name: "East Hall",
        role: "hall",
        size: "small",
        floor: 0,
        links: [{ to: "entry", relation: "east_of" }],
      },
      { id: "loft_hall", name: "Loft Landing", role: "hall", size: "small", floor: 1 },
    ],
    anchors: [{ id: "a_bench", roomId: "loft_hall", label: "Bench", semanticTag: "bench" }],
    doors: [
      { id: "d1", aRoomId: "entry", bRoomId: "hall_a", state: "open" },
      { id: "d2", aRoomId: "entry", bRoomId: "hall_b", state: "open" },
    ],
    stairs: [
      { id: "st1", fromRoomId: "hall_a", toRoomId: "loft_hall", kind: "stairs" },
      { id: "st2", fromRoomId: "hall_b", toRoomId: "loft_hall", kind: "stairs" },
    ],
  });
}

/** Explicit window on the west (shared) wall of the living room. */
function interiorWindowVariant(): VariantDef {
  return synthetic({
    id: "bad_window",
    rooms: [
      { id: "entry", name: "Entry", role: "entry", size: "small", floor: 0 },
      {
        id: "living",
        name: "Living Room",
        role: "living",
        size: "medium",
        floor: 0,
        links: [{ to: "entry", relation: "east_of" }],
      },
    ],
    anchors: [{ id: "a_sofa", roomId: "living", label: "Sofa", semanticTag: "sofa" }],
    doors: [{ id: "d1", aRoomId: "entry", bRoomId: "living", state: "open" }],
    windows: [{ id: "w_bad", roomId: "living", wall: "w", offset: 0.5, width: 0.4 }],
  });
}

/**
 * Entry -> corridor -> kitchen -> study, with the study reachable only through
 * the kitchen (service). The drawing room is public and lands against the
 * study, so a safe door can heal the missing spine.
 */
function missingSpineVariant(): VariantDef {
  return synthetic({
    id: "bad_spine",
    rooms: [
      { id: "entry", name: "Entry", role: "entry", size: "small", floor: 0 },
      {
        id: "corridor",
        name: "Corridor",
        role: "hall",
        size: "small",
        floor: 0,
        links: [{ to: "entry", relation: "east_of" }],
      },
      {
        id: "kitchen",
        name: "Kitchen",
        role: "kitchen",
        size: "medium",
        floor: 0,
        links: [{ to: "corridor", relation: "east_of" }],
      },
      {
        id: "study",
        name: "Study",
        role: "study",
        size: "medium",
        floor: 0,
        links: [{ to: "kitchen", relation: "north_of" }],
      },
      {
        id: "drawing",
        name: "Drawing Room",
        role: "living",
        size: "medium",
        floor: 0,
        links: [{ to: "corridor", relation: "north_of" }],
      },
    ],
    anchors: [
      { id: "a_desk", roomId: "study", label: "Desk", semanticTag: "desk" },
      { id: "a_sofa", roomId: "drawing", label: "Sofa", semanticTag: "sofa" },
      { id: "a_counter", roomId: "kitchen", label: "Kitchen counter", semanticTag: "kitchen_counter" },
    ],
    doors: [
      { id: "d1", aRoomId: "entry", bRoomId: "corridor", state: "open" },
      { id: "d2", aRoomId: "corridor", bRoomId: "kitchen", state: "open" },
      { id: "d3", aRoomId: "kitchen", bRoomId: "study", state: "open" },
    ],
  });
}

// ---------------------------------------------------------------------------
// Healthy fixtures
// ---------------------------------------------------------------------------

describe("fixtures", () => {
  test("studio and loft pass the hard critic without errors", () => {
    for (const [name, make] of [
      ["studio", createStudioVariant],
      ["loft", createLoftVariant],
    ] as const) {
      const variant = make();
      const report = evaluateInteriorQuality(variant);
      const errors = errorsOf(report);
      expect(errors, `${name}: ${errors.map((error) => error.message).join("; ")}`).toHaveLength(0);
      expect(report.archetypeId).toBe(variant.id);
      expect(report.qualityScore).toBeGreaterThanOrEqual(70);
      expect(report.qualityScore).toBeLessThanOrEqual(100);
      expect(report.metrics.rooms).toBe(variant.rooms.length);
      expect(report.metrics.floors).toBe(variant.floors.length);
      expect(report.metrics.furniture).toBeGreaterThan(0);
      expect(report.metrics.overlapPairs).toBe(0);
      expect(report.metrics.blockedDoors).toBe(0);
      expect(report.metrics.disconnnectedRooms).toBe(0);
      expect(report.metrics.interiorWindows).toBe(0);
      expect(report.metrics.windowSeats).toBeGreaterThan(0);
      expect(report.failureTags).not.toContain("room_overlap");
      expect(report.failureTags).not.toContain("disconnected_room");
      expect(report.failureTags).not.toContain("stair_misaligned");
      expect(report.failureTags).not.toContain("window_on_interior_wall");
      expect(report.failureTags).not.toContain("door_blocked");
      expect(report.failureTags).not.toContain("absurd_aspect");
      expect(report.p10Flags.length).toBeGreaterThan(0);
      expect(report.p10Flags.length).toBeLessThanOrEqual(5);
      expect(report.categoryTags.length).toBeGreaterThan(0);
      expect(report.structurallyValid).toBe(true);
      expect(report.hardErrors).toBe(0);
    }

    const loft = evaluateInteriorQuality(createLoftVariant(), { archetypeId: "loft" });
    expect(loft.archetypeId).toBe("loft");
    // The Loft's stair wedge sits inside the loft landing, so the stair stacks.
    expect(loft.metrics.stairPairs).toBe(1);
    expect(loft.metrics.misalignedStairs).toBe(0);
    // Real furniture-audit warnings from the fixture are surfaced, not hidden.
    expect(loft.failureTags).toContain("missing_fixture");
    expect(loft.violations.some((violation) => violation.code === "missing_fixture")).toBe(true);
    expect(loft.hardFailureTags).not.toContain("missing_fixture");
    expect(loft.softFailureTags).toContain("missing_fixture");
  });

  test("great house exposes its legacy bedchamber break as real findings", () => {
    const variant = createGreatHouseVariant();
    const report = evaluateInteriorQuality(variant);
    expect(report.failureTags).toContain("disconnected_room");
    expect(report.failureTags).toContain("door_missing");
    expect(report.failureTags).toContain("missing_spine");
    expect(report.metrics.disconnnectedRooms).toBe(1);
    expect(report.metrics.overlapPairs).toBe(0);
    expect(report.metrics.interiorWindows).toBe(0);

    const disconnected = report.violations.filter((violation) => violation.code === "disconnected_room");
    expect(disconnected.map((violation) => violation.target)).toEqual(["master_bedchamber"]);
    expect(
      report.violations.some(
        (violation) => violation.code === "door_missing" && violation.target === "door_breakfast_bedchamber",
      ),
    ).toBe(true);
    expect(
      report.violations.some(
        (violation) => violation.code === "missing_spine" && violation.target === "late_lord_study",
      ),
    ).toBe(true);

    // A legacy fixture may fail, but only on the small, documented set of hard
    // faults; it must not look worse than a broken synthetic plan.
    expect(errorsOf(report).length).toBeLessThanOrEqual(3);
    expect(report.qualityScore).toBeLessThan(85);
    expect(report.qualityScore).toBeGreaterThan(50);
    expect(report.failureTags).toContain("dead_space");
    expect(report.metrics.deadSpacePct).toBeGreaterThan(40);
  });

  test("layoutAndCritique returns solver geometry consistent with the scorer", () => {
    const variant = createLoftVariant();
    const critique = layoutAndCritique(variant);
    expect(critique.layout.rooms).toHaveLength(variant.rooms.length);
    expect(critique.instances.length).toBe(critique.report.metrics.furniture);
    expect(critique.audit.anchors).toBe(variant.anchors.length);
    expect(critique.report).toEqual(evaluateInteriorQuality(variant));
    expect(critique.report.structurallyValid).toBe(true);
    expect(critique.report.hardErrors).toBe(0);
    expect(critique.report.softWarnings).toBeGreaterThan(0);
    expect(critique.report.structuralScore).toBeGreaterThanOrEqual(critique.report.qualityScore);
  });
});

// ---------------------------------------------------------------------------
// Synthetic geometry failures
// ---------------------------------------------------------------------------

describe("hard geometry checks", () => {
  test("room overlap is detected and the offending manual offset is healed", () => {
    const variant = overlapVariant();
    const report = evaluateInteriorQuality(variant);
    expect(report.failureTags).toContain("room_overlap");
    expect(report.metrics.overlapPairs).toBeGreaterThanOrEqual(1);
    const overlap = report.violations.find((violation) => violation.code === "room_overlap");
    expect(overlap?.category).toBe("GEOMETRY");
    expect(overlap?.severity).toBe("error");
    expect(overlap?.target).toBe("living");

    const healed = healInteriorVariant(variant);
    expect(healed.actions.some((action) => action.includes("removed manualLayoutOffset"))).toBe(true);
    const after = evaluateInteriorQuality(healed.variant);
    expect(after.failureTags).not.toContain("room_overlap");
    expect(after.metrics.overlapPairs).toBe(0);
  });

  test("disconnected rooms are counted and a shared-wall door heals them", () => {
    const variant = disconnectedVariant();
    const report = evaluateInteriorQuality(variant);
    expect(report.failureTags).toContain("disconnected_room");
    expect(report.metrics.disconnnectedRooms).toBe(1);
    expect(
      report.violations.find((violation) => violation.code === "disconnected_room")?.target,
    ).toBe("pantry");

    const before = JSON.stringify(variant);
    const healed = healInteriorVariant(variant);
    expect(JSON.stringify(variant)).toBe(before); // heal never mutates its input
    expect(
      healed.actions.some(
        (action) => action.startsWith("added circulation door") && action.includes("Pantry"),
      ),
    ).toBe(true);
    const after = evaluateInteriorQuality(healed.variant);
    expect(after.failureTags).not.toContain("disconnected_room");
    expect(after.metrics.disconnnectedRooms).toBe(0);
  });

  test("a 1x8 room raises absurd_aspect from solved dimensions", () => {
    const report = evaluateInteriorQuality(absurdAspectVariant());
    expect(report.failureTags).toContain("absurd_aspect");
    expect(report.metrics.maxAspect).toBeGreaterThan(4);
    const aspect = report.violations.find((violation) => violation.code === "absurd_aspect");
    expect(aspect?.target).toBe("study");
    expect(aspect?.severity).toBe("warning");
    expect(aspect?.message).toContain("6.67");
  });

  test("stairs that do not stack with the arrival room are flagged", () => {
    const report = evaluateInteriorQuality(misalignedStairVariant());
    expect(report.failureTags).toContain("stair_misaligned");
    expect(report.metrics.stairPairs).toBe(2);
    expect(report.metrics.misalignedStairs).toBe(1);
    const stair = report.violations.find((violation) => violation.code === "stair_misaligned");
    expect(stair?.target).toBe("st2");
    expect(stair?.severity).toBe("error");
    expect(stair?.message).toContain("Loft Landing");
    // Conservative heal must leave stair positions alone and say so.
    const healed = healInteriorVariant(misalignedStairVariant());
    expect(healed.actions.some((action) => action.startsWith("skipped stair alignment"))).toBe(true);
    expect(evaluateInteriorQuality(healed.variant).metrics.misalignedStairs).toBe(1);
  });

  test("windows on interior walls are flagged and removed by heal", () => {
    const variant = interiorWindowVariant();
    const report = evaluateInteriorQuality(variant);
    expect(report.failureTags).toContain("window_on_interior_wall");
    expect(report.metrics.interiorWindows).toBe(1);
    const window = report.violations.find((violation) => violation.code === "window_on_interior_wall");
    expect(window?.target).toBe("w_bad");
    expect(window?.severity).toBe("error");

    const healed = healInteriorVariant(variant);
    expect(healed.actions.some((action) => action.startsWith("removed window"))).toBe(true);
    const after = evaluateInteriorQuality(healed.variant);
    expect(after.metrics.interiorWindows).toBe(0);
    expect(after.failureTags).not.toContain("window_on_interior_wall");
  });

  test("a private room reached only through service is a missing spine, and a safe door heals it", () => {
    const variant = missingSpineVariant();
    const report = evaluateInteriorQuality(variant);
    expect(report.failureTags).toContain("missing_spine");
    expect(report.failureTags).not.toContain("disconnected_room");
    const spine = report.violations.find((violation) => violation.code === "missing_spine");
    expect(spine?.target).toBe("study");
    expect(spine?.severity).toBe("error");

    const healed = healInteriorVariant(variant);
    const healAction = healed.actions.find(
      (action) =>
        action.startsWith("added circulation door") &&
        action.includes("Study") &&
        action.includes("Drawing Room"),
    );
    expect(healAction).toBeDefined();
    const after = evaluateInteriorQuality(healed.variant);
    expect(after.failureTags).not.toContain("missing_spine");
  });
});

// ---------------------------------------------------------------------------
// Room <-> fixture ontology
// ---------------------------------------------------------------------------

describe("room/fixture ontology", () => {
  test("a conference table in a bathroom is a wrong fixture", () => {
    const report = evaluateInteriorQuality(bathroomConferenceVariant());
    expect(report.failureTags).toContain("wrong_fixture");
    const wrong = report.violations.filter((violation) => violation.code === "wrong_fixture");
    expect(wrong).toHaveLength(1);
    expect(wrong[0]!.category).toBe("SEMANTIC");
    expect(wrong[0]!.severity).toBe("error");
    expect(wrong[0]!.target).toBe("bath");
    expect(wrong[0]!.message).toContain("Conference table");
    // Toilet and sink are present, so this is not also a missing-fixture case.
    expect(
      report.violations.some(
        (violation) => violation.code === "missing_fixture" && violation.target === "bath",
      ),
    ).toBe(false);
  });

  test("a classroom without desks or a board reports both missing fixtures", () => {
    const report = evaluateInteriorQuality(classroomVariant());
    expect(report.failureTags).toContain("missing_fixture");
    const missing = report.violations.filter(
      (violation) => violation.code === "missing_fixture" && violation.target === "class",
    );
    expect(missing).toHaveLength(2);
    const messages = missing.map((violation) => violation.message).join(" ");
    expect(messages).toContain("desks");
    expect(messages).toContain("a board");
    expect(missing.every((violation) => violation.category === "SEMANTIC")).toBe(true);
    expect(missing.every((violation) => violation.severity === "warning")).toBe(true);
  });

  test("a bed in a kitchen and a missing bedroom bed are ontology failures", () => {
    const variant = synthetic({
      id: "bad_kitchen_bed",
      rooms: [
        { id: "entry", name: "Entry", role: "entry", size: "small", floor: 0 },
        {
          id: "kitchen",
          name: "Kitchen",
          role: "kitchen",
          size: "medium",
          floor: 0,
          links: [{ to: "entry", relation: "east_of" }],
        },
        {
          id: "bedroom",
          name: "Bedroom",
          role: "sleep",
          size: "medium",
          floor: 0,
          links: [{ to: "kitchen", relation: "east_of" }],
        },
      ],
      anchors: [
        { id: "a_stove", roomId: "kitchen", label: "Stove", semanticTag: "stove" },
        { id: "a_counter", roomId: "kitchen", label: "Kitchen counter", semanticTag: "counter" },
        { id: "a_bed", roomId: "kitchen", label: "Bed", semanticTag: "bed" },
      ],
      doors: [
        { id: "d1", aRoomId: "entry", bRoomId: "kitchen", state: "open" },
        { id: "d2", aRoomId: "kitchen", bRoomId: "bedroom", state: "open" },
      ],
    });
    const report = evaluateInteriorQuality(variant);
    expect(
      report.violations.some(
        (violation) => violation.code === "wrong_fixture" && violation.target === "kitchen",
      ),
    ).toBe(true);
    expect(
      report.violations.some(
        (violation) => violation.code === "missing_fixture" && violation.target === "bedroom",
      ),
    ).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Brief `expect` contract (regex over room names; literal token substrings)
// ---------------------------------------------------------------------------

describe("brief expectations", () => {
  test("required rooms/fixtures and forbidden rooms follow the matrix contract", () => {
    const variant = createStudioVariant();
    const report = evaluateInteriorQuality(variant, {
      archetypeId: "studio_expect",
      expect: {
        rooms: ["Entry", "Bath"],
        forbiddenRooms: ["Sleeping"],
        requiredFixtures: {
          Bath: ["toilet"],
          Kitchenette: ["counter"],
        },
      },
    });
    expect(report.archetypeId).toBe("studio_expect");
    const errors = errorsOf(report);

    // "toilet" is not in Bath's anchor semanticTag/label (it only has a sink).
    expect(
      errors.some(
        (violation) =>
          violation.code === "missing_fixture" &&
          violation.target === "Bath" &&
          violation.message.includes("toilet") &&
          violation.message.includes("#s_bath"),
      ),
    ).toBe(true);
    // Forbidden room name fragment matches "Sleeping Nook".
    expect(
      errors.some(
        (violation) =>
          violation.code === "wrong_fixture" &&
          violation.target === "s_sleep" &&
          violation.message.includes("Forbidden room"),
      ),
    ).toBe(true);
    // "counter" is present in "Kitchen counter" and must not be flagged.
    expect(
      errors.some(
        (violation) =>
          violation.code === "missing_fixture" && violation.target === "s_kitchen",
      ),
    ).toBe(false);
  });

  test("unmatched room patterns are errors, not crashes or silent passes", () => {
    const report = evaluateInteriorQuality(createStudioVariant(), {
      expect: {
        rooms: ["Garage"],
        requiredFixtures: { Basement: ["desk"] },
      },
    });
    const errors = errorsOf(report);
    expect(
      errors.some(
        (violation) =>
          violation.code === "missing_fixture" && violation.message.includes("/Garage/"),
      ),
    ).toBe(true);
    expect(
      errors.some(
        (violation) =>
          violation.code === "missing_fixture" &&
          violation.message.includes("/Basement/ matches no room name"),
      ),
    ).toBe(true);
  });

  test("requiredFixtures aggregates tokens across every room matched by the key", () => {
    const variant = synthetic({
      id: "cafe_bakery_aggregation",
      rooms: [
        {
          id: "room_hall",
          name: "Counter hall and circulation spine",
          role: "hall",
          size: "medium",
          floor: 0,
          links: [{ to: "room_entry", relation: "east_of" }],
        },
        {
          id: "room_cafe",
          name: "Cafe seating and service counter",
          role: "living",
          size: "large",
          floor: 0,
          links: [{ to: "room_hall", relation: "east_of" }],
        },
        { id: "room_entry", name: "Entry", role: "entry", size: "small", floor: 0 },
      ],
      anchors: [
        { id: "a_counter", roomId: "room_cafe", label: "Service counter", semanticTag: "counter" },
        { id: "a_display", roomId: "room_cafe", label: "Pastry display", semanticTag: "display" },
      ],
      doors: [
        { id: "d1", aRoomId: "room_entry", bRoomId: "room_hall", state: "open" },
        { id: "d2", aRoomId: "room_hall", bRoomId: "room_cafe", state: "open" },
      ],
    });
    const key = "counter|serve|till";
    const passing = evaluateInteriorQuality(variant, {
      expect: { requiredFixtures: { [key]: ["counter", "display"] } },
    });
    const passingErrors = errorsOf(passing);
    // The key matches both the hall and the cafe; the cafe's "Service counter"
    // and "Pastry display" anchors supply both tokens for the union.
    expect(
      passingErrors.some((violation) => violation.message.includes("required") && violation.message.includes("union")),
    ).toBe(false);
    expect(passingErrors).toHaveLength(0);

    const failing = evaluateInteriorQuality(variant, {
      expect: { requiredFixtures: { [key]: ["counter", "display", "toilet"] } },
    });
    const failingErrors = errorsOf(failing).filter((violation) =>
      violation.message.includes("anchor semanticTag/label union"),
    );
    // Exactly one key-level violation, naming only the token nobody supplies.
    expect(failingErrors).toHaveLength(1);
    expect(failingErrors[0]!.target).toBe(key);
    expect(failingErrors[0]!.message).toContain('"toilet"');
    expect(failingErrors[0]!.message).not.toContain('"counter"');
    expect(failingErrors[0]!.message).not.toContain('"display"');
    expect(failingErrors[0]!.message).toContain("Counter hall and circulation spine");
    expect(failingErrors[0]!.message).toContain("Cafe seating and service counter");
  });

  test("invalid regex fragments are treated as literals instead of throwing", () => {
    const report = evaluateInteriorQuality(createStudioVariant(), {
      expect: {
        rooms: ["["],
        requiredFixtures: { "(": ["desk"] },
      },
    });
    expect(report.qualityScore).toBeGreaterThanOrEqual(0);
    expect(report.violations.some((violation) => violation.code === "missing_fixture")).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Malformed input safety
// ---------------------------------------------------------------------------

describe("malformed variants", () => {
  test("evaluateInteriorQuality returns violations instead of throwing", () => {
    const inputs: unknown[] = [
      null,
      undefined,
      {},
      { id: "half", rooms: "not an array", doors: null, anchors: 7 },
    ];
    for (const input of inputs) {
      const report = evaluateInteriorQuality(input as VariantDef);
      expect(report).toBeDefined();
      expect(report.qualityScore).toBeGreaterThanOrEqual(0);
      expect(report.qualityScore).toBeLessThanOrEqual(100);
      expect(Array.isArray(report.violations)).toBe(true);
      expect(report.violations.length).toBeGreaterThan(0);
      expect(Array.isArray(report.failureTags)).toBe(true);
      expect(Array.isArray(report.p10Flags)).toBe(true);
      expect(report.metrics.rooms).toBeGreaterThanOrEqual(0);
      expect(typeof report.metrics.disconnnectedRooms).toBe("number");
      expect(Number.isFinite(report.metrics.deadSpacePct)).toBe(true);
    }
  });

  test("healInteriorVariant is a no-op for an incomplete variant", () => {
    const healed = healInteriorVariant({ id: "half" } as unknown as VariantDef);
    expect(Array.isArray(healed.actions)).toBe(true);
    expect(healed.actions.length).toBeGreaterThan(0);
    expect(healed.actions.some((action) => action.startsWith("no-op"))).toBe(true);
  });

  test("scoring is deterministic and the report is JSON-serialisable", () => {
    const variant = createStudioVariant();
    const first = evaluateInteriorQuality(variant);
    const second = evaluateInteriorQuality(variant);
    expect(second).toEqual(first);
    expect(() => JSON.stringify(first)).not.toThrow();
    expect(JSON.parse(JSON.stringify(first)).p10Flags).toEqual(first.p10Flags);
  });
});
