import { useDocumentTitle } from '@/hooks/useDocumentTitle';

/**
 * The home route. The village itself is drawn by VillageHost (in SiteLayout),
 * which keeps the game alive while content pages are open; this section only
 * holds the full-viewport space and the page heading under it.
 */
export default function HomePage() {
  useDocumentTitle();

  return (
    <section aria-labelledby="home-title" className="relative h-dvh w-full overflow-hidden overscroll-none">
      <h1 id="home-title" className="sr-only">
        Hevil&apos;s World: explore the village
      </h1>
    </section>
  );
}
