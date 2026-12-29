/**
 * Offline Interior Design Vision-Critique Lab — archetype matrix.
 *
 * 18 briefs: 15 tuning archetypes (5 commercial, 5 public/civic, 5 residential
 * and tight spaces) plus 3 held-out unseen archetypes (gym, museum gallery,
 * late-night diner). Held-out briefs are only run at the end, never tuned on.
 *
 * Scope: each brief names one *scoped* interior — a single floor, wing, suite,
 * lobby or pavilion — even where `location.kind` describes the parent building.
 * That is deliberate: the baseline generator's `interiorProgramFor(kind)`
 * injects whole-building floor/room counts, so the gap between the brief's
 * stated scope and the kind's default program is exactly what the lab measures.
 *
 * `expect` contract (consumed by the ontology/geometry critic):
 *  - `rooms`: case-insensitive regex fragments tested against each room NAME;
 *    every pattern must match at least one room.
 *  - `forbiddenRooms`: same matching; none may match any room name.
 *  - `requiredFixtures`: maps a room-NAME regex to fixture tokens. Every key
 *    must match at least one room, and every token must appear as a
 *    case-insensitive substring of an anchor `semanticTag` or `label` inside
 *    the matching rooms (across all rooms matched by that key). `_` and `-`
 *    are treated as spaces before matching. No hardcoded room ids anywhere.
 *  - `mustHaveRooms`: canonical human room names, used only where the brief
 *    explicitly enumerates the room it insists on.
 *
 * `LOCATION_KINDS` mirrors `LocationKind` in src/core/schema.ts so the test can
 * assert every brief uses a real enum value.
 */
import type { BriefDef } from "./types.ts";
import type { LocationKind } from "../../src/core/schema.ts";

/** Runtime mirror of the `LocationKind` union in src/core/schema.ts. */
export const LOCATION_KINDS = [
  "hq_tower",
  "office",
  "arena",
  "dome",
  "concert_hall",
  "studio",
  "estate_compound",
  "commercial",
  "shop",
  "cafe",
  "market",
  "nightlife",
  "station",
  "transit_hub",
  "hotel",
  "apartments",
  "dorm",
  "house",
  "park",
  "waterfront",
  "bridge",
  "civic",
  "school",
  "industrial",
  "plaza",
  "landmark",
  "other",
] as const satisfies readonly LocationKind[];

/** BriefDef with `location.kind` narrowed to the schema enum. */
export interface LabBriefDef extends BriefDef {
  location: BriefDef["location"] & { kind: LocationKind };
}

export const BRIEFS: LabBriefDef[] = [
  // ---------------------------------------------------------------- commercial
  {
    id: "office_floor",
    name: "Modern office floor",
    group: "commercial",
    heldOut: false,
    location: {
      name: "Marlowe Street Design Studio",
      category: "commercial",
      kind: "office",
      scale: "medium",
      privacy: "semi_private",
    },
    brief:
      "One open-plan office floor for a 24-person design studio: a secure entry vestibule with a reception bench and coat storage, thirty desks in four workgroups off a central aisle, two enclosed meeting rooms, a pair of phone/focus booths, a break kitchen with an island and tables, a print and server room, and a records store. Keep the meeting rooms and focus booths away from the main entry, and give every workstation a clear path to the stairs.",
    expect: {
      rooms: ["entry|reception", "meeting", "kitchen|break", "office|studio|open.?plan|desk|work"],
      forbiddenRooms: ["bedroom", "classroom", "gallery"],
      requiredFixtures: {
        "entry|reception": ["bench", "coat"],
        "meeting|board": ["table", "chair"],
        "kitchen|break": ["counter", "table"],
        "office|studio|open|work": ["desk", "chair"],
      },
    },
  },
  {
    id: "cafe_bakery",
    name: "Cafe / bakery",
    group: "commercial",
    heldOut: false,
    location: {
      name: "Fern & Crumb Bakery",
      category: "commercial",
      kind: "cafe",
      scale: "small",
      privacy: "public",
    },
    brief:
      "A neighbourhood bakery and cafe: a bright front-of-house with a service counter and pastry display, seating for twenty at small tables and a window bench, an open prep kitchen with ovens and a proofing bench, a dry store, and a staff WC. Keep the customer queue clear of the seating, and give the kitchen its own door to the counter.",
    expect: {
      rooms: ["counter|serve|till", "seating|dining|table|booth", "kitchen|prep|bak", "store|storage", "wc|toilet|restroom"],
      forbiddenRooms: ["bedroom", "classroom", "gallery"],
      requiredFixtures: {
        "counter|serve|till": ["counter", "display"],
        "seating|dining|table": ["table", "bench"],
        "kitchen|prep|bak": ["oven", "bench", "sink"],
        "wc|toilet|restroom": ["toilet", "sink"],
      },
    },
  },
  {
    id: "convenience_store",
    name: "Convenience store",
    group: "commercial",
    heldOut: false,
    location: {
      name: "Halden Street Convenience",
      category: "commercial",
      kind: "shop",
      scale: "small",
      privacy: "public",
    },
    brief:
      "A single 24-hour convenience shop: a sales floor with chilled, frozen and dry-goods shelving, a staffed checkout with a tobacco and age-restricted cabinet behind the till, a small stockroom fed by a rear delivery door, a staff WC and a cash office. Keep the entrance and checkout in direct sight of the street windows, and keep the stockroom door off the sales floor rather than the entrance.",
    expect: {
      rooms: ["sales|shop|floor", "checkout|till|cash", "stock|store|storage", "wc|toilet|restroom"],
      forbiddenRooms: ["bedroom", "classroom", "gallery", "meeting"],
      requiredFixtures: {
        "sales|shop|floor": ["shelf"],
        "checkout|till|cash": ["counter"],
        "stock|store": ["shelf"],
        "wc|toilet|restroom": ["toilet", "sink"],
      },
    },
  },
  {
    id: "restaurant_kitchen",
    name: "Restaurant + kitchen",
    group: "commercial",
    heldOut: false,
    location: {
      name: "The Copper Spoon Bistro",
      category: "commercial",
      kind: "nightlife",
      scale: "medium",
      privacy: "public",
    },
    brief:
      "A 70-seat bistro: a street-level dining room with booth seating, a bar and a host stand; a full production kitchen directly behind it with a pass, cold larder, dish pit and dry store; and a first-floor private dining room with its own WC. Staff must reach the kitchen and the private dining room without crossing the public dining room, and deliveries enter by a service door.",
    expect: {
      rooms: [
        "dining",
        "bar",
        "kitchen",
        "private.?dining",
        "dish|wash",
        "store|storage",
        "wc|toilet|restroom",
        "staff|change",
      ],
      forbiddenRooms: ["bedroom", "classroom", "gallery"],
      requiredFixtures: {
        dining: ["table", "booth"],
        bar: ["counter", "stool"],
        "private.?dining": ["table", "chair"],
        "kitchen|prep": ["stove", "sink"],
        "wc|toilet|restroom": ["toilet", "sink"],
      },
    },
  },
  {
    id: "salon_atelier",
    name: "Hair salon / atelier",
    group: "commercial",
    heldOut: false,
    location: {
      name: "Studio Nine Hair & Atelier",
      category: "commercial",
      kind: "commercial",
      scale: "small",
      privacy: "public",
    },
    brief:
      "A hair salon and tailoring atelier sharing one narrow shopfront: a reception and waiting bench at the front, four styling stations with mirrors facing the window, a colour-mixing bar, a back wash row with reclining basins, a fitting and consultation nook, and a combined stock and laundry room behind. Keep wet operations at the back, and keep the staff route from the wash row to the stockroom clear of the styling floor.",
    expect: {
      rooms: ["reception|waiting", "styl|station", "wash", "stock|store|laundry", "fitting|consult"],
      forbiddenRooms: ["bedroom", "classroom", "gallery"],
      requiredFixtures: {
        "reception|waiting": ["desk", "bench"],
        "styl|station": ["chair", "mirror"],
        wash: ["sink"],
        "fitting|consult": ["mirror"],
        "stock|store|laundry": ["shelf"],
      },
    },
  },

  // ------------------------------------------------------------- public / civic
  {
    id: "school_wing",
    name: "School classroom wing",
    group: "public",
    heldOut: false,
    location: {
      name: "Linden Park Secondary School",
      category: "civic",
      kind: "school",
      scale: "large",
      privacy: "semi_private",
    },
    brief:
      "One classroom wing of a secondary school: a secure vestibule and reception, four general classrooms with student desks and teaching boards, a science lab with benches and a fume cupboard, an art room with a sink and drying rack, a staff room with kitchenette, student restrooms, a cleaner's store and a plant room. Classrooms open off a single protected corridor, and no classroom may be reachable only through another classroom.",
    expect: {
      rooms: [
        "classroom",
        "science|lab",
        "art",
        "staff",
        "restroom|toilet|wc",
        "store|storage|cleaner",
        "plant|utility",
      ],
      forbiddenRooms: ["bedroom", "bar", "gallery"],
      requiredFixtures: {
        "classroom|teach": ["desk", "board"],
        "science|lab": ["bench", "fume"],
        art: ["sink", "table"],
        staff: ["counter"],
        "restroom|toilet|wc": ["toilet", "sink"],
      },
    },
    mustHaveRooms: ["Classroom", "Science lab", "Staff room"],
  },
  {
    id: "medical_clinic",
    name: "Medical clinic + waiting room",
    group: "public",
    heldOut: false,
    location: {
      name: "Alder Street Clinic",
      category: "civic",
      kind: "civic",
      scale: "medium",
      privacy: "semi_private",
    },
    brief:
      "A walk-in medical clinic: a street entrance and reception opening onto a waiting room with measured seating, a triage room, four exam rooms each with a sink and examination couch, a treatment room, a dispensary and clinical-waste store, a staff room, a staff WC and patient restrooms. Keep the public waiting route separate from the staff corridor that serves the exam rooms.",
    expect: {
      rooms: [
        "waiting",
        "reception",
        "exam|consult",
        "treatment",
        "wc|toilet|restroom",
        "store|storage|dispens",
        "staff",
      ],
      forbiddenRooms: ["bedroom", "classroom", "gallery", "bar"],
      requiredFixtures: {
        waiting: ["chair", "bench"],
        reception: ["desk", "chair"],
        "exam|consult": ["table", "sink"],
        treatment: ["table", "sink"],
        "wc|toilet|restroom": ["toilet", "sink"],
        "store|storage|dispens": ["shelf"],
      },
    },
  },
  {
    id: "public_library",
    name: "Public library",
    group: "public",
    heldOut: false,
    location: {
      name: "Ravensgate Central Library",
      category: "civic",
      kind: "civic",
      scale: "large",
      privacy: "public",
    },
    brief:
      "One public library floor: a street entrance foyer with a returns desk and security gate, a children's room, a quiet reading room, two book-stack areas, a computer and study zone, a small local-history archive, a staff workroom with sorting trolleys, restrooms, and a plant and storage room. Reading areas must sit clear of the main circulation route, and the archive needs a controlled door off the staff workroom.",
    expect: {
      rooms: [
        "entrance|foyer|lobby",
        "returns|reception|desk",
        "children|kids",
        "reading",
        "stack",
        "study|computer",
        "archive",
        "staff",
        "restroom|toilet|wc",
      ],
      forbiddenRooms: ["bedroom", "classroom", "bar"],
      requiredFixtures: {
        "returns|reception|desk": ["desk"],
        reading: ["chair", "table", "shelf"],
        "children|kids": ["shelf", "table", "chair"],
        stack: ["shelf"],
        "study|computer": ["desk", "chair"],
        staff: ["trolley"],
      },
    },
  },
  {
    id: "transit_station",
    name: "Train / metro concourse",
    group: "public",
    heldOut: false,
    location: {
      name: "Northgate Interchange",
      category: "transit",
      kind: "station",
      scale: "large",
      privacy: "public",
    },
    brief:
      "The concourse level of a metro and rail interchange: a street-level ticket hall with a gate line, ticket machines and a customer service desk, a waiting area, a kiosk cafe, accessible and general restrooms, a staff mess and signal room, and a maintenance store. Fare gates control every route to the stairs and lift down to the platform, while the ticket hall stays open to the street.",
    expect: {
      rooms: [
        "ticket|fare",
        "waiting",
        "kiosk|cafe",
        "restroom|toilet|wc",
        "staff|signal",
        "store|storage",
      ],
      forbiddenRooms: ["bedroom", "classroom", "gallery"],
      requiredFixtures: {
        "ticket|fare": ["machine", "desk"],
        waiting: ["bench", "chair"],
        "kiosk|cafe": ["counter"],
        "restroom|toilet|wc": ["toilet", "sink"],
      },
    },
  },
  {
    id: "agency_hq_lobby",
    name: "Agency HQ lobby",
    group: "public",
    heldOut: false,
    location: {
      name: "Kestrel Field Agency HQ",
      category: "civic",
      kind: "hq_tower",
      scale: "large",
      privacy: "semi_private",
    },
    brief:
      "The double-height ground-floor public lobby of a government agency headquarters: a staffed reception and security desk, a visitor waiting lounge, a badge and visitor-management office, a public information counter, a mail and courier room, a staff cafe, and a controlled lift lobby to the upper floors. Restrooms, a first-aid room and a mother's room sit off the main hall, and deliveries use a separate service entrance.",
    expect: {
      rooms: [
        "reception|security",
        "waiting|lounge",
        "mail|courier",
        "cafe|kitchen",
        "restroom|toilet|wc",
      ],
      forbiddenRooms: ["bedroom", "classroom", "gallery"],
      requiredFixtures: {
        "reception|security": ["desk", "chair"],
        "waiting|lounge": ["sofa", "chair"],
        "mail|courier": ["shelf"],
        "cafe|kitchen": ["counter", "table"],
        "restroom|toilet|wc": ["toilet", "sink"],
      },
    },
  },

  // ------------------------------------------------------- residential / tight
  {
    id: "studio_apartment",
    name: "Studio apartment",
    group: "residential",
    heldOut: false,
    location: {
      name: "Kessler Street, Studio 4B",
      category: "residential",
      kind: "apartments",
      scale: "small",
      privacy: "private_gated",
    },
    brief:
      "A single studio apartment within a small walk-up building: its own entry and coat nook, an open living and sleeping room with a double bed screened from the sofa, a galley kitchenette along one wall, a two-seat dining table, a bathroom with shower, and a utility cupboard. The bed must feel private from the kitchen without blocking the window, and the bathroom door must not face the front door.",
    expect: {
      rooms: ["entry|entrance", "living|sleep|studio", "kitchen", "bath"],
      forbiddenRooms: ["bedroom", "classroom", "gallery"],
      requiredFixtures: {
        "entry|entrance": ["coat"],
        "living|sleep|studio": ["bed", "sofa"],
        kitchen: ["counter", "sink", "fridge"],
        bath: ["toilet", "sink", "shower"],
      },
    },
  },
  {
    id: "family_house",
    name: "Family house (2F)",
    group: "residential",
    heldOut: false,
    location: {
      name: "12 Alder Lane",
      category: "residential",
      kind: "house",
      scale: "medium",
      privacy: "private_gated",
    },
    brief:
      "A two-storey family house for four: an entry hall with coat storage and a guest WC, a living room, a dining room, a kitchen with pantry and a door to the rear garden, and a utility/laundry room; upstairs a main bedroom with ensuite and built-in wardrobe, two children's bedrooms sharing a bathroom, a study and a linen cupboard off the landing. The stairs must land on the upper landing, and every bedroom needs a window and a door onto the landing, never through another bedroom.",
    expect: {
      rooms: [
        "entry|hall",
        "living",
        "dining",
        "kitchen",
        "bedroom",
        "bath|ensuite",
        "study",
        "utility|laundry",
      ],
      forbiddenRooms: ["classroom", "shop", "gallery"],
      requiredFixtures: {
        "entry|hall": ["coat"],
        living: ["sofa"],
        dining: ["table", "chair"],
        kitchen: ["counter", "stove", "sink", "fridge"],
        bedroom: ["bed", "wardrobe"],
        "bath|ensuite": ["toilet", "sink"],
        study: ["desk", "chair"],
      },
    },
    mustHaveRooms: ["Living room", "Dining room", "Kitchen", "Bedroom", "Bathroom"],
  },
  {
    id: "public_restroom",
    name: "Multi-stall public bathroom",
    group: "residential",
    heldOut: false,
    location: {
      name: "Riverfront Park Restroom Pavilion",
      category: "civic",
      kind: "other",
      scale: "small",
      privacy: "public",
    },
    brief:
      "A single-storey public restroom pavilion for a riverside park: separate men's and women's banks of stalls and basins, two accessible all-gender cubicles, a baby-change alcove, a cleaner's store with a mop sink, and an attendant's room. Entrances must screen the stalls from the park with short dog-leg vestibules, and every stall needs a door.",
    expect: {
      rooms: [
        "men|male",
        "women|female",
        "accessible|all.?gender|family",
        "cleaner|janitor|store",
        "attendant|staff",
      ],
      forbiddenRooms: ["bedroom", "kitchen", "gallery", "classroom"],
      requiredFixtures: {
        "men|male": ["toilet", "sink"],
        "women|female": ["toilet", "sink"],
        "accessible|all.?gender|family": ["toilet", "sink"],
        "cleaner|janitor|store": ["sink"],
      },
    },
  },
  {
    id: "hotel_suite",
    name: "Hotel suite",
    group: "residential",
    heldOut: false,
    location: {
      name: "The Marlowe Hotel, Signature Suite",
      category: "commercial",
      kind: "hotel",
      scale: "medium",
      privacy: "semi_private",
    },
    brief:
      "The top-floor signature suite of a boutique hotel: a private entry vestibule with coat closet, a living room with a seating group and writing desk, a separate bedroom with a king bed and dressing area, a marble bathroom with tub, walk-in shower and twin basins, a guest powder room, a butler's pantry with minibar and coffee station, and a luggage store. The entry must not open directly onto the bed, and the bathroom must be reachable from the bedroom without crossing the living room.",
    expect: {
      rooms: [
        "entry|vestibule|foyer",
        "living",
        "bedroom",
        "bath|dressing|ensuite",
        "powder|guest.?wc",
        "pantry|bar|minibar",
        "store|storage|luggage",
      ],
      forbiddenRooms: ["classroom", "meeting", "office"],
      requiredFixtures: {
        "entry|vestibule|foyer": ["coat"],
        living: ["sofa", "chair", "desk"],
        bedroom: ["bed"],
        "bath|ensuite": ["sink", "tub", "shower"],
        "powder|guest.?wc": ["toilet", "sink"],
        "pantry|bar|minibar": ["counter", "fridge"],
      },
    },
    mustHaveRooms: ["Living room", "Bedroom", "Bathroom"],
  },
  {
    id: "warehouse_backoffice",
    name: "Warehouse / back-office",
    group: "residential",
    heldOut: false,
    location: {
      name: "Dockside Fulfilment Unit 6",
      category: "industrial",
      kind: "industrial",
      scale: "medium",
      privacy: "semi_private",
    },
    brief:
      "A small fulfilment warehouse and its front back-office: a loading bay with a roller door and pallet staging, a racked storage floor, a packing and dispatch bench, a stock cage, a dock office with desk and filing, a staff break room with kitchenette, a locker and shower room, and a tool and cleaning store. Keep the office and break room off a short entry corridor at the front, with a clear forklift aisle from the dock to the racking.",
    expect: {
      rooms: [
        "loading|bay|dock",
        "rack|warehouse|stock|storage",
        "packing|dispatch",
        "office",
        "break|staff",
        "locker|change",
        "tool|clean|store",
      ],
      forbiddenRooms: ["bedroom", "classroom", "gallery"],
      requiredFixtures: {
        "rack|warehouse|stock|storage": ["shelf"],
        "packing|dispatch": ["bench"],
        office: ["desk", "chair"],
        "break|staff": ["table", "counter"],
        "locker|change": ["locker", "shower"],
      },
    },
  },

  // ------------------------------------------------------------- held-out set
  {
    id: "gym_studio",
    name: "Gym / fitness studio",
    group: "heldout",
    heldOut: true,
    location: {
      name: "Ironworks Fitness",
      category: "leisure",
      kind: "commercial",
      scale: "medium",
      privacy: "semi_private",
    },
    brief:
      "A single-level neighbourhood fitness studio: a street reception with turnstile and retail wall, a main gym floor with free-weight and cardio zones, a mirrored group-class studio, two changing rooms with lockers, showers and benches, a staff office, a physio treatment room, a towel and equipment store, and a plant room. The changing rooms must be reachable without crossing the class studio, and the free-weight zone needs a clear drop area away from the entry door.",
    expect: {
      rooms: [
        "reception",
        "gym|weight|cardio|training",
        "studio|class",
        "changing|locker",
        "physio|treatment",
        "office|staff",
        "store|storage",
        "plant|utility",
      ],
      forbiddenRooms: ["bedroom", "classroom"],
      requiredFixtures: {
        reception: ["desk", "chair"],
        "gym|weight|cardio|training": ["rack", "bench"],
        "studio|class": ["mirror"],
        "changing|locker": ["locker", "bench", "shower"],
        "office|staff": ["desk", "chair"],
      },
    },
  },
  {
    id: "museum_gallery",
    name: "Museum gallery",
    group: "heldout",
    heldOut: true,
    location: {
      name: "Harlow Museum of Art",
      category: "leisure",
      kind: "civic",
      scale: "large",
      privacy: "public",
    },
    brief:
      "One gallery floor of a municipal art museum: a ticketing and information desk at the entry, three flexible exhibition galleries with movable partitions and display plinths, a secure works store with a small loading bay, a registrar's office, a conservation workshop, visitor restrooms and a cafe kiosk. Gallery routes must loop without dead ends, and the works store needs a controlled door that never opens directly into a public gallery.",
    expect: {
      rooms: [
        "ticket|information|reception",
        "gallery|exhibition",
        "store|storage",
        "loading|bay|dock",
        "office|registrar",
        "conservation|workshop",
        "restroom|toilet|wc",
        "cafe|kiosk",
      ],
      forbiddenRooms: ["bedroom", "classroom", "gym"],
      requiredFixtures: {
        "gallery|exhibition": ["plinth", "partition"],
        "ticket|information|reception": ["desk", "chair"],
        "store|storage": ["shelf"],
        "office|registrar": ["desk", "shelf"],
        "restroom|toilet|wc": ["toilet", "sink"],
        "cafe|kiosk": ["counter"],
      },
    },
  },
  {
    id: "late_night_diner",
    name: "Late-night diner",
    group: "heldout",
    heldOut: true,
    location: {
      name: "Moonlight Diner",
      category: "commercial",
      kind: "nightlife",
      scale: "small",
      privacy: "public",
    },
    brief:
      "A 24-hour roadside diner: an L-shaped counter with counter stools and a cashier till, a row of padded booths along the street windows, an open kitchen with griddle, fryer and pass visible from the counter, a walk-in cold store, a dish pit, a staff changing area, and two restrooms. Late-night customers must reach the restrooms without walking through the kitchen, and the counter must stay in view of the street door.",
    expect: {
      rooms: [
        "counter",
        "booth|dining|seating",
        "kitchen",
        "store|storage",
        "dish|wash",
        "restroom|toilet|wc",
        "change|staff",
      ],
      forbiddenRooms: ["bedroom", "classroom", "gallery", "meeting"],
      requiredFixtures: {
        counter: ["counter", "stool"],
        "booth|dining|seating": ["booth", "table"],
        kitchen: ["stove", "counter"],
        "store|storage": ["shelf"],
        dish: ["sink"],
        "restroom|toilet|wc": ["toilet", "sink"],
      },
    },
    mustHaveRooms: ["Counter", "Booth", "Kitchen"],
  },
];

/** The 15 tuning archetypes. */
export const TUNING_BRIEFS: LabBriefDef[] = BRIEFS.filter((brief) => !brief.heldOut);

/** The 3 held-out unseen archetypes (run only at the end). */
export const HELD_OUT_BRIEFS: LabBriefDef[] = BRIEFS.filter((brief) => brief.heldOut);
