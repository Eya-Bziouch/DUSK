import { elapsed, formatDuration } from '../../shared/time';
import { useApp } from '../state/app';
import { Button, Dialog } from './ui';

const clock = (t: number) => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

/** Questions the app must ask before the session can go on. */
export function SessionDialogs() {
  const { active, needsRecovery, gap } = useApp((s) => s.timer);
  const shortSession = useApp((s) => s.shortSession);
  const { acceptRecovery, resolveGap, stop, keepShortSession } = useApp.getState();

  if (shortSession) {
    return (
      <Dialog
        key="short"
        title="Keep this session?"
        actions={
          <>
            <Button variant="quiet" onClick={() => void keepShortSession(false)}>Discard</Button>
            <Button variant="primary" onClick={() => void keepShortSession(true)}>Keep and write note</Button>
          </>
        }
      >
        It lasted less than a minute ({formatDuration(elapsed(shortSession.segments, 0))}).
      </Dialog>
    );
  }
  if (active && needsRecovery) {
    return (
      <Dialog
        key="recovery"
        title="Pick up where you left off?"
        actions={
          <>
            <Button onClick={() => void stop()}>Finish and write note</Button>
            <Button variant="primary" onClick={() => void acceptRecovery()}>Continue session</Button>
          </>
        }
      >
        “{active.topicName}” was still open when the app closed. {formatDuration(elapsed(active.segments, 0))} of study is saved. The time
        the app was closed is not counted.
      </Dialog>
    );
  }
  if (active && gap) {
    return (
      <Dialog
        key="gap"
        title="Your PC was asleep"
        actions={
          <>
            <Button onClick={() => void resolveGap(true)}>Keep the time</Button>
            <Button variant="primary" onClick={() => void resolveGap(false)}>Remove it</Button>
          </>
        }
      >
        From {clock(gap.from)} to {clock(gap.to)} ({formatDuration(gap.to - gap.from)}). Should this count as study time?
      </Dialog>
    );
  }
  return null;
}
