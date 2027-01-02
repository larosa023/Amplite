import { stagger, dropIn, pop, calm, drawCheck } from './motion.js';
const TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path pathLength="1" d="M5 12l5 5 9-10"/></svg>';
const rise = el => { if (!calm() && el) el.animate([{ transform: 'translateY(16px) scale(.98)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)' }); };
// Import a playlist from YouTube (or YouTube Music) or Apple Music, or from a pasted list of songs.
// Each song is looked up on Spotify; the ones it can't be sure of are marked so you can check them,
// and the ones it can't find are listed. Then it becomes a playlist in your Spotify.
let X = null;
const plain = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
  .replace(/\s*[([](feat|ft|with|prod)\.?[^)\]]*[)\]]/g, '').replace(/\s+-\s+(remaster(ed)?|single|radio edit|mono|stereo).*$/, '').replace(/&/g, 'and').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
// How alike two names are, 0 to 1 (shared words, so word order and extra words matter less).
function alike(a, b) {
  const x = new Set(plain(a).split(' ').filter(Boolean)), y = new Set(plain(b).split(' ').filter(Boolean));
  if (!x.size || !y.size) return 0;
  let n = 0; for (const w of x) if (y.has(w)) n++;
  return (2 * n) / (x.size + y.size);
}
function score(t, s) {
  const ti = alike(t.name, s.title), ar = Math.max(0, ...t.artists.map(a => alike(a.name, s.artist || '')));
  const contains = plain(s.title).includes(plain(t.name)) || plain(t.name).includes(plain(s.title)) ? 0.15 : 0;
  return Math.min(1, ti * 0.6 + (s.artist ? ar * 0.4 : 0.25) + contains);
}
async function match(s) {
  const qs = [s.artist ? `track:"${s.title.replace(/"/g, '')}" artist:"${s.artist.split(/,|&| x | and /i)[0].replace(/"/g, '').trim()}"` : '', `${s.artist || ''} ${s.title}`.trim()].filter(Boolean);
  let best = null;
  for (const q of qs) {
    let items = [];
    try { const d = await X.api('/search', { bg: true, query: { q, type: 'track', limit: 5, market: 'from_token' } }); items = (d?.tracks?.items || []).map(X.norm).filter(t => t?.playable); }
    catch (e) { if (e.status === 429) throw e; }
    for (const t of items) { const sc = score(t, s); if (!best || sc > best.sc) best = { t, sc }; }
    if (best?.sc >= 0.8) break;
  }
  return best && best.sc >= 0.45 ? best : null;
}
// "Artist - Title" per line, or a CSV with title/artist columns (like an export from another app).
function parseText(text) {
  const lines = String(text || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean).slice(0, 5000);
  if (!lines.length) return [];
  const csv = l => { const out = []; let cur = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if ((ch === ',' || ch === ';' || ch === '\t') && !q) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out.map(x => x.trim()); };
  const head = csv(lines[0]).map(h => h.toLowerCase());
  const ti = head.findIndex(h => /^(track|song|title|name|track name|song name)$/.test(h)), ai = head.findIndex(h => /^(artist|artists|artist name|artist name\(s\)|band)$/.test(h));
  if (ti >= 0 && ai >= 0) return lines.slice(1).map(csv).map(c => ({ title: c[ti] || '', artist: (c[ai] || '').split(/;|\|/)[0] })).filter(s => s.title);
  return lines.map(l => l.replace(/^\d+[.)]\s*/, '')).map(l => {
    const m = l.match(/^(.+?)\s+[-–—]\s+(.+)$/) || l.match(/^(.+?)\s+by\s+(.+)$/i);
    if (!m) return { title: l, artist: '' };
    return /\s+by\s+/i.test(l) && !/\s[-–—]\s/.test(l) ? { title: m[1], artist: m[2] } : { artist: m[1], title: m[2] };
  }).filter(s => s.title);
}
const M = { songs: [], found: [], name: '', source: '', busy: false, run: 0 };
function rowHTML(s, i) {
  const { esc, svg } = X, f = M.found[i];
  if (f === undefined) return `<div class="im-row wait" data-im="${i}"><span class="im-from"><b>${esc(s.title)}</b><small>${esc(s.artist || '')}</small></span><span class="im-arrow">${svg('right')}</span><span class="im-to muted">Looking…</span></div>`;
  if (!f) return `<div class="im-row miss" data-im="${i}"><span class="im-from"><b>${esc(s.title)}</b><small>${esc(s.artist || '')}</small></span><span class="im-arrow">${svg('right')}</span><span class="im-to muted">Not on Spotify</span></div>`;
  const sure = f.sc >= 0.75;
  return `<label class="im-row ${sure ? 'ok' : 'check'}" data-im="${i}"><span class="im-from"><b>${esc(s.title)}</b><small>${esc(s.artist || '')}</small></span>${sure ? `<span class="im-arrow im-ok" title="Found">${TICK}</span>` : `<span class="im-arrow">${svg('right')}</span>`}
    <span class="im-to">${f.t.album?.image ? `<img src="${esc(f.t.album.image)}" alt="" loading="lazy">` : ''}<span><b>${esc(f.t.name)}</b><small>${esc(f.t.artists.map(a => a.name).join(', '))}</small></span>${sure ? '' : '<em class="im-chk">Check</em>'}</span>
    <input type="checkbox" ${f.off ? '' : 'checked'} data-im-on="${i}" aria-label="Include"></label>`;
}
function stats() {
  const done = M.found.filter(x => x !== undefined).length, ok = M.found.filter(Boolean).length, unsure = M.found.filter(f => f && f.sc < 0.75).length;
  return { done, ok, unsure, miss: done - ok };
}
function paintProgress(box) {
  const st = stats(), n = M.songs.length;
  box.querySelector('#imBar i').style.width = (n ? st.done / n * 100 : 0) + '%';
  box.querySelector('#imSum').innerHTML = M.busy ? `Matching ${st.done} of ${n} songs…` : `<b>${st.ok}</b> of ${n} found on Spotify${st.unsure ? ` · ${st.unsure} to check` : ''}${st.miss ? ` · ${st.miss} not found` : ''}`;
  const go = box.querySelector('#imSave'); go.disabled = M.busy || !st.ok;
}
async function run(box) {
  const my = ++M.run; M.busy = true; M.found = new Array(M.songs.length);
  const list = box.querySelector('#imList');
  list.innerHTML = M.songs.slice(0, 400).map(rowHTML).join('') + (M.songs.length > 400 ? `<p class="muted small-note">…and ${M.songs.length - 400} more</p>` : '');
  stagger(list.querySelectorAll('.im-row'), { dy: 8, step: 15, max: 600, dur: 260 });
  box.querySelector('#imStep2').hidden = false; box.querySelector('#imStep1').hidden = true;
  paintProgress(box);
  let i = 0, stop = false;
  const work = async () => {
    while (i < M.songs.length && !stop && my === M.run) {
      const j = i++;
      try { M.found[j] = await match(M.songs[j]); } catch { stop = true; M.found[j] = null; X.toast('Spotify asked Amplite to slow down. The rest can be matched in a minute: press Match again.'); }
      if (my !== M.run) return;
      const el = list.querySelector(`[data-im="${j}"]`); if (el) { el.outerHTML = rowHTML(M.songs[j], j); const n = list.querySelector(`[data-im="${j}"]`); if (n && M.found[j]) { pop(n.querySelector('.im-to img')); drawCheck(n.querySelector('.im-ok path'), 120); } }
      paintProgress(box);
    }
  };
  await Promise.all([work(), work(), work()]);
  if (my !== M.run) return;
  M.busy = false; paintProgress(box);
}
async function save(box) {
  const uris = [], seen = new Set();
  M.found.forEach(f => { if (f && !f.off && !seen.has(f.t.uri)) { seen.add(f.t.uri); uris.push(f.t.uri); } });
  if (!uris.length) return;
  const name = box.querySelector('#imName').value.trim() || M.name || 'Imported playlist';
  const b = box.querySelector('#imSave'); b.disabled = true; b.textContent = 'Making the playlist…';
  try {
    const pl = await X.api('/me/playlists', { method: 'POST', body: { name, public: false, description: `Imported from ${M.source} with Amplite.` } });
    for (let k = 0; k < uris.length; k += 100) await X.addToPlaylist(pl.id, uris.slice(k, k + 100));
    await X.refreshPlaylists?.();
    box.classList.add('hidden');
    X.toast(`Created “${name}” with ${uris.length} songs`, { label: 'Open', run: () => X.navigate('playlist', pl.id) });
  } catch (e) { b.disabled = false; b.textContent = 'Make the playlist'; X.toast(e.status === 403 ? 'Amplite needs permission to make playlists. Log out and in again.' : `Couldn’t make the playlist (${e.message}).`); }
}
export function openImport(ctx) {
  X = ctx;
  let m = document.getElementById('importBox');
  const { svg } = X;
  if (!m) {
    m = document.createElement('div'); m.className = 'modal'; m.id = 'importBox';
    m.innerHTML = `<div class="modal-card im-card" role="dialog" aria-modal="true" aria-label="Import a playlist"><header class="modal-head"><h2>${svg('import')} Import a playlist</h2><button class="round-btn" data-im-x title="Close">${svg('x')}</button></header>
      <div class="im-body">
        <div id="imStep1">
          <div class="seg im-tabs"><button class="on" data-im-tab="link">From a link</button><button data-im-tab="text">Paste a list</button></div>
          <div data-im-pane="link"><p class="muted">Paste the link to a public playlist on YouTube, YouTube Music or Apple Music.</p>
            <div class="im-in"><input class="set-text" id="imUrl" placeholder="https://music.apple.com/… or https://www.youtube.com/playlist?list=…" autocomplete="off" spellcheck="false"><button class="btn primary" id="imFetch">Get the songs</button></div></div>
          <div data-im-pane="text" hidden><p class="muted">One song per line, like <b>Artist - Song</b>, or paste a spreadsheet with Title and Artist columns.</p>
            <textarea id="imText" class="set-text im-text" rows="9" placeholder="Wisp - Your Face&#10;beabadoobee - Coffee" spellcheck="false"></textarea><button class="btn primary" id="imParse">Match these songs</button></div>
          <p class="im-err" id="imErr" hidden></p>
        </div>
        <div id="imStep2" hidden>
          <div class="im-head"><input class="set-text" id="imName" maxlength="100" aria-label="Playlist name"><button class="btn primary" id="imSave" disabled>Make the playlist</button></div>
          <div class="im-bar" id="imBar"><i></i></div><p class="muted" id="imSum"></p>
          <div class="im-list" id="imList"></div>
          <button class="btn ctl" id="imBack">${svg('left')} Import something else</button>
        </div>
      </div></div>`;
    document.body.append(m);
    const err = t => { const e = m.querySelector('#imErr'); e.textContent = t || ''; e.hidden = !t; };
    const begin = (songs, name, source) => {
      if (!songs.length) return err('No songs found there.');
      err(''); M.songs = songs.slice(0, 2000); M.name = name; M.source = source;
      m.querySelector('#imName').value = name;
      run(m);
    };
    m.addEventListener('click', async e => {
      if (e.target === m || e.target.closest('[data-im-x]')) { M.run++; M.busy = false; m.classList.add('hidden'); return; }
      const tab = e.target.closest('[data-im-tab]');
      if (tab) { m.querySelectorAll('[data-im-tab]').forEach(b => b.classList.toggle('on', b === tab)); m.querySelectorAll('[data-im-pane]').forEach(p => { p.hidden = p.dataset.imPane !== tab.dataset.imTab; }); return; }
      if (e.target.closest('#imFetch')) {
        const b = e.target.closest('#imFetch'), url = m.querySelector('#imUrl').value.trim(); if (!url) return;
        b.disabled = true; b.textContent = 'Getting the songs…'; err('');
        const r = await window.amplite.extras('import', { url }).catch(x => ({ ok: false, error: x.message }));
        b.disabled = false; b.textContent = 'Get the songs';
        if (!r?.ok) return err(r?.error || 'Couldn’t read that playlist.');
        return begin(r.songs, r.name, r.source);
      }
      if (e.target.closest('#imParse')) return begin(parseText(m.querySelector('#imText').value), 'Imported playlist', 'a pasted list');
      if (e.target.closest('#imBack')) { M.run++; M.busy = false; m.querySelector('#imStep1').hidden = false; m.querySelector('#imStep2').hidden = true; return; }
      if (e.target.closest('#imSave')) return save(m);
    });
    m.addEventListener('change', e => { const c = e.target.closest('[data-im-on]'); if (c) { const f = M.found[+c.dataset.imOn]; if (f) f.off = !c.checked; } });
    m.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'imUrl') m.querySelector('#imFetch').click(); if (e.key === 'Escape') { M.run++; m.classList.add('hidden'); } });
  }
  m.classList.remove('hidden');
  m.querySelector('#imStep1').hidden = false; m.querySelector('#imStep2').hidden = true;
  rise(m.querySelector('.modal-card'));
  setTimeout(() => m.querySelector('#imUrl')?.focus(), 50);
}
// Used by setlists too: each song looked up on Spotify, three at a time. onEach(i, found) as each one is done;
// found is { t, sc } or null. Stops early (and says so) if Spotify asks Amplite to slow down.
export async function matchSongs(ctx, songs, onEach, still = () => true) {
  X = ctx;
  const found = new Array(songs.length); let i = 0, slowed = false;
  const work = async () => {
    while (i < songs.length && !slowed && still()) {
      const j = i++;
      try { found[j] = await match(songs[j]); } catch { slowed = true; found[j] = null; }
      if (still()) onEach?.(j, found[j]);
    }
  };
  await Promise.all([work(), work(), work()]);
  return { found, slowed };
}
export { parseText };
export const _test = { parseText, alike, score };
