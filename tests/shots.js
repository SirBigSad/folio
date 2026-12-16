// Folio in a real browser at Galaxy S26 Ultra size (412 x 891), with a pretend Reddit and a pretend Android bridge.
// Takes pictures of every screen into tests/shots/ and fails on any page error.
// Run: node tests/shots.js
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const SRC = path.join(__dirname, '..', 'src'), OUT = path.join(__dirname, 'shots');
const SIZE = (process.env.SHOTS_SIZE || '412x891').split('x').map(Number);
fs.mkdirSync(OUT, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const server = http.createServer((q, s) => {
  const f = path.join(SRC, (q.url.split('?')[0] === '/' ? '/index.html' : q.url.split('?')[0]));
  if (!f.startsWith(SRC) || !fs.existsSync(f)) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s);
}).listen(0);
const fake = fs.readFileSync(path.join(__dirname, 'fake.js'), 'utf8');
const bridge = `
window.__nat = { calls: [] };
window.Native = {
  fetch(id, url, o) { window.__nat.calls.push(url); if (localStorage.getItem('fakeneeds') === '1' && url.startsWith('https://www.reddit.com/')) { setTimeout(() => F.NAT._done(id, JSON.stringify({ status: 403, headers: {}, body: '', pipe: 'needs-you' })), 60); return; } const a = FAKE.answer(url); setTimeout(() => F.NAT._done(id, JSON.stringify({ status: a.status, headers: a.headers || {}, body: a.body })), 60); },
  get(k) { const v = localStorage.getItem('t.' + k); return v === null ? '' : v; },
  put(k, v) { localStorage.setItem('t.' + k, v); return true; },
  del(k) { localStorage.removeItem('t.' + k); return true; },
  haptic(k) { window.__nat.calls.push('haptic:' + k); }, openUrl(u) { window.__nat.calls.push('open:' + u); }, share() {}, wifi() { return true; }, online() { return true; },
  bars() {}, showReddit() { window.__nat.shown = true; }, pipeRetry() {}, canBack(b) { window.__nat.back = b; }, secretGet() { return ''; }, secretPut() {}, saveFile(n, t) { window.__nat.saved = t; return 'ok'; }, openFile() { return 'ok'; }, takeOAuth() { return ''; }
};`;
const penHelper = `
window.__pen = function (pts, type, opts) {
  opts = opts || {}; const id = opts.id || 7;
  const fire = (kind, x, y) => { const t = document.elementFromPoint(x, y) || document.body;
    t.dispatchEvent(new PointerEvent(kind, { pointerType: type || 'pen', pointerId: id, clientX: x, clientY: y, pressure: opts.p || 0.7, buttons: kind === 'pointerup' ? 0 : (opts.buttons || 1), bubbles: true, cancelable: true, composed: true })); };
  fire('pointerdown', pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) fire('pointermove', pts[i][0], pts[i][1]);
  fire('pointerup', pts[pts.length - 1][0], pts[pts.length - 1][1]);
};`;
let errors = [], n = 0;
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: SIZE[0], height: SIZE[1] }, deviceScaleFactor: +(process.env.SHOTS_DPR || 1), hasTouch: true, isMobile: true });
  await ctx.addInitScript(fake + bridge + penHelper);
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_|net::/.test(m.text())) errors.push('console: ' + m.text()); });
  const url = 'http://localhost:' + server.address().port + '/';
  const shot = async name => { await page.waitForTimeout(450); await page.screenshot({ path: path.join(OUT, String(++n).padStart(2, '0') + '-' + name + '.png') }); };
  const tap = async sel => { await page.locator(sel).first().click(); await page.waitForTimeout(250); };
  const check = async (cond, what, arg) => { if (!(await page.evaluate(cond, arg))) errors.push('check failed: ' + what); };

  await page.goto(url);
  await page.evaluate(() => { F.ME.set.theme = 'linen'; F.ME.saveSet(); F.APP.look(); });
  await shot('start');
  await page.fill('#addsubs', 'architecture, books, photography, woodworking, philosophy');
  await tap('[data-act="addsubs"]');
  await page.waitForSelector('.post');
  await page.evaluate(() => { F.ME.multis.push({ name: 'Books', subs: ['books'] }, { name: 'Design', subs: ['architecture'] }); F.ME.saveSubs(); F.APP.drawHome(true); });
  await page.waitForTimeout(200);
  await shot('feed-linen');
  await check(() => document.querySelectorAll('#tab-feed .b-half').length >= 2 && document.querySelectorAll('#tab-feed .b-wide').length >= 3, 'bento: wide and half cards');
  await page.locator('#tab-feed').evaluate(el => el.scrollTop = el.scrollHeight);
  await page.waitForTimeout(300);
  await shot('feed-bento');
  await page.locator('#tab-feed').evaluate(el => el.scrollTop = 0);
  await check(() => document.querySelectorAll('#tab-feed .post').length >= 8, 'feed shows posts');
  // Mute filters reach the feed
  await page.evaluate(() => { F.ME.filters.push({ type: 'flair', value: 'meme', on: true }); F.ME.saveFilters(); });
  await tap('[data-act="sortsheet"]');
  await tap('#sheet [data-act="sort"][data-sort="new"]');
  await page.waitForSelector('.post');
  await check(() => !document.querySelector('[data-id="meme1"]'), 'muted post never drawn');
  // A thread
  await tap('[data-id="wood1"] h3');
  await page.waitForSelector('.cm');
  await shot('thread');
  await check(() => window.__nat.back === true, 'Android told back has somewhere to go');
  await page.locator('.thread .scroll').evaluate(el => { el.scrollTop = el.querySelector('#t-comments').offsetTop - 10; });
  await shot('comments');
  await tap('#c-c1 > .cb .ch');
  await check(() => document.querySelector('#c-c1').classList.contains('folded'), 'tap header folds');
  await shot('comment-folded');
  await tap('#c-c1 > .cb .ch');
  await tap('[data-act="jump"]');
  await tap('[data-act="more"]');
  await page.waitForSelector('#c-c7');
  await check(() => document.querySelector('#c-c7 #c-c8 .cb.op') !== null, 'loaded replies nest and mark OP');
  // Save with a note
  await tap('.tbar [data-act="save"]');
  await tap('.full [data-act="note"]');
  await page.fill('#notetext', 'Hardwax oil, two coats. Try on the hall table.');
  await tap('[data-act="notesave"]');
  await shot('thread-saved-note');
  // Ink in a thread: draw on a comment; folding it hides the ink
  await tap('.thread .tbar [data-act="ink"]');
  await page.locator('.thread .scroll').evaluate(el => { el.scrollTop = el.querySelector('#c-c1').offsetTop - 80; });
  await page.waitForTimeout(200);
  const cb = await page.evaluate(() => { const r = document.querySelector('#c-c1 > .cb').getBoundingClientRect(); return [r.left, r.top, r.width]; });
  await page.evaluate(b => { const w = []; for (let i = 0; i < 14; i++) w.push([b[0] + 40 + i * 14, b[1] + 50 + (i % 2) * 8]); window.__pen(w, 'pen', { id: 31 }); }, cb);
  await check(() => F.INK.of('wood1').some(s => s.a === 't:c-c1') && document.querySelector('#c-c1 > svg.inkl'), 'ink on a comment');
  await shot('thread-ink');
  await tap('.inking .inkbar [data-act="inkdone"]');
  await tap('#c-c1 > .cb .ch');
  await check(() => getComputedStyle(document.querySelector('#c-c1 > svg.inkl')).display === 'none', 'folding a comment hides its ink');
  await tap('#c-c1 > .cb .ch');
  await page.evaluate(() => F.APP.back());
  await page.waitForTimeout(400);
  // Gallery viewer
  await tap('[data-id="photo1"] h3');
  await page.waitForSelector('.gal');
  await shot('gallery-thread');
  await tap('.gal figure');
  await shot('viewer');
  await page.evaluate(() => F.APP.back());
  await page.evaluate(() => F.APP.back());
  await page.waitForTimeout(400);
  // Reader mode
  await tap('[data-id="phil1"] h3');
  await page.waitForSelector('.thread .full');
  await tap('.linkcard [data-act="reader"]');
  await page.waitForSelector('.rc .rcard[data-b]');
  await check(() => !/alert\(1\)|Subscribe to our newsletter/.test(document.querySelector('.rc').innerHTML), 'reader drops scripts and sidebars');
  await check(() => document.querySelectorAll('.rc .rcard[data-b]').length >= 8, 'reader: one card per paragraph');
  // Underline words and add a margin note: select, tap Margin note, write, keep.
  await page.evaluate(() => {
    const md = document.querySelector('.rcard[data-b="0"] .md'), tw = document.createTreeWalker(md, NodeFilter.SHOW_TEXT); let n, t;
    while ((n = tw.nextNode())) if (n.nodeValue.includes('unhurried attention')) t = n;
    const i = t.nodeValue.indexOf('unhurried attention'), r = document.createRange(); r.setStart(t, i); r.setEnd(t, i + 19);
    const s = getSelection(); s.removeAllRanges(); s.addRange(r);
  });
  await page.waitForTimeout(200);
  await check(() => !document.querySelector('.markbar').classList.contains('hidden'), 'selecting words shows Underline');
  await tap('[data-act="marknote"]');
  await page.fill('#marktext', 'core thesis on deep attention');
  await tap('[data-act="marksave"]');
  await page.waitForTimeout(300);
  await check(() => document.querySelector('.rcard[data-b="0"] .hl') && document.querySelector('.rcard[data-b="0"] .hl').textContent === 'unhurried attention', 'underline drawn on the words');
  await check(() => /core thesis/.test(document.querySelector('.margin').textContent) && F.ME.isSaved('phil1'), 'margin note kept, post saved');
  await check(() => /Saved Thread/.test(document.querySelector('.reader .tbar').textContent), 'title says Saved Thread');
  await shot('reader');
  await page.evaluate(() => { F.ME.set.theme = 'ink'; F.ME.saveSet(); F.APP.look(); });
  await page.waitForTimeout(150);
  await shot('reader-ink');
  await page.evaluate(() => { F.ME.set.theme = 'linen'; F.ME.saveSet(); F.APP.look(); });
  await check(() => JSON.stringify(F.ME.backup()).includes('core thesis'), 'margin notes go into the backup');
  // S Pen ink in Reader: pen draws, a finger scrolls, the highlighter, the eraser, undo
  await tap('.reader .tbar [data-act="ink"]');
  await check(() => document.querySelector('.reader.inking .inkbar') !== null, 'pen button opens drawing mode');
  await page.locator('.reader .scroll').evaluate(el => { el.scrollTop = el.querySelector('.rcard[data-b="1"]').offsetTop - 140; });
  await page.waitForTimeout(150);
  const box = await page.evaluate(() => { const r = document.querySelector('.rcard[data-b="1"]').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; });
  const circle = []; for (let a = 0; a <= 6.4; a += 0.25) circle.push([box[0] + 110 + Math.cos(a) * 70, box[1] + 60 + Math.sin(a) * 26]);
  await page.evaluate(pts => window.__pen(pts, 'pen'), circle);
  await check(() => F.INK.of('phil1').filter(s => s.a === 'r:b1').length === 1 && document.querySelector('.rcard[data-b="1"] > svg.inkl path'), 'a pen stroke is drawn and kept on its card');
  const y0 = await page.evaluate(() => document.querySelector('.reader .scroll').scrollTop);
  await page.evaluate(b => window.__pen([[b[0] + 200, b[1] + 200], [b[0] + 200, b[1] + 120], [b[0] + 200, b[1] + 40]], 'touch', { id: 9 }), box);
  await check(y0 => F.INK.of('phil1').length === 1 && document.querySelector('.reader .scroll').scrollTop > y0, 'a finger scrolls, it does not draw', y0);
  await page.locator('.reader .scroll').evaluate(el => { el.scrollTop = el.querySelector('.rcard[data-b="1"]').offsetTop - 140; });
  await page.waitForTimeout(150);
  await tap('.inking .inkbar [data-c="coral"]');
  await page.evaluate(b => window.__pen([[b[0] + 30, b[1] + 120], [b[0] + 120, b[1] + 118], [b[0] + 220, b[1] + 122]], 'pen', { id: 11 }), box);
  await tap('.inking .inkbar [data-t="hl"]');
  await page.evaluate(b => window.__pen([[b[0] + 20, b[1] + 160], [b[0] + 250, b[1] + 160]], 'pen', { id: 12 }), box);
  await check(() => F.INK.of('phil1').length === 3 && F.INK.of('phil1')[1].c === 'coral' && F.INK.of('phil1')[2].h === 1, 'colours and the highlighter');
  await page.evaluate(() => F.APP.ACT.inkt(document.querySelector('.inking .inkbar [data-t="hl"]')));
  await shot('reader-drawn');
  await page.evaluate(b => window.__pen([[b[0] + 120, b[1] + 120], [b[0] + 125, b[1] + 120]], 'pen', { id: 13, buttons: 33 }), box);
  await check(() => F.INK.of('phil1').length === 2 && !F.INK.of('phil1').some(s => s.c === 'coral' && !s.h), 'the side button erases a stroke');
  await tap('.inking .inkbar [data-act="inkundo"]');
  await check(() => F.INK.of('phil1').length === 1, 'undo takes the last stroke back');
  await tap('.inking .inkbar [data-act="inkdone"]');
  await check(() => !document.querySelector('.reader .inkbar') && document.querySelector('.rcard[data-b="1"] > svg.inkl'), 'done keeps the drawing on screen');
  // A handwritten margin note
  await tap('.margin');
  await page.waitForTimeout(450);
  const pb = await page.evaluate(() => { const r = document.querySelector('#markpad').getBoundingClientRect(); return [r.left, r.top]; });
  await page.evaluate(b => { const w = []; for (let i = 0; i < 20; i++) w.push([b[0] + 20 + i * 9, b[1] + 60 + Math.sin(i) * 18]); window.__pen(w, 'pen', { id: 21 }); }, pb);
  await tap('[data-act="marksave"]');
  await page.waitForTimeout(300);
  await check(() => document.querySelector('.margin svg.hand path') && F.ME.marksOf('phil1')[0].ink.length === 1, 'handwritten margin note kept and shown');
  await page.locator('.reader .scroll').evaluate(el => el.scrollTop = 0);
  await shot('reader-handwritten');
  await check(() => JSON.stringify(F.ME.backup()).includes('"r:b1"'), 'ink goes into the backup');
  await page.evaluate(() => F.APP.back()); await page.evaluate(() => F.APP.back()); await page.waitForTimeout(400);
  // A self post with a spoiler and links
  await tap('[data-id="book1"] h3');
  await page.waitForSelector('.full .md');
  await shot('selfpost');
  await page.evaluate(() => F.APP.back()); await page.waitForTimeout(400);
  // Community page
  await tap('[data-id="wood1"] [data-act="sub"]');
  await page.waitForSelector('.feedpage .post');
  await page.waitForTimeout(300);
  await shot('community');
  await page.evaluate(() => F.APP.back()); await page.waitForTimeout(400);
  // Long press menu
  await page.evaluate(() => F.APP.ACT.postmenu(document.querySelector('[data-id="book1"]')));
  await shot('post-menu');
  await page.evaluate(() => F.APP.closeSheet());
  // Saved, Search, Settings
  await tap('#nav [data-tab="saved"]');
  await shot('saved');
  await check(() => /Hardwax oil/.test(document.querySelector('#tab-saved').textContent), 'note shows on saved');
  await check(() => /Inked/.test(document.querySelector('#tab-saved').textContent) && /Marked up \(2\)/.test(document.querySelector('#tab-saved').textContent), 'Inked tag and Marked up filter');
  await tap('[data-act="inkonly"][data-v="1"]');
  await check(() => document.querySelectorAll('#tab-saved .post').length === 2, 'Marked up shows only marked-up posts');
  await tap('[data-act="inkonly"][data-v="0"]');
  await tap('#nav [data-tab="search"]');
  await shot('search-empty');
  await tap('[data-act="scope"][data-scope="subs"]');
  await page.fill('#q', 'woodworking'); await page.press('#q', 'Enter');
  await page.waitForSelector('#tab-search .subrow');
  await shot('search-communities');
  await tap('#nav [data-tab="settings"]');
  await shot('settings');
  await page.locator('#tab-settings').evaluate(el => el.scrollTop = el.querySelector('#s-filters').offsetTop - 20);
  await shot('settings-filters');
  await page.locator('#tab-settings').evaluate(el => el.scrollTop = el.scrollHeight);
  await shot('settings-end');
  // Export a backup
  await tap('[data-act="export"]');
  await check(() => JSON.parse(window.__nat.saved).schema === 'folio_backup_v1', 'backup exported');
  // Themes
  await tap('[data-act="setv"][data-v="sepia"]');
  await tap('#nav [data-tab="feed"]');
  await shot('feed-sepia');
  await page.evaluate(() => { F.ME.set.theme = 'ink'; F.ME.saveSet(); F.APP.look(); });
  await shot('feed-ink');
  await tap('[data-id="wood1"] h3'); await page.waitForSelector('.cm');
  await page.locator('.thread .scroll').evaluate(el => { el.scrollTop = el.querySelector('#t-comments').offsetTop - 10; });
  await shot('comments-ink');
  await page.evaluate(() => F.APP.back()); await page.waitForTimeout(400);
  // Calm Digest
  await page.evaluate(() => { F.ME.set.theme = 'linen'; F.ME.set.digest = true; F.ME.set.digestN = 15; F.ME.saveSet(); F.APP.look(); });
  await page.evaluate(() => F.APP.ACT.toggle(Object.assign(document.createElement('b'), { getAttribute: () => 'digest' })));
  await page.evaluate(() => F.APP.ACT.toggle(Object.assign(document.createElement('b'), { getAttribute: () => 'digest' })));
  await page.waitForSelector('.end .big');
  await page.locator('#tab-feed').evaluate(el => el.scrollTop = el.scrollHeight);
  await shot('digest-end');
  await check(() => /all caught up — \d+ posts read/.test(document.querySelector('.end .big').textContent), 'digest ends with caught-up card');
  // Predictive back peek
  await tap('[data-id="wood1"] h3'); await page.waitForSelector('.cm');
  await page.evaluate(() => F.APP.backProgress(0.6, true));
  await shot('predictive-back');
  await page.evaluate(() => F.APP.back());
  await page.waitForTimeout(400);
  await check(() => window.__nat.back === false, 'back leaves the app from the feed');
  // Reddit refuses guests' JSON (as on the owner's phone): Folio falls back to RSS
  await page.evaluate(() => { localStorage.setItem('fakeblock', '1'); });
  await page.reload(); await page.waitForSelector('.post');
  await check(() => /RSS/.test(document.querySelector('#tab-feed .banner.sky').textContent) && document.querySelectorAll('#tab-feed .post').length >= 7, 'refused JSON: feed from RSS');
  await shot('rss-feed');
  await tap('[data-id="wood1"] h3'); await page.waitForSelector('.cm');
  await check(() => document.querySelectorAll('.thread .cm').length > 10, 'refused JSON: comments from RSS');
  await shot('rss-thread');
  await page.evaluate(() => F.APP.back()); await page.waitForTimeout(400);
  await tap('#nav [data-tab="settings"]');
  await tap('[data-act="netcheck"]'); await page.waitForTimeout(600);
  await page.locator('#tab-settings').evaluate(el => el.scrollTop = el.scrollHeight);
  await check(() => /RSS feed:<\/b> works/.test(document.querySelector('#tab-settings').innerHTML), 'connection check reports');
  await shot('netcheck');
  await page.evaluate(() => { FAKE.block = false; localStorage.removeItem('fakeblock'); F.APP.rssUntil = 0; F.NET.forgetAll(); F.APP.tab('feed'); });
  // Reddit wants a person to pass its check: the card says so and opens Reddit
  await page.evaluate(() => { localStorage.setItem('fakeneeds', '1'); localStorage.setItem('fakeblock', '1'); F.NET.clearSnaps(); });
  await page.reload(); await page.waitForSelector('[data-act="showreddit"]');
  await shot('needs-you');
  await tap('.empty [data-act="showreddit"]');
  await check(() => window.__nat.shown === true, 'Open Reddit once asks Android to show the page');
  await page.evaluate(() => { localStorage.removeItem('fakeneeds'); localStorage.removeItem('fakeblock'); FAKE.block = false; F.APP.pipeReady(); });
  await page.waitForSelector('#tab-feed .post');
  await check(() => !document.querySelector('#tab-feed .banner.sky'), 'after the check: normal reading again');
  // Reddit refuses JSON and RSS but serves its normal page (as on the owner's phone, build 4)
  await page.evaluate(() => { localStorage.setItem('fakehtml', '1'); F.NET.clearSnaps(); });
  await page.reload(); await page.waitForSelector('#tab-feed .post');
  await check(() => document.querySelectorAll('#tab-feed .post').length >= 8 && !document.querySelector('#tab-feed .post h3').textContent.includes('Buy'), 'normal page: posts read, ad skipped');
  await check(() => F.APP.mode === 'html', 'remembers the normal page works');
  await check(() => /342/.test(document.querySelector('[data-id="arch1"]').textContent), 'normal page: scores kept');
  await shot('html-feed');
  await page.locator('#tab-feed').evaluate(el => el.scrollTop = el.scrollHeight); await page.waitForTimeout(800);
  await check(() => document.querySelector('[data-id="phil1h"]') !== null, 'normal page: next page loads');
  await page.locator('#tab-feed').evaluate(el => el.scrollTop = 0);
  await tap('[data-id="wood1"] h3'); await page.waitForSelector('.cm');
  await check(() => document.querySelector('#c-c3') && document.querySelector('#c-c1 #c-c2 #c-c3') !== null, 'normal page: comment tree nested');
  await check(() => document.querySelector('#c-c2 > .cb.op') !== null, 'normal page: OP marked');
  await check(() => window.__nat.calls.some(u => u.startsWith('https://old.reddit.com/r/woodworking/comments/wood1')), 'threads read from Old Reddit\'s page');
  await shot('html-thread');
  await page.locator('.thread .scroll').evaluate(el => el.scrollTop = el.scrollHeight);
  await check(() => /of 84 comments/.test(document.querySelector('.thread').textContent) && document.querySelector('[data-act="morecomments"]'), 'normal page: offers more comments');
  await tap('[data-act="morecomments"]');
  await page.waitForTimeout(700);
  await check(() => window.__nat.calls.some(u => u.includes('depth=20') && u.startsWith('https://old.reddit.com/')) && document.querySelectorAll('.thread .cm').length > 10, 'more comments asks Folio\'s browser to keep loading');
  await page.evaluate(() => F.APP.back()); await page.waitForTimeout(300);
  await tap('[data-id="photo1"] h3'); await page.waitForSelector('.gal');
  await check(() => document.querySelectorAll('.gal figure').length === 2, 'normal page: gallery');
  await page.evaluate(() => F.APP.back()); await page.waitForTimeout(300);
  // Reddit's combined page comes back as someone else's feed: only your communities may show.
  await page.evaluate(() => { localStorage.setItem('fakeforeign', '1'); F.NET.clearSnaps(); F.NET.forgetAll(); });
  await page.reload(); await page.waitForSelector('#tab-feed .post');
  await page.waitForTimeout(600);
  await check(() => { const subs = [...document.querySelectorAll('#tab-feed .post .src[data-sub]')].map(x => x.getAttribute('data-sub').toLowerCase()); return subs.length >= 5 && subs.every(s => ['architecture', 'books', 'photography', 'woodworking', 'philosophy'].includes(s)); }, 'only your communities in the feed');
  await shot('only-mine');
  await page.evaluate(() => { localStorage.removeItem('fakeforeign'); FAKE.foreign = false; F.APP.splitUntil = 0; });
  await page.evaluate(() => { localStorage.removeItem('fakehtml'); FAKE.htmlOnly = false; F.APP.rssUntil = 0; F.APP.mode = 'json'; F.NET.forgetAll(); });
  // Reload: everything kept
  await page.reload(); await page.waitForSelector('.post');
  await check(() => F.ME.subs.length === 5 && F.ME.saved.length === 2, 'kept after reopening');
  await browser.close(); server.close();
  if (errors.length) { console.log('PROBLEMS:\n' + errors.join('\n')); process.exit(1); }
  console.log('Shots: ' + n + ' pictures in tests/shots, no page errors');
})().catch(e => { console.error(e); console.log(errors.join('\n')); process.exit(1); });
