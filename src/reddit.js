// Folio: turning Reddit's JSON into plain objects, the mute filters, and small helpers.
// Pure: no DOM, no network. Runs in node (tests/unit.js) and in the app.
(function (F) {
  'use strict';
  var R = F.R = {};

  R.WWW = 'https://www.reddit.com';
  R.OAUTH = 'https://oauth.reddit.com';
  R.SORTS = ['hot', 'new', 'top', 'rising'];
  R.TOPS = [['hour', 'Past hour'], ['day', 'Today'], ['week', 'This week'], ['month', 'This month'], ['year', 'This year'], ['all', 'All time']];
  R.CSORTS = [['confidence', 'Best'], ['top', 'Top'], ['new', 'New'], ['controversial', 'Controversial'], ['old', 'Old'], ['qa', 'Q&A']];

  // ---------- names ----------
  R.cleanSub = function (s) {
    s = String(s || '').trim().replace(/^https?:\/\/[^/]*reddit\.com/i, '').replace(/^\/+/, '').replace(/^r\//i, '').replace(/\/.*$/, '');
    return /^[A-Za-z0-9_]{2,21}$/.test(s) ? s : '';
  };
  R.parseSubList = function (text) {
    var out = [], seen = {};
    String(text || '').split(/[\s,;+]+/).forEach(function (w) {
      var s = R.cleanSub(w);
      if (s && !seen[s.toLowerCase()]) { seen[s.toLowerCase()] = 1; out.push(s); }
    });
    return out;
  };

  // ---------- addresses ----------
  // A feed: subs is a list of community names ([] means the front page, only used when signed in).
  R.feedPath = function (subs, sort, t) {
    sort = R.SORTS.indexOf(sort) >= 0 ? sort : 'hot';
    var base = subs && subs.length ? '/r/' + subs.join('+') : '';
    var p = base + '/' + sort;
    return { path: p, query: sort === 'top' ? { t: t || 'day' } : {} };
  };
  R.url = function (path, query, auth) {
    var q = [], k;
    query = query || {};
    if (!auth && !/\.json$/.test(path)) path = path.replace(/\/$/, '') + '.json';
    query.raw_json = 1;
    for (k in query) if (query[k] !== undefined && query[k] !== null && query[k] !== '') q.push(encodeURIComponent(k) + '=' + encodeURIComponent(query[k]));
    return (auth ? R.OAUTH : R.WWW) + path + (q.length ? '?' + q.join('&') : '');
  };

  // ---------- small words ----------
  R.ago = function (sec, now) {
    var d = Math.max(0, (now || Date.now() / 1000) - sec);
    if (d < 60) return 'now';
    if (d < 3600) return Math.floor(d / 60) + 'm';
    if (d < 86400) return Math.floor(d / 3600) + 'h';
    if (d < 86400 * 30) return Math.floor(d / 86400) + 'd';
    if (d < 86400 * 365) return Math.floor(d / (86400 * 30)) + 'mo';
    return Math.floor(d / (86400 * 365)) + 'y';
  };
  R.num = function (n) {
    n = +n || 0;
    var a = Math.abs(n);
    if (a < 1000) return String(n);
    if (a < 10000) return (Math.round(n / 100) / 10).toString().replace(/\.0$/, '') + 'k';
    if (a < 1e6) return Math.round(n / 1000) + 'k';
    return (Math.round(n / 1e5) / 10).toString().replace(/\.0$/, '') + 'm';
  };
  R.esc = function (s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  };
  R.unesc = function (s) {
    return String(s == null ? '' : s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&#x27;/g, "'").replace(/&amp;/g, '&');
  };
  R.domainOf = function (u) {
    var m = /^https?:\/\/([^/?#]+)/i.exec(u || '');
    return m ? m[1].toLowerCase().replace(/^www\./, '') : '';
  };
  // A stable pastel for a name: one of the five hues.
  R.HUES = ['coral', 'mint', 'sky', 'butter', 'lav'];
  R.hue = function (name) {
    var h = 0, s = String(name || '').toLowerCase();
    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return R.HUES[h % R.HUES.length];
  };

  // ---------- posts ----------
  function pickRes(list, want) {
    if (!list || !list.length) return null;
    var best = list[0];
    for (var i = 0; i < list.length; i++) { best = list[i]; if (list[i].width >= want) break; }
    return best;
  }
  function img(o) { return o ? { url: R.unesc(o.url || o.u || o.gif || ''), w: o.width || o.x || 0, h: o.height || o.y || 0 } : null; }

  R.media = function (d) {
    var src = d, out = { kind: 'link', images: [], video: null, thumb: null };
    if (!d.is_video && !d.is_gallery && d.crosspost_parent_list && d.crosspost_parent_list.length) {
      var x = d.crosspost_parent_list[0];
      if (x.is_video || x.is_gallery || x.post_hint === 'image') src = x;
    }
    var pv = src.preview && src.preview.images && src.preview.images[0];
    if (pv) {
      out.thumb = img(pickRes(pv.resolutions, 320) || pv.source);
      out.big = img(pickRes(pv.resolutions, 960) || pv.source);
    }
    var url = src.url_overridden_by_dest || src.url || '';
    var rv = (src.media && src.media.reddit_video) || (src.secure_media && src.secure_media.reddit_video);
    if (src.is_gallery && src.media_metadata) {
      var items = (src.gallery_data && src.gallery_data.items) || Object.keys(src.media_metadata).map(function (k) { return { media_id: k }; });
      items.forEach(function (it) {
        var m = src.media_metadata[it.media_id];
        if (!m || m.status !== 'valid' || !m.s) return;
        var big = pickRes(m.p, 1080) || m.s;
        out.images.push({ url: R.unesc(m.s.mp4 || m.s.gif || m.s.u || ''), view: R.unesc(m.s.gif || m.s.u || big.u || ''), w: m.s.x, h: m.s.y, mp4: m.s.mp4 ? R.unesc(m.s.mp4) : '', caption: it.caption || '' });
      });
      out.kind = out.images.length ? 'gallery' : 'link';
      if (!out.thumb && out.images[0]) out.thumb = { url: out.images[0].view, w: out.images[0].w, h: out.images[0].h };
    } else if (rv) {
      out.kind = 'video';
      out.video = { hls: R.unesc(rv.hls_url || ''), mp4: R.unesc(rv.fallback_url || ''), w: rv.width, h: rv.height, gif: !!rv.is_gif, secs: rv.duration || 0 };
    } else if (/\.gifv$/i.test(url) && /imgur\.com/i.test(url)) {
      out.kind = 'video';
      out.video = { hls: '', mp4: url.replace(/\.gifv$/i, '.mp4'), gif: true };
    } else if (pv && pv.variants && pv.variants.mp4 && (/\.gif$/i.test(url) || src.post_hint === 'image')) {
      out.kind = 'video';
      out.video = { hls: '', mp4: R.unesc(pv.variants.mp4.source.url), w: pv.variants.mp4.source.width, h: pv.variants.mp4.source.height, gif: true };
    } else if (src.post_hint === 'image' || /\.(jpe?g|png|webp|gif)(\?.*)?$/i.test(url)) {
      out.kind = 'image';
      var full = pv ? img(pv.source) : { url: url, w: 0, h: 0 };
      out.images.push({ url: /\.gif(\?|$)/i.test(url) ? url : full.url, view: out.big ? out.big.url : full.url, w: full.w, h: full.h });
    } else if (src.preview && src.preview.reddit_video_preview) {
      var p = src.preview.reddit_video_preview;
      out.kind = 'video';
      out.video = { hls: R.unesc(p.hls_url || ''), mp4: R.unesc(p.fallback_url || ''), w: p.width, h: p.height, gif: !!p.is_gif };
    } else if (d.is_self) {
      out.kind = 'self';
    }
    if (!out.thumb && /^https?:/.test(d.thumbnail || '')) out.thumb = { url: R.unesc(d.thumbnail), w: d.thumbnail_width, h: d.thumbnail_height };
    return out;
  };

  R.post = function (d) {
    var m = R.media(d);
    var self = R.unesc(d.selftext || '');
    var url = d.url_overridden_by_dest || d.url || '';
    return {
      id: d.id, name: d.name || 't3_' + d.id, sub: d.subreddit, title: R.unesc(d.title || ''), author: d.author || '[deleted]',
      created: d.created_utc || 0, score: d.score || 0, comments: d.num_comments || 0,
      url: url, domain: d.domain || R.domainOf(url), permalink: d.permalink || '',
      selfHtml: d.selftext_html || '', excerpt: self.replace(/\s+/g, ' ').trim().slice(0, 280),
      flair: R.unesc(d.link_flair_text || ''), nsfw: !!d.over_18, spoiler: !!d.spoiler, pinned: !!d.stickied, locked: !!d.locked,
      isSelf: !!d.is_self, kind: m.kind, thumb: m.thumb, big: m.big || null, images: m.images, video: m.video,
      saved: !!d.saved, likes: d.likes === undefined ? null : d.likes,
      xpost: d.crosspost_parent_list && d.crosspost_parent_list[0] ? d.crosspost_parent_list[0].subreddit : ''
    };
  };
  R.isArticle = function (p) {
    if (!p || p.kind !== 'link' || p.isSelf) return false;
    var d = p.domain || '';
    return !!d && !/(^|\.)(reddit\.com|redd\.it|youtube\.com|youtu\.be|twitter\.com|x\.com|imgur\.com|gfycat\.com|streamable\.com|v\.redd\.it|tiktok\.com|instagram\.com)$/.test(d) && !/^self\./.test(d);
  };

  R.listing = function (json) {
    var data = json && json.data ? json.data : json;
    var kids = (data && data.children) || [];
    var posts = [];
    kids.forEach(function (k) { if (k && k.kind === 't3' && k.data) posts.push(R.post(k.data)); });
    return { posts: posts, after: (data && data.after) || null };
  };

  // ---------- comments ----------
  R.comment = function (k, op, depth) {
    if (!k || !k.data) return null;
    var d = k.data;
    if (k.kind === 'more') {
      return { more: true, id: d.id, count: d.count || 0, children: d.children || [], parent: d.parent_id, depth: depth };
    }
    if (k.kind !== 't1') return null;
    var c = {
      id: d.id, name: d.name || 't1_' + d.id, author: d.author || '[deleted]', score: d.score || 0, created: d.created_utc || 0,
      html: d.body_html || '', body: R.unesc(d.body || ''), depth: depth, op: !!op && d.author === op, parent: d.parent_id,
      flair: R.unesc(d.author_flair_text || ''), pinned: !!d.stickied, mod: d.distinguished === 'moderator', hidden: !!d.score_hidden,
      edited: !!d.edited, replies: []
    };
    var r = d.replies && d.replies.data && d.replies.data.children;
    if (r) r.forEach(function (rk) { var x = R.comment(rk, op, depth + 1); if (x) c.replies.push(x); });
    return c;
  };
  R.thread = function (json) {
    var postJson = json && json[0] && json[0].data && json[0].data.children && json[0].data.children[0];
    var post = postJson ? R.post(postJson.data) : null;
    var op = post ? post.author : '';
    var list = (json && json[1] && json[1].data && json[1].data.children) || [];
    var comments = [];
    list.forEach(function (k) { var c = R.comment(k, op, 0); if (c) comments.push(c); });
    return { post: post, comments: comments };
  };
  // morechildren gives a flat list; nest it under the parents it names.
  R.nestMore = function (things, op, depth0) {
    var byName = {}, top = [];
    (things || []).forEach(function (k) {
      if (!k || !k.data) return;
      var c = R.comment({ kind: k.kind, data: Object.assign({}, k.data, { replies: '' }) }, op, 0);
      if (!c) return;
      byName[c.more ? 't1_more_' + c.id : 't1_' + c.id] = c;
      c._p = k.data.parent_id;
    });
    Object.keys(byName).forEach(function (n) {
      var c = byName[n], par = byName[c._p];
      if (par && !par.more) par.replies.push(c); else top.push(c);
    });
    function fix(c, d) { c.depth = d; delete c._p; if (c.replies) c.replies.forEach(function (r) { fix(r, d + 1); }); }
    top.forEach(function (c) { fix(c, depth0); });
    return top;
  };
  R.countTree = function (cs) {
    var n = 0;
    (cs || []).forEach(function (c) { if (c.more) n += c.count; else n += 1 + R.countTree(c.replies); });
    return n;
  };

  // ---------- mute filters ----------
  // A rule: { type: 'keyword' | 'regex' | 'domain' | 'flair' | 'sub' | 'user', value, on }
  R.FTYPES = [['keyword', 'Word or phrase'], ['regex', 'Pattern (regex)'], ['domain', 'Link domain'], ['flair', 'Post flair'], ['sub', 'Community'], ['user', 'Person']];
  R.compileFilters = function (rules) {
    var out = [];
    (rules || []).forEach(function (r) {
      if (!r || r.on === false || !String(r.value || '').trim()) return;
      var v = String(r.value).trim(), lv = v.toLowerCase(), t = r.type, f = null;
      if (t === 'keyword') {
        var re = new RegExp('(^|[^a-z0-9])' + lv.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^a-z0-9])', 'i');
        f = function (p) { return re.test(p.title) || re.test(p.excerpt || ''); };
      } else if (t === 'regex') {
        try { var rx = new RegExp(v, 'i'); f = function (p) { return rx.test(p.title) || rx.test(p.excerpt || ''); }; } catch (e) { f = null; }
      } else if (t === 'domain') {
        lv = lv.replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '');
        f = function (p) { var d = (p.domain || '').toLowerCase(); return d === lv || d.slice(-lv.length - 1) === '.' + lv; };
      } else if (t === 'flair') {
        f = function (p) { return !!p.flair && p.flair.toLowerCase().indexOf(lv) >= 0; };
      } else if (t === 'sub') {
        lv = lv.replace(/^\/?r\//, '');
        f = function (p) { return (p.sub || '').toLowerCase() === lv; };
      } else if (t === 'user') {
        lv = lv.replace(/^\/?u\//, '');
        f = function (p) { return (p.author || '').toLowerCase() === lv; };
      }
      if (f) out.push(f);
    });
    return function (p) { for (var i = 0; i < out.length; i++) if (out[i](p)) return true; return false; };
  };
  R.validRule = function (type, value) {
    value = String(value || '').trim();
    if (!value) return 'Type something to mute.';
    if (type === 'regex') { try { new RegExp(value); } catch (e) { return 'That pattern has a mistake: ' + e.message; } }
    return '';
  };

  // ---------- links inside Reddit ----------
  // What a link points at, so the app can open Reddit links itself.
  R.route = function (href) {
    var h = String(href || '').trim(), m;
    if (/^\/?r\/[A-Za-z0-9_]+\/?$/.test(h)) return { to: 'sub', sub: R.cleanSub(h) };
    if (/^\/?u(ser)?\/[A-Za-z0-9_-]+\/?$/.test(h)) return { to: 'user', user: h.replace(/^\/?u(ser)?\//, '').replace(/\/$/, '') };
    m = /^(?:https?:\/\/(?:(?:www|old|new|np|m)\.)?reddit\.com)?\/r\/([A-Za-z0-9_]+)\/comments\/([a-z0-9]+)(?:\/[^/?#]*\/?([a-z0-9]+)?)?/i.exec(h);
    if (m) return { to: 'thread', sub: m[1], id: m[2], comment: m[3] || '' };
    m = /^https?:\/\/redd\.it\/([a-z0-9]+)/i.exec(h);
    if (m) return { to: 'thread', id: m[1] };
    m = /^https?:\/\/(?:(?:www|old|new|np|m)\.)?reddit\.com\/r\/([A-Za-z0-9_]+)\/?$/i.exec(h);
    if (m) return { to: 'sub', sub: m[1] };
    if (/^https?:/i.test(h)) return { to: 'web', url: h };
    if (/^\//.test(h)) return { to: 'web', url: R.WWW + h };
    return { to: 'none' };
  };


  // ---------- RSS (Atom) fallback ----------
  // Reddit's public feeds still answer when its JSON is refused. They carry fewer details: no scores or comment counts.
  R.rssUrl = function (path, query) {
    var q = [], k;
    query = query || {};
    for (k in query) if (query[k] !== undefined && query[k] !== null && query[k] !== '' && k !== 'raw_json' && k !== 'depth') q.push(encodeURIComponent(k) + '=' + encodeURIComponent(query[k]));
    return R.WWW + path.replace(/\.json$/, '').replace(/\/$/, '') + '/.rss' + (q.length ? '?' + q.join('&') : '');
  };
  function tag(x, name) { var m = new RegExp('<' + name + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + name + '>').exec(x); return m ? m[1].trim() : ''; }
  function attr(x, name, a) { var m = new RegExp('<' + name + '\\s[^>]*' + a + '="([^"]*)"').exec(x); return m ? R.unesc(m[1]) : ''; }
  function cdata(t) { return t.replace(/^<!\[CDATA\[([\s\S]*)\]\]>$/, '$1'); }
  function entries(xml) { return String(xml || '').split(/<entry[\s>]/).slice(1).map(function (e) { return e.split('</entry>')[0]; }); }
  function textOf(html) { return R.unesc(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim(); }
  R.isAtom = function (text) { return /^\s*(<\?xml[^>]*>\s*)?<feed[\s>]/.test(String(text || '')); };
  R.atomPost = function (e) {
    var id = tag(e, 'id').replace(/^t3_/, '');
    var link = attr(e, 'link', 'href');
    var html = R.unesc(cdata(tag(e, 'content')));
    var sub = attr(e, 'category', 'term') || (/\/r\/([A-Za-z0-9_]+)\//.exec(link) || [])[1] || '';
    var author = tag(tag(e, 'author'), 'name').replace(/^\/?u\//, '') || '[deleted]';
    var thumb = (/<img[^>]+src="([^"]+)"/.exec(html) || [])[1] || attr(e, 'media:thumbnail', 'url');
    var outer = (/<a href="([^"]+)">\[link\]<\/a>/.exec(html) || [])[1] || '';
    outer = R.unesc(outer);
    var md = (/<!-- SC_OFF -->([\s\S]*?)<!-- SC_ON -->/.exec(html) || [])[1] || '';
    md = md.replace(/^\s*<div class="md">/, '').replace(/<\/div>\s*$/, '');
    var isSelf = !outer || /reddit\.com\/r\/[^/]+\/comments\//.test(outer);
    var url = isSelf ? link : outer;
    var dom = R.domainOf(url);
    var kind = isSelf ? 'self' : /\.(jpe?g|png|webp|gif)(\?|$)/i.test(url) || dom === 'i.redd.it' ? 'image' : /reddit\.com\/gallery\//.test(url) ? 'gallery' : dom === 'v.redd.it' ? 'video' : 'link';
    var t = thumb ? { url: R.unesc(thumb), w: 0, h: 0 } : null;
    var excerpt = textOf(md).slice(0, 280);
    return {
      id: id, name: 't3_' + id, sub: sub, title: R.unesc(tag(e, 'title')), author: author,
      created: Date.parse(tag(e, 'published') || tag(e, 'updated')) / 1000 || 0, score: null, comments: null,
      url: url, domain: isSelf ? 'self.' + sub : dom, permalink: link.replace(/^https?:\/\/[^/]+/, ''),
      selfHtml: isSelf ? md : '', excerpt: excerpt, flair: '', nsfw: false, spoiler: false, pinned: false, locked: false,
      isSelf: isSelf, kind: kind === 'gallery' || kind === 'video' ? 'link' : kind, thumb: t, big: t,
      images: kind === 'image' ? [{ url: url, view: url, w: 0, h: 0 }] : [], video: null, saved: false, likes: null, xpost: '', rss: true,
      watch: kind === 'gallery' || kind === 'video'
    };
  };
  R.atom = function (xml) {
    var posts = [];
    entries(xml).forEach(function (e) { if (/<id>t3_/.test(e)) posts.push(R.atomPost(e)); });
    return { posts: posts, after: null };
  };
  // A post's own feed: the post, then its comments as one flat list (RSS has no reply tree).
  R.atomThread = function (xml) {
    var es = entries(xml), post = null, comments = [];
    es.forEach(function (e) {
      var id = tag(e, 'id');
      if (/^t3_/.test(id)) { post = R.atomPost(e); return; }
      if (!/^t1_/.test(id)) return;
      var html = R.unesc(cdata(tag(e, 'content')));
      var author = tag(tag(e, 'author'), 'name').replace(/^\/?u\//, '') || '[deleted]';
      comments.push({ id: id.slice(3), name: id, author: author, score: 0, created: Date.parse(tag(e, 'updated')) / 1000 || 0,
        html: html, body: textOf(html), depth: 0, op: !!post && author === post.author, parent: '', flair: '', pinned: false, mod: false, hidden: true, edited: false, replies: [] });
    });
    return { post: post, comments: comments };
  };

  // ---------- the backup file ----------
  R.BACKUP = 'folio_backup_v1';
  R.checkBackup = function (o) {
    if (!o || typeof o !== 'object') return 'That file is not a Folio backup.';
    if (o.schema !== R.BACKUP) return 'That file is not a Folio backup (it has no "' + R.BACKUP + '" mark).';
    if (o.subs && !Array.isArray(o.subs)) return 'The communities list in that file is broken.';
    return '';
  };
})(typeof window !== 'undefined' ? (window.F = window.F || {}) : (global.F = global.F || {}));
