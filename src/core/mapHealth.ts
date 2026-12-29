import type { VariantDef, WorldDef } from "./schema.ts";
import type { MapHealthIssue, MapHealthReport } from "../shared/protocol.ts";

/**
 * Deterministic, zero-LLM map lint. It answers "what will make routing or
 * navigation confusing" from the stored world/variants alone, so the result
 * can be shown on every snapshot without spending a model call.
 */

function normalizeName(value: string): string {
  return value
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function tokens(value: string): string[] {
  return normalizeName(value)
    .split(" ")
    .filter((token) => token.length > 0 && !STOP_WORDS.has(token));
}

const STOP_WORDS = new Set([
  "the",
  "a",
  "an",
  "of",
  "at",
  "on",
  "in",
  "and",
  "to",
  "for",
]);

/** Normalized token Jaccard + containment. Deliberately simple and stable. */
export function nameSimilarity(left: string, right: string): number {
  const a = new Set(tokens(left));
  const b = new Set(tokens(right));
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const token of a) if (b.has(token)) intersection += 1;
  const union = a.size + b.size - intersection;
  const jaccard = union > 0 ? intersection / union : 0;
  const smaller = a.size <= b.size ? a : b;
  const larger = a.size <= b.size ? b : a;
  const contained = [...smaller].every((token) => larger.has(token));
  return contained ? Math.max(jaccard, 0.9) : jaccard;
}

function roomHasExit(variant: VariantDef, roomId: string): boolean {
  if (variant.doors.some((door) => door.aRoomId === roomId || door.bRoomId === roomId)) {
    return true;
  }
  if (
    variant.stairs.some(
      (stair) => stair.fromRoomId === roomId || stair.toRoomId === roomId,
    )
  ) {
    return true;
  }
  // A room marked as an entry without an explicit door is still a way out in
  // the renderer when the building has a street entrance.
  return false;
}

function floorKey(room: { floor?: number }): number {
  return typeof room.floor === "number" ? room.floor : 0;
}

export function computeMapHealth(input: {
  world: WorldDef | null;
  variants: Record<string, VariantDef>;
  checkedAt?: number;
}): MapHealthReport {
  const { world, variants } = input;
  const issues: MapHealthIssue[] = [];
  const counts: MapHealthReport["counts"] = {
    locations: 0,
    mapped: 0,
    unmapped: 0,
    orphanLocations: 0,
    roomsWithoutExits: 0,
    missingVerticalLinks: 0,
    nearDuplicates: 0,
  };
  if (!world) {
    return { checkedAt: input.checkedAt ?? Date.now(), issues, counts };
  }
  counts.locations = world.locations.length;
  const transitStops = new Set<string>();
  for (const line of world.transitLines ?? []) {
    for (const stopId of line.stopIds ?? []) transitStops.add(stopId);
  }
  const roadIds = new Set((world.roads ?? []).map((road) => road.id));
  for (const location of world.locations) {
    if (location.slotId) counts.mapped += 1;
    else {
      counts.unmapped += 1;
      issues.push({
        code: "missing_interior",
        severity: "info",
        message: `${location.name} has no interior yet.`,
        locationId: location.id,
      });
    }
    const hasRoad = Boolean(location.roadId && roadIds.has(location.roadId));
    const hasTransit = transitStops.has(location.id);
    if (!hasRoad && !hasTransit) {
      counts.orphanLocations += 1;
      issues.push({
        code: "orphan_location",
        severity: "warn",
        message: `${location.name} has no road or transit edge.`,
        locationId: location.id,
      });
    }
  }
  for (const [slotId, variant] of Object.entries(variants)) {
    for (const room of variant.rooms) {
      if (!roomHasExit(variant, room.id)) {
        counts.roomsWithoutExits += 1;
        issues.push({
          code: "room_without_exits",
          severity: "warn",
          message: `${room.name} in ${variant.name} has no door or stair.`,
          roomId: room.id,
          locationId: world.locations.find((location) => location.slotId === slotId)?.id,
        });
      }
    }
    const floors = [...new Set(variant.rooms.map(floorKey))].sort((a, b) => a - b);
    if (floors.length > 1) {
      // Build floor connectivity from stair/elevator/trapdoor links.
      const parent = new Map<number, number>();
      const find = (value: number): number => {
        const next = parent.get(value) ?? value;
        if (next !== value) {
          const root = find(next);
          parent.set(value, root);
          return root;
        }
        return value;
      };
      const union = (a: number, b: number): void => {
        const ra = find(a);
        const rb = find(b);
        if (ra !== rb) parent.set(rb, ra);
      };
      for (const stair of variant.stairs) {
        const from = variant.rooms.find((room) => room.id === stair.fromRoomId);
        const to = variant.rooms.find((room) => room.id === stair.toRoomId);
        if (from && to) union(floorKey(from), floorKey(to));
      }
      const roots = new Set(floors.map(find));
      if (roots.size > 1) {
        counts.missingVerticalLinks += 1;
        issues.push({
          code: "missing_vertical_link",
          severity: "warn",
          message: `${variant.name} has floors that no stair or elevator connects.`,
          locationId: world.locations.find((location) => location.slotId === slotId)?.id,
        });
      }
    }
  }
  for (let i = 0; i < world.locations.length; i += 1) {
    for (let j = i + 1; j < world.locations.length; j += 1) {
      const left = world.locations[i]!;
      const right = world.locations[j]!;
      if (nameSimilarity(left.name, right.name) >= 0.8) {
        counts.nearDuplicates += 1;
        issues.push({
          code: "near_duplicate_name",
          severity: "info",
          message: `${left.name} and ${right.name} are near-duplicate names.`,
          locationId: left.id,
          relatedIds: [right.id],
        });
      }
    }
  }
  return { checkedAt: input.checkedAt ?? Date.now(), issues, counts };
}
