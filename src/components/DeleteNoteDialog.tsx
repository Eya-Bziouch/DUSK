import { useApp } from '../state/app';
import { Button, Dialog } from './ui';

interface Props {
  noteId: number;
  hasSession: boolean;
  flush: () => Promise<boolean>;
  onCancel: () => void;
}

export function DeleteNoteDialog({ noteId, hasSession, flush, onCancel }: Props) {
  return (
    <Dialog
      title="Delete this note?"
      onCancel={onCancel}
      actions={
        <>
          <Button variant="quiet" onClick={onCancel}>Cancel</Button>
          <Button
            variant="danger"
            // Save first, so undo brings back the latest text.
            onClick={() => void flush().then((ok) => (ok ? useApp.getState().deleteNote(noteId) : undefined))}
          >
            Delete note
          </Button>
        </>
      }
    >
      {hasSession ? 'The session stays in your history, and you can write a new note for it.' : 'You can undo this right after.'}
    </Dialog>
  );
}
