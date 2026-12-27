import { ACTION_MS, type Action, type Mood } from './brain';
import { loop, onBeat } from './loop';
import { CLIPS, PARTS, poseOf, type Part, type Placement, type Pose } from './poses';

const SOFT = 'cubic-bezier(0.45, 0, 0.4, 1)';
// A size of exactly zero cannot be blended, so a part would snap instead of moving.
const size = (n: number) => (Math.abs(n) < 0.01 ? 0.01 : n);
const transformOf = (p: Placement) => `translate(${p.x}px, ${p.y}px) rotate(${p.r}deg) scale(${size(p.sx)}, ${size(p.sy)})`;

/** Puts every part in its place, without movement. */
export function place(box: HTMLElement, pose: Pose): void {
  for (const part of PARTS) {
    const { style } = box.querySelector<SVGGElement>(`[data-part="${part}"]`)!;
    style.transform = transformOf(pose[part]);
    style.opacity = String(pose[part].o);
  }
}

/** Never more than this many at once. */
export const MAX_PARTICLES = 32;
const CONFETTI = ['#f5e2ab', '#c9aecd', '#9cc5ae', '#e79aa6', '#aa87af', '#fff9f0'];
const HEART = 'M0 6C-12-3-9-13-3-12-1-12 0-10 0-8 0-10 1-12 3-12 9-13 12-3 0 6Z';

/**
 * Moves the parts of the drawing. The resting pose is in each part's style. Clips play above it and have no first or
 * last frame, so they always leave from the resting pose and come back to it.
 */
export class Animator {
  private readonly parts: Map<Part, SVGGElement>;
  private readonly particles: SVGGElement;
  private pose: Pose = poseOf('idle', false);
  private playing: { part: Part; animation: Animation }[] = [];
  private nodding: Animation | null = null;
  private breathing: Animation | null = null;

  constructor(private readonly box: HTMLElement) {
    this.parts = new Map(PARTS.map((part) => [part, box.querySelector<SVGGElement>(`[data-part="${part}"]`)!]));
    this.particles = box.querySelector<SVGGElement>('[data-particles]')!;
  }

  /** Goes to the resting pose of a mood, smoothly unless told otherwise. */
  rest(mood: Mood, night: boolean, smooth: boolean): void {
    if (smooth) this.settle();
    this.pose = poseOf(mood, night);
    for (const [part, element] of this.parts) {
      element.style.transition = smooth ? `transform 550ms ${SOFT}, opacity 250ms ease` : 'none';
      element.style.transform = transformOf(this.pose[part]);
      element.style.opacity = String(this.pose[part].o);
    }
  }

  play(action: Action, night: boolean): void {
    this.settle();
    for (const [part, frames] of Object.entries(CLIPS[action]) as [Part, (typeof CLIPS)[Action][Part]][]) {
      // At night the headphones stay around the neck.
      if (night && (part === 'headphones' || part === 'phones-neck')) continue;
      const keyframes = frames!.map(([offset, change]) => {
        const placement = { ...this.pose[part], ...change };
        return { offset, transform: transformOf(placement), opacity: placement.o, easing: SOFT };
      });
      const animation = this.parts.get(part)!.animate(keyframes, { duration: ACTION_MS[action], easing: 'linear' });
      const entry = { part, animation };
      this.playing.push(entry);
      animation.onfinish = () => (this.playing = this.playing.filter((p) => p !== entry));
    }
    if (action === 'celebrate') this.confetti();
    if (action === 'heart') this.hearts();
  }

  blink(twice: boolean): void {
    const closed = transformOf({ ...this.pose.eyelids, sy: 1 });
    for (const delay of twice ? [0, 270] : [0]) {
      this.parts.get('eyelids')!.animate([{ offset: 0.4, transform: closed }, { offset: 0.6, transform: closed }], { duration: 210, delay, easing: 'ease-in-out' });
    }
  }

  nod(on: boolean): void {
    if (on === (this.nodding !== null)) return;
    const head = this.parts.get('nod')!;
    if (on) {
      const at = (y: number, r: number) => ({ transform: `translate(0px, ${y}px) rotate(${r}deg)`, easing: 'ease-in-out' });
      this.nodding = loop(head, [at(0, 0), at(4, 1.4), at(0, 0), at(4, -1.4), at(0, 0)], 3.2);
    } else {
      this.release(head, this.nodding!);
      this.nodding = null;
    }
  }

  /** The whole drawing is stretched as one layer, so breathing costs almost nothing. */
  breathe(on: boolean): void {
    if (on === (this.breathing !== null)) return;
    this.breathing?.cancel();
    this.breathing = on
      ? loop(this.box, [{ transform: 'scale(1, 1)', easing: 'ease-in-out' }, { transform: 'scale(0.995, 1.017)' }], 2, true)
      : null;
  }

  freeze(): void {
    for (const a of this.box.getAnimations({ subtree: true })) a.pause();
  }

  thaw(): void {
    for (const a of this.box.getAnimations({ subtree: true })) {
      if (a === this.breathing || a === this.nodding) onBeat(a);
      else a.play();
    }
  }

  /** Ends everything at once, without a transition. */
  stop(): void {
    for (const a of this.box.getAnimations({ subtree: true })) a.cancel();
    // Once the drawing has left the page the list above is empty, and an endless movement would keep it in memory for ever.
    this.breathing?.cancel();
    this.nodding?.cancel();
    for (const { animation } of this.playing) animation.cancel();
    this.playing = [];
    this.nodding = null;
    this.breathing = null;
    this.particles.replaceChildren();
  }

  /** Leaves an interrupted clip from wherever it is, without a jump. */
  private settle(): void {
    for (const { part, animation } of this.playing) this.release(this.parts.get(part)!, animation);
    this.playing = [];
  }

  private release(element: SVGGElement, animation: Animation): void {
    const { transform, opacity } = getComputedStyle(element);
    animation.onfinish = null;
    animation.cancel();
    element.animate([{ offset: 0, transform, opacity }], { duration: 280, easing: 'ease-out' });
  }

  private particle(path: string, fill: string, keyframes: Keyframe[], duration: number, delay: number): void {
    if (this.particles.childElementCount >= MAX_PARTICLES) return;
    const element = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    element.setAttribute('d', path);
    element.setAttribute('fill', fill);
    this.particles.append(element);
    element.animate(keyframes, { duration, delay, fill: 'both' }).onfinish = () => element.remove();
  }

  private hearts(): void {
    for (let i = 0; i < 4; i++) {
      const x = 238 + i * 22 + Math.random() * 8;
      const y = 92 - (i % 2) * 18;
      const size = 1.1 + Math.random() * 0.7;
      const at = (dx: number, dy: number, s: number) => `translate(${x + dx}px, ${y + dy}px) rotate(${dx}deg) scale(${s})`;
      this.particle(HEART, '#e79aa6', [
        { transform: at(0, 20, 0), opacity: 0 },
        { offset: 0.25, transform: at(4, 0, size * 1.15), opacity: 1 },
        { offset: 0.6, transform: at(-5, -26, size), opacity: 1 },
        { transform: at(5, -56, size * 0.8), opacity: 0 },
      ], 1500, 200 + i * 130);
    }
  }

  private confetti(): void {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const side = i % 2 ? 1 : -1;
      const x = 200 + side * (30 + Math.random() * 190);
      const top = 70 - Math.random() * 110;
      const turn = 180 + Math.random() * 540;
      const shape = i % 3 === 0 ? 'M0-6A6 6 0 1 0 0 6 6 6 0 1 0 0-6Z' : i % 3 === 1 ? 'M-7-4H7V4H-7Z' : 'M-3-9H3V9H-3Z';
      this.particle(shape, CONFETTI[i % CONFETTI.length]!, [
        { transform: 'translate(200px, 170px) rotate(0deg) scale(0.2)', opacity: 0, easing: 'cubic-bezier(0.1, 0.7, 0.3, 1)' },
        { offset: 0.08, opacity: 1, easing: 'linear' },
        { offset: 0.34, transform: `translate(${x}px, ${top}px) rotate(${turn * 0.4}deg) scale(1)`, easing: 'cubic-bezier(0.4, 0, 0.8, 0.6)' },
        { offset: 0.8, opacity: 1 },
        { transform: `translate(${x + side * 24}px, 405px) rotate(${turn}deg) scale(0.9)`, opacity: 0 },
      ], 2300 + Math.random() * 700, 330 + Math.random() * 120);
    }
  }
}
