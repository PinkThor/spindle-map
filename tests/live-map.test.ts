import { describe, expect, test } from "bun:test";
import {
  compareIsoPainterOrder,
  nextViewAngle,
  viewAngleLabel,
  VIEW_ANGLE_ORDER,
} from "../src/frontend/canvas/warmRenderer.ts";
import {
  anchorActionLine,
  buildFloorStack,
  buildHistoryEntry,
  buildInspectCard,
  buildQuickJumpItems,
  filterQuickJumpItems,
  floorStackLabel,
  followPillLabel,
  formatMoveTrace,
  ghostTokens,
  historyLabel,
  initialFollowState,
  locationPinStates,
  parseSavedMapView,
  pickNextFollowMode,
  pushHistory,
  readAllInTransit,
  readFollowCameraDefault,
  readInTransit,
  readLastMoveTrace,
  reduceFollow,
  resolveFeaturedEntity,
  resolveFollowTarget,
  resolvePovEntity,
  resolveTarget,
  splitParty,
  turnTick,
  type FollowTarget,
  type FollowTrace,
} from "../src/frontend/canvas/liveMap.ts";
import {
  STARTER_LOFT_ID,
  STARTER_SLOT_ID,
  createDemoChatState,
  createLoftVariant,
  createStarterWorld,
} from "../src/core/fixtures.ts";
import type { ChatRuntimeState, VariantDef } from "../src/core/schema.ts";
import type { Snapshot } from "../src/shared/protocol.ts";

const world = createStarterWorld();
const loft: VariantDef = createLoftVariant();

function makeSnapshot(overrides: Partial<Snapshot> = {}): Snapshot {
  const state: ChatRuntimeState = structuredClone(createDemoChatState("chat:test"));
  return {
    chatId: "chat:test",
    hostChatId: "chat:test",
    viewMode: "chat",
    bound: true,
    worldId: "starter_town",
    revision: 1,
    world,
    state,
    variants: { [STARTER_SLOT_ID]: loft },
    variantChoices: { [STARTER_SLOT_ID]: [{ id: STARTER_LOFT_ID, name: loft.name }] },
    journal: { entries: 0, stale: 0, canUndoSwap: false, lastRemapEntryId: null },
    ai: {
      decisions: false,
      embeddings: false,
      generation: false,
      phase: 3,
      decisionConfigured: false,
      embeddingConfigured: false,
      generationResolution: null,
      generationResolvedId: null,
    },
    capWarnings: [],
    actualChat: {
      id: "chat:test",
      name: "Test",
      isGroup: false,
      characterId: "character:eldrin",
    },
    settings: {
      schemaVersion: 1,
      generationConnectionId: "",
      generationTimeoutSeconds: 60,
      decisionConnectionId: "",
      embeddingConnectionId: "",
      promptScope: "pov_scoped",
      trackPersona: true,
      autoRouteOnTurn: true,
      autoRouteRoomFlags: false,
      autoGenerateUnmapped: false,
      maxQuestionsPerBatch: 64,
      maxChoiceOptions: 34,
      thresholds: {
        noulThreshold: 0.75,
        choiceProbThreshold: 0.65,
        choiceConfidenceThreshold: 0.5,
        unmappedProbThreshold: 0.85,
        embeddingMatchThreshold: 0.78,
      },
    },
    connections: { generation: [], decisions: [], embeddings: [] },
    worlds: [{ id: "starter_town", name: "Harbor Row" }],
    unmapped: [],
    lastSync: null,
    diagnostics: [],
    generatedAt: new Date().toISOString(),
    ...overrides,
  };
}

function moveEntity(
  base: Snapshot,
  entityId: string,
  patch: Record<string, unknown>,
): Snapshot {
  const next = makeSnapshot();
  next.state = structuredClone(base.state);
  const entity = next.state.entities[entityId]!;
  Object.assign(entity, patch);
  next.revision = base.revision + 1;
  return next;
}

describe("identity resolution", () => {
  test("featured NPC follows the chat's main character card", () => {
    const snapshot = makeSnapshot();
    expect(resolveFeaturedEntity(snapshot)?.id).toBe("character:eldrin");
  });

  test("featured NPC falls back deterministically when the chat has no card id", () => {
    const snapshot = makeSnapshot({ actualChat: null });
    expect(resolveFeaturedEntity(snapshot)?.id).toBe("character:eldrin");
  });

  test("pinned featured entity wins over the sorted fallback only when no card matches", () => {
    const snapshot = makeSnapshot({ actualChat: null });
    expect(resolveFeaturedEntity(snapshot, { pinnedFeaturedEntityId: "character:lyra" })?.id).toBe(
      "character:lyra",
    );
  });

  test("POV uses the single persona and respects trackPersona", () => {
    const snapshot = makeSnapshot();
    expect(resolvePovEntity(snapshot)?.id).toBe("persona:alex");
    const disabled = makeSnapshot();
    disabled.settings = { ...disabled.settings, trackPersona: false };
    expect(resolvePovEntity(disabled)).toBeNull();
  });

  test("targets resolve anchors, rooms and floors", () => {
    const snapshot = makeSnapshot();
    const target = resolveFollowTarget(snapshot, "featured_npc");
    expect(target?.locationId).toBe("maple_house");
    expect(target?.roomId).toBe("l_bedroom");
    expect(target?.anchorId).toBe("l_bed");
    expect(target?.floor).toBe(1);
    expect(target?.key).toContain("maple_house");
  });
});

describe("defensive optional contract", () => {
  test("reads followCameraDefault from snapshot or settings", () => {
    const snapshot = makeSnapshot();
    expect(readFollowCameraDefault(snapshot)).toBeNull();
    (snapshot as unknown as Record<string, unknown>).followCameraDefault = "pov";
    expect(readFollowCameraDefault(snapshot)).toBe("pov");
    const settingsSnapshot = makeSnapshot();
    (settingsSnapshot.settings as unknown as Record<string, unknown>).followCameraDefault =
      "featured_npc";
    expect(readFollowCameraDefault(settingsSnapshot)).toBe("featured_npc");
    (snapshot as unknown as Record<string, unknown>).followCameraDefault = "nonsense";
    expect(readFollowCameraDefault(snapshot)).toBeNull();
  });

  test("reads lastMoveTrace with unknown/missing fields ignored", () => {
    const snapshot = makeSnapshot();
    (snapshot as unknown as Record<string, unknown>).lastMoveTrace = {
      matchedAlias: "the loft",
      confidence: 0.93,
      turnIndex: 7,
      reason: "alias_match",
      junk: true,
    };
    expect(readLastMoveTrace(snapshot)).toEqual({
      matchedAlias: "the loft",
      confidence: 0.93,
      turnIndex: 7,
      reason: "alias_match",
    });
    expect(formatMoveTrace(readLastMoveTrace(snapshot))).toBe(
      "alias “the loft” · 0.93 · turn 7",
    );
    (snapshot as unknown as Record<string, unknown>).lastMoveTrace = { reason: "weird" };
    expect(readLastMoveTrace(snapshot)).toBeNull();
    (snapshot as unknown as Record<string, unknown>).lastMoveTrace = undefined;
    (snapshot as unknown as Record<string, unknown>).lastSync = {
      lastMoveTrace: { turnIndex: 4, reason: "manual" },
    };
    expect(readLastMoveTrace(snapshot)?.turnIndex).toBe(4);
  });

  test("reads inTransit from a snapshot or entity and ignores malformed values", () => {
    const snapshot = makeSnapshot();
    expect(readInTransit(snapshot)).toBeNull();
    (snapshot as unknown as Record<string, unknown>).inTransit = {
      fromLocationId: "maple_house",
      toLocationId: "riverside_park",
      mode: "train",
      label: "Line 2",
    };
    expect(readInTransit(snapshot)?.mode).toBe("train");
    const entity = snapshot.state.entities["character:lyra"]!;
    (entity as unknown as Record<string, unknown>).inTransit = { fromLocationId: "maple_house" };
    expect(readInTransit(snapshot, entity)?.fromLocationId).toBe("maple_house");
    expect(readInTransit(snapshot, entity)?.toLocationId).toBeUndefined();

    const stateMap = makeSnapshot();
    const state = stateMap.state as unknown as Record<string, unknown>;
    state.inTransit = {
      "character:lyra": { fromLocationId: "maple_house", toLocationId: "riverside_park", mode: "walk" },
    };
    expect(readAllInTransit(stateMap).map((item) => item.entityId)).toContain("character:lyra");
    expect(readInTransit(stateMap, stateMap.state.entities["character:lyra"]!)?.mode).toBe("walk");
  });
});

describe("location pin states", () => {
  test("shell, ready and explored are distinct", () => {
    const snapshot = makeSnapshot();
    snapshot.world = { ...world, locations: world.locations.map((location) => ({ ...location })) };
    const noInterior = snapshot.world.locations.find((location) => !location.slotId);
    const withInterior = snapshot.world.locations.find((location) => Boolean(location.slotId));
    expect(noInterior).toBeDefined();
    expect(withInterior).toBeDefined();
    const pins = locationPinStates(snapshot, new Set([withInterior!.id]), 1_000);
    expect(pins[noInterior!.id]?.state).toBe("shell");
    expect(pins[withInterior!.id]?.state).toBe("explored");
    const ready = locationPinStates(snapshot, new Set(), 1_000);
    expect(ready[withInterior!.id]?.state).toBe("ready");
  });

  test("active generation overrides shell/ready and carries progress", () => {
    const snapshot = makeSnapshot();
    const location = snapshot.world!.locations.find((candidate) => !candidate.slotId)!;
    snapshot.generation = {
      active: [
        {
          action: "generate_interior",
          targetId: location.id,
          startedAt: 1_000,
        },
      ],
      last: null,
    };
    const pins = locationPinStates(snapshot, new Set(), 13_000);
    expect(pins[location.id]?.state).toBe("generating");
    expect(pins[location.id]?.progress).toBeGreaterThan(0);
    expect(pins[location.id]?.progress).toBeLessThanOrEqual(1);
  });

  test("running backfill marks queued locations as generating", () => {
    const snapshot = makeSnapshot();
    const location = snapshot.world!.locations.find((candidate) => !candidate.slotId)!;
    snapshot.backfill = {
      status: "running",
      maxPerBatch: 3,
      completed: 0,
      failed: 0,
      createdAt: 1,
      updatedAt: 2,
      items: [{ id: "b1", locationId: location.id, locationName: location.name, status: "running", attempts: 0 }],
    };
    const pins = locationPinStates(snapshot, new Set(), 1_000);
    expect(pins[location.id]?.state).toBe("generating");
  });
});

describe("floor stack", () => {
  test("labels use B1 / 1F / 2F with roof-style names as R", () => {
    expect(floorStackLabel(-1)).toBe("B1");
    expect(floorStackLabel(0)).toBe("1F");
    expect(floorStackLabel(1)).toBe("2F");
    expect(floorStackLabel(2, "Roof terrace")).toBe("R");
    expect(floorStackLabel(2)).toBe("3F");
  });

  test("dots land on the floor each character occupies", () => {
    const snapshot = makeSnapshot();
    const stack = buildFloorStack(snapshot, loft, 1);
    const ground = stack.floors.find((floor) => floor.z === 0)!;
    const upper = stack.floors.find((floor) => floor.z === 1)!;
    expect(upper.dots.map((dot) => dot.name)).toContain("Eldrin");
    expect(upper.dots.map((dot) => dot.name)).toContain("Lyra");
    expect(ground.dots.map((dot) => dot.name)).toContain("Alex");
    expect(stack.floors.find((floor) => floor.active)?.z).toBe(1);
  });
});

describe("ghosts and turns", () => {
  test("offscreen characters get a compact turn-age label", () => {
    const snapshot = makeSnapshot();
    const visible = new Set(["character:eldrin", "persona:alex"]);
    const ghosts = ghostTokens(snapshot, visible, { "character:lyra": 3 }, 7);
    expect(ghosts).toHaveLength(1);
    expect(ghosts[0]?.name).toBe("Lyra");
    expect(ghosts[0]?.ageLabel).toBe("4t ago");
    expect(ghosts[0]?.locationName).toBe("Maple House");
  });

  test("turn counter bumps once per new sync report", () => {
    const base = makeSnapshot();
    expect(turnTick(null, base, 0)).toBe(0);
    const first = makeSnapshot({
      lastSync: {
        at: 10,
        messageId: "m1",
        swipeId: 0,
        latencyMs: 1,
        batchCount: 1,
        outcome: "applied",
        applied: 1,
        skipped: 0,
        skippedManual: 0,
        unmapped: 0,
      },
    });
    const afterFirst = turnTick(base, first, 0);
    expect(afterFirst).toBe(1);
    expect(turnTick(first, first, afterFirst)).toBe(1);
    const second = structuredClone(first);
    second.lastSync = { ...second.lastSync!, at: 20, messageId: "m2" };
    expect(turnTick(first, second, afterFirst)).toBe(2);
  });
});

describe("follow-camera state machine", () => {
  function targetOf(snapshot: Snapshot): FollowTarget {
    return resolveFollowTarget(snapshot, "featured_npc")!;
  }

  test("first snapshot is a silent baseline; a physical move follows", () => {
    const first = makeSnapshot();
    const state0 = initialFollowState("featured_npc");
    const baseline = reduceFollow(state0, {
      type: "snapshot",
      prev: null,
      next: first,
      now: 1,
    });
    expect(baseline.effects).toEqual([]);
    expect(baseline.state.target?.locationId).toBe("maple_house");

    const other = world.locations.find((location) => location.id !== "maple_house")!;
    const moved = moveEntity(first, "character:eldrin", { locationId: other.id });
    const step = reduceFollow(baseline.state, {
      type: "snapshot",
      prev: first,
      next: moved,
      now: 2,
    });
    expect(step.effects).toHaveLength(1);
    expect(step.effects[0]).toMatchObject({ type: "camera", cause: "location" });
    expect(step.state.trail).toHaveLength(1);
    expect(step.state.trail[0]?.fromLocationName).toBe("Maple House");
    expect(step.state.trail[0]?.toLocationName).toBe(other.name);
  });

  test("same-anchor dialogue is quiet and does not re-centre", () => {
    const first = makeSnapshot();
    const baseline = reduceFollow(initialFollowState(), {
      type: "snapshot",
      prev: null,
      next: first,
      now: 1,
    });
    const sameAnchor = moveEntity(first, "character:eldrin", { relation: "beside" });
    const quiet = reduceFollow(baseline.state, {
      type: "snapshot",
      prev: first,
      next: sameAnchor,
      now: 2,
    });
    expect(quiet.effects).toEqual([]);
    expect(quiet.state.trail).toHaveLength(0);
    expect(quiet.state.target?.key).toBe(baseline.state.target?.key);
  });

  test("manual drag pauses follow and the pill offers Follow <Name>", () => {
    const snapshot = makeSnapshot();
    const state = { ...initialFollowState(), target: targetOf(snapshot), initialized: true };
    const paused = reduceFollow(state, { type: "manual" });
    expect(paused.state.paused).toBe(true);
    expect(followPillLabel(paused.state)).toBe("Follow Eldrin");
    const other = world.locations.find((location) => location.id !== "maple_house")!;
    const moved = moveEntity(snapshot, "character:eldrin", { locationId: other.id });
    const whilePaused = reduceFollow(paused.state, {
      type: "snapshot",
      prev: snapshot,
      next: moved,
      now: 3,
    });
    expect(whilePaused.effects.filter((effect) => effect.type === "camera")).toEqual([]);
    expect(whilePaused.state.trail).toHaveLength(1);
    const relocked = reduceFollow(whilePaused.state, { type: "relock", snapshot: moved, now: 4 });
    expect(relocked.state.paused).toBe(false);
    expect(relocked.effects[0]).toMatchObject({ type: "camera", cause: "focus" });
    expect(followPillLabel(relocked.state)).toBeNull();
  });

  test("free mode never follows and never shows the pill", () => {
    const snapshot = makeSnapshot();
    const state = { ...initialFollowState("free"), paused: true };
    expect(followPillLabel(state)).toBeNull();
    const step = reduceFollow(state, {
      type: "snapshot",
      prev: null,
      next: snapshot,
      now: 1,
    });
    expect(step.effects).toEqual([]);
    expect(step.state.target).toBeNull();
  });

  test("mode switch focuses the new target", () => {
    const snapshot = makeSnapshot();
    const state = initialFollowState();
    const switched = reduceFollow(state, {
      type: "set_mode",
      mode: "pov",
      snapshot,
      now: 1,
    });
    expect(switched.state.mode).toBe("pov");
    expect(switched.effects[0]).toMatchObject({ type: "camera", cause: "focus" });
    expect(switched.state.target?.entityId).toBe("persona:alex");
    expect(pickNextFollowMode("pov")).toBe("featured_npc");
    expect(pickNextFollowMode("featured_npc")).toBe("pov");
  });

  test("split party shows only when POV and featured are in different locations", () => {
    const snapshot = makeSnapshot();
    expect(splitParty(snapshot, "featured_npc")).toBeNull();
    const other = world.locations.find((location) => location.id !== "maple_house")!;
    const splitSnapshot = moveEntity(snapshot, "persona:alex", { locationId: other.id });
    const split = splitParty(splitSnapshot, "featured_npc");
    expect(split?.povLocationName).toBe(other.name);
    expect(split?.featuredLocationName).toBe("Maple House");
    expect(split?.switchTo).toBe("pov");
    expect(splitParty(splitSnapshot, "pov")?.switchTo).toBe("featured_npc");
    expect(splitParty(splitSnapshot, "free")).toBeNull();
    expect(splitParty(makeSnapshot({ settings: { ...snapshot.settings, trackPersona: false } }), "featured_npc")).toBeNull();
  });

  test("chat/world change resets the trail and pause but keeps the mode", () => {
    const snapshot = makeSnapshot();
    const state = {
      ...initialFollowState("pov"),
      paused: true,
      target: targetOf(snapshot),
      initialized: true,
      trail: [
        {
          entityId: "character:eldrin",
          entityName: "Eldrin",
          fromKey: "a",
          toKey: "b",
          fromLocationId: "x",
          toLocationId: "y",
          fromLocationName: "X",
          toLocationName: "Y",
          floor: 0,
          turn: 1,
          at: 1,
        },
      ],
    };
    const switched = makeSnapshot({ chatId: "chat:other" });
    const step = reduceFollow(state, { type: "snapshot", prev: snapshot, next: switched, now: 2 });
    expect(step.state.mode).toBe("pov");
    expect(step.state.paused).toBe(false);
    expect(step.state.trail).toEqual([]);
    expect(step.effects).toEqual([]);
  });
});

describe("quick-jump palette", () => {
  const snapshot = makeSnapshot();

  test("lists characters, places, go-here actions and rooms", () => {
    const items = buildQuickJumpItems(snapshot);
    expect(items.some((item) => item.kind === "character" && item.label === "Eldrin")).toBe(true);
    expect(items.some((item) => item.kind === "location" && item.label === "Maple House")).toBe(true);
    expect(items.some((item) => item.kind === "go_here" && item.locationId === "maple_house")).toBe(true);
    expect(items.some((item) => item.kind === "room" && item.label === "Bedroom")).toBe(true);
  });

  test("filters by name, room or 'go here'", () => {
    const items = buildQuickJumpItems(snapshot);
    expect(filterQuickJumpItems(items, "eld").map((item) => item.label)).toContain("Eldrin");
    expect(filterQuickJumpItems(items, "go here").every((item) => item.kind === "go_here")).toBe(true);
    expect(filterQuickJumpItems(items, "loft bedroom").some((item) => item.kind === "room")).toBe(true);
    expect(filterQuickJumpItems(items, "zzzznope")).toEqual([]);
  });
});

describe("inspect room card", () => {
  test("exits, occupants and anchors are listed with one-tap labels", () => {
    const snapshot = makeSnapshot();
    const location = world.locations.find((candidate) => candidate.id === "maple_house")!;
    const card = buildInspectCard(snapshot, loft, location, "l_bedroom");
    expect(card?.roomName).toBe("Bedroom");
    expect(card?.floorLabel).toBe("2F");
    expect(card?.occupants).toEqual(["Eldrin", "Lyra"]);
    expect(card?.anchors.some((anchor) => anchor.label === "Bed")).toBe(true);
    expect(card?.exits.some((exit) => exit.kind === "door")).toBe(true);
    const hall = buildInspectCard(snapshot, loft, location, "l_loft_hall");
    expect(hall?.exits.some((exit) => exit.kind === "door")).toBe(true);
    const living = buildInspectCard(snapshot, loft, location, "l_living");
    expect(living?.exits.some((exit) => exit.kind === "stair")).toBe(true);
  });

  test("entry rooms offer the outside as an exit", () => {
    const snapshot = makeSnapshot();
    const location = world.locations.find((candidate) => candidate.id === "maple_house")!;
    const card = buildInspectCard(snapshot, loft, location, "l_entry");
    expect(card?.exits.some((exit) => exit.kind === "outside")).toBe(true);
  });

  test("anchor actions prefill natural first-person lines", () => {
    expect(anchorActionLine("Bed", "bed")).toContain("settle onto the Bed");
    expect(anchorActionLine("Fridge", "fridge")).toContain("open the Fridge");
    expect(anchorActionLine("Odd Lamp", "lamp")).toContain("move over to the Odd Lamp");
  });
});

describe("build history", () => {
  test("room offset, flag, door, rename, tier and move have inverses", () => {
    const snapshot = makeSnapshot();
    const offset = buildHistoryEntry(snapshot, {
      type: "update_room_offset",
      slotId: STARTER_SLOT_ID,
      variantId: loft.id,
      roomId: "l_bedroom",
      offset: { x: 4, y: -2 },
    });
    expect(offset?.label).toBe("Move room");
    expect(offset?.undo.offset).toEqual({ x: 0, y: 0 });
    expect(offset?.redo.offset).toEqual({ x: 4, y: -2 });

    const flag = buildHistoryEntry(snapshot, {
      type: "toggle_room_flag",
      slotId: STARTER_SLOT_ID,
      roomId: "l_bedroom",
      flag: "dark",
      value: true,
    });
    expect(flag?.undo.value).toBe(false);

    const door = loft.doors[0]!;
    const doorEntry = buildHistoryEntry(snapshot, {
      type: "set_door_state",
      slotId: STARTER_SLOT_ID,
      variantId: loft.id,
      doorId: door.id,
      state: "open",
    });
    expect(doorEntry?.undo.state).toBe(door.state ?? "closed");

    const rename = buildHistoryEntry(snapshot, {
      type: "rename",
      target: { kind: "room", id: "l_bedroom" },
      name: "Renamed",
    });
    expect(rename?.undo.name).toBe("Bedroom");

    const tier = buildHistoryEntry(snapshot, {
      type: "set_tier",
      entityId: "character:lyra",
      tier: "supporting_npc",
    });
    expect(tier?.undo.tier).toBe("main_ensemble");

    const move = buildHistoryEntry(snapshot, {
      type: "move_entity",
      entityId: "character:eldrin",
      target: { kind: "room_root", slotId: STARTER_SLOT_ID, roomId: "l_living" },
      relation: "in",
    });
    expect(move?.undo.target).toEqual({ kind: "anchor", id: "l_bed" });
    expect(move?.undo.relation).toBe("on");
  });

  test("non-reversible actions produce no entry and history labels stay clear", () => {
    const snapshot = makeSnapshot();
    expect(buildHistoryEntry(snapshot, { type: "generate_world", preset: "rich" })).toBeNull();
    expect(buildHistoryEntry(snapshot, { type: "sync_now" })).toBeNull();
    const entry = buildHistoryEntry(snapshot, {
      type: "toggle_room_flag",
      slotId: STARTER_SLOT_ID,
      roomId: "l_bedroom",
      flag: "locked",
      value: true,
    })!;
    const stack = pushHistory([], entry);
    expect(historyLabel(stack, "Undo")).toBe("Undo: Toggle locked");
    expect(historyLabel([], "Redo")).toBe("Redo");
  });

  test("iso view toggles SE ↔ SW in 90° steps", () => {
    expect(VIEW_ANGLE_ORDER).toEqual(["se", "sw"]);
    expect(nextViewAngle("se")).toBe("sw");
    expect(nextViewAngle("sw")).toBe("se");
    expect(viewAngleLabel("se")).toBe("Front (SE)");
    expect(viewAngleLabel("sw")).toBe("Left (SW)");
  });

  test("iso painter order keeps ground, groups, then z before depth", () => {
    const base = { depth: 5, z: 0.5, layer: 0, groupDepth: 5, order: 0 };
    expect(
      compareIsoPainterOrder({ ...base, layer: -1 }, base),
    ).toBeLessThan(0);
    // A tall wall behind a bed must paint before the bed's group, even though
    // its z is larger than the bed's low parts.
    const wall = { depth: 3, z: 0.62, layer: 0, groupDepth: 3, order: 0 };
    const bedFront = { depth: 5, z: 0.2, layer: 0, groupDepth: 5, order: 0 };
    expect(compareIsoPainterOrder(wall, bedFront)).toBeLessThan(0);
    // Inside one furniture group, low parts paint before high parts.
    const leg = { depth: 5.2, z: 0.2, layer: 0, groupDepth: 5, order: 0 };
    const top = { depth: 4.8, z: 0.8, layer: 0, groupDepth: 5, order: 1 };
    expect(compareIsoPainterOrder(leg, top)).toBeLessThan(0);
    // Same friend group, same z: nearer planar depth paints later.
    const farSlice = { depth: 4.8, z: 0.4, layer: 0, groupDepth: 5, order: 0 };
    const nearSlice = { depth: 5.2, z: 0.4, layer: 0, groupDepth: 5, order: 1 };
    expect(compareIsoPainterOrder(farSlice, nearSlice)).toBeLessThan(0);
    // Stable order breaks exact ties.
    expect(
      compareIsoPainterOrder({ ...base, order: 1 }, { ...base, order: 2 }),
    ).toBeLessThan(0);
  });

  test("saved map views parse safely and normalize camera bounds", () => {
    expect(parseSavedMapView(null)).toBeNull();
    expect(parseSavedMapView("{not json")).toBeNull();
    expect(parseSavedMapView(JSON.stringify({ version: 2, view: "macro" }))).toBeNull();
    expect(parseSavedMapView(JSON.stringify({ version: 1, view: "other" }))).toBeNull();

    const parsed = parseSavedMapView(
      JSON.stringify({
        version: 1,
        view: "interior",
        activeLocationId: "maple_house",
        activeZ: 2,
        macroCamera: { x: 0.25, y: 0.75, zoom: 99 },
        interiorCamera: { x: 4, y: -3, zoom: 0.01 },
        interiorMode: "plan",
        floorMode: "single",
        viewAngle: "sw",
        followPaused: true,
      }),
    );
    expect(parsed).toEqual({
      version: 1,
      view: "interior",
      activeLocationId: "maple_house",
      activeZ: 2,
      macroCamera: { x: 0.25, y: 0.75, zoom: 5 },
      interiorCamera: { x: 4, y: -3, zoom: 0.55 },
      interiorMode: "plan",
      floorMode: "single",
      viewAngle: "sw",
      followPaused: true,
    });

    const legacyBack = parseSavedMapView(
      JSON.stringify({ version: 1, view: "macro", viewAngle: "nw" }),
    );
    expect(legacyBack?.viewAngle).toBe("se");

    const defaults = parseSavedMapView(JSON.stringify({ version: 1, view: "macro" }));
    expect(defaults).toEqual({
      version: 1,
      view: "macro",
      activeLocationId: null,
      activeZ: 0,
      macroCamera: { x: 0.5, y: 0.5, zoom: 1 },
      interiorCamera: { x: 0, y: 0, zoom: 1 },
      interiorMode: "iso",
      floorMode: "stacked",
      viewAngle: "se",
      followPaused: false,
    });
  });
});
