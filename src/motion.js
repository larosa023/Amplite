// Small animations, adapted from Anthony's animation hub (larosa023.github.io/animation-hub).
// Each one belongs to something you just did, uses only transform/opacity/clip-path, and cleans up after itself.
// None of them run in lite mode or when Windows is set to show fewer animations.
const still = matchMedia('(prefers-reduced-motion: reduce)');
export const calm = () => still.matches || document.hidden || document.documentElement.classList.contains('lite');
const OUT = 'cubic-bezier(.2,.8,.2,1)', POP = 'cubic-bezier(.3,1.7,.4,1)';

// play-pause: the triangle splits into the two bars. "on" (here or on the button) means pause bars.
export const playPause = (on = false) => `<svg class="ic fill pp${on ? ' on' : ''}" viewBox="0 0 24 24" aria-hidden="true"><path/><path/></svg>`;
// mute-cut: the waves tuck in and a slash is drawn across the speaker.
export const speaker = (muted = false) => `<svg class="ic spk${muted ? ' on' : ''}" viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4z"/><path class="w" d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path class="w" d="M19.07 4.93a10 10 0 0 1 0 14.14"/><path class="x" d="M3 3l18 18" pathLength="1"/></svg>`;
// wave-bars: next to the song that's playing, in song lists.
export const BARS = '<i class="eq" aria-hidden="true"><b></b><b></b><b></b></i>';

// i-heart + liked-song-glow: the heart fills from the bottom, pops, and sends out two rings.
export function heart(btn) {
  const ic = btn?.querySelector('svg'); if (!ic || calm() || !btn.offsetWidth) return;
  const s = ic.getBoundingClientRect(), b = btn.getBoundingClientRect(), box = document.createElement('span'); box.className = 'mo-heart';
  Object.assign(box.style, { left: s.left - b.left + 'px', top: s.top - b.top + 'px', width: s.width + 'px', height: s.height + 'px' });
  box.innerHTML = '<i></i><i></i>'; const full = ic.cloneNode(true); full.removeAttribute('class'); box.append(full);
  btn.classList.add('mo-filling'); btn.append(box);
  full.animate([{ clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 340, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'both' });
  box.animate([{ transform: 'none' }, { transform: 'scale(1.3)', offset: .45 }, { transform: 'none' }], { duration: 420, delay: 260, easing: OUT });
  box.querySelectorAll('i').forEach((r, k) => r.animate([{ transform: 'scale(.6)', opacity: .7 }, { transform: 'scale(2.6)', opacity: 0 }], { duration: 750, delay: 300 + k * 170, easing: 'ease-out', fill: 'forwards' }));
  setTimeout(() => { box.remove(); btn.classList.remove('mo-filling'); }, 1250);
}

// tab-pill: the highlight slides from the old choice to the new one. `change` does the actual switch.
export function pill(box, sel, change) {
  const old = !calm() && box?.querySelector(sel), a = old && old.getBoundingClientRect();
  change();
  const now = old && box.querySelector(sel); if (!now || now === old || !a.width) return;
  const b = now.getBoundingClientRect(); if (!b.width) return;
  now.querySelector(':scope > .mo-pill')?.remove();
  const t = now.style.transition; now.style.transition = 'none';
  const c = getComputedStyle(now), g = document.createElement('span'); g.className = 'mo-pill';
  Object.assign(g.style, { background: c.background, borderRadius: c.borderRadius, boxShadow: c.boxShadow });
  now.append(g); now.classList.add('mo-to'); box.classList.add('mo-box');
  const anim = g.animate([{ transform: `translate(${a.left - b.left}px, ${a.top - b.top}px)`, width: a.width + 'px', height: a.height + 'px' }, { transform: 'none', width: b.width + 'px', height: b.height + 'px' }], { duration: 340, easing: 'cubic-bezier(.3,1.25,.4,1)' });
  anim.onfinish = anim.oncancel = () => { g.remove(); now.classList.remove('mo-to'); now.style.transition = t; if (!box.querySelector('.mo-pill')) box.classList.remove('mo-box'); };
}

// song-joins-playlist: the cover flies into the playlist in the sidebar, which shows +1.
let last = { x: 0, y: 0, t: 0 };
for (const ev of ['pointerdown', 'drop']) addEventListener(ev, e => { last = { x: e.clientX, y: e.clientY, t: Date.now() }; }, true);
export function joinPlaylist(id, image, count) {
  if (calm()) return;
  const side = document.querySelector('#playlists'), item = side?.querySelector(`.pl-item[data-id="${CSS.escape(id)}"]`);
  const row = item?.offsetWidth ? item : item?.closest('.pl-folder')?.querySelector('.folder-row'); if (!row) return;
  const r = row.getBoundingClientRect(), s = side.getBoundingClientRect(); if (r.bottom < s.top || r.top > s.bottom || r.top > innerHeight) return;
  const to = (row.querySelector('img') || row).getBoundingClientRect(), x = to.left + Math.min(to.width, 48) / 2, y = to.top + to.height / 2;
  const land = () => {
    row.animate([{ transform: 'none' }, { transform: 'scale(1.04)', offset: .35 }, { transform: 'none' }], { duration: 380, easing: OUT });
    const n = document.createElement('span'); n.className = 'mo-plus'; n.textContent = '+' + count; Object.assign(n.style, { left: r.right - 40 + 'px', top: r.top + r.height / 2 - 12 + 'px' });
    document.body.append(n);
    n.animate([{ transform: 'scale(0)', opacity: 1 }, { transform: 'none', opacity: 1, offset: .25, easing: 'linear' }, { transform: 'none', opacity: 1, offset: .75 }, { transform: 'translateY(-10px)', opacity: 0 }], { duration: 1300, easing: POP }).onfinish = () => n.remove();
  };
  if (!image || Date.now() - last.t > 8000) return land();
  const f = document.createElement('img'); f.className = 'mo-fly'; f.src = image; f.alt = ''; document.body.append(f);
  const at = (px, py, k) => `translate(${px - 26}px, ${py - 26}px) scale(${k})`;
  f.animate([{ transform: at(last.x, last.y, .4), opacity: 0 }, { transform: at(last.x, last.y - 14, 1), opacity: 1, offset: .22 }, { transform: at((last.x + x) / 2, Math.min(last.y, y) - 30, .85), opacity: 1, offset: .6 }, { transform: at(x, y, .35), opacity: .75 }], { duration: 620, easing: 'cubic-bezier(.5,0,.3,1)' }).onfinish = () => { f.remove(); land(); };
}

// album-page-opens: the cover you clicked grows into the page's big cover.
let from = null, flying = null;
export function rememberCover(el) {
  const im = el?.querySelector?.('img'); from = null; if (!im?.src || calm()) return;
  const r = im.getBoundingClientRect(); if (r.width < 24) return;
  from = { r, src: im.currentSrc || im.src, radius: getComputedStyle(im).borderRadius, t: Date.now() };
}
export const landCover = view => { const f = from; from = null; if (f && Date.now() - f.t < 1500) queueMicrotask(() => growCover(view, f)); };
export function dropCover() { flying?.(); }
function growCover(view, f) {
  const art = view.querySelector('img.hero-art'); if (!art || calm()) return;
  dropCover();
  art.style.animation = 'none'; const b = art.getBoundingClientRect(), c = getComputedStyle(art); if (!b.width) { art.style.animation = ''; return; }
  const g = document.createElement('img'); g.className = 'mo-cover'; g.alt = ''; g.src = f.src;
  Object.assign(g.style, { left: b.left + 'px', top: b.top + 'px', width: b.width + 'px', height: b.height + 'px' });
  document.body.append(g); art.style.visibility = 'hidden'; view.querySelector('.hero')?.classList.add('mo-open');
  const k = f.r.width / b.width, px = v => parseFloat(v) || 0, round = /%/.test(f.radius) ? f.radius : px(f.radius) / k + 'px';
  const a = g.animate([{ transform: `translate(${f.r.left - b.left}px, ${f.r.top - b.top}px) scale(${k}, ${f.r.height / b.height})`, borderRadius: round }, { transform: 'none', borderRadius: c.borderRadius }], { duration: 440, easing: 'cubic-bezier(.4,0,.1,1)', fill: 'both' });
  const end = () => { if (flying !== end) return; flying = null; art.style.visibility = ''; g.remove(); view.removeEventListener('scroll', end); a.cancel(); };
  flying = end; a.onfinish = end; view.addEventListener('scroll', end, { passive: true, once: true });
}

// queue-shuffle: rows slide to their new places. Call before the change, then call the result after it.
export function reorder(box, sel) {
  const was = new Map(), pics = new Map();
  box.querySelectorAll(sel).forEach(x => { if (was.has(x.dataset.uri)) return; was.set(x.dataset.uri, x.getBoundingClientRect().top); pics.set(x.dataset.uri, x.querySelector('img')); });
  return () => {
    // Covers already on screen are reused, so they don't fade in again.
    box.querySelectorAll(sel).forEach(x => { const o = pics.get(x.dataset.uri), n = x.querySelector('img'); if (o && n && o.src === n.src) { pics.delete(x.dataset.uri); n.replaceWith(o); } });
    if (!was.size || calm()) return;
    const rows = [...box.querySelectorAll(sel)].map(x => [x, x.getBoundingClientRect().top]).filter(([, t]) => t < innerHeight);
    rows.forEach(([x, t], i) => {
      const w = was.get(x.dataset.uri), o = { duration: 420, delay: Math.min(i, 10) * 18, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'backwards' };
      if (w === undefined) x.animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], o);
      else if (Math.abs(w - t) > 1) x.animate([{ transform: `translateY(${Math.max(-600, Math.min(600, w - t))}px)` }, { transform: 'none' }], o);
    });
  };
}

// look-picker-flip: the look cards turn over one after another when the picker opens.
export function flipIn(cards) {
  if (calm()) return;
  [...cards].forEach((x, i) => x.animate([{ transform: 'perspective(500px) rotateY(95deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 460, delay: i * 45, easing: 'cubic-bezier(.3,1.4,.4,1)', fill: 'backwards' }));
}
