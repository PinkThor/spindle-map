/**
 * Room-theme interpretation helpers.
 *
 * The map is used for adult roleplay, including explicit and kink/BDSM scenes.
 * A neutral room name like "Playroom" must not be defaulted to a child's room
 * unless the room name or the user's prompt explicitly says it is for a child.
 */
import type { AnchorDef, RoomDef } from "./schema.ts";

const CHILD_CONTEXT =
  /\b(?:child|children|kid|kids|toddler|baby|infant|nursery|playroom for (?:a |the )?(?:child|children|kid|kids))\b/i;

const AMBIGUOUS_ADULT_ROOM =
  /\b(?:playroom|play room|dungeon|red room|kink|bondage|play space|sex room)\b/i;

const CHILD_CODED_ANCHOR =
  /\b(?:crib|cradle|bassinet|high ?chair|changing table|changing mat|doll ?house|teddy bear|children'?s? toys?|kids? toys?|toy kitchen|toy train|toy farm|building blocks?|rocking horse|playpen|baby mobile|stroller|pram|alphabet blocks?)\b/i;

export function hasExplicitChildContext(
  ...parts: Array<string | null | undefined>
): boolean {
  return CHILD_CONTEXT.test(parts.filter(Boolean).join(" "));
}

/** True for a playroom/dungeon-like room that should follow adult RP context. */
export function isAmbiguousAdultRoom(
  room: Pick<RoomDef, "name">,
  prompt = "",
): boolean {
  if (hasExplicitChildContext(room.name, prompt)) return false;
  return AMBIGUOUS_ADULT_ROOM.test(room.name);
}

/** Child-only furniture that must never be substituted into an adult room. */
export function isChildCodedAnchor(
  anchor: Pick<AnchorDef, "label" | "semanticTag" | "furnitureKind">,
): boolean {
  return CHILD_CODED_ANCHOR.test(
    `${anchor.label} ${anchor.semanticTag} ${anchor.furnitureKind ?? ""}`,
  );
}
