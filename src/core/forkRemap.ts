import {
  EMPTY_CHAT_KEY,
  contentHash,
  turnDedupeKey,
  type ChatDocument,
  type JournalEntry,
  type ProcessedTurn,
} from "./journal.ts";
import { cloneState } from "./journal.ts";

/** The subset of a host message needed for conservative prefix matching. */
export interface ForkMessage {
  id: string;
  is_user?: boolean;
  swipe_id?: number;
  content?: string;
}

export type ForkRemapMethod = "message_id_map" | "best_effort_fork_remap";

export interface ForkRemapResult {
  doc: ChatDocument;
  method: ForkRemapMethod;
  matched: number;
}

function stringMap(value: unknown): Record<string, string> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  let count = 0;
  const map: Record<string, string> = {};
  for (const [from, to] of Object.entries(value as Record<string, unknown>)) {
    if (typeof to !== "string" || !to || typeof from !== "string" || !from) continue;
    map[from] = to;
    count += 1;
  }
  return count > 0 ? map : null;
}

/**
 * Runtime hosts may attach a `messageIdMap` that is not in the 0.6.88 DTO.
 * Accept the common record shape and a small array-of-pairs alias without
 * ever throwing on malformed payload data.
 */
export function parseMessageIdMap(value: unknown): Record<string, string> | null {
  const direct = stringMap(value);
  if (direct) return direct;
  if (!Array.isArray(value)) return null;
  const map: Record<string, string> = {};
  for (const entry of value) {
    if (Array.isArray(entry) && typeof entry[0] === "string" && typeof entry[1] === "string") {
      map[entry[0]] = entry[1];
      continue;
    }
    if (!entry || typeof entry !== "object") continue;
    const record = entry as Record<string, unknown>;
    const from = record.from ?? record.source ?? record.parentId ?? record.oldId;
    const to = record.to ?? record.target ?? record.forkedId ?? record.newId;
    if (typeof from === "string" && typeof to === "string") map[from] = to;
  }
  return Object.keys(map).length > 0 ? map : null;
}

function fingerprint(message: ForkMessage): string {
  return [
    message.is_user ? "user" : "assistant",
    String(message.swipe_id ?? 0),
    contentHash(message.content ?? ""),
  ].join("|");
}

/**
 * Match from index 0 forward and stop at the first divergence. This never
 * guesses past a changed message, even if later messages happen to line up.
 */
export function matchForkPrefix(
  parentMessages: ForkMessage[],
  forkMessages: ForkMessage[],
): { map: Record<string, string>; matched: number } {
  const map: Record<string, string> = {};
  let matched = 0;
  const length = Math.min(parentMessages.length, forkMessages.length);
  for (let index = 0; index < length; index += 1) {
    const parent = parentMessages[index]!;
    const fork = forkMessages[index]!;
    if (fingerprint(parent) !== fingerprint(fork)) break;
    map[parent.id] = fork.id;
    matched += 1;
  }
  return { map, matched };
}

function remapEntryKey(
  entry: JournalEntry,
  map: Record<string, string>,
): { key: string; messageId?: string } | null {
  if (entry.key === EMPTY_CHAT_KEY) return { key: entry.key };
  const separator = entry.key.lastIndexOf(":");
  if (separator > 0) {
    const messageId = entry.key.slice(0, separator);
    const mapped = map[messageId];
    if (mapped) return { key: `${mapped}${entry.key.slice(separator)}`, messageId: mapped };
  }
  if (entry.messageId && map[entry.messageId]) {
    const swipe =
      entry.swipeId ?? 0;
    return { key: `${map[entry.messageId]}:${swipe}`, messageId: map[entry.messageId] };
  }
  return null;
}

/**
 * Build a fork document from the parent document without touching the parent.
 * Only entries attached to mapped messages (plus shared empty-chat entries)
 * survive. Derived tip state is materialized by the caller.
 */
export function remapChatDocumentForFork(input: {
  parentDoc: ChatDocument;
  parentMessages: ForkMessage[];
  forkMessages: ForkMessage[];
  forkChatId: string;
  messageIdMap?: unknown;
}): ForkRemapResult {
  const explicit = parseMessageIdMap(input.messageIdMap);
  const prefix = explicit
    ? { map: explicit, matched: Object.keys(explicit).length }
    : matchForkPrefix(input.parentMessages, input.forkMessages);
  const method: ForkRemapMethod = explicit
    ? "message_id_map"
    : "best_effort_fork_remap";

  const journal: JournalEntry[] = [];
  for (const entry of input.parentDoc.journal) {
    const remapped = remapEntryKey(entry, prefix.map);
    if (!remapped) continue;
    journal.push({
      ...entry,
      key: remapped.key,
      ...(remapped.messageId ? { messageId: remapped.messageId } : {}),
      before: structuredClone(entry.before),
      after: structuredClone(entry.after),
    });
  }

  const processedTurns: Record<string, ProcessedTurn> = {};
  for (const turn of Object.values(input.parentDoc.processedTurns ?? {})) {
    const mapped = prefix.map[turn.messageId];
    if (!mapped) continue;
    processedTurns[turnDedupeKey(mapped, turn.swipeId, turn.contentHash)] = {
      ...turn,
      messageId: mapped,
    };
  }

  const pendingUnmapped = (input.parentDoc.pendingUnmapped ?? []).flatMap((pending) => {
    if (!pending.messageId) return [{ ...pending }];
    const mapped = prefix.map[pending.messageId];
    if (!mapped) return [];
    return [{ ...pending, messageId: mapped }];
  });

  let lastSync = input.parentDoc.lastSync
    ? { ...input.parentDoc.lastSync, ...(input.parentDoc.lastSync.usage ? { usage: { ...input.parentDoc.lastSync.usage } } : {}) }
    : undefined;
  if (lastSync?.messageId) {
    const mapped = prefix.map[lastSync.messageId];
    if (!mapped) lastSync = undefined;
    else lastSync.messageId = mapped;
  }

  const baseline = cloneState(input.parentDoc.baseline);
  baseline.chatId = input.forkChatId;
  return {
    method,
    matched: prefix.matched,
    doc: {
      schemaVersion: input.parentDoc.schemaVersion,
      chatId: input.forkChatId,
      worldId: input.parentDoc.worldId,
      baseline,
      journal,
      revision: 1,
      processedTurns,
      ...(pendingUnmapped.length > 0 ? { pendingUnmapped } : {}),
      ...(lastSync ? { lastSync } : {}),
    },
  };
}
