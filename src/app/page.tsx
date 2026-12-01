import { ArrowRight, BookOpenCheck, Check, House, CheckCircle2, Hammer, ShieldCheck, Swords, Trophy, X, Zap } from "lucide-react";
import { ButtonLink } from "@/components/shared/Button";
import { Logo } from "@/components/shared/Logo";
import { ResourceIcon } from "@/components/shared/ResourceIcon";
import { Avatar } from "@/components/shared/Avatar";
import { IsoWorld } from "@/components/world/IsoWorld";
import { LeagueBadge } from "@/components/leagues/LeagueBadge";
import { LandingNav } from "@/components/landing/LandingNav";
import { ProductShowcase } from "@/components/landing/ProductShowcase";
import { Faq } from "@/components/landing/Faq";
import { Eyebrow, Reveal, SectionHeader } from "@/components/landing/Reveal";
import { LEAGUE_TIERS } from "@/data/mock-leagues";
import { SKILL_CATALOG, SKILL_CATEGORIES } from "@/modules/skills/catalog";
import type { BuildingLevels } from "@/types/game";

const HERO_WORLD: BuildingLevels = { foundation: 2, walls: 3, roof: 2, windows: 2, garden: 2, fence: 1, furniture: 2, workshop: 0 };

const STAGES: { name: string; caption: string; levels: BuildingLevels }[] = [
  { name: "Basic Shelter", caption: "Level 1 · Day 1", levels: { foundation: 0, walls: 0, roof: 0, windows: 0, garden: 0, fence: 0, furniture: 0, workshop: 0 } },
  { name: "Wooden Hut", caption: "Level 2 · First week", levels: { foundation: 1, walls: 1, roof: 1, windows: 0, garden: 0, fence: 1, furniture: 1, workshop: 0 } },
  { name: "Brick House", caption: "Level 3 · First month", levels: { foundation: 2, walls: 2, roof: 2, windows: 1, garden: 1, fence: 1, furniture: 1, workshop: 0 } },
  { name: "Two-Storey House", caption: "Level 4 · Steady learner", levels: { foundation: 2, walls: 3, roof: 2, windows: 2, garden: 2, fence: 1, furniture: 2, workshop: 0 } },
  { name: "Family Home", caption: "Level 5 · Mastery", levels: { foundation: 3, walls: 3, roof: 3, windows: 2, garden: 3, fence: 2, furniture: 3, workshop: 1 } },
];

const STEPS = [
  { icon: BookOpenCheck, title: "Solve a daily challenge", body: "Short, real-world problems matched to your level. Five minutes a day.", color: "from-violet-500 to-violet-700" },
  { icon: Zap, title: "Earn XP and resources", body: "Harder, correct answers pay more. Spamming submissions pays nothing.", color: "from-gold-400 to-gold-600" },
  { icon: Hammer, title: "Build your world", body: "Spend wood, stone and gold on walls, roofs, windows and gardens.", color: "from-emerald-400 to-emerald-600" },
  { icon: Swords, title: "Climb the weekly league", body: "Race 20 learners. Top finishers move up a tier every Monday.", color: "from-rose-400 to-rose-600" },
];

const COMPARE: [string, boolean, boolean, boolean][] = [
  ["Practise on real problems daily", false, true, true],
  ["Rewards correctness, not clicks", false, false, true],
  ["Visible, lasting progress you care about", false, false, true],
  ["Fair weekly competition", false, false, true],
  ["Scored projects as proof of skill", true, false, true],
  ["Never lose what you've built", true, false, true],
];

export default function LandingPage() {
  return (
    <div className="overflow-x-clip bg-night-950 text-white">
      <LandingNav />

      {/* ---------- HERO ---------- */}
      <header className="relative overflow-hidden">
        <div className="bg-grid absolute inset-0 opacity-40 [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)]" />
        <div className="absolute -left-40 top-24 h-[480px] w-[480px] rounded-full bg-violet-600/30 blur-[140px]" />
        <div className="absolute -right-24 top-60 h-[380px] w-[380px] rounded-full bg-emerald-500/15 blur-[140px]" />

        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 pb-20 pt-32 sm:px-6 lg:grid-cols-[1fr_1.1fr] lg:pb-28 lg:pt-40 [&>*]:min-w-0">
          <div>
            <Reveal>
              <Eyebrow dark>SQL · Python · Excel · Strategy · PM</Eyebrow>
            </Reveal>
            <Reveal delay={0.08}>
              <h1 className="mt-6 text-5xl font-bold leading-[0.98] tracking-[-0.04em] sm:text-7xl lg:text-[5.4rem]">
                Your skills <br />
                build your <span className="text-shimmer">world.</span>
              </h1>
            </Reveal>
            <Reveal delay={0.16}>
              <p className="mt-6 max-w-lg text-lg text-white/65">
                Learn real-world skills, compete with others and build a home that grows with you. Every <b className="text-white">correct answer</b> becomes something you can see.
              </p>
            </Reveal>
            <Reveal delay={0.24} className="mt-9 flex flex-wrap gap-3">
              <ButtonLink href="/signup" variant="gold" size="lg" className="rounded-full" icon={<House className="h-5 w-5" />}>
                Start Your Journey
              </ButtonLink>
              <ButtonLink href="#showcase" variant="dark" size="lg" className="rounded-full">
                Explore The World <ArrowRight className="h-4 w-4" />
              </ButtonLink>
            </Reveal>
            <Reveal delay={0.32}>
              <p className="mt-5 font-mono text-[11px] uppercase tracking-[0.16em] text-white/40">Free daily challenges · No card · Demo in one click</p>
              <div className="mt-6 flex items-center gap-4 text-sm text-white/55">
                <div className="flex -space-x-2">
                  {(["luna", "blaze", "sage", "pixel", "atlas"] as const).map((a) => (
                    <Avatar key={a} id={a} size={32} className="ring-2 ring-night-950" />
                  ))}
                </div>
                <p>
                  <span className="font-bold text-white">12,480 learners</span> built 3,912 houses this week
                </p>
              </div>
            </Reveal>
          </div>

          <Reveal delay={0.2} y={40} className="relative">
            <div className="relative overflow-hidden rounded-[32px] ring-1 ring-white/15 shadow-[0_40px_100px_-30px_rgba(124,58,237,0.6)]">
              <IsoWorld buildings={HERO_WORLD} view="hero" className="aspect-[4/3] animate-float" />
            </div>
            <div className="absolute -left-4 top-10 hidden items-center gap-3 rounded-2xl bg-white p-3 text-ink shadow-lift animate-float-slow sm:flex">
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
            <div className="absolute -right-3 bottom-10 hidden items-center gap-3 rounded-2xl bg-night-800/90 p-3 shadow-lift ring-1 ring-white/10 backdrop-blur animate-float sm:flex">
              <LeagueBadge tier="gold" size={34} />
              <div>
                <p className="text-xs font-semibold text-white/60">Gold League</p>
                <p className="font-display font-semibold">#3 · Promotion zone</p>
              </div>
            </div>
          </Reveal>
        </div>
      </header>

      {/* ---------- STRIP ---------- */}
      <div className="bg-[#f6f1e7] text-ink">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-6 sm:flex-row sm:px-6">
          <p className="text-lg font-semibold">
            Learn it. Earn it. <span className="text-violet-600">Build it.</span>
          </p>
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-ink/50">1 · Solve &nbsp;&nbsp; 2 · Earn &nbsp;&nbsp; 3 · Build &nbsp;&nbsp; 4 · Compete</p>
        </div>
      </div>

      {/* ---------- HOW ---------- */}
      <section id="how" className="relative mx-auto max-w-7xl scroll-mt-24 px-4 py-28 sm:px-6">
        <SectionHeader dark eyebrow="How it works" title="Learning powers the game." sub="A daily loop that turns practice into visible progress, and progress into motivation." />
        <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <Reveal key={s.title} delay={i * 0.08}>
              <div className="group relative h-full rounded-3xl border border-white/10 bg-white/[0.03] p-6 transition duration-300 hover:-translate-y-1 hover:border-violet-400/40 hover:bg-white/[0.06]">
                <span className="absolute right-5 top-4 font-display text-5xl font-bold text-white/5">{i + 1}</span>
                <div className={`grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br ${s.color} shadow-lg`}>
                  <s.icon className="h-6 w-6 text-white" />
                </div>
                <h3 className="mt-5 text-xl font-semibold">{s.title}</h3>
                <p className="mt-1.5 text-white/55">{s.body}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ---------- SHOWCASE ---------- */}
      <section id="showcase" className="relative scroll-mt-24 overflow-hidden py-24">
        <div className="absolute left-1/2 top-40 h-[500px] w-[700px] -translate-x-1/2 rounded-full bg-violet-700/25 blur-[160px]" />
        <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
          <SectionHeader dark eyebrow="Flagship experience" title="A world that grows with you" sub="Take the tour. This is the real product, running on demo data." />
          <Reveal delay={0.1} className="mt-12">
            <ProductShowcase />
          </Reveal>
        </div>
      </section>

      {/* ---------- SKILLS ---------- */}
      <section id="skills" className="mx-auto max-w-7xl scroll-mt-24 px-4 py-24 sm:px-6">
        <SectionHeader dark eyebrow="Skill catalogue" title="Pick a skill. Play to master it." sub="SQL is fully playable today. New arenas open every season and plug into the same world." />
        <div className="mt-14 grid gap-5 lg:grid-cols-3">
          {SKILL_CATEGORIES.map((cat, ci) => (
            <Reveal key={cat} delay={ci * 0.1}>
              <div className="h-full rounded-3xl border border-white/10 bg-white/[0.03] p-6">
                <h3 className="text-xl font-semibold">{cat}</h3>
                <ul className="mt-4 space-y-2">
                  {SKILL_CATALOG.filter((s) => s.category === cat).map((s) => (
                    <li key={s.id} className="flex items-center justify-between gap-2 rounded-2xl bg-white/[0.04] px-4 py-3 transition hover:bg-white/[0.08]">
                      <span className="flex items-center gap-3 font-semibold">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color, boxShadow: `0 0 12px ${s.color}` }} />
                        {s.name}
                      </span>
                      {s.status === "active" ? (
                        <span className="rounded-full bg-emerald-400/15 px-2.5 py-0.5 text-xs font-bold text-emerald-300">Live now</span>
                      ) : (
                        <span className="rounded-full bg-white/5 px-2.5 py-0.5 text-xs font-bold text-white/45">Season {s.phase}</span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ---------- DAILY CHALLENGE ---------- */}
      <section className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-24 sm:px-6 lg:grid-cols-2 [&>*]:min-w-0">
        <Reveal>
          <Eyebrow dark>Daily challenges</Eyebrow>
          <h2 className="mt-4 text-4xl font-bold tracking-[-0.03em] sm:text-5xl">Five minutes. One real problem.</h2>
          <p className="mt-4 max-w-md text-lg text-white/60">Every day brings a challenge matched to your level, with hints when you&apos;re stuck and clear explanations when you&apos;re done.</p>
          <ul className="mt-6 space-y-3">
            {["Adaptive difficulty across 7 learning paths", "Instant feedback on what your query got right", "Rewards that grow with difficulty, not volume"].map((t) => (
              <li key={t} className="flex items-center gap-3 font-semibold text-white/85">
                <CheckCircle2 className="h-5 w-5 text-emerald-400" /> {t}
              </li>
            ))}
          </ul>
        </Reveal>
        <Reveal delay={0.12}>
          <div className="rounded-[28px] border border-white/10 bg-night-900 p-5 shadow-[0_40px_80px_-30px_rgba(0,0,0,0.8)] sm:p-6">
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold">Today&apos;s challenge · SQL</span>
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
        </Reveal>
      </section>

      {/* ---------- LEAGUES ---------- */}
      <section id="leagues" className="relative scroll-mt-24 overflow-hidden py-24">
        <div className="absolute right-0 top-20 h-[420px] w-[420px] rounded-full bg-gold-500/10 blur-[140px]" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6">
          <SectionHeader dark eyebrow="Competitive leagues" title="Compete every week. Rise through five tiers." sub="Points come from correct, harder answers and consistency, so you climb by getting better." />
          <Reveal delay={0.1} className="mt-14 flex flex-wrap items-end justify-center gap-6 sm:gap-10">
            {LEAGUE_TIERS.map((t) => (
              <div key={t.id} className="flex flex-col items-center gap-3 transition duration-300 hover:-translate-y-2">
                <LeagueBadge tier={t.id} size={48 + t.index * 10} className="drop-shadow-[0_10px_25px_rgba(0,0,0,0.5)]" />
                <span className="font-display font-semibold text-white/80">{t.name}</span>
              </div>
            ))}
          </Reveal>
        </div>
      </section>

      {/* ---------- WORLD ---------- */}
      <section id="world" className="mx-auto max-w-7xl scroll-mt-24 px-4 py-24 sm:px-6">
        <SectionHeader dark eyebrow="Your world" title="From a tent to a family home." sub="Every upgrade is visible to your whole village. Your progress has a place to live." />
        <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {STAGES.map((s, i) => (
            <Reveal key={s.name} delay={i * 0.08}>
              <div className="group overflow-hidden rounded-3xl border border-white/10 bg-white/[0.03] transition duration-300 hover:-translate-y-1 hover:border-violet-400/40">
                <IsoWorld buildings={s.levels} view="focus" className="aspect-[5/4] transition duration-500 group-hover:scale-[1.03]" />
                <div className="flex items-center justify-between p-4">
                  <div>
                    <p className="font-mono text-[11px] uppercase tracking-wider text-white/45">{s.caption}</p>
                    <p className="font-display text-lg font-semibold">{s.name}</p>
                  </div>
                  <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/10 font-display font-semibold text-gold-300">{i + 1}</span>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
        <Reveal delay={0.1}>
          <div className="mt-6 grid gap-4 rounded-3xl border border-white/10 bg-gradient-to-r from-night-800 to-night-700 p-6 sm:grid-cols-[auto_1fr_auto] sm:items-center">
            <div className="grid h-14 w-14 place-items-center rounded-2xl bg-white/10">
              <ShieldCheck className="h-7 w-7 text-sky-300" />
            </div>
            <div>
              <h3 className="text-xl font-semibold">Storms come. Your defences hold.</h3>
              <p className="text-white/65">Weekly storms, quakes, blizzards and meteor showers test your house. Damage is only cosmetic, and a quick recovery challenge repairs it. You never lose what you&apos;ve built.</p>
            </div>
            <ButtonLink href="/signup" variant="gold" className="rounded-full">
              Build yours
            </ButtonLink>
          </div>
        </Reveal>
      </section>

      {/* ---------- COMPARISON ---------- */}
      <section className="mx-auto max-w-5xl px-4 py-24 sm:px-6">
        <SectionHeader dark eyebrow="The SkillSprint advantage" title="Why SkillSprint?" sub="How we compare to the ways people usually learn." />
        <Reveal delay={0.1} className="mt-12 overflow-x-auto rounded-[28px] border border-white/10 bg-white/[0.03]">
          <table className="w-full min-w-[560px] text-left">
            <thead>
              <tr className="border-b border-white/10 text-sm text-white/60">
                <th className="px-6 py-4 font-semibold">What you get</th>
                <th className="px-4 py-4 text-center font-semibold">Online courses</th>
                <th className="px-4 py-4 text-center font-semibold">Quiz apps</th>
                <th className="bg-violet-500/15 px-4 py-4 text-center font-bold text-white">SkillSprint</th>
              </tr>
            </thead>
            <tbody>
              {COMPARE.map(([label, a, b, c]) => (
                <tr key={label} className="border-b border-white/5 last:border-0">
                  <td className="px-6 py-4 font-semibold text-white/85">{label}</td>
                  {[a, b, c].map((v, i) => (
                    <td key={i} className={`px-4 py-4 text-center ${i === 2 ? "bg-violet-500/10" : ""}`}>
                      {v ? <Check className="mx-auto h-5 w-5 text-emerald-400" /> : <X className="mx-auto h-5 w-5 text-rose-400/80" />}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </Reveal>
      </section>

      {/* ---------- SKILLPROOF ---------- */}
      <section className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-24 sm:px-6 lg:grid-cols-2 [&>*]:min-w-0">
        <Reveal>
          <Eyebrow dark>Projects &amp; SkillProof</Eyebrow>
          <h2 className="mt-4 text-4xl font-bold tracking-[-0.03em] sm:text-5xl">Proof of skill, not a certificate.</h2>
          <p className="mt-4 max-w-md text-lg text-white/60">Ship practical projects scored on a clear rubric. Your SkillProof profile shows what you can actually do, ready to share with recruiters.</p>
          <ButtonLink href="/signup" className="mt-8 rounded-full" icon={<ArrowRight className="h-5 w-5" />}>
            Start building proof
          </ButtonLink>
        </Reveal>
        <Reveal delay={0.12}>
          <div className="rounded-[28px] border border-white/10 bg-white p-6 text-ink shadow-[0_40px_80px_-30px_rgba(124,58,237,0.5)]">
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
                <div key={l} className="rounded-2xl bg-surface p-3 text-center">
                  <p className="font-display text-2xl font-semibold">{v}</p>
                  <p className="text-xs font-semibold text-muted">{l}</p>
                </div>
              ))}
            </div>
            <div className="mt-4 flex items-center justify-between rounded-2xl bg-surface p-4">
              <div>
                <p className="font-semibold">Retail Business Performance Analysis</p>
                <p className="text-sm text-muted">Revenue trends · customer segments · top products</p>
              </div>
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-700">92/100</span>
            </div>
          </div>
        </Reveal>
      </section>

      {/* ---------- FAQ ---------- */}
      <section id="faq" className="scroll-mt-24 px-4 py-24 sm:px-6">
        <SectionHeader dark eyebrow="FAQ" title="Questions, answered." />
        <Reveal delay={0.1} className="mt-12">
          <Faq />
        </Reveal>
      </section>

      {/* ---------- CTA ---------- */}
      <section className="px-4 pb-24 sm:px-6">
        <Reveal>
          <div className="relative mx-auto max-w-5xl overflow-hidden rounded-[36px] border border-white/10 bg-gradient-to-br from-violet-700 via-violet-600 to-night-700 px-6 py-16 text-center shadow-[0_50px_120px_-40px_rgba(124,58,237,0.8)]">
            <div className="bg-grid absolute inset-0 opacity-40" />
            <Trophy className="relative mx-auto h-12 w-12 text-gold-300" />
            <h2 className="relative mt-4 text-4xl font-bold tracking-[-0.03em] sm:text-6xl">Your world is waiting.</h2>
            <p className="relative mx-auto mt-3 max-w-lg text-lg text-white/80">Start with SQL today. Your first challenge takes under five minutes.</p>
            <div className="relative mt-8 flex flex-wrap justify-center gap-3">
              <ButtonLink href="/signup" variant="gold" size="lg" className="rounded-full">
                Start Your Journey
              </ButtonLink>
              <ButtonLink href="/demo" variant="dark" size="lg" className="rounded-full">
                Compare demo players
              </ButtonLink>
            </div>
          </div>
        </Reveal>
      </section>

      <footer className="border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-8 text-sm text-white/45 sm:flex-row sm:px-6">
          <Logo dark />
          <p>Learn Skills. Build Your World. Compete With The World.</p>
          <p>© 2026 SkillSprint</p>
        </div>
      </footer>
    </div>
  );
}
