/**
 * World Design Vision-Critique Lab — generate one WorldDef per archetype
 * through the real buildWorldMessages() / generatedWorldValidator() path.
 * API keys are resolved at runtime by endpoint.ts and never written.
 */
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import {
  buildWorldMessages,
  generatedWorldValidator,
  requestValidatedJson,
} from "../../src/backend/ai/generator.ts";
import type { WorldDef } from "../../src/core/schema.ts";
import {
  HELD_OUT_ARCHETYPES,
  TUNING_ARCHETYPES,
  WORLD_PRESET_RANGES,
  type WorldArchetypeDef,
} from "./worldArchetypePriors.ts";
import { chatCompletion, GENERATION_MODEL } from "./endpoint.ts";
import { composeWorld } from "./worldGeometry.ts";

export interface WorldGenerationStats {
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

export interface GenerateWorldOutcome {
  archetype: WorldArchetypeDef;
  world?: WorldDef;
  stats: WorldGenerationStats;
  worldPath?: string;
  promptPath?: string;
  rawPath?: string;
  errors: string[];
  geometryReport?: { applied: string[]; notes: string[] };
}

export function buildLabWorldMessages(archetype: WorldArchetypeDef): any[] {
  const [min, max] = WORD_PRESET_SAFE(archetype);
  const brief = [
    archetype.brief,
    `Setting name: ${archetype.name}.`,
    `Architectural language: ${archetype.archStyle}.`,
    `Scale preset: ${archetype.preset} (${min}-${max} mapped locations, at least ${archetype.landmarkMin} landmarks).`,
  ].join("\n\n");
  // The third argument is ignored by the baseline generator; the semantic
  // iteration consumes it to select an explicit preset range.
  return (buildWorldMessages as any)(brief, "", {
    preset: archetype.preset,
    landmarkMin: archetype.landmarkMin,
  }) as any[];
}

function WORD_PRESET_SAFE(archetype: WorldArchetypeDef): [number, number] {
  return WORLD_PRESET_RANGES[archetype.preset] ?? archetype.range;
}

export async function generateWorld(
  archetype: WorldArchetypeDef,
  outDir: string,
  options: { maxTokens?: number; temperature?: number; timeoutMs?: number } = {},
): Promise<GenerateWorldOutcome> {
  mkdirSync(outDir, { recursive: true });
  const messages = buildLabWorldMessages(archetype);
  const promptPath = join(outDir, `${archetype.id}.prompt.json`);
  writeFileSync(promptPath, JSON.stringify({ archetype, messages }, null, 1));

  let input = 0;
  let output = 0;
  let latency = 0;
  let retries = 0;
  let model = GENERATION_MODEL;
  let lastError = "";
  const attemptErrors: string[][] = [];

  const result = await requestValidatedJson({
    call: async (msgs) => {
      const response = await chatCompletion(
        msgs.map((message) => ({
          role: message.role as "system" | "user" | "assistant",
          content: message.content,
        })),
        {
          maxTokens: options.maxTokens ?? 14000,
          temperature: options.temperature ?? 0.65,
          timeoutMs: options.timeoutMs ?? 240_000,
          maxAttempts: 2,
          reasoningEffort: "none",
          model: GENERATION_MODEL,
        },
      );
      input += response.usage.input;
      output += response.usage.output;
      latency += response.latencyMs;
      retries += response.retries;
      model = response.model || model;
      if (response.error) lastError = response.error;
      return {
        content: response.content,
        finishReason: response.finishReason,
        usage: { inputTokens: response.usage.input, outputTokens: response.usage.output },
      };
    },
    initialMessages: messages as any,
    validate: (raw: unknown) => {
      const checked = generatedWorldValidator(raw);
      if (!checked.ok) {
        attemptErrors.push(checked.errors.slice(0, 8));
        console.error(`[validate] ${archetype.id}: ${checked.errors.slice(0, 4).join(" | ")}`);
      }
      return checked;
    },
    maxRepairs: 2,
  });

  const stats: WorldGenerationStats = {
    model,
    usage: { input, output, total: input + output },
    latencyMs: latency,
    attempts: result.attempts,
    retries: Math.max(0, result.attempts - 1) + retries,
    parseOk: result.ok,
    validationOk: result.ok,
    repairPasses: Math.max(0, result.attempts - 1),
    error: result.ok ? undefined : lastError || result.errors.slice(0, 4).join("; "),
  };

  let world: WorldDef | undefined;
  let worldPath: string | undefined;
  let geometryReport: { applied: string[]; notes: string[] } | undefined;
  if (result.ok && result.value) {
    const composed = composeWorld(result.value.world, archetype);
    world = composed.world;
    geometryReport = composed.report;
    worldPath = join(outDir, `${archetype.id}.world.json`);
    writeFileSync(
      worldPath,
      JSON.stringify(
        {
          archetypeId: archetype.id,
          preset: archetype.preset,
          range: archetype.range,
          landmarkMin: archetype.landmarkMin,
          heldOut: archetype.heldOut,
          world,
          geometryReport,
        },
        null,
        1,
      ),
    );
  }
  const rawPath = join(outDir, `${archetype.id}.raw.txt`);
  if (result.raw) writeFileSync(rawPath, result.raw);
  writeFileSync(
    join(outDir, `${archetype.id}.genstats.json`),
    JSON.stringify(
      {
        archetype: archetype.id,
        stats,
        attempts: result.attempts,
        errors: result.errors,
        attemptErrors,
        diagnostic: result.diagnostic,
        worldPath,
        rawPath,
        geometryReport,
      },
      null,
      1,
    ),
  );
  return { archetype, world, stats, worldPath, promptPath, rawPath, errors: result.errors, geometryReport };
}

function parseArgs(argv: string[]): Record<string, string | boolean> {
  const out: Record<string, any> = {};
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]!;
    if (!arg.startsWith("--")) continue;
    const key = arg.slice(2);
    const next = argv[index + 1];
    if (next === undefined || next.startsWith("--")) out[key] = true;
    else {
      out[key] = next;
      index += 1;
    }
  }
  return out;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const outDir = resolve(String(args["out-dir"] ?? "artifacts/world_lab/iter_00"));
  const ids = args["archetypes"] ? String(args["archetypes"]).split(",") : [];
  const includeHeldOut = Boolean(args["held-out"]);
  const list = ids.length
    ? ids.map((id) => {
        const found = [...TUNING_ARCHETYPES, ...HELD_OUT_ARCHETYPES].find((item) => item.id === id);
        if (!found) throw new Error(`Unknown archetype ${id}`);
        return found;
      })
    : includeHeldOut
      ? [...TUNING_ARCHETYPES, ...HELD_OUT_ARCHETYPES]
      : TUNING_ARCHETYPES;
  const concurrency = Math.max(1, Math.min(2, Number(args["concurrency"] ?? 2) || 2));
  const skipExisting = Boolean(args["skip-existing"]);
  const queue = [...list];
  const worker = async () => {
    for (;;) {
      const archetype = queue.shift();
      if (!archetype) return;
      if (skipExisting && existsSync(join(outDir, `${archetype.id}.world.json`))) {
        console.log(`${archetype.id}: skip (world exists)`);
        continue;
      }
      const started = Date.now();
      try {
        const outcome = await generateWorld(archetype, outDir);
        console.log(
          `${archetype.id}: ${outcome.world ? "ok" : "FAIL"} locations=${outcome.world?.locations.length ?? 0} attempts=${outcome.stats.attempts} tokens=${outcome.stats.usage.total} ${((Date.now() - started) / 1000).toFixed(1)}s ${outcome.errors.slice(0, 2).join(" | ")}`,
        );
      } catch (error) {
        console.error(`${archetype.id}: threw ${error instanceof Error ? error.message : String(error)}`);
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, list.length) }, () => worker()));
}

if (import.meta.main) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}

// Expose for tests without running CLI.
export { dirname };
