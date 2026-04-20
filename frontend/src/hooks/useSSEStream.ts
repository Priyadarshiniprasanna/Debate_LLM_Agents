import { useEffect, useRef } from "react";
import { nanoid } from "nanoid";
import { useDebateStore } from "../store/debateStore";
import { debateApi } from "../services/debateApi";
import type { SSEEvent } from "../types";

export function useSSEStream(debateId: string | null) {
  const eventSourceRef = useRef<EventSource | null>(null);
  const addMessage = useDebateStore((s) => s.addMessage);
  const appendToken = useDebateStore((s) => s.appendToken);
  const finaliseMessage = useDebateStore((s) => s.finaliseMessage);
  const setCurrentSpeaker = useDebateStore((s) => s.setCurrentSpeaker);
  const setDebateStatus = useDebateStore((s) => s.setDebateStatus);

  useEffect(() => {
    if (!debateId) return;

    const url = debateApi.getStreamUrl(debateId);
    const es = new EventSource(url);
    eventSourceRef.current = es;

    es.onmessage = (e) => {
      let event: SSEEvent;
      try {
        event = JSON.parse(e.data);
      } catch {
        return;
      }

      switch (event.type) {
        case "turn_started": {
          if (!event.agent_id || !event.agent_name || event.turn_number == null) break;
          setCurrentSpeaker(event.agent_id);
          setDebateStatus("running");
          addMessage({
            id: nanoid(),
            agent_id: event.agent_id,
            agent_name: event.agent_name,
            agent_role: event.agent_role || "",
            content: "",
            turn_number: event.turn_number,
            isStreaming: true,
          });
          break;
        }

        case "token": {
          if (event.agent_id && event.token) {
            appendToken(event.agent_id, event.token);
          }
          break;
        }

        case "turn_complete": {
          if (event.agent_id && event.full_content != null) {
            finaliseMessage(event.agent_id, event.full_content);
          }
          setCurrentSpeaker(null);
          break;
        }

        case "debate_ended": {
          setDebateStatus("ended");
          setCurrentSpeaker(null);
          es.close();
          break;
        }

        case "error": {
          console.error("Debate stream error:", event.message);
          break;
        }

        default:
          break;
      }
    };

    es.onerror = () => {
      console.error("SSE connection error");
    };

    return () => {
      es.close();
      eventSourceRef.current = null;
    };
  }, [debateId, addMessage, appendToken, finaliseMessage, setCurrentSpeaker, setDebateStatus]);
}
