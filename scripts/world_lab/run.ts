/**
 * World Design Vision-Critique Lab orchestrator.
 * For each archetype: load generated world, run hard/soft critic, render
 * desktop+narrow via the real MacroRenderer, run DeepSeek 1214 vision judge,
 * and aggregate iteration metrics. LLM/vision calls are capped at 2 in flight
 * by endpoint.ts; this orchestrator uses at most 2 workers.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import type { WorldDef } from "../../src/core/schema.ts";
import {
  HELD_OUT_ARCHETYPES,
  TUNING_ARCHETYPES,
  type WorldArchetypeDef,
} from "./worldArchetypePriors.ts";
import { evaluateWorld } from "./worldCritic.ts";
import { judgeWorld } from "./judge.ts";
import { aggregateRuns, runOverall, type WorldRunRecord } from "./metrics.ts";
import type { WorldJudgeReport } from "./types.ts";

const BUN = `${process.env.HOME}/.bun/bin/bun`;

interface Args {
  iteration: number;
  outDir: string;
  worldsFrom: string;
  archetypes: string[];
  heldOut: boolean;
  skipExisting: boolean;
  force: boolean;
  onlyJudge: boolean;
  concurrency: number;
}

function parseArgs(argv: string[]): Args {
  const raw: Record<string, string | boolean> = {};
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]!;
    if (!arg.startsWith("--")) continue;
    const key = arg.slice(2);
    const next = argv[index + 1];
    if (next === undefined || next.startsWith("--")) raw[key] = true;
    else {
      raw[key] = next;
      index += 1;
    }
  }
  return {
    iteration: Number(raw["iteration"] ?? 0) || 0,
    outDir: String(raw["out-dir"] ?? "artifacts/world_lab/iter_00"),
    worldsFrom: String(raw["worlds-from"] ?? raw["out-dir"] ?? "artifacts/world_lab/iter_00"),
    archetypes: raw["archetypes"] ? String(raw["archetypes"]).split(",") : [],
    heldOut: Boolean(raw["held-out"]),
    skipExisting: Boolean(raw["skip-existing"]),
    force: Boolean(raw["force"]),
    onlyJudge: Boolean(raw["only-judge"]),
    concurrency: Math.max(1, Math.min(2, Number(raw["concurrency"] ?? 2) || 2)),
  };
}

function loadWorld(path: string): WorldDef | null {
  if (!existsSync(path)) return null;
  try {
    const parsed = JSON.parse(readFileSync(path, "utf8"));
    const world = parsed?.world ?? parsed;
    if (!world || !Array.isArray(world.locations)) return null;
    return world as WorldDef;
  } catch {
    return null;
  }
}

async function renderWorld(id: string, worldPath: string, iterationDir: string): Promise<{ desktopPng: string; narrowPng: string; ok: boolean; error?: string }> {
  const outDir = join(iterationDir, "png");
  mkdirSync(outDir, { recursive: true });
  const proc = Bun.spawn(
    [BUN, "scripts/world_lab/render.ts", "--world", worldPath, "--out-dir", outDir, "--name", id],
    { cwd: process.cwd(), stdout: "pipe", stderr: "pipe" },
  );
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  const desktopPng = join(outDir, `${id}_desktop.png`);
  const narrowPng = join(outDir, `${id}_narrow.png`);
  const ok = code === 0 && existsSync(desktopPng) && existsSync(narrowPng);
  if (!ok) console.error(`[render] ${id} failed (exit ${code}): ${stderr.slice(-400) || stdout.slice(-400)}`);
  return { desktopPng, narrowPng, ok, error: ok ? undefined : stderr.slice(-400) };
}

function emptyJudge(archetypeId: string, iteration: number, error: string): WorldJudgeReport {
  const axes = {
    believability: 0,
    districtIdentity: 0,
    streetTransitLegibility: 0,
    landmarkProminence: 0,
    narrowReadability: 0,
  };
  const viewport = { axes, overall: 0, rootCauses: [], failureTags: [], notes: "" };
  return {
    archetypeId,
    iteration,
    desktop: viewport,
    narrow: viewport,
    rootCauses: [],
    failureTags: [],
    raw: {
      model: "",
      usage: { input: 0, output: 0, total: 0 },
      latencyMs: 0,
      attempts: 0,
      retries: 0,
      parseOk: false,
      validationOk: false,
      error,
    },
  };
}

async function processArchetype(archetype: WorldArchetypeDef, args: Args, iterationDir: string, worldsDir: string): Promise<WorldRunRecord> {
  const worldPath = join(worldsDir, `${archetype.id}.world.json`);
  const world = loadWorld(worldPath);
  const genStatsPath = join(worldsDir, `${archetype.id}.genstats.json`);
  const generation = existsSync(genStatsPath)
    ? JSON.parse(readFileSync(genStatsPath, "utf8")).stats
    : {
        model: "",
        usage: { input: 0, output: 0, total: 0 },
        latencyMs: 0,
        attempts: 0,
        retries: 0,
        parseOk: false,
        validationOk: false,
        repairPasses: 0,
        error: "missing world",
      };
  if (!world) {
    const critic = evaluateWorld({ schemaVersion: 1, id: archetype.id, name: archetype.name, districts: [], locations: [], roads: [], transitLines: [], rivers: [], parks: [] }, archetype);
    const judge = emptyJudge(archetype.id, args.iteration, "missing world");
    return {
      archetypeId: archetype.id,
      preset: archetype.preset,
      iteration: args.iteration,
      worldPath,
      desktopPng: "",
      narrowPng: "",
      generation,
      critic,
      judge,
      hardFail: true,
      hardFailReasons: ["missing_world"],
    };
  }

  const critic = evaluateWorld(world, archetype);
  writeFileSync(join(iterationDir, `${archetype.id}.critic.json`), JSON.stringify(critic, null, 1));

  const render = args.onlyJudge
    ? {
        desktopPng: join(iterationDir, "png", `${archetype.id}_desktop.png`),
        narrowPng: join(iterationDir, "png", `${archetype.id}_narrow.png`),
        ok:
          existsSync(join(iterationDir, "png", `${archetype.id}_desktop.png`)) &&
          existsSync(join(iterationDir, "png", `${archetype.id}_narrow.png`)),
      }
    : await renderWorld(archetype.id, worldPath, iterationDir);

  const judgePath = join(iterationDir, `${archetype.id}.judge.json`);
  let judge: WorldJudgeReport;
  const previous = existsSync(judgePath) ? (JSON.parse(readFileSync(judgePath, "utf8")) as WorldJudgeReport) : null;
  if (!args.force && previous?.raw.parseOk && previous.raw.validationOk) {
    judge = previous;
  } else if (render.ok) {
    const judged = await judgeWorld({
      archetypeId: archetype.id,
      iteration: args.iteration,
      brief: archetype.brief,
      desktopPath: render.desktopPng,
      narrowPath: render.narrowPng,
    });
    judge = judged.report;
    writeFileSync(judgePath, JSON.stringify(judge, null, 1));
  } else {
    judge = emptyJudge(archetype.id, args.iteration, "render failed");
    writeFileSync(judgePath, JSON.stringify(judge, null, 1));
  }

  const reasons: string[] = [];
  if (critic.hardErrors > 0) reasons.push(`critic_hard_errors(${critic.hardErrors})`);
  if (!render.ok) reasons.push("render_failed");
  if (!judge.raw.parseOk || !judge.raw.validationOk) reasons.push("judge_invalid");
  return {
    archetypeId: archetype.id,
    preset: archetype.preset,
    iteration: args.iteration,
    worldPath,
    desktopPng: render.desktopPng,
    narrowPng: render.narrowPng,
    generation,
    critic,
    judge,
    hardFail: reasons.length > 0,
    hardFailReasons: reasons,
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const iterationDir = resolve(process.cwd(), args.outDir);
  const worldsDir = resolve(process.cwd(), args.worldsFrom);
  mkdirSync(iterationDir, { recursive: true });
  const list = args.archetypes.length
    ? args.archetypes.map((id) => {
        const found = [...TUNING_ARCHETYPES, ...HELD_OUT_ARCHETYPES].find((item) => item.id === id);
        if (!found) throw new Error(`Unknown archetype ${id}`);
        return found;
      })
    : args.heldOut
      ? [...TUNING_ARCHETYPES, ...HELD_OUT_ARCHETYPES]
      : TUNING_ARCHETYPES;

  const results: WorldRunRecord[] = new Array(list.length);
  const queue = list.map((archetype, index) => ({ archetype, index }));
  const worker = async () => {
    for (;;) {
      const item = queue.shift();
      if (!item) return;
      const started = Date.now();
      const run = await processArchetype(item.archetype, args, iterationDir, worldsDir);
      results[item.index] = run;
      writeFileSync(join(iterationDir, `${item.archetype.id}.result.json`), JSON.stringify(run, null, 1));
      console.log(
        `[${item.archetype.id}] overall=${runOverall(run.judge).toFixed(2)} desktop=${run.judge.desktop.overall} narrow=${run.judge.narrow.overall} hardErrors=${run.critic.hardErrors} soft=${run.critic.softWarnings} grounding=${run.critic.grounding.score} hardFail=${run.hardFail} (${run.hardFailReasons.join(",") || "-"}) ${((Date.now() - started) / 1000).toFixed(0)}s`,
      );
    }
  };
  await Promise.all(Array.from({ length: Math.min(args.concurrency, list.length) }, () => worker()));

  const metrics = aggregateRuns(results, args.iteration);
  writeFileSync(join(iterationDir, "runs.json"), JSON.stringify(results, null, 1));
  writeFileSync(join(iterationDir, "metrics.json"), JSON.stringify(metrics, null, 1));
  console.log(JSON.stringify(metrics, null, 1));
}

if (import.meta.main) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
