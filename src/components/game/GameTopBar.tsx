import { useEffect, useState } from 'react';
import { BUILDINGS, type BuildingId } from '@/data/buildings';
import type { CameraMode } from '@/game/camera/cameraMode';
import { EventBus } from '@/game/systems/EventBus';
import { useMenu } from '@/components/navigation/menuContext';

const TOUCH_TIP_MS = 7000;

/** What the "Show the way" trail is doing, for the status chip. */
export type GuideStatus = { building: BuildingId; arrived: boolean } | null;

interface GameTopBarProps {
  mode: CameraMode;
  touch: boolean;
  onWhereTo: () => void;
  guide: GuideStatus;
  onStopGuide: () => void;
}

/**
 * Minimal in-game bar (the site header is hidden on the village): the title,
 * "Focus on player" while the camera has been moved by hand, "Where to?", the
 * menu, and a chip while a trail leads somewhere ("Heading to ...").
 */
export function GameTopBar({ mode, touch, onWhereTo, guide, onStopGuide }: GameTopBarProps) {
  const menu = useMenu();
  const away = mode === 'panned' || mode === 'focusing';
  const [tip, setTip] = useState(true);

  // Touch screens: briefly explain how to look around.
  useEffect(() => {
    const id = window.setTimeout(() => setTip(false), TOUCH_TIP_MS);
    return () => window.clearTimeout(id);
  }, []);

  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-2 p-2 pl-[max(0.5rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))] sm:p-3">
      <p className="animate-panel-in bg-night/70 px-2.5 py-1 font-pixel text-xs font-bold tracking-wider text-parchment pixel-border sm:text-sm">
        HEVIL&apos;S WORLD
      </p>

      {guide && (
        <p
          role="status"
          // One line even on phones (the badges leave room for one line): the extra words only show on wider screens.
          className="pointer-events-auto absolute left-1/2 top-14 flex -translate-x-1/2 animate-panel-in items-center gap-3 whitespace-nowrap bg-night/85 px-3 py-1.5 text-xs text-parchment pixel-border sm:text-sm"
        >
          {guide.arrived ? (
            <span>
              You&apos;re at the <strong className="text-wheat">{BUILDINGS[guide.building].name}</strong>
              <span className="hidden sm:inline">. {touch ? 'Tap Use' : 'Press E'} to go in.</span>
            </span>
          ) : (
            <>
              <span>
                Heading to <strong className="text-wheat">{BUILDINGS[guide.building].name}</strong>
                <span className="hidden sm:inline">: follow the dots</span>
              </span>
              <button type="button" onClick={onStopGuide} className="bg-parchment px-2 py-0.5 text-xs text-soil-dark pixel-button hover:bg-wheat">
                Stop
              </button>
            </>
          )}
        </p>
      )}

      {tip && touch && !away && !guide && (
        <p className="absolute left-1/2 top-14 -translate-x-1/2 animate-panel-in whitespace-nowrap bg-night/75 px-3 py-1 text-xs text-parchment pixel-border">
          Drag to look around · pinch to zoom
        </p>
      )}

      <div className="flex items-start gap-3">
        {away && (
          <button
            type="button"
            onClick={() => EventBus.emit('ui-camera-focus', null)}
            disabled={mode === 'focusing'}
            className="pointer-events-auto flex animate-panel-in items-center gap-2 bg-wheat px-3 py-1.5 text-xs text-soil-dark pixel-button hover:bg-parchment disabled:opacity-70 sm:text-sm"
          >
            <CrosshairIcon />
            Focus on player
          </button>
        )}
        <button
          type="button"
          onClick={onWhereTo}
          aria-haspopup="dialog"
          className="pointer-events-auto flex items-center gap-2 bg-wheat px-3 py-1.5 text-xs text-soil-dark pixel-button hover:bg-parchment sm:text-sm"
        >
          <PinIcon />
          Where to?
        </button>
        <button
          type="button"
          onClick={menu.open}
          aria-haspopup="dialog"
          aria-expanded={menu.isOpen}
          className="pointer-events-auto flex items-center gap-2 bg-parchment px-3 py-1.5 text-xs text-soil-dark pixel-button hover:bg-wheat sm:text-sm"
        >
          <span aria-hidden="true" className="flex flex-col gap-[3px]">
            <span className="block h-[3px] w-4 bg-soil-dark" />
            <span className="block h-[3px] w-4 bg-soil-dark" />
            <span className="block h-[3px] w-4 bg-soil-dark" />
          </span>
          Menu
        </button>
      </div>
    </div>
  );
}

/** Pixel map pin. */
function PinIcon() {
  return (
    <svg aria-hidden="true" width="12" height="14" viewBox="0 0 6 7" shapeRendering="crispEdges" className="fill-soil-dark">
      <rect x="1" y="0" width="4" height="1" />
      <rect x="0" y="1" width="6" height="3" />
      <rect x="1" y="4" width="4" height="1" />
      <rect x="2" y="5" width="2" height="2" />
      <rect x="2" y="2" width="2" height="1" className="fill-wheat" />
    </svg>
  );
}

/** Pixel crosshair. */
function CrosshairIcon() {
  return (
    <svg aria-hidden="true" width="14" height="14" viewBox="0 0 7 7" shapeRendering="crispEdges" className="fill-soil-dark">
      <rect x="3" y="0" width="1" height="2" />
      <rect x="3" y="5" width="1" height="2" />
      <rect x="0" y="3" width="2" height="1" />
      <rect x="5" y="3" width="2" height="1" />
      <rect x="3" y="3" width="1" height="1" />
    </svg>
  );
}
