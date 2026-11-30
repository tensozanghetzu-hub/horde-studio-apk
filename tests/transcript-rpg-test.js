#!/usr/bin/env node
/* v1.48.9: the transcript can answer "did the level system work?".

   A player runs 38 turns of a card with its own `[Level: 2] [Exp: 40/60]` lines in
   the prose, exports the chat, and the file shows … the prose. That is what the
   export used to contain: `transcriptParts` carried `who`, `text`, `image` and the
   memory, and nothing else — so the ledger's facts (what was approved, on which
   reply, what is still unreviewed, what was refused) were invisible exactly where
   they were needed, and "it seemed to work and then it didn't" could not be told
   apart from "it never ran".

   So the export now reads the ledger the sheet reads. This file drives the real
   `App.transcriptParts` / `renderTranscriptMd` / `renderTranscriptTxt` over rows
   that hold an award, a pending proposal, a dismissal, an XP-less approval, a
   hand-written level line and a leaked tag, and checks what the player ends up
   holding. The point is not that a line exists; it is that the line says the true
   number — so every figure asserted here is compared against what `API.rpgLedger`
   and `API.rpgAwardText` say, never against a number written into this file.

   Usage: node tests/transcript-rpg-test.js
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
function has(needle, inWhat) { return String(inWhat).indexOf(needle) !== -1; }

function world(session, msgs) {
  var sb = {
    console: console, JSON: JSON, Promise: Promise, Object: Object, Array: Array,
    String: String, Number: Number, Math: Math, Date: Date, RegExp: RegExp, Error: Error,
    isNaN: isNaN, parseInt: parseInt, parseFloat: parseFloat, isFinite: isFinite,
    setTimeout: function (fn) { return fn && fn(); }, clearTimeout: function () {},
    setInterval: function () { return 0; }, clearInterval: function () {},
    /* The engine is real: a second implementation of the arithmetic here would let
       the export and the app disagree and both look green. */
    Store: {
      settings: { userName: 'Blu' }, characters: [], personas: [],
      init: function () { return Promise.resolve(); },
      getMessages: function () { return Promise.resolve(msgs); },
      putSession: function (s) { return Promise.resolve(s); }
    },
    IDB: {
      get: function () { return Promise.resolve(session); },
      getAll: function () { return Promise.resolve([]); },
      getAllByIndex: function () { return Promise.resolve(msgs); }
    },
    Views: { thread: function () {}, appendMessage: function () { return {}; }, stickToBottom: function () {} },
    UI: {
      toast: function () {}, sheet: function () { return Promise.resolve(null); },
      esc: function (s) { return String(s == null ? '' : s); }, icon: function () { return ''; },
      confirm: function () { return Promise.resolve(true); }, download: function () {}
    },
    document: { querySelector: function () { return null; }, querySelectorAll: function () { return []; }, addEventListener: function () {}, getElementById: function () { return null; } }
  };
  sb.window = sb;
  vm.runInNewContext(fs.readFileSync(path.join(JS, 'api.js'), 'utf8'), sb, { filename: 'api.js' });
  vm.runInNewContext(fs.readFileSync(path.join(JS, 'app.js'), 'utf8'), sb, { filename: 'app.js' });
  sb.App.state = { char: { id: 'c1', name: 'Solo Leveling RPG' }, session: session, messages: msgs, busy: false };
  return { App: sb.App, API: sb.API, session: session, msgs: msgs };
}

/* A run like the one that prompted this: the card kept its own counters in the
   prose, the ledger recorded one approved change, one proposal was never reviewed,
   one was refused, one approval moved no XP, and one reply still holds a tag. */
function CURVE(extra) {
  return Object.assign({
    enabled: true, level: '2', xp: 30, xpToNext: null, xpBase: null, rule: '20 max:40',
    attributes: { Fatigue: '14' }, skills: [], inventory: [], notes: [],
    declined: [{ label: '+40 XP for a C-rank kill', at: 12 }], suggestionsEnabled: true
  }, extra || {});
}
function rows(opts) {
  opts = opts || {};
  return [
    { id: 'm1', sessionId: 's1', role: 'assistant', createdAt: 1, text: 'You step up to the crystal. [Level: 1] [Exp: 0/20]' },
    { id: 'm2', sessionId: 's1', role: 'user', createdAt: 2, text: 'I stab the goblin.' },
    {
      id: 'm3', sessionId: 's1', role: 'assistant', createdAt: 3,
      text: 'Two fall before the third turns. [Level: 2] [Exp: 30/20]',
      rpgAward: opts.keepAward === false ? undefined : { xp: 30, from: 0, at: 3, reason: 'Two goblins down', label: '+30 XP', speaker: 'Solo Leveling RPG' },
      rpgStatusProposal: { state: 'applied', reason: 'Two goblins down', changes: [{ field: 'xp', op: 'add', value: 30 }] }
    },
    {
      id: 'm4', sessionId: 's1', role: 'assistant', createdAt: 4,
      text: 'The dragon waits. [Level: 2] [Exp: 30/20]',
      rpgStatusProposal: { state: 'pending', reason: 'Wound the dragon', changes: [{ field: 'xp', op: 'add', value: 80 }] }
    },
    {
      id: 'm5', sessionId: 's1', role: 'assistant', createdAt: 5, text: 'You sit down and breathe.',
      rpgStatusProposal: { state: 'dismissed', reason: 'Fatigue drops', changes: [{ field: 'attributes', op: 'set', key: 'Fatigue', value: '9' }] }
    },
    {
      id: 'm6', sessionId: 's1', role: 'assistant', createdAt: 6, text: 'The meditation holds.',
      rpgStatusProposal: { state: 'applied', reason: 'A skill earned', changes: [{ field: 'skills', op: 'add', value: 'Combat meditation' }] }
    }
  ].concat(opts.leak ? [{ id: 'm7', sessionId: 's1', role: 'assistant', createdAt: 7, text: 'Raw: <rpg_update>{"reason":"x","changes":[{"field":"xp","op":"add","value":1}]}</rpg_update>' }] : []);
}

/* The payload a model writes when it reads the ask and forgets the wrapper — reply
   [10] of "Blu enters the D-rank gate", copied out of the export at byte level. */
const BARE = '{"reason":"Slaying three green orcs in the D-rank gate","changes":[{"field":"xp","op":"add","value":15}]}';

function build(status, opts) {
  opts = opts || {};
  /* Which rows the ledger can see at all:
       noProposals — every proposal is taken back out, i.e. a model that never asked;
       keepState — exactly one proposal of that state survives and the rest go, so a
         chat whose only signal is a dismissal, a pending offer or an approval can be
         built on its own; keepState alongside noProposals means 'nothing but this one';
       keepAwards:false — the awards come off the replies too, which is the difference
         between a chat the player graded and one whose file was edited by hand;
       noBorn — the session has no recorded start date, the one field a byline must not
         invent out of the clock. */
  var session = { id: 's1', charId: 'c1', title: 'Blu\u2019s Secret S-Rank Awakening',
    createdAt: 1, rpgStatus: status };
  var msgs = rows(opts).map(function (m) {
    var copy = Object.assign({}, m);
    /* unread: how many assistant rows carry the discarded-block flag */
    if (opts.keepAwards === false) delete copy.rpgAward;
    if (opts.noProposals && !opts.keepState) delete copy.rpgStatusProposal;
    if (opts.noProposals && !opts.keepState) return copy;
    var proposal = copy.rpgStatusProposal;
    var keep = proposal && (!opts.keepState || proposal.state === opts.keepState) &&
      !(opts.keepState === 'applied' && !copy.rpgAward);
    if (!keep) delete copy.rpgStatusProposal;
    return copy;
  });
  if (opts.unread) {
    /* Replies that put a block up and had the parser refuse it: the flag the pipeline
       sets before it strips the tag. A number marks the first N assistant rows, an
       array marks those ids — m3 is the one that also holds a real award. */
    var left = typeof opts.unread === 'number' ? opts.unread : 0;
    var ids = Array.isArray(opts.unread) ? opts.unread : null;
    msgs = msgs.map(function (m) {
      if (m.role === 'user') return m;
      if (ids) return ids.indexOf(m.id) === -1 ? m : Object.assign({}, m, { rpgUpdateUnread: true });
      if (left <= 0) return m;
      left--;
      return Object.assign({}, m, { rpgUpdateUnread: true });
    });
  }
  if (opts.unwrapped) {
    /* v1.48.14: rows a build that looked only for tags wrote. The payload is in the
       text, with no flag and no proposal beside it, because nothing read it — which
       is exactly how the 30/11 chat came to be filed under "never proposed". */
    var leftRaw = typeof opts.unwrapped === 'number' ? opts.unwrapped : 0;
    msgs = msgs.map(function (m) {
      if (m.role === 'user' || leftRaw <= 0) return m;
      leftRaw--;
      return Object.assign({}, m, { text: m.text + '\n\n' + BARE });
    });
  }
  if (opts.truncated) {
    /* v1.48.15: `finishReason` is the only evidence a row keeps of a reply that
       ended because the budget ended. It never reached this file before, because
       neither did the backup carry it — which is the bug this block pins. */
    var leftCut = typeof opts.truncated === 'number' ? opts.truncated : 0;
    msgs = msgs.map(function (m) {
      if (m.role === 'user' || leftCut <= 0) return m;
      leftCut--;
      return Object.assign({}, m, { finishReason: 'length' });
    });
  }
  if (opts.noBorn) delete session.createdAt;
  var w = world(session, msgs);
  var parts = w.App.transcriptParts(w.session, { id: 'c1', name: 'Solo Leveling RPG' }, w.msgs);
  var ledger = w.API.rpgLedger(status || {}, w.msgs);
  return {
    w: w, parts: parts, ledger: ledger,
    md: w.App.renderTranscriptMd(parts, w.session.title, 'Solo Leveling RPG'),
    txt: w.App.renderTranscriptTxt(parts, w.session.title, 'Solo Leveling RPG'),
    session: w.session, msgs: w.msgs
  };
}

console.log('\nthe head of the file says what the ledger is');
var run = build(CURVE());
var head = run.parts.rpgLines.join('\n');
ok('the curve is quoted as the player typed it', has('curve 20 max:40', head), head.split('\n')[0]);
ok('with the level, the total, what is left and the cap', has('level 2', head) && has('30 XP', head) &&
  has('10 to go', head) && has('at most 40 XP a turn', head), head.split('\n')[0]);
ok('the total in the header is the one the log adds up to, not the cached one',
  has('\u00b7 ' + run.ledger.expected + ' XP \u00b7', head) || has('\u00b7 ' + run.ledger.expected + ' XP\n', head),
  'expected ' + run.ledger.expected + ' / ' + head.split('\n')[0]);
ok('and every count the run earned is named once', has('1 approved change logged on replies', head) &&
  has('1 proposal still waiting to be reviewed', head) && has('1 dismissed here', head) &&
  has('1 applied with no XP to log', head), head.split('\n')[1]);
ok('the floor is shown as the player left it', has('your own 0 XP, then +30 from the log', head), head.split('\n')[1]);
/* Two lines only when they are true: no leak, so no leak sentence, and no
   disagreement between the log and the cache, so no repair sentence. A diagnostic
   that narrates nothing is a diagnostic nobody reads. */
ok('nothing is invented for a fact that is not true',
  !has('raw <rpg_update>', head) && !has('disagree', head) && head.split('\n').length === 3, head);

console.log('\na reply says what it changed');
var award = run.w.msgs[2].rpgAward;
var line = run.parts.turns[2].note;
ok('the award line is the sheet\u2019s own sentence, then the running total', has(run.w.API.rpgAwardText(award), line) &&
  has('30 XP', line) && has('level 2', line), line);
ok('the pending one names its reason so the player knows what they skipped',
  has('a status change was proposed here and never reviewed: Wound the dragon', run.parts.turns[3].note), run.parts.turns[3].note);
ok('the dismissed one says it is on the record',
  has('the model is told not to offer it again', run.parts.turns[4].note), run.parts.turns[4].note);
ok('an approval that moved no XP still says so, instead of looking untouched',
  has('it moved no XP, so there is nothing to log', run.parts.turns[5].note), run.parts.turns[5].note);
ok('a reply with neither says nothing at all', run.parts.turns[0].note === '' && run.parts.turns[1].note === '',
  JSON.stringify([run.parts.turns[0].note, run.parts.turns[1].note]));
ok('markdown puts it under the reply, txt without the markup', has('\n\n*(' + line + ')*', run.md) &&
  has('(ledger: ' + line + ')', run.txt));

console.log('\nthe diagnosis an export exists for');
ok('it counts the replies printing their own level lines', has('3 replies print a `[Level:`-style line of their own', run.md));
ok('and says whose number is the app\u2019s', has('The app\u2019s number is the one above', run.md));
var leaky = build(CURVE(), { leak: true });
ok('a raw tag still in a stored reply is called out, singular', has('1 reply still carries a raw <rpg_update> block', leaky.md), leaky.parts.rpgLines[2] || '');
var clean = build(CURVE({ xp: 30 }), {});
ok('and the line is absent when the tag was stripped as usual', !has('raw <rpg_update>', clean.md));
var poisoned = build(CURVE({ xp: 999 }));
ok('a cached total the log contradicts is reported, not hidden', has('The log and the stored total disagree', poisoned.md) &&
  has(String(poisoned.ledger.expected), poisoned.md), poisoned.parts.rpgLines[2] || '');
var quiet = build(CURVE(), { keepAwards: false });
ok('a chat that approved nothing says the plain thing', has('0 approved changes logged on replies', quiet.md) &&
  !has('The log and the stored total disagree', quiet.md), quiet.parts.rpgLines[1]);

console.log('\nand when tracking was never on');
var off = build(null);
ok('the file says what the rows actually hold',
  has('RPG tracking: off', off.md) &&
    has('4 proposals the model put up while tracking ran', off.md) &&
    has('1 approved change logged while it was on is still on the reply below', off.md),
  off.parts.rpgLines[0]);
ok('…and says nothing was read only when nothing was',
  (function () {
    var offQuiet = build({ enabled: false, level: '1', xp: 0, rule: '20', xpBase: null },
      { noProposals: true });
    return has('RPG tracking: off', offQuiet.md) &&
      has('No proposal was read in this chat', offQuiet.md);
  })(), build({ enabled: false, level: '1', xp: 0, rule: '20', xpBase: null },
    { noProposals: true }).parts.rpgLines[0]);
ok('and that the level lines below are prose', has('any level or XP line below is prose the model wrote', off.md));
var plain = world({ id: 's1', charId: 'c1', title: 'Plain', createdAt: 1, rpgStatus: null },
  [{ id: 'p1', sessionId: 's1', role: 'assistant', createdAt: 1, text: 'Just prose.' }]);
var plainMd = plain.App.renderTranscriptMd(plain.App.transcriptParts(plain.session, { id: 'c1', name: 'Nadia' }, plain.msgs), 'Plain', 'Nadia');
ok('a chat that never used the ledger gets no section about it', !has('RPG tracking', plainMd) && !has('(ledger:', plainMd), plainMd.slice(-120));
var offLate = build({ enabled: false, level: '2', xp: 30, rule: '20', xpBase: null });
ok('a ledger switched off after awards says which of the two it was',
  has('1 approved change', offLate.md) && has('is still on the reply below', offLate.md), offLate.parts.rpgLines[0]);

console.log('\nthe silence that was not nothing');

/* v1.48.12: the run that broke a block, not the promise. A reply can end with an
   <rpg_update> tag whose JSON will not parse — single quotes, a trailing comma, a
   generation cut off mid-block by the token limit. stripRpgUpdate deletes it either
   way, which leaves the stored text byte for byte what a silent reply looks like, so
   "the model never proposed" is a claim the file cannot support. The row flag is the
   only evidence there is, and the export has to say it. */
var discarded = build(CURVE({ xp: 0 }), { noProposals: true, keepAwards: false, unread: 1 });
var dLines = discarded.parts.rpgLines.join('\n');
ok('a block that could not be read is counted, singular, in both formats',
  has('1 reply ended with an <rpg_update> block the app could not read', discarded.md) &&
    has('1 reply ended with an <rpg_update> block the app could not read', discarded.txt), dLines);
ok('…and the file does not also swear the model never asked',
  !has('No reply here ever offered a change', discarded.md), dLines);
ok('…and it names the failure as the model asking, not the card refusing',
  has('the tag was there, the JSON inside it was not', dLines) && has('it is the model asking', dLines), dLines);
ok('…and the reply that did it says so under itself',
  has('an <rpg_update> block here could not be read', discarded.md), dLines);
ok('…but a reply that earned an award keeps that note: a discard is not the headline',
  (function () {
    /* m2 has a real approval AND a discarded block on the same row. The award is the
       thing the player did; overwriting it with the discard note would hide the number
       they are looking the file up for. */
    var both = build(CURVE({ xp: 20 }), { unread: ['m3'] });
    return has('ended with an <rpg_update> block the app could not read', both.md) &&
      !has('an <rpg_update> block here could not be read', both.md);
  })(), build(CURVE({ xp: 20 }), { unread: ['m3'] }).parts.turns.map(function (t) { return t.note; }).join(' | '));
var manyDiscarded = build(CURVE({ xp: 0 }), { noProposals: true, keepAwards: false, unread: 9 });
ok('more than one is counted, not clamped to one',
  (function () {
    var m = manyDiscarded.md.match(/(\d+) replies ended with an <rpg_update> block/);
    return !!m && Number(m[1]) >= 2 && !has('1 reply ended with an <rpg_update>', manyDiscarded.md);
  })(), manyDiscarded.parts.rpgLines.join('\n'));
var offDiscarded = build({ enabled: false, level: '1', xp: 0, rule: '20', xpBase: null },
  { noProposals: true, keepAwards: false, unread: 2 });
ok('a chat that lost its tracking still reports the discarded blocks',
  has('RPG tracking: off', offDiscarded.md) &&
    has('2 replies ended with an <rpg_update> block the app could not read', offDiscarded.md) &&
    !has('No proposal was read in this chat', offDiscarded.md), offDiscarded.parts.rpgLines.join('\n'));
ok('and a chat with neither proposals nor discards keeps the old sentence verbatim',
  (function () {
    var silent = build(CURVE({ xp: 0 }), { noProposals: true, keepAwards: false });
    return has('No reply here ever offered a change: the model never proposed anything', silent.md) &&
      !has('block the app could not read', silent.md);
  })(), build(CURVE({ xp: 0 }), { noProposals: true, keepAwards: false }).parts.rpgLines.join('\n'));

console.log('\nwhat counts as a block being put up at all');
/* The predicate lives in api.js because it has to be asked BEFORE the strip; asked
   after, it sits in a file where the tag is already gone and reports zero forever.
   Both halves are pinned: the shapes, and the order. */
var SHAPES = [
  ['clean prose, no tag', 'You wipe the dagger.', false],
  ['a block that parses', 'You wipe the dagger.<rpg_update>{"reason":"cleared","changes":' +
    '[{"field":"xp","op":"add","value":20}]}</rpg_update>', false],
  ['single quotes instead of double', "You wipe the dagger.<rpg_update>{'reason':'cleared'," +
    "'changes':[{'field':'xp','op':'add','value':20}]}</rpg_update>", true],
  ['a trailing comma', 'You wipe the dagger.<rpg_update>{"reason":"x","changes":' +
    '[{"field":"xp","op":"add","value":20},]}</rpg_update>', true],
  ['no changes array', '<rpg_update>{"reason":"x"}</rpg_update>', true],
  ['an empty changes array', '<rpg_update>{"reason":"x","changes":[]}</rpg_update>', true],
  ['cut off by the token limit', '<rpg_update>{"reason":"x","changes":[{"field":"xp","op":"add","value":2', true],
  ['a tag name with a typo', '<rpg-update>{"reason":"x","changes":[{"field":"xp","op":"add","value":1}]}' +
    '</rpg-update>', false],
  ['the empty string and null', null, false]
];
var apiw = world({ id: 's1', charId: 'c1', title: 'T', createdAt: 1, rpgStatus: CURVE() }, []);
SHAPES.forEach(function (sh) {
  ok('rpgUpdateUnread: ' + sh[0], apiw.API.rpgUpdateUnread(sh[1]) === sh[2],
    'wanted ' + sh[2] + ', got ' + apiw.API.rpgUpdateUnread(sh[1]));
});
ok('…and an unread block leaves the text exactly as silence does, which is why a flag is needed',
  (function () {
    var a = apiw.API.stripRpgUpdate('You wipe the dagger.');
    return a === apiw.API.stripRpgUpdate("You wipe the dagger.<rpg_update>{'reason':'x'}</rpg_update>") &&
      a === apiw.API.stripRpgUpdate('You wipe the dagger.<rpg_update>{"reason":"x","changes":[{"f":2');
  })(), JSON.stringify([apiw.API.stripRpgUpdate('You wipe the dagger.')]));
ok('…and the app asks the question before anything strips the tag away',
  (function () {
    var src = fs.readFileSync(path.join(JS, 'app.js'), 'utf8');
    var ask = src.indexOf('API.rpgUpdateUnread ? API.rpgUpdateUnread(text)');
    var strip = src.indexOf('text = API.stripRpgUpdate ? API.stripRpgUpdate(text)');
    return ask > 0 && strip > ask;
  })(), 'the predicate must run on the un-stripped text');
ok('…and the reroll path drops the flag along with the proposal it belongs to',
  (function () {
    /* Adjacency, not mere presence: the same statement also sits in the else arm a
       few lines below, so a check asking only whether it exists anywhere stayed
       green with the reroll copy deleted. Ask what the next line IS instead. */
    var src = fs.readFileSync(path.join(JS, 'app.js'), 'utf8').split('\n');
    for (var i = 0; i < src.length; i++) {
      if (src[i].indexOf('delete msg.rpgStatusProposal; delete msg.continuityProposal;') !== -1) {
        return (src[i + 1] || '').trim() === 'delete msg.rpgUpdateUnread;';
      }
    }
    return false;
  })(), 'a reroll must not keep yesterday’s verdict on the new take');

/* The run that started all this: 27 rows, 14 replies, 13 of them printing a level line of
   their own, and a ledger of zero. "Nothing was approved" and "the model never asked" look
   identical in a file and want opposite fixes — one is the player's, one is the card's —
   so the export counts the offers themselves, not only what became of them. */
var asked = build(CURVE({ xp: 0 }), { noProposals: true, keepAwards: false });
/* Nothing on the rows that any counter could report: the exact shape of the run that
   sent us here, and the one the file cannot reconstruct from the awards alone. */
ok('a ledger nothing was ever put in front of says so in plain words',
  has('No reply here ever offered a change: the model never proposed anything', asked.md) &&
    has('so there was nothing to approve and the ledger could not move', asked.md) &&
    has('shown the <rpg_update> block', asked.md), asked.parts.rpgLines.join('\n'));
ok('…and it is the offer that removes the sentence, not the outcome',
  /* One proposal, unreviewed, nothing logged: no award, no dismissal, nothing approved
     quietly. Only the offer count tells this apart from the chat above. */
  (function () {
    var pendingOnly = build(CURVE({ xp: 0 }), { keepState: 'pending', keepAwards: false });
    return has('No reply here ever offered a change', asked.md) &&
      has('1 proposal still waiting to be reviewed', pendingOnly.md) &&
      has('0 approved changes logged on replies', pendingOnly.md) &&
      !has('No reply here ever offered a change', pendingOnly.md);
  })(), JSON.stringify([asked.parts.rpgLines.length,
    build(CURVE({ xp: 0 }), { keepState: 'pending', keepAwards: false }).parts.rpgLines.length]));
ok('a dismissal alone is still an answer: nothing waiting, nothing logged, but asked',
  (function () {
    var dismissedOnly = build(CURVE({ xp: 0 }), { keepState: 'dismissed', keepAwards: false });
    return has('1 dismissed here', dismissedOnly.md) &&
      has('0 approved changes logged on replies', dismissedOnly.md) &&
      !has('No reply here ever offered a change', dismissedOnly.md);
  })(), build(CURVE({ xp: 0 }), { keepState: 'dismissed', keepAwards: false }).parts.rpgLines.join('\n'));
ok('a logged award with no proposal beside it counts the award, never the accusation',
  (function () {
    /* An award on a reply with no proposal beside it is imported history. Accusing the
       model of never asking, two lines after counting what was approved, would be the
       export arguing with itself. */
    var importedOnly = build(CURVE({ xp: 30 }), { noProposals: true });
    return has('1 approved change logged on replies', importedOnly.md) &&
      !has('No reply here ever offered a change', importedOnly.md);
  })(), JSON.stringify(build(CURVE({ xp: 30 }), { noProposals: true }).parts.rpgLines));
ok('with suggestions switched off, it says the switch, not the model',
  (function () {
    var shut = build(CURVE({ xp: 0, suggestionsEnabled: false }), { noProposals: true, keepAwards: false });
    return has('Status suggestions are switched off for this chat', shut.md) &&
      !has('No reply here ever offered a change', shut.md);
  })(), build(CURVE({ xp: 0, suggestionsEnabled: false }), { noProposals: true, keepAwards: false }).parts.rpgLines.join('\n'));
ok('one bar line reads as one reply, not "1 reply print"',
  (function () {
    var one = build(CURVE({ xp: 30 }), { noProposals: true });
    var lines = one.parts.rpgLines.join('\n');
    var n = one.msgs.filter(function (m) {
      return m.role !== 'user' && /\[(?:level|exp|xp)[:\s]/i.test(m.text || '');
    }).length;
    return n > 1 ? has(n + ' replies print a', lines)
      : (n === 1 ? has('1 reply prints a', lines) : !has('print a `[Level:', lines));
  })(), build(CURVE({ xp: 30 }), { noProposals: true }).parts.rpgLines.join('\n'));
ok('one bar row is one reply printing, and the sentence agrees with itself',
  (function () {
    /* The plural case above cannot catch a verb frozen at 'print': one reply is the
       only count where the sentence reads wrong, and it is the count a player gets from
       a card that printed a level line exactly once. */
    var solo = world({ id: 's1', charId: 'c1', title: 'Solo', createdAt: 1,
      rpgStatus: CURVE({ xp: 0 }) }, [{ id: 'z1', sessionId: 's1', role: 'assistant',
      createdAt: 1, text: 'The ledger glows. [Level: 1] [Exp: 0/20]' }]);
    var got = solo.App.transcriptParts(solo.session,
      { id: 'c1', name: 'Solo Leveling RPG' }, solo.msgs).rpgLines.join('\n');
    return has('1 reply prints a `[Level:`-style line', got) && !has('1 reply print a', got);
  })(), 'one row, singular verb');
ok('an approved award is an offer too, and only the count can say so',
  (function () {
    /* m3 keeps its proposal and its award; nothing is pending, dismissed, or approved
       with no XP. If offers are not counted, the file reads exactly like a chat whose
       card never proposed anything, one line after logging the approval. */
    var graded = build(CURVE({ xp: 30 }), { keepState: 'applied' });
    return has('1 approved change logged on replies', graded.md) &&
      has('your own 0 XP, then +30 from the log', graded.md) &&
      !has('applied with no XP to log', graded.md) &&
      !has('No reply here ever offered a change', graded.md);
  })(), build(CURVE({ xp: 30 }), { keepState: 'applied' }).parts.rpgLines.join('\n'));


ok('a dismissal alone is the only signal that can stand the accusation down',
  (function () {
    /* Nothing counted but the dismissal: if the gate forgot it, the file would tell a
       player who did answer the card that the model never asked. */
    var one = build(CURVE({ xp: 0 }), { keepState: 'dismissed', keepAwards: false });
    return has('1 dismissed here', one.md) &&
      has('0 approved changes logged on replies', one.md) &&
      !has('No reply here ever offered a change', one.md);
  })(), build(CURVE({ xp: 0 }), { keepState: 'dismissed', keepAwards: false }).parts.rpgLines.join('\n'));
ok('tracking switched off after an offer says the offer, not the denial',
  (function () {
    /* The early return reads the offers too, and the sentence has to match them: a chat
       that lost its ledger is not a chat that never had one. */
    var offAsked = build({ enabled: false, level: '1', xp: 0, rule: '20', xpBase: null },
      { keepState: 'pending', keepAwards: false });
    return has('RPG tracking: off', offAsked.md) &&
      has('1 proposal the model put up while tracking ran', offAsked.md) &&
      has('lost the ledger rather than never having one', offAsked.md) &&
      !has('No proposal was read in this chat', offAsked.md);
  })(), build({ enabled: false, level: '1', xp: 0, rule: '20', xpBase: null },
    { keepState: 'pending', keepAwards: false }).parts.rpgLines.join('\n'));
ok('and a chat switched off with nothing on the rows still gets no section',
  (function () {
    /* The early return is the other half of the same rule: the denial belongs to a
       chat that had tracking and lost its signals, and a chat with nothing at all on
       its rows still gets an export with no ledger block in it. */
    var offQuiet = build({ enabled: false, level: '1', xp: 0, rule: '20', xpBase: null },
      { noProposals: true, keepAwards: false });
    return offQuiet.parts.rpgLines.length === 0 && !has('RPG tracking', offQuiet.md);
  })(), build({ enabled: false, level: '1', xp: 0, rule: '20', xpBase: null },
    { noProposals: true, keepAwards: false }).parts.rpgLines.join('\n'));

console.log('\nthe ledger travels with the file it describes');
/* The header is where a reader learns which of the two silences they are looking at, so
   the ledger's lines must reach both formats — and must not be padded with a start date
   the chat never recorded. v1.48.10 also stopped stamping the file with the chat's own
   creation time, which made two exports minutes apart print the same minute. */
var born = build(CURVE());
var mdHead = born.md.split('\n')[2], txtHead = born.txt.split('\n')[1];
ok('the byline counts the turns the file prints, in both formats',
  mdHead.indexOf(' \u00b7 ' + born.msgs.length + ' messages \u00b7 ') > 0
    && txtHead.indexOf(' \u00b7 ' + born.msgs.length + ' messages \u00b7 ') > 0,
  JSON.stringify([mdHead, txtHead]));
ok('the ledger block reaches both files, not only the markdown',
  (function () {
    var key = born.parts.rpgLines[0].slice(0, 24);
    return born.md.indexOf(key) > 0 && born.txt.indexOf(key) > 0;
  })(), JSON.stringify(born.parts.rpgLines[0]));
var orphan = build(CURVE(), { noBorn: true });
ok('a session with no recorded start drops the clause instead of inventing one',
  orphan.md.split('\n')[2].indexOf('Started') === -1
    && orphan.txt.split('\n')[1].indexOf('Started') === -1
    && /^_Exported .+ messages_$/.test(orphan.md.split('\n')[2])
    && /^# Exported .+ messages$/.test(orphan.txt.split('\n')[1]),
  JSON.stringify([orphan.md.split('\n')[2], orphan.txt.split('\n')[1]]));

/* ---- v1.48.14: a payload at the end of a reply with no wrapper around it.
   Both chats of 30/11 scored 0 offered, 0 approved, 0 unread. One of them earned
   that; the other ends with the proposal sitting in the open and the export
   swearing the model never proposed anything. A count that cannot tell those two
   apart is the last thing this ledger needs, so it tells them apart here. */
var bareChat = build(CURVE({ xp: 0 }), { unwrapped: 1 });
var bLines = bareChat.parts.rpgLines.join('\n');
ok('a wrapper-less payload is counted as a proposal that was not read',
  has('1 reply carries the ledger payload in a paragraph of its own with no <rpg_update> around it', bLines), bLines);
ok('…and the export stops swearing the model never asked',
  !has('No reply here ever offered a change', bareChat.md), bLines);
ok('…and the reply that did it says so under itself',
  has('written without its <rpg_update> tags', bareChat.md), bLines);
ok('…and it says what changed and where the number lives now',
  has('A payload standing on its own is read with or without its tags', bLines) &&
    has('anywhere in one since v1.48.17', bLines) &&
    has('the XP field in the sheet is the way to move the number', bLines), bLines);
ok('a chat that lost its tracking still reports an unread payload',
  has('RPG tracking: off', build({ enabled: false, level: '1', xp: 0, rule: '20', xpBase: null },
    { noProposals: true, keepAwards: false, unwrapped: 1 }).md),
  'the section used to be dropped as "nothing here"');
ok('a story that only ends in prose is not counted as a payload',
  !has('no <rpg_update> around it', build(CURVE({ xp: 0 }), {}).md), 'the six fixture rows end in sentences');

/* ---- v1.48.15: a reply that ended at the token limit is not a model that declined ---- */
var cut = build(CURVE({ xp: 0 }), { noProposals: true, keepAwards: false, truncated: 2 });
var cutLines = cut.parts.rpgLines.join('\n');
ok('replies that ended at the limit are counted and named in the foot',
  has('2 replies end at the model\'s token limit (finish_reason "length")', cutLines), cutLines);
ok('…and the file does not also swear the model never asked',
  !has('No reply here ever offered a change', cut.md), cutLines);
ok('…and it points at the number to change, not at the card',
  has('Raise max reply tokens', cutLines) && !has('not only told not to print its own numbers', cutLines), cutLines);
ok('one reply agrees with its verb',
  has('1 reply ends at the model\'s token limit',
    build(CURVE({ xp: 0 }), { noProposals: true, keepAwards: false, truncated: 1 }).parts.rpgLines.join('\n')),
  'the count is read out of the same line the player reads');
ok('a chat with no truncation is not told about a limit',
  !has('token limit', build(CURVE({ xp: 0 }), { noProposals: true, keepAwards: false }).md),
  'the never-proposed sentence stays where the bytes support it');
/* The backup is the only file a player can send, so the fields the diagnosis runs
   on have to be in it — and be restored by the importer, or a restored chat
   forgets that anything was ever put up. */
var appSrc = require('fs').readFileSync(path.join(__dirname, '..', 'horde-studio-mobile', 'js', 'app.js'), 'utf8');
ok('the backup carries the proposal state, the unread flag and the finish reason',
  appSrc.includes("rpgProposalState: m.rpgStatusProposal") &&
    appSrc.includes("rpgUpdateUnread: m.rpgUpdateUnread === true ? true : null") &&
    appSrc.includes("finishReason: m.finishReason ? String(m.finishReason)"), appSrc.slice(0, 0));
/* Scoped to the importer, because the writer spells nearly the same field and a
   whole-file search was satisfied by the export line while the import line was
   deleted — a pin that passes on the neighbouring line is not a pin. */
var impAt = appSrc.indexOf('data.messages.filter(');
var impEnd = appSrc.indexOf('return Store.putSession(s)', impAt);
var importer = impAt >= 0 && impEnd > impAt ? appSrc.slice(impAt, impEnd) : '';
ok('…and the import restores all three, inside the importer itself',
  importer.length > 200 &&
    importer.includes("rpgUpdateUnread: m.rpgUpdateUnread === true,") &&
    importer.includes("finishReason: /^[a-z_]{1,24}$/.test(String(m.finishReason || ''))") &&
    importer.includes("m.rpgProposalState === 'applied' || m.rpgProposalState === 'dismissed'"),
  importer.slice(0, 60));
ok('…and a file that is not pending cannot come back applyable',
  importer.includes('safeImportedRpgProposal(m.rpgStatusProposal)') &&
    importer.includes("state: m.rpgProposalState, reason: '', changes: []"), '');
ok('the restored award is still clamped by the same door the live rows use',
  importer.includes('API.rpgAwardIn'), '');
ok('a restored state-only proposal cannot be re-applied',
  (function () {
    var stub = { state: 'dismissed', reason: '', changes: [] };
    var w = world({ id: 's1', charId: 'c1', title: 'T', createdAt: 1,
      rpgStatus: CURVE({ xp: 0 }) }, [{ id: 'm1', sessionId: 's1', role: 'assistant',
      createdAt: 1, text: 'Quiet.', rpgStatusProposal: stub }]);
    var lines = w.App.transcriptParts(w.session, { id: 'c1', name: 'N' }, w.msgs).rpgLines.join('\n');
    return has('1 dismissed here (not offered again)', lines) &&
      has('the proposal here was dismissed', w.App.transcriptParts(w.session, { id: 'c1', name: 'N' }, w.msgs).turns.map(function (t) { return t.note; }).join('|'));
  })(), 'a stub with no changes informs the counters and nothing else');

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
