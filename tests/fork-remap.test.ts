import { describe, expect, test } from "bun:test";
import {
  matchForkPrefix,
  parseMessageIdMap,
  remapChatDocumentForFork,
} from "../src/core/forkRemap.ts";
import { appendEntry, createChatDocument, materializeChat } from "../src/core/journal.ts";
import { createDemoChatState } from "../src/core/fixtures.ts";

function parentDoc() {
  const state = createDemoChatState("parent");
  let doc = createChatDocument("parent", state);
  const moved = structuredClone(state);
  moved.entities["character:eldrin"]!.roomId = "l_kitchen";
  doc = appendEntry(doc, {
    key: "m1:0",
    source: "manual",
    before: state,
    after: moved,
    messageId: "m1",
    swipeId: 0,
    contentHash: "h1",
  }).doc;
  doc.revision = 4;
  doc.processedTurns = {
    "m1:0:h1": {
      messageId: "m1",
      swipeId: 0,
      contentHash: "h1",
      at: 1,
      outcome: "applied",
    },
  };
  doc.lastSync = {
    at: 1,
    messageId: "m1",
    swipeId: 0,
    contentHash: "h1",
    latencyMs: 1,
    batchCount: 1,
    outcome: "applied",
    applied: 1,
    skipped: 0,
    skippedManual: 0,
    unmapped: 0,
  };
  return doc;
}

describe("chat fork remapping", () => {
  test("matches a live prefix and stops at the first divergence", () => {
    const parent = [
      { id: "m0", is_user: true, swipe_id: 0, content: "Hello" },
      { id: "m1", is_user: false, swipe_id: 1, content: "Eldrin waits." },
      { id: "m2", is_user: true, swipe_id: 0, content: "Move." },
    ];
    const fork = [
      { id: "f0", is_user: true, swipe_id: 0, content: "Hello" },
      { id: "f1", is_user: false, swipe_id: 1, content: "Eldrin waits." },
      { id: "f2", is_user: true, swipe_id: 0, content: "Moved." },
    ];
    const result = matchForkPrefix(parent, fork);
    expect(result.matched).toBe(2);
    expect(result.map).toEqual({ m0: "f0", m1: "f1" });
  });

  test("fast-path remaps journal, processed turns, pending chips, and last sync", () => {
    const doc = parentDoc();
    doc.pendingUnmapped = [
      {
        id: "pending-1",
        kind: "location",
        mention: "market",
        mentionHash: "hash",
        createdAt: 1,
        messageId: "m1",
        swipeId: 0,
      },
      {
        id: "pending-old",
        kind: "room",
        mention: "attic",
        mentionHash: "old",
        createdAt: 1,
        messageId: "unrelated",
      },
    ];
    const parentBefore = JSON.stringify(doc);
    const result = remapChatDocumentForFork({
      parentDoc: doc,
      parentMessages: [],
      forkMessages: [],
      forkChatId: "child",
      messageIdMap: { m1: "f1", m0: "f0" },
    });
    expect(result.method).toBe("message_id_map");
    expect(JSON.stringify(doc)).toBe(parentBefore);
    expect(result.doc.chatId).toBe("child");
    expect(result.doc.worldId).toBe(doc.worldId);
    expect(result.doc.journal.map((entry) => entry.key)).toEqual(["f1:0"]);
    expect(result.doc.journal[0]!.messageId).toBe("f1");
    expect(Object.keys(result.doc.processedTurns ?? {})).toEqual(["f1:0:h1"]);
    expect(result.doc.processedTurns?.["f1:0:h1"]?.messageId).toBe("f1");
    expect(result.doc.pendingUnmapped?.map((pending) => pending.id)).toEqual(["pending-1"]);
    expect(result.doc.pendingUnmapped?.[0]!.messageId).toBe("f1");
    expect(result.doc.lastSync?.messageId).toBe("f1");
    expect(result.doc.revision).toBe(1);

    const state = materializeChat(result.doc, new Set(["f0:0", "f1:0"]));
    expect(state.entities["character:eldrin"]!.roomId).toBe("l_kitchen");
  });

  test("fallback remap only carries mappings up to the prefix and handles malformed maps", () => {
    const doc = parentDoc();
    const result = remapChatDocumentForFork({
      parentDoc: doc,
      parentMessages: [
        { id: "m0", is_user: true, swipe_id: 0, content: "Hello" },
        { id: "m1", is_user: false, swipe_id: 0, content: "Eldrin waits." },
      ],
      forkMessages: [
        { id: "f0", is_user: true, swipe_id: 0, content: "Hello" },
        { id: "f1", is_user: false, swipe_id: 0, content: "Changed." },
      ],
      forkChatId: "child",
      messageIdMap: { nope: 42 },
    });
    expect(result.method).toBe("best_effort_fork_remap");
    expect(result.matched).toBe(1);
    expect(result.doc.journal).toHaveLength(0);
    expect(parseMessageIdMap({ a: "b" })).toEqual({ a: "b" });
    expect(parseMessageIdMap([["a", "b"], { from: "c", to: "d" }])).toEqual({
      a: "b",
      c: "d",
    });
    expect(parseMessageIdMap({ bad: 42 })).toBeNull();
  });
});
