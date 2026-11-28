import type { Profile } from '@/types/profile';

/**
 * DEVELOPMENT-ONLY FIXTURE. A fictional lorem ipsum profile that previews the
 * About and Resume pages filled in (?example on the dev server). None of this
 * is about a real person, and it never ships in production builds. The words
 * in brackets say what belongs in each field.
 */
const LOREM = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.';

export const EXAMPLE_PROFILE: Profile = {
  name: 'Hevil',
  headline: 'Lorem ipsum developer & tester (demo)',
  summary: [`${LOREM} (Professional summary: what you do, what you are good at and what you are looking for.)`, 'Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris.'],
  introduction: [
    `${LOREM} (Introduction in your own voice: who you are and why you build things.)`,
    'Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris. (What visitors will find in this village.)',
    'Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur.',
  ],
  journey: [
    { period: 'Lorem 2021', title: 'Lorem milestone', description: 'Ipsum dolor: what happened and why it mattered.' },
    { period: 'Lorem 2023', title: 'Ipsum milestone', description: 'Sit amet: what changed.' },
    { period: 'Lorem now', title: 'Dolor: where things stand today', description: 'Consectetur adipiscing elit.' },
  ],
  interests: ['Lorem ipsum interest', 'Dolor sit amet interest', 'Consectetur interest', 'Adipiscing interest'],
  skills: [
    { name: 'Lorem languages', skills: ['TypeScript', 'C#', 'SQL', 'Python'] },
    { name: 'Ipsum testing', skills: ['Manual testing', 'Playwright', 'Test planning'] },
    { name: 'Dolor tools', skills: ['Git', 'Unity', 'Figma', 'Blender'] },
  ],
  careerGoals: ['Lorem ipsum: a goal for the next year', 'Dolor sit amet: a longer-term goal'],
  currentlyLearning: [
    { topic: 'Lorem topic', note: 'Ipsum dolor: what and why, in one line.' },
    { topic: 'Sit amet topic', note: 'Consectetur adipiscing elit.' },
    { topic: 'Dolor topic without a note' },
  ],
  education: [
    { institution: 'Lorem University (demo)', qualification: 'Ipsum degree', period: '2019 – 2022', details: ['Dolor sit amet: a relevant module or project', 'Consectetur: a grade or honour'] },
    { institution: 'Dolor Online Academy (demo)', qualification: 'Sit amet certificate', period: '2023' },
  ],
  achievements: [
    { title: 'Lorem achievement', date: '2024-05', description: 'Ipsum dolor: what it was and why it counts.' },
    { title: 'Sit amet award', date: '2023-11', description: 'Consectetur adipiscing elit.' },
  ],
  contact: {
    email: 'hello@example.com',
    github: 'https://github.com/example',
    linkedin: 'https://www.linkedin.com/in/example',
    location: 'Lorem City',
  },
  resumePdf: 'documents/example-resume.pdf',
};
