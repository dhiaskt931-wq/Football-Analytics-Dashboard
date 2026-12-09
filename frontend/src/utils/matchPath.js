// A match's dashboard lives at its own URL, so it survives a page refresh and can be shared:
//   /match/statsbomb/3869685
//   /match/espn/eng.1/704512      (ESPN also needs the league to load a match)
export function matchBasePath(match) {
  if (!match) return '/';
  if (match.source === 'espn') return `/match/espn/${match.league_id}/${match.matchId}`;
  return `/match/statsbomb/${match.matchId}`;
}

// Turns a match from the /api/feed list into the "selected match" object the pages use.
// An ESPN match that also exists in StatsBomb opens the StatsBomb version (full analysis).
export function selectionFromFeedItem(item) {
  const useStatsBomb = item.source === 'statsbomb' || item.statsbomb_id != null;
  return {
    source: useStatsBomb ? 'statsbomb' : 'espn',
    matchId: useStatsBomb ? Number(item.statsbomb_id ?? item.match_id) : item.match_id,
    league_id: useStatsBomb ? undefined : item.league_id,
    home_team: item.home_team,
    away_team: item.away_team,
    home_score: item.home_score,
    away_score: item.away_score,
    competition_name: item.competition,
    match_date: (item.date || '').slice(0, 10),
  };
}
