import { Minimize2 } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { ActiveSession } from '../components/ActiveSession';
import { Button } from '../components/ui';
import { useNow } from '../lib/useNow';
import { moodOf, waterAt } from '../scene/rules';
import { Scene } from '../scene/Scene';
import { useApp } from '../state/app';

/** A quiet screen for a running session: the digits, the penguin and Stop. */
export function FocusView() {
  const timer = useApp((s) => s.timer);
  const now = useNow(true);
  const page = useRef<HTMLElement>(null);
  // Not on Stop: the space bar pauses, and must never stop the session by accident.
  useEffect(() => page.current?.focus(), []);

  return (
    <section ref={page} tabIndex={-1} aria-label="Focus view" className="relative flex h-full flex-col items-center justify-center gap-[clamp(1.5rem,6vh,4rem)] outline-none">
      <ActiveSession now={now} alone />
      <Scene alone mood={moodOf(timer, false, now)} sessionId={timer.active?.id ?? 0} waterAt={waterAt(timer.active)} candle={1} flame="out" flowers={0} hour={new Date(now).getHours()} />
      <Button variant="quiet" className="absolute top-5 right-0 text-sm" title="Esc" onClick={() => useApp.getState().setFocusView(false)}><Minimize2 size={16} /> Leave Focus view</Button>
    </section>
  );
}
