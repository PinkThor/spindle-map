#!/usr/bin/env bun
/**
 * Stitch before/after world renders into a review contact sheet.
 * Sandbox-only; uses Playwright/Chromium already installed for the lab.
 *
 *   bun scripts/world_lab/contact_sheet.mjs --out <png> --title "..." \
 *     --before-dir <dir> --after-dir <dir> --ids id1,id2 --views desktop,narrow
 */
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { CHROMIUM_LAUNCH_ARGS, resolveChromium, resolvePlaywright } from "./playwright.mjs";

function parseArgs(argv) {
  const out = {};
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (!arg.startsWith("--")) continue;
    const key = arg.slice(2);
    const next = argv[index + 1];
    if (next === undefined || next.startsWith("--")) out[key] = true;
    else {
      out[key] = next;
      index += 1;
    }
  }
  return out;
}

const args = parseArgs(process.argv.slice(2));
const out = resolve(process.cwd(), String(args.out ?? "artifacts/world_lab/contact_sheet.png"));
const title = String(args.title ?? "World Design Lab — Before / After");
const beforeDir = resolve(process.cwd(), String(args["before-dir"] ?? "artifacts/world_lab/iter_00/png"));
const afterDir = resolve(process.cwd(), String(args["after-dir"] ?? beforeDir));
const ids = String(args.ids ?? "").split(",").filter(Boolean);
const views = String(args.views ?? "desktop").split(",").filter(Boolean);
const subtitle = String(args.subtitle ?? "");
if (ids.length === 0) {
  console.error("contact_sheet: --ids is required");
  process.exit(1);
}
for (const [label, dir] of [["before", beforeDir], ["after", afterDir]]) {
  if (!existsSync(dir)) {
    console.error(`contact_sheet: ${label} directory not found: ${dir}`);
    process.exit(1);
  }
}
for (const id of ids) {
  for (const view of views) {
    for (const [label, dir] of [["before", beforeDir], ["after", afterDir]]) {
      const file = join(dir, `${id}_${view}.png`);
      if (!existsSync(file)) {
        console.error(`contact_sheet: missing ${label} image: ${file}`);
        process.exit(1);
      }
    }
  }
}

const playwright = await resolvePlaywright();
const executablePath = resolveChromium();
const browser = await playwright.chromium.launch({
  executablePath,
  headless: process.env.CHROMIUM_HEADLESS !== "0",
  args: CHROMIUM_LAUNCH_ARGS,
});
try {
  const pageWidth = views.includes("desktop")
    ? views.includes("narrow")
      ? 2060
      : 1500
    : 620;
  const context = await browser.newContext({ viewport: { width: pageWidth, height: 1000 }, deviceScaleFactor: 1, colorScheme: "dark" });
  const page = await context.newPage();
  const cell = (file, label) => {
    const b64 = readFileSync(file).toString("base64");
    return `<figure><figcaption>${label}</figcaption><img src="data:image/png;base64,${b64}" alt="${label}"></figure>`;
  };
  const headerCells = [];
  for (const view of views) {
    headerCells.push(`<div class="h">${view.toUpperCase()} · BEFORE</div><div class="h">${view.toUpperCase()} · AFTER</div>`);
  }
  const rows = ids
    .map((id) => {
      const cells = [];
      for (const view of views) {
        cells.push(cell(join(beforeDir, `${id}_${view}.png`), `${id} · ${view} · before`));
        cells.push(cell(join(afterDir, `${id}_${view}.png`), `${id} · ${view} · after`));
      }
      return `<section class="row"><div class="id">${id}</div><div class="cells">${cells.join("")}</div></section>`;
    })
    .join("\n");
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>
    :root{color-scheme:dark} *{box-sizing:border-box}
    body{margin:0;background:#11100e;color:#e8dcc3;font-family:ui-sans-serif,system-ui,sans-serif;padding:26px 30px 40px}
    h1{font-size:26px;margin:0 0 4px;letter-spacing:.02em}
    .sub{color:#9ca39f;font-size:13px;margin-bottom:20px}
    .grid-head{display:grid;grid-template-columns:170px repeat(${views.length * 2},1fr);gap:10px;margin:0 0 8px}
    .row{display:grid;grid-template-columns:170px 1fr;gap:16px;border-top:1px solid #2b2924;padding:14px 0}
    .id{font-size:13px;font-weight:600;color:#d2b98e;padding-top:8px;word-break:break-word}
    .cells{display:grid;grid-template-columns:repeat(${views.length * 2},minmax(0,1fr));gap:10px}
    figure{margin:0;background:#181612;border:1px solid #2f2b24;border-radius:8px;padding:6px}
    figcaption{font-size:10px;color:#9ca39f;margin:0 0 5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    img{display:block;width:100%;height:auto;border-radius:4px}
    .h{font-size:11px;letter-spacing:.08em;color:#bfae91;padding-left:2px}
    .head-row{display:grid;grid-template-columns:170px 1fr;gap:16px;margin-bottom:8px}
    .head-cells{display:grid;grid-template-columns:repeat(${views.length * 2},1fr);gap:10px}
    .note{font-size:11px;color:#8a8f8a;margin-top:22px}
  </style></head><body>
    <h1>${title}</h1>
    <div class="sub">${subtitle}</div>
    <div class="head-row"><div></div><div class="head-cells">${headerCells.join("")}</div></div>
    ${rows}
    <div class="note">World Design Vision-Critique Lab · sandbox render · ${ids.length} worlds · rendered from the real MacroRenderer at 1400×900 and 400×800.</div>
  </body></html>`;
  await page.setContent(html, { waitUntil: "load" });
  await page.waitForTimeout(500);
  mkdirSync(dirname(out), { recursive: true });
  await page.screenshot({ path: out, fullPage: true });
  console.log(`contact_sheet: wrote ${out}`);
  await context.close();
} finally {
  await browser.close();
}
