import { glassDrop } from './glassdrop.js';
import * as PLUS from './plus.js';
import * as BEAT from './beat.js';
import { navArrive, strikeOut, stagger, pop, bellRing, followFill, heartFly, menuGrow, rowShine, shuffleCross, skipSlide, tileFlip, ampDock, BARS, calm, binDrop, dropIn, flapFlip, keyLight, seekBubble, skinFlicker, vizSwitch, volRing, bump, cascade, flipRows, folderOpen, moonSet, panelSlide, sleepCount, tuck, copied, coverSpot, doneCheck, drain, dropCover, eqRise, eqShape, fillIn, flipIn, handoff, headliner, heading, heart, initRipple, letGo, pinSlide, unfold, initScrollNames, initTilt, joinPlaylist, landCover, leave, pageIn, pill, pinPop, playPause, queueDrop, radioRings, reconnect, rememberCover, reorder, repeatSpin, riseFull, rollIn, shake, sing, sinkFull, slideArt, wordTimes, speaker, undoRing, wash, wipe } from './motion.js';
import { LOOKS, lookById, fontsUrl, lookStats, paintNp, paintTick, paintQueue, paintCarousel, homeHero, wallAlbums, dayInfo } from './looks.js';
// Amplite — a lightweight Spotify player
// Pure ES modules, no build step. Auth uses PKCE, so only the public Client ID lives here.

// The built-in Spotify app. Anyone can use their own instead (login screen → "Use your own Spotify app"),
// so they don't have to be added to this app's 5-user list.
const DEFAULT_CLIENT_ID = '8d242b5e87d1482ea0ce0978b9d2cf83';
const clientId = () => store.get('clientId') || DEFAULT_CLIENT_ID;
const ownClientId = () => !!store.get('clientId');
const IS_APP = !!window.amplite; // running inside the Amplite desktop app
const HOME_URI = location.origin + location.pathname.replace(/(index\.html|callback)$/, '');
// Desktop app: Spotify's recommended loopback form, e.g. http://127.0.0.1:43821/callback
const REDIRECT_URI = window.amplite ? location.origin + '/callback' : HOME_URI;
const SCOPES = [
  'streaming', 'user-read-email', 'user-read-private',
  'user-read-playback-state', 'user-modify-playback-state', 'user-read-currently-playing',
  'user-library-read', 'user-library-modify',
  'playlist-read-private', 'playlist-read-collaborative',
  'playlist-modify-public', 'playlist-modify-private',
  'user-top-read', 'user-read-recently-played',
  'user-follow-read', 'user-follow-modify', 'ugc-image-upload',
  'user-read-playback-position', // where you stopped in a podcast episode (Podcasts, when switched on)
].join(' ');

const THEMES = [
  ['midnight', 'Midnight'], ['spotify', 'Spotify'], ['classic', 'Classic Amp'], ['nord', 'Nord'],
  ['dracula', 'Dracula'], ['sakura', 'Sakura'], ['ocean', 'Ocean'], ['paper', 'Paper'],
  ['amoled', 'AMOLED Black'], ['amoled-red', 'AMOLED Red'], ['amoled-pink', 'AMOLED Pink'], ['catppuccin', 'Catppuccin'], ['tokyo', 'Tokyo Night'],
  ['rosepine', 'Rosé Pine'], ['gruvbox', 'Gruvbox'], ['solarized', 'Solarized'], ['monokai', 'Monokai'],
  ['forest', 'Forest'], ['sunset', 'Sunset'], ['snow', 'Snow (light)'],
  ['synthwave', 'Neon Drive'],
];

/* ---------------- helpers ---------------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const sleep = ms => new Promise(r => setTimeout(r, ms));
// Theme colors are registered CSS properties, so the browser hands them back as rgb(); most consumers want #rrggbb.
const cssHex = v => { v = String(v || '').trim(); const m = /^rgba?\((\d+)[ ,]+(\d+)[ ,]+(\d+)/i.exec(v); return m ? '#' + m.slice(1, 4).map(n => (+n).toString(16).padStart(2, '0')).join('') : v; };
const themeColor = k => cssHex(getComputedStyle(document.documentElement).getPropertyValue('--' + k));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const stripHtml = s => s ? new DOMParser().parseFromString(s, 'text/html').body.textContent : '';
const fmt = (ms, pad) => {
  const s = Math.max(0, Math.floor((ms || 0) / 1000)), m = Math.floor(s / 60), r = String(s % 60).padStart(2, '0');
  return `${pad ? String(m).padStart(2, '0') : m}:${r}`;
};
const img = (arr, min = 300) => {
  if (!arr?.length) return '';
  const ok = arr.filter(i => !i.width || i.width >= min);
  return (ok[ok.length - 1] || arr[0]).url;
};
const store = {
  get(k, d = null) { try { const v = localStorage.getItem('amplite:' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('amplite:' + k, JSON.stringify(v)); } catch {} },
  del(k) { try { localStorage.removeItem('amplite:' + k); } catch {} },
};

/* ---------------- settings ---------------- */
const AMP_DEFAULTS = {
  skin: 'theme', colors: { frame: '#2c2c38', frameHi: '#55556a', lcd: '#000000', text: '#00e800', lo: '#00c000', mid: '#e8e800', hi: '#ff2a00', btn: '#d8d8e0', label: '#9a9aa8' },
  scale: 1.1, width: 'normal', corners: 'soft', font: 'mono', glow: true,
  viz: 'bars', bars: 19, fps: 30,
  art: false, title: true, marquee: true, meta: true, vol: true, seek: true, controls: true, toggles: true,
  scroll: 'normal', time: 'elapsed', opacity: 100, onTop: true, snap: true, corner: 'none', eqOpen: false, plOpen: false, lyricLine: false,
};
const EQ_DEFAULTS = { enabled: false, preamp: 0, auto: true, preset: 'flat', gains: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] };
const DEFAULTS = { ui: { sideMin: false, lite: false, accent: '', closeToTray: true, startup: 'off', hwAccel: true, taskbar: false, podcasts: false, videos: false, fsVideo: true, discord: false, discordAppId: '', smartShuffle: true, radio: true, remote: false, deskLyrics: false, dlLocked: false, dlSize: 'm', dlLook: 'shadow', dlNext: true, lyrLate: 0, dlKaraoke: true, wavy: true, barStyle: 'wave', tilt: true, pageMove: true, fsViz: 'off', private: false, transOn: false, transTo: '', concerts: null, radar: true }, eq: EQ_DEFAULTS, amp: AMP_DEFAULTS, audio: { bitrate: 320, normalise: false, source: 'auto', hideSpotify: true, fade: 0, fadeAlbum: true, device: '', dj: false, djLen: 'normal' } };
const BAR_STYLES = [['wave', 'Wave'], ['classic', 'Classic'], ['pill', 'Pill'], ['rail', 'Rail'], ['thin', 'Thin'], ['knob', 'Knob'], ['bars', 'Bars'], ['segments', 'Blocks'], ['dots', 'Dots'], ['dashes', 'Dashes'], ['gradient', 'Gradient'], ['neon', 'Neon'], ['glow', 'Glow'], ['shimmer', 'Shimmer'], ['flow', 'Flow']]; // progress bar styles, Settings → General → Motion
const clone = o => JSON.parse(JSON.stringify(o));
const CFG = (() => {
  const saved = store.get('cfg', {}) || {}, c = clone(DEFAULTS);
  for (const k of Object.keys(c)) Object.assign(c[k], saved[k] || {});
  c.amp.colors = { ...AMP_DEFAULTS.colors, ...(saved.amp?.colors || {}) };
  c.eq.gains = Array.isArray(saved.eq?.gains) && saved.eq.gains.length === 10 ? saved.eq.gains : [...EQ_DEFAULTS.gains];
  // 1.48: the taskbar buttons, podcasts and music videos are extras you switch on yourself. The taskbar
  // buttons used to be on for everyone, so they're turned off once, with the update.
  if (!store.get('optIn148')) { c.ui.taskbar = false; c.ui.podcasts = false; c.ui.videos = false; store.set('optIn148', 1); store.set('cfg', c); }
  return c;
})();
const getK = k => k.split('.').reduce((o, p) => o?.[p], CFG);
function setK(k, v) {
  const parts = k.split('.'), last = parts.pop();
  parts.reduce((o, p) => o[p], CFG)[last] = v;
  store.set('cfg', CFG);
  if (k === 'amp.lyricLine') syncLyricsForTrack();
  if (k === 'amp.corner') setTimeout(() => fitAmp(true), 0);
  if (k.startsWith('eq.')) applyEq();
  else if (k.startsWith('amp.')) applyAmp();
  else if (k.startsWith('ui.')) applyUI();
  else if (/^audio\.(fade|device|dj)/.test(k)) { PLUS.applyAudioPlus(); if (D.tab === 'queue') renderQueue(); }
  else if (k.startsWith('audio.')) applyAudio();
  if (k === 'ui.private') PLUS.applyPrivate(true);
  if (k === 'ui.videos') { if (!v) { FS.video?.destroy(); FS.video = null; $('#fsVidBtn')?.setAttribute('hidden', ''); } else if (FS.open) fsVideo(); }
  if (k === 'ui.transOn' || k === 'ui.transTo') { TRANS.cache = null; if (D.tab === 'lyrics') renderLyrics(); }
  syncControls();
}

const ICONS = {
  star: '<path d="M12 3.3l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.7l-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z"/>',
  ban: '<circle cx="12" cy="12" r="8.5"/><path d="M6 6l12 12"/>',
  output: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3.5" y="14" width="4" height="6" rx="1.5"/><rect x="16.5" y="14" width="4" height="6" rx="1.5"/>',
  globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.4 2.5 3.5 5.3 3.5 8.5s-1.1 6-3.5 8.5c-2.4-2.5-3.5-5.3-3.5-8.5s1.1-6 3.5-8.5z"/>',
  podcast: '<circle cx="12" cy="10" r="2.6"/><path d="M12 12.6V21M7.6 14.8a6.2 6.2 0 1 1 8.8 0M4.9 17.4a10 10 0 1 1 14.2 0"/>',
  video: '<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M10.2 9.3v5.4l4.6-2.7z"/>',
  sample: '<path d="M4 7h7a3 3 0 0 1 3 3v4a3 3 0 0 0 3 3h3M17 14l3 3-3 3"/><circle cx="4" cy="7" r="1.6"/>',
  tempo: '<path d="M9 3.5h6l3.5 17h-13z"/><path d="M12 15l4.5-8"/>',
  setlist: '<path d="M6 3.5h9l3 3v14H6z"/><path d="M9 9h6M9 12.5h6M9 16h3.5"/>',
  backlog: '<rect x="3.5" y="8" width="12" height="12" rx="1.5"/><path d="M7 5h10.5a1.5 1.5 0 0 1 1.5 1.5V17M10 2.5h9.5A1.5 1.5 0 0 1 21 4v10"/><circle cx="9.5" cy="14" r="2"/>',
  eyeoff: '<path d="M3 3l18 18M10.6 6.1A9.7 9.7 0 0 1 12 6c5 0 8.5 4.5 9.5 6a16 16 0 0 1-3 3.4M6.6 6.6A16 16 0 0 0 2.5 12c1 1.5 4.5 6 9.5 6 1.6 0 3-.4 4.3-1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  together: '<circle cx="8.5" cy="9" r="3.2"/><circle cx="16.5" cy="10" r="2.6"/><path d="M3 19c.6-3 2.8-4.6 5.5-4.6S13.4 16 14 19M14.6 14.6c2.6-.4 5.6.7 6.4 4.4"/>',
  import: '<path d="M12 3.5v11M7.5 10l4.5 4.5 4.5-4.5M4.5 16.5v2a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-2"/>',
  ticket: '<path d="M3.5 8a2 2 0 0 0 0 4 2 2 0 0 1 0 4v1.5h17V16a2 2 0 0 1 0-4 2 2 0 0 0 0-4V6.5h-17z"/><path d="M14 6.5v11" stroke-dasharray="2 2"/>',
  history: '<path d="M3.5 12a8.5 8.5 0 1 0 2.5-6"/><path d="M3.5 4.5V9H8M12 7.5V12l3 2"/>',
  wand: '<path d="M4 20L15.5 8.5M14 4v3M19.5 9.5h-3M18 5.5l-2 2M17 13.5v2M9.5 4.5H11"/>',
  play: ['M8 5.5v13l11-6.5z'], pause: ['M6.5 5h4v14h-4zM13.5 5h4v14h-4z'],
  next: ['M5 6l9 6-9 6zM16 6h2.5v12H16z'], prev: ['M19 6l-9 6 9 6zM5.5 6H8v12H5.5z'], stop: ['M6 6h12v12H6z'],
  shuffle: '<g class="sa"><path d="M16 3h5v5M4 20 21 3"/></g><g class="sb"><path d="M21 16v5h-5M15 15l6 6M4 4l5 5"/></g>',
  radio: '<circle cx="12" cy="12" r="2"/><path d="M8.5 8.5a5 5 0 0 0 0 7M15.5 8.5a5 5 0 0 1 0 7M5.6 5.6a9 9 0 0 0 0 12.8M18.4 5.6a9 9 0 0 1 0 12.8"/>',
  repeat: '<path d="m17 1 4 4-4 4"/><path d="M3 11V9a4 4 0 0 1 4-4h14M7 23l-4-4 4-4"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>',
  home: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
  search: '<circle cx="11" cy="11" r="7.5"/><path d="m21 21-4.35-4.35"/>',
  heart: '<path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78L12 21.23l8.84-8.84a5.5 5.5 0 0 0 0-7.78z"/>',
  volume: '<path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07M19.07 4.93a10 10 0 0 1 0 14.14"/>',
  mute: '<path d="M11 5 6 9H2v6h4l5 4z"/><path d="m23 9-6 6M17 9l6 6"/>',
  palette: '<circle cx="13.5" cy="6.5" r="1.2"/><circle cx="17.5" cy="10.5" r="1.2"/><circle cx="8.5" cy="7.5" r="1.2"/><circle cx="6.5" cy="12.5" r="1.2"/><path d="M12 2a10 10 0 0 0 0 20c1.1 0 2-.9 2-2 0-.5-.2-1-.5-1.3-.3-.4-.5-.8-.5-1.3 0-1.1.9-2 2-2h2.4A5.6 5.6 0 0 0 22 9.8C22 5.5 17.5 2 12 2z"/>',
  amp: '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 14v-2M9 14v-4M12 14v-3M15 14v-5"/><circle cx="18.5" cy="12" r="1"/>',
  left: '<path d="m15 18-6-6 6-6"/>', right: '<path d="m9 18 6-6-6-6"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  popout: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14 21 3"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  sidebar: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16M15 10l-2 2 2 2"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-2.64-6.36L21 8"/><path d="M21 3v5h-5"/>',
  pin: '<path d="M12 17v5M9 3h6l-1 6 4 4H6l4-4z"/>',
  mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4"/>',
  queue: '<path d="M3 6h13M3 12h13M3 18h9M17 15v6l5-3z"/>',
  disc: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', playlists: '<path d="M3 6h13M3 11h13M3 16h8"/><path d="M20 6v10.5"/><circle cx="17.5" cy="16.5" r="2.5"/>', chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>', info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>', library: '<path d="M4 4v16M9 4v16"/><path d="m14 4.5 5 15"/>', sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>', phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18h2"/>', tools: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>', share: '<path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>', edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>', minus: '<circle cx="12" cy="12" r="9"/><path d="M8 12h8"/>',
  target: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>', moon: '<path d="M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a7 7 0 0 0 11 11z"/>', check: '<path d="m5 12.5 4.5 4.5L19 7"/>', folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>', folderadd: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M12 10.5v5M9.5 13h5"/>', listadd: '<path d="M3 6h12M3 12h12M3 18h7M18 13v8M14 17h8"/>',
};
const svg = n => {
  const v = ICONS[n];
  return Array.isArray(v)
    ? `<svg class="ic fill" viewBox="0 0 24 24" aria-hidden="true"><path d="${v[0]}"/></svg>`
    : `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${v}</svg>`;
};
const setIcon = (el, n) => {
  if (el.dataset.cur === n) return;
  // Play/pause and the speaker change shape instead of swapping pictures.
  const pp = n === 'play' || n === 'pause', spk = n === 'mute' || n === 'volume';
  if (pp || spk) {
    const on = n === 'pause' || n === 'mute', ic = el.querySelector(pp ? '.pp' : '.spk'); el.dataset.cur = n;
    if (ic) ic.classList.toggle('on', on); else { el.querySelector('svg')?.remove(); el.insertAdjacentHTML('afterbegin', pp ? playPause(on) : speaker(on)); }
    return;
  }
  el.dataset.cur = n; el.querySelector('svg')?.remove(); el.insertAdjacentHTML('afterbegin', svg(n));
};
const LOGO = `<svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="9" fill="var(--accent)"/><g fill="var(--on-accent)"><rect x="7.5" y="14" width="3.2" height="10" rx="1.6"/><rect x="14.4" y="8" width="3.2" height="16" rx="1.6"/><rect x="21.3" y="11" width="3.2" height="13" rx="1.6"/></g></svg>`;

let toastT;
// toast('Saved') or toast('Removed', { label: 'Undo', run: fn }) for a clickable action (or a list of them).
function toast(msg, action, ms) {
  const t = $('#toast'); t.textContent = msg;
  const acts = action ? [].concat(action) : [];
  for (const a of acts) {
    const b = document.createElement('button'); b.className = 'toast-btn'; b.textContent = a.label;
    b.onclick = e => { e.stopPropagation(); t.classList.remove('show'); a.run(); };
    t.append(b);
  }
  t.classList.toggle('has-action', acts.length > 0); t.classList.add('show');
  const life = ms || (acts.length ? 7000 : 3600); if (acts.length) undoRing(t, life);
  if (/^(Saved|Created|Added|Backup saved)\b/.test(msg)) doneCheck(t);
  if (/^Backup saved\b/.test(msg)) tuck(t);
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), life);
}

/* ---------------- auth (PKCE) ---------------- */
const b64url = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function login() {
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(64)));
  const challenge = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
  store.set('verifier', verifier);
  location.href = 'https://accounts.spotify.com/authorize?' + new URLSearchParams({
    client_id: clientId(), response_type: 'code', redirect_uri: REDIRECT_URI,
    scope: SCOPES, code_challenge_method: 'S256', code_challenge: challenge,
  });
}

async function tokenRequest(params) {
  const r = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: clientId(), ...params }),
  });
  const t = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(t.error_description || `Spotify login failed (${r.status})`), { status: r.status, signedOut: r.status === 400 || r.status === 401 });
  const prev = store.get('token') || {};
  const tok = { access_token: t.access_token, refresh_token: t.refresh_token || prev.refresh_token, expires_at: Date.now() + (t.expires_in - 60) * 1000, scope: t.scope || prev.scope || '' };
  store.set('token', tok);
  return tok;
}

async function handleCallback() {
  const q = new URLSearchParams(location.search);
  if (!q.has('code') && !q.has('error')) return;
  history.replaceState(null, '', HOME_URI);
  if (q.get('error')) throw new Error(q.get('error') === 'access_denied' ? 'Login was cancelled.' : q.get('error'));
  const verifier = store.get('verifier');
  if (!verifier) throw new Error('Login session expired — try again.');
  await tokenRequest({ grant_type: 'authorization_code', code: q.get('code'), redirect_uri: REDIRECT_URI, code_verifier: verifier });
  store.del('verifier');
}

let refreshing = null;
async function getToken() {
  const t = store.get('token');
  if (!t) throw new Error('Not logged in');
  if (Date.now() < t.expires_at) return t.access_token;
  refreshing ??= tokenRequest({ grant_type: 'refresh_token', refresh_token: t.refresh_token }).finally(() => { refreshing = null; });
  return (await refreshing).access_token;
}

function logout() {
  store.del('token');
  try { Object.keys(localStorage).filter(k => k.startsWith('amplite:swr:')).forEach(k => localStorage.removeItem(k)); } catch {}
  try { S.player?.disconnect(); } catch {}
  location.href = HOME_URI;
}

/* ---------------- Web API ---------------- */
const apiCache = new Map(); // url -> { t, data }  (GET responses, 2 min)
const cacheable = (method, url) => method === 'GET' && !/\/me\/player(?!\/recently-played)|\/contains/.test(url);
// Stale-while-revalidate across launches for the data the first screen needs, so Amplite opens instantly.
const SWR = /\/v1\/me(\?|$)|\/v1\/me\/playlists|\/v1\/me\/player\/recently-played|\/v1\/me\/top\/tracks/;
const swrGet = url => { const v = store.get('swr:' + url); return v && Date.now() - v.t < 7 * 864e5 ? v.data : null; };
const swrListeners = [];
function swrRefresh(url, path, opts) {
  const old = JSON.stringify(swrGet(url));
  api(path, { ...opts, fresh: true }).then(data => {
    if (old !== JSON.stringify(data)) swrListeners.forEach(f => f(url, data));
  }).catch(() => {});
}
const purgeCache = re => { for (const k of apiCache.keys()) if (re.test(k)) apiCache.delete(k); };
// Replies older than two minutes are never used again (except a few kept for a quick start), so let them go.
setInterval(() => { const now = Date.now(); for (const [k, v] of apiCache) if (now - v.t > 120000 && !SWR.test(k)) apiCache.delete(k); }, 60000);
// Spotify rate limit. A 429 says how long to back off; nothing in Amplite waits that out any more.
// Background lookups (suggestions, stats) are spaced out, and stop entirely while Spotify says to.
const RL = { until: 0, chain: Promise.resolve(), told: 0, errors: [] };
const rateLimited = () => Date.now() < RL.until;
function noteApiError(status, url) { RL.errors.push(`${new Date().toLocaleTimeString()} ${status} ${url.replace('https://api.spotify.com/v1', '').split('?')[0]}`); if (RL.errors.length > 25) RL.errors.shift(); }
function bgSlot() { const p = RL.chain.then(() => sleep(180)); RL.chain = p.catch(() => {}); return p; }
async function api(path, { method = 'GET', body, raw, query, fresh = false, bg = false } = {}, retry = true) {
  let url = path.startsWith('http') ? path : 'https://api.spotify.com/v1' + path;
  if (query) url += (url.includes('?') ? '&' : '?') + new URLSearchParams(query);
  if (cacheable(method, url) && !fresh) {
    const hit = apiCache.get(url);
    if (hit && Date.now() - hit.t < 120000) return hit.data;
    if (SWR.test(url)) {
      const stale = swrGet(url);
      if (stale) { apiCache.set(url, { t: Date.now(), data: stale }); swrRefresh(url, path, { method, body, query }); return stale; }
    }
  }
  if (bg) {
    if (rateLimited()) { const e = new Error('Spotify asked Amplite to slow down'); e.status = 429; throw e; }
    await bgSlot();
  }
  // The same GET asked for twice at once (hover prefetch, then the click) goes out once.
  const share = cacheable(method, url) && !raw && !body;
  if (share && API_FLIGHT.has(url)) return API_FLIGHT.get(url);
  const go = apiFetch(url, path, { method, body, raw, query, fresh, bg }, retry);
  if (share) { API_FLIGHT.set(url, go); go.finally(() => { if (API_FLIGHT.get(url) === go) API_FLIGHT.delete(url); }).catch(() => {}); }
  return go;
}
const API_FLIGHT = new Map();
async function apiFetch(url, path, { method, body, raw, query, fresh, bg }, retry) {
  const token = await getToken();
  // A request Spotify never answers would leave a page loading forever: give up after a while,
  // and try a read once more (a stalled connection usually works on the second try).
  let r;
  try {
    r = await fetch(url, {
      method,
      headers: { Authorization: 'Bearer ' + token, ...(raw ? { 'Content-Type': raw.type } : body ? { 'Content-Type': 'application/json' } : {}) },
      body: raw ? raw.data : body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(method === 'GET' ? 10000 : 45000),
    });
  } catch (err) {
    if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
      noteApiError('timeout', url);
      if (method === 'GET' && retry) return apiFetch(url, path, { method, body, raw, query, fresh, bg }, false);
      const e = new Error('Spotify didn’t answer in time. Check your connection and try again.'); e.status = 0; e.timeout = true; throw e;
    }
    throw err;
  }
  if (r.status === 401 && retry) {
    const t = store.get('token'); if (t) { t.expires_at = 0; store.set('token', t); }
    return apiFetch(url, path, { method, body, raw, query, fresh, bg }, false);
  }
  if (r.status === 429) {
    // Spotify's Retry-After often isn't readable from the app, so back off on our own too:
    // 15 s, 30 s, 1 min … up to 10 min while the 429s keep coming.
    RL.strikes = (RL.strikes || 0) + 1;
    const own = Math.min(600, 15 * 2 ** (RL.strikes - 1)), told = +r.headers.get('Retry-After') || 0;
    const wait = Math.min(Math.max(told, own), 86400);
    RL.until = Math.max(RL.until, Date.now() + wait * 1000);
    noteApiError(429, url);
    if (retry && !bg && RL.strikes === 1) { await sleep(1500); return apiFetch(url, path, { method, body, raw, query, fresh, bg }, false); }
    if (RL.strikes >= 2 && Date.now() - RL.told > 10 * 60000) {
      RL.told = Date.now();
      toast(`Spotify is limiting Amplite for a few minutes. Song suggestions and stats lookups wait until then.`);
    }
    const e = new Error('Spotify asked Amplite to slow down'); e.status = 429; e.retryAfter = wait; throw e;
  }
  if (RL.strikes && Date.now() > RL.until) RL.strikes = 0; // calm again
  const text = await r.text();
  // Every track and album comes with a list of ~185 countries it's sold in. Amplite never uses it,
  // and it's most of the size of a playlist page, so it's dropped as the reply is read.
  let data = null; try { data = text ? JSON.parse(text, (k, v) => k === 'available_markets' ? undefined : v) : null; } catch {}
  if (!r.ok) {
    if (r.status >= 500 || r.status === 403) noteApiError(r.status, url);
    const e = new Error(data?.error?.message || `Spotify error ${r.status}`);
    e.status = r.status; e.reason = data?.error?.reason; throw e;
  }
  if (cacheable(method, url)) {
    apiCache.set(url, { t: Date.now(), data });
    if (apiCache.size > 120) { // keep memory flat over long sessions: drop expired, then oldest
      const now = Date.now();
      for (const [k, v] of apiCache) if (now - v.t > 120000) apiCache.delete(k);
      while (apiCache.size > 90) apiCache.delete(apiCache.keys().next().value);
    }
    if (SWR.test(url)) store.set('swr:' + url, { t: Date.now(), data });
  }
  return data;
}

// Fetch every page of a paged endpoint (a few pages in parallel).
// Every item of a paged list. onPart(part, total) gets each stretch as it arrives, so a page can show
// the first songs straight away. Very long lists slow down a little, to stay under Spotify's request limit.
async function pageAll(path, query = {}, max = 1500, opts = {}) {
  const { onPart, stop, ...o } = opts, limit = query.limit || 50, get = offset => api(path, { ...o, query: { ...query, limit, offset } });
  const first = await get(0), out = [...(first?.items || [])];
  const total = Math.min(first?.total ?? out.length, max);
  onPart?.(out.slice(), total);
  for (let at = limit; at < total;) {
    if (stop?.()) return out;
    const many = at < 2000 ? 4 : 2, pages = [], t0 = Date.now();
    for (let k = 0; k < many && at < total; k++, at += limit) pages.push(get(at));
    const part = (await Promise.all(pages)).flatMap(p => p?.items || []);
    out.push(...part); onPart?.(part, total);
    if (at >= 2000 && at < total) await sleep(Math.max(0, 250 - (Date.now() - t0)));
  }
  return out;
}
const MAX_SONGS = 10000; // Spotify's own limit for a playlist

function norm(t) {
  if (!t || !t.uri) return null;
  return {
    uri: t.uri, id: t.id, name: t.name || 'Unknown',
    artists: t.artists || (t.show ? [{ name: t.show.name }] : []),
    album: t.album ? { id: t.album.id, name: t.album.name, image: img(t.album.images, 64) } : { name: t.show?.name || '', image: img(t.images, 64) },
    duration: t.duration_ms || 0,
    playable: t.is_playable !== false && !t.is_local,
  };
}

/* ---------------- state ---------------- */
const S = {
  me: null, playlists: [], player: null, deviceId: null, activated: false,
  now: null, liked: false, likedUri: null,
  volume: store.get('volume', 0.6), lastVol: 0.6,
  cur: null, back: [], fwd: [], lists: [], hero: null,
  seeking: false, ampSeeking: false, ampRemain: false, ampMode: null, ampWin: null,
  vizGrad: null, vizPeak: null,
  engine: null, engineId: null, // bundled 320 kbps librespot engine (desktop app)
};
// Where audio comes from: the bundled engine, or the official Spotify app (fallback for
// accounts Spotify refuses to give engine decryption keys to).
const refusedKey = () => 'keyRefused:' + (S.me?.id || '');
const workedKey = () => 'engineWorked:' + (S.me?.id || '');
// A refusal is remembered for 3 days, then the built-in engine gets another try (it's the better
// player, and a refusal can be a false alarm). Old "true" flags from before this rule count as expired.
const REFUSAL_MS = 3 * 864e5;
const engineRefused = () => { const v = store.get(refusedKey(), 0); return typeof v === 'number' && Date.now() - v < REFUSAL_MS; };
// The in-app web player (Spotify's official Web Playback SDK + Widevine) only works once the
// app is castLabs VMP-signed; remember per app version whether Spotify rejected it.
const webKey = () => 'webBlocked:' + (S.appVersion || '?');
const webBlocked = () => !!store.get(webKey(), false);
const playMode = () => {
  if (!IS_APP) return 'web';
  const src = CFG.audio.source;
  if (src === 'app' || src === 'engine' || src === 'web') return src;
  if (!engineRefused()) return 'engine';
  return webBlocked() ? 'app' : 'web';
};
const useEngine = () => IS_APP && playMode() === 'engine' && S.engine && S.engine.state !== 'missing';
const useApp = () => IS_APP && playMode() === 'app';
const useWeb = () => IS_APP && playMode() === 'web';
// Is the main window really on screen? With background throttling off (needed for audio timing),
// Electron reports hidden/minimised windows as visible, so the main process tells us directly.
let winHidden = false;
const mainHidden = () => document.hidden || winHidden;
function onWinVisibility(visible) {
  const was = winHidden; winHidden = !visible;
  if (was && visible) { if (S.markDirty) markPlaying(); updatePlayerUI(); poll(); schedulePoll(); startViz(); }
  else if (!was && !visible) { schedulePoll(); trimSoon(4000); }
}
// Memory: Chromium keeps decoded covers and parsed pages you've left in its memory cache. When the
// window goes to the tray or the mini amp, or that cache has grown large while browsing, empty it.
// What's on screen stays as it is; anything needed again is reloaded from the disk cache.
const MEM = { t: 0, at: 0 };
function trimSoon(ms) {
  if (!window.ampliteMem) return;
  clearTimeout(MEM.t);
  MEM.t = setTimeout(() => {
    const go = () => { if (Date.now() - MEM.at < 15000) return; MEM.at = Date.now(); window.ampliteMem.trim(); };
    'requestIdleCallback' in window ? requestIdleCallback(go, { timeout: 3000 }) : go();
  }, ms);
}
function trimIfBig() { if (window.ampliteMem && !mainHidden() && window.ampliteMem.cached() > 16) trimSoon(1500); }
// While music plays and you're not clicking around, let go of covers and pages you've left every couple of minutes.
setInterval(() => { if (window.ampliteMem && Date.now() - (S.navAt || 0) > 60000 && window.ampliteMem.cached() > 8) trimSoon(0); }, 120000);
const pos = () => {
  const n = S.now; if (!n) return 0;
  return n.paused ? n.position : Math.min(n.duration, n.position + (performance.now() - n.ts));
};
// Amplite's own player says what is being heard right now. Spotify's answer comes over the network and counts
// music that is decoded but still waiting to be played, so it can be half a second off.
function heardAt() {
  const e = S.engPos, n = S.now;
  if (!e || !n || n.paused || n.source !== 'remote' || n.device !== S.engine?.name || performance.now() - e.ts > 15000) return;
  const at = e.ms + performance.now() - e.ts, off = Math.abs(at - pos());
  if (e.uri !== n.uri ? off > 2500 : off > 2500 && S.opt?.position != null && Date.now() < S.opt.until) return; // another song, or from before you skipped
  n.position = at; n.ts = performance.now();
}
// Where the lyrics are: the song, plus your own correction for speakers that play late (Bluetooth).
const lyrPos = () => pos() - (+CFG.ui.lyrLate || 0);
const LYR_LEAD = 120; // a line shows just before it is sung, so you can read it in time

/* ---------------- Web Playback SDK ---------------- */
function initSDK() {
  if (S.sdkStarted) return; S.sdkStarted = true;
  window.onSpotifyWebPlaybackSDKReady = () => {
    const p = new Spotify.Player({ name: IS_APP ? `Amplite Web (${S.appHost || 'PC'})` : 'Amplite', getOAuthToken: cb => getToken().then(cb), volume: S.volume });
    S.player = p;
    p.addListener('ready', ({ device_id }) => { S.deviceId = device_id; updatePlayerUI(); });
    p.addListener('not_ready', () => { S.deviceId = null; });
    p.addListener('player_state_changed', st => {
      if (!st) { if (S.now?.source === 'sdk') { S.now = null; updatePlayerUI(); } return; }
      const t = st.track_window.current_track;
      S.now = {
        source: 'sdk', device: 'Amplite', uri: t.uri, id: t.id, name: t.name,
        artists: t.artists.map(a => ({ name: a.name, id: a.uri?.split(':')[2] })),
        album: { name: t.album.name, id: t.album.uri?.split(':')[2], image: img(t.album.images, 300) },
        duration: st.duration, position: st.position, paused: st.paused,
        shuffle: st.shuffle, repeat: st.repeat_mode, ts: performance.now(), context: st.context?.uri || null,
      };
      if (S.now.context) noteContext(S.now.context);
      updatePlayerUI();
    });
    p.addListener('initialization_error', ({ message }) => { console.warn('SDK init:', message); webFail('init: ' + message); });
    p.addListener('authentication_error', ({ message }) => { console.warn('SDK auth:', message); webFail('auth: ' + message); });
    p.addListener('account_error', ({ message }) => { console.warn('SDK account:', message); webFail('account: ' + message); });
    p.addListener('playback_error', ({ message }) => {
      console.warn('Playback:', message);
      S.webErrors = (S.webErrors || 0) + 1;
      if (S.webErrors >= 2 || /license|drm|eme|widevine|key|decrypt/i.test(message || '')) webFail('playback: ' + message);
      else if (!IS_APP && !S.drmWarned) { S.drmWarned = true; toast('Spotify blocked in-app playback here — open the Spotify app and Amplite will control it.'); }
    });
    p.connect();
  };
  const s = document.createElement('script');
  s.src = 'https://sdk.scdn.co/spotify-player.js';
  // In the app, Widevine finishes setting up in the background after launch; wait for it first.
  if (IS_APP && window.amplite.drmReady) window.amplite.drmReady().catch(() => false).then(() => document.head.append(s));
  else document.head.append(s);
}

function activate() {
  if (S.player && !S.activated) { S.activated = true; try { S.player.activateElement(); } catch {} }
}

// Poll /me/player so Amplite also works as a remote for your phone / desktop app.
// Every user action bumps this; a status check that started before the action is thrown away,
// and for a moment afterwards what the user just did wins over Spotify's (slightly laggy) report.
function acted(opt = {}) { S.actSeq = (S.actSeq || 0) + 1; S.actAt = Date.now(); S.opt = { ...opt, until: Date.now() + 1500 }; }
async function poll() {
  const seq = S.actSeq || 0, mine = S.pollIssued = (S.pollIssued || 0) + 1;
  try {
    const d = await api('/me/player', { query: { additional_types: 'episode' } });
    S.pollFails = 0; S.pollOkAt = Date.now();
    if ((S.actSeq || 0) !== seq) return; // stale: the user did something while this was in flight
    if (mine < (S.pollApplied || 0)) return; // an older check finished after a newer one
    S.pollApplied = mine;
    if (!d || !d.item) {
      if (S.now?.source === 'remote') { S.now = null; showSaved(); updatePlayerUI(); }
      else if (!S.now || (S.now.source === 'saved' && !S.now.paused && Date.now() - (S.savedAt || 0) > 15000)) { S.now = null; if (showSaved()) updatePlayerUI(); }
      if (dropped()) recoverPlayback();
      return;
    }
    if (S.deviceId && d.device?.id === S.deviceId) return; // the SDK keeps us in sync
    const t = d.item;
    S.now = {
      source: 'remote', device: d.device?.name || 'another device', deviceId: d.device?.id || null, uri: t.uri, id: t.id, name: t.name,
      artists: t.artists ? t.artists.map(a => ({ name: a.name, id: a.id })) : t.show ? [{ name: t.show.name, id: null }] : [],
      album: { name: t.album?.name || t.show?.name, id: t.album?.id, image: img(t.album?.images || t.images || t.show?.images, 300) },
      ...(t.type === 'episode' ? { episode: true, show: t.show?.id || null } : {}),
      duration: t.duration_ms, position: d.progress_ms, paused: !d.is_playing,
      shuffle: d.shuffle_state, repeat: { off: 0, context: 1, track: 2 }[d.repeat_state] ?? 0, ts: performance.now(), context: d.context?.uri || null,
    };
    if (S.now.context) noteContext(S.now.context);
    const dis = d.actions?.disallows || {};
    S.now.noShuffle = !!dis.toggling_shuffle; S.now.noRepeat = !!(dis.toggling_repeat_context && dis.toggling_repeat_track);
    ampOverlay(t);
    if (S.opt && Date.now() < S.opt.until) {
      for (const k of ['paused', 'shuffle', 'repeat']) if (k in S.opt) S.now[k] = S.opt[k];
      if ('position' in S.opt && S.opt.uri === t.uri) S.now.position = S.opt.position + (performance.now() - S.opt.ts);
    }
    // Remember what the engine was playing, so playback can pick up again if the engine drops.
    if (useEngine() && d.device?.name === S.engine?.name) S.lastGood = { uri: t.uri, context: S.now.context, position: d.progress_ms, duration: t.duration_ms, playing: d.is_playing, at: Date.now() };
    else S.lastGood = null;
    // Volume changed on another device / in the Spotify app.
    const vp = d.device?.volume_percent;
    if (S.fading) {} // the sleep timer is fading out: Spotify's level isn't one you picked
    else if (d.device?.name && d.device.name === S.engine?.name) {
      // Amplite's engine keeps Spotify's volume at 100% and does the real volume itself. If something
      // else (your phone) moved Spotify's volume for it, take that as the new level and reset Spotify's to 100%.
      if (vp != null && vp < 99 && Date.now() - (S.engVolFix || 0) > 5000) {
        S.engVolFix = Date.now(); setVolume(vp / 100);
        api('/me/player/volume', { method: 'PUT', query: { volume_percent: 100, device_id: d.device.id } }).catch(() => {});
      }
    } else if (vp != null && Date.now() - (S.volAt || 0) > 2000 && Math.abs(vp / 100 - S.volume) > 0.01) { S.volume = vp / 100; syncVolume(); }
    heardAt();
    saveNow();
    updatePlayerUI();
  } catch { S.pollFails = (S.pollFails || 0) + 1; }
}
// Pick up where you left off: the last song, spot and playlist are remembered, and shown paused when
// nothing is playing (after a restart, say). Play carries on from there.
function saveNow(now = false) {
  const n = S.now; if (!n || n.source === 'saved' || !/^spotify:(track|episode):/.test(n.uri || '')) return;
  const key = n.uri + n.paused + n.context, t = Date.now();
  if (!now && S.savedKey === key && t - (S.savedT || 0) < 20000) return;
  S.savedKey = key; S.savedT = t;
  if (/^spotify:episode:/.test(n.uri)) epRemember(n);
  const list = S.lastPlay?.body?.uris;
  store.set('lastNow', { at: t, uri: n.uri, id: n.id, name: n.name, artists: n.artists, album: n.album, duration: n.duration, position: Math.round(pos()), context: n.context || null, uris: !n.context && list?.includes(n.uri) ? list.slice(0, 100) : null });
}
// Where you stopped in each podcast episode, kept here as well as by Spotify (the newest 300).
function epRemember(n) {
  const m = store.get('epPos', {}) || {};
  m[n.id] = [Math.round(pos()), n.duration || 0, Date.now(), n.show || m[n.id]?.[3] || ''];
  const ids = Object.keys(m); if (ids.length > 300) ids.sort((a, b) => m[a][2] - m[b][2]).slice(0, ids.length - 300).forEach(k => delete m[k]);
  store.set('epPos', m);
}
function showSaved() {
  const l = store.get('lastNow', null); if (S.now || !l?.uri || !l.name || S.lastPlay && Date.now() - S.lastPlay.t < 15000) return false;
  const near = l.duration && l.position > l.duration - 5000; // it was over: start it from the top
  S.now = { source: 'saved', device: '', uri: l.uri, id: l.id, name: l.name, artists: l.artists || [], album: l.album || {}, duration: l.duration || 0, position: near ? 0 : l.position || 0, paused: true, shuffle: false, repeat: 0, ts: performance.now(), context: l.context || null, uris: l.uris || null };
  return true;
}
function playSaved() {
  const n = S.now, position_ms = Math.max(0, Math.round(pos())), i = n.uris?.indexOf(n.uri) ?? -1;
  n.position = position_ms; n.ts = performance.now(); n.paused = false; S.savedAt = Date.now(); updatePlayerUI();
  setTimeout(() => PLUS.restoreQueue(), 0);
  return startPlayback(/^spotify:(playlist|album):|:collection$/.test(n.context || '') ? { context_uri: n.context, offset: { uri: n.uri }, position_ms }
    : { uris: i >= 0 ? n.uris : [n.uri], offset: { position: Math.max(0, i) }, position_ms });
}
addEventListener('pagehide', () => saveNow(true));
// The engine was playing a moment ago and now Spotify says nothing is playing: its connection to
// Spotify dropped or it restarted. Start the same song again at the same spot instead of going silent.
const dropped = () => useEngine() && S.lastGood?.playing && Date.now() - S.lastGood.at < 180000
  && !S.recovering && Date.now() - (S.recoveredAt || 0) > 45000
  && S.lastGood.position + (Date.now() - S.lastGood.at) < (S.lastGood.duration || 0) - 5000; // not just the end of the last song
async function recoverPlayback() {
  const g = S.lastGood; S.recovering = true;
  const blip = reconnect($('.ctrl .seek')); let back = false;
  try {
    if (S.engine?.state !== 'ready') { const t0 = Date.now(); while (S.engine?.state !== 'ready' && Date.now() - t0 < 20000) await sleep(500); }
    S.engineId = null;
    const id = await findEngine(6);
    if (!id || S.lastGood !== g) return; // something else started playing meanwhile
    const position_ms = Math.max(0, Math.min(g.position + (Date.now() - g.at), (g.duration || 0) - 3000));
    const ctxOk = g.context && /^spotify:(playlist|album):|:collection$/.test(g.context);
    const bodies = [ctxOk && { context_uri: g.context, offset: { uri: g.uri }, position_ms }, { uris: [g.uri], position_ms }].filter(Boolean);
    for (const body of bodies) {
      try { await api('/me/player/play', { method: 'PUT', query: { device_id: id }, body }); S.recoveredAt = Date.now(); window.amplite.engineNote?.('recovered playback'); back = true;
        if (blip) blip.ok(); else toast('Playback dropped for a moment, so Amplite picked up where you left off.');
        pollSoon(900); return; }
      catch {}
    }
  } finally { S.recovering = false; if (!back) blip?.fail(); }
}
const pollSoon = (ms = 700) => setTimeout(poll, ms);
const pollBurst = () => { pollSoon(350); pollSoon(1100); pollSoon(2200); };

/* ---------------- audio engine (desktop app) ---------------- */
async function findEngine(tries = 1) {
  for (let i = 0; i < tries; i++) {
    try {
      const d = await api('/me/player/devices');
      const dev = (d?.devices || []).find(x => x.name === (S.engine?.name || 'Amplite') && x.id !== S.deviceId);
      if (dev) { S.engineId = dev.id; return dev.id; }
    } catch {}
    if (i < tries - 1) await sleep(1000);
  }
  return null;
}
async function engineReady(timeout = 12000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    if (S.engine?.state === 'ready') return true;
    if (S.engine?.state === 'auth') { toast('Approve Amplite in your browser first (one-time), then press play again.'); return false; }
    if (S.engine?.state === 'error') { toast('Audio engine: ' + (S.engine.detail || 'error')); return false; }
    await sleep(300);
  }
  return S.engine?.state === 'ready';
}
// Called when Spotify's web player can't play inside Amplite (usually: app not VMP-signed yet).
function webFail(reason) {
  S.webLastError = reason;
  if (!useWeb() || webBlocked()) return;
  if (CFG.audio.source === 'auto') {
    store.set(webKey(), true);
    toast('The in-app web player isn’t available in this build yet — using the Spotify app for now.');
    renderEngine(); updatePlayerUI();
    // Re-send whatever was just requested to the next playback source.
    if (S.lastPlay && Date.now() - S.lastPlay.t < 60000) startPlayback(S.lastPlay.body);
    else if (S.now && !S.now.paused) playHere();
  } else toast('The in-app web player couldn’t play (' + reason + '). See Settings → Audio.');
}
async function webTarget() {
  if (!S.appHost) { try { S.appHost = (await window.amplite.spotifyApp('check')).host; } catch {} }
  initSDK();
  for (let i = 0; i < 40 && !S.deviceId && useWeb(); i++) await sleep(250);
  if (!S.deviceId) { webFail('the web player didn’t start'); return undefined; } // webFail re-sends the play request to the next source
  return S.deviceId;
}
// Watchdog: if the web player "plays" but the position never moves, DRM was refused silently.
function watchWeb() {
  clearTimeout(S.webWatch);
  const t0 = Date.now();
  S.webWatch = setTimeout(async () => {
    if (!useWeb() || !S.player) return;
    let st = null; try { st = await S.player.getCurrentState(); } catch {}
    // Nothing loaded at all, or "playing" but stuck at the start: the web player isn't allowed to play.
    if (!st || (!st.paused && st.position < 1500)) webFail(st ? 'stuck at 0:00' : 'no player state after 8 s');
  }, 8000);
}

async function findSpotifyApp() {
  try {
    const d = await api('/me/player/devices');
    const host = (S.appHost || '').toLowerCase();
    const pcs = (d?.devices || []).filter(x => x.type === 'Computer' && !/^Amplite/.test(x.name) && !x.is_restricted);
    const dev = pcs.find(x => x.name.toLowerCase() === host) || pcs[0];
    if (dev) { S.appDeviceId = dev.id; S.appDeviceName = dev.name; return dev.id; }
  } catch {}
  return null;
}
async function spotifyAppTarget() {
  let id = await findSpotifyApp();
  if (id) return id;
  const info = await window.amplite.spotifyApp('check');
  S.appHost = info.host;
  if (!info.installed) toast('Starting Spotify… (if nothing happens, install the Spotify desktop app from spotify.com/download)');
  else toast('Starting Spotify in the background…');
  const r = await window.amplite.spotifyApp('launch', { hide: CFG.audio.hideSpotify });
  if (!r.ok) { toast('Couldn’t start Spotify: ' + (r.error || 'unknown')); return undefined; }
  for (let i = 0; i < 30; i++) { await sleep(1000); id = await findSpotifyApp(); if (id) return id; }
  toast('Spotify didn’t show up — open the Spotify app once, then press play again.');
  return undefined;
}

// Spots the two account problems that break playback for new users.
function accountProblem() {
  if (S.me?.product && S.me.product !== 'premium')
    return { kind: 'free', msg: `Your Spotify account (${S.me.display_name || S.me.id}) is on the ${S.me.product} plan. Spotify only allows playback in apps like Amplite on Premium.` };
  const eu = S.engine?.user, me = S.me?.id;
  if (eu && me && eu.toLowerCase() !== me.toLowerCase())
    return { kind: 'mismatch', msg: `The audio engine is signed in as “${eu}”, but Amplite is logged in as “${S.me.display_name || me}”. Click Re-link and approve with your own Spotify account.` };
  return null;
}
async function target() {
  if (useApp()) return spotifyAppTarget();
  if (useWeb()) { const id = await webTarget(); if (id && useWeb()) watchWeb(); return id; }
  if (useEngine()) {
    const prob = accountProblem();
    if (prob) { toast(prob.kind === 'free' ? 'Playback needs Spotify Premium — see Settings → Audio.' : 'The audio engine is signed into a different Spotify account — see Settings → Audio.'); openSettings('audio'); return undefined; }
    if (!(await engineReady())) return undefined;
    return S.engineId || (await findEngine(6)) || undefined;
  }
  return S.deviceId || undefined;
}
// Engine status now lives in Settings → Audio (kept out of the player bar).
function renderEngine() {
  const el = $('#engineLine'); if (!el) return;
  const e = S.engine;
  const label = !e ? 'Checking…' : e.state === 'missing' ? 'Not included in this build — using Spotify’s web player'
    : e.state === 'ready' ? (e.format ? `Ready · now streaming ${/MP3/.test(e.format) ? 'MP3' : 'Ogg Vorbis'} ${e.streamKbps} kbps${e.streamKbps && e.streamKbps < e.bitrate ? ` (${e.bitrate} isn’t available for this track on your account)` : ''}` : `Ready · ${e.bitrate} kbps`) : e.state === 'auth' ? 'Waiting for one-time approval in your browser'
    : e.state === 'error' ? 'Error: ' + (e.detail || 'unknown') : /restart/i.test(e.detail || '') ? 'Restarting…' : 'Starting…';
  if (useWeb()) {
    el.className = 'engine-line ' + (S.deviceId ? 'ready' : 'starting');
    el.innerHTML = `<span class="dot"></span><span>${S.deviceId ? 'Playing inside Amplite with Spotify’s web player (official DRM, about 256 kbps AAC)' : 'Starting Amplite’s web player…'}${CFG.audio.source === 'auto' ? ' — the built-in engine is refused for this account' : ''}.</span>`;
    return;
  }
  if (useApp()) {
    const why = CFG.audio.source === 'app' ? 'you chose the Spotify app'
      : webBlocked() ? 'Spotify refuses the built-in engine for this account, and the in-app web player needs a signed build (see README)'
      : 'Spotify refuses the built-in engine’s audio keys for this account';
    el.className = 'engine-line ready';
    el.innerHTML = `<span class="dot"></span><span>Playing through the Spotify desktop app${S.appDeviceName ? ` (“${esc(S.appDeviceName)}”)` : ''} — ${why}. Quality follows the Spotify app’s own setting.</span>`;
    return;
  }
  const prob = accountProblem();
  el.className = 'engine-line ' + (prob ? 'error' : e?.state || '');
  el.innerHTML = `<span class="dot"></span><span>${esc(prob ? prob.msg : label)}${e?.user && !prob ? `<small class="muted"> · signed in as ${esc(e.user)}</small>` : ''}${e?.name ? `<small class="muted"> · device “${esc(e.name)}”</small>` : ''}</span>`;
}

// Recent problems in the app itself (script errors, failed playback), for diagnostics.
const ERRS = [];
const noteErr = m => { ERRS.push(`${new Date().toLocaleTimeString()} ${String(m).slice(0, 300)}`); if (ERRS.length > 40) ERRS.shift(); };
// Script errors are also saved as a crash report on this PC (quietly; only real crashes pop up a notice).
// Network hiccups and harmless browser noise are left out.
const NOISE = /Failed to fetch|NetworkError|network error|Load failed|AbortError|aborted|ResizeObserver loop|timed? ?out|ERR_INTERNET|ERR_NETWORK|ERR_CONNECTION/i;
const reportErr = (what, stack) => { if (IS_APP && !NOISE.test(what)) try { window.amplite.reportError(what, stack || ''); } catch {} };
window.addEventListener('error', e => { const what = `${e.message} (${(e.filename || '').split('/').pop()}:${e.lineno})`; noteErr('error: ' + what); reportErr(what, e.error?.stack); });
window.addEventListener('unhandledrejection', e => { const what = String(e.reason?.message || e.reason); noteErr('unhandled: ' + what); reportErr('unhandled: ' + what, e.reason?.stack); });
async function buildDiagnostics() {
  const lines = [];
  const add = (k, v) => lines.push(`${k}: ${v}`);
  lines.push('Amplite diagnostics · ' + new Date().toString());
  try { const i = await window.amplite?.info(); add('Amplite', i ? `v${i.version}${i.packaged ? '' : ' (dev)'} · Electron ${i.electron} · ${i.os} · ${i.mem} MB` : 'web'); } catch {}
  add('Window', `${innerWidth}×${innerHeight} @${devicePixelRatio}x · theme ${S.themeId}${document.documentElement.classList.contains('lite') ? ' · lite mode' : ''}`);
  add('Account', `${S.me?.id} · ${S.me?.product || '?'} · ${S.me?.country || '?'} · own Spotify app: ${ownClientId() ? 'yes' : 'no'} · scopes: ${(store.get('token')?.scope || '?').split(' ').length}`);
  add('Engine', JSON.stringify(S.engine || null));
  add('Engine device id', S.engineId || '(not found)');
  add('Problem', accountProblem()?.msg || 'none detected');
  try { const d = await api('/me/player/devices'); add('Devices', (d?.devices || []).map(x => `${x.name} [${x.type}${x.is_active ? ', active' : ''}${x.is_restricted ? ', restricted' : ''}]`).join(' | ') || 'none'); } catch (e) { add('Devices', 'error ' + e.message); }
  try { const p = await api('/me/player'); add('Now', p?.item ? `${p.item.name} on ${p.device?.name} (${p.is_playing ? 'playing' : 'paused'}) · context ${p.context?.uri || 'none'}` : 'nothing'); } catch (e) { add('Now', 'error ' + e.message); }
  add('Audio', JSON.stringify(CFG.audio) + ` · mode=${playMode()} · engineRefused=${engineRefused()} · webBlocked=${webBlocked()} · webError=${S.webLastError || '-'} · webDevice=${S.deviceId ? 'yes' : 'no'} · spotifyApp=${S.appInstalled ? 'installed' : 'not found'} · songLists=${store.get('uriBlocked') ? 'via playlist' : 'direct'}`);
  add('Spotify limits', rateLimited() ? `limited for ${Math.round((RL.until - Date.now()) / 1000)} s` : 'ok');
  if (IS_APP) {
    try { const l = await window.amplite.lastfm('state'); add('Last.fm', l?.state?.key ? `key set · ${l.state.user ? 'connected as ' + l.state.user : 'not connected'} · scrobbling ${l.state.on ? 'on' : 'off'}` : 'not set up'); } catch {}
    try { add('Discord', JSON.stringify(await window.amplite.discordStatus())); } catch {}
    try { add('History', `${(await histItems()).length.toLocaleString()} plays`); } catch {}
  }
  add('Settings', JSON.stringify({ ui: CFG.ui, amp: { skin: CFG.amp.skin, viz: CFG.amp.viz } }).slice(0, 1500));
  if (RL.errors.length) lines.push('--- recent Spotify errors ---', ...RL.errors);
  if (ERRS.length) lines.push('--- recent app errors ---', ...ERRS);
  if (IS_APP) { try { lines.push('--- engine log ---', ...(await window.amplite.engineLogs())); } catch {} }
  return lines.join('\n');
}
async function copyDiagnostics() {
  const text = await buildDiagnostics();
  try { await navigator.clipboard.writeText(text); toast('Diagnostics copied — paste them to whoever is helping you.'); }
  catch { console.log(text); toast('Couldn’t copy automatically.'); }
}
async function saveDiagnostics() {
  const text = await buildDiagnostics();
  const d = new Date(), stamp = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const r = await window.amplite.saveText({ name: `Amplite diagnostics ${stamp}.txt`, text, kind: 'txt' });
  if (r?.ok) toast('Saved. Send that file to whoever is helping you (no passwords or tokens are in it).');
}
// Crash reports: Amplite saves one by itself when something crashes (crash.js in the main process).
// A crash shows a short notice with Open (shows the file) and Copy (puts it on the clipboard to paste for help).
const CRASH_WHAT = { main: 'Amplite hit an error', window: 'A window crashed', engine: 'The audio engine stopped', helper: 'A background part of Amplite crashed' };
function crashNotice(r, more = 0) {
  toast(`${CRASH_WHAT[r.kind] || 'Something went wrong'} and Amplite saved a report${more ? ` (${more + 1} new)` : ''}. Nothing is sent anywhere.`, [
    { label: 'Open', run: () => window.amplite.crash('open', r.file) },
    { label: 'Copy', run: async () => toast(await window.amplite.crash('copy', r.file) ? 'Crash report copied. Paste it to whoever is helping you.' : 'Couldn’t find that report.') },
  ], 15000);
  window.amplite.crash('seen');
}
async function initCrashReports() {
  if (!IS_APP || !window.amplite.crash) return;
  window.amplite.onCrash(r => { if (r.kind !== 'page') crashNotice(r); });
  // Reports saved while Amplite was going down (or before this window loaded) are shown once now.
  try {
    const list = ((await window.amplite.crash('unseen')) || []).filter(r => r.kind !== 'page');
    if (list.length) setTimeout(() => crashNotice(list[0], list.length - 1), 2500); else window.amplite.crash('seen');
  } catch {}
}
const audioOpts = () => ({ volume: S.volume * 100, bitrate: CFG.audio.bitrate, normalise: CFG.audio.normalise });
let audioT;
function applyAudio() {
  if (!IS_APP) return;
  if (S.lastMode !== playMode()) {
    S.lastMode = playMode();
    if (playMode() === 'engine') window.amplite.engineStart(audioOpts()); else window.amplite.engineStop();
    if (playMode() === 'web') initSDK();
    renderEngine(); updatePlayerUI();
    if (S.now && !S.now.paused) playHere();
    return;
  }
  clearTimeout(audioT);
  audioT = setTimeout(() => { window.amplite.engineConfig(audioOpts()); toast('Applying audio settings…'); }, 400);
}
function initEngine() {
  window.amplite.onEngine(st => {
    if (st.beat) { BEAT.feed(st.beat); return; }
    if (st.pos) { S.engPos = { uri: st.pos.uri, ms: st.pos.ms, ts: performance.now() - Math.max(0, Math.min(1000, Date.now() - st.pos.at)) }; heardAt(); return; }
    const was = S.engine?.state;
    S.engine = st;
    if (st.loading && st.loading !== S.engineLoading) { S.engineLoading = st.loading; pollSoon(700); }
    if (st.state === 'ready' && was !== 'ready') { S.engineId = null; findEngine(8).then(() => poll()); }
    if (st.state === 'auth' && was !== 'auth') toast('One-time step: approve Amplite in the browser window that just opened.');
    if (st.state === 'error' && was !== 'error') toast('Audio engine problem — see Settings → Audio.');
    if (st.user && st.user !== S.lastEngineUser) {
      S.lastEngineUser = st.user;
      const prob = accountProblem();
      if (prob?.kind === 'mismatch') { toast('The audio engine is signed into a different Spotify account.'); openSettings('audio'); }
    }
    const sameUser = S.me?.id && (!st.user || st.user.toLowerCase() === S.me.id.toLowerCase());
    // Once the engine has played a song for this account, it isn't a refused account.
    if (st.okTracks > 0 && sameUser && !store.get(workedKey())) { store.set(workedKey(), true); store.del(refusedKey()); }
    if (st.keyRefused && CFG.audio.source === 'auto' && !engineRefused() && sameUser && !store.get(workedKey())) {
      store.set(refusedKey(), Date.now()); S.lastMode = playMode();
      toast(webBlocked() ? 'Spotify won’t let the built-in engine play for this account — switching to the Spotify app.' : 'Spotify won’t let the built-in engine play for this account — switching to Amplite’s web player.');
      window.amplite.engineStop();
      if (S.now && S.now.device === st.name) playHere();
    }
    if (st.state === 'missing') initSDK();
    renderEngine(); updatePlayerUI();
  });
  S.lastMode = playMode();
  window.amplite.spotifyApp('check').then(i => {
    S.appHost = i.host; S.appInstalled = i.installed;
    if (useApp()) findSpotifyApp().then(() => { renderEngine(); updatePlayerUI(); });
    if (useWeb()) initSDK();
  });
  window.amplite.engineStatus().then(st => {
    S.engine = st;
    if (st.state === 'missing') { initSDK(); return; }
    if (playMode() === 'engine') window.amplite.engineStart(audioOpts());
    applyEq();
    renderEngine();
  });
}

/* ---------------- playback controls ---------------- */
const isLocal = () => S.player && S.now?.source === 'sdk';
const fail = e => {
  noteErr(`playback ${e.status || ''} ${e.reason || ''} ${e.message || ''}`);
  if (e.status === 404) toast(useEngine() ? 'Audio engine isn’t connected yet — give it a second and try again.' : 'No active device. Open Spotify somewhere, or use Chrome/Edge with Premium.');
  // Spotify answers 403 for lots of things (a song blocked in your country, a command the device can't do
  // right now …); it's only about Premium when Spotify says so.
  else if (e.status === 403 && (e.reason === 'PREMIUM_REQUIRED' || (S.me?.product && S.me.product !== 'premium'))) toast('Spotify refused that: playback control needs Spotify Premium.');
  else if (e.status === 403) toast(`Spotify refused that${e.message && !/^Spotify error/.test(e.message) ? `: ${e.message.replace(/^Player command failed:\s*/i, '')}` : ''}. Try again, or pick another song.`);
  else toast(e.message);
};

async function startPlayback(body) {
  SLEEP?.awake();
  activate();
  S.ampShuf = null; // a new list: Amplite's own shuffle (below) no longer applies
  S.lastPlay = { body, t: Date.now() }; acted();
  TOGETHER?.userPlayed();
  if (!S.firstPlayed) { S.firstPlayed = true; if (S.now?.source !== 'saved') setTimeout(() => PLUS.restoreQueue({ ask: true }), 4000); }
  const mySeq = S.playSeq = (S.playSeq || 0) + 1;
  const dev = await target();
  if (mySeq !== S.playSeq) return; // a newer click happened while we waited for the device
  if (useEngine() && !dev) return;
  if (body.uris) {
    // Only real song/episode IDs, each once (a duplicate or a stray ID makes Spotify refuse the whole list).
    const seen = new Set(), first = body.uris[body.offset?.position || 0];
    body = { ...body, uris: body.uris.filter(u => /^spotify:(track|episode):[A-Za-z0-9]+$/.test(u) && (u === first || !PLUS.isBlocked(u)) && !seen.has(u) && seen.add(u)) };
    if (PLUS.isBlocked(first)) PLUS.allowOnce(first);
    if (body.offset && 'position' in body.offset) body.offset = { position: Math.max(0, body.uris.indexOf(first)) };
  }
  // Some accounts' engines refuse plain song lists ("Restriction violated") while playlists play fine.
  // Once that's been seen, lists go straight through Amplite's own playlist (see playViaPlaylist).
  if (body.uris && Date.now() - (store.get('uriBlocked', 0) || 0) < 14 * 864e5) {
    try { return await playViaPlaylist(dev, body); } catch (e) { return fail(e); }
  }
  try {
    await api('/me/player/play', { method: 'PUT', query: dev ? { device_id: dev } : undefined, body });
    pollSoon(600); pollSoon(1800);
  } catch (e) {
    if (e.status === 403 && e.reason !== 'PREMIUM_REQUIRED' && body.uris?.length) {
      try { await playViaPlaylist(dev, body); store.set('uriBlocked', Date.now()); return; }
      catch (e2) { return fail(e2.status ? e2 : e); }
    }
    if (e.status === 404 && useEngine()) {
      // Engine restarted and got a new device id: look it up again and retry once.
      S.engineId = null;
      const id = await findEngine(4);
      if (id) { try { await api('/me/player/play', { method: 'PUT', query: { device_id: id }, body }); pollSoon(800); return; } catch (e2) { return fail(e2); } }
    }
    fail(e);
  }
}
// Plays a list of songs as a playlist: Amplite keeps one private playlist ("Amplite queue", hidden
// from the sidebar) and swaps its songs each time, then plays it like any other playlist.
async function playViaPlaylist(dev, body) {
  const uris = body.uris.slice(0, 100), at = Math.min(body.offset?.position || 0, uris.length - 1);
  const mySeq = S.playSeq;
  let id = store.get('queuePl', '');
  const fill = () => api(`/playlists/${id}/items`, { method: 'PUT', body: { uris } });
  try { if (!id) throw Object.assign(new Error('none'), { status: 404 }); await fill(); }
  catch (e) {
    if (e.status !== 404 && e.status !== 403) throw e;
    const pl = await api('/me/playlists', { method: 'POST', body: { name: 'Amplite queue', public: false, description: 'Amplite uses this to play radios and mixes. You can ignore it; Amplite refills it each time.' } });
    id = pl.id; store.set('queuePl', id); await fill();
    S.playlists = (S.playlists || []).filter(p => p?.id !== id);
  }
  if (mySeq !== S.playSeq) return; // you picked something else while the list was being filled
  const want = uris[Math.max(0, at)];
  const go = () => api('/me/player/play', { method: 'PUT', query: dev ? { device_id: dev } : undefined, body: { context_uri: `spotify:playlist:${id}`, offset: { position: Math.max(0, at) }, ...(body.position_ms ? { position_ms: body.position_ms } : {}) } });
  try { await go(); } catch (e) { if (e.status >= 500 || e.status === 404 || e.status === 400) { await sleep(900); if (mySeq !== S.playSeq) return; await go(); } else throw e; }
  pollSoon(600); pollSoon(1800);
  // Spotify sometimes plays its cached copy of the playlist from before it was refilled, which starts the
  // previous song instead of the one you picked. Check what actually started, and start it again if wrong.
  confirmStarted(want, mySeq, go);
}
async function confirmStarted(want, mySeq, again) {
  for (let i = 0; i < 4; i++) {
    await sleep(i ? 1200 : 900);
    if (mySeq !== S.playSeq) return;
    const d = await api('/me/player', { query: { additional_types: 'episode' } }).catch(() => null);
    const got = d?.item?.uri, linked = d?.item?.linked_from?.uri;
    if (!d?.item || got === want || linked === want) return;
    if (i === 3) return;
    try { await again(); pollSoon(700); } catch { return; }
  }
}
const playContext = (context_uri, offsetUri) => startPlayback(offsetUri ? { context_uri, offset: { uri: offsetUri } } : { context_uri });
function playUris(uris, idx = 0) {
  const start = Math.max(0, idx - 20);
  return startPlayback({ uris: uris.slice(start, start + 100), offset: { position: idx - start } });
}

async function resume() {
  SLEEP?.awake();
  if (!S.now && !showSaved()) return toast('Pick something to play first.');
  if (S.now.source === 'saved') return playSaved();
  if (isLocal()) return S.player.resume();
  S.engPos = null; acted({ paused: false }); S.now.position = pos(); S.now.paused = false; S.now.ts = performance.now(); updatePlayerUI();
  try { await api('/me/player/play', { method: 'PUT' }); pollSoon(900); } catch (e) { S.opt = null; fail(e); pollSoon(200); }
}
async function pause() {
  if (!S.now) return;
  if (isLocal()) return S.player.pause();
  if (S.lastGood) S.lastGood.playing = false;
  S.engPos = null; acted({ paused: true }); S.now.position = pos(); S.now.paused = true; updatePlayerUI();
  try { await api('/me/player/pause', { method: 'PUT' }); pollSoon(900); } catch (e) { S.opt = null; fail(e); pollSoon(200); }
}
const togglePlay = () => { activate(); return !S.now || S.now.paused ? resume() : pause(); };
// Pressing Next early (before 30 s, or half of a short song) counts as a skip, for Stats.
function noteSkip() {
  const n = S.now; if (!n?.uri || !IS_APP) return;
  const at = pos();
  if (at < Math.min(30000, (n.duration || 60000) * 0.5)) window.amplite.history('skip', { uri: n.uri, title: n.name, artist: n.artists?.map(a => a.name).join(', '), at, ctx: n.context || '' }).catch(() => {});
}
async function next() {
  skipSlide($$('#nextBtn, [data-lk="next"]'), 1);
  if (S.now?.source === 'saved') { await playSaved(); await sleep(900); } else noteSkip();
  S.userSkipAt = Date.now(); heading(1);
  if (isLocal()) return S.player.nextTrack();
  acted(); try { await api('/me/player/next', { method: 'POST' }); pollBurst(); } catch (e) { fail(e); }
}
async function prev() {
  skipSlide($$('#prevBtn, [data-lk="prev"]'), -1);
  if (S.now?.source === 'saved') return seek(0).then(playSaved);
  S.userSkipAt = Date.now(); heading(-1);
  if (isLocal()) return S.player.previousTrack();
  acted(); try { await api('/me/player/previous', { method: 'POST' }); pollBurst(); } catch (e) { fail(e); }
}
async function seek(ms) {
  if (!S.now) return;
  ms = Math.max(0, Math.round(ms));
  S.engPos = null; S.now.position = ms; S.now.ts = performance.now();
  FS.video?.seek();
  setTimeout(() => TOGETHER?.changed(), 300); // friends listening along jump too
  if (S.now.source === 'saved' && S.now.paused) return updatePlayerUI(); // Play starts from there
  if (isLocal()) return S.player.seek(ms);
  acted({ position: ms, uri: S.now.uri, ts: performance.now() });
  try { await api('/me/player/seek', { method: 'PUT', query: { position_ms: ms } }); pollSoon(1200); } catch (e) { fail(e); }
}
async function stop() { if (S.now?.source === 'saved' && S.now.paused) return; await pause(); await seek(0); if (S.now) { S.now.paused = true; S.opt = { ...S.opt, paused: true }; updatePlayerUI(); } }
// Shuffle and repeat. Spotify refuses them ("Restriction violated") for some things that are playing —
// songs started on their own or as a list, and on some devices — so when it does, Amplite does it itself:
// it shuffles what's coming up and replays it in the new order, and repeats a song by starting it again.
async function toggleShuffle() {
  if (!S.now) return;
  shuffleCross($$('#shufBtn, [data-lk="shuffle"]'), !(S.ampShuf || S.now.shuffle));
  if (!(S.ampShuf || S.now.shuffle)) S.dealAt = Date.now(); // turning it on: the queue deals itself out
  if (S.ampShuf || S.now.noShuffle) return ampShuffle(!S.ampShuf);
  const v = !S.now.shuffle, was = S.now.shuffle;
  acted({ shuffle: v }); S.now.shuffle = v; updatePlayerUI();
  try { await api('/me/player/shuffle', { method: 'PUT', query: { state: v } }); if (D.tab === 'queue') setTimeout(renderQueue, 500); }
  catch (e) {
    S.opt = null; S.now.shuffle = was; updatePlayerUI();
    if (e.status === 403 && e.reason !== 'PREMIUM_REQUIRED') return ampShuffle(v);
    fail(e);
  }
}
// What's coming up after this song: the rest of the playlist or album when Spotify will list it,
// otherwise the queue Spotify reports.
async function upcoming() {
  const n = S.now, ctx = n?.context || '', out = [];
  try {
    if (/^spotify:(playlist|album):/.test(ctx)) {
      const [, kind, id] = ctx.split(':');
      try {
        for (let off = 0; off < 1000; off += kind === 'album' ? 50 : 100) {
          const r = await api(kind === 'album' ? `/albums/${id}/tracks` : `/playlists/${id}/items`, { query: { limit: kind === 'album' ? 50 : 100, offset: off } });
          for (const it of r.items || []) { const u = (it.track || it.item || it)?.uri; if (u && /^spotify:(track|episode):/.test(u)) out.push(u); }
          if (!r.next) break;
        }
      } catch (e) {
        // A playlist Spotify won't list to Amplite: use its public playlist widget's list.
        const h = kind === 'playlist' && (e.status === 403 || e.status === 404) ? await hiddenTracks(id) : null;
        if (!h) throw e;
        out.push(...h.tracks.map(t => t.uri));
      }
      const i = out.indexOf(n.uri);
      if (i >= 0) return out.slice(i + 1);
    }
  } catch {}
  const q = await api('/me/player/queue').catch(() => null);
  return (q?.queue || []).map(t => t?.uri).filter(u => u && u !== n?.uri);
}
// Start a list again on whatever is playing right now (not wherever new music would normally go).
async function replayHere(body) {
  const dev = S.now?.deviceId;
  if (!dev) return startPlayback(body);
  S.lastPlay = { body, t: Date.now() }; acted();
  if (Date.now() - (store.get('uriBlocked', 0) || 0) < 14 * 864e5) return playViaPlaylist(dev, body);
  try { await api('/me/player/play', { method: 'PUT', query: { device_id: dev }, body }); pollSoon(600); pollSoon(1800); }
  catch (e) {
    if (e.status !== 403 || e.reason === 'PREMIUM_REQUIRED') throw e;
    await playViaPlaylist(dev, body); store.set('uriBlocked', Date.now());
  }
}
async function ampShuffle(on) {
  const n = S.now; if (!n) return;
  acted({ shuffle: on }); n.shuffle = on; updatePlayerUI();
  const at = Math.round(pos());
  try {
    if (on) {
      const up = [...new Set(await upcoming())].filter(u => u !== n.uri);
      if (!up.length) { n.shuffle = false; S.opt = null; updatePlayerUI(); return toast('Nothing coming up to shuffle.'); }
      const mixed = [...up];
      for (let i = mixed.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [mixed[i], mixed[j]] = [mixed[j], mixed[i]]; }
      await replayHere({ uris: [n.uri, ...mixed].slice(0, 100), offset: { position: 0 }, position_ms: at });
      S.ampShuf = { orig: up, ctx: n.context };
      toast(`Shuffled the next ${Math.min(up.length, 99)} songs.`);
    } else {
      const orig = S.ampShuf?.orig || [];
      await replayHere({ uris: [n.uri, ...orig.slice(orig.indexOf(n.uri) + 1)].slice(0, 100), offset: { position: 0 }, position_ms: at });
      S.ampShuf = null;
    }
    if (D.tab === 'queue') setTimeout(renderQueue, 500);
  } catch (e) { S.opt = null; n.shuffle = !on; updatePlayerUI(); fail(e); }
}
async function cycleRepeat() {
  if (!S.now) return;
  if (S.ampRep || S.now.noRepeat) return ampRepeat(!S.ampRep);
  const v = ((S.now.repeat || 0) + 1) % 3, was = S.now.repeat;
  acted({ repeat: v }); S.now.repeat = v; updatePlayerUI();
  try { await api('/me/player/repeat', { method: 'PUT', query: { state: ['off', 'context', 'track'][v] } }); }
  catch (e) {
    S.opt = null; S.now.repeat = was; updatePlayerUI();
    if (e.status === 403 && e.reason !== 'PREMIUM_REQUIRED') return ampRepeat(true);
    fail(e);
  }
}
function ampRepeat(on) {
  S.ampRep = on ? S.now?.uri || null : null; holdFade();
  if (S.now) S.now.repeat = on ? 2 : 0;
  updatePlayerUI();
  if (on && !store.get('ampRepTold')) { store.set('ampRepTold', 1); toast('Repeating this song. Spotify won’t repeat here, so Amplite starts it again for you.'); }
}
// Keep the buttons showing Amplite's own shuffle/repeat, and catch a repeated song that ended anyway.
function ampOverlay(t) {
  if (S.ampShuf) S.now.shuffle = true;
  if (S.ampRep) {
    S.now.repeat = 2;
    if (t.uri !== S.ampRep) {
      if (Date.now() - (S.userSkipAt || 0) < 5000) S.ampRep = t.uri; // you skipped: repeat the new song
      else if (Date.now() - (S.ampRepAt || 0) > 4000) { S.ampRepAt = Date.now(); api('/me/player/previous', { method: 'POST' }).then(() => pollSoon(600)).catch(() => {}); }
    }
  }
}
// Several times a second: start a repeated song over just before it ends.
function ampRepeatTick(n, p, d) {
  if (!S.ampRep || !n || n.paused || n.uri !== S.ampRep || !d) return;
  if (p >= d - 900 && Date.now() - (S.ampRepAt || 0) > 3000) { S.ampRepAt = Date.now(); seek(0); }
}
// Volume on a Spotify Connect device (Amplite's own engine, your phone, a speaker) goes through Spotify.
// Send it live while the slider moves: one request at a time, always the newest level, ending exactly where you let go.
const onEngineDev = () => !!(IS_APP && S.engine?.name && S.now?.source === 'remote' && S.now.device === S.engine.name);
let volBusy = false, volWant = null, volSent = null;
async function pushVolume() {
  if (volBusy) return; volBusy = true;
  try {
    while (volWant !== null && volWant !== volSent) {
      const pct = volWant; volSent = pct;
      await api('/me/player/volume', { method: 'PUT', query: { volume_percent: pct } }).catch(() => { volSent = null; });
      if (volSent === null) break;
    }
  } finally { volBusy = false; }
}
function setVolume(v) {
  v = Math.max(0, Math.min(1, v));
  S.volume = v; store.set('volume', v); if (v > 0) S.lastVol = v; S.volAt = Date.now();
  try { S.player?.setVolume(v)?.catch?.(() => {}); } catch {}
  // Amplite's own engine: change the volume right inside it, so it follows the slider instantly.
  if (IS_APP && S.engine) window.amplite.engineVolume?.(v * 100);
  if (S.now?.source === 'remote' && !onEngineDev()) { volWant = Math.round(v * 100); pushVolume(); }
  syncVolume();
}

/* ---------------- sleep timer ---------------- */
// The fade works on top of your volume and never changes the saved one (f: 1 = normal, 0 = silent).
let SLEEP = null, fadeSentAt = 0;
// Listen together (together.js): loaded the first time you open it or follow a friend's link.
let TOGETHER = null;
async function openTogether(code) {
  if (!IS_APP) return;
  TOGETHER ||= (await import('./together.js')).makeTogether({ S, api, toast, esc, svg, store, pos, startPlayback, seek, pause, resume, pollSoon, updatePlayerUI, $ });
  TOGETHER.open(code);
}
const skipQuiet = async () => { acted(); try { await api('/me/player/next', { method: 'POST' }); pollBurst(); } catch {} };
function fadeLevel(f) {
  const v = S.volume * f; S.fading = f < 1; S.volAt = Date.now();
  if (isLocal()) { try { S.player.setVolume(v)?.catch?.(() => {}); } catch {} return; }
  if (IS_APP && S.engine) window.amplite.engineVolume?.(v * 100);
  // Other devices go through Spotify, which limits requests: about one step a second is enough.
  if (S.now?.source === 'remote' && !onEngineDev() && (f === 1 || f === 0 || Date.now() - fadeSentAt > 1000)) { fadeSentAt = Date.now(); volWant = Math.round(v * 100); pushVolume(); }
}
// Stopping after this song, or repeating it with Amplite's own repeat, needs the song to play to its real end.
const holdFade = () => PLUS.holdFade(SLEEP?.kind === 'song' || !!S.ampRep);
function renderSleep(left) {
  holdFade();
  const b = $('#sleepBtn'); if (!b) return;
  b.classList.toggle('on', !!left); b.querySelector('.sleep-left').textContent = left || '';
  if (/^[123]s$/.test(left || '')) sleepCount(b.querySelector('.sleep-left'));
  else if (!left && /^[1-5]s$|^Song$/.test(S.sleepWas || '') && S.now?.paused !== false) moonSet(b);
  S.sleepWas = left || '';
  drain(b.querySelector('.sleep-bar'), left && SLEEP?.timing?.());
  b.title = !left ? 'Sleep timer' : left === 'Song' ? 'Sleep timer: stops when this song ends' : `Sleep timer: ${left} left`;
}
async function sleepTimer() {
  return SLEEP ||= (await import('./sleep.js')).makeSleep({ S, pos, pause, toast, level: fadeLevel, onChange: renderSleep });
}
async function setSleep(what) {
  const t = await sleepTimer();
  if (what === 'off') { t.off(); toast('Sleep timer off.'); }
  else if (what === 'song') toast(t.song() ? 'The music stops when this song ends.' : 'Play something first.');
  else if (what === 'more') { t.more(15); toast('15 more minutes.'); }
  else toast(`The music fades out and pauses in ${t.minutes(what)} minutes.`);
}
async function sleepMenu(e) {
  const b = $('#sleepBtn'), t = await sleepTimer();
  showCtx(e, [
    ...[15, 30, 60].map(m => ({ icon: 'clock', label: m === 60 ? '1 hour' : `${m} minutes`, run: () => setSleep(m) })),
    { icon: 'music', label: 'End of this song', run: () => setSleep('song') },
    ...(t.on ? ['-', ...(t.kind === 'time' ? [{ icon: 'plus', label: 'Add 15 minutes', run: () => setSleep('more') }] : []), { icon: 'x', label: 'Turn off', run: () => setSleep('off') }] : []),
  ], b);
}
async function playHere() {
  activate();
  const dev = await target();
  if (!dev) return;
  try { await api('/me/player', { method: 'PUT', body: { device_ids: [dev], play: !S.now?.paused } }); pollSoon(1000); } catch (e) { fail(e); }
}

/* ---------------- liked songs ---------------- */
async function checkLiked(uri) {
  S.likedUri = uri; S.liked = false; renderLike();
  if (!uri || uri.includes(':local:')) return;
  try {
    let r;
    try { r = await api('/me/library/contains', { query: { uris: uri } }); }
    catch (e) { if (e.status !== 404) throw e; r = await api('/me/tracks/contains', { query: { ids: uri.split(':')[2] } }); }
    if (S.likedUri === uri) { S.liked = !!r?.[0]; renderLike(); }
  } catch {}
}
async function toggleLike() {
  const uri = S.now?.uri; if (!uri) return;
  const was = S.liked, method = was ? 'DELETE' : 'PUT';
  S.liked = !was; renderLike();
  if (!was) $$('#likeBtn, #fsLike, .lk-like').forEach(heart);
  if (!was && !FS.open) heartFly($$('#likeBtn, .lk-like').find(b => b.offsetWidth), $('.nav-item[data-view="liked"]'));
  try {
    try { await api('/me/library', { method, query: { uris: uri } }); }
    catch (e) { if (e.status !== 404 && e.status !== 405) throw e; await api('/me/tracks', { method, query: { ids: uri.split(':')[2] } }); }
    purgeCache(/\/me\/tracks/);
    toast(was ? 'Removed from Liked Songs' : 'Added to Liked Songs');
  } catch (e) { S.liked = was; renderLike(); toast(e.message); }
}
const renderLike = () => {
  lookNp();
  sendExtra(); fsState();
  $('#likeBtn').classList.toggle('liked', S.liked);
  const al = $('[data-amp="like"]', ampEl);
  if (al) { al.classList.toggle('on', S.liked); al.textContent = S.liked ? '♥' : '♡'; al.title = S.liked ? 'Remove from Liked Songs' : 'Save to Liked Songs'; }
};

/* ---------------- player UI ---------------- */
// Only touch the DOM when something visibly changes: each write costs a style/paint pass,
// and these run several times a second.
function setRange(el, frac) {
  frac = Math.max(0, Math.min(1, frac || 0));
  const v = Math.round(frac * el.max);
  if (el._v === v) return;
  el._v = v; el.value = v;
  const p = (v / el.max) * 100 + '%'; el.style.setProperty('--p', p); if (el.id === 'seek') el.parentElement.style.setProperty('--p', p);
}
function setText(el, txt) { if (el && el._t !== txt) { el._t = txt; el.textContent = txt; } }
const artistLinks = arr => (arr || []).map(a => a.id ? `<a data-open="artist:${esc(a.id)}">${esc(a.name)}</a>` : esc(a.name)).join(', ');

function updatePlayerUI() {
  const n = S.now;
  if ((n?.uri || '') + (n?.paused ? 'p' : '') !== S.plusKey) { const was = S.plusUri; S.plusKey = (n?.uri || '') + (n?.paused ? 'p' : ''); S.plusUri = n?.uri || ''; if (was !== S.plusUri) PLUS.onSong(n); else PLUS.paintRateBtn(); TOGETHER?.changed(); }
  if (FS.open) { fsTrack(); fsState(); }
  if (PODS.on && S.cur?.name === 'podcasts' && PODS.key !== S.plusKey) { PODS.key = S.plusKey; PODS.on(n); }
  if (CFG.ui.deskLyrics) deskLyricsTick();
  const tEl = $('#npTitle'), newTitle = n?.name || 'Nothing playing';
  if (tEl._t !== newTitle) {
    // song changed: the title and artist slide in instead of just swapping
    const box = tEl.parentElement; box.classList.remove('np-swap'); void box.offsetWidth; if (tEl._t !== undefined) box.classList.add('np-swap');
  }
  setText(tEl, newTitle);
  lookNp();
  const aHtml = n ? artistLinks(n.artists) : (S.deviceId ? 'Ready — pick something to play' : '');
  if ($('#npArtist')._h !== aHtml) { $('#npArtist')._h = aHtml; $('#npArtist').innerHTML = aHtml; }
  const art = $('#npArt');
  if ((n?.album?.image || '') !== art.getAttribute('src')) {
    // the cover slides over (or fades in) once the new image has loaded
    // With crossfade on, a song that ran into the next one by itself blends its cover over the fade.
    const blend = n && Date.now() - Math.max(S.userSkipAt || 0, S.actAt || 0) > 4000 ? Math.min(12, PLUS.fadeSecs()) * 1000 : 0;
    if (!slideArt(art, n?.album?.image || '', 40, blend)) {
      art.classList.add('np-art-out');
      art.onload = art.onerror = () => art.classList.remove('np-art-out');
      art.setAttribute('src', n?.album?.image || '');
      if (!n?.album?.image) art.classList.remove('np-art-out');
    }
  }
  art.onclick = n?.album?.id ? () => navigate('album', n.album.id) : null;
  art.style.cursor = n?.album?.id ? 'pointer' : '';
  setIcon($('#playBtn'), n && !n.paused ? 'pause' : 'play');
  document.documentElement.classList.toggle('is-playing', !!n && !n.paused);
  $('#shufBtn').classList.toggle('on', !!n?.shuffle);
  $('#repBtn').classList.toggle('on', !!n?.repeat);
  $('#repBtn').classList.toggle('one', n?.repeat === 2);
  const rep = n ? n.repeat || 0 : null;
  if (S.repWas != null && rep != null && rep !== S.repWas && rep) repeatSpin($('#repBtn'), rep === 2);
  S.repWas = rep;
  A.shuf.classList.toggle('on', !!n?.shuffle);
  $('[data-amp="play"]', ampEl)?.classList.toggle('lit', !!n && !n.paused);
  $('[data-amp="pause"]', ampEl)?.classList.toggle('lit', !!n && n.paused && pos() > 500);
  $('[data-amp="stop"]', ampEl)?.classList.toggle('lit', !n || (n.paused && pos() <= 500));
  A.rep.classList.toggle('on', !!n?.repeat);
  A.rep.textContent = n?.repeat === 2 ? 'REP1' : 'REP';
  A.dev.textContent = n?.device || 'stereo';

  const dev = $('#deviceBtn'), devR = !dev.classList.contains('hidden') && dev.offsetWidth ? dev.getBoundingClientRect() : null;
  const onEngine = (useEngine() && n?.device === S.engine?.name) || (useApp() && !!n && n.device === S.appDeviceName) || (useWeb() && n?.source === 'sdk');
  const canHere = useApp() || useWeb() ? true : useEngine() ? S.engine?.state === 'ready' : !!S.deviceId;
  if (n?.source === 'remote' && !onEngine) {
    dev.classList.remove('hidden');
    dev.textContent = `On ${n.device}${canHere ? ' · Play here' : ''}`;
    dev.disabled = !canHere;
    dev.title = dev.textContent;
  } else dev.classList.add('hidden');
  if (n) {
    const remote = n.source === 'remote' && !onEngine;
    if (S.remoteWas != null && remote !== S.remoteWas) remote ? handoff($('#playBtn').getBoundingClientRect(), dev) : handoff(devR, $('#playBtn'));
    S.remoteWas = remote;
  }
  const kb = $('#ampKbps', ampEl); if (kb) kb.textContent = onEngine && useEngine() ? String(S.engine.streamKbps || S.engine.bitrate) : (n?.source === 'sdk' ? '256' : '---');
  const aa = A.art; if (aa && (n?.album?.image || '') !== aa.getAttribute('src')) aa.setAttribute('src', n?.album?.image || '');

  if ((n?.uri || null) !== S.likedUri) {
    checkLiked(n?.uri || null);
    syncLyricsForTrack();
    setTimeout(radioCheck, 2500);
    if (D.tab === 'queue') setTimeout(renderQueue, 400);
    if (D.tab === 'info') setTimeout(renderInfo, 300);
    if (FS.open) fsTrack();
    if (S.themeId === 'art') artTheme();
    if (CFG.amp.skin === 'art') ampArt();
    if (CFG.amp.plOpen) setTimeout(renderAmpPl, PLW.tab === 'queue' ? 500 : 0);
  }
  document.title = n ? `${n.name} · ${n.artists.map(a => a.name).join(', ')}` : 'Amplite';
  if (IS_APP) {
    // Sent on song / play-pause changes and on seeks (the song's start time moves), not every tick.
    const p = n ? pos() : 0, key = `${n?.uri}|${n?.paused}|${n ? Math.round((Date.now() - p) / 3000) : 0}`;
    if (key !== S.trayKey) {
      S.trayKey = key;
      window.amplite.nowPlaying(n ? {
        uri: n.uri, title: n.name, artist: n.artists.map(a => a.name).join(', '), album: n.album?.name || '',
        artistIds: n.artists.map(a => a.id || ''), artistNames: n.artists.map(a => a.name), albumId: n.album?.id || '',
        image: n.album?.image || '', duration: n.duration || 0, position: Math.round(p), paused: !!n.paused,
      } : { paused: true });
    }
  }
  if ('mediaSession' in navigator && n && navigator.mediaSession.metadata?.title !== n.name) {
    try {
      navigator.mediaSession.metadata = new MediaMetadata({ title: n.name, artist: n.artists.map(a => a.name).join(', '), album: n.album?.name || '', artwork: n.album?.image ? [{ src: n.album.image, sizes: '300x300' }] : [] });
    } catch {}
  }
  markPlaying();
}
function markPlaying() {
  if (mainHidden()) { S.markDirty = true; return; } // done when the window is shown again
  S.markDirty = false;
  const uri = S.now?.uri;
  for (const r of document.querySelectorAll('.trow')) { const on = !!uri && r.dataset.uri === uri; if (on === r.classList.contains('playing')) continue; r.classList.toggle('playing', on); r.querySelector('.eq')?.remove(); if (on) r.querySelector('.tnum span')?.insertAdjacentHTML('afterend', BARS); }
}
const TB = {};
function tickBar() {
  wantBeat();
  if (S.now) PLUS.nearEnd(S.now, S.now.duration - pos());
  // The next line is due before the regular tick comes round: be there on time.
  if (S.now && !S.now.paused && !TB.soon) {
    const p = lyrPos() + LYR_LEAD, next = [LK.lyrId === S.now.id ? LK.lines : [], D.cur === S.now.id ? D.lines : []].map(l => l.find(x => x.t > p)?.t ?? Infinity), ms = Math.min(...next) - p;
    if (ms < 245) TB.soon = setTimeout(() => { TB.soon = 0; tickBar(); }, ms + 4);
  }
  if (!TB.cur) { TB.cur = $('#tCur'); TB.dur = $('#tDur'); TB.seek = $('#seek'); }
  if (D.lines.length) tickLyrics();
  if (S.ampRep) ampRepeatTick(S.now, pos(), S.now?.duration || 0);
  if (mainHidden()) return;
  if (FS.open) fsTick();
  if (S.lookId && S.lookId !== 'stock') lookTick();
  const n = S.now, d = n?.duration || 0, p = pos();
  if (!S.seeking) { setText(TB.cur, fmt(p)); setRange(TB.seek, d ? p / d : 0); }
  setText(TB.dur, fmt(d));
}
// Volume, accent and EQ state for local apps (Stream Deck plugin, Mantel). Only sent when they change.
function sendExtra() {
  if (!IS_APP) return;
  const accent = themeColor('accent');
  const eq = { available: eqAvailable(), on: !!CFG.eq.enabled, preset: CFG.eq.preset || 'custom' };
  // The tray card wears the same look and colors as the app.
  const cs = getComputedStyle(document.documentElement), hex = k => { const v = themeColor(k); return /^#[0-9a-f]{6}$/i.test(v) ? v : ''; };
  const theme = { bg: hex('bg'), panel: hex('panel'), elev: hex('elev'), text: hex('text'), muted: hex('muted'), accent: hex('accent'), onAccent: hex('on-accent'),
    font: getComputedStyle(document.body).fontFamily.slice(0, 200), display: cs.getPropertyValue('--lk-display').trim().slice(0, 200),
    fontUrl: $('#lookFont')?.href || '', look: S.lookId || 'stock' };
  const n = S.now, play = { shuffle: !!n?.shuffle, repeat: n?.repeat || 0, device: n?.device || '' };
  const key = Math.round(S.volume * 100) + accent + JSON.stringify(eq) + (S.liked ? 'L' : '') + JSON.stringify(theme) + JSON.stringify(play);
  if (key === S.extraKey) return; S.extraKey = key;
  window.amplite.playerExtra?.({
    volume: Math.round(S.volume * 100), accent: /^#[0-9a-f]{6}$/i.test(accent) ? accent : '', liked: !!S.liked, theme, ...play,
    eq: { ...eq, presets: Object.entries(EQ_PRESETS).map(([k, [n]]) => [k, n]) },
  });
}
// From the local API: "on", "off", or a preset name ("bass", "vocal", ...). Picking a preset turns the EQ on.
function eqCommand(c) {
  if (c === 'on' || c === 'off') { setK('eq.enabled', c === 'on'); return; }
  if (!EQ_PRESETS[c]) return;
  CFG.eq.gains = [...EQ_PRESETS[c][1]]; CFG.eq.enabled = true; setK('eq.preset', c);
}
function syncVolume() {
  sendExtra();
  setRange($('#vol'), S.volume);
  setRange(A.vol, S.volume);
  setIcon($('#muteBtn'), S.volume === 0 ? 'mute' : 'volume');
}

/* ---------------- views ---------------- */
// Stats lives in its own file and loads only when opened.
async function viewStats(el, _arg, alive) {
  if (!IS_APP) { el.innerHTML = '<div class="pad"><p class="note">Stats are available in the desktop app.</p></div>'; return; }
  const m = await import('./stats.js');
  if (!alive()) return;
  await m.viewStats(el, { histItems, meName: S.me?.display_name || S.me?.id || '', api, bgApi: (p, o = {}) => api(p, { ...o, bg: true }), rateLimited, store, svg, esc, img, playUris: uris => playUris(uris, 0), alive,
    resolveRec, toast, navigate, needsEditPermission, removeFromPlaylist, queuePl: store.get('queuePl', ''), openWrapped: () => openWrapped(),
    playlist: id => S.playlists?.find(p => p?.id === id), canEdit: id => { const p = S.playlists?.find(x => x?.id === id); return !!p && canEdit(p); },
    savePlaylist: async (name, desc, uris) => { const pl = await api('/me/playlists', { method: 'POST', body: { name, description: desc, public: false } }); await api(`/playlists/${pl.id}/items`, { method: 'POST', body: { uris: uris.slice(0, 100) } }); refreshPlaylists(); return pl; } });
}
// Library: saved albums and artists you follow.
// Every playlist you have, as a big grid: filter, sort, and the "made by you / followed" split.
async function viewPlaylists(el, _arg, alive) {
  if (!S.playlists?.length) { await loadPlaylists().catch(() => {}); if (!alive()) return; }
  const all = (S.playlists || []).filter(Boolean);
  const kinds = { all: () => true, mine: p => p.owner?.id === S.me?.id, followed: p => p.owner?.id !== S.me?.id && !p.collaborative && !p._made, collab: p => p.collaborative === true, made: p => !!p._made };
  const count = k => all.filter(kinds[k]).length;
  let tab = store.get('plsTab', 'all'); if (!kinds[tab] || (tab !== 'all' && !count(tab))) tab = 'all';
  const chip = (k, label) => count(k) || k === 'all' ? `<button class="${tab === k ? 'on' : ''}" data-plstab="${k}">${label} <em>${count(k)}</em></button>` : '';
  el.innerHTML = `<div class="pad lib pls"><header class="lib-head"><div><h1>Playlists</h1></div>
      <div class="pls-acts"><button class="btn primary" data-pls="new">${svg('plus')} New playlist</button>${IS_APP ? `<button class="btn ctl" data-pls="ai">${svg('sparkle')} Make a playlist</button>` : ''}${IS_APP ? `<button class="btn ctl" data-pls="smart" title="Playlists that fill themselves from rules">${svg('wand')} Smart playlist</button><button class="btn ctl" data-pls="import" title="Bring a playlist over from YouTube or Apple Music">${svg('import')} Import</button>` : ''}<button class="btn ctl" data-pls="rated" title="Songs you’ve rated, best first">${svg('star')} Top rated</button><button class="btn ctl" data-pls="health" title="Find songs that won’t play and duplicates">${svg('check')} Health check</button><button class="btn ctl" data-pls="blend" title="Spotify hides Blends and Daylists from apps. Paste a link to add one">${svg('plus')} Add a Blend</button></div></header>
    <form class="pls-add" id="plsAdd" hidden><div><b>Add a Blend or Spotify mix</b><span class="muted">Spotify doesn’t share Blends, Daylists or made-for-you mixes with apps, so Amplite can’t see them on its own. In Spotify, open the playlist, choose Share › Copy link, and paste it here. Blends you play in Spotify or on your phone get added automatically.</span></div>
      <input id="plsAddIn" type="text" placeholder="https://open.spotify.com/playlist/…" autocomplete="off" spellcheck="false"><button class="btn primary" type="submit">Add</button></form>
    <div class="lib-ctl pls-ctl"><div class="seg st-range">${chip('all', 'All')}${chip('mine', 'Made by you')}${chip('followed', 'Followed')}${chip('collab', 'Collaborative')}${chip('made', 'Blends & Spotify mixes')}</div>
      <span class="flex1"></span><div class="filter-box">${svg('search')}<input id="plsFilter" type="search" placeholder="Filter playlists" autocomplete="off" spellcheck="false"></div>
      <select id="plsSort" title="Sort"><option value="spotify">Recently played</option><option value="name">Name</option><option value="songs">Most songs</option><option value="owner">Owner</option></select></div>
    <div class="grid lib-grid" id="plsGrid"></div></div>`;
  const sortSel = $('#plsSort'); sortSel.value = store.get('plsSort', 'spotify'); if (!sortSel.value) sortSel.value = 'spotify';
  const n = p => p.items?.total ?? p.tracks?.total ?? 0;
  const draw = () => {
    const q = ($('#plsFilter')?.value || '').trim().toLowerCase(), by = sortSel.value;
    let items = all.filter(kinds[tab]);
    if (q) items = items.filter(p => `${p.name} ${p.owner?.display_name || ''} ${p.description || ''}`.toLowerCase().includes(q));
    if (by === 'name') items = [...items].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }));
    else if (by === 'songs') items = [...items].sort((a, b) => n(b) - n(a));
    else if (by === 'owner') items = [...items].sort((a, b) => (a.owner?.display_name || '').localeCompare(b.owner?.display_name || '') || a.name.localeCompare(b.name));
    const liked = !q && (tab === 'all' || tab === 'mine') ? `<div class="card" data-open="liked:" ${pinAttr({ type: 'liked', id: '', uri: '', name: 'Liked Songs' })}><div class="art liked-art pls-liked">${svg('heart')}</div><div class="card-title">Liked Songs</div><div class="card-sub">Your saved songs</div></div>` : '';
    const cards = items.map(p => card({ kind: 'playlist', id: p.id, uri: p.uri, title: p.name, sub: p._made ? (blendName(p.name) ? 'Blend' : 'Made by Spotify') : [n(p) ? `${n(p).toLocaleString()} song${n(p) === 1 ? '' : 's'}` : '', p.owner?.id === S.me?.id ? '' : `by ${p.owner?.display_name || 'Spotify'}`].filter(Boolean).join(' · ') || 'Playlist', image: img(p.images, 300) })).join('');
    $('#plsGrid').innerHTML = liked + cards || `<p class="muted">${q ? 'No playlists match.' : tab === 'made' ? 'Paste a Blend’s link with “Add a Blend”, or play one in Spotify, and it shows up here.' : all.length ? 'Nothing here.' : 'Playlists you make or follow in Spotify show up here.'}</p>`;
  };
  draw();
  let ft; $('#plsFilter').addEventListener('input', () => { clearTimeout(ft); ft = setTimeout(draw, 80); });
  sortSel.onchange = () => { store.set('plsSort', sortSel.value); draw(); };
  el.querySelector('.pls-ctl').addEventListener('click', e => { const b = e.target.closest('[data-plstab]'); if (b && b.dataset.plstab !== tab) { tab = b.dataset.plstab; store.set('plsTab', tab); el.querySelectorAll('[data-plstab]').forEach(x => x.classList.toggle('on', x === b)); draw(); } });
  el.querySelector('.pls-acts').addEventListener('click', e => { const b = e.target.closest('[data-pls]'); if (!b) return; const a = b.dataset.pls;
    if (a === 'new') $('#newPlBtn')?.click(); else if (a === 'ai') $('#aiPlBtn')?.click(); else if (a === 'health') navigate('health', '');
    else if (a === 'smart') openSmartPl(); else if (a === 'import') openImportPl(); else if (a === 'rated') navigate('rated', '');
    else if (a === 'blend') { const f = $('#plsAdd'); f.hidden = !f.hidden; if (!f.hidden) $('#plsAddIn').focus(); } });
  $('#plsAdd').addEventListener('submit', async e => {
    e.preventDefault(); const id = parsePlLink($('#plsAddIn').value);
    if (!id) return toast('That doesn’t look like a Spotify playlist link.');
    if (isMade(id) || S.playlists?.some(p => p?.id === id)) return toast('That one’s already in your playlists.');
    const b = e.submitter; if (b) b.disabled = true;
    const ok = await addMade(id).finally(() => { if (b) b.disabled = false; });
    if (ok && alive()) { store.set('plsTab', 'made'); viewPlaylists(el, _arg, alive); }
  });
}
async function viewLibrary(el, _arg, alive) {
  const [albums, artists] = await Promise.all([
    pageAll('/me/albums', { limit: 50 }, 600).catch(() => null),
    (async () => { // followed artists use cursor paging
      let out = [], url = '/me/following', query = { type: 'artist', limit: 50 };
      for (let i = 0; i < 12; i++) {
        const d = await api(url, { query }); const a = d?.artists; if (!a) break;
        out = out.concat(a.items || []); if (!a.next || !a.cursors?.after) break;
        query = { type: 'artist', limit: 50, after: a.cursors.after };
      }
      return out;
    })().catch(e => { if (e?.status === 403 || e?.status === 401) S.libNeedsFollow = !(store.get('token')?.scope || '').includes('user-follow-read'); return null; }),
  ]);
  if (!alive()) return;
  const tab = store.get('libTab', 'albums');
  const al = (albums || []).map(i => i.album).filter(Boolean), ar = artists || [];
  const sec = (k, label, n) => `<button class="${tab === k ? 'on' : ''}" data-libtab="${k}">${label}${n != null ? ` <em>${n}</em>` : ''}</button>`;
  el.innerHTML = `<div class="pad lib"><header class="lib-head"><h1>Your library</h1>
      <div class="lib-ctl"><div class="seg st-range">${sec('albums', 'Albums', albums ? al.length : null)}${sec('artists', 'Artists', artists ? ar.length : null)}</div>
      <div class="filter-box">${svg('search')}<input id="libFilter" type="search" placeholder="Filter" autocomplete="off" spellcheck="false"></div>
      <button class="btn ctl" data-open="backlog:">${svg('backlog')} Backlog</button>
      <select id="libSort" title="Sort"><option value="recent">Recently added</option><option value="name">Name</option>${tab === 'albums' ? '<option value="artist">Artist</option>' : ''}</select></div></header>
    <div class="grid lib-grid" id="libGrid"></div></div>`;
  const sortSel = $('#libSort'); sortSel.value = store.get('libSort:' + tab, 'recent'); if (!sortSel.value) sortSel.value = 'recent';
  const draw = () => {
    const q = ($('#libFilter')?.value || '').trim().toLowerCase(), by = sortSel.value;
    let items = tab === 'albums'
      ? al.map((a, i) => ({ i, html: () => card({ kind: 'album', id: a.id, uri: a.uri, title: a.name, sub: a.artists?.map(x => x.name).join(', '), image: img(a.images, 300) }), name: a.name, artist: a.artists?.[0]?.name || '', q: `${a.name} ${a.artists?.map(x => x.name).join(' ')}`.toLowerCase() }))
      : ar.map((a, i) => ({ i, html: () => card({ kind: 'artist', id: a.id, uri: a.uri, title: a.name, sub: 'Artist', image: img(a.images, 300), round: true }), name: a.name, artist: a.name, q: a.name.toLowerCase() }));
    if (q) items = items.filter(x => x.q.includes(q));
    if (by === 'name') items.sort((a, b) => a.name.localeCompare(b.name));
    if (by === 'artist') items.sort((a, b) => a.artist.localeCompare(b.artist) || a.name.localeCompare(b.name));
    const failed = tab === 'albums' ? !albums : !artists;
    $('#libGrid').innerHTML = items.length ? items.map(x => x.html()).join('')
      : tab === 'artists' && failed && S.libNeedsFollow ? `<div class="empty small"><p>Amplite needs permission to see the artists you follow.</p><button class="pill-btn" data-allow-login>Allow</button></div>`
      : `<p class="muted">${failed ? 'Couldn’t load this from Spotify. Try again in a minute.' : q ? 'Nothing matches.' : tab === 'albums' ? 'Albums you save in Spotify show up here.' : 'Artists you follow show up here.'}</p>`;
  };
  draw();
  let ft; $('#libFilter').addEventListener('input', () => { clearTimeout(ft); ft = setTimeout(draw, 80); });
  sortSel.onchange = () => { store.set('libSort:' + tab, sortSel.value); draw(); };
  $('#libGrid').addEventListener('click', e => { if (e.target.closest('[data-allow-login]')) login(); });
  el.querySelector('.lib-ctl').addEventListener('click', e => { const b = e.target.closest('[data-libtab]'); if (b && b.dataset.libtab !== tab) { store.set('libTab', b.dataset.libtab); navigate('library', '', false); } });
}
/* ---------------- 1.46: smart playlists, import, concerts, top rated, release radar ---------------- */
const smartMod = () => import('./smart.js');
const smartCtx = () => ({ S, api, store, toast, esc, svg, navigate, pageAll, norm, histItems, rateLimited, playlistChanged, refreshPlaylists: () => loadPlaylists(),
  isBlocked: PLUS.isBlocked, ratingOf: PLUS.ratingOf, features: PLUS.features, featureOf: PLUS.featureOf });
async function openSmartPl(id) { (await smartMod()).openSmart(smartCtx(), id); }
async function openImportPl() { (await import('./importer.js')).openImport({ api, norm, toast, navigate, addToPlaylist, esc, svg, refreshPlaylists: () => loadPlaylists() }); }
let CONCERTS = null, SETLISTS = null, BACKLOG = null;
async function backlogMod() {
  return BACKLOG ||= (await import('./backlog.js')).makeBacklog({ store, toast, esc, svg, img, api, pageAll, histItems, navigate, since: t => sinceStr(t), playContext, addManyToQueue });
}
async function setlistsMod() {
  return SETLISTS ||= (await import('./setlists.js')).makeSetlists({ S, CFG, store, toast, esc, svg, navigate, histItems, setK, api, norm, addToPlaylist, playUris: (u, i) => playUris(u, i), refreshPlaylists: () => loadPlaylists(), isBlocked: PLUS.isBlocked });
}
async function concertsMod() {
  return CONCERTS ||= (await import('./concerts.js')).makeConcerts({ S, CFG, store, toast, esc, svg, navigate, histItems, setK, IS_APP, isBlocked: PLUS.isBlocked, since: t => sinceStr(t), openSettings });
}
// Top rated: every song you've given stars to, best first, with a filter by stars.
async function viewRated(el, _a, alive) {
  const all = PLUS.rated(), min = store.get('ratedMin', 1);
  const list = all.filter(r => r.stars >= min).sort((a, b) => b.stars - a.stars || (b.at || 0) - (a.at || 0));
  const ids = list.map(r => r.uri.split(':')[2]).filter(Boolean);
  const got = new Map();
  for (let i = 0; i < ids.length; i += 50) {
    try { const d = await api('/tracks', { query: { ids: ids.slice(i, i + 50).join(','), market: 'from_token' } }); for (const t of d?.tracks || []) { const n = norm(t); if (n) got.set(n.uri, n); } }
    catch (e) { if (e.status === 429) break; }
    if (!alive()) return;
  }
  const tracks = list.map(r => got.get(r.uri) || { uri: r.uri, id: r.uri.split(':')[2], name: r.name, artists: [{ name: r.artist, id: r.artistId }], album: { id: r.albumId, name: '', image: r.image }, duration: 0, playable: true });
  S.hero = { tracks, context: null };
  el.innerHTML = hero({ art: `<div class="hero-art rated-art">${svg('star')}</div>`, kind: 'Your ratings', title: 'Top rated',
      desc: 'Songs you’ve given stars to. Rate any song from its right-click menu, the star in the player bar, or Alt+1 to 5.',
      meta: `${all.length} rated song${all.length === 1 ? '' : 's'}`, tools: tracks.length > 0,
      extra: `<div class="seg st-range rated-min">${[[1, 'All'], [3, '★★★+'], [4, '★★★★+'], [5, '★★★★★']].map(([v, t]) => `<button data-rated-min="${v}" class="${v === min ? 'on' : ''}">${t}</button>`).join('')}</div>${tracks.length ? `<button class="pill-btn ghost" id="ratedSave">${svg('listadd')} Save as playlist</button>` : ''}` })
    + `<div class="pad">${tracks.length ? trackTable(tracks) : `<div class="empty"><h2>${all.length ? 'Nothing at that many stars yet' : 'No ratings yet'}</h2><p>Right-click a song and choose Rate, or press Alt+1 to 5 while it plays.</p></div>`}</div>`;
  if (tracks.length) initListTools();
  el.querySelector('.rated-min')?.addEventListener('click', e => { const b = e.target.closest('[data-rated-min]'); if (b) pill(b.parentElement, 'button.on', () => { store.set('ratedMin', +b.dataset.ratedMin); navigate('rated', '', false); }); });
  const sv = $('#ratedSave'); if (sv) sv.onclick = async () => {
    sv.disabled = true;
    try {
      const name = min > 1 ? `Top rated · ${'★'.repeat(min)}${min < 5 ? '+' : ''}` : 'Top rated';
      const pl = await api('/me/playlists', { method: 'POST', body: { name, public: false, description: 'Songs you rated in Amplite, best first.' } });
      const uris = tracks.filter(t => t.playable).map(t => t.uri);
      for (let i = 0; i < uris.length; i += 100) await addToPlaylist(pl.id, uris.slice(i, i + 100));
      loadPlaylists().catch(() => {});
      toast(`Created “${name}” with ${uris.length} songs`, { label: 'Open', run: () => navigate('playlist', pl.id) });
    } catch (e) { toast(`Couldn’t save it (${e.message}).`); } finally { sv.disabled = false; }
  };
}
// Release Radar: every Friday, one playlist in your Spotify with the newest songs from the artists you
// follow and play most (what New releases finds), refreshed in place like Discover Mix.
const fridayOf = (d = new Date()) => { const x = new Date(d); x.setHours(12, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 2) % 7)); return x.toISOString().slice(0, 10); };
const rrKey = () => 'radarPl:' + (S.me?.id || '');
const RR = { busy: false };
async function radarMake({ quiet = true, force = false } = {}) {
  if (RR.busy || !S.me || rateLimited()) return;
  const st = store.get(rrKey(), null) || {}, week = fridayOf();
  if (!force && st.week === week) return;
  const items = nrGet().items, recent = d => items.filter(x => Date.now() - relTime(x.date) < d * 864e5);
  let picks = recent(7); if (picks.length < 6) picks = recent(14);
  if (!picks.length) return quiet ? null : toast('No new releases from your artists in the last two weeks.');
  RR.busy = true;
  try {
    const uris = [], names = new Set();
    for (const x of picks.slice(0, 40)) {
      if (uris.length >= 60) break;
      let d; try { d = await api(`/albums/${x.id}/tracks`, { bg: true, query: { limit: 50 } }); } catch (e) { if (e.status === 429) break; continue; }
      // Singles and EPs come whole; from an album, its first songs.
      const songs = (d?.items || []).filter(t => !PLUS.isBlocked(t)).slice(0, x.type === 'album' || x.type === 'compilation' ? 2 : 4);
      for (const t of songs) { const k = (t.name || '').toLowerCase() + '|' + (t.artists?.[0]?.id || ''); if (names.has(k)) continue; names.add(k); uris.push(t.uri); }
    }
    if (!uris.length) return;
    const desc = `New songs from artists you follow and play most, made by Amplite every Friday. Week of ${new Date(week + 'T12:00:00').toLocaleDateString([], { month: 'long', day: 'numeric' })}.`;
    let id = st.plId;
    if (id) { try { await api(`/playlists/${id}/items`, { method: 'PUT', body: { uris: uris.slice(0, 100) } }); await api(`/playlists/${id}`, { method: 'PUT', body: { description: desc } }).catch(() => {}); playlistChanged(id); } catch (e) { if (e.status !== 404 && e.status !== 403) throw e; id = null; } }
    if (!id) { const pl = await api('/me/playlists', { method: 'POST', body: { name: 'Release Radar', description: desc, public: false } }); id = pl.id; await api(`/playlists/${id}/items`, { method: 'POST', body: { uris: uris.slice(0, 100) } }); loadPlaylists().catch(() => {}); }
    store.set(rrKey(), { week, plId: id, at: Date.now(), n: uris.length });
    toast(`Your Release Radar is ready: ${uris.length} new songs`, { label: 'Open', run: () => navigate('playlist', id) });
    if (S.cur?.name === 'releases') { const b = $('#rrOpen'); if (b) { b.hidden = false; b.dataset.open = 'playlist:' + id; pop(b); } }
  } catch (e) { if (!quiet) toast(`Couldn’t make the Release Radar (${e.message}).`); } finally { RR.busy = false; }
}
const PODS = { on: null, key: '' }; // the Podcasts page (podcasts.js) hears about what's playing while it's open
const VIEWS = { friends: async (el, _a, alive) => (await import('./friends.js')).viewFriends(el, { store, esc, svg, toast, api, resolveRec, playUris: u => playUris(u, 0), navigate, refreshPlaylists, needsEditPermission, rateLimited }, alive), timeline: async (el, _a, alive) => (await import('./timeline.js')).viewTimeline(el, {
    histItems, pool, resolveRec, playUris, api, toast, esc, svg, store, navigate, needsEditPermission, refreshPlaylists,
    forgetHistory: () => {},
    searchFor: q => { $('#searchInput').value = q; SR.kind = 'all'; navigate('search'); } }, alive), health: async (el, arg) => (await import('./health.js')).viewHealth(el, {
    api, pageAll, norm, img, findDuplicates, editablePlaylists, addToPlaylist, removeFromPlaylist, rewritePlaylist, needsEditPermission,
    toast, esc, svg, store, rateLimited, recKey, sameArtist, since: t => sinceStr(t) }, arg), history: async (el, _a, alive) => (await import('./history.js')).viewHistory(el, { histItems, esc, svg, toast, navigate, resolveRec, playUris, isPrivate: PLUS.isPrivate }, alive),
    concerts: async (el, _a, alive) => (await concertsMod()).view(el, alive), rated: viewRated,
    setlists: async (el, arg, alive) => (await setlistsMod()).view(el, arg, alive),
    backlog: async (el, _a, alive) => (await backlogMod()).view(el, alive),
    podcasts: async (el, arg, alive) => { if (!CFG.ui.podcasts) return navigate('home', '', false); (await import('./podcasts.js')).viewPodcasts(el, arg, {
      api, pageAll, img, esc, svg, toast, navigate, startPlayback, togglePlay, store, S, pos, fmt, needsScope, login, onEpisode: f => { PODS.on = f; } }, alive); },
    discover: viewDiscover, releases: viewReleases, library: viewLibrary, playlists: viewPlaylists, home: viewHome, search: viewSearch, liked: viewLiked, playlist: viewPlaylist, album: viewAlbum, artist: viewArtist, stats: viewStats };
let navToken = 0;

async function navigate(name, arg = '', push = true) {
  if (!VIEWS[name]) return;
  // Remember how far down you were, so Back / Forward return you to the same spot.
  if (S.cur) S.cur.scroll = $('#view').scrollTop;
  if (push && S.cur && !(S.cur.name === name && S.cur.arg === arg)) { S.back.push(S.cur); S.fwd = []; }
  const restore = push ? 0 : (S.restoreScroll || 0); S.restoreScroll = 0;
  const at = v => $$('.nav-item').findIndex(b => b.dataset.view === v), was = at(S.cur?.name), to = at(name);
  const move = S.going || (was >= 0 && to >= 0 ? (to === was ? 'in' : to > was ? 'down' : 'up') : 'right'); S.going = '';
  const typing = name === 'search' && S.cur?.name === 'search'; // new results for the same page just appear
  S.cur = { name, arg };
  dropCover();
  pill($('.nav'), '.nav-item.active', () => $$('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.view === name || (b.dataset.also || '').split(' ').includes(name))));
  $$('.pl-item').forEach(b => b.classList.toggle('active', name === 'playlist' && b.dataset.id === arg));
  markFolderActive();
  $('#searchWrap').classList.toggle('hidden', name !== 'search');
  $('#backBtn').disabled = !S.back.length;
  $('#fwdBtn').disabled = !S.fwd.length;
  const el = $('#view'), tok = ++navToken, alive = () => tok === navToken;
  if (push) el.scrollTop = 0;
  S.lists = []; S.hero = null; S.pl = null; closeAddSongs(); SEL.li = null; SEL.idx.clear(); SEL.anchor = null; $('#view').onscroll = drawListsSoon;
  // Pages that load quickly (most, thanks to the cache) never flash a spinner; new pages fade in.
  // A page that has already drawn something (and is only filling in the rest) is never covered by it.
  const before = el.firstElementChild;
  const spin = setTimeout(() => { if (alive() && el.firstElementChild === before) el.innerHTML = '<div class="loading"><span></span><span></span><span></span></div>'; }, 120);
  try { await VIEWS[name](el, arg, alive); if (name === 'playlist' && alive() && store.get('smart', [])?.length) smartMod().then(m => alive() && m.decorate(smartCtx(), el, arg)); }
  catch (e) {
    if (alive()) {
      el.innerHTML = `<div class="empty"><h2>Couldn't load that</h2><p>${esc(e.message)}</p><button class="pill-btn" data-nav-retry>Try again</button></div>`;
      el.querySelector('[data-nav-retry]')?.addEventListener('click', () => { if (name === 'artist') ART.delete(arg); navigate(name, arg, false); });
    }
  }
  clearTimeout(spin);
  S.navAt = Date.now();
  trimIfBig();
  if (alive()) {
    markPlaying();
    if (!restore && /^(playlist|album|liked)$/.test(name)) setTimeout(() => { if (alive()) rowShine(el.querySelector('.trow.playing')); }, 120); // long lists draw in chunks
    if (restore) { let n = 0; const go = () => { if (!alive()) return; el.scrollTop = restore; if (el.scrollTop < restore - 2 && ++n < 30) requestAnimationFrame(go); }; go(); } // long lists draw in chunks
    else if (!typing) pageIn(el, move);
  }
}
// The same side-button press can arrive both as a mouse click and as a Windows app command; act on whichever comes first.
const NAVM = { at: 0, src: '' };
function navFrom(src, d) { const now = Date.now(); if (NAVM.src && NAVM.src !== src && now - NAVM.at < 400) return; NAVM.at = now; NAVM.src = src; navCmd(d); }
function overlayOpen() { return FS.open || plDialogOpen() || AS.open || !$('#settings').classList.contains('hidden') || !!document.querySelector('.wr, .modal:not(.hidden)'); }
function navCmd(d) {
  if (overlayOpen()) { if (d === 'back') document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); return; }
  d === 'back' ? goBack() : goFwd();
}
function mouseNav(e) {
  if (e.button !== 3 && e.button !== 4) return;
  e.preventDefault(); e.stopPropagation();
  if (e.type !== 'mouseup') return;
  navFrom('mouse', e.button === 3 ? 'back' : 'forward');
}
function goBack() { if (!S.back.length) return; S.going = 'left'; S.cur.scroll = $('#view').scrollTop; S.fwd.push(S.cur); const v = S.back.pop(); S.restoreScroll = v.scroll || 0; S.cur = null; navigate(v.name, v.arg, false); }
function goFwd() { if (!S.fwd.length) return; S.going = 'right'; S.cur.scroll = $('#view').scrollTop; S.back.push(S.cur); const v = S.fwd.pop(); S.restoreScroll = v.scroll || 0; S.cur = null; navigate(v.name, v.arg, false); }

const pinAttr = o => `data-pinfo="${esc(JSON.stringify({ type: o.type, id: o.id, uri: o.uri, name: o.name, image: o.image || '' }))}"`;
function card({ kind, id, uri, title, sub, image, round }) {
  return `<div class="card ${round ? 'round' : ''}" draggable="true" data-open="${kind}:${esc(id)}" ${pinAttr({ type: kind, id, uri, name: title, image })}>
    <div class="art">${image ? `<img src="${esc(image)}" alt="" loading="lazy">` : `<div class="ph">${svg('music')}</div>`}
      <button class="card-play" data-play="${esc(uri)}" title="Play">${svg('play')}</button></div>
    <div class="card-title">${esc(title)}</div><div class="card-sub">${esc(sub || '')}</div></div>`;
}

function trackRow(t, i, { showAlbum, showArt, removable, li }) {
  if (!t) return `<div class="trow-ph" aria-hidden="true"><i></i><b></b></div>`; // still loading
  const cls = `${t.playable ? '' : ' dim'}${li != null && SEL.li === li && SEL.idx.has(i) ? ' sel' : ''}${S.now?.uri === t.uri ? ' playing' : ''}${PLUS.isBlocked(t) ? ' blocked' : ''}`;
  const L = li != null ? S.lists[li] : null, tk = L && (L.sort === 'bpm' || L.sort === 'key' || L.sort === 'dj') ? PLUS.tempoLabel(PLUS.featureOf(t.id)) : '';
  return `<div class="trow${cls}" draggable="true" data-idx="${i}" data-uri="${esc(t.uri)}">
      <div class="tnum"><span>${i + 1}</span>${S.now?.uri === t.uri ? BARS : ''}${svg('play')}</div>
      <div class="tmain">${showArt && t.album?.image ? `<img src="${esc(t.album.image)}" alt="" loading="lazy" decoding="async">` : ''}
        <div class="ttext"><div class="tname">${esc(t.name)}</div><div class="tartist">${artistLinks(t.artists)}</div></div></div>
      ${showAlbum ? `<div class="talbum">${t.album?.id ? `<a data-open="album:${esc(t.album.id)}">${esc(t.album.name)}</a>` : esc(t.album?.name || '')}</div>` : ''}
      <div class="tdur">${tk ? `<span class="t-bpm">${esc(tk)}</span>` : ''}${rateChip(t.uri)}${removable ? `<button class="trm" data-rm title="Remove from this playlist">${svg('minus')}</button>` : ''}${fmt(t.duration)}</div></div>`;
}
const rateChip = uri => { const r = PLUS.ratingOf(uri); return r ? `<span class="t-rate" title="${r} star${r > 1 ? 's' : ''}">${'★'.repeat(r)}</span>` : ''; };
const rowTrack = row => S.lists[+row.closest('.tracks')?.dataset.list]?.tracks[+row.dataset.idx] || null;
const trackRows = (tracks, L, offset = 0) => tracks.map((t, j) => trackRow(t, j + offset, L)).join('');
// Long lists only keep the rows around what you can see in the page; the rest is empty space of the
// right height. A 10,000-song list scrolls like a 50-song one.
//   L.tracks  what's listed, in order        L.show   indexes left by the filter (null = all)
//   L.total   songs still arriving included  L.win    [from, to) of the rows drawn now (long lists only)
const LONG_LIST = 150, ROW_H = 56, ROWS_EXTRA = 14;
function trackTable(tracks, { context = null, showAlbum = true, showArt = true, removable = false, total = 0 } = {}) {
  const li = S.lists.length, L = { tracks, orig: tracks, context, showAlbum, showArt, removable, li, total, show: null, win: null };
  S.lists.push(L);
  const long = isLong(L);
  if (long) queueMicrotask(() => drawList(L, true)); // the page puts this HTML in right after
  return `<div class="tracks ${showAlbum ? '' : 'no-album'}" data-list="${li}">
    <div class="thead"><span>#</span><span>Title</span>${showAlbum ? '<span>Album</span>' : ''}<span class="tdur">${svg('clock')}</span></div>
    <div class="tbody${long ? ' long' : ''}">${long ? '' : trackRows(tracks, L)}</div>
  </div>`;
}
const isLong = L => Math.max(L.total || 0, L.tracks.length) > LONG_LIST;
const listCount = L => L.show ? L.show.length : Math.max(L.tracks.length, L.total || 0);
function listBody(L) {
  if (S.lists[L.li] !== L) return null; // the page changed
  if (!L.body?.isConnected) L.body = $(`.tracks[data-list="${L.li}"] .tbody`);
  return L.body;
}
function drawList(L, fresh = false) {
  const body = listBody(L); if (!body) return;
  if (!isLong(L)) {
    if (L.win) { L.win = null; body.classList.remove('long'); body.style.padding = ''; fresh = true; }
    if (fresh) body.innerHTML = trackRows(L.tracks, L);
    const on = L.show && new Set(L.show);
    for (const row of body.children) row.hidden = !!on && !on.has(+row.dataset.idx);
    return;
  }
  body.classList.add('long');
  const view = $('#view'), n = listCount(L), top = view.getBoundingClientRect().top - body.getBoundingClientRect().top;
  const first = Math.floor(top / ROW_H), last = Math.ceil((top + view.clientHeight) / ROW_H), fit = x => Math.max(0, Math.min(n, x));
  let [a, b] = L.win || [0, 0];
  if (!fresh && L.win && b <= n && a <= fit(first - 4) && b >= fit(last + 4)) { if (L.n !== n) { L.n = n; body.style.padding = `${a * ROW_H}px 0 ${(n - b) * ROW_H}px`; } return; }
  let na = fit(first - ROWS_EXTRA), nb = Math.max(na, fit(last + ROWS_EXTRA));
  // While you drag a song the row under the mouse has to stay, so rows are only added.
  if (!fresh && L.win && document.documentElement.classList.contains('dragging-songs')) { na = Math.min(na, a); nb = Math.max(nb, b); }
  const html = (x, y) => { let h = ''; for (let k = x; k < y; k++) { const i = L.show ? L.show[k] : k; h += trackRow(L.tracks[i], i, L); } return h; };
  if (fresh || !L.win || na >= b || nb <= a) body.innerHTML = html(na, nb);
  else { // keep the rows that stay, so hover, focus and pictures aren't lost
    while (a < na) { body.firstElementChild.remove(); a++; }
    while (b > nb) { body.lastElementChild.remove(); b--; }
    if (na < a) body.insertAdjacentHTML('afterbegin', html(na, a));
    if (nb > b) body.insertAdjacentHTML('beforeend', html(b, nb));
  }
  L.win = [na, nb]; L.n = n;
  body.style.padding = `${na * ROW_H}px 0 ${(n - nb) * ROW_H}px`;
}
let drawT = 0;
function drawListsSoon() {
  if (drawT || !S.lists.some(isLong)) return;
  drawT = requestAnimationFrame(() => {
    drawT = 0;
    for (const L of S.lists) if (isLong(L)) drawList(L);
  });
}
// Puts more songs at the end of a list (search results, a song you added, the rest of a long playlist).
function addToList(L, more) {
  const from = L.tracks.length, own = L.tracks === L.orig, was = isLong(L);
  L.orig = L.orig.concat(more); L.tracks = own ? L.orig : L.tracks.concat(more);
  refilter(L);
  if (isLong(L)) {
    // Rows that were on screen as "still loading" get their songs.
    const [, b] = L.win || [0, 0]; drawList(L, !was || !L.win || !!L.show || b > from); return;
  }
  listBody(L)?.insertAdjacentHTML('beforeend', trackRows(more, L, from)); drawList(L);
}

/* ---- filter / sort / shuffle for the page's main track list ---- */
const SORTS = {
  default: ['Custom order', null],
  added: ['Recently added', (a, b) => (b.added || '').localeCompare(a.added || '')],
  title: ['Title', (a, b) => a.name.localeCompare(b.name)],
  artist: ['Artist', (a, b) => (a.artists[0]?.name || '').localeCompare(b.artists[0]?.name || '') || a.name.localeCompare(b.name)],
  album: ['Album', (a, b) => (a.album?.name || '').localeCompare(b.album?.name || '')],
  duration: ['Duration', (a, b) => a.duration - b.duration],
  rating: ['Your rating', (a, b) => PLUS.ratingOf(b.uri) - PLUS.ratingOf(a.uri)],
  bpm: ['Tempo (BPM)', (a, b) => (PLUS.featureOf(a.id)?.[0] || 999) - (PLUS.featureOf(b.id)?.[0] || 999)],
  key: ['Key', (a, b) => PLUS.keySort(PLUS.featureOf(a.id)) - PLUS.keySort(PLUS.featureOf(b.id)) || (PLUS.featureOf(a.id)?.[0] || 0) - (PLUS.featureOf(b.id)?.[0] || 0)],
  dj: ['DJ order', 'whole'], // the whole list at once (see PLUS.djOrder), and it plays in this order
};
function listToolsHTML() {
  return `<button class="icon-btn big-shuffle" data-hero-shuffle title="Shuffle play">${svg('shuffle')}</button>
    <div class="list-tools">
      <div class="filter-box">${svg('search')}<input id="listFilter" type="search" placeholder="Filter" autocomplete="off" spellcheck="false"></div>
      <button class="icon-btn" data-jump-now title="Go to the song that’s playing (J)">${svg('target')}</button>
      <select id="listSort" title="Sort">${Object.entries(SORTS).map(([k, [n]]) => `<option value="${k}">${n}</option>`).join('')}</select>
    </div>`;
}
const songText = t => t._q ??= `${t.name} ${t.artists.map(a => a.name).join(' ')} ${t.album?.name || ''}`.toLowerCase();
function refilter(L) {
  const q = L.li === 0 ? ($('#listFilter')?.value || '').trim().toLowerCase() : '';
  L.show = null; if (q) { L.show = []; L.tracks.forEach((t, i) => { if (songText(t).includes(q)) L.show.push(i); }); }
  if (L.li === 0) { const meta = $('#listCount'); if (meta) meta.textContent = q ? `${L.show.length} of ${L.tracks.length} songs match` : ''; }
}
function applyListFilter() { const L = S.lists[0]; if (!L || !listBody(L)) return; refilter(L); drawList(L, isLong(L)); }
async function applyListSort(key) {
  const L = S.lists[0]; if (!L || !listBody(L)) return;
  store.set('sort:' + S.cur?.name, key);
  L.sort = key;
  if (L.pending) { await L.pending; if (S.lists[0] !== L || L.sort !== key) return; } // sorting needs every song
  if (key === 'bpm' || key === 'key' || key === 'dj') {
    // Tempo and key are looked up the first time (and remembered), then the list sorts.
    const ids = L.orig.map(t => t.id).filter(Boolean), missing = ids.filter(id => !PLUS.featureOf(id)).length;
    if (missing > 40) toast(`Looking up tempo and key for ${missing.toLocaleString()} songs…`);
    await PLUS.features(ids);
    if (S.lists[0] !== L || L.sort !== key) return;
  }
  const cmp = SORTS[key]?.[1];
  L.tracks = key === 'dj' ? PLUS.djOrder(L.orig) : cmp ? [...L.orig].sort(cmp) : L.orig;
  if (key === 'dj' && !store.get('djOrderTold')) { store.set('djOrderTold', 1); toast(PLUS.djOn() ? 'Each song now leads into the next by key and tempo. Press play to hear it as a DJ set.' : 'Each song now leads into the next by key and tempo. Turn on Auto DJ in the queue panel to blend them.'); }
  clearSel(); refilter(L); drawList(L, true);
}
// Scrolls the open list to the song that's playing.
async function jumpToPlaying() {
  const L = S.lists[0], uri = S.now?.uri; if (!L || !$('#listSort')) return;
  if (!uri) return toast('Nothing is playing.');
  let i = L.tracks.findIndex(t => t.uri === uri);
  if (i < 0 && L.pending) { await L.pending; if (S.lists[0] !== L) return; i = L.tracks.findIndex(t => t.uri === uri); }
  if (i < 0) return toast('The song that’s playing isn’t in this list.');
  if (L.show && !L.show.includes(i)) { $('#listFilter').value = ''; applyListFilter(); }
  const k = L.show ? L.show.indexOf(i) : i, view = $('#view'), body = listBody(L); if (!body) return;
  view.scrollTop += body.getBoundingClientRect().top - view.getBoundingClientRect().top + k * ROW_H - view.clientHeight / 2 + ROW_H / 2;
  if (isLong(L)) drawList(L);
  const row = body.querySelector(`.trow[data-idx="${i}"]`);
  row?.animate([{ background: 'color-mix(in srgb, var(--accent) 35%, transparent)' }, { background: 'transparent' }], { duration: 1200 });
}
// Things that need the whole list (shuffle, duplicates, export…) wait for the last songs to arrive.
const listReady = () => S.lists[0]?.pending || null;
function whenListed(fn) { // runs now, or as soon as the open playlist has finished loading
  const L = S.lists[0]; if (!L?.pending) return void fn();
  toast('One moment, still loading this playlist…'); L.pending.then(() => { if (S.lists[0] === L) fn(); });
}
// Loads a song list page by page. `show(tracks, total)` draws the page once, with the first songs;
// the rest is added as it comes in, and `done(tracks)` runs with all of them.
// A list that hasn't changed since you last opened it (same `stamp`) comes from memory.
const LISTS = new Map(); // key -> { stamp, tracks }
function keepList(key, stamp, tracks, holes) { LISTS.delete(key); if (stamp) LISTS.set(key, { stamp, tracks, holes }); while (LISTS.size > 6) LISTS.delete(LISTS.keys().next().value); }
async function songList({ key, path, stamp, alive, show, done }) {
  let holes = 0;
  const read = items => { const out = readAll(items); holes += items.length - out.length; return out; };
  const readAll = items => items.map(i => { const t = norm(i.item || i.track); if (t) t.added = i.added_at; return t; }).filter(Boolean);
  let L = null, shown = false, finish, all = [];
  const pending = new Promise(res => { finish = res; });
  const known = LISTS.get(key);
  const draw = (tracks, total, more) => { shown = true; show(tracks, total); L = S.lists[0]; if (L && more) { L.pending = pending; } };
  const end = tracks => { if (L) { L.pending = null; L.total = 0; L.holes = holes; } if (alive()) done(tracks); finish(); };
  if (known && stamp && known.stamp === stamp) { holes = known.holes; draw(known.tracks.slice(), known.tracks.length, false); end(known.tracks); return; }
  let reuse = false;
  const load = async () => {
    await pageAll(path, { limit: 50 }, MAX_SONGS, {
      stop: () => reuse || !alive(),
      onPart: (items, total) => {
        if (reuse || !alive()) return;
        const part = read(items);
        if (!shown) {
          // Liked Songs has no version number: same total and same newest songs means nothing changed.
          if (!stamp && known && known.stamp === total + '|' + part.map(t => t.uri).join()) { reuse = true; holes = known.holes; draw(known.tracks.slice(), known.tracks.length, false); end(known.tracks); return; }
          if (!stamp) stamp = total + '|' + part.map(t => t.uri).join();
          all = part; draw(part, total, total > items.length); return;
        }
        all = all.concat(part); if (L && S.lists[0] === L) addToList(L, part);
      },
    });
  };
  const rest = load().then(() => {
    if (reuse) return;
    if (!alive()) return finish();
    keepList(key, stamp, all, holes); end(all);
    if (L && listBody(L)) { refilter(L); drawList(L, isLong(L)); }
  });
  // The page counts as open once the first songs are there; a failure before that shows the error page.
  await Promise.race([rest, new Promise(res => { const t = setInterval(() => { if (shown || !alive()) { clearInterval(t); res(); } }, 15); rest.finally(() => clearInterval(t)).catch(() => {}); })]);
  rest.catch(e => {
    if (!shown || !alive()) return finish();
    const got = all.length, of = L?.total || 0; end(all);
    if (L && listBody(L)) { refilter(L); drawList(L, true); listBody(L).insertAdjacentHTML('afterend', `<p class="note">Loaded ${got.toLocaleString()} of ${of.toLocaleString()} songs. ${esc(e.message)}. <button class="pill-btn" data-nav-again>Load the rest</button></p>`); }
  });
}

// Smart shuffle: random, but songs by the same artist are spread apart and anything you played in
// the last two days goes to the back. Plain Spotify shuffle if it's turned off in Settings.
const RECENT = { at: 0, uris: new Set() };
async function recentlyPlayed() {
  if (!IS_APP) return RECENT.uris;
  if (Date.now() - RECENT.at > 5 * 60000) {
    try {
      const r = { items: await histItems() }, since = Date.now() / 1000 - 2 * 86400;
      RECENT.uris = new Set((r.items || []).filter(x => x.ts >= since && x.uri).map(x => x.uri)); RECENT.at = Date.now();
    } catch {}
  }
  return RECENT.uris;
}
function shuffled(a) { const s = [...a]; for (let i = s.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [s[i], s[j]] = [s[j], s[i]]; } return s; }
function spreadArtists(list) {
  // Greedy: take the next song whose artist isn't one of the last two played; look a little ahead.
  const pool = shuffled(list), out = [], key = t => (t.artists[0]?.id || t.artists[0]?.name || '').toLowerCase();
  while (pool.length) {
    const recent = out.slice(-2).map(key);
    let k = pool.findIndex((t, i) => i < 40 && !recent.includes(key(t)));
    if (k < 0) k = 0;
    out.push(pool.splice(k, 1)[0]);
  }
  return out;
}
async function smartOrder(tracks) {
  const recent = await recentlyPlayed();
  const fresh = tracks.filter(t => !recent.has(t.uri)), stale = tracks.filter(t => recent.has(t.uri));
  return [...spreadArtists(fresh), ...spreadArtists(stale)];
}
async function shufflePlay() {
  await listReady();
  const L = S.lists[0]; if (!L) return;
  const ok = L.tracks.filter(t => t.playable); if (!ok.length) return;
  if (CFG.ui.smartShuffle !== false && ok.length > 2) {
    const order = (await smartOrder(ok)).slice(0, 300);
    await playUris(order.map(t => t.uri), 0);
    try { if (S.now?.shuffle) { await api('/me/player/shuffle', { method: 'PUT', query: { state: false } }); S.now.shuffle = false; updatePlayerUI(); } } catch {}
    toast(`Smart shuffle: ${order.length} songs, artists spread out${RECENT.uris.size ? ', recent plays last' : ''}`);
    return;
  }
  if (L.context) {
    await startPlayback({ context_uri: L.context, offset: { position: Math.floor(Math.random() * L.orig.length) } });
    try { await api('/me/player/shuffle', { method: 'PUT', query: { state: true } }); if (S.now) S.now.shuffle = true; updatePlayerUI(); } catch {}
  } else {
    const sh = [...ok]; for (let i = sh.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [sh[i], sh[j]] = [sh[j], sh[i]]; }
    playUris(sh.map(t => t.uri), 0);
  }
}
function initListTools() {
  const f = $('#listFilter'); if (!f) return;
  let t; f.addEventListener('input', () => { clearTimeout(t); t = setTimeout(applyListFilter, 80); });
  const sel = $('#listSort'), saved = store.get('sort:' + S.cur?.name, 'default');
  sel.value = SORTS[saved] ? saved : 'default';
  if (sel.value !== 'default') applyListSort(sel.value);
  sel.onchange = () => applyListSort(sel.value);
}

function hero({ image, art, round, kind, title, desc, meta, pin, tools, extra, extra2 }) {
  landCover($('#view')); // the cover you clicked grows into this one
  S.heroPin = pin || null;
  return `<header class="hero">
    ${art || (image ? `<img class="hero-art ${round ? 'round' : ''}" src="${esc(image)}" alt="">` : `<div class="hero-art ph">${svg('music')}</div>`)}
    <div class="hero-text"><div class="hero-kind">${esc(kind)}</div><h1>${esc(title)}</h1>
      ${desc ? `<p class="hero-desc">${esc(desc)}</p>` : ''}<div class="hero-meta">${meta || ''} <span id="listCount" class="muted"></span></div></div>
  </header><div class="actions pad"><button class="big-play" data-hero-play title="Play">${svg('play')}</button>
    ${tools ? listToolsHTML() : ''}${extra || ''}
    ${pin ? `<button class="pin-btn ${isPinned(pin) ? 'on' : ''}" data-pin-toggle title="${isPinned(pin) ? 'Unpin' : 'Pin to sidebar'}">${svg('pin')}<span>${isPinned(pin) ? 'Pinned' : 'Pin'}</span></button>` : ''}${extra2 || ''}</div>`;
}

function playRow(row) { const list = S.lists[+row.closest('.tracks')?.dataset.list]; playFrom(list, list?.tracks[+row.dataset.idx]); }
function playFrom(list, t) {
  if (!t) return;
  if (!t.playable) return toast("This track isn't available.");
  if (list.context && list.sort !== 'dj') return playContext(list.context, t.uri);
  const ok = list.tracks.filter(x => x.playable);
  playUris(ok.map(x => x.uri), ok.indexOf(t));
}
function playHero() {
  if (S.hero?.context && S.lists[0]?.sort !== 'dj') return playContext(S.hero.context);
  const ok = S.lists[0]?.tracks.filter(x => x.playable) || [];
  if (ok.length) playUris(ok.map(x => x.uri), 0);
}

async function viewHome(el, _, alive) {
  const h = new Date().getHours();
  const greet = h < 5 ? 'Up late' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  const first = S.me?.display_name?.split(' ')[0];
  const pinsHome = getPins().filter(p => p.type !== 'liked');
  const pinnedIds = new Set(pinsHome.map(p => p.id));
  const tileItems = [...pinsHome.map(p => ({ id: p.id, uri: p.uri, name: p.name, images: p.image ? [{ url: p.image }] : [], type: p.type })),
    ...S.playlists.filter(p => p && !pinnedIds.has(p.id)).map(p => ({ ...p, type: 'playlist' }))].slice(0, 7);
  const tiles = [`<div class="qtile" data-open="liked:" ${pinAttr({ type: 'liked', id: '', uri: '', name: 'Liked Songs' })}><div class="liked-mini">${svg('heart')}</div><span class="qname">Liked Songs</span></div>`]
    .concat(tileItems.map(p => `<div class="qtile" data-open="${p.type}:${esc(p.id)}" ${pinAttr({ type: p.type, id: p.id, uri: p.uri, name: p.name, image: img(p.images, 64) })}>
      ${img(p.images, 64) ? `<img src="${esc(img(p.images, 64))}" alt="">` : `<div class="ph">${svg('music')}</div>`}
      <span class="qname">${esc(p.name)}</span><button class="card-play" data-play="${esc(p.uri)}" title="Play">${svg('play')}</button></div>`));
  el.innerHTML = `<div class="home"><div class="pad">
    <div id="hLook" class="hlook"></div>
    <h1 class="greet">${greet}${first ? ', ' + esc(first) : ''}</h1>
    <div class="quick">${tiles.join('')}</div>
    <section id="hWrapped" hidden></section>
    <section id="hDiscover" hidden></section>
    <section><h2>Jump back in</h2><div class="grid" id="hRecent">${'<div class="skel"></div>'.repeat(6)}</div></section>
    <section><h2>On repeat lately</h2><div id="hTop"><p class="muted">Loading…</p></div></section>
    <section id="hArtists" hidden></section>
    <section id="hRedis" hidden></section>
  </div></div>`;
  // History-based rows come in once the page is up (reading a long history can take a moment).
  const later = window.requestIdleCallback || (f => setTimeout(f, 200));
  later(() => { if (!alive()) return; homeFromHistory(alive); wrappedHome(alive); }, { timeout: 1200 });
  dmHome(alive);
  lookHome(alive);
  $('#hLook')?.addEventListener('click', lookAction);

  api('/me/player/recently-played', { query: { limit: 50 } }).then(d => {
    if (!alive()) return;
    const seen = new Set(), albums = [];
    for (const it of d?.items || []) { const a = it.track?.album; if (a && !seen.has(a.id)) { seen.add(a.id); albums.push(a); } }
    if (albums.length) $('#hRecent').innerHTML = albums.slice(0, 12).map(a => card({ kind: 'album', id: a.id, uri: a.uri, title: a.name, sub: (a.artists || []).map(x => x.name).join(', '), image: img(a.images) })).join('');
    else recentFromHistory(alive);
  }).catch(() => { if (alive()) recentFromHistory(alive, true); });

  api('/me/top/tracks', { query: { limit: 10, time_range: 'short_term' } }).then(d => {
    if (!alive()) return;
    const ts = (d?.items || []).map(norm).filter(Boolean);
    $('#hTop').innerHTML = ts.length ? trackTable(ts) : '<p class="muted">Listen a bit more and your top tracks will show up here.</p>';
    markPlaying();
  }).catch(() => { if (alive()) $('#hTop').innerHTML = '<p class="muted">Couldn’t load top tracks.</p>'; });
}

// Home sections from your own history: top artists this week, and songs you used to love.
const AIMG = { m: null };
// Spotify's "recently played" can come back empty (it doesn't always count plays from Amplite's engine),
// so "Jump back in" falls back to the albums in Amplite's own listening history.
async function recentFromHistory(alive, failed = false) {
  const box = () => alive() && $('#hRecent');
  const seen = new Set(), albums = [];
  for (const h of (await histItems().catch(() => [])).slice().reverse()) {
    if (h.albumId && !seen.has(h.albumId)) { seen.add(h.albumId); albums.push(h); }
    if (albums.length >= 12) break;
  }
  if (!box()) return;
  if (!albums.length) { box().innerHTML = `<p class="muted">${failed ? 'Couldn’t load recent plays.' : 'Nothing yet — play something!'}</p>`; return; }
  const cover = store.get('albimg', {}) || {};
  box().innerHTML = albums.map(h => card({ kind: 'album', id: h.albumId, uri: 'spotify:album:' + h.albumId, title: h.album || 'Album', sub: h.artist, image: cover[h.albumId] })).join('');
  for (const h of albums) {
    if (cover[h.albumId] || !alive()) continue;
    try {
      const a = await api(`/albums/${h.albumId}`, { bg: true });
      cover[h.albumId] = img(a?.images) || ''; store.set('albimg', cover);
      const ph = box()?.querySelector(`.card[data-open="album:${CSS.escape(h.albumId)}"] .art .ph`);
      if (ph && cover[h.albumId]) ph.outerHTML = `<img src="${esc(cover[h.albumId])}" alt="">`;
    } catch { break; }
  }
}
async function artistImage(id) {
  const m = (AIMG.m ??= store.get('artimg', {}) || {});
  if (m[id] && Date.now() - m[id].at < 14 * 864e5) return m[id].img;
  try { const a = await api(`/artists/${id}`, { bg: true }); m[id] = { img: img(a.images, 300) || '', at: Date.now() }; }
  catch { return ''; }
  const k = Object.keys(m); if (k.length > 600) k.slice(0, 150).forEach(x => delete m[x]);
  store.set('artimg', m); return m[id].img;
}
async function homeFromHistory(alive) {
  const h = await histItems(); if (!alive() || !h.length) return;
  const now = Date.now() / 1000;
  // top artists, last 7 days
  const art = new Map();
  for (const x of h) if (x.ts > now - 7 * 86400) (x.artists?.length ? x.artists : [x.artist]).forEach((a, i) => {
    if (!a) return; const e = art.get(a) || { name: a, id: '', ms: 0, plays: 0 }; e.ms += x.ms || 200000; e.plays++; if (!e.id && x.artistIds?.[i]) e.id = x.artistIds[i]; art.set(a, e);
  });
  const top = [...art.values()].sort((a, b) => b.ms - a.ms).slice(0, 6).filter(a => a.id);
  if (top.length >= 3) {
    const box = $('#hArtists'); box.hidden = false;
    box.innerHTML = `<div class="sec-head"><h2>Your top artists this week</h2><a class="link-btn" data-open="stats:">See your stats</a></div>
      <div class="grid">${top.map(a => card({ kind: 'artist', id: a.id, uri: 'spotify:artist:' + a.id, title: a.name, sub: `${longDur(a.ms)} · ${a.plays} play${a.plays === 1 ? '' : 's'}`, image: '', round: true })).join('')}</div>`;
    for (const a of top) artistImage(a.id).then(u => {
      if (!u || !alive()) return;
      const c = box.querySelector(`.card[data-open="artist:${CSS.escape(a.id)}"] .art .ph`);
      if (c) c.outerHTML = `<img src="${esc(u)}" alt="" loading="lazy" decoding="async">`;
    });
  }
  // rediscover: played 3+ times, but not in the last 45 days
  const songs = new Map();
  for (const x of h) { if (!x.uri || /^spotify:local/.test(x.uri)) continue; const e = songs.get(x.uri) || { x, n: 0, last: 0 }; e.n++; e.last = Math.max(e.last, x.ts); if (x.image) e.x = x; songs.set(x.uri, e); }
  const old = [...songs.values()].filter(e => e.n >= 3 && e.last < now - 45 * 86400).sort((a, b) => b.n - a.n).slice(0, 8);
  if (old.length >= 3) {
    const box = $('#hRedis'); box.hidden = false;
    const tracks = old.map(e => ({ uri: e.x.uri, id: e.x.uri.split(':')[2], name: e.x.title, artists: (e.x.artists?.length ? e.x.artists : [e.x.artist]).map((n, i) => ({ name: n, id: e.x.artistIds?.[i] || undefined })),
      album: { id: e.x.albumId || undefined, name: e.x.album || '', image: e.x.image || '' }, duration: e.x.duration || 0, playable: true }));
    box.innerHTML = `<div class="sec-head"><h2>Rediscover</h2><span class="muted small-note">Songs you played a lot but haven’t in a while</span></div>${trackTable(tracks)}`;
    markPlaying();
  }
}

// Search, closer to Spotify's own: a top result (Spotify's best match), then songs, artists, albums
// and playlists. The chips at the top show one kind at a time with many more results. Spotify gives
// personal apps 10 results per request, so more results come a page (10) at a time.
const SEARCH_KINDS = [['all', 'All'], ['track', 'Songs'], ['artist', 'Artists'], ['album', 'Albums'], ['playlist', 'Playlists']];
const SR = { kind: 'all' };
const normQ = v => String(v || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/^the\s+/, '').replace(/[^\p{L}\p{N}]+/gu, '');
// Other ways to read a query that Spotify's API takes too literally, tried only when the first
// search finds few songs: "song - artist", "artist - song", "song by artist", and the words alone.
function searchVariants(q) {
  const out = [], qq = v => v.replace(/"/g, '').trim();
  const m = /^(.+?)\s+(?:-|–|—|by)\s+(.+)$/i.exec(q);
  if (m && qq(m[1]) && qq(m[2])) out.push(`track:"${qq(m[1])}" artist:"${qq(m[2])}"`, `track:"${qq(m[2])}" artist:"${qq(m[1])}"`);
  const clean = q.replace(/\b(feat\.?|ft\.?|featuring|lyrics|official (music )?video|audio)\b/gi, ' ').replace(/[^\p{L}\p{N}'\s]+/gu, ' ').replace(/\s+/g, ' ').trim();
  if (clean && clean.toLowerCase() !== q.toLowerCase()) out.push(clean);
  return out;
}
async function searchApi(q, type, offset = 0, best = false) {
  const query = { q: q.slice(0, 250), type, market: 'from_token', limit: 10, offset };
  if (best) query.best_match = true;
  try { return await api('/search', { query }); }
  catch (e) { if (!best || e.status !== 400) throw e; delete query.best_match; return api('/search', { query }); }
}
const srCards = {
  artist: a => card({ kind: 'artist', id: a.id, uri: a.uri, title: a.name, sub: 'Artist', image: img(a.images), round: true }),
  album: a => card({ kind: 'album', id: a.id, uri: a.uri, title: a.name, sub: `${(a.release_date || '').slice(0, 4)} · ${(a.artists || []).map(x => x.name).join(', ')}`, image: img(a.images) }),
  playlist: p => card({ kind: 'playlist', id: p.id, uri: p.uri, title: p.name, sub: 'By ' + (p.owner?.display_name || 'Spotify'), image: img(p.images) }),
};
function srTop(x) {
  if (!x?.uri) return '';
  const type = x.type || x.uri.split(':')[1];
  const pic = type === 'track' ? img(x.album?.images, 300) : img(x.images, 300);
  const open = type === 'track' ? (x.album?.id ? `album:${x.album.id}` : '') : `${type}:${x.id}`;
  const sub = type === 'artist' ? 'Artist' : type === 'track' ? `Song · ${(x.artists || []).map(a => a.name).join(', ')}`
    : type === 'album' ? `${x.album_type === 'single' ? 'Single' : 'Album'} · ${(x.artists || []).map(a => a.name).join(', ')}` : type === 'playlist' ? `Playlist · ${x.owner?.display_name || 'Spotify'}` : '';
  return `<section class="sr-top"><h2>Top result</h2>
    <div class="latest-card sr-top-card ${type === 'artist' ? 'round' : ''}" ${open ? `data-open="${esc(open)}"` : ''}>
      ${pic ? `<img src="${esc(pic)}" alt="" decoding="async">` : `<div class="ph">${svg(type === 'artist' ? 'user' : 'music')}</div>`}
      <div class="sr-top-text"><div class="latest-title">${esc(x.name)}</div><div class="muted">${esc(sub)}</div></div>
      <button class="big-play sr-top-play" data-sr-play="${esc(x.uri)}" title="Play">${svg('play')}</button>
    </div></section>`;
}
async function viewSearch(el, _, alive) {
  const input = $('#searchInput');
  setTimeout(() => input.focus());
  const q = input.value.trim();
  if (!q) {
    el.innerHTML = `<div class="empty">${svg('search')}<h2>Find something to play</h2><p>Songs, artists, albums and playlists.</p></div>`;
    return;
  }
  const kind = SR.kind;
  const chips = `<div class="seg st-range sr-chips">${SEARCH_KINDS.map(([k, l]) => `<button class="${k === kind ? 'on' : ''}" data-sr-kind="${k}">${l}</button>`).join('')}</div>`;
  // Listeners go on the page's own box (the view itself stays across pages).
  const wire = () => {
    el.firstElementChild?.addEventListener('click', e => {
      const k = e.target.closest('[data-sr-kind]'); if (k) { if (k.dataset.srKind !== SR.kind) { SR.kind = k.dataset.srKind; navigate('search', '', false); } return; }
      const p = e.target.closest('[data-sr-play]'); if (p) { e.stopPropagation(); const u = p.dataset.srPlay; if (u.startsWith('spotify:track:')) playUris([u], 0); else playContext(u); return; }
      const s = e.target.closest('[data-sr-see]'); if (s) { SR.kind = s.dataset.srSee; navigate('search', '', false); }
    });
  };
  const noHits = `<div class="empty"><h2>No results for “${esc(q)}”</h2><p>Check the spelling or try something else.</p></div>`;

  if (kind === 'all') {
    const d = await searchApi(q, 'track,artist,album,playlist', 0, true);
    if (!alive()) return;
    let tracks = (d.tracks?.items || []).filter(Boolean).map(norm).filter(Boolean);
    const artists = (d.artists?.items || []).filter(Boolean);
    const albums = (d.albums?.items || []).filter(Boolean);
    const pls = (d.playlists?.items || []).filter(Boolean);
    // Few songs found: try the other readings of the query and add what they find.
    if (tracks.length < 4) {
      const have = new Set(tracks.map(t => t.uri));
      for (const v of searchVariants(q)) {
        const x = await searchApi(v, 'track').catch(() => null); if (!alive()) return;
        for (const t of (x?.tracks?.items || []).map(norm)) if (t && !have.has(t.uri)) { have.add(t.uri); tracks.push(t); }
        if (tracks.length >= 10) break;
      }
      tracks = tracks.slice(0, 10);
    }
    // Top result: Spotify's best match; without one, an artist whose name is exactly what you typed.
    const want = normQ(q);
    const top = d.best_match?.items?.[0] || artists.find(a => normQ(a.name) === want) || null;
    if (!tracks.length && !artists.length && !albums.length && !pls.length && !top) { el.innerHTML = `<div class="pad" style="padding-top:64px">${chips}${noHits}</div>`; wire(); return; }
    const see = (k, n) => n >= 10 ? `<button class="link-btn" data-sr-see="${k}">Show all</button>` : '';
    el.innerHTML = `<div class="pad sr" style="padding-top:64px">${chips}
      ${top ? srTop(top) : ''}
      ${tracks.length ? `<section><div class="sec-head"><h2>Songs</h2>${see('track', tracks.length)}</div>${trackTable(tracks)}</section>` : ''}
      ${artists.length ? `<section><div class="sec-head"><h2>Artists</h2>${see('artist', artists.length)}</div><div class="grid">${artists.map(srCards.artist).join('')}</div></section>` : ''}
      ${albums.length ? `<section><div class="sec-head"><h2>Albums</h2>${see('album', albums.length)}</div><div class="grid">${albums.map(srCards.album).join('')}</div></section>` : ''}
      ${pls.length ? `<section><div class="sec-head"><h2>Playlists</h2>${see('playlist', pls.length)}</div><div class="grid">${pls.map(srCards.playlist).join('')}</div></section>` : ''}
    </div>`;
    wire(); markPlaying(); cascade(el.querySelectorAll('.sr .grid > *'));
    return;
  }

  // One kind: the first 30 results, then 20 more each time you ask, up to Spotify's limit.
  const key = { track: 'tracks', artist: 'artists', album: 'albums', playlist: 'playlists' }[kind];
  const seen = new Set();
  const page = async off => {
    const ps = await Promise.all([off, off + 10].map(o => searchApi(q, kind, o).catch(() => null)));
    const items = ps.flatMap(p => (p?.[key]?.items || []).filter(Boolean)).filter(x => x.uri && !seen.has(x.uri) && seen.add(x.uri));
    return { items, more: ps.some(p => p?.[key]?.next) && off + 20 < 300 };
  };
  const [a1, a2] = await Promise.all([page(0), searchApi(q, kind, 20).catch(() => null)]);
  if (!alive()) return;
  let items = [...a1.items, ...(a2?.[key]?.items || []).filter(x => x?.uri && !seen.has(x.uri) && seen.add(x.uri))];
  let off = 30, more = !!a2?.[key]?.next;
  if (kind === 'track' && items.length < 10) for (const v of searchVariants(q)) {
    const x = await searchApi(v, 'track').catch(() => null); if (!alive()) return;
    (x?.tracks?.items || []).forEach(t => { if (t?.uri && !seen.has(t.uri)) { seen.add(t.uri); items.push(t); } });
  }
  if (!items.length) { el.innerHTML = `<div class="pad" style="padding-top:64px">${chips}${noHits}</div>`; wire(); return; }
  const li = S.lists.length;
  el.innerHTML = `<div class="pad sr" style="padding-top:64px">${chips}
    <section>${kind === 'track' ? trackTable(items.map(norm).filter(Boolean)) : `<div class="grid" id="srGrid">${items.map(srCards[kind]).join('')}</div>`}</section>
    ${more ? '<button class="pill-btn ghost" data-sr-more>Show more</button>' : ''}</div>`;
  wire(); markPlaying(); cascade(el.querySelectorAll('#srGrid > *'));
  el.querySelector('[data-sr-more]')?.addEventListener('click', async e => {
    const b = e.currentTarget; b.disabled = true; b.textContent = 'Loading…';
    const r = await page(off); off += 20;
    if (!alive()) return;
    if (kind === 'track') { const L = S.lists[li]; if (L) addToList(L, r.items.map(norm).filter(Boolean)); }
    else $('#srGrid')?.insertAdjacentHTML('beforeend', r.items.map(srCards[kind]).join(''));
    if (!r.more || !r.items.length) b.remove(); else { b.disabled = false; b.textContent = 'Show more'; }
  });
}

async function viewLiked(el, _, alive) {
  const meta = (n, tracks) => `${esc(S.me?.display_name || '')} · ${n.toLocaleString()} songs${tracks ? `, ${longDur(tracks.reduce((s, t) => s + t.duration, 0))}` : ''}`;
  await songList({ key: 'liked', path: '/me/tracks', alive,
    show: (tracks, total) => {
      el.innerHTML = hero({
        art: `<div class="hero-art liked-art">${svg('heart')}</div>`, kind: 'Playlist', title: 'Liked Songs', tools: tracks.length > 0,
        pin: { type: 'liked', id: '', uri: '', name: 'Liked Songs', image: '' }, meta: `<span id="likedMeta">${meta(total)}</span>`,
      }) + `<div class="pad">${tracks.length ? trackTable(tracks, { total }) : '<p class="muted">Tap the heart on any song to save it here.</p>'}</div>`;
      initListTools();
    },
    done: tracks => { const m = $('#likedMeta'); if (m && tracks.length) m.innerHTML = meta(tracks.length, tracks); },
  });
}

// ---- playlists Spotify won't list to Amplite (Blends, Spotify mixes, other people's playlists) ----
// Spotify only gives developer-mode apps the songs of playlists you own or collaborate on, but its
// public playlist widget lists them for anyone. Amplite reads the songs from there, shows them
// straight away, then fills in album names and covers in the background (remembered, so it's
// only done once per song).
const HID = new Map(); // playlist id -> { at, name, image, tracks }
const TM = { m: null, t: 0 };
const trackMeta = () => (TM.m ??= store.get('trackMeta', {}) || {});
function trackMetaSave() {
  const m = trackMeta(), k = Object.keys(m);
  if (k.length > 3000) k.slice(0, k.length - 2500).forEach(x => delete m[x]);
  clearTimeout(TM.t); TM.t = setTimeout(() => store.set('trackMeta', m), 1500);
}
function applyMeta(t, m) {
  if (!m) return false;
  t.album = { id: m[0] || undefined, name: m[1] || '', image: m[2] || '' };
  if (Array.isArray(m[3]) && m[3].length) t.artists = m[3].map(([id, name]) => ({ id: id || undefined, name }));
  t._hid = false; return true;
}
async function hiddenTracks(id) {
  if (!IS_APP || !window.amplite?.plTracks || !/^[A-Za-z0-9]{22}$/.test(String(id || ''))) return null;
  const c = HID.get(id); if (c && Date.now() - c.at < 10 * 60e3) return c;
  const r = await window.amplite.plTracks(id).catch(() => null);
  if (!r?.ok || !r.tracks?.length) return null;
  const meta = trackMeta();
  const tracks = r.tracks.map(t => {
    const x = { uri: t.uri, id: t.id, name: t.title || 'Unknown', artists: (t.artists || []).map(name => ({ name })), album: { name: '', image: '' }, duration: t.duration || 0, playable: t.playable !== false, _hid: t.kind === 'track' };
    applyMeta(x, meta[t.id]); return x;
  });
  const v = { at: Date.now(), name: r.name || '', image: r.image || '', tracks };
  HID.set(id, v); if (HID.size > 8) HID.delete(HID.keys().next().value);
  return v;
}
// Album, cover and artist links for songs that came from the widget. Asks Spotify for up to 50 at
// a time; if that's not allowed for this app, one by one (3 at a time, at most 100 songs per visit).
async function fillHidden(tracks) {
  const L = S.lists.find(l => l.orig === tracks); if (!L) return;
  const ids = [...new Set(tracks.filter(t => t._hid && t.id).map(t => t.id))].slice(0, 200);
  if (!ids.length) return;
  const meta = trackMeta(), here = () => S.lists[L.li] === L && $(`.tracks[data-list="${L.li}"]`)?.isConnected;
  const put = list => {
    const got = new Set();
    for (const a of list) {
      if (!a?.id) continue;
      meta[a.id] = [a.album?.id || '', String(a.album?.name || '').slice(0, 200), img(a.album?.images, 64), (a.artists || []).slice(0, 10).map(x => [x.id || '', String(x.name || '').slice(0, 120)])];
      got.add(a.id);
    }
    if (!got.size) return;
    trackMetaSave();
    tracks.forEach(t => { if (got.has(t.id)) applyMeta(t, meta[t.id]); });
    const body = $(`.tracks[data-list="${L.li}"] .tbody`); if (!body) return;
    for (const row of body.querySelectorAll('.trow')) {
      const i = +row.dataset.idx, t = L.tracks[i];
      if (!t || !got.has(t.id) || row.dataset.uri !== t.uri) continue;
      const hidden = row.hidden; row.insertAdjacentHTML('afterend', trackRows([t], L, i)); const nr = row.nextElementSibling; row.remove(); if (nr) nr.hidden = hidden;
    }
    markPlaying();
  };
  let left = ids;
  if (Date.now() - (store.get('tracksBatchOff', 0) || 0) > 7 * 864e5) {
    for (let i = 0; i < ids.length && here(); i += 50) {
      try { const d = await api('/tracks', { bg: true, query: { ids: ids.slice(i, i + 50).join(','), market: 'from_token' } }); put(d?.tracks || []); }
      catch (e) { if ([400, 403, 404].includes(e.status)) store.set('tracksBatchOff', Date.now()); break; }
    }
    left = ids.filter(id => !meta[id]);
  }
  if (!left.length) return;
  await pool(left.slice(0, 100), 3, async id => {
    if (!here() || rateLimited()) return;
    try { put([await api(`/tracks/${id}`, { bg: true })]); } catch {}
  });
}

// Full song details for a list of song ids, in the same order. Up to 50 per request (Spotify allows
// this again for personal apps since December 2026); if that's refused, one by one, 3 at a time.
// The batch was refused before December, so a refusal remembered from then is forgotten once.
if (!store.get('batchRetry1232', false)) { store.set('tracksBatchOff', 0); store.set('batchRetry1232', true); }
async function tracksByIds(ids, { max = 50, bg = false } = {}) {
  ids = [...new Set(ids.filter(id => /^[A-Za-z0-9]{22}$/.test(String(id || ''))))];
  const by = new Map();
  if (Date.now() - (store.get('tracksBatchOff', 0) || 0) > 7 * 864e5) {
    for (let i = 0; i < ids.length; i += 50) {
      try { const d = await api('/tracks', { bg, query: { ids: ids.slice(i, i + 50).join(','), market: 'from_token' } }); (d?.tracks || []).forEach(t => { const n = norm(t); if (n) by.set(n.id, n); }); }
      catch (e) { if ([400, 403, 404].includes(e.status)) store.set('tracksBatchOff', Date.now()); break; }
    }
  }
  const left = ids.filter(id => !by.has(id)).slice(0, max);
  if (left.length) await pool(left, 3, async id => { if (rateLimited()) return; try { const n = norm(await api(`/tracks/${id}`, { bg, query: { market: 'from_token' } })); if (n) by.set(id, n); } catch {} });
  return ids.map(id => by.get(id)).filter(Boolean);
}

// A Blend or Spotify mix the Web API won't open at all: name and cover from Spotify's public info,
// songs from its public playlist widget when it lists them.
async function viewMade(el, id, alive = () => true) {
  const m = madeGet().find(x => x.id === id), pl = madeAsPl(m), blend = blendName(pl.name);
  const h = await hiddenTracks(id);
  if (!alive()) return;
  const tracks = h?.tracks || [];
  S.hero = { context: pl.uri }; S.pl = tracks.length ? { id, uri: pl.uri, name: pl.name, editable: false, desc: '', public: true, own: false, hidden: true } : null;
  el.innerHTML = hero({ image: m.image || h?.image, kind: blend ? 'Blend' : 'Made by Spotify', title: pl.name, tools: tracks.length > 0,
    pin: { type: 'playlist', id, uri: pl.uri, name: pl.name, image: m.image },
    meta: (blend ? 'Spotify Blend' : 'Spotify') + (tracks.length ? ` · ${tracks.length} songs, ${longDur(tracks.reduce((s, t) => s + t.duration, 0))}` : ''),
    extra2: `<button class="pin-btn icon-only" data-made-rm title="Remove from Amplite">${svg('minus')}</button>`
      + (tracks.length ? `<button class="pin-btn icon-only" data-pl-tools title="Playlist tools">${svg('tools')}</button>` : '') })
    + `<div class="pad">${tracks.length ? trackTable(tracks, { context: pl.uri })
      : `<p class="note">Spotify doesn’t let apps see the songs in ${blend ? 'Blends' : 'its made-for-you playlists'}, and its public player couldn’t list them right now either. Press play and it plays like normal.</p>`}</div>`;
  el.querySelector('[data-made-rm]')?.addEventListener('click', () => { removeMade(id); toast(`Removed “${pl.name}”`); navigate('playlists', ''); });
  if (tracks.length) { initListTools(); fillHidden(tracks); }
}
async function viewPlaylist(el, id, alive) {
  let pl;
  try { pl = await api(`/playlists/${id}`); }
  catch (e) { if ((e?.status === 404 || e?.status === 403) && isMade(id)) return viewMade(el, id, alive); throw e; }
  if (!alive()) return;
  const plLen = tracks => `${tracks.length ? `, ${longDur(tracks.reduce((s, t) => s + t.duration, 0))}` : ''}${tracks.some(t => t.added) ? ` · updated ${ago(Math.max(...tracks.filter(t => t.added).map(t => Date.parse(t.added))))}` : ''}`;
  const show = (tracks, coming = 0, { note = '', hidden = false } = {}) => {
    S.hero = { context: pl.uri };
    const editable = canEdit(pl) && !note && !hidden;
    S.pl = { id: pl.id, uri: pl.uri, name: pl.name, editable, desc: stripHtml(pl.description || ''), public: !!pl.public, own: pl.owner?.id === S.me?.id, hidden };
    let total = pl.items?.total ?? pl.tracks?.total ?? tracks.length;
    const loading = coming > tracks.length;
    if (hidden && !(total > 0)) total = tracks.length;
    if (hidden && total > tracks.length) note = `Showing the first ${tracks.length} of ${total} songs (that’s all Spotify’s public player lists). Press play and the whole playlist plays.`;
    el.innerHTML = hero({
      image: img(pl.images), kind: pl.public === false ? 'Private playlist' : 'Playlist', title: pl.name, tools: tracks.length > 0,
      pin: { type: 'playlist', id: pl.id, uri: pl.uri, name: pl.name, image: img(pl.images, 64) },
      desc: stripHtml(pl.description), meta: `${esc(pl.owner?.display_name || '')} · <span id="plCount">${total}</span> songs<span id="plLen">${loading ? '' : plLen(tracks)}</span>`,
      extra: editable ? `<button class="pin-btn" data-add-songs title="Add songs to this playlist">${svg('plus')}<span>Add songs</span></button>`
        + (IS_APP ? `<button class="pin-btn" data-pl-more title="Add more songs like these: top songs from this playlist’s artists and similar ones">${svg('sparkle')}<span>More songs</span></button>` : '') : '',
      extra2: (canEdit(pl) && pl.owner?.id === S.me?.id ? `<button class="pin-btn icon-only" data-edit-pl title="Rename, change description or delete">${svg('edit')}</button>` : '')
        + (tracks.length ? `<button class="pin-btn icon-only" data-pl-tools title="Playlist tools">${svg('tools')}</button>` : ''),
    }) + (tracks.length > 4 ? `<div class="pad pl-summary" id="plSummary">${loading ? '' : plMostly(tracks)}</div>` : '') + `<div class="pad">${tracks.length ? trackTable(tracks, { context: pl.uri, removable: editable && !loading, total: coming })
      : editable ? `<div class="empty small"><p>This playlist is empty.</p><button class="pill-btn" data-add-songs>${svg('plus')} Add songs</button></div>` : ''}${note ? `<p class="note">${note}</p>` : ''}</div>`
      + (tracks.length ? `<section class="recs pad" id="recs" data-pl="${esc(pl.id)}"></section>` : '');
    if (S.pl.own && IS_APP) {
      const ha = el.querySelector('.hero-art');
      if (ha) { const w = document.createElement('div'); w.className = 'hero-art-wrap'; ha.replaceWith(w); w.append(ha); w.insertAdjacentHTML('beforeend', `<button class="cover-edit" data-cover-edit title="Change cover">${svg('edit')}<span>Change cover</span></button>`); }
    }
    initListTools();
    if (hidden) fillHidden(tracks);
  };
  const filled = tracks => {
    // Everything that needs all the songs: length, "mostly", the remove buttons, suggestions.
    const L = S.lists[0], len = $('#plLen'), sum = $('#plSummary');
    if (len) len.innerHTML = plLen(tracks);
    if (sum && !sum.childElementCount) sum.innerHTML = plMostly(tracks);
    if (L && S.pl?.editable && !L.removable) { L.removable = true; drawList(L, true); }
    if (tracks.length) initRecs(pl.id);
    if (tracks.length > 4) histItems().then(h => {
      const box = $('#plSummary'); if (!box || !alive() || !h.length) return;
      const uris = new Set(tracks.map(t => t.uri)), mine = h.filter(x => uris.has(x.uri));
      if (mine.length) box.insertAdjacentHTML('beforeend', `<span class="pl-you">${new Set(mine.map(x => x.uri)).size} of these songs played ${mine.length.toLocaleString()} time${mine.length === 1 ? '' : 's'} · ${longDur(mine.reduce((t, x) => t + (x.ms || 200000), 0))}</span>`);
    });
  };
  try {
    await songList({ key: 'pl:' + id, path: `/playlists/${id}/items`, stamp: pl.snapshot_id, alive, show, done: filled });
  } catch (e) {
    if (!alive()) return;
    // Not yours: Spotify won't list it to Amplite, so read it from Spotify's public playlist widget.
    const no = e.status === 403 || e.status === 404, h = no ? await hiddenTracks(id) : null;
    if (!alive()) return;
    if (h) { show(h.tracks, 0, { hidden: true }); filled(h.tracks); return; }
    show([], 0, { note: no
      ? 'Spotify only lets developer-mode apps list tracks for playlists you own or collaborate on, and its public player couldn’t list this one right now. Hit play — it will still play.'
      : esc(e.message) });
  }
}

async function viewAlbum(el, id, alive) {
  const al = await api(`/albums/${id}`);
  let items = al.tracks?.items || [], nextUrl = al.tracks?.next;
  while (nextUrl && items.length < 500) { const p = await api(nextUrl); items = items.concat(p?.items || []); nextUrl = p?.next; }
  if (!alive()) return;
  S.hero = { context: al.uri };
  const tracks = items.map(t => norm({ ...t, album: { id: al.id, name: al.name, images: al.images } })).filter(Boolean);
  const total = tracks.reduce((s, t) => s + t.duration, 0);
  const type = al.album_type === 'single' ? (tracks.length > 2 ? 'EP' : 'Single') : al.album_type === 'compilation' ? 'Compilation' : 'Album';
  const discs = new Set(items.map(t => t.disc_number || 1)).size;
  el.innerHTML = hero({
    image: img(al.images), kind: type, title: al.name,
    pin: { type: 'album', id: al.id, uri: al.uri, name: al.name, image: img(al.images, 64) },
    extra2: `<button class="pin-btn" id="blToggle" title="Albums you mean to get to">${svg('backlog')}<span>Backlog</span></button>`,
    meta: `${artistLinks(al.artists)} · <span title="${esc(relDate(al.release_date))}">${esc((al.release_date || '').slice(0, 4))}</span> · ${tracks.length} song${tracks.length === 1 ? '' : 's'}, ${longDur(total)}${discs > 1 ? ` · ${discs} discs` : ''}`,
  }) + `<div class="pad album-body"><div class="album-main">${trackTable(tracks, { context: al.uri, showAlbum: false, showArt: false })}
      <div class="album-foot"><p>${al.release_date_precision === 'day' ? 'Released ' + esc(relDate(al.release_date)) : esc((al.release_date || '').slice(0, 4))}</p>
        ${al.label ? `<p>${esc(al.label)}</p>` : ''}${(al.copyrights || []).slice(0, 2).map(c => `<p>${c.type === 'P' ? '℗' : '©'} ${esc(String(c.text || '').replace(/^\s*(\(?[cCpP]\)|[©℗])\s*/, ''))}</p>`).join('')}</div></div>
    <aside class="album-side" id="albumYou"></aside></div>
    <div class="pad"><section id="albumMore"></section></div>`;
  const blb = $('#blToggle');
  if (blb) backlogMod().then(B => {
    const paint = () => { const on = B.inList(al.id); blb.classList.toggle('on', on); blb.querySelector('span').textContent = on ? 'In backlog' : 'Backlog'; blb.title = on ? 'Take it out of your album backlog' : 'Add it to your album backlog: albums you mean to get to'; };
    paint();
    blb.onclick = () => { if (B.inList(al.id)) { B.drop(al.id); toast(`Took “${al.name}” out of your backlog`); } else { B.add({ ...al, total_tracks: tracks.length }); pop(blb.querySelector('.ic')); } paint(); };
  });
  // Your plays of this album
  histItems().then(h => {
    const box = $('#albumYou'); if (!box || !alive()) return;
    const uris = new Set(tracks.map(t => t.uri)), mine = h.filter(x => x.albumId === al.id || uris.has(x.uri));
    if (!mine.length) { box.remove(); return; }
    const per = new Map(); mine.forEach(x => per.set(x.title, (per.get(x.title) || 0) + 1));
    const fav = [...per.entries()].sort((a, b) => b[1] - a[1])[0];
    box.innerHTML = `<section class="side-card"><h3>You &amp; this ${type.toLowerCase()}</h3>
      <div class="you-stats"><div><b>${mine.length}</b><span>plays</span></div><div><b>${longDur(mine.reduce((t, x) => t + (x.ms || 200000), 0)).replace(' min', '<small> min</small>')}</b><span>listened</span></div><div><b>${per.size}/${tracks.length}</b><span>songs heard</span></div></div>
      <p class="muted small-note">Favourite: ${esc(fav[0])} (${fav[1]}×) · first played ${esc(ago(Math.min(...mine.map(x => x.ts)) * 1000))}</p></section>`;
  });
  // More by the main artist
  const main = al.artists?.[0];
  if (main?.id) api(`/artists/${main.id}/albums`, { query: { include_groups: 'album,single', limit: 10 } }).then(d => {
    const more = (d?.items || []).filter(x => x.id !== al.id && x.name !== al.name).slice(0, 8);
    const box = $('#albumMore'); if (!box || !alive() || !more.length) return;
    box.innerHTML = `<div class="sec-head"><h2>More by ${esc(main.name)}</h2><a class="link-btn" data-open="artist:${esc(main.id)}">See discography</a></div>
      <div class="grid">${more.map(a => card({ kind: 'album', id: a.id, uri: a.uri, title: a.name, image: img(a.images), sub: `${(a.release_date || '').slice(0, 4)} · ${a.album_type === 'single' ? (a.total_tracks > 2 ? 'EP' : 'Single') : 'Album'}` })).join('')}</div>`;
  }).catch(() => {});
}

/* ---------------- shared detail helpers ---------------- */
// Amplite's listening history, cached for a minute (it's read by several pages).
const HC = { items: null, p: null, ver: 0 };
// Listening history: read from disk once per session (it can be tens of MB), oldest first, then kept
// up to date as plays are added. Everything (Home, Stats, Timeline, Wrapped …) shares this one copy.
async function histItems() {
  if (!IS_APP) return [];
  if (HC.items) return HC.items;
  return HC.p ??= window.amplite.history('read').then(r => {
    const a = r.items || [];
    for (let i = 1; i < a.length; i++) if (a[i].ts < a[i - 1].ts) { a.sort((x, y) => x.ts - y.ts); break; }
    HC.items = a; HC.ver++; HC.p = null; return a;
  }).catch(() => { HC.p = null; return []; });
}
if (IS_APP) window.amplite.onHistory?.(recs => {
  if (recs === null) { HC.items = []; HC.ver++; return; }
  if (!HC.items || !recs?.length) return;
  const a = HC.items, last = a.at(-1)?.ts || 0;
  a.push(...recs);
  if (recs.some(r => r.ts < last)) a.sort((x, y) => x.ts - y.ts);
  HC.ver++;
});
const longDur = ms => { const m = Math.round(ms / 60000); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`; };
function ago(t) {
  if (!t) return '';
  const d = Math.floor((Date.now() - t) / 864e5);
  if (d <= 0) return 'today'; if (d === 1) return 'yesterday'; if (d < 7) return `${d} days ago`;
  if (d < 35) { const w = Math.round(d / 7); return `${w} week${w === 1 ? '' : 's'} ago`; }
  return new Date(t).toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
}
const dayStr = t => new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

/* ---------------- Discover Mix (weekly) ---------------- */
// Every Monday: 30 songs by artists you've never played, picked from Last.fm's "similar artists" of
// your favourites, one song per artist. Saved as a Spotify playlist too (can be turned off).
const DM = { busy: false, t: null, step: '' };
const dmKey = () => 'discover:' + (S.me?.id || '');
const dmGet = () => store.get(dmKey(), null) || { week: '', at: 0, tracks: [], plId: '' };
const dmSave = d => store.set(dmKey(), d);
// The Monday that starts this week, as YYYY-MM-DD (local time).
function weekStart(t = Date.now()) { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
const dmHasKey = async () => IS_APP && !!(await window.amplite.lastfm('state').catch(() => null))?.state?.key;
async function dmMake({ quiet = false } = {}) {
  if (DM.busy || !S.me) return;
  DM.busy = true; DM.step = 'Looking at what you listen to…'; dmProgress();
  try {
    const hist = await histItems().catch(() => []);
    const cut = Date.now() / 1000 - 90 * 86400, plays = new Map(), known = new Set();
    for (const h of hist) {
      for (const a of h.artists || [h.artist]) if (a) known.add(a);
      if (h.ts >= cut && h.artist) plays.set(h.artists?.[0] || h.artist, (plays.get(h.artists?.[0] || h.artist) || 0) + 1);
    }
    const seeds = [...plays].sort((a, b) => b[1] - a[1]).slice(0, 15).map(([a]) => a);
    DM.step = 'Finding artists you haven’t heard…'; dmProgress();
    const r = await window.amplite.lastfm('discover', { seeds, known: [...known], want: 30 });
    if (!r?.ok) throw new Error(r?.error === 'nokey' ? 'nokey' : r?.error || 'Last.fm didn’t answer');
    if (!r.picks?.length) throw new Error(seeds.length ? 'Last.fm found no new artists this time. Try again later.' : 'Play some music first, so Amplite knows what you like.');
    DM.step = 'Finding the songs on Spotify…'; dmProgress();
    const knownLc = new Set([...known].map(a => a.toLowerCase())), seenArtist = new Set(), out = [];
    // Resolve a few at a time and stop once there are 30 (one song per artist).
    for (let i = 0; i < r.picks.length && out.length < 30; i += 6) {
      const batch = r.picks.slice(i, i + 6);
      const hits = await pool(batch, 3, p => resolveRec(p.artist, p.title));
      hits.forEach((t, j) => {
        if (!t || out.length >= 30) return;
        const a = t.artists[0]?.name?.toLowerCase();
        if (!a || seenArtist.has(a) || knownLc.has(a)) return;
        seenArtist.add(a); out.push({ ...t, because: batch[j].because || [] });
      });
      DM.step = `Finding the songs on Spotify… ${out.length} of 30`; dmProgress();
      if (rateLimited()) break;
    }
    if (out.length < 8) throw new Error('Couldn’t find enough of those songs on Spotify right now. Try again in a bit.');
    const d = dmGet();
    Object.assign(d, { week: weekStart(), at: Date.now(), tracks: out });
    dmSave(d);
    if (CFG.ui.dmSave !== false) await dmToSpotify(d).catch(() => {});
    if (!quiet || S.cur?.name !== 'discover') toast(`Your Discover Mix is ready: ${out.length} songs from artists you haven’t heard`, { label: 'Open', run: () => navigate('discover') });
  } catch (e) {
    S.dmError = e.message;
    if (!quiet) toast(e.message === 'nokey' ? 'Discover Mix needs a Last.fm API key (Settings → Connections).' : e.message);
  } finally {
    DM.busy = false; DM.step = ''; dmProgress();
    if (S.cur?.name === 'discover') navigate('discover', '', false);
    if (S.cur?.name === 'home') dmHome(() => true);
  }
}
// Keep one "Discover Mix" playlist in Spotify and replace its songs each week.
async function dmToSpotify(d) {
  const uris = d.tracks.map(t => t.uri);
  const desc = `Artists you haven't heard yet, picked for you by Amplite every Monday. Week of ${new Date(d.week + 'T12:00:00').toLocaleDateString([], { month: 'long', day: 'numeric' })}.`;
  if (d.plId) {
    try { await api(`/playlists/${d.plId}/items`, { method: 'PUT', body: { uris } }); await api(`/playlists/${d.plId}`, { method: 'PUT', body: { description: desc } }).catch(() => {}); return; }
    catch (e) { if (e.status !== 404 && e.status !== 403) throw e; }
  }
  const pl = await api('/me/playlists', { method: 'POST', body: { name: 'Discover Mix', description: desc, public: false } });
  await api(`/playlists/${pl.id}/items`, { method: 'POST', body: { uris } });
  d.plId = pl.id; dmSave(d);
  loadPlaylists().catch(() => {});
}
// Check on startup and every few hours; make a new mix once a week (Monday or the first time after).
function dmSchedule(first = true) {
  clearTimeout(DM.t);
  DM.t = setTimeout(async () => {
    if (CFG.ui.dmOn !== false && dmGet().week !== weekStart() && !rateLimited() && await dmHasKey()) await dmMake({ quiet: true });
    dmSchedule(false);
  }, first ? 90e3 : 3 * 3600e3);
}
function dmProgress() {
  const el = $('#dmStatus'); if (el) el.innerHTML = DM.busy ? `<span class="nr-spin"></span>${esc(DM.step)}` : '';
  const b = $('#dmNew'); if (b) b.disabled = DM.busy;
}
const dmCover = d => `<div class="dm-art">${[0, 1, 2, 3].map(i => d.tracks[i]?.album?.image ? `<img src="${esc(d.tracks[i].album.image)}" alt="">` : '<i></i>').join('')}<span>Discover<br>Mix</span></div>`;
async function viewDiscover(el, _a, alive) {
  const d = dmGet(), has = d.tracks.length > 0, hasKey = await dmHasKey();
  if (!alive()) return;
  const total = d.tracks.reduce((t, x) => t + (x.duration || 0), 0);
  S.hero = null;
  el.innerHTML = hero({
    art: dmCover(d), kind: 'Made for you', title: 'Discover Mix',
    desc: 'Artists you haven’t played yet, picked from the ones you love. A new mix every Monday.',
    meta: has ? `Week of ${new Date(d.week + 'T12:00:00').toLocaleDateString([], { month: 'long', day: 'numeric' })} · ${d.tracks.length} songs, ${longDur(total)}` : '',
    extra: `<button class="pill-btn ghost" id="dmNew" title="Make a new mix now">${svg('refresh')} New mix</button>${d.plId ? `<button class="pill-btn ghost" data-open="playlist:${esc(d.plId)}">Open the playlist</button>` : ''}`,
  }) + `<div class="pad"><p class="nr-sub" id="dmStatus"></p>
    <label class="nr-opt"><input type="checkbox" id="dmSaveCb" ${CFG.ui.dmSave !== false ? 'checked' : ''}> Keep it as a “Discover Mix” playlist in Spotify</label>
    ${has ? trackTable(d.tracks) : `<div class="empty"><h2>${DM.busy ? 'Making your first mix…' : 'No mix yet'}</h2><p>${S.dmError === 'nokey' || !hasKey ? 'Discover Mix uses Last.fm to find artists similar to your favourites. Add a free Last.fm API key in Settings → Connections, then click New mix.' : esc(S.dmError || 'Click New mix to make one now.')}</p></div>`}</div>`;
  // "Because you like …" under each song.
  if (has) $$('.tracks .trow', el).forEach(row => {
    const t = d.tracks[+row.dataset.idx], b = t?.because?.filter(Boolean);
    if (b?.length) row.querySelector('.ttext')?.insertAdjacentHTML('beforeend', `<div class="tbecause">Because you like ${b.map(esc).join(' and ')}</div>`);
  });
  $('#dmNew').onclick = () => { S.dmError = ''; dmMake(); };
  $('#dmSaveCb').onchange = e => { setK('ui.dmSave', e.target.checked); if (e.target.checked && has) dmToSpotify(dmGet()).then(() => toast('Saved as “Discover Mix” in your playlists.')).catch(er => toast(er.message)); };
  dmProgress();
  if (!has && !DM.busy && hasKey && !S.dmError) dmMake({ quiet: true });
}
// Home: a banner for this week's mix.
function dmHome(alive) {
  const box = $('#hDiscover'); if (!box || !alive()) return;
  const d = dmGet(); if (!d.tracks.length) { box.hidden = true; return; }
  const names = [...new Set(d.tracks.map(t => t.artists[0]?.name).filter(Boolean))].slice(0, 4);
  box.hidden = false;
  box.innerHTML = `<div class="dm-banner" data-open="discover:">${dmCover(d)}<div class="dm-text"><small>Made for you · ${d.week === weekStart() ? 'new this week' : 'last week’s mix'}</small><h3>Discover Mix</h3>
    <p>${names.map(esc).join(', ')} and more, ${d.tracks.length} songs from artists you haven’t heard.</p></div>
    <button class="big-play" data-dm-play title="Play">${svg('play')}</button></div>`;
  box.querySelector('[data-dm-play]').onclick = e => { e.stopPropagation(); playUris(d.tracks.filter(t => t.playable !== false).map(t => t.uri), 0); };
}

/* ---------------- new releases (Release Radar) ---------------- */
// Checks the artists you follow (plus, optionally, the ones you play most) for new albums and
// singles in the background: once a day per artist, one request at a time with gaps, so it never
// trips Spotify's rate limit, and it picks up where it stopped if Amplite closes mid-check.
const NR = { busy: false, done: 0, total: 0, t: null, keep: 56 }; // keep releases from the last 8 weeks
const nrKey = () => 'radar:' + (S.me?.id || '');
const nrGet = () => { const r = store.get(nrKey(), null) || {}; return { at: r.at || 0, items: r.items || [], seen: r.seen || [], scanned: r.scanned || {}, artists: r.artists || 0, first: r.first ?? true }; };
const nrSave = r => store.set(nrKey(), r);
const relTime = d => { const t = Date.parse(d + 'T12:00:00'); return isNaN(t) ? 0 : t; };
const sinceStr = t => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : ago(t); };
function nrUnseen(r = nrGet()) { const seen = new Set(r.seen), cut = Date.now() - 14 * 864e5; return r.items.filter(x => !seen.has(x.id) && relTime(x.date) >= cut).length; }
function nrBadge() {
  const b = $('#nrBadge'); if (!b) return;
  const n = nrUnseen(), up = n > (+b.dataset.n || 0); b.dataset.n = n; b.textContent = n > 99 ? '99+' : String(n); b.hidden = !n; if (up && n) { bump(b); bellRing(b.closest('.nav-item')?.querySelector('svg')); }
}
async function nrArtists(fresh = false) {
  const out = new Map();
  S.nrNoFollow = false;
  try {
    let query = { type: 'artist', limit: 50 };
    for (let i = 0; i < 20; i++) {
      const d = await api('/me/following', { query, bg: true, fresh }); const a = d?.artists; if (!a) break;
      for (const x of a.items || []) out.set(x.id, x.name);
      if (!a.next || !a.cursors?.after) break;
      query = { type: 'artist', limit: 50, after: a.cursors.after };
    }
  } catch (e) {
    if (e?.status === 429) throw e;
    if (e?.status === 401 || e?.status === 403) S.nrNoFollow = !(store.get('token')?.scope || '').includes('user-follow-read');
  }
  if (CFG.ui.nrTop !== false) {
    // The artists you've played most over the last 3 months count too (5+ plays), up to 40 of them.
    const cut = Date.now() / 1000 - 90 * 86400, c = new Map();
    for (const h of await histItems().catch(() => [])) if (h.ts >= cut && h.artistIds?.[0]) { const k = h.artistIds[0]; c.set(k, { n: (c.get(k)?.n || 0) + 1, name: h.artists?.[0] || h.artist }); }
    [...c].filter(([, v]) => v.n >= 5).sort((a, b) => b[1].n - a[1].n).slice(0, 40).forEach(([id, v]) => { if (!out.has(id)) out.set(id, v.name); });
  }
  return out;
}
async function nrScan(force = false) {
  if (NR.busy || !S.me || rateLimited()) return;
  NR.busy = true; NR.done = NR.total = 0; nrProgress();
  const r = nrGet(), before = new Set(r.items.map(x => x.id)), fresh = [];
  const cut = Date.now() - NR.keep * 864e5;
  try {
    const artists = await nrArtists(force);
    r.artists = artists.size;
    const due = [...artists.keys()].filter(id => force || Date.now() - (r.scanned[id] || 0) > 20 * 3600e3);
    NR.total = due.length; nrProgress();
    for (const id of due) {
      if (rateLimited()) break;
      let d;
      try { d = await api(`/artists/${id}/albums`, { bg: true, fresh: force, query: { include_groups: 'album,single', limit: 10 } }); }
      catch (e) { if (e.status === 429) break; r.scanned[id] = Date.now(); NR.done++; continue; }
      for (const a of d?.items || []) {
        const t = relTime(a.release_date);
        if (a.release_date_precision !== 'day' || t < cut || t > Date.now() + 864e5) continue;
        const it = { id: a.id, uri: a.uri, name: a.name, type: a.album_type === 'single' && a.total_tracks > 3 ? 'ep' : a.album_type, tracks: a.total_tracks, date: a.release_date, image: img(a.images, 300), artists: (a.artists || []).map(x => ({ id: x.id, name: x.name })) };
        // The same release often comes twice (clean / explicit, or listed under each artist).
        if (r.items.some(x => x.id === it.id || (x.name.toLowerCase() === it.name.toLowerCase() && x.artists[0]?.id === it.artists[0]?.id))) continue;
        r.items.push(it); if (!before.has(it.id)) fresh.push(it);
      }
      r.scanned[id] = Date.now(); NR.done++;
      if (NR.done % 10 === 0) { nrSave(r); nrProgress(); if (S.cur?.name === 'releases') nrDraw(); }
    }
    r.items = r.items.filter(x => relTime(x.date) >= cut).sort((a, b) => relTime(b.date) - relTime(a.date) || a.name.localeCompare(b.name));
    for (const k of Object.keys(r.scanned)) if (!artists.has(k)) delete r.scanned[k]; // unfollowed artists
    // First full check: only this week's releases count as new, so you don't start with 40 badges.
    if (r.first && NR.done === NR.total) { r.seen = [...new Set([...r.seen, ...r.items.filter(x => relTime(x.date) < Date.now() - 7 * 864e5).map(x => x.id)])]; r.first = false; }
    r.seen = r.seen.filter(id => r.items.some(x => x.id === id));
    r.at = Date.now(); nrSave(r);
    const seen = new Set(r.seen), news = fresh.filter(x => !seen.has(x.id) && relTime(x.date) >= Date.now() - 14 * 864e5);
    if (news.length && S.cur?.name !== 'releases') toast(news.length === 1 ? `New from ${news[0].artists[0]?.name}: ${news[0].name}` : `${news.length} new releases from artists you like`, { label: 'Show', run: () => navigate('releases') });
  } catch {} finally {
    NR.busy = false; nrProgress(); nrBadge();
    if (S.cur?.name === 'releases') nrDraw();
    if (IS_APP && CFG.ui.radar !== false) radarMake().catch(() => {}); // once a week, from Friday on
  }
}
// First check 45 s after startup, then every 6 hours.
function nrSchedule() {
  clearTimeout(NR.t);
  const at = nrGet().at, wait = at ? Math.max(45e3, 6 * 3600e3 - (Date.now() - at)) : 45e3;
  NR.t = setTimeout(async () => { await nrScan(); nrSchedule(); }, wait);
}
function nrProgress() {
  const el = $('#nrStatus'); if (!el) return;
  const r = nrGet();
  el.innerHTML = NR.busy
    ? `<span class="nr-spin"></span>Checking ${NR.total ? `${NR.done} of ${NR.total} artists` : 'your artists'}…`
    : r.at ? `From ${r.artists} artists · checked ${sinceStr(r.at)}` : '';
  const b = $('#nrRefresh'); if (b) b.disabled = NR.busy;
}
const nrDay = t => new Date(t).toLocaleDateString([], { month: 'short', day: 'numeric' });
const TYPE_NAME = { album: 'Album', single: 'Single', ep: 'EP', compilation: 'Compilation' };
function nrDraw() {
  const box = $('#nrList'); if (!box) return;
  const r = nrGet(), seen = new Set(S.nrSeenBefore || r.seen), f = store.get('nrFilter', 'all');
  const items = r.items.filter(x => f === 'all' || (f === 'albums' ? x.type === 'album' || x.type === 'compilation' : x.type === 'single' || x.type === 'ep'));
  $$('[data-nrf]').forEach(b => b.classList.toggle('on', b.dataset.nrf === f));
  if (!items.length) {
    box.innerHTML = NR.busy ? '<div class="grid">' + '<div class="skel"></div>'.repeat(6) + '</div>'
      : S.nrNoFollow ? `<div class="empty small"><p>Amplite needs permission to see the artists you follow.</p><button class="pill-btn" data-allow-login>Allow</button></div>`
      : `<div class="empty"><h2>Nothing new right now</h2><p>${r.artists ? 'New albums and singles from the past 8 weeks show up here.' : 'Follow artists (the Follow button on their page) and their new albums and singles show up here.'}</p></div>`;
    return;
  }
  const now = Date.now(), wk = 7 * 864e5, used = new Set();
  const groups = [['This week', x => now - relTime(x.date) < wk], ['Last week', x => now - relTime(x.date) < 2 * wk], ['Earlier', () => true]];
  box.innerHTML = groups.map(([label, test]) => {
    const g = items.filter(x => !used.has(x.id) && test(x)); g.forEach(x => used.add(x.id));
    if (!g.length) return '';
    return `<section><h2>${label} <em>${g.length}</em></h2><div class="grid">${g.map(x => `<div class="card nr-card" data-open="album:${esc(x.id)}" ${pinAttr({ type: 'album', id: x.id, uri: x.uri, name: x.name, image: x.image })}>
      <div class="art">${x.image ? `<img src="${esc(x.image)}" alt="" loading="lazy">` : `<div class="ph">${svg('music')}</div>`}${seen.has(x.id) ? '' : '<span class="nr-new">NEW</span>'}
        <button class="card-play" data-play="${esc(x.uri)}" title="Play">${svg('play')}</button></div>
      <div class="card-title">${esc(x.name)}</div>
      <div class="card-sub">${x.artists.slice(0, 2).map(a => `<a data-open="artist:${esc(a.id)}">${esc(a.name)}</a>`).join(', ')}</div>
      <div class="card-sub nr-when">${TYPE_NAME[x.type] || 'Release'}${x.tracks > 1 ? ` · ${x.tracks} songs` : ''} · ${nrDay(relTime(x.date))}</div></div>`).join('')}</div></section>`;
  }).join('');
}
async function viewReleases(el) {
  const r = nrGet();
  S.nrSeenBefore = r.seen.slice(); // the NEW tags stay while you're on the page
  el.innerHTML = `<div class="pad nr"><header class="lib-head"><div><h1>New releases</h1><p class="nr-sub" id="nrStatus"></p></div>
      <div class="lib-ctl"><div class="seg st-range"><button data-nrf="all">All</button><button data-nrf="albums">Albums</button><button data-nrf="singles">Singles &amp; EPs</button></div>
      <button class="pill-btn" id="nrPlayAll" title="Play the songs from the last two weeks of releases">${svg('play')} Play new songs</button>${IS_APP ? `<button class="pill-btn ghost" id="rrOpen" ${(store.get(rrKey(), null) || {}).plId ? `data-open="playlist:${esc(store.get(rrKey()).plId)}"` : 'hidden'} title="This week’s new songs as a playlist in your Spotify, refreshed every Friday">${svg('bell')} Release Radar</button><button class="icon-btn" id="rrMake" title="Make this week’s Release Radar again now">${svg('refresh')}</button>` : ''}
      <button class="icon-btn" id="nrRefresh" title="Check again now">${svg('refresh')}</button></div></header>
    <label class="nr-opt"><input type="checkbox" id="nrTop" ${CFG.ui.nrTop !== false ? 'checked' : ''}> Also include the artists you play most, not only the ones you follow</label>
    <div id="nrList"></div></div>`;
  nrProgress(); nrDraw();
  el.querySelector('.seg').onclick = e => { const b = e.target.closest('[data-nrf]'); if (b) { store.set('nrFilter', b.dataset.nrf); nrDraw(); } };
  $('#nrRefresh').onclick = () => nrScan(true);
  $('#nrTop').onchange = e => { setK('ui.nrTop', e.target.checked); nrScan(); };
  $('#nrPlayAll').onclick = nrPlayAll;
  const rm = $('#rrMake'); if (rm) rm.onclick = async () => { rm.disabled = true; await radarMake({ quiet: false, force: true }); rm.disabled = false; };
  $('#nrList').addEventListener('click', e => { if (e.target.closest('[data-allow-login]')) login(); });
  // Opening the page marks everything as seen, which clears the badge.
  r.seen = [...new Set([...r.seen, ...r.items.map(x => x.id)])]; nrSave(r); nrBadge();
  if (!r.at && !NR.busy) nrScan();
}
async function nrPlayAll() {
  const recent = nrGet().items.filter(x => Date.now() - relTime(x.date) < 14 * 864e5).slice(0, 15);
  if (!recent.length) return toast('Nothing from the last two weeks yet.');
  const uris = [];
  for (const x of recent) {
    try { const d = await api(`/albums/${x.id}/tracks`, { query: { limit: 50 } }); (d?.items || []).forEach(t => uris.push(t.uri)); } catch (e) { if (e.status === 429) break; }
  }
  if (uris.length) playUris(uris.slice(0, 100), 0); else toast('Couldn’t load those songs.');
}

/* ---------------- artist page ---------------- */
// Spotify no longer gives apps an artist's top tracks, related artists or follower counts, so the
// page is built from: Spotify (profile, releases, popular songs via search), Last.fm (bio, listeners,
// your scrobbles, tags, similar artists — when a key is set) and your own Amplite history.
const ARTH = { similar: null };
const fmtNum = n => n >= 1e9 ? (n / 1e9).toFixed(1).replace(/\.0$/, '') + 'B' : n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'K' : String(n);
function needsScope(e, word, what) {
  if (e?.status !== 401 && e?.status !== 403) return false;
  if ((store.get('token')?.scope || '').includes(word)) return false;
  toast(`Amplite needs permission to ${what}.`, { label: 'Allow', run: login });
  return true;
}
// The hero takes its colour from the artist's photo.
async function tintFrom(url) {
  if (!IS_APP || !url) return '';
  try {
    const data = await window.amplite.imageData(url); if (!data) return '';
    const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = data; });
    const c = document.createElement('canvas'); c.width = c.height = 16; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, 16, 16);
    const d = x.getImageData(0, 0, 16, 16).data; let r = 0, g = 0, b = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) { const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]); const w = (mx - mn) / 255 + 0.08; r += d[i] * w; g += d[i + 1] * w; b += d[i + 2] * w; n += w; }
    const k = v => Math.round(Math.min(200, v / n));
    return `rgb(${k(r)}, ${k(g)}, ${k(b)})`;
  } catch { return ''; }
}
async function isFollowing(ar) {
  try { const r = await api('/me/library/contains', { query: { uris: ar.uri } }); if (Array.isArray(r)) return !!r[0]; } catch {}
  try { const r = await api('/me/following/contains', { query: { type: 'artist', ids: ar.id } }); return !!r?.[0]; } catch { return null; }
}
async function setFollow(ar, on, btn) {
  btn.disabled = true;
  const method = on ? 'PUT' : 'DELETE';
  try {
    try { await api('/me/library', { method, query: { uris: ar.uri } }); }
    catch (e) { if (e.status === 401 || (e.status === 403 && !(store.get('token')?.scope || '').includes('user-follow'))) throw e; await api('/me/following', { method, query: { type: 'artist', ids: ar.id } }); }
    btn.classList.toggle('on', on); btn.textContent = on ? 'Following' : 'Follow'; if (on) followFill(btn);
    purgeCache(/\/me\/following|\/me\/library/);
    toast(on ? `Following ${ar.name}` : `Unfollowed ${ar.name}`);
  } catch (e) { if (!needsScope(e, 'user-follow-modify', 'follow artists')) toast(`Couldn’t ${on ? 'follow' : 'unfollow'}: ${e.message}`); }
  btn.disabled = false;
}
// Your own listening of this artist, from Amplite's history.
async function artistHistory(name) {
  if (!IS_APP) return null;
  try {
    const r = { items: await histItems() }, k = recKey(name, ''), mine = [], totals = new Map();
    for (const x of r.items || []) {
      const names = x.artists?.length ? x.artists : [x.artist];
      for (const a of names) { if (!a) continue; const kk = recKey(a, ''); totals.set(kk, (totals.get(kk) || 0) + (x.ms || 200000)); }
      if (names.some(a => recKey(a, '') === k)) mine.push(x);
    }
    if (!mine.length) return { plays: 0 };
    const ms = mine.reduce((t, x) => t + (x.ms || 200000), 0);
    const rank = [...totals.values()].filter(v => v > ms).length + 1;
    const songs = new Map(); mine.forEach(x => { const sk = x.uri || recKey(name, x.title); const e = songs.get(sk) || { title: x.title, uri: x.uri, image: x.image, plays: 0 }; e.plays++; if (!e.image && x.image) e.image = x.image; songs.set(sk, e); });
    return { plays: mine.length, ms, rank, of: totals.size, first: Math.min(...mine.map(x => x.ts)) * 1000, last: Math.max(...mine.map(x => x.ts)) * 1000,
      week: mine.filter(x => x.ts * 1000 > Date.now() - 7 * 864e5).length, top: [...songs.values()].sort((a, b) => b.plays - a.plays).slice(0, 5) };
  } catch { return null; }
}
// Spotify artist for a Last.fm name (photo + id), remembered for 30 days.
async function spotifyArtistByName(name) {
  const m = (ARTH.similar ??= store.get('simartists', {}) || {}), k = recKey(name, '');
  if (m[k] && Date.now() - m[k].at < 30 * 864e5) return m[k].id ? m[k] : null;
  let out = { at: Date.now() };
  try {
    const d = await api('/search', { bg: true, query: { q: `artist:"${name.replace(/"/g, '')}"`, type: 'artist', limit: 3 } });
    const a = (d.artists?.items || []).find(x => recKey(x.name, '') === k) || null;
    if (a) out = { id: a.id, uri: a.uri, name: a.name, img: img(a.images, 300), at: Date.now() };
  } catch { return null; } // busy: try again another time
  m[k] = out; const keys = Object.keys(m); if (keys.length > 800) keys.slice(0, 200).forEach(x => delete m[x]); store.set('simartists', m);
  return out.id ? out : null;
}
const relDate = d => { if (!d) return ''; const p = d.split('-'); return p.length === 3 ? new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : p[0]; };
const GROUPS = [['album', 'Albums'], ['single', 'Singles & EPs'], ['compilation', 'Compilations'], ['appears_on', 'Appears on']];

// Artist pages: everything they need is fetched once and kept for 10 minutes, and starts loading
// the moment you hover an artist link, so opening one (or going back to it) is close to instant.
// Releases: the first page of each kind (albums, singles …) comes with the page and gives the real
// totals; the rest of a kind loads when you open its tab, so big discographies are complete without
// dozens of requests up front. Spotify pages these 10 at a time for personal apps.
const ART = new Map();
const REL_MAX = 500, relQuery = (g, offset = 0) => ({ include_groups: g, limit: 10, offset });
// The same release often comes more than once (clean and explicit, or one per country).
const relKey = a => `${String(a.name || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')}|${a.album_type}|${a.total_tracks}`;
function dedupeReleases(list) { const seen = new Set(); return list.filter(a => a && !seen.has(relKey(a)) && seen.add(relKey(a))); }
function artistData(id) {
  const c = ART.get(id); if (c && Date.now() - c.at < 600e3) return c;
  const ar = api(`/artists/${id}`);
  // First page of each kind, two kinds at a time, retrying a failed one after a pause.
  // If one still fails, the page offers a Retry instead of showing an empty discography.
  const groups = (async () => {
    const one = async g => {
      for (let i = 0; i < 3; i++) {
        try { const d = await api(`/artists/${id}/albums`, { query: relQuery(g) }); const items = (d?.items || []).filter(Boolean); return { g, items: dedupeReleases(items), total: d?.total ?? items.length, full: !d?.next || (d?.total ?? 0) <= 10 }; }
        catch (e) { if (i < 2) await sleep(e?.status === 429 ? 3000 : 900); }
      }
      ART.delete(id); throw new Error('releases');
    };
    const out = [];
    for (let i = 0; i < GROUPS.length; i += 2) out.push(...await Promise.all(GROUPS.slice(i, i + 2).map(([g]) => one(g))));
    return out;
  })();
  groups.catch(() => {});
  // Popular: the artist's real top 10 from Spotify's public artist widget (in Spotify's order),
  // with the full song details from the Web API. If the widget can't be read, a search for their songs.
  const popular = (async () => {
    const top = IS_APP && window.amplite.mix ? await window.amplite.mix('top', { id }).catch(() => null) : null;
    const ids = (top?.tracks || []).map(t => t.id);
    if (ids.length) { const list = await tracksByIds(ids).catch(() => []); if (list.length >= Math.min(5, ids.length)) return { list, top: true }; }
    const a = await ar;
    const d = await api('/search', { query: { q: `artist:"${a.name.replace(/"/g, '')}"`, type: 'track', market: 'from_token', limit: 10 } });
    return { list: (d.tracks?.items || []).map(norm).filter(t => t && t.artists.some(x => x.id === id)), top: false };
  })().catch(() => ({ list: [], top: false }));
  const listeners = IS_APP ? (window.amplite.artistListeners?.(id) || Promise.resolve(null)).catch(() => null) : Promise.resolve(null);
  const e = { at: Date.now(), ar, groups, popular, listeners };
  ar.catch(() => ART.delete(id));
  ART.set(id, e);
  if (ART.size > 40) ART.delete(ART.keys().next().value);
  return e;
}
// The rest of one kind of release (everything past the first page), 3 pages at a time.
// Stops when you leave the artist's page (keep() turns false); the rest loads next time.
const onArtist = id => () => S.cur?.name === 'artist' && S.cur?.arg === id;
function loadAllReleases(id, G, keep = onArtist(id)) {
  if (G.full) return Promise.resolve(G);
  return (G.loading ??= (async () => {
    const want = Math.min(G.total, REL_MAX), offs = [];
    for (let o = 10; o < want; o += 10) offs.push(o);
    const got = [...G.items];
    for (let i = 0; i < offs.length; i += 3) {
      const pages = await Promise.all(offs.slice(i, i + 3).map(async o => {
        for (let k = 0; k < 2; k++) { try { return await api(`/artists/${id}/albums`, { query: relQuery(G.g, o) }); } catch (e) { if (e?.status === 429) break; await sleep(900); } }
        G.partial = true; return null;
      }));
      pages.forEach(p => got.push(...(p?.items || []).filter(Boolean)));
      if (rateLimited()) { G.partial = true; break; }
      if (!keep()) { G.items = dedupeReleases(got); G.loading = null; return G; } // left the page: not full yet
    }
    G.items = dedupeReleases(got); G.full = true; G.loading = null;
    return G;
  })());
}
// Every song from an artist's albums and singles, newest release first, each song once.
// Albums come 20 at a time with their song lists (Spotify allows this again for personal apps);
// if that's refused, one album at a time for the newest 60.
async function artistAllSongs(id, D, keep = onArtist(id)) {
  return (D.songs ??= (async () => {
    const gs = await D.groups;
    const [al, si] = await Promise.all([loadAllReleases(id, gs[0], keep), loadAllReleases(id, gs[1], keep)]);
    if (!al.full || !si.full) { const e = new Error('left'); e.left = true; throw e; }
    const rels = [...al.items, ...si.items].sort((a, b) => (b.release_date || '').localeCompare(a.release_date || '') || (a.album_type === 'album' ? -1 : 1)).slice(0, 400);
    const full = new Map();
    if (Date.now() - (store.get('albumsBatchOff', 0) || 0) > 7 * 864e5) {
      for (let i = 0; i < rels.length; i += 20) {
        if (!keep()) { const e = new Error('left'); e.left = true; throw e; }
        try { const d = await api('/albums', { query: { ids: rels.slice(i, i + 20).map(a => a.id).join(','), market: 'from_token' } }); (d?.albums || []).forEach(a => a && full.set(a.id, a)); }
        catch (e) { if ([400, 403, 404].includes(e.status)) store.set('albumsBatchOff', Date.now()); break; }
      }
    }
    const left = rels.filter(a => !full.has(a.id)).slice(0, 60);
    if (left.length) await pool(left, 3, async a => { if (rateLimited() || !keep()) return; try { full.set(a.id, await api(`/albums/${a.id}`, { query: { market: 'from_token' } })); } catch {} });
    const out = [], seen = new Set();
    for (const r of rels) {
      const a = full.get(r.id); if (!a) continue;
      let items = a.tracks?.items || [], next = a.tracks?.next;
      while (next && items.length < 300) { try { const p = await api(next); items = items.concat(p?.items || []); next = p?.next; } catch { break; } }
      for (const t of items) {
        if (!t?.artists?.some(x => x.id === id)) continue;
        const k = String(t.name || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
        if (!k || seen.has(k)) continue; seen.add(k);
        const n = norm({ ...t, album: { id: a.id, name: a.name, images: a.images } }); if (n) out.push(n);
      }
    }
    return { list: out, partial: !!(al.partial || si.partial) || rels.some(r => !full.has(r.id)) };
  })().catch(e => { D.songs = null; throw e; }));
}
let artHoverT = 0;
document.addEventListener('pointerover', e => {
  const a = e.target.closest?.('[data-open^="artist:"]'); if (!a) return;
  clearTimeout(artHoverT);
  artHoverT = setTimeout(() => { const id = a.dataset.open.slice(7); if (id && !rateLimited()) api(`/artists/${id}`).catch(() => {}); }, 200);
}, { passive: true });
const skelRows = n => `<div class="skel-rows">${Array.from({ length: n }, () => '<div class="skel-row"><i></i><b></b><span></span></div>').join('')}</div>`;
const skelCards = n => `<div class="grid">${Array.from({ length: n }, () => '<div class="skel-card"><i></i><b></b><span></span></div>').join('')}</div>`;

async function viewArtist(el, id, alive) {
  const D = artistData(id);
  const ar = await D.ar;
  if (!alive()) return;
  const photo = img(ar.images);
  S.hero = { context: ar.uri };
  S.heroPin = { type: 'artist', id: ar.id, uri: ar.uri, name: ar.name, image: img(ar.images, 64) };
  let popular = [];
  // 1) The header and buttons show right away; the songs and releases fill in as they arrive.
  el.innerHTML = `<header class="art-hero" id="artHero">
      <div class="art-bg" ${photo ? `style="background-image:url('${esc(photo)}')"` : ''}></div>
      <div class="art-hero-in">
        ${photo ? `<img class="art-photo" src="${esc(photo)}" alt="" decoding="async">` : `<div class="art-photo ph">${svg('user')}</div>`}
        <div class="art-head">
          <div class="hero-kind">Artist</div>
          <h1 class="art-name">${esc(ar.name)}</h1>
          <div class="art-stats" id="artStats"><span class="stat skel-stat" id="artMonthly"></span>${ar.followers?.total ? `<span class="stat"><b>${fmtNum(ar.followers.total)}</b> followers</span>` : ''}${(ar.genres || []).slice(0, 4).map(g => `<span class="chip">${esc(g)}</span>`).join('')}</div>
        </div>
      </div>
    </header>
    <div class="actions pad art-actions">
      <button class="big-play" data-hero-play title="Play ${esc(ar.name)}">${svg('play')}</button>
      <button class="pin-btn" data-art-shuffle title="Shuffle their popular songs" hidden>${svg('shuffle')}<span>Shuffle</span></button>
      <button class="pin-btn" data-art-radio title="Play their popular songs, then similar artists">${svg('radio')}<span>Radio</span></button>
      ${IS_APP ? `<button class="pin-btn" data-open="setlists:artist:${esc(ar.name)}" title="Their concerts’ setlists, as playlists">${svg('setlist')}<span>Setlists</span></button>` : ''}
      <button class="pin-btn follow-btn" id="followBtn" disabled>Follow</button>
      <button class="pin-btn ${isPinned(S.heroPin) ? 'on' : ''}" data-pin-toggle title="${isPinned(S.heroPin) ? 'Unpin' : 'Pin to sidebar'}">${svg('pin')}<span>${isPinned(S.heroPin) ? 'Pinned' : 'Pin'}</span></button>
    </div>
    <div class="pad art-body">
      <div class="art-main">
        <div id="artLatest"></div>
        <section id="artPop"><div class="sec-head"><h2>Popular</h2></div>${skelRows(6)}</section>
      </div>
      <aside class="art-side">
        <section class="side-card" id="artYou"><h3>You &amp; ${esc(ar.name)}</h3><div class="loading small"><span></span><span></span><span></span></div></section>
        <section class="side-card" id="artAbout"><h3>About</h3><div class="loading small"><span></span><span></span><span></span></div></section>
      </aside>
    </div>
    <div class="pad"><section class="art-disc" id="artDiscSec"><div class="sec-head"><h2>Discography</h2></div>${skelCards(6)}</section>
      <section id="artSimilar"></section></div>`;
  headliner(el);
  // monthly listeners (from Spotify's public artist page)
  D.listeners.then(v => { const m = $('#artMonthly'); if (!m || !alive()) return; if (v) { m.innerHTML = `<b>${esc(v)}</b> monthly listeners`; m.classList.remove('skel-stat'); m.classList.add('fade-in'); } else m.remove(); });
  // buttons
  el.querySelector('.art-actions').addEventListener('click', async e => {
    if (e.target.closest('[data-art-shuffle]')) { const ok = S.lists[0]?.tracks.filter(t => t.playable) || []; if (ok.length) playUris((await smartOrder(ok)).map(t => t.uri), 0); }
    if (e.target.closest('[data-art-radio]')) artistRadio(ar, popular, el.querySelector('.art-photo'));
    const fb = e.target.closest('#followBtn'); if (fb) setFollow(ar, !fb.classList.contains('on'), fb);
  });
  isFollowing(ar).then(f => { const b = $('#followBtn'); if (!b || !alive()) return; b.disabled = false; if (f) { b.classList.add('on'); b.textContent = 'Following'; } });
  tintFrom(img(ar.images, 160)).then(c => { if (c && alive()) $('#artHero')?.style.setProperty('--tint', c); });
  // 2) popular songs: Spotify's own top 10 for the artist, then more of their songs on request
  D.popular.then(({ list, top }) => {
    if (!alive()) return; popular = list;
    const box = $('#artPop'); if (!box) return;
    const popLi = S.lists.length;
    box.innerHTML = `<div class="sec-head"><h2>Popular</h2></div>
      ${popular.length ? trackTable(popular, { context: null, showAlbum: true, showArt: true }) : '<p class="muted">Spotify didn’t return songs for this artist just now. Their albums are below, or hit play to hear them.</p>'}
      ${popular.length ? `<button class="pill-btn ghost" data-art-more title="${top ? 'More of their songs, after their top 10' : 'More of their songs'}">Show more</button>` : ''}`;
    box.classList.add('fade-in'); markPlaying();
    if (popular.length > 2) el.querySelector('[data-art-shuffle]')?.removeAttribute('hidden');
    // More songs: Spotify's search for the artist, 10 at a time, skipping songs already shown
    // and other artists with the same name. Keeps going until a page adds nothing new.
    let more = 0, empty = 0;
    box.querySelector('[data-art-more]')?.addEventListener('click', async e => {
      const b = e.currentTarget; b.disabled = true; b.textContent = 'Loading…';
      try {
        const L = S.lists[popLi]; if (!L) return;
        const have = new Set(L.orig.map(t => t.uri)), names = new Set(L.orig.map(t => t.name.toLowerCase()));
        let added = 0;
        while (!added && more < 200 && empty < 2) {
          const d = await api('/search', { query: { q: `artist:"${ar.name.replace(/"/g, '')}"`, type: 'track', market: 'from_token', limit: 10, offset: more } }); more += 10;
          const items = d.tracks?.items || [];
          const add = items.map(norm).filter(t => t && t.artists.some(a => a.id === id) && !have.has(t.uri) && !names.has(t.name.toLowerCase()));
          add.forEach(t => { have.add(t.uri); names.add(t.name.toLowerCase()); appendToList(L, t); });
          added += add.length; if (!add.length) empty++; else empty = 0;
          if (!items.length || !d.tracks?.next) { empty = 2; break; }
        }
        if (empty >= 2 || more >= 200) { b.remove(); if (!added) toast(`That’s all of ${ar.name}’s songs Spotify’s search finds. All songs under Discography lists every one.`); }
        else { b.disabled = false; b.textContent = 'Show more'; }
      } catch { b.disabled = false; b.textContent = 'Show more'; }
    });
    artistHistory(ar.name).then(h => { if (alive()) renderArtistYou(ar, h, popular); });
  });
  // 3) releases
  D.groups.catch(() => {
    const ds = $('#artDiscSec'); if (!ds || !alive()) return;
    ds.innerHTML = `<div class="sec-head"><h2>Discography</h2></div><p class="muted">Spotify didn’t send ${esc(ar.name)}’s releases just now. <button class="link-btn" data-art-retry>Try again</button></p>`;
    ds.querySelector('[data-art-retry]').addEventListener('click', () => { ART.delete(id); navigate('artist', id, false); });
  });
  D.groups.then(groups => {
    if (!alive()) return;
    const byDate = list => [...list].sort((a, b) => (b.release_date || '').localeCompare(a.release_date || ''));
    const latest = byDate([...groups[0].items, ...groups[1].items])[0], counts = groups.map(G => G.total);
    const tab = store.get('artTab', 'album');
    const firstTab = tab === 'songs' && (counts[0] || counts[1]) ? 'songs' : counts[GROUPS.findIndex(g => g[0] === tab)] ? tab : (GROUPS.find((g, i) => counts[i])?.[0] || 'album');
    const lt = $('#artLatest');
    if (lt && latest) { lt.innerHTML = `<section class="art-latest fade-in"><h2>Latest release</h2>
          <button class="latest-card" data-open="album:${esc(latest.id)}">
            ${img(latest.images, 300) ? `<img src="${esc(img(latest.images, 300))}" alt="" decoding="async">` : `<div class="ph">${svg('music')}</div>`}
            <div><div class="hero-kind">${latest.album_type === 'single' ? (latest.total_tracks > 1 ? 'EP · ' + latest.total_tracks + ' songs' : 'Single') : 'Album · ' + latest.total_tracks + ' songs'}</div>
              <div class="latest-title">${esc(latest.name)}</div><div class="muted">${esc(relDate(latest.release_date))}</div></div>
          </button></section>`; }
    const ds = $('#artDiscSec'); if (!ds) return;
    ds.innerHTML = `<div class="sec-head"><h2>Discography</h2>
      <div class="seg st-range">${GROUPS.map(([g, l], i) => counts[i] ? `<button class="${g === firstTab ? 'on' : ''}" data-art-tab="${g}">${l} <em>${counts[i]}</em></button>` : '').join('')}${counts[0] || counts[1] ? `<button class="${firstTab === 'songs' ? 'on' : ''}" data-art-tab="songs" title="Every song from their albums and singles">All songs <em id="artSongsN"></em></button>` : ''}</div></div>
      <div id="artDisc"></div>`;
    ds.classList.add('fade-in');
    let shown = '';
    const drawDisc = async g => {
      shown = g; const box = $('#artDisc'); if (!box) return;
      if (g === 'songs') {
        box.innerHTML = skelRows(8);
        try {
          const r = await artistAllSongs(id, D);
          if (!alive() || shown !== 'songs' || !$('#artDisc')) return;
          const n = $('#artSongsN'); if (n) n.textContent = r.list.length;
          $('#artDisc').innerHTML = r.list.length ? trackTable(r.list, { context: null, showAlbum: true, showArt: true })
            + (r.partial ? '<p class="muted small-note">Spotify was busy, so a few releases may be missing. Open this page again later for the rest.</p>' : '')
            : '<p class="muted">Spotify didn’t send their songs just now.</p>';
          markPlaying();
        } catch { if (alive() && shown === 'songs') $('#artDisc').innerHTML = '<p class="muted">Spotify didn’t send their songs just now. Try again in a moment.</p>'; }
        return;
      }
      const G = groups[GROUPS.findIndex(x => x[0] === g)];
      const draw = () => {
        const list = byDate(G?.items || []), b = $('#artDisc'); if (!b || shown !== g) return;
        b.innerHTML = list.length ? `<div class="grid">${list.map(a => card({ kind: 'album', id: a.id, uri: a.uri, title: a.name, image: img(a.images),
          sub: `${(a.release_date || '').slice(0, 4)} · ${g === 'appears_on' ? a.artists?.[0]?.name || '' : a.album_type === 'single' ? (a.total_tracks > 1 ? 'EP' : 'Single') : a.album_type === 'compilation' ? 'Compilation' : 'Album'}` })).join('')}</div>`
          + (!G.full ? `<p class="muted small-note"><span class="nr-spin"></span>Loading the other ${Math.min(G.total, REL_MAX) - G.items.length}…</p>` : G.partial ? '<p class="muted small-note">Spotify was busy, so a few may be missing. Open this page again later for the rest.</p>' : '')
          : '<p class="muted">Nothing here.</p>';
      };
      draw();
      if (G && !G.full) { await loadAllReleases(id, G).catch(() => {}); if (alive()) draw(); }
    };
    drawDisc(firstTab);
    ds.querySelector('.seg')?.addEventListener('click', e => { const b = e.target.closest('[data-art-tab]'); if (!b) return; ds.querySelectorAll('[data-art-tab]').forEach(x => x.classList.toggle('on', x === b)); store.set('artTab', b.dataset.artTab); drawDisc(b.dataset.artTab); });
  });
  // 4) biography and similar artists (Last.fm when there's a key; otherwise similar artists from Deezer).
  // These fill in on their own; the page doesn't wait for them.
  (async () => {
    const lf = IS_APP ? await window.amplite.lastfm('artist', { name: ar.name }).catch(() => null) : null;
    if (!alive()) return;
    renderArtistAbout(ar, lf?.ok ? lf.artist : null);
    if (lf?.ok && lf.artist.similar?.length) return renderSimilarArtists(lf.artist.similar, alive);
    if (IS_APP && window.amplite.mix) {
      const r = await window.amplite.mix('similar', { name: ar.name }).catch(() => null);
      if (alive() && r?.artists?.length) await renderSimilarArtists(r.artists, alive);
    }
  })().catch(() => {});
}
function renderArtistYou(ar, h, popular) {
  const box = $('#artYou'); if (!box) return;
  if (!h || !h.plays) { box.innerHTML = `<h3>You &amp; ${esc(ar.name)}</h3><p class="muted small-note">You haven’t played ${esc(ar.name)} in Amplite yet.${popular.length ? ' Start with their popular songs.' : ''}</p>`; return; }
  const since = new Date(h.first).toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
  box.innerHTML = `<h3>You &amp; ${esc(ar.name)}</h3>
    <div class="you-stats"><div><b>${Math.round(h.ms / 60000).toLocaleString()}</b><span>minutes</span></div><div><b>${h.plays.toLocaleString()}</b><span>plays</span></div><div><b>#${h.rank}</b><span>of your artists</span></div></div>
    <p class="muted small-note">Listening since ${esc(since)}${h.week ? ` · ${h.week} play${h.week === 1 ? '' : 's'} this week` : ''}</p>
    ${h.top.length ? `<ol class="you-top">${h.top.map(t => `<li data-you-uri="${esc(t.uri || '')}" title="Double-click to play"><span class="n">${t.plays}×</span><span>${esc(t.title)}</span></li>`).join('')}</ol>` : ''}`;
  box.addEventListener('dblclick', e => { const li = e.target.closest('[data-you-uri]'); if (li?.dataset.youUri) playUris([li.dataset.youUri], 0); });
}
function renderArtistAbout(ar, a) {
  const box = $('#artAbout'); if (!box) return;
  const stats = $('#artStats');
  if (a && stats) {
    const bits = [];
    if (a.playcount) bits.push(`<span class="stat lf" title="Plays logged on Last.fm by all its users"><b>${fmtNum(a.playcount)}</b> Last.fm plays</span>`);
    if (a.userplaycount) bits.push(`<span class="stat lf you"><b>${a.userplaycount.toLocaleString()}</b> by you</span>`);
    const genres = (ar.genres?.length ? ar.genres : a.tags.filter(t => !/^(seen live|favou?rites?)$/i.test(t))).slice(0, 4);
    stats.querySelectorAll('.chip, .stat.lf').forEach(x => x.remove());
    stats.insertAdjacentHTML('beforeend', bits.join('') + genres.map(g => `<span class="chip">${esc(g)}</span>`).join(''));
  }
  // Last.fm bios end with a "Read more on Last.fm" link; keep the text, drop the tags.
  const bio = a?.bio ? a.bio.replace(/<a [^>]*>Read more on Last\.fm<\/a>\.?/i, '').replace(/<[^>]+>/g, '').replace(/User-contributed text is available.*$/s, '').trim() : '';
  if (!bio) {
    box.innerHTML = `<h3>About</h3><p class="muted small-note">${a ? 'No biography yet.' : IS_APP ? 'Add a Last.fm API key in Settings → Connections for a biography, listener counts and similar artists.' : ''}</p>`;
    return;
  }
  const paras = bio.split(/\n\s*\n/).map(x => x.trim()).filter(Boolean);
  box.innerHTML = `<h3>About</h3><div class="bio clamp">${paras.map(p => `<p>${esc(p)}</p>`).join('')}</div>
<button class="link-btn" data-bio-more hidden>Read more</button>
    ${a.url ? `<a class="link-btn bio-src" href="${esc(a.url)}" target="_blank" rel="noopener">Last.fm</a>` : ''}`;
  const bioEl = box.querySelector('.bio'), more = box.querySelector('[data-bio-more]');
  requestAnimationFrame(() => { if (bioEl.scrollHeight > bioEl.clientHeight + 4) more.hidden = false; else bioEl.classList.remove('clamp'); });
  box.querySelector('[data-bio-more]')?.addEventListener('click', e => { const b = box.querySelector('.bio'); b.classList.toggle('clamp'); e.currentTarget.textContent = b.classList.contains('clamp') ? 'Read more' : 'Show less'; });
}
async function renderSimilarArtists(list, alive) {
  const box = $('#artSimilar'); if (!box || !list?.length) return;
  box.innerHTML = '<div class="sec-head"><h2>Fans also like</h2></div><div class="grid" id="simGrid"><div class="loading small"><span></span><span></span><span></span></div></div>';
  const found = [];
  for (const s of list.slice(0, 12)) {
    if (!alive() || found.length >= 8) break;
    const a = await spotifyArtistByName(s.name); if (a) found.push(a);
  }
  if (!alive()) return;
  const g = $('#simGrid'); if (!g) return;
  g.innerHTML = found.length ? found.map(a => card({ kind: 'artist', id: a.id, uri: a.uri, title: a.name, sub: 'Artist', image: a.img, round: true })).join('') : '<p class="muted">Couldn’t look them up right now.</p>';
}
// Artist radio: their popular songs, then songs by similar artists, shuffled together.
async function artistRadio(ar, popular, photo) {
  toast(`Making ${ar.name} radio…`);
  const rings = radioRings(photo);
  try {
    const res = await similarSongs(popular, { seedTracks: popular.slice(0, 6) }).catch(() => null);
    const mix = spreadArtists([...popular.slice(0, 8), ...(res?.picks || [])]).filter(t => t.playable);
    if (!mix.length) return toast('Couldn’t make a radio right now.');
    playUris(mix.map(t => t.uri), 0);
  } finally { rings(); }
}

// Blends, Daylists and other Spotify-made playlists: Spotify's API leaves them out of your playlist list
// (and won't list their songs) for apps like Amplite, but they still play. Amplite remembers the ones you
// play or paste a link to, and shows them with your playlists.
const blendName = n => /blend/i.test(n || '') || /\S \+ \S/.test(n || '');
const madeGet = () => (store.get('madePls', []) || []).filter(m => m && /^[A-Za-z0-9]{10,40}$/.test(m.id));
const madeAsPl = m => ({ id: m.id, uri: 'spotify:playlist:' + m.id, name: m.name || 'Spotify playlist', images: m.image ? [{ url: m.image, width: 300, height: 300 }] : [],
  owner: { id: 'spotify', display_name: blendName(m.name) ? 'Spotify Blend' : 'Spotify' }, description: '', _made: true, items: { total: 0 } });
const isMade = id => madeGet().some(m => m.id === id);
function mergeMade() {
  if (!S.playlists) return;
  const have = new Set(S.playlists.filter(Boolean).map(p => p.id));
  for (const m of madeGet()) if (!have.has(m.id)) S.playlists.push(madeAsPl(m));
}
async function addMade(id, quiet) {
  if (!id || isMade(id) || id === store.get('queuePl', '')) return false;
  const info = IS_APP ? await window.amplite.plInfo?.(id).catch(() => null) : null;
  if (!info?.name && !quiet) { toast('Couldn’t find that playlist. Check the link?'); return false; }
  store.set('madePls', [{ id, name: info?.name || 'Spotify playlist', image: info?.image || '', at: Date.now() }, ...madeGet()].slice(0, 60));
  await loadPlaylists();
  if (!quiet) toast(`Added “${info.name}” to your playlists`);
  return true;
}
function removeMade(id) {
  store.set('madePls', madeGet().filter(m => m.id !== id));
  S.playlists = (S.playlists || []).filter(p => !(p?._made && p.id === id));
  loadPlaylists();
}
// When something plays from a playlist the API hides from you (a Blend from your phone, say), keep it.
const madeChecked = new Set();
async function noteContext(uri) {
  const id = /^spotify:playlist:([A-Za-z0-9]{10,40})$/.exec(uri || '')?.[1];
  if (!id || madeChecked.has(id) || !S.playlists) return;
  madeChecked.add(id);
  if (S.playlists.some(p => p?.id === id) || id === store.get('queuePl', '')) return;
  try { await api(`/playlists/${id}`, { bg: true, query: { fields: 'id' } }); return; } // a normal playlist you just don't follow
  catch (e) { if (e?.status !== 404 && e?.status !== 403) { madeChecked.delete(id); return; } }
  addMade(id, true);
}
function parsePlLink(v) {
  v = String(v || '').trim();
  return /(?:playlist[/:])([A-Za-z0-9]{10,40})/.exec(v)?.[1] || (/^[A-Za-z0-9]{22}$/.test(v) ? v : null);
}

// Frost the sticky "Your playlists" header once the list scrolls under it.
function watchSideHead() {
  const sc = document.querySelector('.side-scroll'), head = sc?.querySelector('.side-head'); if (!sc || !head || sc.dataset.hw) return;
  sc.dataset.hw = '1';
  const upd = () => head.classList.toggle('stuck', sc.scrollTop > 0 && head.getBoundingClientRect().top - sc.getBoundingClientRect().top < 2);
  sc.addEventListener('scroll', upd, { passive: true }); upd();
}
async function loadPlaylists(fresh = false) {
  // A failed load (offline, Spotify busy or rate-limiting) keeps the list you had and tries again later.
  try { S.playlists = (await pageAll('/me/playlists', { limit: 50 }, 300, { fresh })).filter(p => !p || p.id !== store.get('queuePl', '')); mergeMade(); S.plAt = Date.now(); }
  catch (e) {
    const stale = swrGet('https://api.spotify.com/v1/me/playlists?limit=50&offset=0')?.items?.filter(p => !p || p.id !== store.get('queuePl', ''));
    if (!S.playlists?.length && stale?.length) { S.playlists = stale; mergeMade(); }
    clearTimeout(S.plRetryT);
    S.plRetryT = setTimeout(() => loadPlaylists(true), Math.max(30000, RL.until - Date.now() + 1000));
    if (!S.playlists?.length) { $('#playlists').innerHTML = '<p class="muted" style="padding:0 12px;font-size:13px">Couldn’t load your playlists. Retrying…</p>'; return; }
  }
  watchSideHead();
  renderSidePlaylists();
}

/* ---------------- playlist folders (kept on this PC) ---------------- */
// Spotify's Web API doesn't share its own playlist folders, so Amplite keeps its own: { id, name, open, ids }.
const getFolders = () => (store.get('plFolders', []) || []).filter(f => f?.id && Array.isArray(f.ids));
function saveFolders(fs) { store.set('plFolders', fs); renderSidePlaylists(); }
const folderOf = id => getFolders().find(f => f.ids.includes(id));
const plRow = p => `<button class="pl-item" draggable="true" data-open="playlist:${esc(p.id)}" data-id="${esc(p.id)}" title="${esc(p.name)}" ${pinAttr({ type: 'playlist', id: p.id, uri: p.uri, name: p.name, image: img(p.images, 64) })}>
    ${img(p.images, 64) ? `<img src="${esc(img(p.images, 64))}" alt="" loading="lazy">` : `<div class="ph">${svg('music')}</div>`}
    <div class="pl-meta"><div class="pl-name">${esc(p.name)}</div><div class="pl-sub">Playlist · ${esc(p.owner?.display_name || '')}</div></div></button>`;
function renderSidePlaylists() {
  const box = $('#playlists'); if (!box || !S.playlists) return;
  const lists = S.playlists.filter(Boolean), byId = new Map(lists.map(p => [p.id, p])), inFolder = new Set();
  const folders = getFolders().map(f => {
    const kids = f.ids.map(id => byId.get(id)).filter(Boolean); kids.forEach(p => inFolder.add(p.id));
    return `<div class="pl-folder ${f.open ? '' : 'closed'}" data-folder="${esc(f.id)}">
    <div class="pl-item folder-row" role="button" tabindex="0" data-folder-toggle="${esc(f.id)}" title="${esc(f.name)}${f.open ? '' : ` (${kids.length})`}">
      <div class="ph folder-ph">${svg('folder')}</div>
      <div class="pl-meta"><div class="pl-name">${esc(f.name)}</div><div class="pl-sub">${kids.length === 1 ? '1 playlist' : `${kids.length} playlists`}</div></div>
      <span class="folder-chev">${svg('right')}</span></div>
    <div class="folder-kids">${kids.map(plRow).join('') || '<p class="muted folder-empty">Drag playlists here, or right-click one → Move to folder.</p>'}</div></div>`;
  }).join('');
  box.innerHTML = (folders + lists.filter(p => !inFolder.has(p.id)).map(plRow).join(''))
    || '<p class="muted" style="padding:0 12px;font-size:13px">No playlists yet.</p>';
  if (S.cur?.name === 'playlist') $$('#playlists .pl-item[data-id]').forEach(b => b.classList.toggle('active', b.dataset.id === S.cur.arg));
  markFolderActive();
}
function markFolderActive() { $$('#playlists .pl-folder').forEach(f => f.classList.toggle('has-active', !!f.querySelector('.pl-item.active'))); }
function moveToFolder(plId, folderId) {
  const fs = getFolders(); fs.forEach(f => { f.ids = f.ids.filter(x => x !== plId); });
  const f = fs.find(x => x.id === folderId); if (f) { f.ids.push(plId); f.open = true; }
  saveFolders(fs);
}
function newFolder(withPl = null) {
  const fs = getFolders(), id = 'f' + Date.now().toString(36);
  fs.unshift({ id, name: 'New folder', open: true, ids: [] });
  if (withPl) fs.forEach(f => { f.ids = f.ids.filter(x => x !== withPl); });
  if (withPl) fs[0].ids.push(withPl);
  saveFolders(fs); renameFolder(id, true);
}
// Rename right in the sidebar: Enter or clicking away saves, Esc cancels (and drops a brand-new empty folder).
function renameFolder(id, isNew = false) {
  const row = $(`#playlists [data-folder-toggle="${CSS.escape(id)}"]`), nm = row?.querySelector('.pl-name'); if (!nm) return;
  if ($('.app')?.classList.contains('side-min')) $('#sideToggle')?.click();
  const f = getFolders().find(x => x.id === id); if (!f) return;
  nm.innerHTML = `<input class="folder-name-in" maxlength="60" value="${esc(f.name)}" spellcheck="false">`;
  const inp = nm.querySelector('input'); let done = false;
  const finish = keep => {
    if (done) return; done = true;
    const fs = getFolders(), x = fs.find(y => y.id === id); if (!x) return renderSidePlaylists();
    if (keep) x.name = inp.value.trim() || x.name;
    else if (isNew && !x.ids.length) return saveFolders(fs.filter(y => y.id !== id));
    saveFolders(fs);
  };
  inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') finish(true); if (e.key === 'Escape') { e.preventDefault(); finish(false); } });
  ['click', 'mousedown', 'dblclick'].forEach(ev => inp.addEventListener(ev, e => e.stopPropagation()));
  inp.addEventListener('blur', () => finish(true));
  inp.focus(); inp.select();
}
function deleteFolder(id) {
  const fs = getFolders(), f = fs.find(x => x.id === id); if (!f) return;
  saveFolders(fs.filter(x => x.id !== id));
  toast(`Removed the folder ${f.name}. Its playlists are still in your list.`);
}
function folderMenu(e, plId) {
  const cur = folderOf(plId), fs = getFolders();
  // Next tick: the click that chose "Move to folder…" would otherwise close this menu straight away.
  setTimeout(() => showCtx(e, [
    { icon: 'folderadd', label: 'New folder…', run: () => newFolder(plId) },
    ...(fs.length ? ['-'] : []),
    ...fs.map(f => ({ icon: cur?.id === f.id ? 'check' : 'folder', label: f.name, run: () => moveToFolder(plId, f.id) })),
    ...(cur ? ['-', { icon: 'minus', label: `Take out of ${cur.name}`, run: () => moveToFolder(plId, null) }] : []),
  ]), 0);
}
function bindFolders() {
  const box = $('#playlists'), PL_DRAG = 'application/x-amplite-pl';
  $('#newFolderBtn')?.addEventListener('click', () => newFolder());
  const toggle = row => { const fs = getFolders(), f = fs.find(x => x.id === row.dataset.folderToggle); if (f) { f.open = !f.open; saveFolders(fs); if (f.open) folderOpen($(`#playlists [data-folder="${CSS.escape(f.id)}"]`)); } };
  box.addEventListener('click', e => { const row = e.target.closest('[data-folder-toggle]'); if (row && !e.target.closest('input')) toggle(row); });
  box.addEventListener('keydown', e => { const row = e.target.closest('[data-folder-toggle]'); if (row && e.target === row && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); toggle(row); } if (row && e.target === row && e.key === 'F2') renameFolder(row.dataset.folderToggle); });
  box.addEventListener('dblclick', e => { const row = e.target.closest('[data-folder-toggle]'); if (row && !e.target.closest('input')) { e.preventDefault(); renameFolder(row.dataset.folderToggle); } });
  // Drag a playlist onto a folder to put it there, or onto the "Your playlists" heading to take it out.
  box.addEventListener('dragstart', e => { const it = e.target.closest?.('.pl-item[data-id]'); if (it) e.dataTransfer.setData(PL_DRAG, it.dataset.id); }, true);
  const head = $('.side-head'), clear = () => $$('.folder-drop').forEach(x => x.classList.remove('folder-drop'));
  const over = (el, e) => { if (!e.dataTransfer.types.includes(PL_DRAG)) return false; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; clear(); el.classList.add('folder-drop'); return true; };
  box.addEventListener('dragover', e => { const f = e.target.closest('.pl-folder'); if (f) over(f, e); });
  head?.addEventListener('dragover', e => over(head, e));
  [box, head].forEach(el => el?.addEventListener('dragleave', e => { if (!el.contains(e.relatedTarget)) clear(); }));
  document.addEventListener('dragend', clear);
  box.addEventListener('drop', e => { const f = e.target.closest('.pl-folder'), id = e.dataTransfer.getData(PL_DRAG); if (!f || !id) return; e.preventDefault(); e.stopPropagation(); clear(); moveToFolder(id, f.dataset.folder); });
  head?.addEventListener('drop', e => { const id = e.dataTransfer.getData(PL_DRAG); if (!id) return; e.preventDefault(); e.stopPropagation(); clear(); if (folderOf(id)) moveToFolder(id, null); });
}

/* ---------------- pins (quick access) ---------------- */
const PIN_LABEL = { playlist: 'Playlist', album: 'Album', artist: 'Artist', liked: 'Playlist' };
const pinKey = o => o.type + ':' + (o.id || '');
const getPins = () => store.get('pins', []) || [];
const isPinned = o => getPins().some(p => pinKey(p) === pinKey(o));
function savePins(pins) { store.set('pins', pins); renderPins(); }
function togglePin(o) {
  if (!o) return;
  const pins = getPins(), k = pinKey(o);
  if (pins.some(p => pinKey(p) === k)) { savePins(pins.filter(p => pinKey(p) !== k)); toast(`Unpinned ${o.name}`); }
  else {
    const row = o.id ? $(`#playlists [data-id="${CSS.escape(o.id)}"]`) : null, from = row?.offsetParent ? row.getBoundingClientRect() : null, list = $('#playlists'), listTop = list?.getBoundingClientRect().top;
    savePins([...pins, o]);
    pinSlide(o.id ? $(`#pins [data-id="${CSS.escape(o.id)}"]`) : null, from, list, listTop);
    toast(`Pinned ${o.name} — it's at the top of the sidebar (Ctrl+${Math.min(pins.length + 1, 9)})`);
  }
  const b = $('[data-pin-toggle]');
  if (b && S.heroPin) { const on = isPinned(S.heroPin); b.classList.toggle('on', on); b.title = on ? 'Unpin' : 'Pin to sidebar'; b.querySelector('span').textContent = on ? 'Pinned' : 'Pin'; pinPop(b, on); }
}
const openPin = p => p.type === 'liked' ? navigate('liked') : navigate(p.type, p.id);
function renderPins() {
  const pins = getPins(), box = $('#pins');
  $('#pinSection').classList.toggle('hidden', !pins.length);
  box.innerHTML = pins.map((p, i) => `<button class="pl-item pin-item" draggable="true" data-pin-idx="${i}" data-open="${p.type === 'liked' ? 'liked:' : p.type + ':' + esc(p.id)}" data-id="${esc(p.id)}" title="${esc(p.name)}${i < 9 ? ` (Ctrl+${i + 1})` : ''}" ${pinAttr(p)}>
    ${p.type === 'liked' ? `<div class="liked-mini pin-art">${svg('heart')}</div>` : p.image ? `<img src="${esc(p.image)}" alt="" class="${p.type === 'artist' ? 'round' : ''}" loading="lazy">` : `<div class="ph">${svg('music')}</div>`}
    <div class="pl-meta"><div class="pl-name">${esc(p.name)}</div><div class="pl-sub">${svg('pin')}${PIN_LABEL[p.type] || ''}</div></div></button>`).join('');
}
// Drag pinned items to reorder them.
function bindPins() {
  const box = $('#pins'); let from = null;
  box.addEventListener('dragstart', e => { const it = e.target.closest('[data-pin-idx]'); if (!it) return; from = +it.dataset.pinIdx; it.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; });
  box.addEventListener('dragend', e => { e.target.closest?.('[data-pin-idx]')?.classList.remove('dragging'); $$('.drop-before', box).forEach(x => x.classList.remove('drop-before')); });
  box.addEventListener('dragover', e => { const it = e.target.closest('[data-pin-idx]'); if (from == null || !it) return; e.preventDefault(); $$('.drop-before', box).forEach(x => x.classList.remove('drop-before')); it.classList.add('drop-before'); });
  box.addEventListener('drop', e => {
    const it = e.target.closest('[data-pin-idx]'); if (from == null || !it) return; e.preventDefault();
    const pins = getPins(), to = +it.dataset.pinIdx, [m] = pins.splice(from, 1);
    pins.splice(to > from ? to - 1 : to, 0, m); from = null; savePins(pins);
  });
}

/* ---------------- queue + lyrics drawer ---------------- */
const D = { tab: null, lyrics: new Map(), cur: null, lines: [], active: -1 };
function openDrawer(tab) {
  if (D.tab === tab) return closeDrawer();
  const order = ['queue', 'lyrics', 'info'], dir = D.tab ? Math.sign(order.indexOf(tab) - order.indexOf(D.tab)) : 0;
  D.tab = tab;
  $('#drawer').classList.remove('hidden');
  const mark = () => $$('.drawer-tabs [data-dtab]').forEach(b => b.classList.toggle('on', b.dataset.dtab === tab));
  if (dir) { pill($('.drawer-tabs'), 'button.on', mark); panelSlide($('#drawerBody'), dir); } else mark();
  $('#queueBtn').classList.toggle('on', tab === 'queue'); $('#lyricsBtn').classList.toggle('on', tab === 'lyrics'); $('#infoBtn')?.classList.toggle('on', tab === 'info');
  $('#deskLyricsBtn')?.classList.toggle('hidden', tab !== 'lyrics');
  $('#transBtn')?.classList.toggle('hidden', tab !== 'lyrics');
  if (tab !== 'queue') $('#drawerBody').dataset.tab = tab;
  tab === 'queue' ? renderQueue() : tab === 'info' ? renderInfo() : renderLyrics();
}
function closeDrawer() {
  D.tab = null; $('#drawer').classList.add('hidden');
  $('#queueBtn').classList.remove('on'); $('#lyricsBtn').classList.remove('on'); $('#infoBtn')?.classList.remove('on');
}
// ---- Info: everything about the song that's playing ----
const LF = new Map(); // artist name → Last.fm info (this session)
async function lastfmArtist(name) {
  if (!IS_APP || !name) return null;
  if (LF.has(name)) return LF.get(name);
  const p = window.amplite.lastfm('artist', { name }).then(r => r?.ok ? r.artist : null).catch(() => null);
  LF.set(name, p); if (LF.size > 40) LF.delete(LF.keys().next().value);
  return p;
}
async function renderInfo() {
  const body = $('#drawerBody'), n = S.now;
  if (D.tab !== 'info') return;
  if (!n) { body.innerHTML = `<div class="empty small">${svg('music')}<p>Nothing playing.</p></div>`; return; }
  const id = n.uri; D.infoFor = id;
  const a0 = n.artists?.[0] || {};
  body.innerHTML = `<div class="info">
    <div class="info-cover">${n.album?.image ? `<img src="${esc(n.album.image.replace(/(ab67616d0000)(4851|1e02)/, '$1b273'))}" alt="">` : `<div class="ph">${svg('music')}</div>`}</div>
    <h3 class="info-title">${esc(n.name)}</h3>
    <div class="info-artists">${artistLinks(n.artists)}</div>
    <dl class="info-facts" id="infoFacts">
      ${n.album?.name ? `<div><dt>Album</dt><dd>${n.album.id ? `<a data-open="album:${esc(n.album.id)}">${esc(n.album.name)}</a>` : esc(n.album.name)}</dd></div>` : ''}
      <div><dt>Length</dt><dd>${fmt(n.duration)}</dd></div>
      ${/^spotify:track:/.test(n.uri) ? `<div><dt>Your rating</dt><dd id="infoRate">${PLUS.starsHTML(PLUS.ratingOf(n.uri))}</dd></div>` : ''}
      ${IS_APP && n.id ? '<div id="infoTempo" hidden><dt>Tempo</dt><dd></dd></div>' : ''}
    </dl>
    <section class="info-sec" id="infoYou"><h4>Your listening</h4><div class="loading small"><span></span><span></span><span></span></div></section>
    <section class="info-sec" id="infoArtist"></section>
    <section class="info-sec smp" id="infoSamples"></section>
    <section class="info-sec" id="infoNext"></section>
  </div>`;
  const still = () => D.tab === 'info' && D.infoFor === id;
  // the sample finder (samples.js, loaded the first time it's needed)
  if (IS_APP && /^spotify:track:/.test(n.uri)) import('./samples.js').then(m => { const box = $('#infoSamples'); if (box && still()) return m.fillSamples(box, n, { api, esc, svg, toast, resolveRec, playUris, still }); }).catch(() => {});
  if (IS_APP && n.id) PLUS.features([n.id]).then(r => {
    const f = r[n.id], box = $('#infoTempo'); if (!still() || !box || !f?.[0]) return;
    box.querySelector('dd').innerHTML = `${f[0]} BPM${f[1] >= 0 ? ` · ${esc(PLUS.keyName(f[1], f[2]))} <span class="muted">(${PLUS.camelot(f[1], f[2])})</span>` : ''}`;
    box.hidden = false; pop(box);
  }).catch(() => {});
  // album facts (release date, track number, label) — cached for a couple of minutes
  if (n.album?.id) api(`/albums/${n.album.id}`, { bg: true }).then(al => {
    if (!still()) return;
    const tr = al.tracks?.items?.find(t => t.id === n.id), f = $('#infoFacts'); if (!f) return;
    const typ = al.album_type === 'single' ? ((al.total_tracks || 0) > 2 ? 'EP' : 'Single') : al.album_type === 'compilation' ? 'Compilation' : 'Album';
    f.insertAdjacentHTML('beforeend', `${tr ? `<div><dt>Track</dt><dd>${tr.track_number} of ${al.total_tracks}${tr.explicit ? ' <span class="badge-e" title="Explicit">E</span>' : ''}</dd></div>` : ''}
      <div><dt>Released</dt><dd>${esc(al.release_date_precision === 'day' ? relDate(al.release_date) : (al.release_date || '').slice(0, 4))} · ${typ}</dd></div>
      ${al.label ? `<div><dt>Label</dt><dd>${esc(al.label)}</dd></div>` : ''}`);
  }).catch(() => {});
  // your history with this song + artist
  histItems().then(h => {
    const box = $('#infoYou'); if (!box || !still()) return;
    const k = recKey(a0.name, n.name), song = h.filter(x => x.uri === n.uri || recKey((x.artists || [x.artist])[0], x.title) === k);
    const artPlays = h.filter(x => (x.artists?.length ? x.artists : [x.artist]).some(a => recKey(a, '') === recKey(a0.name, ''))).length;
    box.innerHTML = `<h4>Your listening</h4>${song.length ? `<div class="you-stats"><div><b>${song.length}</b><span>plays</span></div><div><b>${esc(ago(Math.min(...song.map(x => x.ts)) * 1000))}</b><span>first played</span></div><div><b>${artPlays}</b><span>${esc(a0.name || 'artist')} plays</span></div></div>`
      : `<p class="muted small-note">First time you’re playing this in Amplite${artPlays ? ` — you’ve played ${esc(a0.name)} ${artPlays} time${artPlays === 1 ? '' : 's'}` : ''}.</p>`}`;
  });
  // the artist
  (async () => {
    const [ar, lf] = await Promise.all([a0.id ? api(`/artists/${a0.id}`, { bg: true }).catch(() => null) : null, lastfmArtist(a0.name)]);
    const box = $('#infoArtist'); if (!box || !still() || (!ar && !lf)) return;
    const bio = (lf?.bio || '').replace(/<a [^>]*>Read more on Last\.fm<\/a>\.?/i, '').replace(/<[^>]+>/g, '').replace(/User-contributed text is available.*$/s, '').trim().split(/\n\s*\n/)[0] || '';
    box.innerHTML = `<h4>About the artist</h4><div class="info-artist" ${a0.id ? `data-open="artist:${esc(a0.id)}"` : ''}>
        ${img(ar?.images, 160) ? `<img src="${esc(img(ar.images, 160))}" alt="">` : `<div class="ph">${svg('user')}</div>`}
        <div><b>${esc(a0.name || '')}</b><small>${[lf?.listeners ? fmtNum(lf.listeners) + ' listeners' : '', (ar?.genres || lf?.tags || []).filter(t => !/^seen live$/i.test(t)).slice(0, 2).join(', ')].filter(Boolean).map(esc).join(' · ')}</small></div></div>
      ${bio ? `<p class="info-bio">${esc(bio.length > 360 ? bio.slice(0, 360).replace(/\s\S*$/, '') + '…' : bio)}</p>` : ''}`;
  })();
  // up next
  api('/me/player/queue', { bg: true }).then(q => {
    const box = $('#infoNext'); if (!box || !still()) return;
    const nx = (q?.queue || []).filter(t => t && t.uri !== n.uri).slice(0, 3);
    if (nx.length) box.innerHTML = `<h4>Up next</h4>${nx.map(t => qRow(t, false)).join('')}`;
  }).catch(() => {});
}
const qRow = (t, now) => `<div class="q-row ${now ? 'now' : ''}" data-uri="${esc(t.uri)}" ${t.album?.id ? `data-open="album:${esc(t.album.id)}"` : ''}>
  ${img(t.album?.images || t.images, 64) ? `<img src="${esc(img(t.album?.images || t.images, 64))}" alt="" loading="lazy" decoding="async">` : `<div class="ph">${svg('music')}</div>`}
  <div class="q-text"><div class="q-name">${esc(t.name)}</div><div class="q-artist">${esc((t.artists || []).map(a => a.name).join(', ') || t.show?.name || '')}</div></div>
  <span class="q-dur">${fmt(t.duration_ms)}</span></div>`;
async function renderQueue() {
  const body = $('#drawerBody');
  // Already showing the queue: keep it until the new one is here, then let the songs slide to their new places.
  if (!body.querySelector('.q-row') || body.dataset.tab !== 'queue') body.innerHTML = '<div class="loading small"><span></span><span></span><span></span></div>';
  body.dataset.tab = 'queue';
  try {
    const d = await api('/me/player/queue');
    if (D.tab !== 'queue') return;
    const slide = reorder(body, '.q-row', { deal: Date.now() - (S.dealAt || 0) < 5000 }); S.dealAt = 0;
    const nowT = d?.currently_playing, next = (d?.queue || []).filter(Boolean);
    body.innerHTML = nowT
      ? `<div class="q-acts"><button class="pill-btn" data-q-save>${svg('listadd')} Save as playlist</button></div><h4>Now playing</h4>${qRow(nowT, true)}${IS_APP ? PLUS.djCardHTML() : ''}<h4>Next up</h4>${next.length ? next.slice(0, 50).map(t => qRow(t)).join('') : '<p class="muted small-note">Nothing queued.</p>'}
         <p class="muted small-note">Right-click any song → <b>Add to queue</b>. Songs you queue come back after a restart. Spotify doesn’t let apps reorder or remove them.</p>`
      : '<p class="muted small-note">Start playing something to see what’s up next.</p>';
    slide();
  } catch (e) { body.innerHTML = `<p class="muted small-note">Couldn’t load the queue (${esc(e.message)}).</p>`; }
}
async function addManyToQueue(tracks) {
  let n = 0;
  for (const t of tracks) { try { await api('/me/player/queue', { method: 'POST', query: { uri: t.uri } }); n++; PLUS.noteQueued([t]); } catch (e) { if (!n) return toast(e.status === 404 ? 'Start playing something first, then add to the queue.' : e.message); break; } }
  toast(`Added ${n} songs to queue`); if (n) queueDrop($('#queueBtn'), n);
  if (D.tab === 'queue') setTimeout(renderQueue, 500);
}
async function addToQueue(uri, t = null) {
  try {
    await api('/me/player/queue', { method: 'POST', query: { uri } });
    PLUS.noteQueued([t || { uri }]);
    toast('Added to queue'); queueDrop($('#queueBtn'));
    if (D.tab === 'queue') setTimeout(renderQueue, 500);
  } catch (e) { toast(e.status === 404 ? 'Start playing something first, then add to the queue.' : e.message); }
}

/* ---------------- editing playlists ---------------- */
// Only playlists you own or collaborate on can be changed.
const canEdit = p => !!p && !!S.me && (p.owner?.id === S.me.id || p.collaborative === true);
const editablePlaylists = () => S.playlists.filter(p => canEdit(p));
// Sessions signed in before playlist editing existed don't have permission yet: one quick re-login fixes it.
function needsEditPermission(e) {
  if (e.status !== 401 && e.status !== 403) return false;
  const scope = store.get('token')?.scope || '';
  if (scope.includes('playlist-modify')) return false; // permission is there; it's a real "not allowed"
  toast('Amplite needs permission to edit your playlists.', { label: 'Allow', run: login });
  return true;
}
function playlistChanged(id) {
  PLW.cache.delete('spotify:playlist:' + id); if (PLW.ctx === 'spotify:playlist:' + id) { PLW.rendered = ''; setTimeout(renderAmpPl, 300); }
  purgeCache(new RegExp(`/playlists/${id}(/|\\?|$)`));
  purgeCache(/\/me\/playlists/);
}
async function addToPlaylist(pid, uris, position) {
  await api(`/playlists/${pid}/items`, { method: 'POST', body: position == null ? { uris } : { uris, position } });
  playlistChanged(pid);
}
async function removeFromPlaylist(pid, uris) {
  try { await api(`/playlists/${pid}/items`, { method: 'DELETE', body: { items: uris.map(uri => ({ uri })) } }); }
  catch (e) {
    if (e.status !== 400) throw e; // older API shape, just in case
    await api(`/playlists/${pid}/tracks`, { method: 'DELETE', body: { tracks: uris.map(uri => ({ uri })) } });
  }
  playlistChanged(pid);
}
const setPlCount = n => { const c = $('#plCount'); if (c) c.textContent = n; };

// Redraws the page's main list after songs were added or removed (the scroll position stays).
function renumberList() { const L = S.lists[0]; if (!L) return; refilter(L); drawList(L, true); }

const removeRow = row => { const li = +row.closest('.tracks').dataset.list, t = S.lists[li]?.tracks[+row.dataset.idx]; if (t) removeTracks(li, [t]); };
async function removeTracks(li, list) {
  const L = S.lists[li], pl = S.pl; if (!L || !pl?.editable || !list.length) return;
  // Spotify removes every copy of a song, so do the same on screen.
  const uris = [...new Set(list.map(t => t.uri))], gone = new Set(uris);
  const restore = uris.map(uri => ({ uri, pos: L.orig.findIndex(x => x.uri === uri), copies: L.orig.filter(x => x.uri === uri).length })).sort((a, b) => a.pos - b.pos);
  const before = { orig: L.orig, tracks: L.tracks };
  const keep = x => !gone.has(x.uri);
  L.orig = L.orig.filter(keep); L.tracks = L.tracks === before.orig ? L.orig : L.tracks.filter(keep);
  const box = $(`.tracks[data-list="${li}"]`), slid = box && leave(box, '.trow', gone);
  clearSel(); renumberList(); setPlCount(L.orig.length); slid?.();
  try {
    for (let i = 0; i < uris.length; i += 100) await removeFromPlaylist(pl.id, uris.slice(i, i + 100));
    const undo = restore.every(r => r.copies === 1) ? { label: 'Undo', run: () => undoRemove(pl, restore) } : null;
    toast(uris.length === 1 ? `Removed “${list[0].name}”` : `Removed ${uris.length} songs`, undo);
  } catch (e) {
    if (S.pl?.id === pl.id) { L.orig = before.orig; L.tracks = before.tracks; navigate('playlist', pl.id, false); }
    if (!needsEditPermission(e)) toast(`Couldn’t remove: ${e.message}`);
  }
}
// Put songs back exactly where they were: insert in ascending order, one call per unbroken run.
async function undoRemove(pl, restore) {
  try {
    for (let i = 0; i < restore.length;) {
      let j = i + 1; while (j < restore.length && restore[j].pos === restore[j - 1].pos + 1 && j - i < 100) j++;
      await addToPlaylist(pl.id, restore.slice(i, j).map(r => r.uri), restore[i].pos);
      i = j;
    }
    if (S.pl?.id === pl.id) navigate('playlist', pl.id, false);
    toast('Restored');
  } catch (e) { toast(`Couldn’t restore: ${e.message}`); }
}

// After adding from the "Add songs" panel, show the song at the bottom of the open playlist right away.
// Add one song to the end of a list that's on screen (any list on the page, not only the first).
function appendToList(L, t) { if (!listBody(L)) return false; addToList(L, [t]); return true; }
function appendToOpenList(t) {
  const L = S.lists[0];
  if (!L || L.pending || !listBody(L)) return false;
  addToList(L, [t]); setPlCount(L.orig.length);
  return true;
}

// Add songs to one of your playlists (chunks of 100, Spotify's limit) and show them if it's open.
async function addTracksTo(p, tracks) {
  try {
    const uris = tracks.map(t => t.uri);
    for (let i = 0; i < uris.length; i += 100) await addToPlaylist(p.id, uris.slice(i, i + 100));
    joinPlaylist(p.id, tracks[0]?.album?.image, tracks.length);
    toast(tracks.length === 1 ? `Added to ${p.name}` : `Added ${tracks.length} songs to ${p.name}`);
    if (S.pl?.id === p.id && S.pl.editable) { const L = S.lists[0]; if (!L || L.pending || !listBody(L)) navigate('playlist', p.id, false); else { addToList(L, tracks); setPlCount(L.orig.length); } }
  } catch (err) { if (!needsEditPermission(err)) toast(`Couldn’t add: ${err.message}`); }
}
// Right-click → Add to playlist: a second menu listing the playlists you can edit.
function pickPlaylist(e, tracks) {
  if (!Array.isArray(tracks)) tracks = [tracks];
  const lists = editablePlaylists();
  if (!lists.length) return toast('You don’t have any playlists of your own yet.');
  // Next tick: the click that chose "Add to playlist…" would otherwise close this menu straight away.
  setTimeout(() => showCtx(e, [
    { icon: 'plus', label: 'New playlist…', run: () => { S.pendingAdd = tracks; openPlDialog(null); } }, '-',
    ...lists.map(p => ({ icon: S.pl?.id === p.id ? 'check' : 'music', label: p.name, run: () => addTracksTo(p, tracks) })),
  ]), 0);
}

// Move songs inside your own playlist: `idx` (ascending) goes in front of position `to`.
// Uses Spotify's own "move" request, so the dates songs were added stay as they are.
let moving = Promise.resolve();
function moveTracks(idx, to) {
  const L = S.lists[0], pl = S.pl; if (!L?.removable || !pl?.editable || !idx.length) return;
  if (L.tracks !== L.orig || L.show) return toast('Set Sort to “Custom order” and clear the filter to move songs around.');
  if (L.holes) return toast('This playlist has songs Spotify no longer has, so songs can’t be moved here. Playlist tools → “Check for songs that won’t play” cleans that up.');
  const picked = new Set(idx), old = L.orig;
  let anchor = null; for (let i = to; i < old.length; i++) if (!picked.has(i)) { anchor = old[i]; break; }
  const arr = old.slice(), ops = [], songs = idx.map(i => old[i]);
  for (let k = 0; k < songs.length;) {
    const start = arr.indexOf(songs[k]); let len = 1;
    while (k + len < songs.length && arr[start + len] === songs[k + len]) len++;
    const before = anchor ? arr.indexOf(anchor) : arr.length;
    if (before < start || before > start + len) { ops.push({ start, len, before }); const run = arr.splice(start, len); arr.splice(before > start ? before - len : before, 0, ...run); }
    k += len;
  }
  if (!ops.length) return;
  const show = list => { if (S.lists[0] !== L) return; L.orig = L.tracks = list; clearSel(); drawList(L, true); };
  const send = list => moving = moving.catch(() => {}).then(async () => {
    try { for (const o of list) await api(`/playlists/${pl.id}/items`, { method: 'PUT', body: { range_start: o.start, range_length: o.len, insert_before: o.before } }); }
    finally { playlistChanged(pl.id); }
  });
  const oops = e => { if (!needsEditPermission(e)) toast(`Couldn’t move: ${e.message}`); LISTS.delete('pl:' + pl.id); if (S.pl?.id === pl.id) navigate('playlist', pl.id, false); };
  show(arr);
  send(ops).then(() => toast(songs.length === 1 ? `Moved “${songs[0].name}”` : `Moved ${songs.length} songs`, { label: 'Undo', run: () => {
    if (S.lists[0] === L && L.orig !== arr) return toast('The playlist changed since then, so this can’t be undone.');
    show(old);
    send(ops.slice().reverse().map(o => o.before > o.start ? { start: o.before - o.len, len: o.len, before: o.start } : { start: o.before, len: o.len, before: o.start + o.len })).catch(oops);
  } })).catch(oops);
}

/* ---- selecting several songs (click, Ctrl+click, Shift+click, Ctrl+A) ---- */
const SEL = { li: null, idx: new Set(), anchor: null };
const selRows = li => $$(`.tracks[data-list="${li}"] .trow`);
function paintSel() {
  $$('.trow.sel').forEach(r => r.classList.remove('sel'));
  if (SEL.li == null) return;
  for (const r of selRows(SEL.li)) if (SEL.idx.has(+r.dataset.idx)) r.classList.add('sel');
}
function clearSel() { if (SEL.li == null && !SEL.idx.size) return; SEL.li = null; SEL.idx.clear(); SEL.anchor = null; paintSel(); }
function selectRow(row, e) {
  const li = +row.closest('.tracks').dataset.list, i = +row.dataset.idx;
  if (SEL.li !== li) { SEL.li = li; SEL.idx.clear(); SEL.anchor = null; }
  if (e.shiftKey && SEL.anchor != null) {
    // Range in what's on screen (respects sort + filter).
    const L = S.lists[li], vis = L.show || L.tracks.map((_, k) => k);
    const a = vis.indexOf(SEL.anchor), b = vis.indexOf(i);
    if (!(e.ctrlKey || e.metaKey)) SEL.idx.clear();
    if (a >= 0 && b >= 0) vis.slice(Math.min(a, b), Math.max(a, b) + 1).forEach(x => SEL.idx.add(x));
  } else if (e.ctrlKey || e.metaKey) {
    SEL.idx.has(i) ? SEL.idx.delete(i) : SEL.idx.add(i); SEL.anchor = i;
  } else { SEL.idx.clear(); SEL.idx.add(i); SEL.anchor = i; }
  paintSel();
}
function selectAll() {
  if (!S.lists[0]) return false;
  SEL.li = 0; SEL.idx.clear();
  (S.lists[0].show || S.lists[0].tracks.map((_, i) => i)).forEach(i => SEL.idx.add(i));
  paintSel(); return true;
}
const selTracks = () => SEL.li == null ? [] : [...SEL.idx].sort((a, b) => a - b).map(i => S.lists[SEL.li]?.tracks[i]).filter(Boolean);

/* ---- drag songs onto a playlist in the sidebar ---- */
const DRAG_TYPE = 'application/x-amplite-tracks';
function dropTarget(el) {
  const it = el?.closest?.('.pl-item, .pin-item, [data-pinfo]'); if (!it) return null;
  let id = it.dataset.id;
  if (!id && it.dataset.pinfo) { try { const o = JSON.parse(it.dataset.pinfo); if (o.type === 'playlist') id = o.id; } catch {} }
  const p = id && S.playlists.find(x => x?.id === id);
  return p && canEdit(p) ? { el: it, p } : null;
}
function bindDrag() {
  let dragging = null, ghost = null, dragLi = -1, dropRow = null;
  const mark = (row, after) => {
    if (dropRow && dropRow !== row) dropRow.classList.remove('drop-before', 'drop-after');
    dropRow = row; row?.classList.toggle('drop-before', !after); row?.classList.toggle('drop-after', after);
  };
  document.addEventListener('dragstart', e => {
    const row = e.target.closest?.('.trow');
    if (!row) {
      // Albums, playlists and artists (cards, pins, the sidebar) drag out as their Spotify link,
      // so you can drop them into Discord or a chat.
      const it = e.target.closest?.('[data-open]'), [kind, id] = (it?.dataset.open || '').split(':');
      if (!id || !['album', 'playlist', 'artist'].includes(kind)) { if (e.target.tagName === 'IMG') e.preventDefault(); return; }
      const link = `https://open.spotify.com/${kind}/${id}`;
      e.dataTransfer.setData('text/plain', link); e.dataTransfer.setData('text/uri-list', link);
      if (!it.matches('[data-pin-idx]')) e.dataTransfer.effectAllowed = 'copyLink';
      return;
    }
    const li = +row.closest('.tracks').dataset.list;
    if (!(SEL.li === li && SEL.idx.has(+row.dataset.idx))) selectRow(row, {});
    dragging = selTracks(); if (!dragging.length) return;
    dragLi = li;
    e.dataTransfer.effectAllowed = S.lists[li]?.removable ? 'all' : 'copyLink'; // your own playlist: songs can be moved too
    e.dataTransfer.setData(DRAG_TYPE, '1');
    const links = dragging.filter(t => t.id).map(t => 'https://open.spotify.com/track/' + t.id);
    e.dataTransfer.setData('text/plain', links.join('\n')); e.dataTransfer.setData('text/uri-list', links.join('\r\n'));
    ghost = document.createElement('div'); ghost.className = 'drag-ghost';
    ghost.textContent = dragging.length === 1 ? dragging[0].name : `${dragging.length} songs`;
    document.body.append(ghost); e.dataTransfer.setDragImage(ghost, 12, 12);
    document.documentElement.classList.add('dragging-songs');
  });
  document.addEventListener('dragend', () => {
    dragging = null; ghost?.remove(); ghost = null; mark(null);
    document.documentElement.classList.remove('dragging-songs');
    drawListsSoon();
    $$('.drop-on').forEach(x => x.classList.remove('drop-on'));
  });
  // Drop between two songs of your own playlist to move them there.
  const view = $('#view'), spot = e => {
    if (!dragging || dragLi !== 0 || !S.lists[0]?.removable || !S.pl?.editable) return null;
    const row = e.target.closest?.('.trow'); if (!row || row.closest('.tracks')?.dataset.list !== '0') return null;
    const b = row.getBoundingClientRect(), after = e.clientY > b.top + b.height / 2;
    return { row, after, to: +row.dataset.idx + (after ? 1 : 0) };
  };
  view.addEventListener('dragover', e => { const t = spot(e); if (!t) return mark(null); e.preventDefault(); e.dataTransfer.dropEffect = 'move'; mark(t.row, t.after); });
  view.addEventListener('dragleave', e => { if (!view.contains(e.relatedTarget)) mark(null); });
  view.addEventListener('drop', e => { const t = spot(e); if (!t) return; e.preventDefault(); mark(null); moveTracks([...SEL.idx].sort((a, b) => a - b), t.to); });
  const side = $('.sidebar');
  side.addEventListener('dragover', e => {
    if (!dragging) return;
    const t = dropTarget(e.target);
    $$('.drop-on').forEach(x => { if (x !== t?.el) x.classList.remove('drop-on'); });
    if (!t) return;
    e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; t.el.classList.add('drop-on');
  });
  side.addEventListener('drop', e => {
    if (!dragging) return;
    const t = dropTarget(e.target); if (!t) return;
    e.preventDefault(); e.stopPropagation();
    const tracks = dragging; t.el.classList.remove('drop-on');
    addTracksTo(t.p, tracks);
  });
}

// "Mostly Deftones (12) · Linkin Park (8) …" under a playlist's header.
function plMostly(tracks) {
  const c = new Map();
  tracks.forEach(t => { const a = t.artists[0]; if (!a?.name) return; const e = c.get(a.name) || { a, n: 0 }; e.n++; c.set(a.name, e); });
  const top = [...c.values()].sort((x, y) => y.n - x.n).slice(0, 5).filter(e => e.n > 1);
  if (!top.length) return '';
  return `<span class="pl-mostly">Mostly ${top.map(e => `${e.a.id ? `<a data-open="artist:${esc(e.a.id)}">${esc(e.a.name)}</a>` : esc(e.a.name)} <em>${e.n}</em>`).join('<i>·</i>')}${c.size > top.length ? `<i>·</i><em>${c.size} artists in all</em>` : ''}</span>`;
}

// ---- playlist tools: duplicates, save order, add from another playlist, export ----
const isLocalFile = u => /^spotify:local:/.test(u || '');
// Replace a playlist's contents in one go (keeps nothing of the old order). Used for "save order" and undo.
async function rewritePlaylist(pid, uris) {
  await api(`/playlists/${pid}/items`, { method: 'PUT', body: { uris: uris.slice(0, 100) } });
  for (let i = 100; i < uris.length; i += 100) await api(`/playlists/${pid}/items`, { method: 'POST', body: { uris: uris.slice(i, i + 100) } });
  playlistChanged(pid);
}
function findDuplicates(tracks) {
  const byUri = new Map(), byKey = new Map(), exact = [], near = [];
  tracks.forEach(t => { byUri.set(t.uri, (byUri.get(t.uri) || 0) + 1); });
  for (const [u, n] of byUri) if (n > 1 && !isLocalFile(u)) exact.push(u);
  // Same song under another ID (single vs album version): drop the later one, if it's only there once.
  for (const t of tracks) {
    const k = recKey(t.artists[0]?.name, t.name); if (!k || isLocalFile(t.uri)) continue;
    const first = byKey.get(k);
    if (!first) byKey.set(k, t.uri);
    else if (first !== t.uri && byUri.get(t.uri) === 1 && !near.includes(t.uri)) near.push(t.uri);
  }
  const extra = exact.reduce((n, u) => n + byUri.get(u) - 1, 0) + near.length;
  return { exact, near, extra };
}
async function removeDuplicates() {
  const L = S.lists[0], pl = S.pl; if (!L || !pl?.editable) return;
  const d = findDuplicates(L.orig); if (!d.extra) return toast('No duplicates in this playlist.');
  const before = L.orig.map(t => t.uri);
  toast(`Removing ${d.extra} duplicate${d.extra === 1 ? '' : 's'}…`);
  try {
    let arr = [...before];
    for (const u of d.near) { await removeFromPlaylist(pl.id, [u]); arr = arr.filter(x => x !== u); }
    // Spotify removes every copy of a song, so put one back where the first copy was
    // (only that song's "date added" changes).
    for (const u of d.exact) {
      const at = arr.indexOf(u);
      await removeFromPlaylist(pl.id, [u]);
      arr = arr.filter(x => x !== u);
      await addToPlaylist(pl.id, [u], at); arr.splice(at, 0, u);
    }
    if (S.pl?.id === pl.id) navigate('playlist', pl.id, false);
    toast(`Removed ${d.extra} duplicate${d.extra === 1 ? '' : 's'}`, { label: 'Undo', run: () => undoRewrite(pl, before) });
  } catch (e) { if (!needsEditPermission(e)) toast(`Couldn’t finish: ${e.message}`); if (S.pl?.id === pl.id) navigate('playlist', pl.id, false); }
}
async function undoRewrite(pl, uris) {
  try { await rewritePlaylist(pl.id, uris); if (S.pl?.id === pl.id) navigate('playlist', pl.id, false); toast('Restored'); }
  catch (e) { toast(`Couldn’t restore: ${e.message}`); }
}
async function saveOrder() {
  const L = S.lists[0], pl = S.pl; if (!L || !pl?.editable) return;
  if (L.tracks === L.orig) return toast('Pick a sort first (the Sort menu), then save it.');
  if (L.orig.some(t => isLocalFile(t.uri))) return toast('This playlist has local files, which Spotify can’t re-save. Reorder it in the Spotify app instead.');
  const before = L.orig.map(t => t.uri), after = L.tracks.map(t => t.uri);
  try {
    toast('Saving the new order…');
    await rewritePlaylist(pl.id, after);
    store.set('sort:' + S.cur?.name, 'default');
    if (S.pl?.id === pl.id) navigate('playlist', pl.id, false);
    toast('Order saved to the playlist', { label: 'Undo', run: () => undoRewrite(pl, before) });
  } catch (e) { if (!needsEditPermission(e)) toast(`Couldn’t save the order: ${e.message}`); }
}
async function addFromPlaylist(src) {
  const L = S.lists[0], pl = S.pl; if (!L || !pl?.editable) return;
  try {
    const items = src.liked ? await pageAll('/me/tracks', { limit: 50 }, MAX_SONGS) : await pageAll(`/playlists/${src.id}/items`, { limit: 50 }, MAX_SONGS);
    const have = new Set(L.orig.map(t => t.uri));
    const add = items.map(i => norm(i.item || i.track)).filter(t => t && !isLocalFile(t.uri) && !have.has(t.uri) && !have.has(t.uri) && have.add(t.uri));
    if (!add.length) return toast(`Everything in ${src.name} is already here.`);
    await addTracksTo({ id: pl.id, name: pl.name }, add);
  } catch (e) { if (!needsEditPermission(e)) toast(`Couldn’t read ${src.name}: ${e.message}`); }
}
function exportPlaylist() {
  const L = S.lists[0]; if (!L) return;
  const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = [['#', 'Title', 'Artist', 'Album', 'Length', 'Added', 'Link'].join(',')]
    .concat(L.tracks.map((t, i) => [i + 1, q(t.name), q(t.artists.map(a => a.name).join(', ')), q(t.album?.name), fmt(t.duration), (t.added || '').slice(0, 10), t.id ? 'https://open.spotify.com/track/' + t.id : ''].join(',')));
  window.amplite.saveText({ name: (S.pl?.name || 'Playlist') + '.csv', text: '\ufeff' + rows.join('\r\n'), kind: 'csv' })
    .then(r => { if (r?.ok) toast('Exported'); });
}
function playlistTools(e, btn) {
  const L = S.lists[0], pl = S.pl; if (!L) return;
  if (ctxOpenFor(btn)) return $('#ctxMenu').classList.add('hidden'); // a second click closes it
  const ed = !!pl?.editable, d = ed ? findDuplicates(L.orig) : { extra: 0 };
  const others = editablePlaylists().filter(p => p.id !== pl?.id);
  const items = [];
  if (ed) {
    items.push({ icon: 'x', label: d.extra ? `Remove ${d.extra} duplicate${d.extra === 1 ? '' : 's'}` : 'No duplicates', run: d.extra ? removeDuplicates : () => {} });
    items.push({ icon: 'check', label: L.tracks === L.orig ? 'Save sort order (pick a sort first)' : `Save this order (${SORTS[$('#listSort')?.value]?.[0] || 'sorted'})`, run: saveOrder });
    items.push({ icon: 'listadd', label: 'Add songs from another playlist…', run: () => setTimeout(() => btn.isConnected && showCtx(e, [
      { icon: 'heart', label: 'Liked Songs', run: () => addFromPlaylist({ liked: true, name: 'Liked Songs' }) },
      ...(others.length ? ['-'] : []), ...others.map(p => ({ icon: 'music', label: p.name, run: () => addFromPlaylist(p) })),
    ], btn), 0) });
    items.push('-');
  }
  if (ed) items.push({ icon: 'check', label: 'Check for songs that won’t play…', run: () => navigate('health', pl.id) });
  if (pl?.own && IS_APP) items.push({ icon: 'edit', label: 'Change cover…', run: openCoverMaker });
  if (IS_APP) items.push({ icon: 'share', label: 'Export as spreadsheet (CSV)…', run: exportPlaylist });
  showCtx(e, items, btn);
}

// ---- What's new (after an update) ----
async function whatsNew(force = false) {
  if (!IS_APP) return;
  const info = await window.amplite.info().catch(() => null); if (!info?.version) return;
  const seen = store.get('seenVersion', '');
  const m = await import('./whatsnew.js');
  if (force) return m.showNotes({ esc, svg, navigate, openWrapped }, Object.keys(m.NOTES).slice(0, 1), info.version);
  store.set('seenVersion', info.version);
  if (!seen || seen === info.version) return; // first install, or nothing new
  m.showNotes({ esc, svg, navigate, openWrapped }, m.notesSince(seen, info.version), info.version);
}

// ---- Wrapped (lazy-loaded) ----
async function openWrapped(year) {
  const m = await import('./wrapped.js');
  m.openWrapped({ histItems, artistImage, resolveRec, api, toast, esc, svg, navigate, refreshPlaylists, needsEditPermission, store }, year);
}
// Late November to mid January: a "your year is ready" banner on Home.
async function wrappedHome(alive) {
  const box = $('#hWrapped'); if (!box) return;
  const d = new Date(), m = d.getMonth(), day = d.getDate();
  const year = m === 11 || (m === 10 && day >= 25) ? d.getFullYear() : m === 0 && day <= 15 ? d.getFullYear() - 1 : 0;
  if (!year || store.get('wrappedHide') === year) return;
  const n = (await histItems().catch(() => [])).filter(r => new Date(r.ts * 1000).getFullYear() === year).length;
  if (!alive() || n < 50) return;
  box.hidden = false;
  box.innerHTML = `<div class="wr-banner" data-wr-open="${year}"><div><small>Amplite Wrapped</small><h3>Your ${year} in music is ready</h3><p>Your top artists and songs, your obsession month, your listening personality and more.</p></div>
    <button class="btn primary" data-wr-open="${year}">Watch it</button><button class="icon-btn" data-wr-hide="${year}" title="Hide until next year">${svg('x')}</button></div>`;
  box.onclick = e => { const h = e.target.closest('[data-wr-hide]'); if (h) { e.stopPropagation(); store.set('wrappedHide', +h.dataset.wrHide); box.hidden = true; return; } const o = e.target.closest('[data-wr-open]'); if (o) openWrapped(+o.dataset.wrOpen); };
}

// ---- playlist cover maker (lazy-loaded) ----
async function openCoverMaker() {
  const pl = S.pl; if (!pl) return;
  if (!pl.own) return toast('Spotify only lets a playlist’s owner change its cover.');
  if (!IS_APP) return toast('Cover changes need the desktop app.');
  const { openCover } = await import('./cover.js');
  openCover({ api, needsScope, toast, svg, esc }, pl, S.lists[0]?.orig || [], (data, changed) => {
    // Show it straight away; Spotify takes a few seconds to process the upload.
    const h = $('.hero-art'); if (h && S.pl?.id === pl.id) { if (h.tagName === 'IMG') h.src = data; else h.outerHTML = `<img class="hero-art" src="${data}" alt="">`; }
    const sb = S.playlists?.find(p => p?.id === pl.id); if (sb) sb.images = [{ url: data }];
    $$(`#playlists [data-id="${CSS.escape(pl.id)}"] img, #playlists [data-id="${CSS.escape(pl.id)}"] .ph`).forEach(x => { x.outerHTML = `<img src="${data}" alt="">`; });
    toast('Cover sent to Spotify. Checking that it took…');
    Promise.resolve(changed).then(ok => {
      purgeCache(new RegExp(`/playlists/${pl.id}`));
      if (ok === false) {
        // Spotify accepted the picture but kept its own cover: show the real one again and say so.
        toast('Spotify kept its own cover for this playlist. It doesn’t let apps change the cover on some playlists, like ones its AI made. You can change it in the Spotify app.', { label: 'OK', run: () => {} });
        if (S.pl?.id === pl.id && S.cur?.name === 'playlist') navigate('playlist', pl.id, false);
      } else toast('Cover updated. It can take Spotify a minute to show it everywhere.');
      refreshPlaylists().then(() => {
        const pins = getPins(), pi = pins.findIndex(p => p.type === 'playlist' && p.id === pl.id);
        const fresh = S.playlists?.find(p => p?.id === pl.id), u = img(fresh?.images, 64);
        if (pi >= 0 && u && !u.startsWith('data:')) { pins[pi].image = u; savePins(pins); }
      });
    });
  });
}

// ---- Make a playlist (no AI): from artists you pick and similar ones. Also tops up a playlist. See mixer.js ----
async function openMixer(opts = {}) {
  if (!IS_APP || !window.amplite.mix) return toast('This needs the desktop app.');
  const m = await import('./mixer.js');
  m.openMixer({ blocked: PLUS.isBlocked, api, norm, esc, svg, fmt, img, toast, store, pool, rateLimited, recKey, sameArtist, tasteArtists, playUris, addToPlaylist, addTracksTo,
    refreshPlaylists, navigate, needsEditPermission, editablePlaylists, pageAll, openAiDialog, hiddenTracks, S }, opts);
}
// "More songs" on a playlist you can edit: more in the same style, skipping what's already in it.
function openTopUp() {
  const pl = S.pl; if (!pl?.editable) return;
  openMixer({ target: { id: pl.id, name: pl.name, tracks: S.lists[0]?.orig || [] } });
}

// ---- AI playlists: describe it, a local model (Ollama) picks songs, Amplite finds them on Spotify ----
const AI = { busy: false, seq: 0, found: [], missing: [], name: '' };
async function tasteArtists() {
  try {
    const r = { items: await histItems() }, since = Date.now() / 1000 - 90 * 86400, c = new Map();
    for (const x of r.items || []) if (x.ts >= since) for (const a of (x.artists?.length ? x.artists : [x.artist])) if (a) c.set(a, (c.get(a) || 0) + (x.ms || 200000));
    return [...c.entries()].sort((a, b) => b[1] - a[1]).slice(0, 15).map(x => x[0]);
  } catch { return []; }
}
async function openAiDialog() {
  $('#aiDialog')?.remove();
  const m = document.createElement('div'); m.id = 'aiDialog'; m.className = 'modal';
  m.innerHTML = `<div class="modal-card ai-card"><header class="modal-head"><h2>${svg('sparkle')} Make a playlist</h2><button class="round-btn" data-ai-close title="Close (Esc)">${svg('x')}</button></header>
    <div class="ai-body">
      <textarea id="aiPrompt" rows="3" maxlength="600" placeholder="Describe it — e.g. “late-night drive, moody 2000s rock”, “rainy Sunday coffee”, “gym, high energy hip-hop”"></textarea>
      <div class="ai-opts">
        <label>Songs <select id="aiCount"><option>15</option><option selected>25</option><option>40</option></select></label>
        <label>Model <select id="aiModel"><option value="">Looking for Ollama…</option></select></label>
        <label class="ai-check"><input type="checkbox" id="aiTaste" checked> Lean on my taste</label>
        <button class="btn primary" id="aiGo">${svg('sparkle')} Make it</button>
      </div>
      <div id="aiOut" class="ai-out"><p class="muted small-note">Runs on your own PC through Ollama — free and private. Songs are then looked up on Spotify.</p></div>
      <p class="muted small-note mix-foot"><a href="#" data-ai-mixer>Make it from artists instead (no AI)</a></p>
    </div></div>`;
  document.body.append(m);
  const close = () => { AI.seq++; m.remove(); document.removeEventListener('keydown', onEsc, true); };
  const onEsc = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  document.addEventListener('keydown', onEsc, true);
  m.addEventListener('click', e => {
    if (e.target === m || e.target.closest('[data-ai-close]')) return close();
    if (e.target.closest('[data-ai-mixer]')) { e.preventDefault(); close(); openMixer(); return; }
    if (e.target.closest('#aiGo, #aiGo2')) return aiGenerate();
    if (e.target.closest('#aiSave')) return aiSave(close);
    if (e.target.closest('#aiPlay')) { const sel = aiSelected(); if (sel.length) { playUris(sel.map(t => t.uri), 0); close(); } return; }
  });
  m.addEventListener('dblclick', e => { const r = e.target.closest('[data-ai-i]'); if (r && !e.target.closest('input')) { const t = AI.found[+r.dataset.aiI]; if (t) playUris([t.uri], 0); } });
  $('#aiPrompt').addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) aiGenerate(); });
  setTimeout(() => $('#aiPrompt')?.focus(), 0);
  // models
  const r = await window.amplite.ollama('models');
  const sel = $('#aiModel'); if (!sel) return;
  if (!r?.ok || !r.models.length) {
    sel.innerHTML = '<option value="">—</option>'; $('#aiGo').disabled = true;
    $('#aiOut').innerHTML = r?.ok
      ? `<p class="ai-msg">Ollama is running but has no models yet. In a terminal run <code>ollama pull llama3.1</code> (or any chat model), then open this again.</p>`
      : `<p class="ai-msg">Ollama isn’t running on this PC. Install it from <a href="https://ollama.com/download" target="_blank" rel="noopener">ollama.com</a>, run <code>ollama pull llama3.1</code>, then open this again.</p>`;
    return;
  }
  const saved = store.get('aiModel', '');
  // Prefer the saved model, else a mid-size chat model.
  const pick = r.models.find(x => x.name === saved) || r.models.find(x => /llama3|qwen|mistral|gemma|phi/i.test(x.name)) || r.models[0];
  sel.innerHTML = r.models.map(x => `<option value="${esc(x.name)}" ${x.name === pick.name ? 'selected' : ''}>${esc(x.name)}${x.size ? ` (${(x.size / 1e9).toFixed(1)} GB)` : ''}</option>`).join('');
  sel.onchange = () => store.set('aiModel', sel.value);
}
const aiSelected = () => AI.found.filter((t, i) => $(`#aiChk${i}`)?.checked);
async function aiGenerate() {
  const prompt = $('#aiPrompt').value.trim(), out = $('#aiOut'), go = $('#aiGo');
  if (!prompt) { $('#aiPrompt').focus(); return; }
  if (AI.busy) return;
  const seq = ++AI.seq; AI.busy = true; go.disabled = true;
  const say = h => { if (seq === AI.seq && out.isConnected) out.innerHTML = h; };
  try {
    const model = $('#aiModel').value, count = +$('#aiCount').value;
    say(`<div class="ai-status"><div class="loading small"><span></span><span></span><span></span></div>Asking ${esc(model)} for ${count} songs…</div>`);
    const taste = $('#aiTaste').checked ? await tasteArtists() : [];
    const r = await window.amplite.ollama('playlist', { model, prompt, count, taste });
    if (seq !== AI.seq) return;
    if (!r?.ok) return say(`<p class="ai-msg">${esc(r?.error || 'Something went wrong.')}</p>`);
    if (!r.songs.length) return say('<p class="ai-msg">The model didn’t suggest any songs. Try rewording it or another model.</p>');
    AI.found = []; AI.missing = []; AI.name = r.name || prompt.slice(0, 60);
    let done = 0;
    const seen = new Set();
    await pool(r.songs, 3, async s => {
      const t = await resolveRec(s.artist, s.title);
      done++;
      if (t && !seen.has(t.uri)) { seen.add(t.uri); AI.found.push(t); } else if (!t) AI.missing.push(s);
      say(`<div class="ai-status"><div class="loading small"><span></span><span></span><span></span></div>Finding songs on Spotify… ${done} of ${r.songs.length}</div>`);
    });
    if (seq !== AI.seq) return;
    // keep the model's order
    const order = new Map(); r.songs.forEach((s, i) => { const k = recKey(s.artist, s.title); if (!order.has(k)) order.set(k, i); });
    AI.found.sort((a, b) => (order.get(recKey(a.artists[0]?.name, a.name)) ?? 999) - (order.get(recKey(b.artists[0]?.name, b.name)) ?? 999));
    if (!AI.found.length) return say(`<p class="ai-msg">None of the suggested songs could be found on Spotify${rateLimited() ? ' (Spotify is limiting lookups right now — try again in a few minutes)' : ''}.</p>`);
    say(`<div class="ai-result">
      <label class="ai-name">Name <input id="aiName" maxlength="100" value="${esc(AI.name)}"></label>
      <div class="ai-list">${AI.found.map((t, i) => `<label class="ai-row" data-ai-i="${i}"><input type="checkbox" id="aiChk${i}" checked>
        ${t.album?.image ? `<img src="${esc(t.album.image)}" alt="" loading="lazy">` : `<span class="ph">${svg('music')}</span>`}
        <span class="ai-t"><b>${esc(t.name)}</b><small>${esc(t.artists.map(a => a.name).join(', '))}</small></span><span class="ai-d">${fmt(t.duration)}</span></label>`).join('')}</div>
      ${AI.missing.length ? `<p class="muted small-note">Not found on Spotify: ${AI.missing.slice(0, 8).map(s => esc(`${s.artist} – ${s.title}`)).join(' · ')}${AI.missing.length > 8 ? ` and ${AI.missing.length - 8} more` : ''}</p>` : ''}
      <div class="ai-actions"><button class="btn" id="aiGo2">Try again</button><span class="flex1"></span>
        <button class="btn" id="aiPlay">${svg('play')} Play now</button><button class="btn primary" id="aiSave">Save as playlist</button></div></div>`);
    if (seq === AI.seq && out.isConnected) fillIn(out.querySelectorAll('.ai-row'));
  } finally { if (seq === AI.seq) { AI.busy = false; if (go.isConnected) go.disabled = false; } }
}
async function aiSave(close) {
  const tracks = aiSelected(), name = ($('#aiName')?.value || AI.name || 'AI playlist').trim();
  if (!tracks.length) return toast('Tick at least one song.');
  const b = $('#aiSave'); b.disabled = true;
  try {
    const pl = await api('/me/playlists', { method: 'POST', body: { name, description: `Made with Amplite: ${($('#aiPrompt')?.value || '').slice(0, 200)}`, public: false } });
    for (let i = 0; i < tracks.length; i += 100) await addToPlaylist(pl.id, tracks.slice(i, i + 100).map(t => t.uri));
    close(); toast(`Saved “${name}” (${tracks.length} songs)`);
    await refreshPlaylists();
    navigate('playlist', pl.id);
  } catch (e) { b.disabled = false; if (!needsEditPermission(e)) toast(`Couldn’t save: ${e.message}`); }
}

// ---- create / rename / delete playlists ----
let plEditing = null; // null = creating a new one
function openPlDialog(pl = null) {
  plEditing = pl;
  $('#plDlgTitle').textContent = pl ? 'Edit playlist' : 'New playlist';
  $('#plSave').textContent = pl ? 'Save' : 'Create';
  $('#plName').value = pl?.name || '';
  $('#plDesc').value = pl?.desc || '';
  $('#plPublic').checked = !!pl?.public;
  $('#plDelete').classList.toggle('hidden', !pl);
  $('#plDelete').textContent = 'Delete playlist'; $('#plDelete').dataset.armed = '';
  $('#plErr').classList.add('hidden');
  $('#plDialog').classList.remove('hidden');
  setTimeout(() => { $('#plName').focus(); $('#plName').select(); }, 0);
}
const closePlDialog = () => $('#plDialog').classList.add('hidden');
const plDialogOpen = () => !$('#plDialog').classList.contains('hidden');
function plError(e) {
  if (needsEditPermission(e)) { closePlDialog(); return; }
  $('#plErr').textContent = e.message; $('#plErr').classList.remove('hidden');
}
async function refreshPlaylists() { purgeCache(/\/me\/playlists/); await loadPlaylists(true); }
async function savePlDialog() {
  const name = $('#plName').value.trim(), description = $('#plDesc').value.trim(), isPublic = $('#plPublic').checked;
  if (!name) { $('#plName').focus(); shake($('#plName')); return; }
  $('#plSave').disabled = true;
  try {
    if (!plEditing) {
      const pend = S.pendingAdd; S.pendingAdd = null;
      const pl = await api('/me/playlists', { method: 'POST', body: { name, description, public: isPublic } });
      closePlDialog(); toast(`Created “${name}”`);
      if (pl?.id && pend?.length) await addTracksTo({ id: pl.id, name }, pend);
      const below = flipRows($('#playlists'), '.pl-item[data-id]');
      await refreshPlaylists(); below();
      if (pl?.id) dropIn($(`#playlists [data-id="${CSS.escape(pl.id)}"]`));
      if (pl?.id) navigate('playlist', pl.id);
    } else {
      const body = { name, public: isPublic };
      if (description !== (plEditing.desc || '')) body.description = description;
      await api(`/playlists/${plEditing.id}`, { method: 'PUT', body });
      playlistChanged(plEditing.id);
      // Keep a pin's label in step with the new name.
      const pins = getPins(), pin = pins.find(p => p.type === 'playlist' && p.id === plEditing.id);
      if (pin) { pin.name = name; store.set('pins', pins); renderPins(); }
      closePlDialog(); toast('Playlist updated');
      await refreshPlaylists();
      if (S.cur?.name === 'playlist' && S.cur.arg === plEditing.id) navigate('playlist', plEditing.id, false);
    }
  } catch (e) { plError(e); }
  $('#plSave').disabled = false;
}
async function deletePlaylist() {
  const b = $('#plDelete'), pl = plEditing; if (!pl) return;
  // Two clicks, so a playlist is never deleted by accident.
  if (!b.dataset.armed) { b.dataset.armed = '1'; b.textContent = 'Click again to delete'; setTimeout(() => { if (b.dataset.armed) { b.dataset.armed = ''; b.textContent = 'Delete playlist'; } }, 4000); return; }
  b.disabled = true;
  try {
    // Spotify "deletes" a playlist by unfollowing it (it stays recoverable at spotify.com/account/recover-playlists).
    try { await api('/me/library', { method: 'DELETE', query: { uris: pl.uri || 'spotify:playlist:' + pl.id } }); }
    catch (e) { if (e.status === 401 || e.status === 403) throw e; await api(`/playlists/${pl.id}/followers`, { method: 'DELETE' }); }
    const pins = getPins().filter(p => !(p.type === 'playlist' && p.id === pl.id));
    binDrop($(`#playlists [data-id="${CSS.escape(pl.id)}"]`));
    const close = flipRows($('#playlists'), '.pl-item[data-id]');
    store.set('pins', pins); renderPins();
    closePlDialog(); toast(`Deleted “${pl.name}”`);
    playlistChanged(pl.id);
    await refreshPlaylists(); close();
    if (S.cur?.name === 'playlist' && S.cur.arg === pl.id) navigate('home');
  } catch (e) { plError(e); }
  b.disabled = false;
}
function bindPlDialog() {
  $('#newPlBtn').onclick = e => { e.stopPropagation(); openPlDialog(null); };
  const ai = $('#aiPlBtn'); if (ai) ai.onclick = e => { e.stopPropagation(); openMixer(); };
  $('#plForm').onsubmit = e => { e.preventDefault(); savePlDialog(); };
  $('#plDelete').onclick = deletePlaylist;
  $('#plDialog').addEventListener('click', e => { if (e.target.id === 'plDialog' || e.target.closest('[data-close-pl]')) { S.pendingAdd = null; closePlDialog(); } });
}
// Sidebar right-click on one of your playlists → Rename / Delete.
function plFromSidebar(id) {
  const p = S.playlists.find(x => x?.id === id); if (!p) return null;
  return { id: p.id, uri: p.uri, name: p.name, desc: stripHtml(p.description || ''), public: !!p.public, own: p.owner?.id === S.me?.id };
}

// ---- "Add songs" panel (search + recently played) ----
const AS = { open: false, q: '', offset: 0, results: [], added: new Set(), seq: 0 };
function openAddSongs() {
  const pl = S.pl; if (!pl?.editable) return;
  AS.open = true; AS.q = ''; AS.offset = 0; AS.results = [];
  AS.added = new Set((S.lists[0]?.orig || []).map(t => t.uri));
  $('#addTitle').textContent = `Add songs to ${pl.name}`;
  $('#addSongs').classList.remove('hidden');
  const inp = $('#addQuery'); inp.value = ''; setTimeout(() => inp.focus(), 0);
  addSuggestions();
}
function closeAddSongs() { if (!AS.open) return; AS.open = false; AS.seq++; $('#addSongs')?.classList.add('hidden'); }
const addRow = (t, i) => {
  const has = AS.added.has(t.uri);
  return `<div class="as-row" data-as="${i}">
    ${t.album?.image ? `<img src="${esc(t.album.image)}" alt="" loading="lazy">` : `<div class="as-ph">${svg('music')}</div>`}
    <div class="as-text"><div class="tname">${esc(t.name)}</div><div class="tartist">${esc(t.artists.map(a => a.name).join(', '))}</div></div>
    <span class="as-dur">${fmt(t.duration)}</span>
    <button class="as-add ${has ? 'on' : ''}" data-as-add="${i}" title="${has ? 'Already in this playlist' : 'Add to playlist'}">${svg(has ? 'check' : 'plus')}</button></div>`;
};
function renderAddResults(title, more) {
  const body = $('#addBody');
  body.innerHTML = AS.results.length
    ? `<h4>${esc(title)}</h4>${AS.results.map(addRow).join('')}${more ? '<button class="pill-btn as-more" data-as-more>More results</button>' : ''}`
    : `<p class="muted small-note">${AS.q ? 'No songs found.' : 'Search for songs to add.'}</p>`;
}
async function addSuggestions() {
  const seq = ++AS.seq;
  $('#addBody').innerHTML = '<div class="loading small"><span></span><span></span><span></span></div>';
  try {
    const d = await api('/me/player/recently-played', { query: { limit: 50 } });
    if (seq !== AS.seq) return;
    const seen = new Set();
    AS.results = (d?.items || []).map(i => norm(i.track)).filter(t => t && !seen.has(t.uri) && seen.add(t.uri)).slice(0, 30);
  } catch { if (seq !== AS.seq) return; AS.results = []; }
  renderAddResults('Recently played', false);
}
async function addSearch(more = false) {
  const q = AS.q; if (!q) return addSuggestions();
  const seq = ++AS.seq;
  if (!more) { AS.offset = 0; AS.results = []; $('#addBody').innerHTML = '<div class="loading small"><span></span><span></span><span></span></div>'; }
  try {
    const d = await api('/search', { query: { q, type: 'track', limit: 10, offset: AS.offset } });
    if (seq !== AS.seq) return;
    const items = (d.tracks?.items || []).map(norm).filter(Boolean);
    AS.results = [...AS.results, ...items]; AS.offset += 10;
    renderAddResults('Songs', items.length === 10 && AS.offset < 100);
  } catch (e) { if (seq === AS.seq) $('#addBody').innerHTML = `<p class="muted small-note">${esc(e.message)}</p>`; }
}
async function addFromPanel(btn) {
  const t = AS.results[+btn.dataset.asAdd], pl = S.pl; if (!t || !pl?.editable || btn.disabled) return;
  if (AS.added.has(t.uri)) return toast('Already in this playlist');
  btn.disabled = true;
  try {
    await addToPlaylist(pl.id, [t.uri]);
    AS.added.add(t.uri);
    btn.classList.add('on'); btn.innerHTML = svg('check'); btn.title = 'Added';
    if (!appendToOpenList(t)) { closeAddSongs(); navigate('playlist', pl.id, false); }
  } catch (e) { if (!needsEditPermission(e)) toast(`Couldn’t add it: ${e.message}`); }
  btn.disabled = false;
}
function bindAddSongs() {
  const m = $('#addSongs'); if (!m) return;
  let t;
  $('#addQuery').addEventListener('input', e => { clearTimeout(t); t = setTimeout(() => { AS.q = e.target.value.trim(); addSearch(); }, 250); });
  m.addEventListener('click', e => {
    if (e.target === m || e.target.closest('[data-close-add]')) return closeAddSongs();
    const b = e.target.closest('[data-as-add]'); if (b) return addFromPanel(b);
    if (e.target.closest('[data-as-more]')) return addSearch(true);
  });
  m.addEventListener('dblclick', e => { const r = e.target.closest('[data-as]'); if (r && !e.target.closest('button')) { const t = AS.results[+r.dataset.as]; if (t) playUris([t.uri]); } });
}

// ---- suggestions under each playlist ----
// Spotify no longer gives new apps recommendations, so: Last.fm "similar songs" for a few songs in
// the playlist (when a Last.fm API key is set in Settings → Connections), looked up on Spotify.
// Without Last.fm: more songs from the playlist's own artists. Loads only when scrolled into view.
const REC = { byPl: new Map(), seq: 0 };
const recKey = (artist, title) => ((artist || '') + '|' + (title || '')).toLowerCase()
  .replace(/\s*[([].*?[)\]]/g, '').replace(/\s+-\s+.*$/, '').replace(/\s+(feat|ft)\..*$/, '').replace(/[^\p{L}\p{N}|]+/gu, '');
const sameArtist = (a, b) => { const x = recKey(a, ''), y = recKey(b, ''); return !!x && !!y && (x === y || x.includes(y) || y.includes(x)); };
// Last.fm name → Spotify track, remembered across launches (saves searches).
function recMap() { REC.map ??= store.get('recmap', {}) || {}; return REC.map; }
function recMapSave() { const m = recMap(), k = Object.keys(m); if (k.length > 600) k.slice(0, k.length - 500).forEach(x => delete m[x]); clearTimeout(REC.saveT); REC.saveT = setTimeout(() => store.set('recmap', m), 1000); }
const slim = t => t && { uri: t.uri, id: t.id, name: t.name, artists: t.artists.map(a => ({ name: a.name, id: a.id })), album: t.album, duration: t.duration, playable: t.playable };
async function resolveRec(artist, title) {
  const k = 'm:' + recKey(artist, title), m = recMap(); // 'm:' = looked up for your country
  if (k in m) return m[k];
  let hit = null;
  try {
    const d = await api('/search', { bg: true, query: { q: `track:"${title.replace(/"/g, '')}" artist:"${artist.replace(/"/g, '')}"`, type: 'track', market: 'from_token', limit: 3 } });
    const items = (d.tracks?.items || []).map(norm).filter(Boolean);
    hit = items.find(t => t.playable && t.artists.some(a => sameArtist(a.name, artist))) || null;
  } catch (e) { return null; } // busy / rate-limited: try again another time (not remembered as "no match")
  m[k] = slim(hit); recMapSave();
  return m[k];
}
async function artistPicks(name, have, n = 3, offset = 0) {
  try {
    const d = await api('/search', { bg: true, query: { q: `artist:"${name.replace(/"/g, '')}"`, type: 'track', market: 'from_token', limit: 10, offset } });
    return (d.tracks?.items || []).map(norm).filter(t => t && t.playable && t.artists.some(a => sameArtist(a.name, name)) && !have(t)).slice(0, n);
  } catch { return []; }
}
// Run async jobs a few at a time.
async function pool(items, n, fn) { const out = []; let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const j = i++; out[j] = await fn(items[j]); } })); return out; }

async function buildRecs(id) {
  const L = S.lists[0], st = REC.byPl.get(id); if (!L) return null;
  return similarSongs(L.orig, { exclude: st?.shown || [], round: st?.round || 0 });
}
// Songs like `tracks` (that aren't in it or `exclude`). Used by Recommended and by radio.
async function similarSongs(tracks, { exclude = [], round = 0, seedTracks = null } = {}) {
  const off = (round % 5) * 10; // each Refresh digs further into artists' songs
  const seen = new Set([...tracks.map(t => t.uri), ...exclude]);
  const seenKey = new Set(tracks.map(t => recKey(t.artists[0]?.name, t.name)));
  const have = t => seen.has(t.uri) || seenKey.has(recKey(t.artists[0]?.name, t.name));
  // Seeds: a few recent additions plus a random handful (different every refresh).
  const shuffled = [...tracks].filter(t => t.artists[0]?.name).sort(() => Math.random() - 0.5);
  const recent = [...tracks].filter(t => t.added).sort((a, b) => (b.added || '').localeCompare(a.added || '')).slice(0, 2);
  const seeds = seedTracks?.length ? seedTracks.slice(0, 6) : [...new Set([...recent, ...shuffled])].slice(0, 6);
  const counts = new Map(); tracks.forEach(t => { const a = t.artists[0]?.name; if (a) counts.set(a, (counts.get(a) || 0) + 1); });
  const topArtists = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(x => x[0]);
  const picks = [], perArtist = new Map();
  const take = t => {
    if (!t || have(t) || picks.length >= 16 || PLUS.isBlocked(t)) return;
    const a = recKey(t.artists[0]?.name, ''); if ((perArtist.get(a) || 0) >= 2) return; // keep it varied
    perArtist.set(a, (perArtist.get(a) || 0) + 1); seen.add(t.uri); seenKey.add(recKey(t.artists[0]?.name, t.name)); picks.push(t);
  };
  let source = 'artists';
  const r = IS_APP ? await window.amplite.lastfm('similar', { tracks: seeds.map(t => ({ artist: t.artists[0].name, title: t.name })), artists: topArtists.slice(0, 3) }).catch(() => null) : null;
  if (r?.ok && (r.similar.tracks.length || r.similar.artists.length)) {
    source = 'lastfm';
    // Songs similar to several of the seeds rank higher.
    const agg = new Map();
    for (const c of r.similar.tracks) {
      const k = recKey(c.artist, c.title); if (seenKey.has(k)) continue;
      const a = agg.get(k) || { ...c, score: 0, n: 0 }; a.score += c.match; a.n++; agg.set(k, a);
    }
    // Look songs up a few at a time and stop as soon as there are enough (keeps Spotify requests low).
    const ranked = [...agg.values()].sort((a, b) => (b.n - a.n) || (b.score - a.score)).slice(0, 40);
    for (let i = 0; i < ranked.length && picks.length < 14 && !rateLimited(); i += 4)
      (await Promise.all(ranked.slice(i, i + 4).map(c => resolveRec(c.artist, c.title)))).forEach(take);
    if (picks.length < 12) {
      const arts = [...new Map(r.similar.artists.sort((a, b) => b.match - a.match).map(a => [recKey(a.name, ''), a])).values()]
        .filter(a => !counts.has(a.name)).slice(0, 8);
      (await pool(arts.slice(0, 5), 2, a => artistPicks(a.name, have, 1, off))).flat().forEach(take);
    }
  }
  // No Last.fm (or nothing found): more from the artists already in the playlist.
  if (picks.length < 6) {
    const lists = await pool(topArtists.slice(0, 6), 2, a => artistPicks(a, have, 3, off));
    for (let i = 0; i < 3; i++) lists.forEach(l => take(l[i])); // interleave artists
    // Very few artists to go on (e.g. radio after one artist's songs): allow a few more songs each.
    if (picks.length < 6) { perArtist.clear(); for (let i = 0; i < 3; i++) lists.forEach(l => take(l[i])); }
  }
  return { picks, source };
}
const recRow = (t, i, editable) => `<div class="rec-row" data-rec="${i}">
    <button class="rec-art" data-rec-play="${i}" title="Play">${t.album?.image ? `<img src="${esc(t.album.image)}" alt="" loading="lazy">` : `<div class="ph">${svg('music')}</div>`}${svg('play')}</button>
    <div class="ttext"><div class="tname">${esc(t.name)}</div><div class="tartist">${artistLinks(t.artists)}</div></div>
    <div class="talbum">${t.album?.id ? `<a data-open="album:${esc(t.album.id)}">${esc(t.album.name || '')}</a>` : esc(t.album?.name || '')}</div>
    <span class="tdur">${fmt(t.duration)}</span>
    ${editable ? `<button class="pin-btn rec-add" data-rec-add="${i}" title="Add to this playlist">${svg('plus')}<span>Add</span></button>` : `<button class="icon-btn" data-rec-queue="${i}" title="Add to queue">${svg('queue')}</button>`}
  </div>`;
function renderRecs(id) {
  const box = $('#recs'); if (!box || box.dataset.pl !== id) return;
  const st = REC.byPl.get(id), editable = !!S.pl?.editable;
  const head = `<div class="recs-head"><div><h2>Recommended</h2><p class="muted">${st?.source === 'lastfm' ? 'Based on the songs in this playlist' : 'More from the artists in this playlist'}</p></div>
    <button class="btn" data-recs-refresh ${st?.loading ? 'disabled' : ''}>${svg('refresh')} Refresh</button></div>`;
  if (!st || st.loading) { box.innerHTML = head + '<div class="loading small"><span></span><span></span><span></span></div>'; return; }
  const show = st.picks.slice(0, 10);
  box.innerHTML = head + (show.length ? `<div class="recs-list">${show.map((t, i) => recRow(t, i, editable)).join('')}</div>`
    : '<p class="muted small-note">No suggestions right now. Try Refresh.</p>')
    + (st.source !== 'lastfm' && IS_APP ? '<p class="muted small-note">Tip: add a Last.fm API key in Settings → Connections for suggestions of similar songs by other artists.</p>' : '');
}
async function loadRecs(id) {
  const seq = ++REC.seq, prev = REC.byPl.get(id);
  REC.byPl.set(id, { ...(prev || {}), loading: true, shown: prev?.shown || [], round: prev?.round || 0 }); renderRecs(id);
  let res = null; try { res = await buildRecs(id); } catch {}
  if (seq !== REC.seq) return;
  const shown = [...(prev?.shown || []), ...(res?.picks || []).slice(0, 10).map(t => t.uri)].slice(-300);
  REC.byPl.set(id, { picks: res?.picks || [], source: res?.source || 'artists', shown, loading: false, round: (prev?.round || 0) + 1 });
  renderRecs(id);
}
function initRecs(id) {
  const box = $('#recs'); if (!box) return;
  if (REC.byPl.get(id)?.picks) { renderRecs(id); return; } // came back to this playlist: keep what was shown
  box.innerHTML = '<div class="recs-head"><div><h2>Recommended</h2></div></div>';
  const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); if (box.isConnected) loadRecs(id); } }, { root: $('#view'), rootMargin: '300px' });
  io.observe(box);
}
async function recAction(btn) {
  const id = $('#recs')?.dataset.pl, st = REC.byPl.get(id); if (!st?.picks) return;
  const i = +(btn.dataset.recAdd ?? btn.dataset.recPlay ?? btn.dataset.recQueue), t = st.picks[i]; if (!t) return;
  if (btn.dataset.recPlay != null) return playUris([t.uri], 0);
  if (btn.dataset.recQueue != null) return addToQueue(t.uri, t);
  // Add: put it in the playlist, then slide the next suggestion in.
  btn.disabled = true;
  await addTracksTo({ id: S.pl.id, name: S.pl.name }, [t]);
  if (!S.lists[0]?.orig.some(x => x.uri === t.uri)) { btn.disabled = false; return; } // failed
  st.picks.splice(i, 1); renderRecs(id);
  if (st.picks.length < 4) loadRecs(id);
}

// ---- radio: when a playlist or album runs out, keep going with similar songs ----
// Checked once per song: if Spotify's queue is (nearly) empty, the list is ending, so similar songs
// (same engine as Recommended) are added to the queue. If Spotify's own autoplay already filled the
// queue, nothing happens.
const RADIO = { checked: '', recent: [], queued: new Set(), busy: false, told: 0 };
async function radioCheck() {
  const n = S.now;
  if (!n?.uri || n.paused) return;
  if (RADIO.recent.at(-1)?.uri !== n.uri) { RADIO.recent.push({ uri: n.uri, name: n.name, artists: n.artists }); if (RADIO.recent.length > 12) RADIO.recent.shift(); }
  if (!CFG.ui.radio || n.repeat || RADIO.busy || RADIO.checked === n.uri || rateLimited()) return;
  RADIO.checked = n.uri;
  let q; try { q = await api('/me/player/queue', { bg: true }); } catch { return; }
  if (S.now?.uri !== n.uri) return;
  const upcoming = (q?.queue || []).filter(x => x && x.uri !== n.uri);
  if (upcoming.length > 1) return;
  RADIO.busy = true;
  try {
    const seeds = [...RADIO.recent].reverse().filter(t => t.artists?.[0]?.name);
    const res = await similarSongs(seeds, { exclude: [...RADIO.queued], seedTracks: seeds });
    const picks = (res?.picks || []).slice(0, 10);
    let added = 0;
    for (const t of picks) {
      try { await api('/me/player/queue', { method: 'POST', query: { uri: t.uri } }); RADIO.queued.add(t.uri); added++; } catch { break; }
    }
    if (RADIO.queued.size > 500) RADIO.queued = new Set([...RADIO.queued].slice(-300));
    if (added && Date.now() - RADIO.told > 30 * 60000) { RADIO.told = Date.now(); toast(`Radio: added ${added} similar songs so the music keeps going`, { label: 'Turn off', run: () => setK('ui.radio', false) }); }
    if (added && D.tab === 'queue') setTimeout(renderQueue, 400);
  } finally { RADIO.busy = false; }
}

// ---- mini amp playlist window (Winamp-style "PL") ----
// PLAYLIST: the list you're playing from (playlist, album or Liked Songs). QUEUE: what Spotify plays next.
const PLW = { tab: 'list', ctx: undefined, tracks: [], seq: 0, cache: new Map(), rendered: '' };
async function contextTracks(ctx) {
  if (PLW.cache.has(ctx)) return PLW.cache.get(ctx);
  const parts = ctx.split(':'), kind = parts[1], id = parts[2];
  let out = null;
  if (kind === 'playlist') {
    let tracks, h = null;
    try { tracks = (await pageAll(`/playlists/${id}/items`, { limit: 50 }, 1000)).map(i => norm(i.item || i.track)).filter(Boolean); }
    catch (e) { if (!(e.status === 403 || e.status === 404) || !(h = await hiddenTracks(id))) throw e; tracks = h.tracks; }
    const known = S.playlists.find(p => p?.id === id) || madeGet().find(m => m.id === id);
    out = { name: known?.name || h?.name || (await api(`/playlists/${id}`).catch(() => null))?.name || 'Playlist', tracks };
  } else if (kind === 'album') {
    const al = await api(`/albums/${id}`);
    let items = al.tracks?.items || [], nx = al.tracks?.next;
    while (nx && items.length < 500) { const p = await api(nx); items = items.concat(p?.items || []); nx = p?.next; }
    out = { name: al.name, tracks: items.map(t => norm({ ...t, album: { id: al.id, name: al.name, images: al.images } })).filter(Boolean) };
  } else if (ctx.endsWith(':collection')) {
    const items = await pageAll('/me/tracks', { limit: 50 }, 2000);
    out = { name: 'Liked Songs', tracks: items.map(i => norm(i.track)).filter(Boolean), liked: true };
  }
  if (out) { PLW.cache.set(ctx, out); if (PLW.cache.size > 6) PLW.cache.delete(PLW.cache.keys().next().value); }
  return out;
}
const plwRow = (t, i, now, play = true) => `<div class="plw-row${now ? ' now' : ''}${play ? '' : ' np'}" data-pli="${i}" title="${esc(t.name)} — ${esc(t.artists.map(a => a.name).join(', '))}">
  <span class="n">${i + 1}.</span><span class="t">${esc(t.artists.map(a => a.name).join(', '))} - ${esc(t.name)}</span><span class="d">${fmt(t.duration)}</span></div>`;
async function renderAmpPl(force = false) {
  if (!CFG.amp.plOpen || !A.plList) return;
  const seq = ++PLW.seq, list = A.plList, n = S.now;
  $$('[data-pltab]', ampEl).forEach(b => b.classList.toggle('on', b.dataset.pltab === PLW.tab));
  const msg = t => { list.innerHTML = `<p class="plw-msg">${t}</p>`; PLW.rendered = ''; };
  if (PLW.tab === 'queue') {
    A.plSrc.textContent = '';
    if (!n) return msg('Nothing playing.');
    if (!force && PLW.qUri === n.uri) return; PLW.qUri = n.uri;
    try {
      const d = await api('/me/player/queue');
      if (seq !== PLW.seq) return;
      const cur = d?.currently_playing ? norm(d.currently_playing) : null, next = (d?.queue || []).map(norm).filter(Boolean).slice(0, 50);
      PLW.tracks = []; PLW.rendered = '';
      list.innerHTML = (cur ? plwRow(cur, -1, true, false).replace('<span class="n">0.</span>', '<span class="n">▶</span>') : '')
        + (next.length ? next.map((t, i) => plwRow(t, i, false, false)).join('') : '<p class="plw-msg">Nothing queued.</p>');
    } catch (e) { if (seq === PLW.seq) msg('Couldn’t load the queue.'); }
    return;
  }
  const ctx = n?.context || null;
  if (!ctx) { A.plSrc.textContent = ''; PLW.ctx = null; return msg(n ? 'These songs aren’t playing from a playlist or album. See QUEUE.' : 'Nothing playing. Pick a playlist or album to see it here.'); }
  if (ctx !== PLW.ctx || force || !PLW.rendered) {
    if (ctx !== PLW.ctx) list.innerHTML = '<p class="plw-msg">Loading…</p>';
    PLW.ctx = ctx;
    let data = null;
    try { data = await contextTracks(ctx); } catch {}
    if (seq !== PLW.seq) return;
    if (!data) { A.plSrc.textContent = ''; return msg(/:artist:/.test(ctx) ? 'Playing an artist’s songs. See QUEUE for what’s next.' : 'Spotify doesn’t let Amplite list this one. See QUEUE.'); }
    PLW.tracks = data.tracks; PLW.liked = !!data.liked;
    A.plSrc.textContent = data.name;
    list.innerHTML = data.tracks.length ? data.tracks.map((t, i) => plwRow(t, i, false)).join('') : '<p class="plw-msg">This list is empty.</p>';
    PLW.rendered = ctx;
  }
  markAmpPl();
}
function markAmpPl() {
  const list = A.plList; if (!list || PLW.tab !== 'list') return;
  list.querySelector('.plw-row.now')?.classList.remove('now');
  const i = PLW.tracks.findIndex(t => t.uri === S.now?.uri);
  const row = i >= 0 && list.querySelector(`[data-pli="${i}"]`);
  if (row) {
    row.classList.add('now');
    // Keep the current song in view without moving the whole window.
    const top = row.offsetTop, h = list.clientHeight;
    if (top < list.scrollTop || top > list.scrollTop + h - row.offsetHeight) list.scrollTop = top - h / 3;
  }
}
function bindAmpPl() {
  A.pl.addEventListener('click', e => {
    const tb = e.target.closest('[data-pltab]'); if (!tb) return;
    PLW.tab = tb.dataset.pltab; PLW.rendered = ''; PLW.qUri = null; renderAmpPl(true);
  });
  A.pl.addEventListener('dblclick', e => {
    const r = e.target.closest('.plw-row'); if (!r || r.classList.contains('np') || PLW.tab !== 'list') return;
    const t = PLW.tracks[+r.dataset.pli]; if (!t || !t.playable) return;
    activate();
    if (PLW.liked) { const ok = PLW.tracks.filter(x => x.playable); playUris(ok.map(x => x.uri), ok.indexOf(t)); }
    else playContext(PLW.ctx, t.uri);
  });
}

// ---- lyrics (LRCLIB) ----
function parseLrc(text) {
  const out = [], ms = (m, sec) => (+m * 60 + +sec) * 1000;
  // [offset:+500] shifts every line: a positive number means the words should come sooner.
  const shift = +(text || '').match(/^\[offset:\s*([+-]?\d+)\s*\]/mi)?.[1] || 0;
  for (const line of (text || '').split(/\r?\n/)) {
    const tags = [...line.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)];
    const raw = line.replace(/\[[^\]]*\]/g, '').trim();
    // Some songs also say when each word starts: <00:12.34> word <00:12.80> word
    const words = []; let words_ = '', end;
    for (const [, m, sec, w] of raw.matchAll(/<(\d+):(\d+(?:\.\d+)?)>([^<]*)/g)) {
      if (w.trim()) { words.push({ t: ms(m, sec) - shift, from: words_.length }); words_ += w.trimStart(); end = undefined; } else end = ms(m, sec) - shift;
    }
    const plain = raw.replace(/<\d+:\d+(?:\.\d+)?>/g, '').replace(/\s+/g, ' ').trim();
    for (const m of tags) out.push({ t: ms(m[1], m[2]) - shift, text: plain, ...(words.length && tags.length === 1 ? { words, end } : {}) });
  }
  return out.sort((a, b) => a.t - b.t);
}
const lyricsWanted = () => FS.open || D.tab === 'lyrics' || (CFG.amp.lyricLine && ampOpen()) || (IS_APP && CFG.ui.deskLyrics);
async function loadLyrics(n) {
  if (!n?.id || n.episode || /^spotify:episode:/.test(n.uri || '')) return null;
  if (D.lyrics.has(n.id)) return D.lyrics.get(n.id);
  const p = (async () => {
    if (!IS_APP) return { none: true };
    const r = await window.amplite.lyrics({ track: n.name, artist: n.artists[0]?.name || '', album: n.album?.name || '', duration: Math.round(n.duration / 1000) });
    if (!r || r.error) return { none: true, error: r?.error };
    if (r.instrumental) return { instrumental: true };
    return { synced: parseLrc(r.syncedLyrics), plain: r.plainLyrics || '' };
  })().catch(() => ({ none: true }));
  D.lyrics.set(n.id, p);
  if (D.lyrics.size > 60) D.lyrics.delete(D.lyrics.keys().next().value);
  p.then(r => { if (r?.error) D.lyrics.delete(n.id); }); // don't remember network errors as "no lyrics"
  return p;
}
async function renderLyrics() {
  const body = $('#drawerBody'), n = S.now;
  if (!n) { body.innerHTML = '<p class="muted small-note">Play a song to see its lyrics.</p>'; return; }
  body.innerHTML = '<div class="loading small"><span></span><span></span><span></span></div>';
  const L = await loadLyrics(n);
  if (D.tab !== 'lyrics' || S.now?.id !== n.id) return;
  D.cur = n.id; D.active = -1;
  D.lines = L?.synced?.length ? L.synced : [];
  deskLyricsTick();
  if (D.lines.length) {
    body.innerHTML = `<div class="lyrics synced">${D.lines.map((l, i) => `<p data-li="${i}" data-t="${l.t}">${esc(l.text) || '♪'}</p>`).join('')}</div><p class="muted small-note">Lyrics from LRCLIB · click a line to jump there</p>`;
    tickLyrics(true);
    translateLyrics(n, D.lines.map(l => l.text || ''), body);
  } else if (L?.plain) {
    body.innerHTML = `<div class="lyrics">${L.plain.split('\n').map((l, i) => `<p data-pl="${i}">${esc(l) || '&nbsp;'}</p>`).join('')}</div><p class="muted small-note">Lyrics from LRCLIB (not synced)</p>`;
    translateLyrics(n, L.plain.split('\n'), body);
  }
  else if (L?.instrumental) body.innerHTML = '<p class="muted small-note">♪ Instrumental</p>';
  else body.innerHTML = '<p class="muted small-note">No lyrics found for this song.</p>';
}
// Translation: a second, smaller line under each line of the lyrics, in your language (Settings →
// General → Lyrics picks which). Songs already in your language are left as they are.
const TRANS = { cache: null };
async function translateLyrics(n, lines, body) {
  const b = $('#transBtn'); if (b) { b.classList.toggle('on', !!CFG.ui.transOn); b.title = CFG.ui.transOn ? 'Hide the translation' : 'Translate the lyrics'; }
  if (!CFG.ui.transOn || !IS_APP || !lines.some(Boolean)) return;
  const note = body.querySelector('.small-note');
  const r = await PLUS.translateLines(n.id, lines);
  if (D.tab !== 'lyrics' || S.now?.id !== n.id || !body.isConnected) return;
  if (!r?.ok) { if (note) note.insertAdjacentHTML('beforeend', ` · couldn’t translate just now`); return; }
  if (r.same) { if (note) note.insertAdjacentHTML('beforeend', ' · already in your language'); return; }
  const rows = [...body.querySelectorAll('.lyrics > p')];
  rows.forEach((p, i) => { const t = r.lines[i]; if (t && t.toLowerCase() !== (lines[i] || '').trim().toLowerCase()) p.insertAdjacentHTML('afterend', `<p class="tr" aria-label="Translation">${esc(t)}</p>`); });
  stagger(body.querySelectorAll('.lyrics > p.tr'), { dy: 6, step: 12, max: 500, dur: 320 });
  if (note) note.insertAdjacentHTML('beforeend', ` · translated from ${esc(langName(r.from))}`);
  const on = body.querySelector('.lyrics p.on'); if (on) centerIn(body, on);
  S.transLines = { id: n.id, lines: r.lines };
}
const langName = c => { try { return new Intl.DisplayNames([navigator.language || 'en'], { type: 'language' }).of(c) || c; } catch { return c; } };
// Scrolls only the panel. scrollIntoView also moves everything around it, which pushed the whole app up a little.
function centerIn(box, el) {
  const b = box.getBoundingClientRect(), r = el.getBoundingClientRect();
  box.scrollTo({ top: box.scrollTop + r.top - b.top - (box.clientHeight - r.height) / 2, behavior: CFG.ui.lite ? 'auto' : 'smooth' });
}
// Highlights the current line (drawer) and feeds the mini amp's lyric display.
function tickLyrics(force) {
  if (!D.lines.length || S.now?.id !== D.cur) { S.lyricLine = ''; return; }
  const p = lyrPos() + LYR_LEAD;
  let i = D.lines.length - 1; while (i >= 0 && D.lines[i].t > p) i--;
  S.lyricLine = i >= 0 ? D.lines[i].text : '';
  if (FS.open) fsLyric(i);
  const l = D.lines[i], fill = (slot, el) => sing(slot, l?.text ? el : null, l && wordTimes(D.lines, i, S.now.duration), l ? p - LYR_LEAD - l.t : 0, S.now.paused);
  if (FS.open) fill('full', $('#fsLines.synced p.on'));
  if (D.tab === 'lyrics' && i === D.active && !force) fill('panel', $('#drawerBody .lyrics p.on'));
  if (i === D.active && !force) return;
  D.active = i;
  if (D.tab !== 'lyrics') return;
  $$('#drawerBody .lyrics p.on').forEach(x => x.classList.remove('on'));
  const el = $(`#drawerBody [data-li="${i}"]`);
  if (el) { el.classList.add('on'); fill('panel', el); centerIn($('#drawerBody'), el); }
}
// Keeps lyrics in step with the song for whichever view wants them.
async function syncLyricsForTrack() {
  if (!lyricsWanted() || !S.now) return;
  if (D.tab === 'lyrics') { if (D.cur !== S.now.id) renderLyrics(); return; }
  const L = await loadLyrics(S.now);
  if (L?.synced?.length && S.now) { D.lines = L.synced; D.cur = S.now.id; D.active = -1; }
  deskLyricsTick();
}

// ---- full-screen now playing ----
// Big cover, blurred backdrop, large synced lyrics and a clock. Built once, then only the parts
// that change are touched (progress every tick, the lyric line when it changes, the rest per song).
const FS = { open: false, el: null, id: null, active: -2, idleT: null, clockT: null, bgFlip: 0, art: '' };
const bigArt = u => (u || '').replace(/(ab67616d0000)(4851|1e02)/, '$1b273');
function openFull() {
  if (FS.open) return;
  FS.open = true;
  if (!FS.el) {
    FS.el = document.createElement('div'); FS.el.id = 'fs'; FS.el.tabIndex = -1;
    FS.el.innerHTML = `<div class="fs-bg"><i></i><i></i></div><div class="fs-shade"></div><canvas class="fs-viz" id="fsViz" aria-hidden="true"></canvas><div class="fs-vizname" id="fsVizName" role="status"></div>
      <header class="fs-top"><div class="fs-clock"><b id="fsTime"></b><span id="fsDate"></span></div>
        <button class="icon-btn fs-x" data-fs="close" title="Exit full screen (Esc)">${svg('x')}</button></header>
      <div class="fs-main">
        <div class="fs-left">
          <div class="fs-cover"><img id="fsArt" alt=""></div>
          <div class="fs-meta"><h1 id="fsTitle"></h1><p id="fsArtist"></p><p class="fs-album" id="fsAlbum"></p></div>
          <div class="fs-prog"><span id="fsCur">0:00</span><div class="fs-bar" id="fsBar"><i id="fsFill"></i><span class="wv" aria-hidden="true"><b></b></span></div><span id="fsDur">0:00</span></div>
          <div class="fs-ctl">
            <button class="icon-btn" data-fs="like" id="fsLike" title="Like"></button>
            <button class="icon-btn" data-fs="prev" title="Previous">${svg('prev')}</button>
            <button class="fs-play" data-fs="play" id="fsPlay" title="Play / Pause (Space)"></button>
            <button class="icon-btn" data-fs="next" title="Next">${svg('next')}</button>
            <button class="icon-btn" data-fs="lyrics" id="fsLyrBtn" title="Show or hide lyrics">${svg('mic')}</button>
            <button class="icon-btn" data-fs="viz" id="fsVizBtn" title="Visuals (V)">${svg('sparkle')}</button>
            <button class="icon-btn" data-fs="video" id="fsVidBtn" title="Music video on or off" hidden>${svg('video')}</button>
          </div>
        </div>
        <div class="fs-lyrics" id="fsLyrics"><div class="fs-lines" id="fsLines"></div></div>
      </div>
      <footer class="fs-next" id="fsNext"></footer>`;
    document.body.append(FS.el);
    FS.el.addEventListener('click', e => {
      const b = e.target.closest('[data-fs]'); if (b) {
        const a = b.dataset.fs;
        if (a === 'close') return closeFull();
        if (a === 'play') return togglePlay();
        if (a === 'next') return next();
        if (a === 'prev') return prev();
        if (a === 'like') return toggleLike();
        if (a === 'viz') return fsNextViz();
        if (a === 'video') return FS.video?.toggle();
        if (a === 'lyrics') { setK('ui.fsLyrics', CFG.ui.fsLyrics === false); FS.id = null; return fsTrack(); }
      }
      const li = e.target.closest('#fsLines p[data-t]'); if (li) return seek(+li.dataset.t);
      const bar = e.target.closest('#fsBar'); if (bar && S.now?.duration) { const r = bar.getBoundingClientRect(); seek(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * S.now.duration); }
      const ar = e.target.closest('#fsArtist a[data-open], #fsAlbum a[data-open]'); if (ar) closeFull();
    });
    FS.el.addEventListener('mousemove', fsWake);
    FS.el.addEventListener('dblclick', e => { if (!e.target.closest('button, a, #fsBar, #fsLines p')) closeFull(); });
  }
  FS.id = null; FS.active = -2;
  const spot = coverSpot();
  FS.el.classList.remove('hidden'); document.body.classList.add('fs-on');
  requestAnimationFrame(() => FS.el.classList.add('show'));
  if (IS_APP) window.amplite.fullscreen(true);
  fsClock(); fsTrack(); fsState(); fsWake();
  syncLyricsForTrack();
  FS.el.focus();
  riseFull(FS.el, spot, () => FS.open);
  if (CFG.ui.fsViz && CFG.ui.fsViz !== 'off') fsViz();
  fsVideo();
}
// Music videos behind the full-screen view (videos.js, loaded only with Extra features → Music videos on).
async function fsVideo() {
  if (!IS_APP || !CFG.ui.videos || FS.video) return;
  const m = await import('./videos.js'); if (!FS.open || !CFG.ui.videos || FS.video) return;
  FS.video = m.makeVideo({ S, pos, el: FS.el, CFG, setK, toast });
  FS.video.track(S.now);
}
// Visuals behind the full-screen view (visuals.js, loaded the first time one is picked).
async function fsViz(name) {
  const m = CFG.ui.lite || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'off' : CFG.ui.fsViz || 'off';
  $('#fsVizBtn').classList.toggle('on', m !== 'off');
  if (m === 'off' && !FS.viz) return;
  const v = await import('./visuals.js'); if (!FS.open) return;
  FS.viz ||= v.makeVisuals($('#fsViz'), BEAT.makeReader(beatLate));
  FS.viz.set(m); FS.viz.play(!!S.now && !S.now.paused); fsVizColor();
  if (name) { const el = $('#fsVizName'); el.textContent = v.VISUALS.find(x => x[0] === m)[1]; el.getAnimations().forEach(a => a.cancel()); el.animate([{ opacity: 0 }, { opacity: 1, offset: .12 }, { opacity: 1, offset: .75 }, { opacity: 0 }], 1800); }
}
function fsNextViz() {
  if (CFG.ui.lite) return toast('Visuals are off in lite mode.');
  const all = ['off', 'ribbon', 'flow', 'kaleido', 'city'];
  vizSwitch(CFG.ui.fsViz && CFG.ui.fsViz !== 'off' ? $('#fsViz') : null, () => { setK('ui.fsViz', all[(all.indexOf(CFG.ui.fsViz || 'off') + 1) % all.length]); return fsViz(true); });
}
async function fsVizColor() {
  const url = S.now?.album?.image; if (!FS.viz || !url || CFG.ui.fsViz === 'off') return;
  try { const { accent } = await coverColors(url); if (S.now?.album?.image === url) FS.viz.color(accent); } catch {}
}
function closeFull(fromMain) {
  if (!FS.open) return;
  FS.open = false; clearTimeout(FS.idleT); clearTimeout(FS.clockT);
  sinkFull(FS.el); FS.viz?.stop(); FS.video?.destroy(); FS.video = null;
  FS.el.classList.remove('show', 'idle'); document.body.classList.remove('fs-on');
  setTimeout(() => { if (!FS.open) FS.el.classList.add('hidden'); }, 260);
  if (IS_APP && !fromMain) window.amplite.fullscreen(false);
}
const toggleFull = () => FS.open ? closeFull() : openFull();
// Controls and cursor hide after a few seconds without the mouse moving.
function fsWake() {
  if (!FS.open) return;
  FS.el.classList.remove('idle'); clearTimeout(FS.idleT);
  FS.idleT = setTimeout(() => { if (FS.open && !FS.el.querySelector(':hover.fs-ctl, .fs-ctl:hover')) FS.el.classList.add('idle'); }, 3000);
}
function fsClock() {
  if (!FS.open) return;
  const d = new Date();
  setText($('#fsTime'), d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }));
  setText($('#fsDate'), d.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' }));
  FS.clockT = setTimeout(fsClock, 60000 - d.getSeconds() * 1000 - d.getMilliseconds() + 50);
}
// New song: cover, backdrop (cross-faded), titles, lyrics, up next.
function fsTrack() {
  if (!FS.open) return;
  const n = S.now, id = n?.id || '';
  if (id === FS.id) return;
  FS.id = id; FS.active = -2; fsVizColor(); FS.video?.track(n);
  const art = bigArt(n?.album?.image);
  const im = $('#fsArt'); if (im.getAttribute('src') !== art && !slideArt(im, art, 100)) { im.classList.remove('in'); if (art) im.src = art; else im.removeAttribute('src'); }
  if (art !== FS.art) {
    FS.art = art; FS.bgFlip ^= 1;
    const layers = FS.el.querySelectorAll('.fs-bg i');
    layers[FS.bgFlip].style.backgroundImage = art ? `url("${art.replace(/"/g, '%22')}")` : '';
    layers[FS.bgFlip].classList.add('on'); layers[FS.bgFlip ^ 1].classList.remove('on');
  }
  setText($('#fsTitle'), n?.name || 'Nothing playing');
  $('#fsArtist').innerHTML = n ? artistLinks(n.artists) : 'Pick something to play';
  $('#fsAlbum').innerHTML = n?.album?.name ? (n.album.id ? `<a data-open="album:${esc(n.album.id)}">${esc(n.album.name)}</a>` : esc(n.album.name)) : '';
  setText($('#fsDur'), fmt(n?.duration || 0));
  fsLyrics();
  const nx = $('#fsNext'); nx.innerHTML = '';
  if (n) api('/me/player/queue', { bg: true }).then(q => {
    if (!FS.open || FS.id !== id) return;
    const t = (q?.queue || []).find(x => x && x.uri !== n.uri);
    nx.innerHTML = t ? `${img(t.album?.images, 64) ? `<img class="fs-next-art" src="${esc(img(t.album.images, 64))}" alt="">` : ''}<span>Up next</span><b>${esc(t.name)}</b> · ${esc((t.artists || []).map(a => a.name).join(', '))}` : '';
  }).catch(() => {});
}
async function fsLyrics() {
  const n = S.now, box = $('#fsLyrics'), lines = $('#fsLines');
  const want = CFG.ui.fsLyrics !== false;
  $('#fsLyrBtn')?.classList.toggle('on', want);
  FS.el.classList.toggle('no-lyrics', true);
  lines.innerHTML = ''; lines.style.transform = '';
  if (!n || !want) return;
  const L = await loadLyrics(n);
  if (!FS.open || S.now?.id !== n.id) return;
  if (L?.synced?.length) {
    D.lines = L.synced; D.cur = n.id;
    lines.innerHTML = L.synced.map(l => `<p data-t="${l.t}">${esc(l.text) || '♪'}</p>`).join('');
    lines.classList.add('synced');
  } else if (L?.plain) {
    lines.innerHTML = L.plain.split('\n').map(l => `<p>${esc(l) || '&nbsp;'}</p>`).join('');
    lines.classList.remove('synced');
  } else return;
  FS.el.classList.remove('no-lyrics'); box.scrollTop = 0;
  FS.active = -2; tickLyrics(true);
}
// Called with the current lyric line's index: highlight it and glide it to the middle.
function fsLyric(i) {
  if (!FS.open || i === FS.active) return;
  const lines = $('#fsLines'); if (!lines?.classList.contains('synced')) return;
  FS.active = i;
  lines.querySelector('p.on')?.classList.remove('on');
  const p = lines.children[Math.max(0, i)];
  if (i >= 0 && p) p.classList.add('on');
  if (p) lines.style.transform = `translateY(${Math.round(lines.parentElement.clientHeight * 0.42 - p.offsetTop - p.offsetHeight / 2)}px)`;
}
// Play/pause, like, progress.
function fsState() {
  if (!FS.open) return;
  const n = S.now;
  setIcon($('#fsPlay'), n && !n.paused ? 'pause' : 'play');
  FS.viz?.play(!!n && !n.paused); FS.video?.state();
  const lb = $('#fsLike'), liked = !!S.liked;
  if (lb.dataset.s !== String(liked)) { lb.dataset.s = String(liked); if (!lb.firstChild) lb.innerHTML = svg('heart'); lb.classList.toggle('liked', liked); lb.title = liked ? 'Remove from Liked Songs' : 'Save to Liked Songs'; }
  FS.el.classList.toggle('paused', !n || !!n.paused);
}
function fsTick() {
  if (!FS.open) return;
  const n = S.now, d = n?.duration || 0, p = pos();
  setText($('#fsCur'), fmt(p));
  $('#fsNext')?.classList.toggle('soon', !!d && d - p < 20000 && d - p > 0 && !!$('#fsNext').firstChild); // last 20 seconds: Up next grows into a card
  const f = d ? Math.min(1, p / d) : 0; $('#fsFill').style.transform = `scaleX(${f})`; $('#fsBar').style.setProperty('--p', (f * 100).toFixed(2) + '%');
}

// ---- desktop lyrics (floating, always-on-top lyric strip) ----
// The current line is sent when it starts (a timer set for the next line, not a per-frame loop),
// plus on pause / seek, so it costs next to nothing and works with Amplite in the tray.
const DLY = { t: null, id: '', paused: null, base: null };
function deskLyricsTick() {
  clearTimeout(DLY.t);
  if (!IS_APP || !CFG.ui.deskLyrics) return;
  const n = S.now, lines = n && D.cur === n.id ? D.lines : [];
  if (!n || !lines.length) {
    if (DLY.id !== 'none') { DLY.id = 'none'; window.amplite.deskLyrics({ show: false }); }
    return;
  }
  const p = lyrPos() + LYR_LEAD;
  let i = lines.length - 1; while (i >= 0 && lines[i].t > p) i--;
  const cur = lines[i], next = lines[i + 1];
  const id = `${n.id}:${i}`, start = cur ? cur.t : 0, end = cur?.text ? cur.t + wordTimes(lines, i, n.duration || cur.t + 4000).dur : next ? next.t : start + 4000;
  // Resend on a new line, play/pause, or when the song jumped (seek) — not on every poll.
  const expect = DLY.base ? DLY.base.p + (n.paused ? 0 : Date.now() - DLY.base.at) : p;
  if (id !== DLY.id || !!n.paused !== DLY.paused || Math.abs(expect - p) > 120) {
    DLY.id = id; DLY.paused = !!n.paused; DLY.base = { p, at: Date.now() };
    window.amplite.deskLyrics({ show: !!(cur && cur.text), id, line: cur?.text || '', next: next?.text || '', start, end, pos: p - LYR_LEAD, paused: !!n.paused });
  }
  if (!n.paused && next) DLY.t = setTimeout(deskLyricsTick, Math.max(40, next.t - p + 4));
}
function applyDeskLyrics() {
  if (!IS_APP) return;
  const accent = themeColor('accent');
  window.amplite.deskLyricsConfig({
    on: !!CFG.ui.deskLyrics, locked: !!CFG.ui.dlLocked, size: CFG.ui.dlSize, look: CFG.ui.dlLook, next: CFG.ui.dlNext, karaoke: CFG.ui.dlKaraoke,
    accent: /^#[0-9a-f]{6}$/i.test(accent) ? accent : '', font: getComputedStyle(document.body).fontFamily,
  });
  if (CFG.ui.deskLyrics) { DLY.id = ''; syncLyricsForTrack(); deskLyricsTick(); }
  const b = $('#deskLyricsBtn'); if (b) { b.classList.toggle('on', !!CFG.ui.deskLyrics); b.title = CFG.ui.deskLyrics ? 'Hide desktop lyrics' : 'Show lyrics on your desktop'; }
}
function toggleDeskLyrics() {
  setK('ui.deskLyrics', !CFG.ui.deskLyrics);
  if (CFG.ui.deskLyrics && !store.get('dlTold')) { store.set('dlTold', true); toast('Desktop lyrics on — drag the strip where you want it, then click Lock.'); if (CFG.ui.dlLocked) setK('ui.dlLocked', false); }
}
function bindDrawer() {
  $('#queueBtn').onclick = () => openDrawer('queue');
  $('#lyricsBtn').onclick = () => openDrawer('lyrics');
  if ($('#infoBtn')) $('#infoBtn').onclick = () => openDrawer('info');
  $('#drawer').addEventListener('click', e => {
    if (e.target.closest('[data-dclose]')) return closeDrawer();
    const tb = e.target.closest('[data-dtab]'); if (tb) { D.tab = null; return openDrawer(tb.dataset.dtab); }
    if (e.target.closest('#deskLyricsBtn')) return toggleDeskLyrics();
    if (e.target.closest('#transBtn')) return setK('ui.transOn', !CFG.ui.transOn);
    if (e.target.closest('[data-q-save]')) return PLUS.saveQueueAsPlaylist();
    if (e.target.closest('[data-dj-toggle]')) return PLUS.toggleDj();
    const st = e.target.closest('#infoRate [data-star]');
    if (st && S.now?.uri) { PLUS.rate(S.now, +st.dataset.star); return; }
    const ln = e.target.closest('[data-t]'); if (ln) seek(+ln.dataset.t);
  });
}

/* ---------------- right-click menu ---------------- */
// e: the click or right-click that opened the menu. anchor: a button the menu belongs to (the menu then opens
// under it, which also works when the button was pressed from the keyboard).
function showCtx(e, items, anchor = null) {
  const m = $('#ctxMenu');
  m.innerHTML = items.map((it, i) => it === '-' ? '<div class="ctx-sep"></div>' : `<button class="menu-item" data-ctx="${i}">${svg(it.icon)}<span>${esc(it.label)}</span></button>`).join('');
  m._items = items;
  // The same click goes on to the window, where any click closes the menu; this one mustn't.
  m._from = e; m._anchor = anchor;
  m.classList.remove('hidden'); m.scrollTop = 0; // long menus scroll (see .ctx-menu)
  const r = m.getBoundingClientRect();
  if (anchor) {
    const a = anchor.getBoundingClientRect();
    m.style.left = Math.max(8, Math.min(a.right - r.width, innerWidth - r.width - 8)) + 'px';
    m.style.top = (a.bottom + 6 + r.height <= innerHeight - 8 ? a.bottom + 6 : Math.max(8, a.top - r.height - 6)) + 'px';
  } else {
    m.style.left = Math.max(8, Math.min(e.clientX, innerWidth - r.width - 8)) + 'px';
    m.style.top = Math.max(8, Math.min(e.clientY, innerHeight - r.height - 8)) + 'px';
  }
  const a = anchor?.getBoundingClientRect();
  menuGrow(m, a ? (a.left + a.right) / 2 : e?.clientX, a ? a.bottom : e?.clientY);
}
const ctxOpenFor = el => !$('#ctxMenu').classList.contains('hidden') && $('#ctxMenu')._anchor === el;
function bindCtx() {
  const m = $('#ctxMenu');
  m.addEventListener('click', e => { const b = e.target.closest('[data-ctx]'); if (!b) return; m.classList.add('hidden'); m._items[+b.dataset.ctx].run(); });
  document.addEventListener('contextmenu', e => {
    const nv = e.target.closest('.nav .nav-item');
    if (nv && !['home', 'search'].includes(nv.dataset.view)) {
      e.preventDefault();
      return showCtx(e, [{ icon: 'minus', label: `Hide ${nv.textContent.trim()} from the sidebar`, run: () => { setK('ui.navHidden', [...new Set([...(CFG.ui.navHidden || []), nv.dataset.view])]); toast(`Hidden. Bring it back in Settings → General → Sidebar.`); } }]);
    }
    if (e.target.closest('.player .np') && S.now?.uri) {
      e.preventDefault(); const n = S.now;
      return showCtx(e, [{ icon: 'star', label: PLUS.ratingOf(n.uri) ? `Your rating: ${'★'.repeat(PLUS.ratingOf(n.uri))}` : 'Rate…', run: () => PLUS.rateMenu(e, n, $('#rateBtn')) },
        { icon: 'listadd', label: 'Add to playlist…', run: () => pickPlaylist(e, [{ uri: n.uri, name: n.name, artists: n.artists }]) }, ...PLUS.blockMenu(n)]);
    }
    const row = e.target.closest('.trow');
    if (row) {
      e.preventDefault();
      const li = +row.closest('.tracks').dataset.list, L = S.lists[li], t = L?.tracks[+row.dataset.idx]; if (!t) return;
      // Right-clicking outside the current selection selects just that song (like Explorer).
      if (!(SEL.li === li && SEL.idx.has(+row.dataset.idx))) selectRow(row, {});
      const sel = selTracks();
      if (sel.length > 1) {
        const many = [
          { icon: 'play', label: `Play ${sel.length} songs`, run: () => { const ok = sel.filter(x => x.playable); if (ok.length) playUris(ok.map(x => x.uri), 0); } },
          { icon: 'queue', label: `Add ${sel.length} songs to queue`, run: () => addManyToQueue(sel) },
          { icon: 'listadd', label: `Add ${sel.length} songs to playlist…`, run: () => pickPlaylist(e, sel) },
        ];
        if (L.removable && S.pl?.editable) many.push('-', { icon: 'minus', label: `Remove ${sel.length} songs from this playlist`, run: () => removeTracks(li, sel) });
        return showCtx(e, many);
      }
      const items = [
        { icon: 'play', label: 'Play', run: () => playFrom(L, t) },
        { icon: 'queue', label: 'Add to queue', run: () => addToQueue(t.uri, t) },
        { icon: 'listadd', label: 'Add to playlist…', run: () => pickPlaylist(e, [t]) },
      ];
      if (L.removable && S.pl?.editable) items.push({ icon: 'minus', label: 'Remove from this playlist', run: () => removeTracks(li, [t]) });
      items.push('-');
      if (/^spotify:track:/.test(t.uri)) items.push({ icon: 'star', label: PLUS.ratingOf(t.uri) ? `Your rating: ${'★'.repeat(PLUS.ratingOf(t.uri))}` : 'Rate…', run: () => PLUS.rateMenu(e, t) });
      items.push(...PLUS.blockMenu(t), '-');
      if (t.album?.id) items.push({ icon: 'disc', label: 'Go to album', run: () => navigate('album', t.album.id) });
      if (t.artists?.[0]?.id) items.push({ icon: 'user', label: `Go to ${t.artists[0].name}`, run: () => navigate('artist', t.artists[0].id) });
      return showCtx(e, items);
    }
    const fr = e.target.closest('[data-folder-toggle]');
    if (fr) {
      e.preventDefault();
      const fid = fr.dataset.folderToggle, f = getFolders().find(x => x.id === fid); if (!f) return;
      return showCtx(e, [
        { icon: 'right', label: f.open ? 'Close folder' : 'Open folder', run: () => fr.click() },
        { icon: 'edit', label: 'Rename…', run: () => renameFolder(fid) },
        { icon: 'folderadd', label: 'New folder', run: () => newFolder() },
        '-',
        { icon: 'x', label: 'Remove folder (keeps its playlists)', run: () => deleteFolder(fid) },
      ]);
    }
    const el = e.target.closest('[data-pinfo]');
    if (!el) return;
    e.preventDefault();
    let o; try { o = JSON.parse(el.dataset.pinfo); } catch { return; }
    const pinned = isPinned(o);
    showCtx(e, [
      { icon: 'play', label: 'Play', run: () => o.type === 'liked' ? navigate('liked').then(playHero) : playContext(o.uri) },
      { icon: 'right', label: 'Open', run: () => openPin(o) },
      '-',
      { icon: 'pin', label: pinned ? 'Unpin from sidebar' : 'Pin to sidebar', run: () => togglePin(o) },
      ...(o.type === 'playlist' && o.id && S.playlists?.some(p => p?.id === o.id) ? [{ icon: 'folder', label: folderOf(o.id) ? 'Move to another folder…' : 'Move to folder…', run: () => folderMenu(e, o.id) }] : []),
      ...(o.type === 'playlist' && plFromSidebar(o.id)?.own ? ['-',
        { icon: 'edit', label: 'Rename…', run: () => openPlDialog(plFromSidebar(o.id)) },
        { icon: 'edit', label: 'Change cover…', run: () => navigate('playlist', o.id).then(() => S.pl?.id === o.id && openCoverMaker()) },
        ...(IS_APP ? [{ icon: 'sparkle', label: 'More songs like these…', run: () => navigate('playlist', o.id).then(() => S.pl?.id === o.id && openTopUp()) }] : []),
        { icon: 'x', label: 'Delete…', run: () => { openPlDialog(plFromSidebar(o.id)); $('#plDelete').click(); } }] : []),
    ]);
  });
  ['click', 'blur', 'resize'].forEach(ev => window.addEventListener(ev, x => { if (x !== m._from) m.classList.add('hidden'); }));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !m.classList.contains('hidden')) { e.stopPropagation(); m.classList.add('hidden'); } }, true);
  $('#view').addEventListener('scroll', () => m.classList.add('hidden'), { passive: true });
}

/* ---------------- themes ---------------- */
// Built-in themes live in styles.css. Custom themes (made in the theme maker or imported) and the
// "From album art" theme are written into one <style> element as :root[data-theme="custom"] rules,
// so they layer exactly like the built-in ones and the custom accent color still works on top.
const THEME_KEYS = ['bg', 'panel', 'elev', 'hover', 'border', 'text', 'muted', 'accent', 'on-accent', 'amp-lcd', 'amp-lcd-text', 'viz-lo', 'viz-mid', 'viz-hi'];
const FONTS = [['', 'Segoe UI (default)'], ['"Bahnschrift", "Segoe UI", sans-serif', 'Bahnschrift'], ['"Trebuchet MS", "Segoe UI", sans-serif', 'Trebuchet'], ['Verdana, "Segoe UI", sans-serif', 'Verdana'],
  ['Georgia, "Times New Roman", serif', 'Georgia (serif)'], ['"Cascadia Code", "Cascadia Mono", Consolas, monospace', 'Cascadia (mono)'], ['"Comic Sans MS", "Segoe UI", sans-serif', 'Comic Sans']];
const customThemes = () => (store.get('customThemes', []) || []).filter(t => t?.id && t.vars);
const allThemes = () => [['art', 'From album art'], ...THEMES, ...customThemes().map(t => [t.id, t.name || 'My theme'])];
const isHex = v => /^#[0-9a-f]{6}$/i.test(v || '');
const hexRgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const rgbHex = (r, g, b) => '#' + [r, g, b].map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
const mixHex = (a, b, t) => { const x = hexRgb(a), y = hexRgb(b); return rgbHex(...x.map((v, i) => v + (y[i] - v) * t)); };
const lum = h => { const [r, g, b] = hexRgb(h).map(c => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
function hsl2hex(h, s, l) {
  s /= 100; l /= 100;
  const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return rgbHex(f(0) * 255, f(8) * 255, f(4) * 255);
}
function hex2hsl(hex) {
  const [r, g, b] = hexRgb(hex).map(v => v / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return [0, 0, l * 100];
  const s = d / (1 - Math.abs(2 * l - 1)), h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, s * 100, l * 100];
}
// Fill in everything a theme needs from the few colors you pick (background, surface, text, accent).
function deriveTheme(v) {
  const dark = lum(v.bg) < 0.35, o = { ...v };
  o.panel ||= mixHex(v.bg, v.text, dark ? 0.04 : 0.03);
  o.elev ||= mixHex(o.panel, v.text, dark ? 0.06 : 0.05);
  o.hover ||= mixHex(o.panel, v.text, dark ? 0.12 : 0.09);
  o.border ||= mixHex(o.panel, v.text, dark ? 0.1 : 0.12);
  o.muted ||= mixHex(v.text, v.bg, 0.42);
  o['on-accent'] = onAccent(v.accent);
  o['amp-lcd'] ||= dark ? mixHex(v.bg, '#000000', 0.45) : mixHex(v.text, '#000000', 0.6);
  o['amp-lcd-text'] ||= v.accent;
  o['viz-lo'] ||= v.accent;
  o['viz-mid'] ||= hsl2hex((hex2hsl(v.accent)[0] + 40) % 360, Math.max(55, hex2hsl(v.accent)[1]), 62);
  o['viz-hi'] ||= hsl2hex((hex2hsl(v.accent)[0] + 90) % 360, Math.max(60, hex2hsl(v.accent)[1]), 66);
  return o;
}
function themeCss(vars, font, square) {
  const body = THEME_KEYS.filter(k => isHex(vars[k])).map(k => `--${k}:${vars[k]};`).join('') + (font ? `--font-ui:${font};` : '');
  return `:root[data-theme="custom"]{${body}}` + (square ? `:root[data-theme="custom"]{--corner:0}` : '');
}
function setThemeStyle(css) {
  for (const d of [document, S.ampWin?.document].filter(Boolean)) {
    let el = d.getElementById('themeVars');
    if (!el) { el = d.createElement('style'); el.id = 'themeVars'; d.head.append(el); }
    if (el.textContent !== css) el.textContent = css;
  }
}
const ARTT = { vars: null, key: '' };
function applyTheme(id, { save = true } = {}) {
  const custom = customThemes().find(t => t.id === id);
  if (id !== 'art' && !custom && !THEMES.some(t => t[0] === id)) id = 'midnight';
  S.themeId = id;
  const root = document.documentElement;
  root.classList.toggle('square', !!custom?.square);
  if (id !== 'art') root.classList.remove('theme-glide');
  if (custom) { setThemeStyle(themeCss(deriveTheme(custom.vars), custom.font, custom.square)); root.dataset.theme = 'custom'; }
  else if (id === 'art') { setThemeStyle(themeCss(ARTT.vars || deriveTheme({ bg: '#0d0f14', text: '#eef0f4', accent: '#7c9cff' }))); root.dataset.theme = 'custom'; artTheme(); }
  else { setThemeStyle(''); root.dataset.theme = id; }
  if (S.ampWin) S.ampWin.document.documentElement.dataset.theme = root.dataset.theme;
  if (save) store.set('theme', id);
  S.vizGrad = null;
  $$('.theme-opt').forEach(b => b.classList.toggle('active', b.dataset.theme === id));
  applyAccent();
  themeToShell();
  npBg(S.now?.album?.image || '');
}
/* ---------------- Looks (whole-app redesigns, see looks.js / looks.css) ---------------- */
const lookPal = id => { const l = lookById(id), i = +store.get('lookPal:' + id, 0) || 0; return l.palettes?.[i] ? i : 0; };
function lookVarsCss(l, i) {
  const p = l.palettes[i].v, v = deriveTheme({ bg: p.bg, panel: p.panel, text: p.text, accent: p.accent });
  const extra = { a2: p.a2, a3: p.a3 || p.a2, a4: p.a4 || p.accent, ink: p.text, paper: p.bg, ...(p.veil ? { veil: p.veil } : {}) };
  const fam = (f, fb) => f ? `${f}, ${fb}` : fb;
  return `html:root[data-look="${l.id}"]{${THEME_KEYS.filter(k => isHex(v[k])).map(k => `--${k}:${v[k]};`).join('')}${Object.entries(extra).map(([k, x]) => `--${k}:${x};`).join('')}`
    + `--font-ui:${fam(l.ui, '"Segoe UI", system-ui, sans-serif')};--lk-display:${fam(l.display, 'var(--font-ui)')};--lk-mono:${fam(l.mono, 'var(--font-mono)')};}`;
}
function applyLook(id, pal, { save = true } = {}) {
  const l = lookById(id), root = document.documentElement;
  if (l.id !== 'stock' && pal != null) store.set('lookPal:' + l.id, pal);
  S.lookId = l.id;
  let st = $('#lookVars'); if (!st) { st = document.createElement('style'); st.id = 'lookVars'; document.head.append(st); }
  let fl = $('#lookFont');
  if (l.id === 'stock') { delete root.dataset.look; st.textContent = ''; fl?.remove(); }
  else {
    root.dataset.look = l.id;
    st.textContent = lookVarsCss(l, lookPal(l.id));
    const href = fontsUrl(l);
    if (href) { if (!fl) { fl = document.createElement('link'); fl.id = 'lookFont'; fl.rel = 'stylesheet'; document.head.append(fl); } if (fl.href !== href) fl.href = href; }
  }
  // A popped-out Mini Amp follows the look too.
  const aw = S.ampWin?.document;
  if (aw) { const ar = aw.documentElement; if (l.id === 'stock') delete ar.dataset.look; else ar.dataset.look = l.id; let s2 = aw.getElementById('lookVars'); if (!s2) { s2 = aw.createElement('style'); s2.id = 'lookVars'; aw.head.append(s2); } s2.textContent = st.textContent; }
  if (save) store.set('look', l.id);
  glassDrop(l.id === 'glass' && !CFG.ui.lite);
  S.vizGrad = null; S.extraKey = ''; setTimeout(sendExtra, 50);
  themeToShell();
  renderLooks();
  lookNp(true);
  if (S.cur?.name === 'home') return lookHome(() => S.cur?.name === 'home');
}
function renderLooks() {
  const cur = S.lookId || 'stock', l = lookById(cur), pi = lookPal(cur);
  const looks = LOOKS.map(x => `<button class="look-opt${x.id === cur ? ' active' : ''}" data-look="${x.id}" title="${esc(x.blurb)}"><span class="look-prev look-prev-${x.id}" aria-hidden="true"><i></i><i></i><i></i></span><b>${esc(x.name)}</b></button>`).join('');
  const pals = l.palettes ? `<div class="pop-title look-sub">Colors for ${esc(l.name)}</div><div class="look-pals">${l.palettes.map((p, i) => `<button class="look-pal${i === pi ? ' active' : ''}" data-look-pal="${i}" title="${esc(p.name)}"><span style="background:${p.v.bg}"><i style="background:${p.v.accent}"></i><i style="background:${p.v.a2}"></i></span><em>${esc(p.name)}</em></button>`).join('')}</div>
    <p class="look-note">Want any color? Pick your own accent in Settings → General.</p>` : '';
  const barNow = BAR_STYLES.some(([k]) => k === CFG.ui.barStyle) ? CFG.ui.barStyle : 'wave';
  const bars = `<div class="pop-title look-sub">Progress bar</div><div class="bar-picks">${BAR_STYLES.map(([k, n]) => `<button class="bar-pick${k === barNow ? ' active' : ''}" data-bar-pick="${k}" title="${n}"><span class="bar-prev" data-bp="${k}" aria-hidden="true"><i class="bpt"></i><span class="bpv"><b></b></span></span><b>${n}</b></button>`).join('')}</div>`;
  for (const box of [$('#lookList'), $('#setLooks')].filter(Boolean)) box.innerHTML = `<div class="look-grid">${looks}</div>${pals}${bars}`;
  $('#themePanel')?.classList.toggle('look-on', cur !== 'stock');
  $('#settings')?.classList.toggle('look-on', cur !== 'stock');
}
function lookClick(e) {
  const bp = e.target.closest('[data-bar-pick]');
  if (bp) { setK('ui.barStyle', bp.dataset.barPick); $$('.bar-pick').forEach(x => x.classList.toggle('active', x.dataset.barPick === bp.dataset.barPick)); return true; }
  const p = e.target.closest('[data-look-pal]'); if (p) { if (!p.classList.contains('active')) wipe(e, () => applyLook(S.lookId, +p.dataset.lookPal)); return true; }
  const b = e.target.closest('.look-opt[data-look]'); if (b) { if (!b.classList.contains('active')) tileFlip(b, () => wipe(e, () => applyLook(b.dataset.look))); return true; }
  return false;
}
// Now-playing info for the look's Home section (and the album art the looks glow with).
const LK = { key: '', id: '', prev: [], queue: [], lines: [], lyrId: '' };
const lookBox = () => { const b = $('#hLook'); return b?.firstElementChild ? b : null; };
function lookNp(force) {
  const n = S.now, key = `${n?.id || ''}|${n?.paused ? 1 : 0}|${S.liked ? 1 : 0}|${n?.shuffle ? 1 : 0}|${CFG.ui.radio ? 1 : 0}|${S.lookId}`;
  if (!force && key === LK.key) return;
  LK.key = key;
  const artUrl = n?.album?.image || '';
  document.documentElement.style.setProperty('--np-art', artUrl ? `url("${artUrl.replace(/"/g, '%22')}")` : 'none');
  npBg(artUrl);
  if (n?.id !== LK.id) { if (LK.id && LK.art) LK.prev = [{ uri: LK.uri, album: { images: [{ url: LK.art, width: 300 }] } }, ...LK.prev.filter(x => x.uri !== LK.uri)].slice(0, 2); LK.id = n?.id || ''; LK.uri = n?.uri || ''; LK.art = artUrl; LK.qFor = ''; LK.qKey = ''; }
  const box = lookBox(); if (!box) return;
  paintNp(box, n ? { title: n.name, artist: (n.artists || []).map(a => a.name).join(', '), art: artUrl, paused: n.paused, liked: S.liked, shuffle: n.shuffle, radio: !!CFG.ui.radio } : null);
  lookCarousel();
  if (n && LK.qFor !== n.id) { LK.qFor = n.id; lookQueue(); lookLyrics(); if (S.lookId === 'rewind' && LK.rwFor && LK.rwFor !== n.id) setTimeout(rewindPast, 4000); LK.rwFor = n.id; }
  if (!n) { LK.queue = []; paintQueue(box, [], lookPrev(), { img, svg }); paintNp(box, null); }
}
// The queue for the look's Home section: asked for right away (not as a background call, so it
// isn't held back), retried if Spotify doesn't answer, and refreshed every 20 s so songs you add show up.
function lookQueue(attempt = 0) {
  const n = S.now; if (!n || !lookBox()?.querySelector('[data-np-q]')) return;
  LK.qAt = Date.now();
  api('/me/player/queue').then(q => {
    const box = lookBox(); if (!box || S.now?.id !== n.id) return;
    LK.queue = (q?.queue || []).filter(t => t && t.uri !== n.uri);
    lookCarousel();
    const qk = LK.queue.map(t => t.uri).join() + '|' + lookPrev().length;
    if (qk === LK.qKey && box.querySelector('[data-np-q] > *')) return;
    LK.qKey = qk;
    paintQueue(box, LK.queue, lookPrev(), { img, svg, left: (n.duration || 0) - pos() });
    LK.key = ''; lookNp();
  }).catch(() => { if (attempt < 3) setTimeout(() => { if (S.now?.id === n.id) lookQueue(attempt + 1); }, 2500 * (attempt + 1)); });
}
function lookCarousel() {
  const box = lookBox(); if (!box?.querySelector('[data-np-q="carousel"]')) return;
  const n = S.now;
  const prev = lookPrev().map(t => ({ uri: t.uri || 'art:' + t.album.images[0].url, art: t.album.images[0].url }));
  const cur = n ? { uri: n.uri, art: n.album?.image || '', title: n.name } : null;
  const seen = new Set([n?.uri, ...prev.map(p => p.uri)]);
  const nx = [];
  for (const t of LK.queue) { if (nx.length >= 2) break; if (!t?.uri || seen.has(t.uri)) continue; seen.add(t.uri); nx.push({ uri: t.uri, art: img(t.album?.images, 300), title: t.name }); }
  paintCarousel(box, [prev[1] || null, prev[0] || null, cur, nx[0] || null, nx[1] || null], { svg });
}
// The blurred album-art glow behind Nocturne and Spotlight crossfades to the new cover.
// The Liquid Glass, Nocturne, Spotlight and Halo looks show the cover as a soft wash behind the app. Rather than blurring a window-sized
// copy of the cover live (lots of memory and a slow first paint), it uses a 12x12 blurred copy that the
// GPU scales up: it reads the same and costs almost nothing.
const glassOn = () => { const r = document.documentElement; return !r.classList.contains('lite') && ['nocturne', 'spotlight', 'halo', 'glass'].includes(r.dataset.look); };
const WASH = new Map();
// Liquid Glass gets a slightly sharper copy (40x40) so more of the cover's colors show through the glass; the others a 12x12 one.
async function washOf(url, n = 12) {
  const k = n + '|' + url;
  if (WASH.has(k)) return WASH.get(k);
  let out = '';
  try {
    let src;
    if (window.amplite?.imageData) { const im = new Image(); im.src = await window.amplite.imageData(url); await im.decode(); src = im; }
    else src = await createImageBitmap(await (await fetch(url)).blob());
    const c = document.createElement('canvas'); c.width = c.height = n;
    const x = c.getContext('2d'); x.filter = `blur(${n / 12}px) saturate(1.5)`; x.drawImage(src, -n / 6, -n / 6, n * 4 / 3, n * 4 / 3);
    out = c.toDataURL('image/png');
  } catch {}
  if (WASH.size > 40) WASH.delete(WASH.keys().next().value);
  WASH.set(k, out); return out;
}
function npBg(url) {
  let bg = $('#npBg');
  if (!bg) { bg = document.createElement('div'); bg.id = 'npBg'; bg.setAttribute('aria-hidden', 'true'); bg.innerHTML = '<i></i><i></i>'; $('#app').prepend(bg); }
  const glass = !!url && glassOn(), wn = S.lookId === 'glass' ? 40 : 12, key = (glass ? 'w' + wn + ':' : '') + (url || '');
  const [a, b] = bg.children, on = a.classList.contains('on') ? a : b, off = on === a ? b : a;
  if ((on.dataset.u || '') === key) return;
  const swap = img => { if (bg.dataset.want !== key) return; off.dataset.u = key; off.classList.toggle('wash', img.startsWith('data:')); off.style.backgroundImage = img ? `url("${img.replace(/"/g, '%22')}")` : 'none'; off.classList.add('on'); on.classList.remove('on'); if (img && bg.dataset.url && bg.dataset.url !== url && glassOn()) wash(bg, img); bg.dataset.url = url || ''; };
  bg.dataset.want = key;
  if (!url) return swap('');
  if (glass) { const go = () => washOf(url, wn).then(w => swap(w || url)); return void (WASH.has(wn + '|' + url) || !('requestIdleCallback' in window) ? go() : requestIdleCallback(go, { timeout: 400 })); }
  const im = new Image(); im.onload = im.onerror = () => swap(url); im.src = url;
}
// The two songs before this one: from this session, or else from your play history.
function lookPrev() {
  const cur = S.now?.uri, out = LK.prev.filter(x => x.uri !== cur); // after Previous, the song before is the one playing
  for (let i = (HC.items?.length || 0) - 1; i >= 0 && out.length < 2; i--) {
    const r = HC.items[i];
    if (!r?.uri || r.uri === cur || !/\.scdn\.co\//.test(r.image || '') || out.some(x => x.uri === r.uri)) continue;
    out.push({ uri: r.uri, album: { images: [{ url: r.image.replace(/(ab67616d0000)(4851|1e02)/, '$1b273'), width: 640 }] } });
  }
  return out.slice(0, 2);
}
async function lookLyrics() {
  const n = S.now; LK.lines = []; LK.lyrId = n?.id || '';
  if (!n || !lookBox()?.querySelector('[data-np="lyr"]')) return;
  const L = await loadLyrics(n).catch(() => null);
  if (S.now?.id === n.id) LK.lines = L?.synced || [];
}
function lookTick() {
  const box = lookBox(); if (!box) return;
  if (S.now && Date.now() - (LK.qAt || 0) > 20000 && !document.hidden) lookQueue();
  const n = S.now, d = n?.duration || 0, p = pos();
  let line = '', next = ''; const lp = lyrPos();
  if (LK.lines.length && LK.lyrId === n?.id) { let i = LK.lines.length - 1; while (i >= 0 && LK.lines[i].t > lp + LYR_LEAD) i--; line = LK.lines[i]?.text || (i >= 0 ? '♪' : ''); next = LK.lines[i + 1]?.text || ''; }
  const l1 = box.querySelector('.lk-l1'), was = l1?.textContent;
  paintTick(box, { p, d, line, next });
  if (l1 && LK.lines.length) {
    const i = LK.lines.findLastIndex(l => l.t <= lp + LYR_LEAD), l = LK.lines[i];
    if (line && line !== was) rollIn([l1, box.querySelector('.lk-l2')]);
    if (LK.lyrAt !== i) { LK.lyrAt = i; sing('look'); } // the same words can be sung twice in a row
    sing('look', l?.text ? l1 : null, l && wordTimes(LK.lines, i, d), l ? lp - l.t : 0, n?.paused);
  }
  const ck = box.querySelector('[data-rw="clock"]'); if (ck) { const v = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); if (ck.textContent !== v) ck.textContent = v; }
}
// Rewind: when a song finishes it joins today's timeline without redrawing the whole section.
async function rewindPast() {
  const box = lookBox(), row = box?.querySelector('[data-rw="past"]'); if (!row || S.lookId !== 'rewind') return;
  const items = await histItems().catch(() => []);
  const tmp = document.createElement('div');
  tmp.innerHTML = homeHero('rewind', { esc, svg, greet: '', first: '', st: lookStats([]), day: dayInfo(items) });
  const fresh = tmp.querySelector('[data-rw="past"]'); if (fresh && fresh.innerHTML !== row.innerHTML) row.innerHTML = fresh.innerHTML;
}
async function lookHome(alive) {
  const box = $('#hLook'); if (!box) return;
  if (!S.lookId || S.lookId === 'stock') { box.innerHTML = ''; return; }
  const [items, rp] = await Promise.all([histItems().catch(() => []), api('/me/player/recently-played', { query: { limit: 50 }, bg: true }).catch(() => null)]);
  if (!alive() || !$('#hLook')) return;
  const seen = new Set(), albums = [];
  for (const it of rp?.items || []) { const a = it.track?.album; if (a?.id && !seen.has(a.id)) { seen.add(a.id); albums.push({ id: a.id, name: a.name, artist: (a.artists || []).map(x => x.name).join(', '), image: img(a.images, 300) }); } }
  const h = new Date().getHours();
  const greet = h < 5 ? 'Up late' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  const wall = S.lookId === 'wall' ? wallAlbums(items, albums) : null;
  LK.wall = wall || [];
  $('#hLook').innerHTML = homeHero(S.lookId, { esc, svg, greet, first: S.me?.display_name?.split(' ')[0] || '', st: lookStats(items), albums, playlists: (S.playlists || []).filter(Boolean), me: S.me?.id,
    wall, day: S.lookId === 'rewind' ? dayInfo(items) : null });
  LK.qFor = ''; LK.qKey = ''; lookNp(true); lookTick();
}
function lookAction(e) {
  const b = e.target.closest('[data-lk]'); if (!b) return;
  const a = b.dataset.lk;
  if (a === 'play') togglePlay(); else if (a === 'next') next(); else if (a === 'prev') prev();
  else if (a === 'shuffle') toggleShuffle(); else if (a === 'like') toggleLike();
  else if (a === 'radio') { setK('ui.radio', !CFG.ui.radio); lookNp(true); toast(CFG.ui.radio ? 'Keep the music going: on' : 'Keep the music going: off'); }
  else if (a === 'lyrics') openDrawer('lyrics'); else if (a === 'queue') openDrawer('queue'); else if (a === 'full') openFull();
  else if (a === 'wrapped') openWrapped();
  else if (a === 'wallshuffle') { const w = (LK.wall || []).filter(x => x.id); if (!w.length) return toast('Play some albums first.'); const pick = w[Math.floor(Math.random() * Math.min(w.length, 60))]; playContext('spotify:album:' + pick.id); toast(`Pulled “${pick.name}” off the wall`); }
  else if (['stats', 'discover', 'releases', 'timeline'].includes(a)) navigate(a, '');
  else if ((a === 'album' || a === 'playlist') && b.dataset.id) navigate(a, b.dataset.id);
  else if (a === 'artist' && b.dataset.id) navigate('artist', b.dataset.id);
  else if (a === 'search' || (a === 'artist' && !b.dataset.id)) { $('#searchInput').value = b.dataset.q || ''; SR.kind = 'all'; navigate('search'); }
  else if (a === 'qplay') { const i = LK.queue.findIndex(t => t.uri === b.dataset.uri); if (i >= 0) playUris(LK.queue.slice(i).map(t => t.uri)); }
  else if (a === 'song') {
    if (b.dataset.uri) playUris([b.dataset.uri]);
    else { const [ar, ...t] = (b.dataset.q || '').split(' '); resolveRec(ar, t.join(' ')).then(r => r?.uri ? playUris([r.uri]) : toast('Couldn’t find that song on Spotify.')); }
  }
}
function themeToShell() {
  if (!IS_APP) return;
  window.amplite.setTheme({ bg: themeColor('bg'), text: themeColor('text') });
}
// "From album art": a dark theme tinted by the cover's main color, with its most vivid color as the
// accent. It glides to the new colors when the song changes (see @property in styles.css).
// The cover's main hue and its most vivid color (used by the album-art theme and the amp's album-art skin).
const COVERC = new Map();
async function coverColors(url) {
  if (COVERC.has(url)) return COVERC.get(url);
  const data = await window.amplite.imageData(url); if (!data) throw new Error('no image');
  const im = new Image(); im.src = data; await im.decode();
  const c = document.createElement('canvas'); c.width = c.height = 24; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, 24, 24);
  const d = x.getImageData(0, 0, 24, 24).data, bins = new Map();
  for (let i = 0; i < d.length; i += 4) {
    const [h, s, l] = hex2hsl(rgbHex(d[i], d[i + 1], d[i + 2])), b = Math.round(h / 20) % 18;
    const e = bins.get(b) || { n: 0, h: 0, s: 0, vivid: 0, vh: 0, vs: 0, vl: 0 };
    const w = (s / 100) * (1 - Math.abs(l - 50) / 60);
    e.n += 0.2 + w; e.h += h; e.s += s;
    if (w > e.vivid) { e.vivid = w; e.vh = h; e.vs = s; e.vl = l; }
    bins.set(b, e);
  }
  const main = [...bins.values()].sort((a, b) => b.n - a.n)[0];
  const pop = [...bins.values()].sort((a, b) => b.vivid * Math.sqrt(b.n) - a.vivid * Math.sqrt(a.n))[0] || main;
  const hue = main.vh || main.h / main.n, sat = Math.min(60, (main.vs || 30));
  const accent = pop.vivid > 0.12 ? hsl2hex(pop.vh, Math.max(55, pop.vs), Math.max(58, Math.min(70, pop.vl + 15))) : hsl2hex(hue, 45, 68);
  const out = { hue, sat, accent, accentHue: pop.vivid > 0.12 ? pop.vh : hue };
  if (COVERC.size > 50) COVERC.delete(COVERC.keys().next().value);
  COVERC.set(url, out); return out;
}
async function artTheme() {
  if (S.themeId !== 'art') return;
  const url = S.now?.album?.image; if (!url || !IS_APP) return;
  if (url === ARTT.key) return;
  ARTT.key = url;
  try {
    const { hue, sat, accent } = await coverColors(url); if (ARTT.key !== url || S.themeId !== 'art') return;
    const bg = hsl2hex(hue, sat * 0.55, 7), text = hsl2hex(hue, 15, 94);
    ARTT.vars = deriveTheme({ bg, text, accent, panel: hsl2hex(hue, sat * 0.5, 10), elev: hsl2hex(hue, sat * 0.45, 14), hover: hsl2hex(hue, sat * 0.42, 19), border: hsl2hex(hue, sat * 0.4, 18), muted: hsl2hex(hue, 14, 64) });
    if (S.themeId !== 'art') return;
    document.documentElement.classList.add('theme-glide');
    setThemeStyle(themeCss(ARTT.vars));
    S.vizGrad = null; applyAccent(); themeToShell();
  } catch { ARTT.key = ''; }
}
// Mini amp "Album art" skin: the amp's frame, display and visualizer take the cover's colors.
async function ampArt() {
  if (CFG.amp.skin !== 'art' || !IS_APP) return;
  const url = S.now?.album?.image; if (!url || url === S.ampArtKey) return;
  S.ampArtKey = url;
  try {
    const { hue, sat, accent, accentHue } = await coverColors(url); if (S.ampArtKey !== url) return;
    S.ampArt = { frame: hsl2hex(hue, sat * 0.45, 15), frameHi: hsl2hex(hue, sat * 0.45, 30), lcd: hsl2hex(hue, sat * 0.6, 5), text: accent, lo: accent,
      mid: hsl2hex((accentHue + 35) % 360, 75, 62), hi: hsl2hex((accentHue + 70) % 360, 85, 72), btn: hsl2hex(hue, 18, 86), label: hsl2hex(hue, 16, 62) };
    applyAmp();
  } catch { S.ampArtKey = ''; }
}
// Day and night themes: switch at the times you set. Picking a theme by hand sticks until the next switch.
function autoTheme() {
  const a = CFG.ui.themeAuto; clearTimeout(S.autoThemeT);
  if (!a?.on) { S.autoLast = null; return; }
  const mins = s => { const [h, m] = String(s || '').split(':').map(Number); return (h || 0) * 60 + (m || 0); };
  const d = new Date(), now = d.getHours() * 60 + d.getMinutes(), day = mins(a.dayAt || '07:00'), night = mins(a.nightAt || '19:00');
  const isDay = day < night ? now >= day && now < night : now >= day || now < night;
  const want = isDay ? a.day : a.night;
  if (want && want !== S.autoLast) { S.autoLast = want; if (want !== S.themeId) applyTheme(want); }
  S.autoThemeT = setTimeout(autoTheme, 60000 - d.getSeconds() * 1000 + 200);
}
function themeOpt([id, name]) {
  const c = customThemes().find(t => t.id === id), v = c ? deriveTheme(c.vars) : null;
  const sw = id === 'art' ? '<span class="sw sw-art"><i></i><i></i><i></i></span>'
    : v ? `<span class="sw"><i style="background:${v.panel};border-color:${v.border}"></i><i style="background:${v.accent}"></i><i style="background:${v['viz-mid']}"></i></span>`
    : '<span class="sw"><i></i><i></i><i></i></span>';
  return `<button class="theme-opt${c ? ' mine' : ''}" data-theme="${esc(id)}" ${v ? `style="background:${v.bg};color:${v.text};border-color:${v.border}"` : ''}>${sw}${esc(name)}${c ? `<span class="theme-edit" data-theme-edit="${esc(id)}" title="Edit">${svg('edit')}</span>` : ''}</button>`;
}
function renderThemes() {
  const html = allThemes().map(themeOpt).join('')
    + `<button class="theme-opt theme-new" data-theme-new>${svg('plus')}New theme</button><button class="theme-opt theme-new" data-theme-import>${svg('listadd')}Import…</button>`;
  $('#themeList').innerHTML = html;
  if ($('#setThemes')) $('#setThemes').innerHTML = html;
  renderLooks();
  applyTheme(S.themeId || store.get('theme', 'midnight'), { save: false });
}
async function themeMaker(id) {
  $('#themePanel').classList.add('hidden');
  const m = await import('./thememaker.js');
  m.openThemeMaker({ store, esc, svg, toast, deriveTheme, themeCss, setThemeStyle, applyTheme, renderThemes, customThemes, FONTS, THEME_KEYS, current: () => S.themeId, saveText: IS_APP ? window.amplite.saveText : null }, id);
}
function themeClick(e, after = () => {}) {
  const ed = e.target.closest('[data-theme-edit]'); if (ed) { e.stopPropagation(); themeMaker(ed.dataset.themeEdit); return true; }
  if (e.target.closest('[data-theme-new]')) { themeMaker(null); return true; }
  if (e.target.closest('[data-theme-import]')) { import('./thememaker.js').then(m => m.importTheme({ store, toast, applyTheme, renderThemes, THEME_KEYS })); return true; }
  const b = e.target.closest('.theme-opt[data-theme]'); if (b) { wipe(e, () => { const h = S.lookId && S.lookId !== 'stock' ? applyLook('stock') : null; applyTheme(b.dataset.theme); after(); return h; }); return true; }
  return false;
}

/* ---------------- Mini Amp ---------------- */
const ampEl = $('#amp');
const A = {
  time: $('#ampTime', ampEl), state: $('#ampState', ampEl), marq: $('#ampMarq', ampEl), viz: $('#ampViz', ampEl),
  seek: $('#ampSeek', ampEl), dur: $('#ampDur', ampEl), vol: $('#ampVol', ampEl), dev: $('#ampDev', ampEl), art: $('#ampArt', ampEl),
  shuf: $('[data-amp="shuffle"]', ampEl), rep: $('[data-amp="repeat"]', ampEl), eqBtn: $('[data-amp="eq"]', ampEl), eq: $('#ampEq', ampEl), plBtn: $('[data-amp="pl"]', ampEl), pl: $('#ampPl', ampEl), plList: $('#ampPlList', ampEl), plSrc: $('#ampPlSrc', ampEl),
};
const ampOpen = () => !!S.ampWin || S.ampMode === 'inline';

function openInline() {
  S.ampMode = 'inline';
  $('#app').classList.add('hidden');
  $('#ampHost').classList.remove('hidden');
  ampDock(ampEl);
}
function closeInline() {
  if (S.ampMode !== 'inline') return;
  S.ampMode = null;
  $('#ampHost').classList.add('hidden');
  $('#app').classList.remove('hidden');
}
function onAmpWinClosed() {
  if (!S.ampWin) return;
  $('#ampHost').prepend(ampEl);
  S.ampWin = null; S.vizGrad = null;
  if (IS_APP) window.amplite.setMainVisible(true);
  startViz();
}
async function openPip() {
  let w;
  if (IS_APP) {
    // Desktop app: a frameless, always-on-top window (see main.js).
    w = window.open('', 'amp');
    if (!w) throw new Error('Mini amp window was blocked');
  } else {
    w = await window.documentPictureInPicture.requestWindow({ width: 300, height: 140 });
  }
  closeInline();
  for (const ss of document.styleSheets) {
    try {
      const st = w.document.createElement('style');
      st.textContent = [...ss.cssRules].map(r => r.cssText).join('\n');
      w.document.head.append(st);
    } catch {
      if (ss.href) { const l = w.document.createElement('link'); l.rel = 'stylesheet'; l.href = ss.href; w.document.head.append(l); }
    }
  }
  w.document.documentElement.dataset.theme = document.documentElement.dataset.theme;
  if (document.documentElement.dataset.look) w.document.documentElement.dataset.look = document.documentElement.dataset.look;
  if (IS_APP) w.document.documentElement.classList.add('is-app');
  S.ampWin = w; applyAccent(); S.ampWin = null;
  w.document.title = 'Amplite';
  w.document.body.classList.add('pip-body');
  w.document.body.append(ampEl);
  w.document.addEventListener('keydown', onKey);
  S.ampWin = w; S.vizGrad = null;
  w.addEventListener('pagehide', onAmpWinClosed);
  if (IS_APP) {
    // Fit the window to the amp, then tuck the main window away.
    await fitAmp(true);
    window.amplite.setMainVisible(false);
  }
  ampDock(ampEl);
  startViz();
}
// A closed popup doesn't always fire pagehide, so double-check.
setInterval(() => { if (S.ampWin?.closed) onAmpWinClosed(); }, 500);

async function toggleAmp() {
  closeSettings();
  setTimeout(syncLyricsForTrack, 800);
  if (S.ampWin) return S.ampWin.close();
  if (S.ampMode === 'inline') return closeInline();
  if (IS_APP || 'documentPictureInPicture' in window) {
    try { return await openPip(); } catch (e) { console.warn('Pop-out failed, using in-page mini player', e); }
  }
  openInline();
}
function ampPopToggle() {
  if (IS_APP) return ampClose(); // in the app, this button returns to the full window
  if (S.ampWin) { S.ampWin.close(); openInline(); return; }
  if (!('documentPictureInPicture' in window)) return toast('Always-on-top pop-out needs Chrome or Edge.');
  openPip().catch(() => toast('Couldn’t open the pop-out window.'));
}
function ampClose() { if (S.ampWin) S.ampWin.close(); closeInline(); }

/* ---- skins + customisation ---- */
const SKINS = {
  theme:   { name: 'Match theme' },
  art:     { name: 'Album art' },
  classic: { name: 'Classic',   frame: '#2c2c38', frameHi: '#55556a', lcd: '#000000', text: '#00e800', lo: '#00c000', mid: '#e8e800', hi: '#ff2a00', btn: '#d8d8e0', label: '#9a9aa8' },
  amber:   { name: 'Amber',     frame: '#2a2118', frameHi: '#4a3a28', lcd: '#0d0802', text: '#ffb000', lo: '#ff8c00', mid: '#ffb000', hi: '#ffe08a', btn: '#f3dcb5', label: '#a8906c' },
  ice:     { name: 'Ice',       frame: '#1b2633', frameHi: '#344a60', lcd: '#03101a', text: '#7fd8ff', lo: '#3aa8ff', mid: '#7fd8ff', hi: '#e0f7ff', btn: '#d8ecff', label: '#7f9bb3' },
  synth:   { name: 'Synthwave', frame: '#1d1030', frameHi: '#3a2160', lcd: '#0b0414', text: '#ff5ec4', lo: '#7b5cff', mid: '#ff5ec4', hi: '#ffd166', btn: '#f1dcff', label: '#a58cc8' },
  matrix:  { name: 'Matrix',    frame: '#0f1a0f', frameHi: '#1f331f', lcd: '#000800', text: '#39ff14', lo: '#0f9d0f', mid: '#39ff14', hi: '#caffbf', btn: '#c8f5c8', label: '#6f9a6f' },
  blood:   { name: 'Crimson',   frame: '#221012', frameHi: '#46202a', lcd: '#0c0203', text: '#ff4d5e', lo: '#a3122a', mid: '#ff4d5e', hi: '#ffc2c8', btn: '#f6d6da', label: '#a8767c' },
  mono:    { name: 'Mono',      frame: '#e6e6e6', frameHi: '#ffffff', lcd: '#1a1a1a', text: '#f2f2f2', lo: '#8a8a8a', mid: '#cfcfcf', hi: '#ffffff', btn: '#1a1a1a', label: '#6a6a6a' },
  custom:  { name: 'Custom' },
};
const AMP_VARS = { frame: '--amp-frame-x', frameHi: '--amp-frame-hi-x', lcd: '--a-lcd', text: '--a-text', lo: '--a-lo', mid: '--a-mid', hi: '--a-hi', btn: '--a-btn', label: '--a-label' };
const WIDTHS = { compact: 260, normal: 300, wide: 360, xl: 430 };
const RADII = { square: '0px', soft: '6px', round: '14px' };
const BAR_W = 5;

function applyAmp() {
  const c = CFG.amp, st = ampEl.style;
  if (c.skin === 'art' && !S.ampArt) ampArt();
  const colors = c.skin === 'custom' ? c.colors : c.skin === 'art' ? S.ampArt || {} : SKINS[c.skin] || {};
  for (const [k, v] of Object.entries(AMP_VARS)) {
    if (c.skin !== 'theme' && colors[k]) st.setProperty(v, colors[k]); else st.removeProperty(v);
  }
  st.setProperty('--a-zoom', c.scale);
  st.setProperty('--a-w', (WIDTHS[c.width] || 300) + 'px');
  st.setProperty('--a-radius', RADII[c.corners] || '6px');
  const cls = {
    'show-art': c.art, 'no-title': !c.title, 'no-marquee': !c.marquee, 'no-meta': !c.meta, 'no-vol': !c.vol,
    'no-seek': !c.seek, 'no-controls': !c.controls, 'no-toggles': !c.toggles, 'viz-off': c.viz === 'off',
    'f-sans': c.font === 'sans', 'no-glow': !c.glow, 'skin-theme': c.skin === 'theme',
  };
  for (const [k, v] of Object.entries(cls)) ampEl.classList.toggle(k, !!v);
  // Visualiser canvas sized to the bar count.
  const n = Math.max(6, Math.min(40, c.bars | 0));
  if (V.h.length !== n) { V.h = new Float32Array(n); V.pk = new Float32Array(n); V.tg = new Float32Array(n); }
  A.viz.width = n * BAR_W - 1; A.viz.style.width = A.viz.width + 'px';
  S.ampRemain = c.time === 'remaining';
  A.eq.classList.toggle('hidden', !c.eqOpen || !IS_APP);
  A.pl.classList.toggle('hidden', !c.plOpen);
  A.plBtn?.classList.toggle('on', !!c.plOpen);
  if (c.plOpen) renderAmpPl();
  syncEq();
  S.vizGrad = null; V.text = ''; V.idle = false;
  fitAmp();
}
// Resize the pop-out window to the amp and apply window options.
async function fitAmp(useCorner = false) {
  if (!S.ampWin || !IS_APP) return;
  await new Promise(r => S.ampWin.requestAnimationFrame(r));
  const r = ampEl.getBoundingClientRect(), z = CFG.amp.scale || 1;
  // getBoundingClientRect may or may not include CSS zoom depending on the engine; measure both ways.
  const w = Math.ceil(r.width * (r.width < ampEl.offsetWidth * z - 2 ? z : 1));
  const h = Math.ceil(r.height * (r.height < ampEl.offsetHeight * z - 2 ? z : 1));
  try { S.ampWin.resizeTo(w, h); } catch {}
  // Corner placement only when the amp opens or the corner setting changes; after other changes
  // (e.g. the EQ panel making it taller) just keep it fully on screen where the user put it.
  window.amplite.ampWindow({ opacity: CFG.amp.opacity / 100, onTop: CFG.amp.onTop, snap: CFG.amp.snap, corner: useCorner && CFG.amp.corner !== 'none' ? CFG.amp.corner : null, clamp: true });
}

// The Mini Amp's bars and the full-screen visuals follow the real sound when Amplite's own player is playing
// (beat.js). Playing anywhere else there's no sound to read, so the bars make up their own movement.
const beatLate = () => +CFG.ui.lyrLate || 0, ampBeat = BEAT.makeReader(beatLate);
let beatOn = false, beatT = 0;
function wantBeat() {
  const seen = (FS.open && !mainHidden() && CFG.ui.fsViz !== 'off') || (CFG.amp.viz !== 'off' && vizWanted());
  const on = IS_APP && onEngineDev() && !S.now.paused && seen;
  if (on) { clearTimeout(beatT); beatT = 0; if (!beatOn) { beatOn = true; window.amplite.engineBeat(true); } }
  else if (beatOn && !beatT) beatT = setTimeout(() => { beatT = 0; beatOn = false; BEAT.forget(); window.amplite.engineBeat(false); }, 2500);
}
const V = { h: new Float32Array(19), pk: new Float32Array(19), tg: new Float32Array(19), lastT: 0, lastTxt: 0, lastMarq: 0, lastFrame: 0, off: 0, text: '', idle: false };
let vizId = 0, vizRunning = false;
const vizWanted = () => ampOpen() || (S.ampPreview && !mainHidden());
function startViz() {
  if (!vizWanted()) return;
  const id = ++vizId; vizRunning = true;
  const win = S.ampWin || window;
  let lastFrame = performance.now();
  V.lastFrame = V.lastTxt = V.lastMarq = V.lastT = 0; // fresh timers for the new loop
  const step = () => {
    if (id !== vizId) return;
    if (!vizWanted()) { vizRunning = false; return; } // stop the loop entirely when nobody's looking
    lastFrame = performance.now();
    drawAmp();
    // Paused with the bars settled: nothing moves but the scrolling title, so tick 4x/s instead of 60.
    if (V.idle && !(S.now && !S.now.paused)) setTimeout(() => win.requestAnimationFrame(step), 250);
    else win.requestAnimationFrame(step);
  };
  win.requestAnimationFrame(step);
  // Safety net: if the window stops getting animation frames (Windows sometimes thinks it's covered),
  // keep the clock, title and visualizer moving with a plain timer.
  const guard = setInterval(() => {
    if (id !== vizId || !vizWanted()) { clearInterval(guard); return; }
    if (performance.now() - lastFrame > 400) drawAmp();
  }, 100);
}
const SCROLL_MS = { slow: 380, normal: 220, fast: 110 };
// The visualizer canvas. Drawn on the CPU (willReadFrequently): for a canvas this small that's cheaper
// than the GPU, and it can't be wiped out by a GPU reset (sleep / wake, driver update, moving the amp
// between windows), which used to leave a white box with a broken-image icon. If the context is lost
// anyway, the canvas is swapped for a fresh one.
function vizCtx() {
  if (A.vizCtx && A.vizCtxFor === A.viz && !A.vizCtx.isContextLost?.()) return A.vizCtx;
  if (A.vizCtx && A.vizCtxFor === A.viz) {
    const fresh = A.viz.ownerDocument.createElement('canvas');
    fresh.id = A.viz.id; fresh.className = A.viz.className; fresh.width = A.viz.width; fresh.style.cssText = A.viz.style.cssText; fresh.height = A.viz.height;
    A.viz.replaceWith(fresh); A.viz = fresh;
  }
  A.vizCtx = A.viz.getContext('2d', { willReadFrequently: true, alpha: true });
  A.vizCtxFor = A.viz;
  return A.vizCtx;
}
function drawAmp() {
  // One clock for everything. The amp window has its own clock that starts when it opens, so mixing
  // its frame timestamps with the main window's time froze the display (it looked "in the past").
  const t = performance.now();
  const c = CFG.amp;
  if (t - V.lastFrame < 1000 / (c.fps || 30) - 2) return;
  V.lastFrame = t;
  const n = S.now, playing = n && !n.paused;
  if (t - V.lastTxt > 200) {
    V.lastTxt = t;
    const p = pos(), d = n?.duration || 0;
    setText(A.time, S.ampRemain && d ? '-' + fmt(d - p, true) : fmt(p, true));
    setText(A.state, !n ? '■' : n.paused ? '❚❚' : '▶');
    if (!S.ampSeeking) setRange(A.seek, d ? p / d : 0);
    setText(A.dur, fmt(d));
  }
  if (c.marquee) {
    const txt = c.lyricLine && S.lyricLine ? '♪ ' + S.lyricLine : n ? `${n.artists.map(a => a.name).join(', ')} - ${n.name}` : 'AMPLITE  ·  PICK A SONG TO START';
    // A new song: type its title onto the screen first, with a blinking cursor, then scroll as usual.
    if (txt !== V.typed) { const song = !!n && !(c.lyricLine && S.lyricLine); V.typeAt = song && V.typed != null && !calm(ampEl) ? t : 0; V.typed = txt; }
    const k = V.typeAt ? Math.floor((t - V.typeAt) / 45) : Infinity;
    if (k < txt.length + 8) { setText(A.marq, txt.slice(0, Math.min(k, txt.length)) + ((t / 260 | 0) % 2 ? '_' : ' ')); V.text = ''; V.lastMarq = t; }
    else if (c.scroll === 'static') { if (txt !== V.text) { V.text = txt; setText(A.marq, txt); } }
    else if (t - V.lastMarq > (SCROLL_MS[c.scroll] || 220)) {
      V.lastMarq = t;
      const full = txt + '        ';
      if (full !== V.text) { V.text = full; V.off = 0; } else V.off = (V.off + 1) % full.length;
      setText(A.marq, full.slice(V.off) + full.slice(0, V.off));
    }
  }
  if (c.viz === 'off') { V.idle = !playing; return; }
  const N = V.h.length;
  // Nothing moving and nothing to decay: skip the canvas work.
  if (!playing && V.idle) return;
  const x = vizCtx(), cv = A.viz, W = cv.width, H = cv.height; if (!x) return;
  if (!S.vizGrad) {
    const cs = ampEl.ownerDocument.defaultView.getComputedStyle(ampEl), g = x.createLinearGradient(0, H, 0, 0);
    g.addColorStop(0, cs.getPropertyValue('--a-lo').trim() || '#0c0');
    g.addColorStop(0.6, cs.getPropertyValue('--a-mid').trim() || '#ee0');
    g.addColorStop(1, cs.getPropertyValue('--a-hi').trim() || '#f20');
    S.vizGrad = g; S.vizPeak = cs.getPropertyValue('--a-text').trim() || '#fff';
  }
  const real = playing ? ampBeat(t) : null;
  if (real) for (let i = 0; i < N; i++) { const q = i * (BEAT.BANDS - 1) / Math.max(1, N - 1), a = Math.floor(q); V.h[i] = real.v[a] + ((real.v[a + 1] ?? real.v[a]) - real.v[a]) * (q - a); } // already smoothed
  else if (playing && t - V.lastT > 70) {
    V.lastT = t;
    const s = t / 1000, beat = Math.pow(Math.max(0, Math.sin(s * Math.PI * 4.1)), 6);
    for (let i = 0; i < N; i++) {
      const f = i / N;
      V.tg[i] = Math.min(1, Math.max(0.04, 0.55 - 0.35 * f + (Math.random() - 0.4) * 0.45 * (1 - f * 0.4) + beat * (0.45 - 0.35 * f) + 0.12 * Math.sin(s * 3 + i)));
    }
  }
  let energy = 0;
  for (let i = 0; i < N; i++) {
    if (!real) V.h[i] += playing ? (V.tg[i] - V.h[i]) * 0.3 : -V.h[i] * 0.12;
    V.pk[i] = V.h[i] > V.pk[i] ? V.h[i] : Math.max(0, V.pk[i] - 0.008);
    energy += V.h[i] + V.pk[i];
  }
  V.idle = !playing && energy < 0.01;
  x.clearRect(0, 0, W, H);
  if (c.viz === 'scope') {
    x.strokeStyle = S.vizGrad; x.lineWidth = 1.5; x.beginPath();
    const ph = t / 180;
    for (let px = 0; px <= W; px += 2) {
      const i = Math.min(N - 1, Math.floor(px / W * N)), a = V.h[i] * H * 0.45;
      const y = H / 2 + Math.sin(px / 4 + ph) * a * Math.cos(px / 17 - ph / 3);
      px ? x.lineTo(px, y) : x.moveTo(px, y);
    }
    x.stroke();
    return;
  }
  for (let i = 0; i < N; i++) {
    const bh = Math.round(V.h[i] * H), px = i * BAR_W;
    if (c.viz !== 'peaks') {
      x.fillStyle = S.vizGrad;
      if (c.viz === 'solid') x.fillRect(px, H - bh, BAR_W - 1, bh);
      else if (c.viz === 'mirror') { const hh = Math.round(bh / 2); for (let y = 0; y < hh; y += 2) { x.fillRect(px, H / 2 - 1 - y, BAR_W - 1, 1); x.fillRect(px, H / 2 + y, BAR_W - 1, 1); } }
      else for (let y = H - 1; y >= H - bh; y -= 2) x.fillRect(px, y, BAR_W - 1, 1);
    }
    if (c.viz !== 'mirror' && V.pk[i] > 0.02) { x.fillStyle = S.vizPeak; x.fillRect(px, H - 1 - Math.round(V.pk[i] * (H - 1)), BAR_W - 1, c.viz === 'peaks' ? 2 : 1); }
  }
}

/* ---------------- events ---------------- */
// Quick search (Ctrl+K): loaded the first time it's used.
let QUICK = null;
async function openQuick() {
  if (S.ampWin || !S.me) return;
  if (QUICK?.close()) return;
  closeSettings();
  if (overlayOpen()) return;
  QUICK ||= await import('./quick.js');
  if (!QUICK.isOpen()) QUICK.open({ S, store, esc, svg, img, searchApi, playUris, playContext, addToQueue, navigate, commands: quickCommands });
}
function quickCommands() {
  const page = (title, name, icon, also) => ({ title, sub: 'Page', icon, page: true, act: 'Open', also, run: () => navigate(name) });
  const cmd = (title, icon, run, also, sub = 'Command') => ({ title, sub, icon, act: 'Do it', also, run });
  const set = (title, tab, also) => cmd(title, 'gear', () => openSettings(tab), ['settings', ...also], 'Settings');
  const now = !!S.now;
  return [
    page('Home', 'home', 'home'), page('Liked Songs', 'liked', 'heart', ['saved', 'favorites']), page('Playlists', 'playlists', 'playlists'), page('Library', 'library', 'library', ['albums', 'following']),
    page('New releases', 'releases', 'bell'), page('Discover Mix', 'discover', 'sparkle'), page('Stats', 'stats', 'chart', ['history', 'top artists']), page('Timeline', 'timeline', 'clock'), page('History', 'history', 'history', ['song history', 'played', 'recently played']), page('Concerts', 'concerts', 'ticket', ['shows', 'gigs', 'tickets']), page('Setlists', 'setlists', 'setlist', ['setlist', 'setlist.fm', 'concert playlist', 'live']), page('Album backlog', 'backlog', 'backlog', ['backlog', 'to listen', 'unfinished albums', 'albums to hear']), page('Top rated', 'rated', 'star', ['ratings', 'stars']), page('Friends', 'friends', 'user'),
    ...(IS_APP ? [cmd('Smart playlists', 'wand', () => openSmartPl(), ['rules', 'auto playlist']), cmd('Import a playlist', 'import', () => openImportPl(), ['youtube', 'apple music']),
      cmd('Listen together', 'together', () => openTogether(), ['friend', 'share', 'party']), cmd(CFG.ui.private ? 'Turn off private listening' : 'Private listening', 'eyeoff', () => setK('ui.private', !CFG.ui.private), ['incognito', 'private session'])] : []), page('Search', 'search', 'search'),
    ...(now ? [cmd(S.now.paused ? 'Play' : 'Pause', S.now.paused ? 'play' : 'pause', togglePlay), cmd('Next song', 'next', next, ['skip']), cmd('Previous song', 'prev', prev, ['back']),
      ...(S.lists[0] && $('#listSort') ? [cmd('Go to the playing song', 'target', jumpToPlaying, ['jump', 'current song'])] : []),
      cmd('Full screen', 'expand', openFull)] : []),
    cmd('Lyrics', 'mic', () => D.tab !== 'lyrics' && openDrawer('lyrics')), cmd('Queue', 'queue', () => D.tab !== 'queue' && openDrawer('queue')), cmd('Mini amp', 'amp', toggleAmp),
    ...[15, 30, 60].map(m => cmd(`Sleep in ${m === 60 ? '1 hour' : m + ' minutes'}`, 'moon', () => setSleep(m), ['timer', 'sleep timer'])),
    ...(now ? [cmd('Sleep at the end of this song', 'moon', () => setSleep('song'), ['timer', 'end of song'])] : []),
    ...(SLEEP?.on ? [cmd('Turn off the sleep timer', 'moon', () => setSleep('off'), ['timer', 'sleep'])] : []),
    set('Settings', 'general', ['options', 'preferences']), set('Mini amp settings', 'amp', ['skins']), set('Audio settings', 'audio', ['equalizer', 'eq', 'quality']), set('Connections', 'connect', ['last.fm', 'discord', 'phone remote']), set('Backup and restore', 'about', ['export', 'import']), set('Keyboard shortcuts', 'about', ['hotkeys']),
  ];
}

/* ---------------- backup and restore ---------------- */
// backup.js in the main process picks which of these settings go in the file (never sign-ins).
async function saveBackup() {
  const all = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('amplite:')) all[k.slice(8)] = localStorage.getItem(k); }
  delete all.token; delete all.verifier;
  const r = await window.amplite.backup('save', all);
  if (r?.ok) toast(`Backup saved with ${r.plays.toLocaleString()} plays and all your settings.`); else if (!r?.canceled) toast(r?.error || 'Couldn’t save the backup.');
}
async function restoreBackup() {
  const r = await window.amplite.backup('open');
  if (!r?.ok) { if (!r?.canceled) toast(r?.error || 'Couldn’t open that backup.'); return; }
  const m = document.createElement('div'); m.className = 'modal'; m.id = 'restoreBox';
  m.innerHTML = `<div class="modal-card pl-card" role="dialog" aria-modal="true" aria-label="Restore this backup?"><h3>Restore this backup?</h3>
    <p class="muted">Made ${r.at ? esc(new Date(r.at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })) : 'earlier'}${r.version ? ` with Amplite ${esc(r.version)}` : ''}, with ${r.plays.toLocaleString()} plays.</p>
    <p class="muted">Its folders, pins, look and settings replace the ones you have now. Its listening history is added to yours without doubles. You stay signed in, and Amplite reloads.</p>
    <div class="restore-foot"><button class="btn" data-r="no">Cancel</button><button class="btn primary" data-r="yes">Restore</button></div></div>`;
  const close = () => { m.remove(); document.removeEventListener('keydown', key, true); };
  const key = e => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); close(); } };
  document.addEventListener('keydown', key, true);
  m.onclick = async e => {
    const b = e.target.closest('[data-r]'); if (e.target === m || b?.dataset.r === 'no') return close();
    if (!b) return; b.disabled = true;
    const done = await window.amplite.backup('apply');
    if (!done?.ok) { close(); toast(done?.error || 'Couldn’t restore the backup. Nothing was changed.'); return; }
    for (const [k, v] of Object.entries(r.settings)) { try { localStorage.setItem('amplite:' + k, v); } catch {} }
    try { sessionStorage.setItem('restored', String(done.added)); } catch {}
    location.reload();
  };
  document.body.append(m); m.querySelector('[data-r="yes"]').focus();
}

// Settings → Keyboard shortcuts: light up the key you just pressed.
function lightShortcut(e) {
  if ($('#settings')?.classList.contains('hidden') || e.repeat) return;
  const pane = $('.set-pane.active[data-pane="about"]'); if (!pane) return;
  const name = { ' ': 'Space', Escape: 'Esc', ArrowLeft: '← / →', ArrowRight: '← / →' }[e.key] || (e.key.length === 1 ? e.key.toUpperCase() : '');
  if (!name) return;
  const combo = (e.ctrlKey || e.metaKey ? 'Ctrl + ' : '') + name;
  keyLight($$('kbd', pane).find(k => k.textContent.trim() === combo));
}
function onKey(e) {
  lightShortcut(e);
  const tag = e.target?.tagName;
  if (e.altKey && !e.ctrlKey && !e.metaKey && /^Digit[0-5]$/.test(e.code) && S.now?.uri && /^spotify:track:/.test(S.now.uri) && !/INPUT|TEXTAREA|SELECT/.test(tag || '')) {
    e.preventDefault(); const n = +e.code.slice(5); PLUS.rate(S.now, n); toast(n ? `Rated ${'★'.repeat(n)}` : 'Rating cleared'); pop($('#rateBtn')); return;
  }
  if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') { e.preventDefault(); openQuick(); return; }
  if (e.key === 'Escape' && QUICK?.close()) return;
  if (e.key === 'Escape' && plDialogOpen()) { closePlDialog(); return; }
  if (e.key === 'Escape' && AS.open) { closeAddSongs(); return; }
  if ((tag === 'INPUT' && e.target.type !== 'range') || tag === 'TEXTAREA') return;
  const overlay = plDialogOpen() || !$('#settings').classList.contains('hidden');
  if (!overlay && !S.ampWin) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') { if (selectAll()) e.preventDefault(); return; }
    if ((e.key === 'Delete' || e.key === 'Backspace') && SEL.idx.size && S.lists[SEL.li]?.removable && S.pl?.editable) { e.preventDefault(); removeTracks(SEL.li, selTracks()); return; }
    if (e.key === 'Escape' && SEL.idx.size) { clearSel(); return; }
  }
  if (FS.open && (e.key === 'Escape' || (e.key.toLowerCase() === 'f' && !e.ctrlKey && !e.metaKey && !e.altKey))) { e.preventDefault(); closeFull(); return; }
  if (FS.open && e.key.toLowerCase() === 'v' && !e.ctrlKey && !e.metaKey && !e.altKey) { fsWake(); fsNextViz(); return; }
  if (FS.open && e.code !== 'Space' && !e.ctrlKey && !e.metaKey) { fsWake(); return; } // other keys do nothing over the full-screen view
  if (e.key === 'Escape' && !$('#settings').classList.contains('hidden')) { closeSettings(); return; }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') { e.preventDefault(); toggleSidebar(); return; }
  if ((e.ctrlKey || e.metaKey) && e.key === ',') { e.preventDefault(); openSettings(); return; }
  if ((e.ctrlKey || e.metaKey) && /^[1-9]$/.test(e.key) && !S.ampWin) { const p = getPins()[+e.key - 1]; if (p) { e.preventDefault(); openPin(p); } return; }
  if (e.code === 'Space') { e.preventDefault(); togglePlay(); }
  else if ((e.ctrlKey || e.metaKey) && e.key === 'ArrowRight') { e.preventDefault(); next(); }
  else if ((e.ctrlKey || e.metaKey) && e.key === 'ArrowLeft') { e.preventDefault(); prev(); }
  else if (e.key.toLowerCase() === 'm' && !e.ctrlKey && !e.metaKey && !e.altKey) toggleAmp();
  else if (e.key.toLowerCase() === 'q' && !e.ctrlKey && !e.metaKey && !e.altKey && !S.ampWin) openDrawer('queue');
  else if (e.key.toLowerCase() === 'l' && !e.ctrlKey && !e.metaKey && !e.altKey && !S.ampWin) openDrawer('lyrics');
  else if (e.key.toLowerCase() === 'i' && !e.ctrlKey && !e.metaKey && !e.altKey && !S.ampWin) openDrawer('info');
  else if (e.key.toLowerCase() === 'f' && !e.ctrlKey && !e.metaKey && !e.altKey && !S.ampWin) openFull();
  else if (e.key.toLowerCase() === 'j' && !e.ctrlKey && !e.metaKey && !e.altKey && !S.ampWin) jumpToPlaying();
  else if (e.key === '/' && !S.ampWin) { e.preventDefault(); navigate('search'); }
}

function bind() {
  $('#loginBtn').onclick = login;
  bindLoginSetup();
  $('#sideToggle').onclick = toggleSidebar;
  $('#settingsBtn').onclick = e => { e.stopPropagation(); openSettings(); };
  $('#settingsMenuBtn').onclick = e => { e.stopPropagation(); openSettings(); };
  $('#logoutBtn').onclick = logout;
  $('#backBtn').onclick = goBack;
  $('#fwdBtn').onclick = goFwd;
  $('#playBtn').onclick = togglePlay;
  $('#nextBtn').onclick = next;
  $('#prevBtn').onclick = prev;
  $('#shufBtn').onclick = toggleShuffle;
  $('#repBtn').onclick = cycleRepeat;
  $('#likeBtn').onclick = toggleLike;
  $('#ampBtn').onclick = toggleAmp;
  $('#fullBtn').onclick = openFull;
  $('#deviceBtn').onclick = playHere;
  $('#rateBtn').onclick = e => { e.stopPropagation(); if (S.now?.uri) PLUS.rateMenu(e, S.now, $('#rateBtn')); };
  $('#outBtn').onclick = e => { e.stopPropagation(); PLUS.outMenu(e); };
  $('#privMenuBtn').onclick = () => { $('#userMenu').classList.add('hidden'); setK('ui.private', !CFG.ui.private); };
  $('#privPill').onclick = () => setK('ui.private', false);
  $('#togetherMenuBtn').onclick = () => { $('#userMenu').classList.add('hidden'); openTogether(); };
  $('#togetherPill').onclick = () => openTogether();
  $('#sleepBtn').onclick = sleepMenu;
  $('#muteBtn').onclick = () => { setVolume(S.volume > 0 ? 0 : S.lastVol || 0.5); volRing($('#muteBtn'), S.volume); };

  const seekBar = $('#seek');
  seekBar.oninput = () => { S.seeking = true; const f = seekBar.value / seekBar.max; seekBar.style.setProperty('--p', f * 100 + '%'); seekBar.parentElement.style.setProperty('--p', f * 100 + '%'); $('#tCur').textContent = fmt(f * (S.now?.duration || 0)); };
  seekBar.onchange = () => { seek(seekBar.value / seekBar.max * (S.now?.duration || 0)); S.seeking = false; seekBar._v = null; };
  $('#vol').oninput = e => { setVolume(e.target.value / 100); volRing($('#muteBtn'), S.volume); };
  seekBubble($('#seek')?.closest('.wv-wrap'), f => S.now?.duration ? fmt(f * S.now.duration) : '');

  // Theme + user popovers
  $('#themeBtn').onclick = e => { e.stopPropagation(); if (!$('#themePanel').classList.toggle('hidden')) flipIn($$('#lookList .look-opt')); $('#userMenu').classList.add('hidden'); };
  $('#userBtn').onclick = e => { e.stopPropagation(); $('#userMenu').classList.toggle('hidden'); $('#themePanel').classList.add('hidden'); };
  $('#themeList').onclick = themeClick;
  $('#lookList').onclick = lookClick;
  $('#themePanel').addEventListener('click', e => e.stopPropagation());

  // Search
  let st;
  $('#searchInput').addEventListener('input', () => {
    clearTimeout(st);
    if (S.cur?.name !== 'search') SR.kind = 'all';
    st = setTimeout(() => navigate('search', '', S.cur?.name !== 'search'), 300);
  });

  // Delegated clicks for views, cards and links
  document.addEventListener('click', e => {
    $('#themePanel').classList.add('hidden');
    $('#userMenu').classList.add('hidden');
    activate();
    const play = e.target.closest('[data-play]');
    if (play) { e.stopPropagation(); playContext(play.dataset.play); return; }
    if (e.target.closest('[data-hero-play]')) { playHero(); return; }
    if (e.target.closest('[data-pin-toggle]')) { togglePin(S.heroPin); return; }
    if (e.target.closest('[data-jump-now]')) { jumpToPlaying(); return; }
    if (e.target.closest('[data-hero-shuffle]')) { shufflePlay(); return; }
    if (e.target.closest('[data-add-songs]')) { whenListed(openAddSongs); return; }
    if (e.target.closest('[data-pl-more]')) { whenListed(openTopUp); return; }
    if (e.target.closest('[data-recs-refresh]')) { const id = $('#recs')?.dataset.pl; if (id) loadRecs(id); return; }
    const rb = e.target.closest('[data-rec-add], [data-rec-play], [data-rec-queue]');
    if (rb) { recAction(rb); return; }
    if (e.target.closest('[data-edit-pl]')) { whenListed(() => openPlDialog(S.pl)); return; }
    if (e.target.closest('[data-cover-edit]')) { whenListed(openCoverMaker); return; }
    const pt = e.target.closest('[data-pl-tools]'); if (pt) { whenListed(() => playlistTools(e, pt)); return; }
    const rm = e.target.closest('[data-rm]');
    if (e.target.closest('[data-nav-again]')) { LISTS.clear(); navigate(S.cur.name, S.cur.arg, false); return; }
    if (rm) { e.stopPropagation(); removeRow(rm.closest('.trow')); return; }
    const num = e.target.closest('.tnum');
    if (num) { playRow(num.closest('.trow')); return; }
    const open = e.target.closest('[data-open]');
    if (open) { if (/^(album|playlist):/.test(open.dataset.open)) rememberCover(open); const i = open.dataset.open.indexOf(':'); navigate(open.dataset.open.slice(0, i), open.dataset.open.slice(i + 1)); return; }
    const row = e.target.closest('.trow');
    if (row) { selectRow(row, e); return; }
    if (e.target.closest('#view') && !e.target.closest('button, input, select, a, .ctx-menu')) clearSel();
  });
  document.addEventListener('dblclick', e => {
    const row = e.target.closest('.trow');
    if (row && !e.target.closest('a, button')) { getSelection()?.removeAllRanges(); playRow(row); }
    const rr = e.target.closest('.rec-row');
    if (rr && !e.target.closest('a, button')) { getSelection()?.removeAllRanges(); const t = REC.byPl.get($('#recs')?.dataset.pl)?.picks[+rr.dataset.rec]; if (t) playUris([t.uri], 0); }
  });
  document.addEventListener('keydown', onKey);
  // Mouse side buttons (and Alt+Left/Right): Back closes an open overlay first, then goes back a page.
  ['mousedown', 'mouseup', 'auxclick'].forEach(t => window.addEventListener(t, mouseNav, true));
  if (IS_APP) window.amplite.onNavCmd?.(d => navFrom('cmd', d));
  document.addEventListener('keydown', e => { if (e.altKey && !e.ctrlKey && !e.shiftKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !/INPUT|TEXTAREA/.test(e.target?.tagName || '')) { e.preventDefault(); navCmd(e.key === 'ArrowLeft' ? 'back' : 'forward'); } });

  // Mini Amp controls
  ampEl.addEventListener('click', e => {
    const b = e.target.closest('[data-amp]'); if (!b) return;
    activate();
    ({
      prev, next, stop, shuffle: toggleShuffle, repeat: cycleRepeat, like: toggleLike,
      play: () => (S.now && !S.now.paused ? seek(0) : resume()),
      pause: () => (S.now?.paused ? resume() : pause()),
      popout: ampPopToggle, close: ampClose, eq: toggleAmpEq, pl: () => { setK('amp.plOpen', !CFG.amp.plOpen); if (CFG.amp.plOpen) setTimeout(() => unfold(A.pl), 30); },
    })[b.dataset.amp]?.();
  });
  bindAmpPl();
  A.time.onclick = () => { S.ampRemain = !S.ampRemain; };
  A.seek.oninput = () => { S.ampSeeking = true; A.seek.style.setProperty('--p', A.seek.value / A.seek.max * 100 + '%'); };
  A.seek.onchange = () => { seek(A.seek.value / A.seek.max * (S.now?.duration || 0)); S.ampSeeking = false; A.seek._v = null; };
  A.vol.oninput = () => setVolume(A.vol.value / 100);
}

/* ---------------- equalizer (built-in engine only) ---------------- */
const EQ_BANDS = ['31', '62', '125', '250', '500', '1k', '2k', '4k', '8k', '16k'];
const EQ_PRESETS = {
  flat: ['Flat', [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]],
  bass: ['Bass boost', [6, 5, 4, 2, 0, 0, 0, 0, 0, 0]],
  treble: ['Treble boost', [0, 0, 0, 0, 0, 1, 2, 4, 5, 6]],
  vocal: ['Vocal', [-2, -2, -1, 1, 3, 4, 3, 1, 0, -1]],
  rock: ['Rock', [4, 3, 2, 0, -1, -1, 1, 3, 4, 4]],
  pop: ['Pop', [-1, 1, 3, 4, 3, 0, -1, -1, 1, 2]],
  electronic: ['Electronic', [5, 4, 1, 0, -2, 1, 0, 2, 4, 5]],
  hiphop: ['Hip-hop', [5, 4, 2, 3, -1, -1, 1, -1, 2, 3]],
  acoustic: ['Acoustic', [3, 2, 1, 1, 2, 2, 3, 3, 2, 1]],
  loudness: ['Loudness', [5, 3, 0, 0, -2, 0, -1, 0, 3, 4]],
};
const eqAvailable = () => IS_APP && useEngine();
let eqT;
function applyEq() {
  const e = CFG.eq;
  if (IS_APP) {
    clearTimeout(eqT);
    const boost = Math.max(0, ...e.gains);
    eqT = setTimeout(() => window.amplite.setEq({ enabled: e.enabled, preamp: e.preamp - (e.auto ? boost : 0), gains: e.gains }), 60);
  }
  syncEq();
  sendExtra();
}
function eqHTML() {
  return `<div class="eq-top">
      <label class="eq-power"><input type="checkbox" data-eqk="enabled"><span>EQ ON</span></label>
      <label class="eq-power" title="Lowers the preamp automatically so boosts never clip"><input type="checkbox" data-eqk="auto"><span>AUTO</span></label>
      <select data-eqk="preset" class="eq-preset">${Object.entries(EQ_PRESETS).map(([k, [n]]) => `<option value="${k}">${n}</option>`).join('')}<option value="custom">Custom</option></select>
    </div>
    <div class="eq-bands">
      <div class="eq-band pre"><input type="range" min="-12" max="12" step="0.5" data-eqk="preamp" aria-label="Preamp"><span>PRE</span></div>
      ${EQ_BANDS.map((b, i) => `<div class="eq-band"><input type="range" min="-12" max="12" step="0.5" data-eqi="${i}" aria-label="${b} Hz"><span>${b}</span></div>`).join('')}
    </div>
    <p class="eq-note"></p>`;
}
let eqGlide = false; // a preset was just picked: the sliders glide to it
function syncEq() {
  const e = CFG.eq, docs = [ampEl, $('#setPanes')].filter(Boolean);
  for (const root of docs) {
    $$('[data-eqk="enabled"]', root).forEach(i => { i.checked = e.enabled; });
    $$('[data-eqk="auto"]', root).forEach(i => { i.checked = e.auto; });
    $$('[data-eqk="preset"]', root).forEach(i => { i.value = e.preset; });
    $$('[data-eqk="preamp"]', root).forEach(i => { i.value = e.preamp; i.title = `Preamp ${e.preamp} dB`; });
    $$('[data-eqi]', root).forEach(i => { i.value = e.gains[+i.dataset.eqi]; i.title = `${EQ_BANDS[+i.dataset.eqi]} Hz: ${e.gains[+i.dataset.eqi]} dB`; });
    $$('.eq-note', root).forEach(n => { n.textContent = eqAvailable() ? '' : 'The equalizer works with the built-in engine. It’s off while Amplite plays through the web player or the Spotify app.'; });
    $$('.amp-eq, .eq-wrap', root).forEach(w => { w.classList.toggle('eq-disabled', !eqAvailable() || !e.enabled); eqShape(w, e.gains, eqGlide, w.classList.contains('eq-wrap')); });
  }
  eqGlide = false;
  A.eqBtn?.classList.toggle('on', CFG.amp.eqOpen);
}
function bindEq(root) {
  root.addEventListener('input', e => {
    const t = e.target;
    if (t.dataset.eqi != null) { const g = [...CFG.eq.gains]; g[+t.dataset.eqi] = +t.value; CFG.eq.preset = 'custom'; setK('eq.gains', g); }
    else if (t.dataset.eqk === 'preamp') setK('eq.preamp', +t.value);
  });
  root.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.eqk === 'enabled') setK('eq.enabled', t.checked);
    else if (t.dataset.eqk === 'auto') setK('eq.auto', t.checked);
    else if (t.dataset.eqk === 'preset' && EQ_PRESETS[t.value]) { CFG.eq.gains = [...EQ_PRESETS[t.value][1]]; CFG.eq.enabled = true; eqGlide = true; setK('eq.preset', t.value); flapFlip(t); }
  });
  root.addEventListener('dblclick', e => { const t = e.target.closest('[data-eqi]'); if (t) { const g = [...CFG.eq.gains]; g[+t.dataset.eqi] = 0; CFG.eq.preset = 'custom'; setK('eq.gains', g); } });
}
function toggleAmpEq() {
  setK('amp.eqOpen', !CFG.amp.eqOpen);
  if (CFG.amp.eqOpen) setTimeout(() => eqRise(A.eq), 20);
}

/* ---------------- UI prefs (sidebar, lite mode) ---------------- */
// Custom accent: overrides the theme's highlight colour; text on it is black or white, whichever reads better.
const ACCENTS = ['#1ed760', '#7c9cff', '#ff5c8a', '#ffb000', '#2ec4b6', '#bd93f9', '#ff6b35', '#ffffff'];
function onAccent(hex) {
  const n = parseInt(hex.slice(1), 16), r = n >> 16 & 255, g = n >> 8 & 255, b = n & 255;
  const L = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * L(r) + 0.7152 * L(g) + 0.0722 * L(b) > 0.3 ? '#000000' : '#ffffff'; // white only where it's at least 3:1
}
function applyAccent() {
  const a = CFG.ui.accent, docs = [document, S.ampWin?.document].filter(Boolean);
  for (const d of docs) {
    const st = d.documentElement.style;
    if (/^#[0-9a-f]{6}$/i.test(a || '')) { st.setProperty('--accent', a); st.setProperty('--on-accent', onAccent(a)); }
    else { st.removeProperty('--accent'); st.removeProperty('--on-accent'); }
  }
  sendExtra();
}
function applyNav() {
  const hid = new Set(CFG.ui.navHidden || []);
  const off = new Set(CFG.ui.podcasts ? [] : ['podcasts']); // extras you haven't switched on
  $$('.nav .nav-item').forEach(b => {
    const was = b.hidden; b.hidden = hid.has(b.dataset.view) || off.has(b.dataset.view);
    if (was && !b.hidden && S.navShown && b.dataset.view === 'podcasts') navArrive(b);
  });
  S.navShown = true;
  if (!CFG.ui.podcasts && S.cur?.name === 'podcasts') navigate('home');
  // A gap only shows when both sides of it still have items.
  $$('.nav .nav-gap').forEach(g => { const vis = el => { while (el && (el.hidden || el.classList.contains('nav-gap'))) el = el.previousElementSibling; return !!el; };
    let n = g.nextElementSibling; while (n && n.hidden) n = n.nextElementSibling; g.hidden = !vis(g.previousElementSibling) || !n || n.classList.contains('nav-gap'); });
}
function applyUI() {
  applyAccent();
  applyNav();
  if (IS_APP && S.remoteOn !== !!CFG.ui.remote) { S.remoteOn = !!CFG.ui.remote; applyRemote().then(i => { if (!$('#settings').classList.contains('hidden')) renderRemote(i); }); }
  applyDeskLyrics();
  autoTheme();
  if (IS_APP) window.amplite.setPrefs({ closeToTray: CFG.ui.closeToTray, startup: CFG.ui.startup, hwAccel: CFG.ui.hwAccel, taskbar: CFG.ui.taskbar, discord: CFG.ui.discord, discordAppId: CFG.ui.discordAppId });
  $('#app').classList.toggle('side-min', !!CFG.ui.sideMin);
  if (S.liteWas === false && CFG.ui.lite) letGo();
  S.liteWas = !!CFG.ui.lite;
  document.documentElement.classList.toggle('lite', !!CFG.ui.lite);
  for (const [c, k] of [['mo-3d', 'tilt'], ['mo-pages', 'pageMove']]) document.documentElement.classList.toggle(c, CFG.ui[k] !== false && !CFG.ui.lite);
  document.documentElement.classList.toggle('mo-wavy', !CFG.ui.lite); // the progress bar style; lite mode keeps the plain bar
  document.documentElement.dataset.bar = BAR_STYLES.some(([k]) => k === CFG.ui.barStyle) ? CFG.ui.barStyle : 'wave';
  glassDrop(S.lookId === 'glass' && !CFG.ui.lite);
  npBg(S.now?.album?.image || '');
  const t = $('#sideToggle'); if (t) t.title = (CFG.ui.sideMin ? 'Expand' : 'Collapse') + ' sidebar (Ctrl+B)';
}
const toggleSidebar = () => setK('ui.sideMin', !CFG.ui.sideMin);

/* ---------------- settings panel ---------------- */
// Small declarative builders: every control carries data-k="<config key>" and is kept in sync by syncControls().
const sw = (k, label, hint = '') => `<div class="set-row"><div class="lbl">${label}${hint ? `<small>${hint}</small>` : ''}</div>
  <label class="switch ctl"><input type="checkbox" data-k="${k}" data-type="bool" aria-label="${label}"></label></div>`;
const seg = (k, label, opts, hint = '', num = false) => `<div class="set-row"><div class="lbl">${label}${hint ? `<small>${hint}</small>` : ''}</div>
  <div class="seg ctl" data-k="${k}" data-type="${num ? 'num' : 'str'}">${opts.map(([v, t]) => `<button data-v="${v}">${t}</button>`).join('')}</div></div>`;
const rng = (k, label, min, max, step, unit = '', hint = '') => `<div class="set-row"><div class="lbl">${label}${hint ? `<small>${hint}</small>` : ''}</div>
  <div class="ctl"><input class="set-range" type="range" min="${min}" max="${max}" step="${step}" data-k="${k}" data-type="num"><span class="set-val" data-val="${k}" data-unit="${unit}"></span></div></div>`;
const grp = (title, body) => `<section class="set-group"><h3>${title}</h3>${body}</section>`;

function settingsHTML() {
  const skinBtns = Object.entries(SKINS).map(([id, s]) => {
    const sty = id === 'theme' ? 'background:var(--amp-lcd);color:var(--amp-lcd-text)'
      : id === 'art' ? 'background:linear-gradient(135deg,#e0526b,#f2a541 35%,#3f8cff 70%,#a85cff);color:#fff;box-shadow:inset 0 0 0 3px #222'
      : id === 'custom' ? `background:${CFG.amp.colors.lcd};color:${CFG.amp.colors.text}`
      : `background:${s.lcd};color:${s.text};box-shadow:inset 0 0 0 3px ${s.frame}`;
    return `<button class="skin" data-skin="${id}"><i style="${sty}">01:23</i>${s.name}</button>`;
  }).join('');
  const colorInputs = [['frame', 'Frame'], ['frameHi', 'Frame shine'], ['lcd', 'Screen'], ['text', 'Text'], ['lo', 'Bars low'], ['mid', 'Bars mid'], ['hi', 'Bars high'], ['btn', 'Buttons'], ['label', 'Labels']]
    .map(([k, t]) => `<label>${t}<input type="color" data-color="${k}"></label>`).join('');
  return {
    general: grp('Layout', sw('ui.sideMin', 'Collapse sidebar', 'Icons only. Shortcut: Ctrl+B'))
      + grp('Accent color', `<div class="set-row"><div class="lbl">Highlight color<small>Works with any theme</small></div>
          <div class="ctl accents">${ACCENTS.map(c => `<button class="acc" data-accent="${c}" style="background:${c}" title="${c}"></button>`).join('')}
          <input type="color" id="accentPick" title="Pick any color"><button class="btn" data-accent="">Theme default</button></div></div>`)
      + (IS_APP ? grp('Windows', seg('ui.startup', 'Start with Windows', [['off', 'Off'], ['normal', 'Open window'], ['tray', 'In tray'], ['amp', 'Mini amp']], 'Launch Amplite when you sign in to Windows')
        + sw('ui.closeToTray', 'Close to tray', 'Closing the window keeps Amplite playing in the system tray')) : '')
      + grp('Extra features', `<p class="set-note">Off until you switch them on. While one is off, nothing of it loads or runs.</p>`
        + (IS_APP ? sw('ui.taskbar', 'Taskbar controls', 'Previous, play and next buttons on Amplite’s taskbar preview, and song progress on its taskbar icon') : '')
        + sw('ui.podcasts', 'Podcasts', 'A Podcasts page in the sidebar: follow shows, and every episode picks up where you stopped')
        + (IS_APP ? sw('ui.videos', 'Music videos', 'In the full-screen view, a song’s official video plays behind it, muted and in time with the music, when the song has one. Uses more memory while it plays') : ''))
      + grp('Playback', sw('ui.smartShuffle', 'Smart shuffle', 'The shuffle button on playlists spreads out songs by the same artist and plays what you heard in the last two days last')
        + sw('ui.radio', 'Keep the music going', 'When a playlist or album ends, add similar songs to the queue (like Spotify’s autoplay)')
        + (IS_APP ? sw('ui.radar', 'Release Radar playlist', 'Every Friday, a playlist in your Spotify with the newest songs from artists you follow and play most') : ''))
      + (IS_APP ? grp('Privacy', sw('ui.private', 'Private listening', 'While it’s on, what you play stays out of your history and Stats, Last.fm and your Discord status. Also in the account menu. Spotify itself still keeps its own recently played list')) : '')
      + grp('Blocked', `<div class="set-row"><div class="lbl">Artists and songs you never want to hear<small>They’re left out of shuffle, radio, mixes and the playlist maker, and skipped if something else plays one. Right-click a song to block it or its artist.</small></div></div><div id="blkBox"></div>`)
      + (IS_APP ? grp('Desktop lyrics', sw('ui.deskLyrics', 'Show lyrics on the desktop', 'A see-through, always-on-top strip with the current line of synced lyrics. Also in the lyrics panel and the tray menu')
        + sw('ui.dlLocked', 'Lock in place', 'Clicks go straight through to what’s underneath. Turn off to move or resize it')
        + seg('ui.dlSize', 'Text size', [['s', 'Small'], ['m', 'Medium'], ['l', 'Large'], ['xl', 'Huge']])
        + seg('ui.dlLook', 'Look', [['shadow', 'Text only'], ['pill', 'Dark backdrop']])
        + sw('ui.dlKaraoke', 'Karaoke fill', 'The line fills in with your accent color as it’s sung')
        + sw('ui.dlNext', 'Show the next line', 'Smaller, underneath')) : '')
      + grp('Lyrics', rng('ui.lyrLate', 'Lyrics timing', -500, 1000, 50, ' ms', 'If the words come too early, move this right. Bluetooth headphones play a little late, so they often need 150 to 250')
        + (IS_APP ? sw('ui.transOn', 'Translate lyrics', 'A second line under each line, in your language. Songs already in it are left alone. Also the Translate button in the lyrics panel')
          + `<div class="set-row"><div class="lbl">Translate into</div><div class="ctl"><select id="transTo">${transLangs()}</select></div></div>` : ''))
      + grp('Motion', sw('ui.tilt', '3D covers', 'Covers lean toward the mouse and catch the light')
        + sw('ui.pageMove', 'Moving pages', 'Pages slide in from where you’re heading, and cards arrive one after another'))
      + grp('Performance', sw('ui.lite', 'Lite mode', 'Turns off animations, blur and shadows to save CPU/GPU')
        + (IS_APP ? sw('ui.hwAccel', 'Hardware acceleration', 'Turning it off can lower memory use on PCs with weak graphics; uses a bit more CPU (takes effect after restart)') : ''))
      + grp('Sidebar', `<div class="set-row"><div class="lbl">Items in the sidebar<small>Untick anything you don't use. You can also right-click an item to hide it.</small></div></div><div class="nav-hide" id="navHide"></div>`)
      + grp('Look', `<div class="set-row"><div class="lbl">Look<small>A whole new design for Amplite. Each look has its own colors; “Amplite” is the classic look, where the themes below apply.</small></div></div><div id="setLooks" class="look-box"></div>`)
      + grp('Theme', `<div class="theme-list" id="setThemes"></div>`
        + `<div class="set-row"><div class="lbl">Day and night themes<small>Switch themes automatically at the times you pick</small></div><label class="switch ctl"><input type="checkbox" id="taOn" aria-label="Day and night themes"></label></div>
        <div class="set-row ta-row" id="taRow"><div class="lbl">From <input type="time" id="taDayAt"> use <select id="taDay"></select><br>From <input type="time" id="taNightAt"> use <select id="taNight"></select></div></div>`),
    amp: `<div class="amp-preview" id="ampPreview"><p class="muted" id="ampPreviewNote" style="font-size:12px"></p></div>`
      + grp('Skin', `<div class="skins">${skinBtns}</div><div class="colors" id="ampColors" ${CFG.amp.skin === 'custom' ? '' : 'hidden'}>${colorInputs}</div>`)
      + grp('Size & shape',
        rng('amp.scale', 'Size', 0.8, 2, 0.05, '×')
        + seg('amp.width', 'Width', [['compact', 'Compact'], ['normal', 'Normal'], ['wide', 'Wide'], ['xl', 'Extra wide']])
        + seg('amp.corners', 'Corners', [['square', 'Square'], ['soft', 'Soft'], ['round', 'Round']])
        + seg('amp.font', 'Display font', [['mono', 'Digital'], ['sans', 'Clean']])
        + sw('amp.glow', 'Screen glow'))
      + grp('Visualizer',
        seg('amp.viz', 'Style', [['bars', 'Segments'], ['solid', 'Solid'], ['peaks', 'Peaks'], ['mirror', 'Mirror'], ['scope', 'Wave'], ['off', 'Off']])
        + rng('amp.bars', 'Bars', 6, 40, 1)
        + seg('amp.fps', 'Frame rate', [[15, '15'], [30, '30'], [60, '60']], 'Lower uses less CPU', true))
      + grp('Show',
        sw('amp.art', 'Album art') + sw('amp.title', 'Title bar', 'Hide it for a borderless look (drag the screen to move)')
        + sw('amp.marquee', 'Song title') + sw('amp.meta', 'Bitrate / device line') + sw('amp.vol', 'Volume slider')
        + sw('amp.seek', 'Seek bar') + sw('amp.controls', 'Playback buttons') + sw('amp.toggles', 'Shuffle / repeat'))
      + grp('Text',
        seg('amp.scroll', 'Title scrolling', [['static', 'Off'], ['slow', 'Slow'], ['normal', 'Normal'], ['fast', 'Fast']])
        + seg('amp.time', 'Clock shows', [['elapsed', 'Elapsed'], ['remaining', 'Remaining']])
        + (IS_APP ? sw('amp.lyricLine', 'Show lyrics on the display', 'The song title line shows the current lyric when synced lyrics are available') : ''))
      + (IS_APP ? grp('Window', rng('amp.opacity', 'Opacity', 40, 100, 5, '%') + sw('amp.onTop', 'Always on top')
        + sw('amp.snap', 'Snap to screen edges', 'Drop the amp near an edge or corner and it sticks there')
        + seg('amp.corner', 'Open in corner', [['none', 'Last spot'], ['tl', '↖'], ['tr', '↗'], ['bl', '↙'], ['br', '↘']])) : '')
      + grp('Reset', `<div class="set-row"><div class="lbl">Restore the default mini amp</div><button class="btn ctl" id="ampReset">Reset</button></div>`),
    audio: grp('Audio engine', `<div class="engine-line" id="engineLine"></div>`)
      + grp('Playback source',
        seg('audio.source', 'Play audio with', [['auto', 'Automatic'], ['engine', 'Amplite engine'], ['web', 'Amplite web player'], ['app', 'Spotify app']],
          'Automatic: built-in engine (320 kbps) → Amplite web player (official DRM) → hidden Spotify app, using the first one Spotify allows for your account')
        + sw('audio.hideSpotify', 'Hide the Spotify window', 'When Amplite has to use the Spotify app, keep it invisible and close it when Amplite quits')
        + `<div class="set-row"><div class="lbl">Retry automatic detection<small>Forgets what was refused before and tries the built-in engine, then the web player, again</small></div><button class="btn ctl" id="engRetry">Retry</button></div>`)
      + grp('Equalizer', `<div class="eq-wrap">${eqHTML()}</div>`)
      + grp('Between songs (built-in engine)',
        rng('audio.fade', 'Crossfade', 0, 12, 1, ' s', 'The end of each song fades into the start of the next. Off: songs run straight into each other with no gap (gapless), as they always have')
        + sw('audio.fadeAlbum', 'Not within an album', 'Songs from the same album play straight through, so live albums and albums with linked tracks stay seamless')
        + sw('audio.dj', 'Auto DJ', 'Blends each song into the next like a DJ: the ending song plays a little faster or slower so both share a tempo, the beats are lined up, and the bass changes over in the middle. Songs whose keys fit get the longest blend. Used instead of the crossfade above. Also in the queue panel')
        + seg('audio.djLen', 'Auto DJ blend', [['short', 'Short · 8 s'], ['normal', 'Normal · 10 s'], ['long', 'Long · 12 s']], 'For songs that match. Songs that don’t get a short blend'))
      + grp('Output (built-in engine)', `<div class="set-row"><div class="lbl">Play on<small>Your speakers, headphones or another output. Also the headphones button next to the volume. Changes right away, without stopping the music</small></div><div class="ctl"><select id="outSel"><option value="">Windows default</option></select></div></div>`)
      + grp('Quality (built-in engine)',
        seg('audio.bitrate', 'Streaming quality', [[320, 'Very high · 320'], [160, 'High · 160'], [96, 'Normal · 96']], 'Higher sounds better and uses more data. Very high needs Premium.', true)
        + sw('audio.normalise', 'Normalize volume', 'Keeps loudness consistent between songs'))
      + grp('Troubleshooting', `<div class="set-row"><div class="lbl">Restart audio engine<small>Try this if playback stops responding</small></div><button class="btn ctl" id="engRestart">Restart</button></div>
        <div class="set-row"><div class="lbl">Re-link audio engine<small>Signs the engine in again through your browser. Make sure the browser is logged into your own Spotify account.</small></div><button class="btn ctl" id="engRelink">Re-link</button></div>
        <div class="set-row"><div class="lbl">Diagnostics<small>Version, account type, devices, recent errors and the engine log (no passwords or tokens)</small></div><span class="row-btns"><button class="btn ctl" id="engDiag">Copy</button><button class="btn ctl" id="engDiagSave">Save file…</button></span></div>`),
    connect: grp('Phone remote', sw('ui.remote', 'Control Amplite from your phone', 'Play/pause, skip, seek, volume and like from your phone’s browser, on the same Wi-Fi. No app needed')
        + `<div id="remoteBox"></div>`)
      + grp('Last.fm', `<div id="lfmBox"></div>`)
      + (IS_APP ? grp('Concerts near you', `<div class="set-row"><div class="lbl">Where you are<small>A town or postcode. Amplite checks once a day for shows by the artists you play most and lets you know when one is announced nearby. Show dates come from Bandsintown</small></div>
          <div class="ctl cc-loc"><input class="set-text" id="ccPlace" placeholder="Town, state" spellcheck="false" autocomplete="off" maxlength="80"><button class="btn ctl" id="ccSave">Save</button></div></div>
          <div class="set-row"><div class="lbl">How far</div><div class="seg ctl" id="ccRadius">${[[40, '25 mi'], [80, '50 mi'], [160, '100 mi'], [320, '200 mi']].map(([v, t]) => `<button data-r="${v}">${t}</button>`).join('')}</div></div>
          <div class="set-row"><div class="lbl">Tell me about new shows<small>A note in Amplite and a Windows notification</small></div><label class="switch ctl"><input type="checkbox" id="ccAlerts" aria-label="Concert alerts"></label></div>
          <div class="set-row"><div class="lbl">Ticketmaster key (optional)<small>Amplite uses Bandsintown’s listings. To use Ticketmaster’s instead, get a free key at <a href="https://developer-acct.ticketmaster.com/user/register" target="_blank" rel="noopener">developer.ticketmaster.com</a> and paste its Consumer Key here</small></div>
            <div class="ctl"><input class="set-text" id="ccTmKey" placeholder="Consumer Key" spellcheck="false" autocomplete="off" maxlength="64"></div></div>
          <div class="set-row"><div class="lbl">setlist.fm key (for Setlists)<small>Turns real concerts’ setlists into playlists. The key is free with a setlist.fm account: sign in at <a href="https://www.setlist.fm/settings/api" target="_blank" rel="noopener">setlist.fm</a>, open Settings → API and ask for a key for personal use</small></div>
            <div class="ctl"><input class="set-text" id="ccSfKey" placeholder="API key" spellcheck="false" autocomplete="off" maxlength="64"></div></div>`) : '')
      + grp('Discord', sw('ui.discord', 'Show what you’re listening to', 'Your Discord profile shows “Listening to …” with the song, artist and cover while music plays')
        + `<div class="set-row"><div class="lbl">Discord application ID<small>Discord needs an app to show the status under. Create one named <b>Amplite</b> at <a href="https://discord.com/developers/applications" target="_blank" rel="noopener">discord.com/developers/applications</a> → <b>New Application</b>, then copy its <b>Application ID</b> here.</small></div>
          <div class="ctl"><input class="set-text" id="discordId" placeholder="Application ID" spellcheck="false" autocomplete="off" maxlength="22"></div></div>
          <div class="set-row"><div class="lbl">Status</div><span class="muted" id="discordState">Off</span></div>`),
    about: `<div class="about-logo"><span class="logo" data-logo></span><div><b>Amplite</b><span class="muted" id="aboutVer"></span>${IS_APP ? '<small class="muted about-mem" id="aboutMem"></small><small class="muted about-mem" id="aboutMemParts"></small>' : ''}</div></div>`
      + grp('Help', `<div class="set-row"><div class="lbl">Something not working?<small>Saves a file with what’s going on (versions, devices, recent errors, engine log) to send for help. No passwords or tokens.</small></div><button class="btn ctl" id="aboutDiag">Save diagnostics…</button></div>
        ${IS_APP ? `<div class="set-row"><div class="lbl">Crash reports<small>Saved on this PC by themselves when something breaks. Nothing is sent anywhere, and no passwords or tokens are in them.</small></div><span class="row-btns"><button class="btn ctl" id="crashCopy">Copy latest</button><button class="btn ctl" id="crashOpen">Open folder</button></span></div>` : ''}
        <div class="set-row"><div class="lbl">What’s new<small>The changes in recent updates</small></div><button class="btn ctl" id="aboutNew">Show</button></div>`)
      + grp('Spotify app', `<div class="set-row"><div class="lbl">${ownClientId() ? `Your own app (…${esc(clientId().slice(-6))})` : 'Built-in app'}<small>The Spotify developer app Amplite signs in through. Use your own so you don’t need to be on anyone else’s user list.</small></div><button class="btn ctl" id="cidChange">Change</button></div>`)
      + (IS_APP ? grp('Backup', `<div class="set-row"><div class="lbl">Back up and restore<small>Your listening history, folders, pins, looks and settings in one file, for a new PC or just in case. Your Spotify and Last.fm sign-ins aren’t in it.</small></div><span class="row-btns"><button class="btn ctl" id="bkRestore">Restore…</button><button class="btn ctl" id="bkSave">Back up…</button></span></div>`) : '')
      + (IS_APP ? grp('Updates', `<div class="set-row"><div class="lbl">Check for updates<small>Amplite also checks automatically</small></div><button class="btn ctl" id="aboutUpd">Check now</button></div>`) : '')
      + grp('Keyboard shortcuts', [['Space', 'Play / pause'], ['Ctrl + ← / →', 'Previous / next'], ['M', 'Mini amp'], ['Ctrl + K', 'Quick search'], ['/', 'Search'], ['J', 'Go to the playing song in a list'], ['V', 'Next visual, in full screen'], ['Ctrl + B', 'Collapse sidebar'], ['Ctrl + ,', 'Settings'], ['Esc', 'Close settings']]
        .map(([k, t]) => `<div class="set-row"><div class="lbl">${t}</div><kbd>${k}</kbd></div>`).join('')),
  };
}

function syncControls() {
  const root = $('#setPanes'); if (!root || !root.childElementCount) return;
  $$('[data-k]', root).forEach(el => {
    const v = getK(el.dataset.k);
    if (el.classList.contains('seg')) $$('button', el).forEach(b => b.classList.toggle('on', String(v) === b.dataset.v));
    else if (el.type === 'checkbox') el.checked = !!v;
    else if (el.type === 'range') el.value = v;
  });
  $$('[data-val]', root).forEach(el => {
    const v = getK(el.dataset.val), u = el.dataset.unit;
    el.textContent = u === '×' ? (+v).toFixed(2) + '×' : u === ' s' && !+v ? 'Off' : v + u;
  });
  $$('.skin', root).forEach(b => b.classList.toggle('on', b.dataset.skin === CFG.amp.skin));
  const cols = $('#ampColors'); if (cols) cols.hidden = CFG.amp.skin !== 'custom';
  $$('[data-color]', root).forEach(i => { i.value = CFG.amp.colors[i.dataset.color]; });
  $$('#setThemes .theme-opt').forEach(b => b.classList.toggle('active', b.dataset.theme === S.themeId));
  if ($('#navHide')) { const hid = new Set(CFG.ui.navHidden || []); $('#navHide').innerHTML = $$('.nav .nav-item').filter(b => !['home', 'search'].includes(b.dataset.view) && (b.dataset.view !== 'podcasts' || CFG.ui.podcasts)).map(b => `<label><input type="checkbox" data-nav-show="${esc(b.dataset.view)}" ${hid.has(b.dataset.view) ? '' : 'checked'}>${esc(b.textContent.trim())}</label>`).join(''); }
  const ta = CFG.ui.themeAuto || {}, opts = allThemes().map(([id, n]) => `<option value="${esc(id)}">${esc(n)}</option>`).join('');
  if ($('#taOn')) {
    $('#taOn').checked = !!ta.on; $('#taRow').hidden = !ta.on;
    for (const [sel, v, def] of [['#taDay', ta.day, 'snow'], ['#taNight', ta.night, 'midnight']]) { const el = $(sel); if (el.dataset.opts !== opts) { el.innerHTML = opts; el.dataset.opts = opts; } el.value = v || def; }
    $('#taDayAt').value = ta.dayAt || '07:00'; $('#taNightAt').value = ta.nightAt || '19:00';
  }
  $$('.acc', root).forEach(b => b.classList.toggle('on', b.dataset.accent.toLowerCase() === (CFG.ui.accent || '').toLowerCase()));
  const pick = $('#accentPick'); if (pick) pick.value = CFG.ui.accent || '#7c9cff';
  const tr = $('#transTo'); if (tr) tr.value = PLUS.transTarget();
  const cc = CFG.ui.concerts || {};
  if ($('#ccPlace') && document.activeElement !== $('#ccPlace')) $('#ccPlace').value = cc.place || '';
  $$('#ccRadius button').forEach(b => b.classList.toggle('on', +b.dataset.r === (cc.radius || 80)));
  if ($('#ccAlerts')) $('#ccAlerts').checked = cc.alerts !== false;
  if ($('#ccTmKey') && document.activeElement !== $('#ccTmKey')) $('#ccTmKey').value = cc.tmKey || '';
  if ($('#ccSfKey') && document.activeElement !== $('#ccSfKey')) $('#ccSfKey').value = cc.sfKey || '';
}
// The languages lyrics can be translated into, named in your own language.
const TRANS_LANGS = ['en', 'es', 'fr', 'de', 'it', 'pt', 'nl', 'sv', 'pl', 'tr', 'ru', 'uk', 'ar', 'hi', 'ja', 'ko', 'zh', 'id', 'vi', 'th', 'el', 'he', 'cs', 'ro', 'hu', 'fi', 'da', 'no'];
const transLangs = () => TRANS_LANGS.map(c => [c, langName(c)]).sort((a, b) => a[1].localeCompare(b[1])).map(([c, n]) => `<option value="${c}">${esc(n)}</option>`).join('');
async function fillOutputs() {
  const sel = $('#outSel'); if (!sel || !IS_APP) return;
  const r = await window.amplite.engineDevices().catch(() => null), cur = CFG.audio.device || '';
  const list = [...new Set([...(r?.devices || []), ...(cur ? [cur] : [])])];
  sel.innerHTML = `<option value="">Windows default${r?.def ? ` (${esc(r.def)})` : ''}</option>` + list.map(n => `<option value="${esc(n)}">${esc(n)}${r?.devices?.includes(n) ? '' : ' (not connected)'}</option>`).join('');
  sel.value = cur;
}
async function saveConcertPlace() {
  const q = $('#ccPlace')?.value.trim() || '', cc = { radius: 80, alerts: true, ...(CFG.ui.concerts || {}) };
  if (!q) { setK('ui.concerts', { ...cc, place: '', lat: null, lon: null }); return toast('Location cleared'); }
  const b = $('#ccSave'); if (b) b.disabled = true;
  const r = await window.amplite.extras('geocode', { q }).catch(() => null);
  if (b) b.disabled = false;
  if (!r?.ok) return toast(r?.error || 'Couldn’t find that place.');
  setK('ui.concerts', { ...cc, place: r.place.name, lat: r.place.lat, lon: r.place.lon, checkedAt: 0 });
  toast(`Concerts near ${r.place.name}`, { label: 'Look now', run: () => { closeSettings(); navigate('concerts'); } });
  CONCERTS?.reset();
}

function previewAmp(on) {
  const box = $('#ampPreview');
  if (on && box && !ampOpen()) {
    box.prepend(ampEl); S.ampPreview = true; $('#ampPreviewNote').textContent = '';
    startViz();
  } else if (on && box) {
    $('#ampPreviewNote').textContent = 'Your mini amp is open, so changes apply to it live.';
  } else if (S.ampPreview) {
    S.ampPreview = false;
    if (!ampOpen()) $('#ampHost').prepend(ampEl);
  }
}

/* ---- phone remote ---- */
let qrLoad = null;
function loadQr() { return qrLoad ??= new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = 'vendor/qrcode.js'; sc.onload = () => res(window.qrcode); sc.onerror = rej; document.head.append(sc); }); }
async function applyRemote() {
  if (!IS_APP) return null;
  const info = await window.amplite.remote(CFG.ui.remote ? 'on' : 'off').catch(() => null);
  if (info?.error) toast(info.error);
  return info;
}
async function renderRemote(info) {
  renderLastfm();
  const box = $('#remoteBox'); if (!box) return;
  if (!info || typeof info !== 'object' || !('url' in info)) info = await window.amplite.remote('info');
  if (!CFG.ui.remote || !info.on) { box.innerHTML = info?.error ? `<p class="set-help bad">${esc(info.error)}</p>` : ''; return; }
  if (!info.url) { box.innerHTML = '<p class="set-help">Your PC doesn’t seem to be on a network right now.</p>'; return; }
  box.innerHTML = `<div class="remote-row"><canvas id="remoteQr" width="180" height="180"></canvas>
    <div class="remote-help"><p><b>Scan this with your phone’s camera</b> and open the link. Your phone has to be on the same Wi-Fi as this PC. Tip: add it to your home screen.</p>
    <p class="muted">If Windows asks whether Amplite may use your network, choose <b>Private networks</b>.</p>
    <code id="remoteUrl">${esc(info.url)}</code>
    <div class="remote-btns"><button class="btn ctl" id="remoteCopy">Copy link</button><button class="btn ctl" id="remoteReset" title="Makes a new link; old ones stop working">New link</button></div></div></div>`;
  try {
    const qr = (await loadQr())(0, 'M'); qr.addData(info.url); qr.make();
    const cv = $('#remoteQr'), x = cv.getContext('2d'), n = qr.getModuleCount(), q = 2, cell = Math.floor(cv.width / (n + q * 2)), off = Math.floor((cv.width - cell * n) / 2);
    x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); x.fillStyle = '#000';
    // The squares draw in from one corner to the other.
    const dark = []; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) dark.push([r, c]);
    dark.sort((a, b) => a[0] + a[1] - b[0] - b[1]);
    const dot = ([r, c]) => x.fillRect(off + c * cell, off + r * cell, cell, cell);
    if (calm()) dark.forEach(dot);
    else { let i = 0; const t0 = performance.now(), step = now => { const d = (now - t0) / 700 * 2 * n; while (i < dark.length && dark[i][0] + dark[i][1] <= d) dot(dark[i++]); if (i < dark.length && cv.isConnected) requestAnimationFrame(step); else while (i < dark.length) dot(dark[i++]); }; requestAnimationFrame(step); }
  } catch {}
}

/* ---- Connections: Discord + Last.fm ---- */
const DISCORD_TEXT = {
  off: 'Off', 'needs-id': 'Add your Discord application ID above', connecting: 'Connecting…',
  waiting: 'Waiting for Discord (open the Discord desktop app)', connected: 'Connected — your status updates while music plays',
};
function renderDiscord(st = 'off') {
  const el = $('#discordState'); if (!el) return;
  el.textContent = DISCORD_TEXT[st] || (st.startsWith('error') ? 'Discord said: ' + st.slice(7) : st);
  el.classList.toggle('bad', st.startsWith('error'));
  const id = $('#discordId'); if (id && document.activeElement !== id) id.value = CFG.ui.discordAppId || '';
}
async function renderLastfm(st, editing = false) {
  const box = $('#lfmBox'); if (!box) return;
  if (!st) st = (await window.amplite.lastfm('state')).state;
  const row = (l, c) => `<div class="set-row"><div class="lbl">${l}</div>${c}</div>`;
  if (st.connected && !editing) {
    box.innerHTML = row(`Connected as <b><a href="https://www.last.fm/user/${encodeURIComponent(st.user)}" target="_blank" rel="noopener">${esc(st.user)}</a></b><small>Songs count after half their length or 4 minutes, like Spotify’s own scrobbler.${st.queued ? ` ${st.queued} waiting to send.` : ''}</small>`,
        `<button class="btn ctl" id="lfmDisconnect">Disconnect</button>`)
      + `<div class="set-row"><div class="lbl">Scrobble<small>Send what you play to Last.fm</small></div><label class="switch ctl"><input type="checkbox" id="lfmOn" ${st.on ? 'checked' : ''}></label></div>`;
    return;
  }
  box.innerHTML = `<p class="set-help">Last.fm needs a free API account to let apps scrobble. Create one at
      <a href="https://www.last.fm/api/account/create" target="_blank" rel="noopener">last.fm/api/account/create</a>
      (any app name, e.g. <b>Amplite</b>; leave the callback URL empty), then paste its <b>API key</b> and <b>Shared secret</b> here.</p>
    ${row('API key', `<div class="ctl"><input class="set-text" id="lfmKey" spellcheck="false" autocomplete="off" maxlength="40" value="${esc(st.key || '')}"></div>`)}
    ${row('Shared secret', `<div class="ctl"><input class="set-text" id="lfmSecret" type="password" spellcheck="false" autocomplete="off" maxlength="40" placeholder="${st.hasKey ? 'saved' : ''}"></div>`)}
    ${row(`<span id="lfmMsg" class="muted">Then sign in to Last.fm in your browser and click <b>Yes, allow access</b>.</span>`, `<button class="btn primary ctl" id="lfmConnect">Connect</button>`)}`;
}
async function lastfmConnect() {
  const key = $('#lfmKey')?.value.trim(), secret = $('#lfmSecret')?.value.trim(), msg = $('#lfmMsg'), btn = $('#lfmConnect');
  if (!/^[0-9a-f]{32}$/i.test(key || '')) { msg.textContent = 'The API key is 32 letters and numbers, shown on your Last.fm API account page.'; return; }
  if (secret && !/^[0-9a-f]{32}$/i.test(secret)) { msg.textContent = 'The shared secret is 32 letters and numbers, shown under the API key.'; return; }
  const st0 = (await window.amplite.lastfm('state')).state;
  if (!secret && !(st0.hasKey && st0.key === key)) { msg.textContent = 'Paste the shared secret too.'; return; }
  btn.disabled = true; msg.innerHTML = 'Opening Last.fm in your browser… click <b>Yes, allow access</b> there.';
  const r = await window.amplite.lastfm('connect', secret ? { key, secret } : {});
  btn.disabled = false;
  if (r.ok) { renderLastfm(r.state); toast(`Last.fm connected as ${r.state.user}`); }
  else if ($('#lfmMsg')) $('#lfmMsg').textContent = r.error;
}

// Settings → About: how much memory Amplite is using right now, updated every few seconds.
let memT;
async function showMem() {
  clearTimeout(memT);
  const el = $('#aboutMem'); if (!el || !window.amplite?.memUsage || $('#settings').classList.contains('hidden')) return;
  try {
    const m = await window.amplite.memUsage();
    el.textContent = `Using ${m.mb} MB of memory${m.exact ? ', as Task Manager counts it' : ''}`;
    el.title = m.parts.map(p => `${p.name}: ${p.mb} MB`).join('\n');
    const b = $('#aboutMemParts'); if (b) b.textContent = m.parts.map(p => `${p.name} ${p.mb} MB`).join(' · ');
  } catch {}
  memT = setTimeout(() => { if ($('.set-pane.active[data-pane="about"]') && !$('#settings').classList.contains('hidden')) showMem(); }, 5000);
}
function showTab(tab) {
  pill($('#setTabs'), 'button.active', () => $$('#setTabs button').forEach(b => b.classList.toggle('active', b.dataset.tab === tab)));
  $$('.set-pane').forEach(p => p.classList.toggle('active', p.dataset.pane === tab));
  previewAmp(tab === 'amp');
  if (tab === 'about') showMem(); else clearTimeout(memT);
  if (tab === 'audio') { renderEngine(); fillOutputs(); requestAnimationFrame(() => eqRise($('.set-pane[data-pane="audio"] .eq-wrap'))); }
  if (tab === 'connect') { renderRemote(); window.amplite.discordStatus().then(renderDiscord); }
}

function openSettings(tab = 'general') {
  const panes = $('#setPanes');
  if (!panes.childElementCount) {
    const h = settingsHTML();
    panes.innerHTML = Object.entries(h).map(([id, html]) => `<div class="set-pane" data-pane="${id}">${html}</div>`).join('');
    $$('[data-logo]', panes).forEach(el => { el.innerHTML = LOGO; });
    $('#setThemes').innerHTML = $('#themeList').innerHTML;
    renderLooks();
    bindSettings(panes);
    if ($('#blkBox')) { $('#blkBox').innerHTML = PLUS.blocksHTML(); PLUS.bindBlocks($('#blkBox')); }
    $('#ccPlace')?.addEventListener('keydown', e => { if (e.key === 'Enter') saveConcertPlace(); });
  }
  $('#settings').classList.remove('hidden');
  $('#themePanel').classList.add('hidden'); $('#userMenu').classList.add('hidden');
  if (IS_APP) window.amplite.info().then(i => { $('#aboutVer').textContent = ` v${i.version}`; });
  syncControls();
  showTab(tab);
}
function closeSettings() {
  if ($('#settings').classList.contains('hidden')) return;
  $('#settings').classList.add('hidden');
  previewAmp(false);
}

function bindSettings(root) {
  root.addEventListener('change', e => {
    const ns = e.target.closest('[data-nav-show]');
    if (ns) { const hid = new Set(CFG.ui.navHidden || []); ns.checked ? hid.delete(ns.dataset.navShow) : hid.add(ns.dataset.navShow); setK('ui.navHidden', [...hid]); return; }
    if (e.target.id === 'transTo') { setK('ui.transTo', e.target.value); return; }
    if (e.target.id === 'outSel') { setK('audio.device', e.target.value); toast(e.target.value ? `Playing on ${e.target.value}` : 'Playing on Windows’ default output'); return; }
    if (e.target.id === 'ccAlerts') { setK('ui.concerts', { radius: 80, ...(CFG.ui.concerts || {}), alerts: e.target.checked }); return; }
    if (e.target.id === 'ccSfKey') { setlistsMod().then(m => m.saveKey(e.target.value)); return; }
    if (e.target.id === 'ccTmKey') { setK('ui.concerts', { radius: 80, alerts: true, ...(CFG.ui.concerts || {}), tmKey: e.target.value.trim() }); CONCERTS?.reset(); toast(e.target.value.trim() ? 'Concerts will come from Ticketmaster' : 'Concerts will come from Bandsintown'); return; }
    if (!e.target.closest('#taOn, #taRow')) return;
    const cur = { day: 'snow', night: 'midnight', dayAt: '07:00', nightAt: '19:00', ...(CFG.ui.themeAuto || {}) };
    const v = { ...cur, on: $('#taOn').checked, day: $('#taDay').value || cur.day, night: $('#taNight').value || cur.night, dayAt: $('#taDayAt').value || cur.dayAt, nightAt: $('#taNightAt').value || cur.nightAt };
    S.autoLast = null; setK('ui.themeAuto', v); syncControls();
  });
  root.addEventListener('click', e => {
    const segBtn = e.target.closest('.seg button');
    if (segBtn) { const s = segBtn.parentElement; pill(s, 'button.on', () => setK(s.dataset.k, s.dataset.type === 'num' ? +segBtn.dataset.v : segBtn.dataset.v)); return; }
    const skin = e.target.closest('.skin');
    if (skin) {
      // Picking "Custom" starts from whatever skin was showing, so it's easy to tweak.
      if (skin.dataset.skin === 'custom' && CFG.amp.skin !== 'custom' && SKINS[CFG.amp.skin]?.lcd) {
        const { name, ...cols } = SKINS[CFG.amp.skin]; CFG.amp.colors = { ...CFG.amp.colors, ...cols };
      }
      setK('amp.skin', skin.dataset.skin); skinFlicker(ampEl.querySelector('.amp-lcd')); return;
    }
    const ac = e.target.closest('[data-accent]');
    if (ac) { wipe(e, () => { setK('ui.accent', ac.dataset.accent); applyAmp(); }); return; }
    if (e.target.closest('#setThemes') && themeClick(e, () => { syncControls(); applyAmp(); })) return;
    if (e.target.closest('#setLooks') && lookClick(e)) return;
    if (e.target.closest('#ampReset')) { CFG.amp = clone(AMP_DEFAULTS); store.set('cfg', CFG); applyAmp(); syncControls(); toast('Mini amp reset'); return; }
    if (e.target.closest('#engRestart')) { window.amplite.engineRestart(); toast('Restarting audio engine…'); return; }
    if (e.target.closest('#engRelink')) { window.amplite.engineRestart({ forget: true }); toast('Re-linking — approve Amplite in your browser.'); return; }
    if (e.target.closest('#aboutUpd')) { $('#updBtn').click(); return; }
    if (e.target.closest('#cidChange')) { store.set('openSetup', true); logout(); return; }
    if (e.target.closest('#engDiag')) { copyDiagnostics(); return; }
    if (e.target.closest('#engDiagSave')) { saveDiagnostics(); return; }
    if (e.target.closest('#aboutDiag')) { saveDiagnostics(); return; }
    if (e.target.closest('#bkSave')) { saveBackup(); return; }
    if (e.target.closest('#bkRestore')) { restoreBackup(); return; }
    if (e.target.closest('#crashOpen')) { window.amplite.crash('open'); return; }
    if (e.target.closest('#crashCopy')) { window.amplite.crash('copy').then(ok => toast(ok ? 'Latest crash report copied.' : 'No crash reports yet.')); return; }
    if (e.target.closest('#aboutNew')) { closeSettings(); whatsNew(true); return; }
    if (e.target.closest('#lfmConnect')) { lastfmConnect(); return; }
    if (e.target.closest('#ccSave')) { saveConcertPlace(); return; }
    const rb = e.target.closest('#ccRadius button');
    if (rb) { pill(rb.parentElement, 'button.on', () => { setK('ui.concerts', { alerts: true, ...(CFG.ui.concerts || {}), radius: +rb.dataset.r }); CONCERTS?.reset(); }); return; }
    if (e.target.closest('#remoteReset')) { window.amplite.remote('reset').then(renderRemote); return; }
    if (e.target.closest('#remoteCopy')) { navigator.clipboard.writeText($('#remoteUrl')?.textContent || '').then(() => copied($('#remoteCopy'))); return; }
    if (e.target.closest('#lfmDisconnect')) { window.amplite.lastfm('disconnect').then(r => renderLastfm(r.state)); return; }
    if (e.target.closest('#lfmEdit')) { renderLastfm(null, true); return; }
    if (e.target.closest('#engRetry')) { store.del(refusedKey()); store.del(webKey()); S.lastMode = playMode(); window.amplite.engineRestart(); renderEngine(); updatePlayerUI(); toast('Trying the built-in engine again…'); }
  });
  root.addEventListener('change', e => {
    const el = e.target;
    if (el.dataset.k && el.type === 'checkbox') setK(el.dataset.k, el.checked);
    if (el.id === 'discordId') setK('ui.discordAppId', el.value.trim());
    if (el.id === 'lfmOn') window.amplite.lastfm('on', { on: el.checked }).then(r => renderLastfm(r.state));
  });
  root.addEventListener('input', e => {
    const el = e.target;
    if (el.dataset.k && el.type === 'range') setK(el.dataset.k, +el.value);
    if (el.dataset.color) { CFG.amp.colors[el.dataset.color] = el.value; setK('amp.skin', 'custom'); }
    if (el.id === 'accentPick') { setK('ui.accent', el.value); S.vizGrad = null; }
  });
  bindEq(root);
  $('#setTabs').onclick = e => { const b = e.target.closest('[data-tab]'); if (b) showTab(b.dataset.tab); };
  $('#settings').addEventListener('click', e => { if (e.target.id === 'settings' || e.target.closest('[data-close-settings]')) closeSettings(); });
}

/* ---------------- updates (desktop app) ---------------- */
const U = { state: 'idle', version: '', manual: false };
function renderUpdate() {
  const b = $('#updBtn'); if (!b) return;
  b.className = 'upd-pill';
  const v = 'v' + U.version;
  switch (U.state) {
    case 'checking': b.textContent = 'Checking for updates…'; b.classList.add('busy'); break;
    case 'downloading': b.textContent = `Downloading update${U.percent != null ? ` ${U.percent}%` : '…'}`; b.classList.add('busy'); break;
    case 'ready': b.textContent = `Update ${U.next} ready — restart`; b.classList.add('ready'); b.title = 'Restart to install'; break;
    case 'error': b.textContent = `${v} · update failed`; b.classList.add('err'); b.title = U.message || ''; break;
    default: b.textContent = v; b.title = 'Check for updates';
  }
}
function initUpdates() {
  window.amplite.info().then(i => { U.version = i.version; $('#verLine').textContent = `Amplite v${i.version}`; renderUpdate(); });
  window.amplite.onUpdate(s => {
    if (s.state === 'downloading' && s.version) U.next = 'v' + s.version;
    if (s.state === 'ready') U.next = 'v' + s.version;
    U.percent = s.percent ?? (s.state === 'downloading' ? U.percent : null);
    U.message = s.message;
    U.state = s.state === 'latest' ? 'idle' : s.state;
    if (U.manual && s.state === 'latest') toast(`You're on the latest version (v${U.version}).`);
    if (U.manual && s.state === 'error') toast('Update check failed: ' + (s.message || 'unknown error'));
    if (s.state === 'ready') toast(`Amplite ${U.next} is ready — click the update button in the title bar to restart.`);
    if (s.state !== 'checking') U.manual = false;
    renderUpdate();
  });
  const check = () => {
    if (U.state === 'ready') return window.amplite.installUpdate();
    if (U.state === 'checking' || U.state === 'downloading') return;
    U.manual = true; window.amplite.checkUpdate();
  };
  $('#updBtn').onclick = check;
  $('#updMenuBtn').onclick = check;
}

/* ---------------- speed: prefetch on hover, adaptive polling ---------------- */
const PREFETCH = {
  playlist: id => [api(`/playlists/${id}`), api(`/playlists/${id}/items`, { query: { limit: 50, offset: 0 } })],
  album: id => [api(`/albums/${id}`)],
  artist: id => rateLimited() ? [] : [api(`/artists/${id}`), api(`/artists/${id}/albums`, { query: relQuery('album') }), api(`/artists/${id}/albums`, { query: relQuery('single') })],
  liked: () => [api('/me/tracks', { query: { limit: 50, offset: 0 } })],
};
function bindPrefetch() {
  let t, last = '';
  document.addEventListener('mouseover', e => {
    const el = e.target.closest('[data-open]'); if (!el) return;
    const v = el.dataset.open; if (v === last) return;
    clearTimeout(t);
    t = setTimeout(() => {
      last = v;
      const i = v.indexOf(':'), kind = v.slice(0, i), id = v.slice(i + 1);
      try { PREFETCH[kind]?.(id)?.forEach(p => p.catch(() => {})); } catch {}
    }, 90);
  }, { passive: true });
}
// Poll fast while music is playing and someone can see it, slowly otherwise.
function schedulePoll() {
  const visible = !mainHidden() || ampOpen();
  const playing = S.now && !S.now.paused;
  // On Amplite's own engine, song changes are announced by the engine itself, so checking in less often is enough.
  const onEngine = playing && S.engine?.state === 'ready' && S.now?.device === S.engine?.name;
  let ms = !visible ? 15000 : onEngine ? 6000 : playing ? 3000 : 4000;
  // Check right when the current song should end, so the next one shows up immediately
  // (only while Spotify is answering; otherwise this would spin every 400 ms).
  if (playing && visible && S.now.duration && Date.now() - (S.pollOkAt || 0) < 10000) ms = Math.min(ms, Math.max(1000, S.now.duration - pos() + 400));
  // Offline / signed out: back off up to a minute.
  if (S.pollFails) ms = Math.min(60000, 3000 * 2 ** Math.min(S.pollFails, 5));
  clearTimeout(S.pollT);
  S.pollT = setTimeout(async () => { await poll(); schedulePoll(); }, ms);
}
// In the background (another app focused, e.g. a game), decorative loops pause so Amplite doesn't keep
// redrawing behind it. Playback, the progress and the mini amp are unaffected.
{
  let bgT = 0;
  const setBg = on => { clearTimeout(bgT); if (on) bgT = setTimeout(() => document.documentElement.classList.add('bg-idle'), 1500); else document.documentElement.classList.remove('bg-idle'); };
  window.addEventListener('blur', () => setBg(true));
  window.addEventListener('focus', () => setBg(false));
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (S.markDirty) markPlaying(); poll(); schedulePoll(); startViz(); plCheck(); } else trimSoon(4000); });
// Playlists made elsewhere (your phone, another app) show up when you come back to Amplite.
// Amplite closes to the tray, so without this the list stayed as it was when Amplite started.
function plCheck() {
  if (!S.plAt || Date.now() - S.plAt < 60000 || document.hidden || rateLimited()) return;
  S.plAt = Date.now();
  purgeCache(/\/me\/playlists/); loadPlaylists(true).catch(() => {});
}
window.addEventListener('focus', plCheck);
setInterval(plCheck, 10 * 60000);

/* ---------------- boot ---------------- */
function showLogin(err, openSetup) {
  $('#app').classList.add('hidden');
  $('#login').classList.remove('hidden');
  $('#redirectUri').textContent = REDIRECT_URI;
  const own = ownClientId(), id = clientId();
  $('#loginUsing').textContent = own ? `Using your Spotify app (…${id.slice(-6)})` : '';
  $('#cidInput').value = own ? id : '';
  $('#cidReset').classList.toggle('hidden', !own);
  if (openSetup || store.get('openSetup')) { store.del('openSetup'); $('#ownApp').open = true; }
  if (err) { $('#loginErr').textContent = err; $('#loginErr').classList.remove('hidden'); }
}
function bindLoginSetup() {
  $('#copyRedirect').onclick = async () => {
    try { await navigator.clipboard.writeText(REDIRECT_URI); copied($('#copyRedirect')); } catch {}
  };
  $('#cidForm').onsubmit = e => {
    e.preventDefault();
    const raw = $('#cidInput').value.trim(), err = $('#cidErr');
    // Client IDs are 32 hex characters. Catch the usual mix-up: pasting the Client *secret* looks the same, so say so.
    if (!/^[0-9a-f]{32}$/i.test(raw)) { err.textContent = 'That doesn’t look like a Client ID. It’s 32 letters and numbers, shown at the top of your app’s page on the dashboard.'; err.classList.remove('hidden'); return; }
    err.classList.add('hidden');
    switchClientId(raw.toLowerCase());
    login();
  };
  $('#cidReset').onclick = () => { switchClientId(null); showLogin(); };
}
// A login belongs to one Spotify app, so switching apps signs out first.
function switchClientId(id) {
  if ((id || null) === (store.get('clientId') || null)) return;
  store.del('token');
  try { Object.keys(localStorage).filter(k => k.startsWith('amplite:swr:')).forEach(k => localStorage.removeItem(k)); } catch {}
  apiCache.clear();
  if (id) store.set('clientId', id); else store.del('clientId');
}

// Images fade in when they arrive instead of popping in (one listener for the whole app); broken ones stay hidden.
// Images that finished loading before they were put on the page are shown straight away.
document.addEventListener('load', e => { const t = e.target; if (t?.tagName === 'IMG') t.classList.add('in'); }, true);
const imgSeen = new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) {
  if (n.tagName === 'IMG') { if (n.complete && n.naturalWidth) n.classList.add('in'); }
  else if (n.firstElementChild) for (const i of n.getElementsByTagName('img')) if (i.complete && i.naturalWidth) i.classList.add('in');
} });
for (const id of ['view', 'drawer']) { const r = document.getElementById(id); if (r) imgSeen.observe(r, { childList: true, subtree: true }); }
async function boot() {
  if (IS_APP) {
    try { S.appVersion = (await window.amplite.info()).version; } catch {}
    document.documentElement.classList.add('is-app');
    window.amplite.onMedia(cmd => {
      // From the tray, media keys and the Stream Deck plugin: "vol:+5" = volume +5 %, "seek:-10000" = back 10 s.
      const q = /^eq:([a-z]+)$/.exec(cmd);
      if (q) { eqCommand(q[1]); return; }
      const abs = /^(vol|seek):=(\d+)$/.exec(cmd);
      if (abs && abs[1] === 'vol') { setVolume(Math.min(100, +abs[2]) / 100); syncVolume(); volRing($('#muteBtn'), S.volume); return; }
      if (abs && abs[1] === 'seek') { if (S.now?.duration) seek(Math.min(S.now.duration - 1000, +abs[2])); return; }
      const m = /^(vol|seek):([+-]\d+)$/.exec(cmd);
      if (m && m[1] === 'vol') { setVolume(S.volume + +m[2] / 100); syncVolume(); volRing($('#muteBtn'), S.volume); return; }
      if (m && m[1] === 'seek') { if (S.now?.duration) seek(Math.max(0, Math.min(S.now.duration - 1000, pos() + +m[2]))); return; }
      if (cmd === 'fullscreen-off') return closeFull(true);
      if (cmd === 'fullscreen') return toggleFull();
      if (cmd === 'desklyrics') return toggleDeskLyrics();
      if (cmd === 'desklyrics-lock') return setK('ui.dlLocked', true);
      if (cmd === 'desklyrics-unlock') return setK('ui.dlLocked', false);
      if (cmd === 'settings') return openSettings('general');
      ({ toggle: togglePlay, next, prev, stop, amp: toggleAmp, like: toggleLike, shuffle: toggleShuffle, repeat: cycleRepeat })[cmd]?.();
    });
    window.amplite.onWindowVisible?.(onWinVisibility);
    window.amplite.onDiscord?.(renderDiscord);
    window.amplite.onLastfm?.(st => { if (!st.waiting) renderLastfm(st); });
    $('[data-amp="popout"]').remove();
    $('[data-amp="close"]').title = 'Back to full player';
    $('.amp-hint').textContent = '';
    initUpdates();
    initCrashReports();
    try { const n = sessionStorage.getItem('restored'); if (n !== null) { sessionStorage.removeItem('restored'); setTimeout(() => toast(`Backup restored${+n ? `, with ${(+n).toLocaleString()} plays added to your history` : ''}.`), 1200); } } catch {}
  }
  $$('[data-i]').forEach(el => el.insertAdjacentHTML('afterbegin', svg(el.dataset.i)));
  $$('[data-logo]').forEach(el => { el.innerHTML = LOGO; });
  A.eq.innerHTML = eqHTML(); bindEq(A.eq);
  // 1.32: the Cinema look and the Liquid Glass color theme made way for the Liquid Glass look.
  if (store.get('look') === 'cinema') { store.set('look', 'glass'); store.del('lookPal:cinema'); }
  if (store.get('theme') === 'glass') { store.set('theme', 'midnight'); S.themeId = 'midnight'; if (!store.get('look') || store.get('look') === 'stock') store.set('look', 'glass'); }
  renderThemes();
  applyLook(store.get('look', 'stock'), null, { save: false });
  bind();
  applyUI();
  PLUS.initPlus({ S, CFG, setK, store, api, toast, esc, svg, img, navigate, addToPlaylist, refreshPlaylists: () => loadPlaylists(), sleep, skip: skipQuiet, queueDrop,
    useEngine, IS_APP, onQueue: () => { if (D.tab === 'queue') setTimeout(renderQueue, 400); },
    onRating: () => { PLUS.paintRateBtn(); const r = $('#infoRate'); if (r && S.now?.uri) r.innerHTML = PLUS.starsHTML(PLUS.ratingOf(S.now.uri)); for (const row of $$('.tracks .trow[data-uri]')) { const b = row.querySelector('.t-rate'), chip = rateChip(row.dataset.uri); if (b) b.outerHTML = chip; else if (chip) { const d = row.querySelector('.tdur'), bpm = d?.querySelector('.t-bpm'); bpm ? bpm.insertAdjacentHTML('afterend', chip) : d?.insertAdjacentHTML('afterbegin', chip); } } },
    onBlocks: () => {
      const b = $('#blkBox'); if (b) b.innerHTML = PLUS.blocksHTML();
      for (const row of $$('.tracks .trow[data-uri]')) {
        const on = PLUS.isBlocked(rowTrack(row));
        if (on && !row.classList.contains('blocked')) strikeOut(row, () => row.classList.toggle('blocked', PLUS.isBlocked(rowTrack(row))));
        else row.classList.toggle('blocked', on);
      }
    } });
  applyAmp();
  syncVolume();

  try { await handleCallback(); } catch (e) { return showLogin(e.message); }
  if (!store.get('token')) return showLogin();

  // Only sign out when Spotify really says so. No internet yet (right after the PC starts), a slow answer
  // or a Spotify hiccup keeps you signed in, and Amplite tries again until it gets through.
  for (let n = 0; ; n++) {
    try { S.me = await api('/me'); break; }
    catch (e) {
      if (e.status === 403) {
        store.del('token');
        return showLogin(ownClientId()
          ? 'Spotify blocked this account. Check that your email is added under User Management in your app on the developer dashboard, and that you have Premium.'
          : 'This Spotify account isn’t on the built-in app’s user list. Set up your own Spotify app below (free, about 5 minutes) and you’re in.', true);
      }
      if (!store.get('token')) return showLogin();
      if (e.signedOut || e.status === 401) { store.del('token'); return showLogin(e.message); }
      if (n) showLogin('Can’t reach Spotify right now. You’re still signed in, and Amplite keeps trying.'); // the first retry is quiet
      const wait = Math.max(Math.min(30000, 1500 * 2 ** n), Math.min(120, e.retryAfter || 0) * 1000);
      await new Promise(res => { const go = () => { clearTimeout(t); removeEventListener('online', go); res(); }, t = setTimeout(go, wait); addEventListener('online', go); });
      if (!store.get('token')) return showLogin(); // you switched Spotify apps meanwhile
    }
  }
  $('#loginErr').classList.add('hidden');

  $('#login').classList.add('hidden');
  $('#app').classList.remove('hidden');
  const name = S.me.display_name || S.me.id;
  $('#userBtn').innerHTML = (img(S.me.images, 32) ? `<img src="${esc(img(S.me.images, 32))}" alt="">` : `<span class="av">${esc(name[0]?.toUpperCase() || '?')}</span>`) + `<span>${esc(name)}</span>`;

  updatePlayerUI();
  if (S.me.product && S.me.product !== 'premium') toast('Heads up: Spotify only allows playback in Amplite on Premium accounts. You can still browse.');
  renderPins(); bindPins(); bindFolders(); bindCtx(); bindDrawer(); bindAddSongs(); bindPlDialog(); bindDrag();
  // Background refreshes: update the sidebar / home if Spotify returned something new.
  // Registered before the first load so the playlist refresh it starts can't finish unheard.
  let swrPlT = 0;
  swrListeners.push(url => {
    if (url.includes('/me/playlists')) { clearTimeout(swrPlT); swrPlT = setTimeout(() => loadPlaylists(), 150); }
    else if (/recently-played|top\/tracks/.test(url) && S.cur?.name === 'home') navigate('home', '', false);
  });
  await loadPlaylists();
  navigate('home');
  if (IS_APP) initEngine(); else initSDK();
  nrBadge(); nrSchedule(); dmSchedule();
  if (IS_APP) {
    // 1.46: concerts near you, smart playlists refreshing themselves, and amplite://listen links.
    setTimeout(() => { if (CFG.ui.concerts?.lat || store.get('concerts:' + (S.me?.id || ''), null)) concertsMod().then(c => { c.badge(); c.schedule(); }); }, 25000);
    if (store.get('smart', [])?.length) smartMod().then(m => m.schedule(smartCtx()));
    window.amplite.onAppLink?.(l => openTogether(l));
    window.amplite.startupLink?.().then(l => { if (l) setTimeout(() => openTogether(l), 1500); }).catch(() => {});
  }
  setTimeout(() => whatsNew(), 2500);
  if (IS_APP && (await window.amplite.startupMode()) === 'amp') setTimeout(() => toggleAmp(), 600);
  poll();
  schedulePoll();
  bindPrefetch();
  initTilt(); initScrollNames(); initRipple();
  new ResizeObserver(drawListsSoon).observe($('#view'));
  setInterval(tickBar, 250);
  startViz();
}

boot();
