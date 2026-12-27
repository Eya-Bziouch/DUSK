import { APP_ID, APP_NAME } from './shared/app.ts';

export default {
  appId: `local.${APP_ID}`,
  productName: APP_NAME,
  directories: { output: 'release' },
  files: ['dist/electron/**', 'dist/ui/**', 'package.json', '!node_modules/**'],
  extraResources: [{ from: 'dist/helper', to: 'helper' }],
  win: { target: 'nsis' },
};
