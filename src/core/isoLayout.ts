import {
  type AnchorDef,
  type DoorDef,
  type FloorDef,
  type Point,
  type RelativeDirection,
  type RoomDef,
  type VariantDef,
  type WindowDef,
  roomFootprint,
} from "./schema.ts";
import {
  doorOpenings,
  resolveWindows,
  solveFloorplan,
  stairWedges,
  type DoorPlacement,
  type StairWedge,
} from "./floorplanLayout.ts";

export const ISO_COS = Math.cos(Math.PI / 6);
export const ISO_SIN = Math.sin(Math.PI / 6);
export const FLOOR_HEIGHT = 2.2;
export const WALL_HEIGHT = 0.78;

export interface ProjectedPoint {
  x: number;
  y: number;
}

export interface RoomPlacement {
  room: RoomDef;
  x: number;
  y: number;
  w: number;
  h: number;
  floor: number;
  floorCorners: ProjectedPoint[];
  topCorners: ProjectedPoint[];
  center: ProjectedPoint;
}

export interface AnchorPlacement {
  anchor: AnchorDef;
  roomId: string;
  floor: number;
  x: number;
  y: number;
  point: ProjectedPoint;
}

export type LayoutWarningCode = "LAYOUT_CONFLICT" | "DISCONNECTED_ROOM" | "MANUAL_OVERLAP";

export interface LayoutWarning {
  code: LayoutWarningCode;
  roomId: string;
  requestedRel?: RelativeDirection;
  placedAt?: { x: number; y: number; floor: number };
  requestedAt?: { x: number; y: number; floor: number };
  message: string;
}

export interface IsoLayout {
  rooms: RoomPlacement[];
  anchors: AnchorPlacement[];
  floors: FloorDef[];
  warnings: LayoutWarning[];
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
  /** Resolved real door openings cut into shared walls. */
  doors: DoorPlacement[];
  /** Exterior windows inferred from role when none are explicit. */
  windows: WindowDef[];
  /** Cross-floor stair footprints and under-stair wedges. */
  wedges: StairWedge[];
}

interface Placement {
  room: RoomDef;
  x: number;
  y: number;
  w: number;
  h: number;
  floor: number;
}

interface LinkEdge {
  neighborId: string;
  relation: RelativeDirection;
  /** True when the current node is the target and the neighbor is the source. */
  neighborIsSource: boolean;
}

export function isoProject(x: number, y: number, z = 0): ProjectedPoint {
  return {
    x: (x - y) * ISO_COS,
    y: (x + y) * ISO_SIN - z * FLOOR_HEIGHT,
  };
}

export function floorPillLabel(z: number): string {
  return z < 0 ? `F${z}` : `F${z + 1}`;
}

export function defaultEntryRoom(variant: VariantDef): RoomDef | null {
  return (
    variant.rooms.find((room) => room.role === "entry") ??
    variant.rooms.find((room) => room.id === "entry") ??
    variant.rooms[0] ??
    null
  );
}

function buildEdges(variant: VariantDef): Map<string, LinkEdge[]> {
  const adjacency = new Map<string, LinkEdge[]>();
  const add = (from: string, edge: LinkEdge) => {
    const list = adjacency.get(from) ?? [];
    list.push(edge);
    adjacency.set(from, list);
  };
  for (const room of variant.rooms) {
    for (const link of room.links ?? []) {
      if (!variant.rooms.some((candidate) => candidate.id === link.to)) continue;
      add(link.to, { neighborId: room.id, relation: link.relation, neighborIsSource: true });
      add(room.id, { neighborId: link.to, relation: link.relation, neighborIsSource: false });
    }
  }
  for (const list of adjacency.values()) {
    list.sort((a, b) => a.neighborId.localeCompare(b.neighborId));
  }
  return adjacency;
}

function horizontalRelation(relation: RelativeDirection): boolean {
  return relation !== "above" && relation !== "below";
}

function assignFloors(
  variant: VariantDef,
  entry: RoomDef,
  _adjacency: Map<string, LinkEdge[]>,
): Map<string, number> {
  const floors = new Map<string, number>();
  const explicit = new Map<string, number>();
  for (const room of variant.rooms) {
    if (typeof room.floor === "number") {
      explicit.set(room.id, room.floor);
      floors.set(room.id, room.floor);
    }
  }
  if (!floors.has(entry.id)) floors.set(entry.id, 0);

  // Propagate inferred floors through above/below and horizontal links. Only
  // rooms without an explicit floor are allowed to change. A link S -> T with
  // relation "above" means S is one floor above T.
  let changed = true;
  let guard = 0;
  while (changed && guard < 100) {
    changed = false;
    guard += 1;
    for (const room of variant.rooms) {
      for (const link of room.links ?? []) {
        if (!variant.rooms.some((candidate) => candidate.id === link.to)) continue;
        const sourceId = room.id;
        const targetId = link.to;
        const sourceFloor = floors.get(sourceId);
        const targetFloor = floors.get(targetId);
        const horizontal = horizontalRelation(link.relation);
        const delta =
          link.relation === "above" ? 1 : link.relation === "below" ? -1 : 0;

        if (sourceFloor !== undefined && targetFloor === undefined && !explicit.has(targetId)) {
          floors.set(targetId, horizontal ? sourceFloor : sourceFloor - delta);
          changed = true;
        } else if (
          targetFloor !== undefined &&
          sourceFloor === undefined &&
          !explicit.has(sourceId)
        ) {
          floors.set(sourceId, horizontal ? targetFloor : targetFloor + delta);
          changed = true;
        }
      }
    }
  }
  for (const room of variant.rooms) {
    if (!floors.has(room.id)) floors.set(room.id, 0);
  }
  return floors;
}

function desiredPlacement(
  current: Placement,
  neighbor: RoomDef,
  edge: LinkEdge,
  neighborFloor: number,
): { x: number; y: number; floor: number } {
  const { w, h } = roomFootprint(neighbor.size);
  const relation = edge.relation;
  if (relation === "above") return { x: current.x, y: current.y, floor: neighborFloor };
  if (relation === "below") return { x: current.x, y: current.y, floor: neighborFloor };
  if (edge.neighborIsSource) {
    switch (relation) {
      case "north_of":
        return { x: current.x, y: current.y - h, floor: neighborFloor };
      case "north_east_of":
        return { x: current.x + current.w, y: current.y - h, floor: neighborFloor };
      case "east_of":
        return { x: current.x + current.w, y: current.y, floor: neighborFloor };
      case "south_east_of":
        return { x: current.x + current.w, y: current.y + current.h, floor: neighborFloor };
      case "south_of":
        return { x: current.x, y: current.y + current.h, floor: neighborFloor };
      case "south_west_of":
        return { x: current.x - w, y: current.y + current.h, floor: neighborFloor };
      case "west_of":
        return { x: current.x - w, y: current.y, floor: neighborFloor };
      case "north_west_of":
        return { x: current.x - w, y: current.y - h, floor: neighborFloor };
      default:
        return { x: current.x, y: current.y, floor: neighborFloor };
    }
  }
  switch (relation) {
    case "north_of":
      return { x: current.x, y: current.y + current.h, floor: neighborFloor };
    case "north_east_of":
      return { x: current.x - w, y: current.y + current.h, floor: neighborFloor };
    case "east_of":
      return { x: current.x - w, y: current.y, floor: neighborFloor };
    case "south_east_of":
      return { x: current.x - w, y: current.y - h, floor: neighborFloor };
    case "south_of":
      return { x: current.x, y: current.y - h, floor: neighborFloor };
    case "south_west_of":
      return { x: current.x + current.w, y: current.y - h, floor: neighborFloor };
    case "west_of":
      return { x: current.x + current.w, y: current.y, floor: neighborFloor };
    case "north_west_of":
      return { x: current.x + current.w, y: current.y + h, floor: neighborFloor };
    default:
      return { x: current.x, y: current.y, floor: neighborFloor };
  }
}

function occupiedCells(x: number, y: number, w: number, h: number): string[] {
  const cells: string[] = [];
  for (let dy = 0; dy < h; dy += 1) {
    for (let dx = 0; dx < w; dx += 1) {
      cells.push(`${x + dx},${y + dy}`);
    }
  }
  return cells;
}

function fits(
  occupancy: Map<number, Set<string>>,
  x: number,
  y: number,
  w: number,
  h: number,
  floor: number,
): boolean {
  const floorSet = occupancy.get(floor);
  if (!floorSet) return true;
  return occupiedCells(x, y, w, h).every((cell) => !floorSet.has(cell));
}

function claim(
  occupancy: Map<number, Set<string>>,
  x: number,
  y: number,
  w: number,
  h: number,
  floor: number,
) {
  let floorSet = occupancy.get(floor);
  if (!floorSet) {
    floorSet = new Set<string>();
    occupancy.set(floor, floorSet);
  }
  for (const cell of occupiedCells(x, y, w, h)) floorSet.add(cell);
}

function spiralSearch(
  occupancy: Map<number, Set<string>>,
  desiredX: number,
  desiredY: number,
  w: number,
  h: number,
  floor: number,
): { x: number; y: number } | null {
  for (let radius = 0; radius <= 60; radius += 1) {
    const candidates: { x: number; y: number; distance: number }[] = [];
    for (let dx = -radius; dx <= radius; dx += 1) {
      for (let dy = -radius; dy <= radius; dy += 1) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== radius) continue;
        candidates.push({
          x: desiredX + dx,
          y: desiredY + dy,
          distance: dx * dx + dy * dy,
        });
      }
    }
    candidates.sort(
      (a, b) => a.distance - b.distance || a.y - b.y || a.x - b.x,
    );
    for (const candidate of candidates) {
      if (fits(occupancy, candidate.x, candidate.y, w, h, floor)) {
        return { x: candidate.x, y: candidate.y };
      }
    }
  }
  return null;
}

export function layoutVariant(variant: VariantDef): IsoLayout {
  const entry = defaultEntryRoom(variant);
  const adjacency = buildEdges(variant);
  const floorByRoom = entry
    ? assignFloors(variant, entry, adjacency)
    : new Map<string, number>();
  for (const room of variant.rooms) {
    if (!floorByRoom.has(room.id)) floorByRoom.set(room.id, 0);
  }
  const solved = solveFloorplan(variant, floorByRoom);
  const warningList: LayoutWarning[] = solved.warnings.map((warning) => ({
    code: warning.code,
    roomId: warning.roomId,
    ...(warning.requestedRel ? { requestedRel: warning.requestedRel } : {}),
    ...(warning.placedAt ? { placedAt: warning.placedAt } : {}),
    ...(warning.requestedAt ? { requestedAt: warning.requestedAt } : {}),
    message: warning.message,
  }));
  const finalPlacements = solved.rooms;

  const roomPlacements: RoomPlacement[] = finalPlacements
    .sort((a, b) => a.room.id.localeCompare(b.room.id))
    .map((placement) => {
      const { x, y, w, h, floor } = placement;
      const floorPoints = [
        { x, y },
        { x: x + w, y },
        { x: x + w, y: y + h },
        { x, y: y + h },
      ];
      const floorCorners = floorPoints.map((point) => isoProject(point.x, point.y, floor));
      const topCorners = floorPoints.map((point) =>
        isoProject(point.x, point.y, floor + WALL_HEIGHT),
      );
      return {
        room: placement.room,
        x,
        y,
        w,
        h,
        floor,
        floorCorners,
        topCorners,
        center: isoProject(x + w / 2, y + h / 2, floor + WALL_HEIGHT * 0.25),
      };
    });

  const stairs = stairWedges(variant, solved.rooms);
  const anchors: AnchorPlacement[] = [];
  for (const roomPlacement of roomPlacements) {
    const anchorsInRoom = variant.anchors.filter((anchor) => anchor.roomId === roomPlacement.room.id);
    const step = 0.55;
    const margin = 0.25;
    const columns = Math.max(1, Math.floor((roomPlacement.w - margin * 2) / step));
    const rows = Math.max(1, Math.floor((roomPlacement.h - margin * 2) / step));
    anchorsInRoom.forEach((anchor, index) => {
      const column = index % columns;
      const row = Math.floor(index / columns) % rows;
      const layer = Math.floor(index / (columns * rows));
      const mode = anchor.placement ?? (anchor.label.toLowerCase().includes("under-stair") || anchor.label.toLowerCase().includes("under stair") ? "under_stair" : "floor");
      let x: number;
      let y: number;
      if (mode === "under_stair" && roomPlacement.w > 1.4 && roomPlacement.h > 1.4) {
        // Tuck under-stair storage inside the tapered wedge volume, not
        // through the treads or the rear wall.
        const wedge = stairs.find((candidate) => candidate.roomId === roomPlacement.room.id);
        if (wedge) {
          x = wedge.x + wedge.w * (0.25 + (index % 2) * 0.5);
          y = wedge.y + wedge.d * (wedge.highAtStart ? 0.7 : 0.7);
        } else {
          x = roomPlacement.x + 0.3 + (index % 2) * (roomPlacement.w - 0.6) / 2;
          y = roomPlacement.y + roomPlacement.h - 0.4;
        }
      } else {
        x = roomPlacement.x + margin + column * step + layer * 0.03;
        y = roomPlacement.y + margin + row * step + layer * 0.03;
      }
      // Clamp every anchor flush inside the room footprint.
      x = Math.max(roomPlacement.x + 0.2, Math.min(roomPlacement.x + roomPlacement.w - 0.2, x));
      y = Math.max(roomPlacement.y + 0.2, Math.min(roomPlacement.y + roomPlacement.h - 0.2, y));
      anchors.push({
        anchor,
        roomId: roomPlacement.room.id,
        floor: roomPlacement.floor,
        x,
        y,
        point: isoProject(x, y, roomPlacement.floor),
      });
    });
  }
  anchors.sort((a, b) => a.anchor.id.localeCompare(b.anchor.id));

  const floors: FloorDef[] = [];
  const seenFloors = new Set<number>();
  for (const floor of variant.floors) {
    if (seenFloors.has(floor.z)) continue;
    seenFloors.add(floor.z);
    floors.push(floor);
  }
  for (const placement of finalPlacements) {
    if (seenFloors.has(placement.floor)) continue;
    seenFloors.add(placement.floor);
    floors.push({
      z: placement.floor,
      name: placement.floor < 0 ? `Basement ${Math.abs(placement.floor)}` : `Floor ${placement.floor + 1}`,
    });
  }
  floors.sort((a, b) => a.z - b.z);

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const placement of roomPlacements) {
    for (const point of [...placement.floorCorners, ...placement.topCorners]) {
      minX = Math.min(minX, point.x);
      minY = Math.min(minY, point.y);
      maxX = Math.max(maxX, point.x);
      maxY = Math.max(maxY, point.y);
    }
  }
  if (!Number.isFinite(minX)) {
    minX = -1;
    minY = -1;
    maxX = 1;
    maxY = 1;
  }

  return {
    rooms: roomPlacements,
    anchors,
    floors,
    warnings: warningList,
    bounds: { minX, minY, maxX, maxY },
    doors: doorOpenings(variant, solved.rooms),
    windows: resolveWindows(variant, solved.rooms),
    wedges: stairs,
  };
}

export interface ManualOffsetHeal {
  variant: VariantDef;
  changed: boolean;
}

/**
 * Drop manual offsets that the solver had to snap back. The snapped position
 * cannot always be stored as an integer offset (the automatic placement can
 * sit on a half cell), so the clean equivalent of the generator's repair is to
 * fall back to the automatic seat. The warning is an event, not a permanent
 * property of the map: the next layout no longer reports MANUAL_OVERLAP.
 */
export function healManualOverlaps(variant: VariantDef): ManualOffsetHeal {
  let working = structuredClone(variant);
  let changed = false;
  for (let pass = 0; pass <= variant.rooms.length; pass += 1) {
    const layout = layoutVariant(working);
    const colliding = layout.warnings.filter((warning) => warning.code === "MANUAL_OVERLAP");
    if (colliding.length === 0) break;
    for (const warning of colliding) {
      const room = working.rooms.find((candidate) => candidate.id === warning.roomId);
      if (!room || !room.manualLayoutOffset) continue;
      delete room.manualLayoutOffset;
      changed = true;
    }
  }
  return changed ? { variant: working, changed: true } : { variant, changed: false };
}

export function roomCenter(placement: RoomPlacement): ProjectedPoint {
  return isoProject(placement.x + placement.w / 2, placement.y + placement.h / 2, placement.floor);
}

export function sharedWallMidpoint(a: RoomPlacement, b: RoomPlacement): { point: Point; floor: number } | null {
  if (a.floor !== b.floor) return null;
  if (a.x + a.w === b.x && (Math.max(a.y, b.y) < Math.min(a.y + a.h, b.y + b.h))) {
    const start = Math.max(a.y, b.y);
    const end = Math.min(a.y + a.h, b.y + b.h);
    return { point: { x: a.x + a.w, y: (start + end) / 2 }, floor: a.floor };
  }
  if (b.x + b.w === a.x && Math.max(a.y, b.y) < Math.min(a.y + a.h, b.y + b.h)) {
    const start = Math.max(a.y, b.y);
    const end = Math.min(a.y + a.h, b.y + b.h);
    return { point: { x: b.x + b.w, y: (start + end) / 2 }, floor: a.floor };
  }
  if (a.y + a.h === b.y && Math.max(a.x, b.x) < Math.min(a.x + a.w, b.x + b.w)) {
    const start = Math.max(a.x, b.x);
    const end = Math.min(a.x + a.w, b.x + b.w);
    return { point: { x: (start + end) / 2, y: a.y + a.h }, floor: a.floor };
  }
  if (b.y + b.h === a.y && Math.max(a.x, b.x) < Math.min(a.x + a.w, b.x + b.w)) {
    const start = Math.max(a.x, b.x);
    const end = Math.min(a.x + a.w, b.x + b.w);
    return { point: { x: (start + end) / 2, y: b.y + b.h }, floor: a.floor };
  }
  return null;
}
