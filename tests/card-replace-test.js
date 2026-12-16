#!/usr/bin/env node
/* v1.48.50 — replace an existing character with a fixed card, in place.

   Import always mints a NEW character (fresh id), so a fixed card re-imported
   beside the original leaves an open chat bound to the old card. "Replace with
   card file…" is the in-place counterpart: the fixed card's content lands on the
   character the chat is already using, by the SAME id, so the chat and its
   messages stay put and the next reply runs on the fixed card.

   Pinned here:
   1. the merge keeps the identity (id, createdAt) and the app-runtime fields
      that are not card content (vh, state, portraits, temperature, maxTokens,
      systemPromptSource) while taking the card's authored content
   2. the new card's import notes travel with the replacement
   3. the full flow writes the merged character under the ORIGINAL id — the
      binding the chat holds — and refreshes the open chat's in-memory copy
   4. Cancel writes nothing
   5. a file holding several cards is refused, not guessed

   Synthetic cards only — no real card content, per the repo rule.

     node /home/user/tests/card-replace-test.js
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
var sheetArg = null, putArg = null, lastToast = null;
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
    /* sheet resolves 'go' to proceed, or null to cancel — the test sets this */
    sheet: function (o) { sheetArg = o; return Promise.resolve(sb.UI.__sheetValue); },
    confirm: function () { return Promise.resolve(true); },
    input: function () { return Promise.resolve(null); },
    md: function (v) { return String(v || ''); }
  },
  Views: {
    pickFile: function () { return Promise.resolve(sb.Views.__file); },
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
var realPut = Store.putCharacter;
Store.putCharacter = function (c) { putArg = c; return Promise.resolve(); };

function v2(over) {
  var data = Object.assign({
    name: 'Wren', description: 'Quiet, careful.', personality: 'Dry humour.',
    scenario: 'A late train.', first_mes: 'You made it.',
    mes_example: '<START>\n{{user}}: Hi\n{{char}}: Hello',
    post_history_instructions: 'Stay brief.'
  }, over || {});
  return { spec: 'chara_card_v2', spec_version: '2.0', name: data.name, data: data };
}

function existingChar() {
  return {
    id: 'c-keep-me', createdAt: 1111, name: 'Wren (old)',
    persona: 'OLD persona', scenario: 'OLD scenario', greeting: 'OLD greeting',
    temperature: 0.42, maxTokens: 512, systemPromptSource: 'card',
    vh: { enabled: true, unread: 3 }, state: { mood: 'weary', intent: 'wait', flags: 'f' },
    expressionPortraits: [{ mood: 'happy' }],
    lorebook: [{ content: 'OLD lore' }], alternateGreetings: ['OLD alt'],
    cardSource: 'OLD source', importNotes: ['OLD note']
  };
}

async function main() {

console.log('\n1 — the merge keeps identity and app-runtime fields, takes card content');

var fixed = v2({ name: 'Wren (fixed)', description: 'FIXED description.', personality: 'FIXED personality.',
  scenario: 'FIXED scenario.', first_mes: 'FIXED greeting.' });
var imported = await App.prepareImportedCharacter(fixed);
var merged = App.mergeReplacedCharacter(existingChar(), imported);

same('the id is kept — the chat stays bound', merged.id, 'c-keep-me');
same('createdAt is kept', merged.createdAt, 1111);
same('name comes from the fixed card', merged.name, 'Wren (fixed)');
same('persona comes from the fixed card', merged.persona, 'FIXED description.\n\nFIXED personality.');
same('greeting comes from the fixed card', merged.greeting, 'FIXED greeting.');
same('scenario comes from the fixed card', merged.scenario, 'FIXED scenario.');
same('the portable-human settings are kept', merged.vh, { enabled: true, unread: 3 });
same('the internal state is kept', merged.state, { mood: 'weary', intent: 'wait', flags: 'f' });
same('the expression portraits are kept', merged.expressionPortraits, [{ mood: 'happy' }]);
same('the per-character temperature is kept', merged.temperature, 0.42);
same('the per-character maxTokens is kept', merged.maxTokens, 512);
same('the systemPromptSource choice is kept', merged.systemPromptSource, 'card');
same('the OLD card content is gone', merged.lorebook, imported.lorebook);
ok('the fixed card brought its own lorebook (not the old one)',
  JSON.stringify(merged.lorebook).indexOf('OLD lore') === -1,
  JSON.stringify(merged.lorebook));

console.log('\n2 — the new card\'s import notes travel with the replacement');

var fixed2 = v2({ name: 'Wren2', description: 'x', personality: 'y' });
var imported2 = await App.prepareImportedCharacter(fixed2);
imported2.importNotes = ['a compatibility note from the fixed card'];
var merged2 = App.mergeReplacedCharacter(existingChar(), imported2);
same('importNotes come from the fixed card, not the old character', merged2.importNotes, ['a compatibility note from the fixed card']);

console.log('\n3 — the full flow writes under the ORIGINAL id and refreshes the open chat');

sheetArg = null; putArg = null; lastToast = null;
sb.Views.__file = { name: 'fixed.json' };
sb.UI.__sheetValue = 'go';
var openChar = existingChar();
sb.App.state = { char: openChar, session: { id: 's1' }, messages: [], busy: false, screen: 'characters' };
Store.readCardsFile = function () { return Promise.resolve([v2({ name: 'Wren (fixed)', description: 'FIXED.', personality: 'FIXED.' })]); };
App.go = function () {};

await App.replaceCharacterWithCard(openChar);

ok('a confirm sheet was shown', !!sheetArg, 'no sheet');
ok('the sheet names the character being replaced',
  /Replace "Wren \(old\)"/.test(sheetArg.title), sheetArg.title);
ok('the sheet says the chat stays bound',
  /chat and its messages stay put/.test(sheetArg.body), 'the binding is not stated');
ok('the sheet lists what is kept', /Kept: the id/.test(sheetArg.body), 'the keep-list is missing');
same('putCharacter was called with the ORIGINAL id', putArg && putArg.id, 'c-keep-me');
same('putCharacter was called with the fixed name', putArg && putArg.name, 'Wren (fixed)');
same('the open chat in-memory copy was refreshed to the merged character',
  sb.App.state.char.id, 'c-keep-me');
same('the refreshed copy carries the fixed persona',
  sb.App.state.char.persona, 'FIXED.\n\nFIXED.');
ok('the toast says the chat continues', /chat continues/.test(lastToast || ''), lastToast);

console.log('\n4 — Cancel writes nothing');

sheetArg = null; putArg = null;
sb.UI.__sheetValue = null;
var openChar2 = existingChar();
sb.App.state.char = openChar2;
await App.replaceCharacterWithCard(openChar2);
ok('no sheet body was rendered past the cancel', !!sheetArg, 'sheet still shown');
same('putCharacter was not called on cancel', putArg, null);

console.log('\n5 — a file holding several cards is refused, not guessed');

sheetArg = null; putArg = null; lastToast = null;
sb.UI.__sheetValue = 'go';
sb.App.state.char = existingChar();
Store.readCardsFile = function () { return Promise.resolve([v2({ name: 'A' }), v2({ name: 'B' })]); };
await App.replaceCharacterWithCard(existingChar());
ok('no sheet was shown for a multi-card file', !sheetArg, 'a sheet appeared');
same('putCharacter was not called', putArg, null);
ok('the refusal says how many cards the file held',
  /holds 2 characters/.test(lastToast || ''), lastToast);

/* restore the real store method so nothing downstream sees the stub */
Store.putCharacter = realPut;

console.log('\n' + (fail ? 'FAILED' : 'PASSED') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
}

main().catch(function (e) { console.error(e); process.exit(1); });
