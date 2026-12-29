import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  ALL_CAPABILITIES,
  ALL_PERMISSIONS,
  validateIdentifier,
} from "lumiverse-spindle-types";
import manifest from "../spindle.json";

const root = join(import.meta.dir, "..");

describe("extension manifest and package hygiene", () => {
  test("spindle.json satisfies the Spindle manifest contract", () => {
    expect(manifest.name).toBeTruthy();
    expect(manifest.identifier).toBe("spindle_map");
    expect(validateIdentifier(manifest.identifier)).toBe(true);
    expect(manifest.version).toBe("0.5.0");
    expect(manifest.version).toMatch(/^\d+\.\d+\.\d+/);
    expect(manifest.author).toBeTruthy();
    expect(manifest.entry_backend).toBe("dist/backend.js");
    expect(manifest.entry_frontend).toBe("dist/frontend.js");
    for (const permission of manifest.permissions) {
      expect(ALL_PERMISSIONS as readonly string[]).toContain(permission);
    }
    expect(manifest.permissions).toContain("chats");
    expect(manifest.permissions).toContain("chat_mutation");
    expect(manifest.permissions).toContain("characters");
    expect(manifest.permissions).toContain("world_books");
    expect(manifest.permissions).toContain("interceptor");
    expect(manifest.permissions).toContain("ui_panels");
    expect(manifest.permissions).toEqual([
      "chats",
      "chat_mutation",
      "characters",
      "world_books",
      "interceptor",
      "generation",
      "decisions",
      "embeddings",
      "ui_panels",
    ]);
    expect(manifest.permissions).not.toContain("databanks");
    expect(manifest.permissions).not.toContain("personas");
    expect(manifest.permissions).not.toContain("presets");
    for (const capability of manifest.requested_capabilities ?? []) {
      expect(ALL_CAPABILITIES as readonly string[]).toContain(capability);
    }
    expect(manifest.requested_capabilities).toContain("base64_decode");
  });

  test("both built entry bundles exist and there are no lifecycle scripts", () => {
    expect(existsSync(join(root, manifest.entry_backend!))).toBe(true);
    expect(existsSync(join(root, manifest.entry_frontend!))).toBe(true);
    const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as {
      version?: string;
      scripts?: Record<string, string>;
    };
    expect(pkg.version).toBe(manifest.version);
    const scripts = Object.keys(pkg.scripts ?? {});
    for (const forbidden of ["preinstall", "postinstall", "prepare", "prepack", "prepublishOnly"]) {
      expect(scripts).not.toContain(forbidden);
    }
    expect(scripts).toContain("build");
    expect(scripts).toContain("test");
  });
});
