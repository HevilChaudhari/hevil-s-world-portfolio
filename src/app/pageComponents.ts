import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import { matchPath } from 'react-router-dom';
import { PAGE_IDS, PAGES, type PageId } from '@/data/pages';
import { prefersSavingData, resilientLoader, whenIdle, type ResilientLoader } from '@/utils/chunkLoader';
import { ROUTES } from './routes';

type Loader = ResilientLoader<{ default: ComponentType }>;

/**
 * Code loader per PageId. Typed as a full Record so adding a page id without a
 * component is a compile error. Each page is its own chunk, so visitors only
 * download what they open (and content pages never load Phaser). Loaders retry
 * and recover from stale deploys (utils/chunkLoader.ts) and can be preloaded.
 */
const PAGE_LOADERS: Record<PageId, Loader> = {
  projects: resilientLoader(() => import('@/pages/Projects/ProjectsPage')),
  architecture: resilientLoader(() => import('@/pages/Architecture/ArchitecturePage')),
  'test-cases': resilientLoader(() => import('@/pages/TestCases/TestCasesPage')),
  vlogs: resilientLoader(() => import('@/pages/Vlogs/VlogsPage')),
  notes: resilientLoader(() => import('@/pages/Notes/NotesPage')),
  about: resilientLoader(() => import('@/pages/About/AboutPage')),
  resume: resilientLoader(() => import('@/pages/Resume/ResumePage')),
  experience: resilientLoader(() => import('@/pages/Experience/ExperiencePage')),
};

/** Routes that aren't content pages. */
export const ROUTE_LOADERS = {
  home: resilientLoader(() => import('@/pages/Home/HomePage')),
  projectDetail: resilientLoader(() => import('@/pages/ProjectDetails/ProjectDetailsPage')),
  notFound: resilientLoader(() => import('@/pages/NotFound/NotFoundPage')),
} satisfies Record<string, Loader>;

const lazyPages = {} as Record<PageId, LazyExoticComponent<ComponentType>>;
for (const id of PAGE_IDS) lazyPages[id] = lazy(PAGE_LOADERS[id]);
export const PAGE_COMPONENTS: Readonly<Record<PageId, LazyExoticComponent<ComponentType>>> = lazyPages;

export const HomePage = lazy(ROUTE_LOADERS.home);
export const ProjectDetailsPage = lazy(ROUTE_LOADERS.projectDetail);
export const NotFoundPage = lazy(ROUTE_LOADERS.notFound);

/** The loader for whatever renders at `path`, if it is a known route. */
function loaderFor(path: string): Loader | null {
  if (path === ROUTES.home) return ROUTE_LOADERS.home;
  const page = PAGE_IDS.find((id) => PAGES[id].available && PAGES[id].path === path);
  if (page) return PAGE_LOADERS[page];
  if (matchPath(ROUTES.projectDetail, path)) return ROUTE_LOADERS.projectDetail;
  return null;
}

/**
 * Downloads the code for `path` before navigating there (resolves when it is
 * ready, never rejects). The visitor is navigating, so this is a display load:
 * a failure retries and may reload the site onto the new build.
 */
export function preloadPath(path: string): Promise<void> {
  const load = loaderFor(path);
  if (!load) return Promise.resolve();
  return load().then(
    () => undefined,
    () => undefined,
  );
}

let preloadedAll = false;
/** Once the village is up: quietly fetch every page's code so opening any of them is instant. */
export function preloadAllPages(): void {
  if (preloadedAll || prefersSavingData()) return;
  preloadedAll = true;
  whenIdle(() => {
    for (const id of PAGE_IDS) if (PAGES[id].available) void PAGE_LOADERS[id].preload();
    void ROUTE_LOADERS.projectDetail.preload();
    void ROUTE_LOADERS.home.preload();
  });
}
