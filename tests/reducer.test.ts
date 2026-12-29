import { describe, expect, test } from "bun:test";
import { createDemoChatState, createLoftVariant } from "../src/core/fixtures.ts";
import type { ChatRuntimeState, EntityDef, VariantDef } from "../src/core/schema.ts";
import {
  archiveSupportingAtLocation,
  demoteEntity,
  promoteEntity,
  setEntityParent,
  type MutationEnv,
  type MutationResult,
} from "../src/core/reducer.ts";

const slotId = "main_apartment";
const loft = createLoftVariant();

function env(): MutationEnv {
  return {
    variants: { [slotId]: loft },
    getLocationForSlot: () => "maple_house",
  };
}

function addEntity(state: ChatRuntimeState, entity: EntityDef): void {
  state.entities[entity.id] = entity;
}

function expectOk(result: MutationResult): asserts result is Extract<MutationResult, { ok: true }> {
  expect(result.ok).toBe(true);
}

describe("containment reducer", () => {
  test("rejects self-parenting and indirect cycles", () => {
    const state = createDemoChatState();
    const self = setEntityParent(
      state,
      env(),
      "character:eldrin",
      { kind: "entity", id: "character:eldrin" },
      "on",
    );
    expect(self.ok).toBe(false);
    if (!self.ok) expect(self.error.code).toBe("CYCLE_DETECTED");

    const indirect = setEntityParent(
      state,
      env(),
      "character:lyra",
      { kind: "entity", id: "item:phone" },
      "on",
    );
    expect(indirect.ok).toBe(false);
    if (!indirect.ok) expect(indirect.error.code).toBe("CYCLE_DETECTED");
  });

  test("rejects a depth overflow including the moving parent's subtree height", () => {
    const state = createDemoChatState();
    addEntity(state, {
      id: "character:mara",
      name: "Mara",
      kind: "character",
      tier: "main_ensemble",
      locationId: "maple_house",
      slotId,
      roomId: "l_bedroom",
      parentId: "l_bed",
      relation: "on",
    });
    const result = setEntityParent(
      state,
      env(),
      "character:eldrin",
      { kind: "entity", id: "character:mara" },
      "on",
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("MAX_DEPTH_EXCEEDED");
  });

  test("rejects a parent in another location slot", () => {
    const other: VariantDef = {
      schemaVersion: 1,
      id: "other_variant",
      slotId: "other_slot",
      name: "Other",
      floors: [{ z: 0, name: "Floor 1" }],
      rooms: [
        { id: "o_room", name: "Other Room", role: "living", size: "small", floor: 0 },
      ],
      anchors: [{ id: "o_chair", roomId: "o_room", label: "Chair", semanticTag: "chair" }],
      doors: [],
      stairs: [],
    };
    const state = createDemoChatState();
    state.activeVariants.other_slot = "other_variant";
    addEntity(state, {
      id: "character:stranger",
      name: "Stranger",
      kind: "character",
      tier: "main_ensemble",
      locationId: "main_apartment",
      slotId: "other_slot",
      roomId: "o_room",
    });
    const result = setEntityParent(
      state,
      { variants: { [slotId]: loft, other_slot: other } },
      "character:eldrin",
      { kind: "anchor", id: "o_chair" },
      "on",
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("CROSS_SLOT_PARENT");
  });

  test("cascades portable relations and detaches static ones to the old room root", () => {
    const state = createDemoChatState();
    addEntity(state, {
      id: "item:book",
      name: "Book",
      kind: "item",
      tier: "main_ensemble",
      locationId: "maple_house",
      slotId,
      roomId: "l_bedroom",
      parentId: "character:eldrin",
      relation: "beside",
    });
    const result = setEntityParent(
      state,
      env(),
      "character:eldrin",
      { kind: "room_root", slotId, roomId: "l_entry" },
    );
    expectOk(result);
    const after = result.state;
    expect(after.entities["character:eldrin"]!.roomId).toBe("l_entry");
    expect(after.entities["character:eldrin"]!.parentId).toBeUndefined();
    for (const id of ["character:lyra", "item:phone", "item:scarf"]) {
      expect(after.entities[id]!.roomId).toBe("l_entry");
    }
    expect(after.entities["item:phone"]!.parentId).toBe("character:lyra");
    expect(after.entities["item:scarf"]!.parentId).toBe("character:eldrin");
    expect(after.entities["item:book"]!.roomId).toBe("l_bedroom");
    expect(after.entities["item:book"]!.parentId).toBeUndefined();
    expect(after.entities["item:book"]!.relation).toBeUndefined();
    expect(new Set(result.cascaded)).toEqual(
      new Set(["character:lyra", "item:phone", "item:scarf"]),
    );
    expect(result.detached).toEqual(["item:book"]);
  });

  test("auto-promotes a supporting NPC when a main entity nests on it", () => {
    const state = createDemoChatState();
    addEntity(state, {
      id: "character:newcomer",
      name: "Newcomer",
      kind: "character",
      tier: "main_ensemble",
      locationId: "maple_house",
      slotId,
      roomId: "l_living",
    });
    const result = setEntityParent(
      state,
      env(),
      "character:newcomer",
      { kind: "entity", id: "npc:patron" },
      "beside",
    );
    expectOk(result);
    const patron = result.state.entities["npc:patron"]!;
    expect(patron.tier).toBe("main_ensemble");
    expect(patron.promotedByRelation).toBe(true);
    expect(patron.archived).toBe(false);
    expect(result.promoted).toEqual({
      entityId: "npc:patron",
      from: "supporting_npc",
      to: "main_ensemble",
    });
  });

  test("keeps supporting NPCs coarse unless promoted", () => {
    const state = createDemoChatState();
    const result = setEntityParent(
      state,
      env(),
      "npc:patron",
      { kind: "entity", id: "character:lyra" },
      "beside",
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("SUPPORTING_CANNOT_NEST");
  });

  test("promote clears archive and demote requires no children", () => {
    const promoted = promoteEntity(createDemoChatState(), "npc:patron");
    expectOk(promoted);
    expect(promoted.state.entities["npc:patron"]!.tier).toBe("main_ensemble");
    expect(promoted.state.entities["npc:patron"]!.archived).toBe(false);

    const blocked = demoteEntity(createDemoChatState(), "character:eldrin");
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) expect(blocked.error.code).toBe("HAS_CHILDREN");

    const demoted = demoteEntity(createDemoChatState(), "persona:alex");
    expectOk(demoted);
    expect(demoted.state.entities["persona:alex"]!.tier).toBe("supporting_npc");
  });

  test("archives left-behind supporting NPCs only when no main ensemble remains", () => {
    const state = createDemoChatState();
    const kept = archiveSupportingAtLocation(state, "maple_house");
    expectOk(kept);
    expect(kept.state.entities["npc:patron"]!.archived).toBeUndefined();

    const abandoned = createDemoChatState();
    for (const entity of Object.values(abandoned.entities)) {
      if (entity.tier === "main_ensemble") entity.locationId = "diner";
    }
    const archived = archiveSupportingAtLocation(abandoned, "maple_house");
    expectOk(archived);
    expect(archived.state.entities["npc:patron"]!.archived).toBe(true);
    expect(archived.state.entities["npc:courier"]!.archived).toBe(true);
  });

  test("moving an anchor parent across rooms cascades held and attached children", () => {
    const state = createDemoChatState();
    addEntity(state, {
      id: "item:key",
      name: "Key",
      kind: "item",
      tier: "main_ensemble",
      locationId: "maple_house",
      slotId,
      roomId: "l_living",
      parentId: "character:lyra",
      relation: "held_by",
    });
    const result = setEntityParent(
      state,
      env(),
      "character:lyra",
      { kind: "room_root", slotId, roomId: "l_living" },
    );
    expectOk(result);
    expect(result.state.entities["item:phone"]!.roomId).toBe("l_living");
    expect(result.state.entities["item:key"]!.roomId).toBe("l_living");
    expect(result.state.entities["character:lyra"]!.parentId).toBeUndefined();
    // Scarf is on Eldrin, not Lyra, so it must not move with Lyra.
    expect(result.state.entities["item:scarf"]!.roomId).toBe("l_bedroom");
  });
});
