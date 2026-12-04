// Looks: whole-app redesigns. Each look restyles everything (type, shapes, sidebar, player, cards; see
// looks.css), comes with its own color palettes, and puts a signature section at the top of Home.
// "stock" is Amplite's own look, where the regular themes apply.

const G = 'https://fonts.googleapis.com/css2?display=swap&family=';

// Palette: bg, panel (sidebar/cards), text, accent (a), second color (b). Everything else is derived.
const P = (name, bg, panel, text, a, b, extra = {}) => ({ name, v: { bg, panel, text, accent: a, a2: b, ...extra } });

export const LOOKS = [
  { id: 'stock', name: 'Amplite', blurb: 'The classic look. Works with every theme.' },
  { id: 'signal', name: 'Signal', blurb: 'Poster type, paper, one loud color.', fonts: 'Space+Grotesk:wght@400;500;700&family=JetBrains+Mono:wght@400;500;700', ui: "'Space Grotesk'", display: "'Space Grotesk'", mono: "'JetBrains Mono'",
    palettes: [P('Orange', '#f1efe9', '#e8e5dc', '#111111', '#ff4f00', '#2747ff'), P('Ink & lime', '#111111', '#1a1a1a', '#f1efe9', '#d4ff3c', '#ff4f00'), P('Blueprint', '#eef1f6', '#e1e6ee', '#0d1b3d', '#2747ff', '#ff4f00'), P('Red', '#f4f1ea', '#ebe7de', '#161616', '#e10600', '#161616')] },
  { id: 'crate', name: 'Crate', blurb: 'A cozy record store. Warm paper and vinyl.', fonts: 'Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,600;0,9..144,800;1,9..144,500;1,9..144,700&family=Work+Sans:wght@400;500;600', ui: "'Work Sans'", display: 'Fraunces',
    palettes: [P('Kraft', '#efe6d5', '#e6dbc6', '#2a2019', '#b8432a', '#35594a'), P('Forest', '#e9ecdf', '#dfe3d2', '#1f2a22', '#35594a', '#c2862a'), P('After hours', '#1d1915', '#26201b', '#efe6d5', '#d9a441', '#c2492d'), P('Denim', '#e6e9ee', '#dbe0e8', '#1c2433', '#3f5f8f', '#c2492d')] },
  { id: 'nocturne', name: 'Nocturne', blurb: 'Dark and calm, glowing with the album’s colors.', fonts: 'Manrope:wght@500;600;700;800&family=Inter:wght@400;500;600', ui: 'Inter', display: 'Manrope',
    palettes: [P('Lilac', '#07080c', '#0f1118', '#eef0f6', '#c9bbff', '#f6a6c8'), P('Ember', '#0c0807', '#16100e', '#f6eee9', '#ff9a62', '#ffd27a'), P('Glacier', '#060a0e', '#0d141b', '#eaf3f8', '#7fd4ff', '#a5ffde'), P('Rose', '#0d0709', '#170e12', '#f8eef1', '#ff7aa8', '#c9bbff')] },
  { id: 'marquee', name: 'Marquee', blurb: 'Like a streaming TV app. Big hero, rows to browse.', fonts: 'Anton&family=Inter:wght@400;500;600;700', ui: 'Inter', display: 'Anton',
    palettes: [P('Violet', '#0a0a0c', '#141418', '#ffffff', '#8b5cff', '#ff8a63'), P('Crimson', '#0b0809', '#161012', '#ffffff', '#ff3b5c', '#ffb347'), P('Teal', '#07100f', '#0f1a19', '#ffffff', '#22d3b5', '#8b5cff'), P('Gold', '#0b0a07', '#16140f', '#ffffff', '#f5b82e', '#ff5b3a')] },
  { id: 'pulse', name: 'Pulse', blurb: 'Bright, playful tiles and a floating player.', fonts: 'Bricolage+Grotesque:opsz,wght@12..96,600;12..96,700;12..96,800&family=DM+Sans:wght@400;500;600;700', ui: "'DM Sans'", display: "'Bricolage Grotesque'",
    palettes: [P('Indigo', '#f4f1ff', '#ffffff', '#1a1530', '#4b3cff', '#ff6b4a', { a3: '#ffd23f', a4: '#2ed3a5' }), P('Candy', '#fff2f6', '#ffffff', '#2a1020', '#ff3d8b', '#3db8ff', { a3: '#ffe14d', a4: '#8ce99a' }), P('Mint', '#eefaf5', '#ffffff', '#0f2a22', '#0f9d74', '#ff7a45', { a3: '#ffd23f', a4: '#6c63ff' }), P('Night', '#14121f', '#1d1a2c', '#f4f1ff', '#8b7bff', '#ff6b4a', { a3: '#ffd23f', a4: '#2ed3a5' })] },
  { id: 'headliner', name: 'Headliner', blurb: 'A festival poster of your month.', fonts: 'Oswald:wght@500;600;700&family=Archivo:wght@400;500;600;700', ui: 'Archivo', display: 'Oswald',
    palettes: [P('Teal & orange', '#0b2c2b', '#103736', '#f3e9d2', '#ff6a3d', '#f3e9d2'), P('Purple & gold', '#22123a', '#2b1847', '#fff1d6', '#ffcc33', '#ff6a9a'), P('Black & red', '#111111', '#1b1b1b', '#f3e9d2', '#ff3b2f', '#f3e9d2'), P('Sky & pink', '#e9f2ff', '#dbe8fb', '#14213d', '#ff4f8b', '#14213d')] },
  { id: 'dailyspin', name: 'The Daily Spin', blurb: 'Your music as a newspaper front page.', fonts: 'UnifrakturMaguntia&family=Playfair+Display:wght@700;900&family=Source+Serif+4:ital,wght@0,400;0,600;1,400&family=Inter:wght@500;600;700', ui: "'Source Serif 4'", display: "'Playfair Display'", mono: 'Inter',
    palettes: [P('Newsprint', '#f2efe6', '#e9e5da', '#151515', '#a50d26', '#151515'), P('Sepia', '#efe3cc', '#e6d8bd', '#2b2014', '#7a3b12', '#2b2014'), P('Night edition', '#141414', '#1d1d1d', '#ece8dd', '#ff5a4a', '#ece8dd'), P('Salmon', '#f7e3d6', '#efd5c5', '#1d1412', '#b3261e', '#1d1412')] },
  { id: 'room', name: 'Listening Room', blurb: 'A turntable, a lamp and your records at night.', fonts: 'Gloock&family=Karla:ital,wght@0,400;0,500;0,700;1,400', ui: 'Karla', display: 'Gloock',
    palettes: [P('Walnut', '#17100c', '#21170f', '#f1e4cf', '#f0a35c', '#c4572c'), P('Oxblood', '#160c0d', '#211214', '#f3e2dc', '#e0605e', '#d9a441'), P('Smoke', '#121314', '#1b1c1e', '#e8e4dc', '#c8a96e', '#8fa7b3'), P('Moss', '#0f130e', '#171c15', '#e7ead9', '#c9b458', '#7ea172')] },
  { id: 'mosaic', name: 'Mosaic', blurb: 'Dark tiles, each tinted by its music.', fonts: 'Sora:wght@500;600;700;800&family=Inter:wght@400;500;600;700', ui: 'Inter', display: 'Sora',
    palettes: [P('Lime', '#0c0c0f', '#18181d', '#f2f2f5', '#d4ff5c', '#f6a6c8'), P('Coral', '#0d0b0b', '#1b1717', '#f5f0ef', '#ff7a59', '#7ee0d2'), P('Ice', '#0a0c10', '#161a21', '#eef3f9', '#7cc4ff', '#d4ff5c'), P('Mono', '#0c0c0c', '#181818', '#f2f2f2', '#ffffff', '#9a9a9a')] },
  { id: 'spotlight', name: 'Spotlight', blurb: 'Cinematic. The album art fills the screen.', fonts: 'Syne:wght@600;700;800&family=Inter:wght@400;500;600;700', ui: 'Inter', display: 'Syne',
    palettes: [P('Ember', '#120708', '#1d0e10', '#ffffff', '#ff8a63', '#ffd2b8'), P('Ocean', '#06111a', '#0d1c28', '#ffffff', '#5ccfff', '#a5ffde'), P('Violet', '#0e0816', '#1a1026', '#ffffff', '#b388ff', '#ff8ad8'), P('Silver', '#0d0d0f', '#18181b', '#ffffff', '#e4e4e7', '#a1a1aa')] },
  { id: 'wall', name: 'Wall', blurb: 'A wall of your album covers. The one playing lights up.', fonts: 'Archivo:wght@400;500;600;700;800;900', ui: 'Archivo', display: 'Archivo',
    palettes: [P('Gold', '#08080a', '#111115', '#ffffff', '#ffd166', '#ff8a5c'), P('Ice', '#07090c', '#0f1318', '#ffffff', '#7cc4ff', '#c9bbff'), P('Rose', '#0b0809', '#161013', '#ffffff', '#ff7aa8', '#ffd166'), P('Lime', '#08090a', '#111312', '#ffffff', '#d4ff5c', '#7ee0d2')] },
  { id: 'orbit', name: 'Orbit', blurb: 'Songs coming up circle the one that’s playing.', fonts: 'Outfit:wght@400;500;600;700;800', ui: 'Outfit', display: 'Outfit',
    palettes: [P('Cyan', '#05060d', '#0b0d18', '#eef2ff', '#7cf3ff', '#a98bff'), P('Solar', '#0a0605', '#150d0a', '#fff3e8', '#ffb547', '#ff6b4a'), P('Nebula', '#08050f', '#120b1d', '#f3eeff', '#ff7ae0', '#7cf3ff'), P('Aurora', '#040b09', '#0a1612', '#eafff6', '#5dffb0', '#7cc4ff')] },
  { id: 'rewind', name: 'Rewind', blurb: 'Your day on a timeline: what you played, now, and next.', fonts: 'Manrope:wght@500;600;700;800', ui: 'Manrope', display: 'Manrope',
    palettes: [P('Dusk', '#0d1220', '#151c2e', '#e8ecf7', '#8fb8ff', '#c9bbff'), P('Daybreak', '#f3f5fa', '#ffffff', '#111827', '#3b6ef5', '#f59e0b'), P('Plum', '#150d1c', '#1f1428', '#f3ecf8', '#d7a6ff', '#ffb38a'), P('Graphite', '#111214', '#1b1c1f', '#ececec', '#f5c451', '#8fb8ff')] },
  { id: 'mixtape', name: 'Mixtape', blurb: 'A cassette with a handwritten tracklist.', fonts: 'Caveat:wght@500;700&family=Rubik:wght@400;500;600;700;800', ui: 'Rubik', display: 'Rubik', mono: 'Caveat',
    palettes: [P('Teal tape', '#1f3b3a', '#183130', '#f6efe0', '#e84a3a', '#ffb14a', { a3: '#3e9a8f' }), P('Cherry', '#3a1a1f', '#2e1418', '#f8ece0', '#ffb14a', '#5fb3a8', { a3: '#f6efe0' }), P('Navy', '#1b2440', '#151c33', '#f4eedf', '#ff6b4a', '#ffd166', { a3: '#7cc4ff' }), P('Cream', '#efe6d4', '#e5d9c2', '#1e2a6e', '#e84a3a', '#3e9a8f', { a3: '#ffb14a' })] },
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
    if (!list.length) html = `<p class="lk-qempty">${kind === 'set' ? 'No more acts announced.' : kind === 'tape' ? 'Side A ends here.' : 'Nothing queued up.'}</p>`;
    else if (kind === 'list') html = list.map(t => `<button class="lk-q" data-lk="qplay" data-uri="${e(t.uri)}">${im(cover(t))}<span class="lk-qt"><b>${e(t.name)}</b><span>${e(by(t))}</span></span><small>${fmt(t.duration_ms)}</small></button>`).join('');
    else if (kind === 'side') html = list.map((t, i) => `<button class="lk-li" data-lk="qplay" data-uri="${e(t.uri)}"><em>A${i + 2}</em><b>${e(t.name)}</b><span>${e(by(t))}</span><i></i><small>${fmt(t.duration_ms)}</small></button>`).join('');
    else if (kind === 'set') {
      let at = Date.now() + Math.max(0, (X.left || 0));
      html = list.map(t => { const tm = new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); at += t.duration_ms || 0; return `<button class="lk-set" data-lk="qplay" data-uri="${e(t.uri)}"><span>${e(tm)}</span><b>${e((t.artists?.[0]?.name || '').toUpperCase())}</b><small>${e(t.name)}</small></button>`; }).join('');
    } else if (kind === 'covers') html = list.map(t => `<button class="lk-qc" data-lk="qplay" data-uri="${e(t.uri)}">${im(big(t))}<span>${e(t.name)} · ${e(t.artists?.[0]?.name || '')}</span></button>`).join('');
    else if (kind === 'shelf') html = list.map((t, i) => `<button class="lk-rec-out" data-lk="qplay" data-uri="${e(t.uri)}" style="--r:${[-2, 1.5, -1, 2, -1.5, 1, -2.5, 1.5][i % 8]}deg" title="Play ${e(t.name)}">${im(big(t))}<small>${e(t.name)} · ${e(t.artists?.[0]?.name || '')}</small></button>`).join('');
    else if (kind === 'orbit') html = list.map((t, i) => `<button class="lk-ob" data-lk="qplay" data-uri="${e(t.uri)}" style="--i:${i};--n:${list.length}" title="Play ${e(t.name)} · ${e(t.artists?.[0]?.name || '')}"><span class="lk-ob-in">${im(big(t))}<small>${e(t.name)}</small></span></button>`).join('');
    else if (kind === 'when') {
      let at = Date.now() + Math.max(0, (X.left || 0));
      html = list.map((t, i) => { const tm = new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); at += t.duration_ms || 0; return `<button class="lk-rw lk-rw-next" data-lk="qplay" data-uri="${e(t.uri)}" style="--s:${Math.max(64, 112 - i * 16)}px">${im(big(t))}<b>${e(t.name)}</b><small>at ${e(tm)}</small></button>`; }).join('');
    } else if (kind === 'tape') html = list.map((t, i) => `<button class="lk-tl" data-lk="qplay" data-uri="${e(t.uri)}"><em>${i + 2}.</em><b>${e(t.name)}</b><span>${e(t.artists?.[0]?.name || '')}</span></button>`).join('');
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
  const playBtn = cls => `<button class="lk-btn lk-play ${cls || ''}" data-lk="play" data-np="play" aria-label="Play or pause" title="Play / pause">${svg('play')}<span class="lk-pause">${svg('pause')}</span></button>`;
  const ctl = (cls = '', extra = false) => `<div class="lk-ctl ${cls}">${extra ? btn('shuffle', 'shuffle', 'Shuffle', 'lk-tog', 'shuffle') : ''}${btn('prev', 'prev', 'Previous')}${playBtn()}${btn('next', 'next', 'Next')}${extra ? btn('like', 'heart', 'Save to Liked Songs', 'lk-tog lk-like', 'like') : ''}</div>`;
  const art = cls => `<div class="lk-art ${cls || ''}"><img data-np="art" alt=""><span class="lk-art-ph">${svg('music')}</span></div>`;
  const npText = (k = 'Now playing') => `<span class="lk-kick">${esc(k)}</span><b class="lk-title" data-np="title"></b><span class="lk-artist" data-np="artist"></span>`;
  const prog = (cls = '') => `<div class="lk-prog ${cls}"><span data-np="cur">0:00</span><i class="lk-bar" data-np="bar"><i></i></i><span data-np="dur">0:00</span></div>`;
  const lyr = (cls = '') => `<div class="lk-lyrics ${cls}" hidden><span class="lk-l1" data-np="lyr"></span><span class="lk-l2" data-np="lyr2"></span></div>`;
  const top5 = Sg.slice(0, 5), hi = (s, n) => s.length > n ? s.slice(0, n - 1) + '…' : s;
  const who = first ? `, ${esc(first)}` : '';
  const albumCard = a => `<button class="lk-al" data-lk="album" data-id="${esc(a.id)}" title="${esc(a.name)} · ${esc(a.artist)}"><span class="lk-qa">${a.image ? `<img src="${esc(a.image)}" alt="" loading="lazy">` : `<span class="lk-art-ph">${svg('music')}</span>`}</span><b>${esc(a.name)}</b><span>${esc(a.artist)}</span></button>`;

  if (id === 'signal') {
    const mx = Math.max(1, ...st.weekDays);
    return `<section class="lk lk-signal">
    <div class="lk-l"><h1 class="lk-greet">${esc(greet)}${who}.</h1>
      <div class="lk-npblock">${art()}<div class="lk-npt"><span class="lk-kick">Now playing</span><b class="lk-title" data-np="title"></b><span class="lk-artist" data-np="artist"></span>${prog('lk-mono')}</div></div>
      <div class="lk-row">${`<button class="lk-tbtn lk-main" data-lk="play" data-np="play"><span class="lk-p1">Play</span><span class="lk-p2">Pause</span></button>`}<button class="lk-tbtn" data-lk="next">Next</button><button class="lk-tbtn" data-lk="lyrics">Lyrics</button><button class="lk-tbtn" data-lk="queue">Queue</button></div></div>
    <div class="lk-r"><span class="lk-mono">This week</span>
      <div class="lk-wk"><div class="lk-big"><b>${st.weekMin.toLocaleString()}</b><span class="lk-mono">min</span></div>
        <div class="lk-days" role="img" aria-label="Minutes per day this week">${st.weekDays.map((m, i) => `<span><i style="height:${Math.max(3, Math.round(m / mx * 64))}px" class="${i === 6 ? 'today' : ''}"></i><small>${esc(st.dayNames[i])}</small></span>`).join('')}</div></div>
      <div class="lk-list"><div class="lk-list-h"><span class="lk-mono">Top this month</span><span class="lk-mono">Plays</span></div>
      ${top5.map((s, i) => `<button class="lk-li" data-lk="song" data-uri="${esc(s.uri)}" data-q="${esc(s.artist + ' ' + s.title)}"><span class="lk-mono lk-n">${String(i + 1).padStart(2, '0')}</span><b>${esc(s.title)}</b><span>${esc(s.artist)}</span><span class="lk-mono">${s.n}</span></button>`).join('') || '<p class="muted">Play some music and your top songs show up here.</p>'}</div></div>
    <div class="lk-made"><div class="lk-list-h"><span class="lk-mono">Made for you</span></div><div class="lk-blocks">
      <button class="lk-blk b1" data-lk="discover"><span class="lk-mono">Fresh Mondays</span><b>Discover<br>Mix</b></button>
      <button class="lk-blk b2" data-lk="releases"><span class="lk-mono">From artists you follow</span><b>New<br>releases</b></button>
      <button class="lk-blk b3" data-lk="${A[0]?.id ? 'artist' : 'stats'}" data-id="${esc(A[0]?.id || '')}"><span class="lk-mono">Your #1 lately</span><b>${esc(hi(A[0]?.name || 'Your stats', 18))}</b></button>
      <button class="lk-blk b4" data-lk="timeline"><span class="lk-mono">Month by month</span><b>Your<br>timeline</b></button>
      <button class="lk-blk b5" data-lk="stats"><span class="lk-mono">${new Date().getFullYear()}</span><b>Your<br>stats</b></button></div></div></section>`;
  }

  if (id === 'crate') return `<section class="lk lk-crate">
    <div class="lk-deck"><div class="lk-vinyl"><i></i></div>${art('lk-sleeve')}</div>
    <div class="lk-notes"><span class="lk-kick">Now spinning</span><b class="lk-title" data-np="title"></b><span class="lk-artist" data-np="artist"></span>
      ${prog('lk-thumb')}
      <div class="lk-ctl">${btn('prev', 'prev', 'Previous')}<button class="lk-tbtn lk-main" data-lk="play" data-np="play"><span class="lk-p1">Drop the needle</span><span class="lk-p2">Lift the needle</span></button>${btn('next', 'next', 'Next')}<button class="lk-tbtn lk-shelve" data-lk="like" data-np="like"><span class="lk-p1">Shelve it</span><span class="lk-p2">On your shelf ✓</span></button></div>
      <span class="lk-kick lk-mt">Up next on side A</span><div data-np-q="side" data-n="3"></div></div>
    <div class="lk-dig"><h2>Dig the crate</h2><span>Your records, spine out. Pull one to play it.</span></div>
    <div class="lk-spines">${(albums.length ? albums : Sg.slice(0, 26).map(s => ({ name: s.album || s.title }))).slice(0, 26).map((a, i) => `<button ${a.id ? `data-lk="album" data-id="${esc(a.id)}"` : ''} title="${esc(a.name)}${a.artist ? ' · ' + esc(a.artist) : ''}" style="--h:${150 + (i * 37) % 50}px;--w:${36 + (i * 7) % 14}px;--c:${i % 4}"><span>${esc(hi(a.name, 26))}</span></button>`).join('')}</div></section>`;

  if (id === 'nocturne') return `<section class="lk lk-nocturne"><div class="lk-main">
    <div class="lk-top">${art()}
    <div class="lk-npt">${npText('Now playing')}${lyr()}
      <div class="lk-wprog"><span data-np="cur">0:00</span><div class="lk-wave" data-np="bar" aria-hidden="true">${[0, 1].map(k => `<div class="lk-w${k}">${Array.from({ length: 60 }, (_, i) => `<i style="--h:${8 + Math.round(Math.abs(Math.sin(i * 0.61) * Math.cos(i * 0.17)) * 30 + (i % 5) * 1.5)}px"></i>`).join('')}</div>`).join('')}</div><span data-np="dur">0:00</span></div>
      <div class="lk-ctl">${btn('shuffle', 'shuffle', 'Shuffle', 'lk-tog', 'shuffle')}${btn('prev', 'prev', 'Previous')}${playBtn('big')}${btn('next', 'next', 'Next')}<span class="flex1"></span>${btn('like', 'heart', 'Save to Liked Songs', 'lk-tog lk-like lk-ring', 'like')}<button class="lk-tbtn" data-lk="lyrics">Lyrics</button>${btn('full', 'expand', 'Full screen', 'lk-ring')}</div></div></div>
    </div>
    <aside class="lk-upnext"><div class="lk-un-h"><h2>Up next</h2></div><div data-np-q="list" data-n="7"></div>
      <button class="lk-keep" data-lk="radio" data-np="radio"><span><b>Keep the music going</b><small>Similar songs when the queue ends</small></span><i class="lk-sw"></i></button></aside></section>`;

  if (id === 'marquee') {
    const a = A[0];
    return `<section class="lk lk-marquee"><div class="lk-mq-bg" aria-hidden="true"></div>
      <div class="lk-mq-text"><span class="lk-badge">${a ? 'Your artist of the month' : 'Welcome to Amplite'}</span><h1>${esc(a?.name || 'Press play')}</h1>
      <p>${a ? `${st.share}% of everything you played lately. ${a.n.toLocaleString()} plays in the last 30 days.` : 'Play some music and your top artist takes over this banner.'}</p>
      <div class="lk-row">${a ? `<button class="lk-tbtn lk-main" data-lk="${a.id ? 'artist' : 'search'}" data-id="${esc(a.id)}" data-q="${esc(a.name)}">${svg('play')} Go to ${esc(a.name)}</button>` : ''}<button class="lk-tbtn" data-lk="stats">Your stats</button><button class="lk-tbtn" data-lk="releases">New releases</button></div></div>
      <div class="lk-mq-np">${art()}<div class="lk-mq-t">${npText('Now playing')}${prog()}</div>${playBtn()}</div></section>
      ${A.length > 1 ? `<section class="lk lk-mq-row"><h2>More from your rotation</h2><div class="lk-mq-art">${A.slice(1, 11).map(x => `<button data-lk="${x.id ? 'artist' : 'search'}" data-id="${esc(x.id)}" data-q="${esc(x.name)}"><span>${esc(x.name)}</span></button>`).join('')}</div></section>` : ''}`;
  }

  if (id === 'pulse') return `<section class="lk lk-pulse">
    <h1 class="lk-greet">Hey${who ? ' ' + esc(first) : ''}, ${st.nightPct >= 40 ? 'it’s a <mark>late-night</mark> kind of mood.' : `here’s your <mark>${esc(month)}</mark> so far.`}</h1>
    <div class="lk-bento">
      <div class="lk-tile lk-t1"><span class="lk-sticker">${A[0] ? 'On repeat' : 'Hi!'}</span>${art()}<div class="lk-npt">${npText('Now playing')}</div>${prog()}${ctl('', true)}</div>
      <div class="lk-tile lk-t2"><span class="lk-kick">This week</span><b class="lk-num">${fmtMin(st.weekMin)}</b><span>of music</span><div class="lk-mini">${st.weekDays.map((m, i) => `<i style="--v:${Math.max(0.06, m / Math.max(1, ...st.weekDays)).toFixed(2)}" class="${i === 6 ? 'today' : ''}"></i>`).join('')}</div></div>
      <div class="lk-tile lk-t3"><span class="lk-kick">Streak</span><b class="lk-num">${st.streak}</b><span>day${st.streak === 1 ? '' : 's'} in a row</span></div>
      <button class="lk-tile lk-t4" data-lk="discover"><span class="lk-sticker">Fresh Mondays</span><span class="lk-kick">Made for you</span><b class="lk-num">Discover Mix</b><span>New artists picked from the ones you love</span></button>
      <div class="lk-tile lk-t5"><span class="lk-kick">Up next</span><div data-np-q="list" data-n="3"></div></div>
      <div class="lk-tile lk-t6"><span class="lk-kick">Your top artists lately</span><div class="lk-chips">${A.slice(0, 8).map((a, i) => `<button class="lk-chip${i ? '' : ' on'}" data-lk="${a.id ? 'artist' : 'search'}" data-id="${esc(a.id)}" data-q="${esc(a.name)}">${esc(a.name)}</button>`).join('') || '<span>Nothing yet</span>'}</div></div>
    </div></section>`;

  if (id === 'headliner') {
    const tiers = [[0, 1, 120], [1, 4, 54], [4, 8, 36], [8, 13, 27], [13, 19, 21]];
    const lines = tiers.map(([a, b]) => A.slice(a, b)).filter(x => x.length).map((names, i) => `<div class="lk-line" style="--s:${tiers[i][2]}px">${names.map(n => `<button data-lk="${n.id ? 'artist' : 'search'}" data-id="${esc(n.id)}" data-q="${esc(n.name)}">${esc(n.name)}</button>`).join('<i>·</i>')}</div>`).join('');
    return `<section class="lk lk-headliner"><div class="lk-poster">
      <span class="lk-kick">${esc(month)} ${new Date().getFullYear()} · your headphones · all month</span><span class="lk-who">${first ? esc(first.toUpperCase()) + '’S' : 'YOUR'} LINEUP</span><i class="lk-rule"></i>
      ${lines || '<div class="lk-line" style="--s:60px"><button>Your lineup</button></div><p>Play some music and your top artists get top billing.</p>'}
      ${A.length > 19 ? `<span class="lk-more">+ ${A.length - 19} more artists you played this month</span>` : ''}
      <div class="lk-row"><button class="lk-tbtn lk-main" data-lk="stats">See the full lineup</button><button class="lk-tbtn" data-lk="wrapped">Your Wrapped</button></div></div>
      <div class="lk-side"><div class="lk-ticket"><div class="lk-npt">${npText('Now on stage')}${prog()}${ctl()}</div><span class="lk-stub" aria-hidden="true">ADMIT ONE</span></div>
      <div class="lk-sets"><span class="lk-kick">Set times · up next</span><div data-np-q="set" data-n="7"></div></div></div></section>`;
  }

  if (id === 'dailyspin') {
    const s = Sg[0], date = new Date().toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
    return `<section class="lk lk-dailyspin">
      <div class="lk-mast"><span>Your edition · free</span><b>The Daily Spin</b><span>${esc(date)}</span></div>
      <div class="lk-cols">
        <article class="lk-lead"><span class="lk-kick">Lead story</span>
          <h1>${s ? `“${esc(s.title)}” Reaches ${s.n} Plays This Month; Listener Shows No Sign of Stopping` : 'Local Listener Yet to Press Play; Editors Hopeful'}</h1>
          <p>${s ? `${esc(s.artist)} tops this month’s chart. ${A[0] ? `${esc(A[0].name)} was ${st.share}% of everything played, ` : ''}and ${st.nightPct}% of the listening happened after 10 pm, sources confirm.` : 'More news as it happens.'}</p>
          <div class="lk-np">${art()}<div class="lk-np-t">${npText('Now playing')}${prog()}</div>${ctl()}</div>
          <div class="lk-row"><button class="lk-tbtn" data-lk="lyrics">Read the lyrics</button><button class="lk-tbtn" data-lk="queue">Coming up</button></div></article>
        <div class="lk-side"><span class="lk-kick">The numbers</span>
          <div class="lk-fig"><b>${st.weekMin.toLocaleString()}</b><span>minutes this week</span></div>
          <div class="lk-fig"><b>${A.length}</b><span>artists in the last 30 days</span></div>
          <div class="lk-fig"><b>${st.nightPct}%</b><span>of plays after 10 pm</span></div>
          <div class="lk-fig"><b>${st.streak}</b><span>day listening streak</span></div></div>
        <div class="lk-side"><span class="lk-kick">The charts</span>${top5.map((x, i) => `<button class="lk-li" data-lk="song" data-uri="${esc(x.uri)}" data-q="${esc(x.artist + ' ' + x.title)}"><b>${i + 1}. ${esc(x.title)}</b><span>${esc(x.artist)} · ${x.n} plays</span></button>`).join('') || '<p>No charts yet.</p>'}
          <span class="lk-kick lk-mt">Up next</span><div data-np-q="side" data-n="3"></div></div>
      </div>
      ${pls.length ? `<div class="lk-ads"><span class="lk-kick">Classifieds</span>${pls.slice(0, 5).map(p => `<button class="lk-ad" data-lk="playlist" data-id="${esc(p.id)}"><b>${esc(p.name.toUpperCase())}</b><span>${(p.items?.total ?? p.tracks?.total) ? `${(p.items?.total ?? p.tracks?.total)} songs. ` : ''}${p.owner?.id === X.me ? 'Your playlist.' : 'Ask for it by name.'}</span></button>`).join('')}</div>` : ''}</section>`;
  }

  if (id === 'room') return `<section class="lk lk-room"><div class="lk-room-top">
    <div class="lk-table" aria-hidden="true"><div class="lk-platter"><div class="lk-rec"><div class="lk-label">${art()}</div></div></div><i class="lk-arm"></i></div>
    <div class="lk-npt"><span class="lk-kick">On the platter</span><b class="lk-title" data-np="title"></b><span class="lk-artist" data-np="artist"></span>
      <p class="lk-quote lk-lyrics" hidden>“<span data-np="lyr"></span>”</p>
      ${prog('lk-thumb')}
      <div class="lk-ctl round">${btn('prev', 'prev', 'Previous')}${playBtn()}${btn('next', 'next', 'Next')}<span class="flex1"></span><button class="lk-tbtn" data-lk="next">Flip to side B</button>${btn('like', 'heart', 'Save to Liked Songs', 'lk-tog lk-like lk-ring', 'like')}</div></div></div>
    <div class="lk-shelf-h"><h2>Up next on the turntable</h2><span>your queue, face out</span><button class="lk-tbtn" data-lk="queue">See the whole queue</button></div><div class="lk-shelf" data-np-q="shelf" data-n="8"></div></section>`;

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

  if (id === 'orbit') return `<section class="lk lk-orbit">
    <div class="lk-orb-sys"><i class="lk-orb-r1" aria-hidden="true"></i><i class="lk-orb-r2" aria-hidden="true"></i>
      <div class="lk-orb-spin" data-np-q="orbit" data-n="8"></div>
      <div class="lk-orb-core"><i class="lk-orb-ring" data-np="bar" aria-hidden="true"></i>${art('lk-orb-art')}</div></div>
    <div class="lk-orb-side"><span class="lk-kick">In the center</span><b class="lk-title" data-np="title"></b><span class="lk-artist" data-np="artist"></span>
      <span class="lk-orb-time"><span data-np="cur">0:00</span> / <span data-np="dur">0:00</span></span>
      <div class="lk-ctl">${btn('prev', 'prev', 'Previous', 'lk-ring')}${playBtn('big')}${btn('next', 'next', 'Next', 'lk-ring')}${btn('like', 'heart', 'Save to Liked Songs', 'lk-tog lk-like lk-ring', 'like')}</div>
      <p class="lk-orb-note">Songs coming up circle the one that’s playing, closest first. Click one to jump to it. The ring fills as the song plays.</p>
      ${lyr('lk-orb-lyr')}</div></section>`;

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

  if (id === 'mixtape') return `<section class="lk lk-mixtape"><div class="lk-mx-top">
    <div class="lk-mx-deck"><div class="lk-tape" data-np="play" aria-hidden="true"><div class="lk-label"><i class="lk-st s1"></i><i class="lk-st s2"></i><i class="lk-st s3"></i>
        <b class="lk-mx-t"><span data-np="title"></span> ♥</b><span class="lk-mx-a"><span data-np="artist"></span> · side A</span><em class="lk-mx-side">A</em>
        <div class="lk-window"><i class="lk-reel"></i><i class="lk-reel"></i></div></div><div class="lk-tape-foot"></div><i class="lk-screw a"></i><i class="lk-screw b"></i><i class="lk-screw c"></i><i class="lk-screw d"></i></div>
      <div class="lk-mx-ctl">${btn('prev', 'prev', 'Previous', 'lk-sq')}${playBtn('lk-sq')}${btn('next', 'next', 'Next', 'lk-sq')}${prog()}</div></div>
    <div class="lk-mx-card"><span class="lk-kick">Side A · up next</span><div data-np-q="tape" data-n="7"></div><button class="lk-mx-flip" data-lk="queue">← flip for side B</button></div></div>
    <div class="lk-mx-make"><b>Make a tape</b><span>Pick some songs and name it. It becomes a playlist you can share.</span><button class="lk-tbtn lk-main" data-lk="newtape">Start a mixtape</button></div></section>`;

  return '';
}
