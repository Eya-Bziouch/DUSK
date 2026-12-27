import { useState, type ReactNode } from 'react';
import { Divider } from '../decor/drawings';

const row = 'flex items-center gap-4 rounded-2xl bg-card px-5 py-4';

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="mt-9">
      <Divider className="mb-7" />
      <h2 className="mb-4 font-display text-3xl">{title}</h2>
      <div className="grid gap-2">{children}</div>
    </section>
  );
}

const Label = ({ title, detail }: { title: string; detail?: string }) => (
  <span className="min-w-0 flex-1">
    <span className="block font-display font-semibold">{title}</span>
    {detail && <span className="text-sm text-muted">{detail}</span>}
  </span>
);

export function Row({ title, detail, children }: { title: string; detail?: string; children: ReactNode }) {
  return <div className={row}><Label title={title} detail={detail} />{children}</div>;
}

export function Switch({ title, detail, checked, onChange }: { title: string; detail?: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className={`${row} cursor-pointer`}>
      <Label title={title} detail={detail} />
      <input type="checkbox" className="size-5 accent-(--accent)" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

/** Saves when left. An empty name goes back to the last one. */
export function NameRow({ title, value, onSave }: { title: string; value: string; onSave: (name: string) => void }) {
  const [text, setText] = useState(value);
  const save = () => {
    const name = text.trim() || value;
    setText(name);
    if (name !== value) onSave(name);
  };
  return (
    <label className={row}>
      <Label title={title} />
      <input
        maxLength={20}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => e.key === 'Enter' && save()}
        className="h-9 w-44 rounded-lg border border-raised bg-bg px-2.5"
      />
    </label>
  );
}

/** Saves when left, and goes back to the last valid number otherwise. */
export function MinutesRow({ title, value, limits, onSave }: { title: string; value: number; limits: readonly [number, number]; onSave: (minutes: number) => void }) {
  const [text, setText] = useState(String(value));
  const save = () => {
    const minutes = Number(text);
    if (Number.isInteger(minutes) && minutes >= limits[0] && minutes <= limits[1]) {
      if (minutes !== value) onSave(minutes);
    } else setText(String(value));
  };
  return (
    <label className={row}>
      <Label title={title} />
      <input
        type="number"
        min={limits[0]}
        max={limits[1]}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => e.key === 'Enter' && save()}
        className="digits h-9 w-20 rounded-lg border border-raised bg-bg px-2.5"
      />
      <span className="-ml-2 text-sm text-muted">min</span>
    </label>
  );
}
