'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('alarm', { op: (name, a) => ipcRenderer.invoke('alarm', name, a), on: f => ipcRenderer.on('alarm', (_e, m) => f(m)) });
