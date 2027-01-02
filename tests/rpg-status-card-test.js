#!/usr/bin/env node
/* Status card: card style, rank source and rank table from the card, ledger
   defaults and validation, the badge rule, the fixed card data, and the view's
   safe rendering (escaped text, fixed style names, no HTML from a card).

   Usage: node tests/rpg-status-card-test.js
*/
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.join(__dirname, '..');
const JS = path.join(root, 'horde-studio-mobile', 'js');

var uidN = 0;
var sb = {
  console: console, JSON: JSON, Math: Math, Date: Date, Promise: Promise, Object: Object,
  Array: Array, String: String, Number: Number, Boolean: Boolean, RegExp: RegExp, Error: Error,
  setTimeout: setTimeout, clearTimeout: clearTimeout, setInterval: setInterval, clearInterval: clearInterval,
  isNaN: isNaN, parseFloat: parseFloat, parseInt: parseInt, isFinite: isFinite,
  TextEncoder: TextEncoder,
  localStorage: { getItem: function () { return null; }, setItem: function () {}, removeItem: function () {} },
  location: { hostname: 'localhost', origin: 'http://localhost', href: 'http://localhost/' },
  navigator: { userAgent: 'node' },
  fetch: function () { return Promise.reject(new Error('offline')); },
  IDB: { getAll: function () { return Promise.resolve([]); }, put: function () { return Promise.resolve(); }, del: function () { return Promise.resolve(); } },
  UI: {
    uid: function (p) { return p + (++uidN); },
    esc: function (v) { return String(v == null ? '' : v); },
    icon: function () { return ''; },
    toast: function () {}, download: function () {},
    sheet: function () { return Promise.resolve(null); },
    confirm: function () { return Promise.resolve(true); },
    input: function () { return Promise.resolve(null); },
    md: function (v) { return String(v || ''); }
  },
  Views: { normalizeDataUrl: function (v) { return Promise.resolve(v); }, normalizeCardImages: function (v) { return Promise.resolve(v); } },
  VH: { defaults: function () { return {}; } },
  document: { querySelector: function () { return null; }, querySelectorAll: function () { return []; }, addEventListener: function () {} }
};
sb.window = sb; sb.global = sb;
vm.runInNewContext(fs.readFileSync(path.join(JS, 'api.js'), 'utf8'), sb, { filename: 'api.js' });
vm.runInNewContext(fs.readFileSync(path.join(JS, 'store.js'), 'utf8'), sb, { filename: 'store.js' });
var API = sb.API, Store = sb.Store;
function same(a, b, msg) { assert.strictEqual(JSON.stringify(a), JSON.stringify(b), msg); }

function v2(hx) {
  return { spec: 'chara_card_v2', spec_version: '2.0', name: 'Wren',
    data: { name: 'Wren', description: 'Quiet.', first_mes: 'Hello.', mes_example: '',
      extensions: { horde_studio: hx } } };
}

/* ---- 1. style and rank source names ---- */
same(API.rpgStatusStyle('dark'), 'dark');
same(API.rpgStatusStyle('Dusk'), 'dusk');
same(API.rpgStatusStyle(' compact '), 'compact');
same(API.rpgStatusStyle('light'), '', 'the removed light style is not accepted');
same(API.rpgStatusStyle(''), '');
same(API.rpgStatusStyle(null), '');
same(API.rpgStatusStyle(7), '');
same(API.rpgRankSource('level'), 'level');
same(API.rpgRankSource('level_table'), 'level_table');
same(API.rpgRankSource('none'), 'none');
same(API.rpgRankSource('other'), '');
same(API.rpgRankSource(undefined), '');

/* ---- 2. rank table rows ---- */
same(API.rpgRankRows('3: Adept\n1: Novice'), [{ minLevel: 1, label: 'Novice' }, { minLevel: 3, label: 'Adept' }],
  'lines are trimmed, sorted by level');
same(API.rpgRankRows([{ minLevel: 2, label: '  Adept  ' }, { minLevel: 2, label: 'Other' },
  { minLevel: 0, label: 'Bad' }, { minLevel: 1.5, label: 'Bad' }, { minLevel: 4, label: '' },
  { minLevel: 5, label: 'A'.repeat(60) }]), [{ minLevel: 2, label: 'Adept' }, { minLevel: 5, label: 'A'.repeat(40) }],
  'objects work too: duplicate levels keep the first row, bad rows drop, labels cut at 40');
assert.strictEqual(API.rpgRankRows(Array.apply(null, Array(30)).map(function (_, i) { return (i + 1) + ': R' + i; })).length, 24,
  'at most 24 rows are kept');
same(API.rpgRankRowsInput([{ minLevel: 3, label: 'Adept' }, { minLevel: 1, label: 'Novice' }]),
  '1: Novice\n3: Adept', 'the sheet text round-trips');
same(API.rpgRankRows('not a row\n: nope\n7:'), [], 'unreadable lines are dropped');

/* ---- 3. badge rule ---- */
assert.strictEqual(API.rpgRankLabel('level', [], '2', 'E,D,C'), 'D', 'level uses the chat skill ranks');
assert.strictEqual(API.rpgRankLabel('level', [], '9', 'E,D'), '', 'past the rank list is no badge');
assert.strictEqual(API.rpgRankLabel('level', [], 'Apprentice', 'E,D'), '', 'a word level is no badge');
assert.strictEqual(API.rpgRankLabel('level_table', [{ minLevel: 1, label: 'Novice' }, { minLevel: 3, label: 'Adept' }], '4', ''),
  'Adept', 'the highest row at or below the level wins');
assert.strictEqual(API.rpgRankLabel('level_table', [{ minLevel: 1, label: 'Novice' }, { minLevel: 3, label: 'Adept' }], '3', ''),
  'Adept', 'a row exactly at the level counts');
assert.strictEqual(API.rpgRankLabel('level_table', [{ minLevel: 1, label: 'Novice' }, { minLevel: 3, label: 'Adept' }], '2', ''),
  'Novice', 'below the next row the lower label stands');
assert.strictEqual(API.rpgRankLabel('level_table', [{ minLevel: 3, label: 'Adept' }], '2', ''), '',
  'below every row is no badge');
assert.strictEqual(API.rpgRankLabel('none', [{ minLevel: 1, label: 'Novice' }], '4', 'E,D,C,D'), '',
  'none never shows a badge');
assert.strictEqual(API.rpgRankLabel('', [], '2', 'E,D'), 'D', 'absent source falls back to level');

/* ---- 4. the card gives the defaults; the chat owns them ---- */
same(API.rpgCardCurves({ status_card: { style: 'dusk' } }), { level: '', skill: '', statusStyle: 'dusk' });
same(API.rpgCardCurves({ status_card: { style: 'light', rank_source: 'bogus', ranks: 'bad' } }), { level: '', skill: '' },
  'unknown values are ignored and give no default');
same(API.rpgCardCurves({ status_card: { style: 'compact', rank_source: 'level_table', ranks: [{ minLevel: 1, label: 'Novice' }, { minLevel: 3, label: 'Adept' }] } }),
  { level: '', skill: '', statusStyle: 'compact', rankSource: 'level_table', rankRows: [{ minLevel: 1, label: 'Novice' }, { minLevel: 3, label: 'Adept' }] });
same(API.rpgCurveStatus({ statusStyle: 'dusk' }),
  { enabled: false, rule: 'manual', skillRule: '100', statusStyle: 'dusk' },
  'a style alone seeds a new chat');
same(API.rpgCurveStatus({ rankSource: 'level_table', rankRows: [{ minLevel: 1, label: 'Novice' }] }),
  { enabled: false, rule: 'manual', skillRule: '100', rankSource: 'level_table', rankRows: [{ minLevel: 1, label: 'Novice' }] });
assert.strictEqual(API.rpgCurveStatus({ statusStyle: 'light' }), null, 'an invalid style is no seed by itself');

const ch = Store.cardToCharacter(v2({ status_card: { style: 'dusk', rank_source: 'level_table', ranks: [{ minLevel: 3, label: 'Adept' }] } }));
same(ch.rpgCurves, { level: '', skill: '', statusStyle: 'dusk', rankSource: 'level_table', rankRows: [{ minLevel: 3, label: 'Adept' }] });
Store.characters = [ch];
const seeded = Store.newSession(ch.id, 'New chat');
same(seeded.rpgStatus, { enabled: false, rule: 'manual', skillRule: '100', statusStyle: 'dusk', rankSource: 'level_table', rankRows: [{ minLevel: 3, label: 'Adept' }] },
  'a new chat inherits the card style and rank table with tracking still off');
const legacy = Object.assign({}, ch, { rpgCurves: null });
Store.characters = [legacy];
assert.strictEqual(Store.newSession(legacy.id, 'Legacy').rpgStatus.statusStyle, 'dusk',
  'an older character reads the style from its stored card copy');
const out = Store.characterToCard(ch);
same(out.data.extensions.horde_studio.status_card.style, 'dusk', 'the card keeps its own style on export');
assert(!('rpgCurves' in out.data.extensions.horde_studio) && !('statusStyle' in out.data),
  'runtime fields do not leak into the exported card');

/* ---- 5. ledger defaults, validation and the view ---- */
const base = API.rpgNormalize({ enabled: true, level: '1', xp: 0 });
assert.strictEqual(base.statusStyle, 'dark', 'default style is dark');
assert.strictEqual(base.rankSource, 'level', 'default rank source is level');
same(base.rankRows, []);
assert.strictEqual(API.rpgNormalize({ statusStyle: 'light' }).statusStyle, 'dark', 'unknown style falls back to dark');
assert.strictEqual(API.rpgNormalize({ rankSource: 'bogus' }).rankSource, 'level');
same(API.rpgNormalize({ statusStyle: 'DUSK', rankSource: 'NONE' }).statusStyle, 'dusk');
assert.strictEqual(API.rpgNormalize({ rankSource: 'NONE' }).rankSource, 'none');
same(API.rpgNormalize({ rankRows: 'bad\n2: Adept' }).rankRows, [{ minLevel: 2, label: 'Adept' }]);

const vLevel = API.rpgView({ enabled: true, level: '2', xp: 0, skillRanks: 'E,D,C', statusStyle: 'dusk' });
assert.strictEqual(vLevel.style, 'dusk');
assert.strictEqual(vLevel.rank, 'D', 'level source shows the skill rank');
const vTable = API.rpgView({ enabled: true, level: '3', xp: 300, rule: '100',
  rankSource: 'level_table', rankRows: [{ minLevel: 1, label: 'Novice' }, { minLevel: 3, label: 'Adept' }], statusStyle: 'compact' });
assert.strictEqual(vTable.rank, 'Adept');
assert.strictEqual(vTable.style, 'compact');
assert.strictEqual(API.rpgView({ enabled: true, level: '3', xp: 300, rule: '100', rankSource: 'none', skillRanks: 'E,D,C' }).rank, '');

/* ---- 6. fixed card data ---- */
const card = API.rpgStatusCard(API.rpgView({
  enabled: true, xp: 320, rule: '100 x1.5', attributes: { Might: '12', Grit: '7' },
  skills: [{ name: 'Tracking', xp: 40 }, { name: 'Swordsmanship', xp: 60 }],
  effects: [{ name: 'Bleeding', turns: 2 }, { name: 'Shielded' }],
  statusStyle: 'dusk', rankSource: 'level_table', rankRows: [{ minLevel: 1, label: 'Adept' }]
}), '  Wanderer  ');
assert(card, 'a view becomes card data');
assert.strictEqual(card.name, 'Wanderer');
assert.strictEqual(card.style, 'dusk');
assert.strictEqual(card.rank, 'Adept');
same(card.attributes, [{ name: 'Might', value: '12' }, { name: 'Grit', value: '7' }]);
assert.strictEqual(card.skills.length, 2);
assert.strictEqual(card.skills[0].name, 'Tracking');
assert.strictEqual(card.skills[0].xp, 40);
assert.strictEqual(typeof card.skills[0].pct, 'number');
same(card.effects, [{ name: 'Bleeding', turns: 2 }, { name: 'Shielded', turns: 0 }]);
assert.strictEqual(card.xp, 320);
assert.strictEqual(typeof card.nextAt, 'number');
assert.strictEqual(card.toNext, card.nextAt - 320);
assert.strictEqual(API.rpgStatusCard(null, 'x'), null);
const plain = API.rpgStatusCard(API.rpgView({ enabled: true, level: '1', xp: 0 }), '');
assert.strictEqual(plain.style, 'dark');
assert.strictEqual(plain.rank, '');
same(plain.effects, []);
const named = API.rpgStatusCard(API.rpgView({ enabled: true, level: '1', xp: 0 }), 'N'.repeat(80));
assert.strictEqual(named.name.length, 60, 'the card name is cut at 60 characters');

/* ---- 7. the view draws fixed HTML and escapes every string ---- */
const viewsSrc = fs.readFileSync(path.join(JS, 'views.js'), 'utf8');
const appSrc = fs.readFileSync(path.join(JS, 'app.js'), 'utf8');
const cssSrc = fs.readFileSync(path.join(root, 'horde-studio-mobile', 'css', 'app.css'), 'utf8');
const htmlSrc = fs.readFileSync(path.join(root, 'horde-studio-mobile', 'index.html'), 'utf8');
const cardFn = viewsSrc.slice(viewsSrc.indexOf('Views.rpgCard = function'), viewsSrc.indexOf('Views.rpgHud = function'));
assert(cardFn.length > 200, 'Views.rpgCard exists');
assert(cardFn.includes("el.className = 'rpg-card s-' + card.style"), 'the style class comes from the fixed card data');
assert(cardFn.includes('esc(card.name'), 'the name is escaped');
assert(cardFn.includes('esc(a.name)') && cardFn.includes('esc(a.value)'), 'attributes are escaped');
assert(cardFn.includes('esc(sk.name)') && cardFn.includes('esc(sk.label)'), 'skills are escaped');
assert(cardFn.includes('esc(e.name)'), 'effects are escaped');
assert(cardFn.includes("sSet.rpgCard !== true"), 'the card is hidden unless the player turned it on');
assert(!/innerHTML\s*=\s*(card|v|st)\./.test(cardFn), 'no raw card data goes to innerHTML');
assert(cssSrc.includes('.rpg-card.s-dark') && cssSrc.includes('.rpg-card.s-dusk') && cssSrc.includes('.rpg-card.s-compact'),
  'the three fixed styles are in the stylesheet');
assert(!cssSrc.includes('.rpg-card.s-light'), 'the light style is gone');
assert(htmlSrc.includes('id="rpg-card"'), 'the chat screen has a card slot');
assert(appSrc.includes("'#rpg-card-style'") && appSrc.includes("'#rpg-rank-source'") && appSrc.includes('rankRows: result.rankRows'),
  'the sheet picks style and rank source and saves the rank table');
const storeSrc = fs.readFileSync(path.join(JS, 'store.js'), 'utf8');
assert(/rpgCard:\s*false/.test(storeSrc), 'the card is off by default');
assert(viewsSrc.includes('Views.rpgCard(session, messages)') || viewsSrc.includes('if (Views.rpgCard) Views.rpgCard(session, messages)'),
  'the progress bar refresh also refreshes the card');

console.log('rpg-status-card-test: style, rank source, rank rows, card data and safe rendering pass');
