"""Persistent game world: save, restore, stale-write protection, validation and isolation."""

from tests.conftest import register


def world(xp=100, wood=10):
    return {"version": 2, "xp": xp, "resources": {"wood": wood, "stone": 0, "gold": 0}, "buildings": {"foundation": 1}, "league": {"tier": "bronze", "points": 0}, "auth": {"userId": "should-not-be-stored"}}


def test_world_round_trip_and_stale_write_protection(client_factory):
    c = client_factory()
    register(c, "world@example.com")
    assert c.get("/api/game/state").json() == {"state": None, "revision": 0, "updated_at": None}
    first = c.put("/api/game/state", json={"state": world(), "base_revision": 0}).json()
    assert first["revision"] == 1 and "auth" not in first["state"]  # session fields are never stored
    second = c.put("/api/game/state", json={"state": world(xp=250), "base_revision": 1}).json()
    assert second["revision"] == 2
    # An old tab still at revision 1 can't overwrite the newer save.
    stale = c.put("/api/game/state", json={"state": world(xp=5), "base_revision": 1})
    assert stale.status_code == 409
    assert c.get("/api/game/state").json()["state"]["xp"] == 250


def test_world_validation_and_isolation(client_factory):
    a, b = client_factory(), client_factory()
    register(a, "world-a@example.com")
    register(b, "world-b@example.com")
    assert a.put("/api/game/state", json={"state": {**world(), "version": 1}, "base_revision": 0}).status_code == 422
    assert a.put("/api/game/state", json={"state": world(xp=-5), "base_revision": 0}).status_code == 422
    assert a.put("/api/game/state", json={"state": world(wood=-1), "base_revision": 0}).status_code == 422
    huge = {**world(), "activity": ["x" * 1000] * 400}
    assert a.put("/api/game/state", json={"state": huge, "base_revision": 0}).status_code == 413
    a.put("/api/game/state", json={"state": world(xp=999), "base_revision": 0})
    assert b.get("/api/game/state").json()["state"] is None  # one player's world is never visible to another
    assert client_factory().get("/api/game/state").status_code == 401
