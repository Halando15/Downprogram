const GOOGLE_HOME = 'https://www.google.com/';
const GOOGLE_SEARCH = 'https://www.google.com/search?q=';

const webview = document.getElementById('webview');
const addressBar = document.getElementById('addressBar');
const navForm = document.getElementById('navForm');
const bookmarksList = document.getElementById('bookmarksList');
const historyList = document.getElementById('historyList');
const downloadsList = document.getElementById('downloadsList');
const modeLabel = document.getElementById('modeLabel');

const state = {
  bookmarks: [],
  history: [],
  downloads: new Map()
};

function normalizeTarget(input) {
  const raw = input.trim();
  if (!raw) return GOOGLE_HOME;

  const looksLikeUrl = /^(https?:\/\/|file:\/\/)/i.test(raw) || raw.includes('.');
  if (looksLikeUrl) {
    if (/^https?:\/\//i.test(raw) || /^file:\/\//i.test(raw)) return raw;
    return `https://${raw}`;
  }

  return `${GOOGLE_SEARCH}${encodeURIComponent(raw)}`;
}

function navigate(target) {
  webview.loadURL(normalizeTarget(target));
}

function renderBookmarks() {
  bookmarksList.innerHTML = '';
  state.bookmarks.forEach((bm) => {
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.href = bm.url;
    a.textContent = bm.title || bm.url;
    a.addEventListener('click', (e) => {
      e.preventDefault();
      navigate(bm.url);
    });
    li.appendChild(a);
    bookmarksList.appendChild(li);
  });
}

function renderHistory() {
  historyList.innerHTML = '';
  state.history.slice(0, 20).forEach((entry) => {
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.href = entry.url;
    a.textContent = entry.title || entry.url;
    a.addEventListener('click', (e) => {
      e.preventDefault();
      navigate(entry.url);
    });
    li.appendChild(a);
    historyList.appendChild(li);
  });
}

function renderDownloads() {
  downloadsList.innerHTML = '';
  Array.from(state.downloads.values())
    .slice(-10)
    .reverse()
    .forEach((item) => {
      const li = document.createElement('li');
      li.textContent = `${item.filename} — ${item.status}`;
      downloadsList.appendChild(li);
    });
}

navForm.addEventListener('submit', (e) => {
  e.preventDefault();
  navigate(addressBar.value);
});

document.getElementById('backBtn').addEventListener('click', () => {
  if (webview.canGoBack()) webview.goBack();
});

document.getElementById('forwardBtn').addEventListener('click', () => {
  if (webview.canGoForward()) webview.goForward();
});

document.getElementById('reloadBtn').addEventListener('click', () => webview.reload());
document.getElementById('homeBtn').addEventListener('click', () => navigate(GOOGLE_HOME));

document.getElementById('bookmarkBtn').addEventListener('click', async () => {
  const bm = {
    title: webview.getTitle() || addressBar.value,
    url: webview.getURL() || GOOGLE_HOME
  };
  state.bookmarks = await window.darkfoxAPI.addBookmark(bm);
  renderBookmarks();
});

document.getElementById('privateBtn').addEventListener('click', () => {
  window.darkfoxAPI.createPrivateWindow();
});

document.getElementById('devtoolsBtn').addEventListener('click', () => {
  window.darkfoxAPI.toggleDevtools();
});

webview.addEventListener('did-start-loading', () => {
  addressBar.value = webview.getURL() || '';
});

webview.addEventListener('did-navigate', async (event) => {
  addressBar.value = event.url;
  const entry = {
    title: webview.getTitle() || event.url,
    url: event.url,
    at: new Date().toISOString()
  };
  state.history = await window.darkfoxAPI.addHistory(entry);
  renderHistory();
});

webview.addEventListener('page-title-updated', () => {
  if (webview.getURL()) {
    addressBar.value = webview.getURL();
  }
});

window.darkfoxAPI.onSessionMode(({ isPrivate }) => {
  modeLabel.textContent = isPrivate ? 'Modo privado' : 'Modo normal';
});

window.darkfoxAPI.onDownloadStart((item) => {
  state.downloads.set(item.filename, { filename: item.filename, status: 'Iniciando...' });
  renderDownloads();
});

window.darkfoxAPI.onDownloadProgress((item) => {
  const percent = item.totalBytes > 0 ? Math.round((item.receivedBytes / item.totalBytes) * 100) : 0;
  state.downloads.set(item.filename, { filename: item.filename, status: `${percent}%` });
  renderDownloads();
});

window.darkfoxAPI.onDownloadDone((item) => {
  const status = item.state === 'completed' ? 'Completada' : `Falló: ${item.state}`;
  state.downloads.set(item.filename, { filename: item.filename, status });
  renderDownloads();
});

(async () => {
  const storage = await window.darkfoxAPI.getStorage();
  state.bookmarks = storage.bookmarks || [];
  state.history = storage.history || [];
  renderBookmarks();
  renderHistory();
  addressBar.value = GOOGLE_HOME;
})();
