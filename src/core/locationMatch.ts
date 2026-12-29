/**
 * Deterministic location/room alias matching shared by the decision pipeline
 * and scene-cut detection. The optional alias table adds card/lore aliases
 * without changing the conservative uniqueness rules.
 */
import type { VariantDef, WorldDef } from "./schema.ts";
import {
  ALIAS_STOP_WORDS,
  aliasAcronym,
  aliasContentTokens,
  aliasTokens,
  locationAliasNames,
  type AliasTable,
} from "./aliasTable.ts";

export interface AliasMatch<T> {
  target: T;
  matchedAlias: string;
  score: number;
}

function aliasMatchScore(mention: string, name: string): number {
  const haystack = ` ${aliasTokens(mention).join(" ")} `;
  const nameTokens = aliasTokens(name);
  if (nameTokens.length === 0 || haystack.trim().length === 0) return 0;
  const full = nameTokens.join(" ");
  if (haystack.includes(` ${full} `)) return 1;
  const present = nameTokens.filter((token) => haystack.includes(` ${token} `));
  const coverage = present.length / nameTokens.length;
  const specificity = nameTokens.length === 1 && nameTokens[0]!.length < 4 ? 0.5 : 1;
  return coverage * specificity;
}

function tokenFrequency(names: readonly string[]): Map<string, number> {
  const frequency = new Map<string, number>();
  for (const name of names) {
    for (const token of new Set(aliasContentTokens(name))) {
      frequency.set(token, (frequency.get(token) ?? 0) + 1);
    }
  }
  return frequency;
}

function scoreName(
  mention: string,
  mentionTokens: ReadonlySet<string>,
  mentionContent: ReadonlySet<string>,
  name: string,
  frequency: ReadonlyMap<string, number>,
): number {
  let score = aliasMatchScore(mention, name);
  const tokens = aliasTokens(name);
  const acronym = aliasAcronym(tokens);
  if (acronym && mentionTokens.has(acronym)) score = Math.max(score, 0.9);
  for (const token of aliasContentTokens(name)) {
    if (frequency.get(token) === 1 && mentionContent.has(token)) {
      score = Math.max(score, token.length >= 5 ? 0.85 : 0.82);
    }
  }
  return score;
}

export function matchLocationAliasDetailed(
  mention: string,
  world: WorldDef,
  table?: AliasTable,
): AliasMatch<WorldDef["locations"][number]> | null {
  const mentionTokens = new Set(aliasTokens(mention));
  const mentionContent = new Set(aliasContentTokens(mention));
  const namesByLocation = new Map<string, string[]>();
  const allNames: string[] = [];
  for (const location of world.locations) {
    const district = world.districts.find(
      (candidate) => candidate.id === location.districtId,
    );
    const names = [
      location.name,
      district?.name ?? "",
      ...locationAliasNames(location, table),
    ].filter(Boolean);
    // Deduplicate case-insensitively: the synced alias list may repeat the
    // canonical name ("Hololive HQ" vs "hololive hq"), which would otherwise
    // make a unique shorthand token look shared.
    const uniqueNames = [
      ...new Map(names.map((name) => [name.trim().toLowerCase(), name])).values(),
    ];
    namesByLocation.set(location.id, uniqueNames);
    allNames.push(...uniqueNames);
  }
  // Count every canonical and synced alias so a distinctive single-word
  // shorthand ("the Nest" → "Nest") stays unique while shared tokens do not.
  const frequency = tokenFrequency(allNames.filter(Boolean));
  let best: { location: WorldDef["locations"][number]; alias: string; score: number } | null =
    null;
  let tied = false;
  for (const location of world.locations) {
    for (const name of namesByLocation.get(location.id) ?? []) {
      // Lore aliases are intentionally checked with the same uniqueness rules
      // as canonical names; a generic single word never wins on its own.
      if (aliasContentTokens(name).length === 0) continue;
      if (aliasTokens(name).length === 1 && ALIAS_STOP_WORDS.has(aliasTokens(name)[0]!)) {
        continue;
      }
      const score = scoreName(mention, mentionTokens, mentionContent, name, frequency);
      if (score < 0.8) continue;
      if (!best || score > best.score) {
        best = { location, alias: name, score };
        tied = false;
      } else if (score === best.score && location.id !== best.location.id) {
        // "Night Market" matches one place by "night" and another by
        // "market"; that ambiguity must stay unmapped.
        tied = true;
      }
    }
  }
  if (tied || !best) return null;
  return { target: best.location, matchedAlias: best.alias, score: best.score };
}

export function matchLocationAlias(
  mention: string,
  world: WorldDef,
  table?: AliasTable,
): WorldDef["locations"][number] | null {
  return matchLocationAliasDetailed(mention, world, table)?.target ?? null;
}

export function matchRoomAliasDetailed(
  mention: string,
  variant: VariantDef,
): AliasMatch<VariantDef["rooms"][number]> | null {
  const mentionTokens = new Set(aliasTokens(mention));
  const mentionContent = new Set(aliasContentTokens(mention));
  const frequency = tokenFrequency(variant.rooms.map((room) => room.name));
  let best: { room: VariantDef["rooms"][number]; alias: string; score: number } | null =
    null;
  let tied = false;
  for (const room of variant.rooms) {
    const score = scoreName(mention, mentionTokens, mentionContent, room.name, frequency);
    if (score < 0.8) continue;
    if (!best || score > best.score) {
      best = { room, alias: room.name, score };
      tied = false;
    } else if (score === best.score && room.id !== best.room.id) {
      tied = true;
    }
  }
  if (tied || !best) return null;
  return { target: best.room, matchedAlias: best.alias, score: best.score };
}

export function matchRoomAlias(
  mention: string,
  variant: VariantDef,
): VariantDef["rooms"][number] | null {
  return matchRoomAliasDetailed(mention, variant)?.target ?? null;
}
