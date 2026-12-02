"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, Suspense } from "react";
import { useParams } from "next/navigation";
import { ArrowLeft, CheckCircle2, Clock, Loader2, Lock, Medal, Send, Trophy, XCircle } from "lucide-react";
import { Button } from "@/components/shared/Button";
import { Chip, Panel } from "@/components/shared/ui";
import { SqlEditor } from "@/components/practice/SqlEditor";
import { AvatarView } from "@/components/avatar/AvatarView";
import { ServerGate } from "@/components/eco/ServerGate";
import { api, ApiError } from "@/lib/api";
import { announceRewards, type Battle } from "@/lib/eco";
import type { AvatarConfig } from "@/types/avatar";
import { useGameStore } from "@/store/game-store";
import { useUi } from "@/store/ui-store";
import { TIER_MAP } from "@/data/mock-leagues";
import { cn } from "@/lib/utils";

interface Problem {
  slot: number;
  difficulty: string;
  points: number;
  prompt: string;
  solved: boolean;
  wrong_attempts: number;
}
interface Row {
  rank: number;
  display_name: string;
  avatar: AvatarConfig | null;
  score: number;
  solved: number;
  league: string | null;
  status: string;
  is_you: boolean;
}
interface Detail extends Battle {
  server_time: string;
  rules: string[];
  problems: Problem[] | null;
  leaderboard: Row[];
}

/** Countdown driven by the server's clock offset, so a wrong device clock can't mislead the player. */
function useServerCountdown(target: string | undefined, serverTime: string | undefined) {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    if (!target || !serverTime) return;
    const offset = new Date(serverTime).getTime() - Date.now();
    const tick = () => setLeft(Math.max(0, Math.round((new Date(target).getTime() - (Date.now() + offset)) / 1000)));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [target, serverTime]);
  return left;
}

const fmt = (s: number) => (s >= 3600 ? `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`);

function ProblemCard({ p, battleId, live, onResult }: { p: Problem; battleId: string; live: boolean; onResult: () => void }) {
  const toast = useUi((u) => u.toast);
  const [sql, setSql] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function submit() {
    if (!sql.trim() || busy) return;
    setBusy(true);
    try {
      const r = await api<{ correct: boolean; message: string }>(`/api/battles/${battleId}/submit`, { body: { slot: p.slot, sql } });
      setMsg({ ok: r.correct, text: r.correct ? `Correct! +points locked in.` : r.message });
      onResult();
    } catch (e) {
      toast({ tone: "warning", title: "Submission not accepted", body: e instanceof ApiError ? e.message : undefined });
    } finally {
      setBusy(false);
    }
  }
  return (
    <Panel className={cn("space-y-3", p.solved && "ring-2 ring-emerald-300")}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-display text-lg font-semibold">Problem {p.slot + 1}</span>
        <Chip tone={p.difficulty === "Easy" ? "emerald" : p.difficulty === "Hard" ? "rose" : "amber"}>{p.difficulty}</Chip>
        <Chip>{p.points} pts</Chip>
        {p.wrong_attempts > 0 && <Chip tone="rose">{p.wrong_attempts} wrong (−{Math.min(50, p.wrong_attempts * 10)}%)</Chip>}
        {p.solved && (
          <Chip tone="emerald" className="ml-auto">
            <CheckCircle2 className="h-3.5 w-3.5" /> Solved
          </Chip>
        )}
      </div>
      <p className="leading-relaxed">{p.prompt}</p>
      {!p.solved && live && (
        <>
          <SqlEditor value={sql} onChange={setSql} onSubmit={submit} minRows={5} label={`SQL for problem ${p.slot + 1}`} />
          <div className="flex items-center gap-3">
            <Button size="sm" onClick={submit} disabled={busy || !sql.trim()} icon={busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}>
              Submit
            </Button>
            {msg && (
              <span className={cn("flex items-center gap-1 text-sm font-semibold", msg.ok ? "text-emerald-700" : "text-rose-700")}>
                {msg.ok ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />} {msg.text}
              </span>
            )}
          </div>
        </>
      )}
    </Panel>
  );
}

function BattleRoom({ id }: { id: string }) {
  const toast = useUi((u) => u.toast);
  const league = useGameStore((s) => s.league.tier);
  const [d, setD] = useState<Detail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const announced = useRef(false);
  const load = useCallback(() => {
    api<Detail>(`/api/battles/${id}`)
      .then((x) => {
        setD(x);
        if (x.status === "completed" && !announced.current) {
          announced.current = true;
          announceRewards();
        }
      })
      .catch((e) => setError(e instanceof ApiError ? e.message : "Couldn't load this battle."));
  }, [id]);
  useEffect(() => {
    load();
    const t = setInterval(load, 15_000); // leaderboard refresh
    return () => clearInterval(t);
  }, [load]);
  const target = d ? (d.status === "upcoming" ? d.starts_at : d.ends_at) : undefined;
  const left = useServerCountdown(target, d?.server_time);
  useEffect(() => {
    if (left === 0 && d && (d.status === "active" || d.status === "upcoming")) load();
  }, [left, d, load]);

  async function register() {
    try {
      await api(`/api/battles/${id}/register`, { body: { league: TIER_MAP[league]?.name ?? null } });
      load();
    } catch (e) {
      toast({ tone: "warning", title: "Couldn't register", body: e instanceof ApiError ? e.message : undefined });
    }
  }
  if (error) return <Panel className="text-rose-700">{error}</Panel>;
  if (!d)
    return (
      <p className="flex items-center gap-2 text-muted">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading battle…
      </p>
    );
  const live = d.status === "active";
  const me = d.leaderboard.find((r) => r.is_you);
  return (
    <div className="space-y-5">
      <Link href="/battles" className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> All battles
      </Link>
      <section className="flex flex-col gap-4 rounded-[28px] bg-night-900 p-6 text-white shadow-lift sm:flex-row sm:items-center">
        <div className="flex-1">
          <div className="flex flex-wrap gap-2">
            <Chip tone="dark">{live ? "Live now" : d.status === "upcoming" ? "Starts soon" : "Final results"}</Chip>
            <Chip tone="dark">{d.participants} players</Chip>
          </div>
          <h2 className="mt-2 text-3xl font-bold">{d.title}</h2>
          <p className="text-white/70">{d.description}</p>
        </div>
        {left !== null && d.status !== "completed" && (
          <div className="rounded-2xl bg-white/10 px-5 py-3 text-center">
            <p className="text-xs font-bold uppercase tracking-wider text-white/60">{live ? "Ends in" : "Starts in"}</p>
            <p className="flex items-center gap-2 font-display text-3xl font-bold tabular-nums">
              <Clock className="h-6 w-6" /> {fmt(left)}
            </p>
            <p className="text-[11px] text-white/50">server time</p>
          </div>
        )}
        {me && (
          <div className="rounded-2xl bg-gold-400/20 px-5 py-3 text-center">
            <p className="text-xs font-bold uppercase tracking-wider text-gold-200">Your rank</p>
            <p className="font-display text-3xl font-bold">#{me.rank}</p>
            <p className="text-sm text-white/70">{me.score} pts</p>
          </div>
        )}
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-4">
          {!d.registered && d.status !== "completed" && (
            <Panel className="text-center">
              <p className="font-display text-lg font-semibold">You&apos;re not registered yet</p>
              <p className="text-sm text-muted">Entry: {d.entry}</p>
              <Button className="mt-3" onClick={register}>
                Register
              </Button>
            </Panel>
          )}
          {d.registered && d.status === "upcoming" && (
            <Panel className="flex items-center gap-3 text-muted">
              <Lock className="h-5 w-5" /> Problems unlock when the battle starts. Everyone gets an equivalent set.
            </Panel>
          )}
          {d.problems?.map((p) => (
            <ProblemCard key={p.slot} p={p} battleId={d.id} live={live} onResult={load} />
          ))}
          <Panel>
            <p className="font-display text-lg font-semibold">Scoring & tie-breaks</p>
            <ul className="mt-2 space-y-1 text-sm text-ink/80">
              {d.rules.map((r) => (
                <li key={r}>• {r}</li>
              ))}
            </ul>
          </Panel>
        </div>
        <aside>
          <Panel className="p-0 sm:p-0">
            <p className="flex items-center gap-2 px-5 pt-5 font-display text-lg font-semibold">
              <Trophy className="h-5 w-5 text-gold-500" /> Leaderboard
            </p>
            {d.leaderboard.length ? (
              <ol className="mt-3 divide-y divide-line">
                {d.leaderboard.map((r) => (
                  <li key={`${r.rank}-${r.display_name}`} className={cn("flex items-center gap-3 px-5 py-2.5", r.is_you && "bg-violet-50")}>
                    <span className="w-7 text-center font-display font-bold">{r.rank <= 3 ? <Medal className={cn("mx-auto h-5 w-5", r.rank === 1 ? "text-gold-500" : r.rank === 2 ? "text-slate-400" : "text-amber-700")} /> : r.rank}</span>
                    {r.avatar ? <AvatarView config={r.avatar} size={32} /> : <span className="h-8 w-8 rounded-full bg-surface-2" />}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">
                        {r.display_name}
                        {r.is_you && " (you)"}
                      </span>
                      <span className="block text-xs text-muted">
                        {r.league ?? "–"} · {r.solved}/4 solved · {r.status}
                      </span>
                    </span>
                    <span className="font-display font-semibold tabular-nums">{r.score}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="px-5 pb-5 pt-2 text-sm text-muted">No players yet. Register to be the first.</p>
            )}
          </Panel>
        </aside>
      </div>
    </div>
  );
}

function BattlePageInner() {
  const { battleId } = useParams<{ battleId: string }>();
  return <ServerGate feature="This battle">{() => <BattleRoom id={battleId} />}</ServerGate>;
}

export default function BattlePage() {
  return (
    <Suspense fallback={null}>
      <BattlePageInner />
    </Suspense>
  );
}
