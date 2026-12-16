// Folio: S Pen ink (F.INK). Draw on a post in Reader mode or in a thread, in four colours, with a highlighter and an
// eraser; handwritten margin notes. Strokes are kept with the saved post (s.ink), each tied to the card or comment it
// was drawn on, so they stay in place when the text size changes.
// A stroke: { a: anchor ('r:b3' a Reader card, 'r:root', 't:post', 't:c-<id>', 't:root'), c: colour name, h: 1 for the
// highlighter, w: width in px at the anchor's width when drawn, p: [[x, y], ...] in anchor widths (x / width, y / width) }.
(function (F) {
  'use strict';
  var ME = F.ME, INK = F.INK = {};
  INK.COLORS = { gold: '#E2AE3C', coral: '#E4664B', sky: '#3F8FD6', ink: 'var(--ink)' };
  INK.on = false;            // drawing mode on the top page
  INK.tool = 'pen';          // pen, hl (highlighter), erase
  INK.color = 'ink';
  var NS = 'http://www.w3.org/2000/svg';

  // ---------- keeping strokes ----------
  INK.of = function (id) { var s = ME.savedOf(id); return s && s.ink ? s.ink : []; };
  INK.add = function (post, st) {
    if (!ME.isSaved(post.id)) { ME.save(post); if (F.AUTH.saveRemote) F.AUTH.saveRemote(post, true); }
    var s = ME.savedOf(post.id);
    s.ink = s.ink || [];
    if (s.ink.length >= 600) s.ink.shift();
    s.ink.push(st);
    ME.saveSaved();
  };
  INK.remove = function (id, list) {
    var s = ME.savedOf(id); if (!s || !s.ink) return;
    s.ink = s.ink.filter(function (x) { return list.indexOf(x) < 0; });
    ME.saveSaved();
  };
  INK.undo = function (id, prefix) {
    var s = ME.savedOf(id); if (!s || !s.ink) return false;
    for (var i = s.ink.length - 1; i >= 0; i--) if (s.ink[i].a.indexOf(prefix) === 0) { s.ink.splice(i, 1); ME.saveSaved(); return true; }
    return false;
  };
  INK.count = function (id) { return INK.of(id).length; };

  // ---------- drawing a stroke as a path ----------
  // Points are smoothed with midpoints; the width follows the pen's pressure on average.
  INK.path = function (pts, scale) {
    if (!pts.length) return '';
    var P = pts.map(function (q) { return [q[0] * scale, q[1] * scale]; });
    if (P.length === 1) return 'M' + P[0][0].toFixed(1) + ' ' + P[0][1].toFixed(1) + 'l0.1 0';
    var d = 'M' + P[0][0].toFixed(1) + ' ' + P[0][1].toFixed(1);
    for (var i = 1; i < P.length - 1; i++) {
      var mx = (P[i][0] + P[i + 1][0]) / 2, my = (P[i][1] + P[i + 1][1]) / 2;
      d += 'Q' + P[i][0].toFixed(1) + ' ' + P[i][1].toFixed(1) + ' ' + mx.toFixed(1) + ' ' + my.toFixed(1);
    }
    var L = P[P.length - 1];
    return d + 'L' + L[0].toFixed(1) + ' ' + L[1].toFixed(1);
  };
  INK.svgPath = function (st, scale) {
    var w = st.h ? 18 : st.w;
    return '<path d="' + INK.path(st.p, scale) + '" fill="none" stroke="' + (st.h ? 'var(--butter-pop)' : INK.COLORS[st.c] || INK.COLORS.ink) + '" stroke-width="' + (w * scale / (st.sw || scale)).toFixed(2) +
      '" stroke-linecap="round" stroke-linejoin="round"' + (st.h ? ' class="hlp"' : '') + '/>';
  };
  // A handwritten note as a small picture (its strokes are in pad widths).
  INK.noteSvg = function (strokes, width) {
    // Cropped to the writing, so a note written low on the pad does not leave a gap.
    var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    strokes.forEach(function (s) { s.p.forEach(function (q) { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); }); });
    if (x0 > x1) return '';
    var pad = 0.03, w = Math.max(0.2, x1 - x0 + pad * 2), h = Math.max(0.06, y1 - y0 + pad * 2), k = width / w;
    var moved = strokes.map(function (s) { return { c: s.c, h: s.h, w: s.w, sw: s.sw, p: s.p.map(function (q) { return [q[0] - x0 + pad, q[1] - y0 + pad]; }) }; });
    return '<svg class="hand" viewBox="0 0 ' + width.toFixed(0) + ' ' + (h * k).toFixed(0) + '" width="' + width.toFixed(0) + '" height="' + (h * k).toFixed(0) + '">' +
      moved.map(function (s) { return INK.svgPath(s, k); }).join('') + '</svg>';
  };

  // ---------- painting the strokes onto a page ----------
  function anchors(page) { return Array.prototype.slice.call(page.querySelectorAll('[data-ink]')); }
  INK.paint = function (page, post, prefix) {
    if (!page || !post) return;
    var list = INK.of(post.id);
    anchors(page).forEach(function (el) {
      var old = el.querySelector(':scope > svg.inkl'); if (old) old.remove();
      var key = prefix + el.getAttribute('data-ink');
      var mine = list.filter(function (s) { return s.a === key; });
      if (!mine.length) return;
      var w = el.offsetWidth || 1, h = el.offsetHeight || 1;
      var svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('class', 'inkl');
      svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
      svg.setAttribute('width', w); svg.setAttribute('height', h);
      svg.innerHTML = mine.map(function (s) { return INK.svgPath(s, w); }).join('');
      el.appendChild(svg);
    });
  };

  // ---------- drawing mode ----------
  // The S Pen draws; a finger scrolls (or draws too, if "Draw with a finger" is on). The pen's side button erases.
  INK.attach = function (it, prefix) {
    var page = it.el;
    page.classList.toggle('inking', INK.on && F.APP.topIs(it));
    var post = it.s.post;
    INK.paint(page, post, prefix);
    if (page.__ink) return;
    page.__ink = true;
    var live = null, scroll = null, penDown = false;
    var stop = function (ev) { ev.stopPropagation(); };
    page.addEventListener('pointerdown', function (ev) {
      if (!INK.on || !page.classList.contains('inking') || ev.target.closest('.inkbar, .tbar, #sheet')) return;
      var sc = page.querySelector('.scroll');
      if (!sc || !sc.contains(ev.target)) return;
      var drawIt = ev.pointerType === 'pen' || ev.pointerType === 'mouse' || (ev.pointerType === 'touch' && ME.set.inkFinger && !penDown);
      if (ev.pointerType === 'touch' && penDown) { stop(ev); return; }   // the side of the hand while writing
      if (!drawIt) { scroll = { id: ev.pointerId, y: ev.clientY, top: sc.scrollTop, sc: sc }; stop(ev); return; }
      stop(ev); ev.preventDefault();
      if (ev.pointerType === 'pen') penDown = true;
      try { page.setPointerCapture(ev.pointerId); } catch (e) { }
      var erase = INK.tool === 'erase' || (ev.buttons & 2) || (ev.buttons & 32);
      if (erase) { live = { erase: true, id: ev.pointerId }; eraseAt(ev); return; }
      var hit = document.elementFromPoint(ev.clientX, ev.clientY);
      var a = hit && hit.closest('[data-ink]');
      if (!a || !page.contains(a)) a = page.querySelector('[data-ink$="root"]');
      if (!a) return;
      var r = a.getBoundingClientRect();
      var svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('class', 'inkl live');
      svg.setAttribute('width', r.width); svg.setAttribute('height', Math.max(r.height, 1));
      svg.style.height = '100%';
      a.appendChild(svg);
      var base = INK.tool === 'hl' ? 18 : 3;
      live = { id: ev.pointerId, a: a, r: r, svg: svg, pts: [], pr: [], base: base };
      add(ev);
    }, true);
    function add(ev) {
      var r = live.a.getBoundingClientRect(), w = r.width || 1;
      var evs = ev.getCoalescedEvents ? ev.getCoalescedEvents() : [ev];
      if (!evs.length) evs = [ev];
      evs.forEach(function (e) {
        var x = (e.clientX - r.left) / w, y = (e.clientY - r.top) / w;
        var last = live.pts[live.pts.length - 1];
        if (last && Math.abs(last[0] - x) * w < 1.2 && Math.abs(last[1] - y) * w < 1.2) return;
        live.pts.push([+x.toFixed(4), +y.toFixed(4)]);
        live.pr.push(e.pressure || 0.5);
      });
      var st = stroke(w);
      live.svg.setAttribute('viewBox', '0 0 ' + w + ' ' + (r.height || 1));
      live.svg.setAttribute('width', w); live.svg.setAttribute('height', r.height || 1);
      live.svg.innerHTML = INK.svgPath(st, w);
    }
    function stroke(w, L) {
      L = L || live;
      var avg = L.pr.reduce(function (a, b) { return a + b; }, 0) / (L.pr.length || 1);
      var width = INK.tool === 'hl' ? 18 : +(L.base * (0.55 + avg * 0.9)).toFixed(2);
      return { a: prefix + L.a.getAttribute('data-ink'), c: INK.color, h: INK.tool === 'hl' ? 1 : 0, w: width, sw: w, p: L.pts };
    }
    function eraseAt(ev) {
      var list = INK.of(post.id), gone = [];
      list.forEach(function (s) {
        if (s.a.indexOf(prefix) !== 0) return;
        var el = page.querySelector('[data-ink="' + s.a.slice(prefix.length) + '"]');
        if (!el) return;
        var r = el.getBoundingClientRect(), w = r.width || 1;
        for (var i = 0; i < s.p.length; i++) {
          var x = r.left + s.p[i][0] * w, y = r.top + s.p[i][1] * w;
          if (Math.abs(x - ev.clientX) < 14 && Math.abs(y - ev.clientY) < 14) { gone.push(s); break; }
        }
      });
      if (gone.length) { INK.remove(post.id, gone); INK.paint(page, post, prefix); F.NAT.haptic('tick'); }
    }
    page.addEventListener('pointermove', function (ev) {
      if (scroll && ev.pointerId === scroll.id) { scroll.sc.scrollTop = scroll.top - (ev.clientY - scroll.y); stop(ev); return; }
      if (!live || ev.pointerId !== live.id) return;
      stop(ev); ev.preventDefault();
      if (live.erase) return eraseAt(ev);
      add(ev);
    }, true);
    var up = function (ev) {
      if (scroll && ev.pointerId === scroll.id) { scroll = null; stop(ev); return; }
      if (ev.pointerType === 'pen') penDown = false;
      if (!live || ev.pointerId !== live.id) return;
      stop(ev);
      var L = live; live = null;
      if (L.erase) return;
      L.svg.remove();
      if (!L.pts.length) return;
      // The width is kept with the anchor's width when drawn (sw), so it grows and shrinks with the card.
      var st = stroke(+(L.a.getBoundingClientRect().width || 1).toFixed(1), L);
      INK.add(post, st);
      INK.paint(page, post, prefix);
      if (it.onInk) it.onInk();
    };
    page.addEventListener('pointerup', up, true);
    page.addEventListener('pointercancel', up, true);
    // While drawing, taps on the page do not open things.
    page.addEventListener('click', function (ev) {
      if (INK.on && page.classList.contains('inking') && !ev.target.closest('.inkbar, .tbar, #sheet')) { ev.stopPropagation(); ev.preventDefault(); }
    }, true);
  };

  INK.bar = function () {
    var dots = Object.keys(INK.COLORS).map(function (c) {
      return '<button class="dotc' + (INK.tool === 'pen' && INK.color === c ? ' on' : '') + '" data-act="inkc" data-c="' + c + '" aria-label="' + c + '" style="--c:' + INK.COLORS[c] + '"></button>';
    }).join('');
    return '<div class="inkbar">' + dots +
      '<button class="tl' + (INK.tool === 'hl' ? ' on' : '') + '" data-act="inkt" data-t="hl" aria-label="Highlighter">' + F.UI.icon('hl') + '</button>' +
      '<button class="tl' + (INK.tool === 'erase' ? ' on' : '') + '" data-act="inkt" data-t="erase" aria-label="Eraser">' + F.UI.icon('eraser') + '</button>' +
      '<button class="tl" data-act="inkundo" aria-label="Undo">' + F.UI.icon('undo') + '</button>' +
      '<button class="tl done" data-act="inkdone">Done</button></div>';
  };

  // ---------- the handwriting pad (margin notes) ----------
  INK.pad = function (el, strokes) {
    var svg = el.querySelector('svg'), live = null;
    function draw() {
      var w = el.clientWidth || 1;
      svg.setAttribute('viewBox', '0 0 ' + w + ' ' + el.clientHeight);
      svg.innerHTML = strokes.map(function (s) { return INK.svgPath(s, w); }).join('') + (live ? INK.svgPath(live, w) : '');
    }
    function pt(ev) { var r = el.getBoundingClientRect(), w = r.width || 1; return [+((ev.clientX - r.left) / w).toFixed(4), +((ev.clientY - r.top) / w).toFixed(4)]; }
    el.addEventListener('pointerdown', function (ev) {
      ev.preventDefault(); ev.stopPropagation();
      try { el.setPointerCapture(ev.pointerId); } catch (e) { }
      if ((ev.buttons & 2) || (ev.buttons & 32)) { live = null; return; }
      live = { a: 'pad', c: 'gold', h: 0, w: 2.6 * (0.55 + (ev.pressure || 0.5) * 0.9), sw: el.clientWidth || 1, p: [pt(ev)], id: ev.pointerId };
      draw();
    });
    el.addEventListener('pointermove', function (ev) {
      if (!live || ev.pointerId !== live.id) return;
      ev.preventDefault();
      var evs = ev.getCoalescedEvents ? ev.getCoalescedEvents() : [];
      (evs.length ? evs : [ev]).forEach(function (e) { live.p.push(pt(e)); });
      draw();
    });
    var up = function (ev) { if (!live || ev.pointerId !== live.id) return; delete live.id; strokes.push(live); live = null; draw(); };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    draw();
    return { clear: function () { strokes.length = 0; draw(); }, undo: function () { strokes.pop(); draw(); }, strokes: strokes };
  };
})(typeof window !== 'undefined' ? (window.F = window.F || {}) : (global.F = global.F || {}));
