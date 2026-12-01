"use client";

import Link from "next/link";
import { useState } from "react";
import { CalendarDays, CheckCircle2, ExternalLink, Flame, Pencil, Share2, Target, Trophy, XCircle } from "lucide-react";
import { Button, ButtonLink } from "@/components/shared/Button";
import { Chip, Panel, ProgressBar, Ring, SectionTitle } from "@/components/shared/ui";
import { Avatar, AVATARS, AVATAR_IDS } from "@/components/shared/Avatar";
import { ResourceIcon } from "@/components/shared/ResourceIcon";
import { BadgeGlyph } from "@/components/shared/BadgeGlyph";
import { Modal } from "@/components/shared/Modal";
import { LeagueBadge } from "@/components/leagues/LeagueBadge";
import { useGameStore } from "@/store/game-store";
import { useUi } from "@/store/ui-store";
import { BADGES } from "@/data/badges";
import { LEAGUE_TIERS, TIER_MAP } from "@/data/mock-leagues";
import { PROJECTS } from "@/data/mock-projects";
import { sqlModule } from "@/modules/skills/sql";
import { SKILL_CATALOG } from "@/modules/skills/catalog";
import { accuracy, challengesCompleted, conceptsMastered, houseTier, levelProgress, pathProgress, skillLevel } from "@/lib/progression";
import { sharePortfolio } from "@/lib/share";
import { cn, fmt, timeAgo } from "@/lib/utils";

export default function ProfilePage() {
  const s = useGameStore();
  const toast = useUi((u) => u.toast);
  const [editAvatar, setEditAvatar] = useState(false);
  const lp = levelProgress(s.xp);
  const done = challengesCompleted(s);
  const sk = skillLevel(done);
  const tier = TIER_MAP[s.league.tier];
  const bestTierIdx = Math.max(tier.index, ...s.league.history.map((h) => TIER_MAP[h.tier].index));
  const projectsDone = Object.values(s.projects).filter((p) => p.status === "completed").length;
  const joined = new Date(s.profile.joinedAt).toLocaleDateString("en-US", { month: "long", year: "numeric" });
  const interestedSkills = SKILL_CATALOG.filter((k) => k.status === "coming-soon").slice(0, 3);

  async function share() {
    const r = await sharePortfolio(s.profile.name);
    if (r === "copied") toast({ tone: "success", title: "Portfolio link copied", body: "Public profile links arrive with accounts. This prototype link works in this browser." });
    else if (r === "failed") toast({ tone: "warning", title: "Couldn't share", body: "Open the portfolio and copy the address bar instead." });
  }

  return (
    <div className="space-y-5">
      {/* header */}
      <section className="relative overflow-hidden rounded-[28px] bg-night-900 p-6 text-white shadow-lift sm:p-8">
        <div className="bg-grid absolute inset-0 opacity-40" />
        <div className="absolute -left-10 -top-24 h-72 w-72 rounded-full bg-violet-600/40 blur-[90px]" />
        <div className="relative flex flex-col gap-6 md:flex-row md:items-center">
          <div className="relative w-fit">
            <Avatar id={s.profile.avatar} size={112} className="ring-4 ring-white/10" />
            <button onClick={() => setEditAvatar(true)} className="absolute -bottom-1 -right-1 grid h-9 w-9 place-items-center rounded-full bg-gold-400 text-night-900 shadow-lift hover:bg-gold-300" aria-label="Change avatar">
              <Pencil className="h-4 w-4" />
            </button>
          </div>
          <div className="flex-1">
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-gold-300">SkillProof</p>
            <h2 className="text-4xl font-bold">{s.profile.name}</h2>
            <p className="mt-1 text-white/70">
              SQL {sk.label} · {tier.name} League · {houseTier(s.buildings).name}
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-white/50">
              <CalendarDays className="h-4 w-4" /> Learning since {joined}
            </p>
          </div>
          <div className="flex items-center gap-4">
            <Ring value={lp.pct} size={96} stroke={9} color="#fcc93f" track="rgba(255,255,255,0.12)">
              <span className="text-center">
                <span className="block text-[10px] font-bold uppercase text-white/50">Level</span>
                <span className="block font-display text-3xl font-bold leading-none">{lp.level}</span>
              </span>
            </Ring>
            <div>
              <p className="flex items-center gap-1.5 font-display text-2xl font-bold">
                <ResourceIcon kind="xp" size={20} /> {fmt(s.xp)}
              </p>
              <p className="text-sm text-white/60">total XP</p>
              <p className="text-xs text-white/40">{fmt(lp.toNext)} to level {lp.level + 1}</p>
            </div>
          </div>
        </div>
        <div className="relative mt-6 flex flex-wrap gap-2">
          <Button variant="gold" onClick={share} icon={<Share2 className="h-4 w-4" />}>
            Share portfolio
          </Button>
          <ButtonLink href="/portfolio" variant="dark" icon={<ExternalLink className="h-4 w-4" />}>
            Portfolio view
          </ButtonLink>
        </div>
      </section>

      {/* stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          { l: "Challenges", v: fmt(done), icon: <Target className="h-5 w-5 text-violet-600" /> },
          { l: "Accuracy", v: `${accuracy(s)}%`, icon: <CheckCircle2 className="h-5 w-5 text-emerald-600" /> },
          { l: "Projects", v: projectsDone, icon: <ExternalLink className="h-5 w-5 text-sky-600" /> },
          { l: "Badges", v: `${s.badges.length}/${BADGES.length}`, icon: <Trophy className="h-5 w-5 text-gold-500" /> },
          { l: "Best streak", v: `${s.streak.best}d`, icon: <Flame className="h-5 w-5 text-orange-500" /> },
          { l: "League wins", v: s.league.wins, icon: <LeagueBadge tier={s.league.tier} size={20} /> },
        ].map((x) => (
          <div key={x.l} className="rounded-3xl border border-line bg-white p-4 shadow-soft">
            {x.icon}
            <p className="mt-2 font-display text-2xl font-semibold">{x.v}</p>
            <p className="text-xs font-bold text-muted">{x.l}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.3fr_1fr]">
        <div className="space-y-5">
          {/* skills */}
          <Panel>
            <SectionTitle kicker="Skills" title="Verified skill progress" />
            <div className="rounded-3xl bg-gradient-to-br from-violet-600 to-violet-800 p-5 text-white">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-sm font-bold text-white/70">SQL</p>
                  <h3 className="text-2xl font-bold">
                    Level {sk.level} · {sk.label}
                  </h3>
                </div>
                <Chip tone="dark">Active</Chip>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-2xl bg-white/10 p-2">
                  <p className="font-display text-xl font-semibold">{done}</p>
                  <p className="text-[11px] font-bold text-white/60">challenges completed</p>
                </div>
                <div className="rounded-2xl bg-white/10 p-2">
                  <p className="font-display text-xl font-semibold">{accuracy(s)}%</p>
                  <p className="text-[11px] font-bold text-white/60">accuracy</p>
                </div>
                <div className="rounded-2xl bg-white/10 p-2">
                  <p className="font-display text-xl font-semibold">{conceptsMastered(s.learning.completed)}</p>
                  <p className="text-[11px] font-bold text-white/60">concepts</p>
                </div>
              </div>
              <div className="mt-4 space-y-2">
                {sqlModule.paths.map((p) => {
                  const pr = pathProgress(p, s.learning.completed);
                  return (
                    <div key={p.id} className="flex items-center gap-3 text-sm">
                      <span className="w-36 shrink-0 truncate text-white/80">{p.title}</span>
                      <ProgressBar value={pr.pct} color="bg-gold-400" track="bg-white/15" height="h-2" />
                      <span className="w-10 text-right text-xs font-bold text-white/70">{Math.round(pr.pct * 100)}%</span>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-3">
              {interestedSkills.map((k) => (
                <div key={k.id} className="rounded-2xl border border-dashed border-line p-3">
                  <p className="font-bold">{k.name}</p>
                  <p className="text-xs text-muted">Arena opens season {k.phase}</p>
                </div>
              ))}
            </div>
          </Panel>

          {/* badges */}
          <Panel>
            <SectionTitle kicker="Badges" title={`${s.badges.length} earned`} />
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
              {BADGES.map((b) => {
                const earned = s.badges.includes(b.id);
                return (
                  <div key={b.id} className={cn("flex flex-col items-center rounded-2xl p-2 text-center", !earned && "opacity-55")} title={b.description}>
                    <BadgeGlyph icon={b.icon} color={b.color} size={52} locked={!earned} />
                    <p className="mt-1.5 text-xs font-bold leading-tight">{b.name}</p>
                    <p className="text-[10px] leading-tight text-muted">{b.description}</p>
                  </div>
                );
              })}
            </div>
          </Panel>
        </div>

        <div className="space-y-5">
          {/* league achievements */}
          <Panel>
            <SectionTitle kicker="League achievements" title="Competitive record" />
            <div className="flex items-end justify-between gap-2">
              {LEAGUE_TIERS.map((t) => (
                <div key={t.id} className="flex flex-col items-center gap-1">
                  <LeagueBadge tier={t.id} size={36 + (t.id === tier.id ? 10 : 0)} locked={t.index > bestTierIdx} />
                  <span className={cn("text-[11px] font-bold", t.id === tier.id ? "text-violet-600" : "text-muted")}>{t.name}</span>
                </div>
              ))}
            </div>
            <ul className="mt-4 space-y-1.5 text-sm">
              <li className="flex justify-between">
                <span className="text-muted">Highest league</span>
                <span className="font-bold">{LEAGUE_TIERS[bestTierIdx].name}</span>
              </li>
              <li className="flex justify-between">
                <span className="text-muted">Weekly wins</span>
                <span className="font-bold">{s.league.wins}</span>
              </li>
              <li className="flex justify-between">
                <span className="text-muted">Promotions</span>
                <span className="font-bold">{s.league.history.filter((h) => h.outcome === "promoted").length}</span>
              </li>
              <li className="flex justify-between">
                <span className="text-muted">Best finish</span>
                <span className="font-bold">{s.league.history.length ? `#${Math.min(...s.league.history.map((h) => h.rank))}` : "–"}</span>
              </li>
            </ul>
          </Panel>

          {/* projects */}
          <Panel>
            <SectionTitle kicker="Projects" title="Portfolio work" />
            {PROJECTS.filter((p) => s.projects[p.id]).length === 0 ? (
              <div className="rounded-2xl bg-surface p-4 text-sm">
                <p className="font-semibold">No projects yet</p>
                <p className="mt-1 text-muted">Complete the Retail Business Performance Analysis to add your first project to SkillProof.</p>
                <ButtonLink href="/projects/retail-performance" size="sm" className="mt-3">
                  Start project
                </ButtonLink>
              </div>
            ) : (
              PROJECTS.filter((p) => s.projects[p.id]).map((p) => {
                const pr = s.projects[p.id];
                return (
                  <Link key={p.id} href={`/projects/${p.id}`} className="flex items-center justify-between gap-3 rounded-2xl bg-surface p-3 hover:bg-surface-2">
                    <span>
                      <span className="block font-bold">{p.title}</span>
                      <span className="text-xs text-muted">{pr.status === "completed" ? "Passed" : "In progress"}</span>
                    </span>
                    {pr.score !== undefined && <Chip tone={pr.status === "completed" ? "emerald" : "amber"}>{pr.score}/100</Chip>}
                  </Link>
                );
              })
            )}
          </Panel>

          {/* history */}
          <Panel>
            <SectionTitle kicker="Learning history" title="Recent attempts" />
            {s.learning.log.length === 0 ? (
              <p className="text-sm text-muted">Your solved challenges will appear here.</p>
            ) : (
              <ul className="space-y-1.5">
                {s.learning.log.slice(0, 8).map((l, i) => {
                  const c = sqlModule.getChallenge(l.challengeId);
                  return (
                    <li key={i} className="flex items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-surface">
                      {l.correct ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" /> : <XCircle className="h-4 w-4 shrink-0 text-rose-400" />}
                      <span className="min-w-0 flex-1 truncate text-sm font-semibold">{c?.title ?? l.challengeId}</span>
                      <span className="text-xs text-muted">{timeAgo(l.at)}</span>
                      {l.xp > 0 && <span className="text-xs font-bold text-violet-600">+{l.xp}</span>}
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
        </div>
      </div>

      <Modal open={editAvatar} onClose={() => setEditAvatar(false)} title="Choose your avatar">
        <div className="grid grid-cols-3 gap-3">
          {AVATAR_IDS.map((a) => (
            <button
              key={a}
              onClick={() => {
                s.updateProfile({ avatar: a });
                setEditAvatar(false);
                toast({ tone: "success", title: `Looking good, ${AVATARS[a].label}!` });
              }}
              className={cn("flex flex-col items-center gap-2 rounded-2xl p-3 ring-2 transition", s.profile.avatar === a ? "ring-violet-500 bg-violet-50" : "ring-transparent hover:bg-surface")}
            >
              <Avatar id={a} size={64} />
              <span className="text-sm font-bold">{AVATARS[a].label}</span>
            </button>
          ))}
        </div>
      </Modal>
    </div>
  );
}
