import { sampleThread } from './motion.js';
// The sample finder, in the song's About panel: which songs this one samples, and which songs
// sampled it. The links come from MusicBrainz, the open music database anyone can add to, so well-known
// samples are usually there and obscure ones may not be. Loaded the first time the panel shows a song.
export async function fillSamples(box, n, X) { // X: { api, esc, svg, toast, resolveRec, playUris, still }
  const { esc, svg } = X;
  box.innerHTML = `<h4>Samples</h4><p class="muted small-note smp-wait">Looking for samples…</p>`;
  let isrc = '';
  if (n.id) isrc = (await X.api(`/tracks/${n.id}`, { bg: true, query: { market: 'from_token' } }).catch(() => null))?.external_ids?.isrc || '';
  if (!X.still()) return;
  const r = await window.amplite.extras('samples', { isrc, title: n.name, artist: (n.artists || []).map(a => a.name).join(', ') }).catch(e => ({ ok: false, error: e.message }));
  if (!X.still()) return;
  if (!r?.ok) { box.innerHTML = `<h4>Samples</h4><p class="muted small-note">Couldn’t look up samples right now${r?.error ? ` (${esc(r.error)})` : ''}.</p>`; return; }
  const list = [...r.samples.map(x => ({ ...x, dir: 'in' })), ...r.sampledBy.map(x => ({ ...x, dir: 'out' }))];
  if (!list.length) { box.innerHTML = `<h4>Samples</h4><p class="muted small-note">No samples on record for this song${r.found ? '' : ', or it isn’t in MusicBrainz yet'}.</p>`; return; }
  const row = (x, i) => `<button class="smp-row" data-smp="${i}" title="Play ${esc(x.title)}">${svg('play')}<span><b>${esc(x.title)}</b><small>${esc(x.artist || 'Unknown artist')}${x.year ? ` · ${x.year}` : ''}</small></span></button>`;
  const group = (dir, title) => { const rows = list.map((x, i) => x.dir === dir ? row(x, i) : '').join(''); return rows ? `<div class="smp-group"><div class="smp-kind">${title}</div><div class="smp-list"><i class="smp-line" aria-hidden="true"></i>${rows}</div></div>` : ''; };
  box.innerHTML = `<h4>Samples</h4>${group('in', 'This song samples')}${group('out', 'Sampled in')}<p class="smp-src">From MusicBrainz</p>`;
  box.querySelectorAll('.smp-list').forEach(sampleThread);
  box.addEventListener('click', async e => {
    const b = e.target.closest('[data-smp]'); if (!b) return;
    const x = list[+b.dataset.smp]; b.disabled = true;
    const t = await X.resolveRec(x.artist, x.title).catch(() => null);
    b.disabled = false;
    if (t?.uri) X.playUris([t.uri], 0); else X.toast(`Couldn’t find ${x.title} on Spotify.`);
  });
}
