import { LORE_SCOPE_PRIORITY, type LoreScope } from "./loreIngest.ts";

/** Metadata-only book assignment resolved from the chat's attached sources. */
export interface LoreBookAssignment {
  id: string;
  name: string;
  scope: LoreScope;
  entryCount: number;
  /** True when the book is on unless the user unchecks it. */
  defaultSelected: boolean;
  /** True for a character-embedded lorebook; it can never be unchecked. */
  locked: boolean;
  /** True when this is an attached LumiBooks summary/codex book. */
  lumibooks?: boolean;
}

export interface LoreBookChoice extends LoreBookAssignment {
  selected: boolean;
}

export type LoreBookOverrides = Record<string, boolean>;

export interface LoreBookSelectionOptions {
  overrides?: LoreBookOverrides | null;
  /**
   * Explicit book selection supplied by a caller. When omitted, the resolved
   * default and persisted per-book overrides decide. Locked books are always
   * included, even when this list omits them.
   */
  includedBookIds?: readonly string[];
}

export function normalizeLoreBookOverrides(value: unknown): LoreBookOverrides {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const result: LoreBookOverrides = {};
  for (const [id, selected] of Object.entries(value as Record<string, unknown>)) {
    if (id && typeof selected === "boolean") result[id] = selected;
  }
  return result;
}

/** Keep only overrides for books still attached to the chat. */
export function pruneLoreBookOverrides(
  books: readonly LoreBookAssignment[],
  overrides: LoreBookOverrides,
): LoreBookOverrides {
  const assigned = new Set(books.map((book) => book.id));
  const result: LoreBookOverrides = {};
  for (const [id, selected] of Object.entries(overrides)) {
    if (assigned.has(id)) result[id] = selected;
  }
  return result;
}

/**
 * Resolve one book's selection from the three-tier rule:
 * embedded books are locked on; otherwise an explicit list wins, then a
 * persisted override, then the book's default (LumiBooks on, others off).
 */
export function resolveLoreBookSelected(
  book: LoreBookAssignment,
  options: LoreBookSelectionOptions = {},
): boolean {
  if (book.locked) return true;
  if (options.includedBookIds !== undefined) {
    return options.includedBookIds.includes(book.id);
  }
  const overrides = options.overrides ?? {};
  if (Object.prototype.hasOwnProperty.call(overrides, book.id)) {
    return overrides[book.id] === true;
  }
  return book.defaultSelected;
}

export function describeLoreBooks(
  books: readonly LoreBookAssignment[],
  options: LoreBookSelectionOptions = {},
): LoreBookChoice[] {
  const sorted = [...books].sort(
    (a, b) =>
      LORE_SCOPE_PRIORITY[b.scope] - LORE_SCOPE_PRIORITY[a.scope] ||
      a.name.localeCompare(b.name) ||
      a.id.localeCompare(b.id),
  );
  return sorted.map((book) => ({
    ...book,
    selected: resolveLoreBookSelected(book, options),
  }));
}

export function resolveLoreBookSelectionIds(
  books: readonly LoreBookAssignment[],
  options: LoreBookSelectionOptions = {},
): string[] {
  return books
    .filter((book) => resolveLoreBookSelected(book, options))
    .map((book) => book.id);
}
