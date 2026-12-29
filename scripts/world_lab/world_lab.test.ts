import { describe, expect, test } from "bun:test";
import { buildInteriorMessages, buildWorldMessages } from "../../src/backend/ai/generator.ts";
import { createStarterWorld } from "../../src/core/fixtures.ts";
import { validateLocation, validateWorld } from "../../src/core/validation.ts";
import { evaluateInteriorGrounding, evaluateWorld } from "./worldCritic.ts";
import { composeWorld } from "./worldGeometry.ts";
import { TUNING_ARCHETYPES } from "./worldArchetypePriors.ts";

function enrichedStarterWorld() {
  const world = createStarterWorld();
  for (const [index, location] of world.locations.entries()) {
    location.description = `A distinct place number ${index + 1}.`;
    location.purpose = "A public place for the quarter.";
    location.owner = index % 2 === 0 ? "The Civic Trust" : "A local family.";
    location.archStyle = "Warm brick and timber with slate roofs.";
    location.storeyHint = index % 3 === 0 ? 3 : 2;
    location.entranceMotif = "A lantern-lit recessed door.";
    location.sceneHooks = ["A chance meeting by the entrance."];
    location.isLandmark = index < 3;
    location.importance = index < 3 ? "primary" : "secondary";
  }
  for (const [index, district] of world.districts.entries()) {
    district.character = `Distinct district character ${index + 1}.`;
    district.architecture = "Stone bases with warm timber upper floors.";
    district.signatureLandmark = world.locations[index]?.name ?? "The square";
    district.streetNaming = "Named after local trades.";
  }
  return world;
}

describe("world design lab", () => {
  test("world prompt carries the scale preset and semantic field contract", () => {
    const messages = buildWorldMessages("A compact quarter.", "", { preset: "compact" });
    const text = messages.map((message) => String(message.content)).join("\n");
    expect(text).toMatch(/map exactly 14 distinct locations \(12-16 allowed\)/);
    expect(text).toContain("archStyle");
    expect(text).toContain("storeyHint");
    expect(text).toContain("signatureLandmark");
    expect(text).toContain("streetNaming");
    const shape = JSON.parse(text.slice(text.lastIndexOf("Shape:\n") + "Shape:\n".length));
    expect(validateWorld(shape.world).ok).toBe(true);
    expect(shape.variants).toBeUndefined();
  });

  test("semantic fields validate and reach the interior prompt verbatim", () => {
    const world = enrichedStarterWorld();
    expect(validateWorld(world).ok).toBe(true);
    const bad = { ...world.locations[0]!, storeyHint: 0 };
    expect(validateLocation(bad).ok).toBe(false);
    const location = world.locations[0]!;
    const prompt = buildInteriorMessages("A town.", world, location, "slot_test")
      .map((message) => String(message.content))
      .join("\n");
    for (const fact of [
      location.description!,
      location.purpose!,
      location.owner!,
      location.archStyle!,
      location.entranceMotif!,
      world.districts[0]!.character!,
    ]) {
      expect(prompt).toContain(fact);
    }
    expect(prompt).toContain(String(location.storeyHint));
    const grounding = evaluateInteriorGrounding(world, TUNING_ARCHETYPES[0]!);
    expect(grounding.score).toBe(1);
  });

  test("critic separates hard errors from soft warnings and reports count accuracy", () => {
    const world = enrichedStarterWorld();
    const report = evaluateWorld(world, {
      ...TUNING_ARCHETYPES[0]!,
      preset: "compact",
      range: [12, 16],
      landmarkMin: 2,
      expectedRoles: ["transit", "commercial", "leisure", "civic", "residential", "park"],
    });
    expect(report.countInRange).toBe(true);
    expect(report.hardErrors).toBe(0);
    expect(report.grounding.score).toBe(1);
    const duplicate = enrichedStarterWorld();
    duplicate.locations[1]!.name = duplicate.locations[0]!.name;
    const duplicateReport = evaluateWorld(duplicate, TUNING_ARCHETYPES[0]!);
    expect(duplicateReport.violations.some((violation) => violation.code === "duplicate_location_names" && violation.severity === "error")).toBe(true);
  });

  test("geometry repair promotes landmarks and separates clumped pins inside their district", () => {
    const world = enrichedStarterWorld();
    for (const location of world.locations) location.isLandmark = false;
    world.locations[0]!.x = 0.4;
    world.locations[0]!.y = 0.4;
    world.locations[1]!.x = 0.405;
    world.locations[1]!.y = 0.405;
    const before = JSON.stringify(world);
    const result = composeWorld(world, TUNING_ARCHETYPES[0]!);
    expect(result.report.applied).toContain("landmark_minimum");
    const first = result.world.locations[0]!;
    const second = result.world.locations[1]!;
    expect(Math.hypot(first.x - second.x, first.y - second.y)).toBeGreaterThanOrEqual(0.05);
    expect(JSON.stringify(world)).toBe(before);
  });
});
