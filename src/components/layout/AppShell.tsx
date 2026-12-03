"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Bell, Flame, LogOut, Menu, Palette, RotateCcw, Share2, UserRound, Users } from "lucide-react";
import { Logo, LogoMark } from "@/components/shared/Logo";
import { PlayerAvatar } from "@/components/avatar/PlayerAvatar";
import { signOut } from "@/lib/session";
import { serverAuth } from "@/lib/auth/server-auth";
import { ResourceIcon } from "@/components/shared/ResourceIcon";
import { Modal } from "@/components/shared/Modal";
import { Button } from "@/components/shared/Button";
import { LeagueBadge } from "@/components/leagues/LeagueBadge";
import { useGameStore } from "@/store/game-store";
import { useHydrated } from "@/store/use-hydrated";
import { useUi } from "@/store/ui-store";
import { levelProgress } from "@/lib/progression";
import { TIER_MAP } from "@/data/mock-leagues";
import { cn, fmt, recentWards, timeAgo } from "@/lib/utils";
import { RewardSync } from "@/components/eco/RewardSync";
import { CareerSync } from "@/components/career/CareerSync";
import { GameSync } from "@/components/eco/GameSync";
import { isActive, MOBILE_NAV, NAV, SECONDARY_NAV } from "./nav";

function Splash() {
  return (
    <div className="grid min-h-screen place-items-center bg-night-900">
      <motion.div animate={{ y: [0, -10, 0] }} transition={{ repeat: Infinity, duration: 1.4 }} className="flex flex-col items-center gap-4">
        <LogoMark size={56} />
        <p className="font-display text-lg font-semibold text-white/80">Loading your world…</p>
      </motion.div>
    </div>
  );
}

function Sidebar() {
  const pathname = usePathname();
  const { streak, league, profile, wardDays } = useGameStore();
  const tier = TIER_MAP[league.tier];
  return (
    <aside className="fixed inset-y-3 left-3 z-30 hidden w-[248px] flex-col overflow-y-auto rounded-[28px] bg-night-900 px-4 py-6 text-white shadow-lift lg:flex">
      <Logo dark href="/dashboard" className="px-2" />
      <nav className="mt-8 flex flex-col gap-1" aria-label="Main">
        {NAV.map((n) => {
          const active = isActive(pathname, n.href);
          return (
            <Link
              key={n.href}
              href={n.href}
              className={cn("group relative flex items-center gap-3 rounded-2xl px-3 py-2.5 font-semibold transition", active ? "bg-white/10 text-white" : "text-white/60 hover:bg-white/5 hover:text-white")}
              aria-current={active ? "page" : undefined}
            >
              {active && <motion.span layoutId="nav-pill" className="absolute left-0 top-2 bottom-2 w-1 rounded-full bg-gold-400" />}
              <n.icon className={cn("h-5 w-5", active ? "text-gold-400" : "")} />
              {n.label}
            </Link>
          );
        })}
        <p className="mb-1 mt-6 px-3 text-[11px] font-bold uppercase tracking-[0.18em] text-white/35">World</p>
        {SECONDARY_NAV.map((n) => {
          const active = isActive(pathname, n.href);
          return (
            <Link key={n.href} href={n.href} className={cn("flex items-center gap-3 rounded-2xl px-3 py-2.5 font-semibold transition", active ? "bg-white/10 text-white" : "text-white/60 hover:bg-white/5 hover:text-white")}>
              <n.icon className={cn("h-5 w-5", active ? "text-sky-300" : "")} />
              {n.label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto space-y-3">
        <Link href="/leagues" className="flex items-center gap-3 rounded-2xl bg-white/5 p-3 ring-1 ring-white/10 hover:bg-white/10">
          <LeagueBadge tier={league.tier} size={34} />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-white/50">Current league</p>
            <p className="font-display font-semibold">{tier.name} League</p>
          </div>
        </Link>
        <div className="rounded-2xl bg-gradient-to-br from-orange-500/25 to-rose-500/10 p-3 ring-1 ring-orange-400/25">
          <div className="flex items-center gap-2">
            <Flame className="h-5 w-5 text-orange-400" />
            <p className="font-display text-lg font-semibold">{streak.current}-day streak</p>
          </div>
          <div className="mt-2 flex gap-1" aria-label={`${recentWards(wardDays).length} daily challenges in the last 7 days`}>
            {Array.from({ length: 7 }, (_, i) => (
              <span key={i} className={cn("h-1.5 flex-1 rounded-full", i < recentWards(wardDays).length ? "bg-orange-400" : "bg-white/15")} />
            ))}
          </div>
          <p className="mt-1.5 text-xs text-white/55">Daily goal: {profile.dailyMinutes} min</p>
        </div>
      </div>
    </aside>
  );
}

function useClickAway(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && close();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close]);
  return ref;
}

function Notifications() {
  const router = useRouter();
  const { notifications, markAllRead, markRead } = useGameStore();
  const [open, setOpen] = useState(false);
  const ref = useClickAway(open, () => setOpen(false));
  const unread = notifications.filter((n) => !n.read).length;
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((o) => !o)} className="relative grid h-10 w-10 place-items-center rounded-2xl border border-line bg-white text-ink hover:bg-surface" aria-label={`Notifications (${unread} unread)`} aria-expanded={open}>
        <Bell className="h-5 w-5" />
        {unread > 0 && <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-rose-500 px-1 text-[11px] font-bold text-white">{unread}</span>}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="absolute right-0 top-12 z-50 w-[min(360px,calc(100vw-24px))] overflow-hidden rounded-3xl border border-line bg-white shadow-lift">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <p className="font-display text-lg font-semibold">Notifications</p>
              <button onClick={markAllRead} className="text-sm font-bold text-violet-600 hover:underline disabled:opacity-40" disabled={!unread}>
                Mark all read
              </button>
            </div>
            <ul className="max-h-96 overflow-y-auto">
              {notifications.length === 0 && <li className="p-6 text-center text-sm text-muted">You&apos;re all caught up.</li>}
              {notifications.slice(0, 12).map((n) => (
                <li key={n.id}>
                  <button
                    onClick={() => {
                      markRead(n.id);
                      setOpen(false);
                      if (n.href) router.push(n.href);
                    }}
                    className="flex w-full gap-3 px-4 py-3 text-left hover:bg-surface"
                  >
                    <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", n.read ? "bg-transparent" : "bg-violet-500")} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-bold text-ink">{n.title}</span>
                      <span className="block text-sm text-muted">{n.body}</span>
                      <span className="mt-0.5 block text-xs text-muted/70">{timeAgo(n.at)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ProfileMenu() {
  const router = useRouter();
  const { profile, resetDemo, xp } = useGameStore();
  const isDemo = useGameStore((s) => s.auth.isDemo);
  const toast = useUi((s) => s.toast);
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const ref = useClickAway(open, () => setOpen(false));
  const lvl = levelProgress(xp).level;

  const item = "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold hover:bg-surface";
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((o) => !o)} className="flex items-center gap-2 rounded-2xl border border-line bg-white py-1 pl-1 pr-1 hover:bg-surface sm:pr-3" aria-label="Profile menu" aria-expanded={open}>
        <PlayerAvatar size={32} />
        <span className="hidden text-left sm:block">
          <span className="block max-w-[120px] truncate text-sm font-bold leading-tight">{profile.name.split(" ")[0]}</span>
          <span className="block text-xs font-semibold text-muted">Level {lvl}</span>
        </span>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="absolute right-0 top-12 z-50 w-64 rounded-3xl border border-line bg-white p-2 shadow-lift">
            <div className="flex items-center gap-3 border-b border-line px-3 pb-3 pt-2">
              <PlayerAvatar size={40} />
              <div className="min-w-0">
                <p className="truncate font-bold">{profile.name}</p>
                <p className="truncate text-xs text-muted">{profile.email}</p>
              </div>
            </div>
            <div className="pt-2">
              <button className={item} onClick={() => { setOpen(false); router.push("/profile"); }}>
                <UserRound className="h-4 w-4 text-muted" /> View SkillProof profile
              </button>
              <button className={item} onClick={() => { setOpen(false); router.push("/portfolio"); }}>
                <Share2 className="h-4 w-4 text-muted" /> Shareable portfolio
              </button>
              <button className={item} onClick={() => { setOpen(false); router.push("/demo"); }}>
                <Users className="h-4 w-4 text-muted" /> Switch demo player
              </button>
              <button className={item} onClick={() => { setOpen(false); router.push("/avatar?edit=1"); }}>
                <Palette className="h-4 w-4 text-muted" /> Edit avatar
              </button>
              {isDemo && (
                <button className={item} onClick={() => { setOpen(false); setConfirm(true); }}>
                  <RotateCcw className="h-4 w-4 text-muted" /> Reset demo data
                </button>
              )}
              <button
                className={cn(item, "text-rose-600")}
                onClick={async () => {
                  setOpen(false);
                  await signOut();
                  router.push("/");
                }}
              >
                <LogOut className="h-4 w-4" /> Log out
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <Modal open={confirm} onClose={() => setConfirm(false)} title="Reset demo data?">
        <p className="text-muted">This restores the current demo player to their starting state. Your progress in this browser will be lost.</p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setConfirm(false)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              resetDemo();
              setConfirm(false);
              toast({ tone: "success", title: "Demo data reset", body: "Fresh demo world loaded." });
              router.push("/dashboard");
            }}
          >
            Reset
          </Button>
        </div>
      </Modal>
    </div>
  );
}

function TopBar() {
  const pathname = usePathname();
  const { xp, resources } = useGameStore();
  const lp = levelProgress(xp);
  const title = [...NAV, ...SECONDARY_NAV].find((n) => isActive(pathname, n.href))?.label ?? "SkillSprint";
  return (
    <header className="sticky top-0 z-20 bg-[#f2f0fb]/75 backdrop-blur-xl">
      <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
        <Link href="/dashboard" className="lg:hidden" aria-label="Home">
          <LogoMark size={34} />
        </Link>
        <h1 className="hidden font-display text-xl font-semibold lg:block">{title}</h1>

        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          <Link href="/profile" className="hidden items-center gap-2 rounded-2xl border border-line bg-white px-3 py-1.5 md:flex" title={`${fmt(lp.toNext)} XP to level ${lp.level + 1}`}>
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-violet-600 font-display text-sm font-bold text-white">{lp.level}</span>
            <span className="w-24">
              <span className="flex items-center justify-between text-xs font-bold">
                <span className="flex items-center gap-1">
                  <ResourceIcon kind="xp" size={12} /> {fmt(xp)}
                </span>
              </span>
              <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-surface-2">
                <span className="block h-full rounded-full bg-violet-600 transition-all" style={{ width: `${lp.pct * 100}%` }} />
              </span>
            </span>
          </Link>
          <Link href="/world" className="flex items-center gap-0.5 rounded-2xl border border-line bg-white px-1.5 py-1 sm:gap-1 sm:px-2" aria-label="Resources">
            {(["wood", "stone", "gold"] as const).map((k) => (
              <span key={k} className="flex items-center gap-1 rounded-xl px-1.5 py-1 text-sm font-bold tabular-nums" title={k}>
                <ResourceIcon kind={k} size={17} />
                <motion.span key={resources[k]} initial={{ y: -6, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
                  {fmt(resources[k])}
                </motion.span>
              </span>
            ))}
            <span className="hidden items-center gap-1 rounded-xl px-1.5 py-1 text-sm font-bold tabular-nums sm:flex" title="gems">
              <ResourceIcon kind="gems" size={17} /> {fmt(resources.gems)}
            </span>
          </Link>
          <Notifications />
          <ProfileMenu />
        </div>
      </div>
    </header>
  );
}

function BottomNav() {
  const pathname = usePathname();
  const [more, setMore] = useState(false);
  const inMore = ![...MOBILE_NAV].some((n) => isActive(pathname, n.href));
  return (
    <>
      <AnimatePresence>
        {more && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-30 bg-night-950/50 lg:hidden" onClick={() => setMore(false)}>
            <motion.nav
              initial={{ y: 40 }}
              animate={{ y: 0 }}
              exit={{ y: 40 }}
              onClick={(e) => e.stopPropagation()}
              className="absolute inset-x-3 bottom-[76px] grid grid-cols-3 gap-2 rounded-[24px] bg-night-900 p-3 text-white shadow-lift"
              aria-label="All sections"
            >
              {[...NAV, ...SECONDARY_NAV].map((n) => (
                <Link key={n.href} href={n.href} onClick={() => setMore(false)} className={cn("flex flex-col items-center gap-1 rounded-2xl p-3 text-center text-[11px] font-bold", isActive(pathname, n.href) ? "bg-white/10 text-gold-400" : "text-white/70 hover:bg-white/5")}>
                  <n.icon className="h-5 w-5" />
                  {n.short}
                </Link>
              ))}
            </motion.nav>
          </motion.div>
        )}
      </AnimatePresence>
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-night-900/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden" aria-label="Main">
        <div className="grid grid-cols-5">
          {MOBILE_NAV.map((n) => {
            const active = isActive(pathname, n.href);
            return (
              <Link key={n.href} href={n.href} className={cn("flex flex-col items-center gap-1 py-2.5 text-[10px] font-bold", active ? "text-gold-400" : "text-white/55")} aria-current={active ? "page" : undefined}>
                <n.icon className="h-5 w-5" />
                {n.short}
              </Link>
            );
          })}
          <button onClick={() => setMore((m) => !m)} className={cn("flex flex-col items-center gap-1 py-2.5 text-[10px] font-bold", more || inMore ? "text-gold-400" : "text-white/55")} aria-expanded={more}>
            <Menu className="h-5 w-5" />
            More
          </button>
        </div>
      </nav>
    </>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const hydrated = useHydrated();
  const { auth, onboarded, ensureDaily, logout } = useGameStore();
  const hasAvatar = useGameStore((s) => !!s.profile.avatarConfig);
  const ready = hydrated && auth.status === "authenticated" && onboarded && (hasAvatar || auth.isDemo);

  useEffect(() => {
    if (!hydrated) return;
    if (auth.status !== "authenticated") router.replace("/login");
    else if (!hasAvatar && !auth.isDemo) router.replace("/avatar");
    else if (!onboarded) router.replace("/onboarding");
    else ensureDaily();
  }, [hydrated, auth.status, auth.isDemo, hasAvatar, onboarded, router, ensureDaily]);

  // A server session can expire independently of the saved world: confirm it once per visit.
  useEffect(() => {
    if (!hydrated || auth.status !== "authenticated" || auth.mode !== "server") return;
    let alive = true;
    serverAuth
      .me()
      .then((u) => {
        if (alive && !u) {
          logout();
          router.replace("/login");
        }
      })
      .catch(() => undefined); // backend unreachable or restarting: keep the learner signed in
    return () => {
      alive = false;
    };
  }, [hydrated, auth.status, auth.mode, logout, router]);

  if (!ready) return <Splash />;

  return (
    <div className="relative min-h-screen bg-[#f2f0fb]">
      <div className="pointer-events-none fixed -right-40 -top-40 h-[520px] w-[520px] rounded-full bg-violet-300/30 blur-[120px]" aria-hidden />
      <div className="pointer-events-none fixed -bottom-40 left-1/3 h-[420px] w-[420px] rounded-full bg-sky-200/40 blur-[120px]" aria-hidden />
      <Sidebar />
      <div className="relative lg:pl-[272px]">
        <TopBar />
        <main className="mx-auto w-full max-w-[1400px] px-4 pb-28 pt-6 sm:px-6 lg:pb-12">{children}</main>
      </div>
      <BottomNav />
      <RewardSync />
      <CareerSync />
      <GameSync />
    </div>
  );
}
