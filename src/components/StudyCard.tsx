import { Pause, PenLine, Play, Plus, SquareCheckBig, Square, X } from 'lucide-react';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { elapsed, formatClock, formatDuration, formatRemaining, MINUTE, type Day } from '../../shared/time';
import { candleOf, flowersOf, moodOf, studiedIn, waterAt } from '../scene/rules';
import { Scene } from '../scene/Scene';
import { LIMITS, phaseOf } from '../../shared/timer';
import type { Session, Task, TimerKind, TimerMode, Topic } from '../../shared/types';
import { useSound } from '../sound/store';
import { useApp } from '../state/app';
import { DayStrip } from './DayStrip';
import { Digits } from './Digits';
import { SubjectForm } from './SubjectForm';
import { Button, Dialog, Dot, IconButton, inputClass } from './ui';

/** Focus without scrolling, because the card is taller than some windows and must stay at its top. */
function useQuietFocus<T extends HTMLElement>(wanted = true): RefObject<T | null> {
  const ref = useRef<T>(null);
  const [first] = useState(wanted);
  useEffect(() => {
    if (first) ref.current?.focus({ preventScroll: true });
  }, [first]);
  return ref;
}

export function StudyCard({ today, now }: { today: Day | undefined; now: number }) {
  const timer = useApp((s) => s.timer);
  const finished = useApp((s) => s.finished);
  const { active } = timer;
  const nextTask = useApp((s) => s.nextTask);
  const hasSubjects = useApp((s) => s.subjects.some((x) => !x.archived));
  const running = active?.status === 'running';
  const session = active ?? finished;
  const mood = moodOf(timer, finished !== null, now);
  const candle = candleOf(session, mood, now);

  const step = active ? 'session' : finished ? 'finished' : 'start';
  const card = useRef<HTMLElement>(null);
  useEffect(() => {
    // In braces: scrollTo returns a promise, which React would take for a cleanup function.
    void card.current?.closest('.overflow-y-auto')?.scrollTo({ top: 0 });
  }, [step]);

  return (
    <section ref={card} aria-label="Timer" className="flex flex-col rounded-3xl bg-card px-8 py-5">
      {active ? <ActiveSession now={now} /> : finished ? <Finished key={finished.id} session={finished} /> : hasSubjects ? <StartForm key={nextTask?.id} task={nextTask} /> : <FirstSubject />}
      <Scene
        mood={mood}
        sessionId={session?.id ?? 0}
        waterAt={waterAt(active)}
        candle={candle.left}
        flame={candle.flame}
        flowers={flowersOf(today?.total ?? 0)}
        hour={new Date(now).getHours()}
      />
      <div className="pt-4">
        <DayStrip day={today} now={now} running={running} />
      </div>
    </section>
  );
}

function Clock({ time }: { time: string }) {
  const font = useSound((s) => s.settings.timerFont);
  return (
    <div role="timer" className="text-primary">
      <Digits time={time} font={font} className="text-[clamp(5rem,min(9vw,15vh),10rem)]" />
    </div>
  );
}

/** Always kind, however long it was. The note is one click, or Enter, away. */
function Finished({ session }: { session: Session }) {
  const { openNote, dismissFinished } = useApp.getState();
  const write = useQuietFocus<HTMLButtonElement>();
  return (
    <div className="relative z-1 grid justify-items-center gap-3 text-center">
      <div className="max-w-full">
        <p className="flex items-center justify-center gap-2 text-muted">
          <Dot color={session.subjectColor} />
          {session.subjectName}
        </p>
        <h1 className="mt-1 font-display text-3xl break-words select-text">Well done!</h1>
      </div>
      <Clock time={formatClock(studiedIn(session))} />
      <p className="max-w-full truncate text-muted">on {session.topicName}</p>
      <div className="flex gap-3">
        <Button className="h-12 px-6" onClick={dismissFinished}>Not now</Button>
        <Button variant="primary" className="h-12 px-6" ref={write} onClick={() => openNote(session)} title="Enter"><PenLine size={18} /> Write the note</Button>
      </div>
    </div>
  );
}

function ActiveSession({ now }: { now: number }) {
  const active = useApp((s) => s.timer.active)!;
  const { togglePause, stop, extendTimer } = useApp.getState();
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
      <div className="max-w-full">
        <p className="flex items-center justify-center gap-2 text-muted">
          <Dot color={active.subjectColor} />
          {active.subjectName}
          {!running && !resting && name !== 'timeUp' && <span>(paused)</span>}
        </p>
        <h1 className="mt-1 font-display text-3xl break-words select-text">{active.topicName}</h1>
      </div>
      <div className="grid justify-items-center gap-2">
        {heading && <p className={resting ? 'text-success' : 'text-muted'}>{heading}</p>}
        <Clock time={name === 'stopwatch' ? formatClock(ms) : formatRemaining(ms)} />
        {name !== 'stopwatch' && (
          <p className="digits text-sm text-muted">
            {studied} studied{rounds > 0 && `, ${rounds} focus ${rounds === 1 ? 'period' : 'periods'} done`}
          </p>
        )}
      </div>
      <div className="flex gap-3">
        {name === 'timeUp' ? (
          <Button className="h-12 px-6" onClick={() => void extendTimer(5)}><Plus size={18} /> Add 5 minutes</Button>
        ) : resting ? (
          name === 'break' && (
            <Button className="h-12 px-6" onClick={() => void togglePause()} title="Space"><Play size={18} /> Skip the break</Button>
          )
        ) : (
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
      </div>
    </div>
  );
}

const KINDS: { id: TimerKind; label: string }[] = [
  { id: 'stopwatch', label: 'Stopwatch' },
  { id: 'pomodoro', label: 'Pomodoro' },
  { id: 'countdown', label: 'Countdown' },
];

function Minutes({ label, value, limits, onChange }: { label: string; value: string; limits: readonly [number, number]; onChange: (v: string) => void }) {
  return (
    <label className="flex items-center gap-2 text-sm text-muted">
      {label}
      <input
        type="number"
        required
        min={limits[0]}
        max={limits[1]}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="digits h-9 w-18 rounded-lg border border-raised bg-bg px-2.5 text-text"
      />
      min
    </label>
  );
}

function StartForm({ task }: { task: Task | null }) {
  const subjects = useApp((s) => s.subjects).filter((s) => !s.archived);
  const lastSubjectId = useApp((s) => s.lastSubjectId);
  const { settings } = useSound.getState();
  const [chosen, setChosen] = useState<number | null>(task?.subjectId ?? null);
  const [topic, setTopic] = useState(task?.title ?? '');
  const [linked, setLinked] = useState(task);
  const [kind, setKind] = useState(settings.timerKind);
  const [focus, setFocus] = useState(String(settings.focusMinutes));
  const [rest, setRest] = useState(String(settings.breakMinutes));
  const [length, setLength] = useState(String(settings.countdownMinutes));
  const [topics, setTopics] = useState<Topic[]>([]);
  const [adding, setAdding] = useState(false);
  const subjectId = [chosen, lastSubjectId].find((id) => subjects.some((s) => s.id === id)) ?? subjects[0]!.id;

  useEffect(() => {
    let current = true;
    void window.dusk.listTopics(subjectId).then((list) => current && setTopics(list));
    return () => {
      current = false;
    };
  }, [subjectId]);

  const submit = async () => {
    const mode: TimerMode =
      kind === 'pomodoro'
        ? { kind, focusMinutes: Number(focus), breakMinutes: Number(rest) }
        : kind === 'countdown'
          ? { kind, minutes: Number(length) }
          : { kind };
    const started = await useApp.getState().start(subjectId, topic, { mode, taskId: linked?.id ?? null });
    if (started) {
      void useSound.getState().changeSettings({
        timerKind: kind,
        focusMinutes: Number(focus),
        breakMinutes: Number(rest),
        countdownMinutes: Number(length),
      });
    }
  };
  const topicBox = useQuietFocus<HTMLInputElement>(!task);
  const startButton = useQuietFocus<HTMLButtonElement>(task !== null);
  const planned = kind === 'stopwatch' ? 0 : Number(kind === 'pomodoro' ? focus : length) * MINUTE;

  const typed = topic.trim().toLowerCase();
  const suggestions = topics.filter((t) => t.name.toLowerCase().includes(typed) && t.name.toLowerCase() !== typed).slice(0, 5);

  return (
    <form
      id="start-form"
      className="relative z-1 grid gap-3.5"
      onSubmit={(e) => {
        e.preventDefault();
        if (typed) void submit();
      }}
    >
      <div className="flex min-h-9 flex-wrap items-center justify-between gap-x-5 gap-y-2">
        <fieldset className="flex rounded-xl bg-bg p-1">
          <legend className="sr-only">Timer</legend>
          {KINDS.map(({ id, label }) => (
            <label
              key={id}
              className={`relative flex h-8 cursor-pointer items-center rounded-lg px-3 font-display text-sm font-semibold transition has-focus-visible:outline-2 has-focus-visible:outline-accent ${
                id === kind ? 'bg-selected text-on-selected' : 'text-muted hover:text-text'
              }`}
            >
              <input type="radio" name="timer" className="absolute opacity-0" checked={id === kind} onChange={() => setKind(id)} />
              {label}
            </label>
          ))}
        </fieldset>
        {kind === 'pomodoro' && (
          <div className="flex gap-4">
            <Minutes label="Focus" value={focus} limits={LIMITS.focus} onChange={setFocus} />
            <Minutes label="Break" value={rest} limits={LIMITS.break} onChange={setRest} />
          </div>
        )}
        {kind === 'countdown' && <Minutes label="Length" value={length} limits={LIMITS.countdown} onChange={setLength} />}
      </div>
      <div className="justify-self-center">
        <Clock time={formatClock(planned)} />
      </div>
      <fieldset>
        <legend className="sr-only">Subject</legend>
        <div className="flex flex-wrap gap-2">
          {subjects.map((s) => (
            <label
              key={s.id}
              className={`relative flex h-10 max-w-full cursor-pointer items-center gap-2 rounded-xl px-3.5 font-display font-semibold transition has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent ${
                s.id === subjectId ? 'bg-selected text-on-selected' : 'bg-bg text-muted hover:text-text'
              }`}
            >
              <input type="radio" name="subject" className="absolute opacity-0" checked={s.id === subjectId} onChange={() => setChosen(s.id)} />
              <Dot color={s.color} className={s.id === subjectId ? 'ring-2 ring-on-selected' : ''} />
              <span className="truncate">{s.name}</span>
            </label>
          ))}
          <Button variant="quiet" className="px-3" onClick={() => setAdding(true)}>
            <Plus size={17} /> New subject
          </Button>
        </div>
      </fieldset>
      <div>
        <div className="mb-2 flex items-center justify-between gap-4 text-sm">
          <label htmlFor="topic" className="shrink-0 font-display font-semibold">What are you studying?</label>
          {linked && (
            <span className="-my-2 flex min-w-0 items-center gap-1.5 text-muted">
              <SquareCheckBig size={15} className="shrink-0" />
              <span className="truncate">From task “{linked.title}”</span>
              <IconButton label="Unlink the task" className="size-8" onClick={() => setLinked(null)}><X size={14} /></IconButton>
            </span>
          )}
        </div>
        <div className="flex gap-3">
          <input
            id="topic"
            ref={topicBox}
            autoComplete="off"
            maxLength={120}
            className={`${inputClass} h-12 text-base`}
            placeholder="Type a topic, for example Indexes"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
          />
          <Button ref={startButton} type="submit" variant="primary" className="h-12 px-7" disabled={!typed}>
            <Play size={17} fill="currentColor" /> Start
          </Button>
        </div>
        <div className="mt-2.5 flex min-h-8 flex-wrap items-center gap-2 text-sm">
          {suggestions.length > 0 && <span className="text-muted">Recent:</span>}
          {suggestions.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTopic(t.name);
                topicBox.current?.focus();
              }}
              className="h-8 max-w-56 truncate rounded-lg border border-raised px-3 transition hover:bg-raised"
            >
              {t.name}
            </button>
          ))}
        </div>
      </div>
      {adding && (
        <Dialog title="New subject" actions={null} onCancel={() => setAdding(false)}>
          <div className="pt-3 text-text">
            <SubjectForm
              onCancel={() => setAdding(false)}
              onDone={(s) => {
                setChosen(s.id);
                setAdding(false);
              }}
            />
          </div>
        </Dialog>
      )}
    </form>
  );
}

function FirstSubject() {
  return (
    <div className="relative z-1 mx-auto w-full max-w-lg pt-6 pb-4">
      <h1 className="font-display text-4xl">What are you studying this term?</h1>
      <p className="mt-2 mb-8 text-muted">Add your first subject. Then type a topic, press Start, and your notes will be filed under it.</p>
      <SubjectForm onDone={() => undefined} />
    </div>
  );
}
