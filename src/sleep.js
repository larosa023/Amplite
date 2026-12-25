// Sleep timer: after a set time, or when the current song ends, the music fades out and pauses.
// The fade never touches your saved volume; the level goes back to normal once the music has stopped.
// ctx: { S, pos, pause, toast, level(f), onChange }; level(1) = your normal volume, level(0) = silent.
const FADE_MS = 20000, SONG_FADE_MS = 6000;
const SONG_TAIL_MS = 1200; // pausing goes through Spotify, so ask a moment before the song is over

export function makeSleep(ctx) {
  const { S } = ctx;
  let st = null, timer = 0, faded = false, lastLeft = Infinity, lastUri = '', shown = '', settling = false;
  const playing = () => !!S.now && !S.now.paused;

  function left() {
    if (!st) return Infinity;
    if (st.kind === 'time') return st.at - Date.now();
    return S.now?.duration ? S.now.duration - ctx.pos() - SONG_TAIL_MS : Infinity;
  }
  function label() {
    if (!st) return '';
    if (st.kind === 'song') return 'Song';
    const ms = Math.max(0, st.at - Date.now());
    return ms > 60000 ? Math.ceil(ms / 60000) + 'm' : Math.ceil(ms / 1000) + 's';
  }
  function changed() { const l = label(); if (l !== shown) { shown = l; ctx.onChange(l); } }
  function stopClock() { clearTimeout(timer); timer = 0; }
  function clear() { stopClock(); st = null; lastLeft = Infinity; lastUri = ''; if (faded) { faded = false; ctx.level(1); } changed(); }

  async function finish() {
    const song = st.kind === 'song';
    stopClock(); st = null; lastLeft = Infinity; lastUri = ''; changed();
    if (!playing()) { if (faded) { faded = false; ctx.level(1); } return; }
    if (faded) ctx.level(0);
    await ctx.pause();
    ctx.toast(song ? 'Song over. Sleep timer paused the music.' : 'Sleep timer paused the music. Good night.');
    settling = true;
    // Stay silent until the pause has really gone through, then put the volume back.
    const settle = async tries => {
      if (!settling) return;                              // you pressed play again, or set a new timer
      if (playing() && tries > 0) { await ctx.pause(); setTimeout(() => settle(tries - 1), 2000); return; }
      settling = false; faded = false; ctx.level(1);
    };
    setTimeout(() => settle(2), 2000);
  }

  function tick() {
    if (!st) return;
    const l = left(), uri = S.now?.uri || '', len = st.kind === 'song' ? SONG_FADE_MS : FADE_MS;
    // The song ended between two looks and the next one already started: that still counts as the end.
    const slipped = st.kind === 'song' && lastUri && uri && uri !== lastUri && lastLeft < 3000;
    if (slipped || (l <= 0 && (st.kind === 'time' || playing()))) { finish(); return; }
    lastLeft = l; if (uri) lastUri = uri;
    const fading = l < len && playing();
    if (fading) { faded = true; ctx.level(Math.max(0, l / len)); }
    else if (faded) { faded = false; ctx.level(1); }      // paused, or you jumped back in the song
    changed();
    timer = setTimeout(tick, fading ? 150 : Math.max(150, Math.min(1000, l - len)));
  }
  // You started playing something yourself: put the volume back right away.
  function awake() { if (!settling) return; settling = false; if (faded) { faded = false; ctx.level(1); } }
  function begin(next) { settling = false; const was = faded; stopClock(); st = next; lastLeft = Infinity; lastUri = ''; if (was) { faded = false; ctx.level(1); } tick(); }

  return {
    label,
    get on() { return !!st; },
    get kind() { return st?.kind || ''; },
    minutes(m) { m = Math.max(1, Math.min(600, Math.round(m))); begin({ kind: 'time', at: Date.now() + m * 60000, total: m * 60000 }); return m; },
    more(m) { if (st?.kind === 'time') begin({ kind: 'time', at: st.at + m * 60000, total: (st.total || st.at - Date.now()) + m * 60000 }); },
    // How much of a timed timer is left, for the line under the button.
    timing() { return st?.kind === 'time' ? { left: Math.max(0, st.at - Date.now()), total: st.total || 0 } : null; },
    song() { if (!S.now) return false; begin({ kind: 'song' }); return true; },
    off: clear, awake,
    _at(ms) { begin({ kind: 'time', at: Date.now() + ms }); }, // for tests
  };
}
