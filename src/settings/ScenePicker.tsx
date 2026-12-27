import { SCENES } from '../../shared/types';
import type { CandleState } from '../scene/rules';
import { SCENE_DRAWINGS, SCENE_LABELS } from '../scene/scenes';
import { useSound } from '../sound/store';

const CANDLE: CandleState = { left: 0.8, flame: 'lit' };

/** Each choice is the scene itself, small and without movement. */
export function ScenePicker() {
  const chosen = useSound((s) => s.settings.scene);
  const { changeSettings } = useSound.getState();
  return (
    <fieldset className="rounded-2xl bg-card px-5 pt-4 pb-5">
      <legend className="float-left mb-3 font-display font-semibold">Scene</legend>
      <div className="clear-both grid grid-cols-2 gap-2.5">
        {SCENES.map((name) => {
          const Place = SCENE_DRAWINGS[name];
          return (
            <label
              key={name}
              className={`relative cursor-pointer overflow-hidden rounded-xl bg-bg transition has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent ${name === chosen ? 'ring-2 ring-accent' : ''}`}
            >
              <input type="radio" name="scene" className="absolute opacity-0" checked={name === chosen} onChange={() => void changeSettings({ scene: name })} />
              <div aria-hidden data-still className="scene-preview pointer-events-none relative mt-4 aspect-[760/320] overflow-x-clip">
                <Place sky="dusk" rain={false} candle={CANDLE} flowers={5} steaming={false} still />
              </div>
              <span className="relative block bg-bg py-2 text-center text-sm text-muted">{SCENE_LABELS[name]}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
