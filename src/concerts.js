import { stagger, bump, bellRing, ticketIn } from './motion.js';
// Concerts near you: once a day, the upcoming shows of the artists you play most (Bandsintown),
// within the distance you picked of the place you set in Settings → Connections. New shows get a note
// and a Windows notification; the Concerts page lists them all by date.
export function makeConcerts(X) {
  const KEY = () => 'concerts:' + (X.S.me?.id || '');
  const get = () => ({ at: 0, shows: [], seen: [], told: [], ...(X.store.get(KEY(), null) || {}) });
  const put = v => X.store.set(KEY(), v);
  const cfg = () => X.CFG.ui.concerts || {};
  const miles = () => /^en-(US|GB|LR|MM)$/i.test(navigator.language || '');
  const dist = km => miles() ? `${Math.max(1, Math.round(km * 0.621))} mi` : `${km} km`;
  let busy = null, timer = 0;

  async function artists() {
    const h = await X.histItems().catch(() => []);
    const cut = Date.now() / 1000 - 180 * 86400, c = new Map();
    for (const r of h) {
      if (r.ts < cut) continue;
      const name = r.artists?.[0] || r.artist; if (!name) continue;
      const k = name.toLowerCase(), v = c.get(k) || { name, id: r.artistIds?.[0] || '', n: 0 };
      v.n++; if (!v.id && r.artistIds?.[0]) v.id = r.artistIds[0]; c.set(k, v);
    }
    return [...c.values()].filter(a => a.n >= 3 && !X.isBlocked({ artists: [{ id: a.id, name: a.name }] })).sort((a, b) => b.n - a.n).slice(0, 50);
  }
  async function check(force = false) {
    const c = cfg(); if (!c.lat || !X.IS_APP || !X.S.me) return null;
    const d = get();
    if (!force && Date.now() - d.at < 20 * 3600e3) return d;
    if (busy) return busy;
    busy = (async () => {
      const list = await artists();
      if (!list.length) { const v = { ...d, at: Date.now(), shows: [], none: true }; put(v); return v; }
      const r = await window.amplite.extras('concerts', { artists: list, lat: c.lat, lon: c.lon, radiusKm: c.radius || 80, tmKey: c.tmKey || '' }).catch(() => null);
      if (!r?.ok) { const v = { ...d, error: r?.error || 'Couldn’t check for shows just now.' }; put(v); return v; }
      const now = new Date().toISOString().slice(0, 10);
      const shows = r.shows.filter(s => s.when.slice(0, 10) >= now);
      const before = new Set(d.shows.map(s => s.id)), fresh = d.at ? shows.filter(s => !before.has(s.id)) : [];
      const v = { at: Date.now(), shows, seen: d.at ? d.seen.filter(id => shows.some(s => s.id === id)) : shows.map(s => s.id), told: d.told || [], failed: r.failed, checked: r.checked, place: c.place };
      put(v);
      if (fresh.length && c.alerts !== false) tell(fresh);
      badge();
      return v;
    })().finally(() => { busy = null; });
    return busy;
  }
  function tell(fresh) {
    const s = fresh[0], when = day(s.when);
    const msg = fresh.length === 1 ? `${s.artist} is playing ${s.venue || s.city} on ${when}` : `${fresh.length} new concerts near you, starting with ${s.artist} on ${when}`;
    X.toast(msg, { label: 'Show', run: () => X.navigate('concerts') }, 9000);
    try { const n = new Notification('Amplite · Concerts near you', { body: msg, silent: true }); n.onclick = () => { window.focus(); X.navigate('concerts'); }; } catch {}
  }
  function unseen() { const d = get(), seen = new Set(d.seen); return d.shows.filter(s => !seen.has(s.id)).length; }
  function badge() {
    const b = document.getElementById('ccBadge'); if (!b) return;
    const n = unseen(), up = n > (+b.dataset.n || 0); b.dataset.n = n; b.textContent = n > 99 ? '99+' : String(n); b.hidden = !n;
    if (up && n) { bump(b); bellRing(b.closest('.nav-item')?.querySelector('svg')); }
  }
  function schedule() {
    clearTimeout(timer);
    const d = get(), wait = cfg().lat ? Math.max(60e3, 20 * 3600e3 - (Date.now() - d.at)) : 6 * 3600e3;
    timer = setTimeout(async () => { await check().catch(() => {}); schedule(); }, wait);
  }
  const day = w => { const t = new Date(w); return isNaN(t) ? w : t.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }); };

  async function view(el, alive) {
    const { esc, svg } = X, c = cfg();
    const head = sub => `<header class="lib-head"><div><h1>Concerts near you</h1><p class="nr-sub" id="ccStatus">${sub}</p></div>
      <div class="lib-ctl"><div class="seg st-range cc-tabs"><button data-open="concerts:" class="on">Near you</button><button data-open="setlists:">Setlists</button></div>${c.lat ? `<button class="pill-btn ghost" id="ccRefresh">${svg('refresh')} Check now</button>` : ''}<button class="btn ctl" id="ccSettings">${svg('gear')} ${c.lat ? 'Change place' : 'Set your place'}</button></div></header>`;
    if (!c.lat) {
      el.innerHTML = `<div class="pad nr cc">${head('')}<div class="cc-empty">${svg('ticket')}<h2>Where should Amplite look?</h2><p>Type your town or postcode, and Amplite checks the artists you play most for shows nearby, once a day.</p>
        <div class="cc-loc"><input class="set-text" id="ccPlaceQuick" placeholder="Town, state" autocomplete="off" spellcheck="false" maxlength="80"><button class="btn primary" id="ccQuickSave">Look for shows</button></div></div></div>`;
      el.querySelector('#ccSettings').onclick = () => X.openSettings('connect');
      const go = async () => {
        const q = el.querySelector('#ccPlaceQuick').value.trim(); if (!q) return;
        const r = await window.amplite.extras('geocode', { q }).catch(() => null);
        if (!r?.ok) return X.toast(r?.error || 'Couldn’t find that place.');
        X.setK('ui.concerts', { radius: 80, alerts: true, ...cfg(), place: r.place.name, lat: r.place.lat, lon: r.place.lon });
        reset(); X.navigate('concerts', '', false);
      };
      el.querySelector('#ccQuickSave').onclick = go;
      el.querySelector('#ccPlaceQuick').addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
      return;
    }
    const paint = (d, checking) => {
      const sub = checking ? '<span class="nr-spin"></span>Looking for shows by the artists you play most…'
        : `Within ${dist(c.radius || 80)} of ${esc(c.place || '')}${d.at ? ` · checked ${X.since(d.at)}` : ''}${d.checked ? ` · ${d.checked} artists` : ''}`;
      const seen = new Set(d.seen), months = new Map();
      for (const s of d.shows) { const k = s.when.slice(0, 7); if (!months.has(k)) months.set(k, []); months.get(k).push(s); }
      const card = s => {
        const t = new Date(s.when), isNew = !seen.has(s.id);
        return `<article class="cc-show${isNew ? ' new' : ''}">
          <div class="cc-date"><small>${esc(t.toLocaleDateString([], { month: 'short' }))}</small><b>${t.getDate() || ''}</b><small>${esc(t.toLocaleDateString([], { weekday: 'short' }))}</small></div>
          <div class="cc-main"><h3>${s.artistId ? `<a data-open="artist:${esc(s.artistId)}">${esc(s.artist)}</a>` : esc(s.artist)}${isNew ? ' <em class="cc-new">New</em>' : ''}</h3>
            <p>${esc(s.venue)}${s.city ? ` · ${esc(s.city)}` : ''} · ${dist(s.km)} away${isNaN(t) ? '' : ` · ${esc(t.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }))}`}</p>
            ${s.lineup.length > 1 ? `<p class="muted">With ${esc(s.lineup.filter(x => x.toLowerCase() !== s.artist.toLowerCase()).slice(0, 4).join(', '))}</p>` : ''}</div>
          <button class="pill-btn ghost cc-sl" data-open="setlists:likely:${esc(s.artist)}" title="What ${esc(s.artist)} has been playing lately">${svg('setlist')} Setlist</button>
          ${s.url ? `<a class="pill-btn cc-tix" href="${esc(s.url)}" target="_blank" rel="noopener">${svg('ticket')} Tickets</a>` : ''}
        </article>`;
      };
      el.innerHTML = `<div class="pad nr cc">${head(sub)}
        ${d.error && !d.shows.length ? `<div class="empty small"><p>${esc(d.error)}</p></div>` : ''}
        ${!checking && d.at && !d.shows.length && !d.error ? `<div class="cc-empty">${svg('ticket')}<h2>No shows nearby yet</h2><p>${d.none ? 'Play some music first, so Amplite knows whose shows to look for.' : `None of the ${d.checked || ''} artists you play most have a show within ${dist(c.radius || 80)} right now. Amplite checks again every day.`}</p></div>` : ''}
        ${[...months].map(([k, list]) => `<section class="cc-month"><h2>${esc(new Date(k + '-15').toLocaleDateString([], { month: 'long', year: 'numeric' }))}</h2>${list.map(card).join('')}</section>`).join('')}
        ${checking && !d.shows.length ? '<div class="grid">' + '<div class="skel"></div>'.repeat(4) + '</div>' : ''}</div>`;
      el.querySelector('#ccSettings').onclick = () => X.openSettings('connect');
      const rb = el.querySelector('#ccRefresh'); if (rb) { rb.disabled = checking; rb.onclick = async () => { paint(get(), true); paint(await check(true) || get(), false); }; }
      if (!checking) { stagger(el.querySelectorAll('.cc-show:not(.new)'), { dy: 18, step: 50, max: 900 }); ticketIn(el.querySelectorAll('.cc-show.new')); }
    };
    const d = get();
    const stale = Date.now() - d.at > 20 * 3600e3 || d.place !== c.place;
    paint(d, stale);
    if (stale) { const v = await check(true); if (alive()) paint(v || get(), false); }
    // Opening the page counts as seeing what's on it.
    setTimeout(() => { if (!alive()) return; const v = get(); v.seen = v.shows.map(s => s.id); put(v); badge(); }, 2500);
  }
  function reset() { const d = get(); d.at = 0; put(d); schedule(); }
  return { check, view, reset, badge, schedule };
}
