'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('dot', { send: m => ipcRenderer.send('dot', m), on: f => ipcRenderer.on('dot', (_e, m) => f(m)) });
