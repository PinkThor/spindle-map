import http from "node:http";
import fs from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE ?? "playwright-core");

const bundle = fs.readFileSync(process.env.HARNESS_BUNDLE ?? "/tmp/spindle-map-harness.js");
const outDir = process.env.HARNESS_OUT_DIR ?? "/tmp";
const html = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>Spindle Map Harness</title>
<style>html,body{margin:0;padding:0;background:#0b0c0e;} #host{padding:24px;box-sizing:border-box;}</style>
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

await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: "load" });
await page.waitForSelector(".sm-root");
await page.waitForFunction(() => {
  const debug = window.__spindleMapDebug;
  return Boolean(debug && debug.getDrawCounts().drawn > 0 && debug.getDrawCounts().visible);
}, { timeout: 8000 });

const first = await page.evaluate(() => window.__spindleMapDebug.getDrawCounts());
await page.waitForTimeout(300);
const second = await page.evaluate(() => window.__spindleMapDebug.getDrawCounts());
await page.waitForTimeout(500);
const third = await page.evaluate(() => window.__spindleMapDebug.getDrawCounts());
await page.screenshot({ path: `${outDir}/spindle-map-macro.png` });

const canvas = page.locator(".sm-canvas");
let box = await canvas.boundingBox();
if (!box) throw new Error("Canvas not found");
const starterDeleteDisabled = await page
  .locator('button[data-action="deleteWorld"]')
  .isDisabled();

// Legacy Harbor Row must upgrade in place with its authored labels inside the
// fitted canvas. Auto-Fit measures label extents, including the right edge.
const macroHarborLabels = await page.evaluate(() => window.__spindleMapDebug.getMacroLabels());
const macroHarborChecks = {
  riversideStation: macroHarborLabels.some((label) => label.text === "Riverside Station"),
  labelsInside: macroHarborLabels.every(
    (label) => label.left >= 0 && label.top >= 0 && label.right <= box.width && label.bottom <= box.height,
  ),
  rightEdgeClear:
    (macroHarborLabels.find((label) => label.text === "Riverside Station")?.right ?? box.width) <=
    box.width - 6,
};
await page.screenshot({ path: `${outDir}/macro-harbor-row.png` });

// The map now opens in Play mode with no editing chrome. The legacy harness
// below exercises Build tools, so switch the floating pill to Build once.
const buildModeButton = page.locator('.sm-mode-pill [data-mode="build"]');
if ((await buildModeButton.count()) > 0) {
  await buildModeButton.click();
  await page.waitForFunction(() => {
    const button = document.querySelector('.sm-mode-pill [data-mode="build"]');
    return button?.getAttribute("data-active") === "true";
  });
}

const macroHits = await page.evaluate(() => window.__spindleMapDebug.getHits());
const mapleHit = macroHits.find(
  (hit) => hit.kind === "location" && hit.id === "maple_house" && (hit.radius ?? 0) > 0,
);
if (!mapleHit || mapleHit.x === undefined || mapleHit.y === undefined) {
  throw new Error("Missing macro marker for Maple House.");
}
await page.mouse.click(box.x + mapleHit.x, box.y + mapleHit.y);
await page.waitForFunction(() => window.__spindleMapDebug.getDrawCounts().view === "interior", { timeout: 5000 });
await page.waitForTimeout(300);
const interior = await page.evaluate(() => window.__spindleMapDebug.getDrawCounts());
await page.screenshot({ path: `${outDir}/spindle-map-interior.png` });

const variantSelect = page.locator('select[aria-label="Active variant"]');
await variantSelect.selectOption("studio");
await page.waitForFunction(() => {
  const select = document.querySelector('select[aria-label="Active variant"]');
  return select && select.value === "studio";
}, { timeout: 5000 });
await page.waitForTimeout(300);
const studio = await page.evaluate(() => window.__spindleMapDebug.getDrawCounts());
await page.screenshot({ path: `${outDir}/spindle-map-studio.png` });

await variantSelect.selectOption("loft");
await page.waitForFunction(() => {
  const select = document.querySelector('select[aria-label="Active variant"]');
  return select && select.value === "loft";
}, { timeout: 5000 });
await page.waitForTimeout(350);
box = await canvas.boundingBox();

// Depth-4 stack chip opens a DOM popover listing every nested entry.
const beforeStackHits = await page.evaluate(() => window.__spindleMapDebug.getHits());
const stackChip = beforeStackHits.find((hit) => hit.kind === "stackChip");
if (!stackChip || stackChip.x === undefined || stackChip.y === undefined) {
  throw new Error("Expected a stack chip in the seeded depth-4 demo.");
}
await page.mouse.click(box.x + stackChip.x, box.y + stackChip.y);
await page.waitForSelector(".sm-popover");
const stackNames = await page.locator(".sm-popover-name").allTextContents();
await page.screenshot({ path: `${outDir}/spindle-map-stack-popover.png` });
await page.keyboard.press("Escape");
await page.waitForSelector(".sm-popover", { state: "detached" });

// Select Lyra, enter move mode, drag her onto an anchor in another room, and
// choose a relation from the anchored picker.
const hits = await page.evaluate(() => window.__spindleMapDebug.getHits());
const lyra = hits.find((hit) => hit.kind === "entity" && hit.id === "character:lyra");
const sink = hits.find((hit) => hit.kind === "anchor" && hit.id === "l_loft_sink");
if (!lyra || !sink || lyra.x === undefined || lyra.y === undefined || sink.x === undefined || sink.y === undefined) {
  throw new Error(`Missing drag endpoints: ${JSON.stringify({ lyra, sink })}`);
}
await page.mouse.click(box.x + lyra.x, box.y + lyra.y);
await page.waitForFunction(() => document.querySelector(".sm-footer")?.textContent?.includes("Lyra"));
await page.locator('button[data-action="move"]').click();
await page.mouse.move(box.x + lyra.x, box.y + lyra.y);
await page.mouse.down();
await page.mouse.move(box.x + sink.x, box.y + sink.y, { steps: 8 });
await page.mouse.up();
await page.waitForSelector(".sm-popover");
const relationTitle = await page.locator(".sm-popover-title").textContent();
await page.locator(".sm-popover-actionbar button", { hasText: "beside" }).click();
await page.waitForFunction(() => {
  return window.__spindleMapHarness?.getEntity("character:lyra")?.parentId === "l_loft_sink";
}, { timeout: 5000 });
const movedEntity = await page.evaluate(() => window.__spindleMapHarness.getEntity("character:lyra"));
await page.waitForTimeout(300);
await page.screenshot({ path: `${outDir}/spindle-map-moved.png` });

// The manual builder sheet opens and closes cleanly.
await page.locator('button[data-action="addRoom"]').click();
await page.waitForSelector(".sm-sheet");
const sheetTitle = await page.locator(".sm-sheet-title").textContent();
await page.locator(".sm-sheet button", { hasText: "Close" }).first().click();
await page.waitForSelector(".sm-sheet", { state: "detached" });

// Phase 2: pending unmapped chip and the clickable Sync status popover.
await page.evaluate(() => {
  window.__spindleMapHarness.pushOverlay({
    unmapped: [
      {
        id: "unmapped_night_market_location",
        kind: "location",
        mention: "night market",
        mentionHash: "1a2b3c4d",
        createdAt: Date.now(),
        messageId: "demo-message",
        swipeId: 0,
      },
    ],
    lastSync: {
      at: Date.now(),
      messageId: "demo-message",
      swipeId: 0,
      contentHash: "1a2b3c4d",
      model: "pplx-decider-test",
      usage: { input_tokens: 120, output_tokens: 8, cost: 0.0002 },
      latencyMs: 812,
      batchCount: 2,
      outcome: "applied",
      applied: 1,
      skipped: 2,
      skippedManual: 1,
      unmapped: 1,
    },
  });
});
await page.waitForSelector(".sm-unmapped-chip");
const unmappedChip = await page.locator(".sm-unmapped-chip").textContent();
await page.locator(".sm-status").click();
await page.waitForSelector(".sm-popover");
const syncPopoverTitle = await page.locator(".sm-popover-title").textContent();
const syncPopoverText = await page.locator(".sm-popover").textContent();
await page.screenshot({ path: `${outDir}/spindle-map-sync.png` });
await page.keyboard.press("Escape");
await page.waitForSelector(".sm-popover", { state: "detached" });

// Phase 2: Settings with host mountSelect pickers, then the native fallback.
await page.locator('button[data-action="settings"]').click();
await page.waitForSelector(".sm-settings-panel:not([hidden])");
await page.waitForSelector(".sm-setting-select-host select");
const hostSelects = await page.locator(".sm-setting-select-host select").count();
const connectionListCalls = await page.evaluate(() =>
  window.__spindleMapHarness.getConnectionListCalls(),
);
const connectionKinds = [...new Set(connectionListCalls.map((call) => call.kind))];
const decisionHint = await page
  .locator(".sm-hint", { hasText: "perplexity-ai/pplx-decider-v1.3" })
  .count();
await page.screenshot({ path: `${outDir}/spindle-map-settings.png` });
await page.locator('button[data-action="settings"]').click();
await page.waitForSelector(".sm-settings-panel", { state: "hidden" });
await page.evaluate(() => window.__spindleMapHarness.setHostSelects(false));
await page.locator('button[data-action="settings"]').click();
await page.waitForSelector(".sm-settings-panel:not([hidden])");
await page.waitForSelector('select.sm-setting-select[data-setting="generationConnectionId"]');
const nativeSelects = await page.locator("select.sm-setting-select").count();
const nativeConnectionSelects = await page
  .locator(
    'select.sm-setting-select[data-setting="generationConnectionId"], ' +
      'select.sm-setting-select[data-setting="decisionConnectionId"], ' +
      'select.sm-setting-select[data-setting="embeddingConnectionId"]',
  )
  .count();
await page.locator('button[data-action="settings"]').click();
await page.waitForSelector(".sm-settings-panel", { state: "hidden" });

// Phase 2: unbound real chat shows the attach bar instead of silently binding.
await page.evaluate(() => window.__spindleMapHarness.pushUnbound());
await page.waitForSelector(".sm-attach-bar:not([hidden])");
const attachTitle = await page.locator(".sm-attach-title").textContent();
const attachActions = await page.locator(".sm-attach-actions button").allTextContents();
await page.screenshot({ path: `${outDir}/spindle-map-unbound.png` });
await page.evaluate(() => window.__spindleMapHarness.pushDemo());
await page.waitForFunction(
  () => document.querySelector(".sm-attach-bar")?.hasAttribute("hidden") === true,
  { timeout: 5000 },
);
// Let the demo snapshot's own render settle before measuring idle draws.
await page.waitForTimeout(400);

await page.evaluate(() => window.__spindleMapDebug.resetDrawCounts());
await page.waitForTimeout(500);
const idle = await page.evaluate(() => window.__spindleMapDebug.getDrawCounts());

await page.evaluate(() => window.__spindleMapHarness.setDrawerOpen(false));
await page.waitForTimeout(200);
await page.evaluate(() => window.__spindleMapDebug.resetDrawCounts());
await page.waitForTimeout(500);
const hidden = await page.evaluate(() => window.__spindleMapDebug.getDrawCounts());

await page.keyboard.press("Alt+KeyM");
await page.waitForFunction(() => window.__spindleMapDebug.getDrawCounts().visible, { timeout: 5000 });
await page.waitForTimeout(300);
const reopened = await page.evaluate(() => window.__spindleMapDebug.getDrawCounts());
await page.screenshot({ path: `${outDir}/spindle-map-reopened.png` });

// -------------------------------------------------------------------------
// Phase 3: float widget, single active surface, library tools, builder and
// diagnostics.
// -------------------------------------------------------------------------
box = await page.locator(".sm-canvas").boundingBox();
if (!box) throw new Error("Canvas not found for Phase 3");
const phase3MacroHits = await page.evaluate(() => window.__spindleMapDebug.getHits());
const phase3Maple = phase3MacroHits.find(
  (hit) => hit.kind === "location" && hit.id === "maple_house" && (hit.radius ?? 0) > 0,
);
if (!phase3Maple || phase3Maple.x === undefined || phase3Maple.y === undefined) {
  throw new Error("Missing macro marker for Maple House in Phase 3.");
}
await page.mouse.click(box.x + phase3Maple.x, box.y + phase3Maple.y);
await page.waitForFunction(() => window.__spindleMapDebug.getDrawCounts().view === "interior", {
  timeout: 5000,
});
await page.waitForTimeout(300);

await page.locator('button[data-action="display"]').click();
await page.waitForFunction(
  () => {
    const debug = window.__spindleMapDebug.getDrawCounts();
    return debug.surface === "float" && debug.visible;
  },
  { timeout: 5000 },
);
await page.waitForTimeout(700);
const floatInitial = await page.evaluate(() => window.__spindleMapDebug.getDrawCounts());
await page.screenshot({ path: `${outDir}/spindle-map-float.png` });
const singleCanvas = await page.evaluate(() => ({
  smRoots: document.querySelectorAll(".sm-root").length,
  drawerChildren: document.getElementById("extension-root")?.childElementCount ?? -1,
  parent: document.querySelector(".sm-root")?.parentElement?.id ?? "",
  drawerOpen: window.__spindleMapHarness.isDrawerOpen(),
}));
// Let the surface-move resize settle, then measure a clean idle window.
await page.waitForTimeout(400);
await page.evaluate(() => window.__spindleMapDebug.resetDrawCounts());
await page.waitForTimeout(600);
const floatIdle = await page.evaluate(() => window.__spindleMapDebug.getDrawCounts());

// Close the drawer (it is already empty) and hide the preferred float with
// Alt+M. Hidden float must draw zero frames; Alt+M restores the same interior.
await page.evaluate(() => window.__spindleMapHarness.setDrawerOpen(false));
await page.waitForTimeout(150);
await page.keyboard.press("Alt+KeyM");
await page.waitForFunction(() => !window.__spindleMapDebug.getDrawCounts().visible, {
  timeout: 5000,
});
await page.evaluate(() => window.__spindleMapDebug.resetDrawCounts());
await page.waitForTimeout(500);
const floatHidden = await page.evaluate(() => window.__spindleMapDebug.getDrawCounts());
await page.keyboard.press("Alt+KeyM");
await page.waitForFunction(() => window.__spindleMapDebug.getDrawCounts().visible, {
  timeout: 5000,
});
await page.waitForTimeout(300);
const floatRestored = await page.evaluate(() => window.__spindleMapDebug.getDrawCounts());

await page.locator('button[data-action="display"]').click();
await page.waitForFunction(
  () => {
    const debug = window.__spindleMapDebug.getDrawCounts();
    return debug.surface === "drawer" && debug.visible;
  },
  { timeout: 5000 },
);
await page.waitForTimeout(400);
const docked = await page.evaluate(() => window.__spindleMapDebug.getDrawCounts());
await page.evaluate(() => window.__spindleMapDebug.resetDrawCounts());
await page.waitForTimeout(500);
const drawerIdle = await page.evaluate(() => window.__spindleMapDebug.getDrawCounts());

const activeBeforeDuplicate = await page.evaluate(() =>
  window.__spindleMapHarness.getState(),
);
await page.locator('button[data-action="duplicateVariant"]').click();
await page.waitForSelector(".sm-sheet");
const duplicateSheetTitle = await page.locator(".sm-sheet-title").textContent();
await page.locator(".sm-sheet input.sm-input").fill("Harness Copy");
await page.locator('.sm-sheet input[data-setting="switchToCopy"]').check();
await page.locator(".sm-sheet button", { hasText: "Duplicate variant" }).click();
await page.waitForSelector(".sm-sheet", { state: "detached" });
await page.waitForFunction(
  () => window.__spindleMapHarness.getState().activeVariantId === "variant_harness_copy",
  { timeout: 5000 },
);
const duplicateVariant = await page.evaluate(() =>
  window.__spindleMapHarness.getVariant("variant_harness_copy"),
);

await page.locator('button[data-action="copyVariant"]').click();
await page.waitForSelector(".sm-sheet");
const copySheetTitle = await page.locator(".sm-sheet-title").textContent();
const copySelects = page.locator(".sm-sheet select");
await copySelects.nth(0).selectOption("copy_target");
await copySelects.nth(1).selectOption("copy_slot");
await page.locator(".sm-sheet button", { hasText: "Copy variant" }).click();
await page.waitForSelector(".sm-sheet", { state: "detached" });
await page.waitForFunction(() => window.__spindleMapHarness.getLastCopy() !== null, {
  timeout: 5000,
});
const copyRequest = await page.evaluate(() => window.__spindleMapHarness.getLastCopy());

const beforeDoor = await page.evaluate(() => {
  const id = window.__spindleMapHarness.getState().activeVariantId;
  const variant = window.__spindleMapHarness.getVariant(id);
  return { id, doors: variant.doors.length };
});
await page.waitForTimeout(200);
const phase3Hits = await page.evaluate(() => window.__spindleMapDebug.getHits());
const doorHit = phase3Hits.find((hit) => hit.kind === "door");
if (!doorHit || doorHit.x === undefined || doorHit.y === undefined) {
  throw new Error("Expected a clickable door hit in the active loft.");
}
box = await page.locator(".sm-canvas").boundingBox();
await page.mouse.click(box.x + doorHit.x, box.y + doorHit.y);
await page.waitForSelector(".sm-popover");
const doorPopoverTitle = await page.locator(".sm-popover-title").textContent();
await page.locator(".sm-popover-actionbar button", { hasText: "Remove link" }).click();
await page.waitForFunction(
  (expected) => {
    const id = window.__spindleMapHarness.getState().activeVariantId;
    return window.__spindleMapHarness.getVariant(id).doors.length === expected;
  },
  beforeDoor.doors - 1,
  { timeout: 5000 },
);

await page.locator('button[data-action="layout"]').click();
await page.waitForFunction(
  () => document.querySelector('button[data-action="layout"]')?.dataset.active === "true",
  { timeout: 5000 },
);
await page.waitForTimeout(200);
box = await page.locator(".sm-canvas").boundingBox();
const roomHits = await page.evaluate(() => window.__spindleMapDebug.getHits());
const roomHit = roomHits.find(
  (hit) => hit.kind === "room" && hit.x !== undefined && hit.y !== undefined,
);
if (!roomHit) {
  throw new Error("Expected a room hit for the layout drag.");
}
await page.mouse.move(box.x + roomHit.x, box.y + roomHit.y);
await page.mouse.down();
await page.mouse.move(box.x + roomHit.x + 120, box.y + roomHit.y + 30, { steps: 10 });
await page.mouse.up();
await page.waitForFunction(
  (roomId) => window.__spindleMapHarness.getRoomOffset(roomId) !== null,
  roomHit.id,
  { timeout: 5000 },
);
const roomOffset = await page.evaluate(
  (roomId) => window.__spindleMapHarness.getRoomOffset(roomId),
  roomHit.id,
);
await page.locator('button[data-action="layout"]').click();
await page.waitForFunction(
  () => document.querySelector('button[data-action="layout"]')?.dataset.active === "false",
  { timeout: 5000 },
);
await page.waitForTimeout(200);
await page.locator('.sm-flagbar button[data-flag="dark"]').click();
await page.waitForFunction(
  () =>
    document.querySelector('.sm-flagbar button[data-flag="dark"]')?.dataset.active === "true",
  { timeout: 5000 },
);
const roomFlagActive = await page
  .locator('.sm-flagbar button[data-flag="dark"]')
  .getAttribute("data-active");
await page.screenshot({ path: `${outDir}/spindle-map-builder.png` });

// Sync popover before enabling a decision connection: both one-click setup
// and dry-run actions should be visible.
await page.locator(".sm-status").click();
await page.waitForSelector(".sm-popover");
const syncPreEnableDecision = await page.locator('.sm-popover [data-action="enableDecision"]').count();
const syncPreDryRun = await page.locator('.sm-popover [data-action="dryRunSync"]').count();
await page.keyboard.press("Escape");
await page.waitForSelector(".sm-popover", { state: "detached" });

await page.evaluate(() => window.__spindleMapHarness.setHostSelects(true));
const connectionCallsBeforeRefresh = await page.evaluate(() =>
  window.__spindleMapHarness.getConnectionListCalls().length,
);
await page.locator('button[data-action="settings"]').click();
await page.waitForSelector(".sm-settings-panel:not([hidden])");
const setupChips = await page.locator(".sm-setup-chip").count();
const setupChipLabels = await page.locator(".sm-setup-chip").allTextContents();
const generationHelperHint = await page
  .locator(".sm-setting .sm-hint")
  .filter({ hasText: "Prefer a fast / non-thinking connection for layout JSON." })
  .count();
const generationTimeoutValue = await page
  .locator('[data-setting="generationTimeoutSeconds"]')
  .inputValue();
await page.locator('button[data-action="refreshConnections"]').click();
await page.waitForFunction(
  (before) =>
    window.__spindleMapHarness.getConnectionListCalls().length >= before + 2,
  connectionCallsBeforeRefresh,
  { timeout: 5000 },
);
await page.waitForTimeout(250);
await page.locator('button[data-action="enableDecisionChip"]').click();
await page.waitForFunction(
  () => window.__spindleMapHarness.getSettings().decisionConnectionId === "dec-1",
  { timeout: 5000 },
);
const decisionEnabled = await page.evaluate(
  () => window.__spindleMapHarness.getSettings().decisionConnectionId,
);
await page.waitForTimeout(200);
const setupChipsAfterEnable = await page.locator(".sm-setup-chip").count();
await page.locator('button[data-action="settings"]').click();
await page.waitForSelector(".sm-settings-panel", { state: "hidden" });

await page.locator(".sm-status").click();
await page.waitForSelector(".sm-popover");
await page.locator('.sm-popover [data-action="dryRunSync"]').click();
await page.waitForFunction(
  () => window.__spindleMapHarness.getDiagnostics().length === 2,
  { timeout: 5000 },
);
await page.waitForSelector(".sm-popover", { state: "detached" });
await page.locator(".sm-status").click();
await page.waitForSelector(".sm-popover");
const syncPostEnableDecision = await page.locator('.sm-popover [data-action="enableDecision"]').count();
await page.locator(".sm-popover-details summary").click();
await page.waitForFunction(
  () =>
    document
      .querySelector(".sm-popover-detail-body")
      ?.textContent?.includes("harness-dry-model") ?? false,
  { timeout: 5000 },
);
const lastDecisionsText = await page.locator(".sm-popover-detail-body").textContent();
const dryRunText = await page.locator(".sm-popover").textContent();
const lastDecisionsChecks = {
  passOne: lastDecisionsText.includes("pass 1"),
  passTwo: lastDecisionsText.includes("pass 2"),
  tokensOnly: lastDecisionsText.includes("2,616 in / 10 out"),
  noCostLabel: !lastDecisionsText.includes("cost "),
  noUndefined: !lastDecisionsText.includes("undefined"),
};
await page.screenshot({ path: `${outDir}/spindle-map-sync-phase3.png` });
await page.keyboard.press("Escape");
await page.waitForSelector(".sm-popover", { state: "detached" });

// Phase 4: Generate sheets can include active World Books / LumiBooks, pick
// assigned books, preview only metadata, and exclude individual entries.
await page.evaluate(() => window.__spindleMapHarness.setLoreAccess(true, true));
const lorePreviewCountBeforeOpen = await page.evaluate(() =>
  window.__spindleMapHarness.getLorePreviewCount(),
);
const previousGenerateId = await page.evaluate(
  () => window.__spindleMapHarness.getLastGenerateRequest()?.requestId ?? null,
);
await page.locator('.sm-footer button[data-action="generateWorld"]').click();
await page.waitForSelector(".sm-sheet");
const loreSheetTitle = await page.locator(".sm-sheet-title").textContent();
const worldBriefGuide = await page.evaluate(() => {
  const sheet = document.querySelector(".sm-sheet");
  const textarea = sheet?.querySelector("textarea");
  const hint = sheet?.querySelector(".sm-brief-hint");
  return {
    label: sheet?.querySelector(".sm-field label")?.textContent ?? "",
    hint: hint?.textContent ?? "",
    examples: Array.from(sheet?.querySelectorAll(".sm-brief-examples button") ?? []).map(
      (button) => button.textContent ?? "",
    ),
    focused: document.activeElement === textarea,
    described:
      Boolean(textarea?.getAttribute("aria-describedby")) &&
      textarea?.getAttribute("aria-describedby") === hint?.id,
  };
});
// The sheet drafts a starting brief from the chat itself with no model call.
await page.waitForFunction(
  () => {
    const block = document.querySelector('[data-role="brief-draft"]');
    return Boolean(block && !block.hidden);
  },
  { timeout: 5000 },
);
const worldDraft = await page.evaluate(() => {
  const block = document.querySelector('[data-role="brief-draft"]');
  const title = document.querySelector('[data-role="brief-draft-title"]');
  const textarea = document.querySelector(".sm-sheet textarea");
  return {
    visible: Boolean(block && !block.hidden),
    title: title?.textContent ?? "",
    chips: Array.from(
      document.querySelectorAll('[data-role="brief-draft-sources"] .sm-draft-chip'),
    ).map((chip) => chip.textContent ?? ""),
    value: textarea?.value ?? "",
  };
});
const draftCountBeforeRedraft = await page.evaluate(() =>
  window.__spindleMapHarness.getDraftBriefCount(),
);
await page.locator('[data-action="brief-redraft"]').click();
await page.waitForFunction(
  (before) => window.__spindleMapHarness.getDraftBriefCount() > before,
  draftCountBeforeRedraft,
  { timeout: 5000 },
);
const draftRequest = await page.evaluate(() =>
  window.__spindleMapHarness.getLastDraftRequest(),
);
const briefWorldChecks = {
  label: worldBriefGuide.label === "Describe your world",
  hint: worldBriefGuide.hint.includes("Plain language is fine."),
  examples: ["Harbor town", "Castle town", "Fan quarter"].every((name) =>
    worldBriefGuide.examples.includes(name),
  ),
  focused: worldBriefGuide.focused,
  described: worldBriefGuide.described,
  draftVisible: worldDraft.visible,
  draftTitle: worldDraft.title === "Drafted from this chat",
  draftSources: worldDraft.chips.length >= 2 && worldDraft.chips[0].includes("chat:"),
  draftPrefilled: worldDraft.value.trim().length > 20,
  draftRequestKind: draftRequest?.type === "draft_brief" && draftRequest?.kind === "world",
};
await page.waitForFunction(
  () => {
    const include = document.querySelector('[data-role="lore-include"]');
    return Boolean(include && !include.disabled);
  },
  { timeout: 5000 },
);
await page.waitForFunction(
  () => document.querySelectorAll('[data-role="lore-book-row"]').length === 5,
  { timeout: 5000 },
);
const lorePreviewCountOnOpen = await page.evaluate(() =>
  window.__spindleMapHarness.getLorePreviewCount(),
);
const includeOnOpen = await page.evaluate(() => {
  const include = document.querySelector('[data-role="lore-include"]');
  return {
    checked: include?.checked === true,
    enabled: include?.disabled === false,
  };
});
const loreGrantNote = await page.locator('[data-role="lore-note"]').textContent();
const loreBookRowsOnOpen = await page.locator('[data-role="lore-book-row"]').count();
const lorePickerInitial = await page.evaluate(() => {
  const rows = [...document.querySelectorAll('[data-role="lore-book-row"]')];
  return Object.fromEntries(
    rows.map((row) => {
      const id = row.getAttribute("data-book-id") ?? "";
      const check = row.querySelector('[data-role="lore-book-toggle"]');
      return [
        id,
        {
          name: row.querySelector('[data-role="lore-book-name"]')?.textContent ?? "",
          scope: row.querySelector('[data-role="lore-book-scope"]')?.textContent ?? "",
          count: row.querySelector('[data-role="lore-book-count"]')?.textContent ?? "",
          checked: check?.checked === true,
          disabled: check?.disabled === true,
          alwaysOn: Boolean(row.querySelector('[data-role="lore-book-locked"]')),
        },
      ];
    }),
  );
});
const lorePickerScopes = await page
  .locator('[data-role="lore-book-scope"]')
  .allTextContents();
await page.locator(".sm-sheet textarea").fill(
  "A compact pre-industrial harbor town with a market road.",
);
await page.locator('[data-action="lore-preview"]').click();
await page.waitForSelector('[data-role="lore-entry"]');
const lorePreviewCountAfterClick = await page.evaluate(() =>
  window.__spindleMapHarness.getLorePreviewCount(),
);
const loreRows = await page.locator('[data-role="lore-entry"]').count();
const loreBoundsText = await page.locator('[data-role="lore-budget"]').textContent();
const loreScopes = await page.locator('[data-role="lore-scope"]').allTextContents();
const loreBooks = await page.locator('[data-role="lore-book"]').allTextContents();
const loreRelevance = await page.locator('[data-role="lore-relevance"]').allTextContents();
const loreLabels = await page.locator('[data-role="lore-entry-label"]').allTextContents();
const loreNotes = (await page.locator('[data-role="lore-preview-notes"]').textContent()) ?? "";
const overBudgetDisabled = await page
  .locator('.sm-lore-row[data-lore-id="lore_world"] [data-role="lore-entry-toggle"]')
  .isDisabled();
const firstLoreToggle = page.locator(
  '.sm-lore-row[data-lore-id="lore_great_house"] [data-role="lore-entry-toggle"]',
);
await firstLoreToggle.uncheck();
await page.waitForFunction(
  () => {
    const summary = document.querySelector('[data-role="lore-budget"]');
    return Boolean(summary && summary.textContent?.includes("Selected 1 of 3 entries"));
  },
  { timeout: 5000 },
);
await page.waitForFunction(
  () => {
    const request = window.__spindleMapHarness.getLastLorePreviewRequest();
    return Boolean(
      request &&
        Array.isArray(request.excludedLoreIds) &&
        request.excludedLoreIds.includes("lore_great_house"),
    );
  },
  { timeout: 5000 },
);
const loreExcludedRequest = await page.evaluate(() =>
  window.__spindleMapHarness.getLastLorePreviewRequest(),
);
const loreBudgetAfterExclusion =
  (await page.locator('[data-role="lore-budget"]').textContent()) ?? "";

// Toggling an ordinary global book on persists the choice and reruns the open
// preview. The embedded row stays checked and disabled.
await page
  .locator('[data-role="lore-book-row"][data-book-id="global-book"] [data-role="lore-book-toggle"]')
  .check();
await page.waitForFunction(
  () => {
    const row = document.querySelector(
      '[data-role="lore-book-row"][data-book-id="global-book"]',
    );
    const check = row?.querySelector('[data-role="lore-book-toggle"]');
    return Boolean(check && check.checked && !check.disabled);
  },
  { timeout: 5000 },
);
await page.waitForSelector('.sm-lore-row[data-lore-id="lore_global"]', {
  timeout: 5000,
});
await page.waitForFunction(
  () => {
    const request = window.__spindleMapHarness.getLastLorePreviewRequest();
    return Boolean(
      request &&
        Array.isArray(request.includedLoreBookIds) &&
        request.includedLoreBookIds.includes("global-book") &&
        Array.isArray(request.excludedLoreIds) &&
        request.excludedLoreIds.includes("lore_great_house"),
    );
  },
  { timeout: 5000 },
);
const loreGlobalPreviewRequest = await page.evaluate(() =>
  window.__spindleMapHarness.getLastLorePreviewRequest(),
);
const loreBookRowsAfterGlobal = await page.locator('[data-role="lore-book-row"]').count();
const loreGlobalEntryVisible = await page
  .locator('.sm-lore-row[data-lore-id="lore_global"]')
  .isVisible();

// A Lore-tab-style attachment change emits CHAT_CHANGED; the open picker
// refreshes without polling. The explicit refresh button reruns it again.
const lorePreviewCountBeforeAdd = await page.evaluate(() =>
  window.__spindleMapHarness.getLorePreviewCount(),
);
await page.evaluate(() => window.__spindleMapHarness.addAssignedLoreBook());
await page.waitForSelector(
  '[data-role="lore-book-row"][data-book-id="added-book"]',
  { timeout: 5000 },
);
await page.waitForFunction(
  (previous) =>
    window.__spindleMapHarness.getLorePreviewCount() > previous,
  lorePreviewCountBeforeAdd,
  { timeout: 5000 },
);
const lorePreviewCountAfterAdd = await page.evaluate(() =>
  window.__spindleMapHarness.getLorePreviewCount(),
);
const loreBookRowsAfterEventRefresh = await page
  .locator('[data-role="lore-book-row"]')
  .count();
const loreAddedBookName = await page
  .locator('[data-role="lore-book-row"][data-book-id="added-book"] [data-role="lore-book-name"]')
  .textContent();
const lorePreviewCountBeforeRefresh = await page.evaluate(() =>
  window.__spindleMapHarness.getLorePreviewCount(),
);
await page.locator('[data-action="lore-books-refresh"]').click();
await page.waitForFunction(
  (previous) =>
    window.__spindleMapHarness.getLorePreviewCount() > previous,
  lorePreviewCountBeforeRefresh,
  { timeout: 5000 },
);
const lorePreviewCountAfterRefresh = await page.evaluate(() =>
  window.__spindleMapHarness.getLorePreviewCount(),
);
const loreBookRowsAfterRefresh = await page
  .locator('[data-role="lore-book-row"]')
  .count();
const loreRefreshPreviewRequest = await page.evaluate(() =>
  window.__spindleMapHarness.getLastLorePreviewRequest(),
);
await page.screenshot({ path: `${outDir}/spindle-map-lore-preview.png` });
await page.locator(".sm-sheet button", { hasText: "Generate world" }).click();
await page.waitForSelector(".sm-sheet", { state: "detached" });
await page.waitForFunction(
  (previous) => {
    const request = window.__spindleMapHarness.getLastGenerateRequest();
    return Boolean(request && request.requestId !== previous);
  },
  previousGenerateId,
  { timeout: 5000 },
);
const loreGenerateRequest = await page.evaluate(() =>
  window.__spindleMapHarness.getLastGenerateRequest(),
);

// Empty picker state when no books are assigned.
await page.evaluate(() => window.__spindleMapHarness.setLoreAccess(true, false));
await page.locator('.sm-footer button[data-action="generateWorld"]').click();
await page.waitForSelector(".sm-sheet");
await page.waitForFunction(
  () =>
    document
      .querySelector('[data-role="lore-books"]')
      ?.textContent?.includes(
        "No lorebooks assigned to this chat yet — enable one in the Lore tab and refresh.",
      ) ?? false,
  { timeout: 5000 },
);
const loreEmptyState = await page.evaluate(() => {
  const include = document.querySelector('[data-role="lore-include"]');
  const preview = document.querySelector('[data-action="lore-preview"]');
  const books = document.querySelector('[data-role="lore-books"]');
  return {
    includeDisabled: include?.disabled === true,
    previewDisabled: preview?.disabled === true,
    rows: document.querySelectorAll('[data-role="lore-book-row"]').length,
    text: books?.textContent ?? "",
  };
});
await page.locator(".sm-sheet button", { hasText: "Close" }).click();
await page.waitForSelector(".sm-sheet", { state: "detached" });
await page.evaluate(() => window.__spindleMapHarness.setLoreAccess(true, true));

// Without World Books permission the checkbox is off/disabled with an
// explanation, Preview is disabled, and generation still succeeds without lore.
await page.evaluate(() => window.__spindleMapHarness.setLoreAccess(false, false));
const previousUngrantedGenerateId = loreGenerateRequest?.requestId ?? null;
await page.locator('.sm-footer button[data-action="generateWorld"]').click();
await page.waitForSelector(".sm-sheet");
await page.waitForFunction(
  () => {
    const note = document.querySelector('[data-role="lore-note"]');
    return Boolean(note && note.textContent?.includes("World Books permission is not granted"));
  },
  { timeout: 5000 },
);
const loreUngrantedState = await page.evaluate(() => {
  const include = document.querySelector('[data-role="lore-include"]');
  const preview = document.querySelector('[data-action="lore-preview"]');
  const note = document.querySelector('[data-role="lore-note"]');
  const books = document.querySelector('[data-role="lore-books"]');
  return {
    checked: include?.checked === true,
    disabled: include?.disabled === true,
    previewDisabled: preview?.disabled === true,
    note: note?.textContent ?? "",
    emptyStateShown:
      books?.textContent?.includes(
        "No lorebooks assigned to this chat yet — enable one in the Lore tab and refresh.",
      ) ?? false,
  };
});
await page.locator(".sm-sheet textarea").fill("A compact harbor town.");
await page.locator(".sm-sheet button", { hasText: "Generate world" }).click();
await page.waitForSelector(".sm-sheet", { state: "detached" });
await page.waitForFunction(
  (previous) => {
    const request = window.__spindleMapHarness.getLastGenerateRequest();
    return Boolean(request && request.requestId !== previous);
  },
  previousUngrantedGenerateId,
  { timeout: 5000 },
);
const loreUngrantedRequest = await page.evaluate(() =>
  window.__spindleMapHarness.getLastGenerateRequest(),
);
await page.evaluate(() => window.__spindleMapHarness.setLoreAccess(true, true));

// The preview sheet must not leave a draw loop behind in either visible or
// hidden state.
await page.evaluate(() => window.__spindleMapHarness.setDrawerOpen(true));
await page.waitForTimeout(400);
await page.evaluate(() => window.__spindleMapDebug.resetDrawCounts());
await page.waitForTimeout(500);
const loreIdle = await page.evaluate(() => window.__spindleMapDebug.getDrawCounts());
await page.evaluate(() => window.__spindleMapHarness.setDrawerOpen(false));
await page.waitForTimeout(200);
await page.evaluate(() => window.__spindleMapDebug.resetDrawCounts());
await page.waitForTimeout(500);
const loreHidden = await page.evaluate(() => window.__spindleMapDebug.getDrawCounts());

const loreChecks = {
  lazyPreviewRpc: lorePreviewCountOnOpen === lorePreviewCountBeforeOpen,
  previewRunsOnClick: lorePreviewCountAfterClick > lorePreviewCountOnOpen,
  includeDefaultOn: includeOnOpen.checked && includeOnOpen.enabled,
  grantNoteMentionsWorldBooks: (loreGrantNote ?? "").includes("World Books"),
  bookPickerRows: loreBookRowsOnOpen === 5,
  bookPickerScopes: ["char", "chat", "global"].every((scope) =>
    lorePickerScopes.includes(scope),
  ),
  embeddedCheckedDisabled: Boolean(
    lorePickerInitial["embedded-book"]?.checked &&
      lorePickerInitial["embedded-book"]?.disabled &&
      lorePickerInitial["embedded-book"]?.alwaysOn,
  ),
  lumibooksCheckedEnabled: Boolean(
    lorePickerInitial["lumibooks-book"]?.checked &&
      !lorePickerInitial["lumibooks-book"]?.disabled,
  ),
  codexCheckedEnabled: Boolean(
    lorePickerInitial["codex-book"]?.checked &&
      !lorePickerInitial["codex-book"]?.disabled,
  ),
  chatStartsUnchecked: Boolean(
    lorePickerInitial["chat-book"] && !lorePickerInitial["chat-book"].checked,
  ),
  globalStartsUnchecked: Boolean(
    lorePickerInitial["global-book"] && !lorePickerInitial["global-book"].checked,
  ),
  previewRowCount: loreRows === 3,
  previewScopes: ["char", "chat"].every((scope) => loreScopes.includes(scope)),
  previewBooks: loreBooks.includes("LumiBooks Codex") && loreBooks.includes("LumiBooks"),
  previewLabels: loreLabels.includes("Location: Great House"),
  previewRelevance: loreRelevance.includes("estate"),
  budgetReadout: (loreBoundsText ?? "").includes("3,500 / 12,000 chars"),
  previewFooters: loreNotes.includes("1 over budget") && loreNotes.includes("1 truncated"),
  overBudgetEntryDisabled: overBudgetDisabled,
  exclusionInPreviewRpc:
    Array.isArray(loreExcludedRequest?.excludedLoreIds) &&
    loreExcludedRequest.excludedLoreIds.includes("lore_great_house"),
  budgetAfterExclusion: loreBudgetAfterExclusion.includes("2,300 / 12,000 chars"),
  globalToggleRerunsPreview:
    Boolean(loreGlobalEntryVisible) &&
    Array.isArray(loreGlobalPreviewRequest?.includedLoreBookIds) &&
    loreGlobalPreviewRequest.includedLoreBookIds.includes("global-book") &&
    Array.isArray(loreGlobalPreviewRequest?.excludedLoreIds) &&
    loreGlobalPreviewRequest.excludedLoreIds.includes("lore_great_house"),
  bookRowsAfterGlobal: loreBookRowsAfterGlobal === 5,
  loreTabEventAddsBook:
    loreBookRowsAfterEventRefresh === 6 &&
    loreAddedBookName === "Newly Assigned Lorebook",
  loreTabEventRerunsPreview: lorePreviewCountAfterAdd > lorePreviewCountBeforeAdd,
  refreshButtonAddsBook: loreBookRowsAfterRefresh === 6,
  refreshButtonRerunsPreview:
    lorePreviewCountAfterRefresh > lorePreviewCountBeforeRefresh &&
    Array.isArray(loreRefreshPreviewRequest?.includedLoreBookIds) &&
    loreRefreshPreviewRequest.includedLoreBookIds.includes("global-book"),
  generatedWithLore:
    loreGenerateRequest?.type === "generate_world" &&
    loreGenerateRequest?.includeLore === true &&
    Array.isArray(loreGenerateRequest?.excludedLoreIds) &&
    loreGenerateRequest.excludedLoreIds.includes("lore_great_house"),
  generatedBookSelection:
    Array.isArray(loreGenerateRequest?.includedLoreBookIds) &&
    ["embedded-book", "lumibooks-book", "codex-book", "global-book"].every((id) =>
      loreGenerateRequest.includedLoreBookIds.includes(id),
    ) &&
    !loreGenerateRequest.includedLoreBookIds.includes("chat-book") &&
    !loreGenerateRequest.includedLoreBookIds.includes("added-book"),
  emptyState:
    loreEmptyState.rows === 0 &&
    loreEmptyState.text.includes(
      "No lorebooks assigned to this chat yet — enable one in the Lore tab and refresh.",
    ),
  emptyStateDisablesControls:
    loreEmptyState.includeDisabled && loreEmptyState.previewDisabled,
  ungrantedToggleOff:
    loreUngrantedState.checked === false && loreUngrantedState.disabled === true,
  ungrantedNote:
    loreUngrantedState.note.includes("World Books permission is not granted"),
  ungrantedPreviewDisabled: loreUngrantedState.previewDisabled === true,
  ungrantedEmptyStateHidden: !loreUngrantedState.emptyStateShown,
  ungrantedGenerationSucceedsWithoutLore:
    loreUngrantedRequest?.type === "generate_world" &&
    loreUngrantedRequest?.includeLore === false,
  idleDraws: loreIdle.drawn === 0,
  hiddenDraws: loreHidden.drawn === 0,
};

// -------------------------------------------------------------------------
// Phase 5: Warm Cutaway floorplan / isometric angles / labels / screenshots.
// -------------------------------------------------------------------------
await page.evaluate(() => window.__spindleMapHarness.setDrawerOpen(true));
await page.waitForTimeout(350);
const waitForInterior = async () => {
  const current = await page.evaluate(() => window.__spindleMapDebug.getDrawCounts().view);
  if (current === "interior") return;
  const canvasBox = await page.locator(".sm-canvas").boundingBox();
  if (!canvasBox) throw new Error("Canvas not found for Phase 5");
  const f = Math.min((canvasBox.width - 170) / 2048, canvasBox.height / 1280) * 0.94;
  await page.mouse.click(
    canvasBox.x + canvasBox.width / 2 + (0.22 * 2048 - 0.5 * 2048) * f,
    canvasBox.y + canvasBox.height / 2 + (0.66 * 1280 - 0.5 * 1280) * f,
  );
  await page.waitForFunction(() => window.__spindleMapDebug.getDrawCounts().view === "interior", {
    timeout: 5000,
  });
};
const clickPill = async (label) => {
  const pill = page.locator(".sm-floorbar button", { hasText: label }).first();
  await pill.click();
  await page.waitForTimeout(180);
};
const anglePill = () =>
  page.locator(".sm-floorbar button", { hasText: /Front \(SE\)|Left \(SW\)/ }).first();
const flipAngle = async () => {
  await anglePill().click();
  await page.waitForTimeout(160);
};
const ensureIsoFront = async () => {
  await clickPill("Iso");
  for (let i = 0; i < 3; i += 1) {
    if ((await anglePill().count()) === 0) return;
    const text = (await anglePill().textContent())?.trim() ?? "";
    if (text.includes("Front (SE)")) return;
    await flipAngle();
  }
};
const setFloorMode = async (mode) => {
  for (let i = 0; i < 4; i += 1) {
    const modeButton = page.locator(".sm-floorbar button", { hasText: /^(Single|Stacked)$/ }).first();
    if ((await modeButton.count()) === 0) return;
    const text = (await modeButton.textContent())?.trim();
    if (text === mode) return;
    await modeButton.click();
    await page.waitForTimeout(140);
  }
};
const setLabels = async (value) => {
  for (let i = 0; i < 4; i += 1) {
    const text = await page.locator(".sm-floorbar button", { hasText: "Labels:" }).first().textContent();
    if (text === `Labels: ${value}`) return;
    await page.locator(".sm-floorbar button", { hasText: "Labels:" }).first().click();
    await page.waitForTimeout(120);
  }
};
await waitForInterior();
const warmVariantSelect = page.locator('select[aria-label="Active variant"]');

// The Great House (live rev 17 fixture) in plan and both iso angles.
await warmVariantSelect.selectOption("great_house");
await page.waitForFunction(() => {
  const select = document.querySelector('select[aria-label="Active variant"]');
  return select && select.value === "great_house";
}, { timeout: 5000 });
await page.waitForTimeout(450);
await clickPill("2D Plan");
await setLabels("Auto");
await page.waitForTimeout(200);
await page.screenshot({ path: `${outDir}/warm-great-house-plan.png` });
await ensureIsoFront();
await page.waitForTimeout(200);
await page.screenshot({ path: `${outDir}/warm-great-house-iso-se.png` });
await flipAngle();
await page.waitForTimeout(200);
await page.screenshot({ path: `${outDir}/warm-great-house-iso-sw.png` });
const greatHouseLocalMode = await page.evaluate(() => window.localStorage.getItem("spindle_map.viewmode.v1"));

// Maple House / Loft: F1 and F2 in plan, iso front/back and iso stacked.
await warmVariantSelect.selectOption("loft");
await page.waitForFunction(() => {
  const select = document.querySelector('select[aria-label="Active variant"]');
  return select && select.value === "loft";
}, { timeout: 5000 });
await page.waitForTimeout(450);
const warmScreens = [];
for (const floor of ["F1", "F2"]) {
  await clickPill(floor);
  const suffix = floor.toLowerCase();
  await clickPill("2D Plan");
  await page.waitForTimeout(180);
  await page.screenshot({ path: `${outDir}/warm-maple-${suffix}-plan.png` });
  warmScreens.push(`warm-maple-${suffix}-plan.png`);
  await ensureIsoFront();
  await setFloorMode("Single");
  await page.waitForTimeout(180);
  await page.screenshot({ path: `${outDir}/warm-maple-${suffix}-iso-se.png` });
  warmScreens.push(`warm-maple-${suffix}-iso-se.png`);
  await flipAngle();
  await page.waitForTimeout(180);
  await page.screenshot({ path: `${outDir}/warm-maple-${suffix}-iso-sw.png` });
  warmScreens.push(`warm-maple-${suffix}-iso-sw.png`);
  await setFloorMode("Stacked");
  await page.waitForTimeout(220);
  await page.screenshot({ path: `${outDir}/warm-maple-${suffix}-iso-stacked.png` });
  warmScreens.push(`warm-maple-${suffix}-iso-stacked.png`);
}

// Labels: Auto hover behaviour — no pills on empty rooms until hover.
await ensureIsoFront();
await setLabels("Auto");
await page.waitForTimeout(200);
const warmRoomHits = await page.evaluate(() => window.__spindleMapDebug.getHits());
const entityHit = warmRoomHits.find((hit) => hit.kind === "entity" && hit.x !== undefined);
const warmRoomList = warmRoomHits.filter(
  (hit) => hit.kind === "room" && hit.x !== undefined && hit.y !== undefined,
);
// Pick the room whose center is nearest an occupied entity token.
const roomForHover = entityHit
  ? [...warmRoomList].sort(
      (a, b) =>
        Math.hypot(a.x - entityHit.x, a.y - entityHit.y) -
        Math.hypot(b.x - entityHit.x, b.y - entityHit.y),
    )[0]
  : warmRoomList[0];
let warmHoverDrawn = 0;
if (roomForHover) {
  const canvasBox = await page.locator(".sm-canvas").boundingBox();
  if (canvasBox) {
    // Move off the map first so the hover transition is a real state change.
    await page.mouse.move(canvasBox.x + 4, canvasBox.y + 4);
    await page.waitForTimeout(220);
    const beforeHover = await page.evaluate(() => window.__spindleMapDebug.getDrawCounts().drawn);
    await page.mouse.move(canvasBox.x + roomForHover.x, canvasBox.y + roomForHover.y);
    await page.waitForTimeout(300);
    warmHoverDrawn =
      (await page.evaluate(() => window.__spindleMapDebug.getDrawCounts().drawn)) - beforeHover;
    await page.screenshot({ path: `${outDir}/warm-labels-auto-hover.png` });
  }
}
const warmLabelsText = await page.locator(".sm-floorbar button", { hasText: "Labels:" }).first().textContent();

// Dynamic doors: Edit mode click cycles open → closed → locked.
await clickPill("F1");
await ensureIsoFront();
await page.waitForTimeout(200);
const doorBefore = await page.evaluate(() => {
  const variant = window.__spindleMapHarness.getVariant("loft");
  return { id: variant.doors[0].id, state: variant.doors[0].state ?? "open" };
});
await page.locator('button[data-action="layout"]').click();
await page.waitForTimeout(160);
const doorHits = await page.evaluate(() => window.__spindleMapDebug.getHits());
const cycleDoorHit = doorHits.find((hit) => hit.kind === "door" && hit.id === doorBefore.id);
let doorCycled = false;
if (cycleDoorHit && cycleDoorHit.x !== undefined && cycleDoorHit.y !== undefined) {
  const canvasBox = await page.locator(".sm-canvas").boundingBox();
  if (canvasBox) {
    await page.mouse.click(canvasBox.x + cycleDoorHit.x, canvasBox.y + cycleDoorHit.y);
    await page
      .waitForFunction(
        (before) => {
          const variant = window.__spindleMapHarness.getVariant("loft");
          const door = variant.doors.find((candidate) => candidate.id === before.id);
          return Boolean(door && (door.state ?? "open") !== before.state);
        },
        doorBefore,
        { timeout: 5000 },
      )
      .catch(() => {});
    doorCycled = await page.evaluate((before) => {
      const variant = window.__spindleMapHarness.getVariant("loft");
      const door = variant.doors.find((candidate) => candidate.id === before.id);
      const expected = { open: "closed", closed: "locked", locked: "open" }[before.state];
      return Boolean(door && (door.state ?? "open") === expected);
    }, doorBefore);
  }
}
await page.locator('button[data-action="layout"]').click();
await page.waitForTimeout(160);

// Container contents: click a fridge, add two items through the inspector.
const fridgeHit = await page.evaluate(() => {
  const hit = window.__spindleMapDebug.getHits().find((candidate) => candidate.kind === "anchor" && candidate.id === "l_fridge");
  return hit ? { x: hit.x, y: hit.y } : null;
});
let contentsPersisted = false;
if (fridgeHit && fridgeHit.x !== undefined && fridgeHit.y !== undefined) {
  const canvasBox = await page.locator(".sm-canvas").boundingBox();
  if (canvasBox) {
    await page.mouse.click(canvasBox.x + fridgeHit.x, canvasBox.y + fridgeHit.y);
    await page.waitForSelector(".sm-popover", { timeout: 5000 });
    const popoverText = await page.locator(".sm-popover").textContent();
    if (popoverText && popoverText.includes("Fridge")) {
      page.once("dialog", (dialog) => dialog.accept("milk, jam"));
      await page.locator(".sm-popover button", { hasText: /Add contents|Edit contents/ }).click();
      await page
        .waitForFunction(
          () => {
            const variant = window.__spindleMapHarness.getVariant("loft");
            const fridge = variant.anchors.find((anchor) => anchor.id === "l_fridge");
            return Array.isArray(fridge?.contents) && fridge.contents.includes("milk") && fridge.contents.includes("jam");
          },
          { timeout: 5000 },
        )
        .catch(() => {});
      contentsPersisted = await page.evaluate(() =>
        window.__spindleMapHarness
          .getVariant("loft")
          .anchors.find((anchor) => anchor.id === "l_fridge")
          ?.contents?.includes("jam") === true,
      );
    }
  }
}

// Final idle/hidden draw checks for the upgraded renderer.
await page.evaluate(() => window.__spindleMapDebug.resetDrawCounts());
await page.waitForTimeout(550);
const warmIdle = await page.evaluate(() => window.__spindleMapDebug.getDrawCounts());
await page.evaluate(() => window.__spindleMapHarness.setDrawerOpen(false));
await page.waitForTimeout(220);
await page.evaluate(() => window.__spindleMapDebug.resetDrawCounts());
await page.waitForTimeout(550);
const warmHidden = await page.evaluate(() => window.__spindleMapDebug.getDrawCounts());
await page.evaluate(() => window.__spindleMapHarness.setDrawerOpen(true));
await page.waitForTimeout(200);

// Macro Hololive Quarter: rich graph, elite hilltop estates, rail station and
// hover-first micro-card. The authored world JSON is never rewritten.
await page.evaluate(() => {
  window.__spindleMapHarness.pushHololive();
  window.__spindleMapDebug.showMacro();
});
await page.waitForFunction(() => window.__spindleMapDebug.getDrawCounts().view === "macro", { timeout: 5000 });
await page.evaluate(() => window.__spindleMapDebug.setMacroCamera({ x: 0.5, y: 0.5, zoom: 1 }));
await page.waitForTimeout(350);
// Enter the HQ once and return so the active-location label is exercised.
await page.evaluate(() => window.__spindleMapDebug.openLocation("hololive_hq"));
await page.waitForFunction(() => window.__spindleMapDebug.getDrawCounts().view === "interior", { timeout: 5000 });
await page.waitForTimeout(200);
await page.evaluate(() => window.__spindleMapDebug.showMacro());
await page.waitForFunction(() => window.__spindleMapDebug.getDrawCounts().view === "macro", { timeout: 5000 });
await page.waitForTimeout(450);
const hololiveQuarterLabels = await page.evaluate(() => window.__spindleMapDebug.getMacroLabels());
const hololiveDeleteEnabled = await page
  .locator('button[data-action="deleteWorld"]')
  .isEnabled();
await page.screenshot({ path: `${outDir}/macro-hololive-quarter.png` });

// Road hover reveals the route name and highlight without opening a location.
const macroCanvasBox = await page.locator(".sm-canvas").boundingBox();
const quarterHits = await page.evaluate(() => window.__spindleMapDebug.getHits());
const avenueHit = quarterHits.find((hit) => hit.kind === "road" && hit.id === "holo_avenue");
let macroRoadHoverDrawn = 0;
let macroRoadHoverLabel = false;
if (avenueHit && avenueHit.x !== undefined && avenueHit.y !== undefined && macroCanvasBox) {
  await page.mouse.move(macroCanvasBox.x + 4, macroCanvasBox.y + 4);
  await page.waitForTimeout(200);
  const beforeRoadHover = await page.evaluate(() => window.__spindleMapDebug.getDrawCounts().drawn);
  await page.mouse.move(macroCanvasBox.x + avenueHit.x, macroCanvasBox.y + avenueHit.y);
  await page.waitForTimeout(300);
  macroRoadHoverDrawn =
    (await page.evaluate(() => window.__spindleMapDebug.getDrawCounts().drawn)) - beforeRoadHover;
  const roadHoverLabels = await page.evaluate(() => window.__spindleMapDebug.getMacroLabels());
  macroRoadHoverLabel = roadHoverLabels.some((label) => label.kind === "road" && label.id === "holo_avenue");
  await page.mouse.move(macroCanvasBox.x + 4, macroCanvasBox.y + 4);
  await page.waitForTimeout(180);
}

await page.evaluate(() => window.__spindleMapDebug.setMacroCamera({ x: 0.6, y: 0.36, zoom: 2 }));
await page.waitForTimeout(450);
const hololivePeckLabels = await page.evaluate(() => window.__spindleMapDebug.getMacroLabels());
await page.screenshot({ path: `${outDir}/macro-hololive-peck-zoom.png` });

const hololiveHitList = await page.evaluate(() => window.__spindleMapDebug.getHits());
const estateHit = hololiveHitList.find(
  (hit) => hit.kind === "location" && hit.id === "peck_estate" && (hit.radius ?? 0) > 0,
);
let macroHoverDrawn = 0;
if (estateHit && estateHit.x !== undefined && estateHit.y !== undefined && macroCanvasBox) {
  await page.mouse.move(macroCanvasBox.x + 4, macroCanvasBox.y + 4);
  await page.waitForTimeout(220);
  const beforeMacroHover = await page.evaluate(() => window.__spindleMapDebug.getDrawCounts().drawn);
  await page.mouse.move(macroCanvasBox.x + estateHit.x, macroCanvasBox.y + estateHit.y);
  await page.waitForTimeout(320);
  macroHoverDrawn =
    (await page.evaluate(() => window.__spindleMapDebug.getDrawCounts().drawn)) - beforeMacroHover;
  await page.screenshot({ path: `${outDir}/macro-hololive-hover.png` });
}

await page.evaluate(() => window.__spindleMapDebug.resetDrawCounts());
await page.waitForTimeout(550);
const macroIdle = await page.evaluate(() => window.__spindleMapDebug.getDrawCounts());
await page.evaluate(() => window.__spindleMapHarness.setDrawerOpen(false));
await page.waitForTimeout(220);
await page.evaluate(() => window.__spindleMapDebug.resetDrawCounts());
await page.waitForTimeout(550);
const macroHidden = await page.evaluate(() => window.__spindleMapDebug.getDrawCounts());
await page.evaluate(() => window.__spindleMapHarness.setDrawerOpen(true));
await page.waitForTimeout(200);
const macroChecks = {
  harborRiversideUnclipped: macroHarborChecks.riversideStation && macroHarborChecks.rightEdgeClear,
  harborLabelsInside: macroHarborChecks.labelsInside,
  quarterScreenshot: true,
  peckScreenshot: true,
  hoverScreenshot: macroHoverDrawn > 0,
  roadHoverHighlight: macroRoadHoverDrawn > 0,
  roadHoverLabel: macroRoadHoverLabel,
  peckEstateLabel: hololivePeckLabels.some((label) => label.text === "Pierce Peck Estate"),
  quarterLabelsInside: hololiveQuarterLabels.every(
    (label) =>
      macroCanvasBox &&
      label.left >= 0 &&
      label.top >= 0 &&
      label.right <= macroCanvasBox.width &&
      label.bottom <= macroCanvasBox.height,
  ),
  idleDraws: macroIdle.drawn === 0,
  hiddenDraws: macroHidden.drawn === 0,
  deleteStarterProtected: starterDeleteDisabled,
  deleteCurrentEnabled: hololiveDeleteEnabled,
};

// A location with no interior opens a friendly brief sheet instead of a dead
// end, generates a first interior, and enters it automatically once ready.
await page.evaluate(() => window.__spindleMapDebug.openLocation("fan_plaza"));
await page.waitForSelector(".sm-sheet", { timeout: 5000 });
const interiorBriefGuide = await page.evaluate(() => {
  const sheet = document.querySelector(".sm-sheet");
  const textarea = sheet?.querySelector("textarea");
  const hint = sheet?.querySelector(".sm-brief-hint");
  return {
    title: sheet?.querySelector(".sm-sheet-title")?.textContent ?? "",
    label: sheet?.querySelector(".sm-field label")?.textContent ?? "",
    hint: hint?.textContent ?? "",
    examples: Array.from(sheet?.querySelectorAll(".sm-brief-examples button") ?? []).map(
      (button) => button.textContent ?? "",
    ),
    focused: document.activeElement === textarea,
    described:
      Boolean(textarea?.getAttribute("aria-describedby")) &&
      textarea?.getAttribute("aria-describedby") === hint?.id,
  };
});
await page.screenshot({ path: `${outDir}/interior-brief-sheet.png` });
await page.locator(".sm-brief-examples button").first().click();
const interiorExampleValue = await page.locator(".sm-sheet textarea").inputValue();
await page.locator(".sm-sheet button", { hasText: "Generate interior" }).click();
await page.waitForSelector(".sm-sheet", { state: "detached", timeout: 5000 });
await page.waitForFunction(
  () => window.__spindleMapDebug.getDrawCounts().view === "interior",
  { timeout: 5000 },
);
await page.waitForTimeout(350);
const interiorBreadcrumb = await page.locator(".sm-breadcrumb").innerText();
const interiorGenerateRequest = await page.evaluate(() =>
  window.__spindleMapHarness.getLastGenerateRequest(),
);
await page.screenshot({ path: `${outDir}/generated-interior-fan-plaza.png` });
const interiorChecks = {
  title: interiorBriefGuide.title === "Generate interior for Fan Plaza",
  label: interiorBriefGuide.label === "What is inside Fan Plaza?",
  hintExistingMap: interiorBriefGuide.hint.includes("existing map"),
  hintNoNewPlace: interiorBriefGuide.hint.includes("does not add a new place"),
  examples: interiorBriefGuide.examples.length > 0,
  focused: interiorBriefGuide.focused,
  described: interiorBriefGuide.described,
  exampleFilled: interiorExampleValue.trim().length > 20,
  request:
    interiorGenerateRequest?.type === "generate_interior" &&
    interiorGenerateRequest?.locationId === "fan_plaza",
  entered:
    interiorBreadcrumb.includes("Fan Plaza") &&
    interiorBreadcrumb.includes("Fan Plaza Interior"),
};
await page.evaluate(() => window.__spindleMapDebug.showMacro());
await page.waitForFunction(
  () => window.__spindleMapDebug.getDrawCounts().view === "macro",
  { timeout: 5000 },
);
await page.waitForTimeout(250);

// A slow generation must show a blocking progress card immediately.
await page.evaluate(() => window.__spindleMapHarness.setGenerateDelay(1400));
await page.evaluate(() => window.__spindleMapDebug.showMacro());
await page.waitForTimeout(200);
await page.locator('.sm-footer button[data-action="generateWorld"]').click();
await page.waitForSelector(".sm-sheet textarea", { timeout: 5000 });
await page.locator(".sm-sheet textarea").fill("A slow harbor test.");
await page.locator(".sm-sheet .sm-form-actions button.sm-accent").click();
await page.waitForSelector('[data-role="generating"]:not([hidden])', { timeout: 5000 });
await page.waitForTimeout(700);
const generatingState = await page.evaluate(() => {
  const card = document.querySelector('[data-role="generating"]');
  const footerButtons = Array.from(
    document.querySelectorAll('.sm-footer button[data-action^="generate"]'),
  );
  return {
    visible: Boolean(card && !card.hidden),
    title: card?.querySelector('[data-role="generating-title"]')?.textContent ?? "",
    sub: card?.querySelector('[data-role="generating-sub"]')?.textContent ?? "",
    disabled: footerButtons.every((button) => button.disabled),
    dataset: document.querySelector(".sm-root")?.getAttribute("data-generating"),
  };
});
await page.screenshot({ path: `${outDir}/generating-progress.png` });
await page.waitForFunction(
  () => {
    const card = document.querySelector('[data-role="generating"]');
    return Boolean(card && card.hidden);
  },
  { timeout: 8000 },
);
const generationChecks = {
  cardVisible: generatingState.visible,
  cardTitle: generatingState.title === "Building the world…",
  cardCountsSeconds: /\d+s elapsed/.test(generatingState.sub),
  cardMentionsLimit: generatingState.sub.includes("can take up to"),
  buttonsDisabled: generatingState.disabled,
  rootFlag: generatingState.dataset === "true",
  cardHidesAfter: true,
};
await page.evaluate(() => window.__spindleMapHarness.setGenerateDelay(0));

// Delete the current world from the footer, then verify the chat falls back to
// the unbound attach flow.
await page.locator('button[data-action="deleteWorld"]').click();
await page.waitForSelector(".sm-attach-bar:not([hidden])", { timeout: 5000 });
await page.waitForTimeout(350);
const unboundAttachTitle = await page.locator(".sm-attach-title").textContent();
const deleteButtonDisabled = await page
  .locator('button[data-action="deleteWorld"]')
  .isDisabled();
await page.locator('button[data-action="attachExisting"]').click();
await page.waitForSelector(".sm-popover", { timeout: 5000 });
const attachWorldNames = await page.locator(".sm-popover-name").allTextContents();
await page.keyboard.press("Escape");
await page.waitForSelector(".sm-popover", { state: "detached" });
const deleteWorldChecks = {
  unboundTitle: unboundAttachTitle,
  unbound: unboundAttachTitle === "No world attached to this chat",
  buttonDisabled: deleteButtonDisabled,
  attachWorldNames,
  hololiveRemoved: !attachWorldNames.includes("Hololive Quarter"),
};

const warmChecks = {
  greatHouseScreenshot: true,
  mapleScreens: warmScreens.length === 8,
  labelsAuto: warmLabelsText === "Labels: Auto",
  hoverRedraws: warmHoverDrawn > 0,
  doorCycles: doorCycled,
  contentsPersist: contentsPersisted,
  idleDraws: warmIdle.drawn === 0,
  hiddenDraws: warmHidden.drawn === 0,
  viewModePersisted: greatHouseLocalMode === "iso" || greatHouseLocalMode === "plan",
};

const hud = await page.locator(".sm-hud-title").textContent();
const summary = {
  debug: { first, second, third, interior, studio, idle, hidden, reopened },
  stackNames,
  relationTitle,
  sheetTitle,
  movedEntity,
  unmappedChip,
  syncPopoverTitle,
  syncPopoverText,
  hostSelects,
  nativeSelects,
  nativeConnectionSelects,
  connectionKinds,
  decisionHint,
  attachTitle,
  attachActions,
  hud,
  generationHelperHint,
  generationTimeoutValue,
  lastDecisionsChecks,
  phase3: {
    floatInitial,
    singleCanvas,
    floatIdle,
    floatHidden,
    floatRestored,
    docked,
    drawerIdle,
    activeBeforeDuplicate,
    duplicateSheetTitle,
    duplicateVariant: duplicateVariant
      ? { id: duplicateVariant.id, name: duplicateVariant.name, doors: duplicateVariant.doors.length }
      : null,
    copySheetTitle,
    copyRequest,
    doorPopoverTitle,
    roomOffset,
    roomFlagActive,
    syncPreEnableDecision,
    syncPreDryRun,
    setupChips,
    setupChipLabels,
    connectionCallsBeforeRefresh,
    connectionCallsAfterRefresh: await page.evaluate(() =>
      window.__spindleMapHarness.getConnectionListCalls().length,
    ),
    decisionEnabled,
    setupChipsAfterEnable,
    syncPostEnableDecision,
    diagnostics: await page.evaluate(() => window.__spindleMapHarness.getDiagnostics()),
    lastDecisionsText,
    dryRunText,
  },
  consoleErrors,
  pageErrors,
  phase5: {
    screens: warmScreens,
    greatHouseLocalMode,
    labelsText: warmLabelsText,
    hoverDrawn: warmHoverDrawn,
    doorBefore,
    doorCycled,
    contentsPersisted,
    idle: warmIdle,
    hidden: warmHidden,
    checks: warmChecks,
  },
  macro: {
    harbor: macroHarborChecks,
    checks: macroChecks,
    quarterLabels: hololiveQuarterLabels,
    peckLabels: hololivePeckLabels,
    idle: macroIdle,
    hidden: macroHidden,
  },
  deleteWorld: deleteWorldChecks,
  generationFeedback: { state: generatingState, checks: generationChecks },
  creation: {
    worldBrief: worldBriefGuide,
    worldChecks: briefWorldChecks,
    interiorBrief: interiorBriefGuide,
    interiorChecks,
  },
  phase4: {
    previewCountBeforeOpen: lorePreviewCountBeforeOpen,
    previewCountOnOpen: lorePreviewCountOnOpen,
    previewCountAfterClick: lorePreviewCountAfterClick,
    sheetTitle: loreSheetTitle,
    includeOnOpen,
    grantNote: loreGrantNote,
    bookRowsOnOpen: loreBookRowsOnOpen,
    pickerInitial: lorePickerInitial,
    pickerScopes: lorePickerScopes,
    rows: loreRows,
    scopes: loreScopes,
    books: loreBooks,
    labels: loreLabels,
    relevance: loreRelevance,
    bounds: loreBoundsText,
    notes: loreNotes,
    overBudgetDisabled,
    excludedPreviewRequest: loreExcludedRequest,
    budgetAfterExclusion: loreBudgetAfterExclusion,
    globalPreviewRequest: loreGlobalPreviewRequest,
    bookRowsAfterGlobal: loreBookRowsAfterGlobal,
    globalEntryVisible: loreGlobalEntryVisible,
    bookRowsAfterEventRefresh: loreBookRowsAfterEventRefresh,
    addedBookName: loreAddedBookName,
    bookRowsAfterRefresh: loreBookRowsAfterRefresh,
    refreshPreviewRequest: loreRefreshPreviewRequest,
    generateRequest: loreGenerateRequest,
    emptyState: loreEmptyState,
    ungrantedState: loreUngrantedState,
    ungrantedRequest: loreUngrantedRequest,
    idle: loreIdle,
    hidden: loreHidden,
    checks: loreChecks,
  },
};
console.log(JSON.stringify(summary, null, 2));
const harnessFailures = [];
for (const check of Object.entries(lastDecisionsChecks)) {
  if (!check[1]) harnessFailures.push(`lastDecisions.${check[0]}`);
}
if (generationHelperHint < 1) harnessFailures.push("generation helper hint");
if (generationTimeoutValue !== "60") harnessFailures.push(`generation timeout value ${generationTimeoutValue}`);
for (const [name, ok] of Object.entries(loreChecks)) {
  if (!ok) harnessFailures.push(`phase4.${name}`);
}
for (const [name, ok] of Object.entries(warmChecks)) {
  if (!ok) harnessFailures.push(`phase5.${name}`);
}
for (const [name, ok] of Object.entries(macroChecks)) {
  if (!ok) harnessFailures.push(`macro.${name}`);
}
for (const [name, ok] of Object.entries(generationChecks)) {
  if (!ok) harnessFailures.push(`generationFeedback.${name}`);
}
for (const [name, value] of Object.entries(deleteWorldChecks)) {
  if (typeof value === "boolean" && !value) harnessFailures.push(`deleteWorld.${name}`);
}
for (const [name, ok] of Object.entries(briefWorldChecks)) {
  if (!ok) harnessFailures.push(`creation.world.${name}`);
}
for (const [name, ok] of Object.entries(interiorChecks)) {
  if (!ok) harnessFailures.push(`creation.interior.${name}`);
}
for (const [name, counts] of Object.entries({ idle, hidden, floatIdle, floatHidden, drawerIdle, macroIdle, macroHidden })) {
  if (counts.drawn !== 0) harnessFailures.push(`${name}.drawn=${counts.drawn}`);
}
if (pageErrors.length > 0) harnessFailures.push(`pageErrors=${pageErrors.length}`);
if (consoleErrors.length > 0) harnessFailures.push(`consoleErrors=${consoleErrors.length}`);
if (harnessFailures.length > 0) {
  console.error("Harness checks failed: " + harnessFailures.join(", "));
  process.exitCode = 1;
}
await browser.close();
server.close();
