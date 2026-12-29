/**
 * DeepSeek 1214 vision rubric judge for the World Design Vision-Critique Lab.
 * Sends the desktop render first and the narrow 400px render second, validates
 * a strict structured JSON payload, and retries on parse/validation failure.
 * Scores are never fabricated: an unavailable judge uses the reserved 0.
 */
import { readFileSync } from "node:fs";
import {
  chatCompletion,
  extractJsonObject,
  imageDataUrl,
  LAB_MODEL,
  type ChatMessage,
  type ChatUsage,
} from "./endpoint.ts";
import type { RootCauseTag, WorldJudgeReport, WorldJudgeViewport } from "./types.ts";

export const JUDGE_PROMPT_VERSION = "world-lab-judge-rubric-v1";
export const JUDGE_UNAVAILABLE_SCORE = 0;
export const JUDGE_MAX_ATTEMPTS = 3;
export const JUDGE_AXES = [
  "believability",
  "districtIdentity",
  "streetTransitLegibility",
  "landmarkProminence",
  "narrowReadability",
] as const;
export const ROOT_CAUSES: readonly RootCauseTag[] = ["SEMANTIC", "GEOMETRY", "RENDERER"];
export const CONTROLLED_FAILURE_TAGS = [
  "generic_grid",
  "clumped_pins",
  "empty_district",
  "label_soup",
  "weak_hierarchy",
  "flat_semantics",
  "missing_transit_spine",
  "narrow_unreadable",
  "clipped_labels",
  "weak_district_contrast",
  "landmark_weak",
  "landmarks_clumped",
  "road_hierarchy_weak",
  "filler_pins",
  "unreadable_text",
  "empty_map",
  "wrong_scale",
  "other",
];
export const JUDGE_SYSTEM_PROMPT = [
  "You are a senior urban-design critic grading rendered macro maps of a roleplay settlement. You judge ONLY what is visible in the two images. You do not design, repair, or reward unseen intent. The settlement brief is context; never use it to invent streets, districts or labels that are absent from the images.",
  "",
  "WHAT YOU RECEIVE",
  "- IMAGE 1: desktop viewport (1400x900) of the macro world map.",
  "- IMAGE 2: narrow 400px-wide side-pane viewport of the SAME world map.",
  "Both are dark-warm instrument-style maps. They show districts, road network, transit/rail, water, parks, parcel/building silhouettes, location pins and labels. The images may be scaled in transit; grade what each image actually shows.",
  "",
  "GRADE EACH AXIS 1-10 for BOTH images",
  "1. believability — Does it read as a real, coherent town/quarter/retreat rather than random scattered pins or an abstract diagram? Are street blocks, parcels, edges and density plausible?",
  "2. districtIdentity — Are districts legible and distinct in use, texture, tint, boundary and naming (civic / commercial / residential / transit / green / industrial / waterfront)? Does the map show zoning separation rather than one undifferentiated wash?",
  "3. streetTransitLegibility — Is there a clear street hierarchy (main avenue / collector / lane / footpath), a readable transit or rail spine, and sensible bridges, edges and crossings? Can you trace the main routes at a glance?",
  "4. landmarkProminence — Are key landmarks visually prominent and distributed to anchor the composition without crowding everything into one clump? Do landmarks have distinct silhouettes/icons, not just a colored dot?",
  "5. narrowReadability — In that image's viewport, are labels legible without collisions or clipping, is contrast sufficient on the dark-warm palette, and is the district/street structure still readable? This is especially important in the 400px view.",
  "",
  "CALIBRATION (use the whole scale; do not default to 7)",
  "1-2: absent, broken, blank or unreadable. 3: severe failure. 4: weak/generic with serious faults. 5: ordinary, readable but generic. 6: competent with visible flaws. 7: good, clear structure, minor flaws. 8: clearly purposeful and well composed. 9-10: exceptional and rare; needs strong visible evidence.",
  "",
  "ROOT CAUSES (rootCauses arrays)",
  "Only these exact bare strings: SEMANTIC, GEOMETRY, RENDERER. [] when none.",
  "- SEMANTIC: missing or weak district/place meaning, generic or flat role mix, irrelevant or filler places, weak urban identity.",
  "- GEOMETRY: clumped or overlapping pins, empty districts, broken hierarchy/spine, implausible placement, disconnected edges.",
  "- RENDERER: label collisions/clipping, unreadable text, weak contrast, missing district boundary/tint, missing road-width hierarchy, weak landmark glyphs, narrow collapse, blank/placeholder image.",
  "",
  "FAILURE TAGS (failureTags arrays, lowercase snake_case, max 12)",
  "Prefer: generic_grid, clumped_pins, empty_district, label_soup, weak_hierarchy, flat_semantics, missing_transit_spine, narrow_unreadable, clipped_labels, weak_district_contrast, landmark_weak, landmarks_clumped, road_hierarchy_weak, filler_pins, unreadable_text, empty_map, wrong_scale, other.",
  "Each tag must describe something visible. Typical list: 0-6 tags.",
  "",
  "NOTES",
  "2-5 sentences of concrete visible evidence per viewport: name visible district washes, route types, landmarks, readable/missing labels, collisions, contrast. Do not restate the brief. Do not speculate about hidden geometry.",
  "",
  "OUTPUT",
  "Return exactly one JSON object, no markdown fence and no prose outside it. All keys required.",
  JSON.stringify({
    desktop: {
      axes: Object.fromEntries(JUDGE_AXES.map((key) => [key, "number 1-10"])),
      overall: "number 1-10",
      rootCauses: ["SEMANTIC | GEOMETRY | RENDERER"],
      failureTags: ["snake_case"],
      notes: "2-5 sentences of visible evidence",
    },
    narrow: {
      axes: Object.fromEntries(JUDGE_AXES.map((key) => [key, "number 1-10"])),
      overall: "number 1-10",
      rootCauses: ["SEMANTIC | GEOMETRY | RENDERER"],
      failureTags: ["snake_case"],
      notes: "2-5 sentences of visible evidence",
    },
  }),
].join("\n");

export interface WorldJudgeInput {
  archetypeId: string;
  iteration: number;
  brief: string;
  desktopPath: string;
  narrowPath: string;
  model?: string;
  maxTokens?: number;
  timeoutMs?: number;
}

export interface WorldJudgeResult {
  report: WorldJudgeReport;
  rawResponse: string;
  attempts: Array<{ attempt: number; raw: string; parseOk: boolean; validationOk: boolean; error?: string; usage: ChatUsage; latencyMs: number }>;
}

function redact(text: string): string {
  return text.replace(/ok_[A-Za-z0-9_]+/g, "<redacted>").replace(/Bearer\s+\S+/gi, "Bearer <redacted>").slice(0, 1200);
}

function emptyAxes(): WorldJudgeReport["desktop"]["axes"] {
  return {
    believability: JUDGE_UNAVAILABLE_SCORE,
    districtIdentity: JUDGE_UNAVAILABLE_SCORE,
    streetTransitLegibility: JUDGE_UNAVAILABLE_SCORE,
    landmarkProminence: JUDGE_UNAVAILABLE_SCORE,
    narrowReadability: JUDGE_UNAVAILABLE_SCORE,
  };
}

function emptyViewport(notes: string): WorldJudgeViewport {
  return {
    axes: emptyAxes(),
    overall: JUDGE_UNAVAILABLE_SCORE,
    rootCauses: [],
    failureTags: [],
    notes,
  };
}

function isScore(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 1 && value <= 10;
}

function validateViewport(value: unknown, path: string, errors: string[]): WorldJudgeViewport | null {
  if (!value || typeof value !== "object") {
    errors.push(`${path} must be an object`);
    return null;
  }
  const record = value as Record<string, unknown>;
  const axesRaw = record.axes;
  if (!axesRaw || typeof axesRaw !== "object") {
    errors.push(`${path}.axes must be an object`);
    return null;
  }
  const axesRecord = axesRaw as Record<string, unknown>;
  const axes = emptyAxes();
  let ok = true;
  for (const key of JUDGE_AXES) {
    const score = axesRecord[key];
    if (!isScore(score)) {
      errors.push(`${path}.axes.${key} must be a number from 1 to 10`);
      ok = false;
    } else axes[key] = score;
  }
  if (!isScore(record.overall)) {
    errors.push(`${path}.overall must be a number from 1 to 10`);
    ok = false;
  }
  const rootCauses = Array.isArray(record.rootCauses) ? record.rootCauses : null;
  if (!rootCauses || rootCauses.some((entry) => !ROOT_CAUSES.includes(entry as RootCauseTag))) {
    errors.push(`${path}.rootCauses must contain only SEMANTIC, GEOMETRY or RENDERER`);
    ok = false;
  }
  const failureTags = Array.isArray(record.failureTags) ? record.failureTags : null;
  if (!failureTags || failureTags.length > 12 || failureTags.some((entry) => typeof entry !== "string" || !/^[a-z][a-z0-9_]*$/.test(entry))) {
    errors.push(`${path}.failureTags must be up to 12 lowercase snake_case strings`);
    ok = false;
  }
  const notes = typeof record.notes === "string" ? record.notes.trim() : "";
  if (notes.length < 12) {
    errors.push(`${path}.notes must contain at least 12 characters of visible evidence`);
    ok = false;
  }
  if (!ok) return null;
  return {
    axes,
    overall: record.overall as number,
    rootCauses: [...new Set(rootCauses as RootCauseTag[])],
    failureTags: [...new Set(failureTags as string[])],
    notes,
  };
}

export function validateJudgePayload(value: unknown): { ok: boolean; payload?: { desktop: WorldJudgeViewport; narrow: WorldJudgeViewport }; errors: string[] } {
  const errors: string[] = [];
  if (!value || typeof value !== "object") return { ok: false, errors: ["payload must be an object"] };
  const record = value as Record<string, unknown>;
  const desktop = validateViewport(record.desktop, "desktop", errors);
  const narrow = validateViewport(record.narrow, "narrow", errors);
  if (errors.length > 0 || !desktop || !narrow) return { ok: false, errors };
  return { ok: true, payload: { desktop, narrow }, errors: [] };
}

export async function judgeWorld(input: WorldJudgeInput): Promise<WorldJudgeResult> {
  const started = Date.now();
  const usage: ChatUsage = { input: 0, output: 0, total: 0 };
  const attempts: WorldJudgeResult["attempts"] = [];
  const requestedModel = input.model?.trim() || LAB_MODEL;
  const desktopUrl = imageDataUrl(input.desktopPath);
  const narrowUrl = imageDataUrl(input.narrowPath);
  let lastError = "";
  let repairText: string | undefined;
  let lastModel = requestedModel;
  let lastRaw = "";

  const content = (repair?: string): ChatMessage["content"] => {
    const parts: any[] = [
      { type: "text", text: `Settlement brief (context only; do not invent unseen features):\n${input.brief}` },
      { type: "text", text: "IMAGE 1 OF 2 — DESKTOP VIEWPORT (1400x900). Grade this as the desktop view." },
      { type: "image_url", image_url: { url: desktopUrl } },
      { type: "text", text: "IMAGE 2 OF 2 — NARROW SIDEBAR VIEWPORT (400px wide). This is the same world. Grade this as the narrow view." },
      { type: "image_url", image_url: { url: narrowUrl } },
    ];
    if (repair) parts.push({ type: "text", text: repair });
    return parts;
  };

  for (let attempt = 1; attempt <= JUDGE_MAX_ATTEMPTS; attempt += 1) {
    const result = await chatCompletion(
      [
        { role: "system", content: JUDGE_SYSTEM_PROMPT },
        { role: "user", content: content(repairText) },
      ],
      {
        model: input.model,
        maxTokens: input.maxTokens ?? 4500,
        temperature: 0.1,
        timeoutMs: input.timeoutMs ?? 180_000,
        maxAttempts: 2,
      },
    );
    usage.input += result.usage.input;
    usage.output += result.usage.output;
    usage.total += result.usage.total;
    lastModel = result.model || lastModel;
    lastRaw = result.content;

    const errorParts: string[] = [];
    let parsedOk = false;
    let validatedOk = false;
    let payload: { desktop: WorldJudgeViewport; narrow: WorldJudgeViewport } | undefined;
    if (result.error) {
      errorParts.push(`endpoint error: ${result.error}`);
    } else if (!result.content.trim()) {
      errorParts.push(`empty content (finish_reason=${result.finishReason})`);
    } else {
      const extracted = extractJsonObject(result.content);
      if (!extracted.ok) errorParts.push(extracted.error ?? "no JSON object");
      else {
        parsedOk = true;
        const validation = validateJudgePayload(extracted.value);
        if (!validation.ok || !validation.payload) errorParts.push(...validation.errors);
        else {
          validatedOk = true;
          payload = validation.payload;
        }
      }
    }
    attempts.push({
      attempt,
      raw: result.content,
      parseOk: parsedOk,
      validationOk: validatedOk,
      error: errorParts.length ? redact(errorParts.join(" | ")) : undefined,
      usage: result.usage,
      latencyMs: result.latencyMs,
    });
    if (payload) {
      const report: WorldJudgeReport = {
        archetypeId: input.archetypeId,
        iteration: input.iteration,
        desktop: payload.desktop,
        narrow: payload.narrow,
        rootCauses: [...new Set([...payload.desktop.rootCauses, ...payload.narrow.rootCauses])],
        failureTags: [...new Set([...payload.desktop.failureTags, ...payload.narrow.failureTags])],
        raw: {
          model: lastModel,
          usage,
          latencyMs: Date.now() - started,
          attempts: attempt,
          retries: Math.max(0, attempt - 1),
          parseOk: true,
          validationOk: true,
        },
      };
      return { report, rawResponse: result.content, attempts };
    }
    lastError = errorParts.join(" | ");
    repairText = `Your previous reply was not accepted: ${redact(errorParts.slice(0, 8).join("; "))}. Return ONLY the complete corrected JSON object, with desktop and narrow blocks, all required keys, every score a plain JSON number 1-10, rootCauses using only SEMANTIC/GEOMETRY/RENDERER, lowercase snake_case failure tags and concrete notes.`;
  }

  const unavailable = emptyViewport(`Judge unavailable after ${attempts.length} attempt(s): ${redact(lastError)}`);
  const report: WorldJudgeReport = {
    archetypeId: input.archetypeId,
    iteration: input.iteration,
    desktop: unavailable,
    narrow: unavailable,
    rootCauses: [],
    failureTags: [],
    raw: {
      model: lastModel,
      usage,
      latencyMs: Date.now() - started,
      attempts: attempts.length,
      retries: Math.max(0, attempts.length - 1),
      parseOk: false,
      validationOk: false,
      error: redact(lastError),
    },
  };
  return { report, rawResponse: lastRaw, attempts };
}
