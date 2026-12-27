import { useCallback, useEffect, useRef, useState } from 'react';

const AUTOSAVE_MS = 400;

export type SaveStatus = 'untouched' | 'saving' | 'saved' | 'failed';

/**
 * Saves shortly after the last change, when the component goes away, and when the window closes.
 * `save` and `saveNow` must keep their identity between renders. `save` reports its own errors and returns false.
 */
export function useAutosave<T>(initial: SaveStatus, save: (value: T) => Promise<boolean>, saveNow: (value: T) => void) {
  const [status, setStatus] = useState(initial);
  const pending = useRef<{ value: T } | null>(null);
  const timeout = useRef<ReturnType<typeof setTimeout>>(undefined);

  const flush = useCallback(async (): Promise<boolean> => {
    clearTimeout(timeout.current);
    const current = pending.current;
    if (!current) return true;
    if (!(await save(current.value))) {
      setStatus('failed');
      return false;
    }
    // Something newer may have been typed while this was saving.
    if (pending.current === current) {
      pending.current = null;
      setStatus('saved');
    }
    return true;
  }, [save]);

  const change = useCallback(
    (value: T) => {
      pending.current = { value };
      setStatus('saving');
      clearTimeout(timeout.current);
      timeout.current = setTimeout(() => void flush(), AUTOSAVE_MS);
    },
    [flush],
  );

  useEffect(() => {
    const onClose = () => {
      if (pending.current) saveNow(pending.current.value);
    };
    window.addEventListener('beforeunload', onClose);
    return () => {
      window.removeEventListener('beforeunload', onClose);
      void flush();
    };
  }, [flush, saveNow]);

  return { status, change, flush };
}
