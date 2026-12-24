/* Self-update.
 *
 * The Android wrapper keeps a private folder that shadows the files bundled in
 * the APK: a file there is served instead of the bundled one, everything else
 * falls through untouched. So a fix is a small zip the app unpacks into that
 * folder — no reinstall, no Play Store, no Android install prompt.
 *
 * Only a change to the wrapper itself (native code, permissions) needs a real
 * APK install, and that is offered too.
 *
 * Nothing here runs on its own. The check is manual: Settings → App updates.
 */
(function (global) {
  'use strict';

  var DEFAULT_URL = 'https://tensozanghetzu-hub.github.io/horde-studio-apk/';

  function native() { return global.HSAndroid; }
  function can() { return !!(native() && native().jobStatus && native().updateInfo); }

  function baseUrl() {
    var s = (global.Store && global.Store.settings) || {};
    var u = (s.updateUrl || DEFAULT_URL || '').trim();
    if (!u) return '';
    return u.replace(/\/+$/, '');
  }

  function info() {
    try { return JSON.parse(native().updateInfo()); }
    catch (e) { return { apk: '?', apkCode: 0, overlay: false, rev: '' }; }
  }

  /* The server says where the APK actually is. GitHub cannot serve '/app', so
   * the address is read from the version file instead of being assumed. The
   * last one seen is kept, so Install still works after a reload. */
  var lastRemote = null;

  function remember(remote) {
    if (remote && typeof remote === 'object') {
      lastRemote = remote;
      try { localStorage.setItem('hs.remote', JSON.stringify(remote)); } catch (e) { }
    }
  }

  function cachedRemote() {
    if (lastRemote) return lastRemote;
    try { return JSON.parse(localStorage.getItem('hs.remote') || 'null'); }
    catch (e) { return null; }
  }

  /** Only an http(s) address or a plain relative path may be handed to
   *  Android's downloader. A version file from a wrong or hostile server
   *  must not be able to name another scheme or climb out of the channel. */
  function safeApkPath(u) {
    u = String(u || '').trim();
    if (!u || u.length > 500) return '';
    if (/^[a-z][a-z0-9+.-]*:/i.test(u)) return /^https?:\/\//i.test(u) ? u : '';
    if (u.indexOf('..') !== -1 || u.indexOf('\\') !== -1) return '';
    return u.replace(/^\/+/, '');
  }

  /** Where to fetch the APK from: the version file if it said, else the old
   *  sandbox-style address, so older servers keep working.
   *  A bare filename is read as relative to the update address, so one channel
   *  works from GitHub Pages, raw.githubusercontent, a NAS or a home server
   *  without being rewritten for each. */
  function apkUrl() {
    var r = cachedRemote();
    var raw = ((r && r.apkUrl) || '').trim();
    var base = baseUrl();
    if (!raw) return base ? base + '/app' : '';
    var u = safeApkPath(raw);
    if (!u) return '';
    if (/^https?:\/\//i.test(u)) return u;
    return base ? base + '/' + u : u;
  }

  /* How long a native job may run before the UI gives up. A check touches
   * one small file; a file update downloads the bundle and unpacks it. The
   * limit stops a wedged download from leaving the button spinning forever. */
  var TIMEOUTS = { check: 2 * 60 * 1000, job: 10 * 60 * 1000 };

  /* Poll a native background job until it finishes, fails or runs too long. */
  function runJob(start, onProgress, timeoutMs) {
    return new Promise(function (resolve, reject) {
      var id;
      try { id = start(); } catch (e) { reject(e); return; }
      if (!id) { reject(new Error('This build cannot update itself')); return; }
      var began = Date.now();
      var limit = timeoutMs > 0 ? timeoutMs : TIMEOUTS.job;
      var timer = setInterval(function () {
        var st;
        try { st = JSON.parse(native().jobStatus(id)); }
        catch (e) { clearInterval(timer); reject(new Error('Lost track of the download')); return; }
        if (onProgress) onProgress(st.progress || 0, st.message || '');
        if (st.state === 'done') { clearInterval(timer); resolve(st.result); }
        else if (st.state === 'error') {
          clearInterval(timer);
          var msg = st.message || 'Download failed';
          if (/Failed to fetch|NetworkError|Unable to resolve/i.test(msg)) {
            msg = 'Could not reach ' + baseUrl() + ' — check the address and your connection.';
          }
          try { global.Logs && Logs.push('update: ' + msg); } catch (e) { }
          reject(new Error(msg));
        } else if (Date.now() - began > limit) {
          clearInterval(timer);
          var slow = 'The update took too long and was stopped. Check your connection and try again.';
          try { global.Logs && Logs.push('update: ' + slow); } catch (e2) { }
          reject(new Error(slow));
        }
      }, 250);
    });
  }

  /* The version file is a small untrusted document: read the fields it has,
   * keep only sane values, and refuse one that offers neither an app code nor
   * a file revision. An unknown extra field is ignored. */
  function cleanRemote(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      throw new Error('The server did not answer with a version file');
    }
    var code = Number(raw.apkCode);
    var files = Number(raw.files);
    var out = {
      apk: raw.apk == null ? '' : String(raw.apk).slice(0, 40),
      apkCode: isFinite(code) && code > 0 ? Math.floor(code) : 0,
      webRev: raw.webRev == null ? '' : String(raw.webRev).slice(0, 80),
      apkUrl: raw.apkUrl == null ? '' : String(raw.apkUrl).trim().slice(0, 500),
      updated: raw.updated == null ? '' : String(raw.updated),
      note: raw.note == null ? '' : String(raw.note).trim().slice(0, 500)
    };
    if (isFinite(files) && files > 0) out.files = Math.floor(files);
    if (!out.apkCode && !out.webRev) {
      throw new Error('The server did not answer with a version file');
    }
    return out;
  }

  /* Read a version file. Builds before 1.4.8 mangled every double quote on
   * the way out of the Android bridge, so a perfectly good answer arrived as
   * {'apk': '1.4.7'} - valid-looking, but not JSON. Try the strict read
   * first, and only if that fails attempt to put the quotes back. */
  function parseVersionFile(body) {
    try { return JSON.parse(body); }
    catch (e) { /* carry on to the repair below */ }
    var repaired = String(body).replace(/'/g, '"');
    try {
      var obj = JSON.parse(repaired);
      if (obj && typeof obj === 'object' &&
          ('apkCode' in obj || 'webRev' in obj || 'apk' in obj)) return obj;
    } catch (e2) { /* not repairable */ }
    throw new Error('The server did not answer with a version file');
  }

  var Updates = {
    DEFAULT_URL: DEFAULT_URL,

    supported: function () { return can(); },

    info: info,

    TIMEOUTS: TIMEOUTS,

    baseUrl: baseUrl,
    apkUrl: apkUrl,

  /** Ask the server what is current, and work out what that means for us. */
    check: function (onProgress) {
      if (!can()) return Promise.reject(new Error('Self-update needs the newest APK. Install it once, then this screen handles the rest.'));
      var base = baseUrl();
      if (!base) return Promise.reject(new Error('No update address is set.'));
      return runJob(function () { return native().checkUpdate(base + '/version.json'); }, onProgress, TIMEOUTS.check)
        .then(function (body) {
          var remote = cleanRemote(parseVersionFile(body));
          var local = info();
          remember(remote);
          var out = { remote: remote, local: local };
          out.newApk = (remote.apkCode || 0) > (local.apkCode || 0);
          out.newWeb = String(remote.webRev || '') !== String(local.rev || '') ||
            (!local.overlay && !!remote.webRev);
          if (!out.newApk && !out.newWeb) out.upToDate = true;
          return out;
        });
    },

    /** Swap in the new web bundle. Resolves with the revision applied. */
    applyWeb: function (rev, onProgress) {
      if (!can()) return Promise.reject(new Error('Self-update needs the newest APK.'));
      var base = baseUrl();
      try { localStorage.setItem('hs.pendingRev', String(rev)); } catch (e) { }
      return runJob(function () { return native().applyWebUpdate(base + '/web.zip', String(rev)); }, onProgress);
    },

    /** Install a newer APK of the app. The download goes through Android and then
     *  Android's own install screen opens — the app never installs anything quietly. */
    installApk: function () {
      if (!can()) throw new Error('Self-update needs the newest APK.');
      var url = apkUrl();
      if (!url) throw new Error('The update file does not name a valid APK address.');
      /* The wrapper answers 'settings' when it had to open the allow-installs
       * screen, or 'started' when the download began. Older builds return
       * nothing and still start the download, so undefined reads as started. */
      var state = native().installApk(url);
      return state == null ? 'started' : String(state);
    },

    /** Apply an update from a zip already on the phone — downloaded in a browser,
     *  sent over chat, copied from a computer. Needs no network at all, which is
     *  what makes it work when the update address is unreachable. */
    applyFile: function (onProgress) {
      if (!can()) return Promise.reject(new Error('Self-update needs the newest APK.'));
      return runJob(function () { return native().pickUpdateZip(); }, onProgress)
        .then(function (rev) {
          try { localStorage.setItem('hs.pendingRev', String(rev)); } catch (e) { }
          return rev;
        });
    },

    /** Fallback for when that route is blocked: let the browser deal with it. */
    openDownload: function () {
      if (!can()) throw new Error('Self-update needs the newest APK.');
      native().openDownload(apkUrl() || baseUrl() + '/');
    },

    reset: function () {
      if (!can()) throw new Error('Self-update needs the newest APK.');
      native().clearWebUpdate();
      try { localStorage.removeItem('hs.pendingRev'); localStorage.removeItem('hs.blockedRev'); localStorage.removeItem('hs.remote'); } catch (e) { }
      lastRemote = null;
    },

    /** Reload past the offline cache: after an update the service worker would
     *  otherwise serve the files it cached before, and nothing would change. */
    reloadFresh: function () {
      var done = function () { try { location.reload(); } catch (e) { } };
      try {
        if (!navigator.serviceWorker) return done();
        navigator.serviceWorker.getRegistrations().then(function (regs) {
          return Promise.all(regs.map(function (r) { return r.unregister(); }));
        }).then(function () {
          if (!global.caches || !caches.keys) return null;
          return caches.keys().then(function (keys) {
            return Promise.all(keys.map(function (k) { return caches.delete(k); }));
          });
        }).then(done, done);
      } catch (e) { done(); }
    },

    /** Forget the address and go back to the one this build shipped with. */
    saveUrl: function (url) {
      return global.Store.saveSettings({ updateUrl: (url || '').trim() });
    }
  };

  /* ---------- boot: tell the wrapper whether the last update survived ----------
   * The wrapper undoes an update that was applied but never booted. If we get
   * here at all, it booted, so call off the watchdog — and notice when it did
   * roll us back, so the same revision is not offered again blindly. */
  (function () {
    if (!can()) return;
    try {
      var pending = localStorage.getItem('hs.pendingRev');
      var blocked = localStorage.getItem('hs.blockedRev');
      var i = info();
      if (pending && !i.overlay) {
        localStorage.setItem('hs.blockedRev', pending);
        localStorage.removeItem('hs.pendingRev');
      } else if (i.overlay) {
        localStorage.removeItem('hs.pendingRev');
        if (blocked && blocked !== i.rev) localStorage.removeItem('hs.blockedRev');
      }
      native().confirmUpdate();

      /* A fresh install or upgrade: the APK's version code just went up. The
         user was told "after the install, the new files apply themselves" —
         so do it. A Check was done right before the install (that is how the
         install was offered), and its answer is remembered in hs.remote. */
      var seen = parseInt(localStorage.getItem('hs.lastApkCode') || '0', 10);
      var cur = i.apkCode || 0;
      if (cur > seen) {
        /* Claim it first: a failed auto-apply must not retry on every boot. */
        localStorage.setItem('hs.lastApkCode', String(cur));
        var r = cachedRemote();
        /* Only trust a check that is close to the install (minutes). A week-old
           remembered remote would apply files OLDER than the new APK ships. */
        var ageOk = false;
        if (r && r.updated) {
          var t = Date.parse(r.updated);
          ageOk = !isNaN(t) && (Date.now() - t) < 48 * 3600 * 1000;
        }
        if (r && r.webRev && ageOk && (!i.overlay || String(i.rev) !== String(r.webRev))) {
          var toast = global.UI && global.UI.toast;
          if (toast) toast('Applying the new files…', 3000);
          runJob(function () { return native().applyWebUpdate(baseUrl() + '/web.zip', String(r.webRev)); })
            .then(function () {
              try { localStorage.setItem('hs.pendingRev', String(r.webRev)); } catch (e) { }
              setTimeout(function () { Updates.reloadFresh(); }, 400);
            })
            .catch(function (e) {
              console.error('auto web apply failed:', e);
              try { global.Logs && Logs.push('auto web apply failed: ' + (e && e.message || e)); } catch (err) { }
              if (toast) toast('New files will need to be applied from Settings.', 5000);
            });
        }
      } else if (!localStorage.getItem('hs.lastApkCode')) {
        localStorage.setItem('hs.lastApkCode', String(cur));
      }
    } catch (e) { }
  })();

  global.Updates = Updates;
})(window);
