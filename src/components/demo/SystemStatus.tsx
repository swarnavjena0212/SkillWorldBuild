"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, CircleDashed, Loader2, RefreshCw, XCircle } from "lucide-react";
import { backendHealth, type Health } from "@/lib/api";
import { cn } from "@/lib/utils";

type Level = "live" | "fallback" | "off";
interface Row {
  label: string;
  level: Level;
  detail: string;
}

function rows(h: Health | null): Row[] {
  if (!h)
    return [
      { label: "SkillSprint backend", level: "off", detail: "Not reachable. Accounts, the mentor and voice need it; the game still works in the browser." },
    ];
  const ai = h.llm.startsWith("claude");
  const voice = h.voice === "gnani";
  const semantic = !h.embeddings.toLowerCase().includes("hash");
  const pg = h.database.startsWith("postgres");
  const avatar = h.avatar_generation === "configured";
  return [
    { label: "SkillSprint backend", level: "live", detail: "Accounts, learning history and the mentor are served from the API." },
    { label: "AI mentor", level: ai ? "live" : "fallback", detail: ai ? `Answers written by ${h.llm}.` : "Offline mode: answers are assembled from the knowledge base and labelled as not AI-generated." },
    { label: "Knowledge search", level: semantic ? "live" : "fallback", detail: semantic ? `Semantic search (${h.embeddings}).` : "Keyword-based development embedder; works, but not true semantic search." },
    { label: "Voice (Gnani)", level: voice ? "live" : "off", detail: voice ? "Speech recognition and mentor voice are available." : "No Gnani key configured: voice chat is hidden and text chat is used." },
    { label: "Photo-to-avatar", level: avatar ? "live" : "fallback", detail: avatar ? "An image service turns photos into illustrations." : "Photos aren't processed; learners design their avatar with the photo beside them." },
    { label: "Database", level: pg ? "live" : "fallback", detail: pg ? "PostgreSQL with pgvector." : "SQLite for local development." },
  ];
}

const ICON = {
  live: <CheckCircle2 className="h-4 w-4 text-emerald-400" />,
  fallback: <CircleDashed className="h-4 w-4 text-amber-300" />,
  off: <XCircle className="h-4 w-4 text-white/40" />,
};
const LABEL = { live: "Live", fallback: "Fallback", off: "Off" };

/** Honest, live view of which services this demo is running with. */
export function SystemStatus() {
  const [health, setHealth] = useState<Health | null | undefined>(undefined);
  const load = () => {
    setHealth(undefined);
    void backendHealth(true).then(setHealth);
  };
  useEffect(() => {
    void backendHealth(true).then(setHealth);
  }, []);

  return (
    <section className="rounded-[28px] border border-white/10 bg-white/[0.04] p-5" aria-labelledby="status-title">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 id="status-title" className="text-lg font-semibold">What&apos;s running right now</h2>
          <p className="text-sm text-white/50">Checked live against this server. Nothing here is faked.</p>
        </div>
        <button onClick={load} className="grid h-9 w-9 place-items-center rounded-xl text-white/60 hover:bg-white/10 hover:text-white" aria-label="Recheck services">
          {health === undefined ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
        </button>
      </div>
      {health !== undefined && (
        <ul className="mt-4 space-y-2.5">
          {rows(health).map((r) => (
            <li key={r.label} className="flex gap-3">
              <span className="mt-0.5">{ICON[r.level]}</span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2 text-sm font-semibold">
                  {r.label}
                  <span className={cn("rounded-full px-1.5 py-px text-[10px] font-bold uppercase tracking-wider", r.level === "live" ? "bg-emerald-400/15 text-emerald-300" : r.level === "fallback" ? "bg-amber-300/15 text-amber-200" : "bg-white/10 text-white/50")}>{LABEL[r.level]}</span>
                </span>
                <span className="block text-xs text-white/50">{r.detail}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
