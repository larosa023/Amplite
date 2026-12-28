// Web lookups for the page that it can't make itself (other sites don't allow it), loaded the first
// time one is needed: lyrics translation, playlist import from YouTube or Apple Music, concerts near
// you, and song tempo and key. Each answers with plain data; nothing is kept here but a small cache.
const { net } = require('electron');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
async function get(url, { json = true, headers = {}, method = 'GET', body } = {}) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 15000);
  try {
    const r = await net.fetch(url, { method, body, headers: { 'User-Agent': UA, 'Accept-Language': 'en-US,en;q=0.9', ...headers }, signal: ctl.signal });
    if (!r.ok) { const e = new Error(`HTTP ${r.status}`); e.status = r.status; throw e; }
    return json ? await r.json() : await r.text();
  } finally { clearTimeout(t); }
}

/* ---------------- lyrics translation ---------------- */
// Google Translate's public endpoint, one request per song: the lines go together, one per line.
const TR = new Map();
async function translate({ lines = [], to = 'en' } = {}) {
  to = /^[a-z]{2,3}(-[A-Za-z]{2,4})?$/.test(to) ? to : 'en';
  const text = lines.map(l => String(l || '').replace(/\s+/g, ' ').trim().slice(0, 300)).slice(0, 400);
  const key = to + '|' + text.join('\n');
  if (TR.has(key)) return TR.get(key);
  // Translate the non-empty lines only, so blank lines (pauses) stay where they are.
  const idx = []; text.forEach((l, i) => { if (l && !/^[♪\s.…-]*$/.test(l)) idx.push(i); });
  const out = text.map(() => '');
  let from = '';
  for (let i = 0; i < idx.length; i += 80) { // a long song goes in parts, so no request is too big
    const part = idx.slice(i, i + 80);
    const j = await get('https://translate.googleapis.com/translate_a/single?client=gtx&dt=t&sl=auto&tl=' + encodeURIComponent(to), {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
      body: 'q=' + encodeURIComponent(part.map(k => text[k]).join('\n')),
    });
    from ||= typeof j?.[2] === 'string' ? j[2] : '';
    const joined = (j?.[0] || []).map(s => s?.[0] || '').join('');
    const got = joined.split('\n');
    part.forEach((k, n) => { out[k] = (got[n] || '').trim(); });
  }
  const res = { ok: true, from, to, lines: out, same: !!from && from.split('-')[0] === to.split('-')[0] };
  TR.set(key, res); if (TR.size > 30) TR.delete(TR.keys().next().value);
  return res;
}

/* ---------------- playlist import ---------------- */
// A public YouTube (or YouTube Music) playlist, or an Apple Music playlist: its songs as
// { title, artist } pairs to look up on Spotify. Only public pages; nothing signs in.
function cleanYt(title, channel) {
  let t = String(title || '').replace(/\s*[([](official|lyric|lyrics|audio|video|music video|visualizer|hd|hq|4k|remaster(ed)?( \d{4})?|explicit|clean|mv|live)[^)\]]*[)\]]/gi, '')
    .replace(/\s*\|.*$/, '').replace(/\s+(official\s+)?(music\s+)?video\s*$/i, '').trim();
  let artist = String(channel || '').replace(/\s*-\s*Topic$/i, '').replace(/VEVO$/i, '').replace(/\s*(official)$/i, '').trim();
  const m = t.match(/^(.+?)\s+[-–—]\s+(.+)$/);
  if (m) { artist = m[1].trim(); t = m[2].trim(); }
  t = t.replace(/\s*[([](feat|ft)\.?[^)\]]*[)\]]/i, '').replace(/^["“](.*)["”]$/, '$1').trim();
  return { title: t, artist };
}
const ytJSON = (html, name) => {
  const at = html.indexOf(name); if (at < 0) return null;
  const start = html.indexOf('{', at); if (start < 0) return null;
  let depth = 0, inStr = false, esc = false;
  for (let i = start; i < html.length; i++) {
    const c = html[i];
    if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
    if (c === '"') inStr = true; else if (c === '{') depth++; else if (c === '}' && --depth === 0) { try { return JSON.parse(html.slice(start, i + 1)); } catch { return null; } }
  }
  return null;
};
function findAll(o, key, out = [], depth = 0) {
  if (!o || typeof o !== 'object' || depth > 40) return out;
  if (Array.isArray(o)) { for (const x of o) findAll(x, key, out, depth + 1); return out; }
  for (const [k, v] of Object.entries(o)) { if (k === key) out.push(v); else findAll(v, key, out, depth + 1); }
  return out;
}
const runs = x => x?.simpleText || (x?.runs || []).map(r => r.text).join('') || '';
async function youtube(list) {
  const html = await get('https://www.youtube.com/playlist?list=' + encodeURIComponent(list) + '&hl=en', { json: false, headers: { Cookie: 'CONSENT=YES+1' } });
  const data = ytJSON(html, 'ytInitialData');
  if (!data) throw new Error('YouTube didn’t show this playlist. Check that it’s public (or unlisted).');
  const name = runs(findAll(data, 'playlistHeaderRenderer')[0]?.title) || findAll(data, 'pageHeaderViewModel')[0]?.title?.dynamicTextViewModel?.text?.content || data?.metadata?.playlistMetadataRenderer?.title || 'YouTube playlist';
  const songs = [];
  const take = d => {
    for (const v of findAll(d, 'playlistVideoRenderer')) {
      const s = cleanYt(runs(v.title), runs(v.shortBylineText));
      if (s.title && !/^\[(private|deleted) video\]$/i.test(s.title)) songs.push(s);
    }
    // Newer pages describe each video as a "lockup".
    for (const v of findAll(d, 'lockupViewModel')) {
      const md = v?.metadata?.lockupMetadataViewModel; if (!md || (v.contentType && !/VIDEO/.test(v.contentType))) continue;
      const ch = md.metadata?.contentMetadataViewModel?.metadataRows?.[0]?.metadataParts?.[0]?.text?.content || '';
      const s = cleanYt(md.title?.content, ch);
      if (s.title && !/^\[(private|deleted) video\]$/i.test(s.title)) songs.push(s);
    }
    return findAll(d, 'continuationCommand')[0]?.token || findAll(d, 'nextContinuationData')[0]?.continuation || '';
  };
  let token = take(data);
  const key = (html.match(/"INNERTUBE_API_KEY":"([^"]+)"/) || [])[1], ver = (html.match(/"INNERTUBE_CLIENT_VERSION":"([^"]+)"/) || [])[1] || '2.20241201.00.00';
  for (let n = 0; token && key && n < 30 && songs.length < 3000; n++) {
    const j = await get('https://www.youtube.com/youtubei/v1/browse?prettyPrint=false&key=' + encodeURIComponent(key), {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ context: { client: { clientName: 'WEB', clientVersion: ver, hl: 'en' } }, continuation: token }),
    }).catch(() => null);
    if (!j) break;
    token = take(j);
  }
  return { name, source: 'YouTube', songs };
}
async function apple(url) {
  const html = await get(url, { json: false });
  const songs = []; let name = '';
  // The page's own data: every song with its title and artist.
  const m = html.match(/<script[^>]+id="serialized-server-data"[^>]*>([\s\S]*?)<\/script>/);
  if (m) {
    try {
      const d = JSON.parse(m[1]);
      for (const sec of findAll(d, 'sections').flat()) {
        if (!name && sec?.items?.[0]?.title && /header/i.test(sec.itemKind || sec.id || '')) name = sec.items[0].title;
        for (const it of sec?.items || []) {
          if (!/track/i.test(it?.itemKind || sec.itemKind || '') && !it?.artistName) continue;
          const title = it.title || it.name, artist = it.artistName || (it.subtitleLinks || []).map(x => x.title).join(', ');
          if (title && artist) songs.push({ title: String(title), artist: String(artist), album: it.tertiaryLinks?.[0]?.title || '' });
        }
      }
    } catch {}
  }
  // Older pages: the song list for search engines.
  if (!songs.length) {
    for (const b of html.matchAll(/<script[^>]+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) {
      try {
        const d = JSON.parse(b[1]);
        name ||= d.name || '';
        for (const t of [].concat(d.track || d.tracks || [])) {
          const artist = [].concat(t.byArtist || []).map(a => a?.name).filter(Boolean).join(', ');
          if (t.name) songs.push({ title: String(t.name), artist });
        }
      } catch {}
    }
  }
  name ||= (html.match(/<meta property="og:title" content="([^"]+)"/) || [])[1]?.replace(/ (by|on) Apple Music$/, '').replace(/\s*-\s*Apple Music$/, '') || 'Apple Music playlist';
  if (!songs.length) throw new Error('Apple Music didn’t show the songs on this playlist. Check that it’s shared publicly.');
  return { name, source: 'Apple Music', songs };
}
async function importList({ url = '' } = {}) {
  url = String(url).trim();
  let u; try { u = new URL(url); } catch { throw new Error('Paste a playlist link from YouTube or Apple Music.'); }
  if (u.protocol !== 'https:') throw new Error('Paste a playlist link from YouTube or Apple Music.');
  if (/(^|\.)youtube\.com$|(^|\.)youtu\.be$/.test(u.hostname)) {
    const list = u.searchParams.get('list');
    if (!list || !/^[\w-]{10,64}$/.test(list)) throw new Error('That YouTube link isn’t a playlist. Open the playlist and copy its link.');
    return youtube(list);
  }
  if (u.hostname === 'music.apple.com' && /\/playlist\//.test(u.pathname)) return apple(u.origin + u.pathname);
  throw new Error('Paste a playlist link from YouTube or Apple Music.');
}

/* ---------------- concerts near you ---------------- */
// Where you are (a town or postcode you type in Settings) turns into map coordinates once, then
// each artist's upcoming shows from Bandsintown are checked against that spot.
async function geocode({ q = '' } = {}) {
  q = String(q).trim().slice(0, 80);
  if (!q) throw new Error('Type a town or postcode.');
  const j = await get('https://geocoding-api.open-meteo.com/v1/search?count=5&language=en&format=json&name=' + encodeURIComponent(q.replace(/,.*$/, '')));
  const res = (j?.results || []).map(r => ({ name: [r.name, r.admin1, r.country_code].filter(Boolean).join(', '), lat: r.latitude, lon: r.longitude }));
  const want = q.includes(',') ? q.split(',').slice(1).join(',').trim().toLowerCase() : '';
  const best = (want && res.find(r => r.name.toLowerCase().includes(want))) || res[0];
  if (!best) throw new Error('Couldn’t find that place. Try the town and state, like “Holmdel, NJ”.');
  return best;
}
const km = (a, b, c, d) => { const R = 6371, r = x => x * Math.PI / 180, x = r(c - a), y = r(d - b); const h = Math.sin(x / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(y / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
// With a Ticketmaster key (free, Settings → Connections), Ticketmaster's listings are used instead.
async function ticketmaster(a, { lat, lon, radiusKm, key }) {
  const q = new URLSearchParams({ apikey: key, keyword: a.name, latlong: `${lat},${lon}`, radius: String(Math.round(radiusKm)), unit: 'km', classificationName: 'music', size: '20', sort: 'date,asc' });
  const j = await get('https://app.ticketmaster.com/discovery/v2/events.json?' + q);
  const want = a.name.toLowerCase();
  return (j?._embedded?.events || []).filter(e => (e._embedded?.attractions || []).some(x => String(x.name || '').toLowerCase() === want)).map(e => {
    const v = e._embedded?.venues?.[0] || {}, la = +v.location?.latitude, lo = +v.location?.longitude;
    return { id: 'tm:' + e.id, artist: a.name, artistId: a.id, when: e.dates?.start?.dateTime || (e.dates?.start?.localDate ? e.dates.start.localDate + 'T' + (e.dates.start.localTime || '20:00:00') : ''),
      venue: String(v.name || ''), city: [v.city?.name, v.state?.stateCode || v.country?.countryCode].filter(Boolean).join(', '), km: Number.isFinite(la) ? Math.round(km(lat, lon, la, lo)) : Math.round(+e.distance || 0),
      url: /^https:\/\//.test(e.url || '') ? e.url : '', lineup: (e._embedded?.attractions || []).slice(0, 6).map(x => String(x.name || '')), onSale: e.dates?.status?.code === 'onsale' };
  });
}
async function concerts({ artists = [], lat, lon, radiusKm = 80, tmKey = '' } = {}) {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) throw new Error('Set your location first.');
  tmKey = /^[A-Za-z0-9]{16,64}$/.test(tmKey || '') ? tmKey : '';
  const shows = [], failed = [];
  const list = artists.slice(0, 60).map(a => ({ name: String(a.name || '').slice(0, 120), id: String(a.id || '') })).filter(a => a.name);
  let i = 0;
  const work = async () => {
    while (i < list.length) {
      const a = list[i++];
      try {
        if (tmKey) { shows.push(...(await ticketmaster(a, { lat, lon, radiusKm, key: tmKey })).filter(s => s.km <= radiusKm)); continue; }
        const evs = await get(`https://rest.bandsintown.com/artists/${encodeURIComponent(a.name.replace(/\//g, ' '))}/events?app_id=amplite&date=upcoming`);
        for (const e of Array.isArray(evs) ? evs : []) {
          const v = e.venue || {}, la = +v.latitude, lo = +v.longitude;
          if (!Number.isFinite(la) || !Number.isFinite(lo)) continue;
          const d = km(lat, lon, la, lo); if (d > radiusKm) continue;
          const link = [e.offers?.find(o => /tickets/i.test(o.type || ''))?.url, e.url].find(u => /^https:\/\//.test(u || '')) || '';
          shows.push({ id: String(e.id || `${a.name}|${e.datetime}`), artist: a.name, artistId: a.id, when: String(e.datetime || ''), venue: String(v.name || ''),
            city: [v.city, v.region].filter(Boolean).join(', '), km: Math.round(d), url: link, lineup: (e.lineup || []).slice(0, 6).map(String), onSale: e.offers?.some(o => /available/i.test(o.status || '')) ?? null });
        }
      } catch (err) { if (err.status !== 404) failed.push(a.name); }
    }
  };
  await Promise.all(tmKey ? [work(), work()] : [work(), work(), work()]);
  if (list.length && failed.length === list.length) throw new Error(tmKey ? 'Ticketmaster didn’t answer. Check the key in Settings → Connections.' : 'Bandsintown didn’t answer just now. Amplite tries again tomorrow, or you can add a free Ticketmaster key in Settings → Connections.');
  shows.sort((a, b) => a.when.localeCompare(b.when));
  return { ok: true, shows, failed: failed.length, checked: list.length };
}

/* ---------------- tempo and key ---------------- */
// ReccoBeats knows the tempo (BPM) and key of Spotify songs, by Spotify ID, 40 at a time.
async function tempo({ ids = [] } = {}) {
  ids = ids.filter(id => /^[A-Za-z0-9]{22}$/.test(id)).slice(0, 200);
  const out = {};
  for (let i = 0; i < ids.length; i += 40) {
    const part = ids.slice(i, i + 40);
    const j = await get('https://api.reccobeats.com/v1/audio-features?ids=' + part.join(','));
    for (const f of j?.content || j?.audioFeatures || (Array.isArray(j) ? j : [])) {
      const id = (String(f.href || '').match(/track\/([A-Za-z0-9]{22})/) || [])[1] || (part.includes(f.id) ? f.id : '');
      if (id && Number.isFinite(+f.tempo)) out[id] = [Math.round(+f.tempo), Number.isInteger(+f.key) ? +f.key : -1, +f.mode === 0 ? 0 : 1];
    }
  }
  return { ok: true, features: out };
}

async function run(action, a) {
  try {
    if (action === 'translate') return await translate(a);
    if (action === 'import') return { ok: true, ...(await importList(a)) };
    if (action === 'geocode') return { ok: true, place: await geocode(a) };
    if (action === 'concerts') return await concerts(a);
    if (action === 'tempo') return await tempo(a);
  } catch (e) { return { ok: false, error: e.name === 'AbortError' ? 'The site took too long to answer. Try again in a minute.' : e.message }; }
  return { ok: false, error: 'unknown' };
}

module.exports = { run, _test: { cleanYt, ytJSON, findAll, km } };
