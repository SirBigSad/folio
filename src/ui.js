// Folio: every screen as HTML strings. Reads F.ME and the feeds; changes nothing itself (app.js does the acting).
(function (F) {
  'use strict';
  var R = F.R, ME = F.ME, U = F.UI = {};
  var e = R.esc;

  // ---------- icons ----------
  var P = {
    home: '<path d="M4 10.5 12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5H15v-6H9v6H5.5A1.5 1.5 0 0 1 4 19z"/>',
    compass: '<circle cx="12" cy="12" r="8.5"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
    mark: '<path d="M6.5 4h11a1 1 0 0 1 1 1v15l-6.5-4.5L5.5 20V5a1 1 0 0 1 1-1z"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    user: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="10" r="3.2"/><path d="M6.2 18.4a7 7 0 0 1 11.6 0"/>',
    back: '<path d="M19 12H5m6-6-6 6 6 6"/>',
    share: '<circle cx="18" cy="5.5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="18.5" r="2.5"/><path d="m8.2 10.8 7.6-4m-7.6 6.4 7.6 4"/>',
    down: '<path d="M12 5v14m-6-6 6 6 6-6"/>',
    up: '<path d="M12 19V5m-6 6 6-6 6 6"/>',
    play: '<path d="M8 5.5v13l11-6.5z"/>',
    note: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    book: '<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5zM20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5a1.5 1.5 0 0 0 1.5-1.5z"/>',
    cloud: '<path d="M7 18a4.5 4.5 0 0 1-.6-9A6 6 0 0 1 18 9.6 4.2 4.2 0 0 1 17.5 18z"/><path d="m9.5 13.5 2 2 3.5-3.5"/>',
    sort: '<path d="M4 7h16M7 12h10M10 17h4"/>',
    images: '<rect x="3.5" y="5" width="17" height="14" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="m5 17 5-4.5 4 3.5 2.5-2 3 3"/>',
    chat: '<path d="M5 18.5 4 21l3.5-1.4A8.5 8.5 0 1 0 3.5 12a8.3 8.3 0 0 0 1.5 4.8z"/>',
    filter: '<path d="M4 5h16l-6 7.5V19l-4 1.5v-8z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2m0 15v2m9.5-9.5h-2m-15 0h-2m16.2-6.7-1.4 1.4M6.7 17.3l-1.4 1.4m0-13.4 1.4 1.4m10.6 10.6 1.4 1.4"/>',
    trash: '<path d="M5 7h14M10 7V5h4v2m-7 0 1 13h8l1-13"/>',
    eyeoff: '<path d="M3 3l18 18M10.6 6.1A9.8 9.8 0 0 1 12 6c5 0 9 6 9 6a16 16 0 0 1-2.6 3.2M6.6 7.6C4.3 9.2 3 12 3 12s4 6 9 6a8.6 8.6 0 0 0 4-1"/>',
    stack: '<path d="m12 4 8.5 4.5L12 13 3.5 8.5z"/><path d="m3.5 12.5 8.5 4.5 8.5-4.5"/>',
    text: '<path d="M4 18 9 6l5 12M5.8 14h6.4M15 18l3-7.5L21 18m-5-2h4"/>',
    star: '<path d="m12 3.2 2.6 5.6 6.1.7-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6-4.5-4.2 6.1-.7z"/>',
    arrow: '<path d="M25 26C20 22 14 17 9 8"/><path d="M5 13 9 7.5l6 2"/>',
    scope: '<path d="m3.5 13.5 11-5.5 2.2 4.4-11 5.5z"/><path d="m14.5 8 3.6-1.8 2.2 4.4-3.6 1.8"/><path d="m10 15.5-3 5.5m4-5.8 2.8 5.8"/>',
    bmstar: '<path d="M14 4H6.5a1 1 0 0 0-1 1v15l6.5-4.5 6.5 4.5v-7.5"/><path d="m18.5 2.2.9 2 2.2.3-1.6 1.5.4 2.2-1.9-1.1-1.9 1.1.4-2.2-1.6-1.5 2.2-.3z"/>',
    pen: '<path d="M4 20l1-5L16.5 3.5a2.1 2.1 0 0 1 3 3L8 18z"/><path d="m14.5 5.5 3 3M4 20l4-2"/>',
    hl: '<path d="m9 15 6.5-11 4 2.3-6.5 11z"/><path d="m9 15-.8 3.2 2.8-1.6"/><path d="M4 21h9" stroke-width="3"/>',
    eraser: '<path d="m4 15 9-9a2 2 0 0 1 2.8 0l3.2 3.2a2 2 0 0 1 0 2.8L12 19H7z"/><path d="M9 10l5 5M12 19h8"/>',
    undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
    smile: '<circle cx="12" cy="12" r="9"/><path d="M8.3 14.2a4.3 4.3 0 0 0 7.4 0"/><path d="M9 9.6v.6M15 9.6v.6"/>'
  };
  U.icon = function (n, cls) { return '<svg class="i ' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (P[n] || '') + '</svg>'; };
  var I = U.icon;

  // ---------- little drawings (cards without a picture, the mascot) ----------
  var ART = {
    cup: '<path d="M23 4c-2.5 3 2.5 4.5 0 8M31 2c-2.5 3 2.5 4.5 0 8M39 4c-2.5 3 2.5 4.5 0 8" fill="none" stroke-width="2"/>' +
      '<path d="M48 26h3.5a7.5 7.5 0 0 1 0 15H47" fill="none"/><path d="M12 20h36v21a13 13 0 0 1-13 13H25a13 13 0 0 1-13-13z" fill="#FFF8EC"/>' +
      '<ellipse cx="30" cy="20" rx="18" ry="4.5" fill="#8B5A36"/><path d="M21 33q2.5 2.6 5 0M34 33q2.5 2.6 5 0M26.5 39q3.5 3 7 0" fill="none"/>' +
      '<circle cx="18.5" cy="38" r="2.6" fill="#F6A893" stroke="none"/><circle cx="41.5" cy="38" r="2.6" fill="#F6A893" stroke="none"/>',
    radio: '<path d="m40 18 10-11" fill="none"/><path d="M50 3.5a7 7 0 0 1 5 5M52 .5a11 11 0 0 1 8 8" fill="none" stroke="#F0856A"/>' +
      '<rect x="6" y="18" width="52" height="36" rx="8" fill="#F4B860"/><circle cx="22" cy="36" r="10" fill="#8B5A36"/>' +
      '<path d="M17 32h10M16 36h12M17 40h10" fill="none" stroke="#F4B860" stroke-width="1.6"/><rect x="37" y="26" width="15" height="8" rx="2" fill="#FFF8EC"/>' +
      '<circle cx="40.5" cy="44" r="3" fill="#FFF8EC"/><circle cx="49" cy="44" r="3" fill="#FFF8EC"/>',
    book: '<path d="M32 30V14" fill="none"/><path d="M32 22c-7 0-11-4-11-10 7 0 11 4 11 10z" fill="#8FCB9E"/><path d="M32 18c6 0 10-4 10-9-6 0-10 3.5-10 9z" fill="#8FCB9E"/>' +
      '<path d="M4 34l28 7 28-7v16l-28 7-28-7z" fill="#F0856A"/><path d="M6 31l26 6 26-6v15l-26 6-26-6z" fill="#FFF8EC"/><path d="M32 37v15" fill="none"/>' +
      '<path d="M12 37l13 3M12 41l13 3M39 40l13-3M39 44l13-3" fill="none" stroke-width="1.4"/>',
    plant: '<path d="M32 36V20" fill="none"/><path d="M32 26c-9 0-14-5-14-12 9 0 14 5 14 12z" fill="#8FCB9E"/><path d="M32 24c8 0 12-5 12-11-8 0-12 4.5-12 11z" fill="#A6D8B2"/>' +
      '<path d="M16 36h32l-4 20H20z" fill="#F0856A"/><path d="M14 34h36v6H14z" fill="#F6A893"/>',
    mail: '<rect x="6" y="14" width="52" height="38" rx="6" fill="#FFF8EC"/><path d="m8 18 24 17 24-17" fill="none"/>' +
      '<path d="M32 46c-6-4-8-6.5-8-9a3.6 3.6 0 0 1 8-1.6 3.6 3.6 0 0 1 8 1.6c0 2.5-2 5-8 9z" fill="#F0856A" stroke-width="1.6"/>',
    camera: '<rect x="6" y="18" width="52" height="34" rx="8" fill="#A6CDEE"/><path d="M22 18l4-7h12l4 7" fill="#FFF8EC"/>' +
      '<circle cx="32" cy="35" r="11" fill="#FFF8EC"/><circle cx="32" cy="35" r="5.5" fill="#8B5A36"/><circle cx="49" cy="26" r="2.4" fill="#F6CC45"/>',
    starface: '<path d="m32 5 7.8 16.4 18 2.2-13.2 12.4 3.4 17.8L32 45l-16 8.8 3.4-17.8L6.2 23.6l18-2.2z" fill="#F6CC45"/>' +
      '<path d="M25 30q2 2 4 0M35 30q2 2 4 0M28.5 36q3.5 3 7 0" fill="none" stroke-width="2"/>'
  };
  U.art = function (name, cls) { return '<svg class="art ' + (cls || '') + '" viewBox="0 0 64 64" aria-hidden="true"><g stroke="var(--edge)" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">' + (ART[name] || ART.cup) + '</g></svg>'; };
  function artFor(p) {
    if (p.kind === 'image' || p.kind === 'gallery' || p.kind === 'video') return 'camera';
    if (p.kind === 'link') return R.isArticle(p) ? 'book' : 'radio';
    return ['mail', 'book', 'plant', 'cup'][(p.id.charCodeAt(0) + p.id.length) % 4];
  }

  // Every post on screen, by id, so a tap can find it.
  U.posts = {};
  U.keep = function (p) { U.posts[p.id] = p; return p; };

  // ---------- the post card: bento sizes ----------
  // shape: 'wide' (picture on the left), 'half' (two side by side), 'ill' (a little drawing on the left).
  var TONES = ['peach', 'mint', 'sky', 'butter', 'coral', 'lav'];
  U.card = function (p, opts, shape, n) {
    opts = opts || {};
    U.keep(p);
    shape = shape || (p.thumb && p.thumb.url ? 'wide' : 'ill');
    var saved = ME.isSaved(p.id), read = ME.readSet[p.id];
    var tone = TONES[(n == null ? p.id.charCodeAt(1) || 0 : n) % TONES.length];
    var th = '';
    if (shape === 'wide' && p.thumb && p.thumb.url) {
      var badge = p.kind === 'gallery' ? '<span class="badge">' + I('images', 'sm') + p.images.length + '</span>'
        : p.kind === 'video' ? '<span class="badge">' + I('play', 'sm fill') + (p.video && p.video.gif ? 'GIF' : '') + '</span>' : '';
      th = '<div class="th"><img loading="lazy" decoding="async" src="' + e(p.thumb.url) + '" alt="">' + badge + '</div>';
    }
    var kindWord = { image: 'Photo', gallery: 'Gallery', video: p.video && p.video.gif ? 'GIF' : 'Video', link: R.isArticle(p) ? 'Article' : 'Link', self: 'Text' }[p.kind] || 'Post';
    var tags = '<span class="tag ' + R.hue(p.flair || kindWord) + '">' + e((p.flair || kindWord).slice(0, 24)) + '</span>';
    if (p.pinned) tags += '<span class="tag butter">Pinned</span>';
    if (p.nsfw) tags += '<span class="tag coral">NSFW</span>';
    if (p.spoiler) tags += '<span class="tag lav">Spoiler</span>';
    var meta = '<span class="src" data-act="sub" data-sub="' + e(p.sub) + '">r/' + e(p.sub) + '</span> • ' + R.ago(p.created) + ' ago';
    var stats = p.score == null ? '' : '<span class="stat">' + I('star', 'sm fill') + R.num(p.score) + '</span>';
    var talk = p.comments == null ? '' : R.num(p.comments) + ' comments';
    var note = opts.note && opts.note.note ? '<div class="note">' + e(opts.note.note.slice(0, 240)) + '</div>' : '';
    var extra = '';
    if (opts.note) {
      extra = '<div class="row">' + (opts.note.offline ? '<span class="tag mint">' + I('cloud', 'sm') + 'Offline</span>' : '') +
        '<button class="tag sky" data-act="note" data-id="' + p.id + '">' + I('note', 'sm') + (opts.note.note ? 'Edit note' : 'Note') + '</button>' +
        (ME.marksOf(p.id).length ? '<span class="tag butter">' + I('star', 'sm') + ME.marksOf(p.id).length + ' underlined</span>' : '') +
        (opts.note.ink && opts.note.ink.length ? '<span class="tag coral">' + I('pen', 'sm') + 'Inked</span>' : '') + '</div>';
    }
    var mark = '<button class="bm" data-act="save" data-id="' + p.id + '" aria-label="' + (saved ? 'Saved' : 'Save') + '">' + I('bmstar', saved ? 'on' : '') + '</button>';
    var body;
    if (shape === 'wide') {
      body = th + '<div class="bx"><h3>' + e(p.title) + '</h3><div class="meta">' + meta + '</div>' +
        '<div class="row">' + tags + '<span class="grow"></span>' + stats + '</div></div>';
    } else if (shape === 'half') {
      body = U.art(artFor(p)) + (saved ? '<span class="sticker">' + U.art('starface') + '</span>' : '') +
        '<h3>' + e(p.title) + '</h3><div class="meta">' + meta + '</div>' + (talk ? '<div class="meta">' + talk + '</div>' : '') +
        '<div class="row">' + tags + '</div>';
    } else {
      body = U.art(artFor(p)) + '<div class="bx"><h3>' + e(p.title) + '</h3><div class="meta">' + meta + (talk ? ' • ' + talk : '') + '</div>' +
        '<div class="row">' + tags + '<span class="grow"></span>' + stats + mark + '</div></div>';
    }
    return '<article class="card post b-' + shape + ' t-' + tone + (read && !opts.note ? ' read' : '') + (p.nsfw && !ME.set.nsfw ? ' nsfw-blur' : '') + '" data-act="open" data-id="' + p.id + '" data-hold="postmenu" data-hover="post:' + p.id + '">' +
      body + note + extra + '</article>';
  };
  // A list of posts as a bento box: pictures wide, two short text posts side by side, the rest with a drawing.
  U.bento = function (posts, opts) {
    opts = opts || {};
    var h = '<div class="bento">', i = 0, n = 0, pair = false;
    var pic = function (x) { return x && x.thumb && x.thumb.url; };
    while (i < posts.length) {
      var p = posts[i], q = posts[i + 1];
      if (pic(p)) { h += U.card(p, opts, 'wide', n++); i++; pair = false; continue; }
      if (!pair && !opts.note && q && !pic(q) && p.title.length < 70 && q.title.length < 70) {
        h += U.card(p, opts, 'half', n++) + U.card(q, opts, 'half', n++); i += 2; pair = true; continue;
      }
      h += U.card(p, opts, 'ill', n++); i++; pair = false;
    }
    return h + '</div>';
  };

  // ---------- the home feed ----------
  U.feedPills = function (fd) {
    var s = fd.src, h = '';
    // All your communities, your multis, then the sort. The chosen one wears a dot.
    var dot = '<i class="dot"></i>';
    h += '<button class="pill cream' + (s.type === 'curated' ? ' on' : '') + '" data-act="src" data-src="curated">' + (s.type === 'curated' ? dot : '') + 'All Feeds (' + ME.subs.length + ')</button>';
    var mhues = ['coral', 'sky', 'butter', 'mint', 'lav'];
    ME.multis.forEach(function (m, i) {
      var on = s.type === 'multi' && s.name === m.name;
      h += '<button class="pill ' + mhues[i % mhues.length] + (on ? ' on' : '') + '" data-act="src" data-src="multi" data-i="' + i + '">' + (on ? dot : '') + e(m.name) + '</button>';
    });
    if (s.type === 'saved') h += '<button class="pill butter on" data-act="src" data-src="saved">' + dot + 'Saved</button>';
    var sortName = { hot: 'Hot', new: 'New', top: 'Top', rising: 'Rising' }[fd.sort] + (fd.sort === 'top' ? ' · ' + (R.TOPS.filter(function (t) { return t[0] === fd.t; })[0] || ['', 'Today'])[1] : '');
    h += '<button class="pill cream" data-act="sortsheet">' + I('sort', 'sm') + sortName + '</button>';
    h += '<button class="pill add" data-act="feeds" aria-label="Your feeds">' + I('plus', 'sm') + '</button>';
    return h;
  };
  U.sortSheet = function (cur) {
    return '<div class="grab"></div><h3>Sort</h3>' + [['hot', 'Hot'], ['new', 'New'], ['top', 'Top'], ['rising', 'Rising']].map(function (x) {
      return '<button class="opt' + (x[0] === cur ? ' on' : '') + '" data-act="sort" data-sort="' + x[0] + '">' + x[1] + (x[0] === cur ? '<span class="r">' + I('check', 'sm') + '</span>' : '') + '</button>';
    }).join('');
  };

  U.feedBody = function (fd) {
    var h = '';
    if (fd.offline) h += '<div class="banner mint">' + I('cloud') + '<span>Offline copy from ' + R.ago(fd.offline / 1000) + ' ago. ' + e(fd.why || '') + '</span></div>';
    if (fd.rss) h += '<div class="banner sky">' + I('globe') + '<span>Reddit is not letting guests use its normal pages right now, so Folio is reading its public RSS feeds. Votes and comment counts are hidden.</span></div>';
    if (fd.src.type === 'saved' && !fd.posts.length) return h + '<div class="empty">' + I('mark') + '<h2>Nothing saved yet</h2><p>Tap the bookmark on any post to keep it here, with comments, for offline reading.</p></div>';
    if (!fd.posts.length && fd.loading) return h + '<div class="list"><div class="skel"></div><div class="skel"></div><div class="skel"></div></div>';
    if (!fd.posts.length && fd.err && F.APP.needsYou) return h + '<div class="empty">' + I('globe') + '<h2>Reddit wants a quick check</h2><p>Reddit only lets real browsers read without an account. Folio opens Reddit in its own little browser so Reddit can check it. Do this once; Folio remembers it.</p>' +
      '<button class="btn main" data-act="showreddit">Open Reddit once</button><p class="small" style="margin-top:14px">If Reddit shows a puzzle, solve it, then tap Done at the top.</p><button class="pill ghost" data-act="retry">Try again</button></div>';
    if (!fd.posts.length && fd.err) return h + '<div class="empty"><h2>Could not load</h2><p>' + e(fd.err) + '</p><button class="btn main" data-act="retry">Try again</button><p class="small" style="margin-top:14px">Still stuck? <span class="lnk" data-act="showreddit">Open Reddit once</span> so Reddit can check Folio\'s browser.</p></div>';
    if (!fd.posts.length && fd.needSubs) return h + U.noSubs();
    if (!fd.posts.length && fd.done) return h + '<div class="empty"><h2>Nothing here</h2><p>' + (fd.muted ? fd.muted + ' posts were hidden by your mute filters. ' : '') + 'Try another sort.</p></div>';
    h += U.bento(fd.posts);
    h += U.feedEnd(fd);
    return h;
  };
  U.feedEnd = function (fd) {
    if (fd.digest && fd.done) {
      return '<div class="end"><div class="pill mint" style="height:56px;width:56px;padding:0;justify-content:center;margin:auto">' + I('check') + '</div>' +
        '<div class="big">You\'re all caught up — ' + fd.posts.length + ' posts read</div><p>That is the whole digest. Nothing more loads by itself.</p>' +
        '<button class="pill ghost" data-act="newdigest">Start a fresh digest</button></div>';
    }
    if (fd.loading) return '<div class="spin"></div>';
    if (fd.err) return '<div class="end"><p>' + e(fd.err) + '</p><button class="btn soft" data-act="retry">Try again</button></div>';
    if (fd.done && fd.posts.length) return '<div class="end"><p>The end of this feed' + (fd.muted ? ' · ' + fd.muted + ' muted' : '') + '.</p></div>';
    return '<div class="spin" data-more="1"></div>';
  };
  U.noSubs = function () {
    return '<div class="empty">' + I('stack') + '<h2>Your feed starts empty</h2><p>Folio only shows communities you choose. No suggestions, no Popular.</p>' +
      '<div class="row2" style="margin:16px 0 8px"><input class="field" id="addsubs" placeholder="books, woodworking, photography" autocapitalize="none" autocomplete="off"><button class="btn main" data-act="addsubs">Add</button></div>' +
      '<p class="small">Separate names with commas or spaces. ' + (F.AUTH.signed() ? '<span class="lnk" data-act="importmine">Bring in my Reddit subscriptions</span>' : 'Signed in with Reddit? Settings can bring in your subscriptions.') + '</p></div>';
  };

  U.hello = function () {
    var h = new Date().getHours(), u = F.AUTH.user();
    return (h < 5 ? 'Up late' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening') + (u ? ', ' + e(u) : '') + '! ✨';
  };
  U.feedTab = function (fd) {
    return '<div class="hello"><span class="mascot">' + U.art('cup') + '</span><div><h1>Folio</h1><p>' + U.hello() + '</p></div></div>' +
      '<button class="searchbar" data-act="tab" data-tab="search">' + I('search') + '<span>Search posts &amp; communities…</span></button>' +
      '<div class="pills" id="fpills">' + U.feedPills(fd) + '</div><div id="fbody">' + U.feedBody(fd) + '</div>';
  };

  // ---------- a community or person (a pushed page) ----------
  U.subPage = function (fd, about) {
    var s = fd.src, title = s.type === 'user' ? 'u/' + s.name : s.type === 'multi' ? s.name : 'r/' + s.name;
    var join = s.type === 'sub' ? '<button class="pill ' + (ME.hasSub(s.name) ? 'mint on' : 'coral') + '" data-act="join" data-sub="' + e(s.name) + '">' + (ME.hasSub(s.name) ? I('check', 'sm') + 'In my feed' : I('plus', 'sm') + 'Add') + '</button>' : '';
    var ab = '';
    if (about) {
      ab = '<div class="card" style="margin:4px 16px 12px"><div class="subrow"><div class="ic ' + R.hue(s.name) + '"' + (about.icon ? ' style="background-image:url(' + e(about.icon) + ')"' : '') + '>' + (about.icon ? '' : e(s.name[0].toUpperCase())) + '</div>' +
        '<div class="t"><b>' + e(about.title || title) + '</b><span>' + R.num(about.subs) + ' members' + (about.desc ? ' · ' + e(about.desc) : '') + '</span></div></div></div>';
    }
    var sorts = s.type === 'user' ? [['new', 'New', 'sky'], ['top', 'Top', 'lav'], ['hot', 'Hot', 'mint']] : [['hot', 'Hot', 'mint'], ['new', 'New', 'sky'], ['top', 'Top', 'lav'], ['rising', 'Rising', 'butter']];
    var pills = sorts.map(function (x) { return '<button class="pill ' + x[2] + (fd.sort === x[0] ? ' on' : '') + '" data-act="psort" data-sort="' + x[0] + '">' + x[1] + (x[0] === 'top' && fd.sort === 'top' ? ' · ' + (R.TOPS.filter(function (t) { return t[0] === fd.t; })[0] || ['', 'Today'])[1] : '') + '</button>'; }).join('');
    return '<div class="tbar"><button class="back" data-act="back">' + I('back') + '<span>' + e(title) + '</span></button>' + join + '</div>' +
      '<div class="scroll">' + ab + '<div class="pills">' + pills + '</div><div class="fbody">' + U.feedBody(fd) + '</div></div>';
  };

  // ---------- the thread ----------
  U.media = function (p, inThread) {
    if (p.kind === 'gallery' && p.images.length) {
      return '<div class="media"><span class="count" data-count>1 / ' + p.images.length + '</span><div class="gal" data-gal>' +
        p.images.map(function (im, i) {
          return '<figure data-act="view" data-id="' + p.id + '" data-i="' + i + '"><img loading="lazy" src="' + e(im.view || im.url) + '" alt="">' + (im.caption ? '<figcaption>' + e(im.caption) + '</figcaption>' : '') + '</figure>';
        }).join('') + '</div></div>';
    }
    if (p.kind === 'image' && p.images[0]) {
      var im = p.images[0], ratio = im.w && im.h ? ' style="aspect-ratio:' + im.w + '/' + im.h + '"' : '';
      return '<div class="media" data-act="view" data-id="' + p.id + '" data-i="0"><img src="' + e(/\.gif(\?|$)/i.test(im.url) ? im.url : im.view || im.url) + '"' + ratio + ' alt=""></div>';
    }
    if (p.kind === 'video' && p.video) {
      var v = p.video, poster = p.big ? ' poster="' + e(p.big.url) + '"' : '';
      var r = v.w && v.h ? ' style="aspect-ratio:' + v.w + '/' + v.h + '"' : '';
      return '<div class="media"><video data-vid="' + p.id + '" playsinline preload="metadata" ' + (v.gif ? 'loop muted ' : '') + 'controls controlslist="nodownload noplaybackrate"' + poster + r + '></video></div>';
    }
    return '';
  };

  U.threadPage = function (th) {
    var p = th.post;
    if (!p) return '<div class="tbar"><button class="back" data-act="back">' + I('back') + '<span>Loading…</span></button></div><div class="scroll"><div class="spin"></div></div>';
    U.keep(p);
    var saved = ME.isSaved(p.id);
    // Post, Images, Comments, the sort, Reader, and the post's flair: plain outlined pills, as in the mockup.
    var seg = '<button class="pill coral on" data-act="seg" data-to="post">Post</button>';
    if ((p.kind === 'gallery' || p.kind === 'image') && p.images.length) seg += '<button class="pill line" data-act="view" data-id="' + p.id + '" data-i="0">Images</button>';
    seg += '<button class="pill line" data-act="seg" data-to="comments">Comments</button>';
    seg += '<button class="pill line" data-act="csort">' + (R.CSORTS.filter(function (c) { return c[0] === th.sort; })[0] || ['', 'Best'])[1] + '</button>';
    if (R.isArticle(p) || (p.isSelf && p.selfHtml)) seg += '<button class="pill line" data-act="reader" data-id="' + p.id + '">Reader</button>';
    if (p.flair) seg += '<button class="pill line" data-act="sub" data-sub="' + e(p.sub) + '">' + e(p.flair.slice(0, 30)) + '</button>';
    var link = '';
    if (p.kind === 'link' && !p.isSelf) {
      link = '<div class="linkcard">' + (p.thumb ? '<img src="' + e(p.thumb.url) + '" style="width:56px;height:56px;border-radius:16px;object-fit:cover" alt="">' : '<div class="cbtn">' + I('globe') + '</div>') +
        '<div class="lt"><b>' + e(p.domain) + '</b><span>' + e(p.url.slice(0, 80)) + '</span><div class="row">' +
        (R.isArticle(p) ? '<button class="pill sm sky" data-act="reader" data-id="' + p.id + '">' + I('book', 'sm') + 'Reader mode</button>' : '') +
        '<button class="pill sm ghost" data-act="web" data-url="' + e(p.url) + '">' + I('globe', 'sm') + 'Open</button></div></div></div>';
    }
    var body = p.selfHtml ? '<div class="md">' + F.RD.md(p.selfHtml) + '</div>' : '';
    var rssNote = th.rss ? '<div class="banner sky" style="margin:12px 16px 0">' + I('globe') + '<span>Read through Reddit\'s RSS feed: comments come as one plain list, without replies nested under each other.</span></div>' : '';
    var off = th.offline ? '<div class="banner mint" style="margin:12px 16px 0">' + I('cloud') + '<span>Offline copy from ' + R.ago(th.offline / 1000) + ' ago</span></div>' : '';
    var full = '<article class="card full" id="t-post" data-ink="post"><div class="top"><span class="pill sm ' + R.hue(p.sub) + '" data-act="sub" data-sub="' + e(p.sub) + '">r/' + e(p.sub) + '</span>' +
      '<span class="who" data-act="user" data-user="' + e(p.author) + '"><span style="overflow:hidden;text-overflow:ellipsis">u/' + e(p.author) + '</span><span class="pill xs butter">OP</span></span></div>' +
      '<h2>' + e(p.title) + '</h2><div class="meta">' + (p.xpost ? 'Crossposted from r/' + e(p.xpost) : '') + '</div>' +
      U.media(p, true) + body + link +
      '<div class="chips">' + (saved && !ME.savedOf(p.id).note ? '<button class="pill sm butter" data-act="note" data-id="' + p.id + '">' + I('note', 'sm') + 'Add a note</button>' : '') + '</div></article>';
    var note = saved && ME.savedOf(p.id).note ? '<div class="card" style="margin:12px 16px 0;background:var(--butter);color:#2b2200" data-act="note" data-id="' + p.id + '"><div class="small" style="color:inherit;opacity:.7;font-weight:700">YOUR NOTE</div><div style="white-space:pre-wrap">' + e(ME.savedOf(p.id).note) + '</div></div>' : '';
    var cms = th.comments ? U.comments(th.comments, p) : '<div class="spin"></div>';
    if (th.cerr && !th.comments) cms = '<div class="end"><p>' + e(th.cerr) + '</p><button class="btn soft" data-act="reloadthread">Try again</button></div>';
    var count = th.comments ? R.countTree(th.comments) : p.comments;
    return '<div class="tbar"><button class="back" data-act="back">' + I('back') + '<span>r/' + e(p.sub) + '</span></button>' +
      '<button class="cbtn" data-act="save" data-id="' + p.id + '" aria-label="Save">' + I('mark', saved ? 'fill' : '') + '</button>' +
      '<button class="cbtn' + (F.INK && F.INK.on ? ' pen on' : '') + '" data-act="ink" aria-label="Draw with the S Pen">' + I('pen') + '</button>' +
      '<button class="cbtn" data-act="share" data-id="' + p.id + '" aria-label="Share">' + I('share') + '</button></div>' +
      '<div class="seg">' + seg + '</div>' +
      '<div class="scroll"><div class="tw" data-ink="root">' + off + rssNote + full + note +
      '<div class="chead" id="t-comments"><h3>Comments (' + R.num(count) + ')</h3></div>' +
      '<div class="comments">' + cms + '</div>' + (th.comments && th.comments.length ? U.commentsEnd(th, count) : '') + '</div></div>' + (F.INK && F.INK.on ? F.INK.bar() : '') +
      '<div class="jump"><button class="pill op" data-act="jumpop" aria-label="Jump between the poster\'s replies">OP</button>' +
      '<button class="pill butter on" data-act="jump" data-hold="jumpup">Next Thread ' + I('down', 'sm') + '</button></div>';
  };

  // Reddit's normal page brings comments in batches: offer to fetch the rest when fewer arrived than the post has.
  U.commentsEnd = function (th, count) {
    var total = th.post && th.post.comments, short = total && count < total;
    if (th.deeping) return '<div class="end"><div class="spin"></div><p>Asking Reddit for more comments…</p></div>';
    if (short && (th.html || th.rss)) return '<div class="end"><p>' + R.num(count) + ' of ' + R.num(total) + ' comments' + (th.old ? '<br><span class="small">Reddit\'s count includes removed and deleted comments.</span>' : '') + '</p><button class="btn soft" data-act="morecomments">' + I('down', 'sm') + 'Load more comments</button></div>';
    return '<div class="end"><p>End of comments</p></div>';
  };
  U.comments = function (list, p) {
    if (!list.length) return '<div class="empty"><p>No comments yet.</p></div>';
    return list.map(function (c) { return U.comment(c, p); }).join('');
  };
  U.comment = function (c, p) {
    if (c.more) {
      if (!c.count && !(c.children && c.children.length)) return '';
      var label = c.count ? 'Load ' + c.count + ' more ' + (c.count === 1 ? 'reply' : 'replies') : 'Continue this thread';
      return '<button class="pill sm sky more" data-act="more" data-mid="' + e(c.id) + '" data-parent="' + e(c.parent || '') + '" data-depth="' + c.depth + '" data-kids="' + e((c.children || []).slice(0, 100).join(',')) + '">' + I('down', 'sm') + label + '</button>';
    }
    var n = R.countTree(c.replies);
    var head = '<b data-act="user" data-user="' + e(c.author) + '">u/' + e(c.author) + '</b>' +
      (c.op ? '<span class="pill xs butter">OP</span>' : '') + (c.mod ? '<span class="pill xs mint">MOD</span>' : '') + (c.pinned ? '<span class="pill xs sky">Pinned</span>' : '') +
      '<span>• ' + R.ago(c.created) + '</span>' +
      '<span class="fc pill xs lav">+' + n + '</span>';
    return '<div class="cm d' + Math.min(c.depth, 9) + (c.depth === 0 ? ' root' : '') + '" id="c-' + c.id + '" data-cid="' + c.id + '" data-ink="c-' + e(c.id) + '">' +
      '<div class="cb' + (c.op ? ' op' : '') + '" data-swipe="fold" data-hover="cm:' + c.id + '"><div class="ch" data-act="fold">' + head + '</div>' +
      '<div class="cbody md">' + F.RD.md(c.html) + '</div></div>' +
      (c.replies.length ? '<div class="kids">' + c.replies.map(function (r) { return U.comment(r, p); }).join('') + '</div>' : '') + '</div>';
  };

  // ---------- Reader mode ----------
  U.readerPage = function (rd) {
    var a = rd.art, p = rd.post || U.posts[rd.id] || null, saved = !!(p && ME.isSaved(p.id));
    var body;
    if (rd.loading) body = '<div class="spin"></div><p class="small" style="text-align:center">Fetching the article…</p>';
    else if (!a || !a.ok) body = '<div class="empty"><h2>No Reader view</h2><p>' + e((a && a.why) || rd.err || 'Folio could not read that page.') + '</p><button class="btn main" data-act="web" data-url="' + e(rd.url) + '">Open the page</button></div>';
    else {
      // The title card, then one card per block; underlined words and margin notes as you left them.
      var marks = p ? ME.marksOf(p.id) : [];
      var title = p ? 'r/' + e(p.sub) + ' • ' + e(p.title) : e(a.title);
      body = '<div class="rcard ttl" data-ink="ttl"><b>' + title + '</b>' + (p ? '<span class="pill sm sky" data-act="user" data-user="' + e(p.author) + '">u/' + e(p.author) + '</span>' : '') + '</div>';
      if (a.lead) body += '<div class="rcard lead"><img src="' + e(a.lead) + '" alt=""></div>';
      F.RD.blocks(a.html).forEach(function (h, i) {
        var mine = [];
        marks.forEach(function (m, k) { if (m.b === i) mine.push(k); });
        body += '<div class="rcard" data-b="' + i + '" data-ink="b' + i + '">' + (mine.length ? '<span class="rstar">' + I('star') + '</span>' : '') + '<div class="md">' + h + '</div></div>';
        mine.forEach(function (k) {
          var mk = marks[k], hand = mk.ink && mk.ink.length && F.INK ? F.INK.noteSvg(mk.ink, 210) : '';
          if (mk.n || hand) body += '<div class="margin" data-act="mark" data-k="' + k + '"><span class="arrow">' + '<svg viewBox="0 0 30 30">' + P.arrow + '</svg></span><span class="st"><svg viewBox="0 0 24 24">' + P.star + '</svg></span><span>' + hand + (mk.n ? '<span class="mtxt">' + e(mk.n) + '</span>' : '') + '</span></div>';
        });
      });
      body += '<p class="small" style="text-align:center">' + e([a.site, a.byline, a.mins + ' min read'].filter(Boolean).join(' · ')) + '<br>Select words to underline them and add a margin note, or tap the pen to draw.</p>' +
        '<div class="rend"><button class="pill line" data-act="looks">' + I('text', 'sm') + 'Text</button>' + (rd.url ? '<button class="pill line" data-act="web" data-url="' + e(rd.url) + '">' + I('globe', 'sm') + 'Open the original</button>' : '') + '</div>';
    }
    var pills = p ? '<span class="pill coral on" data-act="sub" data-sub="' + e(p.sub) + '">r/' + e(p.sub) + '</span>' +
      (p.flair ? '<span class="pill mint">' + e(p.flair.slice(0, 30)) + '</span>' : '') + (saved ? '<span class="pill sky">Saved</span>' : '') : '';
    var head = saved ? 'Saved Thread • Reader' : 'Reader • ' + (p && p.isSelf ? 'r/' + p.sub : R.domainOf(rd.url));
    var inking = F.INK && F.INK.on;
    return '<div class="tbar"><button class="back plain" data-act="back" aria-label="Back">' + '<span>' + e(head) + '</span></button>' +
      (p && a && a.ok ? '<button class="cbtn' + (inking ? ' pen on' : '') + '" data-act="ink" aria-label="Draw with the S Pen">' + I('pen') + '</button>' : '') +
      (p ? '<button class="cbtn" data-act="save" data-id="' + p.id + '" aria-label="Save">' + I('mark', saved ? 'fill' : '') + '</button>' : '') + '</div>' +
      (pills ? '<div class="pills ruled">' + pills + '</div>' : '') +
      '<div class="scroll" data-prog="1"><div class="rc" data-ink="root">' + body + '</div></div>' + (inking ? F.INK.bar() : '') +
      '<div class="rprog"><div class="bar"><i></i></div></div>' +
      '<div class="markbar hidden"><button class="pill butter on" data-act="markadd">Underline</button><button class="pill line" data-act="marknote">' + I('note', 'sm') + 'Margin note</button></div>';
  };
  U.markSheet = function (p, k, q) {
    var m = k >= 0 ? ME.marksOf(p.id)[k] : { q: q, n: '' };
    return '<div class="grab"></div><h3>Margin note</h3><p class="small" style="margin:-6px 4px 10px">“' + e(String(m.q).slice(0, 200)) + '”</p>' +
      '<div class="pad" id="markpad"><svg></svg><span class="hint">Write here with the S Pen</span></div>' +
      '<div class="row2" style="margin:8px 0 10px"><button class="pill sm line" data-act="padundo">' + I('undo', 'sm') + 'Undo</button><button class="pill sm line" data-act="padclear">Clear</button></div>' +
      '<textarea class="field" id="marktext" style="height:84px" placeholder="Or type a note (optional)">' + e(m.n || '') + '</textarea>' +
      '<div class="row2" style="margin-top:12px">' + (k >= 0 ? '<button class="btn soft" data-act="markdel" data-k="' + k + '">Remove</button>' : '') +
      '<button class="btn main" style="flex:1" data-act="marksave" data-k="' + k + '">Keep</button></div>';
  };

  // ---------- Saved ----------
  U.savedTab = function (q, onlyInk) {
    var list = ME.searchSaved(q), off = ME.saved.filter(function (s) { return s.offline; }).length;
    var marked = ME.saved.filter(ME.markedUp).length;
    if (onlyInk) list = list.filter(ME.markedUp);
    var h = '<div class="head"><h1>Bookmarks<small>' + ME.saved.length + ' kept · ' + off + ' ready offline</small></h1>' +
      (ME.saved.length ? '<button class="cbtn" data-act="offlineall" aria-label="Keep all offline">' + I('cloud') + '</button>' : '') + '</div>' +
      (marked ? '<div class="pills"><button class="pill cream' + (!onlyInk ? ' on' : '') + '" data-act="inkonly" data-v="0">' + (!onlyInk ? '<i class="dot"></i>' : '') + 'All (' + ME.saved.length + ')</button>' +
        '<button class="pill coral' + (onlyInk ? ' on' : '') + '" data-act="inkonly" data-v="1">' + (onlyInk ? '<i class="dot"></i>' : '') + I('pen', 'sm') + 'Marked up (' + marked + ')</button></div>' : '');
    if (!ME.saved.length) return h + '<div class="empty">' + I('mark') + '<h2>Nothing saved yet</h2><p>Saved posts keep their comments and articles on the phone, so you can read them with no signal. You can add a note to each one.</p></div>';
    if (!list.length) return h + '<div class="empty"><p>Nothing saved matches "' + e(q) + '".</p></div>';
    return h + '<div class="bento">' + list.map(function (s, i) { return U.card(s.post, { note: s }, s.post.thumb && s.post.thumb.url ? 'wide' : 'ill', i); }).join('') + '</div>';
  };

  // ---------- Search ----------
  U.searchTab = function (S) {
    var h = '<div class="head"><h1>Discover<small>Search Reddit. Nothing is suggested.</small></h1></div>';
    if (S.loading) return h + '<div class="spin"></div>';
    if (S.err) return h + '<div class="empty"><p>' + e(S.err) + '</p></div>';
    if (S.q && S.results) {
      if (S.scope === 'subs') {
        if (!S.results.length) return h + '<div class="empty"><p>No communities called "' + e(S.q) + '".</p></div>';
        return h + '<div class="list">' + S.results.map(function (c) {
          var mine = ME.hasSub(c.name);
          return '<div class="card subrow" data-act="sub" data-sub="' + e(c.name) + '"><div class="ic ' + R.hue(c.name) + '"' + (c.icon ? ' style="background-image:url(' + e(c.icon) + ')"' : '') + '>' + (c.icon ? '' : e(c.name[0].toUpperCase())) + '</div>' +
            '<div class="t"><b>r/' + e(c.name) + '</b><span>' + (c.subs == null ? '' : R.num(c.subs) + ' members · ') + e(c.desc || '') + '</span></div>' +
            '<button class="pill sm ' + (mine ? 'mint on' : 'coral') + '" data-act="join" data-sub="' + e(c.name) + '">' + (mine ? 'Added' : 'Add') + '</button></div>';
        }).join('') + '</div>';
      }
      if (S.scope === 'saved') return h + (S.results.length ? '<div class="bento">' + S.results.map(function (s, i) { return U.card(s.post, { note: s }, s.post.thumb && s.post.thumb.url ? 'wide' : 'ill', i); }).join('') + '</div>' : '<div class="empty"><p>Nothing saved matches.</p></div>');
      if (!S.results.length) return h + '<div class="empty"><p>No posts found for "' + e(S.q) + '".</p></div>';
      return h + U.bento(S.results);
    }
    // Nothing typed yet: your own communities to jump into.
    if (!ME.subs.length) return h + U.noSubs();
    return h + '<div class="sec"><div class="lbl">Your communities</div><div class="minis">' +
      ME.subs.map(function (s) { return '<button class="pill sm ' + R.hue(s) + '" data-act="sub" data-sub="' + e(s) + '">r/' + e(s) + '</button>'; }).join('') + '</div>' +
      '<p class="small" style="margin:16px 6px">Search looks in ' + (S.scope === 'subs' ? 'community names' : S.scope === 'saved' ? 'what you saved, including your notes' : 'posts across Reddit') + '. Only what you type is sent; nothing is suggested.</p></div>';
  };
  U.searchDock = function (S) {
    var sc = [['posts', 'Posts', 'sky'], ['subs', 'Communities', 'mint'], ['saved', 'Saved', 'butter']];
    return '<div class="pills">' + sc.map(function (x) { return '<button class="pill sm ' + x[2] + (S.scope === x[0] ? ' on' : '') + '" data-act="scope" data-scope="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>' +
      '<input class="field" id="q" type="search" enterkeyhint="search" placeholder="Search ' + (S.scope === 'subs' ? 'communities' : S.scope === 'saved' ? 'saved and notes' : 'Reddit posts') + '" value="' + e(S.q || '') + '" autocomplete="off" autocapitalize="none">';
  };

  // ---------- Settings ----------
  function sw(on, act, extra) { return '<button class="sw' + (on ? ' on' : '') + '" data-act="' + act + '"' + (extra || '') + ' role="switch" aria-checked="' + !!on + '"></button>'; }
  function set(t, sub, right) { return '<div class="set"><div class="t"><b>' + t + '</b>' + (sub ? '<span>' + sub + '</span>' : '') + '</div>' + (right || '') + '</div>'; }
  function seg(key, opts) {
    return '<div class="minis">' + opts.map(function (o) { return '<button class="pill sm ' + (ME.set[key] === o[0] ? 'coral on' : 'ghost') + '" data-act="setv" data-k="' + key + '" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div>';
  }
  U.settingsTab = function () {
    var S = ME.set, h = '<div class="head"><span class="mascot sm">' + U.art('cup') + '</span><h1>Nook<small>Settings. No ads, no tracking; everything stays on this phone.</small></h1></div>';
    var themes = [['auto', 'Auto', 'linear-gradient(135deg,#FDF3E2 33%,#F2E2C4 33% 66%,#15110E 66%)'], ['linen', 'Cream', '#FDF3E2'], ['sepia', 'Warm Sepia', '#F2E2C4'], ['ink', 'Cocoa Night', '#15110E']];
    h += '<div class="sec"><div class="lbl">Reading</div><div class="card"><div class="themes">' + themes.map(function (t) {
      return '<button class="tcard' + (S.theme === t[0] ? ' on' : '') + '" data-act="setv" data-k="theme" data-v="' + t[0] + '"><i style="background:' + t[2] + ';box-shadow:inset 0 0 0 1px rgba(128,128,128,.3)"></i>' + t[1] + '</button>';
    }).join('') + '</div>' +
      set('Text size', S.size + ' px', '') + '<div style="padding:0 14px 10px"><input type="range" min="14" max="23" step="1" value="' + S.size + '" data-input="size"></div>' +
      set('Line spacing', '', seg('lead', [[1.45, 'Snug'], [1.5, 'Open'], [1.55, 'Airy']])) +
      set('Serif reading font', 'For post text, comments and Reader mode', sw(S.serif, 'toggle', ' data-k="serif"')) +
      set('Haptics', 'Small taps when you fold, save and switch', sw(S.haptics, 'toggle', ' data-k="haptics"')) +
      set('Less motion', 'Fades instead of slides', sw(S.calm, 'toggle', ' data-k="calm"')) +
      set('Left-handed', 'Puts the jump pill on the left', sw(S.hand === 'left', 'hand')) +
      set('Draw with a finger', 'In drawing mode a finger draws too. Off: only the S Pen draws and a finger scrolls.', sw(S.inkFinger, 'toggle', ' data-k="inkFinger"')) + '</div></div>';
    h += '<div class="sec"><div class="lbl">Calm Digest</div><div class="card">' +
      set('Calm Digest', 'A fixed batch of posts, then a clear end. No endless scrolling.', sw(S.digest, 'toggle', ' data-k="digest"')) +
      set('Batch size', '', seg('digestN', [[15, '15'], [25, '25'], [40, '40']])) +
      set('Digest from', '', '<div class="minis"><button class="pill sm ' + (S.digestSrc === 'curated' ? 'coral on' : 'ghost') + '" data-act="setv" data-k="digestSrc" data-v="curated">Curated</button>' +
        ME.multis.map(function (m) { return '<button class="pill sm ' + (S.digestSrc === 'm:' + m.name ? 'coral on' : 'ghost') + '" data-act="setv" data-k="digestSrc" data-v="m:' + e(m.name) + '">' + e(m.name) + '</button>'; }).join('') + '</div>') +
      '</div></div>';
    h += '<div class="sec"><div class="lbl">Media</div><div class="card">' +
      set('Autoplay video', 'Always muted when it starts', seg('autoplay', [['always', 'Always'], ['wifi', 'Wi-Fi only'], ['off', 'Off']])) +
      set('Show NSFW pictures', 'Off blurs them', sw(S.nsfw, 'toggle', ' data-k="nsfw"')) +
      set('Hide posts I have read', '', sw(S.hideRead, 'toggle', ' data-k="hideRead"')) + '</div></div>';
    // Mute filters
    h += '<div class="sec" id="s-filters"><div class="lbl">Mute filters</div><div class="card">';
    if (!ME.filters.length) h += '<div class="set"><div class="t"><span>Posts that match a filter never reach the screen. Words, patterns, link domains, flairs, communities and people.</span></div></div>';
    ME.filters.forEach(function (f, i) {
      var label = (R.FTYPES.filter(function (t) { return t[0] === f.type; })[0] || ['', f.type])[1];
      h += '<div class="frule"><span class="pill xs ' + (['keyword', 'regex'].indexOf(f.type) >= 0 ? 'coral' : f.type === 'domain' ? 'sky' : 'lav') + '">' + e(label) + '</span><span class="v">' + e(f.value) + '</span>' +
        sw(f.on !== false, 'ftog', ' data-i="' + i + '"') + '<button class="cbtn" style="width:36px;height:36px" data-act="fdel" data-i="' + i + '" aria-label="Delete">' + I('x', 'sm') + '</button></div>';
    });
    h += '<div style="padding:10px"><div class="minis" style="margin-bottom:8px">' + R.FTYPES.map(function (t) { return '<button class="pill sm ' + (U.ftype === t[0] ? 'sky on' : 'ghost') + '" data-act="ftype" data-v="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>' +
      '<div class="row2"><input class="field" id="fval" placeholder="' + ({ keyword: 'spoilers', regex: '\\b(rumou?r|leak)s?\\b', domain: 'example.com', flair: 'Meme', sub: 'pics', user: 'someone' })[U.ftype] + '" autocapitalize="none" autocomplete="off"><button class="btn main" data-act="fadd">Mute</button></div></div></div></div>';
    // Communities
    h += '<div class="sec"><div class="lbl">Feeds</div><div class="card">' +
      set(ME.subs.length + ' communities · ' + ME.multis.length + ' multis', 'Curated shows all your communities together', '<button class="pill sm sky" data-act="feeds">Manage</button>') + '</div></div>';
    // Account
    var signed = F.AUTH.signed();
    h += '<div class="sec" id="s-account"><div class="lbl">Reddit account</div><div class="card">';
    if (signed) {
      h += set('Signed in as u/' + e(F.AUTH.user() || '…'), 'Up to 90 requests a minute. Saving here also saves on Reddit.', '') +
        set('Your subscriptions', 'Bring in your Reddit communities and multis', '<button class="pill sm mint" data-act="importmine">Bring in</button>') +
        set('Sign out', 'Folio goes back to guest mode', '<button class="pill sm coral" data-act="signout">Sign out</button>');
    } else {
      h += set('Guest mode', 'Reading public communities with no account, at most 12 requests a minute.', '<span class="pill sm mint">On</span>') +
        '<div style="padding:4px 14px 14px"><p class="small">To sign in, Folio needs your own free Reddit app id (Folio has no server and no shared key). On reddit.com/prefs/apps make an <b>installed app</b> with the redirect address <b>folio://oauth-callback</b>, then paste its id here. Reddit may ask you to request API access first.</p>' +
        '<div class="row2"><input class="field" id="cid" placeholder="Reddit app id" value="' + e(F.AUTH.clientId()) + '" autocapitalize="none" autocomplete="off"><button class="btn main" data-act="signin">Sign in</button></div></div>';
    }
    h += '</div></div>';
    // Offline and backup
    var snaps = F.NET.snapIndex().length;
    h += '<div class="sec"><div class="lbl">Offline and backup</div><div class="card">' +
      set('Keep saved posts offline', 'Comments ' + S.offlineDepth + ' levels deep, plus Reader text', '<button class="pill sm mint" data-act="offlineall">Download</button>') +
      set('Offline copies of feeds', snaps + ' kept for reading with no signal', '<button class="pill sm ghost" data-act="clearsnaps">Clear</button>') +
      set('Read marks', ME.read.length + ' posts marked as read', '<button class="pill sm ghost" data-act="clearread">Clear</button>') +
      set('Export a backup', 'folio_backup_v1.json: feeds, filters, digest, saved posts and notes', '<button class="pill sm sky" data-act="export">Export</button>') +
      set('Import a backup', 'Adds to what you have; nothing is removed', '<button class="pill sm sky" data-act="import">Import</button>') + '</div></div>';
    var st = F.NET.stats;
    h += '<div class="sec"><div class="lbl">About</div><div class="card">' +
      set('Folio build ' + F.BUILD, 'A personal Reddit reader. No ads, no analytics, no accounts but yours.', '') +
      set('Check connection', 'Asks Reddit each way and shows what it answers', '<button class="pill sm sky" data-act="netcheck">Check</button>') +
      (U.netcheck ? '<div style="padding:4px 14px 14px" class="small">' + U.netcheck + '</div>' : '') +
      set('This session', st.sent + ' sent · ' + st.cached + ' from memory · ' + st.notModified + ' unchanged (304) · ' + st.offline + ' offline · ' + st.backoffs + ' slow-downs', '') + '</div></div>';
    return h;
  };

  // ---------- sheets ----------
  U.feedsSheet = function () {
    var h = '<div class="grab"></div><h3>Your feeds</h3>';
    h += '<button class="opt" data-act="src" data-src="curated">' + I('stack') + 'Curated<span class="r">all ' + ME.subs.length + '</span></button>';
    ME.multis.forEach(function (m, i) {
      h += '<div class="row2"><button class="opt" data-act="src" data-src="multi" data-i="' + i + '">' + I('stack') + e(m.name) + '<span class="r">' + m.subs.length + ' communities</span></button>' +
        '<button class="cbtn" data-act="editmulti" data-i="' + i + '" aria-label="Edit">' + I('note', 'sm') + '</button></div>';
    });
    h += '<button class="opt" data-act="newmulti">' + I('plus') + 'New multi</button>';
    h += '<div class="lbl" style="margin:16px 4px 8px;font-size:13px;font-weight:700;color:var(--ink2)">COMMUNITIES</div>';
    h += '<div class="row2" style="margin-bottom:10px"><input class="field" id="addsubs" placeholder="Add: books, design" autocapitalize="none" autocomplete="off"><button class="btn main" data-act="addsubs">Add</button></div>';
    ME.subs.forEach(function (s) {
      h += '<div class="row2"><button class="opt" data-act="sub" data-sub="' + e(s) + '"><span class="pill xs ' + R.hue(s) + '">r/</span>' + e(s) + '</button>' +
        '<button class="cbtn" data-act="dropsub" data-sub="' + e(s) + '" aria-label="Remove">' + I('x', 'sm') + '</button></div>';
    });
    return h;
  };
  U.multiSheet = function (m, i) {
    var h = '<div class="grab"></div><h3>' + (m ? 'Edit multi' : 'New multi') + '</h3>' +
      '<input class="field" id="mname" placeholder="Name, like Books or Design" value="' + e(m ? m.name : '') + '" maxlength="30"><p class="small" style="margin:12px 4px 8px">Pick its communities:</p><div class="minis" id="mpick">';
    var pool = ME.subs.slice();
    if (m) m.subs.forEach(function (s) { if (pool.indexOf(s) < 0) pool.push(s); });
    pool.forEach(function (s) {
      var on = m && m.subs.indexOf(s) >= 0;
      h += '<button class="pill sm ' + (on ? R.hue(s) + ' on' : 'ghost') + '" data-act="mpick" data-sub="' + e(s) + '" data-on="' + (on ? 1 : 0) + '">r/' + e(s) + '</button>';
    });
    if (!pool.length) h += '<p class="small">Add some communities first.</p>';
    h += '</div><div class="row2" style="margin-top:16px">' + (m ? '<button class="btn soft" data-act="delmulti" data-i="' + i + '">Delete</button>' : '') +
      '<button class="btn main wide" style="flex:1" data-act="savemulti" data-i="' + (m ? i : -1) + '">Save</button></div>';
    return h;
  };
  U.noteSheet = function (s) {
    return '<div class="grab"></div><h3>Note</h3><p class="small" style="margin:-6px 4px 10px">' + e(s.post.title) + '</p>' +
      '<textarea class="field" id="notetext" placeholder="Write with the keyboard or the S Pen. Kept with this post.">' + e(s.note || '') + '</textarea>' +
      '<div class="row2" style="margin-top:12px">' + (s.note ? '<button class="btn soft" data-act="notedel" data-id="' + s.id + '">Delete</button>' : '') +
      '<button class="btn main" style="flex:1" data-act="notesave" data-id="' + s.id + '">Keep note</button></div>';
  };
  U.postMenu = function (p) {
    var saved = ME.isSaved(p.id);
    return '<div class="grab"></div><h3 style="font-size:17px">' + e(p.title.slice(0, 90)) + '</h3>' +
      '<button class="opt" data-act="save" data-id="' + p.id + '">' + I('mark', saved ? 'fill' : '') + (saved ? 'Remove from saved' : 'Save') + '</button>' +
      (saved ? '<button class="opt" data-act="note" data-id="' + p.id + '">' + I('note') + 'Note</button>' : '') +
      '<button class="opt" data-act="share" data-id="' + p.id + '">' + I('share') + 'Share</button>' +
      (R.isArticle(p) ? '<button class="opt" data-act="reader" data-id="' + p.id + '">' + I('book') + 'Reader mode</button>' : '') +
      '<button class="opt" data-act="web" data-url="' + e(R.WWW + p.permalink) + '">' + I('globe') + 'Open on reddit.com</button>' +
      '<button class="opt" data-act="mutequick" data-type="sub" data-v="' + e(p.sub) + '">' + I('eyeoff') + 'Mute r/' + e(p.sub) + '</button>' +
      (p.domain && p.kind === 'link' ? '<button class="opt" data-act="mutequick" data-type="domain" data-v="' + e(p.domain) + '">' + I('eyeoff') + 'Mute ' + e(p.domain) + '</button>' : '') +
      '<button class="opt" data-act="mutequick" data-type="user" data-v="' + e(p.author) + '">' + I('eyeoff') + 'Mute u/' + e(p.author) + '</button>';
  };
  U.listSheet = function (title, act, items, cur) {
    return '<div class="grab"></div><h3>' + title + '</h3>' + items.map(function (x) {
      return '<button class="opt' + (x[0] === cur ? ' on' : '') + '" data-act="' + act + '" data-v="' + x[0] + '">' + x[1] + (x[0] === cur ? '<span class="r">' + I('check', 'sm') + '</span>' : '') + '</button>';
    }).join('');
  };
  U.looksSheet = function () {
    var S = ME.set, themes = [['auto', 'Auto'], ['linen', 'Cream'], ['sepia', 'Warm Sepia'], ['ink', 'Cocoa Night']];
    return '<div class="grab"></div><h3>Text and theme</h3><div class="minis" style="margin-bottom:14px">' + themes.map(function (t) {
      return '<button class="pill ' + (S.theme === t[0] ? 'coral on' : 'ghost') + '" data-act="setv" data-k="theme" data-v="' + t[0] + '">' + t[1] + '</button>';
    }).join('') + '</div><p class="small">Text size: ' + S.size + ' px</p><input type="range" min="14" max="23" step="1" value="' + S.size + '" data-input="size">' +
      '<div class="row2" style="margin-top:10px">' + [[1.45, 'Snug'], [1.5, 'Open'], [1.55, 'Airy']].map(function (o) {
        return '<button class="pill sm ' + (S.lead === o[0] ? 'coral on' : 'ghost') + '" data-act="setv" data-k="lead" data-v="' + o[0] + '">' + o[1] + '</button>';
      }).join('') + '<button class="pill sm ' + (S.serif ? 'coral on' : 'ghost') + '" data-act="toggle" data-k="serif">Serif</button></div>';
  };
  U.hoverPost = function (p) {
    var img = p.big || p.thumb;
    return (img && img.url && !(p.nsfw && !ME.set.nsfw) ? '<img src="' + e(img.url) + '" alt="">' : '') + '<b>' + e(p.title) + '</b>' +
      '<p>' + (p.excerpt ? e(p.excerpt) : (p.kind === 'link' ? e(p.domain) + ' · ' + e(p.url.slice(0, 90)) : R.num(p.score) + ' upvotes · ' + R.num(p.comments) + ' comments')) + '</p>';
  };
  U.start = function () {
    return '<div class="start"><h1>Folio</h1><p class="lede">A quiet place to read the communities you choose. No ads, no tracking, no Popular, no suggestions.</p>' +
      '<div class="card"><b>Pick your communities</b><p class="small">Type names separated by commas. You can change them any time.</p>' +
      '<div class="row2"><input class="field" id="addsubs" placeholder="books, woodworking, photography" autocapitalize="none" autocomplete="off"><button class="btn main" data-act="addsubs" data-start="1">Start</button></div></div>' +
      '<div class="card"><b>Moving from another phone?</b><p class="small">Import a folio_backup_v1.json file.</p><button class="btn soft" data-act="import">Import a backup</button></div>' +
      '<div class="card"><b>Have a Reddit app id?</b><p class="small">You can sign in later in Settings and bring in your subscriptions.</p><button class="btn soft" data-act="skipstart">Skip for now</button></div></div>';
  };
})(typeof window !== 'undefined' ? (window.F = window.F || {}) : (global.F = global.F || {}));
