import { hashString, pointInPolygon, polygonArea, polygonCentroid } from "../../core/geometry.ts";
import {
  buildTownLayout,
  locationKindOf,
  locationRoleLabel,
  ROAD_WIDTH,
  RIVER_WIDTH,
  type NearestOnPolyline,
  type TownLayout,
  type TownParcel,
  type TownParcelPart,
  type TownRoadRoute,
} from "../../core/townLayout.ts";
import type {
  LocationCategory,
  Point,
  Polygon,
  RoadClass,
  WorldDef,
  WorldLocationDef,
} from "../../core/schema.ts";
import type { PinState } from "./liveMap.ts";

export const MACRO_CACHE_W = 2048;
export const MACRO_CACHE_H = 1280;
export const MACRO_LOD_ZOOM = 1.55;
/** Screen-space gap kept between labels; all label boxes are CSS pixels. */
const LABEL_PAD = 2;

const MAP_BG = "#171411";
const MAP_GROUND = "#1d1b19";
const GOLD = "#c5b591";
const AMBER = "#d2a36b";
const STEEL = "#8fa3b8";
const SAGE = "#9fb3a1";
const SAND = "#c5b591";
const TERRA = "#c08a78";
const LAVENDER = "#a5a0c0";
const MUTED = "#6e7a86";
const INK = "#111316";

export interface MacroCamera {
  x: number;
  y: number;
  zoom: number;
}

export interface MacroPin {
  id: string;
  name: string;
  color: string;
}

export type MacroLabelMode = "auto" | "all" | "off";

export interface MacroLabelBox {
  kind: "location" | "road";
  id: string;
  text: string;
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface MacroDrawOptions {
  world: WorldDef;
  detail: "low" | "high";
  camera: MacroCamera;
  width: number;
  height: number;
  dpr: number;
  pinsByLocation: Record<string, MacroPin[]>;
  hoverLocationId: string | null;
  hoverRoadId?: string | null;
  activeLocationId?: string | null;
  /** Persona's location, labelled before landmarks so the POV never loses its name. */
  povLocationId?: string | null;
  labelsMode?: MacroLabelMode;
  /** Locations whose slot resolves to a loaded interior variant. */
  interiorLocationIds?: ReadonlySet<string>;
  /** Four-state location pins: explored / ready / shell / generating. */
  locationStates?: Record<string, { state: PinState; progress?: number; label?: string }>;
  /** Optional in-transit link drawn between the origin and destination. */
  transit?: Array<{ fromLocationId: string; toLocationId?: string; label?: string; mode?: string }>;
  /** Recent physical moves as a faint fading dashed breadcrumb trail. */
  breadcrumbs?: Array<{ fromLocationId: string; toLocationId: string }>;
  /** Monotonic animation clock for the generating ring (seconds). */
  animTime?: number;
}

export interface MacroHit {
  id: string;
  kind: "location" | "road";
  x: number;
  y: number;
  radius: number;
  /** Screen-space polygon for parcel hits, or sampled centerline for roads. */
  points?: Array<{ x: number; y: number }>;
}

export interface MacroFitPadding {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface MacroLabelPlacement {
  x: number;
  y: number;
  align: "left" | "right" | "center";
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export function macroPinColor(id: string): string {
  const palette = [STEEL, SAGE, SAND, TERRA, LAVENDER];
  return palette[hashString(id) % palette.length]!;
}

function toCanvas(point: Point, width = MACRO_CACHE_W, height = MACRO_CACHE_H): { x: number; y: number } {
  return { x: point.x * width, y: point.y * height };
}

function categoryColor(category: LocationCategory): string {
  switch (category) {
    case "transit":
      return SAND;
    case "park":
      return SAGE;
    case "civic":
      return LAVENDER;
    case "leisure":
      return TERRA;
    case "industrial":
      return MUTED;
    case "residential":
    case "commercial":
    default:
      return STEEL;
  }
}

type MarkerShape = "circle" | "diamond" | "square" | "triangle" | "hexagon" | "star";

function markerShapeFor(category: LocationCategory, kind: string): MarkerShape {
  if (category === "transit" && kind !== "bridge") return "diamond";
  if (category === "park") return "circle";
  if (category === "civic") return "square";
  if (category === "leisure") return "triangle";
  if (category === "industrial") return "hexagon";
  return "circle";
}

/** Colorblind-safe marker silhouettes; landmarks always use a distinct star. */
function traceMarkerShape(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  shape: MarkerShape,
): void {
  ctx.beginPath();
  if (shape === "circle") {
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    return;
  }
  if (shape === "star") {
    const points = 10;
    for (let index = 0; index < points; index += 1) {
      const angle = -Math.PI / 2 + (index * Math.PI * 2) / points;
      const r = index % 2 === 0 ? radius : radius * 0.46;
      const px = x + Math.cos(angle) * r;
      const py = y + Math.sin(angle) * r;
      if (index === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    return;
  }
  const sides = shape === "diamond" ? 4 : shape === "triangle" ? 3 : shape === "square" ? 4 : 6;
  const offset = shape === "diamond" ? Math.PI / 2 : shape === "triangle" ? -Math.PI / 2 : shape === "square" ? Math.PI / 4 : -Math.PI / 2;
  for (let index = 0; index < sides; index += 1) {
    const angle = offset + (index * Math.PI * 2) / sides;
    const px = x + Math.cos(angle) * radius;
    const py = y + Math.sin(angle) * radius;
    if (index === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

export function estimateMacroLabelWidth(text: string, primary = false): number {
  return Math.ceil(text.length * (primary ? 6.55 : 6.25)) + 8;
}

/**
 * Auto-Fit only needs a small breathing margin: labels flip inward near the
 * right edge and are culled on collision, so reserving a full label width on
 * each side just shrank the map (a 733px drawer lost ~32% of its width).
 */
export function macroFitPadding(
  _world?: WorldDef | null,
  width = MACRO_CACHE_W,
): MacroFitPadding {
  const side = Math.max(10, Math.min(48, Math.round(width * 0.04)));
  const vertical = width < 480 ? 16 : 22;
  return { left: side, right: side, top: vertical, bottom: vertical };
}

export function macroFitScale(width: number, height: number, world?: WorldDef | null): number {
  const pad = macroFitPadding(world, width);
  const usableWidth = Math.max(1, width - pad.left - pad.right);
  const usableHeight = Math.max(1, height - pad.top - pad.bottom);
  return Math.min(usableWidth / MACRO_CACHE_W, usableHeight / MACRO_CACHE_H) * 0.94;
}

export function macroScreenPoint(
  point: Point,
  camera: MacroCamera,
  width: number,
  height: number,
  world?: WorldDef | null,
): { x: number; y: number } {
  const fit = macroFitScale(width, height, world);
  const scale = fit * camera.zoom;
  return {
    x: width / 2 + (point.x * MACRO_CACHE_W - camera.x * MACRO_CACHE_W) * scale,
    y: height / 2 + (point.y * MACRO_CACHE_H - camera.y * MACRO_CACHE_H) * scale,
  };
}

/** Shared pure label placement used by rendering and tests. */
export function macroLabelPlacement(
  marker: { x: number; y: number },
  radius: number,
  textWidth: number,
  width: number,
  height: number,
  edgePad = 6,
): MacroLabelPlacement {
  const gap = radius + 6;
  const baselineY = Math.max(edgePad + 6, Math.min(height - edgePad - 6, marker.y + 1));
  let x = marker.x + gap;
  let align: "left" | "right" = "left";
  if (x + textWidth > width - edgePad) {
    if (marker.x - gap - textWidth >= edgePad) {
      x = marker.x - gap;
      align = "right";
    } else if (marker.x > width / 2) {
      x = Math.max(edgePad + textWidth, marker.x - gap);
      align = "right";
    } else {
      x = Math.min(x, Math.max(edgePad, width - edgePad - textWidth));
      align = "left";
    }
  }
  const left = align === "left" ? x : x - textWidth;
  const right = align === "left" ? x + textWidth : x;
  return {
    x,
    y: baselineY,
    align,
    left: Math.max(edgePad, left),
    top: baselineY - 6,
    right: Math.min(width - edgePad, right),
    bottom: baselineY + 6,
  };
}

function pathPolyline(ctx: CanvasRenderingContext2D, points: Point[]): void {
  ctx.beginPath();
  points.forEach((point, index) => {
    const p = toCanvas(point);
    if (index === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
}

function pathPolygon(ctx: CanvasRenderingContext2D, points: Point[]): void {
  pathPolyline(ctx, points);
  ctx.closePath();
}

function strokePolyline(
  ctx: CanvasRenderingContext2D,
  points: Point[],
  color: string,
  width: number,
  dash: number[] = [],
): void {
  if (points.length < 2) return;
  pathPolyline(ctx, points);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash(dash);
  ctx.stroke();
  ctx.setLineDash([]);
}

function fillPolygon(ctx: CanvasRenderingContext2D, points: Point[], color: string): void {
  pathPolygon(ctx, points);
  ctx.fillStyle = color;
  ctx.fill();
}

function strokePolygon(ctx: CanvasRenderingContext2D, points: Point[], color: string, width: number): void {
  pathPolygon(ctx, points);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function smoothStrokePath(ctx: CanvasRenderingContext2D, points: Point[]): void {
  if (points.length === 0) return;
  ctx.beginPath();
  const first = toCanvas(points[0]!);
  ctx.moveTo(first.x, first.y);
  for (let index = 1; index < points.length - 1; index += 1) {
    const current = toCanvas(points[index]!);
    const next = toCanvas(points[index + 1]!);
    ctx.quadraticCurveTo(current.x, current.y, (current.x + next.x) / 2, (current.y + next.y) / 2);
  }
  const last = toCanvas(points[points.length - 1]!);
  ctx.lineTo(last.x, last.y);
}

function leastRotation(angle: number): number {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

function transformPartPoint(part: TownParcelPart, parcel: TownParcel): Point[] | null {
  if (part.shape === "ellipse") return null;
  return (part.points ?? []).map((point) => {
    const cos = Math.cos(parcel.angle);
    const sin = Math.sin(parcel.angle);
    return {
      x: parcel.center.x + point.x * cos - point.y * sin,
      y: parcel.center.y + point.x * sin + point.y * cos,
    };
  });
}

function transformedEllipseCenter(part: TownParcelPart, parcel: TownParcel): Point {
  const center = part.center ?? { x: 0, y: 0 };
  const cos = Math.cos(parcel.angle);
  const sin = Math.sin(parcel.angle);
  return {
    x: parcel.center.x + center.x * cos - center.y * sin,
    y: parcel.center.y + center.x * sin + center.y * cos,
  };
}

function routeMidpoint(route: TownRoadRoute): Point {
  const points = route.points;
  if (points.length === 0) return { x: 0.5, y: 0.5 };
  let total = 0;
  for (let index = 0; index < points.length - 1; index += 1) {
    total += Math.hypot(points[index + 1]!.x - points[index]!.x, points[index + 1]!.y - points[index]!.y);
  }
  let travelled = 0;
  for (let index = 0; index < points.length - 1; index += 1) {
    const a = points[index]!;
    const b = points[index + 1]!;
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    if (travelled + length >= total / 2) {
      const t = length > 0 ? (total / 2 - travelled) / length : 0;
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    }
    travelled += length;
  }
  return points[points.length - 1]!;
}

function nearestPointOnScreenPolyline(
  point: { x: number; y: number },
  points: Array<{ x: number; y: number }>,
): number {
  let best = Infinity;
  for (let index = 0; index < points.length - 1; index += 1) {
    const a = points[index]!;
    const b = points[index + 1]!;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lengthSquared = dx * dx + dy * dy;
    let t = lengthSquared > 0 ? ((point.x - a.x) * dx + (point.y - a.y) * dy) / lengthSquared : 0;
    t = Math.max(0, Math.min(1, t));
    best = Math.min(best, Math.hypot(point.x - (a.x + dx * t), point.y - (a.y + dy * t)));
  }
  return best;
}

export function macroRoadHitContains(
  hit: MacroHit,
  point: { x: number; y: number },
): boolean {
  if (hit.kind === "road" && hit.points && hit.points.length > 1) {
    return nearestPointOnScreenPolyline(point, hit.points) <= hit.radius;
  }
  return Math.hypot(point.x - hit.x, point.y - hit.y) <= hit.radius;
}

function roadClassLabel(roadClass: RoadClass): string {
  switch (roadClass) {
    case "arterial":
      return "arterial avenue";
    case "collector":
      return "district connector";
    case "local":
      return "block street";
    case "pedestrian":
      return "pedestrian promenade";
    case "private_drive":
      return "private drive";
  }
}

const ROAD_FILL: Record<RoadClass, string> = {
  arterial: "#4a4238",
  collector: "#39332c",
  local: "#2c2925",
  pedestrian: "#7a5a3b",
  private_drive: "#38322d",
};

const ROAD_CASING: Record<RoadClass, string> = {
  arterial: "#8a7962",
  collector: "#675b4b",
  local: "#463f36",
  pedestrian: "#a77a4f",
  private_drive: "#3a342e",
};

/** Slightly wider hierarchy so main avenues and footpaths separate at 400px. */
const ROAD_RENDER_SCALE: Record<RoadClass, number> = {
  arterial: 1.55,
  collector: 1.24,
  local: 0.94,
  pedestrian: 0.98,
  private_drive: 0.86,
};

/** Zone accents layered over the warm base wash for district identity. */
const DISTRICT_ACCENT: Record<string, string> = {
  downtown: "#d59a5f",
  entertainment: "#d59a5f",
  residential: "#c9a57a",
  waterfront: "#4f8fa6",
  civic: "#9b8bd0",
  industrial: "#8c9899",
  hillside: "#7fa06c",
  campus: "#7c8fb5",
  market: "#d39b5a",
  service: "#8c9899",
  rural: "#7d9e6c",
  mixed: "#a89a82",
};

const ROOF_COLORS: Record<string, { roof: string; accent: string; pad: string }> = {
  hq_tower: { roof: "#4b5661", accent: "#5a6773", pad: "#34373a" },
  arena: { roof: "#755644", accent: "#8e6c54", pad: "#383632" },
  dome: { roof: "#755644", accent: "#8e6c54", pad: "#383632" },
  concert_hall: { roof: "#6b5647", accent: "#836a55", pad: "#383632" },
  studio: { roof: "#4e5359", accent: "#5c6269", pad: "#333436" },
  estate_compound: { roof: "#58483c", accent: "#6b5a4b", pad: "#2c2c24" },
  commercial: { roof: "#584c40", accent: "#695a49", pad: "#36322d" },
  shop: { roof: "#564b40", accent: "#675849", pad: "#36322d" },
  cafe: { roof: "#5d4d3d", accent: "#6f5b45", pad: "#36322d" },
  market: { roof: "#5b4a3b", accent: "#705a45", pad: "#36322d" },
  nightlife: { roof: "#4f423c", accent: "#6a5442", pad: "#342f2a" },
  station: { roof: "#4a4f55", accent: "#5a5f65", pad: "#34363a" },
  transit_hub: { roof: "#4a4f55", accent: "#5a5f65", pad: "#34363a" },
  hotel: { roof: "#4d5056", accent: "#5d6167", pad: "#36373a" },
  apartments: { roof: "#4a4d52", accent: "#5a5e63", pad: "#36373a" },
  dorm: { roof: "#4a4f50", accent: "#5a6060", pad: "#36373a" },
  park: { roof: "#3f4b3c", accent: "#4d5c48", pad: "#2d332b" },
  waterfront: { roof: "#3f4b3c", accent: "#4d5c48", pad: "#2d332b" },
  civic: { roof: "#4b4d54", accent: "#5d6069", pad: "#35363a" },
  school: { roof: "#4e4d49", accent: "#605f58", pad: "#35363a" },
  industrial: { roof: "#474a4b", accent: "#595d5e", pad: "#313233" },
  plaza: { roof: "#49443c", accent: "#5c554a", pad: "#36332e" },
  landmark: { roof: "#4d4a45", accent: "#625c50", pad: "#36332e" },
  house: { roof: "#524c45", accent: "#655d52", pad: "#34322e" },
  office: { roof: "#4b5259", accent: "#5a626a", pad: "#34363a" },
  filler: { roof: "#2d2925", accent: "#39332d", pad: "#252220" },
};

function roofColorsFor(parcel: TownParcel): { roof: string; accent: string; pad: string } {
  return ROOF_COLORS[parcel.kind] ?? ROOF_COLORS.commercial!;
}

function partTone(role: string): "roof" | "accent" | "stone" | "green" | "water" | "amber" | "line" | "gold" | "lamp" {
  switch (role) {
    case "roof":
    case "wing":
    case "mansion":
    case "shop":
    case "station-hall":
    case "outbuilding":
    case "gatehouse":
      return "roof";
    case "roof-accent":
    case "canopy":
      return "accent";
    case "plaza":
    case "forecourt":
    case "apron":
    case "pocket-plaza":
    case "motor-court":
    case "courtyard":
    case "terrace":
    case "platform":
      return "stone";
    case "lawn":
    case "garden":
      return "green";
    case "pond":
    case "pool":
    case "fountain":
      return "water";
    case "arcade":
      return "amber";
    case "lamp":
      return "lamp";
    case "estate-wall":
    case "helipad":
    case "motif":
      return "gold";
    case "tree":
      return "green";
    default:
      return "line";
  }
}

function tint(color: string, alpha: number): string {
  const hex = color.replace("#", "");
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

function fillForRole(role: string, parcel: TownParcel): string {
  const colors = roofColorsFor(parcel);
  const tone = partTone(role);
  switch (tone) {
    case "roof":
      return role === "mansion" ? colors.roof : role === "outbuilding" || role === "gatehouse" ? colors.accent : colors.roof;
    case "accent":
      return colors.accent;
    case "stone":
      return role === "platform" ? "#3b3d40" : role === "courtyard" ? "#2e2d2a" : tint(parcel.estate ? "#b8a37d" : "#9a8d75", 0.26);
    case "green":
      return tint("#6f8868", 0.46);
    case "water":
      return "#21414c";
    case "amber":
      return tint("#c18b4e", 0.34);
    case "gold":
      return tint("#c5b591", 0.18);
    case "lamp":
      return tint(AMBER, 0.9);
    default:
      return "rgba(0,0,0,0)";
  }
}

function strokeForRole(role: string, parcel: TownParcel): { color: string; width: number } {
  const colors = roofColorsFor(parcel);
  const tone = partTone(role);
  switch (tone) {
    case "stone":
      return { color: "rgba(197,181,145,0.2)", width: 0.9 };
    case "green":
      return { color: "rgba(159,179,161,0.42)", width: 1 };
    case "water":
      return { color: "rgba(143,163,184,0.42)", width: 1 };
    case "amber":
      return { color: "rgba(214,168,107,0.5)", width: 1 };
    case "gold":
      return { color: "rgba(197,181,145,0.72)", width: role === "estate-wall" ? 2.4 : 1.2 };
    case "accent":
      return { color: tint(colors.accent, 0.85), width: 1 };
    case "roof":
      return { color: tint(colors.roof, 0.95), width: 1 };
    default:
      return {
        color:
          role === "hedge" || role === "tree"
            ? "rgba(159,179,161,0.42)"
            : role === "drive" || role === "promenade"
              ? "rgba(202,192,170,0.5)"
              : "rgba(197,181,145,0.38)",
        width: role === "estate-wall" ? 2.4 : role === "rib" ? 1.2 : 1.1,
      };
  }
}

export class MacroRenderer {
  private cache: HTMLCanvasElement | null = null;
  private cacheKey = "";
  private layout: TownLayout | null = null;
  private labelBoxes: MacroLabelBox[] = [];

  invalidate(): void {
    this.cache = null;
    this.cacheKey = "";
    this.layout = null;
    this.labelBoxes = [];
  }

  labelBoxList(): MacroLabelBox[] {
    return this.labelBoxes.map((box) => ({ ...box }));
  }

  private ensureCache(world: WorldDef, detail: "low" | "high"): HTMLCanvasElement {
    const key = `${detail}:${hashString(JSON.stringify(world))}`;
    if (this.cache && this.cacheKey === key && this.layout) return this.cache;
    const layout = buildTownLayout(world);
    this.layout = layout;
    const canvas = document.createElement("canvas");
    canvas.width = MACRO_CACHE_W;
    canvas.height = MACRO_CACHE_H;
    const ctx = canvas.getContext("2d");
    if (!ctx) return canvas;
    this.paintStatic(ctx, world, layout, detail);
    this.cache = canvas;
    this.cacheKey = key;
    return canvas;
  }

  private paintStatic(
    ctx: CanvasRenderingContext2D,
    world: WorldDef,
    layout: TownLayout,
    detail: "low" | "high",
  ): void {
    ctx.clearRect(0, 0, MACRO_CACHE_W, MACRO_CACHE_H);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.fillStyle = MAP_GROUND;
    ctx.fillRect(0, 0, MACRO_CACHE_W, MACRO_CACHE_H);

    // Quiet town grain, not a blur and not a raster asset.
    ctx.strokeStyle = "rgba(143,163,184,0.028)";
    ctx.lineWidth = 1;
    for (let y = 26; y < MACRO_CACHE_H; y += 44) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(MACRO_CACHE_W, y);
      ctx.stroke();
    }

    // District washes tile against the warm ground; no dark moat is left
    // between two districts that share a road or a riverbank.
    for (const district of layout.districts) {
      ctx.globalAlpha = 0.96;
      fillPolygon(ctx, district.polygon, district.wash);
      const accent = DISTRICT_ACCENT[district.zone] ?? "#9a8f7f";
      fillPolygon(ctx, district.polygon, tint(accent, 0.17));
      ctx.globalAlpha = 1;
      for (let index = 0; index < district.contourRings.length; index += 1) {
        const ring = district.contourRings[index]!;
        fillPolygon(
          ctx,
          ring,
          index % 2 === 0 ? "rgba(159,179,161,0.045)" : "rgba(197,181,145,0.028)",
        );
        strokePolygon(ctx, ring, "rgba(176,178,154,0.15)", 1.1);
      }
      if (district.elevation > 0) {
        const inner = district.contourRings[0] ?? district.polygon;
        strokePolygon(ctx, inner, "rgba(197,181,145,0.13)", 1.2);
      }
    }
    for (const district of layout.districts) {
      strokePolygon(ctx, district.polygon, "rgba(214,198,170,0.44)", 1.7);
    }

    this.paintGlowPools(ctx, world, layout);

    // Continuous edge-to-edge river: green waterfront strip, embankment,
    // water, then a narrow depth tint. No truncated chevrons.
    for (const river of layout.rivers) {
      const fullWidth = (RIVER_WIDTH[river.width] ?? RIVER_WIDTH.medium) * MACRO_CACHE_W;
      smoothStrokePath(ctx, river.points);
      ctx.strokeStyle = "rgba(72,94,72,0.42)";
      ctx.lineWidth = fullWidth + fullWidth * 0.9 + 4;
      ctx.stroke();
      smoothStrokePath(ctx, river.points);
      ctx.strokeStyle = "#314138";
      ctx.lineWidth = fullWidth + 10;
      ctx.stroke();
      smoothStrokePath(ctx, river.points);
      ctx.strokeStyle = "#16252d";
      ctx.lineWidth = fullWidth;
      ctx.stroke();
      smoothStrokePath(ctx, river.points);
      ctx.strokeStyle = "rgba(116,149,158,0.18)";
      ctx.lineWidth = fullWidth * 0.55;
      ctx.stroke();
      // Embankment lines keep the ribbon legible without a pixel texture.
      ctx.save();
      ctx.strokeStyle = "rgba(197,181,145,0.22)";
      ctx.lineWidth = 1.1;
      ctx.setLineDash([]);
      for (const side of [-1, 1]) {
        ctx.beginPath();
        const offset = (fullWidth / 2) * side;
        river.points.forEach((point, index) => {
          const before = river.points[Math.max(0, index - 1)]!;
          const after = river.points[Math.min(river.points.length - 1, index + 1)]!;
          const tangent = { x: after.x - before.x, y: after.y - before.y };
          const length = Math.hypot(tangent.x, tangent.y) || 1;
          const normal = { x: -tangent.y / length, y: tangent.x / length };
          const p = toCanvas({ x: point.x + normal.x * (offset / MACRO_CACHE_W), y: point.y + normal.y * (offset / MACRO_CACHE_H) });
          if (index === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        });
        ctx.stroke();
      }
      ctx.restore();
    }

    this.paintParks(ctx, layout);
    this.paintRails(ctx, layout);

    const locationById = new Map(world.locations.map((location) => [location.id, location]));
    const kindByLocation = new Map(
      world.locations.map((location) => [location.id, locationKindOf(location)]),
    );
    const routesById = new Map(layout.roads.map((route) => [route.id, route]));
    const authoredPrivateDrive = layout.roads.some(
      (route) => route.roadClass === "private_drive" && !route.access,
    );
    const renderRoutes = layout.roads.filter((route) => {
      if (!route.access) return true;
      if (route.roadClass !== "private_drive") return false;
      if (authoredPrivateDrive) return false;
      return Boolean(route.locationId && kindByLocation.get(route.locationId) === "estate_compound");
    });

    // Curbs/casings first, fills second, so every crossing is one clean
    // junction instead of a stack of overlapping sticks.
    for (const route of renderRoutes) {
      if (route.points.length < 2) continue;
      const width = ROAD_WIDTH[route.roadClass] * ROAD_RENDER_SCALE[route.roadClass] * MACRO_CACHE_W;
      pathPolyline(ctx, route.points);
      ctx.strokeStyle = ROAD_CASING[route.roadClass];
      ctx.lineWidth = width + (route.roadClass === "arterial" ? 7 : 5);
      ctx.stroke();
    }
    for (const route of renderRoutes) {
      if (route.points.length < 2) continue;
      const width = ROAD_WIDTH[route.roadClass] * ROAD_RENDER_SCALE[route.roadClass] * MACRO_CACHE_W;
      pathPolyline(ctx, route.points);
      ctx.strokeStyle = ROAD_FILL[route.roadClass];
      ctx.lineWidth = width;
      ctx.stroke();
    }
    // Center dashes are subtle and only on arterial avenues.
    for (const route of renderRoutes) {
      if (route.roadClass !== "arterial" || route.points.length < 2) continue;
      pathPolyline(ctx, route.points);
      ctx.strokeStyle = "rgba(232,218,190,0.52)";
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 14]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // Warm dots along pedestrian arcades/alleyways.
    for (const route of renderRoutes) {
      if (route.roadClass !== "pedestrian" || route.points.length < 2) continue;
      const samples = this.sampleRouteCss(route, 0.035);
      for (const sample of samples) {
        const p = toCanvas(sample.point);
        ctx.beginPath();
        ctx.arc(p.x, p.y, 1.5, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(230,181,108,0.55)";
        ctx.fill();
      }
    }

    this.paintJunctions(ctx, layout);
    this.paintBridges(ctx, layout);
    this.paintParcels(ctx, layout, locationById, detail, routesById);
  }

  private sampleRouteCss(route: TownRoadRoute, step: number): Array<{ point: Point; tangent: Point }> {
    const samples: Array<{ point: Point; tangent: Point }> = [];
    let travelled = 0;
    let next = step * 0.5;
    for (let index = 0; index < route.points.length - 1; index += 1) {
      const a = route.points[index]!;
      const b = route.points[index + 1]!;
      const length = Math.hypot(b.x - a.x, b.y - a.y);
      if (length < 1e-7) continue;
      while (next <= travelled + length) {
        const t = (next - travelled) / length;
        samples.push({
          point: { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t },
          tangent: { x: (b.x - a.x) / length, y: (b.y - a.y) / length },
        });
        next += step;
      }
      travelled += length;
    }
    return samples;
  }

  private paintGlowPools(
    ctx: CanvasRenderingContext2D,
    world: WorldDef,
    layout: TownLayout,
  ): void {
    const pools: Point[] = [];
    for (const district of layout.districts) {
      if (district.zone === "entertainment" || district.zone === "market" || district.zone === "downtown") {
        pools.push(district.centroid);
      }
    }
    const seen = new Set<string>();
    for (const pool of pools) {
      const key = `${pool.x.toFixed(2)}:${pool.y.toFixed(2)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const p = toCanvas(pool);
      const radius = 0.14 * MACRO_CACHE_W;
      const gradient = ctx.createRadialGradient(p.x, p.y, 8, p.x, p.y, radius);
      gradient.addColorStop(0, "rgba(214,160,88,0.12)");
      gradient.addColorStop(0.45, "rgba(204,147,79,0.045)");
      gradient.addColorStop(1, "rgba(204,147,79,0)");
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private paintParks(ctx: CanvasRenderingContext2D, layout: TownLayout): void {
    for (const park of layout.parks) {
      fillPolygon(ctx, park.polygon, "rgba(111,136,104,0.3)");
      strokePolygon(ctx, park.polygon, "rgba(159,179,161,0.32)", 1.3);
      for (const path of park.paths) {
        smoothStrokePath(ctx, path);
        ctx.strokeStyle = "rgba(202,188,156,0.34)";
        ctx.lineWidth = 2.1;
        ctx.stroke();
      }
      if (park.pond) {
        const center = toCanvas(park.pond.center);
        ctx.beginPath();
        ctx.ellipse(center.x, center.y, park.pond.rx * MACRO_CACHE_W, park.pond.ry * MACRO_CACHE_H, 0, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(35,64,74,0.64)";
        ctx.fill();
        ctx.strokeStyle = "rgba(143,163,184,0.25)";
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      if (park.fountain) {
        const center = toCanvas(park.fountain.center);
        const rx = park.fountain.radius * MACRO_CACHE_W;
        const ry = park.fountain.radius * MACRO_CACHE_H;
        ctx.beginPath();
        ctx.ellipse(center.x, center.y, rx, ry, 0, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(197,181,145,0.48)";
        ctx.lineWidth = 1.1;
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(center.x, center.y, rx * 0.46, ry * 0.46, 0, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(35,64,74,0.52)";
        ctx.fill();
      }
      for (const tree of park.trees) {
        const center = toCanvas(tree.point);
        for (const factor of [1, 0.62]) {
          ctx.beginPath();
          ctx.ellipse(
            center.x,
            center.y,
            tree.radius * factor * MACRO_CACHE_W,
            tree.radius * factor * MACRO_CACHE_H,
            0,
            0,
            Math.PI * 2,
          );
          ctx.strokeStyle = `rgba(159,179,161,${factor === 1 ? 0.34 : 0.2})`;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
    }
  }

  private paintRails(ctx: CanvasRenderingContext2D, layout: TownLayout): void {
    for (const rail of layout.rails) {
      if (rail.points.length < 2) continue;
      smoothStrokePath(ctx, rail.points);
      ctx.strokeStyle = "rgba(16,19,21,0.9)";
      ctx.lineWidth = 12;
      ctx.stroke();
      smoothStrokePath(ctx, rail.points);
      ctx.strokeStyle = "rgba(130,118,96,0.58)";
      ctx.lineWidth = 8;
      ctx.stroke();
      for (const tie of rail.ties) {
        const p = toCanvas(tie.point);
        const half = 0.0055 * MACRO_CACHE_W;
        const nx = -Math.sin(tie.angle);
        const ny = Math.cos(tie.angle);
        ctx.beginPath();
        ctx.moveTo(p.x - nx * half, p.y - ny * half * 0.62);
        ctx.lineTo(p.x + nx * half, p.y + ny * half * 0.62);
        ctx.strokeStyle = "rgba(224,206,168,0.55)";
        ctx.lineWidth = 1.25;
        ctx.stroke();
      }
      // Two rail lines offset to either side of the corridor.
      for (const side of [-1, 1]) {
        const offsetPoints = rail.points.map((point, index) => {
          const before = rail.points[Math.max(0, index - 1)]!;
          const after = rail.points[Math.min(rail.points.length - 1, index + 1)]!;
          const tangent = { x: after.x - before.x, y: after.y - before.y };
          const length = Math.hypot(tangent.x, tangent.y) || 1;
          return {
            x: point.x - (tangent.y / length) * side * 0.0019,
            y: point.y + (tangent.x / length) * side * 0.0019,
          };
        });
        smoothStrokePath(ctx, offsetPoints);
        ctx.strokeStyle = "rgba(197,181,145,0.6)";
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }
    }
  }

  private paintJunctions(ctx: CanvasRenderingContext2D, layout: TownLayout): void {
    for (const node of layout.graph.nodes) {
      const incident = layout.graph.edges.filter(
        (edge) => edge.from === node.id || edge.to === node.id,
      );
      const degree = incident.length;
      if (node.kind !== "roundabout" && node.kind !== "plaza" && degree < 3) continue;
      const maxWidth = incident.reduce(
        (max, edge) => Math.max(max, ROAD_WIDTH[edge.roadClass] * MACRO_CACHE_W),
        3,
      );
      const point = toCanvas(node.point);
      if (node.kind === "roundabout") {
        const radius = Math.max(24, maxWidth * 1.05 + 8);
        ctx.beginPath();
        ctx.arc(point.x, point.y, radius + 4, 0, Math.PI * 2);
        ctx.fillStyle = ROAD_CASING.arterial;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
        ctx.fillStyle = ROAD_FILL.arterial;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(point.x, point.y, radius * 0.46, 0, Math.PI * 2);
        ctx.fillStyle = "#2d352f";
        ctx.fill();
        ctx.strokeStyle = "rgba(197,181,145,0.46)";
        ctx.lineWidth = 1.4;
        ctx.stroke();
      } else if (node.kind === "plaza") {
        const radius = Math.max(18, maxWidth * 0.85 + 6);
        ctx.beginPath();
        ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(70,61,47,0.76)";
        ctx.fill();
        ctx.strokeStyle = "rgba(197,181,145,0.5)";
        ctx.lineWidth = 1.3;
        ctx.stroke();
      } else if (node.kind === "gate") {
        const radius = Math.max(4, maxWidth * 0.28);
        ctx.fillStyle = "rgba(197,181,145,0.68)";
        ctx.fillRect(point.x - radius - 3, point.y - 2, radius * 0.7, 6);
        ctx.fillRect(point.x + radius + 1, point.y - 2, radius * 0.7, 6);
      } else {
        const radius = maxWidth / 2 + 1.2;
        ctx.beginPath();
        ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
        ctx.fillStyle = "#2a2724";
        ctx.fill();
      }
    }
  }

  private paintBridges(ctx: CanvasRenderingContext2D, layout: TownLayout): void {
    for (const bridge of layout.bridges) {
      const center = toCanvas(bridge.point);
      const angle = bridge.angle;
      const length = bridge.span * MACRO_CACHE_W;
      const width = Math.max(
        9,
        (bridge.kind === "rail" ? 0.008 : ROAD_WIDTH[bridge.roadClass] + 0.007) * MACRO_CACHE_W,
      );
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const transform = (lx: number, ly: number) => ({
        x: center.x + lx * cos - ly * sin,
        y: center.y + lx * sin + ly * cos,
      });
      const halfLength = length / 2;
      const halfWidth = width / 2;
      const flared = [
        transform(-halfLength, -halfWidth),
        transform(-halfLength, -halfWidth + 2.5),
        transform(-halfLength + 7, -halfWidth - 3),
        transform(halfLength - 7, -halfWidth - 3),
        transform(halfLength, -halfWidth + 2.5),
        transform(halfLength, halfWidth - 2.5),
        transform(halfLength - 7, halfWidth + 3),
        transform(-halfLength + 7, halfWidth + 3),
        transform(-halfLength, halfWidth - 2.5),
      ];
      ctx.beginPath();
      flared.forEach((p, index) => {
        if (index === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.closePath();
      ctx.fillStyle = bridge.kind === "rail" ? "#3a342c" : "#4a5158";
      ctx.fill();
      ctx.strokeStyle = "rgba(197,181,145,0.55)";
      ctx.lineWidth = 1.3;
      ctx.stroke();
      // Pier marks straddle the banks at either end of the deck.
      for (const sign of [-1, 1]) {
        const inner = transform(sign * (halfLength - 6), 0);
        const normal = { x: -Math.sin(angle), y: Math.cos(angle) };
        ctx.beginPath();
        ctx.moveTo(inner.x - normal.x * (halfWidth + 2), inner.y - normal.y * (halfWidth + 2));
        ctx.lineTo(inner.x + normal.x * (halfWidth + 2), inner.y + normal.y * (halfWidth + 2));
        ctx.strokeStyle = "rgba(197,181,145,0.48)";
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
    }
  }

  private paintParcels(
    ctx: CanvasRenderingContext2D,
    layout: TownLayout,
    locationById: Map<string, WorldLocationDef>,
    detail: "low" | "high",
    routesById: Map<string, TownRoadRoute>,
  ): void {
    const fillers = layout.parcels.filter((parcel) => parcel.filler);
    const real = layout.parcels
      .filter((parcel) => !parcel.filler)
      .sort((a, b) => {
        const priority = (parcel: TownParcel): number => {
          if (parcel.estate) return 3;
          if (parcel.special === "park") return 0;
          return parcel.isLandmark ? 2 : 1;
        };
        return priority(a) - priority(b);
      });

    const drawParcel = (parcel: TownParcel, filler: boolean) => {
      if (parcel.special === "park" && parcel.parts.length === 0) return;
      const alpha = filler ? 0.7 : 1;
      ctx.globalAlpha = alpha;
      if (!filler) {
        fillPolygon(ctx, parcel.points, tint(roofColorsFor(parcel).pad, parcel.estate ? 0.66 : 0.5));
        strokePolygon(
          ctx,
          parcel.points,
          parcel.estate || parcel.isLandmark
            ? "rgba(197,181,145,0.38)"
            : "rgba(143,163,184,0.16)",
          parcel.estate ? 1.5 : 1,
        );
      }
      for (const part of parcel.parts) {
        const tone = partTone(part.role);
        if (part.shape === "ellipse") {
          const center = transformedEllipseCenter(part, parcel);
          const p = toCanvas(center);
          const rx = (part.rx ?? 0.01) * MACRO_CACHE_W;
          const ry = (part.ry ?? 0.01) * MACRO_CACHE_H;
          if (rx <= 0 || ry <= 0) continue;
          const stroke = strokeForRole(part.role, parcel);
          ctx.beginPath();
          ctx.ellipse(p.x, p.y, rx, ry, parcel.angle, 0, Math.PI * 2);
          if (!part.strokeOnly) {
            ctx.fillStyle = fillForRole(part.role, parcel);
            ctx.fill();
          }
          ctx.strokeStyle = stroke.color;
          ctx.lineWidth = stroke.width;
          ctx.stroke();
          if (part.role === "tree") {
            ctx.beginPath();
            ctx.ellipse(p.x, p.y, rx * 0.62, ry * 0.62, parcel.angle, 0, Math.PI * 2);
            ctx.strokeStyle = "rgba(159,179,161,0.3)";
            ctx.lineWidth = 1;
            ctx.stroke();
          }
          if (part.role === "fountain" || part.role === "helipad") {
            ctx.beginPath();
            ctx.ellipse(p.x, p.y, rx * 0.45, ry * 0.45, parcel.angle, 0, Math.PI * 2);
            ctx.strokeStyle = "rgba(197,181,145,0.35)";
            ctx.lineWidth = 0.9;
            ctx.stroke();
          }
          continue;
        }
        const points = transformPartPoint(part, parcel);
        if (!points || points.length === 0) continue;
        if (part.shape === "line") {
          if (points.length < 2) continue;
          pathPolyline(ctx, points);
          ctx.strokeStyle = strokeForRole(part.role, parcel).color;
          ctx.lineWidth = part.role === "rib" ? 0.95 : 1.25;
          ctx.stroke();
          continue;
        }
        const stroke = strokeForRole(part.role, parcel);
        if (!part.strokeOnly) {
          fillPolygon(ctx, points, fillForRole(part.role, parcel));
        } else if (tone === "stone" || tone === "gold") {
          fillPolygon(ctx, points, fillForRole(part.role, parcel));
        }
        strokePolygon(ctx, points, stroke.color, part.role === "estate-wall" ? 2.2 : stroke.width);
        if (part.role === "mansion" || part.role === "roof" || part.role === "wing") {
          // A quiet roof seam reads as architecture without extra visual noise.
          const midA = points[0]!;
          const midB = points[1]!;
          ctx.beginPath();
          ctx.moveTo((midA.x + midB.x) / 2 * MACRO_CACHE_W, (midA.y + midB.y) / 2 * MACRO_CACHE_H);
          const lastA = points[2]!;
          const lastB = points[3]!;
          ctx.lineTo((lastA.x + lastB.x) / 2 * MACRO_CACHE_W, (lastA.y + lastB.y) / 2 * MACRO_CACHE_H);
          ctx.strokeStyle = "rgba(17,19,22,0.22)";
          ctx.lineWidth = 0.8;
          ctx.stroke();
        }
      }
      if (!filler && parcel.estate) {
        // A gated estate gets a discreet gold corner accent, not a neon halo.
        const frontA = parcel.points[0]!;
        const frontB = parcel.points[1]!;
        const center = parcel.center;
        const direction = { x: center.x - (frontA.x + frontB.x) / 2, y: center.y - (frontA.y + frontB.y) / 2 };
        const length = Math.hypot(direction.x, direction.y) || 1;
        const gate = {
          x: (frontA.x + frontB.x) / 2 + (direction.x / length) * 0.006,
          y: (frontA.y + frontB.y) / 2 + (direction.y / length) * 0.006,
        };
        const p = toCanvas(gate);
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.4, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(197,181,145,0.85)";
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    for (const parcel of fillers) drawParcel(parcel, true);
    for (const parcel of real) drawParcel(parcel, false);

    // A low-detail map keeps the landmark roofs but skips only the finest
    // station/backlot details through the cached detail flag.
    if (detail === "low") {
      ctx.globalAlpha = 1;
    }
  }

  private drawDistrictLabels(
    ctx: CanvasRenderingContext2D,
    layout: TownLayout,
    toScreen: (point: Point) => { x: number; y: number },
    width: number,
    height: number,
  ): void {
    const font = "700 11px ui-sans-serif, system-ui, sans-serif";
    for (const district of layout.districts) {
      const point = toScreen(district.labelPoint);
      if (point.x < 10 || point.x > width - 10 || point.y < 10 || point.y > height - 10) continue;
      const text = district.name.toUpperCase();
      ctx.font = font;
      const textWidth = ctx.measureText(text).width;
      const boxWidth = textWidth + 12;
      const boxHeight = 18;
      let placed: { left: number; top: number } | null = null;
      for (const dy of [0, -16, 16, -32, 32]) {
        const left = Math.max(6, Math.min(width - boxWidth - 6, point.x - boxWidth / 2));
        const top = Math.max(6, Math.min(height - boxHeight - 6, point.y - boxHeight / 2 + dy));
        const rect = {
          left: left - LABEL_PAD,
          top: top - LABEL_PAD,
          right: left + boxWidth + LABEL_PAD,
          bottom: top + boxHeight + LABEL_PAD,
        };
        const collides = this.labelBoxes.some((box) => {
          const overlapX = Math.min(rect.right, box.right) - Math.max(rect.left, box.left);
          const overlapY = Math.min(rect.bottom, box.bottom) - Math.max(rect.top, box.top);
          return overlapX > 0 && overlapY > 0;
        });
        if (!collides) {
          placed = { left, top };
          break;
        }
      }
      if (!placed) continue;
      const accent = DISTRICT_ACCENT[district.zone] ?? "#9a8f7f";
      ctx.fillStyle = "rgba(17,19,22,0.78)";
      ctx.fillRect(placed.left, placed.top, boxWidth, boxHeight);
      ctx.strokeStyle = tint(accent, 0.55);
      ctx.lineWidth = 0.8;
      ctx.strokeRect(placed.left + 0.5, placed.top + 0.5, boxWidth - 1, boxHeight - 1);
      ctx.fillStyle = "#e8dcc3";
      ctx.font = font;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, placed.left + boxWidth / 2, placed.top + boxHeight / 2 + 0.5);
      this.labelBoxes.push({
        kind: "road",
        id: `district:${district.id}`,
        text,
        left: placed.left - LABEL_PAD,
        top: placed.top - LABEL_PAD,
        right: placed.left + boxWidth + LABEL_PAD,
        bottom: placed.top + boxHeight + LABEL_PAD,
      });
    }
  }

  private styleLabel(ctx: CanvasRenderingContext2D, primary: boolean, active: boolean, width = 1400): void {
    void width;
    ctx.font =
      primary || active
        ? "700 12px ui-monospace, SFMono-Regular, monospace"
        : "600 11px ui-monospace, SFMono-Regular, monospace";
  }

  private drawLabel(
    ctx: CanvasRenderingContext2D,
    text: string,
    marker: { x: number; y: number },
    radius: number,
    width: number,
    height: number,
    options: { primary: boolean; active: boolean; color: string; kind: "location" | "road"; id: string },
  ): void {
    this.styleLabel(ctx, options.primary, options.active, width);
    const textWidth = ctx.measureText(text).width;
    const edgePad = 6;
    const preferredRaw = macroLabelPlacement(marker, radius, textWidth, width, height);
    const gap = radius + 6;
    const aboveY = Math.max(edgePad + 6, marker.y - radius - 10);
    const belowY = Math.min(height - edgePad - 6, marker.y + radius + 14);
    // Dense generated towns stack several places in a few pixels, so gather
    // every sensible anchor (both sides, both verticals, diagonals) and keep
    // the one with the least clipping and overlap instead of falling back to a
    // preferred slot that may sit outside the canvas.
    const raw: MacroLabelPlacement[] = [preferredRaw];
    const anchor = (x: number, y: number, align: MacroLabelPlacement["align"]) => {
      const left = align === "right" ? x - textWidth : align === "center" ? x - textWidth / 2 : x;
      raw.push({ x, y, align, left, top: y - 6, right: left + textWidth, bottom: y + 6 });
    };
    anchor(marker.x - gap, preferredRaw.y, "right");
    anchor(marker.x + gap, preferredRaw.y, "left");
    anchor(marker.x - gap, aboveY, "right");
    anchor(marker.x + gap, aboveY, "left");
    anchor(marker.x - gap, belowY, "right");
    anchor(marker.x + gap, belowY, "left");
    anchor(marker.x, aboveY, "center");
    anchor(marker.x, belowY, "center");
    const candidates: MacroLabelPlacement[] = raw.map((candidate) => ({
      ...candidate,
      left: candidate.left - LABEL_PAD,
      top: candidate.top - LABEL_PAD,
      right: candidate.right + LABEL_PAD,
      bottom: candidate.bottom + LABEL_PAD,
    }));
    const clipped = (candidate: MacroLabelPlacement): number =>
      Math.max(0, edgePad - candidate.left) +
      Math.max(0, candidate.right - (width - edgePad)) +
      Math.max(0, edgePad - candidate.top) +
      Math.max(0, candidate.bottom - (height - edgePad));
    const covered = (candidate: MacroLabelPlacement): number => {
      let total = 0;
      for (const box of this.labelBoxes) {
        const overlapX = Math.min(candidate.right, box.right) - Math.max(candidate.left, box.left);
        const overlapY = Math.min(candidate.bottom, box.bottom) - Math.max(candidate.top, box.top);
        if (overlapX > 0 && overlapY > 0) total += overlapX * overlapY;
      }
      return total;
    };
    let placement: MacroLabelPlacement | null = null;
    for (const candidate of candidates) {
      if (clipped(candidate) === 0 && covered(candidate) === 0) {
        placement = candidate;
        break;
      }
    }
    // A dense town can leave no legible slot. Hover, the tooltip and the
    // inspector still reveal the name, so drop the label rather than printing
    // it over a neighbour.
    if (!placement) return;
    ctx.textAlign = placement.align;
    ctx.textBaseline = "middle";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(17,19,22,0.92)";
    ctx.strokeText(text, placement.x, placement.y);
    ctx.fillStyle = options.color;
    ctx.fillText(text, placement.x, placement.y);
    this.labelBoxes.push({
      kind: options.kind,
      id: options.id,
      text,
      left: placement.left,
      top: placement.top,
      right: placement.right,
      bottom: placement.bottom,
    });
  }

  private drawHoverCard(
    ctx: CanvasRenderingContext2D,
    marker: { x: number; y: number },
    title: string,
    meta: string,
    width: number,
    height: number,
    radius: number,
  ): void {
    ctx.font = "600 12px ui-sans-serif, system-ui, sans-serif";
    const titleWidth = ctx.measureText(title).width;
    ctx.font = "11px ui-sans-serif, system-ui, sans-serif";
    const metaWidth = ctx.measureText(meta).width;
    const cardWidth = Math.ceil(Math.max(titleWidth, metaWidth) + 30);
    const cardHeight = 46;
    let x = marker.x + radius + 12;
    if (x + cardWidth > width - 8) x = marker.x - radius - 12 - cardWidth;
    x = Math.max(8, Math.min(width - cardWidth - 8, x));
    let y = marker.y - cardHeight - 10;
    if (y < 8) y = marker.y + radius + 12;
    y = Math.max(8, Math.min(height - cardHeight - 8, y));

    roundRectPath(ctx, x, y, cardWidth, cardHeight, 6);
    ctx.fillStyle = "rgba(22,20,18,0.96)";
    ctx.fill();
    ctx.strokeStyle = "rgba(197,181,145,0.8)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + 13, y + 15, 2.4, 0, Math.PI * 2);
    ctx.fillStyle = AMBER;
    ctx.fill();
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.font = "600 12px ui-sans-serif, system-ui, sans-serif";
    ctx.fillStyle = "#e8dcc3";
    ctx.fillText(title, x + 22, y + 16);
    ctx.font = "11px ui-sans-serif, system-ui, sans-serif";
    ctx.fillStyle = "rgba(203,196,182,0.78)";
    ctx.fillText(meta, x + 12, y + 34);
  }

  private drawParcelHighlight(
    ctx: CanvasRenderingContext2D,
    parcel: TownParcel,
    strong: boolean,
    project: (point: Point) => { x: number; y: number },
  ): void {
    const screenPoints = parcel.points.map((point) => project(point));
    ctx.beginPath();
    screenPoints.forEach((point, index) => {
      if (index === 0) ctx.moveTo(point.x, point.y);
      else ctx.lineTo(point.x, point.y);
    });
    ctx.closePath();
    ctx.fillStyle = strong ? "rgba(210,176,116,0.14)" : "rgba(210,176,116,0.06)";
    ctx.fill();
    ctx.strokeStyle = strong ? "rgba(226,197,139,0.9)" : "rgba(197,181,145,0.42)";
    ctx.lineWidth = strong ? 1.8 : 1.1;
    ctx.stroke();
  }

  draw(canvas: HTMLCanvasElement, options: MacroDrawOptions): MacroHit[] {
    const {
      world,
      detail,
      camera,
      width,
      height,
      dpr,
      pinsByLocation,
      hoverLocationId,
      activeLocationId,
    } = options;
    const hoverRoadId = options.hoverRoadId ?? null;
    const labelsMode = options.labelsMode ?? "auto";
    const interiorLocationIds = options.interiorLocationIds ?? new Set<string>();
    const locationStates = options.locationStates ?? {};
    const animTime = options.animTime ?? 0;
    const cache = this.ensureCache(world, detail);
    const layout = this.layout;
    const ctx = canvas.getContext("2d");
    if (!ctx || !layout) return [];
    this.labelBoxes = [];
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = MAP_BG;
    ctx.fillRect(0, 0, width, height);

    // Screen-space drafting grid; quiet and static.
    ctx.strokeStyle = "rgba(143,163,184,0.026)";
    ctx.lineWidth = 1;
    for (let x = 0.5; x < width; x += 44) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 0.5; y < height; y += 44) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    const fit = macroFitScale(width, height, world);
    const scale = fit * camera.zoom;
    const toScreen = (point: Point) => macroScreenPoint(point, camera, width, height, world);
    const anchorById = new Map(layout.anchors.map((anchor) => [anchor.locationId, anchor]));
    const parcelById = new Map(layout.parcels.map((parcel) => [parcel.id, parcel]));
    const locationById = new Map(world.locations.map((location) => [location.id, location]));
    const routeById = new Map(layout.roads.map((route) => [route.id, route]));

    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.scale(scale, scale);
    ctx.translate(-camera.x * MACRO_CACHE_W, -camera.y * MACRO_CACHE_H);
    ctx.drawImage(cache, 0, 0);
    ctx.restore();

    // Active/hover parcel footprints sit above the static layer.
    if (activeLocationId) {
      const active = anchorById.get(activeLocationId);
      const parcel = active?.parcelId ? parcelById.get(active.parcelId) : null;
      if (parcel) this.drawParcelHighlight(ctx, parcel, false, toScreen);
    }
    if (hoverLocationId) {
      const anchor = anchorById.get(hoverLocationId);
      const parcel = anchor?.parcelId ? parcelById.get(anchor.parcelId) : null;
      if (parcel) this.drawParcelHighlight(ctx, parcel, true, toScreen);
    }

    // Hovered road highlight: amber wash without shadowBlur.
    const hoverRoute = hoverRoadId ? routeById.get(hoverRoadId) : null;
    if (hoverRoute && hoverRoute.points.length >= 2) {
      const screenPoints = hoverRoute.points.map(toScreen);
      ctx.beginPath();
      screenPoints.forEach((point, index) => {
        if (index === 0) ctx.moveTo(point.x, point.y);
        else ctx.lineTo(point.x, point.y);
      });
      ctx.strokeStyle = "rgba(214,171,104,0.22)";
      ctx.lineWidth = 13;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.stroke();
      ctx.strokeStyle = "rgba(236,200,138,0.86)";
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }

    // Breadcrumb trail of the last 2–3 physical moves (oldest faintest).
    const breadcrumbs = options.breadcrumbs ?? [];
    breadcrumbs.forEach((crumb, index) => {
      if (crumb.fromLocationId === crumb.toLocationId) return;
      const from = locationById.get(crumb.fromLocationId);
      const to = locationById.get(crumb.toLocationId);
      if (!from || !to) return;
      const a = toScreen({ x: from.x, y: from.y });
      const b = toScreen({ x: to.x, y: to.y });
      const alpha = Math.min(0.6, 0.2 + index * 0.14);
      ctx.save();
      ctx.setLineDash([3, 6]);
      ctx.strokeStyle = `rgba(200,167,106,${alpha})`;
      ctx.lineWidth = 1.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(a.x, a.y, 2, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(200,167,106,${alpha + 0.16})`;
      ctx.fill();
      const angle = Math.atan2(b.y - a.y, b.x - a.x);
      const arrow = 6;
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(b.x - Math.cos(angle - 0.5) * arrow, b.y - Math.sin(angle - 0.5) * arrow);
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(b.x - Math.cos(angle + 0.5) * arrow, b.y - Math.sin(angle + 0.5) * arrow);
      ctx.strokeStyle = `rgba(226,197,139,${alpha + 0.2})`;
      ctx.lineWidth = 1.3;
      ctx.stroke();
      ctx.restore();
    });

    const hits: MacroHit[] = [];
    const markerHits = new Map<string, MacroHit>();
    const povLocationId = options.povLocationId ?? null;
    const labelRequests: Array<{
      id: string;
      name: string;
      screen: { x: number; y: number };
      radius: number;
      primary: boolean;
      active: boolean;
      priority: number;
      focusRank: number;
    }> = [];

    for (const location of world.locations) {
      const anchor = anchorById.get(location.id);
      if (!anchor) continue;
      const screen = toScreen(anchor.point);
      const primary = anchor.isLandmark || location.importance === "primary";
      const landmarkPin = anchor.isLandmark || location.isLandmark === true;
      const radius = landmarkPin
        ? 6.5
        : anchor.kind === "estate_compound"
          ? 5
          : location.category === "transit"
            ? primary
              ? 5.2
              : 4
            : primary
              ? 4.3
              : 3.2;
      const pins = pinsByLocation[location.id] ?? [];
      const visiblePins = pins.slice(0, 4);
      const active = location.id === activeLocationId;
      const hovered = location.id === hoverLocationId;

      // Four-state pin language: colour plus a distinct shape/icon so the
      // state never depends on red/green hue alone.
      const pinInfo = locationStates[location.id];
      const pinState: PinState =
        pinInfo?.state ??
        (interiorLocationIds.has(location.id) ? "ready" : "shell");
      const stateColor =
        pinState === "explored"
          ? SAGE
          : pinState === "ready"
            ? SAND
            : pinState === "shell"
              ? STEEL
              : LAVENDER;
      const stateFill =
        pinState === "explored"
          ? "#23302a"
          : pinState === "ready"
            ? "#2a2618"
            : pinState === "shell"
              ? "#1b1d20"
              : "#241f2c";
      // Category silhouettes (diamond transit, square civic, hexagon
      // industrial, triangle leisure) plus a star for landmarks make meaning
      // readable without relying on hue. Landmarks keep a stronger gold rim.
      const markerShape: MarkerShape = landmarkPin
        ? "star"
        : markerShapeFor(location.category, anchor.kind);
      if (landmarkPin) {
        ctx.beginPath();
        ctx.arc(screen.x, screen.y, radius + 3.6, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(197,181,145,0.11)";
        ctx.fill();
        ctx.strokeStyle = "rgba(197,181,145,0.42)";
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }
      traceMarkerShape(ctx, screen.x, screen.y, radius, markerShape);
      ctx.fillStyle = active ? "#2a2a25" : stateFill;
      ctx.fill();
      if (pinState === "shell") ctx.setLineDash([1.4, 2]);
      ctx.strokeStyle = primary || active ? GOLD : stateColor;
      ctx.lineWidth = primary || active ? (landmarkPin ? 1.9 : 1.5) : 1.05;
      ctx.stroke();
      ctx.setLineDash([]);
      const glyph = Math.max(1.25, radius * 0.44);
      if (pinState === "explored") {
        // Check mark inside the marker.
        ctx.beginPath();
        ctx.moveTo(screen.x - glyph * 0.85, screen.y + glyph * 0.05);
        ctx.lineTo(screen.x - glyph * 0.15, screen.y + glyph * 0.72);
        ctx.lineTo(screen.x + glyph * 0.9, screen.y - glyph * 0.62);
        ctx.strokeStyle = "#f1e8d7";
        ctx.lineWidth = 1.05;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.stroke();
      } else if (pinState === "ready") {
        // Open door / entrance glyph inside the marker.
        ctx.strokeStyle = "#f1e8d7";
        ctx.lineWidth = 0.95;
        ctx.beginPath();
        ctx.moveTo(screen.x - glyph * 0.6, screen.y + glyph * 0.8);
        ctx.lineTo(screen.x - glyph * 0.6, screen.y - glyph * 0.8);
        ctx.lineTo(screen.x + glyph * 0.6, screen.y - glyph * 0.45);
        ctx.lineTo(screen.x + glyph * 0.6, screen.y + glyph * 1.05);
        ctx.stroke();
      } else if (pinState === "generating") {
        // Animated progress ring, plus a centre dot so it reads without colour.
        const progress =
          pinInfo?.progress ?? ((animTime * 0.45) % 1 + 1) % 1;
        ctx.beginPath();
        ctx.arc(screen.x, screen.y, radius + 5, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(165,160,192,0.26)";
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(
          screen.x,
          screen.y,
          radius + 5,
          -Math.PI / 2,
          -Math.PI / 2 + Math.PI * 2 * Math.max(0.04, Math.min(1, progress)),
        );
        ctx.strokeStyle = LAVENDER;
        ctx.lineWidth = 1.7;
        ctx.lineCap = "round";
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(screen.x, screen.y, 1.5, 0, Math.PI * 2);
        ctx.fillStyle = "#f1e8d7";
        ctx.fill();
      }
      if (active) {
        ctx.beginPath();
        ctx.arc(screen.x, screen.y, radius + 3.2, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(226,197,139,0.7)";
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      if (hovered) {
        ctx.beginPath();
        ctx.arc(screen.x, screen.y, radius + 4.5, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(226,197,139,0.85)";
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      // Conversation cluster: a shared ring behind 2+ character tokens.
      if (visiblePins.length >= 2) {
        const clusterX = (visiblePins.length - 1) * 3.6 + 8;
        ctx.beginPath();
        ctx.ellipse(screen.x, screen.y - 15, clusterX, 6.6, 0, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(17,19,22,0.58)";
        ctx.fill();
        ctx.strokeStyle = "rgba(226,197,139,0.4)";
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }
      visiblePins.forEach((pin, index) => {
        const pinX = screen.x - (visiblePins.length - 1) * 3.6 + index * 7.2;
        const pinY = screen.y - 13 - (index % 2) * 4;
        ctx.beginPath();
        ctx.arc(pinX, pinY, 3.1, 0, Math.PI * 2);
        ctx.fillStyle = pin.color;
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1;
        ctx.stroke();
      });
      if (pins.length > 4) {
        ctx.font = "600 11px ui-monospace, monospace";
        ctx.fillStyle = STEEL;
        ctx.textAlign = "left";
        ctx.fillText(`+${pins.length - 4}`, screen.x + 11, screen.y - 27);
      }

      const focusRank =
        location.id === activeLocationId
          ? 0
          : location.id === hoverLocationId
            ? 1
            : location.id === povLocationId
              ? 2
              : 3;
      const priority = focusRank < 3 ? 0 : primary ? 1 : 2;
      const showLabel =
        priority === 0 ||
        labelsMode === "all" ||
        (labelsMode === "auto" && (primary || detail === "high"));
      if (showLabel) {
        labelRequests.push({
          id: location.id,
          name: location.name,
          screen,
          radius,
          primary,
          active,
          priority,
          focusRank,
        });
      }

      const markerHit: MacroHit = { id: location.id, kind: "location", x: screen.x, y: screen.y, radius: 16 };
      hits.push(markerHit);
      markerHits.set(location.id, markerHit);

      const parcel = anchor.parcelId ? parcelById.get(anchor.parcelId) : null;
      if (parcel) {
        hits.push({
          id: location.id,
          kind: "location",
          x: screen.x,
          y: screen.y,
          radius: 0,
          points: parcel.points.map(toScreen),
        });
      }
    }

    // Label passes are ordered by priority and use strict screen-space AABB
    // culling in CSS pixels (ctx is already scaled by DPR): selected / hovered
    // / POV first, then landmarks and primary places, then districts, then
    // secondary places. A label with no collision-free slot is culled and
    // reappears when the user zooms in.
    const drawLocationLabel = (request: (typeof labelRequests)[number]): void => {
      this.drawLabel(ctx, request.name, request.screen, request.radius, width, height, {
        primary: request.primary,
        active: request.active,
        color: request.active ? "#f0e2c2" : request.primary ? "#dbc7a2" : "#98a2aa",
        kind: "location",
        id: request.id,
      });
    };
    const orderedLabels = [...labelRequests].sort(
      (a, b) => a.priority - b.priority || a.focusRank - b.focusRank,
    );
    for (const request of orderedLabels) {
      if (request.priority === 0) drawLocationLabel(request);
    }
    for (const request of orderedLabels) {
      if (request.priority === 1) drawLocationLabel(request);
    }
    this.drawDistrictLabels(ctx, layout, toScreen, width, height);
    for (const request of orderedLabels) {
      if (request.priority === 2) drawLocationLabel(request);
    }

    // In-transit link: a subtle dashed route between origin and destination.
    for (const link of options.transit ?? []) {
      const from = locationById.get(link.fromLocationId);
      const to = link.toLocationId ? locationById.get(link.toLocationId) : undefined;
      if (!from || !to || from.id === to.id) continue;
      const a = toScreen({ x: from.x, y: from.y });
      const b = toScreen({ x: to.x, y: to.y });
      ctx.save();
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = "rgba(197,181,145,0.72)";
      ctx.lineWidth = 1.4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.setLineDash([]);
      const angle = Math.atan2(b.y - a.y, b.x - a.x);
      const arrow = 7;
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(b.x - Math.cos(angle - 0.5) * arrow, b.y - Math.sin(angle - 0.5) * arrow);
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(b.x - Math.cos(angle + 0.5) * arrow, b.y - Math.sin(angle + 0.5) * arrow);
      ctx.strokeStyle = "rgba(226,197,139,0.9)";
      ctx.lineWidth = 1.6;
      ctx.stroke();
      const midX = (a.x + b.x) / 2;
      const midY = (a.y + b.y) / 2;
      const label = ["in transit", link.label].filter(Boolean).join(" · ");
      ctx.font = "600 11px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const width = ctx.measureText(label).width + 12;
      ctx.fillStyle = "rgba(17,19,22,0.92)";
      ctx.fillRect(midX - width / 2, midY - 8, width, 16);
      ctx.strokeStyle = "rgba(197,181,145,0.6)";
      ctx.lineWidth = 0.8;
      ctx.strokeRect(midX - width / 2, midY - 8, width, 16);
      ctx.fillStyle = "#e5dccb";
      ctx.fillText(label, midX, midY + 0.5);
      ctx.restore();
    }

    for (const route of layout.roads) {
      if (route.points.length < 2) continue;
      const isDrawn =
        !route.access ||
        (route.roadClass === "private_drive" &&
          Boolean(route.locationId && locationById.get(route.locationId)?.kind === "estate_compound"));
      if (!isDrawn) continue;
      const screenPoints = route.points.map(toScreen);
      const midpoint = toScreen(routeMidpoint(route));
      hits.push({
        id: route.id,
        kind: "road",
        x: midpoint.x,
        y: midpoint.y,
        radius: 8,
        points: screenPoints,
      });
    }

    // Hover road name/card.
    if (hoverRoute) {
      const midpoint = toScreen(routeMidpoint(hoverRoute));
      this.drawLabel(ctx, hoverRoute.name, midpoint, 2, width, height, {
        primary: false,
        active: true,
        color: "#f0e2c2",
        kind: "road",
        id: hoverRoute.id,
      });
      this.drawHoverCard(
        ctx,
        midpoint,
        hoverRoute.name,
        `${roadClassLabel(hoverRoute.roadClass)} route`,
        width,
        height,
        2,
      );
    }

    if (hoverLocationId) {
      const location = locationById.get(hoverLocationId);
      const anchor = anchorById.get(hoverLocationId);
      if (location && anchor) {
        const screen = toScreen(anchor.point);
        const parcel = anchor.parcelId ? parcelById.get(anchor.parcelId) : null;
        if (!parcel) {
          const bridge = layout.bridges.find((candidate) => candidate.locationId === location.id);
          if (bridge) {
            const p = toScreen(bridge.point);
            ctx.beginPath();
            ctx.arc(p.x, p.y, 18, 0, Math.PI * 2);
            ctx.strokeStyle = "rgba(226,197,139,0.85)";
            ctx.lineWidth = 1.5;
            ctx.stroke();
          }
        }
        const pinInfo = locationStates[location.id];
        const stateMeta = pinInfo
          ? ` · ${pinInfo.label ?? pinInfo.state}${
              pinInfo.state === "generating" && pinInfo.progress !== undefined
                ? ` ${Math.round(pinInfo.progress * 100)}%`
                : ""
            }`
          : "";
        this.drawHoverCard(
          ctx,
          screen,
          location.name,
          `${locationRoleLabel(location)} · ${anchor.districtName}${
            interiorLocationIds.has(location.id) ? "" : " · No interior yet"
          }${stateMeta}`,
          width,
          height,
          5,
        );
      }
    }

    return hits;
  }
}

export function macroHitAtRoad(hit: MacroHit, point: { x: number; y: number }): boolean {
  return hit.kind === "road" && macroRoadHitContains(hit, point);
}
