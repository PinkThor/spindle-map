/**
 * Same-floor room-path lookup and compact "just traversed" formatting for the
 * optional [Spatial Map] move-path line. Pure; no storage or host access.
 */
import {
  roomKey,
  type ChatRuntimeState,
  type DoorDef,
  type RoomDef,
  type VariantDef,
} from "./schema.ts";

/** Soft cap for one Just traversed line before middle rooms collapse. */
export const MOVE_PATH_LINE_MAX = 180;

/** Shared floor normalization; never compare a raw optional floor to a number. */
export function floorOf(room: Pick<RoomDef, "floor">): number {
  return room.floor ?? 1;
}

function doorBlocked(door: DoorDef): boolean {
  return Boolean(door.locked) || door.state === "locked";
}

function doorOpen(door: DoorDef): boolean {
  return door.state === undefined || door.state === "open" || door.state === "archway";
}

function roomFlagsFor(
  state: ChatRuntimeState,
  slotId: string,
  roomId: string,
) {
  return state.roomFlags[roomKey(slotId, roomId)];
}

function roomLocked(
  state: ChatRuntimeState,
  slotId: string,
  roomId: string,
): boolean {
  return roomFlagsFor(state, slotId, roomId)?.locked === true;
}

function roomFlagged(
  state: ChatRuntimeState,
  slotId: string,
  roomId: string,
): boolean {
  const flags = roomFlagsFor(state, slotId, roomId);
  return Boolean(flags && (flags.locked || flags.dark || flags.broken));
}

interface PathEdge {
  to: string;
  open: boolean;
}

interface PathCandidate {
  rooms: string[];
  closed: number;
  flagged: number;
}

function compareCandidates(a: PathCandidate, b: PathCandidate): number {
  if (a.closed !== b.closed) return a.closed - b.closed;
  if (a.flagged !== b.flagged) return a.flagged - b.flagged;
  const aKey = a.rooms.join("\u0000");
  const bKey = b.rooms.join("\u0000");
  return aKey < bKey ? -1 : aKey > bKey ? 1 : 0;
}

/**
 * Shortest same-floor route over unlocked doors. Origin and destination are
 * always allowed endpoints; locked intermediate rooms are skipped. Equal-hop
 * routes prefer fewer closed doors and then fewer flagged rooms.
 */
export function findSameFloorMovePath(
  variant: VariantDef,
  state: ChatRuntimeState,
  fromRoomId: string,
  toRoomId: string,
  slotId: string = variant.slotId,
): RoomDef[] | null {
  if (fromRoomId === toRoomId) return null;
  const roomById = new Map(variant.rooms.map((room) => [room.id, room]));
  const origin = roomById.get(fromRoomId);
  const destination = roomById.get(toRoomId);
  if (!origin || !destination) return null;
  const floor = floorOf(origin);
  if (floorOf(destination) !== floor) return null;

  const adjacency = new Map<string, PathEdge[]>();
  const addEdge = (from: string, to: string, open: boolean): void => {
    const list = adjacency.get(from) ?? [];
    list.push({ to, open });
    adjacency.set(from, list);
  };
  for (const door of variant.doors ?? []) {
    if (doorBlocked(door)) continue;
    const a = roomById.get(door.aRoomId);
    const b = roomById.get(door.bRoomId);
    if (!a || !b) continue;
    if (floorOf(a) !== floor || floorOf(b) !== floor) continue;
    const open = doorOpen(door);
    addEdge(a.id, b.id, open);
    addEdge(b.id, a.id, open);
  }

  const distance = new Map<string, number>([[fromRoomId, 0]]);
  const queue = [fromRoomId];
  for (let index = 0; index < queue.length; index += 1) {
    const current = queue[index]!;
    const nextDistance = distance.get(current)! + 1;
    for (const edge of adjacency.get(current) ?? []) {
      if (distance.has(edge.to)) continue;
      if (edge.to !== toRoomId && roomLocked(state, slotId, edge.to)) continue;
      distance.set(edge.to, nextDistance);
      queue.push(edge.to);
    }
  }
  const targetDistance = distance.get(toRoomId);
  if (targetDistance === undefined) return null;

  const best = new Map<string, PathCandidate>();
  best.set(fromRoomId, { rooms: [fromRoomId], closed: 0, flagged: 0 });
  const byDistance: string[][] = Array.from({ length: targetDistance + 1 }, () => []);
  for (const [id, d] of distance) {
    if (d <= targetDistance) byDistance[d]!.push(id);
  }
  for (let d = 1; d <= targetDistance; d += 1) {
    for (const roomId of byDistance[d]!) {
      let chosen: PathCandidate | null = null;
      for (const edge of adjacency.get(roomId) ?? []) {
        if (distance.get(edge.to) !== d - 1) continue;
        const previous = best.get(edge.to);
        if (!previous) continue;
        const candidate: PathCandidate = {
          rooms: [...previous.rooms, roomId],
          closed: previous.closed + (edge.open ? 0 : 1),
          flagged:
            previous.flagged +
            (roomId !== toRoomId && roomFlagged(state, slotId, roomId) ? 1 : 0),
        };
        if (!chosen || compareCandidates(candidate, chosen) < 0) chosen = candidate;
      }
      if (chosen) best.set(roomId, chosen);
    }
  }
  const resolved = best.get(toRoomId);
  if (!resolved) return null;
  const route = resolved.rooms
    .map((id) => roomById.get(id))
    .filter((room): room is RoomDef => Boolean(room));
  return route.length >= 2 ? route : null;
}

function middleFlags(
  state: ChatRuntimeState,
  slotId: string,
  roomId: string,
): string[] {
  const flags = roomFlagsFor(state, slotId, roomId);
  if (!flags) return [];
  return [flags.dark ? "dark" : "", flags.broken ? "broken" : ""].filter(Boolean);
}

/** Format the past-tense line; collapse middle rooms when it exceeds 180 chars. */
export function formatMovePathLine(
  route: readonly RoomDef[],
  state: ChatRuntimeState,
  slotId: string,
): string | null {
  if (route.length < 2) return null;
  const names = route.map((room, index) => {
    if (index === 0 || index === route.length - 1) return room.name;
    const tags = middleFlags(state, slotId, room.id);
    return tags.length > 0 ? `${room.name} [${tags.join("|")}]` : room.name;
  });
  const full = `Just traversed: ${names.join(" → ")}`;
  if (full.length <= MOVE_PATH_LINE_MAX || route.length <= 2) return full;
  const middleCount = route.length - 2;
  return `Just traversed: ${route[0]!.name} → … (${middleCount} room${
    middleCount === 1 ? "" : "s"
  }) → ${route[route.length - 1]!.name}`;
}
