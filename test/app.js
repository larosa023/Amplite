// Opens the real Amplite window against the pretend Spotify, with a stand-in for the audio engine that
// reports what's being heard the same way the real one does.
const { _electron } = require('playwright-core');
const fs = require('fs'), os = require('os'), path = require('path');
const { Spotify } = require('./spotify');
const DEVICE = 'Amplite (TEST)', sleep = ms => new Promise(r => setTimeout(r, ms));
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const lrc = Array.from({ length: 80 }, (_, k) => `[${String(Math.floor(k * 2.5 / 60)).padStart(2, '0')}:${(k * 2.5 % 60).toFixed(2).padStart(5, '0')}]Line number ${k} is being sung`).join('\n');

async function open({ dir = fs.mkdtempSync(path.join(os.tmpdir(), 'amplite-test-')), sp = new Spotify(DEVICE), cfg = {}, extra = {} } = {}) {
  const env = { ...process.env }; delete env.ELECTRON_RUN_AS_NODE;
  const app = await _electron.launch({ executablePath: require('electron'), args: [path.join(__dirname, '..'), `--user-data-dir=${dir}`, '--no-sandbox', '--mute-audio', ...(process.platform === 'linux' ? ['--password-store=basic'] : [])], env, timeout: 60000 });
  const errors = [];
  // Background lookups answered here instead of on the internet, and the engine's messages kept for checking.
  await app.evaluate(({ ipcMain }, { DEVICE, lrc }) => {
    const calls = globalThis.__calls = { fade: [], dj: [], vol: [], device: [], beat: [] };
    const on = (n, f) => { ipcMain.removeAllListeners(n); ipcMain.on(n, (_e, v) => f(v)); }, handle = (n, f) => { ipcMain.removeHandler(n); ipcMain.handle(n, (_e, ...a) => f(...a)); };
    for (const n of ['engine-start', 'engine-stop', 'engine-restart', 'engine-config', 'update-check']) on(n, () => {});
    ipcMain.removeAllListeners('engine-fade'); ipcMain.on('engine-fade', (_e, v, dj) => { calls.fade.push(v); calls.dj.push(dj || null); }); on('engine-vol', v => calls.vol.push(v)); on('engine-device', v => calls.device.push(v)); on('engine-beat', v => calls.beat.push(v));
    handle('engine-status', () => ({ state: 'ready', name: DEVICE, bitrate: 320, okTracks: 3, running: true, hasLogin: true, user: 'tester' }));
    handle('engine-devices', () => ({ ok: true, def: 'Speakers', devices: ['Speakers', 'Headphones'], current: '' }));
    handle('lyrics', q => q.track === 'Song 21' ? null : ({ syncedLyrics: lrc, plainLyrics: 'x', duration: 200 }));
    handle('image-data', () => null); handle('artist-listeners', () => null); handle('pl-info', () => null); handle('pl-tracks', () => null);
    handle('spotify-app', () => ({ host: 'TEST', installed: false })); handle('drm-ready', () => true);
    // Song n: 100 + 3 × (n mod 5) BPM, key 7n mod 12 (major). Setlists come from globalThis.__setlists when a check sets them.
    const num = id => +String(id).match(/^tr(\d+)x/)?.[1];
    handle('extras', (a, x) => a === 'translate' ? { ok: true, lines: x.lines.map(l => 'TR ' + l) }
      : a === 'tempo' ? { ok: true, features: Object.fromEntries((x.ids || []).filter(i => Number.isFinite(num(i))).map(i => [i, [100 + 3 * (num(i) % 5), (num(i) * 7) % 12, 1]])) }
      : /^setlist/.test(a) && globalThis.__setlists ? globalThis.__setlists(a, x) : { ok: false });
  }, { DEVICE, lrc });
  const ctx = app.context();
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, async r => {
    const q = r.request(), u = q.url();
    if (!u.startsWith('https://api.spotify.com/')) return /i\.scdn\.co/.test(u) ? r.fulfill(sp.cover ? { contentType: 'image/jpeg', headers: { 'access-control-allow-origin': '*' }, body: sp.cover(u) } : { contentType: 'image/png', body: PNG }) : r.abort();
    if (sp.slow) await sleep(sp.slow);
    if (sp.offline) return r.abort();
    let b = null; try { b = q.postDataJSON(); } catch {}
    const [status, data] = sp.answer(q.method(), u, b);
    return r.fulfill({ status, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: data == null ? '' : JSON.stringify(data) }).catch(() => {});
  });
  const w = await app.firstWindow();
  w.on('pageerror', e => errors.push(String(e.stack || e).slice(0, 400)));
  await w.waitForLoadState();
  await w.evaluate(({ cfg, extra, v }) => {
    const set = (k, x) => localStorage.setItem('amplite:' + k, JSON.stringify(x));
    if (!localStorage.getItem('amplite:token')) {
      set('token', { access_token: 't', refresh_token: 'r', expires_at: Date.now() + 36e5 * 5, scope: 'user-read-playback-position playlist-modify-private playlist-modify-public user-library-modify user-follow-read user-follow-modify' });
      set('optIn148', 1); set('seenVersion', v); set('cfg', cfg); for (const k in extra) set(k, extra[k]);
    }
  }, { cfg, extra, v: require('../package.json').version });
  await w.reload();
  await w.waitForSelector('#app:not(.hidden) .pl-item[data-id]', { timeout: 20000 });
  const engine = m => app.evaluate(({ BrowserWindow }, m) => { for (const x of BrowserWindow.getAllWindows()) x.webContents.send('engine', m); }, m).catch(() => {});
  const said = () => sp.cur != null && sp.p.playing && engine({ pos: { uri: sp.song(sp.cur).uri, ms: Math.round(sp.heard()), at: Date.now() } });
  const status = () => ({ state: 'ready', name: DEVICE, bitrate: 320, okTracks: 3, running: true, hasLogin: true, user: 'tester' });
  sp.onSong = () => { engine({ ...status(), loading: Date.now() }); setTimeout(said, 60); }; sp.onSeek = () => setTimeout(said, 60);
  let was = null; const beat = setInterval(async () => {
    sp.fade = ((await app.evaluate(() => globalThis.__calls.fade.at(-1)).catch(() => 0)) || 0) * 1000; const c = sp.p.playing ? sp.cur : null; if (sp.p.playing) { sp.roll(); if (was === null || Math.random() < .2) said(); } was = c; }, 1000);
  // A kick drum twice a second, sent half a second ahead like the real engine does.
  let sent = 0; const drum = setInterval(async () => {
    if (!sp.p.playing || sp.away || !(await app.evaluate(() => globalThis.__calls.beat.at(-1)).catch(() => 0))) { sent = 0; return; }
    const out = []; for (let t = Math.max(sent, Date.now() + 100); t < Date.now() + 600; t += 23) { const k = Math.exp(-(t % 500) / 90); out.push([t, Array.from({ length: 19 }, (_, i) => String.fromCharCode(48 + Math.round(63 * (i < 5 ? k : .25)))).join('')]); sent = t + 23; }
    if (out.length) engine({ beat: out });
  }, 130);
  await sleep(1200);
  const A = {
    app, w, sp, dir, errors, engine, said,
    js: (f, a) => w.evaluate(f, a),
    click: s => w.evaluate(s => { const e = document.querySelector(s); if (!e) throw new Error('not found: ' + s); e.click(); }, s),
    text: s => w.evaluate(s => document.querySelector(s)?.textContent.trim() ?? null, s),
    calls: () => app.evaluate(() => globalThis.__calls),
    // Waits until `f` is true, trying ten times a second.
    until: async (f, ms = 6000) => { const t = Date.now(); for (;;) { if (await f()) return Math.max(1, Date.now() - t); if (Date.now() - t > ms) return false; await sleep(100); } },
    title: () => A.text('#npTitle'), playing: () => w.evaluate(() => document.querySelector('#playBtn').dataset.cur === 'pause'),
    shown: () => w.evaluate(() => { const s = document.querySelector('#seek'); return s.value / s.max; }),
    async list(n = 1) { const i = Object.keys(sp.lists)[n - 1]; await A.click(`#playlists [data-id="${i}"]`); await w.waitForSelector('#view .trow[data-idx="0"]', { timeout: 8000 }); await sleep(500); },
    row: i => A.click(`#view .trow[data-idx="${i}"] .tnum`),
    async menu(sel, label) { await w.click(sel, { button: 'right' }); await sleep(250); await w.evaluate(l => { const b = [...document.querySelectorAll('#ctxMenu button, #ctxMenu .menu-item')].find(x => x.textContent.trim().startsWith(l)); if (!b) throw new Error('no menu item: ' + l); b.click(); }, label); },
    close: async () => { clearInterval(beat); clearInterval(drum); sp.onSong = sp.onSeek = () => {}; await app.evaluate(({ app }) => app.exit(0)).catch(() => {}); await app.close().catch(() => {}); },
  };
  return A;
}
module.exports = { open, sleep, DEVICE };
