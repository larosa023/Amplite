// Quick search (Ctrl+K): one box for songs, artists, albums, playlists, pages and commands.
// What's on this PC (pages, commands, your playlists) shows as you type; Spotify's results join a moment later.
let ctx = null, el = null, input, listEl, rows = [], sel = 0, moved = false, token = 0, timer = 0, back = null, waiting = null;

const plain = v => String(v || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, '').trim();
function score(name, q) {
  const n = plain(name); if (!q) return 0;
  if (n === q) return 5; if (n.startsWith(q)) return 4;
  if (n.split(/[^\p{L}\p{N}]+/u).some(w => w.startsWith(q))) return 3;
  return q.length > 2 && n.includes(q) ? 1 : 0;
}
const best = (list, q, n) => list.map((r, i) => ({ r, i, s: Math.max(score(r.title, q), ...(r.also || []).map(a => score(a, q) - 0.5)) }))
  .filter(x => x.s > 0).sort((a, b) => b.s - a.s || a.i - b.i).slice(0, n).map(x => x.r);

const recent = () => (ctx.store.get('qkRecent', []) || []).filter(r => r && typeof r.uri === 'string');
function remember(r) {
  if (!r.uri) return;
  ctx.store.set('qkRecent', [{ uri: r.uri, title: r.title, sub: r.sub, image: r.image || '' }, ...recent().filter(x => x.uri !== r.uri)].slice(0, 6));
}
// A Spotify thing as a row. Songs play; everything else opens (Ctrl+Enter plays it instead, or queues a song).
function thing(uri, title, sub, image) {
  const [, kind, id] = uri.split(':');
  if (kind === 'track') return { uri, title, sub, image, icon: 'music', act: 'Play', alt: 'Add to queue', run: () => ctx.playUris([uri], 0), run2: () => ctx.addToQueue(uri) };
  return { uri, title, sub, image, round: kind === 'artist', icon: kind === 'artist' ? 'user' : 'disc', act: 'Open', alt: 'Play', run: () => ctx.navigate(kind, id), run2: () => ctx.playContext(uri) };
}
const playlistRow = p => thing('spotify:playlist:' + p.id, p.name, 'Playlist' + (p.owner?.display_name ? ' · ' + p.owner.display_name : ''), ctx.img(p.images, 64));

function draw(sections) {
  const { esc, svg } = ctx, keep = moved ? rows[sel]?.key : null;
  rows = []; let h = '';
  for (const [name, list] of sections) {
    if (!list.length) continue;
    h += `<div class="qk-sec" role="presentation">${esc(name)}</div>`;
    for (const r of list) {
      r.key = r.uri || 'c:' + r.title; const i = rows.push(r) - 1;
      h += `<div class="qk-row" id="qk${i}" role="option" data-qk="${i}">${r.image ? `<img class="${r.round ? 'round' : ''}" src="${esc(r.image)}" alt="">` : `<span class="qk-ic ${r.round ? 'round' : ''}">${svg(r.icon)}</span>`}
        <span class="qk-t"><b>${esc(r.title)}</b>${r.sub ? `<small>${esc(r.sub)}</small>` : ''}</span>
        <span class="qk-hint">${r.run2 ? `<kbd>Ctrl ↵</kbd> ${esc(r.alt)}` : ''}<kbd>↵</kbd> ${esc(r.act || 'Go')}</span></div>`;
    }
  }
  listEl.innerHTML = h;
  const k = keep ? rows.findIndex(r => r.key === keep) : -1; pick(k >= 0 ? k : 0, false);
}
function pick(i, scroll = true) {
  sel = rows.length ? (i + rows.length) % rows.length : 0;
  listEl.querySelectorAll('.qk-row').forEach((x, j) => { x.classList.toggle('on', j === sel); x.setAttribute('aria-selected', j === sel); });
  const cur = listEl.querySelector(`#qk${sel}`);
  if (cur) { input.setAttribute('aria-activedescendant', cur.id); if (scroll) cur.scrollIntoView({ block: 'nearest' }); } else input.removeAttribute('aria-activedescendant');
}
function note(t) { listEl.insertAdjacentHTML('beforeend', `<p class="qk-note">${ctx.esc(t)}</p>`); }

function update() {
  const raw = input.value.trim(), q = plain(raw), my = ++token;
  clearTimeout(timer); waiting = null;
  const pls = (ctx.S.playlists || []).filter(Boolean).map(playlistRow), cmds = ctx.commands();
  if (!q) {
    draw([['Recent', recent().map(r => thing(r.uri, r.title, r.sub, r.image))], ['Your playlists', pls.slice(0, 5)], ['Go to', cmds.filter(c => c.page).slice(0, 5)]]);
    return;
  }
  const here = [['Amplite', best(cmds, q, 4)], ['Your playlists', best(pls, q, 4)]];
  draw(here);
  if (raw.length < 2) return;
  note('Searching Spotify…');
  timer = setTimeout(async () => {
    let d; try { d = await ctx.searchApi(raw, 'track,artist,album,playlist'); } catch (e) {
      if (my !== token || !el) return; waiting = null; draw(here); note(e?.status === 429 ? 'Spotify is busy. Try again in a moment.' : 'Couldn’t reach Spotify.'); return;
    }
    if (my !== token || !el) return;
    const list = k => (d[k]?.items || []).filter(x => x?.uri), im = x => ctx.img(x.images, 64), mine = new Set(pls.map(p => p.uri));
    const names = a => (a || []).map(x => x.name).join(', ');
    draw([...here,
      ['Songs', list('tracks').slice(0, 5).map(t => thing(t.uri, t.name, names(t.artists), ctx.img(t.album?.images, 64)))],
      ['Artists', list('artists').slice(0, 3).map(a => thing(a.uri, a.name, 'Artist', im(a)))],
      ['Albums', list('albums').slice(0, 3).map(a => thing(a.uri, a.name, 'Album · ' + names(a.artists), im(a)))],
      ['Playlists', list('playlists').filter(p => !mine.has(p.uri)).slice(0, 2).map(p => thing(p.uri, p.name, 'Playlist' + (p.owner?.display_name ? ' · ' + p.owner.display_name : ''), im(p)))]]);
    if (!rows.length) note(`Nothing found for “${raw}”.`);
    if (waiting && rows.length) { const w = waiting; waiting = null; go(w.alt); }
    waiting = null;
  }, 220);
}
function go(alt = false) {
  const r = rows[sel];
  if (!r) { if (input.value.trim().length > 1) waiting = { alt }; return; } // Enter before the results are in: run the first one when they are
  close(); remember(r);
  (alt && r.run2 ? r.run2 : r.run)();
}
export function close() {
  if (!el) return false;
  clearTimeout(timer); token++; waiting = null; el.remove(); el = null; rows = [];
  if (back?.isConnected) back.focus?.({ preventScroll: true }); back = null;
  return true;
}
export const isOpen = () => !!el;
export function open(c) {
  if (el) { close(); return; }
  ctx = c; moved = false; back = document.activeElement;
  el = document.createElement('div'); el.id = 'quick'; el.className = 'modal qk';
  el.innerHTML = `<div class="qk-card" role="dialog" aria-modal="true" aria-label="Quick search">
    <label class="qk-top">${ctx.svg('search')}<input type="text" placeholder="Search songs, artists, playlists, or type a command" spellcheck="false" autocomplete="off" role="combobox" aria-expanded="true" aria-controls="qkList" aria-autocomplete="list" maxlength="200"><kbd>Esc</kbd></label>
    <div class="qk-list" id="qkList" role="listbox" aria-label="Results"></div></div>`;
  document.body.append(el);
  input = el.querySelector('input'); listEl = el.querySelector('.qk-list');
  input.addEventListener('input', () => { moved = false; update(); });
  // Keys stay in here, so typing a space doesn't pause the music.
  el.addEventListener('keydown', e => {
    e.stopPropagation();
    const k = e.key;
    if (k === 'Escape' || ((e.ctrlKey || e.metaKey) && k.toLowerCase() === 'k')) { e.preventDefault(); close(); }
    else if (k === 'ArrowDown' || k === 'ArrowUp') { e.preventDefault(); moved = true; pick(sel + (k === 'ArrowDown' ? 1 : -1)); }
    else if (k === 'Enter' && !e.isComposing) { e.preventDefault(); go(e.ctrlKey || e.metaKey); }
    else if (k === 'Tab') e.preventDefault();
  });
  listEl.addEventListener('mousemove', e => { const r = e.target.closest('.qk-row'); if (r && +r.dataset.qk !== sel) { moved = true; pick(+r.dataset.qk, false); } });
  el.addEventListener('mousedown', e => { if (e.target === el) { e.preventDefault(); close(); } else if (!e.target.closest('input')) e.preventDefault(); });
  el.addEventListener('click', e => { e.stopPropagation(); const r = e.target.closest('.qk-row'); if (r) { sel = +r.dataset.qk; go(e.ctrlKey || e.metaKey); } });
  update(); input.focus();
}
