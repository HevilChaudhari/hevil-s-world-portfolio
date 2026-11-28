import type { Vlog } from '@/types/vlog';

/**
 * DEVELOPMENT-ONLY FIXTURE. Fictional lorem ipsum videos that preview the
 * Vlogs page (#/vlogs?example on the dev server): every category, with and
 * without dates, durations, thumbnails and project links. No real video
 * links, so the player shows its "To be added" box. Never in production builds.
 */
const LOREM = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.';

export const EXAMPLE_VLOGS: readonly Vlog[] = [
  {
    id: 'example-devlog-1',
    title: 'Lorem devlog #1: first steps (demo)',
    category: 'development-journey',
    description: `${LOREM} (What the video covers, in two or three sentences.)`,
    publishedOn: '2025-02-01',
    duration: '8:42',
    projectSlug: 'example-project',
  },
  { id: 'example-devlog-2', title: 'Lorem devlog #2: ipsum milestone (demo)', category: 'development-journey', description: LOREM, publishedOn: '2025-03-15', duration: '11:05', projectSlug: 'example-game' },
  {
    id: 'example-showcase',
    title: 'Dolor showcase: the finished game (demo)',
    category: 'project-showcase',
    description: `${LOREM} (Which project, and what to look out for.)`,
    publishedOn: '2025-04-02',
    duration: '4:30',
    projectSlug: 'example-game',
  },
  {
    id: 'example-desk-tour',
    title: 'Sit amet: workflow and tools (demo)',
    category: 'behind-the-scenes',
    description: LOREM,
    publishedOn: '2025-01-20',
    thumbnail: { kind: 'image', src: 'assets/examples/vlog-thumb.png', alt: 'Demo thumbnail (missing on purpose)' },
  },
  { id: 'example-tutorial', title: 'Consectetur tutorial: lorem in ten minutes (demo)', category: 'tutorial', description: LOREM, publishedOn: '2024-12-05', duration: '10:12' },
  { id: 'example-tutorial-undated', title: 'Adipiscing tutorial without a date (demo)', category: 'tutorial' },
];
