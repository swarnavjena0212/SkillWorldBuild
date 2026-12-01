"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Check,
  FolderKanban,
  House,
  LayoutDashboard,
  Loader2,
  MessageCircleHeart,
  Mic,
  Palette,
  ShieldHalf,
  Swords,
  Trophy,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { Avatar } from "@/components/shared/Avatar";
import { PERSONAS } from "@/data/mock-user";
import { playAsPersona } from "@/lib/session";
import { useGameStore } from "@/store/game-store";
import { useUi } from "@/store/ui-store";
import type { PersonaId } from "@/types/state";
import { cn } from "@/lib/utils";

export interface Feature {
  id: string;
  title: string;
  href: string;
  icon: LucideIcon;
  try: string;
  /** What looks different for each demo player. */
  notice?: Partial<Record<PersonaId, string>>;
  needs?: "backend" | "voice";
}

export const FEATURES: Feature[] = [
  { id: "home", title: "Home dashboard", href: "/dashboard", icon: LayoutDashboard, try: "The home is the centrepiece: level, streak, today's challenge and XP trend.", notice: { consistent: "A finished family home and a long streak.", moderate: "A brick house with an upgrade almost ready.", inconsistent: "A wooden hut and a prompt to come back." } },
  { id: "world", title: "My World", href: "/world", icon: House, try: "Spend earned resources to build the next part of the house.", notice: { inconsistent: "Repair storm damage with a one-minute recovery challenge." } },
  { id: "practice", title: "Practice Arena", href: "/practice", icon: Swords, try: "Solve a SQL challenge, use a hint, and watch XP and resources arrive." },
  { id: "mentor", title: "AI Mentor (text)", href: "/mentor", icon: MessageCircleHeart, try: "Ask \"Why am I struggling with this topic?\" The answer uses this player's real mistakes and cites sources.", needs: "backend", notice: { moderate: "Alex keeps missing LEFT JOIN's unmatched rows; the mentor says so.", inconsistent: "Jordan gets habit-building advice first." } },
  { id: "voice", title: "AI Mentor (voice)", href: "/mentor#voice", icon: Mic, try: "Press the mic and ask \"How will SQL help me in a real job?\" Press it again while it answers to interrupt.", needs: "voice" },
  { id: "leagues", title: "Leagues", href: "/leagues", icon: Trophy, try: "Weekly standings, promotion and relegation zones and rivals.", notice: { consistent: "#1 in Diamond.", moderate: "Mid-table in Gold.", inconsistent: "Bottom of Bronze." } },
  { id: "events", title: "Defence & Events", href: "/calamities", icon: ShieldHalf, try: "This week's event forecast and how consistency lowers its impact." },
  { id: "projects", title: "Projects", href: "/projects", icon: FolderKanban, try: "Real business projects that unlock as SQL paths are completed." },
  { id: "profile", title: "SkillProof profile", href: "/profile", icon: UserRound, try: "Verified skills, projects and a shareable portfolio." },
  { id: "avatar", title: "Avatar studio", href: "/avatar?edit=1", icon: Palette, try: "Design an avatar, or upload a photo to match features side by side. Photos are never stored." },
];

export function FeatureLauncher({ voiceLive, backendLive }: { voiceLive: boolean | null; backendLive: boolean | null }) {
  const router = useRouter();
  const toast = useUi((u) => u.toast);
  const auth = useGameStore((s) => s.auth);
  const [persona, setPersona] = useState<PersonaId>(auth.isDemo && auth.persona ? auth.persona : "moderate");
  const [opening, setOpening] = useState<string | null>(null);
  // Reuse the session only if it can reach everything: a browser-only session made while the backend
  // was down is replaced by a server one once the backend is back.
  const current = auth.status === "authenticated" && auth.isDemo && auth.persona === persona && (backendLive === false || auth.mode === "server");

  async function open(f: Feature) {
    setOpening(f.id);
    try {
      if (!current) await playAsPersona(persona);
      router.push(f.href);
    } catch (e) {
      toast({ tone: "warning", title: "Couldn't start the demo player", body: e instanceof Error ? e.message : undefined });
      setOpening(null);
    }
  }

  return (
    <section aria-labelledby="launch-title">
      <h2 id="launch-title" className="text-lg font-semibold">
        <span className="mr-2 inline-grid h-6 w-6 place-items-center rounded-full bg-violet-500 text-xs font-bold">1</span>
        Pick a demo player
      </h2>
      <div className="mt-3 grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Demo player">
        {PERSONAS.map((p) => (
          <button
            key={p.id}
            role="radio"
            aria-checked={persona === p.id}
            onClick={() => setPersona(p.id)}
            className={cn("flex items-center gap-3 rounded-2xl border p-3 text-left transition", persona === p.id ? "border-violet-400 bg-violet-500/15" : "border-white/10 bg-white/[0.04] hover:border-white/25")}
          >
            <Avatar id={p.avatar} size={40} />
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{p.name}</span>
              <span className="block truncate text-xs text-white/55">{p.habit}</span>
            </span>
            {persona === p.id && <Check className="h-4 w-4 text-violet-300" />}
          </button>
        ))}
      </div>
      {current && <p className="mt-2 text-xs text-emerald-300">You&apos;re already signed in as this player, so features open straight away.</p>}

      <h2 className="mt-8 text-lg font-semibold">
        <span className="mr-2 inline-grid h-6 w-6 place-items-center rounded-full bg-violet-500 text-xs font-bold">2</span>
        Open any feature
      </h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {FEATURES.map((f) => {
          const unavailable = (f.needs === "voice" && voiceLive === false) || (f.needs && backendLive === false);
          const note = f.notice?.[persona];
          return (
            <button
              key={f.id}
              onClick={() => open(f)}
              disabled={!!opening}
              className="group flex flex-col rounded-2xl border border-white/10 bg-white/[0.04] p-4 text-left transition hover:-translate-y-0.5 hover:border-violet-400/60 hover:bg-white/[0.07] disabled:opacity-60"
            >
              <span className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-violet-500/20 text-violet-200 group-hover:bg-violet-500 group-hover:text-white">
                  {opening === f.id ? <Loader2 className="h-5 w-5 animate-spin" /> : <f.icon className="h-5 w-5" />}
                </span>
                <span className="flex-1 font-semibold">{f.title}</span>
                <ArrowUpRight className="h-4 w-4 text-white/40 group-hover:text-white" />
              </span>
              <span className="mt-2 text-sm text-white/60">{f.try}</span>
              {note && <span className="mt-2 rounded-lg bg-white/5 px-2 py-1 text-xs text-white/70">For this player: {note}</span>}
              {unavailable && (
                <span className="mt-2 text-xs font-semibold text-amber-200">
                  {f.needs === "voice" && backendLive !== false ? "Voice isn't configured on this server; you'll see an explanation and text chat." : "Needs the backend, which isn't running."}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}
