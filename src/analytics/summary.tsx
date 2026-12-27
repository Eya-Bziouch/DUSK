import { Check, TrendingDown, TrendingUp } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Comparison, Streak } from '../../shared/stats';
import { formatDuration, MINUTE } from '../../shared/time';
import type { Subject } from '../../shared/types';
import { SubjectMark } from '../decor/Sticker';

function Tile({ label, value, children }: { label: string; value: string; children: ReactNode }) {
  return (
    <div className="rounded-3xl bg-card px-6 py-5">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-0.5 text-3xl font-semibold">{value}</p>
      <p className="mt-1 text-sm text-muted">{children}</p>
    </div>
  );
}

export function PeriodTile({ label, comparison, before }: { label: string; comparison: Comparison; before: string }) {
  const change = comparison.current - comparison.previous;
  const Icon = change > 0 ? TrendingUp : TrendingDown;
  return (
    <Tile label={label} value={comparison.current > 0 ? formatDuration(comparison.current) : '0m'}>
      {Math.abs(change) < MINUTE ? (
        `The same as ${before}`
      ) : (
        <span className="flex items-start gap-1.5">
          <Icon size={16} className={`mt-0.5 shrink-0 ${change > 0 ? 'text-success' : ''}`} />
          <span>{formatDuration(Math.abs(change))} {change > 0 ? 'more' : 'less'} than {before}</span>
        </span>
      )}
    </Tile>
  );
}

const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`;

export function StreakTile({ streak }: { streak: Streak }) {
  return (
    <Tile label="Current streak" value={days(streak.current)}>
      {streak.current > 0 && streak.current === streak.longest ? 'Your longest so far' : `Longest: ${days(streak.longest)}`}
    </Tile>
  );
}

export function SubjectBars({ rows }: { rows: { subject: Subject; ms: number }[] }) {
  const max = Math.max(...rows.map((r) => r.ms));
  return (
    <ul className="grid gap-3">
      {rows.map(({ subject, ms }) => (
        <li key={subject.id}>
          <div className="mb-1 flex justify-between gap-3 text-sm">
            <span className="truncate">{subject.name}</span>
            <span className="digits shrink-0 text-muted">{formatDuration(ms)}</span>
          </div>
          <div className="h-2.5 rounded-r" style={{ width: `${Math.max(1, (ms / max) * 100)}%`, background: subject.color }} />
        </li>
      ))}
    </ul>
  );
}

export function Goals({ rows }: { rows: { subject: Subject; ms: number }[] }) {
  return (
    <section aria-label="Weekly goals" className="rounded-3xl bg-card px-6 py-5">
      <h2 className="font-display text-xl">Weekly goals</h2>
      {rows.length === 0 && <p className="mt-2 text-muted">Give a subject a weekly goal in Settings to follow it here.</p>}
      <ul className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(16rem,1fr))] gap-x-8 gap-y-4">
        {rows.map(({ subject, ms }) => {
          const goal = subject.weeklyGoalMinutes! * MINUTE;
          const reached = ms >= goal;
          return (
            <li key={subject.id}>
              <div className="mb-1.5 flex items-center gap-2 text-sm">
                <SubjectMark id={subject.id} color={subject.color} />
                <span className="min-w-0 flex-1 truncate">{subject.name}</span>
                {reached && <Check size={16} className="text-success" aria-label="Goal reached" />}
                <span className="digits text-muted">{formatDuration(ms)} of {formatDuration(goal)}</span>
              </div>
              <div role="progressbar" aria-label={subject.name} aria-valuenow={Math.min(100, Math.floor((ms / goal) * 100))} className="h-2.5 overflow-hidden rounded-full bg-bg">
                <div className="h-full rounded-full" style={{ width: `${Math.min(100, (ms / goal) * 100)}%`, background: reached ? 'var(--success)' : 'var(--accent)' }} />
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
