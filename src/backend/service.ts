import type {
  ChatDTO,
  ChatGetMessageDTO,
  ConnectionProfileDTO,
  DecisionAnswer,
  DecisionConnectionProfileDTO,
  EmbeddingConnectionDTO,
} from "lumiverse-spindle-types";
import {
  DEMO_CHAT_ID,
  STARTER_LOFT_ID,
  STARTER_SLOT_ID,
  STARTER_STUDIO_ID,
  STARTER_WORLD_ID,
  createDemoChatState,
  createLoftVariant,
  createStarterWorld,
  createStudioVariant,
} from "../core/fixtures.ts";
import {
  EMPTY_CHAT_KEY,
  activeEntries,
  appendEntry,
  contentHash,
  createChatDocument,
  lastActiveEntry,
  markMessageStale,
  materializeChat,
  removeEntry,
  turnDedupeKey,
  type BackfillQueue,
  type BackfillQueueItem,
  type ChatDocument,
  type GenerationBriefSource,
  type PendingUnmapped,
  type ProcessedTurn,
  type SyncReport,
  type TurnOutcome,
} from "../core/journal.ts";
import { planCheckpointRewind, recordTurnCheckpoint } from "../core/checkpoints.ts";
import {
  latestStoryDataFooter,
  storyClockFromFooter,
} from "../core/schedule.ts";
import {
  buildAliasTable,
  type AliasTable,
  type CharacterAliasSource,
  type LoreAliasHint,
} from "../core/aliasTable.ts";
import { detectSceneSignals, skipsInteriorBackfill } from "../core/sceneSignals.ts";
import { stampManualMoves } from "../core/moveTrace.ts";
import { buildPayloadStats, type DecisionPayloadStats } from "../core/payloadStats.ts";
import { computeMapHealth } from "../core/mapHealth.ts";
import {
  archiveSupportingAtLocation,
  deleteEntity,
  demoteEntity,
  promoteEntity,
  setEntityName,
  setEntityParent,
  setRoomFlags,
  type MutationEnv,
  type ReparentTarget,
} from "../core/reducer.ts";
import { remapSlotState } from "../core/remap.ts";
import { remapChatDocumentForFork } from "../core/forkRemap.ts";
import { healManualOverlaps } from "../core/isoLayout.ts";
import {
  LORE_BUDGET_CHARS,
  selectLoreEntries,
  type LoreBudgetKind,
} from "../core/loreIngest.ts";
import {
  describeLoreBooks,
  normalizeLoreBookOverrides,
  pruneLoreBookOverrides,
} from "../core/loreBooks.ts";
import {
  AUTO_GENERATION_COOLDOWN_MS,
  autoGenerationAllowed,
  normalizeSettings,
  type MapSettings,
} from "../core/settings.ts";
import {
  buildReworkConstraints,
  buildReworkReport,
  normalizeReworkPrompt,
  normalizeReworkScope,
  type InteriorReworkReportPayload,
  type InteriorReworkScope,
} from "../core/rework.ts";
import {
  LIBRARY_LIMITS,
  SCHEMA_VERSION,
  validateVariantCaps,
  validateWorldCaps,
  emptyRuntimeState,
  type AgendaItem,
  type AnchorDef,
  type ChatRuntimeState,
  type DoorDef,
  type EntityDef,
  type EntityTier,
  type RelativeDirection,
  type Relation,
  type RoomDef,
  type RoomRole,
  type RoomSize,
  type StoryClock,
  type VariantDef,
  type WorldDef,
} from "../core/schema.ts";
import {
  isFrontendRequest,
  type AutoGenerationQueueStatus,
  type ArchivedVariantInfo,
  type BackendResponse,
  type DecisionBatchTelemetry,
  type DecisionDiagnostic,
  type DecisionQuestionDiagnostic,
  type FrontendRequest,
  type GenerationTrace,
  type LocationPlaceType,
  type LocationScaleHint,
  type ResolvedProgramTraceSummary,
  type LorePreviewEntry,
  type LoreSourceStatus,
  type LoreSourcesPreview,
  type MapHealthReport,
  type Snapshot,
  type SnapshotChatInfo,
  type SnapshotViewMode,
  type TargetRef,
  type VariantChoice,
} from "../shared/protocol.ts";
import {
  chatExists,
  ensureStarterWorld,
  listVariantIds,
  listWorldSummaries,
  listChatIds,
  listVariantSummaries,
  readChat,
  backupWorld,
  deleteWorld,
  restoreWorldBackup,
  type WorldBackup,
  readVariant,
  readWorld,
  readSettingsRaw,
  archiveVariant,
  listArchivedVariants,
  readArchivedVariant,
  writeRollingBackup,
  deleteVariantFile,
  writeChat,
  writeSettingsRaw,
  writeVariant,
  writeWorld,
} from "./storage.ts";
import {
  buildActualChatBaseline,
  buildBoundState,
  createUnboundState,
  groupMemberIds,
  mutedMemberIds,
  readChatSpine,
  resolveCharacterName,
} from "./baseline.ts";
import {
  decisionAdapterStatus,
  evaluateDecision,
  listDecisionConnections,
} from "./adapters/decisions.ts";
import {
  embeddingAdapterStatus,
  listEmbeddingConnections,
} from "./adapters/embeddings.ts";
import { generateQuiet, generatorAdapterStatus } from "./adapters/generator.ts";
import {
  worldBooksLoreSource,
  type LoreSourceLoad,
  type LoreSourceStatus as LoreSourceScan,
} from "./adapters/lore.ts";
import {
  resolveDecisionConnection,
  resolveEmbeddingConnection,
  resolveGenerationConnection,
  type ConnectionResolution,
} from "./adapters/connections.ts";
import {
  acceptedMovedEntityIds,
  applyDecisionAnswers,
  applySceneFooterMovement,
  applySceneSignalRouting,
  buildDestinationContainmentQuestions,
  buildDecisionQuestions,
  fitDecisionState,
  mentionIdentity,
  splitDecisionBatches,
  stripSpatialMapSuffix,
  type ApplyDecisionResult,
  type BuiltDecisionQuestions,
  type DecisionPlan,
  type UnmappedCandidate,
} from "./ai/decisionPipeline.ts";
import {
  EmbeddingCache,
  cosineSimilarity,
  scoreCandidateVectors,
  type EmbeddingCandidate,
} from "./ai/embeddingCache.ts";
import {
  buildInteriorMessages,
  buildLocationMessages,
  buildReworkApplyMessages,
  buildReworkReportMessages,
  buildVariantMessages,
  buildWorldMessages,
  generatedLocationValidator,
  generatedReworkReportValidator,
  generatedReworkVariantValidator,
  generatedVariantValidator,
  generatedWorldValidator,
  interiorProgramFor,
  requestValidatedJson,
  resolveInteriorProgram,
  resolvedProgramSummary,
  suggestLocationBrief,
  type InteriorLocationLike,
  type ResolvedProgram,
} from "./ai/generator.ts";
import { KeyedQueue } from "./queue.ts";
import { host } from "./runtime.ts";

interface GenerationLoreContext {
  referenceBlock: string;
  successSuffix: string;
  statusMessage?: string;
}

function resolvedProgramTraceSummary(resolved: ResolvedProgram): ResolvedProgramTraceSummary {
  const program = resolved.program;
  return {
    archetype: program.archetype,
    reason: resolved.reason,
    sizeTierApplied: resolved.sizeTierApplied,
    minFloors: program.minFloors,
    maxFloors: program.maxFloors,
    minRooms: program.minRooms,
    maxRooms: program.maxRooms,
    minHeroRooms: program.minHeroRooms,
    minVoidRoomsUpper: program.minVoidRoomsUpper,
    verticalLinks: program.verticalLinks,
    openAir: program.openAir,
    requiredRoleClusters: program.requiredRoleClusters.map((cluster) => cluster.label),
  };
}

function interiorTokenBudget(resolved: ResolvedProgram): number {
  const maxRooms = resolved.program.maxRooms;
  if (maxRooms >= 28) return 22000;
  if (maxRooms >= 20) return 18000;
  return 12000;
}

function userHintsFor(request: {
  placeType?: LocationPlaceType;
  scaleHint?: LocationScaleHint;
  sizeTier?: "quick" | "standard" | "landmark";
}): GenerationTrace["userHints"] {
  return {
    ...(request.placeType ? { placeType: request.placeType } : {}),
    ...(request.scaleHint ? { scaleHint: request.scaleHint } : {}),
    ...(request.sizeTier ? { sizeTier: request.sizeTier } : {}),
  };
}

function normalizeLoreKind(value: unknown): LoreBudgetKind {
  return value === "location" || value === "variant" ? value : "world";
}

function normalizeExcludedLoreIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const ids = new Set<string>();
  for (const candidate of value) {
    if (typeof candidate === "string" && candidate.trim()) ids.add(candidate.trim());
    if (ids.size >= 512) break;
  }
  return [...ids];
}

function normalizeIncludedLoreBookIds(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const ids = new Set<string>();
  for (const candidate of value) {
    if (typeof candidate === "string" && candidate.trim()) ids.add(candidate.trim());
    if (ids.size >= 512) break;
  }
  return [...ids];
}

function formatLoreChars(chars: number): string {
  return chars.toLocaleString("en-US");
}

interface CachedChat {
  doc: ChatDocument;
  state: ChatRuntimeState;
  world: WorldDef | null;
  variants: Record<string, VariantDef>;
  activeKeys: Set<string>;
  tipKey: string;
  /** Zero-based tip message index for prompt move-path freshness. */
  currentTurnIndex?: number;
  viewMode: SnapshotViewMode;
  hostChatId: string | null;
  actualChat: SnapshotChatInfo | null;
  /** Full host chat (real chats only), used for group membership sync. */
  hostChat: ChatDTO | null;
  settings: MapSettings;
  /** Latest Story Data footer clock, read-only display mirror. */
  storyDataClock: StoryClock | null;
  /** Character to use when the host does not populate context.characterId. */
  fallbackCharacterId?: string | null;
  /** Internal: baseline was repaired on load but no revision was broadcast. */
  silentBaselineChanged?: boolean;
  /** Assistant turns with content that have never been decision-routed. */
  newUnroutedTurns?: number;
}

interface Notice {
  message: string;
  level: "info" | "ok" | "warn" | "error";
}

const DEFAULT_AI_DEADLINE_MS = 30_000;
const PASS_TWO_DEADLINE_MS = 30_000;
const DECISION_STATE_CHAR_BUDGET = 16_000;
let aiDeadlineOverrideMs: number | undefined;
let passTwoDeadlineOverrideMs: number | undefined;

function aiDeadlineMs(): number {
  const parsed = aiDeadlineOverrideMs;
  return typeof parsed === "number" && Number.isFinite(parsed) && parsed > 0
    ? parsed
    : DEFAULT_AI_DEADLINE_MS;
}

/** Test-only deadline override; no environment/process API is exposed. */
export function setAiDeadlineForTests(ms: number | undefined): void {
  aiDeadlineOverrideMs = ms;
}

/** Test-only deadline override for the conditional destination pass. */
export function setPassTwoDeadlineForTests(ms: number | undefined): void {
  passTwoDeadlineOverrideMs = ms;
}

function passTwoDeadlineMs(): number {
  const parsed = passTwoDeadlineOverrideMs;
  return typeof parsed === "number" && Number.isFinite(parsed) && parsed > 0
    ? parsed
    : PASS_TWO_DEADLINE_MS;
}

function formatDeadlineMs(ms: number): string {
  return ms % 1000 === 0 ? `${ms / 1000}s` : `${ms}ms`;
}

export function decisionTimeoutMessage(deadlineMs = DEFAULT_AI_DEADLINE_MS): string {
  return `Decision timed out at ${formatDeadlineMs(deadlineMs)} (possible cold start) — click Sync now to retry`;
}

function generationDeadlineMs(settings: MapSettings): number {
  return settings.generationTimeoutSeconds * 1000;
}

interface DecisionTarget {
  messageId: string;
  swipeId: number;
  contentHash: string;
  key: string;
  content: string;
}

interface PreparedDecision {
  userId: string;
  chatId: string;
  target: DecisionTarget;
  message: ChatGetMessageDTO;
  messages: ChatGetMessageDTO[];
  settings: MapSettings;
  baseState: ChatRuntimeState;
  world: WorldDef;
  variants: Record<string, VariantDef>;
  activeSpeakerId: string | null;
  /** Sanitized last user + assistant narration for name/alias scoping. */
  recentText: string;
  mode: "auto" | "manual";
  force: boolean;
  dryRun: boolean;
  inflightKey: string;
  dedupeKey: string;
  /** Revision observed when Pass 1 started; Pass 2 keeps the same guard. */
  startRevision: number;
  /** Synced alias table for this turn (cards/lore/messages). */
  aliasTable?: AliasTable;
  /** Zero-based message index on the active chat spine. */
  turnIndex: number;
  /** Schedule snapshot for the turn (active place pins move with the speaker). */
  agendaItems: readonly AgendaItem[];
  storyClock: StoryClock | null;
}

interface DecisionPassEvaluation {
  model: string;
  usage: SyncReport["usage"];
  latencyMs: number;
  batchCount: number;
  /** Per-provider-call latency/token telemetry (Pass 1). */
  batches?: DecisionBatchTelemetry[];
  questions: number;
  answers: Record<string, DecisionAnswer>;
  plan: ReturnType<typeof buildDecisionQuestions>["plan"];
  /** Static-topology pruning before/after measurement for this pass. */
  payload?: DecisionPayloadStats;
}

interface ContainmentEvaluation {
  movedEntityIds: string[];
  /** False when eligibility or the turn guard skipped the model call. */
  attempted: boolean;
  skipped: Array<{ entityId: string; reason: string }>;
  model?: string;
  usage?: SyncReport["usage"];
  latencyMs: number;
  batchCount: number;
  batches?: DecisionBatchTelemetry[];
  questions: number;
  answers?: Record<string, DecisionAnswer>;
  plan?: ReturnType<typeof buildDecisionQuestions>["plan"];
  payload?: DecisionPayloadStats;
  failure?: { outcome: TurnOutcome; error: string };
}

interface DecisionPassGuard {
  chatId: string;
  messageId: string;
  swipeId: number;
  contentHash: string;
  startRevision: number;
  mode: "auto" | "manual";
}

interface DecisionEvaluation extends DecisionPassEvaluation {
  scores?: Record<string, number>;
  bestSimilarityByEntity?: Record<string, number>;
  containment?: ContainmentEvaluation;
  /** Provenance overrides produced by footer/scene-cut routing. */
  moveDispositions?: Record<string, import("../core/moveTrace.ts").MoveDisposition>;
  /** Exact destinations for scene-cuts. */
  forcedMoves?: Record<
    string,
    { locationId: string; slotId?: string; roomId?: string }
  >;
  /** Transient transit state to stamp on the cast. */
  inTransit?: Record<
    string,
    { toLocationId?: string; mode?: import("../core/schema.ts").TransitMode; label?: string }
  >;
  /** True when this turn's frame relocates via scene-cut / in-transit. */
  skipInteriorBackfill?: boolean;
}

interface PreparedDecisionOutcome {
  prepared?: PreparedDecision;
  notice?: Notice;
}

interface DecisionEvaluationOutcome {
  evaluation?: DecisionEvaluation;
  failure?: { outcome: TurnOutcome; error: string };
}

interface PendingAutoGeneration {
  pending?: PendingUnmapped;
  /** An already-mapped location an active character physically arrived at. */
  interiorLocationId?: string;
}

type BriefKind = "world" | "location" | "interior" | "variant";

interface BriefRequest {
  preset?: "rich" | "starter";
  locationId?: string;
  slotId?: string;
  sizeTier?: "quick" | "standard" | "landmark";
  placeType?: LocationPlaceType;
  scaleHint?: LocationScaleHint;
  resolvedProgram?: ResolvedProgram;
}

interface SynthesizedBrief {
  brief: string;
  sources: string[];
  fromChat: boolean;
}

interface GenerationRun {
  lockKey: string;
  chatId: string;
  action: string;
  targetId: string;
  startedAt: number;
  controller: AbortController;
  /** Resolves once the handler has released its lock and sent its response. */
  done: Promise<void>;
  resolveDone: () => void;
}

interface BackfillRun {
  token: string;
  cancelled: boolean;
  /** Guard against a stale worker resuming after a cancel/resume cycle. */
  userId: string;
  chatId: string;
  startedAt: number;
  /** Model-call budget consumed by this particular worker run. */
  calls: number;
}

interface PendingRework {
  id: string;
  userId: string;
  chatId: string;
  slotId: string;
  variantId: string;
  baseRevision: number;
  scope: InteriorReworkScope;
  prompt: string;
  report: InteriorReworkReportPayload;
  createdAt: number;
}

const REWORK_REPORT_TTL_MS = 30 * 60 * 1000;

async function withDeadline<T>(
  ms: number,
  task: (signal: AbortSignal) => Promise<T>,
  external?: AbortSignal,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  const onExternalAbort = (): void => controller.abort();
  if (external) {
    if (external.aborted) controller.abort();
    else external.addEventListener("abort", onExternalAbort, { once: true });
  }
  let rejectAborted: (reason: Error) => void = () => undefined;
  const aborted = new Promise<never>((_resolve, reject) => {
    rejectAborted = reject;
  });
  const onAbort = (): void => rejectAborted(new Error("Generation cancelled."));
  if (controller.signal.aborted) onAbort();
  else controller.signal.addEventListener("abort", onAbort, { once: true });
  // Some providers ignore the abort signal and keep the HTTP request open.
  // Race the task so cancelling releases the run (and its lock) immediately.
  const running = task(controller.signal);
  running.catch(() => undefined);
  try {
    return await Promise.race([running, aborted]);
  } finally {
    clearTimeout(timer);
    controller.signal.removeEventListener("abort", onAbort);
    external?.removeEventListener("abort", onExternalAbort);
  }
}

function accumulateUsage(
  target: NonNullable<SyncReport["usage"]>,
  source: SyncReport["usage"] | undefined,
): void {
  if (!source) return;
  for (const field of ["input_tokens", "output_tokens", "cost"] as const) {
    const value = source[field];
    if (typeof value === "number" && Number.isFinite(value)) {
      target[field] = (target[field] ?? 0) + value;
    }
  }
}

function mergeUsage(
  ...sources: Array<SyncReport["usage"] | undefined>
): SyncReport["usage"] {
  const merged: NonNullable<SyncReport["usage"]> = {};
  for (const source of sources) accumulateUsage(merged, source);
  return Object.keys(merged).length > 0 ? merged : undefined;
}

function filterDecisionPlan(
  plan: DecisionPlan,
  entityIds: ReadonlySet<string>,
): DecisionPlan {
  const meta: DecisionPlan["meta"] = {};
  const order: string[] = [];
  for (const key of plan.order) {
    const entry = plan.meta[key];
    if (entry?.entityId && entityIds.has(entry.entityId)) {
      meta[key] = entry;
      order.push(key);
    }
  }
  return { meta, order };
}

function unresolvedContainmentReason(
  outcomes: ApplyDecisionResult["questionOutcomes"],
  entityId: string,
): string | null {
  const parent = outcomes[`parent:${entityId}`];
  const relation = outcomes[`relation:${entityId}`];
  const failed = [parent, relation].filter(
    (outcome) => outcome?.outcome === "skipped" || outcome?.outcome === "invalid",
  );
  if (failed.length === 0) return null;
  const invalid = failed.find((outcome) => outcome?.outcome === "invalid");
  return invalid?.reason ?? "low-confidence containment answer";
}

const ROOM_ROLES = new Set<RoomRole>([
  "entry",
  "sleep",
  "kitchen",
  "bath",
  "living",
  "dining",
  "hall",
  "study",
  "storage",
  "other",
]);
const ROOM_SIZES = new Set<RoomSize>(["small", "medium", "large"]);
const RELATIVE_DIRECTIONS = new Set<RelativeDirection>([
  "north_of",
  "north_east_of",
  "east_of",
  "south_east_of",
  "south_of",
  "south_west_of",
  "west_of",
  "north_west_of",
  "above",
  "below",
]);
const RELATIONS = new Set<Relation>([
  "in",
  "on",
  "under",
  "behind",
  "beside",
  "leaning_on",
  "seated_at",
  "attached_to",
  "held_by",
]);

/**
 * Requests that may await a model (seconds) manage their own queue phases so
 * a slow provider never blocks manual edits, drags, or swipes.
 */
const OUT_OF_QUEUE_REQUESTS = new Set([
  "close_host_drawer",
  "sync_now",
  "switch_variant",
  "attach_world",
  "dismiss_unmapped",
  "restore_world",
  "generate_world",
  "generate_location",
  "generate_interior",
  "generate_variant",
  "regenerate_interior",
  "preview_interior_program",
  "preview_interior_rework",
  "apply_interior_rework",
  "delete_variant",
  "restore_variant",
  "reset_cursor",
  "confirm_containment",
  "cancel_generation",
  "populate_missing_interiors",
  "run_auto_generation_now",
  "lore_status",
  "draft_brief",
  "preview_lore_sources",
  "duplicate_variant",
  "copy_variant",
]);

function cacheKey(userId: string, chatId: string): string {
  return `${userId}\u0000${chatId}`;
}

function lumiScribePhaseOf(message: any): string | undefined {
  const meta =
    message?.metadata?.lumi_scribe ?? message?.extra?.spindle_metadata?.lumi_scribe;
  return typeof meta?.phase === "string" ? meta.phase : undefined;
}

function isNonFinalLumiScribeMessage(message: any): boolean {
  const phase = lumiScribePhaseOf(message);
  return phase !== undefined && phase !== "final";
}

function statesEqual(a: ChatRuntimeState, b: ChatRuntimeState): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function cleanText(value: unknown, label: string, maxLength = 100): string {
  if (typeof value !== "string") throw new Error(`${label} must be a string.`);
  const text = value.trim();
  if (!text) throw new Error(`${label} cannot be empty.`);
  if (text.length > maxLength) throw new Error(`${label} is too long (max ${maxLength}).`);
  return text;
}

function slug(value: string): string {
  const text = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 32);
  return text || "item";
}

function uniqueId(prefix: string, seed: string, existing: Set<string>): string {
  const base = `${prefix}_${slug(seed)}`;
  if (!existing.has(base)) return base;
  let index = 2;
  while (existing.has(`${base}_${index}`)) index += 1;
  return `${base}_${index}`;
}

function chatInfo(chat: ChatDTO): SnapshotChatInfo {
  const metadata = (chat.metadata ?? {}) as Record<string, unknown>;
  return {
    id: chat.id,
    name: chat.name || "Untitled chat",
    isGroup: metadata.group === true,
    characterId: chat.character_id ?? null,
  };
}

function variantFallback(worldId: string, slotId: string, variantId: string): VariantDef | null {
  if (worldId !== STARTER_WORLD_ID || slotId !== STARTER_SLOT_ID) return null;
  if (variantId === STARTER_STUDIO_ID) return createStudioVariant();
  if (variantId === STARTER_LOFT_ID) return createLoftVariant();
  return null;
}

/** Collapse chat prose into one short, displayable line. */
function plainSnippet(text: string, limit: number): string {
  const cleaned = String(text ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/^[\s*_>"\u201c]+/, "")
    .replace(/[\s*_>"\u201d]+$/, "")
    .replace(/\{\{[^}]*\}\}/g, " ")
    .replace(/\[[^\]]{0,40}\]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (cleaned.length <= limit) return cleaned;
  const cut = cleaned.slice(0, limit);
  const stop = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf(", "));
  return (stop > limit * 0.5 ? cut.slice(0, stop) : cut).trim();
}

/** Guess the setting genre so a drafted brief reads specific, not generic. */
function inferDraftGenre(text: string): string {
  const hay = text.toLowerCase();
  if (/idol|agency|stream|soundstage|concert|dome|fan/.test(hay)) return "entertainment";
  if (/kingdom|court|duke|throne|knight|castle|regin/.test(hay)) return "courtly";
  if (/academy|school|student|campus/.test(hay)) return "academy";
  if (/ship|orbital|colony|neon|cyber|mech/.test(hay)) return "sci-fi";
  if (/harbou?r|port|dock|river|market/.test(hay)) return "harbor";
  if (/forest|village|farm|wood|orchard/.test(hay)) return "rural";
  return "modern";
}

/** One compact "triggering turn" line for location briefs. */
function currentTurnHint(
  lastUser: { content?: string } | undefined,
  lastReply: { content?: string } | undefined,
): string {
  const user = plainSnippet(lastUser?.content ?? "", 160);
  const reply = plainSnippet(lastReply?.content ?? "", 160);
  if (!user && !reply) return "";
  return `Triggering turn:\n${[user ? `User: ${user}` : "", reply ? `Character: ${reply}` : ""]
    .filter(Boolean)
    .join("\n")}`;
}

function worldLocationForSlot(world: WorldDef, slotId: string): string | undefined {
  return world.locations.find((location) => location.slotId === slotId)?.id;
}

function interiorSlotFor(
  world: WorldDef,
  location: WorldDef["locations"][number],
): string {
  if (location.slotId) return location.slotId;
  const used = new Set(
    world.locations
      .map((candidate) => candidate.slotId)
      .filter((slotId): slotId is string => Boolean(slotId)),
  );
  const base = `slot_${location.id}`.slice(0, 60);
  let candidate = base;
  let suffix = 2;
  while (used.has(candidate)) {
    candidate = `${base.slice(0, 56)}_${suffix}`;
    suffix += 1;
  }
  return candidate;
}

/** Drop every reference to a removed slot from a runtime state snapshot. */
function clearSlotFromState(
  state: ChatRuntimeState,
  slotId: string,
): ChatRuntimeState {
  const activeVariants = { ...state.activeVariants };
  delete activeVariants[slotId];
  const entities: Record<string, EntityDef> = {};
  for (const [id, entity] of Object.entries(state.entities)) {
    if (entity.slotId !== slotId) {
      entities[id] = entity;
      continue;
    }
    const next: EntityDef = { ...entity };
    delete next.slotId;
    delete next.roomId;
    delete next.parentId;
    delete next.relation;
    entities[id] = next;
  }
  const roomFlags: ChatRuntimeState["roomFlags"] = {};
  for (const [key, flags] of Object.entries(state.roomFlags)) {
    if (!key.startsWith(`${slotId}:`)) roomFlags[key] = flags;
  }
  return { ...state, activeVariants, entities, roomFlags };
}

function withoutSlotId(
  location: WorldDef["locations"][number],
): WorldDef["locations"][number] {
  const { slotId: _slotId, ...rest } = location;
  return rest;
}

function entryRoomFor(variant: VariantDef): RoomDef | undefined {
  return (
    variant.rooms.find((room) => room.role === "entry") ??
    variant.rooms.find((room) => room.id === "entry") ??
    variant.rooms[0]
  );
}

function floorDisplayName(z: number): string {
  return z < 0 ? `Basement ${Math.abs(z)}` : `Floor ${z + 1}`;
}

function topTwo(probabilities: Record<string, number>): Array<{ id: string; probability: number }> {
  return Object.entries(probabilities)
    .filter((entry): entry is [string, number] => typeof entry[1] === "number" && Number.isFinite(entry[1]))
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 2)
    .map(([id, probability]) => ({ id, probability }));
}

function buildQuestionDiagnostics(
  evaluation: {
    plan: DecisionEvaluation["plan"];
    answers: DecisionEvaluation["answers"];
  },
  questionOutcomes: ApplyDecisionResult["questionOutcomes"],
): DecisionQuestionDiagnostic[] {
  return evaluation.plan.order.map((key) => {
    const meta = evaluation.plan.meta[key];
    const answer = evaluation.answers[key];
    let chosenOrProb: string | number = "";
    let top: Array<{ id: string; probability: number }> = [];
    let confidence: number | undefined;
    if (answer?.type === "choice") {
      chosenOrProb = answer.choice;
      top = topTwo(answer.probabilities ?? {});
      confidence = typeof answer.confidence === "number" ? answer.confidence : undefined;
    } else if (answer?.type === "noul") {
      chosenOrProb = answer.noul;
      top = topTwo({ true: answer.noul, false: 1 - answer.noul });
    }
    const outcome = questionOutcomes[key] ?? { outcome: "noop" as const, reason: "No change." };
    return {
      id: key,
      kind: meta?.kind === "choice" ? "choice" : "noul",
      chosenOrProb,
      top2: top,
      ...(confidence !== undefined ? { confidence } : {}),
      outcome: outcome.outcome,
      reason: outcome.reason,
    };
  });
}

export class SpindleMapService {
  private readonly queue = new KeyedQueue();
  private readonly cache = new Map<string, CachedChat>();
  /** Recently deleted worlds, kept briefly so Delete can be undone. */
  private readonly worldTrash = new Map<string, { backup: WorldBackup; at: number; name: string }>();
  /** Last GENERATION_STARTED character per chat; fills context.characterId gaps. */
  private readonly generationTargets = new Map<string, string>();
  private readonly settingsByUser = new Map<string, MapSettings>();
  private readonly inflightTurns = new Set<string>();
  private readonly autoGenerationAt = new Map<string, number>();
  /** Active Tier-3 runs keyed by (chat, action, target); blocks duplicate calls. */
  private readonly generationRuns = new Map<string, GenerationRun>();
  /** Active sequential backfill workers, keyed by (user, chat). */
  private readonly backfillRuns = new Map<string, BackfillRun>();
  /** Preliminary reports awaiting Apply, keyed by reportId (in-memory only). */
  private readonly pendingReworks = new Map<string, PendingRework>();
  /** In-memory only: the last three decision runs per chat (no storage bloat). */
  private readonly diagnostics = new Map<string, DecisionDiagnostic[]>();
  private readonly aliasLoreCache = new Map<
    string,
    { at: number; hints: LoreAliasHint[] }
  >();
  private lastUserId: string | null = null;

  setLastUser(userId: string | undefined): void {
    if (userId) this.lastUserId = userId;
  }

  recordGenerationTarget(
    userId: string | undefined,
    chatId: string,
    characterId: string,
  ): void {
    const owner = this.userIdOrLast(userId);
    if (!owner || !chatId || !characterId) return;
    this.generationTargets.set(this.key(owner, chatId), characterId);
  }

  private key(userId: string, chatId: string): string {
    return cacheKey(userId, chatId);
  }

  private async settingsFor(userId: string): Promise<MapSettings> {
    const cached = this.settingsByUser.get(userId);
    if (cached) return cached;
    let raw: unknown = null;
    try {
      raw = await readSettingsRaw(userId);
    } catch {
      raw = null;
    }
    const settings = normalizeSettings(raw);
    this.settingsByUser.set(userId, settings);
    return settings;
  }

  private recordDiagnostic(userId: string, chatId: string, diagnostic: DecisionDiagnostic): void {
    const key = this.key(userId, chatId);
    const list = this.diagnostics.get(key) ?? [];
    const next = [...list, diagnostic].slice(-3);
    this.diagnostics.set(key, next);
  }

  private diagnosticsFor(userId: string, chatId: string): DecisionDiagnostic[] {
    return this.diagnostics.get(this.key(userId, chatId)) ?? [];
  }

  private async saveSettings(userId: string, input: unknown): Promise<MapSettings> {
    const normalized = normalizeSettings(input);
    await writeSettingsRaw(userId, normalized);
    this.settingsByUser.set(userId, normalized);
    return normalized;
  }

  /**
   * A regenerated world usually repeats the same semantic id, so suffix it
   * deterministically instead of throwing away a valid generation.
   */
  private async uniqueWorldId(userId: string, world: WorldDef): Promise<WorldDef> {
    if (!(await readWorld(userId, world.id))) return world;
    const base = world.id.slice(0, 56);
    for (let suffix = 2; suffix <= 40; suffix += 1) {
      const candidate = `${base}_${suffix}`;
      if (!(await readWorld(userId, candidate))) return { ...world, id: candidate };
    }
    throw new Error(`No free world id near "${world.id}".`);
  }

  /**
   * Models often reuse the previous variant id when regenerating a slot.
   * Suffix the id instead of failing an otherwise valid generation.
   */
  private async uniqueVariantId(
    userId: string,
    worldId: string,
    slotId: string,
    desiredId: string,
  ): Promise<string> {
    if (!(await readVariant(userId, worldId, slotId, desiredId))) return desiredId;
    const base = desiredId.slice(0, 56);
    for (let suffix = 2; suffix <= 40; suffix += 1) {
      const candidate = `${base}_${suffix}`;
      if (!(await readVariant(userId, worldId, slotId, candidate))) return candidate;
    }
    throw new Error(`No free variant id near "${desiredId}".`);
  }

  private async loadVariants(
    userId: string,
    worldId: string,
    activeVariants: Record<string, string>,
  ): Promise<Record<string, VariantDef>> {
    const variants: Record<string, VariantDef> = {};
    for (const [slotId, variantId] of Object.entries(activeVariants)) {
      let variant = await readVariant(userId, worldId, slotId, variantId);
      if (!variant) variant = variantFallback(worldId, slotId, variantId);
      if (!variant) throw new Error(`Variant ${variantId} is missing for slot ${slotId}.`);
      // Repair offsets saved before the solver persisted its snap. Loading such
      // a variant otherwise reports the same MANUAL_OVERLAP on every render.
      const healed = healManualOverlaps(variant);
      if (healed.changed) {
        variant = {
          ...healed.variant,
          revision: (variant.revision ?? 0) + 1,
          updatedAt: Date.now(),
        };
        try {
          await writeVariant(userId, worldId, variant);
        } catch {
          // Keep the healed in-memory copy even if the background write fails.
        }
      }
      variants[slotId] = variant;
    }
    return variants;
  }

  private async loadContextInternal(
    userId: string,
    chatId: string,
    viewMode: SnapshotViewMode,
    hostChatId: string | null,
    createIfMissing: boolean,
  ): Promise<CachedChat | null> {
    const isDemo = viewMode === "demo";
    await ensureStarterWorld(userId);
    let doc = await readChat(userId, chatId);
    let spine: Awaited<ReturnType<typeof readChatSpine>> | null = null;
    let actualChat: ChatDTO | null = null;

    if (!isDemo) {
      try {
        actualChat = await host().chats.get(chatId, userId);
      } catch {
        actualChat = null;
      }
      if (!actualChat && !doc && !createIfMissing) return null;
      try {
        spine = await readChatSpine(chatId);
      } catch {
        spine = null;
      }
    }

    if (!doc) {
      if (!createIfMissing) return null;
      if (isDemo) {
        doc = createChatDocument(DEMO_CHAT_ID, createDemoChatState(DEMO_CHAT_ID));
      } else {
        const baseline = await buildActualChatBaseline(chatId, userId);
        actualChat = baseline.chat;
        doc = createChatDocument(chatId, baseline.state);
      }
      await writeChat(userId, doc);
    }

    if (!isDemo && !actualChat) {
      try {
        actualChat = await host().chats.get(chatId, userId);
      } catch {
        actualChat = null;
      }
      if (!actualChat) {
        if (createIfMissing) throw new Error(`Chat ${chatId} was not found.`);
        return null;
      }
    }

    // A worker that vanished with an extension reload cannot keep making
    // calls. Leave the persisted queue resumable instead of showing a stuck
    // "running" state or abandoning an item marked running.
    if (
      !isDemo &&
      doc.backfillQueue?.status === "running" &&
      !this.backfillRuns.has(this.key(userId, chatId))
    ) {
      doc = {
        ...doc,
        backfillQueue: {
          ...doc.backfillQueue,
          status: "paused",
          currentLocationId: undefined,
          updatedAt: Date.now(),
          items: doc.backfillQueue.items.map((item) =>
            item.status === "running"
              ? { ...item, status: "queued", error: "Interrupted; resume to continue." }
              : item,
          ),
        },
      };
      await writeChat(userId, doc);
    }

    const activeKeys = isDemo
      ? new Set<string>([DEMO_CHAT_ID])
      : (spine?.activeKeys ?? new Set<string>());
    const tipKey = isDemo ? DEMO_CHAT_ID : (spine?.tipKey ?? EMPTY_CHAT_KEY);
    const currentTurnIndex =
      spine && spine.messages.length > 0 ? spine.messages.length - 1 : undefined;
    let world: WorldDef | null = null;
    if (doc.worldId) {
      world = await readWorld(userId, doc.worldId);
      if (!world && doc.worldId === STARTER_WORLD_ID) world = createStarterWorld();
      if (!world) throw new Error(`World ${doc.worldId} was not found.`);
    }
    let silentBaselineChanged = false;
    // Branching history: when an earlier message was edited, swiped or
    // deleted, snap the map back to the latest valid checkpoint before the
    // divergence instead of letting old decision entries drift monotonically.
    if (!isDemo && spine) {
      const turns = spine.messages.map((message, index) => ({
        key: `${message.id}:${message.swipe_id}`,
        messageId: message.id,
        swipeId: message.swipe_id,
        turnIndex: index,
        messageHash: contentHash(message.content ?? ""),
      }));
      const rewind = planCheckpointRewind(doc, turns);
      if (rewind.rewound) {
        doc = { ...rewind.doc, revision: rewind.doc.revision + 1 };
        await writeChat(userId, doc);
        silentBaselineChanged = true;
      }
    }
    let storyDataClock: StoryClock | null = null;
    if (!isDemo && spine) {
      const footer = latestStoryDataFooter(spine.messages);
      if (footer) {
        storyDataClock = storyClockFromFooter(footer);
      }
    }
    let state = materializeChat(doc, activeKeys);
    let variants: Record<string, VariantDef> = {};
    if (world && doc.worldId) {
      const worldId = doc.worldId;
      // Generated locations created before slot activation were saved with a
      // variant but no activeVariant entry, leaving a valid interior
      // unreachable. Repair that mapping in-memory and persist it into the
      // baseline so old maps become enterable without regenerating content.
      const activatedSlots: Record<string, string> = {};
      for (const location of world.locations) {
        if (!location.slotId || state.activeVariants[location.slotId]) continue;
        try {
          const summaries = await listVariantSummaries(userId, worldId, location.slotId);
          if (summaries.length === 0) continue;
          // Never resurrect a variant that was intentionally archived/deleted
          // (e.g. the last variant removed from a slot leaves an archive file
          // behind). Only old generated slots with no archive history are
          // repaired into reachability.
          const archived = await listArchivedVariants(userId, worldId, location.slotId).catch(
            () => [],
          );
          const archivedIds = new Set(archived.map((record) => record.variant.id));
          const activatable = summaries.filter((summary) => !archivedIds.has(summary.id));
          if (activatable.length === 0) continue;
          activatedSlots[location.slotId] = activatable[0]!.id;
        } catch {
          // A malformed/missing slot should not make the whole map unreadable.
        }
      }
      if (Object.keys(activatedSlots).length > 0) {
        state = {
          ...state,
          activeVariants: { ...state.activeVariants, ...activatedSlots },
        };
        if (!isDemo) {
          await this.rollingBackup(
            userId,
            "migration",
            { chatId, worldId, doc, activatedSlots },
            "before slot activation repair",
          );
          doc = {
            ...doc,
            baseline: {
              ...doc.baseline,
              activeVariants: {
                ...doc.baseline.activeVariants,
                ...activatedSlots,
              },
            },
          };
          await writeChat(userId, doc);
          silentBaselineChanged = true;
        }
      }
      variants = await this.loadVariants(userId, worldId, state.activeVariants);
    }
    if (!isDemo && world && spine) {
      // A map can be attached before the first user message, or a continued
      // chat can introduce a new persona. Keep the participant list in sync
      // with the latest user message without touching map positions or
      // incrementing the mutation revision (this is a background repair).
      const latestUser = [...spine.messages].reverse().find((message) => message.is_user);
      if (latestUser) {
        const explicitPersonaId =
          typeof latestUser.extra?.persona_id === "string" && latestUser.extra.persona_id
            ? latestUser.extra.persona_id
            : null;
        const existingPersonas = Object.values(state.entities).filter(
          (entity) => entity.kind === "persona",
        );
        // Older/user-authored messages sometimes omit persona_id. Reuse the
        // established persona rather than creating a duplicate persona:user.
        // In a multi-persona group with no id, do not guess who just spoke.
        if (explicitPersonaId || existingPersonas.length <= 1) {
          const personaId =
            explicitPersonaId ??
            existingPersonas[0]?.personaId ??
            existingPersonas[0]?.id.replace(/^persona:/, "") ??
            "user";
          const personaEntityId = `persona:${personaId}`;
          const personaName = latestUser.name || "You";
          const existing = state.entities[personaEntityId];
          const anchor =
            Object.values(state.entities).find(
              (entity) => entity.kind === "character" && entity.slotId && entity.roomId,
            ) ??
            Object.values(state.entities).find((entity) => entity.slotId && entity.roomId);
          if (!existing && anchor) {
            const persona: EntityDef = {
              id: personaEntityId,
              name: personaName,
              kind: "persona",
              tier: "main_ensemble",
              personaId,
              locationId: anchor.locationId,
              slotId: anchor.slotId,
              roomId: anchor.roomId,
            };
            doc = {
              ...doc,
              baseline: {
                ...doc.baseline,
                entities: { ...doc.baseline.entities, [personaEntityId]: persona },
              },
            };
            state = { ...state, entities: { ...state.entities, [personaEntityId]: persona } };
            await writeChat(userId, doc);
            silentBaselineChanged = true;
          } else if (existing && existing.name !== personaName) {
            const renamed: EntityDef = { ...existing, name: personaName };
            doc = {
              ...doc,
              baseline: {
                ...doc.baseline,
                entities: { ...doc.baseline.entities, [personaEntityId]: renamed },
              },
            };
            state = { ...state, entities: { ...state.entities, [personaEntityId]: renamed } };
            await writeChat(userId, doc);
            silentBaselineChanged = true;
          }
        }
      }
    }
    const settings = await this.settingsFor(userId);

    if (isDemo) {
      hostChatId = hostChatId ?? this.cache.get(this.key(userId, chatId))?.hostChatId ?? null;
    } else {
      hostChatId = chatId;
    }

    let fallbackCharacterId: string | null = null;
    if (isDemo) {
      fallbackCharacterId =
        Object.values(state.entities).find(
          (entity) => entity.kind === "character" && entity.characterId,
        )?.characterId ?? null;
    } else {
      const lastAssistant = spine
        ? [...spine.messages]
            .reverse()
            .find(
              (message) =>
                !message.is_user &&
                typeof message.extra?.character_id === "string" &&
                message.extra.character_id,
            )
        : undefined;
      fallbackCharacterId =
        (typeof lastAssistant?.extra?.character_id === "string"
          ? lastAssistant.extra.character_id
          : null) ??
        actualChat?.character_id ??
        null;
    }

    const processedTurnKeys = new Set(
      Object.values(doc.processedTurns ?? {}).map(
        (turn) => `${turn.messageId}:${turn.swipeId}`,
      ),
    );
    const newUnroutedTurns = isDemo
      ? 0
      : (spine?.messages ?? []).filter(
          (message) =>
            !message.is_user &&
            Boolean(message.content?.trim()) &&
            !processedTurnKeys.has(`${message.id}:${message.swipe_id}`),
        ).length;
    const cached: CachedChat = {
      doc,
      state,
      world,
      variants,
      activeKeys,
      tipKey,
      currentTurnIndex,
      viewMode,
      hostChatId,
      actualChat: isDemo ? null : actualChat ? chatInfo(actualChat) : null,
      hostChat: isDemo ? null : actualChat,
      settings,
      fallbackCharacterId,
      silentBaselineChanged,
      storyDataClock,
      newUnroutedTurns,
    };
    this.cache.set(this.key(userId, chatId), cached);
    this.publishWorldLocations();
    return cached;
  }

  private async loadForHostChat(
    userId: string,
    hostChatIdInput: string | null | undefined,
    demoRequested: boolean,
  ): Promise<CachedChat> {
    let hostChatId: string | null;
    if (hostChatIdInput === undefined) {
      try {
        hostChatId = (await host().chats.getActive(userId))?.id ?? null;
      } catch {
        hostChatId = null;
      }
    } else {
      hostChatId = hostChatIdInput;
    }
    const useDemo = demoRequested || !hostChatId;
    if (useDemo) {
      const loaded = await this.loadContextInternal(
        userId,
        DEMO_CHAT_ID,
        "demo",
        hostChatId,
        true,
      );
      if (!loaded) throw new Error("Demo state could not be loaded.");
      return loaded;
    }
    if (!hostChatId) throw new Error("No active chat was found.");
    const loaded = await this.loadContextInternal(
      userId,
      hostChatId,
      "chat",
      hostChatId,
      true,
    );
    if (!loaded) throw new Error("Chat state could not be loaded.");
    return loaded;
  }

  private async loadForMutation(userId: string, chatId: string): Promise<CachedChat> {
    const isDemo = chatId === DEMO_CHAT_ID;
    const loaded = await this.loadContextInternal(
      userId,
      chatId,
      isDemo ? "demo" : "chat",
      isDemo ? null : chatId,
      true,
    );
    if (!loaded) throw new Error(`Chat ${chatId} could not be loaded.`);
    return loaded;
  }

  private async buildSnapshot(userId: string, cached: CachedChat): Promise<Snapshot> {
    const entries = activeEntries(cached.doc, cached.activeKeys);
    const last = entries.length > 0 ? entries[entries.length - 1]! : null;
    const lastRemapEntryId = last?.source === "remap" ? last.id : null;
    const stale = entries.filter((entry) => entry.stale).length;
    const slotIds = new Set<string>(Object.keys(cached.state.activeVariants));
    if (cached.world) {
      for (const location of cached.world.locations) {
        if (location.slotId) slotIds.add(location.slotId);
      }
    }
    const variantChoices: Record<string, VariantChoice[]> = {};
    for (const slotId of slotIds) {
      if (!cached.world) break;
      try {
        variantChoices[slotId] = await listVariantSummaries(
          userId,
          cached.world.id,
          slotId,
        );
      } catch {
        variantChoices[slotId] = [];
      }
      const current = cached.variants[slotId];
      if (current && !variantChoices[slotId]!.some((choice) => choice.id === current.id)) {
        variantChoices[slotId] = [
          ...(variantChoices[slotId] ?? []),
          { id: current.id, name: current.name },
        ];
      }
    }
    const capWarnings = cached.world
      ? [
          ...validateWorldCaps(cached.world),
          ...Object.values(cached.variants).flatMap((variant) => validateVariantCaps(variant)),
        ]
      : [];
    const settings = cached.settings;
    const decisionAvailable = decisionAdapterStatus().available;
    const embeddingAvailable = embeddingAdapterStatus().available;
    const generatorAvailable = generatorAdapterStatus().available;
    let generationConnections: ConnectionProfileDTO[] = [];
    let decisionConnections: DecisionConnectionProfileDTO[] = [];
    let embeddingConnections: EmbeddingConnectionDTO[] = [];
    try {
      generationConnections = await host().connections.list(userId);
    } catch {
      generationConnections = [];
    }
    if (decisionAvailable) {
      try {
        decisionConnections = await listDecisionConnections(userId);
      } catch {
        decisionConnections = [];
      }
    }
    if (embeddingAvailable) {
      try {
        embeddingConnections = await listEmbeddingConnections(userId);
      } catch {
        embeddingConnections = [];
      }
    }
    const decisionResolution = await resolveDecisionConnection(
      userId,
      settings,
      decisionConnections,
    );
    const embeddingResolution = await resolveEmbeddingConnection(
      userId,
      settings,
      embeddingConnections,
    );
    const generationResolution = generatorAvailable
      ? await resolveGenerationConnection(userId, settings, generationConnections)
      : { ok: false as const, code: "API_UNAVAILABLE" as const, message: "Generation is unavailable." };
    const pendingMentions = cached.doc.pendingUnmapped ?? [];
    const lastAuto =
      cached.doc.lastAutoGenerationAt ?? this.autoGenerationAt.get(cached.doc.chatId);
    const autoGeneration: AutoGenerationQueueStatus = {
      queued: pendingMentions.length,
      nextEligibleAt:
        lastAuto !== undefined ? lastAuto + AUTO_GENERATION_COOLDOWN_MS : null,
      pendingIds: pendingMentions.map((mention) => mention.id),
    };
    const activeGenerations = [...this.generationRuns.values()]
      .filter((run) => run.chatId === cached.doc.chatId)
      .map((run) => ({
        action: run.action,
        targetId: run.targetId,
        startedAt: run.startedAt,
      }));
    let worlds: Snapshot["worlds"] = [];
    try {
      worlds = await listWorldSummaries(userId);
    } catch {
      worlds = cached.world
        ? [{ id: cached.world.id, name: cached.world.name, subtitle: cached.world.subtitle, origin: cached.world.origin }]
        : [];
    }
    return {
      chatId: cached.doc.chatId,
      hostChatId: cached.hostChatId,
      viewMode: cached.viewMode,
      bound: Boolean(cached.world && cached.doc.worldId),
      worldId: cached.doc.worldId,
      revision: cached.doc.revision,
      world: cached.world,
      state: cached.state,
      variants: cached.variants,
      variantChoices,
      journal: {
        entries: entries.length,
        stale,
        canUndoSwap: lastRemapEntryId !== null,
        lastRemapEntryId,
      },
      ai: {
        decisions: decisionAvailable,
        embeddings: embeddingAvailable,
        generation: generatorAvailable,
        phase: 3,
        decisionConfigured: decisionResolution.ok,
        embeddingConfigured: embeddingResolution.ok,
        generationResolution: generationResolution.ok
          ? null
          : generationResolution.code,
        generationResolvedId: generationResolution.ok
          ? generationResolution.connection.id
          : null,
      },
      capWarnings,
      actualChat: cached.actualChat,
      settings,
      connections: {
        generation: generationConnections.map((connection) => ({
          id: connection.id,
          name: connection.name,
          model: connection.model,
          provider: connection.provider,
          isDefault: connection.is_default,
        })),
        decisions: decisionConnections.map((connection) => ({
          id: connection.id,
          name: connection.name,
          model: connection.model,
          provider: connection.provider,
          isDefault: connection.is_default,
        })),
        embeddings: embeddingConnections.map((connection) => ({
          id: connection.id,
          name: connection.name,
          model: connection.model,
          provider: connection.provider,
          isDefault: connection.is_primary,
        })),
      },
      worlds,
      unmapped: cached.doc.pendingUnmapped ?? [],
      containmentSuggestions: cached.doc.containmentSuggestions ?? [],
      lastSync: cached.doc.lastSync ?? null,
      diagnostics: this.diagnosticsFor(userId, cached.doc.chatId),
      generation: {
        active: activeGenerations,
        last: cached.doc.lastGeneration ?? null,
      },
      backfill: cached.doc.backfillQueue ?? null,
      autoGeneration,
      health: computeMapHealth({
        world: cached.world,
        variants: cached.variants,
      }),
      freshness: {
        editedUpdates: stale,
        newUnroutedTurns: cached.newUnroutedTurns ?? 0,
      },
      ...(cached.doc.checkpointCount !== undefined
        ? { checkpointCount: cached.doc.checkpointCount }
        : {}),
      ...(cached.doc.lastRewoundToTurn !== undefined
        ? { lastRewoundToTurn: cached.doc.lastRewoundToTurn }
        : {}),
      storyClock: cached.doc.storyClock ?? null,
      storyDataClock: cached.storyDataClock ?? null,
      agendaItems: cached.doc.agendaItems ?? [],
      generatedAt: new Date().toISOString(),
    };
  }

  private send(userId: string, payload: BackendResponse, frontendSessionId?: string): void {
    try {
      host().sendToFrontend(
        payload,
        userId,
        frontendSessionId ? { frontendSessionId } : undefined,
      );
    } catch (error) {
      console.warn("[spindle_map] sendToFrontend failed", error);
    }
  }

  private broadcastRevision(userId: string, chatId: string, revision: number): void {
    try {
      host().sendToFrontend({ type: "state_updated", chatId, revision }, userId);
    } catch (error) {
      console.warn("[spindle_map] state_updated broadcast failed", error);
    }
    this.publishWorldLocations();
  }

  /**
   * Publish compact location tables for sibling extensions (Lumi Scribe
   * Schedule) so agenda labels resolve to mapped location ids without either
   * extension depending on the other's storage.
   */
  private publishWorldLocations(): void {
    try {
      const chats: Record<string, unknown> = {};
      const worlds: Record<string, unknown> = {};
      for (const [key, cached] of this.cache) {
        const world = cached.world;
        if (!world) continue;
        const separator = key.lastIndexOf("\u0000");
        const userId = separator >= 0 ? key.slice(0, separator) : "";
        const chatId = separator >= 0 ? key.slice(separator + 1) : key;
        const locations = (world.locations ?? []).map((location) => ({
          id: location.id,
          name: location.name,
          ...(Array.isArray((location as any).aliases) && (location as any).aliases.length
            ? { aliases: (location as any).aliases }
            : {}),
        }));
        chats[chatId] = { userId, worldId: world.id, locations };
        worlds[world.id] = { locations };
      }
      (host() as any).rpcPool?.sync?.("world_locations", { chats, worlds }, { requires: [] });
    } catch (error) {
      console.warn("[spindle_map] world location publish failed", error);
    }
  }

  private async sendState(
    userId: string,
    requestId: string | undefined,
    frontendSessionId: string | undefined,
    cached: CachedChat,
    notice?: Notice & { restore?: { trashId: string; label: string } },
    generation?: GenerationTrace,
  ): Promise<void> {
    const snapshot = await this.buildSnapshot(userId, cached);
    const restore = notice?.restore;
    const plainNotice = notice ? { message: notice.message, level: notice.level } : undefined;
    this.send(
      userId,
      {
        type: "state_snapshot",
        requestId,
        requestChatId: cached.doc.chatId,
        snapshot,
        ...(plainNotice ? { notice: plainNotice } : {}),
        ...(restore ? { restore } : {}),
        ...(generation ? { generation } : {}),
      },
      frontendSessionId,
    );
  }

  private sendError(
    userId: string,
    requestId: string | undefined,
    frontendSessionId: string | undefined,
    error: string,
    message: string,
    latestSnapshot?: Snapshot,
  ): void {
    this.send(
      userId,
      {
        type: "mutation_error",
        requestId,
        ...(latestSnapshot ? { requestChatId: latestSnapshot.chatId } : {}),
        error,
        message,
        latestSnapshot,
      },
      frontendSessionId,
    );
  }

  private async rejectStale(
    userId: string,
    requestId: string | undefined,
    frontendSessionId: string | undefined,
    cached: CachedChat,
  ): Promise<void> {
    const snapshot = await this.buildSnapshot(userId, cached);
    this.sendError(
      userId,
      requestId,
      frontendSessionId,
      "STALE_REVISION",
      "Map state changed in another session. The latest snapshot is attached.",
      snapshot,
    );
  }

  async handleRequest(
    userId: string | undefined,
    raw: unknown,
    frontendSessionId?: string,
  ): Promise<void> {
    if (!userId) return;
    this.setLastUser(userId);
    if (!isFrontendRequest(raw)) {
      this.sendError(userId, undefined, frontendSessionId, "BAD_REQUEST", "Unknown request shape.");
      return;
    }
    const request = raw;
    try {
      if (OUT_OF_QUEUE_REQUESTS.has(request.type)) {
        await this.routeRequest(userId, request, frontendSessionId);
      } else {
        await this.queue.run(userId, async () => {
          await this.routeRequest(userId, request, frontendSessionId);
        });
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.sendError(
        userId,
        request.requestId,
        frontendSessionId,
        "INTERNAL_ERROR",
        message,
      );
    }
  }

  private async routeRequest(
    userId: string,
    request: FrontendRequest,
    frontendSessionId?: string,
  ): Promise<void> {
    // Optional optimistic concurrency guard shared by every mutating RPC.
    // Requests that already send baseRevision keep their legacy STALE_* codes.
    const expectedRevision = request.expectedRevision;
    const guardedChatId =
      typeof expectedRevision === "number" &&
      typeof (request as { chatId?: unknown }).chatId === "string" &&
      !["get_state", "close_host_drawer", "lore_status", "preview_lore_sources", "draft_brief", "list_archived_variants"].includes(
        request.type,
      )
        ? (request as { chatId: string }).chatId
        : null;
    if (
      guardedChatId &&
      typeof expectedRevision === "number" &&
      Number.isFinite(expectedRevision)
    ) {
      const cached = await this.loadForMutation(userId, guardedChatId);
      if (cached.doc.revision !== expectedRevision) {
        const snapshot = await this.buildSnapshot(userId, cached);
        this.sendError(
          userId,
          request.requestId,
          frontendSessionId,
          "REVISION_CONFLICT",
          "Map state changed in another tab. The latest snapshot is attached.",
          snapshot,
        );
        return;
      }
    }
    switch (request.type) {
      case "close_host_drawer":
        await this.handleCloseHostDrawer(userId);
        return;
      case "get_state":
        await this.handleGetState(userId, request, frontendSessionId);
        return;
      case "switch_variant":
        await this.handleSwitchVariant(userId, request, frontendSessionId);
        return;
      case "undo_swap":
        await this.handleUndoSwap(userId, request, frontendSessionId);
        return;
      case "move_entity":
        await this.handleMoveEntity(userId, request, frontendSessionId);
        return;
      case "add_room":
        await this.handleAddRoom(userId, request, frontendSessionId);
        return;
      case "add_anchor":
        await this.handleAddAnchor(userId, request, frontendSessionId);
        return;
      case "link_door":
        await this.handleLinkDoor(userId, request, frontendSessionId);
        return;
      case "rename":
        await this.handleRename(userId, request, frontendSessionId);
        return;
      case "delete":
        await this.handleDelete(userId, request, frontendSessionId);
        return;
      case "set_tier":
        await this.handleSetTier(userId, request, frontendSessionId);
        return;
      case "sync_now":
        await this.handleSyncNow(userId, request, frontendSessionId);
        return;
      case "update_settings":
        await this.handleUpdateSettings(userId, request, frontendSessionId);
        return;
      case "attach_world":
        await this.handleAttachWorld(userId, request, frontendSessionId);
        return;
      case "delete_world":
        await this.handleDeleteWorld(userId, request, frontendSessionId);
        return;
      case "restore_world":
        await this.handleRestoreWorld(userId, request, frontendSessionId);
        return;
      case "generate_world":
        await this.handleGenerateWorld(userId, request, frontendSessionId);
        return;
      case "generate_location":
        await this.handleGenerateLocation(userId, request, frontendSessionId);
        return;
      case "generate_interior":
        await this.handleGenerateInterior(userId, request, frontendSessionId);
        return;
      case "generate_variant":
        await this.handleGenerateVariant(userId, request, frontendSessionId);
        return;
      case "regenerate_interior":
        await this.handleRegenerateInterior(userId, request, frontendSessionId);
        return;
      case "preview_interior_rework":
        await this.handlePreviewInteriorRework(userId, request, frontendSessionId);
        return;
      case "apply_interior_rework":
        await this.handleApplyInteriorRework(userId, request, frontendSessionId);
        return;
      case "delete_variant":
        await this.handleDeleteVariant(userId, request, frontendSessionId);
        return;
      case "restore_variant":
        await this.handleRestoreVariant(userId, request, frontendSessionId);
        return;
      case "list_archived_variants":
        await this.handleListArchivedVariants(userId, request, frontendSessionId);
        return;
      case "cancel_generation":
        await this.handleCancelGeneration(userId, request, frontendSessionId);
        return;
      case "reset_cursor":
        await this.handleResetCursor(userId, request, frontendSessionId);
        return;
      case "populate_missing_interiors":
        await this.handlePopulateMissingInteriors(userId, request, frontendSessionId);
        return;
      case "run_auto_generation_now":
        await this.handleRunAutoGenerationNow(userId, request, frontendSessionId);
        return;
      case "confirm_containment":
        await this.handleConfirmContainment(userId, request, frontendSessionId);
        return;
      case "lore_status":
        await this.handleLoreStatus(userId, request, frontendSessionId);
        return;
      case "preview_interior_program":
        await this.handlePreviewInteriorProgram(userId, request, frontendSessionId);
        return;
      case "draft_brief":
        await this.handleDraftBrief(userId, request, frontendSessionId);
        return;
      case "preview_lore_sources":
        await this.handlePreviewLoreSources(userId, request, frontendSessionId);
        return;
      case "set_lore_book_selection":
        await this.handleSetLoreBookSelection(userId, request, frontendSessionId);
        return;
      case "dismiss_unmapped":
        await this.handleDismissUnmapped(userId, request, frontendSessionId);
        return;
      case "toggle_room_flag":
        await this.handleToggleRoomFlag(userId, request, frontendSessionId);
        return;
      case "duplicate_variant":
        await this.handleDuplicateVariant(userId, request, frontendSessionId);
        return;
      case "copy_variant":
        await this.handleCopyVariant(userId, request, frontendSessionId);
        return;
      case "remove_link":
        await this.handleRemoveLink(userId, request, frontendSessionId);
        return;
      case "update_room_offset":
        await this.handleUpdateRoomOffset(userId, request, frontendSessionId);
        return;
      case "set_door_state":
        await this.handleSetDoorState(userId, request, frontendSessionId);
        return;
      case "set_anchor_contents":
        await this.handleSetAnchorContents(userId, request, frontendSessionId);
        return;
      default:
        this.sendError(
          userId,
          (request as { requestId?: string }).requestId,
          frontendSessionId,
          "BAD_REQUEST",
          "Unknown request type.",
        );
    }
  }

  private async handleCloseHostDrawer(userId: string): Promise<void> {
    try {
      await host().ui?.closeDrawer?.({ userId });
    } catch (error) {
      console.warn("[spindle_map] host drawer close failed", error);
    }
  }

  private async handleGetState(
    userId: string,
    request: Extract<FrontendRequest, { type: "get_state" }>,
    frontendSessionId?: string,
  ): Promise<void> {
    try {
      const cached = await this.loadForHostChat(
        userId,
        request.hostChatId,
        request.demo === true,
      );
      if (cached.viewMode === "chat" && cached.world) {
        await this.resyncGroupMembership(userId, cached);
      }
      await this.sendState(userId, request.requestId, frontendSessionId, cached);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      // A deleted/host-missing chat should still allow the offline demo.
      try {
        const demo = await this.loadForHostChat(userId, request.hostChatId ?? null, true);
        await this.sendState(userId, request.requestId, frontendSessionId, demo, {
          message: `Chat unavailable; showing the offline demo. (${message})`,
          level: "warn",
        });
      } catch (demoError) {
        const demoMessage = demoError instanceof Error ? demoError.message : String(demoError);
        this.sendError(
          userId,
          request.requestId,
          frontendSessionId,
          "LOAD_FAILED",
          `${message} (${demoMessage})`,
        );
      }
    }
  }

  private async loadMutationBase(
    userId: string,
    request: Extract<FrontendRequest, { type: "switch_variant" }>,
    frontendSessionId: string | undefined,
  ): Promise<CachedChat | null> {
    const cached = await this.loadForMutation(userId, request.chatId);
    if (cached.doc.revision !== request.baseRevision) {
      await this.rejectStale(userId, request.requestId, frontendSessionId, cached);
      return null;
    }
    return cached;
  }

  private commitChatChange(
    cached: CachedChat,
    nextState: ChatRuntimeState,
    input: {
      key?: string;
      source: "manual" | "remap";
      label?: string;
      before?: ChatRuntimeState;
    },
    notice?: Notice,
  ): void {
    const before = input.before ?? cached.state;
    const after = nextState;
    if (statesEqual(before, after)) return;
    const appended = appendEntry(cached.doc, {
      key: input.key ?? cached.tipKey,
      source: input.source,
      before,
      after,
      label: input.label,
    });
    cached.doc = { ...appended.doc, revision: appended.doc.revision + 1 };
    cached.state = after;
    void notice;
  }

  private async persistChatAndBroadcast(userId: string, cached: CachedChat): Promise<void> {
    await writeChat(userId, cached.doc);
    this.broadcastRevision(userId, cached.doc.chatId, cached.doc.revision);
  }

  private async persistVariantAndBroadcast(
    userId: string,
    cached: CachedChat,
    slotId: string,
    variant: VariantDef,
  ): Promise<void> {
    if (!cached.world) throw new Error("This chat has no world attached.");
    const touched: VariantDef = {
      ...variant,
      revision: (variant.revision ?? 0) + 1,
      updatedAt: Date.now(),
    };
    await writeVariant(userId, cached.world.id, touched);
    cached.variants[slotId] = touched;
    cached.doc = { ...cached.doc, revision: cached.doc.revision + 1 };
    await this.persistChatAndBroadcast(userId, cached);
  }

  private async handleSwitchVariant(
    userId: string,
    request: Extract<FrontendRequest, { type: "switch_variant" }>,
    frontendSessionId?: string,
  ): Promise<void> {
    // Phase 1: a brief ordered read captures the swap identity. Provider work
    // happens after this queue turn so manual edits remain responsive.
    const first = await this.queue.run(userId, async () => {
      const cached = await this.loadMutationBase(
        userId,
        request,
        frontendSessionId,
      );
      if (!cached) return null;
      const oldVariant = cached.variants[request.slotId];
      if (!oldVariant || !cached.world) {
        this.sendError(
          userId,
          request.requestId,
          frontendSessionId,
          "SLOT_NOT_FOUND",
          `Slot ${request.slotId} is not active in this chat.`,
        );
        return null;
      }
      const activeVariantId = cached.state.activeVariants[request.slotId];
      if (activeVariantId === request.variantId) {
        await this.sendState(userId, request.requestId, frontendSessionId, cached);
        return null;
      }
      if (request.fromVariantId && request.fromVariantId !== activeVariantId) {
        await this.sendStaleSwap(userId, request.requestId, frontendSessionId, cached);
        return null;
      }
      let newVariant = await readVariant(
        userId,
        cached.world.id,
        request.slotId,
        request.variantId,
      );
      if (!newVariant) {
        newVariant = variantFallback(cached.world.id, request.slotId, request.variantId);
      }
      if (!newVariant) {
        this.sendError(
          userId,
          request.requestId,
          frontendSessionId,
          "VARIANT_NOT_FOUND",
          `Variant ${request.variantId} was not found.`,
        );
        return null;
      }
      return {
        cached,
        oldVariant,
        newVariant,
        worldId: cached.world.id,
        activeVariantId,
        settings: cached.settings,
      };
    });
    if (!first) return;

    // Phase 2: embeddings (and any provider work) are completely outside the
    // mutation queue. A missing/disabled provider is an immediate lexical pass.
    const embeddingSimilarity = await this.embeddingSimilarityForVariants(
      userId,
      first.settings,
      first.worldId,
      first.oldVariant,
      first.newVariant,
    );

    // Phase 3: re-enter the queue and remap from the *current* state, so any
    // manual drag during the await is preserved. A concurrent variant change
    // returns STALE_SWAP with no mutation.
    try {
      await this.queue.run(userId, async () => {
        const cached = await this.loadForMutation(userId, request.chatId);
        if (!cached.world || cached.world.id !== first.worldId) {
          await this.sendStaleSwap(userId, request.requestId, frontendSessionId, cached);
          return;
        }
        const currentActive = cached.state.activeVariants[request.slotId];
        if (currentActive !== first.activeVariantId) {
          await this.sendStaleSwap(userId, request.requestId, frontendSessionId, cached);
          return;
        }
        const oldVariant = cached.variants[request.slotId];
        if (!oldVariant) {
          this.sendError(
            userId,
            request.requestId,
            frontendSessionId,
            "SLOT_NOT_FOUND",
            `Slot ${request.slotId} is no longer active.`,
          );
          return;
        }
        let newVariant =
          (await readVariant(userId, first.worldId, request.slotId, request.variantId)) ??
          variantFallback(first.worldId, request.slotId, request.variantId);
        if (!newVariant) {
          this.sendError(
            userId,
            request.requestId,
            frontendSessionId,
            "VARIANT_NOT_FOUND",
            `Variant ${request.variantId} was not found.`,
          );
          return;
        }
        if (newVariant.id === oldVariant.id) {
          await this.sendState(userId, request.requestId, frontendSessionId, cached);
          return;
        }
        const remapped = remapSlotState(cached.state, {
          slotId: request.slotId,
          oldVariant,
          newVariant,
          embeddingSimilarity,
          embeddingThreshold: cached.settings.thresholds.embeddingMatchThreshold,
        });
        this.commitChatChange(cached, remapped.state, {
          source: "remap",
          label: `switch ${oldVariant.id} -> ${newVariant.id}`,
          before: cached.state,
        });
        cached.variants[request.slotId] = newVariant;
        await this.persistChatAndBroadcast(userId, cached);
        await this.sendState(
          userId,
          request.requestId,
          frontendSessionId,
          cached,
          {
            message: `Variant remapped: ${remapped.summary.roomsMatched} rooms, ${remapped.summary.anchorsMatched} anchors, ${remapped.summary.entitiesPromotedToRoot} entities promoted to room root.`,
            level: "ok",
          },
        );
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.sendError(
        userId,
        request.requestId,
        frontendSessionId,
        "SWITCH_FAILED",
        message,
      );
    }
  }

  private async sendStaleSwap(
    userId: string,
    requestId: string | undefined,
    frontendSessionId: string | undefined,
    cached: CachedChat,
  ): Promise<void> {
    const snapshot = await this.buildSnapshot(userId, cached);
    this.sendError(
      userId,
      requestId,
      frontendSessionId,
      "STALE_SWAP",
      "The active variant changed while the swap was being prepared. The current map is attached.",
      snapshot,
    );
  }

  private async handleUndoSwap(
    userId: string,
    request: Extract<FrontendRequest, { type: "undo_swap" }>,
    frontendSessionId?: string,
  ): Promise<void> {
    const cached = await this.loadForMutation(userId, request.chatId);
    if (cached.doc.revision !== request.baseRevision) {
      await this.rejectStale(userId, request.requestId, frontendSessionId, cached);
      return;
    }
    const last = lastActiveEntry(cached.doc, cached.activeKeys);
    if (!last || last.source !== "remap") {
      this.sendError(
        userId,
        request.requestId,
        frontendSessionId,
        "NO_REMAP_TO_UNDO",
        "There is no active variant swap to undo.",
      );
      return;
    }
    const removed = removeEntry(cached.doc, last.id);
    if (!removed.removed) {
      this.sendError(
        userId,
        request.requestId,
        frontendSessionId,
        "NO_REMAP_TO_UNDO",
        "The variant swap entry could not be removed.",
      );
      return;
    }
    const nextDoc: ChatDocument = {
      ...removed.doc,
      revision: removed.doc.revision + 1,
    };
    const nextState = materializeChat(nextDoc, cached.activeKeys);
    cached.doc = nextDoc;
    cached.state = nextState;
    if (!cached.world) {
      this.sendError(userId, request.requestId, frontendSessionId, "NO_WORLD", "This chat has no world attached.");
      return;
    }
    cached.variants = await this.loadVariants(
      userId,
      cached.world.id,
      nextState.activeVariants,
    );
    await this.persistChatAndBroadcast(userId, cached);
    await this.sendState(userId, request.requestId, frontendSessionId, cached, {
      message: "Variant swap undone.",
      level: "ok",
    });
  }

  private cleanVariantCopy(
    source: VariantDef,
    variantId: string,
    slotId: string,
    name: string,
  ): VariantDef {
    // Explicit projection strips any runtime/unknown chat- or world-scoped
    // fields. No embedding vectors are ever part of VariantDef or copied here.
    return {
      schemaVersion: source.schemaVersion,
      id: variantId,
      slotId,
      name,
      ...(source.description !== undefined ? { description: source.description } : {}),
      revision: 1,
      updatedAt: Date.now(),
      floors: structuredClone(source.floors),
      rooms: structuredClone(source.rooms),
      anchors: structuredClone(source.anchors),
      doors: structuredClone(source.doors),
      stairs: structuredClone(source.stairs),
    };
  }

  private async sourceVariant(
    userId: string,
    cached: CachedChat,
    slotId: string,
    variantId: string,
  ): Promise<VariantDef | null> {
    if (cached.world) {
      if (cached.variants[slotId]?.id === variantId) return cached.variants[slotId]!;
      const stored = await readVariant(userId, cached.world.id, slotId, variantId);
      if (stored) return stored;
      const fallback = variantFallback(cached.world.id, slotId, variantId);
      if (fallback) return fallback;
    }
    return null;
  }

  private async handleDuplicateVariant(
    userId: string,
    request: Extract<FrontendRequest, { type: "duplicate_variant" }>,
    frontendSessionId?: string,
  ): Promise<void> {
    try {
      const result = await this.queue.run(userId, async () => {
        const cached = await this.loadForMutation(userId, request.chatId);
        if (cached.doc.revision !== request.baseRevision) {
          await this.rejectStale(userId, request.requestId, frontendSessionId, cached);
          return null;
        }
        if (!cached.world) {
          this.sendError(
            userId,
            request.requestId,
            frontendSessionId,
            "NO_WORLD",
            "Attach a world before duplicating a variant.",
          );
          return null;
        }
        const source = await this.sourceVariant(
          userId,
          cached,
          request.slotId,
          request.sourceVariantId,
        );
        if (!source) {
          this.sendError(
            userId,
            request.requestId,
            frontendSessionId,
            "VARIANT_NOT_FOUND",
            `Variant ${request.sourceVariantId} was not found.`,
          );
          return null;
        }
        const name = cleanText(request.label, "Variant label", 100);
        const existing = new Set(
          await listVariantIds(userId, cached.world.id, request.slotId),
        );
        const variantId = uniqueId("variant", name, existing);
        const copy = this.cleanVariantCopy(source, variantId, request.slotId, name);
        await writeVariant(userId, cached.world.id, copy);
        const fromVariantId = cached.state.activeVariants[request.slotId] ?? null;
        cached.doc = { ...cached.doc, revision: cached.doc.revision + 1 };
        await this.persistChatAndBroadcast(userId, cached);
        return {
          cached,
          variantId,
          name,
          revision: cached.doc.revision,
          fromVariantId,
        };
      });
      if (!result) return;
      if (request.switchToCopy) {
        await this.handleSwitchVariant(
          userId,
          {
            type: "switch_variant",
            requestId: request.requestId,
            chatId: request.chatId,
            slotId: request.slotId,
            variantId: result.variantId,
            fromVariantId: result.fromVariantId ?? undefined,
            baseRevision: result.revision,
          },
          frontendSessionId,
        );
        return;
      }
      await this.sendState(userId, request.requestId, frontendSessionId, result.cached, {
        message: `Duplicated as ${result.name}.`,
        level: "ok",
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.sendError(
        userId,
        request.requestId,
        frontendSessionId,
        "DUPLICATE_FAILED",
        message,
      );
    }
  }

  private async handleCopyVariant(
    userId: string,
    request: Extract<FrontendRequest, { type: "copy_variant" }>,
    frontendSessionId?: string,
  ): Promise<void> {
    if (!request.chatId) {
      this.sendError(
        userId,
        request.requestId,
        frontendSessionId,
        "BAD_REQUEST",
        "A chat is required to resolve the source world.",
      );
      return;
    }
    const chatId = request.chatId;
    try {
      const result = await this.queue.run(userId, async () => {
        const cached = await this.loadForMutation(userId, chatId);
        if (!cached.world) {
          this.sendError(
            userId,
            request.requestId,
            frontendSessionId,
            "NO_WORLD",
            "Attach a source world before copying a variant.",
          );
          return null;
        }
        const source = await this.sourceVariant(
          userId,
          cached,
          request.slotId,
          request.sourceVariantId,
        );
        if (!source) {
          this.sendError(
            userId,
            request.requestId,
            frontendSessionId,
            "VARIANT_NOT_FOUND",
            `Variant ${request.sourceVariantId} was not found.`,
          );
          return null;
        }
        const targetWorld = await readWorld(userId, request.targetWorldId);
        if (!targetWorld) {
          this.sendError(
            userId,
            request.requestId,
            frontendSessionId,
            "WORLD_NOT_FOUND",
            `World ${request.targetWorldId} was not found.`,
          );
          return null;
        }
        const name = cleanText(
          request.label?.trim() || source.name,
          "Variant label",
          100,
        );
        const requestedSlot = request.targetSlotId?.trim() ?? "";
        if (requestedSlot && !/^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/.test(requestedSlot)) {
          throw new Error("Target slot id is not a valid identifier.");
        }
        const existingSlots = new Set(
          targetWorld.locations
            .map((location) => location.slotId)
            .filter((slotId): slotId is string => Boolean(slotId)),
        );
        let targetSlotId = requestedSlot;
        let createLocation = false;
        if (!targetSlotId) {
          targetSlotId = uniqueId("slot", name, existingSlots);
          createLocation = true;
        } else if (!existingSlots.has(targetSlotId)) {
          const existingVariants = await listVariantIds(
            userId,
            targetWorld.id,
            targetSlotId,
          );
          if (existingVariants.length === 0) createLocation = true;
        }
        let targetWorldUpdated = targetWorld;
        if (createLocation) {
          const sourceLocation = cached.world.locations.find(
            (location) => location.slotId === request.slotId,
          );
          const locationId = uniqueId(
            "location",
            name,
            new Set(targetWorld.locations.map((location) => location.id)),
          );
          const location = {
            id: locationId,
            name,
            category: sourceLocation?.category ?? ("residential" as const),
            importance: "secondary" as const,
            ...(targetWorld.districts[0]?.id
              ? { districtId: targetWorld.districts[0].id }
              : {}),
            slotId: targetSlotId,
            x: 0.5,
            y: 0.5,
          };
          targetWorldUpdated = {
            ...targetWorld,
            locations: [...targetWorld.locations, location],
          };
          await writeWorld(userId, targetWorldUpdated);
        }
        const existingVariants = new Set(
          await listVariantIds(userId, targetWorld.id, targetSlotId),
        );
        const variantId = uniqueId("variant", name, existingVariants);
        const copy = this.cleanVariantCopy(source, variantId, targetSlotId, name);
        await writeVariant(userId, targetWorld.id, copy);
        if (cached.world.id === targetWorldUpdated.id) {
          cached.world = targetWorldUpdated;
        }
        return {
          targetWorldId: targetWorldUpdated.id,
          targetWorldName: targetWorldUpdated.name,
          targetSlotId,
          variantId,
          name,
          createdLocation: createLocation,
        };
      });
      if (!result) return;
      const loaded = await this.loadForMutation(userId, chatId);
      await this.sendState(userId, request.requestId, frontendSessionId, loaded, {
        message: `Copied ${result.name} to ${result.targetWorldName} (${result.targetSlotId}${
          result.createdLocation ? ", new slot" : ""
        }).`,
        level: "ok",
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.sendError(
        userId,
        request.requestId,
        frontendSessionId,
        "COPY_FAILED",
        message,
      );
    }
  }

  private async handleRemoveLink(
    userId: string,
    request: Extract<FrontendRequest, { type: "remove_link" }>,
    frontendSessionId?: string,
  ): Promise<void> {
    const cached = await this.loadForMutation(userId, request.chatId);
    if (cached.doc.revision !== request.baseRevision) {
      await this.rejectStale(userId, request.requestId, frontendSessionId, cached);
      return;
    }
    const activeId = cached.state.activeVariants[request.slotId];
    if (!activeId || activeId !== request.variantId) {
      this.sendError(
        userId,
        request.requestId,
        frontendSessionId,
        "VARIANT_NOT_ACTIVE",
        "Only the active variant can be edited.",
      );
      return;
    }
    if (request.linkKind !== "door" && request.linkKind !== "stair") {
      this.sendError(
        userId,
        request.requestId,
        frontendSessionId,
        "BAD_REQUEST",
        "Unknown link kind.",
      );
      return;
    }
    const variant = structuredClone(cached.variants[request.slotId]!);
    const before = variant[request.linkKind === "door" ? "doors" : "stairs"].length;
    if (request.linkKind === "door") {
      variant.doors = variant.doors.filter((door) => door.id !== request.linkId);
    } else {
      variant.stairs = variant.stairs.filter((stair) => stair.id !== request.linkId);
    }
    const after = variant[request.linkKind === "door" ? "doors" : "stairs"].length;
    if (after === before) {
      this.sendError(
        userId,
        request.requestId,
        frontendSessionId,
        "LINK_NOT_FOUND",
        `The ${request.linkKind} link was not found.`,
      );
      return;
    }
    await this.persistVariantAndBroadcast(userId, cached, request.slotId, variant);
    await this.sendState(userId, request.requestId, frontendSessionId, cached, {
      message: `Removed ${request.linkKind} link.`,
      level: "ok",
    });
  }

  private async handleUpdateRoomOffset(
    userId: string,
    request: Extract<FrontendRequest, { type: "update_room_offset" }>,
    frontendSessionId?: string,
  ): Promise<void> {
    const cached = await this.loadForMutation(userId, request.chatId);
    if (cached.doc.revision !== request.baseRevision) {
      await this.rejectStale(userId, request.requestId, frontendSessionId, cached);
      return;
    }
    const activeId = cached.state.activeVariants[request.slotId];
    if (!activeId || activeId !== request.variantId) {
      this.sendError(
        userId,
        request.requestId,
        frontendSessionId,
        "VARIANT_NOT_ACTIVE",
        "Only the active variant can be edited.",
      );
      return;
    }
    if (!Number.isInteger(request.offset?.x) || !Number.isInteger(request.offset?.y)) {
      this.sendError(
        userId,
        request.requestId,
        frontendSessionId,
        "VALIDATION",
        "Room offset must use integer grid cells.",
      );
      return;
    }
    const x = Math.max(-64, Math.min(64, request.offset.x));
    const y = Math.max(-64, Math.min(64, request.offset.y));
    const variant = structuredClone(cached.variants[request.slotId]!);
    const room = variant.rooms.find((candidate) => candidate.id === request.roomId);
    if (!room) {
      this.sendError(
        userId,
        request.requestId,
        frontendSessionId,
        "ROOM_NOT_FOUND",
        "The room was not found.",
      );
      return;
    }
    if (x === 0 && y === 0) delete room.manualLayoutOffset;
    else room.manualLayoutOffset = { x, y };
    const healed = healManualOverlaps(variant);
    const finalVariant = healed.variant;
    const settled = finalVariant.rooms.find((candidate) => candidate.id === room.id);
    const effective = settled?.manualLayoutOffset ?? { x: 0, y: 0 };
    const snapped = effective.x !== x || effective.y !== y;
    await this.persistVariantAndBroadcast(userId, cached, request.slotId, finalVariant);
    await this.sendState(userId, request.requestId, frontendSessionId, cached, {
      message: snapped
        ? `${room.name} overlapped another room and was returned to its automatic position.`
        : `Moved ${room.name} by (${x}, ${y}).`,
      level: "ok",
    });
  }

  private async handleSetDoorState(
    userId: string,
    request: Extract<FrontendRequest, { type: "set_door_state" }>,
    frontendSessionId?: string,
  ): Promise<void> {
    const cached = await this.loadForMutation(userId, request.chatId);
    if (cached.doc.revision !== request.baseRevision) {
      await this.rejectStale(userId, request.requestId, frontendSessionId, cached);
      return;
    }
    const activeId = cached.state.activeVariants[request.slotId];
    if (!activeId || activeId !== request.variantId) {
      this.sendError(userId, request.requestId, frontendSessionId, "VARIANT_NOT_ACTIVE", "Only the active variant can be edited.");
      return;
    }
    if (!["open", "closed", "locked", "archway"].includes(request.state)) {
      this.sendError(userId, request.requestId, frontendSessionId, "VALIDATION", "Unknown door state.");
      return;
    }
    const variant = structuredClone(cached.variants[request.slotId]!);
    const door = variant.doors.find((candidate) => candidate.id === request.doorId);
    if (!door) {
      this.sendError(userId, request.requestId, frontendSessionId, "DOOR_NOT_FOUND", "The door was not found.");
      return;
    }
    door.state = request.state;
    door.locked = request.state === "locked";
    await this.persistVariantAndBroadcast(userId, cached, request.slotId, variant);
    await this.sendState(userId, request.requestId, frontendSessionId, cached, {
      message: `Door is now ${request.state}.`,
      level: "ok",
    });
  }

  private async handleSetAnchorContents(
    userId: string,
    request: Extract<FrontendRequest, { type: "set_anchor_contents" }>,
    frontendSessionId?: string,
  ): Promise<void> {
    const cached = await this.loadForMutation(userId, request.chatId);
    if (cached.doc.revision !== request.baseRevision) {
      await this.rejectStale(userId, request.requestId, frontendSessionId, cached);
      return;
    }
    const activeId = cached.state.activeVariants[request.slotId];
    if (!activeId || activeId !== request.variantId) {
      this.sendError(userId, request.requestId, frontendSessionId, "VARIANT_NOT_ACTIVE", "Only the active variant can be edited.");
      return;
    }
    const contents = [
      ...new Set(
        (request.contents ?? [])
          .map((entry) => entry.trim().slice(0, 120))
          .filter(Boolean),
      ),
    ].slice(0, 64);
    const variant = structuredClone(cached.variants[request.slotId]!);
    const anchor = variant.anchors.find((candidate) => candidate.id === request.anchorId);
    if (!anchor) {
      this.sendError(userId, request.requestId, frontendSessionId, "ANCHOR_NOT_FOUND", "The container was not found.");
      return;
    }
    if (contents.length > 0) anchor.contents = contents;
    else delete anchor.contents;
    await this.persistVariantAndBroadcast(userId, cached, request.slotId, variant);
    await this.sendState(userId, request.requestId, frontendSessionId, cached, {
      message: `Updated ${anchor.label} contents.`,
      level: "ok",
    });
  }

  private targetForRequest(
    request: Extract<FrontendRequest, { type: "move_entity" }>,
  ): ReparentTarget | null {
    const target = request.target;
    if (!target || typeof target !== "object") return null;
    if (target.kind === "room_root") {
      return { kind: "room_root", slotId: target.slotId, roomId: target.roomId };
    }
    if (target.kind === "anchor" || target.kind === "entity") {
      return { kind: target.kind, id: target.id };
    }
    return null;
  }

  private async handleMoveEntity(
    userId: string,
    request: Extract<FrontendRequest, { type: "move_entity" }>,
    frontendSessionId?: string,
  ): Promise<void> {
    const cached = await this.loadForMutation(userId, request.chatId);
    if (cached.doc.revision !== request.baseRevision) {
      await this.rejectStale(userId, request.requestId, frontendSessionId, cached);
      return;
    }
    const target = this.targetForRequest(request);
    if (!target) {
      this.sendError(
        userId,
        request.requestId,
        frontendSessionId,
        "BAD_REQUEST",
        "Invalid containment target.",
      );
      return;
    }
    if (request.relation !== undefined && !RELATIONS.has(request.relation)) {
      this.sendError(
        userId,
        request.requestId,
        frontendSessionId,
        "INVALID_RELATION",
        `Unknown containment relation: ${String(request.relation)}`,
      );
      return;
    }
    const env: MutationEnv = {
      variants: cached.variants,
      getLocationForSlot: cached.world
        ? (slotId) => worldLocationForSlot(cached.world!, slotId)
        : undefined,
    };
    const result = setEntityParent(
      cached.state,
      env,
      request.entityId,
      target,
      request.relation,
    );
    if (!result.ok) {
      this.sendError(
        userId,
        request.requestId,
        frontendSessionId,
        result.error.code,
        result.error.message,
      );
      return;
    }
    if (statesEqual(cached.state, result.state)) {
      await this.sendState(userId, request.requestId, frontendSessionId, cached);
      return;
    }
    // Manual drag: every entity whose place changed gets a "manual" trace.
    stampManualMoves(cached.state, result.state);
    cached.doc = { ...cached.doc, revision: cached.doc.revision };
    const before = cached.state;
    const appended = appendEntry(cached.doc, {
      key: cached.tipKey,
      source: "manual",
      before,
      after: result.state,
      label: `move ${request.entityId}`,
    });
    cached.doc = { ...appended.doc, revision: cached.doc.revision + 1 };
    cached.state = result.state;
    await this.persistChatAndBroadcast(userId, cached);
    const promoted = result.promoted ? ` ${result.promoted.entityId} auto-promoted to main ensemble.` : "";
    await this.sendState(
      userId,
      request.requestId,
      frontendSessionId,
      cached,
      {
        message: `Moved ${request.entityId}.${promoted}`,
        level: promoted ? "ok" : "info",
      },
    );
  }

  private findVariantTarget(
    cached: CachedChat,
    target: TargetRef,
  ): { slotId: string; variant: VariantDef } | null {
    if (target.kind === "entity") return null;
    for (const [slotId, variant] of Object.entries(cached.variants)) {
      if (target.kind === "room" && variant.rooms.some((room) => room.id === target.id)) {
        return { slotId, variant };
      }
      if (target.kind === "anchor" && variant.anchors.some((anchor) => anchor.id === target.id)) {
        return { slotId, variant };
      }
    }
    return null;
  }

  private async handleAddRoom(
    userId: string,
    request: Extract<FrontendRequest, { type: "add_room" }>,
    frontendSessionId?: string,
  ): Promise<void> {
    const cached = await this.loadForMutation(userId, request.chatId);
    if (cached.doc.revision !== request.baseRevision) {
      await this.rejectStale(userId, request.requestId, frontendSessionId, cached);
      return;
    }
    const activeId = cached.state.activeVariants[request.slotId];
    if (!activeId || activeId !== request.variantId) {
      this.sendError(
        userId,
        request.requestId,
        frontendSessionId,
        "VARIANT_NOT_ACTIVE",
        "Only the active variant can be edited in Phase 1.",
      );
      return;
    }
    const variant = structuredClone(cached.variants[request.slotId]!);
    if (variant.rooms.length >= LIBRARY_LIMITS.roomsPerVariant) {
      this.sendError(
        userId,
        request.requestId,
        frontendSessionId,
        "ROOM_LIMIT",
        `A variant can hold at most ${LIBRARY_LIMITS.roomsPerVariant} rooms.`,
      );
      return;
    }
    try {
      const input = request.input;
      const name = cleanText(input.name, "Room name", 80);
      if (!ROOM_ROLES.has(input.role)) throw new Error("Invalid room role.");
      if (!ROOM_SIZES.has(input.size)) throw new Error("Invalid room size.");
      if (!Number.isInteger(input.floor)) throw new Error("Floor must be an integer.");
      if (input.floor < -5 || input.floor > 20) throw new Error("Floor is out of range.");
      if ((input.linkTo === undefined) !== (input.relation === undefined)) {
        throw new Error("linkTo and relation must be supplied together.");
      }
      if (input.linkTo !== undefined) {
        if (!variant.rooms.some((room) => room.id === input.linkTo)) {
          throw new Error("Link target room does not exist.");
        }
        if (!RELATIVE_DIRECTIONS.has(input.relation!)) {
          throw new Error("Invalid relative direction.");
        }
      }
      if (
        !variant.floors.some((floor) => floor.z === input.floor) &&
        variant.floors.length >= LIBRARY_LIMITS.floorsPerVariant
      ) {
        this.sendError(
          userId,
          request.requestId,
          frontendSessionId,
          "FLOOR_LIMIT",
          `A variant can hold at most ${LIBRARY_LIMITS.floorsPerVariant} floors.`,
        );
        return;
      }
      if (!variant.floors.some((floor) => floor.z === input.floor)) {
        variant.floors.push({ z: input.floor, name: floorDisplayName(input.floor) });
        variant.floors.sort((a, b) => a.z - b.z);
      }
      const roomId = uniqueId(
        "room",
        name,
        new Set(variant.rooms.map((room) => room.id)),
      );
      const room: RoomDef = {
        id: roomId,
        name,
        role: input.role,
        size: input.size,
        floor: input.floor,
      };
      if (input.linkTo && input.relation) {
        room.links = [{ to: input.linkTo, relation: input.relation }];
      }
      variant.rooms.push(room);
      await this.persistVariantAndBroadcast(userId, cached, request.slotId, variant);
      await this.sendState(userId, request.requestId, frontendSessionId, cached, {
        message: `Added room ${name}.`,
        level: "ok",
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.sendError(userId, request.requestId, frontendSessionId, "VALIDATION", message);
    }
  }

  private async handleAddAnchor(
    userId: string,
    request: Extract<FrontendRequest, { type: "add_anchor" }>,
    frontendSessionId?: string,
  ): Promise<void> {
    const cached = await this.loadForMutation(userId, request.chatId);
    if (cached.doc.revision !== request.baseRevision) {
      await this.rejectStale(userId, request.requestId, frontendSessionId, cached);
      return;
    }
    const activeId = cached.state.activeVariants[request.slotId];
    if (!activeId || activeId !== request.variantId) {
      this.sendError(
        userId,
        request.requestId,
        frontendSessionId,
        "VARIANT_NOT_ACTIVE",
        "Only the active variant can be edited in Phase 1.",
      );
      return;
    }
    const variant = structuredClone(cached.variants[request.slotId]!);
    try {
      const input = request.input;
      const room = variant.rooms.find((candidate) => candidate.id === input.roomId);
      if (!room) throw new Error("Room does not exist.");
      const label = cleanText(input.label, "Anchor label", 80);
      const semanticTag = cleanText(input.semanticTag, "Semantic tag", 60);
      const count = variant.anchors.filter((anchor) => anchor.roomId === room.id).length;
      if (count >= LIBRARY_LIMITS.anchorsPerRoom) {
        this.sendError(
          userId,
          request.requestId,
          frontendSessionId,
          "ANCHOR_LIMIT",
          `A room can hold at most ${LIBRARY_LIMITS.anchorsPerRoom} anchors.`,
        );
        return;
      }
      const anchorId = uniqueId(
        "anchor",
        semanticTag,
        new Set(variant.anchors.map((anchor) => anchor.id)),
      );
      const anchor: AnchorDef = {
        id: anchorId,
        roomId: room.id,
        label,
        semanticTag,
      };
      variant.anchors.push(anchor);
      await this.persistVariantAndBroadcast(userId, cached, request.slotId, variant);
      await this.sendState(userId, request.requestId, frontendSessionId, cached, {
        message: `Added anchor ${label}.`,
        level: "ok",
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.sendError(userId, request.requestId, frontendSessionId, "VALIDATION", message);
    }
  }

  private async handleLinkDoor(
    userId: string,
    request: Extract<FrontendRequest, { type: "link_door" }>,
    frontendSessionId?: string,
  ): Promise<void> {
    const cached = await this.loadForMutation(userId, request.chatId);
    if (cached.doc.revision !== request.baseRevision) {
      await this.rejectStale(userId, request.requestId, frontendSessionId, cached);
      return;
    }
    const activeId = cached.state.activeVariants[request.slotId];
    if (!activeId || activeId !== request.variantId) {
      this.sendError(
        userId,
        request.requestId,
        frontendSessionId,
        "VARIANT_NOT_ACTIVE",
        "Only the active variant can be edited in Phase 1.",
      );
      return;
    }
    const variant = structuredClone(cached.variants[request.slotId]!);
    try {
      const { aRoomId, bRoomId } = request.input;
      if (aRoomId === bRoomId) throw new Error("A door needs two different rooms.");
      if (!variant.rooms.some((room) => room.id === aRoomId)) throw new Error("First room does not exist.");
      if (!variant.rooms.some((room) => room.id === bRoomId)) throw new Error("Second room does not exist.");
      if (
        variant.doors.some(
          (door) =>
            (door.aRoomId === aRoomId && door.bRoomId === bRoomId) ||
            (door.aRoomId === bRoomId && door.bRoomId === aRoomId),
        )
      ) {
        throw new Error("A door already links these rooms.");
      }
      const doorId = uniqueId(
        "door",
        `${aRoomId}_${bRoomId}`,
        new Set(variant.doors.map((door) => door.id)),
      );
      const door: DoorDef = {
        id: doorId,
        aRoomId,
        bRoomId,
        locked: request.input.locked === true,
        state: "open",
      };
      variant.doors.push(door);
      await this.persistVariantAndBroadcast(userId, cached, request.slotId, variant);
      await this.sendState(userId, request.requestId, frontendSessionId, cached, {
        message: "Door linked.",
        level: "ok",
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.sendError(userId, request.requestId, frontendSessionId, "VALIDATION", message);
    }
  }

  private async handleRename(
    userId: string,
    request: Extract<FrontendRequest, { type: "rename" }>,
    frontendSessionId?: string,
  ): Promise<void> {
    const cached = await this.loadForMutation(userId, request.chatId);
    if (cached.doc.revision !== request.baseRevision) {
      await this.rejectStale(userId, request.requestId, frontendSessionId, cached);
      return;
    }
    try {
      const name = cleanText(request.name, "Name", 100);
      if (request.target.kind === "entity") {
        const result = setEntityName(cached.state, request.target.id, name);
        if (!result.ok) {
          this.sendError(userId, request.requestId, frontendSessionId, result.error.code, result.error.message);
          return;
        }
        const appended = appendEntry(cached.doc, {
          key: cached.tipKey,
          source: "manual",
          before: cached.state,
          after: result.state,
          label: `rename ${request.target.id}`,
        });
        cached.doc = { ...appended.doc, revision: cached.doc.revision + 1 };
        cached.state = result.state;
        await this.persistChatAndBroadcast(userId, cached);
        await this.sendState(userId, request.requestId, frontendSessionId, cached, {
          message: "Entity renamed.",
          level: "ok",
        });
        return;
      }
      const found = this.findVariantTarget(cached, request.target);
      if (!found) {
        this.sendError(userId, request.requestId, frontendSessionId, "TARGET_NOT_FOUND", "Target was not found.");
        return;
      }
      const variant = structuredClone(found.variant);
      if (request.target.kind === "room") {
        const room = variant.rooms.find((candidate) => candidate.id === request.target.id);
        if (!room) throw new Error("Room was not found.");
        room.name = name;
      } else {
        const anchor = variant.anchors.find((candidate) => candidate.id === request.target.id);
        if (!anchor) throw new Error("Anchor was not found.");
        anchor.label = name;
      }
      await this.persistVariantAndBroadcast(userId, cached, found.slotId, variant);
      await this.sendState(userId, request.requestId, frontendSessionId, cached, {
        message: "Renamed.",
        level: "ok",
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.sendError(userId, request.requestId, frontendSessionId, "VALIDATION", message);
    }
  }

  private async handleDelete(
    userId: string,
    request: Extract<FrontendRequest, { type: "delete" }>,
    frontendSessionId?: string,
  ): Promise<void> {
    const cached = await this.loadForMutation(userId, request.chatId);
    if (cached.doc.revision !== request.baseRevision) {
      await this.rejectStale(userId, request.requestId, frontendSessionId, cached);
      return;
    }
    try {
      if (request.target.kind === "entity") {
        const result = deleteEntity(cached.state, request.target.id);
        if (!result.ok) {
          this.sendError(userId, request.requestId, frontendSessionId, result.error.code, result.error.message);
          return;
        }
        const appended = appendEntry(cached.doc, {
          key: cached.tipKey,
          source: "manual",
          before: cached.state,
          after: result.state,
          label: `delete ${request.target.id}`,
        });
        cached.doc = { ...appended.doc, revision: cached.doc.revision + 1 };
        cached.state = result.state;
        await this.persistChatAndBroadcast(userId, cached);
        await this.sendState(userId, request.requestId, frontendSessionId, cached, {
          message: "Entity deleted; any children were promoted to the room root.",
          level: "ok",
        });
        return;
      }
      const found = this.findVariantTarget(cached, request.target);
      if (!found) {
        this.sendError(userId, request.requestId, frontendSessionId, "TARGET_NOT_FOUND", "Target was not found.");
        return;
      }
      const variant = structuredClone(found.variant);
      if (request.target.kind === "anchor") {
        if (Object.values(cached.state.entities).some((entity) => entity.parentId === request.target.id)) {
          this.sendError(
            userId,
            request.requestId,
            frontendSessionId,
            "ANCHOR_IN_USE",
            "Move entities off this anchor before deleting it.",
          );
          return;
        }
        variant.anchors = variant.anchors.filter((anchor) => anchor.id !== request.target.id);
      } else {
        const room = variant.rooms.find((candidate) => candidate.id === request.target.id);
        if (!room) throw new Error("Room was not found.");
        if (variant.rooms.length <= 1) throw new Error("The last room cannot be deleted.");
        if (room.role === "entry") throw new Error("The entry room cannot be deleted.");
        if (variant.anchors.some((anchor) => anchor.roomId === room.id)) {
          throw new Error("Delete the room's anchors first.");
        }
        let removedDoors = 0;
        let removedStairs = 0;
        if (request.unlinkLinks) {
          const doorsBefore = variant.doors.length;
          variant.doors = variant.doors.filter(
            (door) => door.aRoomId !== room.id && door.bRoomId !== room.id,
          );
          removedDoors = doorsBefore - variant.doors.length;
          const stairsBefore = variant.stairs.length;
          variant.stairs = variant.stairs.filter(
            (stair) =>
              stair.fromRoomId !== room.id && stair.toRoomId !== room.id,
          );
          removedStairs = stairsBefore - variant.stairs.length;
        } else {
          if (variant.doors.some((door) => door.aRoomId === room.id || door.bRoomId === room.id)) {
            throw new Error("Remove doors linked to this room first.");
          }
          if (variant.stairs.some((stair) => stair.fromRoomId === room.id || stair.toRoomId === room.id)) {
            throw new Error("Remove stairs linked to this room first.");
          }
        }
        if (Object.values(cached.state.entities).some((entity) => entity.roomId === room.id)) {
          throw new Error("Move entities out of this room first.");
        }
        variant.rooms = variant.rooms.filter((candidate) => candidate.id !== room.id);
        if (removedDoors > 0 || removedStairs > 0) {
          await this.persistVariantAndBroadcast(userId, cached, found.slotId, variant);
          await this.sendState(userId, request.requestId, frontendSessionId, cached, {
            message: `Deleted ${room.name} and unlinked ${removedDoors} door(s)${
              removedStairs > 0 ? ` and ${removedStairs} stair link(s)` : ""
            }.`,
            level: "ok",
          });
          return;
        }
      }
      await this.persistVariantAndBroadcast(userId, cached, found.slotId, variant);
      await this.sendState(userId, request.requestId, frontendSessionId, cached, {
        message: "Deleted.",
        level: "ok",
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.sendError(userId, request.requestId, frontendSessionId, "VALIDATION", message);
    }
  }

  private async handleSetTier(
    userId: string,
    request: Extract<FrontendRequest, { type: "set_tier" }>,
    frontendSessionId?: string,
  ): Promise<void> {
    const cached = await this.loadForMutation(userId, request.chatId);
    if (cached.doc.revision !== request.baseRevision) {
      await this.rejectStale(userId, request.requestId, frontendSessionId, cached);
      return;
    }
    if (request.tier !== "main_ensemble" && request.tier !== "supporting_npc") {
      this.sendError(userId, request.requestId, frontendSessionId, "BAD_REQUEST", "Invalid tier.");
      return;
    }
    const result =
      request.tier === "main_ensemble"
        ? promoteEntity(cached.state, request.entityId)
        : demoteEntity(cached.state, request.entityId);
    if (!result.ok) {
      this.sendError(userId, request.requestId, frontendSessionId, result.error.code, result.error.message);
      return;
    }
    if (statesEqual(cached.state, result.state)) {
      await this.sendState(userId, request.requestId, frontendSessionId, cached);
      return;
    }
    const appended = appendEntry(cached.doc, {
      key: cached.tipKey,
      source: "manual",
      before: cached.state,
      after: result.state,
      label: `${request.tier === "main_ensemble" ? "promote" : "demote"} ${request.entityId}`,
    });
    cached.doc = { ...appended.doc, revision: cached.doc.revision + 1 };
    cached.state = result.state;
    await this.persistChatAndBroadcast(userId, cached);
    await this.sendState(userId, request.requestId, frontendSessionId, cached, {
      message: request.tier === "main_ensemble" ? "Promoted to main ensemble." : "Demoted to supporting NPC.",
      level: "ok",
    });
  }

  private async handleSyncNow(
    userId: string,
    request: Extract<FrontendRequest, { type: "sync_now" }>,
    frontendSessionId?: string,
  ): Promise<void> {
    const outcome = await this.prepareDecisionRun(userId, request.chatId, {
      mode: "manual",
      force: request.force !== false,
      dryRun: request.dryRun === true,
    });
    if (!outcome.prepared) {
      const cached = await this.loadForMutation(userId, request.chatId);
      await this.sendState(userId, request.requestId, frontendSessionId, cached, outcome.notice ?? {
        message: "Nothing to sync.",
        level: "info",
      });
      return;
    }
    const prepared = outcome.prepared;
    let notice: Notice = { message: "Sync completed.", level: "info" };
    try {
      const evaluation = await this.evaluatePreparedDecision(prepared);
      if (!evaluation.evaluation) {
        const failure = evaluation.failure ?? { outcome: "error" as const, error: "Decision evaluation failed." };
        const failureMessage =
          failure.outcome === "timeout" ? failure.error : `Sync failed: ${failure.error}`;
        if (prepared.dryRun) {
          this.recordDecisionFailureDiagnostic(prepared, failure.outcome, failure.error, true);
          if (failure.outcome === "timeout") {
            this.sendStatus(userId, failure.error, "warn", prepared.chatId);
          }
          notice = {
            message:
              failure.outcome === "timeout"
                ? failure.error
                : `Dry run failed: ${failure.error}`,
            level: "warn",
          };
        } else {
          await this.recordDecisionFailure(prepared, failure.outcome, failure.error);
          this.sendStatus(userId, failureMessage, "warn", prepared.chatId);
          notice = { message: failureMessage, level: "warn" };
        }
      } else {
        const applied = await this.applyPreparedDecision(prepared, evaluation.evaluation);
        notice = applied.notice;
      }
    } finally {
      this.inflightTurns.delete(prepared.inflightKey);
    }
    const cached = await this.loadForMutation(userId, prepared.chatId);
    await this.sendState(userId, request.requestId, frontendSessionId, cached, notice);
  }

  private sendStatus(
    userId: string,
    message: string,
    level: Notice["level"],
    chatId?: string,
  ): void {
    this.send(userId, { type: "status", message, level, chatId });
  }

  private activeSpeakerFor(
    message: ChatGetMessageDTO,
    messages: ChatGetMessageDTO[],
    state: ChatRuntimeState,
    settings: MapSettings,
    generationType?: string,
  ): string | null {
    const personaEntity = Object.values(state.entities).find(
      (entity) => entity.kind === "persona" && !entity.archived,
    );
    if (generationType === "impersonate" && settings.trackPersona) {
      return personaEntity?.id ?? null;
    }
    if (message.is_user) {
      if (!settings.trackPersona) return null;
      const personaId = message.extra?.persona_id;
      const byId = Object.values(state.entities).find(
        (entity) =>
          entity.kind === "persona" &&
          typeof personaId === "string" &&
          entity.personaId === personaId,
      );
      return byId?.id ?? personaEntity?.id ?? null;
    }
    const characterId = message.extra?.character_id;
    if (typeof characterId === "string" && characterId) {
      const entity = state.entities[`character:${characterId}`];
      if (entity) return entity.id;
      const byField = Object.values(state.entities).find(
        (candidate) => candidate.kind === "character" && candidate.characterId === characterId,
      );
      if (byField) return byField.id;
    }
    const index = messages.findIndex((candidate) => candidate.id === message.id);
    for (let cursor = index >= 0 ? index : messages.length - 1; cursor >= 0; cursor -= 1) {
      const candidate = messages[cursor]!;
      if (candidate.is_user) continue;
      const id = candidate.extra?.character_id;
      if (typeof id === "string" && id) {
        const entity = state.entities[`character:${id}`];
        if (entity) return entity.id;
      }
    }
    return Object.values(state.entities).find(
      (entity) => entity.kind === "character" && !entity.archived,
    )?.id ?? null;
  }

  private decisionTargetForMessage(
    message: ChatGetMessageDTO,
    swipeId = message.swipe_id,
  ): DecisionTarget {
    const content = swipeId === message.swipe_id
      ? message.content
      : (message.swipes?.[swipeId] ?? message.content);
    return {
      messageId: message.id,
      swipeId,
      contentHash: contentHash(content),
      key: `${message.id}:${swipeId}`,
      content,
    };
  }

  /** Before/after char (and token estimate) telemetry for one decision pass. */
  private decisionPayloadStats(built: BuiltDecisionQuestions): DecisionPayloadStats {
    const state = built.state as unknown as {
      locations?: unknown[];
      entities?: unknown[];
      variants?: Record<string, unknown>;
    };
    const full = built.fullState as unknown as
      | {
          locations?: unknown[];
          entities?: unknown[];
          variants?: Record<string, unknown>;
        }
      | undefined;
    return buildPayloadStats({
      hops: built.scope?.hops ?? 0,
      sent: built.state,
      full: built.fullState ?? built.state,
      locationsSent: state.locations?.length ?? 0,
      locationsTotal:
        built.scope?.locationsTotal ??
        full?.locations?.length ??
        state.locations?.length ??
        0,
      entitiesSent: state.entities?.length ?? 0,
      entitiesTotal:
        built.scope?.entitiesTotal ??
        full?.entities?.length ??
        state.entities?.length ??
        0,
      slotsSent: Object.keys(state.variants ?? {}).length,
      slotsTotal:
        built.scope?.slotsTotal ?? Object.keys(full?.variants ?? {}).length,
    });
  }

  private async prepareDecisionRun(
    userId: string,
    chatId: string,
    options: {
      mode: "auto" | "manual";
      force: boolean;
      dryRun?: boolean;
      messageId?: string;
      generationType?: string;
    },
  ): Promise<PreparedDecisionOutcome> {
    return this.queue.run(userId, async () => {
      if (chatId === DEMO_CHAT_ID) {
        return options.mode === "manual"
          ? {
              notice: {
                message: "The offline demo has no live chat turn to route.",
                level: "info",
              },
            }
          : {};
      }
      const cached = await this.loadContextInternal(userId, chatId, "chat", chatId, false);
      if (!cached) {
        return options.mode === "manual"
          ? { notice: { message: "The chat map is not loaded.", level: "warn" } }
          : {};
      }
      if (cached.viewMode === "demo") {
        return options.mode === "manual"
          ? {
              notice: {
                message: "The offline demo has no live chat turn to route.",
                level: "info",
              },
            }
          : {};
      }
      if (!cached.world || cached.doc.worldId === null) {
        return options.mode === "manual"
          ? {
              notice: {
                message: "This chat has no world attached. Attach or generate one first.",
                level: "warn",
              },
            }
          : {};
      }
      await this.resyncGroupMembership(userId, cached);
      const settings = await this.settingsFor(userId);
      cached.settings = settings;
      if (options.mode === "auto" && !settings.autoRouteOnTurn) return {};
      let spine: Awaited<ReturnType<typeof readChatSpine>>;
      try {
        spine = await readChatSpine(chatId);
      } catch {
        return options.mode === "manual"
          ? { notice: { message: "The chat messages could not be read.", level: "warn" } }
          : {};
      }
      if (spine.messages.length === 0) {
        return options.mode === "manual"
          ? { notice: { message: "This chat has no messages to route.", level: "info" } }
          : {};
      }

      let message: ChatGetMessageDTO | undefined;
      let swipeId: number;
      if (options.mode === "auto") {
        message = spine.messages.find((candidate) => candidate.id === options.messageId);
        if (!message) return {};
        swipeId = message.swipe_id;
      } else {
        const reroute = cached.doc.rerouteTargets?.[0];
        if (reroute) {
          message = spine.messages.find((candidate) => candidate.id === reroute.messageId);
          swipeId = reroute.swipeId;
          if (!message) {
            // The edited message was deleted; drop the stale cursor entry.
            cached.doc = {
              ...cached.doc,
              rerouteTargets: (cached.doc.rerouteTargets ?? []).slice(1),
            };
            await writeChat(userId, cached.doc);
            return options.mode === "manual"
              ? { notice: { message: "The edited message no longer exists; its cursor entry was dropped.", level: "info" } }
              : {};
          }
        } else {
          const staleDecisions = activeEntries(cached.doc, cached.activeKeys)
            .filter((entry) => entry.source === "decision" && entry.stale && entry.messageId)
            .sort((a, b) => b.seq - a.seq);
          const stale = staleDecisions[0];
          if (stale?.messageId) {
            message = spine.messages.find((candidate) => candidate.id === stale.messageId);
            swipeId = stale.swipeId ?? message?.swipe_id ?? 0;
          } else {
            message = spine.messages[spine.messages.length - 1];
            swipeId = message?.swipe_id ?? 0;
          }
        }
        if (!message) {
          return { notice: { message: "The target message no longer exists.", level: "warn" } };
        }
      }
      const target = this.decisionTargetForMessage(message, swipeId);
      if (!target.content.trim()) {
        return options.mode === "manual"
          ? { notice: { message: "The target message is empty.", level: "info" } }
          : {};
      }
      if (options.mode === "auto") {
        const processed = cached.doc.processedTurns?.[
          turnDedupeKey(target.messageId, target.swipeId, target.contentHash)
        ];
        if (processed) return {};
        const existing = cached.doc.journal.some(
          (entry) =>
            entry.source === "decision" &&
            entry.key === target.key &&
            entry.contentHash === target.contentHash,
        );
        if (existing) return {};
      }
      const inflightKey = `${userId}\u0000${chatId}\u0000${target.key}\u0000${target.contentHash}`;
      if (this.inflightTurns.has(inflightKey)) {
        return options.mode === "manual"
          ? { notice: { message: "A decision call for this turn is already in flight.", level: "info" } }
          : {};
      }
      this.inflightTurns.add(inflightKey);

      const docWithoutDecision: ChatDocument = {
        ...cached.doc,
        journal: cached.doc.journal.filter(
          (entry) => !(entry.source === "decision" && entry.key === target.key),
        ),
      };
      const baseState = materializeChat(docWithoutDecision, cached.activeKeys);
      const activeSpeakerId = this.activeSpeakerFor(
        message,
        spine.messages,
        baseState,
        settings,
        options.generationType,
      );
      const targetIndex = spine.messages.findIndex(
        (candidate) => candidate.id === message!.id,
      );
      const lastUser = [...spine.messages.slice(0, Math.max(0, targetIndex) + 1)]
        .reverse()
        .find((candidate) => candidate.is_user);
      const recentParts: string[] = [];
      if (lastUser && lastUser.id !== target.messageId) {
        recentParts.push(stripSpatialMapSuffix(lastUser.content ?? ""));
      }
      recentParts.push(stripSpatialMapSuffix(target.content));
      const recentText = recentParts.filter((part) => part.trim()).join("\n");
      const aliasTable = await this.loadAliasTable(
        userId,
        chatId,
        cached,
        spine.messages,
        baseState,
      );
      return {
        prepared: {
          userId,
          chatId,
          target,
          message,
          messages: spine.messages,
          settings,
          baseState,
          world: cached.world,
          variants: cached.variants,
          activeSpeakerId,
          recentText,
          mode: options.mode,
          force: options.force,
          dryRun: options.dryRun === true,
          inflightKey,
          dedupeKey: turnDedupeKey(target.messageId, target.swipeId, target.contentHash),
          startRevision: cached.doc.revision,
          turnIndex: Math.max(0, targetIndex),
          agendaItems: cached.doc.agendaItems ?? [],
          storyClock: cached.doc.storyClock ?? null,
          ...(aliasTable ? { aliasTable } : {}),
        },
      };
    });
  }

  private async evaluatePreparedDecision(
    prepared: PreparedDecision,
  ): Promise<DecisionEvaluationOutcome> {
    const started = Date.now();
    const deadline = aiDeadlineMs();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), deadline);
    try {
      const decisionResolution = await resolveDecisionConnection(
        prepared.userId,
        prepared.settings,
      );
      if (!decisionResolution.ok) {
        return {
          failure: {
            outcome: decisionResolution.code === "DISABLED" ? "disabled" : "unconfigured",
            error: decisionResolution.message,
          },
        };
      }
      let scores: Record<string, number> | undefined;
      let bestSimilarityByEntity: Record<string, number> | undefined;
      try {
        const embeddingResolution = await resolveEmbeddingConnection(
          prepared.userId,
          prepared.settings,
        );
        if (embeddingResolution.ok) {
          const cache = new EmbeddingCache(
            prepared.userId,
            prepared.world.id,
            embeddingResolution.connection,
          );
          const candidates: EmbeddingCandidate[] = [];
          for (const location of prepared.world.locations) {
            candidates.push({
              id: location.id,
              text: `${location.name} ${location.category}`,
            });
          }
          for (const variant of Object.values(prepared.variants)) {
            for (const room of variant.rooms) {
              candidates.push({ id: room.id, text: `${room.name} ${room.role}` });
            }
          }
          const vectors = await cache.ensure(candidates, controller.signal);
          const queryVector = await cache.queryVector(
            stripSpatialMapSuffix(prepared.target.content).slice(0, 8000),
            controller.signal,
          );
          scores = scoreCandidateVectors(queryVector, vectors);
          const locationScores = prepared.world.locations
            .map((location) => scores?.[location.id] ?? 0)
            .filter((value) => Number.isFinite(value));
          bestSimilarityByEntity = {};
          const best = locationScores.length > 0 ? Math.max(...locationScores) : 0;
          for (const entityId of Object.keys(prepared.baseState.entities)) {
            bestSimilarityByEntity[entityId] = best;
          }
        }
      } catch {
        // Embedding outages degrade to the lexical/trigram prefilter.
        scores = undefined;
        bestSimilarityByEntity = undefined;
      }

      const query = stripSpatialMapSuffix(prepared.target.content).slice(0, 4000);
      const built = buildDecisionQuestions({
        state: prepared.baseState,
        variants: prepared.variants,
        world: prepared.world,
        activeSpeakerId: prepared.activeSpeakerId,
        settings: prepared.settings,
        query,
        recentText: prepared.recentText,
        scores,
        ...(prepared.aliasTable ? { aliasTable: prepared.aliasTable } : {}),
      });
      built.state = fitDecisionState(built.state, DECISION_STATE_CHAR_BUDGET);
      const passOnePayload = this.decisionPayloadStats(built);
      const batches = splitDecisionBatches(built, prepared.settings.maxQuestionsPerBatch);
      const answers: Record<string, DecisionAnswer> = {};
      let model = decisionResolution.connection.model;
      const usage: NonNullable<SyncReport["usage"]> = {};
      const batchTelemetry: DecisionBatchTelemetry[] = [];
      for (const [index, batch] of batches.entries()) {
        const batchStarted = Date.now();
        const result = await evaluateDecision(
          prepared.userId,
          decisionResolution.connection.id,
          built.state,
          batch.questions,
          controller.signal,
        );
        for (const key of batch.keys) {
          if (!(key in result.answers)) {
            throw new Error(`Decision response is missing an answer for ${key}.`);
          }
        }
        Object.assign(answers, result.answers);
        model = result.model || model;
        accumulateUsage(usage, result.usage);
        batchTelemetry.push({
          index,
          latencyMs: Date.now() - batchStarted,
          questions: batch.keys.length,
          ...(typeof result.usage?.input_tokens === "number"
            ? { inputTokens: result.usage.input_tokens }
            : {}),
          ...(typeof result.usage?.output_tokens === "number"
            ? { outputTokens: result.usage.output_tokens }
            : {}),
        });
      }
      // The preset's status footer is more reliable than prose inference:
      // force the active speaker and tracked persona to its mapped place.
      const moveDispositions: Record<
        string,
        import("../core/moveTrace.ts").MoveDisposition
      > = {};
      const footerForcedMoves: Record<
        string,
        { locationId: string; slotId?: string; roomId?: string }
      > = {};
      applySceneFooterMovement(answers, {
        content: prepared.target.content,
        state: prepared.baseState,
        world: prepared.world,
        variants: prepared.variants,
        activeSpeakerId: prepared.activeSpeakerId,
        trackPersona: prepared.settings.trackPersona,
        plan: built.plan,
        agendaItems: prepared.agendaItems,
        storyClock: prepared.storyClock,
        forcedMoves: footerForcedMoves,
        ...(prepared.aliasTable ? { aliasTable: prepared.aliasTable } : {}),
        moveDispositions,
      });
      // Deterministic scene framing: explicit scene-cuts/time-skips relocate
      // the active cast; transit scenes keep them between pins; phone/mention
      // frames never relocate anyone.
      const activeSpeaker = prepared.activeSpeakerId
        ? prepared.baseState.entities[prepared.activeSpeakerId]
        : undefined;
      const sceneSignal = detectSceneSignals({
        content: prepared.target.content,
        world: prepared.world,
        variants: prepared.variants,
        activeSpeakerId: prepared.activeSpeakerId,
        ...(activeSpeaker?.slotId ? { fallbackSlotId: activeSpeaker.slotId } : {}),
        ...(prepared.aliasTable ? { aliasTable: prepared.aliasTable } : {}),
        ...(activeSpeaker?.locationId
          ? { currentLocationId: activeSpeaker.locationId }
          : {}),
      });
      const sceneRouting = applySceneSignalRouting(answers, {
        signal: sceneSignal,
        state: prepared.baseState,
        world: prepared.world,
        variants: prepared.variants,
        activeSpeakerId: prepared.activeSpeakerId,
        trackPersona: prepared.settings.trackPersona,
        plan: built.plan,
      });
      for (const [entityId, disposition] of Object.entries(sceneRouting.dispositions)) {
        moveDispositions[entityId] = disposition;
      }
      // Footer moves carry their resolved room exactly; an in-transit frame
      // deliberately keeps the cast at its departure pin instead, and a
      // scene-cut destination overrides any footer move for the same entity.
      const forcedMoves = {
        ...(sceneSignal.frame === "in_transit" ? {} : footerForcedMoves),
        ...sceneRouting.forcedMoves,
      };
      const passOneEvaluation: DecisionEvaluation = {
        model,
        usage: Object.keys(usage).length > 0 ? usage : undefined,
        latencyMs: Date.now() - started,
        batchCount: batches.length,
        batches: batchTelemetry,
        questions: built.plan.order.length,
        answers,
        plan: built.plan,
        scores,
        bestSimilarityByEntity,
        payload: passOnePayload,
        ...(Object.keys(moveDispositions).length > 0 ? { moveDispositions } : {}),
        ...(Object.keys(forcedMoves).length > 0
          ? { forcedMoves }
          : {}),
        ...(Object.keys(sceneRouting.inTransit).length > 0
          ? { inTransit: sceneRouting.inTransit }
          : {}),
        ...(skipsInteriorBackfill(sceneSignal) ? { skipInteriorBackfill: true } : {}),
      };
      let containment: ContainmentEvaluation | undefined;
      try {
        const mention = mentionIdentity(prepared.target.content);
        const projected = applyDecisionAnswers(prepared.baseState, {
          answers,
          plan: built.plan,
          variants: prepared.variants,
          world: prepared.world,
          settings: prepared.settings,
          locationBestSimilarity: bestSimilarityByEntity,
          ...(prepared.aliasTable ? { aliasTable: prepared.aliasTable } : {}),
          ...(Object.keys(moveDispositions).length > 0 ? { moveDispositions } : {}),
          ...(Object.keys(forcedMoves).length > 0
            ? { forcedMoves }
            : {}),
          ...(Object.keys(sceneRouting.inTransit).length > 0
            ? { inTransit: sceneRouting.inTransit }
            : {}),
          turnIndex: prepared.turnIndex,
          sourceText: sceneSignal.sourceText ?? prepared.recentText.slice(-240),
          mention: mention.mention,
          mentionHash: mention.mentionHash,
        });
        const movedEntityIds = acceptedMovedEntityIds(
          prepared.baseState,
          projected.state,
          built.plan,
          answers,
          prepared.settings,
        ).filter((entityId) => {
          const destination = projected.state.entities[entityId];
          if (!destination?.slotId || !destination.roomId) return false;
          return Boolean(
            prepared.variants[destination.slotId]?.rooms.some(
              (room) => room.id === destination.roomId,
            ),
          );
        });
        if (movedEntityIds.length > 0) {
          try {
            const destination = buildDestinationContainmentQuestions({
              state: projected.state,
              variants: prepared.variants,
              world: prepared.world,
              movedEntityIds,
              activeSpeakerId: prepared.activeSpeakerId,
              settings: prepared.settings,
              query,
              recentText: prepared.recentText,
              scores,
              ...(prepared.aliasTable ? { aliasTable: prepared.aliasTable } : {}),
            });
            destination.built.state = fitDecisionState(
              destination.built.state,
              DECISION_STATE_CHAR_BUDGET,
            );
            const passTwoPayload = this.decisionPayloadStats(destination.built);
            containment = await this.evaluateContainmentPass({
              prepared,
              connectionId: decisionResolution.connection.id,
              fallbackModel: model,
              movedEntityIds,
              built: destination.built,
              skipped: destination.skipped,
            });
            if (containment) containment.payload = passTwoPayload;
          } catch (error) {
            containment = {
              movedEntityIds,
              attempted: false,
              skipped: [],
              latencyMs: 0,
              batchCount: 0,
              questions: 0,
              failure: {
                outcome: "error",
                error: `Pass 2 preparation failed: ${
                  error instanceof Error ? error.message : String(error)
                }`,
              },
            };
          }
        }
      } catch (error) {
        containment = {
          movedEntityIds: [],
          attempted: false,
          skipped: [],
          latencyMs: 0,
          batchCount: 0,
          questions: 0,
          failure: {
            outcome: "error",
            error: `Pass 2 preparation failed: ${
              error instanceof Error ? error.message : String(error)
            }`,
          },
        };
      }
      if (containment) passOneEvaluation.containment = containment;
      return {
        evaluation: passOneEvaluation,
      };
    } catch (error) {
      const aborted = controller.signal.aborted;
      return {
        failure: {
          outcome: aborted ? "timeout" : "error",
          error: aborted
            ? decisionTimeoutMessage(deadline)
            : error instanceof Error
              ? error.message
              : String(error),
        },
      };
    } finally {
      clearTimeout(timer);
      if (Date.now() - started > deadline) controller.abort();
    }
  }

  private passTwoGuard(prepared: PreparedDecision): DecisionPassGuard {
    return {
      chatId: prepared.chatId,
      messageId: prepared.target.messageId,
      swipeId: prepared.target.swipeId,
      contentHash: prepared.target.contentHash,
      startRevision: prepared.startRevision,
      mode: prepared.mode,
    };
  }

  /**
   * Pass 2 keeps the same turn guard as Pass 1 and remains outside KeyedQueue.
   * `startRevision` identifies the attempt; entity-level edits are preserved at
   * commit by diffing the current state, so a revision bump does not by itself
   * discard a still-current turn.
   */
  private async turnGuardCurrent(guard: DecisionPassGuard): Promise<boolean> {
    try {
      const spine = await readChatSpine(guard.chatId);
      if (guard.mode === "auto" && spine.tipKey !== `${guard.messageId}:${guard.swipeId}`) {
        return false;
      }
      const message = spine.messages.find((candidate) => candidate.id === guard.messageId);
      if (!message) return false;
      const current = this.decisionTargetForMessage(message, guard.swipeId);
      return current.contentHash === guard.contentHash;
    } catch {
      return false;
    }
  }

  private async evaluateContainmentPass(args: {
    prepared: PreparedDecision;
    connectionId: string;
    fallbackModel: string;
    movedEntityIds: string[];
    built: BuiltDecisionQuestions;
    skipped: Array<{ entityId: string; reason: string }>;
  }): Promise<ContainmentEvaluation> {
    const base: ContainmentEvaluation = {
      movedEntityIds: args.movedEntityIds,
      attempted: false,
      skipped: args.skipped,
      latencyMs: 0,
      batchCount: 0,
      questions: args.built.plan.order.length,
      plan: args.built.plan,
    };
    if (args.built.plan.order.length === 0) return base;
    if (!(await this.turnGuardCurrent(this.passTwoGuard(args.prepared)))) return base;

    const started = Date.now();
    const deadline = passTwoDeadlineMs();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), deadline);
    const batches = splitDecisionBatches(
      args.built,
      args.prepared.settings.maxQuestionsPerBatch,
    );
    const answers: Record<string, DecisionAnswer> = {};
    let batchAttempts = 0;
    let model = args.fallbackModel;
    const usage: NonNullable<SyncReport["usage"]> = {};
    const batchTelemetry: DecisionBatchTelemetry[] = [];
    try {
      for (const [index, batch] of batches.entries()) {
        batchAttempts += 1;
        const batchStarted = Date.now();
        const result = await evaluateDecision(
          args.prepared.userId,
          args.connectionId,
          args.built.state,
          batch.questions,
          controller.signal,
        );
        for (const key of batch.keys) {
          if (!(key in result.answers)) {
            throw new Error(`Pass 2 response is missing an answer for ${key}.`);
          }
        }
        Object.assign(answers, result.answers);
        model = result.model || model;
        accumulateUsage(usage, result.usage);
        batchTelemetry.push({
          index,
          latencyMs: Date.now() - batchStarted,
          questions: batch.keys.length,
          ...(typeof result.usage?.input_tokens === "number"
            ? { inputTokens: result.usage.input_tokens }
            : {}),
          ...(typeof result.usage?.output_tokens === "number"
            ? { outputTokens: result.usage.output_tokens }
            : {}),
        });
      }
      return {
        ...base,
        attempted: true,
        model,
        usage: Object.keys(usage).length > 0 ? usage : undefined,
        latencyMs: Date.now() - started,
        batchCount: batches.length,
        batches: batchTelemetry,
        answers,
      };
    } catch (error) {
      const aborted = controller.signal.aborted;
      return {
        ...base,
        attempted: true,
        latencyMs: Date.now() - started,
        batchCount: batchAttempts,
        failure: {
          outcome: aborted ? "timeout" : "error",
          error: aborted
            ? `Pass 2 timed out at ${formatDeadlineMs(deadline)}`
            : `Pass 2 failed: ${error instanceof Error ? error.message : String(error)}`,
        },
      };
    } finally {
      clearTimeout(timer);
    }
  }

  private async applyPreparedDecision(
    prepared: PreparedDecision,
    evaluation: DecisionEvaluation,
  ): Promise<{ notice: Notice; pendingForAuto?: PendingAutoGeneration }> {
    const result = await this.queue.run(prepared.userId, async () => {
      const cached = await this.loadForMutation(prepared.userId, prepared.chatId);
      if (cached.viewMode !== "chat" || !cached.world) {
        return { notice: { message: "This chat is no longer bound to a world.", level: "warn" } as Notice };
      }
      let spine: Awaited<ReturnType<typeof readChatSpine>>;
      try {
        spine = await readChatSpine(prepared.chatId);
      } catch {
        return { notice: { message: "The chat messages could not be read.", level: "warn" } as Notice };
      }
      const message = spine.messages.find((candidate) => candidate.id === prepared.target.messageId);
      const currentTarget = message
        ? this.decisionTargetForMessage(message, prepared.target.swipeId)
        : null;
      const activeTip = prepared.mode === "auto"
        ? cached.tipKey === prepared.target.key &&
          currentTarget?.contentHash === prepared.target.contentHash
        : currentTarget?.contentHash === prepared.target.contentHash;
      if (!currentTarget || !activeTip) {
        const report: SyncReport = {
          at: Date.now(),
          messageId: prepared.target.messageId,
          swipeId: prepared.target.swipeId,
          contentHash: prepared.target.contentHash,
          model: evaluation.model,
          usage: evaluation.usage,
          latencyMs: evaluation.latencyMs,
          batchCount: evaluation.batchCount,
          outcome: "superseded",
          applied: 0,
          skipped: 0,
          skippedManual: 0,
          unmapped: 0,
          error: "The chat moved to a different turn while the call was in flight.",
        };
        this.recordDiagnostic(prepared.userId, prepared.chatId, {
          timestamp: report.at,
          model: evaluation.model,
          batchCount: evaluation.batchCount,
          latencyMs: evaluation.latencyMs,
          ...(evaluation.usage ? { usage: evaluation.usage } : {}),
          ...(prepared.dryRun ? { dryRun: true } : {}),
          pass: 1,
          outcome: report.outcome,
          questions: [],
        });
        if (prepared.dryRun) {
          return {
            notice: {
              message: "Dry run discarded: the chat moved to a different turn.",
              level: "warn",
            } as Notice,
          };
        }
        const nextDoc: ChatDocument = {
          ...cached.doc,
          revision: cached.doc.revision + 1,
          lastSync: report,
          processedTurns: {
            ...(cached.doc.processedTurns ?? {}),
            [prepared.dedupeKey]: {
              contentHash: prepared.target.contentHash,
              messageId: prepared.target.messageId,
              swipeId: prepared.target.swipeId,
              at: Date.now(),
              outcome: "superseded",
            },
          },
        };
        cached.doc = nextDoc;
        cached.state = materializeChat(nextDoc, cached.activeKeys);
        await this.persistChatAndBroadcast(prepared.userId, cached);
        return {
          notice: {
            message: "Turn superseded; the in-flight decision was discarded.",
            level: "warn",
          } as Notice,
        };
      }

      const docWithoutDecision: ChatDocument = {
        ...cached.doc,
        journal: cached.doc.journal.filter(
          (entry) => !(entry.source === "decision" && entry.key === prepared.target.key),
        ),
      };
      const currentBase = materializeChat(docWithoutDecision, cached.activeKeys);
      const blockedEntityIds = new Set<string>();
      const entityIds = new Set([
        ...Object.keys(prepared.baseState.entities),
        ...Object.keys(currentBase.entities),
      ]);
      for (const id of entityIds) {
        if (
          JSON.stringify(prepared.baseState.entities[id] ?? null) !==
          JSON.stringify(currentBase.entities[id] ?? null)
        ) {
          blockedEntityIds.add(id);
        }
      }
      const blockedRoomKeys = new Set<string>();
      const flagKeys = new Set([
        ...Object.keys(prepared.baseState.roomFlags),
        ...Object.keys(currentBase.roomFlags),
      ]);
      for (const key of flagKeys) {
        if (
          JSON.stringify(prepared.baseState.roomFlags[key] ?? null) !==
          JSON.stringify(currentBase.roomFlags[key] ?? null)
        ) {
          blockedRoomKeys.add(key);
        }
      }
      const mention = mentionIdentity(prepared.target.content);
      const applied = applyDecisionAnswers(currentBase, {
        answers: evaluation.answers,
        plan: evaluation.plan,
        variants: cached.variants,
        world: cached.world,
        settings: cached.settings,
        blockedEntityIds,
        blockedRoomKeys,
        locationBestSimilarity: evaluation.bestSimilarityByEntity,
        ...(prepared.aliasTable ? { aliasTable: prepared.aliasTable } : {}),
        ...(evaluation.moveDispositions
          ? { moveDispositions: evaluation.moveDispositions }
          : {}),
        ...(evaluation.forcedMoves ? { forcedMoves: evaluation.forcedMoves } : {}),
        ...(evaluation.inTransit ? { inTransit: evaluation.inTransit } : {}),
        turnIndex: prepared.turnIndex,
        sourceText: evaluation.moveDispositions
          ? Object.values(evaluation.moveDispositions)[0]?.sourceText
          : undefined,
        mention: mention.mention,
        mentionHash: mention.mentionHash,
      });

      const containment = evaluation.containment;
      const passOneMovedIds = new Set<string>();
      const passTwoSkipReasons = new Map<string, string>();
      let containmentApplied: ApplyDecisionResult | null = null;
      let passTwoOutcomes: ApplyDecisionResult["questionOutcomes"] = {};
      if (containment) {
        for (const entityId of containment.movedEntityIds) {
          const before = currentBase.entities[entityId];
          const after = applied.state.entities[entityId];
          if (!before || !after) continue;
          if (
            before.locationId !== after.locationId ||
            before.slotId !== after.slotId ||
            before.roomId !== after.roomId
          ) {
            passOneMovedIds.add(entityId);
          }
        }
        const skipBefore = new Map(
          containment.skipped.map((item) => [item.entityId, item.reason]),
        );
        for (const entityId of containment.movedEntityIds) {
          if (!passOneMovedIds.has(entityId)) continue;
          if (skipBefore.has(entityId)) {
            passTwoSkipReasons.set(entityId, skipBefore.get(entityId)!);
          } else if (containment.failure) {
            passTwoSkipReasons.set(entityId, containment.failure.error);
          }
        }
        if (
          containment.attempted &&
          !containment.failure &&
          containment.plan &&
          containment.answers
        ) {
          const applicable = new Set<string>();
          for (const entityId of containment.movedEntityIds) {
            if (!passOneMovedIds.has(entityId) || skipBefore.has(entityId)) continue;
            if (
              containment.plan.meta[`parent:${entityId}`] ||
              containment.plan.meta[`relation:${entityId}`]
            ) {
              applicable.add(entityId);
            }
          }
          if (applicable.size > 0) {
            const filteredPlan = filterDecisionPlan(containment.plan, applicable);
            const filteredAnswers: Record<string, DecisionAnswer> = {};
            for (const key of filteredPlan.order) {
              const answer = containment.answers[key];
              if (answer) filteredAnswers[key] = answer;
            }
            containmentApplied = applyDecisionAnswers(applied.state, {
              answers: filteredAnswers,
              plan: filteredPlan,
              variants: cached.variants,
              world: cached.world,
              settings: cached.settings,
              blockedEntityIds,
              locationBestSimilarity: evaluation.bestSimilarityByEntity,
              ...(prepared.aliasTable ? { aliasTable: prepared.aliasTable } : {}),
              mention: mention.mention,
              mentionHash: mention.mentionHash,
            });
            passTwoOutcomes = containmentApplied.questionOutcomes;
            for (const entityId of applicable) {
              const reason = unresolvedContainmentReason(passTwoOutcomes, entityId);
              if (reason) passTwoSkipReasons.set(entityId, reason);
            }
          }
        }
      }
      const containmentSkipped = [...passTwoSkipReasons.entries()].map(
        ([entityId, reason]) => {
          const name =
            prepared.baseState.entities[entityId]?.name ??
            currentBase.entities[entityId]?.name ??
            entityId;
          return `${name}: ${reason}`;
        },
      );
      const appliedEntities = new Set([
        ...applied.appliedEntities,
        ...(containmentApplied?.appliedEntities ?? []),
      ]);
      const appliedFlags = applied.appliedFlags;
      const skippedManual =
        applied.skippedManual + (containmentApplied?.skippedManual ?? 0);
      const skippedLowConfidence =
        applied.skippedLowConfidence +
        (containmentApplied?.skippedLowConfidence ?? 0);
      const skippedInvalid = [
        ...applied.skippedInvalid,
        ...(containmentApplied?.skippedInvalid ?? []),
      ];
      const finalState = containmentApplied?.state ?? applied.state;
      const appliedCount = appliedEntities.size + appliedFlags.length;
      // An active character physically arriving at an already-mapped place
      // that has no interior yet is a stronger signal than a retrospective
      // mention. A same-room/no-move turn never qualifies.
      const arrivalLocationId = evaluation.skipInteriorBackfill
        ? undefined
        : this.missingInteriorArrival(
            cached.world,
            currentBase,
            finalState,
            prepared.activeSpeakerId,
          );

      const existingPending = [...(cached.doc.pendingUnmapped ?? [])];
      const newPending: PendingUnmapped[] = [];
      for (const candidate of applied.unmapped) {
        if (
          existingPending.some(
            (pending) =>
              pending.mentionHash === candidate.mentionHash ||
              (pending.kind === candidate.kind && pending.mention === candidate.mention),
          )
        ) {
          continue;
        }
        const pending: PendingUnmapped = {
          id: `unmapped_${candidate.mentionHash}_${candidate.kind}`,
          kind: candidate.kind,
          mention: candidate.mention,
          mentionHash: candidate.mentionHash,
          createdAt: Date.now(),
          messageId: prepared.target.messageId,
          swipeId: prepared.target.swipeId,
        };
        existingPending.push(pending);
        newPending.push(pending);
      }

      // Persist low-confidence containment skips as one-click choices instead
      // of leaving them only in the ephemeral lastSync string.
      const suggestionByEntity = new Map(
        (cached.doc.containmentSuggestions ?? []).map((suggestion) => [
          suggestion.entityId,
          suggestion,
        ]),
      );
      for (const entityId of containment?.movedEntityIds ?? []) {
        const reason = passTwoSkipReasons.get(entityId);
        if (!reason) continue;
        const entity = finalState.entities[entityId];
        if (!entity?.slotId || !entity.roomId) continue;
        const variant = cached.variants[entity.slotId];
        if (!variant) continue;
        const anchorIds = variant.anchors
          .filter((anchor) => anchor.roomId === entity.roomId)
          .map((anchor) => anchor.id);
        if (anchorIds.length === 0) continue;
        suggestionByEntity.set(entityId, {
          id: `containment_${entityId}_${entity.roomId}`,
          entityId,
          name: entity.name,
          slotId: entity.slotId,
          roomId: entity.roomId,
          locationId: entity.locationId,
          anchorIds,
          messageId: prepared.target.messageId,
          createdAt: Date.now(),
        });
      }

      let nextDoc: ChatDocument = {
        ...docWithoutDecision,
        pendingUnmapped: existingPending,
        containmentSuggestions: [...suggestionByEntity.values()],
      };
      let journalEntryId: string | undefined;
      if (appliedCount > 0) {
        const appended = appendEntry(nextDoc, {
          key: prepared.target.key,
          source: "decision",
          before: currentBase,
          after: finalState,
          messageId: prepared.target.messageId,
          swipeId: prepared.target.swipeId,
          contentHash: prepared.target.contentHash,
          label: `decision: ${appliedEntities.size} move(s), ${appliedFlags.length} flag(s)`,
        });
        nextDoc = appended.doc;
        journalEntryId = appended.entry.id;
      }
      const outcome: TurnOutcome = appliedCount > 0 ? "applied" : "noop";
      const totalUsage = mergeUsage(evaluation.usage, containment?.usage);
      const totalLatencyMs = evaluation.latencyMs + (containment?.latencyMs ?? 0);
      const totalBatchCount =
        evaluation.batchCount + (containment?.attempted ? containment.batchCount : 0);
      const report: SyncReport = {
        at: Date.now(),
        messageId: prepared.target.messageId,
        swipeId: prepared.target.swipeId,
        contentHash: prepared.target.contentHash,
        model: evaluation.model,
        usage: totalUsage,
        latencyMs: totalLatencyMs,
        batchCount: totalBatchCount,
        outcome,
        applied: appliedCount,
        skipped: skippedManual + skippedLowConfidence + skippedInvalid.length,
        skippedManual,
        unmapped: newPending.length,
        ...(evaluation.payload ? { payload: evaluation.payload } : {}),
        ...(containmentSkipped.length > 0 ? { containmentSkipped } : {}),
        ...(skippedInvalid.length > 0
          ? { error: `invariants: ${skippedInvalid.join("; ")}` }
          : {}),
      };
      const recordRunDiagnostics = (timestamp: number): void => {
        this.recordDiagnostic(prepared.userId, prepared.chatId, {
          timestamp,
          model: evaluation.model,
          batchCount: evaluation.batchCount,
          latencyMs: evaluation.latencyMs,
          ...(evaluation.usage ? { usage: evaluation.usage } : {}),
          ...(prepared.dryRun ? { dryRun: true } : {}),
          pass: 1,
          outcome: report.outcome,
          questions: buildQuestionDiagnostics(evaluation, applied.questionOutcomes),
          ...(evaluation.batches ? { batches: evaluation.batches } : {}),
          ...(evaluation.payload ? { payload: evaluation.payload } : {}),
          ...(containmentSkipped.length > 0 ? { containmentSkipped } : {}),
        });
        if (!containment?.attempted || !containment.plan) return;
        const passTwoOutcomeMap: ApplyDecisionResult["questionOutcomes"] = {};
        if (containment.failure) {
          for (const key of containment.plan.order) {
            passTwoOutcomeMap[key] = {
              outcome: "skipped",
              reason: containment.failure.error,
            };
          }
        } else {
          for (const key of containment.plan.order) {
            const appliedOutcome = passTwoOutcomes[key];
            if (appliedOutcome) {
              passTwoOutcomeMap[key] = appliedOutcome;
              continue;
            }
            const entityId = containment.plan.meta[key]?.entityId;
            if (entityId && blockedEntityIds.has(entityId)) {
              passTwoOutcomeMap[key] = {
                outcome: "manual",
                reason: "Entity changed manually while Pass 2 was in flight.",
              };
            } else {
              passTwoOutcomeMap[key] = {
                outcome: "skipped",
                reason: "Pass 2 was not applied to this entity.",
              };
            }
          }
        }
        const passTwoAppliedAny = Boolean(
          containmentApplied && containmentApplied.appliedEntities.length > 0,
        );
        const passTwoOutcome: TurnOutcome | "skipped" = containment.failure
          ? containment.failure.outcome
          : passTwoAppliedAny
            ? "applied"
            : "noop";
        this.recordDiagnostic(prepared.userId, prepared.chatId, {
          timestamp,
          model: containment.model || evaluation.model,
          batchCount: containment.batchCount,
          latencyMs: containment.latencyMs,
          ...(containment.usage ? { usage: containment.usage } : {}),
          ...(prepared.dryRun ? { dryRun: true } : {}),
          pass: 2,
          outcome: passTwoOutcome,
          questions: buildQuestionDiagnostics(
            { plan: containment.plan, answers: containment.answers ?? {} },
            passTwoOutcomeMap,
          ),
          ...(containment.batches ? { batches: containment.batches } : {}),
          ...(containment.payload ? { payload: containment.payload } : {}),
        });
      };
      const containmentClause =
        containmentSkipped.length > 0
          ? `; containment skipped (${containmentSkipped.join("; ")})`
          : "";
      if (prepared.dryRun) {
        recordRunDiagnostics(report.at);
        return {
          notice: {
            message: `Dry run: would apply ${appliedCount}, skip ${skippedManual} manual, ${skippedLowConfidence} low-confidence${
              newPending.length ? `, ${newPending.length} unmapped` : ""
            }${containmentClause}. No journal or state was changed.`,
            level: "info",
          } as Notice,
        };
      }
      const processed: ProcessedTurn = {
        contentHash: prepared.target.contentHash,
        messageId: prepared.target.messageId,
        swipeId: prepared.target.swipeId,
        turnIndex: prepared.turnIndex,
        at: Date.now(),
        outcome,
        ...(journalEntryId ? { journalEntryId } : {}),
      };
      let pendingForAuto: PendingAutoGeneration | undefined;
      let autoGenerationAt = cached.doc.lastAutoGenerationAt;
      if (newPending.length > 0 || arrivalLocationId) {
        const lastAuto =
          cached.doc.lastAutoGenerationAt ?? this.autoGenerationAt.get(prepared.chatId);
        if (autoGenerationAllowed(cached.settings, lastAuto)) {
          autoGenerationAt = Date.now();
          this.autoGenerationAt.set(prepared.chatId, autoGenerationAt);
          // One automatic call per cooldown window; everything else stays in
          // pendingUnmapped (visible in autoGeneration.queued) for the user.
          pendingForAuto = arrivalLocationId
            ? { interiorLocationId: arrivalLocationId }
            : { pending: newPending[0]! };
        }
      }
      nextDoc = {
        ...nextDoc,
        revision: cached.doc.revision + 1,
        lastSync: report,
        rerouteTargets: (nextDoc.rerouteTargets ?? []).filter(
          (target) =>
            !(
              target.messageId === prepared.target.messageId &&
              target.swipeId === prepared.target.swipeId
            ),
        ),
        ...(autoGenerationAt !== undefined ? { lastAutoGenerationAt: autoGenerationAt } : {}),
        processedTurns: {
          ...(nextDoc.processedTurns ?? {}),
          [prepared.dedupeKey]: processed,
        },
      };
      // Bounded branching-history checkpoint after this turn; the ring cap
      // keeps chat JSON small even for very long chats.
      nextDoc = recordTurnCheckpoint(nextDoc, {
        key: prepared.target.key,
        turnIndex: prepared.turnIndex,
        messageHash: prepared.target.contentHash,
        state: finalState,
      });
      cached.doc = nextDoc;
      cached.state = materializeChat(nextDoc, cached.activeKeys);
      await this.persistChatAndBroadcast(prepared.userId, cached);
      recordRunDiagnostics(report.at);
      const summary = `Sync: ${appliedCount} applied, ${
        skippedManual
      } skipped manual, ${skippedLowConfidence} low-confidence${
        newPending.length ? `, ${newPending.length} unmapped` : ""
      }${containmentClause}.`;
      return {
        notice: { message: summary, level: appliedCount > 0 ? "ok" : "info" } as Notice,
        pendingForAuto,
      };
    });
    if (result.pendingForAuto && prepared.settings.autoGenerateUnmapped) {
      void this.autoGenerateFromPending(
        prepared.userId,
        prepared.chatId,
        result.pendingForAuto,
      );
    }
    return result;
  }

  private async recordDecisionFailure(
    prepared: PreparedDecision,
    outcome: TurnOutcome,
    error: string,
  ): Promise<void> {
    await this.queue.run(prepared.userId, async () => {
      const cached = await this.loadForMutation(prepared.userId, prepared.chatId);
      const report: SyncReport = {
        at: Date.now(),
        messageId: prepared.target.messageId,
        swipeId: prepared.target.swipeId,
        contentHash: prepared.target.contentHash,
        latencyMs: 0,
        batchCount: 0,
        outcome,
        applied: 0,
        skipped: 0,
        skippedManual: 0,
        unmapped: 0,
        error,
      };
      this.recordDiagnostic(prepared.userId, prepared.chatId, {
        timestamp: report.at,
        model: "",
        batchCount: 0,
        latencyMs: 0,
        pass: 1,
        outcome,
        questions: [],
      });
      const shouldMark = outcome !== "disabled" && outcome !== "unconfigured";
      const nextDoc: ChatDocument = {
        ...cached.doc,
        revision: cached.doc.revision + 1,
        lastSync: report,
        ...(shouldMark
          ? {
              processedTurns: {
                ...(cached.doc.processedTurns ?? {}),
                [prepared.dedupeKey]: {
                  contentHash: prepared.target.contentHash,
                  messageId: prepared.target.messageId,
                  swipeId: prepared.target.swipeId,
                  at: Date.now(),
                  outcome,
                },
              },
            }
          : {}),
      };
      cached.doc = nextDoc;
      cached.state = materializeChat(nextDoc, cached.activeKeys);
      await this.persistChatAndBroadcast(prepared.userId, cached);
    });
  }

  /** A dry-run failure records only the in-memory diagnostic, never a doc. */
  private recordDecisionFailureDiagnostic(
    prepared: PreparedDecision,
    outcome: TurnOutcome,
    error: string,
    dryRun: boolean,
  ): void {
    this.recordDiagnostic(prepared.userId, prepared.chatId, {
      timestamp: Date.now(),
      model: "",
      batchCount: 0,
      latencyMs: 0,
      ...(dryRun ? { dryRun: true } : {}),
      pass: 1,
      outcome,
      questions: [],
    });
    void error;
  }

  async handleGenerationEnded(
    userId: string | undefined,
    payload: { chatId?: string; messageId?: string; error?: string; generationType?: string },
  ): Promise<void> {
    const owner = this.userIdOrLast(userId);
    if (!owner || payload.error || !payload.messageId || !payload.chatId) return;
    const outcome = await this.prepareDecisionRun(owner, payload.chatId, {
      mode: "auto",
      force: false,
      messageId: payload.messageId,
      generationType: payload.generationType,
    });
    if (!outcome.prepared) return;
    const prepared = outcome.prepared;
    try {
      const evaluation = await this.evaluatePreparedDecision(prepared);
      if (!evaluation.evaluation) {
        const failure = evaluation.failure ?? { outcome: "error" as const, error: "Decision evaluation failed." };
        if (failure.outcome === "disabled" || failure.outcome === "unconfigured") {
          return;
        }
        await this.recordDecisionFailure(prepared, failure.outcome, failure.error);
        this.sendStatus(
          owner,
          failure.outcome === "timeout"
            ? failure.error
            : `Decision sync: ${failure.error}`,
          "warn",
          prepared.chatId,
        );
        return;
      }
      const applied = await this.applyPreparedDecision(prepared, evaluation.evaluation);
      this.sendStatus(owner, applied.notice.message, applied.notice.level, prepared.chatId);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      await this.recordDecisionFailure(prepared, "error", message).catch(() => undefined);
      this.sendStatus(owner, `Decision sync failed: ${message}`, "warn", prepared.chatId);
    } finally {
      this.inflightTurns.delete(prepared.inflightKey);
    }
  }

  private async autoGenerateFromPending(
    userId: string,
    chatId: string,
    task: PendingAutoGeneration,
  ): Promise<void> {
    if (task.interiorLocationId) {
      await this.handleGenerateInterior(
        userId,
        {
          type: "generate_interior",
          chatId,
          locationId: task.interiorLocationId,
          sizeTier: "quick",
        },
        undefined,
        true,
      );
      return;
    }
    const pending = task.pending;
    if (!pending) return;
    if (pending.kind === "room") {
      const cached = this.cache.get(this.key(userId, chatId));
      const slotId = Object.keys(cached?.state.activeVariants ?? {})[0];
      if (!cached || !slotId) return;
      await this.handleGenerateVariant(
        userId,
        {
          type: "generate_variant",
          chatId,
          slotId,
          brief: pending.mention,
          pendingId: pending.id,
        },
        undefined,
        true,
      );
      return;
    }
    await this.handleGenerateLocation(
      userId,
      {
        type: "generate_location",
        chatId,
        brief: pending.mention,
        pendingId: pending.id,
      },
      undefined,
      true,
    );
  }

  /**
   * Return the first location an active main-ensemble character physically
   * arrived at this turn, when that mapped location still lacks an interior.
   * A character already at the location does not qualify: that filters out
   * passing retrospective mentions and ordinary same-room turns.
   */
  private missingInteriorArrival(
    world: WorldDef | null,
    before: ChatRuntimeState,
    after: ChatRuntimeState,
    activeSpeakerId: string | null,
  ): string | undefined {
    if (!world) return undefined;
    for (const entity of Object.values(after.entities)) {
      if (entity.archived) continue;
      // Scene-cuts and transit scenes are not physical arrivals at an
      // intermediate pin; never auto-generate an interior for them.
      if (entity.inTransit) continue;
      const reason = entity.lastMoveTrace?.reason;
      if (reason === "scene_cut" || reason === "in_transit") continue;
      if (entity.tier !== "main_ensemble" && entity.id !== activeSpeakerId) continue;
      const previous = before.entities[entity.id];
      if (!previous) continue;
      if (previous.locationId === entity.locationId) continue;
      const location = world.locations.find(
        (candidate) => candidate.id === entity.locationId,
      );
      if (!location || location.slotId) continue;
      return location.id;
    }
    return undefined;
  }

  private async handleUpdateSettings(
    userId: string,
    request: Extract<FrontendRequest, { type: "update_settings" }>,
    frontendSessionId?: string,
  ): Promise<void> {
    const current = await this.settingsFor(userId);
    const patch =
      request.settings && typeof request.settings === "object"
        ? (request.settings as Record<string, unknown>)
        : {};
    const next = await this.saveSettings(userId, {
      ...current,
      ...patch,
      thresholds: {
        ...current.thresholds,
        ...((patch.thresholds as Record<string, unknown> | undefined) ?? {}),
      },
    });
    for (const [key, cached] of this.cache.entries()) {
      if (key.startsWith(`${userId}\u0000`)) cached.settings = next;
    }
    if (request.chatId) {
      try {
        const cached = await this.loadForMutation(userId, request.chatId);
        await this.sendState(userId, request.requestId, frontendSessionId, cached, {
          message: "Settings saved.",
          level: "ok",
        });
        return;
      } catch {
        // Fall through to a status response if the chat disappeared.
      }
    }
    this.send(
      userId,
      {
        type: "status",
        requestId: request.requestId,
        message: "Settings saved.",
        level: "ok",
      },
      frontendSessionId,
    );
  }

  private async handleAttachWorld(
    userId: string,
    request: Extract<FrontendRequest, { type: "attach_world" }>,
    frontendSessionId?: string,
  ): Promise<void> {
    try {
      await this.queue.run(userId, async () => {
        const cached = await this.loadForMutation(userId, request.chatId);
        if (cached.viewMode === "demo") {
          this.sendError(userId, request.requestId, frontendSessionId, "BAD_REQUEST", "The demo scene cannot be rebound.");
          return;
        }
        const chat = cached.hostChat ?? (await host().chats.get(request.chatId, userId));
        if (!chat) {
          this.sendError(userId, request.requestId, frontendSessionId, "CHAT_NOT_FOUND", "The chat was not found.");
          return;
        }
        let world: WorldDef | null;
        if (request.source === "starter") {
          world = createStarterWorld();
        } else {
          if (!request.worldId) {
            this.sendError(userId, request.requestId, frontendSessionId, "BAD_REQUEST", "Choose a world to attach.");
            return;
          }
          world = await readWorld(userId, request.worldId);
        }
        if (!world) {
          this.sendError(userId, request.requestId, frontendSessionId, "WORLD_NOT_FOUND", "The world was not found.");
          return;
        }
        const location = world.locations.find((candidate) => candidate.slotId);
        const slotId = location?.slotId;
        let variant: VariantDef | null = null;
        if (!slotId) {
          // Macro-only worlds attach without an interior. The first interior
          // is generated on demand when the user enters a place.
        } else if (world.id === STARTER_WORLD_ID && slotId === STARTER_SLOT_ID) {
          variant = (await readVariant(userId, world.id, slotId, STARTER_LOFT_ID)) ?? createLoftVariant();
          const studio = (await readVariant(userId, world.id, slotId, STARTER_STUDIO_ID)) ?? createStudioVariant();
          await writeVariant(userId, world.id, studio);
          if (!variant) variant = studio;
          await writeVariant(userId, world.id, variant);
        } else {
          const summaries = await listVariantSummaries(userId, world.id, slotId);
          if (summaries.length === 0) {
            this.sendError(userId, request.requestId, frontendSessionId, "NO_VARIANT", "This world has no variant for its first location.");
            return;
          }
          variant = await readVariant(userId, world.id, slotId, summaries[0]!.id);
        }
        if (slotId && !variant) {
          this.sendError(userId, request.requestId, frontendSessionId, "NO_VARIANT", "The starter variant could not be loaded.");
          return;
        }
        let messages: ChatGetMessageDTO[] = [];
        try {
          messages = (await readChatSpine(request.chatId)).messages;
        } catch {
          messages = [];
        }
        const state = await buildBoundState(
          chat,
          messages,
          world,
          slotId && variant ? { [slotId]: variant } : {},
          userId,
        );
        const nextDoc = createChatDocument(request.chatId, state);
        nextDoc.revision = cached.doc.revision + 1;
        await writeChat(userId, nextDoc);
        const loaded = await this.loadContextInternal(userId, request.chatId, "chat", request.chatId, true);
        if (!loaded) throw new Error("The attached chat could not be reloaded.");
        await this.sendState(userId, request.requestId, frontendSessionId, loaded, {
          message: `Attached ${world.name}.`,
          level: "ok",
        });
      });
    } catch (error) {
      this.sendError(
        userId,
        request.requestId,
        frontendSessionId,
        "ATTACH_FAILED",
        error instanceof Error ? error.message : String(error),
      );
    }
  }

  private async handleRestoreWorld(
    userId: string,
    request: Extract<FrontendRequest, { type: "restore_world" }>,
    frontendSessionId?: string,
  ): Promise<void> {
    const entry = this.worldTrash.get(request.trashId);
    if (!entry) {
      this.sendError(
        userId,
        request.requestId,
        frontendSessionId,
        "RESTORE_EXPIRED",
        "That deletion can no longer be undone. Delete and undo windows last 15 minutes.",
      );
      return;
    }
    try {
      await restoreWorldBackup(userId, entry.backup);
      this.worldTrash.delete(request.trashId);
      this.cache.delete(this.key(userId, request.chatId));
      await this.handleAttachWorld(
        userId,
        {
          type: "attach_world",
          requestId: request.requestId,
          chatId: request.chatId,
          worldId: entry.backup.worldId,
          source: "existing",
        },
        frontendSessionId,
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.sendError(userId, request.requestId, frontendSessionId, "RESTORE_FAILED", message);
    }
  }

  private async handleDeleteWorld(
    userId: string,
    request: Extract<FrontendRequest, { type: "delete_world" }>,
    frontendSessionId?: string,
  ): Promise<void> {
    try {
      const cached = await this.loadForMutation(userId, request.chatId);
      if (cached.viewMode === "demo") {
        this.sendError(
          userId,
          request.requestId,
          frontendSessionId,
          "BAD_REQUEST",
          "The demo scene cannot delete worlds.",
        );
        return;
      }
      if (cached.doc.revision !== request.baseRevision) {
        await this.rejectStale(userId, request.requestId, frontendSessionId, cached);
        return;
      }
      if (!cached.doc.worldId || cached.doc.worldId !== request.worldId || !cached.world) {
        this.sendError(
          userId,
          request.requestId,
          frontendSessionId,
          "WORLD_MISMATCH",
          "That world is not the current chat's world.",
        );
        return;
      }
      if (request.worldId === STARTER_WORLD_ID) {
        this.sendError(
          userId,
          request.requestId,
          frontendSessionId,
          "PROTECTED_WORLD",
          "The Harbor Row starter world cannot be deleted.",
        );
        return;
      }

      const worldName = cached.world.name;
      // Keep a short-lived copy so an accidental Delete can be undone.
      let trashId: string | null = null;
      try {
        const backup = await backupWorld(userId, request.worldId);
        trashId = `trash_${Date.now().toString(36)}`;
        this.worldTrash.set(trashId, { backup, at: Date.now(), name: worldName });
        const cutoff = Date.now() - 15 * 60_000;
        for (const [key, entry] of this.worldTrash) {
          if (entry.at < cutoff) this.worldTrash.delete(key);
        }
      } catch {
        trashId = null;
      }
      const detachedChatIds: string[] = [];
      for (const chatId of await listChatIds(userId)) {
        let doc: ChatDocument | null = null;
        try {
          doc = await readChat(userId, chatId);
        } catch {
          continue;
        }
        if (!doc || doc.worldId !== request.worldId) continue;
        const detached = createChatDocument(
          chatId,
          emptyRuntimeState(chatId, "", {}, {}),
        );
        detached.revision = doc.revision + 1;
        if (doc.loreBookOverrides) {
          detached.loreBookOverrides = { ...doc.loreBookOverrides };
        }
        await writeChat(userId, detached);
        this.cache.delete(this.key(userId, chatId));
        detachedChatIds.push(chatId);
      }

      await deleteWorld(userId, request.worldId);
      const loaded = await this.loadContextInternal(
        userId,
        request.chatId,
        "chat",
        request.chatId,
        true,
      );
      if (!loaded) throw new Error("The chat could not be reloaded after deleting the world.");
      const detachedNote =
        detachedChatIds.length > 1
          ? ` ${detachedChatIds.length} chats were detached.`
          : detachedChatIds.length === 1
            ? " This chat was detached."
            : "";
      await this.sendState(userId, request.requestId, frontendSessionId, loaded, {
        message: `Deleted ${worldName}.${detachedNote}`,
        level: "ok",
        ...(trashId ? { restore: { trashId, label: worldName } } : {}),
      });
    } catch (error) {
      this.sendError(
        userId,
        request.requestId,
        frontendSessionId,
        "DELETE_WORLD_FAILED",
        error instanceof Error ? error.message : String(error),
      );
    }
  }

  private generationRequestError(
    userId: string,
    requestId: string | undefined,
    frontendSessionId: string | undefined,
    code: string,
    message: string,
    chatId?: string,
    auto = false,
  ): void {
    if (auto) {
      this.sendStatus(userId, `${code}: ${message}`, "warn", chatId);
      return;
    }
    this.sendError(userId, requestId, frontendSessionId, code, message);
  }

  private async loreOverridesFor(
    userId: string,
    chatId: string,
  ): Promise<Record<string, boolean>> {
    try {
      const doc = await readChat(userId, chatId);
      return normalizeLoreBookOverrides(doc?.loreBookOverrides);
    } catch {
      return {};
    }
  }

  private loreStatusFor(
    scan: LoreSourceScan,
    overrides: Record<string, boolean>,
  ): LoreSourceStatus {
    return {
      permissionGranted: scan.permissionGranted,
      hasSources: scan.hasSources,
      ...(scan.reason ? { reason: scan.reason } : {}),
      budgets: { ...LORE_BUDGET_CHARS },
      assignedBooks: describeLoreBooks(scan.assignedBooks, { overrides }),
    };
  }

  private async readLoreSource(
    chatId: string,
    userId: string,
    options: {
      overrides?: Record<string, boolean>;
      includedBookIds?: string[];
    } = {},
  ): Promise<LoreSourceLoad> {
    try {
      return await worldBooksLoreSource.load(chatId, userId, {
        overrides: options.overrides,
        includedBookIds: options.includedBookIds,
      });
    } catch {
      return {
        permissionGranted: true,
        hasSources: false,
        reason: "Active lore sources could not be read.",
        entries: [],
        assignedBooks: [],
        selectedBookIds: [],
      };
    }
  }

  /**
   * Build the deterministic alias table for a turn from character cards,
   * message names and attached lorebooks. Lorebook reads are cached briefly
   * and failures degrade to card/entity names only; routing never blocks.
   */
  private async loadAliasTable(
    userId: string,
    chatId: string,
    cached: CachedChat,
    messages: ChatGetMessageDTO[],
    state: ChatRuntimeState,
  ): Promise<AliasTable | undefined> {
    if (!cached.world) return undefined;
    try {
      const key = this.key(userId, chatId);
      const now = Date.now();
      let loreHints: LoreAliasHint[] = [];
      const loreCached = this.aliasLoreCache.get(key);
      if (loreCached && now - loreCached.at < 60_000) {
        loreHints = loreCached.hints;
      } else {
        const source = await this.readLoreSource(chatId, userId, {
          overrides: normalizeLoreBookOverrides(cached.doc.loreBookOverrides),
        });
        loreHints = source.entries.map((entry) => ({
          ...(entry.label ? { label: entry.label } : {}),
          ...(entry.keys && entry.keys.length > 0 ? { keys: entry.keys } : {}),
          text: entry.content.slice(0, 400),
        }));
        this.aliasLoreCache.set(key, { at: now, hints: loreHints });
      }
      const characters: CharacterAliasSource[] = [];
      const seenCharacters = new Set<string>();
      for (const entity of Object.values(state.entities)) {
        const characterId = entity.characterId;
        if (!characterId || seenCharacters.has(characterId)) continue;
        seenCharacters.add(characterId);
        try {
          const card = await host().characters?.get(characterId, userId);
          if (!card) continue;
          const extensions =
            card.extensions && typeof card.extensions === "object"
              ? (card.extensions as Record<string, unknown>)
              : {};
          const aliases: string[] = [];
          for (const field of [
            "aliases",
            "alias",
            "nickname",
            "nicknames",
            "title",
            "titles",
          ]) {
            const value = extensions[field];
            if (typeof value === "string" && value.trim()) aliases.push(value.trim());
            else if (Array.isArray(value)) {
              for (const entry of value) {
                if (typeof entry === "string" && entry.trim()) aliases.push(entry.trim());
              }
            }
          }
          characters.push({
            characterId,
            name: card.name,
            text: [card.description, card.personality, card.scenario]
              .filter((part) => typeof part === "string" && part.trim())
              .join("\n")
              .slice(0, 4000),
            ...(aliases.length > 0 ? { aliases: aliases.slice(0, 8) } : {}),
          });
        } catch {
          // Missing permission or a failed lookup: fall back to entity names.
        }
      }
      const messageNames = messages
        .filter((message) => typeof message.name === "string" && message.name.trim())
        .map((message) => ({
          ...(typeof message.extra?.character_id === "string" && message.extra.character_id
            ? { characterId: message.extra.character_id }
            : {}),
          ...(typeof message.extra?.persona_id === "string" && message.extra.persona_id
            ? { personaId: message.extra.persona_id }
            : {}),
          name: message.name,
        }));
      return buildAliasTable({
        state,
        world: cached.world,
        characters,
        messageNames,
        lore: loreHints,
      });
    } catch {
      return undefined;
    }
  }

  private async generationLoreContext(
    userId: string,
    chatId: string,
    kind: LoreBudgetKind,
    brief: string,
    request: {
      includeLore?: boolean;
      excludedLoreIds?: string[];
      includedLoreBookIds?: string[];
    },
  ): Promise<GenerationLoreContext> {
    if (request.includeLore === false) {
      return { referenceBlock: "", successSuffix: "" };
    }
    const overrides = await this.loreOverridesFor(userId, chatId);
    const loaded = await this.readLoreSource(chatId, userId, {
      overrides,
      includedBookIds: normalizeIncludedLoreBookIds(request.includedLoreBookIds),
    });
    if (!loaded.permissionGranted) {
      return {
        referenceBlock: "",
        successSuffix: "",
        statusMessage: loaded.reason
          ? `Lore not included: ${loaded.reason}`
          : "Lore not included: World Books permission is not granted.",
      };
    }
    if (loaded.reason) {
      return {
        referenceBlock: "",
        successSuffix: "",
        statusMessage: `Lore not included: ${loaded.reason}`,
      };
    }
    const selection = selectLoreEntries(loaded.entries, {
      kind,
      brief,
      excludedEntryIds: normalizeExcludedLoreIds(request.excludedLoreIds),
    });
    if (selection.selectedEntries === 0) {
      const noSelectedBooks =
        loaded.assignedBooks.length > 0 && loaded.selectedBookIds.length === 0;
      const excludedOnly =
        loaded.hasSources &&
        selection.candidates.length > 0 &&
        selection.candidates.every((candidate) => candidate.excluded);
      return {
        referenceBlock: "",
        successSuffix: "",
        statusMessage: !loaded.hasSources
          ? "No active lorebooks or LumiBooks were found for this chat."
          : noSelectedBooks
            ? "No lorebooks are selected for this generation."
            : excludedOnly
              ? "No lore entries were included; every matching entry was excluded."
              : "No matching lore entries were included.",
      };
    }
    return {
      referenceBlock: selection.referenceBlock,
      successSuffix: ` Used ${selection.selectedEntries} lore ${
        selection.selectedEntries === 1 ? "entry" : "entries"
      } (${formatLoreChars(selection.selectedChars)} chars).`,
    };
  }

  /**
   * Deterministic, zero-LLM starting brief drafted from the chat itself: the
   * character names, the last scene beat and the current map. The sheet shows
   * what was read and lets the user edit or redraft before any tokens are
   * spent, and the same synthesizer feeds empty-brief generation RPCs.
   */
  private async handlePreviewInteriorProgram(
    userId: string,
    request: Extract<FrontendRequest, { type: "preview_interior_program" }>,
    frontendSessionId?: string,
  ): Promise<void> {
    try {
      if (!request.chatId) throw new Error("A chat id is required.");
      const cached = await this.loadForMutation(userId, request.chatId);
      const location = cached.world?.locations.find(
        (candidate) => candidate.id === request.locationId,
      );
      if (!location) throw new Error("That location is not on the current map.");
      const rawUserBrief =
        typeof request.brief === "string" ? request.brief.trim().slice(0, 6000) : "";
      const resolved = resolveInteriorProgram(location, rawUserBrief, {
        placeType: request.placeType,
        scaleHint: request.scaleHint,
        sizeTier: request.sizeTier,
      });
      this.send(
        userId,
        {
          type: "interior_program_preview",
          requestId: request.requestId,
          summary: resolvedProgramSummary(resolved),
          resolved: resolvedProgramTraceSummary(resolved),
        },
        frontendSessionId,
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.sendError(userId, request.requestId, frontendSessionId, "PREVIEW_FAILED", message);
    }
  }

  private async handleDraftBrief(
    userId: string,
    request: Extract<FrontendRequest, { type: "draft_brief" }>,
    frontendSessionId?: string,
  ): Promise<void> {
    try {
      const draft = await this.synthesizeBrief(userId, request.chatId, request.kind, {
        locationId: request.locationId,
        slotId: request.slotId,
        preset: request.preset,
        placeType: request.placeType,
        scaleHint: request.scaleHint,
        sizeTier: request.sizeTier,
      });
      this.send(userId, {
        type: "draft_brief",
        requestId: request.requestId,
        draft,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.sendError(userId, request.requestId, frontendSessionId, "DRAFT_FAILED", message);
    }
  }

  /** Reusable brief synthesizer for all four generation RPCs. Zero LLM calls. */
  private async synthesizeBrief(
    userId: string,
    chatId: string | undefined,
    kind: BriefKind,
    options: BriefRequest = {},
  ): Promise<SynthesizedBrief> {
    const cached = chatId
      ? await this.loadContextInternal(userId, chatId, "chat", chatId, false)
      : null;
    const sources: string[] = [];
    const chatName = cached?.actualChat?.name?.trim();
    // An unnamed chat is titled with its timestamp; that is not a source.
    const chatNameIsDate =
      !chatName || /\b(19|20)\d{2}\b/.test(chatName) || /^\d{1,2}:\d{2}/.test(chatName);
    if (chatName && !chatNameIsDate) sources.push(`chat: ${chatName}`);
    const characters = cached
      ? Object.values(cached.state.entities)
          .filter((entity) => entity.kind === "character")
          .map((entity) => entity.name)
          .filter(Boolean)
      : [];
    const uniqueCharacters = [...new Set(characters)];
    if (uniqueCharacters.length > 0) {
      sources.push(`characters: ${uniqueCharacters.slice(0, 3).join(", ")}`);
    }
    let messages: Awaited<ReturnType<typeof readChatSpine>>["messages"] = [];
    if (chatId) {
      try {
        messages = (await readChatSpine(chatId)).messages;
      } catch {
        messages = [];
      }
    }
    const lastReply = [...messages].reverse().find((message) => !message.is_user && message.content);
    const lastUser = [...messages].reverse().find((message) => message.is_user && message.content);
    const snippet = plainSnippet(lastReply?.content ?? lastUser?.content ?? "", 200);
    if (snippet) sources.push(`last scene: "${plainSnippet(snippet, 80)}…"`);
    const recentTurns = messages
      .filter((message) => message.content)
      .slice(-2)
      .map(
        (message) =>
          `${message.is_user ? "User" : message.name || "Character"}: ${plainSnippet(
            message.content,
            260,
          )}`,
      )
      .join("\n");
    const world = cached?.world ?? null;
    const state = cached?.state ?? null;
    const cast = uniqueCharacters.slice(0, 2).join(" and ") || "the cast";
    const genre = inferDraftGenre(`${chatName ?? ""} ${snippet}`);
    let brief: string;
    if (kind === "world") {
      const rich = options.preset !== "starter";
      brief = rich
        ? [
            `A compact ${genre} quarter sized for ${cast}: about twelve walkable places, one or two landmarks, and a readable street plan.`,
            `Include a headquarters or main hall, a performance or meeting venue, a cafe or bar, a dorm or residence, a small station, and a short riverside or park walk.`,
            snippet ? `Ground it in this scene: "${snippet}"` : "",
          ]
            .filter(Boolean)
            .join("\n\n")
        : [
            `A compact ${genre} starter town sized for ${cast}: two or three walkable places and a simple street plan.`,
            `Keep it small, grounded, and ready to play in one step; a street, a gathering place, and a quiet place to rest is enough.`,
            snippet ? `Ground it in this scene: "${snippet}"` : "",
          ]
            .filter(Boolean)
            .join("\n\n");
    } else if (kind === "location") {
      const suggestion = suggestLocationBrief(world, {
        placeType: options.placeType,
        scaleHint: options.scaleHint,
      });
      const districts = world?.districts.map((district) => district.name).slice(0, 4).join(", ");
      brief = [
        `Add ${suggestion.brief} to ${world?.name ?? "this town"}, on a street beside an existing district rather than in the middle of a block.`,
        suggestion.districtName
          ? `Preferred district: ${suggestion.districtName}.`
          : "",
        districts ? `Existing districts to respect: ${districts}.` : "",
        suggestion.scaleHint !== "auto" ? `Scale: ${suggestion.scaleHint}.` : "",
        suggestion.kind ? `Target location kind: ${suggestion.kind}.` : "",
        currentTurnHint(lastUser, lastReply),
        snippet ? `Keep the tone of the current scene: "${snippet}"` : "",
      ]
        .filter(Boolean)
        .join("\n\n");
    } else if (kind === "interior") {
      const location = world?.locations.find((candidate) => candidate.id === options.locationId);
      const resolvedProgram =
        options.resolvedProgram ??
        (location
          ? resolveInteriorProgram(location, "", {
              sizeTier: options.sizeTier,
              placeType: options.placeType,
              scaleHint: options.scaleHint,
            })
          : null);
      const program = resolvedProgram?.program.displaySpec ?? null;
      const district = world?.districts.find(
        (candidate) => candidate.id === location?.districtId,
      );
      const road = world?.roads.find((candidate) => candidate.id === location?.roadId);
      const transit = (world?.transitLines ?? [])
        .filter((line) => location && line.stopIds.includes(location.id))
        .map((line) => line.name);
      const nearby = (world?.locations ?? [])
        .filter(
          (candidate) =>
            candidate.id !== location?.id &&
            (candidate.roadId === location?.roadId ||
              (location && Math.hypot(candidate.x - location.x, candidate.y - location.y) <= 0.18)),
        )
        .map((candidate) => candidate.name)
        .slice(0, 4);
      const present = state && location
        ? Object.values(state.entities)
            .filter((entity) => !entity.archived && entity.locationId === location.id)
            .map((entity) => entity.name)
            .slice(0, 6)
        : [];
      brief = [
        `The first interior for ${location?.name ?? "this place"}: ${location?.kind ?? location?.category ?? "a building"} in ${world?.name ?? "this town"}.`,
        district ? `District: ${district.name}.` : "",
        road ? `Street / frontage: ${road.name}.` : "",
        transit.length > 0 ? `Transit nearby: ${transit.join(", ")}.` : "",
        nearby.length > 0 ? `Neighboring places: ${nearby.join(", ")}.` : "",
        present.length > 0 ? `Present at this place: ${present.join(", ")}.` : "",
        resolvedProgram ? resolvedProgramSummary(resolvedProgram) : "",
        program ? `Include these spaces: ${program.spaces}.` : "",
        "Architectural program is authoritative. Recent turns and scene snippets below are flavor-only and must never reduce floors, rooms, vertical cores, voids, or required venue rooms.",
        recentTurns ? `Recent turns (flavor only):\n${recentTurns}` : "",
        snippet ? `Let it fit the current scene (flavor only): "${snippet}"` : "",
      ]
        .filter(Boolean)
        .join("\n\n");
    } else {
      const location = world?.locations.find(
        (candidate) =>
          candidate.id === options.locationId ||
          (options.slotId !== undefined && candidate.slotId === options.slotId),
      );
      const oldVariant = options.slotId ? cached?.variants[options.slotId] : undefined;
      const roomNames = oldVariant?.rooms.map((room) => room.name).slice(0, 8) ?? [];
      const present = state && location
        ? Object.values(state.entities)
            .filter((entity) => !entity.archived && entity.locationId === location.id)
            .map((entity) => `${entity.name}${entity.roomId && oldVariant ? ` in ${oldVariant.rooms.find((room) => room.id === entity.roomId)?.name ?? "a room"}` : ""}`)
            .slice(0, 6)
        : [];
      const resolvedProgram =
        options.resolvedProgram ??
        (location
          ? resolveInteriorProgram(location, "", {
              sizeTier: options.sizeTier,
              placeType: options.placeType,
              scaleHint: options.scaleHint,
            })
          : null);
      brief = [
        `A different arrangement for ${location?.name ?? "this location"}, keeping the same kind of building but changing the room layout and circulation.`,
        resolvedProgram ? resolvedProgramSummary(resolvedProgram) : "",
        roomNames.length > 0 ? `Current rooms (context only, not a floor/room target): ${roomNames.join(", ")}.` : "",
        present.length > 0 ? `Who is there now: ${present.join("; ")}.` : "",
        "The resolved program is authoritative. Never treat the existing broken variant's floor or room count as a target; recent turns and scene snippets are flavor-only.",
        recentTurns ? `Recent turns (flavor only):\n${recentTurns}` : "",
        snippet ? `Match the mood (flavor only): "${snippet}"` : "",
      ]
        .filter(Boolean)
        .join("\n\n");
    }
    if (world) sources.push(`map: ${world.name} (${world.locations.length} places)`);
    return { brief, sources, fromChat: Boolean(snippet || uniqueCharacters.length > 0) };
  }

  private async handleLoreStatus(
    userId: string,
    request: Extract<FrontendRequest, { type: "lore_status" }>,
    frontendSessionId?: string,
  ): Promise<void> {
    const overrides = await this.loreOverridesFor(userId, request.chatId);
    let scan: LoreSourceScan;
    try {
      scan = await worldBooksLoreSource.scan(request.chatId, userId, {
        includeCounts: true,
      });
    } catch {
      scan = {
        permissionGranted: true,
        hasSources: false,
        reason: "Active lore sources could not be read.",
        assignedBooks: [],
      };
    }
    this.send(
      userId,
      {
        type: "lore_status",
        requestId: request.requestId,
        status: this.loreStatusFor(scan, overrides),
      },
      frontendSessionId,
    );
  }

  private async handleSetLoreBookSelection(
    userId: string,
    request: Extract<FrontendRequest, { type: "set_lore_book_selection" }>,
    frontendSessionId?: string,
  ): Promise<void> {
    const chatId = request.chatId;
    const bookId = request.bookId;
    try {
      if (!chatId || !bookId) throw new Error("A chat id and book id are required.");
      const scan = await worldBooksLoreSource.scan(chatId, userId, {
        includeCounts: false,
      });
      if (!scan.permissionGranted) {
        const overrides = await this.loreOverridesFor(userId, chatId);
        this.send(
          userId,
          {
            type: "lore_status",
            requestId: request.requestId,
            status: this.loreStatusFor(scan, overrides),
          },
          frontendSessionId,
        );
        return;
      }
      if (scan.reason) throw new Error(scan.reason);
      const book = scan.assignedBooks.find((candidate) => candidate.id === bookId);
      if (!book) {
        const overrides = await this.loreOverridesFor(userId, chatId);
        const refreshed = await worldBooksLoreSource.scan(chatId, userId, {
          includeCounts: true,
        });
        this.send(
          userId,
          {
            type: "lore_status",
            requestId: request.requestId,
            status: this.loreStatusFor(refreshed, overrides),
          },
          frontendSessionId,
        );
        return;
      }

      const cached = await this.loadForMutation(userId, chatId);
      const overrides = pruneLoreBookOverrides(
        scan.assignedBooks,
        normalizeLoreBookOverrides(cached.doc.loreBookOverrides),
      );
      if (book.locked) {
        // Embedded character books are always on; drop stale manual off state.
        delete overrides[book.id];
      } else {
        overrides[book.id] = request.selected === true;
      }
      cached.doc.loreBookOverrides = overrides;
      await writeChat(userId, cached.doc);

      const refreshed = await worldBooksLoreSource.scan(chatId, userId, {
        includeCounts: true,
      });
      this.send(
        userId,
        {
          type: "lore_status",
          requestId: request.requestId,
          status: this.loreStatusFor(refreshed, overrides),
        },
        frontendSessionId,
      );
    } catch (error) {
      this.sendError(
        userId,
        request.requestId,
        frontendSessionId,
        "LORE_SELECTION_FAILED",
        error instanceof Error ? error.message : String(error),
      );
    }
  }

  private async handlePreviewLoreSources(
    userId: string,
    request: Extract<FrontendRequest, { type: "preview_lore_sources" }>,
    frontendSessionId?: string,
  ): Promise<void> {
    const kind = normalizeLoreKind(request.kind);
    const brief = typeof request.brief === "string" ? request.brief.slice(0, 6000) : "";
    const overrides = await this.loreOverridesFor(userId, request.chatId);
    const loaded = await this.readLoreSource(request.chatId, userId, {
      overrides,
      includedBookIds: normalizeIncludedLoreBookIds(request.includedLoreBookIds),
    });
    const selection = selectLoreEntries(loaded.entries, {
      kind,
      brief,
      excludedEntryIds: normalizeExcludedLoreIds(request.excludedLoreIds),
    });
    const candidates: LorePreviewEntry[] = selection.candidates.map((candidate) => ({
      id: candidate.id,
      bookId: candidate.bookId,
      bookName: candidate.bookName,
      scope: candidate.scope,
      label: candidate.label,
      relevanceTag: candidate.relevanceTag,
      chars: candidate.chars,
      originalChars: candidate.originalChars,
      included: candidate.included,
      excluded: candidate.excluded,
      droppedForBudget: candidate.droppedForBudget,
      truncated: candidate.truncated,
      source: candidate.source,
      activation: candidate.activation,
    }));
    const preview: LoreSourcesPreview = {
      permissionGranted: loaded.permissionGranted,
      available: loaded.permissionGranted && !loaded.reason,
      reason: loaded.reason,
      kind,
      budgetChars: selection.budgetChars,
      selectedChars: selection.selectedChars,
      selectedEntries: selection.selectedEntries,
      totalCandidateChars: selection.totalCandidateChars,
      droppedForBudget: selection.droppedForBudget,
      truncatedEntries: selection.truncatedEntries,
      ignoredEntries: selection.ignoredEntries,
      candidates,
    };
    this.send(
      userId,
      {
        type: "lore_sources_preview",
        requestId: request.requestId,
        preview,
      },
      frontendSessionId,
    );
  }

  /**
   * One in-flight Tier-3 call per (chat, action, target). A double-click or a
   * retry while the first provider call is still running is rejected before
   * any state or revision changes.
   */
  private beginGenerationRun(
    userId: string,
    chatId: string,
    action: string,
    targetId: string,
    requestId: string | undefined,
    frontendSessionId: string | undefined,
    auto: boolean,
  ): GenerationRun | null {
    const lockKey = `${userId}\u0000${chatId}\u0000${action}\u0000${targetId}`;
    const existing = this.generationRuns.get(lockKey);
    if (existing) {
      this.generationRequestError(
        userId,
        requestId,
        frontendSessionId,
        "ALREADY_RUNNING",
        `A ${action.replace(/_/g, " ")} for this target is already running.`,
        chatId,
        auto,
      );
      return null;
    }
    let resolveDone: () => void = () => undefined;
    const done = new Promise<void>((resolve) => {
      resolveDone = resolve;
    });
    const run: GenerationRun = {
      lockKey,
      chatId,
      action,
      targetId,
      startedAt: Date.now(),
      controller: new AbortController(),
      done,
      resolveDone,
    };
    this.generationRuns.set(lockKey, run);
    return run;
  }

  private endGenerationRun(run: GenerationRun): void {
    if (this.generationRuns.get(run.lockKey) === run) {
      this.generationRuns.delete(run.lockKey);
    }
    run.resolveDone();
  }

  /** User-provided brief wins; empty/omitted brief uses the synthesizer. */
  private async resolveGenerationBrief(
    userId: string,
    chatId: string,
    kind: BriefKind,
    request: { brief?: string; briefSource?: "user" | "draft_brief" },
    options: BriefRequest,
  ): Promise<{ brief: string; briefSource: GenerationBriefSource }> {
    const provided =
      typeof request.brief === "string" ? request.brief.trim().slice(0, 6000) : "";
    if (provided) {
      return {
        brief: provided,
        briefSource: request.briefSource === "draft_brief" ? "draft_brief" : "user",
      };
    }
    const synth = await this.synthesizeBrief(userId, chatId, kind, options);
    return { brief: synth.brief, briefSource: "synthesized" };
  }

  private generationTrace(
    action: string,
    briefSource: GenerationBriefSource,
    briefUsed: string,
    extra: {
      resolvedProgram?: ResolvedProgramTraceSummary;
      userHints?: GenerationTrace["userHints"];
    } = {},
  ): GenerationTrace {
    return {
      action,
      briefSource,
      briefUsed,
      at: Date.now(),
      ...(extra.resolvedProgram ? { resolvedProgram: extra.resolvedProgram } : {}),
      ...(extra.userHints ? { userHints: extra.userHints } : {}),
    };
  }

  private async handleGenerateWorld(
    userId: string,
    request: Extract<FrontendRequest, { type: "generate_world" }>,
    frontendSessionId?: string,
    auto = false,
  ): Promise<void> {
    const chatId = request.chatId;
    if (!chatId) {
      this.generationRequestError(
        userId,
        request.requestId,
        frontendSessionId,
        "BAD_REQUEST",
        "A chat id is required to return the updated map.",
        undefined,
        auto,
      );
      return;
    }
    const run = this.beginGenerationRun(
      userId,
      chatId,
      "generate_world",
      "world",
      request.requestId,
      frontendSessionId,
      auto,
    );
    if (!run) return;
    let trace: GenerationTrace | undefined;
    try {
      const resolved = await this.resolveGenerationBrief(
        userId,
        chatId,
        "world",
        request,
        { preset: request.preset },
      );
      const brief = resolved.brief;
      trace = this.generationTrace("generate_world", resolved.briefSource, brief);
      const settings = await this.settingsFor(userId);
      const resolution = await resolveGenerationConnection(userId, settings);
      if (!resolution.ok) {
        this.generationRequestError(
          userId,
          request.requestId,
          frontendSessionId,
          resolution.code,
          resolution.message,
          chatId,
          auto,
        );
        return;
      }
      const lore = await this.generationLoreContext(userId, chatId, "world", brief, request);
      const result = await withDeadline(
        generationDeadlineMs(settings),
        (signal) =>
          requestValidatedJson({
            call: async (messages, callSignal) =>
              await generateQuiet(userId, resolution.connection.id, messages, {
                provider: resolution.connection.provider,
                signal: callSignal ?? signal,
                maxTokens: 12000,
                temperature: 0.7,
                reasoning: { source: "custom", apiReasoning: true, effort: "none" },
              }),
            initialMessages: buildWorldMessages(brief, lore.referenceBlock),
            validate: generatedWorldValidator,
            maxRepairs: 2,
            signal,
          }),
        run.controller.signal,
      );
      if (!result.ok || !result.value) {
        this.generationRequestError(
          userId,
          request.requestId,
          frontendSessionId,
          "GENERATION_INVALID",
          `World generation failed validation after ${result.attempts} attempt(s): ${result.errors
            .slice(0, 4)
            .join("; ")}${result.diagnostic ? ` [last attempt: ${result.diagnostic}]` : ""}`,
          chatId,
          auto,
        );
        return;
      }
      if (run.controller.signal.aborted) throw new Error("Generation cancelled.");
      const generated = result.value;
      await this.queue.run(userId, async () => {
        // A second generation for the same story naturally reuses a semantic id
        // ("hololive_quarter"). Suffix it instead of failing three good calls.
        const world = await this.uniqueWorldId(userId, generated.world);
        const variants = generated.variants;
        for (const variant of variants) {
          variant.id = await this.uniqueVariantId(
            userId,
            world.id,
            variant.slotId,
            variant.id,
          );
        }
        await writeWorld(userId, world);
        for (const variant of variants) {
          await writeVariant(userId, world.id, {
            ...variant,
            revision: 1,
            updatedAt: Date.now(),
          });
        }
        if (request.attach) {
          const chat = await host().chats.get(chatId, userId);
          if (!chat) throw new Error("The chat was not found.");
          const messages = await readChatSpine(chatId)
            .then((spine) => spine.messages)
            .catch(() => []);
          const state = await buildBoundState(
            chat,
            messages,
            world,
            variants.length > 0 && variants[0]
              ? { [variants[0].slotId]: variants[0] }
              : {},
            userId,
          );
          const previous = await readChat(userId, chatId);
          const doc = createChatDocument(chatId, state);
          doc.revision = (previous?.revision ?? 0) + 1;
          await writeChat(userId, doc);
        }
        const cached = await this.loadContextInternal(userId, chatId, "chat", chatId, true);
        if (!cached) throw new Error("The updated chat could not be reloaded.");
        if (trace) {
          cached.doc = { ...cached.doc, lastGeneration: trace };
          await writeChat(userId, cached.doc);
        }
        await this.sendState(
          userId,
          request.requestId,
          frontendSessionId,
          cached,
          {
            message: request.attach
              ? `Generated and attached ${world.name}.${lore.successSuffix}`
              : `Generated ${world.name}; it is now in the world library.${lore.successSuffix}`,
            level: "ok",
          },
          trace,
        );
        if (lore.statusMessage) {
          this.sendStatus(userId, lore.statusMessage, "info", chatId);
        }
      });
    } catch (error) {
      const cancelled = run.controller.signal.aborted;
      const message = cancelled
        ? "Generation cancelled."
        : error instanceof Error
          ? error.message
          : String(error);
      this.generationRequestError(
        userId,
        request.requestId,
        frontendSessionId,
        cancelled ? "GENERATION_CANCELLED" : "GENERATION_FAILED",
        message,
        chatId,
        auto,
      );
    } finally {
      this.endGenerationRun(run);
    }
  }

  private async handleGenerateLocation(
    userId: string,
    request: Extract<FrontendRequest, { type: "generate_location" }>,
    frontendSessionId?: string,
    auto = false,
  ): Promise<void> {
    const chatId = request.chatId;
    if (!chatId) {
      this.generationRequestError(
        userId,
        request.requestId,
        frontendSessionId,
        "BAD_REQUEST",
        "A chat id is required to return the updated map.",
        undefined,
        auto,
      );
      return;
    }
    const run = this.beginGenerationRun(
      userId,
      chatId,
      "generate_location",
      "location",
      request.requestId,
      frontendSessionId,
      auto,
    );
    if (!run) return;
    let trace: GenerationTrace | undefined;
    try {
      const rawUserBrief =
        typeof request.brief === "string" ? request.brief.trim().slice(0, 6000) : "";
      const resolved = await this.resolveGenerationBrief(
        userId,
        chatId,
        "location",
        request,
        { placeType: request.placeType, scaleHint: request.scaleHint },
      );
      const brief = resolved.brief;
      trace = this.generationTrace("generate_location", resolved.briefSource, brief, {
        userHints: userHintsFor(request),
      });
      const settings = await this.settingsFor(userId);
      const resolution = await resolveGenerationConnection(userId, settings);
      if (!resolution.ok) {
        this.generationRequestError(
          userId,
          request.requestId,
          frontendSessionId,
          resolution.code,
          resolution.message,
          chatId,
          auto,
        );
        return;
      }
      const cachedBefore = await this.loadForMutation(userId, chatId);
      if (!cachedBefore.world) throw new Error("Attach a world before generating a location.");
      const existingWorld = cachedBefore.world;
      const lore = await this.generationLoreContext(userId, chatId, "location", brief, request);
      const result = await withDeadline(
        generationDeadlineMs(settings),
        (signal) =>
          requestValidatedJson({
            call: async (messages, callSignal) =>
              await generateQuiet(userId, resolution.connection.id, messages, {
                provider: resolution.connection.provider,
                signal: callSignal ?? signal,
                maxTokens:
                  request.scaleHint === "monumental" ||
                  request.placeType === "arena" ||
                  request.placeType === "transit"
                    ? 18000
                    : 12000,
                temperature: 0.7,
                reasoning: { source: "custom", apiReasoning: true, effort: "none" },
              }),
            initialMessages: buildLocationMessages(brief, existingWorld, lore.referenceBlock, {
              placeType: request.placeType,
              scaleHint: request.scaleHint,
            }),
            validate: (raw) =>
              generatedLocationValidator(raw, {
                brief,
                placeType: request.placeType,
                scaleHint: request.scaleHint,
              }),
            maxRepairs: 2,
            signal,
          }),
        run.controller.signal,
      );
      if (!result.ok || !result.value) {
        this.generationRequestError(
          userId,
          request.requestId,
          frontendSessionId,
          "GENERATION_INVALID",
          `Location generation failed validation after ${result.attempts} attempt(s): ${result.errors
            .slice(0, 4)
            .join("; ")}${result.diagnostic ? ` [last attempt: ${result.diagnostic}]` : ""}`,
          chatId,
          auto,
        );
        return;
      }
      if (run.controller.signal.aborted) throw new Error("Generation cancelled.");
      const { location, variant } = result.value;
      const resolvedLocationProgram = resolveInteriorProgram(location, rawUserBrief, {
        placeType: request.placeType,
        scaleHint: request.scaleHint,
      });
      trace = {
        ...trace,
        resolvedProgram: resolvedProgramTraceSummary(resolvedLocationProgram),
      };
      await this.queue.run(userId, async () => {
        const cached = await this.loadForMutation(userId, chatId);
        if (!cached.world || cached.world.id !== existingWorld.id) {
          throw new Error("The attached world changed while generation was in flight.");
        }
        if (
          cached.world.locations.some(
            (candidate) =>
              candidate.id === location.id ||
              (location.slotId !== undefined && candidate.slotId === location.slotId),
          )
        ) {
          throw new Error(`Location or slot id "${location.id}" already exists.`);
        }
        variant.id = await this.uniqueVariantId(
          userId,
          cached.world.id,
          variant.slotId,
          variant.id,
        );
        const world: WorldDef = {
          ...cached.world,
          locations: [...cached.world.locations, location],
        };
        await writeWorld(userId, world);
        const storedVariant: VariantDef = {
          ...variant,
          revision: 1,
          updatedAt: Date.now(),
        };
        await writeVariant(userId, world.id, storedVariant);
        cached.world = world;
        const slotId = location.slotId ?? variant.slotId;
        if (!location.slotId) location.slotId = slotId;
        cached.variants[slotId] = storedVariant;
        cached.state = {
          ...cached.state,
          activeVariants: {
            ...cached.state.activeVariants,
            [slotId]: storedVariant.id,
          },
        };
        const pending = request.pendingId
          ? (cached.doc.pendingUnmapped ?? []).filter(
              (candidate) => candidate.id !== request.pendingId,
            )
          : (cached.doc.pendingUnmapped ?? []);
        cached.doc = {
          ...cached.doc,
          baseline: {
            ...cached.doc.baseline,
            activeVariants: {
              ...cached.doc.baseline.activeVariants,
              [slotId]: storedVariant.id,
            },
          },
          pendingUnmapped: pending,
          ...(trace ? { lastGeneration: trace } : {}),
          revision: cached.doc.revision + 1,
        };
        await this.persistChatAndBroadcast(userId, cached);
        await this.sendState(
          userId,
          request.requestId,
          frontendSessionId,
          cached,
          {
            message: `Generated location ${location.name}.${lore.successSuffix}`,
            level: "ok",
          },
          trace,
        );
        if (lore.statusMessage) {
          this.sendStatus(userId, lore.statusMessage, "info", chatId);
        }
      });
    } catch (error) {
      const cancelled = run.controller.signal.aborted;
      const message = cancelled
        ? "Generation cancelled."
        : error instanceof Error
          ? error.message
          : String(error);
      this.generationRequestError(
        userId,
        request.requestId,
        frontendSessionId,
        cancelled ? "GENERATION_CANCELLED" : "GENERATION_FAILED",
        message,
        chatId,
        auto,
      );
    } finally {
      this.endGenerationRun(run);
    }
  }

  private async handleGenerateInterior(
    userId: string,
    request: Extract<FrontendRequest, { type: "generate_interior" }>,
    frontendSessionId?: string,
    auto = false,
  ): Promise<void> {
    const chatId = request.chatId;
    if (!chatId) {
      this.generationRequestError(
        userId,
        request.requestId,
        frontendSessionId,
        "BAD_REQUEST",
        "A chat id is required to return the updated map.",
        undefined,
        auto,
      );
      return;
    }
    const run = this.beginGenerationRun(
      userId,
      chatId,
      "generate_interior",
      request.locationId,
      request.requestId,
      frontendSessionId,
      auto,
    );
    if (!run) return;
    let trace: GenerationTrace | undefined;
    try {
      const settings = await this.settingsFor(userId);
      const resolution = await resolveGenerationConnection(userId, settings);
      if (!resolution.ok) {
        this.generationRequestError(
          userId,
          request.requestId,
          frontendSessionId,
          resolution.code,
          resolution.message,
          chatId,
          auto,
        );
        return;
      }
      const cachedBefore = await this.loadForMutation(userId, chatId);
      if (!cachedBefore.world) throw new Error("Attach a world before generating an interior.");
      const world = cachedBefore.world;
      const location = world.locations.find((candidate) => candidate.id === request.locationId);
      if (!location) {
        this.generationRequestError(
          userId,
          request.requestId,
          frontendSessionId,
          "LOCATION_NOT_FOUND",
          "That location is not on the current map.",
          chatId,
          auto,
        );
        return;
      }
      if (location.slotId) {
        const existing = await listVariantSummaries(userId, world.id, location.slotId);
        if (existing.length > 0) {
          this.generationRequestError(
            userId,
            request.requestId,
            frontendSessionId,
            "INTERIOR_EXISTS",
            `${location.name} already has an interior. Open it, then use Generate variant to add another layout.`,
            chatId,
            auto,
          );
          return;
        }
      }
      const slotId = interiorSlotFor(world, location);
      const rawUserBrief =
        typeof request.brief === "string" ? request.brief.trim().slice(0, 6000) : "";
      const resolvedProgram = resolveInteriorProgram(location, rawUserBrief, {
        placeType: request.placeType,
        scaleHint: request.scaleHint,
        sizeTier: request.sizeTier,
      });
      const resolved = await this.resolveGenerationBrief(
        userId,
        chatId,
        "interior",
        request,
        {
          locationId: request.locationId,
          sizeTier: request.sizeTier,
          placeType: request.placeType,
          scaleHint: request.scaleHint,
          resolvedProgram,
        },
      );
      const brief = resolved.brief;
      trace = this.generationTrace("generate_interior", resolved.briefSource, brief, {
        resolvedProgram: resolvedProgramTraceSummary(resolvedProgram),
        userHints: userHintsFor(request),
      });
      const lore = await this.generationLoreContext(userId, chatId, "variant", brief, request);
      const result = await withDeadline(
        generationDeadlineMs(settings),
        (signal) =>
          requestValidatedJson({
            call: async (messages, callSignal) =>
              await generateQuiet(userId, resolution.connection.id, messages, {
                provider: resolution.connection.provider,
                signal: callSignal ?? signal,
                maxTokens: interiorTokenBudget(resolvedProgram),
                temperature: 0.7,
                reasoning: { source: "custom", apiReasoning: true, effort: "none" },
              }),
            initialMessages: buildInteriorMessages(
              brief,
              world,
              location,
              slotId,
              lore.referenceBlock,
              {
                sizeTier: request.sizeTier,
                placeType: request.placeType,
                scaleHint: request.scaleHint,
                resolved: resolvedProgram,
                rawUserBrief,
              },
            ),
            validate: (raw) =>
              generatedVariantValidator(raw, {
                buildingKind: location.kind,
                brief,
                sizeTier: request.sizeTier,
                placeType: request.placeType,
                scaleHint: request.scaleHint,
                resolvedProgram,
              }),
            maxRepairs: 2,
            signal,
          }),
        run.controller.signal,
      );
      if (!result.ok || !result.value) {
        this.generationRequestError(
          userId,
          request.requestId,
          frontendSessionId,
          "GENERATION_INVALID",
          `Interior generation failed validation after ${result.attempts} attempt(s): ${result.errors
            .slice(0, 4)
            .join("; ")}${result.diagnostic ? ` [last attempt: ${result.diagnostic}]` : ""}`,
          chatId,
          auto,
        );
        return;
      }
      if (run.controller.signal.aborted) throw new Error("Generation cancelled.");
      const variant: VariantDef = {
        ...result.value.variant,
        revision: 1,
        updatedAt: Date.now(),
      };
      if (variant.slotId !== slotId) {
        throw new Error("Generated interior slotId does not match the requested location.");
      }
      await this.queue.run(userId, async () => {
        const cached = await this.loadForMutation(userId, chatId);
        if (!cached.world || cached.world.id !== world.id) {
          throw new Error("The attached world changed while generation was in flight.");
        }
        const current = cached.world.locations.find(
          (candidate) => candidate.id === request.locationId,
        );
        if (!current) throw new Error("The location disappeared while the interior was being made.");
        if (current.slotId && current.slotId !== slotId) {
          throw new Error(`${current.name} gained an interior while generation was in flight.`);
        }
        variant.id = await this.uniqueVariantId(
          userId,
          cached.world.id,
          slotId,
          variant.id,
        );
        const nextWorld: WorldDef = {
          ...cached.world,
          locations: cached.world.locations.map((candidate) =>
            candidate.id === current.id ? { ...candidate, slotId } : candidate,
          ),
        };
        await writeWorld(userId, nextWorld);
        await writeVariant(userId, nextWorld.id, variant);
        cached.world = nextWorld;
        cached.variants[slotId] = variant;
        cached.state = {
          ...cached.state,
          activeVariants: {
            ...cached.state.activeVariants,
            [slotId]: variant.id,
          },
        };
        cached.doc = {
          ...cached.doc,
          baseline: {
            ...cached.doc.baseline,
            activeVariants: {
              ...cached.doc.baseline.activeVariants,
              [slotId]: variant.id,
            },
          },
          ...(trace ? { lastGeneration: trace } : {}),
          revision: cached.doc.revision + 1,
        };
        await this.persistChatAndBroadcast(userId, cached);
        await this.sendState(
          userId,
          request.requestId,
          frontendSessionId,
          cached,
          {
            message: `Generated interior for ${current.name}.${lore.successSuffix}`,
            level: "ok",
          },
          trace,
        );
        if (lore.statusMessage) {
          this.sendStatus(userId, lore.statusMessage, "info", chatId);
        }
      });
    } catch (error) {
      const cancelled = run.controller.signal.aborted;
      const message = cancelled
        ? "Generation cancelled."
        : error instanceof Error
          ? error.message
          : String(error);
      this.generationRequestError(
        userId,
        request.requestId,
        frontendSessionId,
        cancelled ? "GENERATION_CANCELLED" : "GENERATION_FAILED",
        message,
        chatId,
        auto,
      );
    } finally {
      this.endGenerationRun(run);
    }
  }

  private async embeddingSimilarityForVariants(
    userId: string,
    settings: MapSettings,
    worldId: string,
    oldVariant: VariantDef,
    newVariant: VariantDef,
  ): Promise<((left: string, right: string) => number | null) | undefined> {
    const resolution = await resolveEmbeddingConnection(userId, settings);
    if (!resolution.ok) return undefined;
    const candidates: EmbeddingCandidate[] = [];
    const labelByCandidate = new Map<string, string>();
    for (const variant of [oldVariant, newVariant]) {
      for (const room of variant.rooms) {
        candidates.push({ id: room.id, text: `${room.name} ${room.role}` });
        labelByCandidate.set(room.id, room.name);
      }
      for (const anchor of variant.anchors) {
        candidates.push({
          id: anchor.id,
          text: `${anchor.label} ${anchor.semanticTag}`,
        });
        labelByCandidate.set(anchor.id, anchor.label);
      }
    }
    try {
      const cache = new EmbeddingCache(userId, worldId, resolution.connection);
      // Use the shared cache so unchanged old-variant labels are not sent to
      // the provider again. `embedPassages` would bypass both read and write.
      const byId = await cache.ensure(candidates);
      const byText = new Map<string, number[]>();
      for (const candidate of candidates) {
        const label = labelByCandidate.get(candidate.id);
        const vector = byId[candidate.id];
        if (label && vector) byText.set(label, vector);
      }
      return (left, right) => {
        const leftVector = byText.get(left);
        const rightVector = byText.get(right);
        if (!leftVector || !rightVector) return null;
        return cosineSimilarity(leftVector, rightVector);
      };
    } catch {
      return undefined;
    }
  }

  private async handleGenerateVariant(
    userId: string,
    request: Extract<FrontendRequest, { type: "generate_variant" }>,
    frontendSessionId?: string,
    auto = false,
  ): Promise<void> {
    const chatId = request.chatId;
    if (!chatId) {
      this.generationRequestError(
        userId,
        request.requestId,
        frontendSessionId,
        "BAD_REQUEST",
        "A chat id is required to return the updated map.",
        undefined,
        auto,
      );
      return;
    }
    const run = this.beginGenerationRun(
      userId,
      chatId,
      "generate_variant",
      request.slotId,
      request.requestId,
      frontendSessionId,
      auto,
    );
    if (!run) return;
    let trace: GenerationTrace | undefined;
    try {
      const cachedBefore = await this.loadForMutation(userId, chatId);
      if (!cachedBefore.world) throw new Error("Attach a world before generating a variant.");
      const oldVariant = cachedBefore.variants[request.slotId];
      if (!oldVariant) throw new Error(`Slot ${request.slotId} has no active variant.`);
      const world = cachedBefore.world;
      const slotLocation = world.locations.find(
        (candidate) => candidate.slotId === request.slotId,
      );
      const resolvedLocation: InteriorLocationLike = slotLocation ?? {
        kind: "other",
        category: "commercial",
      };
      const rawUserBrief =
        typeof request.brief === "string" ? request.brief.trim().slice(0, 6000) : "";
      const resolvedProgram = resolveInteriorProgram(resolvedLocation, rawUserBrief, {
        placeType: request.placeType,
        scaleHint: request.scaleHint,
        sizeTier: request.sizeTier,
      });
      const resolved = await this.resolveGenerationBrief(
        userId,
        chatId,
        "variant",
        request,
        {
          slotId: request.slotId,
          placeType: request.placeType,
          scaleHint: request.scaleHint,
          sizeTier: request.sizeTier,
          resolvedProgram,
        },
      );
      const brief = resolved.brief;
      trace = this.generationTrace("generate_variant", resolved.briefSource, brief, {
        resolvedProgram: resolvedProgramTraceSummary(resolvedProgram),
        userHints: userHintsFor(request),
      });
      const settings = await this.settingsFor(userId);
      const resolution = await resolveGenerationConnection(userId, settings);
      if (!resolution.ok) {
        this.generationRequestError(
          userId,
          request.requestId,
          frontendSessionId,
          resolution.code,
          resolution.message,
          chatId,
          auto,
        );
        return;
      }
      const lore = await this.generationLoreContext(userId, chatId, "variant", brief, request);
      const result = await withDeadline(
        generationDeadlineMs(settings),
        (signal) =>
          requestValidatedJson({
            call: async (messages, callSignal) =>
              await generateQuiet(userId, resolution.connection.id, messages, {
                provider: resolution.connection.provider,
                signal: callSignal ?? signal,
                maxTokens: interiorTokenBudget(resolvedProgram),
                temperature: 0.7,
                reasoning: { source: "custom", apiReasoning: true, effort: "none" },
              }),
            initialMessages: buildVariantMessages(
              brief,
              world,
              request.slotId,
              oldVariant,
              lore.referenceBlock,
              {
                resolved: resolvedProgram,
                rawUserBrief,
                placeType: request.placeType,
                scaleHint: request.scaleHint,
                sizeTier: request.sizeTier,
              },
            ),
            validate: (raw) =>
              generatedVariantValidator(raw, {
                resolvedProgram,
                buildingKind: slotLocation?.kind,
                brief,
                placeType: request.placeType,
                scaleHint: request.scaleHint,
                sizeTier: request.sizeTier,
              }),
            maxRepairs: 2,
            signal,
          }),
        run.controller.signal,
      );
      if (!result.ok || !result.value) {
        this.generationRequestError(
          userId,
          request.requestId,
          frontendSessionId,
          "GENERATION_INVALID",
          `Variant generation failed validation after ${result.attempts} attempt(s): ${result.errors
            .slice(0, 4)
            .join("; ")}${result.diagnostic ? ` [last attempt: ${result.diagnostic}]` : ""}`,
          chatId,
          auto,
        );
        return;
      }
      if (run.controller.signal.aborted) throw new Error("Generation cancelled.");
      const variant = {
        ...result.value.variant,
        revision: 1,
        updatedAt: Date.now(),
      };
      if (variant.slotId !== request.slotId) {
        throw new Error("Generated variant slotId does not match the requested slot.");
      }
      const embeddingSimilarity = await this.embeddingSimilarityForVariants(
        userId,
        settings,
        world.id,
        oldVariant,
        variant,
      );
      if (run.controller.signal.aborted) throw new Error("Generation cancelled.");
      await this.queue.run(userId, async () => {
        const cached = await this.loadForMutation(userId, chatId);
        if (!cached.world || cached.world.id !== world.id) {
          throw new Error("The attached world changed while generation was in flight.");
        }
        const currentOld = cached.variants[request.slotId];
        if (!currentOld) throw new Error(`Slot ${request.slotId} is no longer active.`);
        variant.id = await this.uniqueVariantId(
          userId,
          cached.world.id,
          request.slotId,
          variant.id,
        );
        await writeVariant(userId, cached.world.id, variant);
        let pending = cached.doc.pendingUnmapped ?? [];
        if (request.pendingId) {
          pending = pending.filter((candidate) => candidate.id !== request.pendingId);
        }
        if (cached.state.activeVariants[request.slotId] === currentOld.id) {
          const remapped = remapSlotState(cached.state, {
            slotId: request.slotId,
            oldVariant: currentOld,
            newVariant: variant,
            embeddingSimilarity,
            embeddingThreshold: cached.settings.thresholds.embeddingMatchThreshold,
          });
          const before = cached.state;
          const appended = appendEntry(
            { ...cached.doc, pendingUnmapped: pending },
            {
              key: cached.tipKey,
              source: "remap",
              before,
              after: remapped.state,
              label: `generated variant ${variant.id}`,
            },
          );
          cached.doc = {
            ...appended.doc,
            ...(trace ? { lastGeneration: trace } : {}),
            revision: cached.doc.revision + 1,
          };
          cached.state = remapped.state;
          cached.variants[request.slotId] = variant;
          await this.persistChatAndBroadcast(userId, cached);
          await this.sendState(
            userId,
            request.requestId,
            frontendSessionId,
            cached,
            {
              message: `Generated and swapped variant ${variant.name}: ${remapped.summary.roomsMatched} rooms remapped.${lore.successSuffix}`,
              level: "ok",
            },
            trace,
          );
        } else {
          cached.doc = {
            ...cached.doc,
            pendingUnmapped: pending,
            ...(trace ? { lastGeneration: trace } : {}),
            revision: cached.doc.revision + 1,
          };
          await this.persistChatAndBroadcast(userId, cached);
          await this.sendState(
            userId,
            request.requestId,
            frontendSessionId,
            cached,
            {
              message: `Generated variant ${variant.name} in the library.${lore.successSuffix}`,
              level: "ok",
            },
            trace,
          );
        }
        if (lore.statusMessage) {
          this.sendStatus(userId, lore.statusMessage, "info", chatId);
        }
      });
    } catch (error) {
      const cancelled = run.controller.signal.aborted;
      const message = cancelled
        ? "Generation cancelled."
        : error instanceof Error
          ? error.message
          : String(error);
      this.generationRequestError(
        userId,
        request.requestId,
        frontendSessionId,
        cancelled ? "GENERATION_CANCELLED" : "GENERATION_FAILED",
        message,
        chatId,
        auto,
      );
    } finally {
      this.endGenerationRun(run);
    }
  }

  private async handleRegenerateInterior(
    userId: string,
    request: Extract<FrontendRequest, { type: "regenerate_interior" }>,
    frontendSessionId?: string,
  ): Promise<void> {
    const chatId = request.chatId;
    if (!chatId) {
      this.generationRequestError(
        userId,
        request.requestId,
        frontendSessionId,
        "BAD_REQUEST",
        "A chat id is required to return the updated map.",
      );
      return;
    }
    try {
      const cached = await this.loadForMutation(userId, chatId);
      if (!cached.world) throw new Error("Attach a world before regenerating an interior.");
      const location = cached.world.locations.find(
        (candidate) => candidate.id === request.locationId,
      );
      if (!location) {
        this.generationRequestError(
          userId,
          request.requestId,
          frontendSessionId,
          "LOCATION_NOT_FOUND",
          "That location is not on the current map.",
          chatId,
        );
        return;
      }
      const slotId = location.slotId;
      if (slotId && cached.variants[slotId]) {
        // A new variant is validated before any state changes; the old layout
        // stays in the library as the fallback if the call fails.
        await this.handleGenerateVariant(
          userId,
          {
            type: "generate_variant",
            requestId: request.requestId,
            chatId,
            slotId,
            brief: request.brief,
            briefSource: request.briefSource,
            sizeTier: request.sizeTier,
            placeType: request.placeType,
            scaleHint: request.scaleHint,
            includeLore: request.includeLore,
            excludedLoreIds: request.excludedLoreIds,
            includedLoreBookIds: request.includedLoreBookIds,
          },
          frontendSessionId,
        );
        return;
      }
      await this.handleGenerateInterior(
        userId,
        {
          type: "generate_interior",
          requestId: request.requestId,
          chatId,
          locationId: location.id,
          brief: request.brief,
          briefSource: request.briefSource,
          sizeTier: request.sizeTier,
          placeType: request.placeType,
          scaleHint: request.scaleHint,
          includeLore: request.includeLore,
          excludedLoreIds: request.excludedLoreIds,
          includedLoreBookIds: request.includedLoreBookIds,
        },
        frontendSessionId,
      );
    } catch (error) {
      this.generationRequestError(
        userId,
        request.requestId,
        frontendSessionId,
        "GENERATION_FAILED",
        error instanceof Error ? error.message : String(error),
        chatId,
      );
    }
  }

  private prunePendingReworks(): void {
    const now = Date.now();
    for (const [id, entry] of this.pendingReworks) {
      if (now - entry.createdAt > REWORK_REPORT_TTL_MS) {
        this.pendingReworks.delete(id);
      }
    }
    while (this.pendingReworks.size > 32) {
      const oldest = [...this.pendingReworks.values()].sort(
        (a, b) => a.createdAt - b.createdAt,
      )[0];
      if (!oldest) break;
      this.pendingReworks.delete(oldest.id);
    }
  }

  /**
   * Build a preliminary rework report without mutating the map. The report
   * is kept in memory until Apply (or expiry) so the second model call works
   * from the exact approved plan.
   */
  private async handlePreviewInteriorRework(
    userId: string,
    request: Extract<FrontendRequest, { type: "preview_interior_rework" }>,
    frontendSessionId?: string,
  ): Promise<void> {
    const chatId = request.chatId;
    if (!chatId) {
      this.generationRequestError(
        userId,
        request.requestId,
        frontendSessionId,
        "BAD_REQUEST",
        "A chat id is required to generate a rework report.",
      );
      return;
    }
    const run = this.beginGenerationRun(
      userId,
      chatId,
      "preview_interior_rework",
      request.slotId,
      request.requestId,
      frontendSessionId,
      false,
    );
    if (!run) return;
    try {
      const settings = await this.settingsFor(userId);
      const resolution = await resolveGenerationConnection(userId, settings);
      if (!resolution.ok) {
        this.generationRequestError(
          userId,
          request.requestId,
          frontendSessionId,
          resolution.code,
          resolution.message,
          chatId,
        );
        return;
      }
      const cached = await this.loadForMutation(userId, chatId);
      const variant = cached.variants[request.slotId];
      if (!variant) {
        this.generationRequestError(
          userId,
          request.requestId,
          frontendSessionId,
          "INTERIOR_NOT_FOUND",
          "Open an interior before planning a rework.",
          chatId,
        );
        return;
      }
      const scope = normalizeReworkScope(variant, request.scope);
      const prompt = normalizeReworkPrompt(request.prompt);
      const constraints = buildReworkConstraints(variant, scope, prompt);
      const result = await withDeadline(
        generationDeadlineMs(settings),
        (signal) =>
          requestValidatedJson<InteriorReworkReportPayload>({
            call: async (messages, callSignal) =>
              await generateQuiet(userId, resolution.connection.id, messages, {
                provider: resolution.connection.provider,
                signal: callSignal ?? signal,
                maxTokens: 6000,
                temperature: 0.4,
                reasoning: { source: "custom", apiReasoning: true, effort: "none" },
              }),
            initialMessages: buildReworkReportMessages(
              variant,
              scope,
              prompt,
              constraints,
            ),
            validate: generatedReworkReportValidator(variant),
            maxRepairs: 2,
            signal,
          }),
        run.controller.signal,
      );
      if (!result.ok || !result.value) {
        this.generationRequestError(
          userId,
          request.requestId,
          frontendSessionId,
          "REWORK_REPORT_INVALID",
          `The rework report failed validation after ${result.attempts} attempt(s): ${result.errors
            .slice(0, 4)
            .join("; ")}${result.diagnostic ? ` [last attempt: ${result.diagnostic}]` : ""}`,
          chatId,
        );
        return;
      }
      if (run.controller.signal.aborted) throw new Error("Generation cancelled.");
      this.prunePendingReworks();
      let reportId = `rework_${Date.now().toString(36)}_${Math.random()
        .toString(36)
        .slice(2, 8)}`;
      while (this.pendingReworks.has(reportId)) {
        reportId = `rework_${Date.now().toString(36)}_${Math.random()
          .toString(36)
          .slice(2, 8)}`;
      }
      const createdAt = Date.now();
      const report = buildReworkReport(result.value, {
        id: reportId,
        chatId,
        slotId: request.slotId,
        variant,
        scope,
        prompt,
        createdAt,
      });
      this.pendingReworks.set(reportId, {
        id: reportId,
        userId,
        chatId,
        slotId: request.slotId,
        variantId: variant.id,
        baseRevision: cached.doc.revision,
        scope,
        prompt,
        report: result.value,
        createdAt,
      });
      this.send(
        userId,
        {
          type: "interior_rework_report",
          requestId: request.requestId,
          report,
        },
        frontendSessionId,
      );
    } catch (error) {
      const cancelled = run.controller.signal.aborted;
      this.generationRequestError(
        userId,
        request.requestId,
        frontendSessionId,
        cancelled ? "GENERATION_CANCELLED" : "REWORK_PREVIEW_FAILED",
        cancelled
          ? "Generation cancelled."
          : error instanceof Error
            ? error.message
            : String(error),
        chatId,
      );
    } finally {
      this.endGenerationRun(run);
    }
  }

  /** Apply an approved preliminary report through a second constrained call. */
  private async handleApplyInteriorRework(
    userId: string,
    request: Extract<FrontendRequest, { type: "apply_interior_rework" }>,
    frontendSessionId?: string,
  ): Promise<void> {
    const chatId = request.chatId;
    if (!chatId) {
      this.generationRequestError(
        userId,
        request.requestId,
        frontendSessionId,
        "BAD_REQUEST",
        "A chat id is required to apply a rework.",
      );
      return;
    }
    const run = this.beginGenerationRun(
      userId,
      chatId,
      "apply_interior_rework",
      request.slotId,
      request.requestId,
      frontendSessionId,
      false,
    );
    if (!run) return;
    try {
      this.prunePendingReworks();
      const pending = this.pendingReworks.get(request.reportId);
      if (
        !pending ||
        pending.userId !== userId ||
        pending.chatId !== chatId ||
        pending.slotId !== request.slotId
      ) {
        this.generationRequestError(
          userId,
          request.requestId,
          frontendSessionId,
          "REWORK_REPORT_EXPIRED",
          "That rework report expired. Generate a new preliminary report.",
          chatId,
        );
        return;
      }
      const settings = await this.settingsFor(userId);
      const resolution = await resolveGenerationConnection(userId, settings);
      if (!resolution.ok) {
        this.generationRequestError(
          userId,
          request.requestId,
          frontendSessionId,
          resolution.code,
          resolution.message,
          chatId,
        );
        return;
      }
      const cachedBefore = await this.loadForMutation(userId, chatId);
      if (cachedBefore.doc.revision !== pending.baseRevision) {
        this.pendingReworks.delete(request.reportId);
        await this.rejectStale(
          userId,
          request.requestId,
          frontendSessionId,
          cachedBefore,
        );
        return;
      }
      const oldVariant = cachedBefore.variants[request.slotId];
      if (!oldVariant || oldVariant.id !== pending.variantId) {
        this.pendingReworks.delete(request.reportId);
        this.generationRequestError(
          userId,
          request.requestId,
          frontendSessionId,
          "REWORK_REPORT_EXPIRED",
          "The interior changed after the report was made. Generate a new preliminary report.",
          chatId,
        );
        return;
      }
      const location = cachedBefore.world?.locations.find(
        (candidate) => candidate.slotId === request.slotId,
      );
      const reworkContext = {
        residential: Boolean(
          location &&
            (location.category === "residential" ||
              ["house", "apartments", "dorm", "estate_compound"].includes(
                location.kind ?? "",
              )),
        ),
        ...(location?.kind ? { buildingKind: location.kind } : {}),
      };
      const constraints = buildReworkConstraints(
        oldVariant,
        pending.scope,
        pending.prompt,
      );
      const reportForPrompt = buildReworkReport(pending.report, {
        id: pending.id,
        chatId,
        slotId: request.slotId,
        variant: oldVariant,
        scope: pending.scope,
        prompt: pending.prompt,
        createdAt: pending.createdAt,
      });
      const result = await withDeadline(
        generationDeadlineMs(settings),
        (signal) =>
          requestValidatedJson<{ variant: VariantDef }>({
            call: async (messages, callSignal) =>
              await generateQuiet(userId, resolution.connection.id, messages, {
                provider: resolution.connection.provider,
                signal: callSignal ?? signal,
                maxTokens: 12000,
                temperature: 0.5,
                reasoning: { source: "custom", apiReasoning: true, effort: "none" },
              }),
            initialMessages: buildReworkApplyMessages(
              oldVariant,
              reportForPrompt,
              constraints,
            ),
            validate: generatedReworkVariantValidator(
              oldVariant,
              constraints,
              reworkContext,
            ),
            maxRepairs: 2,
            signal,
          }),
        run.controller.signal,
      );
      if (!result.ok || !result.value) {
        this.generationRequestError(
          userId,
          request.requestId,
          frontendSessionId,
          "GENERATION_INVALID",
          `Interior rework failed validation after ${result.attempts} attempt(s): ${result.errors
            .slice(0, 4)
            .join("; ")}${result.diagnostic ? ` [last attempt: ${result.diagnostic}]` : ""}`,
          chatId,
        );
        return;
      }
      if (run.controller.signal.aborted) throw new Error("Generation cancelled.");
      const variant: VariantDef = {
        ...result.value.variant,
        id: oldVariant.id,
        slotId: oldVariant.slotId,
        name: oldVariant.name,
        revision: (oldVariant.revision ?? 0) + 1,
        updatedAt: Date.now(),
      };
      if (variant.slotId !== request.slotId) {
        throw new Error("Reworked variant slotId does not match the requested slot.");
      }
      await this.queue.run(userId, async () => {
        const cached = await this.loadForMutation(userId, chatId);
        if (!cached.world || cached.world.id !== cachedBefore.world?.id) {
          throw new Error("The attached world changed while the rework was in flight.");
        }
        if (cached.doc.revision !== pending.baseRevision) {
          await this.rejectStale(
            userId,
            request.requestId,
            frontendSessionId,
            cached,
          );
          return;
        }
        const current = cached.variants[request.slotId];
        if (!current || current.id !== oldVariant.id) {
          throw new Error("The active interior changed while the rework was in flight.");
        }
        await writeVariant(userId, cached.world.id, variant);
        cached.variants[request.slotId] = variant;
        const trace = this.generationTrace(
          "rework_interior",
          "user",
          pending.prompt || "(general improvement)",
        );
        cached.doc = {
          ...cached.doc,
          lastGeneration: trace,
          revision: cached.doc.revision + 1,
        };
        this.pendingReworks.delete(request.reportId);
        await this.persistChatAndBroadcast(userId, cached);
        await this.sendState(
          userId,
          request.requestId,
          frontendSessionId,
          cached,
          {
            message: `Reworked ${variant.name}: ${oldVariant.rooms.length} existing room${
              oldVariant.rooms.length === 1 ? "" : "s"
            } kept.`,
            level: "ok",
          },
          trace,
        );
      });
    } catch (error) {
      const cancelled = run.controller.signal.aborted;
      this.generationRequestError(
        userId,
        request.requestId,
        frontendSessionId,
        cancelled ? "GENERATION_CANCELLED" : "REWORK_FAILED",
        cancelled
          ? "Generation cancelled."
          : error instanceof Error
            ? error.message
            : String(error),
        chatId,
      );
    } finally {
      this.endGenerationRun(run);
    }
  }

  private async handleDeleteVariant(
    userId: string,
    request: Extract<FrontendRequest, { type: "delete_variant" }>,
    frontendSessionId?: string,
  ): Promise<void> {
    try {
      await this.queue.run(userId, async () => {
        const cached = await this.loadForMutation(userId, request.chatId);
        if (!cached.world) throw new Error("Attach a world before deleting a variant.");
        if (
          request.baseRevision !== undefined &&
          cached.doc.revision !== request.baseRevision
        ) {
          await this.rejectStale(userId, request.requestId, frontendSessionId, cached);
          return;
        }
        const world = cached.world;
        const slotId = request.slotId;
        const activeVariantId =
          cached.state.activeVariants[slotId] ?? cached.variants[slotId]?.id;
        const variantId = request.variantId ?? activeVariantId;
        if (!variantId) throw new Error(`Slot ${slotId} has no variant to delete.`);
        const stored = await readVariant(userId, world.id, slotId, variantId);
        const activeVariant =
          cached.variants[slotId]?.id === variantId ? cached.variants[slotId]! : null;
        const target = stored ?? activeVariant;
        if (!target) throw new Error(`Variant ${variantId} was not found in slot ${slotId}.`);

        // Backup first; the archive is a plain user-storage file, and a
        // rolling snapshot guards the whole delete batch.
        const deleteLocationId = world.locations.find(
          (location) => location.slotId === slotId,
        )?.id;
        await this.rollingBackup(
          userId,
          "delete_variant",
          {
            chatId: request.chatId,
            worldId: world.id,
            slotId,
            variantId,
            doc: cached.doc,
            target,
          },
          `before delete variant ${variantId}`,
        );
        await archiveVariant(userId, world.id, slotId, target, {
          ...(deleteLocationId ? { locationId: deleteLocationId } : {}),
        });
        const remainingIds = (await listVariantIds(userId, world.id, slotId)).filter(
          (id) => id !== variantId,
        );
        const remaining: VariantDef[] = [];
        for (const id of remainingIds) {
          const variant = await readVariant(userId, world.id, slotId, id);
          if (variant) remaining.push(variant);
        }
        remaining.sort((a, b) => a.id.localeCompare(b.id));
        const revisionBefore = cached.doc.revision;
        if (activeVariantId === variantId) {
          if (remaining.length > 0) {
            const replacement = remaining[0]!;
            const remapped = remapSlotState(cached.state, {
              slotId,
              oldVariant: target,
              newVariant: replacement,
              embeddingThreshold: cached.settings.thresholds.embeddingMatchThreshold,
            });
            this.commitChatChange(cached, remapped.state, {
              source: "remap",
              label: `delete variant ${variantId}`,
            });
            cached.variants[slotId] = replacement;
          } else {
            // Last variant: clear the slot from the chat and the macro map so
            // reload repair cannot point at a removed file.
            const nextState = clearSlotFromState(cached.state, slotId);
            this.commitChatChange(cached, nextState, {
              source: "manual",
              label: `delete last variant ${variantId}`,
            });
            delete cached.variants[slotId];
            const nextWorld: WorldDef = {
              ...world,
              locations: world.locations.map((location) =>
                location.slotId === slotId ? withoutSlotId(location) : location,
              ),
            };
            cached.world = nextWorld;
            await writeWorld(userId, nextWorld);
            cached.doc = {
              ...cached.doc,
              baseline: clearSlotFromState(cached.doc.baseline, slotId),
            };
          }
        } else if (remaining.length === 0) {
          const location = world.locations.find((candidate) => candidate.slotId === slotId);
          if (location) {
            const nextWorld: WorldDef = {
              ...world,
              locations: world.locations.map((candidate) =>
                candidate.slotId === slotId ? withoutSlotId(candidate) : candidate,
              ),
            };
            cached.world = nextWorld;
            await writeWorld(userId, nextWorld);
          }
        }
        if (cached.doc.revision === revisionBefore) {
          cached.doc = { ...cached.doc, revision: revisionBefore + 1 };
        }
        await this.persistChatAndBroadcast(userId, cached);
        try {
          await deleteVariantFile(userId, world.id, slotId, variantId);
        } catch (error) {
          this.sendStatus(
            userId,
            `Deleted ${target.name}, but its archived file could not be removed: ${
              error instanceof Error ? error.message : String(error)
            }`,
            "warn",
            request.chatId,
          );
        }
        await this.sendState(userId, request.requestId, frontendSessionId, cached, {
          message: `Deleted variant ${target.name}; a backup is kept in the slot archive.`,
          level: "ok",
        });
      });
    } catch (error) {
      this.sendError(
        userId,
        request.requestId,
        frontendSessionId,
        "DELETE_VARIANT_FAILED",
        error instanceof Error ? error.message : String(error),
      );
    }
  }

  /**
   * Best-effort rolling auto-backup before a destructive batch. Never throws:
   * a backup failure must not block an explicit user action.
   */
  private async rollingBackup(
    userId: string,
    kind: string,
    payload: unknown,
    label: string,
  ): Promise<void> {
    try {
      await writeRollingBackup(userId, kind, payload, { keep: 5, label });
    } catch (error) {
      console.warn(`[spindle_map] ${kind} backup failed`, error);
    }
  }

  /** Archived variant metadata for a world (optionally one slot). */
  private async archivedVariantInfos(
    userId: string,
    worldId: string,
    slotId?: string,
  ): Promise<ArchivedVariantInfo[]> {
    const slotIds = new Set<string>();
    if (slotId) slotIds.add(slotId);
    let world: WorldDef | null = null;
    try {
      world = await readWorld(userId, worldId);
    } catch {
      world = null;
    }
    for (const location of world?.locations ?? []) {
      if (location.slotId) slotIds.add(location.slotId);
    }
    if (!slotId) {
      // Archive directories survive a last-variant delete even after the slot
      // is stripped from the world, so discover slots from user storage too.
      try {
        const files = await host().userStorage.list(
          `worlds/${worldId}/slots`,
          userId,
        );
        for (const listed of files) {
          const prefix = `worlds/${worldId}/slots`;
          const clean = listed.replace(/^\/+/, "");
          const file =
            clean.startsWith(`${prefix}/`) || clean === prefix ? clean : `${prefix}/${clean}`;
          const match = /\/slots\/([^/]+)\/archive\//.exec(file);
          if (match?.[1]) slotIds.add(match[1]);
        }
      } catch {
        // Storage listing is best-effort; world slots are still covered.
      }
    }
    const infos: ArchivedVariantInfo[] = [];
    for (const id of slotIds) {
      const records = await listArchivedVariants(userId, worldId, id);
      for (const record of records) {
        const variant = record.variant;
        const locationId =
          record.locationId ??
          world?.locations.find((location) => location.slotId === id)?.id;
        infos.push({
          archiveFile: record.archiveFile,
          slotId: id,
          ...(locationId ? { locationId } : {}),
          archivedAt: record.archivedAt,
          summary: `${variant.name} · ${variant.rooms.length} rooms · ${variant.floors.length} floors`,
          worldId,
          variantId: variant.id,
          name: variant.name,
          rooms: variant.rooms.length,
          floors: variant.floors.length,
          anchors: variant.anchors.length,
        });
      }
    }
    return infos.sort(
      (a, b) => b.archivedAt - a.archivedAt || a.archiveFile.localeCompare(b.archiveFile),
    );
  }

  private async handleListArchivedVariants(
    userId: string,
    request: Extract<FrontendRequest, { type: "list_archived_variants" }>,
    frontendSessionId?: string,
  ): Promise<void> {
    try {
      let cached: CachedChat;
      try {
        cached = await this.loadForHostChat(userId, request.chatId, false);
      } catch {
        cached = await this.loadForHostChat(userId, null, true);
      }
      const snapshot = await this.buildSnapshot(userId, cached);
      snapshot.archivedVariants = await this.archivedVariantInfos(
        userId,
        request.worldId,
        request.slotId,
      );
      snapshot.archivedWorldId = request.worldId;
      this.send(
        userId,
        {
          type: "state_snapshot",
          requestId: request.requestId,
          requestChatId: cached.doc.chatId,
          snapshot,
          notice: {
            message: `${snapshot.archivedVariants.length} archived variant${
              snapshot.archivedVariants.length === 1 ? "" : "s"
            } found.`,
            level: "info",
          },
        },
        frontendSessionId,
      );
    } catch (error) {
      this.sendError(
        userId,
        request.requestId,
        frontendSessionId,
        "LIST_ARCHIVED_FAILED",
        error instanceof Error ? error.message : String(error),
      );
    }
  }

  private async handleRestoreVariant(
    userId: string,
    request: Extract<FrontendRequest, { type: "restore_variant" }>,
    frontendSessionId?: string,
  ): Promise<void> {
    try {
      await this.queue.run(userId, async () => {
        const world = await readWorld(userId, request.worldId);
        if (!world) throw new Error(`World ${request.worldId} was not found.`);
        const record = await readArchivedVariant(
          userId,
          request.worldId,
          request.slotId,
          request.archiveFile,
        );
        if (!record) {
          this.sendError(
            userId,
            request.requestId,
            frontendSessionId,
            "ARCHIVE_NOT_FOUND",
            `Archived variant ${request.archiveFile} was not found for slot ${request.slotId}.`,
          );
          return;
        }
        const slotId = request.slotId;
        const variant: VariantDef = {
          ...record.variant,
          slotId,
          revision: (record.variant.revision ?? 0) + 1,
          updatedAt: Date.now(),
        };
        const locationId =
          record.locationId ??
          world.locations.find((location) => location.slotId === slotId)?.id;
        // Never overwrite an active variant without archiving it first; keep
        // the displaced copy under a distinct archive file name.
        const existing = await readVariant(userId, request.worldId, slotId, variant.id);
        if (existing) {
          await archiveVariant(userId, request.worldId, slotId, existing, {
            ...(locationId ? { locationId } : {}),
            archiveFile: `${existing.id}.pre-restore-${Date.now()}.json`,
          });
        }
        await this.rollingBackup(
          userId,
          "restore_variant",
          {
            chatId: request.chatId,
            worldId: request.worldId,
            slotId,
            archiveFile: request.archiveFile,
            replaced: Boolean(existing),
          },
          `before restore variant ${variant.id}`,
        );
        await writeVariant(userId, request.worldId, variant);
        let nextWorld = world;
        const location = world.locations.find(
          (candidate) =>
            (locationId && candidate.id === locationId) ||
            candidate.slotId === slotId,
        );
        if (location && !location.slotId) {
          nextWorld = {
            ...world,
            locations: world.locations.map((candidate) =>
              candidate.id === location.id
                ? { ...candidate, slotId }
                : candidate,
            ),
          };
          await writeWorld(userId, nextWorld);
        }

        let chatId = request.chatId;
        if (!chatId) {
          try {
            chatId = (await host().chats.getActive(userId))?.id ?? undefined;
          } catch {
            chatId = undefined;
          }
        }
        const cached = chatId
          ? await this.loadForMutation(userId, chatId)
          : await this.loadForHostChat(userId, undefined, false);
        if (cached.world?.id === request.worldId) {
          cached.world = nextWorld;
          const before = cached.state;
          let after = before;
          if (!before.activeVariants[slotId]) {
            // Re-attached slot becomes visible immediately; the user can still
            // switch to another variant from the picker.
            after = {
              ...before,
              activeVariants: { ...before.activeVariants, [slotId]: variant.id },
            };
            cached.variants = { ...cached.variants, [slotId]: variant };
          } else if (before.activeVariants[slotId] === variant.id) {
            cached.variants = { ...cached.variants, [slotId]: variant };
          }
          const appended = appendEntry(cached.doc, {
            key: cached.tipKey,
            source: "manual",
            before,
            after,
            label: `restore variant ${variant.name}`,
          });
          cached.doc = { ...appended.doc, revision: appended.doc.revision + 1 };
          cached.state = after;
          await this.persistChatAndBroadcast(userId, cached);
        }
        await this.sendState(userId, request.requestId, frontendSessionId, cached, {
          message: `Restored variant ${variant.name} from the archive.`,
          level: "ok",
        });
      });
    } catch (error) {
      this.sendError(
        userId,
        request.requestId,
        frontendSessionId,
        "RESTORE_VARIANT_FAILED",
        error instanceof Error ? error.message : String(error),
      );
    }
  }

  private async handleCancelGeneration(
    userId: string,
    request: Extract<FrontendRequest, { type: "cancel_generation" }>,
    frontendSessionId?: string,
  ): Promise<void> {
    let cancelled = 0;
    const aborted: GenerationRun[] = [];
    for (const run of this.generationRuns.values()) {
      if (run.chatId !== request.chatId) continue;
      if (request.action && run.action !== request.action) continue;
      if (request.targetId && run.targetId !== request.targetId) continue;
      run.controller.abort();
      aborted.push(run);
      cancelled += 1;
    }
    if (aborted.length > 0) {
      // Wait for the handlers to release their locks so the returned snapshot
      // no longer advertises in-flight work (providers may ignore abort).
      await Promise.race([
        Promise.allSettled(aborted.map((run) => run.done)),
        new Promise<void>((resolve) => setTimeout(resolve, 3000)),
      ]);
    }
    const cached = await this.loadForMutation(userId, request.chatId);
    await this.sendState(userId, request.requestId, frontendSessionId, cached, {
      message:
        cancelled > 0
          ? `Cancelled ${cancelled} generation${cancelled === 1 ? "" : "s"}; the map was not changed.`
          : "No generation was running for this chat.",
      level: cancelled > 0 ? "info" : "info",
    });
  }

  private async handleResetCursor(
    userId: string,
    request: Extract<FrontendRequest, { type: "reset_cursor" }>,
    frontendSessionId?: string,
  ): Promise<void> {
    try {
      await this.queue.run(userId, async () => {
        const cached = await this.loadForMutation(userId, request.chatId);
        if (
          request.baseRevision !== undefined &&
          cached.doc.revision !== request.baseRevision
        ) {
          await this.rejectStale(userId, request.requestId, frontendSessionId, cached);
          return;
        }
        const staleEntries = cached.doc.journal.filter((entry) => entry.stale);
        let notice: Notice;
        if (request.mode === "reset_to_latest") {
          const current = materializeChat(cached.doc, cached.activeKeys);
          cached.doc = {
            ...cached.doc,
            baseline: current,
            journal: [],
            rerouteTargets: [],
            revision: cached.doc.revision + 1,
          };
          cached.state = current;
          notice = {
            message:
              staleEntries.length > 0
                ? `Accepted the current map state and reset the freshness cursor (${staleEntries.length} edited update${
                    staleEntries.length === 1 ? "" : "s"
                  } cleared).`
                : "Accepted the current map state and reset the freshness cursor.",
            level: "ok",
          };
        } else {
          const staleTargets = new Map<string, { messageId: string; swipeId: number }>();
          for (const entry of staleEntries) {
            if (!entry.messageId) continue;
            staleTargets.set(`${entry.messageId}:${entry.swipeId ?? 0}`, {
              messageId: entry.messageId,
              swipeId: entry.swipeId ?? 0,
            });
          }
          const processedTurns = { ...(cached.doc.processedTurns ?? {}) };
          for (const [key, turn] of Object.entries(processedTurns)) {
            if (staleTargets.has(`${turn.messageId}:${turn.swipeId}`)) delete processedTurns[key];
          }
          const rerouteTargets = [
            ...(cached.doc.rerouteTargets ?? []),
            ...staleTargets.values(),
          ].filter(
            (target, index, list) =>
              list.findIndex(
                (candidate) =>
                  candidate.messageId === target.messageId && candidate.swipeId === target.swipeId,
              ) === index,
          );
          cached.doc = {
            ...cached.doc,
            journal: cached.doc.journal.filter((entry) => !entry.stale),
            processedTurns,
            rerouteTargets,
            revision: cached.doc.revision + 1,
          };
          cached.state = materializeChat(cached.doc, cached.activeKeys);
          notice = {
            message:
              staleTargets.size > 0
                ? `Cleared ${staleTargets.size} edited turn${
                    staleTargets.size === 1 ? "" : "s"
                  }; the next Sync will re-route ${staleTargets.size === 1 ? "it" : "them"}.`
                : "No edited turns were waiting to be re-routed.",
            level: "info",
          };
        }
        await this.persistChatAndBroadcast(userId, cached);
        await this.sendState(userId, request.requestId, frontendSessionId, cached, notice);
      });
    } catch (error) {
      this.sendError(
        userId,
        request.requestId,
        frontendSessionId,
        "CURSOR_RESET_FAILED",
        error instanceof Error ? error.message : String(error),
      );
    }
  }

  private async handleConfirmContainment(
    userId: string,
    request: Extract<FrontendRequest, { type: "confirm_containment" }>,
    frontendSessionId?: string,
  ): Promise<void> {
    try {
      await this.queue.run(userId, async () => {
        const cached = await this.loadForMutation(userId, request.chatId);
        const entity = cached.state.entities[request.entityId];
        const suggestion = (cached.doc.containmentSuggestions ?? []).find(
          (candidate) => candidate.entityId === request.entityId,
        );
        if (!entity || !suggestion) {
          await this.sendState(
            userId,
            request.requestId,
            frontendSessionId,
            cached,
            { message: "That containment suggestion is no longer pending.", level: "info" },
          );
          return;
        }
        let nextEntity: EntityDef = { ...entity };
        if (request.mode === "anchor") {
          const slotId = request.slotId ?? entity.slotId ?? suggestion.slotId;
          const variant = slotId ? cached.variants[slotId] : undefined;
          const anchorId = request.anchorId ?? suggestion.anchorIds[0];
          const anchor = variant?.anchors.find((candidate) => candidate.id === anchorId);
          if (!variant || !anchor) {
            await this.sendState(
              userId,
              request.requestId,
              frontendSessionId,
              cached,
              { message: "That anchor is no longer available.", level: "warn" },
            );
            return;
          }
          nextEntity = {
            ...entity,
            slotId,
            roomId: anchor.roomId,
            parentId: anchor.id,
            relation: request.relation ?? "on",
          };
        } else if (request.mode === "room_only") {
          const slotId = request.slotId ?? entity.slotId ?? suggestion.slotId;
          const variant = slotId ? cached.variants[slotId] : undefined;
          const roomId = request.roomId ?? entity.roomId ?? suggestion.roomId;
          if (!variant || !variant.rooms.some((room) => room.id === roomId)) {
            await this.sendState(
              userId,
              request.requestId,
              frontendSessionId,
              cached,
              { message: "That room is no longer available.", level: "warn" },
            );
            return;
          }
          nextEntity = { ...entity, slotId, roomId };
          delete nextEntity.parentId;
          delete nextEntity.relation;
        }
        const remaining = (cached.doc.containmentSuggestions ?? []).filter(
          (candidate) => candidate.entityId !== request.entityId,
        );
        if (request.mode === "ignore") {
          cached.doc = {
            ...cached.doc,
            containmentSuggestions: remaining,
            revision: cached.doc.revision + 1,
          };
        } else {
          const nextState: ChatRuntimeState = {
            ...cached.state,
            entities: { ...cached.state.entities, [entity.id]: nextEntity },
          };
          stampManualMoves(cached.state, nextState);
          this.commitChatChange(cached, nextState, {
            source: "manual",
            label: `confirmed containment for ${entity.name}`,
          });
          cached.doc = {
            ...cached.doc,
            containmentSuggestions: remaining,
          };
        }
        await this.persistChatAndBroadcast(userId, cached);
        await this.sendState(
          userId,
          request.requestId,
          frontendSessionId,
          cached,
          {
            message:
              request.mode === "ignore"
                ? `Ignored the containment suggestion for ${entity.name}.`
                : request.mode === "room_only"
                  ? `Placed ${entity.name} at the room root.`
                  : `Placed ${entity.name} at the chosen anchor.`,
            level: "ok",
          },
        );
      });
    } catch (error) {
      this.sendError(
        userId,
        request.requestId,
        frontendSessionId,
        "CONTAINMENT_FAILED",
        error instanceof Error ? error.message : String(error),
      );
    }
  }

  private async handlePopulateMissingInteriors(
    userId: string,
    request: Extract<FrontendRequest, { type: "populate_missing_interiors" }>,
    frontendSessionId?: string,
  ): Promise<void> {
    const chatId = request.chatId;
    try {
      let startedRun: BackfillRun | undefined;
      await this.queue.run(userId, async () => {
        const cached = await this.loadForMutation(userId, chatId);
        if (!cached.world) throw new Error("Attach a world before populating interiors.");
        const action = request.action ?? "start";
        if (
          action === "start" ||
          action === "resume" ||
          action === "queue" ||
          action === "run_now"
        ) {
          await this.rollingBackup(
            userId,
            "populate_missing_interiors",
            {
              chatId,
              worldId: cached.world.id,
              doc: cached.doc,
              action,
            },
            `before backfill (${action})`,
          );
        }
        const key = this.key(userId, chatId);
        const active = this.backfillRuns.get(key);
        const existingQueue = cached.doc.backfillQueue;
        const maxPerBatch = Math.min(
          10,
          Math.max(
            1,
            Math.round(
              request.maxPerBatch ?? existingQueue?.maxPerBatch ?? 3,
            ),
          ),
        );
        if (action === "cancel") {
          if (active) active.cancelled = true;
          for (const run of this.generationRuns.values()) {
            if (run.chatId === chatId && run.action === "generate_interior") {
              run.controller.abort();
            }
          }
          const queue = existingQueue
            ? {
                ...existingQueue,
                status: "paused" as const,
                currentLocationId: undefined,
                items: existingQueue.items.map((item) =>
                  item.status === "running"
                    ? { ...item, status: "queued" as const, error: "Cancelled by the user." }
                    : item,
                ),
                updatedAt: Date.now(),
              }
            : null;
          if (queue) {
            cached.doc = {
              ...cached.doc,
              backfillQueue: queue,
              revision: cached.doc.revision + 1,
            };
            await this.persistChatAndBroadcast(userId, cached);
          }
          await this.sendState(
            userId,
            request.requestId,
            frontendSessionId,
            cached,
            {
              message: queue
                ? "Backfilled interior queue paused; the map was not changed."
                : "No backfill queue was running.",
              level: "info",
            },
          );
          return;
        }
        if (action === "skip") {
          const queue = existingQueue;
          if (!queue) {
            await this.sendState(userId, request.requestId, frontendSessionId, cached, {
              message: "No backfill queue exists.",
              level: "info",
            });
            return;
          }
          const targetId = request.itemId ?? queue.currentLocationId;
          const nextQueue = {
            ...queue,
            currentLocationId:
              targetId === queue.currentLocationId ? undefined : queue.currentLocationId,
            items: queue.items.map((item) =>
              item.id === targetId || item.locationId === targetId
                ? { ...item, status: "skipped" as const, error: "Skipped by the user." }
                : item,
            ),
            updatedAt: Date.now(),
          };
          cached.doc = {
            ...cached.doc,
            backfillQueue: nextQueue,
            revision: cached.doc.revision + 1,
          };
          await this.persistChatAndBroadcast(userId, cached);
          await this.sendState(userId, request.requestId, frontendSessionId, cached, {
            message: "Skipped that interior; the rest of the queue continues.",
            level: "info",
          });
          return;
        }
        if (active && existingQueue?.status === "running") {
          const queue = { ...existingQueue, maxPerBatch, updatedAt: Date.now() };
          cached.doc = {
            ...cached.doc,
            backfillQueue: queue,
            revision: cached.doc.revision + 1,
          };
          await this.persistChatAndBroadcast(userId, cached);
          await this.sendState(userId, request.requestId, frontendSessionId, cached, {
            message: "Interior backfill is already running.",
            level: "info",
          });
          return;
        }
        const missing = cached.world.locations.filter((location) => !location.slotId);
        let queue: BackfillQueue;
        if (!existingQueue || action === "start") {
          queue = {
            status:
              missing.length > 0
                ? action === "queue"
                  ? "paused"
                  : "running"
                : "done",
            maxPerBatch,
            items: missing.map((location) => ({
              id: `backfill_${location.id}`,
              locationId: location.id,
              locationName: location.name,
              status: "queued" as const,
              attempts: 0,
            })),
            completed: 0,
            failed: 0,
            createdAt: Date.now(),
            updatedAt: Date.now(),
            runToken: `backfill_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
          };
        } else {
          const known = new Map(
            existingQueue.items.map((item) => [item.locationId, item]),
          );
          const items = [...existingQueue.items];
          for (const location of missing) {
            if (!known.has(location.id)) {
              items.push({
                id: `backfill_${location.id}`,
                locationId: location.id,
                locationName: location.name,
                status: "queued",
                attempts: 0,
              });
            }
          }
          const normalized = items
            .filter((item) => missing.some((location) => location.id === item.locationId) || item.status === "done")
            .map((item) => {
              if (item.status === "running") {
                return { ...item, status: "queued" as const };
              }
              if (action === "run_now" && item.status === "failed") {
                const { error: _error, ...rest } = item;
                return { ...rest, status: "queued" as const };
              }
              return item;
            });
          queue = {
            ...existingQueue,
            status:
              action === "queue"
                ? "paused"
                : normalized.some((item) => item.status === "queued")
                  ? "running"
                  : "done",
            maxPerBatch,
            items: normalized,
            updatedAt: Date.now(),
            runToken: `backfill_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
          };
        }
        if (!queue.items.some((item) => item.status === "queued")) {
          queue = { ...queue, status: "done" };
        }
        cached.doc = {
          ...cached.doc,
          backfillQueue: queue,
          revision: cached.doc.revision + 1,
        };
        await this.persistChatAndBroadcast(userId, cached);
        const willRun = queue.status === "running";
        if (willRun) {
          const run: BackfillRun = {
            token: queue.runToken!,
            cancelled: false,
            userId,
            chatId,
            startedAt: Date.now(),
            calls: 0,
          };
          this.backfillRuns.set(this.key(userId, chatId), run);
          startedRun = run;
        }
        await this.sendState(userId, request.requestId, frontendSessionId, cached, {
          message: willRun
            ? `Backfilling ${queue.items.filter((item) => item.status === "queued").length} missing interior${
                queue.items.filter((item) => item.status === "queued").length === 1 ? "" : "s"
              } (up to ${maxPerBatch} per batch).`
            : "Every mapped place already has an interior.",
          level: "info",
        });
      });
      if (startedRun) {
        void this.runBackfillWorker(startedRun).catch((error) => {
          this.sendStatus(
            userId,
            `Backfill stopped: ${error instanceof Error ? error.message : String(error)}`,
            "warn",
            chatId,
          );
        });
      }
    } catch (error) {
      this.sendError(
        userId,
        request.requestId,
        frontendSessionId,
        "BACKFILL_FAILED",
        error instanceof Error ? error.message : String(error),
      );
    }
  }

  private async saveBackfill(
    userId: string,
    chatId: string,
    runToken: string | undefined,
    mutator: (queue: BackfillQueue) => BackfillQueue,
  ): Promise<BackfillQueue | null> {
    return this.queue.run(userId, async () => {
      const cached = await this.loadForMutation(userId, chatId);
      const current = cached.doc.backfillQueue;
      if (!current) return null;
      if (runToken !== undefined && current.runToken !== runToken) return null;
      const next = { ...mutator(current), updatedAt: Date.now() };
      cached.doc = {
        ...cached.doc,
        backfillQueue: next,
        revision: cached.doc.revision + 1,
      };
      await this.persistChatAndBroadcast(userId, cached);
      return next;
    });
  }

  /**
   * Sequential worker: one interior per model call, progress persisted after
   * every step, call cap enforced. A cancellation or a provider failure only
   * marks the item; it never leaves the chat bound to an invalid half-world.
   */
  private async runBackfillWorker(run: BackfillRun): Promise<void> {
    const key = this.key(run.userId, run.chatId);
    try {
      for (;;) {
        if (run.cancelled || this.backfillRuns.get(key) !== run) return;
        const cached = await this.loadForMutation(run.userId, run.chatId);
        const queue = cached.doc.backfillQueue;
        if (!queue || queue.status !== "running" || queue.runToken !== run.token) return;
        const next = queue.items.find((item) => item.status === "queued");
        if (!next) {
          await this.saveBackfill(run.userId, run.chatId, run.token, (current) => ({
            ...current,
            status: "done",
            currentLocationId: undefined,
            runToken: undefined,
          }));
          this.sendStatus(run.userId, "Interior backfill finished.", "ok", run.chatId);
          return;
        }
        const location = cached.world?.locations.find(
          (candidate) => candidate.id === next.locationId,
        );
        if (!location) {
          await this.saveBackfill(run.userId, run.chatId, run.token, (current) => ({
            ...current,
            items: current.items.map((item) =>
              item.id === next.id
                ? { ...item, status: "skipped", error: "Location no longer exists." }
                : item,
            ),
          }));
          continue;
        }
        if (location.slotId) {
          await this.saveBackfill(run.userId, run.chatId, run.token, (current) => ({
            ...current,
            completed: current.completed + 1,
            items: current.items.map((item) =>
              item.id === next.id ? { ...item, status: "done" } : item,
            ),
          }));
          continue;
        }
        if (run.calls >= queue.maxPerBatch) {
          await this.saveBackfill(run.userId, run.chatId, run.token, (current) => ({
            ...current,
            status: "paused",
            currentLocationId: undefined,
            runToken: undefined,
          }));
          this.sendStatus(
            run.userId,
            `Interior backfill paused after ${queue.maxPerBatch} call${
              queue.maxPerBatch === 1 ? "" : "s"
            }; resume to continue.`,
            "info",
            run.chatId,
          );
          return;
        }
        run.calls += 1;
        await this.saveBackfill(run.userId, run.chatId, run.token, (current) => ({
          ...current,
          currentLocationId: next.locationId,
          items: current.items.map((item) =>
            item.id === next.id
              ? { ...item, status: "running", attempts: item.attempts + 1 }
              : item,
          ),
        }));
        await this.handleGenerateInterior(
          run.userId,
          {
            type: "generate_interior",
            chatId: run.chatId,
            locationId: next.locationId,
            sizeTier: "quick",
          },
          undefined,
          true,
        );
        if (run.cancelled || this.backfillRuns.get(key) !== run) {
          await this.saveBackfill(run.userId, run.chatId, run.token, (current) => ({
            ...current,
            status: "paused",
            currentLocationId: undefined,
            items: current.items.map((item) =>
              item.id === next.id
                ? { ...item, status: "queued", error: "Cancelled by the user." }
                : item,
            ),
          }));
          return;
        }
        const after = await this.loadForMutation(run.userId, run.chatId);
        const finished = Boolean(
          after.world?.locations.find((candidate) => candidate.id === next.locationId)?.slotId,
        );
        await this.saveBackfill(run.userId, run.chatId, run.token, (current) => ({
          ...current,
          currentLocationId: undefined,
          completed: current.completed + (finished ? 1 : 0),
          failed: current.failed + (finished ? 0 : 1),
          items: current.items.map((item) =>
            item.id === next.id
              ? finished
                ? { ...item, status: "done" }
                : {
                    ...item,
                    status: "failed",
                    error: "Interior generation failed; use Run now to retry or Skip.",
                  }
              : item,
          ),
        }));
      }
    } finally {
      const active = this.backfillRuns.get(key);
      if (active === run) this.backfillRuns.delete(key);
    }
  }

  private async handleRunAutoGenerationNow(
    userId: string,
    request: Extract<FrontendRequest, { type: "run_auto_generation_now" }>,
    frontendSessionId?: string,
  ): Promise<void> {
    const chatId = request.chatId;
    try {
      let pending: PendingUnmapped | undefined;
      await this.queue.run(userId, async () => {
        const cached = await this.loadForMutation(userId, chatId);
        pending = (cached.doc.pendingUnmapped ?? [])[0];
        if (!pending) {
          await this.sendState(userId, request.requestId, frontendSessionId, cached, {
            message: "No unmapped mentions are queued.",
            level: "info",
          });
          return;
        }
        // Explicit user override: clear the cooldown stamp and run one call.
        cached.doc = { ...cached.doc, lastAutoGenerationAt: 0 };
        await writeChat(userId, cached.doc);
        this.autoGenerationAt.set(chatId, 0);
        await this.sendState(userId, request.requestId, frontendSessionId, cached, {
          message: `Running the queued auto-generation for "${pending.mention}" (cooldown overridden).`,
          level: "info",
        });
      });
      if (pending) {
        void this.autoGenerateFromPending(userId, chatId, { pending });
      }
    } catch (error) {
      this.sendError(
        userId,
        request.requestId,
        frontendSessionId,
        "AUTO_GENERATION_FAILED",
        error instanceof Error ? error.message : String(error),
      );
    }
  }

  private async handleDismissUnmapped(
    userId: string,
    request: Extract<FrontendRequest, { type: "dismiss_unmapped" }>,
    frontendSessionId?: string,
  ): Promise<void> {
    await this.queue.run(userId, async () => {
      const cached = await this.loadForMutation(userId, request.chatId);
      const pending = (cached.doc.pendingUnmapped ?? []).filter(
        (candidate) => candidate.id !== request.id,
      );
      if (pending.length === (cached.doc.pendingUnmapped ?? []).length) {
        await this.sendState(userId, request.requestId, frontendSessionId, cached);
        return;
      }
      cached.doc = {
        ...cached.doc,
        pendingUnmapped: pending,
        revision: cached.doc.revision + 1,
      };
      await this.persistChatAndBroadcast(userId, cached);
      await this.sendState(userId, request.requestId, frontendSessionId, cached, {
        message: "Unmapped suggestion dismissed.",
        level: "info",
      });
    });
  }

  private async handleToggleRoomFlag(
    userId: string,
    request: Extract<FrontendRequest, { type: "toggle_room_flag" }>,
    frontendSessionId?: string,
  ): Promise<void> {
    const cached = await this.loadForMutation(userId, request.chatId);
    if (cached.doc.revision !== request.baseRevision) {
      await this.rejectStale(userId, request.requestId, frontendSessionId, cached);
      return;
    }
    if (!["locked", "dark", "broken"].includes(request.flag)) {
      this.sendError(userId, request.requestId, frontendSessionId, "BAD_REQUEST", "Unknown room flag.");
      return;
    }
    const result = setRoomFlags(cached.state, request.slotId, request.roomId, {
      [request.flag]: request.value,
    });
    if (!result.ok) {
      this.sendError(userId, request.requestId, frontendSessionId, result.error.code, result.error.message);
      return;
    }
    if (statesEqual(cached.state, result.state)) {
      await this.sendState(userId, request.requestId, frontendSessionId, cached);
      return;
    }
    const appended = appendEntry(cached.doc, {
      key: cached.tipKey,
      source: "manual",
      before: cached.state,
      after: result.state,
      label: `set ${request.flag} ${request.value ? "on" : "off"} ${request.slotId}:${request.roomId}`,
    });
    cached.doc = { ...appended.doc, revision: cached.doc.revision + 1 };
    cached.state = result.state;
    await this.persistChatAndBroadcast(userId, cached);
    await this.sendState(userId, request.requestId, frontendSessionId, cached, {
      message: `Room ${request.flag} ${request.value ? "enabled" : "disabled"}.`,
      level: "ok",
    });
  }

  /**
   * Keep group membership in sync with chat metadata. Names use message names
   * first, then read-only character lookup, then "Character". Removed members
   * are archived (never deleted); muted members stay placed and marked muted.
   */
  private async resyncGroupMembership(
    userId: string,
    cached: CachedChat,
  ): Promise<boolean> {
    if (cached.viewMode !== "chat" || !cached.world || !cached.hostChat) return false;
    const metadata = (cached.hostChat.metadata ?? {}) as Record<string, unknown>;
    if (metadata.group !== true) return false;
    const members = groupMemberIds(cached.hostChat);
    const muted = mutedMemberIds(cached.hostChat);
    const baseline = {
      ...cached.doc.baseline,
      activeVariants: { ...cached.doc.baseline.activeVariants },
      entities: Object.fromEntries(
        Object.entries(cached.doc.baseline.entities).map(([id, entity]) => [id, { ...entity }]),
      ),
      roomFlags: Object.fromEntries(
        Object.entries(cached.doc.baseline.roomFlags).map(([key, flags]) => [key, { ...flags }]),
      ),
    };
    let messages: ChatGetMessageDTO[] = [];
    try {
      messages = (await readChatSpine(cached.doc.chatId)).messages;
    } catch {
      messages = [];
    }
    const messageNames = new Map<string, string>();
    for (const message of messages) {
      if (message.is_user) continue;
      const id = message.extra?.character_id;
      if (typeof id === "string" && id && message.name) messageNames.set(id, message.name);
    }
    const activeSpeakerId = (() => {
      for (let index = messages.length - 1; index >= 0; index -= 1) {
        const message = messages[index]!;
        if (message.is_user) continue;
        const id = message.extra?.character_id;
        if (typeof id === "string" && id) return `character:${id}`;
      }
      return null;
    })();
    const anchorEntity =
      (activeSpeakerId ? cached.state.entities[activeSpeakerId] : undefined) ??
      Object.values(cached.state.entities).find(
        (entity) => entity.slotId && entity.roomId && !entity.archived,
      );
    const memberSet = new Set(members);
    let joined = 0;
    let removed = 0;
    let mutedChanges = 0;
    let changed = false;
    const joinedIds: string[] = [];
    const removedIds: string[] = [];

    const detachChildren = (parentId: string) => {
      const parent = baseline.entities[parentId];
      if (!parent) return;
      for (const child of Object.values(baseline.entities)) {
        if (child.parentId !== parentId) continue;
        delete child.parentId;
        delete child.relation;
        if (parent.slotId && parent.roomId) {
          child.slotId = parent.slotId;
          child.roomId = parent.roomId;
        }
        changed = true;
      }
    };

    for (const characterId of members) {
      const id = `character:${characterId}`;
      let entity = baseline.entities[id];
      if (!entity) {
        let name = messageNames.get(characterId) ?? null;
        if (!name) name = await resolveCharacterName(userId, characterId);
        const fallbackSlot = anchorEntity?.slotId ?? Object.keys(cached.variants)[0] ?? undefined;
        const variant = fallbackSlot ? cached.variants[fallbackSlot] : undefined;
        const fallbackRoom =
          anchorEntity?.roomId ??
          (variant ? entryRoomFor(variant)?.id : undefined);
        const locationId =
          anchorEntity?.locationId ??
          (fallbackSlot && cached.world ? worldLocationForSlot(cached.world, fallbackSlot) : undefined) ??
          cached.world.locations[0]?.id ??
          "";
        entity = {
          id,
          name: name ?? "Character",
          kind: "character",
          tier: "main_ensemble",
          characterId,
          locationId,
          slotId: fallbackSlot,
          roomId: fallbackRoom,
        };
        if (muted.has(characterId)) entity.muted = true;
        baseline.entities[id] = entity;
        joinedIds.push(id);
        joined += 1;
        changed = true;
      } else {
        let needsWrite = false;
        if (entity.archived) {
          entity.archived = false;
          joinedIds.push(id);
          joined += 1;
          needsWrite = true;
        }
        if (muted.has(characterId) && !entity.muted) {
          entity.muted = true;
          mutedChanges += 1;
          needsWrite = true;
        } else if (!muted.has(characterId) && entity.muted) {
          delete entity.muted;
          mutedChanges += 1;
          needsWrite = true;
        }
        if (entity.name === "Character") {
          const name = messageNames.get(characterId) ?? (await resolveCharacterName(userId, characterId));
          if (name) {
            entity.name = name;
            needsWrite = true;
          }
        }
        if (needsWrite) changed = true;
      }
    }

    for (const entity of Object.values(baseline.entities)) {
      if (entity.kind !== "character" || !entity.characterId) continue;
      if (memberSet.has(entity.characterId)) continue;
      if (!entity.archived) {
        entity.archived = true;
        detachChildren(entity.id);
        removedIds.push(entity.id);
        removed += 1;
        changed = true;
      }
    }

    if (!changed) return false;
    const beforeState = cached.state;
    const baselineDoc: ChatDocument = {
      ...cached.doc,
      worldId: cached.world.id,
      baseline,
    };
    const afterState = materializeChat(baselineDoc, cached.activeKeys);
    // Older active journal entries can overwrite the baseline's cached
    // archive/mute bits when they contain an entity snapshot. Re-assert the
    // membership transition on the visible state so the removal is immediate
    // and remains reversible through this system entry.
    for (const id of joinedIds) {
      if (!afterState.entities[id] && baseline.entities[id]) {
        afterState.entities[id] = { ...baseline.entities[id]! };
      }
      if (afterState.entities[id]) {
        afterState.entities[id]!.archived = false;
      }
    }
    for (const characterId of members) {
      const id = `character:${characterId}`;
      const entity = afterState.entities[id];
      if (!entity) continue;
      if (muted.has(characterId)) entity.muted = true;
      else delete entity.muted;
    }
    for (const id of removedIds) {
      const entity = afterState.entities[id];
      if (!entity) continue;
      entity.archived = true;
      for (const child of Object.values(afterState.entities)) {
        if (child.parentId !== id) continue;
        delete child.parentId;
        delete child.relation;
        if (entity.slotId && entity.roomId) {
          child.slotId = entity.slotId;
          child.roomId = entity.roomId;
        }
      }
    }
    const appended = appendEntry(baselineDoc, {
      key: cached.tipKey,
      source: "system",
      before: beforeState,
      after: afterState,
      label: `group sync: +${joined} -${removed} muted ${mutedChanges}`,
    });
    const nextDoc: ChatDocument = {
      ...appended.doc,
      revision: cached.doc.revision + 1,
    };
    cached.doc = nextDoc;
    cached.state = materializeChat(nextDoc, cached.activeKeys);
    await writeChat(userId, cached.doc);
    this.broadcastRevision(userId, cached.doc.chatId, cached.doc.revision);
    return true;
  }

  /** Called by the prompt interceptor; never performs I/O. */
  promptContext(
    userId: string,
    chatId: string,
  ): {
    state: ChatRuntimeState;
    variants: Record<string, VariantDef>;
    world: WorldDef | null;
    settings: MapSettings;
    fallbackCharacterId: string | null;
    generationCharacterId: string | null;
    currentTurnIndex: number | null;
  } | null {
    const cached = this.cache.get(this.key(userId, chatId));
    if (!cached) return null;
    return {
      state: cached.state,
      variants: cached.variants,
      world: cached.world,
      settings: cached.settings,
      fallbackCharacterId: cached.fallbackCharacterId ?? null,
      generationCharacterId:
        this.generationTargets.get(this.key(userId, chatId)) ?? null,
      currentTurnIndex: cached.currentTurnIndex ?? null,
    };
  }

  private userIdOrLast(userId: string | undefined): string | null {
    if (userId) {
      this.lastUserId = userId;
      return userId;
    }
    return this.lastUserId;
  }

  /**
   * Best-effort chat-fork remap. Fast path uses a runtime `messageIdMap` when
   * the host supplies one; otherwise match the live prefix and stop at the
   * first divergence. The parent bound is never mutated and no LLM is called.
   */
  async handleChatForked(userId: string | undefined, payload: unknown): Promise<void> {
    const owner = this.userIdOrLast(userId);
    if (!owner || !payload || typeof payload !== "object") return;
    const data = payload as Record<string, unknown>;
    const sourceChatId =
      typeof data.sourceChatId === "string" ? data.sourceChatId : null;
    const forkedChatId =
      typeof data.forkedChatId === "string"
        ? data.forkedChatId
        : data.chat && typeof data.chat === "object" &&
            typeof (data.chat as Record<string, unknown>).id === "string"
          ? ((data.chat as Record<string, unknown>).id as string)
          : null;
    if (!sourceChatId || !forkedChatId || sourceChatId === forkedChatId) return;
    try {
      await this.queue.run(owner, async () => {
        if (await chatExists(owner, forkedChatId)) return;
        const parentDoc = await readChat(owner, sourceChatId);
        if (!parentDoc || parentDoc.worldId === null) return;
        let parentSpine: Awaited<ReturnType<typeof readChatSpine>>;
        let forkSpine: Awaited<ReturnType<typeof readChatSpine>>;
        try {
          parentSpine = await readChatSpine(sourceChatId);
          forkSpine = await readChatSpine(forkedChatId);
        } catch {
          return;
        }
        const chatRow =
          data.chat && typeof data.chat === "object"
            ? (data.chat as Record<string, unknown>)
            : null;
        const runtimeMap = data.messageIdMap ?? chatRow?.messageIdMap;
        const remap = remapChatDocumentForFork({
          parentDoc,
          parentMessages: parentSpine.messages,
          forkMessages: forkSpine.messages,
          forkChatId: forkedChatId,
          messageIdMap: runtimeMap,
        });
        if (remap.matched === 0) {
          this.sendStatus(
            owner,
            "No matching prefix found; no map state was copied to the fork.",
            "info",
            forkedChatId,
          );
          return;
        }
        // Materialize once to catch any journal/key invariant problem before
        // persisting. State itself is derived on load and never stored.
        materializeChat(remap.doc, forkSpine.activeKeys);
        await writeChat(owner, remap.doc);
        this.cache.delete(this.key(owner, forkedChatId));
        this.sendStatus(
          owner,
          `Forked map state through message ${remap.matched}.`,
          "ok",
          forkedChatId,
        );
      });
    } catch (error) {
      console.warn("[spindle_map] fork remap failed", error);
    }
  }

  async handleSwipeChanged(userId: string | undefined, chatId: string): Promise<void> {
    const owner = this.userIdOrLast(userId);
    if (!owner) return;
    await this.queue.run(owner, async () => {
      try {
        if (!(await chatExists(owner, chatId))) return;
        const previousCached = this.cache.get(this.key(owner, chatId));
        const previous = previousCached?.state;
        const previousRevision = previousCached?.doc.revision;
        const previousRewound = previousCached?.doc.lastRewoundToTurn;
        const loaded = await this.loadContextInternal(owner, chatId, "chat", chatId, false);
        if (!loaded) return;
        if (!previous) {
          if (
            activeEntries(loaded.doc, loaded.activeKeys).length === 0 &&
            loaded.doc.lastRewoundToTurn === previousRewound
          ) {
            return;
          }
        } else if (
          statesEqual(previous, loaded.state) &&
          previousRevision === loaded.doc.revision &&
          previousRewound === loaded.doc.lastRewoundToTurn
        ) {
          return;
        }
        loaded.doc = { ...loaded.doc, revision: loaded.doc.revision + 1 };
        await writeChat(owner, loaded.doc);
        this.broadcastRevision(owner, chatId, loaded.doc.revision);
      } catch (error) {
        console.warn("[spindle_map] swipe refresh failed", error);
      }
    });
  }

  async handleMessageEdited(
    userId: string | undefined,
    chatId: string,
    message: Pick<ChatGetMessageDTO, "id" | "swipe_id">,
  ): Promise<void> {
    const owner = this.userIdOrLast(userId);
    if (!owner) return;
    await this.queue.run(owner, async () => {
      try {
        if (!(await chatExists(owner, chatId))) return;
        const doc = await readChat(owner, chatId);
        if (!doc) return;
        const stale = markMessageStale(doc, message.id, message.swipe_id);
        let previousRevision = doc.revision;
        if (stale.changed > 0) {
          const nextDoc = { ...stale.doc, revision: stale.doc.revision + 1 };
          await writeChat(owner, nextDoc);
          const cached = this.cache.get(this.key(owner, chatId));
          if (cached) cached.doc = nextDoc;
          this.broadcastRevision(owner, chatId, nextDoc.revision);
          previousRevision = nextDoc.revision;
        }
        // Content edits can invalidate checkpoints; reloading detects the
        // divergence and persists the rewind (with its own revision bump).
        const loaded = await this.loadContextInternal(
          owner,
          chatId,
          "chat",
          chatId,
          false,
        );
        if (loaded && loaded.doc.revision > previousRevision) {
          this.broadcastRevision(owner, chatId, loaded.doc.revision);
        }
      } catch (error) {
        console.warn("[spindle_map] stale mark failed", error);
      }
    });
  }

  async handleChatDeleted(userId: string | undefined, chatId: string): Promise<void> {
    const owner = this.userIdOrLast(userId);
    if (!owner) return;
    this.cache.delete(this.key(owner, chatId));
    this.diagnostics.delete(this.key(owner, chatId));
    this.generationTargets.delete(this.key(owner, chatId));
    this.aliasLoreCache.delete(this.key(owner, chatId));
  }

  /**
   * Refresh the in-memory prompt cache from the host chat. Host events call
   * this for chat creation, switching, metadata changes and sent messages so
   * the next generation has current active keys even if the map tab was not
   * opened during this chat. Unbound chats stay untouched and are not given a
   * map document here; the frontend's explicit get_state owns that step.
   */
  async warmChatSession(userId: string | undefined, chatId: string): Promise<void> {
    const owner = this.userIdOrLast(userId);
    if (!owner || !chatId) return;
    await this.queue.run(owner, async () => {
      try {
        const exists = await chatExists(owner, chatId);
        if (!exists) return;
        const loaded = await this.loadContextInternal(
          owner,
          chatId,
          "chat",
          chatId,
          false,
        );
        if (!loaded) return;
        if (loaded.world) {
          const groupChanged = await this.resyncGroupMembership(owner, loaded);
          if (loaded.silentBaselineChanged && !groupChanged) {
            loaded.doc = { ...loaded.doc, revision: loaded.doc.revision + 1 };
            await writeChat(owner, loaded.doc);
            this.broadcastRevision(owner, chatId, loaded.doc.revision);
          }
        }
      } catch (error) {
        console.warn("[spindle_map] chat session refresh failed", chatId, error);
      }
    });
  }

}

// Small exports useful to backend tests and diagnostics without exposing the
// service internals as public API.
export { RELATIONS, SCHEMA_VERSION };
