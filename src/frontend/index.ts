import type { SpindleFrontendContext } from "lumiverse-spindle-types";
import styles from "./ui/styles.css" with { type: "text" };
import { SpindleMapController } from "./canvas/controller.ts";

let activeController: SpindleMapController | null = null;

const MAP_ICON = `<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1" stroke-linejoin="round"><path d="M3 5.2 7 4l3 1.8L14 4.5l3 1.7v8.7l-3 1.2-4-2-3 1.1L3 14.7V5.2Z"/><circle cx="7" cy="9.4" r=".9"/><circle cx="12.6" cy="11.2" r=".9"/><path d="M7.6 9.7 12 10.9"/></svg>`;

export function setup(ctx: SpindleFrontendContext) {
  // Register the message handler before flushing queued backend startup
  // messages. The controller calls ctx.ready() from start().
  ctx.deferReady();
  const tab = ctx.ui.registerDrawerTab({
    id: "spatial_map",
    title: "Spatial Map",
    shortName: "Map",
    headerTitle: "Spatial Map",
    description: "A zero-image, pure-vector dual-scale spatial map and containment tracker.",
    keywords: ["map", "spatial", "containment", "roleplay", "town", "isometric"],
    iconSvg: MAP_ICON,
  });

  const controller = new SpindleMapController(ctx, tab, styles);
  activeController = controller;
  controller.start();
  return () => {
    if (activeController === controller) activeController = null;
    controller.dispose();
  };
}

export function teardown(): void {
  // Some hosts call the module-level teardown instead of the returned cleanup.
  activeController?.dispose();
  activeController = null;
}
