"""Career Cards: deterministic unlocks, no duplicates, claim/expiry, consent, privacy, RBAC, verification."""

from datetime import datetime, timedelta, timezone

from sqlalchemy import select

from app.db import SessionLocal
from app.models_career import CareerNotification, UserCareerCard
from app.sandbox.practice import ANSWERS
from tests.conftest import attempt, register

IDS = list(ANSWERS)
ADMIN = "career-admin@example.com"


def _solve(c, n):
    for cid in IDS[:n]:
        assert c.post(f"/api/practice/{cid}/check", json={"sql": ANSWERS[cid]["sql"]}).json()["correct"]


_admin_client = None


def _admin(client_factory):
    global _admin_client
    if _admin_client is None:
        _admin_client = client_factory()
        register(_admin_client, ADMIN, name="Card Admin")
    return _admin_client


def _card(admin, cid, rules, **kw):
    body = {"id": cid, "title": kw.pop("title", "Test Card"), "description": "A card used by the test-suite only.", "category": "skill", "tier": "silver",
            "skill_category": "SQL", "requirements": rules, "reward": {"xp": 40, "gold": 5}, "sort_order": 900} | kw
    r = admin.put("/api/admin/cards", json=body)
    assert r.status_code == 200, r.text
    return r.json()


def _owned(c, cid):
    return next((x for x in c.get("/api/career-cards").json()["owned"] if x["id"] == cid), None)


def test_unlocks_once_from_verified_evidence_only(client_factory):
    admin = _admin(client_factory)
    _card(admin, "t-two-verified", [{"metric": "verified_challenges", "op": ">=", "value": 2}], title="Two Verified")
    c = client_factory()
    register(c, "cc-unlock@example.com", name="Unlock Learner")
    # Browser-reported successes never unlock a card.
    c.post("/api/learning/events", json=[attempt(cid, "X", "fundamentals", True) for cid in IDS])
    assert _owned(c, "t-two-verified") is None
    _solve(c, 2)
    card = _owned(c, "t-two-verified")
    assert card["status"] == "unlocked" and card["reference"].startswith("CC-")
    assert card["evidence"][0]["value"] == "2" and card["evidence"][0]["source"] == "Server-graded practice"
    c.get("/api/career-cards")  # reading again never re-issues or re-rewards
    grants = [g for g in c.get("/api/rewards/pending").json() if g["source_type"] == "career_card" and g["source_id"] == "t-two-verified"]
    assert len(grants) == 1 and grants[0]["xp"] == 40
    with SessionLocal() as db:
        rows = db.scalars(select(UserCareerCard).where(UserCareerCard.career_card_id == "t-two-verified", UserCareerCard.public_reference == card["reference"])).all()
        assert len(rows) == 1
    assert any(h["action"] == "card_unlocked" and h["subject"] == "Two Verified" for h in c.get("/api/career-cards/history").json())
    notes = [n for n in c.get("/api/notifications").json() if n["kind"] == "card_unlocked" and "Two Verified" in n["title"]]
    assert len(notes) == 1
    c.post("/api/notifications/delivered", json={"ids": [notes[0]["id"]]})
    assert not [n for n in c.get("/api/notifications").json() if n["id"] == notes[0]["id"]]
    admin.put("/api/admin/cards", json={"id": "t-two-verified", "title": "Two Verified", "description": "A card used by the test-suite only.", "category": "skill",
                                        "tier": "silver", "skill_category": "SQL", "requirements": [{"metric": "verified_challenges", "op": ">=", "value": 2}], "is_active": False})


def test_claim_mode_expiry_and_reclaim(client_factory):
    admin = _admin(client_factory)
    _card(admin, "t-pass", [{"metric": "verified_challenges", "op": ">=", "value": 1}], title="Test Pass", category="opportunity", unlock_mode="claim", validity_days=30)
    c = client_factory()
    register(c, "cc-claim@example.com", name="Claim Learner")
    assert c.post("/api/career-cards/t-pass/claim").status_code == 403  # not eligible yet
    _solve(c, 1)
    avail = next(x for x in c.get("/api/career-cards").json()["available"] if x["id"] == "t-pass")
    assert avail["status"] == "claimable" and _owned(c, "t-pass") is None
    r = c.post("/api/career-cards/t-pass/claim").json()
    assert r["reference"].startswith("CC-") and r["granted"]["xp"] == 40
    card = _owned(c, "t-pass")
    assert card["status"] == "unlocked" and card["expires_at"]
    assert c.post("/api/career-cards/t-pass/claim").status_code == 403  # no double claim
    with SessionLocal() as db:
        uc = db.scalar(select(UserCareerCard).where(UserCareerCard.public_reference == r["reference"]))
        uc.expires_at = datetime.now(timezone.utc) - timedelta(days=1)
        db.commit()
    # Expired, then offered again because the learner still qualifies; the reward stays one-time.
    avail = next(x for x in c.get("/api/career-cards").json()["available"] if x["id"] == "t-pass")
    assert avail["status"] == "claimable"
    c.post("/api/career-cards/t-pass/claim")
    assert _owned(c, "t-pass")["status"] == "unlocked"
    assert len([g for g in c.get("/api/rewards/pending").json() if g["source_id"] == "t-pass"]) == 1
    _card(admin, "t-pass", [{"metric": "verified_challenges", "op": ">=", "value": 1}], title="Test Pass", category="opportunity", unlock_mode="claim", is_active=False)


def test_roles_are_enforced_on_the_server(client_factory):
    admin = _admin(client_factory)
    c = client_factory()
    register(c, "cc-rbac@example.com", name="Plain Learner")
    for path in ("/api/admin/cards", "/api/admin/audit", "/api/admin/unlocks", "/api/employer/me", "/api/employer/opportunities"):
        assert c.get(path).status_code == 403, path
    assert c.put("/api/admin/cards", json={}).status_code in (403, 422)
    assert c.post("/api/admin/users/role", json={"email": "cc-rbac@example.com", "role": "admin"}).status_code == 403
    # Admin input is validated against the metric registry; no free-form or AI-judged rules.
    bad = admin.put("/api/admin/cards", json={"id": "t-bad", "title": "Bad", "description": "Bad rules here.", "category": "skill", "tier": "gold", "skill_category": "SQL",
                                              "requirements": [{"metric": "looks_smart", "op": ">=", "value": 1}]})
    assert bad.status_code == 400 and "Unknown metric" in bad.text
    assert admin.put("/api/admin/cards", json={"id": "t-bad", "title": "Bad", "description": "Bad tier here.", "category": "skill", "tier": "black", "skill_category": "SQL",
                                               "requirements": [{"metric": "verified_challenges", "op": ">=", "value": 1}]}).status_code == 400
    assert {m["key"] for m in admin.get("/api/admin/metrics").json()} >= {"verified_challenges", "missions_passed"}


def test_application_needs_consent_and_shares_only_the_snapshot(client_factory):
    admin = _admin(client_factory)
    _card(admin, "t-apply", [{"metric": "verified_challenges", "op": ">=", "value": 1}], title="Apply Card")
    emp = admin.post("/api/admin/employers", json={"name": "Test Employer (DEMO)", "is_demo": True, "verified": True}).json()
    other = admin.post("/api/admin/employers", json={"name": "Other Employer (DEMO)", "is_demo": True}).json()
    recruiter, outsider, learner = client_factory(), client_factory(), client_factory()
    register(recruiter, "cc-recruiter@example.com", name="Recruiter")
    register(outsider, "cc-outsider@example.com", name="Outsider")
    register(learner, "cc-applicant@example.com", name="Applicant Person")
    assert admin.post(f"/api/admin/employers/{emp['id']}/members", json={"email": "cc-recruiter@example.com"}).json()["role"] == "employer"
    admin.post(f"/api/admin/employers/{other['id']}/members", json={"email": "cc-outsider@example.com"})
    opp = recruiter.post("/api/employer/opportunities", json={"id": "t-opp", "title": "Test Internship (DEMO)", "description": "A test-only opportunity.", "opportunity_type": "internship",
                                                               "status": "open", "cards": ["t-apply"], "deadline": (datetime.now(timezone.utc) + timedelta(days=20)).isoformat()})
    assert opp.status_code == 200, opp.text
    assert outsider.post("/api/employer/opportunities", json={"employer_id": emp["id"], "title": "Not mine", "description": "Posting for someone else.", "opportunity_type": "internship"}).status_code == 403

    assert learner.post("/api/opportunities/t-opp/application", json={"share": {"card": True}}).status_code == 403  # not eligible
    _solve(learner, 1)
    learner.get("/api/career-cards")
    row = next(o for o in learner.get("/api/opportunities").json() if o["id"] == "t-opp")
    assert row["eligibility"]["eligible"] and "You hold the Apply Card card" in row["reasons"] and "match" not in str(row).lower()
    draft = learner.post("/api/opportunities/t-opp/application", json={"share": {"card": True, "missions": True}}).json()
    assert draft["status"] == "application_draft" and draft["snapshot"]["card"]["title"] == "Apply Card"
    assert recruiter.get("/api/employer/opportunities/t-opp/applicants").json() == []  # nothing shared before consent
    assert learner.post(f"/api/applications/{draft['id']}/submit", json={"consent": False}).status_code == 400
    sent = learner.post(f"/api/applications/{draft['id']}/submit", json={"consent": True}).json()
    assert sent["status"] == "applied" and sent["consent_at"]

    seen = recruiter.get("/api/employer/opportunities/t-opp/applicants").json()
    assert len(seen) == 1 and seen[0]["snapshot"]["display_name"] == "Applicant Person"
    assert "@" not in str(seen) and "user_id" not in str(seen) and "skillproof" not in seen[0]["snapshot"]
    assert outsider.get("/api/employer/opportunities/t-opp/applicants").status_code == 404
    assert outsider.post(f"/api/employer/applications/{draft['id']}/status", json={"status": "under_review"}).status_code == 404
    assert recruiter.post(f"/api/employer/applications/{draft['id']}/status", json={"status": "selected"}).status_code == 400  # one step at a time
    assert recruiter.post(f"/api/employer/applications/{draft['id']}/status", json={"status": "under_review", "note": "Thanks, reviewing."}).json()["status"] == "under_review"
    mine = learner.get("/api/applications").json()[0]
    assert [h["status"] for h in mine["history"]] == ["application_draft", "applied", "under_review"]
    assert any(n["kind"] == "status" and "Under review" in n["title"] for n in learner.get("/api/notifications").json())
    # A learner can't set an outcome, only withdraw.
    assert learner.post(f"/api/employer/applications/{draft['id']}/status", json={"status": "selected"}).status_code == 403
    assert learner.post(f"/api/applications/{draft['id']}/withdraw").json()["status"] == "withdrawn"
    assert learner.post(f"/api/applications/{draft['id']}/withdraw").status_code == 403
    again = learner.post("/api/opportunities/t-opp/application", json={"share": {"card": True}}).json()
    assert again["status"] == "application_draft" and again["consent_at"] is None  # consent must be given again
    assert recruiter.get("/api/employer/opportunities/t-opp/applicants").json() == []


def test_public_verification_shows_only_public_data(client_factory):
    admin = _admin(client_factory)
    _card(admin, "t-verify", [{"metric": "verified_challenges", "op": ">=", "value": 1}], title="Verify Card")
    owner, anon = client_factory(), client_factory()
    register(owner, "cc-verify@example.com", name="Verified Holder")
    _solve(owner, 1)
    ref = _owned(owner, "t-verify")["reference"]
    assert anon.get(f"/api/cards/verify/{ref}").status_code == 404  # private until the holder shares it
    owner.post("/api/career-cards/t-verify/visibility", json={"is_public": True})
    v = anon.get(f"/api/cards/verify/{ref}").json()
    assert v["valid"] and v["holder"] == "Verified Holder" and v["card"]["title"] == "Verify Card" and v["evidence"]
    assert "@" not in str(v) and "user_id" not in str(v) and "guarantee" in v["disclaimer"]
    assert anon.get("/api/cards/verify/CC-NOTAREAL1").status_code == 404
    uc_id = next(u["id"] for u in admin.get("/api/admin/unlocks").json() if u["reference"] == ref)
    admin.post(f"/api/admin/user-cards/{uc_id}/revoke", json={"reason": "Test revocation"})
    v = anon.get(f"/api/cards/verify/{ref}").json()
    assert v["status"] == "revoked" and not v["valid"] and v["evidence"] == []
    owner.get("/api/career-cards")
    assert _owned(owner, "t-verify")["status"] == "revoked"  # never re-issued automatically


def test_notification_preferences_are_respected(client_factory):
    admin = _admin(client_factory)
    _card(admin, "t-quiet", [{"metric": "verified_challenges", "op": ">=", "value": 1}], title="Quiet Card")
    c = client_factory()
    register(c, "cc-quiet@example.com", name="Quiet Learner")
    prefs = c.get("/api/notifications/preferences").json()["prefs"]
    c.put("/api/notifications/preferences", json=prefs | {"card_unlocked": False})
    _solve(c, 1)
    assert _owned(c, "t-quiet")["status"] == "unlocked"
    with SessionLocal() as db:
        assert not db.scalars(select(CareerNotification).where(CareerNotification.title.contains("Quiet Card"))).all()


def test_demo_opportunities_are_labelled_and_honest(client_factory):
    c = client_factory()
    register(c, "cc-demo@example.com", name="Demo Viewer")
    hub = c.get("/api/opportunities").json()
    demo = [o for o in hub if o["id"].startswith("demo-")]
    assert len(demo) == 5
    for o in demo:
        assert o["is_demo"] and "(DEMO)" in o["title"] and o["compensation"] is None
        assert o["employer"] is None or "(DEMO)" in o["employer"]["name"]
    cards = c.get("/api/career-cards").json()
    ids = {x["id"] for x in cards["available"]} | {x["id"] for x in cards["owned"]}
    assert {"sql-master", "python-pro", "analytics-expert", "ai-builder", "rising-talent", "sql-championship-winner", "industry-mentorship-pass"} <= ids
    py = next(x for x in cards["available"] if x["id"] == "python-pro")
    assert py["blocked_by"]  # the Python module isn't live, and the page says so
    assert "guarantee" in cards["disclaimer"]


def test_mentor_explains_cards_from_evidence(client_factory):
    admin = _admin(client_factory)
    _card(admin, "t-mentor", [{"metric": "verified_challenges", "op": ">=", "value": 1}], title="Mentor Card")
    c = client_factory()
    register(c, "cc-mentor@example.com", name="Mentor Learner")
    _solve(c, 1)
    c.get("/api/career-cards")
    body = c.post("/api/mentor/chat", json={"message": "Why did I receive the Mentor Card?"}).json()
    assert "**Your Career Cards**" in body["content"]
    assert "**Mentor Card**" in body["content"] and "verified by the server" in body["content"]  # the reason comes from stored evidence


def test_next_card_prefers_fewest_steps_and_skips_blocked():
    from app.career_cards.summary import next_card

    def c(id_, tier, met, total, blocked=False):
        return {"id": id_, "title": id_, "tier": tier, "met": met, "total": total, "missing": ["x"] * (total - met), "blocked": blocked}

    assert next_card([]) is None
    assert next_card([c("soon", "silver", 2, 3, blocked=True)]) is None
    # One step left beats two steps left, even at a higher tier.
    assert next_card([c("far", "silver", 0, 2), c("near", "gold", 2, 3)])["id"] == "near"
    # The blocked card is closest but can't be earned yet.
    assert next_card([c("blocked", "silver", 3, 4, blocked=True), c("open", "gold", 1, 3)])["id"] == "open"
    # Same steps left: the larger share done wins, then the lower tier.
    assert next_card([c("half", "silver", 1, 2), c("most", "gold", 3, 4)])["id"] == "most"
    assert next_card([c("g", "gold", 1, 2), c("s", "silver", 1, 2)])["id"] == "s"
