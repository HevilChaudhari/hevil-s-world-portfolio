import { lazy, Suspense } from 'react';
import { LoadingScreen } from '@/components/game/LoadingScreen';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

// The game (and Phaser) only downloads when the village is actually shown.
const GameCanvas = lazy(() => import('@/components/game/GameCanvas').then((m) => ({ default: m.GameCanvas })));

/** The village fills the whole viewport (the site header is hidden here; the game has its own menu button). */
export default function HomePage() {
  useDocumentTitle();

  return (
    <section aria-labelledby="home-title" className="relative h-dvh w-full overflow-hidden overscroll-none">
      <h1 id="home-title" className="sr-only">
        Hevil&apos;s World: explore the village
      </h1>
      <div className="absolute inset-0">
        <Suspense fallback={<LoadingScreen progress={0} />}>
          <GameCanvas />
        </Suspense>
      </div>
    </section>
  );
}
