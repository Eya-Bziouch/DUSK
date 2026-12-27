import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Companion, type CompanionHandle } from '../companion/Companion';
import { CHOICES, REACTIONS, type Action, type Mood } from '../companion/brain';
import { Button } from '../components/ui';
import { useSound } from '../sound/store';

const MOOD_LABELS: Record<Mood, string> = { idle: 'No session', studying: 'Studying', paused: 'Paused', break: 'Break', done: 'Session done' };
const ACTION_LABELS: Record<Action, string> = {
  look: 'Look around', wave: 'Wave', tilt: 'Tilt head', turnPage: 'Turn the page', write: 'Write', sip: 'Sip cocoa', stretch: 'Stretch', smile: 'Smile at you',
  wonder: 'Wonder', waddle: 'Waddle', dance: 'Dance', snack: 'Fish snack', offer: 'Hold out the notebook', start: 'Get ready', celebrate: 'Celebrate',
  yawn: '50 minutes: yawn', heart: 'Heart', giggle: 'Giggle', flap: 'Flap',
};
const EXTRAS: Partial<Record<Mood, readonly Action[]>> = { studying: ['start', 'yawn'], done: ['celebrate'] };
const NAMES = ['Plume', 'Nimbo', 'Brioche'];

const chip = (on: boolean) =>
  `flex h-9 cursor-pointer items-center rounded-xl px-3 font-display text-sm font-semibold transition has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent ${on ? 'bg-selected text-on-selected' : 'bg-bg text-muted hover:text-text'}`;

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-2 font-display font-semibold">{title}</legend>
      <div className="flex flex-wrap gap-2">{children}</div>
    </fieldset>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="flex h-8 w-full cursor-pointer items-center gap-3 text-sm">
      <input type="checkbox" className="size-4 accent-(--accent)" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

function NameField() {
  const { companionName } = useSound((s) => s.settings);
  const { changeSettings } = useSound.getState();
  const [text, setText] = useState(companionName);
  const save = (name: string) => {
    const next = name.trim() || companionName;
    setText(next);
    if (next !== companionName) void changeSettings({ companionName: next });
  };
  return (
    <Group title="Name">
      <input
        aria-label="Name of the penguin"
        maxLength={20}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => save(text)}
        onKeyDown={(e) => e.key === 'Enter' && save(text)}
        className="h-9 w-full rounded-xl border border-raised bg-bg px-3"
      />
      {NAMES.map((name) => (
        <button key={name} type="button" className={chip(name === companionName)} onClick={() => save(name)}>{name}</button>
      ))}
    </Group>
  );
}

/** Shows the penguin alone, to approve its look and movement before it joins the Study page. */
export function PenguinPreview() {
  const name = useSound((s) => s.settings.companionName);
  const penguin = useRef<CompanionHandle>(null);
  const [mood, setMood] = useState<Mood>('idle');
  const [doing, setDoing] = useState('');
  const [light, setLight] = useState(() => matchMedia('(prefers-color-scheme: light)').matches);
  const [music, setMusic] = useState(false);
  const [night, setNight] = useState(false);
  const [lively, setLively] = useState(true);
  const [quick, setQuick] = useState(true);
  const [still, setStill] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [bubbles, setBubbles] = useState(true);
  const [small, setSmall] = useState(false);
  useEffect(() => {
    if (!doing) return;
    const timer = setTimeout(() => setDoing(''), 3500);
    return () => clearTimeout(timer);
  }, [doing]);

  return (
    <div className="grid h-full grid-cols-[minmax(0,1fr)_21rem] gap-5">
      <section aria-label="Penguin" className="flex min-h-0 flex-col items-center rounded-3xl px-6 pt-5 pb-4" style={{ background: light ? '#ffffff' : '#2a2239', color: light ? '#1c1628' : '#f6f1fa' }}>
        <h1 className="font-display text-3xl">{name}</h1>
        <p className="h-6 text-sm">{doing}</p>
        <div className="flex min-h-0 w-full flex-1 items-end justify-center pt-14">
          <div style={{ width: small ? 170 : 'min(30rem, 100%, calc(100vh - 23.5rem))' }}>
            <Companion
              ref={penguin}
              world={{ mood, level: lively ? 'lively' : 'calm', waterAt: null, pace: quick ? 0.25 : 1 }}
              music={music}
              night={night}
              still={still}
              bubbles={bubbles}
              onAction={(action) => setDoing(ACTION_LABELS[action])}
              onNotebook={() => setDoing('This will open your note')}
            />
          </div>
        </div>
      </section>
      <div className="grid min-h-0 content-start gap-6 overflow-y-auto rounded-3xl bg-card px-5 py-5">
        <NameField />
        <Group title="What is happening">
          {(Object.keys(MOOD_LABELS) as Mood[]).map((id) => (
            <button key={id} type="button" aria-pressed={mood === id} className={chip(mood === id)} onClick={() => setMood(id)}>{MOOD_LABELS[id]}</button>
          ))}
        </Group>
        <Group title="Play a movement">
          {[...CHOICES[mood], ...(EXTRAS[mood] ?? []), ...REACTIONS].map((action) => (
            <Button key={action} variant="quiet" className="h-9! bg-bg px-3! text-sm" disabled={still && action !== 'yawn'} onClick={() => penguin.current?.play(action)}>{ACTION_LABELS[action]}</Button>
          ))}
        </Group>
        <Group title="Try it with">
          <Toggle label="Music playing" checked={music} onChange={setMusic} />
          <Toggle label="After 23:00" checked={night} onChange={setNight} />
          <Toggle label="Lively (otherwise calm)" checked={lively} onChange={setLively} />
          <Toggle label="Shorter waits, for this page only" checked={quick} onChange={setQuick} />
          <Toggle label="Speech bubbles" checked={bubbles} onChange={setBubbles} />
          <Toggle label="Reduced motion" checked={still} onChange={setStill} />
          <Toggle label="Light background" checked={light} onChange={setLight} />
          <Toggle label="Small size" checked={small} onChange={setSmall} />
        </Group>
      </div>
    </div>
  );
}
