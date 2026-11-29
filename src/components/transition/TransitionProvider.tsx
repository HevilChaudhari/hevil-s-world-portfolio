import { useCallback, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { preloadPath } from '@/app/pageComponents';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { TransitionContext, type TransitionApi } from './transitionContext';

const COLS = 16;
const ROWS = 9;
const CELLS = Array.from({ length: COLS * ROWS }, (_, i) => i);
/** Show "Loading…" on the closed cover when the next screen takes longer than this. */
const LABEL_AFTER_MS = 350;
/** Never keep the cover closed longer than this, even if the page hasn't appeared. */
const MAX_WAIT_MS = 10_000;

interface Pending {
  /** Runs while covered (navigate, teleport...). */
  action: () => void;
  /** Resolves when the new screen is on display; the cover opens after it. */
  settle?: () => Promise<void>;
}

const nextPaint = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

/**
 * Pixel-block screen transition between the village and website pages.
 * GSAP is loaded on first use, so it never weighs on the initial page load.
 *
 * Route changes wait under the closed cover until the new route has actually
 * rendered: React Router navigates inside a React transition, which keeps the
 * old screen (the village) on display while a page's code downloads, so opening
 * the cover right away flashed the village before the page appeared.
 */
export function TransitionProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const reducedMotion = useReducedMotion();
  const overlayRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLParagraphElement>(null);
  const busyRef = useRef(false);
  /** Navigation to run when the screen is fully covered; a newer request replaces it. */
  const pendingRef = useRef<Pending | null>(null);
  const midpointPassedRef = useRef(false);

  // Route commits: resolve whoever waits for that path (the transition's cover).
  const waitersRef = useRef(new Map<string, (() => void)[]>());
  const pathnameRef = useRef(pathname);
  useEffect(() => {
    pathnameRef.current = pathname;
    const waiting = waitersRef.current.get(pathname);
    if (!waiting) return;
    waitersRef.current.delete(pathname);
    waiting.forEach((resolve) => resolve());
  }, [pathname]);
  const waitForPath = useCallback(
    (path: string) =>
      new Promise<void>((resolve) => {
        // Already there (e.g. a quick second tap): the route won't change, nothing to wait for.
        if (pathnameRef.current === path) return resolve();
        waitersRef.current.set(path, [...(waitersRef.current.get(path) ?? []), resolve]);
      }),
    [],
  );

  const run = useCallback(
    (midpoint: () => void, settle?: () => Promise<void>) => {
      const overlay = overlayRef.current;
      const grid = gridRef.current;
      if (reducedMotion || !overlay || !grid) {
        midpoint();
        return;
      }
      if (busyRef.current) {
        // A transition is already running: the latest request wins. While the
        // screen is still covering, replace the pending navigation; once it is
        // uncovering, apply this one straight away.
        if (midpointPassedRef.current) midpoint();
        else pendingRef.current = { action: midpoint, settle };
        return;
      }
      busyRef.current = true;
      midpointPassedRef.current = false;
      pendingRef.current = { action: midpoint, settle };
      const reachMidpoint = (): Promise<void> | undefined => {
        if (midpointPassedRef.current) return undefined;
        midpointPassedRef.current = true;
        const next = pendingRef.current;
        pendingRef.current = null;
        // Listen before acting: the action may commit the new route straight away.
        const settled = next?.settle?.();
        next?.action();
        return settled;
      };
      const label = labelRef.current;
      const showLabel = (on: boolean) => label?.classList.toggle('opacity-0', !on);

      void (async () => {
        let labelTimer: ReturnType<typeof setTimeout> | undefined;
        try {
          const { gsap } = await import('gsap');
          const cells = Array.from(grid.children);
          const stagger = { grid: [ROWS, COLS] as [number, number], from: 'center' as const, amount: 0.22 };
          overlay.style.visibility = 'visible';
          await gsap.fromTo(cells, { scale: 0 }, { scale: 1.06, duration: 0.14, ease: 'steps(3)', stagger });
          const settled = reachMidpoint();
          if (settled) {
            // Keep covered until the new screen is really there.
            labelTimer = setTimeout(() => showLabel(true), LABEL_AFTER_MS);
            await Promise.race([settled, new Promise((resolve) => setTimeout(resolve, MAX_WAIT_MS))]);
          }
          // Give the new screen a frame to paint under the cover.
          await nextPaint();
          clearTimeout(labelTimer);
          showLabel(false);
          await gsap.to(cells, { scale: 0, duration: 0.14, ease: 'steps(3)', stagger, delay: 0.06 });
        } catch (error) {
          console.warn('[transition] falling back to instant navigation', error);
        } finally {
          clearTimeout(labelTimer);
          showLabel(false);
          reachMidpoint();
          overlay.style.visibility = 'hidden';
          busyRef.current = false;
        }
      })();
    },
    [reducedMotion],
  );

  const go = useCallback(
    (to: string) => {
      // Same page and nothing in flight: just scroll up. (While a transition is
      // running, still go through run() so this request replaces the pending one.)
      if (to === pathname && !busyRef.current) {
        window.scrollTo({ top: 0 });
        return;
      }
      // Start downloading the page's code now, while the cover closes.
      void preloadPath(to);
      run(
        () => navigate(to),
        () => waitForPath(to),
      );
    },
    [navigate, pathname, run, waitForPath],
  );

  const api = useMemo<TransitionApi>(() => ({ run, go }), [run, go]);

  return (
    <TransitionContext.Provider value={api}>
      {children}
      <div ref={overlayRef} aria-hidden="true" className="invisible fixed inset-0 z-[100]">
        <div ref={gridRef} className="grid h-full w-full" style={{ gridTemplateColumns: `repeat(${COLS}, 1fr)`, gridTemplateRows: `repeat(${ROWS}, 1fr)` }}>
          {CELLS.map((i) => (
            <div key={i} className="scale-0 bg-night" />
          ))}
        </div>
        <p
          ref={labelRef}
          className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 text-center font-pixel text-sm tracking-widest text-parchment opacity-0 transition-opacity duration-200 motion-reduce:transition-none"
        >
          Loading…
        </p>
      </div>
    </TransitionContext.Provider>
  );
}
