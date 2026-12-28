import { stagger, pop, dropIn, binDrop, calm } from './motion.js';
const rise = el => { if (!calm() && el) el.animate([{ transform: 'translateY(16px) scale(.98)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)' }); };
// Smart playlists: rules like "shoegaze I haven't played in a month" or "4 stars and up, 120 to 140
// BPM". Each one is a real playlist in your Spotify that Amplite refills by itself once a day, and
// whenever you open it. Built from the songs you've played in Amplite, your Liked Songs, or both.
let X = null;
const FIELDS = {
  artist: { name: 'Artist', ops: [['is', 'is'], ['not', 'isn’t'], ['has', 'contains']], kind: 'text', ph: 'Artist name' },
  genre: { name: 'Genre', ops: [['has', 'contains'], ['not', 'doesn’t contain']], kind: 'text', ph: 'shoegaze, dream pop…' },
  plays: { name: 'Times played', ops: [['ge', 'at least'], ['le', 'at most']], kind: 'num', unit: 'times', def: 5 },
  last: { name: 'Last played', ops: [['within', 'in the last'], ['before', 'not in the last']], kind: 'num', unit: 'days', def: 30 },
  first: { name: 'First played', ops: [['within', 'in the last']], kind: 'num', unit: 'days', def: 30 },
  rating: { name: 'Your rating', ops: [['ge', 'at least'], ['none', 'not rated']], kind: 'stars', def: 4 },
  liked: { name: 'Liked Songs', ops: [['yes', 'is in it'], ['no', 'isn’t in it']], kind: 'none' },
  added: { name: 'Liked', ops: [['within', 'in the last']], kind: 'num', unit: 'days', def: 30 },
  tempo: { name: 'Tempo', ops: [['between', 'between']], kind: 'range', unit: 'BPM', def: [110, 140] },
  year: { name: 'Released', ops: [['between', 'between']], kind: 'range', unit: '', def: [2000, new Date().getFullYear()] },
};
const ORDERS = [['plays', 'Most played'], ['recent', 'Played most recently'], ['oldest', 'Not played for longest'], ['rating', 'Highest rated'], ['liked', 'Liked most recently'], ['tempo', 'Tempo, slow to fast'], ['random', 'Shuffled']];
const SOURCES = [['both', 'Played + Liked Songs'], ['played', 'Songs you’ve played'], ['liked', 'Liked Songs']];
const defs = () => X.store.get('smart', []) || [];
const saveDefs = d => X.store.set('smart', d);
const keyOf = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/* ---------------- building ---------------- */
let LIKED = null, likedT = 0;
async function liked() {
  if (LIKED && Date.now() - LIKED.at < 10 * 60000) return LIKED.map;
  const items = await X.pageAll('/me/tracks', { limit: 50 }, 10000).catch(() => []);
  const map = new Map();
  for (const it of items) { const t = X.norm(it?.track); if (t?.playable) map.set(t.uri, { t, added: Date.parse(it.added_at) || 0, year: +(it.track.album?.release_date || '').slice(0, 4) || 0 }); }
  LIKED = { at: Date.now(), map };
  clearTimeout(likedT); likedT = setTimeout(() => { LIKED = null; }, 10 * 60000); // let the big list go
  return map;
}
const GEN = { cache: null };
const genreCache = () => GEN.cache ??= X.store.get('genreCache', {}) || {};
async function genres(ids) {
  const c = genreCache(), want = [...new Set(ids.filter(id => id && !(id in c)))];
  for (let i = 0; i < want.length && i < 1000; i += 50) {
    try { const d = await X.api('/artists', { bg: true, query: { ids: want.slice(i, i + 50).join(',') } }); for (const a of d?.artists || []) if (a?.id) c[a.id] = (a.genres || []).join('|'); }
    catch (e) { if (e.status === 429) break; }
  }
  const k = Object.keys(c); if (k.length > 6000) k.slice(0, k.length - 6000).forEach(x => delete c[x]);
  X.store.set('genreCache', c);
  return c;
}
async function years(uris, pool) {
  const need = uris.filter(u => !pool.get(u).year).map(u => u.split(':')[2]).slice(0, 1500);
  for (let i = 0; i < need.length; i += 50) {
    try { const d = await X.api('/tracks', { bg: true, query: { ids: need.slice(i, i + 50).join(',') } }); for (const t of d?.tracks || []) { const p = t && pool.get(t.uri); if (p) p.year = +(t.album?.release_date || '').slice(0, 4) || 0; } }
    catch (e) { if (e.status === 429) break; }
  }
}
function test(r, s, ctx) {
  const v = r.v, f = r.f;
  if (f === 'artist') { const names = s.artists.map(keyOf), q = keyOf(v); if (!q) return true; return r.op === 'is' ? names.includes(q) : r.op === 'not' ? !names.includes(q) : names.some(n => n.includes(q)); }
  if (f === 'genre') { const g = s.artistIds.map(id => ctx.gen[id] || '').join('|').toLowerCase(), qs = String(v || '').toLowerCase().split(',').map(x => x.trim()).filter(Boolean); if (!qs.length) return true; const hit = qs.some(q => g.includes(q)); return r.op === 'not' ? !hit : hit; }
  if (f === 'plays') return r.op === 'ge' ? s.plays >= +v : s.plays <= +v;
  if (f === 'last') { if (!s.last) return r.op === 'before'; const days = (Date.now() / 1000 - s.last) / 86400; return r.op === 'within' ? days <= +v : days > +v; }
  if (f === 'first') return !!s.first && (Date.now() / 1000 - s.first) / 86400 <= +v;
  if (f === 'rating') { const st = X.ratingOf(s.uri); return r.op === 'none' ? !st : st >= +v; }
  if (f === 'liked') return r.op === 'yes' ? s.liked : !s.liked;
  if (f === 'added') return !!s.added && (Date.now() - s.added) / 864e5 <= +v;
  if (f === 'tempo') { const b = X.featureOf(s.id)?.[0]; return !!b && b >= +v[0] && b <= +v[1]; }
  if (f === 'year') return !!s.year && s.year >= +v[0] && s.year <= +v[1];
  return true;
}
export async function build(def, say = () => {}) {
  const rules = (def.rules || []).filter(r => FIELDS[r.f]);
  const needLiked = def.source !== 'played' || rules.some(r => r.f === 'liked' || r.f === 'added');
  const pool = new Map();
  if (def.source !== 'liked') {
    say('Reading your history…');
    for (const h of await X.histItems()) {
      if (!h.uri || !/^spotify:track:/.test(h.uri)) continue;
      let s = pool.get(h.uri);
      if (!s) pool.set(h.uri, s = { uri: h.uri, id: h.uri.split(':')[2], name: h.title, artists: h.artists?.length ? h.artists : [h.artist], artistIds: h.artistIds || [], image: h.image, plays: 0, first: h.ts, last: 0, liked: false, added: 0, year: 0 });
      s.plays++; s.last = Math.max(s.last, h.ts); s.first = Math.min(s.first, h.ts);
    }
  }
  if (needLiked) {
    say('Reading your Liked Songs…');
    const lk = await liked();
    for (const [uri, x] of lk) {
      let s = pool.get(uri);
      if (!s) { if (def.source === 'played') continue; pool.set(uri, s = { uri, id: x.t.id, name: x.t.name, artists: x.t.artists.map(a => a.name), artistIds: x.t.artists.map(a => a.id).filter(Boolean), image: x.t.album?.image, plays: 0, first: 0, last: 0, liked: true, added: x.added, year: x.year }); }
      s.liked = true; s.added = x.added; s.year ||= x.year;
    }
  }
  let list = [...pool.values()].filter(s => !X.isBlocked({ uri: s.uri, artists: s.artists.map((n, i) => ({ name: n, id: s.artistIds[i] })) }));
  const ctx = { gen: {} };
  if (rules.some(r => r.f === 'genre')) { say('Looking up genres…'); ctx.gen = await genres(list.flatMap(s => s.artistIds.slice(0, 2))); }
  // Cheap rules first, so the slow lookups below only run for songs still in.
  const cheap = rules.filter(r => !['tempo', 'year'].includes(r.f)), slow = rules.filter(r => ['tempo', 'year'].includes(r.f));
  const all = def.match !== 'any';
  if (all) list = list.filter(s => cheap.every(r => test(r, s, ctx)));
  if (slow.some(r => r.f === 'tempo') || def.order === 'tempo') { say(`Looking up tempo for ${list.length.toLocaleString()} songs…`); await X.features(list.slice(0, 3000).map(s => s.id)); }
  if (slow.some(r => r.f === 'year')) { say('Looking up release years…'); await years(list.map(s => s.uri), pool); }
  list = all ? list.filter(s => slow.every(r => test(r, s, ctx))) : rules.length ? list.filter(s => rules.some(r => test(r, s, ctx))) : list;
  const by = {
    plays: (a, b) => b.plays - a.plays || b.last - a.last, recent: (a, b) => b.last - a.last, oldest: (a, b) => (a.last || 9e12) - (b.last || 9e12),
    rating: (a, b) => X.ratingOf(b.uri) - X.ratingOf(a.uri) || b.plays - a.plays, liked: (a, b) => b.added - a.added,
    tempo: (a, b) => (X.featureOf(a.id)?.[0] || 999) - (X.featureOf(b.id)?.[0] || 999),
  }[def.order];
  if (by) list.sort(by); else for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
  return { count: list.length, songs: list.slice(0, Math.max(1, Math.min(500, +def.limit || 50))) };
}
const describe = def => {
  const r = (def.rules || []).map(x => {
    const F = FIELDS[x.f]; if (!F) return '';
    if (x.f === 'liked') return x.op === 'no' ? 'not in your Liked Songs' : 'in your Liked Songs';
    const op = F.ops.find(o => o[0] === x.op)?.[1] || '';
    const val = F.kind === 'range' ? `${x.v[0]} and ${x.v[1]}${F.unit ? ' ' + F.unit : ''}` : F.kind === 'stars' ? (x.op === 'none' ? '' : `${x.v} stars`) : F.kind === 'none' ? '' : `${x.v}${F.unit ? ' ' + F.unit : ''}`;
    return `${F.name.toLowerCase()} ${op} ${val}`.trim();
  }).filter(Boolean);
  return r.length ? r.join(def.match === 'any' ? ', or ' : ', ') : 'all your songs';
};
export async function refresh(def, { quiet = true } = {}) {
  const r = await build(def);
  const uris = r.songs.map(s => s.uri);
  const desc = `Smart playlist from Amplite: ${describe(def)}. Refreshes by itself every day.`.slice(0, 300);
  let id = def.plId;
  const put = async () => {
    await X.api(`/playlists/${id}/items`, { method: 'PUT', body: { uris: uris.slice(0, 100) } });
    for (let i = 100; i < uris.length; i += 100) await X.api(`/playlists/${id}/items`, { method: 'POST', body: { uris: uris.slice(i, i + 100) } });
    X.playlistChanged?.(id);
  };
  if (id) {
    try { await put(); await X.api(`/playlists/${id}`, { method: 'PUT', body: { name: def.name, description: desc } }).catch(() => {}); }
    catch (e) { if (e.status !== 404 && e.status !== 403) throw e; id = null; }
  }
  if (!id) {
    const pl = await X.api('/me/playlists', { method: 'POST', body: { name: def.name, description: desc, public: false } });
    id = pl.id; await put(); await X.refreshPlaylists?.();
  }
  const all = defs(), d = all.find(x => x.id === def.id); if (d) { d.plId = id; d.at = Date.now(); d.count = uris.length; saveDefs(all); }
  if (!quiet) X.toast(`“${def.name}” has ${uris.length} songs`, { label: 'Open', run: () => X.navigate('playlist', id) });
  return id;
}
// Once a day for each smart playlist, a little after start-up and every few hours after.
let schedT = 0;
export function schedule(ctx) {
  X = ctx;
  clearTimeout(schedT);
  schedT = setTimeout(async () => {
    for (const d of defs()) if (Date.now() - (d.at || 0) > 22 * 3600e3 && !X.rateLimited()) { try { await refresh(d); } catch {} }
    schedule(ctx);
  }, 3 * 60e3 + Math.random() * 60e3);
}
// Opening one of your smart playlists refreshes it when it's more than an hour old, and puts
// "Edit rules" on its page.
export function decorate(ctx, el, id) {
  X = ctx;
  const d = defs().find(x => x.plId === id); if (!d) return;
  const acts = el.querySelector('.actions'); if (!acts || acts.querySelector('[data-smart-edit]')) return;
  acts.insertAdjacentHTML('beforeend', `<button class="pill-btn ghost" data-smart-edit title="Change what goes in this playlist">${X.svg('wand')} Edit rules</button><span class="smart-note muted">Smart playlist · ${X.esc(describe(d))}</span>`);
  acts.querySelector('[data-smart-edit]').onclick = () => openSmart(ctx, d.id);
  pop(acts.querySelector('[data-smart-edit]'));
  if (Date.now() - (d.at || 0) > 3600e3) refresh(d).then(() => { if (X.S.cur?.name === 'playlist' && X.S.cur.arg === id) X.navigate('playlist', id, false); }).catch(() => {});
}

/* ---------------- the editor ---------------- */
const blank = () => ({ id: 'sp' + Date.now().toString(36), name: '', match: 'all', rules: [{ f: 'last', op: 'before', v: 30 }, { f: 'plays', op: 'ge', v: 5 }], source: 'both', order: 'plays', limit: 50 });
function ruleHTML(r, i) {
  const { esc } = X, F = FIELDS[r.f];
  const val = F.kind === 'text' ? `<input class="set-text sp-v" data-sp-v value="${esc(r.v || '')}" placeholder="${esc(F.ph || '')}" spellcheck="false">`
    : F.kind === 'num' ? `<input class="set-text sp-n" type="number" min="0" data-sp-v value="${esc(r.v ?? F.def)}"><span class="muted">${F.unit}</span>`
    : F.kind === 'stars' ? (r.op === 'none' ? '' : `<select data-sp-v>${[1, 2, 3, 4, 5].map(n => `<option value="${n}" ${+r.v === n ? 'selected' : ''}>${'★'.repeat(n)}</option>`).join('')}</select>`)
    : F.kind === 'range' ? `<input class="set-text sp-n" type="number" data-sp-a value="${esc(r.v?.[0] ?? F.def[0])}"><span class="muted">and</span><input class="set-text sp-n" type="number" data-sp-b value="${esc(r.v?.[1] ?? F.def[1])}"><span class="muted">${F.unit}</span>` : '';
  return `<div class="sp-rule" data-sp="${i}"><select data-sp-f>${Object.entries(FIELDS).map(([k, x]) => `<option value="${k}" ${k === r.f ? 'selected' : ''}>${x.name}</option>`).join('')}</select>
    <select data-sp-op>${F.ops.map(([k, t]) => `<option value="${k}" ${k === r.op ? 'selected' : ''}>${t}</option>`).join('')}</select>${val}
    <button class="round-btn sp-x" data-sp-rm title="Remove this rule">${X.svg('x')}</button></div>`;
}
function editorHTML(d) {
  const { esc, svg } = X, opt = (list, v) => list.map(([k, t]) => `<option value="${k}" ${String(k) === String(v) ? 'selected' : ''}>${t}</option>`).join('');
  return `<div class="sp-ed"><input class="set-text sp-name" id="spName" maxlength="100" placeholder="Name, like “Forgotten favourites”" value="${esc(d.name)}">
    <div class="sp-match">Songs that match <select id="spMatch">${opt([['all', 'all'], ['any', 'any']], d.match)}</select> of these rules</div>
    <div class="sp-rules" id="spRules">${d.rules.map(ruleHTML).join('')}</div>
    <button class="btn ctl" id="spAdd">${svg('plus')} Add a rule</button>
    <div class="sp-opts"><label>From <select id="spSource">${opt(SOURCES, d.source)}</select></label><label>Order <select id="spOrder">${opt(ORDERS, d.order)}</select></label><label>Up to <select id="spLimit">${opt([[25, '25 songs'], [50, '50 songs'], [100, '100 songs'], [200, '200 songs'], [500, '500 songs']], d.limit)}</select></label></div>
    <div class="sp-prev" id="spPrev"><span class="muted">Working out which songs match…</span></div>
    <div class="sp-foot">${defs().some(x => x.id === d.id) ? `<button class="btn ctl sp-del" id="spDel">${svg('x')} Delete</button>` : ''}<span class="flex1"></span><button class="btn ctl" id="spBack">${svg('left')} All smart playlists</button><button class="btn primary" id="spSave">${svg('wand')} ${d.plId ? 'Save and refresh' : 'Make the playlist'}</button></div></div>`;
}
const IDEAS = [
  { name: 'Forgotten favourites', rules: [{ f: 'plays', op: 'ge', v: 8 }, { f: 'last', op: 'before', v: 60 }], order: 'plays' },
  { name: 'New to me', rules: [{ f: 'first', op: 'within', v: 30 }], order: 'recent' },
  { name: 'Five stars', rules: [{ f: 'rating', op: 'ge', v: 5 }], order: 'random' },
  { name: 'Running pace', rules: [{ f: 'tempo', op: 'between', v: [150, 180] }, { f: 'liked', op: 'yes' }], order: 'random' },
];
function listHTML() {
  const { esc, svg } = X, all = defs();
  return `<div class="sp-list">${all.length ? all.map(d => `<div class="sp-item" data-sp-id="${esc(d.id)}">${svg('wand')}<div><b>${esc(d.name)}</b><small>${esc(describe(d))}${d.count != null ? ` · ${d.count} songs` : ''}</small></div>
      ${d.plId ? `<button class="btn ctl" data-sp-open>Open</button>` : ''}<button class="btn ctl" data-sp-edit>Edit</button></div>`).join('') : '<p class="muted">No smart playlists yet. Start from one of these, or make your own.</p>'}</div>
    <div class="sp-ideas">${IDEAS.map((d, i) => `<button class="sp-idea" data-sp-idea="${i}">${svg('wand')}<b>${esc(d.name)}</b><small>${esc(describe({ ...d, match: 'all' }))}</small></button>`).join('')}</div>
    <div class="sp-foot"><span class="flex1"></span><button class="btn primary" id="spNew">${svg('plus')} New smart playlist</button></div>`;
}
let CUR = null, prevT = 0, prevRun = 0;
function readForm(m) {
  const d = CUR;
  d.name = m.querySelector('#spName').value.trim(); d.match = m.querySelector('#spMatch').value;
  d.source = m.querySelector('#spSource').value; d.order = m.querySelector('#spOrder').value; d.limit = +m.querySelector('#spLimit').value;
  d.rules = [...m.querySelectorAll('.sp-rule')].map(row => {
    const f = row.querySelector('[data-sp-f]').value, op = row.querySelector('[data-sp-op]').value, F = FIELDS[f];
    const v = F.kind === 'range' ? [+row.querySelector('[data-sp-a]').value || 0, +row.querySelector('[data-sp-b]').value || 0] : F.kind === 'none' ? true : row.querySelector('[data-sp-v]')?.value ?? F.def;
    return { f, op, v: F.kind === 'num' || F.kind === 'stars' ? +v || 0 : v };
  });
  return d;
}
function preview(m) {
  clearTimeout(prevT);
  prevT = setTimeout(async () => {
    const my = ++prevRun, box = m.querySelector('#spPrev'); if (!box) return;
    box.innerHTML = '<span class="nr-spin"></span><span class="muted" id="spSay">Working out which songs match…</span>';
    try {
      const r = await build(readForm(m), t => { const s = box.querySelector('#spSay'); if (s && my === prevRun) s.textContent = t; });
      if (my !== prevRun || !box.isConnected) return;
      box.innerHTML = r.count ? `<b>${r.count.toLocaleString()}</b> song${r.count === 1 ? '' : 's'} match${r.count > r.songs.length ? `, so the playlist gets the first ${r.songs.length}` : ''}
        <div class="sp-covers">${r.songs.slice(0, 8).map(s => s.image ? `<img src="${X.esc(s.image)}" alt="" title="${X.esc(s.name)}">` : '').join('')}</div>`
        : '<span class="muted">No songs match these rules yet.</span>';
      stagger(box.querySelectorAll('.sp-covers img'), { dy: 8, step: 35, dur: 260 });
    } catch (e) { if (my === prevRun) box.innerHTML = `<span class="muted">Couldn’t check just now (${X.esc(e.message)}).</span>`; }
  }, 500);
}
export function openSmart(ctx, editId = null) {
  X = ctx;
  let m = document.getElementById('smartBox');
  if (!m) {
    m = document.createElement('div'); m.className = 'modal'; m.id = 'smartBox';
    m.innerHTML = `<div class="modal-card sp-card" role="dialog" aria-modal="true" aria-label="Smart playlists"><header class="modal-head"><h2>${X.svg('wand')} Smart playlists</h2><button class="round-btn" data-sp-x title="Close">${X.svg('x')}</button></header><div class="sp-body"></div></div>`;
    document.body.append(m);
    const body = () => m.querySelector('.sp-body');
    const edit = d => { CUR = JSON.parse(JSON.stringify(d)); body().innerHTML = editorHTML(CUR); stagger(body().querySelectorAll('.sp-rule'), { dy: 10, step: 40 }); preview(m); setTimeout(() => m.querySelector('#spName')?.focus(), 30); };
    const list = () => { CUR = null; body().innerHTML = listHTML(); stagger(body().querySelectorAll('.sp-item, .sp-idea'), { dy: 12, step: 40 }); };
    m._edit = edit; m._list = list;
    m.addEventListener('click', async e => {
      if (e.target === m || e.target.closest('[data-sp-x]')) { prevRun++; m.classList.add('hidden'); return; }
      if (e.target.closest('#spNew')) return edit(blank());
      const idea = e.target.closest('[data-sp-idea]'); if (idea) return edit({ ...blank(), ...JSON.parse(JSON.stringify(IDEAS[+idea.dataset.spIdea])) });
      const item = e.target.closest('[data-sp-id]');
      if (item) { const d = defs().find(x => x.id === item.dataset.spId); if (!d) return; if (e.target.closest('[data-sp-open]')) { m.classList.add('hidden'); return X.navigate('playlist', d.plId); } if (e.target.closest('[data-sp-edit]')) return edit(d); }
      if (e.target.closest('#spBack')) return list();
      if (e.target.closest('#spAdd')) { readForm(m); CUR.rules.push({ f: 'genre', op: 'has', v: '' }); const box = m.querySelector('#spRules'); box.insertAdjacentHTML('beforeend', ruleHTML(CUR.rules.at(-1), CUR.rules.length - 1)); dropIn(box.lastElementChild); box.lastElementChild.querySelector('input')?.focus(); return; }
      const rm = e.target.closest('[data-sp-rm]');
      if (rm) { const row = rm.closest('.sp-rule'); const go = () => { row.remove(); readForm(m); preview(m); }; binDrop ? (binDrop(row), setTimeout(go, 240)) : go(); return; }
      if (e.target.closest('#spDel')) {
        if (!confirm(`Delete the smart playlist “${CUR.name}”? The playlist stays in your Spotify, but it won’t refresh any more.`)) return;
        saveDefs(defs().filter(x => x.id !== CUR.id)); X.toast('Smart playlist deleted'); return list();
      }
      if (e.target.closest('#spSave')) {
        const d = readForm(m);
        if (!d.name) { m.querySelector('#spName').focus(); return X.toast('Give it a name first.'); }
        const b = e.target.closest('#spSave'); b.disabled = true; b.textContent = 'Filling the playlist…';
        const all = defs(), i = all.findIndex(x => x.id === d.id); if (i >= 0) all[i] = { ...all[i], ...d }; else all.push(d); saveDefs(all);
        try { const id = await refresh(d, { quiet: true }); m.classList.add('hidden'); X.toast(`Created “${d.name}”`, { label: 'Open', run: () => X.navigate('playlist', id) }); }
        catch (err) { b.disabled = false; b.textContent = 'Make the playlist'; X.toast(err.status === 403 ? 'Amplite needs permission to make playlists. Log out and in again.' : `Couldn’t make it (${err.message}).`); }
      }
    });
    m.addEventListener('change', e => {
      const row = e.target.closest('.sp-rule');
      if (row && (e.target.matches('[data-sp-f]') || e.target.matches('[data-sp-op]'))) {
        const i = [...m.querySelectorAll('.sp-rule')].indexOf(row); readForm(m);
        if (e.target.matches('[data-sp-f]')) { const F = FIELDS[CUR.rules[i].f]; CUR.rules[i] = { f: CUR.rules[i].f, op: F.ops[0][0], v: F.def ?? '' }; }
        row.outerHTML = ruleHTML(CUR.rules[i], i);
      }
      if (CUR) preview(m);
    });
    m.addEventListener('input', e => { if (CUR && e.target.closest('.sp-rule, #spName')) preview(m); });
    m.addEventListener('keydown', e => { if (e.key === 'Escape') { prevRun++; m.classList.add('hidden'); } });
  }
  m.classList.remove('hidden');
  rise(m.querySelector('.modal-card'));
  const d = editId && defs().find(x => x.id === editId);
  d ? m._edit(d) : m._list();
}
export const _test = { describe, test, FIELDS };
