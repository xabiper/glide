// Windows installer (electron-builder). Installs for one user, no admin password needed.
module.exports = {
  appId: 'local.glide.browser', copyright: 'Copyright (c) 2026 xabiper. MIT licence. Source: github.com/xabiper/glide', productName: 'Glide', electronVersion: require('electron/package.json').version,
  directories: { output: process.env.GLIDE_OUT || 'out/win', buildResources: 'build' },
  files: ['package.json', 'src/**/*', 'ui/**/*', '!**/*.{md,map}'], extraResources: ['LICENSE', 'THIRD-PARTY-NOTICES.txt', { from: 'native/out/win/glide-dot.exe', to: 'glide-dot.exe' }], asar: true, npmRebuild: false, publish: null,
  win: { target: [{ target: 'nsis', arch: ['x64'] }], icon: 'build/icon.png' },
  nsis: { oneClick: true, perMachine: false, artifactName: 'Glide-Setup.exe', shortcutName: 'Glide', createDesktopShortcut: true, deleteAppDataOnUninstall: false, include: 'build/installer.nsh', differentialPackage: false },
};
