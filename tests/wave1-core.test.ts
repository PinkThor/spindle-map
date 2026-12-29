import { describe, expect, test } from "bun:test";
import {
  planCheckpointRewind,
  recordTurnCheckpoint,
} from "../src/core/checkpoints.ts";
import {
  appendEntry,
  cloneState,
  contentHash,
  createChatDocument,
  type ChatDocument,
  type ProcessedTurn,
} from "../src/core/journal.ts";
import {
  buildAliasTable,
  entityAliasNames,
  locationAliasNames,
} from "../src/core/aliasTable.ts";
import {
  detectSceneSignals,
  skipsInteriorBackfill,
} from "../src/core/sceneSignals.ts";
import {
  matchLocationAlias,
  matchLocationAliasDetailed,
} from "../src/core/locationMatch.ts";
import {
  buildDecisionQuestions,
  applyDecisionAnswers,
  applySceneSignalRouting,
} from "../src/backend/ai/decisionPipeline.ts";
import {
  buildLocationAdjacency,
  reachableLocations,
  nearestLocations,
} from "../src/core/topology.ts";
import {
  STARTER_LOFT_ID,
  STARTER_SLOT_ID,
  createDemoChatState,
  createHololiveQuarterWorld,
  createLoftVariant,
  createStarterWorld,
} from "../src/core/fixtures.ts";
import { normalizeSettings } from "../src/core/settings.ts";
import { buildPayloadStats, stateChars } from "../src/core/payloadStats.ts";
import type { ChatRuntimeState } from "../src/core/schema.ts";

describe("reconciliation sanity", () => {
  test("live-only modules and cancel-fix helpers are present in the merged tree", async () => {
    const furniture = await import("../src/core/furnitureLayout.ts");
    const scene = await import("../src/core/sceneLocation.ts");
    const iso = await import("../src/core/isoLayout.ts");
    expect(typeof furniture.resolveFurnitureInstances).toBe("function");
    expect(typeof scene.parseSceneFooter).toBe("function");
    expect(typeof iso.healManualOverlaps).toBe("function");
    // The generated furniture audit is deterministic and bounded.
    const world = createHololiveQuarterWorld();
    expect(world.locations.length).toBeGreaterThanOrEqual(12);
  });

  test("followCameraDefault is optional, validates values and defaults to featured_npc", () => {
    expect(normalizeSettings({}).followCameraDefault).toBe("featured_npc");
    expect(normalizeSettings({ followCameraDefault: "pov" }).followCameraDefault).toBe("pov");
    expect(normalizeSettings({ followCameraDefault: "free" }).followCameraDefault).toBe("free");
    expect(
      normalizeSettings({ followCameraDefault: "orbiting" }).followCameraDefault,
    ).toBe("featured_npc");
  });
});

describe("branching history checkpoints", () => {
  const base = createDemoChatState("checkpoint-chat");
  const turn = (index: number, swipe = 0, text = `turn ${index}`) => ({
    key: `m${index}:${swipe}`,
    messageId: `m${index}`,
    swipeId: swipe,
    turnIndex: index,
    messageHash: contentHash(text),
  });
  const stateFor = (index: number): ChatRuntimeState => {
    const state = cloneState(base);
    state.entities["character:eldrin"] = {
      ...state.entities["character:eldrin"]!,
      locationId: index % 2 === 0 ? "maple_house" : "civic_center",
    };
    return state;
  };
  const processed = (
    index: number,
    swipe = 0,
    text = `turn ${index}`,
  ): ProcessedTurn => ({
    contentHash: contentHash(text),
    messageId: `m${index}`,
    swipeId: swipe,
    turnIndex: index,
    at: index,
    outcome: "applied",
  });

  function seededDoc(turns: ReturnType<typeof turn>[]): ChatDocument {
    let doc = createChatDocument("checkpoint-chat", base);
    for (const entry of turns) {
      const after = stateFor(entry.turnIndex);
      const appended = appendEntry(doc, {
        key: entry.key,
        source: "decision",
        before: cloneState(doc.baseline),
        after,
        messageId: entry.messageId,
        swipeId: entry.swipeId,
        contentHash: entry.messageHash,
        turnIndex: entry.turnIndex,
      });
      doc = appended.doc;
      doc = recordTurnCheckpoint(doc, {
        key: entry.key,
        turnIndex: entry.turnIndex,
        messageHash: entry.messageHash,
        state: after,
      });
    }
    return {
      ...doc,
      processedTurns: Object.fromEntries(
        turns.map((entry) => [
          `${entry.messageId}:${entry.swipeId}:${entry.messageHash}`,
          processed(entry.turnIndex, entry.swipeId, `turn ${entry.turnIndex}`),
        ]),
      ),
    };
  }

  test("a swipe rewinds state to the latest checkpoint before the changed turn", () => {
    const turns = [turn(0), turn(1), turn(2)];
    const doc = seededDoc(turns);
    expect(doc.checkpointCount).toBe(3);
    const swiped = [...turns.slice(0, 2), turn(2, 1, "a different timeline")];
    const result = planCheckpointRewind(doc, swiped);
    expect(result.rewound).toBe(true);
    expect(result.divergence?.reason).toBe("swiped");
    expect(result.divergence?.turnIndex).toBe(2);
    expect(result.rewindToTurn).toBe(1);
    expect(result.doc.lastRewoundToTurn).toBe(1);
    expect(result.doc.checkpointCount).toBe(2);
    expect(result.doc.baseline.entities["character:eldrin"]!.locationId).toBe("civic_center");
    expect(result.doc.journal.filter((entry) => entry.source === "decision")).toHaveLength(0);
    expect(Object.values(result.doc.processedTurns ?? {}).map((t) => t.turnIndex)).toEqual([0, 1]);
  });

  test("an edit rewinds to the prior checkpoint and a deleted message rewinds too", () => {
    const turns = [turn(0), turn(1), turn(2)];
    const doc = seededDoc(turns);
    const edited = [
      turn(0),
      { ...turn(1), messageHash: contentHash("edited turn 1") },
      turns[2]!,
    ];
    const editResult = planCheckpointRewind(doc, edited);
    expect(editResult.rewound).toBe(true);
    expect(editResult.divergence?.reason).toBe("edited");
    expect(editResult.divergence?.turnIndex).toBe(1);
    expect(editResult.rewindToTurn).toBe(0);
    expect(editResult.doc.baseline.entities["character:eldrin"]!.locationId).toBe("maple_house");

    const deleted = planCheckpointRewind(doc, [turn(0), turn(1)]);
    expect(deleted.rewound).toBe(true);
    expect(deleted.divergence?.reason).toBe("deleted");
    expect(deleted.divergence?.turnIndex).toBe(2);
    expect(deleted.rewindToTurn).toBe(1);
  });

  test("changing an earlier no-longer-routed turn still rewinds and the ring is bounded", () => {
    const turns = [turn(0), turn(1)];
    const doc = seededDoc(turns);
    const changedTail = planCheckpointRewind(doc, [
      turns[0]!,
      { ...turns[1], messageHash: contentHash("unrouted edit") },
    ]);
    expect(changedTail.rewound).toBe(true);
    expect(changedTail.rewindToTurn).toBe(0);
    expect(changedTail.doc.checkpointCount).toBe(1);

    let ring = createChatDocument("ring", base);
    for (let index = 0; index < 30; index += 1) {
      ring = recordTurnCheckpoint(ring, {
        key: `m${index}:0`,
        turnIndex: index,
        messageHash: contentHash(`ring ${index}`),
        state: stateFor(index),
      });
    }
    expect(ring.checkpointCount).toBe(24);
    expect(ring.turnCheckpoints).toHaveLength(24);
    expect(ring.turnCheckpoints![0]!.turnIndex).toBe(6);
    expect(ring.turnCheckpoints![23]!.turnIndex).toBe(29);
  });
});

describe("scene-cut, in-transit and alias routing", () => {
  const world = createStarterWorld();
  const variants = { [STARTER_SLOT_ID]: createLoftVariant() };
  const settings = normalizeSettings({});
  const state = createDemoChatState("scene-chat");

  test("explicit time-skip scene-cuts relocate; phone mentions and physical prose do not", () => {
    const cut = detectSceneSignals({
      content:
        "The next morning, everyone meets at the Ember & Oak Cafe. [ 🕰️ 9:00 AM | 📍 Ember & Oak Cafe ]",
      world,
      variants,
      activeSpeakerId: "character:eldrin",
      currentLocationId: "maple_house",
    });
    expect(cut.frame).toBe("scene_cut");
    expect(cut.timeSkip).toBe(true);
    expect(cut.destination?.locationId).toBe("cafe");
    expect(skipsInteriorBackfill(cut)).toBe(true);

    const phone = detectSceneSignals({
      content:
        "Eldrin is on the phone with Lyra, who is at the Ember & Oak Cafe.",
      world,
      variants,
      activeSpeakerId: "character:eldrin",
      currentLocationId: "maple_house",
    });
    expect(phone.frame).toBe("phone");
    expect(phone.destination).toBeUndefined();

    const physical = detectSceneSignals({
      content: "Eldrin walks over to the Ember & Oak Cafe.",
      world,
      variants,
      activeSpeakerId: "character:eldrin",
      currentLocationId: "maple_house",
    });
    expect(physical.frame).toBe("physical");
    expect(physical.sceneCut).toBe(false);
  });

  test("a transit scene keeps the cast between pins and records inTransit", () => {
    const transit = detectSceneSignals({
      content: "They are on the train to Central Station, watching the river slide past.",
      world,
      variants,
      activeSpeakerId: "character:eldrin",
      currentLocationId: "maple_house",
    });
    expect(transit.frame).toBe("in_transit");
    expect(transit.inTransit?.mode).toBe("train");
    expect(transit.inTransit?.toLocationId).toBe("station_central");
    expect(skipsInteriorBackfill(transit)).toBe(true);
  });

  test("scene routing forces an exact destination and stamps a scene_cut trace", () => {
    const built = buildDecisionQuestions({
      state,
      variants,
      world,
      activeSpeakerId: "character:eldrin",
      settings,
      query: "The next morning, everyone meets at the Ember & Oak Cafe.",
      disablePruning: true,
    });
    const answers: Record<string, any> = {};
    for (const key of built.plan.order) {
      if (key.startsWith("move:")) answers[key] = { type: "noul", noul: 0 };
      else if (key.startsWith("loc:") || key.startsWith("room:") || key.startsWith("parent:")) {
        answers[key] = {
          type: "choice",
          choice: "__stay__",
          probabilities: { __stay__: 1 },
          confidence: 1,
        };
      } else if (key.startsWith("relation:")) {
        answers[key] = {
          type: "choice",
          choice: "in",
          probabilities: { in: 1 },
          confidence: 1,
        };
      } else if (key.startsWith("flag:")) answers[key] = { type: "noul", noul: 0 };
    }
    const signal = detectSceneSignals({
      content: "The next morning, everyone meets at the Ember & Oak Cafe.",
      world,
      variants,
      activeSpeakerId: "character:eldrin",
      currentLocationId: "maple_house",
    });
    const routing = applySceneSignalRouting(answers, {
      signal,
      state,
      world,
      variants,
      activeSpeakerId: "character:eldrin",
      trackPersona: true,
      plan: built.plan,
    });
    expect(routing.forcedMoves["character:eldrin"]).toEqual({
      locationId: "cafe",
    });
    const applied = applyDecisionAnswers(state, {
      answers,
      plan: built.plan,
      variants,
      world,
      settings,
      forcedMoves: routing.forcedMoves,
      moveDispositions: routing.dispositions,
      turnIndex: 4,
      sourceText: signal.sourceText,
      mention: "Ember & Oak Cafe",
      mentionHash: "mention-hash",
    });
    const moved = applied.state.entities["character:eldrin"]!;
    expect(moved.locationId).toBe("cafe");
    expect(moved.lastMoveTrace?.reason).toBe("scene_cut");
    expect(moved.lastMoveTrace?.turnIndex).toBe(4);
    expect(moved.lastMoveTrace?.confidence).toBeGreaterThan(0);
    expect(moved.lastMoveTrace?.sourceText).toContain("next morning");
  });

  test("in-transit state stamps transient travel without moving the entity", () => {
    const built = buildDecisionQuestions({
      state,
      variants,
      world,
      activeSpeakerId: "character:eldrin",
      settings,
      query: "They are on the train to Central Station.",
      disablePruning: true,
    });
    const answers: Record<string, any> = {};
    for (const key of built.plan.order) {
      if (key.startsWith("move:")) answers[key] = { type: "noul", noul: 0.95 };
      else if (key.startsWith("loc:") || key.startsWith("room:")) {
        answers[key] = {
          type: "choice",
          choice: "l_kitchen",
          probabilities: { l_kitchen: 0.95 },
          confidence: 0.9,
        };
      } else if (key.startsWith("parent:")) {
        answers[key] = {
          type: "choice",
          choice: "__stay__",
          probabilities: { __stay__: 0.95 },
          confidence: 0.9,
        };
      } else if (key.startsWith("relation:")) {
        answers[key] = {
          type: "choice",
          choice: "in",
          probabilities: { in: 0.95 },
          confidence: 0.9,
        };
      } else if (key.startsWith("flag:")) answers[key] = { type: "noul", noul: 0 };
    }
    const signal = detectSceneSignals({
      content: "They are on the train to Central Station.",
      world,
      variants,
      activeSpeakerId: "character:eldrin",
      currentLocationId: "maple_house",
    });
    expect(signal.frame).toBe("in_transit");
    const routing = applySceneSignalRouting(answers, {
      signal,
      state,
      world,
      variants,
      activeSpeakerId: "character:eldrin",
      trackPersona: true,
      plan: built.plan,
    });
    const applied = applyDecisionAnswers(state, {
      answers,
      plan: built.plan,
      variants,
      world,
      settings,
      inTransit: routing.inTransit,
      turnIndex: 5,
      mention: "Central Station",
      mentionHash: "mention-hash",
    });
    const entity = applied.state.entities["character:eldrin"]!;
    expect(entity.locationId).toBe(state.entities["character:eldrin"]!.locationId);
    expect(entity.inTransit?.mode).toBe("train");
    expect(entity.inTransit?.toLocationId).toBe("station_central");
    expect(entity.lastMoveTrace?.reason).toBe("in_transit");
    expect(entity.lastMoveTrace?.turnIndex).toBe(5);
  });
});

describe("alias sync, topology pruning and payload telemetry", () => {
  const world = createHololiveQuarterWorld();
  const settings = normalizeSettings({});
  const base = createDemoChatState("alias-chat");
  const state: ChatRuntimeState = {
    ...base,
    entities: {
      "character:c1": {
        id: "character:c1",
        name: "Sora",
        kind: "character",
        tier: "main_ensemble",
        characterId: "c1",
        locationId: "hololive_hq",
      },
    },
    roomFlags: {},
    activeVariants: {},
  };

  test("card, lorebook and message aliases resolve before containment decisions", () => {
    const table = buildAliasTable({
      state,
      world,
      characters: [
        {
          characterId: "c1",
          name: "Sora Hoshino",
          aliases: ["The Commander"],
          text: "Pronouns: she/her. Sora leads the quarter.",
        },
      ],
      messageNames: [{ characterId: "c1", name: "Sora Hoshino" }],
      lore: [
        { label: "Hololive HQ", keys: ["The Nest"], text: "" },
        { label: "Sora Hoshino", keys: ["Commander", "Boss"], text: "" },
      ],
    });
    expect(entityAliasNames(state.entities["character:c1"]!, table)).toContain(
      "the commander",
    );
    expect(entityAliasNames(state.entities["character:c1"]!, table)).toContain("sora hoshino");
    expect(locationAliasNames(world.locations.find((l) => l.id === "hololive_hq")!, table)).toContain(
      "the nest",
    );
    const hq = matchLocationAliasDetailed("we head up to the Nest", world, table);
    expect(hq?.target.id).toBe("hololive_hq");
    expect(hq?.matchedAlias).toBe("the nest");
    // Without the synced table the lore alias does not resolve.
    expect(matchLocationAlias("we head up to the Nest", world)).toBeNull();
    expect(table.stats.loreAliases).toBeGreaterThanOrEqual(2);

    const built = buildDecisionQuestions({
      state,
      variants: {},
      world,
      activeSpeakerId: "character:c1",
      settings,
      query: "The Commander walks into the kitchen.",
      recentText: "The Commander walks into the kitchen.",
      aliasTable: table,
      disablePruning: true,
    });
    expect(built.plan.order).toContain("move:character:c1");
    const sent = built.state as unknown as { entities: Array<{ id: string; aliases?: string[] }> };
    const sentEntity = sent.entities.find((entity) => entity.id === "character:c1");
    expect(sentEntity?.aliases).toContain("the commander");
  });

  test("alias fallback stamps reason alias_match with the matched alias and score", () => {
    const table = buildAliasTable({
      state,
      world,
      characters: [
        { characterId: "c1", name: "Sora Hoshino", aliases: ["The Commander"] },
      ],
      lore: [{ label: "Hololive HQ", keys: ["The Nest"], text: "" }],
    });
    const plan = {
      meta: {
        "move:character:c1": {
          key: "move:character:c1",
          kind: "noul" as const,
          field: "move" as const,
          entityId: "character:c1",
        },
        "loc:character:c1": {
          key: "loc:character:c1",
          kind: "choice" as const,
          field: "loc" as const,
          entityId: "character:c1",
        },
      },
      order: ["move:character:c1", "loc:character:c1"],
    };
    const awayState: ChatRuntimeState = {
      ...state,
      entities: {
        ...state.entities,
        "character:c1": {
          ...state.entities["character:c1"]!,
          locationId: "fan_plaza",
        },
      },
    };
    const applied = applyDecisionAnswers(awayState, {
      answers: {
        "move:character:c1": { type: "noul", noul: 0.95 },
        "loc:character:c1": {
          type: "choice",
          choice: "__unmapped__",
          probabilities: { __unmapped__: 0.95 },
          confidence: 0.9,
        },
      },
      plan,
      variants: {},
      world,
      settings,
      aliasTable: table,
      turnIndex: 7,
      sourceText: "we head up to the Nest",
      mention: "we head up to the Nest",
      mentionHash: "mention-hash",
    });
    const entity = applied.state.entities["character:c1"]!;
    expect(entity.locationId).toBe("hololive_hq");
    expect(entity.lastMoveTrace?.reason).toBe("alias_match");
    expect(entity.lastMoveTrace?.matchedAlias).toBe("the nest");
    expect(entity.lastMoveTrace?.confidence).toBeGreaterThan(0.8);
    expect(entity.lastMoveTrace?.turnIndex).toBe(7);
  });

  test("static topology is computed from roads/transit and pruning cuts bytes", () => {
    const starter = createStarterWorld();
    const adjacency = buildLocationAdjacency(starter);
    const reach = reachableLocations(starter, ["maple_house"], 2, adjacency);
    expect(reach.ids).toContain("maple_house");
    expect(reach.ids.length).toBeLessThan(starter.locations.length);
    const far = nearestLocations(
      starter,
      ["maple_house"],
      4,
      new Set(reach.ids),
    );
    expect(far.length).toBeLessThanOrEqual(4);

    const state = createDemoChatState("prune-chat");
    // Put plenty of main-ensemble cast at the active location so the payload
    // has room to show a real before/after difference.
    for (let index = 0; index < 18; index += 1) {
      state.entities[`character:extra${index}`] = {
        id: `character:extra${index}`,
        name: `Extra ${index}`,
        kind: "character",
        tier: "main_ensemble",
        locationId: "maple_house",
      };
    }
    const variants = { [STARTER_SLOT_ID]: createLoftVariant() };
    const built = buildDecisionQuestions({
      state,
      variants,
      world: starter,
      activeSpeakerId: "character:eldrin",
      settings,
      query: "Eldrin walks into the kitchen.",
      recentText: "Eldrin walks into the kitchen.",
    });
    expect(built.scope).toBeDefined();
    expect(built.fullState).toBeDefined();
    const sent = built.state as unknown as { locations: unknown[]; entities: unknown[] };
    const full = built.fullState as unknown as { locations: unknown[]; entities: unknown[] };
    expect(sent.locations.length).toBeLessThan(full.locations.length);
    expect(sent.locations.length).toBeLessThan(starter.locations.length);
    expect(sent.entities.length).toBeLessThanOrEqual(full.entities.length);
    expect(built.scope!.locationIds.length).toBeLessThan(starter.locations.length);
    const stats = buildPayloadStats({
      hops: built.scope!.hops,
      sent: built.state,
      full: built.fullState,
      locationsSent: sent.locations.length,
      locationsTotal: built.scope!.locationsTotal,
      entitiesSent: sent.entities.length,
      entitiesTotal: built.scope!.entitiesTotal,
      slotsSent: Object.keys((built.state as unknown as { variants: object }).variants).length,
      slotsTotal: built.scope!.slotsTotal,
    });
    expect(stats.stateChars).toBeLessThan(stats.fullStateChars);
    expect(stats.estimatedStateTokens).toBeLessThan(stats.estimatedFullStateTokens);
    expect(stats.locationsSent).toBeLessThan(stats.locationsTotal);
    expect(stats.tokenSource).toBe("approx");
    expect(stateChars(built.state)).toBe(stats.stateChars);
  });
});
