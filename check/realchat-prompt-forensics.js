/* One-shot: take the two A/B chats the player just ran, build the prompt exactly as a
   generation would with the round-3 card, and print what the model is ACTUALLY shown for
   the card's own RPG paragraph — after every transform the app applies to card text.
   The question is not "did the card ask"; it is "what survived the trip". */
'use strict';
var fs = require('fs'), vm = require('vm'), path = require('path');
var ROOT = '/home/user/horde-studio-mobile/js';
var PNG = process.argv[2];
var CHATS = process.argv.slice(3);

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

store.Store.cardFromPngBytes(fs.readFileSync(PNG).buffer.slice(0)).then(function (card) {
  var d = card.data;
  var raw = String(d.post_history_instructions || '');
  console.log('card %s — post_history_instructions as stored: %d characters', d.name, raw.length);
  console.log('  mentions the tag by name in the source? %s', /<rpg_update/.test(raw));

  var s = { userName: 'Blu', rpgDefaultEnabled: true };
  CHATS.forEach(function (p) {
    var chat = JSON.parse(fs.readFileSync(p, 'utf8'));
    // history up to the LAST user turn: the prompt that produced the final reply
    var ms = chat.messages.slice();
    while (ms.length && ms[ms.length - 1].role !== 'user') ms.pop();
    var history = ms.map(function (m, i) {
      return { id: 'x' + i, role: m.role, text: m.text, createdAt: m.createdAt };
    });
    console.log('\n=== %s — %d rows, prompt built for the reply after the last of %d turns',
      chat.title, chat.messages.length, history.length);

    ['sheet', 'tail'].forEach(function (place) {
      var character = {
        id: 'c1', name: d.name, persona: d.description || '', greeting: d.first_mes || '',
        examples: d.mes_example || '', postHistory: raw, postHistoryPlacement: place,
        systemPromptSource: '', cardSystemPrompt: '', scenario: d.scenario || '', lore: [], vh: {}
      };
      var session = { id: 's1', charId: 'c1', title: chat.title, rpgStatus: chat.rpgStatus,
        summary: chat.summary, facts: chat.facts, sceneCast: chat.sceneCast, scenePresent: chat.scenePresent };
      var pr = api.API.buildPrompt(character, session, history, s, '', 4096, '');
      var text = typeof pr === 'string' ? pr : String((pr.messages || []).map(function (m) { return m.content; }).join('\n\n'));
      var cue = text.lastIndexOf(character.name + ':');
      var opens = (raw.match(/<[a-z_]+/gi) || []).length;
      var closes = (raw.match(/<\/[a-z_]+>/gi) || []).length;
      var cue = text.lastIndexOf(character.name + ':');
      var pad = (place + '     ').slice(0, 5);
      console.log('    tag tokens in the whole prompt: rpg_update %d, state %d; sentinel leaks %d',
        (text.match(/<\s*\/?\s*rpg_update\s*>/gi) || []).length,
        (text.match(/<\s*\/?\s*state\s*>/gi) || []).length,
        (text.match(/@@HS_/g) || []).length);
      console.log('  ' + pad + ' | prompt ' + text.length + ' bytes | cue at ' + cue);
      var i = text.indexOf('Levels: the app owns');
      console.log('    card ask present? %s | app ask present? %s (%d bytes back) | card paragraph %d bytes back',
        text.indexOf('MUST end with the block') !== -1 ? 'yes' : 'NO',
        text.indexOf('append one machine-readable proposal') !== -1 ? 'yes' : 'NO',
        cue - text.indexOf('append one machine-readable proposal'),
        cue - i);
      if (i !== -1) {
        var seg = text.slice(i, text.indexOf('\n', i) === -1 ? text.length : text.indexOf('\n', i));
        if (seg.length < 200) seg = text.slice(i, i + 900);
        var srcLine = (raw.split('\n').filter(function (l) { return l.indexOf('Levels: the app owns') !== -1; })[0] || '');
        console.log('    --- source %d chars -> in prompt %d chars | tags in source %j | in prompt %j',
          srcLine.length, seg.length, srcLine.match(/<\/?[a-z_]+[^>]*>/gi) || [], seg.match(/<\/?[a-z_]+[^>]*>/gi) || []);
        console.log('    --- as the model is shown it (hard-wrapped, no editing) ---');
        for (var k = 0; k < seg.length; k += 112) console.log('    | ' + seg.slice(k, k + 112));
      } else {
        console.log('    the card paragraph is NOT in the prompt at all');
        console.log('    the card paragraph is NOT in the prompt at all');
      }
    });
  });
}).catch(function (e) { console.log('ERROR', e && e.stack || e); process.exit(1); });
