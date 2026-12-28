import { pop, stagger, copied, bump } from './motion.js';
// Listen together: you start a session and share its code (or an amplite://listen/… link); a friend
// with Amplite joins and hears the same song at the same moment. Each Amplite plays the music itself
// from Spotify; only the song and the spot in it go between you, through ntfy.sh (a free, open relay)
// on a channel named after the code. Nothing else of yours is sent, and the session ends when you stop.
const RELAY = 'https://ntfy.sh/';
const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => ALPHA[b % ALPHA.length]).join('');
const fmtCode = c => c.slice(0, 4) + '-' + c.slice(4);
const topic = c => 'amplite-lt-' + c.toLowerCase();
const cleanCode = s => String(s || '').toUpperCase().replace(/^AMPLITE:\/\/LISTEN\//, '').replace(/[^A-Z0-9]/g, '').slice(0, 12);

export function makeTogether(X) {
  const T = { role: null, code: '', es: null, beat: 0, last: null, friends: new Map(), lastSent: '', name: '', hostName: '', joinedAt: 0, applying: false };
  const me = () => X.S.me?.display_name || 'A friend';
  async function send(msg) {
    if (!T.code) return;
    try { await fetch(RELAY + topic(T.code), { method: 'POST', body: JSON.stringify({ v: 1, from: T.role, id: myId, name: me(), at: Date.now(), ...msg }) }); } catch {}
  }
  const myId = newCode();
  // What's playing here, for the people listening along.
  function state() {
    const n = X.S.now;
    return n?.uri ? { t: 'state', uri: n.uri, title: n.name, artist: (n.artists || []).map(a => a.name).join(', '), image: n.album?.image || '', pos: Math.round(X.pos()), paused: !!n.paused }
      : { t: 'state', uri: '', paused: true };
  }
  function changed() {
    if (T.role !== 'host') return;
    const s = state(), k = `${s.uri}|${s.paused}|${Math.round(s.pos / 4000)}`;
    // Sent when the song changes, it pauses or plays, or it jumps (a seek), not every second.
    const exp = T.lastState && !T.lastState.paused ? T.lastState.pos + (Date.now() - T.lastState.at) : T.lastState?.pos;
    const jumped = T.lastState && s.uri === T.lastState.uri && Math.abs((exp || 0) - s.pos) > 3000;
    if (T.lastState && s.uri === T.lastState.uri && s.paused === T.lastState.paused && !jumped) return;
    T.lastState = { ...s, at: Date.now() }; T.lastSent = k;
    send(s);
  }
  function listen() {
    T.es?.close();
    const es = new EventSource(RELAY + topic(T.code) + '/sse?since=' + (T.role === 'guest' ? '45s' : '1s'));
    T.es = es;
    es.onmessage = e => {
      let m; try { const d = JSON.parse(e.data); m = JSON.parse(d.message || '{}'); } catch { return; }
      if (!m || m.v !== 1 || m.id === myId) return;
      if (T.role === 'host') {
        if (m.from === 'guest' && (m.t === 'join' || m.t === 'here')) {
          const was = T.friends.has(m.id); T.friends.set(m.id, { name: String(m.name || 'A friend').slice(0, 40), at: Date.now() });
          if (!was) { X.toast(`${T.friends.get(m.id).name} is listening along`); T.lastState = null; changed(); }
          paint(); if (!was) render();
        } else if (m.from === 'guest' && m.t === 'bye') { T.friends.delete(m.id); paint(); render(); }
      } else if (T.role === 'guest' && m.from === 'host') {
        T.hostName = String(m.name || 'your friend').slice(0, 40);
        if (m.t === 'state') { T.pending = m; if (!T.applying) follow(); }
        if (m.t === 'end') { X.toast(`${T.hostName} ended the session`); stop(true); }
      }
    };
    es.onerror = () => { if (T.role && es.readyState === 2) setTimeout(() => { if (T.es === es && T.role) listen(); }, 4000); };
  }
  // A guest plays what the host plays, where the host is in it.
  async function follow() {
    const m = T.pending; T.pending = null;
    if (!m || T.applying || T.role !== 'guest') return;
    T.last = m;
    const want = m.paused ? m.pos : m.pos + Math.max(0, Date.now() - m.at);
    const n = X.S.now;
    T.applying = true;
    try {
      if (!m.uri) return;
      if (m.paused) { if (n && !n.paused && n.uri === m.uri) await X.pause(); else if (n?.uri !== m.uri) { await X.startPlayback({ uris: [m.uri], position_ms: Math.max(0, Math.round(want)) }); await X.pause(); } return; }
      if (n?.uri !== m.uri) await X.startPlayback({ uris: [m.uri], position_ms: Math.max(0, Math.round(want + 600)) });
      else {
        if (n.paused) await X.resume();
        if (Math.abs(X.pos() - want) > 2500) await X.seek(Math.round(want + 300));
      }
    } catch {} finally { setTimeout(() => { T.applying = false; if (T.pending) follow(); }, 1500); paint(); render(); }
  }
  function start() {
    stop(true);
    T.role = 'host'; T.code = newCode(); T.friends.clear(); T.lastState = null;
    listen(); setTimeout(() => changed(), 600);
    clearInterval(T.beat);
    // Every 20 s: where the song is now (late joiners and drift), and who's still here.
    T.beat = setInterval(() => {
      if (T.role !== 'host') return;
      for (const [id, f] of T.friends) if (Date.now() - f.at > 80000) T.friends.delete(id);
      T.lastState = null; changed(); paint();
    }, 20000);
    paint(); render();
  }
  function join(code) {
    code = cleanCode(code);
    if (code.length < 8) return X.toast('That code doesn’t look right. It has 8 letters and numbers.');
    stop(true);
    T.role = 'guest'; T.code = code; T.joinedAt = Date.now(); T.hostName = '';
    listen(); send({ t: 'join' });
    clearInterval(T.beat);
    T.beat = setInterval(() => { if (T.role === 'guest') send({ t: 'here' }); }, 30000);
    X.toast('Joining… the music starts once your friend’s Amplite answers.');
    setTimeout(() => { if (T.role === 'guest' && !T.last) X.toast('Nothing yet. Check the code, and that your friend’s session is still on.'); }, 15000);
    paint(); render();
  }
  function stop(quiet) {
    if (T.role) send({ t: T.role === 'host' ? 'end' : 'bye' });
    T.es?.close(); T.es = null; clearInterval(T.beat);
    const was = T.role; T.role = null; T.code = ''; T.last = null; T.friends.clear();
    paint(); if (!quiet && was) X.toast('You left Listen together');
    render();
  }
  // The pill in the player bar while a session is on.
  function paint() {
    const p = X.$('#togetherPill'); if (!p) return;
    const was = !p.classList.contains('hidden');
    p.classList.toggle('hidden', !T.role);
    if (!T.role) return;
    p.innerHTML = X.svg('together') + `<span>${T.role === 'host' ? (T.friends.size ? `${T.friends.size} listening` : 'Together') : `With ${X.esc(T.hostName || 'friend')}`}</span>`;
    if (!was) pop(p);
  }
  function render() {
    const m = document.getElementById('togetherBox'); if (!m) return;
    const { esc, svg } = X, link = 'amplite://listen/' + T.code;
    const body = m.querySelector('.lt-body');
    if (T.role === 'host') {
      body.innerHTML = `<div class="lt-live"><span class="lt-dot"></span>You’re hosting. Share this code:</div>
        <div class="lt-code" id="ltCode">${fmtCode(T.code)}</div>
        <div class="lt-acts"><button class="btn primary" id="ltCopy">${svg('share')} Copy invite</button><button class="btn ctl" id="ltStop">End the session</button></div>
        <p class="muted small-note">Your friend opens Amplite, picks <b>Listen together</b> in the account menu and types the code, or clicks <b>${esc(link)}</b>. They need Spotify Premium too. What you play, pause and skip happens for them as well.</p>
        <div class="lt-friends">${T.friends.size ? [...T.friends.values()].map(f => `<span class="lt-friend">${svg('user')}${esc(f.name)}</span>`).join('') : '<span class="muted">No one has joined yet.</span>'}</div>`;
      pop(body.querySelector('#ltCode'));
    } else if (T.role === 'guest') {
      const l = T.last;
      body.innerHTML = `<div class="lt-live"><span class="lt-dot"></span>${T.hostName ? `Listening along with ${esc(T.hostName)}` : 'Waiting for your friend’s Amplite…'}</div>
        ${l?.title ? `<div class="lt-now">${l.image ? `<img src="${esc(l.image)}" alt="">` : ''}<div><b>${esc(l.title)}</b><span>${esc(l.artist || '')}</span></div></div>` : ''}
        <div class="lt-acts"><button class="btn ctl" id="ltStop">Leave</button></div>
        <p class="muted small-note">The music follows your friend: songs, pauses and skips. Press Leave to go back to your own music.</p>`;
    } else {
      body.innerHTML = `<div class="lt-cards">
        <section class="lt-card"><h3>${svg('together')} Start a session</h3><p>Get a code to share. Friends who join hear what you play, at the same moment.</p><button class="btn primary" id="ltStart">Start</button></section>
        <section class="lt-card"><h3>${svg('user')} Join a friend</h3><p>Type the code your friend shared.</p><div class="lt-join"><input class="set-text" id="ltIn" placeholder="ABCD-1234" maxlength="14" autocomplete="off" spellcheck="false"><button class="btn primary" id="ltJoin">Join</button></div></section>
      </div><p class="muted small-note">Only the song and where you are in it go between you, through ntfy.sh, a free relay. Anyone with the code can listen in, and the code stops working when the session ends.</p>`;
      stagger(body.querySelectorAll('.lt-card'), { dy: 14, step: 70 });
    }
  }
  function open(code) {
    if (code) { if (T.role === 'guest' && cleanCode(code) === T.code) return showBox(); join(code); }
    showBox();
  }
  function showBox() {
    let m = document.getElementById('togetherBox');
    if (!m) {
      m = document.createElement('div'); m.className = 'modal'; m.id = 'togetherBox';
      m.innerHTML = `<div class="modal-card lt-card-box" role="dialog" aria-modal="true" aria-label="Listen together"><header class="modal-head"><h2>${X.svg('together')} Listen together</h2><button class="round-btn" data-lt-x title="Close">${X.svg('x')}</button></header><div class="lt-body"></div></div>`;
      document.body.append(m);
      const close = () => m.classList.add('hidden');
      m.addEventListener('click', e => {
        if (e.target === m || e.target.closest('[data-lt-x]')) return close();
        if (e.target.closest('#ltStart')) return start();
        if (e.target.closest('#ltStop')) return stop();
        if (e.target.closest('#ltJoin')) return join(m.querySelector('#ltIn').value);
        const cp = e.target.closest('#ltCopy');
        if (cp) { navigator.clipboard.writeText(`Listen with me on Amplite: open Listen together in the account menu and type ${fmtCode(T.code)}, or click amplite://listen/${T.code}`).then(() => copied(cp)); bump(m.querySelector('#ltCode')); }
      });
      m.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'ltIn') join(e.target.value); if (e.key === 'Escape') close(); });
    }
    m.classList.remove('hidden');
    m.querySelector('.modal-card')?.animate([{ transform: 'translateY(16px) scale(.98)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)' });
    render();
    setTimeout(() => m.querySelector('#ltIn')?.focus(), 50);
  }
  // When the guest picks their own music, they've left.
  function userPlayed() { if (T.role === 'guest' && !T.applying && Date.now() - T.joinedAt > 3000) { stop(true); X.toast('You left Listen together to play your own music'); } }
  addEventListener('beforeunload', () => { if (T.role) navigator.sendBeacon?.(RELAY + topic(T.code), JSON.stringify({ v: 1, from: T.role, id: myId, name: me(), at: Date.now(), t: T.role === 'host' ? 'end' : 'bye' })); });
  return { open, changed, stop, userPlayed, get role() { return T.role; } };
}
