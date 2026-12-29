import type {
  ChatForkedPayloadDTO,
  ChatMessageDTO,
  GenerationEndedPayloadDTO,
  GenerationStartedPayloadDTO,
  MessageSwipedPayloadDTO,
  SwipeEditedPayloadDTO,
} from "lumiverse-spindle-types";
import type { SpindleMapService } from "./service.ts";
import { host } from "./runtime.ts";

interface EditedPayload {
  chatId?: string;
  message?: Pick<ChatMessageDTO, "id" | "swipe_id"> & {
    content?: string;
    metadata?: Record<string, unknown>;
    extra?: Record<string, unknown>;
  };
}

interface DeletedPayload {
  chatId?: string;
  messageId?: string;
}

function lumiScribePhaseOf(message: any): string | undefined {
  const meta =
    message?.metadata?.lumi_scribe ?? message?.extra?.spindle_metadata?.lumi_scribe;
  return typeof meta?.phase === "string" ? meta.phase : undefined;
}

function isNonFinalLumiScribeMessage(message: any): boolean {
  const phase = lumiScribePhaseOf(message);
  return phase !== undefined && phase !== "final";
}

/**
 * Phase 1 event bridge: local journal maintenance only. No method in this file
 * may call a model or embeddings provider.
 */
export function wireEventBridge(service: SpindleMapService): void {
  const api = host();

  api.on("GENERATION_ENDED", (payload: GenerationEndedPayloadDTO, userId?: string) => {
    void (async () => {
      // Lumi Scribe ends the host generation before Story Data repair and
      // Polish; its final MESSAGE_EDITED (phase "final") drives the decision run.
      if ((payload as any).extensionId === "lumi_scribe") return;
      // The host does not populate extensionId on GENERATION_ENDED, so detect
      // Lumi Scribe messages by their phase metadata instead.
      try {
        if (payload.chatId) {
          const messages = await api.chat.getMessages(payload.chatId);
          const target =
            messages.find((m) => m.id === payload.messageId) ??
            messages[messages.length - 1];
          if (isNonFinalLumiScribeMessage(target)) return;
        }
      } catch {
        // If metadata lookup fails, fall through to the normal path.
      }
      await service.handleGenerationEnded(userId, {
        chatId: payload.chatId,
        messageId: payload.messageId,
        error: payload.error,
        generationType: payload.generationType,
      });
    })();
  });

  api.on("GENERATION_STARTED", (payload: GenerationStartedPayloadDTO, userId?: string) => {
    if (payload.chatId && payload.characterId) {
      service.recordGenerationTarget(userId, payload.chatId, payload.characterId);
    }
  });

  api.on("MESSAGE_SWIPED", (payload: MessageSwipedPayloadDTO, userId?: string) => {
    if (isNonFinalLumiScribeMessage(payload.message)) return;
    if (payload.action === "updated") {
      void service.handleMessageEdited(userId, payload.chatId, {
        id: payload.message.id,
        swipe_id: payload.swipeId,
      });
      return;
    }
    // navigated / deleted / added all change the active message/swipe spine.
    void service.handleSwipeChanged(userId, payload.chatId);
  });

  api.on("SWIPE_EDITED", (payload: SwipeEditedPayloadDTO, userId?: string) => {
    if (isNonFinalLumiScribeMessage((payload as any).message)) return;
    void service.handleSwipeChanged(userId, payload.chatId);
  });

  api.on("MESSAGE_EDITED", (payload: unknown, userId?: string) => {
    const data = payload as EditedPayload | null;
    if (!data?.chatId || !data.message?.id) return;
    const phase = lumiScribePhaseOf(data.message);
    if (phase !== undefined && phase !== "final") return;
    void service.handleMessageEdited(userId, data.chatId, {
      id: data.message.id,
      swipe_id: data.message.swipe_id,
    });
    if (phase === "final") {
      // Settled Lumi Scribe reply (normal or copied swipe target): route it
      // now that repair + Polish have finished.
      void service.handleGenerationEnded(userId, {
        chatId: data.chatId,
        messageId: data.message.id,
        generationType: "normal",
      });
      return;
    }
  });

  api.on("MESSAGE_DELETED", (payload: unknown, userId?: string) => {
    const data = payload as DeletedPayload | null;
    if (!data?.chatId) return;
    void service.handleSwipeChanged(userId, data.chatId);
  });

  api.on("CHAT_FORKED", (payload: ChatForkedPayloadDTO, userId?: string) => {
    void service.handleChatForked(userId, payload);
  });

  // Keep the prompt-interceptor cache warm for real chats. The frontend also
  // asks for state, but background messages and sessions created while the
  // map tab is not open must still be ready for the next generation.
  api.on("CHAT_SWITCHED", (payload: unknown, userId?: string) => {
    const data = payload as { chatId?: string | null } | null;
    if (data?.chatId) {
      void service.warmChatSession(userId, data.chatId);
    }
  });

  api.on("CHAT_CREATED", (payload: unknown, userId?: string) => {
    const data = payload as { id?: string; chat?: { id?: string } } | null;
    const chatId = data?.id ?? data?.chat?.id;
    if (chatId) void service.warmChatSession(userId, chatId);
  });

  api.on("CHAT_CHANGED", (payload: unknown, userId?: string) => {
    const data = payload as { chatId?: string | null } | null;
    if (data?.chatId) void service.warmChatSession(userId, data.chatId);
  });

  api.on("MESSAGE_SENT", (payload: unknown, userId?: string) => {
    const data = payload as { chatId?: string } | null;
    if (data?.chatId) {
      void service.warmChatSession(userId, data.chatId);
    }
  });

  api.on("CHAT_DELETED", (payload: unknown, userId?: string) => {
    const data = payload as { id?: string; chatId?: string } | null;
    const chatId = data?.id ?? data?.chatId;
    if (chatId) void service.handleChatDeleted(userId, chatId);
  });

  api.on("USER_LOGGED_OUT", (_payload, userId?: string) => {
    if (userId) service.setLastUser(userId);
  });
}
