import { useEffect, useState } from "react";
import type { AgentRunSnapshot } from "../types/agent";
import { agentRunCoordinator } from "../services/agentRunCoordinator";

export const useAgentRun = (conversationId: string): AgentRunSnapshot | undefined => {
  const [snapshot, setSnapshot] = useState<AgentRunSnapshot | undefined>(() => agentRunCoordinator.getSnapshot(conversationId));

  useEffect(() => agentRunCoordinator.subscribe(conversationId, setSnapshot), [conversationId]);

  return snapshot;
};
