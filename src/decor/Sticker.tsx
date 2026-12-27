import type { ReactNode } from 'react';
import type { StickerName } from '../../shared/types';
import { Dot } from '../components/ui';
import { useSound } from '../sound/store';

/** Lighter and darker details, which work on every subject colour. */
const light = { fill: '#fff', opacity: 0.6 };
const line = { fill: 'none', stroke: '#fff', strokeOpacity: 0.7, strokeWidth: 1.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

/** On a 24 by 24 grid, in the colour of the subject. */
const DRAWINGS: Record<StickerName, ReactNode> = {
  flower: (
    <>
      {[0, 72, 144, 216, 288].map((turn) => <ellipse key={turn} cx={12} cy={6.4} rx={4.3} ry={5.2} transform={`rotate(${turn} 12 12.4)`} />)}
      <circle cx={12} cy={12.4} r={3.1} fill="#fff" opacity={0.75} />
    </>
  ),
  star: (
    <>
      <path d="M12 3l2.700 5.600 6.200.8-4.500 4.300 1.100 6.100L12 16.900l-5.500 2.900 1.100-6.100L3.100 9.400l6.200-.8Z" stroke="currentColor" strokeWidth={2.4} strokeLinejoin="round" />
      <path d="M8.200 11q1-2.300 3.200-3.200" {...line} />
    </>
  ),
  book: (
    <>
      <path d="M12 6.500C9.500 4.300 5.800 4 2.500 4.900Q2 5 2 5.600v12.600q0 .8.8.6C6 18 9.400 18.300 12 20.400c2.600-2.100 6-2.400 9.200-1.600q.8.2.8-.6V5.600q0-.6-.5-.7C18.200 4 14.500 4.300 12 6.500Z" />
      <path d="M12 7.500v11M5 8.600q2.300-.3 4.200.6M5 12.200q2.300-.3 4.200.6M14.800 9.200q1.900-.9 4.200-.6M14.800 12.800q1.900-.9 4.200-.6" {...line} strokeWidth={1.4} />
    </>
  ),
  candle: (
    <>
      <path d="M12 1.500c2 2.300 3.100 3.700 3.100 5.300a3.100 3.100 0 0 1-6.200 0c0-1.600 1.100-3 3.100-5.300Z" />
      <path d="M8 11.500h8V20H8Z" stroke="currentColor" strokeWidth={1.500} strokeLinejoin="round" /><rect x={4} y={19.200} width={16} height={3.300} rx={1.650} />
      <path d="M10.300 13.200v3.200" {...line} /><path d="M12 5.300c.8 1 1.200 1.500 1.200 2.100a1.200 1.200 0 0 1-2.400 0c0-.6.400-1.100 1.200-2.100Z" {...light} />
    </>
  ),
  fish: (
    <>
      <path d="M2 12C5 6.500 12 5 16.300 10.200 18 8.600 20 7.400 22.200 7.200 21 10.500 21 13.500 22.200 16.800 20 16.600 18 15.400 16.300 13.800 12 19 5 17.500 2 12Z" stroke="currentColor" strokeWidth={1.200} strokeLinejoin="round" />
      <circle cx={6.800} cy={11} r={1.300} fill="#fff" opacity={0.9} /><path d="M11 9.600q1.600 2.400 0 4.800" {...line} />
    </>
  ),
  leaf: (
    <>
      <path d="M4 20C2.500 10 8.500 3.500 21 3.200 21.500 15 15 21.500 6 18.800Z" stroke="currentColor" strokeWidth={1.400} strokeLinejoin="round" /><path d="M4 20l-1.500 2" stroke="currentColor" strokeWidth={2.400} strokeLinecap="round" />
      <path d="M5.500 18.500Q10 12.500 16.500 7.700M9.700 13.500l-.3-4M12.300 11.200l4.200.6" {...line} />
    </>
  ),
  moon: (
    <>
      <path d="M14.800 2.600A9.800 9.800 0 1 0 21.400 15 8 8 0 0 1 14.800 2.600Z" stroke="currentColor" strokeWidth={1.200} strokeLinejoin="round" />
      <circle cx={7.500} cy={12.500} r={1.400} {...light} /><circle cx={11} cy={17} r={1} {...light} />
    </>
  ),
  cup: (
    <>
      <path d="M3.500 9.500h13V16q0 5-5 5h-3q-5 0-5-5Z" stroke="currentColor" strokeWidth={1.400} strokeLinejoin="round" />
      <path d="M17 11.500q4.500-.6 4.300 2.800T16.500 18" fill="none" stroke="currentColor" strokeWidth={2.200} strokeLinecap="round" />
      <path d="M7.500 6.500q-1.500-1.700 0-3.300M12.300 6.500q-1.500-1.700 0-3.300" fill="none" stroke="currentColor" strokeWidth={1.800} strokeLinecap="round" /><path d="M6.700 12.500v3.200" {...line} />
    </>
  ),
};

export function Sticker({ name, color, className = 'size-[1.15rem]' }: { name: StickerName; color: string; className?: string }) {
  return <svg aria-hidden data-sticker={name} viewBox="0 0 24 24" fill="currentColor" className={`shrink-0 ${className}`} style={{ color }}>{DRAWINGS[name]}</svg>;
}

/** The mark before a subject's name: its sticker, or a dot. `chosen` keeps it clear on a filled background. */
export function SubjectMark({ id, color, chosen = false }: { id: number; color: string; chosen?: boolean }) {
  const name = useSound((s) => s.settings.subjectStickers[id]);
  if (!name) return <Dot color={color} className={chosen ? 'ring-2 ring-on-selected' : ''} />;
  if (!chosen) return <Sticker name={name} color={color} />;
  return <span className="-my-1 -ml-1 grid size-6 shrink-0 place-items-center rounded-full bg-on-selected"><Sticker name={name} color={color} className="size-4.5" /></span>;
}
