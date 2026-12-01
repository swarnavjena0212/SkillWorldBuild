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
  ["Showcase", "#showcase"],
  ["Skills", "#skills"],
  ["Leagues", "#leagues"],
  ["FAQ", "#faq"],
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
          scrolled ? "border-white/10 bg-night-950/75 shadow-[0_10px_40px_-12px_rgba(0,0,0,0.6)] backdrop-blur-xl" : "border-white/5 bg-white/[0.03] backdrop-blur-md",
        )}
        aria-label="Main"
      >
        <Logo dark className="pl-1" />
        <div className="hidden items-center gap-1 md:flex">
          {LINKS.map(([l, h]) => (
            <a key={h} href={h} className="rounded-full px-3.5 py-1.5 text-sm font-semibold text-white/65 transition hover:bg-white/10 hover:text-white">
              {l}
            </a>
          ))}
        </div>
        <div className="flex items-center gap-2">
          {hydrated && signedIn ? (
            <ButtonLink href="/dashboard" variant="gold" size="sm" className="rounded-full">
              <span className="sm:hidden">Play</span>
              <span className="hidden sm:inline">Continue playing</span>
            </ButtonLink>
          ) : (
            <>
              <Link href="/login" className="hidden rounded-full px-3.5 py-1.5 text-sm font-semibold text-white/75 hover:text-white sm:block">
                Log in
              </Link>
              <ButtonLink href="/signup" variant="primary" size="sm" className="rounded-full shadow-[0_0_24px_rgba(124,58,237,0.55)]">
                Start free
              </ButtonLink>
            </>
          )}
          <button onClick={() => setOpen((o) => !o)} className="grid h-9 w-9 place-items-center rounded-full text-white/80 hover:bg-white/10 md:hidden" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open}>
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
            className="mx-auto mt-2 max-w-6xl rounded-3xl border border-white/10 bg-night-950/90 p-3 backdrop-blur-xl md:hidden"
          >
            {LINKS.map(([l, h]) => (
              <a key={h} href={h} onClick={() => setOpen(false)} className="block rounded-2xl px-4 py-3 font-semibold text-white/80 hover:bg-white/10">
                {l}
              </a>
            ))}
            <Link href="/login" onClick={() => setOpen(false)} className="block rounded-2xl px-4 py-3 font-semibold text-white/80 hover:bg-white/10">
              Log in
            </Link>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
