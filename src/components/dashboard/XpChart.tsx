"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

export interface ChartPoint {
  label: string;
  value: number;
}

/** Catmull-Rom → cubic Bézier, so the line passes smoothly through every point. */
function smoothPath(pts: [number, number][]) {
  if (pts.length < 2) return "";
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0]},${c1[1]} ${c2[0]},${c2[1]} ${p2[0]},${p2[1]}`;
  }
  return d;
}

const W = 560;
const H = 220;
const PAD = { l: 34, r: 18, t: 34, b: 30 };

export function XpChart({ series }: { series: Record<string, ChartPoint[]> }) {
  const keys = Object.keys(series);
  const [key, setKey] = useState(keys[0]);
  const [hover, setHover] = useState<number | null>(null);
  const data = series[key];
  const max = Math.max(50, ...data.map((d) => d.value));
  const nice = Math.ceil(max / 50) * 50;
  const x = (i: number) => PAD.l + (i * (W - PAD.l - PAD.r)) / Math.max(1, data.length - 1);
  const y = (v: number) => PAD.t + (1 - v / nice) * (H - PAD.t - PAD.b);
  const pts = data.map((d, i) => [x(i), y(d.value)] as [number, number]);
  const line = smoothPath(pts);
  const area = `${line} L${x(data.length - 1)},${H - PAD.b} L${x(0)},${H - PAD.b} Z`;
  const showAllLabels = data.length <= 7;

  return (
    <div>
      <div className="mb-2 flex justify-end">
        <div className="flex gap-1 rounded-2xl bg-surface p-1">
          {keys.map((k) => (
            <button key={k} onClick={() => setKey(k)} className={cn("rounded-xl px-3 py-1 text-xs font-bold transition", k === key ? "bg-violet-600 text-white shadow-soft" : "text-muted hover:text-ink")}>
              {k}
            </button>
          ))}
        </div>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full overflow-visible" role="img" aria-label={`XP earned, ${key}`} onMouseLeave={() => setHover(null)}>
        <defs>
          <linearGradient id="xp-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#7c3aed" stopOpacity={0.28} />
            <stop offset="100%" stopColor="#7c3aed" stopOpacity={0} />
          </linearGradient>
        </defs>
        {[0, 0.5, 1].map((f) => (
          <g key={f}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(nice * f)} y2={y(nice * f)} stroke="#e3e8f4" strokeDasharray="4 6" />
            <text x={PAD.l - 8} y={y(nice * f) + 4} textAnchor="end" fontSize={11} fill="#8a91b3" fontWeight={600}>
              {Math.round(nice * f)}
            </text>
          </g>
        ))}
        <motion.path key={`a-${key}`} d={area} fill="url(#xp-fill)" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6 }} />
        <motion.path key={`l-${key}`} d={line} fill="none" stroke="#7c3aed" strokeWidth={3} strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }} />
        {data.map((d, i) => {
          const active = hover === i;
          const labelled = showAllLabels || active || i === data.length - 1;
          return (
            <g key={`${key}-${i}`} onMouseEnter={() => setHover(i)}>
              <rect x={x(i) - 16} y={PAD.t - 10} width={32} height={H - PAD.t - PAD.b + 10} fill="transparent" />
              <motion.circle cx={x(i)} cy={y(d.value)} r={active ? 7 : 5} fill="#fff" stroke="#7c3aed" strokeWidth={3} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.3 + i * 0.04 }} />
              {labelled && (
                <motion.g initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 + i * 0.04 }}>
                  <rect x={x(i) - 20} y={y(d.value) - 32} width={40} height={20} rx={8} fill={active || i === data.length - 1 ? "#7c3aed" : "#fff"} stroke="#e3e8f4" />
                  <text x={x(i)} y={y(d.value) - 18} textAnchor="middle" fontSize={11} fontWeight={700} fill={active || i === data.length - 1 ? "#fff" : "#171a3d"}>
                    {d.value}
                  </text>
                </motion.g>
              )}
              {(showAllLabels || i % 2 === 1) && (
                <text x={x(i)} y={H - 8} textAnchor="middle" fontSize={11} fill="#8a91b3" fontWeight={600}>
                  {d.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
