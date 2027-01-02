// The checks every release has to pass: node test/run.js [part of a check's name]
// They drive the real app against a pretend Spotify (spotify.js). Needs nothing but npm install.
const { open, sleep, DEVICE } = require('./app'), { id, track } = require('./spotify');
const only = process.argv[2]?.toLowerCase(), tests = [], need = (c, why) => { if (!c) throw new Error(why); };
const test = (name, f) => tests.push([name, f]);
const line = A => A.text('#drawerBody .lyrics p.on'), lineNo = async A => +(await line(A))?.match(/\d+/)?.[0];
const off = async A => (await A.shown()) * 200000 - A.sp.heard();
const mark = A => A.errors.length;

test('Playing: the song you click is the one that plays', async A => {
  await A.list(1); await A.row(2);
  need(await A.until(async () => await A.title() === 'Song 2' && A.playing()), 'shows ' + await A.title());
  need(A.sp.cur === 2, 'Spotify plays ' + A.sp.cur);
  await A.click('#view .trow[data-idx="5"] .tnum'); need(await A.until(async () => await A.title() === 'Song 5'), 'second click shows ' + await A.title());
  need(await A.until(() => A.js(() => document.querySelector('#view .trow.playing')?.dataset.idx === '5')), 'the playing row is not marked');
});
test('Playing: clicking several songs quickly ends on the last one', async A => {
  A.sp.slow = 250; for (const i of [1, 7, 3, 9]) { await A.row(i); await sleep(120); }
  need(await A.until(async () => await A.title() === 'Song 9', 8000), 'shows ' + await A.title()); await sleep(1500);
  need(A.sp.cur === 9 && await A.title() === 'Song 9', `Spotify plays ${A.sp.cur}, Amplite shows ${await A.title()}`); A.sp.slow = 0;
});
test('Playing: pause and play keep the spot', async A => {
  await A.click('#playBtn'); need(await A.until(async () => !A.sp.p.playing && !await A.playing()), 'did not pause');
  await sleep(1200); const at = await A.shown(); await sleep(1500); need(Math.abs(await A.shown() - at) < .003, 'the bar moved while paused');
  await A.click('#playBtn'); need(await A.until(async () => A.sp.p.playing && A.playing()), 'did not play again');
  await sleep(2500); need(Math.abs(await off(A)) < 900, `the bar is ${Math.round(await off(A))} ms off`);
});
test('Playing: a fast double press of play ends where you left it', async A => {
  A.sp.slow = 200; for (let i = 0; i < 4; i++) { await A.click('#playBtn'); await sleep(90); } await sleep(3500); A.sp.slow = 0;
  need(A.sp.p.playing === await A.playing(), `Spotify ${A.sp.p.playing ? 'plays' : 'is paused'}, the button says otherwise`); need(A.sp.p.playing, 'four presses should leave it playing');
});
test('Skipping: next and previous', async A => {
  await A.list(1); await A.row(0); await A.until(async () => await A.title() === 'Song 0');
  await A.click('#nextBtn'); need(await A.until(async () => await A.title() === 'Song 1'), 'next shows ' + await A.title());
  await A.click('#prevBtn'); need(await A.until(async () => await A.title() === 'Song 0'), 'previous shows ' + await A.title());
});
test('Skipping: five quick presses land on the right song', async A => {
  A.sp.slow = 180; for (let i = 0; i < 5; i++) { await A.click('#nextBtn'); await sleep(110); }
  need(await A.until(async () => A.sp.cur === 5 && await A.title() === 'Song 5', 9000), `Spotify plays ${A.sp.cur}, Amplite shows ${await A.title()}`); A.sp.slow = 0;
});
test('Skipping: jumping along the bar', async A => {
  const b = await A.w.locator('#seek').boundingBox(), y = b.y + b.height / 2;
  await A.w.mouse.move(b.x + 20, y); await A.w.mouse.down(); await A.w.mouse.move(b.x + b.width * .6, y, { steps: 6 }); await A.w.mouse.up();
  need(await A.until(() => Math.abs(A.sp.heard() / 200000 - .6) < .05), 'Spotify is at ' + A.sp.heard());
  for (let i = 0; i < 12; i++) { await sleep(250); need(Math.abs(await off(A)) < 1200, `the bar jumped ${Math.round(await off(A))} ms away`); }
});
test('Skipping: a song that ends moves on by itself', async A => {
  const P = A.sp.p; P.pos = 197500; P.t = Date.now(); A.sp.onSeek(); await sleep(300);
  need(await A.until(async () => await A.title() === 'Song 6', 9000), 'shows ' + await A.title()); await sleep(1500); need(Math.abs(await off(A)) < 1200, 'the new song starts at the wrong spot');
});
test('Skipping: a refused or failed skip says so and recovers', async A => {
  A.sp.fail = (m, p) => p === '/me/player/next' ? 500 : 0; const was = A.sp.cur; await A.click('#nextBtn'); await sleep(1500);
  need(await A.js(() => !document.querySelector('#toast').classList.contains('hidden')), 'no message'); need(await A.title() === `Song ${was}`, 'shows the wrong song');
  A.sp.fail = null; await A.click('#nextBtn'); need(await A.until(async () => await A.title() === `Song ${was + 1}`), 'the next press did not work');
});
test('Shuffle and repeat', async A => {
  const on = s => A.js(s => document.querySelector(s).classList.contains('on'), s);
  await A.click('#shufBtn'); need(await A.until(async () => A.sp.p.shuffle && on('#shufBtn')), 'shuffle on'); await A.click('#shufBtn'); need(await A.until(async () => !A.sp.p.shuffle && !await on('#shufBtn')), 'shuffle off');
  await A.click('#repBtn'); need(await A.until(() => A.sp.p.repeat === 'context'), 'repeat all'); await A.click('#repBtn'); need(await A.until(() => A.sp.p.repeat === 'track'), 'repeat one');
  const s = A.sp.cur; A.sp.p.pos = 198000; A.sp.p.t = Date.now(); A.sp.onSeek(); await sleep(4000); need(await A.title() === `Song ${s}`, 'the song did not repeat');
  await A.click('#repBtn'); need(await A.until(() => A.sp.p.repeat === 'off'), 'repeat off');
});
test('Playing: works when Spotify refuses plain song lists', async A => {
  A.sp.refuseLists = true; await A.click('.nav-item[data-view="liked"]'); await A.w.waitForSelector('#view .trow[data-idx="2"]'); await sleep(400); await A.row(2);
  need(await A.until(async () => await A.title() === 'Song 9', 9000), 'shows ' + await A.title()); A.sp.refuseLists = false; await A.js(() => localStorage.removeItem('amplite:uriBlocked'));
});
test('Queue: added songs show up, play next and come off the saved list', async A => {
  await A.list(1); await A.row(0); await A.until(async () => await A.title() === 'Song 0'); await A.list(2);
  await A.menu('#view .trow[data-idx="3"]', 'Add to queue'); await sleep(500); await A.menu('#view .trow[data-idx="5"]', 'Add to queue'); await sleep(900);
  await A.click('#queueBtn'); need(await A.until(() => A.js(() => { const t = [...document.querySelectorAll('#drawerBody .q-row')].map(r => r.textContent); return /Song 0/.test(t[0]) && /Song 23/.test(t[1]) && /Song 25/.test(t[2]) && /Song 1\D/.test(t[3]); })), 'the panel lists ' + await A.js(() => [...document.querySelectorAll('#drawerBody .q-row')].slice(0, 4).map(r => r.textContent.trim()).join(' | ')));
  await A.click('#nextBtn'); need(await A.until(async () => await A.title() === 'Song 23'), 'queued song did not play');
  need(await A.until(() => A.js(() => JSON.parse(localStorage.getItem('amplite:savedQueue')).items.length === 1)), 'the played song is still saved');
  need(await A.until(() => A.js(() => /Song 23/.test(document.querySelector('#drawerBody .q-row')?.textContent)), 8000), 'the open panel did not follow'); await A.click('#queueBtn');
});
test('Queue: saves as a playlist', async A => {
  await A.list(1); await A.row(0); await A.until(async () => await A.title() === 'Song 0'); await A.list(2); await A.menu('#view .trow[data-idx="5"]', 'Add to queue'); await sleep(800);
  await A.click('#queueBtn'); await A.w.waitForSelector('[data-q-save]'); await A.click('[data-q-save]');
  need(await A.until(() => Object.entries(A.sp.names).some(([i, n]) => /^Queue/.test(n) && A.sp.lists[i][0] === 0 && A.sp.lists[i][1] === 25)), 'not saved in order'); await A.click('#queueBtn');
});
test('Lyrics: the line being sung is the one lit up', async A => {
  await A.list(1); await A.row(4); await A.until(async () => await A.title() === 'Song 4'); await A.click('#lyricsBtn'); need(await A.until(() => line(A)), 'no line lit'); await sleep(2500);
  for (let i = 0; i < 24; i++) { await sleep(130); const n = await lineNo(A), h = A.sp.heard(); need(n === Math.floor((h + 120) / 2500) || Math.abs((h + 120) % 2500 - (h % 2500 < 1250 ? 0 : 2500)) < 260, `line ${n} at ${h} ms`); }
});
test('Lyrics: still right after jumping and after the next song', async A => {
  await A.js(() => { const s = document.querySelector('#seek'); s.value = s.max * .5; s.dispatchEvent(new Event('input')); s.dispatchEvent(new Event('change')); });
  need(await A.until(async () => Math.abs(await lineNo(A) - A.sp.heard() / 2500) < 1.2 && A.sp.heard() > 90000), `line ${await lineNo(A)} at ${A.sp.heard()}`);
  await A.click('#nextBtn'); need(await A.until(async () => await A.title() === 'Song 5' && await lineNo(A) <= 2, 8000), 'kept the old song’s line: ' + await line(A));
});
test('Lyrics: translation goes under each line', async A => {
  await A.click('#transBtn'); need(await A.until(() => A.js(() => document.querySelectorAll('#drawerBody p.tr').length > 50)), 'no translated lines');
  const n = await lineNo(A); need(Number.isFinite(n), 'the lit line is lost'); await A.click('#transBtn'); await A.click('#lyricsBtn');
});
test('Crossfade: on for a mix, off within an album, and the covers clean up', async A => {
  await A.js(() => { document.querySelector('#settingsBtn').click(); document.querySelector('#setTabs [data-tab="audio"]').click(); const r = document.querySelector('#settings [data-k="audio.fade"]'); r.value = 6; for (const e of ['input', 'change']) r.dispatchEvent(new Event(e, { bubbles: true })); });
  need(await A.until(async () => (await A.calls()).fade.at(-1) === 6), 'the engine was not told'); await A.w.keyboard.press('Escape'); await sleep(400);
  await A.list(1); await A.row(1); need(await A.until(async () => (await A.calls()).fade.at(-1) === 0), 'Song 1 and 2 share an album but would fade');
  await A.row(3); need(await A.until(async () => (await A.calls()).fade.at(-1) === 6), 'Song 3 and 4 are from different albums but would not fade');
  await sleep(4300); A.sp.p.pos = 198500; A.sp.p.t = Date.now(); A.sp.onSeek(); need(await A.until(async () => await A.title() === 'Song 4', 8000), 'did not move on');
  await sleep(8500); need(await A.js(() => !document.querySelector('.mo-old, .mo-blend') && document.querySelectorAll('.player img').length <= 2), 'an old cover was left behind');
});
test('Crossfade: queueing a song from the same album changes its mind', async A => {
  await A.list(1); await A.row(3); need(await A.until(async () => (await A.calls()).fade.at(-1) === 6), 'should fade');
  await A.menu('#view .trow[data-idx="2"]', 'Add to queue'); need(await A.until(async () => (await A.calls()).fade.at(-1) === 0, 5000), 'the queued song is on the same album, so it should run straight on');
  A.sp.p.queue = []; await A.js(() => { const r = document.querySelector('#settings [data-k="audio.fade"]'); r.value = 0; for (const e of ['input', 'change']) r.dispatchEvent(new Event(e, { bubbles: true })); });
});
test('Volume: reaches the engine, and mute comes back', async A => {
  const set = v => A.js(v => { const e = document.querySelector('#vol'); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, v), last = async () => Math.round((await A.calls()).vol.at(-1));
  await set(35); need(await A.until(async () => await last() === 35), 'engine has ' + await last()); await A.click('#muteBtn'); need(await A.until(async () => await last() === 0), 'mute'); await A.click('#muteBtn'); need(await A.until(async () => await last() === 35), 'unmute gives ' + await last());
});
const setFade = (A, v) => A.js(v => { if (!document.querySelector('#settings [data-k="audio.fade"]')) { document.querySelector('#settingsBtn').click(); document.querySelector('#setTabs [data-tab="audio"]').click(); document.querySelector('#settings').close?.(); } const r = document.querySelector('#settings [data-k="audio.fade"]'); r.value = v; for (const e of ['input', 'change']) r.dispatchEvent(new Event(e, { bubbles: true })); }, v);
test('Sleep timer: "End of this song" stops there, with crossfade on too', async A => {
  await setFade(A, 6); await A.list(1); await A.row(3); need(await A.until(async () => (await A.calls()).fade.at(-1) === 6), 'setup');
  await A.click('#sleepBtn'); await sleep(400); await A.js(() => [...document.querySelectorAll('#ctxMenu button, #ctxMenu .menu-item')].find(b => /End of this song/.test(b.textContent)).click()); await sleep(1500);
  A.sp.p.pos = 189000; A.sp.p.t = Date.now(); A.sp.onSeek(); need(await A.until(() => !A.sp.p.playing, 16000), `kept playing, now on Song ${A.sp.cur}`); need(A.sp.cur === 3, 'the next song had started'); await sleep(3000);
  need(Math.round((await A.calls()).vol.at(-1)) === 35, 'the volume did not come back'); need(await A.until(async () => (await A.calls()).fade.at(-1) === 6), 'crossfade did not come back'); await setFade(A, 0);
});
test('Lyrics: a song without any does not keep the old ones', async A => {
  await A.list(2); await A.row(0); await A.click('#lyricsBtn'); need(await A.until(() => line(A)), 'setup'); await A.click('#nextBtn');
  need(await A.until(() => A.js(() => /No lyrics/.test(document.querySelector('#drawerBody').textContent))), 'shows ' + await A.text('#drawerBody')); await A.click('#nextBtn'); need(await A.until(() => line(A)), 'the next song’s lyrics did not show'); await A.click('#lyricsBtn');
});
test('Ratings: a star sticks and shows in the list', async A => {
  await A.list(1); await A.row(2); await A.until(async () => await A.title() === 'Song 2'); await A.w.keyboard.press('Alt+4');
  need(await A.until(() => A.js(() => document.querySelector('#view .trow[data-idx="2"] .t-rate')?.textContent === '★★★★')), 'not in the list'); need(await A.text('#rateBtn b') === '4', 'not on the player');
});
test('Private listening keeps songs out of your history', async A => {
  const count = () => A.js(async () => (await window.amplite.history('read')).items.length), toggle = () => A.click('#privMenuBtn'); await toggle(); await sleep(500); const n = await count();
  await A.list(1); await A.row(0); await A.until(async () => await A.title() === 'Song 0'); A.sp.p.pos = 150000; A.sp.p.t = Date.now(); A.sp.onSeek(); await sleep(1200); await A.click('#nextBtn'); await sleep(2500);
  need(await count() === n, 'a private song was saved'); await toggle();
});
test('Podcasts: an episode starts where you stopped, and the page follows', async A => {
  await A.js(() => { const c = JSON.parse(localStorage.getItem('amplite:cfg')); localStorage.setItem('amplite:epPos', JSON.stringify({ ['ep1'.padEnd(22, 'x')]: [600000, 1800000, Date.now(), 'sh1'.padEnd(22, 'x')] })); });
  await A.js(() => { document.querySelector('#settingsBtn').click(); document.querySelector('#setTabs [data-tab="general"]').click(); document.querySelector('#settings [data-k="ui.podcasts"]').click(); }); await A.w.keyboard.press('Escape'); await sleep(400);
  await A.click('.nav-item[data-view="podcasts"]'); await A.w.waitForSelector('.pod-card'); await A.click('.pod-card'); await A.w.waitForSelector('#podEps .pod-ep'); A.sp.log = []; await A.js(() => document.querySelector('#podEps [data-ep="0"] [data-ep-play]').click()); await sleep(900);
  need(A.sp.lastPlay?.position_ms === 600000, 'asked Spotify for ' + JSON.stringify(A.sp.lastPlay));
});
test('A dropped engine picks the song up again', async A => {
  await A.list(1); await A.row(2); await A.until(async () => await A.title() === 'Song 2'); await sleep(2000); A.sp.p.list = []; A.sp.p.at = 0; A.sp.p.queued = null; A.sp.p.playing = false;
  need(await A.until(async () => A.sp.cur === 2 && A.sp.p.playing && A.playing(), 15000), 'stayed silent');
});
test('Blocked songs are skipped', async A => {
  await A.list(1); await A.menu('#view .trow[data-idx="7"]', 'Don’t play this song'); await sleep(500); await A.row(6); need(await A.until(async () => await A.title() === 'Song 6'), 'setup');
  await A.click('#nextBtn'); need(await A.until(async () => A.sp.cur === 8 && await A.title() === 'Song 8', 9000), `plays ${await A.title()}`);
});
test('Internet drops and comes back', async A => {
  await A.list(1); await A.row(3); need(await A.until(async () => await A.title() === 'Song 3'), 'setup'); A.sp.offline = true; await sleep(5000); need(await A.title() === 'Song 3', 'lost the song'); A.sp.offline = false;
  await A.click('#nextBtn'); need(await A.until(async () => await A.title() === 'Song 4', 9000), 'shows ' + await A.title());
});
test('Full screen: opens, follows the music and closes cleanly', async A => {
  for (let i = 0; i < 3; i++) { await A.w.keyboard.press('f'); await sleep(200 + i * 300); await A.w.keyboard.press('Escape'); await sleep(200); } await sleep(1500);
  await A.w.keyboard.press('f'); await sleep(2200); need(await A.text('#fsTitle') === await A.title(), 'wrong title'); for (let i = 0; i < 5; i++) { await A.w.keyboard.press('v'); await sleep(500); }
  const was = A.sp.cur; await A.click('#nextBtn'); need(await A.until(async () => await A.text('#fsTitle') === `Song ${A.sp.cur}` && A.sp.cur !== was), 'did not follow the skip');
  await A.w.keyboard.press('Escape'); await sleep(1800); need(await A.js(() => !document.querySelector('.mo-sink') && ![...document.querySelectorAll('#npArt, .lk-gl-art')].some(e => e.style.visibility === 'hidden')), 'left something behind');
});
test('Full screen: a song without lyrics sits in the middle, clear of Up next', async A => {
  await A.list(2); await A.row(1); need(await A.until(async () => await A.title() === 'Song 21'), 'setup'); await A.w.keyboard.press('f'); await sleep(2600); await A.w.mouse.move(400, 400); await sleep(500);
  const r = await A.js(() => { const b = s => document.querySelector(s).getBoundingClientRect(), c = b('#fs .fs-cover'), n = b('#fsNext'), k = b('#fs .fs-ctl .icon-btn:last-child'); return { off: Math.abs(c.left + c.width / 2 - innerWidth / 2), hit: n.width && n.left < k.right && n.top < k.bottom && n.bottom > k.top }; });
  await A.w.keyboard.press('Escape'); await sleep(1500); need(r.off < 12, `the cover is ${Math.round(r.off)} px off center`); need(!r.hit, 'Up next sits behind the buttons');
});
test('Mini Amp: opens, controls the music and closes', async A => {
  await A.click('#ampBtn'); await sleep(1800); const t = await A.title(); await A.js(() => (window.__amp = 1)); const pages = A.app.windows(); const a = pages.find(p => p !== A.w) || A.w;
  const has = await a.evaluate(() => !!document.querySelector('[data-amp="next"]')).catch(() => false); need(has, 'no Mini Amp'); await a.evaluate(() => document.querySelector('[data-amp="next"]').click());
  need(await A.until(async () => await A.title() !== t), 'its next button did nothing'); await A.click('#ampBtn'); await sleep(800);
});
test('Beat: the Mini Amp bars rise on the kick and rest between', async A => {
  need(await A.until(async () => !(await A.calls()).beat.at(-1)), 'the engine is sending levels with nothing showing them');
  await A.list(1); await A.row(0); await A.until(async () => await A.title() === 'Song 0'); await A.click('#ampBtn'); need(await A.until(async () => (await A.calls()).beat.at(-1) === true), 'the engine was not asked'); await sleep(2000);
  const a = A.app.windows().find(p => p !== A.w) || A.w;
  const m = await a.evaluate(async () => { const c = document.querySelector('#ampViz'), x = c.getContext('2d'), on = [], off = [], end = Date.now() + 5000; while (Date.now() < end) { await new Promise(r => setTimeout(r, 12)); const d = x.getImageData(0, 0, 3, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; const ph = Date.now() % 500; if (ph > 45 && ph < 130) on.push(n); else if (ph > 380) off.push(n); } const av = l => l.reduce((p, q) => p + q, 0) / l.length; return [av(on), av(off)]; });
  need(m[0] > m[1] * 1.8, `on the kick ${m[0].toFixed(1)}, between ${m[1].toFixed(1)}`);
  A.sp.device.name = 'iPhone'; A.sp.away = true; await A.until(async () => (await A.calls()).beat.at(-1) === false, 14000); need((await A.calls()).beat.at(-1) === false, 'still asks while the phone plays'); const px = () => a.evaluate(() => { const c = document.querySelector('#ampViz'); return c.getContext('2d').getImageData(0, 0, c.width, c.height).data.reduce((p, q) => (p * 31 + q) | 0, 0); });
  const p1 = await px(); await sleep(400); need(p1 !== await px(), 'the bars froze while the phone plays'); A.sp.device.name = DEVICE; A.sp.away = false; await A.click('#ampBtn');
});
test('Beat: full-screen visuals move with the music, and stop asking when closed', async A => {
  await A.list(1); await A.row(0); need(await A.until(async () => await A.title() === 'Song 0' && A.playing()), 'setup');
  await A.w.keyboard.press('f'); await sleep(1500); for (let i = 0; i < 4; i++) { const id = await A.js(() => (JSON.parse(localStorage.getItem('amplite:cfg')).ui || {}).fsViz); if (id === 'city') break; await A.w.keyboard.press('v'); await sleep(500); } await sleep(1500);
  const ink = await A.js(async () => { const c = document.querySelector('#fsViz'), on = [], off = [], end = Date.now() + 5000; while (Date.now() < end) { await new Promise(requestAnimationFrame); const ph = Date.now() % 500, hit = ph > 60 && ph < 160; if (!hit && ph < 380) continue; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 64) n += d[i]; (hit ? on : off).push(n); } const av = l => l.reduce((p, q) => p + q, 0) / l.length; return [av(on), av(off)]; });
  need(ink[0] > ink[1] * 1.06, `on the kick ${ink[0] | 0}, between ${ink[1] | 0}`); await A.w.keyboard.press('v'); await sleep(300); await A.w.keyboard.press('Escape'); need(await A.until(async () => (await A.calls()).beat.at(-1) === false, 8000), 'still asks after closing');
});
test('Every page opens in every look', async A => {
  const looks = await A.js(() => [...document.querySelectorAll('#lookList [data-look]')].map(b => b.dataset.look)); need(looks.length >= 9, 'looks missing');
  const pages = await A.js(() => [...document.querySelectorAll('.nav-item[data-view]')].filter(b => b.offsetParent).map(b => b.dataset.view));
  for (const l of looks) { await A.js(l => document.querySelector(`#lookList [data-look="${l}"]`).click(), l); await sleep(700);
    for (const p of l === looks[0] ? pages : ['home', 'library']) { const n = mark(A); await A.click(`.nav-item[data-view="${p}"]`); await sleep(l === looks[0] ? 1100 : 600); need(mark(A) === n, `${p} in ${l}: ${A.errors.at(-1)}`); need(await A.js(() => document.querySelector('#view').textContent.trim().length > 10 && !/Couldn't load that/.test(document.querySelector('#view').textContent)), `${p} in ${l} is empty or failed`);
      need(await A.js(() => document.documentElement.scrollWidth <= innerWidth + 1 && document.querySelector('.player').getBoundingClientRect().bottom <= innerHeight + 1), `${p} in ${l} runs off the window`); } }
});
test('Restart: the song, the spot and the queue come back', async A => {
  await A.list(1); await A.row(1); await A.until(async () => await A.title() === 'Song 1'); await A.menu('#view .trow[data-idx="11"]', 'Add to queue'); await sleep(700); await A.click('#playBtn'); await sleep(1500);
  await A.close(); const { Spotify } = require('./spotify'), sp = new Spotify(DEVICE), B = await open({ dir: A.dir, sp });
  try {
    need(await B.until(async () => await B.title() === 'Song 1'), 'shows ' + await B.title()); need(!await B.playing(), 'should start paused');
    await B.click('#playBtn'); need(await B.until(async () => sp.cur === 1 && B.playing(), 9000), 'play did not carry on'); need(await B.until(() => sp.p.queue.includes(11), 9000), 'the queued song is gone'); need(!B.errors.length, B.errors[0]);
  } finally { await B.close(); }
}, true);

(async () => {
  const t0 = Date.now(); let A = await open(), bad = 0;
  for (const [name, f] of tests) {
    if (only && !name.toLowerCase().includes(only)) continue;
    const n = mark(A), t = Date.now(); let why = ''; A.sp.p.queue = []; A.sp.p.shuffle = false; A.sp.p.repeat = 'off';
    try { await f(A); if (mark(A) > n) why = 'page error: ' + A.errors.slice(n)[0]; } catch (e) { why = e.message.split('\n')[0]; }
    console.log(`${why ? 'FAIL' : 'ok  '} ${name}${why ? '\n       ' + why : ''}  (${((Date.now() - t) / 1000).toFixed(1)} s)`);
    if (why) { bad++; await A.w.screenshot({ path: `test-fail-${bad}.png` }).catch(() => {}); A.sp.slow = 0; A.sp.fail = null; A.sp.offline = A.sp.refuseLists = false; await A.w.keyboard.press('Escape').catch(() => {}); }
  }
  if (A.sp.unknown.size) console.log('Not pretended yet:', [...A.sp.unknown].join(', '));
  await A.close(); console.log(`\n${bad ? bad + ' failed' : 'All passed'} in ${Math.round((Date.now() - t0) / 1000)} s`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
