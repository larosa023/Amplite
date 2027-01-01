import { videoReveal } from './motion.js';
// Music videos behind the full-screen view (Settings → General → Extra features). Loaded the first time
// the full-screen view opens with the switch on. The song's official video (found by the app from
// YouTube) plays muted behind the controls, in time with the music: it pauses, plays and jumps with the
// song, and is nudged back into step if it drifts. The video's player is removed as soon as the
// full-screen view closes, the song has no video, or you turn the video off, so it only costs memory
// while you can see it.
const YT = 'https://www.youtube-nocookie.com';
export function makeVideo(X) { // X: { S, pos, el (the full-screen view), CFG, setK, toast }
  const V = { box: null, frame: null, song: '', cands: [], i: 0, ready: false, shown: false, t: 0, lastFix: 0, seq: 0, timer: 0 };
  const btn = () => X.el.querySelector('#fsVidBtn');
  const cmd = (func, args = []) => { try { V.frame?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args, id: 1, channel: 'widget' }), YT); } catch {} };
  const at = () => Math.max(0, X.pos() / 1000);
  function unload() {
    clearTimeout(V.timer);
    V.ready = false; V.shown = false;
    X.el.classList.remove('has-video');
    if (V.box) { V.box.classList.remove('on'); V.box.hidden = true; }
    V.frame?.remove(); V.frame = null; // the player goes, and its memory with it
  }
  function load(i) {
    unload();
    const c = V.cands[i]; if (!c || !X.CFG.ui.fsVideo) return;
    V.i = i;
    if (!V.box) { V.box = document.createElement('div'); V.box.className = 'fs-video'; V.box.hidden = true; X.el.querySelector('.fs-shade').before(V.box); }
    const f = document.createElement('iframe');
    f.allow = 'autoplay; encrypted-media'; f.tabIndex = -1; f.setAttribute('aria-hidden', 'true'); f.title = 'Music video';
    f.src = `${YT}/embed/${c.id}?autoplay=1&mute=1&controls=0&disablekb=1&fs=0&iv_load_policy=3&modestbranding=1&playsinline=1&rel=0&enablejsapi=1&start=${Math.floor(at())}&origin=${encodeURIComponent(location.origin)}`;
    f.addEventListener('load', () => { if (V.frame !== f) return; f.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), YT); cmd('addEventListener', ['onStateChange']); cmd('addEventListener', ['onError']); });
    V.frame = f; V.box.append(f);
    // A video that never starts (blocked, removed, slow) is dropped for the next one.
    V.timer = setTimeout(() => { if (V.frame === f && !V.shown) load(V.i + 1); }, 12000);
  }
  function show() {
    if (V.shown || !V.box) return;
    V.shown = true; clearTimeout(V.timer);
    V.box.hidden = false; V.box.classList.add('on'); X.el.classList.add('has-video');
    videoReveal(V.box);
    sync(true);
  }
  // Keeps the video with the music.
  function sync(force) {
    if (!V.ready) return;
    const n = X.S.now;
    if (!n || n.paused || document.hidden) cmd('pauseVideo'); else cmd('playVideo');
    if (force) cmd('seekTo', [at(), true]);
  }
  function onMsg(e) {
    if (e.origin !== YT || e.source !== V.frame?.contentWindow) return;
    let m; try { m = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch { return; }
    if (m.event === 'onReady' || m.event === 'initialDelivery') { if (!V.ready) { V.ready = true; cmd('mute'); sync(true); } }
    if (m.event === 'onError') return load(V.i + 1); // this video can't be played here: try the next one
    const st = m.event === 'onStateChange' ? m.info : m.info?.playerState;
    if (st === 1) { V.ready = true; show(); }
    const ct = m.info?.currentTime;
    if (typeof ct === 'number' && V.shown && !X.S.now?.paused && Date.now() - V.lastFix > 4000 && Math.abs(ct - at()) > 1.2) { V.lastFix = Date.now(); cmd('seekTo', [at(), true]); }
  }
  const onVis = () => sync(false);
  addEventListener('message', onMsg);
  document.addEventListener('visibilitychange', onVis);
  return {
    // A new song in the full-screen view: look for its video.
    async track(n) {
      const key = n?.id || '';
      if (key === V.song) return;
      V.song = key; V.cands = []; unload();
      const b = btn(); if (b) b.hidden = true;
      if (!n || n.episode || /^spotify:episode:/.test(n.uri || '') || !n.name) return;
      const my = ++V.seq;
      const r = await window.amplite.extras('video', { title: n.name, artist: (n.artists || []).map(a => a.name).join(', '), duration: n.duration || 0 }).catch(() => null);
      if (my !== V.seq || V.song !== key) return;
      V.cands = r?.ok ? r.videos || [] : [];
      if (!V.cands.length) return;
      if (b) { b.hidden = false; b.classList.toggle('on', !!X.CFG.ui.fsVideo); }
      if (X.CFG.ui.fsVideo) load(0);
    },
    state() { sync(false); },
    seek() { if (V.ready) cmd('seekTo', [at(), true]); },
    // The video button in the full-screen view: video or cover.
    toggle() {
      const on = !X.CFG.ui.fsVideo; X.setK('ui.fsVideo', on);
      btn()?.classList.toggle('on', on);
      if (on) load(0); else unload();
    },
    close() { V.seq++; V.song = ''; V.cands = []; unload(); V.box?.remove(); V.box = null; },
    destroy() { this.close(); removeEventListener('message', onMsg); document.removeEventListener('visibilitychange', onVis); },
  };
}
