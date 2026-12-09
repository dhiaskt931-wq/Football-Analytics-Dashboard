import { useEffect } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { useMatch } from '../context/MatchContext';
import { fetchMatch, fetchLiveMatch } from '../api/matchApi';
import Sidebar from './Sidebar';

/**
 * Wraps every page of one match (/match/statsbomb/:id/... or /match/espn/:league/:id/...).
 * The URL is the source of truth: if the page was opened directly (refresh or a shared
 * link), the match is selected from the URL and its names/score are loaded for the sidebar.
 */
export default function MatchLayout({ source, children }) {
  const { id = '', league } = useParams();
  const { selected, setSelected } = useMatch();

  const validId = /^\d+$/.test(id) && (source !== 'espn' || /^[a-z0-9_.]+$/.test(league ?? ''));
  const matchId = source === 'statsbomb' ? Number(id) : id;
  const inSync = selected?.source === source
    && String(selected.matchId) === id
    && (source !== 'espn' || selected.league_id === league);

  useEffect(() => {
    if (validId && !inSync) setSelected({ source, matchId, league_id: league });
  }, [validId, inSync, source, matchId, league, setSelected]);

  const needsDetails = inSync && !selected.home_team;
  useEffect(() => {
    if (!needsDetails) return;
    const controller = new AbortController();
    const request = source === 'espn'
      ? fetchLiveMatch(league, matchId, controller.signal)
      : fetchMatch(matchId, controller.signal);
    request
      .then(d => {
        const m = d?.meta;
        if (!m) return;
        setSelected(prev => (prev && String(prev.matchId) === String(matchId)
          ? {
              ...prev,
              home_team: m.team1, away_team: m.team2,
              home_score: m.score1, away_score: m.score2,
              competition_name: m.competition, match_date: m.date,
            }
          : prev));
      })
      .catch(() => {});
    return () => controller.abort();
  }, [needsDetails, source, league, matchId, setSelected]);

  if (!validId) return <Navigate to="/" replace />;
  if (!inSync) return null;

  return (
    <div style={{ display: 'flex', minHeight: '100vh' }}>
      <Sidebar />
      <main id="main-content" style={{ flex: 1, overflowY: 'auto', minWidth: 0 }}>
        {children}
      </main>
    </div>
  );
}
