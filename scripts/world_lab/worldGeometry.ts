/**
 * Lab wrapper around the reusable production world-composition repair.
 * General rules only: importance hierarchy, landmark minimum and pin
 * de-clumping inside each district. No town-specific coordinates.
 */
import type { WorldDef } from "../../src/core/schema.ts";
import { refineGeneratedWorldComposition } from "../../src/core/worldComposition.ts";
import type { WorldArchetypeDef } from "./worldArchetypePriors.ts";

export interface GeometryRepairReport {
  applied: string[];
  notes: string[];
}

export function composeWorld(
  world: WorldDef,
  archetype: WorldArchetypeDef,
): { world: WorldDef; report: GeometryRepairReport } {
  return refineGeneratedWorldComposition(world, { landmarkMin: archetype.landmarkMin });
}
