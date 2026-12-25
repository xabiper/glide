'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('dot', { op: (op, a) => ipcRenderer.invoke('dot-panel', op, a), send: m => ipcRenderer.send('dot', m), on: f => ipcRenderer.on('dot', (_e, m) => f(m)) });
