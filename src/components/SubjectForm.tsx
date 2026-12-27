import { useState } from 'react';
import { STICKERS, type StickerName, type Subject } from '../../shared/types';
import { Sticker } from '../decor/Sticker';
import { SUBJECT_COLORS } from '../lib/colors';
import { useSound } from '../sound/store';
import { messageOf, useApp } from '../state/app';
import { Button, Dot, inputClass } from './ui';

interface Props {
  subject?: Subject;
  onDone: (subject: Subject) => void;
  onCancel?: () => void;
}

export function SubjectForm({ subject, onDone, onCancel }: Props) {
  const saveSubject = useApp((s) => s.saveSubject);
  const count = useApp((s) => s.subjects.length);
  const [name, setName] = useState(subject?.name ?? '');
  const [color, setColor] = useState(subject?.color ?? SUBJECT_COLORS[count % SUBJECT_COLORS.length]!);
  const [goal, setGoal] = useState(subject?.weeklyGoalMinutes ? String(subject.weeklyGoalMinutes / 60) : '');
  const [sticker, setSticker] = useState<StickerName | null>(() => (subject && useSound.getState().settings.subjectStickers[subject.id]) ?? null);
  const [error, setError] = useState('');

  const submit = async () => {
    const hours = goal.trim() === '' ? null : Number(goal.replace(',', '.'));
    if (hours !== null && !(hours > 0)) return setError('Enter the weekly goal in hours, for example 4 or 2.5.');
    try {
      const saved = await saveSubject(subject?.id ?? null, {
        name,
        color,
        weeklyGoalMinutes: hours === null ? null : Math.round(hours * 60),
        archived: subject?.archived ?? false,
      });
      const { settings, changeSettings } = useSound.getState();
      const { [saved.id]: before = null, ...others } = settings.subjectStickers;
      if (sticker !== before) await changeSettings({ subjectStickers: sticker ? { ...others, [saved.id]: sticker } : others });
      onDone(saved);
    } catch (e) {
      setError(messageOf(e));
    }
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
      className="grid gap-4"
    >
      <div className="grid grid-cols-[1fr_9.5rem] gap-3">
        <label className="grid gap-1.5 font-display text-sm font-semibold">
          Subject name
          <input autoFocus className={inputClass} value={name} onChange={(e) => setName(e.target.value)} placeholder="Databases" maxLength={80} />
        </label>
        <label className="grid gap-1.5 font-display text-sm font-semibold">
          Weekly goal (hours)
          <input className={inputClass} value={goal} onChange={(e) => setGoal(e.target.value)} placeholder="Optional" inputMode="decimal" />
        </label>
      </div>
      <fieldset>
        <legend className="mb-2 font-display text-sm font-semibold">Colour</legend>
        <div className="flex flex-wrap items-center gap-2.5">
          {SUBJECT_COLORS.map((c, i) => (
            <label key={c} className="relative grid size-8 cursor-pointer place-items-center">
              <input
                type="radio"
                name="color"
                aria-label={`Colour ${i + 1}`}
                checked={c.toLowerCase() === color.toLowerCase()}
                onChange={() => setColor(c)}
                className="peer absolute inset-0 cursor-pointer opacity-0"
              />
              <span className="size-6 rounded-full outline-offset-2 peer-checked:outline-2 peer-checked:outline-text peer-focus-visible:outline-2 peer-focus-visible:outline-accent" style={{ background: c }} />
            </label>
          ))}
          <label className="ml-1 flex items-center gap-2 text-sm text-muted">
            Custom
            <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-8 w-10 cursor-pointer rounded-lg bg-transparent" />
          </label>
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-2 font-display text-sm font-semibold">Sticker</legend>
        <div className="flex flex-wrap items-center gap-1.5">
          {[null, ...STICKERS].map((name) => (
            <label key={name} title={name ?? 'No sticker'} className="relative grid size-9 cursor-pointer place-items-center">
              <input type="radio" name="sticker" aria-label={name ?? 'No sticker'} checked={name === sticker} onChange={() => setSticker(name)} className="peer absolute inset-0 cursor-pointer opacity-0" />
              <span className="grid size-9 place-items-center rounded-xl bg-bg peer-checked:outline-2 peer-checked:outline-text peer-focus-visible:outline-2 peer-focus-visible:outline-accent">
                {name ? <Sticker name={name} color={color} className="size-6" /> : <Dot color={color} />}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <div className="flex justify-end gap-2">
        {onCancel && <Button variant="quiet" onClick={onCancel}>Cancel</Button>}
        <Button type="submit" variant="secondary">{subject ? 'Save changes' : 'Add subject'}</Button>
      </div>
    </form>
  );
}
