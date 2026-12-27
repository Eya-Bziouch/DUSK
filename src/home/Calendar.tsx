import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { KeyboardEvent } from 'react';
import { addDays, addMonths, dayKey, dayStart, monthDays, type Day } from '../../shared/time';
import { Button, Dot, IconButton } from '../components/ui';
import { longDate } from '../lib/dates';
import { useApp } from '../state/app';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MOVES: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };

/** Dots show the subjects studied that day. A small square means a task is due. */
export function Calendar({ days, now }: { days: Map<string, Day>; now: number }) {
  const month = useApp((s) => s.month);
  const selectedDay = useApp((s) => s.selectedDay);
  const tasks = useApp((s) => s.tasks);
  const { selectDay } = useApp.getState();
  const today = dayKey(now);
  const selected = selectedDay ?? today;
  const due = new Set(tasks.filter((t) => t.status !== 'done').map((t) => t.due));
  const grid = monthDays(month);
  const choose = (day: string) => selectDay(day === today ? null : day);
  const turn = (by: number) => {
    const next = addMonths(month, by);
    void choose(next === today.slice(0, 7) ? today : `${next}-01`);
  };

  const onKey = (e: KeyboardEvent, day: string) => {
    const move = MOVES[e.key];
    if (!move) return;
    e.preventDefault();
    const next = addDays(day, move);
    void choose(next).then(() => document.querySelector<HTMLElement>(`[data-day="${next}"]`)?.focus());
  };

  return (
    <section aria-label="Calendar" className="rounded-3xl bg-card px-5 pt-4 pb-3">
      <header className="flex items-center gap-1 pl-1">
        <h2 aria-live="polite" className="mr-auto font-display text-2xl">
          {new Date(dayStart(`${month}-01`)).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}
        </h2>
        {selected !== today && <Button variant="quiet" className="h-9 px-3 text-sm" onClick={() => void selectDay(null)}>Today</Button>}
        <IconButton label="Previous month" onClick={() => turn(-1)}><ChevronLeft size={18} /></IconButton>
        <IconButton label="Next month" onClick={() => turn(1)}><ChevronRight size={18} /></IconButton>
      </header>
      <div aria-hidden className="mt-2 grid grid-cols-7 text-center text-xs text-muted">
        {WEEKDAYS.map((d) => <span key={d}>{d}</span>)}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-0.5">
        {grid.map((day) => {
          const entries = days.get(day)?.entries ?? [];
          const colors = [...new Set(entries.map((e) => e.session.subjectColor))].slice(0, 3);
          const isDue = due.has(day);
          const label = [
            longDate(dayStart(day)),
            entries.length > 0 && `${entries.length} ${entries.length === 1 ? 'session' : 'sessions'}`,
            isDue && 'task due',
          ];
          return (
            <button
              key={day}
              type="button"
              data-day={day}
              tabIndex={day === selected ? 0 : -1}
              aria-label={label.filter(Boolean).join(', ')}
              aria-pressed={day === selected}
              aria-current={day === today ? 'date' : undefined}
              onClick={() => void choose(day)}
              onKeyDown={(e) => onKey(e, day)}
              className={`flex h-11 flex-col items-center gap-0.5 rounded-lg pt-1 transition ${
                day === selected ? 'bg-selected text-on-selected' : day.slice(0, 7) === month ? 'hover:bg-bg' : 'text-muted hover:bg-bg'
              }`}
            >
              <span className={`digits grid h-6 min-w-6 place-items-center rounded-full px-1 text-sm ${day === today ? 'bg-primary font-semibold text-on-primary' : ''}`}>
                {Number(day.slice(8))}
              </span>
              <span className="flex h-2 items-center gap-0.5">
                {colors.map((c) => <Dot key={c} color={c} className={`size-1.5! ${day === selected ? 'ring-1 ring-on-selected' : ''}`} />)}
                {isDue && <span className="size-1.5 rounded-[1px] border border-current" />}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
