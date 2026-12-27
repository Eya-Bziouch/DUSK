import { BookOpen, NotebookText, Settings as SettingsIcon } from 'lucide-react';
import { useEffect } from 'react';
import { APP_NAME } from '../shared/app';
import { NoteScreen } from './components/NoteScreen';
import { PlayerWindows } from './sound/PlayerWindows';
import { SoundBar } from './sound/SoundBar';
import { useSound } from './sound/store';
import { SessionDialogs } from './components/SessionDialogs';
import { Toast } from './components/Toast';
import { Notes } from './pages/Notes';
import { Settings } from './pages/Settings';
import { Study } from './pages/Study';
import { useApp, type Page } from './state/app';

const PAGES: { id: Page; label: string; icon: typeof BookOpen }[] = [
  { id: 'study', label: 'Study', icon: BookOpen },
  { id: 'notes', label: 'Notes', icon: NotebookText },
  { id: 'settings', label: 'Settings', icon: SettingsIcon },
];

/** Space must keep working normally on anything that can be typed in or pressed. */
const INTERACTIVE = 'input, textarea, select, button, a, summary, dialog, [contenteditable="true"]';

function useShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const { timer, noteFor, shortSession, togglePause, stop } = useApp.getState();
      if (!timer.active || timer.needsRecovery || timer.gap || noteFor || shortSession || e.repeat) return;
      if (document.querySelector('dialog[open]')) return;
      if (e.ctrlKey && e.key === 'Enter') {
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

export function App() {
  const { ready, page, noteFor } = useApp();
  const { load, setTimer, setPage } = useApp.getState();
  useEffect(() => {
    void load();
    void useSound.getState().load();
    const stopTimer = window.dusk.onTimerChange(setTimer);
    const stopSpotify = window.dusk.onSpotifyChange((spotify) => useSound.setState({ spotify }));
    return () => {
      stopTimer();
      stopSpotify();
    };
  }, [load, setTimer]);
  useShortcuts();

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center gap-8 px-7 pt-5 pb-4">
        <span className="font-serif text-2xl">{APP_NAME}</span>
        <nav className="flex gap-1">
          {PAGES.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              disabled={noteFor !== null}
              aria-current={page === id ? 'page' : undefined}
              onClick={() => setPage(id)}
              className={`flex h-9 items-center gap-2 rounded-lg px-3.5 font-medium transition disabled:opacity-40 ${
                page === id ? 'bg-selected text-on-selected' : 'text-muted hover:text-text'
              }`}
            >
              <Icon size={16} /> {label}
            </button>
          ))}
        </nav>
      </header>
      <main className="min-h-0 flex-1 px-7 pb-5">
        {ready && (noteFor ? <NoteScreen key={noteFor.id} session={noteFor} /> : page === 'study' ? <Study /> : page === 'notes' ? <Notes /> : <Settings />)}
      </main>
      <SoundBar />
      <PlayerWindows />
      <SessionDialogs />
      <Toast />
    </div>
  );
}
