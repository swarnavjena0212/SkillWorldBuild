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

### Tests

```bash
npm run test:api   # 31 backend tests: auth & isolation, privacy, retrieval, recommendations, mentor workflow, voice (Gnani mocked)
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

## Database tables

`users`, `profiles`, `learning_events`, `chat_messages` (now with `channel` text/voice in `meta`), `mentor_feedback`, `kb_chunks`, `voice_preferences`, `voice_usage` (metadata only) (embedding column is `vector(EMBEDDING_DIM)` on Postgres, JSON on SQLite). Tables are created on startup.

## Environment variables

See `backend/.env.example`. Key ones: `AUTH_SECRET`, `DATABASE_URL`, `ANTHROPIC_API_KEY`, `MENTOR_MODEL` (default `claude-opus-5-5`), `EMBEDDINGS_PROVIDER` / `VOYAGE_API_KEY` / `EMBEDDING_DIM`, `LANGSMITH_TRACING` / `LANGSMITH_API_KEY`, `AVATAR_PROVIDER` / `AVATAR_API_URL` / `AVATAR_API_KEY`, `GNANI_API_KEY` / `GNANI_STT_MODEL` / `GNANI_TTS_MODEL` / `GNANI_DEFAULT_LANGUAGE` / `GNANI_DEFAULT_VOICE` / `VOICE_ENABLED`. Frontend: `BACKEND_URL` (default `http://127.0.0.1:8000`).

## What's mocked or limited

- **LLM:** without `ANTHROPIC_API_KEY` the mentor answers in *offline mode*: knowledge-base excerpts plus your learning data, labelled as not AI-generated.
- **Embeddings:** the default `hashing` embedder is a dependency-free development option (vocabulary overlap, not semantics). Use Voyage for production quality.
- **Avatar generation:** no image model is configured by default. Photos aren't processed; the photo is shown beside the avatar designer on that screen only, so users can match face shape, skin tone, hair, eyes, brows, nose, mouth and facial hair by eye. No face analysis is done.
- **Voice:** without `GNANI_API_KEY`, voice chat and speaker buttons are hidden and explained, and text chat works as usual. STT is clip-based (push-to-talk), not real-time streaming; Gnani's WebSocket stream would need a backend proxy and is the next step. Offline (no-LLM) answers are English only.
- **Password reset:** the endpoint exists but no email provider is configured.
- **Game state:** XP, resources, house, leagues and rivals are simulated in the browser; only learning events and profiles live on the server.
- **SQL grading:** checks query structure rather than executing queries in a sandbox.
- **Skills:** only SQL is an active module; other skills are labelled "coming soon".
