import { stagger, pop, backlogFill, backlogStamp, calm } from './motion.js';
// Album backlog: albums you mean to get to, with how far you've got through each. Saved albums you've heard
// less of are here by themselves; add any other album from its page. Play picks up at the first song you
// haven't heard, and ticking an album off moves it to Finished. It all lives on this PC.
const KEY = () => 'backlog';
const lc = s => String(s || '').toLowerCase().replace(/\s*[-–—]\s*(\d{4} )?remaster(ed)?.*$/i, '').replace(/\s*\(.*?\)\s*/g, ' ').trim();

export function makeBacklog(X) {
  const get = () => ({ add: {}, done: {}, hide: {}, ...(X.store.get(KEY(), null) || {}) });
  const put = v => { X.store.set(KEY(), v); X.onChange?.(); };
  const M = { tracks: new Map() }; // album id -> its songs ({ uri, name }), while Amplite is open
  const { esc, svg } = X;

  const has = id => { const d = get(); return !!(d.add[id] || (!d.hide[id] && !d.done[id] && X.savedAlbum?.(id))); };
  const inList = id => { const d = get(); return !!d.add[id] && !d.done[id]; };
  function add(al) {
    if (!al?.id) return;
    const d = get(); delete d.done[al.id]; delete d.hide[al.id];
    d.add[al.id] = { id: al.id, name: al.name || '', artist: (al.artists || []).map(a => a.name).join(', ') || al.artist || '', image: al.image || X.img(al.images, 300) || '', total: al.total_tracks || al.total || 0, at: Date.now() };
    put(d); X.toast(`“${al.name}” is in your backlog`, { label: 'Open', run: () => X.navigate('backlog') });
  }
  function drop(id) { const d = get(); delete d.add[id]; d.hide[id] = Date.now(); put(d); }
  function finish(id, a) { const d = get(); delete d.add[id]; d.done[id] = { at: Date.now(), name: a?.name || '', artist: a?.artist || '', image: a?.image || '' }; put(d); }
  function undo(id, prev) { put(prev); void id; }

  // How much of each album you've heard: its songs that appear in your listening history.
  function heardOf(album, songs, hist) {
    const h = hist.get(album.id); if (!songs?.length) return { n: h?.titles.size || 0, of: album.total || 0, last: h?.last || 0, next: null };
    let n = 0, next = null;
    for (const t of songs) { const yes = h && (h.uris.has(t.uri) || h.titles.has(lc(t.name))); if (yes) n++; else next ||= t; }
    return { n, of: songs.length, last: h?.last || 0, next };
  }
  async function songsOf(id, have) {
    if (have?.length) { M.tracks.set(id, have); return have; }
    if (M.tracks.has(id)) return M.tracks.get(id);
    try { const a = await X.api(`/albums/${id}`, { bg: true }); const s = (a?.tracks?.items || []).map(t => ({ uri: t.uri, name: t.name })); M.tracks.set(id, s); return s; } catch { return null; }
  }

  async function view(el, alive) {
    const [saved, histArr] = await Promise.all([X.pageAll('/me/albums', { limit: 50 }, 600).catch(() => null), X.histItems().catch(() => [])]);
    if (!alive()) return;
    const hist = new Map();
    for (const r of histArr) {
      if (!r.albumId) continue;
      const v = hist.get(r.albumId) || { uris: new Set(), titles: new Set(), last: 0 };
      if (r.uri) v.uris.add(r.uri); if (r.title) v.titles.add(lc(r.title)); v.last = Math.max(v.last, r.ts || 0);
      hist.set(r.albumId, v);
    }
    const d = get(), items = new Map();
    for (const x of saved || []) {
      const a = x.album; if (!a?.id || d.hide[a.id] || d.done[a.id]) continue;
      if (a.album_type === 'single' || (a.total_tracks || 0) < 4) continue; // singles and short EPs aren't a backlog
      items.set(a.id, { id: a.id, uri: a.uri, name: a.name, artist: (a.artists || []).map(z => z.name).join(', '), image: X.img(a.images, 300), total: a.total_tracks, at: Date.parse(x.added_at) || 0, saved: true, songs: (a.tracks?.items || []).map(t => ({ uri: t.uri, name: t.name })) });
    }
    for (const a of Object.values(d.add)) if (!d.done[a.id]) items.set(a.id, { ...items.get(a.id), ...a, uri: 'spotify:album:' + a.id, mine: true, songs: items.get(a.id)?.songs || [] });
    // Albums you added yourself need their song lists (a few at a time).
    const need = [...items.values()].filter(a => !a.songs.length);
    for (let i = 0; i < need.length; i += 4) { await Promise.all(need.slice(i, i + 4).map(async a => { a.songs = (await songsOf(a.id)) || []; })); if (!alive()) return; }
    const list = [...items.values()].map(a => ({ ...a, h: heardOf(a, a.songs, hist) }));
    // Heard every song? Finished, with a stamp. Saved albums you've mostly heard aren't a backlog either.
    const justDone = list.filter(a => a.h.of && a.h.n >= a.h.of);
    const open = list.filter(a => !(a.h.of && a.h.n >= a.h.of) && (a.mine || !a.h.of || a.h.n / a.h.of < 0.85));
    const started = open.filter(a => a.h.n > 0).sort((a, b) => b.h.last - a.h.last), fresh = open.filter(a => !a.h.n).sort((a, b) => (b.mine ? 1 : 0) - (a.mine ? 1 : 0) || b.at - a.at);
    const doneList = Object.entries(d.done).sort((a, b) => b[1].at - a[1].at).slice(0, 24);
    const doneRow = (id, v) => `<a class="bl-done-row" data-open="album:${esc(id)}">${v.image ? `<img src="${esc(v.image)}" alt="" loading="lazy">` : ''}<span><b>${esc(v.name)}</b><small>${esc(v.artist)} · ${esc(X.since(v.at))}</small></span></a>`;
    // A finished album joins the list under Finished (shown from the first one).
    const addDone = a => {
      const box = el.querySelector('#blDone'); if (!box) return;
      box.hidden = false; const n = el.querySelector('#blDoneN'); n.textContent = +n.textContent + 1; pop(n);
      el.querySelector('#blDoneList').insertAdjacentHTML('afterbegin', doneRow(a.id, { name: a.name, artist: a.artist, image: a.image, at: Date.now() }));
    };
    const tile = a => {
      const pct = a.h.of ? Math.round(a.h.n / a.h.of * 100) : 0;
      return `<article class="bl-tile${a.h.n ? ' started' : ''}" data-bl="${esc(a.id)}">
        <div class="bl-art" data-open="album:${esc(a.id)}">${a.image ? `<img src="${esc(a.image)}" alt="" loading="lazy">` : `<div class="ph">${svg('music')}</div>`}${a.mine ? `<em class="bl-mine" title="You added this">${svg('plus')}</em>` : ''}</div>
        <div class="bl-name"><b data-open="album:${esc(a.id)}">${esc(a.name)}</b><small>${esc(a.artist)}</small></div>
        <div class="bl-bar" title="${pct}% heard"><i style="width:${pct}%"></i></div>
        <p class="bl-meta">${a.h.of ? `${a.h.n} of ${a.h.of} songs heard` : 'Not started'}${a.h.last ? ` · ${esc(X.since(a.h.last * 1000))}` : ''}</p>
        <div class="bl-acts"><button class="pill-btn" data-bl-play title="${a.h.next ? `Start at “${esc(a.h.next.name)}”` : 'Play from the start'}">${svg('play')} ${a.h.n ? 'Carry on' : 'Play'}</button>
          <button class="icon-btn" data-bl-queue title="Add the songs you haven’t heard to the queue">${svg('listadd')}</button>
          <button class="icon-btn" data-bl-done title="Tick it off: finished">${svg('check')}</button>
          <button class="icon-btn" data-bl-drop title="${a.mine ? 'Take it out of the backlog' : 'Not interested: take it out of the backlog'}">${svg('x')}</button></div></article>`;
    };
    el.innerHTML = `<div class="pad lib bl"><header class="lib-head"><div><h1>Album backlog</h1><p class="nr-sub">${open.length ? `${open.length} album${open.length === 1 ? '' : 's'} to get to` : 'All caught up'}</p></div>
        <div class="lib-ctl"><button class="btn ctl" data-open="library:">${svg('library')} Your library</button></div></header>
      ${started.length ? `<section class="bl-sec"><h2>Started</h2><div class="bl-grid">${started.map(tile).join('')}</div></section>` : ''}
      ${fresh.length ? `<section class="bl-sec"><h2>Not started</h2><div class="bl-grid">${fresh.map(tile).join('')}</div></section>` : ''}
      ${!open.length ? `<div class="cc-empty">${svg('backlog')}<h2>Nothing waiting</h2><p>Saved albums you haven’t finished show up here. To add any other album, open it and press <b>Backlog</b>.</p></div>` : ''}
      ${justDone.length ? `<div class="bl-grid" id="blJust">${justDone.map(tile).join('')}</div>` : ''}
      <details class="bl-done" id="blDone"${doneList.length ? '' : ' hidden'}><summary>Finished <em id="blDoneN">${doneList.length}</em></summary><div class="bl-done-list" id="blDoneList">${doneList.map(([id, v]) => doneRow(id, v)).join('')}</div></details>
      <p class="bl-src muted">From your saved albums and your listening history in Amplite.</p></div>`;
    stagger(el.querySelectorAll('.bl-tile'), { dy: 16, step: 35, max: 800 });
    backlogFill(el.querySelectorAll('.bl-bar i'));
    const byId = id => list.find(a => a.id === id);
    const gone = (t, doneIt) => {
      const a = byId(t.dataset.bl), prev = get();
      const after = () => { t.remove(); el.querySelectorAll('.bl-sec').forEach(s => { if (!s.querySelector('.bl-tile')) s.remove(); }); };
      if (doneIt) {
        finish(a.id, a);
        backlogStamp(t, () => { after(); addDone(a); });
        X.toast(`Finished “${a.name}”`, { label: 'Undo', run: () => { undo(a.id, prev); X.navigate('backlog', '', false); } });
      } else {
        drop(a.id);
        if (calm(t)) after(); else t.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.9)' }], { duration: 260, easing: 'ease-in', fill: 'forwards' }).onfinish = after;
        X.toast(`Took “${a.name}” out of your backlog`, { label: 'Undo', run: () => { undo(a.id, prev); X.navigate('backlog', '', false); } });
      }
    };
    el.querySelector('.bl').addEventListener('click', async e => {
      const t = e.target.closest('.bl-tile'); if (!t) return;
      const a = byId(t.dataset.bl); if (!a) return;
      if (e.target.closest('[data-bl-play]')) { e.stopPropagation(); return a.h.next ? X.playContext(a.uri, a.h.next.uri) : X.playContext(a.uri); }
      if (e.target.closest('[data-bl-queue]')) {
        e.stopPropagation();
        const songs = (a.songs || []).filter(s => !(hist.get(a.id)?.uris.has(s.uri) || hist.get(a.id)?.titles.has(lc(s.name))));
        if (!songs.length) return X.toast('You’ve heard every song on it.');
        return X.addManyToQueue(songs.map(s => ({ uri: s.uri, name: s.name })));
      }
      if (e.target.closest('[data-bl-done]')) { e.stopPropagation(); return gone(t, true); }
      if (e.target.closest('[data-bl-drop]')) { e.stopPropagation(); return gone(t, false); }
    });
    // Albums you've just heard all of are stamped and moved to Finished.
    if (justDone.length) setTimeout(() => { if (!alive()) return; el.querySelectorAll('#blJust .bl-tile').forEach((t, i) => setTimeout(() => { if (!alive()) return; const a = byId(t.dataset.bl); finish(a.id, a); backlogStamp(t, () => { t.remove(); addDone(a); }); }, i * 350)); }, 700);
  }
  return { view, add, drop, inList, has };
}
