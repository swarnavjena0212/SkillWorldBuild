"use client";

import Link from "next/link";
import { ArrowLeft, BadgeCheck, CheckCircle2, Share2 } from "lucide-react";
import { Button, ButtonLink } from "@/components/shared/Button";
import { Logo } from "@/components/shared/Logo";
import { Avatar } from "@/components/shared/Avatar";
import { BadgeGlyph } from "@/components/shared/BadgeGlyph";
import { ProgressBar } from "@/components/shared/ui";
import { LeagueBadge } from "@/components/leagues/LeagueBadge";
import { useGameStore } from "@/store/game-store";
import { useHydrated } from "@/store/use-hydrated";
import { useUi } from "@/store/ui-store";
import { BADGE_MAP } from "@/data/badges";
import { LEAGUE_TIERS, TIER_MAP } from "@/data/mock-leagues";
import { PROJECTS } from "@/data/mock-projects";
import { sqlModule } from "@/modules/skills/sql";
import { accuracy, challengesCompleted, conceptsMastered, levelFromXp, pathProgress, skillLevel } from "@/lib/progression";
import { sharePortfolio } from "@/lib/share";

/** Recruiter-facing view of a learner's SkillProof. Evidence first, game chrome second. */
export default function PortfolioPage() {
  const hydrated = useHydrated();
  const s = useGameStore();
  const toast = useUi((u) => u.toast);

  if (!hydrated) return <div className="min-h-screen bg-surface" />;
  if (s.auth.status !== "authenticated" || !s.onboarded) {
    return (
      <div className="grid min-h-screen place-items-center bg-surface p-6 text-center">
        <div>
          <Logo />
          <h1 className="mt-6 text-3xl font-bold">No portfolio here yet</h1>
          <p className="mt-2 text-muted">Public portfolio links arrive with real accounts. Log in on this device to preview yours.</p>
          <ButtonLink href="/login" className="mt-6">
            Log in
          </ButtonLink>
        </div>
      </div>
    );
  }

  const done = challengesCompleted(s);
  const sk = skillLevel(done);
  const bestTier = LEAGUE_TIERS[Math.max(TIER_MAP[s.league.tier].index, ...s.league.history.map((h) => TIER_MAP[h.tier].index))];
  const projects = PROJECTS.filter((p) => s.projects[p.id]?.status === "completed");
  const mastered = sqlModule.paths.filter((p) => pathProgress(p, s.learning.completed).pct === 1);

  async function share() {
    const r = await sharePortfolio(s.profile.name);
    if (r === "copied") toast({ tone: "success", title: "Link copied to clipboard" });
  }

  return (
    <div className="min-h-screen bg-surface">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/profile" className="flex items-center gap-1.5 text-sm font-bold text-muted hover:text-ink">
            <ArrowLeft className="h-4 w-4" /> Back to app
          </Link>
          <Logo />
          <Button size="sm" variant="secondary" onClick={share} icon={<Share2 className="h-4 w-4" />}>
            Share
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-5 px-4 py-8 sm:px-6">
        <section className="rounded-[28px] border border-line bg-white p-6 shadow-soft sm:p-8">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <Avatar id={s.profile.avatar} size={96} />
            <div className="flex-1">
              <h1 className="text-4xl font-bold">{s.profile.name}</h1>
              <p className="mt-1 text-lg text-muted">SQL {sk.label} · Data analytics learner</p>
              <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-sm font-bold text-emerald-700">
                <BadgeCheck className="h-4 w-4" /> Skills verified by SkillSprint challenges and projects
              </p>
            </div>
          </div>
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              [done, "Challenges solved"],
              [`${accuracy(s)}%`, "Accuracy"],
              [projects.length, "Projects passed"],
              [levelFromXp(s.xp), "Player level"],
            ].map(([v, l]) => (
              <div key={String(l)} className="rounded-2xl bg-surface p-4 text-center">
                <p className="font-display text-3xl font-bold">{v}</p>
                <p className="text-xs font-bold text-muted">{l}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-[28px] border border-line bg-white p-6 shadow-soft">
          <h2 className="text-2xl font-semibold">Skills</h2>
          <div className="mt-4 rounded-2xl bg-surface p-5">
            <div className="flex items-center justify-between">
              <p className="font-display text-xl font-semibold">SQL</p>
              <p className="font-bold text-violet-600">
                Level {sk.level} · {sk.label}
              </p>
            </div>
            <p className="mt-1 text-sm text-muted">
              {conceptsMastered(s.learning.completed)} concepts demonstrated. Mastered paths: {mastered.length ? mastered.map((m) => m.title).join(", ") : "in progress"}.
            </p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {sqlModule.paths.map((p) => {
                const pr = pathProgress(p, s.learning.completed);
                return (
                  <div key={p.id} className="flex items-center gap-3 text-sm">
                    <span className="w-36 shrink-0 truncate">{p.title}</span>
                    <ProgressBar value={pr.pct} height="h-2" />
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <section className="rounded-[28px] border border-line bg-white p-6 shadow-soft">
          <h2 className="text-2xl font-semibold">Projects</h2>
          {projects.length === 0 ? (
            <p className="mt-2 text-muted">No completed projects yet.</p>
          ) : (
            projects.map((p) => (
              <div key={p.id} className="mt-4 rounded-2xl bg-surface p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-display text-xl font-semibold">{p.title}</p>
                  <span className="rounded-full bg-emerald-100 px-3 py-1 text-sm font-bold text-emerald-700">{s.projects[p.id].score}/100</span>
                </div>
                <p className="mt-1 text-sm text-muted">{p.summary}</p>
                <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
                  {s.projects[p.id].criteria?.map((c) => (
                    <li key={c.id} className="flex items-center gap-2 text-sm">
                      <CheckCircle2 className="h-4 w-4 text-emerald-500" /> {c.label}: <b>{c.score}%</b>
                    </li>
                  ))}
                </ul>
              </div>
            ))
          )}
        </section>

        <section className="grid gap-5 sm:grid-cols-2">
          <div className="rounded-[28px] border border-line bg-white p-6 shadow-soft">
            <h2 className="text-2xl font-semibold">Competition</h2>
            <div className="mt-4 flex items-center gap-4">
              <LeagueBadge tier={bestTier.id} size={56} />
              <div>
                <p className="font-display text-xl font-semibold">{bestTier.name} League</p>
                <p className="text-sm text-muted">
                  Highest tier reached · {s.league.wins} weekly win{s.league.wins === 1 ? "" : "s"}
                </p>
              </div>
            </div>
          </div>
          <div className="rounded-[28px] border border-line bg-white p-6 shadow-soft">
            <h2 className="text-2xl font-semibold">Badges</h2>
            <div className="mt-4 flex flex-wrap gap-2">
              {s.badges.map((id) => (
                <span key={id} title={BADGE_MAP[id]?.description}>
                  <BadgeGlyph icon={BADGE_MAP[id].icon} color={BADGE_MAP[id].color} size={44} />
                </span>
              ))}
            </div>
          </div>
        </section>

        <p className="pb-6 text-center text-sm text-muted">Built on SkillSprint: learn skills, build your world, compete with the world.</p>
      </main>
    </div>
  );
}
