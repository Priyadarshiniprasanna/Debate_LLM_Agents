import { motion } from "framer-motion";
import type { Agent } from "../types";
import { useDebateStore } from "../store/debateStore";

interface Props {
  agent: Agent;
}

export function AgentCard({ agent }: Props) {
  const currentSpeaker = useDebateStore((s) => s.currentSpeaker);
  const isSpeaking = currentSpeaker === agent.id;

  return (
    <motion.div
      className={`relative p-4 rounded-lg border transition-colors duration-300 ${
        isSpeaking
          ? "border-emerald-500 bg-slate-800"
          : "border-slate-700 bg-slate-900"
      }`}
      animate={isSpeaking ? { scale: [1, 1.02, 1] } : { scale: 1 }}
      transition={isSpeaking ? { duration: 1.5, repeat: Infinity } : {}}
    >
      {isSpeaking && (
        <motion.div
          className="absolute inset-0 rounded-lg border border-emerald-500 opacity-50 pointer-events-none"
          animate={{ opacity: [0.2, 0.6, 0.2] }}
          transition={{ duration: 1.5, repeat: Infinity }}
        />
      )}

      <div className="relative">
        <div className="flex items-center gap-2 mb-1">
          <div
            className={`w-2 h-2 rounded-full ${
              isSpeaking ? "bg-emerald-400" : "bg-slate-600"
            }`}
          />
          <span className="font-semibold text-slate-100 text-sm">
            {agent.name}
          </span>
        </div>
        <p className="text-slate-400 text-xs">{agent.role}</p>
        <p className="text-slate-600 text-xs mt-1 font-mono">
          {agent.model_id.split("/")[1] || agent.model_id}
        </p>
      </div>
    </motion.div>
  );
}
