/**
 * Reusable archetype priors for the Interior Design Vision-Critique Lab.
 *
 * This table is deliberately data-only: one entry per archetype FAMILY, keyed
 * by the same ids as `BRIEFS` in briefs.ts. It is meant to be consumed in two
 * ways:
 *   1. Prompt priors — fold `visualIdentity`, `signatureSpaces`,
 *      `requiredZones`, fixture rules and circulation notes into the semantic
 *      block handed to the generator, so a fresh brief inherits sound
 *      architectural logic without naming literal room ids.
 *   2. One-click visual preset chips — `label`, `presetChips`,
 *      `materialPalette` and `visualIdentity` describe a complete style that
 *      can be offered as a chip in the UI and merged into a prompt.
 *
 * The table never branches on brief wording. Every rule is generic to its
 * family; unseen archetypes should be handled by composing these fields
 * (zones + role fixtures + scale) rather than by adding string checks.
 *
 * Accessibility rule for every palette: hue is never the only cue. Each
 * swatch carries a shape/pattern cue (plank lines, tile grid, hatch, icon,
 * trim line) and a distinct value band, so the palette stays legible in
 * grayscale and to red-green / blue-yellow colorblind viewers.
 */
import type { RoomRole } from "../../src/core/schema.ts";
import type { ArchetypeGroup } from "./types.ts";

/** Every archetype family, in matrix order (15 tuning + 3 held-out). */
export const ARCHETYPE_FAMILIES = [
  "office_floor",
  "cafe_bakery",
  "convenience_store",
  "restaurant_kitchen",
  "salon_atelier",
  "school_wing",
  "medical_clinic",
  "public_library",
  "transit_station",
  "agency_hq_lobby",
  "studio_apartment",
  "family_house",
  "public_restroom",
  "hotel_suite",
  "warehouse_backoffice",
  "gym_studio",
  "museum_gallery",
  "late_night_diner",
] as const;

export type ArchetypeFamily = (typeof ARCHETYPE_FAMILIES)[number];

/** One muted, colorblind-safe material suggestion with a non-color cue. */
export interface PaletteSwatch {
  /** Human material name, e.g. "Pale oak". */
  name: string;
  /** Muted hex suggestion (valid 6-digit sRGB). */
  hex: string;
  /** Shape / icon / pattern cue that carries the meaning without color. */
  cue: string;
}

export interface MaterialPalette {
  floor: PaletteSwatch[];
  wall: PaletteSwatch[];
  accent: PaletteSwatch[];
}

/** Street-to-back hierarchy: public -> semi-private -> private/service. */
export interface ZoneHierarchy {
  public: string[];
  semiPrivate: string[];
  private: string[];
}

export interface ScaleGuidance {
  /** Floors used by the scoped interior, inclusive. */
  floorRange: [number, number];
  /** Rooms used by the scoped interior, inclusive. */
  roomCountRange: [number, number];
  /** Plain-language guidance for the scoped area, not the parent building. */
  notes: string;
}

export interface ArchetypePrior {
  id: ArchetypeFamily;
  label: string;
  group: ArchetypeGroup;
  /** Short phrase usable as a chip subtitle and at the top of a prompt prior. */
  visualIdentity: string;
  requiredZones: ZoneHierarchy;
  signatureSpaces: string[];
  requiredFixturesByRole: Partial<Record<RoomRole, string[]>>;
  forbiddenFixturesByRole: Partial<Record<RoomRole, string[]>>;
  circulationNotes: string[];
  materialPalette: MaterialPalette;
  scaleGuidance: ScaleGuidance;
  /** Style tags for one-click visual preset chips. */
  presetChips: string[];
}

/**
 * Shared palette safety rule. Kept next to the table so prompt builders can
 * quote it verbatim instead of re-deriving the reasoning.
 */
export const PALETTE_SAFETY_RULE =
  "Never encode a functional distinction in hue alone: every material and sign choice pairs its muted hex with a shape/pattern cue (plank line, tile grid, hatch, icon, trim line), and floor, wall and accent stay in separate value bands so the plan reads in grayscale and for red-green/blue-yellow colorblind viewers.";

// ---------------------------------------------------------------------------
// Shared swatch library. Muted, warm-neutral base with one or two accents;
// every cue describes a pattern or icon, never "the red one".
// ---------------------------------------------------------------------------

const FLOOR = {
  oak: { name: "Pale oak", hex: "#C7B49A", cue: "thin plank joints parallel to the walking axis; satin-matte" },
  ash: { name: "Pale ash", hex: "#D6CCBD", cue: "wide boards with soft, low-contrast grain" },
  herringbone: { name: "Oak herringbone", hex: "#AD8D6C", cue: "45-degree herringbone hatch; direction is the cue" },
  walnut: { name: "Smoked walnut", hex: "#856851", cue: "narrow dark boards with a matte oil finish" },
  teak: { name: "Oiled teak", hex: "#A17C58", cue: "straight grain with narrow deck grooves" },
  concrete: { name: "Sealed concrete", hex: "#B5B0A7", cue: "sand-blasted speckle plus saw-cut control joints" },
  warehouseConcrete: { name: "Sealed warehouse concrete", hex: "#A9A8A2", cue: "broad saw-cut bays and a scuffed traffic lane" },
  terrazzo: { name: "Warm terrazzo", hex: "#CEC6B8", cue: "mixed aggregate flecks and 60 cm grid joints" },
  terracottaTile: { name: "Terracotta tile", hex: "#B48262", cue: "square grid joints, honed matte" },
  quarryTile: { name: "Quarry tile", hex: "#A9866B", cue: "8-inch square grid with matte grout" },
  stone: { name: "Honed limestone", hex: "#C6BFB1", cue: "large slab joints with linear veining" },
  polishedStone: { name: "Polished stone", hex: "#C9C4B8", cue: "mirror reflections plus large slab joints" },
  travertine: { name: "Honed travertine", hex: "#CFC5B2", cue: "linear bedding and filled pores" },
  slate: { name: "Blue-grey slate", hex: "#7C8283", cue: "random rectilinear flag joints" },
  granite: { name: "Dark granite", hex: "#8A8C8D", cue: "fine white fleck and a polished reflection" },
  carpet: { name: "Charcoal carpet tile", hex: "#85827C", cue: "ribbed tuft direction and a dark edge band" },
  vinyl: { name: "Grey vinyl", hex: "#9A9D99", cue: "weld-seam lines and a fine mineral print" },
  rubber: { name: "Rubber crumb", hex: "#7E7C78", cue: "coin-stud texture, speckled matte" },
  checker: { name: "Checker tile", hex: "#D3CCBE", cue: "alternating light/dark squares; the checker pattern carries the read" },
  cork: { name: "Cork", hex: "#B4936B", cue: "speckled grain and a matte brown-grey field" },
  darkTimber: { name: "Dark-stained timber", hex: "#6F5A49", cue: "narrow board rhythm with a visible satin sheen" },
} satisfies Record<string, PaletteSwatch>;

const WALL = {
  warmWhite: { name: "Warm white plaster", hex: "#E8E2D6", cue: "matte trowel texture; shadow-gap base reveals" },
  chalk: { name: "Chalk white", hex: "#EAE5DA", cue: "large calm field; artwork casts the shadow" },
  linen: { name: "Linen wallcovering", hex: "#D8CDBD", cue: "fine woven horizontal weave" },
  clay: { name: "Clay limewash", hex: "#C9A68D", cue: "cloudy limewash mottling, low sheen" },
  sage: { name: "Sage paint", hex: "#A9B0A0", cue: "vertical batten rhythm at the panel joints" },
  blueGrey: { name: "Blue-grey paint", hex: "#8E999B", cue: "low sheen; a white trim line separates it from the floor value" },
  stone: { name: "Honed stone", hex: "#BAB3A6", cue: "horizontal coursing lines, matte" },
  charcoal: { name: "Charcoal panel", hex: "#505353", cue: "dark end-wall panel set behind a shadow gap" },
  graphite: { name: "Graphite gallery grey", hex: "#575B5C", cue: "matte neutral with a brass trim line at picture datum" },
  terracotta: { name: "Terracotta tile", hex: "#B17F64", cue: "small square tile grid, satin" },
  oakSlat: { name: "Oak slat", hex: "#B99B78", cue: "vertical slats cast rhythmic shadow lines" },
  brick: { name: "Painted brick", hex: "#9D7160", cue: "running-bond courses with pale mortar" },
  forest: { name: "Deep muted green", hex: "#5C6B5D", cue: "matte paint on one plane, paired with a pale floor" },
  tile: { name: "Pale glazed tile", hex: "#E1D7C5", cue: "rectangular tile grid with specular highlights" },
  poplar: { name: "Poplar cladding", hex: "#CFC2AC", cue: "horizontal boards with soft grain" },
} satisfies Record<string, PaletteSwatch>;

const ACCENT = {
  ochre: { name: "Safety ochre", hex: "#C79A3B", cue: "solid triangle icon on signs and wayfinding" },
  teal: { name: "Muted teal", hex: "#4F7B7C", cue: "circle icon; door frames and sign caps" },
  clay: { name: "Clay red", hex: "#B36C50", cue: "square icon; leather and ceramic accents" },
  brass: { name: "Aged brass", hex: "#B08D57", cue: "fine metal line; hardware only" },
  oxideBlue: { name: "Oxide blue", hex: "#5A7088", cue: "diagonal hatch on secondary signage" },
  mustard: { name: "Soft mustard", hex: "#C6A030", cue: "chevron marker on wayfinding" },
  leaf: { name: "Muted leaf green", hex: "#5F7A5E", cue: "diamond icon; plants and upholstery" },
  coral: { name: "Faded coral", hex: "#C98170", cue: "rounded-square icon on seating tags" },
  ink: { name: "Ink charcoal", hex: "#3C4041", cue: "solid dot marker" },
  burgundy: { name: "Muted burgundy", hex: "#7C4C53", cue: "double-line cue on upholstery and menus" },
  steel: { name: "Steel blue", hex: "#6B7F8C", cue: "plus/cross icon on service points" },
  copper: { name: "Brushed copper", hex: "#B0734C", cue: "open-ring marker; pendants and hardware" },
  olive: { name: "Olive", hex: "#7D7A4A", cue: "triangle icon; planting and fabric" },
  navy: { name: "Slate navy", hex: "#3F4C60", cue: "solid square icon on signage" },
  rust: { name: "Rust", hex: "#A85F3A", cue: "diagonal stripe cue; used only as an accent" },
  slateBlue: { name: "Slate blue", hex: "#647383", cue: "horizontal bar cue on trim" },
} satisfies Record<string, PaletteSwatch>;

function palette(
  floor: PaletteSwatch[],
  wall: PaletteSwatch[],
  accent: PaletteSwatch[],
): MaterialPalette {
  return { floor, wall, accent };
}

// ---------------------------------------------------------------------------
// Priors. Order mirrors ARCHETYPE_FAMILIES.
// ---------------------------------------------------------------------------

export const archetypePriors: Record<ArchetypeFamily, ArchetypePrior> = {
  office_floor: {
    id: "office_floor",
    label: "Modern office floor",
    group: "commercial",
    visualIdentity: "Daylit, disciplined workfloor with pale timber, soft grey textiles and crisp task lighting.",
    requiredZones: {
      public: ["Reception and arrival vestibule", "Meeting rooms on the visitor side", "Break kitchen and lunch tables"],
      semiPrivate: ["Open workgroups off the primary aisle", "Focus and phone booths", "Quiet project tables"],
      private: ["Print and server room", "Records store", "Staff WC and service core"],
    },
    signatureSpaces: [
      "Arrival threshold with reception screened from the workfloor by a glazed partition or bench",
      "Workgroups clustered off one primary aisle with clear secondary paths",
      "Enclosed meeting rooms grouped along the perimeter and visually buffered from desks",
      "Wet and service core (pantry, print, server, WC) stacked beside the stair or riser",
      "Focus and phone booths sonically buffered from circulation",
      "A clear egress spine with no desk blocking the stair or corridor door",
    ],
    requiredFixturesByRole: {
      entry: ["desk", "bench", "coat rack"],
      study: ["desk", "chair", "shelf"],
      other: ["table", "chair", "whiteboard"],
      living: ["sofa", "chair", "table"],
      kitchen: ["counter", "sink", "fridge", "table"],
      bath: ["toilet", "sink"],
      storage: ["shelf"],
      hall: ["bench", "coat rack"],
    },
    forbiddenFixturesByRole: {
      sleep: ["desk", "stove", "sofa"],
      kitchen: ["bed", "toilet"],
      bath: ["desk", "stove", "bed"],
      study: ["toilet", "bed", "stove"],
      storage: ["bed", "toilet"],
      other: ["bed", "toilet"],
      hall: ["bed", "toilet"],
      entry: ["stove", "bed"],
      living: ["toilet", "bed"],
    },
    circulationNotes: [
      "Enter from the street through a single reception threshold; no visitor route runs through the workgroups.",
      "One primary aisle links arrival, workgroups and core; secondary paths should not cross desk backs.",
      "Meeting rooms and booths are served off the primary aisle, not through open workgroups.",
      "Keep a clear egress spine from every desk to the stair or corridor door; benches and planters stay out of it.",
    ],
    materialPalette: palette(
      [FLOOR.carpet, FLOOR.oak, FLOOR.concrete],
      [WALL.warmWhite, WALL.oakSlat, WALL.blueGrey],
      [ACCENT.teal, ACCENT.ochre, ACCENT.ink],
    ),
    scaleGuidance: {
      floorRange: [1, 1],
      roomCountRange: [9, 14],
      notes:
        "One floor of roughly 500-900 m2: 24-32 desks in workgroups of 4-8, 2-3 enclosed meeting rooms and one wet/service core. Scope is this floor, not the whole building.",
    },
    presetChips: ["daylit workfloor", "warm minimal", "carpet tile + pale oak"],
  },

  cafe_bakery: {
    id: "cafe_bakery",
    label: "Cafe / bakery",
    group: "commercial",
    visualIdentity: "Warm neighbourhood bakery with honeyed timber, chalk-white walls and soft pendant pools.",
    requiredZones: {
      public: ["Service counter and pastry display", "Cafe seating and window bench", "Queue lane at the door"],
      semiPrivate: ["Pick-up and till zone behind the counter", "Rear seating nook"],
      private: ["Open prep/bake kitchen", "Dry store", "Staff WC and wash-up"],
    },
    signatureSpaces: [
      "Service counter anchors the entry and gives the queue a clear lane",
      "Pastry display and till in the first sightline from the door",
      "Seating split between a window bench, loose tables and a quieter rear nook",
      "Prep/bake kitchen visible behind the counter but reached by a staff door",
      "Back-of-house store and WC off a short staff passage",
      "Wet wall (sink, ovens, wash-up) grouped at the rear",
    ],
    requiredFixturesByRole: {
      entry: ["host stand", "bench"],
      other: ["counter", "display", "table", "chair"],
      dining: ["table", "chair"],
      living: ["bench", "chair", "table"],
      kitchen: ["counter", "oven", "sink", "fridge"],
      bath: ["toilet", "sink"],
      storage: ["shelf", "fridge"],
      hall: ["bench", "coat rack"],
    },
    forbiddenFixturesByRole: {
      kitchen: ["bed", "toilet", "sofa"],
      bath: ["table", "counter", "oven"],
      dining: ["bed", "toilet"],
      other: ["bed", "toilet", "stove"],
      living: ["bed", "toilet"],
      storage: ["bed", "toilet"],
      entry: ["bed", "oven"],
      sleep: ["oven", "counter"],
    },
    circulationNotes: [
      "Queue enters at the door, orders at the counter and exits past the display, never through the seating aisle.",
      "Seating is served from the counter edge; keep the main walking lane at least 90 cm.",
      "Staff reach the prep kitchen and store through a back passage, not the customer queue.",
      "The WC is reached from the seating area without crossing the prep kitchen.",
    ],
    materialPalette: palette(
      [FLOOR.herringbone, FLOOR.terracottaTile, FLOOR.terrazzo],
      [WALL.chalk, WALL.clay, WALL.oakSlat],
      [ACCENT.ochre, ACCENT.leaf, ACCENT.clay],
    ),
    scaleGuidance: {
      floorRange: [1, 1],
      roomCountRange: [5, 8],
      notes:
        "One shopfront of roughly 80-140 m2: 18-24 covers, one service counter, a compact bake/prep kitchen and a dry store.",
    },
    presetChips: ["warm bakery", "herringbone + chalk wall", "pendant pools"],
  },

  convenience_store: {
    id: "convenience_store",
    label: "Convenience store",
    group: "commercial",
    visualIdentity: "Bright, high-turnover corner shop with clean tile, strong shelf rhythm and clear wayfinding.",
    requiredZones: {
      public: ["Sales floor with chilled/frozen runs", "Window and grab-and-go frontage"],
      semiPrivate: ["Checkout and till lane", "Age-restricted cabinet behind the till"],
      private: ["Stockroom", "Cash office", "Staff WC"],
    },
    signatureSpaces: [
      "Glass frontage reveals the sales floor and till from the pavement",
      "Checkout placed beside the entrance with the age-restricted cabinet behind it",
      "Gondola shelving aligned to a clear walking loop with no dead end",
      "Chilled and frozen runs on the rear wall, away from direct sunlight",
      "Stockroom at the rear, fed by a delivery door, off a short staff passage",
      "Cash office and staff WC secured off that same passage",
    ],
    requiredFixturesByRole: {
      entry: ["shelf"],
      other: ["shelf", "counter", "display", "fridge"],
      study: ["desk", "chair"],
      storage: ["shelf", "fridge"],
      bath: ["toilet", "sink"],
      hall: ["shelf"],
    },
    forbiddenFixturesByRole: {
      bath: ["shelf", "counter", "stove"],
      other: ["bed", "toilet"],
      storage: ["bed", "toilet"],
      kitchen: ["bed"],
      study: ["bed", "toilet"],
      entry: ["bed", "stove"],
      dining: ["bed"],
      living: ["bed"],
    },
    circulationNotes: [
      "The door opens toward the till so the cash lane is the first sightline.",
      "One walking loop runs from entry around the gondolas to the checkout with no aisle dead-ends behind the till.",
      "Deliveries enter the stockroom at the rear, never through the sales floor during opening hours.",
      "Staff pass from the till to the stockroom and cash office without entering the customer loop.",
    ],
    materialPalette: palette(
      [FLOOR.vinyl, FLOOR.terrazzo],
      [WALL.warmWhite, WALL.chalk, WALL.blueGrey],
      [ACCENT.ochre, ACCENT.teal, ACCENT.ink],
    ),
    scaleGuidance: {
      floorRange: [1, 1],
      roomCountRange: [5, 7],
      notes:
        "One shop unit of roughly 80-160 m2: 8-12 shelf runs, a single till, a stockroom and a cash office.",
    },
    presetChips: ["bright corner shop", "vinyl + shelf rhythm", "clear wayfinding"],
  },

  restaurant_kitchen: {
    id: "restaurant_kitchen",
    label: "Restaurant + kitchen",
    group: "commercial",
    visualIdentity: "Moody bistro warmth with dark timber, oxblood upholstery and candle-level pools at the booths.",
    requiredZones: {
      public: ["Dining room and booth row", "Bar and host stand", "Guest restrooms"],
      semiPrivate: ["Private dining room upstairs", "Kitchen pass"],
      private: ["Production kitchen and line", "Cold larder, dish pit and dry store", "Staff change and service entrance"],
    },
    signatureSpaces: [
      "Dining room anchored by booths along the window and a host stand at the door",
      "Bar placed to serve both the dining room and the waiting/queue area",
      "Kitchen directly behind the dining room, connected by a pass",
      "Cold larder, dish pit and dry store stacked behind the cooking line",
      "Staff route and deliveries bypass the guest floor",
      "Private dining room upstairs with its own WC and separated stair",
    ],
    requiredFixturesByRole: {
      entry: ["host stand", "bench"],
      dining: ["table", "chair", "booth"],
      living: ["table", "chair", "booth"],
      other: ["counter", "stool", "booth"],
      kitchen: ["counter", "stove", "sink", "fridge", "pass"],
      bath: ["toilet", "sink"],
      storage: ["shelf", "fridge"],
      hall: ["bench"],
    },
    forbiddenFixturesByRole: {
      kitchen: ["bed", "toilet", "booth"],
      bath: ["table", "counter", "stove"],
      dining: ["bed", "toilet", "stove"],
      other: ["bed", "stove"],
      storage: ["bed", "table"],
      living: ["bed", "toilet"],
      sleep: ["stove", "counter"],
      entry: ["bed", "stove"],
    },
    circulationNotes: [
      "Guests enter at the host stand; the bar and dining room read from the door.",
      "The kitchen connects to the dining room through a single pass; no guest route crosses the cooking line.",
      "The private dining room has its own stair or door without passing the public dining room.",
      "Staff and deliveries use a service door directly into the kitchen; dish pit and stores sit behind the line.",
    ],
    materialPalette: palette(
      [FLOOR.walnut, FLOOR.checker, FLOOR.quarryTile],
      [WALL.charcoal, WALL.terracotta, WALL.warmWhite],
      [ACCENT.burgundy, ACCENT.brass, ACCENT.coral],
    ),
    scaleGuidance: {
      floorRange: [1, 2],
      roomCountRange: [9, 14],
      notes:
        "Street-level dining for about 70 covers plus a production kitchen; optional first-floor private room with its own WC.",
    },
    presetChips: ["moody bistro", "walnut + oxblood", "candle pools"],
  },

  salon_atelier: {
    id: "salon_atelier",
    label: "Hair salon / atelier",
    group: "commercial",
    visualIdentity: "Light, wet-zone-clear boutique salon with oak, clay plaster and mirrored stations facing the street.",
    requiredZones: {
      public: ["Reception and waiting bench", "Styling stations facing the window"],
      semiPrivate: ["Colour-mixing bar", "Fitting and consultation nook"],
      private: ["Wash row (wet zone)", "Stock and laundry", "Staff WC"],
    },
    signatureSpaces: [
      "Reception and waiting bench set between the door and the styling floor",
      "Styling stations face the window so the street is the backdrop",
      "Mirrors at each station with clear operator aisles",
      "Colour-mixing bar and wash row grouped at the rear as the wet zone",
      "Fitting/consultation nook screened by a curtain or low partition",
      "Stock and laundry reached behind the wash row, clear of the styling floor",
    ],
    requiredFixturesByRole: {
      entry: ["desk", "bench", "coat rack"],
      other: ["chair", "mirror", "counter", "shelf"],
      living: ["bench", "sofa", "chair"],
      bath: ["sink", "chair", "toilet"],
      storage: ["shelf"],
      study: ["desk", "chair"],
    },
    forbiddenFixturesByRole: {
      other: ["bed", "stove"],
      bath: ["bed", "stove", "table"],
      kitchen: ["bed", "mirror"],
      storage: ["bed", "mirror"],
      living: ["bed", "stove"],
      dining: ["bed", "stove"],
      sleep: ["stove", "counter"],
      entry: ["bed", "stove"],
    },
    circulationNotes: [
      "Clients pass reception onto the styling floor along one clear operator aisle.",
      "Wash row and colour bar sit behind the stations, reached by staff without crossing the client aisle.",
      "Stock/laundry is served from the back service door, not the shopfront.",
      "The fitting nook is screened from the entry but visible to staff at reception.",
    ],
    materialPalette: palette(
      [FLOOR.ash, FLOOR.terrazzo],
      [WALL.clay, WALL.chalk, WALL.oakSlat],
      [ACCENT.teal, ACCENT.copper, ACCENT.clay],
    ),
    scaleGuidance: {
      floorRange: [1, 1],
      roomCountRange: [5, 7],
      notes:
        "One narrow shopfront of roughly 60-90 m2: four styling stations, two wash positions, a consult nook and one combined stock/laundry room.",
    },
    presetChips: ["light salon", "oak + clay plaster", "mirrored stations"],
  },

  school_wing: {
    id: "school_wing",
    label: "School classroom wing",
    group: "public",
    visualIdentity: "Calm, durable teaching wing in pale oak, slate-grey lockers and generous daylight.",
    requiredZones: {
      public: ["Secure vestibule and reception"],
      semiPrivate: ["Classroom corridor", "General classrooms", "Science lab and art room", "Student restrooms"],
      private: ["Staff room and kitchenette", "Cleaner's store", "Plant room", "Records/server"],
    },
    signatureSpaces: [
      "Single protected corridor spine with classrooms opening off one side",
      "Secure vestibule and reception controlling the wing entrance",
      "Science lab and art room grouped alongside the wet core",
      "Staff room with kitchenette adjacent to the classroom entrance",
      "Student restrooms off the corridor, visible from the teaching side",
      "Cleaner's store and plant room at the corridor end, never inside a classroom",
    ],
    requiredFixturesByRole: {
      entry: ["desk", "chair", "bench"],
      study: ["desk", "chair", "board", "shelf"],
      other: ["desk", "chair", "board", "bench", "sink", "table"],
      hall: ["bench", "coat rack", "shelf"],
      living: ["sofa", "chair", "table"],
      kitchen: ["counter", "sink", "fridge"],
      bath: ["toilet", "sink"],
      storage: ["shelf"],
    },
    forbiddenFixturesByRole: {
      bath: ["desk", "board", "table"],
      kitchen: ["bed", "toilet"],
      sleep: ["desk", "board"],
      study: ["toilet", "bed", "stove"],
      other: ["bed", "toilet", "stove"],
      storage: ["bed", "toilet"],
      dining: ["bed", "toilet"],
      entry: ["bed", "stove"],
      living: ["bed", "toilet"],
      hall: ["bed", "toilet"],
    },
    circulationNotes: [
      "Every classroom opens onto one corridor that connects back to reception; no classroom is a pass-through.",
      "Wet rooms (science, art, restrooms, cleaner) group along one side of the corridor.",
      "The staff room is reached separately from the pupil corridor.",
      "Keep egress clear along the full corridor; lockers and display benches stay in recesses.",
    ],
    materialPalette: palette(
      [FLOOR.vinyl, FLOOR.oak, FLOOR.rubber],
      [WALL.warmWhite, WALL.sage, WALL.linen],
      [ACCENT.ochre, ACCENT.steel, ACCENT.leaf],
    ),
    scaleGuidance: {
      floorRange: [1, 2],
      roomCountRange: [10, 16],
      notes:
        "One wing of 4-6 teaching spaces plus shared science/art, staff and service rooms, typically over one or two floors.",
    },
    presetChips: ["calm teaching wing", "pale oak + slate lockers", "big daylight"],
  },

  medical_clinic: {
    id: "medical_clinic",
    label: "Medical clinic + waiting room",
    group: "public",
    visualIdentity: "Quiet clinical calm in warm white, pale oak and muted teal wayfinding, with no cold blue glare.",
    requiredZones: {
      public: ["Entrance and reception", "Waiting room with measured seating", "Patient restrooms"],
      semiPrivate: ["Triage and exam corridor", "Exam rooms", "Treatment room"],
      private: ["Staff corridor", "Staff room", "Dispensary and clinical-waste store", "Staff WC"],
    },
    signatureSpaces: [
      "Public side: entrance, reception and waiting room in one clear sightline",
      "Staff side: corridor serving triage, exam and treatment rooms",
      "Exam rooms identical and paired back-to-back on wet walls",
      "Waiting seats screened from the exam-room doors",
      "Dispensary and clinical-waste store beside the staff corridor",
      "Patient and staff WCs separated and placed near their respective routes",
    ],
    requiredFixturesByRole: {
      entry: ["reception desk", "chair", "bench"],
      other: ["chair", "table", "bench", "sink"],
      living: ["sofa", "chair", "table"],
      study: ["desk", "chair", "shelf"],
      bath: ["toilet", "sink"],
      storage: ["shelf"],
      kitchen: ["counter", "sink"],
      hall: ["bench", "chair"],
    },
    forbiddenFixturesByRole: {
      bath: ["desk", "table", "bed"],
      kitchen: ["toilet", "bed"],
      sleep: ["desk", "toilet"],
      other: ["bed", "toilet", "stove"],
      study: ["bed", "toilet"],
      storage: ["bed", "toilet"],
      living: ["bed", "toilet"],
      entry: ["bed", "stove"],
      dining: ["bed", "toilet"],
    },
    circulationNotes: [
      "Patients enter at reception and stay in the waiting front; exam rooms are called one at a time from the staff corridor.",
      "Staff reach exam, treatment and store rooms without crossing the waiting room.",
      "Exam-room doors do not face the waiting seats.",
      "Patient restrooms sit off the public side; staff WC and service rooms sit off the staff corridor.",
    ],
    materialPalette: palette(
      [FLOOR.vinyl, FLOOR.stone],
      [WALL.warmWhite, WALL.blueGrey, WALL.chalk],
      [ACCENT.teal, ACCENT.steel, ACCENT.ochre],
    ),
    scaleGuidance: {
      floorRange: [1, 1],
      roomCountRange: [9, 14],
      notes:
        "One clinic floor of roughly 250-400 m2: four exam rooms, a treatment room, triage, waiting for 12-16 and support stores.",
    },
    presetChips: ["quiet clinical calm", "warm white + pale oak", "muted teal wayfinding"],
  },

  public_library: {
    id: "public_library",
    label: "Public library",
    group: "public",
    visualIdentity: "Civic warmth with oak shelving, chalk walls, muted green reading lamps and wide sightlines.",
    requiredZones: {
      public: [
        "Entrance foyer and returns desk",
        "Reading room",
        "Children's room",
        "Book stacks",
        "Computer/study zone",
        "Restrooms",
      ],
      semiPrivate: ["Quiet study perimeter", "Local-history reading table"],
      private: ["Staff workroom and sorting", "Archive store", "Plant/storage"],
    },
    signatureSpaces: [
      "Entrance foyer with returns desk and security gate controlling entry",
      "Reading rooms and stacks set off the foyer on a loop",
      "Children's room separated for noise but watched from the staff zone",
      "Computer/study tables placed clear of the main walking route",
      "Archive behind a controlled door off the staff workroom",
      "Plant and storage tucked against the service core",
    ],
    requiredFixturesByRole: {
      entry: ["desk", "chair", "bench"],
      study: ["desk", "chair", "shelf"],
      living: ["chair", "table", "sofa", "shelf"],
      other: ["shelf", "table", "chair", "desk"],
      bath: ["toilet", "sink"],
      storage: ["shelf"],
      kitchen: ["counter", "sink", "fridge"],
      hall: ["bench"],
    },
    forbiddenFixturesByRole: {
      bath: ["shelf", "desk", "table"],
      kitchen: ["bed", "toilet"],
      sleep: ["shelf", "desk"],
      study: ["bed", "toilet", "stove"],
      other: ["bed", "toilet"],
      storage: ["bed", "toilet"],
      living: ["bed", "toilet"],
      dining: ["bed", "toilet"],
      entry: ["bed", "stove"],
    },
    circulationNotes: [
      "The entry foyer with returns desk and security gate controls the one public threshold.",
      "Reading rooms and stacks open off the foyer on a loop; no reading table blocks the main route.",
      "The children's room is separated for noise but visible from the staff zone.",
      "Archive and staff workroom sit behind one controlled door; the plant room is off the service core.",
    ],
    materialPalette: palette(
      [FLOOR.oak, FLOOR.carpet, FLOOR.stone],
      [WALL.chalk, WALL.oakSlat, WALL.warmWhite],
      [ACCENT.leaf, ACCENT.brass, ACCENT.ochre],
    ),
    scaleGuidance: {
      floorRange: [1, 1],
      roomCountRange: [9, 14],
      notes:
        "One library floor of roughly 400-700 m2: entrance foyer, two stack areas, reading and children's rooms, study zone, archive and staff workroom.",
    },
    presetChips: ["civic warmth", "oak shelving + chalk", "green reading lamps"],
  },

  transit_station: {
    id: "transit_station",
    label: "Train / metro concourse",
    group: "public",
    visualIdentity: "Confident public infrastructure in terrazzo, blackened steel and warm timber benches with clear ochre wayfinding.",
    requiredZones: {
      public: ["Ticket hall and fare-gate line", "Waiting area", "Kiosk cafe", "Restrooms"],
      semiPrivate: ["Customer service desk", "Concourse circulation and platform access"],
      private: ["Staff mess", "Signal room", "Maintenance store", "Service stair"],
    },
    signatureSpaces: [
      "Street entrance opens into a ticket hall with an unobstructed gate line",
      "Ticket machines and customer service desk visible before the gates",
      "Fare gates positioned on one line controlling all platform routes",
      "Waiting area placed out of the walking flow",
      "Kiosk cafe on the entrance side of the gates",
      "Staff mess and signal room locked off the concourse, maintenance store beyond",
    ],
    requiredFixturesByRole: {
      entry: ["ticket machine", "counter", "bench"],
      other: ["bench", "chair", "counter", "shelf", "desk"],
      hall: ["bench", "ticket machine", "counter"],
      living: ["sofa", "chair", "table"],
      kitchen: ["counter", "sink"],
      study: ["desk", "chair", "shelf"],
      bath: ["toilet", "sink"],
      storage: ["shelf"],
    },
    forbiddenFixturesByRole: {
      bath: ["bench", "ticket machine", "counter"],
      kitchen: ["bed", "toilet"],
      sleep: ["bench", "ticket machine"],
      other: ["bed", "toilet"],
      study: ["bed", "toilet"],
      storage: ["bed", "toilet"],
      living: ["bed", "toilet"],
      entry: ["bed", "stove"],
      dining: ["bed", "toilet"],
    },
    circulationNotes: [
      "The street door opens into the ticket hall; the gate line is visible from the door.",
      "Every platform route passes through the gates; no side path bypasses them.",
      "Ticket machines and the service desk sit before the gates; waiting and kiosk sit off the main flow.",
      "Staff and maintenance rooms are locked off the concourse; the service stair is behind the gates.",
    ],
    materialPalette: palette(
      [FLOOR.terrazzo, FLOOR.slate, FLOOR.concrete],
      [WALL.tile, WALL.blueGrey, WALL.stone],
      [ACCENT.ochre, ACCENT.teal, ACCENT.ink],
    ),
    scaleGuidance: {
      floorRange: [1, 1],
      roomCountRange: [6, 10],
      notes:
        "One concourse level of roughly 500-900 m2: ticket hall and gate line, waiting, one kiosk, restrooms, staff/signal rooms and a maintenance store.",
    },
    presetChips: ["civic infrastructure", "terrazzo + blackened steel", "clear ochre wayfinding"],
  },

  agency_hq_lobby: {
    id: "agency_hq_lobby",
    label: "Agency HQ lobby",
    group: "public",
    visualIdentity: "Civic double-height gravitas in limestone, bronze lines and restrained charcoal, softened by timber seating.",
    requiredZones: {
      public: ["Reception and security desk", "Visitor waiting lounge", "Public information counter", "Restrooms"],
      semiPrivate: ["Badge and visitor-management office", "Staff cafe", "Controlled lift lobby"],
      private: ["Mail and courier room", "First-aid and mother's room", "Service entrance and back-of-house", "Security control"],
    },
    signatureSpaces: [
      "Double-height entrance hall gives one reception/security desk prominence",
      "Visitor waiting lounge screened from the lift lobby and turnstile line",
      "Badge/visitor office beside the entrance to control access",
      "Public information counter visible from the door without crossing security",
      "Mail/courier room and deliveries on a separate service entrance",
      "Lifts controlled by turnstiles or badges, hidden from the street viewline",
    ],
    requiredFixturesByRole: {
      entry: ["reception desk", "bench", "sofa", "coat rack"],
      living: ["sofa", "chair", "table"],
      other: ["desk", "chair", "shelf", "counter", "table"],
      kitchen: ["counter", "sink", "fridge", "table"],
      bath: ["toilet", "sink"],
      storage: ["shelf"],
      study: ["desk", "chair", "shelf"],
      hall: ["bench", "desk"],
    },
    forbiddenFixturesByRole: {
      bath: ["desk", "table", "sofa"],
      kitchen: ["bed", "toilet"],
      sleep: ["desk", "sofa"],
      other: ["bed", "toilet"],
      study: ["bed", "toilet"],
      storage: ["bed", "toilet"],
      living: ["bed", "toilet"],
      entry: ["bed", "stove"],
      dining: ["bed", "toilet"],
    },
    circulationNotes: [
      "One entrance threshold leads into the double-height hall; reception and security face the door.",
      "Visitors stay in the lounge until badged; only badged visitors pass the turnstile and lift lobby.",
      "The public information counter is reachable from the door without crossing security.",
      "Deliveries, mail and staff services use a separate service entrance, never the public hall.",
    ],
    materialPalette: palette(
      [FLOOR.polishedStone, FLOOR.stone, FLOOR.walnut],
      [WALL.stone, WALL.chalk, WALL.charcoal],
      [ACCENT.brass, ACCENT.navy, ACCENT.ochre],
    ),
    scaleGuidance: {
      floorRange: [1, 1],
      roomCountRange: [8, 12],
      notes:
        "One ground-floor lobby of roughly 400-650 m2 with a double-height hall; reception, lounge and desks share the hall, with support rooms off it.",
    },
    presetChips: ["civic gravitas", "limestone + bronze", "double-height hall"],
  },

  studio_apartment: {
    id: "studio_apartment",
    label: "Studio apartment",
    group: "residential",
    visualIdentity: "Compact, light-washed studio with pale ash, cream textiles and one clay accent wall.",
    requiredZones: {
      public: ["Entry and coat nook", "Living and sleeping zone"],
      semiPrivate: ["Galley kitchenette", "Two-seat dining table"],
      private: ["Bathroom", "Utility cupboard"],
    },
    signatureSpaces: [
      "Entry and coat nook open directly into the day zone, not the bathroom",
      "Bed position screened from the kitchen line without blocking the window",
      "Galley kitchenette along one wall leaves one clear walking lane",
      "Bathroom door offset from the front door for privacy",
      "Two-seat dining table works as an island between kitchen and sofa",
      "Utility cupboard hidden in the entry or kitchen run",
    ],
    requiredFixturesByRole: {
      entry: ["coat rack", "bench", "shelf"],
      living: ["bed", "sofa", "table", "chair"],
      kitchen: ["counter", "sink", "fridge", "stove"],
      bath: ["toilet", "sink", "shower"],
      storage: ["shelf"],
      hall: ["coat rack"],
      sleep: ["bed", "nightstand"],
      other: ["table", "chair"],
    },
    forbiddenFixturesByRole: {
      kitchen: ["bed", "sofa"],
      bath: ["bed", "sofa", "counter", "stove"],
      living: ["toilet"],
      entry: ["toilet", "bed"],
      storage: ["bed", "toilet"],
      dining: ["bed", "toilet"],
      hall: ["toilet"],
      sleep: ["stove", "counter", "toilet"],
    },
    circulationNotes: [
      "The entry opens into the day zone; the bathroom door is offset so it is not seen from the front door.",
      "One clear lane runs from entry through kitchen and day zone to the window.",
      "Bed placement is screened from the kitchen line without blocking the window.",
      "Kitchen, dining and sofa share one zone; only the bath and utility are enclosed.",
    ],
    materialPalette: palette(
      [FLOOR.ash, FLOOR.terrazzo],
      [WALL.chalk, WALL.warmWhite, WALL.sage],
      [ACCENT.clay, ACCENT.mustard, ACCENT.leaf],
    ),
    scaleGuidance: {
      floorRange: [1, 1],
      roomCountRange: [4, 6],
      notes:
        "One studio of roughly 30-45 m2: entry, one open day/sleep room, a kitchenette, a bathroom and a utility cupboard.",
    },
    presetChips: ["compact light studio", "pale ash + cream", "one clay wall"],
  },

  family_house: {
    id: "family_house",
    label: "Family house (2F)",
    group: "residential",
    visualIdentity: "Lived-in family warmth with oak boards, sage walls, a brick hearth and soft lamps.",
    requiredZones: {
      public: ["Entry hall and coat storage", "Living room", "Dining room", "Guest WC"],
      semiPrivate: ["Kitchen and pantry", "Garden door", "Study", "Stair and landing"],
      private: ["Main bedroom with ensuite and wardrobe", "Children's bedrooms", "Shared bathroom", "Utility/laundry", "Linen cupboard"],
    },
    signatureSpaces: [
      "Entry hall with coat storage and a guest WC offset from the front door",
      "Living and dining rooms connected but divided by a cased opening",
      "Kitchen with pantry and a direct door to the garden",
      "Single stair landing giving every bedroom an independent door",
      "No bedroom-to-bedroom routes; every bedroom uses the landing",
      "Utility/laundry stacked over the kitchen wet wall",
    ],
    requiredFixturesByRole: {
      entry: ["coat rack", "bench", "console table"],
      living: ["sofa", "chair", "coffee table", "shelf"],
      dining: ["dining table", "chair", "sideboard"],
      kitchen: ["counter", "stove", "sink", "fridge"],
      bath: ["toilet", "sink", "bathtub", "shower"],
      sleep: ["bed", "nightstand", "wardrobe"],
      study: ["desk", "chair", "shelf"],
      storage: ["shelf"],
      hall: ["bench", "coat rack"],
      other: ["shelf", "table"],
    },
    forbiddenFixturesByRole: {
      kitchen: ["bed", "sofa"],
      bath: ["bed", "desk", "dining table", "stove"],
      sleep: ["stove", "counter", "toilet"],
      dining: ["bed", "toilet"],
      living: ["toilet", "bed"],
      study: ["bed", "toilet"],
      storage: ["bed", "toilet"],
      entry: ["bed", "stove"],
      hall: ["bed", "toilet"],
      other: ["bed", "toilet"],
    },
    circulationNotes: [
      "The front door enters the hall; living and dining connect in sequence without passing a bedroom.",
      "One stair lands on the upper landing; every bedroom opens from that landing.",
      "Kitchen serves the dining room directly and has a garden door; utility stacks over the kitchen wet wall.",
      "No room is reachable only through a bedroom; guest WC sits near, but not facing, the front door.",
    ],
    materialPalette: palette(
      [FLOOR.oak, FLOOR.herringbone, FLOOR.quarryTile],
      [WALL.sage, WALL.linen, WALL.warmWhite],
      [ACCENT.rust, ACCENT.leaf, ACCENT.brass],
    ),
    scaleGuidance: {
      floorRange: [2, 2],
      roomCountRange: [8, 11],
      notes:
        "Two storeys of roughly 110-150 m2: ground-floor living/dining/kitchen plus guest WC and utility; upstairs three bedrooms, two bathrooms, a study and a landing.",
    },
    presetChips: ["lived-in family warmth", "oak + sage + brick", "soft lamps"],
  },

  public_restroom: {
    id: "public_restroom",
    label: "Multi-stall public bathroom",
    group: "residential",
    visualIdentity: "Clean, durable park pavilion in quarry tile, pale glazed wall tile and calm, visible wayfinding.",
    requiredZones: {
      public: ["Men's and women's stall/basin banks", "Accessible all-gender cubicles", "Baby-change alcove"],
      semiPrivate: ["Screening dog-leg vestibules", "Attendant's post and sightline"],
      private: ["Cleaner's store with mop sink", "Attendant's room", "Service access"],
    },
    signatureSpaces: [
      "Outer doors open into a short dog-leg vestibule so no stall is visible from the park",
      "Banks sit behind the vestibule and mirror each other around a shared service wall",
      "Accessible cubicles sit nearest the entrance with the largest turning circles",
      "Baby-change alcove near the basins but off the main lane",
      "Cleaner's store with mop sink opens on the service side",
      "No exterior line of sight across a door gap into an occupied stall",
    ],
    requiredFixturesByRole: {
      bath: ["toilet", "sink", "mirror", "bench"],
      entry: ["bench"],
      storage: ["sink", "shelf"],
      other: ["toilet", "sink"],
      hall: ["bench"],
    },
    forbiddenFixturesByRole: {
      bath: ["table", "sofa", "stove", "bed"],
      storage: ["table", "bed", "sofa"],
      entry: ["stove", "bed"],
      other: ["bed", "stove", "desk"],
      hall: ["toilet", "table", "sofa"],
    },
    circulationNotes: [
      "Outer doors open into a short dog-leg vestibule so no stall is visible from the park.",
      "Banks sit behind the vestibule and mirror each other around a shared service spine.",
      "Accessible cubicles sit nearest the entrance with the largest turning circles.",
      "Cleaner's store and attendant's room open off the service side, never through a stall bank.",
    ],
    materialPalette: palette(
      [FLOOR.quarryTile, FLOOR.slate],
      [WALL.tile, WALL.chalk, WALL.stone],
      [ACCENT.teal, ACCENT.ochre, ACCENT.ink],
    ),
    scaleGuidance: {
      floorRange: [1, 1],
      roomCountRange: [5, 8],
      notes:
        "One single-storey pavilion of roughly 60-110 m2: two banks, two accessible cubicles, baby change, cleaner's store and attendant's room.",
    },
    presetChips: ["durable park pavilion", "quarry tile + glazed wall", "quiet wayfinding"],
  },

  hotel_suite: {
    id: "hotel_suite",
    label: "Hotel suite",
    group: "residential",
    visualIdentity: "Layered boutique calm with walnut, cream stone, brass details and low warm lighting.",
    requiredZones: {
      public: ["Entry vestibule", "Living room and writing desk", "Guest powder room"],
      semiPrivate: ["Dining/writing nook", "Butler's pantry and minibar", "Luggage store"],
      private: ["Bedroom and dressing area", "Bathroom with tub, shower and twin basins", "Coat closet"],
    },
    signatureSpaces: [
      "Entry vestibule with coat closet screens the living room and bed from the corridor door",
      "Living room arranged as a seating group plus writing desk",
      "Bedroom separated from living by an internal door, bed turned away from the entry",
      "Dressing area and bathroom reached from the bedroom side",
      "Powder room reachable from the living room but not from the bedroom",
      "Butler's pantry and minibar near the entry, luggage store and service route at the side",
    ],
    requiredFixturesByRole: {
      entry: ["coat rack", "bench", "console table"],
      living: ["sofa", "chair", "coffee table", "desk"],
      sleep: ["bed", "nightstand", "wardrobe"],
      bath: ["toilet", "sink", "bathtub", "shower"],
      kitchen: ["counter", "fridge"],
      dining: ["table", "chair"],
      study: ["desk", "chair"],
      storage: ["shelf"],
      hall: ["bench"],
      other: ["chair", "table", "sofa"],
    },
    forbiddenFixturesByRole: {
      kitchen: ["bed", "sofa"],
      bath: ["bed", "desk", "sofa"],
      sleep: ["stove", "counter", "toilet"],
      dining: ["bed", "toilet"],
      living: ["toilet", "stove"],
      storage: ["bed", "toilet"],
      entry: ["bed", "stove"],
      study: ["bed", "toilet"],
      hall: ["bed", "toilet"],
      other: ["bed", "toilet"],
    },
    circulationNotes: [
      "The entry vestibule with coat closet screens the living room and bed from the corridor door.",
      "Living and bedroom are separated by an internal door; the bed is turned away from the entry sightline.",
      "The bathroom is reached from the bedroom side, not through the living room.",
      "Powder room, pantry and luggage store sit off the entry/living side; service access stays on the corridor side.",
    ],
    materialPalette: palette(
      [FLOOR.walnut, FLOOR.polishedStone, FLOOR.carpet],
      [WALL.clay, WALL.chalk, WALL.oakSlat],
      [ACCENT.brass, ACCENT.burgundy, ACCENT.copper],
    ),
    scaleGuidance: {
      floorRange: [1, 1],
      roomCountRange: [6, 8],
      notes:
        "One suite of roughly 90-140 m2: vestibule, living, bedroom/dressing, bathroom, powder room, pantry and luggage store.",
    },
    presetChips: ["layered boutique calm", "walnut + cream stone", "low warm brass"],
  },

  warehouse_backoffice: {
    id: "warehouse_backoffice",
    label: "Warehouse / back-office",
    group: "residential",
    visualIdentity: "Workmanlike warehouse clarity with sealed concrete, galvanised metal and safety-ochre markings.",
    requiredZones: {
      public: ["Loading bay and pallet staging", "Dispatch/packing counter"],
      semiPrivate: ["Racked storage floor", "Packing bench", "Front entry corridor"],
      private: ["Dock office", "Staff break room", "Locker and shower room", "Stock cage and tool/cleaning store"],
    },
    signatureSpaces: [
      "Loading bay at the front with pallet staging clear of the forklift aisle",
      "Racked storage floor behind the dock, stacking vertical rather than spreading",
      "Packing/dispatch bench between the racking and the loading bay",
      "Dock office and break room off a short entry corridor",
      "Locker and shower room beside the office; tool/cleaning store at the rear",
      "Stock cage on a controlled door off the storage floor",
    ],
    requiredFixturesByRole: {
      entry: ["bench", "shelf"],
      other: ["shelf", "table", "bench", "counter"],
      study: ["desk", "chair", "filing cabinet"],
      bath: ["toilet", "sink", "shower", "bench"],
      kitchen: ["counter", "sink", "fridge", "table"],
      living: ["table", "chair", "sofa"],
      storage: ["shelf", "rack"],
      hall: ["bench"],
    },
    forbiddenFixturesByRole: {
      kitchen: ["bed", "toilet"],
      bath: ["shelf", "desk", "table", "rack"],
      sleep: ["desk", "shelf", "rack"],
      living: ["bed", "toilet"],
      study: ["bed", "toilet"],
      storage: ["bed", "toilet"],
      other: ["bed", "toilet"],
      entry: ["bed", "stove"],
      hall: ["bed", "toilet"],
    },
    circulationNotes: [
      "Pallets and goods enter the loading bay at the front; the staging area stays off the forklift aisle.",
      "A clear aisle runs from the dock to the racked storage floor and packing bench.",
      "Office, break room and lockers open off a short entry corridor at the front of the unit.",
      "Tool/cleaning store and stock cage sit at the rear, behind controlled doors off the storage floor.",
    ],
    materialPalette: palette(
      [FLOOR.warehouseConcrete, FLOOR.rubber, FLOOR.vinyl],
      [WALL.chalk, WALL.brick, WALL.stone],
      [ACCENT.ochre, ACCENT.steel, ACCENT.rust],
    ),
    scaleGuidance: {
      floorRange: [1, 1],
      roomCountRange: [7, 10],
      notes:
        "One unit of roughly 400-800 m2: dock, racked storage floor, packing bench, stock cage, plus a small front office/break/locker wing.",
    },
    presetChips: ["workmanlike clarity", "sealed concrete + galvanised", "ochre safety markings"],
  },

  gym_studio: {
    id: "gym_studio",
    label: "Gym / fitness studio",
    group: "heldout",
    visualIdentity: "Hard-wearing industrial energy with rubber flooring, black accents and mirrored light, softened by a timber reception.",
    requiredZones: {
      public: ["Reception, turnstile and retail wall", "Main gym floor: free weights and cardio"],
      semiPrivate: ["Group-class studio", "Changing rooms and showers", "Physio treatment room"],
      private: ["Staff office", "Towel/equipment store", "Plant room"],
    },
    signatureSpaces: [
      "Reception and turnstile form the single entry point; the street does not see into changing rooms",
      "Main gym floor split into free-weight and cardio zones with a clear drop area",
      "Group-class studio with a mirror wall, placed off the entry route",
      "Changing rooms reached directly from reception without crossing the class studio",
      "Lockers, showers and bench inside the changing rooms, bench clear of the doors",
      "Staff office and physio room tucked behind reception",
    ],
    requiredFixturesByRole: {
      entry: ["reception desk", "bench", "chair"],
      other: ["rack", "bench", "mirror", "locker", "shelf", "chair", "table"],
      bath: ["toilet", "sink", "shower", "locker", "bench"],
      storage: ["shelf", "rack"],
      study: ["desk", "chair"],
      living: ["sofa", "chair", "table"],
      kitchen: ["counter", "sink"],
      dining: ["table", "chair"],
    },
    forbiddenFixturesByRole: {
      kitchen: ["bed", "locker"],
      bath: ["rack", "mirror", "stove", "sofa"],
      sleep: ["rack", "locker", "bench"],
      storage: ["bed", "toilet"],
      study: ["bed", "toilet"],
      other: ["bed", "toilet"],
      living: ["bed", "toilet"],
      entry: ["bed", "stove"],
      dining: ["bed", "toilet"],
    },
    circulationNotes: [
      "Reception/turnstile is the single entry point; the street should not see into the changing rooms.",
      "Changing rooms open directly off reception or a short corridor, never through the class studio.",
      "The free-weight zone has a clear drop area set back from the entry door.",
      "Class studio and physio room are served off the gym floor without crossing the cardio aisle.",
    ],
    materialPalette: palette(
      [FLOOR.rubber, FLOOR.concrete, FLOOR.ash],
      [WALL.charcoal, WALL.chalk, WALL.oakSlat],
      [ACCENT.ochre, ACCENT.teal, ACCENT.coral],
    ),
    scaleGuidance: {
      floorRange: [1, 1],
      roomCountRange: [8, 11],
      notes:
        "One level of roughly 350-650 m2: reception, main gym floor, class studio, two changing rooms, office, physio room, stores and plant.",
    },
    presetChips: ["industrial energy", "rubber + mirror wall", "timber reception"],
  },

  museum_gallery: {
    id: "museum_gallery",
    label: "Museum gallery",
    group: "heldout",
    visualIdentity: "Quiet gallery-white with pale stone, movable white partitions and daylight tuned to the art.",
    requiredZones: {
      public: ["Ticketing and information desk", "Exhibition galleries", "Cafe kiosk", "Visitor restrooms"],
      semiPrivate: ["Gallery loop and thresholds", "Kiosk seating"],
      private: ["Works store", "Registrar's office", "Conservation workshop", "Loading bay", "Security/control"],
    },
    signatureSpaces: [
      "Ticketing and information desk at the single arrival point, with the first gallery visible beyond it",
      "Galleries arranged in a loop so each room has at least two public ways in and out",
      "Movable partitions and plinths set off the primary walking route",
      "Works store behind a controlled door that never opens into a public gallery",
      "Loading bay and conservation/registrar service band behind the galleries, separate from visitors",
      "Gallery daylight tuned to the art, with blind or louvre cues rather than dark rooms",
    ],
    requiredFixturesByRole: {
      entry: ["desk", "bench", "chair", "coat rack"],
      other: ["plinth", "partition", "bench", "display case", "chair"],
      study: ["desk", "chair", "filing cabinet", "shelf"],
      storage: ["shelf", "rack"],
      bath: ["toilet", "sink"],
      kitchen: ["counter", "sink"],
      living: ["chair", "table", "sofa"],
      hall: ["bench"],
      dining: ["table", "chair"],
    },
    forbiddenFixturesByRole: {
      other: ["bed", "toilet", "stove"],
      kitchen: ["bed", "plinth"],
      bath: ["plinth", "display case", "table"],
      storage: ["bed", "toilet"],
      study: ["bed", "toilet"],
      sleep: ["plinth", "bench"],
      living: ["bed", "toilet"],
      entry: ["stove", "plinth"],
      dining: ["bed", "toilet"],
      hall: ["bed", "toilet"],
    },
    circulationNotes: [
      "Ticketing sits at the single arrival point, with the first gallery visible beyond it.",
      "Galleries form a loop: each room has at least two public ways in and out and none is a dead end.",
      "Plinths and partitions sit off the primary walking route, leaving a clear gallery lane.",
      "The works store, registrar, conservation and loading bay form a controlled service band sealed from public galleries.",
    ],
    materialPalette: palette(
      [FLOOR.travertine, FLOOR.polishedStone, FLOOR.darkTimber],
      [WALL.chalk, WALL.graphite, WALL.poplar],
      [ACCENT.navy, ACCENT.ochre, ACCENT.brass],
    ),
    scaleGuidance: {
      floorRange: [1, 1],
      roomCountRange: [8, 11],
      notes:
        "One gallery floor of roughly 600-1000 m2: ticketing, three flexible galleries, a cafe kiosk, restrooms and a secure service band (store, registrar, conservation, loading).",
    },
    presetChips: ["quiet gallery white", "travertine + movable partitions", "daylight on art"],
  },

  late_night_diner: {
    id: "late_night_diner",
    label: "Late-night diner",
    group: "heldout",
    visualIdentity: "Chrome-edged midnight warmth: checker tile, burgundy booths and warm strip lighting over the counter.",
    requiredZones: {
      public: ["Counter and stools", "Booth row along the windows", "Cashier/till and entry", "Restrooms"],
      semiPrivate: ["Kitchen pass and open line", "Dish pit", "Staff change area"],
      private: ["Walk-in cold store", "Dry store", "Manager's nook"],
    },
    signatureSpaces: [
      "Counter runs along the kitchen side so the pass is visible from every stool",
      "Booths line the street windows while the counter faces the door",
      "Cashier/till at the end of the counter nearest the entry",
      "Open kitchen with griddle and fryer at the pass, dish pit behind",
      "Restroom route from booths and counter avoids the kitchen",
      "Staff change and walk-in cold store behind the cooking line",
    ],
    requiredFixturesByRole: {
      entry: ["host stand", "bench"],
      living: ["booth", "table", "chair"],
      dining: ["table", "chair", "booth"],
      other: ["counter", "stool", "booth", "table", "chair"],
      kitchen: ["stove", "counter", "sink", "fridge", "pass"],
      bath: ["toilet", "sink"],
      storage: ["shelf", "fridge"],
      study: ["desk", "chair"],
    },
    forbiddenFixturesByRole: {
      kitchen: ["bed", "booth"],
      bath: ["table", "counter", "booth"],
      dining: ["bed", "toilet", "stove"],
      other: ["bed", "toilet"],
      storage: ["bed", "toilet"],
      study: ["bed", "toilet"],
      living: ["bed", "toilet"],
      entry: ["bed", "stove"],
      sleep: ["stool", "booth"],
    },
    circulationNotes: [
      "The street door faces the counter so the till and pass are in view; booths line the windows without blocking the aisle.",
      "Guests move from entry and cashier along the counter, with booths reached from the window side.",
      "Restrooms are reached from the dining side without entering the kitchen; the service side keeps a separate back door.",
      "The kitchen pass opens to the counter; dish pit and stores sit behind the cooking line.",
    ],
    materialPalette: palette(
      [FLOOR.checker, FLOOR.vinyl, FLOOR.terrazzo],
      [WALL.tile, WALL.charcoal, WALL.chalk],
      [ACCENT.burgundy, ACCENT.coral, ACCENT.brass],
    ),
    scaleGuidance: {
      floorRange: [1, 1],
      roomCountRange: [6, 9],
      notes:
        "One roadside unit of roughly 120-200 m2: L-shaped counter, 6-8 booths, open kitchen, dish pit, cold/dry stores, changing area and two restrooms.",
    },
    presetChips: ["midnight chrome warmth", "checker + burgundy booths", "warm counter strip lights"],
  },
};

/** Look up a prior by archetype family id. Unknown ids return undefined. */
export function priorForArchetype(id: string): ArchetypePrior | undefined {
  if (!Object.prototype.hasOwnProperty.call(archetypePriors, id)) return undefined;
  return archetypePriors[id as ArchetypeFamily];
}

/** Runtime type guard for archetype family ids. */
export function isArchetypeFamily(id: string): id is ArchetypeFamily {
  return Object.prototype.hasOwnProperty.call(archetypePriors, id);
}
