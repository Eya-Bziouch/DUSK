import { app, BrowserWindow, dialog, ipcMain, Menu, net, powerMonitor, protocol, session, shell } from 'electron';
import { existsSync, mkdirSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { pathToFileURL } from 'node:url';
import { API_METHODS, type Api, type ApiMethod } from '../shared/api';
import { APP_ID, APP_NAME } from '../shared/app';
import { parseSpotify, parseYouTube, spotifyPage, videoPage } from '../shared/links';
import type { ExportScope, NoteInput } from '../shared/types';
import { migrate, MIGRATIONS, schemaVersion } from './db/migrations';
import { Store } from './db/store';
import { conflicts, planExport, writeExport } from './export';
import { lookUpTitle } from './lookup';
import { selfTest } from './selftest';
import { Spotify } from './spotify';
import { TICK_MS, Timer } from './timer';
import { identifyToYouTube } from './youtube';

const devUrl = app.isPackaged ? undefined : process.env.DUSK_DEV_URL;
const uiRoot = join(__dirname, '../ui');
const helperPath = app.isPackaged
  ? join(process.resourcesPath, 'helper', 'media-helper.exe')
  : join(__dirname, '../helper/media-helper.exe');

const CSP = [
  "default-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: dusk://image",
  "font-src 'self' data:",
  'frame-src https://www.youtube.com https://www.youtube-nocookie.com',
  "object-src 'none'",
  "base-uri 'none'",
].join('; ');

// Development never touches the real data.
const dataDir =
  process.env.DUSK_DATA_DIR ?? join(app.getPath('appData'), app.isPackaged ? APP_ID : `${APP_ID}-dev`);
app.setPath('userData', dataDir);
app.setName(APP_NAME);
app.setAppUserModelId(`local.${APP_ID}`);

protocol.registerSchemesAsPrivileged([
  { scheme: 'dusk', privileges: { standard: true, secure: true, supportFetchAPI: true } },
]);

let window: BrowserWindow | null = null;
let closing = false;

/** Serves the interface at dusk://app/ and note images at dusk://image/. */
function serve(store: Store | null): void {
  protocol.handle('dusk', async (request) => {
    const url = new URL(request.url);
    const path = decodeURIComponent(url.pathname);
    if (url.host === 'image') {
      const image = store?.getImage(path.slice(1));
      if (!image) return new Response('Not found', { status: 404 });
      return new Response(Buffer.from(image.data), {
        headers: { 'Content-Type': image.mime, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'max-age=31536000' },
      });
    }
    const file = resolve(uiRoot, `.${path === '/' ? '/index.html' : path}`);
    if (!file.startsWith(uiRoot + sep)) return new Response('Not found', { status: 404 });
    const response = await net.fetch(pathToFileURL(file).toString());
    const headers = new Headers(response.headers);
    headers.set('Content-Security-Policy', CSP);
    return new Response(response.body, { status: response.status, headers });
  });
}

function createWindow(timer: Timer): BrowserWindow {
  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 1000,
    minHeight: 640,
    show: false,
    title: APP_NAME,
    backgroundColor: '#1C1628',
    webPreferences: { preload: join(__dirname, 'preload.cjs'), sandbox: true, contextIsolation: true },
  });
  win.once('ready-to-show', () => win.show());

  // Links open in the browser; the app window itself never navigates away.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) void shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (event) => {
    if (event.url !== win.webContents.getURL()) event.preventDefault();
  });

  win.on('close', (event) => {
    if (closing || !timer.state().active) return;
    event.preventDefault();
    void dialog
      .showMessageBox(win, {
        type: 'question',
        title: APP_NAME,
        message: 'A study session is still open.',
        detail: 'Your time so far is saved. You can continue or finish the session next time you open the app.',
        buttons: ['Stay here', 'Close anyway'],
        defaultId: 0,
        cancelId: 0,
        noLink: true,
      })
      .then(({ response }) => {
        if (response !== 1) return;
        closing = true;
        timer.tick();
        win.close();
      });
  });

  void win.loadURL(devUrl ?? 'dusk://app/');
  return win;
}

async function exportNotes(store: Store, scope: ExportScope): Promise<number | null> {
  if (!window) return null;
  const picked = await dialog.showOpenDialog(window, {
    title: 'Choose a folder for the Markdown files',
    buttonLabel: 'Export here',
    properties: ['openDirectory', 'createDirectory'],
  });
  const folder = picked.filePaths[0];
  if (picked.canceled || !folder) return null;

  const all = store.allNotes();
  const wanted = all.filter((n) => scope.kind === 'all' || scope.id === (scope.kind === 'note' ? n.id : n.subjectId));
  const files = planExport(all, (n) => wanted.includes(n), (id) => store.getImage(id));
  const changed = conflicts(folder, files);
  if (changed.length > 0) {
    const { response } = await dialog.showMessageBox(window, {
      type: 'question',
      title: APP_NAME,
      message: changed.length === 1 ? 'Replace 1 file?' : `Replace ${changed.length} files?`,
      detail: `These files already exist in this folder with different content:\n\n${changed
        .slice(0, 8)
        .map((f) => f.path)
        .join('\n')}${changed.length > 8 ? '\n…' : ''}`,
      buttons: ['Cancel', 'Replace'],
      defaultId: 1,
      cancelId: 0,
      noLink: true,
    });
    if (response !== 1) return null;
  }
  writeExport(folder, files);
  return wanted.length;
}

/** Answers a call that blocks the interface, used only while the window closes. */
function onClosing<T>(channel: string, save: (value: T) => void): void {
  ipcMain.on(channel, (event, value: T) => {
    try {
      save(value);
      event.returnValue = true;
    } catch {
      event.returnValue = false;
    }
  });
}

function connect(store: Store, timer: Timer, spotify: Spotify, afterCall: () => void): void {
  const api: Api = {
    getTimer: () => timer.state(),
    startSession: (subjectId, topic, options) => timer.start(subjectId, topic, options),
    pauseSession: () => timer.pause(),
    resumeSession: () => timer.resume(),
    extendTimer: (minutes) => timer.extend(minutes),
    stopSession: () => timer.stop(),
    acceptRecovery: () => timer.acceptRecovery(),
    resolveGap: (keep) => timer.resolveGap(keep),
    listSubjects: () => store.listSubjects(),
    createSubject: (input) => store.createSubject(input),
    updateSubject: (id, input) => store.updateSubject(id, input),
    listTopics: (subjectId) => store.listTopics(subjectId),
    getLastSubjectId: () => store.getLastSubjectId(),
    listSessions: (from, to) => store.listSessions(from, to),
    deleteSession: (id) => store.deleteSession(id),
    restoreSession: (id) => store.restoreSession(id),
    getStudyTime: () => store.getStudyTime(),
    listHabits: () => store.listHabits(),
    saveHabit: (id, name) => store.saveHabit(id, name),
    setHabitDay: (id, day, done) => store.setHabitDay(id, day, done),
    deleteHabit: (id) => store.deleteHabit(id),
    restoreHabit: (id) => store.restoreHabit(id),
    listTasks: () => store.listTasks(),
    createTask: (input) => store.createTask(input),
    updateTask: (id, input) => store.updateTask(id, input),
    moveTask: (id, status, index) => store.moveTask(id, status, index),
    deleteTask: (id) => store.deleteTask(id),
    restoreTask: (id) => store.restoreTask(id),
    getScratchpad: () => store.getScratchpad(),
    saveScratchpad: (content) => store.saveScratchpad(content),
    listNotes: () => store.listNotes(),
    getNote: (id) => store.getNote(id),
    getNoteForSession: (id) => store.getNoteForSession(id),
    createNote: (subjectId, topic) => store.createNote(subjectId, topic),
    saveNote: (input) => store.saveNote(input),
    deleteNote: (id) => store.deleteNote(id),
    restoreNote: (id) => store.restoreNote(id),
    setPinned: (id, pinned) => store.setPinned(id, pinned),
    setTags: (id, tags) => store.setTags(id, tags),
    searchNotes: (query) => store.searchNotes(query),
    listUnclear: () => store.listUnclear(),
    resolveUnclear: (item, resolved) => store.resolveUnclear(item, resolved),
    saveImage: (mime, data) => store.saveImage(mime, data),
    exportNotes: (scope) => exportNotes(store, scope),
    getSettings: () => store.getSettings(),
    changeSettings: (changes) => store.changeSettings(changes),
    getSpotify: () => spotify.state,
    controlSpotify: (command) => spotify.send(command),
    openSpotify: async (id) => {
      const uri = id === null ? 'spotify:' : store.listPlaylists().find((p) => p.id === id)?.uri;
      if (!uri) throw new Error('This playlist is no longer in your list.');
      await shell.openExternal(uri).catch(() => {
        throw new Error('Spotify could not be opened. Is it installed?');
      });
    },
    listPlaylists: () => store.listPlaylists(),
    addPlaylist: async (link, name) => {
      const uri = parseSpotify(link);
      if (!uri) throw new Error('This is not a Spotify link. In Spotify, choose Share, then Copy link.');
      const title = name.trim() || (await lookUpTitle('spotify', spotifyPage(uri)));
      return title ? store.addPlaylist(uri, title) : null;
    },
    removePlaylist: (id) => store.removePlaylist(id),
    listVideos: () => store.listVideos(),
    addVideo: async (link) => {
      const parsed = parseYouTube(link);
      if (!parsed) throw new Error('This is not a YouTube video or playlist link.');
      return store.playVideo(parsed, await lookUpTitle('youtube', videoPage({ ...parsed, start: 0 })));
    },
    replayVideo: (id) => store.playVideo(store.getVideo(id), null),
    setVideoSaved: (id, saved) => store.setVideoSaved(id, saved),
    removeVideo: (id) => store.removeVideo(id),
    openVideoInBrowser: (id) => shell.openExternal(videoPage(store.getVideo(id))),
    listPresets: () => store.listPresets(),
    savePreset: (name, mix) => store.savePreset(name, mix),
    removePreset: (id) => store.removePreset(id),
  };

  ipcMain.handle('api', async (_event, name: ApiMethod, args: unknown[]) => {
    if (!API_METHODS.includes(name)) return { ok: false, message: 'Unknown request.' };
    try {
      return { ok: true, value: await (api[name] as (...a: unknown[]) => unknown)(...args) };
    } catch (error) {
      return { ok: false, message: error instanceof Error ? error.message : String(error) };
    } finally {
      afterCall();
    }
  });

  onClosing('save-note-now', (input: NoteInput) => store.saveNote(input));
  onClosing('save-scratchpad-now', (content: string) => store.saveScratchpad(content));
}

/** Keeps a copy of the data as it was before a new version of the app changes its structure. */
function backUpBeforeUpgrade(db: DatabaseSync): void {
  const version = schemaVersion(db);
  if (version === 0 || version >= MIGRATIONS.length) return;
  const copy = join(dataDir, `dusk-before-upgrade-v${version}.db`);
  if (!existsSync(copy)) db.prepare('VACUUM INTO ?').run(copy);
}

function start(): void {
  mkdirSync(dataDir, { recursive: true });
  const db = new DatabaseSync(join(dataDir, 'dusk.db'));
  db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL; PRAGMA foreign_keys = ON;');
  backUpBeforeUpgrade(db);
  migrate(db);
  const store = new Store(db);
  const send = (channel: string, value: unknown) => {
    if (window && !window.isDestroyed()) window.webContents.send(channel, value);
  };
  const timer = new Timer(store, Date.now, (end) => send('timer-end', end));
  serve(store);
  const spotify = new Spotify(helperPath, (state) => send('spotify', state));

  let alarm: NodeJS.Timeout | undefined;
  /** The regular tick is too coarse to end a countdown on the second. */
  const setAlarm = () => {
    clearTimeout(alarm);
    const end = timer.nextEnd();
    if (end !== null && end - Date.now() <= 2 * TICK_MS) alarm = setTimeout(tick, Math.max(1, end - Date.now()));
  };
  const tick = () => {
    if (timer.tick()) send('timer', timer.state());
    setAlarm();
  };
  connect(store, timer, spotify, setAlarm);
  setInterval(tick, TICK_MS);
  powerMonitor.on('suspend', tick);
  powerMonitor.on('resume', tick);
  app.on('will-quit', () => {
    clearTimeout(alarm);
    spotify.close();
    db.close();
  });

  window = createWindow(timer);
  app.on('second-instance', () => {
    if (window?.isMinimized()) window.restore();
    window?.focus();
  });
}

const selfTestFile = app.commandLine.getSwitchValue('self-test');

if (!selfTestFile && !app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('window-all-closed', () => {
    if (!selfTestFile) app.quit();
  });
  void app.whenReady().then(async () => {
    if (!devUrl) Menu.setApplicationMenu(null);
    identifyToYouTube(session.defaultSession);
    // Only the video player's full screen needs a permission.
    session.defaultSession.setPermissionRequestHandler((_contents, permission, done) => done(permission === 'fullscreen'));
    if (selfTestFile) {
      serve(null);
      await selfTest(selfTestFile, helperPath, app.commandLine.hasSwitch('self-test-controls'));
      app.quit();
      return;
    }
    try {
      start();
    } catch (error) {
      dialog.showErrorBox(APP_NAME, `Your data could not be opened. Nothing was changed.\n\n${String(error)}`);
      app.quit();
    }
  });
}
