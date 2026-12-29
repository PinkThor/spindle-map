/**
 * User-facing Phase 2/3 settings. Kept in src/core so the backend validator
 * and the frontend form share one source of truth.
 */

import { DEFAULT_PROMPT_SCOPE, type PromptScope } from "./promptFormat.ts";

export const SETTINGS_SCHEMA_VERSION = 1 as const;

export const SETTINGS_LIMITS = Object.freeze({
  maxQuestionsPerBatch: { min: 8, max: 256, defaultValue: 64 },
  maxChoiceOptions: { min: 16, max: 250, defaultValue: 34 },
  generationTimeoutSeconds: { min: 30, max: 180, defaultValue: 120 },
});

export const AUTO_GENERATION_COOLDOWN_MS = 180_000;

export const THRESHOLD_DEFAULTS = Object.freeze({
  noulThreshold: 0.75,
  choiceProbThreshold: 0.65,
  choiceConfidenceThreshold: 0.5,
  unmappedProbThreshold: 0.85,
  embeddingMatchThreshold: 0.78,
});

/** Decision-driven room flags are deliberately stricter than ordinary nouls. */
export const ROOM_FLAG_MIN_THRESHOLD = 0.85;

export interface MapThresholds {
  noulThreshold: number;
  choiceProbThreshold: number;
  choiceConfidenceThreshold: number;
  unmappedProbThreshold: number;
  embeddingMatchThreshold: number;
}

export type FollowCameraMode = "featured_npc" | "pov" | "free";

/** Default follow-camera preference; additive optional setting. */
export const DEFAULT_FOLLOW_CAMERA: FollowCameraMode = "featured_npc";

export interface MapSettings {
  schemaVersion: typeof SETTINGS_SCHEMA_VERSION;
  /** Empty/absent means no generation connection is configured. */
  generationConnectionId?: string;
  /** Per-request timeout for generation calls, in whole seconds. */
  generationTimeoutSeconds: number;
  /** Empty means decision routing is disabled / manual. */
  decisionConnectionId: string;
  /** Empty means embeddings are disabled; lexical prefilter remains active. */
  embeddingConnectionId: string;
  promptScope: PromptScope;
  trackPersona: boolean;
  autoRouteOnTurn: boolean;
  /** Default-off [Spatial Map] "Just traversed" route line after same-floor moves. */
  injectMovePaths?: boolean;
  /** Decision-driven active-room flags. Off by default to avoid prose noise. */
  autoRouteRoomFlags: boolean;
  autoGenerateUnmapped: boolean;
  /** Preferred camera follow target; absent means 'featured_npc'. */
  followCameraDefault?: FollowCameraMode;
  maxQuestionsPerBatch: number;
  maxChoiceOptions: number;
  thresholds: MapThresholds;
}

export const DEFAULT_MAP_SETTINGS: MapSettings = Object.freeze({
  schemaVersion: SETTINGS_SCHEMA_VERSION,
  generationConnectionId: "",
  generationTimeoutSeconds: SETTINGS_LIMITS.generationTimeoutSeconds.defaultValue,
  decisionConnectionId: "",
  embeddingConnectionId: "",
  promptScope: DEFAULT_PROMPT_SCOPE,
  trackPersona: true,
  autoRouteOnTurn: true,
  injectMovePaths: false,
  autoRouteRoomFlags: false,
  autoGenerateUnmapped: false,
  followCameraDefault: DEFAULT_FOLLOW_CAMERA,
  maxQuestionsPerBatch: SETTINGS_LIMITS.maxQuestionsPerBatch.defaultValue,
  maxChoiceOptions: SETTINGS_LIMITS.maxChoiceOptions.defaultValue,
  thresholds: { ...THRESHOLD_DEFAULTS },
}) as MapSettings;

function optionalString(value: unknown): string {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  return trimmed.slice(0, 200);
}

function bool(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

export function clampInteger(value: unknown, min: number, max: number, fallback: number): number {
  const number =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim() !== ""
        ? Number(value)
        : Number.NaN;
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, Math.round(number)));
}

export function clampThreshold(value: unknown, fallback: number): number {
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(1, Math.max(0, Math.round(number * 1000) / 1000));
}

/**
 * Strictly normalize untrusted settings (disk or RPC) into a complete object.
 * Missing fields take defaults; invalid ranges are clamped, never rejected.
 */
export function normalizeSettings(input: unknown): MapSettings {
  const source =
    input && typeof input === "object" ? (input as Record<string, unknown>) : {};
  const rawThresholds =
    source.thresholds && typeof source.thresholds === "object"
      ? (source.thresholds as Record<string, unknown>)
      : {};
  const promptScope: PromptScope =
    source.promptScope === "pov_strict" ||
    source.promptScope === "pov_with_neighbors" ||
    source.promptScope === "scene_omniscient" ||
    // Legacy setting values stay valid and are resolved by promptFormat.
    source.promptScope === "pov_scoped" ||
    source.promptScope === "omniscient_dm"
      ? (source.promptScope as PromptScope)
      : DEFAULT_PROMPT_SCOPE;
  return {
    schemaVersion: SETTINGS_SCHEMA_VERSION,
    generationConnectionId: optionalString(source.generationConnectionId),
    generationTimeoutSeconds: clampInteger(
      source.generationTimeoutSeconds,
      SETTINGS_LIMITS.generationTimeoutSeconds.min,
      SETTINGS_LIMITS.generationTimeoutSeconds.max,
      SETTINGS_LIMITS.generationTimeoutSeconds.defaultValue,
    ),
    decisionConnectionId: optionalString(source.decisionConnectionId),
    embeddingConnectionId: optionalString(source.embeddingConnectionId),
    promptScope,
    trackPersona: bool(source.trackPersona, DEFAULT_MAP_SETTINGS.trackPersona),
    autoRouteOnTurn: bool(source.autoRouteOnTurn, DEFAULT_MAP_SETTINGS.autoRouteOnTurn),
    injectMovePaths: bool(source.injectMovePaths, false),
    autoRouteRoomFlags: bool(
      source.autoRouteRoomFlags,
      DEFAULT_MAP_SETTINGS.autoRouteRoomFlags,
    ),
    autoGenerateUnmapped: bool(
      source.autoGenerateUnmapped,
      DEFAULT_MAP_SETTINGS.autoGenerateUnmapped,
    ),
    followCameraDefault:
      source.followCameraDefault === "featured_npc" ||
      source.followCameraDefault === "pov" ||
      source.followCameraDefault === "free"
        ? (source.followCameraDefault as FollowCameraMode)
        : DEFAULT_FOLLOW_CAMERA,
    maxQuestionsPerBatch: clampInteger(
      source.maxQuestionsPerBatch,
      SETTINGS_LIMITS.maxQuestionsPerBatch.min,
      SETTINGS_LIMITS.maxQuestionsPerBatch.max,
      SETTINGS_LIMITS.maxQuestionsPerBatch.defaultValue,
    ),
    maxChoiceOptions: clampInteger(
      source.maxChoiceOptions,
      SETTINGS_LIMITS.maxChoiceOptions.min,
      SETTINGS_LIMITS.maxChoiceOptions.max,
      SETTINGS_LIMITS.maxChoiceOptions.defaultValue,
    ),
    thresholds: {
      noulThreshold: clampThreshold(
        rawThresholds.noulThreshold,
        THRESHOLD_DEFAULTS.noulThreshold,
      ),
      choiceProbThreshold: clampThreshold(
        rawThresholds.choiceProbThreshold,
        THRESHOLD_DEFAULTS.choiceProbThreshold,
      ),
      choiceConfidenceThreshold: clampThreshold(
        rawThresholds.choiceConfidenceThreshold,
        THRESHOLD_DEFAULTS.choiceConfidenceThreshold,
      ),
      unmappedProbThreshold: clampThreshold(
        rawThresholds.unmappedProbThreshold,
        THRESHOLD_DEFAULTS.unmappedProbThreshold,
      ),
      embeddingMatchThreshold: clampThreshold(
        rawThresholds.embeddingMatchThreshold,
        THRESHOLD_DEFAULTS.embeddingMatchThreshold,
      ),
    },
  };
}

export function roomFlagThreshold(settings: MapSettings): number {
  return Math.max(settings.thresholds.noulThreshold, ROOM_FLAG_MIN_THRESHOLD);
}

/**
 * Unmapped auto-generation stays opt-in and fires at most once per chat per
 * three minutes. This pure guard is shared by the worker and tests.
 */
export function autoGenerationAllowed(
  settings: MapSettings,
  lastAutoAt: number | undefined,
  now = Date.now(),
): boolean {
  if (!settings.autoGenerateUnmapped) return false;
  if (lastAutoAt === undefined) return true;
  return now - lastAutoAt >= AUTO_GENERATION_COOLDOWN_MS;
}
