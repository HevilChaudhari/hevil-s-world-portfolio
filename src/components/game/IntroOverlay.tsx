import { useEffect, useRef } from 'react';
import type { IntroAnchor } from '@/game/camera/cameraMode';
import { EventBus } from '@/game/systems/EventBus';

interface IntroOverlayProps {
  /** Where the lit circle is, in canvas px (null until the game reports it). */
  anchor: IntroAnchor | null;
  /** CSS px per canvas px. */
  scale: number;
  /** True once the reveal has started: fade out and stop taking clicks. */
  leaving: boolean;
  touch: boolean;
}

/** Space below the circle needed for the instruction; otherwise it goes above (clear of the title). */
const LABEL_SPACE = 90;

const start = () => EventBus.emit('ui-intro-start', null);

/**
 * Title and "click to enter" over the opening darkness. The darkness and the lit
 * circle are drawn by the game itself (camera/RevealOverlay.ts); this layer only
 * adds text and takes the click/tap/Enter that starts the reveal.
 */
export function IntroOverlay({ anchor, scale, leaving, touch }: IntroOverlayProps) {
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    buttonRef.current?.focus({ preventScroll: true });
  }, []);

  // Enter / Space with nothing else focused also enters (the button handles its own keys).
  useEffect(() => {
    if (leaving) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || (event.key !== 'Enter' && event.key !== ' ')) return;
      if (document.activeElement && document.activeElement !== document.body) return;
      event.preventDefault();
      start();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [leaving]);

  const circle = anchor && { x: anchor.x * scale, y: anchor.y * scale, r: anchor.radius * scale, viewHeight: anchor.viewHeight * scale };
  const above = circle !== null && circle.viewHeight - (circle.y + circle.r) < LABEL_SPACE;
  const labelStyle = circle
    ? above
      ? { left: circle.x, top: circle.y - circle.r - 20, transform: 'translate(-50%, -100%)' }
      : { left: circle.x, top: circle.y + circle.r + 20, transform: 'translate(-50%, 0)' }
    : { left: '50%', top: '60%', transform: 'translate(-50%, -50%)' };

  return (
    <div
      className={`absolute inset-0 z-20 select-none transition-opacity duration-700 motion-reduce:transition-none ${
        leaving ? 'pointer-events-none opacity-0' : 'cursor-pointer opacity-100'
      }`}
      onClick={start}
    >
      <div className="pointer-events-none absolute inset-x-0 top-[9%] flex animate-panel-in flex-col items-center gap-2 px-4 text-center">
        <p className="font-pixel text-[11px] font-bold uppercase tracking-[0.4em] text-wheat/80">An interactive portfolio</p>
        <h2 className="font-pixel text-3xl font-bold tracking-[0.18em] text-parchment [text-shadow:0_3px_0_var(--color-soil-dark)] sm:text-5xl">
          HEVIL&apos;S WORLD
        </h2>
      </div>

      <div className="absolute flex flex-col items-center gap-2" style={labelStyle}>
        {!above && <PixelArrow direction="up" />}
        <button
          ref={buttonRef}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            start();
          }}
          onKeyDown={(e) => {
            // Phaser captures Space (interact) with preventDefault, which would swallow the button's own activation.
            if (e.key === ' ') {
              e.preventDefault();
              start();
            }
          }}
          tabIndex={leaving ? -1 : 0}
          className="animate-panel-in whitespace-nowrap bg-night/60 px-4 py-2 font-pixel text-sm font-bold tracking-[0.25em] text-wheat ring-2 ring-wheat/60 transition-colors hover:bg-wheat hover:text-soil-dark motion-reduce:transition-none sm:text-base"
        >
          {touch ? 'TAP' : 'CLICK'} TO ENTER THE WORLD
        </button>
        {above && <PixelArrow direction="down" />}
      </div>
    </div>
  );
}

/** Small stepped pixel arrow that bobs toward the lit circle. */
function PixelArrow({ direction }: { direction: 'up' | 'down' }) {
  return (
    <svg
      aria-hidden="true"
      width="20"
      height="14"
      viewBox="0 0 10 7"
      shapeRendering="crispEdges"
      className={`fill-wheat motion-safe:animate-bounce ${direction === 'up' ? 'rotate-180' : ''}`}
    >
      <rect x="0" y="0" width="10" height="2" />
      <rect x="2" y="2" width="6" height="2" />
      <rect x="4" y="4" width="2" height="3" />
    </svg>
  );
}
