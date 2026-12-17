// Liquid Glass look: real refraction. Each glass surface gets an SVG displacement filter used as its
// backdrop-filter, so whatever is behind it (the album art, the page scrolling underneath) bends at the
// rounded edges the way a thick piece of glass does. The middle of the glass stays clear.
//
// Cost: one small map per glass size, made once and reused (a few ms, a few MB). The filter is only
// redrawn when something behind that piece of glass changes (a scroll, a new cover), not every frame.
// Lite mode and the popped-out Mini Amp don't use it.

const NS = 'http://www.w3.org/2000/svg';
// Surfaces that bend what's behind them, and how: rim width (px), how far the rim pulls (px), blur.
const SURFACES = [
  ['.sidebar', { rim: 26, pull: 34, blur: 1.2 }],
  ['.player', { rim: 30, pull: 36, blur: 1.2 }],
  ['.lk-gl-card', { rim: 46, pull: 64, blur: .5, ca: true }],
  ['.lk-gl-pill', { rim: 22, pull: 26, blur: .6 }],
  ['.topbar .round-btn, .topbar .user-chip, .topbar .nav-btn', { rim: 14, pull: 14, blur: .8 }],
  ['.drawer', { rim: 26, pull: 30, blur: 6 }],
];
const MAPS = new Map(); // size key -> filter id
let defs = null, ro = null, on = false, n = 0, raf = 0;
const seen = new Map(); // glass element -> its settings

function radius(el, w, h) {
  const r = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
  return Math.min(r, w / 2, h / 2);
}

// Displacement map for a rounded rectangle: red = sideways pull, green = up/down pull, 128 = none.
// Inside the rim each pixel looks a little further in, stronger towards the edge (a convex lens edge).
function mapUrl(w, h, r, rim) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'), im = x.createImageData(w, h), d = im.data;
  for (let i = 0; i < d.length; i += 4) { d[i] = 128; d[i + 1] = 128; d[i + 2] = 128; d[i + 3] = 255; }
  const hw = w / 2, hh = h / 2, ix = hw - r, iy = hh - r;
  const band = (y0, y1, x0, x1) => {
    for (let py = y0; py < y1; py++) for (let px = x0; px < x1; px++) {
      const qx = Math.abs(px + .5 - hw) - ix, qy = Math.abs(py + .5 - hh) - iy;
      let dist, nx, ny;
      if (qx > 0 && qy > 0) { const l = Math.hypot(qx, qy) || 1; dist = r - l; nx = qx / l; ny = qy / l; }
      else if (qx > qy) { dist = r - qx; nx = 1; ny = 0; } else { dist = r - qy; nx = 0; ny = 1; }
      if (dist < 0 || dist >= rim) continue;
      const t = 1 - dist / rim, m = t * t * (3 - 2 * t) * .98; // smooth, strongest at the very edge
      const sx = Math.sign(px + .5 - hw), sy = Math.sign(py + .5 - hh);
      const o = (py * w + px) * 4;
      d[o] = 128 - Math.round(nx * sx * m * 127);
      d[o + 1] = 128 - Math.round(ny * sy * m * 127);
    }
  };
  const b = Math.ceil(Math.max(rim, r));
  band(0, Math.min(b, h), 0, w); band(Math.max(h - b, 0), h, 0, w);
  band(b, h - b, 0, Math.min(b, w)); band(b, h - b, Math.max(w - b, 0), w);
  x.putImageData(im, 0, 0);
  return c.toDataURL('image/png');
}

// The big Home card also splits the colors a touch at the rim (red bends most, blue least), like real glass.
const ONLY = { r: '1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0', g: '0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0', b: '0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 1 0' };
const split = s => ['r', 'g', 'b'].map((c, i) => `<feDisplacementMap in="b" in2="m" scale="${(s * (1 - i * .07)).toFixed(1)}" xChannelSelector="R" yChannelSelector="G" result="d${c}"/>`
  + `<feColorMatrix in="d${c}" type="matrix" values="${ONLY[c]}" result="o${c}"/>`).join('')
  + `<feBlend in="or" in2="og" mode="screen" result="rg"/><feBlend in="rg" in2="ob" mode="screen"/>`;

function filterFor(w, h, r, o) {
  const key = `${w}x${h}r${Math.round(r)}m${o.rim}p${o.pull}b${o.blur}${o.ca ? 'c' : ''}`;
  if (MAPS.has(key)) return MAPS.get(key);
  const id = 'lg' + (++n), f = document.createElementNS(NS, 'filter');
  f.id = id;
  for (const [k, v] of Object.entries({ x: 0, y: 0, width: w, height: h, filterUnits: 'userSpaceOnUse', primitiveUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB' })) f.setAttribute(k, v);
  f.innerHTML = `<feImage href="${mapUrl(w, h, r, o.rim)}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="m"/>`
    + `<feGaussianBlur in="SourceGraphic" stdDeviation="${o.blur}" result="b"/>`
    + (o.ca ? split(o.pull * 2) : `<feDisplacementMap in="b" in2="m" scale="${o.pull * 2}" xChannelSelector="R" yChannelSelector="G"/>`);
  defs.append(f);
  // Keep the number of maps small: drop the oldest once there are many sizes around (window resizes).
  if (MAPS.size > 24) { const [k0, id0] = MAPS.entries().next().value; MAPS.delete(k0); defs.querySelector('#' + id0)?.remove(); }
  MAPS.set(key, id);
  return id;
}

function fit(el) {
  const o = seen.get(el); if (!o) return;
  const w = Math.round(el.offsetWidth), h = Math.round(el.offsetHeight);
  if (w < 8 || h < 8) return;
  const id = filterFor(w, h, radius(el, w, h), o);
  el.style.setProperty('--lg-f', `url(#${id})`);
}

function scan() {
  raf = 0;
  if (!on) return;
  for (const el of seen.keys()) if (!el.isConnected) { ro.unobserve(el); seen.delete(el); }
  for (const [sel, o] of SURFACES) for (const el of document.querySelectorAll(sel)) {
    if (seen.has(el)) continue;
    seen.set(el, o); ro.observe(el); fit(el);
  }
}
const later = () => { if (!raf) raf = requestAnimationFrame(scan); };

// Call again after new glass appears (Home's glass card is redrawn each time you open Home).
export function startGlass() {
  if (on) return later();
  on = true;
  if (!defs) {
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('width', '0'); svg.setAttribute('height', '0'); svg.setAttribute('aria-hidden', 'true');
    svg.style.cssText = 'position:absolute;width:0;height:0;pointer-events:none';
    defs = document.createElementNS(NS, 'defs'); svg.append(defs); document.body.append(svg);
  }
  let t = 0; const due = new Set();
  ro = new ResizeObserver(es => { es.forEach(e => due.add(e.target)); clearTimeout(t); t = setTimeout(() => { due.forEach(fit); due.clear(); }, 120); });
  later();
}

export function stopGlass() {
  if (!on) return;
  on = false;
  ro?.disconnect(); ro = null;
  for (const el of seen.keys()) el.style.removeProperty('--lg-f');
  seen.clear();
  MAPS.clear(); defs?.replaceChildren();
}
