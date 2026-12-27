import { useLayoutEffect, useRef } from 'react';
import { place } from '../companion/animator';
import { Penguin } from '../companion/Penguin';
import { ASLEEP } from '../companion/poses';
import { useSound } from '../sound/store';
import { Art } from './drawings';

/** For empty pages. It does not move. With the companion turned off, a notebook takes its place. */
export function SleepingPenguin() {
  const hidden = useSound((s) => s.settings.companionLevel === 'off');
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (box.current) place(box.current, ASLEEP);
  }, [hidden]);
  if (hidden) return <Art name="notebook" className="mx-auto size-24" />;
  return (
    <div ref={box} aria-hidden className="pointer-events-none relative mx-auto aspect-[400/430] w-44">
      <Penguin />
      <svg viewBox="0 0 60 60" className="absolute top-0 -right-7 w-14" fill="none" stroke="var(--accent)" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 42h11L6 55h11" strokeWidth={3.500} /><path d="M24 24h13L24 39h13" strokeWidth={4} opacity={0.8} /><path d="M42 4h14L42 20h14" strokeWidth={4.500} opacity={0.6} />
      </svg>
    </div>
  );
}
