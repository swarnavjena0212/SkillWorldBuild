"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { CheckCircle2, Flag, Loader2, Lock, ShieldCheck, Swords, Trophy, Users } from "lucide-react";
import { Panel } from "@/components/shared/ui";
import { ServerGate } from "@/components/eco/ServerGate";
import { ArenaPanel, ArenaStage, ArenaTitle, CountdownBlock, LiveDot, cut, fmtArena } from "@/components/arena/Arena";
import { api, ApiError } from "@/lib/api";
import type { Battle } from "@/lib/eco";
import { useGameStore } from "@/store/game-store";
import { useUi } from "@/store/ui-store";
import { TIER_MAP } from "@/data/mock-leagues";
import { cn } from "@/lib/utils";

interface Listing {
  server_time: string;
  rules: string[];
  active: Battle[];
  upcoming: Battle[];
  completed: Battle[];
}

const CATEGORY: Record<string, string> = { sql: "SQL", "data-analytics": "Data Analytics", python: "Python", "ai-engineering": "AI Engineering" };
const DIFF_TONE: Record<string, string> = { Easy: "text-emerald-300", Medium: "text-amber-300", Hard: "text-rose-300", Mixed: "text-sky-200" };

/** "Now" on the server's clock, ticking every second, so a wrong device clock can't mislead. */
function useServerNow(serverTime: string | undefined) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    if (!serverTime) return;
    const offset = new Date(serverTime).getTime() - Date.now();
    const tick = () => setNow(Date.now() + offset);
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [serverTime]);
  return now;
}

const secs = (iso: string, now: number) => Math.max(0, Math.round((new Date(iso).getTime() - now) / 1000));
const time = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

function Action({ b, onRegister, big }: { b: Battle; onRegister: (b: Battle) => void; big?: boolean }) {
  const base = cn("inline-flex items-center justify-center gap-2 font-black uppercase tracking-wider transition", big ? "h-12 px-7 text-sm" : "h-10 px-4 text-xs");
  if (b.status === "announced") return <span className={cn(base, "bg-white/10 text-white/60")} style={cut(10)}><Lock className="h-4 w-4" /> Opens with the module</span>;
  if (b.registered || b.status === "completed")
    return (
      <Link href={`/battles/${b.id}`} className={cn(base, b.status === "active" ? "bg-gold-400 text-night-950 hover:bg-gold-300" : "bg-white/15 text-white hover:bg-white/25")} style={cut(10)}>
        {b.status === "active" ? <><Swords className="h-4 w-4" /> Enter the arena</> : b.status === "completed" ? "View results" : <><CheckCircle2 className="h-4 w-4" /> Registered</>}
      </Link>
    );
  return <button onClick={() => onRegister(b)} className={cn(base, "bg-gold-400 text-night-950 hover:bg-gold-300")} style={cut(10)}>Register{big && " now"}</button>;
}

function Prizes({ b }: { b: Battle }) {
  const tiers = [
    { key: "top10pct", label: "Top 10%", h: "h-16", tone: "from-slate-300/30" },
    { key: "winner", label: "Winner", h: "h-24", tone: "from-gold-400/40" },
    { key: "finisher", label: "Finishers", h: "h-12", tone: "from-sky-400/25" },
  ];
  return (
    <div className="flex items-end gap-2">
      {tiers.map((t) => (
        <div key={t.key} className="flex w-24 flex-col items-center sm:w-28">
          {t.key === "winner" && <Trophy className="mb-1 h-6 w-6 fill-gold-400/40 text-gold-300" />}
          <span className="font-display text-lg font-black tabular-nums">+{b.rewards[t.key]?.xp ?? 0}</span>
          <span className="text-[10px] font-bold uppercase tracking-wider text-sky-100/60">XP</span>
          <div className={cn("mt-1 grid w-full place-items-center bg-gradient-to-t to-transparent ring-1 ring-white/10", t.h, t.tone)} style={cut(8)}>
            <span className="text-[11px] font-black uppercase tracking-wider">{t.label}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

function Featured({ b, now, onRegister }: { b: Battle; now: number | null; onRegister: (b: Battle) => void }) {
  return (
    <div className="relative overflow-hidden bg-[linear-gradient(120deg,rgba(37,99,235,.35),rgba(124,58,237,.25)_60%,rgba(225,29,72,.25))] p-5 ring-1 ring-sky-300/30 sm:p-7" style={cut(20)}>
      <div className="flex flex-col gap-6 lg:flex-row lg:items-center">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
            <LiveDot label="Live now" />
            <span className="rounded-full bg-white/10 px-2.5 py-0.5">{CATEGORY[b.category] ?? b.category}</span>
            <span className={cn("rounded-full bg-white/10 px-2.5 py-0.5", DIFF_TONE[b.difficulty])}>{b.difficulty}</span>
          </div>
          <h3 className="mt-3 font-display text-3xl font-black uppercase italic leading-none tracking-wide sm:text-5xl">{b.title}</h3>
          <p className="mt-2 max-w-xl text-sky-100/80">{b.description}</p>
          <div className="mt-5 flex flex-wrap items-end gap-6">
            {now !== null && <CountdownBlock label="Battle ends in" value={fmtArena(secs(b.ends_at, now))} />}
            <CountdownBlock label="Players" value={String(b.participants)} />
            <div className="pb-1"><Action b={b} onRegister={onRegister} big /></div>
          </div>
          {b.participants === 0 && <p className="mt-3 text-sm font-semibold text-gold-200">Nobody has entered yet. Be the first name on the board.</p>}
        </div>
        <div className="flex flex-col items-center gap-2">
          <p className="text-[11px] font-black uppercase tracking-[0.2em] text-gold-200">Prize pool</p>
          <Prizes b={b} />
        </div>
      </div>
    </div>
  );
}

function ScheduleRow({ b, now, onRegister }: { b: Battle; now: number | null; onRegister: (b: Battle) => void }) {
  const s = new Date(b.starts_at);
  return (
    <li className="flex flex-col gap-3 bg-white/[0.06] p-3 ring-1 ring-sky-300/15 sm:flex-row sm:items-center sm:gap-4" style={cut(12)}>
      <div className="flex items-center gap-3 sm:contents">
        <div className="grid w-16 shrink-0 place-items-center bg-night-950/80 py-2 text-center ring-1 ring-white/10" style={cut(8)}>
          <span className="text-[10px] font-black uppercase tracking-wider text-sky-200/70">{s.toLocaleDateString([], { weekday: "short" })}</span>
          <span className="font-display text-2xl font-black leading-none">{s.getDate()}</span>
          <span className="text-[10px] font-bold uppercase text-sky-200/70">{s.toLocaleDateString([], { month: "short" })}</span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-lg font-black uppercase italic tracking-wide">{b.title}</p>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs font-semibold text-sky-100/70">
            <span>{time(b.starts_at)} – {time(b.ends_at)}</span>
            <span>{CATEGORY[b.category] ?? b.category}</span>
            <span className={DIFF_TONE[b.difficulty]}>{b.difficulty}</span>
            <span className="inline-flex items-center gap-1"><Users className="h-3 w-3" /> {b.participants}</span>
            <span className="inline-flex items-center gap-1 text-gold-200"><Trophy className="h-3 w-3" /> +{b.rewards.winner?.xp ?? 0} XP</span>
          </p>
        </div>
      </div>
      <div className="flex items-center justify-between gap-4 sm:justify-end">
        {now !== null && b.status === "upcoming" && <CountdownBlock label="Starts in" value={fmtArena(secs(b.starts_at, now))} className="text-right [&>p:last-child]:text-lg" />}
        <Action b={b} onRegister={onRegister} />
      </div>
    </li>
  );
}

function ResultCard({ b }: { b: Battle }) {
  return (
    <Link href={`/battles/${b.id}`} className="group block bg-white/[0.06] p-4 ring-1 ring-white/10 transition hover:bg-white/[0.1]" style={cut(12)}>
      <div className="flex items-center justify-between text-[11px] font-black uppercase tracking-[0.18em]">
        <span className="text-sky-200/70">{new Date(b.ends_at).toLocaleDateString([], { day: "numeric", month: "short" })}</span>
        <span className="rounded bg-white/10 px-2 py-0.5 text-white/80">Final</span>
      </div>
      <p className="mt-2 font-display text-lg font-black uppercase italic tracking-wide">{b.title}</p>
      <p className="text-xs font-semibold text-sky-100/60">{b.participants} player{b.participants === 1 ? "" : "s"} · {CATEGORY[b.category] ?? b.category}</p>
      <p className="mt-3 text-xs font-black uppercase tracking-wider text-gold-200 group-hover:underline">{b.registered ? "Your result & breakdown →" : "Standings →"}</p>
    </Link>
  );
}

function SectionHead({ icon, title, count }: { icon: ReactNode; title: string; count?: number }) {
  return (
    <h3 className="mb-3 flex items-center gap-2 font-display text-lg font-black uppercase italic tracking-[0.12em] text-white">
      <span className="text-gold-300">{icon}</span>{title}
      {count !== undefined && <span className="ml-1 rounded bg-white/10 px-1.5 text-xs not-italic text-sky-100/80">{count}</span>}
      <span className="ml-3 h-px flex-1 bg-gradient-to-r from-sky-300/40 to-transparent" />
    </h3>
  );
}

function BattlesInner() {
  const toast = useUi((u) => u.toast);
  const league = useGameStore((s) => s.league.tier);
  const [data, setData] = useState<Listing | null>(null);
  const [error, setError] = useState<string | null>(null);
  const now = useServerNow(data?.server_time);
  const load = () =>
    api<Listing>("/api/battles")
      .then(setData)
      .catch((e) => setError(e instanceof ApiError ? e.message : "Couldn't load battles."));
  useEffect(() => {
    void load();
  }, []);
  async function register(b: Battle) {
    try {
      const r = await api<{ message: string }>(`/api/battles/${b.id}/register`, { body: { league: TIER_MAP[league]?.name ?? null } });
      toast({ tone: "success", title: "You're in!", body: r.message });
      void load();
    } catch (e) {
      toast({ tone: "warning", title: "Couldn't register", body: e instanceof ApiError ? e.message : undefined });
    }
  }
  if (error) return <Panel className="text-rose-700">{error}</Panel>;
  if (!data)
    return (
      <p className="flex items-center gap-2 text-muted">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading the arena…
      </p>
    );
  const mine = [...data.active, ...data.upcoming].filter((b) => b.registered).length;
  const [feature, ...otherLive] = data.active;
  return (
    <ArenaStage className="space-y-0">
      <div className="space-y-8">
        <div className="flex flex-col items-center gap-5">
          <ArenaTitle title="Battle Arena" sub="Scheduled SQL tournaments. Everyone gets an equivalent problem set, the server keeps time and scores, and accuracy beats speed." />
          <div className="grid w-full max-w-lg grid-cols-3 gap-2 text-center">
            {[["Live now", data.active.length], ["Upcoming", data.upcoming.length], ["You're in", mine]].map(([l, v]) => (
              <div key={l as string} className="bg-white/[0.07] py-2 ring-1 ring-white/10" style={cut(10)}>
                <p className="font-display text-2xl font-black italic">{v}</p>
                <p className="text-[11px] font-bold uppercase tracking-wider text-sky-100/60">{l}</p>
              </div>
            ))}
          </div>
        </div>

        {feature ? (
          <div className="space-y-3">
            <Featured b={feature} now={now} onRegister={register} />
            {otherLive.length > 0 && <ul className="space-y-2">{otherLive.map((b) => <ScheduleRow key={b.id} b={b} now={now} onRegister={register} />)}</ul>}
          </div>
        ) : (
          <ArenaPanel className="text-center">
            <p className="font-display text-xl font-black uppercase italic">No battle is live right now</p>
            <p className="text-sm text-sky-100/70">Register for an upcoming one below; problems unlock the moment it starts.</p>
          </ArenaPanel>
        )}

        <section>
          <SectionHead icon={<Flag className="h-5 w-5" />} title="Schedule" count={data.upcoming.length} />
          {data.upcoming.length ? (
            <ul className="space-y-2">{data.upcoming.map((b) => <ScheduleRow key={b.id} b={b} now={now} onRegister={register} />)}</ul>
          ) : (
            <p className="text-sm text-sky-100/60">Nothing scheduled yet. The calendar refreshes daily.</p>
          )}
        </section>

        <section>
          <SectionHead icon={<Trophy className="h-5 w-5" />} title="Results" count={data.completed.length} />
          {data.completed.length ? (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{data.completed.map((b) => <ResultCard key={b.id} b={b} />)}</div>
          ) : (
            <p className="text-sm text-sky-100/60">No completed battles yet.</p>
          )}
        </section>

        <ArenaPanel title="Fair play" icon={<ShieldCheck className="h-4 w-4" />}>
          <ul className="grid gap-x-6 gap-y-1.5 text-sm text-sky-50/85 md:grid-cols-2">
            {data.rules.map((r) => (
              <li key={r} className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" /> {r}</li>
            ))}
          </ul>
        </ArenaPanel>
      </div>
    </ArenaStage>
  );
}

export default function BattlesPage() {
  return <ServerGate feature="Live Battles">{() => <BattlesInner />}</ServerGate>;
}
