import {
  SCHEMA_VERSION,
  type AgendaItem,
  type ChatRuntimeState,
  type EntityDef,
  type RoomFlags,
  type StateDiff,
  type StoryClock,
} from "./schema.ts";

export type JournalSource = "decision" | "manual" | "remap" | "system";

export type TurnOutcome =
  | "applied"
  | "noop"
  | "superseded"
  | "error"
  | "unconfigured"
  | "disabled"
  | "stale"
  | "timeout";

export interface ProcessedTurn {
  contentHash: string;
  messageId: string;
  swipeId: number;
  /** Zero-based message index on the active chat spine when processed. */
  turnIndex?: number;
  at: number;
  outcome: TurnOutcome;
  journalEntryId?: string;
}

export interface SyncUsage {
  input_tokens?: number | null;
  output_tokens?: number | null;
  cost?: number | null;
  [key: string]: unknown;
}

export interface SyncReport {
  at: number;
  messageId?: string;
  swipeId?: number;
  contentHash?: string;
  model?: string;
  usage?: SyncUsage;
  latencyMs: number;
  batchCount: number;
  outcome: TurnOutcome | "skipped";
  applied: number;
  skipped: number;
  skippedManual: number;
  unmapped: number;
  /** Destination-containment Pass 2 results that could not be applied. */
  containmentSkipped?: string[];
  /** Before/after static-topology pruning telemetry for the decision payload. */
  payload?: import("./payloadStats.ts").DecisionPayloadStats;
  error?: string;
}

export type PendingUnmappedKind = "location" | "room";

export type GenerationBriefSource = "synthesized" | "user" | "draft_brief";

export type BackfillItemStatus = "queued" | "running" | "done" | "failed" | "skipped";

export interface BackfillQueueItem {
  id: string;
  locationId: string;
  locationName: string;
  status: BackfillItemStatus;
  attempts: number;
  error?: string;
}

export interface BackfillQueue {
  status: "idle" | "running" | "paused" | "done";
  /** User-adjustable call cap for one sequential batch. */
  maxPerBatch: number;
  items: BackfillQueueItem[];
  completed: number;
  failed: number;
  createdAt: number;
  updatedAt: number;
  currentLocationId?: string;
  /** Opaque token so a resumed run never overlaps a previous worker. */
  runToken?: string;
}

/** Actionable one-click follow-up after a low-confidence containment skip. */
export interface ContainmentSuggestion {
  id: string;
  entityId: string;
  name: string;
  slotId: string;
  roomId: string;
  locationId: string;
  /** Anchors in the destination room, best candidates first. */
  anchorIds: string[];
  messageId?: string;
  createdAt: number;
}

export interface PendingUnmapped {
  id: string;
  kind: PendingUnmappedKind;
  /** Normalized mention text used for deduplication. */
  mention: string;
  mentionHash: string;
  createdAt: number;
  messageId?: string;
  swipeId?: number;
  /** Optional embedding fingerprint when embeddings are enabled. */
  embeddingHash?: string;
}

export const EMPTY_CHAT_KEY = "__empty__";

export interface JournalEntry {
  id: string;
  key: string;
  messageId?: string;
  swipeId?: number;
  source: JournalSource;
  contentHash?: string;
  /** Message index this entry's turn belongs to (absent for keyless/manual). */
  turnIndex?: number;
  stale?: boolean;
  seq: number;
  label?: string;
  /** Values needed to undo this entry. */
  before: StateDiff;
  /** Values needed to apply this entry. */
  after: StateDiff;
}

export interface ChatDocument {
  schemaVersion: typeof SCHEMA_VERSION;
  chatId: string;
  worldId: string | null;
  baseline: ChatRuntimeState;
  journal: JournalEntry[];
  revision: number;
  /** Turns already routed, keyed by (messageId, swipeId, contentHash). */
  processedTurns?: Record<string, ProcessedTurn>;
  /** Last decision/sync readout for the small status popover. */
  lastSync?: SyncReport;
  /** Unmapped-location chips waiting for explicit user action. */
  pendingUnmapped?: PendingUnmapped[];
  /** Persistent per-chat cooldown for opt-in unmapped auto-generation. */
  lastAutoGenerationAt?: number;
  /** Explicit per-book lore picker choices; metadata only, no names or prose. */
  loreBookOverrides?: Record<string, boolean>;
  /** Sequential "populate missing interiors" queue, safe to resume after reload. */
  backfillQueue?: BackfillQueue;
  /** Last brief metadata for the generation status popover. */
  lastGeneration?: {
    action: string;
    briefSource: GenerationBriefSource;
    briefUsed: string;
    at: number;
  };
  /** Edited turns queued for a manual re-route ("Re-route from edits"). */
  rerouteTargets?: Array<{ messageId: string; swipeId: number }>;
  /** Low-confidence containment skips awaiting a one-click decision. */
  containmentSuggestions?: ContainmentSuggestion[];
  /**
   * Bounded branching-history checkpoints (latest N turns). Keyed by
   * turnIndex + message hash so a swipe/edit/delete can snap state back.
   */
  turnCheckpoints?: TurnCheckpoint[];
  /** Number of stored checkpoints (mirrors turnCheckpoints.length). */
  checkpointCount?: number;
  /** Turn index the state was last rewound to, if any. */
  lastRewoundToTurn?: number;
  /** Optional story clock mirror; synced from Lumi Scribe. */
  storyClock?: StoryClock;
  /** Optional story agenda feed mirror; synced from Lumi Scribe. */
  agendaItems?: AgendaItem[];
}

/** Hard cap on retained per-turn state snapshots. */
export const MAX_TURN_CHECKPOINTS = 24;

export interface TurnCheckpoint {
  /** messageId:swipeId of the turn this state belongs to. */
  key: string;
  /** Zero-based message index on the chat spine. */
  turnIndex: number;
  /** FNV hash of the message content routed at this turn. */
  messageHash: string;
  /** Runtime state after this turn was applied. */
  state: ChatRuntimeState;
  at: number;
}

export function cloneState(state: ChatRuntimeState): ChatRuntimeState {
  return {
    schemaVersion: state.schemaVersion,
    chatId: state.chatId,
    worldId: state.worldId,
    activeVariants: { ...state.activeVariants },
    entities: Object.fromEntries(
      Object.entries(state.entities).map(([id, entity]) => [
        id,
        {
          ...entity,
          ...(entity.aliases ? { aliases: [...entity.aliases] } : {}),
          ...(entity.lastMoveTrace ? { lastMoveTrace: { ...entity.lastMoveTrace } } : {}),
          ...(entity.inTransit ? { inTransit: { ...entity.inTransit } } : {}),
        },
      ]),
    ),
    roomFlags: Object.fromEntries(
      Object.entries(state.roomFlags).map(([key, flags]) => [key, { ...flags }]),
    ),
  };
}

export function messageKey(messageId: string, swipeId: number): string {
  return `${messageId}:${swipeId}`;
}

export function createChatDocument(chatId: string, baseline: ChatRuntimeState): ChatDocument {
  return {
    schemaVersion: SCHEMA_VERSION,
    chatId,
    worldId: baseline.worldId || null,
    baseline: cloneState(baseline),
    journal: [],
    revision: 0,
  };
}

export function turnDedupeKey(
  messageId: string,
  swipeId: number,
  hash: string,
): string {
  return `${messageId}:${swipeId}:${hash}`;
}

function jsonEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function diffRuntimeState(
  before: ChatRuntimeState,
  after: ChatRuntimeState,
): StateDiff {
  const diff: StateDiff = {};
  const activeVariants: Record<string, string | null> = {};
  const slotIds = new Set([
    ...Object.keys(before.activeVariants),
    ...Object.keys(after.activeVariants),
  ]);
  for (const slotId of slotIds) {
    const oldValue = before.activeVariants[slotId] ?? null;
    const newValue = after.activeVariants[slotId] ?? null;
    if (oldValue !== newValue) activeVariants[slotId] = newValue;
  }
  if (Object.keys(activeVariants).length > 0) diff.activeVariants = activeVariants;

  const entityChanges: Record<string, EntityDef | null> = {};
  const entityIds = new Set([
    ...Object.keys(before.entities),
    ...Object.keys(after.entities),
  ]);
  for (const id of entityIds) {
    const oldEntity = before.entities[id] ?? null;
    const newEntity = after.entities[id] ?? null;
    if (!jsonEqual(oldEntity, newEntity)) entityChanges[id] = newEntity ? { ...newEntity } : null;
  }
  if (Object.keys(entityChanges).length > 0) diff.entities = entityChanges;

  const flagChanges: Record<string, RoomFlags | null> = {};
  const flagKeys = new Set([
    ...Object.keys(before.roomFlags),
    ...Object.keys(after.roomFlags),
  ]);
  for (const key of flagKeys) {
    const oldFlags = before.roomFlags[key] ?? null;
    const newFlags = after.roomFlags[key] ?? null;
    if (!jsonEqual(oldFlags, newFlags)) {
      flagChanges[key] = newFlags ? { ...newFlags } : null;
    }
  }
  if (Object.keys(flagChanges).length > 0) diff.roomFlags = flagChanges;

  return diff;
}

export function applyDiff(state: ChatRuntimeState, diff: StateDiff): ChatRuntimeState {
  const next = cloneState(state);
  if (diff.activeVariants) {
    for (const [slotId, variantId] of Object.entries(diff.activeVariants)) {
      if (variantId === null) delete next.activeVariants[slotId];
      else next.activeVariants[slotId] = variantId;
    }
  }
  if (diff.entities) {
    for (const [id, entity] of Object.entries(diff.entities)) {
      if (entity === null) delete next.entities[id];
      else next.entities[id] = { ...entity };
    }
  }
  if (diff.roomFlags) {
    for (const [key, flags] of Object.entries(diff.roomFlags)) {
      if (flags === null) delete next.roomFlags[key];
      else next.roomFlags[key] = { ...flags };
    }
  }
  return next;
}

export function revertDiff(state: ChatRuntimeState, diff: StateDiff): ChatRuntimeState {
  return applyDiff(state, diff);
}

export function applyEntry(state: ChatRuntimeState, entry: JournalEntry): ChatRuntimeState {
  return applyDiff(state, entry.after);
}

export function revertEntry(state: ChatRuntimeState, entry: JournalEntry): ChatRuntimeState {
  return applyDiff(state, entry.before);
}

export function isEntryActive(entry: JournalEntry, activeKeys: ReadonlySet<string>): boolean {
  return entry.key === EMPTY_CHAT_KEY || activeKeys.has(entry.key);
}

export function activeEntries(
  doc: ChatDocument,
  activeKeys: ReadonlySet<string>,
): JournalEntry[] {
  return doc.journal
    .filter((entry) => isEntryActive(entry, activeKeys))
    .sort((a, b) => a.seq - b.seq);
}

/**
 * Rebuild state from the baseline by walking only journal entries attached to
 * the active message/swipe spine. No LLM calls are ever made here.
 */
export function materializeChat(
  doc: ChatDocument,
  activeKeys: ReadonlySet<string>,
): ChatRuntimeState {
  let state = cloneState(doc.baseline);
  for (const entry of activeEntries(doc, activeKeys)) {
    state = applyEntry(state, entry);
  }
  return state;
}

export function appendEntry(
  doc: ChatDocument,
  input: {
    key: string;
    source: JournalSource;
    before: ChatRuntimeState;
    after: ChatRuntimeState;
    messageId?: string;
    swipeId?: number;
    contentHash?: string;
    turnIndex?: number;
    label?: string;
    entryId?: string;
  },
): { doc: ChatDocument; entry: JournalEntry } {
  const seq = doc.journal.reduce((maximum, entry) => Math.max(maximum, entry.seq), 0) + 1;
  let messageId = input.messageId;
  let swipeId = input.swipeId;
  if (!input.key.startsWith("__") && (messageId === undefined || swipeId === undefined)) {
    const separator = input.key.lastIndexOf(":");
    if (separator > 0) {
      const maybeSwipe = Number(input.key.slice(separator + 1));
      if (Number.isInteger(maybeSwipe) && maybeSwipe >= 0) {
        messageId ??= input.key.slice(0, separator);
        swipeId ??= maybeSwipe;
      }
    }
  }
  const entry: JournalEntry = {
    id: input.entryId ?? `j_${Date.now()}_${seq}`,
    key: input.key,
    messageId,
    swipeId,
    source: input.source,
    contentHash: input.contentHash ?? contentHash(JSON.stringify(input.after)),
    stale: false,
    seq,
    ...(input.turnIndex !== undefined ? { turnIndex: input.turnIndex } : {}),
    label: input.label,
    before: diffRuntimeState(input.after, input.before),
    after: diffRuntimeState(input.before, input.after),
  };
  return {
    doc: {
      ...doc,
      journal: [...doc.journal, entry],
    },
    entry,
  };
}

export function markEntriesStale(
  doc: ChatDocument,
  key: string,
  stale = true,
): { doc: ChatDocument; changed: number } {
  let changed = 0;
  const journal = doc.journal.map((entry) => {
    if (entry.key !== key || Boolean(entry.stale) === stale) return entry;
    changed += 1;
    return { ...entry, stale };
  });
  return { doc: changed ? { ...doc, journal } : doc, changed };
}

export function markMessageStale(
  doc: ChatDocument,
  messageId: string,
  swipeId?: number,
): { doc: ChatDocument; changed: number } {
  let changed = 0;
  const journal = doc.journal.map((entry) => {
    if (entry.messageId !== messageId) return entry;
    if (swipeId !== undefined && entry.swipeId !== swipeId) return entry;
    if (entry.stale) return entry;
    changed += 1;
    return { ...entry, stale: true };
  });
  return { doc: changed ? { ...doc, journal } : doc, changed };
}

export function lastActiveEntry(
  doc: ChatDocument,
  activeKeys: ReadonlySet<string>,
): JournalEntry | null {
  const entries = activeEntries(doc, activeKeys);
  return entries.length ? entries[entries.length - 1]! : null;
}

export function removeEntry(doc: ChatDocument, entryId: string): { doc: ChatDocument; removed: JournalEntry | null } {
  const removed = doc.journal.find((entry) => entry.id === entryId) ?? null;
  if (!removed) return { doc, removed: null };
  return {
    doc: { ...doc, journal: doc.journal.filter((entry) => entry.id !== entryId) },
    removed,
  };
}

export function contentHash(content: string): string {
  // FNV-1a 32-bit, deterministic and sufficient for dedupe/freshness keys.
  let hash = 0x811c9dc5;
  for (let i = 0; i < content.length; i += 1) {
    hash ^= content.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}
