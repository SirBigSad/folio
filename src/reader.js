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
