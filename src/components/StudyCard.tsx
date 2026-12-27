import { Pause, Play, Plus, Square } from 'lucide-react';
import { useEffect, useState } from 'react';
import { elapsed, formatClock, type Day } from '../../shared/time';
import type { Topic } from '../../shared/types';
import { useApp } from '../state/app';
import { DayStrip } from './DayStrip';
import { SubjectForm } from './SubjectForm';
import { Button, Dialog, Dot, inputClass } from './ui';

export function StudyCard({ today, now }: { today: Day | undefined; now: number }) {
  const active = useApp((s) => s.timer.active);
  const hasSubjects = useApp((s) => s.subjects.some((x) => !x.archived));
  const running = active?.status === 'running';

  return (
    <section aria-label="Stopwatch" className="flex min-h-0 flex-col overflow-y-auto rounded-3xl bg-card p-8 [@media(max-height:760px)]:py-5">
      {active ? <ActiveSession now={now} /> : hasSubjects ? <StartForm /> : <FirstSubject />}
      <div className={active ? 'pt-6' : 'mt-auto pt-6'}>
        <DayStrip day={today} now={now} running={running} />
      </div>
    </section>
  );
}

function Clock({ ms, tone }: { ms: number; tone: string }) {
  return (
    <div role="timer" className={`digits font-serif text-[clamp(4rem,min(9.5vw,15vh),9rem)] leading-none font-light tracking-tight ${tone}`}>
      {formatClock(ms)}
    </div>
  );
}

function ActiveSession({ now }: { now: number }) {
  const active = useApp((s) => s.timer.active)!;
  const { togglePause, stop } = useApp.getState();
  const running = active.status === 'running';
  return (
    <div className="grid my-auto justify-items-center gap-7 pt-4 text-center">
      <div className="max-w-full">
        <p className="flex items-center justify-center gap-2 text-muted">
          <Dot color={active.subjectColor} />
          {active.subjectName}
          {!running && <span>(paused)</span>}
        </p>
        <h1 className="mt-1 font-serif text-3xl break-words select-text">{active.topicName}</h1>
      </div>
      <Clock ms={elapsed(active.segments, now)} tone={running ? 'text-primary' : 'text-muted'} />
      <div className="flex gap-3">
        <Button className="h-12 px-6" onClick={() => void togglePause()} title="Space">
          {running ? <Pause size={18} /> : <Play size={18} />}
          {running ? 'Pause' : 'Resume'}
        </Button>
        <Button variant="primary" className="h-12 px-6" onClick={() => void stop()} title="Ctrl+Enter">
          <Square size={16} fill="currentColor" />
          Stop and write note
        </Button>
      </div>
    </div>
  );
}

function StartForm() {
  const subjects = useApp((s) => s.subjects).filter((s) => !s.archived);
  const lastSubjectId = useApp((s) => s.lastSubjectId);
  const start = useApp((s) => s.start);
  const [chosen, setChosen] = useState<number | null>(null);
  const [topic, setTopic] = useState('');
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

  const typed = topic.trim().toLowerCase();
  const suggestions = topics.filter((t) => t.name.toLowerCase().includes(typed) && t.name.toLowerCase() !== typed).slice(0, 5);

  return (
    <form
      id="start-form"
      className="grid gap-7 [@media(max-height:760px)]:gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (typed) void start(subjectId, topic);
      }}
    >
      <div className="justify-self-center pt-2">
        <Clock ms={0} tone="text-muted" />
      </div>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Subject</legend>
        <div className="flex flex-wrap gap-2">
          {subjects.map((s) => (
            <label
              key={s.id}
              className={`relative flex h-10 max-w-full cursor-pointer items-center gap-2 rounded-xl px-3.5 font-medium transition has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent ${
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
        <label htmlFor="topic" className="mb-2 block text-sm font-medium">What are you studying?</label>
        <div className="flex gap-3">
          <input
            id="topic"
            autoFocus
            autoComplete="off"
            maxLength={120}
            className={`${inputClass} h-12 text-base`}
            placeholder="Type a topic, for example Indexes"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
          />
          <Button type="submit" variant="primary" className="h-12 px-7" disabled={!typed}>
            <Play size={17} fill="currentColor" /> Start
          </Button>
        </div>
        <div className="mt-3 flex min-h-8 flex-wrap items-center gap-2 text-sm">
          {suggestions.length > 0 && <span className="text-muted">Recent:</span>}
          {suggestions.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTopic(t.name);
                document.getElementById('topic')?.focus();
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
    <div className="mx-auto w-full max-w-lg pt-6">
      <h1 className="font-serif text-4xl">What are you studying this term?</h1>
      <p className="mt-2 mb-8 text-muted">Add your first subject. Then type a topic, press Start, and your notes will be filed under it.</p>
      <SubjectForm onDone={() => undefined} />
    </div>
  );
}
