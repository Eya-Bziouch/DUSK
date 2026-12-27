import { memo } from 'react';
import { Candle, Flowers, Mug, Rain, Seat, Snow, Twinkle, Window } from './parts';
import { ARCH, C, onArch, type SceneProps } from './stage';

/** The thick ice keeps clear of the buttons above. */
const LOWER = 'translate(19 18) scale(0.95 0.93)';
const JOINTS = [0.02, 0.17, 0.31, 0.44, 0.56, 0.69, 0.83, 0.98].map(onArch);

const Ice = memo(function Ice() {
  return (
    <svg viewBox="0 0 760 320" className="absolute inset-0 size-full overflow-visible">
      <g transform={LOWER}>
        <path d={ARCH} fill="none" stroke={C.iceEdge} strokeWidth="50" strokeLinejoin="round" />
        <path d={ARCH} fill="none" stroke={C.ice} strokeWidth="44" strokeLinejoin="round" />
        <path d="M178 118C184 62 262 20 366 17" fill="none" stroke={C.snow} strokeWidth="7" strokeLinecap="round" />
        {JOINTS.map(({ x, y, nx, ny }) => <path key={x} d={`M${x - nx * 21} ${y - ny * 21}L${x + nx * 21} ${y + ny * 21}`} stroke={C.iceEdge} strokeWidth="3" strokeLinecap="round" />)}
        <path d="M149 186h42M569 186h42" stroke={C.iceEdge} strokeWidth="3" strokeLinecap="round" />
      </g>
      {/* Snow on the ground, as wide as the card. */}
      <path d="M-2000 262H20Q90 244 170 256T380 254 590 256 740 260H3000V326H-2000Z" fill={C.snow} />
      <path d="M-2000 300H60q120-14 260 0t260-2 180 2H3000V326H-2000Z" fill={C.ice} />
      <path d="M196 274q20-8 40 0M540 306q26-8 52 0M34 292q16-6 32 0" fill="none" stroke={C.iceEdge} strokeWidth="3" strokeLinecap="round" opacity="0.6" />
    </svg>
  );
});

/** A cord hanging in small loops from the ice, with a light at each low point. */
const HOOKS = [0, 0.11, 0.22, 0.33, 0.44, 0.56, 0.67, 0.78, 0.89, 1].map((t) => onArch(t));
const BULBS = HOOKS.slice(1).map((to, i) => {
  const from = HOOKS[i]!;
  return { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 + 17, colour: [C.flame, C.rose, C.gold, C.sage][i % 4]! };
});
const CORD = `M${HOOKS[0]!.x} ${HOOKS[0]!.y}${HOOKS.slice(1).map((to, i) => `Q${BULBS[i]!.x} ${BULBS[i]!.y + 11} ${to.x} ${to.y}`).join('')}`;

const Bulbs = ({ from }: { from: 0 | 1 }) => <g transform={LOWER}>{BULBS.map(({ x, y, colour }, i) => i % 2 === from && (
  <g key={x}><circle cx={x} cy={y + 7} r="15" fill={colour} opacity="0.3" /><path d={`M${x} ${y}q9 7 0 17-9-10 0-17Z`} fill={colour} stroke={colour} strokeWidth="4" strokeLinejoin="round" /></g>
))}</g>;

/** An opening in the ice, with fairy lights and a warm lantern. When it rains, it rains instead of snowing. */
export function Igloo({ sky, rain, candle, flowers, steaming, still, mug, children }: SceneProps) {
  return (
    <>
      <Window sky={sky} snowy />
      {rain ? <Rain still={still} /> : <Snow still={still} />}
      <Ice />
      <svg viewBox="0 0 760 320" className="absolute inset-0 size-full overflow-visible"><path transform={LOWER} d={CORD} fill="none" stroke={C.plum} strokeWidth="3" /></svg>
      <Twinkle seconds={2.6} still={still}><Bulbs from={0} /></Twinkle>
      <Twinkle seconds={3.4} still={still}><Bulbs from={1} /></Twinkle>
      <Flowers open={flowers} />
      <Candle left={candle.left} flame={candle.flame} still={still} lantern />
      <Mug ref={mug} steaming={steaming} still={still} />
      <Seat>{children}</Seat>
    </>
  );
}
