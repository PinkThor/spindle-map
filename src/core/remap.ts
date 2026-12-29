import { normalizedLabel } from "./geometry.ts";
import { entityDepth, subtreeHeight } from "./reducer.ts";
import {
  type AnchorDef,
  type ChatRuntimeState,
  type EntityDef,
  type RoomDef,
  type VariantDef,
  roomKey,
} from "./schema.ts";

export interface RemapOptions {
  slotId: string;
  oldVariant: VariantDef;
  newVariant: VariantDef;
  /** Optional cosine similarity between two labels, used when embeddings are active. */
  embeddingSimilarity?: (oldText: string, newText: string) => number | null;
  /** Minimum cosine similarity accepted by embedding matching (default 0.78). */
  embeddingThreshold?: number;
}

export interface RemapSummary {
  slotId: string;
  oldVariantId: string;
  newVariantId: string;
  entitiesRemapped: number;
  entitiesPromotedToRoot: number;
  roomsMatched: number;
  roomsFallback: number;
  anchorsMatched: number;
  anchorsFallback: number;
  flagsRemapped: number;
}

export interface RemapResult {
  state: ChatRuntimeState;
  summary: RemapSummary;
  roomMap: Record<string, string>;
  anchorMap: Record<string, string | null>;
}

const EMBEDDING_THRESHOLD = 0.78;

function normal(value: string): string {
  return normalizedLabel(value);
}

function newEntryRoom(variant: VariantDef): RoomDef | null {
  return (
    variant.rooms.find((room) => room.role === "entry") ??
    variant.rooms.find((room) => room.id === "entry") ??
    variant.rooms[0] ??
    null
  );
}

function scoreRoom(
  oldRoom: RoomDef,
  candidate: RoomDef,
  similarity?: number | null,
  threshold = EMBEDDING_THRESHOLD,
): number {
  let base = 0;
  if (similarity !== null && similarity !== undefined && similarity >= threshold) {
    base = 70 + 25 * similarity;
  } else if (oldRoom.role === candidate.role) {
    base = 40;
  }
  if (base === 0) return 0;
  let tie = 0;
  if (normal(oldRoom.name) === normal(candidate.name)) tie += 10;
  if (oldRoom.role === candidate.role) tie += 5;
  return base + tie;
}

function scoreAnchor(
  oldAnchor: AnchorDef,
  oldRoom: RoomDef | undefined,
  candidate: AnchorDef,
  candidateRoom: RoomDef | undefined,
  similarity?: number | null,
  threshold = EMBEDDING_THRESHOLD,
): number {
  let base = 0;
  if (normal(oldAnchor.semanticTag) === normal(candidate.semanticTag)) {
    base = 100;
  } else if (
    similarity !== null &&
    similarity !== undefined &&
    similarity >= threshold
  ) {
    base = 70 + 25 * similarity;
  }
  if (base === 0) return 0;
  let tie = 0;
  if (normal(oldAnchor.label) === normal(candidate.label)) tie += 10;
  if (oldRoom && candidateRoom && oldRoom.role === candidateRoom.role) tie += 5;
  return base + tie;
}

export function mapRooms(
  oldVariant: VariantDef,
  newVariant: VariantDef,
  similarity?: (oldText: string, newText: string) => number | null,
  threshold = EMBEDDING_THRESHOLD,
): { roomMap: Record<string, string>; matched: number; fallback: number } {
  const entry = newEntryRoom(newVariant);
  const roomMap: Record<string, string> = {};
  let matched = 0;
  let fallback = 0;
  for (const oldRoom of oldVariant.rooms) {
    let best: { room: RoomDef; score: number } | null = null;
    for (const candidate of newVariant.rooms) {
      const sim = similarity?.(oldRoom.name, candidate.name) ?? null;
      const score = scoreRoom(oldRoom, candidate, sim, threshold);
      if (score <= 0) continue;
      if (
        !best ||
        score > best.score ||
        (score === best.score && candidate.id.localeCompare(best.room.id) < 0)
      ) {
        best = { room: candidate, score };
      }
    }
    if (best) {
      roomMap[oldRoom.id] = best.room.id;
      matched += 1;
    } else {
      roomMap[oldRoom.id] = entry?.id ?? newVariant.rooms[0]?.id ?? oldRoom.id;
      fallback += 1;
    }
  }
  return { roomMap, matched, fallback };
}

export function mapAnchors(
  oldVariant: VariantDef,
  newVariant: VariantDef,
  similarity?: (oldText: string, newText: string) => number | null,
  threshold = EMBEDDING_THRESHOLD,
): { anchorMap: Record<string, string | null>; matched: number; fallback: number } {
  const anchorMap: Record<string, string | null> = {};
  let matched = 0;
  let fallback = 0;
  for (const oldAnchor of oldVariant.anchors) {
    const oldRoom = oldVariant.rooms.find((room) => room.id === oldAnchor.roomId);
    let best: { anchor: AnchorDef; score: number } | null = null;
    for (const candidate of newVariant.anchors) {
      const candidateRoom = newVariant.rooms.find((room) => room.id === candidate.roomId);
      const sim = similarity?.(oldAnchor.label, candidate.label) ?? null;
      const score = scoreAnchor(oldAnchor, oldRoom, candidate, candidateRoom, sim, threshold);
      if (score <= 0) continue;
      if (
        !best ||
        score > best.score ||
        (score === best.score && candidate.id.localeCompare(best.anchor.id) < 0)
      ) {
        best = { anchor: candidate, score };
      }
    }
    if (best) {
      anchorMap[oldAnchor.id] = best.anchor.id;
      matched += 1;
    } else {
      anchorMap[oldAnchor.id] = null;
      fallback += 1;
    }
  }
  return { anchorMap, matched, fallback };
}

function cloneState(state: ChatRuntimeState): ChatRuntimeState {
  return {
    schemaVersion: state.schemaVersion,
    chatId: state.chatId,
    worldId: state.worldId,
    activeVariants: { ...state.activeVariants },
    entities: Object.fromEntries(
      Object.entries(state.entities).map(([id, entity]) => [id, { ...entity }]),
    ),
    roomFlags: Object.fromEntries(
      Object.entries(state.roomFlags).map(([key, flags]) => [key, { ...flags }]),
    ),
  };
}

export function remapSlotState(
  state: ChatRuntimeState,
  options: RemapOptions,
): RemapResult {
  const { slotId, oldVariant, newVariant, embeddingSimilarity } = options;
  const threshold = options.embeddingThreshold ?? EMBEDDING_THRESHOLD;
  const roomResult = mapRooms(oldVariant, newVariant, embeddingSimilarity, threshold);
  const anchorResult = mapAnchors(oldVariant, newVariant, embeddingSimilarity, threshold);
  const entry = newEntryRoom(newVariant);
  const next = cloneState(state);
  let entitiesRemapped = 0;
  let entitiesPromotedToRoot = 0;

  const oldVariants = { [slotId]: oldVariant };
  const newVariants = { [slotId]: newVariant };
  const slotEntities = Object.values(state.entities)
    .filter((entity) => entity.slotId === slotId)
    .sort((a, b) => {
      const depthDifference =
        entityDepth(state, oldVariants, a.id) - entityDepth(state, oldVariants, b.id);
      return depthDifference || a.id.localeCompare(b.id);
    });

  for (const oldEntity of slotEntities) {
    const entity = next.entities[oldEntity.id]!;
    const fallbackRoom =
      roomResult.roomMap[oldEntity.roomId ?? ""] ??
      entry?.id ??
      oldEntity.roomId;
    delete entity.parentId;
    delete entity.relation;
    if (fallbackRoom) entity.roomId = fallbackRoom;
    else delete entity.roomId;
    entitiesRemapped += 1;
  }

  for (const oldEntity of slotEntities) {
    const entity = next.entities[oldEntity.id]!;
    const oldParent = oldEntity.parentId;
    let restored = false;
    if (oldParent) {
      const oldAnchor = oldVariant.anchors.find((anchor) => anchor.id === oldParent);
      if (oldAnchor) {
        const newAnchorId = anchorResult.anchorMap[oldAnchor.id];
        if (newAnchorId) {
          const newAnchor = newVariant.anchors.find((anchor) => anchor.id === newAnchorId);
          if (newAnchor) {
            entity.parentId = newAnchor.id;
            entity.relation = oldEntity.relation;
            entity.roomId = newAnchor.roomId;
            restored = true;
          }
        }
      } else {
        const newParent = next.entities[oldParent];
        if (newParent && oldEntity.relation) {
          entity.parentId = newParent.id;
          entity.relation = oldEntity.relation;
          if (newParent.roomId) entity.roomId = newParent.roomId;
          restored = true;
        }
      }
    }
    if (!restored) {
      delete entity.parentId;
      delete entity.relation;
      if (oldParent) entitiesPromotedToRoot += 1;
    }
  }

  // Guarantee the depth invariant after remapping. Any branch that became too
  // deep is promoted to its mapped room root rather than leaving bad data.
  let changed = true;
  while (changed) {
    changed = false;
    for (const entity of Object.values(next.entities)) {
      if (entity.slotId !== slotId) continue;
      if (!entity.parentId) continue;
      if (entityDepth(next, newVariants, entity.id) + subtreeHeight(next, entity.id) > 4) {
        delete entity.parentId;
        delete entity.relation;
        entitiesPromotedToRoot += 1;
        changed = true;
      }
    }
  }

  // Room flags follow the mapped room. When multiple old rooms collapse into
  // one new room, flags are OR-merged (the conservative choice for barriers).
  const flagsForSlot: Record<string, { locked: boolean; dark: boolean; broken: boolean }> = {};
  for (const [key, flags] of Object.entries(state.roomFlags)) {
    if (!key.startsWith(`${slotId}:`)) continue;
    const oldRoomId = key.slice(slotId.length + 1);
    const newRoomId = roomResult.roomMap[oldRoomId] ?? entry?.id;
    if (!newRoomId) continue;
    const targetKey = roomKey(slotId, newRoomId);
    const merged = flagsForSlot[targetKey] ?? { locked: false, dark: false, broken: false };
    merged.locked = merged.locked || flags.locked;
    merged.dark = merged.dark || flags.dark;
    merged.broken = merged.broken || flags.broken;
    flagsForSlot[targetKey] = merged;
  }
  for (const key of Object.keys(next.roomFlags)) {
    if (key.startsWith(`${slotId}:`)) delete next.roomFlags[key];
  }
  for (const [key, flags] of Object.entries(flagsForSlot)) {
    next.roomFlags[key] = flags;
  }

  next.activeVariants[slotId] = newVariant.id;

  return {
    state: next,
    summary: {
      slotId,
      oldVariantId: oldVariant.id,
      newVariantId: newVariant.id,
      entitiesRemapped,
      entitiesPromotedToRoot,
      roomsMatched: roomResult.matched,
      roomsFallback: roomResult.fallback,
      anchorsMatched: anchorResult.matched,
      anchorsFallback: anchorResult.fallback,
      flagsRemapped: Object.keys(flagsForSlot).length,
    },
    roomMap: roomResult.roomMap,
    anchorMap: anchorResult.anchorMap,
  };
}
