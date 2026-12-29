/**
 * Static-topology pruning telemetry. Pure and additive: the same numbers are
 * persisted on SyncReport and shown in the decision diagnostics overlay.
 */
export interface DecisionPayloadStats {
  /** BFS hop radius used when scoping the payload. */
  hops: number;
  locationsSent: number;
  locationsTotal: number;
  entitiesSent: number;
  entitiesTotal: number;
  slotsSent: number;
  slotsTotal: number;
  /** Serialized chars of the state actually sent (after the budget fit). */
  stateChars: number;
  /** Serialized chars of the unscoped compact state for the same turn. */
  fullStateChars: number;
  estimatedStateTokens: number;
  estimatedFullStateTokens: number;
  /** "host" when spindle.tokens.countText was available, else "approx". */
  tokenSource: "host" | "approx";
}

/** Cheap deterministic char/4 fallback used when the host has no counter. */
export function approximateTokens(chars: number): number {
  return Math.max(0, Math.ceil(chars / 4));
}

export function stateChars(value: unknown): number {
  try {
    return JSON.stringify(value)?.length ?? 0;
  } catch {
    return 0;
  }
}

export function buildPayloadStats(input: {
  hops: number;
  sent: unknown;
  full: unknown;
  locationsSent: number;
  locationsTotal: number;
  entitiesSent: number;
  entitiesTotal: number;
  slotsSent: number;
  slotsTotal: number;
  estimatedStateTokens?: number;
  estimatedFullStateTokens?: number;
  tokenSource?: "host" | "approx";
}): DecisionPayloadStats {
  const sentChars = stateChars(input.sent);
  const fullChars = stateChars(input.full);
  return {
    hops: input.hops,
    locationsSent: input.locationsSent,
    locationsTotal: input.locationsTotal,
    entitiesSent: input.entitiesSent,
    entitiesTotal: input.entitiesTotal,
    slotsSent: input.slotsSent,
    slotsTotal: input.slotsTotal,
    stateChars: sentChars,
    fullStateChars: fullChars,
    estimatedStateTokens:
      input.estimatedStateTokens ?? approximateTokens(sentChars),
    estimatedFullStateTokens:
      input.estimatedFullStateTokens ?? approximateTokens(fullChars),
    tokenSource: input.tokenSource ?? "approx",
  };
}
