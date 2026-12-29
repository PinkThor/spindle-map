/**
 * Deterministic hard-geometry and room/fixture-ontology critic for the
 * Interior Design Vision-Critique Lab.
 *
 * Zero LLM, zero network, no DOM: every judgement below is computed from the
 * same pure solver geometry the renderer uses (`layoutVariant`,
 * `resolveFurnitureInstances`, `exteriorSegments`, `sharedWall`, …).
 *
 * Design rules:
 * - The layout solver is authoritative for room rectangles, doors and windows.
 *   The critic never guesses a room position.
 * - The critic is a RE-READER: it does not change the variant. Use
 *   `healInteriorVariant` for the small set of conservative repairs.
 * - Inferred fixture mismatches are warnings; explicit brief requirements
 *   (`BriefDef["expect"]`), forbidden fixtures, blocked doors, broken
 *   connectivity and interior windows are errors.
 * - Malformed/legacy variants never throw: they produce violations.
 */
import {
  type AnchorDef,
  type DoorDef,
  type DoorState,
  type RelativeDirection,
  type RoomDef,
  type RoomRole,
  type RoomSize,
  type RoomZone,
  type StairDef,
  type VariantDef,
  type WindowDef,
} from "../../src/core/schema.ts";
import {
  exteriorSegments,
  horizontalRelation,
  inferRoomZone,
  isSpineRoom,
  isStairBannedRoom,
  sharedWall,
  type ExteriorSegment,
} from "../../src/core/floorplanLayout.ts";
import {
  layoutVariant,
  type IsoLayout,
  type RoomPlacement,
} from "../../src/core/isoLayout.ts";
import {
  auditFurnitureLayout,
  resolveFurnitureInstances,
  type FurnitureAudit,
  type FurnitureInstance,
} from "../../src/core/furnitureLayout.ts";
import { inferFurnitureKind } from "../../src/core/furnitureKit.ts";
import type {
  BriefDef,
  CriticReport,
  FailureTag,
  RootCauseTag,
  Violation,
} from "./types.ts";

export interface CriticOptions {
  archetypeId?: string;
  expect?: BriefDef["expect"];
}

export interface LayoutCritique {
  report: CriticReport;
  layout: IsoLayout;
  instances: FurnitureInstance[];
  audit: FurnitureAudit;
}

export interface HealResult {
  variant: VariantDef;
  actions: string[];
}

/** Tunable, documented thresholds. Exported so the lab can print them. */
export const CRITIC_THRESHOLDS = Object.freeze({
  /** A normal room may not be more than 4:1 elongated. */
  roomMaxAspect: 4,
  /** Genuine corridors/halls get a little more latitude, never 1xN. */
  circulationMaxAspect: 5.5,
  /** Bounding-box space not covered by rooms/furniture. */
  deadSpaceWarnPct: 40,
  deadSpaceErrorPct: 60,
  /** Same tolerance as `auditFurnitureLayout` for wall-snapped pieces. */
  wallSnapGap: 0.12,
  /** Doorway clearance side: max(0.9, opening width); radius is half. */
  doorClearanceMinSide: 0.9,
  /** Stair/elevator core must overlap the arrival room at least this much. */
  stairArrivalOverlap: 0.5,
  /** 1.2x1.2 shaft used when an elevator/stair has no wedge footprint. */
  stairCoreFallback: 1.2,
});

const ROOM_ROLES: readonly RoomRole[] = [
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
];
const ROOM_SIZES: readonly RoomSize[] = ["small", "medium", "large"];
const ROOM_ZONES: readonly RoomZone[] = [
  "public",
  "circulation",
  "service",
  "private",
  "outdoor",
];
const RELATIONS: readonly RelativeDirection[] = [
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
];
const DOOR_STATES: readonly DoorState[] = ["open", "closed", "locked", "archway"];

// ---------------------------------------------------------------------------
// Small safe-normalisation helpers
// ---------------------------------------------------------------------------

type Loose = Record<string, unknown>;

function isLoose(value: unknown): value is Loose {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function finiteNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function looseList(value: unknown): Loose[] {
  return Array.isArray(value) ? value.filter(isLoose) : [];
}

function oneOf<T extends string>(
  value: unknown,
  allowed: readonly T[],
  fallback: T,
): T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function round(value: number, digits = 2): number {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Coerce arbitrary JSON into a solver-safe VariantDef. Unknown/malformed
 * entries are dropped or given deterministic fallbacks; nothing here throws.
 */
function normalizeVariant(input: VariantDef): VariantDef {
  const raw: Loose = isLoose(input) ? input : {};

  const rooms: RoomDef[] = [];
  for (let index = 0; index < looseList(raw.rooms).length; index += 1) {
    const entry = looseList(raw.rooms)[index]!;
    const id = text(entry.id, `room_${index + 1}`);
    const links: NonNullable<RoomDef["links"]> = [];
    for (const candidate of looseList(entry.links)) {
      const to = text(candidate.to);
      const relation = text(candidate.relation);
      if (!to || !(RELATIONS as readonly string[]).includes(relation)) continue;
      links.push({ to, relation: relation as RelativeDirection });
    }
    const floor = finiteNumber(entry.floor);
    const offsetX = finiteNumber(isLoose(entry.manualLayoutOffset) ? entry.manualLayoutOffset.x : undefined);
    const offsetY = finiteNumber(isLoose(entry.manualLayoutOffset) ? entry.manualLayoutOffset.y : undefined);
    const overrideW = finiteNumber(isLoose(entry.sizeOverride) ? entry.sizeOverride.w : undefined);
    const overrideH = finiteNumber(isLoose(entry.sizeOverride) ? entry.sizeOverride.h : undefined);
    const room: RoomDef = {
      id,
      name: text(entry.name, id),
      role: oneOf<RoomRole>(entry.role, ROOM_ROLES, "other"),
      size: oneOf<RoomSize>(entry.size, ROOM_SIZES, "medium"),
      ...(floor !== undefined ? { floor } : {}),
      ...(links.length > 0 ? { links } : {}),
      ...(offsetX !== undefined && offsetY !== undefined
        ? { manualLayoutOffset: { x: offsetX, y: offsetY } }
        : {}),
      ...(typeof entry.zone === "string" && (ROOM_ZONES as readonly string[]).includes(entry.zone)
        ? { zone: entry.zone as RoomZone }
        : {}),
      ...(overrideW !== undefined && overrideH !== undefined
        ? { sizeOverride: { w: Math.max(0.1, overrideW), h: Math.max(0.1, overrideH) } }
        : {}),
    };
    rooms.push(room);
  }

  const anchors: AnchorDef[] = [];
  for (let index = 0; index < looseList(raw.anchors).length; index += 1) {
    const entry = looseList(raw.anchors)[index]!;
    const semanticTag = text(entry.semanticTag);
    const anchor: AnchorDef = {
      id: text(entry.id, `anchor_${index + 1}`),
      roomId: text(entry.roomId),
      label: text(entry.label, semanticTag || "Anchor"),
      semanticTag,
      ...(typeof entry.furnitureKind === "string" && entry.furnitureKind.trim()
        ? { furnitureKind: entry.furnitureKind.trim() }
        : {}),
      ...(Array.isArray(entry.contents)
        ? { contents: entry.contents.filter((value): value is string => typeof value === "string") }
        : {}),
      ...(entry.placement === "floor" || entry.placement === "wall" || entry.placement === "under_stair"
        ? { placement: entry.placement }
        : {}),
    };
    anchors.push(anchor);
  }

  const doors: DoorDef[] = [];
  for (let index = 0; index < looseList(raw.doors).length; index += 1) {
    const entry = looseList(raw.doors)[index]!;
    const door: DoorDef = {
      id: text(entry.id, `door_${index + 1}`),
      aRoomId: text(entry.aRoomId),
      bRoomId: text(entry.bRoomId),
      ...(typeof entry.locked === "boolean" ? { locked: entry.locked } : {}),
      ...(typeof entry.state === "string" && (DOOR_STATES as readonly string[]).includes(entry.state)
        ? { state: entry.state as DoorState }
        : {}),
      ...(entry.hinge === "a" || entry.hinge === "b" ? { hinge: entry.hinge } : {}),
      ...(typeof entry.exterior === "boolean" ? { exterior: entry.exterior } : {}),
    };
    doors.push(door);
  }

  const stairs: StairDef[] = [];
  for (let index = 0; index < looseList(raw.stairs).length; index += 1) {
    const entry = looseList(raw.stairs)[index]!;
    const kind = oneOf<StairDef["kind"]>(entry.kind, ["stairs", "trapdoor", "elevator"], "stairs");
    const stair: StairDef = {
      id: text(entry.id, `stair_${index + 1}`),
      fromRoomId: text(entry.fromRoomId),
      toRoomId: text(entry.toRoomId),
      kind,
      ...(typeof entry.locked === "boolean" ? { locked: entry.locked } : {}),
    };
    stairs.push(stair);
  }

  let windows: WindowDef[] | undefined;
  if (Array.isArray(raw.windows)) {
    windows = [];
    for (let index = 0; index < looseList(raw.windows).length; index += 1) {
      const entry = looseList(raw.windows)[index]!;
      const offset = finiteNumber(entry.offset);
      const width = finiteNumber(entry.width);
      const window: WindowDef = {
        id: text(entry.id, `window_${index + 1}`),
        roomId: text(entry.roomId),
        wall: oneOf<WindowDef["wall"]>(entry.wall, ["n", "s", "e", "w"], "n"),
        ...(offset !== undefined ? { offset } : {}),
        ...(width !== undefined ? { width } : {}),
        ...(typeof entry.style === "string" ? { style: entry.style as WindowDef["style"] } : {}),
        ...(typeof entry.frosted === "boolean" ? { frosted: entry.frosted } : {}),
        ...(typeof entry.curtain === "boolean" ? { curtain: entry.curtain } : {}),
      };
      windows.push(window);
    }
  }

  const floors = looseList(raw.floors)
    .map((entry, index) => {
      const z = finiteNumber(entry.z);
      if (z === undefined) return null;
      return { z, name: text(entry.name, `Floor ${index + 1}`) };
    })
    .filter((entry): entry is { z: number; name: string } => entry !== null);

  return {
    schemaVersion: (typeof raw.schemaVersion === "number" ? raw.schemaVersion : 1) as VariantDef["schemaVersion"],
    id: text(raw.id, "unknown"),
    slotId: text(raw.slotId, "unknown"),
    name: text(raw.name, "Unknown variant"),
    ...(typeof raw.description === "string" ? { description: raw.description } : {}),
    ...(typeof raw.revision === "number" ? { revision: raw.revision } : {}),
    ...(typeof raw.updatedAt === "number" ? { updatedAt: raw.updatedAt } : {}),
    floors,
    rooms,
    anchors,
    doors,
    stairs,
    ...(windows !== undefined ? { windows } : {}),
  };
}

// ---------------------------------------------------------------------------
// Report skeleton and scoring
// ---------------------------------------------------------------------------

interface MetricAccumulator {
  overlapPairs: number;
  blockedDoors: number;
  disconnnectedRooms: number;
  stairPairs: number;
  misalignedStairs: number;
  interiorWindows: number;
  emptyRooms: number;
}

function zeroMetrics(): CriticReport["metrics"] {
  return {
    rooms: 0,
    floors: 0,
    furniture: 0,
    overlapPairs: 0,
    blockedDoors: 0,
    disconnnectedRooms: 0,
    deadSpacePct: 0,
    maxAspect: 0,
    stairPairs: 0,
    misalignedStairs: 0,
    windowSeats: 0,
    interiorWindows: 0,
    emptyRooms: 0,
  };
}

function emptyLayout(): IsoLayout {
  return {
    rooms: [],
    anchors: [],
    floors: [],
    warnings: [],
    bounds: { minX: -1, minY: -1, maxX: 1, maxY: 1 },
    doors: [],
    windows: [],
    wedges: [],
  };
}

function emptyAudit(): FurnitureAudit {
  return {
    anchors: 0,
    placed: 0,
    skipped: [],
    scaled: [],
    issues: [],
    rooms: {},
    ok: true,
  };
}

const SEVERITY_PENALTY: Record<RootCauseTag, { error: number; warning: number }> = {
  GEOMETRY: { error: 10, warning: 3 },
  SEMANTIC: { error: 7, warning: 2 },
  RENDERER: { error: 6, warning: 2 },
};

const CATEGORY_ORDER: readonly RootCauseTag[] = ["GEOMETRY", "SEMANTIC", "RENDERER"];

/**
 * Deterministic 0..100 score: 100 minus weighted penalties, with diminishing
 * returns for repeated instances of the same failure code so one noisy code
 * cannot bury a small plan. Pure function of the violation list.
 */
function scoreViolations(violations: Violation[]): {
  qualityScore: number;
  hardErrors: number;
  softWarnings: number;
  structurallyValid: boolean;
  structuralScore: number;
  softPenalty: number;
  hardFailureTags: FailureTag[];
  softFailureTags: FailureTag[];
  failureTags: FailureTag[];
  categoryTags: RootCauseTag[];
  p10Flags: string[];
} {
  const penaltyFor = (list: Violation[]): number => {
    const seenByCode = new Map<FailureTag, number>();
    let penalty = 0;
    for (const violation of list) {
      const weight = SEVERITY_PENALTY[violation.category][violation.severity];
      const prior = seenByCode.get(violation.code) ?? 0;
      const factor = prior === 0 ? 1 : prior === 1 ? 0.5 : prior === 2 ? 0.25 : 0.125;
      penalty += weight * factor;
      seenByCode.set(violation.code, prior + 1);
    }
    return penalty;
  };
  const hard = violations.filter((violation) => violation.severity === "error");
  const soft = violations.filter((violation) => violation.severity === "warning");
  const hardPenalty = penaltyFor(hard);
  const softPenalty = penaltyFor(soft);
  const penalty = hardPenalty + softPenalty;
  const qualityScore = Math.max(0, Math.min(100, Math.round(100 - penalty)));
  const structuralScore = Math.max(0, Math.min(100, Math.round(100 - hardPenalty)));

  const failureTags = [...new Set(violations.map((violation) => violation.code))];
  const hardFailureTags = [...new Set(hard.map((violation) => violation.code))];
  const softFailureTags = [...new Set(soft.map((violation) => violation.code))];
  const categoryTags = CATEGORY_ORDER.filter((category) =>
    violations.some((violation) => violation.category === category),
  );

  const flagCounts = new Map<string, { errors: number; warnings: number }>();
  for (const violation of violations) {
    const counts = flagCounts.get(violation.code) ?? { errors: 0, warnings: 0 };
    if (violation.severity === "error") counts.errors += 1;
    else counts.warnings += 1;
    flagCounts.set(violation.code, counts);
  }
  const p10Flags = [...flagCounts.entries()]
    .sort(
      (a, b) =>
        b[1].errors - a[1].errors ||
        b[1].errors + b[1].warnings - (a[1].errors + a[1].warnings) ||
        a[0].localeCompare(b[0]),
    )
    .slice(0, 5)
    .map(([code]) => code);

  return {
    qualityScore,
    hardErrors: hard.length,
    softWarnings: soft.length,
    structurallyValid: hard.length === 0,
    structuralScore,
    softPenalty: Math.round(softPenalty * 100) / 100,
    hardFailureTags,
    softFailureTags,
    failureTags,
    categoryTags,
    p10Flags,
  };
}

function fallbackReport(archetypeId: string, message: string): CriticReport {
  const violations: Violation[] = [
    { code: "other", category: "GEOMETRY", severity: "error", message },
  ];
  return {
    archetypeId,
    qualityScore: 0,
    hardErrors: 1,
    softWarnings: 0,
    structurallyValid: false,
    structuralScore: 0,
    softPenalty: 0,
    hardFailureTags: ["other"],
    softFailureTags: [],
    violations,
    failureTags: ["other"],
    categoryTags: ["GEOMETRY"],
    p10Flags: ["other"],
    metrics: zeroMetrics(),
  };
}

// ---------------------------------------------------------------------------
// Geometry helpers
// ---------------------------------------------------------------------------

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function placementRect(placement: { x: number; y: number; w: number; h: number }): Rect {
  return { x: placement.x, y: placement.y, w: placement.w, h: placement.h };
}

function rectOverlapArea(a: Rect, b: Rect): number {
  const dx = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const dy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return dx > 0 && dy > 0 ? dx * dy : 0;
}

function rectsOverlap(
  ax0: number,
  ay0: number,
  ax1: number,
  ay1: number,
  bx0: number,
  by0: number,
  bx1: number,
  by1: number,
  eps = 0.01,
): boolean {
  return ax0 < bx1 - eps && bx0 < ax1 - eps && ay0 < by1 - eps && by0 < ay1 - eps;
}

/** Exact union area of axis-aligned rectangles via an x-sweep. */
function unionArea(rects: Rect[]): number {
  if (rects.length === 0) return 0;
  const xs = [...new Set(rects.flatMap((rect) => [rect.x, rect.x + rect.w]))].sort((a, b) => a - b);
  let area = 0;
  for (let index = 0; index < xs.length - 1; index += 1) {
    const x0 = xs[index]!;
    const x1 = xs[index + 1]!;
    if (x1 <= x0) continue;
    const spans = rects
      .filter((rect) => rect.x < x1 && rect.x + rect.w > x0)
      .map((rect) => [rect.y, rect.y + rect.h] as [number, number])
      .sort((a, b) => a[0] - b[0]);
    let covered = 0;
    let start = 0;
    let end = 0;
    let started = false;
    for (const [spanStart, spanEnd] of spans) {
      if (!started) {
        start = spanStart;
        end = spanEnd;
        started = true;
      } else if (spanStart > end) {
        covered += end - start;
        start = spanStart;
        end = spanEnd;
      } else if (spanEnd > end) {
        end = spanEnd;
      }
    }
    if (started) covered += end - start;
    area += (x1 - x0) * covered;
  }
  return area;
}

function groupByFloor(placed: RoomPlacement[]): Map<number, RoomPlacement[]> {
  const byFloor = new Map<number, RoomPlacement[]>();
  for (const placement of placed) {
    const list = byFloor.get(placement.floor) ?? [];
    list.push(placement);
    byFloor.set(placement.floor, list);
  }
  return byFloor;
}

/**
 * Space inside each floor's built bounding box that is not covered by a room
 * or a furniture footprint. The bounding box is the "built footprint": it is
 * the area the renderer's plan is spread across, so a looser layout scores
 * worse than a densely packed one.
 */
function computeDeadSpacePct(placed: RoomPlacement[], instances: FurnitureInstance[]): number {
  const byFloor = groupByFloor(placed);
  let totalBuilt = 0;
  let totalDead = 0;
  for (const [floor, rooms] of byFloor) {
    if (rooms.length === 0) continue;
    const minX = Math.min(...rooms.map((room) => room.x));
    const minY = Math.min(...rooms.map((room) => room.y));
    const maxX = Math.max(...rooms.map((room) => room.x + room.w));
    const maxY = Math.max(...rooms.map((room) => room.y + room.h));
    const built = (maxX - minX) * (maxY - minY);
    if (built <= 0) continue;
    const coveredRects: Rect[] = rooms.map(placementRect);
    for (const instance of instances) {
      if (instance.floor !== floor) continue;
      coveredRects.push({
        x: instance.x - instance.w / 2,
        y: instance.y - instance.d / 2,
        w: instance.w,
        h: instance.d,
      });
    }
    const covered = Math.min(built, unionArea(coveredRects));
    totalBuilt += built;
    totalDead += Math.max(0, built - covered);
  }
  return totalBuilt > 0 ? (100 * totalDead) / totalBuilt : 0;
}

function buildExteriorSegmentMap(placed: RoomPlacement[]): Map<string, ExteriorSegment[]> {
  const byRoom = new Map<string, ExteriorSegment[]>();
  for (const segment of exteriorSegments(placed)) {
    const list = byRoom.get(segment.roomId) ?? [];
    list.push(segment);
    byRoom.set(segment.roomId, list);
  }
  return byRoom;
}

/**
 * Mirror of `resolveWindows`' exterior test: a window is accepted only when
 * the center of its opening lands on an exterior segment of its own room on
 * the matching wall. Explicit windows on shared/interior walls fail here even
 * though `resolveWindows` silently drops them.
 */
function windowIsExterior(
  room: RoomPlacement,
  window: WindowDef,
  segmentsByRoom: Map<string, ExteriorSegment[]>,
): boolean {
  let axis: "x" | "y";
  let outward: -1 | 1;
  switch (window.wall) {
    case "e":
      axis = "x";
      outward = 1;
      break;
    case "w":
      axis = "x";
      outward = -1;
      break;
    case "s":
      axis = "y";
      outward = 1;
      break;
    case "n":
      axis = "y";
      outward = -1;
      break;
    default:
      return false;
  }
  const spanStart = axis === "x" ? room.y : room.x;
  const spanLength = axis === "x" ? room.h : room.w;
  const center = spanStart + spanLength * clamp(window.offset ?? 0.5, 0.05, 0.95);
  const candidates = (segmentsByRoom.get(room.room.id) ?? []).filter(
    (segment) => segment.axis === axis && segment.outward === outward,
  );
  return candidates.some(
    (segment) =>
      Math.min(segment.end, center + 0.25) - Math.max(segment.start, center - 0.25) > 0,
  );
}

/**
 * Walkable room graph. Edges are real same-floor door openings (shared wall),
 * satisfied same-floor relative links, and stairs/elevators/trapdoors. A
 * locked door is not walkable; a door between non-adjacent rooms is not a real
 * opening (it is reported separately as `door_missing`).
 */
function buildRoomGraph(
  variant: VariantDef,
  placedById: Map<string, RoomPlacement>,
): Map<string, Set<string>> {
  const adjacency = new Map<string, Set<string>>();
  const connect = (a: string, b: string): void => {
    if (a === b) return;
    const listA = adjacency.get(a) ?? new Set<string>();
    const listB = adjacency.get(b) ?? new Set<string>();
    listA.add(b);
    listB.add(a);
    adjacency.set(a, listA);
    adjacency.set(b, listB);
  };

  for (const door of variant.doors) {
    if (door.exterior) continue;
    if (door.locked || door.state === "locked") continue;
    const a = placedById.get(door.aRoomId);
    const b = placedById.get(door.bRoomId);
    if (!a || !b) continue;
    if (a.floor !== b.floor) continue;
    if (!sharedWall(a, b)) continue;
    connect(a.room.id, b.room.id);
  }

  for (const placement of placedById.values()) {
    for (const link of placement.room.links ?? []) {
      if (!horizontalRelation(link.relation)) continue;
      const target = placedById.get(link.to);
      if (!target || target.floor !== placement.floor) continue;
      if (!sharedWall(placement, target)) continue;
      connect(placement.room.id, target.room.id);
    }
  }

  for (const stair of variant.stairs) {
    if (stair.locked) continue;
    const from = placedById.get(stair.fromRoomId);
    const to = placedById.get(stair.toRoomId);
    if (!from || !to) continue;
    connect(from.room.id, to.room.id);
  }

  return adjacency;
}

function reachableFrom(startId: string, adjacency: Map<string, Set<string>>): Set<string> {
  const reached = new Set<string>([startId]);
  const queue = [startId];
  for (let head = 0; head < queue.length; head += 1) {
    const current = queue[head]!;
    for (const neighbor of adjacency.get(current) ?? []) {
      if (reached.has(neighbor)) continue;
      reached.add(neighbor);
      queue.push(neighbor);
    }
  }
  return reached;
}

// ---------------------------------------------------------------------------
// Stairs / elevators: cross-floor stack alignment
// ---------------------------------------------------------------------------

function stairCoreRect(
  stair: StairDef,
  layout: IsoLayout,
  lower: RoomPlacement,
  upper: RoomPlacement,
): { rect: Rect; source: string } {
  // A stair flight carries a real wedge footprint in the solver. Prefer the
  // wedge whose floor is one of the two endpoint floors; otherwise use a
  // 1.2x1.2 shaft at the lower room's center (elevators have no wedge).
  if (stair.kind === "stairs") {
    const wedge = layout.wedges.find((candidate) => candidate.stairId === stair.id) ??
      layout.wedges.find(
        (candidate) =>
          candidate.roomId === lower.room.id ||
          candidate.roomId === upper.room.id,
      );
    if (wedge) {
      return { rect: { x: wedge.x, y: wedge.y, w: wedge.w, h: wedge.d }, source: "stair wedge" };
    }
  }
  const size = CRITIC_THRESHOLDS.stairCoreFallback;
  return {
    rect: {
      x: lower.x + lower.w / 2 - size / 2,
      y: lower.y + lower.h / 2 - size / 2,
      w: size,
      h: size,
    },
    source: stair.kind === "elevator" ? "elevator shaft" : "stair core fallback",
  };
}

function stairArrivalOverlap(
  stair: StairDef,
  layout: IsoLayout,
  from: RoomPlacement,
  to: RoomPlacement,
): { aligned: boolean; detail: string } {
  const lower = from.floor <= to.floor ? from : to;
  const upper = from.floor <= to.floor ? to : from;
  const gap = Math.abs(from.floor - to.floor);
  if (gap !== 1) {
    return {
      aligned: false,
      detail: `endpoints are on floors ${from.floor} and ${to.floor} (not consecutive)`,
    };
  }
  const core = stairCoreRect(stair, layout, lower, upper);
  const coreArea = core.rect.w * core.rect.h;
  const arrivalArea = upper.w * upper.h;
  const overlap = rectOverlapArea(core.rect, placementRect(upper));
  const ratio = Math.min(coreArea, arrivalArea) > 0 ? overlap / Math.min(coreArea, arrivalArea) : 0;
  const aligned = ratio >= CRITIC_THRESHOLDS.stairArrivalOverlap - 1e-9;
  const fromLabel = from.floor <= to.floor ? "lower" : "upper";
  return {
    aligned,
    detail:
      `${core.source} ${core.rect.w.toFixed(2)}x${core.rect.h.toFixed(2)} on the ${fromLabel} floor overlaps ` +
      `arrival room "${upper.room.name}" by ${(ratio * 100).toFixed(0)}% ` +
      `(need >= ${(CRITIC_THRESHOLDS.stairArrivalOverlap * 100).toFixed(0)}%)`,
  };
}

// ---------------------------------------------------------------------------
// Room-program / fixture ontology
// ---------------------------------------------------------------------------

type ProgramId =
  | "bathroom"
  | "bedroom"
  | "kitchen"
  | "living"
  | "dining"
  | "study"
  | "library"
  | "classroom"
  | "cafe"
  | "conference"
  | "entry"
  | "hall"
  | "storage"
  | "other";

interface FixtureFamily {
  id: string;
  /** Kinds (from furnitureKit) that unambiguously belong to this family. */
  kinds: string[];
  /** Textual fallback over inferred kind + semanticTag + label. */
  pattern: RegExp;
}

const FIXTURE_FAMILIES: readonly FixtureFamily[] = [
  {
    id: "conference_table",
    kinds: [],
    pattern: /\b(?:conference|meeting|boardroom|board|delegate)\s+table\b/,
  },
  {
    id: "toilet",
    kinds: ["toilet", "wc"],
    pattern: /\b(?:toilet|water closet|wc|privy|lavatory|commode)\b/,
  },
  {
    id: "sink",
    kinds: ["sink", "vanity_sink"],
    pattern: /\b(?:sink|washbasin|wash basin|basin|washstand|wash stand)\b/,
  },
  {
    id: "bed",
    kinds: ["bed_single", "bed_double", "bed_canopy", "crib"],
    pattern: /\b(?:bed|bedstead|bunk|mattress|crib|cradle|bassinet)\b/,
  },
  {
    id: "desk",
    kinds: ["desk", "writing_bureau"],
    pattern: /\b(?:desk|writing bureau|bureau|secretary|escritoire|workstation|work station)\b/,
  },
  {
    id: "board",
    kinds: [],
    pattern: /\b(?:board|blackboard|whiteboard|chalkboard|smart ?board|flip ?chart|easel|projector screen|presentation screen)\b/,
  },
  {
    id: "counter",
    kinds: ["counter", "island"],
    pattern: /\b(?:counter|countertop|counter top|worktop|work top|service counter|counter bar)\b|\bbar\b(?!\s*(?:stool|stools|chair|chairs|table|tables))/,
  },
  {
    id: "cooking",
    kinds: ["stove", "hearth_range"],
    pattern: /\b(?:stove|stovetop|cooktop|hob|oven|range|aga|hearth)\b/,
  },
  {
    id: "fridge",
    kinds: ["fridge", "icebox"],
    pattern: /\b(?:fridge|refrigerator|freezer|icebox|ice box)\b/,
  },
  {
    id: "table",
    kinds: ["dining_table", "round_table"],
    pattern: /\b(?:dining table|banquet table|round table|conference table|meeting table|boardroom table)\b/,
  },
  {
    id: "seating",
    kinds: ["sofa", "armchair", "wingback", "bench", "chaise_daybed", "dining_chair", "stool"],
    pattern: /\b(?:sofa|couch|settee|armchair|wingback|bench|pew|daybed|chaise)\b/,
  },
  {
    id: "bookshelf",
    kinds: ["bookshelf"],
    pattern: /\b(?:bookshelf|book shelf|bookcase|book case)\b/,
  },
];

const FIXTURE_FAMILY_BY_ID = new Map(FIXTURE_FAMILIES.map((family) => [family.id, family]));

function safeFurnitureKind(anchor: AnchorDef): string {
  try {
    return inferFurnitureKind(anchor);
  } catch {
    return "";
  }
}

function anchorTagText(anchor: AnchorDef): string {
  return normalizeText(
    `${safeFurnitureKind(anchor)} ${anchor.semanticTag ?? ""} ${anchor.label ?? ""} ${anchor.furnitureKind ?? ""}`,
  );
}

/** Strictly the raw contract for `expect.requiredFixtures`. */
function rawAnchorText(anchor: AnchorDef): string {
  return normalizeText(`${anchor.semanticTag ?? ""} ${anchor.label ?? ""}`);
}

/**
 * General fixture vocabulary equivalence for expect tokens, so a brief that
 * asks for a "sink" is satisfied by a "Basin" anchor and "shelving" satisfies
 * "shelf". These are language synonyms, not archetype rules.
 */
const FIXTURE_TOKEN_ALIASES: Record<string, string[]> = {
  sink: ["sink", "basin", "lavatory", "washbasin"],
  basin: ["basin", "sink"],
  chair: ["chair", "stool", "bench", "seat", "armchair"],
  fume: ["fume", "fume cupboard", "extraction"],
  stool: ["stool", "chair"],
  bench: ["bench", "seat", "stool", "booth"],
  table: ["table", "desk", "bench", "workbench", "couch"],
  desk: ["desk", "table", "counter", "till"],
  counter: ["counter", "worktop", "till", "kitchenette", "island", "cabinet"],
  shelf: ["shelf", "shelving", "bookcase", "rack", "racking"],
  rack: ["rack", "racking", "shelf", "shelving"],
  stove: ["stove", "range", "oven", "cooktop", "griddle", "fryer"],
  oven: ["oven", "range", "stove", "cooktop"],
  fridge: ["fridge", "refrigerator", "icebox", "freezer"],
  machine: ["machine", "terminal", "kiosk", "gate"],
  board: ["board", "whiteboard", "chalkboard"],
  display: ["display", "case", "vitrine"],
  booth: ["booth", "banquette", "bench"],
  tub: ["tub", "bath", "bathtub"],
  shower: ["shower"],
  bed: ["bed", "cot", "bunk"],
  locker: ["locker"],
  plinth: ["plinth", "pedestal"],
  partition: ["partition", "screen", "divider"],
  coat: ["coat", "cloak", "hall stand"],
  mirror: ["mirror", "looking glass"],
  mall: ["mall"],
  showerhead: ["shower"],
};

function fixtureTokenMatches(haystack: string, token: string): boolean {
  const needle = normalizeText(token);
  if (!needle) return true;
  const aliases = FIXTURE_TOKEN_ALIASES[needle] ?? [needle];
  return aliases.some((alias) => haystack.includes(normalizeText(alias)));
}

function anchorMatchesFamily(anchor: AnchorDef, familyId: string): boolean {
  const family = FIXTURE_FAMILY_BY_ID.get(familyId);
  if (!family) return false;
  if (family.kinds.includes(safeFurnitureKind(anchor))) return true;
  return family.pattern.test(anchorTagText(anchor));
}

interface ProgramRequirement {
  family: string;
  label: string;
  severity: "warning" | "error";
}

interface ProgramRule {
  required: ProgramRequirement[];
  forbidden: { family: string; label: string }[];
}

const WARN = "warning" as const;
const ERR = "error" as const;

const PROGRAM_RULES: Record<ProgramId, ProgramRule> = {
  bathroom: {
    required: [
      { family: "toilet", label: "a toilet", severity: WARN },
      { family: "sink", label: "a sink", severity: WARN },
    ],
    forbidden: [
      { family: "table", label: "a dining/conference table" },
      { family: "bed", label: "a bed" },
    ],
  },
  bedroom: {
    required: [{ family: "bed", label: "a bed", severity: WARN }],
    forbidden: [],
  },
  kitchen: {
    required: [
      { family: "cooking", label: "a cooking appliance (stove/range/hearth)", severity: WARN },
      { family: "counter", label: "a counter/worktop", severity: WARN },
    ],
    forbidden: [{ family: "bed", label: "a bed" }],
  },
  living: {
    required: [{ family: "seating", label: "seating (sofa/armchair/bench)", severity: WARN }],
    forbidden: [],
  },
  dining: {
    required: [{ family: "table", label: "a dining table", severity: WARN }],
    forbidden: [],
  },
  study: {
    required: [{ family: "desk", label: "a desk", severity: WARN }],
    forbidden: [],
  },
  library: {
    required: [{ family: "bookshelf", label: "a bookshelf", severity: WARN }],
    forbidden: [],
  },
  classroom: {
    required: [
      { family: "desk", label: "desks", severity: WARN },
      { family: "board", label: "a board", severity: WARN },
    ],
    forbidden: [{ family: "bed", label: "a bed" }],
  },
  cafe: {
    required: [{ family: "counter", label: "a service counter", severity: WARN }],
    forbidden: [{ family: "bed", label: "a bed" }],
  },
  conference: {
    required: [
      { family: "table", label: "a conference table", severity: WARN },
      { family: "seating", label: "chairs/seating", severity: WARN },
    ],
    forbidden: [{ family: "bed", label: "a bed" }],
  },
  entry: { required: [], forbidden: [] },
  hall: { required: [], forbidden: [] },
  storage: { required: [], forbidden: [] },
  other: { required: [], forbidden: [] },
};

const PROGRAM_PATTERNS: ReadonlyArray<{ id: ProgramId; pattern: RegExp }> = [
  // More specific named programs first; room role is the fallback below.
  {
    id: "classroom",
    pattern: /\b(?:classroom|class room|schoolroom|lecture hall|lecture room|seminar room|training room|teaching room)\b/,
  },
  {
    id: "cafe",
    pattern: /\b(?:caf[eé]|cafe|coffee shop|coffee house|coffee bar|tea room|tea house|bistro|patisserie|bakery|espresso bar)\b/,
  },
  {
    id: "conference",
    pattern: /\b(?:conference|meeting room|boardroom|board room|briefing room|war room)\b/,
  },
  { id: "library", pattern: /\b(?:library|reading room|book room|archive)\b/ },
  {
    id: "bathroom",
    pattern: /\b(?:bath|bathroom|bath room|restroom|washroom|lavatory|toilet|wc|powder room|shower room|ensuite|privy)\b/,
  },
  {
    id: "bedroom",
    pattern: /\b(?:bedroom|bed room|bedchamber|bed chamber|guest room|master bedroom|nursery|dormitory|dorm|sleeping nook|sleeping area|sleeping quarters|bunk room)\b/,
  },
  {
    id: "kitchen",
    pattern: /\b(?:kitchen|kitchenette|scullery|galley|cook room|cookhouse|cook house)\b/,
  },
  {
    id: "study",
    pattern: /\b(?:study|office|work room|workroom|workspace|home office|den)\b/,
  },
  {
    id: "dining",
    pattern: /\b(?:dining|breakfast|mess room|banquet)\b/,
  },
  {
    id: "living",
    pattern: /\b(?:living|lounge|sitting room|parlor|parlour|great room|family room|drawing room|salon)\b/,
  },
  { id: "entry", pattern: /\b(?:entry|entrance|foyer|vestibule|reception)\b/ },
  {
    id: "hall",
    pattern: /\b(?:hall|corridor|passage|landing|gallery|stair hall|stairway)\b/,
  },
  {
    id: "storage",
    pattern: /\b(?:storage|store room|storeroom|closet|cloakroom|pantry|larder|cellar|attic|garret|box room)\b/,
  },
];

function detectProgram(room: RoomDef): ProgramId {
  const name = normalizeText(room.name ?? "");
  for (const rule of PROGRAM_PATTERNS) if (rule.pattern.test(name)) return rule.id;
  switch (room.role) {
    case "bath":
      return "bathroom";
    case "sleep":
      return "bedroom";
    case "kitchen":
      return "kitchen";
    case "study":
      return "study";
    case "living":
      return "living";
    case "dining":
      return "dining";
    case "entry":
      return "entry";
    case "hall":
      return "hall";
    case "storage":
      return "storage";
    default:
      return "other";
  }
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Regex fragments from briefs are trusted-but-may-be-malformed; never throw. */
function safePattern(pattern: string): RegExp {
  try {
    return new RegExp(pattern, "i");
  } catch {
    return new RegExp(escapeRegExp(pattern), "i");
  }
}

/** Lower is safer for a new circulation connection. */
function circulationRank(room: RoomDef): number {
  if (isSpineRoom(room)) return 0;
  const zone = inferRoomZone(room);
  if (zone === "public" || zone === "outdoor") return 1;
  if (zone === "service") return 2;
  return 3;
}

// ---------------------------------------------------------------------------
// The scorer
// ---------------------------------------------------------------------------

function buildReport(
  variant: VariantDef,
  layout: IsoLayout,
  instances: FurnitureInstance[],
  audit: FurnitureAudit,
  archetypeId: string,
  expect: BriefDef["expect"] | undefined,
): CriticReport {
  const violations: Violation[] = [];
  const add = (
    code: FailureTag,
    category: RootCauseTag,
    severity: "error" | "warning",
    message: string,
    target?: string,
  ): void => {
    violations.push(
      target !== undefined ? { code, category, severity, target, message } : { code, category, severity, message },
    );
  };

  const placed = layout.rooms;
  const placedById = new Map<string, RoomPlacement>();
  for (const placement of placed) {
    if (!placedById.has(placement.room.id)) placedById.set(placement.room.id, placement);
  }
  const anchorsByRoom = new Map<string, AnchorDef[]>();
  for (const anchor of variant.anchors) {
    const list = anchorsByRoom.get(anchor.roomId) ?? [];
    list.push(anchor);
    anchorsByRoom.set(anchor.roomId, list);
  }

  const metrics = zeroMetrics();
  metrics.rooms = variant.rooms.length;
  metrics.floors = layout.floors.length;
  metrics.furniture = instances.length;

  // Duplicate room ids make the room graph ambiguous; report instead of crash.
  const seenRoomIds = new Set<string>();
  for (const room of variant.rooms) {
    if (seenRoomIds.has(room.id)) {
      add("other", "GEOMETRY", "error", `Duplicate room id "${room.id}" makes room geometry and connectivity ambiguous.`, room.id);
    }
    seenRoomIds.add(room.id);
  }

  if (placed.length === 0) {
    add("other", "GEOMETRY", "error", "Variant contains no placed rooms; the interior has no usable floor plan.", variant.id || undefined);
  }

  // --- Room overlaps (solved geometry) -------------------------------------
  for (const [, rooms] of groupByFloor(placed)) {
    for (let i = 0; i < rooms.length; i += 1) {
      for (let j = i + 1; j < rooms.length; j += 1) {
        const left = rooms[i]!;
        const right = rooms[j]!;
        const area = rectOverlapArea(placementRect(left), placementRect(right));
        if (area > 1e-4) {
          metrics.overlapPairs += 1;
          add(
            "room_overlap",
            "GEOMETRY",
            "error",
            `Rooms "${left.room.name}" and "${right.room.name}" overlap by ${area.toFixed(2)} square units on floor ${left.floor}.`,
            `${left.room.id}|${right.room.id}`,
          );
        }
      }
    }
  }
  // The solver snapped a raw manual offset that overlapped another room. The
  // rendered plan is clear, but the authored layout still contains an overlap.
  for (const warning of layout.warnings) {
    if (warning.code !== "MANUAL_OVERLAP") continue;
    const room = placedById.get(warning.roomId)?.room ?? variant.rooms.find((candidate) => candidate.id === warning.roomId);
    metrics.overlapPairs += 1;
    add(
      "room_overlap",
      "GEOMETRY",
      "error",
      `Manual layout offset for ${room ? `"${room.name}"` : "a room"} overlaps another room; the solver snapped it to a clear seat.`,
      warning.roomId,
    );
  }

  // --- Absurd aspect ratios ------------------------------------------------
  let maxAspect = 0;
  for (const placement of placed) {
    const shortSide = Math.max(0.0001, Math.min(placement.w, placement.h));
    const aspect = Math.max(placement.w, placement.h) / shortSide;
    maxAspect = Math.max(maxAspect, aspect);
    const circulation = isSpineRoom(placement.room);
    const limit = circulation
      ? CRITIC_THRESHOLDS.circulationMaxAspect
      : CRITIC_THRESHOLDS.roomMaxAspect;
    if (aspect > limit + 1e-9) {
      add(
        "absurd_aspect",
        "GEOMETRY",
        "warning",
        `Room "${placement.room.name}" is ${placement.w}x${placement.h} (aspect ${aspect.toFixed(2)}:1), beyond the ${limit}:1 limit for ${circulation ? "a corridor/hall" : "a habitable room"}.`,
        placement.room.id,
      );
    }
  }
  metrics.maxAspect = round(maxAspect, 2);

  // --- Doors: missing entry / invalid vertical / not on a shared wall ------
  const entryByRole = placed.find((placement) => placement.room.role === "entry");
  const entryByName = placed.find((placement) =>
    /\b(?:entry|entrance|foyer|vestibule|reception)\b/i.test(placement.room.name),
  );
  const entry = entryByRole ?? entryByName ?? null;
  if (!entry) {
    add(
      "door_missing",
      "GEOMETRY",
      "error",
      "No entry room exists (role 'entry' or name entry/entrance/foyer/vestibule); the plan has no marked entrance.",
      "entry",
    );
  }

  for (const door of variant.doors) {
    if (door.exterior) {
      if (door.bRoomId && door.bRoomId !== "__exterior__" && !placedById.has(door.bRoomId)) {
        add(
          "door_missing",
          "GEOMETRY",
          "warning",
          `Exterior door "${door.id}" references missing inside room "${door.bRoomId}".`,
          door.id,
        );
      }
      continue;
    }
    const a = placedById.get(door.aRoomId);
    const b = placedById.get(door.bRoomId);
    if (!a || !b) {
      add(
        "door_missing",
        "GEOMETRY",
        "warning",
        `Door "${door.id}" references a room that does not exist (${door.aRoomId} / ${door.bRoomId}).`,
        door.id,
      );
      continue;
    }
    if (a.floor !== b.floor) {
      add(
        "door_missing",
        "GEOMETRY",
        "warning",
        `Door "${door.id}" joins rooms on different floors (${a.floor} and ${b.floor}); vertical travel belongs to stairs/elevators.`,
        door.id,
      );
      continue;
    }
    if (!sharedWall(a, b)) {
      add(
        "door_missing",
        "GEOMETRY",
        "error",
        `Door "${door.id}" between "${a.room.name}" and "${b.room.name}" is not on a shared wall; it cannot be a real opening (rooms are at ${a.x},${a.y} ${a.w}x${a.h} and ${b.x},${b.y} ${b.w}x${b.h}).`,
        door.id,
      );
    }
  }

  // --- Connectivity and circulation spine ----------------------------------
  const adjacency = buildRoomGraph(variant, placedById);
  const root = entry ?? placed[0] ?? null;
  let reachable: Set<string> | null = null;
  if (root) {
    reachable = reachableFrom(root.room.id, adjacency);
    for (const placement of placed) {
      if (reachable.has(placement.room.id)) continue;
      metrics.disconnnectedRooms += 1;
      add(
        "disconnected_room",
        "GEOMETRY",
        "error",
        `Room "${placement.room.name}" (floor ${placement.floor}) cannot be reached from entry "${root.room.name}" by walkable doors, satisfied links, or stairs/elevators.`,
        placement.room.id,
      );
    }
    if (entry && placed.length > 1 && (adjacency.get(entry.room.id)?.size ?? 0) === 0) {
      add(
        "door_missing",
        "GEOMETRY",
        "error",
        `Entry room "${entry.room.name}" has no walkable door, link, or stair to any other room.`,
        entry.room.id,
      );
    }
  }

  if (root && reachable) {
    // Safe spine walk: the entry reaches public/circulation/outdoor rooms, and
    // those safe rooms may continue the walk. Private/service rooms are
    // reachable leaves, never corridors to other rooms.
    const safeZones = new Set(["public", "circulation", "outdoor"]);
    const served = new Set<string>([root.room.id]);
    const queue = [root.room.id];
    for (let head = 0; head < queue.length; head += 1) {
      const currentId = queue[head]!;
      const currentRoom = placedById.get(currentId)?.room;
      const isRoot = currentId === root.room.id;
      const canExpand = isRoot || (currentRoom ? safeZones.has(inferRoomZone(currentRoom)) : false);
      if (!canExpand) continue;
      for (const neighbor of adjacency.get(currentId) ?? []) {
        if (served.has(neighbor)) continue;
        served.add(neighbor);
        queue.push(neighbor);
      }
    }
    for (const placement of placed) {
      const roomId = placement.room.id;
      if (served.has(roomId)) continue;
      if (!reachable.has(roomId)) continue; // already reported as disconnected
      const zone = inferRoomZone(placement.room);
      // Pantry-through-kitchen is normal service flow; only private rooms and
      // secondary circulation rooms demand a safe public/circulation spine.
      if (zone !== "private" && zone !== "circulation") continue;
      add(
        "missing_spine",
        "GEOMETRY",
        "error",
        `Room "${placement.room.name}" (${zone}) is reachable only through private/service rooms; no safe entry → circulation/public spine reaches it.`,
        roomId,
      );
    }
  }

  // --- Multi-floor stair/elevator stack alignment --------------------------
  for (const stair of variant.stairs) {
    if (stair.kind !== "stairs" && stair.kind !== "elevator") continue;
    if (stair.locked) continue;
    const from = placedById.get(stair.fromRoomId);
    const to = placedById.get(stair.toRoomId);
    if (!from || !to) {
      add(
        "other",
        "GEOMETRY",
        "warning",
        `Stair/elevator "${stair.id}" references missing endpoint room(s) (${stair.fromRoomId} → ${stair.toRoomId}); alignment cannot be verified.`,
        stair.id,
      );
      continue;
    }
    if (from.floor === to.floor) continue; // not a vertical run
    if (isStairBannedRoom(from.room) || isStairBannedRoom(to.room)) {
      add(
        "stair_placement",
        "GEOMETRY",
        "error",
        `Stair/elevator "${stair.id}" connects a banned room (kitchen/bath/sleep/study/office) on floor ${from.floor} or ${to.floor}; stairs must sit in a dedicated core/lobby/hall, never a wet, private or work room.`,
        stair.id,
      );
    }
    const stairWedge = layout.wedges.find((candidate) => candidate.stairId === stair.id);
    if (stairWedge && isSpineRoom(from.room)) {
      const elongated = from.w >= from.h * 2 || from.h >= from.w * 2;
      const centeredAcrossSpine =
        elongated &&
        Math.abs(stairWedge.x + stairWedge.w / 2 - (from.x + from.w / 2)) < 0.25 &&
        Math.abs(stairWedge.y + stairWedge.d / 2 - (from.y + from.h / 2)) < 0.25;
      if (centeredAcrossSpine) {
        add(
          "stair_placement",
          "GEOMETRY",
          "error",
          `Stair "${stair.id}" is centered across the through-corridor spine "${from.room.name}", blocking the passage; attach it to an end/perimeter wall instead.`,
          stair.id,
        );
      }
    }
    metrics.stairPairs += 1;
    const check = stairArrivalOverlap(stair, layout, from, to);
    if (!check.aligned) {
      metrics.misalignedStairs += 1;
      add(
        "stair_misaligned",
        "GEOMETRY",
        "error",
        `Stair/elevator "${stair.id}" (${stair.kind}) between "${from.room.name}" (floor ${from.floor}) and "${to.room.name}" (floor ${to.floor}) is misaligned: ${check.detail}.`,
        stair.id,
      );
    }
  }

  // --- Windows on interior-only walls --------------------------------------
  const segmentsByRoom = buildExteriorSegmentMap(placed);
  for (const window of variant.windows ?? []) {
    const room = placedById.get(window.roomId);
    if (!room) {
      metrics.interiorWindows += 1;
      add(
        "window_on_interior_wall",
        "GEOMETRY",
        "warning",
        `Window "${window.id}" references missing room "${window.roomId}"; it cannot be an exterior window.`,
        window.id,
      );
      continue;
    }
    if (!windowIsExterior(room, window, segmentsByRoom)) {
      metrics.interiorWindows += 1;
      add(
        "window_on_interior_wall",
        "GEOMETRY",
        "error",
        `Window "${window.id}" on the ${window.wall} wall of "${room.room.name}" is not on an exterior wall (interior/shared partition); resolveWindows would drop it.`,
        window.id,
      );
    }
  }
  metrics.windowSeats = layout.windows.length;

  // --- Furniture audit issues ----------------------------------------------
  for (const issue of audit.issues) {
    const roomName = placedById.get(issue.roomId)?.room.name ?? issue.roomId;
    switch (issue.code) {
      case "FURNITURE_OVERLAP":
        add(
          "furniture_overlap",
          "GEOMETRY",
          issue.severity === "warning" ? "warning" : "error",
          `Furniture overlap in "${roomName}": ${issue.message}`,
          issue.anchorId || issue.roomId,
        );
        break;
      case "OUTSIDE_ROOM":
        add(
          "other",
          "GEOMETRY",
          "error",
          `Furniture "${issue.label}" leaves room "${roomName}": ${issue.message}`,
          issue.anchorId || issue.roomId,
        );
        break;
      case "STAIR_CLEARANCE":
        add(
          "other",
          "GEOMETRY",
          issue.severity === "warning" ? "warning" : "error",
          `Furniture "${issue.label}" blocks a stair clearance in "${roomName}": ${issue.message}`,
          issue.anchorId || issue.roomId,
        );
        break;
      case "UNDERSTAIR_OUTSIDE_WEDGE":
        add(
          "other",
          "GEOMETRY",
          "error",
          `Under-stair furniture "${issue.label}" is outside its wedge in "${roomName}": ${issue.message}`,
          issue.anchorId || issue.roomId,
        );
        break;
      case "FURNITURE_SKIPPED":
        add(
          "unfurnished",
          "GEOMETRY",
          "warning",
          `No clear floor area remained for "${issue.label}" in "${roomName}"; its anchor was skipped.`,
          issue.anchorId || issue.roomId,
        );
        break;
      case "ROOM_PATH_BLOCKED":
        add(
          "door_blocked",
          "GEOMETRY",
          issue.severity === "warning" ? "warning" : "error",
          `Furniture blocks the walk from the room centre to a door in "${roomName}": ${issue.message}`,
          issue.roomId,
        );
        break;
      case "DOOR_CLEARANCE":
      case "WALL_SNAP":
        // Handled below with slightly broader rules (placement:"wall" anchors,
        // and an explicit doorway clearance radius), so skip the duplicate.
        break;
    }
  }

  // Expected wall-snapped pieces (kit wallSnap or explicit placement:"wall").
  const anchorById = new Map<string, AnchorDef>();
  for (const anchor of variant.anchors) if (!anchorById.has(anchor.id)) anchorById.set(anchor.id, anchor);
  for (const instance of instances) {
    const anchor = anchorById.get(instance.anchorId);
    const expectsWall = instance.spec.wallSnap || anchor?.placement === "wall";
    if (!expectsWall || instance.underStair) continue;
    const room = instance.room;
    const gap = Math.min(
      Math.abs(instance.x - instance.w / 2 - room.x),
      Math.abs(instance.x + instance.w / 2 - (room.x + room.w)),
      Math.abs(instance.y - instance.d / 2 - room.y),
      Math.abs(instance.y + instance.d / 2 - (room.y + room.h)),
    );
    if (gap > CRITIC_THRESHOLDS.wallSnapGap + 1e-9) {
      add(
        "floating_desk",
        "GEOMETRY",
        "warning",
        `Wall-snapped "${instance.label}" sits ${gap.toFixed(2)} units from the nearest wall in "${room.room.name}" (expected <= ${CRITIC_THRESHOLDS.wallSnapGap}).`,
        instance.anchorId || room.room.id,
      );
    }
  }

  // Doorway clearance: a square of side max(0.9, opening width) centered on
  // the opening, i.e. a clearance radius of side/2. This matches the solver's
  // door reservation and adds the radius explicitly for critics/consumers.
  const blockedDoorIds = new Set<string>();
  for (const door of layout.doors) {
    const floor = placedById.get(door.aId)?.floor ?? 0;
    const side = Math.max(CRITIC_THRESHOLDS.doorClearanceMinSide, door.width);
    const half = side / 2;
    let blockerCount = 0;
    let firstBlocker = "";
    for (const instance of instances) {
      if (instance.floor !== floor) continue;
      if (
        rectsOverlap(
          instance.x - instance.w / 2,
          instance.y - instance.d / 2,
          instance.x + instance.w / 2,
          instance.y + instance.d / 2,
          door.center.x - half,
          door.center.y - half,
          door.center.x + half,
          door.center.y + half,
        )
      ) {
        blockerCount += 1;
        if (!firstBlocker) firstBlocker = instance.label;
      }
    }
    if (blockerCount > 0 && !blockedDoorIds.has(door.door.id)) {
      blockedDoorIds.add(door.door.id);
      metrics.blockedDoors += 1;
      add(
        "door_blocked",
        "GEOMETRY",
        "error",
        `Door "${door.door.id}" at (${door.center.x.toFixed(2)},${door.center.y.toFixed(2)}) has its ${side.toFixed(2)}-unit doorway clearance (radius ${half.toFixed(2)}) blocked by ${blockerCount} prop(s), first "${firstBlocker}".`,
        door.door.id,
      );
    }
  }

  // --- Empty rooms and the semantic room↔fixture ontology ------------------
  for (const room of variant.rooms) {
    const roomAnchors = anchorsByRoom.get(room.id) ?? [];
    if (roomAnchors.length === 0) {
      metrics.emptyRooms += 1;
      add(
        "empty_room",
        "SEMANTIC",
        "warning",
        `Room "${room.name}" has no furniture anchors; the room reads as an empty box.`,
        room.id,
      );
    }
    const program = detectProgram(room);
    const rule = PROGRAM_RULES[program];
    for (const requirement of rule.required) {
      if (roomAnchors.some((anchor) => anchorMatchesFamily(anchor, requirement.family))) continue;
      add(
        "missing_fixture",
        "SEMANTIC",
        requirement.severity,
        `Room "${room.name}" (${program}) is missing ${requirement.label}; no anchor resolves to the ${requirement.family} family.`,
        room.id,
      );
    }
    for (const forbidden of rule.forbidden) {
      for (const anchor of roomAnchors) {
        if (!anchorMatchesFamily(anchor, forbidden.family)) continue;
        add(
          "wrong_fixture",
          "SEMANTIC",
          "error",
          `Room "${room.name}" (${program}) contains ${forbidden.label} anchor "${anchor.label}" (${anchor.id}); that fixture family is forbidden here.`,
          room.id,
        );
      }
    }
  }
  if (variant.rooms.length > 0 && variant.anchors.length === 0) {
    add(
      "unfurnished",
      "SEMANTIC",
      "warning",
      "Variant has no furniture anchors at all; the whole interior is unfurnished.",
      variant.id || undefined,
    );
  }

  // --- Explicit brief expectations (matrix-author's contract) --------------
  if (expect) {
    const requiredRoomPatterns = Array.isArray(expect.rooms)
      ? expect.rooms.filter((pattern): pattern is string => typeof pattern === "string" && pattern.length > 0)
      : [];
    for (const pattern of requiredRoomPatterns) {
      const regex = safePattern(pattern);
      if (variant.rooms.some((room) => regex.test(room.name))) continue;
      add(
        "missing_fixture",
        "SEMANTIC",
        "error",
        `Required room matching /${pattern}/ is missing from the room names.`,
        pattern,
      );
    }

    const forbiddenRoomPatterns = Array.isArray(expect.forbiddenRooms)
      ? expect.forbiddenRooms.filter((pattern): pattern is string => typeof pattern === "string" && pattern.length > 0)
      : [];
    for (const pattern of forbiddenRoomPatterns) {
      const regex = safePattern(pattern);
      for (const room of variant.rooms) {
        if (!regex.test(room.name)) continue;
        add(
          "wrong_fixture",
          "SEMANTIC",
          "error",
          `Forbidden room matching /${pattern}/ is present: "${room.name}".`,
          room.id,
        );
      }
    }

    if (isLoose(expect.requiredFixtures)) {
      for (const [pattern, rawTokens] of Object.entries(expect.requiredFixtures)) {
        if (!Array.isArray(rawTokens)) continue;
        const tokens = rawTokens.filter(
          (token): token is string => typeof token === "string" && token.trim().length > 0,
        );
        const regex = safePattern(pattern);
        const matchingRooms = variant.rooms.filter((room) => regex.test(room.name));
        if (matchingRooms.length === 0) {
          add(
            "missing_fixture",
            "SEMANTIC",
            "error",
            `Required-fixtures pattern /${pattern}/ matches no room name.`,
            pattern,
          );
          continue;
        }
        // The contract is key-level, not per room: the union of anchors in
        // ALL rooms matched by the regex supplies the tokens. A pattern such
        // as "counter|serve|till" may match both "Counter hall" and "Cafe
        // seating and service counter"; the cafe's "Service counter" anchor
        // satisfies "counter" for the key. Emit one violation for the key if
        // the union is missing any token.
        const matchingAnchors = matchingRooms.flatMap((room) => anchorsByRoom.get(room.id) ?? []);
        const haystack = matchingAnchors.map(rawAnchorText).join(" | ");
        const missingTokens: string[] = [];
        for (const token of tokens) {
          if (!fixtureTokenMatches(haystack, token)) missingTokens.push(token);
        }
        if (missingTokens.length > 0) {
          const roomList = matchingRooms
            .map((room) => `"${room.name}" (#${room.id})`)
            .join(", ");
          add(
            "missing_fixture",
            "SEMANTIC",
            "error",
            `Required fixture token(s) ${missingTokens.map((token) => `"${token}"`).join(", ")} are absent from the anchor semanticTag/label union of all rooms matching /${pattern}/ (${roomList}).`,
            pattern,
          );
        }
      }
    }
  }

  // --- Dead space -----------------------------------------------------------
  const deadSpacePct = computeDeadSpacePct(placed, instances);
  metrics.deadSpacePct = round(deadSpacePct, 2);
  if (deadSpacePct > CRITIC_THRESHOLDS.deadSpaceErrorPct) {
    add(
      "dead_space",
      "GEOMETRY",
      "error",
      `${deadSpacePct.toFixed(1)}% of the built bounding footprint is empty (threshold ${CRITIC_THRESHOLDS.deadSpaceErrorPct}% for error, ${CRITIC_THRESHOLDS.deadSpaceWarnPct}% for warning).`,
      variant.id || undefined,
    );
  } else if (deadSpacePct > CRITIC_THRESHOLDS.deadSpaceWarnPct) {
    add(
      "dead_space",
      "GEOMETRY",
      "warning",
      `${deadSpacePct.toFixed(1)}% of the built bounding footprint is not covered by rooms or furniture (warning above ${CRITIC_THRESHOLDS.deadSpaceWarnPct}%).`,
      variant.id || undefined,
    );
  }

  // Sort errors first, then deterministically by code/target/message.
  violations.sort((a, b) => {
    if (a.severity !== b.severity) return a.severity === "error" ? -1 : 1;
    return (
      a.code.localeCompare(b.code) ||
      (a.target ?? "").localeCompare(b.target ?? "") ||
      a.message.localeCompare(b.message)
    );
  });

  const scores = scoreViolations(violations);
  return {
    archetypeId,
    qualityScore: scores.qualityScore,
    hardErrors: scores.hardErrors,
    softWarnings: scores.softWarnings,
    structurallyValid: scores.structurallyValid,
    structuralScore: scores.structuralScore,
    softPenalty: scores.softPenalty,
    hardFailureTags: scores.hardFailureTags,
    softFailureTags: scores.softFailureTags,
    violations,
    failureTags: scores.failureTags,
    categoryTags: scores.categoryTags,
    p10Flags: scores.p10Flags,
    metrics,
  };
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Compute the full solver layout and furniture resolution, then score it.
 * Never throws: malformed variants produce an `other` violation report.
 */
export function layoutAndCritique(
  variant: VariantDef,
  opts: CriticOptions = {},
): LayoutCritique {
  const archetypeId =
    typeof opts.archetypeId === "string" && opts.archetypeId
      ? opts.archetypeId
      : typeof (variant as unknown as Loose | undefined)?.id === "string"
        ? String((variant as unknown as Loose).id)
        : "unknown";
  try {
    const safe = normalizeVariant(variant);
    const layout = layoutVariant(safe);
    const instances = resolveFurnitureInstances(layout);
    const audit = auditFurnitureLayout(layout, instances);
    const report = buildReport(safe, layout, instances, audit, archetypeId, opts.expect);
    return { report, layout, instances, audit };
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    return {
      report: fallbackReport(archetypeId, `Critic could not evaluate variant geometry: ${detail}`),
      layout: emptyLayout(),
      instances: [],
      audit: emptyAudit(),
    };
  }
}

/**
 * ZERO-LLM deterministic quality score (0..100, higher is healthier).
 * The required public entry point. Never throws.
 */
export function evaluateInteriorQuality(
  variant: VariantDef,
  opts: CriticOptions = {},
): CriticReport {
  return layoutAndCritique(variant, opts).report;
}

/**
 * Conservative deterministic repairs for the geometry issues that can be
 * fixed without moving rooms or changing the room program:
 *
 * 1. Drop explicit windows that are not on an exterior wall (the solver's
 *    `resolveWindows` would drop them anyway; removing them also lets the
 *    deterministic auto-window pass fill the room).
 * 2. Drop manual offsets the solver already refused as overlapping
 *    (`MANUAL_OVERLAP`).
 * 3. Across a real shared wall, add a door from a room that is disconnected
 *    or has only an unsafe private/service route to a circulation/public
 *    neighbour, but only when a re-evaluation shows the target violation is
 *    gone and no new geometry error was introduced.
 *
 * Stairs are not snapped, rooms are not moved, and bad doors are not rewired:
 * those need topology or offset changes we cannot prove safe here. Such
 * skips are recorded in `actions`.
 */
export function healInteriorVariant(variant: VariantDef): HealResult {
  const actions: string[] = [];
  let working: VariantDef;
  try {
    working = structuredClone(variant);
  } catch {
    return { variant, actions: ["no-op: variant could not be cloned safely"] };
  }
  if (!isLoose(working)) {
    return { variant, actions: ["no-op: variant is not an object"] };
  }
  if (
    !Array.isArray(working.rooms) ||
    !Array.isArray(working.anchors) ||
    !Array.isArray(working.doors) ||
    !Array.isArray(working.stairs)
  ) {
    return {
      variant: working,
      actions: ["no-op: variant is missing one or more required arrays (rooms/anchors/doors/stairs)"],
    };
  }

  try {
    // 1. Remove windows whose wall is not exterior in the solved plan.
    if (Array.isArray(working.windows) && working.windows.length > 0) {
      let layout: IsoLayout | null = null;
      try {
        layout = layoutVariant(working);
      } catch {
        layout = null;
      }
      if (layout) {
        const segmentsByRoom = buildExteriorSegmentMap(layout.rooms);
        const kept: WindowDef[] = [];
        for (const window of working.windows) {
          const room = layout.rooms.find((placement) => placement.room.id === window.roomId);
          if (room && windowIsExterior(room, window, segmentsByRoom)) {
            kept.push(window);
            continue;
          }
          actions.push(
            `removed window "${window.id}" from "${room?.room.name ?? window.roomId}": its wall is not exterior`,
          );
        }
        if (kept.length !== working.windows.length) working.windows = kept;
      }
    }

    // 2. Drop manual offsets the solver already snapped away from a collision.
    for (let pass = 0; pass < working.rooms.length + 1; pass += 1) {
      let layout: IsoLayout;
      try {
        layout = layoutVariant(working);
      } catch {
        break;
      }
      const colliding = layout.warnings.filter((warning) => warning.code === "MANUAL_OVERLAP");
      if (colliding.length === 0) break;
      let changed = false;
      for (const warning of colliding) {
        const room = working.rooms.find((candidate) => candidate.id === warning.roomId);
        if (!room?.manualLayoutOffset) continue;
        delete room.manualLayoutOffset;
        actions.push(
          `removed manualLayoutOffset on "${room.name}": it overlapped another room and the solver had to snap it`,
        );
        changed = true;
      }
      if (!changed) break;
    }

    // 3. Add a safe door across a real shared wall for disconnected or
    //    spine-starved rooms, verified against the full critic.
    const rejectedTargets = new Set<string>();
    const maxPasses = working.rooms.length + 2;
    for (let pass = 0; pass < maxPasses; pass += 1) {
      let current: LayoutCritique;
      try {
        current = layoutAndCritique(working);
      } catch {
        break;
      }
      const targets = current.report.violations.filter(
        (violation) => violation.code === "disconnected_room" || violation.code === "missing_spine",
      );
      if (targets.length === 0) break;
      const baselineErrors = geometryErrorSignature(current.report);
      let accepted = false;

      for (const target of targets) {
        const roomId = target.target;
        if (!roomId) continue;
        const key = `${target.code}:${roomId}`;
        if (rejectedTargets.has(key)) continue;
        const room = working.rooms.find((candidate) => candidate.id === roomId);
        const roomPlacement = current.layout.rooms.find((placement) => placement.room.id === roomId);
        if (!room || !roomPlacement) {
          rejectedTargets.add(key);
          continue;
        }
        const candidates = current.layout.rooms
          .filter(
            (placement) =>
              placement.floor === roomPlacement.floor &&
              placement.room.id !== room.id &&
              sharedWall(roomPlacement, placement) !== null,
          )
          .map((placement) => ({ placement, rank: circulationRank(placement.room) }))
          .filter(({ rank }) => (target.code === "missing_spine" ? rank <= 1 : true))
          .sort(
            (a, b) =>
              a.rank - b.rank ||
              a.placement.room.id.localeCompare(b.placement.room.id),
          );

        for (const { placement: candidate } of candidates) {
          // Never duplicate a door pair; an existing invalid door is a
          // topology problem left for a human/repair pass.
          const alreadyLinked = working.doors.some(
            (door) =>
              (door.aRoomId === room.id && door.bRoomId === candidate.room.id) ||
              (door.bRoomId === room.id && door.aRoomId === candidate.room.id),
          );
          if (alreadyLinked) continue;
          const trial = structuredClone(working);
          const doorId = uniqueHealDoorId(trial.doors);
          trial.doors.push({
            id: doorId,
            aRoomId: candidate.room.id,
            bRoomId: room.id,
            state: "open",
          });
          let trialCritique: LayoutCritique;
          try {
            trialCritique = layoutAndCritique(trial);
          } catch {
            continue;
          }
          const targetGone =
            !trialCritique.report.violations.some(
              (violation) => violation.code === target.code && violation.target === roomId,
            );
          const trialErrors = geometryErrorSignature(trialCritique.report);
          const introducedErrorCode = [...trialErrors.codes].some(
            (code) => !baselineErrors.codes.has(code),
          );
          if (
            targetGone &&
            trialErrors.count <= baselineErrors.count &&
            !introducedErrorCode
          ) {
            working = trial;
            accepted = true;
            actions.push(
              `added circulation door "${doorId}" between "${room.name}" and "${candidate.room.name}" across their shared wall (heals ${target.code})`,
            );
            break;
          }
        }
        if (accepted) break;
        rejectedTargets.add(key);
      }
      if (!accepted) break;
    }
  } catch (error) {
    actions.push(
      `skipped a heal pass after an unexpected error: ${error instanceof Error ? error.message : "unknown"}`,
    );
  }

  // Record the conservative skips so the caller can see what was deliberately
  // left alone.
  try {
    const finalReport = evaluateInteriorQuality(working);
    for (const violation of finalReport.violations) {
      if (violation.code === "stair_misaligned") {
        actions.push(
          `skipped stair alignment for "${violation.target ?? "stair"}": no safe cross-floor snap (room offsets would risk new overlaps)`,
        );
      } else if (violation.code === "disconnected_room" || violation.code === "missing_spine") {
        actions.push(
          `skipped ${violation.code} for "${violation.target ?? "room"}": no safe shared-wall circulation neighbour could be connected without moving rooms`,
        );
      } else if (violation.code === "door_missing" && violation.target && violation.target !== "entry") {
        actions.push(
          `skipped door "${violation.target}": rewiring or moving an invalid opening is not demonstrably safe`,
        );
      } else if (violation.code === "window_on_interior_wall" && violation.target) {
        actions.push(
          `skipped window "${violation.target}": interior wall state could not be healed safely`,
        );
      }
    }
  } catch {
    // Best-effort reporting only; the healed variant is still returned.
  }

  return { variant: working, actions: [...new Set(actions)] };
}

// ---------------------------------------------------------------------------
// Heal helpers
// ---------------------------------------------------------------------------

function geometryErrorSignature(report: CriticReport): { count: number; codes: Set<string> } {
  const codes = new Set<string>();
  let count = 0;
  for (const violation of report.violations) {
    if (violation.category !== "GEOMETRY" || violation.severity !== "error") continue;
    count += 1;
    codes.add(violation.code);
  }
  return { count, codes };
}

function uniqueHealDoorId(doors: DoorDef[]): string {
  const used = new Set(doors.map((door) => door.id));
  for (let index = 1; index < 1_000_000; index += 1) {
    const candidate = `heal_door_${index}`;
    if (!used.has(candidate)) return candidate;
  }
  return "heal_door_overflow";
}
