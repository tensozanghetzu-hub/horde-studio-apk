/* One-shot measurement, kept so §12 of the fixer brief can be re-derived: build the same
   prompt twice — once with the tag-preservation table emptied (what shipped up to v1.48.12),
   once as the file is now — and report what the card's own text looks like on each trip.
   Emits one `key=value` line per (chat, placement, variant) so a parser can assert on it.

     node check/realchat-tag-diff.js <card.png> <chat.hordechat.json> [...]                     */
'use strict';
var fs = require('fs'), vm = require('vm'), path = require('path');
var ROOT = path.join(__dirname, '..', 'horde-studio-mobile', 'js');
var PNG = process.argv[2];
var CHATS = process.argv.slice(3);
if (!PNG || !CHATS.length) { console.log('usage: node realchat-tag-diff.js <card.png> <chat> [...]'); process.exit(2); }

function sandbox() {
  var sb = {
    console: console, JSON: JSON, Promise: Promise, Object: Object, Array: Array, String: String,
    Number: Number, Math: Math, Date: Date, RegExp: RegExp, Error: Error, isNaN: isNaN,
    parseInt: parseInt, parseFloat: parseFloat, isFinite: isFinite, Buffer: Buffer,
    Uint8Array: Uint8Array, DataView: DataView, TextEncoder: TextEncoder, TextDecoder: TextDecoder,
    atob: function (s) { return Buffer.from(s, 'base64').toString('binary'); },
    btoa: function (s) { return Buffer.from(s, 'binary').toString('base64'); },
    setTimeout: function (f) { return f && f(); }, clearTimeout: function () {},
    setInterval: function () { return 0; }, clearInterval: function () {},
    IDB: new Proxy({}, { get: function () { return function () { return Promise.reject(new Error('offline')); }; } }),
    document: { querySelector: function () { return null; }, querySelectorAll: function () { return []; },
      addEventListener: function () {}, getElementById: function () { return null; } },
    Store: { settings: { userName: 'Blu' }, characters: [], personas: [],
      init: function () { return Promise.resolve(); }, getMessages: function () { return Promise.resolve([]); },
      putSession: function (s) { return Promise.resolve(s); } },
    Views: { thread: function () {}, appendMessage: function () { return {}; }, stickToBottom: function () {} },
    UI: { toast: function () {}, sheet: function () { return Promise.resolve(null); },
      esc: function (s) { return String(s == null ? '' : s); }, icon: function () { return ''; },
      confirm: function () { return Promise.resolve(true); }, download: function () {} }
  };
  sb.window = sb;
  return sb;
}

/* 'old' = the shipped file with the keep-table emptied, i.e. every tag eaten. Nothing else
   is touched, so the two runs differ only by the fix under measurement. */
function load(variant) {
  var store = sandbox();
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'store.js'), 'utf8'), store, { filename: 'store.js' });
  var api = sandbox();
  var src = fs.readFileSync(path.join(ROOT, 'api.js'), 'utf8');
  if (variant === 'old') {
    var next = src.replace(/var PLAIN_KEEP = \[[\s\S]*?\n  \];/, 'var PLAIN_KEEP = [];');
    if (next === src) { console.log('ERROR: PLAIN_KEEP not found — the anchor went stale'); process.exit(2); }
    src = next;
  }
  vm.runInNewContext(src, api, { filename: 'api.js' });
  return { store: store, api: api };
}

var chats = CHATS.map(function (p) { return { path: p, json: JSON.parse(fs.readFileSync(p, 'utf8')) }; });
var runs = ['old', 'new'].map(load);

runs[0].store.Store.cardFromPngBytes(fs.readFileSync(PNG).buffer.slice(0)).then(function (card) {
  var d = card.data;
  var note = String(d.post_history_instructions || '');
  var s = { userName: 'Blu', rpgDefaultEnabled: true };
  console.log('card=' + d.name + ' note_source=' + note.length +
    ' note_tags=' + (note.match(/<\s*\/?\s*rpg_update\s*>/gi) || []).length);
  chats.forEach(function (c) {
    var ms = c.json.messages.slice();
    while (ms.length && ms[ms.length - 1].role !== 'user') ms.pop();
    var history = ms.map(function (m, i) { return { id: 'x' + i, role: m.role, text: m.text, createdAt: m.createdAt }; });
    ['sheet', 'tail'].forEach(function (place) {
      runs.forEach(function (L, vi) {
        var ch = {
          id: 'c1', name: d.name, persona: d.description || '', greeting: d.first_mes || '',
          examples: d.mes_example || '', postHistory: note, postHistoryPlacement: place,
          systemPromptSource: '', cardSystemPrompt: '', scenario: d.scenario || '', lore: [], vh: {}
        };
        var ses = { id: 's1', charId: 'c1', title: c.json.title, rpgStatus: c.json.rpgStatus,
          summary: c.json.summary, facts: c.json.facts, sceneCast: c.json.sceneCast, scenePresent: c.json.scenePresent };
        var p = L.api.API.buildPrompt(ch, ses, history, s, '', 4096, '');
        var t = typeof p === 'string' ? p : JSON.stringify(p);
        var cue = t.lastIndexOf(ch.name + ':');
        var i = t.indexOf('Levels: the app owns');
        /* the paragraph as the model receives it: from its own first words to the
           end of that line, which is how the note is stored (one long line) */
        var seg = i === -1 ? '' : t.slice(i, (function () { var n = t.indexOf('\n', i); return n === -1 ? t.length : n; })());
        console.log('chat=' + JSON.stringify(c.json.title) + ' place=' + place +
          ' variant=' + (vi ? 'new' : 'old') +
          ' bytes=' + t.length +
          ' tokens=' + (t.match(/<\s*\/?\s*rpg_update\s*>/gi) || []).length +
          ' leaks=' + (t.match(/@@HS_/g) || []).length +
          ' note_len=' + (i === -1 ? -1 : seg.length) +
          ' cue_gap=' + (i === -1 ? -1 : cue - i) +
          ' mangling=' + (t.indexOf('the  block is the ONLY way') !== -1 ? 1 : 0));
      });
    });
  });
}).catch(function (e) { console.log('ERROR ' + (e && e.stack || e)); process.exit(1); });
