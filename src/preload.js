const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('darkfoxAPI', {
  getStorage: () => ipcRenderer.invoke('storage:get'),
  addBookmark: (bookmark) => ipcRenderer.invoke('storage:bookmark:add', bookmark),
  addHistory: (item) => ipcRenderer.invoke('storage:history:add', item),
  createPrivateWindow: () => ipcRenderer.invoke('window:new-private'),
  toggleDevtools: () => ipcRenderer.invoke('window:toggle-devtools'),
  onSessionMode: (cb) => ipcRenderer.on('session-mode', (_, payload) => cb(payload)),
  onDownloadStart: (cb) => ipcRenderer.on('download:start', (_, payload) => cb(payload)),
  onDownloadProgress: (cb) => ipcRenderer.on('download:progress', (_, payload) => cb(payload)),
  onDownloadDone: (cb) => ipcRenderer.on('download:done', (_, payload) => cb(payload))
});
