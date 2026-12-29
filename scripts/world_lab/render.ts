#!/usr/bin/env bun
/**
 * World Design Vision-Critique Lab — dual-viewport macro renderer CLI.
 *   bun scripts/world_lab/render.ts --world <file.world.json> --out-dir <dir> --name <id>
 * Writes <id>_desktop.png (1400x900) and <id>_narrow.png (400x800), plus
 * <id>_diag.json. Sandbox-only; no repository source is edited.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { CHROMIUM_LAUNCH_ARGS, resolveChromium, resolvePlaywright } from "./playwright.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));

function fail(message: string): never {
  console.error(`render: ${message}`);
  process.exit(1);
}

function parseArgs(argv: string[]): Record<string, string | boolean> {
  const out: Record<string, any> = {};
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]!;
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

interface WorldEnvelope {
  world?: unknown;
}

function loadWorld(path: string): unknown {
  if (!existsSync(path)) fail(`world file not found: ${path}`);
  const parsed = JSON.parse(readFileSync(path, "utf8")) as WorldEnvelope;
  return parsed.world ?? parsed;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const worldArg = args["world"] ? String(args["world"]) : "";
  const outDir = resolve(process.cwd(), String(args["out-dir"] ?? "artifacts/world_lab/png"));
  if (!worldArg) fail("--world is required");
  const worldPath = resolve(process.cwd(), worldArg);
  const world = loadWorld(worldPath);
  const name = String(args["name"] ?? basename(worldPath).replace(/\..*$/, ""));
  const safeName = basename(name).replace(/[^A-Za-z0-9._-]/g, "_");
  mkdirSync(outDir, { recursive: true });

  const bundleDir = join(outDir, "_bundle");
  mkdirSync(bundleDir, { recursive: true });
  const built = await Bun.build({
    entrypoints: [join(HERE, "render_page.ts")],
    outdir: bundleDir,
    target: "browser",
    format: "iife",
    minify: false,
    sourcemap: "none",
    naming: "world_render_page.js",
  });
  if (!built.success || built.outputs.length === 0) {
    for (const log of built.logs) console.error(String(log));
    fail("Bun.build failed for render_page.ts");
  }
  const bundlePath = built.outputs.find((output) => output.path.endsWith(".js"))?.path ?? built.outputs[0]!.path;

  let playwright: any;
  try {
    playwright = await resolvePlaywright();
  } catch (error) {
    fail(error instanceof Error ? error.message : String(error));
  }
  const executablePath = resolveChromium();
  const browser = await playwright.chromium.launch({
    executablePath,
    headless: process.env.CHROMIUM_HEADLESS !== "0",
    args: [...CHROMIUM_LAUNCH_ARGS, "--font-render-hinting=none"],
  });
  const shots = [
    { id: "desktop", width: 1400, height: 900 },
    { id: "narrow", width: 400, height: 800 },
  ];
  const diagnostics: Record<string, unknown> = {};
  try {
    for (const shot of shots) {
      const context = await browser.newContext({
        viewport: { width: shot.width, height: shot.height },
        deviceScaleFactor: 1,
        colorScheme: "dark",
      });
      const page = await context.newPage();
      const pageErrors: string[] = [];
      page.on?.("pageerror", (error: unknown) => pageErrors.push(String(error)));
      await page.setContent(
        '<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0;background:#171411;overflow:hidden}canvas{display:block}</style></head><body></body></html>',
      );
      await page.addScriptTag({ path: bundlePath });
      await page.waitForFunction(() => (window as any).__labReady === true, { timeout: 30_000 });
      const diag = await page.evaluate(
        async (payload: unknown) => {
          const api = (window as any).__labRenderWorld;
          return api(payload, { width: window.innerWidth, height: window.innerHeight, dpr: window.devicePixelRatio });
        },
        world,
      );
      if (pageErrors.length > 0) (diag as any).pageErrors = pageErrors;
      const file = join(outDir, `${safeName}_${shot.id}.png`);
      await page.screenshot({ path: file, fullPage: false, animations: "disabled" });
      diagnostics[shot.id] = diag;
      console.log(
        `render: ${shot.id} ${shot.width}x${shot.height} -> ${file} ok=${(diag as any).ok} labels=${(diag as any).labels?.length ?? 0} overlaps=${(diag as any).overlappingLabelPairs ?? 0} clipped=${(diag as any).clippedLabels?.length ?? 0} ink=${(diag as any).inkFraction ?? 0}`,
      );
      await context.close();
    }
  } finally {
    await browser.close();
  }
  writeFileSync(join(outDir, `${safeName}_diag.json`), `${JSON.stringify(diagnostics, null, 2)}\n`);
}

main().catch((error) => {
  console.error(`render: fatal: ${error instanceof Error ? (error.stack ?? error.message) : String(error)}`);
  process.exit(1);
});
