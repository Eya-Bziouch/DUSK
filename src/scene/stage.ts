import type { ReactNode, Ref } from 'react';
import type { CandleState, Sky } from './rules';

export interface SceneProps {
  sky: Sky;
  rain: boolean;
  candle: CandleState;
  flowers: number;
  steaming: boolean;
  /** Nothing moves by itself. */
  still: boolean;
  mug?: Ref<HTMLDivElement>;
  /** The penguin. */
  children?: ReactNode;
}

/** Colours for drawings only. They are never used for text. */
export const C = {
  desk: '#aa87af', deskTop: '#c9aecd', deskShade: '#8d6c94', frame: '#c9aecd', frameShade: '#aa87af', gold: '#f5e2ab', goldDark: '#dcc07c', flame: '#f5c96b',
  cream: '#fff9f0', rose: '#e79aa6', sage: '#9cc5ae', sageDark: '#78a58d', mauve: '#aa87af', plum: '#66547c', deep: '#463a5d', cocoa: '#8b6250',
  lavender: '#c9aecd', snow: '#eef1fa', ice: '#d5def0', iceEdge: '#a5b3d6', leaf: '#86b299',
};

export const SKY: Record<Sky, { top: string; low: string; hill: string; near: string }> = {
  night: { top: '#352b52', low: '#66547c', hill: '#4c3f68', near: '#3c3157' },
  dawn: { top: '#b9a5cf', low: '#f6d9c0', hill: '#a48fb4', near: '#86739b' },
  day: { top: '#b7d3df', low: '#eef1df', hill: '#a9cdb6', near: '#86b299' },
  dusk: { top: '#6b5788', low: '#eeb29c', hill: '#725c86', near: '#57466f' },
};

/** Where each drawing sits on the 760 by 320 stage. */
export const box = (x: number, y: number, w: number, h: number) => ({ left: `${x / 7.6}%`, top: `${y / 3.2}%`, width: `${w / 7.6}%`, height: `${h / 3.2}%` });

export const ARCH = 'M170 250V130C170 50 260 8 380 8S590 50 590 130V250Z';

/** A point on the round part of the arch, from its left foot (0) over the top (0.5) to the right (1), and the direction pointing out of it. */
export function onArch(t: number): { x: number; y: number; nx: number; ny: number } {
  const u = t <= 0.5 ? t * 2 : 2 - t * 2;
  const v = 1 - u;
  const x = v ** 3 * 170 + 3 * v * v * u * 170 + 3 * v * u * u * 260 + u ** 3 * 380;
  const y = v ** 3 * 130 + 3 * v * v * u * 50 + 3 * v * u * u * 8 + u ** 3 * 8;
  const dx = 6 * v * u * 90 + 3 * u * u * 120;
  const dy = 3 * v * v * -80 + 6 * v * u * -42;
  const length = Math.hypot(dx, dy);
  const side = t <= 0.5 ? 1 : -1;
  return { x: t <= 0.5 ? x : 760 - x, y, nx: (side * dy) / length, ny: -dx / length };
}
