// Amplite audio engine: a bundled librespot (open-source Spotify Connect player).
// Streams at 320 kbps (Spotify "Very high") and outputs 32-bit float audio.
// It shows up as the Spotify Connect device "Amplite", and the UI drives it through the Web API.
const { spawn, execFile } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { app } = require('electron');

// One name per computer, so two PCs on the same Spotify account never get mixed up.
const host = (os.hostname() || 'PC').replace(/\.local$/i, '').slice(0, 24);
const DEVICE_NAME = `Amplite (${host})`;
const redact = l => l.replace(/(code|state|code_challenge|access_token|token)=[^&\s]+/gi, '$1=…');

// The engine reads this file while we write it. The text is always the same length and goes over the old one,
// so the engine never finds the file empty (which could make it miss a volume change).
function writeInPlace(file, text) {
  let fd; try { fd = fs.openSync(file, 'r+'); } catch { fs.writeFileSync(file, text); return; }
  try { if (fs.fstatSync(fd).size > text.length) fs.ftruncateSync(fd, text.length); fs.writeSync(fd, text, 0); } finally { fs.closeSync(fd); }
}
class Engine {
  constructor(send) {
    this.send = send;          // (state) => void, forwards status to the UI
    this.proc = null;
    this.state = 'off';        // off | starting | auth | ready | error | missing
    this.detail = '';
    this.restarts = 0;
    this.quitting = false;
    this.volume = 60;
    this.bitrate = 320;      // 96 | 160 | 320 kbps
    this.normalise = false;
    this.user = null;          // Spotify username the engine signed in as
    this.logs = [];            // last 300 log lines, for diagnostics
    this.format = null;        // file format actually being streamed, e.g. OGG_VORBIS_320
    this.junk = 0;             // undecodable-audio warnings for the current track
    this.keyFails = 0;         // tracks Spotify refused to give a decryption key for
    this.keyRefused = false;   // true once Spotify has clearly refused keys to this account
    this.okTracks = 0;         // songs that loaded with a key this run: proof the account isn't refused
    this.curKeyFailed = false; // the song being loaded right now had a key problem
  }

  configure({ volume, bitrate, normalise } = {}) {
    if (Number.isFinite(volume)) this.setVolume(volume);
    const changed = (bitrate && bitrate !== this.bitrate) || (normalise !== undefined && !!normalise !== this.normalise);
    if ([96, 160, 320].includes(bitrate)) this.bitrate = bitrate;
    if (normalise !== undefined) this.normalise = !!normalise;
    return changed;
  }

  get bin() {
    const exe = process.platform === 'win32' ? 'librespot.exe' : 'librespot';
    const candidates = [
      path.join(process.resourcesPath || '', 'bin', exe),
      path.join(__dirname, 'bin', exe),
    ];
    return candidates.find(p => { try { return fs.statSync(p).isFile(); } catch { return false; } });
  }

  get cacheDir() { return path.join(app.getPath('userData'), 'engine'); }
  get volFile() { return path.join(app.getPath('userData'), 'engine', 'volume.txt'); }
  // Amplite's volume slider, applied inside the engine (see amplite_vol.rs in the patch) so it changes
  // instantly while dragging. Spotify's own volume for this device stays at 100%.
  setVolume(v) {
    v = Math.max(0, Math.min(100, Number(v))); if (!Number.isFinite(v)) return;
    this.volume = v;
    try { fs.mkdirSync(path.dirname(this.volFile), { recursive: true }); writeInPlace(this.volFile, (v / 100).toFixed(4) + '\n'); } catch (e) { this.log('volume write failed: ' + e.message); }
  }
  get eqFile() { return path.join(app.getPath('userData'), 'engine', 'eq.txt'); }
  // Writes the EQ settings the patched engine re-reads live (see patches/librespot-amplite.patch).
  setEq({ enabled = false, preamp = 0, gains = [] } = {}) {
    const g = Array.from({ length: 10 }, (_, i) => Number(gains[i]) || 0);
    try { fs.mkdirSync(path.dirname(this.eqFile), { recursive: true }); fs.writeFileSync(this.eqFile, `${enabled ? 1 : 0} ${Number(preamp) || 0} ${g.join(' ')}\n`); } catch (e) { this.log('eq write failed: ' + e.message); }
  }
  get fadeFile() { return path.join(app.getPath('userData'), 'engine', 'fade.txt'); }
  // Crossfade length in seconds (0 = off: songs still run straight into each other, gapless).
  // The patched engine re-reads it every second (see amplite_fade.rs), so no restart is needed.
  // With Auto DJ, a plan for the song playing now goes after it: how fast it plays during the blend (so its
  // beat matches the next song's), the next song's tempo (0 = unknown) and whether the bass swaps over.
  setFade(secs, dj = null) {
    const v = Math.max(0, Math.min(12, Number(secs) || 0));
    let line = v.toFixed(1).padStart(4, '0');
    if (dj && /^spotify:(track|episode):[A-Za-z0-9]{22}$/.test(dj.uri || '')) {
      const rate = Math.max(0.93, Math.min(1.07, Number(dj.rate) || 1)), bpm = Number(dj.bpm) >= 40 && Number(dj.bpm) <= 250 ? Number(dj.bpm) : 0;
      line += ` ${dj.uri} ${rate.toFixed(4)} ${bpm.toFixed(2).padStart(6, '0')} ${dj.swap ? 1 : 0}`;
    }
    try { fs.mkdirSync(path.dirname(this.fadeFile), { recursive: true }); writeInPlace(this.fadeFile, line + '\n'); } catch (e) { this.log('fade write failed: ' + e.message); }
  }
  get beatFile() { return path.join(app.getPath('userData'), 'engine', 'beat.txt'); }
  // Whether the engine sends what the music looks like (amplite_beat.rs). Only while something on screen shows it.
  setBeat(on) { try { fs.mkdirSync(path.dirname(this.beatFile), { recursive: true }); writeInPlace(this.beatFile, on ? '1\n' : '0\n'); } catch (e) { this.log('beat write failed: ' + e.message); } }
  get deviceFile() { return path.join(app.getPath('userData'), 'engine', 'device.txt'); }
  // Which speakers or headphones to play on ('' = Windows' default). The engine moves to it live.
  setDevice(name) {
    const v = String(name || '').replace(/[\r\n]/g, '').slice(0, 200);
    this.device = v;
    try { fs.mkdirSync(path.dirname(this.deviceFile), { recursive: true }); const tmp = this.deviceFile + '.tmp'; fs.writeFileSync(tmp, v + '\n'); fs.renameSync(tmp, this.deviceFile); } catch (e) { this.log('device write failed: ' + e.message); }
  }
  // The outputs Windows has right now, asked of a short-lived copy of the engine. Reused for 3 s.
  listDevices() {
    const bin = this.bin;
    if (!bin) return Promise.resolve({ ok: false, devices: [] });
    if (this.devList && Date.now() - this.devList.at < 3000) return this.devList.p;
    const p = new Promise(res => execFile(bin, ['--backend', 'rodio', '--device', '?'], { windowsHide: true, timeout: 8000, maxBuffer: 1 << 20 }, (_e, out = '') => {
      const lines = String(out).split(/\r?\n/), devices = []; let def = '', part = '';
      for (const l of lines) {
        if (/^Default Audio Device:/.test(l)) { part = 'def'; continue; }
        if (/^Other Available Audio Devices:/.test(l)) { part = 'other'; continue; }
        const m = l.match(/^  (\S.*)$/); if (!m || !part || /^\[/.test(m[1])) continue;
        if (part === 'def' && !def) def = m[1].trim(); else if (part === 'other') devices.push(m[1].trim());
      }
      res({ ok: true, def, devices: [...new Set([def, ...devices].filter(Boolean))], current: this.device || '' });
    }));
    this.devList = { at: Date.now(), p };
    return p;
  }
  get hasLogin() { return fs.existsSync(path.join(this.cacheDir, 'credentials.json')); }

  set(state, detail = '') {
    this.state = state; this.detail = detail;
    this.send(this.status());
  }

  status() { return { state: this.state, detail: this.detail, name: DEVICE_NAME, bitrate: this.bitrate, normalise: this.normalise, hasLogin: this.hasLogin, user: this.user, running: !!this.proc, keyRefused: this.keyRefused, keyFails: this.keyFails, okTracks: this.okTracks, format: this.format, streamKbps: this.format ? +(this.format.match(/(\d+)$/) || [])[1] || null : null }; }

  // Collapses repeats (e.g. thousands of decoder warnings) so the diagnostics stay readable.
  log(line) {
    const msg = redact(line).slice(0, 400), key = msg.replace(/^\[[^\]]*\]\s*/, '').replace(/\d+/g, '#');
    const last = this.logs[this.logs.length - 1];
    if (last && this.lastKey === key) { this.repeat = (this.repeat || 1) + 1; this.logs[this.logs.length - 1] = msg + `  (×${this.repeat})`; return; }
    this.lastKey = key; this.repeat = 1;
    this.logs.push(msg); if (this.logs.length > 300) this.logs.splice(0, this.logs.length - 300);
  }

  // `wanted` is the single source of truth for "should the engine be running".
  // start() turns it on; stop() turns it off and cancels any pending auto-restart.
  start() {
    this.wanted = true; this.quitting = false;
    clearTimeout(this.restartTimer);
    if (this.proc || this.cleaning) return; // cleaning: start() runs again when it's done
    const bin = this.bin;
    if (!bin) return this.set('missing', 'Engine not bundled with this build');
    // An engine left over from a crash or an update (Windows doesn't end child processes with
    // their parent) would hold the login port and the device name. Clear it out once per launch.
    if (process.platform === 'win32' && !this.cleaned) {
      this.cleaned = this.cleaning = true;
      this.set('starting', 'Connecting…');
      execFile('taskkill', ['/F', '/T', '/IM', path.basename(bin)], { windowsHide: true }, () => {
        setTimeout(() => { this.cleaning = false; if (this.wanted && !this.proc) this.start(); }, 300);
      });
      return;
    }
    fs.mkdirSync(this.cacheDir, { recursive: true });
    const args = [
      '--name', DEVICE_NAME,
      '--device-type', 'computer',
      '--bitrate', String(this.bitrate),
      '--format', 'F32',
      '--backend', 'rodio',
      '--cache', this.cacheDir,
      '--system-cache', this.cacheDir,
      '--cache-size-limit', '1G',
      '--initial-volume', '100',
      '--volume-ctrl', 'log',
      '--autoplay', 'on',
      '--enable-oauth',
      '--oauth-port', '5588',
    ];
    if (this.normalise) args.push('--enable-volume-normalisation');
    this.keyFails = 0; this.keyRefused = false; this.format = null; this.junk = 0;
    this.set('starting', this.hasLogin ? 'Connecting…' : 'Waiting for one-time approval');
    this.setBeat(this.beatOn);
    this.setVolume(this.volume); // make sure the engine starts at the slider's level
    const p = spawn(bin, args, { windowsHide: true, env: { ...process.env, RUST_LOG: 'info', AMPLITE_EQ_FILE: this.eqFile, AMPLITE_VOL_FILE: this.volFile, AMPLITE_FADE_FILE: this.fadeFile, AMPLITE_DEVICE_FILE: this.deviceFile, AMPLITE_BEAT_FILE: this.beatFile } });
    this.proc = p;
    this.log(`--- start ${new Date().toISOString()} · ${path.basename(bin)} ${args.filter(a => !a.includes(path.sep)).join(' ')}`);
    const onLine = line => {
      if (!line.trim() || this.proc !== p) return; // ignore output from an engine we've already replaced
      // What's coming out of the speakers right now (amplite_pos.rs). Every few seconds, so it stays out of the log.
      if (line.startsWith('AMPLITE_BEAT ')) {
        const now = Date.now(), beat = line.slice(13).split(' ').map(x => { const i = x.indexOf(':'); return [now + +x.slice(0, i), x.slice(i + 1)]; });
        this.send({ beat }); return;
      }
      const at = line.match(/^AMPLITE_POS (\S*) (-?\d+)$/);
      if (at) { this.send({ pos: { uri: at[1], ms: +at[2], at: Date.now() } }); return; }
      this.log(line);
      const who = line.match(/Authenticated as '([^']+)'/i);
      if (/Browse to:/i.test(line)) this.set('auth', 'Approve Amplite in your browser (one time only)');
      else if (who) { this.user = who[1]; this.restarts = 0; this.set('ready', `Ready · ${this.bitrate} kbps`); }
      else if (/Amplite format: (\w+)/.test(line)) {
        this.format = line.match(/Amplite format: (\w+)/)[1]; this.junk = 0;
        this.send(this.status());
      }
      else if (/connection (to (the )?server )?(was )?(closed|lost|reset)|session (is )?(invalid|lost|closed)|reconnect/i.test(line)) { this.drops = (this.drops || 0) + 1; this.log('!!! Amplite: the engine lost its connection to Spotify (' + this.drops + ' this run)'); }
      else if (/Loading <.*> with Spotify URI/.test(line)) { this.curKeyFailed = false; this.loadingAt = Date.now(); this.send({ ...this.status(), loading: this.loadingAt }); } // a new song: the UI refreshes now instead of waiting for its next check
      else if (/<.*> \(\d+ ms\) loaded/.test(line)) { if (!this.curKeyFailed) { this.okTracks++; if (this.okTracks === 1) this.send(this.status()); } }
      else if (/symphonia_bundle_mp3.*(skipping junk|invalid mpeg)/i.test(line)) {
        if (++this.junk === 40) { this.log('!!! Amplite: this track came as an MP3 the engine could not decode (it will be skipped).'); this.keyFail(); }
      }
      else if (/error audio key|Unable to load key|audio key (response )?(error|timeout)|refused the audio key/i.test(line)) { this.curKeyFailed = true; this.keyFail(); }
      else if (/PremiumAccountRequired|premium account required|requires? (a )?premium/i.test(line)) this.set('error', 'This Spotify account isn’t Premium. Spotify only allows playback in apps like Amplite on Premium accounts.');
      else if (/Failed to get Spotify access token|Bad credentials|Login failed/i.test(line)) this.set('error', line.replace(/^.*?\]\s*/, '').slice(0, 160));
      if (process.env.AMPLITE_ENGINE_DEBUG) console.log('[engine]', line);
    };
    let buf = '';
    const feed = d => { buf += d.toString(); const lines = buf.split(/\r?\n/); buf = lines.pop(); lines.forEach(onLine); };
    p.stdout.on('data', feed);
    p.stderr.on('data', feed);
    p.on('error', e => { if (this.proc !== p) return; this.proc = null; this.log('spawn error: ' + e.message); this.set('error', e.message); });
    p.on('exit', (code, signal) => {
      this.log(`--- exit code ${code}`);
      if (this.proc !== p) return; // an old engine finishing after a restart: ignore it
      this.proc = null;
      if (this.quitting || !this.wanted) return;
      // It stopped by itself: save a crash report, unless it's a problem the app already shows
      // (login refused, not Premium), which ends the engine on purpose.
      if (code !== 0 && !(this.state === 'error' || this.state === 'auth')) {
        try { require('./crash').save('engine', `stopped by itself (exit code ${code}${signal ? ', ' + signal : ''})`); } catch {}
      }
      // Bad cached login: clear it so the next start asks again.
      if (code && this.state === 'error' && /credentials/i.test(this.detail)) {
        try { fs.rmSync(path.join(this.cacheDir, 'credentials.json'), { force: true }); } catch {}
      }
      if (this.restarts < 5) {
        const wait = 1000 * 2 ** this.restarts++;
        this.set('starting', 'Restarting engine…');
        this.restartTimer = setTimeout(() => { if (this.wanted && !this.proc) this.start(); }, wait);
      } else this.set('error', `Engine stopped (code ${code}). Use Restart in Settings → Audio.`);
    });
  }

  // Resolves once the process has really exited (Windows can take a moment).
  // Spotify sometimes refuses decryption keys to librespot for certain Premium accounts
  // (librespot #1649 / #1735). After two refused tracks we tell the UI to switch to the Spotify app.
  // A refused account never gets a single key, so once any song has loaded properly, later key
  // errors are just network hiccups (or a second engine fighting this one) and don't count.
  keyFail() {
    this.keyFails++;
    if (this.keyFails >= 2 && this.okTracks === 0 && !this.keyRefused) { this.keyRefused = true; this.log('!!! Amplite: Spotify is refusing audio keys for this account; switching to the Spotify app.'); }
    this.send(this.status());
  }

  stop() {
    this.quitting = true; this.wanted = false;
    clearTimeout(this.restartTimer);
    const p = this.proc; this.proc = null;
    if (!p) return Promise.resolve();
    return new Promise(res => {
      const t = setTimeout(() => { try { p.kill('SIGKILL'); } catch {} res(); }, 3000);
      p.once('exit', () => { clearTimeout(t); res(); });
      try { p.kill(); } catch { clearTimeout(t); res(); }
    });
  }

  async restart({ forget = false } = {}) {
    if (this.restarting) return; this.restarting = true;
    await this.stop();
    if (forget) { this.user = null; try { fs.rmSync(path.join(this.cacheDir, 'credentials.json'), { force: true }); } catch {} }
    this.restarts = 0; this.restarting = false;
    this.start();
  }
}

module.exports = { Engine, DEVICE_NAME };
