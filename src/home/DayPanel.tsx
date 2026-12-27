import { FileText, PenLine, Trash2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { dayKey, formatDuration, type Day } from '../../shared/time';
import type { Session, Task } from '../../shared/types';
import { Button, Dialog, IconButton } from '../components/ui';
import { clockTime, dayLabel } from '../lib/dates';
import { useApp } from '../state/app';
import { TaskDialog } from '../tasks/TaskDialog';
import { TaskRow } from './TaskRow';
import { SubjectMark } from '../decor/Sticker';
import { CornerFlowers } from '../decor/drawings';

/** Everything that belongs to the day chosen on the calendar. */
export function DayPanel({ day, date, now }: { day: Day | undefined; date: string; now: number }) {
  const notes = useApp((s) => s.notes).filter((n) => n.sessionId === null && dayKey(n.date) === date);
  const tasks = useApp((s) => s.tasks).filter((t) => t.due === date);
  const { openNote, deleteSession, openNoteById, setPage } = useApp.getState();
  const [deleting, setDeleting] = useState<Session | null>(null);
  const [editing, setEditing] = useState<Task | null>(null);
  const empty = !day && notes.length === 0 && tasks.length === 0;

  return (
    <section aria-label="Selected day" className="relative flex min-h-0 flex-1 flex-col rounded-3xl bg-card py-5">
      <header className="flex items-baseline justify-between px-6">
        <h2 className="font-display text-2xl">{dayLabel(date, now, true)}</h2>
        {day && <span className="digits text-muted">{formatDuration(day.total)}</span>}
      </header>
      <div className="mt-2 min-h-0 flex-1 overflow-y-auto px-3">
        {empty && (
          <p className="px-3 text-muted">
            {date === dayKey(now) ? 'Your sessions, notes and tasks of the day will appear here.' : 'Nothing on this day.'}
          </p>
        )}
        {day && (
          <Group title="Sessions">
            {day.entries.map(({ session, ms, pieces, continued }) => (
              <li key={session.id} className="group flex items-center gap-3 rounded-xl px-3 py-2 transition hover:bg-bg">
                <SubjectMark id={session.subjectId} color={session.subjectColor} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{session.topicName}</p>
                  <p className="truncate text-sm text-muted">
                    <span className="digits">
                      {continued ? 'After midnight' : clockTime(pieces[0]?.from ?? session.startedAt)}, {formatDuration(ms)}
                    </span>
                    , {session.subjectName}
                  </p>
                </div>
                <IconButton
                  label={`Delete ${session.topicName}`}
                  className="-ml-3 w-0! overflow-hidden opacity-0 group-focus-within:ml-0 group-focus-within:w-9! group-focus-within:opacity-100 group-hover:ml-0 group-hover:w-9! group-hover:opacity-100"
                  onClick={() => setDeleting(session)}
                >
                  <Trash2 size={16} />
                </IconButton>
                <Button
                  variant="quiet"
                  className={`h-9 px-3 text-sm ${session.noteId === null ? 'border border-raised text-text' : ''}`}
                  onClick={() => openNote(session)}
                >
                  {session.noteId === null ? <PenLine size={15} /> : <FileText size={15} />}
                  {session.noteId === null ? 'Add note' : 'Note'}
                </Button>
              </li>
            ))}
          </Group>
        )}
        {tasks.length > 0 && (
          <Group title="Tasks due">
            {tasks.map((t) => <TaskRow key={t.id} task={t} now={now} showDue={false} onEdit={() => setEditing(t)} />)}
          </Group>
        )}
        {notes.length > 0 && (
          <Group title="Other notes">
            {notes.map((n) => (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => {
                    openNoteById(n.id);
                    setPage('notes');
                  }}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition hover:bg-bg"
                >
                  <SubjectMark id={n.subjectId} color={n.subjectColor} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{n.topicName}</span>
                    <span className="block truncate text-sm text-muted">{n.preview || n.subjectName}</span>
                  </span>
                </button>
              </li>
            ))}
          </Group>
        )}
      </div>
      {empty && <CornerFlowers className="absolute right-3 bottom-0" />}
      {editing && <TaskDialog task={editing} onClose={() => setEditing(null)} />}
      {deleting && (
        <Dialog
          title="Delete this session?"
          onCancel={() => setDeleting(null)}
          actions={
            <>
              <Button variant="quiet" onClick={() => setDeleting(null)}>Cancel</Button>
              <Button
                variant="danger"
                onClick={() => {
                  setDeleting(null);
                  void deleteSession(deleting);
                }}
              >
                Delete session
              </Button>
            </>
          }
        >
          “{deleting.topicName}”{deleting.noteId === null ? ' will be removed from your history.' : ' and its note will be removed from your history.'}
        </Dialog>
      )}
    </section>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mb-3">
      <h3 className="px-3 py-1 text-sm text-muted">{title}</h3>
      <ul>{children}</ul>
    </div>
  );
}
