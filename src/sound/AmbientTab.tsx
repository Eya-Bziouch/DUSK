import { Pause, Play, X } from 'lucide-react';
import { useState } from 'react';
import { AMBIENT_SOUNDS, type Preset } from '../../shared/types';
import { Button, IconButton, inputClass } from '../components/ui';
import { SOUND_INFO } from './labels';
import { RemoveDialog } from './RemoveDialog';
import { attempt, useSound } from './store';

export function AmbientTab() {
  const mix = useSound((s) => s.mix);
  const volumes = useSound((s) => s.settings.ambientVolumes);
  const presets = useSound((s) => s.presets);
  const { toggleSound, setVolume, playMix, refreshLists } = useSound.getState();
  const [name, setName] = useState('');
  const [removing, setRemoving] = useState<Preset | null>(null);
  const playing = Object.keys(mix).length > 0;
  const replaces = presets.some((p) => p.name.toLowerCase() === name.trim().toLowerCase());

  return (
    <div className="grid grid-cols-1 gap-5">
      <ul className="grid gap-1.5">
        {AMBIENT_SOUNDS.map((sound) => {
          const { label, icon: Icon } = SOUND_INFO[sound];
          const on = mix[sound] !== undefined;
          return (
            <li key={sound} className="flex items-center gap-3">
              <button
                type="button"
                aria-label={on ? `Stop ${label}` : `Play ${label}`}
                onClick={() => toggleSound(sound)}
                className={`grid size-10 shrink-0 place-items-center rounded-full transition ${on ? 'bg-selected text-on-selected' : 'bg-bg text-muted hover:text-text'}`}
              >
                {on ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}
              </button>
              <span className={`flex w-32 items-center gap-2 ${on ? '' : 'text-muted'}`}><Icon size={16} /> {label}</span>
              <input
                type="range"
                aria-label={`${label} volume`}
                min={0}
                max={100}
                value={Math.round(volumes[sound] * 100)}
                onChange={(e) => setVolume(sound, Number(e.target.value) / 100)}
                className="h-6 min-w-0 flex-1 cursor-pointer accent-(--accent)"
              />
            </li>
          );
        })}
      </ul>
      <section aria-label="Presets">
        <h3 className="mb-2 text-sm text-muted">Presets</h3>
        {presets.length > 0 && (
          <ul className="mb-3 flex flex-wrap gap-2">
            {presets.map((p) => (
              <li key={p.id} className="flex items-center rounded-lg bg-bg">
                <button type="button" onClick={() => playMix(p.mix)} className="h-9 max-w-48 truncate rounded-lg pl-3 text-left">{p.name}</button>
                <IconButton label={`Remove ${p.name}`} className="size-9" onClick={() => setRemoving(p)}><X size={14} /></IconButton>
              </li>
            ))}
          </ul>
        )}
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void attempt(async () => {
              await window.dusk.savePreset(name, mix);
              setName('');
              await refreshLists();
            });
          }}
        >
          <input
            aria-label="Preset name"
            className={`${inputClass} h-10!`}
            placeholder={playing ? 'Name this mix' : 'Play sounds to save a mix'}
            disabled={!playing}
            maxLength={40}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Button type="submit" disabled={!playing || !name.trim()}>{replaces ? 'Replace' : 'Save'}</Button>
        </form>
      </section>
      {removing && (
        <RemoveDialog
          name={removing.name}
          onCancel={() => setRemoving(null)}
          onRemove={() => {
            setRemoving(null);
            void attempt(async () => {
              await window.dusk.removePreset(removing.id);
              await refreshLists();
            });
          }}
        />
      )}
    </div>
  );
}
