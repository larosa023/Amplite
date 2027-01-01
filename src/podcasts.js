import { cascade, stagger, followFill, resumeFill } from './motion.js';
// Podcasts (Settings → General → Extra features). Loaded only when the page opens, and only when it's
// switched on. The page lists the shows you follow, the episodes you're partway through, and each show's
// episodes. Every episode starts where you stopped: Amplite remembers the spot itself, and Spotify's own
// resume point is used too when it's newer (for episodes you played on your phone, say).
let X = null;
const epPos = () => X.store.get('epPos', {}) || {};
const mins = ms => { const m = Math.max(1, Math.round(ms / 60000)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`; };
const when = d => {
  if (!d) return '';
  const t = new Date(d + (d.length === 10 ? 'T00:00:00' : '')), today = new Date(); today.setHours(0, 0, 0, 0);
  const days = Math.round((today - new Date(t.getFullYear(), t.getMonth(), t.getDate())) / 864e5);
  if (days < 1) return 'Today'; if (days < 2) return 'Yesterday'; if (days < 7) return `${days} days ago`;
  return t.toLocaleDateString([], { month: 'short', day: 'numeric', ...(t.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) });
};
// Where an episode stands: { at (ms to start from), done, left (ms), frac (0..1) }.
export function resumeOf(ep, mine = epPos()[ep?.id]) {
  const dur = ep?.duration_ms || mine?.[1] || 0, sp = ep?.resume_point;
  let at = 0, done = !!sp?.fully_played;
  if (sp?.resume_position_ms) at = sp.resume_position_ms;
  if (mine && (!sp || mine[0] > at || done)) { at = mine[0]; done = false; } // Amplite's own spot is newer when it's further on
  if (dur && at > dur - 30000) { done = true; at = 0; }
  return { at, done, left: dur ? Math.max(0, dur - at) : 0, frac: dur && at ? Math.min(1, at / dur) : done ? 1 : 0 };
}
const stateText = (ep, r) => r.done ? 'Played' : r.at > 30000 ? `${mins(r.left)} left` : mins(ep.duration_ms || 0);

async function play(ep, showId) {
  const r = resumeOf(ep), body = showId ? { context_uri: 'spotify:show:' + showId, offset: { uri: ep.uri } } : { uris: [ep.uri] };
  if (r.at > 0) body.position_ms = r.at;
  await X.startPlayback(body);
  if (r.at > 30000) X.toast(`Picking up ${ep.name} where you stopped`);
}
const playing = ep => X.S.now?.uri === ep.uri;
function epRow(ep, i, { showName } = {}) {
  const { esc, svg, img } = X, r = resumeOf(ep), art = img(ep.images || ep.show?.images, 64);
  return `<div class="pod-ep${r.done ? ' done' : ''}${playing(ep) ? ' playing' : ''}" data-ep="${i}">
    <button class="pod-art" data-ep-play title="${r.at > 30000 ? 'Resume' : 'Play'}">${art ? `<img src="${esc(art)}" alt="" loading="lazy" decoding="async">` : `<span class="ph">${svg('podcast')}</span>`}${svg(playing(ep) && !X.S.now?.paused ? 'pause' : 'play')}</button>
    <div class="pod-text"><b>${esc(ep.name || '')}</b>
      <span class="pod-meta">${showName && ep.show?.name ? `<a data-open="podcasts:show:${esc(ep.show.id)}">${esc(ep.show.name)}</a> · ` : ''}${esc(when(ep.release_date))} · <span class="pod-state">${esc(stateText(ep, r))}</span></span>
      ${ep.description ? `<p class="pod-desc">${esc(ep.description.slice(0, 260))}</p>` : ''}
      <div class="pod-bar${r.frac && !r.done ? '' : ' none'}"><i style="--f:${(r.frac * 100).toFixed(1)}%"></i></div></div>
  </div>`;
}
function bindEpisodes(box, list, showId) {
  const go = row => {
    const ep = list[+row.dataset.ep]; if (!ep) return;
    if (playing(ep)) return X.togglePlay();
    play(ep, showId || ep.show?.id).catch(err => X.toast(`Couldn’t play that episode (${err.message}).`));
  };
  box.addEventListener('click', e => { const b = e.target.closest('[data-ep-play]'); if (b) go(b.closest('.pod-ep')); });
  box.addEventListener('dblclick', e => { const row = e.target.closest('.pod-ep'); if (row && !e.target.closest('a, button')) go(row); });
  resumeFill(box.querySelectorAll('.pod-bar:not(.none) i'));
}
// Keeps the rows in step with what's playing while the page is open.
function follow(box, list) {
  X.onEpisode(() => {
    if (!box.isConnected) return X.onEpisode(null);
    box.querySelectorAll('.pod-ep').forEach(row => {
      const ep = list[+row.dataset.ep]; if (!ep) return;
      const on = playing(ep); row.classList.toggle('playing', on);
      const b = row.querySelector('[data-ep-play] .ic:last-child'); if (b) b.outerHTML = X.svg(on && !X.S.now?.paused ? 'pause' : 'play');
    });
  });
}

async function isFollowed(id) {
  try { const r = await X.api('/me/library/contains', { query: { uris: 'spotify:show:' + id } }); if (Array.isArray(r)) return !!r[0]; } catch {}
  try { const r = await X.api('/me/shows/contains', { query: { ids: id } }); return !!r?.[0]; } catch { return null; }
}
async function setFollowed(show, on, btn) {
  btn.disabled = true;
  const method = on ? 'PUT' : 'DELETE';
  try {
    try { await X.api('/me/library', { method, query: { uris: 'spotify:show:' + show.id } }); }
    catch (e) { if (e.status === 401) throw e; await X.api('/me/shows', { method, query: { ids: show.id } }); }
    btn.classList.toggle('on', on); btn.querySelector('span').textContent = on ? 'Following' : 'Follow';
    if (on) followFill(btn);
    X.toast(on ? `Following ${show.name}` : `Unfollowed ${show.name}`);
  } catch (e) { if (!X.needsScope(e, 'user-library-modify', 'follow shows')) X.toast(`Couldn’t ${on ? 'follow' : 'unfollow'}: ${e.message}`); }
  btn.disabled = false;
}

const showCard = sh => `<div class="card pod-card" data-open="podcasts:show:${X.esc(sh.id)}">
  <div class="art">${X.img(sh.images, 300) ? `<img src="${X.esc(X.img(sh.images, 300))}" alt="" loading="lazy">` : `<div class="ph">${X.svg('podcast')}</div>`}</div>
  <div class="card-title">${X.esc(sh.name)}</div><div class="card-sub">${X.esc(sh.publisher || '')}</div></div>`;

async function home(el, alive) {
  const { esc, svg } = X;
  el.innerHTML = `<div class="pad lib pod"><header class="lib-head"><div><h1>Podcasts</h1><p class="nr-sub">Every episode picks up where you stopped.</p></div>
      <div class="lib-ctl"><div class="filter-box">${svg('search')}<input id="podFind" type="search" placeholder="Find a show" autocomplete="off" spellcheck="false"></div></div></header>
    ${(X.store.get('token')?.scope || '').includes('user-read-playback-position') ? '' : `<p class="pod-perm">${svg('info')}<span>Amplite remembers where you stop in each episode. To also pick up where you stopped on your phone, let it see Spotify’s resume points.</span><button class="btn" data-pod-allow>Allow</button></p>`}
    <section id="podFound" hidden><h2 class="pod-h">Shows</h2><div class="grid" id="podFoundGrid"></div></section>
    <section id="podGoing" hidden><h2 class="pod-h">Continue listening</h2><div class="pod-list" id="podGoingList"></div></section>
    <section><h2 class="pod-h">Your shows</h2><div class="grid" id="podShows"><div class="loading small"><span></span><span></span><span></span></div></div></section></div>`;
  el.querySelector('[data-pod-allow]')?.addEventListener('click', () => X.login());
  // shows you follow
  X.pageAll('/me/shows', { limit: 50 }, 300).then(items => {
    if (!alive()) return;
    const shows = (items || []).map(i => i.show || i).filter(s => s?.id);
    const g = el.querySelector('#podShows');
    g.innerHTML = shows.length ? shows.map(showCard).join('') : `<p class="muted">Shows you follow show up here. Find one with the search box, or follow shows in Spotify.</p>`;
    cascade(g.querySelectorAll('.card'));
  }).catch(e => { if (alive()) el.querySelector('#podShows').innerHTML = `<p class="muted">Couldn’t load your shows (${esc(e.message)}).</p>`; });
  // episodes you're partway through
  const m = epPos(), ids = Object.keys(m).filter(id => /^[A-Za-z0-9]{22}$/.test(id) && m[id][1] && m[id][0] > 30000 && m[id][0] < m[id][1] - 30000).sort((a, b) => m[b][2] - m[a][2]).slice(0, 8);
  if (ids.length) X.api('/episodes', { query: { ids: ids.join(','), market: 'from_token' } }).then(d => {
    if (!alive()) return;
    const eps = (d?.episodes || []).filter(Boolean).filter(ep => !resumeOf(ep).done); if (!eps.length) return;
    const sec = el.querySelector('#podGoing'), box = el.querySelector('#podGoingList');
    box.innerHTML = eps.map((ep, i) => epRow(ep, i, { showName: true })).join(''); sec.hidden = false;
    bindEpisodes(box, eps); follow(box, eps); stagger(box.querySelectorAll('.pod-ep'), { dy: 12, step: 50, dur: 380 });
  }).catch(() => {});
  // find a show
  const find = el.querySelector('#podFind'); let ft, seq = 0;
  find.addEventListener('input', () => {
    clearTimeout(ft);
    ft = setTimeout(async () => {
      const q = find.value.trim(), my = ++seq, sec = el.querySelector('#podFound');
      if (!q) { sec.hidden = true; return; }
      try {
        const d = await X.api('/search', { query: { q: q.slice(0, 200), type: 'show', market: 'from_token', limit: 12 } });
        if (my !== seq || !alive()) return;
        const shows = (d?.shows?.items || []).filter(Boolean), g = el.querySelector('#podFoundGrid');
        g.innerHTML = shows.length ? shows.map(showCard).join('') : '<p class="muted">No shows match that.</p>';
        sec.hidden = false; cascade(g.querySelectorAll('.card'));
      } catch (e) { if (my === seq) X.toast(`Search didn’t work (${e.message}).`); }
    }, 300);
  });
}

async function show(el, id, alive) {
  const { esc, svg, img, api } = X;
  const [sh, followed] = await Promise.all([api(`/shows/${id}`, { query: { market: 'from_token' } }), isFollowed(id)]);
  if (!alive()) return;
  let eps = (sh.episodes?.items || []).filter(Boolean), next = sh.episodes?.next ? eps.length : 0;
  // The show's own list doesn't say where you stopped: the episodes lookup does, when Spotify allows it.
  const withResume = async list => {
    const ids = list.map(e => e.id).filter(Boolean).slice(0, 50);
    if (!ids.length) return list;
    try { const d = await api('/episodes', { query: { ids: ids.join(','), market: 'from_token' } }); const by = new Map((d?.episodes || []).filter(Boolean).map(e => [e.id, e])); return list.map(e => by.get(e.id) || e); } catch { return list; }
  };
  eps = await withResume(eps); if (!alive()) return;
  const cover = img(sh.images, 300);
  el.innerHTML = `<div class="pod pod-show"><header class="hero">
      ${cover ? `<img class="hero-art" src="${esc(cover)}" alt="">` : `<div class="hero-art ph">${svg('podcast')}</div>`}
      <div class="hero-text"><div class="hero-kind">Podcast</div><h1>${esc(sh.name)}</h1>
        ${sh.publisher ? `<p class="hero-desc">${esc(sh.publisher)}</p>` : ''}<div class="hero-meta">${sh.total_episodes ? `${sh.total_episodes} episodes` : ''}</div></div></header>
    <div class="actions pad">
      <button class="big-play" data-pod-latest title="Play the newest episode you haven’t finished">${svg('play')}</button>
      ${followed == null ? '' : `<button class="pin-btn follow-btn pod-follow${followed ? ' on' : ''}" data-pod-follow><span>${followed ? 'Following' : 'Follow'}</span></button>`}
    </div>
    <div class="pad">${sh.description ? `<p class="pod-about">${esc(sh.description.slice(0, 600))}</p>` : ''}
      <div class="pod-list" id="podEps">${eps.map((ep, i) => epRow({ ...ep, show: ep.show || { id, name: sh.name } }, i)).join('')}</div>
      <div class="pod-more"><button class="btn" id="podMore" ${next ? '' : 'hidden'}>More episodes</button></div></div></div>`;
  const box = el.querySelector('#podEps');
  bindEpisodes(box, eps, id); follow(box, eps);
  stagger([...box.querySelectorAll('.pod-ep')].slice(0, 12), { dy: 12, step: 40, dur: 360 });
  el.querySelector('[data-pod-follow]')?.addEventListener('click', e => { const b = e.currentTarget; setFollowed(sh, !b.classList.contains('on'), b); });
  el.querySelector('[data-pod-latest]').addEventListener('click', () => {
    const ep = eps.find(x => !resumeOf(x).done) || eps[0];
    if (ep) play(ep, id).catch(err => X.toast(`Couldn’t play that episode (${err.message}).`));
  });
  el.querySelector('#podMore').addEventListener('click', async e => {
    const b = e.currentTarget; b.disabled = true;
    try {
      const d = await api(`/shows/${id}/episodes`, { query: { market: 'from_token', limit: 50, offset: next } });
      if (!alive()) return;
      const more = await withResume((d?.items || []).filter(Boolean)); if (!alive()) return;
      const start = eps.length; eps.push(...more); next = d?.next ? next + more.length : 0;
      box.insertAdjacentHTML('beforeend', more.map((ep, k) => epRow({ ...ep, show: { id, name: sh.name } }, start + k)).join(''));
      const fresh = [...box.querySelectorAll('.pod-ep')].slice(start);
      stagger(fresh.slice(0, 12), { dy: 12, step: 30, dur: 320 }); resumeFill(fresh.map(r => r.querySelector('.pod-bar:not(.none) i')).filter(Boolean));
      b.hidden = !next;
    } catch (err) { X.toast(`Couldn’t load more episodes (${err.message}).`); }
    b.disabled = false;
  });
}

export async function viewPodcasts(el, arg, ctx, alive) {
  X = ctx; X.onEpisode(null);
  const m = /^show:([A-Za-z0-9]{22})$/.exec(arg || '');
  return m ? show(el, m[1], alive) : home(el, alive);
}
