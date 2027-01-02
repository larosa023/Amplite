// Small animations, adapted from Anthony's animation hub (larosa023.github.io/animation-hub).
// Each one belongs to something you just did, uses only transform/opacity/clip-path, and cleans up after itself.
// None of them run in lite mode or when Windows is set to show fewer animations.
const still = matchMedia('(prefers-reduced-motion: reduce)');
// `el`: an element in the Mini Amp's own window counts as on screen even when the main window is tucked away.
export const calm = el => still.matches || (el?.ownerDocument || document).hidden || document.documentElement.classList.contains('lite');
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
export function reorder(box, sel, { deal = false } = {}) {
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
      else if (Math.abs(w - t) > 1) {
        const dy = Math.max(-600, Math.min(600, w - t));
        if (!deal) x.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], o);
        else { // shuffle: the songs lift and swap places like cards being dealt
          const sx = (i % 2 ? 1 : -1) * (14 + (i * 7) % 16), r = (i % 2 ? 1 : -1) * (3 + i % 4);
          x.animate([{ transform: `translateY(${dy}px)` }, { transform: `translate(${sx}px,${dy * .45}px) rotate(${r}deg) scale(1.03)`, offset: .45 }, { transform: 'none' }], { ...o, duration: 600, delay: Math.min(i, 12) * 30 });
        }
      }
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
export function sing(slot, el, words, at, paused) {
  const dur = words?.dur;
  const s = singing.get(slot);
  if (s && (s.el !== el || !el?.isConnected || calm())) { s.a.cancel(); s.el.classList.remove('mo-sing'); singing.delete(slot); }
  if (!el || calm() || !(dur > 0)) return;
  let a = singing.get(slot)?.a;
  if (!a) {
    if (!el.firstElementChild) { const w = document.createElement('span'); w.textContent = el.textContent; el.replaceChildren(w); }
    el.classList.add('mo-sing');
    a = el.firstElementChild.animate(words.at.map(([t, x]) => ({ offset: t, backgroundPosition: `${(100 - x * 100).toFixed(2)}% 0` })), { duration: dur, fill: 'both', easing: `steps(${Math.max(8, Math.round(dur / 45))})` }); // ~22 small steps a second look smooth and cost a third
    singing.set(slot, { el, a }); a.currentTime = Math.min(dur, at);
  }
  if (Math.abs(Math.min(dur, a.currentTime ?? 0) - Math.min(dur, at)) > 60) a.currentTime = Math.min(dur, at); // keep it on the song, and follow when you skip around
  if (paused && a.playState === 'running') a.pause(); else if (!paused && a.playState === 'paused') a.play();
}
// When each word of a line is sung. Most lyrics only say when a line starts, so the rest is worked out from the
// song itself: how fast its busier lines go by gives the singer's pace, long words get longer, and commas get a breath.
const beats = w => Math.max(1, (w.toLowerCase().replace(/[^a-zà-ÿ']/g, '').replace(/(?<=[^aeiouy])e(s|d)?$/, '').match(/[aeiouyà-ÿ]+/g) || []).length || Math.ceil(w.length / 3)) + (/[,;:.!?)—-]$/.test(w) ? .6 : 0);
const beatsIn = text => text.split(/\s+/).filter(Boolean).reduce((n, w) => n + beats(w), 0);
const paces = new WeakMap(); // a song's lines -> ms per syllable
function pace(lines) {
  if (!paces.has(lines)) {
    const v = lines.slice(0, -1).map((l, i) => l.text ? (lines[i + 1].t - l.t) / beatsIn(l.text) : 0).filter(x => x > 60).sort((a, b) => a - b);
    paces.set(lines, Math.max(110, Math.min(480, (v[Math.floor(v.length * .4)] || 260) * .92)));
  }
  return paces.get(lines);
}
// -> { dur, at: [[time 0..1, how much of the line is lit 0..1], …] }
export function wordTimes(lines, i, songEnd) {
  const l = lines[i]; if (!l?.text) return null;
  const gap = Math.max(300, (lines[i + 1]?.t ?? songEnd) - l.t);
  if (l.words?.length) { // this song's lyrics say when each word is sung
    const len = l.text.length || 1, dur = Math.max(200, Math.min(gap, (l.end ?? l.words.at(-1).t + 400) - l.t)), at = [[0, 0]];
    for (const w of l.words) at.push([Math.max(at.at(-1)[0], Math.min(1, (w.t - l.t) / dur)), Math.min(1, w.from / len)]);
    at.push([1, 1]); return { dur, at };
  }
  const parts = l.text.match(/\S+\s*/g) || [], all = parts.reduce((n, w) => n + beats(w.trim()), 0), dur = Math.max(300, Math.min(gap * .96, all * pace(lines)));
  let b = 0, c = 0; const at = [[0, 0]];
  for (const w of parts) { b += beats(w.trim()); c += w.length; at.push([Math.min(1, b / all), Math.min(1, c / l.text.length)]); }
  at[at.length - 1] = [1, 1]; return { dur, at };
}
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
export function slideArt(img, src, dist = 40, blend = 0) {
  if (img._to === src) return true;
  img._to = null;
  if (calm() || !src || !img.getAttribute('src') || !img.offsetWidth) return false;
  img._to = src; const pre = new Image(), d = way();
  pre.onload = pre.onerror = () => {
    if (img._to !== src) return; img._to = null;
    const old = img.cloneNode(); old.removeAttribute('id'); old.removeAttribute('data-np'); old.className += ' mo-old';
    Object.assign(old.style, { position: 'absolute', left: img.offsetLeft + 'px', top: img.offsetTop + 'px', width: img.offsetWidth + 'px', height: img.offsetHeight + 'px', opacity: 1, pointerEvents: 'none' });
    img.after(old); img.setAttribute('src', src);
    if (blend > 0) { // crossfade: the old cover melts into the new one over the same seconds the songs fade together
      old.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.97)' }], { duration: blend, easing: 'ease-in-out', fill: 'forwards' }).onfinish = () => old.remove();
      img.animate([{ transform: 'scale(1.03)' }, { transform: 'none' }], { duration: blend, easing: 'ease-out' });
      return;
    }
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

// ---- 1.39 ----

// eq-curve: in Settings a curve over the sliders shows the EQ's shape, and picking a preset springs
// every slider and the curve to the new spot. The sound changes at once; only the picture glides.
// It draws only while something is moving, then stops.
export function eqShape(box, gains, glide, curve) {
  if (!box) return;
  const st = box._eq ||= { g: gains.slice(), v: gains.map(() => 0), T: gains.slice(), raf: 0 };
  st.T = gains.slice(); st.glide = !!glide && !calm() && !!box.offsetWidth;
  if (curve && !st.c) { st.c = document.createElement('canvas'); st.c.className = 'eq-curve'; st.c.setAttribute('aria-hidden', 'true'); box.querySelector('.eq-bands')?.before(st.c); st.ro = new ResizeObserver(() => { st.xs = null; draw(st, box); }); st.ro.observe(st.c); } // draws when Settings shows it, and on resize
  const ins = () => [...box.querySelectorAll('[data-eqi]')];
  const put = g => ins().forEach(i => { const k = +i.dataset.eqi; i.step = 'any'; i.value = g[k]; });
  const done = () => { ins().forEach(i => { i.step = '0.5'; i.value = st.T[+i.dataset.eqi]; }); };
  if (!st.glide && st.wasGlide) done();
  st.wasGlide = st.glide;
  if (calm() || !box.offsetWidth) { cancelAnimationFrame(st.raf); st.raf = 0; st.g = st.T.slice(); st.v = st.T.map(() => 0); draw(st, box); return; }
  if (st.glide) put(st.g);
  if (st.raf) return;
  let last = performance.now();
  const frame = now => {
    const dt = Math.min(.034, (now - last) / 1000); last = now; let still = true;
    st.g = st.g.map((q, i) => { st.v[i] += ((st.T[i] - q) * 150 - st.v[i] * 17) * dt; const n = q + st.v[i] * dt; if (Math.abs(st.T[i] - n) > .02 || Math.abs(st.v[i]) > .05) still = false; return n; });
    if (still) { st.g = st.T.slice(); st.v = st.T.map(() => 0); }
    if (st.glide) still ? (done(), st.glide = st.wasGlide = false) : put(st.g);
    draw(st, box); st.raf = still ? 0 : requestAnimationFrame(frame);
  };
  st.raf = requestAnimationFrame(frame);
}
function draw(st, box) {
  const c = st.c; if (!c?.offsetWidth) return;
  const r = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight, cr = c.getBoundingClientRect();
  if (c.width !== Math.round(w * r) || c.height !== Math.round(h * r)) { c.width = Math.round(w * r); c.height = Math.round(h * r); st.xs = null; }
  st.xs ||= [...box.querySelectorAll('[data-eqi]')].map(i => { const b = i.getBoundingClientRect(); return b.left + b.width / 2 - cr.left; });
  const x = c.getContext('2d'), col = getComputedStyle(c).color, xs = st.xs, n = xs.length; if (!n) return;
  x.setTransform(r, 0, 0, r, 0, 0); x.clearRect(0, 0, w, h);
  const mid = h / 2, y = g => mid - Math.max(-12, Math.min(12, g)) / 12 * (mid - 4), gap = n > 1 ? (xs[1] - xs[0]) / 2 : 10;
  const P = [[xs[0] - gap, y(st.g[0])], ...xs.map((px, i) => [px, y(st.g[i])]), [xs[n - 1] + gap, y(st.g[n - 1])]];
  x.globalAlpha = .25; x.strokeStyle = col; x.lineWidth = 1; x.setLineDash([3, 4]); x.beginPath(); x.moveTo(P[0][0], mid); x.lineTo(P[P.length - 1][0], mid); x.stroke(); x.setLineDash([]);
  x.beginPath(); x.moveTo(P[0][0], P[0][1]);
  for (let i = 0; i < P.length - 1; i++) { // smooth curve through every band (Catmull-Rom)
    const a = P[i - 1] || P[i], b = P[i], d = P[i + 1], e = P[i + 2] || d;
    x.bezierCurveTo(b[0] + (d[0] - a[0]) / 6, b[1] + (d[1] - a[1]) / 6, d[0] - (e[0] - b[0]) / 6, d[1] - (e[1] - b[1]) / 6, d[0], d[1]);
  }
  x.globalAlpha = 1; x.lineWidth = 2.5; x.lineJoin = x.lineCap = 'round'; x.stroke();
  x.lineTo(P[P.length - 1][0], mid); x.lineTo(P[0][0], mid); x.closePath(); x.globalAlpha = .14; x.fillStyle = col; x.fill(); x.globalAlpha = 1;
}

// undo-timer: a ring next to Undo runs down while there's still time to press it.
export function undoRing(toastEl, ms) {
  if (calm()) return;
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 20 20'); s.setAttribute('class', 'toast-ring'); s.setAttribute('aria-hidden', 'true');
  s.innerHTML = '<circle cx="10" cy="10" r="7.5"/><circle class="m" cx="10" cy="10" r="7.5" pathLength="100"/>';
  toastEl.querySelector('.toast-btn')?.before(s);
  s.querySelector('.m').animate([{ strokeDashoffset: 0 }, { strokeDashoffset: 100 }], { duration: ms, easing: 'linear', fill: 'forwards' });
}

// dust-away: a song you remove sweeps away to the side, and the songs below close the gap.
// Call before the list changes, then call the result after it (like reorder).
export function leave(box, sel, gone) {
  const after = reorder(box, sel); if (calm()) return after;
  const t = box.getBoundingClientRect(), ghosts = [];
  box.querySelectorAll(sel).forEach(x => {
    if (!gone.has(x.dataset.uri)) return;
    const r = x.getBoundingClientRect(); if (!r.width || r.bottom < 0 || r.top > innerHeight) return;
    const g = x.cloneNode(true); g.removeAttribute('data-uri'); g.removeAttribute('data-idx'); g.classList.add('mo-gone');
    Object.assign(g.style, { position: 'absolute', left: r.left - t.left + 'px', top: r.top - t.top + 'px', width: r.width + 'px', height: r.height + 'px', margin: 0, gridTemplateColumns: getComputedStyle(x).gridTemplateColumns });
    ghosts.push(g);
  });
  if (!ghosts.length) return after;
  const pos = box.style.position; if (getComputedStyle(box).position === 'static') box.style.position = 'relative';
  box.append(...ghosts); let left = ghosts.length;
  ghosts.forEach(g => g.animate([{ opacity: 1, transform: 'none', clipPath: 'inset(0 0 0 0)' }, { opacity: .6, transform: 'translateX(-10px)', clipPath: 'inset(0 0 0 30%)', offset: .45 }, { opacity: 0, transform: 'translateX(-36px)', clipPath: 'inset(0 0 0 100%)' }], { duration: 460, easing: 'cubic-bezier(.4,0,.2,1)' }).onfinish = () => { g.remove(); if (!--left) box.style.position = pos; });
  return after;
}

// odometer: numbers roll up into place, one digit after another. The real number stays where it is
// (only hidden while it rolls), so nothing on the page moves or changes size.
export function roll(els) {
  if (calm()) return;
  [...els].forEach((el, n) => {
    const node = [...el.childNodes].find(c => c.nodeType === 3 && /\d/.test(c.textContent)); if (!node || !el.offsetWidth) return;
    const txt = node.textContent, base = el.getBoundingClientRect(), rg = document.createRange(), cells = [], strips = [];
    for (let i = 0; i < txt.length; i++) {
      rg.setStart(node, i); rg.setEnd(node, i + 1); const r = rg.getBoundingClientRect(); if (!r.width) continue;
      const d = document.createElement('span'), num = /\d/.test(txt[i]);
      Object.assign(d.style, { left: r.left - base.left - el.clientLeft + 'px', top: r.top - base.top - el.clientTop + 'px', width: r.width + 'px', height: r.height + 'px', lineHeight: r.height + 'px' });
      if (num) { const s = document.createElement('span'); s.textContent = '0\n1\n2\n3\n4\n5\n6\n7\n8\n9'; d.append(s); strips.push([s, +txt[i], r.height]); } else d.textContent = txt[i];
      cells.push(d);
    }
    if (!strips.length) return;
    const hide = document.createElement('span'), box = document.createElement('span'), pos = el.style.position;
    hide.className = 'mo-odo-t'; box.className = 'mo-odo'; box.setAttribute('aria-hidden', 'true'); box.append(...cells);
    el.replaceChild(hide, node); hide.append(node); if (getComputedStyle(el).position === 'static') el.style.position = 'relative'; el.append(box);
    let left = strips.length;
    const end = () => { if (--left) return; box.remove(); if (hide.isConnected) hide.replaceWith(node); el.style.position = pos; };
    strips.forEach(([s, v, h], k) => { const a = s.animate([{ transform: 'none' }, { transform: `translateY(${-v * h}px)` }], { duration: 900 + v * 40, delay: n * 70 + k * 60, easing: 'cubic-bezier(.2,1,.2,1)', fill: 'both' }); a.onfinish = a.oncancel = end; });
  });
}

// Sleep timer: a thin line under the moon button shrinks as the time runs out. It runs by itself on the
// compositor, so nothing ticks in the app while you wait.
export function drain(el, t) {
  if (!el) return; el.getAnimations().forEach(a => a.cancel());
  if (!t?.total) { el.style.transform = 'scaleX(0)'; return; }
  const f = Math.max(0, Math.min(1, t.left / t.total)); el.style.transform = `scaleX(${f})`;
  if (!still.matches && !document.documentElement.classList.contains('lite')) el.animate([{ transform: `scaleX(${f})` }, { transform: 'scaleX(0)' }], { duration: Math.max(1, t.left), easing: 'linear', fill: 'forwards' });
}

// star-pop: pinning pops the pin with a little burst; unpinning lets it dip.
export function pinPop(btn, on) {
  const ic = btn?.querySelector('svg'); if (!ic || calm() || !btn.offsetWidth) return;
  if (!on) return void ic.animate([{ transform: 'none' }, { transform: 'translateY(3px) rotate(-18deg)', offset: .4 }, { transform: 'none' }], { duration: 420, easing: OUT });
  ic.animate([{ transform: 'none' }, { transform: 'scale(1.45) rotate(-12deg)', offset: .35 }, { transform: 'none' }], { duration: 520, easing: POP });
  const s = ic.getBoundingClientRect(), b = btn.getBoundingClientRect(), box = document.createElement('span'); box.className = 'mo-burst';
  Object.assign(box.style, { left: s.left - b.left + s.width / 2 + 'px', top: s.top - b.top + s.height / 2 + 'px' });
  for (let i = 0; i < 6; i++) box.append(document.createElement('i'));
  btn.append(box);
  [...box.children].forEach((d, i) => { const a = i / 6 * Math.PI * 2 - Math.PI / 2; d.animate([{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(a) * 16}px), calc(-50% + ${Math.sin(a) * 16}px)) scale(.2)`, opacity: 0 }], { duration: 520, delay: 90, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'both' }); });
  setTimeout(() => box.remove(), 700);
}

// copy-check: the button draws a check and says Copied, then goes back.
export function copied(btn, ms = 1500) {
  if (!btn) return; clearTimeout(btn._cp); const was = btn._was ??= btn.innerHTML;
  if (calm()) btn.textContent = 'Copied';
  else { btn.innerHTML = '<span class="mo-copied"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" pathLength="1"/></svg>Copied</span>'; btn.querySelector('path').animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 320, delay: 60, easing: 'cubic-bezier(.6,0,.3,1)', fill: 'both' }); btn.firstChild.animate([{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: OUT }); }
  btn._cp = setTimeout(() => { btn.innerHTML = was; btn._was = null; if (!calm()) btn.firstChild?.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 200 }); }, ms);
}

// badge-bump: a count badge that goes up gives a little hop.
export function bump(el) { if (!calm() && el?.offsetWidth) el.animate([{ transform: 'none' }, { transform: 'scale(1.35)', offset: .3 }, { transform: 'scale(.92)', offset: .6 }, { transform: 'none' }], { duration: 480, easing: 'ease-out' }); }

// ---- 1.40 ----

// press-ripple: main buttons send a ripple out from where you pressed. One listener for the whole app.
export function initRipple() {
  document.addEventListener('pointerdown', e => {
    const b = e.button === 0 && !calm() ? e.target.closest?.('.btn.primary, .pill-btn') : null; if (!b || b.disabled) return;
    const r = b.getBoundingClientRect(), d = Math.hypot(Math.max(e.clientX - r.left, r.right - e.clientX), Math.max(e.clientY - r.top, r.bottom - e.clientY)) * 2;
    const w = document.createElement('i'); w.className = 'mo-ripple'; Object.assign(w.style, { left: e.clientX - r.left - d / 2 + 'px', top: e.clientY - r.top - d / 2 + 'px', width: d + 'px', height: d + 'px' });
    b.append(w); w.animate([{ transform: 'scale(0)', opacity: .35 }, { transform: 'scale(1)', opacity: 0 }], { duration: 560, easing: 'cubic-bezier(.2,.6,.3,1)' }).onfinish = () => w.remove();
  }, { passive: true, capture: true });
}

// check-draw: a notice that says something is done starts with a check that draws itself.
export function doneCheck(toastEl) {
  if (calm()) return;
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'toast-ok'); s.setAttribute('aria-hidden', 'true');
  s.innerHTML = '<circle cx="12" cy="12" r="10" pathLength="1"/><path d="M7 12.5l3.2 3.2L17 9" pathLength="1"/>'; toastEl.prepend(s);
  const [c, p] = s.children, o = { easing: 'cubic-bezier(.6,0,.3,1)', fill: 'both' };
  c.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { ...o, duration: 380, delay: 120 }); p.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { ...o, duration: 260, delay: 420 });
}

// error-shake: a field that can't be left empty shakes its head.
export function shake(el) { if (!calm() && el) el.animate([{ transform: 'none' }, { transform: 'translateX(-7px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(2px)' }, { transform: 'none' }], { duration: 420, easing: 'ease-out' }); }

// ---- 1.41: ten more from the hub's Amplite boards ----
const from0 = (x, kf) => { const o = getComputedStyle(x).opacity; return kf.map(k => ({ ...k, opacity: k.opacity === 1 ? o : k.opacity })); };
// One after another: each element rises a little and fades in. `step` ms apart, the whole run kept under `max` ms.
export function stagger(els, { dy = 14, step = 45, dur = 420, max = 1100, easing = OUT } = {}) {
  const list = [...els].filter(x => x?.isConnected);
  if (!list.length || calm(list[0])) return;
  const gap = list.length > 1 ? Math.min(step, max / (list.length - 1)) : 0;
  list.forEach((x, i) => x.animate(from0(x, [{ transform: `translateY(${dy}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }]), { duration: dur, delay: i * gap, easing, fill: 'backwards' }));
}
// Artist radio: rings pulse out from the artist photo while the radio is being made. Call the returned function when it plays.
export function radioRings(photo) {
  const box = photo?.parentElement;
  if (calm() || !box || !photo.offsetWidth) return () => {};
  const r = photo.getBoundingClientRect(), b = box.getBoundingClientRect(), t0 = Date.now();
  const w = document.createElement('span'); w.className = 'radio-rings'; w.setAttribute('aria-hidden', 'true');
  w.style.cssText = `left:${r.left - b.left}px;top:${r.top - b.top}px;width:${r.width}px;height:${r.height}px`;
  w.innerHTML = '<i></i><i></i><i></i>';
  box.prepend(w);
  photo.animate([{ transform: 'none' }, { transform: 'scale(1.04)' }, { transform: 'none' }], { duration: 600, easing: 'ease-out' });
  let done = false;
  const end = () => { if (done) return; done = true; setTimeout(() => { w.classList.add('out'); setTimeout(() => w.remove(), 700); }, Math.max(0, 1300 - (Date.now() - t0))); };
  setTimeout(end, 15000);
  return end;
}
// Add to queue: a dot arcs from where you clicked to the queue button, which shows +1 (or +n).
let lastPt = null;
addEventListener('pointerdown', e => { lastPt = { x: e.clientX, y: e.clientY, t: Date.now() }; }, true);
export function queueDrop(btn, n = 1) {
  if (calm() || !btn?.offsetWidth) return;
  const to = btn.getBoundingClientRect(), tx = to.left + to.width / 2, ty = to.top + to.height / 2;
  const p = lastPt && Date.now() - lastPt.t < 5000 ? lastPt : null;
  let wait = 0;
  if (p && Math.hypot(tx - p.x, ty - p.y) > 40) {
    const d = document.createElement('i'); d.className = 'q-fly'; d.style.cssText = `left:${p.x - 7}px;top:${p.y - 7}px`;
    document.body.appendChild(d);
    const dx = tx - p.x, dy = ty - p.y, lift = Math.min(-60, dy / 2 - 80);
    wait = 520;
    d.animate([{ transform: 'translate(0,0) scale(.6)', opacity: 0 }, { transform: `translate(${dx * .5}px,${lift}px) scale(1)`, opacity: 1, offset: .45 }, { transform: `translate(${dx}px,${dy}px) scale(.5)`, opacity: .9 }],
      { duration: wait, easing: 'cubic-bezier(.4,0,.6,1)' }).onfinish = () => d.remove();
  }
  setTimeout(() => {
    if (!btn.isConnected) return;
    btn.animate([{ transform: 'none' }, { transform: 'scale(1.2)', offset: .35 }, { transform: 'none' }], { duration: 380, easing: 'ease-out' });
    const b = document.createElement('i'); b.className = 'q-plus'; b.textContent = '+' + n; btn.appendChild(b);
    b.animate([{ transform: 'scale(0)' }, { transform: 'scale(1)', offset: .25 }, { transform: 'scale(1)', opacity: 1, offset: .8 }, { transform: 'translateY(-6px)', opacity: 0 }], { duration: 1400, easing: POP }).onfinish = () => b.remove();
  }, wait);
}
// Repeat: the button turns once; switching to "this song" also pops the small 1.
export function repeatSpin(btn, one) {
  if (calm() || !btn?.offsetWidth) return;
  btn.querySelector('.ic')?.animate([{ transform: 'none' }, { transform: 'rotate(360deg)' }], { duration: 560, easing: 'cubic-bezier(.5,0,.2,1)' });
  if (one) btn.querySelector('.rep1')?.animate([{ transform: 'scale(0)' }, { transform: 'scale(1.35)', offset: .6 }, { transform: 'none' }], { duration: 420, delay: 300, easing: 'ease-out', fill: 'backwards' });
}
// Artist page: the backdrop fades in, the photo zooms up, the name sweeps in, then the play button pops.
export function headliner(el) {
  if (calm() || !el) return;
  const q = s => el.querySelector(s);
  const bg = q('.art-bg'), ph = q('.art-photo'), nm = q('.art-name'), pl = q('.art-actions .big-play');
  if (bg) { const o = getComputedStyle(bg).opacity; bg.animate([{ opacity: 0, transform: 'scale(1.25)' }, { opacity: o, transform: 'scale(1.1)' }], { duration: 800, easing: OUT, fill: 'backwards' }); }
  ph?.animate([{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'scale(1.03)', offset: .7 }, { opacity: 1, transform: 'none' }], { duration: 600, delay: 100, easing: OUT, fill: 'backwards' });
  nm?.animate([{ clipPath: 'inset(-25% 100% -25% 0)' }, { clipPath: 'inset(-25% 0 -25% 0)' }], { duration: 620, delay: 260, easing: 'cubic-bezier(.6,0,.2,1)', fill: 'backwards' });
  pl?.animate([{ transform: 'scale(0)' }, { transform: 'scale(1.12)', offset: .7 }, { transform: 'none' }], { duration: 460, delay: 520, easing: 'ease-out', fill: 'backwards' });
}
// Stats: the top three artists' podium rises, their photos pop on, and a crown drops onto number one.
export function podium(box) {
  if (calm() || !box) return;
  const cols = [...box.querySelectorAll('.st-pod-c')];
  cols.forEach(c => {
    const d = { p2: 0, p1: 140, p3: 280 }[[...c.classList].find(k => /^p\d$/.test(k))] || 0;
    c.querySelector('.st-pod-b')?.animate([{ transform: 'scaleY(0)' }, { transform: 'none' }], { duration: 560, delay: d, easing: 'cubic-bezier(.3,1.3,.4,1)', fill: 'backwards' });
    for (const x of c.querySelectorAll('.st-face, .st-pod-name')) x.animate([{ transform: 'scale(0)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 440, delay: d + 300, easing: POP, fill: 'backwards' });
  });
  box.querySelector('.st-crown')?.animate([{ transform: 'translateY(-26px) rotate(-14deg)', opacity: 0 }, { transform: 'translateY(2px) rotate(4deg)', opacity: 1, offset: .7 }, { transform: 'none', opacity: 1 }], { duration: 520, delay: 820, easing: 'ease-out', fill: 'backwards' });
}
// Stats: the streak calendar lights up week by week, from 20 weeks ago to today.
export function heatWave(grid) {
  if (calm() || !grid) return;
  [...grid.children].forEach((c, i) => { if (!c.classList.contains('fut')) c.animate([{ transform: 'scale(.3)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, delay: (i / 7 | 0) * 38 + (i % 7) * 14, easing: POP, fill: 'backwards' }); });
}
// The equalizer: the sliders rise into place one after another.
export function eqRise(root) { if (root) stagger(root.querySelectorAll('.eq-band'), { dy: 22, step: 35, dur: 460, easing: 'cubic-bezier(.3,1.4,.4,1)' }); }
// Make a playlist: the songs arrive one at a time, each with a small spark.
export function fillIn(rows) {
  if (calm()) return;
  const list = [...rows], gap = list.length > 1 ? Math.min(60, 1400 / (list.length - 1)) : 0;
  stagger(list, { dy: 10, step: 60, max: 1400 });
  list.slice(0, 40).forEach((r, i) => {
    const s = document.createElement('i'); s.className = 'ai-spark'; s.textContent = '✦'; s.setAttribute('aria-hidden', 'true'); r.appendChild(s);
    s.animate([{ transform: 'scale(0) rotate(-30deg)', opacity: 0 }, { transform: 'scale(1.2) rotate(15deg)', opacity: 1, offset: .4 }, { transform: 'scale(.6) rotate(40deg)', opacity: 0 }], { duration: 700, delay: i * gap + 120, easing: 'ease-out', fill: 'backwards' }).onfinish = () => s.remove();
  });
}
// Playlist health check: each playlist gets a tick (or a dot when it needs fixing) as it's checked.
export function tick(box, name, ok) {
  if (!box) return;
  const t = document.createElement('span'); t.className = 'hc-tick' + (ok ? ' ok' : ' warn'); t.title = name;
  t.innerHTML = `<i></i><span></span>`; t.lastChild.textContent = name;
  box.appendChild(t);
  while (box.children.length > 6) box.firstElementChild.remove();
  if (!calm()) t.firstChild.animate([{ transform: 'scale(0)' }, { transform: 'scale(1.3)', offset: .6 }, { transform: 'none' }], { duration: 380, easing: 'ease-out' });
}
export function pop(el) { if (!calm() && el) el.animate([{ transform: 'scale(.6)', opacity: 0 }, { transform: 'scale(1.06)', opacity: 1, offset: .6 }, { transform: 'none', opacity: 1 }], { duration: 480, easing: 'ease-out' }); }
// Playback dropped and Amplite is picking it up again: a small signal icon over the progress bar, then a dot when it's back.
// Returns null when animations are off, so the caller can show a notice instead.
export function reconnect(box) {
  if (calm() || !box?.offsetWidth) return null;
  box.querySelector('.rc-blip')?.remove();
  const b = document.createElement('span'); b.className = 'rc-blip'; b.title = 'Playback dropped. Picking up where you left off…';
  b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 9a15 15 0 0 1 20 0M5 13a10 10 0 0 1 14 0M8.5 16.5a5 5 0 0 1 7 0"/><circle cx="12" cy="20" r="1"/></svg>';
  box.appendChild(b); box.classList.add('rc-wait');
  b.animate([{ transform: 'translate(-50%,-50%) scale(.5)', opacity: 0 }, { transform: 'translate(-50%,-50%)', opacity: 1 }], { duration: 300, easing: POP });
  const out = () => { box.classList.remove('rc-wait'); b.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: 'forwards' }).onfinish = () => b.remove(); };
  return {
    ok() { b.classList.add('ok'); b.title = 'Playback dropped for a moment, so Amplite picked up where you left off.'; box.classList.remove('rc-wait'); setTimeout(out, 2200); },
    fail: out,
  };
}

// ---- 1.42: a second ten from the hub ----
// Mini Amp opening: it pops open and the cover drops into its slot.
export function ampDock(el) {
  if (calm(el) || !el) return;
  el.animate([{ transform: 'scale(.86) translateY(-8px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.3,1.4,.4,1)' });
  el.querySelector('#ampArt')?.animate([{ transform: 'translate(-18px,-22px) rotate(-14deg) scale(.6)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 520, delay: 160, easing: 'cubic-bezier(.3,1.5,.4,1)', fill: 'backwards' });
}
// The playlist under the Mini Amp: the panel folds down, then its songs come in one after another.
export function unfold(panel) {
  if (!panel || calm(panel)) return;
  panel.animate([{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 420, easing: OUT });
  setTimeout(() => stagger(panel.querySelectorAll('#ampPlList > *'), { dy: -6, step: 30, max: 500, dur: 320 }), 90);
}
// Theme maker: the colors gather into one swatch at the Save button, then wash out across the app.
export function themeMix(r) {
  if (calm() || !r) return;
  const x = r.left + r.width / 2, y = r.top + r.height / 2, R = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const d = document.createElement('i'); d.className = 'theme-mix'; d.style.cssText = `left:${x - 24}px;top:${y - 24}px`;
  document.body.appendChild(d);
  d.animate([{ transform: 'scale(0) rotate(-90deg)', opacity: 1 }, { transform: 'scale(1.15) rotate(0deg)', opacity: 1, offset: .2 }, { transform: 'scale(1)', opacity: 1, offset: .32 }, { transform: `scale(${(R / 24).toFixed(1)})`, opacity: 0 }],
    { duration: 1200, easing: 'cubic-bezier(.4,0,.2,1)' }).onfinish = () => d.remove();
}
// Lite mode turning on: a few last sparks drift up from the switch. (Lite mode itself stops animations after this.)
export function letGo() {
  if (still.matches || document.hidden) return;
  const p = lastPt && Date.now() - lastPt.t < 4000 ? lastPt : { x: innerWidth / 2, y: innerHeight / 2 };
  for (let i = 0; i < 8; i++) {
    const d = document.createElement('i'); d.className = 'let-go'; d.style.cssText = `left:${p.x - 4}px;top:${p.y - 4}px`;
    document.body.appendChild(d);
    const a = -Math.PI / 2 + (i - 3.5) * .32, dist = 50 + (i * 37) % 40;
    d.animate([{ transform: 'none', opacity: .9 }, { transform: `translate(${Math.cos(a) * dist}px,${Math.sin(a) * dist - 30}px) scale(.3)`, opacity: 0 }],
      { duration: 900 + (i % 3) * 150, easing: 'cubic-bezier(.2,.7,.3,1)' }).onfinish = () => d.remove();
  }
}
// Pinning: the new pin slides up from where the playlist was in the sidebar, and the list below eases down.
export function pinSlide(item, from, list, listFrom) {
  if (calm()) return;
  if (item && from) { const to = item.getBoundingClientRect(), dy = from.top - to.top; if (Math.abs(dy) > 2) item.animate([{ transform: `translateY(${dy}px)`, boxShadow: '0 8px 24px #0006' }, { transform: 'none', boxShadow: 'none' }], { duration: 560, easing: 'cubic-bezier(.5,0,.2,1)' }); }
  if (list && listFrom != null) { const dy = listFrom - list.getBoundingClientRect().top; if (Math.abs(dy) > 2) list.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 560, easing: 'cubic-bezier(.5,0,.2,1)' }); }
}
// Stats: the flame by your streak lights and flickers a few times.
export function flame(el) {
  if (calm() || !el) return;
  el.animate([{ transform: 'scale(0)' }, { transform: 'scale(1.25,1.15)', offset: .5 }, { transform: 'none' }], { duration: 480, delay: 600, easing: 'ease-out', fill: 'backwards' })
    .onfinish = () => el.isConnected && el.animate([{ transform: 'none' }, { transform: 'scale(.9,1.08) skewX(-4deg)' }, { transform: 'scale(1.04,.96) skewX(3deg)' }, { transform: 'none' }], { duration: 520, iterations: 3, easing: 'ease-in-out' });
}
// Music moving between this PC and another speaker: dots travel from one to the other, which then glows.
export function handoff(a, toEl) {
  if (calm() || !a || !a.width || !toEl?.offsetWidth) return;
  const b = toEl.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2, dx = b.left + b.width / 2 - ax, dy = b.top + b.height / 2 - ay;
  if (Math.hypot(dx, dy) < 30) return;
  for (let i = 0; i < 3; i++) {
    const d = document.createElement('i'); d.className = 'q-fly hand-dot'; d.style.cssText = `left:${ax - 5}px;top:${ay - 5}px`;
    document.body.appendChild(d);
    d.animate([{ transform: 'scale(.4)', opacity: 0 }, { transform: `translate(${dx / 2}px,${dy / 2 - 26}px)`, opacity: 1, offset: .5 }, { transform: `translate(${dx}px,${dy}px) scale(.5)`, opacity: .8 }],
      { duration: 560, delay: i * 110, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'backwards' }).onfinish = () => d.remove();
  }
  setTimeout(() => toEl.isConnected && toEl.animate([{ boxShadow: '0 0 0 0 color-mix(in srgb, var(--accent) 70%, transparent)' }, { boxShadow: '0 0 0 12px transparent' }], { duration: 650, easing: 'ease-out' }), 800);
}

// ---- 1.43: a third ten from the hub ----
// Rows that move when a list redraws glide to their new spots. Call before the redraw; call what it returns after.
export function flipRows(box, sel, key = 'id') {
  const was = new Map(); box?.querySelectorAll(sel).forEach(x => was.set(x.dataset[key], x.getBoundingClientRect().top));
  return () => {
    if (!box || calm()) return;
    box.querySelectorAll(sel).forEach(x => { const w = was.get(x.dataset[key]); if (w == null) return; const d = w - x.getBoundingClientRect().top; if (Math.abs(d) > 1 && Math.abs(d) < 800) x.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 420, delay: 380, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'backwards' }); });
  };
}
// Deleting a playlist: a copy of its sidebar row tips into a small bin that shows up beside it.
export function binDrop(row) {
  if (calm() || !row?.offsetWidth) return;
  const r = row.getBoundingClientRect(), g = row.cloneNode(true);
  g.classList.add('bin-ghost'); g.removeAttribute('id'); Object.assign(g.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
  const bin = document.createElement('i'); bin.className = 'bin-can'; bin.style.cssText = `left:${r.right - 34}px;top:${r.bottom + 6}px`;
  document.body.append(g, bin);
  bin.animate([{ transform: 'scale(0)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: POP });
  g.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateX(10px) rotate(4deg)', opacity: 1, offset: .25 }, { transform: `translate(${r.width / 2 - 20}px, ${r.height + 10}px) scale(.2) rotate(18deg)`, opacity: 0 }],
    { duration: 620, delay: 120, easing: 'cubic-bezier(.5,0,.6,1)', fill: 'backwards' }).onfinish = () => {
    g.remove();
    bin.animate([{ transform: 'none' }, { transform: 'scaleY(.88) translateY(2px)', offset: .3 }, { transform: 'none', opacity: 1, offset: .6 }, { transform: 'scale(.6)', opacity: 0 }], { duration: 620, delay: 80 }).onfinish = () => bin.remove();
  };
}
// Stats after a Last.fm import: the bars grow up from the bottom as the plays land.
export function pourIn(root) {
  if (calm() || !root) return;
  root.querySelectorAll('.st-bars').forEach((b, k) => [...b.querySelectorAll('.st-b')].forEach((x, i, all) => x.animate([{ transform: 'scaleY(0)' }, { transform: 'none' }], { duration: 640, delay: k * 120 + (i / all.length) * 520, easing: 'cubic-bezier(.3,1.3,.4,1)', fill: 'backwards' })));
}
// Sleep timer, last three seconds: the number pops bigger each second. When it ends, the moon sets.
export function sleepCount(el) { if (!calm() && el) el.animate([{ transform: 'scale(1.9)', opacity: 0 }, { transform: 'scale(1.1)', opacity: 1, offset: .35 }, { transform: 'none', opacity: 1 }], { duration: 620, easing: 'ease-out' }); }
export function moonSet(btn) {
  const ic = btn?.querySelector('.ic'); if (calm() || !ic) return;
  ic.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(7px) rotate(-20deg)', opacity: 0, offset: .55 }, { transform: 'translateY(-7px)', opacity: 0, offset: .56 }, { transform: 'none', opacity: 1 }], { duration: 1500, easing: 'ease-in-out' });
}
// Search: the results come in left to right, a few at a time.
export function cascade(els) { stagger([...els].slice(0, 24), { dy: 16, step: 28, max: 650, dur: 380, easing: 'cubic-bezier(.3,1.3,.4,1)' }); }
// Music timeline: each month turns over like a calendar page the first time you scroll to it.
let pages = null;
export function turnPages(cards, root) {
  if (calm() || !('IntersectionObserver' in window)) return;
  if (!pages || pages.root !== root) { pages?.disconnect(); pages = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return; pages.unobserve(e.target);
    if (!calm()) e.target.animate([{ transform: 'perspective(900px) rotateX(-60deg)', transformOrigin: '50% 0', opacity: 0 }, { transform: 'perspective(900px) rotateX(6deg)', transformOrigin: '50% 0', opacity: 1, offset: .7 }, { transform: 'none', transformOrigin: '50% 0', opacity: 1 }], { duration: 620, easing: 'ease-out' });
  }), { root, threshold: .12 }); }
  [...cards].forEach(c => pages.observe(c));
}
// Side panel: switching between Queue, Lyrics and Info slides the panel toward the tab you picked.
export function panelSlide(body, dir) { if (!calm() && body && dir) body.animate([{ transform: `translateX(${dir * 28}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 300, easing: OUT }); }
// A playlist folder opening: the arrow turns and its playlists drop out one after another.
export function folderOpen(f) {
  if (calm() || !f) return;
  f.querySelector('.folder-chev')?.animate([{ transform: 'none' }, { transform: getComputedStyle(f.querySelector('.folder-chev')).transform }], { duration: 260, easing: OUT });
  stagger(f.querySelectorAll('.folder-kids > *'), { dy: -10, step: 40, max: 400, dur: 340 });
}
// Backup saved: a small page flies into a folder at the start of the notice.
export function tuck(toastEl) {
  if (calm() || !toastEl) return;
  const s = document.createElement('span'); s.className = 'tuck'; s.setAttribute('aria-hidden', 'true'); s.innerHTML = '<i class="tk-fold"></i><i class="tk-doc"></i>';
  toastEl.prepend(s);
  s.lastChild.animate([{ transform: 'translate(-16px,-18px) rotate(-14deg)', opacity: 0 }, { transform: 'translate(-8px,-14px) rotate(-6deg)', opacity: 1, offset: .35 }, { transform: 'translate(0,2px) scale(.7)', opacity: 0 }], { duration: 700, easing: 'cubic-bezier(.5,0,.5,1)', fill: 'forwards' });
  s.firstChild.animate([{ transform: 'none' }, { transform: 'scale(1.15,.88)', offset: .6 }, { transform: 'none' }], { duration: 700, easing: 'ease-out' });
}

// ---- 1.44: a fourth ten from the hub ----
// Mini Amp skin change: the screen flickers like an old display and a bright line sweeps down it.
export function skinFlicker(lcd) {
  if (!lcd || calm(lcd)) return;
  const s = lcd.ownerDocument.createElement('i'); s.className = 'skin-scan'; s.setAttribute('aria-hidden', 'true'); lcd.append(s); lcd.classList.add('flick');
  lcd.animate([{ filter: 'none' }, { filter: 'brightness(1.8)', offset: .08 }, { filter: 'brightness(.6)', offset: .16 }, { filter: 'brightness(1.4)', offset: .24 }, { filter: 'none', offset: .4 }, { filter: 'none' }], { duration: 650 });
  s.animate([{ transform: 'translateY(-100%)', opacity: 1 }, { transform: 'translateY(260%)', opacity: .2 }], { duration: 650, easing: 'cubic-bezier(.4,0,.6,1)' }).onfinish = () => { s.remove(); lcd.classList.remove('flick'); };
}
// A new playlist: its sidebar row drops in with a short glow.
export function dropIn(row) {
  if (calm() || !row) return;
  row.animate([{ transform: 'translateY(-26px) scale(.94)', opacity: 0 }, { transform: 'translateY(3px)', opacity: 1, offset: .6 }, { transform: 'none', opacity: 1 }], { duration: 460, easing: 'ease-out' });
  row.animate([{ boxShadow: 'inset 0 0 0 2px var(--accent)', background: 'color-mix(in srgb, var(--accent) 20%, transparent)' }, { boxShadow: 'inset 0 0 0 2px transparent', background: 'transparent' }], { duration: 1400, delay: 300, easing: 'ease-out', fill: 'backwards' });
}
// Volume: a ring around the speaker button fills to the new level, then fades.
let volT = 0;
export function volRing(btn, v) {
  if (calm() || !btn?.offsetWidth) return;
  let r = btn.querySelector(':scope > .vol-ring');
  if (!r) { r = document.createElement('span'); r.className = 'vol-ring'; r.setAttribute('aria-hidden', 'true'); r.innerHTML = '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" pathLength="1"/><circle class="f" cx="20" cy="20" r="17" pathLength="1"/></svg>'; btn.append(r); }
  r.style.setProperty('--v', Math.max(0, Math.min(1, v)).toFixed(3)); r.classList.add('on');
  clearTimeout(volT); volT = setTimeout(() => r.classList.remove('on'), 900);
}
// Full screen, next visual: the old one shrinks away to a dot and the new one grows out of it. `change` does the switch.
export function vizSwitch(el, change) {
  if (calm() || !el) return change();
  el.animate([{ transform: 'none', opacity: 1 }, { transform: 'scale(.08)', opacity: 0 }], { duration: 260, easing: 'cubic-bezier(.5,0,.8,.4)', fill: 'forwards' }).onfinish = async a => {
    await change();
    el.getAnimations().forEach(x => x.cancel());
    el.animate([{ transform: 'scale(.08)', opacity: 0 }, { transform: 'scale(1.03)', opacity: 1, offset: .7 }, { transform: 'none', opacity: 1 }], { duration: 520, easing: 'ease-out' });
  };
}
// Equalizer preset: its name flips over like a train station board.
export function flapFlip(el) { if (!calm(el) && el) el.animate([{ transform: 'perspective(300px) rotateX(-90deg)', opacity: .3 }, { transform: 'perspective(300px) rotateX(12deg)', opacity: 1, offset: .7 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: 'ease-out' }); }
// Progress bar: a small bubble follows the mouse with the time you'd jump to.
export function seekBubble(wrap, timeAt) {
  if (!wrap) return;
  const b = document.createElement('span'); b.className = 'seek-bub'; b.setAttribute('aria-hidden', 'true'); wrap.append(b);
  const show = e => {
    const r = wrap.getBoundingClientRect(), f = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), t = timeAt(f);
    if (!t) return b.classList.remove('on');
    b.textContent = t; b.style.left = (f * 100).toFixed(2) + '%'; b.classList.add('on'); b.classList.toggle('still', calm());
  };
  wrap.addEventListener('pointermove', show);
  wrap.addEventListener('pointerleave', () => b.classList.remove('on'));
}
// Settings → Keyboard shortcuts: the key you just pressed lights up in the list.
export function keyLight(kbd) {
  if (!kbd) return;
  const row = kbd.closest('.set-row');
  row?.classList.add('key-lit'); kbd.classList.add('key-lit');
  if (!calm()) kbd.animate([{ transform: 'none' }, { transform: 'translateY(2px) scale(.94)', offset: .3 }, { transform: 'none' }], { duration: 300, easing: 'ease-out' });
  setTimeout(() => { row?.classList.remove('key-lit'); kbd.classList.remove('key-lit'); }, 900);
}

/* ---- fifth batch ---- */
// Right-click and ⋯ menus grow out of the spot you clicked, and their items settle in one after another.
export function menuGrow(m, x, y) {
  if (!m || calm(m)) return; const r = m.getBoundingClientRect(); if (!r.width) return;
  const ox = Math.max(0, Math.min(r.width, (x ?? r.left) - r.left)), oy = Math.max(0, Math.min(r.height, (y ?? r.top) - r.top));
  m.style.transformOrigin = `${ox}px ${oy}px`;
  m.animate([{ transform: 'scale(.6)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 230, easing: 'cubic-bezier(.2,1.25,.4,1)' });
  [...m.children].slice(0, 14).forEach((it, i) => it.animate([{ transform: 'translateY(-5px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 200, delay: 40 + i * 16, easing: 'ease-out', fill: 'backwards' }));
}
// Liking the song that's playing: a small heart flies up to Liked Songs in the sidebar, which hops when it lands.
const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78L12 21.23l8.84-8.84a5.5 5.5 0 0 0 0-7.78z"/></svg>';
export function heartFly(from, to) {
  if (calm() || !from?.offsetWidth || !to?.offsetWidth) return;
  const a = from.getBoundingClientRect(), b = (to.querySelector('svg') || to).getBoundingClientRect();
  if (b.bottom < 0 || b.top > innerHeight) return;
  const x0 = a.left + a.width / 2 - 8, y0 = a.top + a.height / 2 - 8, dx = b.left + b.width / 2 - 8 - x0, dy = b.top + b.height / 2 - 8 - y0;
  const h = document.createElement('i'); h.className = 'mo-fly'; h.innerHTML = HEART; h.style.left = x0 + 'px'; h.style.top = y0 + 'px'; document.body.append(h);
  const lift = Math.min(dy, 0) * .45 - 50;
  h.animate([
    { transform: 'scale(.5)', opacity: 0 },
    { transform: `translate(${dx * .05}px,-34px) scale(1.25)`, opacity: 1, offset: .18 },
    { transform: `translate(${dx * .45}px,${lift}px) scale(1)`, offset: .55 },
    { transform: `translate(${dx}px,${dy}px) scale(.6)`, opacity: 1, offset: .94 },
    { transform: `translate(${dx}px,${dy}px) scale(.45)`, opacity: 0 },
  ], { duration: 900, delay: 280, easing: 'cubic-bezier(.4,0,.3,1)', fill: 'both' }).onfinish = () => {
    h.remove();
    to.animate([{ transform: 'none' }, { transform: 'translateY(-3px) scale(1.04)', offset: .35 }, { transform: 'none' }], { duration: 420, easing: 'ease-out' });
    to.querySelector('svg')?.animate([{ color: 'var(--accent)', fill: 'var(--accent)' }, { color: 'var(--accent)', fill: 'var(--accent)', offset: .6 }, {}], { duration: 900, easing: 'ease-out' });
  };
}
// Next and previous: the arrow slides out the way you're going and comes back in from the other side.
export function skipSlide(btns, d) {
  if (calm()) return;
  for (const b of btns) {
    const ic = b?.offsetWidth && b.querySelector('svg'); if (!ic) continue;
    ic.animate([{ transform: 'none', opacity: 1 }, { transform: `translateX(${9 * d}px)`, opacity: 0, offset: .42 }, { transform: `translateX(${-9 * d}px)`, opacity: 0, offset: .43 }, { transform: 'none', opacity: 1 }], { duration: 360, easing: 'cubic-bezier(.5,0,.3,1)' });
  }
}
// Shuffle: turning it on swings the two arrows across each other; turning it off straightens them for a moment.
export function shuffleCross(btns, on) {
  if (calm()) return;
  const A = 'translateY(-4px) rotate(45deg)', B = 'translateY(4px) rotate(-45deg)';
  for (const b of btns) {
    const sa = b?.offsetWidth && b.querySelector('.sa'), sb = b?.querySelector('.sb'); if (!sa || !sb) continue;
    const o = on ? { duration: 460, easing: POP } : { duration: 620, easing: 'ease-in-out' };
    sa.animate(on ? [{ transform: A }, { transform: 'none' }] : [{ transform: 'none' }, { transform: A, offset: .45 }, { transform: A, offset: .6 }, { transform: 'none' }], o);
    sb.animate(on ? [{ transform: B }, { transform: 'none' }] : [{ transform: 'none' }, { transform: B, offset: .45 }, { transform: B, offset: .6 }, { transform: 'none' }], o);
  }
}
// Following an artist: the button fills with your accent color from the left and a check draws itself.
export function followFill(btn) {
  if (!btn?.offsetWidth || calm(btn)) return;
  btn.querySelector('.mo-follow')?.remove();
  const f = document.createElement('span'); f.className = 'mo-follow'; f.setAttribute('aria-hidden', 'true');
  f.innerHTML = '<svg viewBox="0 0 24 24"><path pathLength="1" d="M5 12l5 5 9-10"/></svg><span>Following</span>'; btn.append(f);
  f.animate([{ clipPath: 'inset(0 100% 0 0 round 999px)' }, { clipPath: 'inset(0 0 0 0 round 999px)' }], { duration: 360, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'both' });
  f.querySelector('path').animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 300, delay: 260, easing: 'ease-out', fill: 'both' });
  f.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 350, delay: 1150, fill: 'forwards' }).onfinish = () => f.remove();
}
// New releases: the bell rings a few times as its number pops in.
export function bellRing(ic) {
  if (!ic?.isConnected || calm(ic)) return;
  ic.style.transformOrigin = '50% 12%';
  ic.animate([0, 16, -14, 10, -7, 4, -2, 0].map(d => ({ transform: `rotate(${d}deg)` })), { duration: 900, easing: 'ease-in-out' });
}
// Opening the list that's playing: a soft shine runs once across the song that's on.
export function rowShine(row) {
  if (!row?.offsetWidth || calm(row)) return;
  const r = row.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return;
  const s = document.createElement('span'); s.className = 'mo-shine'; s.setAttribute('aria-hidden', 'true'); s.innerHTML = '<i></i>'; row.append(s);
  s.firstChild.animate([{ transform: 'translateX(-100%)' }, { transform: `translateX(${Math.round(r.width * 1.05)}px)` }], { duration: 950, delay: 220, easing: 'cubic-bezier(.45,0,.3,1)', fill: 'both' }).onfinish = () => s.remove();
}
// Picking a look: its tile flips over to a check, then the app changes to the new look.
export function tileFlip(tile, then) {
  if (!tile?.offsetWidth || calm(tile)) return then();
  const c = document.createElement('span'); c.className = 'mo-tile-ok'; c.setAttribute('aria-hidden', 'true');
  c.innerHTML = '<svg viewBox="0 0 24 24"><path d="M5 12l5 5 9-10"/></svg>';
  // Timers, not animation events, move it along, so the look always changes even if a frame is late.
  let done = false; const go = () => { if (done) return; done = true; then(); setTimeout(() => c.remove(), 700); };
  tile.animate([{ transform: 'perspective(500px) rotateY(0)' }, { transform: 'perspective(500px) rotateY(90deg)' }], { duration: 150, easing: 'ease-in', fill: 'forwards' });
  setTimeout(() => {
    tile.getAnimations().forEach(x => x.cancel()); tile.append(c);
    tile.animate([{ transform: 'perspective(500px) rotateY(-90deg)' }, { transform: 'perspective(500px) rotateY(8deg)', offset: .7 }, { transform: 'none' }], { duration: 260, easing: 'ease-out' });
    setTimeout(go, 380);
  }, 150);
  setTimeout(go, 1000);
}

/* ---- sixth batch ---- */
// Private listening: a soft dark wipe passes across the player bar (left to right when it turns on, back when it turns off).
export function veil(el, on) {
  if (!el?.offsetWidth || calm(el)) return;
  const r = el.getBoundingClientRect(), v = document.createElement('i'); v.className = 'mo-veil'; v.setAttribute('aria-hidden', 'true');
  Object.assign(v.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', borderRadius: getComputedStyle(el).borderRadius });
  v.innerHTML = '<b></b>'; document.body.append(v);
  const d = on ? 1 : -1;
  v.firstChild.animate([{ transform: `translateX(${-d * 105}%)` }, { transform: 'none', offset: .5 }, { transform: `translateX(${d * 105}%)` }], { duration: 900, easing: 'cubic-bezier(.6,0,.3,1)', fill: 'both' }).onfinish = () => v.remove();
  setTimeout(() => v.remove(), 1500);
}
// A check that draws itself (the path needs pathLength="1").
export function drawCheck(path, delay = 0) {
  if (!path || calm()) return;
  path.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 300, delay, easing: 'ease-out', fill: 'backwards' });
  const host = path.closest('svg'); if (host) host.animate([{ transform: 'scale(.4)' }, { transform: 'scale(1.25)', offset: .6 }, { transform: 'none' }], { duration: 360, delay, easing: 'ease-out', fill: 'backwards' });
}
// Concerts: a newly announced show springs up like a ticket.
export function ticketIn(els) {
  if (calm()) return;
  [...els].slice(0, 6).forEach((el, i) => el.animate([
    { transform: 'translateY(26px) rotate(-4deg) scale(.92)', opacity: 0 },
    { transform: 'rotate(-1.2deg)', opacity: 1, offset: .65 },
    { transform: 'none', opacity: 1 },
  ], { duration: 640, delay: 120 + i * 90, easing: POP, fill: 'backwards' }));
}
// Blocking: a line draws through the song's name before it dims.
export function strikeOut(row, then) {
  const name = row?.querySelector('.tname'), txt = name?.firstChild;
  if (!name?.offsetWidth || !txt || calm(row)) return then();
  const rg = document.createRange(); rg.selectNodeContents(name);
  const t = rg.getBoundingClientRect(), n = name.getBoundingClientRect(), rr = row.getBoundingClientRect();
  const s = document.createElement('i'); s.className = 'mo-strike'; s.setAttribute('aria-hidden', 'true');
  Object.assign(s.style, { left: n.left - rr.left - 2 + 'px', top: n.top - rr.top + n.height * .54 + 'px', width: Math.min(t.width, n.width) + 4 + 'px' });
  row.append(s);
  s.animate([{ transform: 'scaleX(0)' }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.6,0,.2,1)', fill: 'both' });
  setTimeout(() => { then(); s.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 250, fill: 'forwards' }).onfinish = () => s.remove(); }, 340);
}

/* ---------------- 1.48: extras ---------------- */
// Switching Podcasts on: its sidebar item slides in from the left and its icon's waves ripple out once.
export function navArrive(item) {
  if (!item?.offsetWidth || calm(item)) return;
  item.animate([{ transform: 'translateX(-22px)', opacity: 0 }, { transform: 'translateX(3px)', opacity: 1, offset: .7 }, { transform: 'none', opacity: 1 }], { duration: 520, easing: OUT });
  item.querySelector('svg')?.animate([{ transform: 'scale(.6)' }, { transform: 'scale(1.18)', offset: .55 }, { transform: 'none' }], { duration: 560, delay: 160, easing: POP, fill: 'backwards' });
}
// An episode's progress bar fills to where you stopped, one after another.
export function resumeFill(bars) {
  if (calm()) return;
  [...bars].slice(0, 16).forEach((b, i) => b?.animate([{ transform: 'scaleX(0)' }, { transform: 'none' }], { duration: 620, delay: 120 + i * 45, easing: OUT, fill: 'backwards' }));
}
// A music video arriving in the full-screen view: it opens out from the middle, as if a curtain parted.
export function videoReveal(el) {
  if (!el || calm(el)) return;
  el.animate([{ clipPath: 'inset(0 50% 0 50%)', opacity: .4, transform: 'scale(1.04)' }, { clipPath: 'inset(0 0 0 0)', opacity: 1, transform: 'none' }], { duration: 900, easing: 'cubic-bezier(.5,0,.15,1)' });
}
// The sample finder's list: a thread draws down the left side and each song hangs off it in turn.
export function sampleThread(box) {
  if (!box || calm(box)) return;
  const line = box.querySelector('.smp-line');
  line?.animate([{ transform: 'scaleY(0)' }, { transform: 'none' }], { duration: 520, easing: OUT, fill: 'backwards' });
  [...box.querySelectorAll('.smp-row')].slice(0, 16).forEach((r, i) => r.animate([{ transform: 'translateX(-12px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, delay: 140 + i * 60, easing: OUT, fill: 'backwards' }));
}

/* ---------------- 1.50: setlists, Auto DJ, album backlog ---------------- */
// Auto DJ: as a blend starts, the song coming in slides across towards the crossfader and the fader glows once
// (after the hub's "Crossfade two tracks").
export function djBlendIn(card) {
  if (!card || calm(card)) return;
  card.querySelector('.dj-deck.in')?.animate([{ transform: 'translateX(14px)', opacity: .5 }, { transform: 'none', opacity: 1 }], { duration: 700, easing: OUT });
  card.querySelector('.dj-x i')?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.45)', offset: .4 }, { transform: 'none' }], { duration: 650, easing: POP });
}
// Setlists (after the hub's "Vinyl to playlist"): while the songs are being found, the record spins; once the
// playlist is made it drops into its place in the sidebar. setlistSpin returns a function that stops it.
export function setlistSpin(disc) {
  if (!disc || calm(disc)) return () => {};
  disc.classList.add('spin');
  const a = disc.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(360deg)' }], { duration: 1600, iterations: Infinity });
  return () => { disc.classList.remove('spin'); const at = +(a.currentTime || 0) % 1600; a.cancel(); disc.animate([{ transform: `rotate(${at / 1600 * 360}deg)` }, { transform: 'rotate(360deg)' }], { duration: 500, easing: OUT }); };
}
export function setlistDrop(disc, target) {
  if (!disc || calm(disc)) return;
  const r = disc.getBoundingClientRect(), t = target?.getBoundingClientRect();
  if (!t?.width) { pop(disc); return; }
  const g = disc.cloneNode(true); g.classList.add('sl-ghost');
  Object.assign(g.style, { position: 'fixed', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', margin: 0, zIndex: 80, pointerEvents: 'none' });
  document.body.append(g);
  const dx = t.left + 16 - (r.left + r.width / 2), dy = t.top + t.height / 2 - (r.top + r.height / 2);
  g.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${dx * .5}px, ${dy * .5 - 60}px) scale(.6) rotate(200deg)`, opacity: 1, offset: .5 }, { transform: `translate(${dx}px, ${dy}px) scale(.18) rotate(420deg)`, opacity: .2 }], { duration: 850, easing: 'cubic-bezier(.5,0,.3,1)' }).onfinish = () => { g.remove(); bump(target); };
}
// Album backlog: each album's "heard" bar fills to where you are; ticking one off stamps it Finished, then it
// tucks away (after the hub's "Stamp down" and "Stamped badge word").
export function backlogFill(bars) { resumeFill(bars); }
export function backlogStamp(tile, then) {
  if (!tile || calm(tile)) return then?.();
  const s = document.createElement('i'); s.className = 'bl-stamp'; s.textContent = 'Finished'; s.setAttribute('aria-hidden', 'true');
  (tile.querySelector('.bl-art') || tile).append(s);
  s.animate([{ transform: 'rotate(-14deg) scale(2.2)', opacity: 0 }, { transform: 'rotate(-10deg) scale(.92)', opacity: 1, offset: .55 }, { transform: 'rotate(-10deg) scale(1)', opacity: 1 }], { duration: 480, easing: 'cubic-bezier(.3,1.5,.4,1)', fill: 'both' });
  tile.animate([{ transform: 'none' }, { transform: 'translateY(2px) scale(.985)', offset: .5 }, { transform: 'none' }], { duration: 300, delay: 250 });
  setTimeout(() => { const a = tile.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(10px) scale(.96)' }], { duration: 320, delay: 0, easing: 'ease-in', fill: 'forwards' }); a.onfinish = () => then?.(); }, 900);
}
