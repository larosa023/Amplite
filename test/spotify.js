// A pretend Spotify for the release checks: one account, a few playlists and albums, a player with a
// queue, and the quirks that have caused bugs (a position about half a second early, slow answers,
// refusals, lists it won't play). Nothing here talks to the internet.
const id = (p, n) => (p + n).padEnd(22, 'x');
const cover = n => `https://i.scdn.co/image/test${n % 12}`;
const artist = n => ({ id: id('ar', n), name: `Artist ${n}`, uri: 'spotify:artist:' + id('ar', n), type: 'artist', images: [{ url: cover(n), width: 300 }], followers: { total: 1000 }, genres: [] });
const album = n => ({ id: id('al', n), name: `Album ${n}`, uri: 'spotify:album:' + id('al', n), type: 'album', album_type: 'album', release_date: '2024-01-01', total_tracks: 4, images: [{ url: cover(n), width: 640 }, { url: cover(n), width: 300 }, { url: cover(n), width: 64 }], artists: [artist(n)] });
// Songs 0-3 are on album 0, 4-7 on album 1, and so on. Every song has its own artist.
const track = n => ({ id: id('tr', n), uri: 'spotify:track:' + id('tr', n), type: 'track', name: `Song ${n}`, duration_ms: 200000, explicit: false, is_playable: true, track_number: n % 4 + 1, artists: [artist(n)], album: album(n >> 2) });
const numOf = uri => +String(uri).match(/tr(\d+)x/)?.[1];
const page = (items, q) => { const o = +q.get('offset') || 0, l = +q.get('limit') || 50; return { items: items.slice(o, o + l), total: items.length, offset: o, limit: l, next: o + l < items.length ? 'more' : null }; };
const shuffled = a => a.map((x, i) => [(i * 7 + 3) % a.length, x]).sort((p, q) => p[0] - q[0]).map(x => x[1]);

class Spotify {
  constructor(device) {
    this.me = { id: 'tester', display_name: 'Tester', product: 'premium', country: 'US', images: [] };
    this.device = { id: 'dev1', name: device, type: 'Computer', is_active: true, volume_percent: 100 };
    this.lists = { [id('pl', 1)]: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], [id('pl', 2)]: [20, 21, 22, 23, 24, 25, 26, 27], [id('pl', 3)]: Array.from({ length: 400 }, (_, i) => 30 + i) };
    this.names = { [id('pl', 1)]: 'Test list', [id('pl', 2)]: 'Other list', [id('pl', 3)]: 'Long list' };
    this.p = { list: [], at: 0, queue: [], queued: null, pos: 0, t: Date.now(), playing: false, ctx: null, shuffle: false, repeat: 'off' };
    this.fade = 0;          // ms of crossfade: songs hand over this much before their end
    this.early = 560;       // Spotify's position runs ahead of what you hear
    this.slow = 0;          // extra ms on every answer
    this.fail = null;       // (method, path) => status to refuse with
    this.refuseLists = false; // "Restriction violated" on plain song lists
    this.log = []; this.unknown = new Set(); this.len = {}; // len: song number -> ms
    this.onSong = () => {};
  }
  dur(n) { return this.len[n] || 200000; }
  song(n) { return { ...track(n), duration_ms: this.dur(n) }; }
  get cur() { return this.p.queued ?? this.p.list[this.p.at]; }
  // What's really being heard, in ms.
  heard() { this.roll(); const p = this.p; return p.pos + (p.playing ? Date.now() - p.t : 0); }
  // Songs end by themselves.
  roll() {
    const p = this.p; if (!p.playing || this.cur == null) return;
    for (let over; (over = p.pos + Date.now() - p.t - this.dur(this.cur) + (p.repeat === 'track' ? 0 : this.fade)) >= 0;) { this.step(1, p.repeat === 'track'); p.pos = over; if (!p.playing) return; }
  }
  step(d, same) {
    const p = this.p;
    if (!same) {
      if (d > 0 && p.queue.length) p.queued = p.queue.shift();
      else { p.queued = null; p.at += d; if (p.at >= p.list.length) { p.at = 0; if (p.repeat !== 'context') p.playing = false; } if (p.at < 0) p.at = 0; }
    }
    p.pos = 0; p.t = Date.now(); this.onSong(this.cur);
  }
  nextUp() { const p = this.p; return [...p.queue, ...p.list.slice(p.at + 1, p.at + 21)]; }
  state() {
    if (this.cur == null) return null; this.roll();
    const p = this.p, at = Math.min(this.dur(this.cur), this.heard() + (p.playing ? this.early - Math.random() * 120 : 0));
    return { device: this.device, is_playing: p.playing, progress_ms: Math.round(at), item: this.song(this.cur), shuffle_state: p.shuffle, repeat_state: p.repeat, context: p.ctx && { uri: p.ctx, type: p.ctx.split(':')[1] }, actions: { disallows: {} }, currently_playing_type: 'track' };
  }
  pl(i) { return { id: i, name: this.names[i], uri: 'spotify:playlist:' + i, type: 'playlist', owner: { id: 'tester', display_name: 'Tester' }, public: false, collaborative: false, description: '', images: [{ url: cover(this.lists[i][0] || 0), width: 300 }], tracks: { total: this.lists[i].length }, items: { total: this.lists[i].length }, snapshot_id: 's' }; }
  // -> [status, body]
  answer(method, url, body) {
    const u = new URL(url), q = u.searchParams, path = u.pathname.replace('/v1', ''), P = this.p, ok = b => [200, b], none = [204, null];
    this.log.push(`${method} ${path}${u.search}`);
    const no = this.fail?.(method, path); if (no) return [no, { error: { status: no, message: 'Test refusal' } }];
    let m;
    if (path === '/me') return ok(this.me);
    if (path === '/me/player/devices') return ok({ devices: [this.device] });
    if (path === '/me/player/queue' && method === 'GET') { this.roll(); return ok({ currently_playing: this.cur == null ? null : this.song(this.cur), queue: this.nextUp().map(n => this.song(n)) }); }
    if (path === '/me/player/queue') { if (this.cur == null) return [404, { error: { message: 'No active device' } }]; P.queue.push(numOf(q.get('uri'))); return none; }
    if (path === '/me/player') { const s = this.state(); return s ? ok(s) : none; }
    if (path === '/me/player/play') {
      if (body?.uris || body?.context_uri) {
        this.lastPlay = body;
        if (body.uris && this.refuseLists) return [403, { error: { message: 'Player command failed: Restriction violated', reason: 'UNKNOWN' } }];
        const [, kind, x] = (body.context_uri || '').split(':'), al = +x?.match(/^al(\d+)/)?.[1];
        P.list = body.uris ? body.uris.map(numOf) : kind === 'playlist' ? [...this.lists[x] || []] : kind === 'album' ? [0, 1, 2, 3].map(i => al * 4 + i) : [0, 1, 2];
        P.at = body.offset?.uri ? P.list.indexOf(numOf(body.offset.uri)) : body.offset?.position || 0; if (P.at < 0) P.at = 0;
        if (P.shuffle) { const first = P.list[P.at]; P.list = [first, ...shuffled(P.list.filter(n => n !== first))]; P.at = 0; }
        P.ctx = body.context_uri || null; P.queued = null; P.pos = body.position_ms || 0; P.playing = true; P.t = Date.now(); this.onSong(this.cur);
      } else if (!P.playing) { P.playing = true; P.t = Date.now(); }
      return none;
    }
    if (path === '/me/player/pause') { P.pos = this.heard(); P.playing = false; return none; }
    if (path === '/me/player/next') { this.roll(); this.step(1); return none; }
    if (path === '/me/player/previous') { this.roll(); this.step(-1); return none; }
    if (path === '/me/player/seek') { P.pos = +q.get('position_ms'); P.t = Date.now(); this.onSeek?.(); return none; }
    if (path === '/me/player/shuffle') { P.shuffle = q.get('state') === 'true'; const rest = P.list.slice(P.at + 1); P.list = [...P.list.slice(0, P.at + 1), ...(P.shuffle ? shuffled(rest) : rest.sort((a, b) => a - b))]; return none; }
    if (path === '/me/player/repeat') { P.repeat = q.get('state'); return none; }
    if (path === '/me/player/volume') return none;
    if (path === '/me/player/recently-played') return ok({ items: [0, 4, 8, 20].map(n => ({ track: this.song(n), played_at: new Date(Date.now() - n * 6e5).toISOString(), context: null })), next: null });
    if (path === '/me/playlists' && method === 'POST') { const x = id('pl', Object.keys(this.lists).length + 10); this.lists[x] = []; this.names[x] = body.name; return [201, this.pl(x)]; }
    if (path === '/me/playlists') return ok(page(Object.keys(this.lists).map(i => this.pl(i)), q));
    if ((m = path.match(/^\/playlists\/(\w+)(\/\w+)?$/)) && this.lists[m[1]]) {
      const L = this.lists[m[1]];
      if (!m[2]) return ok({ ...this.pl(m[1]), tracks: page(L.map(n => ({ track: this.song(n), item: this.song(n), added_at: '2024-01-01T00:00:00Z' })), q) });
      if (method === 'GET') return ok(page(L.map(n => ({ track: this.song(n), item: this.song(n), added_at: '2024-01-01T00:00:00Z' })), q));
      const us = (body?.uris || []).map(numOf);
      if (method === 'PUT' && body?.uris) this.lists[m[1]] = us; else if (method === 'POST') L.push(...us);
      return [201, { snapshot_id: 's2' }];
    }
    if (path === '/me/tracks' && method === 'GET') return ok(page([1, 5, 9, 21].map(n => ({ track: this.song(n), added_at: '2024-01-01T00:00:00Z' })), q));
    if (/contains$/.test(path)) return ok((q.get('ids') || q.get('uris') || '').split(',').map(() => false));
    if (/^\/me\/top\/tracks/.test(path)) return ok(page([0, 4, 8, 12, 20].map(n => this.song(n)), q));
    if (/^\/me\/top\/artists/.test(path)) return ok(page([0, 1, 2, 3, 4].map(artist), q));
    if (path === '/me/following') return ok({ artists: { items: [0, 1, 2].map(artist), total: 3, next: null, cursors: {} } });
    if (path === '/me/albums') return ok(page([0, 1, 2].map(n => ({ album: album(n), added_at: '2024-01-01T00:00:00Z' })), q));
    if (path === '/me/shows') return ok(page([{ show: this.show() }], q));
    if ((m = path.match(/^\/albums\/al(\d+)x*(\/tracks)?$/))) { const t = page([0, 1, 2, 3].map(i => this.song(m[1] * 4 + i)), q); return ok(m[2] ? t : { ...album(+m[1]), tracks: t, copyrights: [] }); }
    if ((m = path.match(/^\/artists\/ar(\d+)x*(\/[\w-]+)?$/))) return ok(!m[2] ? artist(+m[1]) : m[2] === '/albums' ? page([album(+m[1] >> 2)], q) : m[2] === '/top-tracks' ? { tracks: [this.song(+m[1])] } : { artists: [] });
    if (path === '/tracks') return ok({ tracks: (q.get('ids') || '').split(',').map(x => this.song(numOf(x) || 0)) });
    if ((m = path.match(/^\/tracks\/tr(\d+)x/))) return ok(this.song(+m[1]));
    if (path === '/search') return ok({ tracks: page([0, 4, 8, 20].map(n => this.song(n)), q), albums: page([album(0), album(1)], q), artists: page([artist(0), artist(1)], q), playlists: page([this.pl(id('pl', 1))], q), shows: page([this.show()], q), episodes: page([], q) });
    if (/^\/shows\/\w+\/episodes/.test(path)) return ok(page(this.show().episodes.items, q));
    if (/^\/shows\//.test(path)) return ok(this.show());
    if (path === '/episodes') return ok({ episodes: this.show().episodes.items });
    if (path === '/audio-features') return [403, { error: { message: 'Forbidden' } }];
    if (/^\/me\/(library|tracks|albums|shows|following)/.test(path)) return ok(null);
    this.unknown.add(`${method} ${path}`);
    return ok({ items: [], total: 0, next: null });
  }
  show() {
    const s = { id: id('sh', 1), name: 'Test Show', publisher: 'Testers', uri: 'spotify:show:' + id('sh', 1), type: 'show', images: [{ url: cover(5), width: 300 }], total_episodes: 2, description: 'A show' };
    s.episodes = { items: [1, 2].map(n => ({ id: id('ep', n), name: `Episode ${n}`, uri: 'spotify:episode:' + id('ep', n), type: 'episode', duration_ms: 1800000, release_date: '2026-12-0' + n, description: 'Talk', images: s.images, show: { ...s, episodes: undefined } })), total: 2, next: null };
    return s;
  }
}
module.exports = { Spotify, id, track, numOf };
