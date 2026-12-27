import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { ACTION_MS, isNight, levelOf, type Action, type Mood } from '../companion/brain';
import { Companion } from '../companion/Companion';
import { BUBBLE_MS } from '../companion/controller';
import { useReducedMotion } from '../lib/useReducedMotion';
import { useSound } from '../sound/store';
import { useApp } from '../state/app';
import { skyOf, type CandleState } from './rules';
import { SCENE_DRAWINGS } from './scenes';

/** Kept when the page changes, so coming back does not repeat a reminder or a celebration. */
const already = { reminded: 0, remindedAt: 0, celebrated: 0 };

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
  /** Only the penguin, for Focus view. */
  alone?: boolean;
}

/** The scene under the timer. It gets simple values, so it is not drawn again on every tick. */
export const Scene = memo(function Scene({ mood, sessionId, waterAt, candle, flame, flowers, hour, alone = false }: Props) {
  const rain = useSound((s) => s.mix.rain !== undefined);
  const music = useSound((s) => (s.spotify.status === 'track' && s.spotify.playing) || Object.keys(s.mix).length > 0 || s.playing !== null);
  const Place = SCENE_DRAWINGS[useSound((s) => s.settings.scene)];
  const level = useSound((s) => s.settings.companionLevel);
  const bubbles = useSound((s) => s.settings.companionBubbles);
  const reduced = useReducedMotion();
  // Turned off, the desk is quiet too.
  const still = reduced || level === 'off';
  const stage = useRef<HTMLDivElement>(null);
  const mug = useRef<HTMLDivElement>(null);
  // Unless the page changed while the bubble was still up: then it is given again here.
  const [reminded] = useState(() => (Date.now() - already.remindedAt < BUBBLE_MS ? 0 : already.reminded));
  const [first] = useState<Mood>(() => (mood === 'done' && already.celebrated !== sessionId ? 'studying' : mood));

  useEffect(() => {
    const update = () => stage.current?.toggleAttribute('data-asleep', document.hidden);
    update();
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);

  const onAction = useCallback((action: Action) => {
    if (action === 'yawn') Object.assign(already, { reminded: sessionId, remindedAt: Date.now() });
    if (action === 'celebrate') already.celebrated = sessionId;
    // It drinks from the mug on the desk.
    if (action === 'sip' && !still) mug.current?.animate([{ offset: 0.1, opacity: 1 }, { offset: 0.14, opacity: 0 }, { offset: 0.88, opacity: 0 }, { offset: 0.92, opacity: 1 }], ACTION_MS.sip);
  }, [sessionId, still]);
  const onNotebook = useCallback(() => {
    const { finished, openNote } = useApp.getState();
    if (finished) openNote(finished);
  }, []);

  const at = new Date(2000, 0, 1, hour);
  const penguin = level !== 'off' && (
    <Companion
      world={{ mood, level: levelOf(level, mood), waterAt: reminded === sessionId ? null : waterAt, pace: 1 }}
      first={first}
      music={music}
      night={isNight(at)}
      still={still}
      bubbles={bubbles}
      onAction={onAction}
      onNotebook={onNotebook}
    />
  );
  if (alone) return <div aria-hidden ref={stage} data-still={still || undefined} className="companion-alone">{penguin}</div>;
  return (
    <div aria-hidden ref={stage} data-still={still || undefined} className="scene">
      <div className="scene-stage">
        <Place sky={skyOf(at)} rain={rain} candle={{ left: candle, flame }} flowers={flowers} steaming={mood === 'studying'} still={still} mug={mug}>
          {penguin}
        </Place>
      </div>
    </div>
  );
});
