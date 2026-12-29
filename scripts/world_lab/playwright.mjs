/**
 * Shared Playwright / Chromium resolution for the World Design Lab scripts.
 *
 * No package.json dependency is added: the lab reuses an existing local
 * Playwright install and Chromium. Override either with PLAYWRIGHT_MODULE /
 * CHROMIUM_PATH.
 */
import { existsSync } from "node:fs";
import { pathToFileURL } from "node:url";

const DEFAULT_PLAYWRIGHT = ["playwright", "playwright-core"];
export const DEFAULT_CHROMIUM = process.env.CHROMIUM_PATH ?? "";

export async function resolvePlaywright() {
  const candidates = [];
  if (process.env.PLAYWRIGHT_MODULE) candidates.push(process.env.PLAYWRIGHT_MODULE);
  candidates.push(...DEFAULT_PLAYWRIGHT);
  const tried = [];
  for (const candidate of candidates) {
    tried.push(candidate);
    try {
      const specifier = candidate.startsWith("/") ? pathToFileURL(candidate).href : candidate;
      const mod = await import(specifier);
      if (mod?.chromium) return mod;
    } catch {
      /* try the next candidate */
    }
  }
  throw new Error(
    `Playwright not found (tried: ${tried.join(", ")}). Set PLAYWRIGHT_MODULE to a playwright/playwright-core entry.`,
  );
}

export function resolveChromium() {
  const candidates = [process.env.CHROMIUM_PATH, DEFAULT_CHROMIUM].filter(Boolean);
  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate;
  }
  if (candidates.length > 0) {
    throw new Error(
      `Chromium not found (tried: ${candidates.join(", ")}). Set CHROMIUM_PATH to the chrome binary.`,
    );
  }
  // Fall back to Playwright's own default browser resolution.
  return undefined;
}

export const CHROMIUM_LAUNCH_ARGS = [
  "--no-sandbox",
  "--disable-dev-shm-usage",
  "--hide-scrollbars",
];
