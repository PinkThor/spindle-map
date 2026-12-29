/**
 * Helpers for stamping `lastMoveTrace` on entities and keeping transit state
 * consistent across cascaded moves. Pure; mutates the cloned state it is given.
 */
import type {
  ChatRuntimeState,
  EntityDef,
  InTransitState,
  MoveReason,
  MoveTrace,
} from "./schema.ts";

export interface MoveDisposition {
  reason: MoveReason;
  matchedAlias?: string;
  confidence?: number;
  sourceText?: string;
}

export interface MoveTraceContext {
  turnIndex?: number;
  sourceText?: string;
  /** Pipeline that produced the move; omitted for transit/legacy stamps. */
  source?: "auto" | "manual";
  /** Pre-move runtime state; supplies each entity's own origin. */
  before?: ChatRuntimeState;
}

export function entityPlace(entity: EntityDef | undefined): string {
  if (!entity) return "";
  return `${entity.locationId}|${entity.slotId ?? ""}|${entity.roomId ?? ""}`;
}

export function placeChanged(
  before: EntityDef | undefined,
  after: EntityDef | undefined,
): boolean {
  return entityPlace(before) !== entityPlace(after);
}

/** Stamp one entity; only used after its place actually changed. */
export function stampMoveTrace(
  state: ChatRuntimeState,
  entityId: string,
  disposition: MoveDisposition,
  context: MoveTraceContext = {},
): void {
  const entity = state.entities[entityId];
  if (!entity) return;
  const origin = context.before?.entities[entityId];
  const fromVariantId = origin?.slotId
    ? context.before?.activeVariants[origin.slotId]
    : undefined;
  const toVariantId = entity.slotId
    ? state.activeVariants[entity.slotId]
    : undefined;
  const trace: MoveTrace = {
    reason: disposition.reason,
    ...(disposition.matchedAlias ? { matchedAlias: disposition.matchedAlias } : {}),
    ...(disposition.confidence !== undefined
      ? { confidence: Math.max(0, Math.min(1, disposition.confidence)) }
      : {}),
    ...(context.turnIndex !== undefined ? { turnIndex: context.turnIndex } : {}),
    ...(disposition.sourceText ?? context.sourceText
      ? { sourceText: (disposition.sourceText ?? context.sourceText ?? "").slice(0, 240) }
      : {}),
    ...(origin
      ? {
          fromLocationId: origin.locationId,
          ...(fromVariantId ? { fromVariantId } : {}),
          ...(origin.roomId ? { fromRoomId: origin.roomId } : {}),
        }
      : {}),
    ...(toVariantId ? { toVariantId } : {}),
    ...(entity.roomId ? { toRoomId: entity.roomId } : {}),
    ...(context.source ? { source: context.source } : {}),
  };
  entity.lastMoveTrace = trace;
  // Any physical move leaves transit; a transit disposition keeps it explicit.
  if (disposition.reason !== "in_transit") delete entity.inTransit;
}

/**
 * After a parent moves, cascade traces onto every entity whose place changed
 * in the same operation (children carried along or detached).
 */
export function stampCascadeTraces(
  before: ChatRuntimeState,
  after: ChatRuntimeState,
  primaryEntityId: string,
  disposition: MoveDisposition,
  context: MoveTraceContext = {},
): void {
  for (const entity of Object.values(after.entities)) {
    if (entity.id === primaryEntityId) continue;
    if (!placeChanged(before.entities[entity.id], entity)) continue;
    stampMoveTrace(after, entity.id, disposition, { ...context, before });
  }
}

/** Every entity whose place changed gets a manual trace; used by RPC moves. */
export function stampManualMoves(
  before: ChatRuntimeState,
  after: ChatRuntimeState,
  context: MoveTraceContext = {},
): string[] {
  const touched: string[] = [];
  for (const entity of Object.values(after.entities)) {
    if (!placeChanged(before.entities[entity.id], entity)) continue;
    stampMoveTrace(
      after,
      entity.id,
      { reason: "manual", confidence: 1 },
      { ...context, before, source: "manual" },
    );
    touched.push(entity.id);
  }
  return touched;
}

/** Clear layout-swap provenance so a remap never looks like narrative travel. */
export function clearMoveTraces(
  before: ChatRuntimeState,
  after: ChatRuntimeState,
): void {
  for (const entity of Object.values(after.entities)) {
    if (!placeChanged(before.entities[entity.id], entity)) continue;
    delete entity.lastMoveTrace;
    delete entity.inTransit;
  }
}

/** Apply in-transit state to one entity, remembering where it left from. */
export function stampInTransit(
  state: ChatRuntimeState,
  entityId: string,
  transit: InTransitState,
  context: { turnIndex?: number; sourceText?: string } = {},
): void {
  const entity = state.entities[entityId];
  if (!entity) return;
  entity.inTransit = { ...transit };
  entity.lastMoveTrace = {
    reason: "in_transit",
    confidence: 1,
    ...(context.turnIndex !== undefined ? { turnIndex: context.turnIndex } : {}),
    ...(context.sourceText ? { sourceText: context.sourceText.slice(0, 240) } : {}),
  };
}

/** A real move into transit.toLocationId clears the transit marker. */
export function settleTransit(entityId: string, state: ChatRuntimeState): void {
  delete state.entities[entityId]?.inTransit;
}
