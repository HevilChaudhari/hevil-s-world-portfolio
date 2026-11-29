import { useEffect, useState } from 'react';

/** Ignore input for this long after the card appears, so a key already held doesn't close it unread (ms). */
const READ_GRACE_MS = 2500;
/** Closes by itself after this long (ms). */
const AUTO_CLOSE_MS = 16000;

/**
 * "Finding your way": a short card shown once when the opening reveal ends.
 * Not modal: the visitor can start walking straight away. Closes with its
 * button, after a while, or on the first key / tap after a short grace period.
 */
export function NavHint({ touch, onClose }: { touch: boolean; onClose: () => void }) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const grace = window.setTimeout(() => setReady(true), READ_GRACE_MS);
    const auto = window.setTimeout(onClose, AUTO_CLOSE_MS);
    return () => {
      window.clearTimeout(grace);
      window.clearTimeout(auto);
    };
  }, [onClose]);

  useEffect(() => {
    if (!ready) return;
    window.addEventListener('keydown', onClose);
    window.addEventListener('pointerdown', onClose);
    return () => {
      window.removeEventListener('keydown', onClose);
      window.removeEventListener('pointerdown', onClose);
    };
  }, [ready, onClose]);

  const tips = touch
    ? [
        'Each building holds a part of the portfolio. Walk up to a door and tap Use to go in.',
        'Villagers with a gold ! give directions.',
        'Badges at the screen edge point to buildings out of view. Tap one to travel there.',
        'Where to? (top right) lists every building and can show you the way.',
      ]
    : [
        'Each building holds a part of the portfolio. Walk up to a door and press E to go in.',
        'Villagers with a gold ! give directions.',
        'Badges at the screen edge point to buildings out of view. Click one to travel there.',
        'Where to? (top right) lists every building and can show you the way.',
      ];

  return (
    <section
      aria-labelledby="nav-hint-title"
      className="pointer-events-auto absolute left-1/2 top-16 z-10 w-[min(26rem,calc(100%-1.5rem))] -translate-x-1/2 animate-panel-in bg-parchment px-4 py-3 text-soil-dark pixel-border"
    >
      <h2 id="nav-hint-title" className="font-pixel text-sm font-bold">
        Finding your way
      </h2>
      <ul className="mt-2 grid list-disc gap-1 pl-5 text-xs leading-relaxed sm:text-sm">
        {tips.map((tip) => (
          <li key={tip}>{tip}</li>
        ))}
      </ul>
      <button type="button" onClick={onClose} className="mt-3 bg-meadow px-3 py-1.5 text-xs text-soil-dark pixel-button hover:bg-wheat">
        Got it
      </button>
    </section>
  );
}
