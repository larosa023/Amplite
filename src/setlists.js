import { stagger, pop, drawCheck, ticketIn, calm, setlistSpin, setlistDrop } from './motion.js';
import { matchSongs, parseText } from './importer.js';
// Setlists: a real concert's setlist (from setlist.fm) as a playlist, in the order the songs were played.
// Pick an artist and one of their shows, or paste a setlist.fm link, and Amplite finds each song on Spotify.
// For a show that's coming up, "Likely setlist" is what the artist has been playing lately: the songs from
// most of their recent shows, in their usual order. Without a setlist.fm key you can still paste a list.
const TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path pathLength="1" d="M5 12l5 5 9-10"/></svg>';
const norm = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/\s*\(.*?\)\s*/g, ' ').replace(/&/g, 'and').replace(/[^\p{L}\p{N}]+/gu, '');
const median = a => { const b = [...a].sort((x, y) => x - y), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };

// What an artist has been playing lately: songs from at least half of their last few shows (the current
// tour's, when there are enough), in the order they usually come.
export function likelySetlist(shows) {
  const real = list => list.filter(x => !x.tape);
  const withSongs = (shows || []).filter(s => real(s.songs || []).length >= 5);
  let base = withSongs.slice(0, 8);
  const tour = base[0]?.tour;
  if (tour) { const same = base.filter(s => s.tour === tour); if (same.length >= 3) base = same; }
  if (base.length < 2) return null;
  const tally = new Map();
  for (const s of base) {
    const list = real(s.songs), seen = new Set();
    list.forEach((x, i) => {
      const k = norm(x.title); if (!k || seen.has(k)) return; seen.add(k);
      const v = tally.get(k) || { song: x, n: 0, pos: [], enc: 0 };
      v.n++; v.pos.push(list.length > 1 ? i / (list.length - 1) : 0); if (x.encore) v.enc++;
      tally.set(k, v);
    });
  }
  const need = Math.max(2, Math.ceil(base.length / 2));
  const songs = [...tally.values()].filter(v => v.n >= need)
    .map(v => ({ ...v.song, encore: v.enc * 2 > v.n ? 1 : 0, n: v.n, at: median(v.pos) }))
    .sort((a, b) => a.encore - b.encore || a.at - b.at);
  return songs.length ? { shows: base.length, tour: base.every(s => s.tour === tour) ? tour : '', from: base.at(-1).date, to: base[0].date, songs } : null;
}

export function makeSetlists(X) {
  const M = { shows: new Map(), artists: new Map(), pasted: null, run: 0 };
  const key = () => X.CFG.ui.concerts?.sfKey || '';
  const made = () => X.store.get('setlistsMade', {}) || {};
  const day = d => { const t = new Date(d + 'T12:00:00'); return isNaN(t) ? d : t.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }); };
  const { esc, svg } = X;

  const tabs = on => `<div class="seg st-range cc-tabs"><button data-open="concerts:" class="${on === 'concerts' ? 'on' : ''}">Near you</button><button data-open="setlists:" class="${on === 'setlists' ? 'on' : ''}">Setlists</button></div>`;
  const keyBox = () => `<div class="sl-key"><div><b>Connect setlist.fm to look up shows</b><p>setlist.fm keeps the setlists of millions of concerts. Its free key comes with a setlist.fm account: sign in at setlist.fm, open <b>Settings → API</b>, ask for a key for personal use, and paste it here. You can still paste a list of songs below without one.</p></div>
    <div class="sl-key-in"><input class="set-text" id="slKey" placeholder="setlist.fm API key" spellcheck="false" autocomplete="off" maxlength="64"><button class="btn primary" id="slKeySave">Save</button></div></div>`;

  async function topArtists() {
    const h = await X.histItems().catch(() => []);
    const cut = Date.now() / 1000 - 365 * 86400, c = new Map();
    for (const r of h) { if (r.ts < cut) continue; const a = r.artists?.[0] || r.artist; if (!a) continue; c.set(a, (c.get(a) || 0) + 1); }
    return [...c].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([a]) => a);
  }

  async function view(el, arg, alive) {
    const [kind, ...rest] = String(arg || '').split(':'), val = rest.join(':');
    if (kind === 'show' || kind === 'likely-show' || kind === 'pasted') return detail(el, kind, val, alive);
    if (kind === 'artist' || kind === 'likely') return artistView(el, val, kind === 'likely', alive);
    return home(el, alive);
  }

  async function home(el, alive) {
    const k = key(), tops = await topArtists();
    if (!alive()) return;
    el.innerHTML = `<div class="pad nr cc sl">${`<header class="lib-head"><div><h1>Setlists</h1><p class="nr-sub">A real show’s setlist as a playlist, in the order it was played</p></div><div class="lib-ctl">${tabs('setlists')}</div></header>`}
      ${k ? `<div class="sl-search"><div class="filter-box">${svg('search')}<input id="slArtist" type="search" placeholder="Artist" autocomplete="off" spellcheck="false" maxlength="120"></div><button class="btn primary" id="slGo">Find shows</button></div>
        ${tops.length ? `<div class="sl-chips">${tops.map(a => `<button class="chip-btn" data-open="setlists:artist:${esc(a)}">${esc(a)}</button>`).join('')}</div>` : ''}
        <div class="sl-link"><input class="set-text" id="slLink" placeholder="Or paste a setlist.fm link" spellcheck="false" autocomplete="off"><button class="btn ctl" id="slLinkGo">Open</button></div>` : keyBox()}
      <details class="sl-paste"${k ? '' : ' open'}><summary>Paste a setlist yourself</summary>
        <p class="muted">One song per line, in the order they were played. Lines like <b>Artist - Song</b> work too.</p>
        <div class="sl-paste-row"><input class="set-text" id="slPasteArtist" placeholder="Artist" maxlength="120"><input class="set-text" id="slPasteName" placeholder="Show, like Brooklyn Steel, Mar 14" maxlength="80"></div>
        <textarea id="slPasteText" class="set-text im-text" rows="7" spellcheck="false" placeholder="Opening song&#10;Second song&#10;Encore song"></textarea><button class="btn primary" id="slPasteGo">Use this list</button></details>
      <p class="sl-src muted">Setlists come from setlist.fm, written by fans.</p></div>`;
    const go = () => { const q = el.querySelector('#slArtist')?.value.trim(); if (q) X.navigate('setlists', 'artist:' + q); };
    el.querySelector('#slGo')?.addEventListener('click', go);
    el.querySelector('#slArtist')?.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
    const link = async () => {
      const v = el.querySelector('#slLink').value.trim(); if (!v) return;
      const b = el.querySelector('#slLinkGo'); b.disabled = true;
      const r = await window.amplite.extras('setlist', { link: v, key: key() }).catch(e => ({ ok: false, error: e.message }));
      b.disabled = false;
      if (!r?.ok) return X.toast(r?.error === 'nokey' ? 'Add your setlist.fm key first.' : r?.error || 'Couldn’t open that setlist.');
      M.shows.set(r.show.id, r.show); X.navigate('setlists', 'show:' + r.show.id);
    };
    el.querySelector('#slLinkGo')?.addEventListener('click', link);
    el.querySelector('#slLink')?.addEventListener('keydown', e => { if (e.key === 'Enter') link(); });
    el.querySelector('#slKeySave')?.addEventListener('click', () => saveKey(el.querySelector('#slKey').value, () => X.navigate('setlists', '', false)));
    el.querySelector('#slPasteGo').onclick = () => {
      const artist = el.querySelector('#slPasteArtist').value.trim(), name = el.querySelector('#slPasteName').value.trim();
      const songs = parseText(el.querySelector('#slPasteText').value).map(s => ({ title: s.title, artist: s.artist || artist, cover: '', with: '', info: '', tape: false, encore: 0, set: '', part: 0 }));
      if (!songs.length) return X.toast('Paste at least one song.');
      M.pasted = { id: 'pasted', date: '', artist: artist || songs[0].artist || '', venue: name, city: '', tour: '', url: '', songs };
      X.navigate('setlists', 'pasted:');
    };
    stagger(el.querySelectorAll('.sl-chips .chip-btn'), { dy: 8, step: 30, max: 400, dur: 300 });
  }
  function saveKey(v, then) {
    v = String(v || '').trim();
    if (v && !/^[A-Za-z0-9-]{20,64}$/.test(v)) return X.toast('That doesn’t look like a setlist.fm key. It’s a long code of letters, numbers and dashes.');
    X.setK('ui.concerts', { radius: 80, alerts: true, ...(X.CFG.ui.concerts || {}), sfKey: v });
    X.toast(v ? 'setlist.fm connected' : 'setlist.fm key removed'); then?.();
  }

  async function artistView(el, name, openLikely, alive) {
    const head = sub => `<header class="lib-head"><div><h1>${esc(name)}</h1><p class="nr-sub">${sub}</p></div><div class="lib-ctl"><button class="btn ctl" data-open="setlists:">${svg('left')} Setlists</button></div></header>`;
    if (!key()) { el.innerHTML = `<div class="pad nr cc sl">${head('')}${keyBox()}</div>`; el.querySelector('#slKeySave').onclick = () => saveKey(el.querySelector('#slKey').value, () => X.navigate('setlists', 'artist:' + name, false)); return; }
    el.innerHTML = `<div class="pad nr cc sl">${head('<span class="nr-spin"></span>Looking up their shows on setlist.fm…')}<div class="grid">${'<div class="skel"></div>'.repeat(3)}</div></div>`;
    let d = M.artists.get(name.toLowerCase());
    if (!d) {
      const r = await window.amplite.extras('setlists', { artist: name, key: key() }).catch(e => ({ ok: false, error: e.message }));
      if (!alive()) return;
      if (!r?.ok) { el.innerHTML = `<div class="pad nr cc sl">${head('')}<div class="empty small"><p>${esc(r?.error === 'nokey' ? 'Add your setlist.fm key first.' : r?.error || 'setlist.fm didn’t answer just now.')}</p></div></div>`; return; }
      d = { ...r, list: r.shows }; M.artists.set(name.toLowerCase(), d);
    }
    d.list.forEach(s => M.shows.set(s.id, s));
    const L = likelySetlist(d.list);
    if (L) M.shows.set('likely:' + name.toLowerCase(), { id: 'likely:' + name.toLowerCase(), likely: L, date: L.to, artist: d.artist.name, venue: '', city: '', tour: L.tour, url: '', songs: L.songs });
    const today = new Date().toISOString().slice(0, 10), has = made();
    const card = s => {
      const n = s.songs.filter(x => !x.tape).length;
      return `<button class="cc-show sl-show${n ? '' : ' empty'}" data-open="setlists:show:${esc(s.id)}"${n ? '' : ' disabled'}>
        <div class="cc-date"><small>${esc(new Date(s.date + 'T12:00:00').toLocaleDateString([], { month: 'short' }))}</small><b>${+s.date.slice(8, 10) || ''}</b><small>${esc(s.date.slice(0, 4))}</small></div>
        <div class="cc-main"><h3>${esc(s.venue || 'Unknown venue')}</h3><p>${esc(s.city)}${s.tour ? ` · ${esc(s.tour)}` : ''}</p></div>
        <span class="sl-n">${s.date > today ? 'Coming up' : n ? `${n} songs` : 'No songs listed yet'}${has[s.id] ? ` ${svg('check')}` : ''}</span></button>`;
    };
    el.innerHTML = `<div class="pad nr cc sl">${head(`${d.total ? `${d.total.toLocaleString()} shows on setlist.fm` : 'No shows on setlist.fm yet'}`)}
      ${L ? `<button class="sl-likely" data-open="setlists:likely-show:${esc(name.toLowerCase())}"><span class="sl-disc" aria-hidden="true"></span><span><b>Likely setlist</b><small>${L.songs.length} songs they’ve played at most of their last ${L.shows} shows${L.tour ? ` (${esc(L.tour)})` : ''}, in their usual order. Good for learning the songs before you go.</small></span>${svg('right')}</button>` : ''}
      <section class="cc-month"><h2>Recent shows</h2><div id="slShows">${d.list.map(card).join('') || '<p class="muted">Nothing yet.</p>'}</div>
      ${d.page < d.pages ? '<button class="pill-btn ghost" id="slMore">Show older shows</button>' : ''}</section>
      <p class="sl-src muted">Setlists come from setlist.fm, written by fans.</p></div>`;
    ticketIn(el.querySelectorAll('.sl-likely')); stagger(el.querySelectorAll('.sl-show'), { dy: 14, step: 40, max: 700 });
    const more = el.querySelector('#slMore');
    if (more) more.onclick = async () => {
      more.disabled = true; more.textContent = 'Loading…';
      const r = await window.amplite.extras('setlists', { mbid: d.artist.mbid, artist: name, page: d.page + 1, key: key() }).catch(() => null);
      if (!alive()) return;
      if (!r?.ok) { more.disabled = false; more.textContent = 'Show older shows'; return X.toast(r?.error || 'Couldn’t load more shows.'); }
      const from = d.list.length; d.list.push(...r.shows); d.page = r.page; r.shows.forEach(s => M.shows.set(s.id, s));
      el.querySelector('#slShows').insertAdjacentHTML('beforeend', r.shows.map(card).join(''));
      stagger([...el.querySelectorAll('.sl-show')].slice(from), { dy: 14, step: 40, max: 700 });
      if (d.page >= d.pages) more.remove(); else { more.disabled = false; more.textContent = 'Show older shows'; }
    };
    if (openLikely && L) X.navigate('setlists', 'likely-show:' + name.toLowerCase(), false);
  }

  async function detail(el, kind, id, alive) {
    let s = kind === 'pasted' ? M.pasted : M.shows.get(kind === 'likely-show' ? 'likely:' + id : id);
    if (!s && kind === 'show' && key()) { // after a restart: fetch it again
      const r = await window.amplite.extras('setlist', { link: id, key: key() }).catch(() => null);
      if (!alive()) return; if (r?.ok) { s = r.show; M.shows.set(s.id, s); }
    }
    if (!s) { if (kind === 'likely-show') return artistView(el, id, true, alive); return X.navigate('setlists', '', false); }
    const my = ++M.run, still = () => my === M.run && alive();
    const songs = s.songs.map((x, i) => ({ ...x, i })), real = songs.filter(x => !x.tape);
    const title = s.likely ? `Likely setlist` : s.venue || 'Setlist', artist = s.artist || '';
    const when = s.likely ? `From their last ${s.likely.shows} shows, ${day(s.likely.from)} to ${day(s.likely.to)}${s.tour ? ` · ${esc(s.tour)}` : ''}` : [s.city, s.date ? day(s.date) : '', s.tour].filter(Boolean).map(esc).join(' · ');
    const back = kind === 'pasted' ? 'setlists:' : 'setlists:artist:' + artist;
    const plName = s.likely ? `${artist} · likely setlist${s.tour ? ` (${s.tour})` : ''}` : kind === 'pasted' ? `${artist}${s.venue ? ` · ${s.venue}` : ''}`.trim() || 'Setlist' : `${artist} · ${[s.venue, s.city].filter(Boolean).join(', ')}${s.date ? ` · ${day(s.date)}` : ''}`;
    const row = x => {
      const note = [x.cover ? `${esc(x.cover)} cover` : '', x.with ? `with ${esc(x.with)}` : '', esc(x.info || ''), x.tape ? 'played from a tape' : '', s.likely ? `at ${x.n} of ${s.likely.shows} shows` : ''].filter(Boolean).join(' · ');
      return `<div class="sl-row${x.tape ? ' tape' : ''}" data-sl="${x.i}"><span class="sl-num">${x.tape ? '' : real.indexOf(x) + 1}</span>
        <span class="sl-t"><b>${esc(x.title)}</b>${note ? `<small>${note}</small>` : ''}</span><span class="sl-to muted"></span></div>`;
    };
    let lastEnc = 0;
    const rows = songs.map(x => { const h = x.encore && x.encore !== lastEnc ? `<h4 class="sl-enc">Encore${x.encore > 1 ? ' ' + x.encore : ''}</h4>` : x.set && (x.i === 0 || songs[x.i - 1].set !== x.set) && !x.encore ? `<h4 class="sl-enc">${esc(x.set)}</h4>` : ''; lastEnc = x.encore; return h + row(x); }).join('');
    const done = made()[s.id];
    el.innerHTML = `<div class="pad nr cc sl sl-detail"><header class="lib-head"><div class="sl-head"><span class="sl-disc big" aria-hidden="true"></span><div><p class="hero-kind">${esc(artist)}</p><h1>${esc(title)}</h1><p class="nr-sub">${when}${real.length ? ` · ${real.length} songs` : ''}</p></div></div>
        <div class="lib-ctl"><button class="btn ctl" data-open="${esc(back)}">${svg('left')} Back</button></div></header>
      <div class="sl-acts"><button class="btn primary" id="slMake">${done ? 'Make it again' : 'Make playlist'}</button><button class="pill-btn ghost" id="slPlay">${svg('play')} Play it now</button>${done ? `<button class="pill-btn ghost" data-open="playlist:${esc(done)}">${svg('check')} Open the playlist</button>` : ''}${s.url ? `<a class="link-btn" href="${esc(s.url)}" target="_blank" rel="noopener">On setlist.fm</a>` : ''}</div>
      <p class="muted sl-sum" id="slSum"></p><div class="sl-list" id="slList">${rows || '<p class="muted">No songs listed for this show yet.</p>'}</div>
      ${s.likely ? '<p class="sl-src muted">A guess from what they’ve played lately. The real setlist can change on the night.</p>' : s.url ? '<p class="sl-src muted">From setlist.fm, written by fans.</p>' : ''}</div>`;
    stagger(el.querySelectorAll('.sl-row'), { dy: 8, step: 22, max: 700, dur: 300 });
    if (!real.length) { el.querySelector('#slMake').disabled = el.querySelector('#slPlay').disabled = true; return; }
    let found = null;
    const find = async () => {
      if (found) return found;
      const box = el.querySelector('#slList'), disc = el.querySelector('.sl-disc.big'), sum = el.querySelector('#slSum');
      const stop = setlistSpin(disc);
      const paint = (j, f) => {
        const r = box.querySelector(`[data-sl="${real[j].i}"]`); if (!r) return;
        r.classList.toggle('ok', !!f); r.classList.toggle('miss', !f);
        r.querySelector('.sl-to').innerHTML = f ? `<span class="sl-ok">${TICK}</span>${esc(f.t.artists.map(a => a.name).join(', '))}` : 'Not on Spotify';
        if (f) drawCheck(r.querySelector('.sl-ok path'));
      };
      let n = 0;
      sum.textContent = `Finding ${real.length} songs on Spotify…`;
      const first = await matchSongs(X, real.map(x => ({ title: x.title, artist: x.artist })), (j, f) => { paint(j, f); sum.textContent = `Found ${++n} of ${real.length}…`; }, still);
      if (!still()) { stop(); return null; }
      // Covers the artist hasn't recorded: their original version.
      const again = real.map((x, j) => (!first.found[j] && x.cover ? j : -1)).filter(j => j >= 0);
      if (again.length && !first.slowed) {
        await matchSongs(X, again.map(j => ({ title: real[j].title, artist: real[j].cover })), (k, f) => { if (f) { first.found[again[k]] = { ...f, original: true }; paint(again[k], f); } }, still);
        if (!still()) { stop(); return null; }
      }
      stop();
      if (first.slowed) X.toast('Spotify asked Amplite to slow down. Try again in a minute for the rest.');
      const ok = first.found.filter(Boolean).length;
      sum.textContent = `${ok} of ${real.length} found on Spotify${ok < real.length ? ' (the rest aren’t there, or are named differently)' : ''}`;
      return (found = first.found);
    };
    const uris = f => { const out = [], seen = new Set(); for (const x of f || []) if (x && !seen.has(x.t.uri) && !X.isBlocked(x.t)) { seen.add(x.t.uri); out.push(x.t.uri); } return out; };
    el.querySelector('#slPlay').onclick = async () => { const u = uris(await find()); if (u.length) X.playUris(u, 0); else if (found) X.toast('None of these songs are on Spotify.'); };
    el.querySelector('#slMake').onclick = async e => {
      const b = e.currentTarget; b.disabled = true; b.textContent = 'Finding the songs…';
      const f = await find(); if (!still()) return;
      const u = uris(f);
      if (!u.length) { b.disabled = false; b.textContent = 'Make playlist'; return X.toast('None of these songs are on Spotify.'); }
      b.textContent = 'Making the playlist…';
      try {
        const desc = s.likely ? `What ${artist} has been playing lately, from their last ${s.likely.shows} shows on setlist.fm. Made with Amplite.` : kind === 'pasted' ? 'A setlist, made with Amplite.' : `The setlist from ${[s.venue, s.city].filter(Boolean).join(', ')}${s.date ? ` on ${day(s.date)}` : ''}, in the order it was played, from setlist.fm. Made with Amplite.`;
        const pl = await X.api('/me/playlists', { method: 'POST', body: { name: plName.slice(0, 100), public: false, description: desc.slice(0, 300) } });
        for (let k = 0; k < u.length; k += 100) await X.addToPlaylist(pl.id, u.slice(k, k + 100));
        await X.refreshPlaylists?.();
        if (s.id) X.store.set('setlistsMade', { ...made(), [s.id]: pl.id });
        if (!still()) return;
        b.textContent = 'Saved to Spotify'; setlistDrop(el.querySelector('.sl-disc.big'), document.querySelector(`#playlists [data-id="${CSS.escape(pl.id)}"]`));
        X.toast(`Created “${plName.slice(0, 100)}” with ${u.length} songs`, { label: 'Open', run: () => X.navigate('playlist', pl.id) });
      } catch (err) { b.disabled = false; b.textContent = 'Make playlist'; X.toast(err.status === 403 ? 'Amplite needs permission to make playlists. Log out and in again.' : `Couldn’t make the playlist (${err.message}).`); }
    };
  }
  return { view, saveKey };
}
