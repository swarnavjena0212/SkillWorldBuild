"""Initial Career Cards and clearly labelled DEMO opportunities.

Demo data never names real companies, logos, salaries or partnerships. Everything an admin later
edits in the database is kept: seeding only inserts rows that don't exist yet.
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from sqlalchemy.orm import Session

from ..models_career import CareerCard, EmployerChallenge, EmployerProfile, Opportunity, OpportunityCard

R = lambda metric, op, value, label=None: {"metric": metric, "op": op, "value": value, **({"label": label} if label else {})}  # noqa: E731

CARDS: list[dict] = [
    {"id": "sql-master", "title": "SQL Master", "category": "skill", "tier": "gold", "skill_category": "SQL", "sort_order": 1,
     "description": "Demonstrated SQL proficiency across practice, real business missions and a mock interview.",
     "card_design": {"motif": "database"},
     "requirements": [R("missions_passed", ">=", 3, "Pass 3 real-world SQL missions"), R("verified_challenges", ">=", 10, "Solve 10 challenges verified by the server"),
                      R("verified_accuracy", ">=", 80, "Keep verified accuracy at 80% or more"), R("sql_concepts", "includes_all", ["joins", "aggregations", "subqueries"], "Demonstrate joins, aggregations and subqueries"),
                      R("sql_interview_best", ">=", 70, "Score 70+ in a SQL mock interview")],
     "reward": {"xp": 300, "wood": 50, "stone": 40, "gold": 25, "badge": "career-sql-master"}},
    {"id": "python-pro", "title": "Python Pro", "category": "skill", "tier": "silver", "skill_category": "Python", "sort_order": 2,
     "description": "Demonstrated Python fundamentals for data work.", "card_design": {"motif": "code"},
     "requirements": [R("python_verified", ">=", 10, "Solve 10 Python challenges verified by the server")], "reward": {"xp": 200, "wood": 30, "stone": 20, "gold": 10}},
    {"id": "analytics-expert", "title": "Analytics Expert", "category": "skill", "tier": "platinum", "skill_category": "Data Analytics", "sort_order": 3,
     "description": "Turned data into business recommendations across missions, a team project and an analyst interview.", "card_design": {"motif": "chart"},
     "requirements": [R("missions_passed", ">=", 4, "Pass 4 real-world missions"), R("team_projects", ">=", 1, "Contribute to a team challenge"),
                      R("analyst_interview_best", ">=", 75, "Score 75+ in a Data Analyst mock interview")],
     "reward": {"xp": 400, "wood": 70, "stone": 55, "gold": 35, "league_points": 60, "badge": "career-analytics-expert"}},
    {"id": "ai-builder", "title": "AI Builder", "category": "skill", "tier": "diamond", "skill_category": "AI Engineering", "sort_order": 4,
     "description": "Built and evaluated an AI-powered project on top of strong data skills.", "card_design": {"motif": "spark"},
     "requirements": [R("ai_projects", ">=", 1, "Pass an AI Engineering project"), R("missions_passed", ">=", 5, "Pass all 5 SQL business missions")],
     "reward": {"xp": 600, "wood": 100, "stone": 80, "gold": 60, "league_points": 120, "badge": "career-ai-builder"}},
    {"id": "rising-talent", "title": "Rising Talent", "category": "excellence", "tier": "gold", "skill_category": "Consistency", "sort_order": 5,
     "description": "Shows up consistently and turns practice into results.", "card_design": {"motif": "rocket"},
     "requirements": [R("active_days_last7", ">=", 5, "Solve verified challenges on 5 of the last 7 days"), R("verified_challenges", ">=", 10, "Solve 10 challenges verified by the server"),
                      R("missions_passed", ">=", 1, "Pass a real-world mission")],
     "reward": {"xp": 250, "wood": 40, "stone": 30, "gold": 20, "badge": "career-rising-talent"}},
    {"id": "sql-championship-winner", "title": "SQL Championship Winner", "category": "excellence", "tier": "platinum", "skill_category": "SQL", "sort_order": 6,
     "description": "Won a Live SQL Battle against other learners, scored and timed by the server.", "card_design": {"motif": "trophy"},
     "requirements": [R("battle_wins", ">=", 1, "Win a Live Battle with at least 2 players")],
     "reward": {"xp": 400, "wood": 60, "stone": 50, "gold": 40, "league_points": 100, "badge": "career-sql-champion"}},
    {"id": "industry-mentorship-pass", "title": "Industry Mentorship Pass", "category": "opportunity", "tier": "gold", "skill_category": "Career", "sort_order": 7,
     "description": "Eligibility to apply for a mentorship session with an industry practitioner.", "card_design": {"motif": "handshake"},
     "unlock_mode": "claim", "validity_days": 180,
     "requirements": [R("sql_evidence_level", ">=", 2, "Reach the Demonstrated level in SQL"), R("missions_passed", ">=", 1, "Pass a real-world mission"),
                      R("any_interview_best", ">=", 60, "Score 60+ in any mock interview")],
     "reward": {"xp": 150, "wood": 20, "stone": 15, "gold": 10}},
]

DEMO_EMPLOYERS = [
    {"id": "demo-retail", "name": "Demo Retail Co. (DEMO)", "description": "A fictional retailer used to demonstrate employer features. Not a real company.", "is_demo": True},
    {"id": "demo-tech", "name": "Demo Tech Labs (DEMO)", "description": "A fictional technology company used for demos. Not a real company.", "is_demo": True},
]


def _opps(now: datetime) -> list[dict]:
    d = lambda days: now + timedelta(days=days)  # noqa: E731
    return [
        {"id": "demo-data-analyst-internship", "employer_id": "demo-retail", "title": "Data Analyst Internship (DEMO)", "opportunity_type": "internship", "role": "Data Analyst Intern",
         "skill_category": "Data Analytics", "location": "Sample city", "work_mode": "hybrid", "duration": "3 months", "experience_level": "entry", "compensation_details": None, "positions": None,
         "required_skills": ["SQL", "Joins", "Aggregations", "Business analysis"], "deadline": d(30), "cards": ["sql-master", "analytics-expert"],
         "description": "A sample internship showing how SkillSprint will connect verified skills to real roles. Not a real opening."},
        {"id": "demo-python-dev-internship", "employer_id": "demo-tech", "title": "Python Developer Internship (DEMO)", "opportunity_type": "internship", "role": "Python Developer Intern",
         "skill_category": "Python", "location": "Remote", "work_mode": "remote", "duration": "6 months", "experience_level": "entry", "compensation_details": None, "positions": None,
         "required_skills": ["Python", "Data structures", "APIs"], "deadline": d(45), "cards": ["python-pro"],
         "description": "A sample Python internship. Becomes reachable when the Python module launches. Not a real opening."},
        {"id": "demo-ai-engineering-project", "employer_id": "demo-tech", "title": "AI Engineering Project (DEMO)", "opportunity_type": "project", "role": "Project contributor",
         "skill_category": "AI Engineering", "location": "Remote", "work_mode": "remote", "duration": "8 weeks", "experience_level": "mid", "compensation_details": None, "positions": None,
         "required_skills": ["Python", "LLM applications", "Evaluation"], "deadline": d(60), "cards": ["ai-builder"],
         "description": "A sample industry project. Not a real engagement."},
        {"id": "demo-analytics-mentorship", "employer_id": None, "title": "Analytics Mentorship Programme (DEMO)", "opportunity_type": "mentorship", "role": "Mentee",
         "skill_category": "Data Analytics", "location": "Online", "work_mode": "remote", "duration": "4 sessions", "experience_level": "entry", "compensation_details": None, "positions": None,
         "required_skills": ["SQL", "Curiosity"], "deadline": d(21), "cards": ["industry-mentorship-pass"],
         "description": "A sample mentorship programme with practitioners. Not a confirmed programme."},
        {"id": "demo-sql-business-challenge", "employer_id": "demo-retail", "title": "Sponsored SQL Business Challenge (DEMO)", "opportunity_type": "challenge", "role": "Challenge participant",
         "skill_category": "SQL", "location": "Online", "work_mode": "remote", "duration": "1 week", "experience_level": "entry", "compensation_details": None, "positions": None,
         "required_skills": ["SQL", "Business reasoning"], "deadline": d(14), "cards": ["rising-talent", "sql-master", "industry-mentorship-pass"], "mission_id": "ecommerce-revenue",
         "description": "Analyse an anonymised retail dataset and identify opportunities to improve revenue. SkillSprint grades the queries; the (demo) employer reviews submissions."},
    ]


def seed(db: Session) -> None:
    now = datetime.now(timezone.utc)
    for c in CARDS:
        if db.get(CareerCard, c["id"]) is None:
            db.add(CareerCard(**{k: v for k, v in c.items()}))
    for e in DEMO_EMPLOYERS:
        if db.get(EmployerProfile, e["id"]) is None:
            db.add(EmployerProfile(**e))
    db.flush()
    for o in _opps(now):
        if db.get(Opportunity, o["id"]) is None:
            cards = o.pop("cards")
            db.add(Opportunity(**o, is_demo=True, status="open"))
            db.flush()
            for cid in cards:
                db.add(OpportunityCard(opportunity_id=o["id"], career_card_id=cid))
    if db.get(EmployerChallenge, "demo-sql-challenge") is None:
        db.add(EmployerChallenge(id="demo-sql-challenge", employer_id="demo-retail", opportunity_id="demo-sql-business-challenge", mission_id="ecommerce-revenue",
                                 title="Revenue rescue challenge (DEMO)", brief="Analyse an anonymised retail dataset and identify three opportunities to improve revenue.", is_demo=True))
    db.commit()
