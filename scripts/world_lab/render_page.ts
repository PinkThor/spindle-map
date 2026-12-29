/**
 * World Design Vision-Critique Lab — browser render page.
 * Bundled by render.ts and executed in Chromium; imports the extension's real
 * MacroRenderer and town layout so screenshots reflect the shipped renderer
 * at the time of the iteration.
 */
import { MacroRenderer, type MacroLabelBox } from "../../src/frontend/canvas/macroRenderer.ts";
import type { WorldDef } from "../../src/core/schema.ts";

interface LabRenderOptions {
  width: number;
  height: number;
  dpr?: number;
  detail?: "low" | "high";
  labelsMode?: "auto" | "all" | "off";
  zoom?: number;
}

interface WorldDiagnostics {
  ok: boolean;
  error: string | null;
  viewport: { width: number; height: number; dpr: number };
  labels: MacroLabelBox[];
  clippedLabels: MacroLabelBox[];
  overlappingLabelPairs: number;
  labelOverlapSamples: Array<{ a: string; b: string }>;
  inkFraction: number;
  durationMs: number;
}

declare global {
  interface Window {
    __labReady?: boolean;
    __labRenderWorld?: (world: WorldDef, options: LabRenderOptions) => Promise<WorldDiagnostics>;
  }
}

const BG = "#171411";

function inkFraction(canvas: HTMLCanvasElement): number {
  try {
    const probeW = Math.min(240, canvas.width);
    const probeH = Math.max(1, Math.round((canvas.height / canvas.width) * probeW));
    const probe = document.createElement("canvas");
    probe.width = probeW;
    probe.height = probeH;
    const ctx = probe.getContext("2d", { willReadFrequently: true });
    if (!ctx) return 0;
    ctx.drawImage(canvas, 0, 0, probeW, probeH);
    const data = ctx.getImageData(0, 0, probeW, probeH).data;
    let differing = 0;
    let total = 0;
    for (let index = 0; index < data.length; index += 4) {
      total += 1;
      const r = data[index]!;
      const g = data[index + 1]!;
      const b = data[index + 2]!;
      if (Math.abs(r - 0x17) > 10 || Math.abs(g - 0x14) > 10 || Math.abs(b - 0x11) > 10) differing += 1;
    }
    return total === 0 ? 0 : Number((differing / total).toFixed(4));
  } catch {
    return 0;
  }
}

window.__labRenderWorld = async (world, options) => {
  const started = performance.now();
  const dpr = options.dpr ?? 1;
  const width = options.width;
  const height = options.height;
  let canvas = document.getElementById("world-canvas") as HTMLCanvasElement | null;
  if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.id = "world-canvas";
    document.body.appendChild(canvas);
  }
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  canvas.style.position = "fixed";
  canvas.style.left = "0";
  canvas.style.top = "0";
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  canvas.style.display = "block";
  canvas.style.background = BG;
  try {
    const renderer = new MacroRenderer();
    const locationStates: Record<string, { state: "shell" }> = {};
    for (const location of world.locations) locationStates[location.id] = { state: "shell" };
    renderer.draw(canvas, {
      world,
      detail: options.detail ?? "low",
      camera: { x: 0.5, y: 0.5, zoom: options.zoom ?? 1 },
      width,
      height,
      dpr,
      pinsByLocation: {},
      hoverLocationId: null,
      labelsMode: options.labelsMode ?? "auto",
      interiorLocationIds: new Set<string>(),
      locationStates,
      animTime: 0,
    });
    const labels = renderer.labelBoxList();
    const clipped = labels.filter(
      (box) => box.left < 0 || box.top < 0 || box.right > width || box.bottom > height,
    );
    let overlappingLabelPairs = 0;
    const labelOverlapSamples: Array<{ a: string; b: string }> = [];
    for (let i = 0; i < labels.length; i += 1) {
      for (let j = i + 1; j < labels.length; j += 1) {
        const a = labels[i]!;
        const b = labels[j]!;
        const overlapX = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        const overlapY = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (overlapX > 1 && overlapY > 1) {
          overlappingLabelPairs += 1;
          if (labelOverlapSamples.length < 8) labelOverlapSamples.push({ a: a.text, b: b.text });
        }
      }
    }
    return {
      ok: true,
      error: null,
      viewport: { width, height, dpr },
      labels,
      clippedLabels: clipped,
      overlappingLabelPairs,
      labelOverlapSamples,
      inkFraction: inkFraction(canvas),
      durationMs: Math.round(performance.now() - started),
    };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
      viewport: { width, height, dpr },
      labels: [],
      clippedLabels: [],
      overlappingLabelPairs: 0,
      labelOverlapSamples: [],
      inkFraction: 0,
      durationMs: Math.round(performance.now() - started),
    };
  }
};

window.__labReady = true;
