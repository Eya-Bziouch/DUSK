import { Focus, Pause, Play, Plus, Square } from 'lucide-react';
import { elapsed, formatClock, formatDuration, formatRemaining } from '../../shared/time';
import { phaseOf } from '../../shared/timer';
import { useSound } from '../sound/store';
import { useApp } from '../state/app';
import { Digits } from './Digits';
import { Button } from './ui';
import { SubjectMark } from '../decor/Sticker';

export function Clock({ time, large = false }: { time: string; large?: boolean }) {
  const font = useSound((s) => s.settings.timerFont);
  return (
    <div role="timer" className="text-primary">
      <Digits time={time} font={font} className={large ? 'text-[clamp(5rem,min(16vw,24vh),18rem)]' : 'text-[clamp(5rem,min(9vw,15vh),10rem)]'} />
    </div>
  );
}

/** The running session. `alone` is Focus view: the digits, Stop, and only what has to be answered. */
export function ActiveSession({ now, alone = false }: { now: number; alone?: boolean }) {
  const active = useApp((s) => s.timer.active)!;
  const { togglePause, stop, extendTimer, setFocusView } = useApp.getState();
  const running = active.status === 'running';
  const { name, ms } = phaseOf(active, now);
  const rounds = active.plan?.rounds ?? 0;
  const resting = name === 'break' || name === 'breakOver';
  const heading = {
    stopwatch: '',
    focus: `Focus ${rounds + 1}`,
    break: 'Break',
    breakOver: 'The break is over',
    countdown: '',
    timeUp: 'Time is up',
  }[name];
  const studied = formatDuration(elapsed(active.segments, now));

  const stopButton = (
    <Button variant={name === 'breakOver' ? 'secondary' : 'primary'} className="h-12 px-6" onClick={() => void stop()} title="Ctrl+Enter">
      <Square size={16} fill="currentColor" />
      Stop
    </Button>
  );
  return (
    <div className="relative z-1 grid justify-items-center gap-3 text-center">
      {!alone && <div className="max-w-full">
        <p className="flex items-center justify-center gap-2 text-muted">
          <SubjectMark id={active.subjectId} color={active.subjectColor} />
          {active.subjectName}
          {!running && !resting && name !== 'timeUp' && <span>(paused)</span>}
        </p>
        <h1 className="mt-1 font-display text-3xl break-words select-text">{active.topicName}</h1>
      </div>}
      <div className="grid justify-items-center gap-2">
        {heading && !(alone && name === 'focus') && <p className={resting ? 'text-success' : 'text-muted'}>{heading}</p>}
        <Clock time={name === 'stopwatch' ? formatClock(ms) : formatRemaining(ms)} large={alone} />
        {name !== 'stopwatch' && !alone && (
          <p className="digits text-sm text-muted">
            {studied} studied{rounds > 0 && `, ${rounds} focus ${rounds === 1 ? 'period' : 'periods'} done`}
          </p>
        )}
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        {name === 'timeUp' ? (
          <Button className="h-12 px-6" onClick={() => void extendTimer(5)}><Plus size={18} /> Add 5 minutes</Button>
        ) : resting ? (
          name === 'break' && (
            <Button className="h-12 px-6" onClick={() => void togglePause()} title="Space"><Play size={18} /> Skip the break</Button>
          )
        ) : (!alone || !running) && (
          <Button className="h-12 px-6" onClick={() => void togglePause()} title="Space">
            {running ? <Pause size={18} /> : <Play size={18} />}
            {running ? 'Pause' : 'Resume'}
          </Button>
        )}
        {stopButton}
        {name === 'breakOver' && (
          <Button variant="primary" className="h-12 px-6" onClick={() => void togglePause()} title="Space">
            <Play size={17} fill="currentColor" /> Start focus {rounds + 1}
          </Button>
        )}
        {!alone && name !== 'breakOver' && (
          <Button variant="quiet" className="h-12 px-4" onClick={() => setFocusView(true)}><Focus size={18} /> Focus view</Button>
        )}
      </div>
    </div>
  );
}
