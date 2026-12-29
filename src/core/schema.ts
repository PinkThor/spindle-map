/**
 * Core spatial-map schemas. Everything in src/core is pure TypeScript and is
 * shared by the backend worker and the browser bundle.
 */

export const SCHEMA_VERSION = 1 as const;

/** Hard library caps from the locked v1 spec. */
export const LIBRARY_LIMITS = Object.freeze({
  macroLocations: 200,
  roomsPerVariant: 64,
  anchorsPerRoom: 60,
  floorsPerVariant: 12,
});

export interface CapWarning {
  code:
    | "MACRO_LOCATIONS_OVER_LIMIT"
    | "ROOMS_OVER_LIMIT"
    | "ANCHORS_OVER_LIMIT"
    | "FLOORS_OVER_LIMIT";
  count: number;
  limit: number;
  message: string;
}

export function validateWorldCaps(world: WorldDef): CapWarning[] {
  if (world.locations.length <= LIBRARY_LIMITS.macroLocations) return [];
  return [
    {
      code: "MACRO_LOCATIONS_OVER_LIMIT",
      count: world.locations.length,
      limit: LIBRARY_LIMITS.macroLocations,
      message: `World has ${world.locations.length} macro locations (limit ${LIBRARY_LIMITS.macroLocations}).`,
    },
  ];
}

export function validateVariantCaps(variant: VariantDef): CapWarning[] {
  const warnings: CapWarning[] = [];
  if (variant.rooms.length > LIBRARY_LIMITS.roomsPerVariant) {
    warnings.push({
      code: "ROOMS_OVER_LIMIT",
      count: variant.rooms.length,
      limit: LIBRARY_LIMITS.roomsPerVariant,
      message: `Variant has ${variant.rooms.length} rooms (limit ${LIBRARY_LIMITS.roomsPerVariant}).`,
    });
  }
  if (variant.floors.length > LIBRARY_LIMITS.floorsPerVariant) {
    warnings.push({
      code: "FLOORS_OVER_LIMIT",
      count: variant.floors.length,
      limit: LIBRARY_LIMITS.floorsPerVariant,
      message: `Variant has ${variant.floors.length} floors (limit ${LIBRARY_LIMITS.floorsPerVariant}).`,
    });
  }
  for (const room of variant.rooms) {
    const count = variant.anchors.filter((anchor) => anchor.roomId === room.id).length;
    if (count > LIBRARY_LIMITS.anchorsPerRoom) {
      warnings.push({
        code: "ANCHORS_OVER_LIMIT",
        count,
        limit: LIBRARY_LIMITS.anchorsPerRoom,
        message: `Room ${room.name} has ${count} anchors (limit ${LIBRARY_LIMITS.anchorsPerRoom}).`,
      });
    }
  }
  return warnings;
}

export type SchemaVersion = typeof SCHEMA_VERSION;

export interface Point {
  x: number;
  y: number;
}

export type Polygon = Point[];

export type LocationCategory =
  | "transit"
  | "residential"
  | "commercial"
  | "civic"
  | "leisure"
  | "industrial"
  | "park";

export type Importance = "primary" | "secondary";

/** Semantic town vocabulary shared by generation, layout and rendering. */
export type DistrictZone =
  | "downtown"
  | "entertainment"
  | "residential"
  | "waterfront"
  | "civic"
  | "industrial"
  | "hillside"
  | "campus"
  | "market"
  | "service"
  | "rural"
  | "mixed";

export const DISTRICT_ZONES: readonly DistrictZone[] = [
  "downtown",
  "entertainment",
  "residential",
  "waterfront",
  "civic",
  "industrial",
  "hillside",
  "campus",
  "market",
  "service",
  "rural",
  "mixed",
];

export type DistrictWealth =
  | "elite"
  | "upscale"
  | "mid"
  | "service"
  | "industrial"
  | "public";

export type RoadClass =
  | "arterial"
  | "collector"
  | "local"
  | "pedestrian"
  | "private_drive";

export type RoadNodeKind = "junction" | "plaza" | "roundabout" | "gate" | "edge";

export type LocationKind =
  | "hq_tower"
  | "office"
  | "arena"
  | "dome"
  | "concert_hall"
  | "studio"
  | "estate_compound"
  | "commercial"
  | "shop"
  | "cafe"
  | "market"
  | "nightlife"
  | "station"
  | "transit_hub"
  | "hotel"
  | "apartments"
  | "dorm"
  | "house"
  | "park"
  | "waterfront"
  | "bridge"
  | "civic"
  | "school"
  | "industrial"
  | "plaza"
  | "landmark"
  | "other";

export type LocationScale = "monumental" | "estate" | "large" | "medium" | "small";

export type LocationPrivacy = "public" | "semi_private" | "private_gated";

/** Governed towns and modern quarters are planned grids; only sparse frontiers are organic. */
export type LayoutArchetype = "planned_grid" | "organic_hamlet";

export interface DistrictDef {
  id: string;
  name: string;
  polygon: Polygon;
  /** Optional semantic fields; older worlds are inferred by the town layout. */
  zone?: DistrictZone;
  wealth?: DistrictWealth;
  elevation?: 0 | 1 | 2;
  adjacency?: string[];
  /** One-line sensory identity of the district. */
  character?: string;
  /** Dominant building materials, era and roofscape. */
  architecture?: string;
  /** The landmark that anchors this district. */
  signatureLandmark?: string;
  /** Street-naming convention or local naming flavor. */
  streetNaming?: string;
}

export interface WorldLocationDef {
  id: string;
  name: string;
  /** Optional nicknames/titles/shorthand synced from cards and lorebooks. */
  aliases?: string[];
  category: LocationCategory;
  importance: Importance;
  districtId?: string;
  /** Optional location slot. A slot owns the location's interior variants. */
  slotId?: string;
  /** Normalized macro coordinates in [0, 1]. */
  x: number;
  y: number;
  /** Role of the place, independent of its broad map category. */
  kind?: LocationKind;
  scale?: LocationScale;
  privacy?: LocationPrivacy;
  isLandmark?: boolean;
  /** The frontage road this location faces. */
  roadId?: string;
  /** Concise world fact shown to the interior generator and world tools. */
  description?: string;
  /** Why this place exists and what daily life happens here. */
  purpose?: string;
  /** Owner, faction or institution that controls the place. */
  owner?: string;
  /** Optional faction/alias when the owner is a group. */
  faction?: string;
  /** Architectural style or era for this specific building. */
  archStyle?: string;
  /** Plausible storey count for the building, used as an interior floor hint. */
  storeyHint?: number;
  /** How a visitor recognizes the entrance from the street. */
  entranceMotif?: string;
  /** Two to four concrete scene hooks grounded in the world record. */
  sceneHooks?: string[];
}

export interface RoadNodeDef {
  id: string;
  x: number;
  y: number;
  kind: RoadNodeKind;
}

export interface RoadDef {
  id: string;
  name: string;
  /** Legacy/inline geometry. Omitted when `nodeIds` fully describes the road. */
  points?: Point[];
  class?: RoadClass;
  /** Shared graph nodes, ordered from start to finish. */
  nodeIds?: string[];
}

export interface TransitLineDef {
  id: string;
  name: string;
  points: Point[];
  /** Location IDs that serve as stops on this line. */
  stopIds: string[];
}

export interface RiverDef {
  id: string;
  name: string;
  points: Point[];
  width: "thin" | "medium" | "wide";
}

export interface ParkDef {
  id: string;
  name: string;
  polygon: Polygon;
}

export interface WorldDef {
  schemaVersion: SchemaVersion;
  id: string;
  name: string;
  subtitle?: string;
  origin?: "fixture" | "imported" | "generated";
  /** Defaults to planned_grid; organic_hamlet is reserved for sparse villages. */
  layoutArchetype?: LayoutArchetype;
  districts: DistrictDef[];
  locations: WorldLocationDef[];
  /** Connected road graph; inferred from legacy `roads` on render when absent. */
  roadNodes?: RoadNodeDef[];
  roads: RoadDef[];
  transitLines: TransitLineDef[];
  rivers: RiverDef[];
  parks: ParkDef[];
}

export type RoomRole =
  | "entry"
  | "sleep"
  | "kitchen"
  | "bath"
  | "living"
  | "dining"
  | "hall"
  | "study"
  | "storage"
  | "other";

export type RoomSize = "small" | "medium" | "large";

/** Architectural zoning used by the deterministic floorplan solver. */
export type RoomZone =
  | "public"
  | "transit"
  | "circulation"
  | "service"
  | "private"
  | "outdoor"
  | "void";

export type RelativeDirection =
  | "north_of"
  | "north_east_of"
  | "east_of"
  | "south_east_of"
  | "south_of"
  | "south_west_of"
  | "west_of"
  | "north_west_of"
  | "above"
  | "below";

export interface RoomLinkDef {
  to: string;
  relation: RelativeDirection;
}

export interface GridOffset {
  x: number;
  y: number;
}

export interface RoomDef {
  id: string;
  name: string;
  role: RoomRole;
  size: RoomSize;
  /** Floor level (z). When omitted, above/below links may infer it. */
  floor?: number;
  links?: RoomLinkDef[];
  manualLayoutOffset?: GridOffset;
  /** Optional architectural zone; inferred from role and name when absent. */
  zone?: RoomZone;
  /** Optional explicit floorplan footprint (world units). */
  sizeOverride?: { w: number; h: number };
}

export interface AnchorDef {
  id: string;
  roomId: string;
  label: string;
  /** Canonical semantic tag used for variant remapping, e.g. "bed". */
  semanticTag: string;
  /** Optional explicit furniture preset; inferred from the tag/label when absent. */
  furnitureKind?: string;
  /** Optional contents for containers (fridge, wardrobe, desk, chest…). */
  contents?: string[];
  /** Optional placement relation override (e.g. under-stair storage). */
  placement?: "floor" | "wall" | "under_stair";
}

export type DoorState = "open" | "closed" | "locked" | "archway";

export interface DoorDef {
  id: string;
  aRoomId: string;
  bRoomId: string;
  locked?: boolean;
  /** Visual/state hint; locked doors are never considered open exits. */
  state?: DoorState;
  /** Which room's jamb carries the hinge (defaults to the a-room). */
  hinge?: "a" | "b";
  /** Exterior entrance door (`bRoomId` is the interior room or `__exterior__`). */
  exterior?: boolean;
}

export interface StairDef {
  id: string;
  fromRoomId: string;
  toRoomId: string;
  kind: "stairs" | "ladder" | "trapdoor" | "elevator";
  locked?: boolean;
}

export interface FloorDef {
  z: number;
  name: string;
}

export interface WindowDef {
  id: string;
  roomId: string;
  wall: "n" | "s" | "e" | "w";
  /** Center position along the wall, 0..1; defaults to 0.5. */
  offset?: number;
  /** Width as a fraction of the wall, 0.15..0.9. */
  width?: number;
  style?: "wide" | "small" | "tall" | "bay";
  frosted?: boolean;
  curtain?: boolean;
}

export interface VariantDef {
  schemaVersion: SchemaVersion;
  id: string;
  slotId: string;
  name: string;
  description?: string;
  /** Blueprint edit revision; incremented on every variant JSON mutation. */
  revision?: number;
  /** Blueprint edit timestamp (epoch ms). Historical journals are never rewritten. */
  updatedAt?: number;
  floors: FloorDef[];
  rooms: RoomDef[];
  anchors: AnchorDef[];
  doors: DoorDef[];
  stairs: StairDef[];
  /** Optional explicit exterior windows; inferred when absent. */
  windows?: WindowDef[];
}

export type EntityKind = "character" | "persona" | "item";

export type EntityTier = "main_ensemble" | "supporting_npc";

export type Relation =
  | "in"
  | "on"
  | "under"
  | "behind"
  | "beside"
  | "leaning_on"
  | "seated_at"
  | "attached_to"
  | "held_by";

/** Why an entity's position last changed. Drives the "Why?" trace UI. */
export type MoveReason =
  | "physical_move"
  | "scene_cut"
  | "in_transit"
  | "manual"
  | "alias_match";

/**
 * Lightweight provenance for the last applied route change. Optional and
 * additive; older chat documents simply omit it.
 */
export interface MoveTrace {
  matchedAlias?: string;
  confidence?: number;
  turnIndex?: number;
  reason?: MoveReason;
  /** Short excerpt (never the whole message) that caused the move. */
  sourceText?: string;
  /** Previous position, captured only when a real move is applied. */
  fromLocationId?: string;
  fromVariantId?: string;
  fromRoomId?: string;
  /** New position identifiers; compared against the active variant/room. */
  toVariantId?: string;
  toRoomId?: string;
  /** Which pipeline stamped this move; absent on legacy/service traces. */
  source?: "auto" | "manual";
}

export type TransitMode = "train" | "car" | "elevator" | "walk" | "other";

/**
 * Transient travel state for scenes set inside trains, cars, elevators or
 * rides between pins. Cleared on the next real physical arrival.
 */
export interface InTransitState {
  fromLocationId: string;
  toLocationId?: string;
  mode?: TransitMode;
  label?: string;
}

export interface EntityDef {
  id: string;
  name: string;
  kind: EntityKind;
  tier: EntityTier;
  characterId?: string;
  personaId?: string;
  /** Group-chat members stay positioned even when muted/silent. */
  muted?: boolean;
  archived?: boolean;
  promotedByRelation?: boolean;
  locationId: string;
  slotId?: string;
  roomId?: string;
  /** Anchor or entity parent. Absent means the entity sits at the room root. */
  parentId?: string;
  relation?: Relation;
  /** Stable visual ordering when an anchor holds several related entities. */
  elevationOrder?: number;
  /** Nicknames/titles/shorthand synced from cards, lorebooks and messages. */
  aliases?: string[];
  /** Provenance of the last applied route change. */
  lastMoveTrace?: MoveTrace;
  /** Present while the entity is between pins in a transit scene. */
  inTransit?: InTransitState;
}

export interface RoomFlags {
  locked: boolean;
  dark: boolean;
  broken: boolean;
}

export const DEFAULT_ROOM_FLAGS: RoomFlags = Object.freeze({
  locked: false,
  dark: false,
  broken: false,
});

export interface ChatRuntimeState {
  schemaVersion: SchemaVersion;
  chatId: string;
  worldId: string;
  activeVariants: Record<string, string>;
  entities: Record<string, EntityDef>;
  /** Keyed by `${slotId}:${roomId}`. */
  roomFlags: Record<string, RoomFlags>;
}

export type StoryClockSlot = "morning" | "afternoon" | "evening" | "night";
export type AgendaSlot = StoryClockSlot | "tomorrow";
export type AgendaStatus = "now" | "next" | "later" | "done";
export interface AgendaRecurrence {
  frequency: "daily" | "weekly";
  /** Weekly weekdays, 0 = Sunday .. 6 = Saturday. */
  weekdays?: number[];
  /** Optional day-period anchor when no exact time is stated. */
  slot?: StoryClockSlot;
  /** Short human label such as "Every Tuesday" or "Daily". */
  label?: string;
}
/**
 * Optional, chat-local story time. Absent by default so untouched chats keep
 * their exact historical prompt and document shape.
 */
export interface StoryClock {
  day: number;
  weekday?: string;
  /** Minutes since midnight, 0..1439. */
  minutes: number;
  slot?: StoryClockSlot;
  source?: "manual" | "chat_cue" | "story_data";
  /** Manual clocks pin the time until the user explicitly syncs to story data. */
  pinned?: boolean;
}

/**
 * Optional, additive story agenda entry. Soft time awareness only; it never
 * blocks movement or forces a scene.
 */
export interface AgendaItem {
  id: string;
  title: string;
  /** Day offset relative to storyClock.day; 1 means tomorrow. */
  dayOffset?: number;
  slot: AgendaSlot;
  /** Optional exact start, minutes since midnight. */
  timeMinutes?: number;
  durationMinutes?: number;
  who?: string;
  /** Resolved world location id, when this place exists on the map. */
  locationId?: string;
  /** Human place label used for matching / + Invent. */
  locationLabel?: string;
  status: AgendaStatus;
  createdAtTurn?: number;
  source?: "manual" | "chat_cue" | "pulled";
  /** Epoch ms when this item was last pulled from the chat transcript. */
  pulledAt?: number;
  /** Absolute story day (additive; relative to storyClock only when absent). */
  storyDay?: number;
  /** Short source quote used to justify a pulled plan. */
  evidence?: string;
  /** Extractor confidence 0..1. */
  confidence?: number;
  /** Lightweight source entry label / message reference (no prose). */
  sourceEntry?: string;
  /** Established or repeating plan; recurring rows never expire by storyDay. */
  recurrence?: AgendaRecurrence;
  /** True when the background auto-pull added this row (eligible for Undo). */
  autoApplied?: boolean;
}

export interface StateDiff {
  activeVariants?: Record<string, string | null>;
  entities?: Record<string, EntityDef | null>;
  roomFlags?: Record<string, RoomFlags | null>;
}

export type RegisterDirty = "name" | "relation" | "parent" | "flags" | "variant";

export const MAIN_TIER: EntityTier = "main_ensemble";
export const SUPPORTING_TIER: EntityTier = "supporting_npc";

export function roomKey(slotId: string, roomId: string): string {
  return `${slotId}:${roomId}`;
}

export function roomFootprint(size: RoomSize): { w: number; h: number } {
  switch (size) {
    case "small":
      return { w: 2, h: 2 };
    case "medium":
      return { w: 3, h: 3 };
    case "large":
      return { w: 4, h: 4 };
    default:
      return { w: 2, h: 2 };
  }
}

export function emptyRuntimeState(
  chatId: string,
  worldId: string,
  activeVariants: Record<string, string>,
  entities: Record<string, EntityDef> = {},
  roomFlags: Record<string, RoomFlags> = {},
): ChatRuntimeState {
  return {
    schemaVersion: SCHEMA_VERSION,
    chatId,
    worldId,
    activeVariants: { ...activeVariants },
    entities: { ...entities },
    roomFlags: { ...roomFlags },
  };
}
