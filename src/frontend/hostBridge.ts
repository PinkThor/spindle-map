import type { GenerationTrace, LocationPlaceType, LocationScaleHint } from "../shared/protocol.ts";
import type { AgendaItem, StoryClock } from "../core/schema.ts";

export type HostBriefKind = "world" | "location" | "interior" | "variant";
export type HostMapMode = "play" | "build";
export type HostFollowMode = "featured_npc" | "pov" | "free";

export interface HostWorkItem {
  action: string;
  targetId: string;
  label: string;
  startedAt: number;
}

export interface HostBackfillStatus {
  status: "idle" | "running" | "paused" | "done";
  total: number;
  completed: number;
  failed: number;
  current?: string;
}

export interface HostAutoQueueStatus {
  queued: number;
  nextEligibleAt: number | null;
}

export interface HostAgendaLocation {
  id: string;
  name: string;
  aliases?: string[];
  slotId?: string;
}

export interface HostAgendaStatus {
  storyClock: StoryClock | null;
  /** Latest Story Data footer clock, even while a manual clock is pinned. */
  storyDataClock?: StoryClock | null;
  items: AgendaItem[];
  locations: HostAgendaLocation[];
}

export interface HostStatus {
  ready: boolean;
  bound: boolean;
  view: "macro" | "interior";
  /** Current Play/Build chrome mode (optional for older host panes). */
  mode?: HostMapMode;
  /** Live follow-camera state for host-side mode menus. */
  follow?: HostFollowStatus;
  activeLocationId: string | null;
  activeSlotId: string | null;
  activeVariantId: string | null;
  work: HostWorkItem[];
  lastGeneration: GenerationTrace | null;
  backfill: HostBackfillStatus | null;
  autoGeneration: HostAutoQueueStatus | null;
  /** Story clock + agenda feed (optional for backwards compatibility). */
  agenda?: HostAgendaStatus;
}

export interface HostFollowStatus {
  mode: HostFollowMode;
  paused: boolean;
  targetName: string | null;
  targetEntityId: string | null;
  canPov: boolean;
  /** Present when POV and Featured NPC are in different locations. */
  split: {
    povName: string;
    povLocationName: string;
    featuredName: string;
    featuredLocationName: string;
    switchTo: HostFollowMode;
  } | null;
  /** Present only when Session 1's optional inTransit field is supplied. */
  transit: {
    fromLocationName?: string;
    toLocationName?: string;
    mode?: string;
    label?: string;
  } | null;
}

export type HostCommand =
  | { type: "generate_world"; preset: "rich" | "starter" }
  | {
      type: "generate_location";
      brief?: string;
      briefSource?: "user" | "draft_brief";
      placeType?: LocationPlaceType;
      scaleHint?: LocationScaleHint;
    }
  | {
      type: "generate_interior";
      locationId: string;
      sizeTier?: "quick" | "standard" | "landmark";
      placeType?: LocationPlaceType;
      scaleHint?: LocationScaleHint;
    }
  | { type: "generate_variant"; slotId?: string }
  | {
      type: "regenerate_interior";
      locationId: string;
      sizeTier?: "quick" | "standard" | "landmark";
      placeType?: LocationPlaceType;
      scaleHint?: LocationScaleHint;
    }
  | { type: "delete_variant"; slotId: string; variantId: string }
  | {
      type: "open_brief";
      kind: HostBriefKind;
      locationId?: string;
      slotId?: string;
      preset?: "rich" | "starter";
    }
  | { type: "cancel_generation"; action?: string; targetId?: string }
  | { type: "open_sync_status" }
  | { type: "go_here"; locationId: string }
  | { type: "focus_location"; locationId: string }
  | { type: "set_map_mode"; mode: HostMapMode }
  | { type: "set_follow_mode"; mode: HostFollowMode }
  | { type: "open_quick_jump" }
  | { type: "open_settings" }
  | {
      type: "populate_missing_interiors";
      maxPerBatch?: number;
      action?: "start" | "cancel" | "resume" | "run_now" | "queue" | "skip";
      itemId?: string;
    }
  | { type: "reset_cursor"; mode: "reset_to_latest" | "catch_up_edits" }
  | { type: "sync_now" };

export interface HostCommandResult {
  ok: boolean;
  message?: string;
  line?: string;
  interiorQueued?: boolean;
  locationId?: string;
  /** Machine-readable error code when ok is false (e.g. ALREADY_RUNNING). */
  error?: string;
  /** Latest known chat revision for conflict recovery. */
  revision?: number;
}

export interface HostGoHereRequest {
  locationId: string;
  name: string;
  line: string;
  interiorQueued: boolean;
  /** Anchor interactions prefill an action instead of travel. */
  action?: "move" | "interact";
  targetLabel?: string;
}

export interface SpindleMapHostApi {
  version: 1;
  getStatus(): HostStatus;
  command(command: HostCommand): Promise<HostCommandResult>;
  subscribe(listener: (status: HostStatus) => void): () => void;
  onGoHere(listener: (request: HostGoHereRequest) => void): () => void;
}
