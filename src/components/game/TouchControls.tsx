import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import { EventBus } from '@/game/systems/EventBus';
import { RELEASED_BUTTONS, type VirtualButtons } from '@/game/systems/VirtualInput';
import type { InteractionFocus } from '@/game/interactions/types';
import { useGameEvent } from '@/hooks/useGameEvent';

const same = (a: VirtualButtons, b: VirtualButtons) => a.left === b.left && a.right === b.right && a.up === b.up && a.down === b.down;

/** Share of the pad's radius a finger must move from the centre before a direction counts. */
const DEAD_ZONE = 0.3;

/** Directions for a finger at (clientX, clientY) over the pad element (diagonals allowed). */
function directionsAt(el: HTMLElement, clientX: number, clientY: number): VirtualButtons {
  const r = el.getBoundingClientRect();
  const dx = (clientX - (r.left + r.width / 2)) / (r.width / 2);
  const dy = (clientY - (r.top + r.height / 2)) / (r.height / 2);
  return { left: dx < -DEAD_ZONE, right: dx > DEAD_ZONE, up: dy < -DEAD_ZONE, down: dy > DEAD_ZONE };
}

const arrow = (pressed: boolean) =>
  `absolute flex h-11 w-11 items-center justify-center pixel-border text-lg ${pressed ? 'translate-y-0.5 bg-wheat' : 'bg-parchment/85'}`;

/**
 * On-screen controls for touch screens: a direction pad (slide a finger around
 * it, diagonals included) and Use. Movement is sent to the game as
 * `ui-virtual-input` (merged with the keyboard there); Use sends the existing
 * `ui-interact-request`.
 *
 * Everything is released whenever a panel opens, the page loses focus, or the
 * controls unmount, so the player can never keep walking on its own.
 */
export function TouchControls() {
  const [locked, setLocked] = useState(false);
  const [focus, setFocus] = useState<InteractionFocus | null>(null);
  const [pressed, setPressed] = useState<VirtualButtons>(RELEASED_BUTTONS);
  const current = useRef<VirtualButtons>(RELEASED_BUTTONS);
  const padPointer = useRef<number | null>(null);

  useGameEvent('ui-modal-changed', ({ open }) => setLocked(open));
  useGameEvent('interaction-focus', setFocus);

  const send = useCallback((next: VirtualButtons) => {
    if (same(next, current.current)) return;
    current.current = next;
    setPressed(next);
    EventBus.emit('ui-virtual-input', next);
  }, []);

  const releaseAll = useCallback(() => {
    padPointer.current = null;
    send(RELEASED_BUTTONS);
  }, [send]);

  // Opening a dialogue or Where to? hides the controls: let go of everything.
  useEffect(() => {
    if (locked) releaseAll();
  }, [locked, releaseAll]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) releaseAll();
    };
    window.addEventListener('blur', releaseAll);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('blur', releaseAll);
      document.removeEventListener('visibilitychange', onVisibility);
      releaseAll();
    };
  }, [releaseAll]);

  const onPadDown = (e: PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    padPointer.current = e.pointerId;
    send(directionsAt(e.currentTarget, e.clientX, e.clientY));
  };
  const onPadMove = (e: PointerEvent<HTMLDivElement>) => {
    if (padPointer.current !== e.pointerId) return;
    send(directionsAt(e.currentTarget, e.clientX, e.clientY));
  };
  const onPadEnd = (e: PointerEvent<HTMLDivElement>) => {
    if (padPointer.current === e.pointerId) releaseAll();
  };

  if (locked) return null;

  return (
    <div
      className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex select-none items-end justify-between pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] text-soil-dark [-webkit-touch-callout:none]"
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Direction pad. Hidden from assistive tech: Where to? (Travel) is the accessible way around. */}
      <div
        aria-hidden="true"
        className="pointer-events-auto relative h-36 w-36 touch-none"
        onPointerDown={onPadDown}
        onPointerMove={onPadMove}
        onPointerUp={onPadEnd}
        onPointerCancel={onPadEnd}
        onLostPointerCapture={onPadEnd}
      >
        <span className="absolute inset-[30%] rounded-full bg-night/30" />
        <span className={`${arrow(pressed.up)} left-1/2 top-0 -translate-x-1/2`}>▲</span>
        <span className={`${arrow(pressed.down)} bottom-0 left-1/2 -translate-x-1/2`}>▼</span>
        <span className={`${arrow(pressed.left)} left-0 top-1/2 -translate-y-1/2`}>◀</span>
        <span className={`${arrow(pressed.right)} right-0 top-1/2 -translate-y-1/2`}>▶</span>
      </div>

      <div className="pointer-events-auto p-1">
        <button
          type="button"
          onClick={() => EventBus.emit('ui-interact-request', null)}
          disabled={!focus}
          aria-label={focus ? `Use: ${focus.label}` : 'Use (nothing nearby)'}
          className="flex h-16 w-16 touch-manipulation flex-col items-center justify-center bg-meadow/90 font-pixel text-xs font-bold pixel-border enabled:active:translate-y-0.5 enabled:active:bg-wheat disabled:opacity-45"
        >
          <span aria-hidden="true" className="text-lg leading-none">
            ●
          </span>
          Use
        </button>
      </div>
    </div>
  );
}
