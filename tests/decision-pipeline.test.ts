import { describe, expect, test } from "bun:test";
import {
  ALL_SENTINELS,
  INTERIOR_SENTINELS,
  LOCATION_SENTINELS,
  PARENT_SENTINELS,
  RELATION_CRITERIA,
  RELATION_IDS,
  applyDecisionAnswers,
  applySceneFooterMovement,
  buildDecisionQuestions,
  fitDecisionState,
  mentionIdentity,
  splitDecisionBatches,
  stripSpatialMapSuffix,
} from "../src/backend/ai/decisionPipeline.ts";
import {
  STARTER_LOFT_ID,
  STARTER_SLOT_ID,
  createDemoChatState,
  createLoftVariant,
  createStarterWorld,
} from "../src/core/fixtures.ts";
import { normalizeSettings } from "../src/core/settings.ts";
import {
  roomKey,
  type AgendaItem,
  type ChatRuntimeState,
  type StoryClock,
  type VariantDef,
  type WorldDef,
} from "../src/core/schema.ts";

const world = createStarterWorld();
const variants = { [STARTER_SLOT_ID]: createLoftVariant() };
const settings = normalizeSettings({ maxQuestionsPerBatch: 8, maxChoiceOptions: 34 });
const state = createDemoChatState("decision-chat");

function built(speaker = "character:eldrin", overrides = {}) {
  return buildDecisionQuestions({
    state,
    variants,
    world,
    activeSpeakerId: speaker,
    settings,
    query: "Eldrin walks into the kitchen.",
    scores: { [STARTER_LOFT_ID]: 0.4, l_kitchen: 0.92 },
    ...overrides,
  });
}

function choice(choiceId: string, probability = 0.95, confidence = 0.9) {
  return {
    type: "choice" as const,
    choice: choiceId,
    probabilities: { [choiceId]: probability },
    confidence,
  };
}

function moveAnswers(
  entityId: string,
  options: { noul?: number; location?: string; room?: string; probability?: number; confidence?: number } = {},
) {
  const noul = options.noul ?? 0.95;
  return {
    [`move:${entityId}`]: { type: "noul" as const, noul },
    [`loc:${entityId}`]: choice(
      options.location ?? "__stay__",
      options.probability ?? 0.95,
      options.confidence ?? 0.9,
    ),
    [`room:${entityId}`]: choice(
      options.room ?? "l_kitchen",
      options.probability ?? 0.95,
      options.confidence ?? 0.9,
    ),
  };
}

describe("decision pipeline", () => {
  test("orders speaker, persona, active-room ensemble, remaining ensemble, then flags", () => {
    const result = built(undefined, {
      settings: { ...settings, autoRouteRoomFlags: true },
    });
    expect(result.plan.order[0]).toBe("move:character:eldrin");
    expect(result.plan.order[1]).toBe("loc:character:eldrin");
    expect(result.plan.order[2]).toBe("room:character:eldrin");
    const personaIndex = result.plan.order.indexOf("move:persona:alex");
    expect(personaIndex).toBeGreaterThan(2);
    const flagIndices = result.plan.order
      .map((key, index) => (key.startsWith("flag:") ? index : -1))
      .filter((index) => index >= 0);
    expect(flagIndices.length).toBe(3);
    expect(flagIndices[0]).toBeGreaterThan(personaIndex);
    expect(result.plan.order).toContain("parent:character:eldrin");
    expect(result.plan.order).toContain("relation:character:eldrin");
  });

  test("splits oversized question sets and scopes sentinels per question kind", () => {
    const result = built();
    expect(result.plan.order.length).toBeGreaterThan(8);
    const batches = splitDecisionBatches(result, 8);
    expect(batches.length).toBeGreaterThan(1);
    expect(batches[0]!.keys[0]).toBe("move:character:eldrin");
    expect(batches.flatMap((batch) => batch.keys)).toEqual(result.plan.order);
    expect(result.questions["loc:character:eldrin"]!.type).toBe("choice");
    expect(result.questions["move:character:eldrin"]!.type).toBe("noul");
    const loc = result.questions["loc:character:eldrin"]!;
    const room = result.questions["room:character:eldrin"]!;
    const parent = result.questions["parent:character:eldrin"]!;
    const relation = result.questions["relation:character:eldrin"]!;
    if (loc.type !== "choice" || room.type !== "choice" || parent.type !== "choice" || relation.type !== "choice") {
      throw new Error("Expected choice questions.");
    }
    for (const sentinel of LOCATION_SENTINELS) expect(loc.criteria[sentinel]).toBeDefined();
    for (const sentinel of INTERIOR_SENTINELS) expect(room.criteria[sentinel]).toBeDefined();
    for (const sentinel of PARENT_SENTINELS) expect(parent.criteria[sentinel]).toBeDefined();
    for (const misplaced of [
      "__leave_building__",
      "__unmapped_room__",
      "__room_root__",
    ]) {
      expect(loc.criteria[misplaced]).toBeUndefined();
    }
    expect(room.criteria.__unmapped__).toBeUndefined();
    expect(room.criteria.__room_root__).toBeUndefined();
    expect(parent.criteria.__unmapped__).toBeUndefined();
    expect(parent.criteria.__unmapped_room__).toBeUndefined();
    expect(parent.criteria.__leave_building__).toBeUndefined();
    expect(Object.keys(relation.criteria).sort()).toEqual([...RELATION_IDS].sort());
    for (const sentinel of ALL_SENTINELS) {
      expect(relation.criteria[sentinel]).toBeUndefined();
    }
    for (const relationId of RELATION_IDS) {
      expect(RELATION_CRITERIA[relationId]).toBeTruthy();
    }
  });

  test("a confident destination pulls a move even when the move probability is low", () => {
    const plan = built();
    // Aggressive movement: the model is unsure whether this is a "move", but
    // confidently chooses the room the scene places the character in.
    const lowNoul = applyDecisionAnswers(state, {
      answers: moveAnswers("character:eldrin", { noul: 0.2 }),
      plan: plan.plan,
      variants,
      world,
      settings,
      mention: "kitchen",
      mentionHash: mentionIdentity("kitchen").mentionHash,
    });
    expect(lowNoul.appliedEntities).toContain("character:eldrin");
    expect(lowNoul.state.entities["character:eldrin"]!.roomId).toBe("l_kitchen");

    // No destination drift: low move probability plus a stay choice is a no-op.
    const stays = applyDecisionAnswers(state, {
      answers: moveAnswers("character:eldrin", { noul: 0.2, room: "__stay__" }),
      plan: plan.plan,
      variants,
      world,
      settings,
      mention: "kitchen",
      mentionHash: mentionIdentity("kitchen").mentionHash,
    });
    expect(stays.appliedEntities).toEqual([]);
    expect(stays.state.entities["character:eldrin"]!.roomId).toBe("l_bedroom");

    // The destination choice still needs a usable probability/confidence.
    const lowChoice = applyDecisionAnswers(state, {
      answers: moveAnswers("character:eldrin", { probability: 0.4, confidence: 0.9 }),
      plan: plan.plan,
      variants,
      world,
      settings,
      mention: "kitchen",
      mentionHash: mentionIdentity("kitchen").mentionHash,
    });
    expect(lowChoice.appliedEntities).toEqual([]);

    const applied = applyDecisionAnswers(state, {
      answers: moveAnswers("character:eldrin"),
      plan: plan.plan,
      variants,
      world,
      settings,
      mention: "kitchen",
      mentionHash: mentionIdentity("kitchen").mentionHash,
    });
    expect(applied.appliedEntities).toContain("character:eldrin");
    expect(applied.state.entities["character:eldrin"]!.roomId).toBe("l_kitchen");
    expect(applied.state.entities["character:eldrin"]!.parentId).toBeUndefined();
  });

  test("the preset status footer forces the speaker and persona to its room", () => {
    const plan = built();
    const answers: Record<string, any> = {};
    for (const key of plan.plan.order) {
      if (key.startsWith("move:")) answers[key] = { type: "noul", noul: 0 };
      else if (key.startsWith("loc:") || key.startsWith("room:") || key.startsWith("parent:")) {
        answers[key] = choice("__stay__");
      } else if (key.startsWith("relation:")) answers[key] = choice("in");
      else if (key.startsWith("flag:")) answers[key] = { type: "noul", noul: 0.1 };
    }
    const footer =
      "[ 🕰️ 10:40 AM | CanonDay#2 - Tuesday | 📍 Maple House - Kitchen | 🌤️ Bright studio lights ]";
    expect(
      applySceneFooterMovement(answers, {
        content: `Story text.\n${footer}`,
        state,
        world,
        variants,
        activeSpeakerId: "character:eldrin",
        trackPersona: true,
        plan: plan.plan,
      }),
    ).toBe(true);
    const result = applyDecisionAnswers(state, {
      answers,
      plan: plan.plan,
      variants,
      world,
      settings,
      mention: "kitchen",
      mentionHash: mentionIdentity("kitchen").mentionHash,
    });
    expect(result.state.entities["character:eldrin"]!.roomId).toBe("l_kitchen");
    expect(result.state.entities["persona:alex"]!.roomId).toBe("l_kitchen");
  });

  test("the status footer overrides a model move that contradicts it", () => {
    const plan = built();
    const answers: Record<string, any> = {};
    for (const key of plan.plan.order) {
      if (key.startsWith("move:")) answers[key] = { type: "noul", noul: 0.95 };
      else if (key.startsWith("loc:")) answers[key] = choice("__stay__");
      else if (key.startsWith("room:")) answers[key] = choice("l_kitchen");
      else if (key.startsWith("parent:")) answers[key] = choice("__stay__");
      else if (key.startsWith("relation:")) answers[key] = choice("in");
      else if (key.startsWith("flag:")) answers[key] = { type: "noul", noul: 0.1 };
    }
    applySceneFooterMovement(answers, {
      content: "[ 🕰️ 10:40 AM | CanonDay#2 - Tuesday | 📍 Maple House - Bedroom | 🌤️ Bright ]",
      state,
      world,
      variants,
      activeSpeakerId: "character:eldrin",
      trackPersona: true,
      plan: plan.plan,
    });
    const result = applyDecisionAnswers(state, {
      answers,
      plan: plan.plan,
      variants,
      world,
      settings,
      mention: "kitchen",
      mentionHash: mentionIdentity("kitchen").mentionHash,
    });
    // Eldrin was already in the bedroom; the persona is pulled there from entry.
    expect(result.state.entities["character:eldrin"]!.roomId).toBe("l_bedroom");
    expect(result.state.entities["persona:alex"]!.roomId).toBe("l_bedroom");
  });

  test("an active schedule pin overrides a conflicting footer building and keeps the resolved room", () => {
    const pinnedWorld: WorldDef = {
      ...world,
      id: "pinned_world",
      locations: [
        {
          ...world.locations[0]!,
          id: "hololive_hq",
          name: "Hololive HQ",
          slotId: "hq_slot",
        },
        {
          ...world.locations[0]!,
          id: "atelier_spa",
          name: "Atelier & Spa",
          slotId: "atelier_slot",
        },
      ],
    };
    const hqVariant: VariantDef = {
      ...createLoftVariant(),
      id: "hq_variant",
      slotId: "hq_slot",
      rooms: [
        { id: "room_lobby", name: "Marble Lobby", role: "entry", size: "large", floor: 0 },
        {
          id: "room_wardrobe",
          name: "Wardrobe & Costume Store",
          role: "storage",
          size: "medium",
          floor: 0,
        },
      ],
    };
    const atelierVariant: VariantDef = {
      ...createLoftVariant(),
      id: "atelier_variant",
      slotId: "atelier_slot",
      rooms: [
        { id: "room_entry", name: "Reception", role: "entry", size: "small", floor: 0 },
        { id: "room_hall", name: "Atelier Hall", role: "hall", size: "medium", floor: 0 },
        { id: "room_fitting", name: "Fitting Atelier", role: "other", size: "medium", floor: 0 },
      ],
    };
    const pinnedVariants = { hq_slot: hqVariant, atelier_slot: atelierVariant };
    const pinnedState: ChatRuntimeState = {
      ...createDemoChatState("pinned-chat"),
      worldId: "pinned_world",
      activeVariants: { hq_slot: "hq_variant", atelier_slot: "atelier_variant" },
      entities: {
        "character:eldrin": {
          id: "character:eldrin",
          name: "Eldrin",
          kind: "character",
          tier: "main_ensemble",
          characterId: "eldrin",
          locationId: "hololive_hq",
          slotId: "hq_slot",
          roomId: "room_lobby",
        },
        "persona:alex": {
          id: "persona:alex",
          name: "Alex",
          kind: "persona",
          tier: "main_ensemble",
          personaId: "alex",
          locationId: "hololive_hq",
          slotId: "hq_slot",
          roomId: "room_lobby",
        },
      },
    };
    const clock: StoryClock = {
      day: 3,
      weekday: "Wed",
      minutes: 605,
      slot: "morning",
      source: "story_data",
    };
    const agenda: AgendaItem[] = [
      {
        id: "agenda_fitting",
        title: "Fittings at the atelier",
        slot: "morning",
        status: "next",
        dayOffset: 1,
        timeMinutes: 600,
        who: "Eldrin",
        locationId: "atelier_spa",
        locationLabel: "Atelier & Spa",
        storyDay: 3,
      },
    ];
    const pinnedBuilt = buildDecisionQuestions({
      state: pinnedState,
      variants: pinnedVariants,
      world: pinnedWorld,
      activeSpeakerId: "character:eldrin",
      settings,
      query: "She has arrived to her destination.",
    });
    const pinnedAnswers: Record<string, any> = {};
    for (const key of pinnedBuilt.plan.order) {
      if (key.startsWith("move:")) pinnedAnswers[key] = { type: "noul", noul: 0.95 };
      else if (key.startsWith("loc:")) pinnedAnswers[key] = choice("hololive_hq");
      else if (key.startsWith("room:")) pinnedAnswers[key] = choice("room_lobby");
      else if (key.startsWith("parent:")) pinnedAnswers[key] = choice("__stay__");
      else if (key.startsWith("relation:")) pinnedAnswers[key] = choice("in");
      else if (key.startsWith("flag:")) pinnedAnswers[key] = { type: "noul", noul: 0.1 };
    }
    const forcedMoves: Record<
      string,
      { locationId: string; slotId?: string; roomId?: string }
    > = {};
    expect(
      applySceneFooterMovement(pinnedAnswers, {
        content:
          "Story text.\n[ 🕰️ 10:05 AM | CanonDay#3 - Wednesday | 📍 Hololive HQ - Costume Atelier | 🌤️ Day ]",
        state: pinnedState,
        world: pinnedWorld,
        variants: pinnedVariants,
        activeSpeakerId: "character:eldrin",
        trackPersona: true,
        plan: pinnedBuilt.plan,
        agendaItems: agenda,
        storyClock: clock,
        forcedMoves,
      }),
    ).toBe(true);
    expect(forcedMoves["character:eldrin"]).toEqual({
      locationId: "atelier_spa",
      slotId: "atelier_slot",
      roomId: "room_fitting",
    });
    const result = applyDecisionAnswers(pinnedState, {
      answers: pinnedAnswers,
      plan: pinnedBuilt.plan,
      variants: pinnedVariants,
      world: pinnedWorld,
      settings,
      forcedMoves,
      mention: "destination",
      mentionHash: mentionIdentity("destination").mentionHash,
    });
    expect(result.state.entities["character:eldrin"]).toMatchObject({
      locationId: "atelier_spa",
      roomId: "room_fitting",
    });
    expect(result.state.entities["persona:alex"]).toMatchObject({
      locationId: "atelier_spa",
      roomId: "room_fitting",
    });
  });

  test("skips a manually modified entity while applying an untouched entity", () => {
    const plan = built();
    const answers = {
      ...moveAnswers("character:eldrin"),
      ...moveAnswers("character:lyra"),
    };
    const result = applyDecisionAnswers(state, {
      answers,
      plan: plan.plan,
      variants,
      world,
      settings,
      blockedEntityIds: new Set(["character:eldrin"]),
      mention: "kitchen",
      mentionHash: mentionIdentity("kitchen").mentionHash,
    });
    expect(result.skippedManual).toBeGreaterThanOrEqual(1);
    expect(result.state.entities["character:eldrin"]!.roomId).toBe("l_bedroom");
    expect(result.state.entities["character:lyra"]!.roomId).toBe("l_kitchen");
    expect(result.appliedEntities).toEqual(["character:lyra"]);
  });

  test("raises unmapped only above the probability gate and below embedding similarity", () => {
    const plan = built();
    const answers = moveAnswers("character:eldrin", {
      location: "__unmapped__",
      probability: 0.96,
      confidence: 0.91,
    });
    const pending = applyDecisionAnswers(state, {
      answers,
      plan: plan.plan,
      variants,
      world,
      settings,
      mention: "  The  Night Market! ",
      mentionHash: mentionIdentity("  The  Night Market! ").mentionHash,
    });
    expect(pending.unmapped).toHaveLength(1);
    expect(pending.unmapped[0]!.kind).toBe("location");
    expect(pending.unmapped[0]!.mention).toBe("the night market");

    const suppressed = applyDecisionAnswers(state, {
      answers,
      plan: plan.plan,
      variants,
      world,
      settings,
      locationBestSimilarity: { "character:eldrin": 0.99 },
      mention: "The Night Market",
      mentionHash: mentionIdentity("The Night Market").mentionHash,
    });
    expect(suppressed.unmapped).toHaveLength(0);
    expect(suppressed.appliedEntities).toEqual([]);

    const lowProbability = applyDecisionAnswers(state, {
      answers: moveAnswers("character:eldrin", {
        location: "__unmapped__",
        probability: 0.5,
      }),
      plan: plan.plan,
      variants,
      world,
      settings,
      mention: "Somewhere",
      mentionHash: mentionIdentity("Somewhere").mentionHash,
    });
    expect(lowProbability.unmapped).toHaveLength(0);
  });

  test("applies room flag noul answers only with opt-in and the 0.85 gate", () => {
    const flagSettings = normalizeSettings({
      maxQuestionsPerBatch: 8,
      maxChoiceOptions: 34,
      autoRouteRoomFlags: true,
    });
    const plan = built(undefined, { settings: flagSettings });
    expect(plan.plan.order.filter((key) => key.startsWith("flag:")).length).toBe(3);
    const room = roomKey(STARTER_SLOT_ID, "l_bedroom");
    const answers = {
      [`flag:locked:${room}`]: { type: "noul" as const, noul: 0.95 },
      [`flag:dark:${room}`]: { type: "noul" as const, noul: 0.1 },
      [`flag:broken:${room}`]: { type: "noul" as const, noul: 0.2 },
    };
    const result = applyDecisionAnswers(state, {
      answers,
      plan: plan.plan,
      variants,
      world,
      settings: flagSettings,
      mention: "door",
      mentionHash: mentionIdentity("door").mentionHash,
    });
    expect(result.appliedFlags).toContain(`${room}:locked`);
    expect(result.state.roomFlags[room]!.locked).toBe(true);
    expect(result.state.roomFlags[room]!.dark).toBe(false);

    const conservativeSettings = normalizeSettings({});
    const noFlags = built(undefined, { settings: conservativeSettings });
    expect(noFlags.plan.order.some((key) => key.startsWith("flag:"))).toBe(false);
    const conservative = applyDecisionAnswers(state, {
      answers: {
        [`flag:locked:${room}`]: { type: "noul" as const, noul: 0.84 },
      },
      plan: plan.plan,
      variants,
      world,
      settings: flagSettings,
      mention: "door",
      mentionHash: mentionIdentity("door").mentionHash,
    });
    expect(conservative.appliedFlags).not.toContain(`${room}:locked`);
  });

  test("prunes unmentioned distant and muted ensemble members unless named", () => {
    const custom = structuredClone(state);
    custom.entities["character:cora"] = {
      id: "character:cora",
      name: "Cora",
      kind: "character",
      tier: "main_ensemble",
      characterId: "cora",
      locationId: "maple_house",
      slotId: STARTER_SLOT_ID,
      roomId: "l_kitchen",
      muted: true,
    };
    const quiet = built("character:eldrin", {
      state: custom,
      query: "Eldrin stays by the bed.",
      recentText: "Eldrin stays by the bed.",
    });
    expect(quiet.plan.order).toContain("move:character:eldrin");
    expect(quiet.plan.order).toContain("move:character:lyra"); // same active room
    expect(quiet.plan.order).toContain("move:persona:alex"); // tracked persona
    expect(quiet.plan.order).not.toContain("move:character:cora");
    expect(quiet.plan.order).not.toContain("parent:character:cora");

    const named = built("character:eldrin", {
      state: custom,
      query: "Cora waits in the kitchen.",
      recentText: "Cora waits in the kitchen.",
    });
    expect(named.plan.order).toContain("move:character:cora");
    expect(named.plan.order).toContain("parent:character:cora");
  });

  test("applies containment and a discriminating relation without a room move", () => {
    const plan = built();
    const target = structuredClone(state);
    target.entities["character:eldrin"]!.parentId = "l_bed";
    target.entities["character:eldrin"]!.relation = "on";
    const applied = applyDecisionAnswers(target, {
      answers: {
        "move:character:eldrin": { type: "noul", noul: 0.1 },
        "loc:character:eldrin": choice("__stay__"),
        "room:character:eldrin": choice("__stay__"),
        "parent:character:eldrin": choice("l_wardrobe"),
        "relation:character:eldrin": choice("leaning_on"),
      },
      plan: plan.plan,
      variants,
      world,
      settings,
      mention: "wardrobe",
      mentionHash: mentionIdentity("wardrobe").mentionHash,
    });
    expect(applied.state.entities["character:eldrin"]!.parentId).toBe("l_wardrobe");
    expect(applied.state.entities["character:eldrin"]!.relation).toBe("leaning_on");
    expect(applied.appliedEntities).toContain("character:eldrin");
    expect(applied.questionOutcomes["relation:character:eldrin"]!.outcome).toBe("applied");
  });

  test("trims optional state detail under the token budget", () => {
    const result = built();
    expect(JSON.stringify(result.state).length).toBeLessThanOrEqual(16_000);
    const compact = fitDecisionState(result.state, 2000);
    expect(JSON.stringify(compact).length).toBeLessThanOrEqual(2500);
    expect(compact).toBeTruthy();
  });

  test("strips our injected Spatial Map suffix before putting recent text in state", () => {
    const raw = "Eldrin crosses the room.\n[Spatial Map]\nPOV: Eldrin\nPresent: Eldrin";
    expect(stripSpatialMapSuffix(raw)).toBe("Eldrin crosses the room.");
    const result = buildDecisionQuestions({
      state,
      variants,
      world,
      activeSpeakerId: "character:eldrin",
      settings,
      query: raw,
      recentText: raw,
    });
    expect(JSON.stringify(result.state)).toContain("Eldrin crosses the room.");
    expect(JSON.stringify(result.state)).not.toContain("[Spatial Map]");
  });
});
