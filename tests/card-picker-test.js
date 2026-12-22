#!/usr/bin/env node
/* v1.48.55 — the in-app card picker window.

   The system file dialog on some Android WebView builds ignores `multiple`
   even on an attached input, so "Import multiple card files" ships its own
   window: the native bridge lists shared storage, the page renders a checkable
   folder list, and Import hands the checked files back to the usual per-card
   prompt. This suite loads the REAL ui.js and views.js against a stub DOM and
   a stub HSAndroid and drives the window the way a finger would.

   Pinned here:

   1. the window lists the storage root — folders first, then files, with a
      breadcrumb and a count
   2. tapping a folder navigates into it; the breadcrumb and Up follow
   3. tapping a file checks it; Select all / Clear work; the Import label and
      the count stay in step
   4. Import resolves the checked files as real File objects, in check order
   5. Cancel resolves null
   6. Import with nothing checked toasts and stays open
   7. Import with a non-card file toasts and stays open; checking a card too
      then Import resolves the card
   8. a folder the phone refuses to read toasts and keeps the window usable
   9. a failed file read toasts and resolves null
  10. with no native bridge the window falls back to the system picker inside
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
  root: '/storage/emulated/0',
  dirs: {
    '': [
      { name: 'Download', dir: true, path: '/storage/emulated/0/Download' },
      { name: 'Documents', dir: true, path: '/storage/emulated/0/Documents' },
      { name: 'Broken', dir: true, path: '/storage/emulated/0/Broken' },
      { name: 'notes.txt', path: '/storage/emulated/0/notes.txt', size: 12 }
    ],
    '/storage/emulated/0/Download': [
      { name: 'card-wren.json', path: '/storage/emulated/0/Download/card-wren.json', size: 2048 },
      { name: 'avatar.png', path: '/storage/emulated/0/Download/avatar.png', size: 51200 },
      { name: 'readme.md', path: '/storage/emulated/0/Download/readme.md', size: 300 }
    ]
  }
};

var listCalls = [];
var readCalls = [];
var jobs = {}, nextJob = 1;
var HSAndroid = {
  listFiles: function (p) {
    var id = nextJob++;
    listCalls.push(p || '');
    var key = (p || '').replace(/\/+$/, '');
    if (key === FS.root) key = '';
    var list = FS.dirs[key];
    if (!list) {
      jobs[id] = { state: 'error', message: 'This phone will not let the app read that folder' };
    } else {
      jobs[id] = {
        state: 'done',
        result: JSON.stringify({
          root: FS.root, path: key || FS.root,
          truncated: false, entries: list
        })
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
function rows() {
  /* the list is the last child of the body; rows are its children */
  var list = bodyEl.children[bodyEl.children.length - 1];
  return list.children.filter(function (c) { return /picker-row/.test(c.className); });
}
function rowName(r) { return r.children[1].textContent; }
function rowCheck(r) { return r.children[0]; }
function bar() { return bodyEl.children[0]; }
function crumbSegs() {
  return bar().children[0].children.filter(function (c) { return /picker-crumb-seg/.test(c.className); })
    .map(function (c) { return c.textContent; });
}
function clickRow(name) {
  var r = rows().filter(function (x) { return rowName(x) === name; })[0];
  if (!r) throw new Error('no row named ' + name + ' — have ' + rows().map(rowName).join(', '));
  r.onclick();
}
function importBtn() { return actEl.children[0]; }
function cancelBtn() { return actEl.children[1]; }
function toastText() { return toastEl.textContent || ''; }

async function main() {

console.log('\n1 — the window lists the storage root');

var p = V.cardPicker();
await tick();
same('the first listing asked for the root', listCalls, ['']);
same('folders come first, then files', rows().map(rowName), ['Download', 'Documents', 'Broken', 'notes.txt']);
same('the breadcrumb shows the storage root', crumbSegs(), ['Storage']);
ok('the folder rows are marked as folders',
  /is-dir/.test(rows()[0].className) && !/is-dir/.test(rows()[3].className), rows()[0].className);
ok('the count starts at zero', /0 checked/.test(bar().children[3].textContent), bar().children[3].textContent);
ok('the Import label counts zero', importBtn().textContent === 'Import 0 files', importBtn().textContent);

console.log('\n2 — tapping a folder navigates into it');

clickRow('Download');
await tick();
same('the next listing asked for that folder', listCalls, ['', '/storage/emulated/0/Download']);
same('the folder contents are listed', rows().map(rowName), ['card-wren.json', 'avatar.png', 'readme.md']);
same('the breadcrumb follows the path', crumbSegs(), ['Storage', 'Download']);

console.log('\n3 — tapping files checks them; Select all and the label follow');

clickRow('card-wren.json');
clickRow('avatar.png');
await tick();
same('both files show a check', [rowCheck(rows()[0]).textContent, rowCheck(rows()[1]).textContent], ['✓', '✓']);
ok('the checked circle is styled on', /picker-check on/.test(rowCheck(rows()[0]).className), rowCheck(rows()[0]).className);
ok('the count is two', /2 checked/.test(bar().children[3].textContent), bar().children[3].textContent);
same('and the Import label counts two', importBtn().textContent, 'Import 2 files');

console.log('\n4 — Import resolves the checked files, in check order');

importBtn().onclick();
var files = await p;
ok('the promise resolved with two files', files && files.length === 2, JSON.stringify(files && files.map(function (f) { return f.name; })));
same('in the order they were checked', files.map(function (f) { return f.name; }), ['card-wren.json', 'avatar.png']);
same('both were read through the bridge', readCalls,
  ['/storage/emulated/0/Download/card-wren.json', '/storage/emulated/0/Download/avatar.png']);
ok('and they are real File objects', files[0] instanceof sbV.File, files[0].constructor && files[0].constructor.name);

console.log('\n5 — Cancel resolves null');

p = V.cardPicker();
await tick();
clickRow('Download');
await tick();
clickRow('card-wren.json');
await tick();
cancelBtn().onclick();
same('cancel resolves null', await p, null);

console.log('\n6 — Import with nothing checked toasts and stays open');

p = V.cardPicker();
await tick();
importBtn().onclick();
await tick();
ok('the toast asks for a selection', /Select at least one card file/.test(toastText()), toastText());
ok('the window is still open (no resolution yet)', actEl.children.length === 2, 'the actions disappeared');
cancelBtn().onclick();
same('and Cancel still closes it', await p, null);

console.log('\n7 — a non-card file is refused; a card checked too imports');

p = V.cardPicker();
await tick();
clickRow('Download');
await tick();
clickRow('readme.md');
await tick();
importBtn().onclick();
await tick();
ok('the toast names the non-card file', /Only \.json and \.png character cards/.test(toastText()), toastText());
ok('the window stays open', actEl.children.length === 2, 'the actions disappeared');
clickRow('card-wren.json');
await tick();
same('the label now counts one card and one refusal apart', importBtn().textContent, 'Import 2 files');
clickRow('readme.md'); /* uncheck the offender */
await tick();
same('the label counts the card alone', importBtn().textContent, 'Import 1 file');
importBtn().onclick();
var files2 = await p;
same('Import then resolves the card', files2.map(function (f) { return f.name; }), ['card-wren.json']);

console.log('\n8 — a folder the phone refuses to read toasts and stays usable');

p = V.cardPicker();
await tick();
clickRow('Broken');
await tick();
ok('the refusal is toasted', /will not let the app read that folder/.test(toastText()), toastText());
ok('the window is still open', actEl.children.length === 2, 'the actions disappeared');
same('the breadcrumb followed the attempted path', crumbSegs(), ['Storage', 'Broken']);
cancelBtn().onclick();
await p;

console.log('\n9 — a failed file read toasts and resolves null');

readFail = true;
p = V.cardPicker();
await tick();
clickRow('Download');
await tick();
clickRow('card-wren.json');
await tick();
importBtn().onclick();
await tick();
ok('the read failure is toasted', /Import failed:/.test(toastText()), toastText());
same('and the picker resolves null', await p, null);
readFail = false;

console.log('\n10 — without a native bridge the window falls back to the system picker');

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

main().catch(function (e) {
  console.error('CRASH', e);
  process.exit(1);
});
