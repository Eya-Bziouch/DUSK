import { useSyncExternalStore } from 'react';

const query = matchMedia('(prefers-reduced-motion: reduce)');
const subscribe = (changed: () => void) => {
  query.addEventListener('change', changed);
  return () => query.removeEventListener('change', changed);
};

/** Follows "Animation effects" in the Windows settings, also while the app is open. */
export const useReducedMotion = (): boolean => useSyncExternalStore(subscribe, () => query.matches);
