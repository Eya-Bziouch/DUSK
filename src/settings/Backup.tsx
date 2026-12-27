import { useState } from 'react';
import type { BackupInfo } from '../../shared/types';
import { Button, Dialog } from '../components/ui';
import { longDate } from '../lib/dates';
import { attempt } from '../sound/store';
import { useApp } from '../state/app';
import { Row, Section } from './parts';

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

export function Backup() {
  const [found, setFound] = useState<BackupInfo | null>(null);
  const active = useApp((s) => s.timer.active !== null);
  const cancel = () => {
    setFound(null);
    void attempt(() => window.dusk.discardBackup());
  };
  return (
    <Section title="Backup">
      <Row title="Save a backup" detail="One file with your sessions, notes, images, tasks, habits and settings.">
        <Button onClick={() => void attempt(async () => {
          const file = await window.dusk.backUp();
          if (file) useApp.getState().notify(`Saved as ${file}`);
        })}>Save backup</Button>
      </Row>
      <Row title="Restore a backup" detail={active ? 'Stop the current session first.' : 'Replaces everything in the app with the backup.'}>
        <Button disabled={active} onClick={() => void attempt(async () => setFound(await window.dusk.chooseBackup()))}>Choose file</Button>
      </Row>
      {found && (
        <Dialog
          title="Replace your data with this backup?"
          onCancel={cancel}
          actions={
            <>
              <Button variant="quiet" onClick={cancel}>Cancel</Button>
              <Button variant="danger" onClick={() => void attempt(() => window.dusk.restoreBackup())}>Replace and restart</Button>
            </>
          }
        >
          <p>
            The backup has {count(found.sessions, 'session')} and {count(found.notes, 'note')}
            {found.lastSession !== null && <>. Its last session is from {longDate(found.lastSession)}</>}.
          </p>
          <p className="mt-2">Everything in the app now will be replaced. A copy of it stays in the data folder.</p>
        </Dialog>
      )}
    </Section>
  );
}
