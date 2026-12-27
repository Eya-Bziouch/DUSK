import { CalendarDays, Flag, Timer } from 'lucide-react';
import { dayKey, formatDuration, MINUTE } from '../../shared/time';
import type { Task } from '../../shared/types';
import { dayLabel } from '../lib/dates';
import { useApp } from '../state/app';
import { SubjectMark } from '../decor/Sticker';

/** The small line under a task's title. Renders nothing when there is nothing to say. */
export function TaskDetails({ task, now, showDue = true }: { task: Task; now: number; showDue?: boolean }) {
  const subject = useApp((s) => s.subjects).find((s) => s.id === task.subjectId);
  const overdue = task.due !== null && task.status !== 'done' && task.due < dayKey(now);
  const due = showDue ? task.due : null;
  if (!subject && !due && task.priority === 'normal' && task.studiedMs < MINUTE) return null;
  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm text-muted">
      {subject && <span className="flex min-w-0 items-center gap-1.5"><SubjectMark id={subject.id} color={subject.color} /><span className="truncate">{subject.name}</span></span>}
      {due && (
        <span className={`flex items-center gap-1.5 ${overdue ? 'text-danger' : ''}`}>
          <CalendarDays size={14} /> {overdue ? `Overdue, ${dayLabel(due, now)}` : dayLabel(due, now)}
        </span>
      )}
      {task.priority !== 'normal' && (
        <span className={`flex items-center gap-1.5 ${task.priority === 'high' ? 'font-medium text-text' : ''}`}>
          <Flag size={14} fill={task.priority === 'high' ? 'currentColor' : 'none'} /> {task.priority === 'high' ? 'High' : 'Low'}
        </span>
      )}
      {task.studiedMs >= MINUTE && <span className="digits flex items-center gap-1.5"><Timer size={14} /> {formatDuration(task.studiedMs)}</span>}
    </span>
  );
}
