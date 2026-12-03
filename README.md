# SkillSprint

**Learn Skills. Build Your World. Compete With The World.**

SkillSprint is an AI-powered, gamified skill-development platform. Learners solve practical challenges, earn materials to improve their own home in a shared village, compete in weekly leagues, and get personalised guidance from an **AI Career Mentor** that understands their actual progress.

## Architecture

```
Browser ── Next.js 16 app (src/) ── /api/* rewrite ──► FastAPI service (backend/)
                                                         ├─ Auth (scrypt hashes, httpOnly JWT cookie)
                                                         ├─ Profiles & learning events (per-user isolation)
                                                         ├─ Learner Context Engine + rule-based recommendations
                                                         ├─ RAG: Markdown → chunks → embeddings → pgvector/SQLite
                                                         │       hybrid retrieval (vector + BM25 → RRF → rerank)
                                                         └─ LangGraph mentor workflow → Claude (Anthropic SDK)
```

- **Frontend** (`src/`): Next.js App Router, TypeScript, Tailwind CSS 4, Zustand, Framer Motion. Game progress (XP, resources, house, leagues) lives in the browser for this prototype, saved per user.
- **Backend** (`backend/app/`): FastAPI + SQLAlchemy. PostgreSQL + pgvector in production, SQLite for zero-setup development.
- **Auth** is behind an `AuthService` interface (`src/lib/auth`). It uses the backend when it is reachable; otherwise a clearly labelled browser-only development fallback (PBKDF2-hashed, not production-secure).
- **Secrets** never reach the browser: the mentor's Claude calls happen server-side, and the frontend talks to the backend through a same-origin rewrite.

### AI Career Mentor (`backend/app/mentor`, `learner`, `rag`)

1. **Learner Context Engine:** builds a profile from structured learning events only (challenge attempts with failed checks, skips, project submissions): path progress, strengths, struggles, frequent mistakes, 7-day trend, projects.
2. **RAG knowledge engine:** 15 curated documents in `backend/knowledge/` with metadata (skill, topic, industry, difficulty, source, content type). Ingestion parses front matter, chunks with LangChain's Markdown and recursive splitters, embeds and stores chunks. Retrieval fuses vector search (pgvector `<=>` on Postgres) and BM25 with Reciprocal Rank Fusion, then reranks.
3. **LangGraph workflow:** load context → classify question (industry / learning / performance / project / general) → route retrieval → analyse learner data (performance questions) → generate → attach recommendations → structured response with numbered sources.
4. **Recommendation engine:** deterministic rules over real data, for example repeated JOIN errors → revise joins; basics mastered → next path; joins + aggregations done → retail project; project passed → add to SkillProof. Recommendations are suggestions only. Nothing the mentor or LLM does can change XP, scores, ranks or rewards.
5. **Privacy:** users can inspect their context, pause tracking, and permanently clear their events and conversations.

### Voice mentor (`backend/app/voice`, `src/lib/voice`, `src/components/mentor`)

Gnani handles the voice; the existing mentor handles the intelligence. There is no second chatbot.

```
mic (push-to-talk, 16 kHz WAV) -> /api/voice/transcribe (Gnani Prisma STT)
  -> /api/mentor/voice-chat -> the same LangGraph mentor (learner context + RAG), stored in the same conversation
  -> answer split into sentence chunks -> /api/voice/synthesize per chunk (Gnani Timbre TTS) -> played in order
```

- **API contract** (verified against docs.gnani.ai, Dec 2026): base `https://api.vachana.ai`, header `X-API-Key-ID`. STT `POST /stt/v3` (multipart `audio_file`, `language_code`, `model=prisma-v3.0`, `format`, `keyterms`), max 30 s per clip. TTS `POST /api/v1/tts/inference` (JSON `text`, `voice`, `model`, `language`, `speed`, `audio_config`), returns raw audio.
- **Languages:** English, Hindi, Hinglish (TTS `hi-en`; STT `hi-IN,en-IN` with `format=codemix`), Bengali, Tamil, Telugu, Kannada, Malayalam, Marathi, Gujarati, Punjabi. All 11 are documented for both STT and TTS. Timbre v3.0 has 34 voices, each speaking every language.
- **Text mode:** a speaker button on every answer reads it aloud, with pause, resume and stop. Audio is cached per page session and in a short-lived per-user server cache, so replaying an answer isn't charged twice.
- **Voice mode:** push-to-talk with states idle, listening, transcribing, thinking, speaking and error. Pressing the mic while the mentor speaks interrupts it. Mute shows answers as text only. The mic never starts on its own, including after an answer.
- **Reliability and cost:** Gnani allows one active request per key, so calls are queued locally. Only failures where Gnani definitely didn't process the request are retried: 429, 503 and connection errors. 500s and timeouts are never retried. Per-user rate limits apply, and duplicate `request_id`s are rejected or replayed. Usage records hold timings and counts only; costs are estimated only if you set prices.
- **Privacy:** keys stay on the server. Recordings are held in memory for one request and never stored or logged. Audio is served with `Cache-Control: no-store` and has no public URL. Voice is never used for identification, and users can switch voice off in Voice settings.

### Skill ecosystem (`backend/app/{sandbox,missions,career,interviews,teams,battles,learner}`)

One connected journey, built on shared services rather than separate AI systems:

| Service | What it does |
| --- | --- |
| **SQL sandbox** (`sandbox/`) | Deterministic synthetic e-commerce dataset "ShopKart 2025" (customers, products, orders, order_items, payments, returns) with real patterns to find. Queries run read-only with an authorizer, a 2 s time limit, one statement per call and capped results. |
| **Missions** (`missions/`) | 5 curated business missions plus a generator (Claude with every answer key executed and validated, or verified templates when no model is set). Tasks are graded by comparing result sets; written findings get AI or rubric feedback. |
| **Evaluation** (`evaluation.py`) | Keeps objective scoring (correctness, efficiency, approach) apart from subjective feedback (reasoning, interpretation, recommendations). |
| **Reward ledger** (`rewards.py`) | The only place rewards are decided: deterministic, once per source, never from the LLM. The browser claims grants and applies them to the player's world exactly once. |
| **Learner context** (`learner/`) | One shared profile for the Mentor, Learning Twin, Roadmap and SkillProof: challenges, missions, interviews, battles, goal and the learner's own corrections. |
| **Career Roadmap** (`career/roadmap.py`) | Goal templates linked to real paths, missions and interviews. Inserts targeted practice for gaps, marks demonstrated material, never blocks on modules that aren't live, and logs every change with a reason. |
| **SkillProof** (`career/skillproof.py`) | Evidence-based passport with three tiers (Practised, Demonstrated, Project-proven), a project portfolio and an opt-in public page (private / league-only / public, per-section approval). |
| **Interviews** (`interviews/`) | Adaptive interviewer for SQL and Data Analyst: weak answers lead to an easier follow-up on the same concept, strong ones to harder questions. Claude scoring when configured, key-point rubric otherwise. Voice via Gnani when configured. |
| **Teams** (`teams/`) | Private invite codes, roles with one owner each, per-member deliverables, credit and rewards only for submitted work, block and report, no direct messaging. |
| **Career Cards** (`career_cards/`) | Career badges unlocked by deterministic rules over verified evidence, one-time rewards via the ledger, claim mode, expiry and audited revoke. DEMO opportunity hub with consent-based applications, employer review, public verification (`/cards/verify/CC-...`), notifications. Admin and employer consoles at `/admin` and `/employer`. |
| **Live Battles** (`battles/`) | Rolling schedule, equivalent randomised problem variants, server-side timing and scoring, solved problems locked, rate limits, transparent tie-breaks, review-only flags, rewards via the ledger. |

## Run it locally

Prerequisites: Node 20+, Python 3.12.

```bash
# 1. Frontend dependencies
npm install

# 2. Backend virtualenv (first time only)
py -3.12 -m venv backend/.venv
backend/.venv/Scripts/python -m pip install -r backend/requirements.txt   # macOS/Linux: backend/.venv/bin/python

# 3. Start both (two terminals)
npm run api      # FastAPI on http://127.0.0.1:8000 (ingests the knowledge base on first start)
npm run dev      # Next.js on http://localhost:3000
```

Open http://localhost:3000, sign up, create your avatar, set your learning preferences and enter your world. Or open the **demo portal** at **/demo**: pick a demo learner (consistent, moderate or inconsistent), open any feature in one click, see which services are live, and follow a 5-minute presenter script.

Optional: `cp backend/.env.example backend/.env` and add `ANTHROPIC_API_KEY` for live AI answers and `GNANI_API_KEY` (from https://app.gnani.ai/voice) for voice chat. For Postgres + pgvector run `docker compose up -d` and set `DATABASE_URL`.

**Database migrations (Alembic).** Local development creates tables automatically. For production (or to manage the schema yourself), set `AUTO_CREATE_TABLES=false` and run, from `backend/`:

```bash
.venv/Scripts/alembic upgrade head      # create / update the schema
.venv/Scripts/alembic revision --autogenerate -m "describe change"   # after changing a model
.venv/Scripts/alembic stamp head        # once, for a database created before migrations existed
```

### Tests

```bash
npm run test:api   # 64 backend tests: auth & isolation, privacy, retrieval, recommendations, mentor, voice (Gnani mocked), practice grading, missions, roadmap, SkillProof, twin, interviews, teams, battles, career cards
npx tsc --noEmit && npm run lint
```

## API endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/auth/register` · `/login` · `/logout` · `/demo` · `/forgot-password` | Authentication (cookie session) |
| GET | `/api/auth/me` | Current user |
| GET/PUT | `/api/profile` | Avatar, skills, experience, goal, daily time, onboarding step |
| POST | `/api/learning/events` · `/api/learning/sync` | Record learning activity / one-time backfill |
| POST | `/api/mentor/chat` | Ask the mentor (LangGraph workflow) |
| GET | `/api/mentor/history` · `/context` · `/progress` · `/recommendations` | Conversation, inspectable context, progress analysis, recommendations |
| POST | `/api/mentor/feedback` | Rate answers or recommendations |
| PUT | `/api/mentor/tracking` | Pause / resume learning tracking |
| DELETE | `/api/mentor/context` | Delete learning events, conversations and feedback |
| GET | `/api/voice/config` | Voice availability, verified languages and voices, user preferences |
| PUT | `/api/voice/preferences` | Voice on/off, language, voice, speed, auto-read |
| POST | `/api/voice/transcribe` | Speech to text (Gnani Prisma), WAV/MP3/OGG/FLAC/AAC/M4A, 30 s max |
| POST | `/api/voice/synthesize` | Text to speech for one chunk (Gnani Timbre), returns audio |
| POST | `/api/voice/plan` | Split an answer into speakable sentence chunks |
| GET | `/api/voice/usage` | Your own voice usage: counts, audio seconds, latency, failures |
| POST | `/api/mentor/voice-chat` | Voice turn: audio or transcript -> mentor -> answer + speech plan |
| GET/POST | `/api/avatar/capabilities` · `/api/avatar/generate` | Photo-to-avatar (photo held in memory only) |
| GET | `/api/health` | Mode report: LLM, embeddings, database, avatar service |
| GET/PUT | `/api/game/state` | Your saved game world (PUT needs the revision it was based on; stale saves get 409) |
| POST | `/api/practice/{id}/check` | Grade a Practice Arena answer on the server (records a verified attempt) |
| GET/POST | `/api/sql/dataset` · `/api/sql/run` | Dataset schema · run a read-only query |
| GET | `/api/missions` · `/api/missions/{id}` · `/api/missions/{id}/report` | Missions (answer keys stay on the server) |
| POST/PUT | `/api/missions/{id}/tasks/{task}/run` · `/hint` · `/progress` · `/submit` · `/restart` · `/api/missions/generate` | Run & check, hints, autosave, evaluate, retry, generate |
| GET/POST | `/api/rewards/pending` · `/api/rewards/claim` | Server-decided rewards for the player's world |
| GET/PUT | `/api/roadmap` · `/api/roadmap/goals` | Career goal and adaptive roadmap |
| GET/PUT | `/api/skillproof` · GET `/api/skillproof/public/{handle}` | Owner settings and preview · opt-in public profile |
| GET/PUT | `/api/skillproof/card` | SkillProof Card: tier status (grants one-time tier rewards), theme, finish, shown stats |
| GET/PUT | `/api/twin` · `/api/twin/corrections` | Learning Twin profile · "I know this" and hidden insights |
| GET/POST | `/api/interviews` · `/api/interviews/{id}` · `/answer` · `/end` | Adaptive interviews and reports |
| GET/POST/PUT | `/api/teams` · `/join` · `/{id}` · `/roles` · `/work` · `/submit` · `/leave` · `/block` · `/report` | Team challenges |
| GET/POST | `/api/battles` · `/{id}` · `/register` · `/submit` | Live battles, problems and leaderboards |
| GET | `/api/home/next` | Dashboard: what should I do next? |
| GET/POST | `/api/career-cards` · `/{id}/claim` · `/{id}/visibility` · `/seen` · `/history` | Career Cards: status, claim, public/private, history |
| GET/POST | `/api/opportunities` · `/{id}` · `/{id}/application` · `/api/applications` · `/{id}/submit` · `/{id}/withdraw` · `/api/challenges/{id}/submit` | DEMO opportunities, consent-based applications, employer challenges |
| GET/POST/PUT | `/api/notifications` · `/delivered` · `/preferences` | Career notifications and preferences |
| GET | `/api/cards/verify/{reference}` | Public card verification (rate limited, public cards only) |
| GET/POST/PATCH | `/api/employer/...` | Employer console: opportunities, applicants, status moves, challenges (employer role) |
| GET/POST/PUT | `/api/admin/...` | Admin console: cards, unlocks and revoke, applications, audit log, employers, roles (admin role) |

## Database tables

`users`, `profiles`, `learning_events`, `chat_messages` (now with `channel` text/voice in `meta`), `mentor_feedback`, `kb_chunks`, `voice_preferences`, `voice_usage` (metadata only), `game_states`, `reward_grants`, `missions`, `mission_submissions`, `mission_evaluations`, `career_roadmaps`, `interviews`, `interview_turns`, `interview_reports`, `skillproof_profiles`, `learner_profiles`, `teams`, `team_members`, `team_submissions`, `user_blocks`, `abuse_reports`, `competitions`, `competition_participants`, `competition_submissions`, `competition_results`, `competition_flags`, and the Career Cards tables `career_cards`, `user_career_cards`, `career_card_evidence`, `employer_profiles`, `employer_members`, `opportunities`, `opportunity_cards`, `applications`, `application_status_history`, `employer_challenges`, `employer_challenge_submissions`, `career_notifications`, `notification_preferences`, `audit_log` (embedding column is `vector(EMBEDDING_DIM)` on Postgres, JSON on SQLite). Development creates tables on startup; production uses the Alembic migrations in `backend/migrations` (see "Database migrations" above).

## Environment variables

See `backend/.env.example`. Key ones: `AUTH_SECRET`, `DATABASE_URL`, `ANTHROPIC_API_KEY`, `MENTOR_MODEL` (default `claude-opus-5-5`), `EMBEDDINGS_PROVIDER` / `VOYAGE_API_KEY` / `EMBEDDING_DIM`, `LANGSMITH_TRACING` / `LANGSMITH_API_KEY`, `AVATAR_PROVIDER` / `AVATAR_API_URL` / `AVATAR_API_KEY`, `AUTO_CREATE_TABLES`, `GNANI_API_KEY` / `GNANI_STT_MODEL` / `GNANI_TTS_MODEL` / `GNANI_DEFAULT_LANGUAGE` / `GNANI_DEFAULT_VOICE` / `VOICE_ENABLED`, `ADMIN_EMAILS` (comma-separated emails that are given the admin role). Frontend: `BACKEND_URL` (default `http://127.0.0.1:8000`).

## What's mocked or limited

- **LLM:** without `ANTHROPIC_API_KEY` the mentor answers in *offline mode*: knowledge-base excerpts plus your learning data, labelled as not AI-generated.
- **Embeddings:** the default `hashing` embedder is a dependency-free development option (vocabulary overlap, not semantics). Use Voyage for production quality.
- **Avatar generation:** no image model is configured by default. Photos aren't processed; the photo is shown beside the avatar designer on that screen only, so users can match face shape, skin tone, hair, eyes, brows, nose, mouth and facial hair by eye. No face analysis is done.
- **Voice:** without `GNANI_API_KEY`, voice chat and speaker buttons are hidden and explained, and text chat works as usual. STT is clip-based (push-to-talk), not real-time streaming; Gnani's WebSocket stream would need a backend proxy and is the next step. Offline (no-LLM) answers are English only.
- **Missions, interviews, team feedback:** without `ANTHROPIC_API_KEY` written work is scored by a transparent keyword rubric and generated missions come from verified templates; every screen labels which mode was used. Query grading is always objective.
- **Skills:** missions, battles and team SQL parts run on the SQL module; Python and AI Engineering appear as "coming soon" (roadmap stages, interview categories, announced battles) and never block progress.
- **League-only SkillProof:** means visible to signed-in SkillSprint learners, since leagues are simulated in the browser.
- **Career Cards opportunities:** all demo data, labelled DEMO. No real employers, jobs, salaries or partnerships.
- **Password reset:** the endpoint exists but no email provider is configured.
- **Game state:** the world (XP, resources, house, leagues) is saved in the database and restored on any device, but the game rules still run in the browser, so values can be edited before saving. Server-decided rewards are synced in. See progress.md (Known problems & risks).
- **SQL grading:** Practice Arena, missions, battles and team SQL are graded on the server by running the query on a read-only dataset and comparing results (`POST /api/practice/{id}/check` for practice). Offline, practice falls back to browser pattern checks labelled "not verified", which never count as SkillProof evidence. Guided projects are still graded in the browser.
- **Skills:** only SQL is an active module; other skills are labelled "coming soon".
