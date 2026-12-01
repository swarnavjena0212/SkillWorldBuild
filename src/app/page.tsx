import { ArrowRight, BookOpenCheck, Castle, CheckCircle2, Hammer, ShieldCheck, Swords, Trophy, Zap } from "lucide-react";
import { ButtonLink } from "@/components/shared/Button";
import { Logo } from "@/components/shared/Logo";
import { ResourceIcon } from "@/components/shared/ResourceIcon";
import { Avatar } from "@/components/shared/Avatar";
import { Chip } from "@/components/shared/ui";
import { IsoWorld } from "@/components/world/IsoWorld";
import { LeagueBadge } from "@/components/leagues/LeagueBadge";
import { LEAGUE_TIERS } from "@/data/mock-leagues";
import { SKILL_CATALOG, SKILL_CATEGORIES } from "@/modules/skills/catalog";
import type { BuildingLevels } from "@/types/game";

const HERO_WORLD: BuildingLevels = { foundation: 2, walls: 2, roof: 2, windows: 2, garden: 2, fence: 1, tower: 1, workshop: 1 };

const STAGES: { name: string; caption: string; levels: BuildingLevels }[] = [
  { name: "Basic Shelter", caption: "Day 1", levels: { foundation: 0, walls: 0, roof: 0, windows: 0, garden: 1, fence: 0, tower: 0, workshop: 0 } },
  { name: "Cottage", caption: "First week", levels: { foundation: 1, walls: 1, roof: 1, windows: 0, garden: 1, fence: 1, tower: 0, workshop: 0 } },
  { name: "Proper House", caption: "First month", levels: { foundation: 2, walls: 2, roof: 2, windows: 1, garden: 2, fence: 1, tower: 1, workshop: 0 } },
  { name: "Kingdom Keep", caption: "Mastery", levels: { foundation: 3, walls: 3, roof: 3, windows: 2, garden: 3, fence: 2, tower: 3, workshop: 2 } },
];

const STEPS = [
  { icon: BookOpenCheck, title: "Solve a daily challenge", body: "Short, real-world problems in a few minutes a day.", color: "bg-violet-500" },
  { icon: Zap, title: "Earn XP and resources", body: "Harder, correct answers pay more. Spam pays nothing.", color: "bg-gold-500" },
  { icon: Hammer, title: "Build your world", body: "Spend wood, stone and gold to grow your home.", color: "bg-emerald-500" },
  { icon: Swords, title: "Climb the weekly league", body: "Compete with 20 learners. Top finishers move up.", color: "bg-rose-500" },
];

const BOARD = [
  { name: "Riya Kapoor", avatar: "luna" as const, pts: 1984, you: false },
  { name: "Mateo Silva", avatar: "blaze" as const, pts: 1871, you: false },
  { name: "You", avatar: "nova" as const, pts: 1846, you: true },
  { name: "Hana Sato", avatar: "sage" as const, pts: 1790, you: false },
];

export default function LandingPage() {
  return (
    <div className="bg-surface">
      {/* ---------- HERO ---------- */}
      <header className="relative overflow-hidden bg-night-900 text-white">
        <div className="bg-grid absolute inset-0 opacity-60" />
        <div className="absolute -left-40 top-20 h-[420px] w-[420px] rounded-full bg-violet-600/30 blur-[120px]" />
        <div className="absolute -right-20 bottom-0 h-[360px] w-[360px] rounded-full bg-emerald-500/20 blur-[120px]" />

        <nav className="relative mx-auto flex max-w-7xl items-center justify-between px-4 py-5 sm:px-6">
          <Logo dark />
          <div className="hidden items-center gap-8 text-sm font-semibold text-white/70 md:flex">
            <a href="#how" className="hover:text-white">How it works</a>
            <a href="#skills" className="hover:text-white">Skills</a>
            <a href="#leagues" className="hover:text-white">Leagues</a>
            <a href="#world" className="hover:text-white">Your world</a>
          </div>
          <div className="flex items-center gap-2">
            <ButtonLink href="/login" variant="ghost" size="sm" className="text-white/80 hover:bg-white/10 hover:text-white">
              Log in
            </ButtonLink>
            <ButtonLink href="/signup" variant="gold" size="sm" className="hidden sm:inline-flex">
              Start free
            </ButtonLink>
          </div>
        </nav>

        <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 pb-16 pt-6 sm:px-6 lg:grid-cols-[1fr_1.15fr] lg:pb-24 lg:pt-10">
          <div>
            <Chip tone="dark" className="mb-5 py-1 pl-1 pr-3 text-[13px]">
              <span className="rounded-full bg-emerald-400 px-2 py-0.5 text-[11px] text-night-900">NEW</span>
              Season 1 is live: SQL arena now open
            </Chip>
            <h1 className="text-5xl font-bold leading-[1.02] sm:text-6xl lg:text-7xl">
              Your Skills <br />
              Build Your <span className="text-shimmer">World.</span>
            </h1>
            <p className="mt-5 max-w-lg text-lg text-white/70">Learn real-world skills, compete with others and build your own virtual kingdom.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href="/signup" variant="gold" size="lg" icon={<Castle className="h-5 w-5" />}>
                Start Your Journey
              </ButtonLink>
              <ButtonLink href="#world" variant="dark" size="lg">
                Explore The World
              </ButtonLink>
            </div>
            <div className="mt-8 flex items-center gap-4 text-sm text-white/60">
              <div className="flex -space-x-2">
                {(["luna", "blaze", "sage", "pixel", "atlas"] as const).map((a) => (
                  <Avatar key={a} id={a} size={32} className="ring-2 ring-night-900" />
                ))}
              </div>
              <p>
                <span className="font-bold text-white">12,480 learners</span> built 3,912 houses this week
              </p>
            </div>
          </div>

          <div className="relative">
            <div className="relative overflow-hidden rounded-[32px] ring-1 ring-white/15 shadow-[0_40px_80px_-30px_rgba(0,0,0,0.7)]">
              <IsoWorld buildings={HERO_WORLD} view="hero" className="aspect-[4/3] animate-float" />
            </div>
            <div className="absolute -left-3 top-8 hidden rounded-2xl bg-white p-3 text-ink shadow-lift sm:flex sm:items-center sm:gap-3 animate-float-slow">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-100">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              </div>
              <div>
                <p className="text-xs font-semibold text-muted">Challenge solved</p>
                <p className="flex items-center gap-1.5 font-display font-semibold">
                  +70 <ResourceIcon kind="xp" size={14} /> +20 <ResourceIcon kind="wood" size={14} /> +10 <ResourceIcon kind="stone" size={14} />
                </p>
              </div>
            </div>
            <div className="absolute -right-2 bottom-10 hidden items-center gap-3 rounded-2xl bg-night-800/90 p-3 shadow-lift ring-1 ring-white/10 backdrop-blur sm:flex animate-float">
              <LeagueBadge tier="gold" size={34} />
              <div>
                <p className="text-xs font-semibold text-white/60">Gold League</p>
                <p className="font-display font-semibold">#3 · Promotion zone</p>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* ---------- HOW ---------- */}
      <section id="how" className="mx-auto max-w-7xl scroll-mt-10 px-4 py-20 sm:px-6">
        <p className="text-sm font-bold uppercase tracking-[0.16em] text-violet-600">How SkillSprint works</p>
        <h2 className="mt-2 max-w-2xl text-4xl font-bold sm:text-5xl">Learning powers the game.</h2>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <div key={s.title} className="relative rounded-3xl border border-line bg-white p-6 shadow-soft">
              <span className="absolute right-5 top-4 font-display text-5xl font-bold text-surface-2">{i + 1}</span>
              <div className={`grid h-12 w-12 place-items-center rounded-2xl ${s.color} text-white shadow-soft`}>
                <s.icon className="h-6 w-6" />
              </div>
              <h3 className="mt-5 text-xl font-semibold">{s.title}</h3>
              <p className="mt-1.5 text-muted">{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- SKILLS ---------- */}
      <section id="skills" className="scroll-mt-10 bg-white py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-sm font-bold uppercase tracking-[0.16em] text-violet-600">Skill catalogue</p>
              <h2 className="mt-2 text-4xl font-bold sm:text-5xl">Pick a skill. Play to master it.</h2>
            </div>
            <p className="max-w-sm text-muted">SQL is fully playable today. New skill arenas open each season and plug into the same world.</p>
          </div>
          <div className="mt-10 grid gap-5 lg:grid-cols-3">
            {SKILL_CATEGORIES.map((cat) => (
              <div key={cat} className="rounded-3xl bg-surface p-6">
                <h3 className="text-xl font-semibold">{cat}</h3>
                <ul className="mt-4 space-y-2">
                  {SKILL_CATALOG.filter((s) => s.category === cat).map((s) => (
                    <li key={s.id} className="flex items-center justify-between gap-2 rounded-2xl bg-white px-4 py-3 shadow-soft">
                      <span className="flex items-center gap-3 font-semibold">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} />
                        {s.name}
                      </span>
                      {s.status === "active" ? <Chip tone="emerald">Live now</Chip> : <Chip>Season {s.phase}</Chip>}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- DAILY CHALLENGE ---------- */}
      <section className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.16em] text-violet-600">Daily challenges</p>
          <h2 className="mt-2 text-4xl font-bold sm:text-5xl">Five minutes. One real problem.</h2>
          <p className="mt-4 max-w-md text-lg text-muted">
            Every day brings a challenge matched to your level, with hints when you&apos;re stuck and clear explanations when you&apos;re done.
          </p>
          <ul className="mt-6 space-y-3">
            {["Adaptive difficulty across 7 learning paths", "Instant feedback on what your query got right", "Rewards that grow with difficulty, not volume"].map((t) => (
              <li key={t} className="flex items-center gap-3 font-semibold">
                <CheckCircle2 className="h-5 w-5 text-emerald-500" /> {t}
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-[28px] bg-night-900 p-5 text-white shadow-lift sm:p-6">
          <div className="flex items-center justify-between">
            <Chip tone="dark">Today&apos;s challenge · SQL</Chip>
            <span className="flex items-center gap-1.5 text-sm font-bold text-gold-300">
              <ResourceIcon kind="xp" size={16} /> 88 XP
            </span>
          </div>
          <h3 className="mt-4 text-2xl font-semibold">Find the top five customers by total purchase amount.</h3>
          <pre className="mt-4 overflow-x-auto rounded-2xl bg-night-950 p-4 font-mono text-[13px] leading-relaxed text-white/90">
            <span className="text-violet-300">SELECT</span> c.name, <span className="text-sky-300">SUM</span>(o.total_amount) <span className="text-violet-300">AS</span> total_spent{"\n"}
            <span className="text-violet-300">FROM</span> customers c{"\n"}
            <span className="text-violet-300">JOIN</span> orders o <span className="text-violet-300">ON</span> c.customer_id = o.customer_id{"\n"}
            <span className="text-violet-300">GROUP BY</span> c.customer_id, c.name{"\n"}
            <span className="text-violet-300">ORDER BY</span> total_spent <span className="text-violet-300">DESC</span>{"\n"}
            <span className="text-violet-300">LIMIT</span> <span className="text-gold-300">5</span>;
          </pre>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {["Joins customers and orders", "Totals spend with SUM()", "Sorts highest first", "Returns only five rows"].map((c) => (
              <p key={c} className="flex items-center gap-2 rounded-xl bg-emerald-400/10 px-3 py-2 text-sm font-semibold text-emerald-300">
                <CheckCircle2 className="h-4 w-4" /> {c}
              </p>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- LEAGUES ---------- */}
      <section id="leagues" className="scroll-mt-10 bg-night-900 py-20 text-white">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2">
          <div className="order-2 lg:order-1">
            <div className="rounded-[28px] bg-white/5 p-5 ring-1 ring-white/10">
              <div className="mb-3 flex items-center justify-between text-sm">
                <span className="font-bold">Gold League · Week 14</span>
                <span className="text-white/60">2d 14h left</span>
              </div>
              {BOARD.map((r, i) => (
                <div key={r.name} className={`mb-2 flex items-center gap-3 rounded-2xl px-3 py-2.5 ${r.you ? "bg-violet-600 shadow-glow" : "bg-white/5"}`}>
                  <span className="w-6 text-center font-display font-semibold text-white/70">{i + 1}</span>
                  <Avatar id={r.avatar} size={34} />
                  <span className="flex-1 font-semibold">{r.name}</span>
                  <span className="font-display font-semibold tabular-nums">{r.pts.toLocaleString("en-US")}</span>
                </div>
              ))}
              <p className="mt-3 text-center text-xs font-semibold text-emerald-300">▲ Top 5 promote to Platinum</p>
            </div>
          </div>
          <div className="order-1 lg:order-2">
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-gold-300">Competitive leagues</p>
            <h2 className="mt-2 text-4xl font-bold sm:text-5xl">Compete every week. Rise through five tiers.</h2>
            <p className="mt-4 max-w-md text-lg text-white/70">Weekly cohorts of 20 learners. Points come from correct, harder answers and consistency, so you climb by getting better.</p>
            <div className="mt-8 flex flex-wrap items-end gap-4">
              {LEAGUE_TIERS.map((t) => (
                <div key={t.id} className="flex flex-col items-center gap-2">
                  <LeagueBadge tier={t.id} size={40 + t.index * 6} />
                  <span className="text-xs font-bold text-white/70">{t.name}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ---------- WORLD ---------- */}
      <section id="world" className="mx-auto max-w-7xl scroll-mt-10 px-4 py-20 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-violet-600">Your world</p>
            <h2 className="mt-2 max-w-2xl text-4xl font-bold sm:text-5xl">From a tent to a kingdom, one skill at a time.</h2>
          </div>
          <p className="max-w-sm text-muted">Spend what you earn on walls, roofs, towers and gardens. Every upgrade is visible to your whole village.</p>
        </div>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STAGES.map((s, i) => (
            <div key={s.name} className="overflow-hidden rounded-3xl border border-line bg-white shadow-soft">
              <IsoWorld buildings={s.levels} view="compact" className="aspect-[5/4]" />
              <div className="flex items-center justify-between p-4">
                <div>
                  <p className="text-xs font-bold text-muted">{s.caption}</p>
                  <p className="font-display text-lg font-semibold">{s.name}</p>
                </div>
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-surface font-display font-semibold text-violet-600">{i + 1}</span>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-6 grid gap-4 rounded-3xl bg-gradient-to-r from-night-800 to-night-700 p-6 text-white sm:grid-cols-[auto_1fr_auto] sm:items-center">
          <div className="grid h-14 w-14 place-items-center rounded-2xl bg-white/10">
            <ShieldCheck className="h-7 w-7 text-sky-300" />
          </div>
          <div>
            <h3 className="text-xl font-semibold">Storms come. Your defences hold.</h3>
            <p className="text-white/70">
              Weekly storms, quakes, blizzards and meteor showers test your house. Damage is only cosmetic, and a quick recovery challenge repairs it. You never lose what you&apos;ve built.
            </p>
          </div>
          <ButtonLink href="/signup" variant="gold">
            Build yours
          </ButtonLink>
        </div>
      </section>

      {/* ---------- SKILLPROOF ---------- */}
      <section className="bg-white py-20">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2">
          <div>
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-violet-600">Projects &amp; SkillProof</p>
            <h2 className="mt-2 text-4xl font-bold sm:text-5xl">Proof of skill, not a certificate.</h2>
            <p className="mt-4 max-w-md text-lg text-muted">
              Ship practical projects scored on a clear rubric. Your SkillProof profile shows what you can actually do, ready to share with recruiters.
            </p>
            <ButtonLink href="/signup" className="mt-8" icon={<ArrowRight className="h-5 w-5" />}>
              Start building proof
            </ButtonLink>
          </div>
          <div className="rounded-[28px] border border-line bg-surface p-6 shadow-soft">
            <div className="flex items-center gap-4">
              <Avatar id="pixel" size={64} />
              <div>
                <p className="font-display text-2xl font-semibold">Dev Patel</p>
                <p className="text-sm text-muted">Level 14 · SQL Intermediate · Platinum League</p>
              </div>
            </div>
            <div className="mt-5 grid grid-cols-3 gap-3">
              {[
                ["112", "Challenges"],
                ["86%", "Accuracy"],
                ["3", "Projects"],
              ].map(([v, l]) => (
                <div key={l} className="rounded-2xl bg-white p-3 text-center shadow-soft">
                  <p className="font-display text-2xl font-semibold">{v}</p>
                  <p className="text-xs font-semibold text-muted">{l}</p>
                </div>
              ))}
            </div>
            <div className="mt-4 rounded-2xl bg-white p-4 shadow-soft">
              <div className="flex items-center justify-between">
                <p className="font-semibold">Retail Business Performance Analysis</p>
                <Chip tone="emerald">92 / 100</Chip>
              </div>
              <p className="mt-1 text-sm text-muted">Revenue trends · customer segments · top products</p>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- CTA ---------- */}
      <section className="px-4 py-20 sm:px-6">
        <div className="relative mx-auto max-w-5xl overflow-hidden rounded-[36px] bg-gradient-to-br from-violet-700 via-violet-600 to-night-700 px-6 py-14 text-center text-white shadow-lift">
          <div className="bg-grid absolute inset-0 opacity-50" />
          <Trophy className="relative mx-auto h-12 w-12 text-gold-300" />
          <h2 className="relative mt-4 text-4xl font-bold sm:text-5xl">Your world is waiting.</h2>
          <p className="relative mx-auto mt-3 max-w-lg text-lg text-white/80">Start with SQL today. Your first challenge takes under five minutes.</p>
          <div className="relative mt-8 flex flex-wrap justify-center gap-3">
            <ButtonLink href="/signup" variant="gold" size="lg">
              Start Your Journey
            </ButtonLink>
            <ButtonLink href="/login" variant="dark" size="lg">
              Try the demo
            </ButtonLink>
          </div>
        </div>
      </section>

      <footer className="border-t border-line bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-8 text-sm text-muted sm:flex-row sm:px-6">
          <Logo />
          <p>Learn Skills. Build Your World. Compete With The World.</p>
          <p>© 2026 SkillSprint</p>
        </div>
      </footer>
    </div>
  );
}
