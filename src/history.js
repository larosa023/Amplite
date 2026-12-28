import { cascade, stagger } from './motion.js';
// Song history: every song you've played, newest first, a day at a time, searchable. Loaded only when
// the page opens. Days are drawn as you scroll, so years of plays open as quickly as a week.
let X = null, obs = null;
const keyOf = s => (s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
const artOf = r => (r.artists?.length ? r.artists.join(', ') : r.artist) || '';
const dayKey = ts => { const d = new Date(ts * 1000); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
const hrs = ms => { const m = Math.round(ms / 60000); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`; };
function dayName(k) {
  const y = Math.floor(k / 10000), m = Math.floor(k / 100) % 100 - 1, d = k % 100, date = new Date(y, m, d);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const diff = Math.round((today - date) / 864e5);
  const long = date.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric', ...(y !== today.getFullYear() ? { year: 'numeric' } : {}) });
  return diff === 0 ? `Today <small>${long}</small>` : diff === 1 ? `Yesterday <small>${long}</small>` : long;
}
// Groups plays into days, newest day first, newest play first within the day.
function byDay(items) {
  const days = new Map();
  for (let i = items.length - 1; i >= 0; i--) {
    const r = items[i]; if (!r?.ts || !r.title) continue;
    const k = dayKey(r.ts); let D = days.get(k);
    if (!D) days.set(k, D = { k, plays: [], ms: 0 });
    D.plays.push(r); D.ms += r.ms || r.duration || 210000;
  }
  return [...days.values()].sort((a, b) => b.k - a.k);
}
const time = ts => new Date(ts * 1000).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
function rowHTML(r, i) {
  const { esc, svg } = X;
  return `<div class="hs-row" data-hi="${i}">
    <span class="hs-time">${time(r.ts)}</span>
    <button class="hs-art" data-hs-play title="Play">${r.image ? `<img src="${esc(r.image)}" alt="" loading="lazy" decoding="async">` : `<span class="ph">${svg('music')}</span>`}${svg('play')}</button>
    <div class="hs-text"><b>${esc(r.title)}</b><span>${r.artistIds?.[0] ? `<a data-hs-artist="${esc(r.artistIds[0])}">${esc(artOf(r))}</a>` : esc(artOf(r))}</span></div>
    <span class="hs-album">${r.albumId ? `<a data-open="album:${esc(r.albumId)}">${esc(r.album || '')}</a>` : esc(r.album || '')}</span>
    <span class="hs-src">${r.src === 'lastfm' ? 'Last.fm' : ''}</span>
  </div>`;
}
let VIEW = null; // { days, flat, shown }
function dayHTML(D) {
  const start = VIEW.flat.length;
  VIEW.flat.push(...D.plays);
  return `<section class="hs-day" data-day="${D.k}"><header><h3>${dayName(D.k)}</h3><span>${D.plays.length} song${D.plays.length === 1 ? '' : 's'} · ${hrs(D.ms)}</span>
      <button class="icon-btn" data-hs-day="${D.k}" title="Play this day">${X.svg('play')}</button></header>
    ${D.plays.map((r, j) => rowHTML(r, start + j)).join('')}</section>`;
}
function more(box, first = false) {
  let rows = 0; const html = [], n0 = box.querySelectorAll('.hs-day').length;
  while (VIEW.shown < VIEW.days.length && rows < 220) { const D = VIEW.days[VIEW.shown++]; rows += D.plays.length; html.push(dayHTML(D)); }
  if (!html.length) return;
  box.querySelector('#hsSentinel').insertAdjacentHTML('beforebegin', html.join(''));
  const fresh = [...box.querySelectorAll('.hs-day')].slice(n0);
  if (first) cascade(fresh[0]?.querySelectorAll('.hs-row') || []);
  else stagger(fresh.map(d => d.querySelector('header')), { dy: 10, step: 40, dur: 320 });
}
function draw(el, items) {
  const box = el.querySelector('#hsList');
  VIEW = { days: byDay(items), flat: [], shown: 0 };
  box.innerHTML = VIEW.days.length ? '<div id="hsSentinel"></div>' : `<div class="empty small"><p>${el.querySelector('#hsFind').value ? 'Nothing you’ve played matches that.' : 'Songs you play show up here, by day.'}</p></div>`;
  if (!VIEW.days.length) return;
  more(box, true);
  obs?.disconnect();
  obs = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting) && box.isConnected) more(box); }, { root: document.getElementById('view'), rootMargin: '1200px' });
  obs.observe(box.querySelector('#hsSentinel'));
}
async function play(r) {
  if (r.uri) return X.playUris([r.uri], 0);
  const t = await X.resolveRec(r.artist || r.artists?.[0], r.title).catch(() => null);
  if (t?.uri) X.playUris([t.uri], 0); else X.toast('Couldn’t find that song on Spotify.');
}
export async function viewHistory(el, ctx, alive) {
  X = ctx;
  const items = await X.histItems();
  if (!alive()) return;
  const total = items.length, first = items[0]?.ts;
  el.innerHTML = `<div class="pad nr hs"><header class="lib-head"><div><h1>History</h1>
      <p class="nr-sub">${total ? `${total.toLocaleString()} plays since ${new Date(first * 1000).toLocaleDateString([], { month: 'long', day: 'numeric', year: 'numeric' })}` : ''}</p></div>
      <div class="lib-ctl"><div class="filter-box">${X.svg('search')}<input id="hsFind" type="search" placeholder="Search songs, artists, albums" autocomplete="off" spellcheck="false"></div>
        <input type="date" id="hsDate" class="hs-date" title="Go to a day" max="${new Date().toISOString().slice(0, 10)}"></div></header>
    ${X.isPrivate() ? `<p class="hs-priv">${X.svg('eyeoff')} Private listening is on, so what you play now isn’t added here.</p>` : ''}
    <div id="hsList"></div></div>`;
  let shown = items;
  draw(el, shown);
  const find = el.querySelector('#hsFind'); let ft;
  find.addEventListener('input', () => {
    clearTimeout(ft);
    ft = setTimeout(() => {
      const q = keyOf(find.value.trim());
      shown = q ? items.filter(r => keyOf(`${r.title} ${artOf(r)} ${r.album || ''}`).includes(q)) : items;
      draw(el, shown);
      const sub = el.querySelector('.nr-sub'); if (sub && q) sub.textContent = `${shown.length.toLocaleString()} play${shown.length === 1 ? '' : 's'} match`;
      else if (sub) sub.textContent = total ? `${total.toLocaleString()} plays since ${new Date(first * 1000).toLocaleDateString([], { month: 'long', day: 'numeric', year: 'numeric' })}` : '';
    }, 140);
  });
  el.querySelector('#hsDate').addEventListener('change', e => {
    const v = e.target.value; if (!v) return;
    const k = +v.replace(/-/g, ''), box = el.querySelector('#hsList');
    const i = VIEW.days.findIndex(D => D.k <= k); if (i < 0) return X.toast('Nothing played that far back.');
    while (VIEW.shown <= i) more(box);
    const sec = box.querySelector(`[data-day="${VIEW.days[i].k}"]`); if (!sec) return;
    const view = document.getElementById('view');
    view.scrollTo({ top: view.scrollTop + sec.getBoundingClientRect().top - view.getBoundingClientRect().top - 70, behavior: 'smooth' });
    if (VIEW.days[i].k !== k) X.toast('Nothing played that day, so here’s the day before.');
    sec.querySelector('header')?.animate([{ background: 'color-mix(in srgb, var(--accent) 30%, transparent)' }, { background: 'transparent' }], { duration: 1400 });
  });
  el.firstElementChild.addEventListener('click', e => {
    const a = e.target.closest('[data-hs-artist]'); if (a) { X.navigate('artist', a.dataset.hsArtist); return; }
    const d = e.target.closest('[data-hs-day]');
    if (d) { const D = VIEW.days.find(x => x.k === +d.dataset.hsDay); const uris = [...new Set((D?.plays || []).slice().reverse().map(r => r.uri).filter(Boolean))]; if (uris.length) X.playUris(uris, 0); else X.toast('Those plays came from Last.fm, so there’s nothing to play directly.'); return; }
    const row = e.target.closest('[data-hs-play]')?.closest('.hs-row'); if (row) play(VIEW.flat[+row.dataset.hi]);
  });
  el.firstElementChild.addEventListener('dblclick', e => { const row = e.target.closest('.hs-row'); if (row && !e.target.closest('a,button')) play(VIEW.flat[+row.dataset.hi]); });
}
