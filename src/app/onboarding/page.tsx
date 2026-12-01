"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Bell, BellRing, Check, Clock, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/shared/Button";
import { Logo } from "@/components/shared/Logo";
import { Avatar, AVATARS, AVATAR_IDS } from "@/components/shared/Avatar";
import { Chip, ProgressBar } from "@/components/shared/ui";
import { IsoWorld } from "@/components/world/IsoWorld";
import { INTERESTS, SKILL_CATALOG } from "@/modules/skills/catalog";
import { useGameStore } from "@/store/game-store";
import { useHydrated } from "@/store/use-hydrated";
import { useUi } from "@/store/ui-store";
import type { AvatarId, ExperienceLevel } from "@/types/game";
import { cn } from "@/lib/utils";

const LEVELS: { id: ExperienceLevel; title: string; body: string; emoji: string }[] = [
  { id: "Beginner", title: "Beginner", body: "New to SQL. Start from SELECT.", emoji: "🌱" },
  { id: "Intermediate", title: "Intermediate", body: "Comfortable with WHERE and basic joins.", emoji: "⚡" },
  { id: "Advanced", title: "Advanced", body: "I write subqueries; want window functions.", emoji: "🔥" },
];
const MINUTES = [
  { v: 5, label: "Casual", body: "One quick challenge" },
  { v: 10, label: "Regular", body: "A challenge plus review" },
  { v: 15, label: "Serious", body: "Two challenges a day" },
  { v: 30, label: "Intense", body: "Challenges plus projects" },
];

const TOTAL = 7;

export default function OnboardingPage() {
  const router = useRouter();
  const hydrated = useHydrated();
  const { auth, profile, onboarded, waitlist, toggleWaitlist, completeOnboarding } = useGameStore();
  const toast = useUi((s) => s.toast);
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const [interests, setInterests] = useState<string[]>(["data-analytics"]);
  const [experience, setExperience] = useState<ExperienceLevel>("Beginner");
  const [minutes, setMinutes] = useState(10);
  const [avatar, setAvatar] = useState<AvatarId>("nova");

  useEffect(() => {
    if (!hydrated) return;
    if (auth.status !== "authenticated") router.replace("/signup");
    else if (onboarded && step === 0) router.replace("/dashboard");
  }, [hydrated, auth.status, onboarded, router, step]);

  const go = (d: number) => {
    setDir(d);
    setStep((s) => Math.min(TOTAL - 1, Math.max(0, s + d)));
  };
  const first = profile.name.split(" ")[0] || "there";
  const canNext = step !== 1 || interests.length > 0;

  function finish() {
    completeOnboarding({ interests, skills: ["sql"], experience, dailyMinutes: minutes, avatar });
    toast({ tone: "reward", title: "Your world has been founded!", body: "Starter pack added: 120 wood, 80 stone, 45 gold." });
    router.push("/world");
  }

  if (!hydrated) return <div className="min-h-screen bg-night-900" />;

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-night-900 text-white">
      <div className="bg-grid absolute inset-0 opacity-50" />
      <div className="absolute -left-32 top-1/3 h-96 w-96 rounded-full bg-violet-600/25 blur-[120px]" />
      <div className="absolute -right-32 bottom-0 h-96 w-96 rounded-full bg-emerald-500/15 blur-[120px]" />

      <header className="relative mx-auto flex w-full max-w-3xl items-center gap-4 px-4 pt-6 sm:px-6">
        <Logo dark href="/" />
        <ProgressBar value={(step + 1) / TOTAL} className="flex-1" track="bg-white/10" color="bg-gold-400" />
        <span className="text-sm font-bold text-white/60 tabular-nums">
          {step + 1}/{TOTAL}
        </span>
      </header>

      <main className="relative mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 py-10 sm:px-6">
        <AnimatePresence mode="wait" custom={dir}>
          <motion.div
            key={step}
            custom={dir}
            initial={{ opacity: 0, x: dir * 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: dir * -40 }}
            transition={{ duration: 0.25 }}
            className="flex-1"
          >
            {step === 0 && (
              <div className="flex flex-col items-center pt-6 text-center">
                <motion.div initial={{ scale: 0.6, rotate: -8 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring" }} className="grid h-24 w-24 place-items-center rounded-[28px] bg-gold-400 text-5xl shadow-[0_0_60px_rgba(252,201,63,0.45)]">
                  🏡
                </motion.div>
                <h1 className="mt-8 text-4xl font-bold sm:text-5xl">Welcome to SkillSprint, {first}.</h1>
                <p className="mt-3 text-xl text-white/70">Your journey starts here.</p>
                <p className="mt-6 max-w-md text-white/60">Six quick choices and we&apos;ll found your world, set up your first SQL challenge and place you in a Bronze league cohort.</p>
              </div>
            )}

            {step === 1 && (
              <div>
                <h1 className="text-3xl font-bold sm:text-4xl">What are you curious about?</h1>
                <p className="mt-2 text-white/60">Pick as many as you like. We&apos;ll tailor recommendations.</p>
                <div className="mt-8 grid gap-3 sm:grid-cols-2">
                  {INTERESTS.map((i) => {
                    const on = interests.includes(i.id);
                    return (
                      <button
                        key={i.id}
                        onClick={() => setInterests((s) => (on ? s.filter((x) => x !== i.id) : [...s, i.id]))}
                        className={cn("flex items-center gap-4 rounded-2xl p-4 text-left ring-1 transition", on ? "bg-violet-600 ring-violet-400 shadow-glow" : "bg-white/5 ring-white/10 hover:bg-white/10")}
                        aria-pressed={on}
                      >
                        <span className="text-2xl">{i.emoji}</span>
                        <span className="flex-1 font-semibold">{i.label}</span>
                        <span className={cn("grid h-6 w-6 place-items-center rounded-lg", on ? "bg-white text-violet-600" : "bg-white/10")}>{on && <Check className="h-4 w-4" />}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {step === 2 && (
              <div>
                <h1 className="text-3xl font-bold sm:text-4xl">Choose your first skill arena</h1>
                <p className="mt-2 text-white/60">SQL is our first fully playable arena. More open every season.</p>
                <div className="mt-8 flex flex-col gap-4 rounded-3xl bg-gradient-to-br from-violet-600 to-violet-800 p-6 ring-2 ring-gold-400 sm:flex-row sm:items-center">
                  <div className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-white/15 font-mono text-xl font-bold">SQL</div>
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-2xl font-semibold">SQL</h2>
                      <Chip tone="gold">★ Recommended</Chip>
                    </div>
                    <p className="text-white/75">Query real data like an analyst. 7 paths, from SELECT to window functions.</p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 self-start rounded-full bg-white px-3 py-1 text-sm font-bold text-violet-700 sm:self-center">
                    <Check className="h-4 w-4" /> Selected
                  </span>
                </div>
                <p className="mb-3 mt-8 text-sm font-bold uppercase tracking-widest text-white/50">Coming soon: tap to get notified</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {SKILL_CATALOG.filter((s) => s.status === "coming-soon")
                    .slice(0, 8)
                    .map((s) => {
                      const on = waitlist.includes(s.id);
                      return (
                        <button
                          key={s.id}
                          onClick={() => {
                            toggleWaitlist(s.id);
                            if (!on) toast({ tone: "info", title: `We'll tell you when ${s.name} opens`, body: `Planned for season ${s.phase}.` });
                          }}
                          className="flex items-center gap-3 rounded-2xl bg-white/5 px-4 py-3 text-left ring-1 ring-white/10 transition hover:bg-white/10"
                        >
                          <span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} />
                          <span className="flex-1 text-sm font-semibold text-white/80">{s.name}</span>
                          {on ? <BellRing className="h-4 w-4 text-gold-300" /> : <Bell className="h-4 w-4 text-white/40" />}
                        </button>
                      );
                    })}
                </div>
              </div>
            )}

            {step === 3 && (
              <div>
                <h1 className="text-3xl font-bold sm:text-4xl">How much SQL do you know?</h1>
                <p className="mt-2 text-white/60">This sets your starting paths. You can always revisit earlier ones.</p>
                <div className="mt-8 grid gap-3">
                  {LEVELS.map((l) => (
                    <button
                      key={l.id}
                      onClick={() => setExperience(l.id)}
                      className={cn("flex items-center gap-4 rounded-2xl p-5 text-left ring-1 transition", experience === l.id ? "bg-violet-600 ring-violet-400 shadow-glow" : "bg-white/5 ring-white/10 hover:bg-white/10")}
                      aria-pressed={experience === l.id}
                    >
                      <span className="text-3xl">{l.emoji}</span>
                      <span className="flex-1">
                        <span className="block font-display text-xl font-semibold">{l.title}</span>
                        <span className="text-white/65">{l.body}</span>
                      </span>
                      {experience === l.id && <Check className="h-6 w-6" />}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {step === 4 && (
              <div>
                <h1 className="text-3xl font-bold sm:text-4xl">Set your daily goal</h1>
                <p className="mt-2 text-white/60">Small and steady wins. Missing a day never destroys your progress.</p>
                <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {MINUTES.map((m) => (
                    <button
                      key={m.v}
                      onClick={() => setMinutes(m.v)}
                      className={cn("rounded-3xl p-5 text-center ring-1 transition", minutes === m.v ? "bg-gold-400 text-night-900 ring-gold-300" : "bg-white/5 ring-white/10 hover:bg-white/10")}
                      aria-pressed={minutes === m.v}
                    >
                      <Clock className={cn("mx-auto h-6 w-6", minutes === m.v ? "text-night-900" : "text-white/50")} />
                      <span className="mt-2 block font-display text-3xl font-bold">{m.v}</span>
                      <span className="block text-sm font-bold">min / day</span>
                      <span className={cn("mt-2 block text-xs", minutes === m.v ? "text-night-900/70" : "text-white/50")}>
                        {m.label} · {m.body}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {step === 5 && (
              <div>
                <h1 className="text-3xl font-bold sm:text-4xl">Choose your avatar</h1>
                <p className="mt-2 text-white/60">This is how your neighbours and league rivals see you.</p>
                <div className="mt-8 flex flex-col items-center gap-8 sm:flex-row">
                  <motion.div key={avatar} initial={{ scale: 0.85 }} animate={{ scale: 1 }} className="flex flex-col items-center">
                    <Avatar id={avatar} size={140} className="shadow-[0_0_60px_rgba(124,58,237,0.5)]" />
                    <p className="mt-3 font-display text-2xl font-semibold">{profile.name}</p>
                    <p className="text-sm text-white/60">{AVATARS[avatar].label}</p>
                  </motion.div>
                  <div className="grid flex-1 grid-cols-3 gap-3">
                    {AVATAR_IDS.map((a) => (
                      <button
                        key={a}
                        onClick={() => setAvatar(a)}
                        className={cn("flex flex-col items-center gap-2 rounded-2xl p-3 ring-1 transition", avatar === a ? "bg-white/15 ring-gold-400" : "bg-white/5 ring-white/10 hover:bg-white/10")}
                        aria-pressed={avatar === a}
                        aria-label={`Choose ${AVATARS[a].label}`}
                      >
                        <Avatar id={a} size={64} />
                        <span className="text-sm font-semibold">{AVATARS[a].label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {step === 6 && (
              <div className="flex flex-col items-center text-center">
                <div className="w-full max-w-lg overflow-hidden rounded-[32px] ring-1 ring-white/15">
                  <IsoWorld buildings={{ foundation: 0, walls: 0, roof: 0, windows: 0, garden: 0, fence: 0, furniture: 0, workshop: 0 }} view="compact" className="aspect-[16/10]" />
                </div>
                <h1 className="mt-8 text-4xl font-bold sm:text-5xl">Your world is waiting.</h1>
                <p className="mt-3 text-xl text-white/70">Let&apos;s build something extraordinary.</p>
                <div className="mt-6 flex flex-wrap justify-center gap-2">
                  <Chip tone="dark">SQL · {experience}</Chip>
                  <Chip tone="dark">{minutes} min / day</Chip>
                  <Chip tone="dark">Bronze league</Chip>
                  <Chip tone="dark">
                    <Sparkles className="h-3 w-3" /> 120 wood · 80 stone · 45 gold
                  </Chip>
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        <div className="mt-10 flex items-center justify-between gap-3">
          <Button variant="dark" onClick={() => go(-1)} disabled={step === 0} icon={<ArrowLeft className="h-4 w-4" />}>
            Back
          </Button>
          {step < TOTAL - 1 ? (
            <Button variant="gold" size="lg" onClick={() => go(1)} disabled={!canNext}>
              {step === 0 ? "Let's go" : "Continue"} <ArrowRight className="h-5 w-5" />
            </Button>
          ) : (
            <Button variant="gold" size="lg" onClick={finish}>
              Enter My World <ArrowRight className="h-5 w-5" />
            </Button>
          )}
        </div>
      </main>
    </div>
  );
}
