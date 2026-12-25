import { playPause, slideArt } from './motion.js';
// Looks: whole-app redesigns. Each look restyles everything (type, shapes, sidebar, player, cards; see
// looks.css), comes with its own color palettes, and puts a signature section at the top of Home.
// "stock" is Amplite's own look, where the regular themes apply.

const G = 'https://fonts.googleapis.com/css2?display=swap&family=';

// Palette: bg, panel (sidebar/cards), text, accent (a), second color (b). Everything else is derived.
const P = (name, bg, panel, text, a, b, extra = {}) => ({ name, v: { bg, panel, text, accent: a, a2: b, ...extra } });

export const LOOKS = [
  { id: 'stock', name: 'Amplite', blurb: 'The classic look. Works with every theme.' },
  { id: 'nocturne', name: 'Nocturne', blurb: 'Dark and calm, glowing with the album’s colors.', fonts: 'Manrope:wght@500;600;700;800&family=Inter:wght@400;500;600', ui: 'Inter', display: 'Manrope',
    palettes: [P('Lilac', '#07080c', '#0f1118', '#eef0f6', '#c9bbff', '#f6a6c8'), P('Ember', '#0c0807', '#16100e', '#f6eee9', '#ff9a62', '#ffd27a'), P('Glacier', '#060a0e', '#0d141b', '#eaf3f8', '#7fd4ff', '#a5ffde'), P('Rose', '#0d0709', '#170e12', '#f8eef1', '#ff7aa8', '#c9bbff')] },
  { id: 'mosaic', name: 'Mosaic', blurb: 'Dark tiles, each tinted by its music.', fonts: 'Sora:wght@500;600;700;800&family=Inter:wght@400;500;600;700', ui: 'Inter', display: 'Sora',
    palettes: [P('Lime', '#0c0c0f', '#18181d', '#f2f2f5', '#d4ff5c', '#f6a6c8'), P('Coral', '#0d0b0b', '#1b1717', '#f5f0ef', '#ff7a59', '#7ee0d2'), P('Ice', '#0a0c10', '#161a21', '#eef3f9', '#7cc4ff', '#d4ff5c'), P('Mono', '#0c0c0c', '#181818', '#f2f2f2', '#ffffff', '#9a9a9a')] },
  { id: 'spotlight', name: 'Spotlight', blurb: 'Cinematic. The album art fills the screen.', fonts: 'Syne:wght@600;700;800&family=Inter:wght@400;500;600;700', ui: 'Inter', display: 'Syne',
    palettes: [P('Ember', '#120708', '#1d0e10', '#ffffff', '#ff8a63', '#ffd2b8'), P('Ocean', '#06111a', '#0d1c28', '#ffffff', '#5ccfff', '#a5ffde'), P('Violet', '#0e0816', '#1a1026', '#ffffff', '#b388ff', '#ff8ad8'), P('Silver', '#0d0d0f', '#18181b', '#ffffff', '#e4e4e7', '#a1a1aa')] },
  { id: 'wall', name: 'Wall', blurb: 'A wall of your album covers. The one playing lights up.', fonts: 'Archivo:wght@400;500;600;700;800;900', ui: 'Archivo', display: 'Archivo',
    palettes: [P('Gold', '#08080a', '#111115', '#ffffff', '#ffd166', '#ff8a5c'), P('Ice', '#07090c', '#0f1318', '#ffffff', '#7cc4ff', '#c9bbff'), P('Rose', '#0b0809', '#161013', '#ffffff', '#ff7aa8', '#ffd166'), P('Lime', '#08090a', '#111312', '#ffffff', '#d4ff5c', '#7ee0d2')] },
  { id: 'rewind', name: 'Rewind', blurb: 'Your day on a timeline: what you played, now, and next.', fonts: 'Manrope:wght@500;600;700;800', ui: 'Manrope', display: 'Manrope',
    palettes: [P('Dusk', '#0d1220', '#151c2e', '#e8ecf7', '#8fb8ff', '#c9bbff'), P('Daybreak', '#f3f5fa', '#ffffff', '#111827', '#3b6ef5', '#f59e0b'), P('Plum', '#150d1c', '#1f1428', '#f3ecf8', '#d7a6ff', '#ffb38a'), P('Graphite', '#111214', '#1b1c1f', '#ececec', '#f5c451', '#8fb8ff')] },
  { id: 'vinyl', name: 'Vinyl', blurb: 'A turntable. Your song spins on a record, and the arm drops when you press play.', fonts: 'Fraunces:opsz,wght@9..144,500;9..144,700;9..144,800&family=Inter:wght@400;500;600;700', ui: 'Inter', display: 'Fraunces',
    palettes: [P('Walnut', '#14100d', '#1e1814', '#f4ebe0', '#e8a65d', '#c7d6a0'), P('Cream', '#f1ebe1', '#faf6ef', '#2a2119', '#b4532a', '#3f6b5b'), P('Smoke', '#101113', '#1a1b1e', '#ececec', '#d8d8d8', '#e8a65d'), P('Oxblood', '#170a0b', '#221012', '#f7e9e6', '#ff8f73', '#f2c879')] },
  { id: 'halo', name: 'Halo', blurb: 'Clean and bright. Your song sits in a ring of light that fills as it plays.', fonts: 'Outfit:wght@300;400;500;600;700', ui: 'Outfit', display: 'Outfit',
    palettes: [P('Cloud', '#eef1f6', '#ffffff', '#151a24', '#5b6cff', '#ff7ab6'), P('Sand', '#f3efe8', '#fffdf9', '#221d16', '#e07a3f', '#3aa58f'), P('Mint', '#ebf4f0', '#ffffff', '#122019', '#14a37a', '#6f7dff'), P('Ink', '#0d0f14', '#161922', '#eef1f7', '#8ea2ff', '#ff8fc3')] },
  { id: 'glass', name: 'Liquid Glass', blurb: 'Clear glass that bends the album art and everything that scrolls under it.', fonts: 'Inter+Tight:wght@500;600;700&family=Inter:wght@400;500;600;700', ui: 'Inter', display: '"Inter Tight"',
    palettes: [P('Clear', '#07090f', '#141824', '#f7f9ff', '#ffffff', '#9fdcff'), P('Frost', '#dfe5ef', '#f7f9fc', '#0d1220', '#1f6fff', '#ff4f9a', { veil: '62%' }), P('Aurora', '#050b0d', '#10191d', '#eefbf7', '#7dffc8', '#9fb6ff'), P('Rose', '#10080c', '#1c1117', '#fff3f7', '#ffa3c7', '#ffd38a')] },
];
export const lookById = id => LOOKS.find(l => l.id === id) || LOOKS[0];
export const fontsUrl = l => (l.fonts ? G + l.fonts : '');

// Listening numbers the signature sections use, from your play history (newest last).
export function lookStats(items) {
  const now = Date.now() / 1000, d30 = now - 30 * 86400, MS = r => r.ms || r.duration || 210000;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const t0 = today.getTime() / 1000 - 6 * 86400, weekDays = Array(7).fill(0);
  const arts = new Map(), songs = new Map(), days = new Set();
  let week = 0, month = 0, night = 0;
  for (let i = items.length - 1; i >= 0; i--) {
    const r = items[i]; if (!r?.ts) continue;
    if (r.ts < d30 - 400 * 86400) break;
    const day = new Date(r.ts * 1000); days.add(day.toDateString());
    if (r.ts < d30) continue;
    const ms = MS(r); month += ms;
    if (r.ts >= t0) { week += ms; weekDays[Math.min(6, Math.floor((r.ts - t0) / 86400))] += ms; }
    const h = day.getHours(); if (h >= 22 || h < 4) night += ms;
    const an = (r.artists?.[0] || r.artist || '').trim(); if (!an) continue;
    const ak = an.toLowerCase(), A = arts.get(ak) || arts.set(ak, { name: an, id: r.artistIds?.[0] || '', ms: 0, n: 0 }).get(ak);
    A.ms += ms; A.n++; if (!A.id && r.artistIds?.[0]) A.id = r.artistIds[0];
    const sk = ak + '|' + (r.title || '').toLowerCase(), S = songs.get(sk) || songs.set(sk, { title: r.title, artist: an, uri: r.uri || '', album: r.album || '', n: 0 }).get(sk);
    S.n++; if (!S.uri && r.uri) S.uri = r.uri; if (!S.album && r.album) S.album = r.album;
  }
  let streak = 0; for (let t = new Date(); days.has(t.toDateString()); t.setDate(t.getDate() - 1)) streak++;
  const topArtists = [...arts.values()].sort((a, b) => b.ms - a.ms), topSongs = [...songs.values()].sort((a, b) => b.n - a.n);
  const dayNames = Array.from({ length: 7 }, (_, i) => new Date(t0 * 1000 + i * 86400000).toLocaleDateString([], { weekday: 'narrow' }));
  return { weekMin: Math.round(week / 60000), weekDays: weekDays.map(m => Math.round(m / 60000)), dayNames, monthMs: month, nightPct: month ? Math.round(night / month * 100) : 0, topArtists, topSongs, streak, share: topArtists[0] && month ? Math.round(topArtists[0].ms / month * 100) : 0 };
}

// Spotify cover URLs for one album differ only by a size code; compare them by the part after it.
const artKey = u => { const m = /\/image\/ab67616d0000[0-9a-f]{4}([0-9a-f]+)/i.exec(u || ''); return m ? m[1] : (u || ''); };
// Album covers for the Wall look: the albums you play most, from your history, plus recent ones.
export function wallAlbums(items, recent = []) {
  const m = new Map();
  for (let i = items.length - 1, n = 0; i >= 0 && n < 6000; i--, n++) {
    const r = items[i]; if (!r?.image || !/\.scdn\.co\//.test(r.image)) continue;
    const k = r.albumId || artKey(r.image), a = m.get(k) || m.set(k, { id: r.albumId || '', image: r.image.replace(/(ab67616d0000)(4851|b273)/, '$11e02'), name: r.album || r.title, artist: r.artist || '', n: 0 }).get(k);
    a.n++;
  }
  for (const a of recent) { const k = a.id || artKey(a.image); if (a.image && !m.has(k)) m.set(k, { ...a, n: 1 }); }
  return [...m.values()].sort((a, b) => b.n - a.n).slice(0, 140);
}
// Rewind: today's plays, and a song from this day a year (or a month, or a week) ago.
export function dayInfo(items) {
  const d0 = new Date(); d0.setHours(0, 0, 0, 0); const t0 = d0.getTime() / 1000;
  const today = []; let ms = 0;
  for (let i = items.length - 1; i >= 0; i--) { const r = items[i]; if (!r?.ts || r.ts < t0) break; today.unshift(r); ms += r.ms || r.duration || 0; }
  const back = (label, days) => {
    const a = new Date(d0); if (days === 365) a.setFullYear(a.getFullYear() - 1); else a.setDate(a.getDate() - days);
    const s = a.getTime() / 1000, e2 = s + 86400, c = new Map();
    for (const r of items) { if (r.ts < s) continue; if (r.ts >= e2) break; const k = (r.title || '') + '|' + (r.artist || ''); const x = c.get(k) || c.set(k, { ...r, n: 0 }).get(k); x.n++; }
    const top = [...c.values()].sort((x, y) => y.n - x.n)[0];
    return top ? { label, song: top } : null;
  };
  const then = back('One year ago today', 365) || back('One month ago today', 30) || back('One week ago today', 7);
  return { today, todayMs: ms, then };
}

// Nocturne's waveform: 60 bars drawn as one graphic per layer, moving in three groups
// (6 animated pieces instead of 120 separate bars, same look).
let WAVE = '';
function waveSvg() {
  if (WAVE) return WAVE;
  const W = 600, H = 44, n = 60, gap = 3, bw = (W - gap * (n - 1)) / n;
  const groups = [[], [], []];
  for (let i = 0; i < n; i++) {
    const h = 8 + Math.round(Math.abs(Math.sin(i * 0.61) * Math.cos(i * 0.17)) * 30 + (i % 5) * 1.5);
    groups[i % 3].push(`<rect x="${(i * (bw + gap)).toFixed(1)}" y="${(H - h) / 2}" width="${bw.toFixed(1)}" height="${h}" rx="2"/>`);
  }
  const layer = k => `<svg class="lk-w${k}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${groups.map((g, j) => `<g class="lk-g${j}">${g.join('')}</g>`).join('')}</svg>`;
  return (WAVE = layer(0) + layer(1));
}

const fmt = ms => { const s = Math.max(0, Math.floor((ms || 0) / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const e = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// The now-playing bits inside a signature section update in place when the song changes.
export function paintNp(root, np) {
  if (!root) return;
  // A new song fades its words in and its picture over, instead of snapping.
  const swapText = (x, v) => { if (x.textContent === v) return; const first = !x.textContent; x.textContent = v; if (first) return; x.classList.remove('lk-in'); void x.offsetWidth; x.classList.add('lk-in'); };
  root.querySelectorAll('[data-np="title"]').forEach(x => swapText(x, np?.title || 'Nothing playing'));
  root.querySelectorAll('[data-np="artist"]').forEach(x => swapText(x, np?.artist || 'Pick something to play'));
  root.querySelectorAll('img[data-np="art"]').forEach(x => {
    if (!np?.art) { x.removeAttribute('src'); x.hidden = true; return; }
    x.hidden = false;
    if (x.getAttribute('src') === np.art) return;
    if (getComputedStyle(x.parentElement).animationName === 'none' && x.closest('.lk-art') && slideArt(x, np.art, 100)) return; // not on a spinning record
    if (x.getAttribute('src')) { x.classList.add('lk-fade'); x.onload = x.onerror = () => x.classList.remove('lk-fade'); }
    x.src = np.art;
  });
  root.querySelectorAll('[data-np="play"]').forEach(x => x.classList.toggle('on', !!np && !np.paused));
  // One class on the section for "music is playing" (cheaper than :has() selectors, which re-check on every update).
  root.querySelectorAll('.lk').forEach(x => x.classList.toggle('lk-on', !!np && !np.paused));
  root.querySelectorAll('[data-np="like"]').forEach(x => x.classList.toggle('on', !!np?.liked));
  root.querySelectorAll('[data-np="shuffle"]').forEach(x => x.classList.toggle('on', !!np?.shuffle));
  root.querySelectorAll('[data-np="radio"]').forEach(x => x.classList.toggle('on', !!np?.radio));
  root.querySelectorAll('.lk').forEach(x => x.classList.toggle('lk-idle', !np));
  const ak = np?.art ? artKey(np.art) : '';
  // Light up one copy of the playing album on the Wall (the one nearest the middle of the wall).
  const wt = [...root.querySelectorAll('.lk-wt')], hits = ak ? wt.filter(x => x.dataset.k === ak) : [];
  const pick = hits.length ? hits.reduce((b, x) => Math.abs(wt.indexOf(x) - 42) < Math.abs(wt.indexOf(b) - 42) ? x : b) : null;
  wt.forEach(x => x.classList.toggle('lit', x === pick));
}
// Song position and the current lyric line, several times a second.
export function paintTick(root, t) {
  if (!root) return;
  const f = t.d ? Math.min(1, t.p / t.d) : 0;
  root.querySelectorAll('[data-np="bar"]').forEach(x => x.style.setProperty('--p', (f * 100).toFixed(2) + '%'));
  root.querySelectorAll('[data-np="cur"]').forEach(x => { const v = fmt(t.p); if (x.textContent !== v) x.textContent = v; });
  root.querySelectorAll('[data-np="dur"]').forEach(x => { const v = fmt(t.d); if (x.textContent !== v) x.textContent = v; });
  root.querySelectorAll('[data-np="left"]').forEach(x => { const v = '-' + fmt(t.d - t.p); if (x.textContent !== v) x.textContent = v; });
  root.querySelectorAll('[data-np="lyr"]').forEach(x => { const v = t.line || ''; if (x.textContent !== v) x.textContent = v; });
  root.querySelectorAll('[data-np="lyr2"]').forEach(x => { const v = t.next || ''; if (x.textContent !== v) x.textContent = v; });
  root.querySelectorAll('.lk-lyrics').forEach(x => { x.hidden = !t.line && !t.next; });
}
// The queue (and for Spotlight's carousel, the song before) in each look's own style.
export function paintQueue(root, q, prev, X) {
  if (!root) return;
  const items = (q || []).filter(Boolean), cover = t => X.img(t?.album?.images, 64) || '', big = t => X.img(t?.album?.images, 300) || '';
  const by = t => (t?.artists || []).map(a => a.name).join(', ');
  const ph = `<span class="lk-art-ph">${X.svg('music')}</span>`;
  const im = (u, cls = '') => `<span class="lk-qa ${cls}">${u ? `<img src="${e(u)}" alt="" loading="lazy">` : ph}</span>`;
  root.querySelectorAll('[data-np-q]').forEach(box => {
    const kind = box.dataset.npQ, n = +box.dataset.n || 5, list = items.slice(0, n);
    let html = '';
    if (kind === 'carousel') return; // see paintCarousel
    if (!list.length) html = `<p class="lk-qempty">Nothing queued up.</p>`;
    else if (kind === 'list') html = list.map(t => `<button class="lk-q" data-lk="qplay" data-uri="${e(t.uri)}">${im(cover(t))}<span class="lk-qt"><b>${e(t.name)}</b><span>${e(by(t))}</span></span><small>${fmt(t.duration_ms)}</small></button>`).join('');
    else if (kind === 'covers') html = list.map(t => `<button class="lk-qc" data-lk="qplay" data-uri="${e(t.uri)}">${im(big(t))}<span>${e(t.name)} · ${e(t.artists?.[0]?.name || '')}</span></button>`).join('');
    else if (kind === 'when') {
      let at = Date.now() + Math.max(0, (X.left || 0));
      html = list.map((t, i) => { const tm = new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); at += t.duration_ms || 0; return `<button class="lk-rw lk-rw-next" data-lk="qplay" data-uri="${e(t.uri)}" style="--s:${Math.max(64, 112 - i * 16)}px">${im(big(t))}<b>${e(t.name)}</b><small>at ${e(tm)}</small></button>`; }).join('');
    }
    else if (kind === 'mini') html = list.map(t => `<button class="lk-qm" data-lk="qplay" data-uri="${e(t.uri)}"><span class="lk-qt"><b>${e(t.name)}</b><span>${e(by(t))}</span></span>${im(cover(t))}</button>`).join('');
    box.innerHTML = html;
  });
}

// Spotlight's carousel: five places (two before, this song, two after). Each cover keeps its own
// element, keyed by song, so when the song changes every cover glides to its new place.
export function paintCarousel(root, slots, X) {
  root?.querySelectorAll('[data-np-q="carousel"]').forEach(box => {
    const POS = ['p2', 'p1', 'c', 'n1', 'n2'], have = new Map([...box.querySelectorAll('.lk-ci')].map(el => [el.dataset.uri, el])), used = new Set();
    const ph = `<span class="lk-art-ph">${X.svg('music')}</span>`;
    slots.forEach((sl, i) => {
      if (!sl?.uri || used.has(sl.uri)) return; used.add(sl.uri);
      let el = have.get(sl.uri);
      if (!el) {
        el = document.createElement('div'); el.className = 'lk-ci'; el.dataset.uri = sl.uri;
        el.dataset.pos = i < 2 ? 'p3' : i > 2 ? 'n3' : 'in';
        el.innerHTML = `<img alt="">${ph}`; box.append(el); void el.offsetWidth;
      }
      clearTimeout(el._gone); el.classList.remove('gone');
      const im = el.querySelector('img');
      if (sl.art && im.getAttribute('src') !== sl.art) im.src = sl.art;
      im.hidden = !sl.art;
      el.dataset.pos = POS[i]; el.title = sl.title || '';
      have.delete(sl.uri);
    });
    for (const el of have.values()) {
      if (el.classList.contains('gone')) continue;
      const p = el.dataset.pos; el.dataset.pos = p === 'n1' || p === 'n2' || p === 'n3' ? 'n3' : 'p3';
      el.classList.add('gone'); el._gone = setTimeout(() => el.remove(), 800);
    }
  });
}

const fmtMin = m => m >= 600 ? `${Math.round(m / 60)} h` : m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m} min`;

// Signature section at the top of Home for each look.
export function homeHero(id, X) {
  const { esc, svg, greet, first, st } = X, albums = X.albums || [], pls = X.playlists || [];
  const A = st.topArtists, Sg = st.topSongs, month = new Date().toLocaleDateString([], { month: 'long' });
  const btn = (act, icon, label, cls = '', np = '') => `<button class="lk-btn ${cls}" data-lk="${act}" ${np ? `data-np="${np}"` : ''} aria-label="${label}" title="${label}">${svg(icon)}</button>`;
  const playBtn = cls => `<button class="lk-btn lk-play ${cls || ''}" data-lk="play" data-np="play" aria-label="Play or pause" title="Play / pause">${playPause()}</button>`;
  const ctl = (cls = '', extra = false) => `<div class="lk-ctl ${cls}">${extra ? btn('shuffle', 'shuffle', 'Shuffle', 'lk-tog', 'shuffle') : ''}${btn('prev', 'prev', 'Previous')}${playBtn()}${btn('next', 'next', 'Next')}${extra ? btn('like', 'heart', 'Save to Liked Songs', 'lk-tog lk-like', 'like') : ''}</div>`;
  const art = cls => `<div class="lk-art ${cls || ''}"><img data-np="art" alt=""><span class="lk-art-ph">${svg('music')}</span></div>`;
  const npText = (k = 'Now playing') => `<span class="lk-kick">${esc(k)}</span><b class="lk-title" data-np="title"></b><span class="lk-artist" data-np="artist"></span>`;
  const prog = (cls = '') => `<div class="lk-prog ${cls}"><span data-np="cur">0:00</span><i class="lk-bar" data-np="bar"><i></i><span class="wv" aria-hidden="true"><b></b></span></i><span data-np="dur">0:00</span></div>`;
  const lyr = (cls = '') => `<div class="lk-lyrics ${cls}" hidden><span class="lk-l1" data-np="lyr"></span><span class="lk-l2" data-np="lyr2"></span></div>`;
  const top5 = Sg.slice(0, 5), hi = (s, n) => s.length > n ? s.slice(0, n - 1) + '…' : s;
  const who = first ? `, ${esc(first)}` : '';
  const albumCard = a => `<button class="lk-al" data-lk="album" data-id="${esc(a.id)}" title="${esc(a.name)} · ${esc(a.artist)}"><span class="lk-qa">${a.image ? `<img src="${esc(a.image)}" alt="" loading="lazy">` : `<span class="lk-art-ph">${svg('music')}</span>`}</span><b>${esc(a.name)}</b><span>${esc(a.artist)}</span></button>`;

  if (id === 'nocturne') return `<section class="lk lk-nocturne"><div class="lk-main">
    <div class="lk-top">${art()}
    <div class="lk-npt">${npText('Now playing')}${lyr()}
      <div class="lk-wprog"><span data-np="cur">0:00</span><div class="lk-wave" data-np="bar" aria-hidden="true">${waveSvg()}</div><span data-np="dur">0:00</span></div>
      <div class="lk-ctl">${btn('shuffle', 'shuffle', 'Shuffle', 'lk-tog', 'shuffle')}${btn('prev', 'prev', 'Previous')}${playBtn('big')}${btn('next', 'next', 'Next')}<span class="flex1"></span>${btn('like', 'heart', 'Save to Liked Songs', 'lk-tog lk-like lk-ring', 'like')}<button class="lk-tbtn" data-lk="lyrics">Lyrics</button>${btn('full', 'expand', 'Full screen', 'lk-ring')}</div></div></div>
    </div>
    <aside class="lk-upnext"><div class="lk-un-h"><h2>Up next</h2></div><div data-np-q="list" data-n="7"></div>
      <button class="lk-keep" data-lk="radio" data-np="radio"><span><b>Keep the music going</b><small>Similar songs when the queue ends</small></span><i class="lk-sw"></i></button></aside></section>`;

  if (id === 'mosaic') return `<section class="lk lk-mosaic">
    <div class="lk-tile lk-t1"><div class="lk-np">${art()}<div class="lk-npt">${npText('Now playing')}</div></div>${prog()}${ctl('', true)}</div>
    <button class="lk-tile lk-t2" data-lk="discover"><span class="lk-kick">New this Monday</span><b>Discover Mix</b><span>New artists picked from the ones you love</span><span class="lk-go">Play the mix</span></button>
    <div class="lk-tile lk-t3"><span class="lk-kick">This week</span><b class="lk-num">${fmtMin(st.weekMin)}</b></div>
    <div class="lk-tile lk-t6"><div class="lk-tile-h"><b>Up next</b><button data-lk="queue">See all</button></div><div data-np-q="covers" data-n="4"></div></div>
    <div class="lk-tile lk-t4"><span class="lk-kick">Top artist lately</span><b>${esc(A[0]?.name || '—')}</b><span>${A[0] ? `${A[0].n} plays · ${st.share}% of your listening` : 'Play some music'}</span></div>
    <button class="lk-tile lk-t7" data-lk="releases"><span class="lk-kick">Out Friday</span><b>New releases</b><span>From artists you follow</span></button>
    <div class="lk-tile lk-t5"><span class="lk-kick">Streak</span><b class="lk-num">${st.streak}d</b></div></section>`;

  if (id === 'spotlight') return `<section class="lk lk-spotlight">
    <div class="lk-carousel" data-np-q="carousel"></div>
    <b class="lk-title" data-np="title"></b><span class="lk-artist" data-np="artist"></span>
    ${prog()}
    ${ctl('big', true)}
    <div class="lk-sp-foot">${lyr('lk-sp-lyr')}<div class="lk-sp-next"><span class="lk-kick">Coming up</span><div data-np-q="mini" data-n="3"></div></div></div></section>`;

  if (id === 'wall') {
    const W = X.wall || [], tiles = [];
    if (W.length) for (let i = 0; i < 96; i++) tiles.push(W[(i * 7 + (i >> 3)) % W.length]);
    return `<section class="lk lk-wall">
    <div class="lk-wall-bg" aria-hidden="true"><div class="lk-wall-grid">${tiles.map((a, i) => `<i class="lk-wt" data-k="${esc(artKey(a.image))}" style="--o:${(0.3 + ((i * 13) % 5) / 12).toFixed(2)}"><img src="${esc(a.image)}" alt="" loading="lazy"></i>`).join('')}</div></div>
    <div class="lk-wall-np">${art()}<div class="lk-npt"><span class="lk-kick">Now playing · lit up on your wall</span><b class="lk-title" data-np="title"></b><span class="lk-artist" data-np="artist"></span>
      ${prog()}
      <div class="lk-ctl">${btn('prev', 'prev', 'Previous', 'lk-ring')}${playBtn('big')}${btn('next', 'next', 'Next', 'lk-ring')}${W.length ? '<button class="lk-tbtn" data-lk="wallshuffle">Shuffle the wall</button>' : ''}${btn('like', 'heart', 'Save to Liked Songs', 'lk-tog lk-like lk-ring', 'like')}</div></div></div>
    <div class="lk-wall-next"><div class="lk-wall-h"><h2>Up next</h2><span>${W.length ? `${W.length} album${W.length === 1 ? '' : 's'} on your wall` : 'Play some albums and they go up on your wall'}</span></div><div data-np-q="covers" data-n="6"></div></div></section>`;
  }

  if (id === 'rewind') {
    const D = X.day || { today: [], todayMs: 0 }, past = D.today.slice(-6), now = new Date();
    const pastHtml = past.map((r, i) => `<button class="lk-rw lk-rw-past" data-lk="song" data-uri="${esc(r.uri || '')}" data-q="${esc((r.artist || '') + ' ' + (r.title || ''))}" style="--s:${70 + (i + 6 - past.length) * 10}px;--o:${(0.5 + (i + 6 - past.length) * 0.09).toFixed(2)}"><span class="lk-qa">${r.image ? `<img src="${esc(r.image)}" alt="" loading="lazy">` : `<span class="lk-art-ph">${svg('music')}</span>`}</span><b>${esc(r.title)}</b><small>${esc(new Date(r.ts * 1000).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }))}</small></button>`).join('');
    const th = D.then;
    return `<section class="lk lk-rewind">
    <header class="lk-rw-head"><div><span class="lk-kick">${esc(now.toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' }))}</span><h1>Your day, so far and what’s next</h1></div>
      <div class="lk-row"><button class="lk-tbtn" data-lk="timeline">Your timeline</button><button class="lk-tbtn" data-lk="stats">Stats</button></div></header>
    <div class="lk-rw-line"><div class="lk-rw-past-row" data-rw="past">${pastHtml || '<p class="lk-qempty">Songs you play today line up here.</p>'}</div>
      <div class="lk-rw-now"><span class="lk-rw-badge">Now · <span data-rw="clock">${esc(now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }))}</span></span>${art()}<b class="lk-title" data-np="title"></b><span class="lk-artist"><span data-np="artist"></span> · <span data-np="cur">0:00</span> of <span data-np="dur">0:00</span></span></div>
      <div class="lk-rw-next-row" data-np-q="when" data-n="3"></div></div>
    <footer class="lk-rw-foot"><div class="lk-rw-card lk-ctl">${btn('prev', 'prev', 'Previous')}${playBtn()}${btn('next', 'next', 'Next')}</div>
      <div class="lk-rw-card"><span class="lk-kick">Today</span><b>${D.today.length ? `${fmtMin(Math.round(D.todayMs / 60000))} · ${D.today.length} song${D.today.length === 1 ? '' : 's'}` : 'Nothing yet'}</b></div>
      <div class="lk-rw-card lk-rw-then">${th ? `<span class="lk-kick">${esc(th.label)}</span><button data-lk="song" data-uri="${esc(th.song.uri || '')}" data-q="${esc((th.song.artist || '') + ' ' + (th.song.title || ''))}">You were ${th.song.n > 2 ? 'looping' : 'playing'} “${esc(th.song.title)}” by ${esc(th.song.artist)}. <u>Play it again?</u></button>` : `<span class="lk-kick">This day before</span><span>Keep listening and Rewind will remind you what you played on this day.</span>`}</div></footer></section>`;
  }

  if (id === 'vinyl') return `<section class="lk lk-vinyl">
    <div class="lk-deck" aria-hidden="true"><div class="lk-platter"><div class="lk-record"><div class="lk-label">${art()}</div></div></div><i class="lk-arm"><i></i></i></div>
    <div class="lk-vy-side"><span class="lk-kick">Now spinning</span><b class="lk-title" data-np="title"></b><span class="lk-artist" data-np="artist"></span>
      ${lyr('lk-vy-lyr')}${prog()}${ctl('', true)}
      <div class="lk-vy-next"><span class="lk-kick">On deck</span><div data-np-q="covers" data-n="4"></div></div></div></section>`;

  if (id === 'halo') return `<section class="lk lk-halo">
    <div class="lk-halo-disc"><i class="lk-halo-ring" data-np="bar"></i>${art()}</div>
    <b class="lk-title" data-np="title"></b><span class="lk-artist" data-np="artist"></span>
    <div class="lk-halo-time"><span data-np="cur">0:00</span><span data-np="dur">0:00</span></div>
    ${ctl('lk-halo-pill', true)}
    ${lyr('lk-halo-lyr')}
    <div class="lk-halo-next"><span class="lk-kick">Up next</span><div data-np-q="covers" data-n="5"></div></div></section>`;

  if (id === 'glass') return `<section class="lk lk-glass">
    <div class="lk-gl-stage">${art('lk-gl-art')}
      <div class="lk-gl-card">${npText('Now playing')}${lyr('lk-gl-lyr')}${prog()}
        <div class="lk-ctl lk-gl-ctl">${btn('shuffle', 'shuffle', 'Shuffle', 'lk-tog', 'shuffle')}${btn('prev', 'prev', 'Previous')}${playBtn('big')}${btn('next', 'next', 'Next')}${btn('like', 'heart', 'Save to Liked Songs', 'lk-tog lk-like', 'like')}</div></div></div>
    <div class="lk-gl-next lk-gl-pill"><span class="lk-kick">Up next</span><div data-np-q="covers" data-n="5"></div></div></section>`;

  return '';
}
