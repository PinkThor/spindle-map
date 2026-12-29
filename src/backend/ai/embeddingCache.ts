import type { EmbeddingConnectionDTO } from "lumiverse-spindle-types";
import { contentHash } from "../../core/journal.ts";
import { readEmbeddingCacheRaw, writeEmbeddingCacheRaw } from "../storage.ts";
import { embedTextsBatched } from "../adapters/embeddings.ts";

export const EMBEDDING_FAILURE_COOLDOWN_MS = 60_000;

export interface EmbeddingCacheEntry {
  labelHash: string;
  vector: number[];
}

/** On-disk shape written since 0.3.1: vectors are Float32 bytes in base64. */
export interface SerializedEmbeddingCacheFile {
  schemaVersion: 1;
  worldId: string;
  encoding: "f32_b64";
  connection_id: string;
  model: string;
  dimensions: number | null;
  input_type: "passage";
  entries: Record<string, { labelHash: string; vector: string }>;
  updatedAt: number;
}

export interface EmbeddingCacheFile {
  schemaVersion: 1;
  worldId: string;
  /** Identity used for invalidation, kept alongside every vector batch. */
  connection_id: string;
  model: string;
  dimensions: number | null;
  input_type: "passage";
  entries: Record<string, EmbeddingCacheEntry>;
  updatedAt: number;
}

export interface EmbeddingCandidate {
  id: string;
  text: string;
}

const failureUntil = new Map<string, number>();

function cooldownKey(userId: string, connectionId: string): string {
  return `${userId}\u0000${connectionId}`;
}

export function embeddingFailureCooldownActive(userId: string, connectionId: string): boolean {
  const until = failureUntil.get(cooldownKey(userId, connectionId));
  if (!until) return false;
  if (Date.now() >= until) {
    failureUntil.delete(cooldownKey(userId, connectionId));
    return false;
  }
  return true;
}

export function clearEmbeddingCooldown(userId: string, connectionId: string): void {
  failureUntil.delete(cooldownKey(userId, connectionId));
}

function markFailure(userId: string, connectionId: string): void {
  failureUntil.set(
    cooldownKey(userId, connectionId),
    Date.now() + EMBEDDING_FAILURE_COOLDOWN_MS,
  );
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let index = 0; index < a.length; index += 1) {
    const left = a[index]!;
    const right = b[index]!;
    dot += left * right;
    normA += left * left;
    normB += right * right;
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

function encodeVector(vector: number[]): string {
  const floats = new Float32Array(vector);
  return Buffer.from(floats.buffer, floats.byteOffset, floats.byteLength).toString("base64");
}

/** Decode one `f32_b64` vector; returns null for strings that are not valid float bytes. */
function decodeVector(value: string): number[] | null {
  if (value === "") return [];
  if (value.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(value)) return null;
  const bytes = Buffer.from(value, "base64");
  if (bytes.length % 4 !== 0) return null;
  const copy = new Uint8Array(bytes.length);
  copy.set(bytes);
  const floats = new Float32Array(copy.buffer);
  for (let index = 0; index < floats.length; index += 1) {
    if (!Number.isFinite(floats[index]!)) return null;
  }
  return Array.from(floats);
}

export function serializeEmbeddingCache(
  cache: EmbeddingCacheFile,
): SerializedEmbeddingCacheFile {
  const entries: SerializedEmbeddingCacheFile["entries"] = {};
  for (const [id, entry] of Object.entries(cache.entries)) {
    entries[id] = {
      labelHash: entry.labelHash,
      vector: encodeVector(entry.vector),
    };
  }
  return {
    schemaVersion: 1,
    worldId: cache.worldId,
    encoding: "f32_b64",
    connection_id: cache.connection_id,
    model: cache.model,
    dimensions: cache.dimensions,
    input_type: "passage",
    entries,
    updatedAt: cache.updatedAt,
  };
}

/**
 * Parse a cache file in either the current `f32_b64` format or the legacy
 * raw-number[] format. Unrecognized encodings and malformed entries are
 * skipped rather than rejected, so a damaged cache still yields usable vectors.
 */
export function parseEmbeddingCache(
  raw: unknown,
  worldId: string,
): EmbeddingCacheFile | null {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as Record<string, unknown>;
  if (record.schemaVersion !== 1 || record.worldId !== worldId) return null;
  const encoded = record.encoding === "f32_b64";
  const entries: Record<string, EmbeddingCacheEntry> = {};
  if (record.entries && typeof record.entries === "object") {
    for (const [id, value] of Object.entries(record.entries as Record<string, unknown>)) {
      if (!value || typeof value !== "object") continue;
      const entry = value as Record<string, unknown>;
      if (typeof entry.labelHash !== "string") continue;
      if (
        Array.isArray(entry.vector) &&
        entry.vector.every((item) => typeof item === "number" && Number.isFinite(item))
      ) {
        entries[id] = { labelHash: entry.labelHash, vector: entry.vector as number[] };
        continue;
      }
      if (encoded && typeof entry.vector === "string") {
        const vector = decodeVector(entry.vector);
        if (vector) entries[id] = { labelHash: entry.labelHash, vector };
      }
    }
  }
  return {
    schemaVersion: 1,
    worldId,
    connection_id: typeof record.connection_id === "string" ? record.connection_id : "",
    model: typeof record.model === "string" ? record.model : "",
    dimensions: typeof record.dimensions === "number" ? record.dimensions : null,
    input_type: "passage",
    entries,
    updatedAt: typeof record.updatedAt === "number" ? record.updatedAt : 0,
  };
}

function cacheMatchesConnection(
  cache: EmbeddingCacheFile | null,
  connection: EmbeddingConnectionDTO,
): cache is EmbeddingCacheFile {
  if (!cache) return false;
  if (cache.connection_id !== connection.id) return false;
  if (cache.model !== connection.model) return false;
  if (
    connection.dimensions !== null &&
    cache.dimensions !== null &&
    cache.dimensions !== connection.dimensions
  ) {
    return false;
  }
  return true;
}

function labelHash(text: string): string {
  return contentHash(text);
}

/**
 * World-scoped embedding cache. Passage vectors are stored under
 * `embeddings/<worldId>.json`; only missing/changed labels or a connection
 * identity change cause provider work.
 */
export class EmbeddingCache {
  private cache: EmbeddingCacheFile | null = null;
  private loaded = false;

  constructor(
    private readonly userId: string,
    private readonly worldId: string,
    private readonly connection: EmbeddingConnectionDTO,
  ) {}

  async load(): Promise<void> {
    if (this.loaded) return;
    this.cache = parseEmbeddingCache(
      await readEmbeddingCacheRaw(this.userId, this.worldId),
      this.worldId,
    );
    this.loaded = true;
  }

  private validCache(): EmbeddingCacheFile | null {
    return cacheMatchesConnection(this.cache, this.connection) ? this.cache : null;
  }

  async ensure(candidates: EmbeddingCandidate[], signal?: AbortSignal): Promise<Record<string, number[]>> {
    if (embeddingFailureCooldownActive(this.userId, this.connection.id)) {
      throw new Error("Embedding connection is cooling down after a failure.");
    }
    await this.load();
    let cache = this.validCache();
    if (!cache) {
      cache = {
        schemaVersion: 1,
        worldId: this.worldId,
        connection_id: this.connection.id,
        model: this.connection.model,
        dimensions: this.connection.dimensions,
        input_type: "passage",
        entries: {},
        updatedAt: Date.now(),
      };
      this.cache = cache;
    }
    const missing: EmbeddingCandidate[] = [];
    for (const candidate of candidates) {
      const existing = cache.entries[candidate.id];
      if (!existing || existing.labelHash !== labelHash(candidate.text)) {
        missing.push(candidate);
      }
    }
    if (missing.length > 0) {
      try {
        const result = await embedTextsBatched(
          this.userId,
          this.connection.id,
          missing.map((candidate) => candidate.text),
          "passage",
          signal,
        );
        cache.connection_id = result.connection_id;
        cache.model = result.model;
        cache.dimensions = result.dimensions;
        cache.updatedAt = Date.now();
        missing.forEach((candidate, index) => {
          cache!.entries[candidate.id] = {
            labelHash: labelHash(candidate.text),
            vector: result.vectors[index]!,
          };
        });
        this.cache = cache;
        await writeEmbeddingCacheRaw(this.userId, this.worldId, serializeEmbeddingCache(cache));
      } catch (error) {
        markFailure(this.userId, this.connection.id);
        throw error;
      }
    }
    return Object.fromEntries(
      candidates.map((candidate) => [
        candidate.id,
        this.cache!.entries[candidate.id]?.vector ?? [],
      ]),
    );
  }

  async queryVector(text: string, signal?: AbortSignal): Promise<number[]> {
    if (embeddingFailureCooldownActive(this.userId, this.connection.id)) {
      throw new Error("Embedding connection is cooling down after a failure.");
    }
    try {
      const result = await embedTextsBatched(
        this.userId,
        this.connection.id,
        [text],
        "query",
        signal,
      );
      return result.vectors[0] ?? [];
    } catch (error) {
      markFailure(this.userId, this.connection.id);
      throw error;
    }
  }

  /** Embed arbitrary labels without writing them to the world cache. */
  async embedPassages(
    texts: string[],
    signal?: AbortSignal,
  ): Promise<number[][]> {
    if (embeddingFailureCooldownActive(this.userId, this.connection.id)) {
      throw new Error("Embedding connection is cooling down after a failure.");
    }
    try {
      const result = await embedTextsBatched(
        this.userId,
        this.connection.id,
        texts,
        "passage",
        signal,
      );
      return result.vectors;
    } catch (error) {
      markFailure(this.userId, this.connection.id);
      throw error;
    }
  }
}

export function scoreCandidateVectors(
  query: number[],
  vectors: Record<string, number[]>,
): Record<string, number> {
  const scores: Record<string, number> = {};
  for (const [id, vector] of Object.entries(vectors)) {
    if (vector.length > 0) scores[id] = cosineSimilarity(query, vector);
  }
  return scores;
}
