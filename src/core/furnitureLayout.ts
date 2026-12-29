/**
 * Pure furniture placement solver for generated interiors.
 *
 * It keeps every prop inside its room, snaps wall furniture to the nearest
 * wall, centres tables/rugs, reserves door-swing and stair clearances, then
 * packs colliding props by searching free cells and shrinking only as much as
 * needed. No canvas or DOM types are needed, so the same logic is testable in
 * Bun and reusable by the renderer.
 */
import type { IsoLayout, RoomPlacement } from "./isoLayout.ts";
import { inferFurnitureSpec, type FurnitureSpec } from "./furnitureKit.ts";

export const FURNITURE_FOOTPRINT_SCALE = 0.74;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export interface FurnitureInstance {
  anchorId: string;
  label: string;
  spec: FurnitureSpec;
  /** World-space center. */
  x: number;
  y: number;
  /** Footprint after clamping. */
  w: number;
  d: number;
  floor: number;
  room: RoomPlacement;
  underStair: boolean;
}

export function resolveFurnitureInstances(layout: IsoLayout): FurnitureInstance[] {
  const roomPlacements = new Map(layout.rooms.map((room) => [room.room.id, room]));
  const instances: FurnitureInstance[] = [];
  const occupiedByFloor = new Map<number, Array<{ x: number; y: number; w: number; d: number; roomId: string }>>();
  // Clearances reserved for door swing arcs and stair landings.
  const reservedByFloor = new Map<number, Array<{ x: number; y: number; w: number; d: number; kind: "door" | "wedge" }>>();
  for (const door of layout.doors) {
    const floor = layout.rooms.find((room) => room.room.id === door.aId)?.floor ?? 0;
    const listForFloor = reservedByFloor.get(floor) ?? [];
    if (!reservedByFloor.has(floor)) reservedByFloor.set(floor, listForFloor);
    listForFloor.push({ x: door.center.x, y: door.center.y, w: Math.max(0.9, door.width), d: Math.max(0.9, door.width), kind: "door" });
    // Keep the walk from the room centre to each door opening clear as well
    // as the door swing itself. A single axis-aligned bounding box between the
    // two points swallows most of a multi-door room (30-60% of its floor), so
    // reserve a thin sampled corridor instead: a ~0.75-unit wide capsule along
    // the actual centre-to-door segment, plus the door swing box above.
    const corridorWidth = 0.75;
    const sampleStep = 0.25;
    for (const roomId of [door.aId, door.bId]) {
      const room = roomPlacements.get(roomId);
      if (!room) continue;
      const cx = room.x + room.w / 2;
      const cy = room.y + room.h / 2;
      const dx = door.center.x - cx;
      const dy = door.center.y - cy;
      const length = Math.hypot(dx, dy);
      if (length <= 1e-6) continue;
      const samples = Math.max(1, Math.ceil(length / sampleStep));
      for (let index = 0; index <= samples; index += 1) {
        const t = index / samples;
        listForFloor.push({
          x: cx + dx * t,
          y: cy + dy * t,
          w: corridorWidth,
          d: corridorWidth,
          kind: "door",
        });
      }
    }
  }
  for (const wedge of layout.wedges) {
    const list = reservedByFloor.get(wedge.floor) ?? [];
    reservedByFloor.set(wedge.floor, list);
    list.push({ x: wedge.x + wedge.w / 2, y: wedge.y + wedge.d / 2, w: wedge.w, d: wedge.d, kind: "wedge" });
  }
  void reservedByFloor;
  for (const anchorPlacement of layout.anchors) {
    const room = roomPlacements.get(anchorPlacement.roomId);
    if (!room) continue;
    const anchor = anchorPlacement.anchor;
    const spec = inferFurnitureSpec(anchor);
    let w = spec.footprint.w * FURNITURE_FOOTPRINT_SCALE;
    let d = spec.footprint.d * FURNITURE_FOOTPRINT_SCALE;
    // Clamp fixtures flush inside the room footprint.
    const maxW = Math.max(0.5, room.w - 0.16);
    const maxD = Math.max(0.5, room.h - 0.16);
    if (w > maxW) {
      const ratio = maxW / w;
      w = maxW;
      d *= ratio;
    }
    if (d > maxD) {
      const ratio = maxD / d;
      d = maxD;
      w *= ratio;
    }
    let cx = anchorPlacement.x;
    let cy = anchorPlacement.y;
    const underStair = anchor.placement === "under_stair" || /under.?stair/i.test(anchor.label);
    if (underStair) {
      // Tuck inside the stair wedge footprint so the prop never pokes through
      // the treads (and stays within the room AABB). Scale it to fit the wedge
      // rather than only the room, then clamp its centre inside the wedge.
      const wedge = layout.wedges.find((candidate) => candidate.roomId === room.room.id);
      if (wedge) {
        const inset = 0.06;
        const maxWedgeW = Math.max(0.2, wedge.w - inset * 2);
        const maxWedgeD = Math.max(0.2, wedge.d - inset * 2);
        if (w > maxWedgeW) {
          const ratio = maxWedgeW / w;
          w = maxWedgeW;
          d *= ratio;
        }
        if (d > maxWedgeD) {
          const ratio = maxWedgeD / d;
          d = maxWedgeD;
          w *= ratio;
        }
        cx = wedge.x + wedge.w / 2;
        cy = wedge.y + wedge.d * 0.55;
        cx = clamp(cx, wedge.x + w / 2 + inset, wedge.x + wedge.w - w / 2 - inset);
        cy = clamp(cy, wedge.y + d / 2 + inset, wedge.y + wedge.d - d / 2 - inset);
      } else {
        cy = room.y + room.h - d / 2 - 0.12;
      }
    } else if (spec.wallSnap || anchor.placement === "wall") {
      const distances = (
        [
          { side: "n", value: Math.abs(cy - room.y) },
          { side: "s", value: Math.abs(room.y + room.h - cy) },
          { side: "w", value: Math.abs(cx - room.x) },
          { side: "e", value: Math.abs(room.x + room.w - cx) },
        ] as Array<{ side: "n" | "s" | "e" | "w"; value: number }>
      ).sort((a, b) => a.value - b.value || a.side.localeCompare(b.side));
      const side = distances[0]!.side;
      if (side === "n") {
        cy = room.y + d / 2 + 0.08;
        cx = clamp(cx, room.x + w / 2 + 0.08, room.x + room.w - w / 2 - 0.08);
      } else if (side === "s") {
        cy = room.y + room.h - d / 2 - 0.08;
        cx = clamp(cx, room.x + w / 2 + 0.08, room.x + room.w - w / 2 - 0.08);
      } else if (side === "w") {
        cx = room.x + w / 2 + 0.08;
        cy = clamp(cy, room.y + d / 2 + 0.08, room.y + room.h - d / 2 - 0.08);
      } else {
        cx = room.x + room.w - w / 2 - 0.08;
        cy = clamp(cy, room.y + d / 2 + 0.08, room.y + room.h - d / 2 - 0.08);
      }
    }
    // Tables and rugs read best centred in the room with seating space around.
    if (
      ["rug", "runner", "dining_table", "round_table", "coffee_table"].includes(spec.kind) &&
      !underStair
    ) {
      cx = room.x + room.w / 2;
      cy = room.y + room.h / 2;
    }
    cx = clamp(cx, room.x + w / 2 + 0.04, room.x + room.w - w / 2 - 0.04);
    cy = clamp(cy, room.y + d / 2 + 0.04, room.y + room.h - d / 2 - 0.04);
    // Keep fixtures from clipping into each other inside one room.
    const occupied = occupiedByFloor.get(anchorPlacement.floor) ?? [];
    if (!occupiedByFloor.has(anchorPlacement.floor)) occupiedByFloor.set(anchorPlacement.floor, occupied);
    const reserved = reservedByFloor.get(anchorPlacement.floor) ?? [];
    const collides = (tx: number, ty: number, tw: number, td: number): boolean => {
      const pad = 0.06;
      const blockedByReserve = reserved.some((rect) => {
        // An under-stair prop is supposed to live inside its own wedge.
        if (underStair && rect.kind === "wedge") return false;
        return (
          tx - tw / 2 < rect.x + rect.w / 2 &&
          rect.x - rect.w / 2 < tx + tw / 2 &&
          ty - td / 2 < rect.y + rect.d / 2 &&
          rect.y - rect.d / 2 < ty + td / 2
        );
      });
      if (blockedByReserve) return true;
      return occupied.some(
        (rect) =>
          rect.roomId === room.room.id &&
          tx - tw / 2 < rect.x + rect.w / 2 + pad &&
          rect.x - rect.w / 2 < tx + tw / 2 + pad &&
          ty - td / 2 < rect.y + rect.d / 2 + pad &&
          rect.y - rect.d / 2 < ty + td / 2 + pad,
      );
    };
    if (collides(cx, cy, w, d)) {
      const wantsWall = (spec.wallSnap || anchor.placement === "wall") && !underStair;
      const stairWedge = underStair
        ? layout.wedges.find((candidate) => candidate.roomId === room.room.id)
        : undefined;
      let best: { x: number; y: number; w: number; d: number; score: number } | null = null;
      const step = 0.2;
      for (let scale = 1; scale >= 0.45 && !best; scale -= 0.1) {
        const sw = w * scale;
        const sd = d * scale;
        const minX = (stairWedge?.x ?? room.x) + sw / 2 + 0.04;
        const maxX = (stairWedge ? stairWedge.x + stairWedge.w : room.x + room.w) - sw / 2 - 0.04;
        const minY = (stairWedge?.y ?? room.y) + sd / 2 + 0.04;
        const maxY = (stairWedge ? stairWedge.y + stairWedge.d : room.y + room.h) - sd / 2 - 0.04;
        for (let tx = minX; tx <= maxX + 1e-9; tx += step) {
          for (let ty = minY; ty <= maxY + 1e-9; ty += step) {
            if (collides(tx, ty, sw, sd)) continue;
            const wallGap = wantsWall
              ? Math.min(
                  tx - sw / 2 - room.x,
                  room.x + room.w - (tx + sw / 2),
                  ty - sd / 2 - room.y,
                  room.y + room.h - (ty + sd / 2),
                )
              : 0;
            const score = (tx - cx) ** 2 + (ty - cy) ** 2 + (1 - scale) * 6 + wallGap * wallGap * 8;
            if (!best || score < best.score) best = { x: tx, y: ty, w: sw, d: sd, score };
          }
        }
      }
      if (best) {
        cx = best.x;
        cy = best.y;
        w = best.w;
        d = best.d;
      } else {
        // No clear floor area: skip this prop rather than clip another piece.
        continue;
      }
    }
    occupied.push({ x: cx, y: cy, w, d, roomId: room.room.id });
    instances.push({
      anchorId: anchor.id,
      label: anchor.label,
      spec,
      x: cx,
      y: cy,
      w,
      d,
      floor: anchorPlacement.floor,
      room,
      underStair,
    });
  }
  return instances;
}

export type FurnitureIssueCode =
  | "OUTSIDE_ROOM"
  | "FURNITURE_OVERLAP"
  | "DOOR_CLEARANCE"
  | "STAIR_CLEARANCE"
  | "WALL_SNAP"
  | "UNDERSTAIR_OUTSIDE_WEDGE"
  | "FURNITURE_SKIPPED"
  | "ROOM_PATH_BLOCKED";

export interface FurnitureIssue {
  code: FurnitureIssueCode;
  severity?: "error" | "warning";
  anchorId: string;
  label: string;
  roomId: string;
  message: string;
}

export interface FurnitureRoomAudit {
  anchors: number;
  placed: number;
}

export interface FurnitureAudit {
  anchors: number;
  placed: number;
  skipped: string[];
  scaled: string[];
  issues: FurnitureIssue[];
  rooms: Record<string, FurnitureRoomAudit>;
  ok: boolean;
}

function overlapsRect(
  ax0: number,
  ay0: number,
  ax1: number,
  ay1: number,
  bx0: number,
  by0: number,
  bx1: number,
  by1: number,
): boolean {
  return ax0 < bx1 && bx0 < ax1 && ay0 < by1 && by0 < ay1;
}

/**
 * Audit the furniture layout against the same rules the resolver promises:
 * inside the room, no overlaps, clear of doors/stairs, wall furniture flush to
 * a wall, under-stair props inside the wedge, and walkable paths from the room
 * centre to every door.
 */
export function auditFurnitureLayout(
  layout: IsoLayout,
  instances: FurnitureInstance[] = resolveFurnitureInstances(layout),
): FurnitureAudit {
  const issues: FurnitureIssue[] = [];
  const roomById = new Map(layout.rooms.map((room) => [room.room.id, room]));
  const instanceByAnchor = new Map(instances.map((instance) => [instance.anchorId, instance]));
  const skipped: string[] = [];
  const scaled: string[] = [];
  const rooms: Record<string, FurnitureRoomAudit> = {};

  for (const anchorPlacement of layout.anchors) {
    const room = roomById.get(anchorPlacement.roomId);
    if (!room) continue;
    const audit = rooms[room.room.id] ?? { anchors: 0, placed: 0 };
    audit.anchors += 1;
    const instance = instanceByAnchor.get(anchorPlacement.anchor.id);
    if (!instance) {
      skipped.push(anchorPlacement.anchor.id);
      issues.push({
        code: "FURNITURE_SKIPPED",
        anchorId: anchorPlacement.anchor.id,
        label: anchorPlacement.anchor.label,
        roomId: room.room.id,
        message: "No clear floor area remained for this anchor; it was skipped.",
      });
    } else {
      audit.placed += 1;
      const nominalW = Math.min(
        Math.max(0.5, room.w - 0.16),
        instance.spec.footprint.w * FURNITURE_FOOTPRINT_SCALE,
      );
      const nominalD = Math.min(
        Math.max(0.5, room.h - 0.16),
        instance.spec.footprint.d * FURNITURE_FOOTPRINT_SCALE,
      );
      if (instance.w < nominalW - 0.01 || instance.d < nominalD - 0.01) {
        scaled.push(anchorPlacement.anchor.id);
      }
    }
    rooms[room.room.id] = audit;
  }

  const doorReservations = layout.doors.map((door) => {
    const room = layout.rooms.find((candidate) => candidate.room.id === door.aId);
    return {
      floor: room?.floor ?? 0,
      x: door.center.x,
      y: door.center.y,
      w: Math.max(0.9, door.width),
      d: Math.max(0.9, door.width),
      id: door.door.id,
    };
  });
  const wedgeReservations = layout.wedges.map((wedge) => ({
    floor: wedge.floor,
    x: wedge.x + wedge.w / 2,
    y: wedge.y + wedge.d / 2,
    w: wedge.w,
    d: wedge.d,
    id: wedge.stairId,
  }));

  for (const instance of instances) {
    const room = instance.room;
    const x0 = instance.x - instance.w / 2;
    const x1 = instance.x + instance.w / 2;
    const y0 = instance.y - instance.d / 2;
    const y1 = instance.y + instance.d / 2;
    const eps = 0.02;
    if (x0 < room.x - eps || x1 > room.x + room.w + eps || y0 < room.y - eps || y1 > room.y + room.h + eps) {
      issues.push({
        code: "OUTSIDE_ROOM",
        anchorId: instance.anchorId,
        label: instance.label,
        roomId: room.room.id,
        message: `Footprint (${x0.toFixed(2)},${y0.toFixed(2)})-(${x1.toFixed(2)},${y1.toFixed(2)}) leaves room (${room.x},${room.y})-(${room.x + room.w},${room.y + room.h}).`,
      });
    }
    for (const reserved of doorReservations) {
      if (reserved.floor !== instance.floor) continue;
      if (overlapsRect(x0, y0, x1, y1, reserved.x - reserved.w / 2, reserved.y - reserved.d / 2, reserved.x + reserved.w / 2, reserved.y + reserved.d / 2)) {
        issues.push({
          code: "DOOR_CLEARANCE",
          anchorId: instance.anchorId,
          label: instance.label,
          roomId: room.room.id,
          message: `Footprint overlaps the swing clearance of door ${reserved.id}.`,
        });
      }
    }
    for (const reserved of wedgeReservations) {
      if (reserved.floor !== instance.floor || instance.underStair) continue;
      if (overlapsRect(x0, y0, x1, y1, reserved.x - reserved.w / 2, reserved.y - reserved.d / 2, reserved.x + reserved.w / 2, reserved.y + reserved.d / 2)) {
        issues.push({
          code: "STAIR_CLEARANCE",
          anchorId: instance.anchorId,
          label: instance.label,
          roomId: room.room.id,
          message: `Footprint overlaps stair wedge ${reserved.id}.`,
        });
      }
    }
    if (instance.spec.wallSnap && !instance.underStair) {
      const gap = Math.min(
        Math.abs(x0 - room.x),
        Math.abs(x1 - (room.x + room.w)),
        Math.abs(y0 - room.y),
        Math.abs(y1 - (room.y + room.h)),
      );
      if (gap > 0.12) {
        issues.push({
          code: "WALL_SNAP",
          anchorId: instance.anchorId,
          label: instance.label,
          roomId: room.room.id,
          message: `Wall-snapped piece sits ${gap.toFixed(2)} from the nearest wall.`,
        });
      }
    }
    if (instance.underStair) {
      const wedge = layout.wedges.find((candidate) => candidate.roomId === room.room.id);
      // A room without a stair wedge uses the resolver's bottom-wall fallback;
      // only an actual wedge has a footprint the prop must stay inside.
      if (
        wedge &&
        (x0 < wedge.x - eps ||
          x1 > wedge.x + wedge.w + eps ||
          y0 < wedge.y - eps ||
          y1 > wedge.y + wedge.d + eps)
      ) {
        issues.push({
          code: "UNDERSTAIR_OUTSIDE_WEDGE",
          anchorId: instance.anchorId,
          label: instance.label,
          roomId: room.room.id,
          message: "Under-stair prop is not contained by the stair wedge footprint.",
        });
      }
    }
  }

  for (let a = 0; a < instances.length; a += 1) {
    for (let b = a + 1; b < instances.length; b += 1) {
      const left = instances[a]!;
      const right = instances[b]!;
      if (left.floor !== right.floor || left.room.room.id !== right.room.room.id) continue;
      const gap = 0.02;
      const overlap =
        left.x - left.w / 2 < right.x + right.w / 2 - gap &&
        right.x - right.w / 2 < left.x + left.w / 2 - gap &&
        left.y - left.d / 2 < right.y + right.d / 2 - gap &&
        right.y - right.d / 2 < left.y + left.d / 2 - gap;
      if (overlap) {
        issues.push({
          code: "FURNITURE_OVERLAP",
          anchorId: left.anchorId,
          label: left.label,
          roomId: left.room.room.id,
          message: `Overlaps ${right.label} (${right.anchorId}).`,
        });
      }
    }
  }

  const step = 0.15;
  const walkerRadius = 0.1;
  for (const room of layout.rooms) {
    const roomInstances = instances.filter(
      (instance) => instance.room.room.id === room.room.id && instance.spec.height >= 0.35,
    );
    const doorsHere = layout.doors.filter(
      (door) => door.aId === room.room.id || door.bId === room.room.id,
    );
    if (doorsHere.length === 0) continue;
    const blockers = roomInstances.map((instance) => ({
      x0: instance.x - instance.w / 2 - walkerRadius,
      x1: instance.x + instance.w / 2 + walkerRadius,
      y0: instance.y - instance.d / 2 - walkerRadius,
      y1: instance.y + instance.d / 2 + walkerRadius,
    }));
    const cols = Math.max(1, Math.floor(room.w / step));
    const rows = Math.max(1, Math.floor(room.h / step));
    const centerX = (i: number) => room.x + (i + 0.5) * step;
    const centerY = (j: number) => room.y + (j + 0.5) * step;
    const blocked = (i: number, j: number) => {
      if (i < 0 || j < 0 || i >= cols || j >= rows) return true;
      const px = centerX(i);
      const py = centerY(j);
      return blockers.some((box) => px > box.x0 && px < box.x1 && py > box.y0 && py < box.y1);
    };
    const nearestFreeCell = (px: number, py: number): { i: number; j: number } | null => {
      let best: { i: number; j: number; d: number } | null = null;
      for (let j = 0; j < rows; j += 1) {
        for (let i = 0; i < cols; i += 1) {
          if (blocked(i, j)) continue;
          const d = (centerX(i) - px) ** 2 + (centerY(j) - py) ** 2;
          if (!best || d < best.d) best = { i, j, d };
        }
      }
      return best;
    };
    const start = nearestFreeCell(room.x + room.w / 2, room.y + room.h / 2);
    if (!start) continue;
    const reachable = new Set<string>([`${start.i},${start.j}`]);
    const queue: Array<{ i: number; j: number }> = [start];
    while (queue.length > 0) {
      const current = queue.shift()!;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const ni = current.i + di;
        const nj = current.j + dj;
        const key = `${ni},${nj}`;
        if (reachable.has(key) || blocked(ni, nj)) continue;
        reachable.add(key);
        queue.push({ i: ni, j: nj });
      }
    }
    for (const door of doorsHere) {
      const wall = door.wall;
      const aIsRoom = door.aId === room.room.id;
      const into = aIsRoom ? wall.into : -wall.into;
      const nx = wall.axis === "x" ? wall.at + into * (step + walkerRadius) : door.center.x;
      const ny = wall.axis === "y" ? wall.at + into * (step + walkerRadius) : door.center.y;
      const approach = nearestFreeCell(nx, ny);
      if (!approach) {
        issues.push({
          code: "ROOM_PATH_BLOCKED",
          anchorId: "",
          label: room.room.name,
          roomId: room.room.id,
          message: `No free floor near door ${door.door.id}.`,
        });
      } else if (!reachable.has(`${approach.i},${approach.j}`)) {
        issues.push({
          code: "ROOM_PATH_BLOCKED",
          anchorId: "",
          label: room.room.name,
          roomId: room.room.id,
          message: `Furniture blocks the walk from the room centre to door ${door.door.id}.`,
        });
      }
    }
  }

  const warningCodes = new Set<FurnitureIssueCode>(["WALL_SNAP", "FURNITURE_SKIPPED"]);
  const withSeverity = issues.map((issue) => ({
    ...issue,
    severity: warningCodes.has(issue.code) ? ("warning" as const) : ("error" as const),
  }));
  return {
    anchors: layout.anchors.length,
    placed: instances.length,
    skipped,
    scaled,
    issues: withSeverity,
    rooms,
    ok: withSeverity.every((issue) => issue.severity !== "error"),
  };
}
