/**
 * Compatibility entrypoint for the interior renderer. The Warm Cutaway
 * implementation lives in warmRenderer.ts and supports both the 2D plan and
 * the two isometric angles.
 */
export {
  FALLBACK_ARCHETYPES,
  drawIso,
  fitIsoCamera,
  fitPlanCamera,
  hitAtPoint,
  isoFitScale,
  isoFloorLabel,
  isoProjectionForRoom,
  nextViewAngle,
  planBounds,
  planFitScale,
  viewAngleLabel,
  type IsoCamera,
  type IsoDrawOptions,
  type IsoHit,
  type IsoSelection,
  type LabelsMode,
  type ViewAngle,
  type InteriorMode,
} from "./warmRenderer.ts";
