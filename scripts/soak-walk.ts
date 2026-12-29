import { mkdirSync, readFileSync } from "node:fs";
import {
  buildWorldMessages,
  generatedWorldValidator,
  requestValidatedJson,
} from "../src/backend/ai/generator.ts";
import { layoutVariant } from "../src/core/isoLayout.ts";
import { sharedWall } from "../src/core/floorplanLayout.ts";
import type { VariantDef, WorldDef } from "../src/core/schema.ts";

const QUIET_URL = process.env.LUMIVERSE_QUIET_URL ?? "http://127.0.0.1:7860/api/v1/generate/quiet";
const COOKIE_FILE = process.env.LUMIVERSE_COOKIE_FILE ?? "/tmp/lv-session-cookie.txt";
const SETTINGS_FILE = process.env.SPINDLE_MAP_SETTINGS;
if (!SETTINGS_FILE) {
  throw new Error("Set SPINDLE_MAP_SETTINGS to the path of the spindle_map settings.json file.");
}
const connectionId = JSON.parse(readFileSync(SETTINGS_FILE, "utf8")).generationConnectionId as string;
const cookie = readFileSync(COOKIE_FILE, "utf8").trim();

async function call(messages: any[], signal?: AbortSignal) {
  const res = await fetch(QUIET_URL, {
    method: "POST",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({
      connection_id: connectionId,
      messages,
      parameters: { max_tokens: 12000, temperature: 0.7 },
      reasoning: { source: "custom", apiReasoning: true, effort: "none" },
    }),
    signal: signal ?? AbortSignal.timeout(180_000),
  });
  const text = await res.text();
  let json: any;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(`quiet endpoint returned ${res.status}: ${text.slice(0, 300)}`);
  }
  if (!res.ok) throw new Error(`quiet endpoint ${res.status}: ${String(json.error ?? text).slice(0, 500)}`);
  return {
    content: String(json.content ?? ""),
    finishReason: typeof json.finish_reason === "string" ? json.finish_reason : undefined,
    usage: json.usage,
  };
}

const BRIEFS = [
  "A compact modern corporate headquarters beside a river, owned by an idol agency: lobby, security/reception, ground-floor cafe, production floor, wardrobe/makeup, live studio floors and executive offices. A corporate tower, 4-5 floors.",
  "A small historic manor house in the countryside with a great hall, dining room, kitchens, service wing, study, library, bedrooms, nursery and a walled garden. Two floors plus the service stairs.",
  "A busy city hotel with lobby, reception, concierge, restaurant, kitchen, bar, ballroom, conference rooms, housekeeping, laundry and guest floors. 5 floors.",
  "A university arts building with entrance hall, classrooms, lecture theatre, studios, darkroom, offices, library, student lounge, restrooms and a rooftop terrace.",
  "A Victorian townhouse converted into a private clinic: reception, waiting room, examination rooms, treatment rooms, pharmacy, staff room, records office, laundry and a small flat upstairs.",
  "A seaside café and bakery with a small kitchen, prep room, storage, a reading nook, upstairs apartment and a patio.",
  "A cyberpunk apartment block: lobby, mail room, elevator core, shared laundry, rooftop garden, one small apartment and a maintenance room.",
  "A gothic cathedral annex with vestry, chapter house, archive, bell tower stair, restoration workshop, cloister and a crypt.",
  "A rural railway station: ticket hall, waiting room, platform access, signal room, staff office, parcels store and a small signal tower.",
  "A fantasy adventurers' guild hall: main hall, quest board alcove, kitchen/tavern, armory, training yard, sleeping quarters and a cellar.",
  "A modern hospital wing: emergency entrance, triage, waiting area, consultation rooms, ward, operating theatre, pharmacy, staff lounge and a service corridor.",
  "An old-fashioned bookshop with a café counter, reading room, rare books room, stockroom, small office and an attic apartment.",
  "A fire station: apparatus bay, dispatch room, locker room, kitchen/dining, dormitory, training room, equipment store and a workshop.",
  "A school building: entrance hall, reception, classrooms, science lab, library, gymnasium, cafeteria, staff room and janitor office.",
  "A luxury penthouse: elevator lobby, living room, dining room, kitchen, pantry, master suite, dressing room, guest bedrooms, study and terrace.",
  "A museum gallery: entrance hall, ticket desk, exhibition rooms, restoration lab, storage vault, curator office, café and loading bay.",
  "A countryside inn: taproom, kitchen, pantry, cellar, guest rooms, common room, owner's quarters and a stable yard room.",
  "A tech startup office: lobby, open workspace, phone booths, meeting rooms, break room, server room, R&D lab, manager offices and a roof garden.",
  "A senior-living community: lobby, reception, common lounge, dining room, kitchen, nurse station, activity room, therapy room, residential corridor and laundry.",
  "A nightclub and music venue: entrance, cloakroom, main dance floor, stage/backstage, bar, lounge, kitchen, storage and managers' office.",
];

export interface WalkStep {
  from: string;
  to: string;
  via: string;
  kind: "door" | "stair";
  fromFloor: number;
  toFloor: number;
  locked: boolean;
  opening?: { x: number; y: number; width: number };
}

export interface WalkReport {
  ok: boolean;
  rooms: number;
  floors: number;
  doors: number;
  doorsOnSharedWalls: number;
  brokenDoors: string[];
  crossFloorDoors: string[];
  smallDoors: string[];
  linksWithoutDoors: string[];
  doorsWithoutLinks: string[];
  stairs: number;
  /** Reachable with a keyring: locked doors may be unlocked, stairs always work. */
  reachableRooms: number;
  unreachableRooms: string[];
  /** Reachable without needing a key (open, closed and archway doors only). */
  unlockedReachableRooms: number;
  unlockedUnreachableRooms: string[];
  lockedDoors: number;
  walk: { visited: string[]; steps: WalkStep[]; transitions: number };
  routeBrokenAt: string[];
}

interface WalkEdge {
  to: string;
  via: string;
  kind: "door" | "stair";
  locked: boolean;
  opening?: { x: number; y: number; width: number };
}

/**
 * Simulate an NPC walking room-to-room: every step crosses a real door opening
 * on a shared same-floor wall (or a stair/elevator), and every room must be
 * reachable. Locked doors are reported separately: an inhabitant with keys can
 * pass them, an unkeyed walker cannot.
 */
export function walkVariant(variant: VariantDef): WalkReport {
  const layout = layoutVariant(variant);
  const placed = new Map(layout.rooms.map((room) => [room.room.id, room]));
  const openings = new Map(layout.doors.map((placement) => [placement.door.id, placement]));
  const brokenDoors: string[] = [];
  const crossFloorDoors: string[] = [];
  const smallDoors: string[] = [];
  const doorsWithoutLinks: string[] = [];
  const linksWithoutDoors: string[] = [];
  const allEdges = new Map<string, WalkEdge[]>();
  const unlockedEdges = new Map<string, WalkEdge[]>();
  const addEdge = (map: Map<string, WalkEdge[]>, from: string, edge: WalkEdge) => {
    if (!map.has(from)) map.set(from, []);
    map.get(from)!.push(edge);
  };
  const stairs = variant.stairs ?? [];
  const lockedDoor = (door: (typeof variant.doors)[number]) =>
    door.state === "locked" || door.locked === true;
  const doorPairs = new Set<string>();

  for (const door of variant.doors) {
    const a = placed.get(door.aRoomId);
    const b = placed.get(door.bRoomId);
    if (!a || !b) {
      brokenDoors.push(`${door.id}:missing-room`);
      continue;
    }
    doorPairs.add(`${door.aRoomId}>${door.bRoomId}`);
    doorPairs.add(`${door.bRoomId}>${door.aRoomId}`);
    if (a.floor !== b.floor) {
      crossFloorDoors.push(door.id);
      continue;
    }
    const wall = sharedWall(a, b);
    if (!wall) {
      brokenDoors.push(`${door.id}:${door.aRoomId}->${door.bRoomId}`);
      continue;
    }
    const placement = openings.get(door.id);
    if (!placement || placement.width < 0.45) {
      smallDoors.push(door.id);
      continue;
    }
    const edge: WalkEdge = {
      to: door.bRoomId,
      via: door.id,
      kind: "door",
      locked: lockedDoor(door),
      opening: { x: placement.center.x, y: placement.center.y, width: placement.width },
    };
    addEdge(allEdges, door.aRoomId, edge);
    addEdge(allEdges, door.bRoomId, { ...edge, to: door.aRoomId });
    if (!edge.locked) {
      addEdge(unlockedEdges, door.aRoomId, edge);
      addEdge(unlockedEdges, door.bRoomId, { ...edge, to: door.aRoomId });
    }
  }
  for (const stair of stairs) {
    const a = placed.get(stair.fromRoomId);
    const b = placed.get(stair.toRoomId);
    if (!a || !b) continue;
    const aToB: WalkEdge = { to: b.room.id, via: stair.id, kind: "stair", locked: false };
    const bToA: WalkEdge = { to: a.room.id, via: stair.id, kind: "stair", locked: false };
    addEdge(allEdges, a.room.id, aToB);
    addEdge(allEdges, b.room.id, bToA);
    addEdge(unlockedEdges, a.room.id, aToB);
    addEdge(unlockedEdges, b.room.id, bToA);
  }
  for (const room of variant.rooms) {
    for (const roomLink of room.links ?? []) {
      if (roomLink.relation === "above" || roomLink.relation === "below") continue;
      const a = placed.get(room.id);
      const b = placed.get(roomLink.to);
      if (!a || !b || a.floor !== b.floor) continue;
      if (!doorPairs.has(`${room.id}>${roomLink.to}`)) {
        linksWithoutDoors.push(`${room.id}->${roomLink.to}`);
      }
    }
  }
  for (const door of variant.doors) {
    const a = variant.rooms.find((room) => room.id === door.aRoomId);
    const b = variant.rooms.find((room) => room.id === door.bRoomId);
    if (!a || !b) continue;
    const linked = (a.links ?? []).some((roomLink) => roomLink.to === b.id) ||
      (b.links ?? []).some((roomLink) => roomLink.to === a.id);
    if (!linked) doorsWithoutLinks.push(door.id);
  }

  const entry = variant.rooms.find((room) => room.role === "entry") ?? variant.rooms[0]!;
  const routeBrokenAt: string[] = [];
  const traverse = (
    graph: Map<string, WalkEdge[]>,
    checkOpening: boolean,
  ): { visited: string[]; steps: WalkStep[]; seen: Set<string> } => {
    const seen = new Set<string>([entry.id]);
    const stack: string[] = [entry.id];
    const visited: string[] = [];
    const steps: WalkStep[] = [];
    while (stack.length > 0) {
      const current = stack.pop()!;
      visited.push(current);
      const currentRoom = placed.get(current);
      if (!currentRoom) continue;
      for (const edge of graph.get(current) ?? []) {
        if (seen.has(edge.to)) continue;
        const nextRoom = placed.get(edge.to);
        if (!nextRoom) continue;
        if (edge.kind === "door") {
          const wall = sharedWall(currentRoom, nextRoom);
          const opening = edge.opening;
          if (!wall || !opening) {
            routeBrokenAt.push(edge.via);
            continue;
          }
          if (checkOpening) {
            const onWall =
              wall.axis === "x"
                ? Math.abs(opening.x - wall.at) < 0.01 &&
                  opening.y >= wall.start - 1e-6 &&
                  opening.y <= wall.end + 1e-6
                : Math.abs(opening.y - wall.at) < 0.01 &&
                  opening.x >= wall.start - 1e-6 &&
                  opening.x <= wall.end + 1e-6;
            if (!onWall || opening.width < 0.45) {
              routeBrokenAt.push(edge.via);
              continue;
            }
          }
        }
        seen.add(edge.to);
        stack.push(edge.to);
        steps.push({
          from: current,
          to: edge.to,
          via: edge.via,
          kind: edge.kind,
          fromFloor: currentRoom.floor,
          toFloor: nextRoom.floor,
          locked: edge.locked,
          ...(edge.opening ? { opening: edge.opening } : {}),
        });
      }
    }
    return { visited, steps, seen };
  };
  const withKeys = traverse(allEdges, true);
  const withoutKeys = traverse(unlockedEdges, true);
  const unreachableRooms = variant.rooms
    .filter((room) => !withKeys.seen.has(room.id))
    .map((room) => room.id);
  const unlockedUnreachableRooms = variant.rooms
    .filter((room) => !withoutKeys.seen.has(room.id))
    .map((room) => room.id);

  return {
    ok:
      brokenDoors.length === 0 &&
      crossFloorDoors.length === 0 &&
      smallDoors.length === 0 &&
      unreachableRooms.length === 0 &&
      routeBrokenAt.length === 0,
    rooms: variant.rooms.length,
    floors: new Set(variant.rooms.map((room) => room.floor ?? 0)).size,
    doors: variant.doors.length,
    doorsOnSharedWalls: variant.doors.length - brokenDoors.length - crossFloorDoors.length,
    brokenDoors,
    crossFloorDoors,
    smallDoors,
    linksWithoutDoors,
    doorsWithoutLinks,
    stairs: stairs.length,
    reachableRooms: withKeys.seen.size,
    unreachableRooms,
    unlockedReachableRooms: withoutKeys.seen.size,
    unlockedUnreachableRooms,
    lockedDoors: variant.doors.filter(lockedDoor).length,
    walk: { visited: withKeys.visited, steps: withKeys.steps, transitions: withKeys.steps.length },
    routeBrokenAt,
  };
}

async function generateOne(index: number, brief: string) {
  const started = Date.now();
  const result = await requestValidatedJson({
    call: (messages) => call(messages),
    initialMessages: buildWorldMessages(brief),
    validate: generatedWorldValidator,
    maxRepairs: 2,
  });
  const elapsedSec = ((Date.now() - started) / 1000).toFixed(1);
  if (!result.ok || !result.value) {
    return { index, brief, ok: false, elapsedSec, attempts: result.attempts, errors: result.errors.slice(0, 4) };
  }
  const { world, variants } = result.value;
  const artifactDir = process.env.SOAK_ARTIFACT_DIR ?? "/tmp/soak-walk-artifacts";
  mkdirSync(artifactDir, { recursive: true });
  await Bun.write(
    `${artifactDir}/${index}.json`,
    JSON.stringify({ index, brief, world, variants }, null, 2),
  );
  const reports = variants.map((variant) => ({ variant: variant.id, name: variant.name, ...walkVariant(variant) }));
  return {
    index,
    brief,
    ok: reports.every((report) => report.ok),
    elapsedSec,
    attempts: result.attempts,
    world: world.name,
    locations: world.locations.length,
    variants: variants.map((variant) => ({ id: variant.id, name: variant.name, rooms: variant.rooms.length })),
    reports,
  };
}

async function runSoak() {
  const count = Number(process.env.SOAK_COUNT ?? 1);
  const concurrency = Number(process.env.SOAK_CONCURRENCY ?? 1);
  const offset = Number(process.env.SOAK_OFFSET ?? 0);
  const briefs = BRIEFS.slice(offset, offset + count);
  const results: any[] = [];
  let cursor = 0;
  async function worker() {
    while (cursor < briefs.length) {
      const i = cursor++;
      const brief = briefs[i]!;
      try {
        const result = await generateOne(offset + i + 1, brief);
        results.push(result);
        const walk = result.reports?.[0];
        console.log(
          `#${result.index} ${result.ok ? "OK" : "FAIL"} ${result.elapsedSec}s attempts=${result.attempts}` +
            (result.world ? ` world="${result.world}" rooms=${walk?.rooms} floors=${walk?.floors} doors=${walk?.doors} shared=${walk?.doorsOnSharedWalls} broken=${walk?.brokenDoors.length} crossFloor=${walk?.crossFloorDoors.length} small=${walk?.smallDoors.length} reached=${walk?.reachableRooms}/${walk?.rooms} unlockedReached=${walk?.unlockedReachableRooms}/${walk?.rooms} linksNoDoor=${walk?.linksWithoutDoors.length}` : ` errors=${result.errors?.join(" | ")}`),
        );
        if (walk && !walk.ok) {
          console.log("   walk problems:", JSON.stringify({ broken: walk.brokenDoors.slice(0, 8), crossFloor: walk.crossFloorDoors.slice(0, 8), small: walk.smallDoors.slice(0, 8), unreachable: walk.unreachableRooms.slice(0, 8), linksNoDoor: walk.linksWithoutDoors.slice(0, 6), routeBroken: walk.routeBrokenAt.slice(0, 6) }));
        }
      } catch (error) {
        console.log(`#${offset + i + 1} ERROR ${(error as Error).message}`);
        results.push({ index: offset + i + 1, brief, ok: false, errors: [(error as Error).message] });
      }
    }
  }
  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  const sorted = results.sort((a, b) => a.index - b.index);
  const out = process.env.SOAK_OUT ?? "/tmp/soak-walk-results.json";
  await Bun.write(out, JSON.stringify(sorted, null, 2));
  console.log(`\nSUMMARY ${sorted.filter((r) => r.ok).length}/${sorted.length} ok; report: ${out}`);
}

if (import.meta.main) await runSoak();
