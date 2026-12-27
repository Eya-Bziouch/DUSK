// Generates the ambient sounds sample by sample. Nothing is looped, so there is no seam to hear.
// Runs on the browser's audio thread; `sampleRate` is provided there.

const TAU = Math.PI * 2;
const noise = () => Math.random() * 2 - 1;
const between = (a, b) => a + Math.random() * (b - a);

/** Second-order filter whose frequency can move without clicks. */
class Filter {
  constructor(frequency, q) {
    this.low = 0;
    this.band = 0;
    this.high = 0;
    this.set(frequency, q);
  }
  set(frequency, q = this.q) {
    this.q = q;
    this.g = Math.tan((Math.PI * Math.min(frequency, sampleRate * 0.45)) / sampleRate);
    this.k = 1 / q;
    this.a = 1 / (1 + this.g * (this.g + this.k));
    this.s1 ??= 0;
    this.s2 ??= 0;
  }
  run(x) {
    const v3 = x - this.s2;
    const v1 = this.a * (this.s1 + this.g * v3);
    const v2 = this.s2 + this.g * v1;
    this.s1 = 2 * v1 - this.s1;
    this.s2 = 2 * v2 - this.s2;
    this.low = v2;
    this.band = v1 * this.k;
    this.high = x - this.k * v1 - v2;
  }
}

/** Drifts smoothly and unpredictably between 0 and 1, changing direction every few seconds. */
class Drift {
  constructor(minSeconds, maxSeconds) {
    this.range = [minSeconds, maxSeconds];
    this.from = Math.random();
    this.pick();
  }
  pick() {
    this.to = Math.random();
    this.position = 0;
    this.length = between(...this.range) * sampleRate;
  }
  next(samples) {
    this.position += samples;
    if (this.position >= this.length) {
      this.from = this.to;
      this.pick();
    }
    const t = this.position / this.length;
    return this.from + (this.to - this.from) * t * t * (3 - 2 * t);
  }
}

/** How often slow movements are recalculated, in samples. */
const STEP = 32;

class Brown {
  constructor() {
    this.channels = [0, 1].map(() => ({ level: 0, cut: new Filter(24, 0.7) }));
  }
  fill(out) {
    this.channels.forEach((c, ch) => {
      for (let i = 0; i < out[ch].length; i++) {
        c.level = c.level * 0.996 + noise() * 0.06;
        c.cut.run(c.level);
        out[ch][i] = c.cut.high * 0.33;
      }
    });
  }
}

/** A soft wash of distant rain, with individual drops landing in front of it. */
class Rain {
  constructor() {
    this.wash = [0, 1].map(() => ({ high: new Filter(500, 0.6), low: new Filter(5200, 0.6), body: new Filter(260, 0.8) }));
    this.intensity = new Drift(4, 11);
    this.drops = [];
  }
  /** `at` is the sample within the current block where the drop lands. */
  addDrop(at) {
    // Most drops are tiny ticks. A few are heavier and lower, like water hitting a puddle.
    const heavy = Math.random() < 0.05;
    const size = Math.random() ** 3;
    const pan = Math.random();
    this.drops.push({
      at,
      age: 0,
      length: (heavy ? between(0.035, 0.09) : between(0.004, 0.018)) * sampleRate,
      phase: 0,
      frequency: heavy ? between(450, 1100) : between(1800, 6500),
      rise: heavy ? between(1.3, 2) : between(0.8, 1.2),
      gain: heavy ? 0.1 + size * 0.24 : 0.05 + size * 0.5,
      splash: heavy ? 0.15 : 0.55,
      left: Math.cos((pan * Math.PI) / 2),
      right: Math.sin((pan * Math.PI) / 2),
    });
  }
  fill(out) {
    const length = out[0].length;
    const intensity = this.intensity.next(length);
    const washGain = 0.17 + intensity * 0.08;
    this.gain ??= washGain;
    const step = (washGain - this.gain) / length;
    const chance = (70 + intensity * 80) / sampleRate;
    for (let i = 0; i < length; i++) {
      this.gain += step;
      for (let ch = 0; ch < 2; ch++) {
        const w = this.wash[ch];
        w.high.run(noise());
        w.low.run(w.high.high);
        w.body.run(noise());
        out[ch][i] = (w.low.low + w.body.low * 0.45) * this.gain;
      }
      if (this.drops.length < 48 && Math.random() < chance) this.addDrop(i);
    }
    for (const d of this.drops) {
      const attack = 0.0008 * sampleRate;
      for (let i = d.at; i < length && d.age < d.length; i++, d.age++) {
        const t = d.age / d.length;
        const envelope = Math.min(1, d.age / attack) * (1 - t) ** 3;
        d.phase += (TAU * d.frequency * (1 + (d.rise - 1) * t)) / sampleRate;
        const s = (Math.sin(d.phase) * (1 - d.splash) + noise() * d.splash) * envelope * d.gain;
        out[0][i] += s * d.left;
        out[1][i] += s * d.right;
      }
      d.at = 0;
    }
    this.drops = this.drops.filter((d) => d.age < d.length);
  }
}

/** Overlapping waves: each swells slowly, breaks, then hisses back down the beach. */
class Waves {
  constructor() {
    this.waves = [this.wave(0.25), this.wave(0.7)];
    this.sea = [0, 1].map(() => new Filter(210, 0.7));
  }
  wave(progress = 0) {
    const pan = between(-0.35, 0.35);
    return {
      position: progress,
      seconds: between(8, 14),
      peak: between(0.36, 0.48),
      strength: between(0.75, 1),
      gains: [1 - pan, 1 + pan],
      filters: [new Filter(300, 0.6), new Filter(300, 0.6)],
      level: 0,
    };
  }
  fill(out) {
    const length = out[0].length;
    out[0].fill(0);
    out[1].fill(0);
    for (let from = 0; from < length; from += STEP) {
      const to = Math.min(length, from + STEP);
      for (let n = 0; n < this.waves.length; n++) {
        const w = this.waves[n];
        w.position += (to - from) / (w.seconds * sampleRate);
        if (w.position >= 1) {
          this.waves[n] = this.wave();
          continue;
        }
        const rising = w.position < w.peak;
        const t = rising ? w.position / w.peak : (w.position - w.peak) / (1 - w.peak);
        const target = (rising ? t ** 2.6 : (1 - t) ** 2.2) * w.strength;
        const brightness = rising ? 260 + 1500 * t ** 3 : 1760 + 1500 * Math.sin(Math.min(1, t * 2.2) * Math.PI * 0.5) * (1 - t);
        for (const f of w.filters) f.set(brightness);
        const step = (target - w.level) / (to - from);
        for (let i = from; i < to; i++) {
          w.level += step;
          for (let ch = 0; ch < 2; ch++) {
            w.filters[ch].run(noise());
            out[ch][i] += w.filters[ch].low * w.level * w.gains[ch] * 0.8;
          }
        }
      }
      for (let ch = 0; ch < 2; ch++) {
        for (let i = from; i < to; i++) {
          this.sea[ch].run(noise());
          out[ch][i] += this.sea[ch].low * 0.3;
        }
      }
    }
  }
}

/** Gusts: noise through moving bands, so the pitch and strength wander. */
class Wind {
  constructor() {
    this.gust = new Drift(2.5, 7);
    this.pitch = new Drift(3, 8);
    this.whistle = new Drift(4, 10);
    this.channels = [0, 1].map(() => ({ body: new Filter(300, 0.9), tone: new Filter(700, 9), floor: new Filter(130, 0.7) }));
    this.level = 0;
    this.tone = 0;
  }
  fill(out) {
    const length = out[0].length;
    for (let from = 0; from < length; from += STEP) {
      const to = Math.min(length, from + STEP);
      const gust = this.gust.next(to - from);
      const pitch = this.pitch.next(to - from);
      const level = 0.26 + gust ** 1.6 * 0.75;
      const tone = this.whistle.next(to - from) ** 2 * gust * 0.5;
      this.channels.forEach((c, ch) => {
        c.body.set(170 + gust * 330 + pitch * 120);
        c.tone.set((430 + pitch * 420 + gust * 160) * (ch ? 1.03 : 1));
      });
      const levelStep = (level - this.level) / (to - from);
      const toneStep = (tone - this.tone) / (to - from);
      for (let i = from; i < to; i++) {
        this.level += levelStep;
        this.tone += toneStep;
        for (let ch = 0; ch < 2; ch++) {
          const c = this.channels[ch];
          const n = noise();
          c.body.run(n);
          c.tone.run(n);
          c.floor.run(n);
          out[ch][i] = (c.body.band * 0.85 + c.floor.low * 0.5) * this.level * 1.25 + c.tone.band * this.tone * 0.6;
        }
      }
    }
  }
}

const SOUNDS = { rain: Rain, brown: Brown, waves: Waves, wind: Wind };

class Ambient extends AudioWorkletProcessor {
  constructor({ processorOptions }) {
    super();
    this.sound = new SOUNDS[processorOptions.sound]();
    this.alive = true;
    this.port.onmessage = () => (this.alive = false);
  }
  process(_inputs, [output]) {
    this.sound.fill(output);
    return this.alive;
  }
}

registerProcessor('ambient', Ambient);
