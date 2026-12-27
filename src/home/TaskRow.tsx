import { Play } from 'lucide-react';
import type { Task } from '../../shared/types';
import { IconButton } from '../components/ui';
import { useApp } from '../state/app';
import { TaskDetails } from '../tasks/TaskDetails';

export function TaskRow({ task, now, showDue, onEdit }: { task: Task; now: number; showDue?: boolean; onEdit: () => void }) {
  const { completeTask, moveTask, chooseTask } = useApp.getState();
  const done = task.status === 'done';
  return (
    <li className="group flex items-start gap-3 rounded-xl px-3 py-1.5 transition hover:bg-bg">
      <input
        type="checkbox"
        aria-label={`Done: ${task.title}`}
        className="mt-1 size-4 shrink-0 cursor-pointer accent-(--success)"
        checked={done}
        onChange={() => void (done ? moveTask(task, 'todo') : completeTask(task))}
      />
      <button type="button" title="Edit" onClick={onEdit} className="min-w-0 flex-1 rounded-md text-left">
        <span className={`block break-words ${done ? 'text-muted line-through' : ''}`}>{task.title}</span>
        <TaskDetails task={task} now={now} showDue={showDue} />
      </button>
      {!done && (
        <IconButton label={`Study ${task.title}`} className="-my-1 size-8 opacity-0 group-hover:opacity-100 focus-visible:opacity-100" onClick={() => chooseTask(task)}>
          <Play size={15} />
        </IconButton>
      )}
    </li>
  );
}
