// Amplite integrations that live in the desktop shell:
//  - Windows taskbar (only when switched on): previous / play-pause / next buttons on the thumbnail and a progress bar on the icon
//  - Discord status ("Listening to …") over Discord's local IPC pipe — no extra packages
//  - Last.fm: "now playing" + scrobbles, with an offline queue
// Everything is driven by the now-playing updates the UI already sends, so it costs nothing when idle.
const { app, nativeImage, net, safeStorage, shell } = require('electron');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const file = name => path.join(app.getPath('userData'), name);
const readJSON = (name, d) => { try { return JSON.parse(fs.readFileSync(file(name), 'utf8')); } catch { return d; } };
const writeJSON = (name, v) => { try { fs.writeFileSync(file(name), JSON.stringify(v)); } catch {} };

/* ---------------- shared playback state ---------------- */
// track: { uri, title, artist, album, image, duration (ms) }, paused, startedAt = Date.now() - position
let cur = { track: null, paused: true, startedAt: 0, at: 0 };
const position = () => (!cur.track ? 0 : cur.paused ? cur.at : Date.now() - cur.startedAt);

/* ---------------- taskbar ---------------- */
let win = null, send = () => {}, taskbarOn = false, progressT = null, lastButtons = '';
// Private listening (Amplite → account menu): no history, no skips, no Last.fm, no Discord status.
let privateOn = false;
const icon = n => nativeImage.createFromPath(path.join(__dirname, 'build', 'thumb', n + '.png'));
function setButtons() {
  if (!win || win.isDestroyed() || process.platform !== 'win32') return;
  const key = taskbarOn ? `${!!cur.track}|${cur.paused}|${!!extra.liked}` : 'off';
  if (key === lastButtons) return; lastButtons = key;
  if (!taskbarOn) { try { win.setThumbarButtons([]); } catch {} return; }
  try {
    win.setThumbarButtons([
      { tooltip: 'Previous', icon: icon('prev'), click: () => send('prev') },
      { tooltip: cur.paused ? 'Play' : 'Pause', icon: icon(cur.paused ? 'play' : 'pause'), click: () => send('toggle') },
      { tooltip: 'Next', icon: icon('next'), click: () => send('next') },
      { tooltip: extra.liked ? 'Remove from Liked Songs' : 'Save to Liked Songs', icon: icon(extra.liked ? 'liked' : 'like'), click: () => send('like'), flags: cur.track ? [] : ['disabled'] },
    ]);
  } catch {}
}
function setProgress() {
  if (!win || win.isDestroyed()) return;
  const d = cur.track?.duration;
  if (!taskbarOn || !d) { win.setProgressBar(-1); return; }
  win.setProgressBar(Math.min(1, position() / d), { mode: cur.paused ? 'paused' : 'normal' });
}
function taskbarTick() {
  clearInterval(progressT); progressT = null;
  setButtons(); setProgress();
  // Only tick while something is actually moving.
  if (taskbarOn && cur.track && !cur.paused) progressT = setInterval(setProgress, 2000);
}

/* ---------------- Discord ---------------- */
const discord = { on: false, appId: '', sock: null, ready: false, retryT: null, lastSent: '', status: 'off' };
let discordListener = () => {};
function discordStatus(s) { discord.status = s; discordListener(s); }
function discordConnect(i = 0) {
  if (!discord.on || !discord.appId || discord.sock) return;
  const net2 = require('net');
  const pipe = process.platform === 'win32' ? `\\\\?\\pipe\\discord-ipc-${i}`
    : path.join(process.env.XDG_RUNTIME_DIR || process.env.TMPDIR || '/tmp', `discord-ipc-${i}`);
  const sock = net2.createConnection(pipe);
  let buf = Buffer.alloc(0), opened = false;
  sock.on('connect', () => {
    opened = true; discord.sock = sock;
    frame(0, { v: 1, client_id: discord.appId });
  });
  sock.on('data', d => {
    buf = Buffer.concat([buf, d]);
    while (buf.length >= 8) {
      const op = buf.readInt32LE(0), len = buf.readInt32LE(4);
      if (buf.length < 8 + len) break;
      let msg = {}; try { msg = JSON.parse(buf.slice(8, 8 + len).toString()); } catch {}
      buf = buf.slice(8 + len);
      if (op === 1 && msg.evt === 'READY') { discord.ready = true; discord.lastSent = ''; discordStatus('connected'); discordUpdate(); }
      else if (op === 1 && msg.evt === 'ERROR') discordStatus('error: ' + (msg.data?.message || 'Discord refused the status'));
      else if (op === 2) { discordStatus('error: ' + (msg.message || 'Discord closed the connection — check the application ID')); sock.destroy(); }
      else if (op === 3) frame(4, msg); // ping → pong
    }
  });
  const gone = () => {
    if (discord.sock === sock) { discord.sock = null; discord.ready = false; }
    if (!opened && i < 9) return discordConnect(i + 1); // try the next pipe number
    if (!discord.on) return;
    if (!opened) discordStatus('waiting'); // Discord isn't running
    clearTimeout(discord.retryT); discord.retryT = setTimeout(() => discordConnect(0), 20000);
  };
  sock.on('error', () => {});
  sock.on('close', gone);
}
function frame(op, data) {
  const s = discord.sock; if (!s) return;
  const body = Buffer.from(JSON.stringify(data)), head = Buffer.alloc(8);
  head.writeInt32LE(op, 0); head.writeInt32LE(body.length, 4);
  try { s.write(Buffer.concat([head, body])); } catch {}
}
function discordUpdate() {
  if (!discord.ready) return;
  const t = cur.track;
  // Shown only while playing; a paused song clears the status, like Spotify does.
  const activity = t && !cur.paused && !privateOn ? {
    type: 2, // "Listening to"
    status_display_type: 2, // under your name in Discord, show the song (details) instead of "Amplite"
    details: t.title.slice(0, 128) || 'Unknown',
    state: ('by ' + (t.artist || 'Unknown artist')).slice(0, 128),
    timestamps: t.duration ? { start: cur.startedAt, end: cur.startedAt + t.duration } : { start: cur.startedAt },
    assets: { large_image: t.image || undefined, large_text: (t.album || t.title).slice(0, 128) },
    buttons: t.uri?.startsWith('spotify:track:') ? [{ label: 'Open in Spotify', url: 'https://open.spotify.com/track/' + t.uri.split(':')[2] }] : undefined,
  } : undefined;
  // Don't resend the same thing; a seek (start time moves by >2 s) counts as a change.
  const key = activity ? `${t.uri}|${Math.round(cur.startedAt / 2000)}` : 'none';
  if (key === discord.lastSent) return; discord.lastSent = key;
  frame(1, { cmd: 'SET_ACTIVITY', args: { pid: process.pid, activity }, nonce: crypto.randomUUID() });
}
function discordConfig({ on, appId }) {
  const changed = on !== discord.on || appId !== discord.appId;
  discord.on = !!on; discord.appId = (appId || '').trim();
  if (!changed) return;
  clearTimeout(discord.retryT);
  if (discord.sock) { try { discord.sock.destroy(); } catch {} discord.sock = null; discord.ready = false; }
  if (!discord.on) return discordStatus('off');
  if (!/^\d{15,22}$/.test(discord.appId)) return discordStatus('needs-id');
  discordStatus('connecting');
  discordConnect(0);
}

/* ---------------- Last.fm ---------------- */
const LFM = process.env.AMPLITE_LFM_URL || 'https://ws.audioscrobbler.com/2.0/'; // override only used by tests
const lfm = { on: true, key: '', secret: '', session: '', user: '', scrobbled: '', listened: 0, lastTick: 0, nowSent: '', queue: [] };
let lfmListener = () => {};
// The secret and session are kept encrypted with Windows' own per-user protection where available.
const seal = s => { try { return safeStorage.isEncryptionAvailable() ? 'enc:' + safeStorage.encryptString(s).toString('base64') : s; } catch { return s; } };
const unseal = s => { try { return s?.startsWith('enc:') ? safeStorage.decryptString(Buffer.from(s.slice(4), 'base64')) : (s || ''); } catch { return ''; } };
function lfmLoad() {
  const d = readJSON('lastfm.json', {});
  lfm.on = d.on !== false; lfm.key = d.key || ''; lfm.secret = unseal(d.secret); lfm.session = unseal(d.session); lfm.user = d.user || '';
  lfm.queue = Array.isArray(d.queue) ? d.queue.slice(-500) : [];
}
function lfmSave() {
  writeJSON('lastfm.json', { on: lfm.on, key: lfm.key, secret: seal(lfm.secret), session: seal(lfm.session), user: lfm.user, queue: lfm.queue.slice(-500) });
}
const lfmState = () => ({ on: lfm.on, hasKey: !!(lfm.key && lfm.secret), key: lfm.key, user: lfm.user, connected: !!lfm.session, queued: lfm.queue.length });
function sign(params) {
  const base = Object.keys(params).sort().map(k => k + params[k]).join('') + lfm.secret;
  return crypto.createHash('md5').update(base, 'utf8').digest('hex');
}
async function lfmCall(method, params = {}, post = false) {
  const p = { method, api_key: lfm.key, ...params };
  if (lfm.session && method !== 'auth.getToken' && method !== 'auth.getSession') p.sk = lfm.session;
  p.api_sig = sign(p);
  const body = new URLSearchParams({ ...p, format: 'json' });
  const r = await net.fetch(post ? LFM : LFM + '?' + body, post
    ? { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'Amplite/' + app.getVersion() }, body: body.toString() }
    : { headers: { 'User-Agent': 'Amplite/' + app.getVersion() } });
  const j = await r.json().catch(() => ({}));
  if (j.error) { const e = new Error(j.message || 'Last.fm error ' + j.error); e.code = j.error; throw e; }
  if (!r.ok) throw new Error('Last.fm error ' + r.status);
  return j;
}
let connectRun = 0;
async function lfmConnect(key, secret) {
  if (key != null) { lfm.key = key.trim(); lfm.secret = (secret || '').trim(); lfm.session = ''; lfm.user = ''; lfmSave(); }
  if (!lfm.key || !lfm.secret) throw new Error('Add your Last.fm API key and shared secret first.');
  const run = ++connectRun;
  const { token } = await lfmCall('auth.getToken');
  shell.openExternal(`https://www.last.fm/api/auth/?api_key=${encodeURIComponent(lfm.key)}&token=${encodeURIComponent(token)}`);
  lfmListener({ ...lfmState(), waiting: true });
  // Wait for "Yes, allow access" in the browser (up to 3 minutes).
  for (let i = 0; i < 60 && run === connectRun; i++) {
    await new Promise(r => setTimeout(r, 3000));
    try {
      const { session } = await lfmCall('auth.getSession', { token });
      lfm.session = session.key; lfm.user = session.name; lfmSave();
      lfmListener(lfmState()); lfmFlush(); lfmNowPlaying(true);
      return lfmState();
    } catch (e) { if (e.code !== 14 && e.code !== 15 && e.code !== 4) { lfmListener(lfmState()); throw e; } } // 14 = not yet authorised
  }
  lfmListener(lfmState());
  throw new Error('Timed out waiting for Last.fm. Try Connect again.');
}
// Similar songs / artists for playlist suggestions. Read-only calls: only the API key is needed.
async function lfmPublic(method, params) {
  if (!lfm.key) { const e = new Error('nokey'); e.code = 'nokey'; throw e; }
  const q = new URLSearchParams({ method, api_key: lfm.key, format: 'json', autocorrect: '1', ...params });
  const r = await net.fetch(LFM + '?' + q, { headers: { 'User-Agent': 'Amplite/' + app.getVersion() } });
  const j = await r.json().catch(() => ({}));
  if (j.error) throw new Error(j.message || 'Last.fm error ' + j.error);
  return j;
}
// Friends (other Last.fm users): who you follow there, what they're playing, their top artists / songs.
const lfmImg = arr => (arr || []).find(i => i.size === 'extralarge')?.['#text'] || (arr || []).at(-1)?.['#text'] || '';
async function lfmUser(op, user, a = {}) {
  if (op === 'friends') {
    if (!lfm.user) return [];
    const j = await lfmPublic('user.getFriends', { user: lfm.user, limit: '50' });
    return (j.friends?.user || []).map(u => ({ name: u.name, real: u.realname || '', image: lfmImg(u.image) }));
  }
  if (op === 'info') { const j = await lfmPublic('user.getInfo', { user }); const u = j.user || {}; return { name: u.name, real: u.realname || '', image: lfmImg(u.image), plays: +u.playcount || 0, since: +u.registered?.unixtime || +u.registered?.['#text'] || 0 }; }
  if (op === 'now') {
    const j = await lfmPublic('user.getRecentTracks', { user, limit: '1', extended: '0' });
    const t = [].concat(j.recenttracks?.track || [])[0]; if (!t) return null;
    return { title: t.name, artist: t.artist?.['#text'] || t.artist?.name || '', album: t.album?.['#text'] || '', image: lfmImg(t.image), now: t['@attr']?.nowplaying === 'true', ts: +t.date?.uts || 0 };
  }
  if (op === 'artists') { const j = await lfmPublic('user.getTopArtists', { user, period: a.period || '12month', limit: String(Math.min(500, +a.limit || 300)) }); return (j.topartists?.artist || []).map(x => ({ name: x.name, n: +x.playcount || 0 })); }
  if (op === 'tracks') { const j = await lfmPublic('user.getTopTracks', { user, period: a.period || '12month', limit: String(Math.min(500, +a.limit || 300)) }); return (j.toptracks?.track || []).map(x => ({ title: x.name, artist: x.artist?.name || '', n: +x.playcount || 0 })); }
  return null;
}
async function lfmSimilar({ tracks = [], artists = [], limit = 25 } = {}) {
  const out = { tracks: [], artists: [] };
  await Promise.all([
    ...tracks.slice(0, 6).map(t => lfmPublic('track.getSimilar', { artist: t.artist, track: t.title, limit: String(limit) })
      .then(j => (j.similartracks?.track || []).forEach(x => out.tracks.push({ title: x.name, artist: x.artist?.name || '', match: +x.match || 0, seed: t.title })))
      .catch(() => {})),
    ...artists.slice(0, 4).map(a => lfmPublic('artist.getSimilar', { artist: a, limit: '12' })
      .then(j => (j.similarartists?.artist || []).forEach(x => out.artists.push({ name: x.name, match: +x.match || 0, seed: a })))
      .catch(() => {})),
  ]);
  return out;
}
// Playlist maker: artists like one artist, and the top artists for a tag (a genre or mood).
async function lfmArtistsLike(name, limit = 25) {
  const j = await lfmPublic('artist.getSimilar', { artist: name, limit: String(Math.min(50, limit)) });
  return (j.similarartists?.artist || []).map(x => ({ name: x.name, match: +x.match || 0 }));
}
async function lfmTagArtists(tag, limit = 30) {
  const j = await lfmPublic('tag.getTopArtists', { tag, limit: String(Math.min(50, limit)) });
  return (j.topartists?.artist || []).map(x => x.name).filter(Boolean);
}
// Weekly Discover mix: artists similar to your favourites that you've never played, one popular
// song from each. "seeds" are your top artist names, "known" every artist name you've played.
async function lfmDiscover({ seeds = [], known = [], want = 30 } = {}) {
  const norm = s => String(s || '').toLowerCase().replace(/^the\s+/, '').replace(/[^a-z0-9À-￿]+/g, '');
  const knownSet = new Set(known.map(norm));
  seeds = seeds.slice(0, 15);
  if (lfm.user) {
    // Everything you've ever scrobbled counts as known too.
    try { const j = await lfmPublic('user.getTopArtists', { user: lfm.user, period: 'overall', limit: '1000' }); (j.topartists?.artist || []).forEach(a => knownSet.add(norm(a.name))); } catch {}
    if (seeds.length < 8) try { const j = await lfmPublic('user.getTopArtists', { user: lfm.user, period: '3month', limit: '15' }); (j.topartists?.artist || []).forEach(a => { if (!seeds.includes(a.name)) seeds.push(a.name); }); } catch {}
  }
  seeds.forEach(a => knownSet.add(norm(a)));
  const cand = new Map();
  const run = async (items, n, fn) => { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) await fn(items[i++]); })); };
  await run(seeds.slice(0, 15), 4, async (seed, rank = seeds.indexOf(seed)) => {
    try {
      const j = await lfmPublic('artist.getSimilar', { artist: seed, limit: '40' });
      for (const x of j.similarartists?.artist || []) {
        const k = norm(x.name); if (!k || knownSet.has(k)) continue;
        const w = (+x.match || 0) * (1 - rank / 30); // closer to your very top artists counts a bit more
        const c = cand.get(k) || { name: x.name, score: 0, seeds: [] };
        c.score += w; c.seeds.push({ seed, w }); cand.set(k, c);
      }
    } catch {}
  });
  // Artists similar to several of your favourites rank first; a little randomness keeps weeks different.
  const ranked = [...cand.values()].map(c => ({ ...c, score: c.score * (1 + 0.15 * (c.seeds.length - 1)) * (0.85 + Math.random() * 0.3) }))
    .sort((a, b) => b.score - a.score).slice(0, Math.ceil(want * 1.6));
  const out = [];
  await run(ranked, 5, async c => {
    try {
      const j = await lfmPublic('artist.getTopTracks', { artist: c.name, limit: '6' });
      const tops = (j.toptracks?.track || []).filter(t => t.name && !/\b(live|remix|demo|acoustic|edit)\b/i.test(t.name));
      if (!tops.length) return;
      const t = tops[Math.floor(Math.random() * Math.min(3, tops.length))];
      out.push({ artist: c.name, title: t.name, score: c.score, because: c.seeds.sort((a, b) => b.w - a.w).slice(0, 2).map(x => x.seed), listeners: +t.listeners || 0 });
    } catch {}
  });
  return out.sort((a, b) => b.score - a.score);
}
// Artist page: bio, listener/scrobble counts, your own scrobbles, tags, similar artists, top tracks.
async function lfmArtist(name) {
  const params = { artist: name, lang: 'en' }; if (lfm.user) params.username = lfm.user;
  const [info, top, sim] = await Promise.all([
    lfmPublic('artist.getInfo', params).catch(() => null),
    lfmPublic('artist.getTopTracks', { artist: name, limit: '15' }).catch(() => null),
    lfmPublic('artist.getSimilar', { artist: name, limit: '12' }).catch(() => null),
  ]);
  const a = info?.artist;
  return {
    url: a?.url || '', listeners: +a?.stats?.listeners || 0, playcount: +a?.stats?.playcount || 0, userplaycount: a?.stats?.userplaycount != null ? +a.stats.userplaycount : null,
    bio: (a?.bio?.content || a?.bio?.summary || '').slice(0, 4000), tags: (a?.tags?.tag || []).map(t => t.name).slice(0, 8),
    top: (top?.toptracks?.track || []).map(t => ({ title: t.name, listeners: +t.listeners || 0, playcount: +t.playcount || 0 })),
    similar: (sim?.similarartists?.artist || []).map(x => ({ name: x.name, match: +x.match || 0 })),
    user: lfm.user || '',
  };
}
function lfmDisconnect() { connectRun++; lfm.session = ''; lfm.user = ''; lfmSave(); lfmListener(lfmState()); }
function lfmSetOn(on) { lfm.on = !!on; lfmSave(); lfmListener(lfmState()); if (lfm.on) lfmNowPlaying(true); }
const lfmReady = () => lfm.on && lfm.session && lfm.key && lfm.secret;

function lfmNowPlaying(force) {
  const t = cur.track;
  if (!lfmReady() || !t || cur.paused || privateOn) return;
  if (!force && lfm.nowSent === t.uri) return;
  lfm.nowSent = t.uri;
  const p = { track: t.title, artist: t.artist };
  if (t.album) p.album = t.album;
  if (t.duration) p.duration = String(Math.round(t.duration / 1000));
  lfmCall('track.updateNowPlaying', p, true).catch(() => {});
}
async function lfmFlush() {
  if (!lfmReady() || !lfm.queue.length || lfm.flushing) return;
  lfm.flushing = true;
  try {
    while (lfm.queue.length) {
      const batch = lfm.queue.slice(0, 50), p = {};
      batch.forEach((s, i) => {
        p[`artist[${i}]`] = s.artist; p[`track[${i}]`] = s.track; p[`timestamp[${i}]`] = String(s.ts);
        if (s.album) p[`album[${i}]`] = s.album;
        if (s.duration) p[`duration[${i}]`] = String(s.duration);
      });
      try { await lfmCall('track.scrobble', p, true); }
      catch (e) {
        // 9 = bad session (access revoked): stop and ask to reconnect. Anything else: try again later.
        if (e.code === 9) { lfm.session = ''; lfm.user = ''; lfmSave(); lfmListener(lfmState()); }
        break;
      }
      lfm.queue.splice(0, batch.length); lfmSave();
    }
  } finally { lfm.flushing = false; }
}
// Last.fm's rule: a song counts once it's longer than 30 s and has played for half its length or 4 minutes.
function lfmTick() {
  const now = Date.now(), t = cur.track;
  if (t && !cur.paused && lfm.lastTick) lfm.listened += Math.min(now - lfm.lastTick, 15000);
  lfm.lastTick = now;
  if (!lfmReady() || !t || lfm.scrobbled === t.key || privateOn || t.private) return;
  const need = Math.min(240000, (t.duration || 0) / 2);
  if ((t.duration || 0) > 30000 && lfm.listened >= need) {
    lfm.scrobbled = t.key;
    lfm.queue.push({ artist: t.artist, track: t.title, album: t.album || '', duration: Math.round((t.duration || 0) / 1000), ts: Math.floor(t.firstAt / 1000) });
    lfmSave(); lfmFlush();
  }
}
setInterval(lfmTick, 5000).unref?.();
setInterval(() => lfmFlush(), 5 * 60000).unref?.();

/* ---------------- updates from the UI ---------------- */
/* ---------------- listening history (for Stats) ---------------- */
// One line per song you actually listened to (30 s or more, or most of a short song), kept only on this PC.
const HIST = 'history.jsonl';
let held = null; // a song that briefly vanished (nothing playing); resumes if it comes back
function commitPlay(t, ms, sync = false) {
  if (!t || !t.uri || t.private) return;
  const counts = ms >= 30000 || (t.duration && ms >= t.duration * 0.8 && ms >= 10000);
  if (!counts) return;
  const rec = { ts: Math.floor(t.firstAt / 1000), ms: Math.round(Math.min(ms, (t.duration || ms) + 5000)), uri: t.uri, title: t.title, artist: t.artist, artists: t.artists?.length ? t.artists : [t.artist],
    artistIds: t.artistIds || [], album: t.album, albumId: t.albumId || '', image: t.image, duration: t.duration || 0 };
  const line = JSON.stringify(rec) + '\n';
  try { sync ? fs.appendFileSync(file(HIST), line) : fs.appendFile(file(HIST), line, () => {}); } catch {}
  histListener([rec]);
}
// The window keeps the history in memory once it's been read, and is told about every new play.
let histListener = () => {};
function readHistory() {
  return new Promise(res => fs.readFile(file(HIST), 'utf8', (e, d) => {
    if (e) return res([]);
    const out = [];
    for (const l of d.split('\n')) { if (!l) continue; try { out.push(JSON.parse(l)); } catch {} }
    res(out);
  }));
}
function appendHistory(recs) { if (recs.length) { fs.appendFileSync(file(HIST), recs.map(r => JSON.stringify(r)).join('\n') + '\n'); histListener(recs); } }
function clearHistory() { try { fs.unlinkSync(file(HIST)); } catch {} try { fs.unlinkSync(file(SKIPS)); } catch {} histListener(null); }
// Skips: songs you pressed Next on early (before 30 s or half the song). Used by Stats.
const SKIPS = 'skips.jsonl';
function appendSkip(r) {
  if (!r || typeof r.uri !== 'string' || !/^spotify:track:/.test(r.uri) || privateOn) return;
  const rec = { ts: Math.floor(Date.now() / 1000), uri: r.uri, title: String(r.title || '').slice(0, 200), artist: String(r.artist || '').slice(0, 200), at: Math.round(+r.at || 0), ctx: /^spotify:[a-z]+:[A-Za-z0-9:]+$/.test(r.ctx || '') ? r.ctx : '' };
  try { fs.appendFile(file(SKIPS), JSON.stringify(rec) + '\n', () => {}); } catch {}
}
function readSkips() {
  return new Promise(res => fs.readFile(file(SKIPS), 'utf8', (e, d) => {
    if (e) return res([]);
    const out = []; for (const l of d.split('\n')) { if (!l) continue; try { out.push(JSON.parse(l)); } catch {} } res(out);
  }));
}
// Last.fm scrobble history → the same format (no Spotify IDs; artists are matched by name).
async function lfmRecent(page = 1) {
  if (!lfm.user) throw new Error('Connect Last.fm first (Settings → Connections).');
  const j = await lfmPublic('user.getRecentTracks', { user: lfm.user, limit: '200', page: String(page) });
  const rt = j.recenttracks || {}, attr = rt['@attr'] || {};
  const tracks = (rt.track || []).filter(t => t.date?.uts).map(t => ({
    ts: +t.date.uts, ms: 0, uri: '', title: t.name, artist: t.artist?.['#text'] || t.artist?.name || '', artists: [t.artist?.['#text'] || t.artist?.name || ''], artistIds: [],
    album: t.album?.['#text'] || '', albumId: '', image: (t.image || []).find(i => i.size === 'extralarge')?.['#text'] || '', duration: 0, src: 'lastfm',
  }));
  return { tracks, page: +attr.page || page, pages: +attr.totalPages || 1, total: +attr.total || tracks.length };
}

function update(n = {}) {
  lfmTick(); // count time up to now under the previous state
  const key = n.uri ? `${n.uri}` : '';
  // A song that blipped out (e.g. a moment of "nothing playing") and came straight back continues as the same play.
  if (held && n.uri) {
    if (held.track.uri === n.uri && (n.position || 0) > 5000 && Date.now() - held.at < 120000) {
      cur = { track: held.track, paused: true, at: n.position || 0, startedAt: Date.now() - (n.position || 0) };
      lfm.listened = held.listened; lfm.lastTick = Date.now();
    } else commitPlay(held.track, held.listened);
    held = null;
  }
  const sameTrack = cur.track && cur.track.uri === n.uri;
  if (cur.track && (!n.uri ? true : !sameTrack)) {
    if (!n.uri) held = { track: cur.track, listened: lfm.listened, at: Date.now() };
    else commitPlay(cur.track, lfm.listened);
  }
  // A replay of the same song after it finished (position jumps back near 0) counts as a new play.
  const replay = sameTrack && (n.position || 0) < 5000 && position() > Math.max(30000, (cur.track.duration || 0) - 15000);
  if (replay) commitPlay(cur.track, lfm.listened);
  if (!n.uri) cur = { track: null, paused: true, startedAt: 0, at: 0 };
  else {
    const track = sameTrack && !replay ? cur.track : {
      uri: n.uri, key: key + '|' + Date.now(), title: n.title || '', artist: n.artist || '', album: n.album || '',
      image: n.image || '', duration: n.duration || 0, firstAt: Date.now() - (n.position || 0),
      artistIds: Array.isArray(n.artistIds) ? n.artistIds.slice(0, 6) : [], albumId: n.albumId || '',
      artists: Array.isArray(n.artistNames) ? n.artistNames.slice(0, 6).map(String) : [],
      private: privateOn || /^spotify:episode:/.test(n.uri), // podcast episodes stay out of your song history and Last.fm
    };
    if (!sameTrack || replay) { lfm.listened = 0; lfm.lastTick = Date.now(); lfm.nowSent = ''; }
    cur = { track, paused: n.paused !== false, at: n.position || 0, startedAt: Date.now() - (n.position || 0) };
  }
  taskbarTick();
  discordUpdate();
  lfmNowPlaying(false);
}

function init(mainWindow, sendMedia, prefs = {}) {
  win = mainWindow; send = sendMedia;
  lfmLoad();
  configure(prefs);
  win.on('show', () => { lastButtons = ''; setButtons(); setProgress(); }); // Windows forgets the buttons when a window is re-shown
}
function configure(p = {}) {
  if ('taskbar' in p) { taskbarOn = p.taskbar !== false; lastButtons = ''; taskbarTick(); }
  if ('private' in p) {
    privateOn = !!p.private;
    if (privateOn && cur.track) cur.track.private = true; // the song playing now is kept out too
    discord.lastSent = ''; discordUpdate();
  }
  if ('discord' in p || 'discordAppId' in p) discordConfig({ on: p.discord ?? discord.on, appId: p.discordAppId ?? discord.appId });
}

// For the Stream Deck plugin (and anything else local): the current song, with a live position.
let extra = { volume: null, accent: '' };
function setExtra(e = {}) { const was = !!extra.liked; extra = { ...extra, ...e }; if (!!extra.liked !== was) setButtons(); }
function nowState() {
  const t = cur.track;
  return {
    ok: true, playing: !!t && !cur.paused, paused: !t || cur.paused, ...extra,
    track: t ? { uri: t.uri, title: t.title, artist: t.artist, album: t.album, image: t.image, duration: t.duration } : null,
    position: Math.round(position()), at: Date.now(),
  };
}

module.exports = {
  init, configure, update, setExtra, nowState,
  discordStatus: () => discord.status, onDiscord: f => { discordListener = f; },
  lastfm: { state: lfmState, similar: lfmSimilar, artistsLike: lfmArtistsLike, tagArtists: lfmTagArtists, discover: lfmDiscover, user: lfmUser, artist: lfmArtist, connect: lfmConnect, disconnect: lfmDisconnect, setOn: lfmSetOn, onChange: f => { lfmListener = f; } },
  history: { read: readHistory, append: appendHistory, clear: clearHistory, skip: appendSkip, skips: readSkips, onAdd: f => { histListener = f; }, lastfmPage: lfmRecent, tags: a => lfmPublic('artist.getTopTags', { artist: a }).then(j => (j.toptags?.tag || []).slice(0, 8).map(t => ({ name: t.name, count: +t.count || 0 }))) },
  shutdown() { try { lfmTick(); commitPlay(held?.track || cur.track, held ? held.listened : lfm.listened, true); held = null; } catch {}
    try { if (discord.sock) { frame(1, { cmd: 'SET_ACTIVITY', args: { pid: process.pid }, nonce: crypto.randomUUID() }); discord.sock.end(); } } catch {} },
};
