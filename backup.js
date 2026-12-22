// Backup and restore: your listening history, folders, looks and settings in one file.
// Sign-ins (Spotify, Last.fm), the phone-remote key and crash reports are never put in it.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const HIST = 'history.jsonl', SKIPS = 'skips.jsonl', MAX = 400e6;
// Settings that go in a backup. Everything else the page stores is a sign-in, a cache or about this PC only.
const KEYS = /^(cfg|theme|look|lookPal:[\w-]{1,40}|customThemes|pins|plFolders|friends|volume|libTab|libSort:[\w-]{1,40}|plsSort|plsTab|artTab|nrFilter|sort:[\w:-]{1,80}|statsRange|statsSeeded|statsLastfmImported|wrappedHide|madePls|mixMode|queuePl|aiModel|qkRecent|onboarded)$/;

const lines = f => { let d; try { d = fs.readFileSync(f, 'utf8'); } catch (e) { if (e.code === 'ENOENT') return []; throw e; } const out = []; for (const l of d.split('\n')) { if (!l) continue; try { out.push(JSON.parse(l)); } catch {} } return out; };
const good = r => r && typeof r === 'object' && Number.isFinite(r.ts) && r.ts > 0 && typeof r.title === 'string';
const id = r => `${r.ts}|${r.uri || ''}|${r.uri ? '' : r.title}`;
function settingsOnly(s) {
  const out = {};
  for (const [k, v] of Object.entries(s && typeof s === 'object' ? s : {})) {
    if (!KEYS.test(k) || typeof v !== 'string' || v.length > 5e6) continue;
    try { JSON.parse(v); out[k] = v; } catch {}
  }
  return out;
}

function pack(dir, settings, version) {
  const d = { app: 'Amplite', kind: 'backup', format: 1, version, at: Date.now(), settings: settingsOnly(settings), history: lines(path.join(dir, HIST)).filter(good), skips: lines(path.join(dir, SKIPS)).filter(good) };
  return { data: zlib.gzipSync(JSON.stringify(d)), plays: d.history.length };
}
function unpack(buf) {
  let d;
  try { d = JSON.parse(zlib.gunzipSync(buf, { maxOutputLength: MAX }).toString('utf8')); } catch { throw new Error('That file isn’t an Amplite backup, or it’s damaged.'); }
  if (d?.app !== 'Amplite' || d.kind !== 'backup') throw new Error('That file isn’t an Amplite backup.');
  if (!(d.format <= 1)) throw new Error('That backup was made by a newer Amplite. Update Amplite first.');
  return { at: +d.at || 0, version: String(d.version || ''), settings: settingsOnly(d.settings), history: (Array.isArray(d.history) ? d.history : []).filter(good), skips: (Array.isArray(d.skips) ? d.skips : []).filter(good) };
}
// Writes to a temporary file first, so a failure halfway can't damage what's there.
function writeSafe(f, data) { const t = f + '.tmp'; fs.writeFileSync(t, data); fs.renameSync(t, f); }
// Adds what's missing and keeps everything already on this PC.
function merge(dir, name, add) {
  const f = path.join(dir, name), have = lines(f), seen = new Set(have.map(id)), fresh = add.filter(r => !seen.has(id(r)) && seen.add(id(r)));
  if (fresh.length) writeSafe(f, have.concat(fresh).sort((a, b) => a.ts - b.ts).map(r => JSON.stringify(r)).join('\n') + '\n');
  return fresh.length;
}
const restoreHistory = (dir, b) => { const plays = merge(dir, HIST, b.history); merge(dir, SKIPS, b.skips); return plays; };

module.exports = { pack, unpack, restoreHistory, writeSafe };
