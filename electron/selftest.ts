import { app, BrowserWindow } from 'electron';
import { writeFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { setTimeout as sleep } from 'node:timers/promises';
import { migrate } from './db/migrations';
import { Spotify, type SpotifyMessage } from './spotify';

/**
 * Checks the parts that can behave differently once packaged. Run with:
 *   Dusk.exe --self-test=C:\path\result.json [--self-test-controls]
 * With --self-test-controls it also toggles Spotify playback twice.
 */
export async function selfTest(outFile: string, helperPath: string, controls: boolean): Promise<void> {
  const attempt = async (work: () => unknown) => {
    try {
      return await work();
    } catch (e) {
      return { ok: false, error: String(e) };
    }
  };
  const [sqlite, spotify, youtube] = await Promise.all([
    attempt(testSqlite),
    attempt(() => testSpotify(helperPath, controls)),
    attempt(testYouTube),
  ]);
  const versions = { packaged: app.isPackaged, electron: process.versions.electron, node: process.versions.node };
  writeFileSync(outFile, JSON.stringify({ versions, sqlite, spotify, youtube }, null, 2));
}

function testSqlite() {
  const db = new DatabaseSync(':memory:');
  migrate(db);
  db.exec(`CREATE VIRTUAL TABLE t USING fts5(body); INSERT INTO t VALUES ('Un index accélère la recherche')`);
  const hit = db.prepare(`SELECT snippet(t, 0, '[', ']', '…', 8) AS s FROM t WHERE t MATCH 'accel*'`).get();
  return { ok: hit !== undefined, version: db.prepare('SELECT sqlite_version() AS v').get()?.v, hit: hit?.s };
}

async function testSpotify(helperPath: string, controls: boolean) {
  const messages: SpotifyMessage[] = [];
  const spotify = new Spotify(helperPath, (m) => messages.push(m));
  const track = () => messages.findLast((m) => m.type === 'track');
  const until = async (test: () => boolean) => {
    for (let i = 0; i < 50 && !test(); i++) await sleep(100);
    return test();
  };
  try {
    await until(() => messages.length > 0);
    const first = track();
    if (!first) return { ok: false, messages: messages.slice(0, 3) };
    const read = { hasTitle: !!first.title, hasArtist: !!first.artist, hasCover: !!first.cover };
    if (!controls) return { ok: true, ...read };
    spotify.send('playpause');
    const liveUpdate = await until(() => track()?.playing === !first.playing);
    await sleep(500);
    spotify.send('playpause');
    const restored = await until(() => track()?.playing === first.playing);
    return { ok: liveUpdate && restored, ...read, liveUpdate, restored };
  } finally {
    spotify.close();
  }
}

async function testYouTube() {
  const window = new BrowserWindow({ show: false, width: 800, height: 600, webPreferences: { backgroundThrottling: false } });
  window.webContents.setAudioMuted(true);
  try {
    await window.loadURL('dusk://app/selftest.html');
    let last: unknown = null;
    for (let i = 0; i < 40; i++) {
      await sleep(500);
      const frame = window.webContents.mainFrame.frames.find((f) => f.url.includes('/embed/'));
      if (!frame) continue;
      last = await frame.executeJavaScript(`({
        time: document.querySelector('video')?.currentTime ?? 0,
        error: document.querySelector('.ytp-error-content-wrap')?.innerText ?? null,
        text: document.body?.innerText.slice(0, 200) ?? '',
      })`);
      const { time, error } = last as { time: number; error: string | null };
      if (time > 1) return { ok: true, playedSeconds: time };
      if (error) return { ok: false, error };
    }
    return { ok: false, last };
  } finally {
    window.destroy();
  }
}
