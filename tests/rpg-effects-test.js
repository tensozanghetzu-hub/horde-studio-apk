#!/usr/bin/env node
/* Status effects in the RPG ledger: card effect_limit, ledger storage,
   validation, parser changes in rpg_update, apply, prompt and undo.
   The status card view is covered by rpg-status-card-test.js.

   Usage: node tests/rpg-effects-test.js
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
function v3(hx) {
  return { spec: 'chara_card_v3', spec_version: '3.0', name: 'Wren',
    data: { name: 'Wren', description: 'Quiet.', first_mes: 'Hello.', mes_example: '',
      extensions: { horde_studio: hx } } };
}

/* ---- 1. effect_limit from the card and the status seed ---- */
assert.strictEqual(API.rpgEffectLimit(undefined), null);
assert.strictEqual(API.rpgEffectLimit(0), null);
assert.strictEqual(API.rpgEffectLimit(13), null);
assert.strictEqual(API.rpgEffectLimit(1.5), null);
assert.strictEqual(API.rpgEffectLimit('many'), null);
assert.strictEqual(API.rpgEffectLimit(1), 1);
assert.strictEqual(API.rpgEffectLimit(12), 12);
assert.strictEqual(API.rpgEffectLimit('8'), 8);
same(API.rpgCardCurves({ status_card: { effect_limit: 3 } }), { level: '', skill: '', effectLimit: 3 });
same(API.rpgCardCurves({ status_card: { effect_limit: 0 } }), { level: '', skill: '' },
  'zero is outside the range and falls back to no card limit');
same(API.rpgCardCurves({ status_card: { effect_limit: 13 } }), { level: '', skill: '' });
same(API.rpgCardCurves({ status_card: { effect_limit: '6' } }), { level: '', skill: '', effectLimit: 6 });
same(API.rpgCurveStatus({ effectLimit: 3 }),
  { enabled: false, rule: 'manual', skillRule: '100', effectLimit: 3 },
  'effect_limit alone seeds a chat ledger');
assert.strictEqual(API.rpgCurveStatus({ effectLimit: 0 }), null, 'an invalid limit is no seed by itself');

const ch = Store.cardToCharacter(v2({ status_card: { effect_limit: 4 } }));
same(ch.rpgCurves, { level: '', skill: '', effectLimit: 4 });
same(Store.cardToCharacter(v3({ level_curve: '100', status_card: { effect_limit: 9 } })).rpgCurves,
  { level: '100', skill: '', effectLimit: 9 }, 'V3 cards read status_card too');
assert.strictEqual(Store.cardToCharacter(v2({ status_card: { effect_limit: 99 } })).rpgCurves, null,
  'an invalid effect_limit alone is no default');

Store.characters = [ch];
const seeded = Store.newSession(ch.id, 'New chat');
same(seeded.rpgStatus, { enabled: false, rule: 'manual', skillRule: '100', effectLimit: 4 },
  'a new chat inherits the card effect limit with tracking still off');
same(API.rpgNormalize(seeded.rpgStatus).effects, []);
assert.strictEqual(API.rpgNormalize(seeded.rpgStatus).effectLimit, 4);

const legacy = Object.assign({}, ch, { rpgCurves: null });
Store.characters = [legacy];
same(Store.newSession(legacy.id, 'Legacy chat').rpgStatus,
  { enabled: false, rule: 'manual', skillRule: '100', effectLimit: 4 },
  'an older character reads the limit from its stored card copy');
const out = Store.characterToCard(ch);
assert.strictEqual(out.data.extensions.horde_studio.status_card.effect_limit, 4);
assert(!('rpgCurves' in out.data.extensions.horde_studio) && !('effectLimit' in out.data),
  'the runtime limit does not leak into the exported card');

/* ---- 2. ledger validation: names, turns, duplicates and the cap ---- */
const base = API.rpgNormalize({ enabled: true, level: '1', xp: 0 });
assert.strictEqual(base.effectLimit, 6, 'default effect limit is 6');
same(base.effects, []);
assert.strictEqual(API.rpgNormalize({ effectLimit: 0 }).effectLimit, 6);
assert.strictEqual(API.rpgNormalize({ effectLimit: 13 }).effectLimit, 6);
assert.strictEqual(API.rpgNormalize({ effectLimit: 1.5 }).effectLimit, 6);
assert.strictEqual(API.rpgNormalize({ effectLimit: '4' }).effectLimit, 4);
const cleaned = API.rpgNormalize({ effectLimit: 3, effects: [
  { name: '  Bleeding  ', turns: 2 },
  { name: 'bleeding', turns: 5 },
  { name: 'Shielded', turns: 0 },
  { name: 'Poisoned', turns: 1000 },
  { name: 'A'.repeat(60), turns: 3 },
  { name: '' }, null, 'not an object'
] });
same(cleaned.effects, [
  { name: 'Bleeding', turns: 2 },
  { name: 'Shielded' },
  { name: 'Poisoned' }
], 'first duplicate wins, invalid turns drop the turn count, and the list is capped at three');
assert.strictEqual(cleaned.effects[2].turns, undefined);
const longEffect = API.rpgNormalize({ effects: [{ name: '  B  '.repeat(30), turns: 3 }] }).effects[0];
assert.strictEqual(longEffect.name.length, 40, 'effect names are cut at 40 characters');
assert.strictEqual(API.rpgNormalize({ effects: [{ name: 'Haste', turns: 999 }] }).effects[0].turns, 999);

/* ---- 3. parser: effect add / set / remove ---- */
function parseRpg(changes) {
  return API.parseRpgUpdate('<rpg_update>' + JSON.stringify({ reason: 'The scene settled.', changes: changes }) + '</rpg_update>');
}
const parsed = parseRpg([
  { field: 'effect', op: 'add', key: ' Bleeding ', value: 2 },
  { field: 'effect', op: 'add', key: 'Shielded' },
  { field: 'effect', op: 'set', key: 'Haste', value: 5 },
  { field: 'effect', op: 'remove', key: 'Bleeding', value: 10 },
  { field: 'effect', op: 'add', value: 2 },
  { field: 'effect', op: 'add', key: 'Bad zero', value: 0 },
  { field: 'effect', op: 'add', key: 'Bad high', value: 1000 },
  { field: 'effect', op: 'add', key: 'Bad fraction', value: 1.5 },
  { field: 'effect', op: 'add', key: 'Bad text', value: 'three' },
  { field: 'effect', op: 'drop', key: 'Bleeding' }
]);
assert(parsed, 'effect proposals are parsed');
same(parsed.changes, [
  { field: 'effect', op: 'add', key: 'Bleeding', value: 2 },
  { field: 'effect', op: 'add', key: 'Shielded' },
  { field: 'effect', op: 'set', key: 'Haste', value: 5 },
  { field: 'effect', op: 'remove', key: 'Bleeding' }
], 'only valid effect rows survive; remove ignores value and missing turns stay missing');
assert.strictEqual(parsed.changes[1].value, undefined, 'an add without turns is an unlimited effect');
assert.strictEqual(parseRpg([{ field: 'effect', op: 'add', key: 'Bad', value: 0 }]), null,
  'a block whose only effect row is invalid never becomes a proposal');
const bare = API.parseRpgUpdate('Story.\n\n{"reason":"The scene settled.","changes":[{"field":"effect","op":"remove","key":"Bleeding"}]}');
assert(bare && bare.changes[0].field === 'effect', 'bare payloads read effect rows too');

/* ---- 4. apply: add, set, remove, matching, limits and drops ---- */
function apply(status, changes) {
  return API.rpgApplyUpdate(Object.assign({ enabled: true, level: '1', xp: 0, rule: 'manual' }, status), changes, { at: 2, reason: 'The scene settled.' });
}
const a1 = apply({}, [{ field: 'effect', op: 'add', key: 'Bleeding', value: 2 }]);
same(a1.status.effects, [{ name: 'Bleeding', turns: 2 }]);
assert.strictEqual(a1.dropped.length, 0);
const a2 = apply({ effects: [{ name: 'Bleeding', turns: 2 }] }, [{ field: 'effect', op: 'add', key: 'bleeding', value: 4 }]);
same(a2.status.effects, [{ name: 'Bleeding', turns: 4 }], 'add updates turns and keeps the stored spelling');
const a3 = apply({ effects: [{ name: 'Bleeding', turns: 4 }] }, [{ field: 'effect', op: 'add', key: 'BLEEDING' }]);
same(a3.status.effects, [{ name: 'Bleeding', turns: 4 }], 'add without turns leaves an existing effect alone');
const a4 = apply({ effects: [{ name: 'Bleeding', turns: 4 }] }, [{ field: 'effect', op: 'set', key: 'Bleeding' }]);
same(a4.status.effects, [{ name: 'Bleeding' }], 'set without turns clears the turn limit');
const a5 = apply({ effects: [{ name: 'Bleeding', turns: 4 }] }, [{ field: 'effect', op: 'set', key: 'Bleeding', value: 7 }]);
same(a5.status.effects, [{ name: 'Bleeding', turns: 7 }], 'set with turns replaces the effect');
const a6 = apply({ effects: [{ name: 'Bleeding', turns: 2 }] }, [{ field: 'effect', op: 'remove', key: 'bleeding' }]);
same(a6.status.effects, [], 'remove matches without case');
assert.strictEqual(apply({}, [{ field: 'effect', op: 'remove', key: 'Bleeding' }]).dropped.length, 1,
  'removing an effect the ledger does not hold says so');
const full = apply({ effectLimit: 2, effects: [{ name: 'A' }, { name: 'B' }] }, [
  { field: 'effect', op: 'add', key: 'C', value: 2 },
  { field: 'effect', op: 'set', key: 'D', value: 3 }
]);
same(full.status.effects, [{ name: 'A' }, { name: 'B' }], 'the cap stops new effects');
assert.strictEqual(full.dropped.length, 2, 'each refused new effect is reported');
const over = apply({ effectLimit: 2 }, [
  { field: 'effect', op: 'add', key: 'A' },
  { field: 'effect', op: 'add', key: 'B' },
  { field: 'effect', op: 'add', key: 'C' }
]);
same(over.status.effects, [{ name: 'A' }, { name: 'B' }]);
assert.strictEqual(over.dropped.length, 1);
assert(/most effects it allows \(2\)/.test(over.dropped[0]), over.dropped[0]);
const replaceAtCap = apply({ effectLimit: 1, effects: [{ name: 'A' }] }, [
  { field: 'effect', op: 'set', key: 'A', value: 9 }
]);
same(replaceAtCap.status.effects, [{ name: 'A', turns: 9 }], 'set may replace an effect at the cap');
assert.strictEqual(replaceAtCap.dropped.length, 0);
const view = API.rpgView({ enabled: true, effects: [{ name: 'Bleeding', turns: 2 }], effectLimit: 4 });
same(view.effects, [{ name: 'Bleeding', turns: 2 }]);
assert.strictEqual(view.effectLimit, 4);

/* ---- 5. model prompt carries current effects and the change shape ---- */
const prompt = API.rpgStatusPrompt({ rpgStatus: { enabled: true, level: '1', xp: 0,
  effects: [{ name: 'Bleeding', turns: 2 }], suggestionsEnabled: true } });
assert(prompt.includes('Status effects: [{"name":"Bleeding","turns":2}]'), 'the prompt shows current effects');
assert(prompt.includes('effect add/set/remove with key'), 'the prompt names the effect change shape');
assert(prompt.includes('from 1 to 999 as turns'), 'the prompt names the turn bound');

/* ---- 6. labels and undo ---- */
assert.strictEqual(API.rpgChangeLabel({ field: 'effect', op: 'add', key: 'Bleeding', value: 2 }),
  'effect Bleeding (2 turns)');
assert.strictEqual(API.rpgChangeLabel({ field: 'effect', op: 'set', key: 'Bleeding' }),
  'effect Bleeding → no turn limit');
assert.strictEqual(API.rpgChangeLabel({ field: 'effect', op: 'remove', key: 'Bleeding' }),
  'effect Bleeding removed');
const beforeU = API.rpgNormalize({ enabled: true, level: '1', xp: 0, effects: [{ name: 'Shielded' }] });
const changesU = [{ field: 'effect', op: 'add', key: 'Bleeding', value: 2 }];
const snapU = API.rpgUndoSnap(beforeU, changesU);
const afterU = API.rpgApplyUpdate(beforeU, changesU, { at: 3, reason: 'The scene settled.' });
same(afterU.status.effects, [{ name: 'Shielded' }, { name: 'Bleeding', turns: 2 }]);
const undoneU = API.rpgUndoUpdate(afterU.status, changesU, snapU, 0);
same(undoneU.effects, [{ name: 'Shielded' }], 'undo restores the effect list');

/* The existing status sheet does not show effects yet, but saving it must not
   wipe the stored list or the card limit. */
const appSrc = fs.readFileSync(path.join(JS, 'app.js'), 'utf8');
assert(appSrc.includes('effects: current.effects, effectLimit: current.effectLimit'),
  'saving the existing status sheet preserves effects and effectLimit');
assert(appSrc.includes("change.field === 'effect'"), 'the review sheet labels effect changes');

console.log('rpg-effects-test: effect_limit, storage, validation, parser, apply, prompt, labels and undo pass');
