"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";

const ITEMS = [
  ["Is SkillSprint free?", "Daily challenges, your world, basic leagues and one project per skill are free. Optional packs and cosmetics will come later. Nothing you can buy improves your rank."],
  ["What can I learn right now?", "SQL is fully playable: 7 learning paths from SELECT to window functions, plus a real-data project. Python and Excel open next season, then DSA, Business Strategy, Product Management and more."],
  ["Can my house be destroyed?", "Never. Weekly events cause cosmetic, temporary damage that stops at 40% condition. One short recovery challenge repairs it, and other players can't touch your world."],
  ["How do leagues work?", "Each week you're placed with about 20 learners at your tier. Points come from correct answers, scaled by difficulty and consistency. Wrong answers and replays earn nothing, so spam never wins."],
  ["What if I miss a day?", "Nothing you built is taken away. You earn fewer protective wards that week, so events hit a little harder, and you can repair everything afterwards."],
  ["How is this different from a course?", "Courses give certificates; SkillSprint gives evidence. Your SkillProof profile shows challenges solved, accuracy and scored projects, which says far more about what you can do."],
];

export function Faq() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <div className="mx-auto max-w-3xl divide-y divide-white/10 rounded-[28px] border border-white/10 bg-white/[0.03]">
      {ITEMS.map(([q, a], i) => {
        const on = open === i;
        return (
          <div key={q}>
            <button onClick={() => setOpen(on ? null : i)} className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left" aria-expanded={on}>
              <span className="font-display text-lg font-semibold text-white">{q}</span>
              <motion.span animate={{ rotate: on ? 45 : 0 }} className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-full", on ? "bg-violet-500 text-white" : "bg-white/10 text-white/70")}>
                <Plus className="h-4 w-4" />
              </motion.span>
            </button>
            <AnimatePresence initial={false}>
              {on && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }} className="overflow-hidden">
                  <p className="px-6 pb-5 text-white/65">{a}</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}
