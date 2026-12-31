#!/usr/bin/env node
/* v1.48.68: attributes can carry training XP. A card with only an attribute
   progression system sets `extensions.horde_studio.attribute_curve`; a new chat
   opens on it. With the curve set, an `attribute_xp` proposal moves one whole-
   number attribute's training XP, the player approves it, and the app computes
   the attribute's level from that XP and the curve and writes base + level - 1
   as the attribute's number. The sheet and prompt read the same curve and the
   same derived level. No curve (`manual`, the default) means no attribute
   training and old chats never change.

   Usage: node tests/rpg-attributes-test.js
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

function apply(status, changes, opts) {
  return API.rpgApplyUpdate(Object.assign({ enabled: true, level: '1', xp: 0, rule: 'manual' }, status), changes, opts || {});
}
function tag(changes) {
  return API.parseRpgUpdate('<rpg_update>' + JSON.stringify({ reason: 'r', changes: changes }) + '</rpg_update>');
}
function v2(hx) {
  var data = { name: 'Wren', description: 'Quiet.', first_mes: 'Hello.', mes_example: '' };
  if (hx !== undefined) data.extensions = { horde_studio: hx };
  return { spec: 'chara_card_v2', spec_version: '2.0', name: 'Wren', data: data };
}

/* ---- 1. defaults: no attribute curve means no attribute training ---- */
assert.strictEqual(API.rpgStatusDefaults().attrRule, 'manual', 'attribute training is off by default');
same(API.rpgStatusDefaults().attrXp, []);
var off = API.rpgNormalize({});
assert.strictEqual(off.attrRule.curve, 'manual');
assert.strictEqual(off.attrXp.length, 0);
['manual', 'off', 'none', '', 'nonsense', 'wary x2'].forEach(function (r) {
  assert.strictEqual(API.rpgAttrRule(r).curve, 'manual', 'attribute rule ' + JSON.stringify(r) + ' is manual');
});
assert.strictEqual(API.rpgAttrRule('100').curve, 'linear');
assert.strictEqual(API.rpgAttrRule('100 x1.5').curve, 'geometric');
assert.strictEqual(API.rpgAttrRule('10,20,40,80,160').curve, 'table');
assert.strictEqual(API.rpgAttrRule('10,20,40,80,160 cap:6').cap, 6, 'an attribute curve takes cap:N');

/* ---- 2. the card field and the chat seed ---- */
same(API.rpgCardCurves({ attribute_curve: '100 x1.5' }), { level: '', skill: '', attr: '100 x1.5' });
same(API.rpgCardCurves({ attribute_curve: '10,20,40,80,160 cap:6' }), { level: '', skill: '', attr: '10,20,40,80,160 cap:6' });
same(API.rpgCardCurves({ attribute_curve: 'manual' }), { level: '', skill: '' }, 'manual is no attribute curve');
same(API.rpgCardCurves({ attribute_curve: '1'.padEnd(81, '0') }), { level: '', skill: '' }, 'past 80 characters is ignored');
same(API.rpgCurveStatus({ attr: '100' }), { enabled: false, rule: 'manual', skillRule: '100', attrRule: '100' });
const ch = Store.cardToCharacter(v2({ attribute_curve: '100 x1.5' }));
same(ch.rpgCurves, { level: '', skill: '', attr: '100 x1.5' });
Store.characters = [ch];
const seeded = Store.newSession(ch.id, 'Training chat');
same(seeded.rpgStatus, { enabled: false, rule: 'manual', skillRule: '100', attrRule: '100 x1.5' });
assert.strictEqual(API.rpgStatusPrompt({ rpgStatus: seeded.rpgStatus }), '', 'a seeded chat is still off');
const seededView = API.rpgView(seeded.rpgStatus);
assert.strictEqual(API.rpgRuleInput(seededView.attrRule), '100 x1.5');
const legacy = Object.assign({}, ch, { rpgCurves: null });
Store.characters = [legacy];
assert.strictEqual(Store.newSession(legacy.id, 'Legacy').rpgStatus.attrRule, '100 x1.5', 'the preserved card copy gives the fallback');
/* Export keeps the card field and never writes the runtime curves into it. */
const cardOut = Store.characterToCard(ch);
assert.strictEqual(cardOut.data.extensions.horde_studio.attribute_curve, '100 x1.5');
assert(!('rpgCurves' in cardOut.data.extensions.horde_studio));

/* ---- 3. parser: attribute_xp takes the same shape as skill_xp ---- */
var parsed = tag([{ field: 'attribute_xp', op: 'add', key: 'Strength', value: 25 }]);
assert(parsed && parsed.changes.length === 1);
assert.strictEqual(parsed.changes[0].field, 'attribute_xp');
assert.strictEqual(parsed.changes[0].key, 'Strength');
assert.strictEqual(parsed.changes[0].value, 25);
assert.strictEqual(tag([{ field: 'attribute_xp', op: 'set', key: 'Strength', value: 0 }]).changes[0].value, 0);
assert.strictEqual(tag([{ field: 'attribute_xp', op: 'add', key: 'Strength', value: -5 }]).changes[0].value, -5, 'a negative add lowers training XP');
assert.strictEqual(tag([{ field: 'attribute_xp', op: 'set', key: 'Strength', value: -5 }]), null, 'a negative set is refused');
assert.strictEqual(tag([{ field: 'attribute_xp', op: 'add', key: 'Strength', value: 1.5 }]), null, 'a fraction is refused');
assert.strictEqual(tag([{ field: 'attribute_xp', op: 'remove', key: 'Strength', value: 5 }]), null, 'attribute_xp has no remove op');
assert.strictEqual(tag([{ field: 'attribute_xp', op: 'add', key: '', value: 5 }]), null, 'no attribute name, no change');
assert.strictEqual(tag([{ field: 'attribute_xp', op: 'add', key: 'k'.repeat(60), value: 5 }]).changes[0].key.length, 48, 'the key is cut at 48');

/* ---- 4. applying training XP raises the attribute when it crosses the curve ---- */
var gym = apply({ attrRule: '100', attributes: { Strength: '8' } },
  [{ field: 'attribute_xp', op: 'add', key: 'Strength', value: 60 }], { at: 3, reason: 'Trained at the gym.' });
assert.strictEqual(gym.dropped.length, 0);
assert.strictEqual(gym.status.attributes.Strength, '8', 'below one threshold the number does not move');
assert.strictEqual(gym.status.attrXp[0].name, 'Strength');
assert.strictEqual(gym.status.attrXp[0].xp, 60);
assert.strictEqual(gym.status.attrXp[0].xpBase, 0);
assert.strictEqual(gym.status.attrXp[0].base, 8);
assert.strictEqual(gym.award.xp, 0, 'main XP did not move');
assert.strictEqual(gym.award.attrs.length, 1);
assert.strictEqual(gym.award.attrs[0].name, 'Strength');
assert.strictEqual(gym.award.attrs[0].xp, 60);
assert.strictEqual(gym.award.attrs[0].from, 0);

var up = apply(gym.status, [{ field: 'attribute_xp', op: 'add', key: '  STRENGTH ', value: 40 }], { at: 4, reason: 'A hard climb.' });
assert.strictEqual(up.dropped.length, 0);
assert.strictEqual(up.status.attributes.Strength, '9', 'at 100 XP on a 100-per-level curve Strength goes 8 → 9');
assert.strictEqual(up.status.attrXp.length, 1, 'a re-cased name is the same attribute');
assert.strictEqual(up.status.attrXp[0].name, 'Strength', 'the ledger spelling is kept');
assert.strictEqual(up.status.attrXp[0].xp, 100);
assert.strictEqual(up.award.attrs[0].xp, 40);
assert.strictEqual(up.award.attrs[0].from, 60);

var geo = apply({ attrRule: '100 x1.5', attributes: { Strength: '8' } },
  [{ field: 'attribute_xp', op: 'add', key: 'Strength', value: 250 }], { reason: 'Training.' });
assert.strictEqual(geo.status.attrXp[0].xp, 250);
assert.strictEqual(geo.status.attributes.Strength, '10', '250 XP on 100 ×1.5 is level 3, so base 8 + 2');

var twice = apply({ attrRule: '100', attributes: { Strength: '8' } },
  [{ field: 'attribute_xp', op: 'add', key: 'Strength', value: 350 }], { reason: 'Long training.' });
assert.strictEqual(twice.status.attributes.Strength, '11', 'three thresholds raise the number three times');

var lowered = apply(up.status, [{ field: 'attribute_xp', op: 'add', key: 'Strength', value: -500 }], { reason: 'Rust.' });
assert.strictEqual(lowered.status.attrXp[0].xp, 0, 'training XP stops at 0');
assert.strictEqual(lowered.status.attributes.Strength, '8', 'losing the level returns the base value');

var setRes = apply(up.status, [{ field: 'attribute_xp', op: 'set', key: 'strength', value: 250 }], { reason: 'Set.' });
assert.strictEqual(setRes.status.attrXp[0].xp, 250);
assert.strictEqual(setRes.status.attributes.Strength, '10');

var capped = apply({ attrRule: '10,20,40,80,160 cap:5', attributes: { Strength: '8' } },
  [{ field: 'attribute_xp', op: 'add', key: 'Strength', value: 999 }], { reason: 'Too much.' });
assert.strictEqual(capped.dropped.length, 1);
assert(/stops at the top of the attribute curve/.test(capped.dropped[0]), capped.dropped[0]);
assert.strictEqual(capped.status.attrXp[0].xp, 150, 'the cap total is 10+20+40+80 = 150 at rank 5');
assert.strictEqual(capped.status.attributes.Strength, '12', 'rank 5 from base 8 is 8 + 4 = 12');

/* Refusals, each said out loud and nothing changed. */
function refused(status, change, re) {
  var r = apply(status, [change], { reason: 'x' });
  assert.strictEqual(r.dropped.length, 1, 'expected one refusal for ' + JSON.stringify(change) + ': ' + JSON.stringify(r.dropped));
  assert(re.test(r.dropped[0]), r.dropped[0]);
  return r;
}
refused({ attributes: { Strength: '8' } }, { field: 'attribute_xp', op: 'add', key: 'Strength', value: 50 }, /no attribute curve is set/);
refused({ attrRule: '100' }, { field: 'attribute_xp', op: 'add', key: 'Strength', value: 50 }, /holds no Strength to train/);
refused({ attrRule: '100', attributes: { Mood: 'wary' } }, { field: 'attribute_xp', op: 'add', key: 'Mood', value: 50 }, /not a whole number to raise/);
var negMiss = refused({ attrRule: '100', attributes: { Strength: '8' } }, { field: 'attribute_xp', op: 'add', key: 'Strength', value: -10 }, /holds no training progress/);
assert.strictEqual(negMiss.status.attrXp.length, 0, 'a refused lowering creates nothing');

/* ---- 5. attributes set/add/remove stay consistent with training ---- */
var edited = apply(up.status, [{ field: 'attributes', op: 'set', key: 'Strength', value: '20' }], { reason: 'GM edit.' });
assert.strictEqual(edited.status.attributes.Strength, '20', 'the typed total stands');
assert.strictEqual(edited.status.attrXp[0].xp, 100, 'training XP is untouched');
var nextUp = apply(edited.status, [{ field: 'attribute_xp', op: 'add', key: 'Strength', value: 100 }], { reason: 'More training.' });
assert.strictEqual(nextUp.status.attributes.Strength, '21', 'the next threshold raises the edited value by one');
var wordEdit = apply(up.status, [{ field: 'attributes', op: 'set', key: 'Strength', value: 'Strong' }], { reason: 'Word.' });
assert.strictEqual(wordEdit.status.attrXp.length, 0, 'a word value drops the training track');
var removed = apply(up.status, [{ field: 'attributes', op: 'remove', key: 'Strength' }], { reason: 'Gone.' });
assert.strictEqual(removed.status.attrXp.length, 0, 'removing the attribute drops its training track');
var directAdd = apply(up.status, [{ field: 'attributes', op: 'add', key: 'Strength', value: '2' }], { reason: 'Boost.' });
assert.strictEqual(directAdd.status.attributes.Strength, '11');
assert.strictEqual(directAdd.status.attrXp[0].xp, 100, 'direct stat arithmetic keeps the training XP');

/* ---- 6. label, award shape and log line ---- */
assert.strictEqual(API.rpgChangeLabel({ field: 'attribute_xp', op: 'add', key: 'Strength', value: 15 }), 'Strength +15 XP');
assert.strictEqual(API.rpgChangeLabel({ field: 'attribute_xp', op: 'add', key: 'Strength', value: -5 }), 'Strength \u22125 XP');
assert.strictEqual(API.rpgChangeLabel({ field: 'attribute_xp', op: 'set', key: 'Strength', value: 50 }), 'Strength XP \u2192 50');
assert(/Strength \+60 XP/.test(API.rpgAwardText({ xp: 0, from: 0, at: 5, reason: 'Gym.',
  attrs: [{ name: 'Strength', xp: 60, from: 0 }] })), 'the log line names the attribute XP');
assert(!/\+0 XP/.test(API.rpgAwardText({ xp: 0, from: 0, at: 5, attrs: [{ name: 'Strength', xp: 60, from: 0 }] })),
  'an attribute-only award does not print +0 XP');
var aw = API.rpgAwardIn({ xp: 0, from: 0, at: 2, reason: 'r', attrs: [{ name: 'Strength', xp: 60, from: 0 }] }, null);
assert(aw && aw.attrs.length === 1 && aw.attrs[0].name === 'Strength', JSON.stringify(aw));
assert.strictEqual(API.rpgAwardIn({ xp: 0, from: 0, at: 2, reason: '', attrs: [{ name: 'Strength', xp: 0, from: 0 }] }, null), null,
  'a zero training delta is not a log row');

/* ---- 7. the ledger reconciles training XP from the replies ---- */
function row(id, award) { return { id: id, role: 'assistant', text: 'x', rpgAward: award }; }
var status2 = API.rpgNormalize({ attrRule: '100', attributes: { Strength: '9' },
  attrXp: [{ name: 'Strength', xp: 100, xpBase: 0, base: 8 }] });
var rows = [
  row('m1', { xp: 0, from: 0, attrs: [{ name: 'Strength', xp: 60, from: 0 }] }),
  row('m2', { xp: 0, from: 0, attrs: [{ name: 'Strength', xp: 40, from: 60 }] })
];
var okLed = API.rpgLedger(status2, rows);
assert.strictEqual(okLed.changed, false);
assert.strictEqual(okLed.status.attributes.Strength, '9');
var gone = API.rpgLedger(status2, [rows[0]]);
assert.strictEqual(gone.changed, true, 'deleting the second reply moves the training total');
assert.strictEqual(gone.status.attrXp[0].xp, 60);
assert.strictEqual(gone.status.attributes.Strength, '8', 'the attribute number follows the reconciled level back down');
assert(/Strength: the log says 60 XP/.test(gone.note || ''), gone.note);

/* ---- 8. Undo reverses one approved training change ---- */
var beforeU = API.rpgNormalize({ attrRule: '100', attributes: { Strength: '8' } });
var chU = [{ field: 'attribute_xp', op: 'add', key: 'Strength', value: 100 }];
var snapU = API.rpgUndoSnap(beforeU, chU);
var appliedU = API.rpgApplyUpdate(beforeU, chU, { reason: 'x' });
assert.strictEqual(appliedU.status.attributes.Strength, '9');
var undone = API.rpgUndoUpdate(appliedU.status, chU, snapU, appliedU.award.xp);
assert.strictEqual(undone.attributes.Strength, '8');
assert.strictEqual(undone.attrXp.length, 0, 'undo of a first training change removes the training track');

/* ---- 9. the prompt: the curve, the derived level and attribute_xp only ---- */
var prompt = API.rpgStatusPrompt({ rpgStatus: { enabled: true, level: '1', xp: 0, suggestionsEnabled: true,
  rule: 'manual', attrRule: '100', skillRule: '100', attributes: { Strength: '9' },
  attrXp: [{ name: 'Strength', xp: 120, xpBase: 0, base: 8 }] } });
assert(prompt.includes('Attribute training: [{"name":"Strength","level":"2","xp":120,"nextAt":200,"toNext":80}]'), prompt);
assert(/Attribute curve: 100 XP per level/.test(prompt), 'the prompt states the attribute curve');
assert(/never state an attribute level/.test(prompt), 'the prompt says the app owns the attribute level');
assert(/attribute_xp add\/set with key \(the attribute name\)/.test(prompt), 'the prompt names attribute_xp');
assert(/never propose a raised attribute value for training/.test(prompt), 'the ask forbids proposing the raised number');
var noTrain = API.rpgStatusPrompt({ rpgStatus: { enabled: true, level: '1', xp: 0, suggestionsEnabled: true,
  rule: 'manual', attributes: { Strength: '8' } } });
assert(!/attribute_xp/.test(noTrain), 'with no attribute curve the model is not asked for attribute_xp');
assert(!/Attribute curve:/.test(noTrain));

/* ---- 10. the app carries the field, the progress and the review ---- */
var appSrc = fs.readFileSync(path.join(JS, 'app.js'), 'utf8');
assert(appSrc.includes("body.querySelector('#rpg-attr-rule')"), 'the sheet collects the attribute curve');
assert(appSrc.includes('id="rpg-attr-rule"'), 'the sheet shows the attribute curve field');
assert(appSrc.includes('attrXp: attrXpSaved'), 'the sheet saves the training track');
assert(appSrc.includes("change.field === 'attribute_xp'"), 'the review sheet labels attribute training');

console.log('rpg-attributes-test: defaults, card curve, parser, training raises, refusals, edit consistency, ledger, undo, prompt and app hooks pass');
