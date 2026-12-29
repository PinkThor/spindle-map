import type {
  InterceptorContextDTO,
  InterceptorDisposer,
  InterceptorResultDTO,
  LlmMessageDTO,
} from "lumiverse-spindle-types";
import {
  formatPromptContext,
  findPromptSubject,
} from "../core/promptFormat.ts";
import type { SpindleMapService } from "./service.ts";
import { host } from "./runtime.ts";

/**
 * Registers one optional suffix interceptor. The only data source is the
 * in-memory cache written by the backend service; there is deliberately no
 * await or storage call on this path.
 */
export function registerPromptInterceptor(service: SpindleMapService): InterceptorDisposer {
  const handler = async (
    messages: LlmMessageDTO[],
    context: InterceptorContextDTO,
  ): Promise<LlmMessageDTO[] | InterceptorResultDTO> => {
    const contextState = service.promptContext(context.userId, context.chatId);
    if (!contextState) return messages;
    const injections: Array<{ name: string; content: string }> = [];
    // The map block remains a strict pass-through when no world/speaker is
    // resolved.
    if (
      contextState.world &&
      !(
        context.generationType === "impersonate" &&
        !contextState.settings.trackPersona
      )
    ) {
      const speakerId =
        context.generationType === "impersonate"
          ? findPromptSubject(contextState.state, { personaId: context.personaId }) ??
            findPromptSubject(contextState.state, {
              characterId:
                context.characterId ??
                contextState.generationCharacterId ??
                contextState.fallbackCharacterId,
            })
          : findPromptSubject(contextState.state, { characterId: context.characterId }) ??
            findPromptSubject(contextState.state, {
              characterId: contextState.generationCharacterId,
            }) ??
            findPromptSubject(contextState.state, {
              characterId: contextState.fallbackCharacterId,
            });
      if (speakerId) {
        const content = formatPromptContext({
          state: contextState.state,
          variants: contextState.variants,
          world: contextState.world,
          speakerEntityId: speakerId,
          scope: contextState.settings.promptScope,
          injectMovePaths: contextState.settings.injectMovePaths === true,
          currentTurnIndex: contextState.currentTurnIndex ?? undefined,
        });
        if (content) injections.push({ name: "Spatial Map", content });
      }
    }
    if (injections.length === 0) return messages;
    return {
      messages: [
        ...messages,
        ...injections.map((entry) => ({
          role: "system" as const,
          content: entry.content,
        })),
      ],
      breakdown: injections.map((entry, index) => ({
        messageIndex: messages.length + index,
        name: entry.name,
      })),
    };
  };

  return host().registerInterceptor(handler, { priority: 900, required: false });
}
