// Folio's logic tests in node: parsing Reddit, filters, the rate limiter, the queue, caching, backups.
// Run: node tests/unit.js
'use strict';
const assert = require('assert');
global.window = undefined;
require('../src/reddit.js');
require('../src/net.js');
require('../src/store.js');
require('./fake.js');
const F = global.F, R = F.R, N = F.NET, FAKE = global.FAKE;
let n = 0;
function t(name, fn) { return Promise.resolve().then(fn).then(() => { n++; }, e => { console.error('FAIL', name, '\n', e); process.exitCode = 1; }); }

// A pretend phone: storage in memory, fetch answered by the fake Reddit.
const disk = {};
let calls = [];
F.ST.get = k => (k in disk ? disk[k] : null);
F.ST.put = (k, v) => { disk[k] = String(v); };
F.ST.del = k => { delete disk[k]; };
let offline = false;
F.NAT.fetch = (url, o) => { calls.push({ url, o }); if (offline) return Promise.resolve({ status: 0, headers: {}, body: '' });
  const a = FAKE.answer(url); const h = {}; Object.keys(a.headers || {}).forEach(k => h[k.toLowerCase()] = a.headers[k]);
  if (o.headers && o.headers['If-None-Match'] && h.etag === o.headers['If-None-Match']) return Promise.resolve({ status: 304, headers: h, body: '' });
  return Promise.resolve({ status: a.status, headers: h, body: a.body }); };

(async () => {
  await t('names', () => {
    assert.strictEqual(R.cleanSub('r/Books'), 'Books');
    assert.strictEqual(R.cleanSub('https://www.reddit.com/r/woodworking/'), 'woodworking');
    assert.strictEqual(R.cleanSub('bad name!'), '');
    assert.deepStrictEqual(R.parseSubList('books, r/woodworking  photography,books'), ['books', 'woodworking', 'photography']);
  });
  await t('addresses', () => {
    const f = R.feedPath(['a', 'b'], 'top', 'week');
    assert.strictEqual(R.url(f.path, f.query), 'https://www.reddit.com/r/a+b/top.json?t=week&raw_json=1');
    assert.strictEqual(R.url('/r/a/hot', { limit: 25 }, true), 'https://oauth.reddit.com/r/a/hot?limit=25&raw_json=1');
  });
  await t('words', () => {
    assert.strictEqual(R.num(1240), '1.2k'); assert.strictEqual(R.num(342), '342'); assert.strictEqual(R.num(4200000), '4.2m');
    assert.strictEqual(R.ago(1000 - 3 * 3600, 1000), '3h');
    assert.strictEqual(R.esc('<a href="x">'), '&lt;a href=&quot;x&quot;&gt;');
  });
  await t('listing and media kinds', () => {
    const L = R.listing(JSON.parse(FAKE.answer('https://www.reddit.com/r/a/hot.json').body));
    const k = {}; L.posts.forEach(p => k[p.id] = p);
    assert.strictEqual(L.posts.length, FAKE.posts.length);
    assert.strictEqual(L.after, 't3_page2');
    assert.strictEqual(k.arch1.kind, 'image');
    assert.strictEqual(k.photo1.kind, 'gallery'); assert.strictEqual(k.photo1.images.length, 3); assert.strictEqual(k.photo1.images[0].caption, 'From Lausanne at 6am');
    assert.strictEqual(k.vid1.kind, 'video'); assert.ok(/HLSPlaylist/.test(k.vid1.video.hls));
    assert.strictEqual(k.book1.kind, 'self'); assert.ok(k.book1.excerpt.indexOf('rhythm') > 0);
    assert.strictEqual(k.phil1.kind, 'link'); assert.ok(R.isArticle(k.phil1)); assert.ok(!R.isArticle(k.arch1));
    assert.ok(k.arch1.thumb && k.arch1.thumb.url);
  });
  await t('imgur gifv becomes mp4', () => {
    const p = R.post({ id: 'g', subreddit: 's', title: 't', url: 'https://i.imgur.com/abc.gifv', domain: 'i.imgur.com' });
    assert.strictEqual(p.kind, 'video'); assert.strictEqual(p.video.mp4, 'https://i.imgur.com/abc.mp4');
  });
  await t('comment tree', () => {
    const T = R.thread(JSON.parse(FAKE.answer('https://www.reddit.com/r/woodworking/comments/wood1.json').body));
    assert.strictEqual(T.post.id, 'wood1');
    assert.strictEqual(T.comments[0].replies[0].op, true);
    assert.strictEqual(T.comments[0].replies[0].replies[0].depth, 2);
    const more = T.comments[1].replies[1];
    assert.ok(more.more); assert.strictEqual(more.count, 4);
    assert.ok(R.countTree(T.comments) > 15);
    const nested = R.nestMore(JSON.parse(FAKE.answer('https://www.reddit.com/api/morechildren.json').body).json.data.things, 'wood_and_grain', 1);
    assert.strictEqual(nested.length, 1); assert.strictEqual(nested[0].replies[0].op, true); assert.strictEqual(nested[0].replies[0].depth, 2);
  });
  await t('mute filters', () => {
    const posts = R.listing(JSON.parse(FAKE.answer('https://www.reddit.com/r/a/hot.json').body)).posts;
    const run = rules => { const m = R.compileFilters(rules); return posts.filter(p => m(p)).map(p => p.id); };
    assert.deepStrictEqual(run([{ type: 'keyword', value: 'spoilers' }]), ['spoil1']);
    assert.deepStrictEqual(run([{ type: 'keyword', value: 'spoil' }]), [], 'whole words only');
    assert.deepStrictEqual(run([{ type: 'regex', value: 'glue-?up' }]), ['meme1']);
    assert.deepStrictEqual(run([{ type: 'flair', value: 'meme' }]), ['meme1']);
    assert.deepStrictEqual(run([{ type: 'domain', value: 'https://www.example.org/x' }]), ['phil1'], 'domain matches subdomains');
    assert.deepStrictEqual(run([{ type: 'sub', value: 'r/books' }]).sort(), ['book1', 'spoil1']);
    assert.deepStrictEqual(run([{ type: 'user', value: 'u/oops' }]), ['meme1']);
    assert.deepStrictEqual(run([{ type: 'keyword', value: 'spoilers', on: false }]), []);
    assert.deepStrictEqual(run([{ type: 'regex', value: '([' }]), [], 'a broken pattern mutes nothing');
    assert.ok(R.validRule('regex', '(['));
    assert.strictEqual(R.validRule('keyword', 'x'), '');
  });
  await t('links inside Reddit', () => {
    assert.deepStrictEqual(R.route('/r/books'), { to: 'sub', sub: 'books' });
    assert.strictEqual(R.route('https://www.reddit.com/r/books/comments/abc12/title/def34/').comment, 'def34');
    assert.strictEqual(R.route('https://redd.it/xyz').id, 'xyz');
    assert.strictEqual(R.route('/u/someone').user, 'someone');
    assert.strictEqual(R.route('https://example.com').to, 'web');
  });
  await t('token bucket', () => {
    const b = new N.Bucket(12, 5, 0);
    for (let i = 0; i < 5; i++) assert.strictEqual(b.take(0), 0);
    const w = b.take(0); assert.ok(w > 4000 && w <= 5000, 'sixth request waits about 5 s, got ' + w);
    assert.strictEqual(b.take(5000), 0);
    b.headers({ 'x-ratelimit-remaining': '1', 'x-ratelimit-reset': '30' }, 10000);
    assert.ok(b.take(10000) >= 29000, 'Reddit almost spent: wait for its reset');
    // No more than 12 in any minute after the burst.
    const c = new N.Bucket(12, 5, 0); let sent = 0;
    for (let ms = 0; ms < 120000; ms += 100) if (c.take(ms) === 0) sent++;
    assert.ok(sent <= 5 + 24 + 1, 'sent ' + sent + ' in two minutes');
  });
  await t('queue, memory, ETag and offline copies', async () => {
    N._reset(); calls = [];
    const url = R.url('/r/woodworking/hot', { limit: 25 });
    const a = await N.get(url);
    assert.strictEqual(a.status, 200); assert.strictEqual(calls.length, 1);
    const b = await N.get(url);
    assert.ok(b.cached); assert.strictEqual(calls.length, 1, 'inside 5 minutes: from memory');
    const c = await N.get(url, { ttl: 0 });
    assert.strictEqual(c.status, 304); assert.strictEqual(calls[1].o.headers['If-None-Match'], '"feed-1"');
    offline = true; N.forgetAll();
    const d = await N.get(url, { ttl: 0 });
    assert.ok(d.offline, 'no connection: the offline copy'); assert.strictEqual(R.listing(d.json).posts.length, FAKE.posts.length);
    await assert.rejects(N.get(R.url('/r/never/hot', {}), { ttl: 0 }));
    offline = false;
    await assert.rejects(N.get(R.url('/r/private/hot', {}), { ttl: 0 }), /private/);
  });
  await t('foreground before background', async () => {
    N._reset(); calls = [];
    N.bucket.tokens = 0; N.bucket.at = Date.now();
    N.bucket.perMin = 6000;  // fast for the test
    const order = [];
    const p1 = N.get(R.url('/r/a/hot', {}), { prio: 1, ttl: 0 }).then(() => order.push('bg'));
    const p2 = N.get(R.url('/r/b/hot', {}), { prio: 0, ttl: 0 }).then(() => order.push('fg'));
    await Promise.all([p1, p2]);
    assert.deepStrictEqual(order, ['fg', 'bg']);
  });
  await t('429 backs off and retries', async () => {
    N._reset();
    let k = 0; const old = F.NAT.fetch;
    F.NAT.fetch = (url, o) => { k++; return Promise.resolve(k === 1 ? { status: 429, headers: {}, body: '' } : { status: 200, headers: {}, body: '{"data":{"children":[]}}' }); };
    const start = Date.now();
    const r = await N.get(R.url('/r/z/hot', {}), { ttl: 0 });
    assert.strictEqual(r.status, 200); assert.strictEqual(k, 2); assert.ok(Date.now() - start >= 3500, 'waited before retrying'); assert.strictEqual(N.stats.backoffs, 1);
    F.NAT.fetch = old;
  });
  await t('settings, saved, notes and the backup file', () => {
    Object.keys(disk).forEach(k => delete disk[k]);
    F.ME.load();
    F.ME.addSubs(['books', 'Woodworking', 'books']);
    assert.deepStrictEqual(F.ME.subs, ['books', 'Woodworking']);
    F.ME.multis.push({ name: 'Craft', subs: ['Woodworking'] }); F.ME.saveSubs();
    F.ME.filters.push({ type: 'keyword', value: 'spoilers', on: true }); F.ME.saveFilters();
    const p = R.listing(JSON.parse(FAKE.answer('https://www.reddit.com/r/a/hot.json').body)).posts[3];
    assert.ok(F.ME.save(p)); assert.ok(!F.ME.save(p));
    F.ME.setNote(p.id, 'Try hardwax oil');
    assert.strictEqual(F.ME.searchSaved('hardwax')[0].id, p.id);
    assert.strictEqual(F.ME.searchSaved('woodworking mortise').length, 1);
    const file = JSON.parse(JSON.stringify(F.ME.backup()));
    assert.strictEqual(file.schema, 'folio_backup_v1');
    Object.keys(disk).forEach(k => delete disk[k]);
    F.ME.load();
    assert.strictEqual(F.ME.subs.length, 0);
    const got = F.ME.restore(file);
    assert.deepStrictEqual([got.subs, got.multis, got.filters, got.saved, got.notes], [2, 1, 1, 1, 1]);
    assert.strictEqual(F.ME.savedOf(p.id).note, 'Try hardwax oil');
    const again = F.ME.restore(file);
    assert.deepStrictEqual([again.subs, again.multis, again.filters, again.saved], [0, 0, 0, 0], 'importing twice adds nothing');
    assert.ok(F.ME.restore({ hello: 1 }).error);
    assert.ok(F.ME.muted({ title: 'Spoilers ahead', excerpt: '' }));
  });
  await t('RSS fallback: feeds and threads', () => {
    const L = R.atom(FAKE.answer('https://www.reddit.com/r/books/hot/.rss').body);
    assert.strictEqual(L.posts.length, FAKE.posts.length);
    const k = {}; L.posts.forEach(p => k[p.id] = p);
    assert.strictEqual(k.book1.kind, 'self'); assert.ok(k.book1.selfHtml.indexOf('rhythm') >= 0); assert.ok(k.book1.excerpt.indexOf('There is a rhythm') === 0);
    assert.strictEqual(k.book1.author, 'it_was_invisible'); assert.strictEqual(k.book1.sub, 'books'); assert.strictEqual(k.book1.score, null);
    assert.strictEqual(k.arch1.kind, 'image'); assert.ok(k.arch1.thumb.url);
    assert.strictEqual(k.phil1.kind, 'link'); assert.strictEqual(k.phil1.domain, 'essays.example.org'); assert.ok(R.isArticle(k.phil1));
    assert.ok(Math.abs(k.book1.created - (FAKE.now - 5 * 3600)) < 2);
    assert.strictEqual(k.book1.title, 'Revisiting Calvino\u2019s Invisible Cities after twenty years');
    const T = R.atomThread(FAKE.answer('https://www.reddit.com/r/woodworking/comments/wood1/.rss').body);
    assert.strictEqual(T.post.id, 'wood1'); assert.ok(T.comments.length > 10);
    assert.ok(T.comments.some(c => c.op), 'the poster\'s replies are marked');
    assert.strictEqual(R.rssUrl('/r/a+b/top', { t: 'week', raw_json: 1 }), 'https://www.reddit.com/r/a+b/top/.rss?t=week');
  });
  await t('a refused guest tries old.reddit.com once', async () => {
    N._reset(); calls = []; F.AUTH.load();
    FAKE.block = true;
    await assert.rejects(N.get(R.url('/r/books/hot', {}), { ttl: 0 }), e => e.status === 403 && /pardner/.test(e.detail));
    assert.deepStrictEqual(calls.map(c => c.url.slice(0, 22)), ['https://www.reddit.com', 'https://old.reddit.com']);
    FAKE.block = false;
  });
  await t('auto theme follows the clock', () => {
    F.ME.set.theme = 'auto';
    const at = h => { const d = new Date(2026, 0, 1, h); return F.ME.themeNow(d); };
    assert.deepStrictEqual([at(9), at(19), at(23), at(3)], ['linen', 'sepia', 'ink', 'ink']);
  });
  console.log(process.exitCode ? 'Unit tests FAILED' : 'Unit tests: all ' + n + ' passed');
})();
