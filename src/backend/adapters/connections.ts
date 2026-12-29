import type {
  ConnectionProfileDTO,
  DecisionConnectionProfileDTO,
  EmbeddingConnectionDTO,
} from "lumiverse-spindle-types";
import type { MapSettings } from "../../core/settings.ts";
import { host } from "../runtime.ts";

export type ConnectionErrorCode =
  | "UNCONFIGURED"
  | "AMBIGUOUS_MATCH"
  | "CONNECTION_NOT_FOUND"
  | "API_UNAVAILABLE"
  | "DISABLED";

export type ConnectionResolution<T> =
  | { ok: true; connection: T; source: "saved" | "default_name" }
  | { ok: false; code: ConnectionErrorCode; message: string };

const PREFERRED_GENERATION_NAME = "openkodo";

function uniqueNameMatch<T extends { name: string }>(
  connections: T[],
  name: string,
): T | "ambiguous" | null {
  const matches = connections.filter(
    (connection) => connection.name.trim().toLowerCase() === name.toLowerCase(),
  );
  if (matches.length === 1) return matches[0]!;
  if (matches.length > 1) return "ambiguous";
  return null;
}

/**
 * Resolve the LLM connection for Tier 3 generation. There is deliberately no
 * fallback to the active chat LLM: an unconfigured or ambiguous result is a
 * visible error the user fixes in Settings.
 */
export async function resolveGenerationConnection(
  userId: string,
  settings: MapSettings,
  preloaded?: ConnectionProfileDTO[],
): Promise<ConnectionResolution<ConnectionProfileDTO>> {
  let connections = preloaded;
  if (!connections) {
    try {
      connections = await host().connections.list(userId);
    } catch (error) {
      return {
        ok: false,
        code: "API_UNAVAILABLE",
        message: `Generation connections are unavailable: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  }
  const saved = settings.generationConnectionId?.trim();
  if (saved) {
    const found = connections.find((connection) => connection.id === saved);
    if (found) return { ok: true, connection: found, source: "saved" };
  }
  const preferred = uniqueNameMatch(connections, PREFERRED_GENERATION_NAME);
  if (preferred === "ambiguous") {
    return {
      ok: false,
      code: "AMBIGUOUS_MATCH",
      message:
        'Multiple connections are named "openkodo". Pick the Generation connection in Settings.',
    };
  }
  if (preferred) return { ok: true, connection: preferred, source: "default_name" };
  return {
    ok: false,
    code: "UNCONFIGURED",
    message:
      saved
        ? "The saved Generation connection no longer exists, and no unique \"openkodo\" profile was found. Pick a connection in Settings."
        : "No Generation connection is configured. Pick one in Settings (the recommended low-cost default is perplexity-ai/pplx-decider-v1.3).",
  };
}

/** Explicit settings only for decisions; an empty id means Manual/Disabled. */
export async function resolveDecisionConnection(
  userId: string,
  settings: MapSettings,
  preloaded?: DecisionConnectionProfileDTO[],
): Promise<ConnectionResolution<DecisionConnectionProfileDTO>> {
  const id = settings.decisionConnectionId.trim();
  if (!id) {
    return {
      ok: false,
      code: "DISABLED",
      message: "Decision routing is Disabled / Manual in Settings.",
    };
  }
  let connections = preloaded;
  if (!connections) {
    const api = host();
    if (!(api.host.capabilities["decisions-v1"] > 0) || !api.decisions) {
      return {
        ok: false,
        code: "API_UNAVAILABLE",
        message: "This Lumiverse host does not advertise decisions-v1 or the permission is not granted.",
      };
    }
    try {
      connections = await api.decisions.listConnections({ userId });
    } catch (error) {
      return {
        ok: false,
        code: "API_UNAVAILABLE",
        message: `Decision connections are unavailable: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  }
  const found = connections.find((connection) => connection.id === id);
  if (!found) {
    return {
      ok: false,
      code: "CONNECTION_NOT_FOUND",
      message: "The saved Decision connection no longer exists. Pick another one in Settings.",
    };
  }
  return { ok: true, connection: found, source: "saved" };
}

/** Explicit settings only for embeddings; an empty id means Disabled. */
export async function resolveEmbeddingConnection(
  userId: string,
  settings: MapSettings,
  preloaded?: EmbeddingConnectionDTO[],
): Promise<ConnectionResolution<EmbeddingConnectionDTO>> {
  const id = settings.embeddingConnectionId.trim();
  if (!id) {
    return {
      ok: false,
      code: "DISABLED",
      message: "Embeddings are Disabled in Settings; lexical ranking remains active.",
    };
  }
  let connections = preloaded;
  if (!connections) {
    const api = host();
    if (!(api.host.capabilities["embeddings-v1"] > 0) || !api.embeddings) {
      return {
        ok: false,
        code: "API_UNAVAILABLE",
        message: "This Lumiverse host does not advertise embeddings-v1 or the permission is not granted.",
      };
    }
    try {
      connections = await api.embeddings.listConnections({ userId });
    } catch (error) {
      return {
        ok: false,
        code: "API_UNAVAILABLE",
        message: `Embedding connections are unavailable: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  }
  const found = connections.find((connection) => connection.id === id);
  if (!found) {
    return {
      ok: false,
      code: "CONNECTION_NOT_FOUND",
      message: "The saved Embedding connection no longer exists. Pick another one in Settings.",
    };
  }
  return { ok: true, connection: found, source: "saved" };
}
