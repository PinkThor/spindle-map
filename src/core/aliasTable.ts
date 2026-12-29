/**
 * Deterministic alias table synced from entity names, character cards,
 * message names and attached lorebooks. Pure; no host access.
 */
import type { ChatRuntimeState, EntityDef, WorldDef, WorldLocationDef } from "./schema.ts";
import { contentHash } from "./journal.ts";

export interface AliasSet {
  aliases: string[];
  pronouns: string[];
}

export interface AliasTable {
  fingerprint: string;
  /** Keyed by entity id. */
  entities: Record<string, AliasSet>;
  /** Keyed by world location id. */
  locations: Record<string, { aliases: string[] }>;
  /** Counts for telemetry/debug. */
  stats: { entityAliases: number; locationAliases: number; loreAliases: number };
}

export interface CharacterAliasSource {
  characterId: string;
  name: string;
  /** description + personality + scenario + first_mes (pronoun statements only). */
  text?: string;
  /** Explicit aliases exposed by a card, when the host provides them. */
  aliases?: string[];
}

export interface MessageNameHint {
  characterId?: string;
  personaId?: string;
  name: string;
}

export interface LoreAliasHint {
  label?: string;
  keys?: string[];
  /** Only read for explicit pronoun statements, capped by the caller. */
  text?: string;
}

export interface AliasBuildInput {
  state: ChatRuntimeState;
  world: WorldDef;
  characters?: CharacterAliasSource[];
  messageNames?: MessageNameHint[];
  lore?: LoreAliasHint[];
}

export const ALIAS_STOP_WORDS: ReadonlySet<string> = new Set([
  "the",
  "a",
  "an",
  "of",
  "at",
  "on",
  "in",
  "and",
  "to",
  "for",
  "market",
  "station",
  "park",
  "hall",
  "cafe",
  "library",
  "center",
  "centre",
  "plaza",
  "street",
  "road",
  "avenue",
  "alley",
  "house",
  "room",
  "lobby",
  "floor",
  "bar",
  "shop",
  "store",
  "tower",
  "estate",
  "dorm",
  "district",
  "quarter",
  "studio",
  "arcade",
  "garden",
  "gate",
  "yard",
  "bridge",
  "building",
  "river",
  "riverside",
  "harbor",
  "harbour",
  "old",
]);

const TITLE_WORDS =
  /\b(?:dr|mr|mrs|ms|miss|sir|lady|lord|prof|professor|captain|capt|detective|det|queen|king|prince|princess|madam|sensei|san|chan|kun|sama)\b\.?/gi;

const MAX_ALIASES_PER_ENTITY = 12;
const MAX_ALIASES_PER_LOCATION = 6;
const MAX_ALIAS_LENGTH = 48;

export function normalizeAlias(value: string): string {
  return value.trim().toLowerCase();
}

export function aliasTokens(value: string): string[] {
  return value
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter((token) => token.length >= 2);
}

export function aliasContentTokens(value: string): string[] {
  return aliasTokens(value).filter((token) => !ALIAS_STOP_WORDS.has(token));
}

export function aliasAcronym(tokens: string[]): string {
  return tokens.length >= 2 ? tokens.map((token) => token[0]).join("") : "";
}

function candidate(value: string): string | null {
  const trimmed = normalizeAlias(value).replace(/\s+/g, " ");
  if (trimmed.length < 2 || trimmed.length > MAX_ALIAS_LENGTH) return null;
  if (!/[a-z0-9]/.test(trimmed)) return null;
  return trimmed;
}

/** Titles and title-stripped forms ("Dr. Sora" → "Sora"), plus name tokens. */
export function titleAliases(name: string): string[] {
  const result = new Set<string>();
  const full = candidate(name);
  if (full) result.add(full);
  const stripped = name.replace(TITLE_WORDS, " ").replace(/\s+/g, " ").trim();
  const strippedCandidate = candidate(stripped);
  if (strippedCandidate && strippedCandidate !== full) result.add(strippedCandidate);
  const tokens = aliasContentTokens(stripped || name);
  if (tokens.length >= 2) {
    // Distinctive short forms used in narration: first and last name.
    const first = tokens[0]!;
    const last = tokens[tokens.length - 1]!;
    if (first.length >= 4) result.add(first);
    if (last.length >= 4 && last !== first) result.add(last);
  }
  return [...result];
}

function isGenericAlias(alias: string, locationNames: ReadonlySet<string>): boolean {
  const tokens = aliasContentTokens(alias);
  if (tokens.length === 0) return true;
  if (tokens.length === 1 && ALIAS_STOP_WORDS.has(tokens[0]!)) return true;
  if (locationNames.has(alias)) return false;
  // A single common word ("boss", "home") is too weak to route on.
  return tokens.length === 1 && tokens[0]!.length < 4;
}

function collectPronouns(texts: readonly string[]): string[] {
  const found = new Set<string>();
  for (const text of texts) {
    for (const match of text.matchAll(
      /\bpronouns?\s*[:\-]\s*((?:she|he|they|it|fae|xie)\s*\/\s*(?:her|him|them|its|faer|xier)(?:\s*\/\s*(?:hers|his|theirs|its|faers|xiers))?)/gi,
    )) {
      found.add(match[1]!.toLowerCase().replace(/\s+/g, ""));
    }
    for (const match of text.matchAll(
      /\b((?:she\s*\/\s*(?:her|they)|he\s*\/\s*(?:him|they)|they\s*\/\s*them))\b/gi,
    )) {
      found.add(match[1]!.toLowerCase().replace(/\s+/g, ""));
    }
  }
  return [...found].slice(0, 3);
}

function namesRefer(left: string, right: string): boolean {
  const a = aliasTokens(left).join(" ");
  const b = aliasTokens(right).join(" ");
  if (!a || !b) return false;
  if (a === b) return true;
  return (
    aliasContentTokens(a).join(" ") === aliasContentTokens(b).join(" ") &&
    aliasContentTokens(a).length > 0
  );
}

/**
 * Build the alias table. Lore aliases only come from explicit entry labels/keys
 * that match a mapped place or cast member; arbitrary prose is never mined.
 */
export function buildAliasTable(input: AliasBuildInput): AliasTable {
  const entities: Record<string, AliasSet> = {};
  const locations: Record<string, { aliases: string[] }> = {};
  const characterById = new Map(
    (input.characters ?? []).map((card) => [card.characterId, card]),
  );
  const messageNames = input.messageNames ?? [];
  const lore = input.lore ?? [];
  const locationNames = new Set(
    input.world.locations.flatMap((location) => [
      normalizeAlias(location.name),
      ...aliasTokens(location.name).map((token) => normalizeAlias(token)),
    ]),
  );
  let loreAliasCount = 0;

  for (const entity of Object.values(input.state.entities)) {
    const names = new Set<string>();
    const add = (raw: string | undefined): void => {
      if (!raw) return;
      const value = candidate(raw);
      if (value) names.add(value);
    };
    for (const alias of entity.aliases ?? []) add(alias);
    for (const alias of titleAliases(entity.name)) add(alias);
    add(entity.characterId);
    add(entity.personaId);
    if (entity.characterId) {
      const card = characterById.get(entity.characterId);
      if (card) {
        for (const alias of titleAliases(card.name)) add(alias);
        for (const alias of card.aliases ?? []) add(alias);
      }
      for (const hint of messageNames) {
        if (hint.characterId !== entity.characterId) continue;
        if (/^(you|user|persona)$/i.test(hint.name.trim())) continue;
        for (const alias of titleAliases(hint.name)) add(alias);
      }
    }
    if (entity.personaId) {
      for (const hint of messageNames) {
        if (hint.personaId !== entity.personaId) continue;
        if (/^(you|user|persona)$/i.test(hint.name.trim())) continue;
        for (const alias of titleAliases(hint.name)) add(alias);
      }
    }
    const sourceTexts: string[] = [];
    if (entity.characterId) {
      const card = characterById.get(entity.characterId);
      if (card) {
        if (card.text) sourceTexts.push(card.text);
        if (card.aliases) sourceTexts.push(card.aliases.join(" "));
      }
    }
    // Lorebook entries whose label/key names this entity contribute their
    // other keys as aliases ("The Commander" → ["commander", "boss"]).
    const entityNames = [...names];
    for (const entry of lore) {
      if (entry.text) sourceTexts.push(entry.text);
      const labels = [entry.label ?? "", ...(entry.keys ?? [])];
      if (!labels.some((label) => entityNames.some((name) => namesRefer(label, name)))) {
        continue;
      }
      for (const key of entry.keys ?? []) {
        const value = candidate(key);
        if (!value || isGenericAlias(value, locationNames)) continue;
        if (!names.has(value)) {
          names.add(value);
          loreAliasCount += 1;
        }
      }
    }
    entities[entity.id] = {
      aliases: [...names].slice(0, MAX_ALIASES_PER_ENTITY),
      pronouns: collectPronouns(sourceTexts),
    };
  }

  for (const location of input.world.locations) {
    const names = new Set<string>();
    const add = (raw: string | undefined): void => {
      if (!raw) return;
      const value = candidate(raw);
      if (value) names.add(value);
    };
    for (const alias of titleAliases(location.name)) add(alias);
    // Location aliases may be pre-synced on the world when present.
    for (const alias of location.aliases ?? []) add(alias);
    for (const entry of lore) {
      const labels = [entry.label ?? "", ...(entry.keys ?? [])];
      if (!labels.some((label) => namesRefer(label, location.name))) continue;
      for (const key of entry.keys ?? []) {
        const value = candidate(key);
        if (!value || isGenericAlias(value, locationNames)) continue;
        if (!names.has(value)) {
          names.add(value);
          loreAliasCount += 1;
        }
      }
    }
    locations[location.id] = {
      aliases: [...names].slice(0, MAX_ALIASES_PER_LOCATION),
    };
  }

  const fingerprint = contentHash(
    JSON.stringify({
      entities: Object.entries(entities)
        .map(([id, set]) => [id, set.aliases])
        .sort(),
      locations: Object.entries(locations)
        .map(([id, set]) => [id, set.aliases])
        .sort(),
    }),
  );
  return {
    fingerprint,
    entities,
    locations,
    stats: {
      entityAliases: Object.values(entities).reduce((sum, set) => sum + set.aliases.length, 0),
      locationAliases: Object.values(locations).reduce((sum, set) => sum + set.aliases.length, 0),
      loreAliases: loreAliasCount,
    },
  };
}

export function entityAliasNames(entity: EntityDef, table?: AliasTable): string[] {
  const names = new Set<string>();
  for (const raw of [entity.name, entity.characterId, entity.personaId, ...(entity.aliases ?? [])]) {
    if (!raw) continue;
    const value = candidate(raw);
    if (value) names.add(value);
  }
  for (const alias of table?.entities[entity.id]?.aliases ?? []) names.add(alias);
  return [...names].filter((alias) => alias.length >= 2);
}

export function locationAliasNames(
  location: WorldLocationDef,
  table?: AliasTable,
): string[] {
  const names = new Set<string>();
  for (const raw of [location.name, ...(location.aliases ?? [])]) {
    if (!raw) continue;
    const value = candidate(raw);
    if (value) names.add(value);
  }
  for (const alias of table?.locations[location.id]?.aliases ?? []) names.add(alias);
  return [...names].filter((alias) => alias.length >= 2);
}

/** Pronoun → entity ids, only when exactly one eligible cast member owns it. */
export function pronounOwners(
  table: AliasTable | undefined,
  castIds: readonly string[],
): Map<string, string[]> {
  const owners = new Map<string, string[]>();
  if (!table) return owners;
  for (const id of castIds) {
    for (const pronoun of table.entities[id]?.pronouns ?? []) {
      const list = owners.get(pronoun) ?? [];
      list.push(id);
      owners.set(pronoun, list);
    }
  }
  return owners;
}

/** Serialize the compact table for debug/telemetry (no content). */
export function aliasTableSummary(table: AliasTable | undefined): {
  entityAliases: number;
  locationAliases: number;
  loreAliases: number;
} {
  return (
    table?.stats ?? { entityAliases: 0, locationAliases: 0, loreAliases: 0 }
  );
}
