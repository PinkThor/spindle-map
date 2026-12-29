/**
 * Headless verification for the live-map UX (Play/Build, follow camera,
 * inspect card, floor stack, ghosts, quick jump, undo/redo, archive).
 *
 * Runs against the isolated frontend harness (tests/frontend-harness.ts) with
 * a scripted in-memory backend; never touches Sora Quarter or the live server.
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE ?? "playwright-core");

const bundle = fs.readFileSync(process.env.HARNESS_BUNDLE ?? "/tmp/spindle-map-harness.js");
const outDir = process.env.LIVE_UX_OUT_DIR ?? path.resolve("docs/live-map-ux");
fs.mkdirSync(outDir, { recursive: true });

const html = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>Spindle Map Live UX Harness</title>
<style>html,body{margin:0;padding:0;background:#0b0c0e;} #host{padding:0;box-sizing:border-box;} #extension-root{width:100%;height:100%;}</style>
</head>
<body><div id="host"></div><script type="module" src="/harness.js"></script></body>
</html>`;

const server = http.createServer((req, res) => {
  if (req.url === "/harness.js") {
    res.writeHead(200, { "content-type": "text/javascript; charset=utf-8" });
    res.end(bundle);
    return;
  }
  res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
  res.end(html);
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const port = server.address().port;

const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 820 }, deviceScaleFactor: 1 });
const consoleErrors = [];
const pageErrors = [];
page.on("console", (message) => {
  if (message.type() === "error") consoleErrors.push(message.text());
});
page.on("pageerror", (error) => pageErrors.push(String(error)));

const checks = [];
function check(name, condition, detail = "") {
  checks.push({ name, ok: Boolean(condition), detail });
  console.log(`${condition ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
}
const sleep = (ms) => page.waitForTimeout(ms);
const debug = (fn, arg) =>
  page.evaluate(
    ({ fn, arg }) => {
      const fnValue = window.__spindleMapDebug;
      if (!fnValue) return null;
      return fnValue[fn](arg);
    },
    { fn, arg },
  );
async function waitFor(fn, timeout = 5000) {
  await page.waitForFunction(fn, { timeout });
}
async function contrastFor(selectors) {
  return page.evaluate((pairs) => {
    const parse = (value) => {
      const match = String(value).match(/rgba?\(([^)]+)\)/);
      if (!match) return null;
      const parts = match[1].split(",").map((part) => Number(part.trim()));
      return { r: parts[0], g: parts[1], b: parts[2], a: parts[3] ?? 1 };
    };
    const lum = (c) => {
      const channel = (v) => {
        const value = v / 255;
        return value <= 0.03928 ? value / 12.92 : Math.pow((value + 0.055) / 1.055, 2.4);
      };
      return 0.2126 * channel(c.r) + 0.7152 * channel(c.g) + 0.0722 * channel(c.b);
    };
    const ratio = (a, b) => {
      const l1 = Math.max(lum(a), lum(b));
      const l2 = Math.min(lum(a), lum(b));
      return (l1 + 0.05) / (l2 + 0.05);
    };
    const blended = (fg, bg) => {
      const alpha = fg.a ?? 1;
      return {
        r: fg.r * alpha + bg.r * (1 - alpha),
        g: fg.g * alpha + bg.g * (1 - alpha),
        b: fg.b * alpha + bg.b * (1 - alpha),
        a: 1,
      };
    };
    const stage = document.querySelector(".sm-stage");
    const stageBg = parse(getComputedStyle(stage).backgroundColor) ?? { r: 17, g: 19, b: 22, a: 1 };
    const out = [];
    for (const [selector, label] of pairs) {
      const node = document.querySelector(selector);
      if (!node) continue;
      const style = getComputedStyle(node);
      const fg = blended(parse(style.color), stageBg);
      const bg = parse(style.backgroundColor);
      const effectiveBg = bg && (bg.a ?? 1) > 0 ? blended(bg, stageBg) : stageBg;
      out.push({ label, ratio: Number(ratio(fg, effectiveBg).toFixed(2)) });
    }
    return out;
  }, selectors);
}

/**
 * Capture every floor of a multi-floor interior and compose a side-by-side
 * strip so verification never shows only floor 0.
 */
async function captureMultifloorStrip(label) {
  const floorButtons = page.locator(".sm-floorbar .sm-pill[data-floor]");
  const count = await floorButtons.count();
  if (count === 0) return { count, floors: [] };
  let originalIndex = 0;
  for (let index = 0; index < count; index += 1) {
    if ((await floorButtons.nth(index).getAttribute("data-active")) === "true") originalIndex = index;
  }
  const shots = [];
  for (let index = 0; index < count; index += 1) {
    const button = floorButtons.nth(index);
    const floor = await button.getAttribute("data-floor");
    await button.click();
    await sleep(500);
    const png = await page.screenshot();
    fs.writeFileSync(`${outDir}/floor-${floor}-${label}.png`, png);
    shots.push({ floor, data: png.toString("base64") });
  }
  const width = 1280;
  const sheet = await browser.newPage({ viewport: { width: width * shots.length, height: 900 } });
  await sheet.setContent(
    `<html><head><style>body{margin:0;background:#0b0c0e;display:flex;color:#e5dccb;font-family:system-ui,sans-serif}figure{margin:0;padding:8px}figcaption{font-size:13px;padding:4px 0}img{display:block;width:${width - 16}px;height:auto;border:1px solid #3b332a}</style></head><body>${shots
      .map(
        (shot) =>
          `<figure><figcaption>Floor ${shot.floor}</figcaption><img src="data:image/png;base64,${shot.data}"></figure>`,
      )
      .join("")}</body></html>`,
  );
  await sheet.waitForTimeout(200);
  await sheet.screenshot({ path: `${outDir}/multifloor-${label}.png`, fullPage: true });
  await sheet.close();
  await floorButtons.nth(originalIndex).click();
  await sleep(350);
  return { count, floors: shots.map((shot) => shot.floor) };
}

await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: "load" });
await page.waitForSelector(".sm-root");
await waitFor(() => {
  const d = window.__spindleMapDebug;
  return Boolean(d && d.getDrawCounts().drawn > 0 && d.getDrawCounts().visible);
});
await sleep(300);

// ---------------------------------------------------------------------------
// Play is the default and shows no editing chrome.
// ---------------------------------------------------------------------------
const modeState = await page.evaluate(() => {
  const root = document.querySelector(".sm-root");
  const footer = document.querySelector(".sm-footer");
  const play = document.querySelector('.sm-mode-pill [data-mode="play"]');
  const build = document.querySelector('.sm-mode-pill [data-mode="build"]');
  return {
    dataMode: root?.getAttribute("data-mode"),
    footerDisplay: footer ? getComputedStyle(footer).display : null,
    playActive: play?.getAttribute("data-active"),
    buildActive: build?.getAttribute("data-active"),
  };
});
check("Play is the default mode", modeState.dataMode === "play" && modeState.playActive === "true");
check("Play hides the Build footer", modeState.footerDisplay === "none", String(modeState.footerDisplay));

await page.screenshot({ path: `${outDir}/play-macro-desktop.png` });

// ---------------------------------------------------------------------------
// Follow camera: a physical move pans the macro camera; a manual drag pauses
// follow and exposes the Follow <Name> re-lock pill; split-party quick flip.
// ---------------------------------------------------------------------------
const beforeCamera = await debug("getMacroCamera");
const locationHits = await debug("getHits");
const otherLocations = locationHits
  .filter((hit) => hit.kind === "location" && hit.id !== "maple_house" && (hit.radius ?? 0) > 0)
  .map((hit) => hit.id);
if (otherLocations.length < 2) throw new Error("Need at least two other locations for follow/split checks.");
await page.evaluate(
  (locationId) => window.__spindleMapHarness.moveEntity("character:eldrin", { locationId }),
  otherLocations[0],
);
await sleep(900);
const afterCamera = await debug("getMacroCamera");
check(
  "Featured NPC physical move pans the macro camera",
  afterCamera.zoom > beforeCamera.zoom + 0.05 ||
    Math.abs(afterCamera.x - beforeCamera.x) > 0.005 ||
    Math.abs(afterCamera.y - beforeCamera.y) > 0.005,
  JSON.stringify({ before: beforeCamera, after: afterCamera }),
);

await page.evaluate(
  (locationId) => window.__spindleMapHarness.moveEntity("persona:alex", { locationId }),
  otherLocations[1],
);
await sleep(700);
const splitState = await page.evaluate(() => {
  const pill = document.querySelector(".sm-split-pill");
  return {
    hidden: pill?.hasAttribute("hidden") ?? true,
    text: pill?.textContent ?? "",
  };
});
check("Split-party quick flip appears when POV and featured are apart", !splitState.hidden && /You:/.test(splitState.text), splitState.text);

const canvasBox = await page.locator(".sm-canvas").boundingBox();
if (!canvasBox) throw new Error("Canvas missing");
await page.mouse.move(canvasBox.x + canvasBox.width * 0.78, canvasBox.y + canvasBox.height * 0.72);
await page.mouse.down();
await page.mouse.move(canvasBox.x + canvasBox.width * 0.52, canvasBox.y + canvasBox.height * 0.6, { steps: 6 });
await page.mouse.up();
await sleep(300);
const pillText = await page.evaluate(() => {
  const pill = document.querySelector(".sm-follow-pill");
  return { hidden: pill?.hasAttribute("hidden") ?? true, text: pill?.textContent ?? "" };
});
check("Manual pan pauses follow and offers Follow <Name>", !pillText.hidden && /^Follow /.test(pillText.text), pillText.text);
await page.screenshot({ path: `${outDir}/follow-pill-desktop.png` });

await page.locator(".sm-follow-pill").click();
await sleep(650);
check(
  "Re-lock hides the Follow pill",
  await page.evaluate(() => document.querySelector(".sm-follow-pill")?.hasAttribute("hidden") ?? true),
);

// Restore both characters to Maple House for interior checks.
await page.evaluate(() => {
  window.__spindleMapHarness.moveEntity("character:eldrin", {
    locationId: "maple_house",
    roomId: "l_bedroom",
    parentId: "l_bed",
    relation: "on",
  });
  window.__spindleMapHarness.moveEntity("persona:alex", {
    locationId: "maple_house",
    roomId: "l_entry",
    parentId: undefined,
    relation: "in",
  });
});
await sleep(800);

await debug("openLocation", "maple_house");
await waitFor(() => window.__spindleMapDebug.getDrawCounts().view === "interior");
await sleep(600);
const floorState = await page.evaluate(() => {
  const stack = document.querySelector(".sm-floor-stack");
  return {
    hidden: stack?.hasAttribute("hidden") ?? true,
    rows: Array.from(stack?.querySelectorAll(".sm-floor-row") ?? []).map((row) => ({
      label: row.querySelector(".sm-floor-label")?.textContent ?? "",
      active: row.getAttribute("data-active"),
      dots: row.querySelectorAll(".sm-floor-dot").length,
    })),
    ghosts: Array.from(document.querySelectorAll(".sm-ghost-token")).map((token) => token.textContent ?? ""),
  };
});
check("Floor stack is visible in the interior", !floorState.hidden && floorState.rows.length >= 2, JSON.stringify(floorState.rows));
check("Floor stack dots mark the floor each character occupies", floorState.rows.some((row) => row.dots > 0));
check("Off-floor characters render as last-seen ghosts", floorState.ghosts.length >= 1, JSON.stringify(floorState.ghosts));

// Re-lock after the manual open so the Play screenshot shows the quiet state.
const relock = page.locator(".sm-follow-pill");
if (await relock.isVisible()) {
  await relock.click();
  await sleep(550);
}
await page.screenshot({ path: `${outDir}/play-interior-desktop.png` });

// Multi-floor verification: every floor (not just floor 0) appears in the
// side-by-side strip and the individual floor screenshots.
const multifloorDesktop = await captureMultifloorStrip("desktop");
check(
  "Multi-floor strip renders every floor",
  multifloorDesktop.count >= 2 && multifloorDesktop.floors.length === multifloorDesktop.count,
  JSON.stringify(multifloorDesktop.floors),
);

// ---------------------------------------------------------------------------
// Inspect Room card: click a room, verify exits/anchors, anchor prefill bridge.
// ---------------------------------------------------------------------------
const hits = await debug("getHits");
const bedroom = hits.find((hit) => hit.kind === "room" && hit.id === "l_bedroom");
if (!bedroom || bedroom.x === undefined || bedroom.y === undefined) throw new Error("Bedroom hit missing");
await page.mouse.click(canvasBox.x + bedroom.x, canvasBox.y + bedroom.y);
await page.waitForSelector(".sm-inspect-card:not([hidden])");
const inspect = await page.evaluate(() => {
  const card = document.querySelector(".sm-inspect-card");
  return {
    title: card?.querySelector(".sm-inspect-title")?.textContent ?? "",
    meta: card?.querySelector(".sm-inspect-meta")?.textContent ?? "",
    exits: Array.from(card?.querySelectorAll(".sm-exit-pill") ?? []).map((button) => button.textContent ?? ""),
    anchors: Array.from(card?.querySelectorAll(".sm-anchor-pill") ?? []).map((button) => button.textContent ?? ""),
  };
});
check("Inspect Room card opens in Play", inspect.title === "Bedroom" && inspect.exits.length > 0, JSON.stringify(inspect));
check("Inspect card lists anchors", inspect.anchors.includes("Bed"));
await page.screenshot({ path: `${outDir}/inspect-desktop.png` });

// Anchor click must only prefill the host composer, never send.
await page.evaluate(() => {
  window.__lastGoHere = null;
  const host = Array.from(document.querySelectorAll("*")).find((node) => node.__spindleMap);
  host?.__spindleMap?.onGoHere((request) => {
    window.__lastGoHere = request;
  });
});
await page.locator(".sm-anchor-pill").first().click();
await sleep(150);
const goHere = await page.evaluate(() => window.__lastGoHere);
check(
  "Anchor click prefills the composer through the typed bridge",
  goHere?.action === "interact" && typeof goHere?.line === "string" && goHere.line.length > 0,
  JSON.stringify(goHere),
);

// One-tap exit navigation.
const firstExit = await page.locator(".sm-exit-pill").first().textContent();
await page.locator(".sm-exit-pill").first().click();
await sleep(600);
const exitTitle = await page.locator(".sm-inspect-title").textContent();
check("Inspect exit pill navigates to another room", Boolean(firstExit) && exitTitle !== "Bedroom", `${firstExit} → ${exitTitle}`);
await page.locator(".sm-inspect-card .sm-inspect-close").click();
await sleep(200);
check("Inspect card closes", await page.evaluate(() => document.querySelector(".sm-inspect-card")?.hasAttribute("hidden") ?? true));

// ---------------------------------------------------------------------------
// Build mode: chrome, history, archive/restore.
// ---------------------------------------------------------------------------
await page.locator('.sm-mode-pill [data-mode="build"]').click();
await waitFor(() => document.querySelector(".sm-root")?.getAttribute("data-mode") === "build");
await page.waitForSelector(".sm-buildbar");
await sleep(1700); // archive capability probe
const buildChrome = await page.evaluate(() => {
  const footer = document.querySelector(".sm-footer");
  const bar = document.querySelector(".sm-buildbar");
  const archive = document.querySelector('.sm-buildbar [data-action="archive"]');
  const undo = document.querySelector('.sm-buildbar [data-action="undo"]');
  const redo = document.querySelector('.sm-buildbar [data-action="redo"]');
  return {
    footerDisplay: footer ? getComputedStyle(footer).display : null,
    barVisible: Boolean(bar && getComputedStyle(bar).display !== "none"),
    archiveVisible: Boolean(archive && !archive.hasAttribute("hidden")),
    undoDisabled: undo?.disabled ?? null,
    redoDisabled: redo?.disabled ?? null,
    legend: document.querySelector(".sm-pin-legend")?.textContent ?? "",
  };
});
check("Build reveals the edit footer", buildChrome.footerDisplay === "flex", String(buildChrome.footerDisplay));
check("Build shows undo/redo + pin legend", buildChrome.barVisible && buildChrome.legend.includes("Explored"));
check("Archive button appears once the backend supports list_archived_variants", buildChrome.archiveVisible);
check("Undo/redo start disabled", buildChrome.undoDisabled === true && buildChrome.redoDisabled === true);

// Toggle a room flag, then undo/redo with the keyboard.
await page.locator('.sm-flagbar [data-flag="dark"]').click();
await waitFor(() => {
  const chip = document.querySelector('.sm-flagbar [data-flag="dark"]');
  return chip?.getAttribute("data-active") === "true";
});
await sleep(350);
const undoLabel = await page.locator('.sm-buildbar [data-action="undo"]').textContent();
check("A Build edit enables Undo and names the action", /Undo: Toggle dark/.test(undoLabel ?? ""), undoLabel ?? "");
await page.keyboard.press("Control+z");
await waitFor(() => {
  const chip = document.querySelector('.sm-flagbar [data-flag="dark"]');
  return chip?.getAttribute("data-active") === "false";
});
const redoLabel = await page.locator('.sm-buildbar [data-action="redo"]').textContent();
check("Ctrl+Z reverts the edit and enables Redo", /Redo: Toggle dark/.test(redoLabel ?? ""), redoLabel ?? "");
await page.keyboard.press("Control+Shift+z");
await waitFor(() => {
  const chip = document.querySelector('.sm-flagbar [data-flag="dark"]');
  return chip?.getAttribute("data-active") === "true";
});
await sleep(300);

// Archive drawer + restore.
await page.locator('.sm-buildbar [data-action="archive"]').click();
await page.waitForSelector(".sm-archive-panel:not([hidden]) .sm-archive-item");
const archiveText = await page.locator(".sm-archive-panel").textContent();
check("Archive drawer lists archived layouts", /Old Loft \(archived\)/.test(archiveText ?? ""));
await page.locator(".sm-archive-panel [data-action='restore']").first().click();
await sleep(700);
const restoreRequest = await page.evaluate(() => window.__spindleMapHarness.getLastRestoreRequest());
check(
  "Restore sends restore_variant for the chosen layout",
  restoreRequest?.archiveFile === "variant_archived_old_loft.json" &&
    restoreRequest?.slotId &&
    typeof restoreRequest?.worldId === "string" &&
    restoreRequest?.worldId.length > 0,
  JSON.stringify(restoreRequest),
);
await page.locator(".sm-archive-panel .sm-inspect-close").click();
await sleep(300);
await page.screenshot({ path: `${outDir}/build-desktop.png` });

// ---------------------------------------------------------------------------
// Quick-jump palette (Ctrl+K), including a real jump.
// ---------------------------------------------------------------------------
await page.locator('.sm-mode-pill [data-mode="play"]').click();
await sleep(250);
await page.keyboard.press("Control+k");
await page.waitForSelector(".sm-palette-layer:not([hidden])");
await page.locator(".sm-palette-input").fill("bedroom");
await sleep(200);
const paletteRows = await page.locator(".sm-palette-row").allTextContents();
check("Ctrl+K opens the quick-jump palette and finds the room", paletteRows.some((row) => /Bedroom/.test(row)), JSON.stringify(paletteRows.slice(0, 4)));
await page.screenshot({ path: `${outDir}/palette-desktop.png` });
await page.locator(".sm-palette-input").press("Enter");
await sleep(700);
const jumpTitle = await page.locator(".sm-inspect-title").textContent();
check("Quick-jump Enter lands on the selected room", jumpTitle === "Bedroom", jumpTitle ?? "");
await page.locator(".sm-inspect-card .sm-inspect-close").click();
await sleep(200);

// ---------------------------------------------------------------------------
// Narrow 400px side-pane pass.
// ---------------------------------------------------------------------------
await page.evaluate(() => {
  const host = document.getElementById("host");
  host.style.width = "400px";
  host.style.height = "760px";
  window.dispatchEvent(new Event("resize"));
});
await sleep(500);
const canvasBoxNarrow = await page.locator(".sm-canvas").boundingBox();
if (!canvasBoxNarrow) throw new Error("Narrow canvas missing");
const stageWidth = await page.evaluate(() => Math.round(document.querySelector(".sm-stage")?.getBoundingClientRect().width ?? 0));
check("Narrow pane measures 400px", stageWidth <= 400 && stageWidth > 320, String(stageWidth));

// Quiet Play state after re-lock.
const narrowRelock = page.locator(".sm-follow-pill");
if (await narrowRelock.isVisible()) {
  await narrowRelock.click();
  await sleep(450);
}
await page.screenshot({ path: `${outDir}/play-interior-400.png` });
const multifloorNarrow = await captureMultifloorStrip("400");
check(
  "Multi-floor strip renders every floor at 400px",
  multifloorNarrow.count >= 2 && multifloorNarrow.floors.length === multifloorNarrow.count,
  JSON.stringify(multifloorNarrow.floors),
);

// Follow pill after a manual wheel/pinch-style gesture.
await page.mouse.move(canvasBoxNarrow.x + canvasBoxNarrow.width * 0.6, canvasBoxNarrow.y + canvasBoxNarrow.height * 0.72);
await page.mouse.wheel(0, 60);
await sleep(350);
const narrowPill = await page.evaluate(() => {
  const pill = document.querySelector(".sm-follow-pill");
  return { hidden: pill?.hasAttribute("hidden") ?? true, text: pill?.textContent ?? "" };
});
check("Follow pill fits the narrow pane", !narrowPill.hidden && /^Follow /.test(narrowPill.text), narrowPill.text);
await page.screenshot({ path: `${outDir}/follow-pill-400.png` });
if (await page.locator(".sm-follow-pill").isVisible()) {
  await page.locator(".sm-follow-pill").click();
  await sleep(400);
}

// Inspect card at 400px.
const narrowHits = await debug("getHits");
const narrowRoom = narrowHits.find((hit) => hit.kind === "room" && hit.id === "l_bedroom");
if (!narrowRoom || narrowRoom.x === undefined || narrowRoom.y === undefined) throw new Error("Narrow bedroom hit missing");
await page.mouse.move(canvasBoxNarrow.x + narrowRoom.x, canvasBoxNarrow.y + narrowRoom.y);
await sleep(200);
const tooltipContrast = await contrastFor([
  [".sm-map-tip-title", "tooltip title"],
  [".sm-map-tip-lines > div", "tooltip lines"],
]);
check(
  "Hover tooltip text clears 4.5:1",
  tooltipContrast.length > 0 && Math.min(...tooltipContrast.map((item) => item.ratio)) >= 4.5,
  JSON.stringify(tooltipContrast),
);
await page.mouse.click(canvasBoxNarrow.x + narrowRoom.x, canvasBoxNarrow.y + narrowRoom.y);
await page.waitForSelector(".sm-inspect-card:not([hidden])");
await sleep(200);
const inspectContrast = await contrastFor([
  [".sm-inspect-title", "inspect title"],
  [".sm-inspect-meta", "inspect meta"],
  [".sm-exit-pill", "exit pill"],
  [".sm-anchor-pill", "anchor pill"],
  [".sm-inspect-why", "why line"],
]);
check(
  "Inspect card text clears 4.5:1",
  inspectContrast.length > 0 && Math.min(...inspectContrast.map((item) => item.ratio)) >= 4.5,
  JSON.stringify(inspectContrast),
);
const overlap = await page.evaluate(() => {
  const rects = [".sm-inspect-card", ".sm-follow-bar", ".sm-floor-stack", ".sm-ghost-rail", ".sm-mode-pill"]
    .map((selector) => ({ selector, rect: document.querySelector(selector)?.getBoundingClientRect() }))
    .filter((item) => item.rect && item.rect.width > 0 && item.rect.height > 0);
  const collisions = [];
  for (let i = 0; i < rects.length; i += 1) {
    for (let j = i + 1; j < rects.length; j += 1) {
      const a = rects[i].rect;
      const b = rects[j].rect;
      const overlaps = a.left < b.right - 2 && b.left < a.right - 2 && a.top < b.bottom - 2 && b.top < a.bottom - 2;
      if (overlaps) collisions.push(`${rects[i].selector} × ${rects[j].selector}`);
    }
  }
  return collisions;
});
check("Narrow overlays do not overlap", overlap.length === 0, JSON.stringify(overlap));
await page.screenshot({ path: `${outDir}/inspect-400.png` });
await page.locator(".sm-inspect-card .sm-inspect-close").click();
await sleep(200);

// Build at 400px.
await page.locator('.sm-mode-pill [data-mode="build"]').click();
await sleep(400);
const narrowBuild = await page.evaluate(() => {
  const bar = document.querySelector(".sm-buildbar");
  const footer = document.querySelector(".sm-footer");
  const undo = bar?.querySelector('[data-action="undo"]');
  return {
    barVisible: Boolean(bar && getComputedStyle(bar).display !== "none"),
    footerVisible: Boolean(footer && getComputedStyle(footer).display !== "none"),
    undoVisible: Boolean(undo && undo.getBoundingClientRect().width > 0),
    scrollWidth: document.querySelector(".sm-footer")?.scrollWidth ?? 0,
    clientWidth: document.querySelector(".sm-footer")?.clientWidth ?? 0,
  };
});
check("Build toolbar fits the 400px pane", narrowBuild.barVisible && narrowBuild.footerVisible && narrowBuild.undoVisible && narrowBuild.scrollWidth <= narrowBuild.clientWidth + 2, JSON.stringify(narrowBuild));
await page.screenshot({ path: `${outDir}/build-400.png` });

// Palette at 400px.
await page.locator('.sm-mode-pill [data-mode="play"]').click();
await sleep(250);
await page.keyboard.press("Control+k");
await page.waitForSelector(".sm-palette-layer:not([hidden])");
await page.locator(".sm-palette-input").fill("eldrin");
await sleep(200);
const narrowPalette = await page.evaluate(() => {
  const palette = document.querySelector(".sm-palette");
  const rect = palette?.getBoundingClientRect();
  return {
    width: rect?.width ?? 0,
    viewport: window.innerWidth,
    rows: document.querySelectorAll(".sm-palette-row").length,
    inputFocused: document.activeElement === document.querySelector(".sm-palette-input"),
  };
});
check("Quick-jump palette fits and focuses at 400px", narrowPalette.width <= 400 && narrowPalette.rows > 0 && narrowPalette.inputFocused, JSON.stringify(narrowPalette));
const paletteContrast = await contrastFor([
  [".sm-palette-input", "palette input"],
  [".sm-palette-label", "palette label"],
  [".sm-palette-detail", "palette detail"],
  [".sm-palette-footer", "palette footer"],
]);
check(
  "Quick-jump palette text clears 4.5:1",
  paletteContrast.length > 0 && Math.min(...paletteContrast.map((item) => item.ratio)) >= 4.5,
  JSON.stringify(paletteContrast),
);
await page.screenshot({ path: `${outDir}/palette-400.png` });
await page.keyboard.press("Escape");
await sleep(200);

// Dark-theme contrast: sample the computed colours of the new chrome.
const contrast = await contrastFor([
  [".sm-mode-pill .sm-live-btn[data-active='true']", "mode pill"],
  [".sm-follow-row .sm-live-btn[data-active='true']", "follow mode"],
  [".sm-floor-row[data-active='true'] .sm-floor-label", "floor stack"],
  [".sm-ghost-name", "ghost name"],
  [".sm-ghost-age", "ghost age"],
  [".sm-follow-pill", "follow pill"],
]);
const minContrast = Math.min(...contrast.map((item) => item.ratio));
check("New chrome clears 4.5:1 on the dark stage", minContrast >= 4.5, JSON.stringify(contrast));

check("Zero console errors", consoleErrors.length === 0, JSON.stringify(consoleErrors));
check("Zero page errors", pageErrors.length === 0, JSON.stringify(pageErrors));

await browser.close();
server.close();

const failed = checks.filter((entry) => !entry.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} live-map UX checks passed. Screenshots in ${outDir}`);
if (failed.length > 0) {
  console.error("Failed checks:\n" + failed.map((entry) => `- ${entry.name}${entry.detail ? `: ${entry.detail}` : ""}`).join("\n"));
  process.exit(1);
}
