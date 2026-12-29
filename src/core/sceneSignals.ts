/**
 * Deterministic scene framing: distinguishes physical travel, phone/mention
 * references, explicit scene-cuts/time-skips and transit scenes. Pure; the
 * decision model remains authoritative for ordinary physical movement.
 */
import type { TransitMode, VariantDef, WorldDef } from "./schema.ts";
import { parseSceneFooter, resolveScenePlacement } from "./sceneLocation.ts";
import { matchLocationAliasDetailed } from "./locationMatch.ts";
import type { AliasTable } from "./aliasTable.ts";

export type SceneFrame = "physical" | "scene_cut" | "in_transit" | "phone";

export interface SceneDestination {
  locationId: string;
  slotId?: string;
  roomId?: string;
  matchedAlias?: string;
  confidence: number;
}

export interface SceneTransit {
  mode: TransitMode;
  label: string;
  toLocationId?: string;
}

export interface SceneSignal {
  frame: SceneFrame;
  sceneCut: boolean;
  timeSkip: boolean;
  inTransit?: SceneTransit;
  destination?: SceneDestination;
  sourceText?: string;
}

const TIME_SKIP =
  /\b(?:the next (?:morning|day|evening|night|afternoon)|next (?:morning|day|evening|night|afternoon)|the following (?:morning|day|evening|night|afternoon)|later that (?:day|night|evening|morning|afternoon)|(?:a few|a couple of|several|some|a|one|two|three)\s+(?:hours?|days?|weeks?|minutes?)\s+later|hours? later|days? later|weeks? later|by (?:morning|evening|night|noon|midnight)|the day after|after (?:a|one|several|some) (?:hour|hours|day|days|week|weeks)|meanwhile|some time later|after a while|the next week|the next month)\b/i;

const CUT_CUE =
  /\b(?:cut to|scene (?:cut|change|break)|we (?:find|see) (?:ourselves|them|him|her)|they (?:meet|meets|arrive|arrives|are now|were now)|everyone (?:meets|meet|arrives|arrives|is now|are now)|now (?:at|in|inside)|later (?:at|in|inside))\b/i;

/** References that keep a place mention inside the current scene. */
const PHONE_OR_MENTION =
  /\b(?:on the phone|over the phone|phone call|phone call with|called (?:him|her|them|me|us)|texted|messaged|mentions? (?:the|that|how)|talk(?:s|ed|ing)? about|remembers?|recalls?|thinking about|thinks? about|speaking of|told (?:him|her|them)|asked about|a photo of|a picture of|a video of|on (?:TV|television)|in the news|dream(?:s|t|ed|ing)? about)\b/i;

function vehicleMode(vehicle: string): TransitMode {
  const v = vehicle.toLowerCase();
  if (["train", "subway", "metro", "tram", "rail", "railway"].includes(v)) return "train";
  if (["car", "taxi", "cab", "limo", "van", "truck", "motorcycle", "bike"].includes(v)) {
    return "car";
  }
  if (["elevator", "lift"].includes(v)) return "elevator";
  if (["walk", "walking", "on foot", "foot"].includes(v)) return "walk";
  return "other";
}

function detectTransit(
  text: string,
  world: WorldDef,
  table?: AliasTable,
): SceneTransit | undefined {
  const pattern =
    /\b(on|aboard|inside|in|riding|driving|taking|board(?:ed|ing)?|stuck in|waiting in|traveling in|travelling in)\s+(?:the|a|an|this|that)?\s*(train|subway|metro|bus|tram|plane|airplane|car|taxi|cab|elevator|lift|ferry|boat|ship|limo|van|truck|motorcycle|bike|horseback)\b(?!\s*(?:station|stop|platform|depot|terminal|parking|garage|lot|building|doors?|ticket|schedule))/i;
  const match = pattern.exec(text);
  const roadTrip = /\b(?:on the way to|en route to|heading to|headed to|driving to|riding to|traveling to|travelling to|in transit to)\b/i.test(
    text,
  );
  if (!match && !roadTrip) return undefined;
  // A mention like "the train station" is a place, not a transit scene.
  const vehicle = match?.[2]?.toLowerCase() ?? "";
  const mode: TransitMode = match ? vehicleMode(vehicle) : "other";
  const label = match?.[0] ?? "in transit";
  let toLocationId: string | undefined;
  for (const candidate of text.matchAll(
    /\b(?:to|toward|towards|for|into)\s+([^.!?\n]{1,60})/gi,
  )) {
    const destination = matchLocationAliasDetailed(candidate[1] ?? "", world, table);
    if (destination) {
      toLocationId = destination.target.id;
      break;
    }
  }
  return { mode, label: label.slice(0, 80), ...(toLocationId ? { toLocationId } : {}) };
}

/**
 * Detect the frame of the current turn. Scene-cuts require an explicit
 * time-skip/cut cue and a mapped destination; phone/mention frames never
 * relocate the cast.
 */
export function detectSceneSignals(input: {
  content: string;
  world: WorldDef;
  variants: Record<string, VariantDef>;
  activeSpeakerId?: string | null;
  fallbackSlotId?: string;
  aliasTable?: AliasTable;
  currentLocationId?: string;
}): SceneSignal {
  const text = input.content ?? "";
  const sourceText = text.replace(/\s+/g, " ").trim().slice(-240);
  const timeSkip = TIME_SKIP.test(text);
  const cutCue = CUT_CUE.test(text);
  const phone = PHONE_OR_MENTION.test(text);
  const transit = detectTransit(text, input.world, input.aliasTable);

  if (transit && !phone) {
    return { frame: "in_transit", sceneCut: false, timeSkip, inTransit: transit, sourceText };
  }
  if (phone && !timeSkip && !cutCue) {
    return { frame: "phone", sceneCut: false, timeSkip, sourceText };
  }
  if (!timeSkip && !cutCue) {
    return { frame: "physical", sceneCut: false, timeSkip, sourceText };
  }

  // Destination precedence: the preset status footer pin, then prose alias
  // resolution. A mention inside a phone call never relocates the cast.
  let destination: SceneDestination | undefined;
  const footer = parseSceneFooter(text);
  if (footer) {
    const placement = resolveScenePlacement({
      raw: footer.raw,
      world: input.world,
      variants: input.variants,
      fallbackSlotId: input.fallbackSlotId,
      aliasTable: input.aliasTable,
    });
    if (placement?.locationId) {
      destination = {
        locationId: placement.locationId,
        ...(placement.slotId ? { slotId: placement.slotId } : {}),
        ...(placement.roomId ? { roomId: placement.roomId } : {}),
        ...(placement.matchedAlias ? { matchedAlias: placement.matchedAlias } : {}),
        confidence: 1,
      };
    }
  }
  if (!destination && !phone) {
    const match = matchLocationAliasDetailed(text, input.world, input.aliasTable);
    if (match) {
      destination = {
        locationId: match.target.id,
        ...(match.target.slotId && input.variants[match.target.slotId]
          ? { slotId: match.target.slotId }
          : {}),
        ...(match.matchedAlias && match.matchedAlias !== match.target.name
          ? { matchedAlias: match.matchedAlias }
          : {}),
        confidence: Math.min(1, Math.max(0.8, match.score)),
      };
    }
  }
  if (destination && destination.locationId === input.currentLocationId) {
    destination = undefined;
  }
  return {
    frame: "scene_cut",
    sceneCut: true,
    timeSkip,
    ...(destination ? { destination } : {}),
    sourceText,
  };
}

/** True when a frame must not trigger missing-interior backfill. */
export function skipsInteriorBackfill(signal: SceneSignal | undefined): boolean {
  return Boolean(
    signal && (signal.frame === "scene_cut" || signal.frame === "in_transit"),
  );
}
