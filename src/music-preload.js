'use strict';
// The music player's page can say how a song is going, and nothing more.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('glidePlayer', { say: m => ipcRenderer.sendToHost('music', JSON.parse(JSON.stringify(m || {}))) });
