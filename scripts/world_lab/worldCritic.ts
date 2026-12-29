/**
 * Zero-LLM world critic for the World Design Vision-Critique Lab.
 * Separates hard structural errors from soft quality warnings and computes
 * an Interior Grounding Score by running buildInteriorMessages() on two
 * sampled locations and checking which concrete world facts actually reach
 * the interior prompt.
 */
import { buildInteriorMessages } from "../../src/backend/ai/generator.ts";
import type { WorldDef, WorldLocationDef } from "../../src/core/schema.ts";
import { validateWorld } from "../../src/core/validation.ts";
import {
  buildTownLayout,
  locationKindOf,
  townLayoutArchetype,
  townLayoutAudit,
} from "../../src/core/townLayout.ts";
import { distancePointToPolyline } from "../../src/core/geometry.ts";
import type { WorldArchetypeDef } from "./worldArchetypePriors.ts";
import type { WorldCriticReport, WorldCriticViolation } from "./types.ts";

const HARD_PIN_DISTANCE = 0.022;
const SOFT_PIN_DISTANCE = 0.055;

function norm(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function tokenSet(value: string): Set<string> {
  return new Set(norm(value).split(" ").filter((token) => token.length >= 3));
}

function nameSimilarity(a: string, b: string): number {
  const aTokens = tokenSet(a);
  const bTokens = tokenSet(b);
  if (aTokens.size === 0 || bTokens.size === 0) return 0;
  let common = 0;
  for (const token of aTokens) if (bTokens.has(token)) common += 1;
  return common / Math.min(aTokens.size, bTokens.size);
}

function nearDuplicateName(a: string, b: string): boolean {
  const na = norm(a);
  const nb = norm(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  if (na.includes(nb) || nb.includes(na)) return Math.min(na.length, nb.length) >= 6;
  return nameSimilarity(a, b) >= 0.67;
}

function categoryOf(location: WorldLocationDef): string {
  const kind = locationKindOf(location);
  if (kind === "park" || kind === "waterfront") return "park";
  if (kind === "station" || kind === "transit_hub" || kind === "bridge") return "transit";
  if (kind === "bridge") return "transit";
  return location.category;
}

function isLandmark(world: WorldDef, location: WorldLocationDef): boolean {
  return Boolean(location.isLandmark || location.importance === "primary");
}

function landmarkCount(world: WorldDef): number {
  return world.locations.filter((location) => location.isLandmark).length;
}

function semanticPresence(location: WorldLocationDef): string[] {
  const missing: string[] = [];
  if (!location.description?.trim()) missing.push("description");
  if (!location.purpose?.trim()) missing.push("purpose");
  if (!location.archStyle?.trim()) missing.push("archStyle");
  if (typeof location.storeyHint !== "number") missing.push("storeyHint");
  if (!location.entranceMotif?.trim()) missing.push("entranceMotif");
  if (!location.sceneHooks || location.sceneHooks.length === 0) missing.push("sceneHooks");
  return missing;
}

function districtSemanticPresence(world: WorldDef): string[] {
  const missing: string[] = [];
  for (const district of world.districts) {
    if (!district.character?.trim()) missing.push("character");
    if (!district.architecture?.trim()) missing.push("architecture");
    if (!district.signatureLandmark?.trim()) missing.push("signatureLandmark");
    if (!district.streetNaming?.trim()) missing.push("streetNaming");
  }
  return [...new Set(missing)];
}

export function evaluateInteriorGrounding(
  world: WorldDef,
  archetype: WorldArchetypeDef,
): WorldCriticReport["grounding"] {
  const landmarks = world.locations.filter((location) => location.isLandmark);
  const ordinary = world.locations.filter((location) => !location.isLandmark);
  const samples: WorldLocationDef[] = [];
  if (landmarks[0]) samples.push(landmarks[0]);
  if (ordinary[0] && samples.length < 2) samples.push(ordinary[0]);
  if (samples.length < 2 && world.locations[1]) samples.push(world.locations[1]);
  if (samples.length === 0) {
    return {
      score: 0,
      factsReached: 0,
      factsPossible: 0,
      sampleLocationIds: [],
      reachedFacts: [],
      missingFacts: [],
      promptExcerpt: "",
    };
  }
  const reached: string[] = [];
  const missing: string[] = [];
  let excerpt = "";
  let found = 0;
  let possible = 0;
  for (const location of samples) {
    const district = world.districts.find((candidate) => candidate.id === location.districtId);
    const slotId = `slot_lab_${location.id}`;
    const prompt = buildInteriorMessages(archetype.brief, world, location, slotId, "")
      .map((message) =>
        typeof message.content === "string" ? message.content : JSON.stringify(message.content),
      )
      .join("\n");
    if (!excerpt) excerpt = prompt.slice(0, 1200);
    const facts: Array<[string, string | undefined]> = [
      ["archStyle", location.archStyle],
      ["storeyHint", typeof location.storeyHint === "number" ? String(location.storeyHint) : undefined],
      ["purpose", location.purpose],
      ["owner", location.owner ?? location.faction],
      ["districtCharacter", district?.character],
      ["entranceMotif", location.entranceMotif],
    ];
    for (const [name, value] of facts) {
      possible += 1;
      const needle = value?.trim();
      if (needle && prompt.toLowerCase().includes(needle.toLowerCase())) {
        found += 1;
        reached.push(name);
      } else {
        missing.push(name);
      }
    }
  }
  return {
    score: possible > 0 ? Number((found / possible).toFixed(3)) : 0,
    factsReached: found,
    factsPossible: possible,
    sampleLocationIds: samples.map((location) => location.id),
    reachedFacts: [...new Set(reached)],
    missingFacts: [...new Set(missing)],
    promptExcerpt: excerpt,
  };
}

export function evaluateWorld(
  world: WorldDef,
  archetype: WorldArchetypeDef,
): WorldCriticReport {
  const violations: WorldCriticViolation[] = [];
  const [min, max] = archetype.range;
  const count = world.locations.length;
  const countInRange = count >= min && count <= max;
  const countDistance = count < min ? min - count : count > max ? count - max : 0;
  const countAccuracy = Number(Math.max(0, 1 - countDistance / Math.max(1, max - min)).toFixed(3));

  const add = (code: string, severity: "error" | "warning", category: WorldCriticViolation["category"], message: string, relatedIds?: string[]) => {
    violations.push({ code, severity, category, message, ...(relatedIds ? { relatedIds } : {}) });
  };

  const validation = validateWorld(world);
  if (!validation.ok) {
    add("invalid_world", "error", "GEOMETRY", `World schema invalid: ${validation.errors.slice(0, 4).join("; ")}`);
  }

  if (count < min - 2 || count > max + 2) {
    add("count_severely_out_of_range", "error", "SEMANTIC", `Location count ${count} is far outside the ${archetype.preset} preset ${min}-${max}.`);
  } else if (!countInRange) {
    add("count_off_preset", "warning", "SEMANTIC", `Location count ${count} is outside the ${archetype.preset} preset ${min}-${max}.`);
  }

  const layout = buildTownLayout(world);
  const audit = townLayoutAudit(layout);
  if (!audit.connected) {
    add("disconnected_road_graph", "error", "GEOMETRY", "Road graph is not one connected component.");
  }
  const orphanIds = new Set<string>([
    ...audit.unreachableLocationIds,
    ...world.locations
      .filter((location) => !layout.locationAccess[location.id]?.nodeId)
      .map((location) => location.id),
  ]);
  if (orphanIds.size > 0) {
    add("orphan_location", "error", "GEOMETRY", `${orphanIds.size} location(s) have no road access.`, [...orphanIds]);
  }
  if (audit.overlappingParcelIds.length > 0) {
    add("overlapping_parcels", "error", "GEOMETRY", `${audit.overlappingParcelIds.length} parcel pair(s) overlap.`);
  }

  // Duplicate and near-duplicate names.
  const exactDuplicates = new Set<string>();
  for (let i = 0; i < world.locations.length; i += 1) {
    for (let j = i + 1; j < world.locations.length; j += 1) {
      const a = world.locations[i]!;
      const b = world.locations[j]!;
      if (norm(a.name) && norm(a.name) === norm(b.name)) {
        exactDuplicates.add(a.id);
        exactDuplicates.add(b.id);
      }
    }
  }
  if (exactDuplicates.size > 0) {
    add("duplicate_location_names", "error", "SEMANTIC", `Duplicate location names: ${[...exactDuplicates].join(", ")}.`, [...exactDuplicates]);
  }
  const nearDuplicates: string[] = [];
  for (let i = 0; i < world.locations.length; i += 1) {
    for (let j = i + 1; j < world.locations.length; j += 1) {
      const a = world.locations[i]!;
      const b = world.locations[j]!;
      if (a.id === b.id || exactDuplicates.has(a.id) || exactDuplicates.has(b.id)) continue;
      if (nearDuplicateName(a.name, b.name)) nearDuplicates.push(`${a.name} / ${b.name}`);
    }
  }
  if (nearDuplicates.length > 0) {
    add("near_duplicate_names", "warning", "SEMANTIC", `Near-duplicate names: ${nearDuplicates.slice(0, 4).join("; ")}.`);
  }

  // Pin clustering / overlap.
  const hardOverlap: string[] = [];
  const softCluster: string[] = [];
  for (let i = 0; i < world.locations.length; i += 1) {
    for (let j = i + 1; j < world.locations.length; j += 1) {
      const a = world.locations[i]!;
      const b = world.locations[j]!;
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      if (distance < HARD_PIN_DISTANCE) hardOverlap.push(`${a.name} / ${b.name}`);
      else if (distance < SOFT_PIN_DISTANCE) softCluster.push(`${a.name} / ${b.name}`);
    }
  }
  if (hardOverlap.length > 0) {
    add("overlapping_pins", "error", "GEOMETRY", `${hardOverlap.length} location pair(s) are effectively on top of each other: ${hardOverlap.slice(0, 4).join("; ")}.`);
  }
  if (softCluster.length > 0) {
    add("clumped_pins", "warning", "GEOMETRY", `${softCluster.length} location pair(s) sit within ${SOFT_PIN_DISTANCE} normalized units.`);
  }

  // Landmarks / hierarchy.
  const landmarks = world.locations.filter((location) => location.isLandmark);
  if (landmarks.length < archetype.landmarkMin) {
    add("missing_landmarks", "error", "SEMANTIC", `Expected at least ${archetype.landmarkMin} landmarks; found ${landmarks.length}.`);
  }
  const primaries = world.locations.filter((location) => location.importance === "primary");
  if (primaries.length === 0 || primaries.length === world.locations.length) {
    add("flat_importance", "warning", "SEMANTIC", `Importance hierarchy is flat (${primaries.length} primary of ${world.locations.length}).`);
  }
  if (landmarks.length >= 2) {
    const spread = Math.hypot(
      Math.max(...landmarks.map((location) => location.x)) - Math.min(...landmarks.map((location) => location.x)),
      Math.max(...landmarks.map((location) => location.y)) - Math.min(...landmarks.map((location) => location.y)),
    );
    if (spread < 0.22) {
      add("clumped_landmarks", "warning", "GEOMETRY", `Landmarks are tightly clustered (spread ${spread.toFixed(2)}).`);
    }
  }

  // District quality.
  const districtCounts = new Map<string, number>();
  for (const location of world.locations) {
    if (location.districtId) districtCounts.set(location.districtId, (districtCounts.get(location.districtId) ?? 0) + 1);
  }
  const emptyDistricts = world.districts.filter((district) => (districtCounts.get(district.id) ?? 0) === 0);
  if (emptyDistricts.length > 0) {
    add("empty_district", "warning", "SEMANTIC", `${emptyDistricts.length} district(s) contain no location.`, emptyDistricts.map((district) => district.id));
  }
  const counts = world.districts.map((district) => districtCounts.get(district.id) ?? 0);
  const minCount = counts.length > 0 ? Math.min(...counts) : 0;
  const maxCount = counts.length > 0 ? Math.max(...counts) : 0;
  if (world.districts.length > 1 && (maxCount >= Math.max(4, minCount * 2 + 2))) {
    add("unbalanced_districts", "warning", "SEMANTIC", `District load is unbalanced (min ${minCount}, max ${maxCount}).`);
  }
  for (const location of world.locations) {
    if (location.districtId && !world.districts.some((district) => district.id === location.districtId)) {
      add("invalid_district_refs", "error", "GEOMETRY", `${location.name} references a missing district.`);
      break;
    }
  }
  for (const district of world.districts) {
    if (!district.polygon || district.polygon.length < 3) {
      add("missing_district_polygon", "error", "GEOMETRY", `${district.name} has no usable polygon.`);
    }
  }

  // Role diversity.
  const presentRoles = new Set(world.locations.map((location) => categoryOf(location)));
  const missingRoles = archetype.expectedRoles.filter((role) => !presentRoles.has(role));
  if (missingRoles.length > 0) {
    add("weak_role_diversity", "warning", "SEMANTIC", `Missing expected role categories: ${missingRoles.join(", ")}.`);
  }
  if (archetype.expectedRoles.includes("transit")) {
    const hasTransit = world.transitLines.some((line) => line.stopIds.length > 0) || presentRoles.has("transit");
    if (!hasTransit) add("missing_transit_spine", "warning", "GEOMETRY", "No transit line or transit location is present.");
  }

  // Semantic richness.
  const missingLocationFields = new Set<string>();
  for (const location of world.locations) {
    for (const field of semanticPresence(location)) missingLocationFields.add(field);
  }
  const missingDistrictFields = districtSemanticPresence(world);
  if (missingLocationFields.size > 0 || missingDistrictFields.size > 0) {
    add(
      "missing_semantic_fields",
      "warning",
      "SEMANTIC",
      `Missing semantic fields: locations=[${[...missingLocationFields].join(", ")}]; districts=[${missingDistrictFields.join(", ")}].`,
    );
  }

  // Generic grid detection: axis-aligned rectangles only and straight
  // axis-aligned roads with no river/rail/curve variation.
  const allDistrictsAxisRects = world.districts.every((district) => {
    if (district.polygon.length !== 4) return false;
    const xs = new Set(district.polygon.map((point) => point.x.toFixed(3)));
    const ys = new Set(district.polygon.map((point) => point.y.toFixed(3)));
    return xs.size === 2 && ys.size === 2;
  });
  const allRoadsAxis = layout.roads.every((route) => {
    if (route.points.length < 2) return true;
    for (let index = 1; index < route.points.length; index += 1) {
      const a = route.points[index - 1]!;
      const b = route.points[index]!;
      if (Math.abs(a.x - b.x) > 0.005 && Math.abs(a.y - b.y) > 0.005) return false;
    }
    return true;
  });
  if (allDistrictsAxisRects && allRoadsAxis && world.rivers.length === 0 && world.transitLines.length === 0) {
    add("generic_grid", "warning", "GEOMETRY", "World is pure axis-aligned rectangles and roads with no transit, river or topographic cue.");
  }

  // Bridges must sit on a real river crossing when a river exists.
  for (const bridge of world.locations.filter((location) => locationKindOf(location) === "bridge")) {
    if (layout.rivers.length === 0) continue;
    const nearRiver = layout.rivers.some((river) => distancePointToPolyline(bridge, river.points) < 0.08);
    if (!nearRiver) add("inland_bridge", "warning", "GEOMETRY", `${bridge.name} looks like a bridge but is far from any river.`);
  }

  const grounding = evaluateInteriorGrounding(world, archetype);
  const hardErrors = violations.filter((violation) => violation.severity === "error").length;
  const softWarnings = violations.filter((violation) => violation.severity === "warning").length;

  return {
    archetypeId: archetype.id,
    preset: archetype.preset,
    locationCount: count,
    range: [min, max],
    countInRange,
    countAccuracy,
    landmarkCount: landmarks.length,
    districtCount: world.districts.length,
    violations,
    hardErrors,
    softWarnings,
    failureTags: [...new Set(violations.map((violation) => violation.code))],
    grounding,
  };
}

export function worldLayoutSummary(world: WorldDef): { archetype: string; connected: boolean } {
  return {
    archetype: townLayoutArchetype(world),
    connected: townLayoutAudit(buildTownLayout(world)).connected,
  };
}
