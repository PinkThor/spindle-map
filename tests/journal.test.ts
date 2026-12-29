import { describe, expect, test } from "bun:test";
import { createDemoChatState, createLoftVariant } from "../src/core/fixtures.ts";
import {
  appendEntry,
  applyEntry,
  contentHash,
  createChatDocument,
  EMPTY_CHAT_KEY,
  lastActiveEntry,
  markEntriesStale,
  markMessageStale,
  materializeChat,
  messageKey,
  removeEntry,
  revertEntry,
  type JournalEntry,
} from "../src/core/journal.ts";
import { setEntityParent, type MutationEnv } from "../src/core/reducer.ts";

const slotId = "main_apartment";

function env(): MutationEnv {
  return {
    variants: { [slotId]: createLoftVariant() },
    getLocationForSlot: () => "maple_house",
  };
}

function personTo(roomId: string) {
  const before = createDemoChatState();
  const result = setEntityParent(
    before,
    env(),
    "persona:alex",
    { kind: "room_root", slotId, roomId },
  );
  if (!result.ok) throw new Error(result.error.message);
  return { before, after: result.state };
}

function withEntry(
  doc: ReturnType<typeof createChatDocument>,
  key: string,
  before: ReturnType<typeof createDemoChatState>,
  after: ReturnType<typeof createDemoChatState>,
  messageId = "m1",
  swipeId = 0,
): { doc: ReturnType<typeof createChatDocument>; entry: JournalEntry } {
  return appendEntry(doc, {
    key,
    messageId,
    swipeId,
    source: "manual",
    before,
    after,
    contentHash: contentHash(JSON.stringify(after)),
    label: "move persona",
  });
}

describe("event-sourced chat journal", () => {
  test("rewinds and replays only the active message/swipe spine", () => {
    const first = personTo("l_living");
    const alternate = personTo("l_bath");
    let doc = createChatDocument("chat-1", first.before);
    doc = withEntry(doc, messageKey("m1", 0), first.before, first.after).doc;
    doc = withEntry(doc, messageKey("m1", 1), alternate.before, alternate.after, "m1", 1).doc;

    const atSwipeZero = materializeChat(doc, new Set([messageKey("m1", 0)]));
    expect(atSwipeZero.entities["persona:alex"]!.roomId).toBe("l_living");
    const atSwipeOne = materializeChat(doc, new Set([messageKey("m1", 1)]));
    expect(atSwipeOne.entities["persona:alex"]!.roomId).toBe("l_bath");
    const atBase = materializeChat(doc, new Set());
    expect(atBase.entities["persona:alex"]!.roomId).toBe("l_entry");
  });

  test("always applies base manual entries with the empty key", () => {
    const move = personTo("l_kitchen");
    const initial = createChatDocument("chat-2", move.before);
    const manual = appendEntry(initial, {
      key: EMPTY_CHAT_KEY,
      source: "manual",
      before: move.before,
      after: move.after,
      label: "pre-history manual move",
    });
    const doc = manual.doc;
    const state = materializeChat(doc, new Set([messageKey("other", 0)]));
    expect(state.entities["persona:alex"]!.roomId).toBe("l_kitchen");
  });

  test("stores reversible before/after values", () => {
    const move = personTo("l_living");
    const doc = createChatDocument("chat-3", move.before);
    const entry = appendEntry(doc, {
      key: messageKey("m1", 0),
      source: "decision",
      before: move.before,
      after: move.after,
    }).entry;
    const applied = applyEntry(move.before, entry);
    expect(applied.entities["persona:alex"]!.roomId).toBe("l_living");
    const reverted = revertEntry(applied, entry);
    expect(reverted).toEqual(move.before);
    expect(entry.before.entities?.["persona:alex"]?.roomId).toBe("l_entry");
    expect(entry.after.entities?.["persona:alex"]?.roomId).toBe("l_living");
  });

  test("marks entries stale on edits and never silently re-runs decisions", () => {
    const move = personTo("l_living");
    let doc = createChatDocument("chat-4", move.before);
    doc = withEntry(doc, messageKey("m1", 0), move.before, move.after).doc;
    const stale = markMessageStale(doc, "m1", 0);
    expect(stale.changed).toBe(1);
    expect(stale.doc.journal[0]!.stale).toBe(true);
    expect(materializeChat(stale.doc, new Set([messageKey("m1", 0)])).entities["persona:alex"]!.roomId).toBe(
      "l_living",
    );
    const byKey = markEntriesStale(stale.doc, messageKey("m1", 0), false);
    expect(byKey.changed).toBe(1);
    expect(byKey.doc.journal[0]!.stale).toBe(false);
  });

  test("selects and removes the last active entry without pruning the journal", () => {
    const move = personTo("l_living");
    let doc = createChatDocument("chat-5", move.before);
    doc = withEntry(doc, messageKey("m1", 0), move.before, move.after).doc;
    doc = withEntry(doc, messageKey("m1", 1), move.before, move.after, "m1", 1).doc;
    const active = new Set([messageKey("m1", 1)]);
    expect(lastActiveEntry(doc, active)!.swipeId).toBe(1);
    const removed = removeEntry(doc, lastActiveEntry(doc, active)!.id);
    expect(removed.removed).not.toBeNull();
    expect(removed.doc.journal).toHaveLength(1);
    expect(materializeChat(removed.doc, active).entities["persona:alex"]!.roomId).toBe("l_entry");
    expect(lastActiveEntry(removed.doc, active)).toBeNull();
  });


  test("derives message id, swipe id, and a content hash from a keyed manual entry", () => {
    const move = personTo("l_kitchen");
    let doc = createChatDocument("chat-key", move.before);
    const entry = appendEntry(doc, {
      key: "message-abc:3",
      source: "manual",
      before: move.before,
      after: move.after,
    }).entry;
    expect(entry.messageId).toBe("message-abc");
    expect(entry.swipeId).toBe(3);
    expect(entry.contentHash).toMatch(/^[0-9a-f]{8}$/);
    doc = appendEntry(doc, {
      key: "message-abc:3",
      source: "manual",
      before: move.before,
      after: move.after,
    }).doc;
    expect(markMessageStale(doc, "message-abc", 3).changed).toBe(1);
  });

  test("content hashes are stable and change with content", () => {
    expect(contentHash("same")).toBe(contentHash("same"));
    expect(contentHash("same")).not.toBe(contentHash("same "));
  });
});
