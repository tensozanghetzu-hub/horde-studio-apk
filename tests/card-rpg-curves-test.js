#!/usr/bin/env node
/* v1.48.66: a card may give the two default curves for the RPG sheet —
   `extensions.horde_studio.level_curve` and `extensions.horde_studio.skill_curve`.
   The app keeps them on the character at import. A chat started from that
   character opens its RPG sheet on those curves, with tracking still off. The
   player edits the curves in the sheet, and that edit stays with that chat.
   An absent or unreadable value keeps today's default (`manual` for the main
   curve, 100 XP per level for skills), existing chats are never changed, and
   the old top-level `hs_rpg.level_curve` key is still read by nothing.

   The sheet edit itself is driven in rpg-progression-test.js, against the real
   App.rpgStatusSheet.

   Usage: node tests/card-rpg-curves-test.js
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

function v2(hx, extra) {
  var data = { name: 'Wren', description: 'Quiet.', first_mes: 'Hello.', mes_example: '' };
  if (hx !== undefined) data.extensions = { horde_studio: hx };
  return Object.assign({ spec: 'chara_card_v2', spec_version: '2.0', name: 'Wren', data: data }, extra || {});
}
function v3(hx) {
  return { spec: 'chara_card_v3', spec_version: '3.0', name: 'Wren',
    data: { name: 'Wren', description: 'Quiet.', first_mes: 'Hello.', mes_example: '', extensions: { horde_studio: hx } } };
}

/* ---- 1. reading the two card fields: same grammar, 80-character bound ---- */
const both = API.rpgCardCurves({ level_curve: '100 x1.5', skill_curve: '10,20,40,80,160' });
same(both, { level: '100 x1.5', skill: '10,20,40,80,160' });
same(API.rpgCardCurves({ level_curve: '100', skill_curve: '100 x1.5' }), { level: '100', skill: '100 x1.5' });
same(API.rpgCardCurves({ level_curve: '100 x1.50 max:20', skill_curve: '100 x1.5 max:20' }),
  { level: '100 x1.5 max:20', skill: '100 x1.5' }, 'stored in the sheet\'s own grammar; the skill cap is not a skill setting');
same(API.rpgCardCurves({ level_curve: 'max:20' }), { level: 'max:20', skill: '' },
  'a main per-turn cap on its own is a level-curve setting the sheet accepts');
same(API.rpgCardCurves({ level_curve: '10,20,40', skill_curve: '10,20,40' }),
  { level: '10,20,40', skill: '10,20,40' });

/* Absent, unreadable, wrong-shaped or over-long values are no default: today's stands. */
same(API.rpgCardCurves(undefined), { level: '', skill: '' });
same(API.rpgCardCurves(null), { level: '', skill: '' });
same(API.rpgCardCurves('100'), { level: '', skill: '' });
same(API.rpgCardCurves([]), { level: '', skill: '' });
same(API.rpgCardCurves({ level_curve: 'manual', skill_curve: 'manual' }), { level: '', skill: '' },
  'manual is no level curve and is not a skill curve');
same(API.rpgCardCurves({ level_curve: 'nonsense', skill_curve: 'wary x2' }), { level: '', skill: '' });
same(API.rpgCardCurves({ level_curve: 'manual max:20', skill_curve: 'max:20' }), { level: 'max:20', skill: '' },
  'manual with a cap is valid for the main curve only');
same(API.rpgCardCurves({ level_curve: 100, skill_curve: { x: 1 } }), { level: '100', skill: '' });
const long = '1' + '0'.repeat(80);
same(API.rpgCardCurves({ level_curve: long, skill_curve: long }), { level: '', skill: '' },
  'past the sheet input\'s 80 characters is ignored, not cut');
same(API.rpgCardCurves({ level_curve: '  100  ', skill_curve: '' }), { level: '100', skill: '' }, 'spaces around a curve are trimmed');
same(API.rpgCardCurves({ level_curve: '  ' + '100'.repeat(27) + '  ', skill_curve: '' }), { level: '', skill: '' },
  '81 characters even after trimming is still past the bound');

/* ---- 2. the status seed a new chat starts on ---- */
assert.strictEqual(API.rpgCurveStatus({ level: '', skill: '' }), null, 'no curves, no seed');
assert.strictEqual(API.rpgCurveStatus(null), null);
same(API.rpgCurveStatus({ level: '100 x1.5', skill: '10,20,40,80,160' }),
  { enabled: false, rule: '100 x1.5', skillRule: '10,20,40,80,160' });
same(API.rpgCurveStatus({ level: '', skill: '50,100' }), { enabled: false, rule: 'manual', skillRule: '50,100' });
same(API.rpgCurveStatus({ level: '100', skill: '' }), { enabled: false, rule: '100', skillRule: '100' });

const seeded = API.rpgNormalize(API.rpgCurveStatus({ level: '100 x1.5', skill: '10,20,40,80,160' }));
assert.strictEqual(seeded.rule.curve, 'geometric');
assert.strictEqual(seeded.skillRule.curve, 'table');
assert.strictEqual(seeded.skillRule.steps.join(','), '10,20,40,80,160');
const sv = API.rpgView(API.rpgCurveStatus({ level: '100 x1.5', skill: '10,20,40,80,160' }));
assert.strictEqual(API.rpgRuleInput(sv.rule), '100 x1.5', 'the sheet prints the card\'s curve in its own grammar');
assert.strictEqual(API.rpgRuleInput(sv.skillRule), '10,20,40,80,160');
assert.strictEqual(sv.skills.length, 0);

/* A seeded chat is still OFF: the model is told nothing until the player saves the sheet. */
assert.strictEqual(API.rpgStatusPrompt({ rpgStatus: API.rpgCurveStatus({ level: '100 x1.5', skill: '10,20,40,80,160' }) }), '',
  'tracking off means no ledger reaches the prompt');
const live = API.rpgStatusPrompt({ rpgStatus: API.rpgNormalize({ enabled: true, level: '1', xp: 0,
  rule: '100 x1.5', skillRule: '10,20,40,80,160', skills: [{ name: 'Tracking', xp: 10 }] }) });
assert(/Curve: 100 XP per level, each one ×1\.5 the last/.test(live), live.split('\n').filter(function (l) { return /^Curve:/.test(l); })[0]);
assert(/Skill curve: steps of 10, 20, 40, 80, 160/.test(live), live.split('\n').filter(function (l) { return /^Skills:/.test(l); })[0]);
assert(/"level":"2"/.test(live), 'the card\'s skill curve derives the skill level in the prompt');

/* ---- 3. import keeps the curves on the character ---- */
const ch = Store.cardToCharacter(v2({ level_curve: '100 x1.5', skill_curve: '10,20,40,80,160', progression: 'One beat per reply.' }));
same(ch.rpgCurves, { level: '100 x1.5', skill: '10,20,40,80,160' });
assert.strictEqual(ch.directives.progression, 'One beat per reply.', 'the other authoring fields are unaffected');
assert.strictEqual(Store.cardToCharacter(v2()).rpgCurves, null, 'a card without the fields carries no default');
same(Store.cardToCharacter(v2({ level_curve: 'nonsense', skill_curve: 'manual' })).rpgCurves, null,
  'an unreadable value is no default');
same(Store.cardToCharacter(v2({ level_curve: '100' })).rpgCurves, { level: '100', skill: '' },
  'one valid field loads on its own; the other keeps today\'s default');
same(Store.cardToCharacter(v3({ level_curve: '50', skill_curve: '100 x1.5' })).rpgCurves,
  { level: '50', skill: '100 x1.5' }, 'V3 cards read the same field');
/* The old top-level key still does nothing. */
const oldKey = v2();
oldKey.hs_rpg = { level_curve: '100', skill_curve: '50' };
assert.strictEqual(Store.cardToCharacter(oldKey).rpgCurves, null, 'hs_rpg.level_curve is still read by nothing');
const oldKeyData = v3();
oldKeyData.data.hs_rpg = { level_curve: '100' };
assert.strictEqual(Store.cardToCharacter(oldKeyData).rpgCurves, null, 'the old key inside data is read by nothing either');

/* Export round trip: the card's own fields come back out untouched, and the
   character's runtime field never leaks into the card. */
const out = Store.characterToCard(ch);
assert.strictEqual(out.data.extensions.horde_studio.level_curve, '100 x1.5');
assert.strictEqual(out.data.extensions.horde_studio.skill_curve, '10,20,40,80,160');
assert.strictEqual(out.data.extensions.horde_studio.progression, 'One beat per reply.');
assert(!('rpgCurves' in out.data.extensions.horde_studio) && !('rpgCurves' in out.data),
  'the character\'s stored curves are not written into the card as a new key');
same(Store.cardToCharacter(out).rpgCurves, { level: '100 x1.5', skill: '10,20,40,80,160' },
  'a round trip through export and import keeps the defaults');

/* ---- 4. chat start loads the curves into the new chat's sheet ---- */
Store.characters = [ch];
const s1 = Store.newSession(ch.id, 'New chat');
same(s1.rpgStatus, { enabled: false, rule: '100 x1.5', skillRule: '10,20,40,80,160' });
assert.notStrictEqual(s1.rpgStatus, ch.rpgCurves, 'the chat owns its own copy');

const plain = Store.cardToCharacter(v2());
Store.characters = [plain];
assert.strictEqual(Store.newSession(plain.id, 'New chat').rpgStatus, null, 'a plain card keeps today\'s null ledger');

/* The player's edit in one chat stays with that chat; the next chat from the
   same character opens on the card's defaults again. */
Store.characters = [ch];
const edited = API.rpgNormalize(Object.assign({}, s1.rpgStatus, { enabled: true, rule: '100', skillRule: '100' }));
assert.strictEqual(edited.rule.step, 100);
const s2 = Store.newSession(ch.id, 'Second chat');
same(s2.rpgStatus, { enabled: false, rule: '100 x1.5', skillRule: '10,20,40,80,160' });
same(ch.rpgCurves, { level: '100 x1.5', skill: '10,20,40,80,160' }, 'the character keeps the card\'s values');

/* A card whose extensions sat at the top level of the stored copy is read too. */
const legacyTop = { id: 'c-legacy-top', rpgCurves: null,
  cardSource: { top: { extensions: { horde_studio: { level_curve: '50', skill_curve: '100,200' } } }, body: {} } };
Store.characters = [legacyTop];
same(Store.newSession('c-legacy-top', 'Old character, new chat').rpgStatus,
  { enabled: false, rule: '50', skillRule: '100,200' });

/* A character imported before the fields existed carries no `rpgCurves`; its
   preserved card copy still gives a new chat the defaults, with `data` winning. */
const legacy = Object.assign({}, ch, { rpgCurves: null });
Store.characters = [legacy];
same(Store.newSession(legacy.id, 'Legacy chat').rpgStatus,
  { enabled: false, rule: '100 x1.5', skillRule: '10,20,40,80,160' });

/* A character with neither the field nor a card copy keeps today's ledger. */
Store.characters = [{ id: 'c-hand', name: 'Hand-made', rpgCurves: null }];
assert.strictEqual(Store.newSession('c-hand', 'Hand-made chat').rpgStatus, null);

/* ---- 4b. v1.48.66: skill_ranks and a capped skill_curve travel together ---- */
same(API.rpgCardCurves({ level_curve: '100', skill_curve: '10,20,40,80,160 cap:6', skill_ranks: 'E,D,C,B,A,S' }),
  { level: '100', skill: '10,20,40,80,160 cap:6', ranks: 'E,D,C,B,A,S' });
same(API.rpgCurveStatus({ level: '', skill: '10,20,40,80,160 cap:6', ranks: 'E,D,C,B,A,S' }),
  { enabled: false, rule: 'manual', skillRule: '10,20,40,80,160 cap:6', skillRanks: 'E,D,C,B,A,S' });
const ranked = Store.cardToCharacter(v2({ skill_curve: '10,20,40,80,160 cap:6', skill_ranks: 'E,D,C,B,A,S' }));
same(ranked.rpgCurves, { level: '', skill: '10,20,40,80,160 cap:6', ranks: 'E,D,C,B,A,S' });
Store.characters = [ranked];
same(Store.newSession(ranked.id, 'Ranked chat').rpgStatus,
  { enabled: false, rule: 'manual', skillRule: '10,20,40,80,160 cap:6', skillRanks: 'E,D,C,B,A,S' });
const rankedOut = Store.characterToCard(ranked);
assert.strictEqual(rankedOut.data.extensions.horde_studio.skill_ranks, 'E,D,C,B,A,S');

/* ---- 5. the sheet's two fields stay editable and say where they come from ---- */
const appSrc = fs.readFileSync(path.join(JS, 'app.js'), 'utf8');
assert(appSrc.indexOf('Store.characterRpgCurves(c)') !== -1, 'App.newChat seeds a chat from the character\'s curves');
assert(!/id="rpg-rule"[^>]*readonly/.test(appSrc) && !/id="rpg-skill-rule"[^>]*readonly/.test(appSrc),
  'both curve fields are editable in the sheet');

console.log('card-rpg-curves-test: card curve fields, import, export, chat-start seeding, legacy fallback and prompt pass');
