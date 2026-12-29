/**
 * Zero-LLM deterministic critic benchmark over fixture plans and synthetic
 * cases. Reports structural errors, stair placement, empty rooms and fixture
 * coverage separately from soft missing-prop warnings.
 *
 * Run: bun scripts/interior_lab/benchmark.ts
 */
import {
  createGreatHouseVariant,
  createLoftVariant,
  createStudioVariant,
} from "../../src/core/fixtures.ts";
import type { VariantDef } from "../../src/core/schema.ts";
import { repairGeneratedVariant } from "../../src/backend/ai/generator.ts";
import { evaluateInteriorQuality } from "./critic.ts";

function synthetic(
  id: string,
  rooms: VariantDef["rooms"],
  extra: Partial<VariantDef> = {},
): VariantDef {
  return {
    schemaVersion: 1,
    id,
    slotId: "bench_slot",
    name: id,
    floors: [{ z: 0, name: "Ground" }],
    rooms,
    anchors: [],
    doors: [],
    stairs: [],
    ...extra,
  };
}

function twoStairThreeFloor(): VariantDef {
  return synthetic(
    "two_stair_three_floor",
    [
      { id: "main_0", name: "Main Hall", role: "hall", size: "medium", floor: 0 },
      { id: "main_1", name: "Main Hall", role: "hall", size: "medium", floor: 1 },
      { id: "main_2", name: "Main Hall", role: "hall", size: "medium", floor: 2 },
      { id: "back_0", name: "Back Stair Landing", role: "hall", size: "small", floor: 0 },
      { id: "back_1", name: "Back Stair Landing", role: "hall", size: "small", floor: 1 },
      { id: "back_2", name: "Back Stair Landing", role: "hall", size: "small", floor: 2 },
      { id: "entry", name: "Entry", role: "entry", size: "small", floor: 0 },
    ],
    {
      floors: [
        { z: 0, name: "Ground" },
        { z: 1, name: "First" },
        { z: 2, name: "Second" },
      ],
      stairs: [
        { id: "main_01", fromRoomId: "main_0", toRoomId: "main_1", kind: "stairs" },
        { id: "main_12", fromRoomId: "main_1", toRoomId: "main_2", kind: "stairs" },
        { id: "back_01", fromRoomId: "back_0", toRoomId: "back_1", kind: "stairs" },
        { id: "back_12", fromRoomId: "back_1", toRoomId: "back_2", kind: "stairs" },
      ],
    },
  );
}

function stairInKitchen(): VariantDef {
  return synthetic(
    "stair_in_kitchen",
    [
      { id: "kitchen", name: "Kitchen", role: "kitchen", size: "medium", floor: 0 },
      { id: "landing", name: "Landing", role: "hall", size: "small", floor: 1 },
    ],
    {
      floors: [
        { z: 0, name: "Ground" },
        { z: 1, name: "Upper" },
      ],
      stairs: [{ id: "st", fromRoomId: "kitchen", toRoomId: "landing", kind: "stairs" }],
    },
  );
}

function multiDoorLounge(): VariantDef {
  return synthetic(
    "multi_door_lounge",
    [
      { id: "lounge", name: "Lounge", role: "living", size: "large", floor: 0 },
      { id: "west", name: "West Room", role: "entry", size: "small", floor: 0, links: [{ to: "lounge", relation: "west_of" }] },
      { id: "east", name: "East Room", role: "dining", size: "small", floor: 0, links: [{ to: "lounge", relation: "east_of" }] },
      { id: "south", name: "South Room", role: "kitchen", size: "small", floor: 0, links: [{ to: "lounge", relation: "south_of" }] },
    ],
    {
      anchors: [
        { id: "sofa", roomId: "lounge", label: "Sofa", semanticTag: "sofa" },
        { id: "shelf", roomId: "lounge", label: "Bookshelf", semanticTag: "bookshelf" },
        { id: "desk", roomId: "lounge", label: "Writing desk", semanticTag: "desk" },
        { id: "chair", roomId: "lounge", label: "Dining chair", semanticTag: "dining_chair" },
      ],
      doors: [
        { id: "d_w", aRoomId: "lounge", bRoomId: "west", state: "open" },
        { id: "d_e", aRoomId: "lounge", bRoomId: "east", state: "open" },
        { id: "d_s", aRoomId: "lounge", bRoomId: "south", state: "open" },
      ],
    },
  );
}

function bathAndKitchenWithoutFixtures(): VariantDef {
  return synthetic(
    "bath_kitchen_no_fixtures",
    [
      { id: "entry", name: "Entry", role: "entry", size: "small", floor: 0 },
      { id: "bath", name: "Bathroom", role: "bath", size: "small", floor: 0, links: [{ to: "entry", relation: "east_of" }] },
      { id: "kitchen", name: "Kitchen", role: "kitchen", size: "medium", floor: 0, links: [{ to: "entry", relation: "south_of" }] },
    ],
    {
      doors: [
        { id: "d1", aRoomId: "entry", bRoomId: "bath", state: "open" },
        { id: "d2", aRoomId: "entry", bRoomId: "kitchen", state: "open" },
      ],
    },
  );
}

function museumGalleryMissingChair(): VariantDef {
  return synthetic(
    "museum_gallery_missing_chair",
    [
      { id: "entry", name: "Entry", role: "entry", size: "small", floor: 0 },
      { id: "gallery", name: "Gallery", role: "living", size: "large", floor: 0, links: [{ to: "entry", relation: "east_of" }] },
    ],
    {
      doors: [{ id: "d1", aRoomId: "entry", bRoomId: "gallery", state: "open" }],
      anchors: [{ id: "bench", roomId: "gallery", label: "Gallery bench", semanticTag: "bench" }],
    },
  );
}

const cases: Array<[string, () => VariantDef]> = [
  ["fixture_studio", createStudioVariant],
  ["fixture_loft", createLoftVariant],
  ["fixture_great_house", createGreatHouseVariant],
  ["generated_studio", () => repairGeneratedVariant(createStudioVariant())],
  ["generated_loft", () => repairGeneratedVariant(createLoftVariant())],
  ["generated_great_house", () => repairGeneratedVariant(createGreatHouseVariant())],
  ["two_stair_three_floor", twoStairThreeFloor],
  ["stair_in_kitchen", stairInKitchen],
  ["multi_door_lounge", multiDoorLounge],
  ["bath_kitchen_no_fixtures", bathAndKitchenWithoutFixtures],
  ["museum_gallery_missing_chair", museumGalleryMissingChair],
];

const rows = [];
let totals = {
  hardErrors: 0,
  softWarnings: 0,
  stairPlacement: 0,
  stairMisaligned: 0,
  emptyRooms: 0,
  missingFixtures: 0,
  wrongFixtures: 0,
  fixtureCoverage: 0,
  rooms: 0,
};
for (const [id, make] of cases) {
  const variant = make();
  const report = evaluateInteriorQuality(variant);
  const hard = report.violations.filter((violation) => violation.severity === "error");
  const soft = report.violations.filter((violation) => violation.severity === "warning");
  const stairPlacement = report.violations.filter(
    (violation) => (violation.code as string) === "stair_placement",
  ).length;
  const missingFixtures = report.violations.filter(
    (violation) => violation.code === "missing_fixture",
  ).length;
  const wrongFixtures = report.violations.filter(
    (violation) => violation.code === "wrong_fixture",
  ).length;
  const furnishedRooms = variant.rooms.filter((room) =>
    variant.anchors.some((anchor) => anchor.roomId === room.id),
  ).length;
  const row = {
    case: id,
    rooms: variant.rooms.length,
    anchors: variant.anchors.length,
    fixtureCoverage: `${furnishedRooms}/${variant.rooms.length}`,
    qualityScore: report.qualityScore,
    structuralScore: (report as { structuralScore?: number }).structuralScore ?? null,
    hardErrors: hard.length,
    structuralErrors: hard.filter((violation) => violation.code !== "missing_fixture").length,
    softWarnings: soft.length,
    stairPlacement,
    stairMisaligned: report.violations.filter(
      (violation) => violation.code === "stair_misaligned",
    ).length,
    emptyRooms: report.metrics.emptyRooms,
    missingFixtures,
    wrongFixtures,
  };
  rows.push(row);
  totals = {
    hardErrors: totals.hardErrors + row.hardErrors,
    softWarnings: totals.softWarnings + row.softWarnings,
    stairPlacement: totals.stairPlacement + row.stairPlacement,
    stairMisaligned: totals.stairMisaligned + row.stairMisaligned,
    emptyRooms: totals.emptyRooms + row.emptyRooms,
    missingFixtures: totals.missingFixtures + row.missingFixtures,
    wrongFixtures: totals.wrongFixtures + row.wrongFixtures,
    fixtureCoverage: totals.fixtureCoverage + furnishedRooms,
    rooms: totals.rooms + variant.rooms.length,
  };
}

console.log(JSON.stringify({ rows, totals }, null, 2));
