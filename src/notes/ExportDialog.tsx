import { useState } from 'react';
import { Button, Dialog, inputClass } from '../components/ui';
import { useApp } from '../state/app';

export function ExportDialog({ onClose }: { onClose: () => void }) {
  const notes = useApp((s) => s.notes);
  const [choice, setChoice] = useState('all');
  const subjects = [...new Map(notes.map((n) => [n.subjectId, n.subjectName]))].sort((a, b) => a[1].localeCompare(b[1]));
  return (
    <Dialog
      title="Export to Markdown"
      onCancel={onClose}
      actions={
        <>
          <Button variant="quiet" onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            onClick={() => {
              onClose();
              void useApp.getState().exportNotes(choice === 'all' ? { kind: 'all' } : { kind: 'subject', id: Number(choice) });
            }}
          >
            Choose folder
          </Button>
        </>
      }
    >
      <p>Each subject gets its own folder, with one file per note and its images. Export to the same folder again to update it.</p>
      <label className="mt-4 grid gap-1.5 font-display text-sm font-semibold text-text">
        What to export
        <select className={inputClass} value={choice} onChange={(e) => setChoice(e.target.value)}>
          <option value="all">All notes ({notes.length})</option>
          {subjects.map(([id, name]) => (
            <option key={id} value={id}>{name} ({notes.filter((n) => n.subjectId === id).length})</option>
          ))}
        </select>
      </label>
    </Dialog>
  );
}
