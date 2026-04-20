import { useState } from "react";
import { useDebateStore } from "../store/debateStore";
import { debateApi } from "../services/debateApi";
import type { CreateDebatePayload } from "../types";

interface Props {
  onDebateStarted: (debateId: string) => void;
}

export function DebateControls({ onDebateStarted }: Props) {
  const debateStatus = useDebateStore((s) => s.debateStatus);
  const currentDebate = useDebateStore((s) => s.currentDebate);
  const setDebate = useDebateStore((s) => s.setDebate);
  const setAgents = useDebateStore((s) => s.setAgents);
  const setDebateStatus = useDebateStore((s) => s.setDebateStatus);
  const resetDebate = useDebateStore((s) => s.resetDebate);

  const [topic, setTopic] = useState(
    "Should we use PostgreSQL or MongoDB for a real-time application?"
  );
  const [loading, setLoading] = useState(false);

  const handleStart = async () => {
    setLoading(true);
    try {
      resetDebate();

      const payload: CreateDebatePayload = {
        title: "Quick Debate",
        topic,
        max_turns: 6,
        agents: [
          {
            name: "Alex",
            role: "PostgreSQL Advocate",
            model_id: "nvidia/nemotron-3-super-120b-a12b:free",
            turn_order: 0,
            persona:
              "You strongly believe relational databases are superior for structured data.",
          },
          {
            name: "Sam",
            role: "MongoDB Advocate",
            model_id: "google/gemma-4-31b-it:free",
            turn_order: 1,
            persona:
              "You champion flexible, document-oriented databases for modern apps.",
          },
        ],
      };

      const result = await debateApi.create(payload);
      setDebate(result.debate);
      setAgents(result.agents);

      await debateApi.start(result.debate.id);
      setDebateStatus("running");
      onDebateStarted(result.debate.id);
    } catch (err) {
      console.error("Failed to start debate:", err);
      alert("Failed to start debate. Check console for errors.");
    } finally {
      setLoading(false);
    }
  };

  const handleEnd = async () => {
    if (!currentDebate) return;
    await debateApi.end(currentDebate.id);
    setDebateStatus("ended");
  };

  return (
    <div className="space-y-3">
      {debateStatus === "idle" && (
        <>
          <textarea
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            className="w-full bg-slate-900 border border-slate-700 rounded-lg p-3 text-slate-200 text-sm resize-none focus:outline-none focus:border-emerald-500"
            rows={2}
            placeholder="Enter debate topic..."
          />
          <button
            onClick={handleStart}
            disabled={loading || !topic.trim()}
            className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-700 disabled:text-slate-500 text-white font-semibold py-2 px-4 rounded-lg transition-colors"
          >
            {loading ? "Starting..." : "Start Debate"}
          </button>
        </>
      )}

      {debateStatus === "running" && (
        <button
          onClick={handleEnd}
          className="w-full bg-red-900 hover:bg-red-800 text-red-200 font-semibold py-2 px-4 rounded-lg transition-colors"
        >
          End Debate
        </button>
      )}

      {debateStatus === "ended" && (
        <button
          onClick={() => resetDebate()}
          className="w-full bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold py-2 px-4 rounded-lg transition-colors"
        >
          New Debate
        </button>
      )}
    </div>
  );
}
