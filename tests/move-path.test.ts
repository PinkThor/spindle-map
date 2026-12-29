import { describe, expect, test } from "bun:test";
import { applyDecisionAnswers } from "../src/backend/ai/decisionPipeline.ts";
import { remapChatDocumentForFork } from "../src/core/forkRemap.ts";
import {
  STARTER_LOFT_ID,
  STARTER_SLOT_ID,
  createDemoChatState,
  createLoftVariant,
  createStarterWorld,
  createStudioVariant,
} from "../src/core/fixtures.ts";
import {
  createChatDocument,
  materializeChat,
} from "../src/core/journal.ts";
import {
  findSameFloorMovePath,
  floorOf,
  formatMovePathLine,
} from "../src/core/movePath.ts";
import { stampInTransit, stampManualMoves } from "../src/core/moveTrace.ts";
import {
  PROMPT_CHAR_LIMIT,
  formatPromptContext,
} from "../src/core/promptFormat.ts";
import { remapSlotState } from "../src/core/remap.ts";
import {
  SCHEMA_VERSION,
  roomKey,
  type ChatRuntimeState,
  type DoorDef,
  type RoomDef,
  type RoomFlags,
  type VariantDef,
} from "../src/core/schema.ts";
import { normalizeSettings } from "../src/core/settings.ts";

const slotId = STARTER_SLOT_ID;

function room(id: string, name: string, floor?: number): RoomDef {
  return { id, name, role: "hall", size: "small", ...(floor !== undefined ? { floor } : {}) };
}

function variant(rooms: RoomDef[], doors: DoorDef[], floor = 0): VariantDef {
  return {
    schemaVersion: SCHEMA_VERSION,
    id: "test_variant",
    slotId,
    name: "Test Variant",
    floors: [{ z: floor, name: "Floor" }],
    rooms,
    anchors: [],
    doors,
    stairs: [],
  };
}

function demoState(variantToActivate: VariantDef): ChatRuntimeState {
  const state = createDemoChatState("move-path");
  state.activeVariants[slotId] = variantToActivate.id;
  return state;
}

function door(
  id: string,
  aRoomId: string,
  bRoomId: string,
  state: DoorDef["state"] = "open",
): DoorDef {
  return { id, aRoomId, bRoomId, state };
}

describe("same-floor move path", () => {
  test("resolves adjacent and one-intermediate routes on the loft fixture", () => {
    const loft = createLoftVariant();
    const state = createDemoChatState("bfs");
    expect(findSameFloorMovePath(loft, state, "l_entry", "l_bath", slotId)?.map((r) => r.id))
      .toEqual(["l_entry", "l_bath"]);
    expect(findSameFloorMovePath(loft, state, "l_living", "l_bath", slotId)?.map((r) => r.id))
      .toEqual(["l_living", "l_entry", "l_bath"]);
    expect(findSameFloorMovePath(loft, state, "l_living", "l_living", slotId)).toBeNull();
  });

  test("skips a locked door and still resolves a locked destination endpoint", () => {
    const loft = createLoftVariant();
    loft.doors.push(door("ld_living_bath_locked", "l_living", "l_bath", "locked"));
    const state = createDemoChatState("locked-door");
    expect(findSameFloorMovePath(loft, state, "l_living", "l_bath", slotId)?.map((r) => r.id))
      .toEqual(["l_living", "l_entry", "l_bath"]);

    const lockedDestination = createDemoChatState("locked-destination");
    lockedDestination.roomFlags[roomKey(slotId, "l_bath")] = {
      locked: true,
      dark: false,
      broken: false,
    };
    expect(
      findSameFloorMovePath(loft, lockedDestination, "l_entry", "l_bath", slotId)?.map((r) => r.id),
    ).toEqual(["l_entry", "l_bath"]);
  });

  test("breaks equal-hop ties toward open doors and unflagged rooms", () => {
    const rooms = [room("a", "A"), room("b", "B"), room("x", "X"), room("y", "Y")];
    const openDoors = [
      door("a-x", "a", "x", "open"),
      door("x-b", "x", "b", "open"),
      door("a-y", "a", "y", "open"),
      door("y-b", "y", "b", "open"),
    ];
    const openVariant = variant(rooms, openDoors);
    const state = createDemoChatState("tie");
    state.activeVariants[slotId] = openVariant.id;
    expect(findSameFloorMovePath(openVariant, state, "a", "b", slotId)?.map((r) => r.id))
      .toEqual(["a", "x", "b"]);

    const closedFirst = variant(rooms, [
      door("a-x", "a", "x", "closed"),
      door("x-b", "x", "b", "open"),
      door("a-y", "a", "y", "open"),
      door("y-b", "y", "b", "open"),
    ]);
    state.activeVariants[slotId] = closedFirst.id;
    expect(findSameFloorMovePath(closedFirst, state, "a", "b", slotId)?.map((r) => r.id))
      .toEqual(["a", "y", "b"]);

    const flaggedFirst = variant(rooms, openDoors);
    const flaggedState = createDemoChatState("flagged-tie");
    flaggedState.activeVariants[slotId] = flaggedFirst.id;
    flaggedState.roomFlags[roomKey(slotId, "x")] = {
      locked: false,
      dark: true,
      broken: false,
    };
    expect(findSameFloorMovePath(flaggedFirst, flaggedState, "a", "b", slotId)?.map((r) => r.id))
      .toEqual(["a", "y", "b"]);
  });

  test("normalizes optional floors through floorOf and rejects cross-floor routes", () => {
    expect(floorOf({ floor: undefined })).toBe(1);
    expect(floorOf({ floor: 1 })).toBe(1);
    const rooms = [room("a", "A", undefined), room("b", "B", 1), room("c", "C", 0)];
    const testVariant = variant(rooms, [
      door("a-b", "a", "b", "open"),
      door("a-c", "a", "c", "open"),
    ]);
    const state = createDemoChatState("floor-normalize");
    state.activeVariants[slotId] = testVariant.id;
    expect(findSameFloorMovePath(testVariant, state, "a", "b", slotId)?.map((r) => r.id))
      .toEqual(["a", "b"]);
    expect(findSameFloorMovePath(testVariant, state, "a", "c", slotId)).toBeNull();

    const loft = createLoftVariant();
    expect(findSameFloorMovePath(loft, state, "l_living", "l_bedroom", slotId)).toBeNull();
  });
});

function movedPromptState(
  fromRoomId: string,
  trace: NonNullable<ChatRuntimeState["entities"][string]["lastMoveTrace"]>,
  variantToUse: VariantDef = createLoftVariant(),
): ChatRuntimeState {
  const state = demoState(variantToUse);
  const speaker = state.entities["character:eldrin"]!;
  speaker.roomId = "l_bath";
  delete speaker.parentId;
  delete speaker.relation;
  speaker.lastMoveTrace = trace;
  return state;
}

function autoTrace(fromRoomId: string, overrides: Record<string, unknown> = {}) {
  return {
    reason: "physical_move" as const,
    source: "auto" as const,
    fromLocationId: "maple_house",
    fromVariantId: STARTER_LOFT_ID,
    fromRoomId,
    toVariantId: STARTER_LOFT_ID,
    toRoomId: "l_bath",
    turnIndex: 5,
    ...overrides,
  };
}

describe("Just traversed prompt line", () => {
  test("prints the past-tense route and annotates a dark intermediate room", () => {
    const state = movedPromptState("l_living", autoTrace("l_living"));
    const base = {
      state,
      variants: { [slotId]: createLoftVariant() },
      world: createStarterWorld(),
      speakerEntityId: "character:eldrin",
      currentTurnIndex: 6,
    };
    const text = formatPromptContext({ ...base, injectMovePaths: true })!;
    expect(text).toContain("Just traversed: Living Room → Entry → Bath");

    state.roomFlags[roomKey(slotId, "l_entry")] = {
      locked: false,
      dark: true,
      broken: false,
    };
    const darkText = formatPromptContext({ ...base, injectMovePaths: true })!;
    expect(darkText).toContain("Just traversed: Living Room → Entry [dark] → Bath");
  });

  test("default-off leaves the prompt byte-for-byte unchanged and suppresses stale or mismatched traces", () => {
    const state = movedPromptState("l_living", autoTrace("l_living"));
    const base = {
      state,
      variants: { [slotId]: createLoftVariant() },
      world: createStarterWorld(),
      speakerEntityId: "character:eldrin",
      currentTurnIndex: 6,
    };
    const withoutField = formatPromptContext({ ...base });
    const off = formatPromptContext({ ...base, injectMovePaths: false });
    expect(off).toBe(withoutField);
    expect(off).not.toContain("Just traversed:");

    const staleState = movedPromptState(
      "l_living",
      autoTrace("l_living", { turnIndex: 2 }),
    );
    const stale = formatPromptContext({
      ...base,
      state: staleState,
      currentTurnIndex: 6,
      injectMovePaths: true,
    })!;
    expect(stale).not.toContain("Just traversed:");

    const mismatchState = movedPromptState(
      "l_living",
      autoTrace("l_living", { toRoomId: "l_kitchen" }),
    );
    const mismatch = formatPromptContext({
      ...base,
      state: mismatchState,
      injectMovePaths: true,
    })!;
    expect(mismatch).not.toContain("Just traversed:");
  });

  test("manual source stays fresh without a turn index", () => {
    const state = movedPromptState(
      "l_living",
      autoTrace("l_living", { source: "manual", turnIndex: undefined }),
    );
    const text = formatPromptContext({
      state,
      variants: { [slotId]: createLoftVariant() },
      world: createStarterWorld(),
      speakerEntityId: "character:eldrin",
      injectMovePaths: true,
    })!;
    expect(text).toContain("Just traversed: Living Room → Entry → Bath");
  });

  test("collapses long middle rooms and keeps the route ahead of reachable neighbors under the cap", () => {
    const longVariant = createLoftVariant();
    longVariant.rooms.find((r) => r.id === "l_living")!.name =
      "Living Room With An Extremely Long Descriptive Name Used Only For Collapse Tests";
    longVariant.rooms.find((r) => r.id === "l_entry")!.name =
      "Entry Hall With Another Extremely Long Descriptive Name Used Only For Collapse Tests";
    const state = movedPromptState("l_living", autoTrace("l_living"), longVariant);
    const collapsed = formatPromptContext({
      state,
      variants: { [slotId]: longVariant },
      world: createStarterWorld(),
      speakerEntityId: "character:eldrin",
      currentTurnIndex: 6,
      injectMovePaths: true,
    })!;
    const routeLine = collapsed.split("\n").find((line) => line.startsWith("Just traversed:"))!;
    expect(routeLine.length).toBeLessThanOrEqual(180);
    expect(routeLine).toContain("→ … (1 room) →");

    const crowded = createLoftVariant();
    crowded.rooms.find((r) => r.id === "l_living")!.name =
      "Living Room With An Extremely Long Descriptive Name Used Only For Collapse Tests";
    crowded.rooms.find((r) => r.id === "l_entry")!.name =
      "Entry Hall With Another Extremely Long Descriptive Name Used Only For Collapse Tests";
    let previous = "l_kitchen";
    for (let i = 0; i < 28; i += 1) {
      const id = `l_extra_${i}`;
      crowded.rooms.push({
        id,
        name: `Extremely Long Extra Room Name Number ${i} For Reachability Budget Testing`,
        role: "hall",
        size: "small",
        floor: 0,
      });
      crowded.doors.push(door(`ld_extra_${i}`, previous, id, "open"));
      previous = id;
    }
    const crowdedState = movedPromptState("l_living", autoTrace("l_living"), crowded);
    const capped = formatPromptContext({
      state: crowdedState,
      variants: { [slotId]: crowded },
      world: createStarterWorld(),
      speakerEntityId: "character:eldrin",
      currentTurnIndex: 6,
      injectMovePaths: true,
    })!;
    expect(capped.length).toBeLessThanOrEqual(PROMPT_CHAR_LIMIT);
    expect(capped).toContain("Just traversed:");
    expect(capped).toContain("Exits:");
    expect(capped).not.toContain("Available rooms:");
  });
});

describe("move trace origin and mutation guards", () => {
  test("decision forced moves and carried children record their own origins", () => {
    const loft = createLoftVariant();
    const world = createStarterWorld();
    const base = createDemoChatState("decision-origin");
    const carrier = base.entities["character:eldrin"]!;
    carrier.roomId = "l_living";
    delete carrier.parentId;
    delete carrier.relation;
    const child = base.entities["character:lyra"]!;
    child.roomId = "l_entry";
    child.parentId = "character:eldrin";
    child.relation = "held_by";
    const result = applyDecisionAnswers(base, {
      answers: {},
      plan: { meta: {}, order: [] },
      variants: { [slotId]: loft },
      world,
      settings: normalizeSettings({}),
      forcedMoves: {
        "character:eldrin": { locationId: "maple_house", slotId, roomId: "l_bath" },
      },
      turnIndex: 4,
      mention: "bath",
      mentionHash: "bath",
    });
    const carrierTrace = result.state.entities["character:eldrin"]!.lastMoveTrace!;
    expect(carrierTrace.source).toBe("auto");
    expect(carrierTrace.fromRoomId).toBe("l_living");
    expect(carrierTrace.fromVariantId).toBe(STARTER_LOFT_ID);
    expect(carrierTrace.toRoomId).toBe("l_bath");
    expect(carrierTrace.toVariantId).toBe(STARTER_LOFT_ID);
    expect(carrierTrace.turnIndex).toBe(4);

    const childTrace = result.state.entities["character:lyra"]!.lastMoveTrace!;
    expect(childTrace.source).toBe("auto");
    expect(childTrace.fromRoomId).toBe("l_entry");
    expect(childTrace.toRoomId).toBe("l_bath");
  });

  test("manual moves stamp source manual and their own origin", () => {
    const before = createDemoChatState("manual-origin");
    const after = structuredClone(before);
    after.entities["character:eldrin"]!.roomId = "l_kitchen";
    stampManualMoves(before, after, { turnIndex: 3 });
    const trace = after.entities["character:eldrin"]!.lastMoveTrace!;
    expect(trace.reason).toBe("manual");
    expect(trace.source).toBe("manual");
    expect(trace.fromRoomId).toBe("l_bedroom");
    expect(trace.fromVariantId).toBe(STARTER_LOFT_ID);
    expect(trace.toRoomId).toBe("l_kitchen");
    expect(trace.toVariantId).toBe(STARTER_LOFT_ID);
    expect(trace.turnIndex).toBe(3);
  });

  test("remap, fork and transit do not stamp a move route", () => {
    const state = createDemoChatState("remap-guard");
    const remapped = remapSlotState(state, {
      slotId,
      oldVariant: createLoftVariant(),
      newVariant: createStudioVariant(),
    });
    for (const entity of Object.values(remapped.state.entities)) {
      expect(entity.lastMoveTrace?.fromRoomId).toBeUndefined();
      expect(entity.lastMoveTrace?.toRoomId).toBeUndefined();
    }

    const doc = createChatDocument("parent", createDemoChatState("parent"));
    const fork = remapChatDocumentForFork({
      parentDoc: doc,
      parentMessages: [],
      forkMessages: [],
      forkChatId: "child",
      messageIdMap: {},
    });
    const forkState = materializeChat(fork.doc, new Set<string>());
    for (const entity of Object.values(forkState.entities)) {
      expect(entity.lastMoveTrace?.fromRoomId).toBeUndefined();
      expect(entity.lastMoveTrace?.toRoomId).toBeUndefined();
    }

    const transitState = createDemoChatState("transit-guard");
    stampInTransit(transitState, "character:eldrin", {
      fromLocationId: "maple_house",
      toLocationId: "station_central",
      mode: "train",
    });
    const transitTrace = transitState.entities["character:eldrin"]!.lastMoveTrace!;
    expect(transitTrace.reason).toBe("in_transit");
    expect(transitTrace.fromRoomId).toBeUndefined();
    expect(transitTrace.toRoomId).toBeUndefined();
  });

  test("formats middle flags and handles no route", () => {
    const state = createDemoChatState("format");
    const route = [
      room("a", "A"),
      room("b", "B"),
      room("c", "C"),
    ];
    state.roomFlags[roomKey(slotId, "b")] = {
      locked: false,
      dark: true,
      broken: true,
    };
    expect(formatMovePathLine(route, state, slotId)).toBe(
      "Just traversed: A → B [dark|broken] → C",
    );
    expect(formatMovePathLine([], state, slotId)).toBeNull();
  });
});
