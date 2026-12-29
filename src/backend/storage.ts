import {
  STARTER_LOFT_ID,
  STARTER_SLOT_ID,
  STARTER_STUDIO_ID,
  STARTER_WORLD_ID,
  createLoftVariant,
  createStarterWorld,
  createStudioVariant,
} from "../core/fixtures.ts";
import type { ChatDocument } from "../core/journal.ts";
import type { VariantDef, WorldDef } from "../core/schema.ts";
import { SCHEMA_VERSION } from "../core/schema.ts";
import { host } from "./runtime.ts";

const SAFE_SEGMENT = /^[A-Za-z0-9_.-]+$/;

/**
 * Host listings return paths relative to the requested prefix (or, in some
 * harnesses/mocks, already prefixed). Normalize both into a full storage key.
 */
function resolveListedPath(prefix: string, file: string): string {
  const clean = file.replace(/^\/+/, "");
  if (clean === prefix || clean.startsWith(`${prefix}/`)) return clean;
  return `${prefix}/${clean}`;
}

function safeSegment(value: string, label: string): string {
  if (!value || !SAFE_SEGMENT.test(value) || value === "." || value === "..") {
    throw new Error(`Invalid ${label}: ${value}`);
  }
  return value;
}

export function worldPath(worldId: string): string {
  return `worlds/${safeSegment(worldId, "world id")}/world.json`;
}

export function variantPath(worldId: string, slotId: string, variantId: string): string {
  return `worlds/${safeSegment(worldId, "world id")}/slots/${safeSegment(slotId, "slot id")}/variants/${safeSegment(variantId, "variant id")}.json`;
}

export function variantArchivePath(
  worldId: string,
  slotId: string,
  variantId: string,
): string {
  return `worlds/${safeSegment(worldId, "world id")}/slots/${safeSegment(slotId, "slot id")}/archive/${safeSegment(variantId, "variant id")}.json`;
}

export function chatPath(chatId: string): string {
  return `chats/${safeSegment(chatId, "chat id")}.json`;
}

export function settingsPath(): string {
  return "settings.json";
}

export function embeddingCachePath(worldId: string): string {
  return `embeddings/${safeSegment(worldId, "world id")}.json`;
}

const seededUsers = new Set<string>();

export async function ensureStarterWorld(userId: string): Promise<void> {
  if (seededUsers.has(userId)) return;
  const worldFile = worldPath(STARTER_WORLD_ID);
  const api = host();
  const exists = await api.userStorage.exists(worldFile, userId);
  if (!exists) {
    await api.userStorage.setJson(worldFile, createStarterWorld(), { indent: 2, userId });
  }
  const variants = [createStudioVariant(), createLoftVariant()];
  for (const variant of variants) {
    const path = variantPath(STARTER_WORLD_ID, STARTER_SLOT_ID, variant.id);
    const variantExists = await api.userStorage.exists(path, userId);
    if (!variantExists) {
      await api.userStorage.setJson(path, variant, { indent: 2, userId });
    }
  }
  seededUsers.add(userId);
}

export async function readWorld(userId: string, worldId: string): Promise<WorldDef | null> {
  const value = await host().userStorage.getJson<WorldDef | null>(worldPath(worldId), {
    fallback: null,
    userId,
  });
  if (!value) return null;
  if (value.schemaVersion !== SCHEMA_VERSION) {
    throw new Error(`Unsupported world schema version ${String(value.schemaVersion)}`);
  }
  return value;
}

export async function writeWorld(userId: string, world: WorldDef): Promise<void> {
  await host().userStorage.setJson(worldPath(world.id), world, { indent: 2, userId });
}

export async function readVariant(
  userId: string,
  worldId: string,
  slotId: string,
  variantId: string,
): Promise<VariantDef | null> {
  const value = await host().userStorage.getJson<VariantDef | null>(
    variantPath(worldId, slotId, variantId),
    { fallback: null, userId },
  );
  if (!value) return null;
  if (value.schemaVersion !== SCHEMA_VERSION) {
    throw new Error(`Unsupported variant schema version ${String(value.schemaVersion)}`);
  }
  return value;
}

export async function writeVariant(
  userId: string,
  worldId: string,
  variant: VariantDef,
): Promise<void> {
  await host().userStorage.setJson(
    variantPath(worldId, variant.slotId, variant.id),
    variant,
    { indent: 2, userId },
  );
}

/**
 * Snapshot a variant into the archive directory before removal. The archive
 * is a plain user-storage file, so a deleted layout can always be recovered
 * by hand even though the normal UI only exposes active variants.
 */
export async function archiveVariant(
  userId: string,
  worldId: string,
  slotId: string,
  variant: VariantDef,
  input: { locationId?: string; archiveFile?: string } = {},
): Promise<void> {
  const fileName = input.archiveFile ?? `${variant.id}.json`;
  await host().userStorage.setJson(
    variantArchivePath(worldId, slotId, fileName.replace(/\.json$/, "")),
    {
      archivedAt: Date.now(),
      worldId,
      slotId,
      ...(input.locationId ? { locationId: input.locationId } : {}),
      variant,
    },
    { indent: 2, userId },
  );
}

export interface ArchivedVariantRecord {
  archiveFile: string;
  archivedAt: number;
  worldId?: string;
  slotId: string;
  locationId?: string;
  variant: VariantDef;
}

/** Read every archive file for one slot (newest first, malformed skipped). */
export async function listArchivedVariants(
  userId: string,
  worldId: string,
  slotId: string,
): Promise<ArchivedVariantRecord[]> {
  const prefix = `worlds/${safeSegment(worldId, "world id")}/slots/${safeSegment(slotId, "slot id")}/archive`;
  let files: string[];
  try {
    files = await host().userStorage.list(prefix, userId);
  } catch {
    return [];
  }
  const records: ArchivedVariantRecord[] = [];
  for (const listed of files) {
    if (!listed.endsWith(".json")) continue;
    const file = resolveListedPath(prefix, listed);
    const archiveFile = file.split("/").pop() ?? "";
    if (!archiveFile) continue;
    try {
      const value = await host().userStorage.getJson<{
        archivedAt?: number;
        worldId?: string;
        slotId?: string;
        locationId?: string;
        variant?: VariantDef;
      } | null>(file, { fallback: null, userId });
      if (!value?.variant || value.variant.schemaVersion !== SCHEMA_VERSION) continue;
      records.push({
        archiveFile,
        archivedAt: typeof value.archivedAt === "number" ? value.archivedAt : 0,
        ...(value.worldId ? { worldId: value.worldId } : {}),
        slotId: value.slotId || value.variant.slotId || slotId,
        ...(value.locationId ? { locationId: value.locationId } : {}),
        variant: value.variant,
      });
    } catch {
      // A malformed archive must not hide the rest of the list.
    }
  }
  return records.sort(
    (a, b) => b.archivedAt - a.archivedAt || a.archiveFile.localeCompare(b.archiveFile),
  );
}

export async function readArchivedVariant(
  userId: string,
  worldId: string,
  slotId: string,
  archiveFile: string,
): Promise<ArchivedVariantRecord | null> {
  const name = archiveFile.split("/").pop() ?? "";
  if (!name || !name.endsWith(".json")) return null;
  const records = await listArchivedVariants(userId, worldId, slotId);
  return records.find((record) => record.archiveFile === name) ?? null;
}

export async function deleteVariantFile(
  userId: string,
  worldId: string,
  slotId: string,
  variantId: string,
): Promise<void> {
  await host().userStorage.delete(variantPath(worldId, slotId, variantId), userId);
}

export interface RollingBackupRecord {
  id: string;
  kind: string;
  createdAt: number;
  label?: string;
  payload: unknown;
}

/**
 * Write a local auto-backup before a destructive batch and keep only the most
 * recent `keep` snapshots per kind. Returns the backup path.
 */
export async function writeRollingBackup(
  userId: string,
  kind: string,
  payload: unknown,
  options: { keep?: number; label?: string } = {},
): Promise<string> {
  const safeKind = safeSegment(kind, "backup kind");
  const keep = Math.max(1, Math.min(20, options.keep ?? 5));
  const prefix = `backups/${safeKind}`;
  let existing: string[] = [];
  try {
    existing = (await host().userStorage.list(prefix, userId))
      .filter((file) => file.endsWith(".json"))
      .map((file) => resolveListedPath(prefix, file))
      .sort();
  } catch {
    existing = [];
  }
  // Never reuse a timestamp already present in the listing (a pruned earlier
  // path can collide when the clock has not advanced between calls).
  const existingStamps = existing
    .map((file) => Number((file.split("/").pop() ?? "").replace(/\.json$/, "")))
    .filter((value) => Number.isFinite(value));
  let stamp = Math.max(
    Date.now(),
    existingStamps.length > 0 ? Math.max(...existingStamps) + 1 : 0,
  );
  let path = `${prefix}/${String(stamp).padStart(14, "0")}.json`;
  while (existing.includes(path)) {
    stamp += 1;
    path = `${prefix}/${String(stamp).padStart(14, "0")}.json`;
  }
  const record: RollingBackupRecord = {
    id: path.split("/").pop()!.slice(0, -5),
    kind: safeKind,
    createdAt: Date.now(),
    ...(options.label ? { label: options.label } : {}),
    payload,
  };
  await host().userStorage.setJson(path, record, { indent: 0, userId });
  const all = [...existing, path].sort();
  const excess = all.slice(0, Math.max(0, all.length - keep));
  for (const file of excess) {
    try {
      await host().userStorage.delete(file, userId);
    } catch {
      // Pruning is best-effort; never fail the destructive batch for it.
    }
  }
  return path;
}

export async function listRollingBackups(
  userId: string,
  kind: string,
): Promise<RollingBackupRecord[]> {
  const safeKind = safeSegment(kind, "backup kind");
  const prefix = `backups/${safeKind}`;
  let files: string[];
  try {
    files = await host().userStorage.list(prefix, userId);
  } catch {
    return [];
  }
  const records: RollingBackupRecord[] = [];
  for (const listed of files.filter((entry) => entry.endsWith(".json"))) {
    const file = resolveListedPath(prefix, listed);
    try {
      const value = await host().userStorage.getJson<RollingBackupRecord | null>(file, {
        fallback: null,
        userId,
      });
      if (value?.id) records.push(value);
    } catch {
      // Skip malformed backups.
    }
  }
  return records.sort((a, b) => b.createdAt - a.createdAt);
}

export async function listVariantIds(
  userId: string,
  worldId: string,
  slotId: string,
): Promise<string[]> {
  const prefix = `worlds/${safeSegment(worldId, "world id")}/slots/${safeSegment(slotId, "slot id")}/variants`;
  const files = await host().userStorage.list(prefix, userId);
  const ids: string[] = [];
  for (const file of files) {
    const name = file.split("/").pop() ?? "";
    if (!name.endsWith(".json")) continue;
    ids.push(name.slice(0, -5));
  }
  return [...new Set(ids)].sort();
}

export async function listVariantSummaries(
  userId: string,
  worldId: string,
  slotId: string,
): Promise<{ id: string; name: string }[]> {
  const ids = await listVariantIds(userId, worldId, slotId);
  const summaries: { id: string; name: string }[] = [];
  for (const id of ids) {
    const variant = await readVariant(userId, worldId, slotId, id);
    if (variant) summaries.push({ id: variant.id, name: variant.name });
  }
  if (summaries.length === 0 && worldId === STARTER_WORLD_ID && slotId === STARTER_SLOT_ID) {
    summaries.push(
      { id: STARTER_STUDIO_ID, name: createStudioVariant().name },
      { id: STARTER_LOFT_ID, name: createLoftVariant().name },
    );
  }
  return summaries;
}

export async function readChat(userId: string, chatId: string): Promise<ChatDocument | null> {
  const value = await host().userStorage.getJson<ChatDocument | null>(chatPath(chatId), {
    fallback: null,
    userId,
  });
  if (!value) return null;
  if (value.schemaVersion !== SCHEMA_VERSION) {
    throw new Error(`Unsupported chat schema version ${String(value.schemaVersion)}`);
  }
  return value;
}

export async function writeChat(userId: string, doc: ChatDocument): Promise<void> {
  await host().userStorage.setJson(chatPath(doc.chatId), doc, { indent: 2, userId });
}

export async function chatExists(userId: string, chatId: string): Promise<boolean> {
  return host().userStorage.exists(chatPath(chatId), userId);
}

export async function deleteChat(userId: string, chatId: string): Promise<void> {
  await host().userStorage.delete(chatPath(chatId), userId);
}

export async function listChatIds(userId: string): Promise<string[]> {
  const files = await host().userStorage.list("chats", userId);
  return [
    ...new Set(
      files
        .filter((file) => file.endsWith(".json") && !file.includes("/__"))
        .map((file) => file.split("/").pop()!.slice(0, -5)),
    ),
  ].sort();
}

export interface WorldBackupFile {
  path: string;
  json: unknown;
}

export interface WorldBackup {
  worldId: string;
  files: WorldBackupFile[];
  cache: { path: string; json: unknown } | null;
}

/**
 * Read every file of a world before deleting it, so Delete can be undone.
 * Small by nature (a world plus its variants and one embedding cache).
 */
export async function backupWorld(userId: string, worldId: string): Promise<WorldBackup> {
  const safe = safeSegment(worldId, "world id");
  const prefix = `worlds/${safe}`;
  const files: WorldBackupFile[] = [];
  for (const file of await host().userStorage.list(prefix, userId)) {
    if (!file.startsWith(`${prefix}/`)) continue;
    const json = await host().userStorage.getJson<unknown>(file, { fallback: null, userId });
    if (json === null) continue;
    files.push({ path: file, json });
  }
  const cachePathForWorld = embeddingCachePath(worldId);
  const cacheJson = await host().userStorage.getJson<unknown>(cachePathForWorld, {
    fallback: null,
    userId,
  });
  return {
    worldId,
    files,
    cache: cacheJson === null ? null : { path: cachePathForWorld, json: cacheJson },
  };
}

export async function restoreWorldBackup(userId: string, backup: WorldBackup): Promise<void> {
  for (const file of backup.files) {
    await host().userStorage.setJson(file.path, file.json, { userId });
  }
  if (backup.cache) {
    await host().userStorage.setJson(backup.cache.path, backup.cache.json, { userId });
  }
}

/** Delete one world and every interior/embedding file owned by it. */
export async function deleteWorld(userId: string, worldId: string): Promise<number> {
  const safe = safeSegment(worldId, "world id");
  const prefix = `worlds/${safe}`;
  const files = await host().userStorage.list(prefix, userId);
  let deleted = 0;
  for (const file of files) {
    if (!file.startsWith(`${prefix}/`)) continue;
    if (!(await host().userStorage.exists(file, userId))) continue;
    await host().userStorage.delete(file, userId);
    deleted += 1;
  }
  const cache = embeddingCachePath(worldId);
  if (await host().userStorage.exists(cache, userId)) {
    await host().userStorage.delete(cache, userId);
    deleted += 1;
  }
  return deleted;
}

export async function readSettingsRaw(userId: string): Promise<unknown> {
  return host().userStorage.getJson<unknown>(settingsPath(), {
    fallback: null,
    userId,
  });
}

export async function writeSettingsRaw(userId: string, settings: unknown): Promise<void> {
  await host().userStorage.setJson(settingsPath(), settings, { indent: 2, userId });
}

export async function readEmbeddingCacheRaw(
  userId: string,
  worldId: string,
): Promise<unknown> {
  return host().userStorage.getJson<unknown>(embeddingCachePath(worldId), {
    fallback: null,
    userId,
  });
}

export async function writeEmbeddingCacheRaw(
  userId: string,
  worldId: string,
  value: unknown,
): Promise<void> {
  await host().userStorage.setJson(embeddingCachePath(worldId), value, {
    indent: 0,
    userId,
  });
}

export async function listWorldSummaries(
  userId: string,
): Promise<
  Array<{
    id: string;
    name: string;
    subtitle?: string;
    origin?: WorldDef["origin"];
    slots: Array<{ id: string; name: string; locationId?: string; locationName?: string }>;
  }>
> {
  const files = await host().userStorage.list("worlds", userId);
  const summaries: Array<{
    id: string;
    name: string;
    subtitle?: string;
    origin?: WorldDef["origin"];
    slots: Array<{ id: string; name: string; locationId?: string; locationName?: string }>;
  }> = [];
  for (const file of files) {
    if (!file.endsWith("/world.json")) continue;
    const worldId = file.split("/").slice(-2, -1)[0];
    if (!worldId) continue;
    try {
      const world = await readWorld(userId, worldId);
      if (world) {
        const slots: Array<{
          id: string;
          name: string;
          locationId?: string;
          locationName?: string;
        }> = [];
        const seenSlots = new Set<string>();
        for (const location of world.locations) {
          if (!location.slotId || seenSlots.has(location.slotId)) continue;
          seenSlots.add(location.slotId);
          slots.push({
            id: location.slotId,
            name: location.name,
            locationId: location.id,
            locationName: location.name,
          });
        }
        summaries.push({
          id: world.id,
          name: world.name,
          subtitle: world.subtitle,
          origin: world.origin,
          slots,
        });
      }
    } catch {
      // A malformed world must not hide the rest of the library.
    }
  }
  return summaries.sort((a, b) => a.name.localeCompare(b.name));
}
