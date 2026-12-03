"use client";

import { BarChart3, Code2, Database, Handshake, Lock, Rocket, ShieldCheck, Sparkles, Trophy, type LucideIcon } from "lucide-react";
import type { CSSProperties } from "react";
import { CATEGORY_LABEL, TIER_LABEL, type Category, type Tier } from "@/lib/career";
import { cn } from "@/lib/utils";

/**
 * A Career Card: a portrait, collectible-style achievement card. Deliberately unlike a payment
 * card (no chip, no grouped number, no network logo). Tier sets the frame; category sets the ribbon.
 */

const MOTIFS: Record<string, LucideIcon> = { database: Database, code: Code2, chart: BarChart3, spark: Sparkles, rocket: Rocket, trophy: Trophy, handshake: Handshake };

const TIERS: Record<Tier, { frame: string; face: string; ink: string; sub: string; glow: string; emblem: string }> = {
  silver: { frame: "linear-gradient(145deg,#f4f6f9,#aeb6c2 45%,#eef1f5 60%,#8f98a6)", face: "linear-gradient(170deg,#ffffff,#e9edf2 60%,#d6dce4)", ink: "#273140", sub: "#5b6676", glow: "rgba(148,163,184,.45)", emblem: "linear-gradient(145deg,#cfd6df,#8e99a8)" },
  gold: { frame: "linear-gradient(145deg,#fff1c1,#d6a43a 40%,#fbe3a0 62%,#a8761b)", face: "linear-gradient(170deg,#fffaf0,#fbecc7 60%,#f2d79a)", ink: "#3d2a05", sub: "#7a5a1a", glow: "rgba(217,164,58,.5)", emblem: "linear-gradient(145deg,#f7d57a,#b8862a)" },
  platinum: { frame: "linear-gradient(145deg,#eef3f7,#9fb2c2 35%,#f8fbff 55%,#6f8597)", face: "linear-gradient(170deg,#1d2733,#2c3a4a 55%,#3d5063)", ink: "#f2f6fa", sub: "#b6c4d2", glow: "rgba(125,150,175,.5)", emblem: "linear-gradient(145deg,#e7eef5,#8ea3b6)" },
  diamond: { frame: "conic-gradient(from 200deg,#a5f3fc,#c4b5fd,#f0abfc,#93c5fd,#a5f3fc)", face: "linear-gradient(170deg,#0c1230,#1b1f4d 50%,#2b2470)", ink: "#f5f3ff", sub: "#c7c2f5", glow: "rgba(167,139,250,.55)", emblem: "linear-gradient(145deg,#e0f2fe,#a78bfa)" },
};

const RIBBON: Record<Category, string> = { skill: "bg-sky-500/90", opportunity: "bg-emerald-500/90", excellence: "bg-rose-500/90" };

export interface CareerCardProps {
  title: string;
  tier: Tier;
  category: Category;
  skill: string;
  motif?: string;
  holder?: string;
  reference?: string;
  issued?: string;
  state?: "unlocked" | "locked" | "claimable" | "expired" | "revoked";
  progress?: { met: number; total: number };
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function CareerCard({ title, tier, category, skill, motif, holder, reference, issued, state = "unlocked", progress, size = "md", className }: CareerCardProps) {
  const t = TIERS[tier];
  const Icon = MOTIFS[motif ?? ""] ?? ShieldCheck;
  const dim = state === "locked" || state === "expired" || state === "revoked";
  const width = size === "sm" ? "w-[168px]" : size === "lg" ? "w-[280px] sm:w-[300px]" : "w-[220px]";
  const style = { background: t.frame, boxShadow: dim ? "0 8px 24px rgba(15,23,42,.12)" : `0 18px 40px -12px ${t.glow}, 0 4px 12px rgba(15,23,42,.12)` } as CSSProperties;
  return (
    <div className={cn("relative aspect-[5/7] shrink-0 rounded-[22px] p-[5px] [container-type:inline-size]", width, className)} style={style} role="img"
      aria-label={`${TIER_LABEL[tier]} ${CATEGORY_LABEL[category]}: ${title}${state !== "unlocked" ? ` (${state})` : ""}`}>
      <div className={cn("relative flex h-full flex-col overflow-hidden rounded-[18px] px-[7cqw] pb-[6cqw] pt-[7cqw]", dim && "grayscale-[85%]")} style={{ background: t.face, color: t.ink }}>
        {tier === "diamond" && !dim && (
          <div className="pointer-events-none absolute inset-0 opacity-40" style={{ background: "radial-gradient(circle at 20% 15%,rgba(165,243,252,.45),transparent 40%),radial-gradient(circle at 85% 70%,rgba(240,171,252,.35),transparent 45%)" }} aria-hidden />
        )}
        <div className="relative flex items-center justify-between text-[5.2cqw] font-bold uppercase tracking-[0.14em]" style={{ color: t.sub }}>
          <span>SkillSprint</span>
          <span>{TIER_LABEL[tier]}</span>
        </div>
        <div className="relative mx-auto mt-[9cqw] grid aspect-square w-[42cqw] place-items-center rounded-full shadow-inner" style={{ background: t.emblem }}>
          <div className="grid aspect-square w-[32cqw] place-items-center rounded-full" style={{ background: t.face }}>
            <Icon className="h-[16cqw] w-[16cqw]" strokeWidth={1.8} />
          </div>
        </div>
        <span className={cn("relative mx-auto mt-[6cqw] rounded-full px-[4cqw] py-[1cqw] text-[4.6cqw] font-bold uppercase tracking-wider text-white", RIBBON[category])}>{CATEGORY_LABEL[category].replace(" card", "")}</span>
        <h3 className="relative mt-[4cqw] text-center font-display text-[9.5cqw] font-bold leading-[1.1]">{title}</h3>
        <p className="relative mt-[1.5cqw] text-center text-[5.4cqw] font-semibold" style={{ color: t.sub }}>{skill}</p>
        <div className="relative mt-auto border-t pt-[3cqw] text-[4.8cqw] leading-snug" style={{ borderColor: `${t.sub}55`, color: t.sub }}>
          {state === "unlocked" || state === "expired" || state === "revoked" ? (
            <>
              <p className="truncate font-semibold" style={{ color: t.ink }}>{holder ?? "Verified learner"}</p>
              <p className="flex justify-between gap-2">
                <span className="truncate">{reference ?? ""}</span>
                <span>{issued ?? ""}</span>
              </p>
            </>
          ) : (
            <p className="text-center font-semibold">{state === "claimable" ? "Ready to claim" : progress ? `${progress.met} of ${progress.total} requirements met` : "Locked"}</p>
          )}
        </div>
        {dim && (
          <div className="absolute inset-0 grid place-items-center bg-white/25">
            <span className="flex items-center gap-1.5 rounded-full bg-night-900/85 px-3 py-1 text-[5cqw] font-bold uppercase tracking-wider text-white">
              <Lock className="h-[5cqw] w-[5cqw]" /> {state === "locked" ? "Locked" : state === "expired" ? "Expired" : "Revoked"}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
