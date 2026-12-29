import {
  SCHEMA_VERSION,
  type ChatRuntimeState,
  type EntityDef,
  type VariantDef,
  type WorldDef,
  type RoomFlags,
  roomKey,
} from "./schema.ts";

export const STARTER_WORLD_ID = "starter_town";
export const STARTER_SLOT_ID = "main_apartment";
export const STARTER_STUDIO_ID = "studio";
export const STARTER_LOFT_ID = "loft";
export const DEMO_CHAT_ID = "__demo__";

export const STARTER_CAST = {
  eldrin: { characterId: "eldrin", name: "Eldrin" },
  lyra: { characterId: "lyra", name: "Lyra" },
  persona: { personaId: "alex", name: "Alex" },
  patron: { name: "Patron" },
  courier: { name: "Courier" },
} as const;

export function createStarterWorld(): WorldDef {
  return {
    schemaVersion: SCHEMA_VERSION,
    id: STARTER_WORLD_ID,
    name: "Harbor Row",
    subtitle: "A compact modern town, drawn in thin wireframe.",
    origin: "fixture",
    districts: [
      {
        id: "old_town",
        name: "Old Town",
        polygon: [
          { x: 0.04, y: 0.34 },
          { x: 0.32, y: 0.28 },
          { x: 0.42, y: 0.48 },
          { x: 0.35, y: 0.9 },
          { x: 0.06, y: 0.92 },
        ],
      },
      {
        id: "midtown",
        name: "Midtown",
        polygon: [
          { x: 0.24, y: 0.04 },
          { x: 0.6, y: 0.02 },
          { x: 0.68, y: 0.34 },
          { x: 0.58, y: 0.5 },
          { x: 0.25, y: 0.46 },
        ],
      },
      {
        id: "riverside",
        name: "Riverside",
        polygon: [
          { x: 0.72, y: 0.06 },
          { x: 0.96, y: 0.12 },
          { x: 0.96, y: 0.92 },
          { x: 0.72, y: 0.94 },
          { x: 0.66, y: 0.56 },
          { x: 0.7, y: 0.3 },
        ],
      },
    ],
    locations: [
      {
        id: "maple_house",
        name: "Maple House",
        category: "residential",
        importance: "primary",
        districtId: "old_town",
        slotId: STARTER_SLOT_ID,
        x: 0.22,
        y: 0.66,
      },
      {
        id: "corner_store",
        name: "Harbor Corner Store",
        category: "commercial",
        importance: "secondary",
        districtId: "old_town",
        x: 0.12,
        y: 0.53,
      },
      {
        id: "bookstore",
        name: "Marrow & Quill Books",
        category: "commercial",
        importance: "secondary",
        districtId: "old_town",
        x: 0.28,
        y: 0.47,
      },
      {
        id: "laundromat",
        name: "Spin Cycle Laundromat",
        category: "commercial",
        importance: "secondary",
        districtId: "old_town",
        x: 0.13,
        y: 0.78,
      },
      {
        id: "diner",
        name: "The Copper Spoon",
        category: "leisure",
        importance: "secondary",
        districtId: "old_town",
        x: 0.3,
        y: 0.82,
      },
      {
        id: "station_central",
        name: "Central Station",
        category: "transit",
        importance: "primary",
        districtId: "midtown",
        x: 0.46,
        y: 0.17,
      },
      {
        id: "civic_center",
        name: "Civic Center",
        category: "civic",
        importance: "primary",
        districtId: "midtown",
        x: 0.37,
        y: 0.32,
      },
      {
        id: "library",
        name: "Harbor Library",
        category: "civic",
        importance: "secondary",
        districtId: "midtown",
        x: 0.28,
        y: 0.3,
      },
      {
        id: "cafe",
        name: "Ember & Oak Cafe",
        category: "commercial",
        importance: "secondary",
        districtId: "midtown",
        x: 0.52,
        y: 0.35,
      },
      {
        id: "bank",
        name: "Tidewater Bank",
        category: "commercial",
        importance: "secondary",
        districtId: "midtown",
        x: 0.45,
        y: 0.41,
      },
      {
        id: "market",
        name: "Midtown Market Hall",
        category: "commercial",
        importance: "secondary",
        districtId: "midtown",
        x: 0.54,
        y: 0.11,
      },
      {
        id: "station_east",
        name: "Riverside Station",
        category: "transit",
        importance: "primary",
        districtId: "riverside",
        x: 0.82,
        y: 0.22,
      },
      {
        id: "riverside_park",
        name: "Riverside Park",
        category: "park",
        importance: "primary",
        districtId: "riverside",
        x: 0.84,
        y: 0.51,
      },
      {
        id: "alley_bar",
        name: "The Low Tide Bar",
        category: "leisure",
        importance: "secondary",
        districtId: "riverside",
        x: 0.77,
        y: 0.68,
      },
      {
        id: "gallery",
        name: "Pier Light Gallery",
        category: "leisure",
        importance: "secondary",
        districtId: "riverside",
        x: 0.89,
        y: 0.78,
      },
      {
        id: "clinic",
        name: "Riverside Clinic",
        category: "civic",
        importance: "secondary",
        districtId: "riverside",
        x: 0.74,
        y: 0.87,
      },
    ],
    roads: [
      {
        id: "harbor_avenue",
        name: "Harbor Avenue",
        points: [
          { x: 0.04, y: 0.44 },
          { x: 0.26, y: 0.42 },
          { x: 0.46, y: 0.38 },
          { x: 0.62, y: 0.36 },
          { x: 0.83, y: 0.34 },
          { x: 0.96, y: 0.36 },
        ],
      },
      {
        id: "market_road",
        name: "Market Road",
        points: [
          { x: 0.2, y: 0.11 },
          { x: 0.35, y: 0.18 },
          { x: 0.47, y: 0.25 },
          { x: 0.62, y: 0.2 },
          { x: 0.8, y: 0.16 },
        ],
      },
      {
        id: "old_town_lane",
        name: "Linden Lane",
        points: [
          { x: 0.1, y: 0.6 },
          { x: 0.24, y: 0.58 },
          { x: 0.38, y: 0.66 },
          { x: 0.42, y: 0.82 },
        ],
      },
    ],
    transitLines: [
      {
        id: "bayline",
        name: "Bay Line",
        points: [
          { x: 0.05, y: 0.24 },
          { x: 0.24, y: 0.2 },
          { x: 0.46, y: 0.17 },
          { x: 0.62, y: 0.19 },
          { x: 0.82, y: 0.22 },
          { x: 0.95, y: 0.26 },
        ],
        stopIds: ["station_central", "station_east"],
      },
    ],
    rivers: [
      {
        id: "harbor_river",
        name: "Harbor River",
        width: "medium",
        points: [
          { x: 0.63, y: 0.02 },
          { x: 0.6, y: 0.17 },
          { x: 0.67, y: 0.31 },
          { x: 0.62, y: 0.45 },
          { x: 0.69, y: 0.59 },
          { x: 0.63, y: 0.75 },
          { x: 0.67, y: 0.98 },
        ],
      },
    ],
    parks: [
      {
        id: "park_meridian",
        name: "Meridian Green",
        polygon: [
          { x: 0.33, y: 0.07 },
          { x: 0.43, y: 0.06 },
          { x: 0.45, y: 0.16 },
          { x: 0.35, y: 0.17 },
        ],
      },
      {
        id: "park_harbor",
        name: "Harbor Green",
        polygon: [
          { x: 0.78, y: 0.44 },
          { x: 0.91, y: 0.43 },
          { x: 0.93, y: 0.58 },
          { x: 0.8, y: 0.6 },
        ],
      },
    ],
  };
}

/**
 * Modernised mock "Hololive Quarter" used by the macro-layout tests and the
 * browser harness. It is a complete rich-schema world: graph nodes, typed
 * roads, rail, river, parks, elite hilltop estates, a live dome and a station.
 */
export function createHololiveQuarterWorld(): WorldDef {
  return {
    schemaVersion: SCHEMA_VERSION,
    id: "hololive_quarter",
    name: "Hololive Quarter",
    subtitle: "A governed fan-city laid out on a clear avenue grid.",
    origin: "fixture",
    layoutArchetype: "planned_grid",
    districts: [
      {
        id: "soundstage_row",
        name: "Soundstage Row",
        zone: "campus",
        wealth: "upscale",
        elevation: 0,
        adjacency: ["peck_hill", "holo_plaza"],
        polygon: [
          { x: 0, y: 0 },
          { x: 0.5, y: 0 },
          { x: 0.5, y: 0.45 },
          { x: 0, y: 0.45 },
        ],
      },
      {
        id: "peck_hill",
        name: "Peck Hill",
        zone: "hillside",
        wealth: "elite",
        elevation: 2,
        adjacency: ["soundstage_row", "holo_plaza", "merch_arcade"],
        polygon: [
          { x: 0.5, y: 0 },
          { x: 1, y: 0 },
          { x: 1, y: 0.45 },
          { x: 0.5, y: 0.45 },
        ],
      },
      {
        id: "holo_plaza",
        name: "Holo Plaza",
        zone: "entertainment",
        wealth: "upscale",
        elevation: 0,
        adjacency: ["soundstage_row", "peck_hill", "merch_arcade", "riverwalk"],
        polygon: [
          { x: 0, y: 0.45 },
          { x: 0.5, y: 0.45 },
          { x: 0.5, y: 0.7 },
          { x: 0, y: 0.7 },
        ],
      },
      {
        id: "merch_arcade",
        name: "Merch Arcade",
        zone: "market",
        wealth: "mid",
        elevation: 0,
        adjacency: ["peck_hill", "holo_plaza", "riverwalk"],
        polygon: [
          { x: 0.5, y: 0.45 },
          { x: 1, y: 0.45 },
          { x: 1, y: 0.7 },
          { x: 0.5, y: 0.7 },
        ],
      },
      {
        id: "riverwalk",
        name: "Riverwalk",
        zone: "waterfront",
        wealth: "public",
        elevation: 0,
        adjacency: ["holo_plaza", "merch_arcade"],
        polygon: [
          { x: 0, y: 0.7 },
          { x: 1, y: 0.7 },
          { x: 1, y: 1 },
          { x: 0, y: 1 },
        ],
      },
    ],
    locations: [
      {
        id: "hololive_hq",
        name: "Hololive HQ",
        category: "commercial",
        importance: "primary",
        kind: "hq_tower",
        scale: "monumental",
        privacy: "public",
        isLandmark: true,
        districtId: "holo_plaza",
        roadId: "holo_avenue",
        slotId: "main_apartment",
        x: 0.32,
        y: 0.54,
      },
      {
        id: "hololive_live_dome",
        name: "Hololive Live Dome",
        category: "leisure",
        importance: "primary",
        kind: "arena",
        scale: "monumental",
        privacy: "public",
        isLandmark: true,
        districtId: "holo_plaza",
        roadId: "holo_avenue",
        x: 0.2,
        y: 0.6,
      },
      {
        id: "mocap_campus",
        name: "Hololive Motion Campus",
        category: "commercial",
        importance: "secondary",
        kind: "studio",
        scale: "large",
        privacy: "semi_private",
        isLandmark: false,
        districtId: "soundstage_row",
        roadId: "studio_boulevard",
        x: 0.34,
        y: 0.31,
      },
      {
        id: "stage_one",
        name: "Stage One Soundstage",
        category: "commercial",
        importance: "secondary",
        kind: "studio",
        scale: "large",
        privacy: "semi_private",
        isLandmark: false,
        districtId: "soundstage_row",
        roadId: "west_cross",
        x: 0.12,
        y: 0.32,
      },
      {
        id: "stage_two",
        name: "Stage Two Soundstage",
        category: "commercial",
        importance: "secondary",
        kind: "studio",
        scale: "large",
        privacy: "semi_private",
        isLandmark: false,
        districtId: "soundstage_row",
        roadId: "studio_boulevard",
        x: 0.28,
        y: 0.11,
      },
      {
        id: "fan_plaza",
        name: "Fan Plaza",
        category: "leisure",
        importance: "secondary",
        kind: "plaza",
        scale: "large",
        privacy: "public",
        isLandmark: false,
        districtId: "holo_plaza",
        roadId: "holo_avenue",
        x: 0.43,
        y: 0.57,
      },
      {
        id: "hololive_station",
        name: "Hololive Station",
        category: "transit",
        importance: "primary",
        kind: "station",
        scale: "large",
        privacy: "public",
        isLandmark: true,
        districtId: "soundstage_row",
        roadId: "studio_boulevard",
        x: 0.49,
        y: 0.31,
      },
      {
        id: "merch_arcade",
        name: "Myth Merch Arcade",
        category: "commercial",
        importance: "primary",
        kind: "market",
        scale: "large",
        privacy: "public",
        isLandmark: true,
        districtId: "merch_arcade",
        roadId: "merch_walk",
        x: 0.64,
        y: 0.57,
      },
      {
        id: "sakura_cafe",
        name: "Sakura Fan Cafe",
        category: "commercial",
        importance: "secondary",
        kind: "cafe",
        scale: "medium",
        privacy: "public",
        isLandmark: false,
        districtId: "merch_arcade",
        roadId: "merch_walk",
        x: 0.72,
        y: 0.54,
      },
      {
        id: "izakaya_alley",
        name: "Late-Night Izakaya Alley",
        category: "leisure",
        importance: "secondary",
        kind: "nightlife",
        scale: "medium",
        privacy: "public",
        isLandmark: false,
        districtId: "merch_arcade",
        roadId: "merch_walk",
        x: 0.7,
        y: 0.64,
      },
      {
        id: "talent_hotel",
        name: "Talent Hotel",
        category: "residential",
        importance: "secondary",
        kind: "hotel",
        scale: "large",
        privacy: "semi_private",
        isLandmark: false,
        districtId: "merch_arcade",
        roadId: "east_cross",
        x: 0.91,
        y: 0.53,
      },
      {
        id: "talent_dorms",
        name: "Talent Dorms",
        category: "residential",
        importance: "secondary",
        kind: "dorm",
        scale: "large",
        privacy: "semi_private",
        isLandmark: false,
        districtId: "merch_arcade",
        roadId: "east_cross",
        x: 0.88,
        y: 0.64,
      },
      {
        id: "riverwalk_park",
        name: "Ame River Promenade",
        category: "park",
        importance: "primary",
        kind: "park",
        scale: "large",
        privacy: "public",
        isLandmark: true,
        districtId: "riverwalk",
        roadId: "river_promenade",
        x: 0.35,
        y: 0.9,
      },
      {
        id: "peck_estate",
        name: "Pierce Peck Estate",
        category: "residential",
        importance: "primary",
        kind: "estate_compound",
        scale: "estate",
        privacy: "private_gated",
        isLandmark: true,
        districtId: "peck_hill",
        roadId: "peck_private_drive",
        x: 0.74,
        y: 0.1,
      },
      {
        id: "sable_manor",
        name: "Sable Court Manor",
        category: "residential",
        importance: "secondary",
        kind: "estate_compound",
        scale: "estate",
        privacy: "private_gated",
        isLandmark: false,
        districtId: "peck_hill",
        roadId: "sable_private_drive",
        x: 0.9,
        y: 0.1,
      },
      {
        id: "peck_crossing",
        name: "Peck Crossing",
        category: "transit",
        importance: "secondary",
        kind: "bridge",
        scale: "medium",
        privacy: "public",
        isLandmark: false,
        districtId: "riverwalk",
        roadId: "east_cross",
        x: 0.7,
        y: 0.84,
      },
      {
        id: "holo_museum",
        name: "Hololive Museum",
        category: "civic",
        importance: "secondary",
        kind: "civic",
        scale: "large",
        privacy: "public",
        isLandmark: false,
        districtId: "holo_plaza",
        roadId: "west_cross",
        x: 0.1,
        y: 0.54,
      },
      {
        id: "merch_depot",
        name: "Merch Fulfilment Yard",
        category: "industrial",
        importance: "secondary",
        kind: "industrial",
        scale: "medium",
        privacy: "semi_private",
        isLandmark: false,
        districtId: "merch_arcade",
        roadId: "river_promenade",
        x: 0.76,
        y: 0.67,
      },
      {
        id: "ame_brewing",
        name: "Ame Brewing Works",
        category: "industrial",
        importance: "secondary",
        kind: "industrial",
        scale: "medium",
        privacy: "semi_private",
        isLandmark: false,
        districtId: "riverwalk",
        roadId: "west_cross",
        x: 0.12,
        y: 0.9,
      },
      {
        id: "holo_gift_hall",
        name: "Holo Gift Hall",
        category: "commercial",
        importance: "secondary",
        kind: "shop",
        scale: "large",
        privacy: "public",
        isLandmark: false,
        districtId: "holo_plaza",
        roadId: "holo_avenue",
        x: 0.36,
        y: 0.66,
      },
    ],
    roadNodes: [
      { id: "north_west", x: 0.2, y: 0, kind: "edge" },
      { id: "north_central", x: 0.5, y: 0, kind: "edge" },
      { id: "north_east", x: 0.8, y: 0, kind: "edge" },
      { id: "west_north", x: 0, y: 0.2, kind: "edge" },
      { id: "east_north", x: 1, y: 0.2, kind: "edge" },
      { id: "west_mid", x: 0, y: 0.45, kind: "edge" },
      { id: "east_mid", x: 1, y: 0.45, kind: "edge" },
      { id: "west_south", x: 0, y: 0.7, kind: "edge" },
      { id: "east_south", x: 1, y: 0.7, kind: "edge" },
      { id: "south_west", x: 0.2, y: 1, kind: "edge" },
      { id: "south_central", x: 0.5, y: 1, kind: "edge" },
      { id: "south_east", x: 0.8, y: 1, kind: "edge" },
      { id: "studio_west", x: 0.2, y: 0.2, kind: "junction" },
      { id: "studio_central", x: 0.5, y: 0.2, kind: "junction" },
      { id: "studio_east", x: 0.8, y: 0.2, kind: "junction" },
      { id: "plaza_west", x: 0.2, y: 0.45, kind: "junction" },
      { id: "plaza_roundabout", x: 0.5, y: 0.45, kind: "roundabout" },
      { id: "plaza_east", x: 0.8, y: 0.45, kind: "junction" },
      { id: "river_west", x: 0.2, y: 0.7, kind: "junction" },
      { id: "river_central", x: 0.5, y: 0.7, kind: "junction" },
      { id: "river_east", x: 0.8, y: 0.7, kind: "junction" },
      { id: "arcade_start", x: 0.65, y: 0.45, kind: "junction" },
      { id: "arcade_mid", x: 0.65, y: 0.57, kind: "plaza" },
      { id: "arcade_end", x: 0.65, y: 0.7, kind: "junction" },
      { id: "hill_bend", x: 0.78, y: 0.12, kind: "junction" },
      { id: "peck_gate", x: 0.72, y: 0.08, kind: "gate" },
      { id: "sable_bend", x: 0.88, y: 0.13, kind: "junction" },
      { id: "sable_gate", x: 0.92, y: 0.07, kind: "gate" },
    ],
    roads: [
      {
        id: "studio_boulevard",
        name: "Studio Boulevard",
        class: "arterial",
        nodeIds: ["west_north", "studio_west", "studio_central", "studio_east", "east_north"],
      },
      {
        id: "holo_avenue",
        name: "Holo Avenue",
        class: "arterial",
        nodeIds: ["west_mid", "plaza_west", "plaza_roundabout", "plaza_east", "east_mid"],
      },
      {
        id: "river_promenade",
        name: "Ame River Promenade",
        class: "pedestrian",
        nodeIds: ["west_south", "river_west", "river_central", "river_east", "east_south"],
      },
      {
        id: "west_cross",
        name: "West Cross",
        class: "local",
        nodeIds: ["north_west", "studio_west", "plaza_west", "river_west", "south_west"],
      },
      {
        id: "central_cross",
        name: "Central Cross",
        class: "collector",
        nodeIds: ["north_central", "studio_central", "plaza_roundabout", "river_central", "south_central"],
      },
      {
        id: "east_cross",
        name: "East Cross",
        class: "local",
        nodeIds: ["north_east", "studio_east", "plaza_east", "river_east", "south_east"],
      },
      {
        id: "peck_private_drive",
        name: "Peck Gate Drive",
        class: "private_drive",
        nodeIds: ["studio_east", "hill_bend", "peck_gate"],
      },
      {
        id: "sable_private_drive",
        name: "Sable Court Drive",
        class: "private_drive",
        nodeIds: ["studio_east", "sable_bend", "sable_gate"],
      },
      {
        id: "merch_walk",
        name: "Myth Arcade Walk",
        class: "pedestrian",
        nodeIds: ["arcade_start", "arcade_mid", "arcade_end"],
      },
    ],
    transitLines: [
      {
        id: "bayline",
        name: "Bay Line",
        points: [
          { x: 0, y: 0.34 },
          { x: 0.25, y: 0.32 },
          { x: 0.49, y: 0.31 },
          { x: 0.7, y: 0.32 },
          { x: 1, y: 0.36 },
        ],
        stopIds: ["hololive_station"],
      },
    ],
    rivers: [
      {
        id: "ame_river",
        name: "Ame River",
        width: "medium",
        points: [
          { x: 0, y: 0.8 },
          { x: 0.2, y: 0.79 },
          { x: 0.4, y: 0.805 },
          { x: 0.6, y: 0.79 },
          { x: 0.8, y: 0.805 },
          { x: 1, y: 0.8 },
        ],
      },
    ],
    parks: [
      {
        id: "ame_river_park",
        name: "Ame River Park",
        polygon: [
          { x: 0.22, y: 0.86 },
          { x: 0.36, y: 0.83 },
          { x: 0.48, y: 0.86 },
          { x: 0.46, y: 0.97 },
          { x: 0.28, y: 0.98 },
          { x: 0.22, y: 0.94 },
        ],
      },
    ],
  };
}

export function createStudioVariant(): VariantDef {
  return {
    schemaVersion: SCHEMA_VERSION,
    id: STARTER_STUDIO_ID,
    slotId: STARTER_SLOT_ID,
    name: "Studio",
    description: "A compact, single-floor studio apartment.",
    floors: [{ z: 0, name: "Studio floor" }],
    rooms: [
      {
        id: "s_entry",
        name: "Entry",
        role: "entry",
        size: "small",
        floor: 0,
      },
      {
        id: "s_living",
        name: "Studio Living",
        role: "living",
        size: "medium",
        floor: 0,
        links: [{ to: "s_entry", relation: "east_of" }],
      },
      {
        id: "s_kitchen",
        name: "Kitchenette",
        role: "kitchen",
        size: "small",
        floor: 0,
        links: [{ to: "s_living", relation: "north_of" }],
      },
      {
        id: "s_sleep",
        name: "Sleeping Nook",
        role: "sleep",
        size: "small",
        floor: 0,
        links: [{ to: "s_living", relation: "east_of" }],
      },
      {
        id: "s_bath",
        name: "Bath",
        role: "bath",
        size: "small",
        floor: 0,
        links: [{ to: "s_entry", relation: "south_of" }],
      },
    ],
    anchors: [
      {
        id: "s_bed",
        roomId: "s_sleep",
        label: "Bed",
        semanticTag: "bed",
      },
      {
        id: "s_sofa",
        roomId: "s_living",
        label: "Sofa",
        semanticTag: "sofa",
      },
      {
        id: "s_desk",
        roomId: "s_living",
        label: "Folding desk",
        semanticTag: "desk",
      },
      {
        id: "s_kitchen_counter",
        roomId: "s_kitchen",
        label: "Kitchen counter",
        semanticTag: "kitchen_counter",
      },
      {
        id: "s_bath_sink",
        roomId: "s_bath",
        label: "Bath sink",
        semanticTag: "bath_sink",
      },
    ],
    doors: [
      { id: "sd_entry_living", aRoomId: "s_entry", bRoomId: "s_living", state: "open" },
      { id: "sd_living_sleep", aRoomId: "s_living", bRoomId: "s_sleep", state: "open" },
      { id: "sd_living_kitchen", aRoomId: "s_living", bRoomId: "s_kitchen", state: "open" },
      { id: "sd_entry_bath", aRoomId: "s_entry", bRoomId: "s_bath", state: "open" },
    ],
    stairs: [],
  };
}

export function createLoftVariant(): VariantDef {
  return {
    schemaVersion: SCHEMA_VERSION,
    id: STARTER_LOFT_ID,
    slotId: STARTER_SLOT_ID,
    name: "Loft",
    description: "A two-floor apartment with the bedroom up the studio stairs.",
    floors: [
      { z: 0, name: "Main floor" },
      { z: 1, name: "Loft floor" },
    ],
    rooms: [
      {
        id: "l_entry",
        name: "Entry",
        role: "entry",
        size: "small",
        floor: 0,
      },
      {
        id: "l_living",
        name: "Living Room",
        role: "living",
        size: "large",
        floor: 0,
        links: [{ to: "l_entry", relation: "east_of" }],
      },
      {
        id: "l_kitchen",
        name: "Kitchen",
        role: "kitchen",
        size: "medium",
        floor: 0,
        links: [{ to: "l_living", relation: "north_of" }],
      },
      {
        id: "l_bath",
        name: "Bath",
        role: "bath",
        size: "small",
        floor: 0,
        links: [{ to: "l_entry", relation: "south_of" }],
      },
      {
        id: "l_loft_hall",
        name: "Loft Hall",
        role: "hall",
        size: "small",
        floor: 1,
        links: [{ to: "l_living", relation: "above" }],
      },
      {
        id: "l_bedroom",
        name: "Bedroom",
        role: "sleep",
        size: "large",
        floor: 1,
        links: [{ to: "l_loft_hall", relation: "east_of" }],
      },
      {
        id: "l_loft_bath",
        name: "Loft Bath",
        role: "bath",
        size: "small",
        floor: 1,
        links: [{ to: "l_loft_hall", relation: "north_of" }],
      },
    ],
    anchors: [
      {
        id: "l_bed",
        roomId: "l_bedroom",
        label: "Bed",
        semanticTag: "bed",
      },
      {
        id: "l_wardrobe",
        roomId: "l_bedroom",
        label: "Wardrobe",
        semanticTag: "wardrobe",
      },
      {
        id: "l_sofa",
        roomId: "l_living",
        label: "Sofa",
        semanticTag: "sofa",
      },
      {
        id: "l_desk",
        roomId: "l_living",
        label: "Writing desk",
        semanticTag: "desk",
      },
      {
        id: "l_bookshelf",
        roomId: "l_living",
        label: "Bookshelf",
        semanticTag: "bookshelf",
      },
      {
        id: "l_kitchen_counter",
        roomId: "l_kitchen",
        label: "Kitchen counter",
        semanticTag: "kitchen_counter",
      },
      {
        id: "l_fridge",
        roomId: "l_kitchen",
        label: "Fridge",
        semanticTag: "fridge",
      },
      {
        id: "l_bath_sink",
        roomId: "l_bath",
        label: "Bath sink",
        semanticTag: "bath_sink",
      },
      {
        id: "l_hall_bench",
        roomId: "l_loft_hall",
        label: "Hall bench",
        semanticTag: "bench",
      },
      {
        id: "l_loft_sink",
        roomId: "l_loft_bath",
        label: "Loft sink",
        semanticTag: "bath_sink",
      },
    ],
    doors: [
      { id: "ld_entry_living", aRoomId: "l_entry", bRoomId: "l_living", state: "open" },
      { id: "ld_living_kitchen", aRoomId: "l_living", bRoomId: "l_kitchen", state: "open" },
      { id: "ld_entry_bath", aRoomId: "l_entry", bRoomId: "l_bath", state: "open" },
      { id: "ld_hall_bedroom", aRoomId: "l_loft_hall", bRoomId: "l_bedroom", state: "open" },
      { id: "ld_hall_bath", aRoomId: "l_loft_hall", bRoomId: "l_loft_bath", state: "open" },
    ],
    stairs: [
      {
        id: "stairs_living_hall",
        fromRoomId: "l_living",
        toRoomId: "l_loft_hall",
        kind: "stairs",
      },
    ],
  };
}

export function starterRoomFlags(): Record<string, RoomFlags> {
  return {
    [roomKey(STARTER_SLOT_ID, "l_bath")]: { locked: false, dark: true, broken: false },
  };
}

export function starterEntities(): Record<string, EntityDef> {
  return {
    "character:eldrin": {
      id: "character:eldrin",
      name: STARTER_CAST.eldrin.name,
      kind: "character",
      tier: "main_ensemble",
      characterId: STARTER_CAST.eldrin.characterId,
      locationId: "maple_house",
      slotId: STARTER_SLOT_ID,
      roomId: "l_bedroom",
      parentId: "l_bed",
      relation: "on",
      elevationOrder: 0,
    },
    "character:lyra": {
      id: "character:lyra",
      name: STARTER_CAST.lyra.name,
      kind: "character",
      tier: "main_ensemble",
      characterId: STARTER_CAST.lyra.characterId,
      locationId: "maple_house",
      slotId: STARTER_SLOT_ID,
      roomId: "l_bedroom",
      parentId: "character:eldrin",
      relation: "on",
      elevationOrder: 1,
    },
    "item:phone": {
      id: "item:phone",
      name: "Phone",
      kind: "item",
      tier: "main_ensemble",
      locationId: "maple_house",
      slotId: STARTER_SLOT_ID,
      roomId: "l_bedroom",
      parentId: "character:lyra",
      relation: "held_by",
      elevationOrder: 2,
    },
    "item:scarf": {
      id: "item:scarf",
      name: "Scarf",
      kind: "item",
      tier: "main_ensemble",
      locationId: "maple_house",
      slotId: STARTER_SLOT_ID,
      roomId: "l_bedroom",
      parentId: "character:eldrin",
      relation: "attached_to",
      elevationOrder: 1,
    },
    "persona:alex": {
      id: "persona:alex",
      name: STARTER_CAST.persona.name,
      kind: "persona",
      tier: "main_ensemble",
      personaId: STARTER_CAST.persona.personaId,
      locationId: "maple_house",
      slotId: STARTER_SLOT_ID,
      roomId: "l_entry",
    },
    "npc:patron": {
      id: "npc:patron",
      name: STARTER_CAST.patron.name,
      kind: "character",
      tier: "supporting_npc",
      locationId: "maple_house",
      slotId: STARTER_SLOT_ID,
      roomId: "l_living",
    },
    "npc:courier": {
      id: "npc:courier",
      name: STARTER_CAST.courier.name,
      kind: "character",
      tier: "supporting_npc",
      locationId: "maple_house",
      slotId: STARTER_SLOT_ID,
      roomId: "l_living",
    },
  };
}

export function createDemoChatState(chatId = DEMO_CHAT_ID): ChatRuntimeState {
  return {
    schemaVersion: SCHEMA_VERSION,
    chatId,
    worldId: STARTER_WORLD_ID,
    activeVariants: { [STARTER_SLOT_ID]: STARTER_LOFT_ID },
    entities: starterEntities(),
    roomFlags: starterRoomFlags(),
  };
}

export function starterVariants(): Record<string, VariantDef> {
  return {
    [STARTER_SLOT_ID]: createLoftVariant(),
  };
}

export function starterVariantLibrary(): Record<string, Record<string, VariantDef>> {
  return {
    [STARTER_SLOT_ID]: {
      [STARTER_STUDIO_ID]: createStudioVariant(),
      [STARTER_LOFT_ID]: createLoftVariant(),
    },
  };
}

export const GREAT_HOUSE_ID = "great_house";

/**
 * The Great House (live rev 17 fixture), preserved verbatim for layout
 * compatibility checks. No journal or saved-world data is mutated by rendering.
 */
export function createGreatHouseVariant(): VariantDef {
  return {
  "schemaVersion": 1,
  "id": "variant_great_house_starter",
  "slotId": "slot_willford_great_house",
  "name": "The Great House",
  "floors": [
    {
      "z": 0,
      "name": "Ground floor"
    }
  ],
  "rooms": [
    {
      "id": "entrance_hall",
      "name": "Entrance Hall",
      "role": "entry",
      "size": "large",
      "floor": 0,
      "manualLayoutOffset": {
        "x": 5,
        "y": 4
      }
    },
    {
      "id": "long_corridor",
      "name": "Long Corridor",
      "role": "hall",
      "size": "large",
      "floor": 0,
      "links": [
        {
          "to": "entrance_hall",
          "relation": "north_of"
        }
      ],
      "manualLayoutOffset": {
        "x": 5,
        "y": 4
      }
    },
    {
      "id": "breakfast_room",
      "name": "Breakfast Room",
      "role": "dining",
      "size": "medium",
      "floor": 0,
      "links": [
        {
          "to": "long_corridor",
          "relation": "east_of"
        }
      ],
      "manualLayoutOffset": {
        "x": 5,
        "y": 4
      }
    },
    {
      "id": "dining_room",
      "name": "Dining Room",
      "role": "dining",
      "size": "large",
      "floor": 0,
      "links": [
        {
          "to": "long_corridor",
          "relation": "west_of"
        }
      ],
      "manualLayoutOffset": {
        "x": 5,
        "y": 4
      }
    },
    {
      "id": "kitchens",
      "name": "Kitchens",
      "role": "kitchen",
      "size": "large",
      "floor": 0,
      "links": [
        {
          "to": "long_corridor",
          "relation": "north_of"
        }
      ],
      "manualLayoutOffset": {
        "x": 5,
        "y": 4
      }
    },
    {
      "id": "late_lord_study",
      "name": "Late Lord's Study",
      "role": "study",
      "size": "medium",
      "floor": 0,
      "links": [
        {
          "to": "kitchens",
          "relation": "north_of"
        }
      ],
      "manualLayoutOffset": {
        "x": 5,
        "y": 4
      }
    },
    {
      "id": "master_bedchamber",
      "name": "Master's Bedchamber",
      "role": "sleep",
      "size": "large",
      "floor": 0,
      "links": [
        {
          "to": "breakfast_room",
          "relation": "east_of"
        }
      ],
      "manualLayoutOffset": {
        "x": 2,
        "y": 0
      }
    }
  ],
  "anchors": [
    {
      "id": "anchor_hall_table",
      "roomId": "entrance_hall",
      "label": "Hall table",
      "semanticTag": "table"
    },
    {
      "id": "anchor_corridor_bench",
      "roomId": "long_corridor",
      "label": "Corridor bench",
      "semanticTag": "bench"
    },
    {
      "id": "anchor_breakfast_sideboard",
      "roomId": "breakfast_room",
      "label": "Sideboard",
      "semanticTag": "sideboard"
    },
    {
      "id": "anchor_dining_table",
      "roomId": "dining_room",
      "label": "Dining table",
      "semanticTag": "table"
    },
    {
      "id": "anchor_kitchen_hearth",
      "roomId": "kitchens",
      "label": "Cooking hearth",
      "semanticTag": "hearth"
    },
    {
      "id": "anchor_study_desk",
      "roomId": "late_lord_study",
      "label": "Late lord's desk",
      "semanticTag": "desk"
    },
    {
      "id": "anchor_bedchamber_bed",
      "roomId": "master_bedchamber",
      "label": "Canopy bed",
      "semanticTag": "bed"
    }
  ],
  "doors": [
    {
      "id": "door_hall_corridor",
      "aRoomId": "entrance_hall",
      "bRoomId": "long_corridor",
      "locked": false,
      "state": "open"
    },
    {
      "id": "door_corridor_breakfast",
      "aRoomId": "long_corridor",
      "bRoomId": "breakfast_room",
      "locked": false,
      "state": "open"
    },
    {
      "id": "door_corridor_dining",
      "aRoomId": "long_corridor",
      "bRoomId": "dining_room",
      "locked": false,
      "state": "open"
    },
    {
      "id": "door_corridor_kitchens",
      "aRoomId": "long_corridor",
      "bRoomId": "kitchens",
      "locked": false,
      "state": "open"
    },
    {
      "id": "door_kitchens_study",
      "aRoomId": "kitchens",
      "bRoomId": "late_lord_study",
      "locked": false,
      "state": "closed"
    },
    {
      "id": "door_breakfast_bedchamber",
      "aRoomId": "breakfast_room",
      "bRoomId": "master_bedchamber",
      "locked": false,
      "state": "closed"
    }
  ],
  "stairs": [],
  "revision": 17,
  "updatedAt": 1797736319829
};
}
