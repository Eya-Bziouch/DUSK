import { describe, expect, it } from 'vitest';
import { cutGap, dayKey, elapsed, formatClock, formatDuration, groupByDay, HOUR, MINUTE, splitByDay } from '../shared/time';
import type { Session } from '../shared/types';

const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m).getTime();

const session = (over: Partial<Session>): Session => ({
  id: 1, kind: 'stopwatch', plan: null, subjectId: 1, subjectName: 'Databases', subjectColor: '#AA87AF', topicId: 1, topicName: 'Indexes',
  status: 'finished', startedAt: 0, endedAt: null, segments: [], noteId: null, ...over,
});

describe('elapsed', () => {
  it('adds closed segments and the open one', () => {
    expect(elapsed([{ start: 0, end: 1000 }, { start: 5000, end: null }], 7000)).toBe(3000);
  });
  it('never goes negative when the clock is set back', () => {
    expect(elapsed([{ start: 5000, end: null }], 1000)).toBe(0);
  });
});

describe('cutGap', () => {
  it('splits a running segment around the gap', () => {
    expect(cutGap([{ start: 0, end: null }], { from: 10, to: 20 })).toEqual([{ start: 0, end: 10 }, { start: 20, end: null }]);
  });
  it('leaves other segments alone and drops one that is fully inside', () => {
    expect(cutGap([{ start: 0, end: 5 }, { start: 12, end: 15 }, { start: 30, end: 40 }], { from: 10, to: 20 }))
      .toEqual([{ start: 0, end: 5 }, { start: 30, end: 40 }]);
  });
});

describe('splitByDay', () => {
  it('splits a session at midnight', () => {
    const days = splitByDay([{ start: at(27, 23), end: at(28, 1, 30) }], 0);
    expect([...days].map(([k, p]) => [k, p.reduce((s, x) => s + x.to - x.from, 0)])).toEqual([
      ['2026-12-27', HOUR], ['2026-12-28', 90 * MINUTE],
    ]);
  });
  it('handles sessions longer than a day', () => {
    expect(splitByDay([{ start: at(26, 12), end: at(28, 12) }], 0).size).toBe(3);
  });
  it('gives nothing to the next day when ending exactly at midnight', () => {
    expect([...splitByDay([{ start: at(27, 23), end: at(28, 0) }], 0).keys()]).toEqual(['2026-12-27']);
  });
  it('keeps the total across daylight saving changes', () => {
    for (const month of [2, 9]) {
      const start = new Date(2026, month, 1).getTime();
      const end = new Date(2026, month + 1, 1).getTime();
      const total = [...splitByDay([{ start, end }], 0).values()].flat().reduce((s, p) => s + p.to - p.from, 0);
      expect(total).toBe(end - start);
    }
  });
});

describe('groupByDay', () => {
  it('shows a session that crosses midnight on both days', () => {
    const days = groupByDay([session({ startedAt: at(27, 23), segments: [{ start: at(27, 23), end: at(28, 2) }] })], 0);
    expect(days.map((d) => [d.key, d.total, d.entries[0]?.continued])).toEqual([
      ['2026-12-28', 2 * HOUR, true], ['2026-12-27', HOUR, false],
    ]);
  });
});

it('formats times', () => {
  expect(formatClock(3_909_999)).toBe('1:05:09');
  expect(formatClock(1_507_000)).toBe('25:07');
  expect(formatDuration(45_000)).toBe('45s');
  expect(formatDuration(65 * MINUTE)).toBe('1h 05m');
  expect(dayKey(at(3, 0))).toBe('2026-12-03');
});
