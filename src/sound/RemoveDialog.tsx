import { APP_NAME } from '../../shared/app';
import { Button, Dialog } from '../components/ui';

export function RemoveDialog({ name, onRemove, onCancel }: { name: string; onRemove: () => void; onCancel: () => void }) {
  return (
    <Dialog
      title="Remove from the list?"
      onCancel={onCancel}
      actions={
        <>
          <Button variant="quiet" onClick={onCancel}>Cancel</Button>
          <Button variant="danger" onClick={onRemove}>Remove</Button>
        </>
      }
    >
      “{name}” will be removed from {APP_NAME}.
    </Dialog>
  );
}
