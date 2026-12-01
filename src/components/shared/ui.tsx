"use client";

import { motion } from "framer-motion";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Panel({ className, children, as: Tag = "section" }: { className?: string; children: ReactNode; as?: "section" | "div" | "article" }) {
  return <Tag className={cn("rounded-3xl border border-line bg-white p-5 shadow-soft sm:p-6", className)}>{children}</Tag>;
}

export function SectionTitle({ title, action, kicker }: { title: string; action?: ReactNode; kicker?: string }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-3">
      <div>
        {kicker && <p className="mb-0.5 text-xs font-bold uppercase tracking-[0.14em] text-violet-600">{kicker}</p>}
        <h2 className="text-xl font-semibold text-ink">{title}</h2>
      </div>
      {action}
    </div>
  );
}

export function ProgressBar({ value, className, color = "bg-violet-600", track = "bg-surface-2", height = "h-2.5" }: { value: number; className?: string; color?: string; track?: string; height?: string }) {
  return (
    <div className={cn("w-full overflow-hidden rounded-full", track, height, className)} role="progressbar" aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100}>
      <motion.div
        className={cn("h-full rounded-full", color)}
        initial={false}
        animate={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }}
        transition={{ type: "spring", stiffness: 80, damping: 18 }}
      />
    </div>
  );
}

export function Ring({ value, size = 56, stroke = 6, color = "#7c3aed", track = "#e3e8f4", children }: { value: number; size?: number; stroke?: number; color?: string; track?: string; children?: ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          initial={false}
          animate={{ strokeDashoffset: c * (1 - Math.max(0, Math.min(1, value))) }}
          transition={{ type: "spring", stiffness: 60, damping: 16 }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  );
}

export function Chip({ children, className, tone = "neutral" }: { children: ReactNode; className?: string; tone?: "neutral" | "violet" | "emerald" | "gold" | "rose" | "amber" | "sky" | "dark" }) {
  const tones = {
    neutral: "bg-surface-2 text-muted",
    violet: "bg-violet-100 text-violet-700",
    emerald: "bg-emerald-100 text-emerald-700",
    gold: "bg-gold-200 text-gold-600",
    rose: "bg-rose-100 text-rose-700",
    amber: "bg-amber-100 text-amber-700",
    sky: "bg-sky-100 text-sky-700",
    dark: "bg-white/10 text-white",
  };
  return <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold", tones[tone], className)}>{children}</span>;
}

export const difficultyTone = (d: string) => (d === "Easy" ? "emerald" : d === "Medium" ? "amber" : "rose") as "emerald" | "amber" | "rose";

export function Stat({ label, value, icon, sub }: { label: string; value: ReactNode; icon?: ReactNode; sub?: ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      {icon && <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-surface">{icon}</div>}
      <div className="min-w-0">
        <p className="text-xs font-semibold text-muted">{label}</p>
        <p className="font-display text-xl font-semibold leading-tight text-ink">{value}</p>
        {sub && <p className="text-xs text-muted">{sub}</p>}
      </div>
    </div>
  );
}
