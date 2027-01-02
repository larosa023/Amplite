// Amplite — desktop shell (Electron). Audio comes from the bundled librespot engine (engine.js);
// the castLabs build keeps Widevine available as a fallback player.
const { app, BrowserWindow, components, ipcMain, globalShortcut, shell, Menu, Tray, nativeImage, screen, clipboard, dialog, net } = require('electron');
const http = require('http');
const integrations = require('./integrations');
const fs = require('fs');
const path = require('path');
// Crash reports are saved on this PC by themselves (see crash.js). Hooked up first so even a
// startup error is caught.
const crash = require('./crash');
crash.install({
  engineLog: () => engine.logs,
  notify: info => { if (mainWin && !mainWin.isDestroyed() && !mainWin.webContents.isCrashed()) mainWin.webContents.send('crash', info); },
});

// Spotify only accepts loopback redirect URIs for desktop apps, so the UI is served
// from a tiny local server. Add http://127.0.0.1:43821/callback in your Spotify dashboard.
const PORT = 43821;
const ROOT = path.join(__dirname, 'src');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' };

let mainWin = null;
let ampWin = null;
const ampOpts = { opacity: 1, onTop: true, snap: true };
const ampPosFile = () => path.join(app.getPath('userData'), 'amp-window.json');
const boundsFile = () => path.join(app.getPath('userData'), 'window.json');

/* ---------------- prefs needed before startup ---------------- */
const prefsFile = () => path.join(app.getPath('userData'), 'prefs.json');
let prefs = { closeToTray: true, startup: 'off', hwAccel: true, taskbar: false, discord: false, discordAppId: '' };
try { prefs = { ...prefs, ...JSON.parse(fs.readFileSync(prefsFile(), 'utf8')) }; } catch {}
// Since 1.48 the taskbar buttons are off until you switch them on (Settings → General → Extra features).
if (!prefs.optIn148) { prefs.taskbar = false; prefs.optIn148 = true; }
if (prefs.hwAccel === false) app.disableHardwareAcceleration(); // saves the GPU process (~100 MB)
// Lighter Chromium: no hardware media-key handler (we use our own global shortcuts), capped disk cache.
// CalculateNativeWinOcclusion: Chromium can wrongly think a small window that straddles two monitors
// is covered and stop painting it (the mini amp froze). Turning that detection off keeps it live.
app.commandLine.appendSwitch('disable-features', 'HardwareMediaKeyHandling,SpareRendererForSitePerProcess,CalculateNativeWinOcclusion');
app.commandLine.appendSwitch('disk-cache-size', String(64 * 1024 * 1024));
// A smaller young-generation heap in V8: short-lived objects are swept up sooner instead of piling up
// to 16 MB per half before each sweep. Costs a little more garbage-collection work, saves memory.
app.commandLine.appendSwitch('js-flags', '--max-semi-space-size=4');
// Pages are drawn on the processor and handed to the graphics card to put together, instead of the graphics card
// drawing them too. The picture is the same, and blur, glass and animations still run on the graphics card, but the
// graphics process no longer keeps its own drawing caches and shaders for every page. Measured on a copy of the
// Liquid Glass page: about 130 MB less in the graphics process, about 30 MB more in the page.
if (prefs.hwAccel !== false) app.commandLine.appendSwitch('disable-gpu-rasterization');
const startupMode = (process.argv.find(a => a.startsWith('--startup=')) || '').split('=')[1] || 'normal';
let quitting = false;
app.on('before-quit', () => { quitting = true; });

// Windows groups taskbar buttons by app ID. The installer's shortcuts (including one you pin) carry
// this ID, but a launch at sign-in doesn't come through a shortcut, so without setting it here Windows
// would show that window as a separate taskbar button instead of on the pinned one.
if (process.platform === 'win32') app.setAppUserModelId('com.larosa023.amplite');

// Only one Amplite at a time: a second launch just focuses the first one and exits right away.
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) app.exit(0);
// amplite://listen/CODE links (Listen together) open Amplite and join that session.
if (process.platform === 'win32' && app.isPackaged) { try { app.setAsDefaultProtocolClient('amplite'); } catch {} }
const linkFrom = argv => (argv || []).map(String).find(a => /^amplite:\/\/listen\/[A-Za-z0-9-]{6,20}\/?$/i.test(a)) || null;
let startLink = linkFrom(process.argv);
app.on('second-instance', (_e, argv) => {
  if (!mainWin) return;
  if (!mainWin.isVisible()) mainWin.show();
  if (mainWin.isMinimized()) mainWin.restore();
  mainWin.focus();
  const l = linkFrom(argv); if (l) mainWin.webContents.send('app-link', l);
});
ipcMain.handle('startup-link', () => { const l = startLink; startLink = null; return l; });

function startServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      try {
        const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
        if (url.pathname.startsWith('/api/')) return handleApi(req, res, url);
        let file = path.normalize(path.join(ROOT, decodeURIComponent(url.pathname)));
        if (file !== ROOT && !file.startsWith(ROOT + path.sep)) { res.writeHead(403); return res.end(); }
        let st = null; try { st = fs.statSync(file); } catch {}
        if (url.pathname === '/' || !st || st.isDirectory()) { file = path.join(ROOT, 'index.html'); st = fs.statSync(file); }
        // Revalidate instead of no-store: lets Chromium keep its compiled-code cache between launches,
        // while an update (new file) is still picked up immediately.
        const etag = `"${st.size}-${Math.round(st.mtimeMs)}"`;
        if (req.headers['if-none-match'] === etag) { res.writeHead(304, { ETag: etag }); return res.end(); }
        fs.readFile(file, (err, data) => {
          if (err) { res.writeHead(404); return res.end(); }
          res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache', ETag: etag });
          res.end(data);
        });
      } catch { res.writeHead(400); res.end(); }
    });
    server.once('error', reject);
    server.listen(PORT, '127.0.0.1', () => resolve(server));
  });
}

// Local API for the Stream Deck plugin. Only apps on this PC can use it: wrong Host (DNS rebinding)
// and any web page (they always send an Origin header) are refused, and commands need a custom header
// that browsers can't send cross-site without permission.
// eq:on / eq:off / eq:<preset> switch the equalizer (used by Mantel's Now Playing widget).
const API_CMDS = /^(toggle|next|prev|like|shuffle|repeat|vol:[+-]\d{1,3}|vol:=\d{1,3}|seek:[+-]\d{1,7}|seek:=\d{1,8}|eq:[a-z]{1,16})$/;
// The phone remote can't change EQ presets (local apps only).
const REMOTE_CMDS = /^(toggle|next|prev|like|vol:[+-]\d{1,3}|vol:=\d{1,3}|seek:[+-]\d{1,7}|seek:=\d{1,8})$/;
function handleApi(req, res, url) {
  const json = (code, o) => { res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(o)); };
  const host = (req.headers.host || '').toLowerCase();
  if (host !== `127.0.0.1:${PORT}` && host !== `localhost:${PORT}`) return json(403, { ok: false });
  if (req.headers.origin) return json(403, { ok: false });
  if (url.pathname === '/api/now' && req.method === 'GET') return json(200, { ...integrations.nowState(), version: app.getVersion() });
  if (url.pathname === '/api/cmd' && req.method === 'POST') {
    if (req.headers['x-amplite'] !== '1') return json(403, { ok: false });
    let body = '';
    req.on('data', c => { body += c; if (body.length > 200) req.destroy(); });
    req.on('end', () => {
      let cmd = ''; try { cmd = JSON.parse(body).cmd; } catch {}
      if (!API_CMDS.test(cmd || '')) return json(400, { ok: false });
      mainWin?.webContents.send('media', cmd);
      json(200, { ok: true });
    });
    return;
  }
  json(404, { ok: false });
}

function loadBounds() {
  try { return JSON.parse(fs.readFileSync(boundsFile(), 'utf8')); } catch { return {}; }
}
let boundsT;
function saveBounds() {
  // Debounced: dragging fires dozens of move events; write once it settles.
  clearTimeout(boundsT);
  boundsT = setTimeout(() => {
    if (!mainWin || mainWin.isDestroyed() || mainWin.isMinimized() || !mainWin.isVisible() || mainWin.isFullScreen()) return;
    fs.writeFile(boundsFile(), JSON.stringify({ ...mainWin.getNormalBounds(), maximized: mainWin.isMaximized() }), () => {});
  }, 500);
}

function createMain() {
  const b = loadBounds();
  mainWin = new BrowserWindow({
    width: b.width || 1280, height: b.height || 820, x: b.x, y: b.y,
    minWidth: 800, minHeight: 560,
    show: false,
    title: 'Amplite',
    backgroundColor: '#0b0d12',
    icon: path.join(__dirname, 'build', 'icon.png'),
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#0b0d12', symbolColor: '#e9ecf2', height: 36 },
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      backgroundThrottling: false, // keep playback + timers running when hidden behind the mini amp
      spellcheck: false,
      v8CacheOptions: 'bypassHeatCheck', // cache compiled JS for faster startup
    },
  });
  if (b.maximized) mainWin.maximize();
  mainWin.once('ready-to-show', () => { if (startupMode === 'normal') mainWin.show(); });
  // Close to tray: keep playing in the background instead of quitting.
  // Mice whose drivers send Windows "browser back/forward" commands instead of side-button clicks.
  mainWin.on('app-command', (_e, cmd) => { if (cmd === 'browser-backward') mainWin.webContents.send('nav-cmd', 'back'); else if (cmd === 'browser-forward') mainWin.webContents.send('nav-cmd', 'forward'); });
  mainWin.on('close', e => { if (prefs.closeToTray && tray && !quitting) { e.preventDefault(); mainWin.hide(); } });
  mainWin.on('resize', saveBounds);
  mainWin.on('move', saveBounds);
  mainWin.on('closed', () => { mainWin = null; app.quit(); });
  // Full-screen now playing: leaving full screen any other way (Windows, a shortcut) closes it too.
  mainWin.on('leave-full-screen', () => mainWin?.webContents.send('media', 'fullscreen-off'));
  // Tell the page whether it's really on screen (hidden to tray, minimised, behind the mini amp).
  const vis = v => () => { if (mainWin && !mainWin.isDestroyed()) mainWin.webContents.send('win-visible', v); };
  mainWin.on('hide', vis(false)); mainWin.on('minimize', vis(false));
  mainWin.on('show', vis(true)); mainWin.on('restore', vis(true));
  mainWin.webContents.on('did-finish-load', () => { if (!mainWin.isVisible() || mainWin.isMinimized()) vis(false)(); });

  // window.open('', 'amp') from the renderer becomes the frameless, always-on-top mini amp.
  mainWin.webContents.setWindowOpenHandler(({ url, frameName }) => {
    if (frameName === 'amp') {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 330, height: 150, frame: false, resizable: false, maximizable: false, fullscreenable: false,
          alwaysOnTop: true, skipTaskbar: false, title: 'Amplite', backgroundColor: '#05070b',
          icon: path.join(__dirname, 'build', 'icon.png'),
          webPreferences: { backgroundThrottling: false },
        },
      };
    }
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  mainWin.webContents.on('did-create-window', win => {
    ampWin = win;
    win.setAlwaysOnTop(ampOpts.onTop, 'floating');
    win.setOpacity(ampOpts.opacity);
    win.setMenu(null);
    // Reopen where you left it (if that spot is still on a screen).
    try {
      const { x, y } = JSON.parse(fs.readFileSync(ampPosFile(), 'utf8'));
      const { screen } = require('electron');
      const area = screen.getDisplayNearestPoint({ x, y }).workArea;
      if (x >= area.x - 20 && y >= area.y - 20 && x < area.x + area.width - 40 && y < area.y + area.height - 40) win.setPosition(x, y);
    } catch {}
    let t;
    // Windows fires 'moved' when you let go after dragging; other systems only fire 'move'.
    if (process.platform === 'win32') win.on('moved', () => { clearTimeout(t); t = setTimeout(() => snapAmp(win), 60); });
    else win.on('move', () => { clearTimeout(t); t = setTimeout(() => snapAmp(win), 300); });
    win.on('closed', () => { if (ampWin === win) ampWin = null; });
  });
  // Keep in-app navigation on our origin or Spotify's login pages.
  mainWin.webContents.on('will-navigate', (e, url) => {
    if (url.startsWith(`http://127.0.0.1:${PORT}`) || url.startsWith('https://accounts.spotify.com') || url.startsWith('https://www.spotify.com') || url.startsWith('https://challenge.spotify.com')) return;
    e.preventDefault();
    shell.openExternal(url);
  });

  // If Spotify shows a bare error page during login (e.g. redirect URI not added yet),
  // explain the fix and go back to Amplite instead of leaving the user stuck.
  mainWin.webContents.on('did-finish-load', async () => {
    const wc = mainWin?.webContents; if (!wc) return;
    const url = wc.getURL();
    if (!url.startsWith('https://accounts.spotify.com')) return;
    let text = '';
    try { text = await wc.executeJavaScript('(document.body && document.body.innerText || "").slice(0, 400)'); } catch {}
    const redirect = /redirect_uri/i.test(text), client = /invalid_client|INVALID_CLIENT/i.test(text);
    if (!redirect && !client) return;
    const { dialog, clipboard } = require('electron');
    let sent = {};
    try { const q = new URL(url).searchParams; sent = { client: q.get('client_id'), redirect: q.get('redirect_uri') }; } catch {}
    const uri = sent.redirect || `http://127.0.0.1:${PORT}/callback`;
    const r = await dialog.showMessageBox(mainWin, {
      type: 'warning', title: 'Spotify login setup',
      message: redirect ? 'Spotify doesn’t recognise Amplite’s redirect URI yet.' : 'Spotify rejected the Client ID.',
      detail: redirect
        ? `In developer.spotify.com/dashboard, open the app whose Client ID is\n${sent.client || '(unknown)'}\n→ Settings → Edit, add this Redirect URI exactly, then click Save at the bottom:\n\n${uri}\n\nChanges can take a minute to apply. Then try logging in again. (Amplite v${app.getVersion()})`
        : `Check the Client ID in your Spotify developer dashboard.\n\nSpotify said: ${text.trim()}`,
      buttons: redirect ? ['Copy URI and go back', 'Go back'] : ['Go back'],
      defaultId: 0,
    });
    if (redirect && r.response === 0) clipboard.writeText(uri);
    mainWin?.loadURL(`http://127.0.0.1:${PORT}/`);
  });

  mainWin.loadURL(`http://127.0.0.1:${PORT}/`);
}

ipcMain.on('theme', (_e, { bg, text }) => {
  try { mainWin?.setTitleBarOverlay({ color: bg, symbolColor: text }); mainWin?.setBackgroundColor(bg); } catch {}
});
ipcMain.on('main-visibility', (_e, show) => {
  if (!mainWin) return;
  if (show) { mainWin.show(); mainWin.focus(); } else mainWin.hide();
});
ipcMain.on('quit', () => app.quit());
ipcMain.handle('startup-mode', () => startupMode);
// Synced lyrics from LRCLIB (free, public). Fetched here so the page needs no extra permissions.
// Name + cover for a playlist the Web API hides (Blends, Daylists, Spotify mixes), from Spotify's public embed info.
// Monthly listeners: the Web API doesn't give them, but Spotify's public artist page says them in its description.
const LISTENERS = new Map();
ipcMain.handle('artist-listeners', async (_e, id) => {
  if (!/^[A-Za-z0-9]{10,40}$/.test(String(id || ''))) return null;
  const c = LISTENERS.get(id); if (c && Date.now() - c.at < 6 * 3600e3) return c.v;
  try {
    const { net } = require('electron');
    const r = await net.fetch('https://open.spotify.com/artist/' + id, { headers: { 'Accept-Language': 'en-US,en;q=0.9' } });
    if (!r.ok) return null;
    const html = (await r.text()).slice(0, 200000);
    const m = /([\d.,]+\s*[KMB]?)\s+monthly listeners/i.exec(html);
    const v = m ? m[1].replace(/\s+/g, '') : null;
    LISTENERS.set(id, { v, at: Date.now() });
    return v;
  } catch { return null; }
});
ipcMain.handle('pl-info', async (_e, id) => {
  if (!/^[A-Za-z0-9]{10,40}$/.test(String(id || ''))) return null;
  try {
    const { net } = require('electron');
    const r = await net.fetch('https://open.spotify.com/oembed?url=' + encodeURIComponent('https://open.spotify.com/playlist/' + id));
    if (!r.ok) return null;
    const j = await r.json();
    return { name: String(j.title || '').slice(0, 200), image: /^https:\/\/[\w.-]+\.(scdn\.co|spotifycdn\.com)\//.test(j.thumbnail_url || '') ? j.thumbnail_url : '' };
  } catch { return null; }
});
ipcMain.handle('lyrics', async (_e, q = {}) => {
  const { net } = require('electron');
  const headers = { 'User-Agent': 'Amplite (https://github.com/larosa023/Amplite)' };
  const get = async url => { const r = await net.fetch(url, { headers }); return r.ok ? r.json() : null; };
  try {
    const exact = await get('https://lrclib.net/api/get?' + new URLSearchParams({ track_name: q.track, artist_name: q.artist, album_name: q.album || '', duration: String(q.duration || '') }));
    if (exact) return exact;
    const list = await get('https://lrclib.net/api/search?' + new URLSearchParams({ track_name: q.track, artist_name: q.artist }));
    if (!Array.isArray(list) || !list.length) return null;
    // Timings from another version of the song (a longer intro, a live take) would drift, so only its words are used.
    for (const l of list) if (l.syncedLyrics && q.duration && l.duration && Math.abs(l.duration - q.duration) > 4) { l.plainLyrics ||= l.syncedLyrics.replace(/^(\[[^\]]*\])+ ?/gm, ''); l.syncedLyrics = null; }
    // Prefer synced lyrics whose length matches the song.
    list.sort((a, b) => (!!b.syncedLyrics - !!a.syncedLyrics) || Math.abs((a.duration || 0) - q.duration) - Math.abs((b.duration || 0) - q.duration));
    return list[0];
  } catch (e) { return { error: e.message }; }
});
ipcMain.on('prefs', (_e, p = {}) => {
  prefs = { ...prefs, ...p };
  try { fs.writeFileSync(prefsFile(), JSON.stringify(prefs)); } catch {}
  integrations.configure(p);
  if (app.isPackaged && process.platform === 'win32') {
    try { app.setLoginItemSettings({ openAtLogin: prefs.startup !== 'off', args: prefs.startup !== 'off' ? [`--startup=${prefs.startup}`] : [] }); } catch {}
  }
});

/* ---------------- desktop lyrics ---------------- */
// A see-through, always-on-top strip with the current synced lyric. When locked it ignores the mouse
// entirely (clicks go to whatever is underneath); unlocked it can be dragged and resized.
let lyricsWin = null, dl = { locked: false, style: {} }, lastLyric = null;
const lyricsBoundsFile = () => path.join(app.getPath('userData'), 'lyrics-window.json');
function lyricsBounds() {
  try { const b = JSON.parse(fs.readFileSync(lyricsBoundsFile(), 'utf8')); if (screen.getAllDisplays().some(d => { const a = d.workArea; return b.x + 40 < a.x + a.width && b.x + b.width - 40 > a.x && b.y + 20 < a.y + a.height && b.y + b.height - 20 > a.y; })) return b; } catch {}
  const a = screen.getPrimaryDisplay().workArea, w = Math.min(1000, a.width - 80), h = 150;
  return { x: Math.round(a.x + (a.width - w) / 2), y: a.y + a.height - h - 40, width: w, height: h };
}
let lyricsSaveT;
function saveLyricsBounds() { clearTimeout(lyricsSaveT); lyricsSaveT = setTimeout(() => { if (lyricsWin && !lyricsWin.isDestroyed()) fs.writeFile(lyricsBoundsFile(), JSON.stringify(lyricsWin.getBounds()), () => {}); }, 500); }
function openLyricsWin() {
  if (lyricsWin) return;
  lyricsWin = new BrowserWindow({
    ...lyricsBounds(), minWidth: 360, minHeight: 80, frame: false, transparent: true, backgroundColor: '#00000000', hasShadow: false,
    alwaysOnTop: true, skipTaskbar: true, resizable: true, maximizable: false, minimizable: false, fullscreenable: false, show: false, title: 'Amplite lyrics',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, backgroundThrottling: false },
  });
  lyricsWin.setAlwaysOnTop(true, 'screen-saver');
  lyricsWin.setVisibleOnAllWorkspaces?.(true);
  lyricsWin.loadURL(`http://127.0.0.1:${PORT}/lyrics.html`);
  lyricsWin.once('ready-to-show', () => { lyricsWin?.showInactive(); applyLyricsLock(); lyricsWin?.webContents.send('dl-style', { ...dl.style, locked: dl.locked }); if (lastLyric) lyricsWin?.webContents.send('dl', lastLyric); });
  lyricsWin.on('moved', saveLyricsBounds); lyricsWin.on('resized', saveLyricsBounds);
  lyricsWin.on('closed', () => { lyricsWin = null; });
}
function applyLyricsLock() { if (lyricsWin && !lyricsWin.isDestroyed()) { lyricsWin.setIgnoreMouseEvents(!!dl.locked, { forward: true }); lyricsWin.setResizable(!dl.locked); } }
ipcMain.on('desk-lyrics', (_e, p = {}) => { lastLyric = p; lyricsWin?.webContents.send('dl', p); });
ipcMain.on('desk-lyrics-config', (_e, c = {}) => {
  dl = { locked: !!c.locked, style: { size: c.size, look: c.look, next: c.next, karaoke: c.karaoke, accent: c.accent, font: c.font } };
  if (c.on) { openLyricsWin(); applyLyricsLock(); lyricsWin?.webContents.send('dl-style', { ...dl.style, locked: dl.locked }); }
  else if (lyricsWin) lyricsWin.close();
});
// The lock button on the lyrics strip itself.
ipcMain.on('fullscreen', (_e, on) => { if (mainWin && !mainWin.isDestroyed() && mainWin.isFullScreen() !== !!on) mainWin.setFullScreen(!!on); });
ipcMain.on('desk-lyrics-lock', () => mainWin?.webContents.send('media', 'desklyrics-lock'));

/* ---------------- phone remote ---------------- */
// Off unless turned on in Settings. A second small server on the home network, at a link with a
// long random key (shown as a QR code). Without the key nothing is served. Only play/pause, skip,
// seek, volume and like can be sent.
const REMOTE_PORT = 43822;
let remoteSrv = null;
const remoteFile = () => path.join(app.getPath('userData'), 'remote.json');
function remoteKey(reset) {
  let k = ''; try { k = JSON.parse(fs.readFileSync(remoteFile(), 'utf8')).key || ''; } catch {}
  if (reset || !/^[0-9a-f]{32}$/.test(k)) { k = require('crypto').randomBytes(16).toString('hex'); fs.writeFileSync(remoteFile(), JSON.stringify({ key: k })); }
  return k;
}
function lanAddress() {
  const all = Object.values(require('os').networkInterfaces()).flat().filter(a => a && a.family === 'IPv4' && !a.internal);
  const pref = all.find(a => /^192\.168\./.test(a.address)) || all.find(a => /^10\./.test(a.address)) || all.find(a => /^172\.(1[6-9]|2\d|3[01])\./.test(a.address)) || all[0];
  return pref?.address || '';
}
function remoteInfo() { const ip = lanAddress(), k = remoteKey(); return { on: !!remoteSrv, ip, url: ip ? `http://${ip}:${REMOTE_PORT}/r?k=${k}` : '' }; }
function startRemote() {
  if (remoteSrv) return Promise.resolve(remoteInfo());
  const key = remoteKey();
  const srv = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    const ok = url.searchParams.get('k') === key || req.headers['x-amplite-key'] === key;
    const json = (code, o) => { res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(o)); };
    if (!ok) { res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Scan the QR code in Amplite (Settings → Connections → Phone remote) again.'); }
    if (url.pathname === '/r' && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' });
      return res.end(fs.readFileSync(path.join(ROOT, 'remote.html')));
    }
    if (url.pathname === '/r/now' && req.method === 'GET') return json(200, integrations.nowState());
    if (url.pathname === '/r/cmd' && req.method === 'POST') {
      let body = ''; req.on('data', c => { body += c; if (body.length > 200) req.destroy(); });
      req.on('end', () => { let cmd = ''; try { cmd = JSON.parse(body).cmd; } catch {} if (!REMOTE_CMDS.test(cmd || '')) return json(400, { ok: false }); mainWin?.webContents.send('media', cmd); json(200, { ok: true }); });
      return;
    }
    json(404, { ok: false });
  });
  return new Promise(resolve => {
    srv.once('error', () => resolve({ ...remoteInfo(), on: false, error: 'Port 43822 is in use by another program.' }));
    srv.listen(REMOTE_PORT, '0.0.0.0', () => { remoteSrv = srv; resolve(remoteInfo()); });
  });
}
function stopRemote() { if (remoteSrv) { remoteSrv.close(); remoteSrv.closeAllConnections?.(); remoteSrv = null; } }
ipcMain.handle('remote', async (_e, action) => {
  if (action === 'on') return startRemote();
  if (action === 'off') { stopRemote(); return remoteInfo(); }
  if (action === 'reset') { const was = !!remoteSrv; stopRemote(); remoteKey(true); return was ? startRemote() : remoteInfo(); }
  return remoteInfo();
});

/* ---------------- playlist maker without AI (see mixer.js) ---------------- */
const MIX = require('./mixer');
const mixSimilarCache = new Map(); // artist name -> { at, list, source }
ipcMain.handle('mix', async (_e, action, a = {}) => {
  try {
    if (action === 'similar') {
      // Artists like this one: Last.fm when there's an API key, otherwise Deezer's public catalogue.
      const name = String(a.name || '').slice(0, 200); if (!name) return { ok: false };
      const k = MIX.key(name), c = mixSimilarCache.get(k);
      if (c && Date.now() - c.at < 6 * 3600e3) return { ok: true, artists: c.list, source: c.source };
      let list = [], source = '';
      if (integrations.lastfm.state().key) { try { list = await integrations.lastfm.artistsLike(name, 30); source = 'lastfm'; } catch {} }
      if (!list.length) { try { list = await MIX.deezerSimilar(net.fetch, name, 30); source = 'deezer'; } catch {} }
      if (mixSimilarCache.size > 300) mixSimilarCache.clear();
      mixSimilarCache.set(k, { at: Date.now(), list, source });
      return { ok: true, artists: list, source };
    }
    if (action === 'top') return { ok: true, tracks: await MIX.topTracks(net.fetch, a.id) };
    if (action === 'tag') {
      // Artists for a genre or mood word (Last.fm only; Amplite also asks Spotify's genre search).
      if (!integrations.lastfm.state().key) return { ok: true, artists: [] };
      return { ok: true, artists: await integrations.lastfm.tagArtists(String(a.tag || '').slice(0, 80), 30).catch(() => []) };
    }
  } catch (e) { return { ok: false, error: String(e?.message || e) }; }
  return { ok: false };
});

// Songs in a playlist Spotify won't list to Amplite (Blends, Spotify mixes, other people's
// playlists), from Spotify's public playlist widget. Kept for 10 minutes.
const hiddenPlCache = new Map();
ipcMain.handle('pl-tracks', async (_e, id) => {
  if (!/^[A-Za-z0-9]{22}$/.test(String(id || ''))) return { ok: false };
  const c = hiddenPlCache.get(id); if (c && Date.now() - c.at < 10 * 60e3) return c.v;
  let v = { ok: false };
  try { const r = await MIX.playlistTracks(net.fetch, id); if (r?.tracks?.length) v = { ok: true, ...r }; } catch (e) { v = { ok: false, error: String(e?.message || e) }; }
  if (v.ok) { hiddenPlCache.delete(id); hiddenPlCache.set(id, { at: Date.now(), v }); if (hiddenPlCache.size > 12) hiddenPlCache.delete(hiddenPlCache.keys().next().value); }
  return v;
});

/* ---------------- AI playlists (Ollama, on this PC) ---------------- */
const OLLAMA = 'http://127.0.0.1:11434';
const AI = require('./ollama');
const ollamaCaps = {}; // model -> what Ollama says it can do (thinking, vision ...)
ipcMain.handle('ollama', async (_e, action, a = {}) => {
  try {
    if (action === 'models') {
      const r = await net.fetch(OLLAMA + '/api/tags', { signal: AbortSignal.timeout(4000) });
      const j = await r.json();
      return { ok: true, models: (j.models || []).filter(m => !/embed/i.test(m.name)).map(m => ({ name: m.name, size: m.size || 0 })) };
    }
    // Thinking models (Qwen3, DeepSeek-R1 ...) get thinking switched off: it's much faster, and some of
    // them otherwise left the list empty. See ollama.js.
    if (action === 'playlist') return await AI.makePlaylist(net.fetch, OLLAMA, a, ollamaCaps);
  } catch (e) {
    const off = /ECONNREFUSED|fetch failed|ERR_CONNECTION_REFUSED/i.test(String(e?.message || e) + String(e?.cause?.code || ''));
    return { ok: false, offline: off, error: off ? 'Ollama isn’t running.' : (e.name === 'TimeoutError' ? 'The model took too long. Try a smaller model or fewer songs.' : String(e.message || e)) };
  }
  return { ok: false };
});

/* ---------------- share images (stats card) ---------------- */
// Cover art / artist photos for the card are fetched here so the card canvas isn't "tainted".
const IMG_HOSTS = /(^|\.)(scdn\.co|spotifycdn\.com|fastly\.net|last\.fm|lastfm\.freetls\.fastly\.net)$/i;
ipcMain.handle('image-data', async (_e, url) => {
  try {
    const u = new URL(url); if (u.protocol !== 'https:' || !IMG_HOSTS.test(u.hostname)) return null;
    const r = await net.fetch(url); if (!r.ok) return null;
    const type = r.headers.get('content-type') || 'image/jpeg'; if (!/^image\//.test(type)) return null;
    return `data:${type};base64,${Buffer.from(await r.arrayBuffer()).toString('base64')}`;
  } catch { return null; }
});
ipcMain.handle('save-text', async (_e, { name, text, kind } = {}) => {
  if (typeof text !== 'string' || text.length > 20e6) return { ok: false };
  const ext = kind === 'csv' ? 'csv' : kind === 'amptheme' ? 'amptheme' : 'txt';
  const r = await dialog.showSaveDialog(mainWin, { defaultPath: path.join(app.getPath('documents'), String(name || 'Amplite.' + ext).replace(/[\\/:*?"<>|]/g, '')), filters: [{ name: { csv: 'Spreadsheet (CSV)', amptheme: 'Amplite theme', txt: 'Text' }[ext], extensions: [ext] }] });
  if (r.canceled || !r.filePath) return { ok: false, canceled: true };
  fs.writeFileSync(r.filePath, text, 'utf8'); shell.showItemInFolder(r.filePath);
  return { ok: true, path: r.filePath };
});
// Backup and restore (see backup.js). Opening a backup only reads it; nothing changes until the page says "apply".
let openedBackup = null;
ipcMain.handle('backup', async (_e, action, settings) => {
  const backup = require('./backup'), filters = [{ name: 'Amplite backup', extensions: ['ampbackup'] }], dir = app.getPath('userData');
  try {
    if (action === 'save') {
      const d = new Date(), day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const r = await dialog.showSaveDialog(mainWin, { title: 'Back up Amplite', defaultPath: path.join(app.getPath('documents'), `Amplite backup ${day}.ampbackup`), filters });
      if (r.canceled || !r.filePath) return { ok: false, canceled: true };
      const p = backup.pack(dir, settings, app.getVersion());
      backup.writeSafe(r.filePath, p.data); shell.showItemInFolder(r.filePath);
      return { ok: true, plays: p.plays };
    }
    if (action === 'open') {
      openedBackup = null;
      const r = await dialog.showOpenDialog(mainWin, { title: 'Restore a backup', defaultPath: app.getPath('documents'), filters, properties: ['openFile'] });
      if (r.canceled || !r.filePaths[0]) return { ok: false, canceled: true };
      openedBackup = backup.unpack(fs.readFileSync(r.filePaths[0]));
      return { ok: true, at: openedBackup.at, version: openedBackup.version, plays: openedBackup.history.length, settings: openedBackup.settings };
    }
    if (action === 'apply' && openedBackup) { const added = backup.restoreHistory(dir, openedBackup); openedBackup = null; return { ok: true, added }; }
  } catch (e) { return { ok: false, error: e.code ? `Windows wouldn’t allow it (${e.code}).` : e.message }; }
  return { ok: false };
});
ipcMain.handle('share-image', async (_e, { dataUrl, action, name } = {}) => {
  if (!/^data:image\/png;base64,/.test(dataUrl || '')) return { ok: false };
  const img = nativeImage.createFromDataURL(dataUrl);
  if (action === 'copy') { clipboard.writeImage(img); return { ok: true }; }
  const r = await dialog.showSaveDialog(mainWin, { defaultPath: path.join(app.getPath('pictures'), (name || 'Amplite stats').replace(/[\\/:*?"<>|]/g, '') + '.png'), filters: [{ name: 'PNG image', extensions: ['png'] }] });
  if (r.canceled || !r.filePath) return { ok: false, canceled: true };
  fs.writeFileSync(r.filePath, img.toPNG());
  shell.showItemInFolder(r.filePath);
  return { ok: true, path: r.filePath };
});

/* ---------------- tray ---------------- */
let tray = null, now = { title: '', artist: '', paused: true };
function showMain() { if (!mainWin) return; mainWin.show(); if (mainWin.isMinimized()) mainWin.restore(); mainWin.focus(); }
// Quick panel: a small pop-up above the tray icon with the cover, controls, volume and like.
let panelWin = null;
const PW = 372, PH = 420;
// Clicking the tray icon takes focus from the card, which hides it a split second before the click
// arrives. Remember that, so the click closes the card instead of opening it again, and ignore the
// extra clicks of a fast double-click so the card doesn't flash.
let panelHidAt = 0, panelToggledAt = 0;
// The card keeps its own page (a whole renderer process, ~40-60 MB). Once it's been closed for a few
// minutes it's closed for real; the next click builds it again in a moment.
let panelIdleT = 0;
function hidePanel() {
  if (panelWin && !panelWin.isDestroyed() && panelWin.isVisible()) {
    panelWin.hide(); panelHidAt = Date.now();
    clearTimeout(panelIdleT);
    panelIdleT = setTimeout(() => { if (panelWin && !panelWin.isDestroyed() && !panelWin.isVisible()) { panelWin.destroy(); panelWin = null; } }, 3 * 60 * 1000);
  }
}
function togglePanel() {
  const now = Date.now();
  if (now - panelToggledAt < 200) return;
  panelToggledAt = now;
  clearTimeout(panelIdleT);
  if (panelWin && !panelWin.isDestroyed() && panelWin.isVisible()) { hidePanel(); return; }
  if (now - panelHidAt < 250) return; // it just closed because this click took focus: leave it closed
  if (!panelWin || panelWin.isDestroyed()) {
    panelWin = new BrowserWindow({ width: PW, height: PH, frame: false, transparent: true, resizable: false, movable: false, minimizable: false, maximizable: false,
      skipTaskbar: true, alwaysOnTop: true, show: false, backgroundColor: '#00000000',
      webPreferences: { preload: path.join(__dirname, 'tray-preload.js'), contextIsolation: true, sandbox: true } });
    panelWin.loadFile(path.join(__dirname, 'src', 'panel.html'));
    panelWin.on('blur', () => { if (panelWin && !panelWin.isDestroyed() && !panelWin.webContents.isDevToolsOpened()) hidePanel(); });
  }
  const { screen } = require('electron');
  const tb = tray?.getBounds?.() || { x: 0, y: 0, width: 0, height: 0 };
  const pt = tb.width ? { x: tb.x + tb.width / 2, y: tb.y + tb.height / 2 } : screen.getCursorScreenPoint();
  const wa = screen.getDisplayNearestPoint(pt).workArea, W = PW, H = PH;
  const x = Math.round(Math.min(wa.x + wa.width - W - 8, Math.max(wa.x + 8, pt.x - W / 2)));
  const y = pt.y > wa.y + wa.height / 2 ? wa.y + wa.height - H - 8 : wa.y + 8; // taskbar at the bottom (usual) or top
  panelWin.setBounds({ x, y: Math.round(y), width: W, height: H });
  panelWin.show(); panelWin.focus();
  panelWin.webContents.send('panel-show');
}
ipcMain.handle('panel-now', () => ({ ...integrations.nowState(), desklyrics: !!lyricsWin, dlLocked: !!(lyricsWin && dl.locked), version: app.getVersion(), update: updateReady }));
ipcMain.on('panel-act', (_e, a) => {
  const send = c => mainWin?.webContents.send('media', c);
  if (a === 'open') { hidePanel(); showMain(); }
  else if (a === 'amp') { hidePanel(); send('amp'); }
  else if (a === 'desklyrics') send('desklyrics');
  else if (a === 'dlunlock') send('desklyrics-unlock');
  else if (a === 'settings') { hidePanel(); showMain(); send('settings'); }
  else if (a === 'hide') hidePanel();
  else if (a === 'quit') { quitting = true; app.quit(); }
  else if (a === 'update') { hidePanel(); installUpdate(); }
});
ipcMain.on('panel-cmd', (_e, c) => { if (API_CMDS.test(String(c))) mainWin?.webContents.send('media', String(c)); });
ipcMain.on('panel-open', () => { hidePanel(); showMain(); });
function createTray() {
  try {
    const icon = nativeImage.createFromPath(path.join(__dirname, 'build', 'icon.png')).resize({ width: 16, height: 16 });
    tray = new Tray(icon);
    tray.setToolTip('Amplite');
    // Click or right-click: Amplite's own tray card (styled like the app, unlike a Windows menu).
    // Double-click: show / hide Amplite.
    tray.on('click', () => togglePanel());
    tray.on('right-click', () => togglePanel());
    tray.on('double-click', () => { hidePanel(); mainWin?.isVisible() && !mainWin.isMinimized() ? mainWin.hide() : showMain(); });
  } catch (e) { console.warn('Tray unavailable', e); }
}
ipcMain.on('now-playing', (_e, n = {}) => {
  integrations.update(n);
  const changed = n.title !== now.title || n.artist !== now.artist || (n.paused !== false) !== now.paused;
  now = { title: n.title || '', artist: n.artist || '', paused: n.paused !== false };
  if (!changed) return; // position-only update (seek): nothing for the tray
  setTrayTip();
});
function setTrayTip() {
  if (!tray) return;
  const tip = now.title ? `${now.paused ? '⏸' : '▶'} ${now.title} — ${now.artist}`.slice(0, 100) : 'Amplite';
  try { tray.setToolTip(updateReady ? `${tip}\nAmplite ${updateReady} is ready to install`.slice(0, 127) : tip); } catch {}
}
// Snap the mini amp to screen edges/corners when dropped within 24 px of them, and remember the spot.
// Snap the mini amp to screen edges/corners when dropped within 24 px of them, and always keep it
// entirely on ONE monitor (never hanging over onto the next screen). Remembers the spot.
function snapAmp(win, corner, again = true) {
  if (!win || win.isDestroyed()) return;
  const { screen } = require('electron');
  const b = win.getBounds();
  // The monitor that holds the centre of the amp is "its" monitor.
  const disp = screen.getDisplayNearestPoint({ x: Math.round(b.x + b.width / 2), y: Math.round(b.y + b.height / 2) });
  const area = disp.workArea, T = 24;
  // Edges shared with another monitor get a 1 px margin, so DPI rounding can't push the amp across.
  const others = screen.getAllDisplays().filter(d => d.id !== disp.id).map(d => d.bounds);
  const touches = side => others.some(o => side === 'l' ? Math.abs(o.x + o.width - disp.bounds.x) <= 1 && o.y < area.y + area.height && o.y + o.height > area.y
    : side === 'r' ? Math.abs(o.x - (disp.bounds.x + disp.bounds.width)) <= 1 && o.y < area.y + area.height && o.y + o.height > area.y
    : side === 't' ? Math.abs(o.y + o.height - disp.bounds.y) <= 1 && o.x < area.x + area.width && o.x + o.width > area.x
    : Math.abs(o.y - (disp.bounds.y + disp.bounds.height)) <= 1 && o.x < area.x + area.width && o.x + o.width > area.x);
  const L = area.x + (touches('l') ? 1 : 0), R = area.x + area.width - (touches('r') ? 1 : 0);
  const Tp = area.y + (touches('t') ? 1 : 0), B = area.y + area.height - (touches('b') ? 1 : 0);
  let { x, y } = b;
  if (corner) {
    x = corner.includes('l') ? L : R - b.width;
    y = corner.includes('t') ? Tp : B - b.height;
  } else if (ampOpts.snap) {
    if (Math.abs(x - L) < T) x = L;
    if (Math.abs(R - (x + b.width)) < T) x = R - b.width;
    if (Math.abs(y - Tp) < T) y = Tp;
    if (Math.abs(B - (y + b.height)) < T) y = B - b.height;
  }
  // Never straddle monitors: clamp fully inside this one.
  x = Math.min(Math.max(x, L), R - b.width);
  y = Math.min(Math.max(y, Tp), B - b.height);
  if (x !== b.x || y !== b.y) {
    win.setBounds({ x, y, width: b.width, height: b.height });
    // Windows may rescale the window when it changes monitor (different DPI); check once more.
    if (again) setTimeout(() => snapAmp(win, corner, false), 120);
  }
  try { fs.writeFileSync(ampPosFile(), JSON.stringify({ x, y })); } catch {}
}
ipcMain.on('amp-window', (_e, o = {}) => {
  if (typeof o.snap === 'boolean') ampOpts.snap = o.snap;
  if ((o.corner || o.clamp) && ampWin && !ampWin.isDestroyed()) setTimeout(() => ampWin && !ampWin.isDestroyed() && snapAmp(ampWin, o.corner || null), 30);
  if (typeof o.opacity === 'number') ampOpts.opacity = Math.max(0.3, Math.min(1, o.opacity));
  if (typeof o.onTop === 'boolean') ampOpts.onTop = o.onTop;
  if (ampWin && !ampWin.isDestroyed()) { ampWin.setOpacity(ampOpts.opacity); ampWin.setAlwaysOnTop(ampOpts.onTop, 'floating'); }
});

/* ---------------- audio engine (librespot, 320 kbps) ---------------- */
const { Engine } = require('./engine');
const engine = new Engine(st => mainWin?.webContents.send('engine', st));
ipcMain.handle('engine-status', () => engine.status());
ipcMain.handle('engine-logs', () => engine.logs.slice(-120));
ipcMain.on('engine-start', (_e, opts) => { engine.configure(typeof opts === 'number' ? { volume: opts } : opts || {}); engine.start(); });
// Only restart for new settings if the engine is actually in use (not in web-player / Spotify-app mode).
ipcMain.on('engine-config', (_e, opts) => { if (engine.configure(opts || {}) && engine.wanted) engine.restart(); });
ipcMain.on('engine-restart', (_e, opts) => engine.restart(opts || {}));
ipcMain.on('engine-stop', () => engine.stop());
ipcMain.on('eq-set', (_e, eq) => engine.setEq(eq));
ipcMain.on('engine-fade', (_e, secs, dj) => engine.setFade(+secs, dj && typeof dj === 'object' ? dj : null));
ipcMain.on('engine-beat', (_e, on) => { engine.beatOn = !!on; engine.setBeat(!!on); });
ipcMain.on('engine-device', (_e, name) => engine.setDevice(typeof name === 'string' ? name : ''));
ipcMain.handle('engine-devices', () => engine.listDevices());
// Lyrics translation, playlist import, concerts and tempo: web lookups the page can't make itself.
ipcMain.handle('extras', (_e, action, a = {}) => require('./extras').run(action, a));

/* ---------------- crash reports ---------------- */
// A window that crashed: save a report, and bring the main window back (a few times at most, so a
// page that crashes on load can't loop forever). The reloaded page then shows the "saved a report" notice.
let winReloads = [];
app.on('render-process-gone', (_e, wc, d) => {
  if (d.reason === 'clean-exit' || quitting) return;
  const which = wc === mainWin?.webContents ? 'main window' : wc === ampWin?.webContents ? 'mini amp' : wc === lyricsWin?.webContents ? 'desktop lyrics' : wc === panelWin?.webContents ? 'tray panel' : 'window';
  crash.save('window', `${which} ${d.reason}, exit code ${d.exitCode}`);
  if (wc === mainWin?.webContents) {
    const now = Date.now(); winReloads = winReloads.filter(t => now - t < 120000);
    if (winReloads.length < 3) { winReloads.push(now); setTimeout(() => { if (mainWin && !mainWin.isDestroyed()) mainWin.reload(); }, 800); }
  }
});
ipcMain.on('crash-report', (_e, r = {}) => {
  if (typeof r.what !== 'string') return;
  crash.save('page', r.what.slice(0, 400), typeof r.detail === 'string' ? r.detail.slice(0, 6000) : '');
});
const crashKind = name => (String(name).match(/ (\w+)\.txt$/) || [])[1] || '';
ipcMain.handle('crash', async (_e, action, file) => {
  if (action === 'unseen') return crash.unseen().map(r => ({ file: r.file, name: r.name, kind: crashKind(r.name), at: r.at }));
  if (action === 'seen') return crash.markSeen();
  if (action === 'count') return crash.list().length;
  if (action === 'open') {
    const text = file && crash.read(file);
    if (text != null) return shell.showItemInFolder(file);
    fs.mkdirSync(crash.dir(), { recursive: true }); return shell.openPath(crash.dir());
  }
  if (action === 'copy') { const text = crash.read(file || crash.list()[0]?.file); if (text == null) return false; clipboard.writeText(text); return true; }
});
ipcMain.on('engine-vol', (_e, v) => engine.setVolume(+v));

/* ---------------- official Spotify app (fallback playback) ---------------- */
// Used when Spotify refuses the engine's audio keys for an account: Amplite starts the
// regular Spotify desktop app minimised and sends playback to it over Spotify Connect.
function findSpotifyExe() {
  const env = process.env;
  const c = process.platform === 'win32'
    ? [path.join(env.APPDATA || '', 'Spotify', 'Spotify.exe'), path.join(env.LOCALAPPDATA || '', 'Microsoft', 'WindowsApps', 'Spotify.exe')]
    : process.platform === 'darwin' ? ['/Applications/Spotify.app/Contents/MacOS/Spotify'] : ['/usr/bin/spotify', '/snap/bin/spotify'];
  return c.find(p => { try { fs.accessSync(p); return true; } catch { return false; } });
}
let launchedSpotify = false; // true only if Amplite itself started Spotify hidden
// Hides Spotify's window completely (no taskbar button) using Win32 ShowWindow(SW_HIDE).
// Spotify keeps running and playing; Amplite stays the only thing you see.
function hideSpotifyWindow() {
  if (process.platform !== 'win32') return;
  const ps = `Add-Type -Namespace A -Name W -MemberDefinition '[DllImport("user32.dll")] public static extern bool ShowWindowAsync(System.IntPtr h, int n);';
Get-Process Spotify -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 } | ForEach-Object { [A.W]::ShowWindowAsync($_.MainWindowHandle, 0) | Out-Null }`;
  try {
    const { spawn } = require('child_process');
    spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-Command', ps], { windowsHide: true, stdio: 'ignore' });
  } catch {}
}
ipcMain.handle('spotify-app', async (_e, action, opts = {}) => {
  const exe = findSpotifyExe();
  if (action === 'check') return { installed: !!exe, host: require('os').hostname() };
  if (action === 'hide') { hideSpotifyWindow(); return { ok: true }; }
  try {
    if (exe) {
      const { spawn } = require('child_process');
      spawn(exe, ['--minimized'], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
    } else await shell.openExternal('spotify:');
    launchedSpotify = opts.hide !== false;
    // Spotify creates its window a few seconds after launch; hide it as soon as it appears.
    if (opts.hide !== false) [1500, 3000, 5000, 8000, 12000, 18000].forEach(ms => setTimeout(hideSpotifyWindow, ms));
    return { ok: true, how: exe ? 'exe' : 'protocol' };
  } catch (e) { return { ok: false, error: e.message }; }
});
// If Amplite started Spotify for you, close it again when Amplite quits.
app.on('before-quit', () => {
  if (!launchedSpotify || process.platform !== 'win32') return;
  try { require('child_process').spawn('taskkill', ['/F', '/IM', 'Spotify.exe', '/T'], { windowsHide: true, stdio: 'ignore', detached: true }).unref(); } catch {}
});

/* ---------------- auto-update (GitHub Releases) ---------------- */
let autoUpdater = null, updateReady = '';
// The main window shows update progress; the tray card and the tray tooltip show a waiting update,
// because Amplite usually lives in the tray and would otherwise only install it on a full Quit.
const sendUpdate = (state, extra = {}) => {
  mainWin?.webContents.send('update', { state, ...extra });
  if (state === 'ready' && extra.version) {
    updateReady = String(extra.version);
    if (panelWin && !panelWin.isDestroyed()) panelWin.webContents.send('panel-show');
    setTrayTip();
  }
};
function installUpdate() {
  if (!autoUpdater || !updateReady) return;
  quitting = true;
  // Closes Amplite, runs the installer and opens Amplite again (same as the title-bar button).
  setImmediate(() => autoUpdater.quitAndInstall(false, true));
}
function initUpdater() {
  if (!app.isPackaged) return; // only in the installed app
  try { ({ autoUpdater } = require('electron-updater')); } catch (e) { console.warn('Updater unavailable', e); return; }
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('checking-for-update', () => sendUpdate('checking'));
  autoUpdater.on('update-available', i => sendUpdate('downloading', { version: i.version }));
  autoUpdater.on('update-not-available', () => sendUpdate('latest'));
  autoUpdater.on('download-progress', p => sendUpdate('downloading', { percent: Math.round(p.percent) }));
  autoUpdater.on('update-downloaded', i => sendUpdate('ready', { version: i.version }));
  autoUpdater.on('error', e => sendUpdate('error', { message: String(e?.message || e).split('\n')[0] }));
  const check = () => autoUpdater.checkForUpdates().catch(() => {});
  setTimeout(check, 5000);
  setInterval(check, 4 * 60 * 60 * 1000);
}
function trayTheme(t) {
  if (!t || typeof t !== 'object') return null;
  const hex = v => /^#[0-9a-f]{6}$/i.test(v || '') ? v : '', fam = v => String(v || '').replace(/[^\w\s,'"-]/g, '').slice(0, 200);
  const url = /^https:\/\/fonts\.googleapis\.com\/css2\?[\w=&:;@.,+%-]{1,600}$/.test(t.fontUrl || '') ? t.fontUrl : '';
  return { bg: hex(t.bg), panel: hex(t.panel), elev: hex(t.elev), text: hex(t.text), muted: hex(t.muted), accent: hex(t.accent), onAccent: hex(t.onAccent),
    font: fam(t.font), display: fam(t.display), fontUrl: url, look: /^[a-z]{1,20}$/.test(t.look || '') ? t.look : 'stock' };
}
ipcMain.on('player-extra', (_e, x = {}) => {
  const e = x.eq && typeof x.eq === 'object' ? x.eq : null;
  integrations.setExtra({
    volume: typeof x.volume === 'number' ? x.volume : null,
    accent: /^#[0-9a-f]{6}$/i.test(x.accent || '') ? x.accent : '',
    liked: !!x.liked,
    shuffle: !!x.shuffle, repeat: [0, 1, 2].includes(x.repeat) ? x.repeat : 0,
    // The app's current look, so the tray card wears the same colors and fonts.
    theme: trayTheme(x.theme),
    // Equalizer state + the preset list, so local apps (Mantel) can show and switch presets.
    eq: e ? {
      available: !!e.available, on: !!e.on,
      preset: /^[a-z]{1,16}$/.test(e.preset || '') ? e.preset : 'custom',
      presets: (Array.isArray(e.presets) ? e.presets : []).slice(0, 24)
        .filter(p => Array.isArray(p) && /^[a-z]{1,16}$/.test(p[0]) && typeof p[1] === 'string')
        .map(p => ({ id: p[0], name: p[1].slice(0, 32) })),
    } : null,
  });
});
ipcMain.handle('history', async (_e, action, a = {}) => {
  const H = integrations.history;
  try {
    if (action === 'read') return { ok: true, items: await H.read() };
    if (action === 'append') { H.append((a.items || []).filter(r => r && typeof r.ts === 'number' && typeof r.title === 'string').slice(0, 20000)); return { ok: true }; }
    if (action === 'clear') { H.clear(); return { ok: true }; }
    if (action === 'skip') { H.skip(a); return { ok: true }; }
    if (action === 'skips') return { ok: true, items: await H.skips() };
    if (action === 'lastfm') return { ok: true, ...(await H.lastfmPage(a.page || 1)) };
    if (action === 'tags') return { ok: true, tags: await H.tags(a.artist) };
  } catch (e) { return { ok: false, error: e.message }; }
  return { ok: false };
});
ipcMain.handle('discord-status', () => integrations.discordStatus());
ipcMain.handle('lastfm', async (_e, action, a = {}) => {
  const L = integrations.lastfm;
  try {
    if (action === 'connect') return { ok: true, state: await L.connect(a.key, a.secret) };
    if (action === 'artist') { if (!L.state().key) return { ok: false, error: 'nokey' }; return { ok: true, artist: await L.artist(String(a.name || '').slice(0, 200)) }; }
    if (action === 'discover') { if (!L.state().key) return { ok: false, error: 'nokey' }; return { ok: true, picks: await L.discover({ seeds: (a.seeds || []).map(String).slice(0, 15), known: (a.known || []).map(String).slice(0, 5000), want: Math.min(60, +a.want || 30) }) }; }
    if (action === 'similar') { if (!L.state().key) return { ok: false, error: 'nokey' }; return { ok: true, similar: await L.similar(a) }; }
    if (action === 'user') {
      if (!L.state().key) return { ok: false, error: 'nokey' };
      const user = a.user === 'me' ? L.state().user : String(a.user || '');
      if (a.op !== 'friends' && !/^[A-Za-z][A-Za-z0-9_-]{1,14}$/.test(user)) return { ok: false, error: 'That isn’t a Last.fm username.' };
      if (!['friends', 'info', 'now', 'artists', 'tracks'].includes(a.op)) return { ok: false };
      return { ok: true, data: await L.user(a.op, user, { period: ['7day', '1month', '3month', '6month', '12month', 'overall'].includes(a.period) ? a.period : undefined, limit: a.limit }) };
    }
    if (action === 'disconnect') L.disconnect();
    if (action === 'on') L.setOn(a.on);
    return { ok: true, state: L.state() };
  } catch (e) { return { ok: false, error: e.message, state: L.state() }; }
});
// How much memory Amplite is using, added up like Task Manager's Memory column (private memory of
// every Amplite process), plus the audio engine. Shown in Settings → About.
// Task Manager's Memory column is each process's private working set. Electron only reports
// committed private bytes (much bigger) and the full working set (counts shared memory), so ask
// Windows' own counters for the same number Task Manager shows. One answer at a time, reused for 4 s.
const MEMQ = { at: 0, p: null, last: null };
ipcMain.handle('mem-usage', () => {
  if (MEMQ.p) return MEMQ.p;
  if (MEMQ.last && Date.now() - MEMQ.at < 4000) return MEMQ.last;
  const kinds = { Browser: 'App', Tab: 'Pages', GPU: 'Graphics', Utility: 'Helpers' };
  const procs = app.getAppMetrics().map(m => ({ pid: m.pid, part: kinds[m.type] || 'Helpers', ws: (m.memory?.workingSetSize || 0) * 1024 }));
  if (engine?.proc?.pid) procs.push({ pid: engine.proc.pid, part: 'Audio engine', ws: 0 });
  const sum = got => {
    const parts = {};
    for (const p of procs) { const b = got.get(p.pid) ?? p.ws; parts[p.part] = (parts[p.part] || 0) + b; }
    const mb = b => Math.round(b / 1048576);
    return { mb: mb(Object.values(parts).reduce((a, b) => a + b, 0)), parts: Object.entries(parts).map(([name, b]) => ({ name, mb: mb(b) })).sort((a, b) => b.mb - a.mb), exact: got.size > 0 };
  };
  if (process.platform !== 'win32') return (MEMQ.last = sum(new Map()));
  const filter = procs.map(p => `IDProcess=${p.pid}`).join(' OR ');
  const cmd = `Get-CimInstance Win32_PerfFormattedData_PerfProc_Process -Filter '${filter}' | ForEach-Object { "$($_.IDProcess) $($_.WorkingSetPrivate)" }`;
  MEMQ.p = new Promise(res => require('child_process').execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', cmd], { windowsHide: true, timeout: 9000 }, (err, out) => {
    const got = new Map();
    if (!err) for (const line of String(out).split(/\r?\n/)) { const m = /^(\d+) (\d+)$/.exec(line.trim()); if (m) got.set(+m[1], +m[2]); }
    MEMQ.p = null; MEMQ.at = Date.now(); MEMQ.last = sum(got); res(MEMQ.last);
  }));
  return MEMQ.p;
});
ipcMain.handle('app-info', () => ({ version: app.getVersion(), packaged: app.isPackaged, os: `${process.platform} ${process.getSystemVersion?.() || ''} ${process.arch}`, electron: process.versions.electron, mem: Math.round(process.memoryUsage().rss / 1e6) }));
ipcMain.on('update-check', () => {
  if (!autoUpdater) return sendUpdate('error', { message: app.isPackaged ? 'Updater unavailable' : 'Updates only work in the installed app' });
  autoUpdater.checkForUpdates().catch(e => sendUpdate('error', { message: String(e?.message || e).split('\n')[0] }));
});
ipcMain.on('update-install', () => { if (autoUpdater) { quitting = true; setImmediate(() => autoUpdater.quitAndInstall(false, true)); } });

// A taskbar pin made from a running window before Amplite set its app ID has no ID on it, so Windows
// keeps showing Amplite as a second button next to it. Stamp our ID onto any shortcut that points at
// this Amplite (pinned, Start menu, desktop), so they all group together again from the next sign-in.
function fixShortcutIds() {
  if (process.platform !== 'win32') return;
  const ID = 'com.larosa023.amplite', exe = process.execPath.toLowerCase();
  const roam = app.getPath('appData'), dirs = [
    path.join(roam, 'Microsoft', 'Internet Explorer', 'Quick Launch', 'User Pinned', 'TaskBar'),
    path.join(roam, 'Microsoft', 'Internet Explorer', 'Quick Launch'),
    path.join(roam, 'Microsoft', 'Windows', 'Start Menu', 'Programs'),
    app.getPath('desktop'),
  ];
  for (const dir of dirs) {
    let names = []; try { names = fs.readdirSync(dir).filter(n => n.toLowerCase().endsWith('.lnk')); } catch { continue; }
    for (const n of names) {
      const file = path.join(dir, n);
      try {
        const l = shell.readShortcutLink(file);
        if ((l.target || '').toLowerCase() !== exe || l.appUserModelId === ID) continue;
        shell.writeShortcutLink(file, 'update', { appUserModelId: ID });
      } catch {}
    }
  }
}

// Widevine (castLabs) is only needed by the web-player fallback, so the window no longer waits for it:
// it gets ready in the background and the page asks for it ('drm-ready') right before it starts that player.
let drmReady = Promise.resolve(false);
ipcMain.handle('drm-ready', () => drmReady);

app.whenReady().then(async () => {
  if (!gotLock) return;
  Menu.setApplicationMenu(null);
  drmReady = (components?.whenReady ? components.whenReady() : Promise.reject(new Error('no components')))
    .then(() => { console.log('Widevine components:', components.status()); return true; })
    .catch(e => { console.warn('Widevine unavailable:', e?.message || e); return false; });

  try { await startServer(); }
  catch (e) {
    const { dialog } = require('electron');
    dialog.showErrorBox('Amplite', `Couldn't start on port ${PORT}. Is Amplite already running?\n\n${e.message}`);
    return app.quit();
  }
  createMain();
  createTray();
  initUpdater();
  // Fixing old shortcuts' taskbar IDs reads every shortcut on the Desktop and in the Start menu, which
  // used to hold up every launch. It only matters once per version, so do it later, in the background.
  if (prefs.shortcutsFixed !== app.getVersion()) setTimeout(() => {
    try { fixShortcutIds(); } catch {}
    prefs.shortcutsFixed = app.getVersion();
    try { fs.writeFileSync(prefsFile(), JSON.stringify(prefs)); } catch {}
  }, 15000);

  const send = cmd => mainWin?.webContents.send('media', cmd);
  integrations.init(mainWin, send, prefs);
  integrations.onDiscord(s => mainWin?.webContents.send('discord', s));
  integrations.lastfm.onChange(s => mainWin?.webContents.send('lastfm', s));
  integrations.history.onAdd(recs => mainWin?.webContents.send('history-add', recs));
  globalShortcut.register('MediaPlayPause', () => send('toggle'));
  globalShortcut.register('MediaNextTrack', () => send('next'));
  globalShortcut.register('MediaPreviousTrack', () => send('prev'));
  globalShortcut.register('MediaStop', () => send('stop'));
});

app.on('will-quit', () => { stopRemote(); globalShortcut.unregisterAll(); integrations.shutdown(); engine.stop(); });
app.on('window-all-closed', () => app.quit());
