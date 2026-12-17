// Liquid Glass hover: instead of a flat color change, one drop of glass flows to whatever the pointer is over.
// It stretches into the shape of each button or row as it slides between them, a soft light inside it follows
// the cursor, and it squeezes a little when you click. It is a single small element moved with transforms, so
// it costs next to nothing; it hides while the page scrolls and is off in Lite mode.

const SEL = [
  '.nav-item', '.pl-item', '.trow', '.q-row', '.card', '.qtile', '.round-btn', '.user-chip', '.icon-btn', '.btn', '.menu-item',
  '.set-tabs button', '.seg button', '.side-toggle', '.side-add', '.lk-qc', '.lk-btn:not(.lk-play)', '.as-row', '.rec-row',
  '.ai-row', '.latest-card', '.st-rank li', '.st-songs li', '.st-albums li', '.you-top li', '.info-artist', '.pill-tog',
  '.mix-chip button', '.mix-sug-row', '.fr-chip', '.theme-opt', '.look-opt', '.look-pal',
].join(',');

let drop = null, hi = null, cur = null, rect = null, on = false, raf = 0, hidAt = 0, tgt = null, px = -1, py = -1, wired = false, force = false;

function make() {
  drop = document.createElement('div');
  drop.id = 'glDrop';
  drop.setAttribute('aria-hidden', 'true');
  hi = document.createElement('i');
  drop.append(hi);
  document.body.append(drop);
}

const usable = el => el && !el.disabled && el.getAttribute('aria-disabled') !== 'true' && el.offsetParent !== null;

function place(el) {
  const r = el.getBoundingClientRect();
  if (r.width < 4 || r.height < 4) return hide();
  // Coming back after a pause, the drop forms in place; moving straight on, it flows from the last spot.
  const snap = !cur && performance.now() - hidAt > 260;
  if (snap) drop.classList.add('snap');
  const s = drop.style;
  s.width = r.width + 'px';
  s.height = r.height + 'px';
  s.transform = `translate(${r.left}px, ${r.top}px)`;
  s.borderRadius = getComputedStyle(el).borderRadius || '12px';
  if (snap) { void drop.offsetWidth; drop.classList.remove('snap'); }
  drop.classList.add('on');
  cur = el; rect = r;
}

function hide() {
  if (!cur) return;
  cur = null; rect = null; hidAt = performance.now();
  drop.classList.remove('on', 'press');
}

function tick() {
  raf = 0;
  if (!on) return;
  const el = tgt?.closest?.(SEL);
  if (!usable(el)) hide();
  else if (el !== cur || force) place(el);
  force = false;
  if (rect) hi.style.transform = `translate(${px - rect.left}px, ${py - rect.top}px)`;
}
const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };

function onMove(e) { tgt = e.target; px = e.clientX; py = e.clientY; kick(); }
// after a scroll, a click or a page change, look again at what's under the pointer
function recheck() { if (!on || px < 0) return; tgt = document.elementFromPoint(px, py); force = true; kick(); }

function wire() {
  wired = true;
  document.addEventListener('pointermove', onMove, { passive: true });
  document.addEventListener('pointerover', onMove, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { tgt = null; kick(); });
  document.addEventListener('scroll', () => { if (cur) { hide(); hidAt = 0; } }, { capture: true, passive: true });
  document.addEventListener('scrollend', recheck, { capture: true, passive: true });
  document.addEventListener('pointerdown', () => cur && drop.classList.add('press'), { passive: true });
  const up = () => { drop?.classList.remove('press'); setTimeout(recheck, 60); };
  document.addEventListener('pointerup', up, { passive: true });
  document.addEventListener('pointercancel', up, { passive: true });
  window.addEventListener('resize', () => { if (cur) { hide(); hidAt = 0; } });
}

export function glassDrop(want) {
  want = !!want && matchMedia('(hover: hover)').matches;
  document.documentElement.classList.toggle('gl-drop', want);
  if (want === on) return;
  on = want;
  if (on) { if (!drop) make(); if (!wired) wire(); }
  else if (drop) hide();
}
