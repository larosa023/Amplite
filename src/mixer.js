// Make a playlist with no AI: pick a few artists (and/or type a vibe or genre). Amplite takes
// those artists' top songs plus songs by related artists, all looked up on Spotify, so every song
// is real. The same engine tops up a playlist you own ("Add more songs").
// Spotify no longer gives apps related artists, recommendations or top tracks, so related artists
// come from Last.fm (with an API key) or Deezer's public catalogue, and top songs from Spotify's
// public artist widget (see mixer.js in the app folder). Loaded only when the dialog opens.

let C = null; // helpers from app.js
const M = { seq: 0, busy: false, picks: [], seeds: [], found: [], target: null, round: 0 };
const $ = (s, r = document) => r.querySelector(s);
const rand = a => [...a].sort(() => Math.random() - 0.5);

/* ---------------- engine ---------------- */
// Artist name -> Spotify artist, remembered across launches.
function idMap() { M.ids ??= C.store.get('mixArtistIds', {}) || {}; return M.ids; }
function idSave() { const m = idMap(), k = Object.keys(m); if (k.length > 1500) k.slice(0, k.length - 1200).forEach(x => delete m[x]); clearTimeout(M.idT); M.idT = setTimeout(() => C.store.set('mixArtistIds', m), 1000); }
const akey = n => C.recKey(n, '');
async function findArtist(name) {
  const k = akey(name), m = idMap();
  if (k in m) return m[k];
  let hit = null;
  try {
    const d = await C.api('/search', { bg: true, query: { q: `artist:"${name.replace(/"/g, '')}"`, type: 'artist', limit: 5 } });
    const items = (d?.artists?.items || []).filter(Boolean);
    hit = items.find(a => akey(a.name) === k) || items.find(a => C.sameArtist(a.name, name)) || null;
  } catch { return null; } // busy or rate-limited: don't remember as "not on Spotify"
  m[k] = hit ? { id: hit.id, name: hit.name } : null; idSave();
  return m[k];
}

// Songs for each artist: their top songs on Spotify (a few, picked with some randomness so each
// try is different), or a search for their songs if the top list can't be read.
async function songsFor(artists, have, say) {
  let done = 0;
  const tops = await C.pool(artists, 4, async a => {
    const art = a.id ? a : await findArtist(a.name);
    let ids = [];
    if (art?.id) {
      M.tops ??= new Map(); // this session's top-song lists, so Try again doesn't fetch them again
      const c = M.tops.get(art.id);
      if (c && Date.now() - c.at < 3600e3) ids = c.ids;
      else { const r = await window.amplite.mix('top', { id: art.id }).catch(() => null); ids = (r?.tracks || []).map(t => t.id); if (r?.ok) M.tops.set(art.id, { at: Date.now(), ids }); }
    }
    say(`Finding songs… ${++done} of ${artists.length} artists`);
    return { ...a, art, ids };
  });
  // Weighted shuffle of the top 10: the biggest songs come up more often, but not every time.
  const order = ids => ids.slice(0, 10).map((id, i) => ({ id, w: i + Math.random() * 5 })).sort((x, y) => x.w - y.w).map(x => x.id);
  const want = new Map(); // artist index -> candidate ids
  tops.forEach((t, i) => { if (t.ids.length) want.set(i, order(t.ids).slice(0, t.n + 3)); });
  const all = [...new Set([...want.values()].flat())], byId = new Map();
  for (let i = 0; i < all.length; i += 50) {
    try { const d = await C.api('/tracks', { bg: true, query: { ids: all.slice(i, i + 50).join(','), market: 'from_token' } }); (d?.tracks || []).forEach(t => { const n = C.norm(t); if (n) byId.set(n.id, n); }); }
    catch (e) { if (e.status === 429) break; }
  }
  const out = [];
  for (const [i, t] of tops.entries()) {
    let got = (want.get(i) || []).map(id => byId.get(id)).filter(x => x && x.playable && !have(x)).slice(0, t.n);
    if (got.length < t.n && t.art !== null && !C.rateLimited()) {
      // No top list (or it couldn't be read): search for the artist's songs instead.
      try {
        const name = t.art?.name || t.name;
        const d = await C.api('/search', { bg: true, query: { q: `artist:"${name.replace(/"/g, '')}"`, type: 'track', market: 'from_token', limit: 10, offset: (M.round % 3) * 10 } });
        const more = rand((d?.tracks?.items || []).map(C.norm).filter(x => x && x.playable && x.artists.some(a => C.sameArtist(a.name, name)) && !have(x) && !got.some(g => g.uri === x.uri)));
        got = [...got, ...more].slice(0, t.n);
      } catch {}
    }
    got.forEach(x => { x._from = t.kind; have.add(x); });
    out.push(got);
  }
  return out;
}

// Spread the songs so the same artist never plays twice in a row and picked artists are mixed in.
function spread(groups) {
  const qs = rand(groups.filter(g => g.length).map(g => [...g])), out = [];
  let last = '';
  while (qs.some(q => q.length)) {
    qs.sort((a, b) => b.length - a.length);
    const q = qs.find(q => q.length && akey(q[0].artists[0]?.name) !== last) || qs.find(q => q.length);
    const t = q.shift(); last = akey(t.artists[0]?.name); out.push(t);
  }
  return out;
}

// Songs from other people's playlists that match the vibe, most shared first.
async function vibeSongs(vibe, have, n) {
  if (!vibe || n <= 0) return [];
  let pls = [];
  try { const d = await C.api('/search', { bg: true, query: { q: vibe, type: 'playlist', limit: 10 } }); pls = (d?.playlists?.items || []).filter(p => p?.id && p.owner?.id !== 'spotify' && p.owner?.id !== C.S.me?.id); }
  catch { return []; }
  const count = new Map();
  await C.pool(pls.slice(0, 4), 2, async p => {
    // Other people's playlists: Spotify won't list them to developer-mode apps, so fall back to its public playlist widget.
    let list = [];
    try { const d = await C.api(`/playlists/${p.id}/items`, { bg: true, query: { limit: 50, offset: 0, market: 'from_token' } }); list = (d?.items || []).map(it => C.norm(it.item || it.track)); }
    catch (e) { if (e.status === 403 || e.status === 404) list = ((await C.hiddenTracks?.(p.id).catch(() => null))?.tracks || []).slice(0, 50).map(t => ({ ...t, artists: [...t.artists], album: { ...t.album } })); }
    for (const t of list) { if (!t || !t.playable || !/^spotify:track:/.test(t.uri) || have(t)) continue; const c = count.get(t.uri) || { t, n: 0 }; c.n++; count.set(t.uri, c); }
  });
  const per = new Map(), out = [];
  for (const { t } of [...count.values()].map(c => ({ ...c, w: c.n + Math.random() })).sort((a, b) => b.w - a.w)) {
    const a = akey(t.artists[0]?.name); if ((per.get(a) || 0) >= 2) continue; // keep it varied
    per.set(a, (per.get(a) || 0) + 1); have.add(t); t._from = 'vibe'; out.push(t);
    if (out.length >= n) break;
  }
  return out;
}

// Artists for a genre or mood word: Spotify's genre search, plus Last.fm's tag charts when set up.
async function vibeArtists(vibe) {
  const tags = vibe.split(/[,/]+|\s+and\s+|\s*&\s*/i).map(s => s.trim()).filter(s => s && s.length < 40).slice(0, 3);
  const out = [];
  for (const tag of tags) {
    try {
      const d = await C.api('/search', { bg: true, query: { q: `genre:"${tag.replace(/"/g, '')}"`, type: 'artist', limit: 10, offset: (M.round % 2) * 10 } });
      (d?.artists?.items || []).filter(Boolean).forEach(a => out.push({ id: a.id, name: a.name }));
    } catch {}
    const r = await window.amplite.mix('tag', { tag }).catch(() => null);
    (r?.artists || []).forEach(name => out.push({ name }));
  }
  return [...new Map(out.map(a => [akey(a.name), a])).values()];
}

// Artists like the seeds, best first: ones like several of the seeds rank higher.
async function relatedArtists(seeds, skip) {
  const agg = new Map(); let source = '';
  await C.pool(rand(seeds).slice(0, 8), 3, async s => {
    const r = await window.amplite.mix('similar', { name: s.name }).catch(() => null);
    if (r?.source && r.artists?.length) source = source || r.source;
    for (const a of r?.artists || []) {
      const k = akey(a.name); if (!k || skip.has(k)) continue;
      const c = agg.get(k) || { name: a.name, score: 0, n: 0 }; c.score += a.match || 0.1; c.n++; agg.set(k, c);
    }
  });
  const list = [...agg.values()].map(c => ({ ...c, w: c.score * (1 + 0.4 * (c.n - 1)) * (0.75 + Math.random() * 0.5) })).sort((a, b) => b.w - a.w);
  return { list, source };
}

async function build({ seeds, vibe, count, mode, exclude }, say) {
  const seen = new Set(), seenKey = new Set();
  const have = t => seen.has(t.uri) || seenKey.has(C.recKey(t.artists[0]?.name, t.name));
  have.add = t => { seen.add(t.uri); seenKey.add(C.recKey(t.artists[0]?.name, t.name)); };
  (exclude || []).forEach(t => have.add(t));
  const skip = new Set(seeds.map(s => akey(s.name)));
  const seedShare = !seeds.length ? 0 : mode === 'only' ? 1 : mode === 'discover' ? 0 : 0.3;
  // In a mix, each artist you picked gives four songs at most, so one pick doesn't take over.
  const nSeed = Math.min(Math.round(count * seedShare), mode === 'only' ? count : seeds.length * 4), nOther = count - nSeed;
  const groups = []; let source = '';

  // 1. the artists you picked
  if (nSeed) {
    const per = Math.max(1, Math.ceil(nSeed / seeds.length));
    say('Finding your artists’ top songs…');
    const got = await songsFor(seeds.map(s => ({ ...s, n: Math.min(per + 2, 12), kind: 'seed' })), have, say);
    // Take them in turns so every artist gets its share; one that runs short leaves room for the others.
    const picked = got.map(() => []); let left = nSeed;
    for (let r = 0; left > 0 && got.some((g, i) => g.length > picked[i].length); r++)
      got.forEach((g, i) => { if (left > 0 && g[r]) { picked[i].push(g[r]); left--; } });
    groups.push(...picked);
  }

  // 2. everything else: related artists, the vibe's artists and songs
  if (nOther > 0) {
    let pool = [];
    const vibeShare = vibe ? (seeds.length ? 0.5 : 1) : 0;
    let nVibeSongs = Math.round(nOther * vibeShare * 0.4);
    if (vibe) {
      say('Looking for songs that fit the vibe…');
      const vs = await vibeSongs(vibe, have, nVibeSongs); nVibeSongs = vs.length; if (vs.length) groups.push(vs);
      const va = rand(await vibeArtists(vibe)).filter(a => !skip.has(akey(a.name)));
      va.forEach(a => skip.add(akey(a.name)));
      pool.push(...va.map(a => ({ ...a, kind: 'vibe' })));
    }
    if (seeds.length) {
      say('Finding artists like yours…');
      const r = await relatedArtists(seeds, skip); source = r.source;
      const rel = r.list.map(a => ({ name: a.name, kind: 'related' }));
      // Interleave related and vibe artists by their shares.
      if (vibe && pool.length) { const vb = pool; pool = []; for (let i = 0; i < Math.max(vb.length, rel.length); i++) { if (rel[i]) pool.push(rel[i]); if (vb[i]) pool.push(vb[i]); } }
      else pool = rel;
    }
    let need = nOther - nVibeSongs;
    // One song per artist keeps it varied; two each when there aren't many artists to go on.
    const per = pool.length && pool.length * 0.9 < need ? 2 : 1;
    let at = 0;
    while (need > 0 && at < pool.length && !C.rateLimited()) {
      const take = pool.slice(at, at + Math.ceil(need / per * 1.25) + 2); at += take.length;
      const got = await songsFor(take.map(a => ({ ...a, n: per })), have, say);
      got.forEach(g => { const g2 = g.slice(0, Math.max(0, need)); need -= g2.length; if (g2.length) groups.push(g2); });
    }
    // Still short (few related artists found): one more song from each of those artists.
    if (need > 0 && at && !C.rateLimited()) {
      const got = await songsFor(pool.slice(0, at).map(a => ({ ...a, n: 1 })), have, say);
      got.forEach(g => { const g2 = g.slice(0, Math.max(0, need)); need -= g2.length; if (g2.length) groups.push(g2); });
    }
    // Still short: more from the artists you picked.
    if (need > 0 && seeds.length && mode !== 'discover' && !C.rateLimited()) {
      const got = await songsFor(seeds.map(s => ({ ...s, n: Math.ceil(need / seeds.length) + 1, kind: 'seed' })), have, say);
      got.forEach(g => { const g2 = g.slice(0, Math.max(0, need)); need -= g2.length; if (g2.length) groups.push(g2); });
    }
  }
  return { tracks: spread(groups).slice(0, count), source };
}

/* ---------------- dialog ---------------- */
const chip = (a, i) => `<span class="mix-chip">${a.image ? `<img src="${C.esc(a.image)}" alt="">` : ''}${C.esc(a.name)}<button data-mix-rm="${i}" title="Remove">${C.svg('x')}</button></span>`;
function drawSeeds() {
  const box = $('#mixChips'); if (!box) return;
  box.innerHTML = M.seeds.map(chip).join('');
  const q = $('#mixQuick'); if (q) q.querySelectorAll('[data-mix-quick]').forEach(b => b.classList.toggle('hidden', M.seeds.some(s => akey(s.name) === akey(b.dataset.mixQuick))));
}
function addSeed(a) {
  if (!a?.name || M.seeds.some(s => akey(s.name) === akey(a.name))) return;
  if (M.seeds.length >= 10) return C.toast('Up to 10 artists.');
  M.seeds.push(a); drawSeeds();
}
let sugT = 0, sugSeq = 0;
async function suggest(q) {
  const box = $('#mixSug'); if (!box) return;
  if (q.length < 2) { box.classList.add('hidden'); return; }
  const seq = ++sugSeq;
  let items = [];
  try { const d = await C.api('/search', { query: { q, type: 'artist', limit: 6 } }); items = (d?.artists?.items || []).filter(Boolean); } catch {}
  if (seq !== sugSeq || !box.isConnected) return;
  M.sug = items.map(a => ({ id: a.id, name: a.name, image: C.img(a.images, 64) }));
  box.innerHTML = M.sug.length ? M.sug.map((a, i) => `<button class="mix-sug-row ${i ? '' : 'on'}" data-mix-sug="${i}">${a.image ? `<img src="${C.esc(a.image)}" alt="">` : `<span class="ph">${C.svg('music')}</span>`}<span>${C.esc(a.name)}</span></button>`).join('') : '<p class="muted small-note">No artists found.</p>';
  box.classList.remove('hidden');
}

export async function openMixer(ctx, opts = {}) {
  C = ctx;
  $('#aiDialog')?.remove(); $('#mixDialog')?.remove();
  const target = opts.target || null; M.target = target; M.found = []; M.round = 0;
  M.seeds = [];
  if (target) {
    // Start from the playlist's own main artists.
    const c = new Map(); (target.tracks || []).forEach(t => { const a = t.artists?.[0]; if (a?.name) { const k = akey(a.name), x = c.get(k) || { id: a.id, name: a.name, n: 0 }; x.n++; c.set(k, x); } });
    M.seeds = [...c.values()].sort((a, b) => b.n - a.n).slice(0, 8).map(({ id, name }) => ({ id, name }));
  }
  const have = target?.tracks?.length || 0;
  const counts = target
    ? [10, 25, 50].map(n => `<option value="${n}" ${n === 25 ? 'selected' : ''}>${n} more</option>`).join('') + [100, 200].filter(n => n > have + 5).map(n => `<option value="${n - have}">Up to ${n} (${n - have} more)</option>`).join('')
    : [15, 25, 40, 60].map(n => `<option ${n === 25 ? 'selected' : ''}>${n}</option>`).join('');
  const m = document.createElement('div'); m.id = 'mixDialog'; m.className = 'modal';
  m.innerHTML = `<div class="modal-card ai-card mix-card"><header class="modal-head"><h2>${C.svg('sparkle')} ${target ? `Add songs to “${C.esc(target.name)}”` : 'Make a playlist'}</h2><button class="round-btn" data-mix-close title="Close (Esc)">${C.svg('x')}</button></header>
    <div class="ai-body">
      <div class="mix-field"><span class="mix-lbl">Artists</span>
        <div class="mix-artists"><span id="mixChips"></span><input id="mixArtistIn" placeholder="${M.seeds.length ? 'Add another artist…' : 'Type an artist you like…'}" autocomplete="off" maxlength="80"></div>
        <div id="mixSug" class="mix-sug hidden"></div>
      </div>
      <div id="mixQuick" class="mix-quick"></div>
      <div class="mix-field"><span class="mix-lbl">Vibe</span><input id="mixVibe" class="mix-vibe" maxlength="120" placeholder="Optional: a genre or mood, like shoegaze, dream pop, late-night drive"></div>
      <div class="ai-opts">
        <label>Songs <select id="mixCount">${counts}</select></label>
        <label>Mix <select id="mixMode"><option value="mix">Your artists + similar ones</option><option value="discover">Mostly new artists</option><option value="only">Only these artists</option></select></label>
        <button class="btn primary" id="mixGo">${C.svg('sparkle')} Find songs</button>
      </div>
      <div id="mixOut" class="ai-out"><p class="muted small-note">Pick a few artists, type a vibe, or both. Amplite adds their top songs and songs by similar artists, all straight from Spotify. No AI needed.</p></div>
      ${target ? '' : `<p class="muted small-note mix-foot"><a href="#" data-mix-ollama>Use a local AI model (Ollama) instead</a></p>`}
    </div></div>`;
  document.body.append(m);
  $('#mixMode').value = C.store.get('mixMode', 'mix');
  $('#mixMode').onchange = () => C.store.set('mixMode', $('#mixMode').value);
  drawSeeds();
  const close = () => { M.seq++; m.remove(); document.removeEventListener('keydown', onEsc, true); };
  const onEsc = e => { if (e.key === 'Escape') { e.stopPropagation(); if (!$('#mixSug')?.classList.contains('hidden')) { $('#mixSug').classList.add('hidden'); return; } close(); } };
  document.addEventListener('keydown', onEsc, true);
  const input = $('#mixArtistIn');
  input.addEventListener('input', () => { clearTimeout(sugT); const q = input.value.trim(); sugT = setTimeout(() => suggest(q), 220); });
  input.addEventListener('keydown', e => {
    const rows = [...m.querySelectorAll('[data-mix-sug]')], on = rows.findIndex(r => r.classList.contains('on'));
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!rows.length) return; const i = (on + (e.key === 'ArrowDown' ? 1 : rows.length - 1)) % rows.length; rows.forEach((r, j) => r.classList.toggle('on', j === i)); }
    else if (e.key === 'Enter') { e.preventDefault(); if (rows.length && !$('#mixSug').classList.contains('hidden')) rows[Math.max(0, on)].click(); else if (!input.value.trim() && (M.seeds.length || $('#mixVibe').value.trim())) go(); }
    else if (e.key === 'Backspace' && !input.value && M.seeds.length) { M.seeds.pop(); drawSeeds(); }
  });
  $('#mixVibe').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
  m.addEventListener('click', e => {
    if (e.target === m || e.target.closest('[data-mix-close]')) return close();
    if (!e.target.closest('.mix-field')) $('#mixSug')?.classList.add('hidden');
    if (e.target.classList.contains('mix-artists')) input.focus();
    const s = e.target.closest('[data-mix-sug]'); if (s) { addSeed(M.sug[+s.dataset.mixSug]); input.value = ''; $('#mixSug').classList.add('hidden'); input.focus(); return; }
    const rm = e.target.closest('[data-mix-rm]'); if (rm) { M.seeds.splice(+rm.dataset.mixRm, 1); drawSeeds(); return; }
    const qk = e.target.closest('[data-mix-quick]'); if (qk) { addSeed({ name: qk.dataset.mixQuick }); return; }
    if (e.target.closest('[data-mix-ollama]')) { e.preventDefault(); close(); C.openAiDialog(); return; }
    if (e.target.closest('#mixGo, #mixAgain')) return go();
    if (e.target.closest('#mixPlay')) { const sel = selected(); if (sel.length) { C.playUris(sel.map(t => t.uri), 0); close(); } return; }
    if (e.target.closest('#mixSave')) return save(close);
  });
  m.addEventListener('dblclick', e => { const r = e.target.closest('[data-ai-i]'); if (r && !e.target.closest('input')) { const t = M.found[+r.dataset.aiI]; if (t) C.playUris([t.uri], 0); } });
  setTimeout(() => input.focus(), 0);
  // Quick picks: the artists you've listened to most lately.
  C.tasteArtists().then(list => {
    const q = $('#mixQuick'); if (!q || !list.length) return;
    q.innerHTML = `<span class="muted">You play a lot of:</span>` + list.slice(0, 8).map(n => `<button class="mix-q" data-mix-quick="${C.esc(n)}">${C.svg('plus')}${C.esc(n)}</button>`).join('');
    drawSeeds();
  });
}

const selected = () => M.found.filter((t, i) => $(`#aiChk${i}`)?.checked);

async function go() {
  const out = $('#mixOut'), btn = $('#mixGo'); if (!out || M.busy) return;
  const vibe = $('#mixVibe').value.trim(), count = +$('#mixCount').value, mode = $('#mixMode').value;
  let seeds = [...M.seeds];
  if (!seeds.length && !vibe) {
    // Nothing picked: start from what you've been listening to.
    seeds = (await C.tasteArtists()).slice(0, 6).map(name => ({ name }));
    if (!seeds.length) { $('#mixArtistIn').focus(); out.innerHTML = '<p class="ai-msg">Pick at least one artist or type a vibe.</p>'; return; }
  }
  if (mode === 'only' && !seeds.length) { out.innerHTML = '<p class="ai-msg">“Only these artists” needs at least one artist.</p>'; return; }
  const seq = ++M.seq; M.busy = true; btn.disabled = true; M.round++;
  const say = t => { if (seq === M.seq && out.isConnected) out.innerHTML = `<div class="ai-status"><div class="loading small"><span></span><span></span><span></span></div>${C.esc(t)}</div>`; };
  try {
    say('Getting started…');
    const r = await build({ seeds, vibe, count, mode, exclude: M.target?.tracks || [] }, say);
    if (seq !== M.seq) return;
    M.found = r.tracks;
    if (!M.found.length) {
      out.innerHTML = `<p class="ai-msg">${C.rateLimited() ? 'Spotify is limiting lookups right now. Try again in a few minutes.' : 'Couldn’t find songs for that. Try other artists, or a common genre for the vibe.'}</p>`;
      return;
    }
    const short = M.found.length < count ? `<p class="muted small-note">Found ${M.found.length} of ${count}${C.rateLimited() ? ' (Spotify is limiting lookups right now)' : ''}.</p>` : '';
    const name = vibe ? vibe[0].toUpperCase() + vibe.slice(1) : seeds.length ? `${seeds.slice(0, 2).map(s => s.name).join(' & ')} and more` : 'New mix';
    const own = M.target ? [] : C.editablePlaylists();
    out.innerHTML = `<div class="ai-result">
      ${M.target ? '' : `<label class="ai-name">Name <input id="aiName" maxlength="100" value="${C.esc(name.slice(0, 100))}"></label>`}
      <div class="ai-list">${M.found.map((t, i) => `<label class="ai-row" data-ai-i="${i}"><input type="checkbox" id="aiChk${i}" checked>
        ${t.album?.image ? `<img src="${C.esc(t.album.image)}" alt="" loading="lazy">` : `<span class="ph">${C.svg('music')}</span>`}
        <span class="ai-t"><b>${C.esc(t.name)}</b><small>${C.esc(t.artists.map(a => a.name).join(', '))}${t._from === 'related' ? ' · similar artist' : t._from === 'vibe' ? ' · fits the vibe' : ''}</small></span><span class="ai-d">${C.fmt(t.duration)}</span></label>`).join('')}</div>
      ${short}${r.source === 'deezer' ? '<p class="muted small-note">Similar artists from Deezer. Add a Last.fm API key in Settings → Connections for Last.fm’s instead.</p>' : ''}
      <div class="ai-actions"><button class="btn" id="mixAgain">${C.svg('refresh')} Try again</button><span class="flex1"></span>
        <button class="btn" id="mixPlay">${C.svg('play')} Play now</button>
        ${M.target ? `<button class="btn primary" id="mixSave">Add to playlist</button>`
          : `<select id="mixTo" class="mix-to" title="Where to save"><option value="">New playlist</option>${own.slice(0, 200).map(p => `<option value="${C.esc(p.id)}">Add to ${C.esc(p.name)}</option>`).join('')}</select><button class="btn primary" id="mixSave">Save</button>`}
      </div></div>`;
  } catch (e) { if (seq === M.seq) out.innerHTML = `<p class="ai-msg">Something went wrong: ${C.esc(e?.message || e)}</p>`; }
  finally { if (seq === M.seq) { M.busy = false; if (btn.isConnected) btn.disabled = false; } }
}

async function save(close) {
  const tracks = selected(); if (!tracks.length) return C.toast('Tick at least one song.');
  const b = $('#mixSave'); b.disabled = true;
  try {
    const toId = M.target?.id || $('#mixTo')?.value || '';
    if (toId) {
      const p = M.target || C.S.playlists.find(x => x?.id === toId);
      // Skip songs that are already in it.
      let add = tracks;
      if (!M.target) { try { const items = await C.pageAll(`/playlists/${toId}/items`, { limit: 50 }, 2500); const inIt = new Set(items.map(i => (i.item || i.track)?.uri)); add = tracks.filter(t => !inIt.has(t.uri)); } catch {} }
      if (!add.length) { b.disabled = false; return C.toast(`Those songs are already in ${p?.name || 'that playlist'}.`); }
      close();
      await C.addTracksTo({ id: toId, name: p?.name || 'your playlist' }, add);
      await C.refreshPlaylists();
      return;
    }
    const name = ($('#aiName')?.value || 'New mix').trim();
    const pl = await C.api('/me/playlists', { method: 'POST', body: { name, description: `Made with Amplite from ${M.seeds.length ? M.seeds.slice(0, 5).map(s => s.name).join(', ') : 'your listening'}${$('#mixVibe')?.value.trim() ? ' · ' + $('#mixVibe').value.trim().slice(0, 80) : ''}`, public: false } });
    for (let i = 0; i < tracks.length; i += 100) await C.addToPlaylist(pl.id, tracks.slice(i, i + 100).map(t => t.uri));
    close(); C.toast(`Saved “${name}” (${tracks.length} songs)`);
    await C.refreshPlaylists();
    C.navigate('playlist', pl.id);
  } catch (e) { if (b.isConnected) b.disabled = false; if (!C.needsEditPermission(e)) C.toast(`Couldn’t save: ${e.message}`); }
}

export const _test = { build, spread, set ctx(c) { C = c; } };
