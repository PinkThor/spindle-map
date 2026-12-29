import { describe, expect, test } from "bun:test";
import { contentHash } from "../src/core/journal.ts";
import {
  cosineSimilarity,
  parseEmbeddingCache,
  scoreCandidateVectors,
  serializeEmbeddingCache,
} from "../src/backend/ai/embeddingCache.ts";

function legacyCache(worldId = "world-1"): Record<string, unknown> {
  return {
    schemaVersion: 1,
    worldId,
    connection_id: "conn-1",
    model: "model-1",
    dimensions: 4,
    input_type: "passage",
    entries: {
      alpha: { labelHash: contentHash("alpha"), vector: [0.25, -0.5, 0.75, 0.1] },
    },
    updatedAt: 1234,
  };
}

describe("embedding cache f32_b64 encoding", () => {
  test("serializes vectors as base64 float bytes and round-trips to number[]", () => {
    const original: Record<string, number[]> = {
      one: [0.25, -0.5, 0.75, 0.1],
      tiny: [1e-6, 2e-6, -3e-6, 4e-6],
      large: [1e4, -2e4, 3e4, 4e4],
      empty: [],
    };
    const cache = {
      schemaVersion: 1 as const,
      worldId: "world-1",
      connection_id: "conn-1",
      model: "model-1",
      dimensions: 4,
      input_type: "passage" as const,
      entries: Object.fromEntries(
        Object.entries(original).map(([id, vector]) => [
          id,
          { labelHash: contentHash(id), vector },
        ]),
      ),
      updatedAt: 4321,
    };

    const serialized = serializeEmbeddingCache(cache);
    expect(serialized.encoding).toBe("f32_b64");
    expect(serialized.schemaVersion).toBe(1);
    expect(serialized.worldId).toBe("world-1");
    expect(serialized.connection_id).toBe("conn-1");
    expect(serialized.model).toBe("model-1");
    expect(serialized.dimensions).toBe(4);
    expect(serialized.input_type).toBe("passage");
    expect(serialized.updatedAt).toBe(4321);
    for (const id of Object.keys(original)) {
      expect(typeof serialized.entries[id]!.vector).toBe("string");
      expect(serialized.entries[id]!.labelHash).toBe(contentHash(id));
    }
    // base64 of 4 floats is 24 chars (16 bytes).
    expect(serialized.entries.one!.vector.length).toBe(24);

    const parsed = parseEmbeddingCache(serialized, "world-1");
    expect(parsed).not.toBeNull();
    expect(parsed!.schemaVersion).toBe(1);
    expect(parsed!.worldId).toBe("world-1");
    expect(parsed!.connection_id).toBe("conn-1");
    expect(parsed!.model).toBe("model-1");
    expect(parsed!.dimensions).toBe(4);
    expect(parsed!.input_type).toBe("passage");
    expect(parsed!.updatedAt).toBe(4321);
    for (const [id, originalVector] of Object.entries(original)) {
      const decoded = parsed!.entries[id]!.vector;
      expect(Array.isArray(decoded)).toBe(true);
      expect(decoded.length).toBe(originalVector.length);
      expect(parsed!.entries[id]!.labelHash).toBe(contentHash(id));
      if (originalVector.length > 0) {
        expect(Math.abs(cosineSimilarity(originalVector, decoded) - 1)).toBeLessThan(1e-6);
      }
    }
    // Vectors use float32 precision, so the delta is small but not zero.
    expect(parsed!.entries.one!.vector).toEqual(Array.from(new Float32Array(original.one)));
    // Downstream scoring helpers keep working on the decoded number[] values.
    const scores = scoreCandidateVectors(original.one, {
      one: parsed!.entries.one!.vector,
      beta: parsed!.entries.tiny!.vector,
    });
    expect(scores.one).toBeGreaterThan(0.999999);
    expect(Number.isFinite(scores.beta!)).toBe(true);
  });

  test("parses legacy raw number[] caches and mixed-cache metadata", () => {
    const parsed = parseEmbeddingCache(legacyCache(), "world-1");
    expect(parsed).not.toBeNull();
    expect(parsed!.connection_id).toBe("conn-1");
    expect(parsed!.model).toBe("model-1");
    expect(parsed!.dimensions).toBe(4);
    expect(parsed!.input_type).toBe("passage");
    expect(parsed!.updatedAt).toBe(1234);
    expect(parsed!.entries.alpha).toEqual({
      labelHash: contentHash("alpha"),
      vector: [0.25, -0.5, 0.75, 0.1],
    });
  });

  test("rejects a cache for another world or schema", () => {
    expect(parseEmbeddingCache(legacyCache(), "world-2")).toBeNull();
    expect(parseEmbeddingCache({ ...legacyCache(), schemaVersion: 2 }, "world-1")).toBeNull();
    expect(parseEmbeddingCache(null, "world-1")).toBeNull();
  });

  test("decodes f32_b64 entries and skips malformed ones", () => {
    const valid = serializeEmbeddingCache({
      schemaVersion: 1,
      worldId: "world-1",
      connection_id: "conn-1",
      model: "model-1",
      dimensions: 4,
      input_type: "passage",
      entries: {
        good: { labelHash: contentHash("alpha"), vector: [0.25, -0.5, 0.75, 0.1] },
      },
      updatedAt: 7,
    });
    const raw = {
      ...valid,
      entries: {
        ...valid.entries,
        notBase64: { labelHash: "h1", vector: "not base64!" },
        truncated: { labelHash: "h2", vector: "AAAA" },
        oddBytes: { labelHash: "h3", vector: "AQID" },
        nonFinite: {
          labelHash: "h4",
          vector: Buffer.from(new Float32Array([NaN, 1, 1, 1]).buffer).toString("base64"),
        },
        missingHash: { vector: valid.entries.good!.vector },
        notAnEntry: "oops",
        numberArray: { labelHash: "h5", vector: [1, 2, 3, 4] },
      },
    };

    const parsed = parseEmbeddingCache(raw, "world-1");
    expect(parsed).not.toBeNull();
    expect(Object.keys(parsed!.entries).sort()).toEqual(["good", "numberArray"]);
    expect(parsed!.entries.good!.vector).toEqual(
      Array.from(new Float32Array([0.25, -0.5, 0.75, 0.1])),
    );
    expect(parsed!.entries.numberArray!.vector).toEqual([1, 2, 3, 4]);
  });

  test("unknown encodings do not crash and skip string vectors", () => {
    const parsed = parseEmbeddingCache(
      {
        schemaVersion: 1,
        worldId: "world-1",
        encoding: "f16_b64",
        connection_id: "conn-1",
        model: "model-1",
        dimensions: 4,
        input_type: "passage",
        entries: {
          stringy: { labelHash: "h1", vector: "AAAA" },
          numeric: { labelHash: "h2", vector: [1, 2, 3, 4] },
        },
        updatedAt: 9,
      },
      "world-1",
    );
    expect(parsed).not.toBeNull();
    expect(Object.keys(parsed!.entries)).toEqual(["numeric"]);
  });
});
