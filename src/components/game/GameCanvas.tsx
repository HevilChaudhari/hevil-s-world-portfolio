import { useEffect, useRef, useState } from 'react';
import type Phaser from 'phaser';
import { createGame } from '@/game/createGame';
import { isGameplayMode, type CameraMode, type IntroAnchor } from '@/game/camera/cameraMode';
import { computeRenderResolution, type DisplayInfo } from '@/game/camera/cameraZoom';
import { REGISTRY_KEYS } from '@/game/config/constants';
import { EventBus } from '@/game/systems/EventBus';
import { preloadAllPages } from '@/app/pageComponents';
import { useGameEvent } from '@/hooks/useGameEvent';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { useTouchInput } from '@/hooks/useTouchInput';
import { markIntroPlayed, shouldPlayIntro } from '@/utils/introState';
import { readReturnPoint } from '@/utils/villageReturn';
import { LoadingScreen } from './LoadingScreen';
import { GameHud } from './GameHud';
import { IntroOverlay } from './IntroOverlay';
import { TouchControls } from './TouchControls';

/**
 * Canvas size (canvas px) for the host element. Touch screens render at a whole
 * fraction of the real device pixels (see computeRenderResolution); `device` is
 * the exact device-pixel size when ResizeObserver reports it.
 */
function measure(host: HTMLElement, touch: boolean, device?: { width: number; height: number } | null) {
  return computeRenderResolution(host.clientWidth, host.clientHeight, window.devicePixelRatio || 1, touch, device);
}

/** Exact device-pixel size of an observed element, where the browser supports it (not Safari). */
function deviceSize(entry: ResizeObserverEntry | undefined): { width: number; height: number } | null {
  const box = entry?.devicePixelContentBoxSize?.[0];
  return box ? { width: box.inlineSize, height: box.blockSize } : null;
}

interface GameCanvasProps {
  /**
   * False while a content page is shown: the game stays alive but paused (no
   * updates, no rendering, keyboard released) and the HUD is unmounted. Turning
   * true again resumes it and puts the player at the return point.
   */
  active?: boolean;
  /** The browser dropped the WebGL context (memory pressure on phones): the host rebuilds the game. */
  onContextLost?: () => void;
}

/**
 * Hosts the Phaser game inside React. Owns the game's lifecycle (create on mount,
 * destroy on unmount) and keeps the canvas the size of its container (the whole
 * viewport); the camera does the pixel-perfect zooming. Lays the opening intro,
 * HUD and touch controls over it. VillageHost keeps it mounted across pages.
 */
export function GameCanvas({ active = true, onContextLost }: GameCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Phaser.Game | null>(null);
  const reducedMotion = useReducedMotion();
  const [progress, setProgress] = useState(0);
  const [ready, setReady] = useState(false);
  const [renderScale, setRenderScale] = useState(1);
  const touch = useTouchInput();
  // Read by the resize handler, which lives for the whole game; refit when it changes (touch laptops).
  const touchRef = useRef(touch);
  const refitRef = useRef<(() => void) | null>(null);
  // Decided once per mount, so a StrictMode double mount starts both games the same way.
  const [intro] = useState(shouldPlayIntro);
  const [mode, setMode] = useState<CameraMode>(intro ? 'intro' : 'gameplay');
  const [anchor, setAnchor] = useState<IntroAnchor | null>(null);

  useGameEvent('loading-progress', setProgress);
  useGameEvent('scene-ready', () => {
    setReady(true);
    // The village is up: fetch the pages' code in the background so opening one is instant.
    preloadAllPages();
  });
  const onContextLostRef = useRef(onContextLost);
  useEffect(() => {
    onContextLostRef.current = onContextLost;
  }, [onContextLost]);
  useGameEvent('intro-anchor', setAnchor);
  useGameEvent('camera-mode', (next) => {
    setMode(next);
    if (next !== 'intro') markIntroPlayed();
  });

  // Create once; destroy on unmount (also handles React StrictMode double-mount).
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const initial = measure(host, touchRef.current);
    const display = (pxPerCss: number): DisplayInfo => ({ pxPerCss, touch: touchRef.current });
    const game = createGame(host, {
      reducedMotion: getInitialReducedMotion(),
      spawn: readReturnPoint(),
      intro,
      size: { width: initial.width, height: initial.height },
      display: display(initial.pxPerCss),
    });
    gameRef.current = game;

    let device: { width: number; height: number } | null = null;
    const fit = () => {
      const next = measure(host, touchRef.current, device);
      // Before the resize: the camera reads it while handling RESIZE.
      game.registry.set(REGISTRY_KEYS.display, display(next.pxPerCss));
      if (game.scale.width !== next.width || game.scale.height !== next.height) game.scale.resize(next.width, next.height);
      game.scale.setZoom(1 / next.pxPerCss);
      setRenderScale(1 / next.pxPerCss);
    };
    refitRef.current = fit;
    const observer = new ResizeObserver((entries) => {
      device = deviceSize(entries[0]);
      fit();
    });
    try {
      // Also fires when only devicePixelRatio changes (browser zoom, moving to another screen).
      observer.observe(host, { box: 'device-pixel-content-box' });
    } catch {
      observer.observe(host);
    }
    game.events.once('ready', fit);
    const contextLost = () => onContextLostRef.current?.();
    game.canvas.addEventListener('webglcontextlost', contextLost);

    return () => {
      // First: destroying the game releases the context on purpose (createGame.ts).
      game.canvas.removeEventListener('webglcontextlost', contextLost);
      refitRef.current = null;
      observer.disconnect();
      game.destroy(true);
      gameRef.current = null;
    };
  }, [intro]);

  useEffect(() => {
    touchRef.current = touch;
    refitRef.current?.();
  }, [touch]);

  // Hidden behind a content page: pause; shown again: resume where the visitor returns.
  const hiddenRef = useRef(false);
  useEffect(() => {
    const game = gameRef.current;
    if (!game) return;
    const keyboard = game.input.keyboard;
    if (!active) {
      hiddenRef.current = true;
      // Stop capturing arrows/Space (they scroll the page) and stop all game work.
      if (keyboard) keyboard.enabled = false;
      game.pause();
      return;
    }
    if (!hiddenRef.current) return;
    hiddenRef.current = false;
    if (keyboard) keyboard.enabled = true;
    game.resume();
    EventBus.emit('ui-village-resume', { spawn: readReturnPoint() });
  }, [active]);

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
      {!ready && <LoadingScreen progress={progress} />}
      {/* HUD, controls and intro only while shown: they listen to keys on window. */}
      {ready && active && (
        <div className="pointer-events-none absolute inset-0">
          <GameHud touch={touch} mode={mode} />
        </div>
      )}
      {ready && active && touch && isGameplayMode(mode) && <TouchControls />}
      {showIntro && active && <IntroOverlay anchor={anchor} scale={renderScale} leaving={mode === 'revealing'} touch={touch} />}
    </div>
  );
}

function getInitialReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
