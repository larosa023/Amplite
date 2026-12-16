// AI playlists with Ollama (a local model on this PC): build the request and read the answer.
// Kept apart from main.js so it can be tested without Electron.

// Spell out the shape we want, so Ollama constrains the model to it (works with thinking models too).
const SCHEMA = {
  type: 'object',
  properties: {
    name: { type: 'string' },
    songs: { type: 'array', items: { type: 'object', properties: { artist: { type: 'string' }, title: { type: 'string' } }, required: ['artist', 'title'] } },
  },
  required: ['name', 'songs'],
};

function prompts(a) {
  const n = Math.max(5, Math.min(60, +a.count || 25));
  const sys = 'You are a music curator. Reply with JSON only, shaped like {"name": "short playlist title", "songs": [{"artist": "...", "title": "..."}]}. '
    + 'Only real, released songs that are on Spotify, with the main artist and exact song title. No duplicates, no made-up songs. Mix well-known songs with deeper cuts and keep the flow coherent.';
  const user = `Make a playlist of ${n} songs: ${String(a.prompt || '').slice(0, 600)}` + (a.taste?.length ? `\nFor taste, I listen to: ${a.taste.slice(0, 15).join(', ')}. Use that as a hint, but don't fill the list with only those artists.` : '');
  return { n, sys, user };
}

// opts.think: true when the model can think (Qwen3, DeepSeek-R1, ...). We switch thinking off: it makes
// the answer far slower, and some models then leave the actual answer empty.
// opts.plainJson: fall back to format "json" for an older Ollama that doesn't take a schema.
function request(a, opts = {}) {
  const { sys, user } = prompts(a);
  const body = { model: a.model, stream: false, format: opts.plainJson ? 'json' : SCHEMA, options: { temperature: 0.7 }, messages: [{ role: 'system', content: sys }, { role: 'user', content: user }] };
  if (opts.think) body.think = false;
  return body;
}

// Pull the JSON out of whatever the model said: a <think> block, ```json fences or chatter around it.
function extractJson(text) {
  let s = String(text || '').replace(/<think>[\s\S]*?(<\/think>|$)/gi, '').replace(/```(?:json)?/gi, '').trim();
  if (!s) return null;
  try { return JSON.parse(s); } catch {}
  for (const [o, c] of [['{', '}'], ['[', ']']]) {
    const i = s.indexOf(o), j = s.lastIndexOf(c);
    if (i >= 0 && j > i) { try { return JSON.parse(s.slice(i, j + 1)); } catch {} }
  }
  return null;
}

const str = v => (Array.isArray(v) ? v.map(x => (x && typeof x === 'object' ? x.name : x)).filter(Boolean).join(', ') : v && typeof v === 'object' ? v.name : v);
// Models don't always use our key names: {"tracks": [...]}, {"playlist": {"songs": [...]}}, {"song": ..., "artists": [...]}.
function findSongs(out, depth = 0) {
  if (!out || depth > 3) return [];
  if (Array.isArray(out)) return out;
  if (typeof out !== 'object') return [];
  for (const k of ['songs', 'tracks', 'playlist', 'items', 'list']) if (out[k]) { const r = findSongs(out[k], depth + 1); if (r.length) return r; }
  for (const v of Object.values(out)) if (Array.isArray(v) && v.some(x => x && typeof x === 'object')) return v;
  return [];
}
function parse(j, n) {
  const msg = j?.message || {};
  // Some thinking models put the whole answer in the thinking part and leave the content empty.
  const out = extractJson(msg.content) ?? extractJson(msg.thinking);
  if (!out) return null;
  const seen = new Set();
  const songs = findSongs(out).map(x => {
    if (typeof x === 'string') { const m = /^(.+?)\s+[-–—]\s+(.+)$/.exec(x); return m ? { artist: m[1], title: m[2] } : null; }
    if (!x || typeof x !== 'object') return null;
    return { artist: str(x.artist ?? x.artists ?? x.by ?? x.band), title: str(x.title ?? x.song ?? x.track ?? x.name) };
  }).filter(x => x && x.artist && x.title && typeof x.artist === 'string' && typeof x.title === 'string')
    .map(x => ({ artist: x.artist.trim().slice(0, 120), title: x.title.trim().slice(0, 160) }))
    .filter(x => { const k = (x.artist + '|' + x.title).toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; })
    .slice(0, n + 10);
  const name = typeof out === 'object' && !Array.isArray(out) ? (out.name || out.title || out.playlist?.name || out.playlist?.title || '') : '';
  return { name: String(typeof name === 'string' ? name : '').slice(0, 80), songs };
}

// The whole ask: check whether the model thinks, ask for the list, retry the plain way on an older Ollama.
// fetch is Electron's net.fetch in the app (any fetch works in tests); caps caches what each model can do.
async function makePlaylist(fetch, base, a, caps = {}) {
  const post = (path, body, ms) => fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(ms) }).then(r => r.json());
  if (!(a.model in caps)) caps[a.model] = await post('/api/show', { model: a.model }, 8000).then(j => (Array.isArray(j.capabilities) ? j.capabilities : null)).catch(() => null);
  const c = caps[a.model];
  const opts = { think: c ? c.includes('thinking') : /qwen3|deepseek-r1|qwq|gpt-oss|magistral|think/i.test(a.model) };
  const ask = () => post('/api/chat', request(a, opts), 300000);
  let j = await ask();
  if (j.error && opts.think && /think/i.test(j.error)) { opts.think = false; j = await ask(); }
  if (j.error && /format|schema/i.test(j.error)) { opts.plainJson = true; j = await ask(); }
  if (j.error) return { ok: false, error: j.error };
  const out = parse(j, prompts(a).n);
  if (!out) return { ok: false, error: 'The model didn’t return a list. Try again or pick another model.' };
  return { ok: true, ...out };
}

module.exports = { prompts, request, parse, extractJson, makePlaylist };
