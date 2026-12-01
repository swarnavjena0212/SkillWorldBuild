"use client";

import { useState } from "react";
import { Check, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";

const KEY = "skillsprint-demo-script";

const STEPS = [
  { t: "Landing page", d: "Show the home growing from a tent to a family home as you learn." },
  { t: "Compare the three players", d: "Same rules, different habits: rank, home and event damage change with consistency." },
  { t: "Play as Alex, open Home", d: "The house is the centrepiece; point out the streak and today's challenge." },
  { t: "Solve one SQL challenge", d: "Get one check wrong first, then fix it. XP and resources arrive." },
  { t: "Ask the mentor why Alex struggles", d: "It names the exact LEFT JOIN mistake and cites its sources." },
  { t: "Try voice (if configured)", d: "Ask out loud, then interrupt it mid-answer." },
  { t: "Show privacy controls", d: "Inspect what the mentor knows, pause tracking or clear it." },
  { t: "Switch to Jordan", d: "Wooden hut, storm damage, and a one-minute recovery challenge to repair it." },
];

function readDone(): number[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]");
  } catch {
    return [];
  }
}

/** A short presenter checklist. Progress is remembered on this device only. */
export function DemoScript() {
  const [done, setDone] = useState<number[]>(() => (typeof window === "undefined" ? [] : readDone()));
  const save = (next: number[]) => {
    setDone(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* storage unavailable: keep in memory */
    }
  };
  const toggle = (i: number) => save(done.includes(i) ? done.filter((x) => x !== i) : [...done, i]);

  return (
    <section className="rounded-[28px] border border-white/10 bg-white/[0.04] p-5" aria-labelledby="script-title">
      <div className="flex items-center justify-between">
        <div>
          <h2 id="script-title" className="text-lg font-semibold">5-minute demo script</h2>
          <p className="text-sm text-white/50">
            {done.length} of {STEPS.length} done
          </p>
        </div>
        {done.length > 0 && (
          <button onClick={() => save([])} className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-white/60 hover:bg-white/10 hover:text-white">
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </button>
        )}
      </div>
      <ol className="mt-4 space-y-1.5">
        {STEPS.map((s, i) => {
          const on = done.includes(i);
          return (
            <li key={s.t}>
              <button onClick={() => toggle(i)} className="flex w-full gap-3 rounded-xl p-2 text-left hover:bg-white/5" aria-pressed={on}>
                <span className={cn("mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md border text-[11px] font-bold", on ? "border-emerald-400 bg-emerald-400 text-night-950" : "border-white/25 text-white/50")}>{on ? <Check className="h-3.5 w-3.5" /> : i + 1}</span>
                <span>
                  <span className={cn("block text-sm font-semibold", on && "text-white/50 line-through")}>{s.t}</span>
                  <span className="block text-xs text-white/50">{s.d}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
