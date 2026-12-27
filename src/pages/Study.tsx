import { useMemo } from 'react';
import { dayKey, groupByDay } from '../../shared/time';
import { History } from '../components/History';
import { StudyCard } from '../components/StudyCard';
import { useNow } from '../lib/useNow';
import { useApp } from '../state/app';

export function Study() {
  const sessions = useApp((s) => s.sessions);
  const active = useApp((s) => s.timer.active);
  const running = active?.status === 'running';
  // Idle, a slow refresh is enough to move "Today" along at midnight.
  const now = useNow(true, running ? 250 : 30_000);
  const history = useMemo(() => groupByDay(sessions, 0), [sessions]);
  const today = groupByDay(
    active ? [active, ...sessions.slice(0, 50)] : sessions.slice(0, 50),
    now,
  ).find((d) => d.key === dayKey(now));

  return (
    <div className="grid h-full min-h-0 grid-cols-[minmax(0,1.7fr)_minmax(20rem,1fr)] gap-5">
      <StudyCard today={today} now={now} />
      <History days={history} now={now} />
    </div>
  );
}
