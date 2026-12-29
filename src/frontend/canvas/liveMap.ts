/**
 * Living-map helpers shared by the canvas controller, the live overlay chrome
 * and the host bridge.
 *
 * Everything in this module is pure and DOM-free so the camera state machine,
 * pin states, floor stack, quick-jump search and build history can be unit
 * tested without a canvas. Fields Session 1 adds (lastMoveTrace, inTransit,
 * followCameraDefault) are read defensively: the UI upgrades itself when they
 * appear and stays fully functional when they do not.
 */
import type {
  EntityDef,
  RoomDef,
  VariantDef,
  WorldLocationDef,
} from "../../core/schema.ts";
import type { Snapshot } from "../../shared/protocol.ts";

export type MapMode = "play" | "build";
export type FollowMode = "featured_npc" | "pov" | "free";
export type PinState = "explored" | "ready" | "shell" | "generating";

export interface FollowTrace {
  matchedAlias?: string;
  confidence?: number;
  turnIndex?: number;
  reason?: "physical_move" | "scene_cut" | "in_transit" | "manual" | "alias_match";
  sourceText?: string;
}

export interface InTransitInfo {
  fromLocationId: string;
  toLocationId?: string;
  mode?: "train" | "car" | "elevator" | "walk" | "other";
  label?: string;
}

export interface FollowPrefs {
  pinnedFeaturedEntityId?: string | null;
  pinnedPovEntityId?: string | null;
}

export interface FollowTarget {
  entityId: string;
  name: string;
  kind: "character" | "persona";
  locationId: string;
  locationName: string;
  slotId?: string;
  roomId?: string;
  roomName?: string;
  anchorId?: string;
  anchorLabel?: string;
  floor: number;
  key: string;
}

export type FollowCause = "focus" | "location" | "floor" | "room";

export interface TrailEntry {
  entityId: string;
  entityName: string;
  fromKey: string;
  toKey: string;
  fromLocationId: string;
  toLocationId: string;
  fromLocationName: string;
  fromRoomName?: string;
  toLocationName: string;
  toRoomName?: string;
  floor: number;
  turn: number;
  at: number;
}

export type FollowEffect =
  | { type: "camera"; target: FollowTarget; cause: FollowCause }
  | { type: "follow_changed" };

export interface FollowState {
  mode: FollowMode;
  paused: boolean;
  target: FollowTarget | null;
  trail: TrailEntry[];
  turn: number;
  initialized: boolean;
  chatKey: string | null;
}

export interface HeaderView {
  mode: MapMode;
  followMode: FollowMode;
  paused: boolean;
  targetName: string | null;
  targetKind: "character" | "persona" | null;
  canPov: boolean;
}

// ---------------------------------------------------------------------------
// Defensive readers for Session 1's optional fields
// ---------------------------------------------------------------------------

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
}

const FOLLOW_MODES: FollowMode[] = ["featured_npc", "pov", "free"];

export function normalizeFollowMode(value: unknown): FollowMode | null {
  return value === "featured_npc" || value === "pov" || value === "free" ? value : null;
}

export function readFollowCameraDefault(snapshot: Snapshot): FollowMode | null {
  const record = asRecord(snapshot);
  const settings = asRecord(record?.settings);
  return (
    normalizeFollowMode(record?.followCameraDefault) ??
    normalizeFollowMode(settings?.followCameraDefault)
  );
}

export function normalizeTrace(value: unknown): FollowTrace | null {
  const record = asRecord(value);
  if (!record) return null;
  const reason = record.reason;
  const allowed = new Set(["physical_move", "scene_cut", "in_transit", "manual", "alias_match"]);
  const trace: FollowTrace = {};
  if (typeof record.matchedAlias === "string" && record.matchedAlias.trim()) {
    trace.matchedAlias = record.matchedAlias.trim();
  }
  if (typeof record.confidence === "number" && Number.isFinite(record.confidence)) {
    trace.confidence = record.confidence;
  }
  if (typeof record.turnIndex === "number" && Number.isFinite(record.turnIndex)) {
    trace.turnIndex = Math.round(record.turnIndex);
  }
  if (typeof reason === "string" && allowed.has(reason)) {
    trace.reason = reason as FollowTrace["reason"];
  }
  if (typeof record.sourceText === "string" && record.sourceText.trim()) {
    trace.sourceText = record.sourceText.trim().slice(0, 180);
  }
  return Object.keys(trace).length > 0 ? trace : null;
}

export function readLastMoveTrace(snapshot: Snapshot | null): FollowTrace | null {
  if (!snapshot) return null;
  const record = asRecord(snapshot);
  const state = asRecord(record?.state);
  return (
    normalizeTrace(record?.lastMoveTrace) ??
    normalizeTrace(state?.lastMoveTrace) ??
    normalizeTrace(asRecord(record?.lastSync)?.lastMoveTrace) ??
    null
  );
}

export function readEntityTrace(entity: EntityDef | null | undefined): FollowTrace | null {
  if (!entity) return null;
  return normalizeTrace(asRecord(entity)?.lastMoveTrace);
}

export function normalizeInTransit(value: unknown): InTransitInfo | null {
  const record = asRecord(value);
  if (!record) return null;
  if (typeof record.fromLocationId !== "string" || !record.fromLocationId) return null;
  const transit: InTransitInfo = { fromLocationId: record.fromLocationId };
  if (typeof record.toLocationId === "string" && record.toLocationId) {
    transit.toLocationId = record.toLocationId;
  }
  const mode = record.mode;
  if (mode === "train" || mode === "car" || mode === "elevator" || mode === "walk" || mode === "other") {
    transit.mode = mode;
  }
  if (typeof record.label === "string" && record.label.trim()) {
    transit.label = record.label.trim();
  }
  return transit;
}

export function readInTransit(
  snapshot: Snapshot | null,
  entity?: EntityDef | null,
): InTransitInfo | null {
  if (!snapshot) return null;
  const record = asRecord(snapshot);
  const state = asRecord(record?.state);
  const map = asRecord(state?.inTransit);
  return (
    normalizeInTransit(asRecord(entity)?.inTransit) ??
    (entity ? normalizeInTransit(map?.[entity.id]) : null) ??
    normalizeInTransit(record?.inTransit) ??
    normalizeInTransit(state?.inTransit) ??
    null
  );
}

export function readAllInTransit(snapshot: Snapshot | null): Array<InTransitInfo & { entityId?: string }> {
  if (!snapshot) return [];
  const found: Array<InTransitInfo & { entityId?: string }> = [];
  for (const entity of Object.values(snapshot.state.entities)) {
    const transit = normalizeInTransit(asRecord(entity)?.inTransit);
    if (transit) found.push({ ...transit, entityId: entity.id });
  }
  const state = asRecord(asRecord(snapshot)?.state);
  const map = asRecord(state?.inTransit);
  if (map) {
    for (const [entityId, value] of Object.entries(map)) {
      const transit = normalizeInTransit(value);
      if (transit && !found.some((item) => item.fromLocationId === transit.fromLocationId && item.entityId === entityId)) {
        found.push({ ...transit, entityId });
      }
    }
  }
  const shared = normalizeInTransit(asRecord(snapshot)?.inTransit);
  if (shared && found.length === 0) found.push(shared);
  return found;
}

// ---------------------------------------------------------------------------
// Identity, containment and pin state
// ---------------------------------------------------------------------------

export function eligibleEntities(snapshot: Snapshot): EntityDef[] {
  return Object.values(snapshot.state.entities).filter(
    (entity) =>
      !entity.archived &&
      entity.tier === "main_ensemble" &&
      (entity.kind === "character" || entity.kind === "persona"),
  );
}

/** The main character card for this chat, with deterministic fallbacks. */
export function resolveFeaturedEntity(
  snapshot: Snapshot,
  prefs: FollowPrefs = {},
): EntityDef | null {
  const characters = Object.values(snapshot.state.entities).filter(
    (entity) => !entity.archived && entity.kind === "character",
  );
  const main = characters.filter((entity) => entity.tier === "main_ensemble");
  const pool = main.length > 0 ? main : characters;
  const characterId = snapshot.actualChat?.characterId ?? null;
  if (characterId) {
    const match =
      pool.find((entity) => entity.characterId === characterId) ??
      characters.find((entity) => entity.characterId === characterId);
    if (match) return match;
  }
  if (prefs.pinnedFeaturedEntityId) {
    const pinned = characters.find((entity) => entity.id === prefs.pinnedFeaturedEntityId);
    if (pinned) return pinned;
  }
  return [...pool].sort((a, b) => a.id.localeCompare(b.id))[0] ?? null;
}

/** The user's persona (POV). Respects the map's persona-tracking setting. */
export function resolvePovEntity(
  snapshot: Snapshot,
  prefs: FollowPrefs = {},
): EntityDef | null {
  if ((snapshot.settings as { trackPersona?: boolean } | undefined)?.trackPersona === false) {
    return null;
  }
  const personas = Object.values(snapshot.state.entities).filter(
    (entity) => !entity.archived && entity.kind === "persona",
  );
  if (prefs.pinnedPovEntityId) {
    const pinned = personas.find((entity) => entity.id === prefs.pinnedPovEntityId);
    if (pinned) return pinned;
  }
  if (personas.length === 1) return personas[0] ?? null;
  return null;
}

function entityRoomId(
  variant: VariantDef | undefined,
  state: Snapshot["state"],
  entity: EntityDef,
): { roomId?: string; anchorId?: string; anchorLabel?: string } {
  let roomId = entity.roomId;
  let anchorId: string | undefined;
  let anchorLabel: string | undefined;
  let cursor = entity.parentId;
  const seen = new Set<string>();
  while (cursor && !seen.has(cursor)) {
    seen.add(cursor);
    const anchor = variant?.anchors.find((candidate) => candidate.id === cursor);
    if (anchor) {
      anchorId = anchor.id;
      anchorLabel = anchor.label;
      if (!roomId) roomId = anchor.roomId;
      break;
    }
    const parent = state.entities[cursor];
    if (!parent) break;
    if (!roomId) roomId = parent.roomId;
    cursor = parent.parentId;
  }
  return { roomId, anchorId, anchorLabel };
}

export function resolveTarget(
  snapshot: Snapshot,
  entity: EntityDef | null | undefined,
): FollowTarget | null {
  if (!entity || entity.archived || !entity.locationId) return null;
  const location = snapshot.world?.locations.find(
    (candidate) => candidate.id === entity.locationId,
  );
  if (!location) return null;
  const slotId = entity.slotId ?? location.slotId;
  const variant = slotId ? snapshot.variants[slotId] : undefined;
  const containment = entityRoomId(variant, snapshot.state, entity);
  const room = containment.roomId
    ? variant?.rooms.find((candidate) => candidate.id === containment.roomId)
    : undefined;
  const floor = room?.floor ?? 0;
  const roomId = containment.roomId;
  const key = [
    location.id,
    slotId ?? "",
    roomId ?? "",
    containment.anchorId ?? "",
    String(floor),
  ].join("|");
  return {
    entityId: entity.id,
    name: entity.name,
    kind: entity.kind === "persona" ? "persona" : "character",
    locationId: location.id,
    locationName: location.name,
    ...(slotId ? { slotId } : {}),
    ...(roomId ? { roomId } : {}),
    ...(room ? { roomName: room.name } : {}),
    ...(containment.anchorId ? { anchorId: containment.anchorId } : {}),
    ...(containment.anchorLabel ? { anchorLabel: containment.anchorLabel } : {}),
    floor,
    key,
  };
}

export function resolveFollowTarget(
  snapshot: Snapshot,
  mode: FollowMode,
  prefs: FollowPrefs = {},
): FollowTarget | null {
  if (mode === "free") return null;
  const entity =
    mode === "pov" ? resolvePovEntity(snapshot, prefs) : resolveFeaturedEntity(snapshot, prefs);
  return entity ? resolveTarget(snapshot, entity) : null;
}

export function locationPinStates(
  snapshot: Snapshot,
  visited: ReadonlySet<string>,
  now = Date.now(),
): Record<string, LocationPinState> {
  const result: Record<string, LocationPinState> = {};
  const backfill = snapshot.backfill;
  const activeGeneration = snapshot.generation?.active ?? [];
  for (const location of snapshot.world?.locations ?? []) {
    const hasInterior = Boolean(location.slotId && snapshot.variants[location.slotId]);
    let generating = false;
    let progress: number | undefined;
    const active = activeGeneration.find(
      (item) =>
        item.targetId === location.id ||
        (location.slotId !== undefined &&
          item.targetId === location.slotId &&
          /interior|variant/.test(item.action)),
    );
    if (active) {
      generating = true;
      const elapsed = Math.max(0, now - active.startedAt);
      progress = clamp01(0.08 + (elapsed / 24000) * 0.86);
    }
    if (!generating && backfill && backfill.status === "running") {
      const queued = backfill.items.filter(
        (item) => item.status === "queued" || item.status === "running",
      );
      const index = queued.findIndex((item) => item.locationId === location.id);
      if (index >= 0) {
        generating = true;
        const total = Math.max(1, backfill.items.length);
        progress = clamp01((backfill.completed + index * 0.6 + 0.1) / total);
      }
    }
    if (generating) {
      result[location.id] = { state: "generating", label: "Generating", progress };
    } else if (!hasInterior) {
      result[location.id] = { state: "shell", label: "Shell — no interior" };
    } else if (visited.has(location.id)) {
      result[location.id] = { state: "explored", label: "Explored" };
    } else {
      result[location.id] = { state: "ready", label: "Interior ready" };
    }
  }
  return result;
}

export interface LocationPinState {
  state: PinState;
  progress?: number;
  label: string;
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

// ---------------------------------------------------------------------------
// Floor stack and ghosts
// ---------------------------------------------------------------------------

export function floorStackLabel(z: number, name?: string): string {
  const lowered = (name ?? "").toLowerCase();
  if (/roof|rooftop|attic|terrace/.test(lowered)) return "R";
  if (z < 0) return `B${Math.abs(z)}`;
  return `${z + 1}F`;
}

export function pinColorFor(entityId: string): string {
  const palette = ["#9eb0bf", "#a9bca7", "#c5b591", "#c08a78", "#a5a0c0"];
  let hash = 0;
  for (let index = 0; index < entityId.length; index += 1) {
    hash = (hash * 31 + entityId.charCodeAt(index)) >>> 0;
  }
  return palette[hash % palette.length] ?? palette[0]!;
}

export interface FloorDot {
  entityId: string;
  name: string;
  kind: "character" | "persona";
  color: string;
}

export interface FloorStackEntry {
  z: number;
  label: string;
  name: string;
  active: boolean;
  dots: FloorDot[];
}

export interface FloorStack {
  floors: FloorStackEntry[];
  activeZ: number;
}

export function buildFloorStack(
  snapshot: Snapshot,
  variant: VariantDef,
  activeZ: number,
): FloorStack {
  const floors: FloorStackEntry[] = [...variant.floors]
    .sort((a, b) => a.z - b.z)
    .map((floor) => ({
      z: floor.z,
      label: floorStackLabel(floor.z, floor.name),
      name: floor.name,
      active: floor.z === activeZ,
      dots: [],
    }));
  const byZ = new Map(floors.map((floor) => [floor.z, floor]));
  for (const entity of eligibleEntities(snapshot)) {
    if (entity.slotId !== variant.slotId) continue;
    const containment = entityRoomId(variant, snapshot.state, entity);
    const room = containment.roomId
      ? variant.rooms.find((candidate) => candidate.id === containment.roomId)
      : undefined;
    if (!room) continue;
    const floor = byZ.get(room.floor ?? 0);
    if (!floor) continue;
    floor.dots.push({
      entityId: entity.id,
      name: entity.name,
      kind: entity.kind === "persona" ? "persona" : "character",
      color: pinColorFor(entity.id),
    });
  }
  return { floors, activeZ };
}

export interface GhostToken {
  entityId: string;
  name: string;
  kind: "character" | "persona";
  locationId: string;
  locationName: string;
  roomName?: string;
  turnAge: number;
  ageLabel: string;
  age: number;
}

export function initialsOf(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}

export function ghostTokens(
  snapshot: Snapshot,
  visibleIds: ReadonlySet<string>,
  lastSeenTurn: Readonly<Record<string, number>>,
  currentTurn: number,
): GhostToken[] {
  const tokens: GhostToken[] = [];
  for (const entity of eligibleEntities(snapshot)) {
    if (visibleIds.has(entity.id)) continue;
    if (!entity.locationId) continue;
    const location = snapshot.world?.locations.find(
      (candidate) => candidate.id === entity.locationId,
    );
    if (!location) continue;
    const slotId = entity.slotId ?? location.slotId;
    const variant = slotId ? snapshot.variants[slotId] : undefined;
    const containment = entityRoomId(variant, snapshot.state, entity);
    const room = containment.roomId
      ? variant?.rooms.find((candidate) => candidate.id === containment.roomId)
      : undefined;
    const seen = lastSeenTurn[entity.id];
    const age = seen === undefined ? currentTurn : Math.max(0, currentTurn - seen);
    tokens.push({
      entityId: entity.id,
      name: entity.name,
      kind: entity.kind === "persona" ? "persona" : "character",
      locationId: location.id,
      locationName: location.name,
      ...(room ? { roomName: room.name } : {}),
      turnAge: currentTurn,
      age,
      ageLabel: age <= 0 ? "now" : `${age}t ago`,
    });
  }
  return tokens.sort((a, b) => a.name.localeCompare(b.name));
}

/** Turn counter for "last seen" ages: one bump per newly applied sync report. */
export function turnTick(prev: Snapshot | null, next: Snapshot, current: number): number {
  let turn = current;
  const trace = readLastMoveTrace(next);
  if (trace?.turnIndex !== undefined && trace.turnIndex > turn) turn = trace.turnIndex;
  const before = prev?.lastSync ?? null;
  const after = next.lastSync ?? null;
  if (
    after &&
    (!before ||
      before.at !== after.at ||
      before.messageId !== after.messageId ||
      before.swipeId !== after.swipeId ||
      before.contentHash !== after.contentHash)
  ) {
    turn += 1;
  }
  return turn;
}

// ---------------------------------------------------------------------------
// Follow-camera state machine
// ---------------------------------------------------------------------------

export function initialFollowState(mode: FollowMode = "featured_npc"): FollowState {
  return {
    mode,
    paused: false,
    target: null,
    trail: [],
    turn: 0,
    initialized: false,
    chatKey: null,
  };
}

function chatKeyOf(snapshot: Snapshot): string {
  return `${snapshot.chatId}|${snapshot.viewMode}|${snapshot.worldId ?? ""}`;
}

function causeOf(previous: FollowTarget, next: FollowTarget): FollowCause {
  if (previous.locationId !== next.locationId) return "location";
  if (previous.floor !== next.floor) return "floor";
  return "room";
}

export type FollowEvent =
  | { type: "snapshot"; prev: Snapshot | null; next: Snapshot; now: number }
  | { type: "set_mode"; mode: FollowMode; snapshot: Snapshot; now: number }
  | { type: "manual" }
  | { type: "relock"; snapshot: Snapshot; now: number }
  | { type: "scene_cut" };

export function reduceFollow(
  state: FollowState,
  event: FollowEvent,
  prefs: FollowPrefs = {},
): { state: FollowState; effects: FollowEffect[] } {
  switch (event.type) {
    case "manual": {
      if (state.mode === "free" || state.paused) return { state, effects: [] };
      return { state: { ...state, paused: true }, effects: [{ type: "follow_changed" }] };
    }
    case "relock": {
      if (state.mode === "free") return { state, effects: [] };
      const target = resolveFollowTarget(event.snapshot, state.mode, prefs);
      const next: FollowState = {
        ...state,
        paused: false,
        target: target ?? state.target,
        initialized: Boolean(target) || state.initialized,
      };
      return {
        state: next,
        effects: target ? [{ type: "camera", target, cause: "focus" }] : [],
      };
    }
    case "set_mode": {
      const target = resolveFollowTarget(event.snapshot, event.mode, prefs);
      const next: FollowState = {
        ...state,
        mode: event.mode,
        paused: false,
        target,
        initialized: Boolean(target),
        trail: [],
        chatKey: chatKeyOf(event.snapshot),
      };
      return {
        state: next,
        effects: target ? [{ type: "camera", target, cause: "focus" }] : [{ type: "follow_changed" }],
      };
    }
    case "scene_cut": {
      return {
        state: {
          ...state,
          paused: false,
          target: null,
          trail: [],
          initialized: false,
          turn: 0,
        },
        effects: [],
      };
    }
    case "snapshot": {
      const { prev, next, now } = event;
      const key = chatKeyOf(next);
      if (!prev || chatKeyOf(prev) !== key) {
        const target = resolveFollowTarget(next, state.mode, prefs);
        return {
          state: {
            ...state,
            paused: false,
            target,
            initialized: Boolean(target),
            trail: [],
            turn: 0,
            chatKey: key,
          },
          effects: [],
        };
      }
      const current: FollowState = state.chatKey === key ? state : { ...state, chatKey: key };
      const turn = turnTick(prev, next, state.turn);
      const target = resolveFollowTarget(next, state.mode, prefs);
      if (!target) {
        return { state: { ...current, target: null, turn }, effects: [] };
      }
      const previous = state.target;
      if (!previous || !state.initialized || previous.entityId !== target.entityId) {
        return {
          state: { ...current, target, initialized: true, turn },
          effects: [],
        };
      }
      if (previous.key === target.key) {
        // Quiet mode: same room/anchor dialogue never re-centres the camera.
        return {
          state: { ...current, target, turn },
          effects: [],
        };
      }
      const trail: TrailEntry = {
        entityId: target.entityId,
        entityName: target.name,
        fromKey: previous.key,
        toKey: target.key,
        fromLocationId: previous.locationId,
        toLocationId: target.locationId,
        fromLocationName: previous.locationName,
        fromRoomName: previous.roomName,
        toLocationName: target.locationName,
        toRoomName: target.roomName,
        floor: target.floor,
        turn,
        at: now,
      };
      const nextTrail = [...current.trail, trail].slice(-3);
      return {
        state: { ...current, target, trail: nextTrail, turn },
        effects: current.paused || current.mode === "free"
          ? [{ type: "follow_changed" }]
          : [{ type: "camera", target, cause: causeOf(previous, target) }],
      };
    }
    default:
      return { state, effects: [] };
  }
}

export function followPillLabel(state: FollowState): string | null {
  if (state.mode === "free" || !state.paused || !state.target) return null;
  return `Follow ${state.target.name}`;
}

/** One-tap flip between the two follow perspectives. */
export function pickNextFollowMode(mode: FollowMode): FollowMode {
  if (mode === "pov") return "featured_npc";
  if (mode === "featured_npc") return "pov";
  return "featured_npc";
}

export interface SplitPartyInfo {
  povName: string;
  povLocationName: string;
  featuredName: string;
  featuredLocationName: string;
  switchTo: FollowMode;
}

/** True when POV and Featured NPC are in different locations while following. */
export function splitParty(
  snapshot: Snapshot,
  mode: FollowMode,
  prefs: FollowPrefs = {},
): SplitPartyInfo | null {
  if (mode === "free") return null;
  const pov = resolvePovEntity(snapshot, prefs);
  const featured = resolveFeaturedEntity(snapshot, prefs);
  if (!pov || !featured || pov.id === featured.id) return null;
  const povTarget = resolveTarget(snapshot, pov);
  const featuredTarget = resolveTarget(snapshot, featured);
  if (!povTarget || !featuredTarget) return null;
  if (povTarget.locationId === featuredTarget.locationId) return null;
  return {
    povName: pov.name,
    povLocationName: povTarget.locationName,
    featuredName: featured.name,
    featuredLocationName: featuredTarget.locationName,
    switchTo: mode === "pov" ? "featured_npc" : "pov",
  };
}

export function splitPartyText(info: SplitPartyInfo, mode: FollowMode): {
  you: string;
  npc: string;
} {
  const you = `You: ${info.povLocationName}`;
  const npc = `${info.featuredName}: ${info.featuredLocationName}`;
  return mode === "pov" ? { you, npc } : { you, npc };
}

// ---------------------------------------------------------------------------
// Move trace + tooltips
// ---------------------------------------------------------------------------

export function traceReasonLabel(reason: FollowTrace["reason"]): string {
  switch (reason) {
    case "physical_move":
      return "physical move";
    case "scene_cut":
      return "scene cut";
    case "in_transit":
      return "in transit";
    case "manual":
      return "manual";
    case "alias_match":
      return "alias match";
    default:
      return "routed";
  }
}

/** Compact "Why?" readout: alias · confidence · turn #. */
export function formatMoveTrace(trace: FollowTrace | null | undefined): string | null {
  if (!trace) return null;
  const parts: string[] = [];
  if (trace.matchedAlias) parts.push(`alias “${trace.matchedAlias}”`);
  if (trace.confidence !== undefined) parts.push(trace.confidence.toFixed(2));
  if (trace.turnIndex !== undefined) parts.push(`turn ${trace.turnIndex}`);
  if (parts.length === 0) {
    return trace.reason ? traceReasonLabel(trace.reason) : null;
  }
  return parts.join(" · ");
}

export function locationNameFor(snapshot: Snapshot | null, locationId: string | undefined): string | null {
  if (!snapshot || !locationId) return null;
  return snapshot.world?.locations.find((location) => location.id === locationId)?.name ?? null;
}

export function locationOccupants(snapshot: Snapshot, locationId: string): EntityDef[] {
  return eligibleEntities(snapshot)
    .filter((entity) => entity.locationId === locationId)
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function roomOccupants(snapshot: Snapshot, slotId: string, roomId: string): EntityDef[] {
  return eligibleEntities(snapshot)
    .filter((entity) => entity.slotId === slotId && entity.roomId === roomId)
    .sort((a, b) => a.name.localeCompare(b.name));
}

// ---------------------------------------------------------------------------
// Quick-jump palette
// ---------------------------------------------------------------------------

export type QuickJumpKind = "character" | "location" | "room" | "go_here";

export interface QuickJumpItem {
  key: string;
  kind: QuickJumpKind;
  label: string;
  detail: string;
  keywords: string[];
  entityId?: string;
  locationId?: string;
  roomId?: string;
  slotId?: string;
  floor?: number;
}

export function buildQuickJumpItems(snapshot: Snapshot | null): QuickJumpItem[] {
  if (!snapshot?.world) return [];
  const items: QuickJumpItem[] = [];
  const pinStates = locationPinStates(snapshot, new Set());
  for (const entity of eligibleEntities(snapshot)) {
    const target = resolveTarget(snapshot, entity);
    if (!target) continue;
    items.push({
      key: `character:${entity.id}`,
      kind: "character",
      label: entity.name,
      detail: `${entity.kind === "persona" ? "You" : "Character"} · ${target.locationName}${
        target.roomName ? ` · ${target.roomName}` : ""
      }`,
      keywords: [entity.name, target.locationName, target.roomName ?? "", entity.kind],
      entityId: entity.id,
      locationId: target.locationId,
      ...(target.slotId ? { slotId: target.slotId } : {}),
      ...(target.roomId ? { roomId: target.roomId } : {}),
      floor: target.floor,
    });
  }
  for (const location of snapshot.world.locations) {
    const state = pinStates[location.id]?.label ?? "Place";
    items.push({
      key: `location:${location.id}`,
      kind: "location",
      label: location.name,
      detail: `Place · ${state}`,
      keywords: [location.name, location.category, location.kind ?? ""],
      locationId: location.id,
    });
    items.push({
      key: `go_here:${location.id}`,
      kind: "go_here",
      label: `Go here — ${location.name}`,
      detail: "Prefill the chat composer (never sends)",
      keywords: [location.name, "go here", "travel", "move"],
      locationId: location.id,
    });
  }
  const seenRooms = new Set<string>();
  for (const [slotId, variant] of Object.entries(snapshot.variants)) {
    const location = snapshot.world.locations.find((candidate) => candidate.slotId === slotId);
    if (!location) continue;
    for (const room of variant.rooms) {
      const key = `room:${slotId}:${room.id}`;
      if (seenRooms.has(key)) continue;
      seenRooms.add(key);
      const floorName = variant.floors.find((floor) => floor.z === (room.floor ?? 0))?.name ?? "";
      items.push({
        key,
        kind: "room",
        label: room.name,
        detail: `${location.name} · ${variant.name} · ${floorStackLabel(room.floor ?? 0, floorName)}`,
        keywords: [room.name, location.name, variant.name, floorName, room.role, room.id],
        locationId: location.id,
        slotId,
        roomId: room.id,
        floor: room.floor ?? 0,
      });
    }
  }
  return items;
}

const QUICK_JUMP_ORDER: Record<QuickJumpKind, number> = {
  character: 0,
  location: 1,
  room: 2,
  go_here: 3,
};

function scoreQuickJump(item: QuickJumpItem, query: string): number {
  if (!query) return 1;
  const label = item.label.toLowerCase();
  const haystack = `${item.label} ${item.detail} ${item.keywords.join(" ")}`.toLowerCase();
  if (label.startsWith(query)) return 4;
  if (label.includes(query)) return 3;
  if (haystack.includes(query)) return 2;
  const tokens = query.split(/\s+/).filter(Boolean);
  return tokens.length > 1 && tokens.every((token) => haystack.includes(token)) ? 1 : 0;
}

export function filterQuickJumpItems(
  items: readonly QuickJumpItem[],
  query: string,
  limit = 40,
): QuickJumpItem[] {
  const normalized = query.trim().toLowerCase();
  return items
    .map((item) => ({ item, score: scoreQuickJump(item, normalized) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => {
      if (normalized) {
        if (b.score !== a.score) return b.score - a.score;
      }
      const order = QUICK_JUMP_ORDER[a.item.kind] - QUICK_JUMP_ORDER[b.item.kind];
      return order || a.item.label.localeCompare(b.item.label);
    })
    .slice(0, limit)
    .map((entry) => entry.item);
}

// ---------------------------------------------------------------------------
// Inspect Room card
// ---------------------------------------------------------------------------

export interface InspectExit {
  id: string;
  kind: "door" | "stair" | "link" | "outside";
  label: string;
  targetRoomId?: string;
  targetFloor?: number;
  outside?: boolean;
}

export interface InspectAnchor {
  id: string;
  label: string;
  semanticTag: string;
  actionLine: string;
}

export interface InspectCard {
  roomId: string;
  roomName: string;
  floorLabel: string;
  role: string;
  occupants: string[];
  exits: InspectExit[];
  anchors: InspectAnchor[];
}

export function anchorActionLine(label: string, semanticTag: string): string {
  const text = `${semanticTag} ${label}`.toLowerCase();
  const name = label.trim() || "it";
  if (/bed|bunk|cot\b|mattress/.test(text)) {
    return `*I settle onto the ${name} and let my shoulders drop.*`;
  }
  if (/desk|table|counter|workbench/.test(text)) {
    return `*I pull up to the ${name} and look over what's on it.*`;
  }
  if (/fridge|cupboard|pantry|shelf/.test(text)) {
    return `*I open the ${name} and see what's inside.*`;
  }
  if (/wardrobe|closet|dresser|chest|cabinet/.test(text)) {
    return `*I open the ${name} and check what's inside.*`;
  }
  if (/window/.test(text)) {
    return `*I step to the ${name} and look outside for a moment.*`;
  }
  if (/mirror|sink|bath|shower|tub/.test(text)) {
    return `*I stop by the ${name} and take a moment to freshen up.*`;
  }
  if (/door|gate/.test(text)) {
    return `*I move to the ${name} and listen for a moment.*`;
  }
  if (/sofa|couch|chair|bench|stool/.test(text)) {
    return `*I sink into the ${name} and take a breath.*`;
  }
  if (/plant|garden|flower/.test(text)) {
    return `*I pause by the ${name} and look it over.*`;
  }
  return `*I move over to the ${name} and take a closer look.*`;
}

function doorStateLabel(door: VariantDef["doors"][number]): string {
  if (door.locked) return "locked";
  return door.state ?? "closed";
}

export function buildInspectCard(
  snapshot: Snapshot | null,
  variant: VariantDef | undefined,
  location: WorldLocationDef | undefined,
  roomId: string,
): InspectCard | null {
  if (!snapshot || !variant || !location) return null;
  const room = variant.rooms.find((candidate) => candidate.id === roomId);
  if (!room) return null;
  const floorZ = room.floor ?? 0;
  const floorName = variant.floors.find((floor) => floor.z === floorZ)?.name;
  const exits: InspectExit[] = [];
  const seenRoomsForDoor = new Set<string>();
  const addDoorExit = (door: VariantDef["doors"][number]) => {
    const outside = door.exterior || door.bRoomId === "__exterior__";
    if (outside) {
      if (door.aRoomId !== room.id) return;
      exits.push({
        id: `door:${door.id}`,
        kind: "outside",
        label: `→ ${location.name}`,
        outside: true,
      });
      return;
    }
    const otherId = door.aRoomId === room.id ? door.bRoomId : door.aRoomId;
    if (otherId === room.id) return;
    const other = variant.rooms.find((candidate) => candidate.id === otherId);
    if (!other) return;
    const key = `${other.id}:${doorStateLabel(door)}`;
    if (seenRoomsForDoor.has(key)) return;
    seenRoomsForDoor.add(key);
    const state = doorStateLabel(door);
    exits.push({
      id: `door:${door.id}`,
      kind: "door",
      label: `→ ${other.name}${state !== "closed" ? ` · ${state}` : ""}`,
      targetRoomId: other.id,
      targetFloor: other.floor ?? 0,
    });
  };
  for (const door of variant.doors) {
    if (door.aRoomId === room.id || door.bRoomId === room.id) addDoorExit(door);
  }
  const declaredOutside = variant.doors.some(
    (door) => door.aRoomId === room.id && (door.exterior || door.bRoomId === "__exterior__"),
  );
  if (!declaredOutside && (room.role === "entry" || /entrance|entry|foyer|porch/i.test(room.name))) {
    exits.push({
      id: `outside:${room.id}`,
      kind: "outside",
      label: `→ ${location.name}`,
      outside: true,
    });
  }
  for (const link of room.links ?? []) {
    if (variant.doors.some(
      (door) =>
        (door.aRoomId === room.id && door.bRoomId === link.to) ||
        (door.bRoomId === room.id && door.aRoomId === link.to),
    )) {
      continue;
    }
    const other = variant.rooms.find((candidate) => candidate.id === link.to);
    if (!other) continue;
    exits.push({
      id: `link:${room.id}:${link.to}`,
      kind: "link",
      label: `→ ${other.name}`,
      targetRoomId: other.id,
      targetFloor: other.floor ?? 0,
    });
  }
  for (const stair of variant.stairs) {
    if (stair.fromRoomId !== room.id && stair.toRoomId !== room.id) continue;
    const otherId = stair.fromRoomId === room.id ? stair.toRoomId : stair.fromRoomId;
    const other = variant.rooms.find((candidate) => candidate.id === otherId);
    const otherZ = other?.floor ?? (stair.fromRoomId === room.id ? floorZ + 1 : floorZ - 1);
    const otherName = variant.floors.find((floor) => floor.z === otherZ)?.name;
    const kind =
      stair.kind === "stairs"
        ? "Stairs"
        : stair.kind === "ladder"
          ? "Ladder"
          : stair.kind === "elevator"
            ? "Elevator"
            : "Trapdoor";
    exits.push({
      id: `stair:${stair.id}`,
      kind: "stair",
      label: `→ ${kind} to ${floorStackLabel(otherZ, otherName)}`,
      targetRoomId: otherId,
      targetFloor: otherZ,
    });
  }
  const occupants = roomOccupants(snapshot, variant.slotId, room.id).map((entity) => entity.name);
  const anchors: InspectAnchor[] = variant.anchors
    .filter((anchor) => anchor.roomId === room.id)
    .map((anchor) => ({
      id: anchor.id,
      label: anchor.label,
      semanticTag: anchor.semanticTag,
      actionLine: anchorActionLine(anchor.label, anchor.semanticTag),
    }));
  return {
    roomId: room.id,
    roomName: room.name,
    floorLabel: floorStackLabel(floorZ, floorName),
    role: room.role,
    occupants,
    exits,
    anchors,
  };
}

// ---------------------------------------------------------------------------
// Build-mode undo/redo history
// ---------------------------------------------------------------------------

export interface HistoryRequest {
  type: string;
  [key: string]: unknown;
}

export interface HistoryEntry {
  label: string;
  undo: HistoryRequest;
  redo: HistoryRequest;
  at: number;
}

function transportFree(request: HistoryRequest): HistoryRequest {
  const { requestId: _requestId, chatId: _chatId, baseRevision: _baseRevision, ...rest } = request;
  return rest;
}

function variantOfRequest(
  snapshot: Snapshot,
  request: Record<string, unknown>,
): VariantDef | undefined {
  const slotId = typeof request.slotId === "string" ? request.slotId : undefined;
  const variantId = typeof request.variantId === "string" ? request.variantId : undefined;
  if (slotId) {
    const variant = snapshot.variants[slotId];
    if (variant) return variant;
  }
  if (variantId) {
    return Object.values(snapshot.variants).find((variant) => variant.id === variantId);
  }
  for (const slotId of Object.keys(snapshot.state.activeVariants)) {
    const active = snapshot.variants[slotId];
    if (active) return active;
  }
  return Object.values(snapshot.variants)[0];
}

function targetNameOf(
  snapshot: Snapshot,
  variant: VariantDef | undefined,
  target: { kind: string; id: string },
): string | null {
  if (target.kind === "entity") return snapshot.state.entities[target.id]?.name ?? null;
  if (target.kind === "room") return variant?.rooms.find((room) => room.id === target.id)?.name ?? null;
  if (target.kind === "anchor") return variant?.anchors.find((anchor) => anchor.id === target.id)?.label ?? null;
  return null;
}

function entityBeforeTarget(
  snapshot: Snapshot,
  entity: EntityDef,
): { target: Record<string, unknown>; relation?: string } | null {
  const variant = entity.slotId ? snapshot.variants[entity.slotId] : undefined;
  if (entity.parentId && variant?.anchors.some((anchor) => anchor.id === entity.parentId)) {
    return {
      target: { kind: "anchor", id: entity.parentId },
      ...(entity.relation ? { relation: entity.relation } : {}),
    };
  }
  if (entity.parentId && snapshot.state.entities[entity.parentId]) {
    return {
      target: { kind: "entity", id: entity.parentId },
      ...(entity.relation ? { relation: entity.relation } : {}),
    };
  }
  if (entity.roomId) {
    const slotId = entity.slotId ?? variant?.slotId;
    if (!slotId) return null;
    return {
      target: { kind: "room_root", slotId, roomId: entity.roomId },
      ...(entity.relation ? { relation: entity.relation } : {}),
    };
  }
  return null;
}

/**
 * Build the inverse of a reversible Build edit from the snapshot it applies to.
 * Returns null for actions that have no safe inverse (adds/deletes/generation).
 */
export function buildHistoryEntry(
  snapshot: Snapshot,
  request: Record<string, unknown> & { type: string },
  now = Date.now(),
): HistoryEntry | null {
  const type = request.type;
  const redo = transportFree(request);
  switch (type) {
    case "update_room_offset": {
      const variant = variantOfRequest(snapshot, request);
      const roomId = typeof request.roomId === "string" ? request.roomId : null;
      const room = variant?.rooms.find((candidate) => candidate.id === roomId);
      if (!variant || !room || !roomId) return null;
      const before = room.manualLayoutOffset ?? { x: 0, y: 0 };
      return {
        label: "Move room",
        undo: {
          ...transportFree(request),
          offset: { x: before.x, y: before.y },
        },
        redo,
        at: now,
      };
    }
    case "toggle_room_flag": {
      const flag = request.flag;
      const value = request.value;
      if (typeof flag !== "string" || typeof value !== "boolean") return null;
      return {
        label: `Toggle ${flag}`,
        undo: { ...transportFree(request), value: !value },
        redo,
        at: now,
      };
    }
    case "set_door_state": {
      const variant = variantOfRequest(snapshot, request);
      const doorId = typeof request.doorId === "string" ? request.doorId : null;
      const door = variant?.doors.find((candidate) => candidate.id === doorId);
      if (!door || !doorId) return null;
      return {
        label: "Door state",
        undo: {
          ...transportFree(request),
          state: door.locked ? "locked" : door.state ?? "closed",
        },
        redo,
        at: now,
      };
    }
    case "rename": {
      const target = request.target as { kind?: string; id?: string } | undefined;
      if (!target?.id || !target.kind) return null;
      const variant = variantOfRequest(snapshot, request);
      const before = targetNameOf(snapshot, variant, { kind: target.kind, id: target.id });
      if (before === null) return null;
      return {
        label: `Rename ${target.kind}`,
        undo: { ...transportFree(request), name: before },
        redo,
        at: now,
      };
    }
    case "set_tier": {
      const entityId = typeof request.entityId === "string" ? request.entityId : null;
      const entity = entityId ? snapshot.state.entities[entityId] : undefined;
      if (!entity || !entityId) return null;
      return {
        label: `Tier ${entity.name}`,
        undo: { ...transportFree(request), tier: entity.tier },
        redo,
        at: now,
      };
    }
    case "set_anchor_contents": {
      const variant = variantOfRequest(snapshot, request);
      const anchorId = typeof request.anchorId === "string" ? request.anchorId : null;
      const anchor = variant?.anchors.find((candidate) => candidate.id === anchorId);
      if (!anchor || !anchorId) return null;
      return {
        label: "Anchor contents",
        undo: {
          ...transportFree(request),
          contents: [...(anchor.contents ?? [])],
        },
        redo,
        at: now,
      };
    }
    case "switch_variant": {
      const slotId = typeof request.slotId === "string" ? request.slotId : null;
      if (!slotId) return null;
      const before = snapshot.state.activeVariants[slotId];
      if (!before || before === request.variantId) return null;
      return {
        label: "Switch layout",
        undo: { ...transportFree(request), variantId: before },
        redo,
        at: now,
      };
    }
    case "move_entity": {
      const entityId = typeof request.entityId === "string" ? request.entityId : null;
      const entity = entityId ? snapshot.state.entities[entityId] : undefined;
      if (!entity || !entityId) return null;
      const before = entityBeforeTarget(snapshot, entity);
      if (!before) return null;
      return {
        label: `Move ${entity.name}`,
        undo: {
          ...transportFree(request),
          target: before.target,
          ...(before.relation ? { relation: before.relation } : {}),
        },
        redo,
        at: now,
      };
    }
    default:
      return null;
  }
}

export function pushHistory(
  stack: readonly HistoryEntry[],
  entry: HistoryEntry,
  limit = 50,
): HistoryEntry[] {
  return [...stack, entry].slice(-limit);
}

export function historyLabel(stack: readonly HistoryEntry[], prefix: "Undo" | "Redo"): string {
  const top = stack[stack.length - 1];
  return top ? `${prefix}: ${top.label}` : prefix;
}

export function roomForEntity(
  variant: VariantDef,
  snapshot: Snapshot,
  entity: EntityDef,
): RoomDef | undefined {
  const containment = entityRoomId(variant, snapshot.state, entity);
  return containment.roomId
    ? variant.rooms.find((candidate) => candidate.id === containment.roomId)
    : undefined;
}

// ---------------------------------------------------------------------------
// Saved map viewport (per chat)
// ---------------------------------------------------------------------------

export interface SavedMapViewCamera {
  x: number;
  y: number;
  zoom: number;
}

export interface SavedMapView {
  version: 1;
  view: "macro" | "interior";
  activeLocationId: string | null;
  activeZ: number;
  macroCamera: SavedMapViewCamera;
  interiorCamera: SavedMapViewCamera;
  interiorMode: "plan" | "iso";
  floorMode: "stacked" | "single";
  viewAngle: "se" | "sw";
  followPaused: boolean;
}

const SAVED_VIEW_MIN_ZOOM = 0.55;
const SAVED_VIEW_MAX_ZOOM = 5;

function savedCamera(
  value: unknown,
  fallback: SavedMapViewCamera,
): SavedMapViewCamera {
  const record = asRecord(value);
  if (!record) return fallback;
  const x = record.x;
  const y = record.y;
  const zoom = record.zoom;
  if (
    typeof x !== "number" ||
    !Number.isFinite(x) ||
    typeof y !== "number" ||
    !Number.isFinite(y) ||
    typeof zoom !== "number" ||
    !Number.isFinite(zoom)
  ) {
    return fallback;
  }
  return {
    x,
    y,
    zoom: Math.min(SAVED_VIEW_MAX_ZOOM, Math.max(SAVED_VIEW_MIN_ZOOM, zoom)),
  };
}

/**
 * Parse a viewport saved for one chat. Anything malformed or from another
 * schema version is ignored so a bad entry can never break the map.
 */
export function parseSavedMapView(raw: string | null | undefined): SavedMapView | null {
  if (typeof raw !== "string" || !raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  const record = asRecord(parsed);
  if (!record || record.version !== 1) return null;
  if (record.view !== "macro" && record.view !== "interior") return null;
  const activeLocationId =
    typeof record.activeLocationId === "string" && record.activeLocationId
      ? record.activeLocationId
      : null;
  const activeZ =
    typeof record.activeZ === "number" && Number.isFinite(record.activeZ)
      ? Math.round(record.activeZ)
      : 0;
  return {
    version: 1,
    view: record.view,
    activeLocationId,
    activeZ,
    macroCamera: savedCamera(record.macroCamera, { x: 0.5, y: 0.5, zoom: 1 }),
    interiorCamera: savedCamera(record.interiorCamera, { x: 0, y: 0, zoom: 1 }),
    interiorMode: record.interiorMode === "plan" ? "plan" : "iso",
    floorMode: record.floorMode === "single" ? "single" : "stacked",
    viewAngle: record.viewAngle === "sw" ? "sw" : "se",
    followPaused: record.followPaused === true,
  };
}
