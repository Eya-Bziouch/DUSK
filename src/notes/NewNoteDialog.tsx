import { useEffect, useState } from 'react';
import type { Topic } from '../../shared/types';
import { Button, Dialog, inputClass } from '../components/ui';
import { useApp } from '../state/app';

export function NewNoteDialog({ onClose }: { onClose: () => void }) {
  const subjects = useApp((s) => s.subjects).filter((s) => !s.archived);
  const lastSubjectId = useApp((s) => s.lastSubjectId);
  const [subjectId, setSubjectId] = useState(lastSubjectId ?? subjects[0]?.id ?? 0);
  const [topic, setTopic] = useState('');
  const [topics, setTopics] = useState<Topic[]>([]);
  useEffect(() => {
    let current = true;
    void window.dusk.listTopics(subjectId).then((t) => current && setTopics(t));
    return () => {
      current = false;
    };
  }, [subjectId]);

  return (
    <Dialog title="New note" actions={null} onCancel={onClose}>
      <form
        className="grid gap-4 pt-3 text-text"
        onSubmit={(e) => {
          e.preventDefault();
          void useApp.getState().createNote(subjectId, topic).then((ok) => ok && onClose());
        }}
      >
        <label className="grid gap-1.5 font-display text-sm font-semibold">
          Subject
          <select className={inputClass} value={subjectId} onChange={(e) => setSubjectId(Number(e.target.value))}>
            {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        <label className="grid gap-1.5 font-display text-sm font-semibold">
          Topic
          <input autoFocus list="topics" className={inputClass} maxLength={120} value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Choose or type a topic" />
          <datalist id="topics">{topics.map((t) => <option key={t.id} value={t.name} />)}</datalist>
        </label>
        <div className="flex justify-end gap-2">
          <Button variant="quiet" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={!topic.trim()}>Create note</Button>
        </div>
      </form>
    </Dialog>
  );
}
