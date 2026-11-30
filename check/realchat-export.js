/* One-shot: drive the shipped export code (v1.48.11) over a real .hordechat.json. */
'use strict';
var fs = require('fs'), vm = require('vm'), path = require('path');
var ROOT = '/home/user/horde-studio-mobile/js';
var chat = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));

var session = {
  id: 's1', charId: 'c1', title: chat.title, createdAt: chat.createdAt,
  summary: chat.summary || '', facts: chat.facts || [], rpgStatus: chat.rpgStatus,
  sceneCast: chat.sceneCast || [], continuity: chat.continuity || null,
  chatLorebook: chat.chatLorebook || []
};
/* The rows are rebuilt rather than passed straight through, and that rebuild is
   exactly where a diagnosis used to die: v1.48.14 and earlier wrote only the
   fields the backup whitelist carries, so `finishReason` and `rpgUpdateUnread`
   could never reach `rpgLedgerNotes` here no matter what the chat had done. Now
   every field the file (or the live row) knows about is handed over, and a graded
   proposal is restored the way App.importSession restores `rpgProposalState`. */
var msgs = chat.messages.map(function (m, i) {
  /* A graded proposal is not in the file as a proposal — the backup writes only the
     state — so restore the record the way App.importSession does, or this tool says
     "0 offered" about a chat whose card did offer and the player did approve. */
  var prop = m.rpgStatusProposal || null;
  if (!prop && (m.rpgProposalState === 'applied' || m.rpgProposalState === 'dismissed')) {
    prop = { state: m.rpgProposalState, reason: '', changes: [] };
  }
  return {
    id: 'x' + i, sessionId: 's1', role: m.role, text: m.text, createdAt: m.createdAt,
    image: m.image || null, imageCaption: m.imageCaption || null,
    rpgAward: m.rpgAward || null, rpgStatusProposal: prop,
    rpgUpdateUnread: m.rpgUpdateUnread === true,
    finishReason: m.finishReason || null
  };
});

var sb = {
  console: console, JSON: JSON, Promise: Promise, Object: Object, Array: Array,
  String: String, Number: Number, Math: Math, Date: Date, RegExp: RegExp, Error: Error,
  isNaN: isNaN, parseInt: parseInt, parseFloat: parseFloat, isFinite: isFinite,
  setTimeout: function (fn) { return fn && fn(); }, clearTimeout: function () {},
  setInterval: function () { return 0; }, clearInterval: function () {},
  Store: {
    settings: { userName: 'Player' }, characters: [], personas: [],
    init: function () { return Promise.resolve(); },
    getMessages: function () { return Promise.resolve(msgs); },
    putSession: function (s) { return Promise.resolve(s); }
  },
  IDB: { get: function () { return Promise.resolve(session); }, getAll: function () { return Promise.resolve([]); }, getAllByIndex: function () { return Promise.resolve(msgs); } },
  Views: { thread: function () {}, appendMessage: function () { return {}; }, stickToBottom: function () {} },
  UI: { toast: function () {}, sheet: function () { return Promise.resolve(null); },
    esc: function (s) { return String(s == null ? '' : s); }, icon: function () { return ''; },
    confirm: function () { return Promise.resolve(true); }, download: function () {} },
  document: { querySelector: function () { return null; }, querySelectorAll: function () { return []; },
    addEventListener: function () {}, getElementById: function () { return null; } }
};
sb.window = sb;
fs.readFileSync(ROOT + '/api.js', 'utf8') && vm.runInNewContext(fs.readFileSync(ROOT + '/api.js', 'utf8'), sb, { filename: 'api.js' });
vm.runInNewContext(fs.readFileSync(ROOT + '/app.js', 'utf8'), sb, { filename: 'app.js' });

var char = { id: 'c1', name: chat.charName };
var parts = sb.App.transcriptParts(session, char, msgs);
var API = sb.API;
var notes = sb.App.__rpgNotes || null;
console.log('=== ledger lines (rpgLines) ===');
(parts.rpgLines || []).forEach(function (l) { console.log('  ' + l); });
console.log('\n=== per-reply notes, non-empty only ===');
parts.turns.forEach(function (t, i) { if (t.note) console.log('  row ' + i + ' [' + t.who + ']: ' + t.note); });
var md = sb.App.renderTranscriptMd(parts, chat.title, chat.charName);
var txt = sb.App.renderTranscriptTxt(parts, chat.title, chat.charName);
console.log('\n=== markdown byline (first 3 lines) ===');
console.log(md.split('\n').slice(0, 3).join('\n'));
console.log('\n=== plain-text byline (first 2 lines) ===');
console.log(txt.split('\n').slice(0, 2).join('\n'));
fs.writeFileSync('/home/user/exports-realchat.md', md);
fs.writeFileSync('/home/user/exports-realchat.txt', txt);
console.log('\nwrote /home/user/exports-realchat.md (' + md.length + ' B) and .txt (' + txt.length + ' B)');
