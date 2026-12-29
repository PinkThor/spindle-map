# Live map UX screenshots

Captured by `tests/run-live-map-ux.mjs` against the isolated frontend harness
(`tests/frontend-harness.ts`) with a scripted in-memory backend. Nothing here
reads or writes Sora Quarter data or the live extension dist.

- `multifloor-desktop.png` / `multifloor-400.png` + `floor-0-*` / `floor-1-*` — every floor of the multi-floor house rendered side-by-side, not just floor 0.
- `play-macro-desktop.png` / `play-interior-desktop.png` / `play-interior-400.png` — Play mode, follow bar, floor stack and last-seen ghosts.
- `follow-pill-desktop.png` / `follow-pill-400.png` — manual pan/zoom pauses follow and shows the `Follow <Name>` re-lock pill.
- `inspect-desktop.png` / `inspect-400.png` — Inspect Room card with one-tap exits and anchor actions.
- `build-desktop.png` / `build-400.png` — Build mode with undo/redo, pin legend, grid-snap chip and archive button.
- `palette-desktop.png` / `palette-400.png` — `Ctrl/Cmd+K` quick-jump palette.

The 400px set is the narrow side-pane width. The runner asserts 37 checks,
including zero console/page errors and 4.5:1 contrast for the new chrome.

```bash
bun build tests/frontend-harness.ts --outfile /tmp/spindle-map-harness.js \
  --target browser --format esm --loader .css=text
PLAYWRIGHT_CORE=/path/to/playwright-core \
CHROMIUM_PATH=/path/to/chrome \
HARNESS_BUNDLE=/tmp/spindle-map-harness.js \
LIVE_UX_OUT_DIR=docs/live-map-ux \
node tests/run-live-map-ux.mjs
```
