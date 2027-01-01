#!/usr/bin/env node
/* v1.49.0 — Rin Chat choice lines and the one-tap card prompt.
 *
 * A card in the Rin Chat card format can ask the model to end each reply
 * with lines like `[[choice: short action]]`. Rin Chat turns those lines
 * into buttons; other apps show the raw text. This suite checks:
 *
 *   - only complete `[[choice: ...]]` lines at the END of a message become
 *     buttons, in order, and are hidden from the shown text
 *   - a trailing line still being streamed is hidden until it finishes
 *   - the stored message is not changed, and the player's own bubbles keep
 *     their text as typed
 *   - a choice line in the middle of a reply is left alone as prose
 *   - the one-tap card prompt choice sets the character's prompt source,
 *     and only when the card actually carries a prompt
 *
 *   node tests/choices-test.js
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
function eq(name, got, want) {
  ok(name, JSON.stringify(got) === JSON.stringify(want), JSON.stringify(got) + ' != ' + JSON.stringify(want));
}

/* ---- views.js with just enough DOM to render one message ------------ */
function el() {
  return {
    innerHTML: '', outerHTML: '', className: '', hidden: false, children: [], parentNode: null,
    appendChild: function (c) { this.children.push(c); return c; },
    addEventListener: function () {}, querySelector: function () { return null; },
    querySelectorAll: function () { return []; }, getAttribute: function () { return null; },
    closest: function () { return null; }, classList: { add: function () {}, remove: function () {}, toggle: function () {} }
  };
}
var ctx = {
  console: console, JSON: JSON, Math: Math, Date: Date, Promise: Promise, Object: Object,
  Array: Array, String: String, Number: Number, RegExp: RegExp, Error: Error,
  isNaN: isNaN, parseFloat: parseFloat, parseInt: parseInt, setTimeout: setTimeout,
  document: {
    createElement: el,
    querySelector: function () { return null; },
    querySelectorAll: function () { return []; },
    addEventListener: function () {}
  },
  UI: {
    esc: function (s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); },
    md: function (s) { return String(s || ''); },
    icon: function (n) { return '<svg data-icon="' + n + '"></svg>'; },
    toast: function () {}
  },
  Store: { settings: { userName: 'Quinn', activePersona: '' } },
  App: {},
  API: {}
};
ctx.window = ctx;
vm.runInNewContext(fs.readFileSync(path.join(JS, 'views.js'), 'utf8'), ctx, { filename: 'views.js' });
var Views = ctx.Views;
var char = { id: 'c1', name: 'Mira', avatar: '' };
var settings = ctx.Store.settings;

console.log('\nsplitChoices reads choice lines only at the end');
var reply = 'Rain came down on the cobbles.\n\n[[choice: Follow her into the yard]]\n[[choice: Ask what the letter says]]';
var sp = Views.splitChoices(reply);
eq('the body keeps only the prose', sp.body, 'Rain came down on the cobbles.');
eq('both choices are read in order', sp.choices, ['Follow her into the yard', 'Ask what the letter says']);
eq('the stored message is untouched', reply.indexOf('[[choice: Follow her') !== -1, true);

var plain = 'Just a reply.\nWith two lines.';
eq('a message with no choice lines comes back byte for byte', Views.splitChoices(plain), { body: plain, choices: [] });
var spaces = '   \n  indented prose  ';
eq('trailing blank lines alone change nothing', Views.splitChoices(spaces), { body: spaces, choices: [] });

var blank = 'Prose.\n\n[[choice: One]]\n\n[[choice: Two]]\n\n';
eq('blank lines between and after the choices are skipped', Views.splitChoices(blank),
  { body: 'Prose.', choices: ['One', 'Two'] });

var mid = 'He paused.\n[[choice: Go left]]\nThen he spoke again.';
eq('a choice line in the middle of a reply stays prose', Views.splitChoices(mid), { body: mid, choices: [] });

var stream = 'Prose here.\n[[choice: Follow her';
eq('a choice line still being streamed is hidden and makes no button yet', Views.splitChoices(stream),
  { body: 'Prose here.', choices: [] });

var lower = 'Prose.\n[[Choice: Capital C]]\n[[ choice : spaced ]]';
eq('the marker is recognised whatever its case or spacing', Views.splitChoices(lower),
  { body: 'Prose.', choices: ['Capital C', 'spaced'] });

var empty = 'Prose.\n[[choice: ]]';
eq('an empty choice line is hidden and not offered', Views.splitChoices(empty), { body: 'Prose.', choices: [] });

console.log('\nthe bubbles show buttons and hide the raw lines');
var msg = { id: 'm1', role: 'assistant', text: reply, alts: [] };
var html = Views.messageHtml(msg, char, settings);
ok('the raw choice marker is not in the bubble', html.indexOf('[[choice:') === -1);
ok('a tappable button exists for each choice', (html.match(/data-act="choice"/g) || []).length === 2, html);
ok('the first button carries its text', html.indexOf('data-choice="Follow her into the yard"') !== -1, html);
ok('the prose is still shown', html.indexOf('Rain came down on the cobbles.') !== -1);
eq('the stored message still has its choice lines', msg.text, reply);

var unsafe = { id: 'm2', role: 'assistant', text: 'Prose.\n[[choice: <b>Go</b> & "run"]]', alts: [] };
var unsafeHtml = Views.messageHtml(unsafe, char, settings);
ok('choice text is escaped in the button', unsafeHtml.indexOf('data-choice="&lt;b&gt;Go&lt;/b&gt; &amp; &quot;run&quot;"') !== -1, unsafeHtml);

var mine = { id: 'm3', role: 'user', text: 'I type this.\n[[choice: Keep me]]', alts: [] };
var mineHtml = Views.messageHtml(mine, char, settings);
ok('the player\'s own bubble shows no choice buttons', mineHtml.indexOf('data-act="choice"') === -1);
ok('…and keeps the text as typed', mineHtml.indexOf('[[choice: Keep me]]') !== -1);

var streaming = { id: 'm4', role: 'assistant', text: 'Prose here.\n[[choice: Follow her', alts: [], _stream: 'Prose here.\n[[choice: Follow her' };
var streamHtml = Views.messageHtml(streaming, char, settings);
ok('a streaming partial choice line is hidden', streamHtml.indexOf('Follow her') === -1, streamHtml);
ok('…and shows no half button', streamHtml.indexOf('data-act="choice"') === -1);

console.log('\nthe one-tap card prompt choice');
var storeSb = {
  Promise: Promise, JSON: JSON, Object: Object, Date: Date, Array: Array, Math: Math, String: String,
  Error: Error, console: console, Uint8Array: Uint8Array, DataView: DataView,
  TextEncoder: TextEncoder, TextDecoder: TextDecoder, atob: atob,
  localStorage: { getItem: function () { return null; }, setItem: function () {}, removeItem: function () {} },
  IDB: new Proxy({}, { get: function () { return function () { return Promise.reject(new Error('no db')); }; } }),
  UI: { uid: function (p) { return p + '1'; } }
};
storeSb.window = storeSb;
vm.runInNewContext(fs.readFileSync(path.join(JS, 'store.js'), 'utf8'), storeSb, { filename: 'store.js' });
var Store = storeSb.Store;

var withPrompt = { cardSystemPrompt: 'CARD PROMPT', systemPromptSource: '', systemPromptAsked: '' };
Store.applyCardPromptChoice(withPrompt, true);
eq('switching it on stores the card\'s prompt as the source', withPrompt.systemPromptSource, 'card');
var stayedOff = { cardSystemPrompt: 'CARD PROMPT', systemPromptSource: '' };
Store.applyCardPromptChoice(stayedOff, false);
eq('leaving it off changes nothing', stayedOff.systemPromptSource, '');
var noPrompt = { cardSystemPrompt: '', systemPromptSource: '' };
Store.applyCardPromptChoice(noPrompt, true);
eq('a card with no prompt is left alone', noPrompt.systemPromptSource, '');

var apiSb = {
  console: console, JSON: JSON, Math: Math, Date: Date, Promise: Promise, Object: Object,
  Array: Array, String: String, Number: Number, RegExp: RegExp, Error: Error,
  isNaN: isNaN, parseFloat: parseFloat, parseInt: parseInt, setTimeout: setTimeout, clearTimeout: clearTimeout,
  TextEncoder: typeof TextEncoder !== 'undefined' ? TextEncoder : Object, Uint8Array: Uint8Array,
  document: { addEventListener: function () {}, querySelector: function () { return null; }, querySelectorAll: function () { return []; } }
};
apiSb.window = apiSb; apiSb.global = apiSb;
vm.runInNewContext(fs.readFileSync(path.join(JS, 'api.js'), 'utf8'), apiSb, { filename: 'api.js' });
var API = apiSb.API;
eq('the prompt mode becomes the card\'s', API.cardPromptMode(withPrompt, {}), 'card');
eq('the card\'s own text replaces the app prompt',
  API.systemTextOf({ cardSystemPrompt: 'CARD PROMPT', systemPromptSource: 'card', systemPrompt: 'MINE' }, {}), 'CARD PROMPT');
eq('with it off the app prompt still wins',
  API.systemTextOf({ cardSystemPrompt: 'CARD PROMPT', systemPromptSource: '', systemPrompt: 'MINE' }, {}), 'MINE');

console.log('\nthe fixer guide in CARDS.md matches the code');
var cardsDoc = fs.readFileSync(path.join(ROOT, 'CARDS.md'), 'utf8');
var sec = cardsDoc.slice(cardsDoc.indexOf('## Choice lines for Rin Chat cards'));
sec = sec.slice(0, sec.indexOf('\n## ', 4) === -1 ? sec.length : sec.indexOf('\n## ', 4));
ok('CARDS.md has a section for Rin Chat choice lines', sec.length > 200, sec.length);
ok('…shows the marker syntax', sec.indexOf('[[choice: text]]') !== -1);
ok('…says a tap fills the message box and does not send', /fills the message box[\s\S]*does \*\*not\*\*[\s\S]*send/i.test(sec));
ok('…says only lines at the end become buttons', /end of a reply/i.test(sec) && /middle of a reply[\s\S]*prose/i.test(sec));
ok('…says stored text and export keep the raw lines', /stored reply[\s\S]*exported card keep the raw/i.test(sec));
ok('…records the unapplied fields a fixer must not rely on', sec.indexOf('depth_prompt') !== -1);
var sysSec = cardsDoc.slice(cardsDoc.indexOf("## The card's own `system_prompt`"));
sysSec = sysSec.slice(0, sysSec.indexOf('\n## ', 4));
ok('the prompt section names the one-tap import toggle', /import review[\s\S]*Use the card's own system prompt/i.test(sysSec));
ok('the prompt section names the editor chip', sysSec.indexOf('Use the card’s own prompt') !== -1);

console.log('\n' + (fail ? 'FAILED' : 'ok') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exitCode = fail ? 1 : 0;
