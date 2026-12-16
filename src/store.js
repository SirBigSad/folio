// Folio: the bridge to Android (F.NAT), the phone's storage (F.ST), your things (F.ME: communities, multis,
// filters, saved posts and notes, settings), the backup file, and signing in with your own Reddit app (F.AUTH).
(function (F) {
  'use strict';
  var R = F.R;
  var W = typeof window !== 'undefined' ? window : {};

  // ---------- the bridge ----------
  var NAT = F.NAT = {};
  var calls = {}, callN = 0;
  NAT.has = function () { return !!W.Native; };
  NAT.call = function (name) {
    var a = Array.prototype.slice.call(arguments, 1);
    try { if (W.Native && typeof W.Native[name] === 'function') return W.Native[name].apply(W.Native, a); } catch (e) { }
    return null;
  };
  // An HTTP request through Java (no browser CORS rules). Resolves { status, headers, body }.
  NAT.fetch = function (url, o) {
    o = o || {};
    if (W.Native && W.Native.fetch) {
      return new Promise(function (res) {
        var id = 'f' + (++callN);
        calls[id] = res;
        W.Native.fetch(id, url, JSON.stringify({ method: o.method || 'GET', headers: o.headers || {}, body: o.body || '' }));
      });
    }
    // A desktop browser: plain fetch (Reddit may refuse it for CORS; fine for trying the look).
    return fetch(url, { method: o.method || 'GET', headers: o.headers, body: o.method === 'POST' ? o.body : undefined }).then(function (r) {
      var h = {};
      r.headers.forEach(function (v, k) { h[k.toLowerCase()] = v; });
      return r.text().then(function (t) { return { status: r.status, headers: h, body: t }; });
    }, function () { return { status: 0, headers: {}, body: '' }; });
  };
  NAT._done = function (id, res) {
    var f = calls[id];
    delete calls[id];
    if (!f) return;
    if (typeof res === 'string') { try { res = JSON.parse(res); } catch (e) { res = { status: 0, headers: {}, body: '' }; } }
    var h = {};
    Object.keys(res.headers || {}).forEach(function (k) { h[k.toLowerCase()] = res.headers[k]; });
    res.headers = h;
    f(res);
  };
  NAT.haptic = function (kind) { if (F.ME && F.ME.set.haptics === false) return; if (NAT.call('haptic', kind) === null && W.navigator && W.navigator.vibrate) { try { W.navigator.vibrate(kind === 'heavy' ? 18 : 8); } catch (e) { } } };
  NAT.open = function (url) { if (NAT.call('openUrl', url) === null) W.open(url, '_blank', 'noopener'); };
  NAT.share = function (title, url) {
    if (NAT.call('share', title, url) !== null) return;
    if (W.navigator && W.navigator.share) W.navigator.share({ title: title, url: url }).catch(function () { });
  };
  NAT.wifi = function () { var v = NAT.call('wifi'); return v === null ? true : !!v; };
  NAT.online = function () { var v = NAT.call('online'); return v === null ? (W.navigator ? W.navigator.onLine !== false : true) : !!v; };

  // ---------- storage ----------
  var ST = F.ST = {};
  var LS = 'folio.';
  ST.get = function (k) {
    if (W.Native && W.Native.get) { var v = W.Native.get(k); return v === '' || v === undefined ? null : v; }
    try { return W.localStorage.getItem(LS + k); } catch (e) { return null; }
  };
  ST.put = function (k, v) {
    if (W.Native && W.Native.put) return W.Native.put(k, String(v));
    try { W.localStorage.setItem(LS + k, String(v)); } catch (e) { }
  };
  ST.del = function (k) {
    if (W.Native && W.Native.del) return W.Native.del(k);
    try { W.localStorage.removeItem(LS + k); } catch (e) { }
  };
  ST.getJ = function (k, dflt) { var t = ST.get(k); if (!t) return dflt; try { return JSON.parse(t); } catch (e) { return dflt; } };
  ST.putJ = function (k, v) { ST.put(k, JSON.stringify(v)); };

  // ---------- your things ----------
  var ME = F.ME = {};
  ME.DEF = {
    theme: 'auto', size: 17, lead: 1.5, serif: false, autoplay: 'wifi', haptics: true, hideRead: false, nsfw: false,
    digest: false, digestN: 25, digestSrc: 'curated', csort: 'confidence', depth: 8, offlineDepth: 6, calm: false, hand: 'right', inkFinger: false
  };
  ME.load = function () {
    ME.subs = ST.getJ('subs', []);
    ME.multis = ST.getJ('multis', []);        // [{ name, subs: [] }]
    ME.filters = ST.getJ('filters', []);      // [{ type, value, on }]
    ME.saved = ST.getJ('saved', []);          // [{ id, at, post, note, offline }]
    ME.read = ST.getJ('read', []);            // ids, newest last
    ME.set = Object.assign({}, ME.DEF, ST.getJ('settings', {}));
    ME.started = !!ST.get('started');
    ME.readSet = {};
    ME.read.forEach(function (id) { ME.readSet[id] = 1; });
    ME.refilter();
  };
  ME.refilter = function () { ME.muted = R.compileFilters(ME.filters); };
  ME.saveSubs = function () { ST.putJ('subs', ME.subs); ST.putJ('multis', ME.multis); };
  ME.saveFilters = function () { ST.putJ('filters', ME.filters); ME.refilter(); };
  ME.saveSet = function () { ST.putJ('settings', ME.set); };
  ME.saveSaved = function () { ST.putJ('saved', ME.saved); };

  ME.hasSub = function (s) { s = s.toLowerCase(); return ME.subs.some(function (x) { return x.toLowerCase() === s; }); };
  ME.addSubs = function (list) {
    var n = 0;
    list.forEach(function (s) { s = R.cleanSub(s); if (s && !ME.hasSub(s)) { ME.subs.push(s); n++; } });
    ME.subs.sort(function (a, b) { return a.toLowerCase() < b.toLowerCase() ? -1 : 1; });
    ME.saveSubs();
    return n;
  };
  ME.dropSub = function (s) { s = s.toLowerCase(); ME.subs = ME.subs.filter(function (x) { return x.toLowerCase() !== s; }); ME.saveSubs(); };

  ME.markRead = function (id) {
    if (ME.readSet[id]) return;
    ME.readSet[id] = 1; ME.read.push(id);
    if (ME.read.length > 3000) { var gone = ME.read.splice(0, ME.read.length - 3000); gone.forEach(function (g) { delete ME.readSet[g]; }); }
    ST.putJ('read', ME.read);
  };

  ME.isSaved = function (id) { return ME.saved.some(function (s) { return s.id === id; }); };
  ME.savedOf = function (id) { return ME.saved.filter(function (s) { return s.id === id; })[0] || null; };
  ME.save = function (post) {
    if (ME.isSaved(post.id)) return false;
    ME.saved.unshift({ id: post.id, at: Date.now(), post: post, note: '', offline: false });
    ME.saveSaved();
    return true;
  };
  ME.unsave = function (id) {
    ME.saved = ME.saved.filter(function (s) { return s.id !== id; });
    ST.del('thread-' + id); ST.del('article-' + id);
    ME.saveSaved();
  };
  ME.setNote = function (id, text) { var s = ME.savedOf(id); if (s) { s.note = String(text || '').slice(0, 20000); s.noteAt = Date.now(); ME.saveSaved(); } };
  // Underlines with margin notes, from Reader mode: { b: block number, q: the words underlined, n: the note, at }.
  ME.marksOf = function (id) { var s = ME.savedOf(id); return s && s.marks ? s.marks : []; };
  ME.addMark = function (id, b, q, n, ink) {
    var s = ME.savedOf(id); if (!s) return -1;
    s.marks = s.marks || [];
    s.marks.push({ b: b | 0, q: String(q).slice(0, 400), n: String(n || '').slice(0, 2000), ink: ink && ink.length ? ink : undefined, at: Date.now() });
    ME.saveSaved();
    return s.marks.length - 1;
  };
  ME.setMark = function (id, i, n, ink) { var m = ME.marksOf(id)[i]; if (m) { m.n = String(n || '').slice(0, 2000); m.ink = ink && ink.length ? ink : undefined; ME.saveSaved(); } };
  // Marked up: drawn on, underlined or with margin notes.
  ME.markedUp = function (s) { return !!((s.ink && s.ink.length) || (s.marks && s.marks.length)); };
  ME.delMark = function (id, i) { var s = ME.savedOf(id); if (s && s.marks) { s.marks.splice(i, 1); ME.saveSaved(); } };
  // Searching what you saved: title, text, community, your note and your margin notes.
  ME.searchSaved = function (q) {
    var words = String(q || '').toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return ME.saved.slice();
    return ME.saved.filter(function (s) {
      var hay = [s.post.title, s.post.excerpt, s.post.sub, s.post.author, s.note, s.post.flair].concat((s.marks || []).map(function (m) { return m.q + ' ' + m.n; })).join(' ').toLowerCase();
      return words.every(function (w) { return hay.indexOf(w) >= 0; });
    });
  };

  // The theme for now: Auto follows the clock (Linen by day, Sepia in the evening, Black Ink at night).
  ME.themeNow = function (d) {
    var t = ME.set.theme;
    if (t !== 'auto') return t;
    var h = (d || new Date()).getHours();
    return h >= 22 || h < 6 ? 'ink' : h >= 18 ? 'sepia' : 'linen';
  };

  // ---------- the backup file (folio_backup_v1.json) ----------
  ME.backup = function () {
    return {
      schema: R.BACKUP, exported: new Date().toISOString(), app: 'Folio',
      subs: ME.subs, multis: ME.multis, filters: ME.filters,
      digest: { on: ME.set.digest, size: ME.set.digestN, source: ME.set.digestSrc },
      settings: ME.set,
      saved: ME.saved.map(function (s) { return { id: s.id, at: s.at, note: s.note || '', marks: s.marks || [], ink: s.ink || [], post: s.post }; })
    };
  };
  // Adds what the file has; nothing you have is thrown away.
  ME.restore = function (o) {
    var bad = R.checkBackup(o);
    if (bad) return { error: bad };
    var n = { subs: ME.addSubs(o.subs || []), multis: 0, filters: 0, saved: 0, notes: 0 };
    (o.multis || []).forEach(function (m) {
      if (!m || !m.name || !Array.isArray(m.subs)) return;
      var have = ME.multis.filter(function (x) { return x.name.toLowerCase() === String(m.name).toLowerCase(); })[0];
      if (have) { m.subs.forEach(function (s) { if (have.subs.indexOf(s) < 0) have.subs.push(s); }); } else { ME.multis.push({ name: String(m.name).slice(0, 30), subs: m.subs.map(R.cleanSub).filter(Boolean) }); n.multis++; }
    });
    (o.filters || []).forEach(function (f) {
      if (!f || !f.type || !f.value) return;
      if (ME.filters.some(function (x) { return x.type === f.type && x.value === f.value; })) return;
      ME.filters.push({ type: f.type, value: String(f.value), on: f.on !== false }); n.filters++;
    });
    (o.saved || []).forEach(function (s) {
      if (!s || !s.id) return;
      var have = ME.savedOf(s.id);
      var marks = Array.isArray(s.marks) ? s.marks.filter(function (m) { return m && typeof m.q === 'string'; }) : [];
      var ink = Array.isArray(s.ink) ? s.ink.filter(function (k) { return k && typeof k.a === 'string' && Array.isArray(k.p); }).slice(-600) : [];
      if (have) {
        if (s.note && !have.note) { have.note = s.note; n.notes++; }
        have.marks = have.marks || [];
        marks.forEach(function (m) { if (!have.marks.some(function (x) { return x.q === m.q && x.b === m.b; })) have.marks.push(m); });
        if (ink.length && !(have.ink && have.ink.length)) have.ink = ink;
        return;
      }
      if (!s.post || !s.post.title) return;
      ME.saved.push({ id: s.id, at: s.at || Date.now(), post: s.post, note: s.note || '', marks: marks, ink: ink, offline: false }); n.saved++;
      if (s.note) n.notes++;
    });
    ME.saved.sort(function (a, b) { return b.at - a.at; });
    if (o.settings && typeof o.settings === 'object') {
      Object.keys(ME.DEF).forEach(function (k) { if (o.settings[k] !== undefined && typeof o.settings[k] === typeof ME.DEF[k]) ME.set[k] = o.settings[k]; });
    }
    ME.saveSubs(); ME.saveFilters(); ME.saveSaved(); ME.saveSet();
    return n;
  };

  // ---------- signing in with your own Reddit app (optional) ----------
  // Reddit's installed-app flow: no secret, a random state, the code comes back to folio://oauth-callback.
  var AUTH = F.AUTH = {};
  AUTH.REDIRECT = 'folio://oauth-callback';
  AUTH.SCOPES = 'identity read mysubreddits history save subscribe';
  var tok = null;
  function sget(k) { var v = NAT.call('secretGet', k); if (v === null && !W.Native) v = ST.get('sec-' + k); return v || ''; }
  function sput(k, v) { if (NAT.call('secretPut', k, v || '') === null && !W.Native) ST.put('sec-' + k, v || ''); }
  AUTH.load = function () {
    var t = sget('tokens');
    try { tok = t ? JSON.parse(t) : null; } catch (e) { tok = null; }
    if (F.NET) F.NET.setSigned(!!tok);
  };
  AUTH.clientId = function () { return ST.get('clientId') || ''; };
  AUTH.user = function () { return tok && tok.user || ''; };
  AUTH.signed = function () { return !!(tok && tok.refresh); };
  AUTH.token = function () { return tok && tok.access && Date.now() < tok.until ? tok.access : (tok && tok.access) || ''; };
  AUTH.start = function (clientId) {
    clientId = String(clientId || '').trim();
    if (!/^[A-Za-z0-9_-]{10,40}$/.test(clientId)) return 'That does not look like a Reddit app id. It is the short code under your app\'s name on reddit.com/prefs/apps.';
    ST.put('clientId', clientId);
    var state = Math.random().toString(36).slice(2) + Date.now().toString(36);
    ST.put('authState', state);
    var u = 'https://www.reddit.com/api/v1/authorize.compact?client_id=' + encodeURIComponent(clientId) + '&response_type=code&state=' + state +
      '&redirect_uri=' + encodeURIComponent(AUTH.REDIRECT) + '&duration=permanent&scope=' + encodeURIComponent(AUTH.SCOPES);
    NAT.open(u);
    return '';
  };
  function tokenCall(body) {
    var id = AUTH.clientId();
    var basic = typeof btoa === 'function' ? btoa(id + ':') : Buffer.from(id + ':').toString('base64');
    return NAT.fetch('https://www.reddit.com/api/v1/access_token', {
      method: 'POST', body: body, headers: { Authorization: 'Basic ' + basic, 'Content-Type': 'application/x-www-form-urlencoded' }
    }).then(function (r) {
      var j = null;
      try { j = JSON.parse(r.body); } catch (e) { }
      if (r.status !== 200 || !j || !j.access_token) throw new Error((j && j.error) || ('Reddit answered ' + r.status));
      return j;
    });
  }
  // The address Reddit sent back to folio://oauth-callback?state=..&code=..
  AUTH.finish = function (uri) {
    var q = {};
    String(uri || '').replace(/^[^?]*\?/, '').split('&').forEach(function (kv) { var p = kv.split('='); if (p[0]) q[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || ''); });
    if (q.error) return Promise.reject(new Error(q.error === 'access_denied' ? 'You said no on Reddit, so Folio stays in guest mode.' : 'Reddit said: ' + q.error));
    if (!q.code || q.state !== ST.get('authState')) return Promise.reject(new Error('That sign-in did not match. Try again.'));
    return tokenCall('grant_type=authorization_code&code=' + encodeURIComponent(q.code) + '&redirect_uri=' + encodeURIComponent(AUTH.REDIRECT)).then(function (j) {
      tok = { access: j.access_token, refresh: j.refresh_token, until: Date.now() + (j.expires_in || 3600) * 1000 - 60000, user: '' };
      sput('tokens', JSON.stringify(tok));
      F.NET.setSigned(true);
      return F.NET.get(R.OAUTH + '/api/v1/me?raw_json=1', { ttl: 0, noSnap: true }).then(function (r) {
        tok.user = r.json && r.json.name || '';
        sput('tokens', JSON.stringify(tok));
        NAT.call('setUser', tok.user);
        return tok.user;
      });
    });
  };
  AUTH.refresh = function () {
    if (!tok || !tok.refresh) return Promise.reject(new Error('Not signed in'));
    return tokenCall('grant_type=refresh_token&refresh_token=' + encodeURIComponent(tok.refresh)).then(function (j) {
      tok.access = j.access_token; tok.until = Date.now() + (j.expires_in || 3600) * 1000 - 60000;
      sput('tokens', JSON.stringify(tok));
    });
  };
  AUTH.ensure = function () { return tok && tok.refresh && Date.now() > tok.until ? AUTH.refresh().catch(function () { }) : Promise.resolve(); };
  AUTH.signOut = function () { tok = null; sput('tokens', ''); F.NET.setSigned(false); NAT.call('setUser', ''); };
  // Your Reddit subscriptions and multireddits, brought into Folio.
  AUTH.importMine = function () {
    var subs = [], multis = [];
    function page(after) {
      return F.NET.get(R.OAUTH + '/subreddits/mine/subscriber?limit=100&raw_json=1' + (after ? '&after=' + after : ''), { ttl: 0, noSnap: true }).then(function (r) {
        var d = r.json && r.json.data;
        (d && d.children || []).forEach(function (k) { if (k.data && k.data.display_name && !/^u_/.test(k.data.display_name)) subs.push(k.data.display_name); });
        if (d && d.after && subs.length < 1000) return page(d.after);
      });
    }
    return page(null).then(function () {
      return F.NET.get(R.OAUTH + '/api/multi/mine?raw_json=1', { ttl: 0, noSnap: true }).then(function (r) {
        (r.json || []).forEach(function (m) {
          var d = m.data || {};
          multis.push({ name: d.display_name || d.name, subs: (d.subreddits || []).map(function (s) { return s.name; }) });
        });
      }, function () { });
    }).then(function () {
      var n = ME.addSubs(subs), nm = 0;
      multis.forEach(function (m) {
        if (!m.name || ME.multis.some(function (x) { return x.name.toLowerCase() === m.name.toLowerCase(); })) return;
        ME.multis.push({ name: m.name, subs: m.subs }); nm++;
      });
      ME.saveSubs();
      return { subs: n, multis: nm, total: subs.length };
    });
  };
  // Saving on Folio also saves on Reddit when signed in.
  AUTH.saveRemote = function (post, on) {
    if (!AUTH.signed()) return;
    F.NET.get(R.OAUTH + (on ? '/api/save' : '/api/unsave'), { method: 'POST', form: true, body: 'id=' + post.name, prio: 1 }).catch(function () { });
  };
})(typeof window !== 'undefined' ? (window.F = window.F || {}) : (global.F = global.F || {}));
