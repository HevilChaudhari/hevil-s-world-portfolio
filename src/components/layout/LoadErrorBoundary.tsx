import { Component, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
  /** "Back to village" action; omitted where the village itself failed. */
  onBackToVillage?: () => void;
  /**
   * Clears a failure when it changes (the route). Not a React `key`: remounting
   * would also remount the Suspense boundary inside, which then shows its
   * fallback instead of keeping the previous page during navigation.
   */
  resetKey?: string;
}

interface State {
  failed: boolean;
  resetKey?: string;
}

/**
 * Catches a lazy chunk that could not be loaded even after the retry and the
 * one automatic reload (utils/chunkLoader.ts), so the visitor gets a message
 * instead of a blank screen. Try again reloads: browsers remember a failed
 * module download, so retrying in place would fail again.
 */
export class LoadErrorBoundary extends Component<Props, State> {
  state: State = { failed: false, resetKey: this.props.resetKey };

  static getDerivedStateFromError(): Partial<State> {
    return { failed: true };
  }

  static getDerivedStateFromProps(props: Props, state: State): Partial<State> | null {
    return props.resetKey === state.resetKey ? null : { failed: false, resetKey: props.resetKey };
  }

  componentDidCatch(error: unknown): void {
    console.warn('[load] could not load part of the site', error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    const { onBackToVillage } = this.props;
    return (
      <div role="alert" className="flex h-full min-h-[60dvh] flex-1 flex-col items-center justify-center gap-4 bg-night p-6 text-center text-parchment">
        <p className="font-pixel text-base font-bold tracking-wider">Couldn&apos;t load this part of the village.</p>
        <p className="max-w-sm text-sm text-parchment/80">Check your connection and try again.</p>
        <div className="flex flex-wrap justify-center gap-3">
          <button type="button" onClick={() => window.location.reload()} className="bg-wheat px-4 py-2 text-sm text-soil-dark pixel-button">
            Try again
          </button>
          {onBackToVillage && (
            <button type="button" onClick={onBackToVillage} className="bg-parchment px-4 py-2 text-sm text-soil-dark pixel-button">
              Back to village
            </button>
          )}
        </div>
      </div>
    );
  }
}
