# SkillSprint: Progress Log

> **Learn Skills. Build Your World. Compete With The World.**
>
> A plain-language record of what we're building, how, and where it stands, updated with every change. Read time: about 5 minutes.
>
> - **How things are built** (stack, folders, every flowchart, database): [ARCHITECTURE.md](ARCHITECTURE.md)
> - **How to run it** (commands, keys, settings): [README.md](README.md)
> - **What users are telling us**: [docs/user-research.md](docs/user-research.md)
>
> Last updated: **3 Dec 2026**, describing code at commit `04a4086`.

---

## 1. Status at a glance

How ready each part is, and how it has been tested. Labels:
- **Ready**: works end to end and is tested.
- **Fallback**: works, but an outside service isn't connected, so a labelled stand-in is used.
- **Prototype**: works for demos, but isn't trustworthy yet.
- **Coming soon**: shown, but not built.

| Feature | Status | Tested how | Honest note |
| --- | --- | --- | --- |
| Practice Arena (SQL) | **Ready** | Automated + browser | Graded on the server since `fe953c3`. Offline, it falls back to a browser check labelled "not verified". |
| Real-World Missions | **Ready** (feedback in **Fallback**) | Automated + browser | Query grading is objective. Written feedback is a keyword rubric until a Claude key is added. |
| SkillProof | **Ready** | Automated + browser | Evidence tiers count only server-verified work. |
| SkillProof Card | **Ready** | Automated + browser | Five tiers (Classic → Quantum) from verified evidence, one-time rewards, themes, finishes, image download, on the public profile. Reward amounts are a first guess (see open questions). |
| Live Battles | **Ready** (needs players) | Automated + browser | Fair and server-scored, but leaderboards are empty until real people play. Restyled as an esports arena in `04a4086` (visual only). |
| Career Cards | **Ready** (opportunities are **DEMO**) | Automated + browser | Career badges unlocked by fixed rules over verified evidence; consent-based applications reviewed by employers. Every opportunity is labelled DEMO: there are no real employers or jobs yet. Reward amounts are a first guess. |
| Team Challenges | **Ready** | Automated; browser for one user only | Multi-person flows are tested only in automated tests. |
| Career Roadmap | **Ready** | Automated + browser | Python, BI and other stages are "coming soon" and never block. |
| Interview Arena | **Fallback** | Automated + browser | Rubric scoring and typed answers until Claude and Gnani keys are added. |
| AI Career Mentor | **Fallback** | Automated (fake AI) + browser | Offline answers until a Claude key is added. Real Claude calls have never run. |
| Learning Twin | **Ready** | Automated + browser | Built from fixed rules over your data; **no AI is involved**, despite the name. |
| Voice (Gnani) | **Fallback** | Automated (fake Gnani) | Hidden until a Gnani key is added. Real Gnani calls have never run. |
| My World, XP, leagues | **Prototype** (saved on server) | Automated + browser | Since `e1b669f` the world is **saved in the database** and restored on any device. The game rules still run in the browser, so values can still be edited before saving. |
| Database migrations | **Ready** | Automated | Alembic scripts for all 43 tables; a test fails if a table changes without a migration. |
| Guided Projects | **Prototype** | Browser | Graded in the browser; shown as self-reported on SkillProof. |
| Python, AI Engineering, PM skills | **Coming soon** | – | Only SQL is live. |
| Frontend automated tests | **Missing** | – | Screens are checked by hand in a browser; there are no automated UI tests. |

---

## 2. What SkillSprint is

A learning platform that feels like a game. You learn real skills (today: **SQL**). As you practise, your **home grows** from a tent to a family home. You can also:
- solve **real business problems** (missions)
- practise **interviews**
- compete in **live battles and teams**
- build a **SkillProof** profile that shows evidence of what you can actually do

An **AI Career Mentor** guides you using only your activity inside SkillSprint.

```mermaid
flowchart LR
    A[Join] --> B[Set a goal] --> C[Practise] --> D[Missions] --> E[Interviews] --> F[Battles & teams] --> G[SkillProof evidence] --> H[Career-ready]
    C -. grows .-> W[Your house]
    D -. grows .-> W
    F -. grows .-> W
```

---

## 3. How we plan and work

1. **Understand** the request and the product summary.
2. **Inspect** the existing code before changing anything, and reuse what works.
3. **Read official docs** for any outside service. Never guess an API.
4. **Phase it**: backend logic and tests first, then screens.
5. **Test**: automated server tests, then check real screens in a browser.
6. **Document**: update this file, ARCHITECTURE.md and the README in the same change.
7. **Commit and push** to GitHub.

**Ground rules:**
- realistic design, not fantasy
- AI never decides rewards
- no fake AI (fallbacks are always labelled)
- privacy first
- secrets stay on the server
- evidence must be verified by the server

---

## 4. Decisions and trade-offs

What we chose, what we didn't, and why. These are the choices most likely to be questioned later.

| Decision | We chose | Instead of | Why | Cost we accepted |
| --- | --- | --- | --- | --- |
| Server language | Separate **Python/FastAPI** server | Doing everything in Next.js | Python has the best AI, RAG and data tooling; it keeps keys and scoring off the browser. | Two servers to run. |
| Dev database | **SQLite** (Postgres + pgvector for production) | Postgres everywhere | Zero setup for local work. | Single file, one process; not for production. |
| Game world | **Saved in the database**, rules still in the browser | Re-writing all game rules on the server now | Persistence and cross-device play now; moving every rule (rewards, upgrades, events) to the server is a much larger job. | Values can still be edited before they're saved (see risks). |
| Saving the world | **Revision numbers** (a stale tab's save is refused) | Last write wins | An old tab can never wipe newer progress. | The losing tab reloads the newer copy instead of merging. |
| Evidence | Only **server-graded** work counts | Trusting browser results | SkillProof must be believable. | Offline practice counts as self-reported only. |
| Grading SQL | **Run the query and compare results** | Matching the query text | Many correct queries look different; results don't lie. | Needed answer keys and datasets. |
| AI's role | Explains, generates, gives feedback | Deciding scores and rewards | AI output can't be audited like fixed rules. | Two scoring paths to keep separate. |
| No AI key | Labelled offline, rubric and template modes | Hiding features or faking AI | Honest demos without paid keys. | Rubric feedback is shallow and keyword-based. |
| Voice | Push-to-talk clips | Live streaming | Simpler, works with Gnani's REST API. | A little slower than live. |
| Battle players | **No fake players** | Bots to fill leaderboards | Fake results would be dishonest. | Battles look empty until people join. |
| Schema changes | **Alembic migrations** (auto-create kept for local dev) | Auto-create only | Versioned, reversible schema changes for production. | Every table change now needs a migration (a test enforces it). |
| SkillProof Card tiers | Unlock from **server-verified evidence** only; one-time reward per tier through the reward ledger | Unlocking from XP or level | XP still runs in the browser; evidence is trustworthy, so the card can be too. | Players who only practise offline can't upgrade the card. |
| Card look | Clearly **not a payment card** (no network logos, no payment-style number, labelled) | A realistic credit-card copy | Avoid anything that could be mistaken for, or used as, a real card. | Slightly less "real" looking. |
| Career Card unlocks | **Fixed rules over verified evidence** (`{metric, op, value}`), one server function issues cards | An AI judging readiness | Rules are auditable and explainable ("why did I get this?"); AI can't be audited. | Rules are coarse; new metrics need code. |
| Matching learners to opportunities | **Reasons, no percentage** (which required cards you hold or miss) | A "92% match" score | The spec forbids a match percentage without a defined method; reasons are honest. | Less eye-catching. |
| Employer applications | **Learner consents; a snapshot is frozen at submission** | Live profile access | Employers see only what was shared, when it was shared. | Snapshot can be out of date; learners can withdraw and re-apply. |
| Arena look | **Esports broadcast style** (dark stage, rank slabs, VS banners), original artwork | Copying a specific game's look | Battles felt "very boring" (your feedback); keep the energy without borrowing anyone's brand. | Two visual styles in the app (light pages, dark arena). |
| Spec table names | Fewer, combined tables | One table per name in the spec | The spec allows it ("don't blindly create every table"): e.g. mission tasks live inside `missions`, interview questions and answers share `interview_turns`, recommendations and skill evidence are computed from the shared learner context. | Mapping documented in ARCHITECTURE.md §6. |

---

## 5. Known problems and risks

| # | Problem | Impact | Plan |
| --- | --- | --- | --- |
| 1 | The world is now saved in the database (`e1b669f`), but the **game rules** (XP awards, upgrades, events) still run in the browser. | A determined user can edit values before they're saved; leagues aren't real competition. | Move the game rules to the server (biggest next step). |
| 2 | Claude and Gnani have never been called with real keys. | The "AI" and "voice" claims are unproven. | One real-key smoke test each, before any demo that relies on them. |
| 3 | Rubric (no-AI) feedback is keyword-based. | Can be gamed or miss good answers. Rewards no longer depend on it. | Use Claude feedback in production; keep rewards objective. |
| 4 | Battles have only 4 variants per problem. | Players may share answers. | Bigger variant pools or generated parameters. |
| 5 | Rate limits, duplicate protection, speech cache and battle finalising live in server memory. | Breaks with more than one server process. | Move to Redis or the database before scaling. |
| 6 | No automated frontend tests. | Screen regressions are only caught by hand. | Add Playwright tests for the main journeys. |
| 7 | ~~No migration scripts.~~ **Closed in `e1b669f`.** | – | Alembic added; production sets `AUTO_CREATE_TABLES=false` and runs `alembic upgrade head`. |
| 8 | Costs unknown (Claude per answer, Gnani per minute). | Can't price the product yet. | Measure in the smoke tests; set cost settings. |
| 9 | Breadth before depth: 7 features, one live skill. | Hard to prove the core loop helps learners. | Measure learning outcomes on SQL first. |
| 10 | "League-only" SkillProof visibility means "any signed-in user". | Name overpromises. | Rename, or make leagues server-side (see #1). |
| 11 | Interface is English-only while voice supports 11 languages. | Mixed experience. | Translate the interface if Indian-language users are a target. |
| 13 | **Career Card opportunities are demo data only.** No employer has signed up. | The hub can look like a job board without jobs. | Every item is labelled DEMO; never claim partnerships, salaries or hiring. Onboard one real employer before calling it live. |
| 14 | Role management is bootstrapped by `ADMIN_EMAILS`. | A wrong setting would give someone admin rights. | Keep the list short; every role change is in the audit log. |
| 12 | **Industry credibility of SkillProof isn't established yet** (user research T1, P1). Evidence is verified by our server, but employers don't know or recognise SkillProof. | The card and profile may not be taken seriously, which undercuts the core differentiator. | Map skills to industry frameworks, industry-reviewed missions, a public "how we assess" page, verification links (ideas in docs/user-research.md §6). Never present it as a formal certification. |

---

## 6. Open questions for you

1. **Game rules on the server?** The world is now saved in the database, but the rules that change it still run in the browser. Moving them to the server makes XP and leagues trustworthy, but it's a large change. When should we do it?
2. **Weekly event damage:** the formula in `src/lib/calamity.ts` is still waiting for your balancing decision.
3. **Next skill after SQL:** Python, Excel/Power BI, or AI Engineering?
4. **Battles without players:** keep them as they are, or hide them until there are enough users?
5. **Keys for real testing:** when can we run one session with real Claude and Gnani keys?
6. **Target users:** if Indian-language speakers are a focus, should the interface be translated?
7. **SkillProof Card rewards:** Silver +100 XP up to Quantum +600 XP (plus resources and league points). Are these amounts right for the game's balance?
8. **Rewards for upskillers** (user research T3): learners who aren't job hunting need their own reason to come back. Which ideas in docs/user-research.md §6 should we test first?
9. **Industry alignment partner** (user research T1): which framework, company or practitioners should validate SkillProof for SQL and data analytics?
10. **Career Card rewards and thresholds:** are the unlock rules and one-time rewards right? They are a first guess.
11. **Podcast retention idea** (user research T4, P2): should we prototype "paste a YouTube podcast, get weekly questions" by hand with a few learners before building anything?

---

## 7. Step-by-step build log

| # | Commit | What we did |
| --- | --- | --- |
| 1 | `f692c5b` | Phase 1 prototype in the browser: landing, login, onboarding, dashboard, My World, Practice Arena, leagues, weekly events, projects, profile, game economy. |
| 2 | `771539e` | Marked the weekly-event damage formula for your design decision. |
| 3 | `f9b1509` | Smoother landing page, inspired by easelearn.ai. |
| 4 | `7728e8c` | Dashboard and app layout restyled from your reference images. |
| 5 | `66df4fc` | Realistic 5-level home as the dashboard centrepiece; three demo players (Meera, Alex, Jordan). |
| 6 | `a8479ee` | Python backend, real login with hashed passwords, avatar studio (photos never stored), new onboarding. |
| 7 | `400f00d` | AI Career Mentor with knowledge search, progress view, recommendations and privacy controls. |
| 8 | `7085c89` | Gnani voice for the mentor (11 languages); detailed avatar designer. |
| 9 | `58b64d5` | Demo portal: pick a player, open any feature, see live service status. |
| 10 | `13d8e78` | Clearer mentor answers; "Voice not set up" message. |
| 11 | `8781f1e` | SQL sandbox with the ShopKart dataset, 5 real-world missions, reward ledger. |
| 12 | `72cce8d` | Server engines for Roadmap, SkillProof, Interviews, Learning Twin, Teams, Battles; shared learner context. |
| 13 | `991c36f` | Screens for all seven features; dashboard "What should I do next?"; reward sync; new navigation. |
| 14 | `d85b91f` | First version of this progress log. |
| 15 | `fe953c3` | Practice Arena graded on the server; SkillProof counts only verified evidence; team rewards ignore keyword padding. |
| 16 | `03916ae` | Devil's-advocate review applied: status table, decisions, risks, open questions; detail moved to ARCHITECTURE.md. |
| 17 | `e1b669f` | Re-ran the full feature spec against the code: all seven features present. Closed its two gaps: the game world is now saved in the database (with stale-tab protection; a reload bug found in testing was fixed), and Alembic migration scripts were added. |
| 18 | `9fb29e9`, `4fffa15` | Recorded `e1b669f` in this file, ARCHITECTURE.md and the README (status, decisions, risks, migration commands, table mapping, new endpoint). |
| 19 | `76d653a` | **SkillProof Card**: a credit-card-style badge with five tiers (Classic, Silver, Gold, Platinum, Quantum) earned from verified evidence. Each new tier gives a one-time reward. Learners pick an earned theme, a finish (matte, gloss, holographic) and which stats to show, and can download it as an image; it also appears on the public profile. First real use of a database migration (adds the card settings column). Browser testing fixed a seam in the holographic effect and made the card switch to a newly earned tier automatically. |
| 20 | `18b4a56` | **Career Cards**: career badges (e.g. Rising Talent) unlocked by fixed rules over server-verified evidence, with one-time rewards, claim mode, expiry and admin revoke. A DEMO opportunity hub where learners apply with consent (a snapshot is frozen at submission) and employers review one step at a time. Public verification by a random reference. Notifications with preferences. The mentor explains cards from evidence and suggests the next card (the open one with the fewest steps left). Admin and employer consoles; roles checked on the server. Testing found that "active days" counted unverified browser attempts; it now counts verified days only. |
| 21 | `04a4086` | **Arena redesign** of Live Battles and Leagues after your feedback that battles looked boring: dark broadcast stage, slanted rank rows with trophies, your row pinned on top, VS banner and duel bars after a battle, countdowns. Visual only; still no fake players. |

---

## 8. Tools and services in one line each

Full explanations are in [ARCHITECTURE.md §7](ARCHITECTURE.md#7-external-services-and-ai-building-blocks).

| Tool | One line |
| --- | --- |
| **html-to-image** | Turns the SkillProof Card into a downloadable PNG in the browser. |
| **Alembic** | Versioned database migrations: how the database changes safely over time. |
| **Claude** (Anthropic) | The AI that writes mentor answers, missions and feedback. Never decides rewards. |
| **RAG** | The mentor looks things up in 15 curated guides and cites them. |
| **LangGraph** | Runs the mentor as small steps (load, classify, search, answer, recommend). |
| **Embeddings / pgvector** | Turn text into numbers so similar meanings can be found quickly. |
| **Gnani** | Speech-to-text (Prisma) and text-to-speech (Timbre) for the voice mentor. Users pick voice, language and speed; no voice disguise or "modulation". |
| **SQL sandboxes** | Two read-only practice shops (ShopKart, Bazaar) where learners' SQL runs safely. |
| **Reward ledger** | The server's record of every reward, so nothing is given twice or by AI. |
| **FastAPI / SQLAlchemy** | The server framework and database layer. |
| **Next.js / React / Tailwind / Zustand** | The website, its components, styling and game state. |

---

## 9. How to keep this file honest

With every change:
1. Add a row to **§7** and to the **Change log** below, with the commit code.
2. Update **§1 Status** if a feature's readiness or testing changed.
3. Add to **§4** if we made a choice someone might question later.
4. Add to, or close, items in **§5 Risks** and **§6 Open questions**.
5. Update the "Last updated" line at the top.
6. Commits that only fill in commit codes in this file (bookkeeping) don't get their own row, so no placeholder is ever left behind.

Never describe something as working unless it has been run and checked.

---

## Change log

| Date | Commit | Change | Why |
| --- | --- | --- | --- |
| 3 Dec 2026 | `04a4086` | Live Battles and Leagues restyled as an esports arena. | Feedback: the battle screen was boring. |
| 3 Dec 2026 | `18b4a56` | Career Cards, demo opportunities, employer review, public verification. | Turn verified skill into career signals, honestly. |
| 3 Dec 2026 | (docs) | User research: added P2 (podcast retention, theme T4). Added risks #13–14 and open questions 10–11. | Record the second interview. |
| 2 Dec 2026 | `01557a1` | Started docs/user-research.md with the first interview (P1). Added risk #12 and open questions 8–9. | Ground product decisions in what users say. |
| 2 Dec 2026 | `76d653a` | SkillProof Card with five tiers and one-time rewards. | Make verified progress visible and rewarding. |
| 2 Dec 2026 | `4fffa15` | README table note now mentions migrations. | It still said tables are only created on startup. |
| 2 Dec 2026 | `9fb29e9` | Recorded `e1b669f` here, in ARCHITECTURE.md and the README. | Keep the docs in step with the code. |
| 2 Dec 2026 | `e1b669f` | Game world saved in the database; Alembic migrations. | The spec requires database persistence (not only browser storage) and migration scripts. |
| 2 Dec 2026 | `03916ae` | Restructured this file after a devil's-advocate review; added ARCHITECTURE.md. | It oversold the product and repeated the README. |
| 2 Dec 2026 | `fe953c3` | Server-graded Practice Arena; verified-only SkillProof evidence; objective-only team rewards. | SkillProof evidence could be faked from the browser. |
| 2 Dec 2026 | `d85b91f` | First progress log. | One place to understand the project. |
| 2 Dec 2026 | `991c36f` | Screens for the seven ecosystem features. | Make them usable. |
| 2 Dec 2026 | `72cce8d` | Server engines for the seven features. | Logic and fairness first, with tests. |
| 2 Dec 2026 | `8781f1e` | SQL sandbox, missions, reward ledger. | Objective, real-world practice. |
| 2 Dec 2026 | `13d8e78` | Readable mentor answers. | Answers were cluttered. |
| 2 Dec 2026 | `58b64d5` | Demo portal. | Easy demos. |
| 2 Dec 2026 | `7085c89` | Voice mentor, avatar designer. | Talk to the mentor; avatars that look like you. |
| 1 Dec 2026 | `400f00d` | AI Career Mentor. | Personal guidance. |
| 1 Dec 2026 | `a8479ee` | Backend, auth, avatar studio, onboarding. | From prototype to product. |
| 1 Dec 2026 | `66df4fc` | Realistic home, demo players. | Realistic progression. |
| 1 Dec 2026 | `7728e8c` | Dashboard redesign. | Match references. |
| 1 Dec 2026 | `f9b1509` | Landing page. | Smoother first impression. |
| 1 Dec 2026 | `771539e` | Calamity formula marker. | Product decision pending. |
| 1 Dec 2026 | `f692c5b` | Phase 1 prototype. | First playable version. |
