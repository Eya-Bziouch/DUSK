import { useEffect, useMemo } from 'react';
import { dayKey, groupByDay } from '../../shared/time';
import { StudyCard } from '../components/StudyCard';
import { Calendar } from '../home/Calendar';
import { DayPanel } from '../home/DayPanel';
import { Scratchpad } from '../home/Scratchpad';
import { TaskPanel } from '../home/TaskPanel';
import { useNow } from '../lib/useNow';
import { useApp } from '../state/app';

export function Study() {
  const monthSessions = useApp((s) => s.monthSessions);
  const todaySessions = useApp((s) => s.todaySessions);
  const selectedDay = useApp((s) => s.selectedDay);
  const active = useApp((s) => s.timer.active);
  // Idle, a slow refresh is enough to move "Today" along at midnight. A break also counts down.
  const now = useNow(true, active ? 250 : 30_000);
  const today = dayKey(now);
  const days = useMemo(() => new Map(groupByDay(monthSessions, 0).map((d) => [d.key, d])), [monthSessions]);
  const todaySoFar = groupByDay(active ? [active, ...todaySessions] : todaySessions, now).find((d) => d.key === today);
  const date = selectedDay ?? today;

  useEffect(() => {
    const { selectedDay: chosen, selectDay, refresh } = useApp.getState();
    if (chosen === null) void selectDay(null);
    void refresh();
  }, [today]);

  return (
    <div className="-mr-4 h-full overflow-y-auto pr-4">
      <div className="grid min-h-full grid-cols-[minmax(0,1.7fr)_minmax(20rem,1fr)] gap-5">
        <div className="flex min-w-0 flex-col gap-5">
          <StudyCard today={todaySoFar} now={now} />
          <div className="grid min-h-0 shrink-0 grow basis-56 grid-cols-2 grid-rows-[minmax(0,1fr)] gap-5">
            <TaskPanel now={now} />
            <Scratchpad />
          </div>
        </div>
        {/* Follows the height of the left side and scrolls inside. */}
        <div className="relative">
          <div className="absolute inset-0 flex flex-col gap-5">
            <Calendar days={days} now={now} />
            <DayPanel day={days.get(date)} date={date} now={now} />
          </div>
        </div>
      </div>
    </div>
  );
}
