// Web lookups for the page that it can't make itself (other sites don't allow it), loaded the first
// time one is needed: lyrics translation, playlist import from YouTube or Apple Music, concerts near
// you, song tempo and key, music videos, samples and concert setlists. Each answers with plain data; nothing is kept here but a small cache.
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

/* ---------------- music videos ---------------- */
// The song's official video on YouTube, found from YouTube's search page. Only things that look like the
// song's own video count (lyric videos, audio uploads, live takes, covers and the like are left out), so a
// song with no real video gets none. Answers up to three candidates, best first, for the page to try in turn.
const normT = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, 'and').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const songCore = t => normT(String(t || '').replace(/\s*[-–—]\s*(remaster(ed)?|\d{4} remaster|radio edit|single version|mono|stereo).*$/i, '').replace(/\s*[([].*?[)\]]/g, ''));
const secsOf = t => String(t || '').split(':').reduce((a, x) => a * 60 + (+x || 0), 0);
const NOT_VIDEO = /\b(lyrics?|lyric video|audio|visuali[sz]er|reaction|cover|karaoke|instrumental|slowed|reverb|sped up|nightcore|8d|live|concert|tutorial|lesson|piano version|guitar|drum|bass boosted|fan made|fanmade|teaser|trailer|snippet|behind the scenes|making of)\b/;
function scoreVideo(v, { title, artist, duration }) {
  const t = normT(v.title), ch = normT(v.channel), core = songCore(title), art = normT(String(artist || '').split(',')[0]);
  if (!core || !t.includes(core)) return -1;
  const wantsLive = /\blive\b/.test(normT(title)), wantsRemix = /\bremix\b/.test(normT(title));
  const bad = t.replace(core, ' ').match(NOT_VIDEO);
  if (bad && !(bad[1] === 'live' && wantsLive)) return -1;
  if (/\bremix\b/.test(t) && !wantsRemix) return -1;
  const byArtist = !!art && (ch.includes(art) || ch.replace(/ ?vevo$/, '') === art.replace(/ /g, '') || t.includes(art));
  if (!byArtist) return -1;
  const len = secsOf(v.length), dur = (duration || 0) / 1000;
  if (dur && len && (len < dur - 20 || len > dur + 240)) return -1;
  let s = 0;
  if (/\bofficial (music )?video\b|\bmusic video\b|\bofficial mv\b|\bmv\b|\bm v\b/.test(t)) s += 3;
  if (/vevo$/.test(ch.replace(/ /g, ''))) s += 2;
  if (ch === art || ch.replace(/ /g, '') === art.replace(/ /g, '') + 'vevo') s += 2;
  if (/\bofficial\b/.test(t)) s += 1;
  return s;
}
const VID = new Map();
async function video({ title = '', artist = '', duration = 0 } = {}) {
  title = String(title).slice(0, 200); artist = String(artist).slice(0, 200);
  const key = normT(artist) + '|' + normT(title);
  if (VID.has(key)) return VID.get(key);
  const q = `${String(artist).split(',')[0]} ${String(title).replace(/\s*[-–—]\s*remaster.*$/i, '')} official video`;
  const html = await get('https://www.youtube.com/results?hl=en&search_query=' + encodeURIComponent(q), { json: false, headers: { Cookie: 'CONSENT=YES+1' } });
  const data = ytJSON(html, 'ytInitialData');
  const found = [];
  for (const v of findAll(data, 'videoRenderer').slice(0, 20)) {
    if (!/^[\w-]{11}$/.test(v?.videoId || '')) continue;
    const c = { id: v.videoId, title: runs(v.title), channel: runs(v.ownerText) || runs(v.longBylineText), length: runs(v.lengthText) };
    const sc = scoreVideo(c, { title, artist, duration });
    if (sc >= 3) found.push({ ...c, sc });
  }
  found.sort((a, b) => b.sc - a.sc);
  const res = { ok: true, videos: found.slice(0, 3).map(({ id, title: t, length }) => ({ id, title: t, length: secsOf(length) })) };
  VID.set(key, res); if (VID.size > 60) VID.delete(VID.keys().next().value);
  return res;
}

/* ---------------- sample finder ---------------- */
// Which songs a song samples, and which songs sampled it, from MusicBrainz (the open music database).
// MusicBrainz asks apps to name themselves and to send no more than one request a second.
const MB = 'https://musicbrainz.org/ws/2/';
let mbNext = 0;
async function mb(path) {
  const wait = mbNext - Date.now(); mbNext = Math.max(Date.now(), mbNext) + 1100;
  if (wait > 0) await new Promise(r => setTimeout(r, wait));
  let v = '0'; try { v = require('electron').app.getVersion(); } catch {}
  return get(MB + path + (path.includes('?') ? '&' : '?') + 'fmt=json', { headers: { 'User-Agent': `Amplite/${v} ( https://github.com/larosa023/Amplite )`, Accept: 'application/json' } });
}
const credit = ac => (ac || []).map(a => (a.name || a.artist?.name || '') + (a.joinphrase || '')).join('').trim();
// In MusicBrainz's "samples material" link, entity0 is the song that was sampled and entity1 the song
// that contains the samples. Seen from the song you look up, "forward" means it was sampled by the other.
function sampleLinks(rels = []) {
  const samples = [], sampledBy = [];
  for (const r of rels) {
    if (!/^samples material$/i.test(r?.type || '')) continue;
    const kind = r['target-type'], x = r[kind]; if (!x?.id || !(kind === 'recording' || kind === 'release')) continue;
    (r.direction === 'forward' ? sampledBy : samples).push({ kind, id: x.id, title: x.title || '', artist: credit(x['artist-credit']) });
  }
  return { samples, sampledBy };
}
function pickRecordings(list, { title, artist }) {
  const core = songCore(title), art = normT(String(artist || '').split(',')[0]);
  return (list || []).filter(r => (r.score == null || r.score >= 85) && songCore(r.title) === core && (!art || normT(credit(r['artist-credit'])).includes(art))).slice(0, 3);
}
const SMP = new Map();
async function samples({ isrc = '', title = '', artist = '' } = {}) {
  isrc = /^[A-Z]{2}[A-Z0-9]{3}\d{7}$/i.test(isrc) ? isrc.toUpperCase() : '';
  const key = isrc || normT(artist) + '|' + normT(title);
  if (SMP.has(key)) return SMP.get(key);
  let recs = [];
  if (isrc) recs = (await mb(`isrc/${isrc}?inc=artist-credits`).catch(e => { if (e.status === 404) return null; throw e; }))?.recordings || [];
  if (!recs.length && title) {
    const q = `recording:"${String(title).replace(/"/g, '')}" AND artist:"${String(artist).split(',')[0].replace(/"/g, '')}"`;
    recs = pickRecordings((await mb('recording?limit=8&query=' + encodeURIComponent(q)))?.recordings, { title, artist });
  }
  const out = { samples: [], sampledBy: [] }, seen = new Set();
  for (const r of recs.slice(0, 3)) {
    const d = await mb(`recording/${r.id}?inc=recording-rels+release-rels`).catch(() => null);
    const l = sampleLinks(d?.relations);
    for (const k of ['samples', 'sampledBy']) for (const x of l[k]) if (!seen.has(k + x.id)) { seen.add(k + x.id); out[k].push(x); }
  }
  // The linked songs come without their artists: look those up in one go.
  const all = [...out.samples, ...out.sampledBy].filter(x => !x.artist);
  for (const kind of ['recording', 'release']) {
    const ids = [...new Set(all.filter(x => x.kind === kind).map(x => x.id))].slice(0, 40);
    if (!ids.length) continue;
    const field = kind === 'recording' ? 'rid' : 'reid';
    const j = await mb(`${kind}?limit=${ids.length}&query=` + encodeURIComponent(ids.map(id => `${field}:${id}`).join(' OR '))).catch(() => null);
    const by = new Map(((kind === 'recording' ? j?.recordings : j?.releases) || []).map(x => [x.id, x]));
    for (const x of all) if (x.kind === kind && by.has(x.id)) {
      const m = by.get(x.id); x.artist = credit(m['artist-credit']);
      x.year = +(m['first-release-date'] || m.date || '').slice(0, 4) || 0;
    }
  }
  // The same song is often linked more than once (single, album, remaster): keep one of each.
  const tidy = list => { const s = new Set(); return list.filter(x => { const k = normT(x.artist) + '|' + songCore(x.title); if (!x.title || s.has(k)) return false; s.add(k); return true; }).slice(0, 30).map(({ title: t, artist: a, year }) => ({ title: t, artist: a, year: year || 0 })); };
  const res = { ok: true, found: recs.length > 0, samples: tidy(out.samples), sampledBy: tidy(out.sampledBy) };
  SMP.set(key, res); if (SMP.size > 100) SMP.delete(SMP.keys().next().value);
  return res;
}

/* ---------------- setlists ---------------- */
// Real concert setlists from setlist.fm, which needs a free API key (Settings → Connections). Answers each
// show with its songs in the order they were played; songs played from a tape (an intro) are marked.
const SF = new Map();
const sfKey = k => (/^[A-Za-z0-9-]{20,64}$/.test(k || '') ? k : '');
let sfLast = 0;
async function sf(path, key) {
  if (SF.has(path)) return SF.get(path);
  const wait = 550 - (Date.now() - sfLast); if (wait > 0) await new Promise(r => setTimeout(r, wait)); // setlist.fm allows two a second
  sfLast = Date.now();
  let j;
  try { j = await get('https://api.setlist.fm/rest/1.0/' + path, { headers: { 'x-api-key': key, Accept: 'application/json', 'Accept-Language': 'en' } }); }
  catch (e) {
    if (e.status === 404) j = null;
    else if (e.status === 401 || e.status === 403) throw new Error('setlist.fm didn’t accept the key. Check it in Settings → Connections.');
    else if (e.status === 429) throw new Error('setlist.fm asked Amplite to slow down. Try again in a minute.');
    else throw e;
  }
  SF.set(path, j); if (SF.size > 60) SF.delete(SF.keys().next().value);
  return j;
}
const sfDate = d => { const m = String(d || '').match(/^(\d{2})-(\d{2})-(\d{4})$/); return m ? `${m[3]}-${m[2]}-${m[1]}` : ''; };
function sfShow(x) {
  const v = x?.venue || {}, c = v.city || {}, songs = [];
  (x?.sets?.set || []).forEach((set, si) => {
    for (const sg of set.song || []) {
      const title = String(sg.name || '').trim(); if (!title) continue;
      songs.push({ title, artist: String(x.artist?.name || ''), cover: sg.cover?.name ? String(sg.cover.name) : '', with: sg.with?.name ? String(sg.with.name) : '',
        info: String(sg.info || '').slice(0, 120), tape: !!sg.tape, encore: +set.encore || 0, set: String(set.name || '').slice(0, 60), part: si });
    }
  });
  const url = /^https:\/\/www\.setlist\.fm\//.test(x?.url || '') ? x.url : '';
  return { id: String(x?.id || ''), date: sfDate(x?.eventDate), artist: String(x?.artist?.name || ''), mbid: String(x?.artist?.mbid || ''), venue: String(v.name || ''),
    city: [c.name, c.stateCode || c.country?.name].filter(Boolean).join(', '), country: String(c.country?.code || ''), tour: String(x?.tour?.name || ''), url, songs };
}
const sfNorm = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/^the\s+/, '').replace(/&/g, 'and').replace(/[^\p{L}\p{N}]+/gu, '');
async function setlists({ artist = '', mbid = '', key = '', page = 1 } = {}) {
  key = sfKey(key); if (!key) return { ok: false, error: 'nokey' };
  artist = String(artist).trim().slice(0, 120); page = Math.max(1, Math.min(20, +page || 1));
  if (!/^[0-9a-f-]{36}$/.test(mbid)) {
    if (!artist) throw new Error('Type an artist.');
    const a = await sf('search/artists?sort=relevance&p=1&artistName=' + encodeURIComponent(artist), key);
    const list = a?.artist || [], want = sfNorm(artist);
    const best = list.find(x => sfNorm(x.name) === want) || list.find(x => sfNorm(x.name).startsWith(want)) || list[0];
    if (!best) return { ok: true, artist: { name: artist, mbid: '' }, shows: [], total: 0, page, pages: 0 };
    mbid = best.mbid; artist = best.name;
  }
  const j = await sf(`artist/${mbid}/setlists?p=${page}`, key);
  const shows = (j?.setlist || []).map(sfShow);
  const per = +j?.itemsPerPage || 20, total = +j?.total || shows.length;
  return { ok: true, artist: { name: shows[0]?.artist || artist, mbid }, shows, total, page, pages: Math.ceil(total / per) };
}
// One show, from its setlist.fm link (or the id at the end of it).
const sfId = s => { s = String(s || '').trim(); const m = s.match(/setlist\.fm\/setlist\/.*-([0-9a-f]{6,10})\.html/i) || s.match(/^([0-9a-f]{6,10})$/i); return m ? m[1] : ''; };
async function setlist({ link = '', key = '' } = {}) {
  key = sfKey(key); if (!key) return { ok: false, error: 'nokey' };
  const id = sfId(link); if (!id) throw new Error('Paste a setlist link from setlist.fm, like https://www.setlist.fm/setlist/…html');
  const j = await sf('setlist/' + id, key);
  if (!j) throw new Error('setlist.fm has no setlist at that link.');
  return { ok: true, show: sfShow(j) };
}

async function run(action, a) {
  try {
    if (action === 'translate') return await translate(a);
    if (action === 'import') return { ok: true, ...(await importList(a)) };
    if (action === 'geocode') return { ok: true, place: await geocode(a) };
    if (action === 'concerts') return await concerts(a);
    if (action === 'tempo') return await tempo(a);
    if (action === 'video') return await video(a);
    if (action === 'samples') return await samples(a);
    if (action === 'setlists') return await setlists(a);
    if (action === 'setlist') return await setlist(a);
  } catch (e) { return { ok: false, error: e.name === 'AbortError' ? 'The site took too long to answer. Try again in a minute.' : e.message }; }
  return { ok: false, error: 'unknown' };
}

module.exports = { run, _test: { cleanYt, ytJSON, findAll, km, scoreVideo, sampleLinks, pickRecordings, songCore, sfShow, sfId, sfDate } };
