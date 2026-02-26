const { app, BrowserWindow, ipcMain, shell, session } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const DATA_FILE = 'darkfox-data.json';

const defaultData = {
  bookmarks: [
    { title: 'Google', url: 'https://www.google.com/' },
    { title: 'YouTube', url: 'https://www.youtube.com/' },
    { title: 'Wikipedia', url: 'https://es.wikipedia.org/' }
  ],
  history: []
};

function getDataPath() {
  return path.join(app.getPath('userData'), DATA_FILE);
}

function loadData() {
  try {
    const raw = fs.readFileSync(getDataPath(), 'utf8');
    const parsed = JSON.parse(raw);
    return {
      bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : defaultData.bookmarks,
      history: Array.isArray(parsed.history) ? parsed.history : []
    };
  } catch {
    return defaultData;
  }
}

function saveData(data) {
  fs.writeFileSync(getDataPath(), JSON.stringify(data, null, 2), 'utf8');
}

function createWindow(isPrivate = false) {
  const win = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: '#0f1115',
    title: isPrivate ? 'Darkfox (Privado)' : 'Darkfox',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      webviewTag: true,
      contextIsolation: true,
      nodeIntegration: false,
      partition: isPrivate ? `temp:darkfox-private-${Date.now()}` : 'persist:darkfox-main'
    }
  });

  win.loadFile(path.join(__dirname, 'index.html'));
  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  win.webContents.on('did-finish-load', () => {
    win.webContents.send('session-mode', { isPrivate });
  });
}

app.whenReady().then(() => {
  const data = loadData();

  ipcMain.handle('storage:get', () => data);

  ipcMain.handle('storage:bookmark:add', (_, bookmark) => {
    if (!bookmark?.url) return data.bookmarks;
    data.bookmarks = [bookmark, ...data.bookmarks].slice(0, 40);
    saveData(data);
    return data.bookmarks;
  });

  ipcMain.handle('storage:history:add', (_, item) => {
    if (!item?.url) return data.history;
    data.history = [item, ...data.history.filter((h) => h.url !== item.url)].slice(0, 100);
    saveData(data);
    return data.history;
  });

  ipcMain.handle('window:new-private', () => {
    createWindow(true);
  });

  ipcMain.handle('window:toggle-devtools', (event) => {
    const wc = BrowserWindow.fromWebContents(event.sender)?.webContents;
    if (wc) wc.toggleDevTools();
  });

  session.defaultSession.on('will-download', (_, item) => {
    const filename = item.getFilename();
    BrowserWindow.getAllWindows().forEach((window) => {
      window.webContents.send('download:start', {
        filename,
        totalBytes: item.getTotalBytes()
      });
    });

    item.on('updated', () => {
      BrowserWindow.getAllWindows().forEach((window) => {
        window.webContents.send('download:progress', {
          filename,
          receivedBytes: item.getReceivedBytes(),
          totalBytes: item.getTotalBytes()
        });
      });
    });

    item.once('done', (_, state) => {
      BrowserWindow.getAllWindows().forEach((window) => {
        window.webContents.send('download:done', {
          filename,
          state
        });
      });
    });
  });

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
