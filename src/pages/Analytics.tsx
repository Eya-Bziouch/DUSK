import { useEffect, useMemo, useState } from 'react';
import { buckets, clip, compare, hourTotals, monday, streak, studiedBetween, sum, totalsByDay } from '../../shared/stats';
import { addDays, dayKey, dayStart, formatDuration } from '../../shared/time';
import type { StudyPiece } from '../../shared/types';
import { ChartCard } from '../analytics/ChartCard';
import { DailyChart, HoursChart, OTHER, type Series } from '../analytics/charts';
import { Garden } from '../analytics/Garden';
import { Heatmap } from '../analytics/Heatmap';
import { Goals, PeriodTile, StreakTile, SubjectBars } from '../analytics/summary';
import { Art, Bud, Divider } from '../decor/drawings';
import { messageOf, useApp } from '../state/app';

/** More colours than this in one bar cannot be told apart. */
const MAX_SERIES = 7;

type Range = '7' | '30' | '90' | 'year' | 'custom';
const RANGES: { id: Range; label: string }[] = [
  { id: '7', label: '7 days' },
  { id: '30', label: '30 days' },
  { id: '90', label: '90 days' },
  { id: 'year', label: 'This year' },
  { id: 'custom', label: 'Custom' },
];

const field = 'h-9 rounded-lg border border-raised bg-card px-2.5';

/** All study time, refreshed every minute so a running session keeps counting. */
function useStudyTime(): { pieces: StudyPiece[]; now: number } | null {
  const [state, setState] = useState<{ pieces: StudyPiece[]; now: number } | null>(null);
  useEffect(() => {
    let current = true;
    const load = () =>
      window.dusk.getStudyTime().then(
        (pieces) => current && setState({ pieces, now: Date.now() }),
        (e: unknown) => useApp.getState().notify(messageOf(e), { error: true }),
      );
    void load();
    const id = setInterval(() => void load(), 60_000);
    return () => {
      current = false;
      clearInterval(id);
    };
  }, []);
  return state;
}

export function Analytics() {
  const study = useStudyTime();
  if (!study) return null;
  if (study.pieces.length === 0) {
    return (
      <div className="mx-auto max-w-lg pt-14 text-center">
        <Bud className="mx-auto mb-5 w-28" />
        <h1 className="font-display text-3xl">Nothing to show yet</h1>
        <p className="mt-2 text-muted">Finish a study session and your time, streaks and goals will appear here.</p>
      </div>
    );
  }
  return <Dashboard all={study.pieces} now={study.now} />;
}

function Dashboard({ all, now }: { all: StudyPiece[]; now: number }) {
  const subjects = useApp((s) => s.subjects);
  const today = dayKey(now);
  const [subjectId, setSubjectId] = useState<number | null>(null);
  const [range, setRange] = useState<Range>('30');
  const [custom, setCustom] = useState({ from: addDays(today, -29), to: today });

  const pieces = useMemo(() => (subjectId === null ? all : all.filter((p) => p.subjectId === subjectId)), [all, subjectId]);
  const totals = useMemo(() => totalsByDay(pieces), [pieces]);
  const comparison = compare(pieces, now);
  const weekStart = dayStart(monday(today));

  const preset = { '7': addDays(today, -6), '30': addDays(today, -29), '90': addDays(today, -89), year: `${today.slice(0, 4)}-01-01` };
  const from = range === 'custom' ? custom.from : preset[range];
  const to = range === 'custom' ? custom.to : today;
  const inRange = clip(pieces, dayStart(from), dayStart(addDays(to, 1)));
  const total = sum(inRange.map((p) => p.end - p.start));
  const sessions = new Set(inRange.map((p) => p.sessionId)).size;

  const perSubject = subjects
    .map((subject) => ({ subject, ms: sum(inRange.filter((p) => p.subjectId === subject.id).map((p) => p.end - p.start)) }))
    .filter((r) => r.ms > 0)
    .sort((a, b) => b.ms - a.ms);
  // Fixed order, so a subject keeps its place in the bars whatever the period.
  const kept = new Set(perSubject.slice(0, perSubject.length > MAX_SERIES + 1 ? MAX_SERIES : undefined).map((r) => r.subject.id));
  const series: Series[] = subjects.filter((s) => kept.has(s.id)).sort((a, b) => a.id - b.id);
  if (kept.size < perSubject.length) series.push({ id: OTHER, name: 'Other subjects', color: 'var(--muted)' });

  const goals = subjects
    .filter((s) => !s.archived && s.weeklyGoalMinutes !== null && (subjectId === null || s.id === subjectId))
    .map((subject) => ({ subject, ms: studiedBetween(all.filter((p) => p.subjectId === subject.id), weekStart, now) }));

  return (
    <div className="relative -mr-4 h-full overflow-y-auto pr-4">
      <div className="grid grid-cols-1 gap-5">
        <header className="flex items-center justify-between gap-4">
          <h1 className="flex items-center gap-3 font-display text-3xl">Analytics <Art name="flower" /></h1>
          <select aria-label="Subject" className={`${field} max-w-64`} value={subjectId ?? ''} onChange={(e) => setSubjectId(Number(e.target.value) || null)}>
            <option value="">All subjects</option>
            {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </header>

        <div className="grid grid-cols-4 gap-5">
          <PeriodTile label="Today" comparison={comparison.day} before="yesterday by this time" />
          <PeriodTile label="This week" comparison={comparison.week} before="last week by this time" />
          <PeriodTile label="This month" comparison={comparison.month} before="last month by this time" />
          <StreakTile streak={streak(totals.keys(), today)} />
        </div>
        <Garden totals={totals} today={today} />
        <Goals rows={goals} />
        <Heatmap totals={totals} today={today} />

        <Divider />
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <fieldset className="flex rounded-xl bg-card p-1">
            <legend className="sr-only">Period</legend>
            {RANGES.map(({ id, label }) => (
              <label
                key={id}
                className={`relative flex h-8 cursor-pointer items-center rounded-lg px-3 font-display text-sm font-semibold transition has-focus-visible:outline-2 has-focus-visible:outline-accent ${
                  id === range ? 'bg-selected text-on-selected' : 'text-muted hover:text-text'
                }`}
              >
                <input type="radio" name="range" className="absolute opacity-0" checked={id === range} onChange={() => setRange(id)} />
                {label}
              </label>
            ))}
          </fieldset>
          {range === 'custom' && (
            <div className="flex items-center gap-2 text-sm text-muted">
              <input type="date" aria-label="From" className={`${field} text-text`} max={custom.to} value={custom.from} onChange={(e) => e.target.value && e.target.value <= custom.to && setCustom({ ...custom, from: e.target.value })} />
              to
              <input type="date" aria-label="To" className={`${field} text-text`} min={custom.from} max={today} value={custom.to} onChange={(e) => e.target.value >= custom.from && e.target.value <= today && setCustom({ ...custom, to: e.target.value })} />
            </div>
          )}
          {sessions > 0 && (
            <p className="digits ml-auto text-muted">
              <span className="font-semibold text-text">{formatDuration(total)}</span> in {sessions} {sessions === 1 ? 'session' : 'sessions'},{' '}
              <span className="font-semibold text-text">{formatDuration(total / sessions)}</span> on average
            </p>
          )}
        </div>

        {total === 0 ? (
          <p className="rounded-3xl bg-card px-6 py-10 text-center text-muted">No study in this period.</p>
        ) : (
          <>
            <DailyChart buckets={buckets(totalsByDay(inRange), from, to)} series={series} />
            <div className="grid grid-cols-2 gap-5">
              <ChartCard title="Time per subject" table={{ head: ['Subject', 'Time', 'Share'], rows: perSubject.map((r) => [r.subject.name, formatDuration(r.ms), `${Math.round((r.ms / total) * 100)}%`]) }}>
                <SubjectBars rows={perSubject} />
              </ChartCard>
              <HoursChart hours={hourTotals(inRange)} />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
