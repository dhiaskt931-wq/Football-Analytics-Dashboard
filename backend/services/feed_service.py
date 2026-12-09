"""
Unified match feed.

ESPN and StatsBomb describe matches in different shapes. This module turns both
into ONE common format, so the frontend can show a single match list without
caring where a match comes from.
"""

from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone

from services.espn_service import LEAGUES, get_scoreboard
from services.match_index import find_statsbomb_match, get_matches_by_ids

# Hand-picked StatsBomb matches with full event data, shown at the top of the list.
FEATURED_STATSBOMB_IDS = [
    3869685,  # 2022 World Cup final: Argentina 3–3 France
    3943043,  # Euro 2024 final: Spain 2–1 England
    3795506,  # Euro 2020 final: Italy 1–1 England
    8658,     # 2018 World Cup final: France 4–2 Croatia
    22912,    # 2019 Champions League final: Tottenham 0–2 Liverpool
    18245,    # 2018 Champions League final: Real Madrid 3–1 Liverpool
    18236,    # 2011 Champions League final: Barcelona 3–1 Manchester United
]

_LEAGUE_ORDER = {league["id"]: i for i, league in enumerate(LEAGUES)}


def _status(m: dict) -> str:
    if m.get("is_live"):
        return "live"
    if m.get("is_final"):
        return "final"
    return "scheduled"


def _from_espn(m: dict) -> dict:
    status = _status(m)
    statsbomb_id = None
    if status == "final":
        # Some recent tournaments exist in StatsBomb too: link them for full analysis.
        found = find_statsbomb_match(m["home_team"], m["away_team"], (m.get("match_date") or "")[:10])
        statsbomb_id = found["match_id"] if found else None
    return {
        "source": "espn",
        "match_id": str(m["match_id"]),
        "league_id": m["league_id"],
        "competition": m["league_name"],
        "date": m.get("match_date", ""),
        "home_team": m["home_team"],
        "away_team": m["away_team"],
        "home_score": m["home_score"],
        "away_score": m["away_score"],
        "home_logo": m.get("home_logo") or None,
        "away_logo": m.get("away_logo") or None,
        "status": status,
        "status_detail": m.get("status_short", ""),
        "statsbomb_id": statsbomb_id,
    }


def _from_statsbomb(e: dict) -> dict:
    return {
        "source": "statsbomb",
        "match_id": str(e["match_id"]),
        "league_id": None,
        "competition": f'{e["competition_name"]} {e["season_name"]}',
        "date": e["match_date"],
        "home_team": e["home_team"],
        "away_team": e["away_team"],
        "home_score": e["home_score"],
        "away_score": e["away_score"],
        "home_logo": None,
        "away_logo": None,
        "status": "final",
        "status_detail": "FT",
        "statsbomb_id": e["match_id"],
    }


def get_feed(date: str | None = None) -> dict:
    """Matches of one day (YYYYMMDD, default: today in UTC) from every ESPN league,
    plus the featured StatsBomb matches, all in the same format."""
    # Always send an explicit date: without one, ESPN returns its "current
    # matchweek", which can include matches from other days.
    day = date or datetime.now(timezone.utc).strftime("%Y%m%d")

    with ThreadPoolExecutor(max_workers=10) as pool:
        per_league = list(pool.map(lambda lg: get_scoreboard(lg["id"], day), LEAGUES))

    matches = [_from_espn(m) for league_matches in per_league for m in league_matches]
    matches.sort(key=lambda m: (_LEAGUE_ORDER.get(m["league_id"], 999), m["date"]))

    featured = [_from_statsbomb(e) for e in get_matches_by_ids(FEATURED_STATSBOMB_IDS)]

    return {"date": day, "matches": matches, "featured": featured}
