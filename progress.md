# SkillSprint: Progress Log

> **Learn Skills. Build Your World. Compete With The World.**
>
> This file explains, in plain language, what we are building, how we are building it, and every step taken so far. It is updated with every change to the product, so it always matches the code.
>
> Last updated: **2 Dec 2026**, after commit `991c36f`.

---

## Contents

1. [What is SkillSprint? (the 1-minute version)](#1-what-is-skillsprint-the-1-minute-version)
2. [How we planned](#2-how-we-planned)
3. [Step-by-step build log](#3-step-by-step-build-log)
4. [Tech stack: what we use and why](#4-tech-stack-what-we-use-and-why)
5. [System design (with flowcharts)](#5-system-design-with-flowcharts)
6. [New tools and services, explained simply](#6-new-tools-and-services-explained-simply)
7. [Feature guide: every part of the product](#7-feature-guide-every-part-of-the-product)
8. [Database: what we store](#8-database-what-we-store)
9. [Safety, privacy and fairness rules](#9-safety-privacy-and-fairness-rules)
10. [What's real, what's a fallback, what's next](#10-whats-real-whats-a-fallback-whats-next)
11. [How to run it](#11-how-to-run-it)
12. [Glossary](#12-glossary)
13. [Change log (update this every time)](#13-change-log-update-this-every-time)

---

## 1. What is SkillSprint? (the 1-minute version)

SkillSprint is a **learning platform that feels like a game**. You learn real skills (today: **SQL**), and every time you practise, your **home in a small 3D world grows**, from a tent to a family home. You also compete in **leagues and live battles**, solve **real business problems**, practise **job interviews**, and build a **SkillProof** profile that shows evidence of what you can actually do.

An **AI Career Mentor** watches only your learning activity inside SkillSprint and gives personal advice, by text or by voice.

**The journey we're building:**

```mermaid
flowchart LR
    A[Beginner joins] --> B[Sets a career goal]
    B --> C[Practises SQL challenges]
    C --> D[Solves real-world missions]
    D --> E[Practises interviews]
    E --> F[Competes in battles and teams]
    F --> G[SkillProof shows evidence]
    G --> H[Career-ready]
    C -. every step .-> W[House grows in My World]
    D -. every step .-> W
    F -. every step .-> W
```

---

## 2. How we planned

We follow the same pattern every time a big request comes in:

| Step | What we do | Why |
| --- | --- | --- |
| **1. Understand** | Read the product summary and the full specification. | So we build the right thing, not just a thing. |
| **2. Inspect** | Look at the existing code before changing anything. | Reuse what works; don't build a second copy of something. |
| **3. Check outside docs** | For any external service (Claude, Gnani), read the official documentation first. | Never guess API endpoints or settings. |
| **4. Plan in phases** | Split big work into small phases (backend first, then screens). | Each phase can be tested on its own. |
| **5. Build** | Write the code in small, testable pieces. | Easier to find mistakes. |
| **6. Test** | Automated tests on the server, plus checking real screens in a browser. | "It compiles" is not the same as "it works". |
| **7. Document & push** | Update the README and this file, commit, push to GitHub. | You can always see what changed and why. |

**Ground rules we set from the start (and still follow):**

- The game must feel **realistic and modern**, not fantasy (no castles or floating islands).
- **AI never decides rewards.** XP, resources, ranks and competition results come only from fixed, testable rules.
- **No fake AI.** If an AI service isn't configured, the app says so and uses a clearly labelled fallback.
- **Privacy first.** No passwords stored in plain text, no photos stored, no tracking outside SkillSprint.
- **Secrets stay on the server.** API keys never reach the browser.

---

## 3. Step-by-step build log

Each step below matches a commit on GitHub (`swarnavjena0212/SkillWorldBuild`).

### Step 1: Phase 1 frontend prototype (`f692c5b`)
- Built the whole app as a **browser-only prototype** with sample (mock) data saved in the browser.
- Pages: landing, login/signup, onboarding, dashboard, My World, Practice Arena (SQL challenges), Leagues, Defence & Events (weekly "calamities"), Projects, Profile.
- Created the **game economy**: XP, levels, resources (wood, stone, gold), streaks, badges.

### Step 2: Calamity balancing marker (`771539e`)
- Marked the damage formula for weekly events as a design decision to tune later.

### Step 3: Smoother landing page (`f9b1509`)
- Redesigned the landing page using easelearn.ai as a reference for smoothness and flow.

### Step 4: Dashboard redesign (`7728e8c`)
- Restyled the dashboard and app layout to match the reference images you shared.

### Step 5: Realistic house + demo players (`66df4fc`)
- Replaced fantasy elements with a **realistic 5-level home**: tent → wooden hut → brick house with garden → two-storey house → family home.
- Made the house the **dashboard centrepiece** ("the goat of our product").
- Added **3 demo players** to show how habits change outcomes:
  - **Meera** (practises daily): #1 in Diamond, finished family home.
  - **Alex** (most days): mid-table in Gold, brick house with some damage.
  - **Jordan** (rarely): bottom of Bronze, wooden hut at 64% condition.

### Step 6: Real backend, auth, avatar studio, onboarding (`a8479ee`)
- Added the **Python backend** (FastAPI) and a **database**.
- Real **sign-up/login** with securely hashed passwords and protected pages.
- **Avatar studio**: take a photo, upload one, or design without a photo (photos are never stored).
- New onboarding: skills, experience, goal, daily time.

### Step 7: AI Career Mentor (`400f00d`)
- **My Mentor** page with Ask Mentor / My Progress / Recommendations.
- The mentor uses **RAG** (it looks things up in 15 curated guides) and **your real learning data**.
- Privacy panel: inspect, pause or delete what the mentor knows.

### Step 8: Voice mentor + better avatars (`7085c89`)
- **Gnani voice**: speak to the mentor (speech-to-text) and hear answers (text-to-speech), in 11 languages.
- Avatar designer got face shape, eyes, brows, nose, mouth, facial hair and more; your photo can sit beside the designer so you can match it by eye.
- Fixed: a server restart no longer signs everyone out.

### Step 9: Demo portal (`58b64d5`)
- `/demo` became a **portal**: pick a demo player, open any feature in one click, see which services are live, and follow a 5-minute presenter script.

### Step 10: Readable mentor answers (`13d8e78`)
- Answers now use short sections with one idea per bullet and clearer typography.
- The chat now says "Voice not set up" instead of hiding voice silently.

### Step 11: SQL sandbox + Real-World Missions (`8781f1e`)
- A **safe SQL playground** with a realistic online-shop dataset ("ShopKart 2025").
- **5 business missions** graded by actually running your SQL.
- A **reward ledger** on the server: the single, trusted place where rewards are decided.

### Step 12: Six more feature engines on the server (`72cce8d`)
- **Career Roadmap**, **SkillProof**, **Interview Arena**, **Learning Twin**, **Team Challenges**, **Live Battles**.
- One **shared learner context** so the Mentor, Twin, Roadmap and SkillProof all see the same history.

### Step 13: Screens for all seven features (`991c36f`)
- New pages: Missions, Roadmap, Interviews, Battles, Teams, SkillProof (plus a public share page).
- **Learning Twin** tab in My Mentor and a **"What should I do next?"** panel on the dashboard.
- Rewards from the server now flow into your world automatically, exactly once.
- New 10-item navigation, with a "More" menu on phones.

---

## 4. Tech stack: what we use and why

### 4.1 Frontend (what you see in the browser)

| Tool / library | Version | What it does for us |
| --- | --- | --- |
| **Next.js** | 16.4.6 | The web framework: pages, routing, page protection (`src/proxy.ts`). |
| **React** | 19.3 | Builds the interface from reusable components. |
| **TypeScript** | 5 | JavaScript with types, so many mistakes are caught before running. |
| **Tailwind CSS** | 4.3 | Styling with small utility classes; our colours are defined as design tokens. |
| **Zustand** | 5.1 | Stores the game state (XP, house, streaks) and saves it in the browser. |
| **Framer Motion** | 14 | Smooth animations (page transitions, the growing house). |
| **lucide-react** | 1.85 | The icon set. |
| Custom SVG renderer | (ours) | Draws the 3D-looking (isometric) house and world: `src/components/world/iso.tsx`. |
| Web Audio API | (browser) | Records your voice as WAV for push-to-talk. |
| Web Crypto | (browser) | Hashes passwords in the offline development login. |

**Main frontend folders**

| Folder | Contains |
| --- | --- |
| `src/app/` | Every page (one folder per URL). |
| `src/components/` | Reusable building blocks (buttons, panels, world, avatar, mentor, `eco/` for the new features). |
| `src/store/` | Game state (`game-store.ts`). |
| `src/lib/` | Helpers: API client, auth, voice, rewards, progression. |
| `src/data/` | Fixed game data: buildings, badges, demo players. |

### 4.2 Backend (the server, in `backend/`)

| Tool / library | What it does for us |
| --- | --- |
| **Python 3.12** | The backend language. |
| **FastAPI** | Builds the web API (`/api/...` endpoints) with automatic input validation. |
| **Uvicorn** | Runs the FastAPI server. |
| **Pydantic** | Checks that every request has the right shape and limits. |
| **SQLAlchemy 2** | Talks to the database using Python classes instead of raw SQL. |
| **PyJWT** | Creates the login session token (stored in a secure cookie). |
| **hashlib scrypt** | Hashes passwords so they're never stored as plain text. |
| **Anthropic SDK** | Calls Claude (the AI) for the mentor, missions, interviews and feedback. |
| **LangGraph** | Runs the mentor as a step-by-step workflow. |
| **langchain-text-splitters** | Cuts the knowledge guides into searchable chunks. |
| **rank-bm25** | Keyword search for the knowledge base. |
| **NumPy** | Vector maths for meaning-based search. |
| **httpx** | Calls outside services (Gnani voice, avatar image service). |
| **sqlite3** (built-in) | Runs learners' SQL safely against the mission dataset. |
| **pytest** | Automated tests (45 tests today). |

**Main backend folders** (`backend/app/`)

| Folder / file | Contains |
| --- | --- |
| `routers/` | The API endpoints, grouped by feature. |
| `models.py`, `models_ecosystem.py` | Database tables. |
| `security.py` | Password hashing, sessions, login rate limits. |
| `mentor/` | The AI mentor workflow and Claude access. |
| `rag/` | Knowledge base: ingest, embeddings, hybrid search. |
| `learner/` | **Shared learner context**, recommendations, Learning Twin. |
| `voice/` | Gnani client, speech-to-text, text-to-speech. |
| `sandbox/` | ShopKart dataset and the safe SQL runner. |
| `missions/` | Mission catalogue, grading, generator. |
| `career/` | Career roadmap and SkillProof. |
| `interviews/` | Question bank and the adaptive interviewer. |
| `teams/` | Team challenges. |
| `battles/` | Live competitions. |
| `evaluation.py` | Shared grading (objective vs written feedback). |
| `rewards.py` | **The only place rewards are decided.** |

### 4.3 Database

| Option | When | Why |
| --- | --- | --- |
| **SQLite** | Development (default) | Zero setup: a single file (`backend/skillsprint.db`). |
| **PostgreSQL + pgvector** | Production | Robust database plus fast "meaning" search on vectors. Started with `docker-compose.yml`. |
| **Separate SQLite file** | Missions/battles | The read-only ShopKart dataset (`backend/data/generated/shopkart-v1.db`), generated on first start. |
| **Browser storage** | Game world | XP, house and resources live in the browser (Zustand persist); server rewards are synced in. |

---

## 5. System design (with flowcharts)

### 5.1 The big picture

```mermaid
flowchart TB
    subgraph Browser["Browser (Next.js app)"]
        UI[Pages and components]
        Store[(Game state<br/>XP, house, resources)]
        Rec[Mic recorder]
    end

    subgraph Server["Backend (FastAPI)"]
        Auth[Auth and sessions]
        Ctx[Shared learner context]
        Mentor[AI Mentor workflow]
        Feat[Missions · Roadmap · SkillProof<br/>Interviews · Teams · Battles]
        Eval[Evaluation service]
        Reward[Reward ledger]
        Voice[Voice service]
        Sandbox[Safe SQL runner]
    end

    DB[(App database<br/>SQLite or Postgres+pgvector)]
    Shop[(ShopKart dataset<br/>read-only)]
    Claude[Claude AI<br/>Anthropic]
    Gnani[Gnani<br/>speech services]

    UI -->|/api/... with session cookie| Auth
    UI --> Feat
    UI --> Mentor
    Rec --> Voice
    Feat --> Ctx
    Mentor --> Ctx
    Ctx --> DB
    Feat --> Eval
    Eval --> Reward
    Reward --> DB
    Feat --> Sandbox --> Shop
    Mentor -.optional.-> Claude
    Eval -.optional.-> Claude
    Voice -.optional.-> Gnani
    Reward -->|claimed once| Store
```

**How to read it:** the browser only talks to *our* server. Our server talks to outside services (Claude, Gnani) when they're configured. Dotted lines mean "optional": if a key is missing, the feature falls back and says so.

### 5.2 How the system expanded over time

```mermaid
flowchart LR
    S1["Steps 1–5<br/>Browser-only game<br/>(mock data)"] --> S2["Steps 6–7<br/>+ FastAPI server<br/>+ real login<br/>+ AI Mentor (RAG)"]
    S2 --> S3["Steps 8–10<br/>+ Gnani voice<br/>+ avatar designer<br/>+ demo portal"]
    S3 --> S4["Steps 11–13<br/>+ SQL sandbox<br/>+ 7 ecosystem features<br/>+ reward ledger"]
    S4 --> S5["Next<br/>Python / AI modules<br/>real-time voice<br/>migrations"]
```

### 5.3 Signing in

```mermaid
sequenceDiagram
    participant U as You
    participant B as Browser
    participant S as Server
    U->>B: Email + password
    B->>S: POST /api/auth/login
    S->>S: Check scrypt hash, rate limit
    S-->>B: Session cookie (httpOnly)
    B->>B: Next.js proxy lets you into protected pages
```

If the server is down, a clearly labelled **development login** works in the browser only.

### 5.4 Asking the AI Mentor

```mermaid
flowchart TD
    Q[Your question] --> L[Load your learner context]
    L --> C{Classify question}
    C -->|industry / learning / project / general| R[Search knowledge guides]
    C -->|performance| R2[Search guides on your weak topics]
    R2 --> A[Analyse your learning data]
    R --> G[Write the answer]
    A --> G
    G -->|Claude configured| AI[Claude writes it, citing S1, S2…]
    G -->|no key| OFF[Offline answer built from guides + your data, labelled]
    AI --> Recs[Attach rule-based recommendations]
    OFF --> Recs
    Recs --> Out[Answer + sources + next steps]
```

### 5.5 Voice conversation

```mermaid
flowchart LR
    Mic[Press mic] --> WAV[Record 16 kHz WAV<br/>max 30 s]
    WAV --> STT[Gnani Prisma<br/>speech → text]
    STT --> M[Same AI Mentor workflow]
    M --> Split[Split answer into sentences]
    Split --> TTS[Gnani Timbre<br/>text → speech, one sentence at a time]
    TTS --> Play[Play in order<br/>press mic to interrupt]
```

### 5.6 A Real-World Mission, from start to reward

```mermaid
flowchart TD
    Open[Open mission] --> Brief[Read scenario, role, objectives]
    Brief --> Write[Write SQL for a task]
    Write --> Run[Run & check]
    Run --> Sand[Safe runner executes on ShopKart]
    Sand --> Cmp{Same result as<br/>the answer key?}
    Cmp -->|yes| OK[Task correct]
    Cmp -->|no| Hint[Feedback + optional hints]
    Hint --> Write
    OK --> Find[Write findings and recommendations]
    Find --> Submit[Submit]
    Submit --> Obj[Objective scores:<br/>correctness, efficiency, approach]
    Submit --> Subj[Written feedback:<br/>Claude or rubric]
    Obj --> Report[Mission report]
    Subj --> Report
    Obj -->|pass, first time only| Ledger[Reward ledger]
    Ledger --> World[XP and resources added to your world]
```

### 5.7 How rewards reach your world (exactly once)

```mermaid
sequenceDiagram
    participant F as Feature (mission, battle, team, interview)
    participant L as Reward ledger (server)
    participant B as Browser
    F->>L: grant(user, source) using fixed rules
    Note over L: Same source can never be granted twice
    B->>L: GET /api/rewards/pending
    B->>L: POST /api/rewards/claim
    L-->>B: Only the grants just claimed
    B->>B: Add XP, resources, league points
```

### 5.8 Live Battle fairness

```mermaid
flowchart TD
    Reg[Register] --> Start{Server clock:<br/>battle started?}
    Start -->|no| Wait[Problems stay locked]
    Start -->|yes| Set[Each player gets an equivalent set<br/>same shape, different parameters]
    Set --> Sub[Submit SQL]
    Sub --> Check[Server runs it and compares]
    Check -->|correct| Lock[Problem locked, points kept]
    Check -->|wrong| Pen[-10% on that problem, never below half]
    Lock --> Board[Leaderboard]
    Pen --> Sub
    Board --> End{Battle ended?}
    End -->|yes| Final[Ranks fixed once,<br/>rewards via ledger]
```

Tie-breaks, in order: score → problems solved → fewer wrong attempts → earlier final correct answer.

### 5.9 One shared learner context

```mermaid
flowchart LR
    Ev[Challenge attempts] --> Ctx[(Learner context)]
    Mi[Mission results] --> Ctx
    In[Interview reports] --> Ctx
    Ba[Battle results] --> Ctx
    Go[Career goal] --> Ctx
    Co[Your corrections<br/>'I know this'] --> Ctx
    Ctx --> Mentor[AI Mentor]
    Ctx --> Twin[Learning Twin]
    Ctx --> Road[Career Roadmap]
    Ctx --> Proof[SkillProof]
    Ctx --> Next[Dashboard: what next?]
```

This is why the mentor, the Twin and the roadmap always agree: they read the same data, never separate copies.

---

## 6. New tools and services, explained simply

### 6.1 Claude (Anthropic): the AI brain
- **What:** a large language model (AI) we call from our server using Anthropic's official Python SDK. Default model: `claude-opus-5-5`.
- **Used for:** mentor answers, classifying questions, writing new missions, scoring interview answers, and feedback on written findings.
- **How we keep it safe:** answers must cite sources; outputs that need a fixed shape use **structured output** (JSON that must match a schema); generated missions are checked by actually running their SQL. The AI **never** changes XP, scores or ranks.
- **Without a key:** everything still works in a clearly labelled **offline / rubric mode**.
- **Setting:** `ANTHROPIC_API_KEY` in `backend/.env`.

### 6.2 RAG: how the mentor "looks things up"
RAG = *Retrieval-Augmented Generation*. Instead of the AI answering from memory, we:
1. **Ingest:** 15 curated guides in `backend/knowledge/` are cut into chunks.
2. **Embed:** each chunk is turned into numbers (a vector) that capture its meaning.
3. **Search:** for each question we run **two searches**, meaning-based (vectors) and keyword-based (BM25), then merge them (Reciprocal Rank Fusion) and re-rank.
4. **Answer:** the best chunks are given to Claude, which cites them as S1, S2…

- **Embeddings:** a built-in "hashing" embedder for development (free, keyword-like), or **Voyage AI** for real semantic search (`VOYAGE_API_KEY`).
- **pgvector:** a Postgres add-on that stores and searches these vectors quickly in production.

### 6.3 LangGraph: the mentor's step-by-step workflow
A library that runs the mentor as a chain of small steps (load context → classify → search → analyse → answer → recommend). New abilities can be added as new steps without rewriting the others.

### 6.4 LangSmith (optional): tracing
If you set `LANGSMITH_TRACING=true` and `LANGSMITH_API_KEY`, every mentor run is recorded so you can see each step, its inputs and timing.

### 6.5 Gnani: the voice (speech in, speech out)
- **Prisma (speech-to-text):** turns your recorded question into text. We send short WAV clips (push-to-talk, up to 30 s) plus a list of SQL terms so words like "PostgreSQL" are recognised.
- **Timbre (text-to-speech):** reads the mentor's answer aloud in natural voices, one sentence at a time so you hear it quickly.
- **Languages:** English, Hindi, Hinglish, Bengali, Tamil, Telugu, Kannada, Malayalam, Marathi, Gujarati, Punjabi. 34 voices.
- **Safety:** keys stay on the server; recordings are never stored; audio is never cached publicly; voice is never used to identify anyone.
- **Setting:** `GNANI_API_KEY` (get it at app.gnani.ai/voice). Without it, voice is hidden and explained.
- **Note on "voice modulation":** we don't change or disguise voices. Users choose a voice, language and speed for the mentor; that's the extent of it.

### 6.6 The SQL sandbox: a safe playground
- A **fake but realistic** online shop, "ShopKart 2025": 480 customers, 30 products, about 1,700 orders, payments and returns.
- Built-in business stories to discover: revenue falls in Q4, one product sells below cost, a kettle gets returned a lot, wallet payments start failing in November.
- **Safe by design:** read-only file, only SELECT allowed, 2-second limit, one statement at a time, capped result size, internal tables hidden.

### 6.7 Avatar generation (optional)
Photos can be turned into illustrations by an image service if you set `AVATAR_API_URL`. Without it, the photo is shown beside the designer (on that screen only) so you can match your look by eye. Photos are never stored and no face analysis happens.

---

## 7. Feature guide: every part of the product

| Feature | Where | What it does | Key rule |
| --- | --- | --- | --- |
| **My World** | `/world` | Your house grows level by level as you learn; weekly events can damage it; you repair and defend it. | Damage is cosmetic and never below 40%. |
| **Practice Arena** | `/practice` | SQL challenges in 7 paths (Fundamentals → Advanced). | Daily challenge earns a protective ward. |
| **Real-World Missions** | `/missions` | Business problems on ShopKart: write SQL, get graded, write findings, receive a report. | Rewards come only from objective correctness, once per mission. |
| **Mission generator** | `/missions` | Creates a new mission for a concept you choose. | AI missions must run on the data before you see them; otherwise templates (labelled). |
| **Career Roadmap** | `/roadmap` | Choose a goal (e.g. Data Analyst); get stages that link to real practice, missions and interviews. | Adapts with reasons: adds practice for gaps, skips what you've shown you know. |
| **Interview Arena** | `/interviews` | Adaptive mock interviews (SQL, Data Analyst), typed or spoken, with a full report. | Practice feedback, not a hiring assessment. |
| **Live Battles** | `/battles` | Scheduled SQL tournaments with a live leaderboard. | Server-timed, equivalent problem sets, accuracy beats speed. |
| **Team Challenges** | `/teams` | Create or join a team by private code; each member owns a role. | Credit and rewards only for submitted work; block and report; no direct messaging. |
| **SkillProof** | `/skillproof` | Evidence-based skill passport with tiers and a portfolio; shareable public page. | You choose visibility and sections; never shows email or private data. |
| **My Mentor** | `/mentor` | Ask by text or voice; Learning Twin tab; Recommendations; privacy controls. | Shares one learner context with every feature. |
| **Learning Twin** | My Mentor tab | Your learning profile: strengths, gaps, consistency, interview readiness, next steps with reasons. | You can correct it ("I know this") or hide insights. |
| **Leagues** | `/leagues` | Weekly league with promotion and relegation. | Simulated in the browser today. |
| **Dashboard** | `/dashboard` | The house plus "What should I do next?" | One clear recommendation first. |
| **Demo portal** | `/demo` | Try everything as Meera, Alex or Jordan without signing up. | Shows live service status honestly. |

---

## 8. Database: what we store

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

| Group | Tables | Notes |
| --- | --- | --- |
| Accounts | `users`, `profiles` | Passwords hashed with scrypt. |
| Learning | `learning_events`, `learner_profiles` | Only activity inside SkillSprint; you can pause or delete it. |
| Mentor | `chat_messages`, `mentor_feedback`, `kb_chunks` | `kb_chunks` holds the knowledge guides and their vectors. |
| Voice | `voice_preferences`, `voice_usage` | Usage is counts and timings only, never audio or text. |
| Rewards | `reward_grants` | One row per (user, source); can't be granted twice. |
| Missions | `missions`, `mission_submissions`, `mission_evaluations` | Answer keys never leave the server. |
| Career | `career_roadmaps`, `skillproof_profiles` | Roadmap keeps a history of adaptive changes. |
| Interviews | `interviews`, `interview_turns`, `interview_reports` | Private to each user. |
| Teams | `teams`, `team_members`, `team_submissions`, `user_blocks`, `abuse_reports` | Workspaces visible only to members. |
| Battles | `competitions`, `competition_participants`, `competition_submissions`, `competition_results`, `competition_flags` | Flags are for human review only. |

Tables are created automatically when the server starts.

---

## 9. Safety, privacy and fairness rules

| Area | Rule we enforce |
| --- | --- |
| Passwords | Hashed (scrypt); never stored or logged in plain text. Login attempts are rate-limited. |
| Sessions | Secure httpOnly cookie; every API call checks it on the server. |
| Data isolation | Every query is filtered by the signed-in user; tests check that one user can't see another's data. |
| API keys | Only on the server, read from environment variables. |
| Photos | Held in memory for one request; never stored, never in browser storage, no face recognition. |
| Camera / mic | Only start after you click; stopped when you leave or switch away. |
| Voice | Recordings never stored or logged; audio sent with `no-store`. |
| AI | Never sets XP, rewards, ranks or competition results; offline modes are labelled. |
| Tracking | Only learning activity inside SkillSprint; no screen, keystroke or device monitoring. You can inspect, pause, correct and delete it. |
| SkillProof | Shows only what you approve; never email, password, ids or private history. |
| Teams | Private invite codes, opaque member ids, block and report, no direct messages. |
| Battles | Server clock and scoring, equal problem sets, locked solved problems, rate limits, no automatic penalties. |

---

## 10. What's real, what's a fallback, what's next

| Area | Today | With a key / later |
| --- | --- | --- |
| Mentor answers | Offline mode (guides + your data, labelled) | Claude answers with `ANTHROPIC_API_KEY` |
| Mission feedback, interview scoring | Keyword rubric (labelled) | Claude with `ANTHROPIC_API_KEY` |
| Generated missions | Verified templates (labelled) | Claude-written, SQL-validated |
| Knowledge search | Hashing embedder (keyword-like) | Voyage semantic search |
| Voice | Hidden and explained | Gnani with `GNANI_API_KEY` |
| Photo → avatar | Photo shown for manual matching | Image service with `AVATAR_API_URL` |
| Skills | SQL is live | Python, AI Engineering, PM: "coming soon" |
| Game world, leagues | Saved in the browser | Server-side game state (planned) |
| Database changes | Auto-created tables | Proper migrations (Alembic) before production |
| Voice streaming | Push-to-talk clips | Real-time streaming via a server proxy |
| Password reset | Endpoint only | Email provider needed |

**Not tested yet with real services:** Claude and Gnani calls are tested with fake stand-ins, not the live APIs, because no keys are configured.

---

## 11. How to run it

**One-time setup**
```powershell
npm install
```
```powershell
py -3.12 -m venv backend/.venv
```
```powershell
backend/.venv/Scripts/python -m pip install -r backend/requirements.txt
```

**Every time (two terminals)**
```powershell
npm run api
```
```powershell
npm run dev
```

Then open **http://localhost:3000** (or **http://localhost:3000/demo** to try without signing up).

**Optional keys** go in `backend/.env` (see `backend/.env.example`): `ANTHROPIC_API_KEY`, `GNANI_API_KEY`, `VOYAGE_API_KEY`, `LANGSMITH_API_KEY`, `AVATAR_API_URL`, `DATABASE_URL`.

**Tests**
```powershell
npm run test:api
```
```powershell
npx tsc --noEmit; npm run lint
```

---

## 12. Glossary

| Term | Plain meaning |
| --- | --- |
| **API** | The set of addresses (like `/api/missions`) the browser uses to talk to the server. |
| **Backend / server** | The program running behind the scenes that stores data and does the trusted work. |
| **Frontend** | What runs in your browser: pages, buttons, the house. |
| **LLM** | Large language model: an AI that reads and writes text (here, Claude). |
| **RAG** | Letting the AI look up trusted documents before answering. |
| **Embedding / vector** | A list of numbers that represents the meaning of text, so similar meanings can be found. |
| **BM25** | A classic keyword-search scoring method. |
| **STT / TTS** | Speech-to-text and text-to-speech. |
| **Sandbox** | A locked-down space where learners' SQL can run without harming anything. |
| **Rubric** | A fixed checklist used to score written work when AI isn't available. |
| **Reward ledger** | The server's record of every reward granted, so nothing is given twice. |
| **Learner context** | The single summary of your learning that every feature shares. |
| **Persona / demo player** | A sample learner (Meera, Alex, Jordan) for demos. |
| **Commit / push** | Saving a change in git and uploading it to GitHub. |

---

## 13. Change log (update this every time)

Add a new row at the top for every change. Keep it short and plain.

| Date | Commit | What changed | Why |
| --- | --- | --- | --- |
| 2 Dec 2026 | (this commit) | Added this `progress.md` file. | One easy place to understand the whole project. |
| 2 Dec 2026 | `991c36f` | Screens for Missions, Roadmap, Interviews, Battles, Teams, SkillProof; Learning Twin tab; dashboard "What next"; reward sync; new navigation. | Make the seven new features usable. |
| 2 Dec 2026 | `72cce8d` | Server engines for Roadmap, SkillProof, Interviews, Learning Twin, Teams, Battles; shared learner context. | Build the logic and fairness rules first, with tests. |
| 2 Dec 2026 | `8781f1e` | SQL sandbox, ShopKart dataset, 5 missions, reward ledger. | Real-world practice with objective grading. |
| 2 Dec 2026 | `13d8e78` | Clearer mentor answers; "Voice not set up" message. | Answers were cluttered; missing voice was confusing. |
| 2 Dec 2026 | `58b64d5` | Demo portal with feature launcher, live status and script. | Easy demos for reviewers and investors. |
| 2 Dec 2026 | `7085c89` | Gnani voice for the mentor; detailed avatar designer. | Talk to the mentor; avatars that look like you. |
| 1 Dec 2026 | `400f00d` | My Mentor page, refreshed landing, info pages, docs. | Launch the AI Career Mentor. |
| 1 Dec 2026 | `a8479ee` | FastAPI backend, real auth, avatar studio, onboarding. | Move from prototype to a real product. |
| 1 Dec 2026 | `66df4fc` | Realistic 5-level home, home hero, 3 demo players. | Realistic progression; show habit effects. |
| 1 Dec 2026 | `7728e8c` | Dashboard and app shell redesign. | Match the reference designs. |
| 1 Dec 2026 | `f9b1509` | Smoother landing page. | Match easelearn.ai's smoothness. |
| 1 Dec 2026 | `771539e` | Marked calamity damage curve for design input. | Leave balancing to a product decision. |
| 1 Dec 2026 | `f692c5b` | Phase 1 frontend prototype. | First playable version of the idea. |
