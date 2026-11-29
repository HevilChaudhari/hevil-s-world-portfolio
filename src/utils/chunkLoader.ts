/**
 * Resilient loading of lazy code chunks (pages, the game).
 *
 * A chunk download can fail on a weak mobile connection, or right after a
 * deploy: a phone that still has the old index.html asks for files the new
 * build replaced. Unhandled, React then renders nothing (a blank screen). Here a
 * failed load is retried once, then the page reloads once to pick up the new
 * build; only if that already happened (or the device is offline) does the
 * error reach the error boundary, which offers Try again.
 */

const RELOAD_KEY = 'hevils-world:chunk-reload';
/** A reload this recent means reloading again won't help. */
const RELOAD_WINDOW_MS = 30_000;
const RETRY_DELAY_MS = 700;

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function reloadedRecently(): boolean {
  try {
    const at = Number(sessionStorage.getItem(RELOAD_KEY));
    return Number.isFinite(at) && Date.now() - at < RELOAD_WINDOW_MS;
  } catch {
    return true;
  }
}

/** Reloads the page once to fetch the current build. Returns false when it shouldn't (offline, already tried). */
function reloadOnce(): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
  if (reloadedRecently()) return false;
  try {
    sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}

export interface ResilientLoader<T> {
  /** Load for display: retries, then reloads once (see above). */
  (): Promise<T>;
  /** Quiet background fetch: one attempt, never reloads, never rejects. */
  preload(): Promise<void>;
}

/**
 * Wraps a dynamic import: shares one in-flight load (so preloading and
 * rendering don't download twice), retries once, then reloads once.
 */
export function resilientLoader<T>(load: () => Promise<T>): ResilientLoader<T> {
  let pending: Promise<T> | null = null;
  const attempt = async (): Promise<T> => {
    try {
      return await load();
    } catch {
      await delay(RETRY_DELAY_MS);
      try {
        return await load();
      } catch (error) {
        // The page is reloading: never settle, so nothing flashes an error meanwhile.
        if (reloadOnce()) return new Promise<T>(() => {});
        throw error;
      }
    }
  };
  const loader = () => {
    pending ??= attempt().catch((error: unknown) => {
      pending = null;
      throw error;
    });
    return pending;
  };
  loader.preload = () =>
    (pending ?? load()).then(
      () => undefined,
      () => undefined,
    );
  return loader;
}

/** Runs `task` when the browser is idle (soon after, where requestIdleCallback is missing). */
export function whenIdle(task: () => void): void {
  if ('requestIdleCallback' in window) window.requestIdleCallback(task, { timeout: 3000 });
  else setTimeout(task, 1200);
}

/** The visitor asked to save data (Chrome's Data Saver / "Lite" mode): skip optional downloads. */
export function prefersSavingData(): boolean {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return connection?.saveData === true;
}
