import { useState } from 'react';
import { heatLevel, sum, yearWeeks, type DayTotals } from '../../shared/stats';
import { formatDuration } from '../../shared/time';
import { dayName } from './format';

const LEVELS = ['No study', 'Under 1 hour', '1 to 2 hours', '2 to 4 hours', '4 hours or more'];
const ROWS = ['Mon', '', 'Wed', '', 'Fri', '', ''];

/** One square per day of the last year. */
export function Heatmap({ totals, today }: { totals: DayTotals; today: string }) {
  const [hovered, setHovered] = useState<string | null>(null);
  const weeks = yearWeeks(today);
  const msOf = (day: string) => sum(totals.get(day)?.values() ?? []);
  const studied = weeks.flat().filter((d) => d <= today && msOf(d) > 0);
  const total = sum(studied.map(msOf));
  const describe = (day: string) =>
    `${dayName(day, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}: ${msOf(day) > 0 ? formatDuration(msOf(day)) : 'no study'}`;

  return (
    <section aria-label="The last year" className="min-w-0 rounded-3xl bg-card px-6 py-5">
      <header className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 className="font-display text-xl">The last year</h2>
        <p className="digits text-sm text-muted">
          {hovered ? describe(hovered) : `${formatDuration(total)} on ${studied.length} ${studied.length === 1 ? 'day' : 'days'}`}
        </p>
      </header>
      <div className="mt-3 grid grid-cols-[2rem_minmax(0,1fr)] gap-x-1 text-xs text-muted">
        <span />
        <div aria-hidden className="relative h-5">
          {weeks.map((week, i) => {
            const first = week.find((d) => d.endsWith('-01'));
            // The first and last columns have no room for a name beside them.
            return first && i > 0 && i < 51 && <span key={first} className="absolute" style={{ left: `${(i / 53) * 100}%` }}>{dayName(first, { month: 'short' })}</span>;
          })}
        </div>
        <div aria-hidden className="grid grid-rows-7 items-center">{ROWS.map((r, i) => <span key={i} className="leading-none">{r}</span>)}</div>
        <div
          role="img"
          aria-label={`Study time per day over the last year: ${formatDuration(total)} on ${studied.length} days`}
          className="grid grid-flow-col grid-cols-[repeat(53,minmax(0,1fr))] grid-rows-7"
          onPointerLeave={() => setHovered(null)}
        >
          {weeks.flat().map((day) => day > today ? <span key={day} /> : (
            <span key={day} data-heat={day} className="group aspect-square p-px" onPointerEnter={() => setHovered(day)}>
              <span className="block size-full rounded-[3px] group-hover:outline-2 group-hover:outline-text" style={{ background: `var(--heat-${heatLevel(msOf(day))})` }} />
            </span>
          ))}
        </div>
      </div>
      <ul className="mt-3 flex flex-wrap justify-end gap-x-4 gap-y-1 text-xs text-muted">
        {LEVELS.map((label, i) => (
          <li key={label} className="flex items-center gap-1.5"><span className="size-3 rounded-[3px]" style={{ background: `var(--heat-${i})` }} />{label}</li>
        ))}
      </ul>
    </section>
  );
}
