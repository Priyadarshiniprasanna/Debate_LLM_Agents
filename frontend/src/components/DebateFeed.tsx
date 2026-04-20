import { useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useDebateStore } from "../store/debateStore";

export function DebateFeed() {
  const transcript = useDebateStore((s) => s.transcript);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [transcript]);

  if (transcript.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center text-slate-600">
        <p>Debate will appear here...</p>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto space-y-4 pr-2">
      <AnimatePresence>
        {transcript.map((msg) => (
          <motion.div
            key={msg.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-slate-900 rounded-lg p-4 border border-slate-800"
          >
            <div className="flex items-center gap-2 mb-2">
              <span className="text-emerald-400 font-semibold text-sm">
                {msg.agent_name}
              </span>
              <span className="text-slate-600 text-xs">·</span>
              <span className="text-slate-500 text-xs">{msg.agent_role}</span>
              <span className="text-slate-600 text-xs ml-auto">
                Turn {msg.turn_number}
              </span>
            </div>

            <p className="text-slate-200 text-sm leading-relaxed whitespace-pre-wrap">
              {msg.content}
              {msg.isStreaming && (
                <motion.span
                  className="inline-block w-0.5 h-4 bg-emerald-400 ml-0.5 align-middle"
                  animate={{ opacity: [1, 0, 1] }}
                  transition={{ duration: 0.8, repeat: Infinity }}
                />
              )}
            </p>
          </motion.div>
        ))}
      </AnimatePresence>
      <div ref={bottomRef} />
    </div>
  );
}
