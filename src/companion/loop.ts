import { useEffect, type RefObject } from 'react';

/**
 * Endless movements are slow, so they do not need the full rate of the screen. They all change on the same beat,
 * 20 times a second, which leaves the screen alone in between and costs a fraction of the power.
 */
const BEAT = 50;

/** `seconds` is one way of the movement. */
export function loop(element: Element, keyframes: Keyframe[], seconds: number, alternate = false): Animation {
  const beats = Math.round((seconds * 1000) / BEAT);
  const animation = element.animate(keyframes, {
    duration: beats * BEAT, iterations: Infinity, direction: alternate ? 'alternate' : 'normal', easing: `steps(${beats})`,
  });
  onBeat(animation);
  return animation;
}

/** Starts or resumes on the shared beat. */
export function onBeat(animation: Animation): void {
  animation.startTime = 0;
}

/** Runs a loop while `on`, except when the window is hidden or motion is reduced. The keyframes must be a constant. */
export function useLoop(ref: RefObject<Element | null>, keyframes: Keyframe[], seconds: number, on = true, alternate = false): void {
  useEffect(() => {
    if (!on || !ref.current || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const animation = loop(ref.current, keyframes, seconds, alternate);
    const follow = () => (document.hidden ? animation.pause() : onBeat(animation));
    if (document.hidden) animation.pause();
    document.addEventListener('visibilitychange', follow);
    return () => {
      document.removeEventListener('visibilitychange', follow);
      animation.cancel();
    };
  }, [ref, keyframes, seconds, on, alternate]);
}
