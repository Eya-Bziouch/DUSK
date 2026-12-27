import { useEffect, useState } from 'react';

/** The current time, refreshed while `active`. Only triggers redraws; durations come from timestamps. */
export function useNow(active: boolean, everyMs = 250): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!active) return;
    const update = () => setNow(Date.now());
    update();
    const id = setInterval(update, everyMs);
    return () => clearInterval(id);
  }, [active, everyMs]);
  return now;
}
