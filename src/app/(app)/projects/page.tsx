"use client";

import Link from "next/link";
import { ArrowRight, Bell, BellRing, CheckCircle2, Clock, FolderKanban, Hammer, Lock } from "lucide-react";
import { ButtonLink } from "@/components/shared/Button";
import { Chip, difficultyTone, Panel } from "@/components/shared/ui";
import { ResourceIcon } from "@/components/shared/ResourceIcon";
import { useGameStore } from "@/store/game-store";
import { useUi } from "@/store/ui-store";
import { PROJECTS } from "@/data/mock-projects";
import { getSkillMeta } from "@/modules/skills/catalog";

export default function ProjectsPage() {
  const s = useGameStore();
  const toast = useUi((u) => u.toast);
  const featured = PROJECTS.find((p) => p.status === "available")!;
  const progress = s.projects[featured.id];
  const completed = Object.values(s.projects).filter((p) => p.status === "completed").length;

  return (
    <div className="space-y-5">
      <section className="flex flex-col gap-4 rounded-[28px] bg-night-900 p-6 text-white shadow-lift sm:flex-row sm:items-center sm:p-7">
        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-white/10">
          <FolderKanban className="h-7 w-7 text-gold-300" />
        </span>
        <div className="flex-1">
          <h2 className="text-3xl font-bold">Project Arena</h2>
          <p className="text-white/70">Real briefs, real data, scored on a clear rubric. Projects are the backbone of your SkillProof portfolio, and they unlock a home Workspace in your world.</p>
        </div>
        <div className="flex gap-2">
          <div className="rounded-2xl bg-white/8 px-4 py-2 text-center ring-1 ring-white/10">
            <p className="font-display text-2xl font-bold">{completed}</p>
            <p className="text-xs font-bold text-white/50">Completed</p>
          </div>
          <div className="rounded-2xl bg-white/8 px-4 py-2 text-center ring-1 ring-white/10">
            <p className="flex items-center justify-center gap-1 font-display text-2xl font-bold">
              {s.buildings.workshop > 0 ? <CheckCircle2 className="h-5 w-5 text-emerald-400" /> : <Lock className="h-5 w-5 text-white/50" />}
            </p>
            <p className="text-xs font-bold text-white/50">Workspace</p>
          </div>
        </div>
      </section>

      {/* featured */}
      <Link href={`/projects/${featured.id}`} className="group grid overflow-hidden rounded-[28px] border border-line bg-white shadow-soft transition hover:shadow-lift md:grid-cols-[320px_1fr]">
        <div className="relative min-h-[200px] p-6 text-white" style={{ background: `linear-gradient(135deg, ${featured.theme.from}, ${featured.theme.to})` }}>
          <div className="bg-grid absolute inset-0 opacity-40" />
          <Chip tone="dark" className="relative">
            SQL project
          </Chip>
          <div className="relative mt-6 grid grid-cols-6 items-end gap-1.5">
            {[40, 55, 48, 70, 62, 88].map((h, i) => (
              <span key={i} className="rounded-t-lg bg-white/80" style={{ height: h }} />
            ))}
          </div>
          <p className="relative mt-3 font-mono text-xs text-white/80">SELECT month, SUM(revenue) …</p>
        </div>
        <div className="p-6">
          <div className="flex flex-wrap items-center gap-2">
            <Chip tone={difficultyTone(featured.difficulty)}>{featured.difficulty}</Chip>
            <Chip>
              <Clock className="h-3 w-3" /> ~{featured.estimatedHours} hours
            </Chip>
            {progress?.status === "completed" ? (
              <Chip tone="emerald">
                <CheckCircle2 className="h-3 w-3" /> Completed · {progress.score}/100
              </Chip>
            ) : progress?.status === "in-progress" ? (
              <Chip tone="amber">In progress</Chip>
            ) : (
              <Chip tone="violet">Not started</Chip>
            )}
          </div>
          <h3 className="mt-3 text-2xl font-semibold group-hover:text-violet-700">{featured.title}</h3>
          <p className="mt-1 text-muted">{featured.summary}</p>
          <div className="mt-4 flex flex-wrap gap-1.5">
            {featured.skills.map((k) => (
              <span key={k} className="rounded-lg bg-surface px-2 py-1 text-xs font-semibold">
                {k}
              </span>
            ))}
          </div>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-muted">Evaluation criteria</p>
              <ul className="mt-2 space-y-1 text-sm">
                {featured.criteria.map((c) => (
                  <li key={c.id} className="flex justify-between">
                    <span>{c.label}</span>
                    <span className="font-bold text-muted">{Math.round(c.weight * 100)}%</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex flex-col justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-muted">Rewards</p>
                <p className="mt-2 flex flex-wrap gap-3 text-sm font-bold">
                  <span className="flex items-center gap-1">
                    <ResourceIcon kind="xp" size={15} /> {featured.rewards.xp}
                  </span>
                  <span className="flex items-center gap-1">
                    <ResourceIcon kind="gold" size={15} /> {featured.rewards.gold}
                  </span>
                  <span className="flex items-center gap-1">
                    <ResourceIcon kind="stone" size={15} /> {featured.rewards.stone}
                  </span>
                  <span className="flex items-center gap-1 text-violet-600">
                    <Hammer className="h-4 w-4" /> Workspace
                  </span>
                </p>
              </div>
              <span className="inline-flex items-center gap-2 self-start rounded-2xl bg-violet-600 px-5 py-2.5 font-semibold text-white shadow-[0_4px_0_0_#4c1d95]">
                {progress ? "Continue project" : "View project"} <ArrowRight className="h-4 w-4" />
              </span>
            </div>
          </div>
        </div>
      </Link>

      <div>
        <h3 className="mb-3 font-display text-xl font-semibold">Coming next season</h3>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {PROJECTS.filter((p) => p.status === "coming-soon").map((p) => {
            const skill = getSkillMeta(p.skillId)!;
            const on = s.waitlist.includes(p.skillId);
            return (
              <Panel key={p.id} className="flex flex-col p-0 sm:p-0">
                <div className="h-24 rounded-t-3xl p-4 text-white" style={{ background: `linear-gradient(135deg, ${p.theme.from}, ${p.theme.to})` }}>
                  <Chip tone="dark">{skill.name}</Chip>
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <h4 className="font-display text-lg font-semibold leading-snug">{p.title}</h4>
                  <p className="mt-1 flex-1 text-sm text-muted">{p.summary}</p>
                  <div className="mt-4 flex items-center justify-between gap-2">
                    <Chip>Season {skill.phase}</Chip>
                    <button
                      onClick={() => {
                        s.toggleWaitlist(p.skillId);
                        if (!on) toast({ tone: "info", title: `You're on the ${skill.name} list`, body: "We'll notify you when this project opens." });
                      }}
                      className="flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-sm font-bold text-violet-600 hover:bg-violet-50"
                    >
                      {on ? <BellRing className="h-4 w-4" /> : <Bell className="h-4 w-4" />}
                      {on ? "Notifying" : "Notify me"}
                    </button>
                  </div>
                  <ButtonLink href={`/projects/${p.id}`} variant="secondary" size="sm" className="mt-3">
                    Preview brief
                  </ButtonLink>
                </div>
              </Panel>
            );
          })}
        </div>
      </div>
    </div>
  );
}
