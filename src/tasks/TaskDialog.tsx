import { useState } from 'react';
import type { Priority, Task, TaskInput, TaskStatus } from '../../shared/types';
import { Button, Dialog, inputClass } from '../components/ui';
import { useApp } from '../state/app';

export const STATUS_LABELS: Record<TaskStatus, string> = { todo: 'To do', doing: 'Doing', done: 'Done' };
const PRIORITY_LABELS: Record<Priority, string> = { low: 'Low', normal: 'Normal', high: 'High' };

/** Creates a task in a column, or edits an existing one. */
export function TaskDialog({ task, status = 'todo', onClose }: { task?: Task; status?: TaskStatus; onClose: () => void }) {
  const subjects = useApp((s) => s.subjects).filter((s) => !s.archived || s.id === task?.subjectId);
  const { saveTask, deleteTask } = useApp.getState();
  const [input, setInput] = useState<TaskInput>(
    task ?? { title: '', subjectId: null, status, due: null, priority: 'normal' },
  );
  const [deleting, setDeleting] = useState(false);
  const change = (changes: Partial<TaskInput>) => setInput({ ...input, ...changes });

  if (task && deleting) {
    return (
      <Dialog
        key="delete"
        title="Delete this task?"
        onCancel={() => setDeleting(false)}
        actions={
          <>
            <Button variant="quiet" onClick={() => setDeleting(false)}>Cancel</Button>
            <Button
              variant="danger"
              onClick={() => {
                onClose();
                void deleteTask(task);
              }}
            >
              Delete task
            </Button>
          </>
        }
      >
        “{task.title}” will be removed. Sessions you studied for it are kept.
      </Dialog>
    );
  }

  return (
    <Dialog key="edit" title={task ? 'Edit task' : 'New task'} actions={null} onCancel={onClose}>
      <form
        className="grid grid-cols-2 gap-4 pt-3 text-text"
        onSubmit={(e) => {
          e.preventDefault();
          void saveTask(task?.id ?? null, input).then((ok) => ok && onClose());
        }}
      >
        <label className="col-span-2 grid gap-1.5 font-display text-sm font-semibold">
          Task
          <input autoFocus={!task} className={inputClass} maxLength={120} value={input.title} onChange={(e) => change({ title: e.target.value })} placeholder="For example: Exercise sheet 4" />
        </label>
        <label className="grid gap-1.5 font-display text-sm font-semibold">
          Subject
          <select className={inputClass} value={input.subjectId ?? ''} onChange={(e) => change({ subjectId: Number(e.target.value) || null })}>
            <option value="">No subject</option>
            {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        <label className="grid gap-1.5 font-display text-sm font-semibold">
          Due date
          <input type="date" className={inputClass} value={input.due ?? ''} onChange={(e) => change({ due: e.target.value || null })} />
        </label>
        <label className="grid gap-1.5 font-display text-sm font-semibold">
          Priority
          <select className={inputClass} value={input.priority} onChange={(e) => change({ priority: e.target.value as Priority })}>
            {(['high', 'normal', 'low'] as const).map((p) => <option key={p} value={p}>{PRIORITY_LABELS[p]}</option>)}
          </select>
        </label>
        <label className="grid gap-1.5 font-display text-sm font-semibold">
          Column
          <select className={inputClass} value={input.status} onChange={(e) => change({ status: e.target.value as TaskStatus })}>
            {(['todo', 'doing', 'done'] as const).map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
          </select>
        </label>
        <div className="col-span-2 mt-2 flex gap-2">
          {task && <Button variant="quiet" className="mr-auto" onClick={() => setDeleting(true)}>Delete</Button>}
          <Button variant="quiet" className={task ? '' : 'ml-auto'} onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={!input.title.trim()}>{task ? 'Save' : 'Add task'}</Button>
        </div>
      </form>
    </Dialog>
  );
}
