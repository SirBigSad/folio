// A pretend Reddit for the tests: answers shaped like Reddit's JSON, with no network.
// Used by tests/unit.js (node) and tests/shots.js (injected into the page as window.Native).
(function (G) {
  'use strict';
  function pic(c1, c2, w, h) {
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + c1 + '"/><stop offset="1" stop-color="' + c2 + '"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/><circle cx="' + w * 0.7 + '" cy="' + h * 0.35 + '" r="' + h * 0.12 + '" fill="rgba(255,255,255,.5)"/></svg>';
    return 'data:image/svg+xml,' + encodeURIComponent(svg);
  }
  var now = Math.floor(Date.now() / 1000);
  function post(o) {
    var d = Object.assign({
      id: 'p1', name: 't3_p1', subreddit: 'woodworking', title: 'A post', author: 'someone', created_utc: now - 3 * 3600, score: 342, num_comments: 28,
      url: 'https://www.reddit.com/r/woodworking/comments/p1/a_post/', domain: 'self.woodworking', permalink: '/r/woodworking/comments/p1/a_post/',
      is_self: true, selftext: '', selftext_html: null, over_18: false, spoiler: false, stickied: false, thumbnail: 'self'
    }, o);
    d.name = 't3_' + d.id;
    return { kind: 't3', data: d };
  }
  function prev(c1, c2) {
    return { images: [{ source: { url: pic(c1, c2, 1200, 800), width: 1200, height: 800 }, resolutions: [{ url: pic(c1, c2, 320, 213), width: 320, height: 213 }, { url: pic(c1, c2, 960, 640), width: 960, height: 640 }] }] };
  }
  var P = [
    post({ id: 'arch1', subreddit: 'architecture', title: 'The quiet charm of Scandinavian library design', author: 'nordic_space', score: 342, num_comments: 28, is_self: false, post_hint: 'image',
      url: 'https://i.redd.it/lib.jpg', domain: 'i.redd.it', permalink: '/r/architecture/comments/arch1/the_quiet_charm/', preview: prev('#c9a77c', '#6b4f33') }),
    post({ id: 'book1', subreddit: 'books', title: 'Revisiting Calvino’s Invisible Cities after twenty years', author: 'it_was_invisible', created_utc: now - 5 * 3600, score: 1240, num_comments: 142,
      selftext: 'There is a rhythm to cities that exists only in memory. Reading it again at forty, the book felt like a different city.',
      selftext_html: '<div class="md"><p>There is a rhythm to cities that exists only in memory. Reading it again at forty, the book felt like a <em>different</em> city.</p><p>Has anyone else gone back? See <a href="/r/italianlit">r/italianlit</a> and <a href="https://example.com/calvino">this essay</a>. <span class="md-spoiler-text">Marco Polo was describing Venice all along.</span></p></div>' }),
    post({ id: 'photo1', subreddit: 'photography', title: 'Morning mist over Lake Geneva', author: 'alpine_light', created_utc: now - 8 * 3600, score: 856, num_comments: 41, is_self: false, is_gallery: true,
      url: 'https://www.reddit.com/gallery/photo1', domain: 'reddit.com', thumbnail: 'https://x',
      gallery_data: { items: [{ media_id: 'm1', caption: 'From Lausanne at 6am' }, { media_id: 'm2' }, { media_id: 'm3' }] },
      media_metadata: {
        m1: { status: 'valid', s: { u: pic('#a8c0d6', '#5d7d99', 1600, 1000), x: 1600, y: 1000 }, p: [{ u: pic('#a8c0d6', '#5d7d99', 320, 200), x: 320, y: 200 }] },
        m2: { status: 'valid', s: { u: pic('#d6c7a8', '#99815d', 1600, 1000), x: 1600, y: 1000 }, p: [] },
        m3: { status: 'valid', s: { u: pic('#b9d6a8', '#6a995d', 1600, 1000), x: 1600, y: 1000 }, p: [] }
      } }),
    post({ id: 'wood1', subreddit: 'woodworking', title: 'Building a mortise and tenon dining table from salvaged ash', author: 'wood_and_grain', created_utc: now - 4 * 3600, score: 2100, num_comments: 84, is_self: false, post_hint: 'image',
      url: 'https://i.redd.it/ash.jpg', domain: 'i.redd.it', preview: prev('#d9b48a', '#8a6237'), link_flair_text: 'Materials' }),
    post({ id: 'phil1', subreddit: 'philosophy', title: 'On the restorative nature of slow reading and focused thought', author: 'sterna_hirundo', created_utc: now - 26 * 3600, score: 640, num_comments: 97, is_self: false,
      url: 'https://essays.example.org/slow-reading', domain: 'essays.example.org', preview: prev('#3a3a3a', '#7a6a55'), link_flair_text: 'Slow Reading' }),
    post({ id: 'vid1', subreddit: 'woodworking', title: 'Planing a board by hand, in real time', author: 'shavings', created_utc: now - 30 * 60, score: 98, num_comments: 12, is_self: false, is_video: true,
      url: 'https://v.redd.it/abc', domain: 'v.redd.it', preview: prev('#8a6237', '#3d2a14'),
      media: { reddit_video: { hls_url: 'https://v.redd.it/abc/HLSPlaylist.m3u8', fallback_url: 'https://v.redd.it/abc/DASH_720.mp4?source=fallback', width: 1280, height: 720, duration: 30, is_gif: false } } }),
    post({ id: 'spoil1', subreddit: 'books', title: 'Spoilers for the new novel everyone is reading', author: 'leaky', score: 50, num_comments: 3 }),
    post({ id: 'meme1', subreddit: 'woodworking', title: 'When the glue-up goes wrong', author: 'oops', score: 5000, num_comments: 300, link_flair_text: 'Meme' })
  ];
  function listing(posts, after) { return { kind: 'Listing', data: { after: after || null, children: posts } }; }
  function cm(id, author, body, replies, extra) {
    return { kind: 't1', data: Object.assign({ id: id, name: 't1_' + id, author: author, body: body, body_html: '<div class="md"><p>' + body + '</p></div>', score: 40, created_utc: now - 3600, parent_id: 't3_wood1',
      replies: replies && replies.length ? listing(replies) : '' }, extra || {}) };
  }
  var comments = [
    cm('c1', 'joinery_fan', 'The grain alignment on those shoulders is immaculate. Did you use a hand router or a shoulder plane?', [
      cm('c2', 'wood_and_grain', 'Hand tools mostly, plus a router plane for depth.', [
        cm('c3', 'joinery_fan', 'That explains the crisp floor of the mortise. Beautiful work.', [], { score: 12 })
      ], { score: 31 }),
      cm('c4', 'skeptic', 'Salvaged ash can move a lot. How long did it acclimate?', [], { score: 9 })
    ], { score: 120 }),
    cm('c5', 'finisher', 'What finish are you planning? Hardwax oil would suit ash.', [
      cm('c6', 'wood_and_grain', 'Hardwax oil, two coats. Thanks!', [], { score: 22 }),
      { kind: 'more', data: { id: 'mo1', count: 4, children: ['c7', 'c8'], parent_id: 't1_c5', depth: 1 } }
    ], { score: 64 }),
    cm('c9', 'quiet_reader', 'Saving this for the weekend. The photos are lovely.', [], { score: 15 })
  ];
  for (var i = 10; i < 22; i++) comments.push(cm('c' + i, 'reader_' + i, 'Another thoughtful comment number ' + i + ' about joinery, patience and wood movement in old timber.', [], { score: 20 - i }));
  var more = { json: { errors: [], data: { things: [
    { kind: 't1', data: { id: 'c7', name: 't1_c7', author: 'late_one', body: 'Late to this but wow.', body_html: '<div class="md"><p>Late to this but wow.</p></div>', score: 3, created_utc: now - 600, parent_id: 't1_c5' } },
    { kind: 't1', data: { id: 'c8', name: 't1_c8', author: 'wood_and_grain', body: 'Thank you!', body_html: '<div class="md"><p>Thank you!</p></div>', score: 2, created_utc: now - 500, parent_id: 't1_c7' } }
  ] } } };
  var article = '<!doctype html><html><head><title>Slow reading</title><meta property="og:title" content="On the restorative nature of slow reading"><meta property="og:site_name" content="Essays Quarterly"><meta name="author" content="Ana Ferreira"></head><body>' +
    '<nav><a href="/">Home</a><a href="/about">About</a></nav><header>Essays Quarterly</header><div class="sidebar"><p>Subscribe to our newsletter for more essays like this one every single week.</p></div><article><h1>On the restorative nature of slow reading</h1>' +
    new Array(9).join('<p>In an era of relentless notifications, the act of sustained, unhurried attention becomes a quiet form of resistance. To read deeply is to reclaim one’s own pace of thought, resisting the algorithmic rush that demands instant reaction, and allowing ideas to settle.</p>') +
    '<h2>Sitting with ambiguity</h2><p>The practice of slow reading demands not just quiet surroundings, but a willingness to sit with ambiguity, allowing ideas to settle before we decide what they mean.</p><script>alert(1)</script></article><footer>Copyright</footer></body></html>';
  var subs = { kind: 'Listing', data: { after: null, children: [
    { kind: 't5', data: { display_name: 'woodworking', subscribers: 4200000, public_description: 'Woodworking projects, tips and techniques.' } },
    { kind: 't5', data: { display_name: 'BeginnerWoodWorking', subscribers: 650000, public_description: 'A place for beginners.' } }
  ] } };

  // Reddit's Atom feeds, written the way Reddit writes them (HTML escaped inside <content>).
  function x(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function atomEntry(d) {
    var link = 'https://www.reddit.com' + d.permalink;
    var thumb = d.preview ? '<a href="' + link + '"> <img src="' + d.preview.images[0].resolutions[0].url + '" alt="' + x(d.title) + '" /> </a>' : '';
    var body = d.selftext_html ? '<!-- SC_OFF -->' + d.selftext_html + '<!-- SC_ON -->' : '';
    var content = '<table> <tr><td> ' + thumb + ' </td><td> ' + body + ' &#32; submitted by &#32; <a href="https://www.reddit.com/user/' + d.author + '"> /u/' + d.author + ' </a> &#32; to &#32; <a href="https://www.reddit.com/r/' + d.subreddit + '/"> r/' + d.subreddit + ' </a> <br/> <span><a href="' + (d.is_self ? link : d.url) + '">[link]</a></span> &#32; <span><a href="' + link + '">[comments]</a></span> </td></tr></table>';
    return '<entry><author><name>/u/' + d.author + '</name><uri>https://www.reddit.com/user/' + d.author + '</uri></author><category term="' + d.subreddit + '" label="r/' + d.subreddit + '"/><content type="html">' + x(content) + '</content><id>t3_' + d.id + '</id>' +
      (d.preview ? '<media:thumbnail url="' + x(d.preview.images[0].resolutions[0].url) + '" />' : '') + '<link href="' + link + '" /><updated>' + new Date(d.created_utc * 1000).toISOString() + '</updated><published>' + new Date(d.created_utc * 1000).toISOString() + '</published><title>' + x(d.title) + '</title></entry>';
  }
  function atomFeed(entries) { return '<?xml version="1.0" encoding="UTF-8"?><feed xmlns="http://www.w3.org/2005/Atom" xmlns:media="http://search.yahoo.com/mrss/"><category term="woodworking" label="r/woodworking"/><updated>2026-12-16T00:00:00+00:00</updated><title>feed</title>' + entries.join('') + '</feed>'; }
  function atomComments(p) {
    var out = [atomEntry(p.data)];
    (function walk(list) { list.forEach(function (c) { if (c.kind !== 't1') return; var d = c.data;
      out.push('<entry><author><name>/u/' + d.author + '</name></author><content type="html">' + x('<!-- SC_OFF -->' + d.body_html + '<!-- SC_ON -->') + '</content><id>t1_' + d.id + '</id><link href="https://www.reddit.com' + p.data.permalink + d.id + '/"/><updated>' + new Date(d.created_utc * 1000).toISOString() + '</updated><title>/u/' + d.author + ' on ' + x(p.data.title) + '</title></entry>');
      if (d.replies && d.replies.data) walk(d.replies.data.children); }); })(comments);
    return atomFeed(out);
  }

  // Reddit's normal page ("shreddit"), the way a browser gets it.
  function a(v) { return String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;'); }
  function shPost(d) {
    var type = d.is_gallery ? 'gallery' : d.is_video ? 'video' : d.post_hint === 'image' ? 'image' : d.is_self ? 'text' : 'link';
    var img = d.preview ? '<div slot="post-media-container"><img src="https://preview.redd.it/' + d.id + '.jpg?width=640" alt=""></div>' : '';
    var gal = d.is_gallery ? '<div slot="post-media-container"><gallery-carousel><ul><li><img src="https://preview.redd.it/g1.jpg"></li><li><img data-lazy-src="https://preview.redd.it/g2.jpg"></li></ul></gallery-carousel></div>' : '';
    var vid = d.is_video ? '<shreddit-player-2 src="' + a(d.media.reddit_video.hls_url) + '" poster="https://preview.redd.it/v.jpg"></shreddit-player-2>' : '';
    var body = d.selftext_html ? '<div slot="text-body"><div class="md">' + d.selftext_html.replace(/<\/?div[^>]*>/g, '') + '</div></div>' : '';
    return '<shreddit-post author="' + a(d.author) + '" comment-count="' + d.num_comments + '" content-href="' + a(d.is_self ? 'https://www.reddit.com' + d.permalink : d.url) + '" created-timestamp="' + new Date(d.created_utc * 1000).toISOString().replace('Z', '000+0000') + '" domain="' + a(d.domain) + '" id="t3_' + d.id + '" permalink="' + a(d.permalink) + '" post-title="' + a(d.title) + '" post-type="' + type + '" score="' + d.score + '" subreddit-prefixed-name="r/' + d.subreddit + '">' + img + gal + vid + body + '</shreddit-post>';
  }
  function shComment(k, depth) {
    var d = k.data;
    if (k.kind !== 't1') return '';
    var kids = d.replies && d.replies.data ? d.replies.data.children.map(function (c) { return shComment(c, depth + 1); }).join('') : '';
    return '<shreddit-comment author="' + a(d.author) + '" thingid="t1_' + d.id + '" depth="' + depth + '" score="' + d.score + '" created="' + new Date(d.created_utc * 1000).toISOString() + '"><div slot="comment"><p>' + d.body + '</p></div>' + kids + '</shreddit-comment>';
  }
  // Old Reddit's page for a post, the way old.reddit.com writes it.
  function oldComment(k, op) {
    var d = k.data; if (k.kind !== 't1') return '';
    var kids = d.replies && d.replies.data ? d.replies.data.children.map(function (c) { return oldComment(c, op); }).join('') : '';
    return '<div class="thing comment noncollapsed" data-fullname="t1_' + d.id + '" data-author="' + a(d.author) + '"><p class="parent"></p><div class="entry unvoted"><p class="tagline"><a class="author' + (d.author === op ? ' submitter' : '') + '">' + d.author + '</a>' +
      '<span class="score unvoted" title="' + d.score + '">' + d.score + ' points</span><time datetime="' + new Date(d.created_utc * 1000).toISOString() + '">1 hour ago</time></p>' +
      '<form class="usertext"><div class="usertext-body"><div class="md"><p>' + d.body + '</p></div></div></form></div><div class="child">' + (kids ? '<div class="sitetable listing">' + kids + '</div>' : '') + '</div></div>';
  }
  function oldPage(d, list) {
    return '<!doctype html><html><body class="comments-page"><div id="siteTable" class="sitetable linklisting"><div class="thing link' + (d.is_self ? ' self' : '') + '" data-fullname="t3_' + d.id + '" data-subreddit="' + a(d.subreddit) + '" data-author="' + a(d.author) + '" data-timestamp="' + d.created_utc * 1000 + '" data-score="' + d.score + '" data-comments-count="' + d.num_comments + '" data-url="' + a(d.is_self ? d.permalink : d.url) + '" data-domain="' + a(d.domain) + '" data-permalink="' + a(d.permalink) + '">' +
      '<a class="title">' + d.title + '</a>' + (d.link_flair_text ? '<span class="linkflairlabel">' + d.link_flair_text + '</span>' : '') + '</div></div>' +
      '<div class="commentarea"><div class="sitetable nestedlisting">' + list.map(function (c) { return oldComment(c, d.author); }).join('') + '<div class="thing morechildren"></div></div></div></body></html>';
  }
  function shPage(inner) { return '<!doctype html><html><head><title>reddit</title></head><body><shreddit-app>' + inner + '</shreddit-app></body></html>'; }

  // Pick an answer for an address. With FAKE.block on, JSON is refused the way Reddit refused it on the owner's phone.
  function answer(url) {
    if (G.FAKE && G.FAKE.htmlOnly && /^https:\/\/www\.reddit\.com\//.test(url) && !/\.json|\.rss/.test(url)) {
      var hm = /\/comments\/([a-z0-9]+)/.exec(url);
      if (hm) { var hp = P.filter(function (q) { return q.data.id === hm[1]; })[0] || P[3]; return { status: 200, body: shPage(shPost(hp.data) + '<shreddit-comment-tree>' + comments.map(function (c) { return shComment(c, 0); }).join('') + '</shreddit-comment-tree>') }; }
      if (/more-posts/.test(url)) return { status: 200, body: P.slice(4).map(function (q) { var y = JSON.parse(JSON.stringify(q.data)); y.id += 'h'; return shPost(y); }).join('') };
      // Reddit's page for several communities at once sent back someone else's feed (FAKE.foreign).
      if (G.FAKE.foreign && /\/r\/[^/]*\+/.test(url)) return { status: 200, body: shPage(P.map(function (q) { var y = JSON.parse(JSON.stringify(q.data)); y.id += 'x'; y.subreddit = 'popular_stuff'; y.permalink = y.permalink.replace(/\/r\/[^/]+/, '/r/popular_stuff'); return shPost(y); }).join('')) };
      var one = /\/r\/([A-Za-z0-9_]+)\/(hot|new|top|rising)?/.exec(url);
      if (G.FAKE.foreign && one) return { status: 200, body: shPage(P.filter(function (q) { return q.data.subreddit.toLowerCase() === one[1].toLowerCase(); }).map(function (q) { return shPost(q.data); }).join('')) };
      return { status: 200, body: shPage('<shreddit-ad-post post-title="Buy things"></shreddit-ad-post>' + P.map(function (q) { return shPost(q.data); }).join('') + '<faceplate-partial loading="lazy" src="/svc/shreddit/community-more-posts/hot/?after=dDNf&amp;name=books"></faceplate-partial>') };
    }
    if (G.FAKE && G.FAKE.htmlOnly && /^https:\/\/old\.reddit\.com\/.*\/comments\/([a-z0-9]+)/.test(url) && !/\.json/.test(url)) {
      var om = /\/comments\/([a-z0-9]+)/.exec(url), op = P.filter(function (q) { return q.data.id === om[1]; })[0] || P[3];
      return { status: 200, body: oldPage(op.data, om[1] === 'wood1' ? comments : comments.slice(0, 3)) };
    }
    if (G.FAKE && G.FAKE.htmlOnly && /\.rss/.test(url)) return { status: 404, body: '2026-12-16T02:47:37Z https://rss.reddit.com/ Not Found' };
    if (G.FAKE && G.FAKE.htmlOnly && /\.json/.test(url)) return { status: 403, body: '<html><style>.theme-light{}</style><body>Blocked</body></html>' };
    if (G.FAKE && G.FAKE.block && /\.json(\?|$)/.test(url)) return { status: 403, body: '<html><body><h1>whoa there, pardner!</h1><p>Your request has been blocked due to a network policy.</p></body></html>' };
    if (/\/\.rss(\?|$)/.test(url)) {
      var mm = /\/comments\/([a-z0-9]+)/.exec(url);
      if (mm) return { status: 200, body: atomComments(P.filter(function (q) { return q.data.id === mm[1]; })[0] || P[3]) };
      if (/\/subreddits\//.test(url)) return { status: 404, body: '' };
      return { status: 200, body: atomFeed(P.map(function (q) { return atomEntry(q.data); })) };
    }
    var u = url.replace(/^https:\/\/(www|oauth|old)\.reddit\.com/, '');
    if (/^https:\/\/essays\.example\.org/.test(url)) return { status: 200, body: article, headers: { 'content-type': 'text/html' } };
    if (/^\/api\/morechildren/.test(u)) return { status: 200, body: JSON.stringify(more) };
    if (/^\/subreddits\/search/.test(u)) return { status: 200, body: JSON.stringify(subs) };
    if (/\/about(\.json)?/.test(u)) return { status: 200, body: JSON.stringify({ kind: 't5', data: { title: 'Woodworking', subscribers: 4200000, public_description: 'Projects, tips and techniques.' } }) };
    var m = /\/comments\/([a-z0-9]+)/.exec(u);
    if (m) {
      var p = P.filter(function (x) { return x.data.id === m[1]; })[0] || P[3];
      return { status: 200, body: JSON.stringify([listing([p]), listing(m[1] === 'wood1' ? comments : comments.slice(0, 3))]), headers: { etag: '"t-' + m[1] + '"' } };
    }
    if (/^\/search/.test(u)) return { status: 200, body: JSON.stringify(listing(P.slice(3, 5))) };
    if (/^\/r\/private/.test(u)) return { status: 403, body: '{"reason":"private"}' };
    if (/^\/(r|user)\//.test(u)) {
      var after = /after=([^&]+)/.exec(u);
      var page = after ? P.slice(4).map(function (x) { var y = JSON.parse(JSON.stringify(x)); y.data.id += 'b'; y.data.name = 't3_' + y.data.id; return y; }) : P;
      return { status: 200, body: JSON.stringify(listing(page, after ? null : 't3_page2')), headers: { etag: '"feed-' + (after ? 2 : 1) + '"', 'x-ratelimit-remaining': '95', 'x-ratelimit-reset': '300' } };
    }
    return { status: 404, body: '{}' };
  }
  G.FAKE = { foreign: typeof localStorage !== 'undefined' && localStorage.getItem('fakeforeign') === '1', htmlOnly: typeof localStorage !== 'undefined' && localStorage.getItem('fakehtml') === '1', block: typeof localStorage !== 'undefined' && localStorage.getItem('fakeblock') === '1', answer: answer, posts: P, comments: comments, now: now, article: article };
})(typeof window !== 'undefined' ? window : global);
