import { floorPillLabel } from "./isoLayout.ts";
import type {
  AnchorDef,
  ChatRuntimeState,
  DoorDef,
  EntityDef,
  RoomDef,
  StairDef,
  VariantDef,
  WorldDef,
  WorldLocationDef,
} from "./schema.ts";
import { roomKey } from "./schema.ts";
import { findSameFloorMovePath, formatMovePathLine } from "./movePath.ts";

export type PromptScope =
  | "pov_strict"
  | "pov_with_neighbors"
  | "scene_omniscient"
  | "pov_scoped"
  | "omniscient_dm";

type CanonicalPromptScope = "pov_strict" | "pov_with_neighbors" | "scene_omniscient";

export const DEFAULT_PROMPT_SCOPE = "pov_with_neighbors" as const;

export interface PromptFormatInput {
  state: ChatRuntimeState;
  variants: Record<string, VariantDef>;
  world: WorldDef;
  /** Resolved POV entity (character or persona) for POV scopes. */
  speakerEntityId?: string;
  scope?: PromptScope;
  maxChars?: number;
  /** Optional default-off setting; false leaves the prompt byte-for-byte unchanged. */
  injectMovePaths?: boolean;
  /** Current chat tip/turn index; used for trace freshness. */
  currentTurnIndex?: number;
}

export interface PromptContextSubject {
  characterId?: string | null;
  personaId?: string | null;
}

export const PROMPT_CHAR_LIMIT = 1400;

/** Legacy setting values resolve to their modern scope. */
function canonicalScope(scope: PromptScope | undefined): CanonicalPromptScope {
  switch (scope) {
    case "pov_strict":
      return "pov_strict";
    case "scene_omniscient":
    case "omniscient_dm":
      return "scene_omniscient";
    case "pov_with_neighbors":
    case "pov_scoped":
    case undefined:
      return "pov_with_neighbors";
    default:
      return DEFAULT_PROMPT_SCOPE;
  }
}

function promptCharLimit(input: PromptFormatInput): number {
  const requested = input.maxChars ?? PROMPT_CHAR_LIMIT;
  const bounded = Number.isFinite(requested) ? requested : PROMPT_CHAR_LIMIT;
  return Math.max(0, Math.min(Math.floor(bounded), PROMPT_CHAR_LIMIT));
}

export function findPromptSubject(
  state: ChatRuntimeState,
  subject: PromptContextSubject,
): string | null {
  const entities = Object.values(state.entities);
  if (subject.personaId) {
    const persona = entities.find(
      (entity) => entity.kind === "persona" && entity.personaId === subject.personaId,
    );
    if (persona) return persona.id;
  }
  if (subject.characterId) {
    const character = entities.find(
      (entity) => entity.kind === "character" && entity.characterId === subject.characterId,
    );
    if (character) return character.id;
  }
  return null;
}

function roomName(variant: VariantDef, roomId?: string): string {
  return variant.rooms.find((room) => room.id === roomId)?.name ?? "Unknown room";
}

function anchorById(variant: VariantDef, anchorId: string): AnchorDef | undefined {
  return variant.anchors.find((anchor) => anchor.id === anchorId);
}

function relationLabel(entity: EntityDef): string {
  return entity.relation ?? "beside";
}

function describeContainment(
  state: ChatRuntimeState,
  variant: VariantDef,
  entity: EntityDef,
): string {
  if (!entity.parentId) return `${entity.name} [room]`;
  const parentAnchor = anchorById(variant, entity.parentId);
  if (parentAnchor) return `${entity.name} [${relationLabel(entity)} ${parentAnchor.label}]`;
  const parentEntity = state.entities[entity.parentId];
  if (parentEntity) return `${entity.name} [${relationLabel(entity)} ${parentEntity.name}]`;
  return `${entity.name} [room]`;
}

function isOpenDoor(door: DoorDef): boolean {
  return !door.locked && (door.state ?? "open") === "open";
}

function isLockedDoor(door: DoorDef): boolean {
  return Boolean(door.locked);
}

function openStair(stair: StairDef): boolean {
  return !stair.locked;
}

function unarchivedInRoom(
  state: ChatRuntimeState,
  slotId: string,
  roomId: string,
): EntityDef[] {
  return Object.values(state.entities).filter(
    (entity) =>
      entity.slotId === slotId &&
      entity.roomId === roomId &&
      !entity.archived,
  );
}

function supportingInRoom(
  state: ChatRuntimeState,
  slotId: string,
  roomId: string,
): EntityDef[] {
  return unarchivedInRoom(state, slotId, roomId).filter(
    (entity) => entity.tier === "supporting_npc",
  );
}

function mainInRoom(
  state: ChatRuntimeState,
  slotId: string,
  roomId: string,
): EntityDef[] {
  return unarchivedInRoom(state, slotId, roomId).filter(
    (entity) => entity.tier === "main_ensemble",
  );
}

function doorTarget(door: DoorDef, roomId: string): string {
  return door.aRoomId === roomId ? door.bRoomId : door.aRoomId;
}

function stairTarget(stair: StairDef, roomId: string): string {
  return stair.fromRoomId === roomId ? stair.toRoomId : stair.fromRoomId;
}

interface ExitInfo {
  name: string;
  open: boolean;
  locked: boolean;
  count: number;
}

function collectExits(
  state: ChatRuntimeState,
  variant: VariantDef,
  room: RoomDef,
): ExitInfo[] {
  const exits: ExitInfo[] = [];
  const seenRooms = new Set<string>();
  const addRoom = (targetId: string, open: boolean, locked: boolean) => {
    if (!targetId || targetId === room.id) return;
    const target = variant.rooms.find((candidate) => candidate.id === targetId);
    if (!target) return;
    const key = `${targetId}:${open}:${locked}`;
    if (seenRooms.has(key)) return;
    seenRooms.add(key);
    exits.push({
      name: open ? `${target.name}${locked ? " (open?)" : ""}` : "barrier",
      open,
      locked,
      count: open
        ? unarchivedInRoom(state, variant.slotId, targetId).length
        : 0,
    });
  };
  for (const door of variant.doors) {
    if (door.aRoomId !== room.id && door.bRoomId !== room.id) continue;
    const targetId = doorTarget(door, room.id);
    if (isOpenDoor(door)) {
      const target = variant.rooms.find((candidate) => candidate.id === targetId);
      if (target) {
        const key = `${targetId}:open`;
        if (!seenRooms.has(key)) {
          seenRooms.add(key);
          exits.push({
            name: target.name,
            open: true,
            locked: false,
            count: unarchivedInRoom(state, variant.slotId, targetId).length,
          });
        }
      }
    } else if (isLockedDoor(door)) {
      exits.push({ name: "locked barrier", open: false, locked: true, count: 0 });
    } else {
      exits.push({ name: "closed door", open: false, locked: false, count: 0 });
    }
  }
  for (const stair of variant.stairs) {
    if (stair.fromRoomId !== room.id && stair.toRoomId !== room.id) continue;
    const targetId = stairTarget(stair, room.id);
    const target = variant.rooms.find((candidate) => candidate.id === targetId);
    if (!target) continue;
    const open = openStair(stair);
    exits.push({
      name: open ? target.name : "locked stair barrier",
      open,
      locked: !open,
      count: open ? unarchivedInRoom(state, variant.slotId, targetId).length : 0,
    });
  }
  return exits;
}

function formatExits(exits: ExitInfo[]): { short: string; detailed: string } {
  if (exits.length === 0) return { short: "Exits: none", detailed: "Exits: none" };
  const openNames = exits.filter((exit) => exit.open).map((exit) => exit.name);
  const locked = exits.filter((exit) => exit.locked).length;
  const closed = exits.filter((exit) => !exit.open && !exit.locked).length;
  const parts: string[] = [];
  if (openNames.length > 0) parts.push(openNames.join(", "));
  if (locked > 0) parts.push(`${locked} locked barrier${locked === 1 ? "" : "s"}`);
  if (closed > 0) parts.push(`${closed} closed door${closed === 1 ? "" : "s"}`);
  const short = `Exits: ${parts.join("; ")}`;
  const detailed = `Exits: ${parts
    .map((part, index) => {
      if (index === 0 && openNames.length > 0) return part;
      return part;
    })
    .join("; ")}`;
  return { short, detailed };
}

/**
 * Rooms a POV character can reach without crossing a locked door/stair. Closed
 * (but unlocked) doors still count as rooms the card can enter; locked rooms
 * stay undisclosed. Returns display names, excluding the current room.
 */
function availableRoomNames(variant: VariantDef, currentRoomId: string): string[] {
  const roomById = new Map(variant.rooms.map((room) => [room.id, room]));
  const seen = new Set<string>([currentRoomId]);
  const queue = [currentRoomId];
  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const door of variant.doors ?? []) {
      if (door.aRoomId !== current && door.bRoomId !== current) continue;
      if (isLockedDoor(door)) continue;
      const target = door.aRoomId === current ? door.bRoomId : door.aRoomId;
      if (!target || seen.has(target) || !roomById.has(target)) continue;
      seen.add(target);
      queue.push(target);
    }
    for (const stair of variant.stairs ?? []) {
      if (stair.fromRoomId !== current && stair.toRoomId !== current) continue;
      if (stair.locked) continue;
      const target = stair.fromRoomId === current ? stair.toRoomId : stair.fromRoomId;
      if (!target || seen.has(target) || !roomById.has(target)) continue;
      seen.add(target);
      queue.push(target);
    }
  }
  return [...seen]
    .filter((id) => id !== currentRoomId)
    .map((id) => roomById.get(id)!)
    .sort((a, b) => (a.floor ?? 0) - (b.floor ?? 0) || a.name.localeCompare(b.name))
    .map((room) => room.name);
}

function formatPresent(
  state: ChatRuntimeState,
  variant: VariantDef,
  roomId: string,
): string {
  const present = mainInRoom(state, variant.slotId, roomId).sort((a, b) => {
    const depth = (entity: EntityDef): number => {
      let count = 0;
      let current: EntityDef | undefined = entity;
      const seen = new Set<string>();
      while (current?.parentId && !seen.has(current.parentId)) {
        seen.add(current.parentId);
        const parent: EntityDef | undefined = state.entities[current.parentId];
        if (!parent) break;
        count += 1;
        current = parent;
      }
      return count;
    };
    return depth(a) - depth(b) || a.name.localeCompare(b.name);
  });
  if (present.length === 0) return "Present: none";
  return `Present: ${present
    .map((entity) => describeContainment(state, variant, entity))
    .join("; ")}`;
}

function roomFlagText(
  state: ChatRuntimeState,
  slotId: string,
  roomId: string,
): string {
  const flags = state.roomFlags[roomKey(slotId, roomId)];
  return flags && (flags.locked || flags.dark || flags.broken)
    ? [flags.locked ? "locked" : "", flags.dark ? "dark" : "", flags.broken ? "broken" : ""]
        .filter(Boolean)
        .join(", ")
    : "none";
}

function uniqueStrings(values: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    if (!value || seen.has(value)) continue;
    seen.add(value);
    result.push(value);
  }
  return result;
}

const NEIGHBOR_CAP = 3;

function streetName(world: WorldDef, location: WorldLocationDef): string | null {
  if (!location.roadId) return null;
  return world.roads.find((road) => road.id === location.roadId)?.name ?? null;
}

function buildingFloorCount(variant: VariantDef): number {
  if (variant.floors.length > 0) return variant.floors.length;
  if (variant.rooms.length === 0) return 0;
  const highest = variant.rooms.reduce(
    (max, room) => Math.max(max, room.floor ?? 0),
    0,
  );
  return highest + 1;
}

function verticalLinks(variant: VariantDef, roomId: string): string[] {
  const inRoom = variant.stairs.filter(
    (stair) => stair.fromRoomId === roomId || stair.toRoomId === roomId,
  );
  const stairs = inRoom.length > 0 ? inRoom : variant.stairs;
  return stairs.map((stair) => {
    const from = roomName(variant, stair.fromRoomId);
    const to = roomName(variant, stair.toRoomId);
    return `${stair.kind} (${from} <-> ${to}${stair.locked ? ", locked" : ""})`;
  });
}

/**
 * One-hop macro neighbors, chosen from the first source that yields a stop:
 * transit co-stops, locations on the same frontage road, then nearest places.
 */
function macroNeighbors(world: WorldDef, location: WorldLocationDef): string[] {
  const byId = new Map(world.locations.map((candidate) => [candidate.id, candidate]));
  const coStops = world.transitLines
    .filter((line) => line.stopIds.includes(location.id))
    .flatMap((line) => line.stopIds)
    .filter((id) => id !== location.id)
    .map((id) => byId.get(id)?.name)
    .filter((name): name is string => Boolean(name));
  const fromTransit = uniqueStrings(coStops).slice(0, NEIGHBOR_CAP);
  if (fromTransit.length > 0) return fromTransit;

  if (location.roadId) {
    const fromRoad = uniqueStrings(
      world.locations
        .filter(
          (candidate) =>
            candidate.id !== location.id && candidate.roadId === location.roadId,
        )
        .map((candidate) => candidate.name),
    ).slice(0, NEIGHBOR_CAP);
    if (fromRoad.length > 0) return fromRoad;
  }

  return world.locations
    .filter((candidate) => candidate.id !== location.id)
    .map((candidate) => ({
      name: candidate.name,
      id: candidate.id,
      distance:
        (candidate.x - location.x) ** 2 + (candidate.y - location.y) ** 2,
    }))
    .sort(
      (a, b) =>
        a.distance - b.distance ||
        a.name.localeCompare(b.name) ||
        a.id.localeCompare(b.id),
    )
    .slice(0, NEIGHBOR_CAP)
    .map((candidate) => candidate.name);
}

function transitLineNames(world: WorldDef, location: WorldLocationDef): string[] {
  return uniqueStrings(
    world.transitLines
      .filter((line) => line.stopIds.includes(location.id))
      .map((line) => line.name),
  );
}

function mappedPlaceNames(world: WorldDef, currentLocationId: string): string[] {
  return uniqueStrings(
    world.locations
      .filter((location) => location.id !== currentLocationId)
      .map((location) => location.name),
  ).sort((a, b) => a.localeCompare(b));
}

function anchorsInRoom(variant: VariantDef, roomId: string): AnchorDef[] {
  return variant.anchors.filter((anchor) => anchor.roomId === roomId);
}

function formatAnchorLabels(variant: VariantDef, roomId: string): string | null {
  const labels = anchorsInRoom(variant, roomId).map((anchor) => anchor.label);
  return labels.length > 0 ? `Anchors: ${labels.join(", ")}` : null;
}

function formatAnchorsWithOccupants(
  state: ChatRuntimeState,
  variant: VariantDef,
  roomId: string,
): string | null {
  const anchors = anchorsInRoom(variant, roomId);
  if (anchors.length === 0) return null;
  const anchorIds = new Set(anchors.map((anchor) => anchor.id));
  const occupants = new Map<string, EntityDef[]>();
  for (const anchor of anchors) occupants.set(anchor.id, []);
  for (const entity of Object.values(state.entities)) {
    if (entity.archived || !entity.parentId || !anchorIds.has(entity.parentId)) continue;
    if (entity.slotId !== variant.slotId) continue;
    if (entity.roomId !== undefined && entity.roomId !== roomId) continue;
    occupants.get(entity.parentId)!.push(entity);
  }
  return `Anchors: ${anchors
    .map((anchor) => {
      const names = (occupants.get(anchor.id) ?? [])
        .sort(
          (a, b) =>
            (a.elevationOrder ?? 0) - (b.elevationOrder ?? 0) ||
            a.name.localeCompare(b.name) ||
            a.id.localeCompare(b.id),
        )
        .map((entity) => entity.name);
      return names.length > 0 ? `${anchor.label} (${names.join(", ")})` : anchor.label;
    })
    .join(", ")}`;
}

interface PromptLine {
  text: string;
  /** Lower-priority lines are dropped first while the prompt exceeds the cap. */
  priority: number;
  /** Essential lines are never dropped; string truncation is the last resort. */
  essential?: boolean;
  /** Shorter text tried before the whole line is dropped. */
  fallback?: string;
}

function fitPromptLines(lines: PromptLine[], maxChars: number): string {
  const active = lines.map((line) => ({ ...line }));
  const length = () =>
    active.reduce((sum, line) => sum + line.text.length, 0) +
    Math.max(0, active.length - 1);
  while (length() > maxChars) {
    let dropIndex = -1;
    let dropPriority = Infinity;
    for (let index = 0; index < active.length; index += 1) {
      const line = active[index];
      if (line.essential) continue;
      // Equal priorities drop from the end so the tail disappears first.
      if (line.priority <= dropPriority) {
        dropPriority = line.priority;
        dropIndex = index;
      }
    }
    if (dropIndex === -1) break;
    const line = active[dropIndex];
    if (line.fallback !== undefined) {
      active[dropIndex] = { text: line.fallback, priority: line.priority };
    } else {
      active.splice(dropIndex, 1);
    }
  }
  const text = active.map((line) => line.text).join("\n");
  return text.length <= maxChars ? text : text.slice(0, maxChars);
}

function buildUnmappedPov(
  input: PromptFormatInput,
  scope: CanonicalPromptScope,
  speaker: EntityDef,
  location: WorldLocationDef | undefined,
): string {
  const lines: PromptLine[] = [
    { text: "[Spatial Map]", priority: 0, essential: true },
    { text: `POV: ${speaker.name}`, priority: 0, essential: true },
    {
      text: `Location: ${location?.name ?? "Unknown"} (interior not mapped)`,
      priority: 0,
      essential: true,
    },
  ];
  if (scope === "pov_with_neighbors" && location) {
    const street = streetName(input.world, location);
    if (street) lines.push({ text: `Street: ${street}`, priority: 75 });
    const neighbors = macroNeighbors(input.world, location);
    if (neighbors.length > 0) {
      lines.push({ text: `Neighbors: ${neighbors.join(", ")}`, priority: 65 });
    }
    const transit = transitLineNames(input.world, location);
    if (transit.length > 0) {
      lines.push({ text: `Transit: ${transit.join(", ")}`, priority: 60 });
    }
    const places = mappedPlaceNames(input.world, location.id);
    if (places.length > 0) {
      lines.push({ text: `Mapped places: ${places.join(", ")}`, priority: 50 });
    }
  }
  return fitPromptLines(lines, promptCharLimit(input));
}

function justTraversedLine(
  input: PromptFormatInput,
  variant: VariantDef,
  room: RoomDef,
  speaker: EntityDef,
): string | null {
  if (input.injectMovePaths !== true) return null;
  const trace = speaker.lastMoveTrace;
  if (
    !trace ||
    !trace.fromRoomId ||
    !trace.fromVariantId ||
    !trace.toVariantId
  ) {
    return null;
  }
  if (trace.fromVariantId !== variant.id || trace.toVariantId !== variant.id) {
    return null;
  }
  if (trace.toRoomId !== room.id || trace.fromRoomId === room.id) return null;
  const fresh =
    trace.source === "manual" ||
    (typeof trace.turnIndex === "number" &&
      typeof input.currentTurnIndex === "number" &&
      input.currentTurnIndex - trace.turnIndex <= 1);
  if (!fresh) return null;
  const route = findSameFloorMovePath(
    variant,
    input.state,
    trace.fromRoomId,
    room.id,
    variant.slotId,
  );
  if (!route) return null;
  return formatMovePathLine(route, input.state, variant.slotId);
}

function buildPovScoped(
  input: PromptFormatInput,
  scope: CanonicalPromptScope,
): string | null {
  const state = input.state;
  const speakerId = input.speakerEntityId;
  if (!speakerId) return null;
  const speaker = state.entities[speakerId];
  if (!speaker || speaker.archived) return null;
  const variant = speaker.slotId ? input.variants[speaker.slotId] : undefined;
  if (!variant || !speaker.roomId) {
    const location = input.world.locations.find(
      (candidate) => candidate.id === speaker.locationId,
    );
    return buildUnmappedPov(input, scope, speaker, location);
  }
  const room = variant.rooms.find((candidate) => candidate.id === speaker.roomId);
  if (!room) return null;
  const location =
    input.world.locations.find((candidate) => candidate.slotId === variant.slotId) ??
    input.world.locations.find((candidate) => candidate.id === speaker.locationId);
  const includeNeighbors = scope === "pov_with_neighbors";
  const floor = room.floor ?? 0;
  const exits = collectExits(state, variant, room);
  const { short: exitShort } = formatExits(exits);
  const present = formatPresent(state, variant, room.id);
  const traversed = justTraversedLine(input, variant, room, speaker);
  const anchorLabels = formatAnchorLabels(variant, room.id);
  const anchorWithOccupants = includeNeighbors
    ? formatAnchorsWithOccupants(state, variant, room.id)
    : anchorLabels;
  const lines: PromptLine[] = [
    { text: "[Spatial Map]", priority: 0, essential: true },
    { text: `POV: ${speaker.name}`, priority: 0, essential: true },
    {
      text: `Location: ${location?.name ?? "Unknown"} / ${variant.name} / ${room.name} (${floorPillLabel(floor)})`,
      priority: 0,
      essential: true,
    },
    {
      text: `Room flags: ${roomFlagText(state, variant.slotId, room.id)}`,
      priority: 0,
      essential: true,
    },
    { text: exitShort, priority: 100 },
    { text: present, priority: 0, essential: true },
    ...(traversed ? [{ text: traversed, priority: 85 }] : []),
  ];
  if (anchorWithOccupants) {
    lines.push({
      text: anchorWithOccupants,
      priority: 90,
      ...(anchorLabels && anchorWithOccupants !== anchorLabels
        ? { fallback: anchorLabels }
        : {}),
    });
  }
  if (includeNeighbors) {
    const floors = buildingFloorCount(variant);
    if (floors > 0) lines.push({ text: `Floors: ${floors}`, priority: 80 });
    if (location) {
      const street = streetName(input.world, location);
      if (street) lines.push({ text: `Street: ${street}`, priority: 75 });
    }
    const vertical = verticalLinks(variant, room.id);
    if (vertical.length > 0) {
      lines.push({ text: `Vertical: ${vertical.join("; ")}`, priority: 70 });
    }
    if (location) {
      const neighbors = macroNeighbors(input.world, location);
      if (neighbors.length > 0) {
        lines.push({ text: `Neighbors: ${neighbors.join(", ")}`, priority: 65 });
      }
      const transit = transitLineNames(input.world, location);
      if (transit.length > 0) {
        lines.push({ text: `Transit: ${transit.join(", ")}`, priority: 60 });
      }
      const places = mappedPlaceNames(input.world, location.id);
      if (places.length > 0) {
        lines.push({ text: `Mapped places: ${places.join(", ")}`, priority: 50 });
      }
    }
    const supporting = supportingInRoom(state, variant.slotId, room.id);
    if (supporting.length > 0) {
      lines.push({
        text: `Supporting: +${supporting.length}${
          supporting.length <= 4
            ? ` (${supporting.map((entity) => entity.name).join(", ")})`
            : ""
        }`,
        priority: 40,
      });
    }
    const availableRooms = availableRoomNames(variant, room.id);
    if (availableRooms.length > 0) {
      lines.push({
        text: `Available rooms: ${availableRooms.join(", ")}`,
        priority: 55,
      });
    }
    const nearby = exits
      .filter((exit) => exit.open && exit.count > 0)
      .map((exit) => `${exit.name}: ${exit.count} nearby`)
      .join("; ");
    if (nearby) lines.push({ text: `Nearby: ${nearby}`, priority: 30 });
  }
  return fitPromptLines(lines, promptCharLimit(input));
}

function buildOmniscient(input: PromptFormatInput): string {
  const { state, variants, world } = input;
  // Room headers are essential, so the GM keeps the full room graph while
  // present/anchor/supporting detail lines are sacrificed to the cap first.
  const lines: PromptLine[] = [
    { text: "[Spatial Map: GM omniscient]", priority: 0, essential: true },
    { text: `World: ${world.name}`, priority: 0, essential: true },
  ];
  let roomIndex = 0;
  for (const [slotId, variant] of Object.entries(variants)) {
    const location = world.locations.find((candidate) => candidate.slotId === slotId);
    for (const room of variant.rooms) {
      lines.push({
        text: `${location?.name ?? slotId} / ${variant.name} / ${room.name} [${roomFlagText(state, slotId, room.id)}]`,
        priority: 0,
        essential: true,
      });
      const present = mainInRoom(state, slotId, room.id);
      if (present.length > 0) {
        lines.push({
          text: `  ${present.map((entity) => describeContainment(state, variant, entity)).join("; ")}`,
          priority: 1000 - roomIndex,
        });
      }
      const anchors = formatAnchorsWithOccupants(state, variant, room.id);
      if (anchors) {
        lines.push({ text: `  ${anchors}`, priority: 800 - roomIndex });
      }
      const supporting = supportingInRoom(state, slotId, room.id);
      if (supporting.length > 0) {
        lines.push({
          text: `  supporting: ${supporting.map((entity) => entity.name).join(", ")}`,
          priority: 600 - roomIndex,
        });
      }
      roomIndex += 1;
    }
  }
  return fitPromptLines(lines, promptCharLimit(input));
}

export function formatPromptContext(input: PromptFormatInput): string | null {
  const scope = canonicalScope(input.scope);
  if (scope === "scene_omniscient") return buildOmniscient(input);
  return buildPovScoped(input, scope);
}
