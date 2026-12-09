import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { MatchProvider } from './context/MatchContext';
import MatchLayout from './components/MatchLayout';
import ScrollToTop from './components/ScrollToTop';
import ErrorBoundary from './components/ErrorBoundary';
import FeatureGate from './components/FeatureGate';

const MatchOverview    = lazy(() => import('./pages/MatchOverview'));
const XGTimeline       = lazy(() => import('./pages/XGTimeline'));
const ShotAnalysis     = lazy(() => import('./pages/ShotAnalysis'));
const PassNetwork      = lazy(() => import('./pages/PassNetwork'));
const PlayerHeatmaps   = lazy(() => import('./pages/PlayerHeatmaps'));
const TopPerformers    = lazy(() => import('./pages/TopPerformers'));
const DuelsPressure    = lazy(() => import('./pages/DuelsPressure'));
const DefensiveActions = lazy(() => import('./pages/DefensiveActions'));
const SetPieces        = lazy(() => import('./pages/SetPieces'));
const MomentumChart    = lazy(() => import('./pages/MomentumChart'));
const GameSelector     = lazy(() => import('./pages/GameSelector'));
const Home             = lazy(() => import('./pages/Home'));

function PageFallback() {
  return (
    <div style={{ padding: 72, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <svg width="32" height="32" viewBox="0 0 40 40" fill="none" style={{ animation: 'spin 0.9s linear infinite' }}>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
        <circle cx="20" cy="20" r="17" stroke="rgba(96,165,250,0.12)" strokeWidth="3" />
        <path d="M20 3a17 17 0 0 1 17 17" stroke="var(--arg)" strokeWidth="3" strokeLinecap="round" />
      </svg>
    </div>
  );
}

function RouteWithBoundary({ element, feature }) {
  return (
    <ErrorBoundary>
      <Suspense fallback={<PageFallback />}>
        <FeatureGate feature={feature}>
          {element}
        </FeatureGate>
      </Suspense>
    </ErrorBoundary>
  );
}

// The pages of one match. Paths are relative to /match/<source>/<id>.
function MatchPages() {
  return (
    <Routes>
      <Route index                 element={<RouteWithBoundary element={<MatchOverview />}    feature="match-overview" />} />
      <Route path="xg-timeline"   element={<RouteWithBoundary element={<XGTimeline />}       feature="xg-timeline" />} />
      <Route path="shot-analysis" element={<RouteWithBoundary element={<ShotAnalysis />}     feature="shot-analysis" />} />
      <Route path="pass-network"  element={<RouteWithBoundary element={<PassNetwork />}      feature="pass-network" />} />
      <Route path="heatmaps"      element={<RouteWithBoundary element={<PlayerHeatmaps />}   feature="heatmap" />} />
      <Route path="top-stats"     element={<RouteWithBoundary element={<TopPerformers />}    feature="player-stats" />} />
      <Route path="duels"         element={<RouteWithBoundary element={<DuelsPressure />}    feature="pressure" />} />
      <Route path="defensive"     element={<RouteWithBoundary element={<DefensiveActions />} feature="defensive" />} />
      <Route path="set-pieces"    element={<RouteWithBoundary element={<SetPieces />}        feature="set-pieces" />} />
      <Route path="momentum"      element={<RouteWithBoundary element={<MomentumChart />}    feature="momentum" />} />
      <Route path="*"             element={<Navigate to=".." replace />} />
    </Routes>
  );
}

function AppRoutes() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route path="/"        element={<main id="main-content"><RouteWithBoundary element={<Home />} /></main>} />
        <Route path="/archive" element={<main id="main-content"><RouteWithBoundary element={<GameSelector />} /></main>} />
        <Route path="/match/statsbomb/:id/*"     element={<MatchLayout source="statsbomb"><MatchPages /></MatchLayout>} />
        <Route path="/match/espn/:league/:id/*"  element={<MatchLayout source="espn"><MatchPages /></MatchLayout>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <a
        href="#main-content"
        style={{ position: 'absolute', left: '-9999px' }}
        onFocus={e => { e.target.style.left = '0'; }}
        onBlur={e => { e.target.style.left = '-9999px'; }}
      >
        Skip to main content
      </a>
      <MatchProvider>
        <AppRoutes />
      </MatchProvider>
    </BrowserRouter>
  );
}
