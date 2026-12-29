import type {
  DecisionAnswer,
  DecisionDescription,
  DecisionQuestion,
  DecisionState,
} from "lumiverse-spindle-types";
import {
  ANCHOR_TOP_K,
  CHOICE_OPTION_LIMIT,
  MACRO_SENTINELS,
  PARENT_SENTINEL,
  ROOM_SENTINELS,
  prefilter,
} from "../../core/prefilter.ts";
import {
  setEntityParent,
  setRoomFlags,
  type MutationEnv,
  type ReparentTarget,
} from "../../core/reducer.ts";
import {
  roomKey,
  type AgendaItem,
  type ChatRuntimeState,
  type EntityDef,
  type InTransitState,
  type RoomFlags,
  type StoryClock,
  type VariantDef,
  type WorldDef,
} from "../../core/schema.ts";
import { roomFlagThreshold, type MapSettings } from "../../core/settings.ts";
import { parseSceneFooter, resolveScenePlacement } from "../../core/sceneLocation.ts";
import {
  isAgendaItemExpired,
  isAgendaNowOrOverdue,
  sortActiveAgendaItems,
} from "../../core/schedule.ts";
import {
  aliasContentTokens as coreAliasContentTokens,
  aliasTokens as coreAliasTokens,
  entityAliasNames,
  locationAliasNames,
  pronounOwners,
  type AliasTable,
} from "../../core/aliasTable.ts";
import {
  matchLocationAliasDetailed,
  matchRoomAliasDetailed,
} from "../../core/locationMatch.ts";
import {
  entityPlace,
  placeChanged,
  stampCascadeTraces,
  stampInTransit,
  stampMoveTrace,
  type MoveDisposition,
} from "../../core/moveTrace.ts";
import type { SceneSignal } from "../../core/sceneSignals.ts";
import {
  nearestLocations,
  reachableLocations,
  slotIdsForLocations,
} from "../../core/topology.ts";


export const ALL_SENTINELS = [
  "__stay__",
  PARENT_SENTINEL,
  "__leave_building__",
  "__unmapped__",
  "__unmapped_room__",
] as const;

export const LOCATION_SENTINELS = ["__stay__", "__unmapped__"] as const;
export const INTERIOR_SENTINELS = [
  "__stay__",
  "__leave_building__",
  "__unmapped_room__",
] as const;
export const PARENT_SENTINELS = ["__stay__", PARENT_SENTINEL] as const;
export const RELATION_IDS = [
  "in",
  "on",
  "under",
  "behind",
  "beside",
  "leaning_on",
  "seated_at",
  "attached_to",
  "held_by",
] as const;

/**
 * Movement is deliberately more eager than other decisions: a scene cut or a
 * confident destination choice should pull characters even when the model is
 * unsure whether they "moved" in the strict sense. Other decisions keep the
 * user's configured thresholds.
 */
export const MOVEMENT_THRESHOLD_CAPS = Object.freeze({
  noul: 0.5,
  probability: 0.55,
  confidence: 0.35,
});

export function movementThresholds(settings: MapSettings) {
  return {
    noulThreshold: Math.min(settings.thresholds.noulThreshold, MOVEMENT_THRESHOLD_CAPS.noul),
    choiceProbThreshold: Math.min(
      settings.thresholds.choiceProbThreshold,
      MOVEMENT_THRESHOLD_CAPS.probability,
    ),
    choiceConfidenceThreshold: Math.min(
      settings.thresholds.choiceConfidenceThreshold,
      MOVEMENT_THRESHOLD_CAPS.confidence,
    ),
  };
}

export const RELATION_CRITERIA: Record<string, string> = {
  in: "Inside a container, enclosure, or room-scale interior.",
  on: "Resting on top of a horizontal surface (top contact, not sitting in furniture).",
  under: "Beneath an object, lower than it and at least partly covered by it.",
  behind: "At the back side of an object, partly hidden by it from the viewpoint.",
  beside: "Next to an object without resting on it, sitting in it, or leaning against it.",
  leaning_on: "Propped at an angle against an object for support.",
  seated_at: "Occupying a chair, stool, bench, bed seat, or other seat; a sitting posture.",
  attached_to: "Fastened or connected to an object as a fixture or accessory.",
  held_by: "Carried in a character's hand or arms; the parent is the holder.",
};

export const SENTINEL_LABELS: Record<string, string> = {
  __stay__: "Stay where they are",
  [PARENT_SENTINEL]: "Room root (no parent object)",
  __leave_building__: "Outside the interior (location root)",
  __unmapped__: "A location not yet mapped",
  __unmapped_room__: "A room not yet mapped",
};

export type DecisionField =
  | "move"
  | "loc"
  | "room"
  | "parent"
  | "relation"
  | "flag";

export interface DecisionQuestionMeta {
  key: string;
  kind: "noul" | "choice";
  field: DecisionField;
  entityId?: string;
  roomKey?: string;
  flag?: keyof RoomFlags;
  optionLabels?: Record<string, string>;
}

export interface DecisionPlan {
  meta: Record<string, DecisionQuestionMeta>;
  order: string[];
}

export interface BuiltDecisionQuestions {
  questions: Record<string, DecisionQuestion>;
  plan: DecisionPlan;
  state: DecisionState;
  activeSpeakerId: string | null;
  /** Topology scope used to prune `state` (absent when pruning was off). */
  scope?: DecisionScope;
  /** Unscoped compact state for before/after token telemetry. */
  fullState?: DecisionState;
}

export interface DecisionBatch {
  keys: string[];
  questions: Record<string, DecisionQuestion>;
}

export interface DestinationContainmentBuild {
  built: BuiltDecisionQuestions;
  /** Moved entities that need no Pass 2 because the destination has no possible parent. */
  skipped: Array<{ entityId: string; reason: string }>;
}

export interface UnmappedCandidate {
  kind: "location" | "room";
  mention: string;
  mentionHash: string;
}

export interface ApplyDecisionInput {
  answers: Record<string, DecisionAnswer>;
  plan: DecisionPlan;
  variants: Record<string, VariantDef>;
  world: WorldDef;
  settings: MapSettings;
  /** Entity ids changed by a user/remap while the call was in flight. */
  blockedEntityIds?: ReadonlySet<string>;
  blockedRoomKeys?: ReadonlySet<string>;
  /** Best embedding similarity for an entity's location choice, when enabled. */
  locationBestSimilarity?: Record<string, number>;
  /** Synced alias table (cards/lorebooks) used for deterministic fallbacks. */
  aliasTable?: AliasTable;
  /** Provenance overrides for deterministic moves (footer/scene-cut/manual). */
  moveDispositions?: Record<string, MoveDisposition>;
  /** Exact destinations applied after the model loop (scene-cuts). */
  forcedMoves?: Record<
    string,
    { locationId: string; slotId?: string; roomId?: string }
  >;
  /** Transient travel state stamped after the loop (in-transit scenes). */
  inTransit?: Record<
    string,
    { toLocationId?: string; mode?: InTransitState["mode"]; label?: string }
  >;
  /** Zero-based message index for `lastMoveTrace`. */
  turnIndex?: number;
  /** Short excerpt from the routed message for `lastMoveTrace`. */
  sourceText?: string;
  mention: string;
  mentionHash: string;
}

export interface ApplyDecisionResult {
  state: ChatRuntimeState;
  appliedEntities: string[];
  appliedFlags: string[];
  skippedManual: number;
  skippedLowConfidence: number;
  skippedInvalid: string[];
  unmapped: UnmappedCandidate[];
  /** Per-question outcome used by the in-memory tuning ring buffer. */
  questionOutcomes: Record<
    string,
    {
      outcome: "applied" | "skipped" | "manual" | "invalid" | "unmapped" | "noop";
      reason: string;
    }
  >;
}

function cloneState(state: ChatRuntimeState): ChatRuntimeState {
  return {
    schemaVersion: state.schemaVersion,
    chatId: state.chatId,
    worldId: state.worldId,
    activeVariants: { ...state.activeVariants },
    entities: Object.fromEntries(
      Object.entries(state.entities).map(([id, entity]) => [id, { ...entity }]),
    ),
    roomFlags: Object.fromEntries(
      Object.entries(state.roomFlags).map(([key, flags]) => [key, { ...flags }]),
    ),
  };
}

function locationForSlot(world: WorldDef, slotId: string): string | undefined {
  return world.locations.find((location) => location.slotId === slotId)?.id;
}

function entryRoom(variant: VariantDef): string | undefined {
  return (
    variant.rooms.find((room) => room.role === "entry")?.id ??
    variant.rooms.find((room) => room.id === "entry")?.id ??
    variant.rooms[0]?.id
  );
}

/**
 * Our injected system suffix must never become part of the turn narration
 * sent back into `state` or used for name/alias matching.
 */
export function stripSpatialMapSuffix(text: string): string {
  if (!text) return "";
  const match = text.search(/\n?\[Spatial Map(?::[^\]]*)?\][\s\S]*$/);
  return match >= 0 ? text.slice(0, match).trimEnd() : text;
}

function normalizedAlias(value: string): string {
  return value.trim().toLowerCase();
}

function entityAliases(entity: EntityDef, table?: AliasTable): string[] {
  return entityAliasNames(entity, table);
}

const ALIAS_STOP_WORDS = new Set([
  "the",
  "a",
  "an",
  "of",
  "at",
  "on",
  "in",
  "and",
  "to",
  "for",
  // Generic place nouns are too weak to route on their own ("Night Market"
  // must not become Midtown Market Hall just because it contains "market").
  "market",
  "station",
  "park",
  "hall",
  "cafe",
  "library",
  "center",
  "centre",
  "plaza",
  "street",
  "road",
  "avenue",
  "alley",
  "house",
  "room",
  "lobby",
  "floor",
  "bar",
  "shop",
  "store",
  "tower",
  "estate",
  "dorm",
  "district",
  "quarter",
  "studio",
  "arcade",
  "garden",
  "gate",
  "yard",
  "bridge",
  "building",
  "river",
  "riverside",
  "harbor",
  "harbour",
  "old",
]);

function aliasTokens(value: string): string[] {
  return value
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter((token) => token.length >= 2);
}

/** Tokens that can carry a distinctive shortcut; generic place nouns cannot. */
function aliasContentTokens(value: string): string[] {
  return aliasTokens(value).filter((token) => !ALIAS_STOP_WORDS.has(token));
}

function aliasMatchScore(mention: string, name: string): number {
  const haystack = ` ${aliasTokens(mention).join(" ")} `;
  const nameTokens = aliasTokens(name);
  if (nameTokens.length === 0 || haystack.trim().length === 0) return 0;
  const full = nameTokens.join(" ");
  if (haystack.includes(` ${full} `)) return 1;
  const present = nameTokens.filter((token) => haystack.includes(` ${token} `));
  const coverage = present.length / nameTokens.length;
  const specificity = nameTokens.length === 1 && nameTokens[0]!.length < 4 ? 0.5 : 1;
  return coverage * specificity;
}

/**
 * Deterministic alias fallback before a location is flagged unmapped. The
 * model can answer "__unmapped__" for an obvious shorthand ("HQ", "the
 * station"); if the mention contains a mapped place's canonical tokens, route
 * there instead of spending a prompt-chip and a later generation call.
 */
function aliasAcronym(tokens: string[]): string {
  return tokens.length >= 2 ? tokens.map((token) => token[0]).join("") : "";
}

export function matchLocationAlias(
  mention: string,
  world: WorldDef,
  table?: AliasTable,
): WorldDef["locations"][number] | null {
  return matchLocationAliasDetailed(mention, world, table)?.target ?? null;
}

export function matchRoomAlias(
  mention: string,
  variant: VariantDef,
): VariantDef["rooms"][number] | null {
  return matchRoomAliasDetailed(mention, variant)?.target ?? null;
}

function containsAlias(haystack: string, needle: string): boolean {
  if (!needle) return false;
  let from = 0;
  while (from <= haystack.length - needle.length) {
    const index = haystack.indexOf(needle, from);
    if (index < 0) return false;
    const before = index === 0 ? "" : haystack[index - 1]!;
    const after = index + needle.length >= haystack.length ? "" : haystack[index + needle.length]!;
    if (!/[a-z0-9]/.test(before) && !/[a-z0-9]/.test(after)) return true;
    from = index + 1;
  }
  return false;
}

function isMentioned(
  entity: EntityDef,
  recentText: string,
  table?: AliasTable,
): boolean {
  const haystack = recentText.toLowerCase();
  return entityAliases(entity, table).some((alias) => containsAlias(haystack, alias));
}

interface DecisionEntitySelection {
  entities: EntityDef[];
  activeRoom: string | null;
}

/**
 * Phase 3 ensemble pruning. Full move/parent/relation questions are limited to
 * the active speaker, the tracked persona, non-muted entities in the active
 * room, and entities explicitly named in the recent turn.
 */
function decisionEntities(
  state: ChatRuntimeState,
  activeSpeakerId: string | null,
  settings: MapSettings,
  recentText: string,
  aliasTable?: AliasTable,
): DecisionEntitySelection {
  const speaker = activeSpeakerId ? state.entities[activeSpeakerId] : undefined;
  const activeRoom =
    speaker?.slotId !== undefined && speaker.roomId !== undefined
      ? `${speaker.slotId}:${speaker.roomId}`
      : null;
  const candidates = Object.values(state.entities).filter(
    (entity) =>
      (entity.kind === "character" || entity.kind === "persona") &&
      (entity.kind !== "persona" || settings.trackPersona) &&
      entity.tier === "main_ensemble" &&
      !entity.archived,
  );
  const isSpeaker = (entity: EntityDef) => entity.id === activeSpeakerId;
  const isPersona = (entity: EntityDef) => entity.kind === "persona" && settings.trackPersona;
  const pronouns = pronounOwners(
    aliasTable,
    candidates.map((entity) => entity.id),
  );
  const pronounMentioned = (entity: EntityDef): boolean => {
    const haystack = recentText.toLowerCase();
    for (const [pronoun, owners] of pronouns) {
      if (owners.length !== 1 || owners[0] !== entity.id) continue;
      const parts = pronoun.split("/").flatMap((part) => part.split("/"));
      if (parts.some((part) => containsAlias(haystack, part))) return true;
    }
    return false;
  };
  const inActiveRoom = (entity: EntityDef) =>
    activeRoom !== null &&
    entity.slotId !== undefined &&
    entity.roomId !== undefined &&
    `${entity.slotId}:${entity.roomId}` === activeRoom;
  const included = candidates.filter((entity) => {
    if (isSpeaker(entity)) return true;
    if (isPersona(entity)) return true;
    if (isMentioned(entity, recentText, aliasTable) || pronounMentioned(entity)) return true;
    if (inActiveRoom(entity) && !entity.muted) return true;
    return false;
  });
  const priority = (entity: EntityDef): number => {
    if (isSpeaker(entity)) return 0;
    if (isPersona(entity)) return 1;
    if (inActiveRoom(entity)) return 2;
    return 3;
  };
  return {
    activeRoom,
    entities: included.sort(
      (a, b) => priority(a) - priority(b) || a.id.localeCompare(b.id),
    ),
  };
}

export interface DecisionScope {
  /** Active speaker's location (or the first cast location) at build time. */
  activeLocationId: string | null;
  /** BFS radius used for reachable neighbours. */
  hops: number;
  /** Reachable location ids including the seed, in world order. */
  reachableIds: string[];
  /** Reachable + cast-located + long-range allowed location ids. */
  locationIds: string[];
  longRangeIds: string[];
  /** Slot ids of kept locations. */
  slotIds: string[];
  /** Entity ids included in the payload (active cast + local NPCs). */
  castIds: string[];
  entitiesTotal: number;
  locationsTotal: number;
  slotsTotal: number;
}

/**
 * Static-topology scope for one decision call: active location + 1-2 hop
 * neighbours + active cast, with a bounded long-range allowance so a named far
 * destination can still be chosen.
 */
export function decisionScope(input: {
  state: ChatRuntimeState;
  world: WorldDef;
  settings: MapSettings;
  activeSpeakerId: string | null;
  recentText: string;
  aliasTable?: AliasTable;
  /** Explicit seed locations (Pass 2); defaults to the active speaker's. */
  seedLocationIds?: string[];
  hops?: number;
  longRangeK?: number;
}): DecisionScope {
  const hops = Math.max(0, Math.min(3, input.hops ?? 2));
  // Keep a small long-range allowance so a named far destination can still be
  // chosen; footer pins and alias fallbacks cover the rest without dumping
  // the whole world into every prompt.
  const longRangeK = Math.max(0, Math.min(12, input.longRangeK ?? 2));
  const selection = decisionEntities(
    input.state,
    input.activeSpeakerId,
    input.settings,
    input.recentText,
    input.aliasTable,
  );
  const speaker = input.activeSpeakerId
    ? input.state.entities[input.activeSpeakerId]
    : undefined;
  const explicitSeeds = (input.seedLocationIds ?? []).filter((id) =>
    input.world.locations.some((location) => location.id === id),
  );
  const seedLocationIds =
    explicitSeeds.length > 0
      ? explicitSeeds
      : [
          speaker?.locationId ??
            selection.entities.find((entity) => entity.locationId)?.locationId ??
            input.world.locations[0]?.id ??
            "",
        ].filter(Boolean);
  const seedLocation = seedLocationIds[0] ?? null;
  const reach = reachableLocations(
    input.world,
    seedLocationIds,
    hops,
  );
  const allowed = new Set<string>(reach.ids);
  for (const entity of selection.entities) {
    if (entity.locationId) allowed.add(entity.locationId);
  }
  const longRangeIds = nearestLocations(
    input.world,
    seedLocationIds,
    longRangeK,
    allowed,
  );
  for (const id of longRangeIds) allowed.add(id);
  const locationIds = input.world.locations
    .map((location) => location.id)
    .filter((id) => allowed.has(id));
  const slotIds = new Set(slotIdsForLocations(input.world, locationIds));
  for (const entity of selection.entities) {
    if (entity.slotId) slotIds.add(entity.slotId);
  }
  for (const slotId of Object.keys(input.state.activeVariants)) {
    const location = input.world.locations.find((candidate) => candidate.slotId === slotId);
    if (location && locationIds.includes(location.id)) slotIds.add(slotId);
  }
  const castIds = new Set<string>();
  for (const entity of selection.entities) castIds.add(entity.id);
  for (const entity of Object.values(input.state.entities)) {
    if (allowed.has(entity.locationId) && Boolean(entity.muted) === false) {
      castIds.add(entity.id);
    }
  }
  return {
    activeLocationId: seedLocation,
    hops,
    reachableIds: reach.ids,
    locationIds,
    longRangeIds,
    slotIds: [...slotIds],
    castIds: [...castIds],
    entitiesTotal: Object.keys(input.state.entities).length,
    locationsTotal: input.world.locations.length,
    slotsTotal: new Set(
      input.world.locations.map((location) => location.slotId).filter(Boolean),
    ).size,
  };
}

function compactState(
  state: ChatRuntimeState,
  variants: Record<string, VariantDef>,
  world: WorldDef,
  activeSpeakerId: string | null,
  recentText: string,
  options: { scope?: DecisionScope; aliasTable?: AliasTable; prune?: boolean } = {},
): DecisionState {
  const scoped = options.scope && options.prune !== false ? options.scope : undefined;
  const locationSet = scoped ? new Set(scoped.locationIds) : null;
  const slotSet = scoped ? new Set(scoped.slotIds) : null;
  const castSet = scoped ? new Set(scoped.castIds) : null;
  const keptLocations = scoped
    ? world.locations.filter((location) => locationSet?.has(location.id))
    : world.locations;
  const keptVariants = Object.entries(variants).filter(
    ([slotId]) => !slotSet || slotSet.has(slotId),
  );
  const keptEntities = Object.values(state.entities).filter(
    (entity) => !castSet || castSet.has(entity.id),
  );
  const compact: Record<string, unknown> = {
    world: { id: world.id, name: world.name },
    locations: keptLocations.map((location) => ({
      id: location.id,
      name: location.name,
      category: location.category,
      slotId: location.slotId ?? null,
      aliases: locationAliasNames(location, options.aliasTable).slice(0, 3),
    })),
    activeSpeakerId,
    variants: Object.fromEntries(
      keptVariants.map(([slotId, variant]) => [
        slotId,
        {
          name: variant.name,
          rooms: variant.rooms.map((room) => ({ id: room.id, name: room.name })),
          anchors: variant.anchors.map((anchor) => ({
            id: anchor.id,
            room: anchor.roomId,
            label: anchor.label,
          })),
        },
      ]),
    ),
    entities: keptEntities.map((entity) => ({
      id: entity.id,
      name: entity.name,
      kind: entity.kind,
      tier: entity.tier,
      locationId: entity.locationId,
      slotId: entity.slotId ?? null,
      roomId: entity.roomId ?? null,
      parentId: entity.parentId ?? null,
      relation: entity.relation ?? null,
      muted: Boolean(entity.muted),
      archived: Boolean(entity.archived),
      aliases: (() => {
        const all = entityAliasNames(entity, options.aliasTable);
        const canonical = new Set(
          [entity.name, entity.characterId ?? "", entity.personaId ?? ""]
            .filter(Boolean)
            .map((value) => value.toLowerCase()),
        );
        // Lead with synced nicknames/titles so the capped list is useful to
        // the model instead of repeating the canonical name and ids.
        return [
          ...all.filter((alias) => !canonical.has(alias)),
          ...all,
        ].slice(0, 3);
      })(),
    })),
    roomFlags: Object.fromEntries(
      Object.entries(state.roomFlags)
        .filter(([key]) => !slotSet || slotSet.has(key.split(":")[0] ?? ""))
        .map(([key, flags]) => [key, { ...flags }]),
    ),
  };
  const recent = stripSpatialMapSuffix(recentText).trim();
  if (recent) compact.recentText = recent.slice(-4000);
  return compact as DecisionState;
}

/**
 * Keep the decision `state` under a cheap token budget by dropping detail in a
 * fixed least-important order. Choice option lists are separate questions and
 * are not pruned here.
 */
export function fitDecisionState(
  state: DecisionState,
  budgetChars: number,
): DecisionState {
  if (JSON.stringify(state).length <= budgetChars) return state;
  const copy = JSON.parse(JSON.stringify(state)) as Record<string, unknown>;
  if (copy.variants && typeof copy.variants === "object") {
    for (const variant of Object.values(copy.variants as Record<string, unknown>)) {
      if (variant && typeof variant === "object") delete (variant as Record<string, unknown>).anchors;
    }
  }
  if (JSON.stringify(copy).length <= budgetChars) return copy as DecisionState;
  if (copy.variants && typeof copy.variants === "object") {
    const variantsRecord = copy.variants as Record<string, unknown>;
    for (const [slotId, variant] of Object.entries(variantsRecord)) {
      if (!variant || typeof variant !== "object") continue;
      const record = variant as Record<string, unknown>;
      record.rooms = Array.isArray(record.rooms)
        ? (record.rooms as Array<Record<string, unknown>>).map((room) => ({
            id: room.id,
            name: room.name,
          }))
        : [];
      variantsRecord[slotId] = record;
    }
  }
  if (JSON.stringify(copy).length <= budgetChars) return copy as DecisionState;
  if (Array.isArray(copy.entities)) {
    copy.entities = (copy.entities as Array<Record<string, unknown>>).map((entity) => ({
      id: entity.id,
      name: entity.name,
      kind: entity.kind,
      tier: entity.tier,
      locationId: entity.locationId,
      slotId: entity.slotId,
      roomId: entity.roomId,
      muted: entity.muted,
      archived: entity.archived,
      ...(Array.isArray(entity.aliases) ? { aliases: entity.aliases } : {}),
    }));
  }
  if (JSON.stringify(copy).length <= budgetChars) return copy as DecisionState;
  if (Array.isArray(copy.locations) && copy.locations.length > 80) {
    copy.locations = (copy.locations as unknown[]).slice(0, 80);
    (copy as Record<string, unknown>).locationsTruncated = true;
  }
  if (JSON.stringify(copy).length <= budgetChars) return copy as DecisionState;
  // Extreme-budget fallback: keep the cast and flags, drop room catalogues,
  // then trim the location table. Choice options remain complete in questions.
  if (copy.variants && typeof copy.variants === "object") {
    const slotIds = Object.keys(copy.variants as Record<string, unknown>);
    if (slotIds.length > 1) {
      copy.variants = { [slotIds[0]!]: (copy.variants as Record<string, unknown>)[slotIds[0]!] };
    }
    if (JSON.stringify(copy).length > budgetChars) delete copy.variants;
  }
  if (Array.isArray(copy.entities)) {
    const main = (copy.entities as Array<Record<string, unknown>>).filter(
      (entity) => entity.tier === "main_ensemble" && entity.archived !== true,
    );
    if (main.length > 0) copy.entities = main.slice(0, 12);
  }
  if (JSON.stringify(copy).length <= budgetChars) return copy as DecisionState;
  if (Array.isArray(copy.locations)) {
    const locations = copy.locations as Array<Record<string, unknown>>;
    copy.locations = locations.slice(0, Math.min(12, locations.length));
    (copy as Record<string, unknown>).locationsTruncated = true;
  }
  if (JSON.stringify(copy).length > budgetChars && copy.roomFlags && typeof copy.roomFlags === "object") {
    delete copy.roomFlags;
  }
  return copy as DecisionState;
}

function choiceQuestion(
  instructions: string,
  criteria: Record<string, string>,
  sentinels: readonly string[],
): DecisionQuestion {
  const withSentinels: Record<string, string> = { ...criteria };
  for (const sentinel of sentinels) {
    withSentinels[sentinel] = SENTINEL_LABELS[sentinel] ?? sentinel;
  }
  return {
    type: "choice",
    instructions,
    criteria: withSentinels,
  };
}

function noulQuestion(instructions: string): DecisionQuestion {
  return {
    type: "noul",
    instructions,
    criteria: { true: "Yes", false: "No" },
  };
}

/**
 * Build the ordered decision questions. Ordering is the prefilter priority
 * required by the contract: speaker -> persona -> active-room ensemble ->
 * remaining ensemble -> room flags.
 */
export function buildDecisionQuestions(input: {
  state: ChatRuntimeState;
  variants: Record<string, VariantDef>;
  world: WorldDef;
  activeSpeakerId: string | null;
  settings: MapSettings;
  query?: string;
  /** Last user + assistant narration used only for name/alias scoping. */
  recentText?: string;
  scores?: Record<string, number>;
  /** Synced aliases for name/pronoun scoping and location labels. */
  aliasTable?: AliasTable;
  /** Precomputed topology scope; computed internally when omitted. */
  scope?: DecisionScope;
  /** Escape hatch for tests/telemetry: send the whole world. */
  disablePruning?: boolean;
  hops?: number;
  longRangeK?: number;
}): BuiltDecisionQuestions {
  const { state, variants, world, activeSpeakerId, settings } = input;
  const questions: Record<string, DecisionQuestion> = {};
  const meta: Record<string, DecisionQuestionMeta> = {};
  const order: string[] = [];
  const recentText = stripSpatialMapSuffix(input.recentText ?? input.query ?? "");
  const selection = decisionEntities(
    state,
    activeSpeakerId,
    settings,
    recentText,
    input.aliasTable,
  );
  const entities = selection.entities;
  const scope = input.disablePruning
    ? undefined
    : (input.scope ??
      decisionScope({
        state,
        world,
        settings,
        activeSpeakerId,
        recentText,
        aliasTable: input.aliasTable,
        ...(input.hops !== undefined ? { hops: input.hops } : {}),
        ...(input.longRangeK !== undefined ? { longRangeK: input.longRangeK } : {}),
      }));
  const query = input.query ?? "";
  const scores = input.scores ?? {};
  const limit = Math.min(settings.maxChoiceOptions, CHOICE_OPTION_LIMIT);

  const addQuestion = (
    key: string,
    question: DecisionQuestion,
    info: Omit<DecisionQuestionMeta, "key">,
  ): void => {
    questions[key] = question;
    meta[key] = { key, ...info };
    order.push(key);
  };

  for (const entity of entities) {
    const slotId = entity.slotId;
    const variant = slotId ? variants[slotId] : undefined;
    const currentLocationName =
      world.locations.find((location) => location.id === entity.locationId)?.name ??
      entity.locationId ??
      "an unmapped location";
    const currentRoomName =
      variant?.rooms.find((room) => room.id === entity.roomId)?.name ??
      entity.roomId ??
      "no mapped room";
    const moveKey = `move:${entity.id}`;
    addQuestion(
      moveKey,
      noulQuestion(
        `Where is ${entity.name} during this turn's scene? They were in ${currentRoomName} at ${currentLocationName}. Answer true if the narrative places them anywhere else — entering, arriving at, travelling to, being moved to, or cutting to a scene in another room/location all count. Answer false only if they remain in that same place.`,
      ),
      { kind: "noul", field: "move", entityId: entity.id },
    );

    // Hard choice guard with the user's tighter endpoint limit.
    const scopedLocations = scope
      ? world.locations.filter((location) => scope.locationIds.includes(location.id))
      : world.locations;
    const locationCandidates = scopedLocations.some(
      (location) => location.id === entity.locationId,
    )
      ? scopedLocations
      : world.locations.filter(
          (location) =>
            location.id === entity.locationId ||
            scope?.locationIds.includes(location.id),
        );
    const locationIds = prefilter({
      candidates: locationCandidates.map((location) => ({
        id: location.id,
        text: `${location.name} ${location.category}`,
      })),
      scores,
      query,
      k: Math.min(24, limit),
      always: [entity.locationId],
      sentinels: [...LOCATION_SENTINELS],
      limit,
    }).ids;
    const locPrefix = `loc:${entity.id}`;
    const locCriteria: Record<string, string> = {};
    for (const id of locationIds) {
      if (SENTINEL_LABELS[id]) continue;
      const location = world.locations.find((candidate) => candidate.id === id);
      if (location) locCriteria[id] = location.name;
    }
    addQuestion(
      locPrefix,
      choiceQuestion(
        `Where is ${entity.name} for this scene? Choose __stay__ only if they are still at ${currentLocationName}; otherwise choose the location the narrative places them in or takes them to, or __unmapped__ if that place is not listed.`,
        locCriteria,
        LOCATION_SENTINELS,
      ),
      { kind: "choice", field: "loc", entityId: entity.id, optionLabels: locCriteria },
    );

    if (variant) {
      const activeRoom = entity.roomId;
      const roomIds = prefilter({
        candidates: variant.rooms.map((room) => ({
          id: room.id,
          text: `${room.name} ${room.role}`,
        })),
        scores,
        query,
        k: variant.rooms.length <= 32 ? variant.rooms.length : Math.min(24, limit),
        always: activeRoom ? [activeRoom] : [],
        sentinels: [...INTERIOR_SENTINELS],
        limit,
      }).ids;
      const roomCriteria: Record<string, string> = {};
      for (const id of roomIds) {
        if (SENTINEL_LABELS[id]) continue;
        const room = variant.rooms.find((candidate) => candidate.id === id);
        if (room) roomCriteria[id] = room.name;
      }
      addQuestion(
        `room:${entity.id}`,
        choiceQuestion(
          `Which room is ${entity.name} in for this scene? Choose __stay__ only if they remain in ${currentRoomName}; otherwise choose the room the narrative places them in, __leave_building__ if they step outside, or __unmapped_room__ for a room not listed.`,
          roomCriteria,
          INTERIOR_SENTINELS,
        ),
        { kind: "choice", field: "room", entityId: entity.id, optionLabels: roomCriteria },
      );

      if (activeRoom) {
        const room = variant.rooms.find((candidate) => candidate.id === activeRoom);
        const sameRoomMain = Object.values(state.entities).filter(
          (candidate) =>
            candidate.id !== entity.id &&
            candidate.tier === "main_ensemble" &&
            !candidate.archived &&
            candidate.slotId === entity.slotId &&
            candidate.roomId === entity.roomId,
        );
        const candidates = [
          ...variant.anchors
            .filter((anchor) => anchor.roomId === activeRoom)
            .map((anchor) => ({
              id: anchor.id,
              text: `${anchor.label} ${anchor.semanticTag}`,
            })),
          ...sameRoomMain.map((candidate) => ({
            id: candidate.id,
            text: candidate.name,
          })),
        ];
        const alwaysParents = [
          ...(entity.parentId ? [entity.parentId] : []),
          ...sameRoomMain.map((candidate) => candidate.id),
        ];
        const parentIds = prefilter({
          candidates,
          scores,
          query,
          k: Math.min(ANCHOR_TOP_K, limit),
          always: alwaysParents,
          sentinels: [...PARENT_SENTINELS],
          limit,
        }).ids;
        const parentCriteria: Record<string, string> = {};
        for (const id of parentIds) {
          if (SENTINEL_LABELS[id]) continue;
          const anchor = variant.anchors.find((candidate) => candidate.id === id);
          if (anchor) {
            parentCriteria[id] = `${anchor.label} (anchor · ${anchor.semanticTag})`;
            continue;
          }
          const parentEntity = state.entities[id];
          if (parentEntity) parentCriteria[id] = `${parentEntity.name} (${parentEntity.kind})`;
        }
        addQuestion(
          `parent:${entity.id}`,
          choiceQuestion(
            `If ${entity.name} stays in ${room?.name ?? activeRoom}, what are they attached to or sitting on? Choose __stay__ to keep the current parent, __room_root__ to stand at the room root, or one reachable parent.`,
            parentCriteria,
            PARENT_SENTINELS,
          ),
          {
            kind: "choice",
            field: "parent",
            entityId: entity.id,
            optionLabels: parentCriteria,
          },
        );
        addQuestion(
          `relation:${entity.id}`,
          {
            type: "choice",
            instructions: `If ${entity.name} has an anchor or character parent, which physical relation best describes it? Choose the most specific discriminating relation.`,
            criteria: { ...RELATION_CRITERIA },
          },
          {
            kind: "choice",
            field: "relation",
            entityId: entity.id,
            optionLabels: { ...RELATION_CRITERIA },
          },
        );
      }
    }
  }

  // Room flags are last: they are secondary to where the cast is.
  const activeEntity = activeSpeakerId ? state.entities[activeSpeakerId] : undefined;
  const activeVariant = activeEntity?.slotId ? variants[activeEntity.slotId] : undefined;
  if (
    settings.autoRouteRoomFlags &&
    activeEntity?.slotId &&
    activeEntity.roomId &&
    activeVariant
  ) {
    const key = roomKey(activeEntity.slotId, activeEntity.roomId);
    const room = activeVariant.rooms.find((candidate) => candidate.id === activeEntity.roomId);
    const flagSpecs: Array<[keyof RoomFlags, string]> = [
      ["locked", "Is the room locked/barred?"],
      ["dark", "Is the room dark or unlit?"],
      ["broken", "Is the room badly broken or damaged?"],
    ];
    for (const [flag, prompt] of flagSpecs) {
      const questionKey = `flag:${flag}:${key}`;
      addQuestion(
        questionKey,
        noulQuestion(`${prompt} Room: ${room?.name ?? activeEntity.roomId}.`),
        { kind: "noul", field: "flag", roomKey: key, flag },
      );
    }
  }

  return {
    questions,
    plan: { meta, order },
    state: compactState(state, variants, world, activeSpeakerId, recentText, {
      ...(scope ? { scope } : {}),
      ...(input.aliasTable ? { aliasTable: input.aliasTable } : {}),
      prune: !input.disablePruning,
    }),
    activeSpeakerId,
    ...(scope ? { scope } : {}),
    ...(scope
      ? {
          fullState: compactState(
            state,
            variants,
            world,
            activeSpeakerId,
            recentText,
            {
              ...(input.aliasTable ? { aliasTable: input.aliasTable } : {}),
              prune: false,
            },
          ),
        }
      : {}),
  };
}

/** Split ordered questions into the smallest legal ordered call batches. */
export function splitDecisionBatches(
  built: BuiltDecisionQuestions,
  maxQuestionsPerBatch: number,
): DecisionBatch[] {
  const max = Math.max(1, maxQuestionsPerBatch);
  const batches: DecisionBatch[] = [];
  for (let offset = 0; offset < built.plan.order.length; offset += max) {
    const keys = built.plan.order.slice(offset, offset + max);
    const questions: Record<string, DecisionQuestion> = {};
    for (const key of keys) questions[key] = built.questions[key]!;
    batches.push({ keys, questions });
  }
  return batches;
}

/**
 * Return entities whose own accepted move changed their room/location. The
 * caller supplies the state after applying Pass 1 so a child that only moved
 * through a portable parent cascade is not treated as having its own move.
 */
export function acceptedMovedEntityIds(
  before: ChatRuntimeState,
  after: ChatRuntimeState,
  plan: DecisionPlan,
  answers: Record<string, DecisionAnswer>,
  settings: MapSettings,
): string[] {
  const moved: string[] = [];
  for (const key of plan.order) {
    if (!key.startsWith("move:")) continue;
    const entityId = key.slice("move:".length);
    const beforeEntity = before.entities[entityId];
    const afterEntity = after.entities[entityId];
    if (!beforeEntity || !afterEntity) continue;
    const probability = noulAnswer(answers[key]);
    if (probability === null || probability < settings.thresholds.noulThreshold) continue;
    if (
      beforeEntity.locationId !== afterEntity.locationId ||
      beforeEntity.slotId !== afterEntity.slotId ||
      beforeEntity.roomId !== afterEntity.roomId
    ) {
      moved.push(entityId);
    }
  }
  return moved;
}

/**
 * Pass 2-only question builder. It evaluates containment after a room move,
 * scoped to the destination room: its top-K anchors, its other main-ensemble
 * members, and only the stay/room-root sentinels.
 */
export function buildDestinationContainmentQuestions(input: {
  state: ChatRuntimeState;
  variants: Record<string, VariantDef>;
  world: WorldDef;
  movedEntityIds: string[];
  activeSpeakerId: string | null;
  settings: MapSettings;
  query?: string;
  /** Last user + assistant narration used for alias scoping and state. */
  recentText?: string;
  scores?: Record<string, number>;
  aliasTable?: AliasTable;
  scope?: DecisionScope;
  disablePruning?: boolean;
}): DestinationContainmentBuild {
  const questions: Record<string, DecisionQuestion> = {};
  const meta: Record<string, DecisionQuestionMeta> = {};
  const order: string[] = [];
  const skipped: Array<{ entityId: string; reason: string }> = [];
  const query = input.query ?? "";
  const scores = input.scores ?? {};
  const limit = Math.min(input.settings.maxChoiceOptions, CHOICE_OPTION_LIMIT);
  const recentText = stripSpatialMapSuffix(
    input.recentText ?? input.query ?? "",
  );

  const addQuestion = (
    key: string,
    question: DecisionQuestion,
    info: Omit<DecisionQuestionMeta, "key">,
  ): void => {
    questions[key] = question;
    meta[key] = { key, ...info };
    order.push(key);
  };

  const seen = new Set<string>();
  for (const entityId of input.movedEntityIds) {
    if (seen.has(entityId)) continue;
    seen.add(entityId);
    const entity = input.state.entities[entityId];
    if (!entity?.slotId || !entity.roomId) continue;
    const variant = input.variants[entity.slotId];
    const room = variant?.rooms.find((candidate) => candidate.id === entity.roomId);
    if (!variant || !room) continue;

    const anchors = variant.anchors.filter((anchor) => anchor.roomId === entity.roomId);
    const sameRoomMain = Object.values(input.state.entities).filter(
      (candidate) =>
        candidate.id !== entity.id &&
        candidate.tier === "main_ensemble" &&
        !candidate.archived &&
        candidate.slotId === entity.slotId &&
        candidate.roomId === entity.roomId,
    );
    if (anchors.length === 0 && sameRoomMain.length === 0) {
      skipped.push({
        entityId,
        reason: "no eligible parents in the destination room",
      });
      continue;
    }

    const anchorCandidates = anchors.map((anchor) => ({
      id: anchor.id,
      text: `${anchor.label} ${anchor.semanticTag}`,
    }));
    const parentIds = prefilter({
      candidates: anchorCandidates,
      scores,
      query,
      k: Math.min(ANCHOR_TOP_K, limit),
      always: sameRoomMain.map((candidate) => candidate.id),
      sentinels: [...PARENT_SENTINELS],
      limit,
    }).ids;
    const parentCriteria: Record<string, string> = {};
    for (const id of parentIds) {
      if (SENTINEL_LABELS[id]) continue;
      const anchor = variant.anchors.find((candidate) => candidate.id === id);
      if (anchor) {
        parentCriteria[id] = `${anchor.label} (anchor · ${anchor.semanticTag})`;
        continue;
      }
      const parentEntity = input.state.entities[id];
      if (parentEntity) parentCriteria[id] = `${parentEntity.name} (${parentEntity.kind})`;
    }
    addQuestion(
      `parent:${entity.id}`,
      choiceQuestion(
        `After ${entity.name} arrives in ${room.name}, what are they attached to or sitting on? Choose __stay__ to keep the current parent, __room_root__ to stand at the room root, or one reachable parent in this room.`,
        parentCriteria,
        PARENT_SENTINELS,
      ),
      {
        kind: "choice",
        field: "parent",
        entityId: entity.id,
        optionLabels: parentCriteria,
      },
    );
    addQuestion(
      `relation:${entity.id}`,
      {
        type: "choice",
        instructions: `If ${entity.name} has an anchor or character parent in ${room.name}, which physical relation best describes it? Choose the most specific discriminating relation.`,
        criteria: { ...RELATION_CRITERIA },
      },
      {
        kind: "choice",
        field: "relation",
        entityId: entity.id,
        optionLabels: { ...RELATION_CRITERIA },
      },
    );
  }

  const scope = input.disablePruning
    ? undefined
    : (input.scope ??
      decisionScope({
        state: input.state,
        world: input.world,
        settings: input.settings,
        activeSpeakerId: input.activeSpeakerId,
        recentText,
        aliasTable: input.aliasTable,
        seedLocationIds: input.movedEntityIds
          .map((entityId) => input.state.entities[entityId]?.locationId)
          .filter((id): id is string => Boolean(id)),
        hops: 1,
        longRangeK: 0,
      }));
  return {
    built: {
      questions,
      plan: { meta, order },
      state: compactState(
        input.state,
        input.variants,
        input.world,
        input.activeSpeakerId,
        recentText,
        {
          ...(scope ? { scope } : {}),
          ...(input.aliasTable ? { aliasTable: input.aliasTable } : {}),
          prune: !input.disablePruning,
        },
      ),
      activeSpeakerId: input.activeSpeakerId,
      ...(scope ? { scope } : {}),
      ...(scope
        ? {
            fullState: compactState(
              input.state,
              input.variants,
              input.world,
              input.activeSpeakerId,
              recentText,
              {
                ...(input.aliasTable ? { aliasTable: input.aliasTable } : {}),
                prune: false,
              },
            ),
          }
        : {}),
    },
    skipped,
  };
}

function forcedChoice(choice: string): DecisionAnswer {
  return {
    type: "choice",
    choice,
    probabilities: { [choice]: 1 },
    confidence: 1,
  } as DecisionAnswer;
}

function agendaWhoMatchesEntity(
  item: AgendaItem,
  entity: EntityDef,
  table?: AliasTable,
): boolean {
  const who = item.who?.trim().toLowerCase();
  if (!who) return false;
  const names = new Set(
    entityAliasNames(entity, table).map((name) => name.trim().toLowerCase()),
  );
  if (names.has(who)) return true;
  const parts = who
    .split(/\s*(?:,|&|\/|\band\b)\s*/i)
    .map((part) => part.trim())
    .filter(Boolean);
  return parts.length > 1 && parts.every((part) => names.has(part));
}

/**
 * The active speaker's currently running (or overdue) schedule item with a
 * mapped location. Upcoming/future items never pin this turn's movement.
 */
function activeAgendaLocation(
  entity: EntityDef | undefined,
  items: readonly AgendaItem[] | undefined,
  clock: StoryClock | null | undefined,
  table?: AliasTable,
): string | undefined {
  if (!entity || !items || items.length === 0 || !clock) return undefined;
  const active = items.filter(
    (item) =>
      item.status !== "done" &&
      Boolean(item.locationId) &&
      !isAgendaItemExpired(item, clock) &&
      isAgendaNowOrOverdue(item, clock) &&
      agendaWhoMatchesEntity(item, entity, table),
  );
  if (active.length === 0) return undefined;
  return sortActiveAgendaItems(active, clock)[0]?.locationId;
}

/**
 * The roleplay preset's trailing status footer is authoritative for scene
 * location. Override the model's movement answers for the active speaker and
 * tracked persona whenever the footer names a mapped place, so a confident
 * location tag can never be lost to a low decision threshold. Returns true
 * when at least one answer was overridden.
 */
export function applySceneFooterMovement(
  answers: Record<string, DecisionAnswer>,
  input: {
    content: string;
    state: ChatRuntimeState;
    world: WorldDef;
    variants: Record<string, VariantDef>;
    activeSpeakerId: string | null;
    trackPersona: boolean;
    plan: DecisionPlan;
    aliasTable?: AliasTable;
    /** Schedule items and story clock used to honor an active place pin. */
    agendaItems?: readonly AgendaItem[];
    storyClock?: StoryClock | null;
    /**
     * Exact destination sink. Cross-building footer moves carry their resolved
     * room here because a `room:*` choice cannot name a room in another slot.
     */
    forcedMoves?: Record<
      string,
      { locationId: string; slotId?: string; roomId?: string }
    >;
    /** Optional sink recording why each overridden entity moved. */
    moveDispositions?: Record<string, MoveDisposition>;
  },
): boolean {
  const footer = parseSceneFooter(input.content);
  if (!footer) return false;
  const targets = new Set<string>();
  if (input.activeSpeakerId) targets.add(input.activeSpeakerId);
  if (input.trackPersona) {
    for (const entity of Object.values(input.state.entities)) {
      if (entity.kind === "persona" && !entity.archived) targets.add(entity.id);
    }
  }
  const speaker = input.activeSpeakerId
    ? input.state.entities[input.activeSpeakerId]
    : undefined;
  const pinnedLocationId = activeAgendaLocation(
    speaker,
    input.agendaItems,
    input.storyClock,
    input.aliasTable,
  );
  let overridden = false;
  for (const id of targets) {
    const entity = input.state.entities[id];
    if (
      !entity ||
      (entity.kind !== "character" && entity.kind !== "persona") ||
      entity.tier !== "main_ensemble" ||
      entity.archived
    ) {
      continue;
    }
    const moveKey = `move:${id}`;
    if (!input.plan.meta[moveKey]) continue;
    const placement = resolveScenePlacement({
      raw: footer.raw,
      world: input.world,
      variants: input.variants,
      fallbackSlotId: entity.slotId,
      aliasTable: input.aliasTable,
      ...(pinnedLocationId ? { preferredLocationId: pinnedLocationId } : {}),
    });
    if (!placement) continue;
    const targetLocation = placement.locationId ?? entity.locationId;
    const targetSlot = placement.slotId ?? entity.slotId;
    const locationChanged = targetLocation !== entity.locationId;
    const slotChanged = targetSlot !== entity.slotId;
    const roomChanged =
      !!placement.roomId &&
      !locationChanged &&
      !slotChanged &&
      placement.roomId !== entity.roomId;
    if (!locationChanged && !roomChanged) {
      answers[moveKey] = { type: "noul", noul: 0 } as DecisionAnswer;
      const locKey = `loc:${id}`;
      const roomKey = `room:${id}`;
      if (input.plan.meta[locKey]) answers[locKey] = forcedChoice("__stay__");
      if (input.plan.meta[roomKey]) answers[roomKey] = forcedChoice("__stay__");
      overridden = true;
      continue;
    }
    if (input.moveDispositions) {
      input.moveDispositions[id] = {
        reason: "physical_move",
        confidence: 1,
        sourceText: footer.raw.slice(0, 240),
        ...(placement.matchedAlias ? { matchedAlias: placement.matchedAlias } : {}),
      };
    }
    answers[moveKey] = { type: "noul", noul: 1 } as DecisionAnswer;
    const locKey = `loc:${id}`;
    const roomKey = `room:${id}`;
    if (input.plan.meta[locKey]) {
      answers[locKey] = forcedChoice(locationChanged ? targetLocation! : "__stay__");
    }
    if (input.plan.meta[roomKey]) {
      answers[roomKey] = forcedChoice(
        roomChanged ? placement.roomId! : "__stay__",
      );
    }
    if (
      input.forcedMoves &&
      (locationChanged || slotChanged) &&
      placement.roomId &&
      placement.slotId &&
      targetSlot === placement.slotId
    ) {
      // The model answer only reaches the destination building's entry room.
      // Carry the footer's resolved room across the building change exactly.
      input.forcedMoves[id] = {
        locationId: targetLocation,
        slotId: placement.slotId,
        roomId: placement.roomId,
      };
    }
    overridden = true;
  }
  return overridden;
}

export interface SceneRoutingOverride {
  /** Exact destinations for scene-cuts (bypass model choices/containment). */
  forcedMoves: Record<
    string,
    { locationId: string; slotId?: string; roomId?: string }
  >;
  /** Transient travel state to stamp on the cast for this turn. */
  inTransit: Record<
    string,
    { toLocationId?: string; mode?: InTransitState["mode"]; label?: string }
  >;
  /** Provenance for forced moves. */
  dispositions: Record<string, MoveDisposition>;
}

const STAY = "__stay__";

function forceStay(
  answers: Record<string, DecisionAnswer>,
  plan: DecisionPlan,
  entityId: string,
): void {
  const moveKey = `move:${entityId}`;
  if (plan.meta[moveKey]) answers[moveKey] = { type: "noul", noul: 0 } as DecisionAnswer;
  for (const field of ["loc", "room"]) {
    const key = `${field}:${entityId}`;
    if (plan.meta[key]) answers[key] = forcedChoice(STAY);
  }
}

/**
 * Turn a deterministic scene signal into routing overrides:
 * - scene_cut + mapped destination → exact relocation, model movement suppressed;
 * - in_transit → the cast stays at its departure pin with transient state;
 * - phone/physical → no deterministic override.
 */
export function applySceneSignalRouting(
  answers: Record<string, DecisionAnswer>,
  input: {
    signal: SceneSignal;
    state: ChatRuntimeState;
    world: WorldDef;
    variants: Record<string, VariantDef>;
    activeSpeakerId: string | null;
    trackPersona: boolean;
    plan: DecisionPlan;
  },
): SceneRoutingOverride {
  const result: SceneRoutingOverride = {
    forcedMoves: {},
    inTransit: {},
    dispositions: {},
  };
  const { signal } = input;
  if (signal.frame !== "scene_cut" && signal.frame !== "in_transit") return result;
  const speaker = input.activeSpeakerId
    ? input.state.entities[input.activeSpeakerId]
    : undefined;
  const speakerRoom =
    speaker?.slotId !== undefined && speaker.roomId !== undefined
      ? `${speaker.slotId}:${speaker.roomId}`
      : null;
  const targets = new Set<string>();
  if (input.activeSpeakerId) targets.add(input.activeSpeakerId);
  for (const entity of Object.values(input.state.entities)) {
    if (
      (entity.kind !== "character" && entity.kind !== "persona") ||
      entity.tier !== "main_ensemble" ||
      entity.archived
    ) {
      continue;
    }
    if (entity.kind === "persona" && input.trackPersona) targets.add(entity.id);
    if (
      speakerRoom !== null &&
      entity.slotId !== undefined &&
      entity.roomId !== undefined &&
      `${entity.slotId}:${entity.roomId}` === speakerRoom &&
      !entity.muted
    ) {
      targets.add(entity.id);
    }
  }
  if (signal.frame === "in_transit") {
    for (const id of targets) {
      const entity = input.state.entities[id];
      if (!entity) continue;
      forceStay(answers, input.plan, id);
      result.inTransit[id] = {
        ...(signal.inTransit?.toLocationId
          ? { toLocationId: signal.inTransit.toLocationId }
          : {}),
        ...(signal.inTransit?.mode ? { mode: signal.inTransit.mode } : {}),
        ...(signal.inTransit?.label ? { label: signal.inTransit.label } : {}),
      };
    }
    return result;
  }
  const destination = signal.destination;
  if (!destination) return result;
  const targetLocation = input.world.locations.find(
    (location) => location.id === destination.locationId,
  );
  if (!targetLocation) return result;
  for (const id of targets) {
    const entity = input.state.entities[id];
    if (!entity) continue;
    forceStay(answers, input.plan, id);
    const slotId =
      destination.slotId && targetLocation.slotId === destination.slotId
        ? destination.slotId
        : targetLocation.slotId && input.variants[targetLocation.slotId]
          ? targetLocation.slotId
          : undefined;
    const variant = slotId ? input.variants[slotId] : undefined;
    const roomId =
      destination.roomId && variant?.rooms.some((room) => room.id === destination.roomId)
        ? destination.roomId
        : variant && entity.roomId && entity.locationId === targetLocation.id
          ? entity.roomId
          : variant
            ? (variant.rooms.find((room) => room.role === "entry")?.id ?? variant.rooms[0]?.id)
            : undefined;
    result.forcedMoves[id] = {
      locationId: targetLocation.id,
      ...(slotId ? { slotId } : {}),
      ...(slotId && roomId ? { roomId } : {}),
    };
    result.dispositions[id] = {
      reason: "scene_cut",
      confidence: destination.confidence,
      ...(destination.matchedAlias ? { matchedAlias: destination.matchedAlias } : {}),
      ...(signal.sourceText ? { sourceText: signal.sourceText } : {}),
    };
  }
  return result;
}

function noulAnswer(answer: DecisionAnswer | undefined): number | null {
  if (!answer || answer.type !== "noul") return null;
  const value = answer.noul;
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  return Math.min(1, Math.max(0, value));
}

function choiceGate(
  answer: DecisionAnswer | undefined,
  settings: MapSettings,
  thresholds: Pick<
    MapSettings["thresholds"],
    "choiceProbThreshold" | "choiceConfidenceThreshold"
  > = settings.thresholds,
): { choice: string; probability: number; confidence: number } | null {
  if (!answer || answer.type !== "choice") return null;
  const choice = answer.choice;
  const probability = answer.probabilities?.[choice] ?? 0;
  const confidence = answer.confidence ?? 0;
  if (
    typeof probability !== "number" ||
    typeof confidence !== "number" ||
    probability < thresholds.choiceProbThreshold ||
    confidence < thresholds.choiceConfidenceThreshold
  ) {
    return null;
  }
  return { choice, probability, confidence };
}

function mentionHash(value: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

export function normalizeMention(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 160);
}

export function mentionIdentity(value: string): { mention: string; mentionHash: string } {
  const mention = normalizeMention(value);
  return { mention, mentionHash: mentionHash(mention || "unknown") };
}

/**
 * Apply the gated answers. This is pure and deterministic: every containment
 * move goes through reducer.ts, and invalid/low-confidence answers become
 * no-ops rather than state changes.
 */
export function applyDecisionAnswers(
  baseState: ChatRuntimeState,
  input: ApplyDecisionInput,
): ApplyDecisionResult {
  const { answers, plan, variants, world, settings } = input;
  const blocked = input.blockedEntityIds ?? new Set<string>();
  const blockedFlags = input.blockedRoomKeys ?? new Set<string>();
  let state = cloneState(baseState);
  const startingState = cloneState(baseState);
  const localDispositions: Record<string, MoveDisposition> = {};
  const traceContext = {
    ...(input.turnIndex !== undefined ? { turnIndex: input.turnIndex } : {}),
    ...(input.sourceText ? { sourceText: input.sourceText } : {}),
  };
  const appliedEntities: string[] = [];
  const appliedFlags: string[] = [];
  const skippedInvalid: string[] = [];
  const unmapped: UnmappedCandidate[] = [];
  const questionOutcomes: ApplyDecisionResult["questionOutcomes"] = {};
  let skippedManual = 0;
  let skippedLowConfidence = 0;
  const env: MutationEnv = {
    variants,
    getLocationForSlot: (slotId) => locationForSlot(world, slotId),
  };

  const answerFor = (key: string): DecisionAnswer | undefined =>
    answers[key] as DecisionAnswer | undefined;
  const setOutcome = (
    key: string,
    outcome: ApplyDecisionResult["questionOutcomes"][string]["outcome"],
    reason: string,
  ): void => {
    questionOutcomes[key] = { outcome, reason };
  };
  const markApplied = (entityId: string): void => {
    if (!appliedEntities.includes(entityId)) appliedEntities.push(entityId);
  };

  for (const entityId of Object.keys(state.entities)) {
    const entity = state.entities[entityId]!;
    if (
      (entity.kind !== "character" && entity.kind !== "persona") ||
      entity.tier !== "main_ensemble" ||
      entity.archived
    ) {
      continue;
    }
    const moveMeta = plan.meta[`move:${entityId}`];
    const locMeta = plan.meta[`loc:${entityId}`];
    const roomMeta = plan.meta[`room:${entityId}`];
    const parentMeta = plan.meta[`parent:${entityId}`];
    const relationMeta = plan.meta[`relation:${entityId}`];
    const entityKeys = [
      moveMeta ? `move:${entityId}` : null,
      locMeta ? `loc:${entityId}` : null,
      roomMeta ? `room:${entityId}` : null,
      parentMeta ? `parent:${entityId}` : null,
      relationMeta ? `relation:${entityId}` : null,
    ].filter((key): key is string => Boolean(key));
    if (entityKeys.length === 0) continue;
    if (blocked.has(entityId)) {
      skippedManual += 1;
      for (const key of entityKeys) setOutcome(key, "manual", "Entity changed manually while the call was in flight.");
      continue;
    }
    const moveProbability = noulAnswer(answerFor(`move:${entityId}`));
    const movement = movementThresholds(settings);
    const locationChoice = locMeta
      ? choiceGate(answerFor(`loc:${entityId}`), settings, movement)
      : null;
    const roomChoice = roomMeta
      ? choiceGate(answerFor(`room:${entityId}`), settings, movement)
      : null;
    const entityVariant = entity.slotId ? variants[entity.slotId] : undefined;
    const locationPulls =
      !!locationChoice &&
      locationChoice.choice !== "__stay__" &&
      !SENTINEL_LABELS[locationChoice.choice] &&
      world.locations.some(
        (location) =>
          location.id === locationChoice.choice && location.id !== entity.locationId,
      );
    const roomPulls =
      !!roomChoice &&
      roomChoice.choice !== "__stay__" &&
      roomChoice.choice !== "__unmapped_room__" &&
      (roomChoice.choice === "__leave_building__" ||
        (!!entityVariant &&
          roomChoice.choice !== entity.roomId &&
          entityVariant.rooms.some((room) => room.id === roomChoice.choice)));
    const wantsMove =
      Boolean(moveMeta) &&
      ((moveProbability !== null && moveProbability >= movement.noulThreshold) ||
        locationPulls ||
        roomPulls);
    const currentLocation = entity.locationId;
    let destinationLocation = currentLocation;
    let destinationSlot = entity.slotId;
    let destinationRoom = entity.roomId;
    let pendingUnmapped: "location" | "room" | null = null;
    let suppressInteriorMove = false;
    let entityChanged = false;

    if (moveMeta) {
      if (moveProbability === null) {
        setOutcome(`move:${entityId}`, "skipped", "No valid no/yes answer.");
      } else if (!wantsMove) {
        setOutcome(
          `move:${entityId}`,
          "noop",
          `Move probability ${moveProbability.toFixed(2)} below ${movement.noulThreshold}, with no confident destination choice.`,
        );
      } else {
        setOutcome(`move:${entityId}`, "skipped", "Move was requested but no arrival was selected.");
      }
    }
    if (locMeta && !locationChoice) {
      setOutcome(
        `loc:${entityId}`,
        "skipped",
        locationChoice === null
          ? "Location choice missing, invalid, or below the probability/confidence gate."
          : "Not evaluated.",
      );
    }
    if (roomMeta && !roomChoice) {
      setOutcome(
        `room:${entityId}`,
        "skipped",
        roomChoice === null
          ? "Room choice missing, invalid, or below the probability/confidence gate."
          : "Not evaluated.",
      );
    }
    if (parentMeta && !wantsMove) {
      setOutcome(`parent:${entityId}`, "noop", "No room-level move; containment may still change.");
    }
    if (relationMeta && !wantsMove) {
      setOutcome(`relation:${entityId}`, "noop", "No room-level move; relation may still change.");
    }

    if (wantsMove) {
      if (!locationChoice && !roomChoice) {
        skippedLowConfidence += 1;
        if (parentMeta) {
          setOutcome(`parent:${entityId}`, "skipped", "Move was requested but arrival choices were below the gate.");
        }
        if (relationMeta) {
          setOutcome(`relation:${entityId}`, "skipped", "Move was requested but arrival choices were below the gate.");
        }
        continue;
      }
      if (locationChoice) {
        const choice = locationChoice.choice;
        const aliasLocationMatch =
          choice === "__unmapped__" && input.mention
            ? matchLocationAliasDetailed(input.mention, world, input.aliasTable)
            : null;
        const aliasLocation = aliasLocationMatch?.target ?? null;
        if (aliasLocation && aliasLocation.id !== currentLocation) {
          destinationLocation = aliasLocation.id;
          if (aliasLocation.slotId && variants[aliasLocation.slotId]) {
            destinationSlot = aliasLocation.slotId;
            destinationRoom = entryRoom(variants[aliasLocation.slotId]!);
          } else {
            destinationSlot = undefined;
            destinationRoom = undefined;
          }
          setOutcome(
            `loc:${entityId}`,
            "applied",
            `Matched the unmapped mention to existing location ${aliasLocation.name}.`,
          );
          localDispositions[entityId] = {
            reason: "alias_match",
            matchedAlias: aliasLocationMatch!.matchedAlias,
            confidence: aliasLocationMatch!.score,
          };
        } else if (choice === "__unmapped__") {
          suppressInteriorMove = true;
          const probability = Math.max(moveProbability ?? 0, locationChoice.probability);
          const bestSim = input.locationBestSimilarity?.[entityId] ?? 0;
          if (
            probability >= settings.thresholds.unmappedProbThreshold &&
            bestSim < settings.thresholds.embeddingMatchThreshold
          ) {
            pendingUnmapped = "location";
            setOutcome(`loc:${entityId}`, "unmapped", "Location was not mapped and passed the unmapped gate.");
          } else {
            setOutcome(`loc:${entityId}`, "skipped", "Unmapped choice was below the unmapped gate or had a strong embedding match.");
          }
        } else if (choice === "__stay__" || SENTINEL_LABELS[choice]) {
          setOutcome(`loc:${entityId}`, "noop", "Stayed at the current macro location.");
        } else {
          const target = world.locations.find((location) => location.id === choice);
          if (!target) {
            setOutcome(`loc:${entityId}`, "invalid", `Unknown location ${choice}.`);
            skippedInvalid.push(`${entityId}: unknown location ${choice}`);
          } else {
            destinationLocation = target.id;
            if (target.slotId && variants[target.slotId]) {
              destinationSlot = target.slotId;
              destinationRoom = entryRoom(variants[target.slotId]!);
            } else {
              destinationSlot = undefined;
              destinationRoom = undefined;
            }
            setOutcome(`loc:${entityId}`, "applied", `Moved to location ${target.name}.`);
          }
        }
      }
      if (
        pendingUnmapped === null &&
        !suppressInteriorMove &&
        roomChoice &&
        destinationLocation === currentLocation
      ) {
        const choice = roomChoice.choice;
        const currentVariant = entity.slotId ? variants[entity.slotId] : undefined;
        const aliasRoomMatch =
          choice === "__unmapped_room__" && input.mention && currentVariant
            ? matchRoomAliasDetailed(input.mention, currentVariant)
            : null;
        const aliasRoom = aliasRoomMatch?.target ?? null;
        if (aliasRoom) {
          destinationRoom = aliasRoom.id;
          setOutcome(
            `room:${entityId}`,
            "applied",
            `Matched the unmapped room mention to existing room ${aliasRoom.name}.`,
          );
          localDispositions[entityId] = {
            reason: "alias_match",
            matchedAlias: aliasRoomMatch!.matchedAlias,
            confidence: aliasRoomMatch!.score,
          };
        } else if (choice === "__unmapped_room__") {
          const probability = Math.max(moveProbability ?? 0, roomChoice.probability);
          const bestSim = input.locationBestSimilarity?.[entityId] ?? 0;
          if (
            probability >= settings.thresholds.unmappedProbThreshold &&
            bestSim < settings.thresholds.embeddingMatchThreshold
          ) {
            pendingUnmapped = "room";
            setOutcome(`room:${entityId}`, "unmapped", "Room was not mapped and passed the unmapped gate.");
          } else {
            setOutcome(`room:${entityId}`, "skipped", "Unmapped room was below the unmapped gate or had a strong embedding match.");
          }
        } else if (choice === "__stay__") {
          setOutcome(`room:${entityId}`, "noop", "Stayed in the current room.");
        } else if (choice === "__leave_building__" || choice === PARENT_SENTINEL) {
          destinationSlot = undefined;
          destinationRoom = undefined;
          setOutcome(`room:${entityId}`, "applied", "Left the interior.");
        } else if (!SENTINEL_LABELS[choice]) {
          const variant = entity.slotId ? variants[entity.slotId] : undefined;
          if (!variant?.rooms.some((room) => room.id === choice)) {
            setOutcome(`room:${entityId}`, "invalid", `Unknown room ${choice}.`);
            skippedInvalid.push(`${entityId}: unknown room ${choice}`);
          } else {
            destinationRoom = choice;
            setOutcome(`room:${entityId}`, "applied", `Moved to room ${choice}.`);
          }
        }
      }

      if (pendingUnmapped) {
        if (!unmapped.some((item) => item.kind === pendingUnmapped)) {
          unmapped.push({
            kind: pendingUnmapped,
            mention: normalizeMention(input.mention),
            mentionHash: input.mentionHash,
          });
        }
        skippedLowConfidence += 1;
        continue;
      }

      const changedPlace =
        destinationLocation !== entity.locationId ||
        destinationSlot !== entity.slotId ||
        destinationRoom !== entity.roomId;
      if (changedPlace) {
        if (!destinationSlot || !destinationRoom) {
          // Location root (outside the interior). Detach children to the old
          // room root so no orphaned parent pointers remain.
          const next = cloneState(state);
          const nextEntity = next.entities[entityId]!;
          for (const child of Object.values(next.entities)) {
            if (child.parentId === entityId) {
              delete child.parentId;
              delete child.relation;
              if (entity.slotId && entity.roomId) {
                child.slotId = entity.slotId;
                child.roomId = entity.roomId;
              }
            }
          }
          nextEntity.locationId = destinationLocation;
          delete nextEntity.slotId;
          delete nextEntity.roomId;
          delete nextEntity.parentId;
          delete nextEntity.relation;
          state = next;
          markApplied(entityId);
          entityChanged = true;
          setOutcome(`move:${entityId}`, "applied", "Moved to the location root.");
          if (roomMeta) setOutcome(`room:${entityId}`, "applied", "Left the interior.");
        } else {
          if (!variants[destinationSlot]) {
            skippedInvalid.push(`${entityId}: destination slot ${destinationSlot} has no active variant`);
            setOutcome(`move:${entityId}`, "invalid", "Destination slot has no active variant.");
          } else {
            const result = setEntityParent(
              state,
              env,
              entityId,
              { kind: "room_root", slotId: destinationSlot, roomId: destinationRoom },
            );
            if (!result.ok) {
              skippedInvalid.push(`${entityId}: ${result.error.code}`);
              setOutcome(`move:${entityId}`, "invalid", result.error.message);
            } else {
              state = result.state;
              markApplied(entityId);
              entityChanged = true;
              setOutcome(`move:${entityId}`, "applied", "Moved to the selected destination.");
            }
          }
        }
        if (entityChanged) {
          if (parentMeta) setOutcome(`parent:${entityId}`, "skipped", "Room changed; containment questions apply to the old room.");
          if (relationMeta) setOutcome(`relation:${entityId}`, "skipped", "Room changed; relation questions apply to the old room.");
          continue;
        }
        // Invalid destination: do not fall through to containment.
        if (parentMeta) setOutcome(`parent:${entityId}`, "skipped", "Destination was invalid.");
        if (relationMeta) setOutcome(`relation:${entityId}`, "skipped", "Destination was invalid.");
        continue;
      }
      setOutcome(`move:${entityId}`, "noop", "Move was requested but the chosen destination was the current position.");
    }

    // Containment is independent of room-level travel. Apply it only when the
    // entity stayed (or was explicitly held) in its current room.
    if (parentMeta || relationMeta) {
      const parentKey = `parent:${entityId}`;
      const relationKey = `relation:${entityId}`;
      const parentChoice = parentMeta ? choiceGate(answerFor(parentKey), settings) : null;
      const relationChoice = relationMeta ? choiceGate(answerFor(relationKey), settings) : null;
      const currentParent = state.entities[entityId]?.parentId;
      const currentRelation = state.entities[entityId]?.relation;

      const setRelationOutcome = (
        outcome: ApplyDecisionResult["questionOutcomes"][string]["outcome"],
        reason: string,
      ): void => {
        if (relationMeta) setOutcome(relationKey, outcome, reason);
      };

      if (parentMeta && !parentChoice) {
        setOutcome(parentKey, "skipped", "Parent answer missing, invalid, or below the probability/confidence gate.");
        setRelationOutcome("skipped", "Parent answer was not usable.");
      } else if (parentMeta && parentChoice) {
        const targetChoice = parentChoice.choice;
        let targetId: string | undefined;
        let targetKind: "anchor" | "entity" | "room_root" | null = null;
        let invalidTarget = false;
        if (targetChoice === "__stay__") {
          targetId = currentParent;
          targetKind = targetId ? "entity" : null;
          if (targetId && variants[entity.slotId ?? ""]?.anchors.some((anchor) => anchor.id === targetId)) {
            targetKind = "anchor";
          }
        } else if (targetChoice === PARENT_SENTINEL) {
          targetKind = "room_root";
        } else {
          targetId = targetChoice;
          if (variants[entity.slotId ?? ""]?.anchors.some((anchor) => anchor.id === targetId)) {
            targetKind = "anchor";
          } else if (state.entities[targetId]) {
            targetKind = "entity";
          } else {
            invalidTarget = true;
            setOutcome(parentKey, "invalid", `Unknown parent ${targetChoice}.`);
            setRelationOutcome("skipped", "Parent target does not exist.");
          }
        }
        if (invalidTarget) {
          // Outcomes already explain the invalid target; never fall through to
          // the "stay at room root" branch.
        } else if (targetKind === null) {
          // Stay at an existing room root.
          setOutcome(parentKey, "noop", "Already at the room root.");
          setRelationOutcome("noop", "No parent to relate to.");
        } else if (targetKind === "room_root") {
          if (!currentParent) {
            setOutcome(parentKey, "noop", "Already at the room root.");
            setRelationOutcome("noop", "No parent to relate to.");
          } else {
            const result = setEntityParent(state, env, entityId, {
              kind: "room_root",
              slotId: entity.slotId ?? "",
              roomId: entity.roomId ?? "",
            });
            if (!result.ok) {
              setOutcome(parentKey, "invalid", result.error.message);
              setRelationOutcome("noop", "Parent change failed.");
              skippedInvalid.push(`${entityId}: ${result.error.code}`);
            } else {
              state = result.state;
              markApplied(entityId);
              entityChanged = true;
              setOutcome(parentKey, "applied", "Moved to the room root.");
              setRelationOutcome("noop", "Room root has no relation.");
            }
          }
        } else if (targetKind && targetId) {
          // A non-root parent needs a physical relation. If the target did
          // not change, the existing relation survives a missing answer.
          const parentChanged = targetId !== currentParent;
          if (!relationChoice && parentChanged) {
            setOutcome(parentKey, "skipped", "A relation is required when changing the parent.");
            setRelationOutcome("skipped", "Relation choice missing, invalid, or below gate.");
          } else if (!relationChoice && !parentChanged) {
            setOutcome(parentKey, "noop", "Kept the current parent.");
            setRelationOutcome("noop", "Kept the current relation.");
          } else if (!parentChanged && relationChoice?.choice === currentRelation) {
            setOutcome(parentKey, "noop", "Kept the current parent.");
            setRelationOutcome("noop", "Kept the current relation.");
          } else {
            const relation = relationChoice!.choice;
            if (!RELATION_IDS.includes(relation as (typeof RELATION_IDS)[number])) {
              setOutcome(parentKey, "invalid", "Unknown relation.");
              setRelationOutcome("invalid", `Unknown relation ${relation}.`);
              skippedInvalid.push(`${entityId}: unknown relation ${relation}`);
            } else {
              const target: ReparentTarget =
                targetKind === "anchor"
                  ? { kind: "anchor", id: targetId }
                  : { kind: "entity", id: targetId };
              const result = setEntityParent(
                state,
                env,
                entityId,
                target,
                relation as EntityDef["relation"],
              );
              if (!result.ok) {
                setOutcome(parentKey, "invalid", result.error.message);
                setRelationOutcome("invalid", result.error.message);
                skippedInvalid.push(`${entityId}: ${result.error.code}`);
              } else {
                state = result.state;
                markApplied(entityId);
                entityChanged = true;
                setOutcome(
                  parentKey,
                  parentChanged ? "applied" : "noop",
                  parentChanged ? `Parent set to ${targetId}.` : "Kept the current parent.",
                );
                setRelationOutcome("applied", `Relation set to ${relation}.`);
              }
            }
          }
        }
      }
    }

    if (wantsMove && !entityChanged) {
      skippedLowConfidence += 1;
    }
  }

  for (const [key, meta] of Object.entries(plan.meta)) {
    if (meta.field !== "flag" || meta.kind !== "noul" || !meta.roomKey || !meta.flag) continue;
    if (!settings.autoRouteRoomFlags) {
      setOutcome(key, "skipped", "Decision room flags are disabled; use the manual flag chips.");
      continue;
    }
    if (blockedFlags.has(meta.roomKey)) {
      skippedManual += 1;
      setOutcome(key, "manual", "Room flags changed manually while the call was in flight.");
      continue;
    }
    const probability = noulAnswer(answerFor(key));
    if (probability === null) {
      skippedLowConfidence += 1;
      setOutcome(key, "skipped", "No valid no/yes answer.");
      continue;
    }
    const current = state.roomFlags[meta.roomKey]?.[meta.flag] ?? false;
    const threshold = roomFlagThreshold(settings);
    const nextValue = probability >= threshold;
    if (nextValue === current) {
      skippedLowConfidence += 1;
      setOutcome(
        key,
        "noop",
        `Flag probability ${probability.toFixed(2)} vs threshold ${threshold} left the flag unchanged.`,
      );
      continue;
    }
    const result = setRoomFlags(state, meta.roomKey.split(":")[0] ?? "", meta.roomKey.split(":").slice(1).join(":"), {
      [meta.flag]: nextValue,
    });
    if (!result.ok) {
      skippedInvalid.push(`${meta.roomKey}: ${result.error.code}`);
      setOutcome(key, "invalid", result.error.message);
      continue;
    }
    state = result.state;
    appliedFlags.push(`${meta.roomKey}:${meta.flag}`);
    setOutcome(key, "applied", `Flag ${meta.flag} set to ${nextValue}.`);
  }

  // Forced destinations (scene cuts) applied after the model loop. Any model
  // movement answer for these entities was suppressed by scene routing.
  for (const [entityId, dest] of Object.entries(input.forcedMoves ?? {})) {
    if (blocked.has(entityId)) continue;
    const current = state.entities[entityId];
    if (!current) continue;
    if (
      dest.slotId &&
      dest.roomId &&
      variants[dest.slotId]?.rooms.some((room) => room.id === dest.roomId)
    ) {
      const result = setEntityParent(state, env, entityId, {
        kind: "room_root",
        slotId: dest.slotId,
        roomId: dest.roomId,
      });
      if (!result.ok) continue;
      state = result.state;
      markApplied(entityId);
      continue;
    }
    const next = cloneState(state);
    const nextEntity = next.entities[entityId]!;
    for (const child of Object.values(next.entities)) {
      if (child.parentId !== entityId) continue;
      delete child.parentId;
      delete child.relation;
      if (current.slotId && current.roomId) {
        child.slotId = current.slotId;
        child.roomId = current.roomId;
      }
    }
    nextEntity.locationId = dest.locationId;
    if (dest.slotId) nextEntity.slotId = dest.slotId;
    else delete nextEntity.slotId;
    if (dest.slotId && dest.roomId) nextEntity.roomId = dest.roomId;
    else delete nextEntity.roomId;
    delete nextEntity.parentId;
    delete nextEntity.relation;
    state = next;
    markApplied(entityId);
  }

  // Stamp provenance for every place change from this pass (primary, cascade
  // and forced). Alias hits already carry their matched alias + score.
  const dispositions: Record<string, MoveDisposition> = {
    ...(input.moveDispositions ?? {}),
  };
  for (const [id, disposition] of Object.entries(localDispositions)) {
    if (!dispositions[id]) dispositions[id] = disposition;
  }
  const confidenceFromAnswers = (entityId: string): number | undefined => {
    let confidence: number | undefined;
    for (const key of [`move:${entityId}`, `loc:${entityId}`, `room:${entityId}`]) {
      const answer = input.answers[key] as
        | {
            confidence?: number;
            noul?: number;
            probabilities?: Record<string, number>;
          }
        | undefined;
      if (!answer) continue;
      if (typeof answer.confidence === "number") {
        confidence = Math.max(confidence ?? 0, answer.confidence);
      }
      if (typeof answer.noul === "number") {
        confidence = Math.max(confidence ?? 0, answer.noul);
      }
      for (const probability of Object.values(answer.probabilities ?? {})) {
        if (typeof probability === "number") {
          confidence = Math.max(confidence ?? 0, probability);
        }
      }
    }
    return confidence;
  };
  const changedIds = new Set<string>();
  for (const entity of Object.values(state.entities)) {
    if (placeChanged(startingState.entities[entity.id], entity)) changedIds.add(entity.id);
  }
  const resolveDisposition = (entityId: string, depth = 0): MoveDisposition => {
    const direct = dispositions[entityId];
    if (direct) return direct;
    if (depth < 6) {
      const parentId = state.entities[entityId]?.parentId;
      if (parentId && changedIds.has(parentId)) return resolveDisposition(parentId, depth + 1);
    }
    const confidence = confidenceFromAnswers(entityId);
    return {
      reason: "physical_move",
      ...(confidence !== undefined ? { confidence } : {}),
    };
  };
  for (const id of changedIds) {
    stampMoveTrace(state, id, resolveDisposition(id), {
      ...traceContext,
      source: "auto",
      before: startingState,
    });
  }
  for (const [id, transit] of Object.entries(input.inTransit ?? {})) {
    if (blocked.has(id)) continue;
    const entity = state.entities[id];
    if (!entity) continue;
    stampInTransit(
      state,
      id,
      {
        fromLocationId:
          startingState.entities[id]?.locationId ?? entity.locationId,
        ...(transit.toLocationId ? { toLocationId: transit.toLocationId } : {}),
        ...(transit.mode ? { mode: transit.mode } : {}),
        ...(transit.label ? { label: transit.label } : {}),
      },
      traceContext,
    );
    markApplied(id);
  }

  for (const key of plan.order) {
    if (!questionOutcomes[key]) {
      questionOutcomes[key] = { outcome: "noop", reason: "No change." };
    }
  }

  return {
    state,
    appliedEntities,
    appliedFlags,
    skippedManual,
    skippedLowConfidence,
    skippedInvalid,
    unmapped,
    questionOutcomes,
  };
}

export function decisionStateText(state: DecisionState): string {
  return JSON.stringify(state);
}
