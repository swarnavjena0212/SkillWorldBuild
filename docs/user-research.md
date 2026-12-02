# SkillSprint: User Research

> A living log of conversations with potential users. Every new interview is added here using the template in §2, and what we learn feeds into [progress.md](../progress.md) (risks, open questions and next steps).
>
> Last updated: **2 Dec 2026** · Interviews logged: **1** (+1 pending notes)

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
| P2 | _pending_ | – | 2 Dec 2026 | Conversation | – | _Notes to be added._ |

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

---

### P2 · _pending_
_Notes to be added._

---

## 5. What we're learning (synthesis)

| # | Theme | Evidence | Confidence | What it means for the product |
| --- | --- | --- | --- | --- |
| T1 | **Credibility decides whether SkillProof matters.** A card or profile is only valuable if employers and industry see it as legitimate and aligned with real job skills. | P1 | Low (1 person) | Industry alignment and transparent assessment methods move from "nice to have" to core. |
| T2 | **Two user groups with different goals:** upskillers (grow in their current role or explore) and job seekers (get hired). | P1 | Low (1 person) | Onboarding, rewards and the SkillProof message should adapt to the goal. |
| T3 | **Upskillers need their own reward.** "Get hired" doesn't motivate someone who isn't job hunting. | P1 | Low (1 person) | Design and test rewards for upskillers (§6). |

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

---

## 7. Open research questions

1. What would make a recruiter or hiring manager trust a SkillProof profile? (T1)
2. Which industry body, framework or partner would carry the most weight for our first skill (SQL / data analytics)? (T1)
3. What share of our target users are upskilling vs job seeking? Does it differ by programme or cohort? (T2)
4. What reward would bring an upskiller back every week? (T3)
5. What did P2 say? Do they agree with P1? (pending)

---

## 8. Change log

| Date | Change |
| --- | --- |
| 2 Dec 2026 | Created this document. Added P1 (M., PGP RISE C3 cohort) and a placeholder for P2. First three themes: credibility (T1), two user groups (T2), upskiller rewards (T3). |
