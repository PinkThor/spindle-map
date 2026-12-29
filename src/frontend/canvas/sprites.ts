/**
 * Sprite system for the Warm Cutaway renderer, backed by the approved v3
 * vector sprite sheet. Each sprite is rasterized once from its normalized
 * vector commands into an offscreen transparent bitmap (4× logical resolution)
 * and composited through a declared floor pivot, so it stays crisp on HiDPI
 * canvases and never drifts when the camera zooms or rotates.
 */
import { SPRITE_ART } from "./spriteArt.ts";

export interface SpritePivot {
  x: number;
  y: number;
}

export interface SpriteDrawOptions {
  /** Destination width/height in CSS pixels (defaults to the logical size). */
  width?: number;
  height?: number;
  scale?: number;
  flipX?: boolean;
  flipY?: boolean;
  alpha?: number;
  /** Rotation around the pivot, in radians. */
  rotation?: number;
  smoothing?: boolean;
}

export interface SpriteGradientStop {
  offset: number;
  color: string;
  opacity: number;
}

export interface SpriteGradient {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  stops: SpriteGradientStop[];
}

export type SpritePoint = [number, number];

interface SpriteCommandBase {
  clip?: SpritePoint[] | null;
  fill?: string;
  fillOpacity?: number;
  fillGradient?: SpriteGradient;
  stroke?: string;
  strokeOpacity?: number;
  strokeWidth?: number;
  "stroke-linejoin"?: string;
  "stroke-linecap"?: string;
}

export type SpriteArtCommand =
  | (SpriteCommandBase & {
      kind: "poly";
      points: SpritePoint[];
      closed?: boolean;
    })
  | (SpriteCommandBase & {
      kind: "rect";
      x: number;
      y: number;
      w: number;
      h: number;
      rx?: number;
    })
  | (SpriteCommandBase & {
      kind: "ellipse";
      cx: number;
      cy: number;
      rx: number;
      ry: number;
    })
  | (SpriteCommandBase & {
      kind: "line";
      x1: number;
      y1: number;
      x2: number;
      y2: number;
    });

export interface SpriteDefinition {
  id: string;
  /** Logical sprite bitmap size (also the default draw size). */
  width: number;
  height: number;
  /** Normalized anchor point: where the sprite attaches to the floor. */
  pivot: SpritePivot;
  paint: (pen: SpritePen) => void;
}

/** Small drawing pen used by generated sprites and preview tooling. */
export class SpritePen {
  constructor(public readonly context: CanvasRenderingContext2D) {}

  rect(x: number, y: number, w: number, h: number, fill: string): void {
    this.context.fillStyle = fill;
    this.context.fillRect(x, y, w, h);
  }

  roundRect(x: number, y: number, w: number, h: number, r: number, fill: string): void {
    traceSpritePath(this.context, { kind: "rect", x, y, w, h, rx: r });
    this.context.fillStyle = fill;
    this.context.fill();
  }

  poly(points: SpritePoint[], fill: string): void {
    traceSpritePath(this.context, { kind: "poly", points, closed: true });
    this.context.fillStyle = fill;
    this.context.fill();
  }

  line(points: SpritePoint[], color: string, lineWidth = 2): void {
    traceSpritePath(this.context, { kind: "poly", points, closed: false });
    this.context.strokeStyle = color;
    this.context.lineWidth = lineWidth;
    this.context.stroke();
  }

  ellipse(cx: number, cy: number, rx: number, ry: number, fill: string): void {
    traceSpritePath(this.context, { kind: "ellipse", cx, cy, rx, ry });
    this.context.fillStyle = fill;
    this.context.fill();
  }
}

const OUTLINE = "#241a13";
const WOOD_DARK = "#4b3828";
const WOOD_MID = "#7a5a3c";
const WOOD_LIGHT = "#9c7b55";
const CREAM = "#c8a76a";

function parseHex(color: string): [number, number, number] | null {
  const value = color.trim();
  if (/^#[0-9a-f]{3}$/i.test(value)) {
    return [
      parseInt(value[1]! + value[1]!, 16),
      parseInt(value[2]! + value[2]!, 16),
      parseInt(value[3]! + value[3]!, 16),
    ];
  }
  if (/^#[0-9a-f]{6}$/i.test(value)) {
    return [
      parseInt(value.slice(1, 3), 16),
      parseInt(value.slice(3, 5), 16),
      parseInt(value.slice(5, 7), 16),
    ];
  }
  return null;
}

function withAlpha(color: string, alpha: number): string {
  if (alpha >= 0.999) return color;
  const rgb = parseHex(color);
  if (!rgb) return color;
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${Math.max(0, Math.min(1, alpha))})`;
}

function traceSpritePath(
  ctx: CanvasRenderingContext2D,
  command: SpriteArtCommand,
): void {
  ctx.beginPath();
  if (command.kind === "poly") {
    const points = command.points;
    if (points.length === 0) return;
    ctx.moveTo(points[0]![0], points[0]![1]);
    for (let index = 1; index < points.length; index += 1) {
      ctx.lineTo(points[index]![0], points[index]![1]);
    }
    if (command.closed !== false) ctx.closePath();
    return;
  }
  if (command.kind === "rect") {
    const { x, y, w, h } = command;
    const radius = Math.min(command.rx ?? 0, w / 2, h / 2);
    if (radius <= 0) {
      ctx.rect(x, y, w, h);
      return;
    }
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
    return;
  }
  if (command.kind === "ellipse") {
    ctx.ellipse(command.cx, command.cy, command.rx, command.ry, 0, 0, Math.PI * 2);
    return;
  }
  ctx.moveTo(command.x1, command.y1);
  ctx.lineTo(command.x2, command.y2);
}

function commandBounds(
  ctx: CanvasRenderingContext2D,
  command: SpriteArtCommand,
): { x: number; y: number; w: number; h: number } | null {
  if (command.kind !== "poly" || command.points.length === 0) return null;
  const xs = command.points.map((point) => point[0]);
  const ys = command.points.map((point) => point[1]);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  return {
    x: minX,
    y: minY,
    w: Math.max(0.001, Math.max(...xs) - minX),
    h: Math.max(0.001, Math.max(...ys) - minY),
  };
}

/** Draw one parsed SVG command with fill/stroke opacity, clip and gradients. */
function paintArtCommand(
  ctx: CanvasRenderingContext2D,
  command: SpriteArtCommand,
): void {
  if (!command.fill && !command.stroke && !command.fillGradient) return;
  ctx.save();
  ctx.lineJoin = (command["stroke-linejoin"] as CanvasLineJoin | undefined) ?? "round";
  ctx.lineCap = (command["stroke-linecap"] as CanvasLineCap | undefined) ?? "round";
  if (command.clip && command.clip.length > 2) {
    ctx.beginPath();
    ctx.moveTo(command.clip[0]![0], command.clip[0]![1]);
    for (let index = 1; index < command.clip.length; index += 1) {
      ctx.lineTo(command.clip[index]![0], command.clip[index]![1]);
    }
    ctx.closePath();
    ctx.clip();
  }
  traceSpritePath(ctx, command);
  const fill = command.fillGradient ? "gradient" : command.fill;
  if (fill && fill !== "none") {
    ctx.save();
    ctx.globalAlpha = command.fillOpacity ?? 1;
    if (command.fillGradient) {
      const bounds = commandBounds(ctx, command);
      const gradient = command.fillGradient;
      if (bounds) {
        const linear = ctx.createLinearGradient(
          bounds.x + gradient.x1 * bounds.w,
          bounds.y + gradient.y1 * bounds.h,
          bounds.x + gradient.x2 * bounds.w,
          bounds.y + gradient.y2 * bounds.h,
        );
        for (const stop of gradient.stops) {
          linear.addColorStop(
            Math.max(0, Math.min(1, stop.offset)),
            withAlpha(stop.color, stop.opacity),
          );
        }
        ctx.fillStyle = linear;
      } else {
        ctx.fillStyle = "#141311";
      }
    } else {
      ctx.fillStyle = command.fill!;
    }
    ctx.fill();
    ctx.restore();
  }
  if (command.stroke && command.stroke !== "none") {
    ctx.save();
    ctx.globalAlpha = command.strokeOpacity ?? 1;
    ctx.strokeStyle = command.stroke;
    ctx.lineWidth = command.strokeWidth ?? 1;
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function paintSpriteCommands(pen: SpritePen, id: string): void {
  const commands = SPRITE_ART[id] ?? [];
  for (const command of commands) paintArtCommand(pen.context, command);
}

const SPRITE_META: Array<Omit<SpriteDefinition, "paint">> = [
  { id: "stair_up_iso", width: 72, height: 72, pivot: { x: 0.5, y: 0.88 } },
  { id: "stair_down_iso", width: 72, height: 72, pivot: { x: 0.5, y: 0.88 } },
  { id: "ladder_iso", width: 40, height: 64, pivot: { x: 0.5, y: 0.94 } },
  { id: "elevator_iso", width: 52, height: 66, pivot: { x: 0.5, y: 0.94 } },
  { id: "hatch_iso", width: 56, height: 48, pivot: { x: 0.5, y: 0.84 } },
  { id: "stair_up_plan", width: 48, height: 48, pivot: { x: 0.5, y: 0.5 } },
  { id: "stair_down_plan", width: 48, height: 48, pivot: { x: 0.5, y: 0.5 } },
  { id: "ladder_plan", width: 36, height: 48, pivot: { x: 0.5, y: 0.5 } },
  { id: "elevator_plan", width: 48, height: 48, pivot: { x: 0.5, y: 0.5 } },
  { id: "hatch_plan", width: 48, height: 48, pivot: { x: 0.5, y: 0.5 } },
];

export const SPRITE_DEFINITIONS: readonly SpriteDefinition[] = SPRITE_META.map(
  (meta) => ({
    ...meta,
    paint: (pen: SpritePen) => paintSpriteCommands(pen, meta.id),
  }),
);

const definitionById = new Map<string, SpriteDefinition>(
  SPRITE_DEFINITIONS.map((definition) => [definition.id, definition]),
);
const bitmapCache = new Map<string, HTMLCanvasElement>();
const BITMAP_RESOLUTION = 4;

export function hasSprite(id: string): boolean {
  return definitionById.has(id);
}

export function getSpriteDefinition(id: string): SpriteDefinition | undefined {
  return definitionById.get(id);
}

export function listSpriteIds(): string[] {
  return SPRITE_DEFINITIONS.map((definition) => definition.id);
}

function bitmapFor(definition: SpriteDefinition): HTMLCanvasElement {
  const cached = bitmapCache.get(definition.id);
  if (cached) return cached;
  const canvas = document.createElement("canvas");
  canvas.width = definition.width * BITMAP_RESOLUTION;
  canvas.height = definition.height * BITMAP_RESOLUTION;
  const context = canvas.getContext("2d");
  if (!context) return canvas;
  context.imageSmoothingEnabled = true;
  context.lineJoin = "round";
  context.lineCap = "round";
  context.scale(BITMAP_RESOLUTION, BITMAP_RESOLUTION);
  definition.paint(new SpritePen(context));
  bitmapCache.set(definition.id, canvas);
  return canvas;
}

/**
 * Draw a sprite so its declared pivot lands exactly on (x, y).
 * Rotation and flips happen around the pivot, keeping the anchor fixed.
 */
export function drawSprite(
  ctx: CanvasRenderingContext2D,
  id: string,
  x: number,
  y: number,
  options: SpriteDrawOptions = {},
): boolean {
  const definition = definitionById.get(id);
  if (!definition) return false;
  const bitmap = bitmapFor(definition);
  const scale = options.scale ?? 1;
  const width = options.width ?? definition.width * scale;
  const height = options.height ?? definition.height * scale;
  ctx.save();
  ctx.translate(x, y);
  if (options.rotation) ctx.rotate(options.rotation);
  ctx.scale(options.flipX ? -1 : 1, options.flipY ? -1 : 1);
  ctx.globalAlpha *= options.alpha ?? 1;
  // Downsampling the 4× bitmap with smoothing gives the thin walls/outlines
  // the same antialiased finish as the vector room renderer.
  ctx.imageSmoothingEnabled = options.smoothing ?? true;
  ctx.drawImage(
    bitmap,
    -definition.pivot.x * width,
    -definition.pivot.y * height,
    width,
    height,
  );
  ctx.restore();
  return true;
}

/** Pick the sprite name for a vertical link and view. */
export function spriteIdForStair(
  kind: "stairs" | "ladder" | "elevator" | "trapdoor" | string,
  view: "iso" | "plan",
  up: boolean,
): string {
  const suffix = view === "plan" ? "plan" : "iso";
  if (kind === "ladder") return `ladder_${suffix}`;
  if (kind === "elevator") return `elevator_${suffix}`;
  if (kind === "trapdoor") return `hatch_${suffix}`;
  return `stair_${up ? "up" : "down"}_${suffix}`;
}
