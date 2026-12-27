import type { ReactNode } from 'react';

/** Small drawings for headers, empty pages and corners. Decoration only: never coloured text, never something to click. */
const C = {
  cream: '#fff9f0', edge: '#c9aecd', mauve: '#aa87af', plum: '#66547c', gold: '#f5e2ab', goldDark: '#dcc07c',
  sage: '#9cc5ae', sageDark: '#78a58d', flame: '#f5c96b', rose: '#e79aa6', cocoa: '#8b6250',
};
const stem = { fill: 'none', stroke: C.sageDark, strokeWidth: 3.5, strokeLinecap: 'round' as const };

export function Bloom({ x, y, size, fill, turn = 0 }: { x: number; y: number; size: number; fill: string; turn?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size}) rotate(${turn})`}>
      {[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cy={-9} rx={6.800} ry={8.600} fill={fill} stroke={C.edge} strokeWidth={0.800} transform={`rotate(${a})`} />)}
      <circle r={5} fill={fill === C.gold ? C.cream : C.gold} stroke={C.goldDark} strokeWidth={0.800} />
    </g>
  );
}

const ART = {
  flower: (
    <>
      <path d="M24 46V26" {...stem} /><path d="M24 40q-11 1-13-8 11-2 13 8Zm0-2q10 0 12-8-10-1-12 8Z" fill={C.sage} /><Bloom x={24} y={17} size={0.9} fill={C.gold} />
    </>
  ),
  mug: (
    <>
      <path d="M17 13q-4-4 0-8M26 13q-4-4 0-8" fill="none" stroke={C.edge} strokeWidth={3} strokeLinecap="round" />
      <path d="M36 23q9-1 8 6t-9 7" fill="none" stroke={C.mauve} strokeWidth={4} strokeLinecap="round" />
      <path d="M7 18h29v14q0 11-11 11h-7Q7 43 7 32Z" fill={C.cream} stroke={C.mauve} strokeWidth={2} strokeLinejoin="round" /><ellipse cx={21.500} cy={18.500} rx={13.500} ry={3} fill={C.cocoa} stroke={C.mauve} strokeWidth={1.500} />
      <path d="M21.500 37c-7-5-5-10-1.800-9.500 1 0 1.800 1 1.800 2 0-1 .8-2 1.800-2C26.500 27 28.500 32 21.500 37Z" fill={C.mauve} />
    </>
  ),
  candle: (
    <>
      <path d="M24 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11Z" fill={C.flame} /><path d="M24 11c2 2 3 4 3 5a3 3 0 0 1-6 0c0-1 1-3 3-5Z" fill={C.cream} />
      <path d="M16 24q0-3 3-3h10q3 0 3 3v16H16Z" fill={C.cream} stroke={C.edge} strokeWidth={1.500} /><path d="M16 26q3 7 6 1t6 1q2 3 4-2" fill="none" stroke={C.edge} strokeWidth={1.500} />
      <ellipse cx={24} cy={41} rx={16} ry={4.500} fill={C.gold} stroke={C.goldDark} strokeWidth={1.500} />
    </>
  ),
  notebook: (
    <>
      <rect x={9} y={6} width={30} height={36} rx={5} fill={C.gold} stroke={C.goldDark} strokeWidth={2} /><path d="M16 6v36" stroke={C.goldDark} strokeWidth={2.500} />
      <rect x={21} y={13} width={13} height={9} rx={2.500} fill={C.cream} /><path d="M31 42v5l-2.500-2-2.500 2v-5Z" fill={C.mauve} />
    </>
  ),
} satisfies Record<string, ReactNode>;

/** Beside the title of a page. */
export function Art({ name, className = 'size-9' }: { name: keyof typeof ART; className?: string }) {
  return <svg aria-hidden viewBox="0 0 48 48" className={`pointer-events-none shrink-0 overflow-visible ${className}`}>{ART[name]}</svg>;
}

/** Something that is about to grow. */
export function Bud({ className = 'w-24' }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 96 112" className={`pointer-events-none ${className}`}>
      <path d="M48 78Q46 54 50 34" {...stem} strokeWidth={4.500} /><path d="M48 70q-20 1-24-15 20-3 24 15Zm0-7q17-1 21-15-18-1-21 15Z" fill={C.sage} />
      <path d="M50 38C39 34 40 19 51 9 62 19 62 33 50 38Z" fill={C.sage} /><path d="M46 20q1-7 5-11 5 5 5 12-5 3-10-1Z" fill={C.gold} />
      <path d="M24 78h48l-6 25q-1 5-6 5H36q-5 0-6-5Z" fill={C.gold} /><rect x={20} y={73} width={56} height={11} rx={5.500} fill={C.gold} stroke={C.goldDark} strokeWidth={2} /><path d="M33 94q6 5 12 0t12 0 7-1" fill="none" stroke={C.goldDark} strokeWidth={2.500} strokeLinecap="round" />
    </svg>
  );
}

/** Grows out of the bottom right corner of a card. */
export function CornerFlowers({ className = '' }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 120 84" className={`pointer-events-none w-28 shrink-0 overflow-hidden ${className}`}>
      <path d="M104 88Q88 74 78 40M106 88Q104 58 102 26M98 88Q72 80 46 66" {...stem} /><path d="M88 60q-14 0-18-11 15-2 18 11ZM104 54q-12-5-11-16 13 3 11 16ZM76 78q-9-10-3-18 10 7 3 18Z" fill={C.sage} />
      <Bloom x={76} y={34} size={1.150} fill={C.gold} /><Bloom x={102} y={18} size={0.900} fill={C.cream} turn={20} /><Bloom x={40} y={63} size={0.850} fill="#dcc6e2" turn={10} />
    </svg>
  );
}

/** A line drawn by hand, with a small flower in the middle. */
export function Divider({ className = '' }: { className?: string }) {
  return (
    <div aria-hidden className={`pointer-events-none flex items-center gap-3 ${className}`}>
      <Wave /><svg viewBox="0 0 40 24" className="w-9 shrink-0"><path d="M12 13Q4 14 2 7q8-2 10 6ZM28 13q8 1 10-6-8-2-10 6Z" fill={C.sage} /><Bloom x={20} y={12} size={0.600} fill={C.gold} /></svg><Wave />
    </div>
  );
}
const Wave = () => (
  <svg viewBox="0 0 400 10" preserveAspectRatio="none" className="h-2.5 min-w-0 flex-1">
    <path d="M2 5.500C30 2 52 8 84 5.500S138 3 168 5.500 224 8 254 5 312 3 340 5.500 380 6.500 398 4.500" fill="none" stroke={C.mauve} strokeWidth={2} strokeLinecap="round" vectorEffect="non-scaling-stroke" opacity={0.55} />
  </svg>
);
