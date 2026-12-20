#!/usr/bin/env node
/* v1.48.52 — import several card files in one picker.

   The queue shows the usual one-card prompt for each picked file, in the order
   picked, so the player accepts them one by one without running "Import
   character card" per file. Pinned here:

   1. the picker is asked for a MULTIPLE selection
   2. two files produce the same per-card prompt the single import shows, in
      order, each labeled with its place in the batch
   3. accepting each imports it; the batch navigates once at the end and
      reports the count
   4. cancelling a card stops the batch — the rest is not read, nothing is
      written, and the stop is reported
   5. a picked file that itself holds several cards keeps the existing bulk
      path, and the queue continues to the next file
   6. one file behaves like the ordinary import
   7. a file that cannot be read fails the batch with the usual error, without
      touching the files after it

   Synthetic cards only — no real card content, per the repo rule.

     node /home/user/tests/card-batch-import-test.js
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

var uidN = 0;
var sheets = [], puts = [], pickArgs = [], lastToast = null, goCalls = [];
var sb = {
  console: console, JSON: JSON, Math: Math, Date: Date, Promise: Promise, Object: Object,
  Array: Array, String: String, Number: Number, Boolean: Boolean, RegExp: RegExp, Error: Error,
  setTimeout: setTimeout, clearTimeout: clearTimeout, setInterval: setInterval, clearInterval: clearInterval,
  isNaN: isNaN, parseFloat: parseFloat, parseInt: parseInt,
  Uint8Array: Uint8Array, DataView: DataView, TextEncoder: TextEncoder, TextDecoder: TextDecoder,
  atob: atob, btoa: btoa, AbortController: AbortController,
  localStorage: { getItem: function () { return null; }, setItem: function () {}, removeItem: function () {} },
  location: { hostname: 'localhost', origin: 'http://localhost', href: 'http://localhost/' },
  navigator: { userAgent: 'node' },
  fetch: function () { return Promise.reject(new Error('offline')); },
  IDB: { getAll: function () { return Promise.resolve([]); }, put: function () { return Promise.resolve(); }, del: function () { return Promise.resolve(); } },
  UI: {
    uid: function (p) { return p + (++uidN); },
    esc: function (v) { return String(v == null ? '' : v); },
    icon: function () { return ''; },
    toast: function (m) { lastToast = m; },
    download: function () {},
    /* every sheet call is recorded, in order; the test sets the action chosen.
       'go' resolves with what the Import action's onClick returns (what the real
       sheet does); null resolves with null, the cancel; 'more' resolves with
       'more', the Add-another-file choice. __sheetValues gives a sequence when
       the test needs different choices for different sheets. */
    sheet: function (o) {
      sheets.push(o);
      var seq = sb.UI.__sheetValues;
      var v = (seq && seq.length) ? seq.shift() : sb.UI.__sheetValue;
      if (v === null || v === undefined) return Promise.resolve(null);
      if (v !== 'go') return Promise.resolve(v);
      var imp = (o.actions || []).filter(function (a) { return a.label === 'Import'; })[0];
      return Promise.resolve(imp && imp.onClick ? imp.onClick() : v);
    },
    confirm: function () { return Promise.resolve(true); },
    input: function () { return Promise.resolve(null); },
    md: function (v) { return String(v || ''); }
  },
  Views: {
    pickFile: function (accept, multiple) {
      pickArgs.push({ accept: accept, multiple: multiple });
      /* __fileBatches models successive picker dialogs: each call shifts the
         next batch, falling back to a single __files selection. */
      var batches = sb.Views.__fileBatches;
      var f = (batches && batches.length) ? batches.shift() : sb.Views.__files;
      return Promise.resolve(f);
    },
    normalizeDataUrl: function (v) { return Promise.resolve(v); },
    normalizeCardImages: function (v) { return Promise.resolve(v); },
    appendMessage: function () { return { classList: { add: function () {} } }; },
    thread: function () {}, stateStrip: function () {},
    settings: function () {}, personas: function () {}, characters: function () {},
    chats: function () {}, life: function () {}, feed: function () {}, SETTINGS_SECTIONS: {}
  },
  VH: { status: function () { return { text: '' }; }, ensure: function () {}, latenessNote: function () { return null; },
    defaults: function () { return { enabled: false }; } },
  document: {
    querySelector: function () { return null; }, querySelectorAll: function () { return []; },
    addEventListener: function () {}
  },
  scrollTo: function () {}, addEventListener: function () {}
};
sb.window = sb; sb.global = sb;
vm.runInNewContext(fs.readFileSync(path.join(JS, 'api.js'), 'utf8'), sb, { filename: 'api.js' });
vm.runInNewContext(fs.readFileSync(path.join(JS, 'store.js'), 'utf8'), sb, { filename: 'store.js' });
vm.runInNewContext(fs.readFileSync(path.join(JS, 'app.js'), 'utf8'), sb, { filename: 'app.js' });
var Store = sb.Store, App = sb.App, API = sb.API;

/* capture what putCharacter receives, without touching the real store */
Store.putCharacter = function (c) { puts.push(c); return Promise.resolve(); };
App.go = function (s) { goCalls.push(s); };

function v2(over) {
  var data = Object.assign({
    name: 'Wren', description: 'Quiet, careful.', personality: 'Dry humour.',
    scenario: 'A late train.', first_mes: 'You made it.',
    mes_example: '<START>\n{{user}}: Hi\n{{char}}: Hello',
    post_history_instructions: 'Stay brief.'
  }, over || {});
  return { spec: 'chara_card_v2', spec_version: '2.0', name: data.name, data: data };
}

function reset() {
  sheets = []; puts = []; pickArgs = []; lastToast = null; goCalls = [];
  sb.UI.__sheetValue = 'go';
  sb.UI.__sheetValues = null;
  sb.Views.__files = [];
  sb.Views.__fileBatches = null;
}

async function main() {

console.log('\n1 — the picker is asked for a multiple selection');

reset();
sb.Views.__files = [{ name: 'a.json' }];
await App.importCards();
same('pickFile was called once', pickArgs.length, 1);
ok('and with the card accept filter', /json/.test(pickArgs[0].accept), pickArgs[0].accept);
ok('and the multiple flag set', pickArgs[0].multiple === true, String(pickArgs[0].multiple));

console.log('\n2 — two files show the usual per-card prompt, in order, one batch label each');

reset();
sb.Views.__files = [{ name: 'one.json' }, { name: 'two.json' }];
var reads = [];
Store.readCardsFile = function (f) { reads.push(f.name); return Promise.resolve([v2({ name: 'Card ' + f.name })]); };
await App.importCards();
same('both files were read, in the order picked', reads, ['one.json', 'two.json']);
var importSheets = sheets.filter(function (s) { return /^Import "/.test(s.title); });
same('one import prompt per file', importSheets.length, 2);
ok('the first prompt is the usual Import sheet',
  /^Import "Card one.json"$/.test(sheets[0].title), sheets[0].title);
ok('the second prompt is the same shape for its file',
  /^Import "Card two.json"$/.test(sheets[1].title), sheets[1].title);
ok('the first prompt is labeled card 1 of 2', /card <b>1<\/b> of <b>2<\/b>/.test(sheets[0].body), sheets[0].body.slice(0, 120));
ok('the second prompt is labeled card 2 of 2', /card <b>2<\/b> of <b>2<\/b>/.test(sheets[1].body), sheets[1].body.slice(0, 120));
ok('the batch prompt says what cancel does', /Cancel stops the batch/.test(sheets[0].body), 'the cancel semantics are unstated');
ok('the prompt still shows the persona snippet the single import shows',
  /Quiet, careful\./.test(sheets[0].body), 'the persona preview is missing');
ok('the prompt still says whether a lorebook came along',
  /No lorebook embedded in this card/.test(sheets[0].body), 'the lorebook line is missing');
var actions0 = sheets[0].actions.map(function (a) { return a.label; });
same('the actions are the usual Cancel and Import', actions0, ['Cancel', 'Import']);
ok('the run ends at the add-more pause, not a hard stop',
  sheets.some(function (s) { return /^Import more card files\?$/.test(s.title); }),
  'no pause sheet after the queue drained');

console.log('\n3 — accepting each imports it; the batch navigates once and reports the count');

same('both cards were written', puts.map(function (c) { return c.name; }), ['Card one.json', 'Card two.json']);
same('the characters screen is opened once, at the end', goCalls, ['characters']);
ok('the summary toast counts the batch', /Imported 2 cards from 2 files/.test(lastToast || ''), lastToast);

console.log('\n4 — cancelling a card pauses the batch, reported, with nothing written');

reset();
sb.Views.__files = [{ name: 'one.json' }, { name: 'two.json' }];
reads = [];
Store.readCardsFile = function (f) { reads.push(f.name); return Promise.resolve([v2({ name: 'Card ' + f.name })]); };
sb.UI.__sheetValue = null; /* the player cancels the first prompt */
await App.importCards();
same('only the first file was read', reads, ['one.json']);
same('nothing was written', puts, []);
ok('the pause is reported', /Skipped this card/.test(lastToast || ''), lastToast);
ok('and the run pauses at the add-more sheet instead of dying',
  sheets.some(function (s) { return /^Import more card files\?$/.test(s.title); }), 'the run ended hard');
same('and nothing was imported away', goCalls, []);

console.log('\n5 — a file holding several cards keeps the bulk path and the queue continues');

reset();
sb.Views.__files = [{ name: 'bulk.json' }, { name: 'single.json' }];
reads = [];
var bulkCalls = [];
Store.readCardsFile = function (f) {
  reads.push(f.name);
  if (f.name === 'bulk.json') return Promise.resolve([v2({ name: 'Bulk A' }), v2({ name: 'Bulk B' })]);
  return Promise.resolve([v2({ name: 'Single' })]);
};
App.importMany = function (cards) { bulkCalls.push(cards.map(function (c) { return c.name; })); return Promise.resolve(); };
await App.importCards();
same('the bulk file went to the bulk path', bulkCalls, [['Bulk A', 'Bulk B']]);
same('both files were still processed', reads, ['bulk.json', 'single.json']);
ok('the second file still gets the per-card prompt',
  /^Import "Single"$/.test(sheets[0].title) && /card <b>2<\/b> of <b>2<\/b>/.test(sheets[0].body), sheets[0].title);
ok('the bulk names count into the summary', /Imported 3 cards from 2 files/.test(lastToast || ''), lastToast);

console.log('\n6 — one file via the batch path behaves like the ordinary import');

reset();
sb.Views.__files = [{ name: 'solo.json' }];
Store.readCardsFile = function () { return Promise.resolve([v2({ name: 'Solo' })]); };
await App.importCards();
same('one import prompt', sheets.filter(function (s) { return /^Import "/.test(s.title); }).length, 1);
ok('labeled card 1 of 1', /card <b>1<\/b> of <b>1<\/b>/.test(sheets[0].body), sheets[0].body.slice(0, 120));
same('the card was written', puts.map(function (c) { return c.name; }), ['Solo']);
ok('and the run navigates once, as usual', goCalls.length === 1 && goCalls[0] === 'characters', JSON.stringify(goCalls));

console.log('\n7 — a file that cannot be read fails the batch without touching the rest');

reset();
sb.Views.__files = [{ name: 'bad.json' }, { name: 'good.json' }];
reads = [];
Store.readCardsFile = function (f) {
  reads.push(f.name);
  if (f.name === 'bad.json') return Promise.reject(new Error('That file is not a character card'));
  return Promise.resolve([v2({ name: 'Good' })]);
};
await App.importCards();
same('only the bad file was attempted', reads, ['bad.json']);
same('nothing was written', puts, []);
ok('the usual failure toast is shown', /Import failed: That file is not a character card/.test(lastToast || ''), lastToast);

console.log('\n8 — the real pickFile honors multiple (the WebView fix)');

/* views.js is loaded here against a stub DOM, because the WebView picker bug
   was in pickFile itself: the input must be attached to the document and carry
   `multiple` as a content attribute for the system picker to allow a multi
   selection. These are the two properties that fix it, pinned directly. */
var sbV = {
  console: console, JSON: JSON, Math: Math, Date: Date, Promise: Promise, Object: Object,
  Array: Array, String: String, Number: Number, Boolean: Boolean, RegExp: RegExp, Error: Error,
  setTimeout: setTimeout, clearTimeout: clearTimeout, isNaN: isNaN, parseFloat: parseFloat, parseInt: parseInt,
  Uint8Array: Uint8Array, DataView: DataView, TextEncoder: TextEncoder, TextDecoder: TextDecoder,
  atob: atob, btoa: btoa,
  localStorage: { getItem: function () { return null; }, setItem: function () {}, removeItem: function () {} },
  location: { hostname: 'localhost', origin: 'http://localhost', href: 'http://localhost/' },
  navigator: { userAgent: 'node' },
  fetch: function () { return Promise.reject(new Error('offline')); },
  UI: { esc: function (v) { return String(v == null ? '' : v); }, md: function (v) { return String(v || ''); }, icon: function () { return ''; } },
  document: {
    querySelector: function () { return null; }, querySelectorAll: function () { return []; },
    addEventListener: function () {}
  }
};
var vBody = {
  children: [],
  appendChild: function (el) { el.parentNode = vBody; vBody.children.push(el); },
  removeChild: function (el) {
    var i = vBody.children.indexOf(el);
    if (i >= 0) vBody.children.splice(i, 1);
    el.parentNode = null;
  }
};
sbV.document.body = vBody;
function fakeInput() {
  return {
    type: '', accept: '', multiple: false, files: [], onchange: null, parentNode: null, style: {},
    setAttribute: function (k, v) { this['attr_' + k] = v; },
    click: function () { fakeInput.clicks = (fakeInput.clicks || 0) + 1; }
  };
}
sbV.document.createElement = function () { return fakeInput(); };
sbV.window = sbV; sbV.global = sbV;
vm.runInNewContext(fs.readFileSync(path.join(JS, 'views.js'), 'utf8'), sbV, { filename: 'views.js' });
var V = sbV.Views;

fakeInput.clicks = 0;
var batchP = V.pickFile('.json,.png', true);
same('the picker clicked once', fakeInput.clicks, 1);
ok('the input was attached to the document', vBody.children.length === 1 && vBody.children[0].parentNode === vBody,
  'the input is detached — the WebView picker ignores multiple on a detached input');
ok('multiple is set as the IDL property', vBody.children[0].multiple === true, String(vBody.children[0].multiple));
ok('and as a content attribute', vBody.children[0].attr_multiple === '', 'the content attribute is missing');
var picked = vBody.children[0];
picked.files = [{ name: 'a.json' }, { name: 'b.json' }];
picked.onchange();
var batchFiles = await batchP;
same('every picked file resolves, in order', batchFiles.map(function (f) { return f.name; }), ['a.json', 'b.json']);
ok('and the input is cleaned up after the selection', picked.parentNode === null, 'the input is left in the document');

fakeInput.clicks = 0;
vBody.children.length = 0;
var singleP = V.pickFile('.json');
same('the single picker still clicks once', fakeInput.clicks, 1);
ok('the single picker sets no multiple attribute',
  !vBody.children[0].multiple && vBody.children[0].attr_multiple === undefined, 'single mode changed');
var picked1 = vBody.children[0];
picked1.files = [{ name: 'a.json' }, { name: 'b.json' }];
picked1.onchange();
same('the single picker still resolves the first file', (await singleP) && (await singleP).name, 'a.json');

console.log('\n9 — a cancelled card pauses the run; Add another file keeps the same action going');

/* the platform-proof path: the picker hands back one file, the player cancels a
   card, and the SAME import action keeps going with another file instead of
   the player having to start "Import character card" over. */
reset();
sb.Views.__fileBatches = [[{ name: 'one.json' }], [{ name: 'two.json' }]];
reads = [];
Store.readCardsFile = function (f) { reads.push(f.name); return Promise.resolve([v2({ name: 'Card ' + f.name })]); };
sb.UI.__sheetValues = [null, 'more']; /* cancel the card, then choose Add another file */
await App.importCards();
same('the cancelled file was read once', reads[0], 'one.json');
same('the cancelled card was never written — only the continued one', puts.map(function (c) { return c.name; }), ['Card two.json']);
/* the action continued on its own: the next picker dialog picked up two.json,
   its card was accepted (falling back to the default 'go'), and the run finished */
same('the run continued and read the next file', reads, ['one.json', 'two.json']);
same('the continued card was written', puts.map(function (c) { return c.name; }), ['Card two.json']);
ok('the summary counts the whole run', /Imported 1 card from 2 files/.test(lastToast || ''), lastToast);
same('and the characters screen opened once, at the end', goCalls, ['characters']);

console.log('\n' + (fail ? 'FAILED — ' + pass + ' passed, ' + fail + ' failed' : 'ok — ' + pass + ' passed, 0 failed'));
process.exit(fail ? 1 : 0);
}

main().catch(function (e) {
  console.error('CRASH', e);
  process.exit(1);
});
