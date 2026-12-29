/**
 * Branching-history checkpoints. A bounded ring of per-turn state snapshots
 * lets swipes, regenerations, deletions and earlier message edits snap the map
 * back instead of leaving monotonic journal drift.
 */
import {
  MAX_TURN_CHECKPOINTS,
  cloneState,
  type ChatDocument,
  type JournalEntry,
  type TurnCheckpoint,
} from "./journal.ts";
import type { ChatRuntimeState } from "./schema.ts";

export interface ActiveTurn {
  key: string;
  messageId: string;
  swipeId: number;
  turnIndex: number;
  /** FNV hash of the current content for the active swipe. */
  messageHash: string;
}

export interface CheckpointDivergence {
  turnIndex: number;
  messageId?: string;
  reason: "edited" | "swiped" | "deleted" | "checkpoint_mismatch";
}

export interface CheckpointRewindResult {
  doc: ChatDocument;
  rewound: boolean;
  /** Checkpoint turn the state was restored to; -1 means baseline. */
  rewindToTurn?: number;
  divergence?: CheckpointDivergence;
}

/** Store (or replace) the checkpoint for one turn and prune the ring. */
export function recordTurnCheckpoint(
  doc: ChatDocument,
  input: {
    key: string;
    turnIndex: number;
    messageHash: string;
    state: ChatRuntimeState;
    at?: number;
  },
): ChatDocument {
  const next: TurnCheckpoint = {
    key: input.key,
    turnIndex: input.turnIndex,
    messageHash: input.messageHash,
    state: cloneState(input.state),
    at: input.at ?? Date.now(),
  };
  const merged = [
    ...(doc.turnCheckpoints ?? []).filter(
      (checkpoint) => checkpoint.key !== next.key,
    ),
    next,
  ];
  // Keep the newest turns only; the ring is bounded by count so chat JSON
  // stays small regardless of chat length.
  merged.sort((a, b) => a.turnIndex - b.turnIndex);
  const pruned = merged.slice(Math.max(0, merged.length - MAX_TURN_CHECKPOINTS));
  return {
    ...doc,
    turnCheckpoints: pruned,
    checkpointCount: pruned.length,
  };
}

function checkpointMatches(checkpoint: TurnCheckpoint, turn: ActiveTurn): boolean {
  return (
    checkpoint.key === turn.key &&
    checkpoint.messageHash === turn.messageHash
  );
}

/**
 * Detect the earliest branch divergence (edited content, changed swipe or a
 * deleted routed message) and restore the latest valid checkpoint before it.
 * Pure: returns a new document and never touches storage.
 */
export function planCheckpointRewind(
  doc: ChatDocument,
  turns: readonly ActiveTurn[],
): CheckpointRewindResult {
  const byMessageId = new Map(turns.map((turn) => [turn.messageId, turn]));
  let divergence: CheckpointDivergence | null = null;
  const note = (candidate: CheckpointDivergence): void => {
    if (
      !divergence ||
      candidate.turnIndex < divergence.turnIndex ||
      (candidate.turnIndex === divergence.turnIndex &&
        candidate.reason === "deleted")
    ) {
      divergence = candidate;
    }
  };

  for (const processed of Object.values(doc.processedTurns ?? {})) {
    const current = byMessageId.get(processed.messageId);
    if (!current) {
      // A routed message disappeared. Only entries that recorded their turn
      // index can be located on the spine; legacy entries are left alone.
      if (processed.turnIndex !== undefined) {
        note({
          turnIndex: processed.turnIndex,
          messageId: processed.messageId,
          reason: "deleted",
        });
      }
      continue;
    }
    if (
      current.swipeId !== processed.swipeId ||
      current.messageHash !== processed.contentHash
    ) {
      note({
        turnIndex: current.turnIndex,
        messageId: processed.messageId,
        reason: current.swipeId !== processed.swipeId ? "swiped" : "edited",
      });
    }
  }
  for (const checkpoint of doc.turnCheckpoints ?? []) {
    const current = turns.find((turn) => turn.turnIndex === checkpoint.turnIndex);
    if (!current || !checkpointMatches(checkpoint, current)) {
      note({
        turnIndex: checkpoint.turnIndex,
        messageId: current?.messageId,
        reason: "checkpoint_mismatch",
      });
    }
  }
  if (!divergence) {
    return { doc, rewound: false };
  }
  // TS cannot track assignments made inside the `note` closure, so pin the
  // narrowed value explicitly.
  const at: CheckpointDivergence = divergence;
  const valid = (doc.turnCheckpoints ?? [])
    .filter((checkpoint) => checkpoint.turnIndex < at.turnIndex)
    .sort((a, b) => a.turnIndex - b.turnIndex);
  const anchor = valid.length > 0 ? valid[valid.length - 1]! : null;
  const baseline = anchor ? cloneState(anchor.state) : cloneState(doc.baseline);
  const keptCheckpoints = anchor ? valid.filter((c) => c.turnIndex <= anchor.turnIndex) : [];
  // Decision entries are folded into the checkpoint baseline (or invalidated
  // by the diverged branch). Explicit manual/remap entries are absolute diffs
  // and stay replayable on top of the restored state.
  const journal = doc.journal.filter((entry) => !isDecisionEntry(entry));
  const processedTurns: Record<string, NonNullable<ChatDocument["processedTurns"]>[string]> = {};
  for (const [key, processed] of Object.entries(doc.processedTurns ?? {})) {
    const current = byMessageId.get(processed.messageId);
    if (!current) continue;
    if (current.swipeId !== processed.swipeId) continue;
    if (current.messageHash !== processed.contentHash) continue;
    if (current.turnIndex >= at.turnIndex) continue;
    processedTurns[key] = processed;
  }
  const rewindTo = anchor ? anchor.turnIndex : -1;
  // storyClock/agendaItems are Lumi Scribe-owned read-only mirrors, not
  // checkpointed map state: a rewind never overwrites or deletes them.
  return {
    rewound: true,
    rewindToTurn: rewindTo,
    divergence: at,
    doc: {
      ...doc,
      baseline,
      journal,
      processedTurns,
      turnCheckpoints: keptCheckpoints,
      checkpointCount: keptCheckpoints.length,
      lastRewoundToTurn: rewindTo,
    },
  };
}

function isDecisionEntry(entry: JournalEntry): boolean {
  return entry.source === "decision";
}

/** Latest checkpoint whose key/hash still match the active spine. */
export function latestValidCheckpoint(
  doc: ChatDocument,
  turns: readonly ActiveTurn[],
): TurnCheckpoint | null {
  const valid = (doc.turnCheckpoints ?? [])
    .filter((checkpoint) => {
      const current = turns.find((turn) => turn.turnIndex === checkpoint.turnIndex);
      return current ? checkpointMatches(checkpoint, current) : false;
    })
    .sort((a, b) => a.turnIndex - b.turnIndex);
  return valid.length > 0 ? valid[valid.length - 1]! : null;
}

/** True when the journal/baseline changed in a way callers must persist. */
export function checkpointDocsDiffer(a: ChatDocument, b: ChatDocument): boolean {
  return JSON.stringify(a) !== JSON.stringify(b);
}
