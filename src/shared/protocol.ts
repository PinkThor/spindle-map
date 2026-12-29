import type {
  AgendaItem,
  CapWarning,
  ChatRuntimeState,
  EntityTier,
  Relation,
  RelativeDirection,
  RoomRole,
  RoomSize,
  StoryClock,
  VariantDef,
  WorldDef,
} from "../core/schema.ts";
import type {
  BackfillQueue,
  ContainmentSuggestion,
  GenerationBriefSource,
  PendingUnmapped,
  SyncReport,
} from "../core/journal.ts";
import type {
  LoreBudgetKind,
  LoreScope,
} from "../core/loreIngest.ts";
import type { LoreBookChoice } from "../core/loreBooks.ts";
import type { MapSettings } from "../core/settings.ts";
import type { DecisionPayloadStats } from "../core/payloadStats.ts";
import type {
  InteriorReworkReport,
  InteriorReworkScope,
} from "../core/rework.ts";

export type { LoreBudgetKind, LoreScope } from "../core/loreIngest.ts";
export type LoreAssignedBook = LoreBookChoice;
export type {
  InteriorReworkCategory,
  InteriorReworkChange,
  InteriorReworkConstraints,
  InteriorReworkFloorMove,
  InteriorReworkKeptRoom,
  InteriorReworkReport,
  InteriorReworkReportPayload,
  InteriorReworkScope,
  InteriorReworkScopeKind,
} from "../core/rework.ts";

export type SnapshotViewMode = "chat" | "demo";
export type FloorMode = "stacked" | "single";

export interface VariantChoice {
  id: string;
  name: string;
}

/** Optional UIs hints for Generate location; all values are backwards-compatible. */
export type LocationPlaceType =
  | "auto"
  | "shop"
  | "residential"
  | "civic"
  | "arena"
  | "transit"
  | "park"
  | "waterfront";

export type LocationScaleHint = "auto" | "medium" | "large" | "monumental";

export interface SnapshotAiStatus {
  decisions: boolean;
  embeddings: boolean;
  generation: boolean;
  phase: 3;
  decisionConfigured: boolean;
  embeddingConfigured: boolean;
  /** Null when generation resolves; otherwise UNCONFIGURED / AMBIGUOUS_MATCH. */
  generationResolution: string | null;
  /** Effective generation connection (saved or unique openkodo default). */
  generationResolvedId: string | null;
}

export interface SnapshotJournalInfo {
  entries: number;
  stale: number;
  canUndoSwap: boolean;
  lastRemapEntryId: string | null;
}

export interface SnapshotChatInfo {
  id: string;
  name: string;
  isGroup: boolean;
  characterId: string | null;
}

export interface SnapshotConnectionOption {
  id: string;
  name: string;
  model?: string;
  provider?: string;
  isDefault?: boolean;
}

export interface SnapshotConnections {
  generation: SnapshotConnectionOption[];
  decisions: SnapshotConnectionOption[];
  embeddings: SnapshotConnectionOption[];
}

export interface SnapshotWorldSummary {
  id: string;
  name: string;
  subtitle?: string;
  origin?: WorldDef["origin"];
  /** Interior slots/locations available in this world for cross-world variant copy. */
  slots?: Array<{
    id: string;
    name: string;
    locationId?: string;
    locationName?: string;
  }>;
}

export interface DecisionQuestionDiagnostic {
  id: string;
  kind: "noul" | "choice";
  chosenOrProb: string | number;
  top2: Array<{ id: string; probability: number }>;
  confidence?: number;
  outcome: "applied" | "skipped" | "manual" | "invalid" | "unmapped" | "noop";
  reason: string;
}

/** Last three decision runs, in memory only. Never persisted. */
export interface DecisionDiagnostic {
  timestamp: number;
  model: string;
  batchCount: number;
  latencyMs: number;
  usage?: SyncReport["usage"];
  dryRun?: boolean;
  /** Model pass: 1 is the normal routing call, 2 is conditional containment. */
  pass?: 1 | 2;
  containmentSkipped?: string[];
  outcome?: SyncReport["outcome"] | "skipped";
  questions: DecisionQuestionDiagnostic[];
  /** Per-batch latency/token telemetry for tuning redundant input. */
  batches?: DecisionBatchTelemetry[];
  /** Static-topology pruning before/after payload estimate. */
  payload?: DecisionPayloadStats;
}

/** Archived variant metadata returned by list_archived_variants / snapshots. */
export interface ArchivedVariantInfo {
  /** File name inside `slots/<slotId>/archive/`, e.g. `variant_x.json`. */
  archiveFile: string;
  slotId: string;
  locationId?: string;
  archivedAt: number;
  /** Short human summary of the archived layout. */
  summary: string;
  /** Optional convenience fields for the archive picker. */
  worldId?: string;
  variantId?: string;
  name?: string;
  rooms?: number;
  floors?: number;
  anchors?: number;
}

export interface DecisionBatchTelemetry {
  index: number;
  latencyMs: number;
  questions: number;
  inputTokens?: number;
  outputTokens?: number;
}

export interface ResolvedProgramTraceSummary {
  archetype: string;
  reason: string;
  sizeTierApplied: string;
  minFloors: number;
  maxFloors: number;
  minRooms: number;
  maxRooms: number;
  minHeroRooms: number;
  minVoidRoomsUpper: number;
  verticalLinks: string;
  openAir: boolean;
  requiredRoleClusters: string[];
}

export interface GenerationTrace {
  action: string;
  briefSource: GenerationBriefSource;
  briefUsed: string;
  at: number;
  /** Authoritative resolved program used for this interior/variant generation. */
  resolvedProgram?: ResolvedProgramTraceSummary;
  /** Raw user hints supplied with the request (auditability). */
  userHints?: {
    placeType?: string;
    scaleHint?: string;
    sizeTier?: string;
  };
}

export interface ActiveGenerationInfo {
  action: string;
  targetId: string;
  startedAt: number;
}

export interface AutoGenerationQueueStatus {
  /** Unmapped chips still waiting for auto-generation. */
  queued: number;
  /** Timestamp when the per-chat cooldown allows the next automatic call. */
  nextEligibleAt: number | null;
  pendingIds: string[];
}

export interface MapHealthIssue {
  code:
    | "orphan_location"
    | "room_without_exits"
    | "missing_vertical_link"
    | "missing_interior"
    | "near_duplicate_name";
  severity: "info" | "warn";
  message: string;
  locationId?: string;
  roomId?: string;
  relatedIds?: string[];
}

export interface MapHealthReport {
  checkedAt: number;
  issues: MapHealthIssue[];
  counts: {
    locations: number;
    mapped: number;
    unmapped: number;
    orphanLocations: number;
    roomsWithoutExits: number;
    missingVerticalLinks: number;
    nearDuplicates: number;
  };
}

export interface Snapshot {
  chatId: string;
  hostChatId: string | null;
  viewMode: SnapshotViewMode;
  /** False when a real chat has no world attached yet. */
  bound: boolean;
  worldId: string | null;
  revision: number;
  world: WorldDef | null;
  state: ChatRuntimeState;
  variants: Record<string, VariantDef>;
  variantChoices: Record<string, VariantChoice[]>;
  journal: SnapshotJournalInfo;
  ai: SnapshotAiStatus;
  capWarnings: CapWarning[];
  actualChat: SnapshotChatInfo | null;
  settings: MapSettings;
  connections: SnapshotConnections;
  worlds: SnapshotWorldSummary[];
  unmapped: PendingUnmapped[];
  /** Low-confidence containment skips the user can confirm in one click. */
  containmentSuggestions?: ContainmentSuggestion[];
  lastSync: SyncReport | null;
  /** Compact, in-memory last-three decision runs for tuning. */
  diagnostics: DecisionDiagnostic[];
  /** Live generation work and the last synthesized/user brief trace. */
  generation?: {
    active: ActiveGenerationInfo[];
    last: GenerationTrace | null;
  };
  /** Sequential missing-interior backfill queue, persisted with the chat doc. */
  backfill?: BackfillQueue | null;
  /** Unmapped mention queue and cooldown visibility (no LLM call implied). */
  autoGeneration?: AutoGenerationQueueStatus;
  /** Deterministic, zero-LLM map lint results. */
  health?: MapHealthReport;
  /** Separates history edits from turns that have not been routed yet. */
  freshness?: {
    editedUpdates: number;
    newUnroutedTurns: number;
  };
  /** Branching-history checkpoint metadata (bounded ring). */
  checkpointCount?: number;
  lastRewoundToTurn?: number;
  /** Optional story clock mirror (synced from Lumi Scribe). */
  storyClock?: StoryClock | null;
  /** Latest Story Data footer clock, even when a manual clock is pinned. */
  storyDataClock?: StoryClock | null;
  /** Optional story agenda feed mirror (synced from Lumi Scribe). */
  agendaItems?: AgendaItem[];
  /** Archived variant metadata for the current/requested world. */
  archivedVariants?: ArchivedVariantInfo[];
  archivedWorldId?: string | null;
  generatedAt: string;
}

export interface LorePreviewEntry {
  id: string;
  bookId: string;
  bookName: string;
  scope: LoreScope;
  label: string;
  relevanceTag: string;
  chars: number;
  originalChars: number;
  included: boolean;
  excluded: boolean;
  droppedForBudget: boolean;
  truncated: boolean;
  source: string;
  activation?: string;
}

export interface LoreSourcesPreview {
  permissionGranted: boolean;
  available: boolean;
  reason?: string;
  kind: LoreBudgetKind;
  budgetChars: number;
  selectedChars: number;
  selectedEntries: number;
  totalCandidateChars: number;
  droppedForBudget: number;
  truncatedEntries: number;
  ignoredEntries: number;
  candidates: LorePreviewEntry[];
}

export interface LoreSourceStatus {
  permissionGranted: boolean;
  hasSources: boolean;
  reason?: string;
  budgets: Record<LoreBudgetKind, number>;
  /** Assigned books only, metadata only, narrowest scope per book. */
  assignedBooks: LoreAssignedBook[];
}

export type ReparentTargetRequest =
  | { kind: "room_root"; slotId: string; roomId: string }
  | { kind: "anchor"; id: string }
  | { kind: "entity"; id: string };

export type TargetRef =
  | { kind: "room"; id: string }
  | { kind: "anchor"; id: string }
  | { kind: "entity"; id: string };

export type FrontendRequest = (
  | {
      /** Ask the backend to close the host's side drawer via spindle.ui. */
      type: "close_host_drawer";
      requestId?: string;
    }
  | {
      type: "get_state";
      requestId?: string;
      hostChatId?: string | null;
      demo?: boolean;
    }
  | {
      type: "switch_variant";
      requestId?: string;
      chatId: string;
      slotId: string;
      variantId: string;
      /** Optional client-side expectation for the out-of-queue swap guard. */
      fromVariantId?: string;
      baseRevision: number;
    }
  | {
      type: "undo_swap";
      requestId?: string;
      chatId: string;
      baseRevision: number;
    }
  | {
      type: "move_entity";
      requestId?: string;
      chatId: string;
      entityId: string;
      target: ReparentTargetRequest;
      relation?: Relation;
      baseRevision: number;
    }
  | {
      type: "add_room";
      requestId?: string;
      chatId: string;
      slotId: string;
      variantId: string;
      baseRevision: number;
      input: {
        name: string;
        role: RoomRole;
        size: RoomSize;
        floor: number;
        linkTo?: string;
        relation?: RelativeDirection;
      };
    }
  | {
      type: "add_anchor";
      requestId?: string;
      chatId: string;
      slotId: string;
      variantId: string;
      baseRevision: number;
      input: {
        roomId: string;
        label: string;
        semanticTag: string;
      };
    }
  | {
      type: "link_door";
      requestId?: string;
      chatId: string;
      slotId: string;
      variantId: string;
      baseRevision: number;
      input: {
        aRoomId: string;
        bRoomId: string;
        locked?: boolean;
      };
    }
  | {
      type: "rename";
      requestId?: string;
      chatId: string;
      baseRevision: number;
      target: TargetRef;
      name: string;
    }
  | {
      type: "delete";
      requestId?: string;
      chatId: string;
      baseRevision: number;
      target: TargetRef;
      /** Allow removing doors/stairs connected to a room in the same mutation. */
      unlinkLinks?: boolean;
    }
  | {
      type: "set_tier";
      requestId?: string;
      chatId: string;
      baseRevision: number;
      entityId: string;
      tier: EntityTier;
    }
  | {
      type: "sync_now";
      requestId?: string;
      chatId: string;
      /** Manual Re-sync bypasses the processed-turn dedupe exactly once. */
      force?: boolean;
      /** Evaluate and report without committing journal or derived state. */
      dryRun?: boolean;
    }
  | {
      type: "update_settings";
      requestId?: string;
      /** Chat whose snapshot should be returned after saving (optional). */
      chatId?: string;
      settings: Partial<MapSettings> | Record<string, unknown>;
    }
  | {
      type: "attach_world";
      requestId?: string;
      chatId: string;
      source: "starter" | "existing";
      worldId?: string;
    }
  | {
      type: "delete_world";
      requestId?: string;
      chatId: string;
      /** Must match the world currently attached to this chat. */
      worldId: string;
      baseRevision: number;
    }
  | {
      type: "restore_world";
      requestId?: string;
      chatId: string;
      /** Trash id returned by the delete that should be undone. */
      trashId: string;
    }
  | {
      type: "generate_world";
      requestId?: string;
      chatId?: string;
      /** Omit or leave empty to let the backend synthesize a rich draft. */
      brief?: string;
      briefSource?: "user" | "draft_brief";
      /** rich = ~12 walkable places; starter = 2-3 places. */
      preset?: "rich" | "starter";
      baseRevision?: number;
      attach?: boolean;
      includeLore?: boolean;
      excludedLoreIds?: string[];
      includedLoreBookIds?: string[];
    }
  | {
      type: "generate_location";
      requestId?: string;
      chatId?: string;
      brief?: string;
      briefSource?: "user" | "draft_brief";
      /** Optional UI place-type hint; omitted or "auto" derives from the brief. */
      placeType?: LocationPlaceType;
      /** Optional UI scale hint; omitted or "auto" follows the place kind. */
      scaleHint?: LocationScaleHint;
      /** Generate for this pending unmapped chip and remove it on success. */
      pendingId?: string;
      includeLore?: boolean;
      excludedLoreIds?: string[];
      includedLoreBookIds?: string[];
    }
  | {
      type: "generate_interior";
      requestId?: string;
      chatId?: string;
      locationId: string;
      brief?: string;
      briefSource?: "user" | "draft_brief";
      sizeTier?: "quick" | "standard" | "landmark";
      placeType?: LocationPlaceType;
      scaleHint?: LocationScaleHint;
      includeLore?: boolean;
      excludedLoreIds?: string[];
      includedLoreBookIds?: string[];
    }
  | {
      type: "generate_variant";
      requestId?: string;
      chatId?: string;
      slotId: string;
      brief?: string;
      briefSource?: "user" | "draft_brief";
      pendingId?: string;
      sizeTier?: "quick" | "standard" | "landmark";
      placeType?: LocationPlaceType;
      scaleHint?: LocationScaleHint;
      includeLore?: boolean;
      excludedLoreIds?: string[];
      includedLoreBookIds?: string[];
    }
  | {
      /** Generate a fresh layout for an existing location without losing the old one. */
      type: "regenerate_interior";
      requestId?: string;
      chatId?: string;
      locationId: string;
      brief?: string;
      briefSource?: "user" | "draft_brief";
      sizeTier?: "quick" | "standard" | "landmark";
      placeType?: LocationPlaceType;
      scaleHint?: LocationScaleHint;
      includeLore?: boolean;
      excludedLoreIds?: string[];
      includedLoreBookIds?: string[];
    }
  | {
      /** Read-only resolution preview for Generate/Regenerate interior sheets. */
      type: "preview_interior_program";
      requestId?: string;
      chatId?: string;
      locationId: string;
      brief?: string;
      placeType?: LocationPlaceType;
      scaleHint?: LocationScaleHint;
      sizeTier?: "quick" | "standard" | "landmark";
    }
  | {
      /** Build a preliminary, non-mutating report for an interior rework. */
      type: "preview_interior_rework";
      requestId?: string;
      chatId: string;
      slotId: string;
      scope: InteriorReworkScope;
      /** Optional extra instruction; empty means a general improvement pass. */
      prompt?: string;
    }
  | {
      /** Apply an approved preliminary rework report to the active variant. */
      type: "apply_interior_rework";
      requestId?: string;
      chatId: string;
      slotId: string;
      reportId: string;
      baseRevision?: number;
    }
  | {
      /** Soft-archive a variant, then safely remove it from the library/chat. */
      type: "delete_variant";
      requestId?: string;
      chatId: string;
      slotId: string;
      /** Defaults to the chat's active variant for the slot. */
      variantId?: string;
      baseRevision?: number;
    }
  | {
      type: "cancel_generation";
      requestId?: string;
      chatId: string;
      action?: string;
      targetId?: string;
    }
  | {
      type: "reset_cursor";
      requestId?: string;
      chatId: string;
      mode: "reset_to_latest" | "catch_up_edits";
      baseRevision?: number;
    }
  | {
      /** Sequential missing-interior backfill queue (one model call at a time). */
      type: "populate_missing_interiors";
      requestId?: string;
      chatId: string;
      action?: "start" | "cancel" | "resume" | "run_now" | "skip" | "queue";
      /** Default 3, clamped 1-10. */
      maxPerBatch?: number;
      itemId?: string;
      sizeTier?: "quick" | "standard" | "landmark";
      /** Use the lighter starter-size brief for queued interiors. */
      fast?: boolean;
    }
  | {
      /** Explicitly bypass the 3-minute auto-generation cooldown once. */
      type: "run_auto_generation_now";
      requestId?: string;
      chatId: string;
    }
  | {
      type: "confirm_containment";
      requestId?: string;
      chatId: string;
      entityId: string;
      /** Place at a named anchor in the current room (preferred) or room root. */
      mode: "anchor" | "room_only" | "ignore";
      anchorId?: string;
      relation?: Relation;
      slotId?: string;
      roomId?: string;
    }
  | {
      type: "lore_status";
      requestId?: string;
      chatId: string;
    }
  | {
      type: "draft_brief";
      requestId?: string;
      chatId: string;
      kind: "world" | "location" | "interior" | "variant";
      locationId?: string;
      slotId?: string;
      preset?: "rich" | "starter";
      placeType?: LocationPlaceType;
      scaleHint?: LocationScaleHint;
      sizeTier?: "quick" | "standard" | "landmark";
    }
  | {
      type: "preview_lore_sources";
      requestId?: string;
      chatId: string;
      kind: LoreBudgetKind;
      brief?: string;
      excludedLoreIds?: string[];
      includedLoreBookIds?: string[];
    }
  | {
      type: "set_lore_book_selection";
      requestId?: string;
      chatId: string;
      bookId: string;
      selected: boolean;
    }
  | {
      type: "dismiss_unmapped";
      requestId?: string;
      chatId: string;
      id: string;
    }
  | {
      type: "toggle_room_flag";
      requestId?: string;
      chatId: string;
      baseRevision: number;
      slotId: string;
      roomId: string;
      flag: "locked" | "dark" | "broken";
      value: boolean;
    }
  | {
      type: "duplicate_variant";
      requestId?: string;
      chatId: string;
      baseRevision: number;
      slotId: string;
      sourceVariantId: string;
      label: string;
      switchToCopy?: boolean;
    }
  | {
      type: "copy_variant";
      requestId?: string;
      chatId?: string;
      baseRevision?: number;
      slotId: string;
      sourceVariantId: string;
      targetWorldId: string;
      /** Omit (or pass an unknown id) to create a target slot with a new location. */
      targetSlotId?: string;
      label?: string;
    }
  | {
      type: "remove_link";
      requestId?: string;
      chatId: string;
      baseRevision: number;
      slotId: string;
      variantId: string;
      linkKind: "door" | "stair";
      linkId: string;
    }
  | {
      type: "update_room_offset";
      requestId?: string;
      chatId: string;
      baseRevision: number;
      slotId: string;
      variantId: string;
      roomId: string;
      offset: { x: number; y: number };
    }
  | {
      type: "set_door_state";
      requestId?: string;
      chatId: string;
      baseRevision: number;
      slotId: string;
      variantId: string;
      doorId: string;
      state: "open" | "closed" | "locked" | "archway";
    }
  | {
      type: "set_anchor_contents";
      requestId?: string;
      chatId: string;
      baseRevision: number;
      slotId: string;
      variantId: string;
      anchorId: string;
      contents: string[];
    }
  | {
      /** Restore an archived variant JSON back into `variants/`. */
      type: "restore_variant";
      requestId?: string;
      chatId?: string;
      worldId: string;
      slotId: string;
      /** Archive file name (or path) as returned by list_archived_variants. */
      archiveFile: string;
    }
  | {
      /** List archived variants for a world/slot without restoring anything. */
      type: "list_archived_variants";
      requestId?: string;
      worldId: string;
      slotId?: string;
      /** Optional chat whose snapshot envelope should carry the metadata. */
      chatId?: string;
    }
) & {
  /**
   * Optional optimistic-concurrency guard on mutating RPCs. A mismatch
   * returns REVISION_CONFLICT with the latest snapshot attached.
   */
  expectedRevision?: number;
};

export type BackendResponse =
  | {
      type: "state_snapshot";
      requestId?: string;
      /** Chat this response belongs to; clients ignore it after a chat switch. */
      requestChatId?: string;
      snapshot: Snapshot;
      notice?: {
        message: string;
        level: "info" | "ok" | "warn" | "error";
      };
      /** Set after a delete so the client can offer Undo. */
      restore?: { trashId: string; label: string };
      /** Brief provenance for generation RPCs (present even when auto-synthesized). */
      generation?: GenerationTrace;
    }
  | {
      type: "mutation_error";
      requestId?: string;
      /** Chat this error belongs to, when the request targeted one. */
      requestChatId?: string;
      error: string;
      message: string;
      latestSnapshot?: Snapshot;
    }
  | {
      type: "state_updated";
      chatId: string;
      revision: number;
    }
  | {
      type: "status";
      message: string;
      level: "info" | "ok" | "warn" | "error";
      chatId?: string;
      requestId?: string;
    }
  | {
      type: "lore_status";
      requestId?: string;
      status: LoreSourceStatus;
    }
  | {
      type: "lore_sources_preview";
      requestId?: string;
      preview: LoreSourcesPreview;
    }
  | {
      type: "interior_program_preview";
      requestId?: string;
      summary: string;
      resolved: {
        archetype: string;
        reason: string;
        sizeTierApplied: string;
        minFloors: number;
        maxFloors: number;
        minRooms: number;
        maxRooms: number;
        minHeroRooms: number;
        minVoidRoomsUpper: number;
        verticalLinks: string;
        openAir: boolean;
        requiredRoleClusters: string[];
      };
    }
  | {
      type: "draft_brief";
      requestId?: string;
      draft: {
        brief: string;
        /** Short, human-readable account of what was read to draft it. */
        sources: string[];
        /** True when the draft came from real chat content, false for a generic starter. */
        fromChat: boolean;
      };
    }
  | {
      type: "interior_rework_report";
      requestId?: string;
      report: InteriorReworkReport;
    };

export function isFrontendRequest(value: unknown): value is FrontendRequest {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return typeof record.type === "string";
}
