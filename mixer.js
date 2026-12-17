// Playlist maker without AI: related artists and artists' top songs, from public music data.
// Spotify no longer gives apps like Amplite related artists, recommendations or top tracks
// (removed for developer apps in 2024-2026), so:
//  - related artists come from Last.fm when you've added an API key, otherwise from Deezer's free
//    public catalogue (no account or key needed);
//  - an artist's top songs come from Spotify's own public artist widget (the embed page).
// Every song still comes from Spotify, so all of them are real and playable.
// Kept apart from main.js so it can be tested without Electron. `fetch` is passed in.

const UA = { 'User-Agent': 'Amplite (https://github.com/larosa023/Amplite)', 'Accept-Language': 'en-US,en;q=0.9' };
const key = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/^the\s+/, '').replace(/[^\p{L}\p{N}]+/gu, '');

async function getJson(fetch, url, ms = 12000) {
  const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(ms) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}

// Deezer: find the artist by name, then its related artists (most related first).
async function deezerSimilar(fetch, name, limit = 25) {
  const s = await getJson(fetch, 'https://api.deezer.com/search/artist?' + new URLSearchParams({ q: name, limit: '5' }));
  const list = Array.isArray(s?.data) ? s.data : [];
  const want = key(name);
  // Only an exact name match counts: the first hit for a small artist can be someone else entirely.
  const hit = list.find(a => key(a.name) === want);
  if (!hit) return [];
  const r = await getJson(fetch, `https://api.deezer.com/artist/${encodeURIComponent(hit.id)}/related?limit=${Math.min(50, limit)}`);
  const rel = Array.isArray(r?.data) ? r.data : [];
  return rel.filter(a => a?.name && key(a.name) !== want).map((a, i) => ({ name: String(a.name).slice(0, 120), match: Math.max(0.05, 1 - i / Math.max(10, rel.length)) }));
}

// Spotify's public artist widget lists the artist's top songs. Read the song links from it.
function parseEmbedTracks(html) {
  const out = [], seen = new Set();
  const add = (id, title, subtitle) => { if (!/^[A-Za-z0-9]{22}$/.test(id) || seen.has(id)) return; seen.add(id); out.push({ id, title: String(title || '').slice(0, 200), subtitle: String(subtitle || '').slice(0, 300) }); };
  // The page's data block, when it's there: the track list with titles.
  const m = /<script[^>]*id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/.exec(html || '');
  if (m) {
    try {
      const walk = (o, depth = 0) => {
        if (!o || typeof o !== 'object' || depth > 12 || out.length >= 20) return;
        if (Array.isArray(o.trackList)) for (const t of o.trackList) { const u = /^spotify:track:([A-Za-z0-9]{22})$/.exec(t?.uri || ''); if (u) add(u[1], t.title, t.subtitle); }
        for (const v of Object.values(o)) if (v && typeof v === 'object') walk(v, depth + 1);
      };
      walk(JSON.parse(m[1]));
    } catch {}
  }
  // Otherwise: every song link on the page, in order.
  if (!out.length) for (const x of String(html || '').matchAll(/spotify:track:([A-Za-z0-9]{22})|open\.spotify\.com\/track\/([A-Za-z0-9]{22})/g)) { add(x[1] || x[2]); if (out.length >= 20) break; }
  return out.slice(0, 20);
}
async function topTracks(fetch, artistId) {
  if (!/^[A-Za-z0-9]{22}$/.test(String(artistId || ''))) return [];
  const r = await fetch('https://open.spotify.com/embed/artist/' + artistId, { headers: UA, signal: AbortSignal.timeout(12000) });
  if (!r.ok) return [];
  return parseEmbedTracks((await r.text()).slice(0, 3e6));
}

// Songs in a playlist, from Spotify's public playlist widget (the embed page). Used for playlists
// Spotify won't list to developer-mode apps: Blends, its made-for-you mixes and other people's
// playlists. The widget gives each song's link, title, artists and length (no album or cover).
const CDN = /^https:\/\/[\w.-]+\.(scdn\.co|spotifycdn\.com)\//;
function splitArtists(s) {
  s = String(s || '').trim(); if (!s) return [];
  // The widget joins artists with a comma and a no-break space, so names like "Tyler, The Creator" stay whole.
  const parts = s.includes(',\u00a0') ? s.split(/,\u00a0/) : s.split(/,\s+/);
  return parts.map(x => x.replace(/\u00a0/g, ' ').trim().slice(0, 120)).filter(Boolean).slice(0, 10);
}
function parsePlaylistEmbed(html) {
  const m = /<script[^>]*id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/.exec(html || '');
  if (!m) return null;
  let data; try { data = JSON.parse(m[1]); } catch { return null; }
  let ent = null;
  const isSong = t => /^spotify:(track|episode):[A-Za-z0-9]{22}$/.test(t?.uri || '');
  const walk = (o, depth = 0) => {
    if (ent || !o || typeof o !== 'object' || depth > 14) return;
    if (Array.isArray(o.trackList) && o.trackList.some(isSong)) { ent = o; return; }
    for (const v of Object.values(o)) if (v && typeof v === 'object') walk(v, depth + 1);
  };
  walk(data);
  if (!ent) return null;
  const list = ent.trackList.filter(isSong).slice(0, 1000);
  // Lengths are in milliseconds; if every one is tiny they came in seconds.
  const secs = list.length && list.every(t => !(+t.duration > 3600));
  const tracks = list.map(t => {
    const [, kind, id] = t.uri.split(':'), d = +t.duration;
    return { uri: t.uri, id, kind, title: String(t.title || '').slice(0, 300), artists: splitArtists(t.subtitle),
      duration: Number.isFinite(d) && d > 0 ? Math.round(secs ? d * 1000 : d) : 0, explicit: !!t.isExplicit, playable: t.isPlayable !== false };
  });
  const pics = [...(ent.coverArt?.sources || []), ...(Array.isArray(ent.images) ? ent.images : [])].filter(x => CDN.test(x?.url || '')).sort((a, b) => (b.width || 0) - (a.width || 0));
  return { name: String(ent.name || ent.title || '').slice(0, 200), image: pics[0]?.url || '', tracks };
}
async function playlistTracks(fetch, id) {
  if (!/^[A-Za-z0-9]{22}$/.test(String(id || ''))) return null;
  const r = await fetch('https://open.spotify.com/embed/playlist/' + id, { headers: UA, signal: AbortSignal.timeout(15000) });
  if (!r.ok) return null;
  return parsePlaylistEmbed((await r.text()).slice(0, 8e6));
}

module.exports = { deezerSimilar, parseEmbedTracks, topTracks, parsePlaylistEmbed, playlistTracks, splitArtists, key };
