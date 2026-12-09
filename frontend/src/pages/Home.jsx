import { useMemo } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import useFetch from '../hooks/useFetch';
import { fetchFeed } from '../api/matchApi';
import { useMatch } from '../context/MatchContext';
import { matchBasePath, selectionFromFeedItem } from '../utils/matchPath';

const FEATURED = '__featured__';

/* ── Date helpers (dates are kept as YYYYMMDD strings, like the API) ────── */
function toYMD(d) {
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
}
function fromYMD(ymd) {
  return new Date(Number(ymd.slice(0, 4)), Number(ymd.slice(4, 6)) - 1, Number(ymd.slice(6, 8)));
}
function shiftDay(ymd, days) {
  const d = fromYMD(ymd);
  d.setDate(d.getDate() + days);
  return toYMD(d);
}
function dayLabel(ymd) {
  const today = toYMD(new Date());
  if (ymd === today) return 'Today';
  if (ymd === shiftDay(today, -1)) return 'Yesterday';
  if (ymd === shiftDay(today, 1)) return 'Tomorrow';
  return fromYMD(ymd).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}
function kickoffTime(iso) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
function shortDate(iso) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

/* ── Small pieces ───────────────────────────────────────────────────────── */
function SourceText({ item }) {
  if (item.source === 'statsbomb') return <>StatsBomb · full event data</>;
  if (item.statsbomb_id != null) return <>ESPN · <span style={{ color: 'var(--arg)' }}>full analysis via StatsBomb</span></>;
  return <>ESPN</>;
}

function StatusCell({ item, showDate }) {
  if (item.status === 'live') {
    return (
      <span style={{ color: '#f87171', fontWeight: 700 }}>
        <span className="live-dot" />
        {item.status_detail || 'LIVE'}
      </span>
    );
  }
  if (showDate) return <span>{shortDate(item.date)}</span>;
  if (item.status === 'final') return <span>FT</span>;
  return <span>{kickoffTime(item.date)}</span>;
}

function TeamLine({ name, logo, score, showScore, bold }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
      {logo
        ? <img src={logo} alt="" width={18} height={18} loading="lazy" style={{ objectFit: 'contain', flexShrink: 0 }}
            onError={e => { e.currentTarget.style.visibility = 'hidden'; }} />
        : <span style={{ width: 18, flexShrink: 0 }} />}
      <span style={{
        flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
        color: 'var(--text)', fontWeight: bold ? 700 : 500,
      }}>
        {name}
      </span>
      <span style={{ fontWeight: 700, color: 'var(--text)', fontVariantNumeric: 'tabular-nums', minWidth: 16, textAlign: 'right' }}>
        {showScore ? score : ''}
      </span>
    </div>
  );
}

function MatchRow({ item, onOpen, showDate }) {
  const showScore = item.status !== 'scheduled';
  const homeWins = showScore && item.home_score > item.away_score;
  const awayWins = showScore && item.away_score > item.home_score;
  return (
    <button className="match-row" onClick={() => onOpen(item)}>
      <div style={{ width: showDate ? 92 : 52, flexShrink: 0, fontSize: 12, color: 'var(--text-dim)' }}>
        <StatusCell item={item} showDate={showDate} />
      </div>
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3, fontSize: 13 }}>
        <TeamLine name={item.home_team} logo={item.home_logo} score={item.home_score} showScore={showScore} bold={homeWins} />
        <TeamLine name={item.away_team} logo={item.away_logo} score={item.away_score} showScore={showScore} bold={awayWins} />
        <div style={{ fontSize: 10.5, color: 'var(--muted)', paddingLeft: 26 }}>
          <SourceText item={item} />
        </div>
      </div>
    </button>
  );
}

function Group({ title, subtitle, items, onOpen, showDate }) {
  return (
    <section className="card" style={{ padding: 0, overflow: 'hidden' }}>
      <header style={{ padding: '10px 14px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'baseline', gap: 8 }}>
        <h2 style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', margin: 0 }}>{title}</h2>
        {subtitle && <span style={{ fontSize: 11, color: 'var(--muted)' }}>{subtitle}</span>}
        <span style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--muted)' }}>{items.length}</span>
      </header>
      <div>
        {items.map(item => (
          <MatchRow key={`${item.source}:${item.league_id ?? ''}:${item.match_id}`} item={item} onOpen={onOpen} showDate={showDate} />
        ))}
      </div>
    </section>
  );
}

/* ── Page ───────────────────────────────────────────────────────────────── */
export default function Home() {
  const [params, setParams] = useSearchParams();
  const today = toYMD(new Date());
  const date = /^\d{8}$/.test(params.get('date') ?? '') ? params.get('date') : today;
  const competition = params.get('comp') ?? 'all';

  const { data, error, loading, retry } = useFetch(fetchFeed, date);
  const { setSelected } = useMatch();
  const navigate = useNavigate();

  function update(next) {
    const merged = { date, comp: competition, ...next };
    const p = {};
    if (merged.date !== today) p.date = merged.date;
    if (merged.comp !== 'all') p.comp = merged.comp;
    setParams(p);
  }

  function openMatch(item) {
    const selection = selectionFromFeedItem(item);
    setSelected(selection);
    navigate(matchBasePath(selection));
  }

  const matches = useMemo(() => data?.matches ?? [], [data]);
  const featured = data?.featured ?? [];

  const competitions = useMemo(() => [...new Set(matches.map(m => m.competition))], [matches]);

  const groups = useMemo(() => {
    const byComp = new Map();
    for (const m of matches) {
      if (competition !== 'all' && competition !== m.competition) continue;
      if (!byComp.has(m.competition)) byComp.set(m.competition, []);
      byComp.get(m.competition).push(m);
    }
    return [...byComp.entries()];
  }, [matches, competition]);

  const liveCount = matches.filter(m => m.status === 'live').length;
  const showFeatured = competition === 'all' || competition === FEATURED;
  const showDay = competition !== FEATURED;

  return (
    <div style={{ padding: '28px 16px 56px', maxWidth: 760, margin: '0 auto' }}>
      {/* Header */}
      <header style={{ marginBottom: 20 }}>
        <h1 style={{ fontSize: 24, fontWeight: 800, color: 'var(--text)', letterSpacing: '-0.03em', margin: 0 }}>
          Football Analytics
        </h1>
        <p style={{ color: 'var(--text-dim)', fontSize: 13, margin: '6px 0 0', lineHeight: 1.5 }}>
          Pick a match to open its dashboard. Matches marked <strong style={{ color: 'var(--arg)' }}>full event data</strong> include
          xG, shot maps, pass networks and heatmaps.
        </p>
      </header>

      {/* Filters */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginBottom: 16 }}>
        <div className="day-nav">
          <button onClick={() => update({ date: shiftDay(date, -1) })} aria-label="Previous day">‹</button>
          <label style={{ position: 'relative', cursor: 'pointer' }}>
            <span style={{ fontWeight: 700, color: 'var(--text)', padding: '0 6px' }}>{dayLabel(date)}</span>
            <input
              type="date"
              aria-label="Pick a date"
              value={`${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}`}
              onChange={e => e.target.value && update({ date: e.target.value.replaceAll('-', '') })}
              style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }}
            />
          </label>
          <button onClick={() => update({ date: shiftDay(date, 1) })} aria-label="Next day">›</button>
        </div>
        {date !== today && (
          <button className="pill" onClick={() => update({ date: today })}>Today</button>
        )}
        <select
          className="pill"
          value={competition}
          onChange={e => update({ comp: e.target.value })}
          aria-label="Filter by competition"
          style={{ marginLeft: 'auto', maxWidth: '100%' }}
        >
          <option value="all">All competitions</option>
          <option value={FEATURED}>Featured matches (StatsBomb)</option>
          {competitions.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      {liveCount > 0 && showDay && (
        <p style={{ fontSize: 12, color: '#f87171', fontWeight: 600, margin: '0 0 10px' }}>
          <span className="live-dot" />{liveCount} live now
        </p>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {showFeatured && featured.length > 0 && (
          <Group title="Featured matches" subtitle="full event data" items={featured} onOpen={openMatch} showDate />
        )}

        {showDay && loading && [1, 2, 3].map(i => (
          <div key={i} className="skeleton" style={{ height: 120, borderRadius: 12 }} />
        ))}

        {showDay && error && (
          <div className="card" style={{ padding: 24, textAlign: 'center' }}>
            <p style={{ color: 'var(--text)', fontWeight: 700, margin: 0 }}>Couldn't load matches</p>
            <p style={{ color: 'var(--text-dim)', fontSize: 13, margin: '6px 0 12px' }}>{error}</p>
            <button className="pill" onClick={retry}>Try again</button>
          </div>
        )}

        {showDay && !loading && !error && groups.length === 0 && (
          <div className="card" style={{ padding: 24, textAlign: 'center', color: 'var(--text-dim)', fontSize: 13 }}>
            No matches on {dayLabel(date).toLowerCase() === 'today' ? 'this day' : dayLabel(date)}
            {competition !== 'all' ? ` in ${competition}` : ''}.
          </div>
        )}

        {showDay && !loading && !error && groups.map(([comp, items]) => (
          <Group key={comp} title={comp} items={items} onOpen={openMatch} />
        ))}
      </div>

      <p style={{ marginTop: 24, fontSize: 12, color: 'var(--text-dim)', textAlign: 'center' }}>
        Looking for an older match? <Link to="/archive" style={{ color: 'var(--arg)', fontWeight: 600 }}>Browse the full StatsBomb archive →</Link>
      </p>
    </div>
  );
}
