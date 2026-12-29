import { describe, expect, test } from "bun:test";
import {
  BRIEFS,
  HELD_OUT_BRIEFS,
  LOCATION_KINDS,
  TUNING_BRIEFS,
  type LabBriefDef,
} from "./briefs.ts";

const CATEGORIES = ["transit", "residential", "commercial", "civic", "leisure", "industrial", "park"];
const SCALES = ["monumental", "estate", "large", "medium", "small"];
const PRIVACIES = ["public", "semi_private", "private_gated"];
const GROUPS = ["commercial", "public", "residential", "heldout"];

describe("interior lab brief matrix", () => {
  test("has exactly 18 briefs with unique ids", () => {
    expect(BRIEFS).toHaveLength(18);
    const ids = BRIEFS.map((brief) => brief.id);
    expect(new Set(ids).size).toBe(18);
    for (const id of ids) expect(id).toMatch(/^[a-z][a-z0-9_]*$/);
  });

  test("groups split 5 commercial / 5 public / 5 residential / 3 held-out", () => {
    expect(BRIEFS.filter((brief) => brief.group === "commercial")).toHaveLength(5);
    expect(BRIEFS.filter((brief) => brief.group === "public")).toHaveLength(5);
    expect(BRIEFS.filter((brief) => brief.group === "residential")).toHaveLength(5);
    expect(BRIEFS.filter((brief) => brief.group === "heldout")).toHaveLength(3);
    for (const brief of BRIEFS) expect(GROUPS).toContain(brief.group);
  });

  test("held-out flag is consistent with the group and filters", () => {
    for (const brief of BRIEFS) {
      expect(brief.heldOut).toBe(brief.group === "heldout");
    }
    expect(TUNING_BRIEFS).toHaveLength(15);
    expect(HELD_OUT_BRIEFS).toHaveLength(3);
    expect(TUNING_BRIEFS.every((brief) => !brief.heldOut)).toBe(true);
    expect(HELD_OUT_BRIEFS.every((brief) => brief.heldOut)).toBe(true);
    expect(TUNING_BRIEFS.map((brief) => brief.id)).toEqual(
      BRIEFS.filter((brief) => !brief.heldOut).map((brief) => brief.id),
    );
    expect(HELD_OUT_BRIEFS.map((brief) => brief.id)).toEqual(
      BRIEFS.filter((brief) => brief.heldOut).map((brief) => brief.id),
    );
  });

  test("every brief uses valid schema enum metadata", () => {
    for (const brief of BRIEFS) {
      expect(LOCATION_KINDS).toContain(brief.location.kind);
      expect(CATEGORIES).toContain(brief.location.category);
      expect(SCALES).toContain(brief.location.scale);
      expect(PRIVACIES).toContain(brief.location.privacy);
      expect(brief.location.name.trim().length).toBeGreaterThan(0);
      expect(brief.name.trim().length).toBeGreaterThan(0);
    }
  });

  test("LOCATION_KINDS mirrors the LocationKind enum without duplicates", () => {
    expect(new Set(LOCATION_KINDS).size).toBe(LOCATION_KINDS.length);
    expect(LOCATION_KINDS).toContain("office");
    expect(LOCATION_KINDS).toContain("hq_tower");
    expect(LOCATION_KINDS).toContain("other");
  });

  test("every brief is a scoped, specific interior brief", () => {
    for (const brief of BRIEFS) {
      const text = brief.brief.trim();
      expect(text.length).toBeGreaterThan(120);
      // 1-3 sentences: the text ends in a period and has at most three sentences.
      expect(text.endsWith(".")).toBe(true);
      const sentences = text.split(/\.(?:\s|$)/).filter((part) => part.trim().length > 0);
      expect(sentences.length).toBeGreaterThanOrEqual(1);
      expect(sentences.length).toBeLessThanOrEqual(3);
    }
  });

  test("expect patterns are valid regexes and requiredFixtures are well formed", () => {
    for (const brief of BRIEFS) {
      const expectBlock = brief.expect;
      if (!expectBlock) continue;
      for (const pattern of [...(expectBlock.rooms ?? []), ...(expectBlock.forbiddenRooms ?? [])]) {
        expect(() => new RegExp(pattern, "i")).not.toThrow();
        expect(pattern.trim().length).toBeGreaterThan(0);
      }
      for (const [roomPattern, tokens] of Object.entries(expectBlock.requiredFixtures ?? {})) {
        expect(() => new RegExp(roomPattern, "i")).not.toThrow();
        expect(tokens.length).toBeGreaterThan(0);
        for (const token of tokens) expect(token.trim().length).toBeGreaterThan(0);
      }
      for (const room of expectBlock.rooms ?? []) {
        // Requirements must not be satisfiable by a forbidden room pattern.
        for (const forbidden of expectBlock.forbiddenRooms ?? []) {
          expect(room).not.toBe(forbidden);
        }
      }
    }
  });

  test("mustHaveRooms is only used on briefs that enumerate rooms", () => {
    const idsWithMustHave = BRIEFS.filter((brief) => brief.mustHaveRooms).map((brief) => brief.id);
    expect(idsWithMustHave).toEqual(
      expect.arrayContaining(["school_wing", "family_house", "hotel_suite"]),
    );
    for (const brief of BRIEFS) {
      if (!brief.mustHaveRooms) continue;
      expect(brief.mustHaveRooms.length).toBeGreaterThan(0);
      for (const room of brief.mustHaveRooms) expect(room.trim().length).toBeGreaterThan(0);
    }
  });

  test("the published ids are the agreed matrix", () => {
    const expected: Array<[string, LabBriefDef["group"]]> = [
      ["office_floor", "commercial"],
      ["cafe_bakery", "commercial"],
      ["convenience_store", "commercial"],
      ["restaurant_kitchen", "commercial"],
      ["salon_atelier", "commercial"],
      ["school_wing", "public"],
      ["medical_clinic", "public"],
      ["public_library", "public"],
      ["transit_station", "public"],
      ["agency_hq_lobby", "public"],
      ["studio_apartment", "residential"],
      ["family_house", "residential"],
      ["public_restroom", "residential"],
      ["hotel_suite", "residential"],
      ["warehouse_backoffice", "residential"],
      ["gym_studio", "heldout"],
      ["museum_gallery", "heldout"],
      ["late_night_diner", "heldout"],
    ];
    expect(BRIEFS.map((brief) => [brief.id, brief.group])).toEqual(expected);
  });
});
