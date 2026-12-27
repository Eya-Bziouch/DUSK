import { FileText, PenLine, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { dayKey, formatDuration, startOfDay, type Day } from '../../shared/time';
import type { Session } from '../../shared/types';
import { useApp } from '../state/app';
import { Button, Dialog, Dot, IconButton } from './ui';

function dayLabel(key: string, now: number): string {
  if (key === dayKey(now)) return 'Today';
  if (key === dayKey(startOfDay(now) - 1)) return 'Yesterday';
  const [y, m, d] = key.split('-').map(Number) as [number, number, number];
  const date = new Date(y, m - 1, d);
  const year = y === new Date(now).getFullYear() ? undefined : 'numeric';
  return date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year });
}

const clock = (t: number) => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

export function History({ days, now }: { days: Day[]; now: number }) {
  const { openNote, deleteSession, showOlder } = useApp.getState();
  const hasMore = useApp((s) => s.hasMore);
  const [deleting, setDeleting] = useState<Session | null>(null);

  return (
    <section aria-label="Session history" className="flex min-h-0 flex-col rounded-3xl bg-card py-6">
      <h2 className="px-6 font-serif text-2xl">Sessions</h2>
      <div className="mt-3 min-h-0 flex-1 overflow-y-auto px-3">
        {days.length === 0 && (
          <p className="px-3 text-muted">Your finished sessions and their notes will appear here.</p>
        )}
        {days.map((day) => (
          <div key={day.key} className="mb-5">
            <h3 className="flex justify-between px-3 py-1.5 text-sm text-muted">
              <span>{dayLabel(day.key, now)}</span>
              <span className="digits">{formatDuration(day.total)}</span>
            </h3>
            <ul>
              {day.entries.map(({ session, ms, pieces, continued }) => (
                <li key={session.id} className="group flex items-center gap-3 rounded-xl px-3 py-2 transition hover:bg-bg">
                  <Dot color={session.subjectColor} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{session.topicName}</p>
                    <p className="truncate text-sm text-muted">
                      <span className="digits">
                        {continued ? 'After midnight' : clock(pieces[0]?.from ?? session.startedAt)}, {formatDuration(ms)}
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
            </ul>
          </div>
        ))}
        {hasMore && (
          <Button variant="quiet" className="w-full" onClick={() => void showOlder()}>Show older sessions</Button>
        )}
      </div>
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
