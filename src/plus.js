// Amplite 1.46: the small always-on parts of this update, kept apart from app.js.
//   Blocked songs and artists: never played in shuffle, radio, mixes or the playlist maker, and
//     skipped if anything else starts one.
//   Ratings: one to five stars on any song, kept on this PC.
//   Private listening: songs stay out of your history, Last.fm and Discord while it's on.
//   Saved queue: songs you queue come back after a restart, and the queue saves as a playlist.
//   Output picker and crossfade: which speakers or headphones the engine plays on, and how songs
//     run into each other.
//   Tempo and key: looked up when you ask for them, and remembered.
// The bigger pages (song history, top rated, smart playlists, import, concerts, listen together)
// are their own files and load only when opened.
import { pop, stagger, bump, menuGrow, calm, veil, djBlendIn } from './motion.js';

let C = null; // what app.js hands over (see initPlus)
const $ = (s, r = document) => r.querySelector(s);
const keyOf = s => String(s || '').toLowerCase().replace(/\s*[([].*?[)\]]/g, '').replace(/[^\p{L}\p{N}]+/gu, '');
const names = t => (t?.artists || []).map(a => a?.name).filter(Boolean);

/* ---------------- blocked songs and artists ---------------- */
const BL = { songs: {}, artists: {}, byName: new Map() };
function loadBlocks() {
  const b = C.store.get('blocked', null) || {};
  BL.songs = b.songs || {}; BL.artists = b.artists || {};
  BL.byName = new Map(Object.entries(BL.artists).map(([id, a]) => [keyOf(a.name), id]));
}
const saveBlocks = () => { C.store.set('blocked', { songs: BL.songs, artists: BL.artists }); BL.byName = new Map(Object.entries(BL.artists).map(([id, a]) => [keyOf(a.name), id])); C.onBlocks?.(); };
export function isBlocked(t) {
  if (!t) return false;
  if (typeof t === 'string') return !!BL.songs[t];
  if (BL.songs[t.uri] || (t.linked && BL.songs[t.linked])) return true;
  for (const a of t.artists || []) if ((a?.id && BL.artists[a.id]) || (a?.name && BL.byName.has(keyOf(a.name)))) return true;
  return false;
}
export const blockCount = () => Object.keys(BL.songs).length + Object.keys(BL.artists).length;
export function blockSong(t) {
  if (!t?.uri) return;
  BL.songs[t.uri] = { name: t.name || '', artist: names(t).join(', '), at: Date.now() }; saveBlocks();
  C.toast(`You won’t hear “${t.name}” again`, { label: 'Undo', run: () => { delete BL.songs[t.uri]; saveBlocks(); C.toast('Unblocked'); } });
  if (C.S.now?.uri === t.uri && !C.S.now.paused) C.skip();
}
export function blockArtist(a) {
  if (!a?.name) return;
  const id = a.id || 'name:' + keyOf(a.name);
  BL.artists[id] = { name: a.name, at: Date.now() }; saveBlocks();
  C.toast(`You won’t hear ${a.name} again`, { label: 'Undo', run: () => { delete BL.artists[id]; saveBlocks(); C.toast('Unblocked'); } });
  if (isBlocked(C.S.now) && !C.S.now.paused) C.skip();
}
export function unblock(kind, id) { if (kind === 'song') delete BL.songs[id]; else delete BL.artists[id]; saveBlocks(); }
export const blockMenu = t => {
  const out = [];
  if (t?.uri && /^spotify:track:/.test(t.uri)) out.push(BL.songs[t.uri]
    ? { icon: 'ban', label: 'Unblock this song', run: () => { unblock('song', t.uri); C.toast('Unblocked'); } }
    : { icon: 'ban', label: 'Don’t play this song', run: () => blockSong(t) });
  const a = t?.artists?.[0];
  if (a?.name) {
    const id = a.id && BL.artists[a.id] ? a.id : BL.byName.get(keyOf(a.name));
    out.push(id ? { icon: 'ban', label: `Unblock ${a.name}`, run: () => { unblock('artist', id); C.toast('Unblocked'); } }
      : { icon: 'ban', label: `Don’t play ${a.name}`, run: () => blockArtist(a) });
  }
  return out;
};
// Settings → General → Blocked: everything you've blocked, newest first, each with Unblock.
export function blocksHTML() {
  const rows = [...Object.entries(BL.artists).map(([id, a]) => ({ kind: 'artist', id, name: a.name, sub: 'Artist', at: a.at })),
    ...Object.entries(BL.songs).map(([id, s]) => ({ kind: 'song', id, name: s.name, sub: s.artist ? `Song · ${s.artist}` : 'Song', at: s.at }))].sort((x, y) => (y.at || 0) - (x.at || 0));
  if (!rows.length) return '<p class="muted small-note">Nothing blocked. Right-click a song and choose <b>Don’t play this song</b> or <b>Don’t play</b> its artist.</p>';
  return `<div class="blk-list">${rows.map(r => `<div class="blk-row" data-blk="${r.kind}:${C.esc(r.id)}">${C.svg(r.kind === 'artist' ? 'user' : 'music')}<div><b>${C.esc(r.name)}</b><small>${C.esc(r.sub)}</small></div><button class="btn ctl" data-unblock>Unblock</button></div>`).join('')}</div>`;
}
export function bindBlocks(box) {
  box.addEventListener('click', e => {
    const b = e.target.closest('[data-unblock]'); if (!b) return;
    const row = b.closest('[data-blk]'), [kind, ...rest] = row.dataset.blk.split(':');
    unblock(kind, rest.join(':'));
    const done = () => { box.innerHTML = blocksHTML(); };
    if (calm()) return done();
    row.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateX(24px)' }], { duration: 240, easing: 'ease-in' }).onfinish = done;
  });
}

/* ---------------- ratings ---------------- */
// uri -> [stars, name, artists, image, albumId, artistId, ratedAt]
let RT = null;
const ratings = () => RT ??= C.store.get('ratings', {}) || {};
export const ratingOf = uri => ratings()[uri]?.[0] || 0;
export function rate(t, stars) {
  if (!t?.uri) return;
  const r = ratings();
  if (!stars) delete r[t.uri];
  else r[t.uri] = [stars, t.name || '', names(t).join(', '), t.album?.image || '', t.album?.id || '', t.artists?.[0]?.id || '', Date.now()];
  C.store.set('ratings', r);
  C.onRating?.(t.uri, stars);
  if (stars && C.S.now?.uri === t.uri) setTimeout(() => pop($('#rateBtn')), calm() ? 0 : stars * 70 + 60); // the player's star fills last
}
export const rated = () => Object.entries(ratings()).map(([uri, v]) => ({ uri, stars: v[0], name: v[1], artist: v[2], image: v[3], albumId: v[4], artistId: v[5], at: v[6] }));
export const starsHTML = (n, cls = '') => `<span class="stars ${cls}" data-stars="${n}">${[1, 2, 3, 4, 5].map(i => `<button class="star-b${i <= n ? ' on' : ''}" data-star="${i}" title="${i} star${i > 1 ? 's' : ''}">${C.svg('star')}</button>`).join('')}</span>`;
// Five stars to pick from, next to whatever was clicked (or under the mouse).
export function rateMenu(e, t, anchor = null) {
  if (!t?.uri) return;
  let m = $('#rateMenu');
  if (!m) { m = document.createElement('div'); m.id = 'rateMenu'; m.className = 'popover rate-menu hidden'; document.body.append(m); bindRateMenu(m); }
  m._t = t;
  const cur = ratingOf(t.uri);
  m.innerHTML = `<div class="pop-title">Rate “${C.esc(t.name)}”</div>${starsHTML(cur, 'big')}${cur ? '<button class="menu-item" data-star="0">Clear rating</button>' : ''}`;
  m.classList.remove('hidden');
  const r = m.getBoundingClientRect(), a = anchor?.getBoundingClientRect();
  const x = a ? a.left + a.width / 2 - r.width / 2 : e.clientX, y = a ? a.top - r.height - 8 : e.clientY;
  m.style.left = Math.max(8, Math.min(x, innerWidth - r.width - 8)) + 'px';
  m.style.top = Math.max(8, Math.min(y < 8 && a ? a.bottom + 8 : y, innerHeight - r.height - 8)) + 'px';
  m._from = e;
  menuGrow(m, a ? a.left + a.width / 2 : e.clientX, a ? a.top : e.clientY);
  stagger(m.querySelectorAll('.star-b'), { dy: 8, step: 30, dur: 280 });
}
function bindRateMenu(m) {
  m.addEventListener('mouseover', e => { const b = e.target.closest('.star-b'); const box = b?.parentElement; if (!box) return; const n = +b.dataset.star; box.querySelectorAll('.star-b').forEach((x, i) => x.classList.toggle('hov', i < n)); });
  m.addEventListener('mouseleave', () => m.querySelectorAll('.star-b').forEach(x => x.classList.remove('hov')));
  m.addEventListener('click', e => {
    const b = e.target.closest('[data-star]'); if (!b) return;
    const n = +b.dataset.star, t = m._t; rate(t, n);
    // the stars light up one after another, up to your rating
    m.querySelectorAll('.star-b').forEach((x, i) => { x.classList.remove('on'); if (i < n) setTimeout(() => { x.classList.add('on'); pop(x); }, calm() ? 0 : i * 70); });
    setTimeout(() => m.classList.add('hidden'), n ? (calm() ? 260 : n * 70 + 260) : 0);
    C.toast(n ? `Rated ${'★'.repeat(n)}` : 'Rating cleared');
  });
  ['click', 'blur', 'resize'].forEach(ev => window.addEventListener(ev, x => { if (x !== m._from && !m.contains(x.target)) m.classList.add('hidden'); }));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') m.classList.add('hidden'); }, true);
}
// The star in the player bar: filled with how many stars the song has.
export function paintRateBtn() {
  const b = $('#rateBtn'); if (!b) return;
  const n = C.S.now, r = n?.uri ? ratingOf(n.uri) : 0;
  b.classList.toggle('on', !!r); b.hidden = !n?.uri || !/^spotify:track:/.test(n.uri);
  b.querySelector('b').textContent = r || '';
  b.title = r ? `Rated ${r} star${r > 1 ? 's' : ''} (Alt+1 to 5)` : 'Rate this song (Alt+1 to 5)';
  paintOutBtn(); // the output button shows only while Amplite's own engine plays
}

/* ---------------- private listening ---------------- */
export const isPrivate = () => !!C.CFG.ui.private;
export function applyPrivate(say) {
  const on = isPrivate();
  document.documentElement.classList.toggle('private', on);
  if (C.IS_APP) window.amplite.setPrefs({ private: on });
  const m = $('#privMenuBtn'); if (m) { m.classList.toggle('on', on); m.querySelector('span').textContent = on ? 'Private listening: on' : 'Private listening'; }
  if (say) { C.toast(on ? 'Private listening is on. What you play stays out of your history, Last.fm and Discord.' : 'Private listening is off'); bump($('#privPill')); veil($('.player'), on); }
}

/* ---------------- saved queue ---------------- */
// Spotify forgets the queue when the player restarts and lets apps only add to it, so Amplite keeps
// its own list of the songs you queued, drops each one as it plays, and adds what's left again.
const Q = { mine: null, restored: false, offered: false };
const mine = () => Q.mine ??= (C.store.get('savedQueue', null)?.items || []).filter(x => x?.uri);
const saveQ = () => C.store.set('savedQueue', { items: mine().slice(0, 100), at: Date.now() });
export function noteQueued(tracks) {
  for (const t of tracks) if (t?.uri) mine().push({ uri: t.uri, name: t.name || '' });
  if (mine().length > 100) mine().splice(0, mine().length - 100);
  saveQ();
  clearTimeout(Q.fadeT); Q.fadeT = setTimeout(() => { if (C.S.now && C.useEngine()) fadeForNext(C.S.now); }, 500); // what comes next has changed
}
function queueSongPlayed(uri) {
  const q = mine(), i = q.findIndex(x => x.uri === uri);
  if (i >= 0) { q.splice(0, i + 1); saveQ(); }
}
// After a restart: the songs that were still waiting go back into Spotify's queue.
export async function restoreQueue({ ask = false } = {}) {
  const q = mine(); if (Q.restored || !q.length) return;
  const at = C.store.get('savedQueue', null)?.at || 0;
  if (Date.now() - at > 14 * 864e5) { Q.mine = []; saveQ(); return; }
  Q.restored = true;
  const go = async () => {
    await C.sleep(1500);
    const cur = await C.api('/me/player/queue', { bg: true }).catch(() => null);
    // Queued songs come first in Spotify's answer, then the rest of the playlist. A song further down that is
    // only there because the playlist has it too isn't queued.
    const there = new Set((cur?.queue || []).slice(0, q.length).map(t => t?.uri));
    let n = 0;
    for (const x of q.slice(0, 50)) {
      if (there.has(x.uri) || x.uri === C.S.now?.uri) continue;
      try { await C.api('/me/player/queue', { method: 'POST', query: { uri: x.uri } }); n++; } catch { break; }
    }
    if (n) { C.toast(`Your queue is back: ${n} song${n > 1 ? 's' : ''}`); C.queueDrop?.($('#queueBtn'), n); C.onQueue?.(); }
  };
  if (!ask) return go();
  C.toast(`You had ${q.length} song${q.length > 1 ? 's' : ''} queued last time`, { label: 'Add them back', run: go }, 12000);
}
// The queue panel's "Save as playlist": what's playing and everything after it.
export async function saveQueueAsPlaylist() {
  const d = await C.api('/me/player/queue').catch(() => null);
  const uris = [d?.currently_playing, ...(d?.queue || [])].filter(t => t?.uri && /^spotify:track:/.test(t.uri)).map(t => t.uri);
  const seen = new Set(), list = uris.filter(u => !seen.has(u) && seen.add(u));
  if (!list.length) return C.toast('There’s nothing in the queue to save.');
  const name = `Queue · ${new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`;
  try {
    const pl = await C.api('/me/playlists', { method: 'POST', body: { name, public: false, description: 'Saved from the queue in Amplite.' } });
    await C.addToPlaylist(pl.id, list);
    await C.refreshPlaylists?.();
    C.toast(`Saved ${list.length} songs as “${name}”`, { label: 'Open', run: () => C.navigate('playlist', pl.id) });
  } catch (e) { C.toast(e.status === 403 ? 'Amplite needs permission to make playlists. Log out and in again.' : `Couldn’t save the queue (${e.message}).`); }
}

/* ---------------- crossfade, Auto DJ and output ---------------- */
let fadeNow = -1, fadeKey = '', held = false;
export const fadeSecs = () => (fadeNow > 0 ? fadeNow : 0);
function setFade(v, dj = null) {
  if (!C.IS_APP) return;
  const k = v + '|' + (dj ? `${dj.uri} ${dj.rate.toFixed(4)} ${dj.bpm.toFixed(2)} ${dj.swap ? 1 : 0}` : '');
  if (k === fadeKey) return;
  fadeKey = k; fadeNow = v; window.amplite.engineFade(v, dj);
}
export const djOn = () => !!C.CFG.audio.dj;
export function applyAudioPlus() {
  if (!C.IS_APP) return;
  if (held) setFade(0); else if (!djOn()) { DJ.plan = null; setFade(+C.CFG.audio.fade || 0); } else if (C.S.now && C.useEngine()) fadeForNext(C.S.now); else setFade(0);
  window.amplite.engineDevice(C.CFG.audio.device || '');
  paintOutBtn();
}
// Songs on the same album are meant to run into each other, so they don't fade (when that's on).
export function holdFade(on) {
  if (on === held) return;
  held = on;
  if (on) setFade(0); else if (C.S.now && C.useEngine()) fadeForNext(C.S.now); else setFade(djOn() ? 0 : +C.CFG.audio.fade || 0);
}
const idOf = uri => (String(uri || '').match(/^spotify:track:([A-Za-z0-9]{22})$/) || [])[1] || '';
// Auto DJ: how two songs should blend, from their tempo and key. Close tempos (the next song's, or half or
// double it, within 6%) are matched by playing the ending song a little faster or slower, and their beats
// are lined up; keys that sit next to each other on the Camelot wheel get the longest blend. Songs that
// don't fit get a short one. Either way the bass swaps over in the middle.
export const DJ_LEN = { short: 8, normal: 10, long: 12 };
export function keysMix(fa, fb) {
  if (!(fa?.[1] >= 0) || !(fb?.[1] >= 0)) return null;
  const a = camelot(fa[1], fa[2]), b = camelot(fb[1], fb[2]);
  const na = parseInt(a, 10), nb = parseInt(b, 10);
  if (na === nb) return true;
  const d = Math.abs(na - nb);
  return a.slice(-1) === b.slice(-1) && (d === 1 || d === 11);
}
export function djPlan(fa, fb, len = DJ_LEN[C?.CFG?.audio?.djLen] || 10) {
  const a = fa?.[0] || 0, b = fb?.[0] || 0;
  let rate = 1, bpm = 0, tempo = false;
  if (a > 0 && b > 0) {
    let best = null;
    for (const m of [1, 2, 0.5]) { const r = b * m / a; if (!best || Math.abs(r - 1) < Math.abs(best.r - 1)) best = { r, m }; }
    if (Math.abs(best.r - 1) <= 0.06) { tempo = true; rate = best.r; bpm = b * Math.max(1, best.m); }
  }
  const keys = keysMix(fa, fb);
  const secs = tempo ? (keys === false ? Math.max(8, Math.round(len * 0.75)) : len) : a && b ? 4 : 6;
  return { secs, rate: Math.round(rate * 1e4) / 1e4, bpm: Math.round(bpm * 100) / 100, tempo, keys, a, b };
}
export const DJ = { plan: null, blend: null }; // plan: the blend coming up; blend: the one playing now (the first seconds of a song)
async function fadeForNext(n) {
  if (held) return setFade(0);
  if (!djOn()) {
    DJ.plan = null;
    const secs = +C.CFG.audio.fade || 0;
    if (!secs || !C.CFG.audio.fadeAlbum || !n?.album?.id) return setFade(secs);
    const d = await C.api('/me/player/queue', { bg: true }).catch(() => null);
    if (C.S.now?.uri !== n.uri || held || djOn()) return;
    const nx = (d?.queue || []).find(t => t && t.uri !== n.uri);
    return setFade(nx?.album?.id && nx.album.id === n.album.id ? 0 : secs);
  }
  // Auto DJ: plan the blend into what comes next.
  if (!idOf(n?.uri)) { DJ.plan = null; paintDj(); return setFade(0); } // podcasts and local files run straight on
  const d = await C.api('/me/player/queue', { bg: true }).catch(() => null);
  if (C.S.now?.uri !== n.uri || held || !djOn()) return;
  const nx = (d?.queue || []).find(t => t && t.uri !== n.uri);
  if (!nx || !idOf(nx.uri)) { DJ.plan = null; paintDj(); return setFade(0); }
  if (C.CFG.audio.fadeAlbum && nx.album?.id && nx.album.id === n.album?.id) { DJ.plan = { same: true, from: n, to: nx }; paintDj(); return setFade(0); }
  const f = await features([idOf(n.uri), idOf(nx.uri)]).catch(() => ({}));
  if (C.S.now?.uri !== n.uri || held || !djOn()) return;
  const p = djPlan(f[idOf(n.uri)], f[idOf(nx.uri)]);
  DJ.plan = { ...p, from: n, to: nx, fa: f[idOf(n.uri)], fb: f[idOf(nx.uri)] };
  paintDj();
  setFade(p.secs, { uri: n.uri, rate: p.rate, bpm: p.bpm, swap: true });
}
// What's next can change while a song plays (shuffle, your phone, the queue): look once more shortly before the fade.
export function nearEnd(n, left) {
  if (djOn()) paintDjMeter(left);
  const secs = djOn() ? (DJ.plan?.secs || DJ_LEN.long) : +C.CFG.audio.fade || 0;
  if (!secs || (!djOn() && !C.CFG.audio.fadeAlbum) || n.paused || left > secs * 1000 + 14000 || left < secs * 1000 + 2500 || Q.looked === n.uri || !C.useEngine()) return;
  Q.looked = n.uri; fadeForNext(n);
}
// The Auto DJ card in the queue panel: the two songs, their tempo and key, and the blend between them.
export function djCardHTML() {
  const { esc, svg } = C;
  if (!djOn()) return `<div class="dj-card off"><span class="dj-ic">${svg('tempo')}</span><span class="dj-say"><b>Auto DJ</b><small>Blend each song into the next at the same tempo, with the beats lined up</small></span><button class="pill-btn ghost" data-dj-toggle>Turn on</button></div>`;
  if (!C.useEngine()) return `<div class="dj-card"><span class="dj-ic">${svg('tempo')}</span><span class="dj-say"><b>Auto DJ is on</b><small>It works with Amplite’s own audio engine. Right now the music plays through Spotify, so songs change over as usual.</small></span><button class="pill-btn ghost" data-dj-toggle>Turn off</button></div>`;
  const p = DJ.blend || DJ.plan;
  if (!p) return `<div class="dj-card"><span class="dj-ic">${svg('tempo')}</span><span class="dj-say"><b>Auto DJ is on</b><small>${C.S.now?.uri ? 'Waiting to see what plays next.' : 'Play something and each song blends into the next.'}</small></span><button class="pill-btn ghost" data-dj-toggle>Turn off</button></div>`;
  if (p.same) return `<div class="dj-card"><span class="dj-ic">${svg('tempo')}</span><span class="dj-say"><b>Auto DJ</b><small>The next song is from the same album, so it runs straight on.</small></span><button class="pill-btn ghost" data-dj-toggle>Turn off</button></div>`;
  const side = (t, f, tail) => `<div class="dj-deck${tail ? ' out' : ' in'}"><b>${esc(t?.name || '')}</b><small>${esc(tempoLabel(f) || 'Tempo not known')}</small></div>`;
  const pct = p.tempo && Math.abs(p.rate - 1) > 0.001 ? ` (${p.rate > 1 ? '+' : '−'}${Math.abs((p.rate - 1) * 100).toFixed(1)}%)` : '';
  const how = p.tempo ? `Same tempo${pct}, beats lined up` : p.a && p.b ? 'Tempos too far apart to match: a short blend' : 'Tempo not known: a plain blend';
  const keys = p.keys === true ? ' · keys mix' : p.keys === false ? ' · keys clash, so a shorter blend' : '';
  return `<div class="dj-card on${DJ.blend ? ' mixing' : ''}"><div class="dj-top"><span class="dj-ic">${svg('tempo')}</span><b>${DJ.blend ? 'Blending now' : 'Auto DJ · next blend'}</b><span class="dj-len">${p.secs} s</span><button class="pill-btn ghost" data-dj-toggle>Turn off</button></div>
    <div class="dj-decks">${side(p.from, p.fa, true)}<div class="dj-x" aria-hidden="true"><i class="a"></i><i class="b"></i></div>${side(p.to, p.fb)}</div>
    <p class="dj-how">${esc(how + keys)}</p></div>`;
}
function paintDj() { const c = $('#drawerBody .dj-card'); if (!c) return; c.outerHTML = djCardHTML(); }
// The engine blends as the next song starts, so the blend is heard over that song's first seconds: while it
// plays, the card shows the two songs with the crossfader moving across, like a DJ's.
function paintDjMeter(left) {
  const n = C.S.now, b = DJ.blend;
  if (!b) return;
  if (b.to.uri !== n?.uri) { DJ.blend = null; return paintDj(); }
  const t = Math.max(0, Math.min(1, (n.duration - left) / (b.secs * 1000)));
  if (t >= 1) { DJ.blend = null; return paintDj(); }
  const c = $('#drawerBody .dj-card.on'); if (!c) return;
  const was = c.classList.contains('mixing');
  c.style.setProperty('--t', t.toFixed(3));
  c.classList.toggle('mixing', t > 0 && t < 1);
  if (!was && t > 0 && t < 1) djBlendIn(c);
}
export function toggleDj() {
  C.setK('audio.dj', !djOn());
  if (djOn() && !C.store.get('djTold')) { C.store.set('djTold', 1); C.toast(C.useEngine() ? 'Auto DJ on: each song blends into the next at the same tempo' : 'Auto DJ on. It blends songs when Amplite’s own audio engine is playing.'); }
}
// DJ order: a list arranged so each song leads into the next, by key (neighbours on the Camelot wheel)
// and tempo (small steps), starting from the first song. Songs with no tempo or key go at the end.
export function djOrder(tracks) {
  const known = [], rest = [];
  for (const t of tracks) { const f = featureOf(t.id); (f && f[0] > 0 ? known : rest).push([t, f]); }
  if (known.length < 3) return [...tracks];
  const cost = (fa, fb) => {
    const r = djPlan(fa, fb, 10);
    let c = r.tempo ? Math.abs(r.rate - 1) * 40 : 6 + Math.min(4, Math.abs(Math.log2(fb[0] / fa[0])) * 6);
    if (r.keys === false) c += 2.5; else if (r.keys === null) c += 1;
    return c + (fb[0] < fa[0] ? 0.3 : 0); // gently rising tempo
  };
  const out = [known.shift()];
  while (known.length) {
    const last = out.at(-1)[1];
    let bi = 0, bc = Infinity;
    for (let i = 0; i < known.length; i++) { const c = cost(last, known[i][1]); if (c < bc) { bc = c; bi = i; } }
    out.push(known.splice(bi, 1)[0]);
  }
  return [...out, ...rest].map(x => x[0]);
}
export function paintOutBtn() {
  const b = $('#outBtn'); if (!b) return;
  const on = C.useEngine();
  b.hidden = !on;
  const dev = C.CFG.audio.device || '';
  b.classList.toggle('on', !!dev);
  b.title = dev ? `Playing on ${dev}` : 'Choose speakers or headphones';
}
export async function outMenu(e) {
  const b = $('#outBtn');
  let m = $('#outMenu');
  if (!m) {
    m = document.createElement('div'); m.id = 'outMenu'; m.className = 'popover out-menu hidden'; document.body.append(m);
    m.addEventListener('click', ev => {
      const it = ev.target.closest('[data-out]'); if (!it) return;
      const name = it.dataset.out;
      m.querySelectorAll('[data-out]').forEach(x => x.classList.toggle('on', x === it));
      pop(it.querySelector('.ic'));
      C.setK('audio.device', name);
      setTimeout(() => m.classList.add('hidden'), 220);
      C.toast(name ? `Playing on ${name}` : 'Playing on Windows’ default output');
    });
    ['click', 'blur', 'resize'].forEach(ev => window.addEventListener(ev, x => { if (x !== m._from && !m.contains(x.target)) m.classList.add('hidden'); }));
  }
  m._from = e;
  if (!m.classList.contains('hidden')) { m.classList.add('hidden'); return; }
  m.innerHTML = '<div class="pop-title">Play on</div><div class="loading small"><span></span><span></span><span></span></div>';
  const place = () => { const r = m.getBoundingClientRect(), a = b.getBoundingClientRect(); m.style.left = Math.max(8, Math.min(a.right - r.width, innerWidth - r.width - 8)) + 'px'; m.style.top = Math.max(8, a.top - r.height - 8) + 'px'; };
  m.classList.remove('hidden'); place();
  const r = await window.amplite.engineDevices().catch(() => null);
  const cur = C.CFG.audio.device || '', list = r?.devices || [];
  const row = (name, label, sub) => `<button class="menu-item out-row${name === cur ? ' on' : ''}" data-out="${C.esc(name)}">${C.svg(/headphone|headset|earbud|earphone|airpods|buds|hands-free|bluetooth|wh-1000|xm[345]\b/i.test(label) ? 'output' : 'volume')}<span><b>${C.esc(label)}</b>${sub ? `<small>${C.esc(sub)}</small>` : ''}</span>${C.svg('check')}</button>`;
  m.innerHTML = `<div class="pop-title">Play on</div>${row('', 'Windows default', r?.def ? `Now: ${r.def}` : '')}${list.map(n => row(n, n, n === r?.def ? 'Windows default' : '')).join('')}`
    + (cur && !list.includes(cur) ? row(cur, cur, 'Not connected: playing on the default for now') : '')
    + (!r?.ok ? '<p class="muted small-note">Couldn’t list the outputs just now.</p>' : '');
  place(); menuGrow(m, b.getBoundingClientRect().left + 14, b.getBoundingClientRect().top);
  stagger(m.querySelectorAll('.out-row'), { dy: 8, step: 30, dur: 260 });
}

/* ---------------- tempo and key ---------------- */
// id -> "bpm,key,mode" (key -1 = not known). Spotify's own numbers when your app may still read
// them; otherwise ReccoBeats, which knows most songs on Spotify.
let TK = null;
const tk = () => TK ??= C.store.get('tempo', {}) || {};
let saveTkT = 0;
const saveTk = () => { clearTimeout(saveTkT); saveTkT = setTimeout(() => { const o = tk(), k = Object.keys(o); if (k.length > 40000) k.slice(0, k.length - 40000).forEach(x => delete o[x]); C.store.set('tempo', o); }, 800); };
const NOTES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
const CAM_MAJ = [8, 3, 10, 5, 12, 7, 2, 9, 4, 11, 6, 1], CAM_MIN = [5, 12, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10];
export function keyName(k, mode) { if (!(k >= 0)) return ''; return `${NOTES[k]} ${mode ? 'major' : 'minor'}`; }
export function camelot(k, mode) { if (!(k >= 0)) return ''; return (mode ? CAM_MAJ[k] : CAM_MIN[k]) + (mode ? 'B' : 'A'); }
// For sorting by key: Camelot wheel order, so neighbours mix well.
export const keySort = f => f && f[1] >= 0 ? (f[2] ? CAM_MAJ[f[1]] : CAM_MIN[f[1]]) * 2 + (f[2] ? 1 : 0) : 999;
export function featureOf(id) { const v = tk()[id]; if (!v) return null; const [b, k, m] = v.split(',').map(Number); return [b, k, m]; }
const TKQ = { busy: null };
export async function features(ids) {
  const want = [...new Set(ids.filter(id => id && !tk()[id]))];
  if (want.length) {
    while (TKQ.busy) await TKQ.busy;
    let done; TKQ.busy = new Promise(r => { done = r; });
    try {
      let left = want.filter(id => !tk()[id]);
      if (!C.store.get('spotifyFeaturesOff', false) && left.length) {
        for (let i = 0; i < left.length; i += 100) {
          try {
            const d = await C.api('/audio-features', { bg: true, query: { ids: left.slice(i, i + 100).join(',') } });
            for (const f of d?.audio_features || []) if (f?.id && Number.isFinite(f.tempo)) tk()[f.id] = `${Math.round(f.tempo)},${f.key},${f.mode}`;
          } catch (e) { if (e.status === 403 || e.status === 404) { C.store.set('spotifyFeaturesOff', true); break; } }
        }
        left = left.filter(id => !tk()[id]);
      }
      for (let i = 0; i < left.length && C.IS_APP; i += 200) {
        const r = await window.amplite.extras('tempo', { ids: left.slice(i, i + 200) }).catch(() => null);
        if (!r?.ok) break;
        for (const [id, f] of Object.entries(r.features || {})) tk()[id] = f.join(',');
      }
      // Songs no one knows are remembered too, so they aren't asked about again.
      for (const id of want) tk()[id] ??= '0,-1,1';
      saveTk();
    } finally { TKQ.busy = null; done(); }
  }
  return Object.fromEntries(ids.map(id => [id, featureOf(id)]));
}
export const tempoLabel = f => !f || !f[0] ? '' : `${f[0]} BPM${f[1] >= 0 ? ` · ${camelot(f[1], f[2])}` : ''}`;

/* ---------------- lyrics translation ---------------- */
const TRC = new Map();
export const transTarget = () => (C.CFG.ui.transTo || navigator.language || 'en').split('-')[0];
export async function translateLines(id, lines) {
  const to = transTarget(), k = id + '|' + to;
  if (TRC.has(k)) return TRC.get(k);
  const r = await window.amplite.extras('translate', { lines, to }).catch(e => ({ ok: false, error: e.message }));
  if (r?.ok) { TRC.set(k, r); if (TRC.size > 12) TRC.delete(TRC.keys().next().value); }
  return r;
}

/* ---------------- each new song ---------------- */
const SK = { times: [], allow: '' };
export function allowOnce(uri) { SK.allow = uri; }
export function onSong(n) {
  paintRateBtn();
  if (!n?.uri || n.source === 'saved') return;
  queueSongPlayed(n.uri); Q.looked = '';
  const p = DJ.plan;
  DJ.blend = djOn() && p && !p.same && p.to?.uri === n.uri && fadeNow > 0 && Date.now() - Math.max(C.S.userSkipAt || 0, C.S.actAt || 0) > 4000 ? { ...p, at: Date.now() } : null;
  if (C.useEngine()) fadeForNext(n);
  // A blocked song that started anyway (from a playlist, an album, Spotify's own autoplay): skip it.
  if (isBlocked(n) && SK.allow !== n.uri && !n.paused) {
    const now = Date.now(); SK.times = SK.times.filter(t => now - t < 30000);
    if (SK.times.length >= 6) return; // everything here is blocked: don't skip forever
    SK.times.push(now);
    C.skip(); C.toast(`Skipped “${n.name}”, which you blocked`, { label: 'Unblock', run: () => { if (BL.songs[n.uri]) unblock('song', n.uri); for (const a of n.artists || []) { const id = a.id && BL.artists[a.id] ? a.id : BL.byName.get(keyOf(a.name)); if (id) unblock('artist', id); } C.toast('Unblocked'); } });
  }
}

export function initPlus(ctx) {
  C = ctx;
  loadBlocks();
  applyPrivate(false);
  applyAudioPlus();
}
export const plusState = { Q, BL, SK };
