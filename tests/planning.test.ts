import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import { migrate, MIGRATIONS } from '../electron/db/migrations';
import { Store } from '../electron/db/store';
import { SLEEP_MS, TICK_MS, Timer } from '../electron/timer';
import { addDays, addMonths, dayStart, elapsed, formatRemaining, MINUTE, monthDays } from '../shared/time';
import { phaseOf } from '../shared/timer';
import type { StartOptions, TaskInput, TimerEnd } from '../shared/types';

let now: number;
let store: Store;
let db: DatabaseSync;
let subjectId: number;
let timer: Timer;
let ends: TimerEnd[];
const clock = () => now;

beforeEach(() => {
  now = new Date(2026, 11, 27, 10).getTime();
  db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  migrate(db);
  store = new Store(db, clock);
  subjectId = store.createSubject({ name: 'Databases', color: '#AA87AF', weeklyGoalMinutes: null, archived: false }).id;
  ends = [];
  timer = new Timer(store, clock, (end) => ends.push(end));
});

/** Lets time pass with the regular ticks, like the real app. */
function pass(ms: number): void {
  const until = now + ms;
  while (now < until) {
    now = Math.min(until, now + TICK_MS - 7);
    timer.tick();
  }
}
const phase = () => phaseOf(timer.state().active!, now);
const studied = () => elapsed(timer.state().active!.segments, now);
const POMODORO: StartOptions = { mode: { kind: 'pomodoro', focusMinutes: 25, breakMinutes: 5 } };
const COUNTDOWN: StartOptions = { mode: { kind: 'countdown', minutes: 10 } };

describe('Pomodoro', () => {
  it('ends each focus on time, does not count breaks, and stays one session', () => {
    timer.start(subjectId, 'Indexes', POMODORO);
    pass(24 * MINUTE);
    expect(phase()).toEqual({ name: 'focus', ms: MINUTE });
    pass(3 * MINUTE);
    expect(phase()).toEqual({ name: 'break', ms: 3 * MINUTE });
    expect(studied()).toBe(25 * MINUTE);
    pass(10 * MINUTE);
    expect(phase().name).toBe('breakOver');
    expect(ends).toEqual(['focus', 'break']);
    timer.resume();
    pass(25 * MINUTE + 1);
    expect(phase().name).toBe('break');
    expect(timer.state().active!.plan!.rounds).toBe(2);
    const session = timer.stop();
    expect(elapsed(session.segments, now)).toBe(50 * MINUTE);
    expect(store.listSessions()).toHaveLength(1);
  });

  it('starts a full focus when the break is skipped', () => {
    timer.start(subjectId, 'Indexes', POMODORO);
    pass(26 * MINUTE);
    timer.resume();
    expect(phase()).toEqual({ name: 'focus', ms: 25 * MINUTE });
  });

  it('keeps the remaining time across a pause', () => {
    timer.start(subjectId, 'Indexes', POMODORO);
    pass(10 * MINUTE);
    timer.pause();
    pass(30 * MINUTE);
    expect(phase()).toEqual({ name: 'focus', ms: 15 * MINUTE });
    timer.resume();
    pass(15 * MINUTE + 1);
    expect(phase().name).toBe('break');
    expect(studied()).toBe(25 * MINUTE);
  });

  it.each([true, false])('handles sleep during a focus (keep: %s)', (keep) => {
    timer.start(subjectId, 'Indexes', POMODORO);
    pass(20 * MINUTE);
    now += 60 * MINUTE;
    timer.tick();
    expect(timer.state().gap).not.toBeNull();
    expect(ends).toEqual([]);
    timer.resolveGap(keep);
    expect(phase().name).toBe(keep ? 'breakOver' : 'focus');
    expect(studied()).toBe(keep ? 25 * MINUTE : 20 * MINUTE);
  });

  it('sleep during a break needs no question', () => {
    timer.start(subjectId, 'Indexes', POMODORO);
    pass(26 * MINUTE);
    now += 60 * SLEEP_MS;
    timer.tick();
    expect(timer.state().gap).toBeNull();
    expect(ends).toEqual(['focus', 'break']);
  });

  it('recovers after a crash during a focus and during a break', () => {
    timer.start(subjectId, 'Indexes', POMODORO);
    pass(10 * MINUTE);
    now += 60 * MINUTE;
    timer = new Timer(store, clock);
    expect(timer.state().needsRecovery).toBe(true);
    timer.acceptRecovery();
    expect(phase()).toEqual({ name: 'focus', ms: 15 * MINUTE });
    pass(16 * MINUTE);
    timer = new Timer(store, clock);
    timer.acceptRecovery();
    expect(phase()).toEqual({ name: 'focus', ms: 25 * MINUTE });
    expect(studied()).toBe(25 * MINUTE);
  });
});

describe('countdown', () => {
  it('stops counting exactly at zero and can be extended', () => {
    timer.start(subjectId, 'Exam', COUNTDOWN);
    pass(12 * MINUTE);
    expect(phase()).toEqual({ name: 'timeUp', ms: 0 });
    expect(ends).toEqual(['countdown']);
    expect(() => timer.resume()).toThrow(/time is up/);
    timer.extend(5);
    expect(phase()).toEqual({ name: 'countdown', ms: 5 * MINUTE });
    pass(6 * MINUTE);
    expect(elapsed(timer.stop().segments, now)).toBe(15 * MINUTE);
  });

  it('does not count late time when stopped before the tick noticed', () => {
    timer.start(subjectId, 'Exam', COUNTDOWN);
    pass(10 * MINUTE - 1000);
    now += 3000;
    expect(elapsed(timer.stop().segments, now)).toBe(10 * MINUTE);
  });

  it('refuses unreasonable lengths, and a second timer', () => {
    expect(() => timer.start(subjectId, 'x', { mode: { kind: 'countdown', minutes: 0 } })).toThrow(/between/);
    expect(() => timer.start(subjectId, 'x', { mode: { kind: 'pomodoro', focusMinutes: 25.5, breakMinutes: 5 } })).toThrow(/between/);
    timer.start(subjectId, 'x', COUNTDOWN);
    expect(() => timer.start(subjectId, 'y')).toThrow(/already running/);
  });
});

describe('tasks', () => {
  const task = (title: string, more: Partial<TaskInput> = {}): TaskInput => ({ title, subjectId, status: 'todo', due: null, priority: 'normal', ...more });
  const column = (status: string) => store.listTasks().filter((t) => t.status === status).map((t) => t.title);

  it('orders and moves tasks within and between columns', () => {
    const [a, , c] = ['a', 'b', 'c'].map((t) => store.createTask(task(t)));
    store.moveTask(c!.id, 'todo', 0);
    expect(column('todo')).toEqual(['c', 'a', 'b']);
    store.moveTask(c!.id, 'todo', 1);
    expect(column('todo')).toEqual(['a', 'c', 'b']);
    store.moveTask(a!.id, 'done');
    store.moveTask(c!.id, 'done');
    expect([column('todo'), column('done')]).toEqual([['b'], ['c', 'a']]);
  });

  it('checks names and due dates', () => {
    expect(() => store.createTask(task(' '))).toThrow(/name/);
    expect(() => store.createTask(task('x', { due: '2026-02-30' }))).toThrow(/due date/);
    expect(store.createTask(task(' x ', { due: '2028-02-29' }))).toMatchObject({ title: 'x', due: '2028-02-29' });
  });

  it('links sessions, starts the task, and adds up its time', () => {
    const { id } = store.createTask(task('Exercise 4'));
    timer.start(subjectId, 'Exercise 4', { taskId: id });
    expect(column('doing')).toEqual(['Exercise 4']);
    pass(3 * MINUTE);
    timer.stop();
    expect(store.listTasks()[0]!.studiedMs).toBe(3 * MINUTE);
  });

  it('deletes and restores', () => {
    const { id } = store.createTask(task('x'));
    store.deleteTask(id);
    expect(store.listTasks()).toHaveLength(0);
    expect(() => store.moveTask(id, 'done')).toThrow(/no longer/);
    store.restoreTask(id);
    expect(store.listTasks()).toHaveLength(1);
  });
});

it('keeps one scratchpad', () => {
  expect(store.getScratchpad()).toBeNull();
  store.saveScratchpad('{"a":1}');
  store.saveScratchpad('{"a":2}');
  expect(store.getScratchpad()).toBe('{"a":2}');
  expect(() => store.saveScratchpad('nope')).toThrow();
});

describe('calendar', () => {
  it('shows full weeks starting on Monday', () => {
    const days = monthDays('2026-12');
    expect([days[0], days.at(-1), days.length]).toEqual(['2026-11-30', '2027-01-03', 35]);
    expect(monthDays('2027-02')).toHaveLength(28);
    for (const m of ['2026-03', '2026-08', '2026-10', '2027-01']) {
      const d = monthDays(m);
      expect(new Date(dayStart(d[0]!)).getDay()).toBe(1);
      expect(d.length % 7).toBe(0);
      expect(new Set(d).size).toBe(d.length);
      expect(d).toContain(`${m}-01`);
      expect(d).toContain(addDays(`${addMonths(m, 1)}-01`, -1));
    }
    expect(addMonths('2026-12', 1)).toBe('2027-01');
  });
  it('shows zero only when the time is up', () => {
    expect(formatRemaining(1)).toBe('00:00:01');
    expect(formatRemaining(0)).toBe('00:00:00');
  });
});

it('upgrades older data, including a session that was still open', () => {
  const old = new DatabaseSync(':memory:');
  migrate(old, MIGRATIONS.slice(0, 3));
  old.exec(`
    INSERT INTO subjects (id, name, color, created_at) VALUES (1, 'Databases', '#AA87AF', 1);
    INSERT INTO topics VALUES (1, 1, 'Indexes', 1, 1);
    INSERT INTO sessions (id, subject_id, topic_id, status, started_at, ended_at, last_seen_at)
      VALUES (1, 1, 1, 'finished', 1000, 61000, 61000), (2, 1, 1, 'running', 100000, NULL, 160000);
    INSERT INTO segments (session_id, start_at, end_at) VALUES (1, 1000, 61000), (2, 100000, NULL);
  `);
  migrate(old);
  const upgraded = new Store(old, clock);
  expect(upgraded.listSessions()).toMatchObject([{ id: 1, kind: 'stopwatch', plan: null }]);
  const recovered = new Timer(upgraded, clock);
  expect(recovered.state()).toMatchObject({ needsRecovery: true, active: { id: 2, plan: null } });
  expect(elapsed(recovered.stop().segments, now)).toBe(MINUTE);
});
