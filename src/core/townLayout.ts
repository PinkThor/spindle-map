import {
  distancePointToPolyline,
  distancePointToSegment,
  hashString,
  mulberry32,
  pointInPolygon,
  polygonArea,
  polygonBounds,
  polygonCentroid,
  segmentIntersection,
} from "./geometry.ts";
import type {
  DistrictDef,
  DistrictWealth,
  DistrictZone,
  LocationCategory,
  LocationKind,
  LocationPrivacy,
  LocationScale,
  LayoutArchetype,
  ParkDef,
  Point,
  Polygon,
  RiverDef,
  RoadClass,
  RoadNodeDef,
  RoadNodeKind,
  TransitLineDef,
  WorldDef,
  WorldLocationDef,
} from "./schema.ts";
import { DISTRICT_ZONES } from "./schema.ts";

/**
 * Models occasionally invent a district zone ("plaza", "commercial",
 * "dorm_row"). Rejecting the whole world for one bad enum value costs three
 * provider calls, so map the intent onto the closest real zone instead.
 */
const DISTRICT_ZONE_ALIASES: Array<[RegExp, DistrictZone]> = [
  [/river|water|quay|wharf|harbou?r|dock|canal|marina/, "waterfront"],
  [/arena|entertain|nightlife|theat|club|stage/, "entertainment"],
  [/dorm|residen|home|house|apartment|housing/, "residential"],
  [/studio|industr|works|factor|warehouse|yard|plant|production/, "industrial"],
  [/campus|universit|academ|school|college/, "campus"],
  [/civic|municipal|museum|hall|admin|government|library|public/, "civic"],
  [/hill|estate|height|ridge|uptown|manor/, "hillside"],
  [/market|commerc|shop|retail|arcade|bazaar|merchant|store/, "market"],
  [/service|utilit|logistic|depot|maintenance/, "service"],
  [/rural|farm|countr|field|village|orchard/, "rural"],
  [/downtown|central|core|business|financ|office/, "downtown"],
];

export function normalizeDistrictZone(zone: unknown, name: string): DistrictZone {
  const requested = typeof zone === "string" ? zone.trim().toLowerCase() : "";
  if ((DISTRICT_ZONES as readonly string[]).includes(requested)) {
    return requested as DistrictZone;
  }
  const haystack = `${requested} ${name}`.toLowerCase();
  for (const [pattern, mapped] of DISTRICT_ZONE_ALIASES) {
    if (pattern.test(haystack)) return mapped;
  }
  return "mixed";
}

/**
 * Deterministic macro-town layout. This module owns the connected road graph,
 * district inference, waterfront/rail geometry, bridge locking and parcel
 * metadata. It is render-only for legacy worlds: saved coordinates and ids are
 * never mutated unless `repairTownWorld` is called explicitly on a generated
 * world.
 */

export interface TownNode {
  id: string;
  point: Point;
  kind: RoadNodeKind;
  authored: boolean;
  generated: boolean;
}

export interface TownEdge {
  id: string;
  name: string;
  roadId: string;
  roadClass: RoadClass;
  points: Point[];
  nodeIds: string[];
  from: string;
  to: string;
  generated: boolean;
  generatedReason?: "component" | "district" | "deadend" | "access" | "fabric";
  access: boolean;
  locationId?: string;
}

export interface TownGraph {
  nodes: TownNode[];
  edges: TownEdge[];
  mainNodeId: string;
  components: string[][];
  connected: boolean;
  adjacency: Record<string, string[]>;
  connectorEdgeIds: string[];
  unreachableLocationIds: string[];
  unreachableDistrictIds: string[];
}

export interface TownRoadRoute {
  id: string;
  name: string;
  roadClass: RoadClass;
  points: Point[];
  access: boolean;
  generated: boolean;
  locationId?: string;
}

export interface TownDistrict {
  id: string;
  name: string;
  polygon: Polygon;
  centroid: Point;
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
  area: number;
  zone: DistrictZone;
  wealth: DistrictWealth;
  elevation: 0 | 1 | 2;
  adjacency: string[];
  wash: string;
  contourRings: Polygon[];
  labelPoint: Point;
}

export interface TownRiver {
  id: string;
  name: string;
  width: RiverDef["width"];
  halfWidth: number;
  rawPoints: Point[];
  points: Point[];
  waterfront: string;
}

export interface TownRailTie {
  point: Point;
  angle: number;
}

export interface TownRail {
  id: string;
  name: string;
  points: Point[];
  ties: TownRailTie[];
}

export interface TownBridge {
  id: string;
  kind: "road" | "rail";
  point: Point;
  angle: number;
  roadClass: RoadClass;
  roadId: string;
  span: number;
  locationId?: string;
}

export interface TownParkTree {
  point: Point;
  radius: number;
}

export interface TownParkFeature {
  id: string;
  name: string;
  polygon: Polygon;
  centroid: Point;
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
  paths: Point[][];
  pond?: { center: Point; rx: number; ry: number };
  fountain?: { center: Point; radius: number };
  trees: TownParkTree[];
}

export type TownPartShape = "polygon" | "ellipse" | "line";

export interface TownParcelPart {
  role: string;
  shape: TownPartShape;
  points?: Point[];
  center?: Point;
  rx?: number;
  ry?: number;
  closed?: boolean;
  strokeOnly?: boolean;
  strokeWidth?: number;
}

export interface TownParcel {
  id: string;
  locationId: string | null;
  districtId: string | null;
  roadId: string | null;
  kind: LocationKind | "filler";
  scale: LocationScale;
  privacy: LocationPrivacy;
  isLandmark: boolean;
  filler: boolean;
  special?: "park" | "waterfront" | "bridge";
  estate: boolean;
  secluded: boolean;
  points: Polygon;
  center: Point;
  angle: number;
  width: number;
  depth: number;
  area: number;
  frontage: Point;
  parts: TownParcelPart[];
}

export interface TownAnchor {
  locationId: string;
  point: Point;
  parcelId: string | null;
  roadId?: string;
  districtId: string | null;
  districtName: string;
  kind: LocationKind;
  scale: LocationScale;
  privacy: LocationPrivacy;
  isLandmark: boolean;
  bridgeId?: string;
  snappedBridge: boolean;
}

export interface TownLocationAccess {
  locationId: string;
  nodeId: string | null;
  edgeId: string | null;
  roadId: string | null;
  parcelId: string | null;
  gatePoint: Point;
  privacy: LocationPrivacy;
  privateDrive: boolean;
}

export interface TownLayout {
  graph: TownGraph;
  roads: TownRoadRoute[];
  districts: TownDistrict[];
  rivers: TownRiver[];
  rails: TownRail[];
  bridges: TownBridge[];
  parks: TownParkFeature[];
  parcels: TownParcel[];
  anchors: TownAnchor[];
  locationAccess: Record<string, TownLocationAccess>;
  districtNodeIds: Record<string, string>;
  bridgeLocationIds: string[];
  droppedBridgeLocationIds: string[];
}

export interface TownLayoutAudit {
  connected: boolean;
  unreachableLocationIds: string[];
  unreachableDistrictIds: string[];
  floatingArterialIds: string[];
  inlandBridgeLocationIds: string[];
  overlappingParcelIds: Array<[string, string]>;
  estateViolations: string[];
}

export const ROAD_WIDTH: Record<RoadClass, number> = {
  arterial: 0.012,
  collector: 0.008,
  local: 0.0052,
  pedestrian: 0.0042,
  private_drive: 0.0038,
};

/** Full river ribbon width in normalized world units. */
export const RIVER_WIDTH: Record<RiverDef["width"], number> = {
  thin: 0.009,
  medium: 0.017,
  wide: 0.025,
};

/** Area of a mid-sized ordinary shop/cafe parcel. Estate comparisons use it. */
export const STANDARD_LOT_AREA = 0.06 * 0.04;

const DEFAULT_MAIN_BUDGET = 10000;
const EPS = 1e-7;
const BOUNDARY_MARGIN = 0.028;

function roundPointKey(point: Point): string {
  return `${point.x.toFixed(5)},${point.y.toFixed(5)}`;
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function dedupePoints(points: Point[]): Point[] {
  const result: Point[] = [];
  for (const point of points) {
    const last = result[result.length - 1];
    if (last && Math.hypot(last.x - point.x, last.y - point.y) < 1e-6) continue;
    result.push({ x: roundCoord(point.x), y: roundCoord(point.y) });
  }
  return result;
}

function roundCoord(value: number): number {
  return Math.round(value * 1e6) / 1e6;
}

function pointAlong(a: Point, b: Point, t: number): Point {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

function tangentAt(a: Point, b: Point): Point {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = Math.hypot(dx, dy) || 1;
  return { x: dx / length, y: dy / length };
}

function normalFor(tangent: Point): Point {
  return { x: -tangent.y, y: tangent.x };
}

function nearestOnSegment(point: Point, a: Point, b: Point): {
  point: Point;
  t: number;
  distance: number;
  tangent: Point;
} {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSquared = dx * dx + dy * dy;
  let t = lengthSquared > EPS ? ((point.x - a.x) * dx + (point.y - a.y) * dy) / lengthSquared : 0;
  t = Math.max(0, Math.min(1, t));
  const nearest = { x: a.x + dx * t, y: a.y + dy * t };
  return {
    point: nearest,
    t,
    distance: Math.hypot(point.x - nearest.x, point.y - nearest.y),
    tangent: tangentAt(a, b),
  };
}

export interface NearestOnPolyline {
  point: Point;
  tangent: Point;
  distance: number;
  segmentIndex: number;
  t: number;
}

export function nearestPointOnPolyline(point: Point, points: Point[]): NearestOnPolyline {
  let best: NearestOnPolyline = {
    point: points[0] ?? { x: point.x, y: point.y },
    tangent: { x: 1, y: 0 },
    distance: Infinity,
    segmentIndex: 0,
    t: 0,
  };
  for (let index = 0; index < points.length - 1; index += 1) {
    const candidate = nearestOnSegment(point, points[index]!, points[index + 1]!);
    if (candidate.distance < best.distance) {
      best = {
        point: candidate.point,
        tangent: candidate.tangent,
        distance: candidate.distance,
        segmentIndex: index,
        t: candidate.t,
      };
    }
  }
  return best;
}

function extendToMapEdge(points: Point[], threshold = 0.14): Point[] {
  const clean = dedupePoints(points);
  if (clean.length < 2) return clean;
  const first = clean[0]!;
  const second = clean[1]!;
  const last = clean[clean.length - 1]!;
  const beforeLast = clean[clean.length - 2]!;
  const startDirection = { x: first.x - second.x, y: first.y - second.y };
  const endDirection = { x: last.x - beforeLast.x, y: last.y - beforeLast.y };
  const start = Math.abs(startDirection.x) >= Math.abs(startDirection.y)
    ? first.x < threshold && startDirection.x < 0
      ? { x: 0, y: first.y }
      : first.x > 1 - threshold && startDirection.x > 0
        ? { x: 1, y: first.y }
        : null
    : first.y < threshold && startDirection.y < 0
      ? { x: first.x, y: 0 }
      : first.y > 1 - threshold && startDirection.y > 0
        ? { x: first.x, y: 1 }
        : null;
  const end = Math.abs(endDirection.x) >= Math.abs(endDirection.y)
    ? last.x < threshold && endDirection.x < 0
      ? { x: 0, y: last.y }
      : last.x > 1 - threshold && endDirection.x > 0
        ? { x: 1, y: last.y }
        : null
    : last.y < threshold && endDirection.y < 0
      ? { x: last.x, y: 0 }
      : last.y > 1 - threshold && endDirection.y > 0
        ? { x: last.x, y: 1 }
        : null;
  return dedupePoints([
    ...(start ? [start] : []),
    ...clean,
    ...(end ? [end] : []),
  ]);
}

/** Catmull-Rom samples plus edge extension give smooth, edge-to-edge ribbons. */
export function smoothPolyline(points: Point[], samples = 7): Point[] {
  const clean = dedupePoints(points);
  if (clean.length < 3) return clean;
  const result: Point[] = [];
  for (let index = 0; index < clean.length - 1; index += 1) {
    const p0 = clean[Math.max(0, index - 1)]!;
    const p1 = clean[index]!;
    const p2 = clean[index + 1]!;
    const p3 = clean[Math.min(clean.length - 1, index + 2)]!;
    for (let step = 0; step < samples; step += 1) {
      const t = step / samples;
      const t2 = t * t;
      const t3 = t2 * t;
      const x =
        0.5 *
        (2 * p1.x +
          (-p0.x + p2.x) * t +
          (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
          (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3);
      const y =
        0.5 *
        (2 * p1.y +
          (-p0.y + p2.y) * t +
          (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
          (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3);
      result.push({ x: clamp01(x), y: clamp01(y) });
    }
  }
  result.push({ ...clean[clean.length - 1]! });
  return dedupePoints(result);
}

function samplePolyline(points: Point[], step: number, offset = 0): Array<{ point: Point; tangent: Point }> {
  const samples: Array<{ point: Point; tangent: Point }> = [];
  let travelled = 0;
  let next = offset;
  for (let index = 0; index < points.length - 1; index += 1) {
    const a = points[index]!;
    const b = points[index + 1]!;
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    if (length < EPS) continue;
    while (next <= travelled + length) {
      const t = (next - travelled) / length;
      samples.push({
        point: pointAlong(a, b, t),
        tangent: tangentAt(a, b),
      });
      next += step;
    }
    travelled += length;
  }
  return samples;
}

function inferRoadClass(road: { name: string; points?: Point[]; class?: RoadClass }): RoadClass {
  if (road.class) return road.class;
  const name = road.name.toLowerCase();
  if (/private|estate drive|gated|manor drive/.test(name)) return "private_drive";
  if (/promenade|arcade|walk|alley|path|boardwalk/.test(name)) return "pedestrian";
  if (/lane|court|close|mews/.test(name)) return "local";
  if (/avenue|blvd|boulevard|highway|parkway|pike/.test(name)) return "arterial";
  if (/road|street|way|drive|bridge/.test(name)) return "collector";
  return (road.points?.length ?? 0) > 3 ? "arterial" : "collector";
}

function inferKind(location: WorldLocationDef): LocationKind {
  if (location.kind) return location.kind;
  const name = location.name.toLowerCase();
  if (/station|terminal|depot/.test(name)) return "station";
  if (/bridge|crossing|viaduct/.test(name)) return "bridge";
  if (/estate|manor|villa|hall\b/.test(name) && location.category === "residential") return "estate_compound";
  if (/arena|dome|stadium|coliseum/.test(name)) return "arena";
  if (/studio|soundstage|stage\b|campus/.test(name)) return "studio";
  if (/tower|hq|headquarters|flagship/.test(name)) return "hq_tower";
  if (/park|green|garden|common/.test(name)) return "park";
  if (/promenade|waterfront|quay|wharf/.test(name)) return "waterfront";
  if (/hotel|inn|hostel/.test(name)) return "hotel";
  if (/apartment|flat|residences/.test(name)) return "apartments";
  if (/dorm|residence hall/.test(name)) return "dorm";
  if (/market|bazaar|arcade/.test(name)) return "market";
  if (/bar|nightclub|club|izakaya|lounge|pub/.test(name)) return "nightlife";
  if (/cafe|coffee|bakery|tea/.test(name)) return "cafe";
  if (/shop|store|boutique|book|gallery/.test(name)) return "shop";
  if (/museum|library|gallery|civic|city hall|court/.test(name)) return "civic";
  if (/school|academy|college/.test(name)) return "school";
  if (/works|factory|warehouse|yard|foundry|mill/.test(name)) return "industrial";
  if (/plaza|square/.test(name)) return "plaza";
  if (location.category === "park") return "park";
  if (location.category === "transit") return "transit_hub";
  if (location.category === "civic") return "civic";
  if (location.category === "industrial") return "industrial";
  if (location.category === "residential") return "house";
  if (location.category === "leisure") return "commercial";
  return "commercial";
}

function inferScale(kind: LocationKind, location: WorldLocationDef): LocationScale {
  if (location.scale) return location.scale;
  switch (kind) {
    case "estate_compound":
      return "estate";
    case "arena":
    case "dome":
    case "concert_hall":
    case "hq_tower":
      return "monumental";
    case "studio":
    case "station":
    case "transit_hub":
    case "hotel":
    case "apartments":
    case "dorm":
    case "market":
    case "park":
    case "waterfront":
      return "large";
    case "civic":
    case "school":
    case "industrial":
    case "plaza":
      return "large";
    default:
      return location.importance === "primary" ? "large" : "medium";
  }
}

function inferPrivacy(kind: LocationKind, location: WorldLocationDef): LocationPrivacy {
  if (location.privacy) return location.privacy;
  if (kind === "estate_compound") return "private_gated";
  if (kind === "dorm" || kind === "house") return "semi_private";
  return "public";
}

function inferZone(name: string, locations: WorldLocationDef[]): DistrictZone {
  const lower = name.toLowerCase();
  if (/hill|heights|crest|ridge|cliff|estate/.test(lower)) return "hillside";
  if (/entertainment|night|stage|sound|studio|talent|dorm/.test(lower)) return "entertainment";
  if (/market|arcade|bazaar/.test(lower)) return "market";
  if (/harbor|river|bay|water|quay|wharf|dock/.test(lower)) return "waterfront";
  if (/campus|university|school/.test(lower)) return "campus";
  if (/civic|government|city/.test(lower)) return "civic";
  if (/industrial|works|yard|depot|foundry/.test(lower)) return "industrial";
  if (/service|workshop|utility/.test(lower)) return "service";
  if (/plaza|downtown|center|central/.test(lower)) return "entertainment";
  if (/old town|residential|row|village|gardens/.test(lower)) return "residential";
  if (/midtown|high street|main street/.test(lower)) return "downtown";
  if (/rural|country|farm/.test(lower)) return "rural";
  if (locations.some((location) => /bar|izakaya|club|arena|dome/.test(location.name.toLowerCase()))) {
    return "entertainment";
  }
  return "mixed";
}

function inferWealth(zone: DistrictZone, name: string, locations: WorldLocationDef[]): DistrictWealth {
  const lower = name.toLowerCase();
  if (
    zone === "hillside" ||
    /elite|estate|manor|heights|hill|crest/.test(lower) ||
    locations.some((location) => (location.kind ?? inferKind(location)) === "estate_compound")
  ) {
    return "elite";
  }
  if (zone === "industrial") return "industrial";
  if (zone === "waterfront" || zone === "market") return "upscale";
  if (zone === "service" || zone === "rural") return "service";
  if (zone === "civic") return "public";
  if (zone === "entertainment" || zone === "downtown" || zone === "campus") return "upscale";
  return "mid";
}

const DISTRICT_WASH: Record<DistrictZone, string> = {
  downtown: "#2b2520",
  entertainment: "#2b2520",
  residential: "#24221f",
  waterfront: "#1f2628",
  civic: "#24222a",
  industrial: "#222323",
  hillside: "#282c25",
  campus: "#222426",
  market: "#262320",
  service: "#232222",
  rural: "#20251f",
  mixed: "#222426",
};

function inferDistrictZone(def: DistrictDef, locations: WorldLocationDef[]): {
  zone: DistrictZone;
  wealth: DistrictWealth;
  elevation: 0 | 1 | 2;
} {
  const zone = def.zone ?? inferZone(def.name, locations);
  const wealth = def.wealth ?? inferWealth(zone, def.name, locations);
  const elevation =
    def.elevation ??
    (zone === "hillside" || wealth === "elite" ? 2 : zone === "residential" || zone === "civic" ? 1 : 0);
  return { zone, wealth, elevation: elevation as 0 | 1 | 2 };
}

function scaledPolygon(polygon: Polygon, center: Point, scale: number): Polygon {
  return polygon.map((point) => ({
    x: center.x + (point.x - center.x) * scale,
    y: center.y + (point.y - center.y) * scale,
  }));
}

function polygonSegmentIntersects(a: Point, b: Point, polygon: Polygon): boolean {
  for (let index = 0; index < polygon.length; index += 1) {
    const c = polygon[index]!;
    const d = polygon[(index + 1) % polygon.length]!;
    if (segmentIntersection(a, b, c, d)) return true;
  }
  return false;
}

function polylineIntersectsPolygon(points: Point[], polygon: Polygon): boolean {
  for (let index = 0; index < points.length - 1; index += 1) {
    const a = points[index]!;
    const b = points[index + 1]!;
    if (pointInPolygon(a, polygon) || pointInPolygon(b, polygon)) return true;
    if (polygonSegmentIntersects(a, b, polygon)) return true;
  }
  return false;
}

function polygonsIntersect(a: Polygon, b: Polygon): boolean {
  const boundsA = polygonBounds(a);
  const boundsB = polygonBounds(b);
  if (
    boundsA.maxX < boundsB.minX ||
    boundsB.maxX < boundsA.minX ||
    boundsA.maxY < boundsB.minY ||
    boundsB.maxY < boundsA.minY
  ) {
    return false;
  }
  if (a.some((point) => pointInPolygon(point, b)) || b.some((point) => pointInPolygon(point, a))) {
    return true;
  }
  for (let i = 0; i < a.length; i += 1) {
    const a1 = a[i]!;
    const a2 = a[(i + 1) % a.length]!;
    for (let j = 0; j < b.length; j += 1) {
      if (segmentIntersection(a1, a2, b[j]!, b[(j + 1) % b.length]!)) return true;
    }
  }
  return false;
}

function orientedRect(center: Point, angle: number, width: number, depth: number): Polygon {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const transform = (lx: number, ly: number): Point => ({
    x: center.x + lx * cos - ly * sin,
    y: center.y + lx * sin + ly * cos,
  });
  return [
    transform(-width / 2, -depth / 2),
    transform(width / 2, -depth / 2),
    transform(width / 2, depth / 2),
    transform(-width / 2, depth / 2),
  ];
}

function polygonRadius(points: Polygon): number {
  const center = polygonCentroid(points);
  return points.reduce((max, point) => Math.max(max, Math.hypot(point.x - center.x, point.y - center.y)), 0);
}

function nearestEdge(
  point: Point,
  edges: TownEdge[],
  filter?: (edge: TownEdge) => boolean,
): { edge: TownEdge; nearest: NearestOnPolyline; distance: number } | null {
  let best: { edge: TownEdge; nearest: NearestOnPolyline; distance: number } | null = null;
  for (const edge of edges) {
    if (edge.points.length < 2) continue;
    if (filter && !filter(edge)) continue;
    const nearest = nearestPointOnPolyline(point, edge.points);
    if (!best || nearest.distance < best.distance) {
      best = { edge, nearest, distance: nearest.distance };
    }
  }
  return best;
}

function edgeIntersectsDistrict(edge: TownEdge, polygon: Polygon): boolean {
  return polylineIntersectsPolygon(edge.points, polygon);
}

function componentsOf(nodes: TownNode[], edges: TownEdge[]): string[][] {
  const adjacency = new Map<string, string[]>();
  for (const node of nodes) adjacency.set(node.id, []);
  for (const edge of edges) {
    const chain = edge.nodeIds.length >= 2 ? edge.nodeIds : [edge.from, edge.to];
    for (let index = 0; index < chain.length - 1; index += 1) {
      const from = chain[index]!;
      const to = chain[index + 1]!;
      if (!adjacency.has(from) || !adjacency.has(to)) continue;
      adjacency.get(from)!.push(to);
      adjacency.get(to)!.push(from);
    }
  }
  const seen = new Set<string>();
  const components: string[][] = [];
  for (const node of nodes) {
    if (seen.has(node.id)) continue;
    const queue = [node.id];
    const component: string[] = [];
    seen.add(node.id);
    while (queue.length > 0) {
      const current = queue.shift()!;
      component.push(current);
      for (const next of adjacency.get(current)!) {
        if (seen.has(next)) continue;
        seen.add(next);
        queue.push(next);
      }
    }
    components.push(component);
  }
  return components;
}

function reachableFrom(start: string, edges: TownEdge[], nodes: TownNode[]): Set<string> {
  const adjacency = new Map<string, string[]>();
  for (const node of nodes) adjacency.set(node.id, []);
  for (const edge of edges) {
    const chain = edge.nodeIds.length >= 2 ? edge.nodeIds : [edge.from, edge.to];
    for (let index = 0; index < chain.length - 1; index += 1) {
      const from = chain[index]!;
      const to = chain[index + 1]!;
      adjacency.get(from)?.push(to);
      adjacency.get(to)?.push(from);
    }
  }
  const seen = new Set<string>([start]);
  const queue = [start];
  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const next of adjacency.get(current) ?? []) {
      if (seen.has(next)) continue;
      seen.add(next);
      queue.push(next);
    }
  }
  return seen;
}

function inferMainNode(
  world: WorldDef,
  nodes: TownNode[],
  preferred?: WorldLocationDef,
): string {
  if (nodes.length === 0) return "";
  const candidates: Point[] = [];
  if (preferred) candidates.push(preferred);
  const transit = world.locations.find(
    (location) => location.category === "transit" || location.importance === "primary",
  );
  if (transit) candidates.push(transit);
  const primary = world.locations.find((location) => location.importance === "primary");
  if (primary) candidates.push(primary);
  candidates.push({ x: 0.5, y: 0.5 });
  let best = nodes[0]!;
  let bestDistance = Infinity;
  for (const candidate of candidates) {
    for (const node of nodes) {
      const distance = Math.hypot(node.point.x - candidate.x, node.point.y - candidate.y);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = node;
      }
    }
  }
  return best.id;
}

interface RawPath {
  roadId: string;
  name: string;
  roadClass: RoadClass;
  points: Point[];
  nodeIds?: string[];
  nodeId?: string;
}

interface SegmentRecord {
  pathIndex: number;
  segmentIndex: number;
  a: Point;
  b: Point;
  splits: Array<{ t: number; point: Point }>;
}

/** Build a deterministic, connected planar road graph. */
export function buildTownGraph(
  world: WorldDef,
  options: { includeAccess?: boolean; locationAnchors?: Record<string, Point>; locationParcels?: Record<string, TownParcel> } = {},
): {
  graph: TownGraph;
  edges: TownEdge[];
  nodes: TownNode[];
  injected: TownEdge[];
  districtNodeIds: Record<string, string>;
  locationAccess: Record<string, TownLocationAccess>;
} {
  const nodes: TownNode[] = [];
  const nodeById = new Map<string, TownNode>();
  const nodeByKey = new Map<string, string>();
  const authoredNodes = new Map<string, RoadNodeDef>();
  for (const node of world.roadNodes ?? []) authoredNodes.set(node.id, node);

  const addNode = (
    point: Point,
    options: { id?: string; kind?: RoadNodeKind; authored?: boolean; generated?: boolean } = {},
  ): TownNode => {
    const key = roundPointKey(point);
    const existingId = options.id && nodeById.has(options.id)
      ? options.id
      : nodeByKey.get(key);
    if (existingId) {
      const existing = nodeById.get(existingId)!;
      if (options.authored && !existing.authored) {
        existing.authored = true;
        existing.kind = options.kind ?? existing.kind;
        nodeByKey.set(key, existing.id);
      }
      return existing;
    }
    const id = options.id ?? `auto_node_${String(nodes.length + 1).padStart(3, "0")}`;
    const node: TownNode = {
      id,
      point: { x: roundCoord(point.x), y: roundCoord(point.y) },
      kind: options.kind ?? "junction",
      authored: options.authored ?? false,
      generated: options.generated ?? !(options.authored ?? false),
    };
    nodes.push(node);
    nodeById.set(id, node);
    nodeByKey.set(key, id);
    return node;
  };

  for (const authored of world.roadNodes ?? []) {
    addNode({ x: authored.x, y: authored.y }, {
      id: authored.id,
      kind: authored.kind,
      authored: true,
    });
  }

  const rawPaths: RawPath[] = [];
  for (const road of world.roads) {
    if (road.nodeIds && road.nodeIds.length >= 2) {
      const points = road.nodeIds
        .map((nodeId) => authoredNodes.get(nodeId))
        .filter((node): node is RoadNodeDef => Boolean(node))
        .map((node) => ({ x: node.x, y: node.y }));
      if (points.length >= 2) {
        rawPaths.push({
          roadId: road.id,
          name: road.name,
          roadClass: inferRoadClass(road),
          points,
          nodeIds: road.nodeIds,
        });
        continue;
      }
    }
    if (road.points && road.points.length >= 2) {
      rawPaths.push({
        roadId: road.id,
        name: road.name,
        roadClass: inferRoadClass(road),
        points: dedupePoints(road.points),
      });
    }
  }

  // Register all path vertices first so intersections can prefer authored nodes.
  for (const path of rawPaths) {
    path.points.forEach((point, index) => {
      const authoredId = path.nodeIds?.[index];
      const authored = authoredId ? authoredNodes.get(authoredId) : undefined;
      addNode(point, {
        id: authored ? authored.id : undefined,
        kind: authored?.kind,
        authored: Boolean(authored),
      });
    });
  }

  const segments: SegmentRecord[] = [];
  rawPaths.forEach((path, pathIndex) => {
    for (let segmentIndex = 0; segmentIndex < path.points.length - 1; segmentIndex += 1) {
      segments.push({
        pathIndex,
        segmentIndex,
        a: path.points[segmentIndex]!,
        b: path.points[segmentIndex + 1]!,
        splits: [
          { t: 0, point: path.points[segmentIndex]! },
          { t: 1, point: path.points[segmentIndex + 1]! },
        ],
      });
    }
  });

  for (let i = 0; i < segments.length; i += 1) {
    const first = segments[i]!;
    for (let j = i + 1; j < segments.length; j += 1) {
      const second = segments[j]!;
      if (first.pathIndex === second.pathIndex) continue;
      const hit = segmentIntersection(first.a, first.b, second.a, second.b);
      if (!hit) continue;
      const firstT = nearestOnSegment(hit, first.a, first.b).t;
      const secondT = nearestOnSegment(hit, second.a, second.b).t;
      first.splits.push({ t: firstT, point: hit });
      second.splits.push({ t: secondT, point: hit });
    }
  }

  const edges: TownEdge[] = [];
  const edgeIds = new Set<string>();
  const pathFirstNode = new Map<number, string>();
  const pathLastNode = new Map<number, string>();
  let edgeCounter = 0;
  for (const segment of segments) {
    const path = rawPaths[segment.pathIndex]!;
    const splits = [...segment.splits].sort((a, b) => a.t - b.t);
    const unique: Array<{ t: number; point: Point }> = [];
    for (const split of splits) {
      if (unique.length > 0 && Math.abs(split.t - unique[unique.length - 1]!.t) < 1e-6) continue;
      unique.push(split);
    }
    for (let index = 0; index < unique.length - 1; index += 1) {
      const start = unique[index]!;
      const end = unique[index + 1]!;
      if (Math.hypot(end.point.x - start.point.x, end.point.y - start.point.y) < 1e-6) continue;
      const startId = index === 0 ? path.nodeIds?.[segment.segmentIndex] : undefined;
      const endId = index === unique.length - 2
        ? path.nodeIds?.[segment.segmentIndex + 1]
        : undefined;
      const from = addNode(start.point, {
        authored: Boolean(startId && authoredNodes.has(startId)),
        id: startId,
        kind: startId
          ? authoredNodes.get(startId)?.kind
          : undefined,
      });
      const to = addNode(end.point, {
        authored: Boolean(endId && authoredNodes.has(endId)),
        id: endId,
        kind: endId ? authoredNodes.get(endId)?.kind : undefined,
      });
      if (from.id === to.id) continue;
      let id = `${path.roadId}__${edgeCounter}`;
      while (edgeIds.has(id)) {
        edgeCounter += 1;
        id = `${path.roadId}__${edgeCounter}`;
      }
      edgeCounter += 1;
      edgeIds.add(id);
      edges.push({
        id,
        name: path.name,
        roadId: path.roadId,
        roadClass: path.roadClass,
        points: [from.point, to.point],
        nodeIds: [from.id, to.id],
        from: from.id,
        to: to.id,
        generated: false,
        access: false,
      });
      if (index === 0) pathFirstNode.set(segment.pathIndex, from.id);
      if (index === unique.length - 2) pathLastNode.set(segment.pathIndex, to.id);
    }
  }

  // A road with several vertices should still join its own consecutive segments.
  // The shared vertex node already provides that connection through the edges.

  const connectorEdgeIds: string[] = [];
  const injectedEdges: TownEdge[] = [];
  const addConnector = (
    fromNode: TownNode,
    toNode: TownNode,
    reason: "component" | "district" | "deadend" | "fabric",
    name: string,
    roadClass: RoadClass,
    roadId?: string,
  ): TownEdge => {
    const midpoint = { x: (fromNode.point.x + toNode.point.x) / 2, y: (fromNode.point.y + toNode.point.y) / 2 };
    const bendA = { x: toNode.point.x, y: fromNode.point.y };
    const bendB = { x: fromNode.point.x, y: toNode.point.y };
    const bend = Math.hypot(bendA.x - midpoint.x, bendA.y - midpoint.y) <
      Math.hypot(bendB.x - midpoint.x, bendB.y - midpoint.y)
      ? bendA
      : bendB;
    const bendNode = addNode(bend, { generated: true, kind: "junction" });
    const bendIsEndpoint = bendNode.id === fromNode.id || bendNode.id === toNode.id;
    const routePoints = bendIsEndpoint
      ? [fromNode.point, toNode.point]
      : [fromNode.point, bendNode.point, toNode.point];
    const routeNodeIds = bendIsEndpoint
      ? [fromNode.id, toNode.id]
      : [fromNode.id, bendNode.id, toNode.id];
    const id = roadId ?? `${reason}_road_${injectedEdges.length + 1}`;
    const edgeId = `${reason}_edge_${injectedEdges.length + 1}`;
    const edge: TownEdge = {
      id: edgeId,
      name,
      roadId: id,
      roadClass,
      points: routePoints,
      nodeIds: routeNodeIds,
      from: fromNode.id,
      to: toNode.id,
      generated: true,
      generatedReason: reason,
      access: false,
    };
    edges.push(edge);
    injectedEdges.push(edge);
    connectorEdgeIds.push(edge.id);
    return edge;
  };

  // Connect disconnected components with an orthogonal connector. This mirrors
  // a planned link road and makes legacy floating roads a single town network.
  let components = componentsOf(nodes, edges);
  const mainSeed = inferMainNode(world, nodes);
  let guard = 0;
  while (components.length > 1 && guard < 64) {
    guard += 1;
    const mainComponent = components.find((component) => component.includes(mainSeed)) ?? components[0]!;
    const mainSet = new Set(mainComponent);
    let best: {
      a: TownNode;
      b: TownNode;
      distance: number;
      otherComponent: string[];
    } | null = null;
    for (const component of components) {
      if (component === mainComponent) continue;
      const otherSet = new Set(component);
      for (const node of nodes) {
        if (!mainSet.has(node.id)) continue;
        for (const otherId of otherSet) {
          const other = nodeById.get(otherId)!;
          const distance = Math.hypot(node.point.x - other.point.x, node.point.y - other.point.y);
          if (!best || distance < best.distance) {
            best = { a: node, b: other, distance, otherComponent: component };
          }
        }
      }
    }
    if (!best) break;
    addConnector(best.a, best.b, "component", "Town Connector", "collector");
    components = componentsOf(nodes, edges);
  }

  // Every district needs at least one reachable piece of road. A hilltop or
  // gated enclave without authored streets gets a short local access lane.
  const districtNodeIds: Record<string, string> = {};
  let districtCounter = 0;
  for (const district of world.districts) {
    if (district.polygon.length < 3) continue;
    const centroid = polygonCentroid(district.polygon);
    const inside = nodes.find((node) => pointInPolygon(node.point, district.polygon));
    const onRoad = edges.find((edge) => edgeIntersectsDistrict(edge, district.polygon));
    const anchorNode = inside ?? nodes.find((node) => nodeById.has(node.id));
    if (inside) {
      districtNodeIds[district.id] = inside.id;
      continue;
    }
    if (onRoad) {
      const midpoint = pointAlong(onRoad.points[0]!, onRoad.points[onRoad.points.length - 1]!, 0.5);
      if (pointInPolygon(midpoint, district.polygon)) {
        districtNodeIds[district.id] = onRoad.from;
        continue;
      }
    }
    districtCounter += 1;
    const centerNode = addNode(centroid, {
      id: `district_${district.id}_${districtCounter}`,
      kind: "junction",
      generated: true,
    });
    districtNodeIds[district.id] = centerNode.id;
    if (anchorNode) {
      addConnector(centerNode, anchorNode, "district", "District Lane", "local", `district_road_${districtCounter}`);
    }
  }

  // Ensure even an unusual world with no nodes still has a usable graph.
  if (nodes.length === 0) {
    const center = addNode({ x: 0.5, y: 0.5 }, { id: "auto_center", generated: true });
    districtNodeIds[world.districts[0]?.id ?? "district"] = center.id;
  }

  // Authored roads often stop in mid-air. Turn each interior leaf into a link
  // to the nearest other junction so the visible network has no raw dead ends.
  const degree = new Map<string, number>();
  for (const edge of edges) {
    if (edge.access) continue;
    degree.set(edge.from, (degree.get(edge.from) ?? 0) + 1);
    degree.set(edge.to, (degree.get(edge.to) ?? 0) + 1);
  }
  const leaves = nodes
    .filter((node) => (degree.get(node.id) ?? 0) === 1)
    .filter(
      (node) =>
        node.kind !== "gate" &&
        node.kind !== "edge" &&
        node.point.x > BOUNDARY_MARGIN &&
        node.point.y > BOUNDARY_MARGIN &&
        node.point.x < 1 - BOUNDARY_MARGIN &&
        node.point.y < 1 - BOUNDARY_MARGIN,
    )
    .sort((a, b) => a.id.localeCompare(b.id));
  for (const leaf of leaves) {
    if ((degree.get(leaf.id) ?? 0) !== 1) continue;
    const neighborIds = new Set<string>();
    for (const edge of edges) {
      if (edge.access) continue;
      if (edge.from === leaf.id) neighborIds.add(edge.to);
      if (edge.to === leaf.id) neighborIds.add(edge.from);
    }
    const target = nodes
      .filter((node) => node.id !== leaf.id && !neighborIds.has(node.id))
      .map((node) => ({
        node,
        distance: Math.hypot(node.point.x - leaf.point.x, node.point.y - leaf.point.y),
      }))
      .sort((a, b) => a.distance - b.distance)[0];
    if (!target || target.distance < 0.025) continue;
    addConnector(leaf, target.node, "deadend", "Link Lane", "local");
    degree.set(leaf.id, (degree.get(leaf.id) ?? 0) + 1);
    degree.set(target.node.id, (degree.get(target.node.id) ?? 0) + 1);
  }

  // Add location access edges only after parcels exist, so an estate gate can
  // sit on its private drive while ordinary shop fronts open onto the street.
  const locationAccess: Record<string, TownLocationAccess> = {};
  if (options.includeAccess !== false) {
    for (const location of world.locations) {
      const parcel = options.locationParcels?.[location.id];
      const anchor = options.locationAnchors?.[location.id] ?? { x: location.x, y: location.y };
      const kind = inferKind(location);
      const privacy = inferPrivacy(kind, location);
      const isEstate = kind === "estate_compound" || privacy === "private_gated";
      let gatePoint = anchor;
      if (parcel) {
        gatePoint = parcel.frontage;
      }
      const nearest = nearestEdge(
        gatePoint,
        edges,
        (edge) => !edge.access,
      );
      let node: TownNode | null = null;
      let edgeId: string | null = null;
      const existingNode = nearest
        ? nodes.find((candidate) => Math.hypot(candidate.point.x - gatePoint.x, candidate.point.y - gatePoint.y) < 0.004)
        : undefined;
      if (existingNode) {
        node = existingNode;
      } else if (nearest) {
        const nodeId = `site_${location.id}`;
        node = addNode(gatePoint, {
          id: nodeId,
          kind: isEstate ? "gate" : "junction",
          generated: true,
        });
        const target = nodeById.get(nearest.edge.from)!;
        const targetPoint = nearest.nearest.point;
        const bend = { x: targetPoint.x, y: gatePoint.y };
        const points =
          Math.hypot(bend.x - targetPoint.x, bend.y - targetPoint.y) > 0.01 &&
          Math.hypot(bend.x - gatePoint.x, bend.y - gatePoint.y) > 1e-4
            ? [target.point, targetPoint, bend, gatePoint]
            : [target.point, targetPoint, gatePoint];
        const id = isEstate ? `private_drive_${location.id}` : `access_${location.id}`;
        const edge: TownEdge = {
          id: `access_edge_${location.id}`,
          name: isEstate ? "Private drive" : "Access lane",
          roadId: id,
          roadClass: isEstate ? "private_drive" : "local",
          points,
          nodeIds: [target.id, node.id],
          from: target.id,
          to: node.id,
          generated: true,
          generatedReason: "access",
          access: true,
          locationId: location.id,
        };
        edges.push(edge);
        edgeId = edge.id;
      }
      locationAccess[location.id] = {
        locationId: location.id,
        nodeId: node?.id ?? null,
        edgeId,
        roadId: nearest?.edge.roadId ?? null,
        parcelId: parcel?.id ?? null,
        gatePoint,
        privacy,
        privateDrive: isEstate,
      };
    }
  }

  const finalComponents = componentsOf(nodes, edges);
  const adjacency: Record<string, string[]> = {};
  for (const node of nodes) adjacency[node.id] = [];
  for (const edge of edges) {
    const chain = edge.nodeIds.length >= 2 ? edge.nodeIds : [edge.from, edge.to];
    for (let index = 0; index < chain.length - 1; index += 1) {
      const from = chain[index]!;
      const to = chain[index + 1]!;
      if (!adjacency[from] || !adjacency[to]) continue;
      adjacency[from]!.push(to);
      adjacency[to]!.push(from);
    }
  }
  const mainNodeId = inferMainNode(world, nodes);
  const reachable = reachableFrom(mainNodeId, edges, nodes);
  const unreachableLocationIds = world.locations
    .filter((location) => {
      const access = locationAccess[location.id];
      return access?.nodeId ? !reachable.has(access.nodeId) : true;
    })
    .map((location) => location.id);
  const unreachableDistrictIds = world.districts
    .filter((district) => {
      const nodeId = districtNodeIds[district.id];
      return nodeId ? !reachable.has(nodeId) : true;
    })
    .map((district) => district.id);

  const graph: TownGraph = {
    nodes,
    edges,
    mainNodeId,
    components: finalComponents,
    connected: finalComponents.length === 1,
    adjacency,
    connectorEdgeIds,
    unreachableLocationIds,
    unreachableDistrictIds,
  };

  return {
    graph,
    edges,
    nodes,
    injected: injectedEdges,
    districtNodeIds,
    locationAccess,
  };
}

function buildDistricts(world: WorldDef): TownDistrict[] {
  const districts: TownDistrict[] = [];
  const sorted = [...world.districts].sort((a, b) => polygonArea(b.polygon) - polygonArea(a.polygon));
  for (const district of sorted) {
    if (district.polygon.length < 3) continue;
    const locations = world.locations.filter((location) => location.districtId === district.id);
    const inferred = inferDistrictZone(district, locations);
    const centroid = polygonCentroid(district.polygon);
    const polygon = district.polygon;
    const bounds = polygonBounds(polygon);
    const contourRings =
      inferred.elevation > 0
        ? [0.88, 0.7, 0.52, 0.34].map((scale) => scaledPolygon(polygon, centroid, scale))
        : [];
    const adjacency = (district.adjacency ?? []).filter((id) => id !== district.id);
    districts.push({
      id: district.id,
      name: district.name,
      polygon,
      centroid,
      bounds,
      area: polygonArea(polygon),
      zone: inferred.zone,
      wealth: inferred.wealth,
      elevation: inferred.elevation,
      adjacency,
      wash: DISTRICT_WASH[inferred.zone],
      contourRings,
      labelPoint: centroid,
    });
  }
  // Fill missing adjacency using nearest district centroids (visual metadata).
  for (const district of districts) {
    if (district.adjacency.length > 0) continue;
    const nearest = districts
      .filter((other) => other.id !== district.id)
      .sort(
        (a, b) =>
          Math.hypot(a.centroid.x - district.centroid.x, a.centroid.y - district.centroid.y) -
          Math.hypot(b.centroid.x - district.centroid.x, b.centroid.y - district.centroid.y),
      )
      .slice(0, 3)
      .map((other) => other.id);
    district.adjacency = nearest;
  }
  return districts;
}

function buildRivers(world: WorldDef): TownRiver[] {
  return world.rivers.map((river) => {
    const rawPoints = extendToMapEdge(river.points);
    return {
      id: river.id,
      name: river.name,
      width: river.width,
      halfWidth: (RIVER_WIDTH[river.width] ?? RIVER_WIDTH.medium) / 2,
      rawPoints,
      points: smoothPolyline(rawPoints, 8),
      waterfront: "#253128",
    };
  });
}

function buildRails(world: WorldDef): TownRail[] {
  return world.transitLines.map((line) => {
    const points = smoothPolyline(extendToMapEdge(line.points), 8);
    const ties = samplePolyline(points, 0.022).map((sample) => ({
      point: sample.point,
      angle: Math.atan2(sample.tangent.y, sample.tangent.x),
    }));
    return { id: line.id, name: line.name, points, ties };
  });
}

function buildParks(world: WorldDef): TownParkFeature[] {
  return world.parks.map((park, parkIndex) => {
    const bounds = polygonBounds(park.polygon);
    const centroid = polygonCentroid(park.polygon);
    const rng = mulberry32(hashString(`${world.id}:park:${park.id}:${parkIndex}`));
    const trees: TownParkTree[] = [];
    const width = bounds.maxX - bounds.minX;
    const height = bounds.maxY - bounds.minY;
    for (let attempt = 0; attempt < 24 && trees.length < 7; attempt += 1) {
      const point = {
        x: bounds.minX + width * (0.16 + rng() * 0.68),
        y: bounds.minY + height * (0.18 + rng() * 0.64),
      };
      if (!pointInPolygon(point, park.polygon)) continue;
      if (trees.some((tree) => Math.hypot(tree.point.x - point.x, tree.point.y - point.y) < 0.02)) continue;
      trees.push({ point, radius: 0.006 + rng() * 0.004 });
    }
    const paths: Point[][] = [];
    const pathY = centroid.y + height * 0.08 * Math.sin(parkIndex + 0.4);
    const pathPoints = [
      { x: centroid.x - width * 0.34, y: pathY },
      { x: centroid.x - width * 0.12, y: pathY + height * 0.1 },
      { x: centroid.x + width * 0.12, y: pathY - height * 0.08 },
      { x: centroid.x + width * 0.34, y: pathY + height * 0.04 },
    ].map((point) => {
      if (pointInPolygon(point, park.polygon)) return point;
      return {
        x: centroid.x + (point.x - centroid.x) * 0.55,
        y: centroid.y + (point.y - centroid.y) * 0.55,
      };
    });
    paths.push(pathPoints);
    const pondCenter = {
      x: centroid.x + width * 0.18,
      y: centroid.y - height * 0.14,
    };
    const pond =
      width > 0.07 && height > 0.06 && pointInPolygon(pondCenter, park.polygon)
        ? { center: pondCenter, rx: Math.min(width, height) * 0.14, ry: Math.min(width, height) * 0.09 }
        : undefined;
    const fountainCenter = {
      x: centroid.x - width * 0.14,
      y: centroid.y + height * 0.12,
    };
    const fountain =
      !pond && width > 0.05 && height > 0.04 && pointInPolygon(fountainCenter, park.polygon)
        ? { center: fountainCenter, radius: Math.min(width, height) * 0.08 }
        : undefined;
    return {
      id: park.id,
      name: park.name,
      polygon: park.polygon,
      centroid,
      bounds,
      paths,
      pond,
      fountain,
      trees,
    };
  });
}

function buildBridges(
  world: WorldDef,
  edges: TownEdge[],
  rivers: TownRiver[],
  rails: TownRail[],
  railLines: TransitLineDef[],
): TownBridge[] {
  const bridges: TownBridge[] = [];
  const keys = new Set<string>();
  const addBridge = (
    kind: TownBridge["kind"],
    point: Point,
    angle: number,
    roadClass: RoadClass,
    roadId: string,
    span: number,
  ) => {
    const key = `${kind}:${point.x.toFixed(4)}:${point.y.toFixed(4)}`;
    if (keys.has(key)) return;
    keys.add(key);
    bridges.push({
      id: `bridge_${kind}_${bridges.length + 1}`,
      kind,
      point,
      angle,
      roadClass,
      roadId,
      span,
    });
  };
  for (const edge of edges) {
    if (edge.access) continue;
    for (const river of rivers) {
      const span = river.halfWidth * 2 + 0.018;
      for (let a = 0; a < edge.points.length - 1; a += 1) {
        for (let b = 0; b < river.points.length - 1; b += 1) {
          const hit = segmentIntersection(
            edge.points[a]!,
            edge.points[a + 1]!,
            river.points[b]!,
            river.points[b + 1]!,
          );
          if (!hit) continue;
          addBridge(
            "road",
            hit,
            Math.atan2(
              edge.points[a + 1]!.y - edge.points[a]!.y,
              edge.points[a + 1]!.x - edge.points[a]!.x,
            ),
            edge.roadClass,
            edge.roadId,
            span,
          );
        }
      }
    }
  }
  railLines.forEach((line, index) => {
    const rail = rails[index];
    if (!rail) return;
    for (const river of rivers) {
      const span = river.halfWidth * 2 + 0.016;
      for (let a = 0; a < rail.points.length - 1; a += 1) {
        for (let b = 0; b < river.points.length - 1; b += 1) {
          const hit = segmentIntersection(
            rail.points[a]!,
            rail.points[a + 1]!,
            river.points[b]!,
            river.points[b + 1]!,
          );
          if (!hit) continue;
          addBridge(
            "rail",
            hit,
            Math.atan2(
              rail.points[a + 1]!.y - rail.points[a]!.y,
              rail.points[a + 1]!.x - rail.points[a]!.x,
            ),
            "collector",
            line.id,
            span,
          );
        }
      }
    }
  });
  return bridges;
}

interface ParcelDims {
  width: number;
  depth: number;
}

function parcelDims(kind: LocationKind, scale: LocationScale): ParcelDims {
  switch (kind) {
    case "estate_compound":
      return scale === "monumental" ? { width: 0.15, depth: 0.1 } : { width: 0.13, depth: 0.086 };
    case "arena":
    case "dome":
    case "concert_hall": {
      const factor = scale === "large" ? 0.82 : scale === "medium" ? 0.68 : 1;
      return { width: 0.108 * factor, depth: 0.098 * factor };
    }
    case "hq_tower": {
      const factor = scale === "large" ? 0.84 : scale === "medium" ? 0.7 : 1;
      return { width: 0.09 * factor, depth: 0.07 * factor };
    }
    case "studio": {
      const factor = scale === "large" ? 0.9 : scale === "medium" ? 0.72 : 1;
      return { width: 0.112 * factor, depth: 0.068 * factor };
    }
    case "station":
    case "transit_hub": {
      const factor = scale === "large" ? 0.9 : scale === "medium" ? 0.74 : 1;
      return { width: 0.1 * factor, depth: 0.034 * factor };
    }
    case "commercial":
    case "market":
    case "nightlife": {
      const factor = scale === "large" ? 1.1 : scale === "small" ? 0.78 : scale === "medium" ? 0.94 : 1;
      return { width: 0.07 * factor, depth: 0.047 * factor };
    }
    case "hotel":
    case "apartments":
    case "dorm": {
      const factor = scale === "large" ? 1.05 : scale === "small" ? 0.78 : 0.9;
      return { width: 0.085 * factor, depth: 0.06 * factor };
    }
    case "waterfront": {
      const factor = scale === "large" ? 1.05 : scale === "small" ? 0.74 : 0.9;
      return { width: 0.1 * factor, depth: 0.055 * factor };
    }
    default: {
      const factor =
        scale === "monumental" ? 1.7 : scale === "large" ? 1.38 : scale === "medium" ? 1 : scale === "small" ? 0.74 : 1;
      return { width: 0.06 * factor, depth: 0.04 * factor };
    }
  }
}

function locationDistrict(
  location: WorldLocationDef,
  districts: TownDistrict[],
): TownDistrict | null {
  if (location.districtId) {
    const contained = districts.find((district) => district.id === location.districtId);
    if (contained) return contained;
  }
  const inside = districts.find((district) => pointInPolygon(location, district.polygon));
  if (inside) return inside;
  return (
    [...districts].sort(
      (a, b) =>
        Math.hypot(a.centroid.x - location.x, a.centroid.y - location.y) -
        Math.hypot(b.centroid.x - location.x, b.centroid.y - location.y),
    )[0] ?? null
  );
}

interface ParcelMaker {
  rect: (role: string, lx: number, ly: number, width: number, depth: number, strokeOnly?: boolean) => void;
  ellipse: (
    role: string,
    lx: number,
    ly: number,
    rx: number,
    ry: number,
    strokeOnly?: boolean,
  ) => void;
  line: (role: string, points: Array<[number, number]>, closed?: boolean) => void;
  polygonOctagon: (points: Point[]) => void;
}

function parcelMaker(center: Point, angle: number, width: number, depth: number): ParcelMaker {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const toWorld = (lx: number, ly: number): Point => ({
    x: center.x + lx * cos - ly * sin,
    y: center.y + lx * sin + ly * cos,
  });
  const parts: TownParcelPart[] = [];
  const make: ParcelMaker = {
    rect(role, lx, ly, partWidth, partDepth, strokeOnly = false) {
      const partCenter = toWorld(lx, ly);
      parts.push({
        role,
        shape: "polygon",
        points: orientedRect(partCenter, angle, partWidth, partDepth),
        closed: true,
        strokeOnly,
        strokeWidth: strokeOnly ? 1.4 : undefined,
      });
    },
    ellipse(role, lx, ly, rx, ry, strokeOnly = false) {
      parts.push({
        role,
        shape: "ellipse",
        center: toWorld(lx, ly),
        rx,
        ry,
        strokeOnly,
        strokeWidth: strokeOnly ? 1.4 : undefined,
      });
    },
    line(role, points, closed = false) {
      parts.push({
        role,
        shape: "line",
        points: points.map(([lx, ly]) => toWorld(lx, ly)),
        closed,
        strokeOnly: true,
        strokeWidth: 1.2,
      });
    },
    polygonOctagon(points) {
      parts.push({
        role: "roof",
        shape: "polygon",
        points,
        closed: true,
        strokeOnly: false,
      });
    },
  };
  // Attach parts to the returned maker through a closure property.
  Object.defineProperty(make, "parts", { value: parts, enumerable: false });
  return make;
}

function partsOf(maker: ParcelMaker): TownParcelPart[] {
  return (maker as ParcelMaker & { parts: TownParcelPart[] }).parts;
}

function buildParcelParts(
  kind: LocationKind | "filler",
  width: number,
  depth: number,
  seed: number,
  estate: boolean,
): TownParcelPart[] {
  const rng = mulberry32(seed);
  const maker = parcelMaker({ x: 0, y: 0 }, 0, width, depth);
  const halfW = width / 2;
  const halfD = depth / 2;
  const front = -halfD;
  const role = (name: string) => name;

  if (kind === "filler") {
    maker.rect(role("roof"), 0, 0.002, width * 0.92, depth * 0.86);
    maker.rect(role("roof-accent"), width * 0.2, 0.002, width * 0.24, depth * 0.3);
    return partsOf(maker);
  }

  switch (kind) {
    case "hq_tower": {
      maker.rect(role("plaza"), 0, -halfD * 0.38, width * 0.92, depth * 0.56);
      maker.rect(role("roof"), 0.01, halfD * 0.16, width * 0.52, depth * 0.62);
      maker.rect(role("roof-accent"), -width * 0.22, halfD * 0.18, width * 0.28, depth * 0.42);
      maker.rect(role("roof-accent"), width * 0.16, halfD * 0.28, width * 0.24, depth * 0.22);
      maker.rect(role("canopy"), 0, -halfD * 0.18, width * 0.34, depth * 0.08);
      maker.rect(role("garden"), -width * 0.34, -halfD * 0.42, width * 0.2, depth * 0.16);
      maker.line(role("dropoff"), [
        [-width * 0.42, -halfD * 0.54],
        [-width * 0.2, -halfD * 0.38],
        [width * 0.16, -halfD * 0.38],
        [width * 0.4, -halfD * 0.56],
      ]);
      break;
    }
    case "arena":
    case "dome":
    case "concert_hall": {
      const radius = Math.min(width, depth) * 0.42;
      const octagon: Point[] = Array.from({ length: 8 }, (_, index) => {
        const angle = Math.PI / 8 + (index * Math.PI) / 4;
        return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius + depth * 0.04 };
      });
      maker.rect(role("apron"), 0, -halfD * 0.42, width * 0.94, depth * 0.4);
      maker.line(role("rib"), []);
      // The octagon is stored as a polygon part for a distinct arena footprint.
      maker.polygonOctagon(octagon);
      for (let index = 0; index < 8; index += 1) {
        const angle = (index * Math.PI) / 4;
        maker.line(role("rib"), [
          [Math.cos(angle) * radius * 0.18, Math.sin(angle) * radius * 0.18 + depth * 0.04],
          [Math.cos(angle) * radius * 0.94, Math.sin(angle) * radius * 0.94 + depth * 0.04],
        ]);
      }
      maker.ellipse(role("dropoff-loop"), 0, -halfD * 0.62, width * 0.38, depth * 0.1, true);
      maker.ellipse(role("fountain"), -width * 0.3, -halfD * 0.48, width * 0.05, width * 0.05);
      break;
    }
    case "studio": {
      maker.rect(role("apron"), 0, -halfD * 0.42, width * 0.94, depth * 0.28);
      maker.rect(role("roof"), -width * 0.1, halfD * 0.12, width * 0.58, depth * 0.46);
      maker.rect(role("roof-accent"), width * 0.3, halfD * 0.06, width * 0.26, depth * 0.34);
      maker.rect(role("roof-accent"), -width * 0.32, halfD * 0.18, width * 0.18, depth * 0.28);
      for (let index = 0; index < 3; index += 1) {
        maker.rect(role("loading-bay"), -width * 0.3 + index * width * 0.16, -halfD * 0.32, width * 0.11, depth * 0.12);
      }
      maker.line(role("backlot-yard"), [
        [width * 0.16, halfD * 0.34],
        [width * 0.22, halfD * 0.36],
        [width * 0.25, -halfD * 0.16],
        [width * 0.18, -halfD * 0.2],
      ], true);
      maker.rect(role("gatehouse"), -halfW * 0.86, -halfD * 0.36, width * 0.1, depth * 0.14);
      break;
    }
    case "estate_compound": {
      maker.rect(role("estate-wall"), 0, 0, width * 0.98, depth * 0.97, true);
      maker.rect(role("gatehouse"), 0, front + depth * 0.07, width * 0.12, depth * 0.12);
      maker.line(role("drive"), [
        [0, front + depth * 0.1],
        [-width * 0.1, -halfD * 0.22],
        [width * 0.08, -halfD * 0.1],
        [0, -halfD * 0.04],
      ]);
      maker.ellipse(role("motor-court"), 0, -halfD * 0.02, width * 0.17, depth * 0.09);
      maker.rect(role("mansion"), 0, depth * 0.2, width * 0.38, depth * 0.26);
      maker.rect(role("wing"), -width * 0.27, depth * 0.17, width * 0.18, depth * 0.2);
      maker.rect(role("wing"), width * 0.27, depth * 0.17, width * 0.18, depth * 0.2);
      maker.rect(role("wing"), 0, depth * 0.32, width * 0.22, depth * 0.12);
      maker.rect(role("terrace"), 0, depth * 0.02, width * 0.2, depth * 0.08);
      maker.ellipse(role("garden"), -width * 0.34, -halfD * 0.05, width * 0.12, depth * 0.2);
      maker.ellipse(role("garden"), width * 0.34, -halfD * 0.02, width * 0.11, depth * 0.18);
      maker.rect(role("pool"), width * 0.26, -halfD * 0.32, width * 0.2, depth * 0.1);
      maker.rect(role("outbuilding"), -width * 0.36, depth * 0.32, width * 0.16, depth * 0.15);
      maker.rect(role("outbuilding"), width * 0.35, depth * 0.32, width * 0.13, depth * 0.12);
      maker.ellipse(role("helipad"), -width * 0.28, depth * 0.1, width * 0.07, width * 0.07, true);
      maker.line(role("hedge"), [
        [-halfW * 0.9, halfD * 0.66],
        [halfW * 0.9, halfD * 0.66],
      ]);
      if (estate) maker.rect(role("motif"), -width * 0.31, depth * 0.31, width * 0.08, depth * 0.08);
      break;
    }
    case "commercial":
    case "market":
    case "nightlife": {
      maker.rect(role("plaza"), 0, -halfD * 0.55, width * 0.94, depth * 0.3);
      maker.rect(role("arcade"), 0, -halfD * 0.16, width * 0.84, depth * 0.16);
      const lotCount = kind === "market" ? 4 : 3;
      for (let index = 0; index < lotCount; index += 1) {
        const sideLeft = index % 2 === 0;
        const row = Math.floor(index / 2);
        const lotWidth = width * (0.22 + (index % 3) * 0.035);
        maker.rect(
          role("shop"),
          sideLeft ? -width * 0.28 + row * width * 0.04 : width * 0.29 - row * width * 0.03,
          halfD * 0.26 + row * depth * 0.12,
          lotWidth,
          depth * 0.26,
        );
      }
      maker.ellipse(role("pocket-plaza"), -width * 0.36, -halfD * 0.5, width * 0.1, depth * 0.11);
      maker.ellipse(role("pocket-plaza"), width * 0.37, -halfD * 0.5, width * 0.08, depth * 0.1);
      if (kind === "nightlife") {
        maker.rect(role("lamp"), -width * 0.14, -halfD * 0.18, width * 0.035, depth * 0.035);
        maker.rect(role("lamp"), width * 0.12, -halfD * 0.18, width * 0.035, depth * 0.035);
      } else {
        maker.rect(role("awning"), -width * 0.2, -halfD * 0.22, width * 0.26, depth * 0.06);
      }
      break;
    }
    case "station":
    case "transit_hub": {
      maker.rect(role("platform"), 0, 0, width * 0.94, depth * 0.3);
      maker.rect(role("canopy"), 0, 0, width * 0.78, depth * 0.18);
      maker.rect(role("station-hall"), -width * 0.32, depth * 0.3, width * 0.24, depth * 0.26);
      maker.rect(role("plaza"), width * 0.26, depth * 0.26, width * 0.28, depth * 0.3);
      maker.line(role("track-edge"), [[-halfW * 0.95, -depth * 0.14], [halfW * 0.95, -depth * 0.14]]);
      maker.rect(role("kiosk"), width * 0.28, depth * 0.2, width * 0.08, depth * 0.1);
      break;
    }
    case "hotel":
    case "apartments":
    case "dorm": {
      maker.rect(role("plaza"), 0, -halfD * 0.5, width * 0.94, depth * 0.32);
      maker.rect(role("roof"), 0, depth * 0.18, width * 0.86, depth * 0.3);
      maker.rect(role("wing"), -width * 0.35, depth * 0.02, width * 0.16, depth * 0.34);
      maker.rect(role("wing"), width * 0.35, depth * 0.02, width * 0.16, depth * 0.34);
      maker.rect(role("courtyard"), 0, depth * 0.02, width * 0.42, depth * 0.18);
      maker.ellipse(role("fountain"), 0, depth * 0.02, width * 0.06, width * 0.06);
      maker.rect(role("canopy"), 0, -halfD * 0.24, width * 0.28, depth * 0.08);
      break;
    }
    case "park":
    case "waterfront": {
      maker.rect(role("lawn"), 0, 0, width * 0.98, depth * 0.96);
      maker.line(role("path"), [
        [-halfW * 0.9, halfD * 0.28],
        [-halfW * 0.34, -halfD * 0.06],
        [halfW * 0.16, halfD * 0.24],
        [halfW * 0.9, -halfD * 0.18],
      ]);
      maker.ellipse(role("pond"), width * 0.2, -halfD * 0.24, width * 0.17, depth * 0.18);
      maker.ellipse(role("fountain"), -width * 0.28, halfD * 0.2, width * 0.07, width * 0.07, true);
      for (let index = 0; index < 5; index += 1) {
        maker.ellipse(
          role("tree"),
          (rng() - 0.5) * width * 0.74,
          (rng() - 0.5) * depth * 0.58,
          width * 0.035 + rng() * width * 0.025,
          width * 0.035 + rng() * width * 0.025,
          true,
        );
      }
      if (kind === "waterfront") {
        maker.line(role("promenade"), [[-halfW * 0.92, -halfD * 0.78], [halfW * 0.92, -halfD * 0.78]]);
        maker.line(role("rail"), [[-halfW * 0.92, -halfD * 0.95], [halfW * 0.92, -halfD * 0.95]]);
      }
      break;
    }
    case "civic":
    case "school":
    case "industrial": {
      maker.rect(role("plaza"), 0, -halfD * 0.42, width * 0.94, depth * 0.34);
      maker.rect(role("roof"), 0, depth * 0.16, width * 0.74, depth * 0.46);
      maker.rect(role("wing"), -width * 0.3, depth * 0.14, width * 0.2, depth * 0.34);
      maker.rect(role("wing"), width * 0.3, depth * 0.14, width * 0.2, depth * 0.34);
      if (kind === "industrial") {
        maker.rect(role("loading-bay"), width * 0.22, -halfD * 0.18, width * 0.22, depth * 0.12);
        maker.rect(role("yard"), -width * 0.24, halfD * 0.32, width * 0.36, depth * 0.18, true);
      } else {
        maker.ellipse(role("garden"), 0, -halfD * 0.38, width * 0.18, depth * 0.15);
        maker.line(role("path"), [[0, -halfD * 0.6], [0, -halfD * 0.16]]);
      }
      break;
    }
    case "plaza":
    case "landmark":
    case "other": {
      maker.rect(role("plaza"), 0, 0, width * 0.94, depth * 0.94);
      maker.ellipse(role("fountain"), 0, 0, width * 0.16, depth * 0.2);
      maker.line(role("path"), [[-halfW * 0.9, 0], [-halfW * 0.2, 0]]);
      maker.line(role("path"), [[halfW * 0.2, 0], [halfW * 0.9, 0]]);
      break;
    }
    default: {
      maker.rect(role("garden"), 0, halfD * 0.28, width * 0.9, depth * 0.28);
      maker.rect(role("roof"), 0, 0, width * 0.62, depth * 0.52);
      maker.rect(role("roof-accent"), -width * 0.22, -depth * 0.02, width * 0.22, depth * 0.32);
      maker.ellipse(role("tree"), width * 0.32, -depth * 0.2, width * 0.09, width * 0.09, true);
      break;
    }
  }
  return partsOf(maker);
}

function makeParcel(
  id: string,
  locationId: string | null,
  district: TownDistrict | null,
  roadId: string | null,
  kind: LocationKind | "filler",
  scale: LocationScale,
  privacy: LocationPrivacy,
  isLandmark: boolean,
  center: Point,
  angle: number,
  dims: ParcelDims,
  seed: number,
  options: {
    filler?: boolean;
    special?: TownParcel["special"];
    estate?: boolean;
    secluded?: boolean;
    points?: Polygon;
    frontage?: Point;
  } = {},
): TownParcel {
  const angleNormalized = Math.atan2(Math.sin(angle), Math.cos(angle));
  const points = options.points ?? orientedRect(center, angleNormalized, dims.width, dims.depth);
  const frontage =
    options.frontage ?? {
      x: center.x - Math.sin(angleNormalized) * (-dims.depth / 2 + 0.004),
      y: center.y + Math.cos(angleNormalized) * (-dims.depth / 2 + 0.004),
    };
  return {
    id,
    locationId,
    districtId: district?.id ?? null,
    roadId,
    kind,
    scale,
    privacy,
    isLandmark,
    filler: options.filler ?? false,
    special: options.special,
    estate: options.estate ?? false,
    secluded: options.secluded ?? false,
    points,
    center,
    angle: angleNormalized,
    width: dims.width,
    depth: dims.depth,
    area: polygonArea(points),
    frontage,
    parts: buildParcelParts(kind, dims.width, dims.depth, seed, options.estate ?? false),
  };
}

interface SiteAttempt {
  center: Point;
  angle: number;
  width: number;
  depth: number;
  frontage: Point;
  roadId: string | null;
}

function candidateSites(
  location: WorldLocationDef,
  kind: LocationKind,
  scale: LocationScale,
  edges: TownEdge[],
  rails: TownRail[],
  rivers: TownRiver[],
): SiteAttempt[] {
  const dims = parcelDims(kind, scale);
  const attempts: SiteAttempt[] = [];
  const pushRoad = (edge: TownEdge, nearest: NearestOnPolyline, sideOverride?: number) => {
    const tangent = nearest.tangent;
    const normal = normalFor(tangent);
    const roadHalf = ROAD_WIDTH[edge.roadClass] / 2;
    const toward = (location.x - nearest.point.x) * normal.x + (location.y - nearest.point.y) * normal.y;
    const preferred = Math.abs(toward) > 0.003 ? Math.sign(toward) : hashString(`${location.id}:${edge.roadId}`) % 2 === 0 ? 1 : -1;
    const sides = sideOverride === undefined ? [preferred, -preferred] : [sideOverride];
    for (const side of sides) {
      const gap = kind === "estate_compound" ? 0.014 : 0.0045;
      const baseOffset = dims.depth / 2 + roadHalf + gap;
      for (const along of [0, dims.width + 0.012, -(dims.width + 0.012), 2 * (dims.width + 0.012), -2 * (dims.width + 0.012), 3 * (dims.width + 0.012), -3 * (dims.width + 0.012)]) {
        const center = {
          x: nearest.point.x + tangent.x * along + normal.x * side * baseOffset,
          y: nearest.point.y + tangent.y * along + normal.y * side * baseOffset,
        };
        const frontage = {
          x: nearest.point.x + tangent.x * along + normal.x * side * (roadHalf + gap),
          y: nearest.point.y + tangent.y * along + normal.y * side * (roadHalf + gap),
        };
        attempts.push({
          center,
          angle: Math.atan2(tangent.y, tangent.x),
          width: dims.width,
          depth: dims.depth,
          frontage,
          roadId: edge.roadId,
        });
      }
    }
  };

  const sortedEdges = [...edges]
    .filter((edge) => !edge.access)
    .sort(
      (a, b) =>
        nearestPointOnPolyline(location, a.points).distance -
        nearestPointOnPolyline(location, b.points).distance,
    );
  const authoredRoad = location.roadId
    ? sortedEdges.find((edge) => edge.roadId === location.roadId)
    : undefined;
  if (authoredRoad) {
    const nearest = nearestPointOnPolyline(location, authoredRoad.points);
    pushRoad(authoredRoad, nearest);
  }
  for (const edge of sortedEdges.slice(0, 6)) {
    if (edge === authoredRoad) continue;
    pushRoad(edge, nearestPointOnPolyline(location, edge.points));
  }

  // Stations are anchored to their rail, waterfronts to their river.
  if (kind === "station" || kind === "transit_hub") {
    for (const rail of rails) {
      const nearest = nearestPointOnPolyline(location, rail.points);
      const normal = normalFor(nearest.tangent);
      const toward = (location.x - nearest.point.x) * normal.x + (location.y - nearest.point.y) * normal.y;
      const side = Math.abs(toward) > 0.003 ? Math.sign(toward) : 1;
      for (const chosen of [side, -side]) {
        for (const along of [0, dims.width + 0.014, -(dims.width + 0.014)]) {
          const center = {
            x: nearest.point.x + nearest.tangent.x * along + normal.x * chosen * (dims.depth / 2 + 0.014),
            y: nearest.point.y + nearest.tangent.y * along + normal.y * chosen * (dims.depth / 2 + 0.014),
          };
          attempts.unshift({
            center,
            angle: Math.atan2(nearest.tangent.y, nearest.tangent.x),
            width: dims.width,
            depth: dims.depth,
            frontage: {
              x: nearest.point.x + nearest.tangent.x * along + normal.x * chosen * 0.009,
              y: nearest.point.y + nearest.tangent.y * along + normal.y * chosen * 0.009,
            },
            roadId: authoredRoad?.roadId ?? null,
          });
        }
      }
    }
  }
  if (kind === "waterfront") {
    for (const river of rivers) {
      const nearest = nearestPointOnPolyline(location, river.points);
      const normal = normalFor(nearest.tangent);
      const toward = (location.x - nearest.point.x) * normal.x + (location.y - nearest.point.y) * normal.y;
      const side = Math.abs(toward) > 0.003 ? Math.sign(toward) : 1;
      for (const chosen of [side, -side]) {
        const center = {
          x: nearest.point.x + normal.x * chosen * (dims.depth / 2 + river.halfWidth + 0.009),
          y: nearest.point.y + normal.y * chosen * (dims.depth / 2 + river.halfWidth + 0.009),
        };
        attempts.unshift({
          center,
          angle: Math.atan2(nearest.tangent.y, nearest.tangent.x),
          width: dims.width,
          depth: dims.depth,
          frontage: {
            x: nearest.point.x + normal.x * chosen * (river.halfWidth + 0.006),
            y: nearest.point.y + normal.y * chosen * (river.halfWidth + 0.006),
          },
          roadId: authoredRoad?.roadId ?? null,
        });
      }
    }
  }
  return attempts;
}

function gridFacingFrontage(
  center: Point,
  angle: number,
  width: number,
  depth: number,
  edges: TownEdge[],
  skipRoadId?: string | null,
): { frontage: Point; roadId: string | null } {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const toWorld = (lx: number, ly: number): Point => ({
    x: center.x + lx * cos - ly * sin,
    y: center.y + lx * sin + ly * cos,
  });
  const sides: Point[] = [
    toWorld(0, -depth / 2),
    toWorld(0, depth / 2),
    toWorld(-width / 2, 0),
    toWorld(width / 2, 0),
  ];
  const filter = (edge: TownEdge): boolean =>
    !edge.access &&
    edge.roadId !== skipRoadId &&
    edge.roadClass !== "private_drive";
  let chosen = sides[0]!;
  let chosenRoad: string | null = null;
  let bestDistance = Infinity;
  for (const side of sides) {
    const match = nearestEdge(side, edges, filter);
    if (match && match.distance < bestDistance) {
      bestDistance = match.distance;
      chosen = side;
      chosenRoad = match.edge.roadId;
    }
  }
  return { frontage: chosen, roadId: chosenRoad };
}

function hitsRoad(points: Polygon, edges: TownEdge[], skipRoadId?: string | null): boolean {
  for (const edge of edges) {
    if (edge.access) continue;
    if (skipRoadId && edge.roadId === skipRoadId) continue;
    for (let index = 0; index < edge.points.length - 1; index += 1) {
      const a = edge.points[index]!;
      const b = edge.points[index + 1]!;
      if (pointInPolygon(a, points) || pointInPolygon(b, points)) return true;
      for (let p = 0; p < points.length; p += 1) {
        if (segmentIntersection(a, b, points[p]!, points[(p + 1) % points.length]!)) return true;
      }
    }
  }
  return false;
}

function hitsPark(points: Polygon, parks: TownParkFeature[]): boolean {
  return parks.some((park) => polygonsIntersect(points, park.polygon));
}

function hitsRiver(points: Polygon, rivers: TownRiver[]): boolean {
  const center = polygonCentroid(points);
  const radius = polygonRadius(points);
  return rivers.some(
    (river) => distancePointToPolyline(center, river.points) < river.halfWidth + radius + 0.006,
  );
}

function hitsRail(points: Polygon, rails: TownRail[]): boolean {
  const center = polygonCentroid(points);
  const radius = polygonRadius(points);
  return rails.some((rail) => distancePointToPolyline(center, rail.points) < radius + 0.015);
}

function parcelInsideMap(points: Polygon): boolean {
  return points.every(
    (point) =>
      point.x > BOUNDARY_MARGIN &&
      point.y > BOUNDARY_MARGIN &&
      point.x < 1 - BOUNDARY_MARGIN &&
      point.y < 1 - BOUNDARY_MARGIN,
  );
}

function placedOverlap(points: Polygon, placed: TownParcel[]): boolean {
  return placed.some((parcel) => polygonsIntersect(points, parcel.points));
}

function buildParcels(
  world: WorldDef,
  districts: TownDistrict[],
  edges: TownEdge[],
  rails: TownRail[],
  rivers: TownRiver[],
  parks: TownParkFeature[],
  anchors: Record<string, Point>,
  bridgeTargets: Record<string, Point>,
  bridgeIds: Record<string, string>,
): { parcels: TownParcel[]; estateSecluded: Record<string, boolean> } {
  const parcels: TownParcel[] = [];
  const estateSecluded: Record<string, boolean> = {};
  const locations = [...world.locations].sort((a, b) => {
    const kindA = inferKind(a);
    const kindB = inferKind(b);
    const priority = (kind: LocationKind): number => {
      if (kind === "estate_compound") return 0;
      if (kind === "arena" || kind === "dome" || kind === "concert_hall" || kind === "hq_tower") return 1;
      if (kind === "studio" || kind === "station" || kind === "transit_hub") return 2;
      if (kind === "park" || kind === "waterfront") return 3;
      if (kind === "bridge") return 9;
      return 4;
    };
    return priority(kindA) - priority(kindB) || a.name.localeCompare(b.name);
  });

  const allParksByLocation = new Map<string, TownParkFeature>();
  for (const location of locations) {
    const kind = inferKind(location);
    if (kind !== "park") continue;
    const park = parks.find((candidate) => pointInPolygon(location, candidate.polygon)) ??
      [...parks].sort(
        (a, b) =>
          Math.hypot(a.centroid.x - location.x, a.centroid.y - location.y) -
          Math.hypot(b.centroid.x - location.x, b.centroid.y - location.y),
      )[0];
    if (park) allParksByLocation.set(location.id, park);
  }

  for (const location of locations) {
    const kind = inferKind(location);
    const scale = inferScale(kind, location);
    const privacy = inferPrivacy(kind, location);
    const isLandmark = location.isLandmark ?? location.importance === "primary";
    const district = locationDistrict(location, districts);
    const seed = hashString(`${world.id}:${location.id}`);

    if (kind === "bridge") {
      const target = bridgeTargets[location.id];
      if (target) anchors[location.id] = target;
      continue;
    }

    if (kind === "park") {
      const park = allParksByLocation.get(location.id);
      if (park) {
        const parcel = makeParcel(
          `parcel_${location.id}`,
          location.id,
          district,
          null,
          "park",
          scale,
          privacy,
          isLandmark,
          park.centroid,
          0,
          { width: park.bounds.maxX - park.bounds.minX, depth: park.bounds.maxY - park.bounds.minY },
          seed,
          { special: "park", points: park.polygon, frontage: park.centroid },
        );
        parcel.parts = [];
        parcels.push(parcel);
        anchors[location.id] = park.centroid;
        continue;
      }
    }

    const dims = parcelDims(kind, scale);
    let placed: TownParcel | null = null;
    const attempts = candidateSites(location, kind, scale, edges, rails, rivers);
    const maxReach = kind === "estate_compound" ? 0.24 : 0.21;
    if (kind === "estate_compound") {
      // Estates are reserved superblocks: keep the manor grid-aligned and let
      // its own gated drive run inside the walled compound.
      const centerOptions: Point[] = [location];
      for (const offset of [
        { x: -0.02, y: 0 },
        { x: 0.02, y: 0 },
        { x: 0, y: -0.02 },
        { x: 0, y: 0.02 },
        { x: -0.04, y: 0 },
        { x: 0.04, y: 0 },
      ]) {
        centerOptions.push({ x: location.x + offset.x, y: location.y + offset.y });
      }
      for (const angle of [0, Math.PI / 2]) {
        if (placed) break;
        for (const center of centerOptions) {
          if (district && !pointInPolygon(center, district.polygon)) continue;
          const points = orientedRect(center, angle, dims.width, dims.depth);
          if (!parcelInsideMap(points)) continue;
          if (hitsRoad(points, edges, location.roadId)) continue;
          if (hitsPark(points, parks)) continue;
          if (hitsRiver(points, rivers)) continue;
          if (hitsRail(points, rails)) continue;
          if (placedOverlap(points, parcels)) continue;
          const frontage = gridFacingFrontage(
            center,
            angle,
            dims.width,
            dims.depth,
            edges,
            location.roadId,
          );
          placed = makeParcel(
            `parcel_${location.id}`,
            location.id,
            district,
            frontage.roadId ?? location.roadId ?? null,
            kind,
            scale,
            privacy,
            isLandmark,
            center,
            angle,
            dims,
            seed,
            {
              estate: true,
              secluded: true,
              frontage: frontage.frontage,
            },
          );
          break;
        }
      }
    }
    if (!placed) {
      for (const attempt of attempts) {
        if (district && !pointInPolygon(attempt.center, district.polygon)) continue;
        if (Math.hypot(attempt.center.x - location.x, attempt.center.y - location.y) > maxReach) continue;
        const points = orientedRect(attempt.center, attempt.angle, attempt.width, attempt.depth);
        if (!parcelInsideMap(points)) continue;
        if (hitsRoad(points, edges)) continue;
        if (hitsPark(points, parks)) continue;
        if (hitsRiver(points, rivers)) continue;
        if (kind !== "station" && kind !== "transit_hub" && hitsRail(points, rails)) continue;
        if (placedOverlap(points, parcels)) continue;
        placed = makeParcel(
          `parcel_${location.id}`,
          location.id,
          district,
          attempt.roadId,
          kind,
          scale,
          privacy,
          isLandmark,
          attempt.center,
          attempt.angle,
          { width: attempt.width, depth: attempt.depth },
          seed,
          {
            estate: kind === "estate_compound",
            secluded: kind === "estate_compound",
            frontage: attempt.frontage,
          },
        );
        break;
      }
    }

    if (!placed) {
      // Rotate through road orientations and then try a sparse spiral around the
      // authored coordinate. The fallback keeps a real location mapped.
      const baseAngle =
        attempts[0]?.angle ?? (Math.PI / 4 + ((seed % 3) * Math.PI) / 6);
      const fallbackCenters: Point[] = [location];
      for (let ring = 1; ring <= 10 && fallbackCenters.length < 48; ring += 1) {
        const radius = ring * 0.026;
        const steps = 8;
        for (let step = 0; step < steps; step += 1) {
          const angle = (step / steps) * Math.PI * 2;
          fallbackCenters.push({
            x: location.x + Math.cos(angle) * radius,
            y: location.y + Math.sin(angle) * radius,
          });
        }
      }
      const shrinkLevels = kind === "estate_compound" ? [1] : [1, 0.86, 0.72, 0.6, 0.5];
      for (const shrink of shrinkLevels) {
        if (placed) break;
        const candidateDims = {
          width: dims.width * shrink,
          depth: dims.depth * shrink,
        };
        for (const center of fallbackCenters) {
          if (district && !pointInPolygon(center, district.polygon)) continue;
          const points = orientedRect(center, baseAngle, candidateDims.width, candidateDims.depth);
          if (!parcelInsideMap(points)) continue;
          if (hitsRoad(points, edges)) continue;
          if (kind !== "park" && hitsPark(points, parks)) continue;
          if (hitsRiver(points, rivers)) continue;
          if (kind !== "station" && kind !== "transit_hub" && hitsRail(points, rails)) continue;
          if (placedOverlap(points, parcels)) continue;
          placed = makeParcel(
            `parcel_${location.id}`,
            location.id,
            district,
            attempts[0]?.roadId ?? location.roadId ?? null,
            kind,
            scale,
            privacy,
            isLandmark,
            center,
            baseAngle,
            candidateDims,
            seed,
            {
              estate: kind === "estate_compound",
              secluded: kind === "estate_compound",
            },
          );
          break;
        }
      }
    }

    if (placed) {
      parcels.push(placed);
      anchors[location.id] = placed.center;
      if (placed.estate) {
        // Seclusion is structural: an estate may not share its parcel with the
        // commercial core, and it is checked after all fillers are placed.
        estateSecluded[location.id] = true;
      }
    }
  }

  // Fillers make a quiet city fabric. They are deterministic, low contrast and
  // always placed after real destinations so mapped places stay readable.
  const fillerCandidates = [...edges]
    .filter((edge) => !edge.access && !edge.generated && edge.roadClass !== "private_drive" && edge.roadClass !== "pedestrian")
    .sort((a, b) => a.id.localeCompare(b.id));
  let fillerCount = 0;
  const maxFillers = 120;
  let rng = mulberry32(hashString(`${world.id}:filler`));
  for (const edge of fillerCandidates) {
    if (fillerCount >= maxFillers) break;
    const samples = samplePolyline(edge.points, 0.06, rng() * 0.03);
    for (const sample of samples) {
      if (fillerCount >= maxFillers) break;
      const normal = normalFor(sample.tangent);
      for (const side of [1, -1]) {
        if (fillerCount >= maxFillers) break;
        const width = 0.032 + rng() * 0.018;
        const depth = 0.022 + rng() * 0.014;
        const roadHalf = ROAD_WIDTH[edge.roadClass] / 2;
        const center = {
          x: sample.point.x + normal.x * side * (depth / 2 + roadHalf + 0.0045),
          y: sample.point.y + normal.y * side * (depth / 2 + roadHalf + 0.0045),
        };
        const points = orientedRect(center, Math.atan2(sample.tangent.y, sample.tangent.x), width, depth);
        if (!parcelInsideMap(points)) continue;
        if (!world.districts.some((district) => pointInPolygon(center, district.polygon))) continue;
        if (hitsRoad(points, edges)) continue;
        if (hitsPark(points, parks)) continue;
        if (hitsRiver(points, rivers)) continue;
        if (hitsRail(points, rails)) continue;
        if (placedOverlap(points, parcels)) continue;
        if (parcels.some((parcel) => parcel.estate && Math.hypot(parcel.center.x - center.x, parcel.center.y - center.y) < parcel.width * 0.72)) continue;
        const district = locationDistrict(center as WorldLocationDef, districts);
        const filler = makeParcel(
          `filler_${fillerCount + 1}`,
          null,
          district,
          edge.roadId,
          "filler",
          "small",
          "public",
          false,
          center,
          Math.atan2(sample.tangent.y, sample.tangent.x),
          { width, depth },
          hashString(`${edge.id}:${fillerCount}`),
          { filler: true },
        );
        parcels.push(filler);
        fillerCount += 1;
      }
    }
  }

  // Estate seclusion is measured against every other real (non-filler) parcel.
  for (const parcel of parcels) {
    if (!parcel.estate || !parcel.locationId) continue;
    const center = parcel.center;
    const nearest = parcels
      .filter((other) => !other.filler && other.locationId !== parcel.locationId)
      .map((other) => Math.hypot(other.center.x - center.x, other.center.y - center.y))
      .sort((a, b) => a - b)[0];
    estateSecluded[parcel.locationId] = nearest === undefined || nearest > parcel.width * 0.42;
    parcel.secluded = estateSecluded[parcel.locationId]!;
  }

  return { parcels, estateSecluded };
}

function buildRoutes(world: WorldDef, edges: TownEdge[]): TownRoadRoute[] {
  const routes: TownRoadRoute[] = [];
  const seen = new Set<string>();
  for (const edge of edges) {
    if (seen.has(edge.roadId)) continue;
    const group = edges.filter((candidate) => candidate.roadId === edge.roadId);
    if (group.length === 0) continue;
    seen.add(edge.roadId);
    // Keep author order where possible for legacy multi-segment roads.
    const points: Point[] = [];
    for (const item of group) {
      for (const point of item.points) {
        const last = points[points.length - 1];
        if (last && Math.hypot(last.x - point.x, last.y - point.y) < 1e-6) continue;
        points.push(point);
      }
    }
    routes.push({
      id: edge.roadId,
      name: edge.name,
      roadClass: edge.roadClass,
      points,
      access: edge.access,
      generated: edge.generated,
      locationId: edge.locationId,
    });
  }
  // Routes from an authored multi-segment road may be split by generated edges;
  // merge those pieces back where they share the same road.
  for (const route of routes) {
    if (!route.generated) continue;
    const authored = world.roads.find((road) => road.id === route.id);
    if (!authored) continue;
    route.name = authored.name;
    route.roadClass = authored.class ?? route.roadClass;
  }
  return routes;
}

interface PlannedGridLine {
  value: number;
  id: string;
  name: string;
  roadClass: RoadClass;
}

interface RoadLineInfo {
  points: Point[];
  horizontal: boolean;
  vertical: boolean;
  fullSpan: boolean;
  xSpread: number;
  ySpread: number;
  meanX: number;
  meanY: number;
}

function roadLineInfo(points: Point[]): RoadLineInfo {
  const bounds = polygonBounds(points);
  const xSpread = bounds.maxX - bounds.minX;
  const ySpread = bounds.maxY - bounds.minY;
  const horizontal = xSpread >= ySpread * 2.5 && xSpread > 0.2;
  const vertical = ySpread >= xSpread * 2.5 && ySpread > 0.2;
  const fullSpan =
    (horizontal && bounds.minX <= 0.03 && bounds.maxX >= 0.97) ||
    (vertical && bounds.minY <= 0.03 && bounds.maxY >= 0.97);
  return {
    points,
    horizontal,
    vertical,
    fullSpan,
    xSpread,
    ySpread,
    meanX: (bounds.minX + bounds.maxX) / 2,
    meanY: (bounds.minY + bounds.maxY) / 2,
  };
}

function roadPathPoints(
  road: WorldDef["roads"][number],
  nodeById: Map<string, RoadNodeDef>,
): Point[] | null {
  if (road.nodeIds && road.nodeIds.length >= 2) {
    const points = road.nodeIds
      .map((nodeId) => nodeById.get(nodeId))
      .filter((node): node is RoadNodeDef => Boolean(node))
      .map((node) => ({ x: node.x, y: node.y }));
    if (points.length >= 2) return dedupePoints(points);
  }
  if (road.points && road.points.length >= 2) return dedupePoints(road.points);
  return null;
}

function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0.5;
  if (sorted.length === 1) return sorted[0]!;
  const position = (sorted.length - 1) * q;
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  const weight = position - lower;
  return sorted[lower]! * (1 - weight) + sorted[upper]! * weight;
}

function inferGridValues(world: WorldDef, axis: "x" | "y"): number[] {
  const values = world.locations.map((location) => (axis === "x" ? location.x : location.y));
  if (values.length === 0) {
    for (const district of world.districts) {
      const centroid = polygonCentroid(district.polygon);
      values.push(axis === "x" ? centroid.x : centroid.y);
    }
  }
  const sorted = values.sort((a, b) => a - b);
  const count = Math.max(3, Math.min(5, Math.round(Math.sqrt(sorted.length))));
  const lines: number[] = [];
  for (let index = 0; index < count; index += 1) {
    const value = quantile(sorted, (index + 0.5) / count);
    const clamped = Math.max(0.1, Math.min(0.9, value));
    if (!lines.some((line) => Math.abs(line - clamped) < 0.035)) lines.push(clamped);
  }
  if (lines.length < 3) {
    for (const fallback of [0.25, 0.5, 0.75]) {
      if (!lines.some((line) => Math.abs(line - fallback) < 0.035)) lines.push(fallback);
    }
  }
  return lines.sort((a, b) => a - b).slice(0, 5);
}

function plannedLineName(orientation: "row" | "col", index: number, used: Set<string>): string {
  const bases =
    orientation === "row"
      ? ["North Row", "Civic Row", "Central Row", "Market Row", "South Row", "Riverside Row"]
      : ["West Lane", "Old Town Lane", "Midtown Street", "Station Way", "Riverside Way", "East Lane"];
  let candidate = bases[Math.min(index, bases.length - 1)]!;
  let suffix = 2;
  while (used.has(candidate)) {
    candidate = `${bases[Math.min(index, bases.length - 1)]!} ${suffix}`;
    suffix += 1;
  }
  used.add(candidate);
  return candidate;
}

/**
 * Compile any governed town into a read-only planned orthogonal grid. Legacy
 * latitudes are quantized into grid lines; authored grid roads keep their ids,
 * names and classes. Private drives and partial pedestrian lanes survive as
 * explicit spurs. The caller's world object is never mutated.
 */
function compilePlannedGrid(world: WorldDef): WorldDef {
  const nodeById = new Map((world.roadNodes ?? []).map((node) => [node.id, node]));
  const roadData = world.roads
    .map((road) => {
      const points = roadPathPoints(road, nodeById);
      if (!points) return null;
      return {
        road,
        points,
        info: roadLineInfo(points),
      };
    })
    .filter(
      (
        entry,
      ): entry is {
        road: WorldDef["roads"][number];
        points: Point[];
        info: RoadLineInfo;
      } => Boolean(entry),
    );

  const usableMetadata = roadData.filter((entry) => {
    const special =
      entry.road.class === "private_drive" || entry.road.class === "pedestrian";
    return !special || entry.info.fullSpan;
  });
  const detectedRows = usableMetadata
    .filter((entry) => entry.info.horizontal && entry.info.fullSpan)
    .map((entry) => entry.info.meanY);
  const detectedCols = usableMetadata
    .filter((entry) => entry.info.vertical && entry.info.fullSpan)
    .map((entry) => entry.info.meanX);
  const uniqueSorted = (values: number[]): number[] =>
    values
      .sort((a, b) => a - b)
      .filter((value, index) => index === 0 || Math.abs(value - values[index - 1]!) > 0.025);
  const rowValues =
    uniqueSorted(detectedRows).length >= 2 ? uniqueSorted(detectedRows) : inferGridValues(world, "y");
  const colValues =
    uniqueSorted(detectedCols).length >= 2 ? uniqueSorted(detectedCols) : inferGridValues(world, "x");

  const metadataCandidates = usableMetadata
    .map((entry) => ({
      entry,
      roadClass: entry.road.class ?? inferRoadClass(entry.road),
    }))
    .filter(({ entry }) => entry.info.horizontal || entry.info.vertical);
  const usedCandidates = new Set<number>();
  const usedNames = new Set<string>();
  const makeLines = (values: number[], orientation: "row" | "col"): PlannedGridLine[] => {
    const lines = values.map((value, index) => {
      let best: { index: number; distance: number } | null = null;
      for (let candidateIndex = 0; candidateIndex < metadataCandidates.length; candidateIndex += 1) {
        if (usedCandidates.has(candidateIndex)) continue;
        const { entry } = metadataCandidates[candidateIndex]!;
        const matchesOrientation = orientation === "row" ? entry.info.horizontal : entry.info.vertical;
        if (!matchesOrientation) continue;
        const candidateValue = orientation === "row" ? entry.info.meanY : entry.info.meanX;
        const distance = Math.abs(candidateValue - value);
        if (distance > 0.2) continue;
        if (!best || distance < best.distance) best = { index: candidateIndex, distance };
      }
      if (best) {
        usedCandidates.add(best.index);
        const candidate = metadataCandidates[best.index]!;
        const name = candidate.entry.road.name;
        usedNames.add(name);
        return {
          value,
          id: candidate.entry.road.id,
          name,
          roadClass: candidate.roadClass,
        } satisfies PlannedGridLine;
      }
      // Unmatched lines default to quiet local streets. Hierarchy is restored
      // below if the authored world supplied no class at all.
      const name = plannedLineName(orientation, index, usedNames);
      return {
        value,
        id: `${orientation === "row" ? "grid_row" : "grid_col"}_${index + 1}`,
        name,
        roadClass: "local",
      } satisfies PlannedGridLine;
    });
    return lines;
  };
  const rows = makeLines(rowValues, "row");
  const cols = makeLines(colValues, "col");

  const hasClass = (roadClass: RoadClass): boolean =>
    [...rows, ...cols].some((line) => line.roadClass === roadClass);
  if (!hasClass("arterial")) {
    const center = rows[Math.floor(rows.length / 2)];
    if (center) center.roadClass = "arterial";
  }
  if (!hasClass("collector")) {
    const center = cols[Math.floor(cols.length / 2)];
    if (center) center.roadClass = "collector";
  }
  if (!hasClass("local")) {
    const outer = rows[0] ?? cols[0];
    if (outer) outer.roadClass = "local";
  }

  // A preserved lane that lies exactly on a grid row/column duplicates the
  // grid street edge-to-edge; drop it instead of drawing two roads on top of
  // each other.
  const onGridLine = (points: Point[]): boolean =>
    points.every((point) => rows.some((row) => Math.abs(row.value - point.y) < 0.02)) ||
    points.every((point) => cols.some((col) => Math.abs(col.value - point.x) < 0.02));
  const preservedRoads = roadData.filter((entry) => {
    if (!entry.road.nodeIds || entry.road.nodeIds.length < 2) return false;
    if (entry.road.class === "private_drive") return !onGridLine(entry.points);
    if (entry.road.class === "pedestrian" && !entry.info.fullSpan) {
      return !onGridLine(entry.points);
    }
    return false;
  });

  const nodes: RoadNodeDef[] = [];
  const nodeByKey = new Map<string, RoadNodeDef>();
  const nodeIdSet = new Set<string>();
  const authoredByKey = new Map<string, RoadNodeDef>();
  for (const node of world.roadNodes ?? []) {
    authoredByKey.set(roundPointKey(node), node);
  }
  const addNode = (
    point: Point,
    fallbackId: string,
    preferredKind: RoadNodeKind,
  ): RoadNodeDef => {
    const key = roundPointKey(point);
    const existing = nodeByKey.get(key);
    if (existing) return existing;
    const authored = authoredByKey.get(key);
    let id = authored?.id ?? fallbackId;
    let suffix = 2;
    while (nodeIdSet.has(id) && !nodeByKey.has(key)) {
      id = `${fallbackId}_${suffix}`;
      suffix += 1;
    }
    const node: RoadNodeDef = {
      id,
      x: roundCoord(point.x),
      y: roundCoord(point.y),
      kind: authored?.kind ?? preferredKind,
    };
    nodes.push(node);
    nodeByKey.set(key, node);
    nodeIdSet.add(id);
    return node;
  };

  const boundaryKind = (point: Point): RoadNodeKind =>
    point.x <= 0.001 || point.x >= 0.999 || point.y <= 0.001 || point.y >= 0.999
      ? "edge"
      : "junction";

  const intersectionIds = new Map<string, string>();
  for (let rowIndex = 0; rowIndex < rows.length; rowIndex += 1) {
    for (let colIndex = 0; colIndex < cols.length; colIndex += 1) {
      const node = addNode(
        { x: cols[colIndex]!.value, y: rows[rowIndex]!.value },
        `grid_j_${rowIndex + 1}_${colIndex + 1}`,
        "junction",
      );
      intersectionIds.set(`${rowIndex}:${colIndex}`, node.id);
    }
  }

  const roads: WorldDef["roads"] = [];
  const roadIds = new Set<string>();
  for (let rowIndex = 0; rowIndex < rows.length; rowIndex += 1) {
    const line = rows[rowIndex]!;
    const west = addNode({ x: 0, y: line.value }, `grid_h_${rowIndex + 1}_w`, "edge");
    const east = addNode({ x: 1, y: line.value }, `grid_h_${rowIndex + 1}_e`, "edge");
    const nodeIds = [
      west.id,
      ...cols.map((_, colIndex) => intersectionIds.get(`${rowIndex}:${colIndex}`)!),
      east.id,
    ];
    roads.push({ id: line.id, name: line.name, class: line.roadClass, nodeIds });
    roadIds.add(line.id);
  }
  for (let colIndex = 0; colIndex < cols.length; colIndex += 1) {
    const line = cols[colIndex]!;
    const north = addNode({ x: line.value, y: 0 }, `grid_v_${colIndex + 1}_n`, "edge");
    const south = addNode({ x: line.value, y: 1 }, `grid_v_${colIndex + 1}_s`, "edge");
    const nodeIds = [
      north.id,
      ...rows.map((_, rowIndex) => intersectionIds.get(`${rowIndex}:${colIndex}`)!),
      south.id,
    ];
    roads.push({ id: line.id, name: line.name, class: line.roadClass, nodeIds });
    roadIds.add(line.id);
  }

  for (const entry of preservedRoads) {
    if (roadIds.has(entry.road.id)) continue;
    // Preserve every node referenced by the private drive or pedestrian lane.
    for (const nodeId of entry.road.nodeIds ?? []) {
      const authored = nodeById.get(nodeId);
      if (!authored) continue;
      addNode({ x: authored.x, y: authored.y }, authored.id, authored.kind);
    }
    roads.push({
      ...entry.road,
      nodeIds: entry.road.nodeIds,
    });
    roadIds.add(entry.road.id);
  }

  return {
    ...world,
    layoutArchetype: "planned_grid",
    roadNodes: nodes,
    roads,
  };
}

function keepParksOffRivers(parks: ParkDef[], rivers: RiverDef[]): ParkDef[] {
  if (parks.length === 0 || rivers.length === 0) return parks;
  return parks.map((park) => {
    let polygon = park.polygon.map((point) => ({ ...point }));
    for (const river of rivers) {
      const bounds = polygonBounds(river.points);
      const horizontal = bounds.maxX - bounds.minX >= bounds.maxY - bounds.minY;
      const base = horizontal
        ? river.points.reduce((sum, point) => sum + point.y, 0) / Math.max(1, river.points.length)
        : river.points.reduce((sum, point) => sum + point.x, 0) / Math.max(1, river.points.length);
      const half = (RIVER_WIDTH[river.width] ?? RIVER_WIDTH.medium) / 2 + 0.012;
      const riverMin = base - half;
      const riverMax = base + half;
      const parkBounds = polygonBounds(polygon);
      const parkMin = horizontal ? parkBounds.minY : parkBounds.minX;
      const parkMax = horizontal ? parkBounds.maxY : parkBounds.maxX;
      if (parkMax <= riverMin || parkMin >= riverMax) continue;
      const height = parkMax - parkMin;
      const aboveRoom = riverMin - 0.02;
      const belowRoom = 0.98 - riverMax;
      const center = (parkMin + parkMax) / 2;
      const placeAbove = center <= base ? aboveRoom >= 0.03 : belowRoom < 0.03;
      const available = placeAbove ? aboveRoom : belowRoom;
      if (available < 0.03) continue;
      const newHeight = Math.min(height, available);
      const newMin = placeAbove ? riverMin - newHeight : riverMax;
      const scale = height > 1e-6 ? newHeight / height : 1;
      polygon = polygon.map((point) => {
        const value = horizontal ? point.y : point.x;
        const mapped = newMin + (value - parkMin) * scale;
        return horizontal ? { ...point, y: mapped } : { ...point, x: mapped };
      });
    }
    return { ...park, polygon };
  });
}

function normalizePlannedCorridors(world: WorldDef): WorldDef {
  const rivers: RiverDef[] = world.rivers.map((river) => {
    const bounds = polygonBounds(river.points);
    const xSpread = bounds.maxX - bounds.minX;
    const ySpread = bounds.maxY - bounds.minY;
    const horizontal = xSpread >= ySpread;
    const base = horizontal
      ? river.points.reduce((sum, point) => sum + point.y, 0) / Math.max(1, river.points.length)
      : river.points.reduce((sum, point) => sum + point.x, 0) / Math.max(1, river.points.length);
    const amplitude = Math.min(0.016, Math.max(0.006, (horizontal ? ySpread : xSpread) * 0.35));
    const phase = (hashString(river.id) % 360) * (Math.PI / 180);
    const points: Point[] = [];
    for (let index = 0; index <= 8; index += 1) {
      const t = index / 8;
      const meander = Math.sin(t * Math.PI * 2 + phase) * amplitude;
      points.push(
        horizontal
          ? { x: t, y: clamp01(base + meander) }
          : { x: clamp01(base + meander), y: t },
      );
    }
    return { ...river, points };
  });
  const gridRows: number[] = [];
  const gridCols: number[] = [];
  for (const road of world.roads) {
    const path = roadPathPoints(road, new Map((world.roadNodes ?? []).map((node) => [node.id, node])));
    if (!path) continue;
    const info = roadLineInfo(path);
    if (info.horizontal && info.fullSpan) gridRows.push(info.meanY);
    if (info.vertical && info.fullSpan) gridCols.push(info.meanX);
  }
  const avoidGrid = (value: number, lines: number[]): number => {
    const sorted = [...new Set(lines)].sort((a, b) => a - b);
    const hit = sorted.find((line) => Math.abs(line - value) < 0.04);
    if (hit === undefined) return value;
    // Nudge just off the grid road instead of jumping to a far block midpoint,
    // so a rail line stays alongside its station stop.
    return clamp01(hit + (value >= hit ? 0.05 : -0.05));
  };
  const transitLines: TransitLineDef[] = world.transitLines.map((line) => {
    const bounds = polygonBounds(line.points);
    const horizontal = bounds.maxX - bounds.minX >= bounds.maxY - bounds.minY;
    const stops = (line.stopIds ?? [])
      .map((id) => world.locations.find((location) => location.id === id))
      .filter((location): location is WorldLocationDef => Boolean(location));
    const base =
      stops.length > 0
        ? stops.reduce((sum, location) => sum + (horizontal ? location.y : location.x), 0) / stops.length
        : horizontal
          ? line.points.reduce((sum, point) => sum + point.y, 0) / Math.max(1, line.points.length)
          : line.points.reduce((sum, point) => sum + point.x, 0) / Math.max(1, line.points.length);
    const baseCoordinate = avoidGrid(base, horizontal ? gridRows : gridCols);
    const points = horizontal
      ? [{ x: 0, y: baseCoordinate }, { x: 0.35, y: baseCoordinate }, { x: 0.7, y: baseCoordinate }, { x: 1, y: baseCoordinate }]
      : [{ x: baseCoordinate, y: 0 }, { x: baseCoordinate, y: 0.35 }, { x: baseCoordinate, y: 0.7 }, { x: baseCoordinate, y: 1 }];
    return { ...line, points };
  });
  const parks = keepParksOffRivers(world.parks, rivers);
  return { ...world, rivers, transitLines, parks };
}

export function townLayoutArchetype(world: WorldDef): LayoutArchetype {
  return world.layoutArchetype ?? "planned_grid";
}

export function buildTownLayout(world: WorldDef): TownLayout {
  const archetype = townLayoutArchetype(world);
  const planned =
    archetype === "planned_grid"
      ? normalizePlannedCorridors(compilePlannedGrid(world))
      : world;
  const districts = buildDistricts(planned);
  const rivers = buildRivers(planned);
  const rails = buildRails(planned);
  const parks = buildParks(planned);

  const base = buildTownGraph(planned, { includeAccess: false });
  let graph = base.graph;
  const edges = base.edges;
  const bridges = buildBridges(planned, edges, rivers, rails, planned.transitLines);

  const bridgeTargets: Record<string, Point> = {};
  const bridgeIds: Record<string, string> = {};
  const bridgeLocationIds: string[] = [];
  const droppedBridgeLocationIds: string[] = [];
  const bridgeLocations = planned.locations
    .filter((location) => inferKind(location) === "bridge")
    .sort((a, b) => a.id.localeCompare(b.id));
  for (const location of bridgeLocations) {
    const candidates = bridges
      .filter((bridge) => !bridge.locationId)
      .sort(
        (a, b) =>
          Math.hypot(a.point.x - location.x, a.point.y - location.y) -
          Math.hypot(b.point.x - location.x, b.point.y - location.y),
      );
    const chosen = candidates[0];
    if (chosen) {
      chosen.locationId = location.id;
      bridgeTargets[location.id] = chosen.point;
      bridgeIds[location.id] = chosen.id;
      bridgeLocationIds.push(location.id);
    } else {
      // No road/rail crossing exists: drop the bogus inland marker rather than
      // floating it over land. It stays clickable at the nearest river edge.
      droppedBridgeLocationIds.push(location.id);
      const river = rivers
        .map((candidate) => ({ candidate, nearest: nearestPointOnPolyline(location, candidate.points) }))
        .sort((a, b) => a.nearest.distance - b.nearest.distance)[0];
      if (river) bridgeTargets[location.id] = river.nearest.point;
    }
  }

  const anchors: Record<string, Point> = {};
  for (const location of planned.locations) anchors[location.id] = { x: location.x, y: location.y };
  for (const location of planned.locations) {
    if (bridgeTargets[location.id]) anchors[location.id] = bridgeTargets[location.id]!;
  }

  const { parcels } = buildParcels(
    planned,
    districts,
    edges,
    rails,
    rivers,
    parks,
    anchors,
    bridgeTargets,
    bridgeIds,
  );
  const parcelByLocation = new Map<string, TownParcel>();
  for (const parcel of parcels) {
    if (parcel.locationId) parcelByLocation.set(parcel.locationId, parcel);
  }
  for (const parcel of parcels) {
    if (parcel.locationId) anchors[parcel.locationId] = parcel.center;
  }

  const finalGraph = buildTownGraph(planned, {
    includeAccess: true,
    locationAnchors: anchors,
    locationParcels: Object.fromEntries(parcelByLocation),
  });
  graph = finalGraph.graph;

  const districtNodeIds = finalGraph.districtNodeIds;
  const locationAccess = finalGraph.locationAccess;
  const locationAnchors: TownAnchor[] = [];
  for (const location of planned.locations) {
    const kind = inferKind(location);
    const scale = inferScale(kind, location);
    const privacy = inferPrivacy(kind, location);
    const district = locationDistrict(location, districts);
    const parcel = parcelByLocation.get(location.id);
    locationAnchors.push({
      locationId: location.id,
      point: anchors[location.id] ?? { x: location.x, y: location.y },
      parcelId: parcel?.id ?? null,
      roadId: location.roadId ?? locationAccess[location.id]?.roadId ?? undefined,
      districtId: district?.id ?? null,
      districtName: district?.name ?? "Open town",
      kind,
      scale,
      privacy,
      isLandmark: location.isLandmark ?? location.importance === "primary",
      bridgeId: bridgeIds[location.id],
      snappedBridge: bridgeLocationIds.includes(location.id),
    });
  }

  return {
    graph,
    roads: buildRoutes(planned, graph.edges),
    districts,
    rivers,
    rails,
    bridges,
    parks,
    parcels,
    anchors: locationAnchors,
    locationAccess,
    districtNodeIds,
    bridgeLocationIds,
    droppedBridgeLocationIds,
  };
}

/** BFS reachability helper used by validation, tests and the harness. */
export function townGraphReachableNodeIds(graph: TownGraph, startNodeId = graph.mainNodeId): Set<string> {
  const seen = new Set<string>([startNodeId]);
  const queue = [startNodeId];
  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const next of graph.adjacency[current] ?? []) {
      if (seen.has(next)) continue;
      seen.add(next);
      queue.push(next);
    }
  }
  return seen;
}

export function townLayoutAudit(layout: TownLayout): TownLayoutAudit {
  const reachable = townGraphReachableNodeIds(layout.graph);
  const floatingArterialIds = layout.graph.edges
    .filter(
      (edge) =>
        edge.roadClass === "arterial" &&
        !(reachable.has(edge.from) && reachable.has(edge.to)),
    )
    .map((edge) => edge.id);
  const overlapping: Array<[string, string]> = [];
  for (let i = 0; i < layout.parcels.length; i += 1) {
    for (let j = i + 1; j < layout.parcels.length; j += 1) {
      const first = layout.parcels[i]!;
      const second = layout.parcels[j]!;
      if (first.special === "park" && second.special === "park") continue;
      if (polygonsIntersect(first.points, second.points)) overlapping.push([first.id, second.id]);
    }
  }
  const estateViolations: string[] = [];
  for (const parcel of layout.parcels) {
    if (!parcel.estate || !parcel.locationId) continue;
    const access = layout.locationAccess[parcel.locationId];
    const gate = layout.graph.nodes.find(
      (node) => node.kind === "gate" && node.id === access?.nodeId,
    );
    const privateDrive = layout.graph.edges.some(
      (edge) =>
        edge.roadClass === "private_drive" &&
        (edge.locationId === parcel.locationId ||
          (access?.nodeId && (edge.from === access.nodeId || edge.to === access.nodeId))),
    );
    const largeEnough = parcel.area >= STANDARD_LOT_AREA * 3;
    if (!parcel.secluded || !largeEnough || !gate || !privateDrive) {
      estateViolations.push(parcel.locationId);
    }
  }
  const inlandBridgeLocationIds = layout.anchors
    .filter((anchor) => anchor.kind === "bridge" && !anchor.snappedBridge)
    .map((anchor) => anchor.locationId);
  return {
    connected: layout.graph.connected,
    unreachableLocationIds: layout.graph.unreachableLocationIds,
    unreachableDistrictIds: layout.graph.unreachableDistrictIds,
    floatingArterialIds,
    inlandBridgeLocationIds,
    overlappingParcelIds: overlapping,
    estateViolations,
  };
}

/**
 * Add only the generated link roads to a freshly generated world. Location
 * access lanes stay render-only. Bridge landmarks are moved onto real river
 * crossings. Legacy/imported worlds never call this, so their JSON and ids stay
 * byte-for-byte intact.
 */
export function repairTownWorld(world: WorldDef): {
  world: WorldDef;
  changed: boolean;
  injectedRoadIds: string[];
  snappedBridgeLocationIds: string[];
} {
  const copy: WorldDef = {
    ...world,
    districts: world.districts.map((district) => ({
      ...district,
      zone: normalizeDistrictZone(district.zone, district.name),
    })),
    locations: world.locations.map((location) => ({ ...location })),
    roads: world.roads.map((road) => ({ ...road })),
    roadNodes: world.roadNodes ? world.roadNodes.map((node) => ({ ...node })) : undefined,
    transitLines: world.transitLines,
    rivers: world.rivers,
    parks: world.parks,
  };
  const injectedRoadIds: string[] = [];
  const archetype = townLayoutArchetype(world);
  if (archetype === "planned_grid") {
    // Generated modern/governed worlds are written back as a real grid, so
    // saved data matches the resolved plan. Legacy render only resolves it in
    // memory (buildTownLayout) and never calls this repair function.
    const compiled = normalizePlannedCorridors(compilePlannedGrid(copy));
    const originalRoadIds = new Set(copy.roads.map((road) => road.id));
    copy.layoutArchetype = "planned_grid";
    copy.roadNodes = compiled.roadNodes;
    copy.roads = compiled.roads;
    copy.rivers = compiled.rivers;
    copy.transitLines = compiled.transitLines;
    copy.parks = compiled.parks;
    for (const road of compiled.roads) {
      if (!originalRoadIds.has(road.id)) injectedRoadIds.push(road.id);
    }
    // roadId must name the street the place actually fronts, not a road on the
    // far side of the map. Clear stale hints before parcel placement so a
    // far-away authored road cannot drag the parcel across the map; the layout
    // then seats each parcel on the nearest road and reports its frontage.
    // Gated estates keep their own private_drive as the frontage hint so the
    // manor can sit at its gate instead of being pushed onto a public street.
    const nodeById = new Map((copy.roadNodes ?? []).map((node) => [node.id, node]));
    const roadPaths = copy.roads
      .map((road) => ({ road, points: roadPathPoints(road, nodeById) }))
      .filter((entry): entry is { road: WorldDef["roads"][number]; points: Point[] } =>
        Boolean(entry.points && entry.points.length >= 2),
      );
    for (const location of copy.locations) {
      const kind = inferKind(location);
      const privacy = inferPrivacy(kind, location);
      if (kind === "estate_compound" || privacy === "private_gated") {
        const privateRoad = roadPaths
          .filter((entry) => entry.road.class === "private_drive")
          .map((entry) => ({
            entry,
            distance: nearestPointOnPolyline(location, entry.points).distance,
          }))
          .sort((a, b) => a.distance - b.distance)[0];
        if (privateRoad) {
          location.roadId = privateRoad.entry.road.id;
          continue;
        }
      }
      delete location.roadId;
    }
    let layout = buildTownLayout(copy);
    const roadIds = new Set(copy.roads.map((road) => road.id));
    const roadById = new Map(copy.roads.map((road) => [road.id, road]));
    for (const location of copy.locations) {
      if (location.roadId && roadById.get(location.roadId)?.class === "private_drive") continue;
      const accessRoadId = layout.locationAccess[location.id]?.roadId;
      if (accessRoadId && roadIds.has(accessRoadId)) {
        location.roadId = accessRoadId;
      }
    }
    layout = buildTownLayout(copy);
    const snappedBridgeLocationIds: string[] = [];
    for (const location of copy.locations) {
      if (inferKind(location) !== "bridge") continue;
      const anchor = layout.anchors.find((candidate) => candidate.locationId === location.id);
      if (anchor?.snappedBridge && anchor.bridgeId) {
        location.x = anchor.point.x;
        location.y = anchor.point.y;
        snappedBridgeLocationIds.push(location.id);
      }
    }
    return {
      world: copy,
      changed:
        injectedRoadIds.length > 0 ||
        snappedBridgeLocationIds.length > 0 ||
        JSON.stringify(copy.roads) !== JSON.stringify(world.roads) ||
        JSON.stringify(copy.rivers) !== JSON.stringify(world.rivers) ||
        JSON.stringify(copy.transitLines) !== JSON.stringify(world.transitLines) ||
        JSON.stringify(copy.parks) !== JSON.stringify(world.parks) ||
        JSON.stringify(copy.locations) !== JSON.stringify(world.locations),
      injectedRoadIds,
      snappedBridgeLocationIds,
    };
  }

  copy.parks = keepParksOffRivers(copy.parks, copy.rivers);
  const layout = buildTownLayout(copy);
  const generatedRoads = layout.graph.edges.filter(
    (edge) =>
      edge.generated &&
      !edge.access &&
      (edge.generatedReason === "component" ||
        edge.generatedReason === "district" ||
        edge.generatedReason === "deadend"),
  );
  const generatedNodes = layout.graph.nodes.filter(
    (node) =>
      node.generated &&
      generatedRoads.some((edge) => edge.nodeIds.includes(node.id)),
  );
  const nodeIds = new Set(copy.roadNodes?.map((node) => node.id) ?? []);
  const roads = [...copy.roads];
  for (const edge of generatedRoads) {
    if (roads.some((road) => road.id === edge.roadId)) continue;
    // A generated road only injects when its endpoints are real graph nodes.
    const nodeIdsList = edge.nodeIds;
    if (nodeIdsList.length < 2) continue;
    roads.push({
      id: edge.roadId,
      name: edge.name,
      class: edge.roadClass,
      nodeIds: nodeIdsList,
    });
    injectedRoadIds.push(edge.roadId);
  }
  copy.roads = roads;
  if (generatedRoads.length > 0) {
    copy.roadNodes = [...(copy.roadNodes ?? [])];
    for (const node of generatedNodes) {
      if (nodeIds.has(node.id)) continue;
      nodeIds.add(node.id);
      copy.roadNodes.push({ id: node.id, x: node.point.x, y: node.point.y, kind: node.kind });
    }
  }
  const snappedBridgeLocationIds: string[] = [];
  for (const location of copy.locations) {
    if (inferKind(location) !== "bridge") continue;
    const anchor = layout.anchors.find((candidate) => candidate.locationId === location.id);
    if (anchor?.snappedBridge && anchor.bridgeId) {
      location.x = anchor.point.x;
      location.y = anchor.point.y;
      snappedBridgeLocationIds.push(location.id);
    }
  }
  return {
    world: copy,
    changed:
      injectedRoadIds.length > 0 ||
      snappedBridgeLocationIds.length > 0 ||
      JSON.stringify(copy.parks) !== JSON.stringify(world.parks),
    injectedRoadIds,
    snappedBridgeLocationIds,
  };
}

export function locationKindOf(location: WorldLocationDef): LocationKind {
  return inferKind(location);
}

export function locationScaleOf(location: WorldLocationDef): LocationScale {
  const kind = inferKind(location);
  return inferScale(kind, location);
}

export function locationPrivacyOf(location: WorldLocationDef): LocationPrivacy {
  return inferPrivacy(inferKind(location), location);
}

export function locationLandmarkOf(location: WorldLocationDef): boolean {
  return location.isLandmark ?? location.importance === "primary";
}

export function locationCategoryOf(location: WorldLocationDef): LocationCategory {
  return location.category;
}

/** Plain-English role used by hover cards. */
export function locationRoleLabel(location: WorldLocationDef): string {
  const kind = inferKind(location);
  const privacy = inferPrivacy(kind, location);
  const role: Record<LocationKind, string> = {
    hq_tower: "Corporate flagship",
    office: "Office block",
    arena: "Live arena",
    dome: "Live dome",
    concert_hall: "Concert hall",
    studio: "Production campus",
    estate_compound: "Private gated manor",
    commercial: "Shop arcade",
    shop: "Shop",
    cafe: "Cafe",
    market: "Market arcade",
    nightlife: "Nightlife arcade",
    station: "Transit hub",
    transit_hub: "Transit hub",
    hotel: "Boutique hotel",
    apartments: "Apartment block",
    dorm: "Talent dorms",
    house: "Residence",
    park: "Park",
    waterfront: "Waterfront promenade",
    bridge: "River bridge",
    civic: "Civic building",
    school: "School",
    industrial: "Works",
    plaza: "Public plaza",
    landmark: "Landmark",
    other: "Destination",
  };
  if (privacy === "private_gated" && kind !== "estate_compound") return `${role[kind]} · private`;
  return role[kind];
}

export function districtForLocation(
  location: WorldLocationDef,
  layout: TownLayout,
): TownDistrict | null {
  return (
    layout.districts.find((district) => district.id === location.districtId) ??
    layout.districts.find((district) => pointInPolygon(location, district.polygon)) ??
    null
  );
}

/** Merge bridges, radial connector geometry and edge bounds for validation. */
export function townRoadGraphIssueCounts(layout: TownLayout): {
  disconnectedComponents: number;
  floatingEdges: number;
  unreachableLocations: number;
} {
  const reachable = townGraphReachableNodeIds(layout.graph);
  return {
    disconnectedComponents: layout.graph.components.length,
    floatingEdges: layout.graph.edges.filter(
      (edge) => !reachable.has(edge.from) || !reachable.has(edge.to),
    ).length,
    unreachableLocations: layout.graph.unreachableLocationIds.length,
  };
}

export function bridgeForLocation(layout: TownLayout, locationId: string): TownBridge | null {
  return layout.bridges.find((bridge) => bridge.locationId === locationId) ?? null;
}
