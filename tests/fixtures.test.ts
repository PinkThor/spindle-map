import { describe, expect, test } from "bun:test";
import {
  createDemoChatState,
  createLoftVariant,
  createStarterWorld,
  createStudioVariant,
  starterVariantLibrary,
} from "../src/core/fixtures.ts";
import { layoutVariant } from "../src/core/isoLayout.ts";
import { entityDepth, subtreeHeight } from "../src/core/reducer.ts";
import { validateVariantCaps, validateWorldCaps } from "../src/core/schema.ts";
import { formatPromptContext } from "../src/core/promptFormat.ts";
import { synthesizeMacroGeometry } from "../src/core/macroLayout.ts";

describe("starter fixture", () => {
  test("has a dense modern town with the required authored features", () => {
    const world = createStarterWorld();
    expect(world.locations).toHaveLength(16);
    expect(world.districts).toHaveLength(3);
    expect(world.rivers).toHaveLength(1);
    expect(world.transitLines).toHaveLength(1);
    expect(world.transitLines[0]!.stopIds).toHaveLength(2);
    expect(world.parks).toHaveLength(2);
    expect(world.rivers[0]!.points.length).toBeGreaterThan(4);
    expect(world.locations.some((location) => location.slotId === "main_apartment")).toBe(true);
    expect(validateWorldCaps(world)).toEqual([]);
  });

  test("ships exactly the studio and loft variants for main_apartment", () => {
    const library = starterVariantLibrary();
    expect(Object.keys(library.main_apartment!).sort()).toEqual(["loft", "studio"]);
    const studio = createStudioVariant();
    const loft = createLoftVariant();
    expect(studio.floors).toHaveLength(1);
    expect(loft.floors).toHaveLength(2);
    expect(studio.stairs).toHaveLength(0);
    expect(loft.stairs.length).toBeGreaterThan(0);
    expect(validateVariantCaps(studio)).toEqual([]);
    expect(validateVariantCaps(loft)).toEqual([]);
  });

  test("auto-layout produces no conflicts for either variant", () => {
    for (const variant of [createStudioVariant(), createLoftVariant()]) {
      const layout = layoutVariant(variant);
      expect(layout.warnings).toEqual([]);
      expect(layout.rooms).toHaveLength(variant.rooms.length);
      expect(layout.anchors).toHaveLength(variant.anchors.length);
      expect(layout.floors.map((floor) => floor.z)).toEqual(
        variant.floors.map((floor) => floor.z),
      );
    }
  });

  test("layout floors are inferred and cross-floor rooms separate vertically", () => {
    const layout = layoutVariant(createLoftVariant());
    const ground = layout.rooms.find((room) => room.room.id === "l_living")!;
    const upper = layout.rooms.find((room) => room.room.id === "l_loft_hall")!;
    expect(ground.floor).toBe(0);
    expect(upper.floor).toBe(1);
    expect(upper.center.y).toBeLessThan(ground.center.y);
  });

  test("demo state contains a valid depth-4 stack and two supporting NPCs", () => {
    const state = createDemoChatState();
    const variants = { main_apartment: createLoftVariant() };
    expect(entityDepth(state, variants, "character:eldrin")).toBe(2);
    expect(entityDepth(state, variants, "character:lyra")).toBe(3);
    expect(entityDepth(state, variants, "item:phone")).toBe(4);
    expect(subtreeHeight(state, "character:eldrin")).toBe(2);
    expect(Object.values(state.entities).filter((entity) => entity.tier === "supporting_npc")).toHaveLength(2);
  });

  test("macro synthesis is deterministic and infers bridges", () => {
    const world = createStarterWorld();
    const first = synthesizeMacroGeometry(world, "high");
    const second = synthesizeMacroGeometry(world, "high");
    expect(first).toEqual(second);
    expect(first.blocks.length).toBeGreaterThan(0);
    expect(first.sideStreets.length).toBeGreaterThan(0);
    expect(first.railTies.length).toBeGreaterThan(0);
    expect(first.bridges.length).toBeGreaterThan(0);
    expect(first.bridges.some((bridge) => bridge.kind === "road")).toBe(true);
    expect(first.bridges.some((bridge) => bridge.kind === "rail")).toBe(true);
  });

  test("POV prompt fits the hard character cap for the starter demo", () => {
    const state = createDemoChatState();
    const text = formatPromptContext({
      state,
      variants: { main_apartment: createLoftVariant() },
      world: createStarterWorld(),
      speakerEntityId: "character:eldrin",
    });
    expect(text).not.toBeNull();
    expect(text!.length).toBeLessThanOrEqual(1400);
    expect(text).toContain("Bedroom");
    expect(text).toContain("Eldrin");
    expect(text).toContain("Phone");
    expect(text).not.toContain("Patron");
    expect(text).not.toContain("Courier");
  });
});
