import { describe, expect, test } from "bun:test";
import {
  SPRITE_DEFINITIONS,
  getSpriteDefinition,
  listSpriteIds,
  spriteIdForStair,
} from "../src/frontend/canvas/sprites.ts";
import { layoutVariant } from "../src/core/isoLayout.ts";
import { validateVariant } from "../src/core/validation.ts";
import type { VariantDef } from "../src/core/schema.ts";
import { buildInteriorMessages } from "../src/backend/ai/generator.ts";

describe("sprite system", () => {
  test("registers up/down stairs, ladders and vertical-link sprites with pivots", () => {
    const ids = listSpriteIds();
    for (const id of [
      "stair_up_iso",
      "stair_down_iso",
      "stair_up_plan",
      "stair_down_plan",
      "ladder_iso",
      "ladder_plan",
      "elevator_iso",
      "elevator_plan",
      "hatch_iso",
      "hatch_plan",
    ]) {
      expect(ids).toContain(id);
      const definition = getSpriteDefinition(id)!;
      expect(definition.width).toBeGreaterThan(0);
      expect(definition.height).toBeGreaterThan(0);
      expect(definition.pivot.x).toBeGreaterThanOrEqual(0);
      expect(definition.pivot.x).toBeLessThanOrEqual(1);
      expect(definition.pivot.y).toBeGreaterThanOrEqual(0);
      expect(definition.pivot.y).toBeLessThanOrEqual(1);
      expect(typeof definition.paint).toBe("function");
    }
    expect(new Set(ids).size).toBe(SPRITE_DEFINITIONS.length);
    expect(spriteIdForStair("stairs", "iso", true)).toBe("stair_up_iso");
    expect(spriteIdForStair("stairs", "iso", false)).toBe("stair_down_iso");
    expect(spriteIdForStair("stairs", "plan", false)).toBe("stair_down_plan");
    expect(spriteIdForStair("ladder", "iso", true)).toBe("ladder_iso");
    expect(spriteIdForStair("elevator", "plan", false)).toBe("elevator_plan");
    expect(spriteIdForStair("trapdoor", "iso", true)).toBe("hatch_iso");
  });

  test("sprite pivots anchor at the floor contact region", () => {
    // Iso stairs/ladders/elevators stand upward from their floor pivot.
    expect(getSpriteDefinition("stair_up_iso")!.pivot.y).toBeGreaterThan(0.7);
    expect(getSpriteDefinition("ladder_iso")!.pivot.y).toBeGreaterThan(0.8);
    // Plan tiles anchor at their centre.
    expect(getSpriteDefinition("stair_up_plan")!.pivot).toEqual({ x: 0.5, y: 0.5 });
    expect(getSpriteDefinition("ladder_plan")!.pivot).toEqual({ x: 0.5, y: 0.5 });
  });
});

describe("ladder vertical links", () => {
  test("validates, lays out and prompts a ladder as a vertical link", () => {
    const variant: VariantDef = {
      schemaVersion: 1,
      id: "ladder_variant",
      slotId: "slot_ladder",
      name: "Ladder test",
      floors: [
        { z: 0, name: "Ground" },
        { z: 1, name: "Loft" },
      ],
      rooms: [
        { id: "hall", name: "Hall", role: "hall", size: "medium", floor: 0 },
        { id: "loft", name: "Loft Landing", role: "hall", size: "medium", floor: 1 },
      ],
      anchors: [],
      doors: [],
      stairs: [{ id: "ladder_1", fromRoomId: "hall", toRoomId: "loft", kind: "ladder" }],
    };
    expect(validateVariant(variant).ok).toBe(true);
    const layout = layoutVariant(variant);
    const wedge = layout.wedges.find((candidate) => candidate.stairId === "ladder_1");
    expect(wedge).toBeDefined();
    expect(wedge?.kind).toBe("ladder");
    const body = buildInteriorMessages(
      "A steep loft ladder.",
      { id: "w", name: "World", schemaVersion: 1, districts: [], locations: [], roads: [], transitLines: [], rivers: [], parks: [] },
      { id: "loc", name: "Cabin", category: "residential", importance: "secondary", x: 0.5, y: 0.5 },
      "slot_ladder",
    ).map((message) => String(message.content)).join("\n");
    expect(body).toContain("stairs, ladder, trapdoor, elevator");
    expect(body).toContain('Use kind "ladder"');
  });
});
