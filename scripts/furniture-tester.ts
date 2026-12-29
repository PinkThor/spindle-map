/**
 * Furniture layout soak tester.
 *
 * Usage:
 *   bun scripts/furniture-tester.ts [artifact-dir-or-json ...] [--json report.json]
 *   bun scripts/furniture-tester.ts --fixtures
 *
 * Every variant is repaired, laid out, furniture-resolved, and audited with
 * the same rules the renderer uses: inside-room, no overlaps, door/stair
 * clearance, wall snap, under-stair containment, and room-centre-to-door
 * walkability around tall furniture. Exit code 1 means at least one hard
 * issue (warning-only findings do not fail the run).
 */
import { existsSync, writeFileSync } from "node:fs";
import { repairGeneratedVariant } from "../src/backend/ai/generator.ts";
import {
  createGreatHouseVariant,
  createLoftVariant,
  createStudioVariant,
} from "../src/core/fixtures.ts";
import {
  auditFurnitureLayout,
  resolveFurnitureInstances,
  type FurnitureAudit,
} from "../src/core/furnitureLayout.ts";
import { layoutVariant } from "../src/core/isoLayout.ts";
import type { VariantDef } from "../src/core/schema.ts";

interface Row {
  source: string;
  variant: string;
  name: string;
  audit: FurnitureAudit;
}

const args = process.argv.slice(2);
let fixtures = false;
let jsonOut = "";
const inputs: string[] = [];
for (let index = 0; index < args.length; index += 1) {
  const arg = args[index]!;
  if (arg === "--fixtures") fixtures = true;
  else if (arg === "--json") jsonOut = args[++index] ?? "";
  else inputs.push(arg);
}
if (inputs.length === 0 && !fixtures) {
  const fallback = process.env.FURNITURE_ARTIFACT_DIRS?.split(":").filter(Boolean) ?? [];
  inputs.push(...(fallback.length > 0 ? fallback : ["/tmp/soak-walk-artifacts4"]));
}

const rows: Row[] = [];

function auditVariant(source: string, variant: VariantDef, repair: boolean): void {
  const prepared = repair ? repairGeneratedVariant(variant) : variant;
  const layout = layoutVariant(prepared);
  const instances = resolveFurnitureInstances(layout);
  const audit = auditFurnitureLayout(layout, instances);
  rows.push({ source, variant: prepared.id, name: prepared.name, audit });
}

if (fixtures) {
  for (const [name, make] of [
    ["studio", createStudioVariant],
    ["loft", createLoftVariant],
    ["great house", createGreatHouseVariant],
  ] as const) {
    auditVariant(`fixture:${name}`, make(), false);
  }
}

for (const input of inputs) {
  if (!existsSync(input)) continue;
  const stat = await Bun.file(input).stat();
  const files: string[] = [];
  if (stat.isDirectory()) {
    const glob = new Bun.Glob("**/*.json");
    for await (const file of glob.scan(input)) files.push(`${input}/${file}`);
    files.sort();
  } else {
    files.push(input);
  }
  for (const file of files) {
    let data: any;
    try {
      data = await Bun.file(file).json();
    } catch {
      continue;
    }
    if (Array.isArray(data?.variants)) {
      for (const variant of data.variants as VariantDef[]) {
        auditVariant(`${file}#${data.index ?? ""}`, variant, true);
      }
    } else if (data && typeof data === "object" && Array.isArray(data.rooms)) {
      auditVariant(file, data as VariantDef, false);
    }
  }
}

let hard = 0;
let warnings = 0;
let skipped = 0;
let placed = 0;
let anchors = 0;
const byCode: Record<string, number> = {};
const examples: Record<string, string[]> = {};
let hardVariants = 0;
for (const row of rows) {
  const audit = row.audit;
  anchors += audit.anchors;
  placed += audit.placed;
  skipped += audit.skipped.length;
  const hardHere = audit.issues.filter((issue) => issue.severity === "error");
  const warnHere = audit.issues.filter((issue) => issue.severity === "warning");
  hard += hardHere.length;
  warnings += warnHere.length;
  if (hardHere.length > 0) hardVariants += 1;
  for (const issue of audit.issues) {
    byCode[issue.code] = (byCode[issue.code] ?? 0) + 1;
    const list = examples[issue.code] ??= [];
    if (list.length < 4) {
      list.push(`${row.source} / ${row.name} / ${issue.roomId} / ${issue.anchorId || "-"}: ${issue.message}`);
    }
  }
  if (hardHere.length > 0) {
    console.log(`FAIL ${row.source} ${row.variant} (${row.name})`);
    for (const issue of hardHere) {
      console.log(`  ${issue.code} ${issue.roomId}${issue.anchorId ? `/${issue.anchorId}` : ""}: ${issue.message}`);
    }
  }
}

console.log(
  `\nFurniture audit: ${rows.length} variants, ${hardVariants} with hard issues; ${anchors} anchors, ${placed} placed, ${skipped} skipped; ${hard} errors, ${warnings} warnings`,
);
console.log("By code:", JSON.stringify(byCode));
if (warnings > 0) {
  console.log("Warnings (examples):");
  for (const [code, list] of Object.entries(examples)) {
    if (code === "WALL_SNAP" || code === "FURNITURE_SKIPPED") {
      for (const line of list) console.log(`  ${line}`);
    }
  }
}
if (jsonOut) {
  writeFileSync(
    jsonOut,
    JSON.stringify(
      rows.map((row) => ({ source: row.source, variant: row.variant, name: row.name, ...row.audit })),
      null,
      2,
    ),
  );
  console.log(`Report: ${jsonOut}`);
}
process.exit(hard > 0 ? 1 : 0);
