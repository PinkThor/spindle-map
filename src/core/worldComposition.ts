/**
 * Deterministic world-composition post-repair for the World Lab.
 * General rules only: landmark hierarchy preservation and pin de-clumping
 * within the same district. No town-specific coordinates or layouts.
 */
import type { WorldDef, WorldLocationDef } from "./schema.ts";
import { pointInPolygon } from "./geometry.ts";

export interface GeometryRepairReport {
  applied: string[];
  notes: string[];
}

const LANDMARK_KIND_PRIORITY = [
  "hq_tower",
  "arena",
  "dome",
  "concert_hall",
  "estate_compound",
  "station",
  "transit_hub",
  "civic",
  "school",
  "landmark",
  "plaza",
  "market",
  "hotel",
  "studio",
  "nightlife",
];

function scalePriority(location: WorldLocationDef): number {
  switch (location.scale) {
    case "monumental":
      return 5;
    case "estate":
      return 4;
    case "large":
      return 3;
    case "medium":
      return 2;
    case "small":
      return 1;
    default:
      return 2;
  }
}

function kindPriority(location: WorldLocationDef): number {
  const index = LANDMARK_KIND_PRIORITY.indexOf(String(location.kind ?? ""));
  return index >= 0 ? LANDMARK_KIND_PRIORITY.length - index : 0;
}

function distance(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

const MIN_SEPARATION = 0.06;
const HARD_SEPARATION = 0.024;

export interface WorldCompositionOptions {
  landmarkMin?: number;
}

export function refineGeneratedWorldComposition(
  world: WorldDef,
  options: WorldCompositionOptions = {},
): { world: WorldDef; report: GeometryRepairReport } {
  const applied: string[] = [];
  const notes: string[] = [];
  const copy: WorldDef = {
    ...world,
    districts: world.districts.map((district) => ({ ...district })),
    locations: world.locations.map((location) => ({ ...location })),
  };

  // 1. Preserve a meaningful importance hierarchy. If a model returned a flat
  // list, promote the strongest candidates rather than demoting the world.
  const primaries = copy.locations.filter((location) => location.importance === "primary");
  if (primaries.length === 0) {
    const candidate = [...copy.locations].sort(
      (a, b) => kindPriority(b) + scalePriority(b) - (kindPriority(a) + scalePriority(a)),
    )[0];
    if (candidate) {
      candidate.importance = "primary";
      applied.push("importance_hierarchy");
      notes.push(`Promoted ${candidate.name} to primary to avoid a flat hierarchy.`);
    }
  } else if (primaries.length === copy.locations.length && copy.locations.length >= 4) {
    const demote = [...copy.locations]
      .filter((location) => !location.isLandmark)
      .sort((a, b) => scalePriority(a) + kindPriority(a) - (scalePriority(b) + kindPriority(b)));
    for (const location of demote.slice(0, Math.max(1, Math.floor(copy.locations.length / 3)))) {
      location.importance = "secondary";
    }
    applied.push("importance_hierarchy");
    notes.push("Demoted non-landmark pins to secondary to keep a readable hierarchy.");
  }

  // 2. Guarantee the preset's landmark minimum by promoting the strongest
  // non-landmark candidates (typically an HQ, station, arena, manor or civic
  // hall). This is a general ordering rule, not a town-specific list.
  let landmarks = copy.locations.filter((location) => location.isLandmark === true);
  const landmarkMinimum = options.landmarkMin ?? 1;
  if (landmarks.length < landmarkMinimum) {
    const candidates = [...copy.locations]
      .filter((location) => !location.isLandmark)
      .sort(
        (a, b) =>
          kindPriority(b) * 2 +
          scalePriority(b) -
          (kindPriority(a) * 2 + scalePriority(a)),
      );
    for (const candidate of candidates) {
      if (landmarks.length >= landmarkMinimum) break;
      candidate.isLandmark = true;
      candidate.importance = "primary";
      landmarks = copy.locations.filter((location) => location.isLandmark === true);
      applied.push("landmark_minimum");
      notes.push(`Promoted ${candidate.name} to landmark to meet the preset minimum.`);
    }
  }

  // 3. De-clump pins inside the same district. Move the lower-priority pin to
  // the nearest free point that still lies inside its own district polygon.
  const districtById = new Map(copy.districts.map((district) => [district.id, district]));
  let moved = 0;
  for (let pass = 0; pass < copy.locations.length; pass += 1) {
    let changed = false;
    for (let i = 0; i < copy.locations.length; i += 1) {
      for (let j = i + 1; j < copy.locations.length; j += 1) {
        const a = copy.locations[i]!;
        const b = copy.locations[j]!;
        const pairDistance = distance(a, b);
        if (pairDistance >= MIN_SEPARATION) continue;
        const mover = pairDistance < HARD_SEPARATION ? (a.importance === "primary" && b.importance !== "primary" ? a : b) : (a.importance === "primary" && b.importance !== "primary" ? b : a);
        const other = mover === a ? b : a;
        if (mover.isLandmark && !other.isLandmark && pairDistance >= HARD_SEPARATION) continue;
        const district = mover.districtId ? districtById.get(mover.districtId) : undefined;
        const polygon = district?.polygon;
        const original = { x: mover.x, y: mover.y };
        let placed = false;
        const preferredAngle = Math.atan2(mover.y - other.y || 0.01, mover.x - other.x || 0.01);
        for (let radius = 0.055; radius <= 0.24 && !placed; radius += 0.02) {
          for (let step = 0; step < 16 && !placed; step += 1) {
            const angle = preferredAngle + (step % 2 === 0 ? 1 : -1) * Math.ceil(step / 2) * (Math.PI / 8);
            const candidate = {
              x: Math.max(0.035, Math.min(0.965, original.x + Math.cos(angle) * radius)),
              y: Math.max(0.035, Math.min(0.965, original.y + Math.sin(angle) * radius)),
            };
            if (polygon && !pointInPolygon(candidate, polygon)) continue;
            if (copy.locations.some((location) => location.id !== mover.id && distance(location, candidate) < 0.05)) continue;
            mover.x = Number(candidate.x.toFixed(4));
            mover.y = Number(candidate.y.toFixed(4));
            placed = true;
            changed = true;
            moved += 1;
            notes.push(`Moved ${mover.name} away from ${other.name} within ${district?.name ?? "its district"}.`);
          }
        }
      }
    }
    if (!changed) break;
  }
  if (moved > 0) applied.push("pin_declump");

  // 4. Keep landmark distances honest after de-clumping by reporting any
  // remaining close pair; the critic / judge remains the acceptance gate.
  const remaining = copy.locations.filter((location) => location.isLandmark === true);
  let closest = Infinity;
  for (let i = 0; i < remaining.length; i += 1) {
    for (let j = i + 1; j < remaining.length; j += 1) {
      closest = Math.min(closest, distance(remaining[i]!, remaining[j]!));
    }
  }
  if (Number.isFinite(closest) && closest < 0.12) {
    notes.push(`Landmarks remain within ${closest.toFixed(3)} normalized units; composition still needs prompt-level spread.`);
  }

  return { world: copy, report: { applied: [...new Set(applied)], notes } };
}
