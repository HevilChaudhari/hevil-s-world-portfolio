import { PRESENT, type ExperienceEntry } from '@/types/experience';

/**
 * DEVELOPMENT-ONLY FIXTURE. Fictional lorem ipsum roles that preview the
 * Experience and Resume pages (?example on the dev server). Never part of
 * production builds.
 */
const LOREM = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore.';

export const EXAMPLE_EXPERIENCE: readonly ExperienceEntry[] = [
  {
    id: 'example-current',
    company: 'Lorem Company Ltd (demo)',
    role: 'Ipsum Job Title',
    employmentType: 'Full-time',
    location: 'Dolor City',
    start: '2024-03',
    end: PRESENT,
    summary: `${LOREM} (One or two sentences about the team and what the role covers.)`,
    responsibilities: ['Lorem ipsum: a responsibility, starting with a verb', 'Dolor sit amet: another responsibility', 'Consectetur: a third one'],
    contributions: ['Adipiscing: a technical contribution and its effect', 'Sed do eiusmod: another contribution'],
    projects: [
      { name: 'Lorem internal tool', description: 'Ipsum dolor: what it does and your part in it.' },
      { name: 'Demo project with its own page', projectSlug: 'example-project' },
    ],
    achievements: ['Tempor: an achievement you can back up'],
    technologies: ['TypeScript', 'React', 'Playwright'],
  },
  {
    id: 'example-middle',
    company: 'Ipsum Games Studio (demo)',
    role: 'Dolor Developer',
    employmentType: 'Contract',
    location: 'Remote',
    start: '2023-01',
    end: '2024-02',
    summary: LOREM,
    responsibilities: ['Lorem ipsum responsibility', 'Dolor sit amet responsibility'],
    projects: [{ name: 'Demo game with its own page', projectSlug: 'example-game' }],
    technologies: ['Unity', 'C#', 'Blender'],
  },
  {
    id: 'example-previous',
    company: 'Sit Amet Agency (demo)',
    role: 'Lorem Internship',
    employmentType: 'Internship',
    start: '2022-06',
    end: '2022-12',
    responsibilities: ['Consectetur: a responsibility'],
    technologies: ['HTML', 'CSS', 'JavaScript'],
  },
];
