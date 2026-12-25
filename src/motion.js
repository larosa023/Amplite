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

// lyric-roll: the line being sung fills with color, left to right, and across wrapped lines.
// `at` is how far into the line the song is; calling again with the same element only keeps it in time.
const singing = new Map(); // slot -> { el, a }
export function sing(slot, el, dur, at, paused) {
  const s = singing.get(slot);
  if (s && (s.el !== el || !el?.isConnected || calm())) { s.a.cancel(); s.el.classList.remove('mo-sing'); singing.delete(slot); }
  if (!el || calm() || !(dur > 0)) return;
  let a = singing.get(slot)?.a;
  if (!a) {
    if (!el.firstElementChild) { const w = document.createElement('span'); w.textContent = el.textContent; el.replaceChildren(w); }
    el.classList.add('mo-sing');
    a = el.firstElementChild.animate([{ backgroundPosition: '100% 0' }, { backgroundPosition: '0% 0' }], { duration: dur, fill: 'both', easing: `steps(${Math.max(8, Math.round(dur / 45))})` }); // ~22 small steps a second look smooth and cost a third
    singing.set(slot, { el, a }); a.currentTime = Math.max(0, Math.min(dur, at));
  }
  if (Math.abs(Math.min(dur, a.currentTime ?? 0) - Math.max(0, Math.min(dur, at))) > 180) a.currentTime = Math.max(0, Math.min(dur, at)); // you skipped around
  if (paused && a.playState === 'running') a.pause(); else if (!paused && a.playState === 'paused') a.play();
}
// How long a line takes to sing: until the next one, but no longer than its words need (a solo may follow).
export const singTime = (text, gap) => Math.max(400, Math.min(gap * .94, 700 + (text || '').length * 110));
// The new line glides up into place.
export function rollIn(els) { if (!calm()) els.forEach(x => x?.animate([{ transform: 'translateY(16px)', opacity: 0 }, { transform: 'none', opacity: getComputedStyle(x).opacity }], { duration: 420, easing: OUT })); }

// theme-wipe: the new colors spread out from where you clicked.
export function wipe(e, change) {
  if (calm() || !document.startViewTransition) return void change();
  const b = e?.target?.closest?.('button')?.getBoundingClientRect(), key = !e?.clientX && !e?.clientY && b;
  const x = key ? b.left + b.width / 2 : e?.clientX ?? innerWidth / 2, y = key ? b.top + b.height / 2 : e?.clientY ?? 0;
  const root = document.documentElement; root.classList.add('mo-wipe');
  const t = document.startViewTransition(async () => { await Promise.race([change(), new Promise(r => setTimeout(r, 250))]); });
  wipe.now = t;
  t.ready.then(() => root.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))}px at ${x}px ${y}px)`] }, { duration: 620, easing: 'cubic-bezier(.6,0,.2,1)', pseudoElement: '::view-transition-new(root)' })).catch(() => {});
  t.finished.catch(() => {}).finally(() => { if (wipe.now === t) root.classList.remove('mo-wipe'); });
  t.updateCallbackDone.catch(err => console.error(err));
}

// album-wash: the new cover's color sweeps over the background from the cover in the player bar.
export async function wash(bg, picture) {
  if (calm()) return;
  const im = new Image(); im.crossOrigin = 'anonymous'; im.src = picture; try { await im.decode(); } catch { return; }
  const c = document.createElement('canvas'); c.width = c.height = 1; const g = c.getContext('2d'); g.drawImage(im, 0, 0, 1, 1);
  let d; try { d = g.getImageData(0, 0, 1, 1).data; } catch { return; }
  bg.querySelectorAll('.mo-wash').forEach(x => x.remove());
  const mid = (d[0] + d[1] + d[2]) / 3; // the average of a cover is a little muddy: make it richer
  const from = document.querySelector('#npArt')?.getBoundingClientRect(), box = bg.getBoundingClientRect(), u = document.createElement('u'); u.className = 'mo-wash';
  const x = (from?.width ? from.left + from.width / 2 : 60) - box.left, y = (from?.width ? from.top + from.height / 2 : innerHeight - 50) - box.top;
  u.style.cssText = `left:${x}px;top:${y}px;color:rgb(${[0, 1, 2].map(i => Math.max(0, Math.min(255, Math.round((mid + (d[i] - mid) * 1.9) * 1.1)))).join(',')})`; bg.append(u);
  u.animate([{ transform: 'scale(.3)', opacity: 0 }, { opacity: 1, offset: .12 }, { opacity: .95, offset: .62 }, { transform: `scale(${Math.hypot(innerWidth, innerHeight) / 130})`, opacity: 0 }], { duration: 1500, easing: 'cubic-bezier(.35,0,.25,1)', fill: 'both' }).onfinish = () => u.remove();
}

// Next / previous: the old cover slides out and the new one comes in from the side you're heading to.
let dir = 1, dirAt = 0;
export function heading(d) { dir = d; dirAt = Date.now(); document.documentElement.style.setProperty('--dx', d * 16 + 'px'); }
const way = () => { if (dir < 0 && Date.now() - dirAt > 8000) heading(1); return dir; }; // a song that ends by itself goes forward
heading(1);
// Returns false when it won't animate, so the caller can use its plain fade.
export function slideArt(img, src, dist = 40) {
  if (img._to === src) return true;
  img._to = null;
  if (calm() || !src || !img.getAttribute('src') || !img.offsetWidth) return false;
  img._to = src; const pre = new Image(), d = way();
  pre.onload = pre.onerror = () => {
    if (img._to !== src) return; img._to = null;
    const old = img.cloneNode(); old.removeAttribute('id'); old.removeAttribute('data-np'); old.className += ' mo-old';
    Object.assign(old.style, { position: 'absolute', left: img.offsetLeft + 'px', top: img.offsetTop + 'px', width: img.offsetWidth + 'px', height: img.offsetHeight + 'px', opacity: 1, pointerEvents: 'none' });
    img.after(old); img.setAttribute('src', src);
    const o = { duration: 420, easing: 'cubic-bezier(.3,0,.1,1)' }, full = dist >= 100, end = full ? 1 : 0;
    old.animate([{ transform: 'none', opacity: 1 }, { transform: `translateX(${-d * dist}%)`, opacity: end }], { ...o, fill: 'forwards' }).onfinish = () => old.remove();
    img.animate([{ transform: `translateX(${d * dist}%)`, opacity: end }, { transform: 'none', opacity: 1 }], o);
  };
  pre.src = src; return true;
}

// ---- bigger pieces ----
const ui = c => document.documentElement.classList.contains(c);

// Full screen opens from the cover: it grows out of the player (or Home) into the big one, and goes back when you close.
const pct = r => /%/.test(r);
function coverNow() {
  const seen = [...document.querySelectorAll('.lk-gl-art img, .lk-halo-disc img, #npArt')].filter(x => x.getAttribute('src') && x.offsetWidth);
  return seen.find(x => { const r = x.getBoundingClientRect(); return r.bottom > 60 && r.top < innerHeight - 60; }) || document.querySelector('#npArt');
}
const radiusOf = x => { const a = getComputedStyle(x).borderRadius, b = getComputedStyle(x.parentElement); return parseFloat(a) ? a : b.overflow === 'hidden' ? b.borderRadius : a; };
export function coverSpot() { const x = coverNow(); if (!x || calm() || !x.getAttribute('src')) return null; return { r: x.getBoundingClientRect(), sx: screenX, sy: screenY, src: x.src, radius: radiusOf(x), el: x }; }
// The window changes size when it enters or leaves full screen: measure after that has settled.
const settled = () => new Promise(res => { let t = setTimeout(done, 260); function done() { clearTimeout(t); removeEventListener('resize', on); requestAnimationFrame(res); } function on() { clearTimeout(t); t = setTimeout(done, 70); } addEventListener('resize', on); });
const flight = (f, to, radius) => { const k = f.r.width / to.width; return { transform: `translate(${f.r.left + f.sx - screenX - to.left}px, ${f.r.top + f.sy - screenY - to.top}px) scale(${k})`, borderRadius: pct(f.radius) ? f.radius : (parseFloat(f.radius) || 0) / k + 'px', transformOrigin: '0 0' }; };
const ghost = (src, r, radius) => { const g = document.createElement('img'); g.className = 'mo-cover mo-sink'; g.alt = ''; g.src = src; Object.assign(g.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', borderRadius: radius }); document.body.append(g); return g; };
// Puts the flying cover over its landing spot, and keeps it there if the window changes size again on the way.
const land = (g, el) => { const put = () => { const t = el.getBoundingClientRect(); if (t.width) Object.assign(g.style, { translate: '', left: t.left + 'px', top: t.top + 'px', width: t.width + 'px', height: t.height + 'px' }); }; put(); addEventListener('resize', put); return () => removeEventListener('resize', put); };
export async function riseFull(fs, f, alive) {
  if (!f) return;
  // A copy of the cover stays in view from the first moment, while the window is still changing size.
  const c = fs.querySelector('.fs-cover'), g = ghost(f.src, f.r, f.radius); c.style.visibility = 'hidden'; fs.classList.add('mo-wait');
  const follow = () => { g.style.translate = `${f.sx - screenX}px ${f.sy - screenY}px`; }; addEventListener('resize', follow);
  await settled(); removeEventListener('resize', follow); fs.classList.remove('mo-wait');
  if (!alive()) { c.style.visibility = ''; return g.remove(); }
  const radius = getComputedStyle(c).borderRadius, to = c.getBoundingClientRect(); fs.classList.add('mo-rise');
  const off = land(g, c);
  const a = g.animate([flight(f, to, radius), { transform: 'none', borderRadius: radius, transformOrigin: '0 0' }], { duration: 620, easing: 'cubic-bezier(.35,0,.05,1)', fill: 'both' });
  a.onfinish = a.oncancel = () => { off(); c.style.visibility = ''; requestAnimationFrame(() => g.remove()); }; setTimeout(() => fs.classList.remove('mo-rise'), 1200);
}
export async function sinkFull(fs) {
  const c = fs.querySelector('.fs-cover'), im = fs.querySelector('#fsArt'); if (calm() || !im.getAttribute('src')) return;
  const f = { r: c.getBoundingClientRect(), sx: screenX, sy: screenY, radius: getComputedStyle(c).borderRadius };
  document.querySelectorAll('.mo-sink').forEach(x => x.remove()); c.style.visibility = '';
  const g = ghost(im.src, f.r, f.radius);
  await settled(); const x = coverNow(); if (!x?.offsetWidth || fs.classList.contains('show')) return g.remove();
  const to = x.getBoundingClientRect(), radius = radiusOf(x); const off = land(g, x), box = x.closest('.lk-gl-art') || x; box.style.visibility = 'hidden'; // the whole frame, or its dark backing shows
  const a = g.animate([flight(f, to, radius), { transform: 'none', borderRadius: radius, transformOrigin: '0 0' }], { duration: 480, easing: 'cubic-bezier(.4,0,.1,1)', fill: 'both' });
  a.onfinish = a.oncancel = () => { off(); box.style.visibility = ''; g.remove(); };
}

// 3D tilt: covers lean toward the mouse and catch the light. One listener for the whole app; it only works while a cover is under the mouse.
let tilted = null, tiltAt = 0;
function untilt() { if (!tilted) return; tilted.classList.remove('mo-tilt'); tilted.style.transform = ''; tilted = null; }
export function initTilt() {
  document.addEventListener('pointermove', e => {
    const el = e.pointerType === 'mouse' && ui('mo-3d') && !calm() && !e.buttons ? e.target.closest?.('.card .art, .lk-gl-art, .hero-art:not(.liked-art)') : null;
    if (el !== tilted) untilt(); if (!el) return;
    const x = e.clientX, y = e.clientY; if (tiltAt) return;
    tiltAt = requestAnimationFrame(() => {
      tiltAt = 0; if (tilted !== el) { tilted = el; el.style.transform = ''; el._r = el.getBoundingClientRect(); el._s = document.querySelector('#view').scrollTop; const im = el.querySelector('img'); if (im) el.style.setProperty('--gr', getComputedStyle(im).borderRadius); el.classList.add('mo-tilt'); }
      const r = el._r, dy = document.querySelector('#view').scrollTop - el._s, px = Math.max(0, Math.min(1, (x - r.left) / r.width)), py = Math.max(0, Math.min(1, (y - r.top + dy) / r.height)), k = r.width > 300 ? 17 : 26;
      el.style.transform = `perspective(${Math.round(r.width * 2.4)}px) rotateX(${((.5 - py) * k).toFixed(2)}deg) rotateY(${((px - .5) * k).toFixed(2)}deg) scale(1.03)`;
      el.style.setProperty('--mx', (px * 100).toFixed(1) + '%'); el.style.setProperty('--my', (py * 100).toFixed(1) + '%');
    });
  }, { passive: true });
  document.addEventListener('pointerdown', untilt, true); document.documentElement.addEventListener('pointerleave', untilt);
}

// Long names slide along while you point at them.
export function initScrollNames() {
  let cur = null, raf = 0;
  const stop = () => { if (!cur) return; cancelAnimationFrame(raf); const el = cur; cur = null; el.scrollLeft = 0; el.classList.remove('mo-name'); };
  document.addEventListener('mouseover', e => {
    const el = e.target.closest?.('.np-title, .np-artist, .card-title, .card-sub, .tname, .tartist, .talbum, .pl-name, .lk-qt b');
    if (el === cur) return; stop(); if (!el || calm() || el.scrollWidth <= el.clientWidth + 2) return;
    cur = el; el.classList.add('mo-name'); const max = el.scrollWidth - el.clientWidth, run = max / 42 * 1000, t0 = performance.now() + 450;
    const go = now => { if (cur !== el) return; const p = Math.max(0, now - t0) % (2 * run + 1800); el.scrollLeft = p < run ? p / run * max : p < run + 900 ? max : p < 2 * run + 900 ? (1 - (p - run - 900) / run) * max : 0; raf = requestAnimationFrame(go); };
    raf = requestAnimationFrame(go);
  });
}

// Pages come in from the side you're heading to, and cards arrive one after another.
export function pageIn(view, from) {
  clearTimeout(pageIn.t); view.classList.remove('enter'); if (ui('mo-pages')) view.dataset.move = from; else delete view.dataset.move;
  void view.offsetWidth; view.classList.add('enter'); pageIn.t = setTimeout(() => { view.classList.remove('enter'); delete view.dataset.move; }, 900);
}
