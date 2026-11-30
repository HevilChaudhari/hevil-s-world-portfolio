/** Routes that are not top-level content pages. Page paths live in src/data/pages.ts. */
export const ROUTES = {
  home: '/',
  projectDetail: '/projects/:slug',
} as const;

export const projectPath = (slug: string) => `/projects/${slug}`;
