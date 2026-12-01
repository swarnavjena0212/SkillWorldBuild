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

Open http://localhost:3000, sign up, create your avatar, set your learning preferences and enter your world. Or open **/demo** to compare three demo learners (consistent, moderate, inconsistent).

Optional: `cp backend/.env.example backend/.env` and add `ANTHROPIC_API_KEY` for live AI answers. For Postgres + pgvector run `docker compose up -d` and set `DATABASE_URL`.

### Tests

```bash
npm run test:api   # 18 backend tests: auth & isolation, privacy controls, retrieval, recommendations, mentor workflow (offline + LLM path with a fake client)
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
| GET/POST | `/api/avatar/capabilities` · `/api/avatar/generate` | Photo-to-avatar (photo held in memory only) |
| GET | `/api/health` | Mode report: LLM, embeddings, database, avatar service |

## Database tables

`users`, `profiles`, `learning_events`, `chat_messages`, `mentor_feedback`, `kb_chunks` (embedding column is `vector(EMBEDDING_DIM)` on Postgres, JSON on SQLite). Tables are created on startup.

## Environment variables

See `backend/.env.example`. Key ones: `AUTH_SECRET`, `DATABASE_URL`, `ANTHROPIC_API_KEY`, `MENTOR_MODEL` (default `claude-opus-5-5`), `EMBEDDINGS_PROVIDER` / `VOYAGE_API_KEY` / `EMBEDDING_DIM`, `LANGSMITH_TRACING` / `LANGSMITH_API_KEY`, `AVATAR_PROVIDER` / `AVATAR_API_URL` / `AVATAR_API_KEY`. Frontend: `BACKEND_URL` (default `http://127.0.0.1:8000`).

## What's mocked or limited

- **LLM:** without `ANTHROPIC_API_KEY` the mentor answers in *offline mode*: knowledge-base excerpts plus your learning data, labelled as not AI-generated.
- **Embeddings:** the default `hashing` embedder is a dependency-free development option (vocabulary overlap, not semantics). Use Voyage for production quality.
- **Avatar generation:** no image model is configured by default; photos are discarded unprocessed and users get an illustrated avatar, and the UI says so.
- **Password reset:** the endpoint exists but no email provider is configured.
- **Game state:** XP, resources, house, leagues and rivals are simulated in the browser; only learning events and profiles live on the server.
- **SQL grading:** checks query structure rather than executing queries in a sandbox.
- **Skills:** only SQL is an active module; other skills are labelled "coming soon".
