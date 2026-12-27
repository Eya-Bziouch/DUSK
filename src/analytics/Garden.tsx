import { useState } from 'react';
import { gardenOf, FLOWER_MS, type DayTotals, type Plot } from '../../shared/stats';
import { formatDuration } from '../../shared/time';
import { Bloom } from '../decor/drawings';
import { ChartCard } from './ChartCard';
import { dayName } from './format';

const COLOURS = ['#fff9f0', '#e79aa6', '#f5e2ab', '#c9aecd'];
const WIDE = 40;
const TALL = 150;
const GROUND = 122;

/** The ground is a little uneven. */
const groundAt = (i: number) => GROUND + Math.sin(i * 0.9) * 3;

function Grass({ i }: { i: number }) {
  const y = groundAt(i) + 5;
  const lean = (i % 3) - 1;
  return <path d={`M13 ${y}q-1-8-5-12M18 ${y}q0-11 ${lean * 3}-17M23 ${y}q1-8 6-${11 + (i % 4)}M30 ${y}q0-6 3-9`} fill="none" stroke="var(--garden-blade)" strokeWidth={2.4} strokeLinecap="round" />;
}

function Flower({ i, size }: { i: number; size: number }) {
  const y = groundAt(i) + 4;
  const top = y - 26 - size * 58;
  const bend = ((i * 5) % 7) - 3;
  const fill = COLOURS[(i * 3 + Math.floor(i / 4)) % COLOURS.length]!;
  const leaf = y - 9 - size * 8;
  return (
    <g className="garden-flower" style={{ transformOrigin: `20px ${y}px` }}>
      <path d={`M20 ${y}Q${20 - bend} ${(y + top) / 2} ${20 + bend} ${top}`} fill="none" stroke="var(--garden-stem)" strokeWidth={2 + size * 1.4} strokeLinecap="round" />
      <path d={`M20 ${leaf}q-${8 + size * 5} 0-${10 + size * 5}-${7 + size * 4} ${9 + size * 4}-1 ${10 + size * 5} ${7 + size * 4}ZM20 ${leaf - 3}q${7 + size * 5} 0 ${9 + size * 5}-${7 + size * 4}-${8 + size * 4}-1-${9 + size * 5} ${7 + size * 4}Z`} fill="var(--garden-stem)" />
      <Bloom x={20 + bend} y={top} size={0.5 + size * 0.55} fill={fill} turn={i * 23} />
    </g>
  );
}

/** One flower for each study day of this month, larger after a longer day. Other days are grass. */
export function Garden({ totals, today }: { totals: DayTotals; today: string }) {
  const [hovered, setHovered] = useState<Plot | null>(null);
  const plots = gardenOf(totals, today);
  const grown = plots.filter((p) => p.ms > 0);
  const now = plots.find((p) => p.day === today)!;
  const opened = Math.floor(now.ms / FLOWER_MS);
  const describe = ({ day, ms }: Plot) => `${dayName(day, { weekday: 'long', day: 'numeric', month: 'long' })}: ${ms > 0 ? formatDuration(ms) : 'grass'}`;
  const summary = `${grown.length} ${grown.length === 1 ? 'flower' : 'flowers'} this month`;

  return (
    <ChartCard
      title={`${dayName(today, { month: 'long' })} garden`}
      table={{ head: ['Day', 'Time'], rows: grown.map((p) => [dayName(p.day, { weekday: 'long', day: 'numeric', month: 'long' }), formatDuration(p.ms)]) }}
      legend={
        <p className="digits flex flex-wrap justify-between gap-x-4 text-sm text-muted">
          <span>{hovered ? describe(hovered) : `${summary}. The longer you study in a day, the larger its flower.`}</span>
          {now.ms > 0 && <span>Today: {formatDuration(now.ms)}{opened > 0 && `, ${opened} desk ${opened === 1 ? 'flower' : 'flowers'}`}</span>}
        </p>
      }
    >
      <div role="img" aria-label={`Garden: ${summary}`} onPointerLeave={() => setHovered(null)}>
        <svg viewBox={`0 0 ${plots.length * WIDE} ${TALL}`} className="block w-full rounded-2xl" style={{ background: 'var(--garden-sky)' }}>
          <path d={`M0 104Q${plots.length * 8} 66 ${plots.length * 17} 100T${plots.length * WIDE} 84V${TALL}H0Z`} fill="var(--garden-hill)" />
          <path d={`M0 ${groundAt(0)}${plots.map((_, i) => `L${i * WIDE + 20} ${groundAt(i)}`).join('')}L${plots.length * WIDE} ${groundAt(plots.length)}V${TALL}H0Z`} fill="var(--garden-ground)" stroke="var(--garden-ground)" strokeWidth={6} strokeLinejoin="round" />
          {plots.map((p, i) => (
            <g key={p.day} transform={`translate(${i * WIDE} 0)`} data-plot={p.ms > 0 ? 'flower' : 'grass'} onPointerEnter={() => setHovered(p.day <= today ? p : null)}>
              <rect width={WIDE} height={TALL} fill="transparent" />
              {p.ms > 0 ? <Flower i={i} size={p.size} /> : <Grass i={i} />}
            </g>
          ))}
        </svg>
        <div aria-hidden className="digits mt-1.5 grid text-center text-xs text-muted" style={{ gridTemplateColumns: `repeat(${plots.length}, minmax(0, 1fr))` }}>
          {plots.map(({ day }) => (
            <span key={day} className={day === today ? 'mx-auto grid size-5.5 place-items-center rounded-full bg-primary font-semibold text-on-primary' : 'leading-5.5'}>{Number(day.slice(8))}</span>
          ))}
        </div>
      </div>
    </ChartCard>
  );
}
