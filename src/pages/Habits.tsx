import { Check, ChevronLeft, ChevronRight, Flame, Pencil, Plus, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { monday, streak } from '../../shared/stats';
import { addDays, dayKey } from '../../shared/time';
import type { Habit } from '../../shared/types';
import { dayName } from '../analytics/format';
import { Button, Dialog, IconButton, inputClass } from '../components/ui';
import { useNow } from '../lib/useNow';
import { messageOf, useApp } from '../state/app';
import { Art, CornerFlowers } from '../decor/drawings';

const GRID = 'grid grid-cols-[minmax(10rem,1fr)_repeat(7,3rem)_11rem] items-center gap-x-1.5';

export function Habits() {
  const today = dayKey(useNow(true, 30_000));
  const [habits, setHabits] = useState<Habit[] | null>(null);
  /** Weeks before the current one. */
  const [back, setBack] = useState(0);
  const [name, setName] = useState('');
  const [dialog, setDialog] = useState<{ kind: 'rename' | 'delete'; habit: Habit } | null>(null);
  const { notify } = useApp.getState();

  const run = useCallback(async (work: () => Promise<unknown>): Promise<boolean> => {
    try {
      await work();
      setHabits(await window.dusk.listHabits());
      return true;
    } catch (e) {
      useApp.getState().notify(messageOf(e), { error: true });
      return false;
    }
  }, []);
  useEffect(() => {
    window.dusk.listHabits().then(setHabits, (e: unknown) => useApp.getState().notify(messageOf(e), { error: true }));
  }, []);
  if (!habits) return null;

  const start = addDays(monday(today), -7 * back);
  const week = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const title = back === 0 ? 'This week' : back === 1 ? 'Last week' : `${dayName(week[0]!)} to ${dayName(week[6]!)}`;

  const remove = (habit: Habit) => {
    setDialog(null);
    void run(() => window.dusk.deleteHabit(habit.id)).then(
      (ok) => ok && notify('Habit deleted', { undo: async () => void (await run(() => window.dusk.restoreHabit(habit.id))) }),
    );
  };

  return (
    <div className="mx-auto h-full w-full max-w-4xl overflow-y-auto">
      <header className="flex items-center gap-1 pb-4">
        <h1 className="mr-auto flex items-center gap-3 font-display text-3xl">Habits <Art name="candle" /></h1>
        {habits.length > 0 && (
          <>
            <span aria-live="polite" className="mr-2 text-muted">{title}</span>
            <IconButton label="Previous week" onClick={() => setBack(back + 1)}><ChevronLeft size={18} /></IconButton>
            <IconButton label="Next week" disabled={back === 0} className="disabled:opacity-35" onClick={() => setBack(back - 1)}><ChevronRight size={18} /></IconButton>
          </>
        )}
      </header>
      <section aria-label="Habits of the week" className="relative rounded-3xl bg-card px-6 py-5">
        {habits.length === 0 && <CornerFlowers className="absolute right-3 bottom-0" />}
        {habits.length === 0 ? (
          <p className="max-w-xl pb-4 text-muted">Add something small you want to do every day, for example reviewing yesterday’s notes. Tick it off here and keep the streak going.</p>
        ) : (
          <>
            <div aria-hidden className={`${GRID} pb-2 text-center text-xs text-muted`}>
              <span />
              {week.map((day) => (
                <span key={day}>
                  {dayName(day, { weekday: 'short' })}
                  <span className={`digits mx-auto grid h-6 w-6 place-items-center rounded-full text-sm ${day === today ? 'bg-primary font-semibold text-on-primary' : ''}`}>{Number(day.slice(8))}</span>
                </span>
              ))}
              <span className="text-right">Streak</span>
            </div>
            <ul>
              {habits.map((habit) => {
                const done = new Set(habit.days);
                const { current, longest } = streak(habit.days, today);
                return (
                  <li key={habit.id} className={`${GRID} group border-t border-raised py-2`}>
                    <span className="flex min-w-0 items-center">
                      <span className="min-w-0 flex-1 font-medium break-words">{habit.name}</span>
                      <span className="flex opacity-0 group-focus-within:opacity-100 group-hover:opacity-100">
                        <IconButton label={`Rename ${habit.name}`} className="size-8" onClick={() => setDialog({ kind: 'rename', habit })}><Pencil size={14} /></IconButton>
                        <IconButton label={`Delete ${habit.name}`} className="size-8" onClick={() => setDialog({ kind: 'delete', habit })}><Trash2 size={14} /></IconButton>
                      </span>
                    </span>
                    {week.map((day) => (
                      <label key={day} className={`relative mx-auto grid size-10 place-items-center ${day > today ? 'opacity-30' : 'cursor-pointer'}`}>
                        <input
                          type="checkbox"
                          aria-label={`${habit.name}, ${dayName(day, { weekday: 'long', day: 'numeric', month: 'long' })}`}
                          className="peer absolute inset-0 cursor-pointer opacity-0 disabled:cursor-default"
                          disabled={day > today}
                          checked={done.has(day)}
                          onChange={(e) => void run(() => window.dusk.setHabitDay(habit.id, day, e.target.checked))}
                        />
                        <span className="grid size-8 place-items-center rounded-lg border border-raised bg-bg text-transparent outline-offset-2 transition peer-checked:border-transparent peer-checked:bg-success peer-checked:text-card peer-focus-visible:outline-2 peer-focus-visible:outline-accent peer-enabled:hover:border-accent">
                          <Check size={18} strokeWidth={3} />
                        </span>
                      </label>
                    ))}
                    <span className="digits text-right text-sm">
                      <span className="flex items-center justify-end gap-1.5 font-semibold">
                        {current > 0 && <Flame size={15} className="text-success" />}
                        {current} {current === 1 ? 'day' : 'days'}
                      </span>
                      <span className="text-muted">Longest: {longest}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </>
        )}
        <form
          className="mt-3 flex max-w-md gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) void run(() => window.dusk.saveHabit(null, name)).then((ok) => ok && setName(''));
          }}
        >
          <input aria-label="New habit" className={`${inputClass} h-10!`} maxLength={80} placeholder="Add a daily habit" value={name} onChange={(e) => setName(e.target.value)} />
          <Button type="submit" disabled={!name.trim()}><Plus size={17} /> Add</Button>
        </form>
      </section>
      {dialog?.kind === 'delete' && (
        <Dialog
          title="Delete this habit?"
          onCancel={() => setDialog(null)}
          actions={
            <>
              <Button variant="quiet" onClick={() => setDialog(null)}>Cancel</Button>
              <Button variant="danger" onClick={() => remove(dialog.habit)}>Delete habit</Button>
            </>
          }
        >
          “{dialog.habit.name}” and its ticked days will be removed.
        </Dialog>
      )}
      {dialog?.kind === 'rename' && (
        <RenameDialog
          habit={dialog.habit}
          onCancel={() => setDialog(null)}
          onSave={(next) => void run(() => window.dusk.saveHabit(dialog.habit.id, next)).then((ok) => ok && setDialog(null))}
        />
      )}
    </div>
  );
}

function RenameDialog({ habit, onSave, onCancel }: { habit: Habit; onSave: (name: string) => void; onCancel: () => void }) {
  const [name, setName] = useState(habit.name);
  return (
    <Dialog title="Rename habit" actions={null} onCancel={onCancel}>
      <form
        className="grid gap-4 pt-3 text-text"
        onSubmit={(e) => {
          e.preventDefault();
          onSave(name);
        }}
      >
        <input autoFocus aria-label="Habit name" className={inputClass} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
        <div className="flex justify-end gap-2">
          <Button variant="quiet" onClick={onCancel}>Cancel</Button>
          <Button type="submit" disabled={!name.trim()}>Save</Button>
        </div>
      </form>
    </Dialog>
  );
}
