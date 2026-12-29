import {
  distancePointToPolyline,
  hashString,
  mulberry32,
  pointInPolygon,
  polygonArea,
  polygonBounds,
  segmentIntersection,
} from "./geometry.ts";
import type { Point, Polygon, WorldDef } from "./schema.ts";

export type MacroLod = "low" | "high";

export interface MacroBlock {
  id: string;
  districtId: string;
  polygon: Polygon;
}

export interface MacroSideStreet {
  id: string;
  districtId: string;
  a: Point;
  b: Point;
}

export interface RailTie {
  id: string;
  a: Point;
  b: Point;
}

export interface BridgeMarker {
  id: string;
  point: Point;
  angle: number;
  kind: "road" | "rail";
}

export interface MacroGeometry {
  detail: MacroLod;
  blocks: MacroBlock[];
  sideStreets: MacroSideStreet[];
  railTies: RailTie[];
  bridges: BridgeMarker[];
}

const RIVER_WIDTH: Record<string, number> = {
  thin: 0.012,
  medium: 0.019,
  wide: 0.028,
};

function blockedPoint(world: WorldDef, point: Point): boolean {
  for (const park of world.parks) {
    if (pointInPolygon(point, park.polygon)) return true;
  }
  for (const river of world.rivers) {
    if (distancePointToPolyline(point, river.points) < (RIVER_WIDTH[river.width] ?? 0.019) + 0.006) {
      return true;
    }
  }
  for (const road of world.roads) {
    if (!road.points) continue;
    if (distancePointToPolyline(point, road.points) < 0.014) return true;
  }
  return false;
}

function roundKey(point: Point): string {
  return `${point.x.toFixed(4)},${point.y.toFixed(4)}`;
}

/**
 * Deterministic city-block and side-street synthesis. The LLM owns the town's
 * districts, nodes, arterials, transit, river and parks; the renderer fills in
 * the un-authored texture here without touching the authored geometry.
 */
export function synthesizeMacroGeometry(world: WorldDef, detail: MacroLod = "high"): MacroGeometry {
  const cell = detail === "low" ? 0.07 : 0.043;
  const blocks: MacroBlock[] = [];
  const sideStreets: MacroSideStreet[] = [];
  const blockKeys = new Set<string>();
  const streetKeys = new Set<string>();
  const districts = [...world.districts].sort(
    (a, b) => polygonArea(b.polygon) - polygonArea(a.polygon),
  );

  for (const district of districts) {
    if (district.polygon.length < 3) continue;
    const bounds = polygonBounds(district.polygon);
    const seed = hashString(`${world.id}:${district.id}`);
    const rng = mulberry32(seed);

    for (let x = bounds.minX; x <= bounds.maxX + 1e-9; x += cell) {
      for (let y = bounds.minY; y < bounds.maxY; y += cell) {
        const a = { x, y };
        const b = { x, y: Math.min(bounds.maxY, y + cell) };
        const midpoint = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        if (!pointInPolygon(midpoint, district.polygon) || blockedPoint(world, midpoint)) continue;
        const key = `${roundKey(a)}|${roundKey(b)}`;
        if (streetKeys.has(key)) continue;
        streetKeys.add(key);
        sideStreets.push({
          id: `ss_${district.id}_${sideStreets.length}`,
          districtId: district.id,
          a,
          b,
        });
      }
    }

    for (let y = bounds.minY; y <= bounds.maxY + 1e-9; y += cell) {
      for (let x = bounds.minX; x < bounds.maxX; x += cell) {
        const a = { x, y };
        const b = { x: Math.min(bounds.maxX, x + cell), y };
        const midpoint = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        if (!pointInPolygon(midpoint, district.polygon) || blockedPoint(world, midpoint)) continue;
        const key = `${roundKey(a)}|${roundKey(b)}`;
        if (streetKeys.has(key)) continue;
        streetKeys.add(key);
        sideStreets.push({
          id: `ss_${district.id}_${sideStreets.length}`,
          districtId: district.id,
          a,
          b,
        });
      }
    }

    for (let y = bounds.minY; y < bounds.maxY; y += cell) {
      for (let x = bounds.minX; x < bounds.maxX; x += cell) {
        const corners = [
          { x, y },
          { x: x + cell, y },
          { x: x + cell, y: y + cell },
          { x, y: y + cell },
        ];
        if (!corners.every((corner) => pointInPolygon(corner, district.polygon))) continue;
        const midpoint = { x: x + cell / 2, y: y + cell / 2 };
        if (blockedPoint(world, midpoint)) continue;
        const key = roundKey(midpoint);
        if (blockKeys.has(key)) continue;
        blockKeys.add(key);
        const inset = cell * (detail === "low" ? 0.16 : 0.18);
        const wobble = (rng() - 0.5) * cell * 0.02;
        blocks.push({
          id: `blk_${district.id}_${blocks.length}`,
          districtId: district.id,
          polygon: [
            { x: x + inset + wobble, y: y + inset },
            { x: x + cell - inset, y: y + inset + wobble },
            { x: x + cell - inset, y: y + cell - inset },
            { x: x + inset, y: y + cell - inset - wobble },
          ],
        });
      }
    }
  }

  const railTies: RailTie[] = [];
  for (const line of world.transitLines) {
    for (let p = 0; p < line.points.length - 1; p += 1) {
      const start = line.points[p]!;
      const end = line.points[p + 1]!;
      const dx = end.x - start.x;
      const dy = end.y - start.y;
      const length = Math.hypot(dx, dy);
      if (length < 1e-9) continue;
      const normal = { x: -dy / length, y: dx / length };
      const ties = Math.max(1, Math.floor(length / 0.028));
      for (let i = 0; i <= ties; i += 1) {
        const t = i / ties;
        const point = { x: start.x + dx * t, y: start.y + dy * t };
        const half = 0.0065;
        railTies.push({
          id: `tie_${line.id}_${railTies.length}`,
          a: { x: point.x - normal.x * half, y: point.y - normal.y * half },
          b: { x: point.x + normal.x * half, y: point.y + normal.y * half },
        });
      }
    }
  }

  const bridges: BridgeMarker[] = [];
  const addBridges = (
    kind: BridgeMarker["kind"],
    lines: { id: string; points: Point[] }[],
  ) => {
    for (const line of lines) {
      for (const river of world.rivers) {
        for (let a = 0; a < line.points.length - 1; a += 1) {
          const start = line.points[a]!;
          const end = line.points[a + 1]!;
          for (let b = 0; b < river.points.length - 1; b += 1) {
            const hit = segmentIntersection(start, end, river.points[b]!, river.points[b + 1]!);
            if (!hit) continue;
            bridges.push({
              id: `bridge_${kind}_${line.id}_${bridges.length}`,
              point: hit,
              angle: Math.atan2(end.y - start.y, end.x - start.x),
              kind,
            });
          }
        }
      }
    }
  };
  addBridges(
    "road",
    world.roads
      .filter((road): road is typeof road & { points: Point[] } => Boolean(road.points))
      .map((road) => ({ id: road.id, points: road.points })),
  );
  addBridges(
    "rail",
    world.transitLines.map((line) => ({ id: line.id, points: line.points })),
  );

  return { detail, blocks, sideStreets, railTies, bridges };
}
