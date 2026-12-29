import { describe, expect, test } from "bun:test";
import type { VariantDef } from "../src/core/schema.ts";
import { createLoftVariant } from "../src/core/fixtures.ts";
import {
  isAmbiguousAdultRoom,
  isChildCodedAnchor,
} from "../src/core/roomSemantics.ts";
import {
  buildReworkConstraints,
  constrainReworkVariant,
} from "../src/core/rework.ts";
import {
  ADULT_RP_RULES,
  buildInteriorMessages,
  buildReworkApplyMessages,
  buildReworkReportMessages,
  repairGeneratedVariant,
} from "../src/backend/ai/generator.ts";

function playroomVariant(anchors: VariantDef["anchors"]): VariantDef {
  return {
    schemaVersion: 1,
    id: "adult_playroom_variant",
    slotId: "slot_play",
    name: "Playroom",
    floors: [{ z: 0, name: "Ground" }],
    rooms: [
      { id: "entry", name: "Entry", role: "entry", size: "small", floor: 0, links: [{ to: "play", relation: "east_of" }] },
      { id: "play", name: "Sora's Playroom", role: "other", size: "large", floor: 0, zone: "private" },
    ],
    anchors,
    doors: [{ id: "d1", aRoomId: "entry", bRoomId: "play", state: "open" }],
    stairs: [],
  };
}

describe("adult RP room themes", () => {
  test("Playroom follows adult context unless the prompt or name says child", () => {
    expect(isAmbiguousAdultRoom({ name: "Sora's Playroom" })).toBe(true);
    expect(isAmbiguousAdultRoom({ name: "Sora's Playroom" }, "rework the BDSM playroom")).toBe(true);
    expect(isAmbiguousAdultRoom({ name: "Sora's Playroom" }, "make it a children's playroom")).toBe(false);
    expect(isAmbiguousAdultRoom({ name: "Kids Playroom" })).toBe(false);
    expect(isAmbiguousAdultRoom({ name: "Dungeon" })).toBe(true);
    expect(isChildCodedAnchor({ label: "Crib", semanticTag: "crib", furnitureKind: "crib" })).toBe(true);
    expect(isChildCodedAnchor({ label: "St. Andrew's cross", semanticTag: "bondage_cross" })).toBe(false);
    expect(isChildCodedAnchor({ label: "Lockable toy cabinet", semanticTag: "toy_cabinet" })).toBe(false);
  });

  test("all generation and rework prompts carry the adult/kink interpretation rule", () => {
    const variant = left();
    const constraints = buildReworkConstraints(variant, { kind: "building" }, "refresh it");
    const promptTexts = [
      buildInteriorMessages(
        "Sora's playroom.",
        { id: "w", name: "World", schemaVersion: 1, districts: [], locations: [], roads: [], transitLines: [], rivers: [], parks: [] },
        { id: "loc", name: "Sora's House", category: "residential", importance: "secondary", x: 0.5, y: 0.5 },
        "slot_play",
      ),
      buildReworkReportMessages(variant, { kind: "building" }, "refresh the playroom", constraints),
      buildReworkApplyMessages(
        variant,
        {
          id: "r",
          chatId: "c",
          slotId: "slot_play",
          variantId: variant.id,
          variantName: variant.name,
          scope: { kind: "building", label: "Whole building" },
          scopeLabel: "Whole building",
          prompt: "refresh the playroom",
          summary: "s",
          keptRooms: [],
          changes: [],
          floorMoves: [],
          allowedFloorMoveRoomIds: [],
          allowAddRooms: false,
          warnings: [],
          createdAt: 1,
        },
        constraints,
      ),
    ].map((messages) => messages.map((message) => String(message.content)).join("\n"));
    for (const text of promptTexts) {
      expect(text).toContain("adult roleplay tool");
      expect(text).toContain("kink/BDSM playroom");
      expect(text).toContain("Never add a crib");
    }
    expect(ADULT_RP_RULES).toContain("Playroom");
  });

  test("rework rejects child anchors substituted into an adult playroom and keeps the original kink furniture", () => {
    const original = playroomVariant([
      { id: "cross", roomId: "play", label: "St. Andrew's cross", semanticTag: "bondage_cross", furnitureKind: "fallback" },
      { id: "cuffs", roomId: "play", label: "Cuff rack", semanticTag: "cuff_rack", contents: ["cuffs", "harness"] },
    ]);
    const candidate = structuredClone(original);
    candidate.anchors = candidate.anchors.filter((anchor) => anchor.roomId !== "play");
    candidate.anchors.push(
      { id: "crib", roomId: "play", label: "Crib", semanticTag: "crib", furnitureKind: "crib" },
      { id: "doll", roomId: "play", label: "Dollhouse", semanticTag: "dollhouse" },
    );
    const constraints = buildReworkConstraints(original, { kind: "building" }, "improve the playroom");
    const next = constrainReworkVariant(original, candidate, constraints);
    expect(next.anchors.some((anchor) => anchor.id === "crib")).toBe(false);
    expect(next.anchors.some((anchor) => anchor.id === "doll")).toBe(false);
    expect(next.anchors.some((anchor) => anchor.id === "cross")).toBe(true);
    expect(next.anchors.some((anchor) => anchor.id === "cuffs")).toBe(true);
  });

  test("generated playrooms strip child-coded furniture unless the brief asks for a child room", () => {
    const source = playroomVariant([
      { id: "crib", roomId: "play", label: "Crib", semanticTag: "crib", furnitureKind: "crib" },
      { id: "doll", roomId: "play", label: "Dollhouse", semanticTag: "dollhouse" },
    ]);
    const repaired = repairGeneratedVariant(source, { brief: "A kink playroom for Sora." });
    expect(repaired.anchors.some((anchor) => anchor.id === "crib")).toBe(false);
    expect(repaired.anchors.some((anchor) => anchor.id === "doll")).toBe(false);
    expect(repaired.anchors.some((anchor) => anchor.roomId === "play" && anchor.label.includes("bench"))).toBe(true);

    const childRepaired = repairGeneratedVariant(source, {
      brief: "A children's playroom with a crib and dollhouse.",
    });
    expect(childRepaired.anchors.some((anchor) => anchor.id === "crib")).toBe(true);
    expect(childRepaired.anchors.some((anchor) => anchor.id === "doll")).toBe(true);
  });
});

function left(): VariantDef {
  const variant = createLoftVariant();
  variant.rooms.push({
    id: "play",
    name: "Sora's Playroom",
    role: "other",
    size: "large",
    floor: 0,
    zone: "private",
  });
  return variant;
}
