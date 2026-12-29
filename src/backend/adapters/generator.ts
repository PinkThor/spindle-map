import type {
  ConnectionProfileDTO,
  GenerationRequestDTO,
  GenerationReasoningOverrideDTO,
  GenerationUsageDTO,
  LlmMessageDTO,
} from "lumiverse-spindle-types";
import { host } from "../runtime.ts";

/** The user's preferred connection profile for any Lumiverse model call. */
export const PREFERRED_GENERATION_PROFILE_NAME = "openkodo";

export interface GeneratorAdapterStatus {
  available: boolean;
  reason: string;
}

export function generatorAdapterStatus(): GeneratorAdapterStatus {
  const api = host();
  if (!api.generate) {
    return { available: false, reason: "The generation permission is not granted." };
  }
  return { available: true, reason: "Generator API is available." };
}

/**
 * Legacy name-based resolver kept for tests/diagnostics. Live routing uses
 * `resolveGenerationConnection`, which prefers the saved id and never falls
 * back to the active chat LLM.
 */
export async function findPreferredGenerationConnection(
  userId: string,
  preferredName = PREFERRED_GENERATION_PROFILE_NAME,
): Promise<ConnectionProfileDTO | null> {
  if (!generatorAdapterStatus().available) return null;
  const api = host();
  const connections = await api.connections.list(userId);
  const matches = connections.filter(
    (connection) => connection.name.toLowerCase() === preferredName.toLowerCase(),
  );
  return matches.length === 1 ? matches[0]! : null;
}

function responseDiagnostic(value: unknown): string {
  if (value === null) return "response type object; top-level keys: (none)";
  if (typeof value !== "object") {
    return `response type ${typeof value}; top-level keys: (none)`;
  }
  let keys: string[] = [];
  try {
    keys = Object.keys(value as Record<string, unknown>);
  } catch {
    keys = [];
  }
  return `response type object; top-level keys: ${
    keys.length > 0 ? keys.join(", ") : "(none)"
  }`;
}

export function responseContent(value: unknown): string {
  if (typeof value === "string") return value;
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    if (typeof record.content === "string") return record.content;
    if (typeof record.text === "string") return record.text;
    if (record.message && typeof record.message === "object") {
      const message = record.message as Record<string, unknown>;
      if (typeof message.content === "string") return message.content;
    }
  }
  // Keys only: never include prompt/message/content values in this error, so
  // the first live smoke test can diagnose a host DTO quirk without leaking
  // narrative or prompt text.
  throw new Error(
    `Generation provider returned no text content (${responseDiagnostic(value)}).`,
  );
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  if (error && typeof error === "object") {
    const record = error as Record<string, unknown>;
    if (typeof record.message === "string") return record.message;
    if (typeof record.error === "string") return record.error;
  }
  return String(error ?? "");
}

/** True only for a 400/invalid-parameter rejection caused by the reasoning field. */
export function isReasoningParameterRejection(error: unknown): boolean {
  const message = errorMessage(error);
  if (!/reasoning|thinking/i.test(message)) return false;
  const status =
    error && typeof error === "object"
      ? (error as { status?: unknown; statusCode?: unknown }).status ??
        (error as { statusCode?: unknown }).statusCode
      : undefined;
  if (status === 400 || status === "400") return true;
  return /\b400\b|bad request|invalid[\s_-]*(?:parameter|param|value|field)|unknown\s+(?:parameter|field)|unsupported\s+(?:parameter|field|value)/i.test(
    message,
  );
}

/**
 * Run one quiet Tier 3 call on the resolved connection. The host is
 * responsible for the connection's model; the adapter never sends model ids.
 */
export async function generateQuiet(
  userId: string,
  connectionId: string,
  messages: LlmMessageDTO[],
  options: {
    signal?: AbortSignal;
    maxTokens?: number;
    temperature?: number;
    reasoning?: GenerationReasoningOverrideDTO;
    /** Provider name of the resolved connection (e.g. "custom", "nanogpt"). */
    provider?: string;
  } = {},
): Promise<{
  content: string;
  raw: unknown;
  finishReason?: string;
  usage?: GenerationUsageDTO;
}> {
  if (!generatorAdapterStatus().available) throw new Error(generatorAdapterStatus().reason);
  const parameters: Record<string, unknown> = {};
  if (typeof options.maxTokens === "number") parameters.max_tokens = options.maxTokens;
  if (typeof options.temperature === "number") parameters.temperature = options.temperature;
  // Custom OpenAI-compatible relays disagree on how to disable reasoning.
  // Some honor the OpenRouter-style `reasoning: { effort }` object the host
  // sends, while others (e.g. RouterPlus) only honor the standard top-level
  // `reasoning_effort`. Send both when the caller explicitly asks for "none".
  if (
    options.provider === "custom" &&
    options.reasoning?.effort === "none" &&
    parameters.reasoning_effort === undefined
  ) {
    parameters.reasoning_effort = "none";
  }
  const input: GenerationRequestDTO = {
    type: "quiet",
    connection_id: connectionId,
    messages,
    userId,
    ...(Object.keys(parameters).length > 0 ? { parameters } : {}),
    ...(options.reasoning ? { reasoning: options.reasoning } : {}),
    ...(options.signal ? { signal: options.signal } : {}),
  };
  let raw: unknown;
  try {
    raw = await host().generate.quiet(input);
  } catch (error) {
    if (!options.reasoning || !isReasoningParameterRejection(error)) throw error;
    // Non-DeepSeek providers can reject the reasoning field with a 400. Retry
    // the same quiet call once without that optional field. Never change the
    // connection, messages, parameters, or signal.
    const retryInput = { ...input };
    delete retryInput.reasoning;
    raw = await host().generate.quiet(retryInput);
  }
  const envelope =
    raw && typeof raw === "object" ? (raw as Record<string, unknown>) : undefined;
  return {
    content: responseContent(raw),
    raw,
    ...(typeof envelope?.finish_reason === "string"
      ? { finishReason: envelope.finish_reason }
      : {}),
    ...(envelope?.usage && typeof envelope.usage === "object"
      ? { usage: envelope.usage as GenerationUsageDTO }
      : {}),
  };
}
