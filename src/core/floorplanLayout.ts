/**
 * Deterministic architectural floorplan solver ("human walk / feng shui").
 *
 * The solver is pure geometry: it never mutates the variant. It produces
 * non-overlapping AABB room placements in reading order along a front-to-back
 * zoning axis (public → circulation spine → service → private → outdoor),
 * applies optional manual offsets when they stay clear, and emits warnings for
 * link directions that the zoning could not honour.
 */
import {
  type AnchorDef,
  type DoorDef,
  type GridOffset,
  type Point,
  type RelativeDirection,
  type RoomDef,
  type RoomRole,
  type RoomSize,
  type RoomZone,
  type StairDef,
  type VariantDef,
  type WindowDef,
} from "./schema.ts";

export interface PlacedRoom {
  room: RoomDef;
  x: number;
  y: number;
  w: number;
  h: number;
  floor: number;
}

export type PlanWarningCode =
  | "LAYOUT_CONFLICT"
  | "DISCONNECTED_ROOM"
  | "MANUAL_OVERLAP";

export interface PlanWarning {
  code: PlanWarningCode;
  roomId: string;
  requestedRel?: RelativeDirection;
  placedAt?: { x: number; y: number; floor: number };
  requestedAt?: { x: number; y: number; floor: number };
  message: string;
}

export interface FloorplanResult {
  rooms: PlacedRoom[];
  floorByRoom: Map<string, number>;
  warnings: PlanWarning[];
}

const ZONE_ORDER: RoomZone[] = [
  "public",
  "transit",
  "circulation",
  "service",
  "private",
  "outdoor",
  "void",
];

const PRIVATE_KEYWORDS = [
  "bed",
  "bedchamber",
  "bedroom",
  "sleep",
  "nursery",
  "dressing",
  "study",
  "library",
  "office",
  "den",
  "solar",
  "boudoir",
];

const CIRCULATION_KEYWORDS = [
  "corridor",
  "hall",
  "lobby",
  "passage",
  "landing",
  "gallery",
  "foyer",
  "vestibule",
  "stairs",
  "stair",
  "stairwell",
  "back stair",
];

const SERVICE_KEYWORDS = [
  "kitchen",
  "scullery",
  "pantry",
  "larder",
  "butler",
  "servant",
  "housekeeper",
  "steward",
  "laundry",
  "linen",
  "boot",
  "service",
  "still room",
  "wash",
  "scullery",
  "cellar",
  "wine",
  "root",
  "coal",
  "store",
  "storage",
  "cloak",
  "wc",
  "privy",
  "toilet",
  "bath",
  "washroom",
];

const PUBLIC_KEYWORDS = [
  "entry",
  "entrance",
  "living",
  "drawing",
  "dining",
  "breakfast",
  "great hall",
  "reception",
  "morning",
  "parlor",
  "parlour",
  "sitting",
  "music",
  "ballroom",
];

const OUTDOOR_KEYWORDS = [
  "garden",
  "terrace",
  "patio",
  "courtyard",
  "yard",
  "balcony",
  "porch",
  "veranda",
  "grounds",
  "lawn",
  "promenade",
  "plaza",
  "square",
  "pond",
  "lake",
  "river",
  "waterfront",
  "boardwalk",
  "pier",
  "dock",
  "shore",
  "basin",
  "meadow",
  "grove",
  "pathway",
  "park",
  "deck",
  "abutment",
  "forecourt",
  "esplanade",
  "walkway",
  "quay",
  "wharf",
  "commons",
  "shoreline",
];

const TRANSIT_KEYWORDS = [
  "platform",
  "concourse",
  "terminal",
  "fare gate",
  "gate line",
  "departure",
  "arrival",
  "boarding gate",
  "track",
  "waiting hall",
  "ticket hall",
];

const VOID_KEYWORDS = [
  "void",
  "cutout",
  "cutaway",
  "open well",
  "atrium void",
];

function lower(value: string): string {
  return value.toLowerCase();
}

function hasKeyword(text: string, keywords: string[]): boolean {
  const t = lower(text);
  return keywords.some((keyword) => t.includes(keyword));
}

/**
 * Open-space pods (kiosk, cafe, pavilion, restrooms, shed...) are enclosed
 * rooms even when their name carries a place prefix such as "Promenade
 * Kiosk". The head noun (last word) decides the pod zone before the broad
 * outdoor keyword scan, so a kiosk on a promenade is not classified as open
 * ground and filled with outdoor furniture rules.
 */
const POD_SERVICE_HEAD =
  /^(?:kiosk|kiosks|cafe|café|cafes|restroom|restrooms|wc|toilet|toilets|shed|sheds|tollhouse|tollbooth|booth|booths|stall|stalls|concession|concessions|locker|lockers)$/;
const POD_PUBLIC_HEAD =
  /^(?:pavilion|pavilions|bandstand|bandstands|stage|stages|gazebo|gazebos|arcade|arcades|conservatory|conservatories|greenhouse|greenhouses)$/;

function headWord(name: string): string {
  const words = lower(name)
    .replace(/[^a-z0-9\s'-]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  return words[words.length - 1] ?? "";
}

/** Zone for an enclosed pod on an open ground, or null when not a pod. */
export function openSpacePodZone(
  room: Pick<RoomDef, "name" | "role">,
): RoomZone | null {
  const head = headWord(room.name);
  if (POD_SERVICE_HEAD.test(head)) return "service";
  if (POD_PUBLIC_HEAD.test(head)) return "public";
  return null;
}

/** Infer an architectural zone from explicit zone, role and room name. */
export function inferRoomZone(room: Pick<RoomDef, "role" | "name" | "zone">): RoomZone {
  if (room.zone) return room.zone;
  const name = lower(room.name);
  if (hasKeyword(name, VOID_KEYWORDS)) return "void";
  if (hasKeyword(name, TRANSIT_KEYWORDS)) return "transit";
  const podZone = openSpacePodZone(room);
  if (podZone) return podZone;
  if (hasKeyword(name, OUTDOOR_KEYWORDS)) return "outdoor";
  if (
    hasKeyword(name, CIRCULATION_KEYWORDS) ||
    room.role === "hall" ||
    /\b(?:lobby|core)\b/.test(name)
  ) {
    return "circulation";
  }
  if (hasKeyword(name, PRIVATE_KEYWORDS) || room.role === "sleep" || room.role === "study") {
    return "private";
  }
  if (
    hasKeyword(name, SERVICE_KEYWORDS) ||
    room.role === "kitchen" ||
    room.role === "bath" ||
    room.role === "storage"
  ) {
    return "service";
  }
  if (hasKeyword(name, PUBLIC_KEYWORDS)) return "public";
  switch (room.role) {
    case "entry":
    case "living":
    case "dining":
      return "public";
    default:
      return "public";
  }
}

export function isPrivateRole(role: RoomRole): boolean {
  return role === "sleep" || role === "study";
}

export function isWetName(room: Pick<RoomDef, "name" | "role">): boolean {
  const name = lower(room.name);
  return (
    room.role === "bath" ||
    room.role === "kitchen" ||
    name.includes("bath") ||
    name.includes("kitchen") ||
    name.includes("scullery") ||
    name.includes("laundry") ||
    name.includes("wash") ||
    name.includes("privy") ||
    name.includes("wc") ||
    name.includes("toilet") ||
    name.includes("still room")
  );
}

/** True when a room is a corridor/hall spine candidate. */
export function isSpineRoom(room: Pick<RoomDef, "role" | "name" | "zone">): boolean {
  return inferRoomZone(room) === "circulation";
}

/**
 * Rooms that must never host a stair/elevator wedge: wet/private/work rooms.
 * Shared by layout, the generator backfill and the deterministic critic.
 */
const STAIR_BANNED_ROLES = new Set<RoomRole>(["kitchen", "bath", "sleep", "study"]);
const STAIR_BANNED_NAME =
  /\b(?:kitchen|kitchenette|scullery|bath|bathroom|bathhouse|wc|toilet|restroom|lavatory|powder|laundry|privy|bed|bedroom|bedchamber|sleep|sleeping|nursery|study|office|library|archive)\b/i;

export function isStairBannedRoom(room: Pick<RoomDef, "role" | "name">): boolean {
  return (
    STAIR_BANNED_ROLES.has(room.role) ||
    isWetName(room as Pick<RoomDef, "name" | "role">) ||
    STAIR_BANNED_NAME.test(room.name)
  );
}

/** A dedicated circulation room (core, lobby, vestibule, hall, landing...). */
export function isStairCoreRoom(room: Pick<RoomDef, "role" | "name" | "zone">): boolean {
  if (room.role === "hall") return true;
  return inferRoomZone(room) === "circulation";
}

const PRIMARY_ENTRY_NAME = /\b(?:entry|entrance|lobby|foyer|vestibule|gatehouse)\b/i;
const EXTERIOR_ACCESS_NAME =
  /\b(?:loading bay|loading dock|service entry|back entry|back door|back stair hall|delivery|garage|boathouse|gardener'?s? store|pool house|tollhouse|toll pod)\b/i;
const HABITABLE_NAME =
  /\b(?:living|drawing|dining|breakfast|bed|bedroom|bedchamber|sleep|study|library|office|kitchen|parlour|parlor|sitting|nursery|music|ballroom|reception)\b/i;
const OUTDOOR_FACING_NAME =
  /\b(?:living|drawing|dining|breakfast|study|library|parlour|parlor|sitting|kitchen|family)\b/i;

/** Rooms that need a door to the outside (entry, service/loading, back stair). */
export function roomNeedsExteriorDoor(room: Pick<RoomDef, "role" | "name" | "zone">): boolean {
  if (inferRoomZone(room as RoomDef) === "outdoor") return false;
  if (room.role === "entry" || PRIMARY_ENTRY_NAME.test(room.name)) return true;
  return EXTERIOR_ACCESS_NAME.test(room.name);
}

/** Habitable rooms that should sit on the perimeter with windows. */
export function isHabitableRoom(room: Pick<RoomDef, "role" | "name" | "zone">): boolean {
  const zone = inferRoomZone(room as RoomDef);
  if (zone === "outdoor" || zone === "void" || zone === "circulation") return false;
  if (room.role === "living" || room.role === "dining" || room.role === "sleep" || room.role === "study" || room.role === "kitchen") {
    return true;
  }
  return HABITABLE_NAME.test(room.name) && zone !== "service";
}

/** Corridors, halls, landings and cores are walkable passages, not blockers. */
export function isCirculationLike(room: Pick<RoomDef, "role" | "name" | "zone">): boolean {
  if (room.role === "hall") return true;
  if (inferRoomZone(room as RoomDef) === "circulation") return true;
  return /\b(?:corridor|passage|hall|landing|lobby|foyer|vestibule|stair|stairwell|core|entry|entrance)\b/i.test(
    room.name,
  );
}

function placementPriority(room: RoomDef): number {
  if (room.role === "entry" || PRIMARY_ENTRY_NAME.test(room.name)) return 0;
  if (roomNeedsExteriorDoor(room)) return 1;
  if (isHabitableRoom(room)) return 2;
  const zone = inferRoomZone(room);
  if (zone === "outdoor") return 3;
  if (zone === "circulation") return 4;
  return 5;
}

function baseFootprint(size: RoomSize): { w: number; h: number } {
  switch (size) {
    case "small":
      return { w: 2, h: 2 };
    case "large":
      return { w: 4, h: 4 };
    case "medium":
    default:
      return { w: 3, h: 3 };
  }
}

/**
 * Role-based proportions. Corridors become elongated narrow spines, halls are
 * spacious, and kitchens/baths/closets stay compact.
 */
export function roomFootprintFor(room: Pick<RoomDef, "role" | "size" | "name" | "zone" | "sizeOverride">): {
  w: number;
  h: number;
} {
  if (room.sizeOverride) {
    return {
      w: Math.max(1.2, room.sizeOverride.w),
      h: Math.max(1.2, room.sizeOverride.h),
    };
  }
  const name = lower(room.name);
  const base = baseFootprint(room.size);
  const zone = inferRoomZone(room as RoomDef);
  if (zone === "circulation" || room.role === "hall" || name.includes("corridor")) {
    const length = room.size === "large" ? 8 : room.size === "medium" ? 6 : 4;
    return { w: length, h: 2 };
  }
  if (name.includes("kitchen") || name.includes("scullery")) {
    return room.size === "large" ? { w: 3, h: 3 } : { w: 2, h: 3 };
  }
  if (
    room.role === "bath" ||
    name.includes("bath") ||
    name.includes("wc") ||
    name.includes("closet") ||
    name.includes("cloak") ||
    name.includes("privy") ||
    name.includes("larder") ||
    name.includes("pantry") ||
    name.includes("cupboard")
  ) {
    return room.size === "large" ? { w: 3, h: 2 } : { w: 2, h: 2 };
  }
  if (room.role === "living" || room.role === "dining" || name.includes("hall")) {
    switch (room.size) {
      case "large":
        return { w: 5, h: 3 };
      case "medium":
        return { w: 4, h: 3 };
      case "small":
      default:
        return { w: 3, h: 2 };
    }
  }
  if (room.role === "sleep" || room.role === "study") {
    switch (room.size) {
      case "large":
        return { w: 4, h: 4 };
      case "medium":
        return { w: 3, h: 3 };
      case "small":
      default:
        return { w: 2, h: 3 };
    }
  }
  return base;
}

/** Deterministic ordering used for the packing cursor. */
function roomOrderEntry(room: RoomDef): number {
  if (room.role === "entry" || lower(room.name).includes("entry") || lower(room.name).includes("entrance")) {
    return 0;
  }
  const zone = inferRoomZone(room);
  return 1 + ZONE_ORDER.indexOf(zone) * 10;
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

function collides(rects: Rect[], x: number, y: number, w: number, h: number): boolean {
  const candidate = { x, y, w, h };
  return rects.some((rect) => overlaps(rect, candidate));
}

function nearestFree(
  rects: Rect[],
  desiredX: number,
  desiredY: number,
  w: number,
  h: number,
): { x: number; y: number } {
  // Search on a half-unit grid around the desired point. Deterministic tie
  // break: distance, then y, then x.
  const step = 0.5;
  const maxRadius = 80;
  for (let radius = 0; radius <= maxRadius; radius += 1) {
    const r = radius * step;
    const candidates: { x: number; y: number; d: number }[] = [];
    for (let dx = -r; dx <= r + 1e-9; dx += step) {
      for (let dy = -r; dy <= r + 1e-9; dy += step) {
        if (Math.abs(Math.abs(dx) - r) > 1e-9 && Math.abs(Math.abs(dy) - r) > 1e-9) continue;
        const x = desiredX + dx;
        const y = desiredY + dy;
        if (collides(rects, x, y, w, h)) continue;
        candidates.push({ x, y, d: dx * dx + dy * dy });
      }
    }
    candidates.sort((a, b) => a.d - b.d || a.y - b.y || a.x - b.x);
    if (candidates.length > 0) return { x: candidates[0]!.x, y: candidates[0]!.y };
  }
  // Ultimately push everything below the current floor contents.
  const bottom = rects.reduce((max, rect) => Math.max(max, rect.y + rect.h), 0);
  return { x: desiredX, y: bottom };
}

export function horizontalRelation(relation: RelativeDirection): boolean {
  return relation !== "above" && relation !== "below";
}

/** Does placement `a` satisfy `b` being `relation` relative to `a`? */
export function relationSatisfied(
  b: Rect,
  a: Rect,
  relation: RelativeDirection,
): boolean {
  const eps = 0.01;
  const east = Math.abs(b.x - (a.x + a.w)) < eps;
  const west = Math.abs(a.x - (b.x + b.w)) < eps;
  const south = Math.abs(b.y - (a.y + a.h)) < eps;
  const north = Math.abs(a.y - (b.y + b.h)) < eps;
  const yOverlap = Math.min(b.y + b.h, a.y + a.h) > Math.max(b.y, a.y) + eps;
  const xOverlap = Math.min(b.x + b.w, a.x + a.w) > Math.max(b.x, a.x) + eps;
  switch (relation) {
    case "east_of":
      return east && yOverlap;
    case "west_of":
      return west && yOverlap;
    case "south_of":
      return south && xOverlap;
    case "north_of":
      return north && xOverlap;
    case "north_east_of":
      return b.x >= a.x + a.w && b.y + b.h <= a.y + eps;
    case "south_east_of":
      return b.x >= a.x + a.w && b.y >= a.y + a.h;
    case "south_west_of":
      return b.x + b.w <= a.x + eps && b.y >= a.y + a.h;
    case "north_west_of":
      return b.x + b.w <= a.x + eps && b.y + b.h <= a.y + eps;
    case "above":
    case "below":
      return true;
    default:
      return false;
  }
}

type PlanSide = "north" | "south" | "east" | "west";

type PlanAlignment = "center" | "start" | "end";

const FALLBACK_SIDES: PlanSide[] = ["east", "south", "west", "north"];

function oppositeRelation(relation: RelativeDirection): RelativeDirection {
  switch (relation) {
    case "north_of":
      return "south_of";
    case "north_east_of":
      return "south_west_of";
    case "east_of":
      return "west_of";
    case "south_east_of":
      return "north_west_of";
    case "south_of":
      return "north_of";
    case "south_west_of":
      return "north_east_of";
    case "west_of":
      return "east_of";
    case "north_west_of":
      return "south_east_of";
    default:
      return relation;
  }
}

/**
 * Cardinal sides that express a relative direction. Diagonal requests prefer
 * the two sides that keep a shared wall; a strict corner placement cannot hold
 * a door, so adjacency wins over the exact diagonal.
 */
function sidesForRelation(relation: RelativeDirection): PlanSide[] {
  switch (relation) {
    case "north_of":
      return ["north"];
    case "north_east_of":
      return ["north", "east"];
    case "east_of":
      return ["east"];
    case "south_east_of":
      return ["south", "east"];
    case "south_of":
      return ["south"];
    case "south_west_of":
      return ["south", "west"];
    case "west_of":
      return ["west"];
    case "north_west_of":
      return ["north", "west"];
    default:
      return [];
  }
}

function zoneRank(room: RoomDef): number {
  switch (inferRoomZone(room)) {
    case "circulation":
      return 0;
    case "public":
      return 1;
    case "service":
      return 2;
    case "private":
      return 3;
    default:
      return 4;
  }
}

/**
 * Directions the model requested for each room pair, keyed "current>neighbor".
 * A link `A -> B with relation R` declares "A is R of B", so B sees A on side R
 * and A sees B on the opposite side.
 */
function buildSidePreferences(
  rooms: RoomDef[],
  floorByRoom: Map<string, number>,
): Map<string, PlanSide[]> {
  const preferences = new Map<string, PlanSide[]>();
  const roomById = new Map(rooms.map((room) => [room.id, room]));
  const floorOf = (id: string) => floorByRoom.get(id) ?? 0;
  const setPreference = (currentId: string, neighborId: string, relation: RelativeDirection) => {
    const key = `${currentId}>${neighborId}`;
    const sides = sidesForRelation(relation);
    if (sides.length > 0 && !preferences.has(key)) preferences.set(key, sides);
  };
  for (const room of rooms) {
    for (const link of room.links ?? []) {
      const target = roomById.get(link.to);
      if (!target || floorOf(target.id) !== floorOf(room.id)) continue;
      if (!horizontalRelation(link.relation)) continue;
      setPreference(target.id, room.id, link.relation);
      setPreference(room.id, target.id, oppositeRelation(link.relation));
    }
  }
  return preferences;
}

function buildFloorAdjacency(roomIds: Set<string>, doors: DoorDef[]): Map<string, Set<string>> {
  const adjacency = new Map<string, Set<string>>();
  const link = (a: string, b: string) => {
    if (!roomIds.has(a) || !roomIds.has(b) || a === b) return;
    if (!adjacency.has(a)) adjacency.set(a, new Set());
    if (!adjacency.has(b)) adjacency.set(b, new Set());
    adjacency.get(a)!.add(b);
    adjacency.get(b)!.add(a);
  };
  for (const door of doors) link(door.aRoomId, door.bRoomId);
  return adjacency;
}

/** Start a floor from its entry, then its circulation spine, then any room. */
function pickFloorSeed(rooms: RoomDef[]): RoomDef | null {
  const sorted = [...rooms].sort((a, b) => {
    const order = roomOrderEntry(a) - roomOrderEntry(b);
    return order || a.id.localeCompare(b.id);
  });
  return (
    sorted.find((room) => room.role === "entry" || PRIMARY_ENTRY_NAME.test(room.name)) ??
    sorted.find((room) => room.role === "hall" || inferRoomZone(room) === "circulation") ??
    sorted[0] ??
    null
  );
}

function sideSpots(
  target: Rect,
  w: number,
  h: number,
  side: PlanSide,
  alignment: PlanAlignment = "center",
  preferHigh = false,
): Array<{ x: number; y: number }> {
  const horizontal = side === "north" || side === "south";
  const targetStart = horizontal ? target.x : target.y;
  const targetLength = horizontal ? target.w : target.h;
  const size = horizontal ? w : h;
  const minOverlap = Math.min(1, size, targetLength) * 0.5;
  const center = targetStart + (targetLength - size) / 2;
  const lo = targetStart - size + minOverlap;
  const hi = targetStart + targetLength - minOverlap;
  if (hi < lo) return [];
  const anchor =
    alignment === "start"
      ? targetStart
      : alignment === "end"
        ? targetStart + targetLength - size
        : center;
  const preferred = Math.max(lo, Math.min(hi, Math.round(anchor * 2) / 2));
  const grid: number[] = [];
  for (let value = Math.ceil(lo * 2) / 2; value <= hi + 1e-9; value += 0.5) {
    grid.push(Number(value.toFixed(4)));
  }
  const positions = [...new Set([preferred, ...grid])].sort(
    (a, b) =>
      Math.abs(a - preferred) - Math.abs(b - preferred) ||
      (preferHigh ? b - a : a - b),
  );
  return positions.map((offset) =>
    side === "east"
      ? { x: target.x + target.w, y: offset }
      : side === "west"
        ? { x: target.x - w, y: offset }
        : side === "north"
          ? { x: offset, y: target.y - h }
          : { x: offset, y: target.y + target.h },
  );
}

/**
 * First free position that touches `target` on a requested side (falling back
 * to any side). The new room always shares a wall segment with its target, so
 * a door between them lands on a real partition instead of floating in a gap.
 */
function placeAdjacentTo(
  rects: Rect[],
  target: Rect,
  w: number,
  h: number,
  preferredSides: PlanSide[],
  alignment: PlanAlignment = "center",
  preferHigh = false,
): { x: number; y: number } | null {
  const sides = [
    ...preferredSides,
    ...FALLBACK_SIDES.filter((side) => !preferredSides.includes(side)),
  ];
  for (const side of sides) {
    for (const spot of sideSpots(target, w, h, side, alignment, preferHigh)) {
      if (!collides(rects, spot.x, spot.y, w, h)) return spot;
    }
  }
  return null;
}

function nearestClusterSpot(
  rects: Rect[],
  target: Rect,
  w: number,
  h: number,
  alignment: PlanAlignment = "center",
  preferHigh = false,
): { x: number; y: number } | null {
  const targetCx = target.x + target.w / 2;
  const targetCy = target.y + target.h / 2;
  const ordered = [...rects].sort((a, b) => {
    const da = (a.x + a.w / 2 - targetCx) ** 2 + (a.y + a.h / 2 - targetCy) ** 2;
    const db = (b.x + b.w / 2 - targetCx) ** 2 + (b.y + b.h / 2 - targetCy) ** 2;
    return da - db || a.y - b.y || a.x - b.x;
  });
  for (const rect of ordered) {
    const spot = placeAdjacentTo(rects, rect, w, h, [], alignment, preferHigh);
    if (spot) return spot;
  }
  return null;
}

/**
 * Deterministic, strictly non-overlapping placement per floor.
 *
 * Rooms are grown outward from the floor's entry along the link/door graph:
 * every linked room is seated against the wall of the room that connects it,
 * on the requested side when free and on the nearest free side otherwise. The
 * old zone bands left empty aisles between bands, which stranded private rooms
 * (offices, studies) away from the corridor their doors pointed at.
 */
/**
 * Stack each upper storey over the storey below it using its stair/elevator
 * links. Floors are solved independently, so a landing room can drift away
 * from the stair that arrives on it; the flight then no longer lands at the
 * same (x, y). Shift whole floors (never individual rooms, which could create
 * overlaps) by the delta that satisfies the majority of vertical links
 * between each consecutive floor pair. Elevators are treated like stairs so
 * their shafts stack too.
 */
interface CoreComponent {
  roomsByFloor: Map<number, RoomDef>;
  lowestFloor: number;
  maxW: number;
  maxH: number;
  /** Slot center and shared footprint, set after the lowest floor is solved. */
  slot: { cx: number; cy: number; w: number; h: number } | null;
}

/**
 * Group every stairs/elevator shaft into a component with one room per floor.
 * The lowest floor of each component is solved naturally; its landing center
 * and the largest footprint in the shaft define a slot that every upper floor
 * reserves BEFORE placing its rooms. That gives identical slot geometry on
 * all floors for one or many disjoint cores, with no whole-floor translation
 * and therefore no upper-floor cantilever drift.
 */
function planVerticalCoreComponents(
  variant: VariantDef,
  floorByRoom: Map<string, number>,
): { components: CoreComponent[]; roomToComponent: Map<string, number> } {
  const components: CoreComponent[] = [];
  const roomToComponent = new Map<string, number>();
  const roomById = new Map(variant.rooms.map((room) => [room.id, room]));
  const vertical = (variant.stairs ?? []).filter(
    (stair) =>
      stair.kind === "stairs" || stair.kind === "ladder" || stair.kind === "elevator",
  );
  type Link = { a: RoomDef; b: RoomDef; floorA: number; floorB: number };
  const links: Link[] = [];
  for (const stair of vertical) {
    const a = roomById.get(stair.fromRoomId);
    const b = roomById.get(stair.toRoomId);
    if (!a || !b) continue;
    const floorA = floorByRoom.get(a.id) ?? 0;
    const floorB = floorByRoom.get(b.id) ?? 0;
    if (floorA === floorB) continue;
    links.push({ a, b, floorA, floorB });
  }
  if (links.length === 0) return { components, roomToComponent };

  // Union-find over rooms connected by vertical links; a landing shared by
  // floor 0->1 and floor 1->2 stays one shaft.
  const parent = new Map<string, string>();
  const find = (id: string): string => {
    let root = id;
    while (parent.get(root) && parent.get(root) !== root) root = parent.get(root)!;
    let current = id;
    while (current !== root) {
      const next = parent.get(current) ?? root;
      parent.set(current, root);
      current = next;
    }
    return root;
  };
  const union = (a: string, b: string): void => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent.set(ra, rb);
  };
  for (const link of links) {
    if (!parent.has(link.a.id)) parent.set(link.a.id, link.a.id);
    if (!parent.has(link.b.id)) parent.set(link.b.id, link.b.id);
    union(link.a.id, link.b.id);
  }
  const componentRooms = new Map<string, Set<string>>();
  for (const id of parent.keys()) {
    const root = find(id);
    const group = componentRooms.get(root) ?? new Set<string>();
    group.add(id);
    componentRooms.set(root, group);
  }

  // Preserve first-link order so slot placement is deterministic.
  const orderedRoots: string[] = [];
  for (const link of links) {
    const root = find(link.a.id);
    if (!orderedRoots.includes(root)) orderedRoots.push(root);
  }
  for (const root of orderedRoots) {
    const roomIds = [...(componentRooms.get(root) ?? [])];
    const byFloor = new Map<number, RoomDef[]>();
    for (const id of roomIds) {
      const room = roomById.get(id);
      if (!room) continue;
      const floor = floorByRoom.get(id) ?? 0;
      const list = byFloor.get(floor) ?? [];
      list.push(room);
      byFloor.set(floor, list);
    }
    // A shaft with two different rooms on the same floor cannot share one
    // slot; leave that malformed link to the legacy alignment fallback.
    if (byFloor.size < 2 || [...byFloor.values()].some((list) => list.length > 1)) continue;
    let slotW = 0;
    let slotH = 0;
    for (const id of roomIds) {
      const room = roomById.get(id);
      if (!room) continue;
      const size = roomFootprintFor(room);
      slotW = Math.max(slotW, size.w);
      slotH = Math.max(slotH, size.h);
    }
    if (slotW <= 0 || slotH <= 0) continue;
    const floorsOfComponent = [...byFloor.keys()].sort((a, b) => a - b);
    const index = components.length;
    components.push({
      roomsByFloor: new Map([...byFloor.entries()].map(([floor, list]) => [floor, list[0]!])),
      lowestFloor: floorsOfComponent[0]!,
      maxW: slotW,
      maxH: slotH,
      slot: null,
    });
    for (const list of byFloor.values()) {
      for (const room of list) roomToComponent.set(room.id, index);
    }
  }
  return { components, roomToComponent };
}

function alignFloorsByVerticalLinks(
  variant: VariantDef,
  placed: PlacedRoom[],
  reservedRoomIds: Set<string>,
): void {
  const byId = new Map(placed.map((placement) => [placement.room.id, placement]));
  const floors = [...new Set(placed.map((placement) => placement.floor))].sort((a, b) => a - b);
  const vertical = (variant.stairs ?? []).filter(
    (stair) =>
      (stair.kind === "stairs" || stair.kind === "ladder" || stair.kind === "elevator") &&
      !reservedRoomIds.has(stair.fromRoomId) &&
      !reservedRoomIds.has(stair.toRoomId),
  );
  if (vertical.length === 0 || floors.length < 2) return;

  for (let index = 0; index < floors.length - 1; index += 1) {
    const lowerFloor = floors[index]!;
    const upperFloor = floors[index + 1]!;
    const links: Array<{ dx: number; dy: number }> = [];
    for (const stair of vertical) {
      const a = byId.get(stair.fromRoomId);
      const b = byId.get(stair.toRoomId);
      if (!a || !b) continue;
      let lower: PlacedRoom | null = null;
      let upper: PlacedRoom | null = null;
      if (a.floor === lowerFloor && b.floor === upperFloor) {
        lower = a;
        upper = b;
      } else if (b.floor === lowerFloor && a.floor === upperFloor) {
        lower = b;
        upper = a;
      }
      if (!lower || !upper) continue;
      links.push({
        dx: lower.x + lower.w / 2 - (upper.x + upper.w / 2),
        dy: lower.y + lower.h / 2 - (upper.y + upper.h / 2),
      });
    }
    if (links.length === 0) continue;
    // Deterministic mode: prefer the delta shared by the most links; ties go
    // to the earliest declared link.
    const groups = new Map<string, { count: number; dx: number; dy: number }>();
    for (const link of links) {
      const key = `${Math.round(link.dx * 100)}:${Math.round(link.dy * 100)}`;
      const existing = groups.get(key);
      if (existing) existing.count += 1;
      else groups.set(key, { count: 1, dx: link.dx, dy: link.dy });
    }
    let best: { count: number; dx: number; dy: number } | null = null;
    for (const group of groups.values()) {
      if (!best || group.count > best.count) best = group;
    }
    if (!best) continue;
    for (const placement of placed) {
      if (placement.floor !== upperFloor) continue;
      if (reservedRoomIds.has(placement.room.id)) continue;
      placement.x += best.dx;
      placement.y += best.dy;
    }
  }
}

export function solveFloorplan(
  variant: VariantDef,
  floorByRoom: Map<string, number>,
): FloorplanResult {
  const warnings: PlanWarning[] = [];
  const placed: PlacedRoom[] = [];
  const rectsByFloor = new Map<number, Rect[]>();
  const roomById = new Map(variant.rooms.map((room) => [room.id, room]));
  const floors = [...new Set(variant.rooms.map((room) => floorByRoom.get(room.id) ?? 0))].sort(
    (a, b) => a - b,
  );
  const sidePreferences = buildSidePreferences(variant.rooms, floorByRoom);
  const corePlan = planVerticalCoreComponents(variant, floorByRoom);
  const reservedRoomIds = new Set(corePlan.roomToComponent.keys());

  for (const floor of floors) {
    const rooms = variant.rooms
      .filter((room) => (floorByRoom.get(room.id) ?? 0) === floor)
      .sort((a, b) => {
        const order = roomOrderEntry(a) - roomOrderEntry(b);
        return order || a.id.localeCompare(b.id);
      });
    const floorIds = new Set(rooms.map((room) => room.id));
    const adjacency = buildFloorAdjacency(floorIds, variant.doors ?? []);
    const forPlacement = rooms;
    for (const room of forPlacement) {
      for (const link of room.links ?? []) {
        if (link.to !== room.id && floorIds.has(link.to) && horizontalRelation(link.relation)) {
          if (!adjacency.has(room.id)) adjacency.set(room.id, new Set());
          if (!adjacency.has(link.to)) adjacency.set(link.to, new Set());
          adjacency.get(room.id)!.add(link.to);
          adjacency.get(link.to)!.add(room.id);
        }
      }
    }
    const breakLinkCount = (placements: PlacedRoom[]): number => {
      const byId = new Map(placements.map((placement) => [placement.room.id, placement]));
      let broken = 0;
      for (const room of forPlacement) {
        for (const link of room.links ?? []) {
          if (!horizontalRelation(link.relation)) continue;
          const a = byId.get(room.id);
          const b = byId.get(link.to);
          if (!a || !b) continue;
          if (!sharedWall(a, b)) broken += 1;
        }
      }
      return broken;
    };

    const buildAttempt = (
      compare: (a: RoomDef, b: RoomDef) => number,
      alignment: PlanAlignment,
      preferHigh: boolean,
    ): { placements: PlacedRoom[]; broken: number; exteriorPenalty: number } => {
      const rects: Rect[] = [];
      const placedOnFloor = new Map<string, PlacedRoom>();
      const floorPlacements: PlacedRoom[] = [];

      const floorCores: Array<{ room: RoomDef; x: number; y: number; w: number; h: number }> = [];
      for (const component of corePlan.components) {
        if (component.lowestFloor === floor || !component.slot) continue;
        const room = component.roomsByFloor.get(floor);
        if (!room) continue;
        const size = roomFootprintFor(room);
        floorCores.push({
          room,
          x: component.slot.cx - size.w / 2,
          y: component.slot.cy - size.h / 2,
          w: size.w,
          h: size.h,
        });
      }
      for (const core of floorCores) {
        const placement: PlacedRoom = {
          room: core.room,
          x: core.x,
          y: core.y,
          w: core.w,
          h: core.h,
          floor,
        };
        rects.push({ x: placement.x, y: placement.y, w: placement.w, h: placement.h });
        placedOnFloor.set(core.room.id, placement);
        floorPlacements.push(placement);
      }

      const seat = (room: RoomDef, base: PlacedRoom | null): void => {
        const size = roomFootprintFor(room);
        const preferred = base
          ? sidePreferences.get(`${base.room.id}>${room.id}`) ?? []
          : [];
        let spot: { x: number; y: number } | null = null;
        if (base) {
          const baseRect = { x: base.x, y: base.y, w: base.w, h: base.h };
          spot = placeAdjacentTo(
            rects,
            baseRect,
            size.w,
            size.h,
            preferred,
            alignment,
            preferHigh,
          );
          if (!spot) {
            spot = nearestClusterSpot(
              rects,
              baseRect,
              size.w,
              size.h,
              alignment,
              preferHigh,
            );
          }
        }
        if (!spot) spot = nearestFree(rects, base?.x ?? 0, base?.y ?? 0, size.w, size.h);
        const placement: PlacedRoom = { room, x: spot.x, y: spot.y, w: size.w, h: size.h, floor };
        rects.push({ x: placement.x, y: placement.y, w: placement.w, h: placement.h });
        placedOnFloor.set(room.id, placement);
        floorPlacements.push(placement);
      };

      const seed = pickFloorSeed(forPlacement);
      if (seed) {
        if (!placedOnFloor.has(seed.id)) seat(seed, null);
        const queue = [
          seed.id,
          ...floorCores.map((core) => core.room.id).filter((id) => id !== seed.id),
        ];
        for (let head = 0; head < queue.length; head += 1) {
          const currentId = queue[head]!;
          const neighbors = [...(adjacency.get(currentId) ?? [])]
            .filter((id) => !placedOnFloor.has(id))
            .map((id) => roomById.get(id))
            .filter((room): room is RoomDef => !!room)
            .filter((room) => (floorByRoom.get(room.id) ?? 0) === floor)
            .sort(
              (a, b) =>
                placementPriority(a) - placementPriority(b) || compare(a, b),
            );
          for (const neighbor of neighbors) {
            if (placedOnFloor.has(neighbor.id)) continue;
            // Prefer an already-placed safe-spine neighbour over a service or
            // private parent, so a pantry/study opens onto the corridor rather
            // than being seated behind the kitchen it also links to.
            const linkedPlaced = (neighbor.links ?? [])
              .map((link) => placedOnFloor.get(link.to))
              .filter((placement): placement is PlacedRoom => !!placement)
              .sort(
                (a, b) =>
                  placementPriority(a.room) - placementPriority(b.room) ||
                  a.room.id.localeCompare(b.room.id),
              )[0];
            seat(neighbor, linkedPlaced ?? placedOnFloor.get(currentId) ?? null);
            queue.push(neighbor.id);
          }
        }
      }
      // Rooms cut off from the entry graph still attach to the floor's hub
      // instead of floating on their own island.
      const remaining = forPlacement
        .filter((room) => !placedOnFloor.has(room.id))
        .sort(
          (a, b) =>
            placementPriority(a) - placementPriority(b) ||
            a.id.localeCompare(b.id),
        );
      for (const room of remaining) {
        const placedList = [...placedOnFloor.values()];
        const hub =
          placedList
            .slice()
            .sort(
              (a, b) =>
                zoneRank(a.room) - zoneRank(b.room) ||
                roomOrderEntry(a.room) - roomOrderEntry(b.room) ||
                a.room.id.localeCompare(b.room.id),
            )[0] ?? null;
        seat(room, hub);
      }
      const exteriorRoomIds = new Set(
        exteriorSegments(floorPlacements).map((segment) => segment.roomId),
      );
      let exteriorPenalty = 0;
      for (const placement of floorPlacements) {
        if (exteriorRoomIds.has(placement.room.id)) continue;
        if (roomNeedsExteriorDoor(placement.room)) exteriorPenalty += 1;
        else if (isHabitableRoom(placement.room)) exteriorPenalty += 0.25;
      }
      return {
        placements: floorPlacements,
        broken: breakLinkCount(floorPlacements),
        exteriorPenalty,
      };
    };

    // Link directions can conflict (two rooms want the same wall, or a study
    // claims the wall behind the entry). A single greedy sibling order can box
    // a corridor in and leave one linked room detached. Try a few deterministic
    // orders and keep the first layout where every same-floor link is a real
    // shared wall; otherwise keep the one with the fewest broken links.
    //
    // Open grounds (parks, plazas, waterfronts) place the hero open space
    // before small pods: otherwise a 2x2 shed can claim the centre of the
    // promenade wall and push the great lawn to the far edge of the map.
    const areaDesc = (a: RoomDef, b: RoomDef): number => {
      const areaA = roomFootprintFor(a).w * roomFootprintFor(a).h;
      const areaB = roomFootprintFor(b).w * roomFootprintFor(b).h;
      return areaB - areaA || a.id.localeCompare(b.id);
    };
    const areaAsc = (a: RoomDef, b: RoomDef): number => {
      const areaA = roomFootprintFor(a).w * roomFootprintFor(a).h;
      const areaB = roomFootprintFor(b).w * roomFootprintFor(b).h;
      return areaA - areaB || a.id.localeCompare(b.id);
    };
    const zoneAsc = (a: RoomDef, b: RoomDef): number =>
      zoneRank(a) - zoneRank(b) || a.id.localeCompare(b.id);
    const zoneDesc = (a: RoomDef, b: RoomDef): number =>
      zoneRank(b) - zoneRank(a) || a.id.localeCompare(b.id);
    const openFloor =
      rooms.filter((room) => inferRoomZone(room) === "outdoor").length >= 2;
    const comparators: Array<(a: RoomDef, b: RoomDef) => number> = openFloor
      ? [areaDesc, zoneAsc, zoneDesc, areaAsc]
      : [zoneAsc, zoneDesc, areaDesc, areaAsc];
    let best: { placements: PlacedRoom[]; broken: number; exteriorPenalty: number } | null = null;
    const attemptScore = (attempt: { broken: number; exteriorPenalty: number }): number =>
      attempt.broken * 2 + attempt.exteriorPenalty;
    outer: for (const alignment of ["center", "start", "end"] as PlanAlignment[]) {
      for (const preferHigh of [false, true]) {
        for (const compare of comparators) {
          const attempt = buildAttempt(compare, alignment, preferHigh);
          if (!best || attemptScore(attempt) < attemptScore(best)) best = attempt;
          if (best.broken === 0 && best.exteriorPenalty === 0) break outer;
        }
      }
    }
    const floorPlacements = best?.placements ?? [];

    // Manual offsets: compare each shifted room against every other room's
    // current seat (not just rooms already processed) so an offset can never
    // silently push an unprocessed room away or skip its overlap warning.
    const baseRects = new Map(
      floorPlacements.map((placement) => [
        placement.room.id,
        { x: placement.x, y: placement.y, w: placement.w, h: placement.h },
      ]),
    );
    const finalPositions = new Map<string, Rect>();
    for (const placement of floorPlacements) {
      const offset: GridOffset | undefined = reservedRoomIds.has(placement.room.id)
        ? undefined
        : placement.room.manualLayoutOffset;
      let x = placement.x + (offset?.x ?? 0);
      let y = placement.y + (offset?.y ?? 0);
      const others = floorPlacements
        .filter((candidate) => candidate.room.id !== placement.room.id)
        .map(
          (candidate) =>
            finalPositions.get(candidate.room.id) ?? baseRects.get(candidate.room.id)!,
        );
      if (collides(others, x, y, placement.w, placement.h)) {
        if (offset) {
          warnings.push({
            code: "MANUAL_OVERLAP",
            roomId: placement.room.id,
            placedAt: { x, y, floor },
            message: `Manual offset for ${placement.room.name} overlaps another room; snapped to the nearest clear position.`,
          });
        }
        const free = nearestFree(others, x, y, placement.w, placement.h);
        x = free.x;
        y = free.y;
      }
      placement.x = x;
      placement.y = y;
      finalPositions.set(placement.room.id, {
        x,
        y,
        w: placement.w,
        h: placement.h,
      });
    }
    const finalRects = floorPlacements.map((placement) => ({
      x: placement.x,
      y: placement.y,
      w: placement.w,
      h: placement.h,
    }));
    rectsByFloor.set(floor, finalRects);
    placed.push(...floorPlacements);
    // Once a shaft's lowest floor is final, freeze its shared slot center so
    // every upper floor reserves the exact same footprint before placement.
    for (const component of corePlan.components) {
      if (component.lowestFloor !== floor || component.slot) continue;
      const room = component.roomsByFloor.get(floor);
      const placement = room
        ? floorPlacements.find((candidate) => candidate.room.id === room.id)
        : undefined;
      if (!placement) continue;
      component.slot = {
        cx: placement.x + placement.w / 2,
        cy: placement.y + placement.h / 2,
        w: component.maxW,
        h: component.maxH,
      };
    }
  }

  // A reserved core slot can land far from the floor's other rooms when the
  // model uses a living room as a stair landing. If a room ends up with no
  // shared wall on its floor, seat it against a linked neighbour (or the
  // nearest room) so no room ships as an isolated island.
  {
    const byFloor = new Map<number, PlacedRoom[]>();
    for (const placement of placed) {
      const list = byFloor.get(placement.floor) ?? [];
      list.push(placement);
      byFloor.set(placement.floor, list);
    }
    for (const floorRooms of byFloor.values()) {
      if (floorRooms.length < 2) continue;
      const roomById = new Map(floorRooms.map((placement) => [placement.room.id, placement]));
      for (const placement of floorRooms) {
        // Only reserved vertical-core rooms can be stranded by a slot; normal
        // rooms are seated by the BFS and legacy fixtures must keep their
        // documented breaks for the quality critic.
        if (!reservedRoomIds.has(placement.room.id)) continue;
        const touches = floorRooms.some(
          (other) => other.room.id !== placement.room.id && sharedWall(placement, other),
        );
        if (touches) continue;
        let neighbor: PlacedRoom | null = null;
        let preferred: PlanSide[] = [];
        for (const link of placement.room.links ?? []) {
          if (!horizontalRelation(link.relation)) continue;
          const target = roomById.get(link.to);
          if (!target) continue;
          neighbor = target;
          preferred = sidesForRelation(link.relation);
          break;
        }
        // A core room with only vertical links must stay stacked above its
        // shaft; only re-seat it when a same-floor link says where it belongs.
        if (!neighbor) continue;
        const others = floorRooms
          .filter((other) => other.room.id !== placement.room.id)
          .map((other) => ({ x: other.x, y: other.y, w: other.w, h: other.h }));
        const spot =
          placeAdjacentTo(others, neighbor, placement.w, placement.h, preferred, "center", false) ??
          nearestFree(others, neighbor.x, neighbor.y, placement.w, placement.h);
        placement.x = spot.x;
        placement.y = spot.y;
      }
    }
  }

  alignFloorsByVerticalLinks(variant, placed, reservedRoomIds);

  // Relative-direction diagnostics: zoning deliberately owns the geometry, so
  // only genuinely conflicting duplicate requests are reported.
  const placedByRoom = new Map(placed.map((placement) => [placement.room.id, placement]));
  const requested = new Map<string, string>();
  for (const room of variant.rooms) {
    for (const link of room.links ?? []) {
      if (!horizontalRelation(link.relation)) continue;
      const key = `${room.floor ?? 0}:${link.to}:${link.relation}`;
      const firstRoomId = requested.get(key);
      if (firstRoomId && firstRoomId !== room.id) {
        const target = placedByRoom.get(room.id);
        const anchor = placedByRoom.get(link.to);
        // A long promenade wall can seat several rooms side by side on the
        // same side. Only warn when the duplicate request was actually lost.
        const satisfied =
          !!target && !!anchor && relationSatisfied(target, anchor, link.relation);
        if (!satisfied) {
          warnings.push({
            code: "LAYOUT_CONFLICT",
            roomId: room.id,
            requestedRel: link.relation,
            ...(target
              ? { placedAt: { x: target.x, y: target.y, floor: target.floor } }
              : {}),
            message: `Room ${room.name} requested ${link.relation} ${roomById.get(link.to)?.name ?? link.to}, already claimed by ${firstRoomId}; placed at a non-overlapping slot.`,
          });
        }
      } else if (!firstRoomId) {
        requested.set(key, room.id);
      }
    }
  }
  for (const room of variant.rooms) {
    if (!placedByRoom.has(room.id)) {
      // Defensive: every room must be present for a stable render.
      const floor = floorByRoom.get(room.id) ?? 0;
      const size = roomFootprintFor(room);
      const rects = rectsByFloor.get(floor) ?? [];
      const spot = nearestFree(rects, 0, 0, size.w, size.h);
      const placedRoom: PlacedRoom = {
        room,
        x: spot.x,
        y: spot.y,
        w: size.w,
        h: size.h,
        floor,
      };
      placed.push(placedRoom);
      rects.push(placedRoom);
      placedByRoom.set(room.id, placedRoom);
      warnings.push({
        code: "DISCONNECTED_ROOM",
        roomId: room.id,
        placedAt: { x: spot.x, y: spot.y, floor },
        message: `Room ${room.name} has no relative link; placed at a free cell.`,
      });
    }
  }

  return { rooms: placed, floorByRoom, warnings };
}

// ---------------------------------------------------------------------------
// Doors, windows and stairs
// ---------------------------------------------------------------------------

export interface SharedWall {
  axis: "x" | "y";
  /** Coordinate of the wall line. */
  at: number;
  /** Start/end of the shared overlap on the other axis. */
  start: number;
  end: number;
  /** Unit normal pointing from the wall into room `a`. */
  into: -1 | 1;
}

/** The shared wall between two adjacent same-floor rooms, if any. */
export function sharedWall(a: Rect & { floor: number }, b: Rect & { floor: number }): SharedWall | null {
  if (a.floor !== b.floor) return null;
  const eps = 0.01;
  const overlapY = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  const overlapX = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  if (Math.abs(a.x + a.w - b.x) < eps && overlapY > eps) {
    return { axis: "x", at: a.x + a.w, start: Math.max(a.y, b.y), end: Math.min(a.y + a.h, b.y + b.h), into: -1 };
  }
  if (Math.abs(b.x + b.w - a.x) < eps && overlapY > eps) {
    return { axis: "x", at: a.x, start: Math.max(a.y, b.y), end: Math.min(a.y + a.h, b.y + b.h), into: 1 };
  }
  if (Math.abs(a.y + a.h - b.y) < eps && overlapX > eps) {
    return { axis: "y", at: a.y + a.h, start: Math.max(a.x, b.x), end: Math.min(a.x + a.w, b.x + b.w), into: -1 };
  }
  if (Math.abs(b.y + b.h - a.y) < eps && overlapX > eps) {
    return { axis: "y", at: a.y, start: Math.max(a.x, b.x), end: Math.min(a.x + a.w, b.x + b.w), into: 1 };
  }
  return null;
}

export interface DoorPlacement {
  door: DoorDef;
  aId: string;
  bId: string;
  wall: SharedWall;
  /** Center of the opening in world coordinates. */
  center: Point;
  /** Length of the opening along the wall. */
  width: number;
}

export function doorOpenings(
  variant: VariantDef,
  placed: PlacedRoom[],
): DoorPlacement[] {
  const byId = new Map(placed.map((placement) => [placement.room.id, placement]));
  const result: DoorPlacement[] = [];
  for (const door of variant.doors) {
    const a = byId.get(door.aRoomId);
    const b = byId.get(door.bRoomId);
    if (!a || !b) continue;
    // A door between two floors is not a wall opening; vertical travel belongs
    // to stairs/elevators. Never draw a door floating on one floor's wall.
    if (a.floor !== b.floor) continue;
    let wall = sharedWall(a, b);
    let width = wall ? Math.min(1.1, Math.max(0.7, (wall.end - wall.start) * 0.35)) : 0.9;
    if (!wall) {
      // Rooms separated by an aisle or on non-adjacent edges: seat the door in
      // the facing wall of the a-room so it never floats on an open seam.
      const ax = a.x + a.w / 2;
      const ay = a.y + a.h / 2;
      const bx = b.x + b.w / 2;
      const by = b.y + b.h / 2;
      const dx = bx - ax;
      const dy = by - ay;
      if (Math.abs(dy) >= Math.abs(dx)) {
        const south = dy >= 0;
        const at = south ? a.y + a.h : a.y;
        const lo = Math.max(a.x, b.x);
        const hi = Math.min(a.x + a.w, b.x + b.w);
        const centerX = hi > lo ? (lo + hi) / 2 : Math.max(a.x + 0.4, Math.min(a.x + a.w - 0.4, bx));
        const start = Math.max(a.x, centerX - width / 2);
        const end = Math.min(a.x + a.w, centerX + width / 2);
        wall = { axis: "y", at, start, end, into: south ? -1 : 1 };
        width = Math.max(0.5, end - start);
      } else {
        const east = dx >= 0;
        const at = east ? a.x + a.w : a.x;
        const lo = Math.max(a.y, b.y);
        const hi = Math.min(a.y + a.h, b.y + b.h);
        const centerY = hi > lo ? (lo + hi) / 2 : Math.max(a.y + 0.4, Math.min(a.y + a.h - 0.4, by));
        const start = Math.max(a.y, centerY - width / 2);
        const end = Math.min(a.y + a.h, centerY + width / 2);
        wall = { axis: "x", at, start, end, into: east ? -1 : 1 };
        width = Math.max(0.5, end - start);
      }
    }
    const span = wall.end - wall.start;
    const center =
      wall.axis === "x"
        ? { x: wall.at, y: wall.start + span / 2 }
        : { x: wall.start + span / 2, y: wall.at };
    result.push({
      door,
      aId: door.aRoomId,
      bId: door.bRoomId,
      wall,
      center,
      width,
    });
  }
  return result;
}

export interface ExteriorSegment {
  axis: "x" | "y";
  at: number;
  start: number;
  end: number;
  /** Outward normal from the room. */
  outward: -1 | 1;
  floor: number;
  roomId: string;
}

/**
 * Exterior wall segments: edges of a room rectangle not covered by another
 * room on the same floor. Windows only ever sit on these.
 */
export function exteriorSegments(placed: PlacedRoom[]): ExteriorSegment[] {
  const segments: ExteriorSegment[] = [];
  for (const room of placed) {
    const others = placed.filter((other) => other.floor === room.floor && other.room.id !== room.room.id);
    // West wall (x = room.x)
    let gaps: Array<[number, number]> = [[room.y, room.y + room.h]];
    for (const other of others) {
      if (Math.abs(other.x + other.w - room.x) < 0.01 && rangesOverlap(other.y, other.y + other.h, room.y, room.y + room.h)) {
        gaps = subtractGaps(gaps, other.y, other.y + other.h);
      }
    }
    for (const [start, end] of gaps) {
      if (end - start > 0.2) {
        segments.push({ axis: "x", at: room.x, start, end, outward: -1, floor: room.floor, roomId: room.room.id });
      }
    }
    // East wall
    gaps = [[room.y, room.y + room.h]];
    for (const other of others) {
      if (Math.abs(other.x - (room.x + room.w)) < 0.01 && rangesOverlap(other.y, other.y + other.h, room.y, room.y + room.h)) {
        gaps = subtractGaps(gaps, other.y, other.y + other.h);
      }
    }
    for (const [start, end] of gaps) {
      if (end - start > 0.2) {
        segments.push({ axis: "x", at: room.x + room.w, start, end, outward: 1, floor: room.floor, roomId: room.room.id });
      }
    }
    // North wall (y = room.y)
    gaps = [[room.x, room.x + room.w]];
    for (const other of others) {
      if (Math.abs(other.y + other.h - room.y) < 0.01 && rangesOverlap(other.x, other.x + other.w, room.x, room.x + room.w)) {
        gaps = subtractGaps(gaps, other.x, other.x + other.w);
      }
    }
    for (const [start, end] of gaps) {
      if (end - start > 0.2) {
        segments.push({ axis: "y", at: room.y, start, end, outward: -1, floor: room.floor, roomId: room.room.id });
      }
    }
    // South wall
    gaps = [[room.x, room.x + room.w]];
    for (const other of others) {
      if (Math.abs(other.y - (room.y + room.h)) < 0.01 && rangesOverlap(other.x, other.x + other.w, room.x, room.x + room.w)) {
        gaps = subtractGaps(gaps, other.x, other.x + other.w);
      }
    }
    for (const [start, end] of gaps) {
      if (end - start > 0.2) {
        segments.push({ axis: "y", at: room.y + room.h, start, end, outward: 1, floor: room.floor, roomId: room.room.id });
      }
    }
  }
  return segments;
}

function rangesOverlap(a0: number, a1: number, b0: number, b1: number): boolean {
  return Math.min(a1, b1) - Math.max(a0, b0) > 0.01;
}

function subtractGaps(gaps: Array<[number, number]>, cutStart: number, cutEnd: number): Array<[number, number]> {
  const result: Array<[number, number]> = [];
  for (const [start, end] of gaps) {
    if (cutEnd <= start || cutStart >= end) {
      result.push([start, end]);
      continue;
    }
    if (cutStart > start) result.push([start, Math.min(cutStart, end)]);
    if (cutEnd < end) result.push([Math.max(cutEnd, start), end]);
  }
  return result;
}

/** Window width/height classes by room role. */
export function windowStyleFor(room: RoomDef): { style: WindowDef["style"]; width: number; frosted: boolean } {
  const name = lower(room.name);
  if (
    room.role === "bath" ||
    name.includes("bath") ||
    name.includes("wc") ||
    name.includes("privy") ||
    name.includes("cloak")
  ) {
    return { style: "small", width: 0.22, frosted: true };
  }
  if (room.role === "kitchen" || name.includes("scullery") || name.includes("larder")) {
    return { style: "small", width: 0.34, frosted: false };
  }
  if (room.role === "living" || room.role === "dining" || room.role === "study" || room.role === "sleep") {
    return { style: "wide", width: 0.58, frosted: false };
  }
  if (room.role === "entry" || room.role === "hall") {
    return { style: "tall", width: 0.36, frosted: false };
  }
  return { style: "wide", width: 0.44, frosted: false };
}

/**
 * Resolve the effective window list: explicit WindowDef entries are kept and
 * validated against exterior walls, and a deterministic inferred set fills in
 * rooms that have no explicit windows. Interior partitions are never used.
 */
export function resolveWindows(
  variant: VariantDef,
  placed: PlacedRoom[],
): WindowDef[] {
  const segments = exteriorSegments(placed);
  const byRoom = new Map<string, ExteriorSegment[]>();
  for (const segment of segments) {
    const list = byRoom.get(segment.roomId) ?? [];
    list.push(segment);
    byRoom.set(segment.roomId, list);
  }
  const wallKey = (axis: "x" | "y", outward: -1 | 1): "n" | "s" | "e" | "w" =>
    axis === "x" ? (outward > 0 ? "e" : "w") : outward > 0 ? "s" : "n";
  const roomWallSpan = (room: PlacedRoom, axis: "x" | "y"): { start: number; length: number } =>
    axis === "x"
      ? { start: room.y, length: room.h }
      : { start: room.x, length: room.w };
  const segmentForWindow = (
    room: PlacedRoom,
    window: WindowDef,
  ): ExteriorSegment | null => {
    const axis = window.wall === "e" || window.wall === "w" ? "x" : "y";
    const outward =
      window.wall === "e" ? 1 : window.wall === "w" ? -1 : window.wall === "s" ? 1 : -1;
    const span = roomWallSpan(room, axis);
    const center = span.start + span.length * clamp(window.offset ?? 0.5, 0.05, 0.95);
    const candidates = (byRoom.get(room.room.id) ?? []).filter(
      (candidate) => candidate.axis === axis && candidate.outward === outward,
    );
    // The most-overlapping exterior segment wins; a center that only touches a
    // shared wall is rejected (windows never sit on interior partitions).
    let best: ExteriorSegment | null = null;
    let bestOverlap = 0;
    for (const candidate of candidates) {
      const overlap = Math.min(candidate.end, center + 0.25) - Math.max(candidate.start, center - 0.25);
      if (overlap > bestOverlap) {
        bestOverlap = overlap;
        best = candidate;
      }
    }
    return bestOverlap > 0 ? best : null;
  };

  const result: WindowDef[] = [];
  const explicitRooms = new Set<string>();
  for (const window of variant.windows ?? []) {
    const room = placed.find((candidate) => candidate.room.id === window.roomId);
    if (!room) continue;
    if (!segmentForWindow(room, window)) continue;
    result.push(window);
    explicitRooms.add(room.room.id);
  }
  for (const placement of placed) {
    const room = placement.room;
    if (explicitRooms.has(room.id)) continue;
    if (inferRoomZone(room) === "outdoor") continue;
    const candidates = byRoom.get(room.id) ?? [];
    if (candidates.length === 0) continue;
    const style = windowStyleFor(room);
    // Prefer the longest exterior segment (usually the back wall).
    const chosen = [...candidates].sort((a, b) => {
      const lenA = a.end - a.start;
      const lenB = b.end - b.start;
      return lenB - lenA || a.axis.localeCompare(b.axis) || a.at - b.at;
    })[0]!;
    const wall = wallKey(chosen.axis, chosen.outward);
    const span = roomWallSpan(placement, chosen.axis);
    const segmentLength = chosen.end - chosen.start;
    const center = (chosen.start + chosen.end) / 2;
    const offset = clamp((center - span.start) / span.length, 0.05, 0.95);
    const widthFraction = Math.min(
      style.width,
      Math.max(0.08, (segmentLength / span.length) * 0.82),
    );
    result.push({
      id: `auto_win_${room.id}_${wall}`,
      roomId: room.id,
      wall,
      offset,
      width: widthFraction,
      style: style.style,
      frosted: style.frosted,
      curtain: inferRoomZone(room) === "private",
    });
    // Larger living/dining/study rooms get a second window on another wall.
    const extra = candidates.find(
      (candidate) =>
        candidate !== chosen &&
        wallKey(candidate.axis, candidate.outward) !== wall &&
        candidate.end - candidate.start > 2.2,
    );
    if (extra && (room.role === "living" || room.role === "dining" || room.role === "study")) {
      const extraWall = wallKey(extra.axis, extra.outward);
      const extraSpan = roomWallSpan(placement, extra.axis);
      const extraCenter = (extra.start + extra.end) / 2;
      result.push({
        id: `auto_win_${room.id}_${extraWall}`,
        roomId: room.id,
        wall: extraWall,
        offset: clamp((extraCenter - extraSpan.start) / extraSpan.length, 0.05, 0.95),
        width: Math.min(0.44, Math.max(0.08, ((extra.end - extra.start) / extraSpan.length) * 0.82)),
        style: "wide",
      });
    }
  }
  return result;
}

export interface StairWedge {
  stairId: string;
  kind: "stairs" | "ladder";
  roomId: string;
  floor: number;
  /** Footprint of the under-stair volume in world units. */
  x: number;
  y: number;
  w: number;
  d: number;
  /** Height at the tall (high) end and the shallow end. */
  hHigh: number;
  hLow: number;
  /** Direction of the descent: the high end is at (x,y) when false. */
  highAtStart: boolean;
  /** Use label derived from the flight, e.g. "coat closet". */
  use: "coat closet" | "shelving" | "boot cubby";
}

/**
 * Cross-floor stair alignment. Both floors use the same (x, y) footprint so
 * the flight stacks directly over the arrival hall's landing.
 */

// ---------------------------------------------------------------------------
// Vertical circulation hardening
// ---------------------------------------------------------------------------

export interface StairHardeningOptions {
  /** Add a dedicated Stair Landing when a floor has no safe circulation host. */
  allowNewRooms?: boolean;
}

interface StairShaft {
  roomsByFloor: Map<number, string>;
}

function explicitRoomFloor(room: Pick<RoomDef, "floor">): number {
  return typeof room.floor === "number" && Number.isFinite(room.floor)
    ? Math.trunc(room.floor)
    : 0;
}

function normalizedRoomName(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function stairHostScore(room: RoomDef, preferredName = ""): number {
  let score = isStairBannedRoom(room) ? -1000 : 0;
  if (isStairCoreRoom(room)) score += 80;
  if (/\b(?:stair|staircase|landing|hall|corridor|passage|lobby|vestibule|foyer|core)\b/i.test(room.name)) {
    score += 30;
  }
  if (room.role === "hall") score += 20;
  if (room.role === "entry") score += 10;
  if (room.role === "living" || room.role === "dining") score += 6;
  if (room.role === "storage" || room.role === "other") score -= 4;
  if (preferredName && normalizedRoomName(room.name) === preferredName) score += 25;
  return score;
}

/**
 * Deterministically repair vertical circulation before the floorplan solver
 * runs. The solver can only stack a shaft when every floor pair it touches
 * uses one room per floor, so a shared landing fed by two lower rooms or a
 * stair hidden in a kitchen would otherwise be misaligned or invisible.
 * This pass:
 *  - drops broken/same-floor/non-consecutive stairs (express elevators stay),
 *  - reroutes banned or non-circulation endpoints onto safe hosts (creating a
 *    dedicated Stair Landing only when needed and allowed),
 *  - splits conflicting shared landings into separate stacked shafts,
 *  - guarantees one vertical link between every consecutive floor pair.
 */
export function hardenStairTopology(
  variant: VariantDef,
  options: StairHardeningOptions = {},
): VariantDef {
  const allowNewRooms = options.allowNewRooms !== false;
  const next = structuredClone(variant);
  const rooms = next.rooms;
  const roomById = new Map(rooms.map((room) => [room.id, room]));
  const floorOf = new Map(rooms.map((room) => [room.id, explicitRoomFloor(room)]));
  const usedStairIds = new Set(next.stairs.map((stair) => stair.id));
  const landingByFloor = new Map<number, string>();

  const ensureLanding = (floor: number, exclude = new Set<string>()): string | null => {
    if (!allowNewRooms) return null;
    const existing = landingByFloor.get(floor);
    if (existing && roomById.has(existing) && !exclude.has(existing)) return existing;
    let index = 1;
    const suffix = floor < 0 ? `b${Math.abs(floor)}` : `${floor}`;
    let id = `stair_landing_${suffix}`;
    while (roomById.has(id) || exclude.has(id)) {
      index += 1;
      id = `stair_landing_${suffix}_${index}`;
    }
    const room: RoomDef = {
      id,
      name: "Stair Landing",
      role: "hall",
      size: "small",
      floor,
      zone: "circulation",
      // A landing is a compact shaft head, not a full corridor strip; the
      // compact footprint lets two adjacent shafts stack without their upper
      // cores colliding and being pushed apart by the solver.
      sizeOverride: { w: 2.2, h: 2 },
    };
    rooms.push(room);
    roomById.set(id, room);
    floorOf.set(id, floor);
    landingByFloor.set(floor, id);
    return id;
  };

  const pickHost = (
    floor: number,
    opts: {
      preferredName?: string;
      exclude?: Set<string>;
      requireCore?: boolean;
      allowCreate?: boolean;
    } = {},
  ): string | null => {
    const exclude = opts.exclude ?? new Set<string>();
    let best: { id: string; score: number } | null = null;
    for (const room of rooms) {
      if (floorOf.get(room.id) !== floor) continue;
      if (exclude.has(room.id) || !isSafeStairHost(room)) continue;
      if (opts.requireCore && !isStairCoreRoom(room)) continue;
      const score = stairHostScore(room, opts.preferredName);
      if (!best || score > best.score || (score === best.score && room.id.localeCompare(best.id) < 0)) {
        best = { id: room.id, score };
      }
    }
    if (best) return best.id;
    if (opts.allowCreate && allowNewRooms) {
      return ensureLanding(floor, exclude);
    }
    return null;
  };

  // 1. Basic validity: endpoints exist, floors differ, stairs are consecutive.
  let stairs: StairDef[] = next.stairs
    .map((stair) => ({ ...stair }))
    .filter((stair) => {
      const from = roomById.get(stair.fromRoomId);
      const to = roomById.get(stair.toRoomId);
      if (!from || !to) return false;
      const fromFloor = floorOf.get(from.id)!;
      const toFloor = floorOf.get(to.id)!;
      if (fromFloor === toFloor) return false;
      if (stair.kind !== "elevator" && Math.abs(fromFloor - toFloor) !== 1) return false;
      return true;
    });

  // 2. Stairs never sit in wet/private/work rooms and must touch a circulation
  //    core; otherwise stairWedges refuses to draw them at all.
  const hosted: StairDef[] = [];
  for (const stair of stairs) {
    let from = roomById.get(stair.fromRoomId);
    let to = roomById.get(stair.toRoomId);
    if (!from || !to) continue;
    if (isStairBannedRoom(from)) {
      const replacement = pickHost(floorOf.get(from.id)!, {
        preferredName: normalizedRoomName(to.name),
        exclude: new Set([from.id, to.id]),
        allowCreate: true,
      });
      if (!replacement) continue;
      stair.fromRoomId = replacement;
      from = roomById.get(replacement)!;
    }
    if (isStairBannedRoom(to)) {
      const replacement = pickHost(floorOf.get(to.id)!, {
        preferredName: normalizedRoomName(from.name),
        exclude: new Set([from.id, to.id]),
        allowCreate: true,
      });
      if (!replacement) continue;
      stair.toRoomId = replacement;
      to = roomById.get(replacement)!;
    }
    if (!from || !to) continue;
    const fromFloor = floorOf.get(from.id)!;
    const toFloor = floorOf.get(to.id)!;
    if (fromFloor === toFloor) continue;
    if (!isStairCoreRoom(from) && !isStairCoreRoom(to)) {
      const upperSide: "from" | "to" = fromFloor >= toFloor ? "from" : "to";
      const other = upperSide === "from" ? to : from;
      const upperFloor = Math.max(fromFloor, toFloor);
      const replacement = pickHost(upperFloor, {
        preferredName: normalizedRoomName(other.name),
        exclude: new Set([from.id, to.id]),
        requireCore: true,
        allowCreate: true,
      });
      if (!replacement) continue;
      if (upperSide === "from") stair.fromRoomId = replacement;
      else stair.toRoomId = replacement;
      from = roomById.get(stair.fromRoomId);
      to = roomById.get(stair.toRoomId);
      if (!from || !to) continue;
    }
    hosted.push(stair);
  }

  // Deduplicate identical room pairs after rerouting.
  const seenPairs = new Set<string>();
  stairs = hosted.filter((stair) => {
    const key = [stair.fromRoomId, stair.toRoomId].sort().join("|");
    if (stair.fromRoomId === stair.toRoomId || seenPairs.has(key)) return false;
    seenPairs.add(key);
    return true;
  });

  // 3. Build one-room-per-floor shafts. A shared landing fed by a second
  //    lower stair gets a separate host on that floor so both flights can
  //    stack cleanly instead of one being misaligned or hidden.
  const shafts: StairShaft[] = [];
  const shaftByRoom = new Map<string, StairShaft>();
  const findShaft = (roomId: string): StairShaft | undefined => shaftByRoom.get(roomId);
  const makeShaft = (): StairShaft => ({ roomsByFloor: new Map() });
  const roomIdsInShafts = (): Set<string> => {
    const ids = new Set<string>();
    for (const shaft of shafts) {
      for (const roomId of shaft.roomsByFloor.values()) ids.add(roomId);
    }
    return ids;
  };
  const attachRoom = (shaft: StairShaft, roomId: string, floor: number): boolean => {
    const existing = shaft.roomsByFloor.get(floor);
    if (existing && existing !== roomId) return false;
    shaft.roomsByFloor.set(floor, roomId);
    shaftByRoom.set(roomId, shaft);
    return true;
  };
  const canMerge = (a: StairShaft, b: StairShaft): boolean => {
    if (a === b) return false;
    for (const [floor, roomId] of a.roomsByFloor) {
      const other = b.roomsByFloor.get(floor);
      if (other && other !== roomId) return false;
    }
    return true;
  };
  const mergeShafts = (into: StairShaft, from: StairShaft): void => {
    for (const [floor, roomId] of from.roomsByFloor) {
      into.roomsByFloor.set(floor, roomId);
      shaftByRoom.set(roomId, into);
    }
  };

  let keptStairs: StairDef[] = [];
  for (const stair of stairs) {
    const from = roomById.get(stair.fromRoomId);
    const to = roomById.get(stair.toRoomId);
    if (!from || !to) continue;
    const fromFloor = floorOf.get(from.id)!;
    const toFloor = floorOf.get(to.id)!;
    if (fromFloor === toFloor) continue;
    let shaftA = findShaft(from.id);
    let shaftB = findShaft(to.id);
    if (shaftA && shaftB) {
      if (shaftA === shaftB || !canMerge(shaftA, shaftB)) continue;
      mergeShafts(shaftA, shaftB);
      keptStairs.push(stair);
      continue;
    }
    if (shaftA || shaftB) {
      const shaft = (shaftA ?? shaftB)!;
      const knownId = shaftA ? from.id : to.id;
      const newId = shaftA ? to.id : from.id;
      const knownFloor = shaftA ? fromFloor : toFloor;
      const newFloor = shaftA ? toFloor : fromFloor;
      const existing = shaft.roomsByFloor.get(newFloor);
      if (!existing || existing === newId) {
        attachRoom(shaft, newId, newFloor);
        keptStairs.push(stair);
        continue;
      }
      // The arrival floor already has a different shaft room. Create a fresh
      // host on the other floor for this flight and keep both shafts separate.
      const used = roomIdsInShafts();
      const replacement = pickHost(knownFloor, {
        preferredName: normalizedRoomName(roomById.get(newId)!.name),
        exclude: new Set([...used, newId]),
        requireCore: true,
        allowCreate: true,
      });
      if (!replacement) continue;
      if (shaftA) stair.fromRoomId = replacement;
      else stair.toRoomId = replacement;
      const split = makeShaft();
      attachRoom(split, replacement, knownFloor);
      attachRoom(split, newId, newFloor);
      shafts.push(split);
      keptStairs.push(stair);
      continue;
    }
    const shaft = makeShaft();
    attachRoom(shaft, from.id, fromFloor);
    attachRoom(shaft, to.id, toFloor);
    shafts.push(shaft);
    keptStairs.push(stair);
  }

  // 4. One vertical link for every consecutive floor pair. Prefer existing
  //    core rooms, matching room names, and extending an existing shaft.
  const floors = [...new Set(rooms.map((room) => floorOf.get(room.id)!))].sort(
    (a, b) => a - b,
  );
  const connectedBetween = (lower: number, upper: number): boolean =>
    keptStairs.some((stair) => {
      const a = floorOf.get(stair.fromRoomId);
      const b = floorOf.get(stair.toRoomId);
      return (a === lower && b === upper) || (a === upper && b === lower);
    });
  const nextStairId = (lower: number, upper: number): string => {
    const base = `auto_stair_${lower}_${upper}`;
    let id = base;
    let suffix = 2;
    while (usedStairIds.has(id)) {
      id = `${base}_${suffix}`;
      suffix += 1;
    }
    usedStairIds.add(id);
    return id;
  };
  const makeStair = (lowerRoomId: string, upperRoomId: string, lower: number, upper: number): StairDef => {
    const hay = `${lowerRoomId} ${upperRoomId} ${roomById.get(lowerRoomId)?.name ?? ""} ${roomById.get(upperRoomId)?.name ?? ""}`;
    return {
      id: nextStairId(lower, upper),
      fromRoomId: lowerRoomId,
      toRoomId: upperRoomId,
      kind: /elevator|\blift\b/i.test(hay) ? "elevator" : "stairs",
    };
  };
  const connectPair = (lowerRoomId: string, upperRoomId: string, lower: number, upper: number): boolean => {
    const lowerRoom = roomById.get(lowerRoomId);
    const upperRoom = roomById.get(upperRoomId);
    if (!lowerRoom || !upperRoom) return false;
    if (floorOf.get(lowerRoom.id) !== lower || floorOf.get(upperRoom.id) !== upper) return false;
    let shaftA = findShaft(lowerRoom.id);
    const shaftB = findShaft(upperRoom.id);
    if (shaftA && shaftB) {
      if (shaftA === shaftB || !canMerge(shaftA, shaftB)) return false;
      mergeShafts(shaftA, shaftB);
    } else if (shaftA) {
      if (!attachRoom(shaftA, upperRoom.id, upper)) return false;
    } else if (shaftB) {
      if (!attachRoom(shaftB, lowerRoom.id, lower)) return false;
    } else {
      shaftA = makeShaft();
      attachRoom(shaftA, lowerRoom.id, lower);
      attachRoom(shaftA, upperRoom.id, upper);
      shafts.push(shaftA);
    }
    keptStairs.push(makeStair(lowerRoom.id, upperRoom.id, lower, upper));
    return true;
  };

  for (let index = 0; index < floors.length - 1; index += 1) {
    const lower = floors[index]!;
    const upper = floors[index + 1]!;
    if (connectedBetween(lower, upper)) continue;
    const lowerHosts = rooms
      .filter((room) => floorOf.get(room.id) === lower && isSafeStairHost(room))
      .sort(
        (a, b) =>
          stairHostScore(b) - stairHostScore(a) || a.id.localeCompare(b.id),
      );
    const upperHosts = rooms
      .filter((room) => floorOf.get(room.id) === upper && isSafeStairHost(room))
      .sort(
        (a, b) =>
          stairHostScore(b) - stairHostScore(a) || a.id.localeCompare(b.id),
      );
    let best: { lower: RoomDef; upper: RoomDef; score: number } | null = null;
    for (const lowerRoom of lowerHosts) {
      for (const upperRoom of upperHosts) {
        const shaftA = findShaft(lowerRoom.id);
        const shaftB = findShaft(upperRoom.id);
        if (shaftA && shaftA.roomsByFloor.has(upper) && shaftA.roomsByFloor.get(upper) !== upperRoom.id) {
          continue;
        }
        if (shaftB && shaftB.roomsByFloor.has(lower) && shaftB.roomsByFloor.get(lower) !== lowerRoom.id) {
          continue;
        }
        if (shaftA && shaftB && shaftA !== shaftB && !canMerge(shaftA, shaftB)) continue;
        let score = stairHostScore(lowerRoom) + stairHostScore(upperRoom);
        if (!isStairCoreRoom(lowerRoom) && !isStairCoreRoom(upperRoom)) score -= 60;
        if (normalizedRoomName(lowerRoom.name) === normalizedRoomName(upperRoom.name)) score += 30;
        if (shaftA || shaftB) score += 10;
        if (!best || score > best.score) best = { lower: lowerRoom, upper: upperRoom, score };
      }
    }
    if (best && !isStairCoreRoom(best.lower) && !isStairCoreRoom(best.upper) && allowNewRooms) {
      // A stair in two non-circulation rooms draws no wedge. Prefer a fresh
      // upper landing unless the existing pair is already anchored by a core.
      const landing = ensureLanding(upper);
      const landingRoom = landing ? roomById.get(landing) : undefined;
      if (landingRoom) best = { ...best, upper: landingRoom };
    }
    if (best && connectPair(best.lower.id, best.upper.id, lower, upper)) continue;
    if (!allowNewRooms) continue;
    const lowerId = pickHost(lower, { allowCreate: true });
    const upperId = pickHost(upper, { allowCreate: true });
    if (lowerId && upperId) {
      connectPair(lowerId, upperId, lower, upper);
    }
  }

  next.rooms = rooms;
  next.stairs = keptStairs;
  return next;
}

function isSafeStairHost(room: Pick<RoomDef, "role" | "name">): boolean {
  return !isStairBannedRoom(room);
}

interface StairPlacementAttempt {
  wallGapPenalty: number;
  centerPenalty: number;
  arrivalPenalty: number;
  corridorSidePenalty: number;
  sizePenalty: number;
  doorPenalty: number;
}

function rectOverlapArea(a: Rect, b: Rect): number {
  const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return ox > 0 && oy > 0 ? ox * oy : 0;
}

function rectsTouch(a: Rect, b: Rect, gap = 0.04): boolean {
  return (
    a.x < b.x + b.w + gap &&
    a.x + a.w > b.x - gap &&
    a.y < b.y + b.h + gap &&
    a.y + a.h > b.y - gap
  );
}

function corridorClearOf(rect: Rect, room: PlacedRoom): boolean {
  if (inferRoomZone(room.room) !== "circulation") return true;
  const clear = 0.75;
  if (room.w >= room.h * 1.4) {
    return (
      rect.y + rect.h <= room.y + room.h - clear + 1e-6 ||
      rect.y >= room.y + clear - 1e-6
    );
  }
  if (room.h >= room.w * 1.4) {
    return (
      rect.x + rect.w <= room.x + room.w - clear + 1e-6 ||
      rect.x >= room.x + clear - 1e-6
    );
  }
  return true;
}

function corridorSidePenalty(rect: Rect, room: PlacedRoom): number {
  if (inferRoomZone(room.room) !== "circulation") return 0;
  const eps = 0.16;
  if (room.w >= room.h * 1.4) {
    const onEndWall =
      rect.x <= room.x + eps || rect.x + rect.w >= room.x + room.w - eps;
    return onEndWall ? 4 : 0;
  }
  if (room.h >= room.w * 1.4) {
    const onEndWall =
      rect.y <= room.y + eps || rect.y + rect.h >= room.y + room.h - eps;
    return onEndWall ? 4 : 0;
  }
  return 0;
}

function doorClearanceRect(door: DoorPlacement, room: PlacedRoom): Rect {
  const depth = 0.95;
  const span = Math.max(0.95, door.width + 0.25);
  const { x: cx, y: cy } = door.center;
  const distances = [
    { side: "w" as const, d: Math.abs(cx - room.x) },
    { side: "e" as const, d: Math.abs(room.x + room.w - cx) },
    { side: "n" as const, d: Math.abs(cy - room.y) },
    { side: "s" as const, d: Math.abs(room.y + room.h - cy) },
  ].sort((a, b) => a.d - b.d);
  const nearest = distances[0]!;
  if (nearest.d > 0.8) {
    return {
      x: Math.max(room.x, cx - span / 2),
      y: Math.max(room.y, cy - span / 2),
      w: Math.min(room.w, span),
      h: Math.min(room.h, span),
    };
  }
  if (nearest.side === "w") {
    return {
      x: room.x,
      y: Math.max(room.y, cy - span / 2),
      w: Math.min(depth, room.w),
      h: Math.min(room.h, span),
    };
  }
  if (nearest.side === "e") {
    return {
      x: Math.max(room.x, room.x + room.w - depth),
      y: Math.max(room.y, cy - span / 2),
      w: Math.min(depth, room.w),
      h: Math.min(room.h, span),
    };
  }
  if (nearest.side === "n") {
    return {
      x: Math.max(room.x, cx - span / 2),
      y: room.y,
      w: Math.min(room.w, span),
      h: Math.min(depth, room.h),
    };
  }
  return {
    x: Math.max(room.x, cx - span / 2),
    y: Math.max(room.y, room.y + room.h - depth),
    w: Math.min(room.w, span),
    h: Math.min(depth, room.h),
  };
}

/**
 * Cross-floor stair placement. Both floors use the same (x, y) footprint so
 * the flight stacks directly over the arrival hall's landing. The footprint
 * stays inside the overlap of both endpoint rooms, avoids door swing zones on
 * both floors and other stair wedges, leaves a clear walking lane in corridor
 * spines, and prefers perimeter corners over the middle of a room.
 */
export function stairWedges(variant: VariantDef, placed: PlacedRoom[]): StairWedge[] {
  const byId = new Map(placed.map((placement) => [placement.room.id, placement]));
  const wedges: StairWedge[] = [];
  const doors = doorOpenings(variant, placed);
  const doorClearancesByRoom = new Map<string, Rect[]>();
  for (const door of doors) {
    for (const roomId of [door.aId, door.bId]) {
      const room = byId.get(roomId);
      if (!room) continue;
      const list = doorClearancesByRoom.get(roomId) ?? [];
      list.push(doorClearanceRect(door, room));
      doorClearancesByRoom.set(roomId, list);
    }
  }
  const occupiedByFloor = new Map<number, Rect[]>();
  for (const stair of variant.stairs) {
    if (stair.kind !== "stairs" && stair.kind !== "ladder") continue;
    const from = byId.get(stair.fromRoomId);
    const to = byId.get(stair.toRoomId);
    if (!from || !to) continue;
    if (isStairBannedRoom(from.room) || isStairBannedRoom(to.room)) continue;
    if (!isStairCoreRoom(from.room) && !isStairCoreRoom(to.room)) continue;

    const floorArea = placed
      .filter((placement) => placement.floor === from.floor)
      .reduce((sum, placement) => sum + placement.w * placement.h, 0);
    const scale = clamp(Math.sqrt(Math.max(1, floorArea)) / 8, 0.8, 1.4);
    const inset = 0.08;
    const clearWalk = 0.75;
    let w = Math.min(2.2, Math.max(1.2, Math.min(from.w, to.w) * 0.42)) * scale;
    let d = Math.min(2.4, Math.max(1.2, Math.min(from.h, to.h) * 0.5)) * scale;
    if (stair.kind === "ladder") {
      // A ladder is a compact vertical prop, not a wide staircase.
      w = clamp(Math.min(from.w, to.w) * 0.3, 0.8, 1.15);
      d = clamp(Math.min(from.h, to.h) * 0.48, 0.9, 1.35);
    }
    w = clamp(w, 0.5, Math.max(0.5, from.w - inset * 2));
    d = clamp(d, 0.5, Math.max(0.5, from.h - inset * 2));

    const fromIsSpine = inferRoomZone(from.room) === "circulation";
    const horizontalCorridor = fromIsSpine && from.w >= from.h * 1.4;
    const verticalCorridor = fromIsSpine && from.h > from.w * 1.4;
    if (horizontalCorridor) {
      d = Math.min(d, Math.max(0.4, from.h - clearWalk - inset * 2));
    } else if (verticalCorridor) {
      w = Math.min(w, Math.max(0.4, from.w - clearWalk - inset * 2));
    }

    const inter = {
      x: Math.max(from.x, to.x),
      y: Math.max(from.y, to.y),
      w: Math.min(from.x + from.w, to.x + to.w) - Math.max(from.x, to.x),
      h: Math.min(from.y + from.h, to.y + to.h) - Math.max(from.y, to.y),
    };
    const useIntersection = inter.w >= 0.8 && inter.h >= 0.8;
    const container: Rect = useIntersection
      ? inter
      : { x: from.x, y: from.y, w: from.w, h: from.h };
    // The flight floor's doors and existing flights are hard obstacles. The
    // arrival floor's doors are softer: in a tight corridor with doors on both
    // walls, the flight still has to exist on the lower floor; prefer a clear
    // upper door zone when one is available, otherwise keep the lower floor
    // legal and let the arrival pad sit clear of the nearest swing.
    const hardObstacles: Rect[] = [
      ...(doorClearancesByRoom.get(from.room.id) ?? []),
      ...(occupiedByFloor.get(from.floor) ?? []),
    ];
    const softObstacles: Rect[] = [
      ...(doorClearancesByRoom.get(to.room.id) ?? []),
      ...(to.floor !== from.floor ? occupiedByFloor.get(to.floor) ?? [] : []),
    ];

    const centerW = Math.max(0.6, Math.min(from.w * 0.5, 1.8));
    const centerH = Math.max(0.6, Math.min(from.h * 0.5, 1.8));
    const centerZone: Rect = {
      x: from.x + (from.w - centerW) / 2,
      y: from.y + (from.h - centerH) / 2,
      w: centerW,
      h: centerH,
    };

    const candidateRect = (
      x: number,
      y: number,
      cw: number,
      cd: number,
    ): Rect | null => {
      const rect = { x, y, w: cw, h: cd };
      if (rect.x < container.x - 1e-6 || rect.y < container.y - 1e-6) return null;
      if (rect.x + cw > container.x + container.w + 1e-6) return null;
      if (rect.y + cd > container.y + container.h + 1e-6) return null;
      return rect;
    };

    const scoreRect = (
      rect: Rect,
      attemptScale: number,
      penaltyObstacles: Rect[],
    ): StairPlacementAttempt => {
      const wallGap = Math.min(
        rect.x - from.x,
        from.x + from.w - (rect.x + rect.w),
        rect.y - from.y,
        from.y + from.h - (rect.y + rect.h),
      );
      const wallGapPenalty = Math.max(0, wallGap - 0.12) * 60;
      const centerPenalty =
        (rectOverlapArea(rect, centerZone) / Math.max(0.01, rect.w * rect.h)) * 25;
      const arrivalOverlap = rectOverlapArea(rect, {
        x: to.x,
        y: to.y,
        w: to.w,
        h: to.h,
      });
      const arrivalPenalty =
        (1 - arrivalOverlap / Math.max(0.01, rect.w * rect.h)) * 80;
      let doorPenalty = 0;
      for (const obstacle of penaltyObstacles) {
        const overlap = rectOverlapArea(rect, obstacle);
        if (overlap > 0) doorPenalty += 120 + overlap * 40;
      }
      return {
        wallGapPenalty,
        centerPenalty,
        arrivalPenalty,
        corridorSidePenalty: corridorSidePenalty(rect, from),
        sizePenalty: (1 - attemptScale) * 5,
        doorPenalty,
      };
    };
    const totalPenalty = (p: StairPlacementAttempt): number =>
      p.wallGapPenalty + p.centerPenalty + p.arrivalPenalty + p.corridorSidePenalty + p.sizePenalty + p.doorPenalty;

    let chosenValid: Rect | null = null;
    let chosenValidPenalty = Number.POSITIVE_INFINITY;
    let chosenFallback: Rect | null = null;
    let chosenFallbackPenalty = Number.POSITIVE_INFINITY;
    const scales = [1, 0.85, 0.72, 0.6];
    for (const attemptScale of scales) {
      const cw = clamp(w * attemptScale, 0.5, Math.max(0.5, from.w - inset * 2));
      const cd = clamp(d * attemptScale, 0.5, Math.max(0.5, from.h - inset * 2));
      const xMin = container.x + inset;
      const xMax = container.x + container.w - cw - inset;
      const yMin = container.y + inset;
      const yMax = container.y + container.h - cd - inset;
      if (xMax < xMin - 1e-6 || yMax < yMin - 1e-6) continue;
      const fractions = [0.5, 0.2, 0.8, 0.35, 0.65, 0, 1];
      const positions = new Map<string, Rect>();
      const addPosition = (x: number, y: number): void => {
        const rect = candidateRect(x, y, cw, cd);
        if (!rect) return;
        positions.set(`${rect.x.toFixed(3)}:${rect.y.toFixed(3)}`, rect);
      };
      const xs = fractions.map((f) => clamp(xMin + (xMax - xMin) * f, xMin, xMax));
      const ys = fractions.map((f) => clamp(yMin + (yMax - yMin) * f, yMin, yMax));
      // Wall-flush positions relative to the source room (when they fit the
      // shared upper-room overlap), then intersection-edge fallbacks.
      for (const x of xs) {
        addPosition(x, from.y + inset);
        addPosition(x, from.y + from.h - cd - inset);
      }
      for (const y of ys) {
        addPosition(from.x + inset, y);
        addPosition(from.x + from.w - cw - inset, y);
      }
      for (const x of xs) {
        for (const y of ys) addPosition(x, y);
      }
      let bestForScale: Rect | null = null;
      let bestForScalePenalty = Number.POSITIVE_INFINITY;
      let fallbackForScale: Rect | null = null;
      let fallbackPenalty = Number.POSITIVE_INFINITY;
      for (const rect of positions.values()) {
        const hardBlocked = hardObstacles.some((obstacle) => rectsTouch(rect, obstacle));
        const clearLane = corridorClearOf(rect, from);
        const score = totalPenalty(scoreRect(rect, attemptScale, softObstacles));
        if (score < fallbackPenalty) {
          fallbackPenalty = score;
          fallbackForScale = rect;
        }
        if (hardBlocked || !clearLane) continue;
        if (score < bestForScalePenalty) {
          bestForScalePenalty = score;
          bestForScale = rect;
        }
      }
      if (bestForScale) {
        if (
          !chosenValid ||
          bestForScalePenalty < chosenValidPenalty
        ) {
          chosenValid = bestForScale;
          chosenValidPenalty = bestForScalePenalty;
        }
        // Largest scale that has a legal placement wins; only shrink when no
        // legal slot exists at this size.
        break;
      }
      if (fallbackForScale && fallbackPenalty < chosenFallbackPenalty) {
        chosenFallback = fallbackForScale;
        chosenFallbackPenalty = fallbackPenalty;
      }
    }
    let chosen = chosenValid ?? chosenFallback;
    if (!chosen) {
      // Absolute fallback: keep the stair visible even in a cramped legacy
      // room; the topology pass prevents this in newly generated interiors.
      const cw = clamp(w, 0.5, Math.max(0.5, from.w - inset * 2));
      const cd = clamp(d, 0.5, Math.max(0.5, from.h - inset * 2));
      chosen = {
        x: clamp(from.x + inset, from.x + inset, Math.max(from.x + inset, from.x + from.w - cw - inset)),
        y: clamp(from.y + inset, from.y + inset, Math.max(from.y + inset, from.y + from.h - cd - inset)),
        w: cw,
        h: cd,
      };
    }
    const x = chosen.x;
    const y = chosen.y;
    const finalW = chosen.w;
    const finalD = chosen.h;
    const underStairText = variant.anchors
      .filter(
        (anchor) =>
          anchor.roomId === from.room.id &&
          (anchor.placement === "under_stair" || /under.?stair/i.test(anchor.label)),
      )
      .map((anchor) => `${anchor.label} ${anchor.semanticTag ?? ""}`)
      .join(" ")
      .toLowerCase();
    const use: StairWedge["use"] = /coat|cloak/.test(underStairText)
      ? "coat closet"
      : /boot/.test(underStairText)
        ? "boot cubby"
        : "shelving";
    const rect = { x, y, w: finalW, h: finalD };
    const listFrom = occupiedByFloor.get(from.floor) ?? [];
    listFrom.push({ ...rect, w: rect.w, h: rect.h });
    occupiedByFloor.set(from.floor, listFrom);
    if (to.floor !== from.floor) {
      const listTo = occupiedByFloor.get(to.floor) ?? [];
      listTo.push({ ...rect });
      occupiedByFloor.set(to.floor, listTo);
    }
    wedges.push({
      stairId: stair.id,
      kind: stair.kind,
      roomId: stair.fromRoomId,
      floor: from.floor,
      x,
      y,
      w: finalW,
      d: finalD,
      hHigh: 1.25,
      hLow: 0.22,
      highAtStart: false,
      use,
    });
  }
  return wedges;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Ensure circulation does not force a study/bedroom to be reached only through
 * a kitchen or bathroom. Returns a cloned variant with a corridor/living link
 * (and matching door) added when needed; existing saved variants are never
 * mutated.
 */
export interface CirculationRepairContext {
  /** True for houses/apartments; false for commercial/public buildings. */
  residential?: boolean;
  buildingKind?: string;
}

function inferResidentialVariant(variant: VariantDef): boolean {
  const text = variant.rooms.map((room) => `${room.name} ${room.role}`).join(" ").toLowerCase();
  const nonResidential =
    /\b(?:lobby|office|conference|boardroom|classroom|class|retail|shop|store|clinic|exam|ward|museum|gallery|reception|ticket|platform|concourse|cafe|diner|salon|warehouse|hotel|guest|suite|department)\b/i;
  const residential =
    /\b(?:house|home|apartment|flat|bedroom|bedchamber|nursery|study|living room|dining room|kitchen|bath|family|cottage|loft)\b/i;
  return residential.test(text) && !nonResidential.test(text);
}

/** Direction of `from` relative to `to`, from the solved room positions. */
function relativeDirectionFromPositions(
  from: Rect,
  to: Rect,
): "north_of" | "south_of" | "east_of" | "west_of" {
  const eps = 0.01;
  const overlapX = from.x < to.x + to.w - eps && to.x < from.x + from.w - eps;
  const overlapY = from.y < to.y + to.h - eps && to.y < from.y + from.h - eps;
  if (overlapY) {
    if (Math.abs(from.x + from.w - to.x) < eps) return "west_of";
    if (Math.abs(to.x + to.w - from.x) < eps) return "east_of";
  }
  if (overlapX) {
    if (Math.abs(from.y + from.h - to.y) < eps) return "north_of";
    if (Math.abs(to.y + to.h - from.y) < eps) return "south_of";
  }
  const dx = from.x + from.w / 2 - (to.x + to.w / 2);
  const dy = from.y + from.h / 2 - (to.y + to.h / 2);
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? "east_of" : "west_of";
  return dy >= 0 ? "south_of" : "north_of";
}

export function repairCirculation(
  variant: VariantDef,
  context: CirculationRepairContext = {},
): VariantDef {
  const next = structuredClone(variant);
  const floorOf = (id: string) => next.rooms.find((room) => room.id === id)?.floor ?? 0;
  const residential = context.residential ?? inferResidentialVariant(next);
  const safeZones = new Set(["public", "transit", "circulation", "outdoor"]);
  const isSafeRoom = (room: RoomDef): boolean =>
    safeZones.has(inferRoomZone(room)) && room.role !== "kitchen" && room.role !== "bath" && !isWetName(room);
  const isPublicEntrance = (room: RoomDef): boolean =>
    room.role === "entry" || /\b(?:entry|entrance|lobby)\b/i.test(room.name);
  // Residential houses may pass through living/dining/entry; commercial and
  // public buildings continue the spine only through dedicated circulation.
  const canPassThrough = (room: RoomDef): boolean => {
    if (room.role === "kitchen" || room.role === "bath" || isWetName(room)) return false;
    // Corridors, halls, landings and cores are walkable even when the model
    // tagged a service corridor/landing with zone:"service".
    if (isCirculationLike(room)) return true;
    if (!isSafeRoom(room)) return false;
    if (isSpineRoom(room)) return true;
    if (!residential) return false;
    const zone = inferRoomZone(room);
    return (
      zone === "public" ||
      zone === "transit" ||
      zone === "outdoor" ||
      room.role === "entry" ||
      room.role === "living" ||
      room.role === "dining"
    );
  };
  const entry =
    next.rooms.find((room) => room.role === "entry") ??
    next.rooms.find((room) => room.name.toLowerCase().includes("entrance")) ??
    next.rooms[0];
  if (!entry) return next;

  const isExteriorDoor = (door: DoorDef): boolean =>
    door.exterior === true || door.bRoomId === "__exterior__";
  const solvePlaced = (): Map<string, PlacedRoom> => {
    try {
      const floorMap = new Map(next.rooms.map((room) => [room.id, room.floor ?? 0]));
      return new Map(
        solveFloorplan(next, floorMap).rooms.map((placement) => [placement.room.id, placement]),
      );
    } catch {
      return new Map();
    }
  };
  const buildAdjacency = (
    placed: Map<string, PlacedRoom>,
    allowLocked = false,
    skipDoorId?: string,
    includeLinks = true,
  ): Map<string, Set<string>> => {
    const adjacency = new Map<string, Set<string>>();
    const link = (a: string, b: string) => {
      if (!adjacency.has(a)) adjacency.set(a, new Set());
      if (!adjacency.has(b)) adjacency.set(b, new Set());
      adjacency.get(a)!.add(b);
      adjacency.get(b)!.add(a);
    };
    for (const door of next.doors) {
      if (isExteriorDoor(door) || door.id === skipDoorId) continue;
      if (!allowLocked && (door.locked || door.state === "locked")) continue;
      const a = placed.get(door.aRoomId);
      const b = placed.get(door.bRoomId);
      if (!a || !b || a.floor !== b.floor || !sharedWall(a, b)) continue;
      link(door.aRoomId, door.bRoomId);
    }
    if (includeLinks) {
      for (const room of next.rooms) {
        for (const roomLink of room.links ?? []) {
          if (!horizontalRelation(roomLink.relation)) continue;
          if (floorOf(room.id) !== floorOf(roomLink.to)) continue;
          const a = placed.get(room.id);
          const b = placed.get(roomLink.to);
          if (!a || !b || a.floor !== b.floor || !sharedWall(a, b)) continue;
          link(room.id, roomLink.to);
        }
      }
    }
    for (const stair of next.stairs ?? []) {
      if (!allowLocked && stair.locked) continue;
      if (floorOf(stair.fromRoomId) === floorOf(stair.toRoomId)) continue;
      link(stair.fromRoomId, stair.toRoomId);
    }
    return adjacency;
  };
  const reachableFromEntry = (adjacency: Map<string, Set<string>>): Set<string> => {
    const seen = new Set<string>([entry.id]);
    const queue = [entry.id];
    for (let head = 0; head < queue.length; head += 1) {
      for (const neighbor of adjacency.get(queue[head]!) ?? []) {
        if (seen.has(neighbor)) continue;
        seen.add(neighbor);
        queue.push(neighbor);
      }
    }
    return seen;
  };
  // The safe spine is entry -> public/circulation/outdoor rooms only. A
  // private room may be a leaf off that spine, and a second circulation room
  // (e.g. a back stair landing) must join the spine rather than hang off a
  // kitchen or bathroom. Service rooms may be reached from the spine but do
  // not continue it to another room.
  const servedFromEntry = (adjacency: Map<string, Set<string>>): Set<string> => {
    const served = new Set<string>([entry.id]);
    const queue = [entry.id];
    for (let head = 0; head < queue.length; head += 1) {
      const currentId = queue[head]!;
      const currentRoom = next.rooms.find((room) => room.id === currentId);
      if (currentId !== entry.id && (!currentRoom || !canPassThrough(currentRoom))) continue;
      for (const neighbor of adjacency.get(currentId) ?? []) {
        if (served.has(neighbor)) continue;
        served.add(neighbor);
        queue.push(neighbor);
      }
    }
    return served;
  };
  const parentMap = (adjacency: Map<string, Set<string>>): Map<string, string> => {
    const parent = new Map<string, string>();
    const seen = new Set<string>([entry.id]);
    const queue = [entry.id];
    for (let head = 0; head < queue.length; head += 1) {
      for (const neighbor of adjacency.get(queue[head]!) ?? []) {
        if (seen.has(neighbor)) continue;
        seen.add(neighbor);
        parent.set(neighbor, queue[head]!);
        queue.push(neighbor);
      }
    }
    return parent;
  };

  const attempted = new Set<string>();
  for (let pass = 0; pass < next.rooms.length + 2; pass += 1) {
    const placedByRoom = solvePlaced();
    const adjacency = buildAdjacency(placedByRoom);
    const reachable = reachableFromEntry(adjacency);
    const served = servedFromEntry(adjacency);
    const parent = parentMap(adjacency);
    const target = next.rooms.find((room) => {
      if (served.has(room.id) || attempted.has(room.id)) return false;
      // A room cut off from the entry graph entirely must be connected.
      if (!reachable.has(room.id)) return true;
      const zone = inferRoomZone(room);
      if (isPrivateRole(room.role) || zone === "circulation") return true;
      // A room behind a kitchen/bath/store is a pass-through: connect it to
      // the safe spine so characters do not walk through a service room.
      const parentId = parent.get(room.id);
      const parentRoom = parentId
        ? next.rooms.find((candidate) => candidate.id === parentId)
        : undefined;
      return (
        !!parentRoom &&
        !isCirculationLike(parentRoom) &&
        (inferRoomZone(parentRoom) === "service" ||
          parentRoom.role === "kitchen" ||
          parentRoom.role === "bath" ||
          isWetName(parentRoom))
      );
    });
    if (!target) break;
    attempted.add(target.id);
    // A repaired link must connect to a same-floor safe room that already
    // belongs to the spine. Non-residential buildings use only dedicated
    // circulation; residential houses may fall back to living/dining.
    const targetIsPrivate = isPrivateRole(target.role) || target.role === "bath" || isWetName(target);
    const candidates = next.rooms.filter(
      (candidate) =>
        candidate.id !== target.id &&
        (candidate.floor ?? 0) === (target.floor ?? 0) &&
        (isSafeRoom(candidate) || isCirculationLike(candidate)) &&
        served.has(candidate.id) &&
        // Never open a public entry/lobby directly into a private sleep/bath.
        !(targetIsPrivate && isPublicEntrance(candidate)),
    );
    const centerDistance = (roomId: string, targetId: string): number => {
      const a = placedByRoom.get(roomId);
      const b = placedByRoom.get(targetId);
      if (!a || !b) return Number.POSITIVE_INFINITY;
      const dx = a.x + a.w / 2 - (b.x + b.w / 2);
      const dy = a.y + a.h / 2 - (b.y + b.h / 2);
      return dx * dx + dy * dy;
    };
    const targetPlaced = placedByRoom.get(target.id);
    const sharesWall = (candidate: RoomDef): boolean => {
      const placedCandidate = placedByRoom.get(candidate.id);
      return (
        !!targetPlaced &&
        !!placedCandidate &&
        targetPlaced.floor === placedCandidate.floor &&
        !!sharedWall(targetPlaced, placedCandidate)
      );
    };
    const byDistance = (a: RoomDef, b: RoomDef): number =>
      Number(sharesWall(b)) - Number(sharesWall(a)) ||
      centerDistance(target.id, a.id) - centerDistance(target.id, b.id) ||
      a.id.localeCompare(b.id);
    const isPublicSpine = (candidate: RoomDef): boolean => {
      const zone = inferRoomZone(candidate);
      return zone === "public" || zone === "outdoor" || zone === "transit";
    };
    const bySpineThenDistance = (a: RoomDef, b: RoomDef): number =>
      Number(isSpineRoom(b)) - Number(isSpineRoom(a)) ||
      Number(isPublicSpine(b)) - Number(isPublicSpine(a)) ||
      centerDistance(target.id, a.id) - centerDistance(target.id, b.id) ||
      a.id.localeCompare(b.id);
    const preferred =
      candidates.filter(sharesWall).sort(bySpineThenDistance)[0] ??
      candidates
        .filter((candidate) => isSpineRoom(candidate))
        .sort(byDistance)[0] ??
      candidates.filter(isPublicSpine).sort(byDistance)[0] ??
      (residential
        ? candidates
            .filter(
              (candidate) =>
                candidate.role === "living" ||
                candidate.role === "dining" ||
                candidate.role === "entry",
            )
            .sort(byDistance)[0]
        : undefined);
    if (!preferred) continue;
    const placedTarget = placedByRoom.get(target.id);
    const placedPreferred = placedByRoom.get(preferred.id);
    const relation: RelativeDirection =
      placedTarget && placedPreferred
        ? relativeDirectionFromPositions(placedTarget, placedPreferred)
        : "east_of";
    if (!(target.links ?? []).some((roomLink) => roomLink.to === preferred.id)) {
      target.links = [...(target.links ?? []), { to: preferred.id, relation }];
    }
    // The repaired room now opens onto the safe spine; drop its link to a
    // blocking kitchen/bath/store/private parent so the solver seats it on the
    // spine instead of behind that room. Existing doors stay as shortcuts.
    const isBlocker = (room: RoomDef): boolean =>
      room.id !== preferred.id &&
      !isCirculationLike(room) &&
      (inferRoomZone(room) === "service" ||
        inferRoomZone(room) === "private" ||
        room.role === "kitchen" ||
        room.role === "bath" ||
        isWetName(room));
    const blockerIds = new Set(
      next.rooms
        .filter(
          (room) =>
            room.id !== target.id &&
            isBlocker(room) &&
            (target.links ?? []).some((roomLink) => roomLink.to === room.id),
        )
        .map((room) => room.id),
    );
    if (blockerIds.size > 0) {
      target.links = (target.links ?? []).filter((roomLink) => !blockerIds.has(roomLink.to));
      for (const room of next.rooms) {
        if (!blockerIds.has(room.id) || !room.links) continue;
        room.links = room.links.filter((roomLink) => roomLink.to !== target.id);
        if (room.links.length === 0) delete room.links;
      }
    }
    if (
      !next.doors.some(
        (door) =>
          (door.aRoomId === target.id && door.bRoomId === preferred.id) ||
          (door.bRoomId === target.id && door.aRoomId === preferred.id),
      )
    ) {
      const id = `auto_door_${target.id}_${preferred.id}`;
      if (!next.doors.some((door) => door.id === id)) {
        next.doors.push({
          id,
          aRoomId: preferred.id,
          bRoomId: target.id,
          state: "closed",
        });
      }
    }
  }

  // A locked door must never be the only route to a room: unlock it when it
  // is a bridge in the walkable graph (optional locked shortcuts stay locked).
  {
    const placedByRoom = solvePlaced();
    const all = reachableFromEntry(buildAdjacency(placedByRoom, true, undefined, false));
    for (const door of next.doors) {
      if (!door.locked && door.state !== "locked") continue;
      if (isExteriorDoor(door)) continue;
      const without = reachableFromEntry(buildAdjacency(placedByRoom, true, door.id, false));
      if (without.size < all.size) {
        door.locked = false;
        if (door.state === "locked") door.state = "closed";
      }
    }
  }
  return next;
}

/**
 * Every `above`/`below` link promises a vertical connection. When the model
 * writes the link but forgets the stair/elevator, add one so the upper floor
 * is actually reachable.
 */
export function repairVerticalLinks(variant: VariantDef): VariantDef {
  const next = structuredClone(variant);
  const floorOf = (id: string) => next.rooms.find((room) => room.id === id)?.floor ?? 0;
  const usedIds = new Set((next.stairs ?? []).map((stair) => stair.id));
  const hasStair = (a: string, b: string): boolean =>
    (next.stairs ?? []).some(
      (stair) =>
        (stair.fromRoomId === a && stair.toRoomId === b) ||
        (stair.fromRoomId === b && stair.toRoomId === a),
    );
  for (const room of next.rooms) {
    for (const link of room.links ?? []) {
      if (link.relation !== "above" && link.relation !== "below") continue;
      const other = next.rooms.find((candidate) => candidate.id === link.to);
      if (!other) continue;
      const floorA = floorOf(room.id);
      const floorB = floorOf(other.id);
      if (floorA === floorB || Math.abs(floorA - floorB) !== 1) continue;
      if (hasStair(room.id, other.id)) continue;
      const lower = floorA < floorB ? room : other;
      const upper = floorA < floorB ? other : room;
      let id = `auto_stair_${lower.id}_${upper.id}`;
      let suffix = 2;
      while (usedIds.has(id)) id = `auto_stair_${lower.id}_${upper.id}_${suffix++}`;
      usedIds.add(id);
      next.stairs = [
        ...(next.stairs ?? []),
        {
          id,
          fromRoomId: lower.id,
          toRoomId: upper.id,
          kind: /elevator|\blift\b/i.test(`${lower.name} ${upper.name}`) ? "elevator" : "stairs",
        },
      ];
    }
  }
  return next;
}

/**
 * A door must sit on a shared wall between its two rooms. When a layout shift
 * leaves an old door floating, repoint it to a shared-wall neighbour of the
 * a-room (preferring a safe spine room) or drop it.
 */
export function repairDetachedDoors(variant: VariantDef): VariantDef {
  const next = structuredClone(variant);
  const floorMap = new Map(next.rooms.map((room) => [room.id, room.floor ?? 0]));
  const placed = solveFloorplan(next, floorMap).rooms;
  const placedById = new Map(placed.map((placement) => [placement.room.id, placement]));
  const safeSpine = (room: RoomDef): boolean => {
    const zone = inferRoomZone(room);
    return (
      (zone === "public" || zone === "circulation" || zone === "outdoor" || zone === "transit") &&
      room.role !== "kitchen" &&
      room.role !== "bath" &&
      !isWetName(room)
    );
  };
  next.doors = next.doors.filter((door) => {
    if (door.exterior === true || door.bRoomId === "__exterior__") return true;
    const a = placedById.get(door.aRoomId);
    const b = placedById.get(door.bRoomId);
    if (!a || !b) return false;
    if (a.floor === b.floor && sharedWall(a, b)) return true;
    const candidates = placed
      .filter(
        (placement) =>
          placement.floor === a.floor &&
          placement.room.id !== a.room.id &&
          !!sharedWall(a, placement),
      )
      .sort(
        (x, y) =>
          Number(safeSpine(y.room)) - Number(safeSpine(x.room)) ||
          x.room.id.localeCompare(y.room.id),
      );
    const replacement = candidates[0];
    if (!replacement) return false;
    door.bRoomId = replacement.room.id;
    return true;
  });
  return next;
}

/**
 * Exterior access policy: the entry and service/loading rooms get a real
 * exterior door, outdoor-facing rooms open onto an adjacent garden/terrace,
 * and open-ground pods open onto the promenade/lawn instead of through each
 * other. Only rooms that already touch an exterior wall get a door.
 */
export function ensureExteriorAccess(variant: VariantDef): VariantDef {
  const next = structuredClone(variant);
  const floorMap = new Map(next.rooms.map((room) => [room.id, room.floor ?? 0]));
  const placed = solveFloorplan(next, floorMap).rooms;
  const placedById = new Map(placed.map((placement) => [placement.room.id, placement]));
  const exterior = exteriorSegments(placed);
  const exteriorRooms = new Set(exterior.map((segment) => segment.roomId));
  const outdoorIds = new Set(
    next.rooms.filter((room) => inferRoomZone(room) === "outdoor").map((room) => room.id),
  );
  const isOpenSpace = outdoorIds.size >= Math.max(2, Math.ceil(next.rooms.length * 0.4));
  const usedDoorIds = new Set(next.doors.map((door) => door.id));
  const nextDoorId = (base: string): string => {
    let id = base;
    let suffix = 2;
    while (usedDoorIds.has(id)) id = `${base}_${suffix++}`;
    usedDoorIds.add(id);
    return id;
  };
  const hasDoorBetween = (a: string, b: string): boolean =>
    next.doors.some(
      (door) =>
        (door.aRoomId === a && door.bRoomId === b) ||
        (door.aRoomId === b && door.bRoomId === a),
    );
  const hasExteriorDoor = (roomId: string): boolean =>
    next.doors.some(
      (door) =>
        door.aRoomId === roomId && (door.exterior === true || door.bRoomId === "__exterior__"),
    );
  const addExteriorDoor = (roomId: string): void => {
    if (!exteriorRooms.has(roomId) || hasExteriorDoor(roomId)) return;
    next.doors.push({
      id: nextDoorId(`ext_door_${roomId}`),
      aRoomId: roomId,
      bRoomId: "__exterior__",
      exterior: true,
      state: "closed",
    });
  };
  const addDoorAndLink = (room: RoomDef, target: RoomDef): void => {
    const a = placedById.get(room.id);
    const b = placedById.get(target.id);
    if (!a || !b || a.floor !== b.floor || !sharedWall(a, b)) return;
    if (!hasDoorBetween(room.id, target.id)) {
      next.doors.push({
        id: nextDoorId(`auto_outdoor_door_${room.id}_${target.id}`),
        aRoomId: room.id,
        bRoomId: target.id,
        state: "open",
      });
    }
    if (!(room.links ?? []).some((link) => link.to === target.id)) {
      room.links = [
        ...(room.links ?? []),
        { to: target.id, relation: relativeDirectionFromPositions(a, b) },
      ];
    }
  };
  const adjacentOutdoor = (room: RoomDef): RoomDef[] => {
    const a = placedById.get(room.id);
    if (!a) return [];
    return placed
      .filter(
        (candidate) =>
          outdoorIds.has(candidate.room.id) &&
          candidate.floor === a.floor &&
          !!sharedWall(a, candidate),
      )
      .map((candidate) => candidate.room)
      .sort(
        (x, y) =>
          roomFootprintFor(y).w * roomFootprintFor(y).h -
            roomFootprintFor(x).w * roomFootprintFor(x).h ||
          x.id.localeCompare(y.id),
      );
  };

  if (!isOpenSpace) {
    for (const room of next.rooms) {
      if (roomNeedsExteriorDoor(room)) addExteriorDoor(room.id);
    }
  }
  for (const room of next.rooms) {
    if (outdoorIds.has(room.id)) continue;
    const isPod = openSpacePodZone(room) !== null;
    const outdoorFacing =
      OUTDOOR_FACING_NAME.test(room.name) ||
      room.role === "living" ||
      room.role === "dining" ||
      room.role === "study" ||
      room.role === "kitchen";
    if (!isPod && !outdoorFacing) continue;
    const targets = adjacentOutdoor(room);
    if (targets.length === 0) continue;
    const alreadyOpensOut = targets.some((target) => hasDoorBetween(room.id, target.id));
    if (alreadyOpensOut) continue;
    addDoorAndLink(room, targets[0]!);
  }
  return next;
}

/** A door is a real opening only when it connects two rooms or the exterior. */
export function isOpenDoor(door: DoorDef): boolean {
  return door.state !== "archway" && !door.locked && (door.state ?? "open") === "open";
}

/** Ancestors for an anchor's container contents (used by tests and UI). */
export function anchorContents(anchor: AnchorDef): string[] {
  return anchor.contents ? [...anchor.contents] : [];
}


/**
 * Kitchens serve dining directly. Adds a kitchen↔dining/breakfast door (and a
 * matching link hint) when both room types exist and are not already linked.
 * Returns a cloned variant; the input is never mutated.
 */
export function connectKitchenToDining(variant: VariantDef): VariantDef {
  const next = structuredClone(variant);
  const kitchens = next.rooms.filter(
    (room) => room.role === "kitchen" || /kitchen|scullery/i.test(room.name),
  );
  const dining = next.rooms.filter(
    (room) => room.role === "dining" || /dining|breakfast/i.test(room.name),
  );
  if (kitchens.length === 0 || dining.length === 0) return next;
  // A serving door must sit on a shared same-floor wall. If no kitchen and
  // dining share a floor, do not invent a cross-floor door where a staircase
  // is what actually connects them.
  let kitchen: (typeof kitchens)[number] | undefined;
  let target: (typeof dining)[number] | undefined;
  for (const candidate of kitchens) {
    const match = dining.find(
      (room) =>
        room.id !== candidate.id && (room.floor ?? 0) === (candidate.floor ?? 0),
    );
    if (match) {
      kitchen = candidate;
      target = match;
      break;
    }
  }
  if (!kitchen || !target) return next;
  const linked = next.doors.some(
    (door) =>
      (door.aRoomId === kitchen.id && door.bRoomId === target.id) ||
      (door.bRoomId === kitchen.id && door.aRoomId === target.id),
  );
  if (!linked) {
    const id = `auto_door_${kitchen.id}_${target.id}`;
    if (!next.doors.some((door) => door.id === id)) {
      next.doors.push({
        id,
        aRoomId: kitchen.id,
        bRoomId: target.id,
        state: "open",
      });
    }
  }
  const roomLinked = (kitchen.links ?? []).some((link) => link.to === target.id);
  if (!roomLinked) {
    let relation: RelativeDirection = "east_of";
    try {
      const floorMap = new Map(next.rooms.map((room) => [room.id, room.floor ?? 0]));
      const placed = new Map(
        solveFloorplan(next, floorMap).rooms.map((placement) => [placement.room.id, placement]),
      );
      const a = placed.get(kitchen.id);
      const b = placed.get(target.id);
      if (a && b) relation = relativeDirectionFromPositions(a, b);
    } catch {
      // Keep a deterministic fallback when the layout cannot be solved.
    }
    kitchen.links = [...(kitchen.links ?? []), { to: target.id, relation }];
  }
  return next;
}
