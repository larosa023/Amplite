// Full-screen visuals (ribbon, flow lines, kaleidoscope, city), adapted from Anthony's animation hub.
// They drift with the album's colors, and move with the music when Amplite's own player is playing (beat.js):
// `b` is { v: 19 bands, bass, mid, high, hit } then, and null otherwise.
// The loop eases to a stop when the music is paused, and nothing runs while no visual is picked.
export const VISUALS = [['off', 'Visuals off'], ['ribbon', 'Silk ribbon'], ['flow', 'Flow lines'], ['kaleido', 'Kaleidoscope'], ['city', 'City at night']];
const rnd = n => { n = Math.sin(n * 53.3) * 7919.7; return n - Math.floor(n); };
const draw = {
  ribbon(x, w, h, t, dt, k, st, b) {
    const B = b ? .55 + b.bass * 1.15 : 1, S = b ? .6 + b.mid * 1.5 : 1;
    x.lineWidth = 1.6 + (b ? b.hit * 1.6 : 0);
    for (let n = 0; n < 34; n++) {
      x.beginPath();
      for (let p = 0; p <= w + 12; p += 12) { const q = p / w; x.lineTo(p, h * .55 + Math.sin(q * 5 + t * .55) * h * .16 * B + (n - 17) * h * .0125 * S * Math.sin(q * 3.2 + t * .35 + n * .02) * 1.5); }
      x.globalAlpha = n % 6 ? .34 : .8; x.strokeStyle = n % 6 ? '#fff' : k.a; x.stroke();
    }
  },
  flow(x, w, h, t, dt, k, st, b) {
    const V = 95 * (b ? .35 + b.bass * 2.3 + b.hit * 1.2 : 1);
    st.P ||= Array.from({ length: 170 }, () => ({ x: Math.random(), y: Math.random(), T: [], l: Math.random() * 4 }));
    x.lineCap = 'round'; x.lineWidth = 2.2 + (b ? b.hit * 2.2 : 0);
    st.P.forEach((p, i) => {
      if ((p.l -= dt) < 0) { p.x = Math.random(); p.y = Math.random(); p.T = []; p.l = 2.5 + Math.random() * 3; }
      const X = p.x * w, Y = p.y * h, a = Math.sin(X * .0032 + t * .2) * 1.7 + Math.cos(Y * .0046 - t * .16) * 1.7;
      if (dt) { p.x += Math.cos(a) * V * dt / w; p.y += Math.sin(a) * V * dt / h; p.T.push([X, Y]); if (p.T.length > 46) p.T.shift(); }
      x.strokeStyle = i % 3 ? k.a : '#fff'; x.globalAlpha = Math.min(1, p.l) * (i % 3 ? .75 : .4); x.beginPath(); for (const q of p.T) x.lineTo(q[0], q[1]); x.stroke();
    });
  },
  kaleido(x, w, h, t, dt, k, st, b) {
    x.translate(w / 2, h / 2); const R = Math.hypot(w, h) / 2; t *= .5;
    for (let s = 0; s < 12; s++) {
      x.save(); x.rotate(s * Math.PI / 6 + t * .06); if (s % 2) x.scale(1, -1);
      for (let i = 0; i < 7; i++) { const r = R * (.1 + i * .15 + .05 * Math.sin(t + i)), a = .26 + .24 * Math.sin(t * .8 + i * 1.7); x.globalAlpha = i % 2 ? .5 : .2; x.fillStyle = i % 2 ? k.a : '#fff'; x.beginPath(); x.arc(Math.cos(a) * r, Math.sin(a) * r, R * .05 * (b ? .35 + b.v[1 + i * 2] * 2.3 + (i % 2 ? 0 : b.hit * .5) : 1.3 + Math.sin(t * 1.3 + i * 2)), 0, 7); x.fill(); }
      x.restore();
    }
  },
  city(x, w, h, t, dt, k, st, b) {
    const s = Math.max(1.4, h / 420);
    for (let l = 0; l < 2; l++) {
      const W = (40 + l * 14) * s, o = t * (5 + l * 9) * s + 9999;
      for (let i = Math.floor(o / W) - 1; i * W - o < w + W; i++) {
        const H = h * (.22 + rnd(i + l * 99) * .36) * (l ? .72 : 1) * (b ? (l ? .5 + b.v[(i * 7 % 19 + 19) % 19] * .85 : .9 + b.bass * .25) : 1), X = i * W - o; // each tower is one band
        x.globalAlpha = l ? .85 : .35 + (b ? b.hit * .25 : 0); x.fillStyle = l ? '#0b0d14' : k.a; x.fillRect(X, h - H, W - 3 * s, H);
        if (!l) continue;
        const dx = 12 * s, dy = 14 * s;
        for (let y = 0; y < H / dy - 1; y++) for (let c = 0; c < 3; c++) { const n = i * 31 + y * 7 + c; if (rnd(n) > .5 && Math.sin(t * .4 + n) > -.85) { x.globalAlpha = .9; x.fillStyle = rnd(n + 3) > .6 ? k.a : '#ffe9b8'; x.fillRect(X + 8 * s + c * dx, h - H + 9 * s + y * dy, 6 * s, 7 * s); } }
      }
    }
  },
};
export function makeVisuals(canvas, hear = () => null) {
  const x = canvas.getContext('2d'), k = { a: '#7c9cff' }; let mode = 'off', on = false, raf = 0, t = 40, speed = 0, last = 0, st = {};
  const frame = now => {
    raf = 0; if (mode === 'off') return;
    const gap = now - last; if (last && gap < 14) { raf = requestAnimationFrame(frame); return; } // 60 a second is plenty on fast monitors
    last = now; const real = Math.min(.05, gap / 1000 || 0);
    speed += ((on ? 1 : 0) - speed) * Math.min(1, real * 2.5); const dt = real * speed, b = on ? hear(now) : null; t += dt * (b ? .7 + (b.bass + b.mid) * .9 : 1);
    const w = canvas.clientWidth, h = canvas.clientHeight; if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, h); draw[mode](x, w, h, t, dt, k, st, b); x.globalAlpha = 1;
    if (on || speed > .01) raf = requestAnimationFrame(frame); else { speed = 0; last = 0; }
  };
  const wake = () => { if (!raf && mode !== 'off') { last = 0; raf = requestAnimationFrame(frame); } };
  return {
    set(m) { mode = draw[m] ? m : 'off'; st = {}; canvas.classList.toggle('on', mode !== 'off'); wake(); },
    play(p) { if (on !== p) { on = p; wake(); } },
    color(c) { k.a = c; wake(); },
    stop() { cancelAnimationFrame(raf); raf = 0; mode = 'off'; canvas.classList.remove('on'); },
    get running() { return !!raf; },
  };
}
