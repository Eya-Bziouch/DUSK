import { defineConfig } from 'vite';

// Bundles the main process or, with `--mode preload`, the preload script. They are built separately
// because a sandboxed preload must be one file. Only Electron and Node built-ins stay external.
export default defineConfig(({ mode }) => {
  const name = mode === 'preload' ? 'preload' : 'main';
  return {
    publicDir: false,
    ssr: { noExternal: true, external: ['electron'] },
    build: {
      ssr: true,
      target: 'node24',
      outDir: 'dist/electron',
      emptyOutDir: name === 'main',
      rollupOptions: {
        input: { [name]: `electron/${name}.ts` },
        external: ['electron', /^node:/],
        output: { format: 'cjs', entryFileNames: '[name].cjs' },
      },
    },
  };
});
