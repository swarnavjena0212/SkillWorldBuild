# SkillSprint: Architecture

> The detailed companion to [progress.md](progress.md). Start there for status, decisions and risks; come here for how things are built. Setup, commands and environment variables live in the [README](README.md) only.
>
> Matches commit `76d653a` (2 Dec 2026).

## Contents

1. [Tech stack](#1-tech-stack)
2. [Where the code lives](#2-where-the-code-lives)
3. [The big picture](#3-the-big-picture)
4. [Key flows](#4-key-flows)
5. [Trust model: who decides what](#5-trust-model-who-decides-what)
6. [Database](#6-database)
7. [External services and AI building blocks](#7-external-services-and-ai-building-blocks)
8. [Safety, privacy and fairness rules](#8-safety-privacy-and-fairness-rules)

---

## 1. Tech stack

### Frontend (runs in the browser)

| Tool | Version | Job |
| --- | --- | --- |
| Next.js | 16.4.6 | Pages, routing, route protection (`src/proxy.ts`). |
| React | 19.3 | Interface components. |
| TypeScript | 5 | Types catch mistakes before running. |
| Tailwind CSS | 4.3 | Styling with design tokens. |
| Zustand | 5.1 | Game state (XP, house, streaks), saved in browser storage. |
| Framer Motion | 14 | Animations. |
| lucide-react | 1.85 | Icons. |
| Custom isometric SVG | ours | The 3D-looking house and world (`src/components/world/iso.tsx`). |
| html-to-image | 1.11.13 | Exports the SkillProof Card as a PNG. |
| Web Audio API | browser | Push-to-talk recording as 16 kHz WAV. |
| Web Crypto | browser | Password hashing for the offline development login only. |

### Backend (the server, `backend/`)

| Tool | Job |
| --- | --- |
| Python 3.12 + FastAPI + Uvicorn | The web API. |
| Pydantic | Validates every request. |
| SQLAlchemy 2 | Database access. |
| PyJWT + scrypt | Session cookies and password hashing. |
| Anthropic SDK | Claude for the mentor, mission generation, interview and written feedback. |
| LangGraph | The mentor's step-by-step workflow. |
| langchain-text-splitters, rank-bm25, NumPy | Knowledge-base chunking, keyword search, vector maths. |
| httpx | Calls to Gnani and the optional avatar service. |
| sqlite3 (built in) | The read-only SQL sandboxes. |
| pytest | 55 automated backend tests. |
| Alembic | Versioned database migrations (`backend/migrations/`). |

### Data

| Store | What's in it |
| --- | --- |
| SQLite `backend/skillsprint.db` (dev) / PostgreSQL + pgvector (prod) | Accounts, learning history, mentor, missions, teams, battles, rewards. |
| `backend/data/generated/shopkart-v1.db` | Read-only ShopKart dataset for missions, battles and team SQL. |
| `backend/data/generated/bazaar-v1.db` | Read-only practice dataset for Practice Arena grading. |
| `game_states` table | The saved game world (XP, resources, house, streak, leagues), one row per player, with a revision number. |
| Browser storage (`skillsprint-state`) | The working copy of the game world while you play; synced to `game_states`. |

---

## 2. Where the code lives

| Path | Contents |
| --- | --- |
| `src/app/` | Every page, one folder per URL. |
| `src/components/` | Building blocks: `world/`, `avatar/`, `mentor/`, `practice/`, `eco/` (shared pieces for the newer features), `layout/`. |
| `src/store/game-store.ts` | Game state and actions, including `applyServerRewards`. |
| `src/lib/game-sync.ts`, `src/components/eco/GameSync.tsx` | Restore the world at sign-in; save it in the background with revision checks. |
| `backend/migrations/` | Alembic migration scripts (baseline 29 tables, plus Career Cards). |
| `src/lib/` | API client, auth, session, voice, game rules. |
| `backend/app/routers/` | API endpoints by feature. |
| `backend/app/models.py`, `models_ecosystem.py` | Database tables. |
| `backend/app/learner/` | **Shared learner context**, recommendations, Learning Twin. |
| `backend/app/mentor/`, `rag/` | Mentor workflow, Claude access, knowledge search. |
| `backend/app/voice/` | Gnani client, speech-to-text, text-to-speech. |
| `backend/app/sandbox/` | Datasets, safe SQL runner, practice answer key. |
| `backend/app/missions/`, `career/`, `interviews/`, `teams/`, `battles/` | One folder per feature engine. |
| `backend/app/evaluation.py` | Shared grading (objective vs written feedback). |
| `backend/app/rewards.py` | **The only place rewards are decided.** |
| `backend/app/career/card.py`, `src/components/eco/{SkillProofCard,CardStudio}.tsx` | SkillProof Card: tier rules, rewards, settings; card face and studio. |
| `backend/app/career_cards/`, `models_career.py`, `routers/career_{cards,admin}.py` | Career Cards: metrics, rule engine (`sync()` is the only issuer), opportunities and applications, notifications, roles, audit log. |
| `src/app/(app)/{career-cards,admin,employer}/`, `src/app/cards/verify/`, `src/components/career/` | Career Cards hub, admin and employer consoles, public verification page, card face, unlock reveal, notification sync. |
| `src/components/arena/Arena.tsx` | Arena kit for Live Battles and Leagues: stage, rank rows, VS banner, duel bars, countdowns. Visual only. |

---

## 3. The big picture

```mermaid
flowchart TB
    subgraph Browser["Browser (Next.js)"]
        UI[Pages]
        Store[(Game state:<br/>XP, house, resources)]
        Rec[Mic recorder]
    end
    subgraph Server["Server (FastAPI)"]
        Auth[Auth & sessions]
        Ctx[Shared learner context]
        Mentor[AI Mentor workflow]
        Feat[Practice · Missions · Roadmap · SkillProof<br/>Interviews · Teams · Battles]
        Eval[Evaluation]
        Reward[Reward ledger]
        Voice[Voice service]
        Sandbox[Safe SQL runner]
    end
    DB[(App database)]
    Data[(ShopKart + Bazaar<br/>read-only datasets)]
    Claude[Claude]
    Gnani[Gnani]

    UI --> Auth
    UI --> Feat
    UI --> Mentor
    Rec --> Voice
    Feat --> Ctx
    Mentor --> Ctx
    Ctx --> DB
    Feat --> Sandbox --> Data
    Feat --> Eval --> Reward --> DB
    Mentor -.optional.-> Claude
    Eval -.optional.-> Claude
    Voice -.optional.-> Gnani
    Reward -->|claimed once| Store
```

Dotted lines are optional services: without a key, the feature falls back and says so.

### How it grew

```mermaid
flowchart LR
    A["Browser-only game<br/>(steps 1–5)"] --> B["+ server, login,<br/>AI Mentor (6–7)"]
    B --> C["+ voice, avatars,<br/>demo portal (8–10)"]
    C --> D["+ SQL sandbox,<br/>7 ecosystem features (11–13)"]
    D --> E["+ server-graded practice,<br/>trustworthy SkillProof (15)"]
    E --> F["Next: server-side game state,<br/>more skills, migrations"]
```

---

## 4. Key flows

### Practice Arena grading (since `fe953c3`)

```mermaid
flowchart TD
    W[Write SQL] --> H[Browser pattern checks:<br/>instant hints only]
    W --> S{Server reachable?}
    S -->|yes| G[Server runs it on Bazaar dataset<br/>and compares with the answer key]
    G --> V[Records attempt with verified = true]
    V --> R1[Result: 'Verified by the server']
    S -->|no| L[Browser decides from pattern checks]
    L --> U[Sent as a normal event:<br/>can never be verified]
    U --> R2[Result: 'Checked in your browser, not verified']
    V --> P[Counts on SkillProof]
    U -.-> X[Shown as self-reported only]
```

### Saving the game world (since `e1b669f`)

```mermaid
sequenceDiagram
    participant B as Browser
    participant S as Server
    B->>S: Sign in → GET /api/game/state
    S-->>B: Saved world + revision (server copy wins)
    Note over B: You play; the world changes
    B->>S: PUT /api/game/state (world, base revision)
    alt base revision is current
        S-->>B: Saved, revision + 1
    else another tab/device saved first
        S-->>B: 409 conflict
        B->>S: GET latest and load it
    end
```

The last synced revision is remembered per account in the browser, so a page reload continues normally instead of being treated as a stale copy.

### SkillProof Card (since `76d653a`)

```mermaid
flowchart LR
    V[Verified evidence:<br/>challenges, missions,<br/>interviews, battles] --> T{Tier rules}
    T --> C[Classic] --> S[Silver] --> G[Gold] --> P[Platinum] --> Q[Quantum]
    T -->|first time a tier is reached| L[Reward ledger:<br/>one-time grant card:&lt;tier&gt;]
    L --> W[XP, resources, badge in your world]
    T --> Face[Card face: earned theme,<br/>finish, chosen stats]
    Face --> Pub[Public profile<br/>hidden fields removed on server]
```

### Career Cards (since `18b4a56`)

```mermaid
flowchart LR
    E[Verified evidence<br/>in the learner context] --> M[Metrics registry]
    M --> R{Card rules<br/>metric, op, value}
    R -->|all met| S["sync(): the only issuer<br/>one row per user and card"]
    S --> U[Unlocked or claimable]
    U --> L[Reward ledger<br/>once per card]
    U --> N[Notification, audit log]
    U --> P[Public verify page<br/>random reference, public cards only]
    U --> O[DEMO opportunities:<br/>reasons, no match %]
    O -->|learner consents| A[Application<br/>snapshot frozen]
    A --> V[Employer review<br/>one step at a time]
```

The AI mentor and recommendations only read cards; they never issue, claim or change them. Admins can create cards and revoke unlocks (with a reason, audited); learners can only claim, hide or withdraw.

### Asking the AI Mentor

```mermaid
flowchart TD
    Q[Question] --> L[Load learner context]
    L --> C{Classify}
    C -->|industry / learning / project / general| R[Search knowledge guides]
    C -->|performance| R2[Search guides on weak topics] --> A[Analyse learning data]
    R --> G[Write answer]
    A --> G
    G -->|Claude key| AI[Claude, citing S1, S2…]
    G -->|no key| OFF[Offline answer, labelled]
    AI --> Recs[Rule-based recommendations]
    OFF --> Recs
```

### Voice

```mermaid
flowchart LR
    Mic[Press mic] --> WAV[16 kHz WAV, ≤30 s] --> STT[Gnani Prisma] --> M[Same mentor workflow] --> Split[Sentence chunks] --> TTS[Gnani Timbre] --> Play[Play in order; mic interrupts]
```

### A mission, start to reward

```mermaid
flowchart TD
    Open[Open mission] --> Write[Write SQL] --> Run[Run & check on ShopKart]
    Run -->|matches answer key| OK[Task correct]
    Run -->|no| Hint[Feedback / hints] --> Write
    OK --> Find[Write findings] --> Submit
    Submit --> Obj[Objective: correctness, efficiency, approach]
    Submit --> Subj[Written: Claude or rubric]
    Obj --> Report
    Subj --> Report
    Obj -->|first pass only| Ledger[Reward ledger] --> World[Your world]
```

### Rewards reaching your world (exactly once)

```mermaid
sequenceDiagram
    participant F as Feature
    participant L as Reward ledger
    participant B as Browser
    F->>L: grant(user, source) by fixed rules
    Note over L: one grant per source, ever
    B->>L: GET pending, then POST claim
    L-->>B: only the grants just claimed
    B->>B: add XP, resources, league points
```

### Live Battle fairness

```mermaid
flowchart TD
    Reg[Register] --> T{Server clock: started?}
    T -->|no| Wait[Problems locked]
    T -->|yes| Set[Equivalent problem set per player]
    Set --> Sub[Submit SQL] --> Chk[Server runs and compares]
    Chk -->|correct| Lock[Problem locked, points kept]
    Chk -->|wrong| Pen[−10% on that problem, never below half] --> Sub
    Lock --> End{Ended?} -->|yes| Final[Ranks fixed once, rewards via ledger]
```

Tie-breaks: score → problems solved → fewer wrong attempts → earlier final correct answer.

### One shared learner context

```mermaid
flowchart LR
    E[Challenge attempts<br/>verified + self-reported] --> C[(Learner context)]
    M[Missions] --> C
    I[Interviews] --> C
    B[Battles] --> C
    G[Goal] --> C
    K[Your corrections] --> C
    C --> Mentor & Twin[Learning Twin] & Road[Roadmap] & Proof[SkillProof] & Next[Dashboard]
```

---

## 5. Trust model: who decides what

The most important design rule: **anything that becomes evidence or a reward must be decided by the server by fixed rules.**

| Thing | Decided by | Trust level |
| --- | --- | --- |
| Practice answer correct (server mode) | Server sandbox | Verified |
| Practice answer correct (offline) | Browser pattern checks | Self-reported |
| Mission task correct | Server sandbox | Verified |
| Battle score and rank | Server | Verified |
| Team SQL part | Server sandbox | Verified |
| Team / mission written parts | Claude or keyword rubric | Feedback only; never affects rewards |
| Interview score | Claude or keyword rubric | Practice feedback; fixed small reward only for completing |
| Guided project pass | Browser | Self-reported |
| XP, resources, house, league rank | Rules run in the browser; saved in the database | Persisted, but **not trustworthy yet** (known risk) |
| Rewards from server features | Reward ledger | Verified, applied once |
| SkillProof Card tier | Server, from verified evidence | Verified; its reward is granted once |
| Career Card unlock | Server rules over verified evidence (`sync()`) | Verified; reward once; admins can revoke (audited) |
| Application status | Employer or admin, one step at a time | Learner can only withdraw; never auto-shortlisted |
| League and battle visuals | Browser (arena kit) | Display only; numbers come from the server or league engine |

SkillProof's *Demonstrated* and *Project-proven* tiers use only verified rows.

---

## 6. Database

```mermaid
erDiagram
    USERS ||--|| PROFILES : has
    USERS ||--o{ LEARNING_EVENTS : records
    USERS ||--o{ CHAT_MESSAGES : asks
    USERS ||--o{ REWARD_GRANTS : earns
    USERS ||--o{ MISSION_SUBMISSIONS : works_on
    MISSIONS ||--o{ MISSION_SUBMISSIONS : for
    MISSION_SUBMISSIONS ||--o{ MISSION_EVALUATIONS : graded_as
    USERS ||--o| CAREER_ROADMAPS : follows
    USERS ||--o{ INTERVIEWS : takes
    INTERVIEWS ||--o{ INTERVIEW_TURNS : contains
    INTERVIEWS ||--o| INTERVIEW_REPORTS : produces
    USERS ||--o| SKILLPROOF_PROFILES : shares
    USERS ||--o| LEARNER_PROFILES : corrects
    TEAMS ||--o{ TEAM_MEMBERS : has
    USERS ||--o{ TEAM_MEMBERS : joins
    TEAMS ||--o{ TEAM_SUBMISSIONS : submits
    COMPETITIONS ||--o{ COMPETITION_PARTICIPANTS : has
    COMPETITIONS ||--o{ COMPETITION_SUBMISSIONS : receives
    COMPETITIONS ||--o{ COMPETITION_RESULTS : ranks
```

| Group | Tables |
| --- | --- |
| Accounts | `users`, `profiles` |
| Learning | `learning_events` (practice attempts carry `verified` when server-graded), `learner_profiles` |
| Mentor | `chat_messages`, `mentor_feedback`, `kb_chunks` |
| Voice | `voice_preferences`, `voice_usage` (counts only) |
| Rewards | `reward_grants` |
| Missions | `missions`, `mission_submissions`, `mission_evaluations` |
| Career | `career_roadmaps`, `skillproof_profiles` |
| Interviews | `interviews`, `interview_turns`, `interview_reports` |
| Teams | `teams`, `team_members`, `team_submissions`, `user_blocks`, `abuse_reports` |
| Battles | `competitions`, `competition_participants`, `competition_submissions`, `competition_results`, `competition_flags` |

| Game world | `game_states` |

**Migrations.** `backend/migrations/` holds Alembic scripts: baseline `d52f12143a6b` creates all 29 tables (with a pgvector column on PostgreSQL), `5031893aab91` adds `skillproof_profiles.card` (card theme, finish and shown fields), and `186232050ad2` adds `users.role` and the 14 Career Cards tables (`career_cards`, `user_career_cards`, `career_card_evidence`, `employer_profiles`, `employer_members`, `opportunities`, `opportunity_cards`, `applications`, `application_status_history`, `employer_challenges`, `employer_challenge_submissions`, `career_notifications`, `notification_preferences`, `audit_log`). Local development still auto-creates tables; production sets `AUTO_CREATE_TABLES=false` and runs `alembic upgrade head`. `tests/test_migrations.py` fails if a table changes without a new migration.

**Spec table names → our tables** (the spec allows combining equivalent models):

| Spec name | Where it lives |
| --- | --- |
| `mission_tasks` | `missions.data.tasks` |
| `career_goals`, `roadmap_stages` | `career_roadmaps` (goal columns + `stages`) |
| `interview_questions`, `interview_responses` | `interview_turns` (one row per question and answer) |
| `skillproof_projects`, `skill_evidence` | Computed from missions, team submissions and verified events |
| `team_challenges` | Challenge catalogue in `backend/app/teams/service.py` |
| `learner_recommendations` | Computed by the recommendation engine from the shared learner context |
| `learning_events`, `learner_profiles`, all others | Tables of the same name |

---

## 7. External services and AI building blocks

| Service | What it is | Where we use it | Without it |
| --- | --- | --- | --- |
| **Claude** (Anthropic SDK, `claude-opus-5-5`) | Large language model. | Mentor answers, question classification, mission generation, interview scoring, written feedback. Structured (schema-checked) output where a fixed shape is needed. | Labelled offline/rubric/template modes. |
| **RAG** | The mentor looks things up in 15 curated guides before answering: chunk → embed → hybrid search (vectors + BM25, merged with Reciprocal Rank Fusion) → re-rank → cite. | Mentor. | Always on. |
| **Embeddings** | Text turned into numbers that capture meaning. | Knowledge search. | Built-in hashing embedder (keyword-like). Voyage AI gives true semantic search. |
| **pgvector** | Vector search inside PostgreSQL. | Production knowledge search. | SQLite + Python maths in development. |
| **LangGraph** | Runs the mentor as small connected steps. | Mentor. | Always on. |
| **LangSmith** | Records each mentor run for debugging. | Optional. | Off. |
| **Gnani Prisma / Timbre** | Speech-to-text and text-to-speech, 11 languages, 34 voices. | Voice mentor, interview voice. | Voice hidden and explained. |
| **Avatar image service** | Turns a photo into an illustration. | Avatar studio. | Photo shown beside the designer for manual matching; never stored. |

None of these has been called with real keys yet; all are tested against fake stand-ins.

---

## 8. Safety, privacy and fairness rules

| Area | Rule |
| --- | --- |
| Passwords | scrypt hashes; login rate-limited. |
| Sessions | httpOnly cookie, checked on every API call. |
| Isolation | Every query filtered by the signed-in user; tested. |
| Secrets | Server-side environment variables only. |
| Photos | Memory only for one request; never stored; no face recognition. |
| Camera / mic | Start only after a click; stopped on leave. |
| Voice | Recordings never stored or logged. |
| AI | Never sets XP, rewards, ranks or results. |
| Evidence | SkillProof tiers use server-verified data only. |
| Tracking | Learning activity inside SkillSprint only; inspect, pause, correct, delete. |
| SkillProof | Owner-approved sections only; never email or ids. |
| Teams | Private codes, opaque member ids, block/report, no DMs. |
| Battles | Server clock and scoring, equal problem sets, locked solves, rate limits, review-only flags. |
| Career Cards | Unlocks from fixed rules over verified evidence; can't be bought; no match percentage; opportunities labelled DEMO; applications need consent and share a frozen snapshot; public verify uses random references and shows public cards only; roles checked on the server. |
