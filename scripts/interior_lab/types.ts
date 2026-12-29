/**
 * Shared types for the offline Interior Design Vision-Critique Lab.
 *
 * This is a sandbox-only harness: nothing here is bundled into the extension.
 */

export type ArchetypeGroup = "commercial" | "public" | "residential" | "heldout";

/** A single building brief in the lab matrix. */
export interface BriefDef {
  /** Stable short id, e.g. "office_floor". */
  id: string;
  /** Human title, e.g. "Modern office floor". */
  name: string;
  group: ArchetypeGroup;
  /** Held-out archetypes are never tuned against; only run at the end. */
  heldOut: boolean;
  /** Metadata used to seed the macro location for buildInteriorMessages(). */
  location: {
    name: string;
    category: "transit" | "residential" | "commercial" | "civic" | "leisure" | "industrial" | "park";
    kind: string;
    scale: "monumental" | "estate" | "large" | "medium" | "small";
    privacy: "public" | "semi_private" | "private_gated";
  };
  /** The natural-language brief handed to the generator. */
  brief: string;
  /** Optional explicit room/link list the brief insists on. */
  mustHaveRooms?: string[];
  /** Optional forbidden fixtures / rooms for the ontology critic. */
  expect?: {
    rooms?: string[];
    forbiddenRooms?: string[];
    requiredFixtures?: Record<string, string[]>;
  };
}

export type RootCauseTag = "SEMANTIC" | "GEOMETRY" | "RENDERER";

export type FailureTag =
  | "door_blocked"
  | "door_missing"
  | "floating_desk"
  | "furniture_overlap"
  | "room_overlap"
  | "disconnected_room"
  | "dead_space"
  | "absurd_aspect"
  | "missing_spine"
  | "stair_misaligned"
  | "stair_placement"
  | "window_on_interior_wall"
  | "wrong_fixture"
  | "missing_fixture"
  | "generic_box_grid"
  | "empty_room"
  | "label_overlap"
  | "narrow_unreadable"
  | "clipped_label"
  | "low_contrast"
  | "unfurnished"
  | "other";

export interface Violation {
  code: FailureTag;
  category: RootCauseTag;
  severity: "error" | "warning";
  /** Room/door/stair id involved, when known. */
  target?: string;
  message: string;
}

export interface CriticReport {
  archetypeId: string;
  /** 0..100 deterministic score; higher is healthier. */
  qualityScore: number;
  /** Hard structural errors (errors only); soft props never count here. */
  hardErrors: number;
  /** Soft missing-prop / advisory warnings (separate from hard errors). */
  softWarnings: number;
  /** True when no hard structural error remains; soft warnings do not fail it. */
  structurallyValid: boolean;
  /** 100 minus hard-error penalty only (missing props cannot sink this). */
  structuralScore: number;
  /** Penalty contributed by soft warnings, reported separately. */
  softPenalty: number;
  /** Failure codes present at severity "error" (structural). */
  hardFailureTags: FailureTag[];
  /** Failure codes present at severity "warning" (advisory / missing props). */
  softFailureTags: FailureTag[];
  violations: Violation[];
  /** Deduped failure codes present at any severity. */
  failureTags: FailureTag[];
  /** Deduped root-cause categories present at any severity. */
  categoryTags: RootCauseTag[];
  /** The handful of most severe flags (deduped failure codes, errors first). */
  p10Flags: string[];
  metrics: {
    rooms: number;
    floors: number;
    furniture: number;
    overlapPairs: number;
    blockedDoors: number;
    disconnnectedRooms: number;
    deadSpacePct: number;
    maxAspect: number;
    stairPairs: number;
    misalignedStairs: number;
    windowSeats: number;
    interiorWindows: number;
    emptyRooms: number;
  };
}

export interface JudgeAxisScores {
  zoning: number;
  circulation: number;
  furniture: number;
  scale: number;
  narrowLegibility: number;
  architecturalIdentity: number;
}

export interface JudgeReport {
  archetypeId: string;
  iteration: number;
  desktop: {
    axes: JudgeAxisScores;
    overall: number;
    rootCauses: RootCauseTag[];
    failureTags: string[];
    notes: string;
  };
  narrow: {
    legibility: number;
    overall: number;
    rootCauses: RootCauseTag[];
    failureTags: string[];
    notes: string;
  };
  /** Union of both viewports. */
  rootCauses: RootCauseTag[];
  failureTags: string[];
  raw: {
    model: string;
    usage: { input: number; output: number; total: number };
    latencyMs: number;
    attempts: number;
    retries: number;
    parseOk: boolean;
    validationOk: boolean;
    error?: string;
  };
}

export interface GenerationStats {
  model: string;
  usage: { input: number; output: number; total: number };
  latencyMs: number;
  attempts: number;
  retries: number;
  parseOk: boolean;
  validationOk: boolean;
  repairPasses: number;
  error?: string;
}

export interface ArchetypeRun {
  brief: BriefDef;
  iteration: number;
  variantPath: string;
  desktopPng: string;
  narrowPng: string;
  generation: GenerationStats;
  critic: CriticReport;
  judge: JudgeReport;
  hardFail: boolean;
  hardFailReasons: string[];
}

export interface IterationMetrics {
  iteration: number;
  archetypes: number;
  medianScore: number;
  p10Score: number;
  hardFailRate: number;
  desktopScore: number;
  narrowScore: number;
  avgTokens: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  avgLatencySec: number;
  retryRate: number;
  hardFails: Record<string, number>;
}
