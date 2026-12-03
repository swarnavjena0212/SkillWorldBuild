"""Learner Context Engine: turns a user's structured learning events into an analysable profile.

Only learning events are read (challenge attempts, skips, project submissions). Results are
deterministic so the mentor's observations are explainable and testable.
"""

from __future__ import annotations

from collections import Counter, defaultdict
from dataclasses import asdict, dataclass, field
from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import curriculum
from ..models import LearningEvent, Profile, User
from .evidence import gather

GOAL_LABELS = {
    "improve": "Improve professional skills",
    "career": "Prepare for a career",
    "projects": "Build practical projects",
    "explore": "Explore new domains",
}


@dataclass
class ConceptStats:
    concept: str
    path: str
    attempts: int = 0
    correct: int = 0
    mistakes: Counter = field(default_factory=Counter)

    @property
    def fails(self) -> int:
        return self.attempts - self.correct

    @property
    def accuracy(self) -> float:
        return self.correct / self.attempts if self.attempts else 0.0


@dataclass
class LearnerContext:
    user_id: str
    display_name: str
    profile: dict
    summary: dict
    paths: list[dict]
    concepts: list[dict]
    strengths: list[dict]
    struggles: list[dict]
    frequent_mistakes: list[dict]
    trend: dict
    recent: list[dict]
    projects: list[dict]
    completed_challenges: list[str]
    tracking_paused: bool
    # Shared evidence beyond challenge events (missions, interviews, battles, goal, corrections).
    missions: list[dict] = field(default_factory=list)
    interviews: list[dict] = field(default_factory=list)
    battles: list[dict] = field(default_factory=list)
    goal: dict | None = None
    known_concepts: list[str] = field(default_factory=list)
    dismissed_insights: list[str] = field(default_factory=list)
    focus_minutes_last7: int = 0
    team_projects: int = 0
    career: dict = field(default_factory=dict)  # Career Cards summary, filled in by build_context

    def to_dict(self) -> dict:
        return asdict(self)

    def prompt_summary(self) -> str:
        """Compact, factual digest for the LLM. Contains no contact details."""
        lines = [
            f"Learner: {self.display_name}. Goal: {self.profile.get('goal_label') or 'not set'}. "
            f"Experience: {self.profile.get('experience') or 'not set'}. Daily time: {self.profile.get('daily_minutes') or '?'} min.",
            f"Skills selected: {', '.join(self.profile.get('skills') or ['sql'])}. Only SQL is an active module today.",
            f"Challenges solved in total: {self.summary['challenges_completed']}. Accuracy {self.summary['accuracy_pct']}% over the {self.summary['attempts']} attempts recorded in detail.",
            "SQL paths: " + "; ".join(f"{p['title']} {p['done']}/{p['total']}" for p in self.paths) + ".",
        ]
        if self.strengths:
            lines.append("Strong concepts: " + ", ".join(s["concept"] for s in self.strengths[:5]) + ".")
        if self.struggles:
            lines.append(
                "Struggling with: "
                + "; ".join(f"{s['concept']} ({s['fails']} misses, often: {', '.join(s['common_mistakes'][:2]) or 'n/a'})" for s in self.struggles[:4])
                + "."
            )
        if self.projects:
            lines.append("Projects: " + "; ".join(f"{p['title']} {'passed' if p['passed'] else 'in progress'} (score {p['score']})" for p in self.projects) + ".")
        lines.append(f"Active days in last 7: {self.trend['active_days_last7']}. Accuracy last 7 days: {self.trend['last7_accuracy_pct']}%.")
        if self.goal:
            lines.append(f"Career goal: {self.goal['label']} (experience: {self.goal['experience']}).")
        if self.missions:
            lines.append("Real-world missions: " + "; ".join(f"{m['title']} {m['score']}/100 ({'passed' if m['passed'] else 'not passed'})" for m in self.missions[:5]) + ".")
        if self.interviews:
            lines.append("Mock interviews: " + "; ".join(f"{i['category']} {i['difficulty']} {i['overall']}/100" for i in self.interviews[-3:]) + ".")
        if self.battles:
            lines.append("Live battles: " + "; ".join(f"{b['title']} rank {b['rank']}" for b in self.battles[-3:]) + ".")
        car = self.career or {}
        if car.get("held") or car.get("claimable") or car.get("next"):
            held = "; ".join(f"{c['title']} ({c['tier']})" for c in car.get("held", [])) or "none yet"
            line = f"Career Cards held: {held}."
            if car.get("claimable"):
                line += " Ready to claim: " + ", ".join(c["title"] for c in car["claimable"]) + "."
            if car.get("next"):
                n = car["next"]
                line += f" Closest next card: {n['title']} ({n['met']}/{n['total']} requirements; still needs: {'; '.join(n['missing'][:3])})."
            lines.append(line + " Cards are unlocked only by SkillSprint's rules; they never guarantee a job.")
        if self.known_concepts:
            lines.append("Learner says they already know: " + ", ".join(self.known_concepts) + ".")
        return "\n".join(lines)


def build_context(db: Session, user: User, now: datetime | None = None) -> LearnerContext:
    now = now or datetime.now(timezone.utc)
    profile = db.get(Profile, user.id)
    events = list(db.scalars(select(LearningEvent).where(LearningEvent.user_id == user.id).order_by(LearningEvent.occurred_at)))

    concepts: dict[str, ConceptStats] = {}
    completed: set[str] = set()
    historic = 0
    attempts = correct = 0
    # Attempts graded by the server's practice sandbox. Only these count as SkillProof evidence;
    # browser-reported attempts still inform the mentor's advice but are treated as self-reported.
    v_attempts = v_correct = 0
    v_completed: set[str] = set()
    v_by_path: dict[str, set[str]] = {}
    v_days: set[str] = set()  # days with server-verified practice in the last 7
    mistakes: Counter = Counter()
    projects: dict[str, dict] = {}
    day_activity: set[str] = set()
    last7 = [0, 0]  # correct, attempts
    prev7 = [0, 0]

    for e in events:
        p = e.payload or {}
        when = e.occurred_at if e.occurred_at.tzinfo else e.occurred_at.replace(tzinfo=timezone.utc)
        age = now - when
        if e.type == "history_summary":
            historic = max(historic, int(p.get("historicCompleted", 0)))
            continue
        if e.type == "challenge_attempt":
            cid = p.get("challengeId")
            meta = curriculum.challenge(cid) if cid else None
            concept = p.get("concept") or (meta or {}).get("concept") or "General SQL"
            path = p.get("pathId") or (meta or {}).get("path") or ""
            stats = concepts.setdefault(concept, ConceptStats(concept=concept, path=path))
            stats.attempts += 1
            attempts += 1
            ok = bool(p.get("correct"))
            if p.get("verified") is True:
                v_attempts += 1
                if age <= timedelta(days=7):
                    v_days.add(when.date().isoformat())
                if ok:
                    v_correct += 1
                    if cid:
                        v_completed.add(cid)
                        v_by_path.setdefault(path, set()).add(cid)
            if ok:
                stats.correct += 1
                correct += 1
                if cid:
                    completed.add(cid)
            for label in p.get("failedChecks") or []:
                stats.mistakes[label] += 1
                mistakes[label] += 1
            bucket = last7 if age <= timedelta(days=7) else prev7 if age <= timedelta(days=14) else None
            if bucket is not None:
                bucket[0] += int(ok)
                bucket[1] += 1
            if age <= timedelta(days=7):
                day_activity.add(when.date().isoformat())
        elif e.type == "project_submission":
            pid = p.get("projectId", "project")
            projects[pid] = {
                "id": pid,
                "title": p.get("title", pid),
                "score": p.get("score"),
                "passed": bool(p.get("passed")) or projects.get(pid, {}).get("passed", False),
            }

    path_rows = []
    for path in curriculum.paths():
        done = sum(1 for c in path["challenges"] if c in completed)
        path_rows.append({"id": path["id"], "title": path["title"], "difficulty": path["difficulty"], "done": done, "total": len(path["challenges"]), "pct": round(done / len(path["challenges"]), 2)})

    concept_rows = [
        {"concept": s.concept, "path": s.path, "path_title": curriculum.path_title(s.path), "attempts": s.attempts, "correct": s.correct, "fails": s.fails, "accuracy": round(s.accuracy, 2), "common_mistakes": [m for m, _ in s.mistakes.most_common(3)]}
        for s in concepts.values()
    ]
    extra = gather(db, user.id, now)
    known = {k.lower() for k in extra["known_concepts"]}
    strengths = sorted([c for c in concept_rows if c["correct"] >= 1 and c["accuracy"] >= 0.75], key=lambda c: (-c["accuracy"], -c["correct"]))
    # A learner's correction ("I already know this") removes a concept from struggles; it never becomes a verified strength.
    struggles = sorted([c for c in concept_rows if c["fails"] >= 2 and c["accuracy"] < 0.6 and c["concept"].lower() not in known], key=lambda c: (-c["fails"], c["accuracy"]))

    recent = [
        {
            "type": e.type,
            "title": (e.payload or {}).get("title") or (e.payload or {}).get("challengeId") or e.type,
            "concept": (e.payload or {}).get("concept"),
            "correct": (e.payload or {}).get("correct"),
            "passed": (e.payload or {}).get("passed"),
            "at": e.occurred_at.isoformat(),
        }
        for e in reversed(events[-60:])
        if e.type != "history_summary"
    ][:10]

    pct = lambda c, a: round(100 * c / a) if a else 0  # noqa: E731
    prof = {
        "skills": (profile.skills if profile else None) or ["sql"],
        "experience": profile.experience if profile else None,
        "goal": profile.goal if profile else None,
        "goal_label": GOAL_LABELS.get(profile.goal) if profile and profile.goal else None,
        "daily_minutes": profile.daily_minutes if profile else None,
    }
    ctx = LearnerContext(
        user_id=user.id,
        display_name=user.display_name,
        profile=prof,
        summary={
            "attempts": attempts,
            "correct": correct,
            "accuracy_pct": pct(correct, attempts),
            "challenges_completed": historic + len(completed),
            "unique_challenges": len(completed),
            "verified_attempts": v_attempts,
            "verified_accuracy_pct": pct(v_correct, v_attempts),
            "verified_unique": len(v_completed),
            "verified_by_path": {k: len(v) for k, v in v_by_path.items()},
            "verified_active_days_last7": len(v_days),
            "projects_completed": sum(1 for p in projects.values() if p["passed"]),
            "overall_progress_pct": round(100 * len(completed) / max(1, len(curriculum.sql()["challenges"]))),
        },
        paths=path_rows,
        concepts=concept_rows,
        strengths=strengths,
        struggles=struggles,
        frequent_mistakes=[{"label": m, "count": n} for m, n in mistakes.most_common(5)],
        trend={
            "active_days_last7": len(day_activity),
            "last7_accuracy_pct": pct(*last7),
            "prev7_accuracy_pct": pct(*prev7),
            "last7_attempts": last7[1],
            "prev7_attempts": prev7[1],
        },
        recent=recent,
        projects=list(projects.values()),
        completed_challenges=sorted(completed),
        tracking_paused=bool(profile and profile.tracking_paused),
        **extra,
    )
    from ..career_cards.summary import career_summary  # local import: Career Cards metrics read this context

    ctx.career = career_summary(db, ctx)
    return ctx


def observations(ctx: LearnerContext) -> list[str]:
    """Plain-language observations the mentor can explain. Deterministic and evidence-based."""
    out: list[str] = []
    s = ctx.summary
    if s["attempts"] == 0:
        return ["You haven't attempted any challenges yet, so there's nothing to analyse. Your first SQL Fundamentals challenge takes about three minutes."]
    if s["challenges_completed"] > s["unique_challenges"]:
        # Older activity is only kept as a total, so accuracy refers to the detailed recent attempts.
        out.append(f"You've solved {s['challenges_completed']} challenges in total. Across your {s['attempts']} most recent recorded attempts, your accuracy is {s['accuracy_pct']}%.")
    else:
        out.append(f"You've solved {s['challenges_completed']} challenges with {s['accuracy_pct']}% accuracy across {s['attempts']} attempts.")
    finished = [p["title"] for p in ctx.paths if p["pct"] == 1]
    if finished:
        out.append(f"You've completed every challenge in {', '.join(finished)}.")
    if ctx.strengths:
        out.append(f"Your strongest areas are {', '.join(c['concept'] for c in ctx.strengths[:3])}, which you get right consistently.")
    for st in ctx.struggles[:2]:
        why = f", most often because of: {st['common_mistakes'][0].lower()}" if st["common_mistakes"] else ""
        out.append(f"{st['concept']} ({st['path_title']}) needs attention: {st['fails']} of {st['attempts']} attempts missed{why}.")
    t = ctx.trend
    if t["last7_attempts"] and t["prev7_attempts"]:
        delta = t["last7_accuracy_pct"] - t["prev7_accuracy_pct"]
        if abs(delta) >= 10:
            out.append(f"Your accuracy {'improved' if delta > 0 else 'dropped'} from {t['prev7_accuracy_pct']}% to {t['last7_accuracy_pct']}% compared with the previous week.")
    if t["active_days_last7"] <= 2:
        out.append(f"You practised on {t['active_days_last7']} of the last 7 days. Short daily sessions help concepts stick better than occasional long ones.")
    elif t["active_days_last7"] >= 6:
        out.append("You've practised almost every day this week. That consistency is why your progress is steady.")
    return out
