/**
 * Parse the roleplay preset's trailing status footer and resolve its location
 * marker to a mapped world location + interior room.
 *
 * Example: [ 🕰️ 10:40 AM | CanonDay#2 - Tuesday | 📍 Hololive HQ - Studio B | 🌤️ Bright lights ]
 * The 📍 segment is authoritative for scene placement, independent of prose
 * wording and independent of LLM decisions.
 */
import type { VariantDef, WorldDef } from "./schema.ts";
import type { AliasTable } from "./aliasTable.ts";
import { matchLocationAliasDetailed } from "./locationMatch.ts";

export interface SceneFooter {
  raw: string;
}

export interface ScenePlacement {
  raw: string;
  locationId?: string;
  slotId?: string;
  roomId?: string;
  locationName?: string;
  roomName?: string;
  /** Alias/title that resolved the macro location, when not the canonical name. */
  matchedAlias?: string;
}

function normalize(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’]s\b/g, "")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokens(value: string): string[] {
  return normalize(value).split(" ").filter(Boolean);
}

/** Structural words shared by many room names ("Dining Room") do not identify one. */
const GENERIC_ROOM_TOKENS = new Set([
  "room",
  "the",
  "and",
  "of",
  "a",
  "an",
  "space",
  "area",
  "level",
]);

function distinctiveTokens(value: string): string[] {
  return tokens(value).filter((token) => !GENERIC_ROOM_TOKENS.has(token));
}

function tokenMatches(left: string, right: string): boolean {
  if (left === right) return true;
  if (left.length >= 4 && right.length >= 4) {
    return left.startsWith(right) || right.startsWith(left);
  }
  return false;
}

/**
 * Common preset/room vocabulary that differs from the generated room label.
 * "Sitting room" maps onto a Drawing Room / Living Room when the world has no
 * literal Sitting Room.
 */
function roomQueryAliases(query: string): string[] {
  const q = normalize(query);
  const aliases: string[] = [];
  if (/\bsitting room\b/.test(q) || /\bsitting\b/.test(q)) {
    aliases.push("drawing room", "living room", "lounge", "salon", "parlor", "parlour");
  }
  if (/\b(hallway|hall|corridor)\b/.test(q)) {
    aliases.push("corridor", "hall", "landing", "passage");
  }
  if (/\b(lobby|foyer)\b/.test(q)) {
    aliases.push("entrance", "entry", "vestibule", "lobby");
  }
  if (/\b(bathroom|bath|washroom)\b/.test(q)) {
    aliases.push("bath", "washroom", "ensuite", "shower");
  }
  if (/\b(bedroom|bed room)\b/.test(q)) {
    aliases.push("bedroom", "bed chamber");
  }
  if (/\b(office|study)\b/.test(q)) {
    aliases.push("office", "study", "library");
  }
  return aliases;
}

export function parseSceneFooter(content: string): SceneFooter | null {
  const matches = [...content.matchAll(/\[([^\]]*)\]/g)];
  for (let index = matches.length - 1; index >= 0; index -= 1) {
    const inside = matches[index]![1] ?? "";
    if (!inside.includes("📍")) continue;
    const segment = inside.split(/[|｜]/).find((part) => part.includes("📍"));
    if (!segment) continue;
    const raw = segment.replace(/^.*?📍\uFE0F?\s*/u, "").trim();
    if (raw) return { raw };
  }
  return null;
}

function scoreRoom(query: string, room: { id: string; name: string }): number {
  const queryNorm = normalize(query);
  if (!queryNorm) return 0;
  const nameNorm = normalize(room.name);
  const idNorm = normalize(room.id);
  if (queryNorm === nameNorm || queryNorm === idNorm) return 100;
  if (nameNorm.startsWith(`${queryNorm} `)) return 90;
  if (idNorm.startsWith(`${queryNorm} `)) return 85;
  if (nameNorm.includes(queryNorm)) return 80;
  if (queryNorm.includes(nameNorm)) return 70;
  const queryTokens = distinctiveTokens(query);
  const nameTokens = distinctiveTokens(room.name);
  // Ignore the id prefix token ("room" from room_kitchen); an id only matches
  // when the whole query equals it, handled by the exact check above.
  const idTokens = distinctiveTokens(room.id.replace(/^room[_\s-]+/i, ""));
  if (queryTokens.length === 0) return 0;
  const matches = (candidateTokens: string[]) =>
    queryTokens.filter((token) =>
      candidateTokens.some((candidate) => tokenMatches(token, candidate)),
    ).length;
  const nameMatches = matches(nameTokens);
  const idMatches = matches(idTokens);
  if (nameMatches === queryTokens.length) {
    return 65 + (nameMatches / Math.max(1, nameTokens.length)) * 10;
  }
  if (idMatches === queryTokens.length) {
    return 60 + (idMatches / Math.max(1, idTokens.length)) * 10;
  }
  const best = Math.max(nameMatches, idMatches);
  if (best > 0) {
    // English room names end in the head noun ("Fitting Atelier" is an
    // atelier, "Atelier Hall" is a hall). Prefer a candidate whose head noun
    // matches the query's head noun over a candidate that only shares a
    // modifier token.
    const queryHead = queryTokens[queryTokens.length - 1]!;
    const nameHead = nameTokens[nameTokens.length - 1];
    const idHead = idTokens[idTokens.length - 1];
    const headMatch =
      (nameHead !== undefined && tokenMatches(queryHead, nameHead)) ||
      (idHead !== undefined && tokenMatches(queryHead, idHead));
    return 40 + (best / queryTokens.length) * 15 + (headMatch ? 5 : 0);
  }
  return 0;
}

function bestRoom(query: string, variant: VariantDef | undefined): { id: string; name: string } | null {
  if (!variant || !query.trim()) return null;
  let best: { id: string; name: string; score: number } | null = null;
  for (const room of variant.rooms) {
    const score = scoreRoom(query, room);
    if (score <= 0) continue;
    if (!best || score > best.score || (score === best.score && room.name.length < best.name.length)) {
      best = { id: room.id, name: room.name, score };
    }
  }
  return best && best.score >= 40 ? { id: best.id, name: best.name } : null;
}

function findRoom(query: string, variant: VariantDef | undefined): { id: string; name: string } | null {
  const direct = bestRoom(query, variant);
  if (direct) return direct;
  for (const alias of roomQueryAliases(query)) {
    const match = bestRoom(alias, variant);
    if (match) return match;
  }
  return null;
}

function splitSegments(raw: string): string[] {
  return raw
    .split(/\s[-–—/|]\s|[|｜]/)
    .map((part) => part.trim())
    .filter(Boolean);
}

export function resolveScenePlacement(input: {
  raw: string;
  world: WorldDef;
  variants: Record<string, VariantDef>;
  /** Current slot used when the marker names only a room (no macro location). */
  fallbackSlotId?: string;
  /** Optional synced aliases (cards/lorebooks) for location resolution. */
  aliasTable?: AliasTable;
  /**
   * Location pinned by the active speaker's schedule item. When the footer
   * names a different building but its sub-place resolves to a room inside
   * this location, the schedule wins over the footer's building prefix.
   */
  preferredLocationId?: string;
}): ScenePlacement | null {
  const rawNorm = normalize(input.raw);
  if (!rawNorm) return null;

  let bestLocation: { location: WorldDef["locations"][number]; nameNorm: string; index: number } | null = null;
  for (const location of input.world.locations) {
    const nameNorm = normalize(location.name);
    if (!nameNorm) continue;
    const index = rawNorm.indexOf(nameNorm);
    if (index < 0) continue;
    const before = index === 0 || rawNorm[index - 1] === " ";
    const afterIndex = index + nameNorm.length;
    const after = afterIndex >= rawNorm.length || rawNorm[afterIndex] === " ";
    if (!before || !after) continue;
    if (!bestLocation || nameNorm.length > bestLocation.nameNorm.length) {
      bestLocation = { location, nameNorm, index };
    }
  }

  const preferred = input.preferredLocationId
    ? input.world.locations.find((location) => location.id === input.preferredLocationId)
    : undefined;
  if (preferred) {
    const preferredSlotId =
      preferred.slotId && input.variants[preferred.slotId] ? preferred.slotId : undefined;
    const preferredVariant = preferredSlotId ? input.variants[preferredSlotId] : undefined;
    const preferredPlacement = (
      room: { id: string; name: string },
      matchedAlias?: string,
    ): ScenePlacement => ({
      raw: input.raw,
      locationId: preferred.id,
      ...(preferredSlotId ? { slotId: preferredSlotId } : {}),
      roomId: room.id,
      roomName: room.name,
      locationName: preferred.name,
      ...(matchedAlias ? { matchedAlias } : {}),
    });

    if (bestLocation && bestLocation.location.id !== preferred.id) {
      // The footer's own macro name is a different building. Trust the pin
      // only when the footer's trailing place phrase is a real room there,
      // e.g. "Hololive HQ - Costume Atelier" → Atelier & Spa's Fitting Atelier.
      const tail = rawNorm
        .slice(bestLocation.index + bestLocation.nameNorm.length)
        .trim();
      if (tail) {
        const room = findRoom(tail, preferredVariant);
        if (room) return preferredPlacement(room);
      }
      // No sub-place matches the pinned building: keep the footer's building.
    } else if (!bestLocation) {
      const aliasMatch = matchLocationAliasDetailed(
        input.raw,
        input.world,
        input.aliasTable,
      );
      // A footer that explicitly aliases a different building stays there.
      if (!aliasMatch || aliasMatch.target.id === preferred.id) {
        const segments = splitSegments(input.raw);
        const roomQuery =
          segments.length > 1 ? segments[segments.length - 1]! : input.raw.trim();
        const room =
          findRoom(roomQuery, preferredVariant) ?? findRoom(input.raw, preferredVariant);
        if (room) {
          return preferredPlacement(
            room,
            aliasMatch?.target.id === preferred.id ? aliasMatch.matchedAlias : undefined,
          );
        }
      }
    }
  }

  if (bestLocation) {
    const { location, nameNorm, index } = bestLocation;
    const slotId =
      location.slotId && input.variants[location.slotId] ? location.slotId : undefined;
    const variant = slotId ? input.variants[slotId] : undefined;
    const remainder = rawNorm.slice(index + nameNorm.length).trim();
    const room = findRoom(remainder, variant);
    return {
      raw: input.raw,
      locationId: location.id,
      slotId,
      ...(room ? { roomId: room.id, roomName: room.name } : {}),
      locationName: location.name,
    };
  }

  // Fall back to the deterministic alias table so a footer pin such as
  // "📍 The Nest" resolves to its mapped location via synced nicknames.
  const aliasMatch = matchLocationAliasDetailed(input.raw, input.world, input.aliasTable);
  if (aliasMatch) {
    const location = aliasMatch.target;
    const slotId =
      location.slotId && input.variants[location.slotId] ? location.slotId : undefined;
    const variant = slotId ? input.variants[slotId] : undefined;
    const room = findRoom(input.raw, variant);
    return {
      raw: input.raw,
      locationId: location.id,
      slotId,
      ...(room ? { roomId: room.id, roomName: room.name } : {}),
      locationName: location.name,
      matchedAlias: aliasMatch.matchedAlias,
    };
  }

  // No macro location matched: the footer may still name a room in the current
  // building, e.g. "Sora's Lounge - Ensuite". Prefer the last segment as room.
  const segments = splitSegments(input.raw);
  const query =
    segments.length > 1
      ? segments[segments.length - 1]!
      : input.raw.trim();
  const fallbackVariant = input.fallbackSlotId
    ? input.variants[input.fallbackSlotId]
    : undefined;
  let room = findRoom(query, fallbackVariant);
  if (!room) {
    for (const candidate of [input.raw, ...segments]) {
      room = findRoom(candidate, fallbackVariant);
      if (room) break;
    }
  }
  if (!room) return null;
  return {
    raw: input.raw,
    slotId: input.fallbackSlotId,
    roomId: room.id,
    roomName: room.name,
  };
}
