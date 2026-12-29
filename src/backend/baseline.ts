import type { ChatDTO, ChatGetMessageDTO } from "lumiverse-spindle-types";
import {
  STARTER_SLOT_ID,
  STARTER_WORLD_ID,
} from "../core/fixtures.ts";
import {
  EMPTY_CHAT_KEY,
  messageKey,
} from "../core/journal.ts";
import type {
  ChatRuntimeState,
  EntityDef,
  VariantDef,
  WorldDef,
} from "../core/schema.ts";
import { roomKey } from "../core/schema.ts";
import { host } from "./runtime.ts";

export interface ChatSpine {
  messages: ChatGetMessageDTO[];
  activeKeys: Set<string>;
  tipKey: string;
}

export interface ActualChatBaseline {
  chat: ChatDTO;
  state: ChatRuntimeState;
}

export function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string" && item.length > 0);
}

export function groupMemberIds(chat: ChatDTO): string[] {
  const metadata = (chat.metadata ?? {}) as Record<string, unknown>;
  if (metadata.group === true) {
    return [...new Set(asStringArray(metadata.character_ids))];
  }
  return chat.character_id ? [chat.character_id] : [];
}

export function mutedMemberIds(chat: ChatDTO): Set<string> {
  const metadata = (chat.metadata ?? {}) as Record<string, unknown>;
  return new Set(asStringArray(metadata.muted_character_ids));
}

export async function readChatSpine(chatId: string): Promise<ChatSpine> {
  const messages = await host().chat.getMessages(chatId);
  const activeKeys = new Set<string>();
  for (const message of messages) {
    activeKeys.add(messageKey(message.id, message.swipe_id));
  }
  const last = messages.length > 0 ? messages[messages.length - 1] : undefined;
  return {
    messages,
    activeKeys,
    tipKey: last ? messageKey(last.id, last.swipe_id) : EMPTY_CHAT_KEY,
  };
}

async function latestNames(
  messages: ChatGetMessageDTO[],
  characterIds: string[],
  userId: string | undefined,
): Promise<{
  characterNames: Map<string, string>;
  personaId: string | null;
  personaName: string | null;
}> {
  const characterNames = new Map<string, string>();
  let personaId: string | null = null;
  let personaName: string | null = null;
  const latestUser = [...messages].reverse().find((message) => message.is_user);
  if (latestUser) {
    personaName = latestUser.name || "You";
    const extraPersona = latestUser.extra?.persona_id;
    personaId = typeof extraPersona === "string" && extraPersona ? extraPersona : null;
  }
  for (const message of messages) {
    if (message.is_user) continue;
    const extraCharacter = message.extra?.character_id;
    if (typeof extraCharacter === "string" && extraCharacter) {
      if (!characterNames.has(extraCharacter)) {
        characterNames.set(extraCharacter, message.name || "Character");
      }
    }
  }
  // Read-only character lookup is only a fallback for names not present in
  // message metadata. It is permission-gated by the host and never mutates.
  const missing = characterIds.filter((id) => {
    const existing = characterNames.get(id);
    return !existing || existing === "Character";
  });
  if (missing.length > 0) {
    for (const characterId of missing) {
      try {
        const characters = host().characters;
        if (!characters) continue;
        const character = await characters.get(characterId, userId);
        if (character?.name) characterNames.set(characterId, character.name);
      } catch {
        // Missing permission or a failed lookup falls back to "Character".
      }
    }
  }
  return { characterNames, personaId, personaName };
}

function emptyState(chatId: string): ChatRuntimeState {
  return {
    schemaVersion: 1,
    chatId,
    worldId: "",
    activeVariants: {},
    entities: {},
    roomFlags: {},
  };
}

/**
 * Build a bound baseline from the chat's current group members and persona.
 * This is used only when the user explicitly attaches a world or when an
 * already-bound legacy chat is loaded.
 */
export async function buildBoundState(
  chat: ChatDTO,
  messages: ChatGetMessageDTO[],
  world: WorldDef,
  variants: Record<string, VariantDef>,
  userId?: string,
): Promise<ChatRuntimeState> {
  const isGroup = (chat.metadata ?? {}).group === true;
  const characterIds = groupMemberIds(chat);
  const mutedIds = mutedMemberIds(chat);
  const names = await latestNames(messages, characterIds, userId);
  const location = world.locations.find((candidate) => candidate.slotId) ?? world.locations[0];
  const slotId = location?.slotId ?? Object.keys(variants)[0] ?? "";
  const variant = slotId ? variants[slotId] : undefined;
  const entry =
    variant?.rooms.find((room) => room.role === "entry") ??
    variant?.rooms.find((room) => room.id === "entry") ??
    variant?.rooms[0];
  const locationId = location?.id ?? "";
  const entities: Record<string, EntityDef> = {};
  for (const characterId of characterIds) {
    let name = names.characterNames.get(characterId);
    if (!name && !isGroup) {
      const latestAssistant = [...messages].reverse().find((message) => !message.is_user);
      name = latestAssistant?.name || "Character";
    }
    const entity: EntityDef = {
      id: `character:${characterId}`,
      name: name || "Character",
      kind: "character",
      tier: "main_ensemble",
      characterId,
      locationId,
      slotId: slotId || undefined,
      roomId: entry?.id,
    };
    if (mutedIds.has(characterId)) entity.muted = true;
    entities[entity.id] = entity;
  }
  if (names.personaName) {
    const personaId = names.personaId ?? "user";
    entities[`persona:${personaId}`] = {
      id: `persona:${personaId}`,
      name: names.personaName,
      kind: "persona",
      tier: "main_ensemble",
      personaId,
      locationId,
      slotId: slotId || undefined,
      roomId: entry?.id,
    };
  }
  return {
    schemaVersion: 1,
    chatId: chat.id,
    worldId: world.id,
    activeVariants: slotId && variant ? { [slotId]: variant.id } : {},
    entities,
    roomFlags:
      world.id === STARTER_WORLD_ID && slotId === STARTER_SLOT_ID
        ? { [roomKey(slotId, "l_bath")]: { locked: false, dark: true, broken: false } }
        : {},
  };
}

/**
 * New real chats start unbound: worldId null and an empty baseline. No silent
 * Harbor Row / Maple House binding occurs.
 */
export async function buildActualChatBaseline(
  chatId: string,
  userId?: string,
): Promise<ActualChatBaseline> {
  const api = host();
  const chat = await api.chats.get(chatId, userId);
  if (!chat) throw new Error(`Chat ${chatId} was not found.`);
  return {
    chat,
    state: emptyState(chatId),
  };
}

export function createUnboundState(chatId: string): ChatRuntimeState {
  return emptyState(chatId);
}

export async function resolveCharacterName(
  userId: string | undefined,
  characterId: string,
): Promise<string | null> {
  try {
    const character = await host().characters?.get(characterId, userId);
    return character?.name ?? null;
  } catch {
    return null;
  }
}
