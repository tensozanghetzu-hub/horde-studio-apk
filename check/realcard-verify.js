/* One-shot: read the round-3 PNG through the app's own importer, then build the
   prompt exactly as a generation would, and check what the model is actually shown. */
'use strict';
var fs = require('fs'), vm = require('vm'), path = require('path'), zlib = require('zlib');
var ROOT = '/home/user/horde-studio-mobile/js';
var PNG = process.argv[2];
var CHAT = process.argv[3];

function mk(initial) {
  var sb = Object.assign({
    console: console, JSON: JSON, Promise: Promise, Object: Object, Array: Array, String: String,
    Number: Number, Math: Math, Date: Date, RegExp: RegExp, Error: Error, isNaN: isNaN,
    parseInt: parseInt, parseFloat: parseFloat, isFinite: isFinite, Buffer: Buffer,
    Uint8Array: Uint8Array, DataView: DataView, TextEncoder: TextEncoder, TextDecoder: TextDecoder,
    atob: function (s) { return Buffer.from(s, 'base64').toString('binary'); },
    btoa: function (s) { return Buffer.from(s, 'binary').toString('base64'); },
    setTimeout: function (fn) { return fn && fn(); }, clearTimeout: function () {},
    setInterval: function () { return 0; }, clearInterval: function () {},
    IDB: new Proxy({}, { get: function () { return function () { return Promise.reject(new Error('no db')); }; } }),
    document: { querySelector: function () { return null; }, querySelectorAll: function () { return []; },
      addEventListener: function () {}, getElementById: function () { return null; } },
    Store: { settings: { userName: 'Blu' }, characters: [], personas: [],
      init: function () { return Promise.resolve(); }, getMessages: function () { return Promise.resolve([]); },
      putSession: function (s) { return Promise.resolve(s); } },
    Views: { thread: function () {}, appendMessage: function () { return {}; }, stickToBottom: function () {} },
    UI: { toast: function () {}, sheet: function () { return Promise.resolve(null); },
      esc: function (s) { return String(s == null ? '' : s); }, icon: function () { return ''; },
      confirm: function () { return Promise.resolve(true); }, download: function () {} }
  }, initial || {});
  sb.window = sb;
  return sb;
}

var store = mk();
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'store.js'), 'utf8'), store, { filename: 'store.js' });
var api = mk();
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'api.js'), 'utf8'), api, { filename: 'api.js' });

var buf = fs.readFileSync(PNG);
var ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
store.Store.cardFromPngBytes(ab).then(function (card) {
  if (!card || !card.data) { console.log('IMPORT FAILED: no card read from', PNG); process.exit(1); }
  var d = card.data;
  var BAR = /\[(?:level|exp|xp|fatigue)\s*[:=]/i;
  var fields = Object.keys(d);
  var bars = fields.reduce(function (n, k) { return n + (typeof d[k] === 'string' ? (d[k].match(BAR) || []).length : 0); }, 0);
  console.log('=== app importer says ===');
  console.log('  name                 %s', d.name);
  console.log('  spec                 %s', card.spec || d.spec || '(v2)');
  console.log('  bar tokens anywhere  %d', bars);
  console.log('  post_history length  %d', (d.post_history_instructions || '').length);
  console.log('  mes_example tags     %d', ((d.mes_example || '').match(/<rpg_update>/g) || []).length);
  console.log('  first_mes bar tokens %d', ((d.first_mes || '').match(BAR) || []).length);
  console.log('  alternate greetings  %s', JSON.stringify(d.alternate_greetings));

  var chat = JSON.parse(fs.readFileSync(CHAT, 'utf8'));
  var s = { userName: 'Blu', rpgDefaultEnabled: true };
  var character = {
    id: 'c1', name: d.name, persona: d.description || '', greeting: d.first_mes || '',
    examples: d.mes_example || '', postHistory: d.post_history_instructions || '',
    postHistoryPlacement: 'sheet', systemPromptSource: '', cardSystemPrompt: '',
    scenario: d.scenario || '', lore: [], vh: {}
  };
  var session = { id: 's1', charId: 'c1', title: chat.title, rpgStatus: chat.rpgStatus,
    summary: chat.summary, facts: chat.facts, sceneCast: chat.sceneCast, scenePresent: chat.scenePresent };
  var history = chat.messages.map(function (m, i) {
    return { id: 'x' + i, role: m.role, text: m.text, createdAt: m.createdAt };
  });
  var prompt = api.API.buildPrompt(character, session, history, s, '', 4096, '');
  var whole = JSON.stringify(prompt);
  console.log('\n=== the prompt the model would be shown (round-3 card) ===');
  console.log('  prompt bytes         %d', whole.length);
  ['PLAYER RPG STATUS', 'append one machine-readable proposal', 'ONLY way any of it reaches the ledger',
   'that reply MUST end with the block', 'narrating a kill without the block', 'a mook 5-20',
   'never past the cap', 'no cost to levelling'].forEach(function (needle) {
    console.log('  ' + JSON.stringify(needle).slice(0, 36).padEnd(40) +
      (whole.toLowerCase().indexOf(needle.toLowerCase()) !== -1 ? 'IN THE PROMPT' : 'ABSENT'));
  });
  var sys = String(prompt && prompt.messages ? prompt.messages[0] && prompt.messages[0].content : prompt);
  var ph = (character.postHistory || '').slice(0, 60);
  console.log('  post-history opening  %s', JSON.stringify(ph.slice(0, 60)));
  console.log('  card text present     %s', sys.indexOf(ph) !== -1 ? 'yes (in the system head)' : 'NO');
}).catch(function (e) { console.log('IMPORT ERROR', e && e.message); process.exit(1); });
