'use strict';
const { contextBridge, ipcRenderer, webUtils } = require('electron');
const arg = k => (process.argv.find(a => a.startsWith(`--glide-${k}=`)) || '').split('=')[1];
const calls = ['load', 'sync', 'media', 'save', 'saveHistory', 'settings', 'skin', 'suggest', 'capture', 'colours', 'snap', 'grab', 'keep', 'notify', 'mem', 'smooth', 'cheats', 'busy', 'permission', 'sitePerms', 'forgetPerm', 'deviceSettings', 'devtools', 'print', 'copy', 'dl', 'reveal', 'clearData', 'makeDefault', 'isDefault', 'privateWindow', 'leaveIncognito', 'trafficLights', 'tabMenu', 'assist', 'notes', 'timers', 'dot', 'music', 'vault', 'winButton', 'update', 'checkUpdate', 'installUpdate', 'getUpdate'];
const api = { win: process.platform === 'win32', partition: arg('partition'), isPrivate: arg('private') === '1', test: arg('test') === '1', pathOf: f => webUtils.getPathForFile(f), on: fn => ipcRenderer.on('ev', (_e, m) => fn(m)) };
for (const c of calls) api[c] = (...a) => ipcRenderer.invoke(c, ...a);
contextBridge.exposeInMainWorld('glide', api);
