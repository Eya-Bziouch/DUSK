import { describe, expect, it } from 'vitest';
import { WATER_AFTER } from '../src/companion/brain';
import { candleOf, flowersOf, moodOf, skyOf, waterAt } from '../src/scene/rules';
import { onArch } from '../src/scene/stage';
import { HOUR, MINUTE } from '../shared/time';
import type { Plan, Segment, Session } from '../shared/types';

const T = new Date(2026, 11, 27, 10).getTime();
const session = (segments: [number, number | null][], changes: Partial<Session> = {}): Session => ({
  id: 1, kind: 'stopwatch', plan: null, subjectId: 1, subjectName: 'Databases', subjectColor: '#aa87af', topicId: 1, topicName: 'Indexes',
  status: segments.at(-1)?.[1] === null ? 'running' : 'paused', startedAt: T, endedAt: null, noteId: null,
  segments: segments.map(([start, end]) => ({ start: T + start * MINUTE, end: end === null ? null : T + end * MINUTE }) as Segment), ...changes,
});
const plan = (changes: Partial<Plan> = {}): Plan => ({ targetMs: 25 * MINUTE, breakMs: 5 * MINUTE, baseMs: 0, breakStartedAt: null, rounds: 0, ...changes });
const at = (minutes: number) => T + minutes * MINUTE;
const mood = (active: Session | null, now: number, finished = false, needsRecovery = false) => moodOf({ active, needsRecovery }, finished, now);

describe('mood', () => {
  it('follows the timer', () => {
    expect(mood(null, T)).toBe('idle');
    expect(mood(null, T, true)).toBe('done');
    expect(mood(session([[0, null]]), at(5))).toBe('studying');
    expect(mood(session([[0, 5]]), at(6))).toBe('paused');
    expect(mood(session([[0, null]]), at(5), false, true)).toBe('paused');
  });
  it('rests during a break, and waits when a break or a countdown is over', () => {
    const resting = session([[0, 25]], { kind: 'pomodoro', plan: plan({ breakStartedAt: at(25), rounds: 1 }) });
    expect(mood(resting, at(27))).toBe('break');
    expect(mood(resting, at(31))).toBe('idle');
    const countdown = session([[0, 25]], { kind: 'countdown', plan: plan({ breakMs: 0 }) });
    expect(mood(countdown, at(26))).toBe('idle');
  });
});

describe('water', () => {
  it('comes after 50 minutes, whatever the short pauses', () => {
    expect(waterAt(session([[0, null]]))).toBe(T + WATER_AFTER);
    expect(waterAt(session([[0, 20], [22, null]]))).toBe(at(52));
    expect(waterAt(session([[0, 20], [22, 32], [34, null]]))).toBe(at(54));
  });
  it('starts again after a real break, and not while paused', () => {
    expect(waterAt(session([[0, 40], [50, null]]))).toBe(at(100));
    expect(waterAt(session([[0, 40]]))).toBeNull();
    expect(waterAt(null)).toBeNull();
  });
  it('stays quiet when the focus ends around then', () => {
    expect(waterAt(session([[0, null]], { kind: 'pomodoro', plan: plan({ targetMs: 50 * MINUTE }) }))).toBeNull();
    expect(waterAt(session([[0, null]], { kind: 'countdown', plan: plan({ targetMs: 90 * MINUTE, breakMs: 0 }) }))).toBe(at(50));
  });
});

describe('candle', () => {
  it('shows the time left of a focus or a countdown', () => {
    const focus = session([[0, null]], { kind: 'pomodoro', plan: plan() });
    expect(candleOf(focus, 'studying', T)).toEqual({ left: 1, flame: 'lit' });
    expect(candleOf(focus, 'studying', at(12.5)).left).toBeCloseTo(0.5, 2);
    expect(candleOf(focus, 'studying', at(25)).left).toBe(0);
  });
  it('burns down each hour with the stopwatch, then is replaced', () => {
    const s = session([[0, null]]);
    expect(candleOf(s, 'studying', at(30)).left).toBe(0.5);
    expect(candleOf(s, 'studying', at(59)).left).toBeLessThan(0.03);
    expect(candleOf(s, 'studying', at(60)).left).toBe(1);
  });
  it('is whole and unlit without a session, low when paused, and stops where the session ended', () => {
    expect(candleOf(null, 'idle', T)).toEqual({ left: 1, flame: 'out' });
    expect(candleOf(session([[0, 15]]), 'paused', at(40))).toEqual({ left: 0.75, flame: 'low' });
    expect(candleOf(session([[0, 15]], { endedAt: at(15), status: 'finished' as Session['status'] }), 'done', at(300))).toEqual({ left: 0.75, flame: 'out' });
  });
  it('changes in small steps, so the scene is rarely drawn again', () => {
    const s = session([[0, null]]);
    const seen = new Set(Array.from({ length: 3600 }, (_, i) => candleOf(s, 'studying', T + i * 1000).left));
    expect(seen.size).toBeLessThanOrEqual(200);
  });
});

it('opens one flower for every 25 minutes, up to 8', () => {
  expect([0, 24.9, 25, 50, 199, 200, 900].map((m) => flowersOf(m * MINUTE))).toEqual([0, 0, 1, 2, 7, 8, 8]);
  expect(flowersOf(HOUR)).toBe(2);
});

it('follows the hour outside', () => {
  expect([0, 5, 6, 8, 9, 16, 17, 19, 20, 23].map((h) => skyOf(new Date(2026, 11, 27, h)))).toEqual(['night', 'night', 'dawn', 'dawn', 'day', 'day', 'dusk', 'dusk', 'night', 'night']);
});

it('follows the round part of the window from left to right', () => {
  expect(onArch(0)).toMatchObject({ x: 170, y: 130 });
  expect(onArch(0.5)).toMatchObject({ x: 380, y: 8 });
  expect(onArch(1)).toMatchObject({ x: 590, y: 130 });
  expect(onArch(0.25).x + onArch(0.75).x).toBeCloseTo(760);
  // Out of the arch: to the left, up, and to the right.
  expect([onArch(0).nx, onArch(0.5).ny, onArch(1).nx]).toEqual([-1, -1, 1]);
});
