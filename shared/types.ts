export interface Subject {
  id: number;
  name: string;
  color: string;
  weeklyGoalMinutes: number | null;
  archived: boolean;
}

export interface Topic {
  id: number;
  subjectId: number;
  name: string;
}

/** A stretch of uninterrupted study. `end` is null while the timer is running. Times are epoch ms. */
export interface Segment {
  start: number;
  end: number | null;
}

export type SessionStatus = 'running' | 'paused' | 'finished';

export type TimerKind = 'stopwatch' | 'pomodoro' | 'countdown';

export type TimerMode =
  | { kind: 'stopwatch' }
  | { kind: 'pomodoro'; focusMinutes: number; breakMinutes: number }
  | { kind: 'countdown'; minutes: number };

export interface StartOptions {
  mode?: TimerMode;
  taskId?: number | null;
}

/** What reached zero. */
export type TimerEnd = 'focus' | 'break' | 'countdown';

/** The lengths and position of a Pomodoro or countdown. Studied time still comes from the segments. */
export interface Plan {
  /** Length of one focus, or of the countdown. */
  targetMs: number;
  /** 0 for a countdown. */
  breakMs: number;
  /** Time already studied when the current focus began. */
  baseMs: number;
  breakStartedAt: number | null;
  /** Focus periods completed. */
  rounds: number;
}

export interface Session {
  id: number;
  kind: TimerKind;
  plan: Plan | null;
  subjectId: number;
  subjectName: string;
  subjectColor: string;
  topicId: number;
  topicName: string;
  status: SessionStatus;
  startedAt: number;
  endedAt: number | null;
  segments: Segment[];
  noteId: number | null;
}

export const TASK_STATUSES = ['todo', 'doing', 'done'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];
export const PRIORITIES = ['low', 'normal', 'high'] as const;
export type Priority = (typeof PRIORITIES)[number];

export interface TaskInput {
  title: string;
  subjectId: number | null;
  status: TaskStatus;
  /** Local day as YYYY-MM-DD. */
  due: string | null;
  priority: Priority;
}

export interface Task extends TaskInput {
  id: number;
  /** Time studied in sessions started from this task. */
  studiedMs: number;
}

/** A stretch of study for the statistics. The running session counts until now. */
export interface StudyPiece {
  sessionId: number;
  subjectId: number;
  start: number;
  end: number;
}

export interface Habit {
  id: number;
  name: string;
  /** Days it was done, as YYYY-MM-DD. */
  days: string[];
}

export interface NoteSummary {
  id: number;
  sessionId: number | null;
  subjectId: number;
  subjectName: string;
  subjectColor: string;
  topicId: number;
  topicName: string;
  /** When the session started, or when a note without a session was created. */
  date: number;
  durationMs: number | null;
  preview: string;
  pinned: boolean;
  tags: string[];
}

export interface Note extends NoteSummary {
  /** TipTap document, serialised as JSON. */
  content: string;
}

export interface SearchHit {
  noteId: number;
  /** Matched words sit between SEARCH_MARK.start and SEARCH_MARK.end. */
  snippet: string;
}

export const SEARCH_MARK = { start: '\u0001', end: '\u0002' } as const;

export interface UnclearItem {
  noteId: number;
  path: number[];
  text: string;
  resolved: boolean;
}

export type SpotifyCommand = 'playpause' | 'pause' | 'next' | 'previous';

export type SpotifyState =
  /** Spotify is closed, or has not played anything since it opened. */
  | { status: 'closed' }
  /** Windows' media controls could not be read. */
  | { status: 'unavailable' }
  | {
      status: 'track';
      title: string;
      artist: string;
      album: string;
      cover: string | null;
      playing: boolean;
      canNext: boolean;
      canPrevious: boolean;
      /** Position at `updatedAt` (epoch ms). */
      positionMs: number;
      durationMs: number;
      updatedAt: number;
    };

export interface Playlist {
  id: number;
  uri: string;
  title: string;
}

export interface Video {
  id: number;
  videoId: string | null;
  listId: string | null;
  start: number;
  title: string;
  saved: boolean;
}

export const AMBIENT_SOUNDS = ['rain', 'brown', 'waves', 'wind'] as const;
export type AmbientSound = (typeof AMBIENT_SOUNDS)[number];
/** Volume from 0 to 1 of each sound that is playing. */
export type Mix = Partial<Record<AmbientSound, number>>;

export interface Preset {
  id: number;
  name: string;
  mix: Mix;
}

export const THEMES = ['dark', 'light', 'system'] as const;
export type Theme = (typeof THEMES)[number];

export const TIMER_FONT_CHOICES = ['titan', 'baloo', 'sniglet', 'chango', 'grandstander'] as const;
export type TimerFont = (typeof TIMER_FONT_CHOICES)[number];

/** `auto` is calm during a session and lively otherwise. `off` hides the penguin and keeps the desk still. */
export const COMPANION_LEVELS = ['auto', 'lively', 'calm', 'off'] as const;
export type CompanionLevel = (typeof COMPANION_LEVELS)[number];

export const SCENES = ['desk', 'igloo', 'garden', 'candles'] as const;
export type SceneName = (typeof SCENES)[number];

export const STICKERS = ['flower', 'star', 'book', 'candle', 'fish', 'leaf', 'moon', 'cup'] as const;
export type StickerName = (typeof STICKERS)[number];

export interface Settings {
  /** By subject id. A subject without one has a coloured dot. */
  subjectStickers: Partial<Record<number, StickerName>>;
  timerFont: TimerFont;
  /** Where the penguin sits, under the timer. */
  scene: SceneName;
  companionName: string;
  companionLevel: CompanionLevel;
  /** The penguin may say something, such as the water reminder. */
  companionBubbles: boolean;
  theme: Theme;
  /** Windows notifications when a timer ends while the app is not in front. */
  notifications: boolean;
  /** Whether closing to the tray was explained once. */
  trayExplained: boolean;
  /** Offered when starting the next session. */
  timerKind: TimerKind;
  focusMinutes: number;
  breakMinutes: number;
  countdownMinutes: number;
  /** Play a sound when a focus, break or countdown ends. */
  chime: boolean;
  pauseSpotifyForVideo: boolean;
  ambientVolumes: Record<AmbientSound, number>;
}

export const DEFAULT_SETTINGS: Settings = {
  subjectStickers: {},
  timerFont: 'titan',
  scene: 'desk',
  companionName: 'Plume',
  companionLevel: 'auto',
  companionBubbles: true,
  theme: 'dark',
  notifications: true,
  trayExplained: false,
  timerKind: 'stopwatch',
  focusMinutes: 50,
  breakMinutes: 10,
  countdownMinutes: 30,
  chime: true,
  pauseSpotifyForVideo: false,
  ambientVolumes: { rain: 0.6, brown: 0.5, waves: 0.6, wind: 0.5 },
};

/** What a chosen backup contains. */
export interface BackupInfo {
  sessions: number;
  notes: number;
  lastSession: number | null;
}

export type ExportScope = { kind: 'all' } | { kind: 'subject' | 'note'; id: number };

export interface Gap {
  from: number;
  to: number;
}

export interface TimerState {
  active: Session | null;
  /** The active session was left open by a crash or by closing the app. */
  needsRecovery: boolean;
  /** Time during which the PC slept, waiting for a keep/remove decision. */
  gap: Gap | null;
}

export interface SubjectInput {
  name: string;
  color: string;
  weeklyGoalMinutes: number | null;
  archived: boolean;
}

/** Autosave of an existing note, or the first save of a session's note. */
export type NoteInput = { content: string } & ({ noteId: number } | { sessionId: number });
