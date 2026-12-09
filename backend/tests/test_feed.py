"""Tests for the unified match feed format (no network needed)."""

from services import feed_service
from services.feed_service import _from_espn, _from_statsbomb

COMMON_KEYS = {
    "source", "match_id", "league_id", "competition", "date",
    "home_team", "away_team", "home_score", "away_score",
    "home_logo", "away_logo", "status", "status_detail", "statsbomb_id",
}


def _espn_match(**overrides):
    m = {
        "match_id": "704512", "league_id": "eng.1", "league_name": "Premier League",
        "home_team": "Arsenal", "away_team": "Chelsea", "home_score": 2, "away_score": 1,
        "home_logo": "a.png", "away_logo": "", "status_short": "FT",
        "is_live": False, "is_final": True, "match_date": "2026-12-05T15:00Z",
    }
    m.update(overrides)
    return m


def test_espn_and_statsbomb_share_one_format(monkeypatch):
    monkeypatch.setattr(feed_service, "find_statsbomb_match", lambda *a: None)
    espn = _from_espn(_espn_match())
    sb = _from_statsbomb({
        "match_id": 3869685, "home_team": "Argentina", "away_team": "France",
        "home_score": 3, "away_score": 3, "match_date": "2022-12-18",
        "competition_name": "FIFA World Cup", "season_name": "2022",
    })
    assert set(espn) == COMMON_KEYS
    assert set(sb) == COMMON_KEYS
    assert espn["source"] == "espn" and espn["away_logo"] is None
    assert sb["source"] == "statsbomb" and sb["statsbomb_id"] == 3869685


def test_espn_status_mapping(monkeypatch):
    monkeypatch.setattr(feed_service, "find_statsbomb_match", lambda *a: None)
    assert _from_espn(_espn_match(is_live=True, is_final=False))["status"] == "live"
    assert _from_espn(_espn_match())["status"] == "final"
    assert _from_espn(_espn_match(is_final=False))["status"] == "scheduled"


def test_finished_espn_match_links_to_statsbomb(monkeypatch):
    monkeypatch.setattr(feed_service, "find_statsbomb_match", lambda *a: {"match_id": 3943043})
    assert _from_espn(_espn_match())["statsbomb_id"] == 3943043
    # Matches that are not finished are never linked.
    assert _from_espn(_espn_match(is_final=False))["statsbomb_id"] is None


def test_featured_matches_do_not_need_the_statsbomb_index(monkeypatch):
    # On a fresh install the StatsBomb index is still being built: the featured
    # matches (World Cup final first) must still be there.
    monkeypatch.setattr(feed_service, "get_scoreboard", lambda *a: [])
    monkeypatch.setattr(feed_service, "find_statsbomb_match", lambda *a: None)
    feed = feed_service.get_feed("20240714")
    assert feed["matches"] == []
    assert len(feed["featured"]) == 7
    assert feed["featured"][0]["home_team"] == "Argentina"
    assert all(set(m) == COMMON_KEYS for m in feed["featured"])
