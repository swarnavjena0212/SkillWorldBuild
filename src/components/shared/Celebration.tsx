"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Trophy } from "lucide-react";
import { useUi } from "@/store/ui-store";
import { ResourceIcon } from "./ResourceIcon";
import { Button } from "./Button";
import { BADGE_MAP } from "@/data/badges";
import { BadgeGlyph } from "./BadgeGlyph";
import { seeded } from "@/lib/utils";

const rand = seeded(7);
const CONFETTI = Array.from({ length: 28 }, (_, i) => ({
  x: (rand() - 0.5) * 520,
  y: -120 - rand() * 260,
  r: rand() * 540 - 270,
  color: ["#fcc93f", "#8b5cf6", "#10b981", "#f43f5e", "#38bdf8"][i % 5],
  w: 6 + rand() * 6,
  delay: rand() * 0.15,
}));

/** Full-screen reward moment after a solved challenge or passed project. */
export function Celebration() {
  const { celebration: c, closeCelebration } = useUi();
  const items = c
    ? ([
        ["xp", c.reward.xp],
        ["wood", c.reward.wood],
        ["stone", c.reward.stone],
        ["gold", c.reward.gold],
      ] as const).filter(([, v]) => v)
    : [];

  return (
    <AnimatePresence>
      {c && (
        <motion.div
          className="fixed inset-0 z-[90] grid place-items-center bg-night-950/70 p-4 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={closeCelebration}
          role="dialog"
          aria-modal="true"
          aria-label={c.title}
        >
          <motion.div
            className="relative w-full max-w-md overflow-visible rounded-[28px] bg-gradient-to-b from-night-800 to-night-900 p-7 text-center text-white shadow-lift ring-1 ring-white/10"
            initial={{ scale: 0.8, y: 30 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.9, opacity: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 20 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pointer-events-none absolute left-1/2 top-24">
              {CONFETTI.map((p, i) => (
                <motion.span
                  key={i}
                  className="absolute block rounded-sm"
                  style={{ width: p.w, height: p.w * 0.5, background: p.color }}
                  initial={{ x: 0, y: 0, opacity: 1, rotate: 0 }}
                  animate={{ x: p.x, y: [p.y, p.y + 420], opacity: [1, 1, 0], rotate: p.r }}
                  transition={{ duration: 1.8, delay: p.delay, ease: "easeOut" }}
                />
              ))}
            </div>
            <motion.div
              className="mx-auto -mt-16 grid h-24 w-24 place-items-center rounded-full bg-gradient-to-b from-gold-300 to-gold-500 shadow-[0_0_60px_rgba(252,201,63,0.6)]"
              initial={{ rotate: -20, scale: 0 }}
              animate={{ rotate: 0, scale: 1 }}
              transition={{ type: "spring", delay: 0.1 }}
            >
              <Trophy className="h-11 w-11 text-night-900" strokeWidth={2.2} />
            </motion.div>
            <h2 className="mt-4 text-3xl font-bold">{c.title}</h2>
            <p className="mt-1 text-white/70">{c.subtitle}</p>

            <div className="mt-6 grid grid-cols-2 gap-2.5">
              {items.map(([k, v], i) => (
                <motion.div
                  key={k}
                  className="flex items-center justify-center gap-2 rounded-2xl bg-white/8 py-3 ring-1 ring-white/10"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.25 + i * 0.08 }}
                >
                  <ResourceIcon kind={k} size={22} />
                  <span className="font-display text-xl font-semibold">+{v}</span>
                  <span className="text-sm capitalize text-white/60">{k === "xp" ? "XP" : k}</span>
                </motion.div>
              ))}
              {!!c.reward.leaguePoints && (
                <motion.div
                  className="col-span-2 rounded-2xl bg-violet-500/20 py-2.5 text-sm font-semibold text-violet-200 ring-1 ring-violet-400/30"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.6 }}
                >
                  +{c.reward.leaguePoints} league points
                </motion.div>
              )}
            </div>

            {c.levelUp && (
              <motion.p className="mt-4 rounded-2xl bg-gold-400/15 py-2.5 font-display text-lg font-semibold text-gold-300 ring-1 ring-gold-400/30" initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.7 }}>
                Level up! You reached level {c.levelUp}
              </motion.p>
            )}
            {!!c.badges?.length && (
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {c.badges.map((id) => (
                  <span key={id} className="inline-flex items-center gap-2 rounded-full bg-white/10 py-1 pl-1 pr-3 text-sm font-semibold">
                    <BadgeGlyph icon={BADGE_MAP[id].icon} color={BADGE_MAP[id].color} size={26} />
                    {BADGE_MAP[id].name}
                  </span>
                ))}
              </div>
            )}
            <Button variant="gold" size="lg" className="mt-7 w-full" onClick={closeCelebration} autoFocus>
              Collect rewards
            </Button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
