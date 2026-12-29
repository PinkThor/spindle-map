import type { VariantDef, WorldDef } from "./schema.ts";

export const CHOICE_OPTION_LIMIT = 250;
export const MACRO_TOP_K = 24;
export const ROOM_TOP_K = 24;
export const ANCHOR_TOP_K = 16;
export const ROOM_SHOW_ALL_LIMIT = 32;

export const MACRO_SENTINELS = ["__stay__", "__unmapped__"] as const;
export const ROOM_SENTINELS = ["__leave_building__", "__unmapped_room__"] as const;
export const PARENT_SENTINEL = "__room_root__";

export interface Candidate {
  id: string;
  text: string;
}

export interface PrefilterRequest {
  candidates: Candidate[];
  /** Optional precomputed embedding similarities keyed by candidate id. */
  scores?: Record<string, number>;
  /** Query text used for the lexical/trigram fallback. */
  query?: string;
  k: number;
  /** IDs that must survive pruning if possible, e.g. active location/room. */
  always?: string[];
  /** Synthetic choice keys that must survive pruning, e.g. __unmapped__. */
  sentinels?: string[];
  limit?: number;
}

export interface PrefilterResult {
  ids: string[];
  truncated: boolean;
}

export function trigramSimilarity(a: string, b: string): number {
  const normalize = (value: string) => value.trim().toLowerCase().replace(/\s+/g, " ");
  const left = ` ${normalize(a)} `;
  const right = ` ${normalize(b)} `;
  if (left === right) return 1;
  if (left.length < 3 || right.length < 3) return 0;
  const trigrams = (value: string): Map<string, number> => {
    const map = new Map<string, number>();
    for (let i = 0; i < value.length - 2; i += 1) {
      const key = value.slice(i, i + 3);
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return map;
  };
  const countsA = trigrams(left);
  const countsB = trigrams(right);
  let intersection = 0;
  for (const [key, count] of countsA) intersection += Math.min(count, countsB.get(key) ?? 0);
  const total = Math.max(1, left.length - 2) + Math.max(1, right.length - 2);
  return (2 * intersection) / total;
}

function rankIds(request: PrefilterRequest): string[] {
  const scores = new Map<string, number>();
  request.candidates.forEach((candidate, index) => {
    if (request.scores && candidate.id in request.scores) {
      scores.set(candidate.id, request.scores[candidate.id]!);
    } else if (request.query) {
      scores.set(candidate.id, trigramSimilarity(request.query, candidate.text));
    } else {
      scores.set(candidate.id, request.candidates.length - index);
    }
  });
  return [...request.candidates]
    .sort((a, b) => {
      const diff = (scores.get(b.id) ?? 0) - (scores.get(a.id) ?? 0);
      return diff || a.id.localeCompare(b.id);
    })
    .map((candidate) => candidate.id);
}

/**
 * Apply the hard choice-option guard. Sentinels are preserved first, then the
 * requested always-present IDs, then top-K ranked candidates. If the union
 * would exceed the hard limit, low-priority entries are dropped and the result
 * reports `truncated: true`. This keeps every emitted `choice` question valid
 * even for an oversized world.
 */
export function prefilter(request: PrefilterRequest): PrefilterResult {
  const limit = Math.min(request.limit ?? CHOICE_OPTION_LIMIT, CHOICE_OPTION_LIMIT);
  const sentinels = [...new Set(request.sentinels ?? [])];
  const always = [...new Set(request.always ?? [])];
  const ranked = rankIds(request);
  const topK = ranked.slice(0, request.k);
  const ordered = [
    ...sentinels,
    ...always,
    ...topK.filter((id) => !sentinels.includes(id) && !always.includes(id)),
  ];
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const id of ordered) {
    if (seen.has(id)) continue;
    seen.add(id);
    unique.push(id);
  }
  const truncated = unique.length > limit;
  return { ids: unique.slice(0, limit), truncated };
}

export function prefilterLocationOptions(
  world: WorldDef,
  options: {
    activeLocationId?: string;
    neighbors?: string[];
    scores?: Record<string, number>;
    query?: string;
    k?: number;
  } = {},
): PrefilterResult {
  const candidates = world.locations.map((location) => ({
    id: location.id,
    text: [location.name, location.category].filter(Boolean).join(" "),
  }));
  const always = [
    ...(options.activeLocationId ? [options.activeLocationId] : []),
    ...(options.neighbors ?? []),
  ];
  return prefilter({
    candidates,
    scores: options.scores,
    query: options.query,
    k: options.k ?? MACRO_TOP_K,
    always,
    sentinels: [...MACRO_SENTINELS],
  });
}

export function prefilterRoomOptions(
  variant: VariantDef,
  options: {
    activeRoomId?: string;
    adjacentRoomIds?: string[];
    scores?: Record<string, number>;
    query?: string;
    k?: number;
  } = {},
): PrefilterResult {
  const showAll = variant.rooms.length <= ROOM_SHOW_ALL_LIMIT;
  const candidates = variant.rooms.map((room) => ({
    id: room.id,
    text: [room.name, room.role].filter(Boolean).join(" "),
  }));
  return prefilter({
    candidates,
    scores: options.scores,
    query: options.query,
    // "All if <= 32" is represented by using the full list as the top K.
    k: showAll ? variant.rooms.length : options.k ?? ROOM_TOP_K,
    always: [
      ...(options.activeRoomId ? [options.activeRoomId] : []),
      ...(options.adjacentRoomIds ?? []),
    ],
    sentinels: [...ROOM_SENTINELS],
  });
}

export function prefilterParentOptions(
  variant: VariantDef,
  options: {
    roomId: string;
    activeRoomMainEntityIds: string[];
    activeSpeakerId?: string;
    scores?: Record<string, number>;
    query?: string;
    k?: number;
  },
): PrefilterResult {
  const anchors = variant.anchors
    .filter((anchor) => anchor.roomId === options.roomId)
    .map((anchor) => ({ id: anchor.id, text: `${anchor.label} ${anchor.semanticTag}` }));
  const always = [
    ...(options.activeSpeakerId ? [options.activeSpeakerId] : []),
    ...options.activeRoomMainEntityIds,
  ];
  return prefilter({
    candidates: anchors,
    scores: options.scores,
    query: options.query,
    k: options.k ?? ANCHOR_TOP_K,
    always,
    sentinels: [PARENT_SENTINEL],
  });
}
