# SkillSprint

**Learn Skills. Build Your World. Compete With The World.**

SkillSprint is a gamified skill-building platform. You solve real challenges, earn XP and resources, build a house in a shared isometric village, compete in weekly leagues, ride out simulated storms, and collect proof of skill in a shareable portfolio.

This repository is the **Phase 1 frontend prototype**: a playable product skeleton running on mock data and browser storage.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000. Click **Play the demo instantly** to load "Alex", a mid-journey Gold-league player, or **Start Your Journey** to sign up and go through onboarding as a new player. Use **Profile menu → Reset demo data** to start over.

## What works

| Area | Highlights |
| --- | --- |
| Landing | Hero with a live isometric village, how it works, skill catalogue, challenge preview, leagues, house progression, SkillProof |
| Auth (mock) | Sign up and log in with validation and a password toggle, plus a one-click demo |
| Onboarding | 7 steps: interests, skill (SQL live, others with "notify me"), level, daily goal, avatar, then into your world |
| Home | Level/XP, league, streak, resources, daily challenge, world preview, league position, learning stats, activity |
| My World | Interactive SVG isometric village. Click house parts; 8 buildings with costs, unlock conditions and visible upgrades |
| Practice Arena | 7 SQL paths with unlock rules, 18 challenges, a highlighted editor, hints, skip, timer, mock evaluation and rewards |
| Leagues | 5 tiers, live 20-player weekly table with zones, countdown, rewards, history, and a detail page per tier |
| Defence & Events | Forecast driven by league rank, wards and defences; event simulation with weather; recovery quizzes repair damage |
| Projects | Retail Business Performance Analysis: dataset, 5 tasks, rubric scoring, rewards; unlocks the Workshop |
| SkillProof | Profile with skills, badges, league record, history, avatar editing; a recruiter-style `/portfolio` with share |

## Architecture

```
src/
  app/                 routes: landing, auth, onboarding, (app)/… game screens, portfolio
  components/          layout, world (isometric renderer), practice, leagues, projects, shared UI
  modules/skills/      SkillModule interface + catalogue; sql/ is the first full module
  data/                buildings, leagues, projects, badges, demo/new-player seeds
  lib/                 pure game rules: progression, rewards, economy, calamity, league, evaluation
  store/               Zustand game store (persisted to localStorage) + UI store
```

- **Game engine vs skill modules.** XP, resources, leagues and the house never import SQL specifics. A new discipline implements `SkillModule` (`src/modules/skills/types.ts`) and registers in `registry.ts`.
- **Deterministic rules.** Rewards, levels, league points and calamity damage are pure functions in `src/lib`, ready to move to a backend.
- **Fair-play guarantees** are built into the rules. Wrong answers and replays earn no league points. Damage is cosmetic and never drops condition below 40%. Players can't attack each other. Gems are cosmetic only.

## What's mocked

- **Authentication:** any credentials work. Accounts live in this browser's localStorage.
- **SQL evaluation:** submissions are checked for required structure (JOIN, GROUP BY, LIMIT…) instead of being executed. `sqlModule.evaluate` is the swap point for a real sandbox.
- **Leaderboards:** fictional rivals progress smoothly through the week. The row shape matches a future live API.
- **Calamities:** run on demand via "Simulate", not on a weekly schedule.
- **Sharing:** uses the native share sheet or copies a link, but portfolios aren't public yet.
- **Not built yet:** payments, real AI feedback, guilds and friends leagues, timed assessments, and other skill arenas. These show "Coming soon" states.

## Stack

Next.js 16 (App Router, Cache Components) · TypeScript · Tailwind CSS 4 · Zustand · Framer Motion · Lucide
