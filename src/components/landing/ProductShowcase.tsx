"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { House, CheckCircle2, Flame, Shield, Swords, Trophy, UserRound } from "lucide-react";
import { IsoWorld } from "@/components/world/IsoWorld";
import { Avatar } from "@/components/shared/Avatar";
import { ResourceIcon } from "@/components/shared/ResourceIcon";
import { LeagueBadge } from "@/components/leagues/LeagueBadge";
import { cn } from "@/lib/utils";
import type { AvatarId } from "@/types/game";

const TABS = [
  { id: "world", label: "My World", icon: House, caption: "Every correct answer becomes wood, stone and gold for your house." },
  { id: "arena", label: "Practice Arena", icon: Swords, caption: "Real SQL problems with instant, check-by-check feedback." },
  { id: "leagues", label: "Weekly Leagues", icon: Trophy, caption: "Race 19 learners. Correct, harder answers climb fastest." },
  { id: "proof", label: "SkillProof", icon: UserRound, caption: "A portfolio of what you can actually do, ready to share." },
] as const;
type TabId = (typeof TABS)[number]["id"];

const DURATION = 6000;

const BOARD: { n: string; a: AvatarId; p: number; you?: boolean }[] = [
  { n: "Riya Kapoor", a: "luna", p: 1984 },
  { n: "Mateo Silva", a: "blaze", p: 1871 },
  { n: "You", a: "nova", p: 1846, you: true },
  { n: "Hana Sato", a: "sage", p: 1790 },
  { n: "Kwame Mensah", a: "atlas", p: 1702 },
];

function Panel({ id }: { id: TabId }) {
  if (id === "world")
    return (
      <div className="relative h-full">
        <IsoWorld buildings={{ foundation: 2, walls: 3, roof: 2, windows: 2, garden: 2, fence: 1, furniture: 2, workshop: 0 }} view="hero" className="h-full" />
        <div className="absolute left-4 top-4 rounded-2xl bg-night-900/85 p-3 text-white ring-1 ring-white/10 backdrop-blur">
          <p className="text-[10px] font-bold uppercase tracking-wider text-white/50">House level 4</p>
          <p className="font-display text-lg font-semibold">Two-Storey House</p>
          <p className="mt-1 flex items-center gap-1.5 text-xs font-semibold">
            <Shield className="h-3.5 w-3.5 text-sky-300" /> Defence 82%
          </p>
        </div>
        <div className="absolute bottom-4 right-4 flex gap-1.5 rounded-2xl bg-white/90 p-2 text-sm font-bold shadow-lift">
          {(["wood", "stone", "gold"] as const).map((k, i) => (
            <span key={k} className="flex items-center gap-1 px-1.5">
              <ResourceIcon kind={k} size={15} /> {[240, 160, 95][i]}
            </span>
          ))}
        </div>
      </div>
    );
  if (id === "arena")
    return (
      <div className="grid h-full gap-4 bg-night-950 p-5 sm:grid-cols-[1fr_1.2fr]">
        <div className="text-white">
          <span className="rounded-full bg-amber-400/15 px-2.5 py-0.5 text-xs font-bold text-amber-300">Medium · Aggregations</span>
          <h3 className="mt-3 text-2xl font-semibold">Top five customers</h3>
          <p className="mt-2 text-sm text-white/60">Find the top five customers by total purchase amount.</p>
          <div className="mt-4 space-y-2">
            {["Joins customers and orders", "Totals spend with SUM()", "Sorts highest first", "Returns only five rows"].map((c, i) => (
              <motion.p key={c} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.4 + i * 0.15 }} className="flex items-center gap-2 text-sm font-semibold text-emerald-300">
                <CheckCircle2 className="h-4 w-4" /> {c}
              </motion.p>
            ))}
          </div>
        </div>
        <pre className="overflow-hidden rounded-2xl bg-night-900 p-4 font-mono text-[12.5px] leading-6 text-white/85 ring-1 ring-white/10">
          <span className="text-violet-300">SELECT</span> c.name,{"\n"}
          {"       "}
          <span className="text-sky-300">SUM</span>(o.total_amount) <span className="text-violet-300">AS</span> spent{"\n"}
          <span className="text-violet-300">FROM</span> customers c{"\n"}
          <span className="text-violet-300">JOIN</span> orders o{"\n"}
          {"  "}
          <span className="text-violet-300">ON</span> c.customer_id = o.customer_id{"\n"}
          <span className="text-violet-300">GROUP BY</span> c.customer_id, c.name{"\n"}
          <span className="text-violet-300">ORDER BY</span> spent <span className="text-violet-300">DESC</span>{"\n"}
          <span className="text-violet-300">LIMIT</span> <span className="text-gold-300">5</span>;
        </pre>
      </div>
    );
  if (id === "leagues")
    return (
      <div className="flex h-full items-center justify-center bg-gradient-to-br from-night-900 to-night-800 p-5">
        <div className="w-full max-w-md">
          <div className="mb-3 flex items-center gap-3 text-white">
            <LeagueBadge tier="gold" size={40} />
            <div>
              <p className="font-display text-lg font-semibold">Gold League</p>
              <p className="text-xs text-white/50">2d 14h left · top 5 promote</p>
            </div>
          </div>
          {BOARD.map((r, i) => (
            <motion.div
              key={r.n}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.08 }}
              className={cn("mb-1.5 flex items-center gap-3 rounded-2xl px-3 py-2 text-white", r.you ? "bg-violet-600 shadow-glow" : "bg-white/5")}
            >
              <span className="w-5 text-center font-display font-semibold text-white/70">{i + 1}</span>
              <Avatar id={r.a} size={28} />
              <span className="flex-1 text-sm font-semibold">{r.n}</span>
              <span className="font-display font-semibold tabular-nums">{r.p.toLocaleString("en-US")}</span>
            </motion.div>
          ))}
        </div>
      </div>
    );
  return (
    <div className="flex h-full items-center justify-center bg-surface p-5">
      <div className="w-full max-w-md rounded-3xl bg-white p-5 shadow-lift">
        <div className="flex items-center gap-3">
          <Avatar id="pixel" size={56} />
          <div>
            <p className="font-display text-xl font-semibold">Dev Patel</p>
            <p className="text-xs text-muted">SQL Intermediate · Platinum League</p>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          {[
            ["112", "Challenges"],
            ["86%", "Accuracy"],
            ["3", "Projects"],
          ].map(([v, l]) => (
            <div key={l} className="rounded-2xl bg-surface p-2">
              <p className="font-display text-xl font-semibold">{v}</p>
              <p className="text-[10px] font-bold text-muted">{l}</p>
            </div>
          ))}
        </div>
        <div className="mt-3 flex items-center justify-between rounded-2xl bg-emerald-50 p-3 text-sm">
          <span className="font-semibold">Retail Performance Analysis</span>
          <span className="font-bold text-emerald-700">92/100</span>
        </div>
        <p className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-orange-600">
          <Flame className="h-3.5 w-3.5" /> 34-day best streak
        </p>
      </div>
    </div>
  );
}

/** Browser-framed tour of the product that auto-advances and pauses on hover. */
export function ProductShowcase() {
  const [active, setActive] = useState<TabId>("world");
  const [paused, setPaused] = useState(false);
  const [cycle, setCycle] = useState(0);

  useEffect(() => {
    if (paused) return;
    const t = setTimeout(() => {
      setActive((a) => TABS[(TABS.findIndex((x) => x.id === a) + 1) % TABS.length].id);
      setCycle((c) => c + 1);
    }, DURATION);
    return () => clearTimeout(t);
  }, [active, paused, cycle]);

  const select = (id: TabId) => {
    setActive(id);
    setCycle((c) => c + 1);
  };
  const tab = TABS.find((t) => t.id === active)!;

  return (
    <div onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <div className="overflow-hidden rounded-[28px] border border-white/10 bg-night-900 shadow-[0_50px_120px_-40px_rgba(124,58,237,0.55)]">
        <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3">
          <div className="flex gap-1.5">
            <span className="h-3 w-3 rounded-full bg-rose-400/80" />
            <span className="h-3 w-3 rounded-full bg-amber-400/80" />
            <span className="h-3 w-3 rounded-full bg-emerald-400/80" />
          </div>
          <div className="mx-auto hidden rounded-full bg-white/5 px-4 py-1 font-mono text-xs text-white/50 sm:block">skillsprint.app/{active}</div>
          <span className="flex items-center gap-1.5 text-xs font-bold text-emerald-300">
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" /> Live demo
          </span>
        </div>
        <div className="relative aspect-[16/10] sm:aspect-[16/8]">
          <AnimatePresence mode="wait">
            <motion.div key={active} className="absolute inset-0" initial={{ opacity: 0, scale: 0.985 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.01 }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}>
              <Panel id={active} />
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap justify-center gap-2" role="tablist">
        {TABS.map((t) => {
          const on = t.id === active;
          return (
            <button
              key={t.id}
              role="tab"
              aria-selected={on}
              onClick={() => select(t.id)}
              className={cn("relative flex items-center gap-2 overflow-hidden rounded-full border px-4 py-2 text-sm font-semibold transition", on ? "border-violet-400/50 bg-violet-500/15 text-white" : "border-white/10 bg-white/5 text-white/60 hover:text-white")}
            >
              <t.icon className="h-4 w-4" />
              {t.label}
              {on && !paused && (
                <motion.span key={cycle} className="absolute bottom-0 left-0 h-0.5 bg-gold-400" initial={{ width: "0%" }} animate={{ width: "100%" }} transition={{ duration: DURATION / 1000, ease: "linear" }} />
              )}
            </button>
          );
        })}
      </div>
      <AnimatePresence mode="wait">
        <motion.p key={tab.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-4 text-center text-white/60">
          {tab.caption}
        </motion.p>
      </AnimatePresence>
    </div>
  );
}
