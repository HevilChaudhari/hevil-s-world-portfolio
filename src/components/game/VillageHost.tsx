import { lazy, Suspense, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { ROUTES } from '@/app/routes';
import { LoadErrorBoundary } from '@/components/layout/LoadErrorBoundary';
import { resilientLoader } from '@/utils/chunkLoader';
import { LoadingScreen } from './LoadingScreen';

// The game (and Phaser) only downloads once the village is actually shown.
const GameCanvas = lazy(resilientLoader(() => import('./GameCanvas').then((m) => ({ default: m.GameCanvas }))));

/**
 * Keeps the village alive across the whole site. It mounts the first time the
 * home route is shown and then stays: on content pages it is hidden (invisible,
 * inert) and the game paused, so going back is instant instead of rebuilding
 * Phaser, the textures and the map (~1.5-3 s on phones). Fixed over the home
 * route's (empty) section, below the transition cover and the site menu.
 */
export function VillageHost() {
  const onVillage = useLocation().pathname === ROUTES.home;
  const [visited, setVisited] = useState(onVillage);
  if (onVillage && !visited) setVisited(true);
  // The browser dropped the game's WebGL context (memory pressure): rebuild it when shown.
  const [lost, setLost] = useState(false);
  const [generation, setGeneration] = useState(0);
  if (lost && onVillage) {
    setLost(false);
    setGeneration((g) => g + 1);
  }
  if (!visited) return null;

  return (
    <div
      className={`fixed inset-0 z-30 overflow-hidden overscroll-none ${onVillage ? '' : 'pointer-events-none invisible'}`}
      aria-hidden={!onVillage}
      inert={!onVillage}
    >
      <LoadErrorBoundary>
        <Suspense fallback={<LoadingScreen progress={0} />}>
          <GameCanvas key={generation} active={onVillage} onContextLost={() => setLost(true)} />
        </Suspense>
      </LoadErrorBoundary>
    </div>
  );
}
