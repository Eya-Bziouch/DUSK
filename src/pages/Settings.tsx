import { Archive, ArchiveRestore, Pencil, Plus } from 'lucide-react';
import { useState } from 'react';
import type { Subject } from '../../shared/types';
import { SubjectForm } from '../components/SubjectForm';
import { Button, Dialog, Dot, IconButton } from '../components/ui';
import { useSound } from '../sound/store';
import { messageOf, useApp } from '../state/app';

export function Settings() {
  const subjects = useApp((s) => s.subjects);
  const { saveSubject, notify } = useApp.getState();
  const settings = useSound((s) => s.settings);
  const { changeSettings } = useSound.getState();
  const [editing, setEditing] = useState<Subject | 'new' | null>(null);

  const setArchived = (subject: Subject, archived: boolean) =>
    saveSubject(subject.id, { ...subject, archived }).then(
      () => notify(archived ? `${subject.name} archived. Its sessions and notes are kept.` : `${subject.name} is active again.`),
      (e: unknown) => notify(messageOf(e), { error: true }),
    );

  return (
    <div className="mx-auto h-full w-full max-w-2xl overflow-y-auto">
      <div className="flex items-end justify-between pb-5">
        <h1 className="font-serif text-3xl">Subjects</h1>
        <Button onClick={() => setEditing('new')}><Plus size={17} /> New subject</Button>
      </div>
      {subjects.length === 0 && <p className="text-muted">Add a subject to start tracking your study time.</p>}
      <ul className="grid gap-2">
        {subjects.map((s) => (
          <li key={s.id} className="flex items-center gap-4 rounded-2xl bg-card px-5 py-3">
            <Dot color={s.color} />
            <div className="min-w-0 flex-1">
              <p className={`truncate font-medium ${s.archived ? 'text-muted' : ''}`}>{s.name}</p>
              <p className="digits text-sm text-muted">
                {s.archived ? 'Archived' : s.weeklyGoalMinutes ? `Goal: ${+(s.weeklyGoalMinutes / 60).toFixed(2)} h a week` : 'No weekly goal'}
              </p>
            </div>
            <IconButton label={`Edit ${s.name}`} onClick={() => setEditing(s)}><Pencil size={16} /></IconButton>
            <IconButton label={s.archived ? `Restore ${s.name}` : `Archive ${s.name}`} onClick={() => void setArchived(s, !s.archived)}>
              {s.archived ? <ArchiveRestore size={17} /> : <Archive size={17} />}
            </IconButton>
          </li>
        ))}
      </ul>
      <h2 className="mt-10 mb-4 font-serif text-3xl">Sound</h2>
      <label className="mb-2 flex cursor-pointer items-center gap-4 rounded-2xl bg-card px-5 py-4">
        <span className="flex-1">
          <span className="block font-medium">Play a sound when a timer ends</span>
          <span className="text-sm text-muted">For a focus, a break and a countdown.</span>
        </span>
        <input
          type="checkbox"
          className="size-5 accent-(--accent)"
          checked={settings.chime}
          onChange={(e) => void changeSettings({ chime: e.target.checked })}
        />
      </label>
      <label className="flex cursor-pointer items-center gap-4 rounded-2xl bg-card px-5 py-4">
        <span className="flex-1">
          <span className="block font-medium">Pause Spotify when a video starts</span>
          <span className="text-sm text-muted">Otherwise both play together.</span>
        </span>
        <input
          type="checkbox"
          className="size-5 accent-(--accent)"
          checked={settings.pauseSpotifyForVideo}
          onChange={(e) => void changeSettings({ pauseSpotifyForVideo: e.target.checked })}
        />
      </label>
      {editing && (
        <Dialog title={editing === 'new' ? 'New subject' : 'Edit subject'} actions={null} onCancel={() => setEditing(null)}>
          <div className="pt-3 text-text">
            <SubjectForm subject={editing === 'new' ? undefined : editing} onCancel={() => setEditing(null)} onDone={() => setEditing(null)} />
          </div>
        </Dialog>
      )}
    </div>
  );
}
