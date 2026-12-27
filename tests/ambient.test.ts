import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AMBIENT_SOUNDS, type AmbientSound } from '../shared/types';

const RATE = 48_000;
const SECONDS = 40;

/** Repeatable random numbers, so a result never depends on luck. */
function seeded(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Runs the real worklet code outside the browser. */
function render(sound: AmbientSound, seconds = SECONDS): [Float32Array, Float32Array] {
  type Processor = new (options: unknown) => { process(inputs: unknown[], outputs: Float32Array[][]): boolean };
  const registered: { type?: Processor } = {};
  const math = Object.create(Math, { random: { value: seeded(7) } }) as Math;
  new Function('Math', 'AudioWorkletProcessor', 'registerProcessor', 'sampleRate', readFileSync('public/ambient-worklet.js', 'utf8'))(
    math,
    class { port = {}; },
    (_name: string, type: Processor) => (registered.type = type),
    RATE,
  );
  const processor = new registered.type!({ processorOptions: { sound } });
  const out: [Float32Array, Float32Array] = [new Float32Array(seconds * RATE), new Float32Array(seconds * RATE)];
  for (let i = 0; i + 128 <= out[0].length; i += 128) {
    processor.process([], [[out[0].subarray(i, i + 128), out[1].subarray(i, i + 128)]]);
  }
  return out;
}

const rms = (x: Float32Array) => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length);
const db = (v: number) => 20 * Math.log10(v);

/** Loudness of each stretch of the given length. */
function levels(x: Float32Array, ms: number): number[] {
  const n = Math.round((RATE * ms) / 1000);
  return Array.from({ length: Math.floor(x.length / n) }, (_, i) => rms(x.subarray(i * n, (i + 1) * n)));
}

/** Peakiness of the signal above 1.5 kHz: 3 for plain static, more when separate drops stand out. */
function peakiness(x: Float32Array): number {
  const a = Math.exp((-2 * Math.PI * 1500) / RATE);
  let low = 0;
  let m2 = 0;
  let m4 = 0;
  for (const v of x) {
    low = a * low + (1 - a) * v;
    const h = v - low;
    m2 += h * h;
    m4 += h ** 4;
  }
  return (m4 / x.length) / (m2 / x.length) ** 2;
}

describe.each(AMBIENT_SOUNDS)('%s', (sound) => {
  const [left, right] = render(sound);

  it('has a comfortable level and never clips', () => {
    expect(db(rms(left))).toBeGreaterThan(-30);
    expect(db(rms(left))).toBeLessThan(-14);
    expect(left.every((v) => Number.isFinite(v) && Math.abs(v) < 0.98)).toBe(true);
  });

  it('has no gaps, and no click between blocks', () => {
    expect(Math.min(...levels(left, 50))).toBeGreaterThan(0.0005);
    // A discontinuity at block edges would make those steps larger than the ones inside blocks.
    let edge = 0;
    let inside = 0;
    for (let i = 128; i + 64 < left.length; i += 128) {
      edge += Math.abs(left[i]! - left[i - 1]!);
      inside += Math.abs(left[i + 64]! - left[i + 63]!);
    }
    expect(edge / inside).toBeGreaterThan(0.9);
    expect(edge / inside).toBeLessThan(1.1);
  });

  it('is stereo and balanced', () => {
    const together = left.reduce((s, v, i) => s + v * right[i]!, 0) / left.length / (rms(left) * rms(right));
    expect(together).toBeLessThan(0.9);
    expect(Math.abs(db(rms(left) / rms(right)))).toBeLessThan(3);
  });
});

it('rain has distinct drops, unlike static', () => {
  const white = Float32Array.from({ length: RATE * 10 }, () => (Math.random() * 2 - 1) * 0.1);
  expect(peakiness(white)).toBeLessThan(3.2);
  expect(peakiness(render('rain')[0])).toBeGreaterThan(4.5);
});

it('waves and wind rise and fall, brown noise stays even', () => {
  const swing = (sound: AmbientSound) => {
    const l = levels(render(sound)[0], 500).sort((a, b) => a - b);
    return db(l[Math.floor(l.length * 0.95)]! / l[Math.floor(l.length * 0.05)]!);
  };
  expect(swing('waves')).toBeGreaterThan(5);
  expect(swing('wind')).toBeGreaterThan(4);
  expect(swing('brown')).toBeLessThan(4);
});

it('all sounds have a similar loudness', () => {
  const all = AMBIENT_SOUNDS.map((s) => db(rms(render(s)[0])));
  expect(Math.max(...all) - Math.min(...all)).toBeLessThan(7);
}, 20_000);
