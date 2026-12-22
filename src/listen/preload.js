'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('listen', { send: m => ipcRenderer.send('listen', m) });
