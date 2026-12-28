#!/usr/bin/env node
/* v1.48.66: skill rank labels and a true top for the skill curve.
   `cap:N` at the end of a skill curve makes rank N the top: a skill's XP stops
   at the total the curve costs to reach it, and there is no next threshold
   above it. `extensions.horde_studio.skill_ranks` is a comma list of rank
   labels (rank 1 first), kept on the character and seeded into a new chat as
   `rpgStatus.skillRanks`. Labels are display only: the curve still sets every
   rank and its XP, and the model may name a rank letter but never set one.

   The sheet rows and the save path are driven in rpg-progression-test.js.

   Usage: node tests/rpg-skill-ranks-test.js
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

var TABLE = '10,20,40,80,160 cap:6';
var RANKS = 'E,D,C,B,A,S';

function v2(hx) {
  var data = { name: 'Wren', description: 'Quiet.', first_mes: 'Hello.', mes_example: '' };
  if (hx !== undefined) data.extensions = { horde_studio: hx };
  return { spec: 'chara_card_v2', spec_version: '2.0', name: 'Wren', data: data };
}

/* ---- 1. cap:N belongs to the skill curve only, and it is a real ceiling ---- */
const table = API.rpgSkillRule(TABLE);
assert.strictEqual(table.curve, 'table');
assert.strictEqual(table.steps.join(','), '10,20,40,80,160');
assert.strictEqual(table.cap, 6);
assert.strictEqual(table.max, 0, 'cap is not the main per-turn cap');
assert.strictEqual(API.rpgCapXp(table), 310, '10+20+40+80+160 to reach rank 6');
assert(/steps of 10, 20, 40, 80, 160 · top at rank 6 \(310 XP\)/.test(table.text), table.text);
assert.strictEqual(table.text.indexOf('the last repeats'), -1, 'a capped table does not say the last step repeats');
assert.strictEqual(API.rpgRuleInput(table), TABLE, 'the sheet prints the cap back');
same(API.rpgSkillRule(API.rpgRuleInput(table)).cap, 6, 'and reads it back');

const lin = API.rpgSkillRule('100 cap:3');
assert.strictEqual(lin.curve, 'linear');
assert.strictEqual(lin.cap, 3);
assert.strictEqual(API.rpgCapXp(lin), 200);
assert.strictEqual(API.rpgRuleInput(lin), '100 cap:3');
assert(/100 XP per level · top at rank 3 \(200 XP\)/.test(lin.text), lin.text);
assert.strictEqual(API.rpgSkillRule('10,20 cap:2 max:20').max, 0, 'max stays ignored on a skill curve');
assert.strictEqual(API.rpgSkillRule('10,20 cap:2 max:20').cap, 2);
assert.strictEqual(API.rpgSkillRule('100 cap:0').cap, undefined, 'cap:0 is no cap');
assert.strictEqual(API.rpgCapXp(API.rpgSkillRule('100 cap:0')), null);
assert.strictEqual(API.rpgSkillRuleParse('nonsense cap:6'), null, 'a cap cannot make an unreadable curve valid');
assert.strictEqual(API.rpgSkillRuleParse('cap:6'), null, 'a cap alone is no curve');
assert.strictEqual(API.rpgSkillRule('100 max:20').max, 0, 'the main per-turn cap is still not a skill setting');

/* The main level curve does not know cap: it stays unreadable there. */
assert.strictEqual(API.rpgRule('10,20,40 cap:3').curve, 'manual', 'cap is not level-curve grammar');
assert.strictEqual(API.rpgCurveDefault('10,20,40 cap:3', false), '');
assert.strictEqual(API.rpgCurveDefault(TABLE, true), TABLE, 'the skill curve keeps its cap as a default');

/* ---- 2. rank list: labels from rank 1 up, bounded and deduplicated ---- */
same(API.rpgSkillRanks(' E, D ,e,,C '), ['E', 'D', 'C'], 'trimmed, empty dropped, duplicates fold on case');
same(API.rpgSkillRanks(['E', 'D']), ['E', 'D'], 'an array reads the same');
same(API.rpgSkillRanks(''), []);
same(API.rpgSkillRanks(null), []);
same(API.rpgSkillRanks('A'.repeat(20)), ['A'.repeat(12)], 'one label is at most 12 characters');
assert.strictEqual(API.rpgSkillRanks(Array.apply(null, Array(20)).map(function (_, i) { return 'R' + i; })).length, 12,
  'at most 12 ranks');
assert.strictEqual(API.rpgSkillRanksInput('E, D, C'), 'E,D,C');
assert.strictEqual(API.rpgSkillRanksInput(''), '');

/* ---- 3. one skill at one XP total: rank, in-rank progress, and the top ---- */
const mid = API.rpgSkillInfo(12, TABLE, RANKS);
assert.strictEqual(mid.level, '2');
assert.strictEqual(mid.rank, 'D');
assert.strictEqual(mid.xp, 12);
assert.strictEqual(mid.nextAt, 30, '10 to reach D, 20 more to reach C');
assert.strictEqual(mid.cost, 20);
assert.strictEqual(mid.toNext, 18);
assert.strictEqual(mid.pct, 10, '2 of 20 into rank D');
assert.strictEqual(mid.atTop, false);
assert.strictEqual(mid.topXp, 310);

const top = API.rpgSkillInfo(500, TABLE, RANKS);
assert.strictEqual(top.xp, 310, 'XP stops at the top of the curve');
assert.strictEqual(top.level, '6');
assert.strictEqual(top.rank, 'S');
assert.strictEqual(top.nextAt, null, 'no threshold above the top rank');
assert.strictEqual(top.toNext, 0);
assert.strictEqual(top.pct, 100);
assert.strictEqual(top.atTop, true);
assert.strictEqual(API.rpgSkillInfo(310, TABLE, RANKS).atTop, true, 'exactly at the top is the top');

const noRank = API.rpgSkillInfo(12, TABLE, '');
assert.strictEqual(noRank.rank, '', 'no list, no letter');
assert.strictEqual(noRank.level, '2');

const shortList = API.rpgSkillInfo(40, TABLE, 'E,D');
assert.strictEqual(shortList.rank, '', 'a rank past the list has no letter');
assert.strictEqual(shortList.level, '3');

/* ---- 4. normalizing and writing: the cap holds and says what it cut ---- */
const norm = API.rpgNormalize({ skillRule: TABLE, skillRanks: ' E, D, C, B, A, S ', skills: [{ name: 'Tracking', xp: 999 }] });
assert.strictEqual(norm.skillRanks, RANKS);
assert.strictEqual(norm.skillRule.cap, 6);
assert.strictEqual(norm.skills[0].xp, 310);
assert.strictEqual(norm.skills[0].level, '6');
assert.strictEqual(API.rpgStatusDefaults().skillRanks, '', 'no rank list by default');
assert.strictEqual(API.rpgNormalize({ skills: ['Sailing'] }).skillRanks, '', 'an old ledger reads with no ranks');

const v = API.rpgView({ enabled: true, level: '1', xp: 0, rule: 'manual', skillRule: TABLE, skillRanks: RANKS,
  skills: [{ name: 'Tracking', xp: 12 }, { name: 'Climbing', xp: 500 }] });
same(v.skillRanks, ['E', 'D', 'C', 'B', 'A', 'S']);
assert.strictEqual(v.skillRule.cap, 6);
assert.strictEqual(v.skills[0].rank, 'D');
assert.strictEqual(v.skills[1].rank, 'S');
assert.strictEqual(v.skills[1].xp, 310);
assert.strictEqual(v.skills[1].atTop, true);

function apply(status, changes) {
  return API.rpgApplyUpdate(Object.assign({ enabled: true, level: '1', xp: 0, rule: 'manual',
    skillRule: TABLE, skillRanks: RANKS }, status), changes, { at: 2, reason: 'r' });
}
const nearTop = apply({ skills: [{ name: 'Tracking', xp: 300, xpBase: 0 }] },
  [{ field: 'skill_xp', op: 'add', key: 'Tracking', value: 50 }]);
assert.strictEqual(nearTop.status.skills[0].xp, 310, 'an add stops at the top');
assert.strictEqual(nearTop.award.skills[0].xp, 10, 'the award logs what was applied, not what was asked');
assert(nearTop.dropped.length === 1 && /top of the skill curve \(310 XP\)/.test(nearTop.dropped[0]) && /40 XP was not applied/.test(nearTop.dropped[0]),
  JSON.stringify(nearTop.dropped));

const newOver = apply({}, [{ field: 'skill_xp', op: 'add', key: 'Sailing', value: 1000 }]);
assert.strictEqual(newOver.status.skills[0].xp, 310, 'a new skill is capped too');
assert(/690 XP was not applied/.test(newOver.dropped[0] || ''), JSON.stringify(newOver.dropped));

const setOver = apply({ skills: [{ name: 'Tracking', xp: 20, xpBase: 0 }] },
  [{ field: 'skill_xp', op: 'set', key: 'Tracking', value: 500 }]);
assert.strictEqual(setOver.status.skills[0].xp, 310);
assert(/the total is 310/.test(setOver.dropped[0] || ''), JSON.stringify(setOver.dropped));

const down = apply({ skills: [{ name: 'Tracking', xp: 310, xpBase: 0 }] },
  [{ field: 'skill_xp', op: 'add', key: 'Tracking', value: -50 }]);
assert.strictEqual(down.status.skills[0].xp, 260, 'a lowering still works from the top');
assert.strictEqual(down.dropped.length, 0);

/* The log cannot push a capped skill past its top either. */
function row(id, award) { return { id: id, role: 'assistant', text: 'x', rpgAward: award }; }
const ledOver = API.rpgLedger(API.rpgNormalize({ skillRule: TABLE, skills: [{ name: 'Tracking', xp: 310, xpBase: 0 }] }),
  [row('m1', { xp: 0, from: 0, skills: [{ name: 'Tracking', xp: 400, from: 0 }] })]);
assert.strictEqual(ledOver.status.skills[0].xp, 310, 'ledger reconciliation clamps to the top');
assert.strictEqual(ledOver.changed, false);
const ledMid = API.rpgLedger(API.rpgNormalize({ skillRule: TABLE, skills: [{ name: 'Tracking', xp: 310, xpBase: 0 }] }),
  [row('m1', { xp: 0, from: 0, skills: [{ name: 'Tracking', xp: 100, from: 0 }] })]);
assert.strictEqual(ledMid.status.skills[0].xp, 100, 'and still re-derives a lower total');

/* ---- 5. the prompt: rank letters are named, but never owned by the model ---- */
const prompt = API.rpgStatusPrompt({ rpgStatus: { enabled: true, level: '1', xp: 0, suggestionsEnabled: true,
  skillRule: TABLE, skillRanks: RANKS, skills: [{ name: 'Tracking', xp: 12 }, { name: 'Climbing', xp: 500 }] } });
const skLine = prompt.split('\n').filter(function (l) { return /^Skills:/.test(l); })[0] || '';
assert(skLine.includes('{"name":"Tracking","rank":"D","level":"2","xp":12,"nextAt":30,"toNext":18}'), skLine);
assert(skLine.includes('{"name":"Climbing","rank":"S","level":"6","xp":310,"nextAt":null,"toNext":0,"top":true}'), skLine);
assert(/Skill curve: steps of 10, 20, 40, 80, 160 · top at rank 6 \(310 XP\)/.test(skLine), skLine);
assert(/you may name a skill by the rank letter shown here, and never state, set or restate a rank or skill level/.test(skLine), skLine);
assert(!/Skill levels and their thresholds/.test(skLine));

const promptPlain = API.rpgStatusPrompt({ rpgStatus: { enabled: true, level: '1', xp: 0, suggestionsEnabled: true,
  skillRule: '100', skills: [{ name: 'Tracking', xp: 120 }] } });
assert(promptPlain.includes('{"name":"Tracking","level":"2","xp":120,"nextAt":200,"toNext":80}'),
  'without ranks the skill line keeps its old shape');
assert(/never state, set or restate a skill level/.test(promptPlain));
assert(!/"rank":/.test(promptPlain));

const promptNoSk = API.rpgStatusPrompt({ rpgStatus: { enabled: true, level: '1', xp: 0, suggestionsEnabled: true,
  skillRule: TABLE, skillRanks: RANKS } });
assert(/Skills: empty — no skill is recorded yet/.test(promptNoSk));
assert(/every skill rank and its next threshold come from the skill XP/.test(promptNoSk));

/* ---- 6. card fields: skill_ranks and a capped skill_curve, kept and seeded ---- */
same(API.rpgCardCurves({ level_curve: '100', skill_curve: TABLE, skill_ranks: RANKS }),
  { level: '100', skill: TABLE, ranks: RANKS });
same(API.rpgCardCurves({ skill_curve: 'cap:6' }), { level: '', skill: '' }, 'a cap alone is no skill curve');
same(API.rpgCardCurves({ skill_ranks: 'E,D' }), { level: '', skill: '', ranks: 'E,D' }, 'ranks may come alone');
same(API.rpgCardCurves({ level_curve: '100', skill_curve: '100', skill_ranks: '' }), { level: '100', skill: '100' },
  'an empty list is no rank field');
same(API.rpgCardCurves({ skill_ranks: 'A'.repeat(30) + ',' + 'B'.repeat(50) }), { level: '', skill: '' },
  'a rank list past 80 characters is ignored');
same(API.rpgCurveStatus({ level: '', skill: '', ranks: 'E,D' }),
  { enabled: false, rule: 'manual', skillRule: '100', skillRanks: 'E,D' });
same(API.rpgCurveStatus({ level: '100', skill: TABLE }), { enabled: false, rule: '100', skillRule: TABLE },
  'no ranks, no rank field');

const ch = Store.cardToCharacter(v2({ level_curve: '100', skill_curve: TABLE, skill_ranks: RANKS }));
same(ch.rpgCurves, { level: '100', skill: TABLE, ranks: RANKS });
const out = Store.characterToCard(ch);
assert.strictEqual(out.data.extensions.horde_studio.skill_ranks, RANKS);
assert.strictEqual(out.data.extensions.horde_studio.skill_curve, TABLE);
same(Store.cardToCharacter(out).rpgCurves, { level: '100', skill: TABLE, ranks: RANKS },
  'export and import keep the ranks');

Store.characters = [ch];
same(Store.newSession(ch.id, 'New chat').rpgStatus,
  { enabled: false, rule: '100', skillRule: TABLE, skillRanks: RANKS }, 'a new chat opens on the card\'s curves and ranks');
const legacy = Object.assign({}, ch, { rpgCurves: null });
Store.characters = [legacy];
same(Store.newSession(legacy.id, 'Legacy chat').rpgStatus,
  { enabled: false, rule: '100', skillRule: TABLE, skillRanks: RANKS }, 'a legacy character reads the preserved card copy');
const stored = Object.assign({}, ch, { rpgCurves: { level: '100', skill: TABLE, ranks: RANKS }, cardSource: null });
Store.characters = [stored];
same(Store.newSession(stored.id, 'Stored chat').rpgStatus,
  { enabled: false, rule: '100', skillRule: TABLE, skillRanks: RANKS }, 'stored character curves keep their ranks');

/* ---- 7. the sheet and the export name ranks where the app reads them ---- */
const appSrc = fs.readFileSync(path.join(JS, 'app.js'), 'utf8');
assert(appSrc.indexOf('id="rpg-skill-ranks"') !== -1, 'the sheet has a skill ranks field');
assert(appSrc.indexOf("body.querySelector('#rpg-skill-ranks')") !== -1, 'the save path reads the skill ranks field');
assert(appSrc.indexOf('rpgQuickSkillsHtml(current.skills, v.skillRule, current.skillRanks)') !== -1,
  'the quick rows read the rank list');
assert(appSrc.indexOf("(s.rank ? s.rank : 'Lv ' + s.level)") !== -1, 'the export names a rank letter when there is one');

console.log('rpg-skill-ranks-test: cap ceiling, rank list, skill info, clamp, ledger, prompt, card fields, chat seed and sheet hooks pass');
