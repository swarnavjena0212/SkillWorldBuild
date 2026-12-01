"use client";

import { motion } from "framer-motion";
import type { ReactNode } from "react";

const TONES = {
  violet: { bg: "bg-violet-50", ring: "#7c3aed", track: "#e9ddff", text: "text-violet-700" },
  emerald: { bg: "bg-emerald-50", ring: "#10b981", track: "#c9f2e1", text: "text-emerald-700" },
  gold: { bg: "bg-amber-50", ring: "#f4ac1b", track: "#fbe7b6", text: "text-amber-700" },
  sky: { bg: "bg-sky-50", ring: "#0ea5e9", track: "#cdeafb", text: "text-sky-700" },
  rose: { bg: "bg-rose-50", ring: "#f43f5e", track: "#fdd5dc", text: "text-rose-700" },
};

/** Pastel stat card with a ring gauge, e.g. "10 / 18 concepts". */
export function RingStat({ value, max, display, sub, label, tone = "violet", delay = 0 }: { value: number; max: number; display: ReactNode; sub?: ReactNode; label: string; tone?: keyof typeof TONES; delay?: number }) {
  const t = TONES[tone];
  const size = 64;
  const stroke = 6;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(1, max ? value / max : 0));
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className={`flex items-center gap-3 rounded-3xl ${t.bg} p-3.5 ring-1 ring-white/70 transition hover:-translate-y-0.5 hover:shadow-soft`}
    >
      <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle cx={size / 2} cy={size / 2} r={r} stroke={t.track} strokeWidth={stroke} fill="none" />
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={t.ring}
            strokeWidth={stroke}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={c}
            initial={{ strokeDashoffset: c }}
            animate={{ strokeDashoffset: c * (1 - pct) }}
            transition={{ delay: delay + 0.15, duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
          />
        </svg>
        <span className="absolute inset-0 grid place-items-center text-center leading-none">
          <span>
            <span className={`block font-display text-lg font-bold ${t.text}`}>{display}</span>
            {sub && <span className="block text-[10px] font-bold text-muted">{sub}</span>}
          </span>
        </span>
      </div>
      <p className="text-sm font-bold leading-snug text-ink">{label}</p>
    </motion.div>
  );
}
