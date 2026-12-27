import { describe, expect, it } from 'vitest';
import { ACTION_MS, advance, begin, CHOICES, choose, isNight, levelOf, MOODS, react, resume, wake, WATER_AFTER, WATER_TEXT, wakeAt, type Action, type Cue, type World } from '../src/companion/brain';
import { CLIPS, PARTS, poseOf } from '../src/companion/poses';

/** A repeatable source of chance. */
function dice(seed = 1) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}
const world = (changes: Partial<World> = {}): World => ({ mood: 'studying', level: 'calm', waterAt: null, pace: 1, ...changes });

/** Lives through some time, waking only when the brain asks. */
function live(w: World, ms: number, random = dice()) {
  let brain = wake(w, 0, random);
  const seen: { at: number; cue: Cue }[] = [];
  let steps = 0;
  for (let now = wakeAt(brain, w); now <= ms; now = wakeAt(brain, w)) {
    const result = advance(brain, w, now, random);
    brain = result.brain;
    seen.push(...result.cues.map((cue) => ({ at: now, cue })));
    if (++steps > 100_000) throw new Error('It never sleeps.');
  }
  return seen;
}
const actionsOf = (seen: { at: number; cue: Cue }[]) => seen.flatMap(({ at, cue }) => (cue.type === 'action' ? [{ at, action: cue.action }] : []));

describe('companion setting', () => {
  it('is calm only during a session when automatic', () => {
    expect(MOODS.map((m) => levelOf('auto', m))).toEqual(['lively', 'calm', 'calm', 'lively', 'lively']);
  });
  it('keeps an explicit choice', () => {
    expect(MOODS.map((m) => levelOf('lively', m))).toEqual(MOODS.map(() => 'lively'));
    expect(levelOf('calm', 'break')).toBe('calm');
  });
});

describe('behaviour', () => {
  it('reads quietly for 15 to 40 seconds between two actions', () => {
    const actions = actionsOf(live(world(), 3 * 3_600_000));
    expect(actions.length).toBeGreaterThan(200);
    for (let i = 1; i < actions.length; i++) {
      const quiet = actions[i]!.at - actions[i - 1]!.at - ACTION_MS[actions[i - 1]!.action];
      expect(quiet).toBeGreaterThanOrEqual(15_000);
      expect(quiet).toBeLessThanOrEqual(40_000 + 1);
    }
  });

  it.each(MOODS)('never repeats an action, and uses all it knows (%s)', (mood) => {
    const actions = actionsOf(live(world({ mood, level: 'lively' }), 3 * 3_600_000)).map((a) => a.action);
    expect(actions.every((a, i) => a !== actions[i - 1])).toBe(true);
    expect(new Set(actions)).toEqual(new Set(CHOICES[mood]));
  });

  it('does not dance when calm', () => {
    expect(actionsOf(live(world({ mood: 'break' }), 3_600_000)).some((a) => a.action === 'dance')).toBe(false);
  });

  it('blinks every 3 to 7 seconds, sometimes twice, and never during an action', () => {
    const seen = live(world(), 3_600_000);
    const blinks = seen.filter(({ cue }) => cue.type === 'blink');
    expect(blinks.length).toBeGreaterThan(400);
    expect(new Set(blinks.map(({ cue }) => cue.type === 'blink' && cue.twice))).toEqual(new Set([true, false]));
    for (const { at, action } of actionsOf(seen)) expect(blinks.some((b) => b.at > at && b.at < at + ACTION_MS[action])).toBe(false);
  });

  it('gets ready when a session starts, and celebrates however it ends', () => {
    const enter = (from: World['mood'], to: World['mood']) => advance(wake(world({ mood: from }), 0, dice()), world({ mood: to }), 10, dice()).cues;
    expect(enter('idle', 'studying')).toEqual([{ type: 'action', action: 'start' }]);
    expect(enter('studying', 'done')).toEqual([{ type: 'action', action: 'celebrate' }]);
    expect(enter('paused', 'done')).toEqual([{ type: 'action', action: 'celebrate' }]);
    expect(enter('paused', 'studying')).toEqual([]);
    expect(enter('studying', 'break')).toEqual([]);
  });

  it('suggests water once per session, after 50 minutes', () => {
    const w = world({ waterAt: WATER_AFTER });
    const said = live(w, 3 * 3_600_000).filter(({ cue }) => cue.type === 'say');
    expect(said).toHaveLength(1);
    expect(said[0]!.cue).toEqual({ type: 'say', text: WATER_TEXT });
    expect(said[0]!.at).toBeGreaterThanOrEqual(WATER_AFTER);
    expect(said[0]!.at).toBeLessThan(WATER_AFTER + 10_000);
    expect(live(world(), 2 * 3_600_000).some(({ cue }) => cue.type === 'say')).toBe(false);
  });

  it('is allowed to suggest water again in the next session', () => {
    const random = dice();
    let brain = advance({ ...wake(world(), 0, random), reminded: true }, world({ mood: 'break' }), 10, random).brain;
    expect(brain.reminded).toBe(true);
    brain = advance(brain, world({ mood: 'done' }), 20, random).brain;
    expect(brain.reminded).toBe(false);
  });

  it('carries on calmly after the window was hidden', () => {
    const random = dice();
    const later = 5 * 3_600_000;
    const brain = resume(wake(world(), 0, random), world(), later, random);
    expect(advance(brain, world(), later, random).cues).toEqual([]);
    expect(brain.nextAction).toBeGreaterThanOrEqual(later + 15_000);
  });

  it('answers clicks differently each time, and goes back to reading', () => {
    const random = dice();
    let brain = begin(wake(world(), 0, random), 'write', world(), 0, random);
    let last: Action | null = null;
    for (let i = 0; i < 50; i++) {
      const result = react(brain, world(), i * 100, random);
      expect(result.action).not.toBe(last);
      ({ brain, action: last } = result);
    }
    expect(brain.nextAction - brain.busyUntil).toBeGreaterThanOrEqual(15_000);
  });

  it('always finds something to do', () => {
    expect(choose(['look', 'wave'], 'look', () => 0.999_999_9)).toBe('wave');
    expect(choose(['look', 'wave'], null, () => 1)).toBe('wave');
  });

  it('wears the sleeping cap from 23:00', () => {
    expect([22, 23, 0, 4, 5, 12].map((h) => isNight(new Date(2026, 11, 27, h, 30)))).toEqual([false, true, true, true, false, false]);
  });
});

describe('movements', () => {
  it.each(Object.keys(ACTION_MS) as Action[])('%s goes forward in time and leaves its ending to the resting pose', (action) => {
    for (const frames of Object.values(CLIPS[action])) {
      const times = frames.map(([at]) => at);
      expect(times).toEqual([...times].sort((a, b) => a - b));
      expect(Math.min(...times)).toBeGreaterThanOrEqual(0);
      expect(Math.max(...times)).toBeLessThan(1);
    }
  });

  it('wears the headphones or hangs them around the neck, never both', () => {
    for (const mood of MOODS) {
      for (const night of [false, true]) {
        const pose = poseOf(mood, night);
        expect(Object.keys(pose)).toHaveLength(PARTS.length);
        expect(pose.headphones.o + pose['phones-neck'].o).toBe(1);
        expect(pose.cap.o).toBe(night ? 1 : 0);
        if (night) expect(pose.headphones.o).toBe(0);
      }
    }
  });
});
