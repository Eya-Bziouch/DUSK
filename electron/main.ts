import { app, BrowserWindow, dialog, ipcMain, Menu, net, powerMonitor, protocol, session, shell } from 'electron';
import { mkdirSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { pathToFileURL } from 'node:url';
import { API_METHODS, type Api, type ApiMethod } from '../shared/api';
import { APP_ID, APP_NAME } from '../shared/app';
import type { NoteInput } from '../shared/types';
import { migrate } from './db/migrations';
import { Store } from './db/store';
import { selfTest } from './selftest';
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
  "img-src 'self' data: blob:",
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

function serveUi(): void {
  protocol.handle('dusk', async (request) => {
    const path = decodeURIComponent(new URL(request.url).pathname);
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

function connect(store: Store, timer: Timer): void {
  const api: Api = {
    getTimer: () => timer.state(),
    startSession: (subjectId, topic) => timer.start(subjectId, topic),
    pauseSession: () => timer.pause(),
    resumeSession: () => timer.resume(),
    stopSession: () => timer.stop(),
    acceptRecovery: () => timer.acceptRecovery(),
    resolveGap: (keep) => timer.resolveGap(keep),
    listSubjects: () => store.listSubjects(),
    createSubject: (input) => store.createSubject(input),
    updateSubject: (id, input) => store.updateSubject(id, input),
    listTopics: (subjectId) => store.listTopics(subjectId),
    getLastSubjectId: () => store.getLastSubjectId(),
    listSessions: (limit) => store.listSessions(limit),
    deleteSession: (id) => store.deleteSession(id),
    restoreSession: (id) => store.restoreSession(id),
    getNoteForSession: (id) => store.getNoteForSession(id),
    saveNote: (input) => store.saveNote(input),
    deleteNote: (id) => store.deleteNote(id),
    restoreNote: (id) => store.restoreNote(id),
  };

  ipcMain.handle('api', (_event, name: ApiMethod, args: unknown[]) => {
    if (!API_METHODS.includes(name)) return { ok: false, message: 'Unknown request.' };
    try {
      return { ok: true, value: (api[name] as (...a: unknown[]) => unknown)(...args) };
    } catch (error) {
      return { ok: false, message: error instanceof Error ? error.message : String(error) };
    }
  });

  ipcMain.on('save-note-now', (event, input: NoteInput) => {
    try {
      store.saveNote(input);
      event.returnValue = true;
    } catch {
      event.returnValue = false;
    }
  });
}

function start(): void {
  mkdirSync(dataDir, { recursive: true });
  const db = new DatabaseSync(join(dataDir, 'dusk.db'));
  db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL; PRAGMA foreign_keys = ON;');
  migrate(db);
  const store = new Store(db);
  const timer = new Timer(store);
  connect(store, timer);

  const tick = () => {
    if (timer.tick()) window?.webContents.send('timer', timer.state());
  };
  setInterval(tick, TICK_MS);
  powerMonitor.on('suspend', tick);
  powerMonitor.on('resume', tick);
  app.on('will-quit', () => db.close());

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
    serveUi();
    identifyToYouTube(session.defaultSession);
    if (selfTestFile) {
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
