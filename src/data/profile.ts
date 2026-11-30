import type { Profile } from '@/types/profile';
import { EXAMPLE_PROFILE } from './examples/exampleProfile';

/**
 * PROFILE (About Me + Resume)
 * ---------------------------
 * Real facts only. Every field left out shows a clearly marked "To be added"
 * box on the site. Fill a field in to replace its placeholder.
 *
 *   headline: 'Software developer & QA engineer',
 *   portrait: { kind: 'image', src: 'assets/ui/portrait.png', alt: 'Describe the photo' },
 *   summary: ['Resume summary paragraph.'],
 *   introduction: ['About-page introduction paragraph.'],
 *   journey: [{ period: '2023', title: 'Started X', description: 'What happened.' }],
 *   interests: ['Game development', 'Test automation'],
 *   skills: [{ name: 'Languages', skills: ['TypeScript', 'C#'] }],
 *   careerGoals: ['Goal one'],
 *   currentlyLearning: [{ topic: 'Playwright', note: 'End-to-end testing', link: 'https://...' }],
 *   education: [{ institution: 'University', qualification: 'B.Sc. ...', period: '2020 – 2023', details: ['...'] }],
 *   achievements: [{ title: 'Award', date: '2024-05', description: '...', link: 'https://...' }],
 *   contact: {
 *     email: 'an address you are happy to publish',
 *     github: 'https://github.com/<username>',
 *     linkedin: 'https://www.linkedin.com/in/<profile>',
 *     location: 'City, Country',
 *   },
 *   resumePdf: 'documents/resume.pdf',   // the file goes in public/documents/
 *
 * On the dev server, add ?example to the page URL (e.g. #/about?example) to
 * preview the page filled with fictional data. Never part of production builds.
 */
export const PROFILE: Profile = {
  name: 'Hevil Chaudhari',
  headline: 'Unity Game Developer · C# · Gameplay Systems · Performance Optimization',
  portrait: { kind: 'image', src: 'assets/ui/portrait.jpg', alt: 'Hevil smiling in a snowy pine forest, wearing glasses, a green jacket and a checked scarf' },
  summary: [
    'Unity Game Developer with ~3 years of production experience shipping live 2D/3D games and real-time apps, specializing in modular gameplay architecture, performance optimization, and Android native integration.',
    'Experienced in state-machine and event-driven design, Addressables, object pooling, and data-driven SOLID systems. Authored open-source Unity packages for Addressables scene management, remote content delivery, and hardware-accelerated media compression, and adopted AI-assisted workflows to ship faster. Expanding into Unreal Engine (C++).',
  ],
  journey: [
    { period: '2020 – 2024', title: 'B.E. Information Technology', description: 'L.D. College of Engineering.' },
    { period: 'Jan 2024', title: 'Jr. Unity Developer at Vasundhara Infotech', description: 'Data-driven gameplay systems with ScriptableObject configs and state machines; Firebase in production games.' },
    { period: 'Apr 2025', title: 'Unity Developer at Yaari Games', description: 'A reusable state-machine architecture and component library; gameplay features for a live game.' },
    { period: 'Jan 2026', title: 'Unity Developer at Bitrix Infotech', description: 'Virtualized UI, event-driven architecture, pooling and Android native plugins.' },
  ],
  skills: [
    { name: 'Engines & languages', skills: ['Unity (2D/3D, uGUI, Physics, Timeline, ScriptableObjects)', 'Unreal Engine (Blueprints, C++ fundamentals)', 'C#', 'C++', 'SQL'] },
    { name: 'Gameplay & architecture', skills: ['State machines', 'Event-driven & modular architecture', 'Data-driven design', 'AI behavior trees', 'Pathfinding', 'Design patterns (Factory, Object Pool, Manager)', 'SOLID', 'OOP'] },
    { name: 'Performance & content pipeline', skills: ['Unity Profiler', 'Memory optimization', 'Object pooling', 'Virtualized scrolling', 'Addressables', 'Asset Bundles', 'On-demand loading', 'DOTS basics', 'Async/Await'] },
    { name: 'Native, backend & services', skills: ['Android native plugins (MediaCodec)', 'REST APIs', 'Sockets', 'Client-server architecture', 'Firebase (Analytics, Crashlytics, FCM)'] },
    { name: 'AI-assisted development', skills: ['Claude Code', 'GitHub Copilot', 'Unity MCP', 'Prompt engineering', 'AI-driven prototyping', 'Code generation & review', 'Editor workflow automation'] },
    { name: 'Audio/visual & tools', skills: ['VFX', 'SFX', 'Timeline', 'Cutscenes', 'AR/VR basics', 'Git/GitHub', 'Postman', 'Rider'] },
    { name: 'Spoken languages', skills: ['English (fluent)', 'Gujarati (native)', 'Hindi (fluent)'] },
  ],
  currentlyLearning: [{ topic: 'Unreal Engine (C++)', note: 'Blueprints and C++ fundamentals' }],
  education: [{ institution: 'L.D. College of Engineering', qualification: 'B.E. Information Technology', period: '2020 – 2024', location: 'India' }],
  contact: {
    email: 'hevil.the.official.009@gmail.com',
    github: 'https://github.com/HevilChaudhari',
    linkedin: 'https://www.linkedin.com/in/hevil-chaudhari',
    location: 'India (open to relocation)',
  },
  resumePdf: 'documents/resume.pdf',
};

/** The real profile or, on the dev server with ?example, the fictional preview. */
export const getProfile = (example: boolean): Profile => (import.meta.env.DEV && example ? EXAMPLE_PROFILE : PROFILE);
