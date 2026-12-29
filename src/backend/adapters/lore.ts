import type {
  ActivatedWorldInfoEntryDTO,
  CharacterDTO,
  ChatDTO,
  WorldBookEntryDTO,
} from "lumiverse-spindle-types";
import {
  LORE_SCOPE_PRIORITY,
  type LoreActivation,
  type LoreEntryInput,
  type LoreScope,
} from "../../core/loreIngest.ts";
import {
  resolveLoreBookSelectionIds,
  type LoreBookAssignment,
  type LoreBookOverrides,
} from "../../core/loreBooks.ts";
import { host } from "../runtime.ts";

export interface LoreSourceStatus {
  permissionGranted: boolean;
  hasSources: boolean;
  reason?: string;
  assignedBooks: LoreBookAssignment[];
}

export interface LoreSourceLoad extends LoreSourceStatus {
  entries: LoreEntryInput[];
  selectedBookIds: string[];
}

export interface LoreScanOptions {
  /** Count entries for the picker (metadata-only status). */
  includeCounts?: boolean;
}

export interface LoreLoadOptions {
  overrides?: LoreBookOverrides | null;
  /**
   * Omit to use the resolved default plus persisted overrides. Locked
   * character-embedded books are still included when this list omits them.
   */
  includedBookIds?: readonly string[];
}

/**
 * Read-only source adapter for Tier 3 generation. Only list/get/getActivated/
 * getGlobal and entries list/get are ever called; this extension never writes
 * world books or changes global activation.
 */
export interface LoreSourceAdapter {
  scan(
    chatId: string,
    userId: string,
    options?: LoreScanOptions,
  ): Promise<LoreSourceStatus>;
  status(chatId: string, userId: string): Promise<LoreSourceStatus>;
  load(
    chatId: string,
    userId: string,
    options?: LoreLoadOptions,
  ): Promise<LoreSourceLoad>;
}

const PERMISSION_REASON = "World Books permission is not granted.";
const UNAVAILABLE_REASON = "World Books API is unavailable on this host.";
const READ_FAILED_REASON = "Active lore sources could not be read.";
const PAGE_SIZE = 200;
const MAX_PAGES = 100;
const LUMIBOOKS_NAME = /^lumibooks(?:\s+codex)?\b/i;

interface AttachmentContext {
  chat: ChatDTO | null;
  characterIds: string[];
  characterBooks: Map<string, Set<string>>;
  chatBooks: Set<string>;
  lumibooksBookIds: Set<string>;
  globalBooks: Set<string>;
  activated: ActivatedWorldInfoEntryDTO[];
}

function isLoreScope(value: unknown): value is LoreScope {
  return (
    value === "character" ||
    value === "persona" ||
    value === "chat" ||
    value === "global"
  );
}

function stringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is string => typeof item === "string" && item.trim().length > 0,
  );
}

function narrowestScope(a: LoreScope, b: LoreScope): LoreScope {
  return LORE_SCOPE_PRIORITY[a] >= LORE_SCOPE_PRIORITY[b] ? a : b;
}

function permissionStatus(api: ReturnType<typeof host>): LoreSourceStatus {
  if (!api.world_books) {
    return {
      permissionGranted: false,
      hasSources: false,
      reason: UNAVAILABLE_REASON,
      assignedBooks: [],
    };
  }
  if (api.permissions && typeof api.permissions.has === "function") {
    let granted = false;
    try {
      granted = api.permissions.has("world_books");
    } catch {
      granted = false;
    }
    if (!granted) {
      return {
        permissionGranted: false,
        hasSources: false,
        reason: PERMISSION_REASON,
        assignedBooks: [],
      };
    }
  }
  return { permissionGranted: true, hasSources: false, assignedBooks: [] };
}

function isPermissionDenied(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? "");
  return /permission not granted|permission denied|PERMISSION_DENIED/i.test(message);
}

function chatBookIds(chat: ChatDTO | null): string[] {
  if (!chat) return [];
  const metadata = chat.metadata ?? {};
  const scalar = (value: unknown): string[] =>
    typeof value === "string" && value.trim() ? [value] : [];
  const ids = new Set<string>([
    ...stringArray(metadata.chat_world_book_ids),
    ...scalar(metadata.lumibooks_book_id),
    ...scalar(metadata.lumibooks_codex_book_id),
  ]);
  return [...ids];
}

function chatLumiBookIds(chat: ChatDTO | null): Set<string> {
  const metadata = chat?.metadata ?? {};
  const scalar = (value: unknown): string[] =>
    typeof value === "string" && value.trim() ? [value] : [];
  return new Set<string>([
    ...scalar(metadata.lumibooks_book_id),
    ...scalar(metadata.lumibooks_codex_book_id),
  ]);
}

function chatCharacterIds(chat: ChatDTO | null): string[] {
  if (!chat) return [];
  const ids = new Set<string>();
  if (typeof chat.character_id === "string" && chat.character_id) {
    ids.add(chat.character_id);
  }
  const groupIds = stringArray((chat.metadata ?? {}).character_ids);
  for (const id of groupIds) ids.add(id);
  return [...ids];
}

async function attachmentContext(
  api: ReturnType<typeof host>,
  chatId: string,
  userId: string,
): Promise<AttachmentContext> {
  const chat = await api.chats.get(chatId, userId).catch(() => null);
  const characterIds = chatCharacterIds(chat);
  const characterBooks = new Map<string, Set<string>>();
  for (const characterId of characterIds) {
    let character: CharacterDTO | null = null;
    try {
      character = await api.characters.get(characterId, userId);
    } catch {
      character = null;
    }
    for (const bookId of character?.world_book_ids ?? []) {
      if (typeof bookId !== "string" || !bookId) continue;
      const owners = characterBooks.get(bookId) ?? new Set<string>();
      owners.add(characterId);
      characterBooks.set(bookId, owners);
    }
  }
  const globalBooks = new Set<string>(
    await api.world_books.getGlobal(userId).catch(() => []),
  );
  let activated: ActivatedWorldInfoEntryDTO[] = [];
  try {
    activated = await api.world_books.getActivated(chatId, userId);
  } catch (error) {
    if (isPermissionDenied(error)) throw error;
    activated = [];
  }
  return {
    chat,
    characterIds,
    characterBooks,
    chatBooks: new Set(chatBookIds(chat)),
    lumibooksBookIds: chatLumiBookIds(chat),
    globalBooks,
    activated,
  };
}

function activationFor(entry: WorldBookEntryDTO, scope: LoreScope): LoreActivation {
  if (entry.constant) return "constant";
  if (scope === "global") return "global";
  if (scope === "character") return "character";
  return "attached";
}

function toEntry(
  entry: WorldBookEntryDTO,
  bookId: string,
  bookName: string,
  scope: LoreScope,
  source: string,
  activation?: LoreActivation,
  score?: number,
): LoreEntryInput {
  return {
    id: entry.id,
    bookId,
    bookName,
    scope,
    label: entry.comment || entry.key?.[0] || entry.id,
    keys: [...(entry.key ?? []), ...(entry.keysecondary ?? [])],
    content: entry.content ?? "",
    constant: entry.constant,
    disabled: entry.disabled,
    source,
    activation: activation ?? activationFor(entry, scope),
    score,
  };
}

async function loadBookEntries(
  api: ReturnType<typeof host>,
  bookId: string,
  userId: string,
): Promise<WorldBookEntryDTO[]> {
  const entries: WorldBookEntryDTO[] = [];
  let offset = 0;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const response = await api.world_books.entries.list(bookId, {
      limit: PAGE_SIZE,
      offset,
      userId,
    });
    const data = response?.data ?? [];
    entries.push(...data);
    offset += data.length;
    if (data.length === 0 || offset >= (response?.total ?? 0)) break;
  }
  return entries;
}

async function loadBookCount(
  api: ReturnType<typeof host>,
  bookId: string,
  userId: string,
): Promise<number> {
  try {
    const response = await api.world_books.entries.list(bookId, {
      limit: 1,
      offset: 0,
      userId,
    });
    if (typeof response?.total === "number") return Math.max(0, response.total);
    return response?.data?.length ?? 0;
  } catch (error) {
    if (isPermissionDenied(error)) throw error;
    return 0;
  }
}

function bookMetadata(book: { metadata?: Record<string, unknown> } | null): Record<string, unknown> {
  return book?.metadata && typeof book.metadata === "object" ? book.metadata : {};
}

/**
 * LumiBooks marks its chat-scoped summary and codex mirror books in chat
 * metadata (lumibooks_book_id / lumibooks_codex_book_id) and on the books
 * themselves (lumibooks_chat_id / lumibooks_codex_chat_id / other
 * lumibooks_* keys). The name prefix is a last-resort compatibility fallback.
 */
function isLumibooksBook(
  context: AttachmentContext,
  bookId: string,
  bookName: string,
  book: { metadata?: Record<string, unknown> } | null,
): boolean {
  if (context.lumibooksBookIds.has(bookId)) return true;
  const metadata = bookMetadata(book);
  if (Object.keys(metadata).some((key) => key.startsWith("lumibooks_"))) return true;
  return LUMIBOOKS_NAME.test(bookName);
}

/**
 * CharacterDTO only exposes combined `world_book_ids`; the embedded-vs-linked
 * distinction is on the linked book's metadata. Lumiverse sets
 * `metadata.source: "character"` plus `source_character_id` for a character's
 * embedded lorebook import; separately linked books do not carry that pair.
 */
function isEmbeddedCharacterBook(
  context: AttachmentContext,
  book: { metadata?: Record<string, unknown> } | null,
  characterOwners: Set<string> | undefined,
): boolean {
  const metadata = bookMetadata(book);
  if (metadata.source !== "character") return false;
  const sourceCharacterId =
    typeof metadata.source_character_id === "string"
      ? metadata.source_character_id
      : null;
  if (sourceCharacterId) return context.characterIds.includes(sourceCharacterId);
  return Boolean(characterOwners && characterOwners.size > 0);
}

function addScope(
  scopes: Map<string, LoreScope>,
  bookId: string,
  scope: LoreScope,
): void {
  if (!bookId) return;
  const previous = scopes.get(bookId);
  scopes.set(bookId, previous ? narrowestScope(previous, scope) : scope);
}

async function collectAssignments(
  api: ReturnType<typeof host>,
  context: AttachmentContext,
  userId: string,
  includeCounts: boolean,
): Promise<LoreBookAssignment[]> {
  const scopes = new Map<string, LoreScope>();
  for (const bookId of context.chatBooks) addScope(scopes, bookId, "chat");
  for (const bookId of context.characterBooks.keys()) addScope(scopes, bookId, "character");
  for (const bookId of context.globalBooks) addScope(scopes, bookId, "global");
  for (const active of context.activated) {
    if (!active.bookId || !isLoreScope(active.bookSource)) continue;
    // Persona attachment metadata is unavailable without the personas
    // permission, so an activated persona entry is the only way to surface
    // that assigned book. For every other scope an activated entry may narrow
    // a known attachment's scope, but it must never add an unassigned library
    // book to the picker.
    if (active.bookSource === "persona" || scopes.has(active.bookId)) {
      addScope(scopes, active.bookId, active.bookSource);
    }
  }

  const books: LoreBookAssignment[] = [];
  for (const [bookId, scope] of scopes) {
    let book: {
      id: string;
      name: string;
      metadata: Record<string, unknown>;
    } | null = null;
    try {
      book = await api.world_books.get(bookId, userId);
    } catch (error) {
      if (isPermissionDenied(error)) throw error;
      book = null;
    }
    const name = book?.name || bookId;
    const lumiBooks = isLumibooksBook(context, bookId, name, book);
    const locked =
      scope === "character" &&
      isEmbeddedCharacterBook(context, book, context.characterBooks.get(bookId));
    books.push({
      id: bookId,
      name,
      scope,
      entryCount: includeCounts ? await loadBookCount(api, bookId, userId) : 0,
      defaultSelected: locked || lumiBooks,
      locked,
      ...(lumiBooks ? { lumibooks: true } : {}),
    });
  }
  return books;
}

async function scanBooks(
  api: ReturnType<typeof host>,
  chatId: string,
  userId: string,
  includeCounts: boolean,
): Promise<LoreSourceStatus> {
  const initial = permissionStatus(api);
  if (!initial.permissionGranted) return initial;
  try {
    const context = await attachmentContext(api, chatId, userId);
    const assignedBooks = await collectAssignments(api, context, userId, includeCounts);
    return {
      permissionGranted: true,
      hasSources: assignedBooks.length > 0,
      assignedBooks,
    };
  } catch (error) {
    if (isPermissionDenied(error)) {
      return {
        permissionGranted: false,
        hasSources: false,
        reason: PERMISSION_REASON,
        assignedBooks: [],
      };
    }
    return {
      permissionGranted: true,
      hasSources: false,
      reason: READ_FAILED_REASON,
      assignedBooks: [],
    };
  }
}

/**
 * World Books source. It always asks the host for keyword/vector-activated
 * entries, then merges all entries from selected chat/character/global books.
 * The latter is essential for Tier 3: a new or quiet chat may have little or
 * no keyword activation while its setting books still contain the locations
 * and era facts the generator needs.
 *
 * Persona-attached books that never activate are intentionally not enumerated;
 * that would require the personas permission, which this extension does not
 * request. Activated persona books appear as assigned books through
 * getActivated and default unchecked.
 *
 * Unselected books are never enumerated and their activated entries are
 * filtered before entries.get, so the picker's short-circuit is complete.
 */
export const worldBooksLoreSource: LoreSourceAdapter = {
  async scan(
    chatId: string,
    userId: string,
    options: LoreScanOptions = {},
  ): Promise<LoreSourceStatus> {
    return scanBooks(
      host(),
      chatId,
      userId,
      options.includeCounts !== false,
    );
  },

  async status(chatId: string, userId: string): Promise<LoreSourceStatus> {
    return this.scan(chatId, userId, { includeCounts: true });
  },

  async load(
    chatId: string,
    userId: string,
    options: LoreLoadOptions = {},
  ): Promise<LoreSourceLoad> {
    const api = host();
    const initial = permissionStatus(api);
    if (!initial.permissionGranted) {
      return { ...initial, entries: [], selectedBookIds: [] };
    }
    try {
      const context = await attachmentContext(api, chatId, userId);
      const books = await collectAssignments(api, context, userId, false);
      const eligibleBooks = books;
      const selectedBookIds = resolveLoreBookSelectionIds(eligibleBooks, {
        overrides: options.overrides ?? {},
        includedBookIds: options.includedBookIds,
      });
      const selected = new Set(selectedBookIds);
      const selectedBooks = new Map(
        eligibleBooks
          .filter((book) => selected.has(book.id))
          .map((book) => [book.id, book]),
      );
      const entries: LoreEntryInput[] = [];
      const seen = new Set<string>();

      // Keyword/vector-activated entries are the primary source. Filter before
      // entries.get so an unchecked book costs zero entry-content reads.
      for (const active of context.activated) {
        const entryId = active.id;
        const bookId = active.bookId;
        if (!entryId || !bookId) continue;
        const book = selectedBooks.get(bookId);
        if (!book) continue;
        let detail: WorldBookEntryDTO | null = null;
        try {
          detail = await api.world_books.entries.get(entryId, userId);
        } catch (error) {
          if (isPermissionDenied(error)) throw error;
          detail = null;
        }
        if (!detail || detail.disabled) continue;
        const key = `${bookId}\u0000${entryId}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const sourceScope = isLoreScope(active.bookSource) ? active.bookSource : book.scope;
        const scope = narrowestScope(sourceScope, book.scope);
        const activation: LoreActivation =
          active.source === "vector" ? "vector" : "keyword";
        entries.push(
          toEntry(
            detail,
            bookId,
            book.name,
            scope,
            "activated",
            activation,
            active.score,
          ),
        );
      }

      // Enumeration covers Turn 0 and settings that are not keyword active
      // yet. Only selected books reach entries.list.
      for (const book of selectedBooks.values()) {
        let bookEntries: WorldBookEntryDTO[] = [];
        try {
          bookEntries = await loadBookEntries(api, book.id, userId);
        } catch (error) {
          if (isPermissionDenied(error)) throw error;
          continue;
        }
        for (const bookEntry of bookEntries) {
          if (bookEntry.disabled) continue;
          const key = `${book.id}\u0000${bookEntry.id}`;
          if (seen.has(key)) continue;
          seen.add(key);
          entries.push(
            toEntry(
              bookEntry,
              book.id,
              book.name,
              book.scope,
              "book",
            ),
          );
        }
      }

      return {
        permissionGranted: true,
        hasSources: books.length > 0,
        assignedBooks: books,
        selectedBookIds,
        entries,
      };
    } catch (error) {
      if (isPermissionDenied(error)) {
        return {
          permissionGranted: false,
          hasSources: false,
          reason: PERMISSION_REASON,
          assignedBooks: [],
          selectedBookIds: [],
          entries: [],
        };
      }
      return {
        permissionGranted: true,
        hasSources: false,
        reason: READ_FAILED_REASON,
        assignedBooks: [],
        selectedBookIds: [],
        entries: [],
      };
    }
  },
};
