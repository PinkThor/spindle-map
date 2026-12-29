/**
 * Read-only endpoint loader for the lab. API keys are read at runtime from
 * environment variables or a local key file and never printed, written, or
 * committed.
 */
import { existsSync, readFileSync } from "node:fs";

export interface ChatUsage {
  input: number;
  output: number;
  total: number;
}

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content:
    | string
    | Array<
        | { type: "text"; text: string }
        | { type: "image_url"; image_url: { url: string; detail?: "auto" | "low" | "high" } }
      >;
}

export interface ChatResult {
  content: string;
  usage: ChatUsage;
  latencyMs: number;
  attempts: number;
  retries: number;
  finishReason: string;
  model: string;
  error?: string;
}

const KEY_PATTERNS = [
  /KEY\s*=\s*"(ok_[A-Za-z0-9_]+)"/,
  /OPENKODO_API_KEY\s*=\s*"?(ok_[A-Za-z0-9_]+)"?/,
  /Bearer\s+(ok_[A-Za-z0-9_]+)/,
];

/** Resolve the OpenKodo key from an env var or WORLD_LAB_KEY_FILE. */
export function loadApiKey(): string {
  const envKey = process.env.OPENKODO_API_KEY ?? process.env.WORLD_LAB_API_KEY;
  if (envKey && envKey.trim()) return envKey.trim();
  const explicit = process.env.WORLD_LAB_KEY_FILE;
  const candidates = explicit ? [explicit] : [];
  for (const file of candidates) {
    if (!existsSync(file)) continue;
    const text = readFileSync(file, "utf8");
    for (const pattern of KEY_PATTERNS) {
      const match = text.match(pattern);
      if (match?.[1]) return match[1];
    }
  }
  throw new Error(
    "No OpenKodo key found. Set OPENKODO_API_KEY (never commit it) or point WORLD_LAB_KEY_FILE at a local config.",
  );
}

export const LAB_MODEL = process.env.WORLD_LAB_MODEL ?? "deepseek-v4.1-flash-1214";
/** The live Spindle Map generation connection is OpenKodo DeepSeek V4.1 Flash 1017. */
export const GENERATION_MODEL = process.env.WORLD_LAB_GEN_MODEL ?? "deepseek-v4.1-flash-1017";
export const LAB_BASE_URL = (process.env.WORLD_LAB_BASE_URL ?? "https://api.openkodo.ai/v1").replace(/\/$/, "");

/** Account cap discipline: at most this many in-flight HTTP calls per process. */
export const MAX_CONCURRENCY = Math.max(1, Math.min(2, Number(process.env.WORLD_LAB_MAX_CONCURRENCY ?? 2) || 2));

let inFlight = 0;
const waiters: Array<() => void> = [];
async function acquireSlot(): Promise<void> {
  if (inFlight < MAX_CONCURRENCY) {
    inFlight += 1;
    return;
  }
  await new Promise<void>((resolve) => waiters.push(resolve));
  inFlight += 1;
}
function releaseSlot(): void {
  inFlight -= 1;
  const next = waiters.shift();
  if (next) next();
}

/** 429 backoff schedule: 3s -> 8s -> 15s -> 30s, with jitter. */
const RATE_LIMIT_DELAYS_MS = [3000, 8000, 15000, 30000];
function rateLimitDelay(attempt: number): number {
  const base = RATE_LIMIT_DELAYS_MS[Math.min(attempt, RATE_LIMIT_DELAYS_MS.length - 1)]!;
  return Math.round(base * (0.85 + Math.random() * 0.3));
}

function normalizeUsage(usage: any): ChatUsage {
  const input = Number(usage?.prompt_tokens ?? usage?.input_tokens ?? 0) || 0;
  const output = Number(usage?.completion_tokens ?? usage?.output_tokens ?? 0) || 0;
  const total = Number(usage?.total_tokens ?? input + output) || input + output;
  return { input, output, total };
}

/** Low-level chat/completions call with bounded retry on transient failures. */
export async function chatCompletion(
  messages: ChatMessage[],
  options: {
    maxTokens?: number;
    temperature?: number;
    timeoutMs?: number;
    maxAttempts?: number;
    responseFormat?: "json" | "text";
    model?: string;
    /** Generic OpenAI-compatible reasoning parameter, e.g. "none" for Tier 3 generation. */
    reasoningEffort?: string;
  } = {},
): Promise<ChatResult> {
  const apiKey = loadApiKey();
  const model = options.model ?? LAB_MODEL;
  const maxAttempts = Math.max(1, options.maxAttempts ?? 3);
  const timeoutMs = options.timeoutMs ?? 180_000;
  const body: Record<string, unknown> = {
    model,
    messages,
    max_tokens: options.maxTokens ?? 4000,
    temperature: options.temperature ?? 0.2,
  };
  if (options.responseFormat === "json") body.response_format = { type: "json_object" };
  if (options.reasoningEffort) body.reasoning = { effort: options.reasoningEffort };
  let attempts = 0;
  let rateLimitHits = 0;
  let lastError = "";
  while (attempts < maxAttempts || (rateLimitHits > 0 && rateLimitHits <= RATE_LIMIT_DELAYS_MS.length && attempts < maxAttempts + RATE_LIMIT_DELAYS_MS.length)) {
    attempts += 1;
    const started = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    await acquireSlot();
    try {
      const response = await fetch(`${LAB_BASE_URL}/chat/completions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      const text = await response.text();
      if (!response.ok) {
        lastError = `HTTP ${response.status}: ${text.slice(0, 240).replace(/ok_[A-Za-z0-9_]+/g, "<redacted>")}`;
        if (response.status === 429) {
          if (rateLimitHits >= RATE_LIMIT_DELAYS_MS.length) break;
          const delay = rateLimitDelay(rateLimitHits);
          rateLimitHits += 1;
          console.error(`[endpoint] 429 rate limit; backing off ${delay}ms (hit ${rateLimitHits}/${RATE_LIMIT_DELAYS_MS.length})`);
          await new Promise((resolve) => setTimeout(resolve, delay));
          continue;
        }
        if (response.status === 400 || response.status === 401 || response.status === 403 || response.status === 404) break;
        if (attempts >= maxAttempts) break;
        await new Promise((resolve) => setTimeout(resolve, 1200 * attempts));
        continue;
      }
      const parsed = JSON.parse(text);
      const content = parsed?.choices?.[0]?.message?.content;
      if (typeof content !== "string") {
        lastError = "response had no string content";
        if (attempts >= maxAttempts) break;
        await new Promise((resolve) => setTimeout(resolve, 800 * attempts));
        continue;
      }
      return {
        content,
        usage: normalizeUsage(parsed?.usage),
        latencyMs: Date.now() - started,
        attempts,
        retries: attempts - 1,
        finishReason: String(parsed?.choices?.[0]?.finish_reason ?? "unknown"),
        model: String(parsed?.model ?? model),
      };
    } catch (error) {
      lastError =
        error instanceof Error
          ? `${error.name}: ${error.message}`
          : String(error).replace(/ok_[A-Za-z0-9_]+/g, "<redacted>");
      if (attempts >= maxAttempts) break;
      await new Promise((resolve) => setTimeout(resolve, 1000 * attempts));
    } finally {
      clearTimeout(timer);
      releaseSlot();
    }
  }
  return {
    content: "",
    usage: { input: 0, output: 0, total: 0 },
    latencyMs: 0,
    attempts,
    retries: Math.max(0, attempts - 1),
    finishReason: "error",
    model,
    error: lastError || "unknown endpoint error",
  };
}

/** Strip accidental markdown fences and pull the first balanced JSON object. */
export function extractJsonObject(raw: string): { ok: boolean; value?: unknown; error?: string } {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
  const candidates: string[] = [cleaned];
  const start = cleaned.indexOf("{");
  if (start >= 0) {
    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let index = start; index < cleaned.length; index += 1) {
      const char = cleaned[index]!;
      if (inString) {
        if (escaped) escaped = false;
        else if (char === "\\") escaped = true;
        else if (char === '"') inString = false;
        continue;
      }
      if (char === '"') inString = true;
      else if (char === "{") depth += 1;
      else if (char === "}") {
        depth -= 1;
        if (depth === 0) {
          candidates.push(cleaned.slice(start, index + 1));
          break;
        }
      }
    }
  }
  for (const candidate of candidates) {
    try {
      return { ok: true, value: JSON.parse(candidate) };
    } catch (error) {
      // try the next candidate
    }
  }
  return { ok: false, error: "no balanced JSON object found" };
}

export function imageDataUrl(path: string, mime = "image/png"): string {
  return `data:${mime};base64,${readFileSync(path).toString("base64")}`;
}
