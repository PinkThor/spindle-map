import { describe, expect, test } from "bun:test";
import { matchLocationAlias, matchRoomAlias } from "../src/backend/ai/decisionPipeline.ts";
import {
  createHololiveQuarterWorld,
  createLoftVariant,
  createStarterWorld,
} from "../src/core/fixtures.ts";
import { computeMapHealth, nameSimilarity } from "../src/core/mapHealth.ts";

describe("Phase 5 map health and alias matching", () => {
  test("map health counts missing interiors and flags an empty room and near-duplicate names", () => {
    const world = createStarterWorld();
    const base = computeMapHealth({
      world,
      variants: { main_apartment: createLoftVariant() },
    });
    expect(base.counts.locations).toBe(16);
    expect(base.counts.mapped).toBe(1);
    expect(base.counts.unmapped).toBe(15);
    expect(base.issues.some((issue) => issue.code === "missing_interior")).toBe(true);

    const variant = structuredClone(createLoftVariant());
    const orphan = structuredClone(variant.rooms[0]!);
    orphan.id = "health_orphan_room";
    orphan.name = "Orphan Room";
    orphan.floor = 3;
    variant.rooms.push(orphan);
    world.locations.push({
      ...world.locations[0]!,
      id: "maple_house_copy",
      name: world.locations[0]!.name,
      slotId: undefined,
    });
    const report = computeMapHealth({
      world,
      variants: { main_apartment: variant },
    });
    expect(report.counts.roomsWithoutExits).toBeGreaterThanOrEqual(1);
    expect(report.counts.missingVerticalLinks).toBeGreaterThanOrEqual(1);
    expect(report.counts.nearDuplicates).toBeGreaterThanOrEqual(1);
    expect(report.issues.some((issue) => issue.code === "room_without_exits")).toBe(true);
    expect(report.issues.some((issue) => issue.code === "near_duplicate_name")).toBe(true);
    expect(nameSimilarity("Maple House", "maple house")).toBeGreaterThan(0.8);
  });

  test("location and room aliases resolve distinctive shorthand before unmapped", () => {
    const world = createHololiveQuarterWorld();
    expect(matchLocationAlias("we reach the HQ", world)?.id).toBe("hololive_hq");
    expect(matchLocationAlias("Hololive HQ", world)?.id).toBe("hololive_hq");
    expect(matchLocationAlias("a completely new place", world)).toBeNull();
    const variant = createLoftVariant();
    const living = variant.rooms.find((room) => room.name === "Living Room")!;
    expect(matchRoomAlias("the Living Room", variant)?.id).toBe(living.id);
    expect(matchRoomAlias("a brand-new conservatory", variant)).toBeNull();
  });
});
