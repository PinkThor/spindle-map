import type {
  DecisionConnectionProfileDTO,
  DecisionEvaluationInput,
  DecisionQuestion,
  DecisionResult,
  SpindleDecisionsAPI,
} from "lumiverse-spindle-types";
import { host } from "../runtime.ts";

export interface DecisionAdapterStatus {
  available: boolean;
  reason: string;
}

export function decisionAdapterStatus(): DecisionAdapterStatus {
  const api = host();
  if (!(api.host.capabilities["decisions-v1"] > 0)) {
    return {
      available: false,
      reason: "This Lumiverse host does not advertise decisions-v1.",
    };
  }
  if (!api.decisions) {
    return { available: false, reason: "The decisions permission is not granted." };
  }
  return { available: true, reason: "Decision API is available." };
}

export async function listDecisionConnections(userId: string): Promise<DecisionConnectionProfileDTO[]> {
  if (!decisionAdapterStatus().available) return [];
  const decisions: SpindleDecisionsAPI = host().decisions;
  return decisions.listConnections({ userId });
}

export async function evaluateDecision(
  userId: string,
  connectionId: string,
  state: DecisionEvaluationInput["state"],
  questions: Record<string, DecisionQuestion>,
  signal?: AbortSignal,
): Promise<DecisionResult> {
  const api = host();
  if (!decisionAdapterStatus().available) {
    throw new Error(decisionAdapterStatus().reason);
  }
  return api.decisions.evaluate(
    {
      connection_id: connectionId,
      state,
      questions,
      userId,
    },
    signal ? { signal } : undefined,
  );
}
