#!/usr/bin/env node
/* v1.48.65: each skill in the RPG status ledger carries its own XP and its own
   level. The level is derived by the app from the chat's skill curve — the same
   rule as the main level — so a model can propose skill XP but never a skill
   level. This file checks the data shape, the curve, the parser, the write
   path, the award/log text, the ledger reconciliation, Undo, and the prompt.
   The sheet and review screen are checked in rpg-progression-test.js.

   Usage: node tests/rpg-skills-test.js
*/
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.join(__dirname, '..');

function loadApi() {
  const sandbox = {
    console, JSON, Math, Date, Promise, Object, Array, String, Number, RegExp, Error,
    isNaN, parseInt, parseFloat, isFinite, TextEncoder
  };
  sandbox.window = sandbox;
  vm.runInNewContext(fs.readFileSync(path.join(root, 'horde-studio-mobile/js/api.js'), 'utf8'), sandbox);
  return sandbox.API;
}
const API = loadApi();
const base = { enabled: true, level: '1', xp: 0, rule: 'manual' };
function apply(status, changes, opts) {
  return API.rpgApplyUpdate(Object.assign({}, base, status), changes, opts || {});
}
function tag(changes) {
  return API.parseRpgUpdate('<rpg_update>' + JSON.stringify({ reason: 'r', changes: changes }) + '</rpg_update>');
}

/* ---- 1. defaults, old chats, and the skill curve ---- */
assert.strictEqual(API.rpgStatusDefaults().skillRule, '100', 'the default skill curve is 100 XP per level');
const empty = API.rpgNormalize({});
assert.strictEqual(empty.skillRule.curve, 'linear');
assert.strictEqual(empty.skillRule.step, 100);
assert.strictEqual(empty.skills.length, 0);
/* Old chats and backups hold plain skill names: each one reads as 0 XP, level 1. */
const legacy = API.rpgNormalize({ skills: ['Swordsmanship', '  Devour  ', 'devour', '', 'Tracking'] });
assert.strictEqual(legacy.skills.length, 3, 'duplicates fold on case and spacing');
assert.strictEqual(legacy.skills[0].name, 'Swordsmanship');
assert.strictEqual(legacy.skills[0].xp, 0);
assert.strictEqual(legacy.skills[0].level, '1');
assert.strictEqual(legacy.skills[0].xpBase, null);
assert.strictEqual(legacy.skills[1].name, 'Devour');
assert.strictEqual(legacy.skills[2].name, 'Tracking');

const one = API.rpgNormalize({ skills: [{ name: 'Tracking', xp: 120 }], skillRule: '100' });
assert.strictEqual(one.skills[0].level, '2', 'the skill level is derived from the skill XP');
const info = API.rpgSkillInfo(120, '100');
assert.strictEqual(info.level, '2');
assert.strictEqual(info.nextAt, 200);
assert.strictEqual(info.toNext, 80);
assert.strictEqual(info.pct, 20);
const geo = API.rpgSkillInfo(250, '100 x1.5');
assert.strictEqual(geo.level, '3');
assert.strictEqual(geo.nextAt, 475);
assert.strictEqual(geo.toNext, 225);
/* Skills always have a curve; `manual` or nonsense falls back to 100 XP per level. */
['manual', 'nonsense', 'off', ''].forEach(function (rule) {
  const r = API.rpgSkillRule(rule);
  assert.strictEqual(r.curve, 'linear', 'skill rule ' + JSON.stringify(rule) + ' falls back to linear');
  assert.strictEqual(r.step, 100);
});
assert.strictEqual(API.rpgSkillRule('100 x1.5').curve, 'geometric');
assert.strictEqual(API.rpgSkillRule('50,100,200').curve, 'table');
assert.strictEqual(API.rpgSkillRule('100 max:20').max, 0, 'the main per-turn cap is not a skill cap');
const bad = API.rpgNormalize({ skills: [{ name: 'Tracking', xp: -50 }] });
assert.strictEqual(bad.skills[0].xp, 0, 'skill XP never goes below 0');
const kept = API.rpgNormalize({ skills: [{ name: 'Tracking', xp: 150, xpBase: 100 }] });
assert.strictEqual(kept.skills[0].xpBase, 100, 'a normalized skill keeps its own floor');

const view = API.rpgView({ skills: [{ name: 'Tracking', xp: 120 }], skillRule: '100' });
assert.strictEqual(view.skills[0].name, 'Tracking');
assert.strictEqual(view.skills[0].level, '2');
assert.strictEqual(view.skills[0].nextAt, 200);
assert.strictEqual(view.skills[0].toNext, 80);
assert.strictEqual(view.skills[0].pct, 20);
assert.strictEqual(view.skillRule.curve, 'linear');

/* ---- 2. the parser accepts skill_xp and refuses what it cannot hold ---- */
const parsed = tag([{ field: 'skill_xp', op: 'add', key: 'Tracking', value: 15 }]);
assert(parsed && parsed.changes.length === 1);
assert.strictEqual(parsed.changes[0].field, 'skill_xp');
assert.strictEqual(parsed.changes[0].key, 'Tracking');
assert.strictEqual(parsed.changes[0].value, 15);
assert.strictEqual(tag([{ field: 'skill_xp', op: 'set', key: 'Tracking', value: 0 }]).changes[0].value, 0);
assert.strictEqual(tag([{ field: 'skill_xp', op: 'add', key: 'Tracking', value: -5 }]).changes[0].value, -5, 'a negative add is a lowering');
assert.strictEqual(tag([{ field: 'skill_xp', op: 'set', key: 'Tracking', value: -5 }]), null, 'a negative set is refused');
assert.strictEqual(tag([{ field: 'skill_xp', op: 'add', key: 'Tracking', value: 1.5 }]), null, 'a fraction is refused');
assert.strictEqual(tag([{ field: 'skill_xp', op: 'add', key: '', value: 5 }]), null, 'no skill name, no change');
assert.strictEqual(tag([{ field: 'skill_xp', op: 'add', key: 'Tracking', value: 1000001 }]), null, 'past the bound is refused');
assert.strictEqual(tag([{ field: 'skill_xp', op: 'remove', key: 'Tracking', value: 5 }]), null, 'skill_xp has no remove op');
assert.strictEqual(tag([{ field: 'skills', op: 'add', value: 'Stealth' }]).changes[0].field, 'skills', 'the skills list still adds names');

/* ---- 3. applying skill XP: create, add, lower, set, levels ---- */
const created = apply({}, [{ field: 'skill_xp', op: 'add', key: 'Tracking', value: 30 }], { at: 3, reason: 'Followed the tracks.' });
assert.strictEqual(created.dropped.length, 0);
const s1 = created.status.skills[0];
assert.strictEqual(s1.name, 'Tracking');
assert.strictEqual(s1.xp, 30);
assert.strictEqual(s1.level, '1');
assert.strictEqual(s1.xpBase, 0, 'a skill created by skill XP starts its floor at 0');
assert.strictEqual(created.award.xp, 0, 'main XP did not move');
assert.strictEqual(created.award.skills.length, 1, 'the award carries the skill delta');
assert.strictEqual(created.award.skills[0].name, 'Tracking');
assert.strictEqual(created.award.skills[0].xp, 30);
assert.strictEqual(created.award.skills[0].from, 0);

const raised = apply(created.status, [{ field: 'skill_xp', op: 'add', key: '  TRACKING ', value: 90 }], { at: 4, reason: 'A hard climb.' });
assert.strictEqual(raised.status.skills.length, 1, 'a re-cased name is the same skill');
assert.strictEqual(raised.status.skills[0].name, 'Tracking', 'the ledger spelling is kept');
assert.strictEqual(raised.status.skills[0].xp, 120);
assert.strictEqual(raised.status.skills[0].level, '2');
assert.strictEqual(raised.status.skills[0].xpBase, 0, 'the first skill award sets the skill floor');
assert.strictEqual(raised.award.skills[0].xp, 90);
assert.strictEqual(raised.award.skills[0].from, 30);

const lowered = apply(raised.status, [{ field: 'skill_xp', op: 'add', key: 'Tracking', value: -500 }], { reason: 'Rust.' });
assert.strictEqual(lowered.status.skills[0].xp, 0, 'skill XP stops at 0');
assert.strictEqual(lowered.status.skills[0].level, '1');
assert.strictEqual(lowered.award.skills[0].xp, -120, 'the award logs the delta that was applied');

const missing = apply(raised.status, [{ field: 'skill_xp', op: 'add', key: 'Sailing', value: -5 }], { reason: 'x' });
assert.strictEqual(missing.dropped.length, 1);
assert(/holds no such skill/.test(missing.dropped[0]), missing.dropped[0]);
assert.strictEqual(missing.status.skills.length, 1, 'a refused lowering creates nothing');

const setRes = apply(raised.status, [{ field: 'skill_xp', op: 'set', key: 'tracking', value: 250 }], { reason: 'Set.' });
assert.strictEqual(setRes.status.skills[0].xp, 250);
assert.strictEqual(setRes.status.skills[0].level, '3', '250 XP on 100 per level is level 3');
assert.strictEqual(setRes.award.skills[0].xp, 130);
assert.strictEqual(setRes.award.skills[0].from, 120);

const geoRes = apply({ skillRule: '100 x1.5' }, [{ field: 'skill_xp', op: 'add', key: 'Tracking', value: 250 }], { reason: 'x' });
assert.strictEqual(geoRes.status.skills[0].level, '3', 'the skill curve sets the level');
assert.strictEqual(geoRes.status.skills[0].xp, 250);

const added = apply({ skills: ['Devour'] }, [{ field: 'skills', op: 'add', value: 'Stealth' }]);
assert.strictEqual(added.status.skills.map(function (s) { return s.name; }).join('|'), 'Devour|Stealth');
assert.strictEqual(added.status.skills[1].xp, 0);
assert.strictEqual(added.status.skills[1].level, '1');
const dup = apply({ skills: ['Devour'] }, [{ field: 'skills', op: 'add', value: 'devour' }]);
assert.strictEqual(dup.dropped.length, 1);
assert(/already counts Devour/.test(dup.dropped[0]));
assert.strictEqual(dup.status.skills.length, 1);
const rem = apply({ skills: ['Devour'] }, [{ field: 'skills', op: 'remove', value: 'devour' }]);
assert.strictEqual(rem.status.skills.length, 0);
const remMiss = apply({ skills: ['Devour'] }, [{ field: 'skills', op: 'remove', value: 'Flight' }]);
assert.strictEqual(remMiss.dropped.length, 1);
assert(/holds no such skill/.test(remMiss.dropped[0]));

/* ---- 4. the label, the log line and the award shape ---- */
assert.strictEqual(API.rpgChangeLabel({ field: 'skill_xp', op: 'add', key: 'Tracking', value: 15 }), 'Tracking +15 XP');
assert.strictEqual(API.rpgChangeLabel({ field: 'skill_xp', op: 'add', key: 'Tracking', value: -5 }), 'Tracking \u22125 XP');
assert.strictEqual(API.rpgChangeLabel({ field: 'skill_xp', op: 'set', key: 'Tracking', value: 50 }), 'Tracking XP \u2192 50');
const raisedLabel = apply({ skills: [{ name: 'Tracking', xp: 0 }] },
  [{ field: 'xp', op: 'add', value: 10 }, { field: 'skill_xp', op: 'add', key: 'Tracking', value: 15 }], { reason: 'Practice.' });
assert(/Tracking \+15 XP/.test(raisedLabel.award.label), raisedLabel.award.label);

const skillLine = API.rpgAwardText({ xp: 0, from: 0, at: 5, reason: 'Followed the tracks.',
  skills: [{ name: 'Tracking', xp: 30, from: 0 }] });
assert(skillLine.includes('Tracking +30 XP'), skillLine);
assert(!/\+0 XP/.test(skillLine), 'a skill-only award does not print +0 XP: ' + skillLine);
const bothTxt = API.rpgAwardText({ xp: 10, from: 0, at: 5, skills: [{ name: 'Tracking', xp: 30, from: 0 }] });
assert(bothTxt.startsWith('+10 XP') && bothTxt.includes('Tracking +30 XP'), bothTxt);

const aw = API.rpgAwardIn({ xp: 0, from: 0, at: 2, reason: 'r',
  skills: [{ name: 'Tracking', xp: 30, from: 0 }, { name: 'Zero', xp: 0, from: 0 }] }, null);
assert(aw && aw.skills.length === 1, JSON.stringify(aw));
assert.strictEqual(aw.skills[0].name, 'Tracking');
const onlySkill = API.rpgAwardIn({ xp: 0, from: 0, at: 2, reason: '',
  skills: [{ name: 'Tracking', xp: 30, from: 0 }] }, null);
assert(onlySkill && onlySkill.skills.length === 1, 'a skill-only award is not dropped as empty');
assert.strictEqual(API.rpgAwardIn({ xp: 0, from: 0, at: 2, reason: '',
  skills: [{ name: 'Tracking', xp: 0, from: 0 }] }, null), null, 'a zero skill delta is not a log row');

/* ---- 5. the ledger reconciles skill XP from the replies ---- */
function row(id, award) { return { id: id, role: 'assistant', text: 'x', rpgAward: award }; }
const status2 = API.rpgNormalize({ skills: [{ name: 'Tracking', xp: 120, xpBase: 0 }], skillRule: '100' });
const rows = [
  row('m1', { xp: 0, from: 0, skills: [{ name: 'Tracking', xp: 30, from: 0 }] }),
  row('m2', { xp: 0, from: 0, skills: [{ name: 'Tracking', xp: 90, from: 30 }] })
];
const okLed = API.rpgLedger(status2, rows);
assert.strictEqual(okLed.changed, false);
assert.strictEqual(okLed.status.skills[0].xp, 120);
assert.strictEqual(okLed.status.skills[0].level, '2');
const gone = API.rpgLedger(status2, [rows[0]]);
assert.strictEqual(gone.changed, true, 'deleting the second reply moves the skill total');
assert.strictEqual(gone.status.skills[0].xp, 30);
assert.strictEqual(gone.status.skills[0].level, '1');
assert(/Tracking: the log says 30 XP/.test(gone.note || ''), gone.note);
const heal = API.rpgLedger(API.rpgNormalize({ skills: [{ name: 'Tracking', xp: 120, xpBase: 0 }] }), [rows[0]]);
assert.strictEqual(heal.changed, true);
assert.strictEqual(heal.status.skills[0].xp, 30);
const noAwards = API.rpgLedger(API.rpgNormalize({ skills: [{ name: 'Tracking', xp: 500 }] }), []);
assert.strictEqual(noAwards.changed, false, 'no log keeps the number the player typed');
assert.strictEqual(noAwards.status.skills[0].xp, 500);
const typedFloor = API.rpgLedger(API.rpgNormalize({ skills: [{ name: 'Tracking', xp: 500, xpBase: 400 }] }),
  [row('m1', { xp: 0, from: 0, skills: [{ name: 'Tracking', xp: 100, from: 0 }] })]);
assert.strictEqual(typedFloor.changed, false, 'a typed skill XP moves the floor, not the log');
assert.strictEqual(typedFloor.status.skills[0].xp, 500);

/* ---- 6. Undo reverses one approved skill change ---- */
const beforeU = API.rpgNormalize({ skills: [{ name: 'Tracking', xp: 30, xpBase: 0 }], skillRule: '100' });
const chU = [{ field: 'skill_xp', op: 'add', key: 'Tracking', value: 90 }];
const snapU = API.rpgUndoSnap(beforeU, chU);
const appliedU = API.rpgApplyUpdate(beforeU, chU, { reason: 'x' });
assert.strictEqual(appliedU.status.skills[0].xp, 120);
assert.strictEqual(appliedU.status.skills[0].level, '2');
const undone = API.rpgUndoUpdate(appliedU.status, chU, snapU, appliedU.award.xp);
assert.strictEqual(undone.skills[0].xp, 30);
assert.strictEqual(undone.skills[0].level, '1');
assert.strictEqual(undone.skills[0].xpBase, 0);

const beforeNew = API.rpgNormalize({ skills: [] });
const chNew = [{ field: 'skills', op: 'add', value: 'Sailing' }, { field: 'skill_xp', op: 'add', key: 'Sailing', value: 40 }];
const snapNew = API.rpgUndoSnap(beforeNew, chNew);
const appliedNew = API.rpgApplyUpdate(beforeNew, chNew, { reason: 'x' });
assert.strictEqual(appliedNew.status.skills[0].xp, 40);
assert.strictEqual(appliedNew.status.skills[0].level, '1');
const undoneNew = API.rpgUndoUpdate(appliedNew.status, chNew, snapNew, appliedNew.award.xp);
assert.strictEqual(undoneNew.skills.length, 0, 'undo of a new skill removes it again');

/* A proposal approved before skill XP existed carries no skill snapshot. */
const legacyStatus = API.rpgNormalize({ skills: ['Devour', 'Stealth'] });
const legacySnap = { attributes: {}, level: '1', xpToNext: null, xpBase: null, xpBank: 0 };
const legacyUndone = API.rpgUndoUpdate(legacyStatus, [{ field: 'skills', op: 'add', value: 'Stealth' }], legacySnap, 0);
assert.strictEqual(legacyUndone.skills.map(function (s) { return s.name; }).join('|'), 'Devour', 'old undo still removes an added skill');

/* ---- 7. the prompt: skills carry levels, the model proposes skill XP only ---- */
const prompt = API.rpgStatusPrompt({ rpgStatus: { enabled: true, level: '1', xp: 0, suggestionsEnabled: true, skillRule: '100',
  skills: [{ name: 'Tracking', xp: 120 }] } });
assert(prompt.includes('Skills: [{"name":"Tracking","level":"2","xp":120,"nextAt":200,"toNext":80}]'), prompt.split('\n').filter(function (l) { return /^Skills:/.test(l); }).join('\n'));
assert(/Skill curve: 100 XP per level/.test(prompt), 'the prompt states the skill curve');
assert(/never state, set or restate a skill level/.test(prompt), 'the prompt says the app owns the skill level');
assert(/skill_xp add\/set with key \(the skill name\)/.test(prompt), 'the ask names the skill_xp field');
assert(/never propose a skill level/.test(prompt), 'the ask forbids proposing a skill level');
const geoP = API.rpgStatusPrompt({ rpgStatus: { enabled: true, level: '1', xp: 0, suggestionsEnabled: true, skillRule: '100 x1.5',
  skills: [{ name: 'Tracking', xp: 250 }] } });
assert(/Skill curve: 100 XP per level, each one ×1\.5 the last/.test(geoP));
assert(geoP.includes('"level":"3"'), 'the derived level follows the skill curve in the prompt');
const noSk = API.rpgStatusPrompt({ rpgStatus: { enabled: true, level: '1', xp: 0, suggestionsEnabled: true } });
assert(/Skills: empty — no skill is recorded yet/.test(noSk), 'an empty skill list is said, not hidden');
assert(/Skill curve: 100 XP per level/.test(noSk));
const off = API.rpgStatusPrompt({ rpgStatus: { enabled: true, level: '1', xp: 0, suggestionsEnabled: false } });
assert(!/^Skills:/m.test(off), 'with suggestions off the empty skill line stays unsaid');
assert(off.includes('Status suggestions are disabled'));
const manualChat = API.rpgStatusPrompt({ rpgStatus: { enabled: true, level: '3', xp: 45, xpToNext: 100,
  attributes: { Strength: '8' }, skills: ['Swordsmanship'], inventory: ['Iron sword'], notes: ['Find the old map'], suggestionsEnabled: true } });
assert(!/Curve:/.test(manualChat), 'a manual chat is still not told about a main curve');
assert(!/computed by the app/.test(manualChat), 'a manual chat is still not told its main level is derived');

/* The app-level wrapper writes through the same engine. */
const appSrc = fs.readFileSync(path.join(root, 'horde-studio-mobile/js/app.js'), 'utf8');
assert(appSrc.includes("body.querySelector('#rpg-skill-rule')"), 'the sheet collects the skill curve');
assert(appSrc.includes('function parseRpgSkills('), 'the sheet parses skill lines');
assert(appSrc.includes('function rpgQuickSkillsHtml('), 'the sheet draws the skill quick rows');
assert(appSrc.includes('rpgQuickSkillsHtml(current.skills, v.skillRule, current.skillRanks)'), 'the sheet renders the skill rows');

console.log('rpg-skills-test: skill data, old-chat reading, skill curve, parser, apply, labels, log line, ledger reconciliation, undo and prompt pass');
