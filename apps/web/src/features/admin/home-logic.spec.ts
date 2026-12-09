import type { AdminCourseListItem } from '@univerwin/contracts/types';
import { describe, expect, it } from 'vitest';
import {
  activeTile,
  completionLabel,
  isFirstLaunch,
  percentText,
  ratioText,
  statusFromParam,
  tabPath,
} from './home-logic';

const course = (extra: Partial<AdminCourseListItem> = {}): AdminCourseListItem => ({
  id: 'c',
  title: 'Python',
  status: 'published',
  coverUrl: null,
  updatedAt: '2026-12-01T00:00:00Z',
  enrolled: 3,
  active7d: 2,
  completed: 1,
  completionRate: 33,
  avgScore: 83,
  ...extra,
});

describe('admin home logic', () => {
  it.each([
    ['draft', 'draft'],
    ['published', 'published'],
    ['archived', 'archived'],
    ['deleted', null],
    ['', null],
    [null, null],
  ])('status param %s → %s', (param, status) => {
    expect(statusFromParam(param)).toBe(status);
  });

  it.each([
    [null, '/admin'],
    ['draft', '/admin?status=draft'],
  ] as const)('tab path for %s', (status, path) => {
    expect(tabPath(status)).toBe(path);
  });

  it.each([
    [2, 3, '2 / 3'],
    [0, 1, '0 / 1'],
    [0, 0, '–'],
  ])('small numbers show counts: %s of %s → %s', (part, total, text) => {
    expect(ratioText(part, total)).toBe(text);
  });

  it('percent or a dash', () => {
    expect(percentText(83)).toBe('83 %');
    expect(percentText(null)).toBe('–');
  });

  it('active tile shows the count and the share', () => {
    expect(activeTile({ learners: 3, active7d: 2, avgCompletion: 61, avgScore: 80 })).toEqual({
      value: '2 / 3',
      hint: '67 % · une activité vidéo ou quiz',
    });
    expect(
      activeTile({ learners: 0, active7d: 0, avgCompletion: null, avgScore: null }).value,
    ).toBe('–');
  });

  it('completion label keeps the count next to the rate', () => {
    expect(completionLabel(course())).toBe('1 / 3 terminées');
  });

  it('first launch = no filter and no course', () => {
    expect(isFirstLaunch(null, 0)).toBe(true);
    expect(isFirstLaunch('draft', 0)).toBe(false);
    expect(isFirstLaunch(null, 1)).toBe(false);
  });
});
