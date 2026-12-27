// Runs the UI with hot reload inside Electron. Restart it after changing files in electron/.
import { spawn } from 'node:child_process';
import electron from 'electron';
import { build, createServer } from 'vite';

await build({ configFile: 'vite.electron.config.ts' });
await build({ configFile: 'vite.electron.config.ts', mode: 'preload' });
const server = await createServer();
await server.listen();
const child = spawn(electron, ['.'], {
  stdio: 'inherit',
  env: { ...process.env, DUSK_DEV_URL: server.resolvedUrls.local[0] },
});
child.on('exit', async (code) => {
  await server.close();
  process.exit(code ?? 0);
});
