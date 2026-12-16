// Folio in a real browser at Galaxy S26 Ultra size (412 x 891), with a pretend Reddit and a pretend Android bridge.
// Takes pictures of every screen into tests/shots/ and fails on any page error.
// Run: node tests/shots.js
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const SRC = path.join(__dirname, '..', 'src'), OUT = path.join(__dirname, 'shots');
const SIZE = (process.env.SHOTS_SIZE || '412x891').split('x').map(Number);
fs.mkdirSync(OUT, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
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
let errors = [], n = 0;
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: SIZE[0], height: SIZE[1] }, deviceScaleFactor: +(process.env.SHOTS_DPR || 1), hasTouch: true, isMobile: true });
  await ctx.addInitScript(fake + bridge);
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_|net::/.test(m.text())) errors.push('console: ' + m.text()); });
  const url = 'http://localhost:' + server.address().port + '/';
  const shot = async name => { await page.waitForTimeout(450); await page.screenshot({ path: path.join(OUT, String(++n).padStart(2, '0') + '-' + name + '.png') }); };
  const tap = async sel => { await page.locator(sel).first().click(); await page.waitForTimeout(250); };
  const check = async (cond, what) => { if (!(await page.evaluate(cond))) errors.push('check failed: ' + what); };

  await page.goto(url);
  await shot('start');
  await page.fill('#addsubs', 'architecture, books, photography, woodworking, philosophy');
  await tap('[data-act="addsubs"]');
  await page.waitForSelector('.post');
  await shot('feed-linen');
  await check(() => document.querySelectorAll('#tab-feed .post').length >= 8, 'feed shows posts');
  // Mute filters reach the feed
  await page.evaluate(() => { F.ME.filters.push({ type: 'flair', value: 'meme', on: true }); F.ME.saveFilters(); });
  await tap('[data-act="sort"][data-sort="new"]');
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
  await page.waitForSelector('.rd h1');
  await check(() => !/alert\(1\)|Subscribe to our newsletter/.test(document.querySelector('.rd').innerHTML), 'reader drops scripts and sidebars');
  await shot('reader');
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
  await check(() => document.querySelectorAll('#tab-feed .post').length === 8 && !document.querySelector('#tab-feed .post h3').textContent.includes('Buy'), 'normal page: posts read, ad skipped');
  await check(() => F.APP.mode === 'html', 'remembers the normal page works');
  await check(() => /342 upvotes/.test(document.querySelector('[data-id="arch1"]').textContent), 'normal page: scores kept');
  await shot('html-feed');
  await page.locator('#tab-feed').evaluate(el => el.scrollTop = el.scrollHeight); await page.waitForTimeout(800);
  await check(() => document.querySelector('[data-id="phil1h"]') !== null, 'normal page: next page loads');
  await page.locator('#tab-feed').evaluate(el => el.scrollTop = 0);
  await tap('[data-id="wood1"] h3'); await page.waitForSelector('.cm');
  await check(() => document.querySelector('#c-c3') && document.querySelector('#c-c1 #c-c2 #c-c3') !== null, 'normal page: comment tree nested');
  await check(() => document.querySelector('#c-c2 > .cb.op') !== null, 'normal page: OP marked');
  await shot('html-thread');
  await page.evaluate(() => F.APP.back()); await page.waitForTimeout(300);
  await tap('[data-id="photo1"] h3'); await page.waitForSelector('.gal');
  await check(() => document.querySelectorAll('.gal figure').length === 2, 'normal page: gallery');
  await page.evaluate(() => F.APP.back()); await page.waitForTimeout(300);
  await page.evaluate(() => { localStorage.removeItem('fakehtml'); FAKE.htmlOnly = false; F.APP.rssUntil = 0; F.APP.mode = 'json'; F.NET.forgetAll(); });
  // Reload: everything kept
  await page.reload(); await page.waitForSelector('.post');
  await check(() => F.ME.subs.length === 5 && F.ME.saved.length === 1, 'kept after reopening');
  await browser.close(); server.close();
  if (errors.length) { console.log('PROBLEMS:\n' + errors.join('\n')); process.exit(1); }
  console.log('Shots: ' + n + ' pictures in tests/shots, no page errors');
})().catch(e => { console.error(e); console.log(errors.join('\n')); process.exit(1); });
