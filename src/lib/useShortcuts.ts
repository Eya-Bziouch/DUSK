import { useEffect } from 'react';
import { useApp, type Page } from '../state/app';
import { PAGES } from './pages';

/** Space must keep working normally on anything that can be typed in or pressed. */
const INTERACTIVE = 'input, textarea, select, button, a, summary, dialog, [contenteditable="true"]';

/** By key position for digits, because on some keyboards (AZERTY) they need Shift. */
function pageOf(e: KeyboardEvent): Page | undefined {
  if (e.key === ',') return 'settings';
  const digit = /^(?:Digit|Numpad)([1-5])$/.exec(e.code)?.[1];
  return digit ? PAGES[Number(digit) - 1]?.id : undefined;
}

export function useShortcuts(): void {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const { timer, finished, openNote, noteFor, shortSession, togglePause, stop, focusView, setFocusView, setPage, setSearching } = useApp.getState();
      if (e.repeat || noteFor || shortSession || document.querySelector('dialog[open]')) return;
      // AltGr arrives as Ctrl and Alt together, and types characters.
      const ctrl = e.ctrlKey && !e.altKey && !e.shiftKey;
      const page = ctrl ? pageOf(e) : undefined;
      if (page) {
        e.preventDefault();
        return setPage(page);
      }
      if (ctrl && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        return setSearching(true);
      }
      if (import.meta.env.DEV && e.ctrlKey && e.shiftKey && !e.altKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        return setPage('penguin');
      }
      if (finished && ctrl && e.key === 'Enter') {
        e.preventDefault();
        return openNote(finished);
      }
      if (focusView && e.key === 'Escape') return setFocusView(false);
      if (!timer.active || timer.needsRecovery || timer.gap) return;
      if (ctrl && e.key === 'Enter') {
        e.preventDefault();
        void stop();
      } else if (e.code === 'Space' && !e.ctrlKey && !e.altKey && !(e.target as Element).closest(INTERACTIVE)) {
        e.preventDefault();
        void togglePause();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
