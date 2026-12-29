/**
 * Landscape-tablet touch harness: one-finger pan, pinch zoom, tap-to-enter and
 * finger-sized hit targets, against the same mock-host bundle as the main
 * harness. Fails (exit 1) when any touch gesture regresses.
 *
 * PLAYWRIGHT_CORE=/path/to/playwright-core  * CHROMIUM_PATH=/path/to/chrome  * HARNESS_BUNDLE=/tmp/spindle-map-harness.js  * HARNESS_OUT_DIR=/tmp  * node tests/run-tablet-harness.mjs
 */
import http from "node:http";
import fs from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE ?? "playwright-core");

const bundle = fs.readFileSync(process.env.HARNESS_BUNDLE ?? "/tmp/spindle-map-harness.js");
const html = `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0;background:#0b0c0e;} #host{padding:16px;box-sizing:border-box;}</style></head><body><div id="host"></div><script type="module" src="/harness.js"></script></body></html>`;
const server = http.createServer((req, res) => {
  if (req.url === "/harness.js") {
    res.writeHead(200, { "content-type": "text/javascript" });
    res.end(bundle);
    return;
  }
  res.writeHead(200, { "content-type": "text/html" });
  res.end(html);
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const port = server.address().port;

const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
const context = await browser.newContext({
  viewport: { width: 1180, height: 820 },
  deviceScaleFactor: 1,
  hasTouch: true,
  isMobile: false,
});
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => {
  if (m.type() === "error" && !/404/.test(m.text())) errors.push(m.text().slice(0, 200));
});
await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: "load" });
await page.waitForSelector(".sm-root");
await page.waitForFunction(() => {
  const d = window.__spindleMapDebug;
  return d && d.getDrawCounts().drawn > 0;
}, { timeout: 10000 });
await page.waitForTimeout(500);

const canvas = await page.locator(".sm-canvas").boundingBox();
const fire = async (type, id, x, y) =>
  page.evaluate(
    ({ type, id, x, y }) => {
      const el = document.querySelector(".sm-canvas");
      const rect = el.getBoundingClientRect();
      el.dispatchEvent(
        new PointerEvent(type, {
          pointerId: id,
          pointerType: "touch",
          isPrimary: id === 1,
          clientX: rect.left + x,
          clientY: rect.top + y,
          bubbles: true,
          cancelable: true,
          button: type === "pointerup" ? 0 : 0,
          buttons: type === "pointerup" ? 0 : 1,
        }),
      );
    },
    { type, id, x, y },
  );

// Zoom in first: at zoom 1 the whole map fits, so the clamp pins the camera.
await page.evaluate(() => window.__spindleMapDebug.setMacroCamera({ x: 0.5, y: 0.5, zoom: 2.4 }));
await page.waitForTimeout(200);
// 1. One-finger pan moves the camera and does not enter a location.
const beforePan = await page.evaluate(() => window.__spindleMapDebug.getMacroCamera());
await fire("pointerdown", 1, 400, 400);
for (let step = 1; step <= 6; step += 1) await fire("pointermove", 1, 400 + step * 18, 400 + step * 6);
await fire("pointerup", 1, 508, 436);
await page.waitForTimeout(120);
const afterPan = await page.evaluate(() => window.__spindleMapDebug.getMacroCamera());
const viewAfterPan = await page.evaluate(() => window.__spindleMapDebug.getDrawCounts().view);

// 2. Two-finger pinch zooms.
await page.evaluate(() => window.__spindleMapDebug.setMacroCamera({ x: 0.5, y: 0.5, zoom: 1 }));
await page.waitForTimeout(150);
const beforePinch = await page.evaluate(() => window.__spindleMapDebug.getMacroCamera());
await fire("pointerdown", 2, 420, 400);
await fire("pointerdown", 3, 520, 400);
for (let step = 1; step <= 6; step += 1) {
  await fire("pointermove", 2, 420 - step * 10, 400);
  await fire("pointermove", 3, 520 + step * 10, 400);
}
await fire("pointerup", 2, 360, 400);
await fire("pointerup", 3, 580, 400);
await page.waitForTimeout(120);
const afterPinch = await page.evaluate(() => window.__spindleMapDebug.getMacroCamera());

// 3. A tap enters a location, and a tap 11px off its marker still counts.
await page.evaluate(() => window.__spindleMapDebug.setMacroCamera({ x: 0.5, y: 0.5, zoom: 1 }));
await page.waitForTimeout(250);
const hits = await page.evaluate(() => window.__spindleMapDebug.getHits());
const target = hits.find((hit) => hit.kind === "location" && hit.radius > 0);
let tapEntered = false;
let offTargetEntered = false;
if (target) {
  await page.touchscreen.tap(canvas.x + target.x, canvas.y + target.y);
  await page.waitForTimeout(350);
  tapEntered = (await page.evaluate(() => window.__spindleMapDebug.getDrawCounts().view)) === "interior";
  if (tapEntered) {
    await page.evaluate(() => window.__spindleMapDebug.showMacro());
    await page.waitForTimeout(250);
  }
}
const freshHits = await page.evaluate(() => window.__spindleMapDebug.getHits());
const fresh = freshHits.find((hit) => hit.kind === "location" && hit.radius > 0);
if (fresh) {
  await page.touchscreen.tap(canvas.x + fresh.x + 11, canvas.y + fresh.y);
  await page.waitForTimeout(350);
  offTargetEntered = (await page.evaluate(() => window.__spindleMapDebug.getDrawCounts().view)) === "interior";
}

// 4. Interior touch: a room tap opens the room peek, empty space clears it.
let roomPeekOpened = false;
let emptyTapClosed = false;
await page.evaluate(() => window.__spindleMapDebug.openLocation("maple_house"));
await page.waitForFunction(() => window.__spindleMapDebug.getDrawCounts().view === "interior", { timeout: 8000 });
await page.waitForTimeout(500);
const isoHits = await page.evaluate(() => window.__spindleMapDebug.getHits());
const room = isoHits.find((hit) => hit.kind === "room" && typeof hit.x === "number");
if (room) {
  // Room hits report their polygon centroid as x/y.
  await page.touchscreen.tap(canvas.x + room.x, canvas.y + room.y);
  await page.waitForTimeout(400);
  roomPeekOpened = (await page.locator(".sm-popover").count()) > 0;
  await page.touchscreen.tap(canvas.x + 8, canvas.y + 8);
  await page.waitForTimeout(350);
  emptyTapClosed = (await page.locator(".sm-popover").count()) === 0;
}
// 5. Interior pinch zooms the cutaway too.
const interiorZoomBefore = await page.evaluate(() => window.__spindleMapDebug.getInteriorCamera().zoom);
await fire("pointerdown", 20, 260, 320);
await fire("pointerdown", 21, 360, 320);
for (let step = 1; step <= 6; step += 1) {
  await fire("pointermove", 20, 260 - step * 9, 320);
  await fire("pointermove", 21, 360 + step * 9, 320);
}
await fire("pointerup", 20, 206, 320);
await fire("pointerup", 21, 414, 320);
await page.waitForTimeout(250);
const interiorZoomAfter = await page.evaluate(() => window.__spindleMapDebug.getInteriorCamera().zoom);
const interiorPinchZoomed = interiorZoomAfter > interiorZoomBefore + 0.05;
await page.evaluate(() => window.__spindleMapDebug.showMacro());
await page.waitForTimeout(250);

const outDir = process.env.HARNESS_OUT_DIR || "/tmp";
await page.screenshot({ path: `${outDir}/tablet-touch.png` });
const checks = {
  panMoved: Math.abs(afterPan.x - beforePan.x) > 0.001 || Math.abs(afterPan.y - beforePan.y) > 0.001,
  panDidNotEnter: viewAfterPan === "macro",
  pinchZoomed: afterPinch.zoom > beforePinch.zoom + 0.05,
  tapEntered,
  offTargetEntered,
  roomPeekOpened,
  emptyTapClosed,
  interiorPinchZoomed,
  noErrors: errors.length === 0,
};
console.log(JSON.stringify({ checks, zoom: { before: beforePinch.zoom, after: afterPinch.zoom }, errors }, null, 2));
const failures = Object.entries(checks).filter(([, ok]) => !ok).map(([name]) => name);
if (failures.length > 0) {
  console.error("Tablet touch checks failed: " + failures.join(", "));
  process.exitCode = 1;
}
await browser.close();
server.close();
