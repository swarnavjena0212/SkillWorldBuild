"use client";

import type { CSSProperties, ReactNode } from "react";
import { Crown, Star, Trophy } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Arena kit: the esports-broadcast look shared by Live Battles and Leagues. Dark navy stage,
 * cut-corner panels with glowing edges, slanted rank slabs, VS banners and duel bars.
 * Purely visual; every number shown comes from the server or the league engine.
 */

export const cut = (n = 14): CSSProperties => ({
  clipPath: `polygon(${n}px 0, 100% 0, 100% calc(100% - ${n}px), calc(100% - ${n}px) 100%, 0 100%, 0 ${n}px)`,
});

export function ArenaStage({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <section className={cn("relative overflow-hidden rounded-[28px] bg-[linear-gradient(180deg,#16236a_0%,#0d1440_55%,#0a0f30_100%)] p-4 text-white shadow-lift sm:p-6", className)}>
      <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-sky-500/25 blur-[90px]" aria-hidden />
      <div className="pointer-events-none absolute -bottom-32 -right-16 h-80 w-80 rounded-full bg-violet-600/30 blur-[100px]" aria-hidden />
      <div className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:linear-gradient(rgba(255,255,255,.6)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.6)_1px,transparent_1px)] [background-size:32px_32px]" aria-hidden />
      <div className="relative">{children}</div>
    </section>
  );
}

/** Gold, broadcast-style heading with an optional crown. */
export function ArenaTitle({ title, sub, crown = true, className }: { title: string; sub?: string; crown?: boolean; className?: string }) {
  return (
    <div className={cn("text-center", className)}>
      {crown && <Crown className="mx-auto h-9 w-9 fill-gold-400 text-gold-300 drop-shadow-[0_4px_12px_rgba(252,201,63,.5)]" aria-hidden />}
      <h2 className="bg-[linear-gradient(180deg,#fffbe8,#ffe08a_55%,#f4ac1b)] bg-clip-text font-display text-3xl font-black uppercase italic tracking-wide text-transparent sm:text-4xl">{title}</h2>
      {sub && <p className="mx-auto mt-1 max-w-xl text-sm text-sky-100/75">{sub}</p>}
    </div>
  );
}

/** "1D 11H" for long waits, "12M 05S" when it's close. */
export function fmtArena(s: number) {
  if (s >= 86400) return `${Math.floor(s / 86400)}D ${Math.floor((s % 86400) / 3600)}H`;
  if (s >= 3600) return `${Math.floor(s / 3600)}H ${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}M`;
  return `${Math.floor(s / 60)}M ${String(s % 60).padStart(2, "0")}S`;
}

export function CountdownBlock({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div className={cn("leading-tight", className)}>
      <p className="text-[11px] font-semibold text-sky-100/70">{label}</p>
      <p className="font-display text-2xl font-black italic tabular-nums tracking-wide">{value}</p>
    </div>
  );
}

export function LiveDot({ label = "Live" }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/20 px-2.5 py-0.5 text-xs font-black uppercase tracking-wider text-rose-200 ring-1 ring-rose-400/40">
      <span className="relative flex h-2 w-2">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-75 motion-reduce:hidden" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-rose-500" />
      </span>
      {label}
    </span>
  );
}

/** Underlined tabs, like Current / Last week. */
export function ArenaTabs<T extends string>({ tabs, value, onChange }: { tabs: readonly (readonly [T, string])[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="flex border-b border-white/10" role="tablist">
      {tabs.map(([k, label]) => (
        <button key={k} role="tab" aria-selected={value === k} onClick={() => onChange(k)}
          className={cn("relative flex-1 px-3 py-3 text-sm font-bold transition sm:text-base", value === k ? "bg-white/[0.06] text-white" : "text-sky-100/60 hover:text-white")}>
          {label}
          {value === k && <span className="absolute inset-x-4 -bottom-px h-[3px] rounded-full bg-white" />}
        </button>
      ))}
    </div>
  );
}

const TROPHY = ["", "text-gold-300", "text-slate-200", "text-amber-500"];

/** Hexagon rank badge: a trophy for the podium, a number otherwise. */
export function RankBadge({ rank }: { rank: number }) {
  return (
    <span className="flex w-12 shrink-0 flex-col items-center justify-center gap-0.5 sm:w-14">
      {rank <= 3 && (
        <span className="grid h-8 w-8 place-items-center bg-night-950/80 ring-1 ring-white/20" style={{ clipPath: "polygon(25% 0,75% 0,100% 50%,75% 100%,25% 100%,0 50%)" }}>
          <Trophy className={cn("h-4 w-4", TROPHY[rank])} aria-hidden />
        </span>
      )}
      <span className="font-display text-lg font-bold tabular-nums">{rank}</span>
    </span>
  );
}

export interface RankRowProps {
  rank: number;
  name: string;
  sub?: ReactNode;
  avatar: ReactNode;
  score: number | string;
  you?: boolean;
  zone?: "promotion" | "demotion" | null;
  pinned?: boolean; // the copy of your row shown above the table
  id?: string;
}

/** A slanted leaderboard slab: rank cell, avatar, name, score with a star. */
export function RankRow({ rank, name, sub, avatar, score, you, zone, pinned, id }: RankRowProps) {
  const slab = you
    ? "bg-[linear-gradient(100deg,#1fae8f,#2dd4bf_60%,#5eead4)]"
    : zone === "promotion"
      ? "bg-[linear-gradient(100deg,#1d4ed8,#2563eb_55%,#1e40af)]"
      : zone === "demotion"
        ? "bg-[linear-gradient(100deg,#7f1d3a,#9f1239_55%,#6b1230)]"
        : "bg-[linear-gradient(100deg,#1e3a8a,#2346a8_55%,#1c3580)]";
  return (
    <div id={id} className={cn("flex items-stretch overflow-hidden rounded-lg shadow-[0_6px_18px_rgba(0,0,0,.35)] ring-1 ring-white/10 scroll-mt-28", pinned && "ring-2 ring-teal-200/70")}>
      <div className="grid place-items-center bg-night-950/90 px-1 py-2">{pinned ? <span className="px-2 font-display text-sm font-bold tabular-nums text-teal-200">#{rank}</span> : <RankBadge rank={rank} />}</div>
      <div className={cn("relative flex min-w-0 flex-1 items-center gap-3 py-2 pl-2 pr-3", slab, you && "text-night-950")}>
        <span className="shrink-0">{avatar}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-bold sm:text-lg">{name}{you && " (you)"}</span>
          {sub && <span className={cn("block truncate text-xs font-semibold", you ? "text-night-950/70" : "text-sky-100/70")}>{sub}</span>}
        </span>
        <span className="absolute inset-y-0 right-[92px] w-6 -skew-x-[18deg] bg-white/10 sm:right-[112px]" aria-hidden />
        <span className="relative flex w-[84px] shrink-0 items-center justify-end gap-1.5 sm:w-[104px]">
          <span className="grid h-6 w-6 place-items-center rounded-full bg-gold-400 ring-2 ring-gold-200/70"><Star className="h-3.5 w-3.5 fill-night-900 text-night-900" aria-hidden /></span>
          <span className="font-display text-xl font-black tabular-nums sm:text-2xl">{score}</span>
        </span>
      </div>
    </div>
  );
}

export function ZoneLine({ tone, label }: { tone: "emerald" | "rose"; label: string }) {
  return (
    <p className={cn("my-2 flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.18em]", tone === "emerald" ? "text-emerald-300" : "text-rose-300")}>
      <span className={cn("h-px flex-1", tone === "emerald" ? "bg-emerald-400/50" : "bg-rose-400/50")} />
      {label}
      <span className={cn("h-px flex-1", tone === "emerald" ? "bg-emerald-400/50" : "bg-rose-400/50")} />
    </p>
  );
}

/** Two angled banners facing each other, like a broadcast match-up. */
export function VersusBanner({ left, right, leftLabel, rightLabel }: { left: { name: string; avatar: ReactNode; caption?: string }; right: { name: string; avatar: ReactNode; caption?: string }; leftLabel?: string; rightLabel?: string }) {
  const side = (p: typeof left, tone: "blue" | "red", label?: string) => (
    <div className={cn("relative flex flex-1 flex-col items-center gap-2 px-3 pb-4 pt-5 text-center", tone === "blue" ? "bg-[linear-gradient(160deg,#1d4ed8,#0b2a7a)]" : "bg-[linear-gradient(200deg,#e11d48,#7a0f2b)]")} style={cut(16)}>
      {label && <span className="text-xs font-black uppercase tracking-[0.2em] text-white/80">{label}</span>}
      <span className="rounded-full p-1 ring-2 ring-white/40">{p.avatar}</span>
      <span className="max-w-full truncate font-display text-lg font-black uppercase italic tracking-wide">{p.name}</span>
      {p.caption && <span className="text-xs font-semibold text-white/75">{p.caption}</span>}
    </div>
  );
  return (
    <div className="relative flex items-stretch gap-3">
      {side(left, "blue", leftLabel)}
      <span className="absolute left-1/2 top-1/2 z-10 grid h-12 w-12 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-night-950 font-display text-lg font-black italic text-gold-300 ring-2 ring-gold-400/70">VS</span>
      {side(right, "red", rightLabel)}
    </div>
  );
}

/** Mirrored comparison bar: blue grows left, red grows right. */
export function DuelBar({ label, left, right, format = (n: number) => String(n) }: { label: string; left: number; right: number; format?: (n: number) => string }) {
  const max = Math.max(1, left, right);
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-sm">
      <div className="flex items-center justify-end gap-2">
        <span className="font-bold tabular-nums">{format(left)}</span>
        <span className="h-3 rounded-l-sm bg-sky-500" style={{ width: `${(70 * left) / max}%` }} />
      </div>
      <span className="w-24 text-center text-[11px] font-black uppercase tracking-wider text-sky-100/70">{label}</span>
      <div className="flex items-center gap-2">
        <span className="h-3 rounded-r-sm bg-rose-500" style={{ width: `${(70 * right) / max}%` }} />
        <span className="font-bold tabular-nums">{format(right)}</span>
      </div>
    </div>
  );
}

/** Cut-corner glass panel inside the stage. */
export function ArenaPanel({ children, className, title, icon }: { children: ReactNode; className?: string; title?: string; icon?: ReactNode }) {
  return (
    <div className={cn("bg-white/[0.06] p-4 ring-1 ring-sky-300/20", className)} style={cut(12)}>
      {title && <p className="mb-3 flex items-center gap-2 font-display text-sm font-black uppercase tracking-[0.16em] text-gold-200">{icon}{title}</p>}
      {children}
    </div>
  );
}
