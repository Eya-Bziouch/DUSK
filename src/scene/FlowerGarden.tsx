import { memo, useId, useRef } from 'react';
import { useLoop } from '../companion/loop';
import { Candle, Flowers, Gingham, Mug, Rain, Seat, Twinkle, Window } from './parts';
import { ARCH, box, C, onArch, type SceneProps } from './stage';

function Daisy({ x, y, size = 1 }: { x: number; y: number; size?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      {[0, 45, 90, 135, 180, 225, 270, 315].map((turn) => <ellipse key={turn} cy="-7.500" rx="3.600" ry="6" fill={C.cream} stroke={C.lavender} strokeWidth="0.800" transform={`rotate(${turn})`} />)}
      <circle r="4.500" fill={C.flame} />
    </g>
  );
}

function Lavender({ x, y, height, lean = 0 }: { x: number; y: number; height: number; lean?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${lean})`}>
      <path d={`M0 0V${-height}`} stroke={C.sageDark} strokeWidth="3" strokeLinecap="round" />
      {[0, 1, 2, 3, 4].map((i) => <ellipse key={i} cx={i % 2 ? 2.5 : -2.5} cy={-height + i * 8} rx={3 + i * 0.6} ry="5.500" fill={i % 2 ? C.lavender : C.mauve} />)}
    </g>
  );
}

const VINE = [0.03, 0.1, 0.17, 0.25, 0.33, 0.41, 0.5, 0.59, 0.67, 0.75, 0.83, 0.9, 0.97].map(onArch);
const BLADES = Array.from({ length: 34 }, (_, i) => -180 + i * 34 + ((i * 7) % 5) * 4);

const Meadow = memo(function Meadow() {
  const cloth = useId();
  return (
    <svg viewBox="0 0 760 320" className="absolute inset-0 size-full overflow-visible">
      <defs><Gingham id={cloth} colour={C.goldDark} /></defs>
      <path d={ARCH} fill="none" stroke={C.goldDark} strokeWidth="15" strokeLinejoin="round" /><path d={ARCH} fill="none" stroke={C.gold} strokeWidth="9" strokeLinejoin="round" />
      {VINE.map(({ x, y, nx, ny }, i) => (
        <path key={x} d="M0 0q-13-4-15-18 15 1 15 18Zm0 0q13-5 14-16-13 0-14 16Z" fill={i % 2 ? C.sage : C.leaf} transform={`translate(${x} ${y}) rotate(${(Math.atan2(ny, nx) * 180) / Math.PI + 90 + (i % 2 ? 24 : -24)}) scale(0.75)`} />
      ))}
      {VINE.map(({ x, y }, i) => i % 3 === 1 && <Daisy key={x} x={x} y={y} size={1.050} />)}
      {[[206, 74, -8], [218, 88, 0], [231, 70, 7], [582, 62, -6], [596, 82, 2], [610, 66, 9]].map(([x, height, lean]) => <Lavender key={x} x={x!} y={264} height={height!} lean={lean} />)}
      {/* The meadow is as wide as the card. */}
      <path d="M-2000 260H40q80-10 170-3t170-2 190 2 170 3H3000V326H-2000Z" fill={C.sage} />
      <path d={BLADES.map((x, i) => `M${x} ${264 + (i % 3) * 3}q-1-9-5-13M${x + 6} ${264 + (i % 3) * 3}q0-10 4-15`).join('')} fill="none" stroke={C.sageDark} strokeWidth="3" strokeLinecap="round" />
      <path d="M-2000 304H3000V326H-2000Z" fill={C.leaf} />
      <path d="M236 262H572L616 308Q404 316 190 308Z" fill={`url(#${cloth})`} stroke={C.goldDark} strokeWidth="3" strokeLinejoin="round" />
      <Daisy x={26} y={286} /><Daisy x={48} y={300} size={0.800} /><Daisy x={196} y={280} size={0.850} /><Daisy x={738} y={288} /><Daisy x={-60} y={292} size={0.900} /><Daisy x={828} y={296} size={0.850} />
    </svg>
  );
});

const GLIDE = 'ease-in-out';
/** Mostly it rests on a flower. The path stays beside the penguin, never in front of its face. */
const path = (points: [offset: number, x: number, y: number, turn: number][]): Keyframe[] =>
  points.map(([offset, x, y, turn]) => ({ offset, transform: `translate(${x}%, ${y}%) rotate(${turn}deg)`, easing: GLIDE }));
const PATHS = [
  { left: 205, top: 168, colour: C.rose, seconds: 26, frames: path([[0, 0, 0, 12], [0.4, 0, 0, 12], [0.52, 160, -210, 30], [0.62, 90, -390, -10], [0.72, 230, -300, 25], [0.86, 60, -120, -20], [1, 0, 0, 12]]) },
  { left: 583, top: 174, colour: C.gold, seconds: 33, frames: path([[0, 0, 0, -14], [0.12, 0, 0, -14], [0.24, -190, -160, -34], [0.36, -110, -390, 10], [0.5, -260, -280, -20], [0.64, -80, -90, 24], [0.74, 0, 0, -14], [1, 0, 0, -14]]) },
];
const FLAP: Keyframe[] = [{ transform: 'scaleX(1)', easing: GLIDE }, { transform: 'scaleX(0.4)' }];

function Butterfly({ index, still }: { index: 0 | 1; still: boolean }) {
  const { left, top, colour, seconds, frames } = PATHS[index]!;
  const flying = useRef<HTMLDivElement>(null);
  const wings = useRef<SVGSVGElement>(null);
  useLoop(flying, frames, seconds, !still);
  useLoop(wings, FLAP, 0.6 + index * 0.15, !still, true);
  return (
    <div ref={flying} className="absolute" style={box(left, top, 34, 30)}>
      <svg ref={wings} viewBox="-17 -15 34 30" className="block size-full overflow-visible">
        <path d="M0-1C-5-17-19-14-15-3-14 1-6 2 0 1ZM0-1C5-17 19-14 15-3 14 1 6 2 0 1Z" fill={colour} stroke={C.plum} strokeWidth="1.500" /><path d="M0 1C-9 1-13 10-6 12-2 12 0 6 0 1ZM0 1C9 1 13 10 6 12 2 12 0 6 0 1Z" fill={C.cream} stroke={C.plum} strokeWidth="1.500" />
        <path d="M0-6V8" stroke={C.deep} strokeWidth="3.500" strokeLinecap="round" /><path d="M0-6q-1-5-5-7M0-6q1-5 5-7" fill="none" stroke={C.deep} strokeWidth="1.300" strokeLinecap="round" />
      </svg>
    </div>
  );
}

const FIREFLIES = [[206, 150], [248, 104], [232, 216], [274, 60], [512, 78], [548, 134], [524, 206], [572, 176]] as const;
const Fireflies = ({ from }: { from: 0 | 1 }) => FIREFLIES.map(([x, y], i) => i % 2 === from && (
  <g key={x} fill={C.flame}><circle cx={x} cy={y} r="10" opacity="0.28" /><circle cx={x} cy={y} r="3.500" /></g>
));

/** A picnic under an arch of leaves. Butterflies stay away in the rain, and fireflies take their place at night. */
export function FlowerGarden({ sky, rain, candle, flowers, steaming, still, mug, children }: SceneProps) {
  return (
    <>
      <Window sky={sky} />
      {rain && <Rain still={still} />}
      <Meadow />
      {!rain && sky !== 'night' && <><Butterfly index={0} still={still} /><Butterfly index={1} still={still} /></>}
      {!rain && sky === 'night' && <><Twinkle seconds={2.8} still={still}><Fireflies from={0} /></Twinkle><Twinkle seconds={3.7} still={still}><Fireflies from={1} /></Twinkle></>}
      <Flowers open={flowers} />
      <Candle left={candle.left} flame={candle.flame} still={still} />
      <Mug ref={mug} steaming={steaming} still={still} />
      <Seat>{children}</Seat>
    </>
  );
}
