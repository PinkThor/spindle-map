/**
 * Interior rework planning and enforcement.
 *
 * A rework keeps every existing room (id, name, role and floor) unless the
 * user's prompt explicitly asks to move a room to another floor. The model
 * proposes a preliminary report, then a revised variant; this module validates
 * the report and deterministically restores any room constraint the model
 * broke, so the reported floor lock is real rather than prompt-only.
 */
import { floorPillLabel } from "./isoLayout.ts";
import { isAmbiguousAdultRoom, isChildCodedAnchor } from "./roomSemantics.ts";
import {
  LIBRARY_LIMITS,
  type AnchorDef,
  type DoorDef,
  type FloorDef,
  type RelativeDirection,
  type RoomDef,
  type RoomLinkDef,
  type RoomSize,
  type RoomZone,
  type StairDef,
  type VariantDef,
  type WindowDef,
} from "./schema.ts";

export type InteriorReworkScopeKind = "building" | "floor";

export interface InteriorReworkScope {
  kind: InteriorReworkScopeKind;
  /** Floor z, required when kind is "floor". */
  floor?: number;
}

export type InteriorReworkCategory =
  | "connections"
  | "size"
  | "furniture"
  | "layout"
  | "logic"
  | "rooms";

export interface InteriorReworkChange {
  category: InteriorReworkCategory;
  title: string;
  detail: string;
  roomIds?: string[];
}

export interface InteriorReworkRoomNote {
  roomId: string;
  note: string;
}

export interface InteriorReworkFloorMove {
  roomId: string;
  toFloor: number;
  reason?: string;
}

/** The JSON object the planning call returns before it becomes a report. */
export interface InteriorReworkReportPayload {
  summary: string;
  changes: InteriorReworkChange[];
  roomNotes?: InteriorReworkRoomNote[];
  floorMoves?: InteriorReworkFloorMove[];
  warnings?: string[];
}

export interface InteriorReworkKeptRoom {
  id: string;
  name: string;
  role: RoomDef["role"];
  floor: number;
  size: RoomSize;
  note?: string;
}

export interface InteriorReworkReport {
  id: string;
  chatId: string;
  slotId: string;
  variantId: string;
  variantName: string;
  scope: {
    kind: InteriorReworkScopeKind;
    floor?: number;
    label: string;
  };
  scopeLabel: string;
  prompt: string;
  summary: string;
  keptRooms: InteriorReworkKeptRoom[];
  changes: InteriorReworkChange[];
  floorMoves: Array<{
    roomId: string;
    roomName: string;
    fromFloor: number;
    toFloor: number;
    reason?: string;
  }>;
  allowedFloorMoveRoomIds: string[];
  allowAddRooms: boolean;
  warnings: string[];
  createdAt: number;
}

export interface InteriorReworkConstraints {
  scope: InteriorReworkScope;
  prompt: string;
  inScopeRoomIds: string[];
  allowedFloorMoveRoomIds: string[];
  allowAnyFloorMove: boolean;
  allowAddRooms: boolean;
  allowNewFloors: boolean;
}

export interface InteriorReworkPolicy {
  allowedFloorMoveRoomIds: string[];
  allowAnyFloorMove: boolean;
  allowAddRooms: boolean;
  allowNewFloors: boolean;
}

const ROOM_SIZES = new Set<RoomSize>(["small", "medium", "large"]);
const ROOM_ZONES = new Set<RoomZone>([
  "public",
  "circulation",
  "service",
  "private",
  "outdoor",
]);
const DIRECTIONS = new Set<RelativeDirection>([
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
const HORIZONTAL_DIRECTION_SUFFIX = "_of";
const CHANGE_CATEGORIES = new Set<InteriorReworkCategory>([
  "connections",
  "size",
  "furniture",
  "layout",
  "logic",
  "rooms",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function copyRoom(room: RoomDef): RoomDef {
  return structuredClone(room);
}

function roomFloor(room: Pick<RoomDef, "floor">): number {
  return typeof room.floor === "number" && Number.isFinite(room.floor)
    ? Math.trunc(room.floor)
    : 0;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function normalizeReworkPrompt(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, 2000);
}

export function normalizeReworkScope(
  variant: VariantDef,
  raw: unknown,
): InteriorReworkScope {
  if (isRecord(raw) && raw.kind === "floor") {
    const floor = typeof raw.floor === "number" ? Math.trunc(raw.floor) : NaN;
    if (Number.isInteger(floor) && variant.floors.some((entry) => entry.z === floor)) {
      return { kind: "floor", floor };
    }
  }
  return { kind: "building" };
}

export function reworkFloorLabel(variant: VariantDef, z: number): string {
  const name = variant.floors.find((floor) => floor.z === z)?.name;
  return `${floorPillLabel(z)}${name ? ` · ${name}` : ""}`;
}

export function reworkScopeLabel(
  variant: VariantDef,
  scope: InteriorReworkScope,
): string {
  if (scope.kind === "floor" && typeof scope.floor === "number") {
    const rooms = variant.rooms.filter((room) => roomFloor(room) === scope.floor);
    return `${reworkFloorLabel(variant, scope.floor)} · ${rooms.length} room${
      rooms.length === 1 ? "" : "s"
    }`;
  }
  return `Whole building · ${variant.floors.length} floor${
    variant.floors.length === 1 ? "" : "s"
  } · ${variant.rooms.length} room${variant.rooms.length === 1 ? "" : "s"}`;
}

function promptMentionsRoom(prompt: string, room: RoomDef): boolean {
  if (!prompt) return false;
  const candidates = [room.name, room.id.replace(/[_-]+/g, " ")];
  return candidates.some((candidate) => {
    const text = candidate.trim();
    if (!text) return false;
    return new RegExp(`\\b${escapeRegExp(text)}\\b`, "i").test(prompt);
  });
}

/**
 * Which rooms the prompt explicitly authorises to change floor? Bare words
 * like "up" do not count: a floor word and a move/relocate verb must both be
 * present, and named rooms limit the permission to those rooms.
 */
export function reworkFloorMovePolicy(
  variant: VariantDef,
  scope: InteriorReworkScope,
  rawPrompt: unknown,
): { allowAll: boolean; roomIds: string[] } {
  const prompt = normalizeReworkPrompt(rawPrompt);
  if (!prompt) return { allowAll: false, roomIds: [] };
  const moveVerb =
    /\b(?:move|moves|moving|relocat\w*|shift\w*|transfer\w*|put|puts|putting|place|placing|bring|send|take|reassign)\b/i;
  const floorRef =
    /\b(?:floor|floors|storey|storeys|story|stories|level|levels|upstairs|downstairs|basement|cellar|attic|mezzanine|rooftop|ground)\b|\b(?:F\d+|B\d+)\b|\b(?:first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|1st|2nd|3rd|4th|5th|6th|7th|8th|9th|10th)\s+(?:floor|storey|story|level)\b/i;
  if (!moveVerb.test(prompt) || !floorRef.test(prompt)) {
    return { allowAll: false, roomIds: [] };
  }
  const inScope = variant.rooms.filter(
    (room) => scope.kind === "building" || roomFloor(room) === scope.floor,
  );
  const named = inScope.filter((room) => promptMentionsRoom(prompt, room));
  if (named.length > 0) {
    return { allowAll: false, roomIds: named.map((room) => room.id) };
  }
  const anyRoom =
    /\b(?:any|all|some)\s+rooms?\b/i.test(prompt) ||
    /\b(?:move|relocat\w*|shift\w*|transfer\w*)\s+(?:a|one|the)?\s*rooms?\b/i.test(
      prompt,
    ) ||
    /\brooms?\s+(?:may|can|should)\s+(?:be\s+)?(?:moved|move|relocat\w*|shift\w*)\b/i.test(
      prompt,
    );
  return { allowAll: anyRoom, roomIds: [] };
}

function promptAllowsAddedRooms(prompt: string): boolean {
  if (!prompt) return false;
  return /\b(?:add|adding|new|create|creating|build|building|include|including|extra|additional|another|annex|convert|split)\b[\s\S]{0,70}\b(?:room|rooms|bathroom|bedroom|study|office|closet|storage|workshop|nursery|kitchen|library|pantry|hall|suite|wing|space|annex|attic|basement)\b/i.test(
    prompt,
  );
}

function promptAllowsNewFloors(prompt: string): boolean {
  if (!prompt) return false;
  return /\b(?:add|adding|new|extra|another|additional|create|build)\b[\s\S]{0,30}\b(?:floor|floors|storey|storeys|story|stories|level|levels)\b|\b(?:basement|cellar|attic|mezzanine|rooftop)\b/i.test(
    prompt,
  );
}

export function parseReworkPolicy(
  variant: VariantDef,
  scope: InteriorReworkScope,
  rawPrompt: unknown,
): InteriorReworkPolicy {
  const prompt = normalizeReworkPrompt(rawPrompt);
  const moves = reworkFloorMovePolicy(variant, scope, prompt);
  return {
    allowedFloorMoveRoomIds: moves.roomIds,
    allowAnyFloorMove: moves.allowAll,
    allowAddRooms: promptAllowsAddedRooms(prompt),
    allowNewFloors: promptAllowsNewFloors(prompt) || moves.allowAll || moves.roomIds.length > 0,
  };
}

export function buildReworkConstraints(
  variant: VariantDef,
  rawScope: unknown,
  rawPrompt: unknown,
): InteriorReworkConstraints {
  const scope = normalizeReworkScope(variant, rawScope);
  const prompt = normalizeReworkPrompt(rawPrompt);
  const policy = parseReworkPolicy(variant, scope, prompt);
  const inScope =
    scope.kind === "building"
      ? variant.rooms
      : variant.rooms.filter((room) => roomFloor(room) === scope.floor);
  const inScopeIds = new Set(inScope.map((room) => room.id));
  return {
    scope,
    prompt,
    inScopeRoomIds: inScope.map((room) => room.id),
    allowedFloorMoveRoomIds: policy.allowAnyFloorMove
      ? []
      : policy.allowedFloorMoveRoomIds.filter((roomId) => inScopeIds.has(roomId)),
    allowAnyFloorMove: policy.allowAnyFloorMove,
    allowAddRooms: policy.allowAddRooms,
    allowNewFloors: policy.allowNewFloors,
  };
}

/** Validate the report payload and normalise the optional sections. */
export function validateReworkReportPayload(
  raw: unknown,
  variant: VariantDef,
): {
  ok: boolean;
  value?: InteriorReworkReportPayload;
  errors: string[];
} {
  const errors: string[] = [];
  if (!isRecord(raw)) return { ok: false, errors: ["response must be an object."] };
  const roomIds = new Set(variant.rooms.map((room) => room.id));
  const summary = typeof raw.summary === "string" ? raw.summary.trim() : "";
  if (!summary || summary.length > 1200) {
    errors.push("summary must be a non-empty string of at most 1200 characters.");
  }
  const changes: InteriorReworkChange[] = [];
  if (!Array.isArray(raw.changes) || raw.changes.length === 0 || raw.changes.length > 24) {
    errors.push("changes must be an array of 1..24 items.");
  } else {
    raw.changes.forEach((change, index) => {
      const path = `changes[${index}]`;
      if (!isRecord(change)) {
        errors.push(`${path} must be an object.`);
        return;
      }
      const category = change.category;
      if (!CHANGE_CATEGORIES.has(category as InteriorReworkCategory)) {
        errors.push(
          `${path}.category must be one of ${[...CHANGE_CATEGORIES].join(", ")}.`,
        );
      }
      const title = typeof change.title === "string" ? change.title.trim() : "";
      const detail = typeof change.detail === "string" ? change.detail.trim() : "";
      if (!title || title.length > 120) {
        errors.push(`${path}.title must be a non-empty string of at most 120 characters.`);
      }
      if (!detail || detail.length > 800) {
        errors.push(`${path}.detail must be a non-empty string of at most 800 characters.`);
      }
      let ids: string[] | undefined;
      if (change.roomIds !== undefined) {
        if (!Array.isArray(change.roomIds) || change.roomIds.length > 12) {
          errors.push(`${path}.roomIds must be an array of at most 12 room ids.`);
        } else {
          ids = [];
          change.roomIds.forEach((roomId, roomIndex) => {
            if (typeof roomId !== "string" || !roomIds.has(roomId)) {
              errors.push(`${path}.roomIds[${roomIndex}] references an unknown room.`);
            } else {
              ids!.push(roomId);
            }
          });
        }
      }
      if (
        CHANGE_CATEGORIES.has(category as InteriorReworkCategory) &&
        title &&
        title.length <= 120 &&
        detail &&
        detail.length <= 800
      ) {
        changes.push({
          category: category as InteriorReworkCategory,
          title,
          detail,
          ...(ids && ids.length > 0 ? { roomIds: ids } : {}),
        });
      }
    });
  }
  const roomNotes: InteriorReworkRoomNote[] = [];
  if (raw.roomNotes !== undefined) {
    if (!Array.isArray(raw.roomNotes) || raw.roomNotes.length > 64) {
      errors.push("roomNotes must be an array of at most 64 entries.");
    } else {
      raw.roomNotes.forEach((entry, index) => {
        const path = `roomNotes[${index}]`;
        if (!isRecord(entry)) {
          errors.push(`${path} must be an object.`);
          return;
        }
        if (typeof entry.roomId !== "string" || !roomIds.has(entry.roomId)) {
          errors.push(`${path}.roomId references an unknown room.`);
          return;
        }
        const note = typeof entry.note === "string" ? entry.note.trim() : "";
        if (!note || note.length > 500) {
          errors.push(`${path}.note must be a non-empty string of at most 500 characters.`);
          return;
        }
        roomNotes.push({ roomId: entry.roomId, note });
      });
    }
  }
  const floorMoves: InteriorReworkFloorMove[] = [];
  if (raw.floorMoves !== undefined) {
    if (!Array.isArray(raw.floorMoves) || raw.floorMoves.length > 16) {
      errors.push("floorMoves must be an array of at most 16 entries.");
    } else {
      raw.floorMoves.forEach((entry, index) => {
        const path = `floorMoves[${index}]`;
        if (!isRecord(entry)) {
          errors.push(`${path} must be an object.`);
          return;
        }
        if (typeof entry.roomId !== "string" || !roomIds.has(entry.roomId)) {
          errors.push(`${path}.roomId references an unknown room.`);
          return;
        }
        if (
          typeof entry.toFloor !== "number" ||
          !Number.isInteger(entry.toFloor) ||
          entry.toFloor < -9 ||
          entry.toFloor > 11
        ) {
          errors.push(`${path}.toFloor must be an integer between -9 and 11.`);
          return;
        }
        const reason =
          typeof entry.reason === "string" ? entry.reason.trim().slice(0, 300) : undefined;
        floorMoves.push({
          roomId: entry.roomId,
          toFloor: entry.toFloor,
          ...(reason ? { reason } : {}),
        });
      });
    }
  }
  const warnings: string[] = [];
  if (raw.warnings !== undefined) {
    if (!Array.isArray(raw.warnings) || raw.warnings.length > 10) {
      errors.push("warnings must be an array of at most 10 strings.");
    } else {
      raw.warnings.forEach((entry, index) => {
        if (typeof entry !== "string" || !entry.trim() || entry.length > 300) {
          errors.push(`warnings[${index}] must be a non-empty string of at most 300 characters.`);
          return;
        }
        warnings.push(entry.trim());
      });
    }
  }
  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: {
      summary,
      changes,
      ...(roomNotes.length > 0 ? { roomNotes } : {}),
      ...(floorMoves.length > 0 ? { floorMoves } : {}),
      ...(warnings.length > 0 ? { warnings } : {}),
    },
    errors: [],
  };
}

const FLOOR_LOCK_WARNING = "Floor lock: rooms stay on their current floors unless the prompt asks to move them.";

export function buildReworkReport(
  payload: InteriorReworkReportPayload,
  context: {
    id: string;
    chatId: string;
    slotId: string;
    variant: VariantDef;
    scope: InteriorReworkScope;
    prompt: string;
    createdAt: number;
  },
): InteriorReworkReport {
  const { variant } = context;
  const scope = normalizeReworkScope(variant, context.scope);
  const constraints = buildReworkConstraints(variant, scope, context.prompt);
  const roomById = new Map(variant.rooms.map((room) => [room.id, room]));
  const notes = new Map<string, string>();
  for (const note of payload.roomNotes ?? []) notes.set(note.roomId, note.note);
  const floorSet = new Set(variant.floors.map((floor) => floor.z));
  const warnings = [...(payload.warnings ?? [])];
  const floorMoves: InteriorReworkReport["floorMoves"] = [];
  for (const move of payload.floorMoves ?? []) {
    const room = roomById.get(move.roomId);
    if (!room) continue;
    if (roomFloor(room) === move.toFloor) continue;
    const allowed =
      constraints.allowAnyFloorMove ||
      constraints.allowedFloorMoveRoomIds.includes(room.id);
    if (!allowed) {
      warnings.push(
        `Ignored a floor move for ${room.name}; the prompt did not request moving that room.`,
      );
      continue;
    }
    if (!floorSet.has(move.toFloor) && !constraints.allowNewFloors) {
      warnings.push(
        `Ignored a floor move for ${room.name}; floor ${move.toFloor} does not exist.`,
      );
      continue;
    }
    floorMoves.push({
      roomId: room.id,
      roomName: room.name,
      fromFloor: roomFloor(room),
      toFloor: move.toFloor,
      ...(move.reason ? { reason: move.reason } : {}),
    });
  }
  if (!warnings.includes(FLOOR_LOCK_WARNING) && floorMoves.length === 0) {
    warnings.push(FLOOR_LOCK_WARNING);
  }
  const keptRooms: InteriorReworkKeptRoom[] = variant.rooms.map((room) => {
    const note = notes.get(room.id);
    return {
      id: room.id,
      name: room.name,
      role: room.role,
      floor: roomFloor(room),
      size: room.size,
      ...(note ? { note } : {}),
    };
  });
  return {
    id: context.id,
    chatId: context.chatId,
    slotId: context.slotId,
    variantId: variant.id,
    variantName: variant.name,
    scope: {
      kind: scope.kind,
      ...(scope.kind === "floor" && typeof scope.floor === "number"
        ? { floor: scope.floor }
        : {}),
      label: reworkScopeLabel(variant, scope),
    },
    scopeLabel: reworkScopeLabel(variant, scope),
    prompt: context.prompt,
    summary: payload.summary,
    keptRooms,
    changes: payload.changes.map((change) => ({
      ...change,
      ...(change.roomIds ? { roomIds: [...change.roomIds] } : {}),
    })),
    floorMoves,
    allowedFloorMoveRoomIds: [...constraints.allowedFloorMoveRoomIds],
    allowAddRooms: constraints.allowAddRooms,
    warnings,
    createdAt: context.createdAt,
  };
}

function safeId(prefix: string, used: Set<string>): string {
  let index = 1;
  let id = `${prefix}${index}`;
  while (used.has(id)) {
    index += 1;
    id = `${prefix}${index}`;
  }
  used.add(id);
  return id;
}

function validDirection(value: unknown): value is RelativeDirection {
  return typeof value === "string" && DIRECTIONS.has(value as RelativeDirection);
}

function sanitizeRoomLinks(
  rawLinks: unknown,
  roomId: string,
  roomById: Map<string, RoomDef>,
  floorByRoom: Map<string, number>,
): RoomLinkDef[] | undefined {
  if (!Array.isArray(rawLinks)) return undefined;
  const links: RoomLinkDef[] = [];
  const seen = new Set<string>();
  for (const raw of rawLinks) {
    if (!isRecord(raw)) continue;
    const to = raw.to;
    if (typeof to !== "string" || to === roomId || !roomById.has(to)) continue;
    if (!validDirection(raw.relation)) continue;
    if (seen.has(to)) continue;
    const sameFloor = floorByRoom.get(roomId) === floorByRoom.get(to);
    const vertical = !raw.relation.endsWith(HORIZONTAL_DIRECTION_SUFFIX);
    if (sameFloor === vertical) continue;
    seen.add(to);
    links.push({ to, relation: raw.relation });
  }
  return links.length > 0 ? links : undefined;
}

function sanitizeAnchors(
  rawAnchors: unknown,
  validRoomIds: Set<string>,
  usedIds: Set<string>,
): AnchorDef[] {
  if (!Array.isArray(rawAnchors)) return [];
  const anchors: AnchorDef[] = [];
  for (const raw of rawAnchors) {
    if (!isRecord(raw) || typeof raw.roomId !== "string" || !validRoomIds.has(raw.roomId)) {
      continue;
    }
    const label = typeof raw.label === "string" ? raw.label.trim() : "";
    const semanticTag = typeof raw.semanticTag === "string" ? raw.semanticTag.trim() : "";
    if (!label || !semanticTag) continue;
    let id =
      typeof raw.id === "string" && /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/.test(raw.id)
        ? raw.id
        : "";
    if (!id || usedIds.has(id)) {
      id = safeId(`rw_anchor_${raw.roomId.slice(0, 20)}_`, usedIds);
    } else {
      usedIds.add(id);
    }
    const anchor: AnchorDef = {
      id,
      roomId: raw.roomId,
      label: label.slice(0, 120),
      semanticTag: semanticTag.slice(0, 80),
    };
    if (typeof raw.furnitureKind === "string" && raw.furnitureKind.trim()) {
      anchor.furnitureKind = raw.furnitureKind.trim().slice(0, 60);
    }
    if (Array.isArray(raw.contents)) {
      const contents = raw.contents
        .filter((entry): entry is string => typeof entry === "string" && entry.length > 0)
        .map((entry) => entry.slice(0, 120));
      if (contents.length > 0) anchor.contents = contents;
    }
    if (
      raw.placement === "floor" ||
      raw.placement === "wall" ||
      raw.placement === "under_stair"
    ) {
      anchor.placement = raw.placement;
    }
    anchors.push(anchor);
  }
  return anchors;
}

function sanitizeWindows(
  rawWindows: unknown,
  validRoomIds: Set<string>,
  usedIds: Set<string>,
): WindowDef[] {
  if (!Array.isArray(rawWindows)) return [];
  const windows: WindowDef[] = [];
  for (const raw of rawWindows) {
    if (!isRecord(raw) || typeof raw.roomId !== "string" || !validRoomIds.has(raw.roomId)) {
      continue;
    }
    if (!["n", "s", "e", "w"].includes(String(raw.wall))) continue;
    let id =
      typeof raw.id === "string" && /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/.test(raw.id)
        ? raw.id
        : "";
    if (!id || usedIds.has(id)) {
      id = safeId(`rw_window_${raw.roomId.slice(0, 20)}_`, usedIds);
    } else {
      usedIds.add(id);
    }
    const window: WindowDef = {
      id,
      roomId: raw.roomId,
      wall: raw.wall as WindowDef["wall"],
    };
    if (typeof raw.offset === "number" && raw.offset >= 0 && raw.offset <= 1) {
      window.offset = raw.offset;
    }
    if (typeof raw.width === "number" && raw.width >= 0.05 && raw.width <= 1) {
      window.width = raw.width;
    }
    if (["wide", "small", "tall", "bay"].includes(String(raw.style))) {
      window.style = raw.style as WindowDef["style"];
    }
    if (typeof raw.frosted === "boolean") window.frosted = raw.frosted;
    if (typeof raw.curtain === "boolean") window.curtain = raw.curtain;
    windows.push(window);
  }
  return windows;
}

function sanitizeDoors(
  rawDoors: unknown,
  validRoomIds: Set<string>,
  usedIds: Set<string>,
): DoorDef[] {
  if (!Array.isArray(rawDoors)) return [];
  const doors: DoorDef[] = [];
  const seenPairs = new Set<string>();
  for (const raw of rawDoors) {
    if (!isRecord(raw)) continue;
    if (
      typeof raw.aRoomId !== "string" ||
      typeof raw.bRoomId !== "string" ||
      !validRoomIds.has(raw.aRoomId) ||
      !validRoomIds.has(raw.bRoomId) ||
      raw.aRoomId === raw.bRoomId
    ) {
      continue;
    }
    const pairKey = [raw.aRoomId, raw.bRoomId].sort().join("|");
    if (seenPairs.has(pairKey)) continue;
    seenPairs.add(pairKey);
    let id =
      typeof raw.id === "string" && /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/.test(raw.id)
        ? raw.id
        : "";
    if (!id || usedIds.has(id)) id = safeId("rw_door_", usedIds);
    else usedIds.add(id);
    const door: DoorDef = {
      id,
      aRoomId: raw.aRoomId,
      bRoomId: raw.bRoomId,
    };
    if (typeof raw.locked === "boolean") door.locked = raw.locked;
    if (["open", "closed", "locked", "archway"].includes(String(raw.state))) {
      door.state = raw.state as DoorDef["state"];
    }
    if (raw.hinge === "a" || raw.hinge === "b") door.hinge = raw.hinge;
    if (typeof raw.exterior === "boolean") door.exterior = raw.exterior;
    doors.push(door);
  }
  return doors;
}

function sanitizeStairs(
  rawStairs: unknown,
  validRoomIds: Set<string>,
  usedIds: Set<string>,
): StairDef[] {
  if (!Array.isArray(rawStairs)) return [];
  const stairs: StairDef[] = [];
  const seenPairs = new Set<string>();
  for (const raw of rawStairs) {
    if (!isRecord(raw)) continue;
    if (
      typeof raw.fromRoomId !== "string" ||
      typeof raw.toRoomId !== "string" ||
      !validRoomIds.has(raw.fromRoomId) ||
      !validRoomIds.has(raw.toRoomId) ||
      raw.fromRoomId === raw.toRoomId
    ) {
      continue;
    }
    const pairKey = [raw.fromRoomId, raw.toRoomId].sort().join("|");
    if (seenPairs.has(pairKey)) continue;
    seenPairs.add(pairKey);
    if (!["stairs", "ladder", "trapdoor", "elevator"].includes(String(raw.kind))) continue;
    let id =
      typeof raw.id === "string" && /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/.test(raw.id)
        ? raw.id
        : "";
    if (!id || usedIds.has(id)) id = safeId("rw_stair_", usedIds);
    else usedIds.add(id);
    const stair: StairDef = {
      id,
      fromRoomId: raw.fromRoomId,
      toRoomId: raw.toRoomId,
      kind: raw.kind as StairDef["kind"],
    };
    if (typeof raw.locked === "boolean") stair.locked = raw.locked;
    stairs.push(stair);
  }
  return stairs;
}

/**
 * Deterministically enforce the rework contract on a model-produced variant.
 * Existing room identities and floor assignments are restored unless the
 * prompt explicitly allowed that floor move; additions survive only when the
 * prompt asked for them; untouched rooms (other floors in a floor-scoped
 * rework) keep their original data.
 */
export function constrainReworkVariant(
  original: VariantDef,
  candidate: VariantDef,
  constraints: InteriorReworkConstraints,
): VariantDef {
  const scopeFloor =
    constraints.scope.kind === "floor" &&
    typeof constraints.scope.floor === "number"
      ? constraints.scope.floor
      : null;
  const originalById = new Map(original.rooms.map((room) => [room.id, room]));
  const candidateById = new Map(candidate.rooms.map((room) => [room.id, room]));
  const inScope = (room: RoomDef): boolean =>
    scopeFloor === null || roomFloor(room) === scopeFloor;
  const allowedMove = (roomId: string): boolean =>
    constraints.allowAnyFloorMove ||
    constraints.allowedFloorMoveRoomIds.includes(roomId);

  const floors: FloorDef[] = original.floors.map((floor) => ({ ...floor }));
  if (constraints.allowNewFloors) {
    const existing = new Map(floors.map((floor) => [floor.z, floor]));
    for (const floor of candidate.floors ?? []) {
      if (
        !Number.isInteger(floor.z) ||
        existing.has(floor.z) ||
        floors.length >= LIBRARY_LIMITS.floorsPerVariant
      ) {
        continue;
      }
      const name =
        typeof floor.name === "string" && floor.name.trim()
          ? floor.name.trim().slice(0, 80)
          : `Floor ${floor.z + 1}`;
      const next = { z: floor.z, name };
      floors.push(next);
      existing.set(next.z, next);
    }
    floors.sort((a, b) => a.z - b.z);
  }
  const floorSet = new Set(floors.map((floor) => floor.z));

  const rooms: RoomDef[] = [];
  const addedIds = new Set<string>();
  for (const originalRoom of original.rooms) {
    const candidateRoom = candidateById.get(originalRoom.id);
    const scoped = inScope(originalRoom);
    const moved = Boolean(
      scoped &&
        allowedMove(originalRoom.id) &&
        candidateRoom &&
        Number.isInteger(candidateRoom.floor) &&
        floorSet.has(candidateRoom.floor as number) &&
        candidateRoom.floor !== originalRoom.floor,
    );
    const next = copyRoom(originalRoom);
    if (candidateRoom) {
      if (scoped) {
        if (ROOM_SIZES.has(candidateRoom.size)) next.size = candidateRoom.size;
        if (candidateRoom.zone !== undefined && ROOM_ZONES.has(candidateRoom.zone)) {
          next.zone = candidateRoom.zone;
        }
        if (candidateRoom.sizeOverride) {
          next.sizeOverride = { ...candidateRoom.sizeOverride };
        } else {
          delete next.sizeOverride;
        }
        delete next.manualLayoutOffset;
      }
      if (moved) next.floor = candidateRoom.floor as number;
      if (scoped || moved) {
        const links =
          Array.isArray(candidateRoom.links) && candidateRoom.links.length > 0
            ? candidateRoom.links
            : originalRoom.links;
        next.links = Array.isArray(links) ? structuredClone(links) : undefined;
      }
    }
    rooms.push(next);
  }

  if (constraints.allowAddRooms) {
    for (const candidateRoom of candidate.rooms) {
      if (originalById.has(candidateRoom.id)) continue;
      const floor = roomFloor(candidateRoom);
      if (!floorSet.has(floor)) continue;
      if (scopeFloor !== null && floor !== scopeFloor) continue;
      if (rooms.length >= LIBRARY_LIMITS.roomsPerVariant) break;
      if (
        typeof candidateRoom.id !== "string" ||
        !/^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/.test(candidateRoom.id) ||
        !candidateRoom.name ||
        !candidateRoom.role ||
        !ROOM_SIZES.has(candidateRoom.size)
      ) {
        continue;
      }
      const added = copyRoom(candidateRoom);
      added.floor = floor;
      if (added.zone !== undefined && !ROOM_ZONES.has(added.zone)) delete added.zone;
      delete added.manualLayoutOffset;
      rooms.push(added);
      addedIds.add(added.id);
    }
  }

  const roomById = new Map(rooms.map((room) => [room.id, room]));
  const floorByRoom = new Map(rooms.map((room) => [room.id, roomFloor(room)]));
  const validIds = new Set(roomById.keys());
  const inScopeNow = (roomId: string): boolean => {
    const originalRoom = originalById.get(roomId);
    return originalRoom
      ? inScope(originalRoom)
      : scopeFloor === null || floorByRoom.get(roomId) === scopeFloor;
  };
  const movedFromOriginal = (roomId: string): boolean => {
    const originalRoom = originalById.get(roomId);
    return Boolean(originalRoom && roomFloor(originalRoom) !== floorByRoom.get(roomId));
  };

  for (const room of rooms) {
    const candidateRoom = candidateById.get(room.id);
    const editable = inScopeNow(room.id) || movedFromOriginal(room.id) || addedIds.has(room.id);
    if (!editable) {
      const originalRoom = originalById.get(room.id);
      if (originalRoom) {
        const links = sanitizeRoomLinks(
          originalRoom.links,
          room.id,
          roomById,
          floorByRoom,
        );
        if (links) room.links = links;
        else delete room.links;
      }
      continue;
    }
    const originalRoom = originalById.get(room.id);
    const rawLinks =
      candidateRoom && Array.isArray(candidateRoom.links) && candidateRoom.links.length > 0
        ? candidateRoom.links
        : originalRoom?.links ?? room.links;
    const links = sanitizeRoomLinks(rawLinks, room.id, roomById, floorByRoom);
    if (links) room.links = links;
    else delete room.links;
  }

  // Anchors: untouched rooms keep exactly what the user had; scoped/additions
  // use the candidate when it supplied furniture, otherwise keep the original.
  const usedAnchorIds = new Set<string>();
  const preservedAnchors: AnchorDef[] = [];
  const originalAnchorsByRoom = new Map<string, AnchorDef[]>();
  for (const anchor of original.anchors) {
    const list = originalAnchorsByRoom.get(anchor.roomId) ?? [];
    list.push(anchor);
    originalAnchorsByRoom.set(anchor.roomId, list);
  }
  const candidateAnchorsByRoom = new Map<string, unknown[]>();
  for (const anchor of Array.isArray(candidate.anchors) ? candidate.anchors : []) {
    if (!isRecord(anchor) || typeof anchor.roomId !== "string") continue;
    const list = candidateAnchorsByRoom.get(anchor.roomId) ?? [];
    list.push(anchor);
    candidateAnchorsByRoom.set(anchor.roomId, list);
  }
  for (const room of rooms) {
    const originalRoom = originalById.get(room.id);
    const editable = inScopeNow(room.id) || addedIds.has(room.id);
    let source: unknown[];
    if (!editable && originalRoom) {
      source = originalAnchorsByRoom.get(room.id) ?? [];
    } else {
      const candidateList = (candidateAnchorsByRoom.get(room.id) ?? []).filter(
        (anchor) => {
          if (!isRecord(anchor) || !isAmbiguousAdultRoom(room, constraints.prompt)) {
            return true;
          }
          return !isChildCodedAnchor({
            label: typeof anchor.label === "string" ? anchor.label : "",
            semanticTag: typeof anchor.semanticTag === "string" ? anchor.semanticTag : "",
            ...(typeof anchor.furnitureKind === "string"
              ? { furnitureKind: anchor.furnitureKind }
              : {}),
          });
        },
      );
      source =
        candidateList.length > 0
          ? candidateList
          : originalAnchorsByRoom.get(room.id) ?? [];
    }
    const roomAnchors = sanitizeAnchors(source, validIds, usedAnchorIds);
    preservedAnchors.push(...roomAnchors.slice(0, LIBRARY_LIMITS.anchorsPerRoom));
  }

  const usedDoorIds = new Set<string>();
  const scopeDoors = candidate.doors.filter(
    (door) =>
      validIds.has(door.aRoomId) &&
      validIds.has(door.bRoomId) &&
      (inScopeNow(door.aRoomId) ||
        inScopeNow(door.bRoomId) ||
        addedIds.has(door.aRoomId) ||
        addedIds.has(door.bRoomId)),
  );
  const outsideDoors = original.doors.filter(
    (door) =>
      !(inScopeNow(door.aRoomId) || inScopeNow(door.bRoomId)) &&
      !movedFromOriginal(door.aRoomId) &&
      !movedFromOriginal(door.bRoomId) &&
      validIds.has(door.aRoomId) &&
      validIds.has(door.bRoomId),
  );
  const scopeOriginalDoors = original.doors.filter(
    (door) =>
      validIds.has(door.aRoomId) &&
      validIds.has(door.bRoomId) &&
      (inScopeNow(door.aRoomId) ||
        inScopeNow(door.bRoomId) ||
        movedFromOriginal(door.aRoomId) ||
        movedFromOriginal(door.bRoomId)),
  );
  const doorSource =
    scopeFloor === null
      ? candidate.doors
      : scopeDoors.length > 0
        ? [...outsideDoors, ...scopeDoors]
        : [...outsideDoors, ...scopeOriginalDoors];
  const doors = sanitizeDoors(doorSource, validIds, usedDoorIds);

  const usedStairIds = new Set<string>();
  const scopeStairs = candidate.stairs.filter(
    (stair) =>
      validIds.has(stair.fromRoomId) &&
      validIds.has(stair.toRoomId) &&
      (inScopeNow(stair.fromRoomId) ||
        inScopeNow(stair.toRoomId) ||
        addedIds.has(stair.fromRoomId) ||
        addedIds.has(stair.toRoomId)),
  );
  const outsideStairs = original.stairs.filter(
    (stair) =>
      !(inScopeNow(stair.fromRoomId) || inScopeNow(stair.toRoomId)) &&
      !movedFromOriginal(stair.fromRoomId) &&
      !movedFromOriginal(stair.toRoomId) &&
      validIds.has(stair.fromRoomId) &&
      validIds.has(stair.toRoomId),
  );
  const scopeOriginalStairs = original.stairs.filter(
    (stair) =>
      validIds.has(stair.fromRoomId) &&
      validIds.has(stair.toRoomId) &&
      (inScopeNow(stair.fromRoomId) ||
        inScopeNow(stair.toRoomId) ||
        movedFromOriginal(stair.fromRoomId) ||
        movedFromOriginal(stair.toRoomId)),
  );
  const stairSource =
    scopeFloor === null
      ? candidate.stairs.length > 0
        ? candidate.stairs
        : original.stairs
      : scopeStairs.length > 0
        ? [...outsideStairs, ...scopeStairs]
        : [...outsideStairs, ...scopeOriginalStairs];
  const stairs = sanitizeStairs(stairSource, validIds, usedStairIds).filter(
    (stair) => floorByRoom.get(stair.fromRoomId) !== floorByRoom.get(stair.toRoomId),
  );

  const usedWindowIds = new Set<string>();
  const candidateWindows = sanitizeWindows(candidate.windows ?? [], validIds, new Set());
  const originalWindows = sanitizeWindows(original.windows ?? [], validIds, new Set());
  const candidateByRoom = new Map<string, WindowDef[]>();
  for (const window of candidateWindows) {
    const list = candidateByRoom.get(window.roomId) ?? [];
    list.push(window);
    candidateByRoom.set(window.roomId, list);
  }
  const originalByRoom = new Map<string, WindowDef[]>();
  for (const window of originalWindows) {
    const list = originalByRoom.get(window.roomId) ?? [];
    list.push(window);
    originalByRoom.set(window.roomId, list);
  }
  const windows: WindowDef[] = [];
  for (const room of rooms) {
    const editable = inScopeNow(room.id) || addedIds.has(room.id);
    if (!editable) {
      windows.push(...(originalByRoom.get(room.id) ?? []));
      continue;
    }
    const nextWindows = candidateByRoom.get(room.id);
    windows.push(
      ...(nextWindows && nextWindows.length > 0
        ? nextWindows
        : originalByRoom.get(room.id) ?? []),
    );
  }
  const uniqueWindows = windows.map((window) => {
    let id = window.id;
    if (!id || usedWindowIds.has(id)) {
      id = safeId(`rw_window_${window.roomId.slice(0, 20)}_`, usedWindowIds);
    } else {
      usedWindowIds.add(id);
    }
    return { ...window, id };
  });

  const nextVariant: VariantDef = {
    ...original,
    id: original.id,
    slotId: original.slotId,
    name: original.name,
    description:
      typeof candidate.description === "string"
        ? candidate.description.slice(0, 500)
        : original.description,
    floors,
    rooms,
    anchors: preservedAnchors,
    doors,
    stairs,
    ...(uniqueWindows.length > 0 ? { windows: uniqueWindows } : {}),
  };
  if (uniqueWindows.length === 0) delete nextVariant.windows;
  return nextVariant;
}
