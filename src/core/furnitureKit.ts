/**
 * Parametric multi-part vector furniture library.
 *
 * Every piece is assembled from 3–8 layered sub-volumes (slabs, legs, arms,
 * backs, shelf tiers, book spines, burners, basins, pillows, pleats). Parts
 * use normalized footprint coordinates (0..1) and heights in world units, so
 * the same kit powers both the 2D plan and the isometric cutaway renderer.
 */
import type { AnchorDef } from "./schema.ts";

export type FurnitureColor =
  | "wood"
  | "woodDark"
  | "woodLight"
  | "cloth"
  | "clothWarm"
  | "linen"
  | "metal"
  | "iron"
  | "brass"
  | "stone"
  | "ceramic"
  | "glass"
  | "plant"
  | "paper"
  | "bookA"
  | "bookB"
  | "bookC"
  | "shadow";

export type FurnitureShape = "box" | "cylinder" | "wedge" | "line" | "ellipse";

export interface FurniturePart {
  shape: FurnitureShape;
  /** Normalized x/y inside the piece footprint (0..1). */
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
  h: number;
  color: FurnitureColor;
  /** Optional inset outline color for crisp rim edges. */
  rim?: boolean;
}

export type FallbackArchetype =
  | "pedestal_object"
  | "wall_fixture"
  | "machinery_unit"
  | "container_crate"
  | "organic_form"
  | "surface_clutter"
  | "flat_zone";

export interface FurnitureSpec {
  kind: string;
  /** 7 generic fallback archetypes, or undefined for a named preset. */
  archetype?: FallbackArchetype;
  footprint: { w: number; d: number };
  height: number;
  parts: FurniturePart[];
  container: boolean;
  /** Whether the piece is a surface that can hold tokens. */
  surface: boolean;
  wallSnap: boolean;
  era?: "period" | "modern" | "any";
}

const p = (
  shape: FurnitureShape,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  h: number,
  color: FurnitureColor,
  rim = false,
): FurniturePart => ({ shape, x, y, z, w, d, h, color, rim });

function legs(xs: number[], ys: number[], height: number, color: FurnitureColor = "woodDark"): FurniturePart[] {
  const parts: FurniturePart[] = [];
  for (const x of xs) for (const y of ys) parts.push(p("box", x, y, 0, 0.07, 0.07, height, color));
  return parts;
}

function seatParts(): FurniturePart[] {
  return [
    // Two trestle runners instead of four loose legs keep the piece within
    // the 8-part budget without dropping its floor contact.
    p("box", 0.04, 0.08, 0.0, 0.88, 0.07, 0.28, "woodDark"),
    p("box", 0.04, 0.85, 0.0, 0.88, 0.07, 0.28, "woodDark"),
    p("box", 0.02, 0.02, 0.28, 0.96, 0.94, 0.2, "cloth", true),
    p("box", 0.04, 0.02, 0.48, 0.92, 0.16, 0.42, "cloth", true),
    p("box", 0.02, 0.04, 0.48, 0.08, 0.86, 0.26, "clothWarm", true),
    p("box", 0.9, 0.04, 0.48, 0.08, 0.86, 0.26, "clothWarm", true),
    p("box", 0.12, 0.12, 0.56, 0.22, 0.16, 0.12, "linen", true),
    p("box", 0.66, 0.12, 0.56, 0.22, 0.16, 0.12, "linen", true),
  ];
}

function tableParts(tuckedChairs: boolean): { parts: FurniturePart[]; footprint: { w: number; d: number } } {
  const parts: FurniturePart[] = [
    p("box", 0.04, 0.12, 0.72, 0.92, 0.76, 0.1, "wood", true),
    p("box", 0.08, 0.16, 0.64, 0.84, 0.68, 0.08, "woodDark"),
    p("box", 0.06, 0.16, 0.0, 0.07, 0.68, 0.66, "woodDark"),
    p("box", 0.87, 0.16, 0.0, 0.07, 0.68, 0.66, "woodDark"),
  ];
  if (tuckedChairs) {
    // One solid chair form per side; the tucked-in look comes from its depth
    // and height rather than four separate loose sub-parts.
    parts.push(p("box", 0.2, 0.0, 0.3, 0.6, 0.12, 0.52, "cloth", true));
    parts.push(p("box", 0.2, 0.88, 0.3, 0.6, 0.12, 0.52, "cloth", true));
  }
  parts.push(p("cylinder", 0.42, 0.34, 0.82, 0.18, 0.18, 0.12, "ceramic", true));
  parts.push(p("cylinder", 0.55, 0.52, 0.82, 0.12, 0.12, 0.1, "brass"));
  return { parts, footprint: tuckedChairs ? { w: 2.2, d: 1.5 } : { w: 1.8, d: 1.1 } };
}

function bedParts(canopy: boolean, single: boolean): FurniturePart[] {
  const parts: FurniturePart[] = [
    p("box", 0.03, 0.02, 0.24, 0.94, 0.96, 0.16, "woodDark", true),
    p("box", 0.05, 0.05, 0.4, 0.9, 0.9, 0.18, "linen", true),
    p("box", 0.04, 0.02, 0.4, 0.92, 0.12, 0.72, "wood", true),
    p("box", 0.14, 0.12, 0.58, single ? 0.68 : 0.72, 0.24, 0.14, "linen", true),
    p("box", 0.06, 0.42, 0.56, 0.88, 0.5, 0.12, single ? "cloth" : "clothWarm", true),
    p("box", 0.06, 0.86, 0.56, 0.88, 0.08, 0.06, "linen"),
  ];
  if (canopy) {
    // Side drapes stand in for four posts, leaving room for the canopy top.
    parts.push(p("box", 0.01, 0.04, 0.4, 0.06, 0.92, 1.55, "clothWarm", true));
    parts.push(p("box", 0.93, 0.04, 0.4, 0.06, 0.92, 1.55, "clothWarm", true));
    parts.push(p("box", 0.0, 0.0, 2.0, 1.0, 1.0, 0.1, "woodDark", true));
  }
  return parts;
}

function storageParts(tall: boolean): FurniturePart[] {
  const bodyH = tall ? 1.7 : 0.8;
  const parts: FurniturePart[] = [
    p("box", 0.03, 0.04, 0.08, 0.94, 0.9, bodyH, "wood", true),
    p("box", 0.05, 0.08, 0.14, 0.42, 0.82, bodyH * 0.7, "woodLight", true),
    p("box", 0.53, 0.08, 0.14, 0.42, 0.82, bodyH * 0.7, "woodLight", true),
    p("box", 0.04, 0.0, 0.0, 0.92, 0.96, 0.08, "woodDark", true),
    p("box", 0.4, 0.86, bodyH * 0.4, 0.2, 0.04, 0.12, "brass"),
  ];
  if (tall) {
    parts.push(p("box", 0.0, 0.0, bodyH + 0.08, 1.0, 0.96, 0.1, "woodDark", true));
    parts.push(p("box", 0.1, 0.84, 0.3, 0.18, 0.04, 0.8, "linen"));
  } else {
    parts.push(p("box", 0.08, 0.9, 0.2, 0.84, 0.04, 0.08, "brass"));
  }
  return parts;
}

function bookshelfParts(): FurniturePart[] {
  const parts: FurniturePart[] = [
    p("box", 0.02, 0.06, 0.02, 0.96, 0.84, 1.7, "woodDark", true),
    p("box", 0.05, 0.1, 0.06, 0.9, 0.76, 1.6, "wood"),
  ];
  for (let tier = 0; tier < 4; tier += 1) {
    const z = 0.2 + tier * 0.36;
    parts.push(p("box", 0.05, 0.1, z, 0.9, 0.72, 0.05, "woodLight"));
  }
  // Three book clusters (each a tight row of spines) instead of 20 loose
  // strips; the colours alternate so the shelves still read as books.
  parts.push(p("box", 0.08, 0.12, 0.3, 0.84, 0.5, 0.22, "bookA", true));
  parts.push(p("box", 0.1, 0.12, 1.02, 0.78, 0.5, 0.24, "bookB", true));
  parts.push(p("box", 0.08, 0.12, 1.38, 0.62, 0.5, 0.22, "bookC", true));
  return parts;
}

function counterParts(): FurniturePart[] {
  return [
    p("box", 0.02, 0.08, 0.02, 0.96, 0.84, 0.78, "wood", true),
    p("box", 0.0, 0.04, 0.8, 1.0, 0.92, 0.1, "woodDark", true),
    p("box", 0.06, 0.06, 0.1, 0.4, 0.04, 0.56, "woodLight", true),
    p("box", 0.54, 0.06, 0.1, 0.4, 0.04, 0.56, "woodLight", true),
    p("cylinder", 0.16, 0.24, 0.86, 0.22, 0.22, 0.2, "brass"),
    p("box", 0.6, 0.26, 0.82, 0.3, 0.4, 0.06, "ceramic", true),
    p("box", 0.24, 0.62, 0.56, 0.06, 0.06, 0.2, "brass"),
    p("box", 0.72, 0.62, 0.56, 0.06, 0.06, 0.2, "brass"),
  ];
}

function stoveParts(period: boolean): FurniturePart[] {
  if (period) {
    return [
      p("box", 0.02, 0.08, 0.0, 0.96, 0.84, 0.62, "iron", true),
      p("box", 0.0, 0.04, 0.62, 1.0, 0.92, 0.1, "iron", true),
      p("box", 0.1, 0.12, 0.72, 0.2, 0.2, 0.04, "brass"),
      p("box", 0.42, 0.12, 0.72, 0.2, 0.2, 0.04, "brass"),
      p("box", 0.1, 0.5, 0.72, 0.2, 0.2, 0.04, "brass"),
      p("box", 0.42, 0.5, 0.72, 0.2, 0.2, 0.04, "brass"),
      p("box", 0.08, 0.42, 1.2, 0.84, 0.08, 1.4, "iron", true),
      p("box", 0.0, 0.4, 2.5, 1.0, 0.5, 0.12, "iron", true),
    ];
  }
  return [
    p("box", 0.05, 0.08, 0.0, 0.88, 0.08, 0.1, "metal"),
    p("box", 0.05, 0.84, 0.0, 0.88, 0.08, 0.1, "metal"),
    p("box", 0.02, 0.04, 0.1, 0.96, 0.88, 0.72, "metal", true),
    p("box", 0.0, 0.02, 0.78, 1.0, 0.94, 0.07, "iron"),
    p("cylinder", 0.2, 0.26, 0.84, 0.24, 0.24, 0.05, "iron"),
    p("cylinder", 0.62, 0.26, 0.84, 0.24, 0.24, 0.05, "iron"),
    p("box", 0.04, 0.12, 0.3, 0.9, 0.04, 0.38, "glass", true),
    p("box", 0.08, 0.92, 0.62, 0.86, 0.04, 0.1, "brass"),
  ];
}

function tubParts(clawfoot: boolean): FurniturePart[] {
  const parts: FurniturePart[] = [
    p("box", 0.02, 0.06, 0.3, 0.96, 0.88, 0.44, "ceramic", true),
    p("box", 0.08, 0.12, 0.46, 0.84, 0.76, 0.28, "glass", true),
    p("cylinder", 0.82, 0.12, 0.6, 0.1, 0.1, 0.32, "brass"),
    p("box", 0.84, 0.14, 0.88, 0.12, 0.08, 0.06, "brass"),
  ];
  if (clawfoot) {
    parts.push(p("cylinder", 0.12, 0.16, 0.0, 0.1, 0.1, 0.32, "brass"));
    parts.push(p("cylinder", 0.82, 0.16, 0.0, 0.1, 0.1, 0.32, "brass"));
    parts.push(p("cylinder", 0.12, 0.76, 0.0, 0.1, 0.1, 0.32, "brass"));
    parts.push(p("cylinder", 0.82, 0.76, 0.0, 0.1, 0.1, 0.32, "brass"));
  }
  return parts;
}

function sinkParts(): FurniturePart[] {
  return [
    p("box", 0.06, 0.08, 0.0, 0.88, 0.8, 0.76, "wood", true),
    p("box", 0.04, 0.04, 0.76, 0.92, 0.9, 0.1, "ceramic", true),
    p("box", 0.18, 0.16, 0.7, 0.64, 0.56, 0.14, "ceramic", true),
    p("cylinder", 0.5, 0.08, 0.86, 0.08, 0.08, 0.22, "brass"),
    p("box", 0.44, 0.14, 0.96, 0.22, 0.08, 0.06, "brass"),
    p("box", 0.4, 0.64, 0.88, 0.2, 0.06, 0.06, "brass"),
  ];
}

function toiletParts(): FurniturePart[] {
  return [
    p("cylinder", 0.42, 0.24, 0.0, 0.5, 0.64, 0.4, "ceramic", true),
    p("box", 0.3, 0.18, 0.4, 0.48, 0.56, 0.16, "ceramic", true),
    p("box", 0.26, 0.0, 0.3, 0.56, 0.18, 0.62, "ceramic", true),
    p("cylinder", 0.46, 0.66, 0.42, 0.36, 0.3, 0.14, "linen"),
    p("box", 0.44, 0.02, 0.92, 0.24, 0.06, 0.08, "brass"),
  ];
}

function shelfParts(tiers: number, color: FurnitureColor = "wood"): FurniturePart[] {
  const parts: FurniturePart[] = [
    p("box", 0.02, 0.04, 0.0, 0.06, 0.06, 1.8, "woodDark"),
    p("box", 0.92, 0.04, 0.0, 0.06, 0.06, 1.8, "woodDark"),
    p("box", 0.02, 0.86, 0.0, 0.06, 0.06, 1.8, "woodDark"),
    p("box", 0.92, 0.86, 0.0, 0.06, 0.06, 1.8, "woodDark"),
  ];
  for (let tier = 0; tier < tiers; tier += 1) {
    parts.push(p("box", 0.04, 0.06, 0.2 + tier * 0.38, 0.92, 0.84, 0.05, color));
  }
  return parts;
}

function pianoParts(): FurniturePart[] {
  return [
    p("box", 0.02, 0.06, 0.3, 0.96, 0.88, 0.6, "woodDark", true),
    p("box", 0.04, 0.34, 0.9, 0.92, 0.56, 0.14, "wood", true),
    p("box", 0.04, 0.34, 0.84, 0.92, 0.22, 0.06, "paper"),
    p("box", 0.06, 0.56, 0.84, 0.88, 0.08, 0.1, "iron"),
    p("box", 0.06, 0.12, 0.0, 0.07, 0.72, 0.3, "woodDark"),
    p("box", 0.87, 0.12, 0.0, 0.07, 0.72, 0.3, "woodDark"),
    p("box", 0.1, 0.04, 0.1, 0.72, 0.04, 0.26, "wood"),
    p("box", 0.3, 0.1, 0.9, 0.4, 0.04, 0.34, "wood"),
  ];
}

function lampParts(): FurniturePart[] {
  return [
    p("cylinder", 0.4, 0.4, 0.0, 0.2, 0.2, 0.08, "brass"),
    p("box", 0.47, 0.47, 0.08, 0.06, 0.06, 1.3, "brass"),
    p("cylinder", 0.26, 0.26, 1.38, 0.48, 0.48, 0.36, "linen", true),
    p("cylinder", 0.38, 0.38, 1.72, 0.24, 0.24, 0.04, "brass"),
  ];
}

function clockParts(): FurniturePart[] {
  return [
    p("box", 0.18, 0.18, 0.0, 0.64, 0.64, 2.2, "woodDark", true),
    p("cylinder", 0.28, 0.16, 1.5, 0.44, 0.44, 0.08, "paper", true),
    p("box", 0.48, 0.34, 1.68, 0.04, 0.04, 0.26, "iron"),
    p("box", 0.44, 0.34, 1.68, 0.16, 0.04, 0.04, "iron"),
    p("box", 0.42, 0.34, 0.7, 0.16, 0.06, 0.5, "brass"),
    p("cylinder", 0.44, 0.34, 0.62, 0.12, 0.12, 0.12, "brass"),
    p("box", 0.12, 0.12, 2.2, 0.76, 0.76, 0.12, "wood", true),
  ];
}

function plantParts(): FurniturePart[] {
  return [
    p("cylinder", 0.34, 0.34, 0.0, 0.32, 0.32, 0.36, "ceramic", true),
    p("box", 0.47, 0.47, 0.36, 0.06, 0.06, 0.62, "woodDark"),
    p("ellipse", 0.16, 0.22, 0.9, 0.5, 0.46, 0.34, "plant", true),
    p("ellipse", 0.38, 0.38, 1.05, 0.44, 0.42, 0.32, "plant", true),
    p("ellipse", 0.28, 0.12, 1.15, 0.36, 0.36, 0.28, "plant", true),
  ];
}

function fireplaceParts(): FurniturePart[] {
  return [
    p("box", 0.02, 0.1, 0.0, 0.96, 0.78, 1.7, "stone", true),
    p("box", 0.14, 0.14, 0.0, 0.72, 0.62, 0.86, "stone", true),
    p("box", 0.2, 0.2, 0.0, 0.6, 0.56, 0.74, "shadow"),
    p("box", 0.24, 0.22, 0.64, 0.52, 0.52, 0.1, "woodDark"),
    p("box", 0.1, 0.06, 1.7, 0.8, 0.84, 0.12, "wood", true),
    p("box", 0.0, 0.02, 1.82, 1.0, 0.94, 0.1, "woodDark", true),
  ];
}

function rugParts(): FurniturePart[] {
  return [
    p("box", 0.0, 0.0, 0.0, 1.0, 1.0, 0.03, "clothWarm"),
    p("box", 0.06, 0.06, 0.03, 0.88, 0.88, 0.02, "cloth"),
    p("box", 0.16, 0.16, 0.05, 0.68, 0.68, 0.02, "woodLight"),
    p("box", 0.2, 0.2, 0.07, 0.6, 0.6, 0.02, "clothWarm"),
  ];
}

function curtainParts(): FurniturePart[] {
  const parts: FurniturePart[] = [
    p("box", 0.0, 0.4, 2.1, 1.0, 0.06, 0.06, "brass"),
  ];
  for (let i = 0; i < 5; i += 1) {
    parts.push(p("box", 0.04 + i * 0.19, 0.44, 0.5, 0.16, 0.06, 1.6, i % 2 ? "cloth" : "clothWarm", true));
  }
  return parts;
}

function dividerParts(screen: boolean): FurniturePart[] {
  if (screen) {
    return [
      p("box", 0.0, 0.2, 0.0, 0.3, 0.08, 1.35, "wood", true),
      p("box", 0.3, 0.08, 0.0, 0.3, 0.08, 1.35, "woodLight", true),
      p("box", 0.6, 0.2, 0.0, 0.3, 0.08, 1.35, "wood", true),
      p("box", 0.02, 0.24, 0.1, 0.26, 0.02, 1.05, "linen"),
      p("box", 0.32, 0.12, 0.1, 0.26, 0.02, 1.05, "cloth"),
      p("box", 0.62, 0.24, 0.1, 0.26, 0.02, 1.05, "linen"),
    ];
  }
  return [
    p("box", 0.02, 0.3, 0.0, 0.96, 0.36, 1.6, "stone", true),
    p("box", 0.02, 0.3, 1.6, 1.0, 0.42, 0.12, "wood", true),
  ];
}

// ---------------------------------------------------------------------------
// Seven generic fallback archetypes
// ---------------------------------------------------------------------------

export const FALLBACK_ARCHETYPES: FallbackArchetype[] = [
  "pedestal_object",
  "wall_fixture",
  "machinery_unit",
  "container_crate",
  "organic_form",
  "surface_clutter",
  "flat_zone",
];

export function fallbackParts(archetype: FallbackArchetype): FurniturePart[] {
  switch (archetype) {
    case "pedestal_object":
      return [
        p("box", 0.18, 0.18, 0.0, 0.64, 0.64, 0.2, "stone", true),
        p("box", 0.28, 0.28, 0.2, 0.44, 0.44, 0.42, "stone", true),
        p("cylinder", 0.3, 0.3, 0.62, 0.4, 0.4, 0.34, "ceramic", true),
        p("ellipse", 0.34, 0.34, 1.0, 0.32, 0.32, 0.36, "brass", true),
        p("cylinder", 0.42, 0.42, 1.32, 0.16, 0.16, 0.14, "brass"),
      ];
    case "wall_fixture":
      return [
        p("box", 0.08, 0.34, 0.8, 0.84, 0.08, 0.94, "woodDark", true),
        p("box", 0.14, 0.36, 0.86, 0.72, 0.04, 0.82, "paper", true),
        p("box", 0.2, 0.38, 0.52, 0.6, 0.04, 0.3, "cloth"),
        p("cylinder", 0.44, 0.38, 1.3, 0.12, 0.06, 0.12, "brass"),
      ];
    case "machinery_unit":
      return [
        p("box", 0.04, 0.08, 0.06, 0.92, 0.84, 1.1, "metal", true),
        p("box", 0.1, 0.1, 0.2, 0.36, 0.04, 0.24, "iron"),
        p("cylinder", 0.62, 0.14, 1.16, 0.24, 0.24, 0.1, "brass", true),
        p("box", 0.1, 0.12, 0.72, 0.8, 0.04, 0.18, "iron"),
        p("box", 0.84, 0.3, 0.3, 0.08, 0.08, 1.2, "metal"),
        p("box", 0.76, 0.3, 1.5, 0.24, 0.08, 0.08, "brass"),
        p("box", 0.14, 0.66, 0.14, 0.72, 0.24, 0.14, "woodDark"),
      ];
    case "container_crate":
      return [
        p("box", 0.06, 0.08, 0.0, 0.88, 0.84, 0.9, "wood", true),
        p("box", 0.06, 0.08, 0.9, 0.9, 0.86, 0.08, "woodDark", true),
        p("box", 0.1, 0.06, 0.1, 0.08, 0.88, 0.7, "woodDark"),
        p("box", 0.82, 0.06, 0.1, 0.08, 0.88, 0.7, "woodDark"),
        p("box", 0.1, 0.4, 0.8, 0.8, 0.08, 0.12, "iron"),
        p("box", 0.42, 0.9, 0.42, 0.16, 0.04, 0.2, "brass"),
      ];
    case "organic_form":
      return [
        p("cylinder", 0.24, 0.24, 0.0, 0.52, 0.52, 0.24, "stone", true),
        p("ellipse", 0.1, 0.12, 0.24, 0.52, 0.5, 0.56, "plant", true),
        p("ellipse", 0.38, 0.4, 0.4, 0.44, 0.42, 0.52, "plant", true),
        p("ellipse", 0.3, 0.14, 0.7, 0.36, 0.36, 0.42, "plant", true),
        p("ellipse", 0.52, 0.24, 0.58, 0.3, 0.3, 0.34, "plant", true),
      ];
    case "surface_clutter":
      return [
        p("box", 0.06, 0.2, 0.0, 0.26, 0.3, 0.04, "paper", true),
        p("box", 0.38, 0.1, 0.0, 0.2, 0.26, 0.12, "bookA", true),
        p("box", 0.42, 0.2, 0.12, 0.18, 0.24, 0.06, "bookB", true),
        p("cylinder", 0.68, 0.28, 0.0, 0.16, 0.16, 0.22, "ceramic", true),
        p("cylinder", 0.2, 0.62, 0.0, 0.14, 0.14, 0.28, "glass", true),
        p("box", 0.56, 0.62, 0.0, 0.2, 0.14, 0.1, "brass"),
      ];
    case "flat_zone":
    default:
      return [
        p("box", 0.0, 0.0, 0.0, 1.0, 1.0, 0.04, "stone", true),
        p("box", 0.08, 0.08, 0.04, 0.84, 0.84, 0.02, "iron"),
        p("line", 0.2, 0.2, 0.06, 0.6, 0.02, 0.02, "brass"),
        p("line", 0.4, 0.1, 0.06, 0.04, 0.8, 0.02, "brass"),
        p("ellipse", 0.3, 0.3, 0.06, 0.4, 0.4, 0.03, "shadow"),
      ];
  }
}

function normalizePartExtents(part: FurniturePart): FurniturePart {
  const w = Math.min(1, Math.max(0.02, part.w));
  const d = Math.min(1, Math.max(0.02, part.d));
  return {
    ...part,
    w,
    d,
    x: Math.min(Math.max(0, part.x), Math.max(0, 1 - w)),
    y: Math.min(Math.max(0, part.y), Math.max(0, 1 - d)),
    z: Math.max(0, part.z),
    h: Math.max(0.01, part.h),
  };
}

function partVolume(part: FurniturePart): number {
  if (part.shape === "cylinder" || part.shape === "ellipse") {
    return (Math.PI / 4) * part.w * part.d * part.h;
  }
  if (part.shape === "line") return Math.max(0.001, part.w * part.d * part.h);
  return part.w * part.d * part.h;
}

/**
 * Keep every piece within the 3–8 layered sub-volume budget. Aligned
 * same-colour parts (legs into runners, repeated shelves) merge first; tiny
 * trim is dropped last, never a structural slab.
 */
function finalizeParts(input: FurniturePart[]): FurniturePart[] {
  let parts = input.map(normalizePartExtents);
  // Merge aligned same-colour boxes/cylinders when their union stays dense.
  let merged = true;
  while (merged && parts.length > 8) {
    merged = false;
    let best: { a: number; b: number; ratio: number; box: FurniturePart } | null = null;
    for (let i = 0; i < parts.length; i += 1) {
      for (let j = i + 1; j < parts.length; j += 1) {
        const a = parts[i]!;
        const b = parts[j]!;
        if (a.color !== b.color || a.shape !== b.shape) continue;
        if (a.shape !== "box" && a.shape !== "line" && a.shape !== "cylinder") continue;
        if (Math.abs(a.z - b.z) > 0.01 || Math.abs(a.h - b.h) > 0.01) continue;
        const x0 = Math.min(a.x, b.x);
        const y0 = Math.min(a.y, b.y);
        const x1 = Math.max(a.x + a.w, b.x + b.w);
        const y1 = Math.max(a.y + a.d, b.y + b.d);
        const w = x1 - x0;
        const d = y1 - y0;
        const fill = (a.w * a.d + b.w * b.d) / Math.max(0.0001, w * d);
        if (fill < 0.62) continue;
        const box: FurniturePart = {
          ...a,
          x: x0,
          y: y0,
          w,
          d,
          z: a.z,
          h: a.h,
          rim: a.rim || b.rim,
        };
        if (!best || fill > best.ratio) best = { a: i, b: j, ratio: fill, box };
      }
    }
    if (best) {
      parts = parts.filter((_, index) => index !== best!.a && index !== best!.b);
      parts.push(best.box);
      merged = true;
    }
  }
  // Drop the smallest trim until within the 8-part budget.
  while (parts.length > 8) {
    let smallest = 0;
    for (let i = 1; i < parts.length; i += 1) {
      if (partVolume(parts[i]!) < partVolume(parts[smallest]!)) smallest = i;
    }
    parts.splice(smallest, 1);
  }
  // Every piece reads as layered volume, never a single slab.
  if (parts.length < 3) {
    const base = parts[0] ?? { shape: "box" as const, x: 0.05, y: 0.05, z: 0, w: 0.9, d: 0.9, h: 0.4, color: "wood" as const };
    const accents: Array<[string, FurnitureColor]> = [
      ["woodLight", "woodLight"],
      ["woodDark", "woodDark"],
    ];
    while (parts.length < 3) {
      const index = parts.length;
      const accent = accents[index - 1] ?? ["woodLight", "woodLight"];
      parts.push({
        shape: "box",
        x: base.x + 0.08,
        y: base.y + (index === 1 ? 0.08 : Math.max(0.02, base.d - 0.14)),
        z: base.z + base.h * (index === 1 ? 0.35 : 0.65),
        w: Math.max(0.08, base.w - 0.16),
        d: Math.max(0.04, Math.min(0.14, base.d * 0.35)),
        h: Math.max(0.04, base.h * 0.3),
        color: accent[1],
      });
    }
  }
  return parts;
}

function spec(
  kind: string,
  parts: FurniturePart[],
  footprint: { w: number; d: number },
  height: number,
  options: Partial<FurnitureSpec> = {},
): FurnitureSpec {
  return {
    kind,
    footprint,
    height,
    parts: finalizeParts(parts),
    container: false,
    surface: false,
    wallSnap: false,
    ...options,
  };
}

const PRESETS = new Map<string, FurnitureSpec>();
function register(specification: FurnitureSpec): void {
  PRESETS.set(specification.kind, specification);
}

register(spec("sofa", seatParts(), { w: 2.0, d: 0.95 }, 0.95, { surface: true, wallSnap: true }));
register(spec("armchair", seatParts(), { w: 1.0, d: 0.95 }, 0.95, { surface: true, wallSnap: true }));
register(spec("wingback", seatParts(), { w: 1.0, d: 0.95 }, 1.35, { surface: true, wallSnap: true }));
register(spec("dining_chair", seatParts(), { w: 0.55, d: 0.55 }, 0.95, { surface: true }));
register(spec("bench", [
  ...legs([0.05, 0.9], [0.1, 0.82], 0.34),
  p("box", 0.02, 0.04, 0.34, 0.96, 0.9, 0.12, "wood", true),
  p("box", 0.08, 0.1, 0.46, 0.84, 0.76, 0.08, "cloth", true),
  p("box", 0.02, 0.4, 0.46, 0.96, 0.1, 0.1, "woodDark"),
], { w: 1.6, d: 0.55 }, 0.55, { surface: true, wallSnap: true }));
register(spec("stool", [
  p("cylinder", 0.2, 0.2, 0.42, 0.6, 0.6, 0.1, "wood", true),
  ...legs([0.2, 0.72], [0.2, 0.72], 0.42),
], { w: 0.5, d: 0.5 }, 0.55, { surface: true }));
register(spec("chaise_daybed", [
  p("box", 0.03, 0.06, 0.26, 0.94, 0.88, 0.16, "woodDark", true),
  p("box", 0.05, 0.08, 0.42, 0.9, 0.84, 0.16, "cloth", true),
  p("box", 0.03, 0.06, 0.42, 0.94, 0.12, 0.62, "wood", true),
  p("box", 0.08, 0.16, 0.58, 0.5, 0.14, 0.14, "linen", true),
  ...legs([0.08, 0.88], [0.1, 0.84], 0.26),
], { w: 2.0, d: 0.9 }, 1.0, { surface: true, wallSnap: true }));

const diningTable = tableParts(true);
register(spec("dining_table", diningTable.parts, diningTable.footprint, 0.9, { surface: true }));
register(spec("round_table", [
  p("cylinder", 0.2, 0.2, 0.72, 0.6, 0.6, 0.08, "wood", true),
  p("cylinder", 0.44, 0.44, 0.06, 0.12, 0.12, 0.66, "woodDark"),
  p("cylinder", 0.3, 0.3, 0.0, 0.4, 0.4, 0.06, "woodDark"),
  p("cylinder", 0.44, 0.44, 0.8, 0.12, 0.12, 0.1, "ceramic", true),
], { w: 1.3, d: 1.3 }, 0.9, { surface: true }));
register(spec("coffee_table", [
  p("box", 0.04, 0.06, 0.34, 0.92, 0.88, 0.08, "wood", true),
  ...legs([0.08, 0.86], [0.12, 0.82], 0.36),
  p("box", 0.14, 0.2, 0.06, 0.72, 0.6, 0.05, "woodDark"),
  p("box", 0.3, 0.3, 0.42, 0.3, 0.24, 0.06, "bookA", true),
], { w: 1.1, d: 0.6 }, 0.45, { surface: true }));
register(spec("desk", [
  p("box", 0.02, 0.08, 0.72, 0.96, 0.84, 0.1, "wood", true),
  p("box", 0.06, 0.14, 0.1, 0.24, 0.7, 0.62, "woodDark", true),
  p("box", 0.7, 0.14, 0.1, 0.24, 0.7, 0.62, "woodDark", true),
  p("box", 0.34, 0.5, 0.1, 0.32, 0.34, 0.4, "shadow"),
  p("box", 0.1, 0.1, 0.5, 0.2, 0.04, 0.16, "brass"),
  p("box", 0.7, 0.1, 0.5, 0.2, 0.04, 0.16, "brass"),
  p("box", 0.34, 0.34, 0.84, 0.32, 0.24, 0.04, "paper", true),
  p("cylinder", 0.72, 0.26, 0.84, 0.12, 0.12, 0.16, "brass"),
], { w: 1.6, d: 0.75 }, 0.95, { surface: true, container: true, wallSnap: true }));
register(spec("writing_bureau", [
  p("box", 0.03, 0.08, 0.0, 0.94, 0.84, 0.74, "woodDark", true),
  p("box", 0.18, 0.08, 0.74, 0.82, 0.76, 0.08, "wood", true),
  p("box", 0.18, 0.08, 0.82, 0.82, 0.16, 0.5, "wood", true),
  p("box", 0.22, 0.1, 0.88, 0.74, 0.08, 0.32, "woodDark"),
  p("box", 0.06, 0.12, 0.2, 0.42, 0.04, 0.1, "brass"),
  p("box", 0.52, 0.12, 0.2, 0.42, 0.04, 0.1, "brass"),
  p("box", 0.06, 0.12, 0.42, 0.42, 0.04, 0.1, "brass"),
], { w: 1.4, d: 0.7 }, 1.35, { surface: true, container: true, wallSnap: true }));
register(spec("console_table", [
  p("box", 0.02, 0.16, 0.74, 0.96, 0.68, 0.08, "wood", true),
  ...legs([0.06, 0.9], [0.2, 0.78], 0.74),
  p("box", 0.1, 0.16, 0.28, 0.8, 0.04, 0.06, "woodDark"),
  p("cylinder", 0.42, 0.3, 0.82, 0.16, 0.16, 0.22, "ceramic", true),
], { w: 1.4, d: 0.45 }, 1.05, { surface: true, wallSnap: true }));
register(spec("vanity", [
  p("box", 0.04, 0.08, 0.0, 0.92, 0.78, 0.64, "wood", true),
  p("box", 0.02, 0.06, 0.64, 0.96, 0.86, 0.1, "woodDark", true),
  p("cylinder", 0.3, 0.26, 0.74, 0.4, 0.4, 0.14, "glass", true),
  p("box", 0.42, 0.02, 0.74, 0.16, 0.08, 1.15, "woodDark"),
  p("cylinder", 0.3, 0.02, 1.9, 0.4, 0.2, 0.06, "brass"),
  p("box", 0.1, 0.14, 0.2, 0.36, 0.04, 0.32, "woodLight"),
  p("box", 0.54, 0.14, 0.2, 0.36, 0.04, 0.32, "woodLight"),
], { w: 1.2, d: 0.55 }, 2.0, { surface: true, container: true, wallSnap: true }));
register(spec("workbench", [
  p("box", 0.02, 0.06, 0.74, 0.96, 0.88, 0.12, "wood", true),
  ...legs([0.06, 0.88], [0.1, 0.84], 0.74),
  p("box", 0.1, 0.1, 0.28, 0.8, 0.7, 0.08, "woodDark"),
  p("box", 0.2, 0.3, 0.86, 0.24, 0.2, 0.12, "iron", true),
  p("box", 0.62, 0.3, 0.86, 0.24, 0.2, 0.1, "woodDark", true),
], { w: 1.8, d: 0.7 }, 1.0, { surface: true, wallSnap: true }));

register(spec("bed_single", bedParts(false, true), { w: 1.1, d: 2.0 }, 0.95, { surface: true, wallSnap: true }));
register(spec("bed_double", bedParts(false, false), { w: 1.6, d: 2.0 }, 1.0, { surface: true, wallSnap: true }));
register(spec("bed_canopy", bedParts(true, false), { w: 1.7, d: 2.1 }, 2.25, { surface: true, wallSnap: true }));
register(spec("crib", [
  p("box", 0.04, 0.06, 0.3, 0.92, 0.88, 0.14, "wood", true),
  p("box", 0.08, 0.12, 0.44, 0.84, 0.76, 0.12, "linen", true),
  p("box", 0.06, 0.08, 0.0, 0.06, 0.08, 0.3, "woodDark"),
  p("box", 0.88, 0.08, 0.0, 0.06, 0.08, 0.3, "woodDark"),
  p("box", 0.06, 0.84, 0.0, 0.06, 0.08, 0.3, "woodDark"),
  p("box", 0.88, 0.84, 0.0, 0.06, 0.08, 0.3, "woodDark"),
  p("box", 0.04, 0.04, 0.6, 0.92, 0.06, 0.5, "woodLight"),
  p("box", 0.04, 0.88, 0.6, 0.92, 0.06, 0.5, "woodLight"),
  p("box", 0.08, 0.2, 0.5, 0.16, 0.2, 0.1, "clothWarm"),
], { w: 0.9, d: 1.4 }, 1.1, { surface: true, wallSnap: true }));
register(spec("rug", rugParts(), { w: 2.6, d: 1.8 }, 0.08, {}));
register(spec("runner", rugParts(), { w: 3.0, d: 0.8 }, 0.08, {}));
register(spec("curtain", curtainParts(), { w: 1.6, d: 0.14 }, 2.2, { wallSnap: true }));

register(spec("wardrobe", storageParts(true), { w: 1.5, d: 0.6 }, 1.95, { container: true, wallSnap: true }));
register(spec("dresser", storageParts(false), { w: 1.3, d: 0.5 }, 0.95, { container: true, wallSnap: true }));
register(spec("chest_of_drawers", storageParts(false), { w: 1.3, d: 0.5 }, 0.95, { container: true, wallSnap: true }));
register(spec("bookshelf", bookshelfParts(), { w: 1.4, d: 0.4 }, 1.8, { container: true, wallSnap: true }));
register(spec("trunk", fallbackParts("container_crate"), { w: 0.9, d: 0.55 }, 0.6, { container: true, wallSnap: true }));
register(spec("chest", fallbackParts("container_crate"), { w: 0.9, d: 0.55 }, 0.6, { container: true, wallSnap: true }));
register(spec("sideboard", storageParts(false), { w: 1.8, d: 0.5 }, 0.95, { surface: true, container: true, wallSnap: true }));
register(spec("credenza", storageParts(false), { w: 1.8, d: 0.5 }, 0.95, { surface: true, container: true, wallSnap: true }));
register(spec("coat_rack", [
  p("cylinder", 0.42, 0.42, 0.0, 0.16, 0.16, 0.08, "woodDark"),
  p("box", 0.46, 0.46, 0.08, 0.08, 0.08, 1.7, "wood"),
  p("box", 0.2, 0.46, 1.5, 0.6, 0.06, 0.06, "brass"),
  p("box", 0.44, 0.22, 1.3, 0.08, 0.16, 0.1, "brass"),
  p("box", 0.2, 0.5, 0.8, 0.18, 0.1, 0.9, "cloth"),
  p("box", 0.56, 0.5, 0.9, 0.18, 0.1, 0.72, "clothWarm"),
], { w: 0.7, d: 0.5 }, 1.85, { wallSnap: true }));
register(spec("pantry_shelves", shelfParts(4), { w: 1.5, d: 0.45 }, 1.8, { container: true, wallSnap: true }));
register(spec("wine_rack", [
  p("box", 0.04, 0.08, 0.0, 0.92, 0.84, 1.6, "woodDark", true),
  p("box", 0.08, 0.12, 0.16, 0.84, 0.72, 0.06, "wood"),
  p("box", 0.08, 0.12, 0.52, 0.84, 0.72, 0.06, "wood"),
  p("box", 0.08, 0.12, 0.88, 0.84, 0.72, 0.06, "wood"),
  p("box", 0.08, 0.12, 1.24, 0.84, 0.72, 0.06, "wood"),
  p("cylinder", 0.14, 0.22, 0.58, 0.2, 0.2, 0.32, "glass"),
  p("cylinder", 0.14, 0.22, 0.94, 0.2, 0.2, 0.32, "glass"),
  p("cylinder", 0.14, 0.22, 1.3, 0.2, 0.2, 0.32, "glass"),
], { w: 1.2, d: 0.45 }, 1.7, { container: true, wallSnap: true }));

register(spec("stove", stoveParts(false), { w: 1.0, d: 0.7 }, 1.05, { wallSnap: true }));
register(spec("hearth_range", stoveParts(true), { w: 1.4, d: 0.85 }, 2.65, { wallSnap: true }));
register(spec("icebox", storageParts(true), { w: 0.8, d: 0.7 }, 1.5, { container: true, wallSnap: true }));
register(spec("fridge", [
  p("box", 0.04, 0.06, 0.04, 0.92, 0.86, 1.9, "metal", true),
  p("box", 0.06, 0.09, 0.98, 0.88, 0.04, 0.04, "iron"),
  p("box", 0.86, 0.1, 1.2, 0.04, 0.06, 0.5, "brass"),
  p("box", 0.86, 0.1, 0.6, 0.04, 0.06, 0.42, "brass"),
  p("box", 0.06, 0.1, 1.94, 0.88, 0.78, 0.04, "metal"),
  p("box", 0.1, 0.1, 0.06, 0.8, 0.04, 0.5, "shadow"),
], { w: 0.85, d: 0.7 }, 2.0, { container: true, wallSnap: true }));
register(spec("counter", counterParts(), { w: 1.6, d: 0.65 }, 0.95, { surface: true, wallSnap: true }));
register(spec("island", counterParts(), { w: 1.8, d: 0.9 }, 0.95, { surface: true }));
register(spec("fireplace", fireplaceParts(), { w: 1.8, d: 0.6 }, 1.95, { wallSnap: true }));

register(spec("bathtub", tubParts(false), { w: 1.7, d: 0.8 }, 0.95, { wallSnap: true }));
register(spec("clawfoot_tub", tubParts(true), { w: 1.7, d: 0.8 }, 0.95, { wallSnap: true }));
register(spec("shower", [
  p("box", 0.04, 0.04, 0.0, 0.92, 0.92, 0.14, "ceramic", true),
  p("box", 0.06, 0.06, 0.14, 0.88, 0.06, 1.9, "glass", true),
  p("box", 0.06, 0.88, 0.14, 0.88, 0.06, 1.9, "glass", true),
  p("box", 0.84, 0.06, 0.14, 0.06, 0.88, 1.9, "glass", true),
  p("cylinder", 0.6, 0.16, 1.7, 0.16, 0.16, 0.1, "brass"),
  p("box", 0.68, 0.2, 1.8, 0.08, 0.08, 0.26, "brass"),
], { w: 1.0, d: 1.0 }, 2.05, { wallSnap: true }));
register(spec("sink", sinkParts(), { w: 1.0, d: 0.55 }, 1.05, { surface: true, wallSnap: true }));
register(spec("vanity_sink", sinkParts(), { w: 1.2, d: 0.55 }, 1.05, { surface: true, wallSnap: true }));
register(spec("toilet", toiletParts(), { w: 0.6, d: 0.75 }, 0.95, { wallSnap: true }));
register(spec("wc", toiletParts(), { w: 0.6, d: 0.75 }, 0.95, { wallSnap: true }));

register(spec("folding_screen", dividerParts(true), { w: 1.4, d: 0.5 }, 1.4, {}));
register(spec("partition", dividerParts(false), { w: 1.6, d: 0.4 }, 1.7, {}));
register(spec("pillar", [
  p("box", 0.16, 0.16, 0.0, 0.68, 0.68, 0.16, "stone", true),
  p("cylinder", 0.3, 0.3, 0.16, 0.4, 0.4, 1.8, "stone", true),
  p("cylinder", 0.26, 0.26, 1.26, 0.48, 0.48, 0.12, "stone", true),
  p("box", 0.1, 0.1, 1.96, 0.8, 0.8, 0.14, "stone", true),
  p("box", 0.2, 0.2, 2.1, 0.6, 0.6, 0.08, "stone", true),
], { w: 0.7, d: 0.7 }, 2.2, {}));
register(spec("column", PRESETS.get("pillar")!.parts, { w: 0.7, d: 0.7 }, 2.2, {}));
register(spec("grandfather_clock", clockParts(), { w: 0.65, d: 0.4 }, 2.3, { wallSnap: true }));
register(spec("floor_lamp", lampParts(), { w: 0.45, d: 0.45 }, 1.75, {}));
register(spec("candelabra", [
  p("cylinder", 0.38, 0.38, 0.0, 0.24, 0.24, 0.06, "brass"),
  p("box", 0.46, 0.46, 0.06, 0.08, 0.08, 0.9, "brass"),
  p("box", 0.2, 0.46, 0.68, 0.6, 0.06, 0.06, "brass"),
  ...[-0.0].flatMap(() => [
    p("cylinder", 0.16, 0.42, 0.74, 0.08, 0.14, 0.34, "linen"),
    p("cylinder", 0.46, 0.42, 0.84, 0.08, 0.14, 0.34, "linen"),
    p("cylinder", 0.76, 0.42, 0.74, 0.08, 0.14, 0.34, "linen"),
  ]),
], { w: 0.9, d: 0.3 }, 1.2, { surface: true, wallSnap: true }));
register(spec("piano", pianoParts(), { w: 1.8, d: 0.8 }, 1.45, { wallSnap: true }));
register(spec("standing_mirror", [
  p("box", 0.1, 0.2, 0.0, 0.8, 0.1, 0.12, "woodDark"),
  p("box", 0.16, 0.22, 0.12, 0.68, 0.08, 1.7, "wood", true),
  p("box", 0.22, 0.24, 0.2, 0.56, 0.04, 1.54, "glass", true),
  p("box", 0.1, 0.22, 0.1, 0.8, 0.08, 1.72, "woodDark"),
], { w: 0.7, d: 0.4 }, 1.85, { wallSnap: true }));
register(spec("potted_plant", plantParts(), { w: 0.6, d: 0.6 }, 1.45, {}));

const ALIASES: Array<[RegExp, string]> = [
  [/\b(sofa|couch|settee|divan)\b/, "sofa"],
  [/\b(wingback|wing chair|bergère|bergere)\b/, "wingback"],
  [/\b(armchair|arm chair|easy chair)\b/, "armchair"],
  [/\b(dining chair|chair)\b/, "dining_chair"],
  [/\b(bench|pew|settle)\b/, "bench"],
  [/\b(stool|ottoman|footstool)\b/, "stool"],
  [/\b(chaise|daybed|day bed|fainting couch)\b/, "chaise_daybed"],
  [/\b(round table|breakfast table|tea table)\b/, "round_table"],
  [/\b(coffee table|low table)\b/, "coffee_table"],
  [/\b(writing bureau|bureau|secretary|escritoire)\b/, "writing_bureau"],
  [/\b(dining table|table|banquet table)\b/, "dining_table"],
  [/\b(desk|writing desk|roll.?top)\b/, "desk"],
  [/\b(console|hall table|side table|pier table)\b/, "console_table"],
  [/\b(vanity|dressing table|dressing mirror)\b/, "vanity"],
  [/\b(workbench|work bench|bench saw|trestle)\b/, "workbench"],
  // "Reed bed", "flower bed" and "pet bed" are not sleeping furniture. Match
  // these before the generic bed alias so a pond reed bed never renders as a
  // double bed in the middle of the water.
  [/\b(reed bed|reeds?|reed clump|bulrush|rushes|flower bed|flowerbed|seed bed|plant bed|garden bed|river bed|lake bed|sea bed|ocean bed|bed of (?:reeds?|flowers?|roses?|ferns?|grass))\b/, "organic_form"],
  [/\b(pet bed|dog bed|cat bed|animal bed)\b/, "organic_form"],
  [/\b(canopy bed|four.?poster|four poster|canopied bed)\b/, "bed_canopy"],
  [/\b(single bed|twin bed|small bed|cot)\b/, "bed_single"],
  [/\b(double bed|king bed|queen bed|master bed|bed)\b/, "bed_double"],
  [/\b(crib|cradle|bassinet)\b/, "crib"],
  [/\b(runner)\b/, "runner"],
  [/\b(rug|carpet|mat)\b/, "rug"],
  [/\b(curtain|drape|drapery|valance)\b/, "curtain"],
  [/\b(wardrobe|armoire|closet|clothes press)\b/, "wardrobe"],
  [/\b(chest of drawers|dresser|commode)\b/, "chest_of_drawers"],
  [/\b(bookshelf|bookcase|book shelf|shelving)\b/, "bookshelf"],
  [/\b(trunk|chest|strongbox|footlocker)\b/, "trunk"],
  [/\b(sideboard|credenza|buffet|hutch)\b/, "sideboard"],
  [/\b(coat rack|hat stand|hall stand|umbrella stand)\b/, "coat_rack"],
  [/\b(pantry shelf|pantry shelves|larder shelves)\b/, "pantry_shelves"],
  [/\b(wine rack|bottle rack|cellar rack)\b/, "wine_rack"],
  [/\b(hearth range|cast.?iron range|range|aga|kitchen range)\b/, "hearth_range"],
  [/\b(stove|stovetop|cooktop|hob|oven)\b/, "stove"],
  [/\b(icebox|ice box)\b/, "icebox"],
  [/\b(fridge|refrigerator|freezer)\b/, "fridge"],
  [/\b(kitchen counter|counter|worktop|countertop|cupboard)\b/, "counter"],
  [/\b(island|kitchen island)\b/, "island"],
  [/\b(fireplace|hearth|chimney.?piece|mantel)\b/, "fireplace"],
  [/\b(clawfoot tub|clawfoot|slipper bath)\b/, "clawfoot_tub"],
  [/\b(bathtub|bath ?tub|tub)\b/, "bathtub"],
  [/\b(shower|shower stall)\b/, "shower"],
  [/\b(vanity sink|washbasin|basin)\b/, "vanity_sink"],
  [/\b(sink|wash ?stand)\b/, "sink"],
  [/\b(toilet|water closet|\bwc\b|privy|commode)\b/, "toilet"],
  [/\b(folding screen|screen|room divider|divider)\b/, "folding_screen"],
  [/\b(partition|low wall|half wall)\b/, "partition"],
  [/\b(pillar|column|post)\b/, "pillar"],
  [/\b(grandfather clock|longcase clock|grandmother clock|tall clock)\b/, "grandfather_clock"],
  [/\b(floor lamp|standing lamp|standard lamp|lamp)\b/, "floor_lamp"],
  [/\b(candelabra|candlestick|candelabrum|chandelier)\b/, "candelabra"],
  [/\b(piano|pianoforte|harpsichord|organ)\b/, "piano"],
  [/\b(standing mirror|cheval mirror|full.?length mirror|looking glass)\b/, "standing_mirror"],
  [/\b(potted plant|plant|fern|palm|flower urn|topiary)\b/, "potted_plant"],
];

function fallbackArchetypeFor(text: string): FallbackArchetype {
  if (/\b(painting|portrait|picture|frame|sconce|plaque|tapestry|rack|wall map|mirror|balustrade|railing|banister|fence|gate|arch|archway|gateway|sign|signpost|banner)\b/.test(text)) {
    return "wall_fixture";
  }
  if (/\b(machine|machinery|boiler|engine|apparatus|clockwork|generator|pump|still|loom|press)\b/.test(text)) {
    return "machinery_unit";
  }
  if (/\b(crate|barrel|sack|sacks|baggage|luggage|suitcase|box|bin|basket|hamper|strongbox|locker|lockers|toolbox|tool chest)\b/.test(text)) {
    return "container_crate";
  }
  if (/\b(tree|fountain|pond|water|reeds?|reed|flower|flowers|blossom|pet bed|rubble|rock|bush|shrub|hedge|ivy|moss|bone|corpse|grass|lawn|turf|planter|flowerbed)\b/.test(text)) {
    return "organic_form";
  }
  if (/\b(letter|letters|tea tray|tray|bottle|bottles|phone|cup|teacup|paper|clutter|book|journal|scroll|ink|pipe)\b/.test(text)) {
    return "surface_clutter";
  }
  if (/\b(hearth slab|grate|grating|trapdoor|trap door|mat|magic circle|ritual circle|sigil|slab|boardwalk|decking|deck|pier|jetty|dock|stage|platform|lawn patch|picnic|blanket|path|pathway|promenade)\b/.test(text)) {
    return "flat_zone";
  }
  if (/\b(statue|bust|shrine|trophy|urn|vase|obelisk|idol|reliquary|pedestal)\b/.test(text)) {
    return "pedestal_object";
  }
  return "pedestal_object";
}

const FALLBACK_FOOTPRINTS: Record<FallbackArchetype, { w: number; d: number }> = {
  pedestal_object: { w: 0.7, d: 0.7 },
  wall_fixture: { w: 1.0, d: 0.25 },
  machinery_unit: { w: 1.1, d: 0.8 },
  container_crate: { w: 0.8, d: 0.7 },
  organic_form: { w: 1.0, d: 1.0 },
  surface_clutter: { w: 0.8, d: 0.5 },
  flat_zone: { w: 1.4, d: 1.2 },
};

function fallbackSpec(archetype: FallbackArchetype): FurnitureSpec {
  return spec(
    archetype,
    fallbackParts(archetype),
    FALLBACK_FOOTPRINTS[archetype],
    archetype === "flat_zone" ? 0.12 : 1.2,
    {
      archetype,
      surface: archetype === "container_crate" || archetype === "flat_zone",
      container: archetype === "container_crate",
    },
  );
}

/** Resolve a furniture kind from an anchor's explicit kind, tag and label. */
export function inferFurnitureSpec(anchor: Pick<AnchorDef, "semanticTag" | "label" | "furnitureKind">): FurnitureSpec {
  const explicit = anchor.furnitureKind?.trim().toLowerCase();
  if (explicit && PRESETS.has(explicit)) return PRESETS.get(explicit)!;
  if (explicit && (FALLBACK_ARCHETYPES as string[]).includes(explicit)) {
    return fallbackSpec(explicit as FallbackArchetype);
  }
  const text = `${anchor.semanticTag} ${anchor.label}`.toLowerCase().replace(/[_-]+/g, " ");
  for (const [pattern, kind] of ALIASES) {
    if (!pattern.test(text)) continue;
    const preset = PRESETS.get(kind);
    if (preset) return preset;
    if ((FALLBACK_ARCHETYPES as string[]).includes(kind)) {
      return fallbackSpec(kind as FallbackArchetype);
    }
  }
  return fallbackSpec(fallbackArchetypeFor(text));
}

export function inferFurnitureKind(anchor: Pick<AnchorDef, "semanticTag" | "label" | "furnitureKind">): string {
  return inferFurnitureSpec(anchor).kind;
}

export function furniturePresets(): string[] {
  return [...PRESETS.keys()].sort();
}

export function isKnownFurnitureKind(kind: string): boolean {
  return PRESETS.has(kind) || (FALLBACK_ARCHETYPES as string[]).includes(kind);
}

/** A piece can be snapped to a room wall when the kit says so. */
export function snapsToWall(anchor: Pick<AnchorDef, "semanticTag" | "label" | "furnitureKind">): boolean {
  return inferFurnitureSpec(anchor).wallSnap;
}
