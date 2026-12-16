// Folio: the app. Tabs, pushed pages, sheets, the viewer, every tap (ACT), gestures, loading feeds and threads,
// the back gesture and what Android tells the page.
(function (F) {
  'use strict';
  var R = F.R, ME = F.ME, NET = F.NET, U = F.UI, NAT = F.NAT;
  var A = F.APP = {};
  F.BUILD = '__BUILD__';
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var tab = 'feed', stack = [], sheetOn = false, viewerOn = null;
  var home = null, search = { q: '', scope: 'posts' };
  U.ftype = 'keyword';

  // ---------- look ----------
  A.look = function () {
    var S = ME.set, h = document.documentElement, th = ME.themeNow();
    h.classList.remove('linen', 'sepia', 'ink');
    h.classList.add(th);
    h.classList.toggle('serif', !!S.serif);
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    h.classList.toggle('calm', !!S.calm || reduce);
    h.classList.toggle('lefty', S.hand === 'left');
    h.style.setProperty('--size', S.size + 'px');
    h.style.setProperty('--lead', S.lead);
    var bg = th === 'ink' ? '#000000' : th === 'sepia' ? '#F3E9D7' : '#F7F4EF';
    NAT.call('bars', bg, th !== 'ink');
  };
  // Android tells the page how big the status bar and gesture bar are (edge to edge).
  A.insets = function (top, bottom) {
    document.documentElement.style.setProperty('--sat', top + 'px');
    document.documentElement.style.setProperty('--sab', bottom + 'px');
  };

  A.toast = function (msg, undo) {
    var t = $('#toast');
    t.innerHTML = R.esc(msg) + (undo ? '<button data-act="undo">Undo</button>' : '');
    A._undo = undo || null;
    t.classList.add('on');
    clearTimeout(A._tt);
    A._tt = setTimeout(function () { t.classList.remove('on'); A._undo = null; }, undo ? 4500 : 2600);
  };

  // ---------- feeds ----------
  function Feed(src, sort, t) { this.src = src; this.sort = sort || 'hot'; this.t = t || 'day'; this.posts = []; this.after = null; this.loading = false; this.done = false; this.err = ''; this.seen = {}; this.muted = 0; this.gen = 0; }
  A.Feed = Feed;
  function subsOf(src) {
    if (src.type === 'curated') return ME.subs.slice();
    if (src.type === 'multi') { var m = ME.multis.filter(function (x) { return x.name === src.name; })[0]; return m ? m.subs.slice() : []; }
    if (src.type === 'sub') return [src.name];
    return [];
  }
  function isDigest(fd) {
    if (!ME.set.digest || fd !== home) return false;
    var d = ME.set.digestSrc;
    return d === 'curated' ? fd.src.type === 'curated' : fd.src.type === 'multi' && d === 'm:' + fd.src.name;
  }
  A.load = function (fd, more, onDone) {
    if (fd.loading || (more && fd.done)) return;
    if (fd.src.type === 'saved') {
      fd.posts = ME.saved.map(function (s) { return s.post; }); fd.done = true; fd.loading = false; onDone && onDone(); return;
    }
    var subs = subsOf(fd.src), signed = F.AUTH.signed();
    if (fd.src.type !== 'user' && !subs.length && !(signed && fd.src.type === 'curated')) { fd.needSubs = true; fd.done = true; onDone && onDone(); return; }
    fd.needSubs = false;
    fd.digest = isDigest(fd);
    if (!more) { fd.posts = []; fd.after = null; fd.done = false; fd.seen = {}; fd.muted = 0; fd.err = ''; fd.offline = 0; fd.pages = 0; fd.foreign = 0; if (!fd.keepSplit) fd.split = null; }
    if (!more && !fd.split && !signed && A.mode === 'html' && Date.now() < (A.splitUntil || 0) && fd.src.type !== 'user' && subs.length > 1) {
      fd.split = subs.map(function (x) { return { sub: x, next: null, done: false }; }); fd.splitAt = 0;
    }
    fd.loading = true; fd.err = '';
    var gen = ++fd.gen;
    var path, query;
    if (fd.src.type === 'user') { path = '/user/' + fd.src.name + '/submitted'; query = { sort: fd.sort, t: fd.sort === 'top' ? fd.t : undefined }; }
    else { var fp = R.feedPath(subs, fd.sort, fd.t); path = fp.path; query = fp.query; }
    query.limit = fd.digest ? Math.min(100, ME.set.digestN + 10) : 25;
    if (fd.after && fd.after !== 'page') query.after = fd.after;
    // Only the communities you chose: a post from anywhere else never reaches the screen.
    var mine = {};
    subs.forEach(function (x) { mine[x.toLowerCase()] = 1; });
    var guard = fd.src.type !== 'user' && subs.length > 0;
    var keep = function (L, got) {
      var kept = 0, foreign = 0;
      L.posts.forEach(function (p) {
        if (guard && !mine[String(p.sub).toLowerCase()]) { foreign++; return; }
        if (fd.seen[p.id]) return;
        fd.seen[p.id] = 1;
        if (ME.muted(p)) { fd.muted++; return; }
        if (ME.set.hideRead && ME.readSet[p.id] && fd.src.type !== 'user') return;
        fd.posts.push(p); kept++;
      });
      fd.foreign = (fd.foreign || 0) + foreign;
      return { kept: kept, foreign: foreign };
    };
    var finish = function () {
      fd.pages = (fd.pages || 0) + 1;
      fd.loading = false;
      if (fd.digest) {
        if (fd.posts.length >= ME.set.digestN || !fd.after || fd.pages >= 6) { fd.posts = fd.posts.slice(0, ME.set.digestN); fd.done = true; }
        else { onDone && onDone(); return A.load(fd, true, onDone); }
      } else if (!fd.after) fd.done = true;
      onDone && onDone();
    };
    var fail = function (err) {
      if (gen !== fd.gen) return;
      fd.loading = false; fd.err = (err.message || 'Could not load.') + (err.detail ? ' Reddit said: "' + err.detail + '"' : '');
      onDone && onDone();
    };
    // Reddit's normal page for several communities together can come back as some other feed. Then Folio reads
    // each of your communities on its own page, four at a time, and mixes them, round by round.
    if (fd.split) {
      var q = fd.split.filter(function (x) { return !x.done; });
      var take = [];
      for (var k = 0; k < q.length && take.length < 4; k++) take.push(q[(fd.splitAt + k) % q.length]);
      fd.splitAt = (fd.splitAt || 0) + take.length;
      Promise.all(take.map(function (x) {
        var fp1 = R.feedPath([x.sub], fd.sort, fd.t);
        return A.getList(fp1.path, fp1.query, { ttl: NET.TTL.feed, next: x.next }).then(function (got) {
          var L = A.listOf(got);
          x.next = got.html ? L.next || null : null;
          if (!got.html && L.after) { x.next = null; }
          if (!x.next) x.done = true;
          return L.posts;
        }, function (err) { x.done = true; x.err = err; return []; });
      })).then(function (lists) {
        if (gen !== fd.gen) return;
        var mixed = [], most = Math.max.apply(null, [0].concat(lists.map(function (l) { return l.length; })));
        for (var i = 0; i < most; i++) lists.forEach(function (l) { if (l[i]) mixed.push(l[i]); });
        keep({ posts: mixed });
        fd.rss = false; fd.how = 'html';
        fd.after = fd.split.some(function (x) { return !x.done; }) ? 'page' : null;
        if (!mixed.length && !fd.posts.length) { var e1 = take.filter(function (x) { return x.err; })[0]; if (e1) return fail(e1.err); }
        finish();
      });
      onDone && onDone();
      return;
    }
    F.AUTH.ensure().then(function () {
      return A.getList(path, query, { ttl: NET.TTL.feed, next: more ? fd.next : null });
    }).then(function (got) {
      if (gen !== fd.gen) return;
      var r = got.r, L = A.listOf(got);
      fd.rss = !!got.rss; fd.how = got.html ? 'html' : got.rss ? 'rss' : 'json';
      fd.next = L.next || null;
      if (got.html) L.after = L.next ? 'page' : null;
      var n = keep(L, got);
      // Mostly other communities on a page meant to be yours: switch to one page per community.
      if (guard && subs.length > 1 && n.foreign > n.kept && !fd.split) {
        fd.split = subs.map(function (x) { return { sub: x, next: null, done: false }; });
        fd.splitAt = 0; fd.loading = false; fd.after = 'page'; fd.done = false;
        A.splitUntil = Date.now() + 30 * 60000;
        return A.load(fd, true, onDone);
      }
      fd.after = L.after;
      if (r.offline) { fd.offline = r.at; fd.why = r.why; }
      finish();
    }).catch(fail);
    onDone && onDone();
  };


  // ---------- one list from Reddit: its JSON, else its RSS, else its normal page ----------
  // Reddit refuses guests different ways on different days. Folio tries the three in order and remembers for
  // 30 minutes which one answered, so it does not ask three times for every list.
  A.rssUntil = 0; A.mode = 'json';
  function refused(err) { return err && (err.status === 403 || err.status === 401 || err.status === -1 || err.status === 404 && A.mode !== 'json'); }
  A.useRss = function () { return !F.AUTH.signed() && Date.now() < A.rssUntil && A.mode !== 'json'; };
  function htmlUrl(path, query) {
    var q = [];
    ['t', 'sort', 'q', 'context'].forEach(function (k) { if (query[k]) q.push(k + '=' + encodeURIComponent(query[k])); });
    return R.WWW + path.replace(/\.json$/, '').replace(/\/$/, '') + '/' + (q.length ? '?' + q.join('&') : '');
  }
  A.getList = function (path, query, opts) {
    opts = opts || {};
    var signed = F.AUTH.signed();
    var url = R.url(path, query, signed);
    var tries = {
      json: function () { return NET.get(url, { ttl: opts.ttl, prio: opts.prio }).then(function (r) { return { r: r, json: r.json }; }); },
      rss: function () {
        return NET.get(R.rssUrl(path, query), { ttl: opts.ttl, raw: true, prio: opts.prio }).then(function (r) {
          if (!R.isAtom(r.text)) { var e = new Error('Reddit\'s RSS feed sent a page instead.'); e.status = -1; throw e; }
          return { r: r, rss: true, text: r.text };
        });
      },
      html: function (newOnly) {
        if (newOnly === true) opts = Object.assign({}, opts, { newOnly: true });
        if (/^\/(api|subreddits)\//.test(path)) { var e0 = new Error('Not on Reddit\'s normal pages.'); e0.status = 404; return Promise.reject(e0); }
        // A thread: Old Reddit's page first. It holds every comment (up to 500), nested, with no "more" buttons.
        if (/\/comments\//.test(path) && !opts.next && !opts.newOnly) {
          var q = 'limit=500&sort=' + encodeURIComponent(query.sort || 'confidence') + (opts.deep ? '&depth=20' : '') + (query.context ? '&context=' + query.context : '');
          return NET.get('https://old.reddit.com' + path.replace(/\.json$/, '').replace(/\/$/, '') + '/?' + q + (opts.deep ? '#folio-more' : ''), { ttl: opts.deep ? 0 : opts.ttl, raw: true, prio: opts.prio }).then(function (r) {
            if ((r.text || '').indexOf('commentarea') < 0) throw new Error('no old page');
            return { r: r, html: true, old: true, text: r.text };
          }).catch(function () { return tries.html.call(null, true); });
        }
        // "#folio-more" (never sent to Reddit) asks Folio's browser to keep loading comments for longer.
        return NET.get(opts.next ? R.WWW + opts.next : htmlUrl(path, query) + (opts.deep ? '#folio-more' : ''), { ttl: opts.deep ? 0 : opts.ttl, raw: true, prio: opts.prio }).then(function (r) {
          if ((r.text || '').indexOf('<shreddit-') < 0) { var e = new Error('Reddit\'s page had no posts Folio could read.'); e.status = -1; e.detail = (r.text || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120); throw e; }
          return { r: r, html: true, text: r.text };
        });
      }
    };
    // RSS last: from December 2026 Reddit answers its RSS addresses with "Not Found".
    var order = ['json', 'html', 'rss'];
    if (signed) order = ['json'];
    else if (opts.next) order = ['html'];
    else if (Date.now() < A.rssUntil && A.mode !== 'json') order = [A.mode].concat(order.filter(function (m) { return m !== A.mode; }));
    var first = null;
    var step = function (i) {
      return tries[order[i]]().then(function (got) {
        if (!signed && order[i] !== 'json') { A.mode = order[i]; A.rssUntil = Date.now() + 30 * 60000; }
        if (order[i] === 'json') { A.mode = 'json'; A.rssUntil = 0; }
        A.needsYou = false;
        return got;
      }, function (err) {
        if (!first || first.detail === 'needs-you') first = first && first.detail === 'needs-you' ? first : err;
        if (err.detail === 'needs-you') { A.needsYou = true; throw err; }
        // Past the first route, any failure moves on: each route fails its own way (403, 404, a check page).
        if (i + 1 < order.length && (refused(err) || order[i] !== 'json' || err.status === 404 || err.status === 0)) return step(i + 1);
        throw err;
      });
    };
    return step(0).catch(function (err) {
      var sn = NET.snap(url);
      if (sn) return { r: { json: sn.json, offline: true, at: sn.at, why: err.message }, json: sn.json };
      throw first || err;
    });
  };
  // Turn whatever answered into posts.
  A.listOf = function (got) { return got.html ? F.RD.shreddit(got.text) : got.rss ? R.atom(got.text) : R.listing(got.json); };
  A.threadOf = function (got) { return got.old ? F.RD.oldThread(got.text) : got.html ? F.RD.shredditThread(got.text) : got.rss ? R.atomThread(got.text) : R.thread(got.json); };

  // ---------- tabs ----------
  A.drawHome = function (keep) {
    var el = $('#tab-feed');
    if (!ME.started) { el.innerHTML = U.start(); return; }
    if (keep && $('#fpills')) { $('#fpills').innerHTML = U.feedPills(home); $('#fbody').innerHTML = U.feedBody(home); }
    else el.innerHTML = U.feedTab(home);
    watchMore(el, home, function () { A.drawHome(true); });
  };
  A.drawTab = function (t) {
    if (t === 'feed') return A.drawHome();
    if (t === 'saved') { $('#tab-saved').innerHTML = U.savedTab(search.savedQ || '', search.inkOnly); return; }
    if (t === 'search') { $('#tab-search').innerHTML = U.searchTab(search); $('#dock').innerHTML = U.searchDock(search); return; }
    if (t === 'settings') $('#tab-settings').innerHTML = U.settingsTab();
  };
  A.tab = function (t, to) {
    if (stack.length) { while (stack.length) popPage(true); }
    var same = t === tab;
    tab = t;
    $$('.tab').forEach(function (el) { el.classList.toggle('off', el.id !== 'tab-' + t); });
    $$('#nav button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-tab') === t); });
    $('#dock').classList.toggle('hidden', t !== 'search');
    if (same && t === 'feed') { var el = $('#tab-feed'); if (el.scrollTop > 10) { el.scrollTo({ top: 0, behavior: 'smooth' }); return; } return A.openSheet(U.feedsSheet()); }
    A.drawTab(t);
    if (to) { var target = $('#s-' + to); if (target) target.scrollIntoView({ block: 'start' }); }
    $('#nav').classList.remove('away');
    A.backState();
  };

  // Load the next page when the spinner at the end comes into view (not in a digest).
  function watchMore(scroller, fd, redraw) {
    var sp = $('[data-more]', scroller);
    if (!sp || !('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (ents) {
      if (ents.some(function (x) { return x.isIntersecting; })) { io.disconnect(); A.load(fd, true, redraw); }
    }, { root: scroller, rootMargin: '900px' });
    io.observe(sp);
  }

  // ---------- pages ----------
  function pushPage(kind, state, html) {
    var el = document.createElement('div');
    el.className = 'page ' + kind;
    el.innerHTML = html;
    $('#pages').appendChild(el);
    var under = stack[stack.length - 1];
    var item = { kind: kind, el: el, s: state };
    stack.push(item);
    $('#nav').classList.add('gone');
    setTimeout(function () { if (under && stack.indexOf(item) >= 0) under.el.classList.add('under'); }, 360);
    A.backState();
    return item;
  }
  function popPage(now) {
    if (F.INK) F.INK.on = false;
    var it = stack.pop();
    if (!it) return;
    stopMedia(it.el);
    var below = stack[stack.length - 1];
    if (below) below.el.classList.remove('under');
    if (now) it.el.remove();
    else { it.el.style.animation = ''; it.el.classList.add('out'); setTimeout(function () { it.el.remove(); }, 280); }
    if (!stack.length) $('#nav').classList.remove('gone', 'away');
    if (below && below.redraw) below.redraw();
    if (!below && tab === 'feed' && home) A.drawHome(true);
    if (!below && tab === 'saved') A.drawTab('saved');
    A.backState();
  }
  function top() { return stack[stack.length - 1]; }
  function stopMedia(el) { $$('video, audio', el).forEach(function (v) { try { v.pause(); } catch (e) { } }); }

  // A community, multi or person.
  A.openFeed = function (src) {
    var fd = new Feed(src, src.type === 'user' ? 'new' : 'hot');
    var it = pushPage('feedpage', fd, U.subPage(fd, null));
    it.redraw = function () {
      var sc = $('.scroll', it.el), y = sc ? sc.scrollTop : 0;
      it.el.innerHTML = U.subPage(fd, it.about);
      sc = $('.scroll', it.el); if (sc) sc.scrollTop = y;
      watchMore(sc, fd, it.redraw);
    };
    A.load(fd, false, it.redraw);
    if (src.type === 'sub' && !A.useRss()) {
      NET.get(R.url('/r/' + src.name + '/about', {}, F.AUTH.signed()), { ttl: NET.TTL.about, prio: 1 }).then(function (r) {
        var d = r.json && r.json.data;
        if (!d) return;
        it.about = { title: d.title, subs: d.subscribers, desc: R.unesc(d.public_description || '').slice(0, 140), icon: R.unesc(d.community_icon || d.icon_img || '').split('?')[0] ? R.unesc(d.community_icon || d.icon_img || '') : '' };
        it.redraw();
      }).catch(function () { });
    }
  };

  // A post and its comments.
  A.openThread = function (id, post, commentId) {
    if (post) ME.markRead(post.id);
    var th = { id: id, post: post || null, comments: null, sort: ME.set.csort, focus: commentId || '' };
    var it = pushPage('thread', th, U.threadPage(th));
    it.redraw = function () {
      var sc = $('.scroll', it.el), y = sc ? sc.scrollTop : 0;
      var folded = $$('.cm.folded', it.el).map(function (x) { return x.id; });
      it.el.innerHTML = U.threadPage(th);
      folded.forEach(function (fid) { var c = document.getElementById(fid); if (c) c.classList.add('folded'); });
      sc = $('.scroll', it.el); if (sc) sc.scrollTop = y;
      wireThread(it);
    };
    wireThread(it);
    loadThread(it);
  };
  function loadThread(it, deep) {
    var th = it.s;
    th.cerr = '';
    var sub = th.post ? th.post.sub : '';
    var path = (sub ? '/r/' + sub : '') + '/comments/' + th.id + (th.focus ? '/_/' + th.focus : '');
    var signed = F.AUTH.signed();
    var stored = ST_thread(th.id);
    var use = function (T, at, offline) {
      // An RSS copy has fewer details: keep the fuller post from the feed if there is one.
      if (T.post && !((T.post.rss || T.post.thin) && th.post && !th.post.rss && !th.post.thin)) { th.post = T.post; U.keep(T.post); }
      else if (T.post && th.post && T.post.thin) { th.post.comments = Math.max(th.post.comments || 0, T.post.comments || 0); }
      if (th.post) ME.markRead(th.post.id);
      th.comments = T.comments;
      th.offline = offline ? at : 0;
    };
    var ask = { sort: th.sort, limit: 500, depth: ME.set.depth, context: th.focus ? 3 : undefined };
    var how = { ttl: deep ? 0 : NET.TTL.thread, deep: !!deep };
    A.getList(path, ask, how).then(function (got) {
      th.deeping = false;
      var T = A.threadOf(got);
      th.rss = !!got.rss; th.html = !!got.html; th.old = !!got.old;
      use(T, got.r.at, got.r.offline);
      it.redraw();
      if (ME.isSaved(th.id)) { if (got.html) F.ST.putJ('thread-' + th.id, { at: Date.now(), html: got.text, old: !!got.old }); else keepOffline(th.id, got.rss ? null : got.json, got.rss ? got.text : null); }
      autoplay(it);
    }).catch(function (err) {
      th.deeping = false;
      if (deep && th.comments) { A.toast('Reddit sent no more comments'); return it.redraw(); }
      if (stored) { use(stored.json ? R.thread(stored.json) : stored.html ? (stored.old ? F.RD.oldThread(stored.html) : F.RD.shredditThread(stored.html)) : R.atomThread(stored.rss), stored.at, true); th.rss = !stored.json; }
      else th.cerr = err.message + (err.detail ? ' (' + err.detail + ')' : '');
      it.redraw();
    });
  }
  function ST_thread(id) { var j = F.ST.getJ('thread-' + id, null); return j && (j.json || j.rss || j.html) ? j : null; }
  function keepOffline(id, json, rss) {
    F.ST.putJ('thread-' + id, json ? { at: Date.now(), json: json } : { at: Date.now(), rss: rss });
    var s = ME.savedOf(id);
    if (s && !s.offline) { s.offline = true; ME.saveSaved(); }
  }

  function wireThread(it) {
    if (F.INK) F.INK.attach(it, 't:');
    var sc = $('.scroll', it.el);
    var gal = $('[data-gal]', it.el);
    if (gal) gal.addEventListener('scroll', function () {
      var i = Math.round(gal.scrollLeft / gal.clientWidth) + 1, c = $('[data-count]', it.el);
      if (c) c.textContent = i + ' / ' + gal.children.length;
    }, { passive: true });
    var v = $('video[data-vid]', it.el);
    if (v && it.s.post && !v._wired) setupVideo(v, it.s.post);
    if (sc && it.s.focus && it.s.comments) {
      var c = document.getElementById('c-' + it.s.focus);
      if (c) { c.scrollIntoView({ block: 'center' }); c.classList.add('hit'); it.s.focus = ''; }
    }
  }

  // Reddit's own videos keep their sound in a separate file; HLS has both when the phone can play it.
  function setupVideo(v, p) {
    v._wired = true;
    var vd = p.video;
    var hls = vd.hls && v.canPlayType('application/vnd.apple.mpegurl');
    if (hls) { v.src = vd.hls; return; }
    v.src = vd.mp4;
    if (vd.gif || !/v\.redd\.it/.test(vd.mp4)) return;
    var base = vd.mp4.replace(/\/DASH_[^/]+$/, '').replace(/\?.*$/, '');
    var au = new Audio(), tries = [base + '/DASH_AUDIO_128.mp4', base + '/DASH_audio.mp4', base + '/DASH_AUDIO_64.mp4'], k = 0;
    au.preload = 'none';
    au.onerror = function () { k++; if (k < tries.length) { au.src = tries[k]; if (!v.paused) au.play().catch(function () { }); } };
    au.src = tries[0];
    v.parentNode.appendChild(au);
    au.style.display = 'none';
    var sync = function () { if (Math.abs(au.currentTime - v.currentTime) > 0.3) au.currentTime = v.currentTime; };
    v.addEventListener('play', function () { sync(); au.play().catch(function () { }); });
    v.addEventListener('pause', function () { au.pause(); });
    v.addEventListener('seeked', sync);
    v.addEventListener('volumechange', function () { au.muted = v.muted; au.volume = v.volume; });
    v.addEventListener('timeupdate', function () { if (Math.abs(au.currentTime - v.currentTime) > 0.6) sync(); });
    au.muted = v.muted;
  }
  function autoplay(it) {
    var v = $('video[data-vid]', it.el);
    if (!v) return;
    var mode = ME.set.autoplay;
    if (mode === 'off' || (mode === 'wifi' && !NAT.wifi())) return;
    v.muted = true;
    v.play().catch(function () { });
  }

  // Reader mode for a link post.
  A.openReader = function (p) {
    var rd = { url: p.isSelf ? '' : p.url, loading: true, art: null, id: p.id, post: p };
    var it = pushPage('reader', rd, U.readerPage(rd));
    it.redraw = function () {
      var sc = $('.scroll', it.el), y = sc ? sc.scrollTop : 0;
      it.el.innerHTML = U.readerPage(rd); wireReader(it);
      sc = $('.scroll', it.el); if (sc) sc.scrollTop = y;
    };
    // A text post reads from its own words: nothing to fetch.
    if (p.isSelf) {
      var words = (p.selfHtml || '').replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
      rd.art = { ok: true, title: p.title, site: 'r/' + p.sub, byline: '', mins: Math.max(1, Math.round(words / 230)), html: F.RD.md(p.selfHtml || '') };
      rd.loading = false; it.redraw(); return;
    }
    var kept = F.ST.getJ('article-' + p.id, null);
    if (kept && kept.ok) { rd.art = kept; rd.loading = false; it.redraw(); return; }
    fetchArticle(p.url).then(function (art) {
      rd.art = art; rd.loading = false;
      if (art.ok && ME.isSaved(p.id)) F.ST.putJ('article-' + p.id, art);
      it.redraw();
    }, function (err) { rd.loading = false; rd.err = err.message; it.redraw(); });
  };
  function fetchArticle(url) {
    return NAT.fetch(url, { headers: { Accept: 'text/html' } }).then(function (r) {
      if (r.status < 200 || r.status >= 300) throw new Error(r.status ? 'The site answered ' + r.status + '.' : 'No connection.');
      return F.RD.extract(r.body, url);
    });
  }
  function wireReader(it) {
    var sc = $('.scroll', it.el), bar = $('.rprog i', it.el), pct = $('.rprog span', it.el);
    if (!sc) return;
    var upd = function () {
      var max = sc.scrollHeight - sc.clientHeight, f = max > 0 ? Math.min(1, sc.scrollTop / max) : 1;
      bar.style.width = (f * 100).toFixed(1) + '%';
      var a = it.s.art;
      if (pct) pct.textContent = a && a.ok ? (f > 0.98 ? 'Done' : Math.max(1, Math.round(a.mins * (1 - f))) + ' min left') : '';
    };
    sc.addEventListener('scroll', upd, { passive: true });
    upd();
    underline(it);
    if (F.INK) F.INK.attach(it, 'r:');
  }
  // Puts each underline back on the words it was made on (they may cross links or bold words).
  function underline(it) {
    var p = it.s.post;
    if (!p) return;
    ME.marksOf(p.id).forEach(function (m, k) {
      var card = $('.rcard[data-b="' + m.b + '"] .md', it.el);
      if (!card || !m.q) return;
      var nodes = [], tw = document.createTreeWalker(card, NodeFilter.SHOW_TEXT), n, all = '';
      while ((n = tw.nextNode())) { nodes.push([n, all.length]); all += n.nodeValue; }
      var at = all.indexOf(m.q);
      if (at < 0) return;
      var end = at + m.q.length;
      nodes.forEach(function (x) {
        var node = x[0], st = x[1], en = st + node.nodeValue.length;
        if (en <= at || st >= end) return;
        var a = Math.max(0, at - st), b = Math.min(node.nodeValue.length, end - st);
        var mid = node.splitText(a); mid.splitText(b - a);
        var u = document.createElement('span'); u.className = 'hl'; u.setAttribute('data-act', 'mark'); u.setAttribute('data-k', k);
        mid.parentNode.insertBefore(u, mid); u.appendChild(mid);
      });
    });
  }
  // Selecting words in Reader mode shows Underline and Margin note.
  var picked = null;
  document.addEventListener('selectionchange', function () {
    var t = top(); if (!t || t.kind !== 'reader') return;
    var bar = $('.markbar', t.el); if (!bar) return;
    var sel = window.getSelection(), q = sel && !sel.isCollapsed ? sel.toString().trim() : '';
    var card = q && sel.anchorNode ? (sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentNode).closest('.rcard[data-b]') : null;
    if (q && card && t.s.post) { picked = { b: +card.getAttribute('data-b'), q: q.slice(0, 400) }; bar.classList.remove('hidden'); }
    else if (!q) setTimeout(function () { if (!window.getSelection().toString().trim()) { bar.classList.add('hidden'); } }, 400);
  });
  // The margin-note sheet: a handwriting pad for the S Pen, and a typed line if you like.
  var pad = null;
  function openMarkSheet(p, k, q) {
    A.openSheet(U.markSheet(p, k, q));
    var m = k >= 0 ? ME.marksOf(p.id)[k] : null;
    pad = F.INK.pad($('#markpad'), m && m.ink ? m.ink.slice() : []);
  }
  A.topIs = function (it) { return top() === it; };
  function redrawBar() { var t = top(), b = t && $('.inkbar', t.el); if (b) b.outerHTML = F.INK.bar(); }
  function addMark(withNote) {
    var t = top(); if (!t || !picked || !t.s.post) return;
    var p = t.s.post, pk = picked;
    picked = null;
    if (!ME.isSaved(p.id)) { ME.save(p); F.AUTH.saveRemote(p, true); }
    if (window.getSelection) window.getSelection().removeAllRanges();
    if (withNote) { A.pendingMark = pk; openMarkSheet(p, -1, pk.q); return; }
    ME.addMark(p.id, pk.b, pk.q, '');
    NAT.haptic('confirm');
    t.redraw();
  }

  // ---------- sheets ----------
  A.openSheet = function (html) {
    var s = $('#sheet');
    s.innerHTML = html;
    s.scrollTop = 0;
    s.classList.add('on'); $('#scrim').classList.add('on');
    sheetOn = true;
    A.backState();
  };
  A.closeSheet = function () {
    $('#sheet').classList.remove('on'); $('#scrim').classList.remove('on');
    sheetOn = false;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    A.backState();
  };

  // ---------- the full-screen viewer ----------
  A.view = function (p, i) {
    var v = $('#viewer'), imgs = p.images || [];
    if (!imgs.length) return;
    v.innerHTML = '<button class="x" data-act="closeview" aria-label="Close">' + U.icon('x') + '</button><div class="vc">' + (imgs.length > 1 ? (i + 1) + ' / ' + imgs.length : '') + '</div><div class="strip">' +
      imgs.map(function (im) { return '<div class="slide">' + (im.mp4 ? '<video src="' + R.esc(im.mp4) + '" autoplay loop muted playsinline></video>' : '<img src="' + R.esc(im.url) + '" alt="">') + '</div>'; }).join('') + '</div>';
    v.classList.add('on');
    v.style.background = '#000';
    viewerOn = { p: p, i: i };
    var strip = $('.strip', v);
    strip.scrollLeft = i * strip.clientWidth;
    strip.addEventListener('scroll', function () {
      var k = Math.round(strip.scrollLeft / strip.clientWidth);
      if (k !== viewerOn.i) { viewerOn.i = k; resetZoom(); $('.vc', v).textContent = imgs.length > 1 ? (k + 1) + ' / ' + imgs.length : ''; }
    }, { passive: true });
    A.backState();
  };
  A.viewOne = function (src) { A.view({ images: [{ url: src }] }, 0); };
  A.closeView = function () { var v = $('#viewer'); stopMedia(v); v.classList.remove('on'); v.innerHTML = ''; viewerOn = null; A.backState(); };
  // Pinch, double tap and drag down to close.
  var Z = { s: 1, x: 0, y: 0 };
  function curImg() { var v = $('#viewer'); var sl = $$('.slide', v)[viewerOn ? viewerOn.i : 0]; return sl ? sl.firstChild : null; }
  function applyZoom() { var im = curImg(); if (im) im.style.transform = 'translate(' + Z.x + 'px,' + Z.y + 'px) scale(' + Z.s + ')'; var st = $('#viewer .strip'); if (st) st.style.overflowX = Z.s > 1.01 ? 'hidden' : 'auto'; }
  function resetZoom() { $$('#viewer .slide > *').forEach(function (n) { n.style.transform = ''; }); Z = { s: 1, x: 0, y: 0 }; var st = $('#viewer .strip'); if (st) st.style.overflowX = 'auto'; }
  function wireViewer() {
    var v = $('#viewer'), pts = {}, start = null, lastTap = 0, drag = null;
    v.addEventListener('pointerdown', function (ev) {
      if (!viewerOn || ev.target.closest('.x')) return;
      pts[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
      var ids = Object.keys(pts);
      if (ids.length === 2) {
        var a = pts[ids[0]], b = pts[ids[1]], im = curImg(), r = im.getBoundingClientRect();
        start = { d: Math.hypot(a.x - b.x, a.y - b.y), s: Z.s, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, x: Z.x, y: Z.y, left: r.left - Z.x, top: r.top - Z.y };
        drag = null;
      } else if (ids.length === 1) {
        var now = Date.now();
        if (now - lastTap < 280) {
          var img = curImg(), rr = img.getBoundingClientRect();
          if (Z.s > 1) resetZoom(); else { var s = 2.5, ox = ev.clientX - (rr.left), oy = ev.clientY - (rr.top); Z = { s: s, x: -ox * (s - 1), y: -oy * (s - 1) }; applyZoom(); }
          NAT.haptic('tick'); lastTap = 0; return;
        }
        lastTap = now;
        drag = { x: ev.clientX, y: ev.clientY, zx: Z.x, zy: Z.y, dy: 0, vert: null };
      }
    });
    v.addEventListener('pointermove', function (ev) {
      if (!pts[ev.pointerId]) return;
      pts[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
      var ids = Object.keys(pts);
      if (ids.length === 2 && start) {
        var a = pts[ids[0]], b = pts[ids[1]], d = Math.hypot(a.x - b.x, a.y - b.y);
        var s = Math.max(1, Math.min(6, start.s * d / start.d));
        var cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
        var px = (start.cx - start.left - start.x) / start.s, py = (start.cy - start.top - start.y) / start.s;
        Z = { s: s, x: cx - start.left - px * s, y: cy - start.top - py * s };
        applyZoom();
      } else if (drag) {
        var dx = ev.clientX - drag.x, dy = ev.clientY - drag.y;
        if (Z.s > 1.01) { Z.x = drag.zx + dx; Z.y = drag.zy + dy; applyZoom(); return; }
        if (drag.vert === null && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) drag.vert = Math.abs(dy) > Math.abs(dx);
        if (drag.vert) {
          drag.dy = dy;
          var im = curImg(); if (im) im.style.transform = 'translateY(' + dy + 'px) scale(' + (1 - Math.min(0.2, Math.abs(dy) / 1600)) + ')';
          v.style.background = 'rgba(0,0,0,' + Math.max(0.2, 1 - Math.abs(dy) / 500) + ')';
        }
      }
    });
    function up(ev) {
      delete pts[ev.pointerId];
      if (Object.keys(pts).length < 2) start = null;
      if (drag && drag.vert && !Object.keys(pts).length) {
        if (Math.abs(drag.dy) > 110) { NAT.haptic('tick'); A.closeView(); }
        else { var im = curImg(); if (im) { im.style.transition = 'transform .25s'; im.style.transform = ''; setTimeout(function () { im.style.transition = ''; }, 260); } v.style.background = '#000'; }
      }
      if (!Object.keys(pts).length) drag = null;
    }
    v.addEventListener('pointerup', up);
    v.addEventListener('pointercancel', up);
  }

  // ---------- comments: fold, jump, load more ----------
  function fold(cm) {
    if (!cm) return;
    cm.classList.toggle('folded');
    NAT.haptic('tick');
  }
  function jump(it, dir, opOnly) {
    var sc = $('.scroll', it.el);
    if (!sc) return;
    var list = opOnly ? $$('.cb.op', sc).map(function (b) { return b.parentNode; }) : $$('.comments > .cm', sc);
    list = list.filter(function (n) { return n.offsetParent !== null; });
    if (!list.length) { A.toast(opOnly ? 'The poster has not replied yet.' : 'No comments yet.'); return; }
    var y0 = sc.getBoundingClientRect().top + 8, target = null;
    if (dir > 0) target = list.filter(function (n) { return n.getBoundingClientRect().top > y0 + 4; })[0];
    else target = list.filter(function (n) { return n.getBoundingClientRect().top < y0 - 4; }).pop();
    if (!target) { A.toast(dir > 0 ? 'That was the last one.' : 'That was the first one.'); return; }
    sc.scrollBy({ top: target.getBoundingClientRect().top - y0, behavior: document.documentElement.classList.contains('calm') ? 'auto' : 'smooth' });
    target.classList.remove('hit'); void target.offsetWidth; target.classList.add('hit');
    NAT.haptic('tick');
  }
  function loadMore(btn, it) {
    var th = it.s, p = th.post, kids = btn.getAttribute('data-kids'), depth = +btn.getAttribute('data-depth') || 0;
    btn.disabled = true; btn.textContent = 'Loading…';
    var done = function (list) {
      var html = list.map(function (c) { return U.comment(c, p); }).join('');
      var box = document.createElement('div'); box.innerHTML = html;
      while (box.firstChild) btn.parentNode.insertBefore(box.firstChild, btn);
      btn.remove();
    };
    var fail = function (err) { btn.disabled = false; btn.textContent = 'Could not load. Tap to try again.'; A.toast(err.message || 'Could not load'); };
    if (kids) {
      NET.get(R.url('/api/morechildren', { api_type: 'json', link_id: p.name, children: kids, sort: th.sort, limit_children: false }, F.AUTH.signed()), { ttl: 0, noSnap: true }).then(function (r) {
        var things = r.json && r.json.json && r.json.json.data && r.json.json.data.things;
        done(R.nestMore(things || [], p.author, depth));
      }).catch(fail);
    } else {
      // "Continue this thread": the parent comment's own page.
      var parent = (btn.getAttribute('data-parent') || '').replace(/^t1_/, '');
      NET.get(R.url('/r/' + p.sub + '/comments/' + p.id + '/_/' + parent, { sort: th.sort, limit: 200 }, F.AUTH.signed()), { ttl: NET.TTL.thread }).then(function (r) {
        var T = R.thread(r.json), c = T.comments[0];
        var fix = function (x, d) { x.depth = d; (x.replies || []).forEach(function (y) { fix(y, d + 1); }); };
        var list = c ? c.replies : [];
        list.forEach(function (x) { fix(x, depth); });
        done(list);
      }).catch(fail);
    }
  }

  // ---------- saving ----------
  function toggleSave(p) {
    if (ME.isSaved(p.id)) {
      var keep = ME.savedOf(p.id);
      ME.unsave(p.id);
      F.AUTH.saveRemote(p, false);
      NAT.haptic('tick');
      A.toast('Removed from saved', function () { ME.saved.unshift(keep); ME.saveSaved(); refresh(); });
    } else {
      ME.save(p);
      F.AUTH.saveRemote(p, true);
      NAT.haptic('confirm');
      A.toast('Saved. Keeping it for offline…');
      offlineOne(ME.savedOf(p.id), 1);
    }
    refresh();
  }
  // Keep a saved post's comments (and its article) on the phone.
  function offlineOne(s, prio) {
    var p = s.post;
    var jobs = [A.getList('/r/' + p.sub + '/comments/' + p.id, { limit: 200, depth: ME.set.offlineDepth, sort: ME.set.csort }, { ttl: NET.TTL.thread, prio: prio }).then(function (got) {
      if (!got.r.offline && !got.html) keepOffline(p.id, got.rss ? null : got.json, got.rss ? got.text : null);
      if (!got.r.offline && got.html) F.ST.putJ('thread-' + p.id, { at: Date.now(), html: got.text });
    })];
    if (R.isArticle(p) && !F.ST.get('article-' + p.id)) jobs.push(fetchArticle(p.url).then(function (a) { if (a.ok) F.ST.putJ('article-' + p.id, a); }, function () { }));
    return Promise.all(jobs).then(function () { if (tab === 'saved' && !stack.length) A.drawTab('saved'); }, function () { });
  }
  function offlineAll() {
    var todo = ME.saved.filter(function (s) { return !s.offline; });
    if (!todo.length) { A.toast('Everything saved is already offline.'); return; }
    A.toast('Downloading ' + todo.length + ' saved posts, a few a minute…');
    var n = 0;
    todo.forEach(function (s) { offlineOne(s, 1).then(function () { n++; if (n === todo.length) A.toast('All ' + n + ' saved posts are offline.'); }); });
  }

  function refresh() {
    var t = top();
    if (t && t.redraw) t.redraw();
    else if (tab === 'feed') A.drawHome(true);
    else A.drawTab(tab);
  }

  // ---------- links ----------
  function openLink(href) {
    var rt = R.route(href);
    if (rt.to === 'sub' && rt.sub) return A.openFeed({ type: 'sub', name: rt.sub });
    if (rt.to === 'user') return A.openFeed({ type: 'user', name: rt.user });
    if (rt.to === 'thread') return A.openThread(rt.id, null, rt.comment);
    if (rt.to === 'web') {
      if (/\.(jpe?g|png|webp|gif)(\?|$)/i.test(rt.url)) return A.viewOne(rt.url);
      return NAT.open(rt.url);
    }
  }

  // ---------- search ----------
  A.search = function () {
    var q = (search.q || '').trim();
    if (!q) { search.results = null; A.drawTab('search'); return; }
    if (search.scope === 'saved') { search.results = ME.searchSaved(q); A.drawTab('search'); return; }
    search.loading = true; search.err = ''; A.drawTab('search');
    var nsfw = ME.set.nsfw ? 'on' : '';
    var ask = search.scope === 'subs' ? A.getList('/subreddits/search', { q: q, limit: 25, include_over_18: nsfw }, { ttl: NET.TTL.feed })
      : A.getList('/search', { q: q, limit: 25, sort: 'relevance', include_over_18: nsfw }, { ttl: NET.TTL.feed });
    ask.then(function (got) {
      search.loading = false;
      if (search.scope === 'subs') {
        var json = got.rss ? null : got.json;
        search.results = ((json && json.data && json.data.children) || []).map(function (k) {
          var d = k.data || {};
          return { name: d.display_name, subs: d.subscribers || 0, desc: R.unesc(d.public_description || '').slice(0, 120), icon: R.unesc(d.community_icon || d.icon_img || '') };
        }).filter(function (c) { return c.name && !/^u_/.test(c.name); });
        // Reddit refused community search: offer the name as typed.
        if (!search.results.length && R.cleanSub(q)) search.results = [{ name: R.cleanSub(q), subs: null, desc: 'Add it by name (Reddit\'s community search is not answering guests right now)' }];
      } else {
        search.results = A.listOf(got).posts.filter(function (p) { return !ME.muted(p); });
      }
      A.drawTab('search');
    }).catch(function (err) {
      search.loading = false;
      if (search.scope === 'subs' && R.cleanSub(q)) { search.results = [{ name: R.cleanSub(q), subs: null, desc: 'Add it by name' }]; }
      else search.err = err.message + (err.detail ? ' (' + err.detail + ')' : '');
      A.drawTab('search');
    });
  };

  // ---------- backup ----------
  function exportBackup() {
    var text = JSON.stringify(ME.backup(), null, 2);
    if (NAT.call('saveFile', 'folio_backup_v1.json', text) !== null) return;
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    a.download = 'folio_backup_v1.json'; a.click();
  }
  A.imported = function (text) {
    var o;
    try { o = JSON.parse(text); } catch (e) { A.toast('That file is not a Folio backup.'); return; }
    var n = ME.restore(o);
    if (n.error) { A.toast(n.error); return; }
    if (!ME.started) { ME.started = true; F.ST.put('started', '1'); }
    A.look();
    home = new Feed({ type: 'curated' }, home ? home.sort : 'hot');
    A.load(home, false, function () { if (tab === 'feed') A.drawHome(true); });
    A.drawTab(tab);
    A.toast('Brought in ' + n.subs + ' communities, ' + n.multis + ' multis, ' + n.filters + ' filters, ' + n.saved + ' saved posts.');
  };
  function importBackup() {
    if (NAT.call('openFile') !== null) return;
    var inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'application/json,.json';
    inp.onchange = function () { var f = inp.files[0]; if (f) f.text().then(A.imported); };
    inp.click();
  }

  // ---------- sign in ----------
  A.oauth = function (uri) {
    A.toast('Signing in…');
    F.AUTH.finish(uri).then(function (user) {
      A.toast('Signed in as u/' + user + '. Bringing in your subscriptions…');
      return F.AUTH.importMine().then(function (n) {
        if (!ME.started) { ME.started = true; F.ST.put('started', '1'); }
        A.toast('Brought in ' + n.subs + ' communities and ' + n.multis + ' multis.');
        home = new Feed({ type: 'curated' }, 'hot');
        A.load(home, false, function () { if (tab === 'feed') A.drawHome(true); });
        A.drawTab(tab);
      });
    }).catch(function (err) { A.toast(err.message); A.drawTab(tab); });
  };

  // ---------- every tap ----------
  function postOf(el) { var id = el.getAttribute('data-id'); return U.posts[id] || (ME.savedOf(id) || {}).post; }
  function homeSrc(el) {
    var s = el.getAttribute('data-src');
    if (s === 'multi') { var m = ME.multis[+el.getAttribute('data-i')]; return m ? { type: 'multi', name: m.name } : null; }
    return { type: s };
  }
  var ACT = A.ACT = {
    tab: function (el) { A.tab(el.getAttribute('data-tab'), el.getAttribute('data-to')); },
    back: function () { A.back(); },
    open: function (el) {
      var p = postOf(el);
      if (!p) return;
      A.openThread(p.id, p);
    },
    src: function (el) {
      var src = homeSrc(el);
      if (!src) return;
      if (sheetOn) A.closeSheet();
      if (stack.length || tab !== 'feed') A.tab('feed');
      home = new Feed(src, home.sort, home.t);
      NAT.haptic('seg');
      A.load(home, false, function () { A.drawHome(true); });
      A.drawHome(true);
      $('#tab-feed').scrollTop = 0;
    },
    sortsheet: function () { A.openSheet(U.sortSheet(home.sort)); },
    sort: function (el) {
      var s = el.getAttribute('data-sort');
      if (sheetOn) A.closeSheet();
      if (home.src.type === 'saved') home.src = { type: 'curated' };
      if (s === 'top') return A.openSheet(U.listSheet('Top posts from', 'topt', R.TOPS, home.sort === 'top' ? home.t : ''));
      home = new Feed(home.src, s, home.t);
      NAT.haptic('seg');
      A.load(home, false, function () { A.drawHome(true); });
      A.drawHome(true);
    },
    topt: function (el) {
      A.closeSheet();
      var t = top();
      if (t && t.kind === 'feedpage') { var fd = t.s; fd.sort = 'top'; fd.t = el.getAttribute('data-v'); A.load(fd, false, t.redraw); return t.redraw(); }
      home = new Feed(home.src, 'top', el.getAttribute('data-v'));
      A.load(home, false, function () { A.drawHome(true); });
      A.drawHome(true);
    },
    psort: function (el) {
      var t = top(), s = el.getAttribute('data-sort');
      if (!t) return;
      if (s === 'top') return A.openSheet(U.listSheet('Top posts from', 'topt', R.TOPS, t.s.sort === 'top' ? t.s.t : ''));
      var fd = new Feed(t.s.src, s, t.s.t);
      t.s = fd;
      t.redraw = (function (it) { return function () { var sc = $('.scroll', it.el), y = sc ? sc.scrollTop : 0; it.el.innerHTML = U.subPage(it.s, it.about); sc = $('.scroll', it.el); if (sc) sc.scrollTop = y; watchMore(sc, it.s, it.redraw); }; })(t);
      A.load(fd, false, t.redraw);
      t.redraw();
    },
    showreddit: function () { NAT.call('showReddit'); },
    retry: function () { NAT.call('pipeRetry'); A.rssUntil = 0; var t = top(); if (t && t.kind === 'feedpage') { A.load(t.s, t.s.posts.length > 0, t.redraw); t.redraw(); } else { A.load(home, home.posts.length > 0, function () { A.drawHome(true); }); A.drawHome(true); } },
    newdigest: function () { NET.forgetAll(); home = new Feed(home.src, home.sort, home.t); A.load(home, false, function () { A.drawHome(true); }); A.drawHome(true); $('#tab-feed').scrollTop = 0; },
    feeds: function () { A.openSheet(U.feedsSheet()); },
    sub: function (el) { if (sheetOn) A.closeSheet(); A.openFeed({ type: 'sub', name: el.getAttribute('data-sub') }); },
    user: function (el) { var u = el.getAttribute('data-user'); if (u && u !== '[deleted]') A.openFeed({ type: 'user', name: u }); },
    join: function (el) {
      var s = el.getAttribute('data-sub');
      if (ME.hasSub(s)) { ME.dropSub(s); A.toast('r/' + s + ' left your feed'); }
      else { ME.addSubs([s]); NAT.haptic('confirm'); A.toast('r/' + s + ' is in your feed'); }
      home = new Feed(home.src, home.sort, home.t); NET.forgetAll();
      A.load(home, false, function () { if (tab === 'feed' && !stack.length) A.drawHome(true); });
      refresh();
    },
    addsubs: function (el) {
      var inp = $('#addsubs', el.closest('#sheet, .tab, .page') || document);
      var list = R.parseSubList(inp ? inp.value : '');
      if (!list.length) { A.toast('Type a community name, like books'); return; }
      var n = ME.addSubs(list);
      if (el.getAttribute('data-start') || !ME.started) { ME.started = true; F.ST.put('started', '1'); }
      NAT.haptic('confirm');
      A.toast(n ? 'Added ' + n + (n === 1 ? ' community' : ' communities') : 'Already in your feed');
      home = new Feed({ type: 'curated' }, home.sort, home.t);
      A.load(home, false, function () { if (tab === 'feed' && !stack.length) A.drawHome(true); });
      if (sheetOn) A.openSheet(U.feedsSheet());
      A.drawTab(tab);
    },
    skipstart: function () { ME.started = true; F.ST.put('started', '1'); A.drawHome(); },
    dropsub: function (el) { ME.dropSub(el.getAttribute('data-sub')); A.openSheet(U.feedsSheet()); home = new Feed(home.src, home.sort, home.t); A.load(home, false, function () { A.drawHome(true); }); },
    newmulti: function () { A.openSheet(U.multiSheet(null, -1)); },
    editmulti: function (el) { var i = +el.getAttribute('data-i'); A.openSheet(U.multiSheet(ME.multis[i], i)); },
    mpick: function (el) {
      var on = el.getAttribute('data-on') !== '1', s = el.getAttribute('data-sub');
      el.setAttribute('data-on', on ? 1 : 0);
      el.className = 'pill sm ' + (on ? R.hue(s) + ' on' : 'ghost');
      NAT.haptic('tick');
    },
    savemulti: function (el) {
      var i = +el.getAttribute('data-i'), name = ($('#mname').value || '').trim().slice(0, 30);
      var subs = $$('#mpick [data-on="1"]').map(function (b) { return b.getAttribute('data-sub'); });
      if (!name) { A.toast('Give it a name'); return; }
      if (!subs.length) { A.toast('Pick at least one community'); return; }
      if (ME.multis.some(function (m, k) { return k !== i && m.name.toLowerCase() === name.toLowerCase(); })) { A.toast('You already have one called ' + name); return; }
      if (i >= 0) ME.multis[i] = { name: name, subs: subs }; else ME.multis.push({ name: name, subs: subs });
      ME.saveSubs();
      A.openSheet(U.feedsSheet());
      A.drawHome(true);
    },
    delmulti: function (el) {
      var i = +el.getAttribute('data-i'), m = ME.multis[i];
      ME.multis.splice(i, 1); ME.saveSubs();
      if (home.src.type === 'multi' && home.src.name === m.name) { home = new Feed({ type: 'curated' }, home.sort); A.load(home, false, function () { A.drawHome(true); }); }
      A.openSheet(U.feedsSheet()); A.drawHome(true);
    },
    save: function (el) { var p = postOf(el); if (!p) return; if (sheetOn) A.closeSheet(); toggleSave(p); },
    share: function (el) { var p = postOf(el); if (sheetOn) A.closeSheet(); if (p) NAT.share(p.title, R.WWW + p.permalink); },
    note: function (el) {
      var id = el.getAttribute('data-id'), s = ME.savedOf(id);
      if (!s) { var p = postOf(el); if (!p) return; ME.save(p); s = ME.savedOf(id); }
      A.openSheet(U.noteSheet(s));
      setTimeout(function () { var t = $('#notetext'); if (t) t.focus(); }, 350);
    },
    notesave: function (el) { ME.setNote(el.getAttribute('data-id'), $('#notetext').value); A.closeSheet(); NAT.haptic('confirm'); A.toast('Note kept'); refresh(); },
    markadd: function () { addMark(false); },
    marknote: function () { addMark(true); },
    mark: function (el) { var t = top(); if (!t || !t.s.post) return; A.pendingMark = null; openMarkSheet(t.s.post, +el.getAttribute('data-k')); },
    padundo: function () { if (pad) pad.undo(); },
    padclear: function () { if (pad) pad.clear(); },
    // Drawing mode: the pen button, the colours, highlighter, eraser, undo, done.
    ink: function () { var t = top(); if (!t || !t.s.post) return; F.INK.on = !F.INK.on; if (F.INK.on && F.INK.tool === 'erase') F.INK.tool = 'pen'; NAT.haptic('click'); t.redraw(); if (F.INK.on) A.toast('Draw with the S Pen. A finger scrolls; the side button erases.'); },
    inkc: function (el) { F.INK.color = el.getAttribute('data-c'); F.INK.tool = 'pen'; NAT.haptic('seg'); redrawBar(); },
    inkt: function (el) { var v = el.getAttribute('data-t'); F.INK.tool = F.INK.tool === v ? 'pen' : v; NAT.haptic('seg'); redrawBar(); },
    inkundo: function () { var t = top(); if (!t || !t.s.post) return; if (F.INK.undo(t.s.post.id, t.kind === 'reader' ? 'r:' : 't:')) { F.INK.paint(t.el, t.s.post, t.kind === 'reader' ? 'r:' : 't:'); NAT.haptic('tick'); } },
    inkdone: function () { var t = top(); F.INK.on = false; if (t) t.redraw(); var n = t && t.s.post ? F.INK.count(t.s.post.id) : 0; if (n) A.toast('Kept with the post in Bookmarks'); },
    inkonly: function (el) { search.inkOnly = el.getAttribute('data-v') === '1'; A.drawTab('saved'); },
    marksave: function (el) {
      var t = top(), k = +el.getAttribute('data-k'), n = $('#marktext').value.trim(); if (!t || !t.s.post) return;
      var ink = pad ? pad.strokes.slice() : [];
      if (k < 0 && A.pendingMark) ME.addMark(t.s.post.id, A.pendingMark.b, A.pendingMark.q, n, ink); else ME.setMark(t.s.post.id, k, n, ink);
      pad = null;
      A.pendingMark = null; A.closeSheet(); NAT.haptic('confirm'); t.redraw();
    },
    markdel: function (el) { var t = top(); if (!t || !t.s.post) return; ME.delMark(t.s.post.id, +el.getAttribute('data-k')); A.closeSheet(); t.redraw(); },
    notedel: function (el) { ME.setNote(el.getAttribute('data-id'), ''); A.closeSheet(); refresh(); },
    reader: function (el) { var p = postOf(el); if (sheetOn) A.closeSheet(); if (p) A.openReader(p); },
    web: function (el) { if (sheetOn) A.closeSheet(); NAT.open(el.getAttribute('data-url')); },
    link: function (el, ev) { ev.preventDefault(); openLink(el.getAttribute('data-href')); },
    view: function (el) { var p = postOf(el); if (p) A.view(p, +el.getAttribute('data-i') || 0); },
    zoomimg: function (el) { A.viewOne(el.getAttribute('src')); },
    closeview: function () { A.closeView(); },
    spoil: function (el) { el.classList.toggle('show'); },
    fold: function (el) { fold(el.closest('.cm')); },
    jump: function () { var t = top(); if (t) jump(t, 1, $('.jump .op.on', t.el) !== null); },
    jumpup: function () { var t = top(); if (t) jump(t, -1, $('.jump .op.on', t.el) !== null); },
    jumpop: function (el) { el.classList.toggle('on'); NAT.haptic('seg'); A.toast(el.classList.contains('on') ? 'The jump pill now hops between the poster\'s replies' : 'The jump pill moves between top comments'); },
    more: function (el) { var t = top(); if (t) loadMore(el, t); },
    seg: function (el) {
      var t = top(), to = el.getAttribute('data-to');
      if (!t) return;
      var target = $('#t-' + to, t.el), sc = $('.scroll', t.el);
      if (to === 'post') sc.scrollTo({ top: 0, behavior: 'smooth' }); else if (target) sc.scrollTo({ top: target.offsetTop - 8, behavior: 'smooth' });
      $$('.seg [data-act="seg"]', t.el).forEach(function (b) { b.className = 'pill ' + (b === el ? 'coral on' : 'ghost'); });
    },
    csort: function () { var t = top(); A.openSheet(U.listSheet('Sort comments', 'csortv', R.CSORTS, t ? t.s.sort : ME.set.csort)); },
    csortv: function (el) {
      A.closeSheet();
      var t = top(); if (!t || t.kind !== 'thread') return;
      t.s.sort = el.getAttribute('data-v'); t.s.comments = null;
      ME.set.csort = t.s.sort; ME.saveSet();
      t.redraw(); loadThread(t);
    },
    morecomments: function () { var t = top(); if (!t || t.kind !== 'thread' || t.s.deeping) return; t.s.deeping = true; t.redraw(); loadThread(t, true); },
    reloadthread: function () { var t = top(); if (t) { t.s.cerr = ''; t.redraw(); loadThread(t); } },
    postmenu: function (el) { var p = postOf(el); if (p) { NAT.haptic('heavy'); A.openSheet(U.postMenu(p)); } },
    mutequick: function (el) {
      A.closeSheet();
      var type = el.getAttribute('data-type'), v = el.getAttribute('data-v');
      var rule = { type: type, value: v, on: true };
      ME.filters.push(rule); ME.saveFilters();
      home.posts = home.posts.filter(function (p) { return !ME.muted(p); });
      A.toast('Muted ' + (type === 'sub' ? 'r/' : type === 'user' ? 'u/' : '') + v, function () { ME.filters = ME.filters.filter(function (f) { return f !== rule; }); ME.saveFilters(); A.load(home, false, function () { A.drawHome(true); }); });
      refresh();
    },
    undo: function () { if (A._undo) { var f = A._undo; A._undo = null; $('#toast').classList.remove('on'); f(); } },
    looks: function () { A.openSheet(U.looksSheet()); },
    // settings
    setv: function (el) {
      var k = el.getAttribute('data-k'), v = el.getAttribute('data-v');
      var d = ME.DEF[k];
      ME.set[k] = typeof d === 'number' ? +v : v;
      ME.saveSet(); A.look(); NAT.haptic('seg');
      if (k === 'digestN' || k === 'digestSrc') { home = new Feed(home.src, home.sort, home.t); A.load(home, false, function () { A.drawHome(true); }); }
      if (sheetOn) A.openSheet(U.looksSheet()); else refresh();
    },
    toggle: function (el) {
      var k = el.getAttribute('data-k');
      ME.set[k] = !ME.set[k]; ME.saveSet(); A.look(); NAT.haptic('tick');
      if (k === 'digest' || k === 'hideRead') {
        if (k === 'digest' && ME.set.digest) { var d = ME.set.digestSrc; home = new Feed(d === 'curated' ? { type: 'curated' } : { type: 'multi', name: d.slice(2) }, home.sort, home.t); }
        else home = new Feed(home.src, home.sort, home.t);
        A.load(home, false, function () { A.drawHome(true); });
      }
      if (sheetOn) A.openSheet(U.looksSheet()); else refresh();
    },
    hand: function () { ME.set.hand = ME.set.hand === 'left' ? 'right' : 'left'; ME.saveSet(); A.look(); refresh(); },
    ftype: function (el) { U.ftype = el.getAttribute('data-v'); var keep = ($('#fval') || {}).value || ''; refresh(); var f = $('#fval'); if (f) { f.value = keep; f.focus(); } },
    fadd: function () {
      var v = ($('#fval').value || '').trim(), bad = R.validRule(U.ftype, v);
      if (bad) { A.toast(bad); return; }
      ME.filters.push({ type: U.ftype, value: v, on: true }); ME.saveFilters();
      NAT.haptic('confirm');
      home = new Feed(home.src, home.sort, home.t); A.load(home, false, function () { if (tab === 'feed') A.drawHome(true); });
      refresh();
    },
    ftog: function (el) { var f = ME.filters[+el.getAttribute('data-i')]; f.on = f.on === false; ME.saveFilters(); NAT.haptic('tick'); home = new Feed(home.src, home.sort, home.t); A.load(home, false, function () { }); refresh(); },
    fdel: function (el) { ME.filters.splice(+el.getAttribute('data-i'), 1); ME.saveFilters(); home = new Feed(home.src, home.sort, home.t); A.load(home, false, function () { }); refresh(); },
    signin: function () { var err = F.AUTH.start($('#cid').value); if (err) A.toast(err); },
    signout: function () { F.AUTH.signOut(); A.toast('Signed out. Guest mode is on.'); refresh(); },
    importmine: function () {
      if (!F.AUTH.signed()) { A.toast('Sign in first, in Settings'); return; }
      A.toast('Bringing in your subscriptions…');
      F.AUTH.importMine().then(function (n) { A.toast('Brought in ' + n.subs + ' communities and ' + n.multis + ' multis'); home = new Feed({ type: 'curated' }, 'hot'); A.load(home, false, function () { A.drawHome(true); }); refresh(); }, function (e) { A.toast(e.message); });
    },
    offlineall: function () { offlineAll(); },
    // Three plain requests straight to Reddit (not through the queue), to see what it answers this phone.
    netcheck: function () {
      var subs = ME.subs.length ? ME.subs[0] : 'books';
      var tries = [['Data', 'https://www.reddit.com/r/' + subs + '/hot.json?limit=1&raw_json=1'], ['RSS feed', 'https://www.reddit.com/r/' + subs + '/hot/.rss?limit=1'], ['Normal page', 'https://www.reddit.com/r/' + subs + '/hot/']];
      U.netcheck = 'Checking…'; refresh();
      Promise.all(tries.map(function (t) {
        return NAT.fetch(t[1], {}).then(function (r) {
          if (r.pipe === 'needs-you') return '<b>' + t[0] + ':</b> not ready yet (tap Open Reddit once on the feed)<br>';
          var b = (r.body || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
          var ok = r.status === 200 && (/^\s*[{\[]/.test(r.body) || R.isAtom(r.body) || r.body.indexOf('<shreddit-post') >= 0);
          return '<b>' + t[0] + ':</b> ' + (ok ? 'works' : (r.status ? 'answered ' + r.status : 'no connection') + (b ? ', "' + R.esc(b.slice(0, 90)) + '"' : '')) + '<br>';
        });
      })).then(function (lines) {
        var rep = NAT.call('pipeReport'), extra = '';
        try {
          var o = JSON.parse(rep || '{}');
          if (o.page) extra = '<br><b>Folio\'s browser, last check</b> (on ' + R.esc(o.page.replace('https://www.reddit.com', '')) + '):<br>' + ['json', 'rss', 'html'].map(function (k) {
            var x = o[k] || [];
            return ({ json: 'Data', rss: 'RSS', html: 'Normal page' })[k] + ': ' + (x[1] ? 'works' : 'answered ' + x[0] + (x[2] ? ', "' + R.esc(x[2]) + '"' : ''));
          }).join('<br>');
        } catch (e) { }
        U.netcheck = lines.join('') + extra + '<br>Folio is reading Reddit\'s ' + ({ json: 'data pages', rss: 'RSS feeds', html: 'normal pages' })[A.mode] + '.';
        if (tab === 'settings') A.drawTab('settings');
      });
    },
    clearsnaps: function () { NET.clearSnaps(); NET.forgetAll(); A.toast('Offline copies cleared'); refresh(); },
    clearread: function () { ME.read = []; ME.readSet = {}; F.ST.putJ('read', []); A.toast('Read marks cleared'); refresh(); },
    export: function () { exportBackup(); },
    import: function () { importBackup(); },
    scope: function (el) { search.scope = el.getAttribute('data-scope'); NAT.haptic('seg'); if (search.q) A.search(); else A.drawTab('search'); }
  };

  // ---------- gestures: taps, long presses, comment swipes, S Pen hover ----------
  function wire() {
    var hold = null, held = false, sx = 0, sy = 0, swipe = null;
    document.addEventListener('click', function (ev) {
      if (held) { held = false; ev.preventDefault(); return; }
      if (ev.target.id === 'scrim') return A.closeSheet();
      var el = ev.target.closest('[data-act]');
      if (!el || el.disabled) return;
      var fn = ACT[el.getAttribute('data-act')];
      if (fn) { fn(el, ev); }
    });
    document.addEventListener('pointerdown', function (ev) {
      held = false;
      sx = ev.clientX; sy = ev.clientY;
      var h = ev.target.closest('[data-hold]');
      if (h && ev.pointerType !== 'mouse') {
        hold = setTimeout(function () { hold = null; held = true; var fn = ACT[h.getAttribute('data-hold')]; if (fn) fn(h, ev); }, 480);
      }
      var sw = ev.target.closest('[data-swipe]');
      swipe = sw && ev.pointerType === 'touch' ? { el: sw, x: ev.clientX, y: ev.clientY, dx: 0, on: null } : null;
    }, { passive: true });
    document.addEventListener('pointermove', function (ev) {
      if (hold && (Math.abs(ev.clientX - sx) > 10 || Math.abs(ev.clientY - sy) > 10)) { clearTimeout(hold); hold = null; }
      if (swipe) {
        var dx = ev.clientX - swipe.x, dy = ev.clientY - swipe.y;
        if (swipe.on === null && (Math.abs(dx) > 12 || Math.abs(dy) > 12)) swipe.on = Math.abs(dx) > Math.abs(dy) * 1.4;
        if (swipe.on) { swipe.dx = dx; swipe.el.style.transform = 'translateX(' + Math.max(-70, Math.min(70, dx * 0.5)) + 'px)'; }
      }
    }, { passive: true });
    var end = function () {
      if (hold) { clearTimeout(hold); hold = null; }
      if (swipe && swipe.on) {
        var el = swipe.el;
        el.style.transform = '';
        if (Math.abs(swipe.dx) > 70) { fold(el.closest('.cm')); held = true; setTimeout(function () { held = false; }, 50); }
      }
      swipe = null;
    };
    document.addEventListener('pointerup', end, { passive: true });
    document.addEventListener('pointercancel', end, { passive: true });
    document.addEventListener('contextmenu', function (ev) { if (ev.target.closest('[data-hold]')) ev.preventDefault(); });

    // Hide the nav pill when reading down, bring it back on the way up.
    var lastY = {};
    document.addEventListener('scroll', function (ev) {
      var t = ev.target;
      if (!t || !t.classList) return;
      if (t.classList.contains('tab') || t.classList.contains('scroll')) {
        var y = t.scrollTop, k = t.id || 'p', dy = y - (lastY[k] || 0);
        lastY[k] = y;
        if (Math.abs(dy) < 6) return;
        var away = dy > 0 && y > 120;
        $('#nav').classList.toggle('away', away);
        var dk = $('#dock'); if (dk) dk.classList.toggle('low', away);
        var jp = t.parentNode && $('.jump', t.parentNode); if (jp) jp.style.opacity = '';
      }
    }, true);

    // Text fields
    document.addEventListener('input', function (ev) {
      var k = ev.target.getAttribute && ev.target.getAttribute('data-input');
      if (k === 'size') { ME.set.size = +ev.target.value; ME.saveSet(); A.look(); var lab = ev.target.closest('.card, #sheet'); if (lab && lab.id === 'sheet') { var p = $('#sheet .small'); if (p) p.textContent = 'Text size: ' + ME.set.size + ' px'; } }
      if (ev.target.id === 'q' && search.scope === 'saved') { search.q = ev.target.value; search.results = ME.searchSaved(search.q); $('#tab-search').innerHTML = U.searchTab(search); }
    });
    document.addEventListener('change', function (ev) { if (ev.target.getAttribute && ev.target.getAttribute('data-input') === 'size') refresh(); });
    document.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Enter') return;
      var id = ev.target.id;
      if (id === 'q') { search.q = ev.target.value; ev.target.blur(); A.search(); }
      if (id === 'addsubs') ACT.addsubs(ev.target.parentNode.querySelector('[data-act]') || ev.target);
      if (id === 'fval') ACT.fadd();
      if (id === 'cid') ACT.signin();
    });

    // S Pen Air View: hover over a post, a link or a folded comment for a preview card.
    var hv = $('#hover'), hvT = null, hvOn = null;
    function hideHover() { clearTimeout(hvT); hvT = null; hvOn = null; hv.classList.remove('on'); }
    document.addEventListener('pointermove', function (ev) {
      if (ev.pointerType !== 'pen' || ev.buttons) { if (hvOn || hvT) hideHover(); return; }
      var t = ev.target.closest('[data-hover], a.lnk[data-href]');
      if (!t) { if (hvOn || hvT) hideHover(); return; }
      if (t === hvOn) { place(ev); return; }
      clearTimeout(hvT);
      hvT = setTimeout(function () {
        var html = hoverHtml(t);
        if (!html) return;
        hv.innerHTML = html; hvOn = t; place(ev); hv.classList.add('on');
      }, 260);
    }, { passive: true });
    document.addEventListener('pointerleave', hideHover, true);
    document.addEventListener('pointerdown', function (ev) { if (ev.pointerType === 'pen') hideHover(); }, { passive: true });
    function place(ev) {
      var w = hv.offsetWidth || 300, h = hv.offsetHeight || 200;
      var x = Math.min(window.innerWidth - w - 10, Math.max(10, ev.clientX - w / 2));
      var y = ev.clientY - h - 24; if (y < 10) y = ev.clientY + 28;
      hv.style.left = x + 'px'; hv.style.top = Math.min(window.innerHeight - h - 10, y) + 'px';
    }
    function hoverHtml(t) {
      var k = t.getAttribute('data-hover');
      if (k && k.indexOf('post:') === 0) { var p = U.posts[k.slice(5)]; return p ? U.hoverPost(p) : ''; }
      if (k && k.indexOf('cm:') === 0) {
        var cm = t.closest('.cm');
        if (!cm || !cm.classList.contains('folded')) return '';
        var body = $('.cbody', cm), n = $$('.cm', cm).length;
        return '<b>' + R.esc($('.ch b', cm).textContent) + ' · ' + n + ' hidden replies</b><p>' + R.esc((body.textContent || '').slice(0, 300)) + '</p>';
      }
      var href = t.getAttribute('data-href');
      if (href) { var rt = R.route(href); return '<b>' + R.esc(rt.to === 'sub' ? 'r/' + rt.sub : rt.to === 'thread' ? 'A Reddit post' : rt.to === 'user' ? 'u/' + rt.user : R.domainOf(rt.url || href)) + '</b><p>' + R.esc(rt.url || href) + '</p>'; }
      return '';
    }
    wireViewer();
  }

  // ---------- back ----------
  // Android's back gesture: the viewer, then a sheet, then a page, then the Feed tab, then out of the app.
  A.canBack = function () { return !!(viewerOn || sheetOn || stack.length || tab !== 'feed'); };
  A.backState = function () { NAT.call('canBack', A.canBack()); };
  A.back = function () {
    resetPeek();
    if (viewerOn) { A.closeView(); return true; }
    if (sheetOn) { A.closeSheet(); return true; }
    if (stack.length) { popPage(); return true; }
    if (tab !== 'feed') { A.tab('feed'); return true; }
    return false;
  };
  // While the back gesture is held, the top layer shrinks toward the edge (predictive back).
  A.backProgress = function (p, left) {
    var el = viewerOn ? $('#viewer') : sheetOn ? $('#sheet') : stack.length ? top().el : null;
    if (!el) return;
    p = Math.max(0, Math.min(1, p));
    el.style.transition = 'none';
    el.style.animation = 'none';
    if (sheetOn && !viewerOn) el.style.transform = 'translateY(' + (p * 80) + 'px)';
    else el.style.transform = 'translateX(' + ((left ? 1 : -1) * p * 28) + 'px) scale(' + (1 - p * 0.1) + ')';
    el.style.borderRadius = (p * 36) + 'px';
    el.style.overflow = 'hidden';
    A._peek = el;
  };
  function resetPeek(keepAnim) {
    var el = A._peek;
    if (!el) return;
    A._peek = null;
    el.style.transition = ''; el.style.transform = ''; el.style.borderRadius = ''; el.style.overflow = ''; if (!keepAnim) el.style.animation = '';
  }
  A.backCancel = function () {
    var el = A._peek;
    if (!el) return;
    el.style.transition = 'transform .25s, border-radius .25s';
    el.style.transform = ''; el.style.borderRadius = '';
    setTimeout(function () { resetPeek(true); }, 260);
  };
  A.leaving = function () { };
  // The hidden Reddit browser passed Reddit's check: read normally again.
  A.needsYou = false;
  A.pipeReady = function () {
    var was = A.needsYou || A.useRss() || (home && home.err);
    A.needsYou = false; A.rssUntil = 0;
    if (!was) return;
    NET.forgetAll();
    home = new Feed(home.src, home.sort, home.t);
    A.load(home, false, function () { if (tab === 'feed' && !stack.length) A.drawHome(true); });
    if (tab === 'feed' && !stack.length) A.drawHome(true);
  };
  A.pipeNeedsYou = function () { A.needsYou = true; refresh(); };
  A.back2 = function () { A.look(); };

  // ---------- start ----------
  A.start = function () {
    ME.load();
    F.AUTH.load();
    A.look();
    document.body.innerHTML = '<div id="base"><section id="tab-feed" class="tab"></section><section id="tab-search" class="tab off"></section><section id="tab-saved" class="tab off"></section><section id="tab-settings" class="tab off"></section></div>' +
      '<div id="pages"></div><div id="dock" class="dock hidden"></div>' +
      '<nav id="nav">' + [['feed', 'star', 'Feeds'], ['search', 'scope', 'Discover'], ['saved', 'bmstar', 'Bookmarks'], ['settings', 'smile', 'Nook']].map(function (b) {
        return '<button data-act="tab" data-tab="' + b[0] + '"' + (b[0] === 'settings' ? ' data-hold="quicktheme"' : b[0] === 'feed' ? ' data-hold="feeds"' : '') + ' aria-label="' + b[2] + '"' + (b[0] === 'feed' ? ' class="on"' : '') + '>' + U.icon(b[1]) + '<span>' + b[2] + '</span></button>';
      }).join('') + '</nav>' +
      '<div id="scrim"></div><div id="sheet"></div><div id="viewer"></div><div id="hover"></div><div id="toast"></div>';
    ACT.quicktheme = function () {
      var order = ['linen', 'sepia', 'ink'], cur = ME.themeNow();
      ME.set.theme = order[(order.indexOf(cur) + 1) % 3]; ME.saveSet(); A.look(); NAT.haptic('heavy');
      A.toast({ linen: 'Cream', sepia: 'Warm Sepia', ink: 'Cocoa Night' }[ME.set.theme]);
      if (tab === 'settings') A.drawTab('settings');
    };
    wire();
    var d = ME.set.digest ? ME.set.digestSrc : 'curated';
    home = new Feed(d !== 'curated' && ME.multis.some(function (m) { return 'm:' + m.name === d; }) ? { type: 'multi', name: d.slice(2) } : { type: 'curated' }, 'hot');
    A.drawHome();
    if (ME.started) A.load(home, false, function () { if (tab === 'feed' && !stack.length) A.drawHome(true); });
    // Auto theme follows the clock while the app is open.
    setInterval(function () { if (ME.set.theme === 'auto') A.look(); }, 60000);
    A.backState();
    var pend = NAT.call('takeOAuth');
    if (pend) A.oauth(pend);
  };
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', A.start); else A.start();
  }
})(window.F = window.F || {});
