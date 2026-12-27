import { memo } from 'react';
import { Candle, Flowers, Mug, Rain, Seat, Window } from './parts';
import { ARCH, C, type SceneProps } from './stage';

const Frame = memo(function Frame() {
  return (
    <svg viewBox="0 0 760 320" className="absolute inset-0 size-full overflow-visible">
      <path d="M380 8V250M170 142H590" stroke={C.frame} strokeWidth="6" />
      <path d={ARCH} fill="none" stroke={C.frameShade} strokeWidth="15" strokeLinejoin="round" />
      <path d={ARCH} fill="none" stroke={C.frame} strokeWidth="10" strokeLinejoin="round" />
      <rect x="152" y="244" width="456" height="16" rx="8" fill={C.frame} />
      {/* The desk is as wide as the card, whatever its width. */}
      <rect x="-2000" y="258" width="5000" height="68" fill={C.desk} />
      <rect x="-2000" y="258" width="5000" height="38" fill={C.deskTop} />
      <rect x="-2000" y="296" width="5000" height="4" fill={C.deskShade} opacity="0.45" />
    </svg>
  );
});

/** A desk by a window. Everything that moves is a small layer of its own, so it can move without being drawn again. */
export function NightDesk({ sky, rain, candle, flowers, steaming, still, mug, children }: SceneProps) {
  return (
    <>
      <Window sky={sky} />
      {rain && <Rain still={still} />}
      <Frame />
      <Flowers open={flowers} />
      <Candle left={candle.left} flame={candle.flame} still={still} />
      <Mug ref={mug} steaming={steaming} still={still} />
      <Seat>{children}</Seat>
    </>
  );
}
