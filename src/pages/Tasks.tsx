import { Play, Plus } from 'lucide-react';
import { useState, type DragEvent, type KeyboardEvent } from 'react';
import { TASK_STATUSES, type Task, type TaskStatus } from '../../shared/types';
import { IconButton } from '../components/ui';
import { useNow } from '../lib/useNow';
import { useApp } from '../state/app';
import { TaskDetails } from '../tasks/TaskDetails';
import { STATUS_LABELS, TaskDialog } from '../tasks/TaskDialog';
import { Bud } from '../decor/drawings';

/** Older finished tasks stay hidden until asked for. */
const DONE_SHOWN = 20;

const EMPTY: Record<TaskStatus, string> = {
  todo: 'Add what you need to do, with a due date if it has one.',
  doing: 'Drag a task here, or start a session from it.',
  done: 'Finished tasks are kept here.',
};

interface Place {
  status: TaskStatus;
  index: number;
}

export function Tasks() {
  const tasks = useApp((s) => s.tasks);
  const { moveTask } = useApp.getState();
  const now = useNow(true, 60_000);
  const [dragging, setDragging] = useState<Task | null>(null);
  const [place, setPlace] = useState<Place | null>(null);
  const [dialog, setDialog] = useState<{ task?: Task; status?: TaskStatus } | null>(null);
  const [allDone, setAllDone] = useState(false);

  const finish = () => {
    setDragging(null);
    setPlace(null);
  };

  /** The position among the other cards of the column where the card would land. */
  const placeAt = (e: DragEvent<HTMLElement>, status: TaskStatus): Place => {
    const cards = [...e.currentTarget.querySelectorAll('[data-task]')].filter((c) => c.getAttribute('data-task') !== String(dragging?.id));
    const index = cards.findIndex((c) => {
      const r = c.getBoundingClientRect();
      return e.clientY < r.top + r.height / 2;
    });
    return { status, index: index < 0 ? cards.length : index };
  };

  const onKey = (e: KeyboardEvent, task: Task, index: number) => {
    if (!e.altKey) return;
    const column = TASK_STATUSES.indexOf(task.status);
    const side = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    const step = { ArrowUp: -1, ArrowDown: 1 }[e.key];
    const status = side ? TASK_STATUSES[column + side] : task.status;
    if ((!side && !step) || !status || index + (step ?? 0) < 0) return;
    e.preventDefault();
    void moveTask(task, status, step ? index + step : undefined).then(() =>
      document.querySelector<HTMLElement>(`[data-task="${task.id}"] button`)?.focus(),
    );
  };

  return (
    <div className="grid h-full min-h-0 grid-cols-3 gap-5">
      {TASK_STATUSES.map((status) => {
        const column = tasks.filter((t) => t.status === status);
        const shown = status === 'done' && !allDone ? column.slice(0, DONE_SHOWN) : column;
        const others = shown.filter((t) => t.id !== dragging?.id);
        const target = place?.status === status ? place.index : null;
        return (
          <section
            key={status}
            aria-label={STATUS_LABELS[status]}
            onDragOver={(e) => {
              if (!dragging) return;
              e.preventDefault();
              const next = placeAt(e, status);
              if (next.status !== place?.status || next.index !== place.index) setPlace(next);
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setPlace(null);
            }}
            onDrop={(e) => {
              if (!dragging) return;
              e.preventDefault();
              const { index } = placeAt(e, status);
              void moveTask(dragging, status, index);
              finish();
            }}
            className="flex min-h-0 flex-col rounded-3xl bg-card py-5"
          >
            <header className="flex min-h-9 items-center gap-2.5 pr-4 pl-6">
              <h1 className="font-display text-2xl">{STATUS_LABELS[status]}</h1>
              {column.length > 0 && <span className="digits text-muted">{column.length}</span>}
              {status !== 'done' && (
                <IconButton label={`Add a task to ${STATUS_LABELS[status]}`} className="ml-auto" onClick={() => setDialog({ status })}><Plus size={19} /></IconButton>
              )}
            </header>
            <div className="mt-3 min-h-0 flex-1 overflow-y-auto px-4 pb-1">
              {tasks.length === 0 && status === 'todo' && <Bud className="mx-auto mt-6 mb-5 w-24" />}
              {column.length === 0 && target === null && <p className="px-2 text-muted">{EMPTY[status]}</p>}
              <ul>
                {shown.map((task, i) => (
                  <li
                    key={task.id}
                    data-task={task.id}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', task.title);
                      setDragging(task);
                    }}
                    onDragEnd={finish}
                    className={`group relative mb-2 flex cursor-grab items-start gap-1 rounded-xl bg-bg py-3 pr-2 pl-4 ${task.id === dragging?.id ? 'opacity-40' : ''}`}
                  >
                    {target !== null && others[target]?.id === task.id && <DropLine className="-top-1.5" />}
                    {target === others.length && others.at(-1)?.id === task.id && <DropLine className="-bottom-1.5" />}
                    <button
                      type="button"
                      title="Edit. Alt and the arrow keys move it."
                      aria-keyshortcuts="Alt+ArrowLeft Alt+ArrowRight Alt+ArrowUp Alt+ArrowDown"
                      onClick={() => setDialog({ task })}
                      onKeyDown={(e) => onKey(e, task, i)}
                      className="min-w-0 flex-1 rounded-md text-left"
                    >
                      <span className={`block font-medium break-words ${status === 'done' ? 'text-muted line-through' : ''}`}>{task.title}</span>
                      <TaskDetails task={task} now={now} />
                    </button>
                    {status !== 'done' && (
                      <IconButton label={`Study ${task.title}`} className="-my-1" onClick={() => useApp.getState().chooseTask(task)}><Play size={16} /></IconButton>
                    )}
                  </li>
                ))}
              </ul>
              {target !== null && others.length === 0 && <div className="h-14 rounded-xl border border-dashed border-accent" />}
              {shown.length < column.length && (
                <button type="button" className="h-9 w-full rounded-lg text-muted hover:text-text" onClick={() => setAllDone(true)}>
                  Show {column.length - shown.length} older
                </button>
              )}
            </div>
          </section>
        );
      })}
      {dialog && <TaskDialog {...dialog} onClose={() => setDialog(null)} />}
    </div>
  );
}

const DropLine = ({ className }: { className: string }) => (
  <span aria-hidden className={`absolute inset-x-0 h-0.5 rounded-full bg-accent ${className}`} />
);
