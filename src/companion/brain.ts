/**
 * Decides what the penguin does and when. It knows nothing about the drawing, and it only listens: it cannot reach the timer.
 * `advance` is called when something changes, and again at `wakeAt`.
 */

export const MOODS = ['idle', 'studying', 'paused', 'break', 'done'] as const;
export type Mood = (typeof MOODS)[number];
export type Level = 'lively' | 'calm';

/** What the setting means for a mood. The automatic choice is calm while a session is open. */
export function levelOf(choice: 'auto' | Level, mood: Mood): Level {
  if (choice !== 'auto') return choice;
  return mood === 'studying' || mood === 'paused' ? 'calm' : 'lively';
}

/** How long each action lasts. All of them start and end in the resting pose of the mood. */
export const ACTION_MS = {
  look: 3400, wave: 2800, tilt: 3000,
  turnPage: 2000, write: 5600, sip: 4600, stretch: 3600, smile: 2600,
  wonder: 3200,
  waddle: 4400, dance: 4800, snack: 4600,
  offer: 2200,
  start: 1900, celebrate: 3000, yawn: 3800,
  heart: 1900, giggle: 1500, flap: 1500,
} as const;
export type Action = keyof typeof ACTION_MS;

export const CHOICES: Record<Mood, readonly Action[]> = {
  idle: ['look', 'wave', 'tilt'],
  studying: ['turnPage', 'write', 'sip', 'stretch', 'smile'],
  paused: ['wonder', 'look'],
  break: ['waddle', 'dance', 'snack'],
  done: ['offer', 'smile'],
};
export const REACTIONS: readonly Action[] = ['heart', 'giggle', 'flap'];
const TOO_LIVELY: readonly Action[] = ['dance'];

/** Quiet time between two actions, in seconds. */
const GAPS: Record<Level, Record<Mood, readonly [number, number]>> = {
  calm: { idle: [14, 30], studying: [15, 40], paused: [14, 30], break: [10, 22], done: [10, 20] },
  lively: { idle: [6, 14], studying: [10, 22], paused: [8, 18], break: [2, 6], done: [5, 10] },
};
const BLINK = [3, 7] as const;

export const WATER_AFTER = 50 * 60_000;
export const WATER_TEXT = 'Water break?';

export interface World {
  mood: Mood;
  level: Level;
  /** When 50 minutes of study without a break are reached, or null when time is not running. */
  waterAt: number | null;
  /** Shortens the quiet time on the preview page. 1 is normal. */
  pace: number;
}

export type Cue = { type: 'action'; action: Action } | { type: 'blink'; twice: boolean } | { type: 'say'; text: string };

export interface Brain {
  mood: Mood;
  last: Action | null;
  lastReaction: Action | null;
  busyUntil: number;
  nextAction: number;
  nextBlink: number;
  /** The water reminder comes once per session. */
  reminded: boolean;
}

type Random = () => number;
const between = ([min, max]: readonly [number, number], random: Random) => (min + (max - min) * random()) * 1000;

/** Never the same one twice in a row. */
export function choose(from: readonly Action[], last: Action | null, random: Random): Action {
  const options = from.filter((a) => a !== last);
  return options[Math.min(options.length - 1, Math.floor(random() * options.length))]!;
}

const gap = (world: World, random: Random) => between(GAPS[world.level][world.mood], random) * world.pace;

export function wake(world: World, now: number, random: Random = Math.random): Brain {
  return {
    mood: world.mood, last: null, lastReaction: null, reminded: false,
    busyUntil: now, nextAction: now + gap(world, random), nextBlink: now + between(BLINK, random),
  };
}

/** After the window was hidden: carry on calmly, without catching up on what was missed. */
export function resume(brain: Brain, world: World, now: number, random: Random = Math.random): Brain {
  return { ...brain, busyUntil: now, nextAction: now + gap(world, random), nextBlink: now + between(BLINK, random) };
}

/** Starts an action now. The quiet time begins when it ends. */
export function begin(brain: Brain, action: Action, world: World, now: number, random: Random = Math.random): Brain {
  const busyUntil = now + ACTION_MS[action];
  return { ...brain, busyUntil, nextAction: busyUntil + gap(world, random), nextBlink: Math.max(brain.nextBlink, busyUntil + 600) };
}

function entrance(from: Mood, to: Mood): Action | null {
  if (to === 'done') return 'celebrate';
  return to === 'studying' && from !== 'paused' ? 'start' : null;
}

export function advance(before: Brain, world: World, now: number, random: Random = Math.random): { brain: Brain; cues: Cue[] } {
  let brain = before;
  const cues: Cue[] = [];
  const act = (action: Action) => {
    brain = begin(brain, action, world, now, random);
    cues.push({ type: 'action', action });
  };

  if (world.mood !== brain.mood) {
    const action = entrance(brain.mood, world.mood);
    const ended = world.mood === 'idle' || world.mood === 'done';
    brain = { ...brain, mood: world.mood, last: null, reminded: brain.reminded && !ended, busyUntil: now, nextAction: now + gap(world, random) };
    if (action) act(action);
  }
  if (now < brain.busyUntil) return { brain, cues };

  if (needsWater(brain, world) && now >= world.waterAt!) {
    act('yawn');
    brain = { ...brain, reminded: true };
    cues.push({ type: 'say', text: WATER_TEXT });
  } else if (now >= brain.nextAction) {
    const choices = CHOICES[world.mood].filter((a) => world.level === 'lively' || !TOO_LIVELY.includes(a));
    const action = choose(choices, brain.last, random);
    act(action);
    brain = { ...brain, last: action };
  } else if (now >= brain.nextBlink) {
    cues.push({ type: 'blink', twice: random() < 0.2 });
    brain = { ...brain, nextBlink: now + between(BLINK, random) };
  }
  return { brain, cues };
}

const needsWater = (brain: Brain, world: World) => world.mood === 'studying' && world.waterAt !== null && !brain.reminded;

/** The answer to a click. */
export function react(brain: Brain, world: World, now: number, random: Random = Math.random): { brain: Brain; action: Action } {
  const action = choose(REACTIONS, brain.lastReaction, random);
  return { brain: { ...begin(brain, action, world, now, random), lastReaction: action }, action };
}

export function wakeAt(brain: Brain, world: World): number {
  const next = Math.min(brain.nextAction, brain.nextBlink, needsWater(brain, world) ? world.waterAt! : Infinity);
  return Math.max(next, brain.busyUntil);
}

/** The sleeping cap is on from 23:00 until 5:00. */
export const isNight = (at: Date) => at.getHours() >= 23 || at.getHours() < 5;
