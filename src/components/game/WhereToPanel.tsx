import { useEffect, useRef } from 'react';
import { BUILDINGS, type BuildingId } from '@/data/buildings';
import { getPage } from '@/data/pages';

const BUILDING_ORDER = Object.keys(BUILDINGS) as BuildingId[];

interface WhereToPanelProps {
  open: boolean;
  onClose: () => void;
  /** Draw a trail to the building's door and let the visitor walk. */
  onGuide: (building: BuildingId) => void;
  /** Fast travel to the building's door. */
  onTravel: (building: BuildingId) => void;
}

/**
 * "Where to?": every building with what's inside, and two ways to get there:
 * a trail to walk along, or instant travel to its door. Native modal <dialog>
 * (focus trap, Esc); GameHud locks game input while it is open.
 */
export function WhereToPanel({ open, onClose, onGuide, onTravel }: WhereToPanelProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="where-to-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose(); // backdrop click
      }}
      className="pointer-events-auto m-auto max-h-[90dvh] w-[min(40rem,calc(100vw-1.5rem))] overflow-y-auto bg-parchment p-0 text-soil-dark pixel-border backdrop:bg-night/60"
    >
      <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b-4 border-soil-dark bg-grass-dark px-4 py-3 text-parchment">
        <h2 id="where-to-title" className="font-pixel text-base font-bold sm:text-lg">
          Where to?
        </h2>
        <button type="button" onClick={onClose} className="bg-parchment px-3 py-1 text-sm text-soil-dark pixel-button hover:bg-wheat">
          Close
        </button>
      </div>
      <p className="px-4 pt-3 text-sm">
        <strong>Show the way</strong> draws a path to walk along. <strong>Travel</strong> takes you straight to the door.
      </p>
      <ul className="grid gap-2 p-4">
        {BUILDING_ORDER.map((id) => {
          const building = BUILDINGS[id];
          const summary = getPage(building.pages[0]).summary;
          return (
            <li key={id} className="flex flex-wrap items-center gap-x-3 gap-y-2 bg-white/60 px-3 py-2.5 pixel-border">
              <div className="min-w-0 flex-1 basis-56">
                <h3 className="font-pixel text-sm font-bold">{building.name}</h3>
                <p className="text-xs text-soil">{summary}</p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => onGuide(id)}
                  className="bg-meadow px-3 py-1.5 text-xs text-soil-dark pixel-button hover:bg-wheat"
                  aria-label={`Show the way to the ${building.name}`}
                >
                  Show the way
                </button>
                <button
                  type="button"
                  onClick={() => onTravel(id)}
                  className="bg-wheat px-3 py-1.5 text-xs text-soil-dark pixel-button hover:bg-parchment"
                  aria-label={`Travel to the ${building.name}`}
                >
                  Travel
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </dialog>
  );
}
