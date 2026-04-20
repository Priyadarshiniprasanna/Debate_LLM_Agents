import { create } from "zustand";
import type { Agent, Debate, Message } from "../types";

type DebateStatus = "idle" | "running" | "paused" | "ended";

interface DebateStore {
  currentDebate: Debate | null;
  agents: Agent[];
  transcript: Message[];
  currentSpeaker: string | null;
  debateStatus: DebateStatus;

  setDebate: (debate: Debate) => void;
  setAgents: (agents: Agent[]) => void;
  setDebateStatus: (status: DebateStatus) => void;
  setCurrentSpeaker: (agentId: string | null) => void;
  addMessage: (message: Message) => void;
  appendToken: (agentId: string, token: string) => void;
  finaliseMessage: (agentId: string, fullContent: string) => void;
  resetDebate: () => void;
}

export const useDebateStore = create<DebateStore>((set) => ({
  currentDebate: null,
  agents: [],
  transcript: [],
  currentSpeaker: null,
  debateStatus: "idle",

  setDebate: (debate) => set({ currentDebate: debate }),
  setAgents: (agents) => set({ agents }),
  setDebateStatus: (status) => set({ debateStatus: status }),
  setCurrentSpeaker: (agentId) => set({ currentSpeaker: agentId }),

  addMessage: (message) =>
    set((state) => ({ transcript: [...state.transcript, message] })),

  appendToken: (agentId, token) =>
    set((state) => {
      const transcript = [...state.transcript];
      const lastMsg = transcript[transcript.length - 1];
      if (lastMsg && lastMsg.agent_id === agentId && lastMsg.isStreaming) {
        transcript[transcript.length - 1] = {
          ...lastMsg,
          content: lastMsg.content + token,
        };
      }
      return { transcript };
    }),

  finaliseMessage: (agentId, fullContent) =>
    set((state) => {
      const transcript = [...state.transcript];
      const lastMsg = transcript[transcript.length - 1];
      if (lastMsg && lastMsg.agent_id === agentId) {
        transcript[transcript.length - 1] = {
          ...lastMsg,
          content: fullContent,
          isStreaming: false,
        };
      }
      return { transcript };
    }),

  resetDebate: () =>
    set({
      currentDebate: null,
      agents: [],
      transcript: [],
      currentSpeaker: null,
      debateStatus: "idle",
    }),
}));
