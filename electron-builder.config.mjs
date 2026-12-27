import { APP_ID, APP_NAME } from './shared/app.ts';

export default {
  appId: `local.${APP_ID}`,
  productName: APP_NAME,
  directories: { output: 'release' },
  files: ['dist/electron/**', 'dist/ui/**', 'package.json', '!node_modules/**'],
  extraResources: [
    { from: 'dist/helper', to: 'helper' },
    { from: 'build/icon.ico', to: 'icon.ico' },
  ],
  win: { target: 'nsis', icon: 'build/icon.ico' },
  // Installs for the current user only, so Windows does not ask for an administrator.
  nsis: {
    oneClick: true,
    perMachine: false,
    deleteAppDataOnUninstall: false,
    artifactName: `${APP_NAME}-Setup-\${version}.\${ext}`,
  },
  publish: null,
};
