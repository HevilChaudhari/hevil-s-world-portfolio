const CONTROLS: { keys: string[]; action: string }[] = [
  { keys: ['A', 'D'], action: 'Move' },
  { keys: ['W', 'Space'], action: 'Jump' },
  { keys: ['E'], action: 'Interact' },
  { keys: ['Drag'], action: 'Explore' },
  { keys: ['Wheel'], action: 'Zoom' },
  { keys: ['Esc'], action: 'Menu' },
];

/**
 * Small keyboard legend over the game. Shown only on devices with a precise
 * pointer (keyboard likely); touch screens get TouchControls instead.
 */
export function ControlsHint() {
  return (
    <div className="pointer-events-none absolute bottom-3 left-3 hidden max-w-[calc(100%-1.5rem)] flex-wrap gap-x-3 gap-y-1 bg-night/75 px-3 py-2 text-xs text-parchment pixel-border [@media(hover:hover)_and_(pointer:fine)]:flex">
      {CONTROLS.map(({ keys, action }) => (
        <span key={action} className="flex items-center gap-1 whitespace-nowrap">
          {keys.map((k) => (
            <kbd key={k} className="bg-parchment px-1.5 font-pixel text-[10px] font-bold text-soil-dark">
              {k}
            </kbd>
          ))}
          <span className="ml-1">{action}</span>
        </span>
      ))}
      <span className="text-parchment/70">(or arrow keys)</span>
    </div>
  );
}
