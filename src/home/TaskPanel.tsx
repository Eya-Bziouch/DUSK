import { Plus } from 'lucide-react';
import { useState } from 'react';
import { addDays, dayKey } from '../../shared/time';
import type { Task } from '../../shared/types';
import { Button, inputClass } from '../components/ui';
import { useApp } from '../state/app';
import { TaskDialog } from '../tasks/TaskDialog';
import { TaskRow } from './TaskRow';
import { Bud } from '../decor/drawings';

type Due = 'today' | 'tomorrow' | 'none';

/** Open tasks by urgency, with a quick way to add one. */
export function TaskPanel({ now }: { now: number }) {
  const tasks = useApp((s) => s.tasks);
  const [title, setTitle] = useState('');
  const [due, setDue] = useState<Due>('today');
  const [editing, setEditing] = useState<Task | null>(null);
  const today = dayKey(now);
  const open = tasks.filter((t) => t.status !== 'done');
  const byDue = (a: Task, b: Task) => (a.due ?? '9').localeCompare(b.due ?? '9');
  const groups = [
    { title: 'Overdue', tasks: open.filter((t) => t.due !== null && t.due < today).sort(byDue) },
    { title: 'Today', tasks: open.filter((t) => t.due === today) },
    { title: 'Later', tasks: open.filter((t) => t.due === null || t.due > today).sort(byDue) },
  ].filter((g) => g.tasks.length > 0);

  return (
    <section aria-label="Tasks" className="flex min-h-0 flex-col rounded-3xl bg-card pt-5 pb-4">
      <h2 className="px-6 font-display text-2xl">Tasks</h2>
      <form
        className="mt-3 flex gap-2 px-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim()) return;
          const day = { today, tomorrow: addDays(today, 1), none: null }[due];
          void useApp
            .getState()
            .saveTask(null, { title, subjectId: null, status: 'todo', due: day, priority: 'normal' })
            .then((ok) => ok && setTitle(''));
        }}
      >
        <input aria-label="New task" className={`${inputClass} h-10! min-w-0`} maxLength={120} placeholder="Add a task" value={title} onChange={(e) => setTitle(e.target.value)} />
        <select aria-label="Due" className="h-10 shrink-0 rounded-xl border border-raised bg-bg px-2 text-sm" value={due} onChange={(e) => setDue(e.target.value as Due)}>
          <option value="today">Today</option>
          <option value="tomorrow">Tomorrow</option>
          <option value="none">No date</option>
        </select>
        <Button type="submit" aria-label="Add task" title="Add task" className="w-10 px-0!" disabled={!title.trim()}><Plus size={18} /></Button>
      </form>
      <div className="mt-3 min-h-0 flex-1 overflow-y-auto px-3">
        {tasks.length === 0 && <Bud className="float-right mr-3 ml-4 w-16" />}
        {groups.length === 0 && <p className="px-3 text-muted">{tasks.length === 0 ? 'Add your first task above. Click a task to give it a subject.' : 'Nothing left to do.'}</p>}
        {groups.map((g) => (
          <div key={g.title} className="mb-3">
            <h3 className={`px-3 py-1 text-sm ${g.title === 'Overdue' ? 'text-danger' : 'text-muted'}`}>{g.title}</h3>
            <ul>{g.tasks.map((t) => <TaskRow key={t.id} task={t} now={now} showDue={g.title !== 'Today'} onEdit={() => setEditing(t)} />)}</ul>
          </div>
        ))}
      </div>
      {editing && <TaskDialog task={editing} onClose={() => setEditing(null)} />}
    </section>
  );
}
