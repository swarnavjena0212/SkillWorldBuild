"""Rule-based recommendation engine.

Every recommendation is derived from the learner's actual events and carries a plain-language
reason. Recommendations are suggestions only: nothing here (and nothing the LLM says) can change
XP, scores, rankings or rewards.
"""

from __future__ import annotations

from dataclasses import asdict, dataclass

from .. import curriculum
from .context import LearnerContext


@dataclass
class Recommendation:
    id: str
    kind: str  # revise | next_topic | challenge | project | skillproof | complementary_skill | habit | mission | interview | roadmap | career_card
    title: str
    reason: str
    action_label: str
    action_href: str
    priority: int
    available: bool = True

    def to_dict(self) -> dict:
        return asdict(self)


def _unlocked(ctx: LearnerContext) -> list[str]:
    exp = ctx.profile.get("experience")
    head = 5 if exp == "Advanced" else 3 if exp == "Intermediate" else 1
    ids: list[str] = []
    for i, p in enumerate(ctx.paths):
        if i < head or (ctx.paths[i - 1]["id"] in ids and ctx.paths[i - 1]["pct"] >= 0.6):
            ids.append(p["id"])
    return ids


def recommend(ctx: LearnerContext, limit: int = 6) -> list[Recommendation]:
    recs: list[Recommendation] = []
    completed = set(ctx.completed_challenges)
    unlocked = _unlocked(ctx)
    paths = {p["id"]: p for p in ctx.paths}

    # 1. Repeated mistakes in a concept -> targeted revision.
    for st in ctx.struggles[:2]:
        targets = curriculum.challenges_for_concept(st["concept"])
        target = next((c for c in targets if c["id"] not in completed), targets[0] if targets else None)
        mistake = f" The check you miss most is “{st['common_mistakes'][0]}”." if st["common_mistakes"] else ""
        recs.append(
            Recommendation(
                id=f"revise-{st['concept']}",
                kind="revise",
                title=f"Revise {st['concept']}",
                reason=f"You've missed {st['fails']} of {st['attempts']} {st['concept']} attempts.{mistake} A focused retry now prevents the gap from carrying into harder paths.",
                action_label=f"Retry “{target['title']}”" if target else "Open Practice Arena",
                action_href=f"/practice/{target['id']}" if target else "/practice",
                priority=100 + st["fails"],
            )
        )

    # 2. Current path / next path, based on completion.
    current = next((paths[pid] for pid in unlocked if paths[pid]["pct"] < 1), None)
    if current:
        path_def = next(p for p in curriculum.paths() if p["id"] == current["id"])
        nxt = next((c for c in path_def["challenges"] if c not in completed), None)
        if nxt:
            ch = curriculum.challenge(nxt)
            recs.append(
                Recommendation(
                    id=f"challenge-{nxt}",
                    kind="challenge",
                    title=f"Attempt “{ch['title']}”",
                    reason=f"It's the next unsolved challenge in {current['title']} ({current['done']}/{current['total']} done) and practises {ch['concept']}.",
                    action_label="Start challenge",
                    action_href=f"/practice/{nxt}",
                    priority=80,
                )
            )
    finished = [p for p in ctx.paths if p["pct"] >= 0.6]
    if finished:
        last_done_idx = max(i for i, p in enumerate(ctx.paths) if p["pct"] >= 0.6)
        if last_done_idx + 1 < len(ctx.paths):
            up = ctx.paths[last_done_idx + 1]
            if up["pct"] < 1:
                strong = ", ".join(s["concept"] for s in ctx.strengths[:2]) or ctx.paths[last_done_idx]["title"]
                recs.append(
                    Recommendation(
                        id=f"next-{up['id']}",
                        kind="next_topic",
                        title=f"Move on to {up['title']}",
                        reason=f"You're consistently getting {strong} right, so you're ready for {up['difficulty'].lower()} material. {up['title']} is the natural next step in the SQL path.",
                        action_label="Open learning path",
                        action_href="/practice",
                        priority=70,
                    )
                )

    # 3. Project once joins + aggregations are in hand.
    retail = next((p for p in ctx.projects if p["id"] == "retail-performance"), None)
    ready = paths["joins"]["pct"] >= 0.6 and paths["aggregations"]["pct"] >= 0.3
    if not (retail and retail["passed"]) and ready:
        recs.append(
            Recommendation(
                id="project-retail",
                kind="project",
                title="Build the Retail Business Performance Analysis",
                reason="You've practised joins and aggregations, which are exactly what this project combines: monthly revenue, top products and customer segments on a realistic dataset.",
                action_label="Open project",
                action_href="/projects/retail-performance",
                priority=75,
            )
        )

    # 4. Completed projects belong in the portfolio.
    passed = [p for p in ctx.projects if p["passed"]]
    if passed:
        recs.append(
            Recommendation(
                id="skillproof-share",
                kind="skillproof",
                title="Showcase your project on SkillProof",
                reason=f"You passed {len(passed)} project{'s' if len(passed) > 1 else ''} ({passed[0]['title']}, score {passed[0]['score']}). Recruiters value scored project work more than course completions.",
                action_label="Open SkillProof",
                action_href="/skillproof",
                priority=50,
            )
        )

    # 5. Complementary skill once the SQL basics are solid.
    basics_done = all(paths[pid]["pct"] >= 0.6 for pid in ("fundamentals", "filtering", "joins"))
    if basics_done:
        goal = ctx.profile.get("goal")
        skill, why = (
            ("Power BI", "turns your SQL queries into dashboards that business teams actually read") if goal == "career"
            else ("Python (pandas)", "lets you clean and analyse data that doesn't live in a database, and automate reports")
        )
        recs.append(
            Recommendation(
                id=f"complement-{skill}",
                kind="complementary_skill",
                title=f"Pair SQL with {skill}",
                reason=f"Analyst roles typically ask for SQL plus one analysis tool. {skill} {why}. This arena opens in a future season; we'll notify you.",
                action_label="Get notified",
                action_href="/practice",
                priority=40,
                available=False,
            )
        )

    # 6. Rhythm: low recent activity -> one small, concrete step (not motivational fluff).
    if ctx.summary["attempts"] and ctx.trend["active_days_last7"] <= 2:
        easy = next((c for p in curriculum.paths()[:2] for c in p["challenges"] if c not in completed), None)
        target = curriculum.challenge(easy) if easy else None
        recs.append(
            Recommendation(
                id="habit-restart",
                kind="habit",
                title="Do one 5-minute challenge today",
                reason=f"You were active on {ctx.trend['active_days_last7']} of the last 7 days. One daily challenge also earns a protective ward that softens this week's event.",
                action_label=f"Start “{target['title']}”" if target else "Today's challenge",
                action_href=f"/practice/{easy}" if easy else "/practice",
                priority=60,
            )
        )

    # 7. Real-world missions: apply skills once basics are in place, or target a gap.
    passed_missions = {m["id"] for m in ctx.missions if m["passed"]}
    if ctx.struggles:
        st = ctx.struggles[0]
        recs.append(Recommendation(id=f"mission-focus-{st['concept']}", kind="mission", title=f"Try a practice mission focused on {st['concept']}", reason=f"Missing {st['fails']} {st['concept']} attempts in isolated exercises often means the concept hasn't clicked in context. A short business mission makes you use it on real data.", action_label="Generate mission", action_href=f"/missions?focus={st['concept']}", priority=72))
    elif paths["joins"]["pct"] >= 0.5 and paths["aggregations"]["pct"] >= 0.3:
        nxt_m = next((mid for mid in ("ecommerce-revenue", "customer-retention", "payment-failures", "product-performance", "customer-segmentation") if mid not in passed_missions), None)
        if nxt_m:
            recs.append(Recommendation(id=f"mission-{nxt_m}", kind="mission", title="Take on a real-world mission", reason=f"You've practised joins and aggregations. Missions test the same skills on a messy business problem, and a passed mission becomes project-proven evidence on SkillProof ({len(passed_missions)} passed so far).", action_label="Open mission", action_href=f"/missions/{nxt_m}", priority=74))

    # 8. Interview practice once there's enough to be interviewed on.
    if ctx.summary["challenges_completed"] >= 8:
        last = ctx.interviews[-1] if ctx.interviews else None
        if last is None or last["overall"] < 70:
            why = "You've built a solid base but haven't practised explaining it out loud. Interviews test explanation as much as syntax." if last is None else f"Your last mock interview scored {last['overall']}/100; another round on {', '.join(last['revise']) or 'the same topics'} will show progress."
            recs.append(Recommendation(id="interview-sql", kind="interview", title="Practise a SQL mock interview", reason=why, action_label="Start interview", action_href="/interviews?category=sql", priority=55))

    # 9. A goal gives the roadmap something to adapt towards.
    if ctx.goal is None and ctx.summary["attempts"] >= 3:
        recs.append(Recommendation(id="roadmap-goal", kind="roadmap", title="Set a career goal for your roadmap", reason="With a goal, SkillSprint orders your practice, missions and interviews into stages and adjusts them as you improve.", action_label="Choose a goal", action_href="/roadmap", priority=45))

    # 10. Career Cards: a card waiting to be claimed, or the closest one to unlock.
    car = ctx.career or {}
    for c in car.get("claimable", [])[:1]:
        recs.append(Recommendation(id=f"card-claim-{c['id']}", kind="career_card", title=f"Claim your {c['title']} card", reason="You meet every requirement. Claiming it records the evidence behind it and makes you eligible for linked opportunities.", action_label="Claim card", action_href=f"/career-cards?card={c['id']}", priority=80))
    nxt = car.get("next")
    if nxt and nxt["met"] > 0:
        recs.append(Recommendation(id=f"card-next-{nxt['id']}", kind="career_card", title=f"Work towards the {nxt['title']} card", reason=f"You've met {nxt['met']} of {nxt['total']} requirements. Still needed: {'; '.join(nxt['missing'][:2])}.", action_label="See requirements", action_href=f"/career-cards?card={nxt['id']}", priority=58))

    if not recs:
        recs.append(
            Recommendation(
                id="start-fundamentals",
                kind="challenge",
                title="Start with “Meet the customers”",
                reason="It's the first SQL Fundamentals challenge: three minutes, and it teaches SELECT, the statement every other query builds on.",
                action_label="Start challenge",
                action_href="/practice/f1",
                priority=10,
            )
        )
    recs.sort(key=lambda r: -r.priority)
    return recs[:limit]
