import { useEffect, useRef, useState } from 'react';
import type Phaser from 'phaser';
import { createGame } from '@/game/createGame';
import { isGameplayMode, type CameraMode, type IntroAnchor } from '@/game/camera/cameraMode';
import { computeRenderScale } from '@/game/camera/cameraZoom';
import { REGISTRY_KEYS } from '@/game/config/constants';
import { useGameEvent } from '@/hooks/useGameEvent';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { useTouchInput } from '@/hooks/useTouchInput';
import { markIntroPlayed, shouldPlayIntro } from '@/utils/introState';
import { readReturnPoint } from '@/utils/villageReturn';
import { LoadingScreen } from './LoadingScreen';
import { GameHud } from './GameHud';
import { IntroOverlay } from './IntroOverlay';
import { TouchControls } from './TouchControls';

/** Canvas size (canvas px) and CSS scale for a host element. */
function measure(host: HTMLElement) {
  const width = Math.max(1, host.clientWidth);
  const height = Math.max(1, host.clientHeight);
  const scale = computeRenderScale(width, height);
  return { scale, width: Math.ceil(width / scale), height: Math.ceil(height / scale) };
}

/**
 * Hosts the Phaser game inside React. Owns the game's lifecycle (create on mount,
 * destroy on unmount) and keeps the canvas the size of its container (the whole
 * viewport on the home page); the camera does the pixel-perfect zooming. Lays the
 * opening intro, HUD and touch controls over it.
 */
export function GameCanvas() {
  const hostRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Phaser.Game | null>(null);
  const reducedMotion = useReducedMotion();
  const [progress, setProgress] = useState(0);
  const [ready, setReady] = useState(false);
  const [renderScale, setRenderScale] = useState(1);
  const touch = useTouchInput();
  // Decided once per mount, so a StrictMode double mount starts both games the same way.
  const [intro] = useState(shouldPlayIntro);
  const [mode, setMode] = useState<CameraMode>(intro ? 'intro' : 'gameplay');
  const [anchor, setAnchor] = useState<IntroAnchor | null>(null);

  useGameEvent('loading-progress', setProgress);
  useGameEvent('scene-ready', () => setReady(true));
  useGameEvent('intro-anchor', setAnchor);
  useGameEvent('camera-mode', (next) => {
    setMode(next);
    if (next !== 'intro') markIntroPlayed();
  });

  // Create once; destroy on unmount (also handles React StrictMode double-mount).
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const initial = measure(host);
    const game = createGame(host, {
      reducedMotion: getInitialReducedMotion(),
      spawn: readReturnPoint(),
      intro,
      size: { width: initial.width, height: initial.height },
    });
    gameRef.current = game;

    const fit = () => {
      const next = measure(host);
      if (game.scale.width !== next.width || game.scale.height !== next.height) game.scale.resize(next.width, next.height);
      game.scale.setZoom(next.scale);
      setRenderScale(next.scale);
    };
    const observer = new ResizeObserver(fit);
    observer.observe(host);
    game.events.once('ready', fit);

    return () => {
      observer.disconnect();
      game.destroy(true);
      gameRef.current = null;
    };
  }, [intro]);

  // Keep the game informed if the OS setting changes while it runs.
  useEffect(() => {
    gameRef.current?.registry.set(REGISTRY_KEYS.reducedMotion, reducedMotion);
  }, [reducedMotion]);

  const showIntro = ready && (mode === 'intro' || mode === 'revealing');

  return (
    <div className="relative h-full w-full overflow-hidden bg-night">
      <div
        ref={hostRef}
        // touch-none: drags and pinches on the village move the camera, never the page.
        className="game-host absolute inset-0 touch-none"
        role="application"
        aria-label="Hevil's World village game"
      />
      {ready ? (
        <div className="pointer-events-none absolute inset-0">
          <GameHud touch={touch} mode={mode} />
        </div>
      ) : (
        <LoadingScreen progress={progress} />
      )}
      {ready && touch && isGameplayMode(mode) && <TouchControls />}
      {showIntro && <IntroOverlay anchor={anchor} scale={renderScale} leaving={mode === 'revealing'} touch={touch} />}
    </div>
  );
}

function getInitialReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
