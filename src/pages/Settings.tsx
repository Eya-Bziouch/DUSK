import { Archive, ArchiveRestore, Pencil, Plus } from 'lucide-react';
import { useState } from 'react';
import { APP_NAME } from '../../shared/app';
import { LIMITS } from '../../shared/timer';
import { COMPANION_LEVELS, TIMER_FONT_CHOICES, THEMES, type CompanionLevel, type Subject, type Theme } from '../../shared/types';
import { SubjectForm } from '../components/SubjectForm';
import { Button, Dialog, IconButton } from '../components/ui';
import { Digits, TIMER_FONTS } from '../components/Digits';
import { PAGES } from '../lib/pages';
import { useReducedMotion } from '../lib/useReducedMotion';
import { ScenePicker } from '../settings/ScenePicker';
import { Backup } from '../settings/Backup';
import { MinutesRow, NameRow, Row, Section, Switch } from '../settings/parts';
import { useSound } from '../sound/store';
import { messageOf, useApp } from '../state/app';
import { SubjectMark } from '../decor/Sticker';
import { Art } from '../decor/drawings';

const THEME_LABELS: Record<Theme, string> = { dark: 'Dark', light: 'Light', system: 'Same as Windows' };

const COMPANION_LABELS: Record<CompanionLevel, string> = { auto: 'Automatic', lively: 'Lively', calm: 'Calm', off: 'Off' };
const COMPANION_DETAILS: Record<CompanionLevel, string> = {
  auto: 'Calm while you study, lively the rest of the time.',
  lively: 'Moves more often, also while you study.',
  calm: 'Moves less often.',
  off: 'No penguin, and nothing moves in the scene. The note opens as soon as you stop.',
};

const SHORTCUTS: [string, string][] = [
  ['Pause or resume the timer', 'Space'],
  ['Stop, then write the note', 'Ctrl+Enter, twice'],
  ['Leave Focus view', 'Esc'],
  ['Search everything', 'Ctrl+K'],
  ...PAGES.map((p): [string, string] => [`Open ${p.label}`, p.keys]),
];

export function Settings() {
  const subjects = useApp((s) => s.subjects);
  const { saveSubject, notify } = useApp.getState();
  const settings = useSound((s) => s.settings);
  const { changeSettings } = useSound.getState();
  const reducedMotion = useReducedMotion();
  const [editing, setEditing] = useState<Subject | 'new' | null>(null);

  const setArchived = (subject: Subject, archived: boolean) =>
    saveSubject(subject.id, { ...subject, archived }).then(
      () => notify(archived ? `${subject.name} archived. Its sessions and notes are kept.` : `${subject.name} is active again.`),
      (e: unknown) => notify(messageOf(e), { error: true }),
    );

  return (
    <div className="mx-auto h-full w-full max-w-2xl overflow-y-auto">
      <div className="flex items-end justify-between pb-5">
        <h1 className="flex items-center gap-3 font-display text-3xl">Subjects <Art name="mug" /></h1>
        <Button onClick={() => setEditing('new')}><Plus size={17} /> New subject</Button>
      </div>
      {subjects.length === 0 && <p className="text-muted">Add a subject to start tracking your study time.</p>}
      <ul className="grid gap-2">
        {subjects.map((s) => (
          <li key={s.id} className="flex items-center gap-4 rounded-2xl bg-card px-5 py-3">
            <SubjectMark id={s.id} color={s.color} />
            <div className="min-w-0 flex-1">
              <p className={`truncate font-medium ${s.archived ? 'text-muted' : ''}`}>{s.name}</p>
              <p className="digits text-sm text-muted">
                {s.archived ? 'Archived' : s.weeklyGoalMinutes ? `Goal: ${+(s.weeklyGoalMinutes / 60).toFixed(2)} h a week` : 'No weekly goal'}
              </p>
            </div>
            <IconButton label={`Edit ${s.name}`} onClick={() => setEditing(s)}><Pencil size={16} /></IconButton>
            <IconButton label={s.archived ? `Restore ${s.name}` : `Archive ${s.name}`} onClick={() => void setArchived(s, !s.archived)}>
              {s.archived ? <ArchiveRestore size={17} /> : <Archive size={17} />}
            </IconButton>
          </li>
        ))}
      </ul>
      <Section title="Appearance">
        <Row title="Theme">
          <select
            aria-label="Theme"
            className="h-10 rounded-xl border border-raised bg-bg px-3"
            value={settings.theme}
            onChange={(e) => void changeSettings({ theme: e.target.value as Theme })}
          >
            {THEMES.map((t) => <option key={t} value={t}>{THEME_LABELS[t]}</option>)}
          </select>
        </Row>
        <fieldset className="rounded-2xl bg-card px-5 pt-4 pb-5">
          <legend className="float-left mb-3 font-display font-semibold">Timer font</legend>
          <div className="clear-both grid grid-cols-3 gap-2.5">
            {TIMER_FONT_CHOICES.map((font) => (
              <label
                key={font}
                className={`relative grid cursor-pointer justify-items-center gap-2 rounded-xl bg-bg px-2 pt-4 pb-2.5 transition has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent ${
                  font === settings.timerFont ? 'ring-2 ring-accent' : ''
                }`}
              >
                <input
                  type="radio"
                  name="timer-font"
                  className="absolute opacity-0"
                  checked={font === settings.timerFont}
                  onChange={() => void changeSettings({ timerFont: font })}
                />
                <Digits time="25:07" font={font} className="text-4xl text-primary" />
                <span className="text-sm text-muted">{TIMER_FONTS[font].label}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </Section>
      <Section title="Scene and companion">
        <ScenePicker />
        <Row title="Movement" detail={reducedMotion && settings.companionLevel !== 'off' ? 'Animation effects are turned off in Windows, so nothing moves.' : COMPANION_DETAILS[settings.companionLevel]}>
          <select
            aria-label="Movement"
            className="h-10 rounded-xl border border-raised bg-bg px-3"
            value={settings.companionLevel}
            onChange={(e) => void changeSettings({ companionLevel: e.target.value as CompanionLevel })}
          >
            {COMPANION_LEVELS.map((l) => <option key={l} value={l}>{COMPANION_LABELS[l]}</option>)}
          </select>
        </Row>
        {settings.companionLevel !== 'off' && (
          <Switch
            title="Speech bubbles"
            detail="Only “Water break?”, after 50 minutes without a break."
            checked={settings.companionBubbles}
            onChange={(companionBubbles) => void changeSettings({ companionBubbles })}
          />
        )}
        <NameRow title="Name of the penguin" value={settings.companionName} onSave={(companionName) => void changeSettings({ companionName })} />
      </Section>
      <Section title="Timer">
        <MinutesRow title="Focus" value={settings.focusMinutes} limits={LIMITS.focus} onSave={(focusMinutes) => void changeSettings({ focusMinutes })} />
        <MinutesRow title="Break" value={settings.breakMinutes} limits={LIMITS.break} onSave={(breakMinutes) => void changeSettings({ breakMinutes })} />
        <MinutesRow title="Countdown" value={settings.countdownMinutes} limits={LIMITS.countdown} onSave={(countdownMinutes) => void changeSettings({ countdownMinutes })} />
        <Switch
          title="Show a Windows notification when a timer ends"
          detail={`Only while ${APP_NAME} is not the window in front.`}
          checked={settings.notifications}
          onChange={(notifications) => void changeSettings({ notifications })}
        />
      </Section>
      <Section title="Sound">
        <Switch title="Play a sound when a timer ends" detail="For a focus, a break and a countdown." checked={settings.chime} onChange={(chime) => void changeSettings({ chime })} />
        <Switch title="Pause Spotify when a video starts" detail="Otherwise both play together." checked={settings.pauseSpotifyForVideo} onChange={(pauseSpotifyForVideo) => void changeSettings({ pauseSpotifyForVideo })} />
      </Section>
      <Backup />
      <Section title="Keyboard shortcuts">
        <dl className="grid gap-2.5 rounded-2xl bg-card px-5 py-4">
          {SHORTCUTS.map(([what, keys]) => (
            <div key={keys} className="flex justify-between gap-4"><dt>{what}</dt><dd className="text-muted">{keys}</dd></div>
          ))}
        </dl>
      </Section>
      {editing && (
        <Dialog title={editing === 'new' ? 'New subject' : 'Edit subject'} actions={null} onCancel={() => setEditing(null)}>
          <div className="pt-3 text-text">
            <SubjectForm subject={editing === 'new' ? undefined : editing} onCancel={() => setEditing(null)} onDone={() => setEditing(null)} />
          </div>
        </Dialog>
      )}
    </div>
  );
}
