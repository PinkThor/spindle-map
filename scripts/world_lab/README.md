# World Design Vision-Critique Lab (sandbox-only)

Offline Create → Render → Vision-Judge → Diagnose → Adjust loop for Spindle Map macro worlds. Nothing here is bundled into the extension and nothing touches live storage or services.

## Models and safety

- `endpoint.ts` reads the OpenKodo key at runtime from `OPENKODO_API_KEY` or the existing local read-only config; keys are never printed or written.
- Generation uses `deepseek-v4.1-flash-1017` by default (`WORLD_LAB_GEN_MODEL`); the vision judge uses `deepseek-v4.1-flash-1214` (`WORLD_LAB_MODEL`).
- Every HTTP call goes through one shared semaphore with `MAX_CONCURRENCY = 2` and 429 backoff `3s → 8s → 15s → 30s` plus jitter.
- No script writes outside `artifacts/world_lab/` in the lab worktree.

## Commands

```sh
# generate worlds for the tuning matrix (or --held-out, or --archetypes id1,id2)
~/.bun/bin/bun scripts/world_lab/generate.ts --out-dir artifacts/world_lab/iter_00 --concurrency 2

# critic + desktop/narrow render + 1214 vision judge + metrics
~/.bun/bin/bun scripts/world_lab/run.ts --iteration 0 \
  --worlds-from artifacts/world_lab/iter_00 --out-dir artifacts/world_lab/iter_00 --concurrency 2

# contact sheets
~/.bun/bin/bun scripts/world_lab/contact_sheet.mjs --out artifacts/world_lab/contact_sheet_desktop_before_after.png \
  --title "Before / After — Desktop" --before-dir artifacts/world_lab/iter_00/png \
  --after-dir artifacts/world_lab/iter_01/png --ids ... --views desktop
```

## Modules

- `worldArchetypePriors.ts` / `.json` — 9 tuning + 3 held-out archetypes with explicit `starter` (6–8), `compact` (12–16), `rich` (20–28) and `urban` (24–36) presets.
- `worldCritic.ts` — zero-LLM hard/soft critic plus Interior Grounding Score. Hard errors include disconnected roads, orphan locations, pin overlap, missing landmarks, duplicate names, invalid district refs and severely wrong counts. Soft warnings cover near-duplicate names, district imbalance, empty districts, flat importance, weak role diversity, missing semantics and generic-grid composition.
- `worldGeometry.ts` — deterministic world-composition post-repair (general rules only).
- `render.ts` + `render_page.ts` — Playwright/Chromium dual-viewport renderer using the real `MacroRenderer` at 1400×900 and 400×800.
- `judge.ts` — DeepSeek 1214 vision rubric judge with strict JSON validation, retries and explicit `SEMANTIC` / `GEOMETRY` / `RENDERER` root causes.
- `run.ts`, `metrics.ts` — orchestration, median/P10, viewport scores, grounding, tokens, latency and retry rate.
- `contact_sheet.mjs` — before/after contact sheets.
