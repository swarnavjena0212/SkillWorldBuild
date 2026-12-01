import Link from "next/link";
import { ArrowRight, BookOpenCheck, Compass, Hammer, Lightbulb, LineChart, MessageCircleHeart, Route, Sparkles, Target } from "lucide-react";
import { ButtonLink } from "@/components/shared/Button";
import { Logo } from "@/components/shared/Logo";
import { IsoWorld } from "@/components/world/IsoWorld";
import { LandingNav } from "@/components/landing/LandingNav";
import { HouseGrowth } from "@/components/landing/HouseGrowth";
import { GROWTH_STAGES } from "@/data/growth";
import { Eyebrow, Reveal, SectionHeader } from "@/components/landing/Reveal";
import { HOUSE_TIERS } from "@/data/buildings";
import { getSkillMeta } from "@/modules/skills/catalog";

const STEPS = [
  { icon: Compass, title: "Choose a skill", body: "Start with SQL today. More skills open each season." },
  { icon: BookOpenCheck, title: "Learn through challenges", body: "Short, practical problems with instant feedback on what you got right." },
  { icon: Hammer, title: "Earn rewards and build your world", body: "Correct answers earn materials to improve your home, step by step." },
  { icon: MessageCircleHeart, title: "Get guidance from your AI mentor", body: "Personal advice based on what you've practised and where you get stuck." },
];

const MENTOR_POINTS = [
  { icon: LineChart, text: "Connects your skills to how companies actually use them" },
  { icon: Route, text: "Understands what you've completed and how you're progressing" },
  { icon: Target, text: "Spots knowledge gaps from your repeated mistakes" },
  { icon: Hammer, text: "Recommends projects that fit your current level" },
  { icon: Lightbulb, text: "Helps you decide what to learn next" },
];

const CATEGORIES: { name: string; skills: [string, string][] }[] = [
  { name: "Technology", skills: [["sql", "SQL"], ["python", "Python"], ["dsa", "DSA"], ["ai-engineering", "AI Engineering"]] },
  { name: "Business", skills: [["product-management", "Product Management"], ["finance", "Finance"], ["marketing", "Marketing"], ["business-strategy", "Strategy"]] },
  { name: "Analytics", skills: [["excel", "Excel"], ["power-bi", "Power BI"], ["statistics", "Statistics"], ["data-analytics", "Data Analytics"]] },
];

const STAGE_NAMES = ["Basic shelter", "Small wooden house", "Brick house with a garden", "Comfortable two-storey home", "Fully developed home"];

export default function LandingPage() {
  return (
    <div className="overflow-x-clip bg-white text-ink">
      <LandingNav />

      {/* ---------- HERO ---------- */}
      <header className="relative">
        <div className="absolute inset-x-0 top-0 h-[620px] bg-gradient-to-b from-[#f2f0fb] to-white" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 pb-20 pt-32 sm:px-6 lg:grid-cols-[1fr_1fr] lg:pb-24 lg:pt-36 [&>*]:min-w-0">
          <div>
            <Reveal>
              <Eyebrow>Learn Skills · Build Your World · Compete With The World</Eyebrow>
            </Reveal>
            <Reveal delay={0.08}>
              <h1 className="mt-6 text-5xl font-bold leading-[1.02] tracking-[-0.035em] text-night-900 sm:text-6xl lg:text-7xl">
                Your Skills.
                <br />
                Your Growth.
                <br />
                <span className="text-violet-600">Your World.</span>
              </h1>
            </Reveal>
            <Reveal delay={0.16}>
              <p className="mt-6 max-w-lg text-lg text-muted">Learn practical skills, solve real-world challenges, build your own world and get personalised guidance from your AI mentor.</p>
            </Reveal>
            <Reveal delay={0.24} className="mt-9 flex flex-wrap gap-3">
              <ButtonLink href="/signup" size="lg" className="rounded-full" icon={<Sparkles className="h-5 w-5" />}>
                Start Learning
              </ButtonLink>
              <ButtonLink href="#how" variant="secondary" size="lg" className="rounded-full">
                Explore SkillSprint <ArrowRight className="h-4 w-4" />
              </ButtonLink>
            </Reveal>
            <Reveal delay={0.3}>
              <p className="mt-5 text-sm text-muted">
                Free to start · No card needed ·{" "}
                <Link href="/demo" className="font-semibold text-violet-700 hover:underline">
                  See three demo learners
                </Link>
              </p>
            </Reveal>
          </div>
          <Reveal delay={0.2} y={36}>
            <HouseGrowth />
          </Reveal>
        </div>
      </header>

      {/* ---------- HOW IT WORKS ---------- */}
      <section id="how" className="mx-auto max-w-7xl scroll-mt-24 px-4 py-24 sm:px-6">
        <SectionHeader eyebrow="How it works" title="Four simple steps." sub="A daily rhythm that turns practice into progress you can see." />
        <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <Reveal key={s.title} delay={i * 0.08}>
              <div className="relative h-full rounded-3xl border border-line bg-white p-6 shadow-soft transition duration-300 hover:-translate-y-1 hover:shadow-lift">
                <span className="absolute right-5 top-4 font-display text-4xl font-bold text-surface-2">{i + 1}</span>
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-violet-50 text-violet-700">
                  <s.icon className="h-6 w-6" />
                </span>
                <h3 className="mt-5 text-xl font-semibold">{s.title}</h3>
                <p className="mt-1.5 text-muted">{s.body}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ---------- AI MENTOR ---------- */}
      <section id="mentor" className="scroll-mt-24 bg-night-900 py-24 text-white">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2 [&>*]:min-w-0">
          <Reveal>
            <Eyebrow dark>Meet your AI Career Mentor</Eyebrow>
            <h2 className="mt-4 text-4xl font-bold tracking-[-0.03em] sm:text-5xl">A mentor that knows your progress.</h2>
            <p className="mt-4 max-w-md text-lg text-white/70">Not a generic chatbot. Your mentor reads your actual learning history and grounds its explanations in a curated knowledge base.</p>
            <ul className="mt-8 space-y-3">
              {MENTOR_POINTS.map((p) => (
                <li key={p.text} className="flex items-center gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white/10 text-emerald-300">
                    <p.icon className="h-4 w-4" />
                  </span>
                  <span className="text-white/85">{p.text}</span>
                </li>
              ))}
            </ul>
          </Reveal>
          <Reveal delay={0.12}>
            <div className="rounded-[28px] bg-white p-5 text-ink shadow-[0_40px_80px_-30px_rgba(0,0,0,0.7)] sm:p-6">
              <p className="mb-4 text-xs font-bold uppercase tracking-wider text-muted">Example conversation</p>
              <p className="ml-auto max-w-[85%] rounded-2xl rounded-tr-md bg-night-900 px-4 py-3 text-white">I have been learning SQL for two weeks. How will it help me in the industry?</p>
              <div className="mt-4 flex gap-3">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-violet-600 text-white">
                  <Sparkles className="h-4 w-4" />
                </span>
                <div className="space-y-2 rounded-2xl rounded-tl-md bg-surface px-4 py-3 text-[15px] leading-relaxed">
                  <p>You&apos;ve been practising SELECT statements, joins and aggregations. These are the core of everyday data analytics work.</p>
                  <p>For example, an e-commerce company uses SQL to analyse customer purchases, find best-selling products and calculate monthly revenue.</p>
                  <p>Since you&apos;ve got the basics, try the Customer Purchase Analysis project next.</p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2 pl-11">
                <span className="rounded-lg bg-violet-50 px-2 py-1 text-xs font-semibold text-violet-700">Based on your progress</span>
                <span className="rounded-lg bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700">Recommends a next project</span>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ---------- SKILLS ---------- */}
      <section id="skills" className="mx-auto max-w-7xl scroll-mt-24 px-4 py-24 sm:px-6">
        <SectionHeader eyebrow="Explore skills" title="Practical skills, one place." sub="SQL is fully available today. Other skills are on the way and open season by season." />
        <div className="mt-14 grid gap-5 lg:grid-cols-3">
          {CATEGORIES.map((cat, ci) => (
            <Reveal key={cat.name} delay={ci * 0.08}>
              <div className="h-full rounded-3xl bg-[#f5f4fb] p-6">
                <h3 className="text-xl font-semibold">{cat.name}</h3>
                <ul className="mt-4 space-y-2">
                  {cat.skills.map(([id, label]) => {
                    const meta = getSkillMeta(id);
                    const active = meta?.status === "active";
                    return (
                      <li key={id} className="flex items-center justify-between gap-2 rounded-2xl bg-white px-4 py-3 shadow-soft">
                        <span className="flex items-center gap-3 font-semibold">
                          <span className="h-2.5 w-2.5 rounded-full" style={{ background: meta?.color ?? "#94a3b8" }} />
                          {label}
                        </span>
                        {active ? <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-700">Available</span> : <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-xs font-bold text-muted">Coming soon</span>}
                      </li>
                    );
                  })}
                </ul>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ---------- WORLD ---------- */}
      <section id="world" className="scroll-mt-24 bg-[#f5f4fb] py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <SectionHeader eyebrow="Your world grows with you" title="From a shelter to a home." sub="Every challenge you solve earns materials. Your home improves one realistic step at a time." />
          <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {GROWTH_STAGES.map((levels, i) => (
              <Reveal key={i} delay={i * 0.06}>
                <div className="overflow-hidden rounded-3xl bg-white shadow-soft">
                  <IsoWorld buildings={levels} view="focus" className="aspect-[5/4]" />
                  <div className="p-4">
                    <p className="text-xs font-bold text-violet-700">Level {HOUSE_TIERS[i].level}</p>
                    <p className="font-display text-base font-semibold leading-snug">{STAGE_NAMES[i]}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- FINAL CTA ---------- */}
      <section className="px-4 py-24 sm:px-6">
        <Reveal>
          <div className="mx-auto max-w-4xl rounded-[36px] bg-night-900 px-6 py-16 text-center text-white">
            <h2 className="text-4xl font-bold tracking-[-0.03em] sm:text-5xl">Start building skills that matter.</h2>
            <p className="mx-auto mt-3 max-w-lg text-lg text-white/70">Your first SQL challenge takes under five minutes, and your mentor is ready when you are.</p>
            <ButtonLink href="/signup" size="lg" className="mt-8 rounded-full" icon={<ArrowRight className="h-5 w-5" />}>
              Create Your Account
            </ButtonLink>
          </div>
        </Reveal>
      </section>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-5 px-4 py-8 text-sm text-muted sm:flex-row sm:px-6">
          <Logo />
          <nav className="flex flex-wrap justify-center gap-5" aria-label="Footer">
            {[
              ["About", "/about"],
              ["Privacy Policy", "/privacy"],
              ["Terms", "/terms"],
              ["Contact", "/contact"],
            ].map(([l, h]) => (
              <Link key={h} href={h} className="font-semibold hover:text-ink">
                {l}
              </Link>
            ))}
          </nav>
          <p>© 2026 SkillSprint</p>
        </div>
      </footer>
    </div>
  );
}
