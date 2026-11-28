import { useMemo, useState } from 'react';
import { PageLayout } from '@/components/layout/PageLayout';
import { ContentChecklist } from '@/components/projects/ContentChecklist';
import { ProjectCard } from '@/components/projects/ProjectCard';
import { CATEGORY_LABELS, PROJECTS, getProjects } from '@/data/projects';
import { ExampleDataToggle } from '@/components/content/ExampleDataToggle';
import { useExampleContent } from '@/hooks/useExampleContent';
import type { ProjectCategory } from '@/types/project';
import { missingProjectFields } from '@/utils/contentStatus';

type Filter = ProjectCategory | 'all';

export default function ProjectsPage() {
  const [filter, setFilter] = useState<Filter>('all');
  const example = useExampleContent();
  const projects = getProjects(example);

  // Only offer categories that actually have projects.
  const categories = useMemo(() => [...new Set(projects.map((p) => p.category))], [projects]);
  const visible = filter === 'all' ? projects : projects.filter((p) => p.category === filter);

  const incomplete = import.meta.env.DEV && !example
    ? PROJECTS.map((p) => ({ title: p.title, missing: missingProjectFields(p).length })).filter((p) => p.missing > 0)
    : [];

  return (
    <PageLayout pageId="projects">
      {import.meta.env.DEV && (
        <>
          <ExampleDataToggle active={example} />
          {!example && <ContentChecklist title="Content status" noun="project" missing={incomplete.map((p) => `${p.title}: ${p.missing} fields missing`)} file="src/data/projects.ts" />}
        </>
      )}

      <div role="group" aria-label="Filter projects by category" className="mb-6 flex flex-wrap gap-2">
        {(['all', ...categories] as Filter[]).map((c) => (
          <button
            key={c}
            type="button"
            aria-pressed={filter === c}
            onClick={() => setFilter(c)}
            className={`px-3 py-1 text-sm pixel-button ${filter === c ? 'bg-wheat' : 'bg-white hover:bg-parchment'}`}
          >
            {c === 'all' ? 'All projects' : CATEGORY_LABELS[c]}
          </button>
        ))}
      </div>

      <p className="sr-only" aria-live="polite">
        Showing {visible.length} project{visible.length === 1 ? '' : 's'}
      </p>
      <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((project) => (
          <li key={project.slug}>
            <ProjectCard project={project} />
          </li>
        ))}
      </ul>
    </PageLayout>
  );
}
