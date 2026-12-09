import { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMatch } from '../context/MatchContext';
import { useDebounce } from '../hooks/useDebounce';
import { fetchCompetitions, fetchMatchesList } from '../api/matchApi';
import { matchBasePath } from '../utils/matchPath';

/* ── Helpers ─────────────────────────────────────────────────────────────── */
function groupBy(arr, key) {
  return arr.reduce((acc, item) => {
    const g = item[key] || 'Other';
    if (!acc[g]) acc[g] = [];
    acc[g].push(item);
    return acc;
  }, {});
}

function groupStatsBomb(list) {
  const map = {};
  list.forEach(c => {
    const k = c.competition_name;
    if (!map[k]) map[k] = { ...c, seasons: [] };
    map[k].seasons.push({ season_id: c.season_id, season_name: c.season_name, competition_id: c.competition_id });
  });
  return Object.values(map).sort((a, b) => a.competition_name.localeCompare(b.competition_name));
}

function fmtDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return isNaN(d) ? iso : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function SectionLabel({ children }) {
  return (
    <div style={{ padding: '10px 0 4px', fontSize: 9, fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--muted)' }}>
      {children}
    </div>
  );
}

function DataBadge() {
  return (
    <span style={{ fontSize: 9, fontWeight: 700, letterSpacing: '0.08em', padding: '2px 7px', borderRadius: 4, background: 'rgba(96,165,250,0.12)', color: 'var(--arg)', border: '1px solid rgba(96,165,250,0.22)' }}>FULL DATA</span>
  );
}

function PanelCard({ children, style }) {
  return (
    <div className="card" style={{ padding: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden', ...style }}>
      {children}
    </div>
  );
}

function PanelHeader({ children }) {
  return <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--border)', flexShrink: 0 }}>{children}</div>;
}

function PanelBody({ children }) {
  return <div style={{ flex: 1, overflowY: 'auto', padding: '6px 8px 10px' }}>{children}</div>;
}

function EmptyMsg({ children }) {
  return <div style={{ padding: '40px 20px', textAlign: 'center', color: 'var(--muted)', fontSize: 12 }}>{children}</div>;
}

/* ── StatsBomb tab ───────────────────────────────────────────────────────── */
function StatsBombTab({ onSelect }) {
  const [comps, setComps]               = useState([]);
  const [loading, setLoading]           = useState(true);
  const [searchInput, setSearchInput]   = useState('');
  const [activeComp, setActiveComp]     = useState(() => {
    try { return JSON.parse(sessionStorage.getItem('sb_activeComp') || 'null'); } catch { return null; }
  });
  const [activeSeason, setActiveSeason] = useState(null);
  const [matches, setMatches]           = useState([]);
  const [matchLoading, setMatchLoading] = useState(false);

  const debouncedSearch = useDebounce(searchInput, 250);

  useEffect(() => {
    fetchCompetitions()
      .then(list => { setComps(groupStatsBomb(list)); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!activeSeason) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMatchLoading(true);
    setMatches([]);
    fetchMatchesList(activeSeason.competition_id, activeSeason.season_id)
      .then(list => { setMatches(list); setMatchLoading(false); })
      .catch(() => setMatchLoading(false));
  }, [activeSeason]);

  const filtered = useMemo(() => {
    if (!debouncedSearch.trim()) return comps;
    const q = debouncedSearch.toLowerCase();
    return comps.filter(c => c.competition_name.toLowerCase().includes(q) || c.country_name?.toLowerCase().includes(q));
  }, [comps, debouncedSearch]);

  const groups = useMemo(() => groupBy(filtered, 'country_name'), [filtered]);

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '210px 190px 1fr', gap: 10, height: 580 }}>

      {/* Competition */}
      <PanelCard>
        <PanelHeader>
          <div style={{ position: 'relative' }}>
            <input
              value={searchInput} onChange={e => setSearchInput(e.target.value)}
              placeholder="Search competitions…"
              style={{
                width: '100%', background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border)',
                borderRadius: 7, padding: '7px 10px', color: 'var(--text)', fontSize: 12,
                outline: 'none', fontFamily: 'inherit',
                paddingRight: searchInput.length > 0 ? 28 : 10,
              }}
            />
            {searchInput.length > 0 && (
              <button
                onClick={() => setSearchInput('')}
                aria-label="Clear search"
                style={{
                  position: 'absolute', right: 7, top: '50%', transform: 'translateY(-50%)',
                  background: 'none', border: 'none', cursor: 'pointer',
                  color: 'var(--muted)', fontSize: 14, lineHeight: 1, padding: 2,
                }}
              >×</button>
            )}
          </div>
        </PanelHeader>
        <PanelBody>
          {loading
            ? [1,2,3,4,5].map(i => <div key={i} className="skeleton" style={{ height: 28, marginTop: 6 }} />)
            : Object.entries(groups).map(([country, items]) => (
                <div key={country}>
                  <SectionLabel>{country}</SectionLabel>
                  {items.map(c => {
                    const isActive = activeComp?.competition_name === c.competition_name;
                    return (
                      <button key={c.competition_name} onClick={() => { const next = c; setActiveComp(next); sessionStorage.setItem('sb_activeComp', JSON.stringify(next)); setActiveSeason(null); setMatches([]); }} style={{
                        width: '100%', textAlign: 'left', padding: '7px 9px', borderRadius: 7, border: 'none',
                        cursor: 'pointer', fontSize: 12, fontWeight: 500, transition: 'all 160ms ease',
                        background: isActive ? 'rgba(96,165,250,0.12)' : 'transparent',
                        color: isActive ? 'var(--arg)' : 'var(--text-dim)',
                        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                        fontFamily: 'inherit',
                      }}>
                        <span>{c.competition_name}</span>
                        <span style={{ fontSize: 10, color: 'var(--muted)', background: 'rgba(255,255,255,0.05)', padding: '1px 5px', borderRadius: 4 }}>
                          {c.seasons.length}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ))
          }
        </PanelBody>
      </PanelCard>

      {/* Season */}
      <PanelCard>
        <PanelHeader>
          <div className="label">Season</div>
          {activeComp && <div style={{ fontSize: 12, color: 'var(--text)', fontWeight: 600, marginTop: 2, letterSpacing: '-0.01em' }}>{activeComp.competition_name}</div>}
        </PanelHeader>
        <PanelBody>
          {!activeComp
            ? <EmptyMsg>← Select competition</EmptyMsg>
            : activeComp.seasons
                .sort((a,b) => b.season_name.localeCompare(a.season_name))
                .map(s => {
                  const isActive = activeSeason?.season_id === s.season_id;
                  return (
                    <button key={s.season_id} onClick={() => setActiveSeason(s)} style={{
                      width: '100%', textAlign: 'left', padding: '8px 9px', marginBottom: 3,
                      borderRadius: 7, border: 'none', cursor: 'pointer', fontSize: 12,
                      fontWeight: isActive ? 700 : 500, transition: 'all 160ms ease',
                      background: isActive ? 'rgba(96,165,250,0.12)' : 'transparent',
                      color: isActive ? 'var(--arg)' : 'var(--text-dim)', fontFamily: 'inherit',
                    }}>
                      {s.season_name}
                    </button>
                  );
                })
          }
        </PanelBody>
      </PanelCard>

      {/* Matches */}
      <PanelCard>
        <PanelHeader>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div className="label">Matches</div>
              {matches.length > 0 && <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 1 }}>{matches.length} with full event data</div>}
            </div>
            <DataBadge />
          </div>
        </PanelHeader>
        <PanelBody>
          {matchLoading
            ? [1,2,3].map(i => <div key={i} className="skeleton" style={{ height: 54, marginBottom: 6, borderRadius: 8 }} />)
            : !activeSeason
            ? <EmptyMsg>← Select a season</EmptyMsg>
            : matches.length === 0
            ? <EmptyMsg>No matches found</EmptyMsg>
            : matches.map(m => (
                <button key={m.match_id} onClick={() => onSelect({ ...m, matchId: m.match_id, source: 'statsbomb', competition_name: activeComp.competition_name })}
                  style={{
                    width: '100%', textAlign: 'left', padding: '10px 12px', marginBottom: 5, borderRadius: 8,
                    cursor: 'pointer', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border)',
                    transition: 'all 160ms ease', fontFamily: 'inherit',
                  }}
                  onMouseEnter={e => { e.currentTarget.style.background = 'rgba(96,165,250,0.06)'; e.currentTarget.style.borderColor = 'rgba(96,165,250,0.22)'; }}
                  onMouseLeave={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.03)'; e.currentTarget.style.borderColor = 'var(--border)'; }}
                >
                  <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text)', marginBottom: 4 }}>
                    <span style={{ color: 'var(--arg)' }}>{m.home_team}</span>
                    <span style={{ color: 'var(--muted)', margin: '0 6px', fontVariantNumeric: 'tabular-nums' }}>{m.home_score} – {m.away_score}</span>
                    <span style={{ color: 'var(--fra)' }}>{m.away_team}</span>
                  </div>
                  <div style={{ fontSize: 10, color: 'var(--muted)', display: 'flex', gap: 8 }}>
                    <span>{fmtDate(m.match_date)}</span>
                    {m.stage && <><span>·</span><span>{m.stage}</span></>}
                  </div>
                </button>
              ))
          }
        </PanelBody>
      </PanelCard>
    </div>
  );
}

export default function GameSelector() {
  const { setSelected } = useMatch();
  const navigate = useNavigate();

  function handleSelect(data) {
    setSelected(data);
    navigate(matchBasePath(data));
  }

  return (
    <div style={{ padding: '24px 24px 48px', maxWidth: 1160, margin: '0 auto' }}>
      <div style={{ marginBottom: 22 }}>
        <Link to="/" style={{ fontSize: 12, color: 'var(--arg)', fontWeight: 600 }}>← All matches</Link>
        <h1 style={{ fontSize: 22, fontWeight: 800, color: 'var(--text)', letterSpacing: '-0.03em', margin: '10px 0 4px' }}>
          StatsBomb Archive
        </h1>
        <p style={{ color: 'var(--text-dim)', fontSize: 13 }}>
          <strong style={{ color: 'var(--arg)' }}>3,400+ matches</strong> with full event-level data (xG, passes, heatmaps).
          Pick a competition, a season, then a match.
        </p>
      </div>
      <StatsBombTab onSelect={handleSelect} />
    </div>
  );
}
