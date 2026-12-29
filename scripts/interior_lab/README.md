# Interior Design Vision-Critique Lab (sandbox-only)

Offline, strictly sandboxed Create → Render → Vision-Judge → Diagnose → Adjust loop for Spindle Map interiors.
Nothing here is bundled into the extension and nothing touches live storage or services.

## Endpoint / models

- `endpoint.ts` reads the OpenKodo API key at runtime from `OPENKODO_API_KEY` or a local read-only
  key file. Keys are never printed, persisted, or committed. Point `INTERIOR_LAB_KEY_FILE` at your
  local key file.
- Generation uses the live configured generation model (`deepseek-v4.1-flash-1017`, `GENERATION_MODEL`),
  mirroring Lumiverse's `generationConnectionId`; the vision judge uses
  `deepseek-v4.1-flash-1214` (`LAB_MODEL`). Override with `INTERIOR_LAB_GEN_MODEL` / `INTERIOR_LAB_MODEL`.
- `MAX_CONCURRENCY = 2` in-flight HTTP calls per process (semaphore), with 429 backoff
  3 s → 8 s → 15 s → 30 s (+ jitter). Keep `--concurrency 2` at most.

## Pipeline

```sh
# 1. generate variants for the 15 tuning briefs (or --held-out, or --briefs id1,id2)
~/.bun/bin/bun scripts/interior_lab/generate.ts --out-dir artifacts/interior_lab/iter_03 --concurrency 2

# 2. deterministic critic + dual-viewport render + 1214 vision judge + metrics
~/.bun/bin/bun scripts/interior_lab/run.ts --iteration 3 \
  --out-dir artifacts/interior_lab/iter_03 --variants-from artifacts/interior_lab/iter_03 \
  [--briefs id1,id2] [--force] [--only-judge]

# 3. before/after contact sheets
~/.bun/bin/bun scripts/interior_lab/contact_sheet.mjs \
  --out artifacts/interior_lab/contact_sheet_narrow_before_after.png \
  --manifest artifacts/interior_lab/manifest_narrow.json
```

`run.ts` writes per-archetype `<id>.variant.json`, `<id>.critic.json`, `<id>.judge.json`,
`<id>.result.json`, `png/<id>_{desktop,narrow,iso}.png`, and aggregate `runs.json` / `metrics.json`.
`generate.ts` writes `<id>.prompt.json`, `.raw.txt`, `.genstats.json`, `.variant.json`.

## Modules

- `briefs.ts` — 18 BriefDefs (15 tuning + 3 held-out) with `expect` contract.
- `archetypePriors.ts` — 18-family general design prior table (zones, fixtures, palette, identity).
- `critic.ts` — zero-LLM `evaluateInteriorQuality()` / `layoutAndCritique()` (geometry + ontology,
  0..100 score, `p10Flags`, `failureTags`, `categoryTags`) and conservative `healInteriorVariant()`.
- `render.ts` + `render_page.ts` — Playwright/Chromium dual-viewport renderer using the real
  `drawIso`/`layoutVariant`; `contact_sheet.mjs` stitches before/after sheets.
- `judge.ts` + `rubric.ts` — DeepSeek 1214 vision rubric judge (desktop + narrow images, strict JSON,
  parse/validation retries, usage/latency tracking, no fabricated scores).
- `metrics.ts` — median, P10, hard-fail rate, viewport means, tokens, latency, retry rate.

## Notes

- `--briefs` is the reliable way to select a subset; `--held-out` currently means "include held-out"
  in both CLIs.
- Viewport screenshots show the active floor only (`activeZ: 0`); multi-floor briefs are therefore
  under-represented in the judge viewport. Render a floor sheet or stacked iso for a fuller view.
- `pilot_gen_1214/` holds an early pilot generated with the 1214 judge model; it is not baseline data.
