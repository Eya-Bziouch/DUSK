import { Search } from 'lucide-react';
import { lazy, Suspense, useEffect } from 'react';
import { APP_NAME } from '../shared/app';
import { formatClock, formatRemaining } from '../shared/time';
import { phaseOf } from '../shared/timer';
import type { TimerEnd } from '../shared/types';
import { SearchDialog } from './components/SearchDialog';
import { Digits } from './components/Digits';
import { NoteScreen } from './components/NoteScreen';
import { PlayerWindows } from './sound/PlayerWindows';
import { SoundBar } from './sound/SoundBar';
import { useSound } from './sound/store';
import { SessionDialogs } from './components/SessionDialogs';
import { Toast } from './components/Toast';
import { IconButton } from './components/ui';
import { chime } from './lib/chime';
import { PAGES } from './lib/pages';
import { useNow } from './lib/useNow';
import { useShortcuts } from './lib/useShortcuts';
import { Notes } from './pages/Notes';
import { FocusView } from './pages/FocusView';
import { Habits } from './pages/Habits';
import { Settings } from './pages/Settings';
import { Study } from './pages/Study';
import { Tasks } from './pages/Tasks';
import { useApp } from './state/app';
import { TaskDialog } from './tasks/TaskDialog';

/** Loaded on first use, because the chart library is large. */
const Analytics = lazy(() => import('./pages/Analytics').then((m) => ({ default: m.Analytics })));

/** For development, opened with Ctrl+Shift+P. */
const PenguinPreview = import.meta.env.DEV && lazy(() => import('./pages/PenguinPreview').then((m) => ({ default: m.PenguinPreview })));

const END_MESSAGES: Record<TimerEnd, string> = {
  focus: 'Focus done. Time for a break.',
  break: 'The break is over.',
  countdown: 'Time is up.',
};

function announce(end: TimerEnd): void {
  // Focus view already says it, and a message would cover its digits.
  if (!useApp.getState().focusView) useApp.getState().notify(END_MESSAGES[end]);
  if (useSound.getState().settings.chime) chime(end !== 'break');
}

/** The tray asks for this. The questions about an interrupted session come first. */
function stopFromTray(): void {
  const { timer, stop } = useApp.getState();
  if (timer.active && !timer.needsRecovery && !timer.gap) void stop();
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
      className="flex h-9 min-w-0 items-center gap-3 rounded-lg px-3 transition hover:bg-card"
    >
      <span className="truncate text-muted">{label || active.topicName}</span>
      <span className={`font-semibold ${active.status === 'running' ? 'text-primary' : 'text-muted'}`}>
        <Digits time={name === 'stopwatch' ? formatClock(ms) : formatRemaining(ms)} />
      </span>
    </button>
  );
}

export function App() {
  const { ready, page, noteFor, searching, editingTask } = useApp();
  const hasSession = useApp((s) => s.timer.active !== null);
  const focusing = useApp((s) => s.focusView && s.timer.active !== null && s.noteFor === null);
  const { load, setTimer, setPage, setSearching, editTask } = useApp.getState();
  useEffect(() => {
    void useSound.getState().load().then(load);
    const stopEnds = window.dusk.onTimerEnd(announce);
    const stopRequests = window.dusk.onStopRequest(stopFromTray);
    const stopTimer = window.dusk.onTimerChange(setTimer);
    const stopSpotify = window.dusk.onSpotifyChange((spotify) => useSound.setState({ spotify }));
    return () => {
      stopEnds();
      stopRequests();
      stopTimer();
      stopSpotify();
    };
  }, [load, setTimer]);
  useShortcuts();

  return (
    <div className="flex h-full flex-col">
      <header hidden={focusing} className="flex items-center gap-8 px-7 pt-5 pb-4">
        <span className="font-display text-2xl font-bold">{APP_NAME}</span>
        <nav className="flex gap-1">
          {PAGES.map(({ id, label, icon: Icon, keys }) => (
            <button
              key={id}
              type="button"
              disabled={noteFor !== null}
              title={keys}
              aria-current={page === id ? 'page' : undefined}
              onClick={() => setPage(id)}
              className={`flex h-9 items-center gap-2 rounded-lg px-3.5 font-display font-semibold transition disabled:opacity-40 ${
                page === id ? 'bg-selected text-on-selected' : 'text-muted hover:text-text'
              }`}
            >
              <Icon size={16} /> {label}
            </button>
          ))}
        </nav>
        <div className="ml-auto flex min-w-0 items-center gap-1">
          {hasSession && page !== 'study' && <MiniClock />}
          <IconButton label="Search everything (Ctrl+K)" disabled={noteFor !== null} className="disabled:opacity-40" onClick={() => setSearching(true)}><Search size={18} /></IconButton>
        </div>
      </header>
      <main className="min-h-0 flex-1 px-7 pb-5">
        {ready &&
          (noteFor ? (
            <NoteScreen key={noteFor.id} session={noteFor} />
          ) : focusing ? (
            <FocusView />
          ) : (
            {
              study: <Study />,
              tasks: <Tasks />,
              notes: <Notes />,
              analytics: <Suspense><Analytics /></Suspense>,
              habits: <Habits />,
              settings: <Settings />,
              penguin: PenguinPreview && <Suspense><PenguinPreview /></Suspense>,
            }[page]
          ))}
      </main>
      <div hidden={focusing}><SoundBar /></div>
      <PlayerWindows quiet={focusing} />
      <SessionDialogs />
      {searching && <SearchDialog onClose={() => setSearching(false)} />}
      {editingTask && <TaskDialog task={editingTask} onClose={() => editTask(null)} />}
      <Toast />
    </div>
  );
}
