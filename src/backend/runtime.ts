import type { SpindleAPI } from "lumiverse-spindle-types";

declare const spindle: SpindleAPI;

/** The host injects `spindle` into the extension worker. */
export function host(): SpindleAPI {
  return spindle;
}
