import type {
  EmbeddingConnectionDTO,
  EmbeddingsEmbedResult,
  SpindleEmbeddingsAPI,
} from "lumiverse-spindle-types";
import { host } from "../runtime.ts";

export const EMBEDDING_MAX_TEXTS = 256;
export const EMBEDDING_MAX_CHARS = 8192;

export interface EmbeddingAdapterStatus {
  available: boolean;
  reason: string;
}

export function embeddingAdapterStatus(): EmbeddingAdapterStatus {
  const api = host();
  if (!(api.host.capabilities["embeddings-v1"] > 0)) {
    return {
      available: false,
      reason: "This Lumiverse host does not advertise embeddings-v1.",
    };
  }
  if (!api.embeddings) {
    return { available: false, reason: "The embeddings permission is not granted." };
  }
  return { available: true, reason: "Embedding API is available." };
}

export async function listEmbeddingConnections(userId: string): Promise<EmbeddingConnectionDTO[]> {
  if (!embeddingAdapterStatus().available) return [];
  const embeddings: SpindleEmbeddingsAPI = host().embeddings;
  return embeddings.listConnections({ userId });
}

function prepareTexts(texts: string[]): string[] {
  if (!Array.isArray(texts) || texts.length < 1) {
    throw new Error("Embeddings require between 1 and 256 texts.");
  }
  if (texts.length > EMBEDDING_MAX_TEXTS) {
    throw new Error(`Embeddings accept at most ${EMBEDDING_MAX_TEXTS} texts per call.`);
  }
  return texts.map((text) => {
    if (typeof text !== "string" || !text.trim()) {
      throw new Error("Embedding texts must be non-empty strings.");
    }
    return text.length > EMBEDDING_MAX_CHARS ? text.slice(0, EMBEDDING_MAX_CHARS) : text;
  });
}

/** One host embed call. Callers must chunk to <= 256 texts. */
export async function embedTexts(
  userId: string,
  connectionId: string,
  texts: string[],
  inputType: "query" | "passage" = "passage",
  signal?: AbortSignal,
): Promise<EmbeddingsEmbedResult> {
  const api = host();
  if (!embeddingAdapterStatus().available) throw new Error(embeddingAdapterStatus().reason);
  const prepared = prepareTexts(texts);
  const result = await api.embeddings.embed(
    {
      texts: prepared,
      connection_id: connectionId,
      input_type: inputType,
      userId,
    },
    signal ? { signal } : undefined,
  );
  if (
    !result ||
    !Array.isArray(result.embeddings) ||
    result.embeddings.length !== prepared.length ||
    result.embeddings.some((vector) => !Array.isArray(vector) || vector.length === 0)
  ) {
    throw new Error("Embedding provider returned an invalid vector batch.");
  }
  return result;
}

/**
 * Split arbitrary candidate lists into legal 256-text batches. The returned
 * vectors are in input order.
 */
export async function embedTextsBatched(
  userId: string,
  connectionId: string,
  texts: string[],
  inputType: "query" | "passage" = "passage",
  signal?: AbortSignal,
): Promise<{
  vectors: number[][];
  connection_id: string;
  model: string;
  dimensions: number;
  batches: number;
}> {
  if (!Array.isArray(texts) || texts.length < 1) {
    throw new Error("Embeddings require at least one text.");
  }
  const vectors: number[][] = [];
  let metadata: Pick<EmbeddingsEmbedResult, "connection_id" | "model" | "dimensions"> | null = null;
  let batches = 0;
  for (let offset = 0; offset < texts.length; offset += EMBEDDING_MAX_TEXTS) {
    const chunk = texts.slice(offset, offset + EMBEDDING_MAX_TEXTS);
    const result = await embedTexts(userId, connectionId, chunk, inputType, signal);
    if (!metadata) {
      metadata = {
        connection_id: result.connection_id,
        model: result.model,
        dimensions: result.dimensions,
      };
    } else if (
      metadata.connection_id !== result.connection_id ||
      metadata.model !== result.model ||
      metadata.dimensions !== result.dimensions
    ) {
      throw new Error("Embedding batches returned inconsistent connection, model, or dimensions.");
    }
    vectors.push(...result.embeddings);
    batches += 1;
  }
  return {
    vectors,
    connection_id: metadata!.connection_id,
    model: metadata!.model,
    dimensions: metadata!.dimensions,
    batches,
  };
}
