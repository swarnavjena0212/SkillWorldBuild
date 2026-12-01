"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Briefcase, Check, Clock, Compass, Hammer, Loader2, TrendingUp } from "lucide-react";
import { Button } from "@/components/shared/Button";
import { Logo } from "@/components/shared/Logo";
import { ProgressBar } from "@/components/shared/ui";
import { PlayerAvatar } from "@/components/avatar/PlayerAvatar";
import { IsoWorld } from "@/components/world/IsoWorld";
import { useGameStore } from "@/store/game-store";
import { useHydrated } from "@/store/use-hydrated";
import { saveProfile } from "@/lib/session";
import type { ExperienceLevel } from "@/types/game";
import { cn } from "@/lib/utils";

const SKILLS = [
  { id: "sql", label: "SQL", active: true },
  { id: "python", label: "Python", active: false },
  { id: "data-analytics", label: "Data Analytics", active: false },
  { id: "ai-engineering", label: "AI Engineering", active: false },
  { id: "finance", label: "Finance", active: false },
  { id: "product-management", label: "Product Management", active: false },
  { id: "marketing", label: "Marketing", active: false },
  { id: "excel", label: "Excel", active: false },
];
const LEVELS: { id: ExperienceLevel; body: string }[] = [
  { id: "Beginner", body: "I'm new to this. Start from the basics." },
  { id: "Intermediate", body: "I know the fundamentals and want to go further." },
  { id: "Advanced", body: "I'm comfortable and want challenging material." },
];
const GOALS = [
  { id: "improve", label: "Improve professional skills", icon: TrendingUp },
  { id: "career", label: "Prepare for a career", icon: Briefcase },
  { id: "projects", label: "Build practical projects", icon: Hammer },
  { id: "explore", label: "Explore new domains", icon: Compass },
];
const MINUTES = [5, 10, 15, 30];
const STEPS = 5;

export default function OnboardingPage() {
  const router = useRouter();
  const hydrated = useHydrated();
  const { auth, onboarded, profile, completeOnboarding } = useGameStore();
  const [step, setStep] = useState(0);
  const [skills, setSkills] = useState<string[]>(["sql"]);
  const [experience, setExperience] = useState<ExperienceLevel>("Beginner");
  const [goal, setGoal] = useState("improve");
  const [minutes, setMinutes] = useState(10);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!hydrated) return;
    if (auth.status !== "authenticated") router.replace("/login");
    else if (!profile.avatarConfig && !auth.isDemo) router.replace("/avatar");
    else if (onboarded && step < STEPS - 1) router.replace("/dashboard");
  }, [hydrated, auth.status, auth.isDemo, profile.avatarConfig, onboarded, step, router]);

  async function finish() {
    setSaving(true);
    // Advance to the final screen in the same update that marks onboarding done, so the guard doesn't redirect early.
    setStep(STEPS - 1);
    completeOnboarding({ skills, experience, goal, dailyMinutes: minutes });
    await saveProfile({ skills, experience, goal, daily_minutes: minutes, onboarding_step: "done" });
    setSaving(false);
  }

  if (!hydrated) return <div className="min-h-screen bg-white" />;

  const canNext = step !== 0 || skills.length > 0;

  return (
    <div className="flex min-h-screen flex-col bg-[#f5f4fb]">
      <header className="mx-auto flex w-full max-w-3xl items-center gap-4 px-5 pt-6">
        <Logo />
        <ProgressBar value={(step + 1) / STEPS} className="flex-1" />
        <span className="text-sm font-bold text-muted tabular-nums">Step 2 of 2</span>
      </header>

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-5 py-10">
        <AnimatePresence mode="wait">
          <motion.div key={step} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.25 }} className="flex-1">
            {step === 0 && (
              <section>
                <h1 className="text-3xl font-bold tracking-[-0.02em] sm:text-4xl">What would you like to learn?</h1>
                <p className="mt-2 text-muted">Pick as many as you like. SQL is fully available today; the others help us decide what to open next.</p>
                <div className="mt-8 grid gap-3 sm:grid-cols-2">
                  {SKILLS.map((s) => {
                    const on = skills.includes(s.id);
                    return (
                      <button
                        key={s.id}
                        onClick={() => setSkills((cur) => (on ? cur.filter((x) => x !== s.id) : [...cur, s.id]))}
                        className={cn("flex items-center gap-3 rounded-2xl bg-white p-4 text-left ring-1 transition", on ? "ring-2 ring-violet-500" : "ring-line hover:ring-violet-300")}
                        aria-pressed={on}
                      >
                        <span className={cn("grid h-6 w-6 place-items-center rounded-lg", on ? "bg-violet-600 text-white" : "bg-surface-2")}>{on && <Check className="h-4 w-4" />}</span>
                        <span className="flex-1 font-semibold">{s.label}</span>
                        <span className={cn("rounded-full px-2 py-0.5 text-xs font-bold", s.active ? "bg-emerald-100 text-emerald-700" : "bg-surface-2 text-muted")}>{s.active ? "Available" : "Coming soon"}</span>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {step === 1 && (
              <section>
                <h1 className="text-3xl font-bold tracking-[-0.02em] sm:text-4xl">What&apos;s your current experience?</h1>
                <p className="mt-2 text-muted">This sets where your SQL path starts. You can always revisit earlier topics.</p>
                <div className="mt-8 grid gap-3">
                  {LEVELS.map((l) => (
                    <button key={l.id} onClick={() => setExperience(l.id)} className={cn("flex items-center gap-4 rounded-2xl bg-white p-5 text-left ring-1 transition", experience === l.id ? "ring-2 ring-violet-500" : "ring-line hover:ring-violet-300")} aria-pressed={experience === l.id}>
                      <span className="flex-1">
                        <span className="block font-display text-xl font-semibold">{l.id}</span>
                        <span className="text-muted">{l.body}</span>
                      </span>
                      {experience === l.id && <Check className="h-6 w-6 text-violet-600" />}
                    </button>
                  ))}
                </div>
              </section>
            )}

            {step === 2 && (
              <section>
                <h1 className="text-3xl font-bold tracking-[-0.02em] sm:text-4xl">What&apos;s your learning goal?</h1>
                <p className="mt-2 text-muted">Your AI mentor uses this to tailor its advice and recommendations.</p>
                <div className="mt-8 grid gap-3 sm:grid-cols-2">
                  {GOALS.map((g) => (
                    <button key={g.id} onClick={() => setGoal(g.id)} className={cn("flex items-center gap-3 rounded-2xl bg-white p-5 text-left ring-1 transition", goal === g.id ? "ring-2 ring-violet-500" : "ring-line hover:ring-violet-300")} aria-pressed={goal === g.id}>
                      <span className={cn("grid h-10 w-10 place-items-center rounded-xl", goal === g.id ? "bg-violet-600 text-white" : "bg-violet-50 text-violet-700")}>
                        <g.icon className="h-5 w-5" />
                      </span>
                      <span className="font-semibold">{g.label}</span>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {step === 3 && (
              <section>
                <h1 className="text-3xl font-bold tracking-[-0.02em] sm:text-4xl">How much time can you give each day?</h1>
                <p className="mt-2 text-muted">Short, regular sessions work best. Missing a day never removes your progress.</p>
                <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {MINUTES.map((m) => (
                    <button key={m} onClick={() => setMinutes(m)} className={cn("rounded-2xl bg-white p-5 text-center ring-1 transition", minutes === m ? "ring-2 ring-violet-500" : "ring-line hover:ring-violet-300")} aria-pressed={minutes === m}>
                      <Clock className={cn("mx-auto h-6 w-6", minutes === m ? "text-violet-600" : "text-muted")} />
                      <span className="mt-2 block font-display text-3xl font-bold">{m}</span>
                      <span className="text-sm font-semibold text-muted">min / day</span>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {step === 4 && (
              <section className="flex flex-col items-center text-center">
                <div className="relative w-full max-w-lg overflow-hidden rounded-[32px] shadow-lift">
                  <IsoWorld buildings={{ foundation: 0, walls: 0, roof: 0, windows: 0, garden: 0, fence: 0, furniture: 0, workshop: 0 }} view="focus" className="aspect-[16/10]" />
                  <div className="absolute bottom-4 left-4 rounded-full bg-white p-1 shadow-lift">
                    <PlayerAvatar size={64} />
                  </div>
                </div>
                <h1 className="mt-8 text-4xl font-bold tracking-[-0.02em] sm:text-5xl">Your SkillSprint world is ready.</h1>
                <p className="mt-3 max-w-md text-lg text-muted">You start with a small shelter. Every challenge you solve helps you build a real home.</p>
                <Button size="lg" className="mt-8" onClick={() => router.push("/dashboard")}>
                  Enter My World <ArrowRight className="h-5 w-5" />
                </Button>
              </section>
            )}
          </motion.div>
        </AnimatePresence>

        {step < STEPS - 1 && (
          <div className="mt-10 flex items-center justify-between gap-3">
            <Button variant="secondary" onClick={() => (step === 0 ? router.push("/avatar") : setStep(step - 1))} icon={<ArrowLeft className="h-4 w-4" />}>
              Back
            </Button>
            {step < STEPS - 2 ? (
              <Button size="lg" onClick={() => setStep(step + 1)} disabled={!canNext}>
                Continue <ArrowRight className="h-5 w-5" />
              </Button>
            ) : (
              <Button size="lg" onClick={finish} disabled={saving} icon={saving ? <Loader2 className="h-5 w-5 animate-spin" /> : undefined}>
                Finish setup
              </Button>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
