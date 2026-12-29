/**
 * World Design Vision-Critique Lab archetype matrix.
 * 9 tuning worlds + 3 held-out worlds, with explicit scale presets.
 * Sandbox-only data; not bundled into the extension.
 */

export type WorldScalePreset = "starter" | "compact" | "rich" | "urban";

export interface WorldArchetypeDef {
  id: string;
  name: string;
  group: string;
  heldOut: boolean;
  preset: WorldScalePreset;
  range: [number, number];
  landmarkMin: number;
  expectedRoles: string[];
  expectedDistricts: string[];
  archStyle: string;
  brief: string;
}

export const WORLD_PRESET_RANGES: Record<WorldScalePreset, [number, number]> = {
  starter: [6, 8],
  compact: [12, 16],
  rich: [20, 28],
  urban: [24, 36],
};

export const WORLD_ARCHETYPES: WorldArchetypeDef[] = [
  {
    id: "modern_urban_quarter",
    name: "Modern Urban Quarter",
    group: "compact",
    heldOut: false,
    preset: "compact",
    range: [12, 16],
    landmarkMin: 2,
    expectedRoles: ["transit", "commercial", "leisure", "civic", "residential", "park"],
    expectedDistricts: ["transit", "commerce", "residential", "green"],
    archStyle: "contemporary glass, steel and warm timber frontages",
    brief:
      "A compact modern mixed-use quarter built around a rail station and a lively agency-run entertainment block. Include a flagship headquarters, a live venue, a themed cafe, a late-night alley, a small hotel or dorm, a pocket park, a river promenade, a civic square and a quiet residential side street. Streets should form a legible connected grid with one clear transit spine, one main avenue and one market lane; keep landmarks spread along the spine rather than clustered in one corner.",
  },
  {
    id: "coastal_harbor_town",
    name: "Coastal Harbor Town",
    group: "compact",
    heldOut: false,
    preset: "compact",
    range: [12, 16],
    landmarkMin: 2,
    expectedRoles: ["transit", "commercial", "leisure", "civic", "residential", "waterfront", "park"],
    expectedDistricts: ["harbor", "market", "residential", "hillside"],
    archStyle: "weathered clapboard, stone quay walls and slate roofs",
    brief:
      "A compact coastal harbor town arranged around a working quay and a market square. Include a ferry landing or station, docks with warehouses, a fish market, a lighthouse on the headland, a boardwalk with cafes, a hillside residential lane, a small chapel or civic hall, and a green lookout. The street plan should climb from the waterfront to the hill in readable tiers, with a continuous coast road and one obvious bridge or pier crossing.",
  },
  {
    id: "historic_walled_district",
    name: "Historic Walled District",
    group: "rich",
    heldOut: false,
    preset: "rich",
    range: [20, 28],
    landmarkMin: 3,
    expectedRoles: ["civic", "commercial", "leisure", "residential", "transit", "park", "industrial"],
    expectedDistricts: ["gate", "cathedral", "guild", "market", "manor"],
    archStyle: "timber-framed stone, tiled roofs and narrow medieval lanes",
    brief:
      "A rich historic walled district entered through a monumental stone gate. Include a cathedral and cloister plaza, a guildhall, several guild lanes with workshops, a tavern row, a covered market, a small infirmary, a manor house with a walled garden, a bell tower, a mill by the stream and ordinary townhouses above their shops. Use a tight organic street web inside the walls with one cathedral square as the clear civic anchor and a market axis leading from the gate to the square. Every named guild and trade should have its own lane or building; avoid filler houses as standalone locations.",
  },
  {
    id: "onsen_mountain_village",
    name: "Onsen Mountain Village",
    group: "starter",
    heldOut: false,
    preset: "starter",
    range: [6, 8],
    landmarkMin: 1,
    expectedRoles: ["transit", "leisure", "residential", "civic", "park"],
    expectedDistricts: ["station", "ryokan", "shrine", "trail"],
    archStyle: "dark cedar, paper lanterns, moss-covered stone and snow-ready roofs",
    brief:
      "A small hot-spring village tucked into a mountain valley. Include a rural rail stop, a ryokan street with two inns, a public bathhouse, a hillside shrine with a torii path, a tea house, a small market stall row and a trailhead leading into the forest. Keep the layout intimate and walkable: one main lane follows the stream from the station to the shrine, with a footbridge and a short woodland loop. The mood is quiet, warm and restorative rather than busy.",
  },
  {
    id: "rural_farming_crossroads",
    name: "Rural Farming Crossroads",
    group: "starter",
    heldOut: false,
    preset: "starter",
    range: [6, 8],
    landmarkMin: 1,
    expectedRoles: ["commercial", "civic", "residential", "transit", "park", "industrial"],
    expectedDistricts: ["crossroads", "homesteads", "fields"],
    archStyle: "painted timber barns, tin roofs and dusty gravel lanes",
    brief:
      "A small farming crossroads community at the meeting of two country roads. Include a general store, a grain silo and co-op, a white chapel, a one-room schoolhouse, a creek bridge, a fuel pump or wagon stop, and two or three family homesteads spaced along the lanes. Fields and pastures form the green edges of the map. Keep the crossroads as the clear center, with the creek and bridge visible and the homesteads at the ends of the lanes rather than crowding the store.",
  },
  {
    id: "university_campus_town",
    name: "University Campus Town",
    group: "rich",
    heldOut: false,
    preset: "rich",
    range: [20, 28],
    landmarkMin: 3,
    expectedRoles: ["civic", "commercial", "leisure", "residential", "transit", "park", "industrial"],
    expectedDistricts: ["quad", "labs", "dorms", "cafe_strip", "athletics"],
    archStyle: "red brick collegiate gothic with modern glass labs",
    brief:
      "A rich university campus town with a central academic quad. Include a main library, a great hall or chapel, two laboratory buildings, a science tower, an observatory, an arts building, a student union, several dorms, a cafe strip, a stadium, a gym, a small transit stop, a campus green and a nearby professor's row. The quad should be the unmistakable center, with teaching buildings framing it, labs and dorms branching off in readable zones, and the cafe strip connecting campus to the town edge. Avoid repeating identical departmental buildings.",
  },
  {
    id: "industrial_dockyard",
    name: "Industrial Dockyard",
    group: "compact",
    heldOut: false,
    preset: "compact",
    range: [12, 16],
    landmarkMin: 2,
    expectedRoles: ["industrial", "transit", "commercial", "leisure", "civic", "waterfront", "residential"],
    expectedDistricts: ["yard", "warehouses", "union", "worker_housing"],
    archStyle: "corrugated steel, brick warehouses, cranes and salt-stained concrete",
    brief:
      "A compact working dockyard at the edge of a river. Include a rail yard with a freight platform, two or three warehouse rows, gantry cranes on the quay, a dry dock, a union hall, a worker diner, a chandlery or ship supply shop, a customs office, a small clinic and a row of worker housing. The rail yard and quay should form a strong industrial spine, with worker services on the landward side and a clear boundary between heavy work and homes. Keep the cranes and rail yard visually distinct from the ordinary warehouses.",
  },
  {
    id: "night_market_ward",
    name: "Night Market Ward",
    group: "compact",
    heldOut: false,
    preset: "compact",
    range: [12, 16],
    landmarkMin: 2,
    expectedRoles: ["commercial", "leisure", "transit", "civic", "residential", "park"],
    expectedDistricts: ["lantern_lanes", "market", "arcade", "bathhouse"],
    archStyle: "neon signs, timber shopfronts, paper lanterns and wet stone alleys",
    brief:
      "A compact night-market ward that comes alive after dark. Include a station or tram stop, a lantern-lit main market lane, an arcade of small shops, a street-stall row, a bathhouse, a karaoke or performance bar, a late-night eatery, a small shrine or civic office, a pocket courtyard and a few residential rooms above the shops. Lanes should be dense but navigable, with one bright market spine and narrower side alleys branching off. Spread the food, entertainment and shopping clusters so the whole ward has rhythm rather than one crowded strip.",
  },
  {
    id: "vertical_megablock",
    name: "Vertical Megablock",
    group: "urban",
    heldOut: false,
    preset: "urban",
    range: [24, 36],
    landmarkMin: 4,
    expectedRoles: ["transit", "commercial", "civic", "leisure", "residential", "park", "industrial"],
    expectedDistricts: ["transit_spine", "corporate", "bazaar", "civic", "residential", "sky_park"],
    archStyle: "stacked concrete terraces, sky bridges and glass corporate towers",
    brief:
      "A dense vertical megablock organized as a city in miniature. Include a multi-level transit spine with a major station, a corporate plaza with two or three flagship towers, a lower bazaar of shops and food stalls, a civic hub with a clinic and community hall, a residential stack of apartment courts, a sky park, a freight or service yard, an arcade, a hotel, a small performance venue and several food halls. Use a strong linear transit spine with perpendicular sky-bridge lanes, grouped corporate/civic towers at the center, market density at the lower level, and green/park relief on the edges. Keep every district populated and readable; avoid a wall of identical towers.",
  },
  {
    id: "desert_oasis_post",
    name: "Desert Oasis Post",
    group: "heldout",
    heldOut: true,
    preset: "starter",
    range: [6, 8],
    landmarkMin: 1,
    expectedRoles: ["commercial", "civic", "residential", "leisure", "park", "transit"],
    expectedDistricts: ["oasis", "caravan", "fort"],
    archStyle: "sun-baked mudbrick, whitewashed arches and canvas awnings",
    brief:
      "A remote desert oasis trading post built around a palm-lined spring. Include a caravanserai or inn, a water market, a small stone fort or watchtower, a date-palm grove, a well house, a tanner or potter's workshop, a goat pen and a trailhead marker for caravans. The streets should radiate from the oasis pool with the market at the center and a single road leading out past the fort. The settlement should feel spare and purposeful, not a planned city grid.",
  },
  {
    id: "lakeside_retreat",
    name: "Lakeside Retreat",
    group: "heldout",
    heldOut: true,
    preset: "compact",
    range: [12, 16],
    landmarkMin: 2,
    expectedRoles: ["leisure", "residential", "commercial", "civic", "park", "transit"],
    expectedDistricts: ["lakefront", "village", "woodland", "marina"],
    archStyle: "cedar lodges, stone chimneys, glass pavilions and reed-thatched boathouses",
    brief:
      "A compact lakeside retreat town organized along a curving shore. Include a boat landing or small marina, a lakeside promenade, a grand lodge or hotel, a bathhouse/spa, a cafe, a market, a chapel, a library or arts cabin, a handful of guest cabins, a forest trailhead, a wetland lookout and a small transit stop. Use the shoreline as the primary organizing curve, with a second inland lane connecting cabins and services. Keep the lakefront public and lively, with the quieter cabins and woodland edge clearly separated.",
  },
  {
    id: "suburban_commuter_sprawl",
    name: "Suburban Commuter Sprawl",
    group: "heldout",
    heldOut: true,
    preset: "rich",
    range: [20, 28],
    landmarkMin: 3,
    expectedRoles: ["transit", "commercial", "civic", "residential", "leisure", "park", "industrial"],
    expectedDistricts: ["station", "town_center", "subdivisions", "schools", "business_park"],
    archStyle: "brick strip malls, vinyl-sided houses, parking courts and glass office parks",
    brief:
      "A rich commuter suburb wrapped around a rail station and a town center. Include a station with a park-and-ride, a main street with shops and a diner, a civic center with a library and clinic, two or three schools, several residential subdivisions with parks, a business park with office campuses, a strip mall, a supermarket, a community pool or sports field and a small industrial service yard. Organize the map around the station as the primary hub, with branching neighborhood loops east and west, a civic/school spine, and distinct subdivisions that each have a small green. Avoid every location being a house; give the town center and business park their own identity.",
  },
];

export const TUNING_ARCHETYPES = WORLD_ARCHETYPES.filter((item) => !item.heldOut);
export const HELD_OUT_ARCHETYPES = WORLD_ARCHETYPES.filter((item) => item.heldOut);
