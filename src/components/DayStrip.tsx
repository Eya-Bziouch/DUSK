import { formatDuration, HOUR, startOfDay, type Day } from '../../shared/time';

const time = (t: number) => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

/** Today from midnight to midnight, with every stretch of study drawn where it happened. */
export function DayStrip({ day, now, running }: { day: Day | undefined; now: number; running: boolean }) {
  const start = startOfDay(now);
  const position = (t: number) => `${((t - start) / (24 * HOUR)) * 100}%`;
  return (
    <div>
      <div className="flex items-baseline justify-between text-sm">
        <span className="text-muted">Today</span>
        <span className="digits font-semibold">{day ? formatDuration(day.total) : 'Nothing yet'}</span>
      </div>
      <div className="relative mt-2.5 h-2.5 overflow-hidden rounded-full bg-bg">
        {day?.entries.flatMap(({ session, pieces }) =>
          pieces.map((p) => (
            <span
              key={`${session.id}-${p.from}`}
              title={`${session.subjectName}: ${time(p.from)} to ${time(p.to)}`}
              className="absolute inset-y-0 min-w-1 rounded-full"
              style={{
                left: position(p.from),
                width: `${((p.to - p.from) / (24 * HOUR)) * 100}%`,
                background: running && session.status === 'running' && p.to === now ? 'var(--primary)' : session.subjectColor,
              }}
            />
          )),
        )}
      </div>
      <div aria-hidden className="digits relative mt-1.5 h-4 text-xs text-muted">
        {[0, 6, 12, 18, 24].map((h) => (
          <span key={h} className="absolute" style={{ left: `${(h / 24) * 100}%`, transform: `translateX(${h === 0 ? 0 : h === 24 ? -100 : -50}%)` }}>
            {h}:00
          </span>
        ))}
      </div>
    </div>
  );
}
