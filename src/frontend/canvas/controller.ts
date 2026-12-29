import type {
  SpindleDrawerTabHandle,
  SpindleFloatWidgetHandle,
  SpindleFrontendContext,
} from "lumiverse-spindle-types";
import { clamp, pointInPolygon, polygonArea } from "../../core/geometry.ts";
import { STARTER_WORLD_ID } from "../../core/fixtures.ts";
import {
  ISO_COS,
  ISO_SIN,
  floorPillLabel,
  layoutVariant,
  type IsoLayout,
} from "../../core/isoLayout.ts";
import { entityDepth } from "../../core/reducer.ts";
import type {
  ChatRuntimeState,
  DoorDef,
  EntityDef,
  EntityTier,
  Relation,
  VariantDef,
  WorldDef,
  WorldLocationDef,
} from "../../core/schema.ts";
import type {
  BackendResponse,
  FloorMode,
  FrontendRequest,
  LocationPlaceType,
  LocationScaleHint,
  LoreBudgetKind,
  LoreSourcesPreview,
  LoreSourceStatus,
  InteriorReworkReport,
  InteriorReworkScope,
  ReparentTargetRequest,
  Snapshot,
  SnapshotConnectionOption,
  TargetRef,
} from "../../shared/protocol.ts";
import type { MapSettings } from "../../core/settings.ts";
import type {
  HostBackfillStatus,
  HostCommand,
  HostCommandResult,
  HostGoHereRequest,
  HostStatus,
  SpindleMapHostApi,
} from "../hostBridge.ts";
import { formatUsage, usageHasCost } from "../../shared/usageFormat.ts";
import {
  recoverCanvasDrawerTab,
  scheduleCanvasCloseRefresh,
} from "../canvasCompat.ts";
import {
  MACRO_CACHE_H,
  MACRO_CACHE_W,
  MACRO_LOD_ZOOM,
  MacroRenderer,
  macroFitScale,
  macroPinColor,
  macroRoadHitContains,
  macroScreenPoint,
  type MacroCamera,
  type MacroHit,
  type MacroLabelBox,
  type MacroPin,
} from "./macroRenderer.ts";
import {
  drawIso,
  fitIsoCamera,
  fitPlanCamera,
  hitAtPoint,
  isoFitScale,
  nextViewAngle,
  planFitScale,
  viewAngleLabel,
  type IsoCamera,
  type IsoDrawOptions,
  type IsoHit,
  type IsoSelection,
  type LabelsMode,
  type ViewAngle,
  type InteriorMode,
} from "./isoRenderer.ts";
import { inferFurnitureSpec } from "../../core/furnitureKit.ts";
import { townLayoutArchetype } from "../../core/townLayout.ts";
import {
  buildDrawerShell,
  type DrawerButtonName,
  type DrawerShell,
} from "../ui/drawer.ts";
import { SheetManager, type MoveEntityInput } from "../ui/controls.ts";
import { PopoverManager } from "../ui/popovers.ts";
import { LiveMapUi, type ArchiveEntry, type ArchivePanelState } from "../ui/liveUi.ts";
import {
  buildFloorStack,
  buildHistoryEntry,
  buildInspectCard,
  buildQuickJumpItems,
  eligibleEntities,
  followPillLabel,
  formatMoveTrace,
  floorStackLabel,
  ghostTokens,
  historyLabel,
  initialFollowState,
  locationNameFor,
  locationOccupants,
  locationPinStates,
  normalizeFollowMode,
  parseSavedMapView,
  pickNextFollowMode,
  pinColorFor,
  pushHistory,
  readAllInTransit,
  readEntityTrace,
  readFollowCameraDefault,
  readLastMoveTrace,
  reduceFollow,
  resolveFeaturedEntity,
  resolvePovEntity,
  resolveTarget,
  roomForEntity,
  roomOccupants,
  splitParty,
  traceReasonLabel,
  type FloorStack,
  type FollowEffect,
  type FollowMode,
  type FollowPrefs,
  type FollowState,
  type FollowTarget,
  type GhostToken,
  type HistoryEntry,
  type InTransitInfo,
  type InspectAnchor,
  type InspectExit,
  type LocationPinState,
  type MapMode,
  type QuickJumpItem,
  type SavedMapView,
} from "./liveMap.ts";
import type { TipContent } from "../ui/liveUi.ts";

export interface SpindleMapDebug {
  getDrawCounts(): {
    drawn: number;
    scheduled: number;
    hiddenSkips: number;
    rafPending: boolean;
    visible: boolean;
    dirty: boolean;
    view: "macro" | "interior";
    chatId: string | null;
    revision: number | null;
    surface: "drawer" | "float" | null;
    floatVisible: boolean;
  };
  resetDrawCounts(): void;
  requestRender(): void;
  getHits(): Array<{
    kind: string;
    id: string;
    x?: number;
    y?: number;
    radius?: number;
    entityIds?: string[];
  }>;
  getSurfaceEvents(): string[];
  getMacroLabels(): MacroLabelBox[];
  getMacroCamera(): MacroCamera;
  getInteriorCamera(): { x: number; y: number; zoom: number };
  setMacroCamera(camera: Partial<MacroCamera>): void;
  showMacro(): void;
  openLocation(locationId: string): void;
}

const RELATION_ORDER: Relation[] = [
  "in",
  "on",
  "under",
  "behind",
  "beside",
  "leaning_on",
  "seated_at",
  "attached_to",
  "held_by",
];

const MACRO_MIN_ZOOM = 0.8;
const MACRO_MAX_ZOOM = 5;
const ISO_MIN_ZOOM = 0.55;
const ISO_MAX_ZOOM = 5;
const VIEW_STORAGE_PREFIX = "spindle_map.view.v1:";
const VIEW_PERSIST_DELAY_MS = 220;
const RPC_TIMEOUT_MS = 16000;
/** Lore status/preview reads can enumerate several attached World Books. */
const LORE_RPC_TIMEOUT_MS = 30_000;
/** AI mutations can legitimately exceed the short state-poll timeout. */
const AI_RPC_TIMEOUT_MS = 90_000;
/** Extra grace beyond the configured backend generation deadline. */
const GENERATION_RPC_GRACE_MS = 30_000;
const AI_MUTATION_TYPES = new Set([
  "sync_now",
  "switch_variant",
  "generate_world",
  "generate_location",
  "generate_interior",
  "generate_variant",
  "apply_interior_rework",
  "duplicate_variant",
]);
/** Human wording for the blocking progress card during a Tier 3 call. */
const GENERATION_PROGRESS_LABELS: Record<string, string> = {
  generate_world: "Building the world…",
  generate_location: "Adding the location…",
  generate_interior: "Building the interior…",
  generate_variant: "Building a new layout…",
  preview_interior_rework: "Preparing the rework report…",
  apply_interior_rework: "Applying the interior rework…",
};
/** Slower non-generation work also gets a visible progress card. */
const IN_FLIGHT_LABELS: Record<string, string> = {
  ...GENERATION_PROGRESS_LABELS,
  sync_now: "Reading the last turn…",
  switch_variant: "Switching the layout…",
  duplicate_variant: "Duplicating the layout…",
  copy_variant: "Copying the layout…",
  apply_interior_rework: "Applying the interior rework…",
  delete_world: "Deleting the world…",
  attach_world: "Attaching the world…",
};
/** Do not flash the card for work that finishes in a few hundred ms. */
const PROGRESS_SHOW_DELAY_MS = 220;

const GENERATION_MUTATION_TYPES = new Set([
  "generate_world",
  "generate_location",
  "generate_interior",
  "generate_variant",
  "apply_interior_rework",
]);
const REFRESH_DEBOUNCE_MS = 140;
const SURFACE_PREFERENCE_KEY = "spindle_map.surface.v1";

const WORLD_BRIEF_EXAMPLES = [
  {
    label: "Harbor town",
    text: "A compact modern harbor town with a market street, a rail stop, a riverside park, and a quiet residential lane of small homes.",
  },
  {
    label: "Castle town",
    text: "A walled medieval castle town with a royal keep, a market square, guild streets, a temple, and hillside manors.",
  },
  {
    label: "Fan quarter",
    text: "A modern seaside entertainment quarter with a corporate HQ, live arena, soundstages, merch arcade, late-night food alley, talent dorms, and a river promenade.",
  },
];

const LOCATION_BRIEF_EXAMPLES = [
  {
    label: "Noodle bar",
    text: "A cramped late-night noodle bar under a rail arch: counter seats, a tiny kitchen, a storeroom, and one private booth.",
  },
  {
    label: "Hilltop manor",
    text: "A gated hilltop manor with a gatehouse, entrance hall, drawing room, kitchen, service wing, three bedrooms, and a garden terrace.",
  },
  {
    label: "Fan arcade",
    text: "A bright merch arcade with a main shop floor, limited-edition counter, stockroom, cafe nook, and a back room for signing events.",
  },
  {
    label: "Open park",
    text: "An open city park with an entry gate, a tree-lined promenade, a great lawn, a reflecting pond, a small pavilion, a kiosk, restrooms, and a ranger shed; one ground level with open outdoor zones and no stairs.",
  },
  {
    label: "Rail hub",
    text: "A central rail transit hub with a headhouse, ticket hall, fare gates, platforms and tracks, waiting area, signal control, restrooms, and a service core.",
  },
  {
    label: "Concert hall",
    text: "A massive concert hall with a grand foyer, auditorium stalls and stage, mezzanine, upper balconies, VIP salon, fly tower, dressing rooms, control room, and separate public and backstage stairs.",
  },
  {
    label: "Arena",
    text: "A monumental city arena with a main bowl, ring concourses, lower and upper stands, VIP suites, press boxes, loading dock, and separate public and backstage stairs.",
  },
  {
    label: "Harbor ferry terminal",
    text: "A harbor ferry terminal with a ticket hall, fare gates, three covered piers, a marine tower, waiting lounge, harbor cafe, restrooms, and a gear shed.",
  },
];

const LOCATION_PLACE_TYPE_OPTIONS: Array<{ value: LocationPlaceType; label: string }> = [
  { value: "auto", label: "Auto (from brief)" },
  { value: "shop", label: "Shop / Cafe / Dining" },
  { value: "residential", label: "Residential" },
  { value: "civic", label: "Civic / School / Hall" },
  { value: "arena", label: "Arena / Concert Hall" },
  { value: "transit", label: "Transit Hub / Station" },
  { value: "park", label: "Open Park / Plaza" },
  { value: "waterfront", label: "Waterfront / Landmark" },
];

const LOCATION_SCALE_OPTIONS: Array<{ value: LocationScaleHint; label: string }> = [
  { value: "auto", label: "Auto" },
  { value: "medium", label: "Medium" },
  { value: "large", label: "Large" },
  { value: "monumental", label: "Monumental" },
];

const INTERIOR_PLACE_TYPE_OPTIONS: Array<{ value: LocationPlaceType; label: string }> = [
  { value: "auto", label: "Auto (from map + brief)" },
  ...LOCATION_PLACE_TYPE_OPTIONS.filter((option) => option.value !== "auto"),
];

const INTERIOR_SIZE_OPTIONS: Array<{ value: string; label: string }> = [
  { value: "auto", label: "Auto (standard unless small & quick)" },
  { value: "standard", label: "Standard" },
  { value: "landmark", label: "Landmark / monumental" },
  { value: "quick", label: "Quick (never collapses protected programs)" },
];

const QUICK_INTERIOR_KINDS = new Set([
  "shop",
  "cafe",
  "diner",
  "salon",
  "market",
  "nightlife",
  "commercial",
  "house",
]);

function isQuickInteriorEligible(location: WorldLocationDef): boolean {
  if (location.isLandmark) return false;
  if (location.scale === "large" || location.scale === "monumental") return false;
  const kind = String(location.kind ?? "");
  if (kind) return QUICK_INTERIOR_KINDS.has(kind);
  return (
    (location.category === "commercial" && !kind) ||
    (location.category === "residential" && !kind)
  );
}

const LOCATION_PLACEHOLDERS: Record<string, string> = {
  auto: "A narrow night market under a rail bridge, with a hidden back room…",
  shop: "A narrow night market under a rail bridge, with a hidden back room…",
  residential: "A compact hillside family home with a garden terrace and two bedrooms…",
  civic: "A modern municipal museum with a sculpture atrium, galleries and an archive…",
  arena: "A massive concert hall with a ground-floor concourse and upper balconies…",
  transit: "A harbor ferry terminal with three covered piers and a waiting lounge…",
  park: "An open park with an entry gate, promenade, great lawn, pond, pavilion and ranger shed…",
  waterfront: "A waterfront boardwalk with finger piers and a small harbor cafe…",
};

const LOCATION_EXAMPLES_BY_PLACE_TYPE: Record<string, Array<{ label: string; text: string }>> = {
  auto: LOCATION_BRIEF_EXAMPLES,
  shop: LOCATION_BRIEF_EXAMPLES.filter((example) =>
    ["Noodle bar", "Fan arcade"].includes(example.label),
  ),
  residential: LOCATION_BRIEF_EXAMPLES.filter((example) =>
    ["Hilltop manor"].includes(example.label),
  ),
  civic: [
    {
      label: "City museum",
      text: "A modern municipal museum with a sculpture atrium, three galleries, an archive, a gift shop, restrooms, and a loading bay.",
    },
    {
      label: "Public library",
      text: "A city library with a reading hall, book stacks, study rooms, a service desk, archive, restrooms, and a staff office.",
    },
  ],
  arena: LOCATION_BRIEF_EXAMPLES.filter((example) =>
    ["Concert hall", "Arena"].includes(example.label),
  ),
  transit: LOCATION_BRIEF_EXAMPLES.filter((example) =>
    ["Rail hub", "Harbor ferry terminal"].includes(example.label),
  ),
  park: LOCATION_BRIEF_EXAMPLES.filter((example) => example.label === "Open park"),
  waterfront: [
    {
      label: "Boardwalk",
      text: "A harbor waterfront with a boardwalk promenade, two finger piers, a ticket kiosk, a harbor cafe, restrooms, and a gear shed; one open level and no stairs.",
    },
    {
      label: "Span bridge",
      text: "A stone span bridge over a river with west and east abutments, a mid-span viewing bay, and a small tollhouse; one open level, no lawn or pond defaults.",
    },
  ],
};

const VARIANT_BRIEF_EXAMPLES = [
  {
    label: "Upstairs flat",
    text: "A compact upstairs flat with a narrow stair, one open living/kitchen room, a bedroom and a bathroom; keep it under six rooms.",
  },
  {
    label: "Manor layout",
    text: "A grand manor layout with a proper entry hall, separate drawing room, dining room, kitchen and service corridor, plus four private bedrooms on the upper floor.",
  },
  {
    label: "Backstage level",
    text: "A backstage level with a green room, two dressing rooms, a control room, a props store, and a direct stage door.",
  },
];

function interiorBriefExamples(location: WorldLocationDef): Array<{ label: string; text: string }> {
  const kind =
    location.kind ??
    (location.category === "residential"
      ? "house"
      : location.category === "commercial"
        ? "commercial"
        : location.category === "civic"
          ? "civic"
          : location.category === "industrial"
            ? "industrial"
            : location.category === "leisure"
              ? "lounge"
              : location.category === "transit"
                ? "station"
                : location.category === "park"
                  ? "park"
                  : "other");
  switch (kind) {
    case "hq_tower":
    case "office":
      return [
        {
          label: "Flagship lobby",
          text: "A flagship lobby with reception, a security desk, two working floors, a small merch counter, a staff kitchenette, and a service corridor.",
        },
        {
          label: "Studio floor",
          text: "A creative studio floor with an open production room, two meeting rooms, a voice booth, an edit suite, a kitchenette, and a quiet terrace.",
        },
      ];
    case "arena":
    case "dome":
    case "concert_hall":
      return [
        {
          label: "Show night",
          text: "An arena interior with a ticket foyer, main concourse, stage floor, two green rooms, a control room, and a loading tunnel.",
        },
        {
          label: "Monumental venue",
          text: "A monumental venue with a main bowl or auditorium stalls hero space, ring concourses, upper stands or balcony, VIP suites, fly tower, production control, loading dock, and separate public and backstage stairs.",
        },
        {
          label: "Backstage",
          text: "A backstage corridor with a stage door, two dressing rooms, a green room, props storage, a control booth, and a narrow passage to the floor.",
        },
      ];
    case "studio":
      return [
        {
          label: "Soundstage",
          text: "A production building with a soundstage, control room, two dressing rooms, a loading bay, props storage, and a crew lounge.",
        },
        {
          label: "Mocap floor",
          text: "A motion-capture studio with a padded capture volume, a control room, a calibration room, a warm-up room, storage, and a small reception nook.",
        },
      ];
    case "estate_compound":
      return [
        {
          label: "Gated manor",
          text: "A walled manor with a gatehouse, entrance hall, drawing room, dining room, kitchen and service wing, plus three private bedrooms above.",
        },
        {
          label: "Family wing",
          text: "A private family wing with a morning room, a study, two bedrooms, a dressing room, a bath and a narrow service stair.",
        },
      ];
    case "station":
    case "transit_hub":
      return [
        {
          label: "Ticket hall",
          text: "A station interior with a ticket hall, waiting room, platform passage, staff office, small kiosk, and service rooms.",
        },
        {
          label: "Rail hub",
          text: "A rail transit hub with a headhouse and ticket hall, fare gates, two platform halls with tracks, waiting and customer service, signal control, restrooms, crew room, and a service core.",
        },
        {
          label: "Ferry terminal",
          text: "A ferry terminal with a ticket hall, fare gates, covered piers, a marine tower, waiting lounge, harbor cafe, restrooms, and a gear shed.",
        },
      ];
    case "hotel":
    case "apartments":
    case "dorm":
      return [
        {
          label: "Guest floor",
          text: "A guest floor with a lift lobby, four compact bedrooms with baths, a shared kitchenette, a laundry nook, and an end-of-hall lounge.",
        },
      ];
    case "cafe":
    case "shop":
    case "commercial":
    case "market":
    case "nightlife":
      return [
        {
          label: "Shop floor",
          text: "A cozy shop interior with a sales floor, counter, stockroom, small seating corner, and a back office.",
        },
        {
          label: "Late-night counter",
          text: "A narrow late-night alley counter with four stools, a tiny kitchen, a storeroom, a washroom, and a staff nook.",
        },
      ];
    case "lounge":
      return [
        {
          label: "Lounge",
          text: "A lounge interior with a main sitting room, a small bar, a private booth, a kitchenette, and a storage room.",
        },
        {
          label: "Event night",
          text: "An event-night lounge with a small stage, a standing area, a bar, two quiet booths, a green room, and a service corridor.",
        },
      ];
    case "civic":
    case "school":
      return [
        {
          label: "Museum",
          text: "A municipal museum with a sculpture atrium, two galleries, an archive, a gift shop, restrooms, staff office, and a loading bay.",
        },
        {
          label: "Library",
          text: "A public library with a reading hall, book stacks, two study rooms, a service desk/archive, restrooms, and a staff office.",
        },
        {
          label: "After-hours floor",
          text: "A quiet school floor with a classroom, a staff room, a supply closet, a music room, and a short corridor of lockers.",
        },
      ];
    case "house":
      return [
        {
          label: "Family home",
          text: "A compact family home with a front hall, living room, kitchen, two bedrooms, a bathroom, and a small utility room.",
        },
        {
          label: "Tiny apartment",
          text: "A tiny apartment with one shared living/kitchen room, a bedroom, a bathroom, and a deep storage closet.",
        },
      ];
    case "park":
      return [
        {
          label: "Open grounds",
          text: "An open park with an entry gate and forecourt, a main promenade, a great lawn, a pond, a pavilion stage, a kiosk, restrooms, and a ranger shed; one ground level with outdoor zones and no stairs.",
        },
        {
          label: "Visitor pavilion",
          text: "A small visitor pavilion pod with an information desk, an exhibition room, a cafe counter, restrooms, and a maintenance room.",
        },
      ];
    case "plaza":
      return [
        {
          label: "Civic square",
          text: "An open civic plaza with a hardscape stone square, a central fountain, a perimeter arcade, a cafe terrace, market stalls, restrooms, and a utility alcove; one open level with no stairs.",
        },
      ];
    case "waterfront":
      return [
        {
          label: "Harbor boardwalk",
          text: "A harbor waterfront with an open shoreline and basin, a boardwalk promenade, finger piers, a ticket kiosk, a harbor cafe, restrooms, and a gear shed; one open level with no stairs.",
        },
      ];
    case "landmark":
      return [
        {
          label: "Open monument",
          text: "An open landmark plaza with a forecourt, a raised stone monument plinth, a reflecting basin, and an info kiosk; one open level with no stairs.",
        },
        {
          label: "Climbable tower",
          text: "A climbable landmark tower with entry and tickets, a mid-tower gallery, an observation deck, a keeper store, and a public stair and elevator between floors.",
        },
      ];
    case "bridge":
      return [
        {
          label: "Span bridge",
          text: "A linear span bridge over a river with a bridge deck, west and east abutments, a mid-span viewing bay, and an optional tollhouse pod; one open level with no stairs and no lawn or pond defaults.",
        },
        {
          label: "Bridge house",
          text: "A small bridge control house with a watch room, a maintenance bay, a tool store, a break room, and a stair to the walkway.",
        },
      ];
    case "industrial":
      return [
        {
          label: "Workshop",
          text: "A workshop building with a loading bay, a machine floor, a parts cage, a foreman's office, and a small break room.",
        },
      ];
    default:
      return [
        {
          label: "First layout",
          text: "A believable first interior with an entrance, two or three working rooms, a small service room, and a place for personal details.",
        },
      ];
  }
}

interface PendingRequest {
  kind: "get_state" | "mutation" | "lore" | "archive" | "rework";
  epoch: number;
  chatId: string | null;
  timeoutId: number;
  /** Progress label when this request is a Tier 3 generation. */
  generating?: string;
  resolve?: (message: BackendResponse) => void;
  reject?: (error: Error) => void;
}

interface PointerPan {
  pointerId: number;
  startX: number;
  startY: number;
  startedAt: number;
  moved: boolean;
  mode: "macro" | "interior";
  cameraX: number;
  cameraY: number;
}

interface PointerDrag {
  pointerId: number;
  entityId: string;
  startX: number;
  startY: number;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  moved: boolean;
}

interface RoomDrag {
  pointerId: number;
  roomId: string;
  startX: number;
  startY: number;
  baseX: number;
  baseY: number;
  offsetX: number;
  offsetY: number;
  moved: boolean;
}

function hitKey(hit: IsoHit | null): string {
  if (!hit) return "";
  return `${hit.kind}:${hit.id}`;
}

function selectionKey(selection: IsoSelection | null): string {
  return selection ? `${selection.kind}:${selection.id}` : "";
}

/**
 * Session 1 answers list_archived_variants with a state_snapshot envelope
 * carrying `snapshot.archivedVariants` (ArchivedVariantInfo[] with
 * archiveFile/slotId/archivedAt/summary). Keep accepting older synthetic
 * envelopes (`archived_variants`, `archived`, `items`, `variants`) so the
 * frontend harness and future variants stay compatible, but require the
 * archiveFile the real restore_variant RPC needs.
 */
function archiveEntriesFromMessage(message: unknown, slotId?: string): ArchiveEntry[] {
  const record =
    message && typeof message === "object" ? (message as Record<string, unknown>) : null;
  if (!record) return [];
  const rawLists: unknown[] = [];
  const pushArchivedValue = (value: unknown, depth = 0): void => {
    if (depth > 4 || value === null || value === undefined) return;
    if (Array.isArray(value)) {
      for (const entry of value) pushArchivedValue(entry, depth + 1);
      return;
    }
    if (typeof value !== "object") return;
    const object = value as Record<string, unknown>;
    if (typeof object.variantId === "string" || typeof object.id === "string") {
      rawLists.push(object);
      return;
    }
    for (const nested of Object.values(object)) pushArchivedValue(nested, depth + 1);
  };
  for (const source of [record, record.snapshot, record.data, record.result]) {
    if (!source || typeof source !== "object") continue;
    const container = source as Record<string, unknown>;
    for (const key of ["archivedVariants", "archived_variants", "archived", "archive"]) {
      if (key in container) pushArchivedValue(container[key]);
    }
    for (const key of ["variants", "items"]) {
      const value = container[key];
      if (Array.isArray(value)) rawLists.push(...value);
    }
  }
  const entries: ArchiveEntry[] = [];
  const seen = new Set<string>();
  for (const raw of rawLists) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw as Record<string, unknown>;
    const variantId =
      typeof item.variantId === "string"
        ? item.variantId
        : typeof item.id === "string"
          ? item.id
          : null;
    const archiveFile =
      typeof item.archiveFile === "string"
        ? item.archiveFile
        : typeof item.file === "string"
          ? item.file
          : null;
    if (!variantId || !archiveFile || seen.has(variantId)) continue;
    const itemSlot = typeof item.slotId === "string" ? item.slotId : undefined;
    if (slotId && itemSlot && itemSlot !== slotId) continue;
    seen.add(variantId);
    const name =
      typeof item.name === "string"
        ? item.name
        : typeof item.label === "string"
          ? item.label
          : variantId;
    const noteParts: string[] = [];
    const archivedAt =
      typeof item.archivedAt === "number"
        ? item.archivedAt
        : typeof item.updatedAt === "number"
          ? item.updatedAt
          : undefined;
    if (typeof archivedAt === "number") {
      noteParts.push(new Date(archivedAt).toLocaleDateString());
    }
    if (typeof item.summary === "string" && item.summary.trim()) {
      noteParts.push(item.summary.trim().slice(0, 70));
    } else if (typeof item.description === "string" && item.description.trim()) {
      noteParts.push(item.description.trim().slice(0, 70));
    }
    entries.push({
      variantId,
      archiveFile,
      name,
      ...(itemSlot ? { slotId: itemSlot } : {}),
      ...(noteParts.length > 0 ? { note: noteParts.join(" · ") } : {}),
    });
  }
  return entries;
}

export class SpindleMapController {
  private readonly shell: DrawerShell;
  private readonly macroRenderer = new MacroRenderer();
  private readonly popovers: PopoverManager;
  private readonly sheets: SheetManager;

  private snapshot: Snapshot | null = null;
  private hostChatId: string | null = null;
  private demoRequested = false;
  private syncEpoch = 0;
  private requestSeq = 0;
  private readonly pending = new Map<string, PendingRequest>();
  private readonly hostSubscribers = new Set<(status: HostStatus) => void>();
  private readonly goHereListeners = new Set<(request: HostGoHereRequest) => void>();
  private hostApi: SpindleMapHostApi | null = null;
  private refreshTimer: number | null = null;
  private pendingRefresh: { chatId: string; revision: number } | null = null;
  private pendingInteriorLocationId: string | null = null;

  private visible = false;
  private drawerOpen = false;
  private drawerTabActive = false;
  private drawerSuppressedForFloat = false;
  private floatCloseGuardUntil = 0;
  private activeSurface: "drawer" | "float" | null = null;
  private surfacePreference: "drawer" | "float" = "drawer";
  private floatWidget: SpindleFloatWidgetHandle | null = null;
  private floatWidgetDestroyed = false;
  private documentHidden = document.hidden;
  private dirty = true;
  private raf: number | null = null;

  private view: "macro" | "interior" = "macro";
  private activeLocationId: string | null = null;
  private activeSlotId: string | null = null;
  private activeVariantId: string | null = null;
  private activeZ = 0;
  private floorMode: FloorMode = "stacked";
  private interiorMode: InteriorMode = "iso";
  private viewAngle: ViewAngle = "se";
  private labelsMode: LabelsMode = "auto";
  private moveTrail: { from: { x: number; y: number }; to: { x: number; y: number }; label?: string; floor: number } | null = null;
  private pendingMoveTrail: { entityId: string; from: { x: number; y: number }; floor: number } | null = null;
  private undoStrip: HTMLElement | null = null;
  private undoMove: { entityId: string; target: ReparentTargetRequest; relation?: Relation; label: string } | null = null;
  /** Live pointers on the canvas, so a second finger can start a pinch. */
  private generationTimer: number | null = null;
  private generationShowTimer = 0;
  private generationStartedAt = 0;
  private readonly activePointers = new Map<number, { x: number; y: number }>();
  /** Set while two or more fingers are down; suppresses tap and drag logic. */
  private pinch: {
    startDistance: number;
    startMidX: number;
    startMidY: number;
    zoom: number;
    cameraX: number;
    cameraY: number;
    view: "macro" | "interior";
  } | null = null;
  private gestureConsumed = false;
  /** Last pointer type, used to widen hit targets for fingers. */
  private pointerType = "mouse";
  private macroCamera: MacroCamera = { x: 0.5, y: 0.5, zoom: 1 };
  private interiorCamera: IsoCamera = { x: 0, y: 0, zoom: 1 };
  private interiorLayout: IsoLayout | null = null;
  private interiorVariantSignature = "";
  private interiorVariantId: string | null = null;
  private interiorSlotId: string | null = null;
  private floorBarKey = "";

  private macroHits: MacroHit[] = [];
  private isoHits: IsoHit[] = [];
  private hoverMacroId: string | null = null;
  private hoverMacroRoadId: string | null = null;
  private hoverIso: IsoHit | null = null;
  private selection: IsoSelection | null = null;
  private reparentMode = false;
  private drag: PointerDrag | null = null;
  private pan: PointerPan | null = null;
  private roomDrag: RoomDrag | null = null;
  private layoutMode = false;
  private layoutPreviewVariant: VariantDef | null = null;
  private pointer: { x: number; y: number } | null = null;
  private focusEntityId: string | null = null;

  private mapMode: MapMode = "play";
  private follow: FollowState = initialFollowState();
  private readonly followPrefs: FollowPrefs = {};
  private visited: Set<string> = new Set();
  private lastSeenTurn: Record<string, number> = {};
  private pinStates: Record<string, LocationPinState> = {};
  private inspectedRoomId: string | null = null;
  private historyUndo: HistoryEntry[] = [];
  private historyRedo: HistoryEntry[] = [];
  private archiveSupported = false;
  private archiveProbed = false;
  private archiveProbeInFlight = false;
  private archiveOpen = false;
  private archiveLoading = false;
  private archiveEntries: ArchiveEntry[] = [];
  private archiveMessage: string | undefined;
  private cameraTween: {
    view: "macro" | "interior";
    from: { x: number; y: number; zoom: number };
    to: { x: number; y: number; zoom: number };
    startedAt: number;
    duration: number;
  } | null = null;
  private cameraTweenRaf: number | null = null;
  private wheelMomentum = { vx: 0, vy: 0, raf: null as number | null, lastWheelAt: 0 };
  private viewSwitchedAt = 0;
  private readonly liveUi: LiveMapUi;
  private viewPersistTimer: number | null = null;
  private lastPersistedView = "";

  private settingsOpen = false;
  private settingsDraft: MapSettings | null = null;
  private settingsSignature = "";
  private settingsDirty = false;
  private mountHandles: Array<{ destroy(): void }> = [];
  private frontendConnections: {
    generation?: SnapshotConnectionOption[];
    embeddings?: SnapshotConnectionOption[];
  } | null = null;
  private frontendConnectionsLoaded = false;
  private flagBarKey = "";
  private lastSyncSummary = "";
  private moreMenuOpen = false;

  private drawCount = 0;
  private scheduledCount = 0;
  private hiddenSkips = 0;
  private surfaceEvents: string[] = [];
  private destroyed = false;

  private readonly cleanup: Array<() => void> = [];
  private readonly debug: SpindleMapDebug;
  private resizeObserver: ResizeObserver | null = null;

  constructor(
    private readonly ctx: SpindleFrontendContext,
    private readonly tab: SpindleDrawerTabHandle,
    styleText: string,
  ) {
    try {
      const stored = window.localStorage.getItem(SURFACE_PREFERENCE_KEY);
      if (stored === "float" || stored === "drawer") this.surfacePreference = stored;
    } catch {
      // Storage can be blocked in embedded/sandboxed contexts.
    }
    try {
      const storedMode = window.localStorage.getItem("spindle_map.viewmode.v1");
      if (storedMode === "plan" || storedMode === "iso") this.interiorMode = storedMode;
      const storedLabels = window.localStorage.getItem("spindle_map.labels.v1");
      if (storedLabels === "auto" || storedLabels === "all" || storedLabels === "off") {
        this.labelsMode = storedLabels;
      }
    } catch {
      // Storage can be blocked in embedded/sandboxed contexts.
    }
    this.shell = buildDrawerShell(tab.root, styleText);
    this.popovers = new PopoverManager(this.shell.popoverLayer, this.shell.stage);
    this.sheets = new SheetManager(this.shell.sheetLayer);
    this.liveUi = new LiveMapUi(this.shell.stage, this.shell.overlay, this.shell.footer, {
      onMode: (mode) => this.setMapMode(mode),
      onFollowMode: (mode) => this.changeFollowMode(mode),
      onRelock: () => this.relockFollow(),
      onSplitFlip: () => this.flipSplitParty(),
      onFloor: (z) => this.setActiveFloor(z),
      onGhostClick: (entityId) => this.quickJumpToEntity(entityId),
      onInspectExit: (exit) => this.handleInspectExit(exit),
      onInspectAnchor: (anchor) => this.handleInspectAnchor(anchor),
      onInspectClose: () => this.closeInspect(),
      onQuickJump: (item) => this.handleQuickJump(item),
      onUndo: () => this.undoEdit(),
      onRedo: () => this.redoEdit(),
      onArchiveOpen: () => this.openArchive(),
      onArchiveClose: () => this.closeArchive(),
      onRestore: (entry) => void this.restoreArchiveEntry(entry),
    });
    this.shell.root.dataset.mode = this.mapMode;
    this.liveUi.setMode(this.mapMode);
    this.hostChatId = this.ctx.getActiveChat().chatId;
    this.debug = {
      getDrawCounts: () => ({
        drawn: this.drawCount,
        scheduled: this.scheduledCount,
        hiddenSkips: this.hiddenSkips,
        rafPending: this.raf !== null,
        visible: this.visible,
        dirty: this.dirty,
        view: this.view,
        chatId: this.snapshot?.chatId ?? null,
        revision: this.snapshot?.revision ?? null,
        surface: this.activeSurface,
        floatVisible: this.floatWidget?.isVisible() ?? false,
      }),
      resetDrawCounts: () => {
        this.drawCount = 0;
        this.scheduledCount = 0;
        this.hiddenSkips = 0;
      },
      requestRender: () => this.requestRender(),
      getHits: () =>
        this.view === "macro"
          ? this.macroHits.map((hit) => ({
              kind: hit.kind,
              id: hit.id,
              x: hit.x,
              y: hit.y,
              radius: hit.radius,
            }))
          : this.isoHits.map((hit) => ({
              kind: hit.kind,
              id: hit.id,
              x:
                hit.kind === "room"
                  ? hit.polygon.reduce((sum, point) => sum + point.x, 0) /
                    Math.max(1, hit.polygon.length)
                  : "x" in hit
                    ? hit.x
                    : undefined,
              y:
                hit.kind === "room"
                  ? hit.polygon.reduce((sum, point) => sum + point.y, 0) /
                    Math.max(1, hit.polygon.length)
                  : "y" in hit
                    ? hit.y
                    : undefined,
              radius: "radius" in hit ? hit.radius : undefined,
              entityIds: "entityIds" in hit ? hit.entityIds : undefined,
            })),
      getSurfaceEvents: () => [...this.surfaceEvents],
      getMacroLabels: () => this.macroRenderer.labelBoxList(),
      getMacroCamera: () => ({ ...this.macroCamera }),
      getInteriorCamera: () => ({ ...this.interiorCamera }),
      setMacroCamera: (camera) => {
        this.macroCamera = { ...this.macroCamera, ...camera };
        const rect = this.shell.stage.getBoundingClientRect();
        if (rect.width > 1 && rect.height > 1) this.clampMacroCamera(rect.width, rect.height);
        this.requestRender();
      },
      showMacro: () => this.backToMacro(),
      openLocation: (locationId) => this.enterLocation(locationId),
    };
    this.bindControls();
    this.bindCanvas();
    this.bindRpc();
    this.bindHostEvents();
    this.installDebugHook();
    this.resizeObserver = new ResizeObserver(() => {
      this.macroRenderer.invalidate();
      this.requestRender();
    });
    this.resizeObserver.observe(this.shell.stage);
  }

  start(): void {
    // The frontend module defers readiness until handlers and the initial shell
    // are installed. See Spindle's startup-ready contract.
    this.installHostBridge();
    this.ctx.ready();
    this.refreshDrawerVisibility();
    if (
      this.surfacePreference === "float" &&
      this.displayFloatButton() &&
      !(this.drawerOpen && this.drawerTabActive)
    ) {
      this.showFloatSurface(false);
    }
    this.requestState();
  }

  dispose(): void {
    if (this.destroyed) return;
    this.flushViewPersist();
    this.destroyed = true;
    for (const entry of this.pending.values()) window.clearTimeout(entry.timeoutId);
    this.pending.clear();
    if (this.refreshTimer !== null) window.clearTimeout(this.refreshTimer);
    if (this.raf !== null) cancelAnimationFrame(this.raf);
    this.raf = null;
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    for (const unsubscribe of this.cleanup.splice(0)) {
      try {
        unsubscribe();
      } catch {
        // Teardown is intentionally best-effort.
      }
    }
    this.popovers.destroy();
    this.sheets.destroy();
    this.stopCameraTween();
    this.stopWheelMomentum();
    this.liveUi.destroy();
    for (const handle of this.mountHandles) {
      try {
        handle.destroy();
      } catch {
        // Best-effort host component cleanup.
      }
    }
    this.mountHandles = [];
    this.macroRenderer.invalidate();
    if (this.floatWidget) {
      try {
        this.floatWidget.destroy();
      } catch {
        // The host may already have torn down the native window.
      }
      this.floatWidget = null;
    }
    this.floatWidgetDestroyed = true;
    this.uninstallDebugHook();
    this.uninstallHostBridge();
    this.tab.destroy();
  }

  // -------------------------------------------------------------------------
  // Host bridge (typed API for LumiverseFrontend's SpatialMapPane)
  // -------------------------------------------------------------------------

  private installHostBridge(): void {
    const api: SpindleMapHostApi = {
      version: 1,
      getStatus: () => this.hostStatus(),
      command: (command) => this.handleHostCommand(command),
      subscribe: (listener) => {
        this.hostSubscribers.add(listener);
        try {
          listener(this.hostStatus());
        } catch {
          // A host listener must never break map rendering.
        }
        return () => this.hostSubscribers.delete(listener);
      },
      onGoHere: (listener) => {
        this.goHereListeners.add(listener);
        return () => this.goHereListeners.delete(listener);
      },
    };
    this.hostApi = api;
    (this.tab.root as HTMLElement & { __spindleMap?: SpindleMapHostApi }).__spindleMap = api;
  }

  private uninstallHostBridge(): void {
    const root = this.tab.root as HTMLElement & { __spindleMap?: SpindleMapHostApi };
    if (this.hostApi && root.__spindleMap === this.hostApi) delete root.__spindleMap;
    this.hostApi = null;
    this.hostSubscribers.clear();
    this.goHereListeners.clear();
  }

  private hostStatus(): HostStatus {
    const snapshot = this.snapshot;
    const backfill = snapshot?.backfill;
    const split = snapshot ? splitParty(snapshot, this.follow.mode, this.followPrefs) : null;
    const transit = this.primaryTransit();
    let backfillStatus: HostBackfillStatus | null = null;
    if (backfill) {
      const current = backfill.currentLocationId
        ? backfill.items.find((item) => item.locationId === backfill.currentLocationId)
        : undefined;
      backfillStatus = {
        status: backfill.status,
        total: backfill.items.length,
        completed: backfill.completed,
        failed: backfill.failed,
        ...(current ? { current: current.locationName } : {}),
      };
    }
    return {
      ready: Boolean(snapshot),
      bound: Boolean(snapshot?.bound),
      view: this.view,
      mode: this.mapMode,
      follow: {
        mode: this.follow.mode,
        paused: this.follow.paused,
        targetName: this.follow.target?.name ?? null,
        targetEntityId: this.follow.target?.entityId ?? null,
        canPov: Boolean(snapshot && resolvePovEntity(snapshot, this.followPrefs)),
        split: split
          ? {
              povName: split.povName,
              povLocationName: split.povLocationName,
              featuredName: split.featuredName,
              featuredLocationName: split.featuredLocationName,
              switchTo: split.switchTo,
            }
          : null,
        transit: transit
          ? {
              ...(locationNameFor(snapshot, transit.fromLocationId)
                ? { fromLocationName: locationNameFor(snapshot, transit.fromLocationId)! }
                : {}),
              ...(transit.toLocationId && locationNameFor(snapshot, transit.toLocationId)
                ? { toLocationName: locationNameFor(snapshot, transit.toLocationId)! }
                : {}),
              ...(transit.mode ? { mode: transit.mode } : {}),
              ...(transit.label ? { label: transit.label } : {}),
            }
          : null,
      },
      activeLocationId: this.activeLocationId,
      activeSlotId: this.activeSlotId,
      activeVariantId: this.activeVariantId,
      work: (snapshot?.generation?.active ?? []).map((item) => ({
        ...item,
        label: GENERATION_PROGRESS_LABELS[item.action] ?? "Working…",
      })),
      lastGeneration: snapshot?.generation?.last ?? null,
      backfill: backfillStatus,
      autoGeneration: snapshot?.autoGeneration
        ? {
            queued: snapshot.autoGeneration.queued,
            nextEligibleAt: snapshot.autoGeneration.nextEligibleAt,
          }
        : null,
      agenda: {
        storyClock: snapshot?.storyClock ?? null,
        storyDataClock: snapshot?.storyDataClock ?? null,
        items: (snapshot?.agendaItems ?? []).map((item) => ({ ...item })),
        locations: (snapshot?.world?.locations ?? []).map((location) => ({
          id: location.id,
          name: location.name,
          ...(location.aliases ? { aliases: [...location.aliases] } : {}),
          ...(location.slotId ? { slotId: location.slotId } : {}),
        })),
      },
    };
  }

  private notifyHostStatus(): void {
    if (this.hostSubscribers.size === 0) return;
    const status = this.hostStatus();
    for (const listener of this.hostSubscribers) {
      try {
        listener(status);
      } catch {
        // Keep the map alive if a host callback throws.
      }
    }
  }

  private async handleHostCommand(command: HostCommand): Promise<HostCommandResult> {
    if (!this.snapshot) return { ok: false, message: "The map is still loading. Try again in a moment." };
    switch (command.type) {
      case "generate_world":
        return this.awaitMapMutation(
          { type: "generate_world", preset: command.preset, attach: true },
          command.type,
        );
      case "generate_location":
        return this.awaitMapMutation(
          {
            type: "generate_location",
            ...(command.brief
              ? {
                  brief: command.brief,
                  briefSource: command.briefSource ?? "user",
                }
              : {}),
            ...(command.placeType ? { placeType: command.placeType } : {}),
            ...(command.scaleHint ? { scaleHint: command.scaleHint } : {}),
          },
          command.type,
        );
      case "generate_interior":
        return this.awaitMapMutation(
          {
            type: "generate_interior",
            locationId: command.locationId,
            sizeTier: command.sizeTier ?? "standard",
            ...(command.placeType ? { placeType: command.placeType } : {}),
            ...(command.scaleHint ? { scaleHint: command.scaleHint } : {}),
          },
          command.type,
        );
      case "generate_variant": {
        const slotId = command.slotId ?? this.activeSlotId;
        if (!slotId) return { ok: false, message: "Open an interior first." };
        return this.awaitMapMutation(
          { type: "generate_variant", slotId },
          command.type,
        );
      }
      case "regenerate_interior":
        return this.awaitMapMutation(
          {
            type: "regenerate_interior",
            locationId: command.locationId,
            ...(command.sizeTier ? { sizeTier: command.sizeTier } : {}),
            ...(command.placeType ? { placeType: command.placeType } : {}),
            ...(command.scaleHint ? { scaleHint: command.scaleHint } : {}),
          },
          command.type,
        );
      case "delete_variant":
        return this.awaitMapMutation(
          {
            type: "delete_variant",
            slotId: command.slotId,
            variantId: command.variantId,
          },
          command.type,
        );
      case "open_brief":
        this.openBriefFromHost(
          command.kind,
          command.locationId,
          command.slotId,
          command.preset,
        );
        return { ok: true };
      case "cancel_generation":
        this.sendMutation({
          type: "cancel_generation",
          ...(command.action ? { action: command.action } : {}),
          ...(command.targetId ? { targetId: command.targetId } : {}),
        });
        return { ok: true, message: "Cancellation requested." };
      case "open_sync_status":
        this.openSyncStatus();
        return { ok: true };
      case "go_here":
        return this.goHere(command.locationId);
      case "focus_location": {
        const location = this.snapshot?.world?.locations.find(
          (candidate) => candidate.id === command.locationId,
        );
        if (!location) {
          return { ok: false, message: "That place is not on the current map." };
        }
        this.pauseFollowFromManual();
        this.stopCameraTween();
        if (this.view === "interior") {
          this.backToMacro({ pauseFollow: false, transition: false });
        }
        this.activeLocationId = location.id;
        this.hoverMacroId = location.id;
        this.panMacroTo(location.id);
        this.requestRender();
        this.notifyHostStatus();
        return {
          ok: true,
          locationId: location.id,
          message: `Focused ${location.name} on the map.`,
        };
      }
      case "set_map_mode":
        this.setMapMode(command.mode);
        return { ok: true, message: `Map mode: ${command.mode}.` };
      case "set_follow_mode":
        this.changeFollowMode(command.mode);
        return { ok: true, message: `Following: ${command.mode}.` };
      case "open_quick_jump":
        this.liveUi.openPalette();
        return { ok: true };
      case "open_settings":
        if (!this.settingsOpen) void this.toggleSettings();
        return { ok: true };
      case "populate_missing_interiors":
        return this.awaitMapMutation(
          {
            type: "populate_missing_interiors",
            action: command.action ?? "start",
            ...(command.maxPerBatch !== undefined
              ? { maxPerBatch: command.maxPerBatch }
              : {}),
            ...(command.itemId ? { itemId: command.itemId } : {}),
          },
          command.type,
        );
      case "reset_cursor":
        return this.awaitMapMutation(
          { type: "reset_cursor", mode: command.mode },
          command.type,
        );
      case "sync_now":
        return this.awaitMapMutation({ type: "sync_now" }, command.type);
      default:
        return { ok: false, message: "Unknown map command." };
    }
  }

  private openBriefFromHost(
    kind: "world" | "location" | "interior" | "variant",
    locationId?: string,
    slotId?: string,
    preset?: "rich" | "starter",
  ): void {
    if (kind === "world") {
      this.openGenerateWorld();
      return;
    }
    if (kind === "location") {
      this.openGenerateLocation();
      return;
    }
    if (kind === "interior") {
      const location =
        (this.snapshot?.world?.locations ?? []).find(
          (candidate) =>
            candidate.id === (locationId ?? this.activeLocationId),
        ) ?? (this.snapshot?.world?.locations ?? []).find(
          (candidate) => candidate.slotId !== undefined && candidate.slotId === (slotId ?? this.activeSlotId),
        );
      if (location) this.openGenerateInterior(location.id);
      return;
    }
    if (slotId && this.snapshot) {
      const cached = this.snapshot.variants[slotId];
      if (cached && this.activeSlotId !== slotId) this.activeSlotId = slotId;
    }
    this.openGenerateVariant();
    void preset;
  }

  private transitionLine(location: WorldDef["locations"][number]): string {
    const snapshot = this.snapshot;
    if (!snapshot?.world) return `I head to ${location.name} and take it in.`;
    const world = snapshot.world;
    const current =
      (this.activeLocationId
        ? world.locations.find((candidate) => candidate.id === this.activeLocationId)
        : undefined) ??
      Object.values(snapshot.state.entities)
        .map((entity) => world.locations.find((candidate) => candidate.id === entity.locationId))
        .find((candidate): candidate is WorldDef["locations"][number] => Boolean(candidate));
    const street = world.roads.find((road) => road.id === location.roadId)?.name;
    const transit = world.transitLines.find((line) => line.stopIds.includes(location.id))?.name;
    const travel = current && current.id !== location.id
      ? `I leave ${current.name}`
      : "I step outside";
    return `${travel} and make my way to ${location.name}${
      street ? ` on ${street}` : ""
    }${transit ? `, near the ${transit} stop` : ""}. I arrive at the entrance and take the place in.`;
  }

  private goHere(locationId: string): HostCommandResult {
    const snapshot = this.snapshot;
    const location = snapshot?.world?.locations.find(
      (candidate) => candidate.id === locationId,
    );
    if (!snapshot || !location) {
      return { ok: false, message: "That place is not on the current map." };
    }
    const line = this.transitionLine(location);
    let interiorQueued = false;
    if (!location.slotId) {
      // Queueing costs no model call. The user starts the queue explicitly
      // (Run now / Resume) from the status popover.
      this.sendMutation({
        type: "populate_missing_interiors",
        action: "queue",
        maxPerBatch: 1,
      });
      interiorQueued = true;
    }
    const request: HostGoHereRequest = {
      locationId: location.id,
      name: location.name,
      line,
      interiorQueued,
    };
    this.emitGoHereRequest(request);
    this.notify(
      interiorQueued
        ? `Composer prefilled for ${location.name}; its interior was queued (no call made yet).`
        : `Composer prefilled for ${location.name}.`,
      "info",
    );
    return {
      ok: true,
      line,
      interiorQueued,
      locationId: location.id,
      message: `Composer prefilled for ${location.name}.`,
    };
  }

  private emitGoHereRequest(request: HostGoHereRequest): void {
    for (const listener of this.goHereListeners) {
      try {
        listener(request);
      } catch {
        // Host prefill is best-effort.
      }
    }
  }

  private async awaitMapMutation(
    request: Record<string, unknown> & { type: string },
    commandType: string,
  ): Promise<HostCommandResult> {
    const snapshot = this.snapshot;
    if (!snapshot) return { ok: false, message: "The map is still loading." };
    const requestId = this.nextRequestId();
    const timeoutMs = GENERATION_MUTATION_TYPES.has(request.type)
      ? snapshot.settings.generationTimeoutSeconds * 1000 + GENERATION_RPC_GRACE_MS
      : AI_MUTATION_TYPES.has(request.type)
        ? AI_RPC_TIMEOUT_MS
        : RPC_TIMEOUT_MS;
    const generationLabel = IN_FLIGHT_LABELS[request.type];
    return new Promise<HostCommandResult>((resolve) => {
      let settled = false;
      const finish = (result: HostCommandResult): void => {
        if (settled) return;
        settled = true;
        resolve(result);
      };
      const timeoutId = window.setTimeout(() => {
        const entry = this.pending.get(requestId);
        if (!entry) return;
        this.pending.delete(requestId);
        if (entry.generating) this.endGeneration();
        finish({
          ok: false,
          message: "The map backend did not respond in time.",
        });
      }, timeoutMs);
      this.pending.set(requestId, {
        kind: "mutation",
        epoch: this.syncEpoch,
        chatId: snapshot.chatId,
        timeoutId,
        ...(generationLabel ? { generating: generationLabel } : {}),
        resolve: (message) => {
          finish(this.hostResultFromMessage(message));
        },
        reject: (error) => {
          finish({ ok: false, message: error.message });
        },
      });
      if (generationLabel) this.beginGeneration(generationLabel, timeoutMs);
      try {
        this.ctx.sendToBackend({
          ...request,
          requestId,
          chatId: snapshot.chatId,
          baseRevision: snapshot.revision,
        });
      } catch (error) {
        window.clearTimeout(timeoutId);
        this.pending.delete(requestId);
        finish({
          ok: false,
          message: error instanceof Error ? error.message : String(error),
        });
      }
      void commandType;
    });
  }

  private hostResultFromMessage(message: BackendResponse): HostCommandResult {
    if (message.type === "state_snapshot") {
      return {
        ok: true,
        ...(message.notice ? { message: message.notice.message } : {}),
        revision: message.snapshot.revision,
      };
    }
    if (message.type === "mutation_error") {
      // A user-requested cancel is not a failure: the pane should return to
      // its normal onboarding state with the in-flight lock already cleared.
      if (message.error === "GENERATION_CANCELLED") {
        return { ok: true, message: "Generation cancelled; the map was not changed." };
      }
      if (message.error === "REVISION_CONFLICT") void this.requestState();
      return {
        ok: false,
        message: message.message || message.error,
        error: message.error,
        ...(message.latestSnapshot
          ? { revision: message.latestSnapshot.revision }
          : {}),
      };
    }
    return { ok: false, message: "Unexpected response from the map backend." };
  }

  private installDebugHook(): void {
    (window as Window & { __spindleMapDebug?: SpindleMapDebug }).__spindleMapDebug = this.debug;
  }

  private uninstallDebugHook(): void {
    const scope = window as Window & { __spindleMapDebug?: SpindleMapDebug };
    if (scope.__spindleMapDebug === this.debug) delete scope.__spindleMapDebug;
  }

  // -------------------------------------------------------------------------
  // Visibility and rendering
  // -------------------------------------------------------------------------

  private requestRender(): void {
    this.scheduleViewPersist();
    this.dirty = true;
    this.refreshDrawingVisibility();
    if (!this.visible) {
      this.hiddenSkips += 1;
      return;
    }
    if (this.raf !== null) return;
    this.scheduledCount += 1;
    this.raf = requestAnimationFrame(() => {
      this.raf = null;
      if (!this.visible) {
        this.dirty = true;
        return;
      }
      this.drawNow();
    });
  }

  private displayFloatButton(): boolean {
    return (
      !this.floatWidgetDestroyed &&
      typeof (this.ctx.ui as unknown as { createFloatWidget?: unknown }).createFloatWidget ===
        "function"
    );
  }

  private recordSurfaceEvent(event: string): void {
    this.surfaceEvents.push(`${Math.round(performance.now())}ms ${event}`);
    if (this.surfaceEvents.length > 40) this.surfaceEvents.shift();
  }

  private computeSurfaceVisible(): boolean {
    if (this.documentHidden) return false;
    if (this.activeSurface === "drawer") {
      return this.drawerOpen && this.drawerTabActive && this.drawerRootOnScreen();
    }
    if (this.activeSurface === "float") {
      try {
        return this.floatWidget !== null && this.floatWidget.isVisible();
      } catch {
        return false;
      }
    }
    return false;
  }

  /**
   * The host can briefly (or in the live sidebar UI, persistently) report its
   * drawer as open while the panel is actually translated off-screen. A stale
   * open event must not steal focus back from a just-created float widget.
   */
  private drawerRootOnScreen(): boolean {
    if (!this.tab.root.isConnected) return false;
    let element: Element | null = this.tab.root;
    for (let depth = 0; element && depth < 8; depth += 1, element = element.parentElement) {
      const rect = element.getBoundingClientRect();
      if (rect.width < 80 || rect.height < 40) continue;
      return (
        rect.right > 0 &&
        rect.bottom > 0 &&
        rect.left < window.innerWidth &&
        rect.top < window.innerHeight
      );
    }
    return false;
  }

  private drawerOnScreen(): boolean {
    return this.drawerOpen && this.drawerTabActive && this.drawerRootOnScreen();
  }

  /** Sync the cheap drawing gate without changing the chosen surface. */
  private refreshDrawingVisibility(): void {
    const nextVisible = this.computeSurfaceVisible();
    if (nextVisible === this.visible) return;
    this.visible = nextVisible;
    this.shell.root.dataset.visible = nextVisible ? "true" : "false";
    if (!nextVisible) {
      if (this.raf !== null) {
        cancelAnimationFrame(this.raf);
        this.raf = null;
      }
      this.cancelPointerGesture();
      this.clearHover();
      this.popovers.close();
      this.dirty = true;
      return;
    }
    // The pane's quickbar is the only visible action bar there, so sync it as
    // soon as the host reports the tab visible instead of waiting for the next
    // snapshot or pointer event.
    this.updateChrome();
  }

  private updateSurfaceVisibility(): void {
    this.refreshDrawingVisibility();
    this.shell.root.dataset.surface = this.activeSurface ?? "none";
    const display = this.shell.buttons.display;
    const floating = this.activeSurface === "float";
    display.textContent = floating ? "Dock" : "Float";
    display.title = floating
      ? "Return the map to the drawer tab."
      : "Open the map in a persistent floating widget.";
    display.dataset.active = floating ? "true" : "false";
    let floatVisible = false;
    try {
      floatVisible = this.floatWidget?.isVisible() ?? false;
    } catch {
      floatVisible = false;
    }
    this.shell.root.dataset.floatVisible = String(floatVisible);
    if (this.visible) this.requestRender();
  }

  private mountShell(surface: "drawer" | "float"): void {
    const destination = surface === "float" ? this.floatWidget?.root : this.tab.root;
    if (!destination) return;
    if (this.shell.root.parentElement !== destination) {
      destination.appendChild(this.shell.root);
    }
    this.shell.root.dataset.surface = surface;
  }

  private ensureFloatWidget(): boolean {
    if (this.floatWidget) return true;
    if (this.floatWidgetDestroyed) return false;
    const api = this.ctx.ui as unknown as {
      createFloatWidget?: (options: {
        width?: number;
        height?: number;
        initialPosition?: { x: number; y: number };
        tooltip?: string;
        chromeless?: boolean;
      }) => SpindleFloatWidgetHandle;
    };
    if (typeof api.createFloatWidget !== "function") {
      this.notify("This host does not provide a floating widget API.", "warn", true);
      return false;
    }
    try {
      const width = 540;
      const height = 640;
      const widget = api.createFloatWidget({
        width,
        height,
        initialPosition: {
          x: Math.max(16, Math.round(window.innerWidth - width - 24)),
          y: 72,
        },
        tooltip: "Spatial Map",
        chromeless: true,
      });
      widget.root.classList.add("sm-float-root");
      this.floatWidget = widget;
      return true;
    } catch (error) {
      this.notify(
        `Floating widget unavailable: ${
          error instanceof Error ? error.message : String(error)
        }. The drawer tab remains available.`,
        "warn",
        true,
      );
      return false;
    }
  }

  private persistSurfacePreference(): void {
    try {
      window.localStorage.setItem(SURFACE_PREFERENCE_KEY, this.surfacePreference);
    } catch {
      // Preference is best-effort only.
    }
  }

  private showFloatSurface(persist = true): boolean {
    const rootRect = this.tab.root.getBoundingClientRect();
    this.recordSurfaceEvent(
      `showFloatSurface open=${this.drawerOpen} tab=${this.drawerTabActive} connected=${this.tab.root.isConnected} root=${Math.round(rootRect.x)},${Math.round(rootRect.y)},${Math.round(rootRect.width)}x${Math.round(rootRect.height)} onScreen=${this.drawerRootOnScreen()}`,
    );
    if (!this.ensureFloatWidget() || !this.floatWidget) {
      // Keep the drawer as the reliable fallback when ui_panels is ungranted
      // or the host cannot create a floating widget.
      this.surfacePreference = "drawer";
      this.persistSurfacePreference();
      return false;
    }
    if (persist) {
      this.surfacePreference = "float";
      this.persistSurfacePreference();
    }
    const drawerWasOpen = this.drawerOpen;
    if (drawerWasOpen) this.drawerSuppressedForFloat = true;
    this.floatWidget.setVisible(true);
    this.activeSurface = "float";
    this.mountShell("float");
    this.updateSurfaceVisibility();
    if (drawerWasOpen) this.closeHostDrawer();
    return true;
  }

  private closeHostDrawer(): void {
    this.floatCloseGuardUntil = performance.now() + 900;
    try {
      this.ctx.sendToBackend({ type: "close_host_drawer" } satisfies FrontendRequest);
    } catch {
      // The fallback drawer remains usable if the host cannot navigate.
    }
    scheduleCanvasCloseRefresh(
      () => this.refreshDrawerVisibility(),
      () => this.destroyed,
    );
  }

  private showDrawerSurface(persist = true): void {
    this.recordSurfaceEvent("showDrawerSurface");
    if (persist) {
      this.surfacePreference = "drawer";
      this.persistSurfacePreference();
    }
    this.drawerSuppressedForFloat = false;
    if (this.floatWidget) {
      try {
        if (this.floatWidget.isVisible()) this.floatWidget.setVisible(false);
      } catch {
        // Fall back to the drawer if the widget handle is gone.
      }
    }
    this.activeSurface = "drawer";
    this.mountShell("drawer");
    this.updateSurfaceVisibility();
  }

  private toggleFloatButton(): void {
    if (this.activeSurface === "float") {
      this.showDrawerSurface(true);
      this.activateHostDrawerTab();
      return;
    }
    this.showFloatSurface(true);
  }

  private togglePreferredSurface(): void {
    if (this.surfacePreference === "float") {
      const floatVisible =
        this.activeSurface === "float" && (this.floatWidget?.isVisible() ?? false);
      if (floatVisible) {
        // A second Alt+M returns to the drawer when it is open; otherwise it
        // simply hides the float and stops all drawing.
        try {
          this.floatWidget?.setVisible(false);
        } catch {
          // Ignore a stale handle.
        }
        if (this.drawerOnScreen()) {
          this.drawerSuppressedForFloat = false;
          this.showDrawerSurface(false);
        } else {
          this.activeSurface = null;
          this.updateSurfaceVisibility();
        }
        return;
      }
      this.showFloatSurface(false);
      return;
    }
    if (!this.drawerOnScreen()) {
      this.activateHostDrawerTab();
    }
  }

  private activateHostDrawerTab(): void {
    recoverCanvasDrawerTab({
      tabId: this.tab.tabId,
      activate: () => this.tab.activate(),
      isVisible: () => this.drawerRootOnScreen(),
      refresh: (forceShowDrawer) => this.refreshDrawerVisibility(forceShowDrawer),
      isDestroyed: () => this.destroyed,
    });
  }

  private refreshDrawerVisibility(forceShowDrawer = false): void {
    const drawer = this.ctx.ui.events.getDrawerState();
    this.drawerOpen = drawer.open;
    this.drawerTabActive = drawer.tabId === this.tab.tabId;
    this.documentHidden = document.hidden;
    this.recordSurfaceEvent(
      `drawer open=${drawer.open} tab=${drawer.tabId === this.tab.tabId} force=${forceShowDrawer} active=${this.activeSurface} suppressed=${this.drawerSuppressedForFloat}`,
    );
    // A just-requested close can emit a stale `open=true` while the host panel
    // is still animating out. Ignore that transition unless the user activates
    // the tab again.
    const ignoreStaleOpen =
      this.activeSurface === "float" &&
      !forceShowDrawer &&
      (performance.now() < this.floatCloseGuardUntil || !this.drawerRootOnScreen());
    const drawerVisible =
      this.drawerOpen && this.drawerTabActive && !ignoreStaleOpen;
    if (!drawerVisible) this.flushViewPersist();
    if (!drawerVisible) {
      this.drawerSuppressedForFloat = false;
    } else if (
      forceShowDrawer ||
      !this.drawerSuppressedForFloat
    ) {
      if (this.activeSurface !== "drawer") {
        this.activeSurface = "drawer";
        if (this.floatWidget) {
          try {
            if (this.floatWidget.isVisible()) this.floatWidget.setVisible(false);
          } catch {
            // The drawer remains the fallback.
          }
        }
        this.mountShell("drawer");
      }
    }
    if (!drawerVisible && this.activeSurface === "drawer") {
      if (
        this.surfacePreference === "float" &&
        this.floatWidget &&
        !this.floatWidgetDestroyed
      ) {
        this.activeSurface = "float";
        try {
          this.floatWidget.setVisible(true);
        } catch {
          // Ignore; the drawer will be offered again next activation.
        }
        this.mountShell("float");
      } else {
        this.activeSurface = null;
      }
    }
    this.updateSurfaceVisibility();
    if (this.activeSurface === "float") {
      try {
        if (!this.floatWidget?.isVisible()) {
          this.refreshDrawingVisibility();
        }
      } catch {
        // Draw gate handles a stale handle.
      }
    }
    if (this.visible) {
      this.requestRender();
    }
  }

  private drawNow(): void {
    this.refreshDrawingVisibility();
    if (!this.visible) return;
    const snapshot = this.snapshot;
    const rect = this.shell.stage.getBoundingClientRect();
    const width = Math.max(1, Math.floor(rect.width));
    const height = Math.max(1, Math.floor(rect.height));
    if (width < 2 || height < 2) {
      this.dirty = true;
      return;
    }
    const dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 3));
    const canvas = this.shell.canvas;
    // The drawer/pane can be much smaller than the window. Chrome that does not
    // fit is hidden from CSS keyed on this flag, so the canvas keeps the room.
    this.shell.root.dataset.compact = width < 720 || height < 420 ? "true" : "false";
    this.shell.root.dataset.narrow = width < 480 ? "true" : "false";
    this.shell.root.dataset.short = height < 420 ? "true" : "false";
    const pixelWidth = Math.round(width * dpr);
    const pixelHeight = Math.round(height * dpr);
    if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
    this.drawCount += 1;
    this.dirty = false;
    this.shell.root.dataset.draws = String(this.drawCount);

    if (!snapshot || !snapshot.world) {
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = "#111316";
        ctx.fillRect(0, 0, width, height);
      }
      this.macroHits = [];
      this.isoHits = [];
      return;
    }

    if (this.view === "macro") {
      const detail = this.macroCamera.zoom >= MACRO_LOD_ZOOM ? "high" : "low";
      this.macroHits = this.macroRenderer.draw(canvas, {
        world: snapshot.world,
        detail,
        camera: this.macroCamera,
        width,
        height,
        dpr,
        pinsByLocation: this.macroPins(snapshot),
        hoverLocationId: this.hoverMacroId,
        hoverRoadId: this.hoverMacroRoadId,
        activeLocationId: this.activeLocationId,
        povLocationId:
          Object.values(snapshot.state.entities).find(
            (entity) => !entity.archived && entity.kind === "persona",
          )?.locationId ?? null,
        labelsMode: this.labelsMode,
        interiorLocationIds: new Set(
          snapshot.world.locations
            .filter((location) => location.slotId && snapshot.variants[location.slotId])
            .map((location) => location.id),
        ),
        locationStates: this.pinStates,
        breadcrumbs: this.macroBreadcrumbs(),
        transit: readAllInTransit(snapshot).map((transit) => ({
          fromLocationId: transit.fromLocationId,
          ...(transit.toLocationId ? { toLocationId: transit.toLocationId } : {}),
          ...(transit.label ? { label: transit.label } : {}),
          ...(transit.mode ? { mode: transit.mode } : {}),
        })),
        animTime: performance.now() / 1000,
      });
      this.isoHits = [];
    } else {
      const layout = this.interiorLayout;
      const variant = this.layoutPreviewVariant ??
        (this.activeSlotId ? snapshot.variants[this.activeSlotId] : undefined);
      if (!layout || !variant) {
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.fillStyle = "#111316";
          ctx.fillRect(0, 0, width, height);
        }
        this.isoHits = [];
        return;
      }
      const drag =
        this.drag && this.view === "interior"
          ? {
              fromX: this.drag.fromX,
              fromY: this.drag.fromY,
              toX: this.drag.toX,
              toY: this.drag.toY,
            }
          : null;
      this.isoHits = drawIso(canvas, {
        variant,
        layout,
        state: snapshot.state,
        camera: this.interiorCamera,
        width,
        height,
        dpr,
        activeZ: this.activeZ,
        floorMode: this.floorMode,
        hover: this.hoverIso,
        selection: this.selection,
        drag,
        mode: this.interiorMode,
        angle: this.viewAngle,
        labels: this.labelsMode,
        trail: this.moveTrail && this.moveTrail.floor === this.activeZ ? this.moveTrail : null,
        showClusters: true,
        breadcrumbs: this.interiorBreadcrumbs(),
      });
      this.macroHits = [];
    }
    // Generating rings animate on canvas. Keep a light redraw cadence only
    // while a pin is generating and the map is actually visible.
    if (
      Object.values(this.pinStates).some((pin) => pin.state === "generating")
    ) {
      window.setTimeout(() => {
        if (!this.destroyed && this.visible) this.requestRender();
      }, 220);
    }
  }

  private macroPins(snapshot: Snapshot): Record<string, MacroPin[]> {
    const pins: Record<string, MacroPin[]> = {};
    for (const entity of Object.values(snapshot.state.entities)) {
      if (entity.archived || entity.tier !== "main_ensemble") continue;
      if (entity.kind !== "character" && entity.kind !== "persona") continue;
      if (!entity.locationId) continue;
      const list = pins[entity.locationId] ?? [];
      list.push({
        id: entity.id,
        name: entity.name,
        color: pinColorFor(entity.id),
      });
      pins[entity.locationId] = list;
    }
    for (const list of Object.values(pins)) list.sort((a, b) => a.name.localeCompare(b.name));
    return pins;
  }

  // -------------------------------------------------------------------------
  // Backend protocol
  // -------------------------------------------------------------------------

  private bindRpc(): void {
    this.cleanup.push(
      this.ctx.onBackendMessage((payload) => {
        this.handleBackendMessage(payload);
      }),
    );
  }

  private nextRequestId(): string {
    this.requestSeq += 1;
    return `spindle_map_${Date.now().toString(36)}_${this.requestSeq}`;
  }

  private sendLoreRequest(
    request:
      | { type: "lore_status" }
      | {
          type: "preview_lore_sources";
          kind: LoreBudgetKind;
          brief: string;
          excludedLoreIds: string[];
          includedLoreBookIds: string[];
        }
      | {
          type: "set_lore_book_selection";
          bookId: string;
          selected: boolean;
        }
      | {
          type: "draft_brief";
          kind: "world" | "location" | "interior" | "variant";
          locationId?: string;
          slotId?: string;
          placeType?: string;
          scaleHint?: string;
          sizeTier?: string;
        }
      | {
          type: "preview_interior_program";
          locationId: string;
          brief?: string;
          placeType?: string;
          scaleHint?: string;
          sizeTier?: string;
        },
  ): Promise<BackendResponse> {
    const snapshot = this.snapshot;
    if (!snapshot) return Promise.reject(new Error("The map is still loading."));
    const requestId = this.nextRequestId();
    return new Promise<BackendResponse>((resolve, reject) => {
      const timeoutId = window.setTimeout(() => {
        const entry = this.pending.get(requestId);
        if (!entry) return;
        this.pending.delete(requestId);
        reject(new Error("The lore source request timed out."));
      }, LORE_RPC_TIMEOUT_MS);
      this.pending.set(requestId, {
        kind: "lore",
        epoch: this.syncEpoch,
        chatId: snapshot.chatId,
        timeoutId,
        resolve,
        reject,
      });
      try {
        this.ctx.sendToBackend({
          ...request,
          requestId,
          chatId: snapshot.chatId,
        });
      } catch (error) {
        window.clearTimeout(timeoutId);
        this.pending.delete(requestId);
        reject(error instanceof Error ? error : new Error(String(error)));
      }
    });
  }

  private async fetchLoreStatus(): Promise<LoreSourceStatus> {
    const response = await this.sendLoreRequest({ type: "lore_status" });
    if (response.type !== "lore_status") {
      throw new Error("Unexpected lore status response.");
    }
    return response.status;
  }

  private async fetchDraftBrief(
    kind: "world" | "location" | "interior" | "variant",
    locationId?: string,
    slotId?: string,
    placeType?: LocationPlaceType,
    scaleHint?: LocationScaleHint,
    sizeTier?: "quick" | "standard" | "landmark",
  ): Promise<{ brief: string; sources: string[]; fromChat: boolean }> {
    const response = await this.sendLoreRequest({
      type: "draft_brief",
      kind,
      ...(locationId ? { locationId } : {}),
      ...(slotId ? { slotId } : {}),
      ...(placeType ? { placeType } : {}),
      ...(scaleHint ? { scaleHint } : {}),
      ...(sizeTier ? { sizeTier } : {}),
    });
    if (response.type !== "draft_brief") {
      throw new Error("Unexpected brief draft response.");
    }
    return response.draft;
  }

  private async fetchInteriorProgramPreview(
    locationId: string,
    query: {
      brief?: string;
      placeType?: string;
      scaleHint?: string;
      sizeTier?: string;
    },
  ): Promise<string> {
    const response = await this.sendLoreRequest({
      type: "preview_interior_program",
      locationId,
      ...(query.brief ? { brief: query.brief } : {}),
      ...(query.placeType ? { placeType: query.placeType } : {}),
      ...(query.scaleHint ? { scaleHint: query.scaleHint } : {}),
      ...(query.sizeTier ? { sizeTier: query.sizeTier } : {}),
    });
    if (response.type !== "interior_program_preview") {
      throw new Error("Unexpected interior program preview response.");
    }
    return response.summary;
  }

  private async fetchLorePreview(
    kind: LoreBudgetKind,
    brief: string,
    excludedLoreIds: string[],
    includedLoreBookIds: string[],
  ): Promise<LoreSourcesPreview> {
    const response = await this.sendLoreRequest({
      type: "preview_lore_sources",
      kind,
      brief,
      excludedLoreIds,
      includedLoreBookIds,
    });
    if (response.type !== "lore_sources_preview") {
      throw new Error("Unexpected lore preview response.");
    }
    return response.preview;
  }

  private async setLoreBookSelection(
    bookId: string,
    selected: boolean,
  ): Promise<LoreSourceStatus> {
    const response = await this.sendLoreRequest({
      type: "set_lore_book_selection",
      bookId,
      selected,
    });
    if (response.type !== "lore_status") {
      throw new Error("Unexpected lore selection response.");
    }
    return response.status;
  }

  private sendReworkRequest(
    request: {
      slotId: string;
      scope: InteriorReworkScope;
      prompt?: string;
    },
  ): Promise<InteriorReworkReport> {
    const snapshot = this.snapshot;
    if (!snapshot) return Promise.reject(new Error("The map is still loading."));
    const requestId = this.nextRequestId();
    const timeoutMs =
      snapshot.settings.generationTimeoutSeconds * 1000 + GENERATION_RPC_GRACE_MS;
    const label = "Preparing the rework report…";
    return new Promise<InteriorReworkReport>((resolve, reject) => {
      const timeoutId = window.setTimeout(() => {
        const entry = this.pending.get(requestId);
        if (!entry) return;
        this.pending.delete(requestId);
        if (entry.generating) this.endGeneration();
        reject(new Error("The rework report request timed out."));
      }, timeoutMs);
      this.pending.set(requestId, {
        kind: "rework",
        epoch: this.syncEpoch,
        chatId: snapshot.chatId,
        timeoutId,
        generating: label,
        resolve: (message) => {
          if (message.type === "interior_rework_report") resolve(message.report);
          else reject(new Error("Unexpected response while preparing the rework report."));
        },
        reject,
      });
      this.beginGeneration(label, timeoutMs);
      try {
        this.ctx.sendToBackend({
          type: "preview_interior_rework",
          ...request,
          requestId,
          chatId: snapshot.chatId,
        });
      } catch (error) {
        window.clearTimeout(timeoutId);
        this.pending.delete(requestId);
        this.endGeneration();
        reject(error instanceof Error ? error : new Error(String(error)));
      }
    });
  }

  private requestState(): void {
    const active = this.ctx.getActiveChat().chatId;
    this.hostChatId = active;
    this.syncEpoch += 1;
    const requestId = this.nextRequestId();
    const epoch = this.syncEpoch;
    const timeoutId = window.setTimeout(() => {
      const entry = this.pending.get(requestId);
      if (!entry) return;
      this.pending.delete(requestId);
      if (entry.kind === "get_state" && entry.epoch === this.syncEpoch && !this.snapshot) {
        this.notify("The map backend did not respond. Try reopening the tab.", "warn", true);
      }
    }, RPC_TIMEOUT_MS);
    this.pending.set(requestId, {
      kind: "get_state",
      epoch,
      chatId: active,
      timeoutId,
    });
    try {
      this.ctx.sendToBackend({
        type: "get_state",
        requestId,
        hostChatId: active,
        demo: this.demoRequested,
      } satisfies FrontendRequest);
    } catch (error) {
      window.clearTimeout(timeoutId);
      this.pending.delete(requestId);
      this.notify(error instanceof Error ? error.message : String(error), "error", true);
    }
    if (!this.snapshot) this.shell.setStatus("Loading map…", "info");
  }

  private sendMutation(
    request: Record<string, unknown> & { type: string },
    options: { skipHistory?: boolean } = {},
  ): void {
    const snapshot = this.snapshot;
    if (!snapshot) {
      this.notify("The map is still loading.", "warn", true);
      return;
    }
    if (!options.skipHistory && this.mapMode === "build") {
      const entry = buildHistoryEntry(snapshot, request);
      if (entry) {
        this.historyUndo = pushHistory(this.historyUndo, entry);
        this.historyRedo = [];
        this.refreshHistoryUi();
      }
    }
    const requestId = this.nextRequestId();
    const timeoutMs = GENERATION_MUTATION_TYPES.has(request.type)
      ? snapshot.settings.generationTimeoutSeconds * 1000 + GENERATION_RPC_GRACE_MS
      : AI_MUTATION_TYPES.has(request.type)
        ? AI_RPC_TIMEOUT_MS
        : RPC_TIMEOUT_MS;
    const generationLabel = IN_FLIGHT_LABELS[request.type];
    const timeoutId = window.setTimeout(() => {
      const entry = this.pending.get(requestId);
      if (!entry) return;
      this.pending.delete(requestId);
      if (entry.generating) this.endGeneration();
      this.notify("The map backend did not respond in time.", "warn", true);
    }, timeoutMs);
    this.pending.set(requestId, {
      kind: "mutation",
      epoch: this.syncEpoch,
      chatId: snapshot.chatId,
      timeoutId,
      ...(generationLabel ? { generating: generationLabel } : {}),
    });
    if (generationLabel) this.beginGeneration(generationLabel, timeoutMs);
    try {
      this.ctx.sendToBackend({
        ...request,
        requestId,
        chatId: snapshot.chatId,
        baseRevision: snapshot.revision,
      });
    } catch (error) {
      window.clearTimeout(timeoutId);
      this.pending.delete(requestId);
      this.notify(error instanceof Error ? error.message : String(error), "error", true);
    }
  }

  /** Immediate, visible proof that a slow map operation is running. */
  private beginGeneration(label: string, timeoutMs: number): void {
    this.generationStartedAt = performance.now();
    this.shell.root.dataset.generating = "true";
    this.shell.generating.element.hidden = true;
    window.clearTimeout(this.generationShowTimer);
    this.generationShowTimer = window.setTimeout(() => {
      if (this.shell.root.dataset.generating !== "true") return;
      this.shell.generating.element.hidden = false;
    }, PROGRESS_SHOW_DELAY_MS);
    this.shell.generating.title.textContent = label;
    const seconds = Math.round(timeoutMs / 1000);
    const tick = (): void => {
      const elapsed = Math.round((performance.now() - this.generationStartedAt) / 1000);
      this.shell.generating.sub.textContent =
        `${elapsed}s elapsed · can take up to ${seconds}s · you can keep working in the chat`;
    };
    tick();
    if (this.generationTimer !== null) window.clearInterval(this.generationTimer);
    this.generationTimer = window.setInterval(tick, 500);
    for (const name of [
      "generateWorld",
      "generateLocation",
      "generateVariant",
      "rework",
    ] as const) {
      this.setButtonEnabled(name, false);
    }
  }

  private endGeneration(): void {
    window.clearTimeout(this.generationShowTimer);
    if (this.generationTimer !== null) {
      window.clearInterval(this.generationTimer);
      this.generationTimer = null;
    }
    if (this.shell.generating.element.hidden) {
      delete this.shell.root.dataset.generating;
      return;
    }
    this.shell.generating.element.hidden = true;
    this.shell.generating.title.textContent = "";
    this.shell.generating.sub.textContent = "";
    delete this.shell.root.dataset.generating;
    this.updateChrome();
  }

  private handleBackendMessage(payload: unknown): void {
    if (!payload || typeof payload !== "object") return;
    const message = payload as BackendResponse;
    if (message.type === "state_updated") {
      this.handleStateUpdated(message.chatId, message.revision);
      return;
    }
    if (message.type === "status") {
      this.notify(message.message, message.level, false);
      return;
    }
    const requestId = message.requestId;
    const pending = requestId ? this.pending.get(requestId) : undefined;
    if (!requestId || !pending) return;
    window.clearTimeout(pending.timeoutId);
    this.pending.delete(requestId);
    if (pending.generating) this.endGeneration();

    if (pending.kind === "get_state" && pending.epoch !== this.syncEpoch) return;

    if (pending.kind === "rework") {
      if (message.type === "interior_rework_report") {
        if (this.snapshot && this.snapshot.chatId !== pending.chatId) {
          pending.reject?.(new Error("The chat changed while the report was loading."));
        } else {
          pending.resolve?.(message);
        }
      } else if (message.type === "mutation_error") {
        pending.reject?.(new Error(message.message || message.error));
      } else {
        pending.reject?.(new Error("Unexpected response while preparing the rework report."));
      }
      return;
    }

    if (pending.kind === "archive") {
      if (message.type === "mutation_error") {
        pending.reject?.(new Error(message.message || message.error));
      } else {
        pending.resolve?.(message);
      }
      return;
    }

    if (pending.kind === "lore") {
      if (
        message.type === "lore_status" ||
        message.type === "lore_sources_preview" ||
        message.type === "draft_brief" ||
        message.type === "interior_program_preview"
      ) {
        if (this.snapshot && this.snapshot.chatId !== pending.chatId) {
          pending.reject?.(new Error("The chat changed while lore sources were loading."));
        } else {
          pending.resolve?.(message);
        }
      } else if (message.type === "mutation_error") {
        pending.reject?.(new Error(message.message || message.error));
      } else {
        pending.reject?.(new Error("Unexpected response while loading lore sources."));
      }
      return;
    }

    if (message.type === "state_snapshot") {
      if (
        pending.kind === "mutation" &&
        this.snapshot &&
        this.snapshot.chatId !== pending.chatId
      ) {
        return;
      }
      this.applySnapshot(message.snapshot, message.notice);
      this.enterPendingInterior();
      pending.resolve?.(message);
      if (message.restore) {
        const { trashId, label } = message.restore;
        this.shell.showToast(`Deleted ${label}.`, "ok", {
          label: "Undo",
          onClick: () => {
            this.sendMutation({ type: "restore_world", trashId });
          },
        });
      }
      return;
    }

    if (message.type === "mutation_error") {
      if (pending.kind === "mutation" && pending.chatId !== null) {
        if (this.snapshot && this.snapshot.chatId !== pending.chatId) return;
      }
      if (message.latestSnapshot) {
        this.applySnapshot(message.latestSnapshot);
      }
      this.pendingInteriorLocationId = null;
      this.updateChrome();
      this.notify(
        message.message || message.error,
        message.error === "STALE_REVISION" || message.error === "STALE_SWAP"
          ? "warn"
          : "error",
        true,
      );
      pending.resolve?.(message);
    }
  }

  private handleStateUpdated(chatId: string, revision: number): void {
    const snapshot = this.snapshot;
    if (!snapshot || snapshot.chatId !== chatId) return;
    if (revision <= snapshot.revision) return;
    this.pendingRefresh = { chatId, revision };
    if (this.refreshTimer !== null) return;
    this.refreshTimer = window.setTimeout(() => {
      this.refreshTimer = null;
      const target = this.pendingRefresh;
      this.pendingRefresh = null;
      if (!target) return;
      if (
        this.snapshot &&
        this.snapshot.chatId === target.chatId &&
        this.snapshot.revision < target.revision
      ) {
        this.requestState();
      }
    }, REFRESH_DEBOUNCE_MS);
  }

  private applySnapshot(
    snapshot: Snapshot,
    notice?: { message: string; level: "info" | "ok" | "warn" | "error" },
  ): void {
    const previous = this.snapshot;
    if (
      previous &&
      previous.chatId === snapshot.chatId &&
      snapshot.revision < previous.revision
    ) {
      return;
    }
    const chatChanged =
      !previous ||
      previous.chatId !== snapshot.chatId ||
      previous.viewMode !== snapshot.viewMode;
    if (chatChanged && previous) {
      this.flushViewPersist();
      this.lastPersistedView = "";
    }
    this.snapshot = snapshot;
    this.hostChatId = snapshot.hostChatId;
    if (!this.roomDrag) this.layoutPreviewVariant = null;

    let restoredView: SavedMapView | null = null;
    if (chatChanged) {
      this.view = "macro";
      this.activeLocationId = null;
      this.activeSlotId = null;
      this.activeVariantId = null;
      this.activeZ = 0;
      this.floorMode = "stacked";
      this.macroCamera = { x: 0.5, y: 0.5, zoom: 1 };
      this.interiorLayout = null;
      this.interiorVariantSignature = "";
      this.interiorVariantId = null;
      this.interiorSlotId = null;
      this.floorBarKey = "";
      this.selection = null;
      this.hoverIso = null;
      this.hoverMacroId = null;
      this.hoverMacroRoadId = null;
      this.reparentMode = false;
      this.drag = null;
      this.pan = null;
      this.roomDrag = null;
      this.layoutMode = false;
      this.layoutPreviewVariant = null;
      this.focusEntityId = null;
      this.visited = this.loadVisited(snapshot.chatId);
      this.lastSeenTurn = {};
      this.pinStates = {};
      this.inspectedRoomId = null;
      this.historyUndo = [];
      this.historyRedo = [];
      this.archiveProbed = false;
      this.archiveProbeInFlight = false;
      this.archiveSupported = false;
      this.archiveOpen = false;
      this.archiveLoading = false;
      this.archiveEntries = [];
      this.archiveMessage = undefined;
      this.stopCameraTween();
      this.stopWheelMomentum();
      this.liveUi.closePalette();
      this.popovers.close();
      this.sheets.close(false);
      this.macroRenderer.invalidate();

      const saved = this.loadSavedView(snapshot.chatId);
      if (saved) {
        restoredView = saved;
        this.macroCamera = { ...saved.macroCamera };
        this.interiorCamera = { ...saved.interiorCamera };
        this.activeZ = saved.activeZ;
        this.floorMode = saved.floorMode;
        this.viewAngle = saved.viewAngle;
        this.interiorMode = saved.interiorMode;
        if (saved.view === "interior") {
          const location = snapshot.world?.locations.find(
            (candidate) => candidate.id === saved.activeLocationId,
          );
          if (
            location?.slotId &&
            snapshot.variants[location.slotId] &&
            snapshot.state.activeVariants[location.slotId]
          ) {
            this.view = "interior";
            this.activeLocationId = location.id;
            this.activeSlotId = location.slotId;
          }
        } else if (
          saved.activeLocationId &&
          snapshot.world?.locations.some(
            (candidate) => candidate.id === saved.activeLocationId,
          )
        ) {
          this.activeLocationId = saved.activeLocationId;
        }
      }
    }

    const state = snapshot.state;
    const slots = Object.keys(state.activeVariants);
    if (!this.activeSlotId || !state.activeVariants[this.activeSlotId]) {
      this.activeSlotId = slots[0] ?? null;
    }
    this.activeVariantId = this.activeSlotId
      ? state.activeVariants[this.activeSlotId] ?? null
      : null;

    if (this.view === "interior") {
      const location = snapshot.world?.locations.find(
        (candidate) => candidate.id === this.activeLocationId,
      );
      if (
        !location ||
        !location.slotId ||
        !this.activeSlotId ||
        location.slotId !== this.activeSlotId ||
        !state.activeVariants[this.activeSlotId]
      ) {
        this.view = "macro";
        this.selection = null;
        this.reparentMode = false;
      } else {
        const variant = snapshot.variants[this.activeSlotId];
        if (!variant) {
          this.view = "macro";
          this.selection = null;
          this.reparentMode = false;
        } else {
          this.syncInteriorVariant(snapshot, variant);
        }
      }
    }

    if (restoredView) {
      const rect = this.shell.stage.getBoundingClientRect();
      this.macroCamera.zoom = clamp(
        this.macroCamera.zoom,
        MACRO_MIN_ZOOM,
        MACRO_MAX_ZOOM,
      );
      if (rect.width > 1 && rect.height > 1) {
        this.clampMacroCamera(rect.width, rect.height);
      }
      if (this.view === "interior" && this.interiorLayout) {
        if (this.interiorLayout.floors.some((floor) => floor.z === restoredView.activeZ)) {
          this.activeZ = restoredView.activeZ;
        }
        this.interiorCamera = { ...restoredView.interiorCamera };
        this.interiorCamera.zoom = clamp(
          this.interiorCamera.zoom,
          ISO_MIN_ZOOM,
          ISO_MAX_ZOOM,
        );
        if (rect.width > 1 && rect.height > 1) {
          this.clampInteriorCamera();
        }
      }
    }

    this.focusAfterSnapshot(snapshot);
    this.finishPendingMoveTrail(snapshot);
    this.advanceFollow(previous, snapshot);
    if (restoredView) {
      this.follow = { ...this.follow, paused: restoredView.followPaused };
    }

    if (this.selection) {
      if (this.selection.kind === "entity") {
        if (!state.entities[this.selection.id]) this.selection = null;
      } else if (this.activeSlotId) {
        const variant = snapshot.variants[this.activeSlotId];
        if (
          !variant ||
          (this.selection.kind === "room" &&
            !variant.rooms.some((room) => room.id === this.selection?.id)) ||
          (this.selection.kind === "anchor" &&
            !variant.anchors.some((anchor) => anchor.id === this.selection?.id)) ||
          (this.selection.kind === "door" &&
            !variant.doors.some((door) => door.id === this.selection?.id)) ||
          (this.selection.kind === "stair" &&
            !variant.stairs.some((stair) => stair.id === this.selection?.id))
        ) {
          this.selection = null;
        }
      } else {
        this.selection = null;
      }
    }

    this.updateChrome();
    this.requestRender();

    if (notice) {
      this.notify(notice.message, notice.level, notice.level !== "info");
    } else if (snapshot.journal.stale > 0) {
      this.shell.setStatus(
        `${snapshot.journal.stale} edited update${snapshot.journal.stale === 1 ? "" : "s"} not re-routed — open Sync status to accept or re-route`,
        "warn",
      );
    } else if (chatChanged) {
      this.shell.setStatus(
        snapshot.viewMode === "demo" ? "Offline starter scene" : "Map ready",
        "ok",
      );
    } else if (snapshot.lastSync) {
      this.shell.setStatus(this.syncSummary(snapshot.lastSync), snapshot.lastSync.outcome === "error" ? "warn" : "info");
    }
    this.notifyHostStatus();
  }

  private syncInteriorVariant(snapshot: Snapshot, variant: VariantDef): void {
    const signature = JSON.stringify(variant);
    const variantChanged =
      this.interiorVariantId !== variant.id || this.interiorSlotId !== variant.slotId;
    const contentChanged = signature !== this.interiorVariantSignature;
    if (!variantChanged && !contentChanged && this.interiorLayout) return;
    const layout = layoutVariant(variant);
    const width = this.shell.stage.getBoundingClientRect().width;
    const height = this.shell.stage.getBoundingClientRect().height;
    if (variantChanged) {
      this.fitInteriorCamera(layout, width, height);
      this.activeZ = this.chooseInitialFloor(layout, snapshot.state, variant.slotId);
      this.selection = null;
      this.reparentMode = false;
    } else {
      if (!layout.floors.some((floor) => floor.z === this.activeZ)) {
        this.activeZ = this.chooseInitialFloor(layout, snapshot.state, variant.slotId);
      }
    }
    this.interiorLayout = layout;
    this.interiorVariantSignature = signature;
    this.interiorVariantId = variant.id;
    this.interiorSlotId = variant.slotId;
  }

  private chooseInitialFloor(
    layout: IsoLayout,
    state: ChatRuntimeState,
    slotId: string,
  ): number {
    const roomFloors = new Map(layout.rooms.map((room) => [room.room.id, room.floor]));
    const characters = Object.values(state.entities).filter(
      (entity) =>
        entity.slotId === slotId &&
        !entity.archived &&
        entity.tier === "main_ensemble" &&
        (entity.kind === "character" || entity.kind === "persona") &&
        entity.roomId,
    );
    const pool =
      characters.length > 0
        ? characters
        : Object.values(state.entities).filter(
            (entity) =>
              entity.slotId === slotId && !entity.archived && entity.tier === "main_ensemble",
          );
    let best: number | null = null;
    for (const entity of pool) {
      const floor = entity.roomId ? roomFloors.get(entity.roomId) : undefined;
      if (floor === undefined) continue;
      best = best === null ? floor : Math.max(best, floor);
    }
    return best ?? layout.floors[0]?.z ?? 0;
  }

  private focusAfterSnapshot(snapshot: Snapshot): void {
    if (!this.focusEntityId) return;
    const entity = snapshot.state.entities[this.focusEntityId];
    this.focusEntityId = null;
    if (!entity || !entity.slotId) return;
    if (this.activeSlotId !== entity.slotId) return;
    if (this.view !== "interior") return;
    const variant = snapshot.variants[entity.slotId];
    const room = variant?.rooms.find((candidate) => candidate.id === entity.roomId);
    if (room) this.activeZ = room.floor ?? 0;
  }

  // -------------------------------------------------------------------------
  // Chrome
  // -------------------------------------------------------------------------

  private updateChrome(): void {
    const snapshot = this.snapshot;
    if (!snapshot) {
      this.shell.setBreadcrumb([{ label: this.shell.hudTitle.textContent ?? "Spatial Map" }]);
      this.shell.setHud("Spatial Map", "Waiting for the backend…");
      this.shell.setSelected("");
      this.shell.setVariantOptions([], null);
      this.shell.variantSelect.disabled = true;
      this.setButtonEnabled("addRoom", false);
      this.setButtonEnabled("addAnchor", false);
      this.setButtonEnabled("linkDoor", false);
      this.setButtonEnabled("move", false);
      this.setButtonEnabled("renameDelete", false);
      this.setButtonEnabled("promote", false);
      this.setButtonEnabled("undoSwap", false);
      this.setButtonEnabled("generateWorld", false);
      this.setButtonEnabled("deleteWorld", false);
      this.setButtonEnabled("generateLocation", false);
      this.setButtonEnabled("generateVariant", false);
      this.setButtonEnabled("rework", false);
      this.setButtonEnabled("duplicateVariant", false);
      this.setButtonEnabled("copyVariant", false);
      this.setButtonEnabled("layout", false);
      this.setButtonEnabled("removeLink", false);
      this.shell.attachBar.hidden = true;
      this.shell.unmappedLayer.replaceChildren();
      this.shell.flagBar.hidden = true;
      this.refreshLiveUi();
      return;
    }
    if (!snapshot.world || !snapshot.bound) {
      this.shell.setBreadcrumb([{ label: "No world attached" }]);
      this.shell.setHud(
        "Unbound chat",
        "Attach or generate a world to begin spatial tracking.",
      );
      this.shell.setSelected("");
      this.shell.setVariantOptions([], null);
      this.shell.variantSelect.disabled = true;
      this.shell.setDemo(snapshot.viewMode === "demo", undefined);
      this.shell.buttons.syncNow.textContent = "Sync now";
      for (const name of [
        "addRoom",
        "addAnchor",
        "linkDoor",
        "move",
        "renameDelete",
        "promote",
        "undoSwap",
        "generateLocation",
        "deleteWorld",
        "generateVariant",
        "rework",
        "duplicateVariant",
        "copyVariant",
        "layout",
        "removeLink",
      ] as const) {
        this.setButtonEnabled(name, false);
      }
      this.setButtonEnabled("generateWorld", true);
      this.updateFloorBar(undefined, false);
      this.shell.root.dataset.view = this.view;
      this.shell.footer.dataset.context = "none";
      this.updateOverlayPanels(snapshot);
      this.refreshLiveUi();
      return;
    }
    const world = snapshot.world;
    const variant = this.activeSlotId ? snapshot.variants[this.activeSlotId] : undefined;
    const interior = this.view === "interior" && Boolean(variant);
    const location = world.locations.find((candidate) => candidate.id === this.activeLocationId);
    const selectedEntity =
      this.selection?.kind === "entity"
        ? snapshot.state.entities[this.selection.id]
        : undefined;
    const selectedRoom =
      this.selection?.kind === "room"
        ? variant?.rooms.find((room) => room.id === this.selection?.id)
        : undefined;
    const selectedAnchor =
      this.selection?.kind === "anchor"
        ? variant?.anchors.find((anchor) => anchor.id === this.selection?.id)
        : undefined;
    const selectedDoor =
      this.selection?.kind === "door"
        ? variant?.doors.find((door) => door.id === this.selection?.id)
        : undefined;
    const selectedStair =
      this.selection?.kind === "stair"
        ? variant?.stairs.find((stair) => stair.id === this.selection?.id)
        : undefined;

    if (interior && location && variant) {
      this.shell.setBreadcrumb([
        { label: world.name, onClick: () => this.backToMacro() },
        { label: location.name, onClick: () => this.backToMacro() },
        { label: variant.name },
      ]);
      const layout = this.interiorLayout;
      const warnings = layout?.warnings.map((warning) => warning.message) ?? [];
      const activeRoomId = Object.values(snapshot.state.entities).find(
        (entity) =>
          entity.tier === "main_ensemble" &&
          !entity.archived &&
          entity.slotId === variant.slotId &&
          entity.roomId,
      )?.roomId;
      const activeRoomName = variant.rooms.find((room) => room.id === activeRoomId)?.name;
      const occupants = Object.values(snapshot.state.entities)
        .filter(
          (entity) =>
            entity.tier === "main_ensemble" &&
            !entity.archived &&
            entity.slotId === variant.slotId &&
            entity.roomId === activeRoomId,
        )
        .map((entity) => entity.name)
        .join(", ");
      const meta = activeRoomName
        ? `${activeRoomName}${occupants ? ` · ${occupants}` : ""}`
        : `${variant.rooms.length} rooms`;
      // Dev counts stay available on hover/title rather than in the basic strip.
      this.shell.hudMeta.title = `${variant.rooms.length} rooms · ${variant.anchors.length} anchors · ${variant.floors.length} floors · ${snapshot.journal.entries} journal · rev ${snapshot.revision}`;
      this.shell.setHud(`${location.name} / ${variant.name}`, meta, warnings.slice(0, 2));
    } else {
      this.shell.setBreadcrumb([{ label: world.name }]);
      const warnings = snapshot.capWarnings.map((warning) => warning.message);
      this.shell.setHud(
        "",
        `${world.locations.length} locations · ${world.districts.length} districts · ${
          townLayoutArchetype(world) === "planned_grid" ? "planned grid" : "organic hamlet"
        }${warnings.length > 0 ? ` · ${warnings.length} warning${warnings.length === 1 ? "" : "s"}` : ""}`,
        warnings.slice(0, 2),
      );
    }

    const relationPhrase = (relation: Relation | undefined): string => {
      switch (relation) {
        case "on":
          return "is on";
        case "under":
          return "is under";
        case "behind":
          return "is behind";
        case "beside":
          return "is beside";
        case "leaning_on":
          return "is leaning against";
        case "seated_at":
          return "is seated at";
        case "attached_to":
          return "is attached to";
        case "held_by":
          return "is held by";
        case "in":
        default:
          return "is in";
      }
    };
    const selectedParent = selectedEntity?.parentId
      ? variant?.anchors.find((anchor) => anchor.id === selectedEntity.parentId)?.label ??
        snapshot.state.entities[selectedEntity.parentId]?.name
      : undefined;
    const selectedRoomName = variant?.rooms.find(
      (room) => room.id === selectedEntity?.roomId,
    )?.name;
    const selectedText = selectedEntity
      ? selectedParent
        ? `${selectedEntity.name} ${relationPhrase(selectedEntity.relation)} ${selectedParent}.`
        : selectedRoomName
          ? `${selectedEntity.name} is in ${selectedRoomName}.`
          : selectedEntity.name
      : selectedRoom
        ? `${selectedRoom.name} · ${selectedRoom.role}`
        : selectedAnchor
          ? `${selectedAnchor.label} · ${selectedAnchor.semanticTag}`
          : selectedDoor
            ? `Door · ${variant?.rooms.find((room) => room.id === selectedDoor.aRoomId)?.name ?? selectedDoor.aRoomId} ↔ ${
                variant?.rooms.find((room) => room.id === selectedDoor.bRoomId)?.name ?? selectedDoor.bRoomId
              }${selectedDoor.locked ? " · locked" : ""}`
            : selectedStair
              ? `${selectedStair.kind} · ${variant?.rooms.find((room) => room.id === selectedStair.fromRoomId)?.name ?? selectedStair.fromRoomId} ⇄ ${
                  variant?.rooms.find((room) => room.id === selectedStair.toRoomId)?.name ?? selectedStair.toRoomId
                }${selectedStair.locked ? " · locked" : ""}`
          : "none";
    this.shell.setSelected(selectedText);

    this.shell.setDemo(
      snapshot.viewMode === "demo",
      snapshot.viewMode === "demo"
        ? snapshot.hostChatId
          ? "Back to chat"
          : "Demo"
        : "Demo scene",
    );
    this.shell.buttons.syncNow.textContent =
      snapshot.journal.stale > 0 ? "Re-sync" : "Sync now";

    const choice = this.activeSlotId
      ? snapshot.variantChoices[this.activeSlotId] ??
        (variant ? [{ id: variant.id, name: variant.name }] : [])
      : [];
    const activeVariant = this.activeSlotId
      ? snapshot.state.activeVariants[this.activeSlotId] ?? null
      : null;
    this.shell.setVariantOptions(choice, activeVariant);
    this.shell.variantSelect.disabled = !this.activeSlotId || choice.length < 2;

    this.setButtonEnabled("addRoom", interior);
    this.setButtonEnabled("addAnchor", interior);
    this.setButtonEnabled("linkDoor", interior);
    this.setButtonEnabled("move", interior);
    this.setButtonEnabled(
      "renameDelete",
      Boolean(
        this.selection &&
          (this.selection.kind === "entity" ||
            this.selection.kind === "room" ||
            this.selection.kind === "anchor"),
      ),
    );
    this.setButtonEnabled("promote", Boolean(this.selection?.kind === "entity"));
    this.setButtonEnabled("undoSwap", snapshot.journal.canUndoSwap);
    this.setButtonEnabled("generateWorld", true);
    const canDeleteWorld =
      snapshot.viewMode !== "demo" && world.id !== STARTER_WORLD_ID;
    this.setButtonEnabled("deleteWorld", canDeleteWorld);
    this.shell.buttons.deleteWorld.title =
      world.id === STARTER_WORLD_ID
        ? "The Harbor Row starter world cannot be deleted."
        : "Delete the current world, its interiors and caches.";
    this.setButtonEnabled("generateLocation", true);
    this.setButtonEnabled("generateVariant", interior);
    this.setButtonEnabled("rework", interior);
    this.shell.buttons.rework.title = interior
      ? "Preview a rework report for this interior: keep rooms, improve connections, sizes, furniture and layout."
      : "Open an interior first, then plan its rework.";
    this.shell.buttons.generateVariant.title = interior
      ? "Generate an alternative layout for this place."
      : "Open a place first, then generate another layout.";
    this.shell.buttons.generateLocation.title =
      "Generate one new place for this map, with its first interior.";
    this.shell.buttons.generateWorld.title =
      "Generate a new town and attach it to this chat. The current world stays in the library.";
    this.setButtonEnabled("duplicateVariant", interior);
    this.setButtonEnabled("copyVariant", interior);
    this.setButtonEnabled("layout", interior);
    this.shell.buttons.layout.title = interior
      ? "Drag rooms to rearrange the floorplan."
      : "Open a place first to move its rooms.";
    this.setButtonEnabled("removeLink", Boolean(selectedDoor || selectedStair));
    this.shell.buttons.layout.dataset.active = this.layoutMode ? "true" : "false";
    this.shell.buttons.layout.textContent = this.layoutMode ? "Done Moving" : "Move Rooms";
    this.setButtonEnabled("display", true);
    this.shell.buttons.move.dataset.active = this.reparentMode ? "true" : "false";
    this.shell.buttons.promote.textContent =
      selectedEntity?.tier === "main_ensemble"
        ? "Demote"
        : selectedEntity?.tier === "supporting_npc"
          ? "Promote"
          : "Promote / Demote";

    this.shell.root.dataset.view = this.view;
    this.syncSurfaceChrome();
    this.shell.footer.dataset.context = interior ? "interior" : "macro";
    this.updateFloorBar(variant, interior);
    this.updateOverlayPanels(snapshot);
    this.refreshLiveUi();
  }

  // -------------------------------------------------------------------------
  // Live map: Play/Build, follow camera, ghosts, inspect, history, archive
  // -------------------------------------------------------------------------

  private advanceFollow(previous: Snapshot | null, snapshot: Snapshot): void {
    const chatChanged =
      !previous ||
      previous.chatId !== snapshot.chatId ||
      previous.viewMode !== snapshot.viewMode;
    const worldChanged = Boolean(previous && previous.worldId !== snapshot.worldId);
    if (worldChanged && !chatChanged) {
      this.visited = new Set();
      this.lastSeenTurn = {};
      this.pinStates = {};
      this.inspectedRoomId = null;
      this.historyUndo = [];
      this.historyRedo = [];
      this.archiveProbed = false;
      this.archiveSupported = false;
      this.archiveEntries = [];
      this.archiveOpen = false;
      this.stopCameraTween();
      this.liveUi.closePalette();
    }
    const sceneCut = chatChanged || worldChanged || this.follow.chatKey === null;
    if (sceneCut) {
      const configured = readFollowCameraDefault(snapshot) ?? this.loadFollowPreference();
      this.follow = { ...this.follow, mode: configured ?? "featured_npc" };
    }
    const result = reduceFollow(
      this.follow,
      { type: "snapshot", prev: previous, next: snapshot, now: Date.now() },
      this.followPrefs,
    );
    this.follow = result.state;
    this.applyFollowEffects(result.effects);

    // "Last seen" ages advance once per routed turn; whoever is visible (or
    // the character the camera is moving to) is marked as seen this turn.
    const visible = this.computeVisibleEntityIds();
    if (
      this.follow.mode !== "free" &&
      this.follow.target &&
      !this.follow.paused
    ) {
      visible.add(this.follow.target.entityId);
    }
    for (const entityId of visible) this.lastSeenTurn[entityId] = this.follow.turn;
    if (sceneCut && this.mapMode === "build") this.probeArchive();
  }

  private applyFollowEffects(effects: FollowEffect[]): void {
    for (const effect of effects) {
      if (effect.type !== "camera") continue;
      // Build mode never moves the camera under the user's cursor, and a
      // hidden map has no camera to move; the next visible move catches up.
      if (this.mapMode !== "play" || !this.visible) continue;
      this.followCameraTo(effect.target, effect.cause);
    }
  }

  private followCameraTo(
    target: FollowTarget,
    cause: "focus" | "location" | "floor" | "room",
  ): void {
    const snapshot = this.snapshot;
    if (!snapshot?.world) return;
    const hasInterior = Boolean(target.slotId && snapshot.variants[target.slotId]);
    if (this.view !== "interior") {
      if (cause === "focus" || cause === "location" || cause === "room" || cause === "floor") {
        this.panMacroTo(target.locationId);
      }
      return;
    }
    const sameLocation = this.activeLocationId === target.locationId;
    if (!sameLocation) {
      if (hasInterior && target.slotId) {
        this.enterLocation(target.locationId, {
          pauseFollow: false,
          transition: true,
          floor: target.floor,
        });
        this.focusInteriorRoom(target.roomId, { inspect: false });
      } else {
        this.backToMacro({ pauseFollow: false, transition: true });
        this.panMacroTo(target.locationId);
      }
      return;
    }
    if (target.roomId) {
      this.focusInteriorRoom(target.roomId, { inspect: false, floor: target.floor });
    } else if (target.floor !== this.activeZ) {
      const floor = target.floor;
      this.runTransition("floor", () => this.setActiveFloor(floor, false));
    }
  }

  private pauseFollowFromManual(): void {
    this.stopCameraTween();
    if (this.follow.mode === "free") return;
    const result = reduceFollow(this.follow, { type: "manual" }, this.followPrefs);
    if (result.state === this.follow) return;
    this.follow = result.state;
    this.refreshLiveUi();
    this.notifyHostStatus();
  }

  private relockFollow(): void {
    const snapshot = this.snapshot;
    if (!snapshot || this.follow.mode === "free") return;
    this.stopCameraTween();
    const result = reduceFollow(
      this.follow,
      { type: "relock", snapshot, now: Date.now() },
      this.followPrefs,
    );
    this.follow = result.state;
    this.applyFollowEffects(result.effects);
    this.refreshLiveUi();
    this.notifyHostStatus();
  }

  private changeFollowMode(mode: FollowMode): void {
    const snapshot = this.snapshot;
    if (!snapshot) return;
    if (mode === "pov" && !resolvePovEntity(snapshot, this.followPrefs)) {
      this.notify(
        "No persona is tracked for this chat (or persona tracking is off).",
        "warn",
        true,
      );
      return;
    }
    if (mode === this.follow.mode && !this.follow.paused) return;
    this.stopCameraTween();
    const result = reduceFollow(
      this.follow,
      { type: "set_mode", mode, snapshot, now: Date.now() },
      this.followPrefs,
    );
    this.follow = result.state;
    this.persistFollowPreference(mode);
    this.applyFollowEffects(result.effects);
    this.refreshLiveUi();
    this.notifyHostStatus();
  }

  private flipSplitParty(): void {
    const snapshot = this.snapshot;
    if (!snapshot) return;
    const info = splitParty(snapshot, this.follow.mode, this.followPrefs);
    if (!info) return;
    this.changeFollowMode(info.switchTo);
  }

  private loadFollowPreference(): FollowMode | null {
    try {
      const raw = window.localStorage.getItem("spindle_map.follow.v1");
      if (!raw) return null;
      const direct = normalizeFollowMode(raw);
      if (direct) return direct;
      const parsed = JSON.parse(raw) as unknown;
      if (typeof parsed === "string") return normalizeFollowMode(parsed);
      if (parsed && typeof parsed === "object") {
        return normalizeFollowMode((parsed as Record<string, unknown>).mode);
      }
    } catch {
      // Storage may be unavailable in embedded contexts.
    }
    return null;
  }

  private persistFollowPreference(mode: FollowMode): void {
    try {
      window.localStorage.setItem("spindle_map.follow.v1", mode);
    } catch {
      // Preference is best-effort only.
    }
  }

  private setMapMode(mode: MapMode): void {
    if (this.mapMode === mode) return;
    this.setMoreMenuOpen(false);
    this.mapMode = mode;
    this.shell.root.dataset.mode = mode;
    this.liveUi.setMode(mode);
    if (mode === "play") {
      this.reparentMode = false;
      this.layoutMode = false;
      this.shell.buttons.move.dataset.active = "false";
      this.shell.buttons.layout.dataset.active = "false";
      if (this.drag || this.pan || this.roomDrag || this.pinch) {
        this.cancelPointerGesture();
      } else if (this.layoutPreviewVariant) {
        this.restoreLayoutPreview();
      }
      this.popovers.close();
      this.sheets.close(false);
      this.stopWheelMomentum();
    } else {
      this.closeInspect();
      this.probeArchive();
    }
    this.updateChrome();
    this.requestRender();
    this.notifyHostStatus();
    this.notify(
      mode === "build" ? "Build mode" : "Play mode",
      "info",
    );
  }

  private primaryTransit(): (InTransitInfo & { entityId?: string }) | null {
    const list = readAllInTransit(this.snapshot);
    return list[0] ?? null;
  }

  private computeVisibleEntityIds(): Set<string> {
    const visible = new Set<string>();
    const snapshot = this.snapshot;
    if (!snapshot?.world) return visible;
    const rect = this.shell.stage.getBoundingClientRect();
    if (this.view === "macro") {
      for (const entity of eligibleEntities(snapshot)) {
        const location = snapshot.world.locations.find(
          (candidate) => candidate.id === entity.locationId,
        );
        if (!location) continue;
        const point = macroScreenPoint(
          { x: location.x, y: location.y },
          this.macroCamera,
          rect.width,
          rect.height,
          snapshot.world,
        );
        if (
          point.x >= -18 &&
          point.x <= rect.width + 18 &&
          point.y >= -18 &&
          point.y <= rect.height + 18
        ) {
          visible.add(entity.id);
        }
      }
      return visible;
    }
    const variant = this.activeSlotId ? snapshot.variants[this.activeSlotId] : undefined;
    for (const entity of eligibleEntities(snapshot)) {
      if (entity.locationId !== this.activeLocationId) continue;
      if (variant) {
        if (entity.slotId && entity.slotId !== variant.slotId) continue;
        const room = roomForEntity(variant, snapshot, entity);
        if (room && (room.floor ?? 0) !== this.activeZ) continue;
      }
      visible.add(entity.id);
    }
    return visible;
  }

  private macroBreadcrumbs(): Array<{ fromLocationId: string; toLocationId: string }> {
    return this.follow.trail
      .slice(-3)
      .filter((entry) => entry.fromLocationId !== entry.toLocationId)
      .map((entry) => ({
        fromLocationId: entry.fromLocationId,
        toLocationId: entry.toLocationId,
      }));
  }

  private interiorBreadcrumbs(): Array<{
    from: { x: number; y: number; floor: number };
    to: { x: number; y: number; floor: number };
  }> {
    const snapshot = this.snapshot;
    const slotId = this.activeSlotId;
    const layout = this.interiorLayout;
    if (!snapshot || !slotId || !layout) return [];
    const breadcrumbs: Array<{
      from: { x: number; y: number; floor: number };
      to: { x: number; y: number; floor: number };
    }> = [];
    for (const entry of this.follow.trail.slice(-3)) {
      const fromParts = entry.fromKey.split("|");
      const toParts = entry.toKey.split("|");
      if (fromParts.length < 5 || toParts.length < 5) continue;
      if (fromParts[0] !== toParts[0]) continue;
      if (fromParts[1] !== slotId || toParts[1] !== slotId) continue;
      const fromPlacement = layout.rooms.find(
        (candidate) => candidate.room.id === fromParts[2],
      );
      const toPlacement = layout.rooms.find((candidate) => candidate.room.id === toParts[2]);
      if (!fromPlacement || !toPlacement) continue;
      breadcrumbs.push({
        from: {
          x: fromPlacement.x + fromPlacement.w / 2,
          y: fromPlacement.y + fromPlacement.h / 2,
          floor: fromPlacement.floor,
        },
        to: {
          x: toPlacement.x + toPlacement.w / 2,
          y: toPlacement.y + toPlacement.h / 2,
          floor: toPlacement.floor,
        },
      });
    }
    return breadcrumbs;
  }

  private loadVisited(chatId: string): Set<string> {
    try {
      const raw = window.localStorage.getItem(`spindle_map.visited.v1:${chatId}`);
      if (!raw) return new Set();
      const parsed = JSON.parse(raw) as unknown;
      if (!Array.isArray(parsed)) return new Set();
      return new Set(parsed.filter((value): value is string => typeof value === "string"));
    } catch {
      return new Set();
    }
  }

  // -------------------------------------------------------------------------
  // Saved viewport / location (per chat)
  // -------------------------------------------------------------------------

  private savedViewKey(chatId: string): string {
    return `${VIEW_STORAGE_PREFIX}${chatId}`;
  }

  private loadSavedView(chatId: string): SavedMapView | null {
    try {
      return parseSavedMapView(window.localStorage.getItem(this.savedViewKey(chatId)));
    } catch {
      return null;
    }
  }

  private currentSavedView(): SavedMapView {
    return {
      version: 1,
      view: this.view,
      activeLocationId: this.activeLocationId,
      activeZ: this.activeZ,
      macroCamera: { ...this.macroCamera },
      interiorCamera: { ...this.interiorCamera },
      interiorMode: this.interiorMode,
      floorMode: this.floorMode,
      viewAngle: this.viewAngle,
      followPaused: this.follow.paused,
    };
  }

  private persistCurrentView(): void {
    const snapshot = this.snapshot;
    if (!snapshot?.chatId || snapshot.viewMode !== "chat" || !snapshot.world) return;
    const payload = JSON.stringify(this.currentSavedView());
    if (payload === this.lastPersistedView) return;
    try {
      window.localStorage.setItem(this.savedViewKey(snapshot.chatId), payload);
      this.lastPersistedView = payload;
    } catch {
      // Viewport memory is best-effort; storage can be unavailable.
    }
  }

  private scheduleViewPersist(): void {
    const snapshot = this.snapshot;
    if (!snapshot?.chatId || snapshot.viewMode !== "chat" || !snapshot.world) return;
    if (this.viewPersistTimer !== null) window.clearTimeout(this.viewPersistTimer);
    this.viewPersistTimer = window.setTimeout(() => {
      this.viewPersistTimer = null;
      this.persistCurrentView();
    }, VIEW_PERSIST_DELAY_MS);
  }

  private flushViewPersist(): void {
    if (this.viewPersistTimer !== null) {
      window.clearTimeout(this.viewPersistTimer);
      this.viewPersistTimer = null;
    }
    this.persistCurrentView();
  }

  private persistVisited(): void {
    const chatId = this.snapshot?.chatId;
    if (!chatId) return;
    try {
      window.localStorage.setItem(
        `spindle_map.visited.v1:${chatId}`,
        JSON.stringify([...this.visited]),
      );
    } catch {
      // Visited tracking is a convenience; never block the map.
    }
  }

  private markVisited(locationId: string): void {
    if (this.visited.has(locationId)) return;
    this.visited.add(locationId);
    this.persistVisited();
    this.refreshLiveUi();
  }

  private refreshLiveUi(): void {
    const snapshot = this.snapshot;
    const canPov = Boolean(snapshot && resolvePovEntity(snapshot, this.followPrefs));
    const split = snapshot ? splitParty(snapshot, this.follow.mode, this.followPrefs) : null;
    const transit = this.primaryTransit();
    this.liveUi.renderFollow({
      mode: this.follow.mode,
      canPov,
      pillLabel: followPillLabel(this.follow),
      split,
      transit: transit
        ? {
            ...transit,
            fromName: locationNameFor(snapshot, transit.fromLocationId) ?? undefined,
            toName:
              locationNameFor(snapshot, transit.toLocationId ?? undefined) ?? undefined,
          }
        : null,
    });

    this.pinStates = snapshot ? locationPinStates(snapshot, this.visited) : {};

    let stack: FloorStack | null = null;
    if (
      snapshot &&
      this.view === "interior" &&
      this.activeSlotId &&
      this.activeLocationId
    ) {
      const variant = snapshot.variants[this.activeSlotId];
      if (variant) stack = buildFloorStack(snapshot, variant, this.activeZ);
    }
    this.liveUi.setFloorStack(stack);

    const inspectOpen = Boolean(
      this.inspectedRoomId && snapshot && this.view === "interior",
    );
    if (snapshot?.world && !inspectOpen) {
      const visible = this.computeVisibleEntityIds();
      if (
        this.follow.mode !== "free" &&
        this.follow.target &&
        !this.follow.paused
      ) {
        visible.add(this.follow.target.entityId);
      }
      this.liveUi.setGhosts(
        ghostTokens(snapshot, visible, this.lastSeenTurn, this.follow.turn),
      );
    } else {
      this.liveUi.setGhosts([]);
    }

    if (
      this.inspectedRoomId &&
      snapshot &&
      this.view === "interior" &&
      this.activeSlotId &&
      this.activeLocationId
    ) {
      const variant = snapshot.variants[this.activeSlotId];
      const location = snapshot.world?.locations.find(
        (candidate) => candidate.id === this.activeLocationId,
      );
      const card = buildInspectCard(snapshot, variant, location, this.inspectedRoomId);
      if (card) {
        this.liveUi.setInspect(card, this.inspectWhyLine());
      } else {
        this.inspectedRoomId = null;
        this.liveUi.setInspect(null);
      }
    } else {
      this.liveUi.setInspect(null);
    }

    this.refreshHistoryUi();
    this.liveUi.setArchiveAvailable(this.archiveSupported);
    this.liveUi.setArchivePanel(this.archiveState());
    this.liveUi.setPaletteItems(buildQuickJumpItems(snapshot));
    this.liveUi.relayout();
  }

  private inspectWhyLine(): string | null {
    const snapshot = this.snapshot;
    if (!snapshot) return null;
    const parts: string[] = [];
    const trail = this.follow.trail[this.follow.trail.length - 1];
    if (trail) {
      parts.push(
        `Last move: ${trail.entityName} → ${trail.toLocationName}${
          trail.toRoomName ? ` · ${trail.toRoomName}` : ""
        }`,
      );
    }
    const trace =
      readLastMoveTrace(snapshot) ??
      eligibleEntities(snapshot)
        .map((entity) => readEntityTrace(entity))
        .find((candidate): candidate is NonNullable<typeof candidate> => Boolean(candidate)) ??
      null;
    const text = formatMoveTrace(trace);
    if (text) parts.push(`Why? ${text}`);
    return parts.length > 0 ? parts.join(" · ") : null;
  }

  // ---- inspection + navigation ------------------------------------------

  private openRoomInspect(roomId: string): void {
    const variant = this.activeVariant()?.variant;
    if (!variant?.rooms.some((room) => room.id === roomId)) return;
    this.popovers.close();
    this.liveUi.setTip(null);
    this.inspectedRoomId = roomId;
    this.refreshLiveUi();
  }

  private closeInspect(): void {
    if (this.inspectedRoomId === null) return;
    this.inspectedRoomId = null;
    this.refreshLiveUi();
  }

  private handleInspectExit(exit: InspectExit): void {
    if (exit.outside || exit.kind === "outside") {
      this.pauseFollowFromManual();
      this.backToMacro({ pauseFollow: false, transition: true });
      this.closeInspect();
      return;
    }
    if (!exit.targetRoomId) return;
    this.pauseFollowFromManual();
    this.focusInteriorRoom(exit.targetRoomId, {
      inspect: true,
      ...(exit.targetFloor !== undefined ? { floor: exit.targetFloor } : {}),
    });
  }

  private handleInspectAnchor(anchor: InspectAnchor): void {
    const locationId = this.activeLocationId;
    if (!locationId) return;
    const request: HostGoHereRequest = {
      locationId,
      name: anchor.label,
      line: anchor.actionLine,
      interiorQueued: false,
      action: "interact",
      targetLabel: anchor.label,
    };
    this.emitGoHereRequest(request);
    this.notify(`Drafted "${anchor.label}" in the composer.`, "info");
  }

  private handleQuickJump(item: QuickJumpItem): void {
    switch (item.kind) {
      case "go_here":
        if (item.locationId) this.goHere(item.locationId);
        return;
      case "character":
        if (item.entityId) this.quickJumpToEntity(item.entityId);
        return;
      case "location": {
        if (!item.locationId) return;
        this.pauseFollowFromManual();
        this.stopCameraTween();
        if (this.view === "interior") {
          this.backToMacro({ pauseFollow: false, transition: true });
        }
        this.panMacroTo(item.locationId);
        return;
      }
      case "room": {
        if (!item.locationId || !item.roomId) return;
        this.pauseFollowFromManual();
        this.quickJumpToRoom(item.locationId, item.roomId, item.floor ?? 0);
        return;
      }
    }
  }

  private quickJumpToEntity(entityId: string): void {
    const snapshot = this.snapshot;
    const entity = snapshot?.state.entities[entityId];
    if (!snapshot || !entity) return;
    const target = resolveTarget(snapshot, entity);
    if (!target) {
      this.notify("That character is not on the map yet.", "warn", true);
      return;
    }
    this.pauseFollowFromManual();
    this.stopCameraTween();
    const hasInterior = Boolean(target.slotId && snapshot.variants[target.slotId]);
    if (hasInterior) {
      if (this.view !== "interior" || this.activeLocationId !== target.locationId) {
        this.enterLocation(target.locationId, {
          pauseFollow: false,
          transition: true,
          floor: target.floor,
        });
      }
      this.focusInteriorRoom(target.roomId, { inspect: false, floor: target.floor });
    } else {
      if (this.view === "interior") {
        this.backToMacro({ pauseFollow: false, transition: true });
      }
      this.panMacroTo(target.locationId);
    }
  }

  private quickJumpToRoom(locationId: string, roomId: string, floor: number): void {
    const snapshot = this.snapshot;
    const location = snapshot?.world?.locations.find((candidate) => candidate.id === locationId);
    if (!snapshot || !location) return;
    const hasInterior = Boolean(location.slotId && snapshot.variants[location.slotId]);
    if (this.view !== "interior" || this.activeLocationId !== locationId) {
      if (hasInterior) {
        this.enterLocation(locationId, { pauseFollow: false, transition: true, floor });
        this.closeInspect();
      } else {
        if (this.view === "interior") {
          this.backToMacro({ pauseFollow: false, transition: true });
        }
        this.panMacroTo(locationId);
        return;
      }
    }
    this.focusInteriorRoom(roomId, {
      inspect: this.mapMode === "play",
      floor,
    });
  }

  private focusInteriorRoom(
    roomId: string | undefined,
    options: { inspect?: boolean; floor?: number; tween?: boolean } = {},
  ): void {
    if (!roomId || this.view !== "interior" || !this.interiorLayout) return;
    const placement = this.interiorLayout.rooms.find(
      (candidate) => candidate.room.id === roomId,
    );
    if (!placement) return;
    const targetFloor = options.floor ?? placement.room.floor ?? 0;
    const apply = () => {
      if (targetFloor !== this.activeZ) this.setActiveFloor(targetFloor, false);
      if (options.inspect && this.mapMode === "play") this.inspectedRoomId = roomId;
      const zoom = clamp(
        Math.max(this.interiorCamera.zoom, 1.05),
        ISO_MIN_ZOOM,
        ISO_MAX_ZOOM,
      );
      this.startCameraTween(
        "interior",
        {
          x: placement.x + placement.w / 2,
          y: placement.y + placement.h / 2,
          zoom,
        },
        300,
      );
      this.updateChrome();
    };
    if (targetFloor !== this.activeZ) this.runTransition("floor", apply);
    else apply();
  }

  // ---- history -----------------------------------------------------------

  private refreshHistoryUi(): void {
    this.liveUi.setHistory({
      undoLabel: historyLabel(this.historyUndo, "Undo"),
      redoLabel: historyLabel(this.historyRedo, "Redo"),
      canUndo: this.historyUndo.length > 0,
      canRedo: this.historyRedo.length > 0,
    });
  }

  private undoEdit(): void {
    if (this.mapMode !== "build") return;
    const entry = this.historyUndo[this.historyUndo.length - 1];
    if (!entry) return;
    this.historyUndo = this.historyUndo.slice(0, -1);
    this.historyRedo = pushHistory(this.historyRedo, entry);
    this.refreshHistoryUi();
    this.sendMutation(entry.undo, { skipHistory: true });
    this.notify(`Undid ${entry.label}.`, "info");
  }

  private redoEdit(): void {
    if (this.mapMode !== "build") return;
    const entry = this.historyRedo[this.historyRedo.length - 1];
    if (!entry) return;
    this.historyRedo = this.historyRedo.slice(0, -1);
    this.historyUndo = pushHistory(this.historyUndo, entry);
    this.refreshHistoryUi();
    this.sendMutation(entry.redo, { skipHistory: true });
    this.notify(`Redid ${entry.label}.`, "info");
  }

  // ---- archive / restore --------------------------------------------------

  private archiveState(): ArchivePanelState {
    return {
      open: this.archiveOpen,
      loading: this.archiveLoading,
      supported: this.archiveSupported,
      entries: this.archiveEntries,
      ...(this.archiveMessage ? { message: this.archiveMessage } : {}),
    };
  }

  private async probeArchive(force = false): Promise<void> {
    if ((this.archiveProbed && !force) || this.archiveProbeInFlight) return;
    const snapshot = this.snapshot;
    const slotId = this.activeSlotId;
    const worldId = snapshot?.worldId;
    if (!snapshot || !slotId || !worldId) return;
    this.archiveProbeInFlight = true;
    try {
      const response = await this.sendArchiveRequest(
        { type: "list_archived_variants", worldId, slotId },
        1500,
      );
      this.archiveEntries = archiveEntriesFromMessage(response, slotId);
      this.archiveSupported = true;
      this.archiveProbed = true;
    } catch {
      this.archiveSupported = false;
      this.archiveProbed = true;
      this.archiveEntries = [];
    } finally {
      this.archiveProbeInFlight = false;
      this.liveUi.setArchiveAvailable(this.archiveSupported);
      if (this.archiveOpen) {
        this.archiveLoading = false;
        this.liveUi.setArchivePanel(this.archiveState());
      }
    }
  }

  private sendArchiveRequest(
    request: Record<string, unknown> & { type: string },
    timeoutMs = 2000,
  ): Promise<BackendResponse> {
    const snapshot = this.snapshot;
    if (!snapshot) return Promise.reject(new Error("The map is still loading."));
    const requestId = this.nextRequestId();
    return new Promise<BackendResponse>((resolve, reject) => {
      const timeoutId = window.setTimeout(() => {
        const entry = this.pending.get(requestId);
        if (!entry) return;
        this.pending.delete(requestId);
        reject(new Error("The archive request timed out."));
      }, timeoutMs);
      this.pending.set(requestId, {
        kind: "archive",
        epoch: this.syncEpoch,
        chatId: snapshot.chatId,
        timeoutId,
        resolve,
        reject,
      });
      try {
        this.ctx.sendToBackend({
          ...request,
          requestId,
          chatId: snapshot.chatId,
        });
      } catch (error) {
        window.clearTimeout(timeoutId);
        this.pending.delete(requestId);
        reject(error instanceof Error ? error : new Error(String(error)));
      }
    });
  }

  private openArchive(): void {
    if (!this.archiveSupported) {
      this.notify("This map build does not offer archived layouts yet.", "info");
      return;
    }
    this.archiveOpen = true;
    this.archiveLoading = true;
    this.archiveMessage = undefined;
    this.liveUi.setArchivePanel(this.archiveState());
    void this.refreshArchive();
  }

  private closeArchive(): void {
    if (!this.archiveOpen) return;
    this.archiveOpen = false;
    this.archiveLoading = false;
    this.liveUi.setArchivePanel(this.archiveState());
  }

  private async refreshArchive(): Promise<void> {
    const slotId = this.activeSlotId;
    const worldId = this.snapshot?.worldId;
    if (!slotId || !worldId) {
      this.archiveLoading = false;
      this.liveUi.setArchivePanel(this.archiveState());
      return;
    }
    try {
      const response = await this.sendArchiveRequest(
        { type: "list_archived_variants", worldId, slotId },
        2500,
      );
      this.archiveEntries = archiveEntriesFromMessage(response, slotId);
      this.archiveSupported = true;
      this.archiveProbed = true;
    } catch {
      this.archiveSupported = false;
      this.archiveOpen = false;
      this.liveUi.setArchiveAvailable(false);
    }
    this.archiveLoading = false;
    this.liveUi.setArchivePanel(this.archiveState());
  }

  private async restoreArchiveEntry(entry: ArchiveEntry): Promise<void> {
    const slotId = entry.slotId ?? this.activeSlotId ?? undefined;
    const worldId = this.snapshot?.worldId;
    if (!slotId || !worldId) return;
    this.archiveMessage = `Restoring ${entry.name}…`;
    this.liveUi.setArchivePanel(this.archiveState());
    const result = await this.awaitMapMutation(
      { type: "restore_variant", worldId, slotId, archiveFile: entry.archiveFile },
      "restore_variant",
    );
    if (!result.ok) {
      this.archiveMessage = result.message ?? "That layout could not be restored.";
      this.liveUi.setArchivePanel(this.archiveState());
      this.notify(this.archiveMessage, "warn", true);
      return;
    }
    this.archiveMessage = undefined;
    this.notify(`Layout "${entry.name}" restored.`, "ok", true);
    await this.refreshArchive();
  }

  // ---- camera motion + transitions ---------------------------------------

  private prefersReducedMotion(): boolean {
    return (
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }

  private applyCameraTarget(
    view: "macro" | "interior",
    target: { x: number; y: number; zoom: number },
  ): void {
    const rect = this.shell.stage.getBoundingClientRect();
    if (view === "macro") {
      this.macroCamera.x = target.x;
      this.macroCamera.y = target.y;
      this.macroCamera.zoom = target.zoom;
      this.clampMacroCamera(rect.width, rect.height);
    } else {
      this.interiorCamera.x = target.x;
      this.interiorCamera.y = target.y;
      this.interiorCamera.zoom = target.zoom;
      this.clampInteriorCamera();
    }
  }

  private stopCameraTween(): void {
    if (this.cameraTweenRaf !== null) cancelAnimationFrame(this.cameraTweenRaf);
    this.cameraTweenRaf = null;
    this.cameraTween = null;
  }

  private startCameraTween(
    view: "macro" | "interior",
    to: { x: number; y: number; zoom: number },
    duration: number,
  ): void {
    if ((view === "macro") !== (this.view === "macro")) return;
    const camera = view === "macro" ? this.macroCamera : this.interiorCamera;
    const from = { x: camera.x, y: camera.y, zoom: camera.zoom };
    if (
      this.prefersReducedMotion() ||
      duration <= 0 ||
      !this.visible ||
      this.destroyed
    ) {
      this.applyCameraTarget(view, to);
      this.requestRender();
      return;
    }
    this.stopCameraTween();
    this.cameraTween = {
      view,
      from,
      to,
      startedAt: performance.now(),
      duration,
    };
    const step = (): void => {
      this.cameraTweenRaf = null;
      const tween = this.cameraTween;
      if (!tween) return;
      if (!this.visible || this.destroyed) {
        this.cameraTween = null;
        return;
      }
      const t = Math.min(1, (performance.now() - tween.startedAt) / tween.duration);
      const eased = 1 - Math.pow(1 - t, 3);
      this.applyCameraTarget(tween.view, {
        x: tween.from.x + (tween.to.x - tween.from.x) * eased,
        y: tween.from.y + (tween.to.y - tween.from.y) * eased,
        zoom: tween.from.zoom + (tween.to.zoom - tween.from.zoom) * eased,
      });
      this.requestRender();
      if (t < 1) this.cameraTweenRaf = requestAnimationFrame(step);
      else this.cameraTween = null;
    };
    this.cameraTweenRaf = requestAnimationFrame(step);
  }

  private panMacroTo(locationId: string): void {
    const location = this.snapshot?.world?.locations.find(
      (candidate) => candidate.id === locationId,
    );
    if (!location || this.view !== "macro") return;
    const zoom = clamp(
      Math.max(this.macroCamera.zoom, 1.8),
      MACRO_MIN_ZOOM,
      MACRO_MAX_ZOOM,
    );
    this.startCameraTween("macro", { x: location.x, y: location.y, zoom }, 340);
  }

  /** Capture the current canvas so the next view/floor can crossfade over it. */
  private runTransition(kind: "view" | "floor", action: () => void): void {
    let overlay: HTMLCanvasElement | null = null;
    if (!this.prefersReducedMotion() && this.visible) {
      try {
        const source = this.shell.canvas;
        if (source.width > 1 && source.height > 1) {
          overlay = document.createElement("canvas");
          overlay.className = "sm-transition-frame";
          overlay.width = source.width;
          overlay.height = source.height;
          overlay.style.cssText =
            "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1;transition:opacity 220ms ease, transform 220ms ease;";
          const context = overlay.getContext("2d");
          context?.drawImage(source, 0, 0);
        }
      } catch {
        overlay = null;
      }
    }
    action();
    if (!overlay) return;
    const frame = overlay;
    this.shell.stage.insertBefore(frame, this.shell.overlay);
    requestAnimationFrame(() => {
      frame.style.opacity = "0";
      frame.style.transform = kind === "floor" ? "translateY(-12px)" : "scale(1.012)";
    });
    window.setTimeout(() => frame.remove(), 300);
  }

  private panViewBy(dx: number, dy: number): void {
    const rect = this.shell.stage.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return;
    if (this.view === "macro") {
      const fit = macroFitScale(rect.width, rect.height, this.snapshot?.world);
      const scale = Math.max(0.0001, fit * this.macroCamera.zoom);
      this.macroCamera.x += dx / (scale * MACRO_CACHE_W);
      this.macroCamera.y += dy / (scale * MACRO_CACHE_H);
      this.clampMacroCamera(rect.width, rect.height);
    } else if (this.interiorLayout) {
      const fit = this.interiorFitScale(this.interiorLayout, rect.width, rect.height);
      const scale = Math.max(0.0001, fit * this.interiorCamera.zoom);
      this.interiorCamera.x += dx / scale;
      this.interiorCamera.y += dy / scale;
      this.clampInteriorCamera();
    } else {
      return;
    }
    this.requestRender();
  }

  private stopWheelMomentum(): void {
    if (this.wheelMomentum.raf !== null) cancelAnimationFrame(this.wheelMomentum.raf);
    this.wheelMomentum.raf = null;
    this.wheelMomentum.vx = 0;
    this.wheelMomentum.vy = 0;
  }

  private scheduleWheelMomentum(): void {
    if (this.wheelMomentum.raf !== null) return;
    const step = (): void => {
      this.wheelMomentum.raf = null;
      const momentum = this.wheelMomentum;
      if (Math.abs(momentum.vx) < 0.05 && Math.abs(momentum.vy) < 0.05) {
        momentum.vx = 0;
        momentum.vy = 0;
        return;
      }
      if (!this.visible || this.destroyed || this.prefersReducedMotion()) {
        momentum.vx = 0;
        momentum.vy = 0;
        return;
      }
      if (performance.now() - momentum.lastWheelAt < 40) {
        momentum.raf = requestAnimationFrame(step);
        return;
      }
      this.panViewBy(momentum.vx, momentum.vy);
      momentum.vx *= 0.9;
      momentum.vy *= 0.9;
      momentum.raf = requestAnimationFrame(step);
    };
    this.wheelMomentum.raf = requestAnimationFrame(step);
  }

  private syncSummary(report: NonNullable<Snapshot["lastSync"]>): string {
    const skipped = report.skipped;
    const parts = [`${report.applied} applied`];
    if (skipped > 0) parts.push(`${skipped} skipped`);
    if (report.unmapped > 0) parts.push(`${report.unmapped} unmapped`);
    const containment = report.containmentSkipped?.length
      ? ` · containment skipped (${report.containmentSkipped.join("; ")})`
      : "";
    return `Sync ${report.outcome}: ${parts.join(", ")}${containment}`;
  }

  private positionAt(element: HTMLElement): { x: number; y: number } {
    const stage = this.shell.stage.getBoundingClientRect();
    const rect = element.getBoundingClientRect();
    return {
      x: rect.left - stage.left,
      y: rect.bottom - stage.top,
    };
  }

  /**
   * The host pane (LumiverseFrontend) hides the topbar buttons and shows the
   * footer only in Build. Keep one labelled footer toolbar: navigation and
   * frequent edit tools stay visible; occasional, create and destructive
   * commands move into the keyboard-accessible More menu (also in the footer,
   * so it can never overlap the canvas chrome). Standalone hosting keeps its
   * original topbar/footer placement.
   */
  private syncSurfaceChrome(): void {
    const inPane = Boolean(this.shell.root.closest(".spatial-map-pane"));
    const quick = inPane && this.visible;
    const { buttons, quickbar, mapGroup, moreButton, moreMenu } = this.shell;
    quickbar.hidden = true;
    const interior = this.view === "interior";
    const hasInterior = Boolean(this.activeSlotId);
    const layoutReady = interior && hasInterior;
    const footer = this.shell.footer;
    const topbar = this.shell.root.querySelector<HTMLElement>(".sm-topbar");
    const variantGroup = footer.querySelector<HTMLElement>('[data-group="variant"]');
    const editGroup = footer.querySelector<HTMLElement>('[data-group="edit"]');

    mapGroup.hidden = !quick;
    moreButton.hidden = !quick;
    if (quick) {
      const occasional = [
        this.liveUi.archiveButton,
        buttons.syncNow,
        buttons.settings,
        buttons.generateWorld,
        buttons.generateLocation,
        buttons.addInterior,
        buttons.generateVariant,
        buttons.rework,
        buttons.duplicateVariant,
        buttons.copyVariant,
        buttons.deleteVariant,
        buttons.deleteWorld,
      ];
      for (const node of occasional) {
        if (node.parentElement !== moreMenu) moreMenu.appendChild(node);
        node.setAttribute("role", "menuitem");
      }
      if (buttons.goHere.parentElement !== mapGroup) {
        mapGroup.insertBefore(buttons.goHere, moreButton);
      }
      if (buttons.backToMap.parentElement !== mapGroup) {
        mapGroup.insertBefore(buttons.backToMap, buttons.goHere);
      }
      buttons.backToMap.hidden = !interior;
      buttons.goHere.hidden = false;
      buttons.goHere.textContent = "Go here";
      buttons.addInterior.hidden = !interior || hasInterior;
      buttons.generateVariant.hidden = !layoutReady;
      buttons.rework.hidden = !layoutReady;
      buttons.deleteVariant.hidden = !layoutReady;
      buttons.duplicateVariant.hidden = !layoutReady;
      buttons.copyVariant.hidden = !layoutReady;
      buttons.generateWorld.hidden = interior;
      buttons.generateLocation.hidden = interior;
      buttons.deleteWorld.hidden = false;
      buttons.syncNow.hidden = false;
      buttons.settings.hidden = false;
      buttons.generateLocation.textContent = "Add place";
      buttons.generateVariant.textContent = "New layout";
      buttons.addInterior.textContent = "Customize interior…";
      buttons.syncNow.textContent = "Sync now";
      buttons.generateWorld.textContent = "Generate world";
    } else {
      this.setMoreMenuOpen(false);
      moreMenu.hidden = true;
      for (const node of [
        this.liveUi.archiveButton,
        buttons.syncNow,
        buttons.settings,
        buttons.generateWorld,
        buttons.generateLocation,
        buttons.addInterior,
        buttons.generateVariant,
        buttons.rework,
        buttons.duplicateVariant,
        buttons.copyVariant,
        buttons.deleteVariant,
        buttons.deleteWorld,
      ]) {
        node.removeAttribute("role");
      }
      if (topbar) {
        if (buttons.syncNow.parentElement !== topbar) {
          topbar.insertBefore(buttons.syncNow, buttons.display);
        }
        if (buttons.settings.parentElement !== topbar) {
          topbar.appendChild(buttons.settings);
        }
      }
      if (variantGroup) {
        for (const node of [
          buttons.generateWorld,
          buttons.deleteWorld,
          buttons.generateLocation,
          buttons.generateVariant,
          buttons.rework,
        ]) {
          if (node.parentElement !== variantGroup) variantGroup.appendChild(node);
        }
      }
      if (editGroup) {
        for (const node of [
          buttons.layout,
          buttons.removeLink,
          buttons.duplicateVariant,
          buttons.copyVariant,
          buttons.deleteVariant,
        ]) {
          if (node.parentElement !== editGroup) editGroup.appendChild(node);
        }
      }
      this.liveUi.buildBar.insertBefore(this.liveUi.archiveButton, this.liveUi.legendPanel);
      buttons.backToMap.hidden = true;
      buttons.goHere.hidden = true;
      buttons.addInterior.hidden = true;
      buttons.addInterior.textContent = "Customize interior…";
      buttons.generateLocation.hidden = false;
      buttons.generateLocation.textContent = "Generate location";
      buttons.generateVariant.hidden = !hasInterior;
      buttons.generateVariant.textContent = "Generate variant";
      buttons.generateWorld.hidden = false;
      buttons.generateWorld.textContent = "Generate world";
      buttons.rework.hidden = false;
      buttons.duplicateVariant.hidden = false;
      buttons.copyVariant.hidden = false;
      buttons.deleteVariant.hidden = false;
      buttons.deleteWorld.hidden = false;
      buttons.syncNow.hidden = false;
      buttons.settings.hidden = false;
      buttons.syncNow.textContent = "Sync now";
    }
  }

  private setMoreMenuOpen(open: boolean, returnFocus = false): void {
    this.moreMenuOpen = open;
    const { moreButton, moreMenu } = this.shell;
    moreMenu.hidden = !open;
    moreButton.setAttribute("aria-expanded", open ? "true" : "false");
    if (!open) {
      if (returnFocus) moreButton.focus();
      return;
    }
    const items = Array.from(
      moreMenu.querySelectorAll<HTMLButtonElement>('[role="menuitem"]'),
    ).filter((item) => !item.hidden && !item.disabled);
    (items[0] ?? moreButton).focus();
  }

  private bindMoreMenu(): void {
    const { moreButton, moreMenu } = this.shell;
    moreButton.addEventListener("click", () => {
      this.setMoreMenuOpen(!this.moreMenuOpen);
    });
    moreButton.addEventListener("keydown", (event) => {
      if (event.key === "ArrowDown" && !this.moreMenuOpen) {
        event.preventDefault();
        this.setMoreMenuOpen(true);
      }
    });
    moreMenu.addEventListener(
      "click",
      (event) => {
        const item = (event.target as Element | null)?.closest<HTMLButtonElement>(
          '[role="menuitem"]',
        );
        if (!item) return;
        // Close first, then let the item's own click handler run. Returning
        // focus to the trigger here is safe because an action that opens a
        // sheet/popover moves focus afterwards.
        this.setMoreMenuOpen(false);
        moreButton.focus({ preventScroll: true });
      },
      true,
    );
    moreMenu.addEventListener("keydown", (event) => {
      const items = Array.from(
        moreMenu.querySelectorAll<HTMLButtonElement>('[role="menuitem"]'),
      ).filter((item) => !item.hidden && !item.disabled);
      if (items.length === 0) return;
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        this.setMoreMenuOpen(false, true);
        return;
      }
      if (
        event.key !== "ArrowDown" &&
        event.key !== "ArrowUp" &&
        event.key !== "Home" &&
        event.key !== "End"
      ) {
        return;
      }
      event.preventDefault();
      const index = items.indexOf(document.activeElement as HTMLButtonElement);
      let next = index;
      if (event.key === "Home") next = 0;
      else if (event.key === "End") next = items.length - 1;
      else if (event.key === "ArrowDown") next = (index + 1 + items.length) % items.length;
      else next = (index - 1 + items.length) % items.length;
      items[next]?.focus();
    });
    const onPointerDown = (event: PointerEvent) => {
      if (!this.moreMenuOpen) return;
      const target = event.target as Node | null;
      if (target && (moreButton.contains(target) || moreMenu.contains(target))) return;
      this.setMoreMenuOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    this.cleanup.push(() => document.removeEventListener("pointerdown", onPointerDown, true));
  }

  private updateOverlayPanels(snapshot: Snapshot): void {
    const unbound = !snapshot.bound || !snapshot.world;
    this.shell.attachBar.hidden = !unbound;
    if (unbound) {
      this.renderAttachBar(snapshot);
    }
    this.renderUnmapped(snapshot);
    this.updateFlagBar(snapshot);
    if (this.settingsOpen && !this.settingsDirty) {
      this.renderSettings();
    }
  }

  private renderAttachBar(snapshot: Snapshot): void {
    const signature = snapshot.worlds
      .map((world) => `${world.id}:${world.name}`)
      .join("|");
    if (this.shell.attachActions.dataset.signature === signature) return;
    this.shell.attachActions.dataset.signature = signature;
    this.shell.attachActions.replaceChildren();
    const starter = document.createElement("button");
    starter.type = "button";
    starter.className = "sm-button sm-accent";
    starter.dataset.action = "attachStarter";
    starter.textContent = "Use Harbor Row (Starter)";
    starter.addEventListener("click", () => {
      this.sendMutation({ type: "attach_world", source: "starter" });
    });
    const existing = document.createElement("button");
    existing.type = "button";
    existing.className = "sm-button";
    existing.dataset.action = "attachExisting";
    existing.textContent = "Attach Existing World";
    existing.addEventListener("click", () => this.openAttachExisting(existing));
    const generate = document.createElement("button");
    generate.type = "button";
    generate.className = "sm-button";
    generate.dataset.action = "generateAttach";
    generate.textContent = "Generate a world";
    generate.addEventListener("click", () => this.openGenerateWorld());
    this.shell.attachActions.append(starter, existing, generate);
  }

  private openAttachExisting(anchor: HTMLElement): void {
    const snapshot = this.snapshot;
    if (!snapshot) return;
    const point = this.positionAt(anchor);
    const items = snapshot.worlds.map((world) => ({
      name: world.name,
      meta: world.subtitle ?? world.id,
      actions: [
        {
          label: "Attach",
          onClick: () =>
            this.sendMutation({ type: "attach_world", source: "existing", worldId: world.id }),
        },
      ],
    }));
    this.popovers.open({
      x: point.x,
      y: point.y,
      title: "Attach existing world",
      items,
      note: items.length === 0 ? "No worlds in the library yet. Generate one to get started." : undefined,
    });
  }

  private renderUnmapped(snapshot: Snapshot): void {
    const signature = snapshot.unmapped
      .map((pending) => `${pending.id}:${pending.mention}`)
      .join("|");
    if (this.shell.unmappedLayer.dataset.signature === signature) return;
    this.shell.unmappedLayer.dataset.signature = signature;
    this.shell.unmappedLayer.replaceChildren();
    for (const pending of snapshot.unmapped) {
      const chip = document.createElement("div");
      chip.className = "sm-unmapped-chip";
      chip.dataset.kind = pending.kind;
      const label = document.createElement("span");
      label.textContent =
        pending.kind === "room"
          ? "New room detected — Generate | Dismiss"
          : "New location detected — Generate | Dismiss";
      chip.title = pending.mention;
      const generate = document.createElement("button");
      generate.type = "button";
      generate.className = "sm-button sm-tiny sm-accent";
      generate.dataset.action = "generateUnmapped";
      generate.textContent = "Generate";
      generate.addEventListener("click", () => {
        if (pending.kind === "room") {
          const slotId = this.activeSlotId;
          if (!slotId) {
            this.notify("Open an interior before generating a room.", "warn", true);
            return;
          }
          this.sendMutation({
            type: "generate_variant",
            slotId,
            brief: pending.mention,
            pendingId: pending.id,
          });
        } else {
          this.sendMutation({
            type: "generate_location",
            brief: pending.mention,
            pendingId: pending.id,
          });
        }
      });
      const dismiss = document.createElement("button");
      dismiss.type = "button";
      dismiss.className = "sm-button sm-tiny";
      dismiss.dataset.action = "dismissUnmapped";
      dismiss.textContent = "Dismiss";
      dismiss.addEventListener("click", () => {
        this.sendMutation({ type: "dismiss_unmapped", id: pending.id });
      });
      chip.append(label, generate, dismiss);
      this.shell.unmappedLayer.appendChild(chip);
    }
  }

  private activeRoom(): { slotId: string; roomId: string; name: string } | null {
    const snapshot = this.snapshot;
    const slotId = this.activeSlotId;
    const variant = slotId ? snapshot?.variants[slotId] : undefined;
    if (!snapshot || !slotId || !variant) return null;
    let roomId: string | null = null;
    if (this.selection?.kind === "room") roomId = this.selection.id;
    else if (this.selection?.kind === "anchor") {
      roomId = variant.anchors.find((anchor) => anchor.id === this.selection?.id)?.roomId ?? null;
    } else if (this.selection?.kind === "entity") {
      roomId = snapshot.state.entities[this.selection.id]?.roomId ?? null;
    }
    if (!roomId) {
      const entity = Object.values(snapshot.state.entities).find(
        (candidate) =>
          candidate.slotId === slotId &&
          candidate.roomId &&
          !candidate.archived &&
          candidate.tier === "main_ensemble" &&
          (candidate.kind === "character" || candidate.kind === "persona"),
      );
      roomId = entity?.roomId ?? null;
    }
    const room = roomId ? variant.rooms.find((candidate) => candidate.id === roomId) : undefined;
    if (!room) return null;
    return { slotId, roomId: room.id, name: room.name };
  }

  private updateFlagBar(snapshot: Snapshot): void {
    const bar = this.shell.flagBar;
    const room = this.view === "interior" ? this.activeRoom() : null;
    if (!room || !snapshot.world) {
      bar.hidden = true;
      bar.replaceChildren();
      this.flagBarKey = "";
      return;
    }
    const key = `${room.slotId}:${room.roomId}`;
    const flags = snapshot.state.roomFlags[key] ?? { locked: false, dark: false, broken: false };
    const signature = `${key}|${flags.locked}|${flags.dark}|${flags.broken}`;
    if (signature === this.flagBarKey) return;
    this.flagBarKey = signature;
    bar.hidden = false;
    bar.replaceChildren();
    const label = document.createElement("span");
    label.className = "sm-small";
    label.textContent = room.name;
    bar.appendChild(label);
    for (const flag of ["locked", "dark", "broken"] as const) {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "sm-pill";
      chip.dataset.flag = flag;
      chip.dataset.active = flags[flag] ? "true" : "false";
      chip.textContent = flag;
      chip.title = `Toggle ${flag} for ${room.name}.`;
      chip.addEventListener("click", () => {
        this.sendMutation({
          type: "toggle_room_flag",
          slotId: room.slotId,
          roomId: room.roomId,
          flag,
          value: !flags[flag],
        });
      });
      bar.appendChild(chip);
    }
  }

  private openSyncStatus(): void {
    const snapshot = this.snapshot;
    const report = snapshot?.lastSync;
    const point = this.positionAt(this.shell.status);
    const items: Array<{
      name: string;
      meta?: string;
      actions?: Array<{ label: string; onClick: () => void; id?: string }>;
    }> = [];
    if (report) {
      items.push(
        {
          name: `Last sync: ${report.outcome}`,
          meta: report.model ? `model ${report.model}` : "no model recorded",
        },
        {
          name: "Applied / skipped",
          meta: `${report.applied} applied · ${report.skipped} skipped (${report.skippedManual} manual) · ${report.unmapped} unmapped`,
        },
        {
          name: "Batches / latency",
          meta: `${report.batchCount} batch(es) · ${report.latencyMs} ms`,
        },
      );
      if (report.usage) {
        items.push({
          name: usageHasCost(report.usage) ? "Tokens / cost" : "Tokens",
          meta: formatUsage(report.usage),
        });
      }
      if (report.containmentSkipped?.length) {
        items.push({
          name: "Containment",
          meta: `skipped (${report.containmentSkipped.join("; ")})`,
        });
      }
      if (report.error) items.push({ name: "Error", meta: report.error });
    } else {
      items.push({ name: "No sync recorded for this chat yet." });
    }
    const freshness = snapshot?.freshness;
    items.push(
      {
        name: "History edited (manual re-route)",
        meta: `${freshness?.editedUpdates ?? 0} update${
          (freshness?.editedUpdates ?? 0) === 1 ? "" : "s"
        } out of date`,
      },
      {
        name: "New turns not routed yet",
        meta: `${freshness?.newUnroutedTurns ?? 0} turn${
          (freshness?.newUnroutedTurns ?? 0) === 1 ? "" : "s"
        } · routed automatically after a successful generation`,
      },
    );
    const auto = snapshot?.autoGeneration;
    if (auto && auto.queued > 0) {
      const readyIn =
        auto.nextEligibleAt && auto.nextEligibleAt > Date.now()
          ? `${Math.ceil((auto.nextEligibleAt - Date.now()) / 1000)}s cooldown`
          : "ready now";
      items.push({
        name: "Auto-generation queue",
        meta: `${auto.queued} unmapped mention${auto.queued === 1 ? "" : "s"} waiting · ${readyIn}`,
        actions: [
          {
            label: "Run now",
            id: "runAutoNow",
            onClick: () =>
              this.sendMutation({ type: "run_auto_generation_now" }),
          },
        ],
      });
    }
    const backfill = snapshot?.backfill;
    if (backfill && backfill.items.length > 0) {
      const current = backfill.currentLocationId
        ? backfill.items.find((item) => item.locationId === backfill.currentLocationId)
        : undefined;
      items.push({
        name: "Interior backfill queue",
        meta: `${backfill.status} · ${backfill.completed}/${backfill.items.length} done · ${backfill.failed} failed${
          current ? ` · now: ${current.locationName}` : ""
        }`,
        actions: [
          {
            label: backfill.status === "running" ? "Cancel" : "Resume",
            id: backfill.status === "running" ? "cancelBackfill" : "resumeBackfill",
            onClick: () =>
              this.sendMutation({
                type: "populate_missing_interiors",
                action: backfill.status === "running" ? "cancel" : "resume",
              }),
          },
        ],
      });
    }
    const health = snapshot?.health;
    if (health) {
      items.push({
        name: "Map health (zero LLM calls)",
        meta: `${health.counts.unmapped} missing interior${
          health.counts.unmapped === 1 ? "" : "s"
        } · ${health.counts.orphanLocations} orphan location${
          health.counts.orphanLocations === 1 ? "" : "s"
        } · ${health.counts.roomsWithoutExits} room${
          health.counts.roomsWithoutExits === 1 ? "" : "s"
        } without exits · ${health.counts.missingVerticalLinks} missing vertical link${
          health.counts.missingVerticalLinks === 1 ? "" : "s"
        } · ${health.counts.nearDuplicates} near-duplicate name${
          health.counts.nearDuplicates === 1 ? "" : "s"
        }`,
        ...(health.counts.unmapped > 0
          ? {
              actions: [
                {
                  label: "Backfill missing interiors",
                  id: "startBackfill",
                  onClick: () =>
                    this.sendMutation({
                      type: "populate_missing_interiors",
                      action: "start",
                      maxPerBatch: 3,
                    }),
                },
              ],
            }
          : {}),
      });
    }
    const thresholds = snapshot?.settings.thresholds;
    if (thresholds) {
      items.push({
        name: "Decision gates",
        meta: `move ≥ ${thresholds.noulThreshold.toFixed(2)} · choice probability ≥ ${thresholds.choiceProbThreshold.toFixed(2)} · confidence ≥ ${thresholds.choiceConfidenceThreshold.toFixed(2)} · unmapped ≥ ${thresholds.unmappedProbThreshold.toFixed(2)} · embedding alias ≥ ${thresholds.embeddingMatchThreshold.toFixed(2)}`,
      });
    }
    for (const suggestion of snapshot?.containmentSuggestions ?? []) {
      const variant = snapshot?.variants[suggestion.slotId];
      const anchor = variant?.anchors.find(
        (candidate) => candidate.id === suggestion.anchorIds[0],
      );
      const room = variant?.rooms.find((candidate) => candidate.id === suggestion.roomId);
      items.push({
        name: `Place ${suggestion.name}?`,
        meta: `${room?.name ?? "room"}${
          anchor ? ` · suggested anchor: ${anchor.label}` : ""
        }`,
        actions: [
          ...(anchor
            ? [
                {
                  label: `Yes, at ${anchor.label}`,
                  id: "confirmContainmentAnchor",
                  onClick: () =>
                    this.sendMutation({
                      type: "confirm_containment",
                      entityId: suggestion.entityId,
                      mode: "anchor",
                      anchorId: anchor.id,
                    }),
                },
              ]
            : []),
          {
            label: "Room only",
            id: "confirmContainmentRoom",
            onClick: () =>
              this.sendMutation({
                type: "confirm_containment",
                entityId: suggestion.entityId,
                mode: "room_only",
              }),
          },
          {
            label: "Ignore",
            id: "confirmContainmentIgnore",
            onClick: () =>
              this.sendMutation({
                type: "confirm_containment",
                entityId: suggestion.entityId,
                mode: "ignore",
              }),
          },
        ],
      });
    }
    items.push({
      name: "Pipeline",
      meta: `Decision: ${snapshot?.ai.decisionConfigured ? "configured" : "Disabled / Manual"} · Embeddings: ${
        snapshot?.ai.embeddingConfigured ? "configured" : "Disabled"
      } · Generation: ${snapshot?.ai.generationResolution ?? "configured"}`,
    });
    const diagnostics = snapshot?.diagnostics ?? [];
    const detailLines: string[] = [];
    if (diagnostics.length === 0) {
      detailLines.push("No decision runs recorded in this session yet.");
    } else {
      diagnostics.slice().reverse().forEach((run, runIndex) => {
        detailLines.push(
          `#${diagnostics.length - runIndex} · pass ${run.pass ?? 1} · ${
            run.dryRun ? "dry-run" : "live"
          } · ${
            run.model || "unknown model"
          } · ${run.batchCount} batch(es) · ${run.latencyMs} ms${
            run.usage ? ` · ${formatUsage(run.usage)}` : ""
          }${run.outcome ? ` · ${run.outcome}` : ""}`,
        );
        if (run.containmentSkipped?.length) {
          detailLines.push(
            `  containment skipped (${run.containmentSkipped.join("; ")})`,
          );
        }
        for (const batch of run.batches ?? []) {
          detailLines.push(
            `  batch ${batch.index + 1}: ${batch.questions} question${
              batch.questions === 1 ? "" : "s"
            } · ${batch.latencyMs} ms${
              batch.inputTokens !== undefined
                ? ` · ${batch.inputTokens} in`
                : ""
            }${batch.outputTokens !== undefined ? ` / ${batch.outputTokens} out` : ""}`,
          );
        }
        for (const question of run.questions) {
          const top = question.top2
            .map((entry) => `${entry.id} ${entry.probability.toFixed(2)}`)
            .join(", ");
          detailLines.push(
            `  ${question.id} [${question.kind}] ${String(question.chosenOrProb)}${
              question.confidence !== undefined
                ? ` · conf ${question.confidence.toFixed(2)}`
                : ""
            }${top ? ` · top2 ${top}` : ""} · ${question.outcome}: ${question.reason}`,
          );
        }
      });
    }
    const actions: Array<{
      label: string;
      onClick: () => void;
      id?: string;
    }> = [
      { label: "Sync now", onClick: () => this.handleSyncNow(), id: "syncNowPopover" },
      { label: "Dry-run Sync", onClick: () => this.handleSyncNow(true), id: "dryRunSync" },
    ];
    if (snapshot && snapshot.journal.stale > 0) {
      actions.push(
        {
          label: "Reset cursor to latest turn",
          id: "resetCursorLatest",
          onClick: () =>
            this.sendMutation({ type: "reset_cursor", mode: "reset_to_latest" }),
        },
        {
          label: "Catch up all deltas",
          id: "catchUpEdits",
          onClick: () =>
            this.sendMutation({ type: "reset_cursor", mode: "catch_up_edits" }),
        },
      );
    }
    const decisionProfile = this.availableDecisionProfile();
    if (snapshot && !snapshot.settings.decisionConnectionId && decisionProfile) {
      if (decisionProfile.unique) {
        actions.push({
          label: `Enable decision: ${decisionProfile.connection.name}`,
          id: "enableDecision",
          onClick: () =>
            this.enableSettingsConnection("decisionConnectionId", decisionProfile.connection.id),
        });
      } else {
        actions.push({
          label: "Choose decision model",
          id: "chooseDecision",
          onClick: () => void this.openSettingsFor("decisionConnectionId"),
        });
      }
    }
    const embeddingProfile = this.availableEmbeddingProfile();
    if (snapshot && !snapshot.settings.embeddingConnectionId && embeddingProfile) {
      actions.push({
        label: `Enable embeddings: ${embeddingProfile.name}`,
        id: "enableEmbedding",
        onClick: () =>
          this.enableSettingsConnection("embeddingConnectionId", embeddingProfile.id),
      });
    }
    this.popovers.open({
      x: point.x,
      y: point.y,
      title: "Sync status",
      items,
      actions,
      details: [{ title: "Last decisions", lines: detailLines }],
    });
  }

  private availableDecisionProfile(): {
    connection: SnapshotConnectionOption;
    unique: boolean;
  } | null {
    const connections = this.snapshot?.connections.decisions ?? [];
    if (connections.length === 0) return null;
    return { connection: connections[0]!, unique: connections.length === 1 };
  }

  private availableEmbeddingProfile(): SnapshotConnectionOption | null {
    const connections = this.snapshot?.connections.embeddings ?? [];
    return connections.find((connection) => connection.isDefault) ?? null;
  }

  private enableSettingsConnection(
    key: "decisionConnectionId" | "embeddingConnectionId",
    id: string,
  ): void {
    const settings = this.snapshot?.settings;
    if (!settings) return;
    const base =
      this.settingsDirty && this.settingsDraft ? this.settingsDraft : settings;
    if (this.settingsDraft) {
      (this.settingsDraft as unknown as Record<string, unknown>)[key] = id;
      this.settingsDirty = false;
    }
    this.sendMutation({
      type: "update_settings",
      settings: { ...base, [key]: id },
    });
  }

  private async openSettingsFor(key: string): Promise<void> {
    if (!this.settingsOpen) await this.toggleSettings();
    window.setTimeout(() => {
      const target = this.shell.settingsBody.querySelector<HTMLElement>(
        `[data-setting="${key}"]`,
      );
      target?.scrollIntoView({ block: "nearest" });
      target?.focus({ preventScroll: true });
    }, 0);
  }

  private canMountHostSelect(): boolean {
    const ctx = this.ctx as unknown as {
      host?: { capabilities?: Record<string, number> };
      components?: { mountSelect?: unknown };
    };
    return (
      (ctx.host?.capabilities?.["connection-kinds-v1"] ?? 0) > 0 &&
      typeof ctx.components?.mountSelect === "function"
    );
  }

  private async refreshFrontendConnections(): Promise<void> {
    if (this.frontendConnectionsLoaded) return;
    this.frontendConnectionsLoaded = true;
    const ctx = this.ctx as unknown as {
      host?: { capabilities?: Record<string, number> };
      connections?: {
        list?: (options: { kind: "llm" | "embedding" }) => Promise<
          Array<{ id: string; name: string; model?: string; provider?: string }>
        >;
      };
    };
    if ((ctx.host?.capabilities?.["connection-kinds-v1"] ?? 0) <= 0) return;
    if (typeof ctx.connections?.list !== "function") return;
    try {
      const [llm, embedding] = await Promise.all([
        ctx.connections.list({ kind: "llm" }),
        ctx.connections.list({ kind: "embedding" }),
      ]);
      this.frontendConnections = {
        generation: llm.map((connection) => ({
          id: connection.id,
          name: connection.name,
          model: connection.model,
          provider: connection.provider,
        })),
        embeddings: embedding.map((connection) => ({
          id: connection.id,
          name: connection.name,
          model: connection.model,
          provider: connection.provider,
        })),
      };
    } catch {
      this.frontendConnections = null;
    }
  }

  private async refreshConnections(): Promise<void> {
    this.frontendConnections = null;
    this.frontendConnectionsLoaded = false;
    this.notify("Refreshing connections…", "info", false);
    // The Decision list is backend-owned, while LLM/embedding lists can be
    // requested directly. Trigger both without reloading Lumiverse.
    this.requestState();
    await this.refreshFrontendConnections();
    if (this.settingsOpen) this.renderSettings(true);
  }

  private async toggleSettings(): Promise<void> {
    this.settingsOpen = !this.settingsOpen;
    this.shell.settingsPanel.hidden = !this.settingsOpen;
    this.shell.settingsButton.dataset.active = this.settingsOpen ? "true" : "false";
    this.shell.settingsButton.setAttribute("aria-expanded", this.settingsOpen ? "true" : "false");
    if (!this.settingsOpen) return;
    this.settingsDirty = false;
    await this.refreshFrontendConnections();
    this.renderSettings(true);
  }

  private updateSettingsDraft(key: string, value: unknown): void {
    if (!this.settingsDraft) return;
    if (key.startsWith("thresholds.")) {
      const field = key.slice("thresholds.".length) as keyof MapSettings["thresholds"];
      this.settingsDraft.thresholds[field] = Number(value) as never;
    } else {
      (this.settingsDraft as unknown as Record<string, unknown>)[key] = value;
    }
    this.settingsDirty = true;
  }

  private saveSettingsDraft(): void {
    if (!this.snapshot || !this.settingsDraft) return;
    this.settingsDirty = false;
    this.sendMutation({
      type: "update_settings",
      settings: this.settingsDraft,
    });
  }

  private renderSettings(force = false): void {
    const snapshot = this.snapshot;
    if (!snapshot || !this.settingsOpen) return;
    const connectionSignature = [
      ...(this.frontendConnections?.generation ?? snapshot.connections.generation).map(
        (connection) => `${connection.id}:${connection.name}:${connection.model ?? ""}`,
      ),
      ...snapshot.connections.decisions.map(
        (connection) => `${connection.id}:${connection.name}:${connection.model ?? ""}`,
      ),
      ...(this.frontendConnections?.embeddings ?? snapshot.connections.embeddings).map(
        (connection) => `${connection.id}:${connection.name}:${connection.model ?? ""}`,
      ),
    ].join("|");
    const signature = `${JSON.stringify(snapshot.settings)}|${connectionSignature}|${snapshot.ai.generationResolution ?? ""}|${snapshot.ai.generationResolvedId ?? ""}`;
    if (!force && !this.settingsDirty && signature === this.settingsSignature) return;
    this.settingsSignature = signature;
    this.settingsDraft =
      this.settingsDirty && this.settingsDraft
        ? this.settingsDraft
        : (JSON.parse(JSON.stringify(snapshot.settings)) as MapSettings);
    for (const handle of this.mountHandles) {
      try {
        handle.destroy();
      } catch {
        // Best-effort host component cleanup.
      }
    }
    this.mountHandles = [];
    const body = this.shell.settingsBody;
    body.replaceChildren();

    const addRow = (
      labelText: string,
      control: HTMLElement,
      hintText?: string,
    ): HTMLElement => {
      const row = document.createElement("div");
      row.className = "sm-setting";
      const label = document.createElement("label");
      label.textContent = labelText;
      row.appendChild(label);
      row.appendChild(control);
      if (hintText) {
        const hint = document.createElement("span");
        hint.className = "sm-hint";
        hint.textContent = hintText;
        row.appendChild(hint);
      }
      return row;
    };

    const addConnectionRow = (
      key:
        | "generationConnectionId"
        | "decisionConnectionId"
        | "embeddingConnectionId",
      labelText: string,
      options: SnapshotConnectionOption[],
      placeholder: string,
      hintText?: string,
      helperText?: string,
    ): void => {
      const row = document.createElement("div");
      row.className = "sm-setting";
      const label = document.createElement("label");
      label.textContent = labelText;
      row.appendChild(label);
      const savedValue = String(
        (this.settingsDraft as unknown as Record<string, unknown>)[key] ?? "",
      );
      const current =
        key === "generationConnectionId" && !savedValue
          ? snapshot.ai.generationResolvedId ?? ""
          : savedValue;
      const selectOptions: Array<{ value: string; label: string }> = [
        { value: "", label: placeholder },
        ...options.map((connection) => ({
          value: connection.id,
          label: `${connection.name}${connection.model ? ` — ${connection.model}` : ""}`,
        })),
      ];
      if (current && !selectOptions.some((option) => option.value === current)) {
        selectOptions.push({ value: current, label: `Missing connection (${current})` });
      }
      if (this.canMountHostSelect()) {
        const host = document.createElement("div");
        host.className = "sm-setting-select-host";
        host.dataset.setting = key;
        try {
          const handle = (this.ctx.components as unknown as {
            mountSelect: (
              target: Element,
              options: {
                value: string;
                options: Array<{ value: string; label: string }>;
                onChange: (value: string) => void;
                ariaLabel: string;
                emptyMessage: string;
              },
            ) => { destroy(): void };
          }).mountSelect(host, {
            value: current,
            options: selectOptions,
            onChange: (value) => this.updateSettingsDraft(key, value),
            ariaLabel: labelText,
            emptyMessage: "No connections configured",
          });
          this.mountHandles.push(handle);
          row.appendChild(host);
          if (hintText) {
            const hint = document.createElement("span");
            hint.className = "sm-hint";
            hint.textContent = hintText;
            row.appendChild(hint);
          }
          if (helperText) {
            const helper = document.createElement("span");
            helper.className = "sm-hint";
            helper.textContent = helperText;
            row.appendChild(helper);
          }
          body.appendChild(row);
          return;
        } catch {
          // Fall through to a native select when a host component fails.
        }
      }
      const select = document.createElement("select");
      select.className = "sm-select sm-setting-select";
      select.dataset.setting = key;
      select.setAttribute("aria-label", labelText);
      for (const option of selectOptions) {
        const node = document.createElement("option");
        node.value = option.value;
        node.textContent = option.label;
        select.appendChild(node);
      }
      select.value = current;
      select.addEventListener("change", () => this.updateSettingsDraft(key, select.value));
      row.appendChild(select);
      if (hintText) {
        const hint = document.createElement("span");
        hint.className = "sm-hint";
        hint.textContent = hintText;
        row.appendChild(hint);
      }
      if (helperText) {
        const helper = document.createElement("span");
        helper.className = "sm-hint";
        helper.textContent = helperText;
        row.appendChild(helper);
      }
      body.appendChild(row);
    };

    const generationOptions = this.frontendConnections?.generation ?? snapshot.connections.generation;
    const embeddingOptions = this.frontendConnections?.embeddings ?? snapshot.connections.embeddings;
    addConnectionRow(
      "generationConnectionId",
      "Generation",
      generationOptions,
      "Not configured",
      snapshot.ai.generationResolution
        ? `Needs attention: ${snapshot.ai.generationResolution}. The adapter never falls back to the active chat LLM.`
        : "Used for Tier 3 world, location, and variant generation.",
      "Prefer a fast / non-thinking connection for layout JSON.",
    );
    addConnectionRow(
      "decisionConnectionId",
      "Decision",
      snapshot.connections.decisions,
      "Disabled / Manual",
      "Recommended low-cost default: perplexity-ai/pplx-decider-v1.3. The adapter uses the selected connection's configured model; no model id is hard-coded.",
    );
    addConnectionRow(
      "embeddingConnectionId",
      "Embeddings",
      embeddingOptions,
      "Disabled",
      "Optional. When disabled or unavailable, lexical/trigram prefiltering stays active.",
    );

    const addSetupChip = (
      text: string,
      actionId: string,
      onClick: () => void,
    ): void => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "sm-button sm-tiny sm-accent sm-setup-chip";
      chip.dataset.action = actionId;
      chip.textContent = text;
      chip.addEventListener("click", onClick);
      body.appendChild(chip);
    };
    const decisionChoices = snapshot.connections.decisions;
    if (!this.settingsDraft.decisionConnectionId && decisionChoices.length > 0) {
      if (decisionChoices.length === 1) {
        const connection = decisionChoices[0]!;
        addSetupChip(
          `Decision model available: ${connection.name} — Enable`,
          "enableDecisionChip",
          () => this.enableSettingsConnection("decisionConnectionId", connection.id),
        );
      } else {
        addSetupChip(
          "Decision models available — Choose",
          "chooseDecisionChip",
          () => void this.openSettingsFor("decisionConnectionId"),
        );
      }
    }
    const embeddingPrimary = this.availableEmbeddingProfile();
    if (!this.settingsDraft.embeddingConnectionId && embeddingPrimary) {
      addSetupChip(
        `Embedding model available: ${embeddingPrimary.name} — Enable`,
        "enableEmbeddingChip",
        () =>
          this.enableSettingsConnection(
            "embeddingConnectionId",
            embeddingPrimary.id,
          ),
      );
    }

    const promptScope = document.createElement("select");
    promptScope.className = "sm-select sm-setting-select";
    promptScope.dataset.setting = "promptScope";
    for (const [value, label] of [
      ["pov_strict", "POV strict (current room only)"],
      ["pov_with_neighbors", "POV + neighbors (default)"],
      ["scene_omniscient", "Scene omniscient"],
      ["pov_scoped", "POV scoped (legacy alias)"],
      ["omniscient_dm", "Omniscient DM (legacy alias)"],
    ] as const) {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      promptScope.appendChild(option);
    }
    promptScope.value = this.settingsDraft.promptScope;
    promptScope.addEventListener("change", () =>
      this.updateSettingsDraft("promptScope", promptScope.value),
    );
    body.appendChild(addRow("Prompt scope", promptScope));

    const addToggle = (
      key:
        | "trackPersona"
        | "autoRouteOnTurn"
        | "injectMovePaths"
        | "autoRouteRoomFlags"
        | "autoGenerateUnmapped",
      labelText: string,
      hintText: string,
      controlId: string,
    ): void => {
      const row = document.createElement("label");
      row.className = "sm-setting sm-setting-check";
      const input = document.createElement("input");
      input.type = "checkbox";
      input.id = controlId;
      input.dataset.setting = key;
      input.checked = Boolean(
        (this.settingsDraft as unknown as Record<string, unknown>)[key],
      );
      input.addEventListener("change", () =>
        this.updateSettingsDraft(key, input.checked),
      );
      const text = document.createElement("span");
      text.textContent = labelText;
      row.append(input, text);
      const hint = document.createElement("span");
      hint.className = "sm-hint";
      hint.textContent = hintText;
      row.appendChild(hint);
      body.appendChild(row);
    };
    addToggle(
      "trackPersona",
      "Track persona",
      "Include the user persona in decision routing and POV.",
      "sm-setting-trackPersona",
    );
    addToggle(
      "autoRouteOnTurn",
      "Auto-route on turn",
      "Route after a successful generation when a Decision connection is configured.",
      "sm-setting-autoRouteOnTurn",
    );
    addToggle(
      "injectMovePaths",
      "Inject move paths",
      "Off by default. Adds a past-tense \"Just traversed:\" room path to the Spatial Map prompt after same-floor moves.",
      "sm-setting-injectMovePaths",
    );
    addToggle(
      "autoRouteRoomFlags",
      "Decision room flags",
      "Off by default. When on, lock/dark/broken are asked only for the active room with a 0.85 minimum gate.",
      "sm-setting-autoRouteRoomFlags",
    );
    addToggle(
      "autoGenerateUnmapped",
      "Auto-generate unmapped",
      "Off by default: unmapped results become a pending chip. When on, at most one generation per chat every 3 minutes.",
      "sm-setting-autoGenerateUnmapped",
    );

    const addNumber = (
      key:
        | "maxQuestionsPerBatch"
        | "maxChoiceOptions"
        | "generationTimeoutSeconds",
      labelText: string,
      min: number,
      max: number,
      hintText: string,
    ): void => {
      const input = document.createElement("input");
      input.type = "number";
      input.className = "sm-input";
      input.min = String(min);
      input.max = String(max);
      input.step = "1";
      input.dataset.setting = key;
      input.value = String(
        (this.settingsDraft as unknown as Record<string, unknown>)[key] ?? min,
      );
      input.addEventListener("change", () =>
        this.updateSettingsDraft(key, Number(input.value)),
      );
      body.appendChild(addRow(labelText, input, hintText));
    };
    addNumber(
      "maxQuestionsPerBatch",
      "Max questions / batch",
      8,
      256,
      "Default 64. Lower it for tighter endpoints; 256 is available for larger models.",
    );
    addNumber(
      "maxChoiceOptions",
      "Max choice options",
      16,
      250,
      "Default 34, below the hard 52-option ceiling. Use 24–26 for 26-option models.",
    );
    addNumber(
      "generationTimeoutSeconds",
      "Generation timeout (s)",
      30,
      180,
      "Default 60. Applies to each Tier 3 generation call; the UI waits an extra 30s for the response.",
    );

    const thresholdFields: Array<[keyof MapSettings["thresholds"], string]> = [
      ["noulThreshold", "No/Yes threshold"],
      ["choiceProbThreshold", "Choice probability"],
      ["choiceConfidenceThreshold", "Choice confidence"],
      ["unmappedProbThreshold", "Unmapped probability"],
      ["embeddingMatchThreshold", "Embedding match"],
    ];
    for (const [key, label] of thresholdFields) {
      const input = document.createElement("input");
      input.type = "number";
      input.className = "sm-input";
      input.min = "0";
      input.max = "1";
      input.step = "0.01";
      input.dataset.setting = `thresholds.${key}`;
      input.value = String(this.settingsDraft.thresholds[key]);
      input.addEventListener("change", () =>
        this.updateSettingsDraft(`thresholds.${key}`, Number(input.value)),
      );
      body.appendChild(addRow(label, input));
    }

    const actions = document.createElement("div");
    actions.className = "sm-settings-actions";
    const refresh = document.createElement("button");
    refresh.type = "button";
    refresh.className = "sm-button";
    refresh.dataset.action = "refreshConnections";
    refresh.textContent = "Refresh connections";
    refresh.addEventListener("click", () => void this.refreshConnections());
    const save = document.createElement("button");
    save.type = "button";
    save.className = "sm-button sm-accent";
    save.dataset.action = "saveSettings";
    save.textContent = "Save settings";
    save.addEventListener("click", () => this.saveSettingsDraft());
    const close = document.createElement("button");
    close.type = "button";
    close.className = "sm-button sm-quiet";
    close.textContent = "Close";
    close.addEventListener("click", () => void this.toggleSettings());
    actions.append(refresh, save, close);
    body.appendChild(actions);
  }

  private openGenerateWorld(): void {
    const snapshot = this.snapshot;
    if (!snapshot) return;
    this.sheets.openGenerationBrief({
      title: "Generate world",
      label: "Describe your world",
      loadDraft: () => this.fetchDraftBrief("world"),
      draftSourceLabel: "this chat",
      placeholder: "A compact harbor town with a market street and a quiet residential lane…",
      submitLabel: "Generate world",
      hint: "Describe the setting, the mood, and two or three landmarks or streets. Plain language is fine. This creates a new town and attaches it to this chat; your current world stays in the library.",
      examples: WORLD_BRIEF_EXAMPLES,
      loadStatus: () => this.fetchLoreStatus(),
      loadPreview: (query) =>
        this.fetchLorePreview(
          "world",
          query.brief,
          query.excludedLoreIds,
          query.includedBookIds,
        ),
      setBookSelection: (bookId, selected) =>
        this.setLoreBookSelection(bookId, selected),
      onSubmit: (input) => {
        this.sendMutation({
          type: "generate_world",
          brief: input.brief,
          attach: true,
          includeLore: input.includeLore,
          excludedLoreIds: input.excludedLoreIds,
          includedLoreBookIds: input.includedBookIds,
        });
      },
    });
  }

  private handleDeleteWorld(): void {
    const snapshot = this.snapshot;
    const world = snapshot?.world;
    if (!snapshot || !world || !snapshot.worldId) return;
    if (snapshot.viewMode === "demo") {
      this.notify("The offline demo scene cannot delete worlds.", "warn", true);
      return;
    }
    if (world.id === STARTER_WORLD_ID) {
      this.notify("The Harbor Row starter world cannot be deleted.", "warn", true);
      return;
    }
    const worldId = world.id;
    const worldName = world.name;
    void this.ctx.ui
      .showConfirm({
        title: "Delete current world",
        message: `Delete ${worldName}? This removes all of its locations and interiors, clears its embedding cache, and detaches every chat using it. This cannot be undone.`,
        variant: "danger",
        confirmLabel: "Delete world",
      })
      .then((result) => {
        if (!result.confirmed) return;
        this.sendMutation({ type: "delete_world", worldId });
      });
  }

  private openGenerateLocation(): void {
    const snapshot = this.snapshot;
    if (!snapshot || !snapshot.bound) {
      this.notify("Attach a world before generating a location.", "warn", true);
      return;
    }
    this.sheets.openGenerationBrief({
      title: "Generate location",
      label: "Describe the new place",
      loadDraft: (query) =>
        this.fetchDraftBrief(
          "location",
          undefined,
          undefined,
          query?.placeType as LocationPlaceType | undefined,
          query?.scaleHint as LocationScaleHint | undefined,
        ),
      draftSourceLabel: "this map and chat",
      placeholder: LOCATION_PLACEHOLDERS.auto!,
      submitLabel: "Generate location",
      hint: "This adds one new place to the current map and creates its first interior. Name it, say what happens there, and mention any rooms it must have. Public venues and open parks use the place-type and scale hints; leave Auto to infer them from the brief.",
      examples: LOCATION_BRIEF_EXAMPLES,
      placeTypeSelect: {
        label: "Place type",
        options: LOCATION_PLACE_TYPE_OPTIONS,
        defaultValue: "auto",
        examplesByValue: LOCATION_EXAMPLES_BY_PLACE_TYPE,
        placeholderByValue: LOCATION_PLACEHOLDERS,
      },
      scaleSelect: {
        label: "Scale hint",
        options: LOCATION_SCALE_OPTIONS,
        defaultValue: "auto",
      },
      loadStatus: () => this.fetchLoreStatus(),
      loadPreview: (query) =>
        this.fetchLorePreview(
          "location",
          query.brief,
          query.excludedLoreIds,
          query.includedBookIds,
        ),
      setBookSelection: (bookId, selected) =>
        this.setLoreBookSelection(bookId, selected),
      onSubmit: (input) => {
        this.sendMutation({
          type: "generate_location",
          brief: input.brief,
          ...(input.placeType ? { placeType: input.placeType } : {}),
          ...(input.scaleHint ? { scaleHint: input.scaleHint } : {}),
          includeLore: input.includeLore,
          excludedLoreIds: input.excludedLoreIds,
          includedLoreBookIds: input.includedBookIds,
        });
      },
    });
  }

  private quickGenerateInterior(locationId: string): void {
    const snapshot = this.snapshot;
    const location = snapshot?.world?.locations.find(
      (candidate) => candidate.id === locationId,
    );
    if (!snapshot || !location) return;
    if (!snapshot.bound) {
      this.notify("Attach a world before generating an interior.", "warn", true);
      return;
    }
    if (location.slotId && snapshot.variants[location.slotId]) {
      this.enterLocation(locationId);
      return;
    }
    if (!isQuickInteriorEligible(location)) {
      // Public anchors, landmark/large/multi-floor places must never be
      // silently quick-generated into a 1-floor box. Open the resolved sheet
      // so the user can confirm or adjust scale/size.
      this.openGenerateInterior(locationId);
      return;
    }
    this.pendingInteriorLocationId = locationId;
    this.sendMutation({
      type: "generate_interior",
      locationId,
      sizeTier: "quick",
    });
  }

  private handleDeleteVariant(): void {
    const active = this.activeVariant();
    if (!active || this.view !== "interior") {
      this.notify("Open an interior first.", "warn", true);
      return;
    }
    const location = this.snapshot?.world?.locations.find(
      (candidate) => candidate.slotId === active.slotId,
    );
    void this.ctx.ui
      .showConfirm({
        title: "Delete layout",
        message: `Archive and remove "${active.variant.name}" from ${
          location?.name ?? "this place"
        }? The old layout is saved to the slot archive first; the rest of the map is untouched.`,
        variant: "danger",
        confirmLabel: "Delete layout",
      })
      .then((result) => {
        if (!result.confirmed) return;
        this.sendMutation({
          type: "delete_variant",
          slotId: active.slotId,
          variantId: active.variant.id,
        });
      });
  }

  private openGenerateInterior(locationId: string): void {
    const snapshot = this.snapshot;
    const location = snapshot?.world?.locations.find(
      (candidate) => candidate.id === locationId,
    );
    if (!snapshot || !location) return;
    if (!snapshot.bound) {
      this.notify("Attach a world before generating an interior.", "warn", true);
      return;
    }
    this.sheets.openGenerationBrief({
      title: `Generate interior for ${location.name}`,
      label: `What is inside ${location.name}?`,
      loadDraft: (query) =>
        this.fetchDraftBrief(
          "interior",
          location.id,
          undefined,
          query?.placeType as LocationPlaceType | undefined,
          query?.scaleHint as LocationScaleHint | undefined,
          query?.sizeTier as "quick" | "standard" | "landmark" | undefined,
        ),
      draftSourceLabel: "this place and chat",
      placeholder:
        "A believable interior for this place: entrance, a few rooms, and the details that make it feel lived in…",
      submitLabel: "Generate interior",
      hint: `This creates the first interior for ${location.name} on the existing map. It does not add a new place. The resolved program is authoritative and always shown live below.`,
      examples: interiorBriefExamples(location),
      placeTypeSelect: {
        label: "Place type",
        options: INTERIOR_PLACE_TYPE_OPTIONS,
        defaultValue: "auto",
      },
      scaleSelect: {
        label: "Scale hint",
        options: LOCATION_SCALE_OPTIONS,
        defaultValue: "auto",
      },
      sizeSelect: {
        label: "Scale / size",
        options: INTERIOR_SIZE_OPTIONS,
        defaultValue: "auto",
      },
      resolvedSummary: (query) =>
        this.fetchInteriorProgramPreview(location.id, query),
      loadStatus: () => this.fetchLoreStatus(),
      loadPreview: (query) =>
        this.fetchLorePreview(
          "variant",
          query.brief,
          query.excludedLoreIds,
          query.includedBookIds,
        ),
      setBookSelection: (bookId, selected) =>
        this.setLoreBookSelection(bookId, selected),
      onSubmit: (input) => {
        this.pendingInteriorLocationId = location.id;
        this.sendMutation({
          type: "generate_interior",
          locationId: location.id,
          brief: input.brief,
          ...(input.placeType && input.placeType !== "auto"
            ? { placeType: input.placeType }
            : {}),
          ...(input.scaleHint && input.scaleHint !== "auto"
            ? { scaleHint: input.scaleHint }
            : {}),
          ...(input.sizeTier && input.sizeTier !== "auto"
            ? { sizeTier: input.sizeTier }
            : {}),
          includeLore: input.includeLore,
          excludedLoreIds: input.excludedLoreIds,
          includedLoreBookIds: input.includedBookIds,
        });
      },
    });
  }

  private openGenerateVariant(): void {
    const slotId = this.activeSlotId;
    if (!slotId) {
      this.notify("Open an interior first.", "warn", true);
      return;
    }
    const location = this.snapshot?.world?.locations.find(
      (candidate) => candidate.slotId === slotId,
    );
    this.sheets.openGenerationBrief({
      title: "Generate variant",
      label: "Describe the new layout",
      loadDraft: (query) =>
        this.fetchDraftBrief(
          "variant",
          location?.id,
          slotId,
          query?.placeType as LocationPlaceType | undefined,
          query?.scaleHint as LocationScaleHint | undefined,
          query?.sizeTier as "quick" | "standard" | "landmark" | undefined,
        ),
      draftSourceLabel: "this place and chat",
      placeholder: "A two-floor renovation with a narrow stair and a study above the kitchen…",
      submitLabel: "Generate variant",
      hint: "This builds another layout for the current location and swaps this chat to it. The resolved program is authoritative; an existing broken layout is never treated as a floor/room target.",
      examples: VARIANT_BRIEF_EXAMPLES,
      ...(location
        ? {
            placeTypeSelect: {
              label: "Place type",
              options: INTERIOR_PLACE_TYPE_OPTIONS,
              defaultValue: "auto",
            },
            scaleSelect: {
              label: "Scale hint",
              options: LOCATION_SCALE_OPTIONS,
              defaultValue: "auto",
            },
            sizeSelect: {
              label: "Scale / size",
              options: INTERIOR_SIZE_OPTIONS,
              defaultValue: "auto",
            },
            resolvedSummary: (query: {
              brief: string;
              placeType?: string;
              scaleHint?: string;
              sizeTier?: string;
            }) => this.fetchInteriorProgramPreview(location.id, query),
          }
        : {}),
      loadStatus: () => this.fetchLoreStatus(),
      loadPreview: (query) =>
        this.fetchLorePreview(
          "variant",
          query.brief,
          query.excludedLoreIds,
          query.includedBookIds,
        ),
      setBookSelection: (bookId, selected) =>
        this.setLoreBookSelection(bookId, selected),
      onSubmit: (input) => {
        this.sendMutation({
          type: "generate_variant",
          slotId,
          brief: input.brief,
          ...(input.placeType && input.placeType !== "auto"
            ? { placeType: input.placeType }
            : {}),
          ...(input.scaleHint && input.scaleHint !== "auto"
            ? { scaleHint: input.scaleHint }
            : {}),
          ...(input.sizeTier && input.sizeTier !== "auto"
            ? { sizeTier: input.sizeTier }
            : {}),
          includeLore: input.includeLore,
          excludedLoreIds: input.excludedLoreIds,
          includedLoreBookIds: input.includedBookIds,
        });
      },
    });
  }

  private openReworkInterior(
    initial?: { slotId: string; scope: InteriorReworkScope; prompt: string },
  ): void {
    const snapshot = this.snapshot;
    const slotId = initial?.slotId ?? this.activeSlotId;
    const variant = slotId ? snapshot?.variants[slotId] : undefined;
    if (!snapshot || !variant || !slotId || this.view !== "interior") {
      this.notify("Open an interior first.", "warn", true);
      return;
    }
    const floors: Array<{ z: number | null; label: string }> = [
      {
        z: null,
        label: `Whole building · ${variant.floors.length} floor${
          variant.floors.length === 1 ? "" : "s"
        } · ${variant.rooms.length} room${variant.rooms.length === 1 ? "" : "s"}`,
      },
      ...[...variant.floors]
        .sort((a, b) => a.z - b.z)
        .map((floor) => {
          const count = variant.rooms.filter(
            (room) => (room.floor ?? 0) === floor.z,
          ).length;
          return {
            z: floor.z,
            label: `${floorPillLabel(floor.z)} · ${floor.name} · ${count} room${
              count === 1 ? "" : "s"
            }`,
          };
        }),
    ];
    this.sheets.openReworkBrief({
      floors,
      initialScope: initial?.scope,
      initialPrompt: initial?.prompt,
      placeholder:
        "Optional: e.g. connect the pantry to the kitchen, add more seating, give the study a desk and shelves, move the study to the top floor…",
      hint: "Existing rooms keep their names, roles and floors. The report proposes improvements to connections, room sizes, furniture, layout and access logic. A room moves to another floor only when your instruction explicitly asks for it.",
      onSubmit: (input) => {
        void this.previewRework(slotId, input.scope, input.prompt);
      },
    });
  }

  private async previewRework(
    slotId: string,
    scope: InteriorReworkScope,
    prompt: string,
  ): Promise<void> {
    try {
      const report = await this.sendReworkRequest({
        slotId,
        scope,
        prompt,
      });
      this.openReworkReportSheet(report);
    } catch (error) {
      this.notify(
        error instanceof Error
          ? error.message
          : "The rework report could not be prepared.",
        "error",
        true,
      );
    }
  }

  private openReworkReportSheet(report: InteriorReworkReport): void {
    this.sheets.openReworkReport({
      report,
      onApply: (approved) => {
        this.sendMutation({
          type: "apply_interior_rework",
          slotId: approved.slotId,
          reportId: approved.id,
        });
      },
      onEdit: (previous) => {
        const scope: InteriorReworkScope =
          previous.scope.kind === "floor" &&
          typeof previous.scope.floor === "number"
            ? { kind: "floor", floor: previous.scope.floor }
            : { kind: "building" };
        this.openReworkInterior({
          slotId: previous.slotId,
          scope,
          prompt: previous.prompt,
        });
      },
    });
  }

  private openDuplicateVariant(): void {
    const active = this.activeVariant();
    if (!active || this.view !== "interior") {
      this.notify("Open an interior first.", "warn", true);
      return;
    }
    this.sheets.openDuplicateVariant(
      `${active.variant.name} (Copy)`,
      (input) => {
        this.sendMutation({
          type: "duplicate_variant",
          slotId: active.slotId,
          sourceVariantId: active.variant.id,
          label: input.label,
          switchToCopy: input.switchToCopy,
        });
      },
    );
  }

  private openCopyVariant(): void {
    const snapshot = this.snapshot;
    const active = this.activeVariant();
    if (!snapshot || !active || this.view !== "interior") {
      this.notify("Open an interior first.", "warn", true);
      return;
    }
    this.sheets.openCopyVariant(
      snapshot.worlds,
      snapshot.worldId,
      active.variant.name,
      (input) => {
        this.sendMutation({
          type: "copy_variant",
          slotId: active.slotId,
          sourceVariantId: active.variant.id,
          targetWorldId: input.targetWorldId,
          ...(input.targetSlotId ? { targetSlotId: input.targetSlotId } : {}),
          label: input.label,
        });
      },
    );
  }

  private toggleLayoutMode(): void {
    if (this.view !== "interior") {
      this.notify("Open an interior first.", "warn", true);
      return;
    }
    if (this.mapMode !== "build") {
      this.notify("Switch to Build mode to move rooms.", "warn", true);
      return;
    }
    this.layoutMode = !this.layoutMode;
    if (this.layoutMode) {
      this.reparentMode = false;
      this.shell.buttons.move.dataset.active = "false";
      this.notify(
        "Move Rooms: drag a room floor or header to nudge its grid offset. Release to save; doors and anchors follow.",
        "info",
        false,
      );
    } else {
      this.cancelRoomDrag();
      this.notify("Move Rooms off.", "info", false);
    }
    this.updateChrome();
    this.requestRender();
  }

  private removeSelectedLink(): void {
    const snapshot = this.snapshot;
    const active = this.activeVariant();
    const selection = this.selection;
    if (
      !snapshot ||
      !active ||
      !selection ||
      (selection.kind !== "door" && selection.kind !== "stair")
    ) {
      this.notify("Select a door or stair link first.", "info", false);
      return;
    }
    const linkKind = selection.kind;
    const linkId = selection.id;
    this.selection = null;
    this.updateChrome();
    this.sendMutation({
      type: "remove_link",
      slotId: active.slotId,
      variantId: active.variant.id,
      linkKind,
      linkId,
    });
  }

  private openLinkPopover(
    hit: Extract<IsoHit, { kind: "door" | "stair" }>,
    point: { x: number; y: number },
  ): void {
    const variant = this.activeVariant()?.variant;
    if (!variant) return;
    const name =
      hit.kind === "door"
        ? (() => {
            const door = variant.doors.find((candidate) => candidate.id === hit.id);
            if (!door) return "Door";
            const a = variant.rooms.find((room) => room.id === door.aRoomId)?.name ?? door.aRoomId;
            const b = variant.rooms.find((room) => room.id === door.bRoomId)?.name ?? door.bRoomId;
            return `Door · ${a} ↔ ${b}`;
          })()
        : (() => {
            const stair = variant.stairs.find((candidate) => candidate.id === hit.id);
            if (!stair) return "Stair";
            const a = variant.rooms.find((room) => room.id === stair.fromRoomId)?.name ?? stair.fromRoomId;
            const b = variant.rooms.find((room) => room.id === stair.toRoomId)?.name ?? stair.toRoomId;
            return `${stair.kind} · ${a} ⇄ ${b}`;
          })();
    this.popovers.open({
      x: point.x,
      y: point.y,
      title: name,
      items: [],
      actions: [
        {
          label: "Remove link",
          danger: true,
          onClick: () => this.removeSelectedLink(),
        },
      ],
      note: "Removing a link only edits this variant blueprint; historical journals are unchanged.",
    });
  }

  private updateFloorBar(variant: VariantDef | undefined, interior: boolean): void {
    const layout = this.interiorLayout;
    const bar = this.shell.floorBar;
    if (!interior || !variant || !layout) {
      bar.hidden = true;
      bar.replaceChildren();
      this.floorBarKey = "";
      return;
    }
    bar.hidden = false;
    const stairsKey = variant.stairs
      .map((stair) => `${stair.id}:${stair.fromRoomId}>${stair.toRoomId}`)
      .join(",");
    const key = [
      variant.id,
      layout.floors.map((floor) => floor.z).join(","),
      this.activeZ,
      this.floorMode,
      this.interiorMode,
      this.viewAngle,
      this.labelsMode,
      stairsKey,
    ].join("|");
    if (key === this.floorBarKey) return;
    this.floorBarKey = key;
    bar.replaceChildren();
    const group = (label: string): HTMLElement => {
      const element = document.createElement("div");
      element.className = "sm-floor-group";
      element.setAttribute("role", "group");
      element.setAttribute("aria-label", label);
      return element;
    };
    const floorGroup = group("Floor");
    for (const floor of layout.floors) {
      const pill = document.createElement("button");
      pill.type = "button";
      pill.className = "sm-pill";
      pill.textContent = floorPillLabel(floor.z);
      pill.title = floor.name;
      pill.dataset.floor = String(floor.z);
      pill.dataset.active = floor.z === this.activeZ ? "true" : "false";
      pill.setAttribute("aria-pressed", floor.z === this.activeZ ? "true" : "false");
      pill.addEventListener("click", () => {
        this.setActiveFloor(floor.z);
      });
      floorGroup.appendChild(pill);
    }
    bar.appendChild(floorGroup);
    // 2D Plan | Iso view switch, persisted across sessions.
    const viewGroup = group("View");
    for (const mode of ["plan", "iso"] as const) {
      const viewButton = document.createElement("button");
      viewButton.type = "button";
      viewButton.className = "sm-pill";
      viewButton.textContent = mode === "plan" ? "2D Plan" : "Iso";
      viewButton.dataset.active = this.interiorMode === mode ? "true" : "false";
      viewButton.setAttribute("aria-pressed", this.interiorMode === mode ? "true" : "false");
      viewButton.title =
        mode === "plan"
          ? "Show the architectural floorplan (V)."
          : "Show the cutaway isometric view (V).";
      viewButton.addEventListener("click", () => {
        this.setInteriorMode(mode);
      });
      viewGroup.appendChild(viewButton);
    }
    if (this.interiorMode === "iso") {
      const angleButton = document.createElement("button");
      angleButton.type = "button";
      angleButton.className = "sm-pill";
      angleButton.textContent = viewAngleLabel(this.viewAngle);
      angleButton.title =
        "Rotate the isometric view 90°: Front (SE) ↔ Left (SW) (R).";
      angleButton.addEventListener("click", () => this.flipViewAngle());
      viewGroup.appendChild(angleButton);
    }
    bar.appendChild(viewGroup);
    if (this.interiorMode === "iso") {
      const stackGroup = group("Floor display");
      const stackButton = document.createElement("button");
      stackButton.type = "button";
      stackButton.className = "sm-pill";
      stackButton.textContent = this.floorMode === "stacked" ? "Stacked" : "Single";
      stackButton.dataset.active = this.floorMode === "stacked" ? "true" : "false";
      stackButton.setAttribute(
        "aria-pressed",
        this.floorMode === "stacked" ? "true" : "false",
      );
      stackButton.title =
        this.floorMode === "stacked"
          ? "Show all floors (up to four) and dim the inactive ones."
          : "Show only the active floor.";
      stackButton.addEventListener("click", () => {
        this.floorMode = this.floorMode === "stacked" ? "single" : "stacked";
        this.floorBarKey = "";
        this.updateFloorBar(variant, true);
        this.requestRender();
      });
      stackGroup.appendChild(stackButton);
      bar.appendChild(stackGroup);
    }
    const labelsGroup = group("Room labels");
    const labelsButton = document.createElement("button");
    labelsButton.type = "button";
    labelsButton.className = "sm-pill";
    const labelsState =
      this.labelsMode === "auto" ? "Auto" : this.labelsMode === "all" ? "All" : "Off";
    labelsButton.textContent = `Labels: ${labelsState}`;
    labelsButton.setAttribute(
      "aria-label",
      `Labels: ${labelsState} — click to cycle`,
    );
    labelsButton.title = "Room labels: Auto → All → Off (L).";
    labelsButton.addEventListener("click", () => this.cycleLabelsMode());
    labelsGroup.appendChild(labelsButton);
    bar.appendChild(labelsGroup);
    const stairGroup = group("Stairs");
    for (const stair of variant.stairs) {
      const from = variant.rooms.find((room) => room.id === stair.fromRoomId);
      const to = variant.rooms.find((room) => room.id === stair.toRoomId);
      if (!from || !to) continue;
      const fromFloor = from.floor ?? 0;
      const toFloor = to.floor ?? 0;
      const destination = this.activeZ === fromFloor ? toFloor : fromFloor;
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "sm-pill";
      // Short chip text keeps a narrow drawer readable; the full room pair
      // stays in the tooltip.
      const kind =
        stair.kind === "stairs"
          ? "Stairs"
          : stair.kind === "ladder"
            ? "Ladder"
            : stair.kind === "elevator"
              ? "Elevator"
              : "Trapdoor";
      chip.textContent = `${kind} ${destination > this.activeZ ? "↑" : "↓"} ${floorPillLabel(destination)}`;
      chip.title = `${from.name} ⇄ ${to.name}`;
      chip.addEventListener("click", () => {
        this.setActiveFloor(destination);
      });
      stairGroup.appendChild(chip);
    }
    if (stairGroup.childElementCount > 0) {
      bar.appendChild(stairGroup);
    }
  }

  private setButtonEnabled(name: DrawerButtonName, enabled: boolean): void {
    this.shell.buttons[name].disabled = !enabled;
  }

  private setActiveFloor(z: number, pauseFollow = true): void {
    if (z === this.activeZ) return;
    if (pauseFollow) this.pauseFollowFromManual();
    this.activeZ = z;
    this.selection = null;
    this.reparentMode = false;
    this.shell.buttons.move.dataset.active = "false";
    this.floorBarKey = "";
    this.updateChrome();
    this.requestRender();
  }

  private notify(
    message: string,
    level: "info" | "ok" | "warn" | "error" = "info",
    toast = false,
  ): void {
    this.shell.setStatus(message, level);
    if (toast) {
      this.shell.showToast(message, level);
    }
  }

  // -------------------------------------------------------------------------
  // Controls
  // -------------------------------------------------------------------------

  private bindControls(): void {
    const click = (name: DrawerButtonName, handler: () => void) => {
      this.shell.buttons[name].addEventListener("click", handler);
    };
    click("backToMap", () => this.backToMacro());
    click("addInterior", () => {
      const locationId = this.activeLocationId;
      if (locationId) this.openGenerateInterior(locationId);
    });
    click("goHere", () => {
      const locationId = this.activeLocationId;
      if (locationId) this.goHere(locationId);
      else this.notify("Open a place first, then choose Go here.", "warn", true);
    });
    click("deleteVariant", () => this.handleDeleteVariant());
    this.shell.generating.cancel.addEventListener("click", () => {
      this.sendMutation({ type: "cancel_generation" });
      this.notify("Cancelling the generation; the map will not change.", "info");
    });
    click("addRoom", () => this.openAddRoomForm());
    click("addAnchor", () => this.openAddAnchorForm());
    click("linkDoor", () => this.openLinkDoorForm());
    click("move", () => this.toggleReparentMode());
    click("renameDelete", () => this.openRenameDeleteForm());
    click("promote", () => this.handleTierToggle());
    click("undoSwap", () => this.handleUndoSwap());
    click("syncNow", () => this.handleSyncNow());
    click("demo", () => this.handleDemoToggle());
    click("zoomIn", () => this.zoomBy(1.2));
    click("zoomOut", () => this.zoomBy(1 / 1.2));
    click("resetView", () => this.fitCurrentView());
    click("settings", () => void this.toggleSettings());
    click("generateWorld", () => this.openGenerateWorld());
    click("deleteWorld", () => this.handleDeleteWorld());
    click("generateLocation", () => this.openGenerateLocation());
    click("generateVariant", () => this.openGenerateVariant());
    click("rework", () => this.openReworkInterior());
    click("duplicateVariant", () => this.openDuplicateVariant());
    click("copyVariant", () => this.openCopyVariant());
    click("layout", () => this.toggleLayoutMode());
    click("removeLink", () => this.removeSelectedLink());
    click("display", () => this.toggleFloatButton());
    this.shell.status.setAttribute("role", "button");
    this.shell.status.tabIndex = 0;
    this.shell.status.title = "Open the last sync readout.";
    this.shell.status.addEventListener("click", () => this.openSyncStatus());
    this.shell.status.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        this.openSyncStatus();
      }
    });

    this.shell.variantSelect.addEventListener("change", () => {
      const slotId = this.activeSlotId;
      const snapshot = this.snapshot;
      if (!slotId || !snapshot) return;
      const variantId = this.shell.variantSelect.value;
      if (!variantId || variantId === snapshot.state.activeVariants[slotId]) return;
      this.sendMutation({ type: "switch_variant", slotId, variantId });
    });
    this.bindMoreMenu();
  }

  private activeVariant(): { slotId: string; variant: VariantDef } | null {
    const snapshot = this.snapshot;
    const slotId = this.activeSlotId;
    if (!snapshot || !slotId) return null;
    const variant = snapshot.variants[slotId];
    return variant ? { slotId, variant } : null;
  }

  private selectedRoomId(): string | null {
    const snapshot = this.snapshot;
    const variant = this.activeVariant()?.variant;
    if (!snapshot || !variant || !this.selection) return null;
    if (this.selection.kind === "room") return this.selection.id;
    if (this.selection.kind === "anchor") {
      return variant.anchors.find((anchor) => anchor.id === this.selection?.id)?.roomId ?? null;
    }
    return snapshot.state.entities[this.selection.id]?.roomId ?? null;
  }

  private openAddRoomForm(): void {
    const active = this.activeVariant();
    if (!active || this.view !== "interior") {
      this.notify("Open a location first.", "warn", true);
      return;
    }
    this.sheets.openAddRoom(active.variant.rooms, (input) => {
      this.sendMutation({
        type: "add_room",
        slotId: active.slotId,
        variantId: active.variant.id,
        input,
      });
    });
  }

  private openAddAnchorForm(): void {
    const active = this.activeVariant();
    if (!active || this.view !== "interior") {
      this.notify("Open a location first.", "warn", true);
      return;
    }
    const defaultRoom =
      this.selectedRoomId() ?? active.variant.rooms.find((room) => room.role === "entry")?.id ?? null;
    this.sheets.openAddAnchor(active.variant.rooms, defaultRoom, (input) => {
      this.sendMutation({
        type: "add_anchor",
        slotId: active.slotId,
        variantId: active.variant.id,
        input,
      });
    });
  }

  private openLinkDoorForm(): void {
    const active = this.activeVariant();
    if (!active || this.view !== "interior") {
      this.notify("Open a location first.", "warn", true);
      return;
    }
    this.sheets.openLinkDoor(active.variant.rooms, (input) => {
      this.sendMutation({
        type: "link_door",
        slotId: active.slotId,
        variantId: active.variant.id,
        input,
      });
    });
  }

  private toggleReparentMode(): void {
    if (this.view !== "interior") {
      this.notify("Open a location first.", "warn", true);
      return;
    }
    if (this.mapMode !== "build") {
      this.notify("Switch to Build mode to move characters.", "warn", true);
      return;
    }
    this.reparentMode = !this.reparentMode;
    this.shell.buttons.move.dataset.active = this.reparentMode ? "true" : "false";
    if (this.reparentMode) {
      this.notify(
        "Move mode: drag a token onto a room, anchor, or character; click a token for the full move form.",
        "info",
        false,
      );
    } else {
      this.drag = null;
      this.notify("Move mode off.", "info", false);
    }
  }

  private openRenameDeleteForm(): void {
    const snapshot = this.snapshot;
    const selection = this.selection;
    if (!snapshot || !selection) {
      this.notify("Select a room, anchor, or token first.", "warn", true);
      return;
    }
    const active = this.activeVariant();
    if (!active) {
      this.notify("Open a location first.", "warn", true);
      return;
    }
    if (selection.kind === "entity") {
      const entity = snapshot.state.entities[selection.id];
      if (!entity) return;
      const target: TargetRef = { kind: "entity", id: entity.id };
      this.sheets.openRenameDelete(
        `entity ${entity.name}`,
        entity.name,
        (name) => {
          this.sendMutation({ type: "rename", target, name });
        },
        () => {
          void this.ctx.ui
            .showConfirm({
              title: "Delete entity",
              message: `Delete ${entity.name}? Any children will be promoted to the room root.`,
              variant: "danger",
              confirmLabel: "Delete",
            })
            .then((result) => {
              if (!result.confirmed) return;
              this.selection = null;
              this.sendMutation({ type: "delete", target });
            });
        },
      );
      return;
    }
    if (selection.kind === "room") {
      const room = active.variant.rooms.find((candidate) => candidate.id === selection.id);
      if (!room) return;
      const target: TargetRef = { kind: "room", id: room.id };
      const linkedDoors = active.variant.doors.filter(
        (door) => door.aRoomId === room.id || door.bRoomId === room.id,
      ).length;
      const linkedStairs = active.variant.stairs.filter(
        (stair) => stair.fromRoomId === room.id || stair.toRoomId === room.id,
      ).length;
      const unlinkLinks = linkedDoors > 0 || linkedStairs > 0;
      const unlinkText = [
        linkedDoors > 0 ? `${linkedDoors} door(s)` : "",
        linkedStairs > 0 ? `${linkedStairs} stair link(s)` : "",
      ]
        .filter(Boolean)
        .join(" and ");
      this.sheets.openRenameDelete(
        `room ${room.name}`,
        room.name,
        (name) => {
          this.sendMutation({ type: "rename", target, name });
        },
        () => {
          void this.ctx.ui
            .showConfirm({
              title: "Delete room",
              message: unlinkLinks
                ? `Delete ${room.name} & unlink ${unlinkText}? Anchors and occupants must still be moved first.`
                : `Delete ${room.name}? Anchors, doors, stairs, and occupants must be removed first.`,
              variant: "danger",
              confirmLabel: unlinkLinks ? "Delete & unlink" : "Delete",
            })
            .then((result) => {
              if (!result.confirmed) return;
              this.sendMutation({
                type: "delete",
                target,
                ...(unlinkLinks ? { unlinkLinks: true } : {}),
              });
            });
        },
      );
      return;
    }
    const anchor = active.variant.anchors.find((candidate) => candidate.id === selection.id);
    if (!anchor) return;
    const target: TargetRef = { kind: "anchor", id: anchor.id };
    this.sheets.openRenameDelete(
      `anchor ${anchor.label}`,
      anchor.label,
      (name) => {
        this.sendMutation({ type: "rename", target, name });
      },
      () => {
        void this.ctx.ui
          .showConfirm({
            title: "Delete anchor",
            message: `Delete ${anchor.label}? Move entities off it first.`,
            variant: "danger",
            confirmLabel: "Delete",
          })
          .then((result) => {
            if (!result.confirmed) return;
            this.sendMutation({ type: "delete", target });
          });
      },
    );
  }

  private handleTierToggle(): void {
    const snapshot = this.snapshot;
    const selection = this.selection;
    if (!snapshot || selection?.kind !== "entity") {
      this.notify("Select a token first.", "warn", true);
      return;
    }
    const entity = snapshot.state.entities[selection.id];
    if (!entity) return;
    const tier: EntityTier =
      entity.tier === "main_ensemble" ? "supporting_npc" : "main_ensemble";
    this.sendMutation({ type: "set_tier", entityId: entity.id, tier });
  }

  private handleUndoSwap(): void {
    if (!this.snapshot?.journal.canUndoSwap) {
      this.notify("There is no active variant swap to undo.", "info", false);
      return;
    }
    this.sendMutation({ type: "undo_swap" });
  }

  private handleSyncNow(dryRun = false): void {
    this.sendMutation({ type: "sync_now", force: true, ...(dryRun ? { dryRun: true } : {}) });
  }

  private handleDemoToggle(): void {
    const activeChat = this.ctx.getActiveChat().chatId;
    const current = this.snapshot?.viewMode;
    if (current === "demo") {
      if (!activeChat) {
        this.demoRequested = false;
        this.notify("No active chat is open. Open a chat to switch back.", "warn", true);
        return;
      }
      this.demoRequested = false;
    } else {
      this.demoRequested = true;
    }
    this.requestState();
  }

  private backToMacro(
    options: { pauseFollow?: boolean; transition?: boolean } = {},
  ): void {
    if (this.view === "macro") return;
    if (options.pauseFollow !== false) this.pauseFollowFromManual();
    this.stopWheelMomentum();
    const apply = () => {
      this.view = "macro";
      // Keep the last location id so the macro map can highlight it as active.
      this.selection = null;
      this.hoverIso = null;
      this.reparentMode = false;
      this.inspectedRoomId = null;
      this.drag = null;
      this.pan = null;
      this.viewSwitchedAt = performance.now();
      this.popovers.close();
      this.sheets.close(false);
      this.updateChrome();
      this.requestRender();
    };
    if (options.transition !== false) this.runTransition("view", apply);
    else apply();
  }

  private enterLocation(
    locationId: string,
    options: { pauseFollow?: boolean; transition?: boolean; floor?: number } = {},
  ): void {
    const snapshot = this.snapshot;
    if (!snapshot?.world) return;
    const location = snapshot.world.locations.find((candidate) => candidate.id === locationId);
    if (!location) return;
    if (!location.slotId) {
      // One click builds a quick interior; "Customize interior…" keeps the
      // brief sheet for users who want to steer it.
      if (options.pauseFollow !== false) this.pauseFollowFromManual();
      this.quickGenerateInterior(location.id);
      return;
    }
    const slotId = location.slotId;
    const variant = snapshot.variants[slotId];
    if (!variant) {
      if (options.pauseFollow !== false) this.pauseFollowFromManual();
      this.quickGenerateInterior(location.id);
      return;
    }
    if (options.pauseFollow !== false) this.pauseFollowFromManual();
    const apply = () => {
      this.activeLocationId = location.id;
      this.activeSlotId = slotId;
      this.activeVariantId = variant.id;
      const layout = layoutVariant(variant);
      this.interiorLayout = layout;
      this.interiorVariantSignature = JSON.stringify(variant);
      this.interiorVariantId = variant.id;
      this.interiorSlotId = variant.slotId;
      this.fitInteriorCamera(
        layout,
        this.shell.stage.getBoundingClientRect().width,
        this.shell.stage.getBoundingClientRect().height,
      );
      this.activeZ =
        options.floor ?? this.chooseInitialFloor(layout, snapshot.state, variant.slotId);
      this.floorMode = "stacked";
      this.view = "interior";
      this.selection = null;
      this.hoverIso = null;
      this.reparentMode = false;
      this.inspectedRoomId = null;
      this.viewSwitchedAt = performance.now();
      this.popovers.close();
      this.sheets.close(false);
      this.floorBarKey = "";
      this.markVisited(location.id);
      this.updateChrome();
      this.requestRender();
    };
    if (options.transition !== false) this.runTransition("view", apply);
    else apply();
  }

  private enterPendingInterior(): void {
    const locationId = this.pendingInteriorLocationId;
    if (!locationId) return;
    const snapshot = this.snapshot;
    const location = snapshot?.world?.locations.find(
      (candidate) => candidate.id === locationId,
    );
    if (!snapshot || !location?.slotId || !snapshot.variants[location.slotId]) {
      this.pendingInteriorLocationId = null;
      return;
    }
    this.pendingInteriorLocationId = null;
    this.enterLocation(locationId, { pauseFollow: false, transition: true });
  }

  // -------------------------------------------------------------------------
  // Canvas interaction
  // -------------------------------------------------------------------------

  private pointerPosition(event: PointerEvent | WheelEvent | MouseEvent): { x: number; y: number } {
    const rect = this.shell.stage.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  /** Fingers need a wider target than a mouse cursor. */
  private hitSlack(): number {
    return this.pointerType === "touch" ? 12 : 0;
  }

  private hitMacroAt(point: { x: number; y: number }): MacroHit | null {
    const slack = this.hitSlack();
    let bestParcel: MacroHit | null = null;
    let bestParcelArea = Infinity;
    let bestMarker: MacroHit | null = null;
    let bestMarkerDistance = Infinity;
    let bestRoad: MacroHit | null = null;
    let bestRoadDistance = Infinity;
    for (const hit of this.macroHits) {
      if (hit.kind === "location" && hit.points && hit.points.length >= 3) {
        if (!pointInPolygon(point, hit.points)) continue;
        const area = polygonArea(hit.points);
        if (area < bestParcelArea) {
          bestParcelArea = area;
          bestParcel = hit;
        }
        continue;
      }
      const distance = Math.hypot(point.x - hit.x, point.y - hit.y);
      if (hit.kind === "location") {
        if (distance <= hit.radius + slack && distance < bestMarkerDistance) {
          bestMarker = hit;
          bestMarkerDistance = distance;
        }
      } else if (hit.kind === "road") {
        if (!macroRoadHitContains(hit, point)) continue;
        if (distance < bestRoadDistance) {
          bestRoad = hit;
          bestRoadDistance = distance;
        }
      }
    }
    return bestParcel ?? bestMarker ?? bestRoad;
  }

  private hitIsoAt(point: { x: number; y: number }): IsoHit | null {
    return hitAtPoint(this.isoHits, point, this.hitSlack());
  }

  private hitRoomAt(point: { x: number; y: number }): IsoHit | null {
    return hitAtPoint(
      this.isoHits.filter((hit) => hit.kind === "room"),
      point,
    );
  }

  private clearHover(): void {
    const changed =
      this.hoverMacroId !== null ||
      this.hoverMacroRoadId !== null ||
      this.hoverIso !== null;
    this.hoverMacroId = null;
    this.hoverMacroRoadId = null;
    this.hoverIso = null;
    this.liveUi.setTip(null);
    if (changed) this.requestRender();
  }

  private updateHover(point: { x: number; y: number }): void {
    if (this.view === "macro") {
      const hit = this.hitMacroAt(point);
      const nextLocation = hit?.kind === "location" ? hit.id : null;
      const nextRoad = hit?.kind === "road" ? hit.id : null;
      if (nextLocation !== this.hoverMacroId || nextRoad !== this.hoverMacroRoadId) {
        this.hoverMacroId = nextLocation;
        this.hoverMacroRoadId = nextRoad;
        this.requestRender();
      }
      this.shell.canvas.style.cursor = hit ? "pointer" : "grab";
      this.liveUi.setTip(
        hit?.kind === "location" ? this.macroTip(hit.id) : null,
        point.x,
        point.y,
      );
      return;
    }
    const hit = this.hitIsoAt(point);
    if (hitKey(hit) !== hitKey(this.hoverIso)) {
      this.hoverIso = hit;
      this.requestRender();
    }
    this.shell.canvas.style.cursor =
      this.layoutMode && hit?.kind === "room"
        ? "move"
        : this.reparentMode && hit?.kind === "entity"
          ? "grab"
          : hit
            ? "pointer"
            : "grab";
    const inspectOpen = this.mapMode === "play" && this.inspectedRoomId !== null;
    this.liveUi.setTip(inspectOpen ? null : this.interiorTip(hit), point.x, point.y);
  }

  private macroTip(locationId: string): TipContent | null {
    const snapshot = this.snapshot;
    if (!snapshot?.world) return null;
    const location = snapshot.world.locations.find(
      (candidate) => candidate.id === locationId,
    );
    if (!location) return null;
    const state = this.pinStates[locationId];
    const lines: string[] = [];
    const occupants = locationOccupants(snapshot, locationId).map((entity) => entity.name);
    lines.push(occupants.length > 0 ? `Here: ${occupants.join(", ")}` : "No one here");
    const trail = this.follow.trail[this.follow.trail.length - 1];
    if (trail) {
      lines.push(`Last move: ${trail.entityName} → ${trail.toLocationName}`);
    }
    const formatted = formatMoveTrace(readLastMoveTrace(snapshot));
    if (formatted) lines.push(`Why? ${formatted}`);
    const transit = this.primaryTransit();
    if (
      transit &&
      (transit.fromLocationId === locationId || transit.toLocationId === locationId)
    ) {
      lines.push("In transit");
    }
    return {
      title: location.name,
      subtitle: `${location.category.replace(/_/g, " ")} · ${state?.label ?? "Place"}`,
      lines,
    };
  }

  private interiorTip(hit: IsoHit | null): TipContent | null {
    const snapshot = this.snapshot;
    const active = this.activeVariant();
    if (!snapshot || !active || !hit) return null;
    const variant = active.variant;
    const snapshotTrace = readLastMoveTrace(snapshot);
    const trail = this.follow.trail[this.follow.trail.length - 1];
    const lastMove = trail
      ? `Last move: ${trail.entityName} → ${trail.toLocationName}${
          trail.toRoomName ? ` · ${trail.toRoomName}` : ""
        }`
      : null;
    const why = (trace: ReturnType<typeof readLastMoveTrace>): string | null => {
      const formatted = formatMoveTrace(trace);
      if (!formatted) return null;
      return `Why? ${formatted}${trace?.reason ? ` · ${traceReasonLabel(trace.reason)}` : ""}`;
    };
    if (hit.kind === "room") {
      const room = variant.rooms.find((candidate) => candidate.id === hit.id);
      if (!room) return null;
      const floorName = variant.floors.find(
        (floor) => floor.z === (room.floor ?? 0),
      )?.name;
      const occupants = roomOccupants(snapshot, variant.slotId, room.id).map(
        (entity) => entity.name,
      );
      const lines = [
        occupants.length > 0 ? `Here: ${occupants.join(", ")}` : "No one here",
      ];
      if (lastMove) lines.push(lastMove);
      const whyLine = why(snapshotTrace);
      if (whyLine) lines.push(whyLine);
      return {
        title: room.name,
        subtitle: `${floorStackLabel(room.floor ?? 0, floorName)} · ${room.role}`,
        lines,
      };
    }
    if (hit.kind === "entity") {
      const entity = snapshot.state.entities[hit.id];
      if (!entity) return null;
      const room = roomForEntity(variant, snapshot, entity);
      const lines = [
        room
          ? `${room.name}${roomOccupants(snapshot, variant.slotId, room.id).length > 1 ? ` · ${roomOccupants(snapshot, variant.slotId, room.id).length} here` : ""}`
          : `${locationNameFor(snapshot, entity.locationId) ?? "On the map"}`,
      ];
      if (lastMove) lines.push(lastMove);
      const whyLine = why(readEntityTrace(entity) ?? snapshotTrace);
      if (whyLine) lines.push(whyLine);
      return {
        title: entity.name,
        subtitle: `${entity.kind}${entity.muted ? " · quiet" : ""}`,
        lines,
      };
    }
    if (hit.kind === "anchor") {
      const anchor = variant.anchors.find((candidate) => candidate.id === hit.id);
      if (!anchor) return null;
      const room = variant.rooms.find((candidate) => candidate.id === anchor.roomId);
      const occupants = room
        ? roomOccupants(snapshot, variant.slotId, room.id).map((entity) => entity.name)
        : [];
      const lines =
        occupants.length > 0
          ? [`Here: ${occupants.join(", ")}`]
          : ["Quiet for now"];
      if (lastMove) lines.push(lastMove);
      const whyLine = why(snapshotTrace);
      if (whyLine) lines.push(whyLine);
      return {
        title: anchor.label,
        subtitle: `${room?.name ?? "Room"} · ${anchor.semanticTag}`,
        lines,
      };
    }
    return null;
  }

  private bindCanvas(): void {
    const canvas = this.shell.canvas;
    canvas.style.cursor = "grab";
    canvas.addEventListener("pointerdown", this.onPointerDown);
    canvas.addEventListener("pointermove", this.onPointerMove);
    canvas.addEventListener("pointerup", this.onPointerUp);
    canvas.addEventListener("pointercancel", this.onPointerCancel);
    canvas.addEventListener("pointerleave", this.onPointerLeave);
    canvas.addEventListener("wheel", this.onWheel, { passive: false });
    canvas.addEventListener("contextmenu", this.onContextMenu);
    canvas.addEventListener("dblclick", this.onDoubleClick);
    this.cleanup.push(() => {
      canvas.removeEventListener("pointerdown", this.onPointerDown);
      canvas.removeEventListener("pointermove", this.onPointerMove);
      canvas.removeEventListener("pointerup", this.onPointerUp);
      canvas.removeEventListener("pointercancel", this.onPointerCancel);
      canvas.removeEventListener("pointerleave", this.onPointerLeave);
      canvas.removeEventListener("wheel", this.onWheel);
      canvas.removeEventListener("contextmenu", this.onContextMenu);
      canvas.removeEventListener("dblclick", this.onDoubleClick);
    });
  }

  /** A long press on a tablet must not open the browser context menu. */
  private readonly onContextMenu = (event: MouseEvent): void => {
    if (this.pointerType === "touch" || this.activePointers.size > 0) {
      event.preventDefault();
      return;
    }
    if (this.view !== "macro") return;
    const point = this.pointerPosition(event);
    const hit = this.hitMacroAt(point);
    if (hit?.kind !== "location") return;
    const location = this.snapshot?.world?.locations.find(
      (candidate) => candidate.id === hit.id,
    );
    if (!location) return;
    event.preventDefault();
    const actions = [
      {
        label: "Open interior",
        id: "openPinInterior",
        onClick: () => this.enterLocation(location.id),
      },
      {
        label: "Go here",
        id: "goHerePin",
        onClick: () => this.goHere(location.id),
      },
    ];
    if (location.slotId && this.mapMode === "build") {
      actions.push({
        label: "Customize interior brief…",
        id: "customizePinInterior",
        onClick: () => this.openGenerateInterior(location.id),
      });
    }
    this.popovers.open({
      x: point.x,
      y: point.y,
      title: location.name,
      items: [
        {
          name: location.name,
          meta: location.slotId
            ? "Mapped interior · Go here prefills the chat composer"
            : "No interior yet · Go here queues one without a model call",
          actions,
        },
      ],
      note: "Go here only fills the chat composer; it never sends a message.",
    });
  };

  /** Double-click a room, anchor or token to focus it (and inspect in Play). */
  private readonly onDoubleClick = (event: MouseEvent): void => {
    if (!this.visible) return;
    if (performance.now() - this.viewSwitchedAt < 450) return;
    const point = this.pointerPosition(event);
    if (this.view === "interior") {
      const hit = this.hitIsoAt(point);
      const snapshot = this.snapshot;
      const active = this.activeVariant();
      if (!hit || !snapshot || !active) return;
      let roomId: string | null = null;
      if (hit.kind === "room") roomId = hit.id;
      else if (hit.kind === "anchor") {
        roomId = active.variant.anchors.find((anchor) => anchor.id === hit.id)?.roomId ?? null;
      } else if (hit.kind === "entity") {
        const entity = snapshot.state.entities[hit.id];
        roomId = entity ? roomForEntity(active.variant, snapshot, entity)?.id ?? null : null;
      }
      if (!roomId) return;
      event.preventDefault();
      this.pauseFollowFromManual();
      this.focusInteriorRoom(roomId, { inspect: this.mapMode === "play" });
      return;
    }
    const hit = this.hitMacroAt(point);
    if (hit?.kind !== "location") return;
    event.preventDefault();
    this.pauseFollowFromManual();
    this.panMacroTo(hit.id);
  };

  private readonly onWheel = (event: WheelEvent): void => {
    event.preventDefault();
    const point = this.pointerPosition(event);
    const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 400 : 1;
    const dx = event.deltaX * scale;
    const dy = event.deltaY * scale;
    if (event.ctrlKey) {
      // Browser trackpad pinch arrives as ctrl+wheel.
      this.pauseFollowFromManual();
      this.stopWheelMomentum();
      this.zoomBy(Math.exp(-dy * 0.009), point);
      return;
    }
    const trackpadPan =
      Math.abs(dx) > 0.5 || (Math.abs(dy) < 40 && Math.abs(dx) < 40);
    if (trackpadPan) {
      this.pauseFollowFromManual();
      let panX = dx;
      let panY = dy;
      if (event.shiftKey && Math.abs(dx) < 0.5) {
        panX = dy;
        panY = 0;
      }
      this.panViewBy(panX, panY);
      this.wheelMomentum.vx = panX * 0.55;
      this.wheelMomentum.vy = panY * 0.55;
      this.wheelMomentum.lastWheelAt = performance.now();
      this.scheduleWheelMomentum();
      return;
    }
    this.pauseFollowFromManual();
    this.stopWheelMomentum();
    this.zoomBy(Math.exp(-dy * 0.0015), point);
  };

  private readonly onPointerLeave = (): void => {
    this.pointer = null;
    if (!this.pan && !this.drag) this.clearHover();
  };

  private readonly onPointerDown = (event: PointerEvent): void => {
    if (event.button !== 0 && event.button !== 1) return;
    event.preventDefault();
    const point = this.pointerPosition(event);
    this.pointer = point;
    this.pointerType = event.pointerType || "mouse";
    this.liveUi.setTip(null);
    this.activePointers.set(event.pointerId, { x: point.x, y: point.y });
    if (this.activePointers.size >= 2) {
      // Second finger: a pinch owns the gesture from here.
      this.beginPinch();
      return;
    }
    this.gestureConsumed = false;
    this.popovers.close();
    this.sheets.close(false);
    try {
      this.shell.canvas.setPointerCapture(event.pointerId);
    } catch {
      // Older browsers may not support pointer capture on a canvas.
    }
    if (this.view === "interior" && this.mapMode === "build" && this.layoutMode && event.button === 0) {
      // Only a bare room surface starts a room drag; door, stair, entity and
      // anchor hits keep their normal click behaviour (door-state cycling).
      const hit = this.hitIsoAt(point);
      const active = this.activeVariant();
      if (hit?.kind === "room" && active) {
        const placement = this.interiorLayout?.rooms.find(
          (candidate) => candidate.room.id === hit.id,
        );
        this.roomDrag = {
          pointerId: event.pointerId,
          roomId: hit.id,
          startX: point.x,
          startY: point.y,
          baseX: placement?.room.manualLayoutOffset?.x ?? 0,
          baseY: placement?.room.manualLayoutOffset?.y ?? 0,
          offsetX: placement?.room.manualLayoutOffset?.x ?? 0,
          offsetY: placement?.room.manualLayoutOffset?.y ?? 0,
          moved: false,
        };
        this.setSelection({ kind: "room", id: hit.id });
        this.shell.canvas.style.cursor = "grabbing";
        return;
      }
    }
    if (this.view === "interior" && this.mapMode === "build" && this.reparentMode && event.button === 0) {
      const hit = this.hitIsoAt(point);
      if (hit?.kind === "entity") {
        const snapshot = this.snapshot;
        const entity = snapshot?.state.entities[hit.id];
        if (entity && entity.tier === "main_ensemble") {
          this.drag = {
            pointerId: event.pointerId,
            entityId: hit.id,
            startX: point.x,
            startY: point.y,
            fromX: hit.x,
            fromY: hit.y,
            toX: point.x,
            toY: point.y,
            moved: false,
          };
          this.hoverIso = hit;
          this.shell.canvas.style.cursor = "grabbing";
          this.requestRender();
          return;
        }
      }
    }
    this.pan = {
      pointerId: event.pointerId,
      startX: point.x,
      startY: point.y,
      startedAt: performance.now(),
      moved: false,
      mode: this.view,
      cameraX: this.view === "macro" ? this.macroCamera.x : this.interiorCamera.x,
      cameraY: this.view === "macro" ? this.macroCamera.y : this.interiorCamera.y,
    };
    this.shell.canvas.style.cursor = "grabbing";
  };

  private readonly onPointerMove = (event: PointerEvent): void => {
    const point = this.pointerPosition(event);
    this.pointer = point;
    this.pointerType = event.pointerType || this.pointerType;
    if (this.activePointers.has(event.pointerId)) {
      this.activePointers.set(event.pointerId, { x: point.x, y: point.y });
    }
    if (this.pinch && this.activePointers.size >= 2) {
      this.applyPinch();
      return;
    }
    if (this.roomDrag && event.pointerId === this.roomDrag.pointerId) {
      const drag = this.roomDrag;
      if (
        !drag.moved &&
        Math.hypot(point.x - drag.startX, point.y - drag.startY) > 3
      ) {
        drag.moved = true;
        this.pauseFollowFromManual();
        this.clearHover();
      }
      if (drag.moved && this.interiorLayout) {
        const rect = this.shell.stage.getBoundingClientRect();
        const fit = this.interiorFitScale(this.interiorLayout, rect.width, rect.height);
        const scale = Math.max(0.0001, fit * this.interiorCamera.zoom);
        const dx = (point.x - drag.startX) / scale;
        const dy = (point.y - drag.startY) / scale;
        const gridX = this.interiorMode === "plan"
          ? Math.round(dx)
          : Math.round((dx / ISO_COS + dy / ISO_SIN) / 2);
        const gridY = this.interiorMode === "plan"
          ? Math.round(dy)
          : Math.round((dy / ISO_SIN - dx / ISO_COS) / 2);
        drag.offsetX = clamp(drag.baseX + gridX, -64, 64);
        drag.offsetY = clamp(drag.baseY + gridY, -64, 64);
        this.applyLayoutPreview(drag.roomId, drag.offsetX, drag.offsetY);
      }
      this.requestRender();
      return;
    }
    if (this.drag && event.pointerId === this.drag.pointerId) {
      this.drag.toX = point.x;
      this.drag.toY = point.y;
      if (!this.drag.moved && Math.hypot(point.x - this.drag.startX, point.y - this.drag.startY) > 3) {
        this.drag.moved = true;
        this.pauseFollowFromManual();
        this.clearHover();
      }
      this.requestRender();
      return;
    }
    if (this.pan && event.pointerId === this.pan.pointerId) {
      const dx = point.x - this.pan.startX;
      const dy = point.y - this.pan.startY;
      if (!this.pan.moved && Math.hypot(dx, dy) > 3) {
        this.pan.moved = true;
        this.pauseFollowFromManual();
        this.clearHover();
        this.shell.canvas.style.cursor = "grabbing";
      }
      if (!this.pan.moved) return;
      const rect = this.shell.stage.getBoundingClientRect();
      if (this.pan.mode === "macro") {
        const fit = macroFitScale(rect.width, rect.height, this.snapshot?.world);
        this.macroCamera.x = this.pan.cameraX - dx / (fit * this.macroCamera.zoom * MACRO_CACHE_W);
        this.macroCamera.y = this.pan.cameraY - dy / (fit * this.macroCamera.zoom * MACRO_CACHE_H);
        this.clampMacroCamera(rect.width, rect.height);
      } else if (this.interiorLayout) {
        const fit = this.interiorFitScale(this.interiorLayout, rect.width, rect.height);
        this.interiorCamera.x = this.pan.cameraX - dx / (fit * this.interiorCamera.zoom);
        this.interiorCamera.y = this.pan.cameraY - dy / (fit * this.interiorCamera.zoom);
        this.clampInteriorCamera();
      }
      this.requestRender();
      return;
    }
    this.updateHover(point);
  };

  private releaseCapture(pointerId: number): void {
    try {
      if (this.shell.canvas.hasPointerCapture(pointerId)) {
        this.shell.canvas.releasePointerCapture(pointerId);
      }
    } catch {
      // Pointer capture is best-effort.
    }
  }

  private readonly onPointerUp = (event: PointerEvent): void => {
    const point = this.pointerPosition(event);
    this.pointer = point;
    this.activePointers.delete(event.pointerId);
    if (this.pinch) {
      this.pinch = null;
      this.gestureConsumed = this.activePointers.size > 0;
      this.releaseCapture(event.pointerId);
      if (!this.gestureConsumed) this.updateHover(point);
      return;
    }
    if (this.gestureConsumed) {
      this.releaseCapture(event.pointerId);
      if (this.activePointers.size === 0) this.gestureConsumed = false;
      return;
    }
    if (this.roomDrag && event.pointerId === this.roomDrag.pointerId) {
      const drag = this.roomDrag;
      this.roomDrag = null;
      this.releaseCapture(event.pointerId);
      this.shell.canvas.style.cursor = "move";
      const changed =
        drag.offsetX !== drag.baseX || drag.offsetY !== drag.baseY;
      if (drag.moved && changed) {
        const active = this.activeVariant();
        if (active) {
          // Keep the preview visible until the backend snapshot lands.
          this.sendMutation({
            type: "update_room_offset",
            slotId: active.slotId,
            variantId: active.variant.id,
            roomId: drag.roomId,
            offset: { x: drag.offsetX, y: drag.offsetY },
          });
        }
      } else {
        this.restoreLayoutPreview();
      }
      this.updateHover(point);
      return;
    }
    if (this.drag && event.pointerId === this.drag.pointerId) {
      const drag = this.drag;
      this.drag = null;
      this.releaseCapture(event.pointerId);
      this.shell.canvas.style.cursor = "grab";
      if (drag.moved) {
        this.handleDrop(drag.entityId, point);
      } else if (this.reparentMode) {
        this.setSelection({ kind: "entity", id: drag.entityId });
        this.openMoveForm(drag.entityId);
      } else {
        this.setSelection({ kind: "entity", id: drag.entityId });
      }
      this.updateHover(point);
      return;
    }
    if (this.pan && event.pointerId === this.pan.pointerId) {
      const pan = this.pan;
      this.pan = null;
      this.releaseCapture(event.pointerId);
      this.shell.canvas.style.cursor = "grab";
      // A tap acts immediately. Requiring a second tap made the map feel dead
      // on a tablet; the movement threshold below already separates a tap from
      // a pan, and a slow press that never moves still counts as a tap.
      if (!pan.moved && performance.now() - pan.startedAt < 700) {
        if (event.pointerType === "touch") {
          if (this.view === "macro") {
            const macroHit = this.hitMacroAt(point);
            if (macroHit?.kind === "location") {
              if (this.hoverMacroId === macroHit.id) {
                // Second tap on the pin's card opens it.
                this.handleClick(point);
              } else {
                // First tap opens the pin inspector; a culled label still has
                // its full name here because marker hits are always emitted.
                this.hoverMacroId = macroHit.id;
                this.liveUi.setTip(this.macroTip(macroHit.id), point.x, point.y);
                this.requestRender();
              }
              this.updateHover(point);
              return;
            }
          }
          const hit = this.hitIsoAt(point);
          if (hit) {
            this.hoverIso = hit;
            if (hit.kind === "room") this.peekTouch(hit, point);
            this.requestRender();
          }
        }
        this.handleClick(point);
      }
      this.updateHover(point);
    }
  };

  private readonly onPointerCancel = (event: PointerEvent): void => {
    this.activePointers.delete(event.pointerId);
    if (this.activePointers.size < 2) this.pinch = null;
    if (this.activePointers.size === 0) this.gestureConsumed = false;
    this.cancelPointerGesture();
  };

  /** Start a two-finger gesture from the current pointer pair. */
  private beginPinch(): void {
    this.cancelPointerGesture();
    this.pauseFollowFromManual();
    this.stopWheelMomentum();
    const [a, b] = [...this.activePointers.values()];
    if (!a || !b) return;
    const midX = (a.x + b.x) / 2;
    const midY = (a.y + b.y) / 2;
    const distance = Math.hypot(a.x - b.x, a.y - b.y) || 1;
    this.pinch = {
      startDistance: distance,
      startMidX: midX,
      startMidY: midY,
      zoom: this.view === "macro" ? this.macroCamera.zoom : this.interiorCamera.zoom,
      cameraX: this.view === "macro" ? this.macroCamera.x : this.interiorCamera.x,
      cameraY: this.view === "macro" ? this.macroCamera.y : this.interiorCamera.y,
      view: this.view,
    };
    this.gestureConsumed = true;
    this.clearHover();
  }

  /** Pinch zoom anchored on the finger midpoint, with two-finger panning. */
  private applyPinch(): void {
    const pinch = this.pinch;
    if (!pinch) return;
    const [a, b] = [...this.activePointers.values()];
    if (!a || !b) return;
    const rect = this.shell.stage.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return;
    const distance = Math.hypot(a.x - b.x, a.y - b.y) || 1;
    const midX = (a.x + b.x) / 2;
    const midY = (a.y + b.y) / 2;
    const factor = distance / pinch.startDistance;
    if (pinch.view === "macro") {
      const fit = macroFitScale(rect.width, rect.height, this.snapshot?.world);
      const startZoom = pinch.zoom;
      const nextZoom = clamp(startZoom * factor, MACRO_MIN_ZOOM, MACRO_MAX_ZOOM);
      const anchorX =
        pinch.cameraX +
        (pinch.startMidX - rect.width / 2) / (fit * startZoom * MACRO_CACHE_W);
      const anchorY =
        pinch.cameraY +
        (pinch.startMidY - rect.height / 2) / (fit * startZoom * MACRO_CACHE_H);
      this.macroCamera.zoom = nextZoom;
      this.macroCamera.x =
        anchorX - (midX - rect.width / 2) / (fit * nextZoom * MACRO_CACHE_W);
      this.macroCamera.y =
        anchorY - (midY - rect.height / 2) / (fit * nextZoom * MACRO_CACHE_H);
      this.clampMacroCamera(rect.width, rect.height);
    } else if (this.interiorLayout) {
      const fit = this.interiorFitScale(this.interiorLayout, rect.width, rect.height);
      const startZoom = pinch.zoom;
      const nextZoom = clamp(startZoom * factor, ISO_MIN_ZOOM, ISO_MAX_ZOOM);
      const anchorX =
        pinch.cameraX + (pinch.startMidX - rect.width / 2) / (fit * startZoom);
      const anchorY =
        pinch.cameraY + (pinch.startMidY - rect.height / 2) / (fit * startZoom);
      this.interiorCamera.zoom = nextZoom;
      this.interiorCamera.x = anchorX - (midX - rect.width / 2) / (fit * nextZoom);
      this.interiorCamera.y = anchorY - (midY - rect.height / 2) / (fit * nextZoom);
      this.clampInteriorCamera();
    }
    this.requestRender();
  }

  private cancelPointerGesture(): void {
    const hadRoomDrag = this.roomDrag !== null;
    if (this.drag) {
      this.releaseCapture(this.drag.pointerId);
      this.drag = null;
    }
    if (this.pan) {
      this.releaseCapture(this.pan.pointerId);
      this.pan = null;
    }
    if (this.roomDrag) {
      this.releaseCapture(this.roomDrag.pointerId);
      this.roomDrag = null;
    }
    if (this.shell.canvas) this.shell.canvas.style.cursor = "grab";
    if (hadRoomDrag) this.restoreLayoutPreview();
  }

  private applyLayoutPreview(roomId: string, x: number, y: number): void {
    const snapshot = this.snapshot;
    const slotId = this.activeSlotId;
    const variant = slotId ? snapshot?.variants[slotId] : undefined;
    if (!snapshot || !slotId || !variant) return;
    const preview = structuredClone(variant);
    const room = preview.rooms.find((candidate) => candidate.id === roomId);
    if (!room) return;
    if (x === 0 && y === 0) delete room.manualLayoutOffset;
    else room.manualLayoutOffset = { x, y };
    this.layoutPreviewVariant = preview;
    this.interiorLayout = layoutVariant(preview);
    // Force the next real snapshot (or cancel) to rebuild from the source.
    this.interiorVariantSignature = JSON.stringify(preview);
    this.interiorVariantId = preview.id;
    this.interiorSlotId = preview.slotId;
  }

  private restoreLayoutPreview(): void {
    this.layoutPreviewVariant = null;
    const snapshot = this.snapshot;
    const slotId = this.activeSlotId;
    const variant = slotId ? snapshot?.variants[slotId] : undefined;
    if (snapshot && slotId && variant) {
      this.syncInteriorVariant(snapshot, variant);
      this.floorBarKey = "";
      this.updateChrome();
    }
    this.requestRender();
  }

  private cancelRoomDrag(): void {
    if (!this.roomDrag) return;
    this.releaseCapture(this.roomDrag.pointerId);
    this.roomDrag = null;
    this.restoreLayoutPreview();
  }

  private peekTouch(hit: IsoHit, point: { x: number; y: number }): void {
    if (this.view !== "interior" || hit.kind !== "room") return;
    const snapshot = this.snapshot;
    const variant = this.activeVariant()?.variant;
    if (!snapshot || !variant) return;
    const room = variant.rooms.find((candidate) => candidate.id === hit.id);
    if (!room) return;
    const occupants = Object.values(snapshot.state.entities).filter(
      (entity) =>
        !entity.archived &&
        entity.slotId === variant.slotId &&
        entity.roomId === room.id,
    );
    this.popovers.open({
      x: point.x,
      y: point.y,
      title: `${room.name}${occupants.length ? ` · ${occupants.length}` : ""}`,
      items: occupants.slice(0, 8).map((entity) => ({
        name: entity.name,
        meta: `${entity.tier === "main_ensemble" ? "main" : "supporting"} · ${entity.relation?.replace(/_/g, " ") ?? "in room"}`,
      })),
      note:
        occupants.length === 0
          ? "No one is in this room. Tap the room to select it, or tap empty space to dismiss."
          : "Tap a marker to select it; tap empty space to dismiss.",
    });
  }

  private handleClick(point: { x: number; y: number }): void {
    if (this.view === "macro") {
      const hit = this.hitMacroAt(point);
      if (hit?.kind === "location") this.enterLocation(hit.id);
      return;
    }
    const hit = this.hitIsoAt(point);
    if (!hit) {
      this.setSelection(null);
      this.closeInspect();
      return;
    }
    if (hit.kind === "entity") {
      this.setSelection({ kind: "entity", id: hit.id });
      return;
    }
    if (hit.kind === "anchor") {
      if (this.mapMode === "play") {
        const anchor = this.activeVariant()?.variant.anchors.find(
          (candidate) => candidate.id === hit.id,
        );
        if (anchor) {
          this.setSelection({ kind: "room", id: anchor.roomId });
          this.openRoomInspect(anchor.roomId);
        }
        return;
      }
      this.setSelection({ kind: "anchor", id: hit.id });
      this.openAnchorInspector(hit.id, point);
      return;
    }
    if (hit.kind === "room") {
      this.setSelection({ kind: "room", id: hit.id });
      if (this.mapMode === "play") this.openRoomInspect(hit.id);
      return;
    }
    if (hit.kind === "door") {
      const variant = this.activeVariant()?.variant;
      if (hit.id.startsWith("__front__")) {
        this.backToMacro();
        return;
      }
      const door = variant?.doors.find((candidate) => candidate.id === hit.id);
      if (this.mapMode === "play") {
        // In Play, exits live on the room card; only the front door is a
        // direct navigation shortcut back to town.
        if (!door) return;
        if (door.exterior || door.bRoomId === "__exterior__") this.backToMacro();
        return;
      }
      if (this.layoutMode && door) {
        this.cycleDoorState(door.id, door);
        return;
      }
      if (!door) {
        this.setSelection({ kind: "door", id: hit.id });
        this.popovers.open({
          x: point.x,
          y: point.y,
          title: "Inferred route",
          items: [],
          note: "This circulation door is inferred for readability; it is not stored in the saved blueprint and cannot be removed here.",
        });
        return;
      }
      if (door?.exterior) {
        this.backToMacro();
        return;
      }
      this.setSelection({ kind: "door", id: hit.id });
      this.openLinkPopover(hit, point);
      return;
    }
    if (hit.kind === "stair") {
      this.setSelection({ kind: "stair", id: hit.id });
      const variant = this.activeVariant()?.variant;
      const stair = variant?.stairs.find((candidate) => candidate.id === hit.id);
      const from = variant?.rooms.find((room) => room.id === stair?.fromRoomId);
      const to = variant?.rooms.find((room) => room.id === stair?.toRoomId);
      if (from && to) {
        const fromFloor = from.floor ?? 0;
        const toFloor = to.floor ?? 0;
        const destination =
          this.activeZ === fromFloor ? { roomId: to.id, floor: toFloor } : { roomId: from.id, floor: fromFloor };
        if (this.mapMode === "play") {
          this.pauseFollowFromManual();
          this.focusInteriorRoom(destination.roomId, {
            inspect: true,
            floor: destination.floor,
          });
        } else {
          this.setActiveFloor(destination.floor);
        }
      }
      return;
    }
    if (hit.kind === "stackChip") {
      this.openStackPopover(hit, point);
      return;
    }
    this.openSupportPopover(hit, point);
  }

  private setSelection(selection: IsoSelection | null): void {
    if (selectionKey(selection) === selectionKey(this.selection)) return;
    this.selection = selection;
    this.updateChrome();
    this.requestRender();
  }

  // -------------------------------------------------------------------------
  // Popovers and manual actions
  // -------------------------------------------------------------------------

  private parentDescription(
    snapshot: Snapshot,
    variant: VariantDef,
    entity: EntityDef,
  ): string {
    if (!entity.parentId) return "room root";
    const relation = entity.relation?.replace(/_/g, " ") ?? "in";
    const anchor = variant.anchors.find((candidate) => candidate.id === entity.parentId);
    if (anchor) return `${relation} ${anchor.label}`;
    const parent = snapshot.state.entities[entity.parentId];
    return parent ? `${relation} ${parent.name}` : `${relation} (missing parent)`;
  }

  private openStackPopover(
    hit: Extract<IsoHit, { kind: "stackChip" }>,
    point: { x: number; y: number },
  ): void {
    const snapshot = this.snapshot;
    const variant = this.activeVariant()?.variant;
    if (!snapshot || !variant) return;
    const items = hit.entityIds
      .map((id) => snapshot.state.entities[id])
      .filter((entity): entity is EntityDef => Boolean(entity))
      .map((entity) => ({
        name: entity.name,
        meta: `${entity.kind} · ${this.parentDescription(snapshot, variant, entity)}`,
        actions: [
          {
            label: "Select",
            onClick: () => this.setSelection({ kind: "entity", id: entity.id }),
          },
          {
            label: "Re-parent",
            onClick: () => this.openMoveForm(entity.id),
          },
        ],
      }));
    this.popovers.open({
      x: point.x,
      y: point.y,
      title: `Stacked entities (${items.length})`,
      items,
      note: "Every depth-4 entry is available here for selection or re-parenting.",
    });
  }

  private openSupportPopover(
    hit: Extract<IsoHit, { kind: "supportChip" }>,
    point: { x: number; y: number },
  ): void {
    const snapshot = this.snapshot;
    const variant = this.activeVariant()?.variant;
    if (!snapshot || !variant) return;
    const items = hit.entityIds
      .map((id) => snapshot.state.entities[id])
      .filter((entity): entity is EntityDef => Boolean(entity))
      .map((entity) => ({
        name: entity.name,
        meta: "supporting NPC · coarse tracking",
        actions: [
          {
            label: "Select",
            onClick: () => this.setSelection({ kind: "entity", id: entity.id }),
          },
          {
            label: "Promote",
            onClick: () => {
              this.sendMutation({
                type: "set_tier",
                entityId: entity.id,
                tier: "main_ensemble",
              });
            },
          },
        ],
      }));
    this.popovers.open({
      x: point.x,
      y: point.y,
      title: "Supporting NPCs",
      items,
      note: "Promoted NPCs gain full containment and can be re-parented. Archived NPCs are excluded.",
    });
  }

  private openRelationPicker(
    entityId: string,
    target: Extract<ReparentTargetRequest, { kind: "anchor" | "entity" }>,
    point: { x: number; y: number },
  ): void {
    const snapshot = this.snapshot;
    const variant = this.activeVariant()?.variant;
    if (!snapshot || !variant) return;
    const entity = snapshot.state.entities[entityId];
    if (!entity) return;
    const targetName =
      target.kind === "anchor"
        ? variant.anchors.find((anchor) => anchor.id === target.id)?.label ?? target.id
        : snapshot.state.entities[target.id]?.name ?? target.id;
    this.popovers.open({
      x: point.x,
      y: point.y,
      title: `Re-parent ${entity.name}`,
      items: [],
      note: `Choose how ${entity.name} relates to ${targetName}.`,
      actions: RELATION_ORDER.map((relation) => ({
        label: relation.replace(/_/g, " "),
        onClick: () => this.sendMove(entityId, target, relation),
      })),
    });
  }

  private handleDrop(entityId: string, point: { x: number; y: number }): void {
    const hit = this.hitIsoAt(point);
    if (!hit) return;
    if (hit.kind === "entity") {
      if (hit.id === entityId) return;
      this.openRelationPicker(entityId, { kind: "entity", id: hit.id }, point);
      return;
    }
    if (hit.kind === "anchor") {
      this.openRelationPicker(entityId, { kind: "anchor", id: hit.id }, point);
      return;
    }
    if (hit.kind === "room") {
      const slotId = this.activeSlotId;
      if (!slotId) return;
      this.sendMove(entityId, { kind: "room_root", slotId, roomId: hit.id });
    }
  }

  private sendMove(
    entityId: string,
    target: ReparentTargetRequest,
    relation?: Relation,
  ): void {
    this.reparentMode = false;
    this.shell.buttons.move.dataset.active = "false";
    this.focusEntityId = entityId;
    this.setSelection({ kind: "entity", id: entityId });
    this.captureMoveTrail(entityId, target, relation);
    this.sendMutation({
      type: "move_entity",
      entityId,
      target,
      ...(relation ? { relation } : {}),
    });
  }

  private captureMoveTrail(
    entityId: string,
    target: ReparentTargetRequest,
    relation?: Relation,
  ): void {
    const snapshot = this.snapshot;
    const active = this.activeVariant();
    const entity = snapshot?.state.entities[entityId];
    if (!snapshot || !active || !entity) return;
    const layout = this.interiorLayout;
    if (!layout) return;
    const before = this.entityWorldPosition(snapshot, active.variant, layout, entity);
    const m = /^anchor:(.+)$/.exec(target.kind === "anchor" ? `anchor:${target.id}` : target.kind === "entity" ? `entity:${target.id}` : "");
    void m;
    let targetWorld: { x: number; y: number; floor: number } | null = null;
    let targetLabel = "there";
    if (target.kind === "anchor") {
      const anchor = layout.anchors.find((candidate) => candidate.anchor.id === target.id);
      if (anchor) {
        targetWorld = { x: anchor.x, y: anchor.y, floor: anchor.floor };
        targetLabel = anchor.anchor.label;
      }
    } else if (target.kind === "entity") {
      const other = snapshot.state.entities[target.id];
      if (other) {
        targetWorld = this.entityWorldPosition(snapshot, active.variant, layout, other);
        targetLabel = other.name;
      }
    } else {
      const room = layout.rooms.find((candidate) => candidate.room.id === target.roomId);
      if (room) {
        targetWorld = { x: room.x + room.w / 2, y: room.y + room.h / 2, floor: room.floor };
        targetLabel = room.room.name;
      }
    }
    if (before && targetWorld) {
      this.pendingMoveTrail = {
        entityId,
        from: { x: before.x, y: before.y },
        floor: before.floor,
      };
    }
    const previousTarget: ReparentTargetRequest | null = entity.parentId
      ? active.variant.anchors.some((anchor) => anchor.id === entity.parentId)
        ? { kind: "anchor", id: entity.parentId }
        : snapshot.state.entities[entity.parentId]
          ? { kind: "entity", id: entity.parentId }
          : null
      : entity.roomId
        ? { kind: "room_root", slotId: entity.slotId ?? active.slotId, roomId: entity.roomId }
        : null;
    this.undoMove = previousTarget
      ? {
          entityId,
          target: previousTarget,
          ...(entity.relation ? { relation: entity.relation } : {}),
          label: `Moved ${entity.name} to ${targetLabel}`,
        }
      : null;
    void relation;
  }

  private entityWorldPosition(
    snapshot: Snapshot,
    variant: VariantDef,
    layout: IsoLayout,
    entity: EntityDef,
  ): { x: number; y: number; floor: number } | null {
    let current: EntityDef | undefined = entity;
    const seen = new Set<string>();
    while (current?.parentId && !seen.has(current.id)) {
      seen.add(current.id);
      const anchor = layout.anchors.find((candidate) => candidate.anchor.id === current!.parentId);
      if (anchor) return { x: anchor.x, y: anchor.y, floor: anchor.floor };
      const parent: EntityDef | undefined = snapshot.state.entities[current.parentId];
      if (!parent) break;
      current = parent;
    }
    const roomId = entity.roomId;
    const room = layout.rooms.find((candidate) => candidate.room.id === roomId);
    if (!room) return null;
    return { x: room.x + room.w / 2, y: room.y + room.h / 2, floor: room.floor };
    void variant;
  }

  private finishPendingMoveTrail(snapshot: Snapshot): void {
    const pending = this.pendingMoveTrail;
    if (!pending) return;
    this.pendingMoveTrail = null;
    const active = this.activeVariant();
    const entity = snapshot.state.entities[pending.entityId];
    const layout = this.interiorLayout;
    if (!active || !entity || !layout) return;
    const after = this.entityWorldPosition(snapshot, active.variant, layout, entity);
    if (!after) return;
    this.moveTrail = {
      from: pending.from,
      to: { x: after.x, y: after.y },
      floor: pending.floor,
      label: this.undoMove?.label,
    };
    if (this.undoMove) this.showUndoStrip(this.undoMove.label);
    this.requestRender();
  }

  private showUndoStrip(label: string): void {
    this.clearUndoStrip();
    const strip = document.createElement("div");
    strip.className = "sm-undo-strip";
    window.setTimeout(() => {
      if (this.undoStrip === strip) this.clearUndoStrip();
    }, 14000);
    strip.setAttribute("role", "status");
    const text = document.createElement("span");
    text.textContent = `${label} ·`;
    const undo = document.createElement("button");
    undo.type = "button";
    undo.className = "sm-link-button";
    undo.textContent = "Undo";
    undo.addEventListener("click", () => {
      const move = this.undoMove;
      this.undoMove = null;
      this.moveTrail = null;
      this.clearUndoStrip();
      if (!move) return;
      this.sendMutation({
        type: "move_entity",
        entityId: move.entityId,
        target: move.target,
        ...(move.relation ? { relation: move.relation } : {}),
      });
    });
    const dismiss = document.createElement("button");
    dismiss.type = "button";
    dismiss.className = "sm-link-button";
    dismiss.textContent = "Dismiss";
    dismiss.addEventListener("click", () => {
      this.moveTrail = null;
      this.clearUndoStrip();
      this.requestRender();
    });
    strip.append(text, undo, dismiss);
    this.shell.root.appendChild(strip);
    this.undoStrip = strip;
  }

  private clearUndoStrip(): void {
    this.undoStrip?.remove();
    this.undoStrip = null;
  }

  private cycleDoorState(doorId: string, door: DoorDef): void {
    const snapshot = this.snapshot;
    const active = this.activeVariant();
    if (!snapshot || !active) return;
    const order = ["open", "closed", "locked"] as const;
    const currentState = door.locked ? "locked" : door.state ?? "open";
    const current = (order as readonly string[]).includes(currentState) ? currentState : "open";
    const next = order[(order.indexOf(current as (typeof order)[number]) + 1) % order.length]!;
    this.setSelection({ kind: "door", id: doorId });
    this.sendMutation({
      type: "set_door_state",
      slotId: active.slotId,
      variantId: active.variant.id,
      doorId,
      state: next,
    });
  }

  private openAnchorInspector(anchorId: string, point: { x: number; y: number }): void {
    const variant = this.activeVariant()?.variant;
    const snapshot = this.snapshot;
    if (!variant || !snapshot) return;
    const anchor = variant.anchors.find((candidate) => candidate.id === anchorId);
    if (!anchor) return;
    const spec = inferFurnitureSpec(anchor);
    const contents = anchor.contents ?? [];
    const container = spec.container || anchor.contents !== undefined;
    if (!container) return;
    const writeContents = (next: string[]): void => {
      const active = this.activeVariant();
      if (!active) return;
      this.sendMutation({
        type: "set_anchor_contents",
        slotId: active.slotId,
        variantId: active.variant.id,
        anchorId,
        contents: next,
      });
    };
    const items: Array<{
      name: string;
      meta?: string;
      actions?: Array<{ label: string; danger?: boolean; onClick: () => void }>;
    }> = contents.map((entry, index) => ({
      name: entry,
      meta: spec.kind.replace(/_/g, " "),
      actions: [
        {
          label: "Remove",
          danger: true,
          onClick: () => writeContents(contents.filter((_, i) => i !== index)),
        },
      ],
    }));
    if (items.length === 0) {
      items.push({ name: "Empty", meta: "no items inside" });
    }
    this.popovers.open({
      x: point.x,
      y: point.y,
      title: `${anchor.label} · ${contents.length} ${contents.length === 1 ? "item" : "items"}`,
      items,
      actions: [
        {
          label: contents.length > 0 ? "Edit contents" : "Add contents",
          onClick: () => {
            const raw = window.prompt("Contents (comma separated)", contents.join(", "));
            if (raw === null) return;
            writeContents(
              raw
                .split(",")
                .map((entry) => entry.trim())
                .filter(Boolean),
            );
          },
        },
      ],
      note: "Contents persist on the variant and are ready for LumiBooks/RP tracking.",
    });
  }

  private openMoveForm(entityId: string): void {
    const snapshot = this.snapshot;
    const active = this.activeVariant();
    if (!snapshot || !active) return;
    const entity = snapshot.state.entities[entityId];
    if (!entity) return;
    if (entity.tier !== "main_ensemble") {
      this.notify("Promote the supporting NPC before re-parenting it.", "warn", true);
      return;
    }
    if (entity.slotId !== active.slotId) {
      this.notify("That entity is not in the current location slot.", "warn", true);
      return;
    }
    this.setSelection({ kind: "entity", id: entityId });
    const slotId = active.slotId;
    this.sheets.openMoveEntity(entity, active.variant, snapshot.state, slotId, (input: MoveEntityInput) => {
      this.sendMove(entityId, input.target, input.relation);
    });
  }


  private zoomBy(factor: number, anchor?: { x: number; y: number }): void {
    if (!this.snapshot) return;
    this.pauseFollowFromManual();
    this.stopCameraTween();
    const rect = this.shell.stage.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return;
    if (this.view === "macro") {
      const fit = macroFitScale(rect.width, rect.height, this.snapshot?.world);
      const oldZoom = this.macroCamera.zoom;
      const newZoom = clamp(oldZoom * factor, MACRO_MIN_ZOOM, MACRO_MAX_ZOOM);
      if (newZoom === oldZoom) return;
      const centerX = anchor?.x ?? rect.width / 2;
      const centerY = anchor?.y ?? rect.height / 2;
      const px =
        this.macroCamera.x * MACRO_CACHE_W + (centerX - rect.width / 2) / (fit * oldZoom);
      const py =
        this.macroCamera.y * MACRO_CACHE_H + (centerY - rect.height / 2) / (fit * oldZoom);
      this.macroCamera.x =
        px / MACRO_CACHE_W - (centerX - rect.width / 2) / (fit * newZoom) / MACRO_CACHE_W;
      this.macroCamera.y =
        py / MACRO_CACHE_H - (centerY - rect.height / 2) / (fit * newZoom) / MACRO_CACHE_H;
      this.macroCamera.zoom = newZoom;
      this.clampMacroCamera(rect.width, rect.height);
      this.requestRender();
      return;
    }
    const layout = this.interiorLayout;
    if (!layout) return;
    const fit = this.interiorFitScale(layout, rect.width, rect.height);
    const oldZoom = this.interiorCamera.zoom;
    const newZoom = clamp(oldZoom * factor, ISO_MIN_ZOOM, ISO_MAX_ZOOM);
    if (newZoom === oldZoom) return;
    const centerX = anchor?.x ?? rect.width / 2;
    const centerY = anchor?.y ?? rect.height / 2;
    const wx = this.interiorCamera.x + (centerX - rect.width / 2) / (fit * oldZoom);
    const wy = this.interiorCamera.y + (centerY - rect.height / 2) / (fit * oldZoom);
    this.interiorCamera.x = wx - (centerX - rect.width / 2) / (fit * newZoom);
    this.interiorCamera.y = wy - (centerY - rect.height / 2) / (fit * newZoom);
    this.interiorCamera.zoom = newZoom;
    this.clampInteriorCamera();
    this.requestRender();
  }

  private setInteriorMode(mode: InteriorMode): void {
    if (this.interiorMode === mode) return;
    this.interiorMode = mode;
    try {
      window.localStorage.setItem("spindle_map.viewmode.v1", mode);
    } catch {
      // Storage may be unavailable.
    }
    const layout = this.interiorLayout;
    if (layout) {
      const rect = this.shell.stage.getBoundingClientRect();
      this.fitInteriorCamera(layout, rect.width, rect.height);
    }
    this.floorBarKey = "";
    const active = this.activeVariant();
    if (active) this.updateFloorBar(active.variant, true);
    this.requestRender();
  }

  private flipViewAngle(): void {
    if (this.interiorMode !== "iso") return;
    this.viewAngle = nextViewAngle(this.viewAngle);
    // Refit after each 90° turn so the building stays framed in stacked mode.
    const layout = this.interiorLayout;
    if (layout) {
      const rect = this.shell.stage.getBoundingClientRect();
      this.fitInteriorCamera(layout, rect.width, rect.height);
    }
    this.floorBarKey = "";
    const active = this.activeVariant();
    if (active) this.updateFloorBar(active.variant, true);
    this.requestRender();
  }

  private cycleLabelsMode(): void {
    this.labelsMode =
      this.labelsMode === "auto" ? "all" : this.labelsMode === "all" ? "off" : "auto";
    try {
      window.localStorage.setItem("spindle_map.labels.v1", this.labelsMode);
    } catch {
      // Storage may be unavailable.
    }
    this.floorBarKey = "";
    const active = this.activeVariant();
    if (active) this.updateFloorBar(active.variant, true);
    this.requestRender();
  }

  private interiorFitScale(layout: IsoLayout, width: number, height: number): number {
    return this.interiorMode === "plan"
      ? planFitScale(layout, width, height)
      : isoFitScale(layout, width, height, this.floorMode, this.viewAngle);
  }

  private fitInteriorCamera(layout: IsoLayout, width: number, height: number): void {
    if (this.interiorMode === "plan") {
      this.interiorCamera = fitPlanCamera(layout, width, height);
      return;
    }
    this.interiorCamera = fitIsoCamera(layout, width, height, this.viewAngle, this.floorMode);
  }

  private fitCurrentView(): void {
    if (!this.snapshot) return;
    this.pauseFollowFromManual();
    this.stopCameraTween();
    if (this.view === "macro") {
      this.macroCamera = { x: 0.5, y: 0.5, zoom: 1 };
      this.requestRender();
      return;
    }
    if (this.interiorLayout) {
      const rect = this.shell.stage.getBoundingClientRect();
      this.fitInteriorCamera(this.interiorLayout, rect.width, rect.height);
      this.requestRender();
    }
  }

  private clampMacroCamera(width: number, height: number): void {
    const fit = macroFitScale(width, height, this.snapshot?.world);
    const halfW = width / 2 / (fit * this.macroCamera.zoom * MACRO_CACHE_W);
    const halfH = height / 2 / (fit * this.macroCamera.zoom * MACRO_CACHE_H);
    const minX = Math.min(0.5, halfW);
    const maxX = Math.max(0.5, 1 - halfW);
    const minY = Math.min(0.5, halfH);
    const maxY = Math.max(0.5, 1 - halfH);
    this.macroCamera.x = clamp(this.macroCamera.x, minX, maxX);
    this.macroCamera.y = clamp(this.macroCamera.y, minY, maxY);
  }

  private clampInteriorCamera(): void {
    const layout = this.interiorLayout;
    if (!layout) return;
    this.interiorCamera.x = clamp(
      this.interiorCamera.x,
      layout.bounds.minX,
      layout.bounds.maxX,
    );
    this.interiorCamera.y = clamp(
      this.interiorCamera.y,
      layout.bounds.minY,
      layout.bounds.maxY,
    );
  }

  // -------------------------------------------------------------------------
  // Host events
  // -------------------------------------------------------------------------

  private bindHostEvents(): void {
    this.cleanup.push(
      this.ctx.ui.events.onDrawerChange(() => this.refreshDrawerVisibility()),
    );
    this.cleanup.push(this.tab.onActivate(() => this.refreshDrawerVisibility(true)));
    const onVisibility = () => {
      this.documentHidden = document.hidden;
      this.refreshDrawerVisibility();
      if (document.hidden) this.flushViewPersist();
    };
    document.addEventListener("visibilitychange", onVisibility);
    this.cleanup.push(() => document.removeEventListener("visibilitychange", onVisibility));
    const onPageHide = () => this.flushViewPersist();
    window.addEventListener("pagehide", onPageHide);
    this.cleanup.push(() => window.removeEventListener("pagehide", onPageHide));

    const refreshActiveChat = (): void => {
      const next = this.ctx.getActiveChat().chatId;
      if (next === this.hostChatId) return;
      this.hostChatId = next;
      if (this.demoRequested) {
        this.notify("Chat changed; still viewing the offline demo.", "info", false);
        return;
      }
      this.requestState();
    };
    const offChatSwitch = this.ctx.events.on("CHAT_SWITCHED", refreshActiveChat);
    this.cleanup.push(offChatSwitch);
    // CHAT_SWITCHED is normally the reliable signal; creation/deletion events
    // close the gaps for brand-new and removed sessions while the map is open.
    const offChatCreated = this.ctx.events.on("CHAT_CREATED", refreshActiveChat);
    this.cleanup.push(offChatCreated);
    const offChatDeleted = this.ctx.events.on("CHAT_DELETED", (payload: unknown) => {
      const data = payload as { id?: string } | null;
      if (!data?.id || data.id !== this.hostChatId) return;
      this.hostChatId = null;
      if (this.demoRequested) return;
      this.requestState();
    });
    this.cleanup.push(offChatDeleted);

    // Chat metadata carries chat-world-book assignments; world-book events
    // describe content/count changes; SETTINGS_UPDATED carries the global
    // world-book list. Refresh the open picker without polling.
    const refreshLorePicker = (): void => {
      this.sheets.refreshLoreStatus();
    };
    const offChatChanged = this.ctx.events.on("CHAT_CHANGED", refreshLorePicker);
    this.cleanup.push(offChatChanged);
    const offSettings = this.ctx.events.on("SETTINGS_UPDATED", refreshLorePicker);
    this.cleanup.push(offSettings);
    for (const event of [
      "WORLD_BOOK_CHANGED",
      "WORLD_BOOK_DELETED",
      "WORLD_BOOK_ENTRY_CHANGED",
      "WORLD_BOOK_ENTRY_DELETED",
    ]) {
      const off = this.ctx.events.on(event, refreshLorePicker);
      this.cleanup.push(off);
    }

    window.addEventListener("keydown", this.onKeyDown);
    this.cleanup.push(() => window.removeEventListener("keydown", this.onKeyDown));
  }

  private isEditableTarget(target: EventTarget | null): boolean {
    if (!(target instanceof Element)) return false;
    return Boolean(target.closest("input, textarea, select, [contenteditable='true']"));
  }

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (event.altKey && !event.ctrlKey && !event.metaKey && event.code === "KeyM") {
      if (this.isEditableTarget(event.target)) return;
      event.preventDefault();
      this.togglePreferredSurface();
      return;
    }
    const editable = this.isEditableTarget(event.target);
    // Quick-jump palette: the host pane forwards Ctrl/Cmd+K when focus is
    // outside the map, so only handle it when the event originated in the map.
    if (
      this.visible &&
      !event.altKey &&
      (event.ctrlKey || event.metaKey) &&
      !event.shiftKey &&
      event.key.toLowerCase() === "k"
    ) {
      const inPane = Boolean(this.shell.root.closest(".spatial-map-pane"));
      const inside = event.target instanceof Node && this.shell.root.contains(event.target);
      if (inPane && !inside) return;
      if (event.defaultPrevented) return;
      event.preventDefault();
      this.liveUi.togglePalette();
      return;
    }
    if (this.visible && this.liveUi.isPaletteOpen() && event.key === "Escape") {
      event.preventDefault();
      this.liveUi.closePalette();
      return;
    }
    // Build-mode undo/redo never steals text-editing undo.
    if (
      this.visible &&
      this.mapMode === "build" &&
      !editable &&
      (event.ctrlKey || event.metaKey) &&
      !event.altKey &&
      event.key.toLowerCase() === "z"
    ) {
      event.preventDefault();
      if (event.shiftKey) this.redoEdit();
      else this.undoEdit();
      return;
    }
    if (this.visible && !editable && !event.ctrlKey && !event.metaKey && !event.altKey) {
      if (event.key === "Escape") {
        if (this.drag || this.pan) {
          this.cancelPointerGesture();
          this.requestRender();
          return;
        }
        if (this.inspectedRoomId) {
          event.preventDefault();
          this.closeInspect();
          return;
        }
        if (this.view === "interior") {
          event.preventDefault();
          this.backToMacro();
        }
        return;
      }
      if (this.view === "interior") {
        if (event.code === "KeyV") {
          event.preventDefault();
          this.setInteriorMode(this.interiorMode === "iso" ? "plan" : "iso");
          return;
        }
        if (event.code === "KeyR") {
          event.preventDefault();
          this.flipViewAngle();
          return;
        }
        if (event.code === "KeyL") {
          event.preventDefault();
          this.cycleLabelsMode();
          return;
        }
        if (event.key === "[" || event.key === "]") {
          event.preventDefault();
          const floors = this.interiorLayout?.floors.map((floor) => floor.z).sort((a, b) => a - b) ?? [];
          const index = floors.indexOf(this.activeZ);
          if (index >= 0 && floors.length > 0) {
            const nextIndex = clamp(index + (event.key === "]" ? 1 : -1), 0, floors.length - 1);
            if (nextIndex !== index) this.setActiveFloor(floors[nextIndex]!);
          }
          return;
        }
      }
    }
  };
}
