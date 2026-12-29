import { describe, expect, test } from "bun:test";
import {
  CHOICE_OPTION_LIMIT,
  MACRO_SENTINELS,
  prefilter,
  prefilterLocationOptions,
  prefilterParentOptions,
  prefilterRoomOptions,
  trigramSimilarity,
} from "../src/core/prefilter.ts";
import { createLoftVariant, createStarterWorld } from "../src/core/fixtures.ts";
import type { WorldDef } from "../src/core/schema.ts";

function bulkyWorld(): WorldDef {
  const world = createStarterWorld();
  for (let i = 0; i < 300; i += 1) {
    world.locations.push({
      id: `extra_${i}`,
      name: `Extra Location ${i}`,
      category: "commercial",
      importance: "secondary",
      districtId: "old_town",
      x: 0.1,
      y: 0.1,
    });
  }
  return world;
}

describe("choice prefilter", () => {
  test("keeps the hard 250-option guard while preserving sentinels and active/neighbor locations", () => {
    const world = bulkyWorld();
    const neighbors = Array.from({ length: 300 }, (_, index) => `extra_${index}`);
    const result = prefilterLocationOptions(world, {
      activeLocationId: "maple_house",
      neighbors,
      query: "Extra Location 17",
      k: 24,
    });
    expect(result.ids.length).toBeLessThanOrEqual(CHOICE_OPTION_LIMIT);
    expect(result.truncated).toBe(true);
    for (const sentinel of MACRO_SENTINELS) expect(result.ids).toContain(sentinel);
    expect(result.ids).toContain("maple_house");
  });

  test("uses a hard slice guard for any candidate set", () => {
    const candidates = Array.from({ length: 400 }, (_, index) => ({
      id: `candidate_${index}`,
      text: `Candidate ${index}`,
    }));
    const result = prefilter({
      candidates,
      query: "Candidate 200",
      k: 20,
      always: candidates.slice(0, 300).map((candidate) => candidate.id),
      sentinels: ["__unmapped__", "__stay__"],
    });
    expect(result.ids.length).toBe(250);
    expect(result.truncated).toBe(true);
    expect(result.ids[0]).toBe("__unmapped__");
    expect(result.ids[1]).toBe("__stay__");
  });

  test("passes all rooms through when a variant is at or below the 32-room threshold", () => {
    const variant = createLoftVariant();
    const result = prefilterRoomOptions(variant, {
      activeRoomId: "l_bedroom",
      adjacentRoomIds: ["l_loft_hall"],
    });
    expect(result.ids).toEqual(
      expect.arrayContaining([
        "l_bedroom",
        "l_loft_hall",
        "__leave_building__",
        "__unmapped_room__",
        ...variant.rooms.map((room) => room.id),
      ]),
    );
    expect(result.ids.length).toBe(variant.rooms.length + 2);
  });

  test("prefilters room and parent lists and preserves entity parents", () => {
    const variant = createLoftVariant();
    for (let i = 0; i < 60; i += 1) {
      variant.rooms.push({
        id: `extra_room_${i}`,
        name: `Extra Room ${i}`,
        role: "other",
        size: "small",
        floor: 0,
      });
    }
    const roomResult = prefilterRoomOptions(variant, {
      activeRoomId: "l_bedroom",
      adjacentRoomIds: ["l_loft_hall"],
      k: 24,
      query: "bedroom",
    });
    expect(roomResult.ids.length).toBeLessThanOrEqual(250);
    expect(roomResult.ids).toContain("l_bedroom");
    expect(roomResult.ids).toContain("l_loft_hall");
    expect(roomResult.ids).toContain("__unmapped_room__");

    for (let i = 0; i < 80; i += 1) {
      variant.anchors.push({
        id: `extra_anchor_${i}`,
        roomId: "l_bedroom",
        label: `Extra Anchor ${i}`,
        semanticTag: "extra",
      });
    }
    const mainIds = ["character:eldrin", "character:lyra", "item:phone", "item:scarf"];
    const parentResult = prefilterParentOptions(variant, {
      roomId: "l_bedroom",
      activeRoomMainEntityIds: mainIds,
      activeSpeakerId: "character:eldrin",
      k: 16,
    });
    expect(parentResult.ids).toContain("__room_root__");
    for (const main of mainIds) expect(parentResult.ids).toContain(main);
    expect(parentResult.ids.length).toBeLessThanOrEqual(250);
  });

  test("lexical fallback ranks near strings above unrelated ones", () => {
    expect(trigramSimilarity("coffee shop", "coffee")).toBeGreaterThan(
      trigramSimilarity("hardware store", "coffee"),
    );
    const result = prefilter({
      candidates: [
        { id: "hardware", text: "hardware store" },
        { id: "coffee", text: "coffee shop" },
        { id: "bank", text: "bank" },
      ],
      query: "coffee",
      k: 1,
    });
    expect(result.ids[0]).toBe("coffee");
  });
});
