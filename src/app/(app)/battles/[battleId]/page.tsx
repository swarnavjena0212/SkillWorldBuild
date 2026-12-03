"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, Suspense } from "react";
import { useParams } from "next/navigation";
import { ArrowLeft, CheckCircle2, Loader2, Lock, Send, Swords, Trophy, XCircle } from "lucide-react";
import { Button } from "@/components/shared/Button";
import { Chip, Panel } from "@/components/shared/ui";
import { SqlEditor } from "@/components/practice/SqlEditor";
import { AvatarView } from "@/components/avatar/AvatarView";
import { ServerGate } from "@/components/eco/ServerGate";
import { ArenaPanel, ArenaStage, CountdownBlock, DuelBar, LiveDot, RankRow, VersusBanner, cut, fmtArena } from "@/components/arena/Arena";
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

function Face({ r, size = 36 }: { r: Pick<Row, "avatar" | "display_name">; size?: number }) {
  return r.avatar ? (
    <AvatarView config={r.avatar} size={size} label={r.display_name} />
  ) : (
    <span className="grid place-items-center rounded-full bg-white/20 font-display font-black" style={{ width: size, height: size, fontSize: size * 0.42 }}>
      {r.display_name.slice(0, 1).toUpperCase()}
    </span>
  );
}

function Standings({ rows, problems }: { rows: Row[]; problems: number }) {
  const me = rows.find((r) => r.is_you);
  return (
    <ArenaStage className="!p-3 sm:!p-4">
      <p className="flex items-center justify-between px-1 pb-3">
        <span className="flex items-center gap-2 font-display text-lg font-black uppercase italic tracking-wide">
          <Trophy className="h-5 w-5 fill-gold-400/40 text-gold-300" /> Leaderboard
        </span>
        <span className="text-xs font-bold text-sky-100/60">
          {rows.length} player{rows.length === 1 ? "" : "s"}
        </span>
      </p>
      {me && rows.length > 6 && (
        <div className="mb-3">
          <RankRow pinned you rank={me.rank} name={me.display_name} avatar={<Face r={me} />} score={me.score} sub={`${me.solved}/${problems} solved`} />
        </div>
      )}
      {rows.length ? (
        <ol className="space-y-1.5">
          {rows.map((r) => (
            <li key={`${r.rank}-${r.display_name}`}>
              <RankRow rank={r.rank} name={r.display_name} you={r.is_you} avatar={<Face r={r} />} score={r.score} sub={`${r.league ?? "No league"} · ${r.solved}/${problems} solved${r.status !== "active" ? ` · ${r.status}` : ""}`} />
            </li>
          ))}
        </ol>
      ) : (
        <ArenaPanel className="text-center">
          <p className="font-display text-lg font-black uppercase italic">The board is empty</p>
          <p className="text-sm text-sky-100/70">No bots, no fake players. Register and be the first name up here.</p>
        </ArenaPanel>
      )}
    </ArenaStage>
  );
}

/** After the final whistle: you against the winner (or the top two), compared stat by stat. */
function Breakdown({ rows, problems }: { rows: Row[]; problems: number }) {
  const me = rows.find((r) => r.is_you);
  const [first, second] = rows;
  const a = me && me.rank !== 1 ? me : first;
  const b = me && me.rank !== 1 ? first : second;
  if (!a) return null;
  return (
    <ArenaStage>
      <p className="text-center font-display text-2xl font-black uppercase italic tracking-wide text-gold-200 sm:text-3xl">Postgame breakdown</p>
      <div className="mx-auto mt-5 max-w-2xl space-y-5">
        {b ? (
          <VersusBanner
            left={{ name: a.display_name, avatar: <Face r={a} size={56} />, caption: `#${a.rank} · ${a.score} pts` }}
            right={{ name: b.display_name, avatar: <Face r={b} size={56} />, caption: `#${b.rank} · ${b.score} pts` }}
            leftLabel={a.is_you ? "You" : "Winner"}
            rightLabel={b.rank === 1 ? "Winner" : "Runner-up"}
          />
        ) : (
          <ArenaPanel className="text-center">
            <p className="font-display text-xl font-black uppercase italic">{a.is_you ? `You finished #${a.rank}` : `${a.display_name} won`}</p>
            <p className="text-sm text-sky-100/70">Only one player took part this time, so there&apos;s no one to compare against.</p>
          </ArenaPanel>
        )}
        {b && (
          <div className="space-y-2.5">
            <DuelBar label="Points" left={a.score} right={b.score} />
            <DuelBar label="Solved" left={a.solved} right={b.solved} format={(n) => `${n}/${problems}`} />
          </div>
        )}
        {me && me.rank !== 1 && b && (
          <p className="text-center text-sm text-sky-100/75">
            {b.score > a.score ? `${b.score - a.score} points behind the winner.` : "Level on points; the tie-break decided it."} Accuracy counts more than speed, so clean first attempts close the gap fastest.
          </p>
        )}
      </div>
    </ArenaStage>
  );
}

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
  const nProblems = d.problems?.length ?? 4;
  return (
    <div className="space-y-5">
      <Link href="/battles" className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> Battle Arena
      </Link>
      <ArenaStage>
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
              {live ? <LiveDot label="Live now" /> : <span className="rounded-full bg-white/10 px-2.5 py-0.5 uppercase tracking-wider">{d.status === "upcoming" ? "Starts soon" : "Final results"}</span>}
              <span className="rounded-full bg-white/10 px-2.5 py-0.5">{d.participants} players</span>
              <span className="rounded-full bg-white/10 px-2.5 py-0.5">{d.difficulty}</span>
            </div>
            <h2 className="mt-3 font-display text-3xl font-black uppercase italic leading-none tracking-wide sm:text-5xl">{d.title}</h2>
            <p className="mt-2 max-w-xl text-sky-100/80">{d.description}</p>
          </div>
          <div className="flex gap-3">
            {left !== null && d.status !== "completed" && (
              <div className="bg-white/[0.08] px-5 py-3 ring-1 ring-sky-300/25" style={cut(12)}>
                <CountdownBlock label={live ? "Battle ends in" : "Starts in"} value={fmtArena(left)} />
                <p className="text-[10px] text-sky-100/50">server time</p>
              </div>
            )}
            {me && (
              <div className="bg-gold-400/15 px-5 py-3 text-center ring-1 ring-gold-300/40" style={cut(12)}>
                <p className="text-[11px] font-semibold text-gold-200">Your rank</p>
                <p className="font-display text-3xl font-black italic">#{me.rank}</p>
                <p className="text-xs text-sky-100/70">{me.score} pts</p>
              </div>
            )}
          </div>
        </div>
      </ArenaStage>

      {d.status === "completed" && <Breakdown rows={d.leaderboard} problems={nProblems} />}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="min-w-0 space-y-4">
          {!d.registered && d.status !== "completed" && (
            <Panel className="text-center">
              <Swords className="mx-auto h-8 w-8 text-violet-600" />
              <p className="mt-2 font-display text-lg font-semibold">You&apos;re not in this battle yet</p>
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
        <aside className="xl:sticky xl:top-24 xl:self-start">
          <Standings rows={d.leaderboard} problems={nProblems} />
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
