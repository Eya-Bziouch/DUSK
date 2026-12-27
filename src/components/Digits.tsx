import { memo, useEffect, useRef } from 'react';
import type { TimerFont } from '../../shared/types';

/** How each timer font is drawn. The keys are the choices in Settings. */
export const TIMER_FONTS: Record<TimerFont, { label: string; family: string; weight: number }> = {
  titan: { label: 'Titan One', family: "'Titan One'", weight: 400 },
  baloo: { label: 'Baloo 2', family: "'Baloo 2 Variable'", weight: 800 },
  sniglet: { label: 'Sniglet', family: "'Sniglet'", weight: 800 },
  chango: { label: 'Chango', family: "'Chango'", weight: 400 },
  grandstander: { label: 'Grandstander', family: "'Grandstander Variable'", weight: 800 },
};

const POP: Keyframe[] = [
  { transform: 'scale(1, 1)' },
  { transform: 'scale(1.1, 0.84)', offset: 0.3 },
  { transform: 'scale(0.95, 1.07)', offset: 0.65 },
  { transform: 'scale(1, 1)' },
];

/** One character in a cell as wide as the widest digit, so nothing moves when it changes. */
const Cell = memo(function Cell({ char }: { char: string }) {
  const inner = useRef<HTMLSpanElement>(null);
  const shown = useRef(char);
  useEffect(() => {
    if (shown.current === char) return;
    shown.current = char;
    if (document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    inner.current?.animate(POP, { duration: 200, easing: 'ease-out' });
  }, [char]);
  return (
    <span className={char === ':' ? 'digit-colon' : 'digit-cell'}>
      <span ref={inner} className="inline-block origin-bottom">{char}</span>
    </span>
  );
});

/** A time such as 25:07 that never moves sideways. Without a timer font it uses the one around it. */
export function Digits({ time, font, className = '' }: { time: string; font?: TimerFont; className?: string }) {
  const style = font && { fontFamily: `${TIMER_FONTS[font].family}, var(--font-display)`, fontWeight: TIMER_FONTS[font].weight };
  // Counted from the right, so the seconds keep their cell when the hour appears.
  return (
    <span className={`relative inline-flex leading-none ${className}`} style={style}>
      <span className="sr-only">{time}</span>
      <span aria-hidden className="inline-flex">
        {[...time].map((char, i) => <Cell key={time.length - i} char={char} />)}
      </span>
    </span>
  );
}
