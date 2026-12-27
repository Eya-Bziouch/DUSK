import { memo, useId } from 'react';
import { Candle, Flowers, Gingham, Mug, Rain, Seat, SmallCandle, Window } from './parts';
import { ARCH, C, onArch, type SceneProps } from './stage';

/** Dried flowers have softer colours. */
const DRIED = ['#d9b7a6', '#cfc0a0', '#b79fb8', '#e2cfa8'];
const GARLAND = Array.from({ length: 19 }, (_, i) => 0.04 + i * 0.0511).filter((t) => Math.abs(t - 0.5) > 0.04).map(onArch);
const SCALLOPS = Array.from({ length: 100 }, () => 'q25 17 50 0').join('');

const Room = memo(function Room() {
  const cloth = useId();
  return (
    <svg viewBox="0 0 760 320" className="absolute inset-0 size-full overflow-visible">
      <defs><Gingham id={cloth} colour={C.mauve} /></defs>
      <path d="M380 8V250M170 142H590" stroke={C.frame} strokeWidth="6" />
      <path d={ARCH} fill="none" stroke={C.frameShade} strokeWidth="15" strokeLinejoin="round" /><path d={ARCH} fill="none" stroke={C.frame} strokeWidth="10" strokeLinejoin="round" />
      <rect x="152" y="244" width="456" height="16" rx="8" fill={C.frame} />
      {GARLAND.map(({ x, y, nx, ny }, i) => (
        <g key={x} transform={`translate(${x} ${y}) rotate(${(Math.atan2(ny, nx) * 180) / Math.PI + 90 + ((i % 3) - 1) * 26})`}>
          {i % 3 === 1 ? (
            <><path d="M0 8V-16" stroke="#a8936a" strokeWidth="2.500" />{[-16, -10, -4].map((at) => <path key={at} d={`M0 ${at + 6}q-9-3-7-11 7 2 7 11Zm0 0q9-3 7-11-7 2-7 11Z`} fill={DRIED[3]} stroke="#a8936a" strokeWidth="0.800" />)}</>
          ) : (
            <><path d="M0 8q-15-3-17-15 14 0 17 15Zm0 0q15-3 17-15-14 0-17 15Z" fill="#a9b394" />{[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cy="-6" rx="5" ry="6.500" fill={DRIED[i % 3]} transform={`rotate(${a})`} />)}<circle r="3.800" fill={C.cocoa} opacity="0.75" /></>
          )}
        </g>
      ))}
      <g transform="translate(380 16)" fill={C.rose} stroke="#c9808d" strokeWidth="2" strokeLinejoin="round">
        <path d="M-4 5Q-14 26-28 38l3 9 10-3Q0 24 2 6ZM4 5Q14 26 28 38l-3 9-10-3Q0 24-2 6Z" /><path d="M0 0C-12-19-38-20-36-2S-12 14 0 4C12 14 38 16 36-2S12-19 0 0Z" /><rect x="-8" y="-8" width="16" height="17" rx="6" />
      </g>
      {/* The cloth is as wide as the card. */}
      <path d="M-2000 258H3000V326H-2000Z" fill={C.desk} />
      <path d={`M-2000 258H3000V300H-2000Z`} fill={`url(#${cloth})`} />
      <path d={`M-2000 298${SCALLOPS}V296H-2000Z`} fill={C.cream} stroke={C.deskShade} strokeWidth="1.500" />
      <path d="M-2000 298H3000" stroke={C.deskShade} strokeWidth="2.500" opacity="0.6" />
    </svg>
  );
});

/** A quiet table by the window. All candles burn while studying. Only the tall one shows the time. */
export function CandleRoom({ sky, rain, candle, flowers, steaming, still, mug, children }: SceneProps) {
  return (
    <>
      <Window sky={sky} />
      {rain && <Rain still={still} />}
      <Room />
      <SmallCandle x={204} y={222} width={34} height={56} wax="#dcc6e2" flame={candle.flame} seconds={2.3} still={still} />
      <SmallCandle x={572} y={214} width={32} height={62} wax={C.gold} flame={candle.flame} seconds={2.7} still={still} />
      <SmallCandle x={712} y={196} width={36} height={78} wax="#e9c9cb" flame={candle.flame} seconds={2.1} still={still} />
      <Flowers open={flowers} />
      <Candle left={candle.left} flame={candle.flame} still={still} />
      <Mug ref={mug} steaming={steaming} still={still} />
      <Seat>{children}</Seat>
    </>
  );
}
