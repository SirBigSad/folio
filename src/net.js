// Folio: talking to Reddit politely. A token bucket under Reddit's limit, foreground before background,
// reading Reddit's rate-limit headers, backing off on 429, ETag revalidation, short in-memory lifetimes
// and an offline copy of the last answer for each address.
(function (F) {
  'use strict';
  var N = F.NET = {};

  // ---------- the token bucket ----------
  // perMin: requests a minute; burst: how many may go at once after a quiet spell.
  N.Bucket = function (perMin, burst, now) {
    this.perMin = perMin; this.burst = burst; this.tokens = burst; this.at = now === undefined ? Date.now() : now; this.pauseUntil = 0;
  };
  N.Bucket.prototype.refill = function (now) {
    var add = (now - this.at) * this.perMin / 60000;
    this.tokens = Math.min(this.burst, this.tokens + add);
    this.at = now;
  };
  // How long to wait before a request may go (0 = now). Takes the token if it may.
  N.Bucket.prototype.take = function (now) {
    this.refill(now);
    if (now < this.pauseUntil) return this.pauseUntil - now;
    if (this.tokens >= 1) { this.tokens -= 1; return 0; }
    return Math.ceil((1 - this.tokens) * 60000 / this.perMin);
  };
  // Reddit's own counters: when almost spent, wait until its window resets.
  N.Bucket.prototype.headers = function (h, now) {
    var rem = parseFloat(h['x-ratelimit-remaining']), reset = parseFloat(h['x-ratelimit-reset']);
    if (!isNaN(rem) && !isNaN(reset) && rem < 3) this.pauseUntil = Math.max(this.pauseUntil, now + reset * 1000);
  };

  N.GUEST = { perMin: 12, burst: 5 };
  N.SIGNED = { perMin: 90, burst: 12 };
  N.bucket = new N.Bucket(N.GUEST.perMin, N.GUEST.burst);
  N.setSigned = function (on) {
    var c = on ? N.SIGNED : N.GUEST;
    N.bucket.perMin = c.perMin; N.bucket.burst = c.burst; N.bucket.tokens = Math.min(N.bucket.tokens, c.burst);
  };

  // ---------- the queue ----------
  var queue = [], timer = null, inflight = 0, MAXFLY = 4;
  N.stats = { sent: 0, cached: 0, notModified: 0, offline: 0, waited: 0, backoffs: 0 };
  function pump() {
    if (timer) return;
    while (queue.length && inflight < MAXFLY) {
      queue.sort(function (a, b) { return (a.prio - b.prio) || (a.seq - b.seq); });
      var wait = N.bucket.take(Date.now());
      if (wait > 0) { N.stats.waited++; timer = setTimeout(function () { timer = null; pump(); }, Math.min(wait, 15000)); if (F.UI && F.UI.waiting) F.UI.waiting(wait); return; }
      var job = queue.shift();
      inflight++;
      send(job);
    }
  }
  var seq = 0;

  // ---------- memory and disk ----------
  var mem = {};        // url -> { at, json }
  var tags = {};       // url -> { etag, mod }
  N.TTL = { feed: 5 * 60000, about: 15 * 60000, thread: 2 * 60000 };
  N.forget = function (url) { delete mem[url]; };
  N.forgetAll = function () { mem = {}; };

  // The offline copies: the last good answer per address, at most 60, on disk.
  function snapKey(url) {
    var h = 0;
    for (var i = 0; i < url.length; i++) h = (h * 33 + url.charCodeAt(i)) >>> 0;
    return 'snap-' + h.toString(36);
  }
  N.snapIndex = function () { return F.ST.getJ('snaps', []); };
  function keepSnap(url, text) {
    var k = snapKey(url), idx = N.snapIndex().filter(function (s) { return s.k !== k; });
    idx.unshift({ k: k, url: url, at: Date.now() });
    while (idx.length > 60) F.ST.del(idx.pop().k);
    F.ST.put(k, text);
    F.ST.putJ('snaps', idx);
  }
  N.snap = function (url) {
    var k = snapKey(url), s = N.snapIndex().filter(function (x) { return x.k === k; })[0];
    if (!s) return null;
    var t = F.ST.get(k);
    if (!t) return null;
    try { return { json: JSON.parse(t), at: s.at }; } catch (e) { return null; }
  };
  N.clearSnaps = function () { N.snapIndex().forEach(function (s) { F.ST.del(s.k); }); F.ST.putJ('snaps', []); };

  // ---------- one request ----------
  // opts: { prio: 0 (you tapped) | 1 (prefetch), ttl, kind, method, body, form, noSnap, raw }
  // Resolves { json, text, status, cached, offline, at } or rejects with an Error whose .status says why.
  N.get = function (url, opts) {
    opts = opts || {};
    var ttl = opts.ttl === undefined ? N.TTL.feed : opts.ttl;
    if (!opts.method && ttl && mem[url] && Date.now() - mem[url].at < ttl) {
      N.stats.cached++;
      return Promise.resolve({ json: mem[url].json, text: mem[url].text, status: 200, cached: true, at: mem[url].at });
    }
    return new Promise(function (res, rej) {
      queue.push({ url: url, key: url, opts: opts, prio: opts.prio || 0, seq: seq++, res: res, rej: rej, tries: 0 });
      pump();
    });
  };

  function send(job) {
    var o = job.opts, h = {}, t = tags[job.key];
    if (F.AUTH && F.AUTH.token() && /^https:\/\/oauth\.reddit\.com/.test(job.url)) h.Authorization = 'bearer ' + F.AUTH.token();
    if (!o.method && t) { if (t.etag) h['If-None-Match'] = t.etag; if (t.mod) h['If-Modified-Since'] = t.mod; }
    if (o.form) h['Content-Type'] = 'application/x-www-form-urlencoded';
    N.stats.sent++;
    F.NAT.fetch(job.url, { method: o.method || 'GET', headers: h, body: o.body || '' }).then(function (r) {
      inflight--;
      var now = Date.now();
      N.bucket.headers(r.headers || {}, now);
      if (r.status === 429 || r.status === 503) {
        N.stats.backoffs++;
        job.tries++;
        var back = Math.min(60000, 2000 * Math.pow(2, job.tries));
        N.bucket.pauseUntil = Math.max(N.bucket.pauseUntil, now + back);
        if (job.tries <= 4) { queue.push(job); pump(); return; }
        return fail(job, r.status, 'Reddit asked Folio to slow down. Try again in a minute.');
      }
      if (r.status === 401 && F.AUTH && F.AUTH.token() && !job.refreshed) {
        job.refreshed = true;
        return F.AUTH.refresh().then(function () { queue.unshift(job); pump(); }, function () { fail(job, 401, 'Your sign-in ran out. Sign in again in Settings.'); });
      }
      if (r.status === 304 && mem[job.key]) {
        N.stats.notModified++;
        mem[job.key].at = now;
        job.res({ json: mem[job.key].json, text: mem[job.key].text, status: 304, cached: true, at: now });
        return pump();
      }
      if (r.status === 304) {
        var sn = N.snap(job.key);
        if (sn) { mem[job.key] = { at: now, json: sn.json }; N.stats.notModified++; job.res({ json: sn.json, status: 304, cached: true, at: now }); return pump(); }
        delete tags[job.key]; queue.unshift(job); return pump();
      }
      if (r.status >= 200 && r.status < 300) {
        var json = null;
        if (!o.raw) {
          try { json = r.body ? JSON.parse(r.body) : {}; } catch (e) { return fail(job, -1, 'Reddit sent something Folio could not read. It may be blocking guest reading right now.', (r.body || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 140)); }
        }
        if (!o.method) {
          var hh = r.headers || {};
          if (hh.etag || hh['last-modified']) tags[job.key] = { etag: hh.etag || '', mod: hh['last-modified'] || '' };
          if (json) mem[job.key] = { at: now, json: json };
          else if (o.raw && r.body) mem[job.key] = { at: now, json: null, text: r.body };
          if (json && !o.noSnap) keepSnap(job.key, r.body);
        }
        job.res({ json: json, text: r.body, status: r.status, at: now });
        return pump();
      }
      // Guest refused on www: try old.reddit.com once.
      if ((r.status === 403 || r.status === 401) && r.pipe !== 'needs-you' && /^https:\/\/www\.reddit\.com\//.test(job.url) && !job.alt && !(F.AUTH && F.AUTH.signed())) {
        job.alt = true;
        job.url = job.url.replace('https://www.reddit.com/', 'https://old.reddit.com/');
        queue.unshift(job);
        return pump();
      }
      if (r.pipe === 'needs-you') return fail(job, 403, 'Reddit wants to check that Folio is a real browser.', 'needs-you');
      var why = r.status === 403 ? 'That community is private or Reddit refused the request.'
        : r.status === 404 ? 'Not found. The community or post may not exist.'
        : r.status === 0 ? 'No connection.' : 'Reddit answered ' + r.status + '.';
      fail(job, r.status, why, (r.body || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 140));
    }, function (e) {
      inflight--;
      fail(job, 0, 'No connection.');
    });
  }

  function fail(job, status, why, detail) {
    // Offline or refused: the last good copy, marked as such.
    // A refusal is not "offline": the caller may try another way first (RSS), and use N.snap itself after.
    var refusal = status === 403 || status === 401 || status === -1;
    var sn = !job.opts.method && !refusal && N.snap(job.key);
    if (sn) {
      N.stats.offline++;
      job.res({ json: sn.json, status: 200, offline: true, at: sn.at, why: why });
    } else {
      var e = new Error(why); e.status = status; e.detail = detail || ''; job.rej(e);
    }
    pump();
  }

  // For tests: empty everything.
  N._reset = function () { queue = []; inflight = 0; mem = {}; tags = {}; if (timer) clearTimeout(timer); timer = null; N.bucket = new N.Bucket(N.GUEST.perMin, N.GUEST.burst); N.stats = { sent: 0, cached: 0, notModified: 0, offline: 0, waited: 0, backoffs: 0 }; };
})(typeof window !== 'undefined' ? (window.F = window.F || {}) : (global.F = global.F || {}));
