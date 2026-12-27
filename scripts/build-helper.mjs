// Compiles the Spotify helper with the C# compiler that ships with Windows (.NET Framework 4).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const source = resolve('electron/native/MediaHelper.cs');
const out = resolve('dist/helper/media-helper.exe');
if (existsSync(out) && statSync(out).mtimeMs > statSync(source).mtimeMs) process.exit(0);

const windir = process.env.WINDIR ?? 'C:\\Windows';
const fw = join(windir, 'Microsoft.NET', 'Framework64', 'v4.0.30319');
const meta = join(windir, 'System32', 'WinMetadata');
const refs = [
  ...['Windows.Foundation', 'Windows.Media', 'Windows.Storage'].map((n) => join(meta, `${n}.winmd`)),
  ...[
    'System.Runtime',
    'System.Threading.Tasks',
    'System.Runtime.InteropServices.WindowsRuntime',
    'System.Web.Extensions',
  ].map((n) => join(fw, `${n}.dll`)),
];
mkdirSync('dist/helper', { recursive: true });
execFileSync(
  join(fw, 'csc.exe'),
  ['/nologo', '/target:exe', '/platform:x64', '/optimize+', `/out:${out}`, ...refs.map((r) => `/r:${r}`), source],
  { stdio: 'inherit' },
);
