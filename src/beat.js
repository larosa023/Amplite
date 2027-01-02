// What the music looks like right now, from Amplite's own player (amplite_beat.rs in the patch): 19 bands
// from bass to treble, each 0 to 1. Every moment arrives a little before it's heard, with the time it's due.
// When the music plays somewhere else (your phone, a speaker, the web player) there is nothing to read, and
// whatever shows it carries on with its own gentle motion.
export const BANDS = 19;
const Q = []; // [due (performance.now ms), 19 characters], oldest first
let now0 = null; // the moment being heard
export function feed(list) {
  const shift = performance.now() - Date.now();
  for (const [due, s] of list) if (s?.length === BANDS) Q.push([due + shift, s]);
  Q.sort((a, b) => a[0] - b[0]); // after a jump, the new spot can be due before the last of the old one
  if (Q.length > 200) Q.splice(0, Q.length - 200);
}
export function forget() { Q.length = 0; now0 = null; }
// The levels due at `t` (null when nothing fresh has come).
function at(t) {
  while (Q.length && Q[0][0] <= t) now0 = Q.shift();
  return now0 && t - now0[0] < 220 ? now0[1] : null;
}
// A reader for one thing on screen. Call it once per frame: it glides up fast and falls slowly, the way
// meters do, and says when a kick lands.
export function makeReader(late = () => 0) {
  const v = new Float32Array(BANDS), out = { v, bass: 0, mid: 0, high: 0, hit: 0 }; let last = 0, avg = 0, held = 0;
  return t => {
    const s = at(t - late()), dt = Math.min(.1, (t - last) / 1000 || 0); last = t;
    if (!s) { held = 0; out.hit = 0; v.fill(0); avg = 0; return null; }
    const up = 1 - Math.exp(-dt * 34), down = 1 - Math.exp(-dt * 8);
    for (let i = 0; i < BANDS; i++) { const x = (s.charCodeAt(i) - 48) / 63; v[i] += (x - v[i]) * (x > v[i] ? up : down); }
    const mean = (a, b) => { let n = 0; for (let i = a; i < b; i++) n += v[i]; return n / (b - a); };
    out.bass = mean(0, 4); out.mid = mean(5, 12); out.high = mean(13, 19);
    const raw = (s.charCodeAt(0) + s.charCodeAt(1) + s.charCodeAt(2) + s.charCodeAt(3) - 192) / 252;
    if (raw > avg + .1 && raw > .45 && t - held > 170) { out.hit = 1; held = t; } else out.hit *= Math.exp(-dt * 6);
    avg += (raw - avg) * Math.min(1, dt * 5);
    return out;
  };
}
