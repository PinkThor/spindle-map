/** Scorecard aggregation for the World Design Vision-Critique Lab. */
import type { WorldCriticReport, WorldJudgeReport } from "./types.ts";

export interface WorldRunRecord {
  archetypeId: string;
  preset: string;
  iteration: number;
  worldPath: string;
  desktopPng: string;
  narrowPng: string;
  generation: {
    model: string;
    usage: { input: number; output: number; total: number };
    latencyMs: number;
    attempts: number;
    retries: number;
    parseOk: boolean;
    validationOk: boolean;
    repairPasses: number;
    error?: string;
  };
  critic: WorldCriticReport;
  judge: WorldJudgeReport;
  hardFail: boolean;
  hardFailReasons: string[];
  judgeRawPath?: string;
}

export interface WorldIterationMetrics {
  iteration: number;
  archetypes: number;
  medianScore: number;
  p10Score: number;
  minScore: number;
  maxScore: number;
  desktopScore: number;
  narrowScore: number;
  hardErrorCount: number;
  softWarningCount: number;
  hardFailRate: number;
  hardFailWorlds: number;
  locationCountAccuracy: number;
  interiorGroundingScore: number;
  interiorGroundingFactsReached: number;
  interiorGroundingFactsPossible: number;
  avgTokens: number;
  avgGenInputTokens: number;
  avgGenOutputTokens: number;
  avgJudgeInputTokens: number;
  avgJudgeOutputTokens: number;
  avgTokensPerGeneration: number;
  avgLatencySec: number;
  avgGenLatencySec: number;
  avgJudgeLatencySec: number;
  retryRate: number;
  retryPct: number;
  judgeValidRate: number;
  rootCauseCounts: Record<string, number>;
  failureTagCounts: Record<string, number>;
  scores: Array<{ archetypeId: string; overall: number; desktop: number; narrow: number; hardErrors: number; softWarnings: number; grounding: number; countAccuracy: number }>;
}

export function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = (sorted.length - 1) * p;
  const lower = Math.floor(index);
  const upper = Math.ceil(index);
  if (lower === upper) return sorted[lower]!;
  const weight = index - lower;
  return sorted[lower]! * (1 - weight) + sorted[upper]! * weight;
}

export function median(values: number[]): number {
  return percentile(values, 0.5);
}

export function runOverall(judge: WorldJudgeReport): number {
  const desktop = judge.desktop.overall;
  const narrow = judge.narrow.overall;
  if (!Number.isFinite(desktop) && !Number.isFinite(narrow)) return 0;
  if (!Number.isFinite(desktop)) return narrow;
  if (!Number.isFinite(narrow)) return desktop;
  return (desktop + narrow) / 2;
}

export function aggregateRuns(runs: WorldRunRecord[], iteration: number): WorldIterationMetrics {
  const scoredRuns = runs.filter((run) => run.judge.raw.parseOk && run.judge.raw.validationOk);
  const overalls = scoredRuns.map((run) => runOverall(run.judge));
  const desktop = scoredRuns.map((run) => run.judge.desktop.overall);
  const narrow = scoredRuns.map((run) => run.judge.narrow.overall);
  const mean = (values: number[]) =>
    values.length === 0 ? 0 : values.reduce((a, b) => a + b, 0) / values.length;

  let genInput = 0;
  let genOutput = 0;
  let genLatency = 0;
  let genAttempts = 0;
  let genRetries = 0;
  let judgeInput = 0;
  let judgeOutput = 0;
  let judgeLatency = 0;
  let judgeAttempts = 0;
  let judgeRetries = 0;
  const rootCauseCounts: Record<string, number> = { SEMANTIC: 0, GEOMETRY: 0, RENDERER: 0 };
  const failureTagCounts: Record<string, number> = {};
  let hardErrorCount = 0;
  let softWarningCount = 0;
  let groundingScore = 0;
  let groundingReached = 0;
  let groundingPossible = 0;
  let countAccuracy = 0;

  for (const run of runs) {
    hardErrorCount += run.critic.hardErrors;
    softWarningCount += run.critic.softWarnings;
    groundingScore += run.critic.grounding.score;
    groundingReached += run.critic.grounding.factsReached;
    groundingPossible += run.critic.grounding.factsPossible;
    countAccuracy += run.critic.countAccuracy;
    for (const tag of run.judge.rootCauses) rootCauseCounts[tag] = (rootCauseCounts[tag] ?? 0) + 1;
    for (const tag of run.judge.failureTags) failureTagCounts[tag] = (failureTagCounts[tag] ?? 0) + 1;
    for (const tag of run.critic.failureTags) failureTagCounts[tag] = (failureTagCounts[tag] ?? 0) + 1;
    genInput += run.generation.usage.input;
    genOutput += run.generation.usage.output;
    genLatency += run.generation.latencyMs;
    genAttempts += run.generation.attempts;
    genRetries += run.generation.retries;
    judgeInput += run.judge.raw.usage.input;
    judgeOutput += run.judge.raw.usage.output;
    judgeLatency += run.judge.raw.latencyMs;
    judgeAttempts += run.judge.raw.attempts;
    judgeRetries += run.judge.raw.retries;
  }
  const n = runs.length || 1;
  const validCount = scoredRuns.length || 1;
  const totalAttempts = genAttempts + judgeAttempts || 1;
  const retryRate = (genRetries + judgeRetries) / totalAttempts;

  return {
    iteration,
    archetypes: runs.length,
    medianScore: Number(median(overalls).toFixed(3)),
    p10Score: Number(percentile(overalls, 0.1).toFixed(3)),
    minScore: Number(Math.min(...(overalls.length ? overalls : [0])).toFixed(3)),
    maxScore: Number(Math.max(...(overalls.length ? overalls : [0])).toFixed(3)),
    desktopScore: Number(mean(desktop).toFixed(3)),
    narrowScore: Number(mean(narrow).toFixed(3)),
    hardErrorCount,
    softWarningCount,
    hardFailRate: Number((runs.filter((run) => run.hardFail).length / n).toFixed(3)),
    hardFailWorlds: runs.filter((run) => run.hardFail).length,
    locationCountAccuracy: Number((countAccuracy / n).toFixed(3)),
    interiorGroundingScore: Number((groundingScore / n).toFixed(3)),
    interiorGroundingFactsReached: groundingReached,
    interiorGroundingFactsPossible: groundingPossible,
    avgTokens: Math.round((genInput + genOutput + judgeInput + judgeOutput) / n),
    avgGenInputTokens: Math.round(genInput / n),
    avgGenOutputTokens: Math.round(genOutput / n),
    avgJudgeInputTokens: Math.round(judgeInput / n),
    avgJudgeOutputTokens: Math.round(judgeOutput / n),
    avgTokensPerGeneration: Math.round((genInput + genOutput) / n),
    avgLatencySec: Number(((genLatency + judgeLatency) / n / 1000).toFixed(2)),
    avgGenLatencySec: Number((genLatency / n / 1000).toFixed(2)),
    avgJudgeLatencySec: Number((judgeLatency / n / 1000).toFixed(2)),
    retryRate: Number(retryRate.toFixed(3)),
    retryPct: Number((retryRate * 100).toFixed(1)),
    judgeValidRate: Number((scoredRuns.length / n).toFixed(3)),
    rootCauseCounts,
    failureTagCounts,
    scores: runs.map((run) => ({
      archetypeId: run.archetypeId,
      overall: Number(runOverall(run.judge).toFixed(3)),
      desktop: run.judge.desktop.overall,
      narrow: run.judge.narrow.overall,
      hardErrors: run.critic.hardErrors,
      softWarnings: run.critic.softWarnings,
      grounding: run.critic.grounding.score,
      countAccuracy: run.critic.countAccuracy,
    })),
  };
}
