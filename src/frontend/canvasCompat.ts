/**
 * Narrow compatibility shims for the Lumiverse Canvas extension's sidebar UI.
 *
 * Canvas can render a Drawer tab through its own mirror rail instead of the host
 * shell. In that layout, `tab.activate()` opens or closes the shell without
 * emitting a drawer-change event, and the host X can hide the panel without
 * telling the extension. Every DOM lookup here is optional and guarded: on a
 * normal host, or if Canvas changes its markup, these helpers must be harmless
 * no-ops rather than throwing or blocking the public activation path.
 */

function clickCanvasMirrorTab(tabId: string): boolean {
  try {
    if (typeof document === "undefined") return false;
    const buttons = [...document.querySelectorAll<HTMLElement>("button")].filter(
      (button) => button.getAttribute("data-tab-id") === tabId,
    );
    if (buttons.length === 0) return false;
    const mirror = buttons.find((button) => button.hasAttribute("data-mirror-key"));
    const target = mirror ?? buttons[0];
    target?.click();
    return Boolean(target);
  } catch {
    return false;
  }
}

export interface CanvasDrawerTabRecovery {
  tabId: string;
  activate: () => void;
  isVisible: () => boolean;
  refresh: (forceShowDrawer?: boolean) => void;
  isDestroyed: () => boolean;
}

/**
 * Try the public host activation first. If the Canvas layout neither opens the
 * tab nor emits an event, click its mirror button after the shell settles and
 * refresh the extension state explicitly. If no mirror exists, this ends as a
 * no-op after the public activation attempt.
 */
export function recoverCanvasDrawerTab(options: CanvasDrawerTabRecovery): void {
  try {
    options.activate();
  } catch {
    // The fallback below is still allowed to try; a missing tab is a no-op.
  }
  window.setTimeout(() => {
    if (options.isDestroyed()) return;
    if (options.isVisible()) {
      // Canvas does not emit a drawer event after this open path. Refresh
      // explicitly so the reopened panel is visible and drawing resumes.
      options.refresh(true);
      return;
    }
    if (!clickCanvasMirrorTab(options.tabId)) return;
    window.setTimeout(() => {
      if (!options.isDestroyed()) options.refresh(true);
    }, 260);
  }, 180);
}

/** Let a host-initiated close animation finish before sampling drawer state. */
export function scheduleCanvasCloseRefresh(
  refresh: () => void,
  isDestroyed: () => boolean,
): void {
  window.setTimeout(() => {
    if (!isDestroyed()) refresh();
  }, 950);
}
