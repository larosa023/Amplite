// Crash reports: when Amplite (the main process, a window, the audio engine or the GPU helper)
// crashes or hits an error nobody caught, a short text report is saved on this PC by itself.
// Nothing is ever sent anywhere: the person opens or copies a report themselves if they want help.
// Reports hold versions, what went wrong and the engine log tail; no passwords, tokens or account data.
const fs = require('fs');
const path = require('path');
const os = require('os');
const { app } = require('electron');

const KEEP = 20;           // newest reports kept on disk
const PER_RUN = 8;         // most crash reports saved in one run, so a loop can't fill the disk
const PAGE_PER_RUN = 5;    // script errors get their own smaller allowance, so they never crowd out a crash
const dir = () => path.join(app.getPath('userData'), 'crash-reports');
const seenFile = () => path.join(dir(), '.seen');
const saved = { crash: 0, page: 0 };
const sigs = new Set();    // the same error is saved once per run
let getEngineLog = () => [];
let onSaved = () => {};

// Strips anything that could sign someone in, and the Windows user name from file paths.
const home = os.homedir();
function clean(s) {
  let t = String(s ?? '');
  if (home) t = t.split(home).join('~').split(home.replace(/\\/g, '/')).join('~');
  return t
    .replace(/(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+/gi, '$1 …')
    .replace(/\b((?:access|refresh|id)?_?token|code|code_verifier|code_challenge|state|client_secret|api_key|apikey|key|secret|password)(["']?\s*[:=]\s*["']?)[^&\s"',}]+/gi, '$1$2…')
    .replace(/\b[A-Za-z0-9_-]{40,}\b/g, '…');
}

function stamp(d = new Date()) {
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}.${p(d.getMinutes())}.${p(d.getSeconds())}`;
}

const KINDS = { main: 'Amplite itself', window: 'A window', engine: 'The audio engine', helper: 'A helper process', page: 'A script error' };

// kind: main | window | engine | helper | page.  what: one-line summary.  detail: stack or extra text.
function save(kind, what, detail = '') {
  try {
    const sig = kind + '|' + String(what).slice(0, 200);
    const bucket = kind === 'page' ? 'page' : 'crash';
    if (sigs.has(sig) || saved[bucket] >= (bucket === 'page' ? PAGE_PER_RUN : PER_RUN)) return null;
    sigs.add(sig); saved[bucket]++;
    fs.mkdirSync(dir(), { recursive: true });
    const now = new Date();
    const lines = [
      `Amplite crash report · ${now.toString()}`,
      `What: ${KINDS[kind] || kind} — ${clean(what)}`,
      `Amplite v${app.getVersion()}${app.isPackaged ? '' : ' (dev)'} · Electron ${process.versions.electron} · Windows ${os.release()} (${process.arch})`,
      `Running for ${Math.round(process.uptime() / 60)} min · memory ${Math.round(process.memoryUsage().rss / 1048576)} MB · free RAM ${Math.round(os.freemem() / 1048576)} MB`,
    ];
    if (detail) lines.push('', '--- details ---', clean(detail).slice(0, 8000));
    try { const log = getEngineLog() || []; if (log.length) lines.push('', '--- engine log (last 40 lines) ---', ...log.slice(-40).map(clean)); } catch {}
    let file = path.join(dir(), `Amplite crash ${stamp(now)} ${kind}.txt`);
    for (let i = 2; fs.existsSync(file); i++) file = path.join(dir(), `Amplite crash ${stamp(now)} (${i}) ${kind}.txt`);
    fs.writeFileSync(file, lines.join('\n') + '\n', 'utf8');
    prune();
    const info = { file, name: path.basename(file), kind, what: clean(what).slice(0, 160), at: now.getTime() };
    try { onSaved(info); } catch {}
    return info;
  } catch { return null; }
}

function prune() {
  try {
    const files = list().map(f => f.file);
    for (const f of files.slice(KEEP)) fs.rmSync(f, { force: true });
  } catch {}
}

// Newest first.
function list() {
  try {
    return fs.readdirSync(dir()).filter(n => /^Amplite crash .*\.txt$/.test(n))
      .map(n => { const file = path.join(dir(), n); return { file, name: n, at: fs.statSync(file).mtimeMs }; })
      .sort((a, b) => b.at - a.at);
  } catch { return []; }
}

const seenAt = () => { try { return +fs.readFileSync(seenFile(), 'utf8') || 0; } catch { return 0; } };
const markSeen = () => { try { fs.mkdirSync(dir(), { recursive: true }); fs.writeFileSync(seenFile(), String(Date.now())); } catch {} };
// Reports the person hasn't been told about yet (e.g. saved just before a crash closed Amplite).
const unseen = () => { const t = seenAt(); return list().filter(r => r.at > t); };
const read = file => { const f = path.resolve(String(file || '')); if (path.dirname(f) !== path.resolve(dir())) return null; try { return fs.readFileSync(f, 'utf8'); } catch { return null; } };

function install({ engineLog, notify } = {}) {
  if (engineLog) getEngineLog = engineLog;
  if (notify) onSaved = notify;
  // Main process: save, then keep running (Electron's default would show a raw error box).
  process.on('uncaughtException', e => save('main', e?.message || String(e), e?.stack || ''));
  process.on('unhandledRejection', e => save('main', 'unhandled: ' + (e?.message || String(e)), e?.stack || ''));
  app.on('child-process-gone', (_e, d) => {
    if (['clean-exit', 'killed'].includes(d.reason)) return;
    save('helper', `${d.type}${d.name ? ' (' + d.name + ')' : ''} ${d.reason}, exit code ${d.exitCode}`);
  });
}

module.exports = { install, save, list, unseen, markSeen, read, dir, clean };
