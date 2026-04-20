import { useState } from "react";
import { useDebateStore } from "./store/debateStore";
import { useSSEStream } from "./hooks/useSSEStream";
import { AgentCard } from "./components/AgentCard";
import { DebateFeed } from "./components/DebateFeed";
import { DebateControls } from "./components/DebateControls";

function App() {
  const [activeDebateId, setActiveDebateId] = useState<string | null>(null);
  const agents = useDebateStore((s) => s.agents);
  const debateStatus = useDebateStore((s) => s.debateStatus);
  const currentDebate = useDebateStore((s) => s.currentDebate);

  useSSEStream(activeDebateId);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <header className="border-b border-slate-800 px-6 py-4 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Council of LLMs</h1>
          <p className="text-slate-500 text-xs mt-0.5">
            {currentDebate?.topic || "Multi-Agent Debate Platform"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div
            className={`w-2 h-2 rounded-full ${
              debateStatus === "running"
                ? "bg-emerald-400 animate-pulse"
                : debateStatus === "ended"
                ? "bg-slate-600"
                : "bg-slate-700"
            }`}
          />
          <span className="text-slate-500 text-xs capitalize">{debateStatus}</span>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        <aside className="w-64 border-r border-slate-800 p-4 flex flex-col gap-4">
          <div>
            <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">
              Controls
            </h2>
            <DebateControls onDebateStarted={setActiveDebateId} />
          </div>

          {agents.length > 0 && (
            <div>
              <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">
                Agents
              </h2>
              <div className="space-y-2">
                {agents.map((agent) => (
                  <AgentCard key={agent.id} agent={agent} />
                ))}
              </div>
            </div>
          )}
        </aside>

        <main className="flex-1 p-6 flex flex-col overflow-hidden">
          <DebateFeed />
        </main>
      </div>
    </div>
  );
}

export default App;
