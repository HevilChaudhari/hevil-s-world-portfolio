import { NOT_APPLICABLE, type Project } from '@/types/project';

/**
 * DEVELOPMENT-ONLY FIXTURES. Fictional "lorem ipsum" projects that show what
 * fully filled project cards and pages look like, so you can see how each
 * field in src/data/projects.ts is presented before writing real content.
 * Reachable on the dev server only (#/projects?example, and their detail
 * pages); production builds never include them (see getProject/getProjects).
 */
const LOREM = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.';
const LOREM_2 = 'Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.';
const LOREM_3 = 'Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur.';

export const EXAMPLE_PROJECT: Project = {
  slug: 'example-project',
  title: 'Lorem Notes (demo)',
  category: 'web',
  icon: 'chat',
  tagline: 'Demo project: a fictional notes app. Every section below is filled with lorem ipsum to show the layout.',
  period: 'Jan 2025 – Mar 2025 (demo)',
  overview: [`${LOREM} (Overview: what the project is, in two or three sentences.)`, LOREM_2],
  problem: [`${LOREM_3} (Problem: who has it and why it matters.)`, LOREM_2],
  objectives: ['Lorem ipsum: first measurable goal', 'Dolor sit amet: second goal', 'Consectetur: a stretch goal'],
  technologies: [
    { name: 'React', purpose: 'Lorem ipsum: user interface' },
    { name: 'Node.js', purpose: 'Dolor sit: REST API' },
    { name: 'PostgreSQL', purpose: 'Amet: storage' },
    { name: 'Playwright', purpose: 'Consectetur: end-to-end tests' },
  ],
  architecture: {
    diagram: {
      kind: 'layers',
      layers: [
        { name: 'Client', components: ['Web app', 'Service worker'] },
        { name: 'API', components: ['Auth', 'Notes', 'Search'] },
        { name: 'Data', components: ['PostgreSQL', 'Object storage'] },
      ],
    },
    description: [`${LOREM} (Architecture: how a request flows through the layers above.)`, LOREM_3],
  },
  features: [
    { title: 'Lorem feature', description: `${LOREM_2} (What it does and why it matters.)` },
    { title: 'Ipsum feature', description: LOREM_3 },
    { title: 'Dolor feature', description: LOREM },
  ],
  implementation: [
    {
      title: 'Lorem implementation detail',
      body: [`${LOREM} (An interesting decision and its trade-offs.)`, LOREM_2],
      code: { language: 'ts', snippet: "export function greet(name: string) {\n  return `Hello, ${name}!`;\n}", caption: 'Lorem ipsum: an optional caption for the snippet.' },
    },
    { title: 'Ipsum implementation detail', body: [LOREM_3] },
  ],
  api: [
    {
      method: 'POST',
      path: '/api/notes',
      summary: 'Lorem ipsum: create a note.',
      auth: 'Bearer token',
      request: '{\n  "title": "Lorem",\n  "body": "Ipsum dolor"\n}',
      response: '{\n  "id": 1,\n  "title": "Lorem"\n}',
      statusCodes: ['201 Created', '400 Validation error', '401 Unauthorized'],
    },
    { method: 'GET', path: '/api/notes/:id', summary: 'Dolor sit: fetch one note.', statusCodes: ['200 OK', '404 Not found'] },
    { method: 'DELETE', path: '/api/notes/:id', summary: 'Amet: delete a note.', auth: 'Bearer token', statusCodes: ['204 No content'] },
  ],
  media: [
    { kind: 'image', src: 'assets/projects/example-project/missing-on-purpose.png', alt: 'Demo screenshot (missing on purpose to show the fallback box)', caption: 'Lorem ipsum: images that fail to load show this labelled box.' },
    { kind: 'video', title: 'Demo video (placeholder id)', youtubeId: 'EXAMPLE_ID', caption: 'Dolor sit: YouTube videos load only when clicked.' },
  ],
  challenges: [
    { challenge: `${LOREM_2} (Something that was hard.)`, solution: `${LOREM_3} (How you solved it.)` },
    { challenge: LOREM, solution: LOREM_2 },
  ],
  learnings: ['Lorem ipsum: something you learned', 'Dolor sit amet: something else', 'Consectetur: what you would do differently'],
  links: { github: 'https://github.com/', demo: NOT_APPLICABLE },
};

/**
 * The demo project plus a few more, so the project list, filters and cards can
 * be previewed. A function (not a constant) so production builds drop it: the
 * bundler keeps top-level object spreads in case they have side effects.
 */
export const exampleProjects = (): readonly Project[] => [
  EXAMPLE_PROJECT,
  {
    ...EXAMPLE_PROJECT,
    slug: 'example-game',
    title: 'Ipsum Quest (demo)',
    category: 'game',
    icon: 'controller',
    tagline: 'Demo project: a fictional pixel-art adventure game, filled with lorem ipsum.',
    period: '2024 (demo)',
    technologies: [
      { name: 'Unity', purpose: 'Lorem ipsum: game engine' },
      { name: 'C#', purpose: 'Dolor sit: gameplay code' },
      { name: 'Aseprite', purpose: 'Amet: pixel art' },
    ],
    api: NOT_APPLICABLE,
    links: { github: 'https://github.com/', demo: 'https://example.com/' },
  },
  {
    ...EXAMPLE_PROJECT,
    slug: 'example-api',
    title: 'Dolor Payments API (demo)',
    category: 'api',
    icon: 'api',
    tagline: 'Demo project: a fictional payments backend, filled with lorem ipsum.',
    period: '2023 – 2024 (demo)',
    technologies: [
      { name: 'Node.js', purpose: 'Lorem ipsum: runtime' },
      { name: 'Express', purpose: 'Dolor: HTTP layer' },
      { name: 'Redis', purpose: 'Sit amet: caching and queues' },
    ],
  },
  {
    ...EXAMPLE_PROJECT,
    slug: 'example-3d',
    title: 'Sit Amet Cinematic (demo)',
    category: '3d',
    icon: 'cube',
    tagline: 'Demo project: a fictional short 3D animation, filled with lorem ipsum.',
    period: '2024 (demo)',
    technologies: [
      { name: 'Blender', purpose: 'Lorem ipsum: modelling and animation' },
      { name: 'Unreal Engine', purpose: 'Dolor sit: rendering' },
    ],
    api: NOT_APPLICABLE,
    links: { github: NOT_APPLICABLE, demo: 'https://example.com/' },
  },
];
