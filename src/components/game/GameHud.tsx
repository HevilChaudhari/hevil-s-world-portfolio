import { useCallback, useEffect, useRef, useState } from 'react';
import { BUILDINGS, type BuildingId } from '@/data/buildings';
import type { PageId } from '@/data/pages';
import { EventBus } from '@/game/systems/EventBus';
import type { InteractionFocus, InteractionTriggered } from '@/game/interactions/types';
import { isGameplayMode, type CameraMode } from '@/game/camera/cameraMode';
import { WAYFINDING } from '@/game/world/wayfinding';
import { useMenu } from '@/components/navigation/menuContext';
import { useGameEvent } from '@/hooks/useGameEvent';
import { useSiteNavigation } from '@/hooks/useSiteNavigation';
import { ControlsHint } from './ControlsHint';
import { GameTopBar, type GuideStatus } from './GameTopBar';
import { NavHint } from './NavHint';
import { WhereToPanel } from './WhereToPanel';
import { DebugTimeButton } from './DebugTimeButton';
import { InteractionPrompt } from './InteractionPrompt';
import { DialogueBox } from './dialogue/DialogueBox';

/** The "Finding your way" card shows once per page load, when the opening reveal ends. */
let navHintShown = false;

interface ActiveDialogue extends InteractionTriggered {
  /** Increments per interaction so re-talking to the same villager restarts the dialogue. */
  seq: number;
}

/**
 * React layer drawn over the game canvas: top bar (title, Focus on player, menu),
 * controls legend (keyboard only), interaction prompt and dialogue window. During the
 * opening intro only the Esc-to-menu shortcut is active. Freezes player input while a dialogue or the site menu
 * is open, and opens the menu on Esc (the in-game pause / menu key).
 */
export function GameHud({ touch = false, mode }: { touch?: boolean; mode: CameraMode }) {
  const playing = isGameplayMode(mode);
  const { openPage, travelTo } = useSiteNavigation();
  const menu = useMenu();
  const [focus, setFocus] = useState<InteractionFocus | null>(null);
  const [active, setActive] = useState<ActiveDialogue | null>(null);
  const [whereTo, setWhereTo] = useState(false);
  const [guide, setGuide] = useState<GuideStatus>(null);
  const [hint, setHint] = useState(false);

  // The reveal just finished: show the "Finding your way" card (once per page load).
  const prevMode = useRef(mode);
  useEffect(() => {
    if (prevMode.current === 'revealing' && playing && !navHintShown) {
      navHintShown = true;
      setHint(true);
    }
    prevMode.current = mode;
  }, [mode, playing]);
  const closeHint = useCallback(() => setHint(false), []);

  useGameEvent('guide-changed', ({ building, arrived }) => {
    if (building) setGuide({ building, arrived: false });
    else setGuide((prev) => (arrived && prev ? { building: prev.building, arrived: true } : null));
  });
  useEffect(() => {
    if (!guide?.arrived) return;
    const id = window.setTimeout(() => setGuide(null), WAYFINDING.arrivedNoticeMs);
    return () => window.clearTimeout(id);
  }, [guide]);

  const closeWhereTo = useCallback(() => setWhereTo(false), []);
  const showTheWay = useCallback((building: BuildingId) => {
    setWhereTo(false);
    setHint(false);
    // Look at the player again (if the camera was dragged away) so the trail is in view.
    EventBus.emit('ui-camera-focus', null);
    EventBus.emit('ui-guide-to', { building });
  }, []);
  const travel = useCallback(
    (building: BuildingId) => {
      setWhereTo(false);
      setHint(false);
      travelTo(building);
    },
    [travelTo],
  );
  const stopGuide = useCallback(() => EventBus.emit('ui-guide-to', { building: null }), []);

  useGameEvent('interaction-focus', setFocus);
  useGameEvent('interaction-triggered', (trigger) => setActive((prev) => ({ ...trigger, seq: (prev?.seq ?? 0) + 1 })));
  // Buildings: the game plays the walk-in animation, then the main page opens directly.
  useGameEvent('building-entered', ({ building, x, y }) => openPage(BUILDINGS[building].pages[0], { x, y }));

  const isDialogueOpen = active !== null;
  const isLocked = isDialogueOpen || menu.isOpen || whereTo;
  useEffect(() => {
    EventBus.emit('ui-modal-changed', { open: isLocked });
  }, [isLocked]);

  // Esc with nothing open: open the site menu. (Open dialogues/menus handle Esc themselves.)
  useEffect(() => {
    if (isLocked) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.repeat) return;
      event.preventDefault();
      menu.open();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isLocked, menu]);

  const close = useCallback(() => setActive(null), []);
  // Return to the door/villager the visitor used when they come back.
  const returnX = active?.x;
  const returnY = active?.y;
  const handleOpenPage = useCallback(
    (page: PageId) => openPage(page, returnX !== undefined && returnY !== undefined ? { x: returnX, y: returnY } : undefined),
    [returnX, returnY, openPage],
  );

  return (
    <div className="pointer-events-none absolute inset-0">
      {/* The legend gives way to the prompt so they never overlap on small screens. */}
      {playing && (
        <GameTopBar
          mode={mode}
          touch={touch}
          onWhereTo={() => {
            setHint(false);
            setWhereTo(true);
          }}
          guide={guide}
          onStopGuide={stopGuide}
        />
      )}
      {playing && hint && !isLocked && <NavHint touch={touch} onClose={closeHint} />}
      <WhereToPanel open={playing && whereTo} onClose={closeWhereTo} onGuide={showTheWay} onTravel={travel} />
      {/* Dev builds only: compiled out of production. */}
      {import.meta.env.DEV && playing && <DebugTimeButton />}
      {playing && !isLocked && !focus && !touch && <ControlsHint />}
      {playing && !isLocked && focus && <InteractionPrompt focus={focus} touch={touch} />}
      {/* Polite live region: announces what can be interacted with to screen readers. */}
      <p className="sr-only" aria-live="polite">
        {playing && focus && !isLocked ? `${focus.label}. ${touch ? 'Tap Use.' : 'Press E.'}` : ''}
      </p>
      {active && (
        <DialogueBox
          key={active.seq}
          dialogueId={active.dialogue}
          portrait={active.portrait}
          onClose={close}
          onOpenPage={handleOpenPage}
        />
      )}
    </div>
  );
}
