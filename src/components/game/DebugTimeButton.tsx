import { useState } from 'react';
import { DAY_PHASES, type DayPhase } from '@/game/world/timeOfDay';
import { EventBus } from '@/game/systems/EventBus';
import { useGameEvent } from '@/hooks/useGameEvent';

/** Auto (the visitor's clock), then each phase in turn. */
const CHOICES: readonly (DayPhase | null)[] = [null, ...DAY_PHASES];
const label = (p: DayPhase) => p[0].toUpperCase() + p.slice(1);

/**
 * DEV ONLY: cycles the time of day (auto → morning → afternoon → evening →
 * night → auto) to check the lighting and villager schedules at any hour.
 * Rendered only under `import.meta.env.DEV`, so it never ships.
 */
export function DebugTimeButton() {
  const [choice, setChoice] = useState(0);
  const [phase, setPhase] = useState<DayPhase | null>(null);
  useGameEvent('day-phase', setPhase);

  const next = () => {
    const i = (choice + 1) % CHOICES.length;
    setChoice(i);
    EventBus.emit('ui-debug-time', { phase: CHOICES[i] });
  };
  const pinned = CHOICES[choice];

  return (
    <button
      type="button"
      onClick={next}
      title="Debug: change the time of day"
      className="pointer-events-auto absolute left-2 top-[5.5rem] border-2 border-dashed border-wheat bg-night/80 px-2 py-1 font-pixel text-[11px] text-wheat sm:left-3"
    >
      DEV time: {pinned ? label(pinned) : `Auto${phase ? `, ${label(phase)}` : ''}`}
    </button>
  );
}
