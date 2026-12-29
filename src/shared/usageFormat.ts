/**
 * Pure usage formatting shared by the frontend. Kept free of imports so it can
 * be used from any layer and tested in isolation.
 *
 * Usage strings always include exact token counts. The cost segment is emitted
 * only for a finite numeric cost, so callers can render "2,616 in / 10 out"
 * without a dangling "cost ?" label when the provider omitted pricing.
 */

export interface UsageInput {
  input_tokens?: unknown;
  output_tokens?: unknown;
  cost?: unknown;
}

const TOKEN_LOCALE = "en-US";

function finiteNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function formatTokenCount(value: unknown): string {
  const tokens = finiteNumber(value);
  if (tokens === undefined) return "?";
  return Math.round(tokens).toLocaleString(TOKEN_LOCALE);
}

function formatCost(cost: number): string {
  if (cost === 0) return "0";
  // Avoid rounding a tiny non-zero cost down to "0".
  if (Math.abs(cost) < 1e-8) return cost.toExponential(2).replace(/\.?0+e/, "e");
  return cost.toLocaleString(TOKEN_LOCALE, { maximumFractionDigits: 8 });
}

/** True when `usage.cost` is a finite number, including zero. */
export function usageHasCost(usage: UsageInput | null | undefined): boolean {
  return finiteNumber(usage?.cost) !== undefined;
}

/**
 * Format usage as `"2,616 in / 10 out"` or, when a finite cost exists,
 * `"2,616 in / 10 out · cost 0.001"`. Missing or non-finite token counts render
 * as `?`; no `undefined`, `NaN`, or cost label ever leaks into the text.
 */
export function formatUsage(usage: UsageInput | null | undefined): string {
  const tokens = `${formatTokenCount(usage?.input_tokens)} in / ${formatTokenCount(
    usage?.output_tokens,
  )} out`;
  const cost = finiteNumber(usage?.cost);
  return cost === undefined ? tokens : `${tokens} · cost ${formatCost(cost)}`;
}
