import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TestCase } from '@/data/testCases';
import { NOT_APPLICABLE } from '@/types/project';
import { missingProjectFields } from './contentStatus';
import { formatDate, formatDateRange } from './formatDate';
import { countByStatus, groupBy } from './testStats';

/** In-memory Web Storage for code that persists settings. */
function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (k) => data.get(k) ?? null,
    key: (i) => [...data.keys()][i] ?? null,
    removeItem: (k) => void data.delete(k),
    setItem: (k, v) => void data.set(k, String(v)),
  };
}

describe('formatDate', () => {
  it('formats year, month and day precision without time-zone shifts', () => {
    expect(formatDate('2024')).toBe('2024');
    expect(formatDate('2024-03')).toBe('Mar 2024');
    expect(formatDate('2024-03-05')).toBe('5 Mar 2024');
    expect(formatDate('2024-01-01')).toBe('1 Jan 2024');
  });

  it('leaves free text alone', () => {
    expect(formatDate('2021 – 2023')).toBe('2021 – 2023');
  });

  it('formats ranges, including ongoing roles', () => {
    expect(formatDateRange('2023-06', 'present')).toBe('Jun 2023 – Present');
    expect(formatDateRange('2023-06', '2023-12')).toBe('Jun 2023 – Dec 2023');
    expect(formatDateRange('2023-06')).toBe('Jun 2023');
    expect(formatDateRange(undefined, 'present')).toBeUndefined();
  });
});

describe('test statistics', () => {
  const t = (id: string, status: TestCase['status'], projectSlug = 'p'): TestCase => ({ id, projectSlug, scenario: id, steps: [], expected: '', status });

  it('counts every status, including zeros', () => {
    expect(countByStatus([t('a', 'pass'), t('b', 'pass'), t('c', 'fail')])).toEqual({ pass: 2, fail: 1, blocked: 0, 'not-run': 0 });
  });

  it('groups in first-seen order', () => {
    const groups = groupBy([t('a', 'pass', 'x'), t('b', 'pass', 'y'), t('c', 'pass', 'x')], (c) => c.projectSlug);
    expect([...groups.keys()]).toEqual(['x', 'y']);
    expect(groups.get('x')?.map((c) => c.id)).toEqual(['a', 'c']);
  });
});

describe('missingProjectFields', () => {
  it('lists every field of a bare project and treats NOT_APPLICABLE as provided', () => {
    const bare = { slug: 's', title: 'T', category: 'web' as const, icon: 'api' as const };
    const missing = missingProjectFields(bare);
    expect(missing).toContain('Overview');
    expect(missing).toContain('API documentation (or NOT_APPLICABLE)');
    expect(missingProjectFields({ ...bare, api: NOT_APPLICABLE })).not.toContain('API documentation (or NOT_APPLICABLE)');
  });
});

describe('village return point (sessionStorage)', () => {
  beforeEach(() => vi.stubGlobal('sessionStorage', memoryStorage()));
  afterEach(() => vi.unstubAllGlobals());

  it('round-trips a building and door position', async () => {
    const { readReturnPoint, saveReturnPoint } = await import('./villageReturn');
    saveReturnPoint({ building: 'castle', x: 584, y: 220 });
    expect(readReturnPoint()).toEqual({ building: 'castle', x: 584, y: 220 });
    saveReturnPoint({ building: 'castle' });
    expect(readReturnPoint()).toEqual({ building: 'castle' });
  });

  it('ignores corrupt or invalid values', async () => {
    const { readReturnPoint } = await import('./villageReturn');
    sessionStorage.setItem('hevils-world:village-return', '{not json');
    expect(readReturnPoint()).toBeNull();
    sessionStorage.setItem('hevils-world:village-return', JSON.stringify({ building: 'castle', x: 'far', y: 10 }));
    expect(readReturnPoint()).toEqual({ building: 'castle' });
    // Saved by the old side-scrolling village (x only): fall back to the door.
    sessionStorage.setItem('hevils-world:village-return', JSON.stringify({ building: 'castle', x: 3016 }));
    expect(readReturnPoint()).toEqual({ building: 'castle' });
  });
});
