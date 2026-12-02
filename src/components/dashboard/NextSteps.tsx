"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Award, Brain, Map, Target, Zap } from "lucide-react";
import { api, backendHealth } from "@/lib/api";
import { TIER_LABEL, type Battle, type Recommendation, type SkillLevel } from "@/lib/eco";
import { useGameStore } from "@/store/game-store";

interface HomeNext {
  today: Recommendation | null;
  goal: { label: string } | null;
  roadmap: { current_stage: string | null; next_action: { label: string; href: string | null; reason: string } | null; summary: { stages_completed: number; stages_total: number } } | null;
  next_mission: { mission_id: string; title: string; difficulty: string; minutes: number } | null;
  battle: Battle | null;
  skillproof: { skills: SkillLevel[]; recent: { title: string }[] };
  insight: { text: string } | null;
}

/** "What should I do next?" One focused recommendation plus compact links into the journey. */
export function NextSteps() {
  const mode = useGameStore((s) => s.auth.mode);
  const [d, setD] = useState<HomeNext | null>(null);
  useEffect(() => {
    if (mode !== "server") return;
    backendHealth().then((h) => {
      if (h) api<HomeNext>("/api/home/next").then(setD).catch(() => undefined);
    });
  }, [mode]);
  if (!d) return null;
  const sql = d.skillproof.skills.find((s) => s.id === "sql");
  const tiles = [
    d.roadmap
      ? { icon: Map, label: d.goal?.label ?? "Your roadmap", value: d.roadmap.current_stage ?? "All stages complete", sub: `${d.roadmap.summary.stages_completed}/${d.roadmap.summary.stages_total} stages`, href: "/roadmap" }
      : { icon: Map, label: "Career roadmap", value: "Set your goal", sub: "Get a personalised path", href: "/roadmap" },
    d.next_mission && { icon: Target, label: "Next mission", value: d.next_mission.title, sub: `${d.next_mission.difficulty} · ~${d.next_mission.minutes} min`, href: `/missions/${d.next_mission.mission_id}` },
    d.battle && { icon: Zap, label: d.battle.status === "active" ? "Battle live now" : "Upcoming battle", value: d.battle.title, sub: d.battle.registered ? "You're registered" : `${d.battle.participants} registered`, href: d.battle.status === "active" ? `/battles/${d.battle.id}` : "/battles" },
    sql && { icon: Award, label: "SkillProof · SQL", value: TIER_LABEL[sql.tier], sub: d.skillproof.recent.length ? `Latest: ${d.skillproof.recent[d.skillproof.recent.length - 1].title}` : `Level ${sql.level}/100`, href: "/skillproof" },
  ].filter(Boolean) as { icon: typeof Map; label: string; value: string; sub: string; href: string }[];
  return (
    <section className="rounded-[28px] bg-white p-5 shadow-soft sm:p-6" aria-labelledby="next-title">
      <h2 id="next-title" className="font-display text-xl font-semibold">
        What should I do next?
      </h2>
      {d.today && (
        <Link href={d.today.action_href} className="group mt-3 flex items-center gap-4 rounded-2xl bg-gradient-to-r from-violet-600 to-violet-500 p-4 text-white">
          <span className="min-w-0 flex-1">
            <span className="text-xs font-bold uppercase tracking-wider text-white/70">Recommended today</span>
            <span className="block font-display text-lg font-semibold">{d.today.title}</span>
            <span className="line-clamp-2 block text-sm text-white/80">{d.today.reason}</span>
          </span>
          <ArrowRight className="h-5 w-5 shrink-0 transition group-hover:translate-x-1" />
        </Link>
      )}
      <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map((t) => (
          <Link key={t.label} href={t.href} className="rounded-2xl border border-line p-3 transition hover:border-violet-300 hover:bg-violet-50/40">
            <t.icon className="h-5 w-5 text-violet-600" />
            <p className="mt-1.5 text-xs font-semibold text-muted">{t.label}</p>
            <p className="line-clamp-1 font-semibold">{t.value}</p>
            <p className="line-clamp-1 text-xs text-muted">{t.sub}</p>
          </Link>
        ))}
      </div>
      {d.insight && (
        <Link href="/mentor" className="mt-3 flex items-start gap-2 rounded-2xl bg-surface p-3 text-sm hover:bg-violet-50">
          <Brain className="mt-0.5 h-4 w-4 shrink-0 text-violet-600" />
          <span>
            <b>Learning Twin: </b>
            {d.insight.text}
          </span>
        </Link>
      )}
    </section>
  );
}
