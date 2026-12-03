# SkillSprint: User Research

> A living log of conversations with potential users. Every new interview is added here using the template in §2, and what we learn feeds into [progress.md](../progress.md) (risks, open questions and next steps).
>
> Last updated: **3 Dec 2026** · Interviews logged: **2**

**Privacy rule:** this repository is public. Participants are identified by an ID and first initial only, unless they've explicitly agreed to be named. Never add contact details, employers' confidential information or anything a participant asked to keep private.

---

## Contents

1. [Why we're doing this](#1-why-were-doing-this)
2. [How to add an interview](#2-how-to-add-an-interview)
3. [Participants](#3-participants)
4. [Interview notes](#4-interview-notes)
5. [What we're learning (synthesis)](#5-what-were-learning-synthesis)
6. [Ideas to test](#6-ideas-to-test)
7. [Open research questions](#7-open-research-questions)
8. [Change log](#8-change-log)

---

## 1. Why we're doing this

SkillSprint makes a few big bets. Research tells us which ones hold up:

| Bet | What would prove it right |
| --- | --- |
| Gamified practice (house, leagues, battles) keeps people learning. | Learners come back without being pushed. |
| SkillProof is a credible signal of real skill. | Learners trust it enough to share it, and recruiters or employers take it seriously. |
| Real-world missions feel closer to the job than exercises. | Learners say missions prepared them for interviews or work. |
| An AI mentor that knows your progress is more useful than generic advice. | Learners act on its recommendations. |

---

## 2. How to add an interview

1. Give the participant the next ID (P2, P3…) and add a row to §3.
2. Copy the template below into §4 and fill it in (short bullet points are fine).
3. Update §5: add the participant's ID to themes they support, or add a new theme.
4. Add any new ideas to §6 and questions to §7.
5. Add a line to §8, and reflect important findings in `progress.md` (risks or open questions).

```markdown
### P# · [first initial], [role / programme / cohort]
- **Date:** DD Mon YYYY · **Format:** in person / call / chat · **Interviewer:** [name]
- **Who they are:** [student, working professional, recruiter…]
- **Goal:** upskilling / job search / both / other
- **What we showed:** [pitch, demo portal, SkillProof card…]

**What they said** (close to their words)
- …

**What they liked**
- …

**Concerns or doubts**
- …

**Ideas they suggested**
- …

**Our takeaways**
- …
```

---

## 3. Participants

| ID | Who | Segment | Date | Format | What we showed | Key point |
| --- | --- | --- | --- | --- | --- | --- |
| P1 | M., PGP RISE (C3 cohort) | Student / early professional | 2 Dec 2026 | Conversation | The idea, SkillProof and the SkillProof Card | Great idea, but SkillProof must be proven authentic and aligned with industry. Two goals exist (upskilling vs jobs); upskillers need their own reward. |
| P2 | H., undergraduate student | Student (UG) | 3 Dec 2026 | Conversation | The SkillSprint idea | Learns from podcasts. Would use a tool that turns a full YouTube podcast into questions sent weekly, to help him remember what he heard. |

---

## 4. Interview notes

### P1 · M., PGP RISE (C3 cohort)
- **Date:** 2 Dec 2026 · **Format:** conversation
- **Who they are:** student in the PGP RISE programme, C3 cohort
- **Goal:** not recorded
- **What we showed:** the SkillSprint idea, SkillProof and the SkillProof Card

**What they said**
- They called it **a great idea**.
- The one thing we need to do is **prove SkillProof is an authentic platform**: the card has to be legitimate and **aligned with the industry**.
- People will use it for one of two reasons: **upskilling** or **job opportunities**.
- **We need to figure out a reward for the person who's upskilling.**

**What they liked**
- The overall concept.

**Concerns or doubts**
- Credibility: a SkillProof card only matters if industry recognises it.

**Ideas they suggested**
- Treat the two user groups differently, especially in how they're rewarded.

**Our takeaways**
- Credibility is the deciding factor for SkillProof, not features. Our server-verified evidence (`fe953c3`) is necessary but not sufficient: *we* trust it, but industry doesn't know us yet.
- We have been designing mostly for job seekers (portfolio, interviews, shareable profile). Upskillers, who may already have a job, need a reason to come back that isn't "get hired".

### P2 · H., undergraduate student
- **Date:** 3 Dec 2026 · **Format:** conversation
- **Who they are:** undergraduate (UG) student
- **Goal:** learning and remembering what they learn (upskilling)
- **What we showed:** the SkillSprint idea

**What they said**
- He likes **listening to podcasts** to learn.
- He'd be **open to a platform that takes an entire podcast from YouTube** and **sends him questions every week**, so he actually **retains** what he heard.

**What they liked**
- The idea of being quizzed on content he already chose to consume.

**Concerns or doubts**
- None recorded.

**Ideas they suggested**
- Turn a full YouTube podcast episode into a set of questions, delivered on a weekly schedule.

**Our takeaways**
- Retention, not just access to content, is the problem he wants solved. Listening feels like learning but fades quickly; weekly questions are spaced retrieval practice.
- It's a learning-side reward (T3): a reason to come back every week that has nothing to do with getting hired.
- It brings learning *in* from where people already spend time, instead of asking them to start from our challenges. That's new for SkillSprint (T4).
- Any build must respect creators' rights and YouTube's terms: work from a link the learner provides, use captions available through official means, keep only the generated questions and a link back to the source, and never re-host the audio or full transcript.


---

## 5. What we're learning (synthesis)

| # | Theme | Evidence | Confidence | What it means for the product |
| --- | --- | --- | --- | --- |
| T1 | **Credibility decides whether SkillProof matters.** A card or profile is only valuable if employers and industry see it as legitimate and aligned with real job skills. | P1 | Low (1 person) | Industry alignment and transparent assessment methods move from "nice to have" to core. |
| T2 | **Two user groups with different goals:** upskillers (grow in their current role or explore) and job seekers (get hired). | P1 | Low (1 person) | Onboarding, rewards and the SkillProof message should adapt to the goal. |
| T3 | **Upskillers need their own reward.** "Get hired" doesn't motivate someone who isn't job hunting. | P1, P2 | Low (2 people) | Design and test rewards for upskillers (§6). P2 points to remembering what you learned as a reward in itself. |
| T4 | **Learners want help retaining what they already consume** (podcasts, videos), through spaced questions on a regular schedule. | P2 | Low (1 person) | A "bring your own content" retention loop could feed SkillSprint's practice and streaks (§6). |

Confidence rises as more participants support a theme. Aim for 5+ before making a theme a product priority.

---

## 6. Ideas to test

These are hypotheses, not decisions. Each one should be checked with future participants before building.

### For T1: making SkillProof credible to industry
| Idea | Why it might help | How to test |
| --- | --- | --- |
| **Map every skill and mission to a public skill framework** (for example job-role competencies for Data Analyst), shown on the profile. | Employers recognise the language of skills they hire for. | Show a mapped profile to 3–5 recruiters or managers: do they understand and trust it? |
| **Industry-reviewed missions:** practitioners review or co-author missions, credited on the mission and the card. | "Designed with [company / practitioner]" signals real-world relevance. | Ask learners and recruiters whether a reviewer credit changes how much they trust a result. |
| **Public "how we assess" page** explaining verified evidence, grading and the three evidence levels. | Transparency builds trust; we already grade objectively, but nobody can see how. | Ask participants if the page makes them more confident sharing their card. |
| **Verification link or code on the card** that anyone can check against the public profile. | Lets an employer confirm a card isn't edited or fake. | Test with recruiters: would they click it? |
| **Recruiter view:** a short summary of skills and verified projects, built for hiring managers. | Speaks the employer's language, not the learner's. | Prototype one page and get feedback from 3 recruiters. |

We must keep saying that SkillProof is not a formal certification until that is actually true.

### For T3: rewards for upskillers
| Idea | Why it might help | How to test |
| --- | --- | --- |
| **Skill growth report:** a monthly summary of what you can now do, shareable with your manager. | Turns learning into visible progress at work (appraisals, promotions). | Ask working upskillers if they'd share it with their manager. |
| **Learning streak and mastery perks:** unlock advanced missions, new skills early, or extra mentor sessions. | Rewards the learning itself, not job outcomes. | Compare return rates with and without perks once there are users. |
| **Partner perks:** discounts on courses, tools or events for consistent learners. | Tangible value without needing a job change. | Ask participants which perks they'd actually use. |
| **Recognition:** "Top learner of the month", cohort leaderboards (for example within a programme like PGP RISE). | Social recognition inside a group they care about. | Pilot with one cohort. |
| **Internal mobility use:** SkillProof used by employers for upskilling their own staff. | Gives upskillers a career reason without a job search. | Talk to 2–3 L&D or HR people. |

### For T4: retention from content learners already consume
| Idea | Why it might help | How to test |
| --- | --- | --- |
| **Podcast to weekly quiz:** the learner pastes a YouTube podcast link; we generate questions from its captions and send a few each week (spaced over 3–4 weeks). | Spaced retrieval is one of the best-supported ways to remember; it starts from content the learner already chose. | Hand-make questions for one episode P2 listened to, send them weekly for a month, and see whether he answers and what he remembers. |
| **Count weekly answers toward the streak** (server-graded, like other practice). | Connects outside learning to the existing reward loop without a separate app. | Ask P2 and others whether they'd want it in SkillSprint or as a standalone tool. |
| **Topic-tagged questions** that link to related SkillSprint challenges. | Turns passive listening into practice in the skill it was about. | Check whether learners click through from a quiz to a challenge. |

Constraints for any build: only content the learner points us to, captions obtained through official means, no re-hosting of audio or full transcripts, a visible link and credit to the original creator, and AI-generated questions reviewed for accuracy before they count toward anything.

---

## 7. Open research questions

1. What would make a recruiter or hiring manager trust a SkillProof profile? (T1)
2. Which industry body, framework or partner would carry the most weight for our first skill (SQL / data analytics)? (T1)
3. What share of our target users are upskilling vs job seeking? Does it differ by programme or cohort? (T2)
4. What reward would bring an upskiller back every week? (T3)
5. Do other users agree with P1? The next interviews should test T1–T3 directly.
6. How many learners learn mainly from podcasts or long videos, and would they paste links into a learning tool? (T4)
7. What cadence and how many questions per week keeps retention without feeling like homework? (T4)

---

## 8. Change log

| Date | Change |
| --- | --- |
| 3 Dec 2026 | Added P2 (H., UG student): wants weekly questions generated from YouTube podcasts to retain what he hears. New theme T4 (retention from content learners already consume); P2 also supports T3. |
| 2 Dec 2026 | Removed the P2 placeholder: only one interview so far. |
| 2 Dec 2026 | Created this document. Added P1 (M., PGP RISE C3 cohort). First three themes: credibility (T1), two user groups (T2), upskiller rewards (T3). |
