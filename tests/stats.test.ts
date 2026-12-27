import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { migrate } from '../electron/db/migrations';
import { Store } from '../electron/db/store';
import { gardenOf, buckets, clip, compare, durationTicks, heatLevel, hourTotals, monday, streak, sum, totalsByDay, yearWeeks } from '../shared/stats';
import { addDays, HOUR, MINUTE } from '../shared/time';
import type { StudyPiece } from '../shared/types';

const at = (month: number, day: number, h: number, m = 0) => new Date(2026, month - 1, day, h, m).getTime();
const piece = (start: number, minutes: number, subjectId = 1): StudyPiece => ({ sessionId: start, subjectId, start, end: start + minutes * MINUTE });

it('splits time by day and subject, across midnight', () => {
  const totals = totalsByDay([piece(at(12, 26, 23, 30), 60), piece(at(12, 27, 9), 30, 2)]);
  expect([...totals.get('2026-12-26')!]).toEqual([[1, 30 * MINUTE]]);
  expect([...totals.get('2026-12-27')!]).toEqual([[1, 30 * MINUTE], [2, 30 * MINUTE]]);
});

describe('comparison with the previous period', () => {
  // Sunday 27 December 2026, noon. The week began on the 21st.
  const now = at(12, 27, 12);
  it('stops at the same point of the previous period', () => {
    const result = compare(
      [
        piece(at(12, 27, 10), 60),
        piece(at(12, 26, 11, 30), 60), // half of it before noon yesterday
        piece(at(12, 20, 13), 60), // after noon last Sunday: not yet reached
        piece(at(12, 14, 9), 45),
        piece(at(11, 27, 11), 30),
        piece(at(11, 28, 11), 30),
      ],
      now,
    );
    expect(result.day).toEqual({ current: HOUR, previous: 30 * MINUTE });
    expect(result.week).toEqual({ current: 2 * HOUR, previous: 45 * MINUTE });
    expect(result.month).toEqual({ current: 3 * HOUR + 45 * MINUTE, previous: 30 * MINUTE });
  });
  it('compares the 31st with the whole shorter month', () => {
    expect(compare([piece(at(11, 30, 22), 30)], at(12, 31, 8)).month.previous).toBe(30 * MINUTE);
  });
});

describe('streaks', () => {
  const today = '2026-12-27';
  it('stays alive until today is over', () => {
    expect(streak(['2026-12-25', '2026-12-26'], today)).toEqual({ current: 2, longest: 2 });
    expect(streak(['2026-12-25', '2026-12-26', today], today)).toEqual({ current: 3, longest: 3 });
    expect(streak(['2026-12-25'], today)).toEqual({ current: 0, longest: 1 });
  });
  it('finds the longest one, across months and clock changes', () => {
    const march = Array.from({ length: 12 }, (_, i) => addDays('2026-03-24', i));
    expect(streak([...march, today], today)).toEqual({ current: 1, longest: 12 });
    expect(streak([], today)).toEqual({ current: 0, longest: 0 });
  });
});

it('shares time between the hours of the day', () => {
  const hours = hourTotals([piece(at(12, 27, 9, 40), 90), piece(at(12, 20, 23, 50), 20)]);
  expect([hours[9], hours[10], hours[11], hours[23], hours[0]]).toEqual([20, 60, 10, 10, 10].map((m) => m * MINUTE));
  expect(sum(hours)).toBe(110 * MINUTE);
});

it('clips to a period', () => {
  const [p] = clip([piece(at(12, 27, 9), 60), piece(at(12, 26, 9), 60)], at(12, 27, 9, 30), at(12, 28, 0));
  expect(p!.end - p!.start).toBe(30 * MINUTE);
});

describe('bars', () => {
  it('shows days for short periods and weeks for long ones, without losing time', () => {
    const totals = totalsByDay(Array.from({ length: 200 }, (_, i) => piece(at(1, 1 + i, 10), 30)));
    const daily = buckets(totals, '2026-04-01', '2026-06-30');
    expect(daily).toHaveLength(91);
    const weekly = buckets(totals, '2026-01-01', '2026-06-30');
    expect(weekly[0]).toMatchObject({ day: '2026-01-01', days: 4 });
    expect(weekly.slice(1).every((b) => monday(b.day) === b.day)).toBe(true);
    expect(sum(weekly.flatMap((b) => [...b.totals.values()]))).toBe(181 * 30 * MINUTE);
  });
  it('uses round axis steps that cover the longest bar', () => {
    for (const minutes of [0, 1, 7, 45, 61, 130, 500, 1439, 9000, 90000]) {
      const ticks = durationTicks(minutes * MINUTE);
      expect(ticks.at(-1)!).toBeGreaterThanOrEqual(minutes * MINUTE);
      expect(ticks.length).toBeLessThanOrEqual(5);
      expect(ticks.length).toBeGreaterThan(1);
    }
    expect(durationTicks(100 * MINUTE)).toEqual([0, 30, 60, 90, 120].map((m) => m * MINUTE));
  });
});

it('lays out the last year in weeks', () => {
  const weeks = yearWeeks('2026-12-27');
  expect([weeks.length, weeks[0]![0], weeks.at(-1)!.at(-1)]).toEqual([53, '2025-12-22', '2026-12-27']);
  expect([0, 1, HOUR, 3 * HOUR, 9 * HOUR].map(heatLevel)).toEqual([0, 1, 2, 3, 4]);
});

describe('in the database', () => {
  const now = at(12, 27, 12);
  let clock = now;
  const make = () => {
    clock = now;
    const db = new DatabaseSync(':memory:');
    migrate(db);
    const store = new Store(db, () => clock);
    store.createSubject({ name: 'Databases', color: '#AA87AF', weeklyGoalMinutes: null, archived: false });
    return store;
  };
  it('counts the running session until now, and not deleted ones', () => {
    const store = make();
    store.startSession(1, 'x');
    clock += 10 * MINUTE;
    const { id } = store.stopSession();
    store.deleteSession(id);
    store.startSession(1, 'y');
    clock += 5 * MINUTE;
    expect(store.getStudyTime().map((p) => p.end - p.start)).toEqual([5 * MINUTE]);
  });
  it('keeps habits and their days', () => {
    const store = make();
    store.saveHabit(null, ' Read ');
    const [habit] = store.listHabits();
    store.setHabitDay(habit!.id, '2026-12-26', true);
    store.setHabitDay(habit!.id, '2026-12-26', true);
    store.setHabitDay(habit!.id, '2026-12-27', true);
    store.setHabitDay(habit!.id, '2026-12-27', false);
    store.saveHabit(habit!.id, 'Read 10 pages');
    expect(store.listHabits()).toEqual([{ id: habit!.id, name: 'Read 10 pages', days: ['2026-12-26'] }]);
    expect(() => store.setHabitDay(habit!.id, '2026-12-28', true)).toThrow(/not come yet/);
    expect(() => store.saveHabit(null, '')).toThrow(/name/);
    store.deleteHabit(habit!.id);
    expect(store.listHabits()).toEqual([]);
    store.restoreHabit(habit!.id);
    expect(store.listHabits()[0]!.days).toHaveLength(1);
  });
});

describe('garden', () => {
  it('has a plot for every day of the month, and only study days have a flower', () => {
    const garden = gardenOf(totalsByDay([piece(at(12, 1, 9), 60), piece(at(12, 1, 15), 60), piece(at(12, 27, 9), 300), piece(at(11, 30, 9), 60)]), '2026-12-27');
    expect(garden).toHaveLength(31);
    expect(garden.filter((p) => p.ms > 0).map((p) => [p.day, p.size])).toEqual([['2026-12-01', 0.5], ['2026-12-27', 1]]);
  });
  it('knows short months', () => {
    expect(gardenOf(new Map(), '2028-02-10')).toHaveLength(29);
  });
});
