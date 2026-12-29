/**
 * Static macro-location topology used to prune decision payloads. Pure and
 * deterministic: only roads, transit lines and map coordinates are consulted,
 * never dynamic runtime state.
 */
import type { WorldDef, WorldLocationDef } from "./schema.ts";

export interface TopologyReach {
  /** Reachable location ids including the seeds, in world order. */
  ids: string[];
  hops: Record<string, number>;
}

export function distanceSquared(a: WorldLocationDef, b: WorldLocationDef): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy;
}

/**
 * Build an undirected adjacency map. Edges come from (in order):
 * shared frontage road, roads sharing a road-graph node, shared transit line,
 * and a nearest-neighbour fallback for otherwise isolated locations.
 */
export function buildLocationAdjacency(world: WorldDef): Map<string, Set<string>> {
  const adjacency = new Map<string, Set<string>>();
  for (const location of world.locations) adjacency.set(location.id, new Set());
  const connect = (a: string, b: string): void => {
    if (a === b) return;
    if (!adjacency.has(a) || !adjacency.has(b)) return;
    adjacency.get(a)!.add(b);
    adjacency.get(b)!.add(a);
  };

  const byRoad = new Map<string, string[]>();
  for (const location of world.locations) {
    if (!location.roadId) continue;
    const list = byRoad.get(location.roadId) ?? [];
    list.push(location.id);
    byRoad.set(location.roadId, list);
  }
  for (const ids of byRoad.values()) {
    for (let i = 0; i < ids.length; i += 1) {
      for (let j = i + 1; j < ids.length; j += 1) connect(ids[i]!, ids[j]!);
    }
  }

  // Roads are graph edges between nodes; two locations on roads that share a
  // node are one hop apart even when the road ids differ.
  const roadNodes = new Map<string, Set<string>>();
  for (const road of world.roads) {
    if (!road.nodeIds || road.nodeIds.length === 0) continue;
    roadNodes.set(road.id, new Set(road.nodeIds));
  }
  const roadsByNode = new Map<string, string[]>();
  for (const [roadId, nodes] of roadNodes) {
    for (const nodeId of nodes) {
      const list = roadsByNode.get(nodeId) ?? [];
      list.push(roadId);
      roadsByNode.set(nodeId, list);
    }
  }
  const locationsByRoad = new Map<string, string[]>();
  for (const [roadId, ids] of byRoad) locationsByRoad.set(roadId, ids);
  for (const roadIds of roadsByNode.values()) {
    const locationIds = new Set<string>();
    for (const roadId of roadIds) {
      for (const id of locationsByRoad.get(roadId) ?? []) locationIds.add(id);
    }
    const list = [...locationIds];
    for (let i = 0; i < list.length; i += 1) {
      for (let j = i + 1; j < list.length; j += 1) connect(list[i]!, list[j]!);
    }
  }

  for (const line of world.transitLines) {
    const stops = [...new Set(line.stopIds)].filter((id) => adjacency.has(id));
    for (let i = 0; i < stops.length; i += 1) {
      for (let j = i + 1; j < stops.length; j += 1) connect(stops[i]!, stops[j]!);
    }
  }

  // Isolated locations still need a plausible local neighbourhood.
  for (const location of world.locations) {
    if ((adjacency.get(location.id)?.size ?? 0) > 0) continue;
    const nearest = world.locations
      .filter((candidate) => candidate.id !== location.id)
      .sort(
        (a, b) =>
          distanceSquared(location, a) - distanceSquared(location, b) ||
          a.id.localeCompare(b.id),
      )
      .slice(0, 2);
    for (const candidate of nearest) connect(location.id, candidate.id);
  }
  return adjacency;
}

/** BFS from seed locations, returning ids within `hops` edges (seeds = 0). */
export function reachableLocations(
  world: WorldDef,
  seedIds: readonly string[],
  hops: number,
  adjacency: Map<string, Set<string>> = buildLocationAdjacency(world),
): TopologyReach {
  const known = new Set(world.locations.map((location) => location.id));
  const seeds = [...new Set(seedIds)].filter((id) => known.has(id));
  const reached = new Map<string, number>();
  let frontier = seeds;
  for (let hop = 0; hop <= Math.max(0, hops); hop += 1) {
    const next: string[] = [];
    for (const id of frontier) {
      if (reached.has(id)) continue;
      reached.set(id, hop);
      if (hop === hops) continue;
      for (const neighbor of adjacency.get(id) ?? []) {
        if (!reached.has(neighbor)) next.push(neighbor);
      }
    }
    frontier = next;
  }
  const ids = world.locations
    .map((location) => location.id)
    .filter((id) => reached.has(id));
  return {
    ids,
    hops: Object.fromEntries(ids.map((id) => [id, reached.get(id)!])),
  };
}

/** Closest non-reachable locations, used as a bounded long-range allowance. */
export function nearestLocations(
  world: WorldDef,
  seedIds: readonly string[],
  count: number,
  exclude: ReadonlySet<string> = new Set(),
): string[] {
  if (count <= 0) return [];
  const seeds = world.locations.filter((location) => seedIds.includes(location.id));
  if (seeds.length === 0) return [];
  return world.locations
    .filter((location) => !exclude.has(location.id))
    .map((location) => ({
      id: location.id,
      distance: Math.min(...seeds.map((seed) => distanceSquared(seed, location))),
    }))
    .sort((a, b) => a.distance - b.distance || a.id.localeCompare(b.id))
    .slice(0, count)
    .map((entry) => entry.id);
}

/** Locations attached to a slot (for variant payload scoping). */
export function slotIdsForLocations(
  world: WorldDef,
  locationIds: readonly string[],
): string[] {
  const wanted = new Set(locationIds);
  return [
    ...new Set(
      world.locations
        .filter((location) => wanted.has(location.id) && location.slotId)
        .map((location) => location.slotId!),
    ),
  ];
}
