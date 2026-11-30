/* Can the app tell "the model never emitted a block" from "it emitted one the
   parser threw away"? This runs the SHIPPED api.js over both cases and compares
   what would be stored. 1.48.11. */
'use strict';
var fs = require('fs'), vm = require('vm');
var ROOT = '/home/user/horde-studio-mobile/js';
var sb = {
  console: console, JSON: JSON, Promise: Promise, Object: Object, Array: Array, String: String,
  Number: Number, Math: Math, Date: Date, RegExp: RegExp, Error: Error, isNaN: isNaN,
  parseInt: parseInt, parseFloat: parseFloat, isFinite: isFinite, Buffer: Buffer,
  Uint8Array: Uint8Array, DataView: DataView, TextEncoder: TextEncoder, TextDecoder: TextDecoder,
  atob: function (s) { return Buffer.from(s, 'base64').toString('binary'); },
  btoa: function (s) { return Buffer.from(s, 'binary').toString('base64'); },
  setTimeout: function (fn) { return fn && fn(); }, clearTimeout: function () {},
  setInterval: function () { return 0; }, clearInterval: function () {},
  document: { querySelector: function () { return null; }, querySelectorAll: function () { return []; },
    createElement: function () { return { style: {}, setAttribute: function () {}, appendChild: function () {} }; },
    addEventListener: function () {}, body: { appendChild: function () {} } },
  navigator: { onLine: true }, location: { href: 'https://example.test/', protocol: 'https:' },
  fetch: function () { return Promise.reject(new Error('no network')); },
  localStorage: { getItem: function () { return null; }, setItem: function () {}, removeItem: function () {} },
  IDB: new Proxy({}, { get: function () { return function () { return Promise.reject(new Error('no db')); }; } })
};
sb.window = sb;
vm.runInNewContext(fs.readFileSync(ROOT + '/api.js', 'utf8'), sb, { filename: 'api.js' });
var API = sb.API;

var prose = 'Three goblins are down. You wipe the dagger and count the quiet as a clean clear.';
var cases = {
  'no block at all':            prose,
  'a block the parser accepts': prose + '\n<rpg_update>{"reason":"Three goblins cleared","changes":[{"field":"xp","op":"add","value":20}]}</rpg_update>',
  'single quotes inside':       prose + "\n<rpg_update>{'reason':'Three goblins cleared','changes':[{'field':'xp','op':'add','value':20}]}</rpg_update>",
  'trailing comma':             prose + '\n<rpg_update>{"reason":"x","changes":[{"field":"xp","op":"add","value":20},]}</rpg_update>',
  'reason only, no changes':    prose + '\n<rpg_update>{"reason":"Three goblins cleared"}</rpg_update>',
  'block cut off by max tokens': prose + '\n<rpg_update>{"reason":"Three goblins cleared","changes":[{"field":"xp","op":"add","value":2',
  'markdown fence around it':   prose + '\n```\n<rpg_update>{"reason":"x","changes":[{"field":"xp","op":"add","value":20}]}</rpg_update>\n```'
};

console.log('case                          parse  ->  what the row would say     stored text == the no-block text?');
for (var k in cases) {
  var p = API.parseRpgUpdate(cases[k]);
  var stored = API.stripRpgUpdate(cases[k]);
  console.log('  ' + k.padEnd(28) + (p ? 'PROPOSAL (' + p.changes.length + ' change' +
    (p.changes.length === 1 ? '' : 's') + ')' : 'null').padEnd(26) +
    (stored === cases['no block at all'] ? 'identical — no trace' : 'differs: ' + JSON.stringify(stored.slice(-40))));
}
var a = API.stripRpgUpdate(cases['no block at all']), b = API.stripRpgUpdate(cases['single quotes inside']);
console.log('\nso an unread block and no block are the same bytes: ' + (a === b) +
  '  (' + JSON.stringify(b.slice(-24)) + ')');
console.log('and the export counts offers from the ROW, not the text: rpgStatusProposal is null in both cases ->');
console.log('  offered = 0 either way, which is why the ledger says "the model never proposed".');
