import { describe, expect, test } from "bun:test";
import {
  createDemoChatState,
  createLoftVariant,
  createStudioVariant,
} from "../src/core/fixtures.ts";
import type { ChatRuntimeState, EntityDef, VariantDef } from "../src/core/schema.ts";
import { roomKey } from "../src/core/schema.ts";
import { mapAnchors, mapRooms, remapSlotState } from "../src/core/remap.ts";

const slotId = "main_apartment";

function studioState(): ChatRuntimeState {
  const studio = createStudioVariant();
  const state = createDemoChatState();
  state.activeVariants[slotId] = "studio";
  const entities: Record<string, EntityDef> = {
    "character:eldrin": {
      id: "character:eldrin",
      name: "Eldrin",
      kind: "character",
      tier: "main_ensemble",
      locationId: "maple_house",
      slotId,
      roomId: "s_sleep",
      parentId: "s_bed",
      relation: "on",
    },
    "character:lyra": {
      id: "character:lyra",
      name: "Lyra",
      kind: "character",
      tier: "main_ensemble",
      locationId: "maple_house",
      slotId,
      roomId: "s_sleep",
      parentId: "character:eldrin",
      relation: "on",
    },
    "item:phone": {
      id: "item:phone",
      name: "Phone",
      kind: "item",
      tier: "main_ensemble",
      locationId: "maple_house",
      slotId,
      roomId: "s_sleep",
      parentId: "character:lyra",
      relation: "held_by",
    },
    "item:scarf": {
      id: "item:scarf",
      name: "Scarf",
      kind: "item",
      tier: "main_ensemble",
      locationId: "maple_house",
      slotId,
      roomId: "s_sleep",
      parentId: "character:eldrin",
      relation: "attached_to",
    },
    "persona:alex": {
      id: "persona:alex",
      name: "Alex",
      kind: "persona",
      tier: "main_ensemble",
      personaId: "alex",
      locationId: "maple_house",
      slotId,
      roomId: "s_entry",
    },
    "npc:patron": {
      id: "npc:patron",
      name: "Patron",
      kind: "character",
      tier: "supporting_npc",
      locationId: "maple_house",
      slotId,
      roomId: "s_living",
    },
    "npc:courier": {
      id: "npc:courier",
      name: "Courier",
      kind: "character",
      tier: "supporting_npc",
      locationId: "maple_house",
      slotId,
      roomId: "s_living",
    },
  };
  state.entities = entities;
  state.roomFlags = { [roomKey(slotId, "s_bath")]: { locked: false, dark: true, broken: false } };
  // Keep the fixture's studio in the lookup shape used by remap callers.
  void studio;
  return state;
}

describe("variant remap", () => {
  test("rewrites rooms, anchors, parents, flags and the active variant atomically", () => {
    const state = studioState();
    const result = remapSlotState(state, {
      slotId,
      oldVariant: createStudioVariant(),
      newVariant: createLoftVariant(),
    });
    expect(result.state.activeVariants[slotId]).toBe("loft");
    expect(result.summary.roomsMatched).toBe(5);
    expect(result.summary.anchorsMatched).toBe(5);
    expect(result.summary.entitiesPromotedToRoot).toBe(0);

    const eldrin = result.state.entities["character:eldrin"]!;
    expect(eldrin.roomId).toBe("l_bedroom");
    expect(eldrin.parentId).toBe("l_bed");
    expect(eldrin.relation).toBe("on");
    expect(result.state.entities["character:lyra"]!.parentId).toBe("character:eldrin");
    expect(result.state.entities["item:phone"]!.parentId).toBe("character:lyra");
    expect(result.state.entities["item:scarf"]!.parentId).toBe("character:eldrin");
    expect(result.state.entities["persona:alex"]!.roomId).toBe("l_entry");
    expect(result.state.entities["npc:patron"]!.roomId).toBe("l_living");
    expect(result.state.roomFlags[roomKey(slotId, "l_bath")]).toEqual({
      locked: false,
      dark: true,
      broken: false,
    });

    const loft = createLoftVariant();
    for (const entity of Object.values(result.state.entities)) {
      if (!entity.parentId) continue;
      if (entity.parentId.startsWith("character:")) {
        expect(result.state.entities[entity.parentId]).toBeDefined();
      } else {
        expect(loft.anchors.some((anchor) => anchor.id === entity.parentId)).toBe(true);
      }
    }
    expect(loft.rooms.find((room) => room.id === "l_bedroom")!.floor).toBe(1);
  });

  test("propagates an unmatched anchor to the matched room root", () => {
    const oldVariant = createStudioVariant();
    oldVariant.anchors.push({
      id: "s_piano",
      roomId: "s_living",
      label: "Piano",
      semanticTag: "piano",
    });
    const state = studioState();
    state.entities["item:metronome"] = {
      id: "item:metronome",
      name: "Metronome",
      kind: "item",
      tier: "main_ensemble",
      locationId: "maple_house",
      slotId,
      roomId: "s_living",
      parentId: "s_piano",
      relation: "on",
    };
    const result = remapSlotState(state, {
      slotId,
      oldVariant,
      newVariant: createLoftVariant(),
    });
    expect(result.summary.anchorsFallback).toBe(1);
    expect(result.summary.entitiesPromotedToRoot).toBe(1);
    expect(result.state.entities["item:metronome"]!.parentId).toBeUndefined();
    expect(result.state.entities["item:metronome"]!.roomId).toBe("l_living");
  });

  test("scores exact semantic tags, exact labels, room role tie-breakers, and lex order", () => {
    const oldVariant = createStudioVariant();
    const newVariant = createLoftVariant();
    const oldAnchor = oldVariant.anchors.find((anchor) => anchor.id === "s_bed")!;
    const candidates = [
      { id: "z_bed", roomId: "l_bedroom", label: "Bed", semanticTag: "bed" },
      { id: "a_bed", roomId: "l_bedroom", label: "Bunk", semanticTag: "bed" },
      { id: "m_cot", roomId: "l_bedroom", label: "Bed", semanticTag: "cot" },
    ];
    newVariant.anchors = candidates;
    const mapped = mapAnchors(oldVariant, newVariant);
    expect(mapped.anchorMap["s_bed"]).toBe("z_bed");

    newVariant.anchors = [
      { id: "b_bed", roomId: "l_bedroom", label: "Bed", semanticTag: "bed" },
      { id: "a_bed", roomId: "l_bedroom", label: "Bed", semanticTag: "bed" },
    ];
    const lexMapped = mapAnchors(oldVariant, newVariant);
    expect(lexMapped.anchorMap["s_bed"]).toBe("a_bed");
    void oldAnchor;

    const oldRooms = createStudioVariant();
    const newRooms: VariantDef = {
      ...createLoftVariant(),
      rooms: [
        ...createLoftVariant().rooms,
        { id: "l_den", name: "Den", role: "living", size: "small", floor: 0 },
      ],
    };
    oldRooms.rooms.push({ id: "s_den", name: "Den", role: "living", size: "small", floor: 0 });
    const roomMapped = mapRooms(oldRooms, newRooms);
    // s_living is already role living and named living; the exact name bonus
    // must win over l_living, while s_den's "Den" matches l_den.
    expect(roomMapped.roomMap["s_den"]).toBe("l_den");
  });

  test("uses embedding similarity when it is supplied", () => {
    const oldVariant = createStudioVariant();
    oldVariant.anchors.push({
      id: "s_couch",
      roomId: "s_living",
      label: "Couch",
      semanticTag: "couch",
    });
    const newVariant = createLoftVariant();
    newVariant.anchors.push({
      id: "l_couch_alt",
      roomId: "l_living",
      label: "Loveseat",
      semanticTag: "loveseat",
    });
    const mapped = mapAnchors(oldVariant, newVariant, (oldText, newText) =>
      oldText === "Couch" && newText === "Loveseat" ? 0.9 : null,
    );
    expect(mapped.anchorMap["s_couch"]).toBe("l_couch_alt");
  });

  test("does not remap entities from another slot", () => {
    const state = studioState();
    state.activeVariants.other_slot = "other";
    state.entities["character:outsider"] = {
      id: "character:outsider",
      name: "Outsider",
      kind: "character",
      tier: "main_ensemble",
      locationId: "cafe",
      slotId: "other_slot",
      roomId: "o_room",
    };
    const result = remapSlotState(state, {
      slotId,
      oldVariant: createStudioVariant(),
      newVariant: createLoftVariant(),
    });
    expect(result.state.entities["character:outsider"]!.roomId).toBe("o_room");
    expect(result.summary.entitiesRemapped).toBe(7);
  });
});
