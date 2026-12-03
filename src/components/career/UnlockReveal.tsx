"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/shared/Button";
import { CareerCard } from "@/components/career/CareerCard";
import { TIER_LABEL, fmtDate, type CareerCardData } from "@/lib/career";

/** Celebrates newly unlocked cards one at a time. With reduced motion it simply fades in. */
export function UnlockReveal({ card, holder, onClose }: { card: CareerCardData | null; holder: string; onClose: () => void }) {
  const reduce = useReducedMotion();
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!card) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [card, onClose]);
  return (
    <AnimatePresence>
      {card && (
        <motion.div className="fixed inset-0 z-[70] grid place-items-center bg-night-950/75 p-4 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          role="dialog" aria-modal="true" aria-labelledby="unlock-title">
          <div className="relative w-full max-w-sm text-center text-white">
            <button ref={closeRef} onClick={onClose} className="absolute -top-2 right-0 rounded-full p-2 text-white/70 hover:bg-white/10 hover:text-white" aria-label="Close">
              <X className="h-5 w-5" />
            </button>
            <p className="text-sm font-bold uppercase tracking-[0.2em] text-violet-200">Career Card unlocked</p>
            <motion.div className="mx-auto mt-5 w-fit"
              initial={reduce ? { opacity: 0 } : { opacity: 0, rotateY: 90, scale: 0.85 }}
              animate={reduce ? { opacity: 1 } : { opacity: 1, rotateY: 0, scale: 1 }}
              transition={reduce ? { duration: 0.2 } : { type: "spring", stiffness: 120, damping: 14, delay: 0.1 }}
              style={{ perspective: 900 }}>
              <CareerCard title={card.title} tier={card.tier} category={card.category} skill={card.skill_category} motif={card.design.motif} holder={holder} reference={card.reference} issued={fmtDate(card.unlocked_at)} size="lg" />
            </motion.div>
            <h2 id="unlock-title" className="mt-6 font-display text-2xl font-bold">{card.title}</h2>
            <p className="mt-1 text-white/75">{TIER_LABEL[card.tier]} card, earned from work SkillSprint verified.</p>
            {card.reward?.xp ? <p className="mt-2 text-sm font-semibold text-amber-200">+{card.reward.xp} XP and resources are on their way to your world.</p> : null}
            <Button className="mt-5" onClick={onClose}>See the evidence</Button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
