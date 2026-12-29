/**
 * Warm Cutaway interior renderer: one camera-space painter's queue for the 2D
 * plan and both isometric angles. Canvas 2D vector geometry plus procedural
 * pixel sprites — no external images, no shadowBlur, no WebGL, no backdrop
 * filters.
 */
import { hashString, pointInPolygon } from "../../core/geometry.ts";
import {
  FLOOR_HEIGHT,
  ISO_COS,
  ISO_SIN,
  WALL_HEIGHT,
  floorPillLabel,
  isoProject,
  type IsoLayout,
  type ProjectedPoint,
  type RoomPlacement,
} from "../../core/isoLayout.ts";
import {
  connectKitchenToDining,
  doorOpenings,
  exteriorSegments,
  inferRoomZone,
  repairCirculation,
  sharedWall,
  type SharedWall,
} from "../../core/floorplanLayout.ts";
import {
  FALLBACK_ARCHETYPES,
  inferFurnitureSpec,
  type FurnitureColor,
  type FurniturePart,
  type FurnitureSpec,
} from "../../core/furnitureKit.ts";
import {
  resolveFurnitureInstances,
  type FurnitureInstance,
} from "../../core/furnitureLayout.ts";
import { entityDepth } from "../../core/reducer.ts";
import {
  roomKey,
  type AnchorDef,
  type ChatRuntimeState,
  type DoorDef,
  type EntityDef,
  type RoomDef,
  type StairDef,
  type VariantDef,
  type WindowDef,
} from "../../core/schema.ts";
import type { FloorMode } from "../../shared/protocol.ts";
import {
  drawSprite,
  getSpriteDefinition,
  spriteIdForStair,
} from "./sprites.ts";

export type ViewAngle = "se" | "sw";

/** 90° camera pair: Front (SE) ↔ Left (SW). */
export const VIEW_ANGLE_ORDER: readonly ViewAngle[] = ["se", "sw"];

export function nextViewAngle(angle: ViewAngle): ViewAngle {
  const index = VIEW_ANGLE_ORDER.indexOf(angle);
  return VIEW_ANGLE_ORDER[(index + 1) % VIEW_ANGLE_ORDER.length]!;
}

export function viewAngleLabel(angle: ViewAngle): string {
  switch (angle) {
    case "se": return "Front (SE)";
    case "sw": return "Left (SW)";
  }
}

/** Original-world signs of the camera direction for each 90° view. */
export function viewCameraSigns(angle: ViewAngle): { x: 1 | -1; y: 1 | -1 } {
  switch (angle) {
    case "se": return { x: 1, y: 1 };
    case "sw": return { x: -1, y: 1 };
  }
}
export type LabelsMode = "auto" | "all" | "off";
export type InteriorMode = "plan" | "iso";

export interface IsoCamera {
  x: number;
  y: number;
  zoom: number;
}

export type IsoSelection =
  | { kind: "entity"; id: string }
  | { kind: "anchor"; id: string }
  | { kind: "room"; id: string }
  | { kind: "door"; id: string }
  | { kind: "stair"; id: string };

export type IsoHit =
  | { kind: "entity"; id: string; x: number; y: number; radius: number }
  | { kind: "anchor"; id: string; x: number; y: number; radius: number }
  | { kind: "room"; id: string; polygon: ProjectedPoint[]; floor: number }
  | { kind: "door"; id: string; x: number; y: number; radius: number }
  | { kind: "stair"; id: string; x: number; y: number; radius: number }
  | { kind: "stackChip"; id: string; x: number; y: number; radius: number; entityIds: string[] }
  | { kind: "supportChip"; id: string; x: number; y: number; radius: number; roomId: string; entityIds: string[] };

export interface IsoDrawOptions {
  variant: VariantDef;
  layout: IsoLayout;
  state: ChatRuntimeState;
  camera: IsoCamera;
  width: number;
  height: number;
  dpr: number;
  activeZ: number;
  floorMode: FloorMode;
  hover: IsoHit | null;
  selection: IsoSelection | null;
  drag: { fromX: number; fromY: number; toX: number; toY: number } | null;
  /** New visual options (defaults keep legacy callers working). */
  mode?: InteriorMode;
  angle?: ViewAngle;
  labels?: LabelsMode;
  /** Optional one-turn move trail, in world coordinates. */
  trail?: { from: { x: number; y: number }; to: { x: number; y: number }; label?: string } | null;
  /** Conversation-cluster rings when 2+ characters share a room/anchor. */
  showClusters?: boolean;
  /** Recent physical room moves as a faint fading dashed breadcrumb trail. */
  breadcrumbs?: Array<{
    from: { x: number; y: number; floor: number };
    to: { x: number; y: number; floor: number };
  }>;
}

// ---------------------------------------------------------------------------
// Palette
// ---------------------------------------------------------------------------

const BG = "#141311";
const CHARCOAL = "#1b1917";
const WARM_LINE = "#4a3d32";
const WARM_MUTED = "#968b7d";
const WARM_TEXT = "#e5dccb";
const SAND = "#c8a76a";
const AMBER = "#c98f4e";
const BRASS = "#b8914f";
const DANGER = "#c77b73";
const COOL = "#8ea0ad";
const MOON = "#aebcc9";

// Floor materials are lifted out of the old 19–23 L* cluster so timber,
// stone, tile, slate and garden are distinguishable in the 400px side pane.
// Matching procedural patterns (drawFloorMaterial) carry the same distinction
// without relying on hue (wood grain, tile grout, stone speckle).
const FLOOR_COLORS: Record<string, string> = {
  timber: "#5c3f2b",
  timberAlt: "#86603a",
  stone: "#4a4d51",
  tile: "#243f44",
  slate: "#3a4450",
  garden: "#334a2c",
  paver: "#5d564c",
  water: "#2f545b",
  void: "#1b1917",
};

// Low stone/turf curbs for outdoor rooms and the dark recessed cutout for
// arena/auditorium voids. Muted warm palette only.
const OUTDOOR_CURB = "#64654f";
const OUTDOOR_CURB_PLAN = "rgba(148,146,120,0.78)";
const VOID_FILL = "#181612";
const VOID_DEEP = "#0f0e0c";
const VOID_RIM = "rgba(184,145,79,0.45)";
const VOID_DASH: number[] = [4, 3];

const OUTDOOR_WATER_PATTERN = /\b(?:pond|lake|basin|shore|river|waterfront|water|sea)\b/;
const OUTDOOR_PAVER_PATTERN =
  /\b(?:promenade|plaza|square|pavers?|forecourt|courtyard|deck|boardwalk|abutment)\b/;
const TRANSIT_PLATFORM_PATTERN =
  /\b(?:platform|track|rail|rails|boarding|departure|departures|arrival|arrivals)\b/;

const COLOR_MAP: Record<FurnitureColor, string> = {
  wood: "#7a5a3c",
  woodDark: "#4b3828",
  woodLight: "#9c7b55",
  cloth: "#765446",
  clothWarm: "#8d6247",
  linen: "#b3a68d",
  metal: "#7c8288",
  iron: "#454a4f",
  brass: "#b8914f",
  stone: "#6f6c65",
  ceramic: "#b8b1a1",
  glass: "#7c9ea1",
  plant: "#6b8559",
  paper: "#c8bda2",
  bookA: "#8a4c3b",
  bookB: "#4c6757",
  bookC: "#6c5985",
  shadow: "#211e1a",
};

const FALLBACK_KIND_FOR_COLOR: Partial<Record<FurnitureColor, string>> = {};

function paletteColor(id: string): string {
  const palette = ["#9eb0bf", "#a9bca7", "#c5b591", "#c08a78", "#a5a0c0"];
  return palette[hashString(id) % palette.length]!;
}

function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  if (words.length === 1) return words[0]!.slice(0, 2).toUpperCase();
  return (words[0]![0]! + words[1]![0]!).toUpperCase();
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function relationBadge(relation: string | undefined): string {
  switch (relation) {
    case "attached_to":
      return "attach";
    case "leaning_on":
      return "lean";
    case "seated_at":
      return "seat";
    case "held_by":
      return "held";
    default:
      return relation ?? "room";
  }
}

function relationColor(relation: string | undefined): string {
  if (!relation) return WARM_MUTED;
  if (relation === "held_by" || relation === "attached_to") return SAND;
  if (relation === "on" || relation === "seated_at" || relation === "leaning_on") return "#a9bca7";
  if (relation === "under" || relation === "behind") return "#c08a78";
  return "#8ea0ad";
}

// ---------------------------------------------------------------------------
// Room styling helpers
// ---------------------------------------------------------------------------

function roomFloorKind(room: RoomDef): keyof typeof FLOOR_COLORS {
  const name = room.name.toLowerCase();
  const zone = inferRoomZone(room);
  if (zone === "void") return "void";
  if (zone === "outdoor") {
    if (OUTDOOR_WATER_PATTERN.test(name)) return "water";
    if (OUTDOOR_PAVER_PATTERN.test(name)) return "paver";
    return "garden";
  }
  if (zone === "transit") {
    return TRANSIT_PLATFORM_PATTERN.test(name) ? "slate" : "stone";
  }
  if (room.role === "bath" || name.includes("bath") || name.includes("privy") || name.includes("wc")) {
    return "tile";
  }
  if (
    room.role === "kitchen" ||
    name.includes("kitchen") ||
    name.includes("scullery") ||
    name.includes("pantry") ||
    name.includes("larder") ||
    name.includes("laundry") ||
    name.includes("service") ||
    name.includes("boot")
  ) {
    return "stone";
  }
  if (room.role === "hall" || zone === "circulation" || name.includes("corridor")) return "timberAlt";
  if (room.role === "study" || room.role === "sleep" || zone === "private") return "timber";
  if (room.role === "living" || room.role === "dining") return "timber";
  return "timberAlt";
}

function flagsFor(state: ChatRuntimeState, variant: VariantDef, roomId: string) {
  return state.roomFlags[roomKey(variant.slotId, roomId)] ?? { locked: false, dark: false, broken: false };
}

// ---------------------------------------------------------------------------
// Camera / projection
// ---------------------------------------------------------------------------

const EXTRA_FLOOR_SEPARATION = 0.9;
const FULL_WALL_HEIGHT = 0.62;
const LOW_CURB_HEIGHT = 0.16;
const PARTITION_HEIGHT = 0.26;
const FURNITURE_HEIGHT_SCALE = 0.5;
const TOKEN_LIFT = 0.42;

function rotated(x: number, y: number, angle: ViewAngle): ProjectedPoint {
  switch (angle) {
    case "se": return { x, y };
    // 90° clockwise camera turn: rotate original coordinates into the
    // canonical SE projection so the viewer always sits at +rx/+ry.
    case "sw": return { x: y, y: -x };
  }
}

function projectPoint(
  x: number,
  y: number,
  floor: number,
  height: number,
  angle: ViewAngle,
  stacked: boolean,
): ProjectedPoint {
  const r = rotated(x, y, angle);
  // isoProject multiplies z by FLOOR_HEIGHT. Layout bounds use z = floor + h,
  // so stacked mode adds an extra floor separation in those same units.
  const z = floor + (stacked ? floor * EXTRA_FLOOR_SEPARATION : 0) + height;
  return isoProject(r.x, r.y, z);
}

function screenPoint(point: ProjectedPoint, options: IsoDrawOptions, fit: number): ProjectedPoint {
  const scale = fit * options.camera.zoom;
  return {
    x: options.width / 2 + (point.x - options.camera.x) * scale,
    y: options.height / 2 + (point.y - options.camera.y) * scale,
  };
}

/** Projected bounds for a specific angle and floor-separation mode. */
export function projectedIsoBounds(
  layout: IsoLayout,
  angle: ViewAngle = "se",
  floorMode: FloorMode = "single",
): { minX: number; minY: number; maxX: number; maxY: number } {
  const stacked = floorMode === "stacked" && layout.floors.length > 1;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const room of layout.rooms) {
    const points = [
      [room.x, room.y],
      [room.x + room.w, room.y],
      [room.x + room.w, room.y + room.h],
      [room.x, room.y + room.h],
    ] as const;
    for (const [x, y] of points) {
      for (const height of [0, FULL_WALL_HEIGHT]) {
        const point = projectPoint(x, y, room.floor, height, angle, stacked);
        minX = Math.min(minX, point.x);
        minY = Math.min(minY, point.y);
        maxX = Math.max(maxX, point.x);
        maxY = Math.max(maxY, point.y);
      }
    }
  }
  if (!Number.isFinite(minX)) return { minX: -1, minY: -1, maxX: 1, maxY: 1 };
  return { minX, minY, maxX, maxY };
}

export function isoFitScale(
  layout: IsoLayout,
  width: number,
  height: number,
  floorMode: FloorMode = "single",
  angle: ViewAngle = "se",
): number {
  const bounds = projectedIsoBounds(layout, angle, floorMode);
  const padding = 3.2;
  return (
    Math.min(
      width / Math.max(1, bounds.maxX - bounds.minX + padding),
      height / Math.max(1, bounds.maxY - bounds.minY + padding),
    ) * 0.92
  );
}

export function fitIsoCamera(
  layout: IsoLayout,
  _width: number,
  _height: number,
  angle: ViewAngle = "se",
  floorMode: FloorMode = "single",
): IsoCamera {
  const bounds = projectedIsoBounds(layout, angle, floorMode);
  return {
    x: (bounds.minX + bounds.maxX) / 2,
    y: (bounds.minY + bounds.maxY) / 2,
    zoom: 1,
  };
}

export function planBounds(layout: IsoLayout): { minX: number; minY: number; maxX: number; maxY: number } {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const room of layout.rooms) {
    minX = Math.min(minX, room.x);
    minY = Math.min(minY, room.y);
    maxX = Math.max(maxX, room.x + room.w);
    maxY = Math.max(maxY, room.y + room.h);
  }
  if (!Number.isFinite(minX)) return { minX: -1, minY: -1, maxX: 1, maxY: 1 };
  return { minX, minY, maxX, maxY };
}

export function planFitScale(layout: IsoLayout, width: number, height: number): number {
  const b = planBounds(layout);
  // World-unit padding used to be 2.4, which left wide plans occupying only
  // ~75% of the 400px pane. 1.15 keeps a safe margin while letting the plan
  // fill the available width so labels get more pixels.
  const padding = 1.15;
  return (
    Math.min(
      width / Math.max(1, b.maxX - b.minX + padding),
      height / Math.max(1, b.maxY - b.minY + padding),
    ) * 0.95
  );
}

export function fitPlanCamera(layout: IsoLayout, _width: number, _height: number): IsoCamera {
  const b = planBounds(layout);
  return { x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2, zoom: 1 };
}

function planScreen(
  x: number,
  y: number,
  options: IsoDrawOptions,
  fit: number,
): ProjectedPoint {
  const scale = fit * options.camera.zoom;
  return {
    x: options.width / 2 + (x - options.camera.x) * scale,
    y: options.height / 2 + (y - options.camera.y) * scale,
  };
}

function activeFloors(layout: IsoLayout, activeZ: number, mode: FloorMode): number[] {
  const available = layout.floors.map((floor) => floor.z).sort((a, b) => a - b);
  if (available.length === 0) return [activeZ];
  if (mode === "single") return [activeZ];
  if (available.length <= 4) return available;
  return available.filter((z) => z >= activeZ - 1 && z <= activeZ + 1);
}

// ---------------------------------------------------------------------------
// Label helpers
// ---------------------------------------------------------------------------

function labelFont(px: number, weight = 500): string {
  return `${weight} ${px}px ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif`;
}

function drawText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color: string,
  font: string,
  align: CanvasTextAlign = "center",
  halo?: string,
): void {
  ctx.font = font;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  if (halo) {
    ctx.lineWidth = 3;
    ctx.strokeStyle = halo;
    ctx.strokeText(text, x, y);
  }
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function drawRoomPill(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  active = true,
): void {
  ctx.font = labelFont(11, 600);
  const width = ctx.measureText(text).width + 18;
  const height = 21;
  const rx = x - width / 2;
  const ry = y - height / 2;
  ctx.beginPath();
  const r = 10;
  ctx.moveTo(rx + r, ry);
  ctx.arcTo(rx + width, ry, rx + width, ry + height, r);
  ctx.arcTo(rx + width, ry + height, rx, ry + height, r);
  ctx.arcTo(rx, ry + height, rx, ry, r);
  ctx.arcTo(rx, ry, rx + width, ry, r);
  ctx.closePath();
  ctx.fillStyle = active ? "rgba(28,25,22,0.92)" : "rgba(28,25,22,0.64)";
  ctx.fill();
  ctx.strokeStyle = active ? "rgba(200,167,106,0.5)" : "rgba(150,139,125,0.22)";
  ctx.lineWidth = 1;
  ctx.stroke();
  drawText(ctx, text, x, y + 0.5, active ? WARM_TEXT : "#b3a99a", labelFont(11, 600));
}

function drawFlagGlyph(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  kind: "locked" | "dark" | "broken",
  size = 7,
): void {
  ctx.save();
  ctx.lineWidth = 1.2;
  if (kind === "locked") {
    ctx.strokeStyle = "#d8b274";
    ctx.fillStyle = "rgba(216,178,116,0.18)";
    ctx.beginPath();
    ctx.roundRect(x - size * 0.72, y - size * 0.15, size * 1.44, size * 1.05, 1.6);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y - size * 0.2, size * 0.45, Math.PI, 0);
    ctx.stroke();
  } else if (kind === "dark") {
    ctx.strokeStyle = MOON;
    ctx.fillStyle = "rgba(174,188,201,0.14)";
    ctx.beginPath();
    ctx.arc(x, y, size * 0.72, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + size * 0.28, y - size * 0.18, size * 0.55, 0.4, Math.PI * 1.7);
    ctx.stroke();
  } else {
    ctx.strokeStyle = "#c08a78";
    ctx.beginPath();
    ctx.moveTo(x - size * 0.7, y - size * 0.6);
    ctx.lineTo(x - size * 0.1, y + size * 0.2);
    ctx.lineTo(x - size * 0.4, y + size * 0.7);
    ctx.moveTo(x + size * 0.1, y - size * 0.7);
    ctx.lineTo(x + size * 0.5, y + size * 0.1);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Plan label planner (collision-aware) and floor material patterns
// ---------------------------------------------------------------------------

interface LabelBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

interface PlanLabelRegistry {
  boxes: Array<{ box: LabelBox; kind: string }>;
}

interface PlanRoomLabel {
  roomId: string;
  lines: string[];
  lineWidths: number[];
  fontPx: number;
  cx: number;
  cy: number;
  box: LabelBox;
}

const PLAN_LABEL_PAD_X = 6;
const PLAN_LABEL_PAD_Y = 3;
const PLAN_LABEL_FONT_NARROW = 11;
const PLAN_LABEL_FONT_WIDE = 13;

function createLabelRegistry(): PlanLabelRegistry {
  return { boxes: [] };
}

function planRoomLabelFont(width: number): number {
  return width < 700 ? PLAN_LABEL_FONT_NARROW : PLAN_LABEL_FONT_WIDE;
}

function labelRectsOverlap(a: LabelBox, b: LabelBox, pad = 0): boolean {
  return (
    a.left < b.right + pad &&
    a.right > b.left - pad &&
    a.top < b.bottom + pad &&
    a.bottom > b.top - pad
  );
}

function labelBoxOverlap(a: LabelBox, b: LabelBox): number {
  const w = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
  const h = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  return w * h;
}

function labelBoxArea(box: LabelBox): number {
  return Math.max(1, (box.right - box.left) * (box.bottom - box.top));
}

function planLabelFree(registry: PlanLabelRegistry | undefined, box: LabelBox, pad = 3): boolean {
  if (!registry) return true;
  return !registry.boxes.some((entry) => labelRectsOverlap(entry.box, box, pad));
}

function planLabelReserve(registry: PlanLabelRegistry | undefined, box: LabelBox, kind: string): boolean {
  if (!registry) return true;
  if (!planLabelFree(registry, box, 2)) return false;
  registry.boxes.push({ box, kind });
  return true;
}

/** Whole-word abbreviations. A room label is never cut mid-word with an ellipsis. */
const ROOM_WORD_ABBREVIATIONS: Record<string, string> = {
  BEDROOM: "BR",
  BEDCHAMBER: "BEDCH",
  BATHROOM: "BATH",
  RESTROOM: "WC",
  TOILET: "WC",
  KITCHEN: "KITCH",
  KITCHENETTE: "KITCH",
  CORRIDOR: "CORR",
  ENTRANCE: "ENTR",
  RECEPTION: "RECEP",
  VESTIBULE: "VEST",
  CONFERENCE: "CONF",
  MEETING: "MEET",
  CONSULTATION: "CONSULT",
  EXAMINATION: "EXAM",
  TREATMENT: "TREAT",
  PREPARATION: "PREP",
  LABORATORY: "LAB",
  PHARMACY: "PHARM",
  STORAGE: "STOR",
  LAUNDRY: "LAUN",
  APARTMENT: "APT",
  COTTAGE: "COTT",
  WORKSHOP: "SHOP",
  WORKGROUP: "WORKGRP",
  BREAKFAST: "BRKFST",
  DEPARTMENT: "DEPT",
  MANAGEMENT: "MGMT",
  ADMINISTRATION: "ADMIN",
  MAINTENANCE: "MAINT",
  CIRCULATION: "CIRC",
  WASHROOM: "WASH",
  SHOWER: "SHR",
  DRESSING: "DRESS",
  WAITING: "WAIT",
  SEATING: "SEAT",
  SERVICE: "SERV",
  COUNTER: "CNTR",
  PARKING: "PARK",
  OUTDOOR: "OUT",
  COVERED: "COV",
  BALCONY: "BALC",
  TERRACE: "TERR",
  EMPLOYEE: "STAFF",
  UTILITY: "UTIL",
  UTILITIES: "UTIL",
  GUEST: "GST",
  GUESTS: "GST",
  SECURE: "SEC",
  SECURITY: "SEC",
  PATIENT: "PAT",
  TRIAGE: "TRIAGE",
  DISPENSARY: "DISP",
  CLINICAL: "CLIN",
  MARBLE: "MARB",
  SUITE: "STE",
  LUGGAGE: "LUG",
  PANTRY: "PAN",
  BUTLER: "BTLR",
  BOOTH: "BTH",
  BOOTHS: "BTH",
  FOCUS: "FOC",
  PHONE: "PHONE",
  RECORDS: "REC",
  POWDER: "PDR",
  JANITOR: "JAN",
  PLANT: "PLANT",
  BEDROOMS: "BR",
  RESTROOMS: "WC",
  CORRIDORS: "CORR",
  KITCHENS: "KITCH",
  OFFICES: "OFF",
  OFFICE: "OFFICE",
  SERVER: "SRV",
  DINING: "DIN",
  GARDEN: "GDN",
  LIBRARY: "LIB",
  CLASSROOMS: "CLASS",
  CLASSROOM: "CLASS",
  HALLWAY: "HALL",
  LOUNGE: "LNGE",
};

const ROOM_STOP_WORDS = new Set([
  "THE",
  "OF",
  "AND",
  "A",
  "AN",
  "ROOM",
  "AREA",
  "SPACE",
  "FLOOR",
  "GROUND",
  "LEVEL",
  "ZONE",
  "SECTION",
]);

function abbreviateRoomWord(word: string): string {
  const direct = ROOM_WORD_ABBREVIATIONS[word];
  if (direct) return direct;
  // Simple plural support: RESTROOMS -> RESTROOM -> WC.
  if (word.length > 2 && word.endsWith("S")) {
    const singular = ROOM_WORD_ABBREVIATIONS[word.slice(0, -1)];
    if (singular) return singular;
  }
  return word;
}

export function roomLabelWordSets(name: string): string[][] {
  const words = name
    .toUpperCase()
    .replace(/[’]/g, "'")
    .replace(/[^A-Z0-9'&.\- ]+/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return [["ROOM"]];
  const stages: string[][] = [];
  const push = (list: string[]) => {
    if (list.length === 0) return;
    const key = list.join(" ");
    if (!stages.some((stage) => stage.join(" ") === key)) stages.push(list);
  };
  push(words);
  const abbreviated = words.map((word) => abbreviateRoomWord(word));
  push(abbreviated);
  const dropped = abbreviated.filter((word) => !ROOM_STOP_WORDS.has(word));
  push(dropped);
  push([dropped[0] ?? words[0]!]);
  return stages;
}

function wrapRoomWords(
  words: string[],
  maxWidth: number,
  measure: (text: string) => number,
  maxLines: number,
): string[] | null {
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (measure(candidate) <= maxWidth) {
      current = candidate;
      continue;
    }
    if (!current || measure(word) > maxWidth) return null;
    lines.push(current);
    if (lines.length >= maxLines) return null;
    current = word;
  }
  if (current) lines.push(current);
  return lines.length > 0 && lines.length <= maxLines ? lines : null;
}

interface FittedRoomLabel {
  lines: string[];
  lineWidths: number[];
  fontPx: number;
  width: number;
  height: number;
}

/** Fit a room name into at most two lines using whole-word shortening only. */
function fitRoomLabel(
  ctx: CanvasRenderingContext2D,
  name: string,
  maxWidth: number,
  fontPx: number,
  maxLines = 2,
): FittedRoomLabel {
  const font = labelFont(fontPx, 650);
  ctx.save();
  ctx.font = font;
  const measure = (text: string) => ctx.measureText(text).width;
  let lines: string[] | null = null;
  for (const words of roomLabelWordSets(name)) {
    lines = wrapRoomWords(words, maxWidth, measure, maxLines);
    if (lines) break;
  }
  if (!lines) {
    // Never chop a word down to a cryptic 2-character fragment: prefer a
    // known abbreviation or a single key word (both tried above), otherwise
    // hide the pill entirely. The full name still shows on hover / Inspect.
    return { lines: [], lineWidths: [], fontPx, width: 0, height: 0 };
  }
  const lineWidths = lines.map((line) => measure(line));
  ctx.restore();
  const lineHeight = fontPx * 1.18;
  return {
    lines,
    lineWidths,
    fontPx,
    width: Math.max(...lineWidths),
    height: lines.length * lineHeight,
  };
}

function drawPlanRoomLabels(
  ctx: CanvasRenderingContext2D,
  labels: PlanRoomLabel[],
  narrow = false,
): void {
  for (const label of labels) {
    const boxW = label.box.right - label.box.left;
    const boxH = label.box.bottom - label.box.top;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(label.box.left, label.box.top, boxW, boxH, 5.5);
    ctx.fillStyle = narrow ? "rgba(17,15,13,0.72)" : "rgba(17,15,13,0.86)";
    ctx.fill();
    ctx.strokeStyle = narrow ? "rgba(200,167,106,0.32)" : "rgba(200,167,106,0.42)";
    ctx.lineWidth = 1;
    ctx.stroke();
    const lineHeight = label.fontPx * 1.18;
    let y = label.cy - (lineHeight * label.lines.length) / 2 + lineHeight / 2;
    for (const line of label.lines) {
      drawText(ctx, line, label.cx, y, "#f5ecda", labelFont(label.fontPx, 650));
      y += lineHeight;
    }
    ctx.restore();
  }
}

/**
 * Place room labels over the finished plan: never under content (drawn after
 * the painter queue), preferring the largest open floor area, then a spot
 * inside the room, then the room centre. Collisions with other labels are
 * hard-rejected; exact placements are deterministic for identical inputs.
 */
function buildPlanRoomLabels(
  ctx: CanvasRenderingContext2D,
  rooms: RoomPlacement[],
  floorZ: number,
  map: ScreenMapper,
  width: number,
  height: number,
  fontPx: number,
  registry: PlanLabelRegistry,
  blocked: LabelBox[],
  compact = true,
): PlanRoomLabel[] {
  const labels: PlanRoomLabel[] = [];
  const sorted = [...rooms].sort(
    (a, b) => b.w * b.h - a.w * a.h || a.room.id.localeCompare(b.room.id),
  );
  const narrow = width < 700;
  const minTextBudget = narrow ? 34 : 48;
  const padX = narrow ? 4 : PLAN_LABEL_PAD_X;
  const padY = narrow ? 2 : PLAN_LABEL_PAD_Y;
  for (const room of sorted) {
    const p0 = map(room.x, room.y, floorZ, 0);
    const p1 = map(room.x + room.w, room.y + room.h, floorZ, 0);
    const left = Math.min(p0.x, p1.x);
    const right = Math.max(p0.x, p1.x);
    const top = Math.min(p0.y, p1.y);
    const bottom = Math.max(p0.y, p1.y);
    const roomW = right - left;
    const roomH = bottom - top;
    if (roomW < 10 || roomH < 9) continue;
    const textBudget = clamp(roomW - 10, minTextBudget, 230);
    let fitted = fitRoomLabel(ctx, room.room.name, textBudget, fontPx, 2);
    // Tall, narrow rooms (e.g. "Late Lord's Study") can fit a 3-line label
    // without losing the words it carries; a 2-line fit may have collapsed to
    // a single head word.
    if (fitted.lines.length < 2 && roomH >= fontPx * 1.18 * 3 + 14) {
      const taller = fitRoomLabel(ctx, room.room.name, textBudget, fontPx, 3);
      if (taller.lines.length > fitted.lines.length) fitted = taller;
    }
    if (fitted.lines.length === 0) continue;
    const boxW = Math.ceil(fitted.width) + padX * 2;
    const boxH = Math.ceil(fitted.height) + padY * 2;
    // In Play/compact mode a tiny room whose floor is mostly hidden by
    // furniture drops its pill so wood/tile/stone and props stay visible; the
    // full name remains in the hover tooltip and Inspect Room card.
    if (narrow && compact && roomW * roomH < 3600) {
      const roomBox: LabelBox = { left, top, right, bottom };
      let filledArea = 0;
      for (const rect of blocked) filledArea += labelBoxOverlap(roomBox, rect);
      if (filledArea / Math.max(1, roomW * roomH) > 0.5) continue;
    }
    const xMin = left + 2;
    const xMax = right - 2;
    const yMin = top + 2;
    const yMax = bottom - 2;
    const candidates: Array<{ x: number; y: number }> = [];
    if (xMax > xMin && yMax > yMin) {
      const fracs = [0.5, 0.25, 0.75, 0.1, 0.9];
      for (const fy of fracs) {
        for (const fx of fracs) {
          candidates.push({ x: xMin + (xMax - xMin) * fx, y: yMin + (yMax - yMin) * fy });
        }
      }
      // Tight rooms may borrow a row above or below themselves.
      candidates.push({ x: (left + right) / 2, y: top - boxH / 2 - 4 });
      candidates.push({ x: (left + right) / 2, y: bottom + boxH / 2 + 4 });
    } else {
      candidates.push({ x: (left + right) / 2, y: (top + bottom) / 2 });
    }
    let best: { score: number; cx: number; cy: number; box: LabelBox } | null = null;
    for (const candidate of candidates) {
      const cx = clamp(candidate.x, boxW / 2 + 4, Math.max(boxW / 2 + 4, width - boxW / 2 - 4));
      const cy = clamp(candidate.y, boxH / 2 + 4, Math.max(boxH / 2 + 4, height - boxH / 2 - 4));
      const box: LabelBox = {
        left: cx - boxW / 2,
        top: cy - boxH / 2,
        right: cx + boxW / 2,
        bottom: cy + boxH / 2,
      };
      if (!planLabelFree(registry, box, 2)) continue;
      let furnitureOverlap = 0;
      for (const rect of blocked) furnitureOverlap += labelBoxOverlap(box, rect);
      const freeRatio = 1 - Math.min(1, furnitureOverlap / labelBoxArea(box));
      const insideRatio =
        labelBoxOverlap(box, { left, top, right, bottom }) / labelBoxArea(box);
      const roomCx = (left + right) / 2;
      const roomCy = (top + bottom) / 2;
      const centreOffset =
        Math.hypot(cx - roomCx, cy - roomCy) / Math.max(1, Math.hypot(roomW, roomH));
      const score = freeRatio * 120 + insideRatio * 90 - centreOffset * 18;
      if (!best || score > best.score) best = { score, cx, cy, box };
    }
    if (!best) continue;
    registry.boxes.push({ box: best.box, kind: "room" });
    labels.push({
      roomId: room.room.id,
      lines: fitted.lines,
      lineWidths: fitted.lineWidths,
      fontPx: fitted.fontPx,
      cx: best.cx,
      cy: best.cy,
      box: best.box,
    });
  }
  return labels;
}

function drawLabelHaloText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  fontPx: number,
  color: string,
  weight = 600,
): LabelBox {
  const font = labelFont(fontPx, weight);
  ctx.font = font;
  const width = ctx.measureText(text).width;
  const box: LabelBox = {
    left: x - width / 2,
    top: y - fontPx * 0.62,
    right: x + width / 2,
    bottom: y + fontPx * 0.62,
  };
  drawText(ctx, text, x, y, color, font, "center", "rgba(13,11,9,0.92)");
  return box;
}

/** Deterministic 0..1 sample for floor texture placement. */
function hash01(key: string, salt: number): number {
  return (hashString(`${key}:${salt}`) % 10007) / 10007;
}

/**
 * Subtle material cues drawn inside a room footprint. Wood gets grain/plank
 * lines, tile a grout grid, stone/slate speckle and seams, garden tufts.
 * These carry material identity without relying on colour alone.
 */
function drawFloorMaterial(
  ctx: CanvasRenderingContext2D,
  map: ScreenMapper,
  room: RoomPlacement,
  kind: keyof typeof FLOOR_COLORS,
  scale: number,
): void {
  if (kind === "void") return;
  const corners = [
    map(room.x, room.y, room.floor, 0),
    map(room.x + room.w, room.y, room.floor, 0),
    map(room.x + room.w, room.y + room.h, room.floor, 0),
    map(room.x, room.y + room.h, room.floor, 0),
  ];
  ctx.save();
  ctx.beginPath();
  corners.forEach((point, index) => {
    if (index === 0) ctx.moveTo(point.x, point.y);
    else ctx.lineTo(point.x, point.y);
  });
  ctx.closePath();
  ctx.clip();
  const line = (x0: number, y0: number, x1: number, y1: number) => {
    const a = map(x0, y0, room.floor, 0);
    const b = map(x1, y1, room.floor, 0);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  };
  const key = room.room.id;
  if (kind === "timber" || kind === "timberAlt") {
    ctx.lineWidth = 1;
    ctx.strokeStyle = kind === "timber" ? "rgba(238,210,170,0.11)" : "rgba(245,222,184,0.10)";
    const step = 0.32;
    const alongX = room.w >= room.h;
    if (alongX) {
      for (let y = room.y + step * 0.5; y < room.y + room.h - 0.02; y += step) {
        line(room.x, y, room.x + room.w, y);
      }
    } else {
      for (let x = room.x + step * 0.5; x < room.x + room.w - 0.02; x += step) {
        line(x, room.y, x, room.y + room.h);
      }
    }
    // Plank butt joints, deterministic per room.
    ctx.strokeStyle = "rgba(24,16,10,0.22)";
    for (let i = 0; i < 3; i += 1) {
      const frac = 0.2 + 0.28 * i + hash01(key, 10 + i) * 0.12;
      if (alongX) line(room.x + room.w * frac, room.y, room.x + room.w * frac, room.y + room.h);
      else line(room.x, room.y + room.h * frac, room.x + room.w, room.y + room.h * frac);
    }
  } else if (kind === "tile") {
    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgba(198,228,228,0.18)";
    const step = Math.max(0.42, 6 / Math.max(1, scale));
    for (let x = room.x + step; x < room.x + room.w - 0.02; x += step) {
      line(x, room.y, x, room.y + room.h);
    }
    for (let y = room.y + step; y < room.y + room.h - 0.02; y += step) {
      line(room.x, y, room.x + room.w, y);
    }
  } else if (kind === "slate") {
    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgba(196,212,230,0.10)";
    const step = 0.34;
    const alongX = room.w >= room.h;
    if (alongX) {
      for (let y = room.y + step * 0.6; y < room.y + room.h - 0.02; y += step) {
        line(room.x, y, room.x + room.w, y);
      }
    } else {
      for (let x = room.x + step * 0.6; x < room.x + room.w - 0.02; x += step) {
        line(x, room.y, x, room.y + room.h);
      }
    }
    ctx.fillStyle = "rgba(210,224,240,0.14)";
    const count = clamp(Math.round(room.w * room.h * 3), 4, 24);
    for (let i = 0; i < count; i += 1) {
      const x = room.x + 0.05 + hash01(key, 40 + i * 3) * Math.max(0.01, room.w - 0.1);
      const y = room.y + 0.05 + hash01(key, 41 + i * 3) * Math.max(0.01, room.h - 0.1);
      const point = map(x, y, room.floor, 0);
      ctx.beginPath();
      ctx.arc(point.x, point.y, 0.9 + hash01(key, 42 + i * 3) * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
    if (
      inferRoomZone(room.room) === "transit" &&
      TRANSIT_PLATFORM_PATTERN.test(room.room.name.toLowerCase())
    ) {
      // Subtle platform-edge line: one muted brass chord along the long axis.
      ctx.strokeStyle = "rgba(200,167,106,0.26)";
      ctx.lineWidth = 1;
      const offset = 0.26;
      if (room.w >= room.h) {
        line(room.x, room.y + room.h * offset, room.x + room.w, room.y + room.h * offset);
      } else {
        line(room.x + room.w * offset, room.y, room.x + room.w * offset, room.y + room.h);
      }
    }
  } else if (kind === "stone") {
    ctx.fillStyle = "rgba(218,224,230,0.15)";
    const count = clamp(Math.round(room.w * room.h * 5), 8, 64);
    for (let i = 0; i < count; i += 1) {
      const x = room.x + 0.04 + hash01(key, 70 + i * 3) * Math.max(0.01, room.w - 0.08);
      const y = room.y + 0.04 + hash01(key, 71 + i * 3) * Math.max(0.01, room.h - 0.08);
      const point = map(x, y, room.floor, 0);
      ctx.beginPath();
      ctx.arc(point.x, point.y, 0.8 + hash01(key, 72 + i * 3) * 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = "rgba(18,18,18,0.22)";
    ctx.lineWidth = 1;
    for (let i = 0; i < 2; i += 1) {
      const frac = 0.3 + 0.35 * i + hash01(key, 90 + i) * 0.1;
      if (room.w >= room.h) line(room.x + room.w * frac, room.y, room.x + room.w * frac, room.y + room.h);
      else line(room.x, room.y + room.h * frac, room.x + room.w, room.y + room.h * frac);
    }
  } else if (kind === "garden") {
    ctx.strokeStyle = "rgba(178,206,140,0.22)";
    ctx.lineWidth = 1;
    const count = clamp(Math.round(room.w * room.h * 4), 6, 48);
    for (let i = 0; i < count; i += 1) {
      const x = room.x + 0.1 + hash01(key, 110 + i * 3) * Math.max(0.01, room.w - 0.2);
      const y = room.y + 0.1 + hash01(key, 111 + i * 3) * Math.max(0.01, room.h - 0.2);
      const base = map(x, y, room.floor, 0);
      const left = map(x - 0.06, y - 0.05, room.floor, 0);
      const right = map(x + 0.06, y - 0.05, room.floor, 0);
      ctx.beginPath();
      ctx.moveTo(base.x, base.y);
      ctx.lineTo(left.x, left.y);
      ctx.moveTo(base.x, base.y);
      ctx.lineTo(right.x, right.y);
      ctx.stroke();
    }
  } else if (kind === "water") {
    // Muted ripple strokes across the pond/lake/basin footprint.
    ctx.strokeStyle = "rgba(156,198,202,0.16)";
    ctx.lineWidth = 1;
    const rows = clamp(Math.round(Math.min(room.w, room.h) * 3), 2, 8);
    const alongX = room.w >= room.h;
    for (let i = 0; i < rows; i += 1) {
      const frac = (i + 0.5) / rows + (hash01(key, 120 + i) - 0.5) * 0.06;
      for (let j = 0; j < 2; j += 1) {
        const startFrac = 0.12 + j * 0.4 + hash01(key, 130 + i * 3 + j) * 0.12;
        const span = 0.22 + hash01(key, 131 + i * 3 + j) * 0.14;
        const endFrac = Math.min(0.9, startFrac + span);
        if (alongX) {
          const y = room.y + room.h * clamp(frac, 0.08, 0.92);
          const a = map(room.x + room.w * startFrac, y, room.floor, 0);
          const mid = map(room.x + room.w * ((startFrac + endFrac) / 2), y + 0.035, room.floor, 0);
          const b = map(room.x + room.w * endFrac, y, room.floor, 0);
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.quadraticCurveTo(mid.x, mid.y, b.x, b.y);
          ctx.stroke();
        } else {
          const x = room.x + room.w * clamp(frac, 0.08, 0.92);
          const a = map(x, room.y + room.h * startFrac, room.floor, 0);
          const mid = map(x + 0.035, room.y + room.h * ((startFrac + endFrac) / 2), room.floor, 0);
          const b = map(x, room.y + room.h * endFrac, room.floor, 0);
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.quadraticCurveTo(mid.x, mid.y, b.x, b.y);
          ctx.stroke();
        }
      }
    }
  } else if (kind === "paver") {
    // Muted stone/paver grid with a few darker butt joints.
    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgba(224,216,196,0.12)";
    const step = 0.55;
    for (let y = room.y + step * 0.5; y < room.y + room.h - 0.02; y += step) {
      line(room.x, y, room.x + room.w, y);
    }
    for (let x = room.x + step * 0.5; x < room.x + room.w - 0.02; x += step) {
      line(x, room.y, x, room.y + room.h);
    }
    ctx.strokeStyle = "rgba(26,22,18,0.20)";
    for (let i = 0; i < 3; i += 1) {
      const y = room.y + room.h * (0.2 + i * 0.3 + hash01(key, 150 + i) * 0.08);
      const x = room.x + room.w * (0.25 + i * 0.22 + hash01(key, 160 + i) * 0.1);
      line(room.x + room.w * 0.1, y, Math.min(room.x + room.w * 0.9, x), y);
      line(x, room.y + room.h * 0.1, x, Math.min(room.y + room.h * 0.9, y));
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Hit-testing helpers
// ---------------------------------------------------------------------------

function findAnchorAncestor(
  entity: EntityDef,
  state: ChatRuntimeState,
  variant: VariantDef,
): string | null {
  let current: EntityDef | undefined = entity;
  const seen = new Set<string>();
  while (current?.parentId && !seen.has(current.id)) {
    seen.add(current.id);
    const anchor = variant.anchors.find((candidate) => candidate.id === current!.parentId);
    if (anchor) return anchor.id;
    const parent: EntityDef | undefined = state.entities[current.parentId];
    if (!parent) return null;
    current = parent;
  }
  return null;
}

interface EntityGroup {
  key: string;
  anchorId: string | null;
  roomId: string;
  floor: number;
  wx: number;
  wy: number;
  entities: EntityDef[];
}

function buildGroups(
  variant: VariantDef,
  layout: IsoLayout,
  state: ChatRuntimeState,
): EntityGroup[] {
  const anchorPlacements = new Map(layout.anchors.map((anchor) => [anchor.anchor.id, anchor]));
  const roomPlacements = new Map(layout.rooms.map((room) => [room.room.id, room]));
  const groups = new Map<string, EntityGroup>();
  const mainEntities = Object.values(state.entities).filter(
    (entity) =>
      entity.tier === "main_ensemble" &&
      !entity.archived &&
      entity.slotId === variant.slotId &&
      Boolean(entity.roomId),
  );
  for (const entity of mainEntities) {
    const anchorId = findAnchorAncestor(entity, state, variant);
    const roomId = entity.roomId!;
    const key = anchorId ? `anchor:${anchorId}` : `room:${roomId}`;
    let group = groups.get(key);
    if (!group) {
      let wx = 0;
      let wy = 0;
      let floor = 0;
      if (anchorId) {
        const anchor = anchorPlacements.get(anchorId);
        if (!anchor) continue;
        wx = anchor.x;
        wy = anchor.y;
        floor = anchor.floor;
      } else {
        const room = roomPlacements.get(roomId);
        if (!room) continue;
        wx = room.x + room.w / 2;
        wy = room.y + room.h / 2;
        floor = room.floor;
      }
      group = { key, anchorId, roomId, floor, wx, wy, entities: [] };
      groups.set(key, group);
    }
    group.entities.push(entity);
  }
  for (const group of groups.values()) {
    const depths = new Map<string, number>();
    for (const entity of group.entities) {
      depths.set(entity.id, entityDepth(state, { [variant.slotId]: variant }, entity.id));
    }
    group.entities.sort((a, b) => {
      const depthDifference = (depths.get(a.id) ?? 1) - (depths.get(b.id) ?? 1);
      if (depthDifference) return depthDifference;
      const orderDifference = (a.elevationOrder ?? 0) - (b.elevationOrder ?? 0);
      if (orderDifference) return orderDifference;
      return a.id.localeCompare(b.id);
    });
  }
  return [...groups.values()].sort((a, b) => a.key.localeCompare(b.key));
}

export function hitAtPoint(
  hits: IsoHit[],
  point: ProjectedPoint,
  slack = 0,
): IsoHit | null {
  const order = {
    entity: 0,
    stackChip: 1,
    supportChip: 1,
    anchor: 2,
    door: 3,
    stair: 3,
    room: 4,
  } as const;
  const sorted = [...hits].sort((a, b) => order[a.kind] - order[b.kind]);
  for (const hit of sorted) {
    if (hit.kind === "room") {
      if (pointInPolygon(point, hit.polygon)) return hit;
      continue;
    }
    if (Math.hypot(point.x - hit.x, point.y - hit.y) <= hit.radius + slack) return hit;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Iso geometry helpers
// ---------------------------------------------------------------------------

interface ScreenMapper {
  (x: number, y: number, floor: number, height: number): ProjectedPoint;
}

function makeMapper(options: IsoDrawOptions, fit: number, stacked: boolean): ScreenMapper {
  const angle = options.angle ?? "se";
  return (x, y, floor, height) =>
    screenPoint(projectPoint(x, y, floor, height, angle, stacked), options, fit);
}

function depthOf(x: number, y: number, angle: ViewAngle): number {
  const r = rotated(x, y, angle);
  return r.x + r.y;
}

export interface IsoPainterOrder {
  depth: number;
  z: number;
  layer: number;
  groupDepth: number;
  order: number;
}

/**
 * Painter order for the isometric queue.
 *
 * - layer keeps ground decals (and window reveals) below 3D volume;
 * - groupDepth orders composite objects (furniture instance, window, door)
 *   as a single unit so unrelated props cannot interleave their parts;
 * - z orders parts inside a group (legs before tops);
 * - depth then insertion order break remaining ties deterministically.
 *
 * Height is intentionally NOT added to primary depth: a vertical wall or
 * full-height window behind a bed must not sort in front of the bed.
 */
export function compareIsoPainterOrder(
  a: IsoPainterOrder,
  b: IsoPainterOrder,
): number {
  return (
    a.layer - b.layer ||
    a.groupDepth - b.groupDepth ||
    a.z - b.z ||
    a.depth - b.depth ||
    a.order - b.order
  );
}

function fillPolygon(
  ctx: CanvasRenderingContext2D,
  points: ProjectedPoint[],
  fill: string,
  stroke?: string,
  lineWidth = 1,
): void {
  ctx.beginPath();
  points.forEach((point, index) => {
    if (index === 0) ctx.moveTo(point.x, point.y);
    else ctx.lineTo(point.x, point.y);
  });
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function shadeColor(color: string, factor: number): string {
  const match = /^#([0-9a-f]{6})$/i.exec(color);
  if (!match) return color;
  const value = parseInt(match[1]!, 16);
  const r = Math.round(((value >> 16) & 0xff) * factor);
  const g = Math.round(((value >> 8) & 0xff) * factor);
  const b = Math.round((value & 0xff) * factor);
  return `rgb(${r},${g},${b})`;
}

/** Draw an axis-aligned box in iso: top + near faces. */
function drawIsoBox(
  ctx: CanvasRenderingContext2D,
  map: ScreenMapper,
  angle: ViewAngle,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  floor: number,
  z0: number,
  z1: number,
  color: string,
  rim = false,
  facesEnabled: { x?: boolean; y?: boolean } = {},
): void {
  const top = [
    map(x0, y0, floor, z1),
    map(x1, y0, floor, z1),
    map(x1, y1, floor, z1),
    map(x0, y1, floor, z1),
  ];
  const bottom = [
    map(x0, y0, floor, z0),
    map(x1, y0, floor, z0),
    map(x1, y1, floor, z0),
    map(x0, y1, floor, z0),
  ];
  // Near faces: in rotated space the viewer sits at +rx/+ry; map that back
  // to original-world axis signs so all four 90° views pick the right faces.
  const camera = viewCameraSigns(angle);
  const nearEast = camera.x > 0;
  const nearSouth = camera.y > 0;
  const side = shadeColor(color, 0.76);
  const faces: [ProjectedPoint, ProjectedPoint, ProjectedPoint, ProjectedPoint][] = [];
  const drawXFace = facesEnabled.x !== false;
  const drawYFace = facesEnabled.y !== false;
  if (drawXFace) {
    if (nearEast) faces.push([top[1]!, bottom[1]!, bottom[2]!, top[2]!]);
    else faces.push([top[0]!, bottom[0]!, bottom[3]!, top[3]!]);
  }
  if (drawYFace) {
    if (nearSouth) faces.push([top[3]!, bottom[3]!, bottom[2]!, top[2]!]);
    else faces.push([top[0]!, bottom[0]!, bottom[1]!, top[1]!]);
  }
  // Opaque side tones avoid alpha-compounding seams where slices meet.
  for (const face of faces) fillPolygon(ctx, face, side);
  fillPolygon(ctx, top, color, rim ? "rgba(236,220,190,0.5)" : undefined, 0.8);
}

function drawCylinder(
  ctx: CanvasRenderingContext2D,
  map: ScreenMapper,
  x: number,
  y: number,
  rx: number,
  ry: number,
  floor: number,
  z0: number,
  z1: number,
  color: string,
  rim = false,
): void {
  const top: ProjectedPoint[] = [];
  const bottom: ProjectedPoint[] = [];
  const sides = 10;
  for (let i = 0; i < sides; i += 1) {
    const a = (Math.PI * 2 * i) / sides;
    const px = x + Math.cos(a) * rx;
    const py = y + Math.sin(a) * ry;
    top.push(map(px, py, floor, z1));
    bottom.push(map(px, py, floor, z0));
  }
  // Side silhouette approximated by the convex hull of top/bottom: draw quads.
  for (let i = 0; i < sides; i += 1) {
    const j = (i + 1) % sides;
    fillPolygon(ctx, [top[i]!, bottom[i]!, bottom[j]!, top[j]!], color);
  }
  fillPolygon(ctx, top, color, rim ? "rgba(236,220,190,0.55)" : undefined, 0.8);
}

// ---------------------------------------------------------------------------
// Room floor + walls
// ---------------------------------------------------------------------------

function drawRoomFloorIso(
  ctx: CanvasRenderingContext2D,
  map: ScreenMapper,
  angle: ViewAngle,
  room: RoomPlacement,
  dimmed: boolean,
  lit: boolean,
  hovered: boolean,
  stacked: boolean,
  scale: number,
): void {
  const corners = [
    map(room.x, room.y, room.floor, 0),
    map(room.x + room.w, room.y, room.floor, 0),
    map(room.x + room.w, room.y + room.h, room.floor, 0),
    map(room.x, room.y + room.h, room.floor, 0),
  ];
  const kind = roomFloorKind(room.room);
  const base = FLOOR_COLORS[kind]!;
  ctx.save();
  if (dimmed) ctx.globalAlpha *= 0.34;
  if (stacked) {
    // Dark structural floor slab so F1/F2 read as separate storeys.
    drawIsoBox(
      ctx,
      map,
      angle,
      room.x,
      room.y,
      room.x + room.w,
      room.y + room.h,
      room.floor,
      -0.16,
      0,
      "rgba(26,22,19,0.88)",
      true,
    );
  }
  const zone = inferRoomZone(room.room);
  if (zone === "void") {
    fillPolygon(ctx, corners, VOID_FILL, hovered ? "rgba(218,190,136,0.85)" : "rgba(184,145,79,0.35)", hovered ? 1.6 : 1);
    const inset = 0.2;
    const inner = [
      map(room.x + inset, room.y + inset, room.floor, 0),
      map(room.x + room.w - inset, room.y + inset, room.floor, 0),
      map(room.x + room.w - inset, room.y + room.h - inset, room.floor, 0),
      map(room.x + inset, room.y + room.h - inset, room.floor, 0),
    ];
    fillPolygon(ctx, inner, VOID_DEEP);
    ctx.save();
    ctx.strokeStyle = VOID_RIM;
    ctx.lineWidth = 1;
    ctx.setLineDash(VOID_DASH);
    ctx.beginPath();
    corners.forEach((point, index) => {
      if (index === 0) ctx.moveTo(point.x, point.y);
      else ctx.lineTo(point.x, point.y);
    });
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
    ctx.restore();
    return;
  }
  fillPolygon(ctx, corners, base, hovered ? "rgba(218,190,136,0.85)" : "rgba(90,76,60,0.65)", hovered ? 1.6 : 1);
  ctx.restore();
  drawFloorMaterial(ctx, map, room, kind, scale);
  ctx.save();
  if (dimmed) ctx.globalAlpha *= 0.34;
  // Recessed floor shadow near the far walls.
  const inset = 0.28;
  const shade = [
    map(room.x + inset, room.y + inset, room.floor, 0),
    map(room.x + room.w - inset, room.y + inset, room.floor, 0),
    map(room.x + room.w - inset, room.y + room.h - inset, room.floor, 0),
    map(room.x + inset, room.y + room.h - inset, room.floor, 0),
  ];
  ctx.globalAlpha *= 0.22;
  fillPolygon(ctx, shade, "rgba(0,0,0,0.6)");
  ctx.restore();
  if (lit) {
    ctx.save();
    ctx.globalAlpha *= 0.12;
    fillPolygon(ctx, corners, "#e0a35e");
    ctx.restore();
  }
}

function wallHeightFor(outward: -1 | 1, axis: "x" | "y", angle: ViewAngle): number {
  const camera = viewCameraSigns(angle);
  const near = axis === "x" ? outward * camera.x > 0 : outward * camera.y > 0;
  return near ? LOW_CURB_HEIGHT : FULL_WALL_HEIGHT;
}

interface WallPiece {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  z0: number;
  z1: number;
  color: string;
  depth: number;
}

function splitSpanByOpenings(
  start: number,
  end: number,
  openings: Array<{ center: number; width: number }>,
): Array<[number, number]> {
  let spans: Array<[number, number]> = [[start, end]];
  for (const opening of openings) {
    const oStart = opening.center - opening.width / 2;
    const oEnd = opening.center + opening.width / 2;
    const next: Array<[number, number]> = [];
    for (const [a, b] of spans) {
      if (oEnd <= a || oStart >= b) {
        next.push([a, b]);
        continue;
      }
      if (oStart > a) next.push([a, oStart]);
      if (oEnd < b) next.push([oEnd, b]);
    }
    spans = next;
  }
  return spans.filter(([a, b]) => b - a > 0.05);
}

function isDoorOpen(door: DoorDef): boolean {
  return door.state === "archway" || (door.state ?? "open") === "open";
}

function doorAppearance(door: DoorDef): { color: string; locked: boolean; archway: boolean; open: boolean } {
  const state = door.locked ? "locked" : door.state ?? "open";
  return {
    color: state === "locked" ? DANGER : state === "archway" ? "rgba(0,0,0,0)" : state === "open" ? "#b08a55" : "#8b6f4e",
    locked: state === "locked",
    archway: state === "archway",
    open: state === "open",
  };
}

function drawWindowIso(
  ctx: CanvasRenderingContext2D,
  map: ScreenMapper,
  angle: ViewAngle,
  window: WindowDef,
  segment: { axis: "x" | "y"; at: number; start: number; end: number; floor: number },
  wallHeight: number,
  dark: boolean,
  push?: (
    depth: number,
    z: number,
    draw: () => void,
    layer?: number,
    groupDepth?: number,
  ) => void,
  alpha = 1,
): void {
  const span = segment.end - segment.start;
  const width = Math.max(0.3, span * clamp(window.width ?? 0.5, 0.15, 0.9));
  const center = segment.start + span * clamp(window.offset ?? 0.5, 0.05, 0.95);
  const thickness = 0.06;
  // Sort the window group from its far edge, not its centre. A wide window
  // on a far wall otherwise has a near-end slice that outranks a bed inside
  // the room and paints glass over the furniture.
  const groupDepth =
    depthOf(
      segment.axis === "x" ? segment.at : center,
      segment.axis === "x" ? center : segment.at,
      angle,
    ) -
    width / 2 -
    thickness;
  const half = width / 2;
  const a = center - half;
  const b = center + half;
  const z0 = Math.min(wallHeight - 0.08, 0.26);
  const z1 = Math.min(wallHeight + 0.12, wallHeight + 0.1);
  const glass = dark ? "#3d4a52" : window.frosted ? "#93a59f" : "#8fc0c2";
  const frame = "#8b7458";
  let x0: number;
  let y0: number;
  let x1: number;
  let y1: number;
  if (segment.axis === "x") {
    x0 = segment.at - thickness;
    x1 = segment.at + thickness;
    y0 = a;
    y1 = b;
  } else {
    x0 = a;
    x1 = b;
    y0 = segment.at - thickness;
    y1 = segment.at + thickness;
  }
  const box = (
    ax: number,
    ay: number,
    bx: number,
    by: number,
    bz0: number,
    bz1: number,
    color: string,
    rim = false,
    layer = 0,
  ): void => {
    const drawBox = (
      sx0: number,
      sy0: number,
      sx1: number,
      sy1: number,
    ): void => {
      const run = () => {
        ctx.save();
        ctx.globalAlpha *= alpha;
        drawIsoBox(ctx, map, angle, sx0, sy0, sx1, sy1, segment.floor, bz0, bz1, color, rim);
        ctx.restore();
      };
      const depth = depthOf((sx0 + sx1) / 2, (sy0 + sy1) / 2, angle);
      if (push) push(depth, bz1, run, layer, groupDepth);
      else run();
    };
    if (!push) {
      drawBox(ax, ay, bx, by);
      return;
    }
    // Split panes/frames along the wall so a wide window never sorts as one slab.
    const dx = bx - ax;
    const dy = by - ay;
    if (dx >= dy) {
      const chunks = Math.max(1, Math.ceil(dx / 0.7));
      for (let i = 0; i < chunks; i += 1) {
        drawBox(ax + (dx * i) / chunks, ay, ax + (dx * (i + 1)) / chunks, by);
      }
    } else {
      const chunks = Math.max(1, Math.ceil(dy / 0.7));
      for (let i = 0; i < chunks; i += 1) {
        drawBox(ax, ay + (dy * i) / chunks, bx, ay + (dy * (i + 1)) / chunks);
      }
    }
  };
  // Wall spandrel below the sill: the wall span is split around the whole
  // window opening, so without this box the cut leaves a see-through hole
  // from the floor to the glazing. Use the same wall body colour as the
  // surrounding chunks so the window reads as set into the wall.
  box(x0, y0, x1, y1, 0, z0, wallHeight > 0.3 ? "#7f6448" : "#4a3b2e");
  // Recessed dark reveal: draw behind the glass/frame and wall chunks. The
  // reveal is slightly taller than the pane, so sorting it by z alone would
  // paint the dark recess over the glass (a classic window z-fight).
  box(x0, y0, x1, y1, z0 - 0.05, z1 + 0.03, "rgba(0,0,0,0.45)", false, -0.5);
  // Glass pane
  box(x0, y0, x1, y1, z0, z1, glass, true);
  // Mullion / frame strips
  if (segment.axis === "x") {
    box(x0, center - 0.03, x1, center + 0.03, z0, z1, frame);
    box(x0, a, x1, a + 0.05, z0, z1, frame);
    box(x0, b - 0.05, x1, b, z0, z1, frame);
  } else {
    box(center - 0.03, y0, center + 0.03, y1, z0, z1, frame);
    box(a, y0, a + 0.05, y1, z0, z1, frame);
    box(b - 0.05, y0, b, y1, z0, z1, frame);
  }
  if (window.curtain && !dark) {
    box(x0 - 0.01, y0, x0 + 0.02, y0 + width * 0.18, z0, z1 + 0.05, "#8d6247");
    box(x0 - 0.01, y1 - width * 0.18, x0 + 0.02, y1, z0, z1 + 0.05, "#8d6247");
  }
}

// ---------------------------------------------------------------------------
// Furniture
// ---------------------------------------------------------------------------

/** Draw exactly one furniture sub-volume (used by the per-part depth queue). */
function drawFurniturePartIso(
  ctx: CanvasRenderingContext2D,
  map: ScreenMapper,
  instance: FurnitureInstance,
  part: FurniturePart,
  angle: ViewAngle,
  alpha: number,
): void {
  const heightCap = instance.underStair ? 0.62 : 1;
  const { spec, x, y, w, d, floor } = instance;
  void spec;
  const px = x - w / 2 + part.x * w;
  const py = y - d / 2 + part.y * d;
  const pw = Math.max(0.02, part.w * w);
  const pd = Math.max(0.02, part.d * d);
  const z0 = Math.min(part.z * FURNITURE_HEIGHT_SCALE, heightCap);
  const z1 = Math.min((part.z + part.h) * FURNITURE_HEIGHT_SCALE, heightCap);
  if (z1 <= z0) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  const color = COLOR_MAP[part.color] ?? "#777";
  if (part.shape === "cylinder" || part.shape === "ellipse") {
    drawCylinder(ctx, map, px + pw / 2, py + pd / 2, pw / 2, pd / 2, floor, z0, z1, color, part.rim);
  } else {
    drawIsoBox(ctx, map, angle, px, py, px + pw, py + pd, floor, z0, z1, color, part.rim);
  }
  ctx.restore();
}

function drawFurnitureIso(
  ctx: CanvasRenderingContext2D,
  map: ScreenMapper,
  instance: FurnitureInstance,
  angle: ViewAngle,
  alpha: number,
  hovered: boolean,
  selected: boolean,
  anchorId: string,
  underStair: boolean,
): void {
  const { spec, x, y, w, d, floor } = instance;
  ctx.save();
  ctx.globalAlpha *= alpha;
  const heightCap = underStair ? 0.62 : 1;
  for (const part of spec.parts) {
    if (underStair && part.z * FURNITURE_HEIGHT_SCALE > heightCap) continue;
    const px = x - w / 2 + part.x * w;
    const py = y - d / 2 + part.y * d;
    const pw = Math.max(0.02, part.w * w);
    const pd = Math.max(0.02, part.d * d);
    const z0 = Math.min(part.z * FURNITURE_HEIGHT_SCALE, heightCap);
    const z1 = Math.min((part.z + part.h) * FURNITURE_HEIGHT_SCALE, heightCap);
    const color = COLOR_MAP[part.color] ?? "#777";
    if (part.shape === "cylinder" || part.shape === "ellipse") {
      drawCylinder(ctx, map, px + pw / 2, py + pd / 2, pw / 2, pd / 2, floor, z0, z1, color, part.rim);
    } else {
      drawIsoBox(ctx, map, angle, px, py, px + pw, py + pd, floor, z0, z1, color, part.rim);
    }
  }
  if (hovered || selected) {
    const cx = map(x, y, floor, 0.04);
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.ellipse(cx.x, cx.y, 18, 10, 0, 0, Math.PI * 2);
    ctx.strokeStyle = selected ? SAND : "rgba(218,190,136,0.75)";
    ctx.lineWidth = selected ? 1.8 : 1.2;
    ctx.stroke();
  }
  ctx.restore();
  void anchorId;
}

function drawFurniturePlan(
  ctx: CanvasRenderingContext2D,
  map: (x: number, y: number, floor: number, height: number) => ProjectedPoint,
  instance: FurnitureInstance,
  alpha: number,
  hovered: boolean,
  selected: boolean,
): void {
  const { spec, x, y, w, d } = instance;
  ctx.save();
  ctx.globalAlpha *= alpha;
  const ordered = [...spec.parts].sort((a, b) => a.z - b.z);
  for (const part of ordered) {
    const px = map(x - w / 2 + part.x * w, y - d / 2 + part.y * d, instance.floor, 0);
    const qx = map(x - w / 2 + (part.x + part.w) * w, y - d / 2 + (part.y + part.d) * d, instance.floor, 0);
    const rx = qx.x - px.x;
    const ry = qx.y - px.y;
    const color = COLOR_MAP[part.color] ?? "#777";
    ctx.fillStyle = color;
    ctx.strokeStyle = part.rim ? "rgba(236,220,190,0.5)" : "rgba(15,13,11,0.4)";
    ctx.lineWidth = part.rim ? 0.8 : 0.6;
    if (part.shape === "cylinder" || part.shape === "ellipse") {
      ctx.beginPath();
      ctx.ellipse(px.x + rx / 2, px.y + ry / 2, Math.abs(rx) / 2, Math.abs(ry) / 2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillRect(Math.min(px.x, qx.x), Math.min(px.y, qx.y), Math.abs(rx), Math.abs(ry));
      ctx.strokeRect(Math.min(px.x, qx.x), Math.min(px.y, qx.y), Math.abs(rx), Math.abs(ry));
    }
  }
  if (hovered || selected) {
    const c = map(x - w / 2, y - d / 2, instance.floor, 0);
    const e = map(x + w / 2, y + d / 2, instance.floor, 0);
    ctx.strokeStyle = selected ? SAND : "rgba(218,190,136,0.75)";
    ctx.lineWidth = selected ? 1.8 : 1.2;
    ctx.strokeRect(Math.min(c.x, e.x), Math.min(c.y, e.y), Math.abs(e.x - c.x), Math.abs(e.y - c.y));
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Stairs, ladders and vertical sprites
// ---------------------------------------------------------------------------

function projectedBounds(
  map: ScreenMapper,
  x: number,
  y: number,
  w: number,
  d: number,
  floor: number,
): { x: number; y: number; w: number; h: number } {
  const points = [
    map(x, y, floor, 0),
    map(x + w, y, floor, 0),
    map(x + w, y + d, floor, 0),
    map(x, y + d, floor, 0),
  ];
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  return {
    x: minX,
    y: minY,
    w: Math.max(1, Math.max(...xs) - minX),
    h: Math.max(1, Math.max(...ys) - minY),
  };
}

function projectedUnit(map: ScreenMapper, x: number, y: number, floor: number): number {
  const p = map(x, y, floor, 0);
  const px = map(x + 1, y, floor, 0);
  const py = map(x, y + 1, floor, 0);
  return Math.max(
    4,
    (Math.hypot(px.x - p.x, px.y - p.y) + Math.hypot(py.x - p.x, py.y - p.y)) / 2,
  );
}

function stairSpriteFrame(
  stair: StairDef,
  floor: number,
  from: RoomPlacement,
  to: RoomPlacement,
  wedge: IsoLayout["wedges"][number] | undefined,
  map: ScreenMapper,
): { x: number; y: number; width: number; height: number; up: boolean; spriteId: string } {
  const arriving = floor !== from.floor;
  const goingUp = to.floor > from.floor;
  // On the flight floor the sprite reads from the lower room's perspective;
  // on the arrival floor it reads from the destination floor's perspective.
  const up = arriving ? !goingUp : goingUp;
  const spriteId = spriteIdForStair(stair.kind, "iso", up);
  const definition = getSpriteDefinition(spriteId);
  const aspect = definition ? definition.height / definition.width : 1;
  const usesWedge = (stair.kind === "stairs" || stair.kind === "ladder") && wedge;
  let ax: number;
  let ay: number;
  let width: number;
  if (usesWedge && wedge) {
    ax = wedge.x + wedge.w / 2;
    ay = wedge.y + wedge.d / 2;
    const bounds = projectedBounds(map, wedge.x, wedge.y, wedge.w, wedge.d, floor);
    // Size strictly from the projected footprint. Do not clamp to screen
    // pixels here: a clamp would keep sprites fixed-size while rooms zoom,
    // making them shrink under the walls when zooming in and balloon when
    // zooming out.
    width =
      stair.kind === "ladder"
        ? Math.min(bounds.w * 0.9, bounds.h * 1.0)
        : Math.max(bounds.w * 1.25, bounds.h * 1.35);
  } else {
    ax = from.x + from.w / 2;
    ay = from.y + from.h / 2;
    const unit = projectedUnit(map, ax, ay, floor);
    width = unit * 1.55;
  }
  const height = width * aspect;
  const point = map(ax, ay, floor, 0);
  return { x: point.x, y: point.y, width, height, up, spriteId };
}

function drawStairsIso(
  ctx: CanvasRenderingContext2D,
  map: ScreenMapper,
  angle: ViewAngle,
  variant: VariantDef,
  layout: IsoLayout,
  floor: number,
  alpha: number,
  selected: boolean,
  push?: (depth: number, z: number, draw: () => void) => void,
): { x: number; y: number }[] {
  const hits: { x: number; y: number }[] = [];
  const rooms = new Map(layout.rooms.map((room) => [room.room.id, room]));
  ctx.save();
  ctx.globalAlpha *= alpha;
  for (const stair of variant.stairs) {
    const from = rooms.get(stair.fromRoomId);
    const to = rooms.get(stair.toRoomId);
    if (!from || !to) continue;
    if (from.floor !== floor && to.floor !== floor) continue;
    const wedge = layout.wedges.find((candidate) => candidate.stairId === stair.id);
    const frame = stairSpriteFrame(stair, floor, from, to, wedge, map);
    const flipX = viewCameraSigns(angle).x < 0;
    const paint = (): void => {
      drawSprite(ctx, frame.spriteId, frame.x, frame.y, {
        width: frame.width,
        height: frame.height,
        flipX,
      });
    };
    const anchorX =
      (stair.kind === "stairs" || stair.kind === "ladder") && wedge
        ? wedge.x + wedge.w / 2
        : from.x + from.w / 2;
    const anchorY =
      (stair.kind === "stairs" || stair.kind === "ladder") && wedge
        ? wedge.y + wedge.d / 2
        : from.y + from.h / 2;
    if (push) {
      push(depthOf(anchorX, anchorY, angle), 0.85, () => {
        ctx.save();
        ctx.globalAlpha *= alpha;
        paint();
        ctx.restore();
      });
    } else {
      paint();
    }
    hits.push({ x: frame.x, y: frame.y });
    if (selected) {
      const drawRing = (): void => {
        ctx.save();
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.arc(frame.x, frame.y - frame.height * 0.35, Math.max(frame.width, frame.height) * 0.42, 0, Math.PI * 2);
        ctx.strokeStyle = SAND;
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.restore();
      };
      if (push) {
        push(depthOf(anchorX, anchorY, angle) + 2, 9, drawRing);
      } else {
        drawRing();
      }
    }
  }
  ctx.restore();
  return hits;
}

function drawStairsPlan(
  ctx: CanvasRenderingContext2D,
  map: (x: number, y: number, floor: number, height: number) => ProjectedPoint,
  variant: VariantDef,
  layout: IsoLayout,
  floor: number,
  alpha: number,
  selected: boolean,
  labels: LabelsMode = "auto",
  registry?: PlanLabelRegistry,
): { x: number; y: number; up: boolean }[] {
  const hits: { x: number; y: number; up: boolean }[] = [];
  const rooms = new Map(layout.rooms.map((room) => [room.room.id, room]));
  const mapper = map as unknown as ScreenMapper;
  ctx.save();
  ctx.globalAlpha *= alpha;
  for (const stair of variant.stairs) {
    const from = rooms.get(stair.fromRoomId);
    const to = rooms.get(stair.toRoomId);
    if (!from || !to) continue;
    if (from.floor !== floor && to.floor !== floor) continue;
    const wedge = layout.wedges.find((candidate) => candidate.stairId === stair.id);
    const arriving = floor !== from.floor;
    const goingUp = to.floor > from.floor;
    const up = arriving ? !goingUp : goingUp;
    const spriteId = spriteIdForStair(stair.kind, "plan", up);
    const definition = getSpriteDefinition(spriteId);
    const aspect = definition ? definition.height / definition.width : 1;
    const usesWedge = (stair.kind === "stairs" || stair.kind === "ladder") && wedge;
    let ax = from.x + from.w / 2;
    let ay = from.y + from.h / 2;
    let width: number;
    let height: number;
    let rotation = 0;
    if (usesWedge && wedge) {
      ax = wedge.x + wedge.w / 2;
      ay = wedge.y + wedge.d / 2;
      const bounds = projectedBounds(mapper, wedge.x, wedge.y, wedge.w, wedge.d, floor);
      if (bounds.w > bounds.h * 1.25) {
        // Rotate the top-down tile so its treads follow a wide footprint.
        width = bounds.h * 0.94;
        height = bounds.w * 0.94;
        rotation = -Math.PI / 2;
      } else {
        width = bounds.w * 0.94;
        height = bounds.h * 0.94;
      }
    } else {
      const unit = projectedUnit(mapper, ax, ay, floor);
      width = unit * 1.25;
      height = width * aspect;
    }
    if (!definition) continue;
    const point = map(ax, ay, floor, 0);
    const paint = (): void => {
      drawSprite(ctx, spriteId, point.x, point.y, {
        width,
        height,
        rotation,
      });
    };
    paint();
    hits.push({ x: point.x, y: point.y, up });
    if (selected) {
      ctx.save();
      ctx.strokeStyle = SAND;
      ctx.lineWidth = 1.6;
      const halfW = Math.max(width, height) / 2 + 4;
      ctx.strokeRect(point.x - halfW, point.y - halfW, halfW * 2, halfW * 2);
      ctx.restore();
    }
    if (labels !== "off" && usesWedge && wedge) {
      const labelsUnder = variant.anchors
        .filter(
          (anchor) =>
            anchor.roomId === from.room.id &&
            (anchor.placement === "under_stair" || /under.?stair/i.test(anchor.label)),
        )
        .map((anchor) => anchor.label.trim())
        .filter(Boolean)
        .slice(0, 3);
      if (labelsUnder.length > 0) {
        const lx = point.x + width * 0.3;
        labelsUnder.forEach((text, index) => {
          const ly = point.y + height * 0.2 + index * 12;
          ctx.save();
          ctx.font = labelFont(9, 600);
          const tw = ctx.measureText(text).width;
          ctx.restore();
          const box = { left: lx - tw / 2 - 2, top: ly - 7, right: lx + tw / 2 + 2, bottom: ly + 7 };
          if (!planLabelReserve(registry, box, "stair")) return;
          drawText(ctx, text.slice(0, 18), lx, ly, "#eadfcc", labelFont(9, 600), "center", "rgba(13,11,9,0.9)");
        });
      }
    }
  }
  ctx.restore();
  return hits;
}

// ---------------------------------------------------------------------------
// Doors (2D and iso)
// ---------------------------------------------------------------------------

function doorOpeningFor(
  layout: IsoLayout,
  door: DoorDef,
): { wall: SharedWall; center: { x: number; y: number }; width: number } | null {
  const found = layout.doors.find((candidate) => candidate.door.id === door.id);
  if (!found) return null;
  return { wall: found.wall, center: found.center, width: found.width };
}

function drawDoorIso(
  ctx: CanvasRenderingContext2D,
  map: ScreenMapper,
  angle: ViewAngle,
  door: DoorDef,
  opening: { wall: SharedWall; center: { x: number; y: number }; width: number },
  floor: number,
  selected: boolean,
  hovered: boolean,
  dimmed: boolean,
  push?: (
    depth: number,
    z: number,
    draw: () => void,
    layer?: number,
    groupDepth?: number,
  ) => void,
): ProjectedPoint {
  const appearance = doorAppearance(door);
  const { wall, center, width } = opening;
  const half = width / 2;
  const thickness = 0.09;
  const doorGroupDepth =
    depthOf(center.x, center.y, angle) - width / 2 - thickness;
  const wallH = appearance.locked ? 0.5 : 0.44;
  const alpha = dimmed ? 0.34 : 1;
  let x0: number;
  let x1: number;
  let y0: number;
  let y1: number;
  if (wall.axis === "x") {
    x0 = wall.at - thickness;
    x1 = wall.at + thickness;
    y0 = center.y - half;
    y1 = center.y + half;
  } else {
    x0 = center.x - half;
    x1 = center.x + half;
    y0 = wall.at - thickness;
    y1 = wall.at + thickness;
  }
  const box = (
    ax: number,
    ay: number,
    bx: number,
    by: number,
    z0: number,
    z1: number,
    color: string,
    rim = false,
  ): void => {
    const run = () => {
      ctx.save();
      ctx.globalAlpha *= alpha;
      drawIsoBox(ctx, map, angle, ax, ay, bx, by, floor, z0, z1, color, rim);
      ctx.restore();
    };
    const depth = depthOf((ax + bx) / 2, (ay + by) / 2, angle);
    if (push) push(depth, z1, run, 0, doorGroupDepth);
    else run();
  };
  // Recessed dark opening and timber jamb stubs.
  box(x0, y0, x1, y1, 0, 0.06, "rgba(15,13,11,0.85)");
  const jambColor = "#8b6a46";
  if (wall.axis === "x") {
    box(x0 - 0.02, y0 - 0.07, x1 + 0.02, y0, 0, wallH, jambColor, true);
    box(x0 - 0.02, y1, x1 + 0.02, y1 + 0.07, 0, wallH, jambColor, true);
  } else {
    box(x0 - 0.07, y0 - 0.02, x0, y1 + 0.02, 0, wallH, jambColor, true);
    box(x1, y0 - 0.02, x1 + 0.07, y1 + 0.02, 0, wallH, jambColor, true);
  }
  // Lintel.
  box(x0 - 0.02, y0 - 0.02, x1 + 0.02, y1 + 0.02, wallH, wallH + 0.08, "#6f563a", true);

  const hingeSign = door.hinge === "b" ? -1 : 1;
  if (!appearance.archway) {
    if (appearance.locked) {
      // Barred amber/red leaf seated in the opening.
      if (wall.axis === "x") {
        box(x0, y0 + half * 0.25, x1, y1 - half * 0.25, 0.04, wallH, "#b0564a", true);
        box(x0 - 0.03, center.y - 0.025, x1 + 0.03, center.y + 0.025, 0.04, wallH, "#d9b072");
      } else {
        box(x0 + half * 0.25, y0, x1 - half * 0.25, y1, 0.04, wallH, "#b0564a", true);
        box(center.x - 0.025, y0 - 0.03, center.x + 0.025, y1 + 0.03, 0.04, wallH, "#d9b072");
      }
    } else if (appearance.open) {
      // Hinged panel swung 90° into the a-room.
      const leafDepth = width;
      if (wall.axis === "x") {
        const hx = x0;
        const hy = center.y + hingeSign * half;
        box(
          Math.min(hx, hx + wall.into * leafDepth),
          hy - 0.03,
          Math.max(hx, hx + wall.into * leafDepth),
          hy + 0.03,
          0.04,
          wallH,
          "#a98452",
          true,
        );
      } else {
        const hx = center.x + hingeSign * half;
        const hy = y0;
        box(
          hx - 0.03,
          Math.min(hy, hy + wall.into * leafDepth),
          hx + 0.03,
          Math.max(hy, hy + wall.into * leafDepth),
          0.04,
          wallH,
          "#a98452",
          true,
        );
      }
    } else {
      // Closed leaf across the opening.
      if (wall.axis === "x") {
        box(x0, y0 + 0.03, x1, y1 - 0.03, 0.04, wallH, "#8b6f4e", true);
      } else {
        box(x0 + 0.03, y0, x1 - 0.03, y1, 0.04, wallH, "#8b6f4e", true);
      }
    }
  } else {
    // Archway: curved lintel suggestion.
    box(x0, y0, x1, y1, wallH, wallH + 0.05, "#8b6a46", true);
  }
  if (!appearance.archway && !appearance.locked) {
    // Plan-style swing arc projected onto the floor, plus a hinge dot, so the
    // door's opening direction survives the cutaway view too.
    const hinge =
      wall.axis === "x"
        ? { x: wall.at, y: center.y + hingeSign * half }
        : { x: center.x + hingeSign * half, y: wall.at };
    const closedDir =
      wall.axis === "x" ? { x: 0, y: -hingeSign } : { x: -hingeSign, y: 0 };
    const openDir =
      wall.axis === "x" ? { x: wall.into, y: 0 } : { x: 0, y: wall.into };
    const a0 = Math.atan2(closedDir.y, closedDir.x);
    const a1 = Math.atan2(openDir.y, openDir.x);
    let delta = a1 - a0;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    const run = () => {
      ctx.save();
      ctx.globalAlpha *= alpha;
      ctx.strokeStyle = "rgba(226,196,140,0.5)";
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 2]);
      ctx.beginPath();
      const steps = 12;
      for (let i = 0; i <= steps; i += 1) {
        const a = a0 + (delta * i) / steps;
        const p = map(
          hinge.x + Math.cos(a) * width,
          hinge.y + Math.sin(a) * width,
          floor,
          0.02,
        );
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      const hp = map(hinge.x, hinge.y, floor, 0.03);
      ctx.beginPath();
      ctx.arc(hp.x, hp.y, 2.4, 0, Math.PI * 2);
      ctx.fillStyle = "#e6c48d";
      ctx.fill();
      ctx.restore();
    };
    // Floor markings belong below furniture and wall volumes even though
    // they sit in the middle of the room's depth range.
    if (push) push(doorGroupDepth, 0.03, run, -1, doorGroupDepth);
    else run();
  }
  // Brass padlock glyph for locked doors, and a click target at leaf height.
  const anchorPoint = map(center.x, center.y, floor, wallH * 0.5);
  const ui = () => {
    ctx.save();
    if (appearance.locked) {
      drawFlagGlyph(ctx, anchorPoint.x, anchorPoint.y - 10, "locked", 8);
    }
    if (selected || hovered) {
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(anchorPoint.x, anchorPoint.y, selected ? 8 : 6, 0, Math.PI * 2);
      ctx.strokeStyle = selected ? SAND : "rgba(218,190,136,0.7)";
      ctx.lineWidth = selected ? 1.5 : 1;
      ctx.stroke();
    }
    ctx.restore();
  };
  if (push) push(depthOf(center.x, center.y, angle) + width, 9, ui);
  else ui();
  return anchorPoint;
}

function drawDoorPlan(
  ctx: CanvasRenderingContext2D,
  options: IsoDrawOptions,
  map: (x: number, y: number, floor: number, height: number) => ProjectedPoint,
  door: DoorDef,
  opening: { wall: SharedWall; center: { x: number; y: number }; width: number },
  floor: number,
  selected: boolean,
  hovered: boolean,
  dimmed: boolean,
): ProjectedPoint {
  const appearance = doorAppearance(door);
  const { wall, center, width } = opening;
  const half = width / 2;
  const scale = planFitScale(options.layout, options.width, options.height) * options.camera.zoom;
  ctx.save();
  if (dimmed) ctx.globalAlpha *= 0.34;
  // Threshold.
  if (wall.axis === "x") {
    const a = map(wall.at - 0.06, center.y - half, floor, 0);
    const b = map(wall.at + 0.06, center.y + half, floor, 0);
    ctx.fillStyle = "rgba(90,70,50,0.6)";
    ctx.fillRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
  } else {
    const a = map(center.x - half, wall.at - 0.06, floor, 0);
    const b = map(center.x + half, wall.at + 0.06, floor, 0);
    ctx.fillStyle = "rgba(90,70,50,0.6)";
    ctx.fillRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
  }
  const c = map(center.x, center.y, floor, 0);
  const leafLen = width * scale;
  const hingeSign = door.hinge === "b" ? -1 : 1;
  ctx.lineCap = "butt";
  if (appearance.archway) {
    // Clean open jambs.
    ctx.strokeStyle = "#9a7b55";
    ctx.lineWidth = 2.4;
    if (wall.axis === "x") {
      ctx.beginPath();
      ctx.moveTo(c.x, c.y - half * scale);
      ctx.lineTo(c.x, c.y + half * scale);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(c.x - half * scale, c.y);
      ctx.lineTo(c.x + half * scale, c.y);
      ctx.stroke();
    }
  } else if (appearance.locked) {
    // Solid barred leaf.
    ctx.fillStyle = "#a34e44";
    ctx.strokeStyle = "#d9b072";
    ctx.lineWidth = 1.4;
    const barW = wall.axis === "x" ? 3 : half * 2 * scale;
    const barH = wall.axis === "x" ? half * 2 * scale : 3;
    ctx.fillRect(c.x - barW / 2, c.y - barH / 2, barW, barH);
    ctx.strokeRect(c.x - barW / 2, c.y - barH / 2, barW, barH);
  } else if (appearance.open) {
    // Hinged leaf at 90° plus a 90° swing arc, opening into the a-room.
    const dir = wall.axis === "x" ? { x: wall.into, y: 0 } : { x: 0, y: wall.into };
    const hingeX = wall.axis === "x" ? c.x : c.x + hingeSign * half * scale;
    const hingeY = wall.axis === "x" ? c.y + hingeSign * half * scale : c.y;
    ctx.strokeStyle = "#b08a55";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(hingeX, hingeY);
    ctx.lineTo(hingeX + dir.x * leafLen, hingeY + dir.y * leafLen);
    ctx.stroke();
  } else {
    // Closed leaf across the opening.
    ctx.strokeStyle = "#8b6f4e";
    ctx.lineWidth = 2.6;
    if (wall.axis === "x") {
      ctx.beginPath();
      ctx.moveTo(c.x, c.y - half * scale);
      ctx.lineTo(c.x, c.y + half * scale);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(c.x - half * scale, c.y);
      ctx.lineTo(c.x + half * scale, c.y);
      ctx.stroke();
    }
  }
  if (!appearance.archway && !appearance.locked) {
    // Architectural swing arc + hinge dot for every hinged door, closed or
    // open, so the opening direction is readable even when the leaf is shut.
    const dir = wall.axis === "x" ? { x: wall.into, y: 0 } : { x: 0, y: wall.into };
    const hingeX = wall.axis === "x" ? c.x : c.x + hingeSign * half * scale;
    const hingeY = wall.axis === "x" ? c.y + hingeSign * half * scale : c.y;
    const closedAngle = wall.axis === "x"
      ? hingeSign > 0 ? -Math.PI / 2 : Math.PI / 2
      : hingeSign > 0 ? Math.PI : 0;
    const openAngle = wall.axis === "x"
      ? (dir.x > 0 ? 0 : Math.PI)
      : (dir.y > 0 ? Math.PI / 2 : -Math.PI / 2);
    let delta = openAngle - closedAngle;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    ctx.save();
    ctx.strokeStyle = "rgba(226,196,140,0.5)";
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 2]);
    ctx.beginPath();
    ctx.arc(hingeX, hingeY, leafLen, closedAngle, closedAngle + delta, delta < 0);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(hingeX, hingeY, 2.2, 0, Math.PI * 2);
    ctx.fillStyle = "#e6c48d";
    ctx.fill();
    ctx.restore();
  }
  if (appearance.locked) {
    drawFlagGlyph(ctx, c.x, c.y - 8, "locked", 7);
  }
  if (selected || hovered) {
    ctx.beginPath();
    ctx.arc(c.x, c.y, selected ? 8 : 6, 0, Math.PI * 2);
    ctx.strokeStyle = selected ? SAND : "rgba(218,190,136,0.7)";
    ctx.lineWidth = selected ? 1.5 : 1;
    ctx.stroke();
  }
  ctx.restore();
  return c;
}

// ---------------------------------------------------------------------------
// Token groups
// ---------------------------------------------------------------------------

function drawTokensIso(
  ctx: CanvasRenderingContext2D,
  map: ScreenMapper,
  options: IsoDrawOptions,
  groups: EntityGroup[],
  floor: number,
  isActive: boolean,
  hits: IsoHit[],
  dimmed: number,
  groupFilter?: EntityGroup,
): void {
  const { variant, state } = options;
  for (const group of groups) {
    if (group.floor !== floor) continue;
    if (groupFilter && group !== groupFilter) continue;
    const base = map(group.wx, group.wy, group.floor, TOKEN_LIFT);
    const cast = group.entities.filter(
      (entity) => entity.kind === "character" || entity.kind === "persona",
    );
    if (options.showClusters && cast.length >= 2) {
      ctx.save();
      ctx.globalAlpha *= dimmed;
      ctx.beginPath();
      ctx.ellipse(base.x, base.y - 6, 20 + (cast.length - 2) * 8, 19, 0, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(200,167,106,0.44)";
      ctx.setLineDash([3, 3]);
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }
    const visibleEntities = group.entities.slice(0, 3);
    const parentDepth = new Map<string, number>();
    for (const entity of group.entities) {
      parentDepth.set(entity.id, entityDepth(state, { [variant.slotId]: variant }, entity.id));
    }
    const siblingMap = new Map<string, EntityDef[]>();
    for (const entity of group.entities) {
      const siblingKey = `${entity.parentId ?? "none"}:${parentDepth.get(entity.id) ?? 1}`;
      const list = siblingMap.get(siblingKey) ?? [];
      list.push(entity);
      siblingMap.set(siblingKey, list);
    }
    const laneByEntity = new Map<string, number>();
    for (const siblings of siblingMap.values()) {
      const sorted = [...siblings].sort((a, b) => {
        const orderDifference = (a.elevationOrder ?? 0) - (b.elevationOrder ?? 0);
        return orderDifference || a.id.localeCompare(b.id);
      });
      sorted.forEach((entity, index) => {
        laneByEntity.set(entity.id, index - (sorted.length - 1) / 2);
      });
    }
    for (const entity of visibleEntities) {
      const depth = parentDepth.get(entity.id) ?? 1;
      const level = Math.max(0, depth - 1);
      const relation = entity.relation;
      const lane = laneByEntity.get(entity.id) ?? 0;
      let x = base.x + lane * 22;
      let y = base.y - 8;
      if (relation === "on" || relation === "held_by" || relation === "attached_to") {
        y -= 12 * level;
      } else if (relation === "beside") {
        x += 8 * level;
        y -= 3 * level;
      } else if (relation === "behind") {
        x -= 8 * level;
        y += 3 * level;
      } else if (relation === "leaning_on") {
        x += 6 * level;
        y -= 9 * level;
      } else if (relation === "seated_at") {
        x += 8 * level;
        y += 4 * level;
      } else if (relation === "under") {
        y += 7 * level;
        x += 3 * level;
      } else if (relation === "in") {
        y += 5 * level;
        x += 2 * level;
      } else {
        y -= 10 * level;
      }
      ctx.save();
      ctx.globalAlpha *= dimmed;
      // Crisp shadow anchor ring so tokens never sink into furniture.
      ctx.beginPath();
      ctx.ellipse(x, y + 12, 8, 4, 0, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(0,0,0,0.5)";
      ctx.fill();
      ctx.restore();

      if (entity.parentId) {
        ctx.save();
        ctx.globalAlpha *= dimmed;
        ctx.setLineDash([2, 3]);
        ctx.strokeStyle = "rgba(150,139,125,0.28)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(base.x, base.y + 10);
        ctx.lineTo(x, y + 10);
        ctx.stroke();
        ctx.restore();
      }
      const color = paletteColor(entity.id);
      const isItem = entity.kind === "item";
      const hover = isActive && options.hover?.kind === "entity" && options.hover.id === entity.id;
      const selected = isActive && options.selection?.kind === "entity" && options.selection.id === entity.id;
      const radius = isItem ? 8 : 10;
      ctx.save();
      ctx.globalAlpha *= dimmed;
      ctx.beginPath();
      if (isItem) {
        ctx.moveTo(x, y - radius);
        ctx.lineTo(x + radius, y);
        ctx.lineTo(x, y + radius);
        ctx.lineTo(x - radius, y);
        ctx.closePath();
      } else {
        ctx.arc(x, y, radius, 0, Math.PI * 2);
      }
      ctx.fillStyle = "#211d19";
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = selected || hover ? 1.9 : 1.2;
      ctx.stroke();
      if (selected || hover) {
        ctx.beginPath();
        ctx.arc(x, y, radius + 4, 0, Math.PI * 2);
        ctx.strokeStyle = selected ? SAND : "rgba(218,190,136,0.6)";
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      drawText(ctx, initials(entity.name), x, y + 0.5, entity.muted ? "#7d8791" : "#f1e8d7", labelFont(8, 700));
      if (isActive || options.labels === "all") {
        if (lane < -0.01) {
          drawText(ctx, entity.name, x - radius - 6, y + 1, "#e2d8c6", labelFont(9, 500), "right", "rgba(20,19,17,0.85)");
        } else if (lane > 0.01) {
          drawText(ctx, entity.name, x + radius + 6, y + 1, "#e2d8c6", labelFont(9, 500), "left", "rgba(20,19,17,0.85)");
        } else {
          drawText(ctx, entity.name, x, y + radius + 11, "#e2d8c6", labelFont(9, 500), "center", "rgba(20,19,17,0.85)");
        }
        if (entity.relation) {
          const badge = relationBadge(entity.relation);
          ctx.font = labelFont(7, 600);
          const width = ctx.measureText(badge).width + 6;
          const badgeX = lane < -0.01 ? x - radius - width - 4 : x + radius + 4;
          const badgeY = y - radius - 10;
          ctx.fillStyle = "rgba(28,25,22,0.92)";
          ctx.fillRect(badgeX, badgeY, width, 10);
          ctx.strokeStyle = relationColor(entity.relation);
          ctx.lineWidth = 0.8;
          ctx.strokeRect(badgeX, badgeY, width, 10);
          ctx.fillStyle = relationColor(entity.relation);
          ctx.textBaseline = "middle";
          ctx.textAlign = "left";
          ctx.fillText(badge, badgeX + 3, badgeY + 5);
        }
      }
      ctx.restore();
      if (isActive) hits.push({ kind: "entity", id: entity.id, x, y, radius: 12 });
    }
    if (group.entities.length > 3) {
      const chip = { x: base.x + 30, y: base.y + 4 };
      ctx.save();
      ctx.globalAlpha *= dimmed;
      ctx.beginPath();
      ctx.rect(chip.x - 11, chip.y - 7, 22, 14);
      ctx.fillStyle = "rgba(28,25,22,0.96)";
      ctx.fill();
      ctx.strokeStyle = "rgba(150,139,125,0.66)";
      ctx.lineWidth = 1;
      ctx.stroke();
      drawText(ctx, `+${group.entities.length - 3}`, chip.x, chip.y + 0.5, "#e5dccb", labelFont(9, 600));
      ctx.restore();
      if (isActive) {
        hits.push({
          kind: "stackChip",
          id: group.key,
          x: chip.x,
          y: chip.y,
          radius: 14,
          entityIds: group.entities.map((entity) => entity.id),
        });
      }
    }
  }
}

function drawTokensPlan(
  ctx: CanvasRenderingContext2D,
  map: (x: number, y: number, floor: number, height: number) => ProjectedPoint,
  options: IsoDrawOptions,
  groups: EntityGroup[],
  floor: number,
  isActive: boolean,
  hits: IsoHit[],
  dimmed: number,
  registry?: PlanLabelRegistry,
): void {
  const { state, variant } = options;
  for (const group of groups) {
    if (group.floor !== floor) continue;
    const center = map(group.wx, group.wy, group.floor, 0);
    const cast = group.entities.filter(
      (entity) => entity.kind === "character" || entity.kind === "persona",
    );
    if (options.showClusters && cast.length >= 2) {
      ctx.save();
      ctx.globalAlpha *= dimmed;
      ctx.beginPath();
      ctx.ellipse(center.x, center.y - 6, 20 + (cast.length - 2) * 8, 18, 0, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(200,167,106,0.44)";
      ctx.setLineDash([3, 3]);
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }
    const visibleEntities = group.entities.slice(0, 3);
    const parentDepth = new Map<string, number>();
    for (const entity of group.entities) {
      parentDepth.set(entity.id, entityDepth(state, { [variant.slotId]: variant }, entity.id));
    }
    const laneByEntity = new Map<string, number>();
    const siblingMap = new Map<string, EntityDef[]>();
    for (const entity of group.entities) {
      const siblingKey = `${entity.parentId ?? "none"}:${parentDepth.get(entity.id) ?? 1}`;
      const list = siblingMap.get(siblingKey) ?? [];
      list.push(entity);
      siblingMap.set(siblingKey, list);
    }
    for (const siblings of siblingMap.values()) {
      [...siblings]
        .sort((a, b) => (a.elevationOrder ?? 0) - (b.elevationOrder ?? 0) || a.id.localeCompare(b.id))
        .forEach((entity, index) => laneByEntity.set(entity.id, index - (siblings.length - 1) / 2));
    }
    for (const entity of visibleEntities) {
      const depth = parentDepth.get(entity.id) ?? 1;
      const level = Math.max(0, depth - 1);
      const lane = laneByEntity.get(entity.id) ?? 0;
      const x = center.x + lane * 22;
      const y = center.y - 6 - level * 4;
      // Shadow anchor ring (token is visibly lifted above the surface).
      ctx.save();
      ctx.globalAlpha *= dimmed;
      ctx.beginPath();
      ctx.ellipse(x, y + 9, 9, 4.5, 0, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(0,0,0,0.45)";
      ctx.fill();
      ctx.restore();
      const color = paletteColor(entity.id);
      const isItem = entity.kind === "item";
      const hover = isActive && options.hover?.kind === "entity" && options.hover.id === entity.id;
      const selected = isActive && options.selection?.kind === "entity" && options.selection.id === entity.id;
      const radius = isItem ? 8 : 10;
      ctx.save();
      ctx.globalAlpha *= dimmed;
      ctx.beginPath();
      if (isItem) {
        ctx.moveTo(x, y - radius);
        ctx.lineTo(x + radius, y);
        ctx.lineTo(x, y + radius);
        ctx.lineTo(x - radius, y);
        ctx.closePath();
      } else {
        ctx.arc(x, y, radius, 0, Math.PI * 2);
      }
      ctx.fillStyle = "#211d19";
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = selected || hover ? 1.9 : 1.2;
      ctx.stroke();
      if (selected || hover) {
        ctx.beginPath();
        ctx.arc(x, y, radius + 4, 0, Math.PI * 2);
        ctx.strokeStyle = selected ? SAND : "rgba(218,190,136,0.6)";
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      drawText(ctx, initials(entity.name), x, y + 0.5, entity.muted ? "#8a94a0" : "#f1e8d7", labelFont(8, 700));
      if (options.labels !== "off" && (entity.parentId || isActive)) {
        // Entity names share the collision registry with room/stair labels so a
        // long name never lands on top of a room label in the narrow pane.
        ctx.save();
        ctx.font = labelFont(9, 600);
        const nameWidth = ctx.measureText(entity.name).width;
        ctx.restore();
        const nameBox = {
          left: x - nameWidth / 2 - 2,
          top: y + radius + 10 - 7,
          right: x + nameWidth / 2 + 2,
          bottom: y + radius + 10 + 7,
        };
        if (planLabelReserve(registry, nameBox, "token")) {
          drawText(ctx, entity.name, x, y + radius + 10, "#f2e9d8", labelFont(9, 600), "center", "rgba(13,11,9,0.92)");
        }
      }
      ctx.restore();
      if (isActive) hits.push({ kind: "entity", id: entity.id, x, y, radius: 12 });
    }
    if (group.entities.length > 3) {
      const chip = { x: center.x + 28, y: center.y + 4 };
      ctx.fillStyle = "rgba(28,25,22,0.96)";
      ctx.strokeStyle = "rgba(150,139,125,0.66)";
      ctx.fillRect(chip.x - 11, chip.y - 7, 22, 14);
      ctx.strokeRect(chip.x - 11, chip.y - 7, 22, 14);
      drawText(ctx, `+${group.entities.length - 3}`, chip.x, chip.y + 0.5, "#e5dccb", labelFont(9, 600));
      if (isActive) {
        hits.push({
          kind: "stackChip",
          id: group.key,
          x: chip.x,
          y: chip.y,
          radius: 14,
          entityIds: group.entities.map((entity) => entity.id),
        });
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Main entry
// ---------------------------------------------------------------------------

/** Monotone-chain convex hull, used for the extruded hover spotlight. */
function convexHull(points: ProjectedPoint[]): ProjectedPoint[] {
  const pts = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  if (pts.length <= 2) return pts;
  const cross = (o: ProjectedPoint, a: ProjectedPoint, b: ProjectedPoint): number =>
    (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lower: ProjectedPoint[] = [];
  for (const point of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2]!, lower[lower.length - 1]!, point) <= 0) {
      lower.pop();
    }
    lower.push(point);
  }
  const upper: ProjectedPoint[] = [];
  for (let i = pts.length - 1; i >= 0; i -= 1) {
    const point = pts[i]!;
    while (upper.length >= 2 && cross(upper[upper.length - 2]!, upper[upper.length - 1]!, point) <= 0) {
      upper.pop();
    }
    upper.push(point);
  }
  upper.pop();
  lower.pop();
  return lower.concat(upper);
}

interface StreetCueVisual {
  floor: number;
  axis: "x" | "y";
  at: number;
  start: number;
  end: number;
  outward: -1 | 1;
  center: { x: number; y: number };
  dir: { x: number; y: number };
  tangent: { x: number; y: number };
  label?: { text: string; cx: number; cy: number; fontPx: number; box: LabelBox };
}

/**
 * Reserve one STREET label per floor at the primary exterior door. Plan mode
 * checks the label registry first so room labels cannot cover it.
 */
function buildStreetCueLabels(
  ctx: CanvasRenderingContext2D,
  cues: StreetCueVisual[],
  map: ScreenMapper,
  width: number,
  height: number,
  labels: LabelsMode,
  registry?: PlanLabelRegistry,
): void {
  const seenFloors = new Set<number>();
  for (const cue of cues) {
    if (seenFloors.has(cue.floor)) continue;
    seenFloors.add(cue.floor);
    if (labels === "off") continue;
    const fontPx = width < 700 ? 10 : 11;
    ctx.save();
    ctx.font = labelFont(fontPx, 650);
    const tw = ctx.measureText("STREET").width;
    ctx.restore();
    const halfW = tw / 2 + 5;
    const halfH = fontPx * 0.62 + 2;
    // Prefer outside the door (just past the threshold); if the front door sits
    // on the viewport edge, nudge the pill a few pixels and keep it there;
    // otherwise fall back to just inside the threshold.
    let placed: { point: ProjectedPoint; box: LabelBox } | null = null;
    for (const distance of [0.12, -0.55]) {
      const raw = map(
        cue.center.x + cue.dir.x * distance,
        cue.center.y + cue.dir.y * distance,
        cue.floor,
        0,
      );
      const cx = clamp(raw.x, halfW + 4, Math.max(halfW + 4, width - halfW - 4));
      const cy = clamp(raw.y, halfH + 4, Math.max(halfH + 4, height - halfH - 4));
      if (distance > 0 && Math.hypot(cx - raw.x, cy - raw.y) > 36) continue;
      const box: LabelBox = {
        left: cx - halfW,
        top: cy - halfH,
        right: cx + halfW,
        bottom: cy + halfH,
      };
      if (registry && !planLabelFree(registry, box, 2)) continue;
      placed = { point: { x: cx, y: cy }, box };
      break;
    }
    if (!placed) continue;
    if (registry) registry.boxes.push({ box: placed.box, kind: "street" });
    cue.label = {
      text: "STREET",
      cx: placed.point.x,
      cy: placed.point.y,
      fontPx,
      box: placed.box,
    };
  }
}

/** Threshold, sidewalk hatch, outward arrow and optional STREET label. */
function drawStreetCue(
  ctx: CanvasRenderingContext2D,
  map: ScreenMapper,
  cue: StreetCueVisual,
): void {
  const { center, dir, tangent } = cue;
  const world = (t: number, d: number): { x: number; y: number } => ({
    x: center.x + tangent.x * t + dir.x * d,
    y: center.y + tangent.y * t + dir.y * d,
  });
  const screen = (t: number, d: number): ProjectedPoint =>
    map(world(t, d).x, world(t, d).y, cue.floor, 0);
  ctx.save();
  // Threshold strip on the outside face of the wall.
  fillPolygon(
    ctx,
    [screen(-0.56, -0.03), screen(0.56, -0.03), screen(0.56, 0.15), screen(-0.56, 0.15)],
    "rgba(228,194,134,0.82)",
    "rgba(20,17,14,0.55)",
    1,
  );
  // Sidewalk hatch lines parallel to the wall.
  ctx.strokeStyle = "rgba(228,194,134,0.34)";
  ctx.lineWidth = 1;
  for (const d of [0.24, 0.36, 0.48]) {
    const a = screen(-0.58, d);
    const b = screen(0.58, d);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  // Outward arrow toward the street.
  const tail = screen(0, 0.5);
  const tip = screen(0, 0.88);
  ctx.strokeStyle = "#e8c68f";
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(tail.x, tail.y);
  ctx.lineTo(tip.x, tip.y);
  const headA = screen(-0.09, 0.76);
  const headB = screen(0.09, 0.76);
  ctx.moveTo(headA.x, headA.y);
  ctx.lineTo(tip.x, tip.y);
  ctx.lineTo(headB.x, headB.y);
  ctx.stroke();
  if (cue.label) {
    const { cx, cy, fontPx, box } = cue.label;
    ctx.beginPath();
    ctx.roundRect(box.left, box.top, box.right - box.left, box.bottom - box.top, 5);
    ctx.fillStyle = "rgba(17,15,13,0.88)";
    ctx.fill();
    ctx.strokeStyle = "rgba(228,194,134,0.5)";
    ctx.lineWidth = 1;
    ctx.stroke();
    drawText(ctx, cue.label.text, cx, cy, "#f5ecda", labelFont(fontPx, 650));
  }
  ctx.restore();
}

export function drawIso(canvas: HTMLCanvasElement, options: IsoDrawOptions): IsoHit[] {
  const ctx = canvas.getContext("2d");
  if (!ctx) return [];
  const mode = options.mode ?? "iso";
  const angle = options.angle ?? "se";
  const labels = options.labels ?? "auto";
  const stacked = options.floorMode === "stacked";
  const { width, height, dpr, layout, variant, state, activeZ } = options;
  const fit =
    mode === "plan"
      ? planFitScale(layout, width, height)
      : isoFitScale(layout, width, height, options.floorMode, angle);
  const floors = mode === "plan" ? [activeZ] : activeFloors(layout, activeZ, options.floorMode);
  const visible = new Set(floors);

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, width, height);

  // Drafting grid: warm, very low contrast, redrawn only with the map.
  ctx.save();
  ctx.strokeStyle = "rgba(200,167,106,0.035)";
  ctx.lineWidth = 1;
  for (let x = 0.5; x < width; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = 0.5; y < height; y += 48) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
  ctx.restore();

  const hits: IsoHit[] = [];
  const roomPlacements = new Map(layout.rooms.map((room) => [room.room.id, room]));
  const roomZone = new Map(layout.rooms.map((room) => [room.room.id, inferRoomZone(room.room)]));
  const roomFlags = new Map(
    layout.rooms.map((room) => [room.room.id, flagsFor(state, variant, room.room.id)]),
  );
  const occupiedRooms = new Set(
    Object.values(state.entities)
      .filter((entity) => entity.slotId === variant.slotId && !entity.archived && entity.roomId)
      .map((entity) => entity.roomId!),
  );
  const activeRoomIds = new Set(
    Object.values(state.entities)
      .filter((entity) => entity.slotId === variant.slotId && !entity.archived && entity.roomId && entity.tier === "main_ensemble")
      .map((entity) => entity.roomId!),
  );
  const hoverRoomId = options.hover?.kind === "room" ? options.hover.id : null;
  // Legacy/inferred blueprint: add a safe route for private rooms and the
  // kitchen–dining link without mutating the saved variant or its ids.
  const inferredVariant = connectKitchenToDining(repairCirculation(variant));
  const inferredDoorIds = new Set(
    inferredVariant.doors
      .filter((door) => !variant.doors.some((original) => original.id === door.id))
      .map((door) => door.id),
  );
  const inferredOpenings = doorOpenings(inferredVariant, layout.rooms);
  const hoverDoor =
    options.hover?.kind === "door"
      ? variant.doors.find((door) => door.id === options.hover?.id) ??
        inferredVariant.doors.find((door) => door.id === options.hover?.id)
      : undefined;
  const hoverDoorRooms = hoverDoor ? new Set([hoverDoor.aRoomId, hoverDoor.bRoomId]) : null;
  const groups = buildGroups(variant, layout, state);
  const furniture = resolveFurnitureInstances(layout);
  const windows = layout.windows;
  const exterior = exteriorSegments(layout.rooms);

  const map: ScreenMapper =
    mode === "plan"
      ? (x, y, _floor, _height) => planScreen(x, y, options, fit)
      : makeMapper(options, fit, stacked);

  // Window/door mapping by room + wall for exterior openings.
  const windowByRoomWall = new Map<string, WindowDef[]>();
  for (const window of windows) {
    const key = `${window.roomId}:${window.wall}`;
    const list = windowByRoomWall.get(key) ?? [];
    list.push(window);
    windowByRoomWall.set(key, list);
  }

  // Resolve door openings once, including synthetic exterior front doors.
  interface ResolvedDoor {
    door: DoorDef;
    opening: { wall: SharedWall; center: { x: number; y: number }; width: number } | null;
    floor: number;
    exteriorRoomId?: string;
    exteriorSegment?: (typeof exterior)[number];
  }
  const resolvedDoors: ResolvedDoor[] = [];
  const allDoors = [
    ...variant.doors,
    ...inferredVariant.doors.filter((door) => inferredDoorIds.has(door.id)),
  ];
  for (const door of allDoors) {
    if (door.bRoomId === "__exterior__") {
      const room = roomPlacements.get(door.aRoomId);
      const candidates = exterior.filter((candidate) => candidate.roomId === door.aRoomId);
      const southFacing = candidates.filter((candidate) => candidate.axis === "y" && candidate.outward > 0);
      const seg = [...(southFacing.length > 0 ? southFacing : candidates)].sort(
        (a, b) => (b.end - b.start) - (a.end - a.start) || a.axis.localeCompare(b.axis) || a.at - b.at,
      )[0];
      if (room && seg) resolvedDoors.push({ door, opening: null, floor: room.floor, exteriorRoomId: room.room.id, exteriorSegment: seg });
      continue;
    }
    const a = roomPlacements.get(door.aRoomId);
    const b = roomPlacements.get(door.bRoomId);
    if (!a || !b) continue;
    let opening = doorOpeningFor(layout, door);
    if (!opening && inferredDoorIds.has(door.id)) {
      const inferred = inferredOpenings.find((candidate) => candidate.door.id === door.id);
      if (inferred) opening = { wall: inferred.wall, center: inferred.center, width: inferred.width };
    }
    if (!opening) continue;
    resolvedDoors.push({ door, opening, floor: a.floor });
  }
  // A front exterior door is inferred for the entry room when none is declared.
  const entryRoom = layout.rooms.find((room) => room.room.role === "entry") ??
    layout.rooms.find((room) => /entrance|entry/i.test(room.room.name));
  if (entryRoom && !resolvedDoors.some((candidate) => candidate.exteriorRoomId === entryRoom.room.id)) {
    const entryExterior = exterior.filter((candidate) => candidate.roomId === entryRoom.room.id);
    const southFacing = entryExterior.filter((candidate) => candidate.axis === "y" && candidate.outward > 0);
    const seg = [...(southFacing.length > 0 ? southFacing : entryExterior)].sort(
      (a, b) => (b.end - b.start) - (a.end - a.start) || a.axis.localeCompare(b.axis) || a.at - b.at,
    )[0];
    if (seg) {
      resolvedDoors.push({
        door: { id: `__front__${entryRoom.room.id}`, aRoomId: entryRoom.room.id, bRoomId: "__exterior__", state: "closed", exterior: true },
        opening: null,
        floor: entryRoom.floor,
        exteriorRoomId: entryRoom.room.id,
        exteriorSegment: seg,
      });
    }
  }

  // Plan labels share one deterministic registry: compass, street cue and
  // room labels are reserved before stairs/entity names are drawn.
  const planLabelRegistry =
    mode === "plan" && labels !== "off" ? createLabelRegistry() : undefined;
  if (planLabelRegistry) {
    planLabelRegistry.boxes.push({
      box: { left: 0, top: height - 66, right: 74, bottom: height },
      kind: "compass",
    });
  }

  // Grounded street cue at every exterior door (the synthetic entry door is
  // included), so the street-facing side is obvious in plan and iso.
  const streetCues: StreetCueVisual[] = [];
  for (const resolved of resolvedDoors) {
    const seg = resolved.exteriorSegment;
    if (!seg) continue;
    const mid = seg.start + (seg.end - seg.start) / 2;
    const center = seg.axis === "x" ? { x: seg.at, y: mid } : { x: mid, y: seg.at };
    const dir = seg.axis === "x" ? { x: seg.outward, y: 0 } : { x: 0, y: seg.outward };
    const tangent = seg.axis === "x" ? { x: 0, y: 1 } : { x: 1, y: 0 };
    streetCues.push({
      floor: resolved.floor,
      axis: seg.axis,
      at: seg.at,
      start: seg.start,
      end: seg.end,
      outward: seg.outward,
      center,
      dir,
      tangent,
    });
  }
  buildStreetCueLabels(ctx, streetCues, map, width, height, labels, planLabelRegistry);

  // Wall drawing per floor; room floor first, then a depth-sorted queue of
  // walls, partitions, doors, windows, stairs, furniture, tokens and labels.
  // Floors keep their natural ascending z order. Inactive storeys are dimmed
  // with one clipped warm shadow per floor instead of ctx.filter: canvas
  // filters force a costly offscreen pass on every primitives draw, which made
  // stacked mode much slower than a single storey.
  for (const floorZ of floors) {
    const isActive = floorZ === activeZ;
    const dim = stacked && floors.length > 1 && !isActive;
    ctx.save();
    const floorRooms = layout.rooms.filter((room) => room.floor === floorZ);

    // Pre-plan room labels for this floor: largest rooms first, avoiding
    // furniture footprints and every already-reserved label box.
    let planRoomLabels: PlanRoomLabel[] = [];
    if (mode === "plan" && labels !== "off" && planLabelRegistry) {
      const blocked: LabelBox[] = [];
      for (const instance of furniture) {
        if (instance.floor !== floorZ) continue;
        const a = map(instance.x - instance.w / 2, instance.y - instance.d / 2, instance.floor, 0);
        const b = map(instance.x + instance.w / 2, instance.y + instance.d / 2, instance.floor, 0);
        blocked.push({
          left: Math.min(a.x, b.x) - 2,
          top: Math.min(a.y, b.y) - 2,
          right: Math.max(a.x, b.x) + 2,
          bottom: Math.max(a.y, b.y) + 2,
        });
      }
      for (const wedge of layout.wedges) {
        if (wedge.floor !== floorZ) continue;
        const a = map(wedge.x, wedge.y, floorZ, 0);
        const b = map(wedge.x + wedge.w, wedge.y + wedge.d, floorZ, 0);
        blocked.push({
          left: Math.min(a.x, b.x) - 2,
          top: Math.min(a.y, b.y) - 2,
          right: Math.max(a.x, b.x) + 2,
          bottom: Math.max(a.y, b.y) + 2,
        });
      }
      planRoomLabels = buildPlanRoomLabels(
        ctx,
        floorRooms,
        floorZ,
        map,
        width,
        height,
        planRoomLabelFont(width),
        planLabelRegistry,
        blocked,
        options.labels !== "all",
      );
    }

    // Room floors (with spotlight and dark wash).
    for (const room of floorRooms) {
      const hovered = hoverRoomId === room.room.id;
      const flags = roomFlags.get(room.room.id) ?? { locked: false, dark: false, broken: false };
      const lit = activeRoomIds.has(room.room.id) || (options.selection?.kind === "room" && options.selection.id === room.room.id);
      const roomZoneKind = roomZone.get(room.room.id) ?? inferRoomZone(room.room);
      if (mode === "plan") {
        const a = map(room.x, room.y, floorZ, 0);
        const b = map(room.x + room.w, room.y + room.h, floorZ, 0);
        const x = Math.min(a.x, b.x);
        const y = Math.min(a.y, b.y);
        const w = Math.abs(b.x - a.x);
        const h = Math.abs(b.y - a.y);
        ctx.save();
        if (roomZoneKind === "void") {
          ctx.fillStyle = VOID_FILL;
          ctx.fillRect(x, y, w, h);
          const inset = Math.min(4, Math.min(w, h) * 0.08);
          ctx.fillStyle = VOID_DEEP;
          ctx.fillRect(x + inset, y + inset, Math.max(0, w - inset * 2), Math.max(0, h - inset * 2));
          ctx.strokeStyle = hovered ? "rgba(218,190,136,0.9)" : VOID_RIM;
          ctx.lineWidth = hovered ? 1.8 : 1;
          ctx.setLineDash(VOID_DASH);
          ctx.strokeRect(x + 0.5, y + 0.5, Math.max(0, w - 1), Math.max(0, h - 1));
          ctx.setLineDash([]);
        } else {
          const base = FLOOR_COLORS[roomFloorKind(room.room)]!;
          ctx.fillStyle = base;
          ctx.fillRect(x, y, w, h);
          drawFloorMaterial(ctx, map, room, roomFloorKind(room.room), fit * options.camera.zoom);
          // recessed shadow
          ctx.fillStyle = "rgba(0,0,0,0.18)";
          ctx.fillRect(x, y, w, 6);
          ctx.fillRect(x, y, 6, h);
          if (lit) {
            ctx.fillStyle = "rgba(224,163,94,0.10)";
            ctx.fillRect(x, y, w, h);
          }
          if (flags.dark) {
            ctx.fillStyle = "rgba(40,54,66,0.38)";
            ctx.fillRect(x, y, w, h);
          }
          ctx.strokeStyle = hovered ? "rgba(218,190,136,0.9)" : "rgba(90,76,60,0.8)";
          ctx.lineWidth = hovered ? 1.8 : 1;
          ctx.strokeRect(x, y, w, h);
        }
        ctx.restore();
      } else {
        drawRoomFloorIso(
          ctx,
          map,
          angle,
          room,
          false,
          lit,
          hoverRoomId === room.room.id,
          stacked && floors.length > 1,
          fit * options.camera.zoom,
        );
        const flags2 = flags;
        if (flags2.dark && roomZoneKind !== "void") {
          const corners = [
            map(room.x, room.y, floorZ, 0),
            map(room.x + room.w, room.y, floorZ, 0),
            map(room.x + room.w, room.y + room.h, floorZ, 0),
            map(room.x, room.y + room.h, floorZ, 0),
          ];
          ctx.save();
          ctx.globalAlpha *= 0.32;
          fillPolygon(ctx, corners, "rgba(40,54,66,0.7)");
          ctx.restore();
        }
      }
      if (isActive) {
        const corners = [
          map(room.x, room.y, floorZ, 0),
          map(room.x + room.w, room.y, floorZ, 0),
          map(room.x + room.w, room.y + room.h, floorZ, 0),
          map(room.x, room.y + room.h, floorZ, 0),
        ];
        hits.push({ kind: "room", id: room.room.id, polygon: corners, floor: floorZ });
      }
    }

    const queue: Array<{
      depth: number;
      z: number;
      layer: number;
      groupDepth: number;
      order: number;
      draw: () => void;
    }> = [];
    let queueOrder = 0;
    const push = (
      depth: number,
      z: number,
      draw: () => void,
      layer = 0,
      groupDepth = depth,
    ) => {
      queue.push({ depth, z, layer, groupDepth, order: queueOrder, draw });
      queueOrder += 1;
    };

    // Walls: exterior with openings, shared low partitions with door cutouts.
    const openingsByEdge = new Map<string, Array<{ center: number; width: number }>>();
    for (const resolved of resolvedDoors) {
      if (resolved.floor !== floorZ) continue;
      if (resolved.opening) {
        const key = [resolved.door.aRoomId, resolved.door.bRoomId].sort().join(":");
        const list = openingsByEdge.get(key) ?? [];
        list.push({ center: resolved.opening.wall.axis === "x" ? resolved.opening.center.y : resolved.opening.center.x, width: resolved.opening.width });
        openingsByEdge.set(key, list);
      }
    }

    for (const room of floorRooms) {
      const flags = roomFlags.get(room.room.id) ?? { locked: false, dark: false, broken: false };
      const roomAlpha = 1;
      const roomZoneKind = roomZone.get(room.room.id) ?? inferRoomZone(room.room);
      const roomIsOutdoor = roomZoneKind === "outdoor";
      // Exterior segments.
      for (const segment of exterior.filter((candidate) => candidate.roomId === room.room.id && candidate.floor === floorZ)) {
        // Voids have no walls: the recessed cutout rim in the floor pass is
        // the only boundary. Outdoor edges are always low stone/turf curbs.
        if (roomZoneKind === "void") continue;
        const height = mode === "plan"
          ? FULL_WALL_HEIGHT
          : roomIsOutdoor
            ? LOW_CURB_HEIGHT
            : wallHeightFor(segment.outward, segment.axis, angle);
        const wall = segment.axis === "x" ? segment.outward > 0 ? "e" : "w" : segment.outward > 0 ? "s" : "n";
        // WindowDef offsets are fractions of the room's full wall; draw a
        // window only on the exterior segment that contains its center.
        const fullStart = segment.axis === "x" ? room.y : room.x;
        const fullLength = segment.axis === "x" ? room.h : room.w;
        const windowsHere = windowByRoomWall.get(`${room.room.id}:${wall}`) ?? [];
        const windowDefs = roomIsOutdoor ? [] : windowsHere.flatMap((window) => {
          const center = fullStart + fullLength * clamp(window.offset ?? 0.5, 0.05, 0.95);
          if (center < segment.start - 0.05 || center > segment.end + 0.05) return [];
          const width = Math.min(
            Math.max(0.2, fullLength * clamp(window.width ?? 0.5, 0.15, 0.9)),
            segment.end - segment.start,
          );
          return [{ window, center, width }];
        });
        const doorOpeningsHere: Array<{ center: number; width: number }> = [];
        for (const resolved of resolvedDoors) {
          if (resolved.floor !== floorZ) continue;
          if (
            resolved.exteriorRoomId === room.room.id &&
            resolved.exteriorSegment &&
            resolved.exteriorSegment.axis === segment.axis &&
            Math.abs(resolved.exteriorSegment.at - segment.at) < 0.02 &&
            Math.abs(resolved.exteriorSegment.start - segment.start) < 0.02
          ) {
            doorOpeningsHere.push({
              center: segment.start + (segment.end - segment.start) / 2,
              width: 0.95,
            });
          }
        }
        for (const resolved of resolvedDoors) {
          if (resolved.floor !== floorZ || !resolved.opening) continue;
          const opening = resolved.opening;
          if (opening.wall.axis !== segment.axis) continue;
          if (Math.abs(opening.wall.at - segment.at) > 0.02) continue;
          const centerAlong = segment.axis === "x" ? opening.center.y : opening.center.x;
          if (centerAlong < segment.start - 0.01 || centerAlong > segment.end + 0.01) continue;
          if (!(resolved.door.aRoomId === room.room.id || resolved.door.bRoomId === room.room.id)) continue;
          doorOpeningsHere.push({ center: centerAlong, width: opening.width });
        }
        const spans = splitSpanByOpenings(segment.start, segment.end, [
          ...windowDefs.map((item) => ({ center: item.center, width: item.width })),
          ...doorOpeningsHere,
        ]);
        for (const [start, end] of spans) {
          // Long walls are split into short slices so their camera depth is
          // local and they never sort as one big slab over nearby furniture.
          const chunks = mode === "plan" ? 1 : Math.max(1, Math.ceil((end - start) / 0.5));
          for (let ci = 0; ci < chunks; ci += 1) {
            const s0 = start + ((end - start) * ci) / chunks;
            const s1 =
              start +
              ((end - start) * (ci + 1)) / chunks +
              (ci < chunks - 1 ? 0.015 : 0);
            const wx0 = segment.axis === "x" ? segment.at - 0.07 : s0;
            const wy0 = segment.axis === "x" ? s0 : segment.at - 0.07;
            const wx1 = segment.axis === "x" ? segment.at + 0.07 : s1;
            const wy1 = segment.axis === "x" ? s1 : segment.at + 0.07;
            const wallCenterDepth = depthOf(
              wx0 + (wx1 - wx0) / 2,
              wy0 + (wy1 - wy0) / 2,
              angle,
            );
            const wallGroupDepth =
              wallCenterDepth - ((wx1 - wx0) + (wy1 - wy0)) / 2;
            push(
              wallCenterDepth,
              height,
              () => {
                ctx.save();
                ctx.globalAlpha *= roomAlpha;
                if (mode === "plan") {
                  // Exterior wall: thick, bright warm line (interior partitions
                  // stay at 1px so the building outline reads at 400px).
                  // Outdoor rooms use a thin muted stone/turf curb line.
                  ctx.strokeStyle = roomIsOutdoor ? OUTDOOR_CURB_PLAN : "#dcc69f";
                  ctx.lineWidth = roomIsOutdoor ? 1.4 : 3;
                  ctx.beginPath();
                  if (segment.axis === "x") {
                    const a = map(segment.at, s0, floorZ, 0);
                    const b = map(segment.at, s1, floorZ, 0);
                    ctx.moveTo(a.x, a.y);
                    ctx.lineTo(b.x, b.y);
                  } else {
                    const a = map(s0, segment.at, floorZ, 0);
                    const b = map(s1, segment.at, floorZ, 0);
                    ctx.moveTo(a.x, a.y);
                    ctx.lineTo(b.x, b.y);
                  }
                  ctx.stroke();
                } else {
                  drawIsoBox(
                    ctx,
                    map,
                    angle,
                    wx0,
                    wy0,
                    wx1,
                    wy1,
                    floorZ,
                    0,
                    height,
                    roomIsOutdoor ? OUTDOOR_CURB : height > 0.3 ? "#7f6448" : "#4a3b2e",
                    false,
                    segment.axis === "x"
                      ? {
                          y:
                            ci ===
                            (viewCameraSigns(angle).y > 0 ? chunks - 1 : 0),
                        }
                      : {
                          x:
                            ci ===
                            (viewCameraSigns(angle).x > 0 ? chunks - 1 : 0),
                        },
                  );
                }
                ctx.restore();
              },
              0,
              wallGroupDepth,
            );
          }
        }
        // Windows.
        for (const item of windowDefs) {
          if (mode === "plan") {
            push(
              depthOf(segment.axis === "x" ? segment.at : item.center, segment.axis === "x" ? item.center : segment.at, angle),
              0.3,
              () => {
                ctx.save();
                ctx.globalAlpha *= roomAlpha;
                const a = map(segment.axis === "x" ? segment.at : item.center - item.width / 2, segment.axis === "x" ? item.center - item.width / 2 : segment.at, floorZ, 0);
                const b = map(segment.axis === "x" ? segment.at : item.center + item.width / 2, segment.axis === "x" ? item.center + item.width / 2 : segment.at, floorZ, 0);
                ctx.strokeStyle = flags.dark ? "#3d4a52" : item.window.frosted ? "#a9b9b2" : "#b9d9d8";
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.moveTo(a.x, a.y);
                ctx.lineTo(b.x, b.y);
                ctx.stroke();
                ctx.strokeStyle = "#3a3530";
                ctx.lineWidth = 0.8;
                ctx.beginPath();
                ctx.moveTo(a.x, a.y);
                ctx.lineTo(b.x, b.y);
                ctx.stroke();
                ctx.restore();
              },
            );
          } else {
            drawWindowIso(
              ctx,
              map,
              angle,
              item.window,
              segment,
              height,
              flags.dark,
              push,
              roomAlpha,
            );
          }
        }
        // Exterior door openings: frames/leaves are drawn via resolvedDoors below.
      }

      // Shared partitions (drawn once per room pair; interior low cutaway).
      const neighbors = layout.rooms.filter((candidate) => {
        if (candidate.floor !== floorZ || candidate.room.id === room.room.id) return false;
        return Boolean(sharedWall(room, candidate));
      });
      for (const neighbor of neighbors) {
        if (room.room.id.localeCompare(neighbor.room.id) > 0) continue;
        const wall = sharedWall(room, neighbor);
        if (!wall) continue;
        const neighborZone = roomZone.get(neighbor.room.id) ?? inferRoomZone(neighbor.room);
        // Voids only contribute their cutout rim, never a shared partition.
        if (roomZoneKind === "void" || neighborZone === "void") continue;
        const bothOutdoor = roomIsOutdoor && neighborZone === "outdoor";
        const key = [room.room.id, neighbor.room.id].sort().join(":");
        const doorSpans = openingsByEdge.get(key) ?? [];
        const spans = splitSpanByOpenings(wall.start, wall.end, doorSpans);
        const height = mode === "plan" ? 0.12 : bothOutdoor ? LOW_CURB_HEIGHT : PARTITION_HEIGHT;
        for (const [start, end] of spans) {
          const chunks = mode === "plan" ? 1 : Math.max(1, Math.ceil((end - start) / 0.5));
          for (let ci = 0; ci < chunks; ci += 1) {
            const s0 = start + ((end - start) * ci) / chunks;
            const s1 =
              start +
              ((end - start) * (ci + 1)) / chunks +
              (ci < chunks - 1 ? 0.015 : 0);
            const wx0 = wall.axis === "x" ? wall.at - 0.05 : s0;
            const wy0 = wall.axis === "x" ? s0 : wall.at - 0.05;
            const wx1 = wall.axis === "x" ? wall.at + 0.05 : s1;
            const wy1 = wall.axis === "x" ? s1 : wall.at + 0.05;
            const wallCenterDepth = depthOf(
              wx0 + (wx1 - wx0) / 2,
              wy0 + (wy1 - wy0) / 2,
              angle,
            );
            const wallGroupDepth =
              wallCenterDepth - ((wx1 - wx0) + (wy1 - wy0)) / 2;
            push(
              wallCenterDepth,
              height,
              () => {
                ctx.save();
                ctx.globalAlpha *= roomAlpha;
                if (mode === "plan") {
                  const a = map(wall.axis === "x" ? wall.at : s0, wall.axis === "x" ? s0 : wall.at, floorZ, 0);
                  const b = map(wall.axis === "x" ? wall.at : s1, wall.axis === "x" ? s1 : wall.at, floorZ, 0);
                  ctx.strokeStyle = bothOutdoor ? OUTDOOR_CURB_PLAN : "rgba(206,188,158,0.52)";
                  ctx.lineWidth = bothOutdoor ? 1.2 : 1;
                  ctx.beginPath();
                  ctx.moveTo(a.x, a.y);
                  ctx.lineTo(b.x, b.y);
                  ctx.stroke();
                } else {
                  drawIsoBox(
                    ctx,
                    map,
                    angle,
                    wx0,
                    wy0,
                    wx1,
                    wy1,
                    floorZ,
                    0,
                    height,
                    bothOutdoor ? OUTDOOR_CURB : "#4c3d2f",
                    false,
                    wall.axis === "x"
                      ? {
                          y:
                            ci ===
                            (viewCameraSigns(angle).y > 0 ? chunks - 1 : 0),
                        }
                      : {
                          x:
                            ci ===
                            (viewCameraSigns(angle).x > 0 ? chunks - 1 : 0),
                        },
                  );
                }
                ctx.restore();
              },
              0,
              wallGroupDepth,
            );
          }
        }
      }
    }

    // Doors.
    for (const resolved of resolvedDoors) {
      if (resolved.floor !== floorZ) continue;
      const door = resolved.door;
      const doorHover = options.hover?.kind === "door" && options.hover.id === door.id;
      const doorSelected = options.selection?.kind === "door" && options.selection.id === door.id;
      const doorDim = false;
      const aZone = roomZone.get(door.aRoomId);
      const bZone = roomZone.get(door.bRoomId);
      const betweenOutdoor = aZone === "outdoor" && bZone === "outdoor";
      const touchesVoid = aZone === "void" || bZone === "void";
      const exteriorZone = resolved.exteriorRoomId ? roomZone.get(resolved.exteriorRoomId) : undefined;
      // Outdoor gates between two outdoor rooms / to the outside have no tall
      // leaves; voids never draw doors. Both keep their click target.
      const skipDoorGraphic =
        betweenOutdoor ||
        touchesVoid ||
        exteriorZone === "void" ||
        exteriorZone === "outdoor";
      if (resolved.opening) {
        if (skipDoorGraphic) {
          if (isActive) {
            const point = map(
              resolved.opening.center.x,
              resolved.opening.center.y,
              floorZ,
              mode === "plan" ? 0 : 0.04,
            );
            hits.push({ kind: "door", id: door.id, x: point.x, y: point.y, radius: 11 });
          }
        } else if (mode === "plan") {
          push(
            depthOf(resolved.opening.center.x, resolved.opening.center.y, angle) +
              resolved.opening.width / 2,
            0.5,
            () => {
              const point = drawDoorPlan(
                ctx,
                options,
                map,
                door,
                resolved.opening!,
                floorZ,
                doorSelected,
                doorHover,
                doorDim,
              );
              if (isActive) hits.push({ kind: "door", id: door.id, x: point.x, y: point.y, radius: 11 });
            },
          );
        } else {
          const point = drawDoorIso(
            ctx,
            map,
            angle,
            door,
            resolved.opening,
            floorZ,
            doorSelected,
            doorHover,
            doorDim,
            push,
          );
          if (isActive) hits.push({ kind: "door", id: door.id, x: point.x, y: point.y, radius: 11 });
        }
      } else if (resolved.exteriorSegment) {
        const seg = resolved.exteriorSegment;
        const midpoint = seg.start + (seg.end - seg.start) / 2;
        const center = seg.axis === "x" ? { x: seg.at, y: midpoint } : { x: midpoint, y: seg.at };
        const width = 0.95;
        const exteriorOpening = {
          door,
          wall: { axis: seg.axis, at: seg.at, start: seg.start, end: seg.end, into: seg.outward } as SharedWall,
          center,
          width,
        };
        const exteriorDoor = { ...door, state: door.state ?? ("closed" as const) };
        if (skipDoorGraphic) {
          if (isActive) {
            const point = map(center.x, center.y, floorZ, mode === "plan" ? 0 : 0.04);
            hits.push({ kind: "door", id: door.id, x: point.x, y: point.y, radius: 12 });
          }
        } else if (mode === "plan") {
          push(
            depthOf(center.x, center.y, angle) + width / 2,
            0.5,
            () => {
              const point = drawDoorPlan(
                ctx,
                options,
                map,
                exteriorDoor,
                exteriorOpening,
                floorZ,
                doorSelected,
                doorHover,
                doorDim,
              );
              if (isActive) hits.push({ kind: "door", id: door.id, x: point.x, y: point.y, radius: 12 });
            },
          );
        } else {
          const point = drawDoorIso(
            ctx,
            map,
            angle,
            exteriorDoor,
            exteriorOpening,
            floorZ,
            doorSelected,
            doorHover,
            doorDim,
            push,
          );
          if (isActive) {
            hits.push({ kind: "door", id: door.id, x: point.x, y: point.y, radius: 12 });
            if (door.id.startsWith("__front__")) {
              push(
                depthOf(center.x, center.y, angle),
                0.03,
                () => {
                  ctx.save();
                  ctx.strokeStyle = "rgba(200,167,106,0.7)";
                  ctx.lineWidth = 1;
                  ctx.beginPath();
                  ctx.arc(point.x, point.y, 14, 0.2, Math.PI - 0.2);
                  ctx.stroke();
                  ctx.restore();
                },
                -1,
              );
            }
          }
        }
      }
    }

    // Stairs + under-stair wedges (solid, never wireframes).
    if (mode === "plan") {
      const stairHits = drawStairsPlan(
        ctx,
        map,
        variant,
        layout,
        floorZ,
        1,
        options.selection?.kind === "stair",
        labels,
        planLabelRegistry,
      );
      if (isActive) {
        for (const stairHit of stairHits) {
          // Map to the stair id by proximity: use the variant stair order.
          const stair = variant.stairs.find((candidate) => {
            const from = roomPlacements.get(candidate.fromRoomId);
            const to = roomPlacements.get(candidate.toRoomId);
            return Boolean(from && to && (from.floor === floorZ || to.floor === floorZ));
          });
          if (stair) hits.push({ kind: "stair", id: stair.id, x: stairHit.x, y: stairHit.y, radius: 15 });
          if (variant.stairs.length > 1) break;
        }
      }
      // If multi-stair layouts exist, add direct hits for each stair marker.
      if (isActive && variant.stairs.length > 1) {
        for (const stair of variant.stairs) {
          const from = roomPlacements.get(stair.fromRoomId);
          const to = roomPlacements.get(stair.toRoomId);
          if (!from || !to) continue;
          if (from.floor !== floorZ && to.floor !== floorZ) continue;
          const wedge = layout.wedges.find((candidate) => candidate.stairId === stair.id);
          const point = wedge
            ? map(wedge.x + wedge.w / 2, wedge.y + wedge.d / 2, floorZ, 0)
            : map(from.x + from.w / 2, from.y + from.h / 2, floorZ, 0);
          hits.push({ kind: "stair", id: stair.id, x: point.x, y: point.y, radius: 15 });
        }
      }
    } else {
      for (const stair of variant.stairs) {
        const from = roomPlacements.get(stair.fromRoomId);
        const to = roomPlacements.get(stair.toRoomId);
        if (!from || !to) continue;
        if (from.floor !== floorZ && to.floor !== floorZ) continue;
        const wedge = layout.wedges.find((candidate) => candidate.stairId === stair.id);
        const stairHits = drawStairsIso(
          ctx,
          map,
          angle,
          { ...variant, stairs: [stair] },
          { ...layout, wedges: wedge ? [wedge] : [] },
          floorZ,
          1,
          options.selection?.kind === "stair" && options.selection.id === stair.id,
          push,
        );
        if (isActive && stairHits[0]) {
          hits.push({ kind: "stair", id: stair.id, x: stairHits[0].x, y: stairHits[0].y, radius: 15 });
        }
      }
    }

    // Furniture (multi-part vector kit). In iso every sub-volume joins the
    // global camera-space queue with its own depth, and wide parts are sliced
    // along the floor plane so a sofa/wardrobe cannot sort as one giant slab.
    for (const instance of furniture) {
      if (instance.floor !== floorZ) continue;
      const anchorId = instance.anchorId;
      const hovered = options.hover?.kind === "anchor" && options.hover.id === anchorId;
      const selected = options.selection?.kind === "anchor" && options.selection.id === anchorId;
      const roomDim = 1;
      if (mode === "plan") {
        push(
          depthOf(instance.x, instance.y, angle) + 0.02,
          0.2,
          () => {
            drawFurniturePlan(ctx, map, instance, roomDim, hovered, selected);
          },
        );
      } else {
        const heightCap = instance.underStair ? 0.62 : 1;
        const furnitureGroupDepth = depthOf(instance.x, instance.y, angle) + 0.001;
        for (const part of instance.spec.parts) {
          if (part.z * FURNITURE_HEIGHT_SCALE > heightCap) continue;
          const px0 = instance.x - instance.w / 2 + part.x * instance.w;
          const py0 = instance.y - instance.d / 2 + part.y * instance.d;
          const pw = Math.max(0.02, part.w * instance.w);
          const pd = Math.max(0.02, part.d * instance.d);
          const z1 = Math.min((part.z + part.h) * FURNITURE_HEIGHT_SCALE, heightCap);
          if (z1 <= Math.min(part.z * FURNITURE_HEIGHT_SCALE, heightCap)) continue;
          // Flat floor pieces (rugs, runners, mats) belong on the ground
          // layer, under every wall/furniture volume. Otherwise a rug whose
          // centre sorts in front of a table leg paints over the furniture.
          const floorDecal =
            part.z * FURNITURE_HEIGHT_SCALE <= 0.06 &&
            z1 <= 0.12 &&
            part.shape !== "cylinder" &&
            part.shape !== "ellipse" &&
            part.shape !== "line";
          if (floorDecal) {
            push(
              depthOf(instance.x, instance.y, angle),
              z1,
              () => drawFurniturePartIso(ctx, map, instance, part, angle, roomDim),
              -1,
              furnitureGroupDepth,
            );
            continue;
          }
          if (part.shape === "cylinder" || part.shape === "ellipse" || part.shape === "line") {
            push(
              depthOf(px0 + pw / 2, py0 + pd / 2, angle),
              z1,
              () => drawFurniturePartIso(ctx, map, instance, part, angle, roomDim),
              0,
              furnitureGroupDepth,
            );
          } else {
            const nx = Math.max(1, Math.ceil(pw / 0.6));
            const ny = Math.max(1, Math.ceil(pd / 0.6));
            for (let ix = 0; ix < nx; ix += 1) {
              for (let iy = 0; iy < ny; iy += 1) {
                const sx0 = px0 + (pw * ix) / nx;
                const sx1 = px0 + (pw * (ix + 1)) / nx;
                const sy0 = py0 + (pd * iy) / ny;
                const sy1 = py0 + (pd * (iy + 1)) / ny;
                const sub: FurniturePart = {
                  ...part,
                  shape: "box",
                  x: 0,
                  y: 0,
                  w: 1,
                  d: 1,
                  rim: part.rim && nx * ny === 1,
                };
                const slice: FurnitureInstance = {
                  ...instance,
                  x: (sx0 + sx1) / 2,
                  y: (sy0 + sy1) / 2,
                  w: sx1 - sx0,
                  d: sy1 - sy0,
                };
                const slicedPart: FurniturePart = {
                  ...sub,
                  x: 0,
                  y: 0,
                  w: 1,
                  d: 1,
                };
                push(
                  depthOf((sx0 + sx1) / 2, (sy0 + sy1) / 2, angle),
                  z1,
                  () =>
                    drawFurniturePartIso(
                      ctx,
                      map,
                      { ...slice, floor: instance.floor },
                      slicedPart,
                      angle,
                      roomDim,
                    ),
                  0,
                  furnitureGroupDepth,
                );
              }
            }
          }
        }
      }
      if (hovered || selected) {
        const centerPoint = map(instance.x, instance.y, instance.floor, mode === "plan" ? 0 : 0.04);
        push(
          depthOf(instance.x, instance.y, angle) + (instance.w + instance.d) / 2 + 0.3,
          9,
          () => {
            ctx.save();
            // dimming is handled by the stacked overlay
            ctx.beginPath();
            ctx.ellipse(centerPoint.x, centerPoint.y, 20, 11, 0, 0, Math.PI * 2);
            ctx.strokeStyle = selected ? SAND : "rgba(218,190,136,0.7)";
            ctx.lineWidth = selected ? 1.8 : 1.2;
            ctx.stroke();
            ctx.restore();
          },
        );
      }
      if (isActive) {
        const p = mode === "plan" ? map(instance.x, instance.y, instance.floor, 0) : map(instance.x, instance.y, instance.floor, 0.2);
        hits.push({ kind: "anchor", id: anchorId, x: p.x, y: p.y, radius: 13 });
      }
    }

    // Room pills / labels (iso): hover + occupied + all mode.
    if (mode === "iso" && labels !== "off") {
      for (const room of floorRooms) {
        const occupied = activeRoomIds.has(room.room.id);
        const hovered = hoverRoomId === room.room.id;
        const selected = options.selection?.kind === "room" && options.selection.id === room.room.id;
        if (labels === "auto" && !hovered && !selected) {
          if (occupied && isActive) {
            const point = map(room.x + 0.3, room.y + 0.35, floorZ, FULL_WALL_HEIGHT + 0.14);
            const draw = () => {
              ctx.save();
              ctx.globalAlpha *= 0.85;
              ctx.beginPath();
              ctx.arc(point.x, point.y, 3, 0, Math.PI * 2);
              ctx.fillStyle = AMBER;
              ctx.fill();
              ctx.strokeStyle = "rgba(20,19,17,0.8)";
              ctx.lineWidth = 1;
              ctx.stroke();
              ctx.restore();
            };
            push(depthOf(room.x, room.y, angle) + 1000, 3, draw);
          }
          continue;
        }
        const point = map(room.x + room.w / 2, room.y + room.h / 2, floorZ, 0.3);
        const flags = roomFlags.get(room.room.id) ?? { locked: false, dark: false, broken: false };
        const text = `${room.room.name}${occupied ? " · " + occupiedEntityCount(state, variant, room.room.id) : ""}`;
        push(
          depthOf(room.x + room.w / 2, room.y + room.h / 2, angle) + 1000,
          3,
          () => {
            ctx.save();
            // dimming is handled by the stacked overlay
            drawRoomPill(ctx, text, point.x, point.y - 6, hovered || selected || labels === "all");
            if (flags.locked) drawFlagGlyph(ctx, point.x - ctx.measureText(text).width / 2 - 14, point.y - 6, "locked", 6);
            if (flags.dark) drawFlagGlyph(ctx, point.x + ctx.measureText(text).width / 2 + 14, point.y - 6, "dark", 6);
            ctx.restore();
          },
        );
      }
    }

    // Room flag glyphs near each room corner (visual, not text brackets), in
    // both the plan and the cutaway view.
    {
      for (const room of floorRooms) {
        const flags = roomFlags.get(room.room.id) ?? { locked: false, dark: false, broken: false };
        if (!flags.locked && !flags.dark && !flags.broken) continue;
        const point = map(
          room.x + 0.28,
          room.y + 0.28,
          floorZ,
          mode === "plan" ? 0 : FULL_WALL_HEIGHT + 0.08,
        );
        push(
          depthOf(room.x, room.y, angle) + 900,
          3,
          () => {
            ctx.save();
            // dimming is handled by the stacked overlay
            let x = point.x;
            if (flags.locked) {
              drawFlagGlyph(ctx, x, point.y, "locked", 6);
              x += 14;
            }
            if (flags.dark) {
              drawFlagGlyph(ctx, x, point.y, "dark", 6);
              x += 14;
            }
            if (flags.broken) drawFlagGlyph(ctx, x, point.y, "broken", 6);
            ctx.restore();
          },
        );
      }
    }

    // Tokens.
    const tokenHitStart = hits.length;
    const tokenDim = 1;
    if (mode === "plan") {
      // Tokens sit above furniture and etched labels in 2D plan; push them at
      // the end of the plan queue instead of painting before walls/furniture.
      push(5000, 5, () => {
        drawTokensPlan(ctx, map, options, groups, floorZ, isActive, hits, tokenDim, planLabelRegistry);
      });
    } else {
      // Elevated tokens join the same camera-space depth queue as walls,
      // furniture and stairs. A token parented to a piece sorts at the
      // piece's front-most footprint so it sits on the surface, not inside it.
      const furnitureByAnchor = new Map(furniture.map((item) => [item.anchorId, item]));
      for (const group of groups) {
        if (group.floor !== floorZ) continue;
        const support = group.anchorId ? furnitureByAnchor.get(group.anchorId) : undefined;
        // Draw the token where the (possibly wall-snapped/shifted) furniture
        // actually is, not at the original anchor coordinate.
        const tokenGroup = support ? { ...group, wx: support.x, wy: support.y } : group;
        const tokenDepth = support
          ? depthOf(support.x, support.y, angle) + 0.12
          : depthOf(group.wx, group.wy, angle) + 0.12;
        push(tokenDepth, 10, () => {
          drawTokensIso(ctx, map, options, [tokenGroup], floorZ, isActive, hits, tokenDim, tokenGroup);
        });
      }
    }

    // Hover tooltip for doors: both connected rooms + state.
    if (mode === "plan" && hoverDoor && isActive) {
      const point = map(
        (roomPlacements.get(hoverDoor.aRoomId)?.x ?? 0) + 1,
        (roomPlacements.get(hoverDoor.bRoomId)?.y ?? 0) + 1,
        floorZ,
        0,
      );
      push(9000, 4, () => {
        const a = variant.rooms.find((room) => room.id === hoverDoor.aRoomId)?.name ?? hoverDoor.aRoomId;
        const b = variant.rooms.find((room) => room.id === hoverDoor.bRoomId)?.name ?? hoverDoor.bRoomId;
        drawRoomPill(ctx, `${a} ↔ ${b} · ${doorStateLabel(hoverDoor)}`, point.x, point.y - 30, true);
      });
    }

    // Draw the camera-space painter queue back-to-front:
    // ground decals first, then depth, then z, then stable insertion order.
    // The explicit layer keeps rugs/floor arcs under all 3D geometry instead
    // of letting a foreground decal cover furniture or a wall base.
    // Back-to-front by planar camera depth. Composite objects (furniture
    // instances, windows, doors) share one groupDepth so their parts stay
    // contiguous and cannot be interleaved by a nearby wall or another prop;
    // inside a group, low parts paint before high parts, then nearer parts.
    // Height is deliberately NOT folded into primary depth: vertical walls
    // must stay behind furniture that stands inside the room.
    queue.sort(compareIsoPainterOrder);
    for (const item of queue) item.draw();

    // Grounded street cues and collision-aware room labels paint above the
    // whole floor (never under walls, furniture or tokens).
    for (const cue of streetCues) {
      if (cue.floor !== floorZ) continue;
      drawStreetCue(ctx, map, cue);
    }
    if (mode === "plan" && planRoomLabels.length > 0) {
      drawPlanRoomLabels(ctx, planRoomLabels, width < 700);
    }

    // Hover micro-tooltips (doors and containers) sit above the queue.
    if (isActive && hoverDoor) {
      const doorHit = hits.find(
        (hit): hit is Extract<IsoHit, { kind: "door" }> =>
          hit.kind === "door" && hit.id === hoverDoor.id,
      );
      if (doorHit) {
        const a = variant.rooms.find((room) => room.id === hoverDoor.aRoomId)?.name ?? hoverDoor.aRoomId;
        const b =
          hoverDoor.bRoomId === "__exterior__"
            ? "Outside"
            : variant.rooms.find((room) => room.id === hoverDoor.bRoomId)?.name ?? hoverDoor.bRoomId;
        drawRoomPill(ctx, `${a} ↔ ${b} · ${doorStateLabel(hoverDoor)}`, doorHit.x, doorHit.y - 24, true);
      }
    }
    if (isActive && options.hover?.kind === "anchor") {
      const hoveredAnchor = variant.anchors.find((anchor) => anchor.id === options.hover?.id);
      if (hoveredAnchor) {
        const contents = hoveredAnchor.contents ?? [];
        const spec = inferFurnitureSpec(hoveredAnchor);
        const countLabel = spec.container || hoveredAnchor.contents !== undefined
          ? ` · ${contents.length} ${contents.length === 1 ? "item" : "items"} — click to inspect`
          : "";
        const anchorHit = hits.find(
          (hit): hit is Extract<IsoHit, { kind: "anchor" }> =>
            hit.kind === "anchor" && hit.id === hoveredAnchor.id,
        );
        if (anchorHit) {
          drawRoomPill(ctx, `${hoveredAnchor.label}${countLabel}`, anchorHit.x, anchorHit.y - 22, true);
        }
      }
    }

    // Supporting NPC chips on this floor.
    for (const room of floorRooms) {
      const supporting = Object.values(state.entities).filter(
        (entity) =>
          entity.tier === "supporting_npc" &&
          !entity.archived &&
          entity.slotId === variant.slotId &&
          entity.roomId === room.room.id,
      );
      if (supporting.length === 0) continue;
      const base =
        mode === "plan"
          ? map(room.x + room.w / 2, room.y + room.h - 0.35, floorZ, 0)
          : map(room.x + room.w / 2, room.y + room.h - 0.35, floorZ, 0);
      const chipX = base.x + 14;
      const chipY = base.y + 10;
      ctx.save();
      // keep supporting chips solid; the stacked overlay handles dimming
      ctx.beginPath();
      ctx.rect(chipX - 12, chipY - 7, 24, 14);
      ctx.fillStyle = "rgba(28,25,22,0.92)";
      ctx.fill();
      ctx.strokeStyle = "rgba(150,139,125,0.45)";
      ctx.lineWidth = 1;
      ctx.stroke();
      drawText(ctx, `+${supporting.length}`, chipX, chipY + 0.5, "#cfc5b4", labelFont(9, 600));
      ctx.restore();
      if (isActive) {
        hits.push({
          kind: "supportChip",
          id: `support:${room.room.id}`,
          x: chipX,
          y: chipY,
          radius: 14,
          roomId: room.room.id,
          entityIds: supporting.map((entity) => entity.id),
        });
      }
    }
    if (dim && floorRooms.length > 0) {
      // Union of extruded room footprints is one cheap clip, and the single
      // translucent veil keeps inactive walls/furniture solid instead of
      // making them see-through. No per-shape filter, no shadowBlur.
      ctx.save();
      ctx.beginPath();
      for (const room of floorRooms) {
        const hull = convexHull([
          map(room.x, room.y, floorZ, -0.02),
          map(room.x + room.w, room.y, floorZ, -0.02),
          map(room.x + room.w, room.y + room.h, floorZ, -0.02),
          map(room.x, room.y + room.h, floorZ, -0.02),
          map(room.x, room.y, floorZ, FULL_WALL_HEIGHT + 0.4),
          map(room.x + room.w, room.y, floorZ, FULL_WALL_HEIGHT + 0.4),
          map(room.x + room.w, room.y + room.h, floorZ, FULL_WALL_HEIGHT + 0.4),
          map(room.x, room.y + room.h, floorZ, FULL_WALL_HEIGHT + 0.4),
        ]);
        if (hull.length < 3) continue;
        ctx.moveTo(hull[0]!.x, hull[0]!.y);
        for (let index = 1; index < hull.length; index += 1) {
          ctx.lineTo(hull[index]!.x, hull[index]!.y);
        }
        ctx.closePath();
      }
      ctx.clip();
      ctx.fillStyle = "rgba(12,9,6,0.34)";
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
    void tokenHitStart;
    ctx.restore();
  }

  // Room-level conversation rings for rooms where 2+ cast members are present
  // but split across anchors (the per-anchor ring already covers one anchor).
  if (options.showClusters) {
    const castByRoom = new Map<string, number>();
    for (const entity of Object.values(state.entities)) {
      if (
        entity.tier !== "main_ensemble" ||
        entity.archived ||
        entity.slotId !== variant.slotId ||
        (entity.kind !== "character" && entity.kind !== "persona") ||
        !entity.roomId
      ) {
        continue;
      }
      castByRoom.set(entity.roomId, (castByRoom.get(entity.roomId) ?? 0) + 1);
    }
    for (const room of layout.rooms) {
      if (!floors.includes(room.floor)) continue;
      const count = castByRoom.get(room.room.id) ?? 0;
      if (count < 2) continue;
      const coveredByAnchor = groups.some((group) => {
        if (group.roomId !== room.room.id) return false;
        return (
          group.entities.filter(
            (entity) =>
              entity.tier === "main_ensemble" &&
              (entity.kind === "character" || entity.kind === "persona"),
          ).length >= 2
        );
      });
      if (coveredByAnchor) continue;
      const center = map(room.x + room.w / 2, room.y + room.h / 2, room.floor, 0);
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(center.x, center.y - 4, 24 + (count - 2) * 7, 16, 0, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(200,167,106,0.4)";
      ctx.setLineDash([3, 3]);
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }
  }

  // Hover spotlight: dim everything outside the hovered room with a clipped
  // overlay (not alpha on the objects themselves, so nothing turns see-through).
  if (hoverRoomId) {
    const hoveredPlacement = layout.rooms.find(
      (room) => room.room.id === hoverRoomId && room.floor === activeZ,
    );
    if (hoveredPlacement) {
      // Extrude the room footprint to include its walls, tall furniture and
      // elevated tokens, then hull it so the hole is a single convex region.
      const hullPoints: ProjectedPoint[] = [];
      for (const [hx, hy] of [
        [hoveredPlacement.x, hoveredPlacement.y],
        [hoveredPlacement.x + hoveredPlacement.w, hoveredPlacement.y],
        [hoveredPlacement.x + hoveredPlacement.w, hoveredPlacement.y + hoveredPlacement.h],
        [hoveredPlacement.x, hoveredPlacement.y + hoveredPlacement.h],
      ] as const) {
        hullPoints.push(map(hx, hy, activeZ, -0.15));
        hullPoints.push(map(hx, hy, activeZ, 2.0));
      }
      const hole = convexHull(hullPoints);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, width, height);
      ctx.moveTo(hole[0]!.x, hole[0]!.y);
      for (let i = 1; i < hole.length; i += 1) ctx.lineTo(hole[i]!.x, hole[i]!.y);
      ctx.closePath();
      ctx.clip("evenodd");
      ctx.fillStyle = "rgba(17,15,13,0.46)";
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
  }

  // Breadcrumb trail of the last 2–3 physical room moves (oldest faintest).
  if (options.breadcrumbs?.length) {
    options.breadcrumbs.forEach((crumb, index) => {
      if (crumb.from.floor !== crumb.to.floor) return;
      const a = map(crumb.from.x, crumb.from.y, crumb.from.floor, 0);
      const b = map(crumb.to.x, crumb.to.y, crumb.to.floor, 0);
      const alpha = Math.min(0.6, 0.18 + index * 0.14);
      ctx.save();
      ctx.setLineDash([3, 6]);
      ctx.strokeStyle = `rgba(200,167,106,${alpha})`;
      ctx.lineWidth = 1.6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(a.x, a.y, 2.2, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(200,167,106,${alpha + 0.16})`;
      ctx.fill();
      ctx.restore();
    });
  }

  // Move trail (one static turn, no animation loop).
  if (options.trail) {
    const { from, to } = options.trail;
    const a = map(from.x, from.y, activeZ, 0);
    const b = map(to.x, to.y, activeZ, 0);
    ctx.save();
    ctx.setLineDash([2, 5]);
    ctx.strokeStyle = "rgba(218,190,136,0.55)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(b.x, b.y, 5, 0, Math.PI * 2);
    ctx.strokeStyle = SAND;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }

  if (options.drag) {
    const { fromX, fromY, toX, toY } = options.drag;
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = "rgba(218,190,136,0.85)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(fromX, fromY);
    ctx.lineTo(toX, toY);
    ctx.stroke();
    ctx.restore();
    ctx.beginPath();
    ctx.arc(toX, toY, 4, 0, Math.PI * 2);
    ctx.strokeStyle = SAND;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  drawCompass(ctx, width, height, angle, mode);
  return hits;
}

function occupiedEntityCount(state: ChatRuntimeState, variant: VariantDef, roomId: string): number {
  return Object.values(state.entities).filter(
    (entity) =>
      entity.tier === "main_ensemble" &&
      !entity.archived &&
      entity.slotId === variant.slotId &&
      entity.roomId === roomId,
  ).length;
}

function doorStateLabel(door: DoorDef): string {
  if (door.locked) return "Locked";
  switch (door.state) {
    case "locked":
      return "Locked";
    case "closed":
      return "Closed";
    case "archway":
      return "Archway";
    case "open":
    default:
      return "Open";
  }
}

function drawCompass(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  angle: ViewAngle,
  mode: InteriorMode,
): void {
  const origin = { x: 34, y: height - 34 };
  const worldDirections: Array<{ label: string; x: number; y: number }> = [
    { label: "N", x: 0, y: -1 },
    { label: "E", x: 1, y: 0 },
    { label: "S", x: 0, y: 1 },
    { label: "W", x: -1, y: 0 },
  ];
  const arrows: { label: string; dx: number; dy: number }[] =
    mode === "plan"
      ? worldDirections.map((direction) => ({
          label: direction.label,
          dx: direction.x,
          dy: direction.y,
        }))
      : worldDirections.map((direction) => {
          const r = rotated(direction.x, direction.y, angle);
          const projected = isoProject(r.x, r.y, 0);
          return {
            label: direction.label,
            dx: projected.x,
            dy: projected.y,
          };
        });
  ctx.save();
  ctx.lineWidth = 1;
  ctx.strokeStyle = "rgba(200,167,106,0.42)";
  for (const arrow of arrows) {
    const end = { x: origin.x + arrow.dx * 20, y: origin.y + arrow.dy * 20 };
    ctx.beginPath();
    ctx.moveTo(origin.x, origin.y);
    ctx.lineTo(end.x, end.y);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(end.x, end.y, 1.8, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(200,167,106,0.55)";
    ctx.fill();
    drawText(ctx, arrow.label, end.x + arrow.dx * 8, end.y + arrow.dy * 8, "rgba(200,167,106,0.65)", "9px ui-monospace, monospace");
  }
  ctx.restore();
  void width;
}

function rangesOverlap(a0: number, a1: number, b0: number, b1: number): boolean {
  return Math.min(a1, b1) - Math.max(a0, b0) > 0.01;
}

export function isoFloorLabel(z: number): string {
  return floorPillLabel(z);
}

export function isoProjectionForRoom(room: RoomPlacement): ProjectedPoint {
  return isoProject(room.x + room.w / 2, room.y + room.h / 2, room.floor);
}

export { FALLBACK_ARCHETYPES };
