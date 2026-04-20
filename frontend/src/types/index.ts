export interface Agent {
  id: string;
  debate_id: string;
  name: string;
  role: string;
  model_id: string;
  turn_order: number;
  is_active: boolean;
}

export interface Debate {
  id: string;
  title: string;
  topic: string;
  status: "draft" | "running" | "paused" | "ended";
  max_turns: number;
  current_turn: number;
  created_at: string;
}

export interface Message {
  id: string;
  agent_id: string;
  agent_name: string;
  agent_role: string;
  content: string;
  turn_number: number;
  isStreaming: boolean;
}

export type SSEEventType =
  | "token"
  | "turn_started"
  | "turn_complete"
  | "debate_ended"
  | "error"
  | "ping"
  | "not_started";

export interface SSEEvent {
  type: SSEEventType;
  agent_id?: string;
  agent_name?: string;
  agent_role?: string;
  token?: string;
  turn_number?: number;
  full_content?: string;
  message?: string;
}

export interface CreateDebatePayload {
  title: string;
  topic: string;
  max_turns: number;
  agents: {
    name: string;
    role: string;
    model_id: string;
    turn_order: number;
    persona?: string;
  }[];
}
