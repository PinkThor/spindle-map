import {
  type AnchorDef,
  type ChatRuntimeState,
  type EntityDef,
  type EntityTier,
  type RoomFlags,
  type VariantDef,
  roomKey,
} from "./schema.ts";

export type ReducerErrorCode =
  | "ENTITY_NOT_FOUND"
  | "TARGET_NOT_FOUND"
  | "ROOM_NOT_FOUND"
  | "CYCLE_DETECTED"
  | "MAX_DEPTH_EXCEEDED"
  | "CROSS_SLOT_PARENT"
  | "INVALID_RELATION"
  | "SUPPORTING_CANNOT_NEST"
  | "HAS_CHILDREN"
  | "NOT_MAIN_ENSEMBLE";

export interface ReducerError {
  code: ReducerErrorCode;
  message: string;
  details?: Record<string, unknown>;
}

export interface MutationEnv {
  /** Active variants keyed by slotId. */
  variants: Record<string, VariantDef>;
  getLocationForSlot?: (slotId: string) => string | undefined;
}

export type MutationResult =
  | {
      ok: true;
      state: ChatRuntimeState;
      promoted?: { entityId: string; from: EntityTier; to: EntityTier };
      detached: string[];
      cascaded: string[];
    }
  | { ok: false; error: ReducerError };

export interface ReparentTarget {
  kind: "room_root" | "anchor" | "entity";
  id?: string;
  roomId?: string;
  slotId?: string;
}

const MAX_DEPTH = 4;
const CASCADE_RELATIONS = new Set(["held_by", "attached_to", "on"]);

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

export function findAnchor(
  variants: Record<string, VariantDef>,
  anchorId: string,
): { slotId: string; variant: VariantDef; anchor: AnchorDef } | null {
  for (const [slotId, variant] of Object.entries(variants)) {
    const anchor = variant.anchors.find((candidate) => candidate.id === anchorId);
    if (anchor) return { slotId, variant, anchor };
  }
  return null;
}

function findRoomInVariant(variant: VariantDef, roomId: string) {
  return variant.rooms.find((room) => room.id === roomId) ?? null;
}

export function childrenOf(state: ChatRuntimeState, parentId: string): EntityDef[] {
  return Object.values(state.entities).filter((entity) => entity.parentId === parentId);
}

export function isDescendant(
  state: ChatRuntimeState,
  candidateId: string,
  ancestorId: string,
): boolean {
  let current: EntityDef | undefined = state.entities[candidateId];
  const seen = new Set<string>();
  while (current?.parentId) {
    if (seen.has(current.parentId)) return false;
    seen.add(current.parentId);
    if (current.parentId === ancestorId) return true;
    current = state.entities[current.parentId];
  }
  return false;
}

/**
 * Depth is: room = 0, anchor = 1, entity attached to anchor = 2, entity at
 * room root = 1. Every containment edge adds one.
 */
export function entityDepth(
  state: ChatRuntimeState,
  variants: Record<string, VariantDef>,
  entityId: string,
  memo = new Map<string, number>(),
  stack = new Set<string>(),
): number {
  const cached = memo.get(entityId);
  if (cached !== undefined) return cached;
  const entity = state.entities[entityId];
  if (!entity) return 1;
  if (stack.has(entityId)) return 1;
  stack.add(entityId);
  let depth = 1;
  if (entity.parentId) {
    const parentEntity = state.entities[entity.parentId];
    if (parentEntity) {
      depth = 1 + entityDepth(state, variants, parentEntity.id, memo, stack);
    } else if (entity.slotId) {
      const anchor = findAnchor({ [entity.slotId]: variants[entity.slotId] }, entity.parentId);
      if (anchor) depth = 2;
      else depth = 1;
    }
  }
  stack.delete(entityId);
  memo.set(entityId, depth);
  return depth;
}

export function subtreeHeight(
  state: ChatRuntimeState,
  entityId: string,
  memo = new Map<string, number>(),
  stack = new Set<string>(),
): number {
  const cached = memo.get(entityId);
  if (cached !== undefined) return cached;
  if (stack.has(entityId)) return 0;
  stack.add(entityId);
  let height = 0;
  for (const child of childrenOf(state, entityId)) {
    height = Math.max(height, 1 + subtreeHeight(state, child.id, memo, stack));
  }
  stack.delete(entityId);
  memo.set(entityId, height);
  return height;
}

export function chainLengthFor(
  state: ChatRuntimeState,
  variants: Record<string, VariantDef>,
  entityId: string,
): number {
  return entityDepth(state, variants, entityId) + subtreeHeight(state, entityId);
}

function error(
  code: ReducerErrorCode,
  message: string,
  details?: Record<string, unknown>,
): MutationResult {
  return { ok: false, error: { code, message, details } };
}

export function setEntityParent(
  state: ChatRuntimeState,
  env: MutationEnv,
  entityId: string,
  target: ReparentTarget,
  relation?: EntityDef["relation"],
): MutationResult {
  const source = state.entities[entityId];
  if (!source) return error("ENTITY_NOT_FOUND", `Entity ${entityId} does not exist.`);
  if (source.tier !== "main_ensemble") {
    return error(
      "SUPPORTING_CANNOT_NEST",
      "Supporting NPCs are coarse-tracked and cannot hold containment relations. Promote the entity first.",
      { entityId },
    );
  }

  let targetSlotId: string;
  let targetRoomId: string;
  let targetDepth: number;
  let targetEntityId: string | undefined;
  let targetAnchorId: string | undefined;
  let resolvedRelation = relation;

  if (target.kind === "room_root") {
    targetSlotId = target.slotId ?? source.slotId ?? "";
    targetRoomId = target.roomId ?? "";
    const variant = env.variants[targetSlotId];
    if (!variant) {
      return error("TARGET_NOT_FOUND", `No active variant for slot ${targetSlotId}.`);
    }
    if (!findRoomInVariant(variant, targetRoomId)) {
      return error("ROOM_NOT_FOUND", `Room ${targetRoomId} is not in variant ${variant.id}.`);
    }
    targetDepth = 0;
    resolvedRelation = undefined;
  } else if (target.kind === "anchor") {
    if (!target.id) return error("TARGET_NOT_FOUND", "Anchor target is missing an id.");
    const found = findAnchor(env.variants, target.id);
    if (!found) return error("TARGET_NOT_FOUND", `Anchor ${target.id} does not exist.`);
    if (!resolvedRelation) {
      return error("INVALID_RELATION", "A relation is required when targeting an anchor.");
    }
    targetSlotId = found.slotId;
    targetRoomId = found.anchor.roomId;
    targetDepth = 1;
    targetAnchorId = found.anchor.id;
  } else {
    if (!target.id) return error("TARGET_NOT_FOUND", "Entity target is missing an id.");
    const targetEntity = state.entities[target.id];
    if (!targetEntity) return error("TARGET_NOT_FOUND", `Entity ${target.id} does not exist.`);
    if (targetEntity.id === entityId || isDescendant(state, targetEntity.id, entityId)) {
      return error("CYCLE_DETECTED", "A containment target cannot be the entity or one of its descendants.", {
        entityId,
        targetId: targetEntity.id,
      });
    }
    if (!resolvedRelation) {
      return error("INVALID_RELATION", "A relation is required when targeting an entity.");
    }
    if (!targetEntity.slotId || !targetEntity.roomId) {
      return error("TARGET_NOT_FOUND", "The target entity has no interior room to attach to.");
    }
    targetSlotId = targetEntity.slotId;
    targetRoomId = targetEntity.roomId;
    targetDepth = entityDepth(state, env.variants, targetEntity.id);
    targetEntityId = targetEntity.id;
  }

  if (target.kind !== "room_root" && targetSlotId !== source.slotId) {
    return error("CROSS_SLOT_PARENT", "A parent and child must belong to the same location slot.", {
      entityId,
      sourceSlotId: source.slotId,
      targetSlotId,
    });
  }

  if (targetDepth + 1 + subtreeHeight(state, entityId) > MAX_DEPTH) {
    return error("MAX_DEPTH_EXCEEDED", `The containment chain would exceed depth ${MAX_DEPTH}.`, {
      entityId,
      targetDepth,
      subtreeHeight: subtreeHeight(state, entityId),
      maxDepth: MAX_DEPTH,
    });
  }

  const next = cloneState(state);
  const moving = next.entities[entityId]!;
  const oldSlotId = moving.slotId;
  const oldRoomId = moving.roomId;
  const oldLocationId = moving.locationId;
  const changedPlace = oldSlotId !== targetSlotId || oldRoomId !== targetRoomId;

  moving.slotId = targetSlotId;
  moving.roomId = targetRoomId;
  if (target.kind === "room_root") {
    delete moving.parentId;
    delete moving.relation;
  } else {
    moving.parentId = targetEntityId ?? targetAnchorId;
    moving.relation = resolvedRelation;
  }
  const targetLocation = env.getLocationForSlot?.(targetSlotId);
  if (targetLocation && targetSlotId !== oldSlotId) moving.locationId = targetLocation;

  const detached: string[] = [];
  const cascaded: string[] = [];

  if (changedPlace && oldSlotId && oldRoomId) {
    const walk = (parentId: string, newSlotId: string, newRoomId: string) => {
      for (const child of childrenOf(next, parentId)) {
        const rel = child.relation;
        const cascades = rel !== undefined && CASCADE_RELATIONS.has(rel);
        if (cascades) {
          const childOldRoom = child.roomId;
          child.slotId = newSlotId;
          child.roomId = newRoomId;
          const location = env.getLocationForSlot?.(newSlotId);
          if (location) child.locationId = location;
          cascaded.push(child.id);
          walk(child.id, newSlotId, newRoomId);
          void childOldRoom;
        } else {
          const location = env.getLocationForSlot?.(oldSlotId) ?? oldLocationId;
          child.slotId = oldSlotId;
          child.roomId = oldRoomId;
          child.locationId = location;
          delete child.parentId;
          delete child.relation;
          detached.push(child.id);
        }
      }
    };
    walk(entityId, targetSlotId, targetRoomId);
  }

  let promoted: { entityId: string; from: EntityTier; to: EntityTier } | undefined;
  if (targetEntityId) {
    const parent = next.entities[targetEntityId]!;
    if (parent.tier === "supporting_npc" && moving.tier === "main_ensemble") {
      parent.tier = "main_ensemble";
      parent.archived = false;
      parent.promotedByRelation = true;
      promoted = { entityId: parent.id, from: "supporting_npc", to: "main_ensemble" };
    }
  }

  return { ok: true, state: next, detached, cascaded, promoted };
}

export function promoteEntity(state: ChatRuntimeState, entityId: string): MutationResult {
  const entity = state.entities[entityId];
  if (!entity) return error("ENTITY_NOT_FOUND", `Entity ${entityId} does not exist.`);
  const next = cloneState(state);
  const target = next.entities[entityId]!;
  target.tier = "main_ensemble";
  target.archived = false;
  target.promotedByRelation = false;
  return { ok: true, state: next, detached: [], cascaded: [] };
}

export function demoteEntity(state: ChatRuntimeState, entityId: string): MutationResult {
  const entity = state.entities[entityId];
  if (!entity) return error("ENTITY_NOT_FOUND", `Entity ${entityId} does not exist.`);
  if (entity.tier !== "main_ensemble") {
    return error("NOT_MAIN_ENSEMBLE", "Only main-ensemble entities can be demoted.");
  }
  if (childrenOf(state, entityId).length > 0) {
    return error("HAS_CHILDREN", "Re-parent or remove the entity's children before demoting it.");
  }
  const next = cloneState(state);
  const target = next.entities[entityId]!;
  target.tier = "supporting_npc";
  target.promotedByRelation = false;
  delete target.parentId;
  delete target.relation;
  return { ok: true, state: next, detached: [], cascaded: [] };
}

export function setEntityName(
  state: ChatRuntimeState,
  entityId: string,
  name: string,
): MutationResult {
  if (!state.entities[entityId]) return error("ENTITY_NOT_FOUND", `Entity ${entityId} does not exist.`);
  const trimmed = name.trim();
  if (!trimmed) return error("INVALID_RELATION", "A name cannot be empty.");
  const next = cloneState(state);
  next.entities[entityId]!.name = trimmed;
  return { ok: true, state: next, detached: [], cascaded: [] };
}

export function deleteEntity(state: ChatRuntimeState, entityId: string): MutationResult {
  const entity = state.entities[entityId];
  if (!entity) return error("ENTITY_NOT_FOUND", `Entity ${entityId} does not exist.`);
  const next = cloneState(state);
  const children = childrenOf(next, entityId);
  for (const child of children) {
    const reference = next.entities[child.id]!;
    delete reference.parentId;
    delete reference.relation;
    if (entity.slotId && entity.roomId) {
      reference.slotId = entity.slotId;
      reference.roomId = entity.roomId;
    }
  }
  delete next.entities[entityId];
  return { ok: true, state: next, detached: children.map((child) => child.id), cascaded: [] };
}

export function setRoomFlags(
  state: ChatRuntimeState,
  slotId: string,
  roomId: string,
  patch: Partial<RoomFlags>,
): MutationResult {
  const key = roomKey(slotId, roomId);
  const current = state.roomFlags[key] ?? { locked: false, dark: false, broken: false };
  const next = cloneState(state);
  next.roomFlags[key] = {
    locked: patch.locked ?? current.locked,
    dark: patch.dark ?? current.dark,
    broken: patch.broken ?? current.broken,
  };
  return { ok: true, state: next, detached: [], cascaded: [] };
}

export function archiveSupportingAtLocation(
  state: ChatRuntimeState,
  locationId: string,
): MutationResult {
  const hasMain = Object.values(state.entities).some(
    (entity) => entity.locationId === locationId && entity.tier === "main_ensemble" && !entity.archived,
  );
  if (hasMain) return { ok: true, state: cloneState(state), detached: [], cascaded: [] };
  const next = cloneState(state);
  for (const entity of Object.values(next.entities)) {
    if (
      entity.locationId === locationId &&
      entity.tier === "supporting_npc" &&
      !entity.archived
    ) {
      entity.archived = true;
    }
  }
  return { ok: true, state: next, detached: [], cascaded: [] };
}

export function entityEntityDepth(
  state: ChatRuntimeState,
  variants: Record<string, VariantDef>,
  entityId: string,
): number {
  return entityDepth(state, variants, entityId);
}

export const REDUCER_MAX_DEPTH = MAX_DEPTH;
