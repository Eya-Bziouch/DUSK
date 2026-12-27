import { BookOpen, ChartColumn, ListTodo, Repeat, NotebookText, Settings as SettingsIcon } from 'lucide-react';
import { lazy, Suspense, useEffect } from 'react';
import { APP_NAME } from '../shared/app';
import { formatClock, formatRemaining } from '../shared/time';
import { phaseOf } from '../shared/timer';
import type { TimerEnd } from '../shared/types';
import { NoteScreen } from './components/NoteScreen';
import { PlayerWindows } from './sound/PlayerWindows';
import { SoundBar } from './sound/SoundBar';
import { useSound } from './sound/store';
import { SessionDialogs } from './components/SessionDialogs';
import { Toast } from './components/Toast';
import { chime } from './lib/chime';
import { useNow } from './lib/useNow';
import { Notes } from './pages/Notes';
import { Habits } from './pages/Habits';
import { Settings } from './pages/Settings';
import { Study } from './pages/Study';
import { Tasks } from './pages/Tasks';
import { useApp, type Page } from './state/app';

/** Loaded on first use, because the chart library is large. */
const Analytics = lazy(() => import('./pages/Analytics').then((m) => ({ default: m.Analytics })));

const PAGES: { id: Page; label: string; icon: typeof BookOpen }[] = [
  { id: 'study', label: 'Study', icon: BookOpen },
  { id: 'tasks', label: 'Tasks', icon: ListTodo },
  { id: 'notes', label: 'Notes', icon: NotebookText },
  { id: 'analytics', label: 'Analytics', icon: ChartColumn },
  { id: 'habits', label: 'Habits', icon: Repeat },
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

const END_MESSAGES: Record<TimerEnd, string> = {
  focus: 'Focus done. Time for a break.',
  break: 'The break is over.',
  countdown: 'Time is up.',
};

function announce(end: TimerEnd): void {
  useApp.getState().notify(END_MESSAGES[end]);
  if (useSound.getState().settings.chime) chime(end !== 'break');
}

/** The running timer, visible from every other page. */
function MiniClock() {
  const active = useApp((s) => s.timer.active)!;
  const now = useNow(true);
  const { name, ms } = phaseOf(active, now);
  const label = { stopwatch: '', focus: 'Focus', break: 'Break', breakOver: 'Break is over', countdown: '', timeUp: 'Time is up' }[name];
  return (
    <button
      type="button"
      title="Back to the timer"
      onClick={() => useApp.getState().setPage('study')}
      className="ml-auto flex h-9 min-w-0 items-center gap-3 rounded-lg px-3 transition hover:bg-card"
    >
      <span className="truncate text-muted">{label || active.topicName}</span>
      <span className={`digits font-semibold ${active.status === 'running' ? 'text-primary' : 'text-muted'}`}>
        {name === 'stopwatch' ? formatClock(ms) : formatRemaining(ms)}
      </span>
    </button>
  );
}

export function App() {
  const { ready, page, noteFor } = useApp();
  const hasSession = useApp((s) => s.timer.active !== null);
  const { load, setTimer, setPage } = useApp.getState();
  useEffect(() => {
    void useSound.getState().load().then(load);
    const stopEnds = window.dusk.onTimerEnd(announce);
    const stopTimer = window.dusk.onTimerChange(setTimer);
    const stopSpotify = window.dusk.onSpotifyChange((spotify) => useSound.setState({ spotify }));
    return () => {
      stopEnds();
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
        {hasSession && page !== 'study' && <MiniClock />}
      </header>
      <main className="min-h-0 flex-1 px-7 pb-5">
        {ready &&
          (noteFor ? (
            <NoteScreen key={noteFor.id} session={noteFor} />
          ) : (
            {
              study: <Study />,
              tasks: <Tasks />,
              notes: <Notes />,
              analytics: <Suspense><Analytics /></Suspense>,
              habits: <Habits />,
              settings: <Settings />,
            }[page]
          ))}
      </main>
      <SoundBar />
      <PlayerWindows />
      <SessionDialogs />
      <Toast />
    </div>
  );
}
