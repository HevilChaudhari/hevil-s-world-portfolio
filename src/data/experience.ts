import { PRESENT, type ExperienceEntry } from '@/types/experience';
import { EXAMPLE_EXPERIENCE } from './examples/exampleExperience';

/**
 * WORK EXPERIENCE
 * ---------------
 * Newest role first. Real facts only: company, title and dates exactly as they
 * were. Optional fields left out show a "To be added" placeholder.
 *
 *   {
 *     id: 'company-role',
 *     company: 'Company name',
 *     role: 'Job title',
 *     employmentType: 'Full-time',
 *     location: 'City, Country',
 *     companyUrl: 'https://...',
 *     start: '2023-06',
 *     end: PRESENT,                 // import { PRESENT } from '@/types/experience'; or '2024-08'
 *     summary: 'One or two sentences.',
 *     responsibilities: ['...'],
 *     contributions: ['...'],
 *     projects: [{ name: 'Internal tool', description: '...', projectSlug: 'chat-application' }],
 *     achievements: ['...'],
 *     technologies: ['TypeScript', 'Jest'],
 *   }
 *
 * The Resume page shows a condensed version of the same entries.
 */
export const EXPERIENCE: readonly ExperienceEntry[] = [
  {
    id: 'bitrix-infotech-unity-developer',
    company: 'Bitrix Infotech',
    role: 'Unity Developer',
    location: 'Surat, India',
    start: '2026-01',
    end: PRESENT,
    contributions: [
      'Architected a virtualized scroll/list rendering system with dynamic item-height caching, cutting active UI-element count by ~85% and memory overhead by 40% while rendering 1,000+ items.',
      'Designed an event-driven, decoupled architecture (event-channel components) with a modular multi-tier service layer (REST API, real-time state service, local database caching), reducing inter-module dependency by 60%+ and improving state-synchronization efficiency by 30%.',
      'Implemented object pooling/factory patterns and asynchronous background fetching/caching pipelines, eliminating GC-driven frame drops and cutting redundant network calls by ~45%.',
      'Built custom Android native plugins (camera, multimedia upload) and an on-demand asset-loading system, reducing startup time and package size by ~35%.',
    ],
    technologies: ['Unity', 'C#', 'REST APIs', 'Android native plugins', 'Object pooling', 'Async/Await'],
  },
  {
    id: 'yaari-games-unity-developer',
    company: 'Yaari Games',
    role: 'Unity Developer',
    location: 'Bengaluru, India (Remote)',
    start: '2025-04',
    end: '2025-12',
    contributions: [
      'Designed a custom, scalable state-machine architecture and reusable component library adopted across multiple projects.',
      'Refactored legacy systems into modular components for a live game.',
      'Shipped gameplay features (bonus levels, daily challenges, spin-wheel rewards) with integrated VFX/SFX for a live game.',
    ],
    technologies: ['Unity', 'C#', 'State machines', 'VFX', 'SFX'],
  },
  {
    id: 'vasundhara-infotech-jr-unity-developer',
    company: 'Vasundhara Infotech',
    role: 'Jr. Unity Developer',
    location: 'Surat, India',
    start: '2024-01',
    end: '2025-03',
    contributions: [
      'Built data-driven, modular gameplay systems using ScriptableObject configs and finite state machines with SOLID principles.',
      'Integrated Firebase services into production games.',
      'Resolved production issues through profiling and debugging and wrote technical documentation.',
    ],
    technologies: ['Unity', 'C#', 'ScriptableObjects', 'Firebase', 'Unity Profiler'],
  },
];

export const getExperience = (example: boolean): readonly ExperienceEntry[] =>
  import.meta.env.DEV && example ? EXAMPLE_EXPERIENCE : EXPERIENCE;

/** Throws on duplicate ids and malformed dates (runs in development). */
export function validateExperience(entries: readonly ExperienceEntry[]): void {
  const seen = new Set<string>();
  for (const e of entries) {
    if (seen.has(e.id)) throw new Error(`Duplicate experience id '${e.id}'.`);
    seen.add(e.id);
    for (const [field, value] of [
      ['start', e.start],
      ['end', e.end],
    ] as const) {
      if (value !== undefined && value !== 'present' && !/^\d{4}(-\d{2})?$/.test(value)) {
        throw new Error(`Experience '${e.id}': ${field} '${value}' must be 'YYYY-MM', 'YYYY' or PRESENT.`);
      }
    }
  }
}

if (import.meta.env.DEV) {
  validateExperience(EXPERIENCE);
  validateExperience(EXAMPLE_EXPERIENCE);
}
