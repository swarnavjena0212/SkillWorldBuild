"use client";

import { Award, BadgeCheck, Briefcase, Code2, Mic, ShieldCheck, Trophy, Users } from "lucide-react";
import { AvatarView } from "@/components/avatar/AvatarView";
import { Avatar } from "@/components/shared/Avatar";
import { SkillProofCard } from "@/components/eco/SkillProofCard";
import { Chip, Panel } from "@/components/shared/ui";
import { TIER_HELP, TIER_LABEL, type PublicProof, type SkillLevel, type Tier } from "@/lib/eco";
import { cn } from "@/lib/utils";

const TIER_TONE: Record<Tier, "neutral" | "sky" | "violet" | "emerald"> = { none: "neutral", practised: "sky", demonstrated: "violet", project_proven: "emerald" };
const TIER_STEPS: Tier[] = ["practised", "demonstrated", "project_proven"];

export function TierLadder({ tier }: { tier: Tier }) {
  const reached = TIER_STEPS.indexOf(tier as (typeof TIER_STEPS)[number]);
  return (
    <div className="flex gap-1" aria-label={`Verification: ${TIER_LABEL[tier]}`}>
      {TIER_STEPS.map((t, i) => (
        <span key={t} title={`${TIER_LABEL[t]}: ${TIER_HELP[t]}`} className={cn("h-1.5 flex-1 rounded-full", i <= reached ? (t === "project_proven" ? "bg-emerald-500" : t === "demonstrated" ? "bg-violet-500" : "bg-sky-400") : "bg-surface-2")} />
      ))}
    </div>
  );
}

function SkillCard({ s }: { s: SkillLevel }) {
  return (
    <div className={cn("rounded-2xl border border-line bg-white p-4", !s.available && "opacity-60")}>
      <div className="flex items-center justify-between gap-2">
        <p className="font-display text-lg font-semibold">{s.name}</p>
        <Chip tone={s.available ? TIER_TONE[s.tier] : "neutral"}>{s.available ? TIER_LABEL[s.tier] : "Coming soon"}</Chip>
      </div>
      {s.available && (
        <>
          <p className="mt-1 font-display text-3xl font-bold">
            {s.level}
            <span className="text-base text-muted">/100</span>
          </p>
          <TierLadder tier={s.tier} />
        </>
      )}
      <ul className="mt-2 space-y-0.5 text-xs text-muted">
        {s.evidence.map((e) => (
          <li key={e}>• {e}</li>
        ))}
      </ul>
    </div>
  );
}

/** Renders a SkillProof profile. Used for the public page and the owner's exact preview. */
export function ProofView({ p }: { p: PublicProof }) {
  const avatar = p.avatar;
  return (
    <div className="space-y-5">
      <section className="flex flex-col items-center gap-5 rounded-[28px] bg-night-900 p-6 text-center text-white shadow-lift sm:flex-row sm:p-8 sm:text-left">
        <span className="rounded-full bg-white p-1.5">{avatar && typeof avatar === "object" ? <AvatarView config={avatar} size={96} /> : <Avatar id="nova" size={96} />}</span>
        <div className="min-w-0 flex-1">
          <p className="flex items-center justify-center gap-1.5 text-xs font-bold uppercase tracking-[0.18em] text-gold-300 sm:justify-start">
            <BadgeCheck className="h-4 w-4" /> SkillProof
          </p>
          <h1 className="mt-1 text-3xl font-bold sm:text-4xl">{p.display_name}</h1>
          {p.headline && <p className="mt-1 text-lg text-white/80">{p.headline}</p>}
          {p.bio && <p className="mt-2 max-w-2xl text-white/65">{p.bio}</p>}
          <div className="mt-3 flex flex-wrap justify-center gap-1.5 sm:justify-start">
            {p.selected_skills.map((s) => (
              <Chip key={s} tone="dark">
                {s}
              </Chip>
            ))}
          </div>
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-white px-4 py-3 text-sm shadow-soft">
        <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
        {TIER_STEPS.map((t) => (
          <span key={t} className="flex items-center gap-1.5">
            <Chip tone={TIER_TONE[t]}>{TIER_LABEL[t]}</Chip>
            <span className="text-muted">{TIER_HELP[t]}</span>
          </span>
        ))}
      </div>

      {p.card && (
        <section className="mx-auto w-full max-w-[440px]" style={{ perspective: 900 }} aria-label="SkillProof Card">
          <SkillProofCard face={p.card.face} theme={p.card.theme} finish={p.card.finish} avatar={p.avatar && typeof p.avatar === "object" ? p.avatar : null} />
        </section>
      )}

      {p.skills && (
        <section>
          <h2 className="mb-3 flex items-center gap-2 font-display text-xl font-semibold">
            <Award className="h-5 w-5 text-violet-600" /> Skill proficiency
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {p.skills.map((s) => (
              <SkillCard key={s.id} s={s} />
            ))}
          </div>
        </section>
      )}

      {p.projects && (
        <section>
          <h2 className="mb-3 flex items-center gap-2 font-display text-xl font-semibold">
            <Briefcase className="h-5 w-5 text-violet-600" /> Project portfolio
          </h2>
          {p.projects.length ? (
            <div className="grid gap-4 lg:grid-cols-2">
              {p.projects.map((pr) => (
                <Panel key={pr.id} className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Chip tone="emerald">Project-proven</Chip>
                    <Chip tone={pr.kind === "team" ? "sky" : "violet"}>{pr.kind === "team" ? "Team challenge" : "Real-world mission"}</Chip>
                  </div>
                  <p className="font-display text-lg font-semibold">{pr.title}</p>
                  <p className="text-sm">
                    <span className="font-semibold">Business problem: </span>
                    {pr.business_problem}
                  </p>
                  {pr.description && <p className="text-sm text-muted">{pr.description}</p>}
                  <p className="text-sm">
                    <span className="font-semibold">Contribution: </span>
                    {pr.contribution}
                  </p>
                  <p className="text-sm">
                    <span className="font-semibold">Evaluation: </span>
                    {pr.evaluation}
                  </p>
                  <div className="flex flex-wrap items-center gap-1">
                    {pr.skills_used.map((s) => (
                      <span key={s} className="rounded-md bg-surface px-1.5 py-0.5 font-mono text-[11px] text-muted">
                        {s}
                      </span>
                    ))}
                    <span className="ml-auto text-xs text-muted">{new Date(pr.completed_at).toLocaleDateString()}</span>
                  </div>
                </Panel>
              ))}
            </div>
          ) : (
            <p className="rounded-2xl bg-white p-4 text-sm text-muted shadow-soft">No evaluated projects yet.</p>
          )}
        </section>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        {p.challenges && (
          <Panel>
            <p className="flex items-center gap-2 font-display text-lg font-semibold">
              <Code2 className="h-5 w-5 text-violet-600" /> Challenges
            </p>
            <p className="mt-1 font-display text-3xl font-bold">{p.challenges.solved}</p>
            <p className="text-sm text-muted">solved · <b className="text-emerald-700">{p.challenges.verified} verified by the server</b>{p.challenges.verified ? ` at ${p.challenges.accuracy_pct}% accuracy` : ""}</p>
            {p.challenges.milestones.slice(0, 4).map((m) => (
              <p key={m} className="mt-1 text-xs text-ink/80">
                ✓ {m}
              </p>
            ))}
          </Panel>
        )}
        {p.interviews && (
          <Panel>
            <p className="flex items-center gap-2 font-display text-lg font-semibold">
              <Mic className="h-5 w-5 text-violet-600" /> Interview assessments
            </p>
            {p.interviews.length ? (
              p.interviews.map((i) => (
                <p key={i.at} className="mt-1 text-sm">
                  {i.category === "sql" ? "SQL" : "Data Analyst"} · {i.difficulty} · <b>{i.overall}/100</b>
                </p>
              ))
            ) : (
              <p className="mt-1 text-sm text-muted">None yet.</p>
            )}
          </Panel>
        )}
        {p.battles && (
          <Panel>
            <p className="flex items-center gap-2 font-display text-lg font-semibold">
              <Trophy className="h-5 w-5 text-gold-500" /> Competitions
            </p>
            {p.battles.length ? (
              p.battles.map((b) => (
                <p key={b.title + b.rank} className="mt-1 text-sm">
                  {b.title}: rank <b>{b.rank}</b> of {b.participants}
                </p>
              ))
            ) : (
              <p className="mt-1 text-sm text-muted">None yet.</p>
            )}
          </Panel>
        )}
      </div>
      {p.missions && p.missions.length > 0 && (
        <Panel>
          <p className="flex items-center gap-2 font-display text-lg font-semibold">
            <Users className="h-5 w-5 text-violet-600" /> Completed missions
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {p.missions.map((m) => (
              <Chip key={m.id} tone="emerald">
                {m.title} · {m.score}/100
              </Chip>
            ))}
          </div>
        </Panel>
      )}
      <p className="text-center text-xs text-muted">{p.disclaimer}</p>
    </div>
  );
}
