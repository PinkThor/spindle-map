/**
 * Strict validation for Tier 3 generated content. Validation failures are
 * returned as exact paths so the generator repair pass can quote them back.
 */

import { layoutVariant } from "./isoLayout.ts";
import {
  LIBRARY_LIMITS,
  SCHEMA_VERSION,
  type DoorDef,
  type DistrictDef,
  type DistrictWealth,
  type DistrictZone,
  type EntityTier,
  type FloorDef,
  type Importance,
  type LocationCategory,
  type LocationKind,
  type LocationPrivacy,
  type LocationScale,
  type ParkDef,
  type RelativeDirection,
  type RiverDef,
  type RoadClass,
  type RoadDef,
  type RoadNodeDef,
  type RoadNodeKind,
  type RoomDef,
  type RoomRole,
  type RoomSize,
  type RoomZone,
  type StairDef,
  type TransitLineDef,
  type VariantDef,
  type WorldDef,
  type WorldLocationDef,
  type AnchorDef,
  type Point,
} from "./schema.ts";

export interface ValidationResult<T> {
  ok: boolean;
  value?: T;
  errors: string[];
}

const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/;
const ROOM_ROLES = new Set<RoomRole>([
  "entry",
  "sleep",
  "kitchen",
  "bath",
  "living",
  "dining",
  "hall",
  "study",
  "storage",
  "other",
]);
const ROOM_SIZES = new Set<RoomSize>(["small", "medium", "large"]);
const ROOM_ZONES = new Set<RoomZone>([
  "public",
  "transit",
  "circulation",
  "service",
  "private",
  "outdoor",
  "void",
]);
const DIRECTIONS = new Set<RelativeDirection>([
  "north_of",
  "north_east_of",
  "east_of",
  "south_east_of",
  "south_of",
  "south_west_of",
  "west_of",
  "north_west_of",
  "above",
  "below",
]);
const LOCATION_CATEGORIES = new Set<LocationCategory>([
  "transit",
  "residential",
  "commercial",
  "civic",
  "leisure",
  "industrial",
  "park",
]);
const IMPORTANCE = new Set<Importance>(["primary", "secondary"]);
const TIERS = new Set<EntityTier>(["main_ensemble", "supporting_npc"]);
const DISTRICT_ZONES = new Set<DistrictZone>([
  "downtown",
  "entertainment",
  "residential",
  "waterfront",
  "civic",
  "industrial",
  "hillside",
  "campus",
  "market",
  "service",
  "rural",
  "mixed",
]);
const DISTRICT_WEALTH = new Set<DistrictWealth>([
  "elite",
  "upscale",
  "mid",
  "service",
  "industrial",
  "public",
]);
const ROAD_CLASSES = new Set<RoadClass>([
  "arterial",
  "collector",
  "local",
  "pedestrian",
  "private_drive",
]);
const ROAD_NODE_KINDS = new Set<RoadNodeKind>([
  "junction",
  "plaza",
  "roundabout",
  "gate",
  "edge",
]);
const LOCATION_KINDS = new Set<LocationKind>([
  "hq_tower",
  "office",
  "arena",
  "dome",
  "concert_hall",
  "studio",
  "estate_compound",
  "commercial",
  "shop",
  "cafe",
  "market",
  "nightlife",
  "station",
  "transit_hub",
  "hotel",
  "apartments",
  "dorm",
  "house",
  "park",
  "waterfront",
  "bridge",
  "civic",
  "school",
  "industrial",
  "plaza",
  "landmark",
  "other",
]);
const LOCATION_SCALES = new Set<LocationScale>(["monumental", "estate", "large", "medium", "small"]);
const LOCATION_PRIVACY = new Set<LocationPrivacy>(["public", "semi_private", "private_gated"]);

/** Map the newer semantic `kind` onto the legacy category when generation omits it. */
function categoryForKind(kind: unknown): LocationCategory {
  switch (kind) {
    case "estate_compound":
    case "house":
    case "apartments":
    case "dorm":
      return "residential";
    case "hotel":
    case "commercial":
    case "shop":
    case "cafe":
    case "market":
    case "nightlife":
    case "hq_tower":
    case "office":
    case "studio":
      return "commercial";
    case "arena":
    case "dome":
    case "concert_hall":
    case "park":
    case "waterfront":
    case "plaza":
    case "landmark":
      return "leisure";
    case "station":
    case "transit_hub":
    case "bridge":
      return "transit";
    case "civic":
    case "school":
      return "civic";
    case "industrial":
      return "industrial";
    default:
      return "commercial";
  }
}

function normalizeLocationInput(value: unknown): unknown {
  if (!isRecord(value)) return value;
  const next: Record<string, unknown> = { ...value };
  if (next.category === undefined && next.kind !== undefined) {
    next.category = categoryForKind(next.kind);
  }
  if (next.importance === undefined) {
    next.importance = next.isLandmark === true ? "primary" : "secondary";
  }
  return next;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function checkId(
  value: unknown,
  path: string,
  errors: string[],
): value is string {
  if (typeof value !== "string" || !SAFE_ID.test(value)) {
    errors.push(`${path} must be a safe id matching [A-Za-z0-9][A-Za-z0-9_.-]{0,63}.`);
    return false;
  }
  return true;
}

function checkString(
  value: unknown,
  path: string,
  errors: string[],
  maxLength = 200,
  allowEmpty = false,
): value is string {
  if (typeof value !== "string" || value.length > maxLength || (!allowEmpty && !value.trim())) {
    errors.push(
      `${path} must be ${allowEmpty ? "a string" : "a non-empty string"} of at most ${maxLength} characters.`,
    );
    return false;
  }
  return true;
}

function checkNumber(value: unknown, path: string, errors: string[]): value is number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    errors.push(`${path} must be a finite number.`);
    return false;
  }
  return true;
}

function checkNormalized(value: unknown, path: string, errors: string[]): value is number {
  if (!checkNumber(value, path, errors)) return false;
  if (value < 0 || value > 1) {
    errors.push(`${path} must be normalized in [0, 1].`);
    return false;
  }
  return true;
}

function checkArray(value: unknown, path: string, errors: string[], min = 0, max = 10000) {
  if (!Array.isArray(value)) {
    errors.push(`${path} must be an array.`);
    return false;
  }
  if (value.length < min || value.length > max) {
    errors.push(`${path} must contain between ${min} and ${max} items.`);
    return false;
  }
  return true;
}

function validatePoint(value: unknown, path: string, errors: string[]): value is Point {
  if (!isRecord(value)) {
    errors.push(`${path} must be a point with normalized x and y.`);
    return false;
  }
  return (
    checkNormalized(value.x, `${path}.x`, errors) &&
    checkNormalized(value.y, `${path}.y`, errors)
  );
}

function validatePoints(
  value: unknown,
  path: string,
  errors: string[],
  min: number,
): value is Point[] {
  if (!checkArray(value, path, errors, min, 2000)) return false;
  let ok = true;
  (value as unknown[]).forEach((point, index) => {
    if (!validatePoint(point, `${path}[${index}]`, errors)) ok = false;
  });
  return ok;
}

function validateDistrict(value: unknown, path: string, errors: string[]): value is DistrictDef {
  if (!isRecord(value)) {
    errors.push(`${path} must be an object.`);
    return false;
  }
  let ok = true;
  if (!checkId(value.id, `${path}.id`, errors)) ok = false;
  if (!checkString(value.name, `${path}.name`, errors, 120)) ok = false;
  if (!checkArray(value.polygon, `${path}.polygon`, errors, 3, 64)) ok = false;
  else if (!validatePoints(value.polygon, `${path}.polygon`, errors, 3)) ok = false;
  if (value.zone !== undefined && !DISTRICT_ZONES.has(value.zone as DistrictZone)) {
    errors.push(`${path}.zone must be one of ${[...DISTRICT_ZONES].join(", ")}.`);
    ok = false;
  }
  if (value.wealth !== undefined && !DISTRICT_WEALTH.has(value.wealth as DistrictWealth)) {
    errors.push(`${path}.wealth must be one of ${[...DISTRICT_WEALTH].join(", ")}.`);
    ok = false;
  }
  if (value.elevation !== undefined && ![0, 1, 2].includes(value.elevation as number)) {
    errors.push(`${path}.elevation must be 0, 1 or 2.`);
    ok = false;
  }
  if (value.adjacency !== undefined) {
    if (!Array.isArray(value.adjacency) || value.adjacency.length > 32) {
      errors.push(`${path}.adjacency must be an array of at most 32 district ids.`);
      ok = false;
    } else {
      value.adjacency.forEach((entry, index) => {
        if (!checkId(entry, `${path}.adjacency[${index}]`, errors)) ok = false;
      });
    }
  }
  for (const key of ["character", "architecture", "signatureLandmark", "streetNaming"] as const) {
    if (value[key] !== undefined && !checkString(value[key], `${path}.${key}`, errors, 200)) ok = false;
  }
  return ok;
}

function validateLocationInternal(
  value: unknown,
  path: string,
  errors: string[],
): value is WorldLocationDef {
  if (!isRecord(value)) {
    errors.push(`${path} must be an object.`);
    return false;
  }
  let ok = true;
  if (!checkId(value.id, `${path}.id`, errors)) ok = false;
  if (!checkString(value.name, `${path}.name`, errors, 120)) ok = false;
  if (!LOCATION_CATEGORIES.has(value.category as LocationCategory)) {
    errors.push(`${path}.category must be one of ${[...LOCATION_CATEGORIES].join(", ")}.`);
    ok = false;
  }
  if (!IMPORTANCE.has(value.importance as Importance)) {
    errors.push(`${path}.importance must be "primary" or "secondary".`);
    ok = false;
  }
  if (!checkNormalized(value.x, `${path}.x`, errors)) ok = false;
  if (!checkNormalized(value.y, `${path}.y`, errors)) ok = false;
  if (value.districtId !== undefined) {
    if (!checkId(value.districtId, `${path}.districtId`, errors)) ok = false;
  }
  if (value.slotId !== undefined) {
    if (!checkId(value.slotId, `${path}.slotId`, errors)) ok = false;
  }
  if (value.roadId !== undefined) {
    if (!checkId(value.roadId, `${path}.roadId`, errors)) ok = false;
  }
  if (value.kind !== undefined && !LOCATION_KINDS.has(value.kind as LocationKind)) {
    errors.push(`${path}.kind must be one of ${[...LOCATION_KINDS].join(", ")}.`);
    ok = false;
  }
  if (value.scale !== undefined && !LOCATION_SCALES.has(value.scale as LocationScale)) {
    errors.push(`${path}.scale must be one of ${[...LOCATION_SCALES].join(", ")}.`);
    ok = false;
  }
  if (value.privacy !== undefined && !LOCATION_PRIVACY.has(value.privacy as LocationPrivacy)) {
    errors.push(`${path}.privacy must be one of ${[...LOCATION_PRIVACY].join(", ")}.`);
    ok = false;
  }
  if (value.isLandmark !== undefined && typeof value.isLandmark !== "boolean") {
    errors.push(`${path}.isLandmark must be a boolean.`);
    ok = false;
  }
  for (const key of ["description", "purpose", "owner", "faction", "archStyle", "entranceMotif"] as const) {
    if (value[key] !== undefined && !checkString(value[key], `${path}.${key}`, errors, 240)) ok = false;
  }
  if (value.storeyHint !== undefined) {
    if (!Number.isInteger(value.storeyHint) || (value.storeyHint as number) < 1 || (value.storeyHint as number) > 20) {
      errors.push(`${path}.storeyHint must be an integer from 1 to 20.`);
      ok = false;
    }
  }
  if (value.sceneHooks !== undefined) {
    if (!checkArray(value.sceneHooks, `${path}.sceneHooks`, errors, 0, 6)) ok = false;
    else {
      (value.sceneHooks as unknown[]).forEach((hook, index) => {
        if (!checkString(hook, `${path}.sceneHooks[${index}]`, errors, 160)) ok = false;
      });
    }
  }
  return ok;
}

function validatePolyline(value: unknown, path: string, errors: string[]): value is Point[] {
  if (!checkArray(value, path, errors, 2, 2000)) return false;
  return validatePoints(value, path, errors, 2);
}

function validateRoadNode(value: unknown, path: string, errors: string[]): value is RoadNodeDef {
  if (!isRecord(value)) {
    errors.push(`${path} must be an object.`);
    return false;
  }
  let ok = true;
  if (!checkId(value.id, `${path}.id`, errors)) ok = false;
  if (!checkNormalized(value.x, `${path}.x`, errors)) ok = false;
  if (!checkNormalized(value.y, `${path}.y`, errors)) ok = false;
  if (!ROAD_NODE_KINDS.has(value.kind as RoadNodeKind)) {
    errors.push(`${path}.kind must be one of ${[...ROAD_NODE_KINDS].join(", ")}.`);
    ok = false;
  }
  return ok;
}

function validateRoad(
  value: unknown,
  path: string,
  errors: string[],
  roadNodeIds: Set<string>,
): value is RoadDef {
  if (!isRecord(value)) {
    errors.push(`${path} must be an object.`);
    return false;
  }
  let ok = true;
  if (!checkId(value.id, `${path}.id`, errors)) ok = false;
  if (!checkString(value.name, `${path}.name`, errors, 120)) ok = false;
  if (value.class !== undefined && !ROAD_CLASSES.has(value.class as RoadClass)) {
    errors.push(`${path}.class must be one of ${[...ROAD_CLASSES].join(", ")}.`);
    ok = false;
  }
  let nodeOk = false;
  if (value.nodeIds !== undefined) {
    if (!checkArray(value.nodeIds, `${path}.nodeIds`, errors, 2, 200)) ok = false;
    else {
      nodeOk = true;
      (value.nodeIds as unknown[]).forEach((nodeId, index) => {
        if (typeof nodeId !== "string" || !roadNodeIds.has(nodeId)) {
          errors.push(`${path}.nodeIds[${index}] references an unknown road node.`);
          nodeOk = false;
          ok = false;
        }
      });
    }
  }
  const hasPoints = value.points !== undefined;
  if (!hasPoints && !nodeOk) {
    errors.push(`${path} needs either a points polyline or two or more nodeIds.`);
    ok = false;
  }
  if (hasPoints) {
    if (!validatePolyline(value.points, `${path}.points`, errors)) ok = false;
  }
  return ok;
}

function validateTransit(
  value: unknown,
  path: string,
  errors: string[],
  locationIds: Set<string>,
): value is TransitLineDef {
  if (!isRecord(value)) {
    errors.push(`${path} must be an object.`);
    return false;
  }
  let ok = true;
  if (!checkId(value.id, `${path}.id`, errors)) ok = false;
  if (!checkString(value.name, `${path}.name`, errors, 120)) ok = false;
  if (!validatePolyline(value.points, `${path}.points`, errors)) ok = false;
  if (!checkArray(value.stopIds, `${path}.stopIds`, errors, 1, 200)) ok = false;
  else {
    (value.stopIds as unknown[]).forEach((stop, index) => {
      if (typeof stop !== "string" || !locationIds.has(stop)) {
        errors.push(`${path}.stopIds[${index}] references an unknown location.`);
        ok = false;
      }
    });
  }
  return ok;
}

function validateRiver(value: unknown, path: string, errors: string[]): value is RiverDef {
  if (!isRecord(value)) {
    errors.push(`${path} must be an object.`);
    return false;
  }
  let ok = true;
  if (!checkId(value.id, `${path}.id`, errors)) ok = false;
  if (!checkString(value.name, `${path}.name`, errors, 120)) ok = false;
  if (!validatePolyline(value.points, `${path}.points`, errors)) ok = false;
  if (!["thin", "medium", "wide"].includes(String(value.width))) {
    errors.push(`${path}.width must be "thin", "medium" or "wide".`);
    ok = false;
  }
  return ok;
}

function validatePark(value: unknown, path: string, errors: string[]): value is ParkDef {
  if (!isRecord(value)) {
    errors.push(`${path} must be an object.`);
    return false;
  }
  let ok = true;
  if (!checkId(value.id, `${path}.id`, errors)) ok = false;
  if (!checkString(value.name, `${path}.name`, errors, 120)) ok = false;
  if (!validatePoints(value.polygon, `${path}.polygon`, errors, 3)) ok = false;
  return ok;
}

export function validateWorld(value: unknown): ValidationResult<WorldDef> {
  const errors: string[] = [];
  if (!isRecord(value)) {
    return { ok: false, errors: ["world must be an object."] };
  }
  const normalizedWorld: Record<string, unknown> = { ...value };
  if (Array.isArray(value.locations)) {
    normalizedWorld.locations = value.locations.map(normalizeLocationInput);
  }
  if (value.schemaVersion !== SCHEMA_VERSION) {
    errors.push(`world.schemaVersion must be ${SCHEMA_VERSION}.`);
  }
  checkId(value.id, "world.id", errors);
  checkString(value.name, "world.name", errors, 120);
  if (value.subtitle !== undefined) checkString(value.subtitle, "world.subtitle", errors, 240, true);
  if (value.origin !== undefined && !["fixture", "imported", "generated"].includes(String(value.origin))) {
    errors.push('world.origin must be "fixture", "imported" or "generated".');
  }
  if (
    value.layoutArchetype !== undefined &&
    !["planned_grid", "organic_hamlet"].includes(String(value.layoutArchetype))
  ) {
    errors.push('world.layoutArchetype must be "planned_grid" or "organic_hamlet".');
  }
  if (!checkArray(value.districts, "world.districts", errors, 1, 100)) {
    return { ok: false, errors };
  }
  if (!checkArray(value.locations, "world.locations", errors, 1, LIBRARY_LIMITS.macroLocations)) {
    return { ok: false, errors };
  }
  const districtIds = new Set<string>();
  const districts = value.districts as unknown[];
  const locations = normalizedWorld.locations as unknown[];
  districts.forEach((district, index) => {
    const path = `world.districts[${index}]`;
    if (validateDistrict(district, path, errors) && districtIds.has(district.id)) {
      errors.push(`${path}.id duplicates another district.`);
    }
    if (isRecord(district) && typeof district.id === "string") districtIds.add(district.id);
  });
  districts.forEach((district, index) => {
    if (!isRecord(district) || !Array.isArray(district.adjacency)) return;
    district.adjacency.forEach((neighbor, neighborIndex) => {
      if (typeof neighbor === "string" && !districtIds.has(neighbor)) {
        errors.push(
          `world.districts[${index}].adjacency[${neighborIndex}] references an unknown district.`,
        );
      }
    });
  });
  const locationIds = new Set<string>();
  const pendingRoadIds = new Set<string>();
  locations.forEach((location, index) => {
    const path = `world.locations[${index}]`;
    if (validateLocationInternal(location, path, errors)) {
      if (locationIds.has(location.id)) errors.push(`${path}.id duplicates another location.`);
      if (location.districtId && !districtIds.has(location.districtId)) {
        errors.push(`${path}.districtId references an unknown district.`);
      }
      if (location.roadId) pendingRoadIds.add(location.roadId);
    }
    if (isRecord(location) && typeof location.id === "string") locationIds.add(location.id);
  });
  const roadNodeIds = new Set<string>();
  if (value.roadNodes !== undefined) {
    if (!checkArray(value.roadNodes, "world.roadNodes", errors, 0, 1000)) {
      return { ok: false, errors };
    }
    (value.roadNodes as unknown[]).forEach((node, index) => {
      const path = `world.roadNodes[${index}]`;
      if (validateRoadNode(node, path, errors) && roadNodeIds.has(node.id)) {
        errors.push(`${path}.id duplicates another road node.`);
      }
      if (isRecord(node) && typeof node.id === "string") roadNodeIds.add(node.id);
    });
  }
  const roadIds = new Set<string>();
  if (!checkArray(value.roads, "world.roads", errors, 0, 500)) {
    return { ok: false, errors };
  }
  (value.roads as unknown[]).forEach((road, index) => {
    const path = `world.roads[${index}]`;
    if (validateRoad(road, path, errors, roadNodeIds) && roadIds.has(road.id)) {
      errors.push(`${path}.id duplicates another road.`);
    }
    if (isRecord(road) && typeof road.id === "string") roadIds.add(road.id);
  });
  for (const roadId of pendingRoadIds) {
    if (!roadIds.has(roadId)) {
      const locationIndex = locations.findIndex(
        (location) => isRecord(location) && location.roadId === roadId,
      );
      errors.push(`world.locations[${Math.max(0, locationIndex)}].roadId references a road missing from world.roads.`);
    }
  }
  const arrays: Array<[string, unknown, (item: unknown, path: string) => void, number]> = [
    ["transitLines", value.transitLines, (item, path) => validateTransit(item, path, errors, locationIds), 0],
    ["rivers", value.rivers, (item, path) => validateRiver(item, path, errors), 0],
    ["parks", value.parks, (item, path) => validatePark(item, path, errors), 0],
  ];
  for (const [key, raw, validate, min] of arrays) {
    if (!checkArray(raw, `world.${key}`, errors, min, 500)) continue;
    (raw as unknown[]).forEach((item, index) => validate(item, `world.${key}[${index}]`));
  }
  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: normalizedWorld as unknown as WorldDef, errors: [] };
}

function validateFloor(value: unknown, path: string, errors: string[]): value is FloorDef {
  if (!isRecord(value)) {
    errors.push(`${path} must be an object.`);
    return false;
  }
  let ok = true;
  if (!checkNumber(value.z, `${path}.z`, errors)) ok = false;
  else if (!Number.isInteger(value.z)) {
    errors.push(`${path}.z must be an integer.`);
    ok = false;
  }
  if (!checkString(value.name, `${path}.name`, errors, 80)) ok = false;
  return ok;
}

function validateRoom(
  value: unknown,
  path: string,
  errors: string[],
  roomIds: Set<string>,
): value is RoomDef {
  if (!isRecord(value)) {
    errors.push(`${path} must be an object.`);
    return false;
  }
  let ok = true;
  if (!checkId(value.id, `${path}.id`, errors)) ok = false;
  if (!checkString(value.name, `${path}.name`, errors, 120)) ok = false;
  if (!ROOM_ROLES.has(value.role as RoomRole)) {
    errors.push(`${path}.role must be one of ${[...ROOM_ROLES].join(", ")}.`);
    ok = false;
  }
  if (!ROOM_SIZES.has(value.size as RoomSize)) {
    errors.push(`${path}.size must be "small", "medium" or "large".`);
    ok = false;
  }
  if (value.floor !== undefined) {
    if (!checkNumber(value.floor, `${path}.floor`, errors)) ok = false;
    else if (!Number.isInteger(value.floor)) {
      errors.push(`${path}.floor must be an integer.`);
      ok = false;
    }
  }
  if (value.links !== undefined) {
    if (!checkArray(value.links, `${path}.links`, errors, 0, 64)) ok = false;
    else {
      (value.links as unknown[]).forEach((link, index) => {
        const linkPath = `${path}.links[${index}]`;
        if (!isRecord(link)) {
          errors.push(`${linkPath} must be an object.`);
          ok = false;
          return;
        }
        if (typeof link.to !== "string" || !roomIds.has(link.to)) {
          errors.push(`${linkPath}.to references an unknown room.`);
          ok = false;
        }
        if (!DIRECTIONS.has(link.relation as RelativeDirection)) {
          errors.push(`${linkPath}.relation must be a relative direction.`);
          ok = false;
        }
      });
    }
  }
  if (value.zone !== undefined && !ROOM_ZONES.has(value.zone as RoomZone)) {
    errors.push(`${path}.zone must be one of ${[...ROOM_ZONES].join(", ")}.`);
    ok = false;
  }
  if (value.sizeOverride !== undefined) {
    if (
      !isRecord(value.sizeOverride) ||
      typeof value.sizeOverride.w !== "number" ||
      typeof value.sizeOverride.h !== "number" ||
      value.sizeOverride.w < 1 ||
      value.sizeOverride.h < 1 ||
      value.sizeOverride.w > 64 ||
      value.sizeOverride.h > 64
    ) {
      errors.push(`${path}.sizeOverride must be { w, h } with sizes 1..64.`);
      ok = false;
    }
  }
  if (value.manualLayoutOffset !== undefined) {
    if (!isRecord(value.manualLayoutOffset)) {
      errors.push(`${path}.manualLayoutOffset must be an object with integer x and y.`);
      ok = false;
    } else if (
      !Number.isInteger(value.manualLayoutOffset.x) ||
      !Number.isInteger(value.manualLayoutOffset.y)
    ) {
      errors.push(`${path}.manualLayoutOffset must be an object with integer x and y.`);
      ok = false;
    }
  }
  return ok;
}

function validateAnchor(
  value: unknown,
  path: string,
  errors: string[],
  roomIds: Set<string>,
): value is AnchorDef {
  if (!isRecord(value)) {
    errors.push(`${path} must be an object.`);
    return false;
  }
  let ok = true;
  if (!checkId(value.id, `${path}.id`, errors)) ok = false;
  if (typeof value.roomId !== "string" || !roomIds.has(value.roomId)) {
    errors.push(`${path}.roomId references an unknown room.`);
    ok = false;
  }
  if (!checkString(value.label, `${path}.label`, errors, 120)) ok = false;
  if (!checkString(value.semanticTag, `${path}.semanticTag`, errors, 80)) ok = false;
  if (value.furnitureKind !== undefined) {
    if (!checkString(value.furnitureKind, `${path}.furnitureKind`, errors, 60)) ok = false;
  }
  if (value.contents !== undefined) {
    if (!Array.isArray(value.contents) || value.contents.length > 64) {
      errors.push(`${path}.contents must be an array of at most 64 strings.`);
      ok = false;
    } else {
      value.contents.forEach((entry, index) => {
        if (typeof entry !== "string" || entry.length === 0 || entry.length > 120) {
          errors.push(`${path}.contents[${index}] must be a non-empty string of at most 120 characters.`);
          ok = false;
        }
      });
    }
  }
  if (
    value.placement !== undefined &&
    !["floor", "wall", "under_stair"].includes(String(value.placement))
  ) {
    errors.push(`${path}.placement must be "floor", "wall" or "under_stair".`);
    ok = false;
  }
  return ok;
}

function validateDoor(
  value: unknown,
  path: string,
  errors: string[],
  roomIds: Set<string>,
): value is DoorDef {
  if (!isRecord(value)) {
    errors.push(`${path} must be an object.`);
    return false;
  }
  let ok = true;
  if (!checkId(value.id, `${path}.id`, errors)) ok = false;
  for (const key of ["aRoomId", "bRoomId"] as const) {
    if (key === "bRoomId" && value[key] === "__exterior__") continue;
    if (typeof value[key] !== "string" || !roomIds.has(value[key] as string)) {
      errors.push(`${path}.${key} references an unknown room.`);
      ok = false;
    }
  }
  if (value.locked !== undefined && typeof value.locked !== "boolean") {
    errors.push(`${path}.locked must be a boolean.`);
    ok = false;
  }
  if (
    value.state !== undefined &&
    !["open", "closed", "locked", "archway"].includes(String(value.state))
  ) {
    errors.push(`${path}.state must be "open", "closed", "locked" or "archway".`);
    ok = false;
  }
  if (value.hinge !== undefined && !["a", "b"].includes(String(value.hinge))) {
    errors.push(`${path}.hinge must be "a" or "b".`);
    ok = false;
  }
  if (value.exterior !== undefined && typeof value.exterior !== "boolean") {
    errors.push(`${path}.exterior must be a boolean.`);
    ok = false;
  }
  return ok;
}

function validateStair(
  value: unknown,
  path: string,
  errors: string[],
  roomIds: Set<string>,
): value is StairDef {
  if (!isRecord(value)) {
    errors.push(`${path} must be an object.`);
    return false;
  }
  let ok = true;
  if (!checkId(value.id, `${path}.id`, errors)) ok = false;
  for (const key of ["fromRoomId", "toRoomId"] as const) {
    if (typeof value[key] !== "string" || !roomIds.has(value[key] as string)) {
      errors.push(`${path}.${key} references an unknown room.`);
      ok = false;
    }
  }
  if (!["stairs", "ladder", "trapdoor", "elevator"].includes(String(value.kind))) {
    errors.push(`${path}.kind must be "stairs", "ladder", "trapdoor" or "elevator".`);
    ok = false;
  }
  if (value.locked !== undefined && typeof value.locked !== "boolean") {
    errors.push(`${path}.locked must be a boolean.`);
    ok = false;
  }
  return ok;
}

function validateWindow(
  value: unknown,
  path: string,
  errors: string[],
  roomIds: Set<string>,
): boolean {
  if (!isRecord(value)) {
    errors.push(`${path} must be an object.`);
    return false;
  }
  let ok = true;
  if (!checkId(value.id, `${path}.id`, errors)) ok = false;
  if (typeof value.roomId !== "string" || !roomIds.has(value.roomId)) {
    errors.push(`${path}.roomId references an unknown room.`);
    ok = false;
  }
  if (!["n", "s", "e", "w"].includes(String(value.wall))) {
    errors.push(`${path}.wall must be "n", "s", "e" or "w".`);
    ok = false;
  }
  if (value.offset !== undefined && (typeof value.offset !== "number" || value.offset < 0 || value.offset > 1)) {
    errors.push(`${path}.offset must be a number between 0 and 1.`);
    ok = false;
  }
  if (value.width !== undefined && (typeof value.width !== "number" || value.width < 0.05 || value.width > 1)) {
    errors.push(`${path}.width must be a number between 0.05 and 1.`);
    ok = false;
  }
  if (value.style !== undefined && !["wide", "small", "tall", "bay"].includes(String(value.style))) {
    errors.push(`${path}.style must be "wide", "small", "tall" or "bay".`);
    ok = false;
  }
  if (value.frosted !== undefined && typeof value.frosted !== "boolean") {
    errors.push(`${path}.frosted must be a boolean.`);
    ok = false;
  }
  if (value.curtain !== undefined && typeof value.curtain !== "boolean") {
    errors.push(`${path}.curtain must be a boolean.`);
    ok = false;
  }
  return ok;
}

/**
 * Validate a variant and its isometric layout. A layout warning is treated as
 * an error for generated content: repair can fix overlaps/disconnections
 * before anything reaches the library.
 */
export function validateVariant(
  value: unknown,
  options: { skipLayout?: boolean } = {},
): ValidationResult<VariantDef> {
  const errors: string[] = [];
  if (!isRecord(value)) return { ok: false, errors: ["variant must be an object."] };
  if (value.schemaVersion !== SCHEMA_VERSION) {
    errors.push(`variant.schemaVersion must be ${SCHEMA_VERSION}.`);
  }
  checkId(value.id, "variant.id", errors);
  checkId(value.slotId, "variant.slotId", errors);
  checkString(value.name, "variant.name", errors, 120);
  if (value.description !== undefined) {
    checkString(value.description, "variant.description", errors, 500, true);
  }
  if (value.revision !== undefined) {
    if (
      typeof value.revision !== "number" ||
      !Number.isInteger(value.revision) ||
      value.revision < 0
    ) {
      errors.push("variant.revision must be a non-negative integer.");
    }
  }
  if (value.updatedAt !== undefined) {
    if (
      typeof value.updatedAt !== "number" ||
      !Number.isFinite(value.updatedAt) ||
      value.updatedAt < 0
    ) {
      errors.push("variant.updatedAt must be a non-negative epoch millisecond number.");
    }
  }
  if (!checkArray(value.floors, "variant.floors", errors, 1, LIBRARY_LIMITS.floorsPerVariant)) {
    return { ok: false, errors };
  }
  const floorZ = new Set<number>();
  (value.floors as unknown[]).forEach((floor, index) => {
    const path = `variant.floors[${index}]`;
    if (validateFloor(floor, path, errors)) {
      if (floorZ.has(floor.z)) errors.push(`${path}.z duplicates another floor.`);
      floorZ.add(floor.z);
    }
  });
  if (!checkArray(value.rooms, "variant.rooms", errors, 1, LIBRARY_LIMITS.roomsPerVariant)) {
    return { ok: false, errors };
  }
  const rooms = value.rooms as unknown[];
  const roomIds = new Set<string>();
  rooms.forEach((room) => {
    if (isRecord(room) && typeof room.id === "string") roomIds.add(room.id);
  });
  const roomIdCount = new Map<string, number>();
  rooms.forEach((room, index) => {
    const path = `variant.rooms[${index}]`;
    if (isRecord(room) && typeof room.id === "string") {
      roomIdCount.set(room.id, (roomIdCount.get(room.id) ?? 0) + 1);
    }
    if (validateRoom(room, path, errors, roomIds)) {
      if (room.floor !== undefined && !floorZ.has(room.floor)) {
        errors.push(`${path}.floor references a floor missing from variant.floors.`);
      }
    }
  });
  for (const [id, count] of roomIdCount) {
    if (count > 1) errors.push(`variant.rooms contains duplicate id "${id}".`);
  }
  for (const [key, validate, max] of [
    ["anchors", validateAnchor, 512],
    ["doors", validateDoor, 512],
    ["stairs", validateStair, 128],
  ] as const) {
    const raw = (value as Record<string, unknown>)[key];
    if (!checkArray(raw, `variant.${key}`, errors, 0, max)) continue;
    const seen = new Set<string>();
    (raw as unknown[]).forEach((item, index) => {
      const path = `variant.${key}[${index}]`;
      if (isRecord(item) && typeof item.id === "string") {
        if (seen.has(item.id)) errors.push(`${path}.id duplicates another ${key} entry.`);
        seen.add(item.id);
      }
      validate(item as never, path, errors, roomIds);
    });
  }
  const anchorCounts = new Map<string, number>();
  if (Array.isArray(value.anchors)) {
    for (const anchor of value.anchors) {
      if (isRecord(anchor) && typeof anchor.roomId === "string") {
        anchorCounts.set(anchor.roomId, (anchorCounts.get(anchor.roomId) ?? 0) + 1);
      }
    }
    for (const [roomId, count] of anchorCounts) {
      if (count > LIBRARY_LIMITS.anchorsPerRoom) {
        errors.push(`variant room "${roomId}" has ${count} anchors (limit ${LIBRARY_LIMITS.anchorsPerRoom}).`);
      }
    }
  }
  if (value.windows !== undefined) {
    if (!Array.isArray(value.windows) || value.windows.length > 512) {
      errors.push("variant.windows must be an array of at most 512 entries.");
    } else {
      const seen = new Set<string>();
      value.windows.forEach((window, index) => {
        const path = `variant.windows[${index}]`;
        if (isRecord(window) && typeof window.id === "string") {
          if (seen.has(window.id)) errors.push(`${path}.id duplicates another window.`);
          seen.add(window.id);
        }
        validateWindow(window, path, errors, roomIds);
      });
    }
  }
  if (errors.length > 0) return { ok: false, errors };
  const typed = value as unknown as VariantDef;
  if (options.skipLayout) return { ok: true, value: typed, errors: [] };
  const layout = layoutVariant(typed);
  for (const warning of layout.warnings) {
    // LAYOUT_CONFLICT is only a lost directional hint now: the solver still
    // seats both rooms on real shared walls, so it must not fail generation.
    if (warning.code === "LAYOUT_CONFLICT") continue;
    errors.push(`layout ${warning.code} for room ${warning.roomId}: ${warning.message}`);
  }
  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: typed, errors: [] };
}

export function validateLocation(value: unknown): ValidationResult<WorldLocationDef> {
  const errors: string[] = [];
  const normalized = normalizeLocationInput(value);
  const ok = validateLocationInternal(normalized, "location", errors);
  return ok ? { ok: true, value: normalized as WorldLocationDef, errors: [] } : { ok: false, errors };
}

/**
 * Generated worlds are macro-only. Interiors are generated separately, one
 * place at a time, so the validator deliberately ignores any variant block a
 * provider might still return and never requires a slot or starter variant.
 */
export function validateGeneratedWorld(
  worldValue: unknown,
  _variantsValue?: unknown,
): ValidationResult<{ world: WorldDef; variants: VariantDef[] }> {
  const errors: string[] = [];
  const worldResult = validateWorld(worldValue);
  errors.push(...worldResult.errors);
  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: { world: worldResult.value!, variants: [] },
    errors: [],
  };
}

export function validateTierValue(value: unknown): boolean {
  return TIERS.has(value as EntityTier);
}
