import { describe, expect, test } from "bun:test";
import {
  AUTO_GENERATION_COOLDOWN_MS,
  DEFAULT_MAP_SETTINGS,
  SETTINGS_LIMITS,
  roomFlagThreshold,
  autoGenerationAllowed,
  normalizeSettings,
} from "../src/core/settings.ts";

describe("phase 2 settings", () => {
  test("fills defaults and clamps every numeric range", () => {
    const settings = normalizeSettings({
      maxQuestionsPerBatch: 5000,
      maxChoiceOptions: 4,
      thresholds: { noulThreshold: 9, embeddingMatchThreshold: -2 },
      promptScope: "not-a-scope",
      autoRouteOnTurn: "yes",
    });
    expect(settings.maxQuestionsPerBatch).toBe(SETTINGS_LIMITS.maxQuestionsPerBatch.max);
    expect(settings.maxChoiceOptions).toBe(SETTINGS_LIMITS.maxChoiceOptions.min);
    expect(settings.thresholds.noulThreshold).toBe(1);
    expect(settings.thresholds.embeddingMatchThreshold).toBe(0);
    expect(settings.thresholds.choiceProbThreshold).toBe(
      DEFAULT_MAP_SETTINGS.thresholds.choiceProbThreshold,
    );
    expect(settings.promptScope).toBe("pov_with_neighbors");
    expect(settings.autoRouteOnTurn).toBe(true);
    expect(settings.injectMovePaths).toBe(false);
    expect(settings.autoRouteRoomFlags).toBe(false);
    expect(settings.autoGenerateUnmapped).toBe(false);
    expect(settings.decisionConnectionId).toBe("");
    expect(settings.embeddingConnectionId).toBe("");
    expect(settings.generationConnectionId).toBe("");
  });

  test("accepts the documented edge ranges and explicit ids", () => {
    const low = normalizeSettings({
      decisionConnectionId: "dec-1",
      embeddingConnectionId: "emb-1",
      generationConnectionId: "gen-1",
      maxQuestionsPerBatch: 8,
      maxChoiceOptions: 16,
      promptScope: "omniscient_dm",
      autoGenerateUnmapped: true,
      autoRouteRoomFlags: true,
      injectMovePaths: true,
    });
    expect(low.maxQuestionsPerBatch).toBe(8);
    expect(low.maxChoiceOptions).toBe(16);
    expect(low.promptScope).toBe("omniscient_dm");
    expect(low.autoGenerateUnmapped).toBe(true);
    expect(low.autoRouteRoomFlags).toBe(true);
    expect(low.injectMovePaths).toBe(true);
    expect(low.decisionConnectionId).toBe("dec-1");
    const high = normalizeSettings({ maxQuestionsPerBatch: 256, maxChoiceOptions: 250 });
    expect(high.maxQuestionsPerBatch).toBe(256);
    expect(high.maxChoiceOptions).toBe(250);
  });

  test("decision-driven room flags have a 0.85 floor", () => {
    const normal = normalizeSettings({ thresholds: { noulThreshold: 0.75 } });
    expect(roomFlagThreshold(normal)).toBe(0.85);
    const strict = normalizeSettings({ thresholds: { noulThreshold: 0.92 } });
    expect(roomFlagThreshold(strict)).toBe(0.92);
  });

  test("generation timeout defaults to 120s and clamps to 30..180 whole seconds", () => {
    expect(DEFAULT_MAP_SETTINGS.generationTimeoutSeconds).toBe(120);
    expect(normalizeSettings({}).generationTimeoutSeconds).toBe(120);
    expect(normalizeSettings({ generationTimeoutSeconds: undefined }).generationTimeoutSeconds).toBe(120);
    expect(normalizeSettings({ generationTimeoutSeconds: null }).generationTimeoutSeconds).toBe(120);
    expect(normalizeSettings({ generationTimeoutSeconds: Number.NaN }).generationTimeoutSeconds).toBe(120);
    expect(normalizeSettings({ generationTimeoutSeconds: "not-a-number" }).generationTimeoutSeconds).toBe(120);
    expect(normalizeSettings({ generationTimeoutSeconds: 1 }).generationTimeoutSeconds).toBe(30);
    expect(normalizeSettings({ generationTimeoutSeconds: 29.4 }).generationTimeoutSeconds).toBe(30);
    expect(normalizeSettings({ generationTimeoutSeconds: 9999 }).generationTimeoutSeconds).toBe(180);
    expect(normalizeSettings({ generationTimeoutSeconds: 90.4 }).generationTimeoutSeconds).toBe(90);
    expect(normalizeSettings({ generationTimeoutSeconds: 90.6 }).generationTimeoutSeconds).toBe(91);
  });

  test("unmapped auto-generation is opt-in and rate-limited per chat", () => {
    const base = normalizeSettings({});
    expect(autoGenerationAllowed(base, undefined, 1000)).toBe(false);
    const enabled = { ...base, autoGenerateUnmapped: true };
    expect(autoGenerationAllowed(enabled, undefined, 1000)).toBe(true);
    expect(
      autoGenerationAllowed(enabled, 1000, 1000 + AUTO_GENERATION_COOLDOWN_MS - 1),
    ).toBe(false);
    expect(
      autoGenerationAllowed(enabled, 1000, 1000 + AUTO_GENERATION_COOLDOWN_MS),
    ).toBe(true);
  });
});
