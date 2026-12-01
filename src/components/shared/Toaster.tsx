"use client";

import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, Info, Sparkles, TriangleAlert, X } from "lucide-react";
import { useUi } from "@/store/ui-store";
import { cn } from "@/lib/utils";

const ICONS = { success: CheckCircle2, info: Info, warning: TriangleAlert, reward: Sparkles };
const TONES = {
  success: "text-emerald-500",
  info: "text-sky-500",
  warning: "text-amber-500",
  reward: "text-gold-500",
};

export function Toaster() {
  const { toasts, dismiss } = useUi();
  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-[100] flex flex-col items-center gap-2 px-4 sm:top-auto sm:bottom-6 sm:right-6 sm:left-auto sm:items-end" aria-live="polite">
      <AnimatePresence>
        {toasts.map((t) => {
          const Icon = ICONS[t.tone];
          return (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border border-white/10 bg-night-900 p-4 text-white shadow-lift"
            >
              <Icon className={cn("mt-0.5 h-5 w-5 shrink-0", TONES[t.tone])} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold">{t.title}</p>
                {t.body && <p className="mt-0.5 text-sm text-white/70">{t.body}</p>}
              </div>
              <button onClick={() => dismiss(t.id)} className="text-white/50 hover:text-white" aria-label="Dismiss">
                <X className="h-4 w-4" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
