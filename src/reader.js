// Folio: making HTML safe to show (Reddit's own text) and pulling the article out of a web page (Reader mode).
// Browser only (uses DOMParser). Never runs a page's scripts: everything goes through a whitelist.
(function (F) {
  'use strict';
  var R = F.R, RD = F.RD = {};

  var KEEP = { P: 1, A: 1, EM: 1, I: 1, STRONG: 1, B: 1, DEL: 1, S: 1, SUP: 1, SUB: 1, CODE: 1, PRE: 1, BLOCKQUOTE: 1, UL: 1, OL: 1, LI: 1,
    H1: 1, H2: 1, H3: 1, H4: 1, H5: 1, H6: 1, HR: 1, BR: 1, TABLE: 1, THEAD: 1, TBODY: 1, TR: 1, TH: 1, TD: 1, SPAN: 1, IMG: 1, FIGURE: 1, FIGCAPTION: 1 };
  var DROP = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, IFRAME: 1, OBJECT: 1, EMBED: 1, FORM: 1, INPUT: 1, BUTTON: 1, SELECT: 1, TEXTAREA: 1, SVG: 1, CANVAS: 1, VIDEO: 1, AUDIO: 1, TEMPLATE: 1, LINK: 1, META: 1 };

  function abs(u, base) {
    try { return new URL(u, base || 'https://www.reddit.com/').href; } catch (e) { return ''; }
  }
  // Copy a node tree, keeping only whitelisted tags and a few safe attributes.
  function clean(node, base, out, doc) {
    for (var c = node.firstChild; c; c = c.nextSibling) {
      if (c.nodeType === 3) { out.appendChild(doc.createTextNode(c.nodeValue)); continue; }
      if (c.nodeType !== 1) continue;
      var tag = c.tagName.toUpperCase();
      if (DROP[tag]) continue;
      if (!KEEP[tag]) { clean(c, base, out, doc); continue; }
      var el = doc.createElement(tag);
      if (tag === 'A') {
        var href = c.getAttribute('href') || '';
        if (/^\s*javascript:/i.test(href)) href = '';
        var rt = R.route(href);
        var full = rt.to === 'web' ? rt.url : /^\//.test(href) ? R.WWW + href : href;
        if (/^https?:|^\//.test(full) || rt.to !== 'none') {
          el.setAttribute('data-act', 'link');
          el.setAttribute('data-href', /^\//.test(href) ? href : full);
        }
        el.setAttribute('class', 'lnk');
      } else if (tag === 'IMG') {
        var src = c.getAttribute('src') || c.getAttribute('data-src') || '';
        var ss = c.getAttribute('srcset') || c.getAttribute('data-srcset');
        if ((!src || /^data:/.test(src)) && ss) src = ss.split(',').pop().trim().split(' ')[0];
        src = abs(src, base);
        if (!/^https:/.test(src)) continue;
        el.setAttribute('src', src);
        el.setAttribute('loading', 'lazy');
        el.setAttribute('alt', c.getAttribute('alt') || '');
        el.setAttribute('data-act', 'zoomimg');
      } else if (tag === 'SPAN') {
        if (/md-spoiler-text/.test(c.getAttribute('class') || '')) { el.setAttribute('class', 'spoil'); el.setAttribute('data-act', 'spoil'); }
      } else if (tag === 'TD' || tag === 'TH') {
        var al = c.getAttribute('align');
        if (al === 'left' || al === 'right' || al === 'center') el.setAttribute('style', 'text-align:' + al);
      }
      clean(c, base, el, doc);
      out.appendChild(el);
    }
    return out;
  }

  // Reddit's body_html (already raw thanks to raw_json=1, but may still be entity-escaped in old saves).
  RD.md = function (html) {
    if (!html) return '';
    if (/^&lt;/.test(html)) html = R.unesc(html);
    var doc = new DOMParser().parseFromString('<div>' + html + '</div>', 'text/html');
    var box = doc.createElement('div');
    clean(doc.body, R.WWW + '/', box, doc);
    return box.innerHTML;
  };


  // ---------- Reddit's normal pages (the "shreddit" HTML a browser gets) ----------
  // Used when Reddit refuses its JSON and RSS to guests. Posts are <shreddit-post> elements whose attributes carry
  // title, author, score and so on; comments are nested <shreddit-comment> elements. Ads use another tag and never match.
  function at(el, n) { var v = el.getAttribute(n); return v == null ? '' : v; }
  function numAttr(el, n) { var v = el.getAttribute(n); return v == null || v === '' || isNaN(+v) ? null : +v; }
  function firstImg(el) {
    var imgs = el.querySelectorAll('img');
    for (var i = 0; i < imgs.length; i++) {
      var src = imgs[i].getAttribute('src') || imgs[i].getAttribute('data-lazy-src') || '';
      if (/^https:\/\/(preview|i|external-preview)\.redd\.it\//.test(src)) return src;
    }
    return '';
  }
  RD.shredditPost = function (el) {
    var id = at(el, 'id').replace(/^t3_/, '') || (at(el, 'permalink').match(/\/comments\/([a-z0-9]+)/) || [])[1] || '';
    var permalink = at(el, 'permalink');
    var href = at(el, 'content-href') || (permalink ? R.WWW + permalink : '');
    var type = at(el, 'post-type');
    var sub = at(el, 'subreddit-prefixed-name').replace(/^r\//, '') || at(el, 'subreddit-name') || (permalink.match(/^\/r\/([^/]+)/) || [])[1] || '';
    var bodyEl = el.querySelector('[slot="text-body"]');
    var bodyHtml = bodyEl ? (bodyEl.querySelector('.md') || bodyEl).innerHTML : '';
    var text = bodyEl ? bodyEl.textContent.replace(/\s+/g, ' ').trim() : '';
    var thumb = firstImg(el);
    var images = [];
    var gal = el.querySelectorAll('gallery-carousel img, [slot="post-media-container"] gallery-carousel img');
    for (var g = 0; g < gal.length; g++) {
      var gs = gal[g].getAttribute('src') || gal[g].getAttribute('data-lazy-src') || '';
      if (gs && images.every(function (x) { return x.url !== gs; })) images.push({ url: gs, view: gs, w: 0, h: 0 });
    }
    var player = el.querySelector('shreddit-player, shreddit-player-2');
    var hls = player ? (player.getAttribute('src') || '') : '';
    var kind = type === 'gallery' && images.length ? 'gallery'
      : (type === 'video' || /v\.redd\.it/.test(href)) && /\.m3u8/.test(hls) ? 'video'
      : type === 'image' || /\.(jpe?g|png|webp|gif)(\?|$)/i.test(href) || /i\.redd\.it/.test(href) ? 'image'
      : type === 'text' || type === 'self' || (!type && /\/comments\//.test(href)) ? 'self' : 'link';
    if (kind === 'image') images = [{ url: /i\.redd\.it|\.(jpe?g|png|webp|gif)/i.test(href) ? href : thumb, view: thumb || href, w: 0, h: 0 }];
    var created = Date.parse(at(el, 'created-timestamp').replace(/(\.\d{3})\d*/, '$1').replace(/\+0000$/, 'Z')) / 1000 || 0;
    var t = thumb ? { url: thumb, w: 0, h: 0 } : null;
    var isSelf = kind === 'self';
    return {
      id: id, name: 't3_' + id, sub: sub, title: at(el, 'post-title'), author: at(el, 'author') || '[deleted]', created: created,
      score: numAttr(el, 'score'), comments: numAttr(el, 'comment-count'), url: isSelf ? R.WWW + permalink : href,
      domain: at(el, 'domain') || R.domainOf(href), permalink: permalink, selfHtml: isSelf ? bodyHtml : '', excerpt: text.slice(0, 280),
      flair: (el.querySelector('shreddit-post-flair') || { textContent: '' }).textContent.replace(/\s+/g, ' ').trim(),
      nsfw: el.hasAttribute('nsfw'), spoiler: el.hasAttribute('spoiler'), pinned: el.hasAttribute('stickied') || el.hasAttribute('pinned'), locked: false,
      isSelf: isSelf, kind: kind, thumb: t, big: t, images: kind === 'gallery' || kind === 'image' ? images : [],
      video: kind === 'video' ? { hls: hls, mp4: '', w: 0, h: 0, gif: false } : null, saved: false, likes: null, xpost: '', html: true
    };
  };
  RD.shreddit = function (html) {
    var doc = new DOMParser().parseFromString(html || '', 'text/html');
    var posts = [], seen = {};
    doc.querySelectorAll('shreddit-post').forEach(function (el) {
      if (el.hasAttribute('promoted') || /promoted/i.test(at(el, 'view-context'))) return;
      var p = RD.shredditPost(el);
      if (p.id && p.title && !seen[p.id]) { seen[p.id] = 1; posts.push(p); }
    });
    // The next page: Reddit's own "more posts" address, kept as it is.
    var next = null;
    doc.querySelectorAll('faceplate-partial[src]').forEach(function (fp) { var src = fp.getAttribute('src'); if (!next && /more-posts|after=/.test(src)) next = R.unesc(src); });
    return { posts: posts, after: null, next: next };
  };
  RD.shredditThread = function (html) {
    var doc = new DOMParser().parseFromString(html || '', 'text/html');
    var pe = doc.querySelector('shreddit-post');
    var post = pe ? RD.shredditPost(pe) : null;
    var op = post ? post.author : '';
    function walk(el, depth) {
      var body = el.querySelector(':scope > [slot="comment"]') || el.querySelector('[slot="comment"]');
      var c = {
        id: at(el, 'thingid').replace(/^t1_/, ''), name: at(el, 'thingid'), author: at(el, 'author') || '[deleted]',
        score: numAttr(el, 'score') || 0, created: Date.parse(at(el, 'created')) / 1000 || 0, html: body ? body.innerHTML : '',
        body: body ? body.textContent.trim() : '', depth: depth, op: !!op && at(el, 'author') === op, parent: at(el, 'parentid'),
        flair: '', pinned: el.hasAttribute('stickied'), mod: at(el, 'distinguished') === 'moderator', hidden: numAttr(el, 'score') == null, edited: false, replies: []
      };
      var kids = el.querySelectorAll(':scope > shreddit-comment, :scope > * > shreddit-comment');
      kids.forEach(function (k) { if (k.parentElement.closest('shreddit-comment') === el) c.replies.push(walk(k, depth + 1)); });
      return c;
    }
    var comments = [];
    doc.querySelectorAll('shreddit-comment').forEach(function (el) {
      var par = el.parentElement && el.parentElement.closest('shreddit-comment');
      if (!par) comments.push(walk(el, 0));
    });
    return { post: post, comments: comments };
  };

  // ---------- Reader mode ----------
  var BAD = /(comment|meta|footer|footnote|sidebar|share|social|related|promo|advert|ad-|sponsor|newsletter|subscribe|cookie|popup|modal|nav|menu|breadcrumb|byline-author-bio)/i;
  var GOOD = /(article|body|content|entry|main|page|post|text|story|blog)/i;

  function score(el) {
    var s = 0, ps = el.querySelectorAll('p');
    for (var i = 0; i < ps.length; i++) {
      var t = ps[i].textContent.trim();
      if (t.length < 25) continue;
      s += 1 + Math.min(3, Math.floor(t.length / 100)) + (t.split(',').length - 1) * 0.3;
    }
    var id = (el.id || '') + ' ' + (el.className && el.className.baseVal === undefined ? el.className : '');
    if (GOOD.test(id)) s *= 1.25;
    if (BAD.test(id)) s *= 0.3;
    var links = 0;
    el.querySelectorAll('a').forEach(function (a) { links += a.textContent.length; });
    var text = el.textContent.length || 1;
    return s * (1 - Math.min(0.9, links / text));
  }

  // Old Reddit's page for a post (old.reddit.com/r/x/comments/id/?limit=500): every comment is in the page, nested.
  RD.oldThread = function (html) {
    var doc = new DOMParser().parseFromString(html || '', 'text/html');
    var te = doc.querySelector('#siteTable .thing.link');
    if (!te) return { post: null, comments: [] };
    var A = function (el, k) { return el.getAttribute(k) || ''; };
    var self = te.querySelector('.expando .usertext-body .md');
    var url = A(te, 'data-url'), isSelf = /^\/r\//.test(url) || te.classList.contains('self');
    var d = {
      id: A(te, 'data-fullname').replace(/^t3_/, ''), subreddit: A(te, 'data-subreddit'), author: A(te, 'data-author'),
      title: ((te.querySelector('a.title') || {}).textContent || '').trim(), created_utc: (+A(te, 'data-timestamp') || 0) / 1000,
      score: +A(te, 'data-score') || 0, num_comments: +A(te, 'data-comments-count') || 0, url: isSelf ? R.WWW + A(te, 'data-permalink') : url,
      domain: A(te, 'data-domain'), permalink: A(te, 'data-permalink'), is_self: isSelf, selftext: self ? self.textContent : '',
      selftext_html: self ? '<div class="md">' + self.innerHTML + '</div>' : null,
      link_flair_text: ((te.querySelector('.linkflairlabel') || {}).textContent || '').trim(), over_18: te.classList.contains('over18'),
      spoiler: te.classList.contains('spoiler'), stickied: te.classList.contains('stickied')
    };
    var post = R.post(d);
    post.thin = true;   // no pictures or video details: keep the feed's copy of the post if there is one
    function walk(el, depth) {
      var entry = el.querySelector(':scope > .entry'), md = entry && entry.querySelector('.usertext-body .md');
      var sc = entry && entry.querySelector('.score.unvoted');
      var tm = entry && entry.querySelector('time');
      var c = {
        id: A(el, 'data-fullname').replace(/^t1_/, ''), name: A(el, 'data-fullname'), author: A(el, 'data-author') || '[deleted]',
        score: sc ? parseInt(sc.getAttribute('title') || sc.textContent, 10) || 0 : 0, created: tm ? Date.parse(tm.getAttribute('datetime')) / 1000 : 0,
        html: md ? md.innerHTML : '', body: md ? md.textContent.trim() : '', depth: depth,
        op: !!(entry && entry.querySelector('.tagline .submitter')), parent: '', flair: '', pinned: el.classList.contains('stickied'),
        mod: !!(entry && entry.querySelector('.tagline .moderator')), hidden: !sc, edited: false, replies: []
      };
      kids(el.querySelector(':scope > .child > .sitetable'), depth + 1).forEach(function (k) { k.parent = c.name; c.replies.push(k); });
      return c;
    }
    function kids(table, depth) {
      if (!table) return [];
      var out = [];
      Array.prototype.forEach.call(table.children, function (el) {
        if (el.classList.contains('comment') && el.classList.contains('thing') && !el.classList.contains('deleted')) out.push(walk(el, depth));
        else if (el.classList.contains('comment') && el.classList.contains('deleted')) {
          // A removed comment with replies: keep it as a stub so the replies keep their place.
          var w = walk(el, depth); if (w.replies.length) { w.author = '[deleted]'; w.html = '<p><em>Removed</em></p>'; out.push(w); }
        }
      });
      return out;
    }
    return { post: post, comments: kids(doc.querySelector('.commentarea > .sitetable'), 0) };
  };

  // Reader mode shows a piece one block to a card: a heading goes with what follows it; lists, quotes and pictures stand alone.
  RD.blocks = function (html) {
    var doc = new DOMParser().parseFromString('<div id="r">' + (html || '') + '</div>', 'text/html');
    var out = [], hold = '';
    Array.prototype.forEach.call(doc.getElementById('r').childNodes, function (n) {
      var h = n.nodeType === 1 ? n.outerHTML : n.nodeType === 3 && n.textContent.trim() ? '<p>' + R.esc(n.textContent.trim()) + '</p>' : '';
      if (!h) return;
      if (n.nodeType === 1 && /^H[1-6]$/.test(n.tagName)) { hold += h; return; }
      if (n.nodeType === 1 && !n.textContent.trim() && !n.querySelector('img,video')) return;
      out.push(hold + h); hold = '';
    });
    if (hold) out.push(hold);
    return out;
  };

  RD.extract = function (html, url) {
    var doc = new DOMParser().parseFromString(html || '', 'text/html');
    var meta = function (sel) { var m = doc.querySelector(sel); return m ? (m.getAttribute('content') || '').trim() : ''; };
    var title = meta('meta[property="og:title"]') || (doc.querySelector('h1') ? doc.querySelector('h1').textContent.trim() : '') || (doc.title || '').trim();
    var site = meta('meta[property="og:site_name"]') || R.domainOf(url);
    var byline = meta('meta[name="author"]') || meta('meta[property="article:author"]');
    if (/^https?:/.test(byline)) byline = '';
    var lead = meta('meta[property="og:image"]');
    ['script', 'style', 'noscript', 'iframe', 'form', 'nav', 'header', 'footer', 'aside', 'svg', 'button'].forEach(function (t) {
      doc.querySelectorAll(t).forEach(function (n) { n.remove(); });
    });
    doc.querySelectorAll('[class],[id]').forEach(function (n) {
      var id = (n.id || '') + ' ' + (typeof n.className === 'string' ? n.className : '');
      if (BAD.test(id) && !GOOD.test(id) && n.tagName !== 'BODY' && n.tagName !== 'HTML' && n.querySelectorAll('p').length < 3) n.remove();
    });
    var best = doc.querySelector('article'), bestScore = best ? score(best) * 1.2 : 0;
    doc.querySelectorAll('div, section, main').forEach(function (el) {
      var s = score(el);
      if (s > bestScore) { best = el; bestScore = s; }
    });
    if (!best || bestScore < 3) return { ok: false, title: title, site: site, why: 'Folio could not find an article on that page.' };
    // A parent that holds more of the same is often the real article (text split into several boxes).
    var par = best.parentElement;
    if (par && par.tagName !== 'BODY' && score(par) > bestScore * 1.3) best = par;
    var box = doc.createElement('div');
    clean(best, url, box, doc);
    // Tidy: drop empty paragraphs and a repeated title.
    box.querySelectorAll('p, li, figure').forEach(function (n) { if (!n.textContent.trim() && !n.querySelector('img')) n.remove(); });
    var h = box.querySelector('h1');
    if (h && title && h.textContent.trim() === title) h.remove();
    var words = (box.textContent.match(/\S+/g) || []).length;
    return { ok: words > 80, title: title, site: site, byline: byline, lead: /^https:/.test(lead) && !box.querySelector('img') ? lead : '', html: box.innerHTML, words: words, mins: Math.max(1, Math.round(words / 230)), why: words > 80 ? '' : 'That page has too little text for Reader mode.' };
  };
})(typeof window !== 'undefined' ? (window.F = window.F || {}) : (global.F = global.F || {}));
