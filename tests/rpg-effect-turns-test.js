#!/usr/bin/env node
/* Timed status effects count down between player turns: the anchor written by
   an approval, the derived turns left in the view and prompt, expiry, a
   deleted turn giving the time back, ledger reconcile, and undo.

   Usage: node tests/rpg-effect-turns-test.js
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

/* Rows: one player turn is a user row and the reply after it. */
function transcript(turns) {
  var rows = [];
  for (var i = 1; i <= turns; i++) {
    rows.push({ id: 'u' + i, role: 'user', text: 'player ' + i });
    rows.push({ id: 'a' + i, role: 'assistant', text: 'reply ' + i });
  }
  return rows;
}
function apply(status, changes, opts) {
  return API.rpgApplyUpdate(Object.assign({ enabled: true, level: '1', xp: 0, rule: 'manual' }, status), changes,
    Object.assign({ at: 1, reason: 'The scene settled.' }, opts || {}));
}

/* ---- 1. turn count is the number of player messages ---- */
assert.strictEqual(API.rpgTurnCount([]), 0);
assert.strictEqual(API.rpgTurnCount(transcript(3)), 3);
assert.strictEqual(API.rpgTurnCount([{ role: 'assistant' }, { role: 'user' }, { role: 'assistant' }]), 1);
assert.strictEqual(API.rpgTurnCount(null), 0);

/* ---- 2. an approval anchors a timed effect to the current turn ---- */
const at2 = apply({}, [{ field: 'effect', op: 'add', key: 'Bleeding', value: 2 }], { turn: 2 });
same(at2.status.effects, [{ name: 'Bleeding', turns: 2, at: 2 }], 'a timed effect carries its anchor');
const unlimited = apply({}, [{ field: 'effect', op: 'add', key: 'Shielded' }], { turn: 2 });
same(unlimited.status.effects, [{ name: 'Shielded' }], 'an unlimited effect carries no anchor');
const noTurn = apply({}, [{ field: 'effect', op: 'add', key: 'Bleeding', value: 2 }]);
same(noTurn.status.effects, [{ name: 'Bleeding', turns: 2 }], 'without a turn index the anchor is left for the ledger to set');

/* add with a value starts a new clock; add without a value keeps the anchor. */
const addMore = apply({ effects: [{ name: 'Bleeding', turns: 2, at: 1 }] }, [{ field: 'effect', op: 'add', key: 'bleeding', value: 4 }], { turn: 4 });
same(addMore.status.effects, [{ name: 'Bleeding', turns: 4, at: 4 }]);
const keepAnchor = apply({ effects: [{ name: 'Bleeding', turns: 2, at: 1 }] }, [{ field: 'effect', op: 'add', key: 'bleeding' }], { turn: 4 });
same(keepAnchor.status.effects, [{ name: 'Bleeding', turns: 2, at: 1 }], 'add without turns leaves the effect and its anchor alone');
const setNoTurns = apply({ effects: [{ name: 'Bleeding', turns: 2, at: 1 }] }, [{ field: 'effect', op: 'set', key: 'Bleeding' }], { turn: 4 });
same(setNoTurns.status.effects, [{ name: 'Bleeding' }], 'set without turns clears the anchor with the turn limit');
const setTurns = apply({ effects: [{ name: 'Bleeding', turns: 2, at: 1 }] }, [{ field: 'effect', op: 'set', key: 'Bleeding', value: 3 }], { turn: 4 });
same(setTurns.status.effects, [{ name: 'Bleeding', turns: 3, at: 4 }], 'set with turns restarts the clock');

/* ---- 3. turns left at a given turn; expiry ---- */
const anchored = [{ name: 'Bleeding', turns: 2, at: 2 }, { name: 'Shielded' }, { name: 'Marked', turns: 1, at: 2 }];
same(API.rpgEffectsAt(anchored, 2, 6), [{ name: 'Bleeding', turns: 2 }, { name: 'Shielded' }, { name: 'Marked', turns: 1 }],
  'on the turn it was set, a timed effect shows its full turns');
same(API.rpgEffectsAt(anchored, 3, 6), [{ name: 'Bleeding', turns: 1 }, { name: 'Shielded' }],
  'one turn later it shows one less, and a one-turn effect ends');
same(API.rpgEffectsAt(anchored, 4, 6), [{ name: 'Shielded' }], 'two turns later the two-turn effect ends');
same(API.rpgEffectsAt(anchored, 9, 6), [{ name: 'Shielded' }], 'an unlimited effect never counts down');
same(API.rpgEffectsAt([{ name: 'Legacy', turns: 2 }], 5, 6), [{ name: 'Legacy', turns: 2 }],
  'an effect with no anchor yet is shown as set');

/* ---- 4. view and prompt show the turns left ---- */
const st = API.rpgNormalize({ enabled: true, level: '1', xp: 0, rule: 'manual', effects: anchored });
const vAt3 = API.rpgView(st, 3);
same(vAt3.effects, [{ name: 'Bleeding', turns: 1 }, { name: 'Shielded' }]);
same(vAt3.status.effects, [{ name: 'Bleeding', turns: 1 }, { name: 'Shielded' }], 'the view status shows the derived list');
same(vAt3.skills, []);
assert.strictEqual(API.rpgView(st, 2).effects.length, 3, 'without a turn count the stored list is shown');
assert.strictEqual(API.rpgView(st).effects[0].turns, 2);
const prompt = API.rpgStatusPrompt({ rpgStatus: st }, transcript(3));
assert(prompt.includes('Status effects: [{"name":"Bleeding","turns":1},{"name":"Shielded"}]'),
  'the prompt shows turns left: ' + prompt.split('\n').filter(function (l) { return /^Status effects:/.test(l); }).join(''));
assert(prompt.includes('counts down by one each player turn'), 'the prompt names the countdown');

/* ---- 5. ledger reconcile: anchor legacy effects, drop spent ones, never double count ---- */
const legacy = API.rpgNormalize({ enabled: true, level: '1', xp: 0, rule: 'manual', effects: [{ name: 'Bleeding', turns: 2 }] });
const led1 = API.rpgLedger(legacy, transcript(3));
assert.strictEqual(led1.changed, true, 'a timed effect with no anchor is anchored by the ledger');
same(led1.status.effects, [{ name: 'Bleeding', turns: 2, at: 3 }], 'the anchor is the current turn');
assert.strictEqual(led1.turn, 3);
const led1again = API.rpgLedger(led1.status, transcript(3));
assert.strictEqual(led1again.changed, false, 'reading the same rows again changes nothing');
same(led1again.status.effects, [{ name: 'Bleeding', turns: 2, at: 3 }]);
const led2 = API.rpgLedger(led1.status, transcript(4));
assert.strictEqual(led2.changed, false, 'one turn passing changes the view, not the stored total');
same(led2.status.effects, [{ name: 'Bleeding', turns: 2, at: 3 }]);
same(API.rpgView(led2.status, 4).effects, [{ name: 'Bleeding', turns: 1 }], 'one turn later one is left');
const ledExpired = API.rpgLedger(led1.status, transcript(5));
assert.strictEqual(ledExpired.changed, true, 'a spent effect is removed by the ledger');
same(ledExpired.status.effects, [], 'the spent effect is gone from the ledger');
const backAgain = API.rpgLedger(led1.status, transcript(4));
same(backAgain.status.effects, [{ name: 'Bleeding', turns: 2, at: 3 }], 'a deleted turn gives the time back');
same(API.rpgEffectsReconcile([{ name: 'Shielded' }, { name: 'Hurt', turns: 1, at: 4 }], 4, 6),
  { effects: [{ name: 'Shielded' }, { name: 'Hurt', turns: 1, at: 4 }], changed: false });
same(API.rpgEffectsReconcile([{ name: 'Hurt', turns: 1, at: 4 }], 5, 6), { effects: [], changed: true });

/* ---- 6. undo keeps the old effect list and its anchors ---- */
const beforeU = API.rpgNormalize({ enabled: true, level: '1', xp: 0, rule: 'manual',
  effects: [{ name: 'Shielded' }, { name: 'Bleeding', turns: 5, at: 1 }] });
const changesU = [{ field: 'effect', op: 'set', key: 'Bleeding', value: 2 },
  { field: 'effect', op: 'add', key: 'Marked', value: 3 }];
const snapU = API.rpgUndoSnap(beforeU, changesU);
same(snapU.effects, [{ name: 'Shielded' }, { name: 'Bleeding', turns: 5, at: 1 }],
  'the snapshot keeps the earlier effect and its anchor');
const applied = apply(beforeU, changesU, { turn: 3, at: 9 });
same(applied.status.effects, [{ name: 'Shielded' }, { name: 'Bleeding', turns: 2, at: 3 }, { name: 'Marked', turns: 3, at: 3 }]);
const rowsAt4 = transcript(4);
const goneU = API.rpgUndoUpdate(applied.status, changesU, snapU, 0);
same(goneU.effects, [{ name: 'Shielded' }, { name: 'Bleeding', turns: 5, at: 1 }],
  'undo restores the earlier effect with its own anchor, not a new one');
const ledU = API.rpgLedger(goneU, rowsAt4);
same(ledU.status.effects, [{ name: 'Shielded' }, { name: 'Bleeding', turns: 5, at: 1 }],
  'after undo the ledger still holds the restored anchor');
same(API.rpgView(ledU.status, 4).effects, [{ name: 'Shielded' }, { name: 'Bleeding', turns: 2 }],
  'the restored effect keeps its own countdown, 5 turns from turn 1 is 2 left at turn 4');

/* Undo of the approval that started an effect takes it out after turns passed. */
const onlyMark = API.rpgNormalize({ enabled: true, level: '1', xp: 0, rule: 'manual', effects: [] });
const snapM = API.rpgUndoSnap(onlyMark, [{ field: 'effect', op: 'add', key: 'Marked', value: 3 }]);
const appliedM = apply(onlyMark, [{ field: 'effect', op: 'add', key: 'Marked', value: 3 }], { turn: 2 });
same(appliedM.status.effects, [{ name: 'Marked', turns: 3, at: 2 }]);
const undoneM = API.rpgLedger(API.rpgUndoUpdate(appliedM.status, [{ field: 'effect', op: 'add', key: 'Marked', value: 3 }], snapM, 0), transcript(4));
same(undoneM.status.effects, [], 'undo removes the effect that approval added');

/* ---- 7. source hooks: apply path and views pass the turn count ---- */
const appSrc = fs.readFileSync(path.join(JS, 'app.js'), 'utf8');
const viewsSrc = fs.readFileSync(path.join(JS, 'views.js'), 'utf8');
assert(/turn:\s*API\.rpgTurnCount/.test(appSrc), 'applyRpgProposal passes the player-turn index');
assert(appSrc.includes('API.rpgView(session.rpgStatus || {}, API.rpgTurnCount'), 'the sheet view gets the turn count');
assert(viewsSrc.includes('API.rpgView(st, API.rpgTurnCount'), 'the chat views get the turn count');
const cards = fs.readFileSync(path.join(root, 'CARDS.md'), 'utf8');
assert(cards.includes('counts down by one each player turn'), 'CARDS.md documents the countdown');

console.log('rpg-effect-turns-test: turn anchor, countdown, expiry, ledger reconcile, prompt, views and undo pass');
