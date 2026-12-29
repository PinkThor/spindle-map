/** Shared types for the sandboxed World Design Vision-Critique Lab. */

export type RootCauseTag = "SEMANTIC" | "GEOMETRY" | "RENDERER";

export interface WorldCriticViolation {
  code: string;
  severity: "error" | "warning";
  category: RootCauseTag;
  message: string;
  relatedIds?: string[];
}

export interface WorldCriticReport {
  archetypeId: string;
  preset: string;
  locationCount: number;
  range: [number, number];
  countInRange: boolean;
  countAccuracy: number;
  landmarkCount: number;
  districtCount: number;
  violations: WorldCriticViolation[];
  hardErrors: number;
  softWarnings: number;
  failureTags: string[];
  grounding: {
    score: number;
    factsReached: number;
    factsPossible: number;
    sampleLocationIds: string[];
    reachedFacts: string[];
    missingFacts: string[];
    promptExcerpt: string;
  };
}

export interface WorldJudgeAxes {
  believability: number;
  districtIdentity: number;
  streetTransitLegibility: number;
  landmarkProminence: number;
  narrowReadability: number;
}

export interface WorldJudgeViewport {
  axes: WorldJudgeAxes;
  overall: number;
  rootCauses: RootCauseTag[];
  failureTags: string[];
  notes: string;
}

export interface WorldJudgeReport {
  archetypeId: string;
  iteration: number;
  desktop: WorldJudgeViewport;
  narrow: WorldJudgeViewport;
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
