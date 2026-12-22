#!/usr/bin/env node
/* v1.48.56 — the in-app card picker window, over every drive and with a
   self-explaining storage-access gate.

   The system file dialog on some Android WebView builds ignores `multiple`
   outright, so "Import multiple card files" ships its own window: the native
   bridge lists the phone's storages, the page renders a checkable folder list,
   and Import hands the checked files back to the usual per-card prompt. This
   suite loads the REAL ui.js and views.js against a stub DOM and a stub
   HSAndroid and drives the window the way a finger would.

   Pinned here:

   1. the window opens on the drives (internal storage, SD card), not on a
      single hard-wired root, and lists nothing until one is tapped
   2. tapping a drive lists its root — folders first, breadcrumb follows
   3. cards on the SD card are reachable through its drive
   4. tapping files checks them; Select all / Clear and the Import label and
      count stay in step
   5. Import resolves the checked files as real File objects, in check order
   6. Cancel resolves null
   7. Import with nothing checked toasts and stays open
   8. Import with a non-card file toasts and stays open; a card checked too
      then Import resolves the card
   9. denied storage access shows the notice with Grant / Open settings, and
      Grant really re-lists once access lands
  10. a folder the phone refuses to read toasts and keeps the window usable
  11. a failed file read toasts and resolves null
  12. with no native bridge the window falls back to the system picker inside
      one action, with the add-more pause

     node /home/user/tests/card-picker-test.js
 */
'use strict';

var fs = require('fs');
var vm = require('vm');
var path = require('path');

var ROOT = path.join(__dirname, '..');
var JS = path.join(ROOT, 'horde-studio-mobile', 'js');
var pass = 0, fail = 0;
function ok(name, cond, detail) {
  if (cond) { pass++; console.log('  ok   ' + name); }
  else { fail++; console.log('  FAIL ' + name + (detail !== undefined ? '  -> ' + detail : '')); }
}
function same(name, got, want) {
  ok(name, JSON.stringify(got) === JSON.stringify(want), JSON.stringify(got) + ' != ' + JSON.stringify(want));
}
function tick(n) {
  n = n || 4;
  return new Promise(function (r) {
    var i = 0;
    (function step() { if (++i > n) return r(); setTimeout(step, 0); })();
  });
}

/* ---- fake storage the bridge serves ------------------------------------ */
var FS = {
  roots: [
    { name: 'Internal storage', path: '/storage/emulated/0' },
    { name: 'SD card', path: '/storage/0FCE-1234' }
  ],
  dirs: {
    '/storage/emulated/0': [
      { name: 'Download', dir: true, path: '/storage/emulated/0/Download' },
      { name: 'Documents', dir: true, path: '/storage/emulated/0/Documents' },
      { name: 'Broken', dir: true, path: '/storage/emulated/0/Broken' },
      { name: 'notes.txt', path: '/storage/emulated/0/notes.txt', size: 12 }
    ],
    '/storage/emulated/0/Download': [
      { name: 'card-wren.json', path: '/storage/emulated/0/Download/card-wren.json', size: 2048 },
      { name: 'avatar.png', path: '/storage/emulated/0/Download/avatar.png', size: 51200 },
      { name: 'readme.md', path: '/storage/emulated/0/Download/readme.md', size: 300 }
    ],
    '/storage/0FCE-1234': [
      { name: 'cards', dir: true, path: '/storage/0FCE-1234/cards' }
    ],
    '/storage/0FCE-1234/cards': [
      { name: 'sd-hero.json', path: '/storage/0FCE-1234/cards/sd-hero.json', size: 1024 }
    ]
  }
};

var listCalls = [];
var readCalls = [];
var settingsOpens = 0;
var accessQueue = [];          /* answers for requestStorageAccess, in order */
var jobs = {}, nextJob = 1;
var HSAndroid = {
  storageRoots: function () { return JSON.stringify(FS.roots); },
  listFiles: function (p) {
    var id = nextJob++;
    listCalls.push(p || '');
    var key = (p || '').replace(/\/+$/, '');
    var list = FS.dirs[key];
    if (!list) {
      jobs[id] = { state: 'error', message: 'This phone will not let the app read that folder' };
    } else {
      jobs[id] = {
        state: 'done',
        result: JSON.stringify({ root: FS.roots[0].path, path: key, truncated: false, entries: list })
      };
    }
    return id;
  },
  readFileBytes: function (p) {
    var id = nextJob++;
    readCalls.push(p);
    var name = String(p).split('/').pop();
    if (readFail) {
      jobs[id] = { state: 'error', message: 'That file is gone or was moved' };
    } else {
      jobs[id] = {
        state: 'done',
        result: JSON.stringify({ name: name, size: 11, base64: btoa('cardbytes') })
      };
    }
    return id;
  },
  requestStorageAccess: function () {
    var id = nextJob++;
    var granted = accessQueue.length ? accessQueue.shift() : true;
    jobs[id] = { state: 'done', result: JSON.stringify({ granted: granted }) };
    return id;
  },
  openAppSettings: function () { settingsOpens++; },
  jobStatus: function (id) {
    var j = jobs[id];
    if (!j) return JSON.stringify({ state: 'error', message: 'no such job' });
    if (j.state !== 'done') delete jobs[id];
    return JSON.stringify({ state: j.state, result: j.result, message: j.message || '' });
  }
};
var readFail = false;

/* ---- stub DOM ------------------------------------------------------------
   The poller in views.js uses setInterval; firing it immediately keeps the
   test deterministic without waiting 250 ms per listing. */
function fakeEl() {
  var e = {
    style: {}, children: [], hidden: false, textContent: '', className: '',
    onclick: null, attrs: {},
    classList: { add: function () {}, remove: function () {}, toggle: function () {}, contains: function () { return false; } },
    appendChild: function (c) { c.parentNode = e; e.children.push(c); },
    removeChild: function (c) {
      var i = e.children.indexOf(c);
      if (i >= 0) e.children.splice(i, 1);
      c.parentNode = null;
    },
    setAttribute: function (k, v) { e.attrs[k] = v; },
    getAttribute: function (k) { return e.attrs[k] == null ? null : e.attrs[k]; },
    addEventListener: function () {}, removeEventListener: function () {},
    focus: function () {}, remove: function () {}
  };
  Object.defineProperty(e, 'innerHTML', {
    get: function () { return e._html || ''; },
    set: function (v) { e._html = v; if (v === '') e.children.length = 0; }
  });
  return e;
}
var ids = {};
['toast', 'sheet-wrap', 'sheet-title', 'sheet-body', 'sheet-actions'].forEach(function (id) { ids[id] = fakeEl(); });

var sbV = {
  console: console, JSON: JSON, Math: Math, Date: Date, Promise: Promise, Object: Object,
  Array: Array, String: String, Number: Number, Boolean: Boolean, RegExp: RegExp, Error: Error,
  setTimeout: setTimeout, clearTimeout: clearTimeout, setImmediate: setImmediate,
  setInterval: function (fn) { fn(); return 1; }, clearInterval: function () {},
  isNaN: isNaN, parseFloat: parseFloat, parseInt: parseInt,
  Uint8Array: Uint8Array, DataView: DataView, TextEncoder: TextEncoder, TextDecoder: TextDecoder,
  atob: atob, btoa: btoa, File: File, Blob: Blob,
  HSAndroid: HSAndroid,
  localStorage: { getItem: function () { return null; }, setItem: function () {}, removeItem: function () {} },
  location: { hostname: 'localhost', origin: 'http://localhost', href: 'http://localhost/' },
  navigator: { userAgent: 'node' },
  fetch: function () { return Promise.reject(new Error('offline')); },
  document: {
    getElementById: function (id) { return ids[id] || null; },
    createElement: function () { return fakeEl(); },
    querySelector: function () { return null; },
    querySelectorAll: function () { return []; },
    addEventListener: function () {}
  }
};
sbV.window = sbV; sbV.global = sbV;
vm.runInNewContext(fs.readFileSync(path.join(JS, 'ui.js'), 'utf8'), sbV, { filename: 'ui.js' });
vm.runInNewContext(fs.readFileSync(path.join(JS, 'views.js'), 'utf8'), sbV, { filename: 'views.js' });
var V = sbV.Views;
var bodyEl = ids['sheet-body'];
var actEl = ids['sheet-actions'];
var toastEl = ids['toast'];

/* ---- DOM helpers -------------------------------------------------------- */
function listEl() { return bodyEl.children[bodyEl.children.length - 1]; }
function rows() {
  return listEl().children.filter(function (c) { return /picker-row/.test(c.className); });
}
function rowName(r) { return r.children[1].textContent; }
function rowCheck(r) { return r.children[0]; }
function bar() { return bodyEl.children[0]; }
function crumbSegs() {
  return bar().children[0].children.filter(function (c) { return /picker-crumb-seg/.test(c.className); })
    .map(function (c) { return c.textContent; });
}
function clickCrumb(label) {
  var b = bar().children[0].children.filter(function (c) {
    return /picker-crumb-seg/.test(c.className) && c.textContent === label;
  })[0];
  if (!b) throw new Error('no breadcrumb segment ' + label + ' — have ' + crumbSegs().join(', '));
  b.onclick();
}
function clickRow(name) {
  var r = rows().filter(function (x) { return rowName(x) === name; })[0];
  if (!r) throw new Error('no row named ' + name + ' — have ' + rows().map(rowName).join(', '));
  r.onclick();
}
function importBtn() { return actEl.children[0]; }
function cancelBtn() { return actEl.children[1]; }
function toastText() { return toastEl.textContent || ''; }
function noticeEl() {
  return bodyEl.children.filter(function (c) { return /picker-notice/.test(c.className); })[0];
}
function buttonByClass(re) {
  return bodyEl.children.filter(function (c) { return re.test(c.className); })[0];
}
/* drive the window from open to inside Internal storage → Download. Takes the
   picker promise so callers keep ownership of it — awaiting the promise itself
   would wait for Import/Cancel and never return. */
async function openInDownload(p) {
  await tick();
  clickRow('Internal storage');
  await tick();
  clickRow('Download');
  await tick();
}

async function main() {

console.log('\n1 — the window opens on the drives, and lists nothing yet');

var p = V.cardPicker();
await tick();
same('no folder was listed before a drive is tapped', listCalls, []);
same('both drives are shown', rows().map(rowName), ['Internal storage', 'SD card']);
same('the breadcrumb shows just the storage root', crumbSegs(), ['Storage']);
ok('the drive rows are marked as folders',
  /is-dir/.test(rows()[0].className), rows()[0].className);
ok('the Import label counts zero', importBtn().textContent === 'Import 0 files', importBtn().textContent);

console.log('\n2 — tapping a drive lists its root');

clickRow('Internal storage');
await tick();
same('the listing asked for that drive', listCalls, ['/storage/emulated/0']);
same('folders come first, then files', rows().map(rowName), ['Download', 'Documents', 'Broken', 'notes.txt']);
same('the breadcrumb names the drive', crumbSegs(), ['Storage', 'Internal storage']);

console.log('\n3 — cards on the SD card are reachable through its drive');

clickCrumb('Storage'); /* back to the drives level */
await tick();
clickRow('SD card');
await tick();
same('the SD card was listed', listCalls[listCalls.length - 1], '/storage/0FCE-1234');
same('its folders are shown', rows().map(rowName), ['cards']);
clickRow('cards');
await tick();
same('the card on the SD card is listed', rows().map(rowName), ['sd-hero.json']);
same('and the breadcrumb follows the SD path', crumbSegs(), ['Storage', 'SD card', 'cards']);

console.log('\n4 — tapping files checks them; Select all and the label follow');

p = V.cardPicker();
await openInDownload(p);
clickRow('card-wren.json');
clickRow('avatar.png');
await tick();
same('both files show a check', [rowCheck(rows()[0]).textContent, rowCheck(rows()[1]).textContent], ['✓', '✓']);
ok('the checked circle is styled on', /picker-check on/.test(rowCheck(rows()[0]).className), rowCheck(rows()[0]).className);
ok('the count is two', /2 checked/.test(bar().children[3].textContent), bar().children[3].textContent);
same('and the Import label counts two', importBtn().textContent, 'Import 2 files');

console.log('\n5 — Import resolves the checked files, in check order');

importBtn().onclick();
var files = await p;
ok('the promise resolved with two files', files && files.length === 2, JSON.stringify(files && files.map(function (f) { return f.name; })));
same('in the order they were checked', files.map(function (f) { return f.name; }), ['card-wren.json', 'avatar.png']);
same('both were read through the bridge', readCalls,
  ['/storage/emulated/0/Download/card-wren.json', '/storage/emulated/0/Download/avatar.png']);
ok('and they are real File objects', files[0] instanceof sbV.File, files[0].constructor && files[0].constructor.name);

console.log('\n6 — Cancel resolves null');

p = V.cardPicker();
await openInDownload(p);
clickRow('card-wren.json');
await tick();
cancelBtn().onclick();
same('cancel resolves null', await p, null);

console.log('\n7 — Import with nothing checked toasts and stays open');

p = V.cardPicker();
await openInDownload(p);
importBtn().onclick();
await tick();
ok('the toast asks for a selection', /Select at least one card file/.test(toastText()), toastText());
ok('the window is still open (no resolution yet)', actEl.children.length === 2, 'the actions disappeared');
cancelBtn().onclick();
same('and Cancel still closes it', await p, null);

console.log('\n8 — a non-card file is refused; a card checked too imports');

p = V.cardPicker();
await openInDownload(p);
clickRow('readme.md');
await tick();
importBtn().onclick();
await tick();
ok('the toast names the non-card file', /Only \.json and \.png character cards/.test(toastText()), toastText());
ok('the window stays open', actEl.children.length === 2, 'the actions disappeared');
clickRow('card-wren.json');
await tick();
same('the label counts both checked', importBtn().textContent, 'Import 2 files');
clickRow('readme.md'); /* uncheck the offender */
await tick();
same('the label counts the card alone', importBtn().textContent, 'Import 1 file');
importBtn().onclick();
var files2 = await p;
same('Import then resolves the card', files2.map(function (f) { return f.name; }), ['card-wren.json']);

console.log('\n9 — denied storage access explains itself and can be fixed from the window');

accessQueue = [false]; /* the phone says no */
p = V.cardPicker();
await tick();
ok('the window shows the notice instead of an empty list',
  noticeEl() && /has not given the app access/.test(noticeEl().textContent), 'no notice row');
var grant = buttonByClass(/^picker-grant$/);
var settings = buttonByClass(/picker-grant-alt/);
ok('it offers Grant storage access', !!grant, 'missing grant button');
ok('and Open system settings', !!settings, 'missing settings button');
settings.onclick();
same('Open settings reaches the bridge', settingsOpens, 1);
accessQueue = [true]; /* the user grants this time */
grant.onclick();
await tick();
same('Grant really re-lists: the drives are back', rows().map(rowName), ['Internal storage', 'SD card']);
ok('and the notice is gone', !noticeEl(), 'the notice is still shown');
cancelBtn().onclick();
await p;
accessQueue = [];

console.log('\n10 — a folder the phone refuses to read toasts and stays usable');

p = V.cardPicker();
await tick();
clickRow('Internal storage');
await tick();
clickRow('Broken');
await tick();
ok('the refusal is toasted', /will not let the app read that folder/.test(toastText()), toastText());
ok('the window is still open', actEl.children.length === 2, 'the actions disappeared');
same('the breadcrumb followed the attempted path', crumbSegs(), ['Storage', 'Internal storage', 'Broken']);
cancelBtn().onclick();
await p;

console.log('\n11 — a failed file read toasts and resolves null');

readFail = true;
p = V.cardPicker();
await openInDownload(p);
clickRow('card-wren.json');
await tick();
importBtn().onclick();
await tick();
ok('the read failure is toasted', /Import failed:/.test(toastText()), toastText());
same('and the picker resolves null', await p, null);
readFail = false;

console.log('\n12 — without a native bridge the window falls back to the system picker');

var savedList = HSAndroid.listFiles;
HSAndroid.listFiles = undefined;
var pickCalls = 0;
var pickBatches = [[{ name: 'x.json' }], [{ name: 'y.json' }]];
var realPick = V.pickFile;
V.pickFile = function (accept, multiple) {
  pickCalls++;
  return Promise.resolve(pickBatches.shift() || []);
};
p = V.cardPicker();
await tick();
same('the system picker was used', pickCalls, 1);
/* the add-more pause asks to continue the same action */
await tick();
var pauseTitle = ids['sheet-title'].innerHTML;
ok('the pause sheet is the add-more one', /Import more card files\?/.test(pauseTitle), pauseTitle);
same('its actions are Done and Add another file', actEl.children.map(function (b) { return b.textContent; }),
  ['Done', 'Add another file']);
actEl.children[1].onclick(); /* Add another file */
await tick();
same('the system picker was used again', pickCalls, 2);
await tick();
actEl.children[0].onclick(); /* Done */
var files3 = await p;
same('the whole run resolves the picked files', files3.map(function (f) { return f.name; }), ['x.json', 'y.json']);
V.pickFile = realPick;
HSAndroid.listFiles = savedList;

console.log('\n' + (fail ? 'FAILED — ' + pass + ' passed, ' + fail + ' failed' : 'ok — ' + pass + ' passed, 0 failed'));
process.exit(fail ? 1 : 0);
}

/* a promise that never settles would let the process exit 0 mid-run with no
   summary — convert that into a loud failure instead of a silent pass */
var runDone = false;
setTimeout(function () {
  if (!runDone) {
    console.error('CRASH — the run stopped mid-section: a promise never settled');
    process.exit(1);
  }
}, 8000);

main().catch(function (e) {
  console.error('CRASH', e);
  process.exit(1);
}).then(function () { runDone = true; });
