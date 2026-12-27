import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { ACTION_MS, isNight, type Action, type Mood } from '../companion/brain';
import { Companion } from '../companion/Companion';
import { useSound } from '../sound/store';
import { useApp } from '../state/app';
import { NightDesk } from './NightDesk';
import { skyOf, type CandleState } from './rules';

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(reducedMotion.matches);
  useEffect(() => {
    const update = () => setReduced(reducedMotion.matches);
    reducedMotion.addEventListener('change', update);
    return () => reducedMotion.removeEventListener('change', update);
  }, []);
  return reduced;
}

/** Kept when the page changes, so coming back does not repeat a reminder or a celebration. */
const already = { reminded: 0, celebrated: 0 };

interface Props {
  mood: Mood;
  /** The running or just finished session, or 0. */
  sessionId: number;
  waterAt: number | null;
  candle: CandleState['left'];
  flame: CandleState['flame'];
  flowers: number;
  /** The hour of the day, which is all the window and the sleeping cap depend on. */
  hour: number;
}

/** The scene under the timer. It gets simple values, so it is not drawn again on every tick. */
export const Scene = memo(function Scene({ mood, sessionId, waterAt, candle, flame, flowers, hour }: Props) {
  const rain = useSound((s) => s.mix.rain !== undefined);
  const music = useSound((s) => (s.spotify.status === 'track' && s.spotify.playing) || Object.keys(s.mix).length > 0 || s.playing !== null);
  const still = useReducedMotion();
  const stage = useRef<HTMLDivElement>(null);
  const mug = useRef<HTMLDivElement>(null);
  const [first] = useState<Mood>(() => (mood === 'done' && already.celebrated !== sessionId ? 'studying' : mood));

  useEffect(() => {
    const update = () => stage.current?.toggleAttribute('data-asleep', document.hidden);
    update();
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);

  const onAction = useCallback((action: Action) => {
    if (action === 'yawn') already.reminded = sessionId;
    if (action === 'celebrate') already.celebrated = sessionId;
    // It drinks from the mug on the desk.
    if (action === 'sip') mug.current?.animate([{ offset: 0.1, opacity: 1 }, { offset: 0.14, opacity: 0 }, { offset: 0.88, opacity: 0 }, { offset: 0.92, opacity: 1 }], ACTION_MS.sip);
  }, [sessionId]);
  const onNotebook = useCallback(() => {
    const { finished, openNote } = useApp.getState();
    if (finished) openNote(finished);
  }, []);

  const at = new Date(2000, 0, 1, hour);
  return (
    <div aria-hidden ref={stage} className="scene">
      <div className="scene-stage">
        <NightDesk sky={skyOf(at)} rain={rain} candle={{ left: candle, flame }} flowers={flowers} steaming={mood === 'studying'} mug={mug}>
          <Companion
            world={{ mood, level: mood === 'studying' || mood === 'paused' ? 'calm' : 'lively', waterAt: already.reminded === sessionId ? null : waterAt, pace: 1 }}
            first={first}
            music={music}
            night={isNight(at)}
            still={still}
            bubbles
            onAction={onAction}
            onNotebook={onNotebook}
          />
        </NightDesk>
      </div>
    </div>
  );
});
