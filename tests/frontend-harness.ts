import type {
  SpindleDrawerTabHandle,
  SpindleFrontendContext,
} from "lumiverse-spindle-types";
import {
  GREAT_HOUSE_ID,
  STARTER_LOFT_ID,
  STARTER_SLOT_ID,
  STARTER_STUDIO_ID,
  createDemoChatState,
  createGreatHouseVariant,
  createHololiveQuarterWorld,
  createLoftVariant,
  createStarterWorld,
  createStudioVariant,
} from "../src/core/fixtures.ts";
import { remapSlotState } from "../src/core/remap.ts";
import { setEntityParent } from "../src/core/reducer.ts";
import { LORE_BUDGET_CHARS } from "../src/core/loreIngest.ts";
import {
  describeLoreBooks,
  resolveLoreBookSelectionIds,
  type LoreBookAssignment,
  type LoreBookOverrides,
} from "../src/core/loreBooks.ts";
import type { ChatRuntimeState, VariantDef } from "../src/core/schema.ts";
import type {
  BackendResponse,
  FrontendRequest,
  InteriorReworkReport,
  LoreBudgetKind,
  LorePreviewEntry,
  LoreSourcesPreview,
  LoreSourceStatus,
  Snapshot,
} from "../src/shared/protocol.ts";
import { setup } from "../src/frontend/index.ts";

const world = createStarterWorld();
const hololiveWorld = createHololiveQuarterWorld();
function hololiveState(): ChatRuntimeState {
  const next = structuredClone(state);
  const assignments: Record<string, string> = {
    "character:eldrin": "hololive_hq",
    "character:lyra": "riverwalk_park",
    "persona:alex": "merch_arcade",
    "item:phone": "hololive_hq",
    "item:scarf": "talent_dorms",
  };
  for (const [entityId, locationId] of Object.entries(assignments)) {
    if (next.entities[entityId]) next.entities[entityId]!.locationId = locationId;
  }
  return next;
}
const greatHouse = createGreatHouseVariant();
greatHouse.id = GREAT_HOUSE_ID;
greatHouse.slotId = STARTER_SLOT_ID;
const library: Record<string, VariantDef> = {
  [STARTER_STUDIO_ID]: createStudioVariant(),
  [STARTER_LOFT_ID]: createLoftVariant(),
  [GREAT_HOUSE_ID]: greatHouse,
};
let state: ChatRuntimeState = createDemoChatState("__demo__");
let activeVariantId = STARTER_LOFT_ID;
let revision = 0;
const settingsOverride: Snapshot["settings"] = {
  schemaVersion: 1,
  generationConnectionId: "",
  generationTimeoutSeconds: 120,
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
};
const worlds: Snapshot["worlds"] = [
  { id: "starter_town", name: "Harbor Row" },
  { id: "hololive_quarter", name: "Hololive Quarter" },
  {
    id: "copy_target",
    name: "Copy Target",
    slots: [{ id: "copy_slot", name: "Copy House", locationId: "copy_house", locationName: "Copy House" }],
  },
];
const dryDiagnostics: NonNullable<Snapshot["diagnostics"]> = [];
let lastCopyRequest: Record<string, unknown> | null = null;
let lastGenerateRequest: Record<string, unknown> | null = null;
let lastRestoreRequest: Record<string, unknown> | null = null;
let lastReworkRequest: Record<string, unknown> | null = null;
let lastReworkApplyRequest: Record<string, unknown> | null = null;
let generateDelayMs = 0;
let draftBriefCount = 0;
let lastDraftRequest: Record<string, unknown> | null = null;
let lastLorePreviewRequest: Record<string, unknown> | null = null;
let lorePreviewRequestCount = 0;
let lorePermissionGranted = true;
let loreHasSources = true;
let loreBookOverrides: LoreBookOverrides = {};
let floatRoot: HTMLElement | null = null;
let floatHandle: {
  setVisible(visible: boolean): void;
  isVisible(): boolean;
  root: HTMLElement;
} | null = null;
let floatWidgetCount = 0;
let backendHandler: ((payload: unknown) => void) | null = null;
let frontendHandler: ((payload: unknown) => void) | null = null;
const drawerListeners = new Set<
  (state: { open: boolean; tabId: string | null }) => void
>();
const activateListeners = new Set<() => void>();
let drawerOpen = true;
let drawerTabId: string | null = "spatial_map";
let tabRoot: HTMLElement | null = null;
let activeChatId: string | null = null;
let unboundActive = false;
let overlayOverrides: Partial<Snapshot> = {};
const connectionListCalls: Array<{ kind: string }> = [];
const hostCapabilities: Record<string, number> = {
  "connection-kinds-v1": 1,
};
const harnessEvents = new Map<string, Set<(payload: unknown) => void>>();

function emitHarnessEvent(event: string, payload: unknown): void {
  for (const handler of harnessEvents.get(event) ?? []) handler(payload);
}

function activeVariant(): VariantDef {
  return library[activeVariantId]!;
}

function demoSnapshot(): Snapshot {
  return {
    chatId: "__demo__",
    hostChatId: null,
    viewMode: "demo",
    bound: true,
    worldId: "starter_town",
    revision,
    world,
    state: structuredClone(state),
    variants: { [STARTER_SLOT_ID]: activeVariant() },
    variantChoices: {
      [STARTER_SLOT_ID]: Object.values(library).map((variant) => ({
        id: variant.id,
        name: variant.name,
      })),
    },
    journal: {
      entries: revision,
      stale: 0,
      canUndoSwap: false,
      lastRemapEntryId: null,
    },
    ai: {
      decisions: true,
      embeddings: true,
      generation: true,
      phase: 3,
      decisionConfigured: Boolean(settingsOverride.decisionConnectionId),
      embeddingConfigured: Boolean(settingsOverride.embeddingConnectionId),
      generationResolution: "UNCONFIGURED",
      generationResolvedId: null,
    },
    capWarnings: [],
    actualChat: null,
    settings: structuredClone(settingsOverride),
    connections: {
      generation: [{ id: "gen-1", name: "openkodo", model: "test-model" }],
      decisions: [{ id: "dec-1", name: "pplx decider", model: "perplexity-ai/pplx-decider-v1.3" }],
      embeddings: [{ id: "emb-1", name: "embed", model: "test-embed", isDefault: true }],
    },
    worlds: structuredClone(worlds),
    unmapped: [],
    lastSync: null,
    diagnostics: [],
    generatedAt: new Date().toISOString(),
  };
}

function snapshot(): Snapshot {
  if (!unboundActive) {
    const base = demoSnapshot();
    return {
      ...base,
      ...overlayOverrides,
      revision,
    };
  }
  const base = demoSnapshot();
  return {
    ...base,
    ...overlayOverrides,
    chatId: "__unbound__",
    hostChatId: "__unbound__",
    viewMode: "chat",
    bound: false,
    worldId: null,
    world: null,
    state: {
      schemaVersion: 1,
      chatId: "__unbound__",
      worldId: "",
      activeVariants: {},
      entities: {},
      roomFlags: {},
    },
    variants: {},
    variantChoices: {},
    journal: { entries: 0, stale: 0, canUndoSwap: false, lastRemapEntryId: null },
    actualChat: {
      id: "__unbound__",
      name: "Unbound chat",
      isGroup: false,
      characterId: null,
    },
    unmapped: [],
    lastSync: null,
    revision,
  };
}

function send(payload: BackendResponse): void {
  backendHandler?.(payload);
}

function respondError(requestId: string | undefined, error: string, message: string): void {
  send({ type: "mutation_error", requestId, error, message, latestSnapshot: snapshot() });
}

interface HarnessLoreFixture {
  id: string;
  bookId: string;
  bookName: string;
  scope: LorePreviewEntry["scope"];
  label: string;
  relevanceTag: string;
  chars: number;
  originalChars: number;
  truncated: boolean;
  overBudget: boolean;
}

const loreBookFixtures: LoreBookAssignment[] = [
  {
    id: "embedded-book",
    name: "Aria's Embedded Lorebook",
    scope: "character",
    entryCount: 1,
    defaultSelected: true,
    locked: true,
  },
  {
    id: "lumibooks-book",
    name: "LumiBooks",
    scope: "chat",
    entryCount: 1,
    defaultSelected: true,
    locked: false,
  },
  {
    id: "codex-book",
    name: "LumiBooks Codex",
    scope: "chat",
    entryCount: 1,
    defaultSelected: true,
    locked: false,
  },
  {
    id: "chat-book",
    name: "Chat Lorebook",
    scope: "chat",
    entryCount: 1,
    defaultSelected: false,
    locked: false,
  },
  {
    id: "global-book",
    name: "Global Utility",
    scope: "global",
    entryCount: 1,
    defaultSelected: false,
    locked: false,
  },
];

const loreFixture: HarnessLoreFixture[] = [
  {
    id: "lore_great_house",
    bookId: "embedded-book",
    bookName: "Aria's Embedded Lorebook",
    scope: "character",
    label: "Location: Great House",
    relevanceTag: "estate",
    chars: 1200,
    originalChars: 1200,
    truncated: false,
    overBudget: false,
  },
  {
    id: "lore_east_wing",
    bookId: "lumibooks-book",
    bookName: "LumiBooks",
    scope: "chat",
    label: "Location: East Wing",
    relevanceTag: "geography",
    chars: 2300,
    originalChars: 3000,
    truncated: true,
    overBudget: false,
  },
  {
    id: "lore_world",
    bookId: "codex-book",
    bookName: "LumiBooks Codex",
    scope: "chat",
    label: "World: The Regin Empire",
    relevanceTag: "world",
    chars: 0,
    originalChars: 4100,
    truncated: false,
    overBudget: true,
  },
  {
    id: "lore_town_gate",
    bookId: "chat-book",
    bookName: "Chat Lorebook",
    scope: "chat",
    label: "Location: Town Gate",
    relevanceTag: "geography",
    chars: 900,
    originalChars: 900,
    truncated: false,
    overBudget: false,
  },
  {
    id: "lore_global",
    bookId: "global-book",
    bookName: "Global Utility",
    scope: "global",
    label: "World: Global Realm",
    relevanceTag: "world",
    chars: 800,
    originalChars: 800,
    truncated: false,
    overBudget: false,
  },
];

let addedLoreBook = false;

function assignedHarnessBooks(): LoreBookAssignment[] {
  return loreHasSources ? loreBookFixtures.map((book) => ({ ...book })) : [];
}

function currentLoreStatus(): LoreSourceStatus {
  return {
    permissionGranted: lorePermissionGranted,
    hasSources: lorePermissionGranted && loreHasSources,
    reason: !lorePermissionGranted
      ? "World Books permission is not granted."
      : undefined,
    budgets: { ...LORE_BUDGET_CHARS },
    assignedBooks: lorePermissionGranted
      ? describeLoreBooks(assignedHarnessBooks(), { overrides: loreBookOverrides })
      : [],
  };
}

function buildLorePreview(
  kind: LoreBudgetKind,
  excludedLoreIds: string[] = [],
  includedBookIds?: string[],
): LoreSourcesPreview {
  const budgetChars = LORE_BUDGET_CHARS[kind];
  if (!lorePermissionGranted || !loreHasSources) {
    return {
      permissionGranted: lorePermissionGranted,
      available: false,
      reason: !lorePermissionGranted
        ? "World Books permission is not granted."
        : "No lorebooks assigned to this chat yet — enable one in the Lore tab and refresh.",
      kind,
      budgetChars,
      selectedChars: 0,
      selectedEntries: 0,
      totalCandidateChars: 0,
      droppedForBudget: 0,
      truncatedEntries: 0,
      ignoredEntries: 0,
      candidates: [],
    };
  }
  const selectedBookIds = new Set(
    resolveLoreBookSelectionIds(loreBookFixtures, {
      overrides: loreBookOverrides,
      includedBookIds,
    }),
  );
  const excluded = new Set(excludedLoreIds);
  const bookNames = new Map(loreBookFixtures.map((book) => [book.id, book.name]));
  const candidates: LorePreviewEntry[] = loreFixture
    .filter((fixture) => selectedBookIds.has(fixture.bookId))
    .map((fixture) => {
      const manuallyExcluded = excluded.has(fixture.id);
      const included = !manuallyExcluded && !fixture.overBudget;
      return {
        id: fixture.id,
        bookId: fixture.bookId,
        bookName: bookNames.get(fixture.bookId) ?? fixture.bookName,
        scope: fixture.scope,
        label: fixture.label,
        relevanceTag: fixture.relevanceTag,
        chars: included ? fixture.chars : 0,
        originalChars: fixture.originalChars,
        included,
        excluded: manuallyExcluded,
        droppedForBudget: !included && !manuallyExcluded,
        truncated: included && fixture.truncated,
        source: "book",
        activation: "keyword",
      };
    });
  const selected = candidates.filter((candidate) => candidate.included);
  return {
    permissionGranted: true,
    available: true,
    kind,
    budgetChars,
    selectedChars: selected.reduce((sum, candidate) => sum + candidate.chars, 0),
    selectedEntries: selected.length,
    totalCandidateChars: candidates.reduce(
      (sum, candidate) => sum + candidate.originalChars,
      0,
    ),
    droppedForBudget: candidates.filter((candidate) => candidate.droppedForBudget).length,
    truncatedEntries: selected.filter((candidate) => candidate.truncated).length,
    ignoredEntries: 0,
    candidates,
  };
}

function handleRequest(raw: unknown): void {
  if (!raw || typeof raw !== "object") return;
  const request = raw as FrontendRequest;
  const extra = raw as {
    type?: string;
    requestId?: string;
    slotId?: string;
    variantId?: string;
  };
  window.setTimeout(() => {
    if (extra.type === "list_archived_variants") {
      const base = snapshot();
      send({
        type: "state_snapshot",
        requestId: extra.requestId,
        snapshot: {
          ...base,
          archivedWorldId: (extra as { worldId?: string }).worldId ?? base.worldId,
          archivedVariants: [
            {
              archiveFile: "variant_archived_old_loft.json",
              slotId: extra.slotId,
              worldId: (extra as { worldId?: string }).worldId ?? base.worldId,
              variantId: "archived_old_loft",
              name: "Old Loft (archived)",
              archivedAt: 1760000000000,
              summary: "Old Loft (archived) · 5 rooms · 1 floors",
            },
          ],
        },
      } as unknown as BackendResponse);
      return;
    }
    if (extra.type === "restore_variant") {
      lastRestoreRequest = { ...extra };
      send({
        type: "state_snapshot",
        requestId: extra.requestId,
        snapshot: snapshot(),
        notice: { message: "Layout restored (harness).", level: "ok" },
      });
      return;
    }
    if (request.type === "close_host_drawer") {
      if (drawerOpen) {
        drawerOpen = false;
        drawerTabId = null;
        for (const listener of drawerListeners) {
          listener({ open: false, tabId: null });
        }
      }
      return;
    }
    if (request.type === "get_state") {
      send({ type: "state_snapshot", requestId: request.requestId, snapshot: snapshot() });
      return;
    }
    if (request.type === "lore_status") {
      send({
        type: "lore_status",
        requestId: request.requestId,
        status: currentLoreStatus(),
      });
      return;
    }
    if (request.type === "preview_lore_sources") {
      lorePreviewRequestCount += 1;
      lastLorePreviewRequest = { ...request };
      send({
        type: "lore_sources_preview",
        requestId: request.requestId,
        preview: buildLorePreview(
          request.kind,
          request.excludedLoreIds ?? [],
          request.includedLoreBookIds,
        ),
      });
      return;
    }
    if (request.type === "set_lore_book_selection") {
      const book = loreHasSources
        ? loreBookFixtures.find((candidate) => candidate.id === request.bookId)
        : undefined;
      if (book && !book.locked) {
        loreBookOverrides[request.bookId] = request.selected === true;
      }
      send({
        type: "lore_status",
        requestId: request.requestId,
        status: currentLoreStatus(),
      });
      return;
    }
    if (request.type === "preview_interior_program") {
      lastDraftRequest = { ...request };
      const medium = request.scaleHint === "medium";
      send({
        type: "interior_program_preview",
        requestId: request.requestId,
        summary: medium
          ? "Resolved: concert_hall · 2-3 floor(s) · 10-18 room(s) · separate public + backstage/service vertical cores — explicit scaleHint=medium -> medium"
          : "Resolved: concert_hall · 3-4 floor(s) · 20-28 room(s) · separate public + backstage/service vertical cores · 1+ hero room(s) with sizeOverride · 1+ upper-floor void(s) — landmark venue -> monumental",
        resolved: {
          archetype: "concert_hall",
          reason: medium ? "explicit scaleHint=medium -> medium" : "landmark venue -> monumental",
          sizeTierApplied: "standard",
          minFloors: medium ? 2 : 3,
          maxFloors: medium ? 3 : 4,
          minRooms: medium ? 10 : 20,
          maxRooms: medium ? 18 : 28,
          minHeroRooms: 1,
          minVoidRoomsUpper: medium ? 0 : 1,
          verticalLinks: "public+service",
          openAir: false,
          requiredRoleClusters: ["foyer", "concourse", "auditorium", "dressing", "green room", "production control", "loading/store"],
        },
      });
      return;
    }
    if (request.type === "draft_brief") {
      draftBriefCount += 1;
      lastDraftRequest = { ...request };
      send({
        type: "draft_brief",
        requestId: request.requestId,
        draft: {
          brief: "A compact harbor quarter for Eldrin: a market street, a quiet residential lane and one opening interior.",
          sources: ["chat: Harness chat", "characters: Eldrin", "last scene: \"The door is locked.\""],
          fromChat: true,
        },
      });
      return;
    }
    if (
      request.type === "generate_world" ||
      request.type === "generate_location" ||
      request.type === "generate_variant"
    ) {
      lastGenerateRequest = { ...request };
      const reply = (): void =>
        send({
          type: "state_snapshot",
          requestId: request.requestId,
          snapshot: snapshot(),
          notice: {
            message: `Harness generated ${request.type.replace("generate_", "")}.`,
            level: "ok",
          },
        });
      if (generateDelayMs > 0) window.setTimeout(reply, generateDelayMs);
      else reply();
      return;
    }
    if (request.type === "generate_interior") {
      const current = snapshot();
      const currentWorld = current.world;
      if (!currentWorld) {
        respondError(request.requestId, "NO_WORLD", "Attach a world first.");
        return;
      }
      const location = currentWorld.locations.find(
        (candidate) => candidate.id === request.locationId,
      );
      if (!location) {
        respondError(request.requestId, "LOCATION_NOT_FOUND", "The location was not found.");
        return;
      }
      const slotId = location.slotId ?? `slot_${location.id}`;
      if (current.variants[slotId]) {
        respondError(request.requestId, "INTERIOR_EXISTS", "This location already has an interior.");
        return;
      }
      const variant = createLoftVariant();
      variant.id = `generated_${location.id}`;
      variant.slotId = slotId;
      variant.name = `${location.name} Interior`;
      const nextWorld = {
        ...currentWorld,
        locations: currentWorld.locations.map((candidate) =>
          candidate.id === location.id ? { ...candidate, slotId } : candidate,
        ),
      };
      overlayOverrides = {
        ...overlayOverrides,
        worldId: currentWorld.id,
        world: nextWorld,
        state: {
          ...current.state,
          activeVariants: {
            ...current.state.activeVariants,
            [slotId]: variant.id,
          },
        },
        variants: {
          ...current.variants,
          [slotId]: variant,
        },
        variantChoices: {
          ...current.variantChoices,
          [slotId]: [{ id: variant.id, name: variant.name }],
        },
      };
      lastGenerateRequest = { ...request };
      revision += 1;
      send({
        type: "state_snapshot",
        requestId: request.requestId,
        snapshot: snapshot(),
        notice: {
          message: `Generated interior for ${location.name}.`,
          level: "ok",
        },
      });
      return;
    }
    if (request.type === "preview_interior_rework") {
      const current = snapshot();
      const variant = current.variants[request.slotId];
      if (!variant) {
        respondError(request.requestId, "INTERIOR_NOT_FOUND", "Open an interior first.");
        return;
      }
      lastReworkRequest = { ...request };
      const floor = request.scope?.kind === "floor" ? request.scope.floor : undefined;
      const floorName =
        floor !== undefined
          ? variant.floors.find((entry) => entry.z === floor)?.name
          : undefined;
      const scopeLabel =
        floor !== undefined
          ? `F${floor < 0 ? floor : floor + 1}${floorName ? ` · ${floorName}` : ""} · ${
              variant.rooms.filter((room) => (room.floor ?? 0) === floor).length
            } rooms`
          : `Whole building · ${variant.floors.length} floors · ${variant.rooms.length} rooms`;
      const report: InteriorReworkReport = {
        id: `rework_harness_${revision}`,
        chatId: request.chatId,
        slotId: request.slotId,
        variantId: variant.id,
        variantName: variant.name,
        scope: {
          kind: floor !== undefined ? "floor" : "building",
          ...(floor !== undefined ? { floor } : {}),
          label: scopeLabel,
        },
        scopeLabel,
        prompt: request.prompt ?? "",
        summary: "Harness preliminary report: improve circulation and furniture.",
        keptRooms: variant.rooms.map((room) => ({
          id: room.id,
          name: room.name,
          role: room.role,
          floor: room.floor ?? 0,
          size: room.size,
          ...(room.id === variant.rooms[0]?.id ? { note: "Refreshed fitting" } : {}),
        })),
        changes: [
          {
            category: "connections",
            title: "Clearer route through the main rooms",
            detail: "Open a direct link from the entry to the living room.",
            roomIds: variant.rooms.slice(0, 2).map((room) => room.id),
          },
          {
            category: "furniture",
            title: "Better seating group",
            detail: "Add a sofa, armchair and side table.",
            roomIds: variant.rooms[1] ? [variant.rooms[1].id] : [],
          },
        ],
        floorMoves: [],
        allowedFloorMoveRoomIds: [],
        allowAddRooms: false,
        warnings: [
          "Floor lock: rooms stay on their current floors unless the prompt asks to move them.",
        ],
        createdAt: Date.now(),
      };
      send({
        type: "interior_rework_report",
        requestId: request.requestId,
        report,
      });
      return;
    }
    if (request.type === "apply_interior_rework") {
      lastReworkApplyRequest = { ...request };
      const current = snapshot();
      const variant = current.variants[request.slotId];
      if (!variant) {
        respondError(request.requestId, "INTERIOR_NOT_FOUND", "Open an interior first.");
        return;
      }
      const nextVariant = structuredClone(variant);
      const room = nextVariant.rooms[1] ?? nextVariant.rooms[0];
      if (room) room.size = room.size === "small" ? "medium" : "small";
      overlayOverrides = {
        ...overlayOverrides,
        variants: { ...current.variants, [request.slotId]: nextVariant },
      };
      revision += 1;
      send({
        type: "state_snapshot",
        requestId: request.requestId,
        snapshot: snapshot(),
        notice: {
          message: `Reworked ${variant.name}: ${variant.rooms.length} existing rooms kept.`,
          level: "ok",
        },
      });
      return;
    }
    if (request.type === "delete_world") {
      if (request.worldId === "starter_town") {
        respondError(
          request.requestId,
          "PROTECTED_WORLD",
          "The Harbor Row starter world cannot be deleted.",
        );
        return;
      }
      const index = worlds.findIndex((candidate) => candidate.id === request.worldId);
      if (index < 0) {
        respondError(request.requestId, "WORLD_NOT_FOUND", "The world was not found.");
        return;
      }
      const [removed] = worlds.splice(index, 1);
      overlayOverrides = {
        ...overlayOverrides,
        worldId: null,
        world: null,
        bound: false,
        state: {
          schemaVersion: 1,
          chatId: snapshot().chatId,
          worldId: "",
          activeVariants: {},
          entities: {},
          roomFlags: {},
        },
        variants: {},
        variantChoices: {},
      };
      revision += 1;
      send({
        type: "state_snapshot",
        requestId: request.requestId,
        snapshot: snapshot(),
        notice: {
          message: `Deleted ${removed?.name ?? request.worldId}. This chat was detached.`,
          level: "ok",
        },
      });
      return;
    }
    if (request.type === "switch_variant") {
      if (request.baseRevision !== revision) {
        respondError(request.requestId, "STALE_REVISION", "Harness state changed.");
        return;
      }
      const oldVariant = activeVariant();
      const newVariant = library[request.variantId];
      if (!newVariant) {
        respondError(request.requestId, "VARIANT_NOT_FOUND", "Unknown variant.");
        return;
      }
      const remapped = remapSlotState(state, {
        slotId: STARTER_SLOT_ID,
        oldVariant,
        newVariant,
      });
      state = remapped.state;
      activeVariantId = newVariant.id;
      revision += 1;
      send({
        type: "state_snapshot",
        requestId: request.requestId,
        snapshot: snapshot(),
        notice: {
          message: `Variant remapped: ${remapped.summary.roomsMatched} rooms, ${remapped.summary.anchorsMatched} anchors, ${remapped.summary.entitiesPromotedToRoot} entities promoted.`,
          level: "ok",
        },
      });
      return;
    }
    if (request.type === "move_entity") {
      if (request.baseRevision !== revision) {
        respondError(request.requestId, "STALE_REVISION", "Harness state changed.");
        return;
      }
      const result = setEntityParent(
        state,
        {
          variants: { [STARTER_SLOT_ID]: activeVariant() },
          getLocationForSlot: () => "maple_house",
        },
        request.entityId,
        request.target,
        request.relation,
      );
      if (!result.ok) {
        respondError(request.requestId, result.error.code, result.error.message);
        return;
      }
      state = result.state;
      revision += 1;
      send({ type: "state_snapshot", requestId: request.requestId, snapshot: snapshot() });
      return;
    }
    if (request.type === "update_settings") {
      Object.assign(settingsOverride, request.settings);
      send({
        type: "state_snapshot",
        requestId: request.requestId,
        snapshot: snapshot(),
        notice: { message: "Settings saved.", level: "ok" },
      });
      return;
    }
    if (request.type === "duplicate_variant") {
      if (request.baseRevision !== revision) {
        respondError(request.requestId, "STALE_REVISION", "Harness state changed.");
        return;
      }
      const source = library[request.sourceVariantId] ?? activeVariant();
      const base = `variant_${request.label
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "")
        .slice(0, 32)}`;
      let id = base || "variant_copy";
      let suffix = 2;
      while (library[id]) id = `${base}_${suffix++}`;
      const copy = structuredClone(source);
      copy.id = id;
      copy.name = request.label;
      copy.revision = 1;
      copy.updatedAt = Date.now();
      library[id] = copy;
      if (request.switchToCopy) {
        activeVariantId = id;
        state.activeVariants[STARTER_SLOT_ID] = id;
        revision += 1;
      }
      revision += 1;
      send({
        type: "state_snapshot",
        requestId: request.requestId,
        snapshot: snapshot(),
        notice: {
          message: request.switchToCopy ? `Duplicated as ${request.label} and switched.` : `Duplicated as ${request.label}.`,
          level: "ok",
        },
      });
      return;
    }
    if (request.type === "copy_variant") {
      lastCopyRequest = { ...request };
      send({
        type: "state_snapshot",
        requestId: request.requestId,
        snapshot: snapshot(),
        notice: { message: "Harness copied the variant blueprint.", level: "ok" },
      });
      return;
    }
    if (request.type === "remove_link") {
      if (request.baseRevision !== revision) {
        respondError(request.requestId, "STALE_REVISION", "Harness state changed.");
        return;
      }
      const variant = activeVariant();
      if (request.linkKind === "door") {
        variant.doors = variant.doors.filter((door) => door.id !== request.linkId);
      } else {
        variant.stairs = variant.stairs.filter((stair) => stair.id !== request.linkId);
      }
      variant.revision = (variant.revision ?? 0) + 1;
      variant.updatedAt = Date.now();
      revision += 1;
      send({
        type: "state_snapshot",
        requestId: request.requestId,
        snapshot: snapshot(),
        notice: { message: `Removed ${request.linkKind} link.`, level: "ok" },
      });
      return;
    }
    if (request.type === "update_room_offset") {
      if (request.baseRevision !== revision) {
        respondError(request.requestId, "STALE_REVISION", "Harness state changed.");
        return;
      }
      const variant = activeVariant();
      const room = variant.rooms.find((candidate) => candidate.id === request.roomId);
      if (!room) {
        respondError(request.requestId, "ROOM_NOT_FOUND", "Room not found.");
        return;
      }
      room.manualLayoutOffset = { ...request.offset };
      variant.revision = (variant.revision ?? 0) + 1;
      variant.updatedAt = Date.now();
      revision += 1;
      send({
        type: "state_snapshot",
        requestId: request.requestId,
        snapshot: snapshot(),
        notice: { message: `Moved ${room.name}.`, level: "ok" },
      });
      return;
    }
    if (request.type === "set_door_state") {
      const variant = activeVariant();
      const door = variant.doors.find((candidate) => candidate.id === request.doorId);
      if (door) {
        door.state = request.state;
        door.locked = request.state === "locked";
        variant.revision = (variant.revision ?? 0) + 1;
        variant.updatedAt = Date.now();
        revision += 1;
        send({
          type: "state_snapshot",
          requestId: request.requestId,
          snapshot: snapshot(),
          notice: { message: `Door is now ${request.state}.`, level: "ok" },
        });
        return;
      }
    }
    if (request.type === "set_anchor_contents") {
      const variant = activeVariant();
      const anchor = variant.anchors.find((candidate) => candidate.id === request.anchorId);
      if (anchor) {
        const contents = [
          ...new Set((request.contents ?? []).map((entry: string) => entry.trim()).filter(Boolean)),
        ];
        if (contents.length > 0) anchor.contents = contents;
        else delete anchor.contents;
        variant.revision = (variant.revision ?? 0) + 1;
        variant.updatedAt = Date.now();
        revision += 1;
        send({
          type: "state_snapshot",
          requestId: request.requestId,
          snapshot: snapshot(),
          notice: { message: `Updated ${anchor.label} contents.`, level: "ok" },
        });
        return;
      }
    }
    if (request.type === "delete") {
      if (request.baseRevision !== revision) {
        respondError(request.requestId, "STALE_REVISION", "Harness state changed.");
        return;
      }
      if (request.target.kind === "room") {
        const variant = activeVariant();
        const roomId = request.target.id;
        variant.rooms = variant.rooms.filter((room) => room.id !== roomId);
        if (request.unlinkLinks) {
          variant.doors = variant.doors.filter(
            (door) => door.aRoomId !== roomId && door.bRoomId !== roomId,
          );
          variant.stairs = variant.stairs.filter(
            (stair) => stair.fromRoomId !== roomId && stair.toRoomId !== roomId,
          );
        }
        variant.revision = (variant.revision ?? 0) + 1;
        variant.updatedAt = Date.now();
        revision += 1;
        send({
          type: "state_snapshot",
          requestId: request.requestId,
          snapshot: snapshot(),
          notice: { message: "Harness removed the room.", level: "ok" },
        });
        return;
      }
      send({ type: "state_snapshot", requestId: request.requestId, snapshot: snapshot() });
      return;
    }
    if (request.type === "toggle_room_flag") {
      const key = `${request.slotId}:${request.roomId}`;
      const flags = state.roomFlags[key] ?? { locked: false, dark: false, broken: false };
      flags[request.flag] = request.value;
      state.roomFlags[key] = flags;
      revision += 1;
      send({ type: "state_snapshot", requestId: request.requestId, snapshot: snapshot() });
      return;
    }
    if (request.type === "sync_now") {
      if (request.dryRun) {
        dryDiagnostics.push({
          timestamp: Date.now(),
          model: "harness-dry-model",
          batchCount: 1,
          latencyMs: 42,
          dryRun: true,
          pass: 1,
          usage: { input_tokens: 2616, output_tokens: 10 },
          outcome: "applied",
          questions: [
            {
              id: "move:character:eldrin",
              kind: "noul",
              chosenOrProb: 0.11,
              top2: [
                { id: "false", probability: 0.89 },
                { id: "true", probability: 0.11 },
              ],
              outcome: "noop",
              reason: "Move probability below threshold.",
            },
            {
              id: "loc:character:eldrin",
              kind: "choice",
              chosenOrProb: "__stay__",
              top2: [{ id: "__stay__", probability: 0.91 }],
              confidence: 0.88,
              outcome: "noop",
              reason: "Stayed at the current macro location.",
            },
          ],
        });
        dryDiagnostics.push({
          timestamp: Date.now() + 1,
          model: "harness-dry-model",
          batchCount: 1,
          latencyMs: 18,
          dryRun: true,
          pass: 2,
          usage: { input_tokens: 5, output_tokens: 1 },
          outcome: "noop",
          questions: [
            {
              id: "parent:character:eldrin",
              kind: "choice",
              chosenOrProb: "l_kitchen_counter",
              top2: [{ id: "l_kitchen_counter", probability: 0.72 }],
              confidence: 0.7,
              outcome: "applied",
              reason: "Parent set to l_kitchen_counter.",
            },
          ],
        });
        overlayOverrides = {
          ...overlayOverrides,
          diagnostics: dryDiagnostics.slice(-3),
        };
      }
      send({
        type: "state_snapshot",
        requestId: request.requestId,
        snapshot: snapshot(),
        notice: {
          message: request.dryRun
            ? "Dry run: would apply 0; no journal or state changed."
            : "Harness: AI routing is intentionally disabled.",
          level: "info",
        },
      });
      return;
    }
    send({ type: "state_snapshot", requestId: request.requestId, snapshot: snapshot() });
  }, 0);
}

const tabHandle: SpindleDrawerTabHandle = {
  root: null as unknown as HTMLElement,
  tabId: "spatial_map",
  setTitle() {},
  setShortName() {},
  setBadge() {},
  activate() {
    drawerOpen = true;
    drawerTabId = "spatial_map";
    // The live Canvas host opens through this API without emitting activate
    // or drawer-change events; the controller must refresh after activation.
  },
  destroy() {
    tabRoot?.remove();
  },
  onActivate(handler) {
    activateListeners.add(handler);
    return () => activateListeners.delete(handler);
  },
};

function createContext(): SpindleFrontendContext {
  const context = {
    deferReady() {},
    ready() {},
    getActiveChat() {
      return { chatId: activeChatId, characterId: null };
    },
    sendToBackend(payload: unknown) {
      frontendHandler = handleRequest as (payload: unknown) => void;
      handleRequest(payload);
    },
    onBackendMessage(handler: (payload: unknown) => void) {
      backendHandler = handler;
      return () => {
        if (backendHandler === handler) backendHandler = null;
      };
    },
    events: {
      on(event: string, handler: (payload: unknown) => void) {
        const listeners = harnessEvents.get(event) ?? new Set();
        listeners.add(handler);
        harnessEvents.set(event, listeners);
        return () => listeners.delete(handler);
      },
      emit(event: string, payload: unknown) {
        emitHarnessEvent(event, payload);
      },
    },
    ui: {
      events: {
        getDrawerState() {
          return { open: drawerOpen, tabId: drawerTabId };
        },
        onDrawerChange(handler: (state: { open: boolean; tabId: string | null }) => void) {
          drawerListeners.add(handler);
          return () => drawerListeners.delete(handler);
        },
      },
      registerDrawerTab() {
        const root = document.getElementById("extension-root")!;
        tabRoot = root;
        tabHandle.root = root;
        return tabHandle;
      },
      createFloatWidget(options: { width?: number; height?: number } = {}) {
        floatWidgetCount += 1;
        const root = document.createElement("div");
        root.id = `harness-float-${floatWidgetCount}`;
        root.className = "harness-float-root";
        root.style.cssText = `position:fixed;right:24px;top:24px;width:${
          options.width ?? 540
        }px;height:${options.height ?? 640}px;display:flex;z-index:10000;background:#111316;`;
        document.body.appendChild(root);
        let visible = true;
        let x = 0;
        let y = 0;
        const handle = {
          root,
          widgetId: root.id,
          moveTo(nextX: number, nextY: number) {
            x = nextX;
            y = nextY;
            root.style.left = `${nextX}px`;
            root.style.top = `${nextY}px`;
          },
          getPosition() {
            return { x, y };
          },
          setSize(width: number, height: number) {
            root.style.width = `${width}px`;
            root.style.height = `${height}px`;
          },
          setVisible(next: boolean) {
            visible = next;
            root.style.display = next ? "flex" : "none";
          },
          isVisible() {
            return visible;
          },
          setFullscreen() {},
          isFullscreen() {
            return false;
          },
          setTouchScrollMode() {},
          destroy() {
            root.remove();
            if (floatRoot === root) floatRoot = null;
            if (floatHandle === handle) floatHandle = null;
          },
          onDragEnd() {
            return () => undefined;
          },
        };
        floatRoot = root;
        floatHandle = handle;
        return handle;
      },
      showConfirm: async () => ({ confirmed: true }),
    },
    manifest: {
      identifier: "spindle_map",
      name: "Spindle Map",
      version: "0.4.0",
      permissions: ["chats", "characters", "world_books", "interceptor", "generation", "decisions", "embeddings", "ui_panels"],
    },
    host: {
      descriptorVersion: 1,
      lumiverseVersion: "test",
      extensionInstallationId: "harness",
      capabilities: hostCapabilities,
    },
    connections: {
      async list(options: { kind: "llm" | "embedding" }) {
        connectionListCalls.push({ kind: options.kind });
        if (options.kind === "llm") {
          return [{ id: "gen-1", name: "openkodo", model: "test-model" }];
        }
        return [{ id: "emb-1", name: "Embedding", model: "test-embed" }];
      },
    },
    components: {
      mountSelect(
        target: Element,
        options: {
          value: string;
          options: Array<{ value: string; label: string }>;
          onChange?: (value: string) => void;
        },
      ) {
        const host = target as HTMLElement;
        const select = document.createElement("select");
        select.className = "sm-host-select";
        select.dataset.setting = host.dataset.setting ?? "";
        for (const option of options.options) {
          const node = document.createElement("option");
          node.value = option.value;
          node.textContent = option.label;
          select.appendChild(node);
        }
        select.value = options.value;
        select.addEventListener("change", () => options.onChange?.(select.value));
        host.appendChild(select);
        return {
          componentId: "harness-select",
          element: host,
          update() {},
          destroy() {
            select.remove();
          },
        };
      },
    },
  };
  return context as unknown as SpindleFrontendContext;
}

const host = document.getElementById("host")!;
const hostStyle = document.getElementById("host-style");
if (hostStyle) hostStyle.remove();
host.style.width = "1200px";
host.style.height = "760px";
host.style.background = "#0c0d0f";
const root = document.createElement("div");
root.id = "extension-root";
root.style.width = "100%";
root.style.height = "100%";
host.appendChild(root);

const ctx = createContext();
setup(ctx);

(window as Window & {
  __spindleMapHarness?: {
    setDrawerOpen(open: boolean): void;
    getState(): { revision: number; activeVariantId: string; entityCount: number };
    getEntity(id: string): { roomId?: string; parentId?: string; relation?: string } | null;
    getVariant(id: string): Record<string, unknown> | null;
    getRoomOffset(roomId: string): { x: number; y: number } | null;
    getSettings(): Snapshot["settings"];
    getDiagnostics(): Snapshot["diagnostics"];
    getLastCopy(): Record<string, unknown> | null;
    getLastGenerateRequest(): Record<string, unknown> | null;
    getLastLorePreviewRequest(): Record<string, unknown> | null;
    getDraftBriefCount(): number;
    setGenerateDelay(ms: number): void;
    getLastDraftRequest(): Record<string, unknown> | null;
    getLorePreviewCount(): number;
    setLoreAccess(permission: boolean, hasSources: boolean): void;
    addAssignedLoreBook(): void;
    getFloatCount(): number;
    isDrawerOpen(): boolean;
    setFloatVisible(visible: boolean): void;
    pushOverlay(overrides: Partial<Snapshot>): void;
    moveEntity(entityId: string, patch: Record<string, unknown>): void;
    getLastRestoreRequest(): Record<string, unknown> | null;
    getLastReworkRequest(): Record<string, unknown> | null;
    getLastReworkApplyRequest(): Record<string, unknown> | null;
    pushHololive(): void;
    pushUnbound(): void;
    pushDemo(): void;
    setHostSelects(enabled: boolean): void;
    getConnectionListCalls(): Array<{ kind: string }>;
  };
}).__spindleMapHarness = {
  setDrawerOpen(open) {
    drawerOpen = open;
    drawerTabId = open ? "spatial_map" : null;
    for (const listener of drawerListeners) {
      listener({ open, tabId: drawerTabId });
    }
  },
  getState() {
    return {
      revision,
      activeVariantId,
      entityCount: Object.keys(state.entities).length,
    };
  },
  getEntity(id) {
    const entity = state.entities[id];
    if (!entity) return null;
    return {
      roomId: entity.roomId,
      parentId: entity.parentId,
      relation: entity.relation,
    };
  },
  getVariant(id) {
    return library[id] ? (structuredClone(library[id]) as unknown as Record<string, unknown>) : null;
  },
  getRoomOffset(roomId) {
    const room = activeVariant().rooms.find((candidate) => candidate.id === roomId);
    return room?.manualLayoutOffset ?? null;
  },
  getSettings() {
    return structuredClone(settingsOverride);
  },
  getDiagnostics() {
    return structuredClone(dryDiagnostics);
  },
  getLastCopy() {
    return lastCopyRequest ? { ...lastCopyRequest } : null;
  },
  getLastGenerateRequest() {
    return lastGenerateRequest ? { ...lastGenerateRequest } : null;
  },
  getLastLorePreviewRequest() {
    return lastLorePreviewRequest ? { ...lastLorePreviewRequest } : null;
  },
  getDraftBriefCount() {
    return draftBriefCount;
  },
  setGenerateDelay(ms) {
    generateDelayMs = Math.max(0, Math.round(ms));
  },
  getLastDraftRequest() {
    return lastDraftRequest ? { ...lastDraftRequest } : null;
  },
  getLorePreviewCount() {
    return lorePreviewRequestCount;
  },
  setLoreAccess(permission, hasSources) {
    lorePermissionGranted = permission;
    loreHasSources = hasSources;
  },
  addAssignedLoreBook() {
    if (addedLoreBook) return;
    addedLoreBook = true;
    loreBookFixtures.push({
      id: "added-book",
      name: "Newly Assigned Lorebook",
      scope: "chat",
      entryCount: 1,
      defaultSelected: false,
      locked: false,
    });
    loreFixture.push({
      id: "lore_added",
      bookId: "added-book",
      bookName: "Newly Assigned Lorebook",
      scope: "chat",
      label: "Location: Added Lane",
      relevanceTag: "geography",
      chars: 700,
      originalChars: 700,
      truncated: false,
      overBudget: false,
    });
    emitHarnessEvent("CHAT_CHANGED", {
      chat: { id: snapshot().chatId, metadata: { chat_world_book_ids: ["added-book"] } },
      changedFields: ["metadata.chat_world_book_ids"],
    });
  },
  getFloatCount() {
    return floatWidgetCount;
  },
  isDrawerOpen() {
    return drawerOpen;
  },
  setFloatVisible(visible) {
    floatHandle?.setVisible(visible);
  },
  pushOverlay(overrides) {
    overlayOverrides = { ...overlayOverrides, ...overrides };
    revision += 1;
    send({
      type: "state_updated",
      chatId: snapshot().chatId,
      revision,
    });
  },
  moveEntity(entityId, patch) {
    const current = snapshot();
    const entity = state.entities[entityId];
    if (!entity) return;
    Object.assign(entity, patch);
    revision += 1;
    send({
      type: "state_updated",
      chatId: current.chatId,
      revision,
    });
  },
  getLastRestoreRequest() {
    return lastRestoreRequest ? { ...lastRestoreRequest } : null;
  },
  getLastReworkRequest() {
    return lastReworkRequest ? { ...lastReworkRequest } : null;
  },
  getLastReworkApplyRequest() {
    return lastReworkApplyRequest ? { ...lastReworkApplyRequest } : null;
  },
  pushHololive() {
    overlayOverrides = {
      ...overlayOverrides,
      viewMode: "chat",
      bound: true,
      worldId: "hololive_quarter",
      world: hololiveWorld,
      state: hololiveState(),
    };
    revision += 1;
    send({
      type: "state_updated",
      chatId: snapshot().chatId,
      revision,
    });
  },
  pushUnbound() {
    overlayOverrides = {};
    unboundActive = true;
    activeChatId = "__unbound__";
    revision += 1;
    emitHarnessEvent("CHAT_SWITCHED", { chatId: "__unbound__" });
  },
  pushDemo() {
    overlayOverrides = {};
    unboundActive = false;
    activeChatId = null;
    revision += 1;
    emitHarnessEvent("CHAT_SWITCHED", { chatId: null });
  },
  setHostSelects(enabled) {
    hostCapabilities["connection-kinds-v1"] = enabled ? 1 : 0;
  },
  getConnectionListCalls() {
    return connectionListCalls.map((call) => ({ ...call }));
  },
};
