import { describe, expect, it } from 'vitest';
import { NPCS } from '@/data/npcs';
import { ACTIVE_VILLAGERS, ALL_AMBIENT_FISHERS, ALL_AMBIENT_PLAY_GROUPS, ALL_AMBIENT_ROAMERS, AMBIENT_PLAY_GROUPS, AMBIENT_ROAMERS } from './ambientVillagers';
import { DAY_PHASES } from './timeOfDay';
import { FISHER_SCHEDULE, PHASE_GREETINGS, PHASE_LINES, PHASE_ROAMING, PLAY_GROUP_SCHEDULE, ROAMER_HAUNTS, ROAMER_SCHEDULE, isOut, phaseLines } from './villageSchedule';

const roamerIds = ALL_AMBIENT_ROAMERS.map((r) => r.id);
const fisherIds = ALL_AMBIENT_FISHERS.map((f) => f.id);
const groupIds = ALL_AMBIENT_PLAY_GROUPS.map((g) => g.id);

describe('village schedule', () => {
  it('has exactly one schedule per roamer, angler and play group', () => {
    expect(Object.keys(ROAMER_SCHEDULE).sort()).toEqual([...roamerIds].sort());
    expect(Object.keys(FISHER_SCHEDULE).sort()).toEqual([...fisherIds].sort());
    expect(Object.keys(PLAY_GROUP_SCHEDULE).sort()).toEqual([...groupIds].sort());
  });

  it('gives everyone at least one phase out, and only real phases', () => {
    for (const schedule of [...Object.values(ROAMER_SCHEDULE), ...Object.values(FISHER_SCHEDULE), ...Object.values(PLAY_GROUP_SCHEDULE)]) {
      expect(schedule.length).toBeGreaterThan(0);
      for (const phase of schedule) expect(DAY_PHASES).toContain(phase);
    }
  });

  it('never leaves the village empty, and the afternoon is the busiest', () => {
    const outIn = (phase: (typeof DAY_PHASES)[number]) => roamerIds.filter((id) => isOut(ROAMER_SCHEDULE[id], phase)).length;
    for (const phase of DAY_PHASES) expect(outIn(phase), phase).toBeGreaterThanOrEqual(3);
    for (const phase of DAY_PHASES) expect(outIn('afternoon')).toBeGreaterThanOrEqual(outIn(phase));
    // Night owls really are only out late; kids are home at night.
    expect(isOut(ROAMER_SCHEDULE.stargazer, 'afternoon')).toBe(false);
    expect(isOut(ROAMER_SCHEDULE.watchman, 'night')).toBe(true);
    for (const id of groupIds) expect(isOut(PLAY_GROUP_SCHEDULE[id], 'night')).toBe(false);
    for (const r of ALL_AMBIENT_ROAMERS) if (r.kid) expect(isOut(ROAMER_SCHEDULE[r.id], 'night'), r.id).toBe(false);
  });

  it('keeps the active crowd small, with Mayank, his prank targets and someone out in every phase', () => {
    const known = new Set([...roamerIds, ...fisherIds, ...groupIds]);
    for (const id of ACTIVE_VILLAGERS) expect(known.has(id), id).toBe(true);
    const people = AMBIENT_ROAMERS.length + ALL_AMBIENT_FISHERS.filter((f) => ACTIVE_VILLAGERS.has(f.id)).length + AMBIENT_PLAY_GROUPS.reduce((n, g) => n + g.kids.length, 0);
    expect(people).toBeLessThanOrEqual(15);
    // Hari and Tara share the pond jetty.
    expect(ACTIVE_VILLAGERS.has('pond-fisher') && ACTIVE_VILLAGERS.has('fisher-kid')).toBe(false);
    expect(AMBIENT_ROAMERS.map((r) => r.id)).toContain('mayank');
    expect(AMBIENT_PLAY_GROUPS.map((g) => g.id)).toContain('home-garden');
    for (const phase of DAY_PHASES) expect(AMBIENT_ROAMERS.some((r) => isOut(ROAMER_SCHEDULE[r.id], phase)), phase).toBe(true);
  });

  it('only gives phase lines and haunts to villagers that exist', () => {
    const known = new Set<string>([...roamerIds, ...fisherIds, ...Object.keys(NPCS)]);
    for (const id of Object.keys(PHASE_LINES)) expect(known.has(id), id).toBe(true);
    for (const id of Object.keys(ROAMER_HAUNTS)) expect(roamerIds).toContain(id);
  });

  it('haunts and phase lines only apply when the villager is out', () => {
    for (const [id, byPhase] of Object.entries(ROAMER_HAUNTS)) {
      for (const phase of Object.keys(byPhase)) expect(isOut(ROAMER_SCHEDULE[id], phase as (typeof DAY_PHASES)[number]), `${id} ${phase}`).toBe(true);
    }
    for (const [id, byPhase] of Object.entries(PHASE_LINES)) {
      const schedule = ROAMER_SCHEDULE[id] ?? FISHER_SCHEDULE[id];
      if (!schedule) continue; // named villagers are always there
      for (const phase of Object.keys(byPhase)) expect(isOut(schedule, phase as (typeof DAY_PHASES)[number]), `${id} ${phase}`).toBe(true);
    }
  });

  it('mixes a villager’s own phase lines with the phase greetings', () => {
    expect(phaseLines('stargazer', 'night')).toEqual(expect.arrayContaining([...(PHASE_LINES.stargazer.night ?? []), ...PHASE_GREETINGS.night]));
    expect(phaseLines('nobody', 'afternoon')).toEqual([]);
    for (const phase of DAY_PHASES) expect(PHASE_ROAMING[phase].sitFactor).toBeGreaterThan(0);
  });
});
