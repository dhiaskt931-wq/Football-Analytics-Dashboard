import { Link } from 'react-router-dom';
import { useMatch } from '../context/MatchContext';
import { matchBasePath } from '../utils/matchPath';

const SOURCE_LABELS = {
  statsbomb: 'StatsBomb',
  understat: 'Understat',
  espn: 'ESPN',
  'football-data.org': 'football-data.org',
};

const REASONS = {
  espn: 'ESPN only provides the score, team statistics and key events (goals, cards). This analysis needs event data with pitch coordinates.',
  understat: 'Understat only provides shot-level data. This analysis needs pass-by-pass event data with pitch coordinates.',
  'football-data.org': 'football-data.org only provides results and basic match info.',
};

// eslint-disable-next-line react-refresh/only-export-components
export function sourceLabel(source) {
  return SOURCE_LABELS[source] ?? source ?? 'StatsBomb';
}

/**
 * Decides whether a page can be shown for the selected match.
 * ESPN matches are decided from the selected match itself, so an analysis page
 * never sends an ESPN ID to a StatsBomb endpoint, even while features are loading.
 */
// eslint-disable-next-line react-refresh/only-export-components
export function featureStatus(selected, features, feature) {
  if (!feature) return 'full';
  if (selected?.source === 'espn') {
    if (features?.source === 'espn') return features.features?.[feature] ?? 'unavailable';
    return feature === 'match-overview' ? 'partial' : 'unavailable';
  }
  return features?.features?.[feature] ?? 'full';
}

export default function FeatureGate({ feature, children }) {
  const { selected, features } = useMatch();
  const status = featureStatus(selected, features, feature);

  if (status !== 'unavailable') return children;

  const source = selected?.source === 'espn' ? 'espn' : features?.source;

  return (
    <div style={{
      padding: 64, display: 'flex', flexDirection: 'column',
      alignItems: 'center', gap: 14, textAlign: 'center',
    }}>
      <div style={{
        width: 52, height: 52, borderRadius: 14,
        background: 'rgba(251,191,36,0.08)',
        border: '1px solid rgba(251,191,36,0.20)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--gold)"
          strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M19 11H5a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2z" />
          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
        </svg>
      </div>
      <p style={{ fontWeight: 700, color: 'var(--text)', fontSize: 15, margin: 0 }}>
        Not available for {sourceLabel(source)} matches
      </p>
      <p style={{ color: 'var(--text-dim)', fontSize: 13, maxWidth: 420, margin: 0, lineHeight: 1.6 }}>
        {REASONS[source] ?? 'This data source does not provide the data this analysis needs.'}
      </p>
      <p style={{ color: 'var(--muted)', fontSize: 12, margin: 0 }}>
        Full analysis is available for <strong style={{ color: 'var(--arg)' }}>StatsBomb</strong> matches.
      </p>
      <Link to={matchBasePath(selected)} style={{ color: 'var(--arg)', fontSize: 13, fontWeight: 600, marginTop: 6 }}>
        ← Back to Overview
      </Link>
    </div>
  );
}
