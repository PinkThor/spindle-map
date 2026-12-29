import { describe, expect, test } from "bun:test";
import {
  describeLoreBooks,
  normalizeLoreBookOverrides,
  pruneLoreBookOverrides,
  resolveLoreBookSelected,
  resolveLoreBookSelectionIds,
  type LoreBookAssignment,
} from "../src/core/loreBooks.ts";

function book(overrides: Partial<LoreBookAssignment> = {}): LoreBookAssignment {
  return {
    id: "book",
    name: "Book",
    scope: "chat",
    entryCount: 1,
    defaultSelected: false,
    locked: false,
    ...overrides,
  };
}

const embedded = book({
  id: "embedded",
  name: "Embedded",
  scope: "character",
  defaultSelected: true,
  locked: true,
});
const lumibooks = book({
  id: "lumi",
  name: "LumiBooks",
  defaultSelected: true,
});
const chat = book({ id: "chat", name: "Chat" });
const global = book({ id: "global", name: "Global", scope: "global" });
const persona = book({ id: "persona", name: "Persona", scope: "persona" });

describe("Phase 4 book selection", () => {
  test("embedded character books are always selected, including against a false override or an omitted explicit id", () => {
    expect(resolveLoreBookSelected(embedded)).toBe(true);
    expect(resolveLoreBookSelected(embedded, { overrides: { embedded: false } })).toBe(true);
    expect(
      resolveLoreBookSelected(embedded, { includedBookIds: [] }),
    ).toBe(true);
    expect(
      resolveLoreBookSelected(embedded, {
        overrides: { embedded: false },
        includedBookIds: ["chat"],
      }),
    ).toBe(true);
  });

  test("LumiBooks default on when no override exists and can be turned off", () => {
    expect(resolveLoreBookSelected(lumibooks)).toBe(true);
    expect(resolveLoreBookSelected(lumibooks, { overrides: { lumi: false } })).toBe(false);
    expect(resolveLoreBookSelected(lumibooks, { overrides: { lumi: true } })).toBe(true);
    expect(resolveLoreBookSelected(lumibooks, { includedBookIds: [] })).toBe(false);
  });

  test("chat, global, and persona books default off and require an explicit override", () => {
    for (const candidate of [chat, global, persona]) {
      expect(resolveLoreBookSelected(candidate)).toBe(false);
      expect(
        resolveLoreBookSelected(candidate, { overrides: { [candidate.id]: false } }),
      ).toBe(false);
      expect(
        resolveLoreBookSelected(candidate, { overrides: { [candidate.id]: true } }),
      ).toBe(true);
      expect(
        resolveLoreBookSelected(candidate, { includedBookIds: [candidate.id] }),
      ).toBe(true);
    }
  });

  test("explicit included ids ignore missing books and override persisted defaults for unlocked books", () => {
    const ids = resolveLoreBookSelectionIds([embedded, lumibooks, chat, global], {
      overrides: { chat: true, global: true },
      includedBookIds: ["chat", "missing", "chat"],
    });
    expect(ids).toEqual(["embedded", "chat"]);
  });

  test("normalization and pruning only retain assigned boolean overrides", () => {
    expect(
      normalizeLoreBookOverrides({
        chat: true,
        global: false,
        bad: "yes",
        worse: 1,
        "": true,
      }),
    ).toEqual({ chat: true, global: false });
    expect(normalizeLoreBookOverrides(null)).toEqual({});
    expect(
      pruneLoreBookOverrides([embedded, lumibooks, chat], {
        embedded: true,
        lumi: false,
        chat: true,
        detached: true,
      }),
    ).toEqual({ embedded: true, lumi: false, chat: true });
  });

  test("description keeps narrowest scopes first and carries default and selected flags", () => {
    const described = describeLoreBooks([global, chat, embedded, persona], {
      overrides: { chat: true },
    });
    expect(described.map((item) => item.id)).toEqual([
      "embedded",
      "persona",
      "chat",
      "global",
    ]);
    expect(described.map((item) => item.selected)).toEqual([
      true,
      false,
      true,
      false,
    ]);
  });
});
