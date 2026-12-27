import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import type { Action, Mood } from './brain';
import { Controller, type View } from './controller';
import { Penguin } from './Penguin';

export interface CompanionHandle {
  play: (action: Action) => void;
}

interface Props extends View {
  ref?: Ref<CompanionHandle>;
  /** The mood it is in when it appears. The present one if left out. */
  first?: Mood;
  onAction?: (action: Action) => void;
  /** Clicking the notebook it holds out when a session is done. */
  onNotebook?: () => void;
}

/** The penguin, as wide as its container. It is only decoration, so screen readers skip it. */
export function Companion({ ref, world, music, night, still, bubbles, first, onAction, onNotebook }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const controller = useRef<Controller | null>(null);
  const notify = useRef(onAction);
  const [said, setSaid] = useState<string | null>(null);
  const { mood, level, waterAt, pace } = world;

  useEffect(() => {
    notify.current = onAction;
  }, [onAction]);
  useEffect(() => {
    const own = new Controller(box.current!, setSaid, (action) => notify.current?.(action));
    controller.current = own;
    return () => own.destroy();
  }, []);
  useEffect(() => {
    controller.current!.update({ world: { mood, level, waterAt, pace }, music, night, still, bubbles }, first);
  }, [mood, level, waterAt, pace, music, night, still, bubbles, first]);
  useImperativeHandle(ref, () => ({ play: (action) => controller.current?.play(action) }), []);

  return (
    <div aria-hidden className="relative aspect-[400/430] w-full">
      <div
        ref={box}
        className="companion size-full"
        onClick={(e) => {
          if (mood === 'done' && (e.target as Element).closest('[data-part="notebook"]')) onNotebook?.();
          else controller.current?.pet();
        }}
      >
        <Penguin />
      </div>
      {said && <p className="companion-bubble font-display">{said}</p>}
    </div>
  );
}
