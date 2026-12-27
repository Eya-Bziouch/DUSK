import { memo, useId, useRef, useState, type ReactNode, type Ref } from 'react';
import { useLoop } from '../companion/loop';
import type { CandleState, Sky } from './rules';
import { ARCH, box, C, SKY } from './stage';

/** What the scenes share. It means the same in all of them. */

const STARS = [[196, 96, 2.6], [226, 52, 2], [262, 88, 2.2], [300, 34, 2.4], [348, 60, 1.8], [430, 28, 2.2], [470, 70, 2], [560, 118, 2.4], [542, 40, 1.8], [186, 150, 2], [574, 166, 2]] as const;
const PINES = [[206, 226, 0.9], [232, 232, 1.15], [262, 226, 0.75], [506, 228, 1], [532, 224, 1.2], [564, 226, 0.85]] as const;

export const Window = memo(function Window({ sky, snowy = false }: { sky: Sky; snowy?: boolean }) {
  const id = useId();
  const { top, low, hill, near } = SKY[sky];
  return (
    <svg viewBox="0 0 760 320" className="absolute inset-0 size-full overflow-visible">
      <defs>
        <linearGradient id={`${id}sky`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={top} /><stop offset="1" stopColor={low} /></linearGradient>
        <clipPath id={`${id}arch`}><path d={ARCH} /></clipPath>
      </defs>
      <g clipPath={`url(#${id}arch)`}>
        <rect x="160" width="440" height="260" fill={`url(#${id}sky)`} />
        {sky === 'night' && (
          <>
            {STARS.map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} fill={C.gold} />)}
            <path d="M528 62a30 30 0 1 0 22 50 25 25 0 1 1-22-50Z" fill={C.gold} />
          </>
        )}
        {sky === 'day' && <><circle cx="530" cy="80" r="26" fill={C.gold} /><path d="M200 92q4-18 24-15 10-18 30-8 22-4 22 16 14 2 12 15h-88q-10-2 0-8Z" fill={C.cream} opacity="0.9" /><path d="M476 132q4-13 18-10 10-13 24-4 18-2 16 14h-58Z" fill={C.cream} opacity="0.8" /></>}
        {sky === 'dawn' && <><circle cx="528" cy="176" r="28" fill={C.gold} /><path d="M196 104q4-14 22-12 12-14 28-4 20-2 20 16h-70Z" fill={C.cream} opacity="0.7" /></>}
        {sky === 'dusk' && <><circle cx="526" cy="188" r="30" fill={C.flame} /><circle cx="226" cy="62" r="2.200" fill={C.gold} /><circle cx="300" cy="38" r="2" fill={C.gold} /><path d="M186 130q26-10 60 0t60 0v9q-34 10-60 0t-60 0Z" fill={C.rose} opacity="0.55" /></>}
        <path d="M160 214q70-46 150-12t150-10 150 6v70H160Z" fill={hill} />
        <path d="M160 238q90-30 190-6t250-8v40H160Z" fill={near} />
        {snowy && (
          <>
            <path d="M160 214q70-46 150-12t150-10 150 6v70H160Z" fill={C.snow} opacity={sky === 'night' ? 0.4 : 0.6} />
            {PINES.map(([x, y, size]) => <path key={x} d="M0 0-13-20h6l-10-16h7L0-60 10-36h7L7-20h6Z" transform={`translate(${x} ${y}) scale(${size})`} fill={near} />)}
            <path d="M160 238q90-30 190-6t250-8v40H160Z" fill={C.snow} opacity={sky === 'night' ? 0.72 : 0.9} />
          </>
        )}
      </g>
    </svg>
  );
});

/** Stem position at the pot, then where the flower is, its size and colour. */
const STEMS = [
  [100, 104, 58, 1.05, C.cream], [88, 72, 84, 1, C.rose], [112, 138, 82, 1, C.gold], [80, 42, 108, 0.92, '#dcc6e2'],
  [120, 166, 110, 0.95, C.rose], [96, 88, 122, 0.85, C.gold], [108, 124, 124, 0.85, '#dcc6e2'], [100, 104, 92, 0.8, C.rose],
] as const;

export const Flowers = memo(function Flowers({ open }: { open: number }) {
  return (
    <svg viewBox="0 0 208 260" className="absolute overflow-visible" style={box(18, 62, 184, 230)}>
      {STEMS.map(([from, x, y], i) => (
        <g key={i} fill="none" stroke={C.sageDark} strokeWidth="4.500" strokeLinecap="round">
          <path d={`M${from} 200Q${from} ${(y + 200) / 2} ${x} ${y}`} />
        </g>
      ))}
      <path d="M96 170q-34-4-42-26 32-2 42 26ZM112 176q34-4 44-28-34-2-44 28ZM102 188q-24 0-34-16 26-4 34 16Z" fill={C.sage} />
      {STEMS.map(([, x, y, size, colour], i) => (
        <g key={i} transform={`translate(${x} ${y}) scale(${size})`}>
          <path d="M0 9C-9 6-9-7 0-14 9-7 9 6 0 9Z" fill={C.sage} />
          <path d="M-3-6Q0-16 3-6 0-3-3-6Z" fill={colour} />
          <g className={i < open ? 'flower flower-open' : 'flower'}>
            {[0, 72, 144, 216, 288].map((turn) => <ellipse key={turn} cy="-13" rx="9.500" ry="12.500" fill={colour} transform={`rotate(${turn + i * 11})`} />)}
            <circle r="7.500" fill={colour === C.gold ? C.cream : C.gold} />
          </g>
        </g>
      ))}
      <path d="M58 194h92l-11 54q-2 10-12 10H81q-10 0-12-10Z" fill={C.gold} />
      <rect x="51" y="186" width="106" height="19" rx="9.500" fill={C.gold} stroke={C.goldDark} strokeWidth="3" />
      <path d="M71 222q12 10 24 0t24 0 20-2" fill="none" stroke={C.goldDark} strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
});

const EASE = 'ease-in-out';
const GLOW: Keyframe[] = [{ opacity: 0.68, easing: EASE }, { offset: 0.45, opacity: 0.86, easing: EASE }, { offset: 0.7, opacity: 0.74, easing: EASE }, { opacity: 0.9 }];
const FLICKER: Keyframe[] = [
  { transform: 'scale(1, 1) rotate(-1deg)', easing: EASE },
  { offset: 0.3, transform: 'scale(0.95, 1.06) rotate(1.5deg)', easing: EASE },
  { offset: 0.55, transform: 'scale(1.03, 0.95) rotate(-1.5deg)', easing: EASE },
  { offset: 0.8, transform: 'scale(0.97, 1.04) rotate(1deg)', easing: EASE },
  { transform: 'scale(1.02, 0.98) rotate(-0.5deg)' },
];
const STEAM: Keyframe[][] = [0, 0.5].map((shift) => {
  const at = (t: number): Keyframe => ({ transform: `translateY(${25 - 55 * t}%) scale(${0.8 + 0.25 * t})`, opacity: t < 0.35 ? (0.6 * t) / 0.35 : (0.6 * (1 - t)) / 0.65 });
  // The second wisp is half a turn behind: it ends, comes back below unseen, and rises again.
  return shift === 0 ? [0, 0.35, 1].map((t) => ({ offset: t, ...at(t) })) : [{ offset: 0, ...at(0.5) }, { offset: 0.499, ...at(1) }, { offset: 0.5, ...at(0) }, { offset: 0.85, ...at(0.35) }, { offset: 1, ...at(0.5) }];
});
const FALL: Keyframe[] = [{ transform: 'translateY(-50%)' }, { transform: 'translateY(0)' }];

const LanternBack = () => (
  <svg viewBox="0 0 120 290" className="absolute overflow-visible" style={box(602, 6, 120, 290)}>
    <ellipse cx="60" cy="284" rx="58" ry="8" fill={C.iceEdge} opacity="0.5" />
    <path d="M16 56h88v214H16Z" fill={C.flame} opacity="0.2" />
  </svg>
);
const LanternFront = () => (
  <svg viewBox="0 0 120 290" className="absolute overflow-visible" style={box(602, 6, 120, 290)}>
    <path d="M44 20a16 16 0 1 1 32 0" fill="none" stroke={C.plum} strokeWidth="5" />
    <path d="M10 56Q18 26 48 20h24q30 6 38 36Z" fill={C.plum} /><rect x="4" y="50" width="112" height="13" rx="6.500" fill={C.plum} stroke={C.lavender} strokeWidth="2" />
    <path d="M16 62v206M104 62v206" stroke={C.plum} strokeWidth="7" /><path d="M28 78v70" stroke={C.cream} strokeWidth="5" strokeLinecap="round" opacity="0.5" />
    <rect x="6" y="264" width="108" height="20" rx="8" fill={C.plum} stroke={C.lavender} strokeWidth="2" />
  </svg>
);

const CANDLE_TOP = 116;
export const Candle = memo(function Candle({ left, flame, still , lantern = false }: CandleState & { still: boolean; lantern?: boolean }) {
  // It only smokes after it was burning.
  const [burned, setBurned] = useState(flame !== 'out');
  if (flame !== 'out' && !burned) setBurned(true);
  const glowing = useRef<HTMLDivElement>(null);
  const burning = useRef<HTMLDivElement>(null);
  useLoop(glowing, GLOW, 3.1, flame === 'lit' && !still, true);
  useLoop(burning, FLICKER, 1.9, flame === 'lit' && !still, true);
  // A stub stays, so it always looks like a candle.
  const drop = `${(1 - left) * 78}%`;
  return (
    <>
      <div ref={glowing} className={`candle-glow ${flame}`} style={box(552, 20, 220, 220)} />
      {lantern ? <LanternBack /> : (
        <svg viewBox="0 0 120 40" className="absolute overflow-visible" style={box(602, 254, 120, 40)}>
          <ellipse cx="60" cy="27" rx="50" ry="11" fill={C.goldDark} /><ellipse cx="60" cy="23" rx="50" ry="10" fill={C.gold} />
          <path d="M106 20q20-6 18 8t-20 6" fill="none" stroke={C.goldDark} strokeWidth="6" strokeLinecap="round" />
        </svg>
      )}
      {/* The wax sinks behind the edge of this box. */}
      <div className="absolute overflow-clip" style={{ ...box(630, CANDLE_TOP, 64, 162), borderRadius: '0 0 45% 45% / 0 0 6% 6%' }}>
        <div className="candle-drop size-full" style={{ transform: `translateY(${drop})` }}>
          <svg viewBox="0 0 64 162" className="block size-full">
            <rect x="6" y="4" width="52" height="170" rx="13" fill="#f3e6ea" />
            <path d="M6 20Q6 4 20 4H44Q58 4 58 20V44Q53 56 48 44T38 40 28 58 20 42 13 38 6 32Z" fill={C.cream} />
            <ellipse cx="32" cy="11" rx="20" ry="5" fill="#ead8df" />
          </svg>
        </div>
      </div>
      <div className="candle-drop pointer-events-none absolute" style={{ ...box(630, CANDLE_TOP, 64, 162), transform: `translateY(${drop})` }}>
        <svg viewBox="0 0 64 162" className="absolute inset-0 size-full overflow-visible"><path d="M32 12V-4" stroke={C.deep} strokeWidth="4" strokeLinecap="round" /></svg>
        <div ref={burning} className={`candle-flame ${flame}`}>
          <svg viewBox="0 0 40 60" className="block size-full overflow-visible">
            <path d="M20 2C32 18 38 28 36 40A16 16 0 0 1 4 40C2 28 12 18 20 2Z" fill={C.flame} /><path d="M20 24C26 32 29 37 28 44A8 8 0 0 1 12 44C11 37 15 32 20 24Z" fill="#fff6dc" />
          </svg>
        </div>
        {burned && flame === 'out' && <svg viewBox="0 0 40 90" className="candle-smoke"><path d="M20 86q-12-14 0-28t0-28 0-26" fill="none" stroke={C.frame} strokeWidth="5" strokeLinecap="round" /></svg>}
      </div>
      {lantern && <LanternFront />}
    </>
  );
});

function Steam({ index, on, still }: { index: number; on: boolean; still: boolean }) {
  const ref = useRef<SVGSVGElement>(null);
  useLoop(ref, STEAM[index]!, 3.4, on && !still);
  return (
    <svg ref={ref} viewBox="0 0 20 60" className="steam" style={{ left: `${18 + index * 26}%`, opacity: on && still ? 0.45 : undefined }}>
      <path d="M10 56q-9-12 0-24t0-26" fill="none" stroke={C.cream} strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}

export const Mug = memo(function Mug({ ref, steaming, still }: { ref?: Ref<HTMLDivElement>; steaming: boolean; still: boolean }) {
  return (
    <div ref={ref} className="absolute" style={box(506, 236, 52, 56)}>
      <svg viewBox="0 0 64 60" className="block size-full overflow-visible">
        <ellipse cx="28" cy="56" rx="30" ry="5" fill={C.deskShade} opacity="0.5" />
        <path d="M50 18q17-2 16 12t-18 13" fill="none" stroke={C.mauve} strokeWidth="7" strokeLinecap="round" />
        <path d="M3 9h50v28q0 17-17 17H20Q3 54 3 37Z" fill={C.cream} stroke={C.mauve} strokeWidth="3" strokeLinejoin="round" />
        <ellipse cx="28" cy="10" rx="24" ry="5.500" fill={C.cocoa} stroke={C.mauve} strokeWidth="2.500" />
        <path d="M28 44c-13-9-9-19-3-18 2 0 3 2 3 4 0-2 1-4 3-4 6-1 10 9-3 18Z" fill={C.rose} />
      </svg>
      <Steam index={0} on={steaming} still={still} />
      <Steam index={1} on={steaming} still={still} />
    </div>
  );
});

const DROPS = [[4, 8], [13, 58], [22, 30], [31, 80], [39, 14], [47, 50], [56, 88], [64, 24], [72, 66], [81, 38], [89, 76], [96, 4]] as const;
export const Rain = memo(function Rain({ still }: { still: boolean }) {
  const falling = useRef<SVGSVGElement>(null);
  useLoop(falling, FALL, 1.5, !still);
  return (
    <div className="scene-fall scene-rain" style={box(170, 8, 420, 242)}>
      <svg ref={falling} viewBox="0 0 100 200" preserveAspectRatio="none" className="rain-fall">
        {[0, 100].flatMap((down) => DROPS.map(([x, y]) => <path key={`${x}-${down}`} d={`M${x} ${y + down}l-0.800 7`} stroke={C.cream} strokeWidth="2.500" vectorEffect="non-scaling-stroke" strokeLinecap="round" opacity="0.7" />))}
      </svg>
    </div>
  );
});

const SNOW = [[22, 14, 3], [58, 96, 2.4], [84, 190, 3.2], [116, 48, 2.2], [142, 150, 2.8], [176, 220, 2.2], [198, 76, 3], [232, 128, 2.4], [262, 26, 2.8], [286, 204, 3], [316, 84, 2.2], [344, 164, 3.2], [376, 40, 2.4], [400, 116, 2.8]] as const;
const DRIFT: Keyframe[] = [0, 0.25, 0.5, 0.75, 1].map((offset) => ({ offset, transform: `translate(${[0, 1.5, 0, -1.5, 0][offset * 4]}%, ${-50 + offset * 50}%)` }));
export const Snow = memo(function Snow({ still }: { still: boolean }) {
  const falling = useRef<SVGSVGElement>(null);
  useLoop(falling, DRIFT, 11, !still);
  return (
    <div className="scene-fall" style={box(170, 8, 420, 242)}>
      <svg ref={falling} viewBox="0 0 420 484" className="rain-fall overflow-visible">
        {[0, 242].flatMap((down) => SNOW.map(([x, y, r]) => <circle key={`${x}-${down}`} cx={x} cy={y + down} r={r} fill={C.cream} opacity="0.9" />))}
      </svg>
    </div>
  );
});

const TWINKLE: Keyframe[] = [{ opacity: 1, easing: EASE }, { opacity: 0.35 }];
/** Small lights that slowly fade and come back. */
export function Twinkle({ seconds, still, children }: { seconds: number; still: boolean; children: ReactNode }) {
  const ref = useRef<SVGSVGElement>(null);
  useLoop(ref, TWINKLE, seconds, !still, true);
  return <svg ref={ref} viewBox="0 0 760 320" className="absolute inset-0 size-full overflow-visible">{children}</svg>;
}

/** Two colours of checked cloth. */
export const Gingham = ({ id, colour }: { id: string; colour: string }) => (
  <pattern id={id} width="28" height="28" patternUnits="userSpaceOnUse">
    <rect width="28" height="28" fill={C.cream} /><path d="M0 0h14v28H0Z" fill={colour} opacity="0.5" /><path d="M0 0h28v14H0Z" fill={colour} opacity="0.5" />
  </pattern>
);

/** Where the penguin sits. */
export const Seat = ({ children }: { children: ReactNode }) => <div className="absolute" style={{ ...box(262, 45, 236, 0), height: 'auto' }}>{children}</div>;

/** A candle for company. Its height never changes. */
export const SmallCandle = memo(function SmallCandle({ x, y, width, height, wax, flame, seconds, still }: {
  x: number; y: number; width: number; height: number; wax: string; flame: CandleState['flame']; seconds: number; still: boolean;
}) {
  const burning = useRef<HTMLDivElement>(null);
  useLoop(burning, FLICKER, seconds, flame === 'lit' && !still, true);
  return (
    <div className="absolute" style={box(x, y, width, height)}>
      <div className={`candle-glow ${flame}`} style={{ left: '-100%', width: '300%', bottom: '45%', aspectRatio: 1 }} />
      <svg viewBox={`0 0 ${width} ${height}`} className="absolute inset-0 size-full overflow-visible">
        <ellipse cx={width / 2} cy={height} rx={width * 0.68} ry="6" fill={C.gold} stroke={C.goldDark} strokeWidth="2" />
        <path d={`M2 9V${height - 1}Q${width / 2} ${height + 6} ${width - 2} ${height - 1}V9Z`} fill={wax} />
        <path d={`M2 9V20q4 10 8 0t8 2 ${width - 20}-4V9Z`} fill={C.cream} opacity="0.55" /><ellipse cx={width / 2} cy="9" rx={width / 2 - 2} ry="5" fill={C.cream} />
        <path d={`M${width / 2} 9V-2`} stroke={C.deep} strokeWidth="3" strokeLinecap="round" />
      </svg>
      <div ref={burning} className={`candle-flame ${flame}`} style={{ top: 'auto', bottom: '100%', height: 'auto', aspectRatio: '40 / 60' }}>
        <svg viewBox="0 0 40 60" className="block size-full overflow-visible">
          <path d="M20 2C32 18 38 28 36 40A16 16 0 0 1 4 40C2 28 12 18 20 2Z" fill={C.flame} /><path d="M20 24C26 32 29 37 28 44A8 8 0 0 1 12 44C11 37 15 32 20 24Z" fill="#fff6dc" />
        </svg>
      </div>
    </div>
  );
});
