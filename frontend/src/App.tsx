import { useEffect, useState } from "react";
import axios from "axios";

function App() {
  const [status, setStatus] = useState<string>("checking...");

  useEffect(() => {
    axios
      .get("/api/health")
      .then((res) => setStatus(res.data.status))
      .catch(() => setStatus("backend unreachable"));
  }, []);

  const connected = status === "ok";

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center">
      <div className="text-center space-y-4">
        <h1 className="text-4xl font-bold tracking-tight">Council of LLMs</h1>
        <p className="text-slate-400 text-lg">Multi-Agent Debate Platform</p>
        <div className="mt-8 p-4 bg-slate-900 rounded-lg border border-slate-800">
          <p className="text-sm text-slate-500">Backend status</p>
          <p className="text-xl font-mono mt-1">
            {connected ? "connected" : status}
          </p>
        </div>
        <p className="text-slate-600 text-sm">Phase 0 — Foundation</p>
      </div>
    </div>
  );
}

export default App;
