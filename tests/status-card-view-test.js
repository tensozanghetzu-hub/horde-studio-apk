#!/usr/bin/env node
/* The status card view is rendered against a stub DOM: the real views.js and
   api.js run, and the HTML that comes out is read back. Covers the switch,
   the fixed style class, escaped text, the turn countdown in the card, and
   the hide button.

   Usage: node tests/status-card-view-test.js
*/
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.join(__dirname, '..');
const JS = path.join(root, 'horde-studio-mobile', 'js');

/* The app's own escape rule, copied from ui.js: the stub must escape the same
   way the phone does or the escaping check proves nothing. */
function esc(s) {
  if (s === null || s === undefined) return '';
  return String(s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

var pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('  ok   ' + name); }
  else { fail++; console.log('  FAIL ' + name + (extra !== undefined ? '  -> ' + extra : '')); }
}
function html(x) { return String(x || ''); }

/* A stub DOM with only the nodes views.js asks for. A node answers a child
   selector only when its own innerHTML holds that marker, so "the button was
   not rendered" reads as null instead of an empty node. */
function makeNode(name) {
  var kids = {};
  var node = {
    name: name, innerHTML: '', textContent: '', className: '', hidden: true, onclick: null
  };
  node.querySelector = function (sel) {
    var marker = String(sel).replace(/^\[|\]$/g, '');
    if (node.innerHTML.indexOf(marker + '=') === -1 && node.innerHTML.indexOf(marker) === -1) return null;
    if (!kids[marker]) kids[marker] = { onclick: null, hidden: false, innerHTML: '' };
    return kids[marker];
  };
  node.child = function (sel) { return node.querySelector(sel); };
  return node;
}

function viewEnv() {
  var card = makeNode('card');
  var hud = makeNode('hud');
  var saved = [], toasts = [];
  var settings = { rpgCard: true };
  var characters = [];
  var sb = {
    console: console, JSON: JSON, Math: Math, Date: Date, Promise: Promise, Object: Object,
    Array: Array, String: String, Number: Number, Boolean: Boolean, RegExp: RegExp, Error: Error,
    isNaN: isNaN, parseFloat: parseFloat, parseInt: parseInt, isFinite: isFinite,
    TextEncoder: TextEncoder, setTimeout: setTimeout, clearTimeout: clearTimeout,
    setInterval: setInterval, clearInterval: clearInterval,
    navigator: { userAgent: 'node' }, location: { hostname: 'localhost', origin: 'http://localhost', href: 'http://localhost/' },
    localStorage: { getItem: function () { return null; }, setItem: function () {}, removeItem: function () {} },
    fetch: function () { return Promise.reject(new Error('offline')); },
    IDB: { getAll: function () { return Promise.resolve([]); }, put: function () { return Promise.resolve(); }, del: function () { return Promise.resolve(); } },
    requestAnimationFrame: function () { return 0; }, btoa: function () { return ''; }, Image: function () {},
    document: {
      addEventListener: function () {}, removeEventListener: function () {},
      querySelector: function (sel) {
        if (sel === '#rpg-card') return card;
        if (sel === '#rpg-hud') return hud;
        return null;
      },
      querySelectorAll: function () { return []; }
    },
    UI: {
      esc: esc, md: function (v) { return String(v || ''); }, icon: function () { return ''; },
      toast: function (m) { toasts.push(String(m)); }
    },
    VH: { defaults: function () { return {}; } },
    Views: { normalizeDataUrl: function (v) { return Promise.resolve(v); }, normalizeCardImages: function (v) { return Promise.resolve(v); } }
  };
  sb.Store = {
    settings: settings, characters: characters,
    saveSettings: function (patch) { Object.assign(settings, patch); saved.push(patch); }
  };
  sb.window = sb; sb.global = sb;
  vm.runInNewContext(fs.readFileSync(path.join(JS, 'api.js'), 'utf8'), sb, { filename: 'api.js' });
  vm.runInNewContext(fs.readFileSync(path.join(JS, 'views.js'), 'utf8'), sb, { filename: 'views.js' });
  return {
    sb: sb, API: sb.API, Views: sb.Views, card: card, hud: hud,
    settings: settings, saved: saved, toasts: toasts, characters: characters,
    reset: function () { card.innerHTML = ''; card.className = ''; card.hidden = true; saved.length = 0; toasts.length = 0; }
  };
}

function turns(n) {
  var rows = [];
  for (var i = 1; i <= n; i++) {
    rows.push({ id: 'u' + i, role: 'user', text: 'player ' + i });
    rows.push({ id: 'a' + i, role: 'assistant', text: 'reply ' + i });
  }
  return rows;
}

var env = viewEnv();
var API = env.API;
assert(API && API.rpgStatusCard && env.Views && env.Views.rpgCard, 'api.js and views.js load against the stub DOM');

/* The sample chat: 3 player turns, level from the curve, one timed effect
   anchored at turn 2 (so 1 turn left), one already spent. */
function sample(over) {
  return Object.assign({
    id: 's1', charId: 'c1', title: 'Gate',
    rpgStatus: {
      enabled: true, level: '1', xp: 320, rule: '100 x1.5', skillRule: '100',
      attributes: { Might: '12', Wits: '14' },
      skills: [{ name: 'Tracking', xp: 40 }, { name: 'Swordsmanship', xp: 60 }],
      skillRanks: 'E,D,C',
      effects: [{ name: 'Bleeding', turns: 2, at: 2 }, { name: 'Marked', turns: 1, at: 1 }, { name: 'Shielded' }],
      statusStyle: 'dusk', rankSource: 'level_table',
      rankRows: [{ minLevel: 1, label: 'Novice' }, { minLevel: 3, label: 'Adept' }],
      suggestionsEnabled: true
    }
  }, over || {});
}
var rows = turns(3);
env.characters.push({ id: 'c1', name: 'Wren' });
var expected = API.rpgStatusCard(
  API.rpgView(API.rpgLedger(sample().rpgStatus, rows).status, API.rpgTurnCount(rows)),
  'Wren');

console.log('\nthe switch: hidden unless the player turned it on and tracking is on');
env.settings.rpgCard = false;
env.Views.rpgCard(sample(), rows);
ok('card switch off: nothing is drawn', env.card.hidden === true && env.card.innerHTML === '', JSON.stringify(env.card.innerHTML.slice(0, 60)));
env.settings.rpgCard = true;
env.Views.rpgCard(sample({ rpgStatus: Object.assign({}, sample().rpgStatus, { enabled: false }) }), rows);
ok('tracking off: nothing is drawn even with the switch on', env.card.hidden === true && env.card.innerHTML === '');
env.Views.rpgCard(null, rows);
ok('no session: nothing is drawn', env.card.hidden === true);
env.Views.rpgCard(sample({ rpgStatus: { enabled: true } }), []);
ok('an empty sheet still draws a card with defaults', env.card.hidden === false && env.card.className === 'rpg-card s-dark',
  env.card.className);

console.log('\nthe card renders from the ledger');
env.reset();
env.settings.rpgCard = true;
env.Views.rpgHud(sample(), rows);   /* the chat refresh path draws the card too */
var out = html(env.card.innerHTML);
ok('the refresh path draws the card', env.card.hidden === false && out.length > 100);
ok('the style class is the chat\'s style name', env.card.className === 'rpg-card s-dusk', env.card.className);
ok('the character name is shown', out.indexOf('<span class="rc-name">Wren</span>') !== -1, out.slice(0, 120));
ok('the rank badge comes from the level table', out.indexOf('<span class="rc-rank">Adept</span>') !== -1);
ok('the level is the one the curve gives', expected.level === '3' && out.indexOf('<small>Lv</small>3</span>') !== -1, expected.level);
ok('the XP line shows the total and the next threshold', out.indexOf('320 / 475 XP') !== -1, expected.nextAt);
ok('the XP bar width is a whole percent of the level', /class="rc-bar"><i style="width:\d+%"><\/i><\/div>/.test(out));
ok('the remaining XP line is shown', out.indexOf('155 XP to next level') !== -1);
ok('both attributes are drawn', out.indexOf('<span>Might</span><b>12</b>') !== -1 && out.indexOf('<span>Wits</span><b>14</b>') !== -1);
ok('skills show the rank letter and the XP into the rank',
  out.indexOf('Tracking <b>E</b>') !== -1 && out.indexOf('>40/100<') !== -1 && out.indexOf('Swordsmanship <b>E</b>') !== -1);

console.log('\ntimed effects in the card count down with the chat');
ok('a timed effect shows the turns it has left', out.indexOf('Bleeding<span class="rc-turns">1 turn</span>') !== -1,
  (out.match(/Bleeding[^<]*<[^>]*>[^<]*/g) || [''])[0]);
ok('an unlimited effect has no turn label', /Shielded<\/span>/.test(out) && out.indexOf('Shielded<span') === -1);
ok('a spent effect is not in the card', out.indexOf('Marked') === -1);
var later = env.sb.Views.rpgCard(sample(), turns(4));
var out4 = html(env.card.innerHTML);
ok('one more turn later the effect is gone', out4.indexOf('Bleeding') === -1, (out4.match(/Bleeding[^<]*/g) || [''])[0]);
env.reset();
env.Views.rpgCard(sample({ rpgStatus: Object.assign({}, sample().rpgStatus, { effects: [] }) }), rows);
ok('an empty effect list says None', env.card.innerHTML.indexOf('<span class="rc-fx-none">None</span>') !== -1);

console.log('\nthe fixed style list holds, whatever the sheet says');
env.reset();
env.Views.rpgCard(sample({ rpgStatus: Object.assign({}, sample().rpgStatus, { statusStyle: 'light' }) }), rows);
ok('a style outside the list falls back to dark', env.card.className === 'rpg-card s-dark', env.card.className);
env.Views.rpgCard(sample({ rpgStatus: Object.assign({}, sample().rpgStatus, { statusStyle: 'compact' }) }), rows);
ok('compact is applied by name', env.card.className === 'rpg-card s-compact', env.card.className);

console.log('\nevery string from the ledger or the card is escaped');
env.reset();
var hostileSession = sample({
  charId: 'c-h',
  rpgStatus: Object.assign({}, sample().rpgStatus, {
    attributes: { '<b>Might</b>': '<script>alert(1)</script>' },
    skills: [{ name: 'A & "B"', xp: 40 }],
    effects: [{ name: 'Evil <i>', turns: 2, at: 2 }],
    rankRows: [{ minLevel: 1, label: '<svg onload=1>' }],
    skillRanks: 'E,D,C'
  })
});
env.characters.push({ id: 'c-h', name: '<img src=x onerror=1>' });
env.Views.rpgCard(hostileSession, rows);
var evil = html(env.card.innerHTML);
ok('the name is escaped', evil.indexOf('&lt;img src=x onerror=1&gt;') !== -1 && evil.indexOf('<img src=x') === -1,
  evil.slice(0, 140));
ok('attribute names and values are escaped', evil.indexOf('&lt;b&gt;Might&lt;/b&gt;') !== -1 &&
  evil.indexOf('&lt;script&gt;alert(1)&lt;/script&gt;') !== -1 && evil.indexOf('<script>') === -1);
ok('skill names are escaped', evil.indexOf('A &amp; &quot;B&quot;') !== -1);
ok('effect names are escaped', evil.indexOf('Evil &lt;i&gt;') !== -1 && evil.indexOf('Evil <i>') === -1);
ok('rank labels are escaped', evil.indexOf('&lt;svg onload=1&gt;') !== -1 && evil.indexOf('<svg onload=1>') === -1);

console.log('\nthe hide button turns the card off');
env.reset();
env.settings.rpgCard = true;
env.Views.rpgCard(sample(), rows);
var hideBtn = env.card.child('[data-rpg-card-hide]');
ok('the hide button is drawn', !!hideBtn && typeof hideBtn.onclick === 'function');
if (hideBtn && hideBtn.onclick) hideBtn.onclick();
ok('the tap saves the switch as off', env.saved.some(function (p) { return p && p.rpgCard === false; }), JSON.stringify(env.saved));
ok('the card is hidden at once', env.card.hidden === true && env.card.innerHTML === '');
ok('and the player is told where to turn it back on', env.toasts.some(function (t) { return /turn it back on in RPG status/.test(t); }));

console.log('\n' + (fail ? 'FAILED — ' : 'ok — ') + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
