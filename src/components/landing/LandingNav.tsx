"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Menu, X } from "lucide-react";
import { Logo } from "@/components/shared/Logo";
import { ButtonLink } from "@/components/shared/Button";
import { useGameStore } from "@/store/game-store";
import { useHydrated } from "@/store/use-hydrated";
import { cn } from "@/lib/utils";

const LINKS = [
  ["How it works", "#how"],
  ["AI Mentor", "#mentor"],
  ["Skills", "#skills"],
  ["Your world", "#world"],
  ["Demo players", "/demo"],
] as const;

/** Floating glass pill nav that tightens once the page scrolls. */
export function LandingNav() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const hydrated = useHydrated();
  const signedIn = useGameStore((s) => s.auth.status === "authenticated" && s.onboarded);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div className="fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-6 sm:pt-4">
      <motion.nav
        initial={{ y: -30, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className={cn(
          "mx-auto flex max-w-6xl items-center justify-between rounded-full border px-3 py-2 transition-all duration-300 sm:px-4",
          scrolled ? "border-line bg-white/85 shadow-[0_10px_40px_-18px_rgba(23,26,61,0.35)] backdrop-blur-xl" : "border-transparent bg-white/60 backdrop-blur-md",
        )}
        aria-label="Main"
      >
        <Logo className="pl-1" />
        <div className="hidden items-center gap-1 md:flex">
          {LINKS.map(([l, h]) => (
            <a key={h} href={h} className="rounded-full px-3.5 py-1.5 text-sm font-semibold text-muted transition hover:bg-surface hover:text-ink">
              {l}
            </a>
          ))}
        </div>
        <div className="flex items-center gap-2">
          {hydrated && signedIn ? (
            <ButtonLink href="/dashboard" variant="primary" size="sm" className="rounded-full">
              <span className="sm:hidden">Open</span>
              <span className="hidden sm:inline">Continue learning</span>
            </ButtonLink>
          ) : (
            <>
              <Link href="/login" className="hidden rounded-full px-3.5 py-1.5 text-sm font-semibold text-ink hover:text-violet-700 sm:block">
                Log in
              </Link>
              <ButtonLink href="/signup" variant="primary" size="sm" className="rounded-full">
                Start learning
              </ButtonLink>
            </>
          )}
          <button onClick={() => setOpen((o) => !o)} className="grid h-9 w-9 place-items-center rounded-full text-ink hover:bg-surface md:hidden" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open}>
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </motion.nav>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            transition={{ duration: 0.2 }}
            className="mx-auto mt-2 max-w-6xl rounded-3xl border border-line bg-white/95 p-3 shadow-lift backdrop-blur-xl md:hidden"
          >
            {LINKS.map(([l, h]) => (
              <a key={h} href={h} onClick={() => setOpen(false)} className="block rounded-2xl px-4 py-3 font-semibold text-ink hover:bg-surface">
                {l}
              </a>
            ))}
            <Link href="/login" onClick={() => setOpen(false)} className="block rounded-2xl px-4 py-3 font-semibold text-ink hover:bg-surface">
              Log in
            </Link>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
