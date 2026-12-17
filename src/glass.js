// Liquid Glass look: real refraction on Home's now-playing card. The card lies over the edge of the
// cover, and inside it sits a copy of that cover (looks.js puts it there) lined up exactly over the real
// one. The copy goes through an SVG displacement filter, so at the card's rounded rim the cover bends
// and splits into color the way it would under a thick piece of glass. The middle stays clear.
//
// Why a copy and not backdrop-filter: a backdrop filter is worked out again on every frame where
// anything under it moves, which made scrolling choppy (1.32.0). A plain filter on the copy is drawn
// once, then scrolls with the page for free. It's redrawn only when the cover or the card's size changes.
// The other glass (sidebar, player, buttons) is drawn with light and gradients, plus a small blur where
// the page scrolls underneath. Lite mode and the popped-out Mini Amp don't use any of this.

const NS = 'http://www.w3.org/2000/svg';
const RIM = 46, PULL = 64, BLUR = .5; // rim width and how far it pulls (px), and a touch of softness
const MAPS = new Map(); // card size -> filter id
let defs = null, ro = null, on = false, n = 0, t = 0;
let card = null, art = null;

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
      const k = 1 - dist / rim, m = k * k * (3 - 2 * k) * .98; // smooth, strongest at the very edge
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

// The colors split a touch at the rim (red bends most, blue least), like real glass.
const ONLY = { r: '1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0', g: '0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0', b: '0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 1 0' };
const split = s => ['r', 'g', 'b'].map((c, i) => `<feDisplacementMap in="b" in2="m" scale="${(s * (1 - i * .07)).toFixed(1)}" xChannelSelector="R" yChannelSelector="G" result="d${c}"/>`
  + `<feColorMatrix in="d${c}" type="matrix" values="${ONLY[c]}" result="o${c}"/>`).join('')
  + `<feBlend in="or" in2="og" mode="screen" result="rg"/><feBlend in="rg" in2="ob" mode="screen"/>`;

function filterFor(w, h, r) {
  const key = `${w}x${h}r${Math.round(r)}`;
  if (MAPS.has(key)) return MAPS.get(key);
  const id = 'lg' + (++n), f = document.createElementNS(NS, 'filter');
  f.id = id;
  for (const [k, v] of Object.entries({ x: 0, y: 0, width: w, height: h, filterUnits: 'userSpaceOnUse', primitiveUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB' })) f.setAttribute(k, v);
  f.innerHTML = `<feImage href="${mapUrl(w, h, r, RIM)}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="m"/>`
    + `<feGaussianBlur in="SourceGraphic" stdDeviation="${BLUR}" result="b"/>` + split(PULL * 2);
  defs.append(f);
  // Keep few maps around: drop the oldest once the window has been many sizes.
  if (MAPS.size > 12) { const [k0, id0] = MAPS.entries().next().value; MAPS.delete(k0); defs.querySelector('#' + id0)?.remove(); }
  MAPS.set(key, id);
  return id;
}

// Line the copy of the cover up over the real one and give the card's lens the filter for its size.
function place() {
  if (!on || !card?.isConnected || !art?.isConnected) return;
  const lens = card.querySelector('.lk-gl-lens'), img = lens?.firstElementChild; if (!img) return;
  const c = card.getBoundingClientRect(), a = art.getBoundingClientRect();
  img.style.cssText = `left:${a.left - c.left}px;top:${a.top - c.top}px;width:${a.width}px;height:${a.height}px`;
  const w = Math.round(card.offsetWidth), h = Math.round(card.offsetHeight);
  if (w < 8 || h < 8) return;
  lens.style.setProperty('--lg-f', `url(#${filterFor(w, h, radius(card, w, h))})`);
}

// Call again whenever Home is drawn (the card is new each time you open Home).
export function startGlass() {
  on = true;
  if (!defs) {
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('width', '0'); svg.setAttribute('height', '0'); svg.setAttribute('aria-hidden', 'true');
    svg.style.cssText = 'position:absolute;width:0;height:0;pointer-events:none';
    defs = document.createElementNS(NS, 'defs'); svg.append(defs); document.body.append(svg);
  }
  ro ||= new ResizeObserver(() => { clearTimeout(t); t = setTimeout(place, 120); });
  requestAnimationFrame(() => {
    const c = document.querySelector('.lk-gl-card'), a = document.querySelector('.lk-gl-art');
    if (c === card && a === art) return place();
    ro.disconnect(); card = c; art = a;
    if (card && art) { ro.observe(card); ro.observe(art); place(); }
  });
}

export function stopGlass() {
  if (!on) return;
  on = false;
  ro?.disconnect(); ro = null; clearTimeout(t);
  card?.querySelector('.lk-gl-lens')?.style.removeProperty('--lg-f');
  card = art = null;
  MAPS.clear(); defs?.replaceChildren();
}
