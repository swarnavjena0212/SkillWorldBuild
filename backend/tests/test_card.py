"""SkillProof Card: tiers from verified evidence, one-time rewards, theme locks and public privacy."""

from app.missions.catalog import MISSION_MAP
from app.sandbox.practice import ANSWERS
from tests.conftest import attempt, register

IDS = list(ANSWERS)


def _solve(c, n):
    for cid in IDS[:n]:
        assert c.post(f"/api/practice/{cid}/check", json={"sql": ANSWERS[cid]["sql"]}).json()["correct"]


def _card_grants(c):
    return [g for g in c.get("/api/rewards/pending").json() if g["source_type"] == "card"]


def test_tiers_unlock_from_verified_work_and_reward_once(client_factory):
    c = client_factory()
    register(c, "card@example.com", name="Card Holder")
    card = c.get("/api/skillproof/card").json()
    assert card["highest"] == "classic" and card["face"]["number"].startswith("SP-")
    assert "Not a payment card" in card["disclaimer"]
    # Browser-reported "successes" don't upgrade the card.
    c.post("/api/learning/events", json=[attempt(cid, "X", "fundamentals", True) for cid in IDS])
    assert c.get("/api/skillproof/card").json()["highest"] == "classic"
    _solve(c, 3)
    silver = c.get("/api/skillproof/card").json()
    assert silver["highest"] == "silver" and silver["settings"]["theme"] == "silver"  # auto-switch on unlock
    assert c.put("/api/skillproof/card", json={"theme": "classic"}).json()["settings"]["theme"] == "classic"
    assert c.get("/api/skillproof/card").json()["settings"]["theme"] == "classic"  # the learner's choice sticks
    _solve(c, 8)
    card = c.get("/api/skillproof/card").json()
    assert card["highest"] == "gold" and card["unlocked"] == ["classic", "silver", "gold"]
    c.get("/api/skillproof/card")  # reading again never re-grants
    grants = _card_grants(c)
    assert sorted(g["source_id"] for g in grants) == ["gold", "silver"]
    assert next(g for g in grants if g["source_id"] == "gold")["badge"] == "card-gold"
    # Platinum needs a passed mission on top of Demonstrated SQL.
    platinum = next(t for t in card["tiers"] if t["id"] == "platinum")
    assert not platinum["unlocked"] and platinum["requirements"][1]["met"] is False
    m = MISSION_MAP["ecommerce-revenue"]
    for t in m["tasks"]:
        c.post(f"/api/missions/ecommerce-revenue/tasks/{t['id']}/run", json={"sql": t["reference_sql"]})
    c.post("/api/missions/ecommerce-revenue/submit", json={"findings": "Revenue fell in Q4 across all categories; cancellations rose. I recommend we investigate."})
    assert c.get("/api/skillproof/card").json()["highest"] == "platinum"


def test_theme_locks_finishes_and_public_privacy(client_factory):
    owner, anon = client_factory(), client_factory()
    register(owner, "card-theme@example.com", name="Theme Picker")
    assert owner.put("/api/skillproof/card", json={"theme": "quantum"}).status_code == 403  # not earned
    assert owner.put("/api/skillproof/card", json={"theme": "diamond"}).status_code == 422
    assert owner.put("/api/skillproof/card", json={"finish": "chrome"}).status_code == 422
    _solve(owner, 3)
    owner.get("/api/skillproof/card")
    v = owner.put("/api/skillproof/card", json={"theme": "silver", "finish": "holo", "show": {"since": False, "missions": False}}).json()
    assert v["settings"] == {"theme": "silver", "finish": "holo", "show": {"level": True, "skill_tier": True, "missions": False, "verified": True, "since": False}}
    handle = owner.get("/api/skillproof").json()["settings"]["handle"]
    assert anon.get(f"/api/skillproof/public/{handle}").status_code == 404  # private by default
    owner.put("/api/skillproof", json={"visibility": "public"})
    pub = anon.get(f"/api/skillproof/public/{handle}").json()["card"]
    assert pub["theme"] == "silver" and pub["finish"] == "holo"
    assert "since" not in pub["face"] and "missions" not in pub["face"] and pub["face"]["verified"] == 3
    assert "@" not in str(pub)
