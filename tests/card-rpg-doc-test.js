#!/usr/bin/env node
/* CARDS.md's ledger section is the only thing a card author has to go on, and a
   document like that rots in one specific way: the app grows an accepted field, or
   a bound moves, and the author follows the doc and is dropped silently — because
   the parser's failure mode is silence, not an error. So every field name and every
   number the section claims is derived here from the real code, by experiment
   wherever the parser can be made to answer for itself (offer a payload just past
   the bound and see whether it bites) and from the source where it cannot.

   The table in the doc is load-bearing rather than illustrative: a row whose Ops
   cell is filled is a claim the parser accepts that pair, and a row whose Ops cell
   is `—` is a claim it does not. Checked in both directions, so a field the
   grammar grows without a row goes red here too.

   Usage: node tests/card-rpg-doc-test.js
*/
'use strict';
var fs = require('fs');
var path = require('path');
var vm = require('vm');

var ROOT = path.join(__dirname, '..');
var JS = path.join(ROOT, 'horde-studio-mobile', 'js');
var pass = 0, fail = 0;
function ok(name, cond, detail) {
  if (cond) { pass++; console.log('  ok   ' + name); }
  else { fail++; console.log('  FAIL ' + name + (detail !== undefined ? '  → ' + detail : '')); }
}
function same(name, got, want) {
  ok(name, String(got) === String(want), JSON.stringify(String(got)) + ' != ' + JSON.stringify(want));
}

function loadApi() {
  var sb = {
    console: console, JSON: JSON, Math: Math, Date: Date, Promise: Promise, Object: Object,
    Array: Array, String: String, Number: Number, RegExp: RegExp, Error: Error, isNaN: isNaN,
    parseInt: parseInt, parseFloat: parseFloat, isFinite: isFinite, TextEncoder: TextEncoder
  };
  sb.window = sb;
  vm.runInNewContext(fs.readFileSync(path.join(JS, 'api.js'), 'utf8'), sb, { filename: 'api.js' });
  return sb.API;
}
var API = loadApi();
var apiSrc = fs.readFileSync(path.join(JS, 'api.js'), 'utf8');
var appSrc = fs.readFileSync(path.join(JS, 'app.js'), 'utf8');
var cards = fs.readFileSync(path.join(ROOT, 'CARDS.md'), 'utf8');

/* Isolated to the one section: a "600 characters" elsewhere in CARDS.md is about a
   different bound, and a second table added further down must not let a stale row
   here pass by matching against the wrong prose. */
var from = cards.indexOf('## The RPG status ledger');
var section = from === -1 ? '' : cards.slice(from, cards.indexOf('\n## ', from + 10));
ok('CARDS.md has a ledger section for card authors', section.length > 2000, section.length + ' chars');

console.log('\nthe table and the parser agree, both ways');
var rows = [];
section.split('\n').forEach(function (line) {
  var m = line.match(/^\|\s*`([a-zA-Z_]+)`\s*\|([^|]*)\|/);
  if (m) rows.push({ field: m[1], ops: (m[2].match(/`([a-z]+)`/g) || []).map(function (x) { return x.replace(/`/g, ''); }) });
});
ok('the table is readable and names a handful of fields', rows.length >= 6, rows.map(function (r) { return r.field; }).join(', '));

function probe(field, op) {
  var c = { field: field, op: op };
  if (field === 'xp') c.value = op === 'add' ? 10 : 50;
  else if (field === 'level' || field === 'xpToNext') c.value = 7;
  else if (field === 'attributes') { c.key = 'Strength'; c.value = '8'; }
  else if (field === 'skill_xp') { c.key = 'Tracking'; c.value = op === 'add' ? 10 : 50; }
  else if (field === 'attribute_xp') { c.key = 'Strength'; c.value = op === 'add' ? 10 : 50; }
  else if (field === 'effect') { c.key = 'Bleeding'; if (op !== 'remove') c.value = 2; }
  else c.value = 'a brass key';
  var parsed = API.parseRpgUpdate('<rpg_update>' + JSON.stringify({ reason: 'probe', changes: [c] }) + '</rpg_update>');
  return !!(parsed && parsed.changes.length);
}
rows.forEach(function (r) {
  if (!r.ops.length) {
    ok('`' + r.field + '` is refused, as its `—` promises',
      !probe(r.field, 'set') && !probe(r.field, 'add'),
      'the parser took it, so the doc promises a refusal that does not happen');
    return;
  }
  r.ops.forEach(function (op) {
    ok('`' + r.field + ' ' + op + '` is accepted, as the table claims', probe(r.field, op),
      'the parser drops it — an author is told to write something that silently does nothing');
  });
});

/* The whole reading side, not one function: v1.48.14 moved the field grammar into
   `rpgChangesFrom` so the tagged block and a wrapper-less trailing payload are
   validated by the same lines, and a slice named after one of those functions
   would have quietly covered none of them. */
var parseBody = apiSrc.slice(apiSrc.indexOf('function rpgChangesFrom'), apiSrc.indexOf('function stripRpgUpdate'));
var fromSource = {};
/* Every comparison against the field name, written either way round: the parser
   copies `c.field` into a local, so today the source says `field === 'xp'` and no
   `c.field === `. Matching both spellings means a refactor that inlines the local
   cannot hide a field from this check — and the declaration is `String(c.field ||
   '')`, with no `===`, so it cannot be mistaken for one either. */
(parseBody.match(/c?\.?field === '([a-zA-Z_]+)'/g) || []).forEach(function (x) {
  fromSource[/'([a-zA-Z_]+)'/.exec(x)[1]] = 1;
});
/* …plus the one array form the parser uses for the three list fields. */
var listArray = (parseBody.match(/\[((?:'[a-zA-Z]+',?\s*)+)\]\.indexOf\(field\)/) || [])[1] || '';
(listArray.match(/'([a-zA-Z]+)'/g) || []).forEach(function (x) { fromSource[x.replace(/'/g, '')] = 1; });
/* Vacuity guard: an extractor that found nothing would make the equality below
   "0 == 6" and pass on the day the parser is rewritten into a table of its own. */
ok('the extractor found the grammar it claims to read', Object.keys(fromSource).length >= 6,
  Object.keys(fromSource).join(', '));
var codeFields = Object.keys(fromSource).sort();
var tableFields = rows.filter(function (r) { return r.ops.length; }).map(function (r) { return r.field; }).sort();
ok('…and every field the parser takes has a row', codeFields.join(' ') === tableFields.join(' '),
  'parser: ' + codeFields.join(', ') + ' / table: ' + tableFields.join(', '));
ok('`xpToNext` is not in the grammar at all', codeFields.indexOf('xpToNext') === -1 && !probe('xpToNext', 'set'),
  'it is the app’s number');

console.log('\nthe bounds in the prose are the bounds in the code');
function tag(changes, extra) {
  return API.parseRpgUpdate('<rpg_update>' + JSON.stringify(Object.assign({ reason: 'r', changes: changes }, extra || {})) + '</rpg_update>');
}
var many = []; for (var i = 0; i < 21; i++) many.push({ field: 'skills', op: 'add', value: 'thing ' + i });
same('21 changes drop the block whole, as the 1-to-20 line says', tag(many), 'null');
same('20 do not', ((tag(many.slice(0, 20)) || {}).changes || []).length, 20);
var fat = '<rpg_update>' + JSON.stringify({ reason: new Array(8200).join('x'), changes: [{ field: 'xp', op: 'add', value: 1 }] }) + '</rpg_update>';
ok('a tag whose JSON runs past 8000 characters is refused', fat.indexOf('</rpg_update>') - 13 > 8000 &&
  API.parseRpgUpdate(fat) === null, 'inner length ' + (fat.indexOf('</rpg_update>') - 13));
same('1000001 XP is not a number the app keeps', tag([{ field: 'xp', op: 'add', value: 1000001 }]), 'null');
same('1000000 XP is', ((tag([{ field: 'xp', op: 'add', value: 1000000 }]) || {}).changes || [{}])[0].value, 1000000);
same('a negative `set` is refused', tag([{ field: 'xp', op: 'set', value: -5 }]), 'null');
same('a skill of 241 characters comes back at 240', (((tag([{ field: 'skills', op: 'add', value: new Array(242).join('a') }]) || {}).changes || [{}])[0].value || '').length, 240);
same('an attribute key of 49 comes back at 48', (((tag([{ field: 'attributes', op: 'set', key: new Array(50).join('k'), value: 'v' }]) || {}).changes || [{}])[0].key || '').length, 48);
same('and its value of 161 at 160', (((tag([{ field: 'attributes', op: 'set', key: 'k', value: new Array(162).join('v') }]) || {}).changes || [{}])[0].value || '').length, 160);
same('a level of 41 comes back at 40', (((tag([{ field: 'level', op: 'set', value: new Array(42).join('l') }]) || {}).changes || [{}])[0].value || '').length, 40);
same('a reason of 500 comes back at 400', (tag([{ field: 'xp', op: 'add', value: 1 }], { reason: new Array(501).join('r') }) || {}).reason.length, 400);
same('an unknown field is dropped and the good row survives', ((tag([{ field: 'gold', op: 'add', value: 5 }, { field: 'xp', op: 'add', value: 7 }]) || {}).changes || []).length, 1);

/* A bound the code moved and the prose did not is the actual failure this file
   exists for, so the numbers have to be printed in the section, not merely true. */
['≤ **8000 characters**', '**1 to 20**', '1000000', '≤ 240 chars', '≤ 48', '≤ 160', '≤ 40',
  '≤ **400 characters**', '≤ **200**', '≤ **600 characters**', '≤ 80 entries'].forEach(function (claim) {
  ok('the section says ' + claim, section.indexOf(claim) !== -1, 'not in the prose, though the code does it');
});

console.log('\nwhat the app does with an approved change');
var award = API.rpgAwardOf({ xp: 100 }, { xp: 250 }, [{ field: 'xp', op: 'add', value: 150 }],
  { at: 9, reason: 'Held the bridge through a full night', speaker: 'Sera' });
ok('the award is the object the section describes', award && award.xp === 150 && award.from === 100 &&
  award.at === 9 && award.speaker === 'Sera' && /full night/.test(award.reason), JSON.stringify(award));
/* `label` and `cut` exist only when there is something to say, so the claim pinned
   here is the one the doc makes: every key it lists is a key the award can carry. */
var awardKeys = Object.keys(API.rpgAwardIn({ xp: 1, from: 0, at: 0, label: 'l', reason: 'r', speaker: 's', cut: ['c'] }, null));
ok('every key of an award is one the section explains', awardKeys.every(function (k) {
  return section.indexOf('`' + k + '`') !== -1;
}), awardKeys.join(', ') + ' — the prose must name each one it promises the log can hold');
same('and the log clips the reason where the section says it does',
  API.rpgAwardIn({ xp: 1, from: 0, at: 0, reason: new Array(501).join('r') }, null).reason.length, 200);
['msg.rpgAward', 'xpBase', 'declined', 'rpgStatus'].forEach(function (key) {
  ok('the section names `' + key + '` as not yours to write', section.indexOf(key) !== -1);
});

console.log('\nthe four silences are in the code, not just in the doc');
same('a chat with the ledger off is given no block at all', API.rpgStatusPrompt({ rpgStatus: { enabled: false } }), '');
ok('a chat with suggestions off is told to output no tag',
  /Status suggestions are disabled\. Do not output an <rpg_update> block\./.test(
    API.rpgStatusPrompt({ rpgStatus: { enabled: true, suggestionsEnabled: false } })));
ok('a reroll, a replace-bubble and a continue offer nothing',
  appSrc.indexOf('suggestionsEnabled !== false && !(opts.rerollFor || opts.replaceBubble || opts.continueFor)') !== -1,
  'the gate moved or was loosened; the doc promises the tag is dropped there');
same('a second block wins and the first is ignored',
  ((API.parseRpgUpdate('<rpg_update>{"reason":"a","changes":[{"field":"xp","op":"add","value":1}]}</rpg_update>' +
    '<rpg_update>{"reason":"b","changes":[{"field":"xp","op":"add","value":2}]}</rpg_update>') || {}).changes || [{}])[0].value, 2);
ok('the refusal list is handed back to the model verbatim',
  API.rpgStatusPrompt({ rpgStatus: { enabled: true, declined: [{ label: 'a', at: 1 }] } })
    .indexOf('REFUSED BY THE PLAYER, do not offer again in this chat: a') !== -1);

console.log('\nwhat the card does get to say');
ok('`progression` is a real authoring field, labelled as the doc calls it',
  /\['progression', 'Story progression'\]/.test(apiSrc) && /extensions\.horde_studio\.progression/.test(section));
same('and 600 is its bound into the prompt', (apiSrc.match(/var DIRECTIVE_CHARS = (\d+)/) || [])[1], '600');
ok('the section tells an author to leave the numbers out',
  /restating figures in your card builds a second authority/.test(section));
/* The doc shows a worked example rather than a paraphrase, and an example is the
   part an author copies. So both sentences are taken out of the generator for the
   chat the doc names, and the section has to contain them — prose and code are
   allowed to move together, but not apart. The doc wraps its blockquote, so both
   sides are compared with runs of whitespace collapsed. */
var quotedChat = { enabled: true, xp: 405, rule: '100 x1.5' };
var shown = API.rpgStatusPrompt({ rpgStatus: quotedChat });
/* Blockquote markers first, then whitespace: the doc wraps its quote with `> ` on
   every line, and a `>` left in the middle would read as prose the generator never
   wrote. */
var flat = section.replace(/^>\s?/gm, '').replace(/\s+/g, ' ');
var curveLine = (shown.split('\n').filter(function (l) { return /^Level \d+ needs/.test(l); })[0] || '')
  .split(' The level and its threshold')[0];
var capLine = (shown.match(/One turn may move at most [^.]+\./) || [''])[0];
ok('the quoted curve sentence is exactly what the app writes', curveLine.length > 30 &&
  flat.indexOf(curveLine.replace(/\s+/g, ' ')) !== -1, curveLine);
ok('the quoted cap sentence is exactly what the app writes', capLine.length > 20 &&
  flat.indexOf(capLine.replace(/\s+/g, ' ')) !== -1, capLine);
ok('and the example really is that chat', /405 XP on `100 x1.5`/.test(section) &&
  String(API.rpgView(quotedChat).level) === '3', 'level ' + API.rpgView(quotedChat).level);
/* `text = API.stripRpgUpdate ? API.stripRpgUpdate(text) : text;` names it twice on
   one line, so the site is counted by line: one place strips the tag, which is what
   makes "a block in the greeting is never parsed and never removed" true. */
var stripLines = appSrc.split('\n').filter(function (l) { return l.indexOf('API.stripRpgUpdate') !== -1; });
ok('the greeting warning is true: only the reply pipeline strips the tag', stripLines.length === 1,
  stripLines.length + ' lines strip it, want 1: ' + stripLines.join(' / ').slice(0, 90));
/* v1.48.9: the export is a card author's instrument, so the section has to point at
   it and describe what it says — otherwise the advice is "read the app's mind". */
ok('the section says the transcript carries the ledger, and what that shows',
  section.indexOf('## RPG ledger') !== -1 && section.indexOf('Export') !== -1 &&
  section.indexOf('[Level:') !== -1, 'no export paragraph');
ok('one class, and the doc says it is on purpose',
  !/tracks|multiclass/i.test(Object.keys(API.rpgStatusDefaults()).join(' ')) && /One class, on purpose/.test(section));
same('the ledger is the documented set of keys', Object.keys(API.rpgStatusDefaults()).sort().join(' '),
  'attrRule attrXp attributes autoApprove declined effectLimit effects enabled inventory level notes rankRows rankSource rule skillRanks skillRule skills statusStyle suggestionsEnabled xp xpBank xpBase xpToNext');

console.log('\nlevel under a curve, level under manual — as the Kept-when column claims');
var curved = API.rpgApplyUpdate({ enabled: true, xp: 0, rule: '100' }, [{ field: 'level', op: 'set', value: 'Archmage' }], { at: 3 });
var manual = API.rpgApplyUpdate({ enabled: true, xp: 0, rule: 'manual', level: '1' }, [{ field: 'level', op: 'set', value: 'Archmage' }], { at: 3 });
ok('a curve refuses it and says so in `dropped`', curved.status.level === '1' && curved.dropped.length === 1,
  JSON.stringify({ level: curved.status.level, dropped: curved.dropped }));
same('manual keeps the string the model wrote', manual.status.level, 'Archmage');
same('and neither one moves the target by itself', manual.status.xpToNext, null);


console.log('\nthe legacy key is still dead, and the supported curve fields are named');
/* v1.48.11: the Solo Leveling card arrived holding `hs_rpg.level_curve`, and a comment
   in api.js implied the app read it. It does not, and a player who trusts the key ends up
   with a card that does its own arithmetic while the sheet sits at 0 XP. CARDS.md is the
   file an author is pointed at, so the dead key has to be named there, not just ruled out.
   v1.48.66: a card may give the two default curves through `extensions.horde_studio`
   (`level_curve`, `skill_curve`); the doc names those and says what they do. */
var curveSec = section;
ok('the ledger section names the key a card may already carry',
  curveSec.indexOf('hs_rpg.level_curve') !== -1, 'no hs_rpg.level_curve');
ok('…and says plainly that nothing reads it',
  /hs_rpg\.level_curve`?[^.]{0,160}(read by nothing|does nothing|no code path)/s.test(curveSec),
  'the claim is missing');
ok('…and names the supported default-curve fields instead',
  curveSec.indexOf('extensions.horde_studio.level_curve') !== -1 &&
  /extensions\.horde_studio\.level_curve`?[^.]{0,80}`skill_curve`/.test(curveSec),
  'no redirect to the supported fields');
ok('…and says where a new chat gets them — its sheet, where the player can edit them',
  /new chat's sheet/.test(curveSec) && /player can edit/.test(curveSec),
  'no sheet/editable wording');
var cardsFlat = fs.readFileSync(path.join(ROOT, 'CARDS.md'), 'utf8').replace(/\s+/g, ' ');
ok('the instructions section documents the curve fields and their 80-character bound',
  /`level_curve` \(the \*\*Level curve\*\*\), `skill_curve` \(the\s+\*\*Skill curve\*\*\)/.test(cardsFlat) &&
  /at most \*\*80 characters\*\*/.test(cardsFlat), 'the field docs are missing');
ok('the instructions section documents the skill cap and the rank list',
  /`skill_ranks` \(the \*\*Skill ranks\*\*\)/.test(cardsFlat) && /`cap:N`/.test(cardsFlat) &&
  /`E,D,C,B,A,S`/.test(cardsFlat), 'cap or skill_ranks missing from the instructions');
ok('the instructions section documents the attribute curve and attribute training',
  /`attribute_curve` \(the \*\*Attribute curve\*\*\)/.test(cardsFlat) &&
  /`attribute_xp`/.test(cardsFlat) && /Attribute curve/.test(section), 'attribute_curve missing from the docs');
var relNotes = fs.readFileSync(path.join(ROOT, 'RELEASE-NOTES.md'), 'utf8');
console.log('\nthe export path the docs name is a path the app has');
var viewsSrc = fs.readFileSync(path.join(JS, 'views.js'), 'utf8');
var readme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');

/* v1.48.13: three docs told a player "⋮ → Export → Markdown". No such item exists. The chat
   menu opens a sheet headed "Export transcript", and its second option reads "For publishing
   (.md)". The player wrote to ask where the Markdown option was — the only way this class of
   bug surfaces: the sentence reads perfectly and the app disagrees with it. Menu labels are
   built by concatenation all over these files, so the pin is "every word of the path appears
   in the shipped source", applied to the whole chain rather than to a harvested label set. */
var src = appSrc + viewsSrc;
['Export transcript', 'For publishing (.md)', 'For reading (.txt)', 'Backup (.json)'].forEach(function (l) {
  ok('the export sheet really offers “' + l + '”', src.indexOf(l) !== -1, l + ' is not in the app');
});
var cited = [];
[cards, relNotes, readme].forEach(function (doc) {
  var re = /\u22ee → ([^\n*`]{2,120}?)(?=\.\s|\.$|\n|\*)/g, m;
  while ((m = re.exec(doc))) cited.push(m[1].trim());
});
ok('the docs cite menu paths at all (a vacuous pass is worse than none)',
  cited.length >= 3, cited.length + ': ' + cited.join(' | '));
var dead = [];
cited.forEach(function (chain) {
  chain.split('\u2192').forEach(function (seg) {
    seg = seg.replace(/\*\*/g, '').replace(/`/g, '').trim();
    if (seg.length > 2 && src.indexOf(seg) === -1) dead.push(chain + '  ✕ ' + seg);
  });
});
ok('every “⋮ →” path in a doc is made of labels this app shows', dead.length === 0, dead.join(' | '));
ok('and the dead label stays dead: no doc sends anyone to “Export → Markdown”',
  !/Export → Markdown/.test(cards + relNotes + readme), 'the invented path is back');


/* ---- v1.48.28: the counted inventory, checked the way the table claims it ----
   A row in that table is a promise a card author writes against, and this feature is
   the one where the promise used to be wrong in the worst direction: the app kept ONE
   copy of a name handed to it three times, so the ledger and the sheet disagreed about
   what the player was carrying. Every line below asks the real writer, not the doc. */
console.log('\nthe counted inventory, as the row describes it');
var X = '×';
var invStatus = { enabled: true, level: '1', xp: 0, rule: 'manual', declined: [],
  attributes: {}, skills: [], inventory: [], notes: [] };
var lastDrop = [];
function loot(changes) {
  var r = API.rpgApplyUpdate(invStatus, changes, { at: 1, reason: 'x' });
  invStatus = r.status;
  lastDrop = r.dropped;
  return r;
}
function bag(status) { return JSON.stringify((status || invStatus).inventory); }
function items() { return Array.prototype.slice.call(arguments).map(function (t) { return '"' + t + '"'; }).join(','); }

same('two adds of one name are a stack of two, not a lost item',
  bag(loot([{ field: 'inventory', op: 'add', value: 'Torch' }, { field: 'inventory', op: 'add', value: 'Torch' }]).status),
  '[' + items('Torch ' + X + '2') + ']');
same('an explicit count rides in the value, as the row says',
  bag(loot([{ field: 'inventory', op: 'add', value: 'Arrow ×10' }]).status),
  '[' + items('Torch ' + X + '2', 'Arrow ' + X + '10') + ']');
same('a remove spends one and leaves the rest',
  bag(loot([{ field: 'inventory', op: 'remove', value: 'Torch' }]).status),
  '[' + items('Torch', 'Arrow ' + X + '10') + ']');
same('and matching is on the name alone, so any case finds it',
  bag(loot([{ field: 'inventory', op: 'remove', value: 'ARROW ×10' }]).status), '[' + items('Torch') + ']');
var ghost = loot([{ field: 'inventory', op: 'remove', value: 'Wand' }]);
same('a remove of what was never held takes nothing out', bag(ghost.status), '[' + items('Torch') + ']');
ok('…and it is said to the player, not swallowed as a completed sale',
  lastDrop.join(' ').indexOf('holds no such item') !== -1, lastDrop.join(' | '));
loot([{ field: 'inventory', op: 'add', value: 'Gem ×3' }]);
same('spending more than is held empties the stack instead of going negative',
  bag(loot([{ field: 'inventory', op: 'remove', value: 'Gem ×9' }]).status), '[' + items('Torch') + ']');
ok('…and says that it was the whole stack', lastDrop.join(' ').indexOf('only 3 were held') !== -1, lastDrop.join(' | '));
same('a zero count cannot be used to add nothing',
  bag(loot([{ field: 'inventory', op: 'add', value: 'Gem ×0' }]).status), '[' + items('Torch') + ']');
ok('…and refuses out loud rather than rounding up to one',
  lastDrop.join(' ').indexOf('count of zero neither adds nor spends') !== -1, lastDrop.join(' | '));
same('the same refusal covers a `×0` spend, as the row claims',
  bag(loot([{ field: 'inventory', op: 'remove', value: 'Torch ×0' }]).status), '[' + items('Torch') + ']');
same('skills stay a set, exactly as their row says',
  JSON.stringify(loot([{ field: 'skills', op: 'add', value: 'Riding' }, { field: 'skills', op: 'add', value: 'Riding' }]).status.skills.map(function (s) { return s.name; })),
  '["Riding"]');
same('a bare name is one, which is why an old chat reads unchanged',
  bag(API.rpgNormalize({ enabled: true, level: '1', xp: 0, rule: 'manual', declined: [], attributes: {},
    skills: [], inventory: ['Lantern'], notes: [] })), '["Lantern"]');
same('a hand-typed sheet is folded by the same rule the section promises',
  bag(API.rpgNormalize({ enabled: true, level: '1', xp: 0, rule: 'manual', declined: [], attributes: {},
    skills: [], notes: [], inventory: ['Rock', 'Rock', 'Rock', 'Cairn ×0'] })), '[' + items('Rock ' + X + '3') + ']');
same('and the bound is on lines, whatever they count',
  API.rpgNormalize({ enabled: true, level: '1', xp: 0, rule: 'manual', declined: [], attributes: {}, skills: [],
    notes: [], inventory: Array.apply(null, Array(90)).map(function (k, i) { return 'Item ' + i; }) }).inventory.length,
  80);
ok('the row itself carries the count notation, the refusal and the line-bound wording',
  has(section, '`×N`') && has(section, 'left in the bag') && has(section, 'refused where the player can see it') && has(section, '≤ 80 **lines**'),
  'one of the three claims is gone from the table');
ok('the section names the one obligation a counted bag puts on a card',
  has(flat, 'consistent about *what a thing is called*') && has(flat, 'two stacks of one'));

function has(hay, needle) { return hay.indexOf(needle) !== -1; }
function countOf(hay, needle) { return hay.split(needle).length - 1; }
ok('the block-size bound is 8000 in the code and in the prose',
  has(apiSrc, 'var RPG_BLOCK_MAX = 8000;') && has(section, '8000 characters'),
  'the constant or the claim moved');
ok('the changes cap is 20 in both readers, and the table quotes it',
  countOf(apiSrc, 'raw.changes.length > 20') === 2 && has(section, '**1 to 20**'),
  countOf(apiSrc, 'raw.changes.length > 20') + ' readers enforce it');
ok('a list entry is cut at 240 and a list keeps 80, as the rows say',
  has(apiSrc, '.slice(0, 240)') && has(apiSrc, '.slice(0, 80)') && has(section, 'string \u2264 240 chars'));
ok('the inventory row alone carries the line-bound wording',
  has(section, '\u2264 80 **lines**') && has(section, '\u2264 80 entries'),
  'one of the two wordings is gone');
ok('an attribute key is bounded at 48 and a value at 160, both places',
  has(apiSrc, '.slice(0, 48)') && has(apiSrc, '.slice(0, 160)') && has(section, '48 chars') && has(section, '160 chars'));
ok('a level string is bounded at 40 in code and in the row',
  has(apiSrc, '.slice(0, 40)') && has(section, 'string \u2264 40 chars'));
ok('the reason is read at 400 for review and kept at 200 in the log, as claimed',
  has(apiSrc, '.slice(0, 400)') && has(apiSrc, '.slice(0, 200)') &&
  has(section, '\u2264 **400 characters**') && has(section, 'keeps \u2264 **200**'));
ok('an xp integer is bounded at a million in code and in the row',
  has(apiSrc, 'Math.abs(n) <= 1000000') && has(section, '\u2264 1000000'));

/* ---- the contract list, and the currency of what it says about the transcript ---- */
console.log('\nthe contract a fixer works from is present, complete and current');
ok('the section carries the contract, inside itself', section.indexOf('The whole contract') !== -1);
ok('and it opens by saying a card has to contain nothing',
  has(flat, 'must contain for the ledger to work is **nothing**'));
['do not set the curve, the cap or the level', 'do not write an example block',
 'do not condition the reward on the end of a fight', 'do not recite a number forward',
 'do not name a field the parser does not know', 'do not add a \u201cdo not repeat yourself\u201d paragraph',
 'name items consistently'].forEach(function (line) {
  ok('the contract states \u201c' + line.slice(0, 34) + '\u2026\u201d', flat.indexOf(line) !== -1, 'missing');
});
var macros = [];
(apiSrc.match(/\{\{rpg\.[a-zA-Z]+\}\}/g) || []).forEach(function (m) {
  if (macros.indexOf(m) === -1) macros.push(m);
});
var docMacros = [];
(flat.match(/\{\{rpg\.[a-zA-Z]+\}\}/g) || []).forEach(function (m) {
  if (docMacros.indexOf(m) === -1) docMacros.push(m);
});
same('the doc lists exactly the macros the app expands',
  docMacros.slice().sort().join(' '), macros.slice().sort().join(' '));
ok('every macro the code expands is named in the doc\u2019s display paragraph',
  macros.length >= 5 && docMacros.length === macros.length, macros.join(' ') + ' vs ' + docMacros.join(' '));
ok('the dead key is still named as dead', /hs_rpg\.level_curve/.test(section) && /read by nothing/.test(flat));
ok('the doc tells the truth about what the model reads (v1.48.26)',
  !/no chat history contains/.test(flat) && /put back on its own line for that request/.test(flat),
  'the stale claim is back');
ok('and about the ledger bank (v1.48.27)', /xpBank/.test(section));

/* v1.48.30 — the doc quotes two bounds for the award label, and a bound nobody
   reads is a lie waiting to happen, so both numbers are lifted out of the code that
   enforces them and compared with the sentence. */
var _lab = apiSrc.slice(apiSrc.indexOf('function rpgDeclinedLabel'));
_lab = _lab.slice(0, _lab.indexOf('\n  }'));
var _capItems = (_lab.match(/slice\(0, (\d+)\)\.map\(rpgChangeLabel\)/) || [])[1];
var _capChars = (_lab.match(/join\(', '\)\.slice\(0, (\d+)\)/) || [])[1];
ok('the award label bounds in the doc are the ones in the code',
  _capItems === '4' && _capChars === '160' &&
  flat.indexOf('the first **4** changes joined and capped at **160** characters') !== -1,
  'code says ' + _capItems + '/' + _capChars + ', the doc says otherwise');
/* no `at`: the export adds the turn and the running total beside this sentence, and
   the doc quotes the sentence alone. */
var _rendered = API.rpgAwardText({ xp: 20,
  label: '+20 XP, inventory \u2212 Dragon scale, inventory \u2212 Red orc mana stone' });
ok('and the example line the doc quotes is what the log really renders (v1.48.30)',
  flat.indexOf(_rendered) !== -1 && flat.indexOf('not just the number') !== -1, _rendered);

/* v1.48.29 — a sale that sold nothing. The export was read line by line: 18 applied
   awards, four of them touched the bag, every one of those four was a `+`, and the
   turn that "sells six things to the association" carried `+20 XP` and no `-` at
   all. So the doc has to say that prose is not a ledger write, and because it now
   quotes a sentence the sheet prints, that quote is checked against app.js too. */
ok('a `-` line is named as the only thing that takes an item out',
  flat.indexOf('What takes an item *out* is a `-` line, and nothing else') !== -1);
ok('and prose alone is named as changing nothing',
  flat.indexOf('no `-` beneath it leaves the bag exactly as it was') !== -1);
ok('the sheet sentence the doc quotes is the sentence the app prints',
  flat.indexOf('Nothing in this update touches the bag') !== -1 &&
  appSrc.indexOf('Nothing in this update touches the bag') !== -1 &&
  /if \(!touchesBag && bag\.length\)/.test(appSrc),
  'the doc promises a line the sheet does not say');


console.log('\nthe v1.48.30 paragraph: names, and what the app does with them');
(function () {
  var para = (cards.match(/\*\*Names, and what the app does with them[\s\S]*?\n\n/) || [''])[0];
  ok('the paragraph exists where the bag section ends', para.length > 200, 'not found at all');
  ok('it does not promise an op the parser refuses', /`attributes` `add`|attributes` `add`/.test(para) &&
    probe('attributes', 'add'), 'the paragraph leans on `attributes add` and the parser dropped it');
  /* One applied change list per claim in the paragraph, run against rpgApplyUpdate. */
  var raised = API.rpgApplyUpdate(Object.assign({ enabled: true, level: '1', xp: 0, rule: 'manual',
    attributes: { Strength: '11' }, skills: [], notes: [], inventory: [] }),
    [{ field: 'attributes', op: 'add', key: 'Strength', value: '2' }], {});
  same('`add` `2` on a held 11 is 13, as the paragraph says', raised.status.attributes.Strength, '13');
  var folded = API.rpgApplyUpdate(Object.assign({ enabled: true, level: '1', xp: 0, rule: 'manual',
    attributes: { Strength: '11' }, skills: [], notes: [], inventory: [] }),
    [{ field: 'attributes', op: 'add', key: '  strength\t ', value: '2' }], {});
  ok('a name padded or re-cased is still the same entry', folded.status.attributes.Strength === '13' &&
    Object.keys(folded.status.attributes).length === 1, JSON.stringify(folded.status.attributes));
  var runFold = API.rpgApplyUpdate(Object.assign({ enabled: true, level: '1', xp: 0, rule: 'manual',
    attributes: { 'Second Wind': '1' }, skills: [], notes: [], inventory: [] }),
    [{ field: 'attributes', op: 'add', key: 'Second   wind', value: '2' }], {});
  ok('runs of spaces fold; a name with different WORDS still does not',
    runFold.status.attributes['Second Wind'] === '3' && Object.keys(runFold.status.attributes).length === 1,
    JSON.stringify(runFold.status.attributes));
  var twice = API.rpgApplyUpdate(Object.assign({ enabled: true, level: '1', xp: 0, rule: 'manual',
    attributes: {}, skills: ['Devour'], notes: [], inventory: [] }),
    [{ field: 'skills', op: 'add', value: 'DEVOUR' }], {});
  ok('a skill is held once, whatever the reply\u2019s case', twice.status.skills.length === 1 &&
    twice.status.skills[0].name === 'Devour' && twice.dropped.length === 1, JSON.stringify(twice.status.skills));
  var two = API.rpgApplyUpdate(Object.assign({ enabled: true, level: '1', xp: 0, rule: 'manual',
    attributes: {}, skills: [], notes: ['Oath'], inventory: [] }),
    [{ field: 'notes', op: 'add', value: 'oath' }], {});
  ok('notes are the exception the paragraph admits', two.status.notes.length === 2,
    'the app merged two sentences — the paragraph says it must not');
  ok('the bound the paragraph names is the bound in the code', /±1000000/.test(para) &&
    /Math\.max\(-1000000, Math\.min\(1000000/.test(apiSrc), 'the paragraph quotes a number the code does not use');
  var big = API.rpgApplyUpdate(Object.assign({ enabled: true, level: '1', xp: 0, rule: 'manual',
    attributes: { Strength: '999999' }, skills: [], notes: [], inventory: [] }),
    [{ field: 'attributes', op: 'add', key: 'Strength', value: '5' }], {});
  same('and a total past it is applied as far as it fits', big.status.attributes.Strength, '1000000');
  ok('with the remainder said, not swallowed', big.dropped.length === 1, JSON.stringify(big.dropped));
})();

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
