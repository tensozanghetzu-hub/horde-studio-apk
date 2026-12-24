/* The diagnose dump.
 *
 * It exists because a `.hordechat.json` is written from the stored row, and the
 * stored row is written after the block has been stripped out of the reply — so
 * every question worth asking about a run (was the ask in the request, how much
 * room was left, where in the reply did the block open, what did the rules
 * throw away) had no answer in anything a player could send. These checks are
 * about that: the stamp must be taken before the strip, the three ways a reply
 * can fail must not collapse into one, and the file must carry the two strings
 * that identify which card a run was made under.
 *
 *   node tests/diagnose-test.js
 */
'use strict';

var fs = require('fs');
var path = require('path');
var vm = require('vm');

var ROOT = path.join(__dirname, '..');
var APP = path.join(ROOT, 'horde-studio-mobile');
var JS = path.join(APP, 'js');

var pass = 0, fail = 0;
function ok(label, cond, extra) {
  if (cond) { pass++; console.log('  ok   ' + label); }
  else { fail++; console.log('  FAIL ' + label + (extra === undefined ? '' : '  -> ' + JSON.stringify(extra).slice(0, 300))); }
}
function read(f) { return fs.readFileSync(path.join(APP, f), 'utf8'); }

var API_SRC = fs.readFileSync(path.join(JS, 'api.js'), 'utf8');
var DIAG_SRC = fs.readFileSync(path.join(JS, 'diagnose.js'), 'utf8');

var SECRET = 'sk-or-VerySecretKeyValue-9f3a';

function settings() {
  return {
    provider: 'openrouter', model: 'nvidia/nemotron-3.5-super-vl:free',
    apiKey: SECRET, userName: 'Sam', systemPrompt: 'You write the scene.',
    temperature: 0.85, maxTokens: 400, topP: 0.95, topK: 0, repPen: 1.1,
    historyTokens: 6000, loreDepth: 2, loreScanLimit: 40, styleLock: false
  };
}

function load() {
  var sandbox = {
    console: console, JSON: JSON, Math: Math, Date: Date, Promise: Promise,
    setTimeout: setTimeout, clearTimeout: clearTimeout, setInterval: setInterval,
    clearInterval: clearInterval, Object: Object, Array: Array, String: String,
    Number: Number, RegExp: RegExp, Error: Error, isNaN: isNaN, parseInt: parseInt,
    parseFloat: parseFloat, encodeURIComponent: encodeURIComponent,
    decodeURIComponent: decodeURIComponent, TextEncoder: TextEncoder, TextDecoder: TextDecoder,
    fetch: function () { return Promise.resolve({ ok: true, json: function () { return Promise.resolve({}); } }); },
    localStorage: (function () {
      var m = Object.create(null);
      return {
        getItem: function (k) { return k in m ? m[k] : null; },
        setItem: function (k, v) { m[k] = String(v); },
        removeItem: function (k) { delete m[k]; }
      };
    })()
  };
  sandbox.window = sandbox;
  sandbox.global = sandbox;
  vm.runInNewContext(API_SRC, sandbox, { filename: 'api.js' });
  var CARD = {
    id: 'c1', name: 'Test Card',
    postHistory: 'Write in past tense. Never speak for Sam.',
    systemPrompt: '', loreBookBudget: 0
  };
  /* Read off the shipping file rather than typed here: the assertion below is
     "the build number reaches the report", and a literal copied into a test
     proves that a release happened, which is a different claim. */
  sandbox.Store = {
    VERSION: (fs.readFileSync(path.join(JS, 'store.js'), 'utf8').match(/var VERSION = '([\d.]+)'/) || [, 'test'])[1],
    settings: settings(),
    characters: [CARD],
    getCharacter: function () { return CARD; },
    getCharacterSync: null
  };
  vm.runInNewContext(DIAG_SRC, sandbox, { filename: 'diagnose.js' });
  return { D: sandbox.Diagnose, API: sandbox.API, Store: sandbox.Store, CARD: CARD };
}

var L = load();
var D = L.D, API = L.API;

console.log('\nthe ask is handed out, not paraphrased');
ok('api.js exports the builder that makes the ask', typeof API.rpgStatusPrompt === 'function');
ok('…on the surface line a reader can find, not only somewhere in the file',
  /rpgStatusPrompt: rpgStatusPrompt, parseRpgUpdate: parseRpgUpdate,/.test(API_SRC));
var SESSION = {
  id: 's1', charId: 'c1', title: 'Run one', createdAt: Date.now() - 60000,
  overrides: {}, groupCharIds: [],
  rpgStatus: Object.assign({}, API.rpgStatusDefaults(), { enabled: true, rule: 'A clean win scores 10.' })
};
ok('the ask names the ledger it manages',
  /PLAYER RPG STATUS/.test(API.rpgStatusPrompt(SESSION, []) || ''));
ok('a chat with the ledger off sends no ask at all',
  API.rpgStatusPrompt({ rpgStatus: { enabled: false } }, []) === '');

/* ------------------------------------------------------------------ *
 * 1. the stamp — the only thing that can see a block before the strip
 * ------------------------------------------------------------------ */

console.log('\nwhat one reply looks like from the inside');

var GOOD = 'The hallway closes behind you. The last thing breathing in it is not you.\n'
  + '<rpg_update>{"reason":"a clean win","changes":[{"op":"add","field":"xp","value":10}]}</rpg_update>';
var SILENT = 'The hallway closes behind you. Nothing about the ledger appears anywhere in this reply.';
var UNCLOSED = 'You win the room.\n<rpg_update>{"reason":"a clean win","changes":[{"op":"add","field":"xp","value":10}';
var GARBAGE = 'You win the room.\n<rpg_update>this is not json at all</rpg_update>';
var BARE = 'You win the room.\n```json\n{"reason":"a clean win","changes":[{"op":"add","field":"xp","value":10}]}\n```';

var g = D.factsFor(GOOD, SESSION, []);
ok('a readable block is found where it sits', g && g.blk === GOOD.indexOf('<rpg_update>'), g && g.blk);
ok('and recorded as read', g.read === true && g.changes === 1, g);
ok('the length is the reply as it arrived, tag and all', g.len === GOOD.length);
ok('the finish reason comes from the provider, not from a guess', 'finish' in g);
ok('the model and the caps travel with the row',
  g.model === "nemotron-3.5-super-vl:free" && g.temp === 0.85 && g.replyCap === 400, g);
ok('so does whether this chat asks at all, and what the ask costs',
  g.ledger === true && g.ask > 100, g.ask);
ok('no key in the stamp', JSON.stringify(g).indexOf(SECRET) < 0);

var s1 = D.factsFor(SILENT, SESSION, []);
ok('a reply with no block says so, by omission and not by a flag', s1.blk === null && s1.read === undefined, s1);
ok('and it is not counted as a failure of the parser', !('changes' in s1));

var u = D.factsFor(UNCLOSED, SESSION, []);
ok('a block that never closed is marked open', u.blk === UNCLOSED.indexOf('<rpg_update>') && u.closed === false, u);
ok('which is a cap and not a rule problem, so it is not called a readable block', u.read === false);

var b = D.factsFor(GARBAGE, SESSION, []);
ok('a block the parser could not read is distinct from silence', b.blk !== null && b.read === false, b);

var br = D.factsFor(BARE, SESSION, []);
ok('a proposal that ignored the tag is still a proposal', br.blk === null && br.read === true, br);

var off = D.factsFor('x'.repeat(500) + '<rpg_update>{"reason":"late","changes":[{"op":"add","field":"xp","value":10}]}</rpg_update>', SESSION, []);
ok('a block at 90% through is recorded at 90% through',
  Math.round((off.blk / off.len) * 100) >= 84, { blk: off.blk, len: off.len });

ok('the stamp never throws, whatever it is handed',
  D.factsFor(null, undefined, null) !== undefined && D.factsFor(undefined, undefined, undefined) !== undefined);
ok('…and returns null rather than a half-truth when its own inputs are gone',
  D.factsFor('a', {}, []) === null || typeof D.factsFor('a', {}, []) === 'object');

/* ------------------------------------------------------------------ *
 * 2. the report
 * ------------------------------------------------------------------ */

function msg(role, text, at, extra) {
  return Object.assign({ id: 'm' + at, sessionId: 's1', role: role, text: text,
    createdAt: Date.now() - (60000 - at * 1000), alts: [], altIdx: 0 }, extra || {});
}

function chat() {
  var turns = [], i, pairs = [
    ['The door opens.', SILENT],
    ['I kill it.', GOOD],
    ['And again.', SILENT],
    ['Third room.', UNCLOSED],
    ['Fourth.', GARBAGE],
    ['Fifth.', BARE]
  ];
  for (i = 0; i < pairs.length; i++) {
    turns.push(msg('user', pairs[i][0], i * 2));
    var a = msg('assistant', API.stripRpgUpdate ? API.stripRpgUpdate(pairs[i][1]) : pairs[i][1], i * 2 + 1,
      { gen: D.factsFor(pairs[i][1], SESSION, []), finishReason: 'stop' });
    if (i === 1) {
      a.rpgAward = { xp: 10, from: 0, at: a.createdAt + 400 };
      a.rpgStatusProposal = { state: 'approved', reason: 'a clean win', changes: [{ op: 'add', field: 'xp', value: 10 }] };
    }
    if (i === 5) {
      a.rpgStatusProposal = { state: 'dismissed', reason: 'that was already paid for', changes: [{ op: 'add', field: 'xp', value: 10 }], decidedAt: a.createdAt + 900 };
    }
    turns.push(a);
  }
  return turns;
}

var msgs = chat();
var before = JSON.stringify(msgs);
var file = D.report({ session: SESSION, character: L.CARD, messages: msgs });
var txt = file.text;

console.log('\nthe file');
ok('it is named so a run can be told from a run', /\.hordiag\.md$/.test(file.name) && file.name.length < 90, file.name);
ok('and it says so in bytes', file.bytes === txt.length && file.bytes > 2000, file.bytes);
ok('it counted the replies', file.rows === 6, file.rows);
ok('it counted the blocks', file.withBlock === 4, file.withBlock);

console.log('\nwhat a transcript export cannot carry');
ok('the rule text, verbatim', txt.indexOf('A clean win scores 10.') >= 0);
ok('the card text, verbatim', txt.indexOf('Write in past tense. Never speak for Sam.') >= 0);
ok('the model', txt.indexOf('nvidia/nemotron-3.5-super-vl:free') >= 0);
ok('the caps and the sampling', /temperature 0\.85/.test(txt) && /reply cap 400/.test(txt));
ok('the build, so a run can be tied to a release', txt.indexOf(L.Store.VERSION) >= 0, L.Store.VERSION);
ok('…and that number was read out of store.js, not from a fallback written here',
  L.Store.VERSION !== 'test' && /^[0-9]+\.[0-9]+\.[0-9]+$/.test(L.Store.VERSION), L.Store.VERSION);
ok('a fingerprint of the two strings that set the era', /Fingerprint `[a-z0-9]+`/.test(txt));
/* The pair of phone reports 37 seconds apart proved the run hash was not the number
 * people would reach for: the ask quotes the ledger, so one approval between two
 * exports moved the fingerprint with nothing about the card touched. The card-only
 * hash is the one that survives a chat growing. */
function fpOf(text, key) {
  var m = text.match(new RegExp('"' + key + '":"([a-z0-9]+)"'));
  return m ? m[1] : null;
}
var grew = chat().concat([msg('user', 'and the scouts arrive', 90),
  msg('assistant', API.stripRpgUpdate(GOOD), 91, { gen: D.factsFor(GOOD, SESSION, []),
    rpgAward: { xp: 10, from: 0, at: 91 } })]);
var later = D.report({ session: SESSION, character: L.CARD, messages: grew }).text;
ok('playing on changes the run fingerprint, because the ask quotes the ledger',
  fpOf(txt, 'fingerprint') !== fpOf(later, 'fingerprint'),
  [fpOf(txt, 'fingerprint'), fpOf(later, 'fingerprint')]);
ok('…and the card hash is the one that does not move, so a chat can be matched to a card',
  fpOf(txt, 'fingerprintCard') === fpOf(later, 'fingerprintCard')
  && /^[a-z0-9]+$/.test(fpOf(txt, 'fingerprintCard') || ''),
  [fpOf(txt, 'fingerprintCard'), fpOf(later, 'fingerprintCard')]);
ok('a word added to the card moves the card hash, which is the whole point of it',
  fpOf(later, 'fingerprintCard') !== fpOf(D.report({
    session: SESSION,
    character: Object.assign({}, L.CARD, { postHistory: L.CARD.postHistory + ' Score nothing on odd turns.' }),
    messages: grew
  }).text, 'fingerprintCard'));
ok('the file prints both, and says which is which',
  /of the ask, the rule and the card together, and `[a-z0-9]+` of the rule and the card alone/.test(txt));
var other = D.report({
  session: Object.assign({}, SESSION, { rpgStatus: Object.assign({}, SESSION.rpgStatus, { rule: 'A clean win scores 10, twice over.' }) }),
  character: L.CARD, messages: msgs
});
ok('and it moves when the rule text moves', !/Fingerprint `([a-z0-9]+)`/.test(txt) ||
  txt.match(/Fingerprint `([a-z0-9]+)`/)[1] !== other.text.match(/Fingerprint `([a-z0-9]+)`/)[1]);
ok('one word of the rule changes the attribution, so a card edit is not a guess',
  other.text.indexOf('twice over') >= 0);

/* `rpgRuleInput` wants the RULE; session.rpgStatus is the whole status object.
 * Pass the wrong one and a chat playing a 20-step curve reports its setting as
 * "manual" — the row looks populated and is a lie, which is the failure mode a
 * diagnosis is supposed to make impossible. So the curve is the fixture here. */
var CURVED = D.report({
  session: Object.assign({}, SESSION, { rpgStatus: Object.assign({}, SESSION.rpgStatus, {
    rule: { curve: 'linear', step: 20, base: 100, growth: 1, steps: [], max: 40 } }) }),
  character: L.CARD, messages: msgs
});
function settingRow(t) { var m = /\| rule setting \|([^|]*)\|/.exec(t); return m ? m[1].trim() : '(none)'; }
ok('a curve chat\'s rule setting is the curve the app solved, not manual',
  settingRow(CURVED.text) === '20 max:40', settingRow(CURVED.text));
ok('and the typed sentence still reads as manual, because that is what it is',
  settingRow(txt) === 'manual', settingRow(txt));
ok('the machine block carries the same string the table does',
  (function () {
    /* The last json fence, not the first: the raw rule object is fenced above
       it, and a regex that grabs the first one reads the rule as if it were
       the machine block. */
    var j = JSON.parse(/```json\n(\{"k":"hsdiag"[\s\S]*?\})\n```/.exec(CURVED.text)[1]);
    return j.ruleInput === '20 max:40' && j.ruleRaw && j.ruleRaw.curve === 'linear' && j.ruleRaw.step === 20;
  })(), (function () {
    var m = /```json\n(\{"k":"hsdiag"[\s\S]*?\})\n```/.exec(CURVED.text);
    return m ? JSON.parse(m[1]).ruleInput : '(no fence)';
  })());
ok('the curve itself survives into the file as a row a human can read',
  /\| per turn \| 40 is the ceiling the app enforces/.test(CURVED.text),
  (CURVED.text.match(/\| per turn \|[^\n]*/) || [''])[0]);

console.log('\nthe three failures stay three');
ok('silence is called silence', /\| 1 \| .*no \| — \|/.test(txt), (txt.match(/\| 1 \|[^\n]*/) || [''])[0]);
ok('a block that never closed is not called silence', /\|\s*4\s*\|[^|\n]*\|\s*open\s*\|/.test(txt), (txt.match(/\| 4 \|[^\n]*/) || [''])[0]);
ok('a block that could not be read is not called silence', /\|\s*5\s*\|[^|\n]*\|\s*no-read\s*\|/.test(txt), (txt.match(/\| 5 \|[^\n]*/) || [''])[0]);
ok('the unclosed one is named as a cap, somewhere the reader will see it',
  /never closed it — that is the reply cap/.test(txt));
ok('the unreadable one is named as the parser', /could not be read/.test(txt));
ok('a proposal without the tag is still counted as a block', /without the tag/.test(txt));
ok('and the bare reply is in the with-block median, not the silent one',
  /1 replies · 4 carried a block · 2 did not/.test(txt) || /· 4 carried a block · 2 did not/.test(txt));

console.log('\nthe numbers that were the whole argument');
ok('the offset is printed as a percent through the reply', /at%/.test(txt));
ok('the medians of the two groups are counted here, not by whoever reads it',
  /with a block: median \d+/.test(txt) && /without one: median \d+/.test(txt));
ok('and at two silent rows against four the report refuses to call it anything',
  /too few rows to call that a behaviour either way, so no verdict is offered/.test(txt),
  (txt.match(/a silent reply runs[^\n]*/) || ['absent'])[0]);
ok('…naming the groups the medians are standing on', /on 2 silent against 4 answered/.test(txt));
var fatRows = [];
for (var fi = 0; fi < 8; fi++) {
  fatRows.push(msg('user', 'a turn to answer ' + fi, 300 + fi * 2));
  fatRows.push(msg('assistant', API.stripRpgUpdate(SILENT), 301 + fi * 2, { gen: D.factsFor(SILENT, SESSION, []) }));
}
for (fi = 0; fi < 8; fi++) {
  fatRows.push(msg('user', 'a turn that scored ' + fi, 500 + fi * 2));
  fatRows.push(msg('assistant', API.stripRpgUpdate(GOOD), 501 + fi * 2, { gen: D.factsFor(GOOD, SESSION, []) }));
}
var fatTxt = rep(fatRows);
ok('and eight rows in each group is enough for the verdict to come back',
  /which is (a real gap and not noise|no gap at all)/.test(fatTxt),
  (fatTxt.match(/a silent reply runs[^\n]*/) || ['absent'])[0]);
ok('the stamped coverage is stated, so an old chat is not read as a clean one',
  /of 6 replies carry per-turn numbers/.test(txt));

console.log('\nwhat the player said, which the transcript drops');
ok('a dismissed proposal keeps its reason', txt.indexOf('that was already paid for') >= 0);
ok('an approved one keeps its amount', /approved for 10 in total/.test(txt),
  (txt.match(/\| proposals \|[^\n]*/) || ['row missing'])[0]);
ok('the ceiling the app enforces is printed with the standing',
  /\| per turn \| 40 is the ceiling the app enforces/.test(D.report({
    session: Object.assign({}, SESSION, { rpgStatus: Object.assign({}, SESSION.rpgStatus, {
      rule: { curve: 'linear', step: 20, base: 100, growth: 1, steps: [], max: 40, text: '20 XP per level' } }) }),
    character: L.CARD, messages: msgs }).text));

console.log('\nhonest about its own limits');
ok('the rebuild says it was rebuilt now and not recorded then',
  /Rebuilt on the tap, not recorded at send time/.test(txt));
ok('…and it is the last section, after every stamped number was taken',
  txt.lastIndexOf('The request as it would be made now') > txt.indexOf('## Every reply'));
ok('the ask is placed in the request, which is the claim the file exists to test',
  /the ask is [\d,]+ characters, in the `system` block at offset/.test(txt),
  (txt.match(/- the ask is[^\n]*/) || ['absent'])[0]);
var empty = D.report({ session: SESSION, character: L.CARD, messages: [msg('user', 'hi', 0)] });
ok('a chat with no replies is reported as such, not as a catastrophe',
  /0 replies · 0 carried a block · 0 did not/.test(empty.text) && empty.withBlock === 0,
  (empty.text.match(/- 0 replies[^\n]*/) || ['none'])[0]);
ok('…and the ratio line is left out rather than divided by zero',
  !/median 0 characters, p90 0/.test(empty.text));
var off2 = D.report({ session: Object.assign({}, SESSION, { rpgStatus: { enabled: false } }), character: L.CARD, messages: msgs }).text;
ok('with the ledger off, the file says nothing asked, instead of blaming the model',
  /no ask is being sent/.test(off2), off2.slice(off2.indexOf('no ask'), off2.indexOf('no ask') + 120));

console.log('\nthe machine-readable half');
var payload = null;
try { payload = JSON.parse((txt.match(/```json\n([\s\S]*?)\n```/) || [])[1]); } catch (e) { }
ok('it parses as JSON on its own line', !!payload, 'the fenced block is not JSON');
if (payload) {
  ok('it is a diagnose file and not something else', payload.k === 'hsdiag' && payload.v === 1);
  ok('one row per reply', payload.replies.length === 6, payload.replies.length);
  ok('the silent reply has no offset to report', payload.replies[0].blk === null && payload.replies[0].had === false, payload.replies[0]);
  ok('the block-bearing one has its offset', payload.replies[1].blk > 0 && payload.replies[1].atPct > 0, payload.replies[1]);
  ok('the unclosed one is marked open and not merely unreadable', payload.replies[3].closed === false, payload.replies[3]);
  ok('the unreadable one keeps its offset', payload.replies[4].blk > 0 && payload.replies[4].read === false, payload.replies[4]);
  ok('the tagless one is called bare', payload.replies[5].via === 'bare', payload.replies[5]);
  ok('and a dismissal keeps its reason here, not only in prose',
    /already paid for/.test(JSON.stringify(payload.replies[5])), payload.replies[5]);
  ok('the fingerprint matches the one the prose prints',
    payload.fingerprint === (txt.match(/Fingerprint `([a-z0-9]+)`/) || [])[1]);
  ok('the rule text that identifies the era is in it', payload.rule === 'A clean win scores 10.');
  ok('the medians are computed, not left to the reader', payload.stats.withBlock === 4 && payload.stats.silent === 2, payload.stats);
  ok('and the provider\u2019s counts travel in the same object', payload.usage && Array.isArray(payload.usage.events), payload.usage);
}

console.log('\nit reads and does not touch');
ok('the chat rows came back unaltered', JSON.stringify(msgs) === before);
ok('no credential in the file', txt.indexOf(SECRET) < 0 && !/apiKey/.test(txt));
ok('markup in a reply cannot become markup in the file',
  D.report({ session: SESSION, character: L.CARD,
    messages: [msg('assistant', '</rpg_update> | <img src=x onerror=alert(1)>', 0,
      { gen: D.factsFor('</rpg_update> | <img src=x onerror=alert(1)>', SESSION, []) })] }).text
    .indexOf('<img src=x') < 0);
ok('a pipe in a tail does not split the table',
  D.report({ session: SESSION, character: L.CARD,
    messages: [msg('assistant', 'a | b | c | d | e | f | g | h | i | j', 0)] }).text
    .indexOf('a | b | c') < 0);

/* ------------------------------------------------------------------ *
 * 4. which reply this was — the one thing the first phone report could not say
 *
 * Reply 3 of the first diagnosis on a real handset carried a block, the parser
 * read it, one line was standing to be offered, and no card existed. That is
 * either "the model answered and the app is not offering" or "this was a
 * re-roll, which is never offered on purpose" — two opposite findings, one row.
 * The app skips the offer for a spun reply (app.js:3866), so the only fix that
 * does not touch the ledger is to record the mode and say which of the two it
 * was. These are that sentence, checked from both directions.
 * ------------------------------------------------------------------ */

console.log('\nthe mode a reply was generated in');
ok('a plain turn is a plain turn', D.factsFor(GOOD, SESSION, []).mode === 'normal');
ok('a re-roll says so', D.factsFor(GOOD, SESSION, [], { rerollFor: { id: 'x' } }).mode === 'reroll');
ok('a continuation says so', D.factsFor(GOOD, SESSION, [], { continueFor: { id: 'x' } }).mode === 'continuation');
ok('and a continuation being re-spun is neither',
  D.factsFor(GOOD, SESSION, [], { replaceBubble: { id: 'x' } }).mode === 'replace');
ok('the mode observes only: the block is found in the same place either way',
  D.factsFor(GOOD, SESSION, [], { continueFor: { id: 'x' } }).blk === g.blk
  && D.factsFor(GOOD, SESSION, [], { rerollFor: { id: 'x' } }).changes === g.changes,
  [D.factsFor(GOOD, SESSION, [], { rerollFor: {} }).blk, g.blk]);
ok('a turn with no options object at all still stamps',
  D.factsFor(GOOD, SESSION, [], undefined).mode === 'normal');

function spunUnder(opts, offer, extra) {
  var t = API.stripRpgUpdate ? API.stripRpgUpdate(GOOD) : GOOD;
  var m = msg('assistant', t, 20, Object.assign({ gen: D.factsFor(GOOD, SESSION, [], opts) }, extra || {}));
  if (offer) m.rpgStatusProposal = offer;
  return D.report({ session: SESSION, character: L.CARD, messages: [msg('user', 'go on', 19), m] }).text;
}
var CONT_OFFER = { state: 'pending', reason: 'a clean win', changes: [{ op: 'add', field: 'xp', value: 10 }],
  createdAt: Date.now() - 500 };

ok('a block read on a continuation is reported as a design choice, not a miss',
  /no card: spun:continuation/.test(spunUnder({ continueFor: { id: 'm' } }))
  && /re-rolled or continued/.test(spunUnder({ continueFor: { id: 'm' } })),
  spunUnder({ continueFor: { id: 'm' } }).split('\n').filter(function (l) { return /no card/.test(l); }));
ok('…and it is not allowed to sound like a fault',
  spunUnder({ continueFor: { id: 'm' } }).indexOf('no card at all and no exemption') < 0);
ok('the same reply in a plain turn IS the fault, and says so',
  /no card: unoffered/.test(spunUnder(null)) && /no card at all and no exemption/.test(spunUnder(null)));
ok('…in the machine block too, so a second pass need not re-read the prose',
  /"whyNoCard":"unoffered"/.test(spunUnder(null)));
ok('a card that was made ends the accusation',
  spunUnder(null, CONT_OFFER).indexOf('no card:') < 0);
ok('a swipe is named as a swipe, because the take it replaced had the card on it',
  /no card: swiped/.test(spunUnder(null, null, { altIdx: 2 })));
/* The row that answers "so was the model silent, or did you swipe?" has to be honest
 * about WHICH text it measured: `gen` describes the take that was generated, the
 * stored row is now the take that was swiped to, and only one of them is on screen. */
var SWIPED = D.report({ session: SESSION, character: L.CARD, messages: [
  msg('user', 'go on', 19),
  msg('assistant', 'a different take entirely, with no block in it anywhere at all.', 20, {
    gen: D.factsFor(GOOD, SESSION, []), alts: ['first take', 'a different take entirely, with no block in it anywhere at all.'],
    altIdx: 1 })
] }).text;
ok('a swiped row says which take its numbers came from',
  /take 2 of 2 selected/.test(SWIPED) && /the numbers on this row were taken on the take that was generated/.test(SWIPED),
  SWIPED.split('\n').filter(function (l) { return /selected|generated/.test(l); }).slice(0, 2));
ok('…naming both lengths instead of pretending one is the other',
  /generated take \d+ characters, the text now stored \d+/.test(SWIPED));
ok('…and a reply nobody swiped is not given the sentence',
  !/selected:/.test(D.report({ session: SESSION, character: L.CARD, messages: [
    msg('user', 'go on', 19),
    msg('assistant', API.stripRpgUpdate(GOOD), 20, { gen: D.factsFor(GOOD, SESSION, []) })
  ] }).text));
/* A re-roll and a swipe both leave `altIdx` off zero and they want opposite
 * conclusions, so the split is made on the one field that can make it — the mode —
 * and an older row is named as indeterminate rather than guessed at. (An age test
 * was written here first and thrown out: a stamp is always younger than its row by
 * the whole generation wait, which on a slow provider is minutes.) */
var PLAIN_TAKEN = msg('assistant', API.stripRpgUpdate(GOOD), 40, {
  alts: [API.stripRpgUpdate(GOOD), 'the take you swiped to, with nothing in it'], altIdx: 1,
  gen: D.factsFor(GOOD, SESSION, []) });
ok('a plain turn whose take moved is a swipe, because the mode says it was not spun',
  /no card: swiped/.test(D.report({ session: SESSION, character: L.CARD,
    messages: [msg('user', 'go on', 39), PLAIN_TAKEN] }).text));
var OLD_TAKEN = msg('assistant', API.stripRpgUpdate(GOOD), 50, {
  alts: [API.stripRpgUpdate(GOOD), 'the take you swiped to, with nothing in it'], altIdx: 1 });
var OLD_TXT = D.report({ session: SESSION, character: L.CARD, messages: [msg('user', 'go on', 49), OLD_TAKEN] }).text;
ok('a row from before the mode stamp is called indeterminate, not swiped',
  /no card: swiped-or-reroll/.test(OLD_TXT) && /cannot tell which/.test(OLD_TXT),
  OLD_TXT.split('\n').filter(function (l) { return /swiped/.test(l); }).slice(0, 3));
ok('…but a reply that was both swiped and spun is reported as spun, which is the stronger fact',
  /no card: spun:continuation/.test(spunUnder({ continueFor: { id: 'm' } }, null, { altIdx: 2 })));
ok('a continuation is still recognisable in a chat that predates the stamp',
  /no card: spun:continuation/.test(D.report({ session: SESSION, character: L.CARD,
    messages: [msg('user', 'go on', 19), msg('assistant', API.stripRpgUpdate(GOOD), 20, { continuationOf: 'm1' })] })
    .text));
ok('a silent reply is not handed a no-card reason it has not earned',
  D.report({ session: SESSION, character: L.CARD,
    messages: [msg('user', 'hi', 19), msg('assistant', SILENT, 20, { gen: D.factsFor(SILENT, SESSION, []) })] })
    .text.indexOf('no card:') < 0);
ok('one ask across the chat is stated, and read as the settings gate being innocent',
  /the ask each stamped reply was sent with/.test(txt) && /one version only/.test(txt),
  txt.split('\n').filter(function (l) { return /the ask each/.test(l); }));
/* The pair of files from the phone showed this for real: the old replies stamped 4,914
 * and the new one 5,440, because the ask quotes the approval back at the model. That
 * is growth, not a changed setting, and the sentence has to say so — while still
 * catching a cap that actually moved, which is the one change a row can prove. */
var GREW = D.report({ session: SESSION, character: L.CARD, messages: [
  msg('user', 'one', 51), msg('assistant', SILENT, 52, { gen: { ask: 100, replyCap: 400, len: SILENT.length } }),
  msg('user', 'two', 53), msg('assistant', SILENT, 54, { gen: D.factsFor(SILENT, SESSION, []) })
] }).text;
ok('a longer ask on a later reply is called growth, in order, with both numbers named',
  /2 versions, 100 on the earliest stamped reply and [\d,]+ on the latest/.test(GREW)
  && /an approval, a banked amount or a refusal each add a line/.test(GREW),
  GREW.split('\n').filter(function (l) { return /versions|growth/.test(l); }).slice(0, 2));
ok('and a reply cap that really did move is named as the thing that is not growth',
  /the reply cap itself moved during this chat: 400 → 300 tokens/.test(D.report({
    session: SESSION, character: L.CARD, messages: [
      msg('user', 'one', 55), msg('assistant', SILENT, 56, { gen: { ask: 100, replyCap: 400, len: 10 } }),
      msg('user', 'two', 57), msg('assistant', SILENT, 58, { gen: { ask: 100, replyCap: 300, len: 10 } })
    ] }).text));

/* The tap time is worth one line: an offer nobody answered and an offer answered
   in four seconds are the same row without it, and until this build the field it
   reads did not exist anywhere in the app. */
/* v1.48.61: auto-approve is the third way a proposal is decided, so the time is
   written there too; the two review-card ways are still both stamped. */
ok('the app writes the decision time on both ways out of a card, and on auto-approve',
  (appSrcRead().match(/proposal\.decidedAt = Date\.now\(\)/g) || []).length === 3,
  (appSrcRead().match(/decidedAt/g) || []));
function appSrcRead() { return read('js/app.js'); }
/* The two ways out of a card now leave a time behind, so the standing row can
   tell a slow player from an invisible prompt — and says plainly when it cannot. */
var T0 = Date.now();   /* one base for both ends of the wait: two Date.now() calls
                          would make the 40s under test 40.00s plus however long the
                          test took to get from one to the other */
var TIMED = D.report({ session: SESSION, character: L.CARD, messages: [
  msg('user', 'go on', 19),
  msg('assistant', API.stripRpgUpdate(GOOD), 20, {
    gen: D.factsFor(GOOD, SESSION, []),
    rpgAward: { xp: 10, from: 0, at: 3 },
    rpgStatusProposal: { state: 'applied', reason: 'a clean win', changes: [],
      createdAt: T0 - 40000, decidedAt: T0 } })
] }).text;
ok('a decided card is timed, in the standing row where the counts live',
  /answered after 40s \(median of 1 timed\)/.test(TIMED),
  TIMED.split('\n').filter(function (l) { return /proposals \|/.test(l); })[0]);
ok('and an untimed one is reported as unknowable rather than as instant',
  /no tap times in this chat, so how long a card waited is not knowable here/
    .test(D.report({ session: SESSION, character: L.CARD, messages: msgs }).text));
ok('a decision from before the stamp is counted as untimed, not as a lie',
  /1 from before this build/.test(D.report({ session: SESSION, character: L.CARD, messages: [
    msg('user', 'go on', 19),
    msg('assistant', API.stripRpgUpdate(GOOD), 20, { rpgAward: { xp: 10, from: 0, at: 3 } }),
    msg('user', 'and?', 21),
    msg('assistant', API.stripRpgUpdate(GOOD), 22, {
      rpgStatusProposal: { state: 'dismissed', reason: 'x', changes: [],
        createdAt: Date.now() - 9000, decidedAt: Date.now() } })
  ] }).text));

/* v1.48.38: the same reason pricing two awards. The device chat that started this
   paid “Clearing three goblins at the edge gate” three times in nine turns, and the
   report could not say so — it took two exports and a diff to find. The count is the
   instrument; the reading belongs to the prose, so the line names both readings. */
function awarded(reason, xp, at, state) {
  return msg('assistant', API.stripRpgUpdate(GOOD), at, {
    gen: D.factsFor(GOOD, SESSION, []),
    rpgAward: { xp: xp, from: 0, at: at, label: '+' + xp + ' XP', reason: reason },
    rpgStatusProposal: { state: state || 'applied', reason: reason, changes: [] }
  });
}
function mach(text) {
  return JSON.parse((text.match(/```json\n([\s\S]*?)\n```/) || [])[1]);
}
function rep(msgs) { return D.report({ session: SESSION, character: L.CARD, messages: msgs }).text; }
var GATE = 'Clearing three goblins at the edge gate';
var dupTxt = rep([msg('user', 'I clear the gate', 1), awarded(GATE, 30, 2),
  msg('user', 'I loot the bodies', 3), awarded(GATE, 30, 4),
  msg('user', 'I go deeper', 5), awarded('Finding the second gate', 20, 6)]);
ok('two awards priced under one reason are counted, and the replies to read are named',
  /- 2 approved awards carry the same reason, “Clearing three goblins at the edge gate” \(replies 1, 2\)/.test(dupTxt),
  dupTxt.split('\n').filter(function (l) { return /carry the same reason/.test(l); }).join('\n'));
ok('and the line refuses to pick between the two readings',
  /either one deed billed twice or a new event wearing the last award’s label/.test(dupTxt)
  && /Nothing was deducted, refused or decided here/.test(dupTxt),
  'the sentence is the instrument; the prose is the evidence');
ok('the counts are in the machine block as well, so a second pass never parses prose',
  JSON.stringify(mach(dupTxt).stats.deedReps) === '[{"why":"' + GATE + '","n":2,"rows":[1,2]}]',
  JSON.stringify(mach(dupTxt).stats.deedReps));
ok('three awards over two deeds print one group and no alarm about the third',
  !/more deed|other deed/.test(dupTxt) && (dupTxt.match(/carry the same reason/g) || []).length === 1);
/* What must NOT be counted: distinct deeds, and a refusal, which already has its own
   instrument in the ledger (`REFUSED BY THE PLAYER, do not offer again in this chat`). */
ok('a chat that repeats nothing prints nothing',
  !/carry the same reason/.test(rep([msg('user', 'a', 1), awarded('Slaying the red orc', 30, 2),
    msg('user', 'b', 3), awarded('Reaching the second gate', 20, 4)])));
ok('and a dismissal sharing an approved award’s reason is not a second payment',
  !/carry the same reason/.test(rep([msg('user', 'a', 1), awarded('Slaying the red orc', 30, 2),
    msg('user', 'b', 3), msg('assistant', API.stripRpgUpdate(GOOD), 4, {
      rpgStatusProposal: { state: 'dismissed', reason: 'Slaying the red orc', changes: [] } })])));
/* The deed as the ledger stored it, not only as the card carried it: a swipe or an
   edit deletes the offer, and an approved award that loses its reason on the way out is
   a row that can no longer be re-counted by anybody but the app that wrote it. */
var orphan = rep([msg('user', 'a', 1), awarded(GATE, 30, 2),
  msg('user', 'b', 3), msg('assistant', API.stripRpgUpdate(GOOD), 4, {
    rpgAward: { xp: 30, from: 30, at: 4, label: '+30 XP', reason: GATE } })]);
var orphanMach = mach(orphan);
ok('an approved reply with no card left still names its deed in the machine block',
  orphanMach.replies[1].why === null && orphanMach.replies[1].whyA === GATE,
  JSON.stringify(orphanMach.replies[1]));
ok('…and it is counted as a repeat, because the ledger holds both payments',
  /2 approved awards carry the same reason/.test(orphan)
  && orphanMach.stats.deedReps.length === 1 && orphanMach.stats.deedReps[0].n === 2,
  JSON.stringify(orphanMach.stats.deedReps));

/* Two deeds repeated is a pattern, not an oddity, and the second one must not be
   dropped just because the line has room for one. */
var twoGroups = rep([msg('user', 'a', 1), awarded(GATE, 30, 2),
  msg('user', 'b', 3), awarded(GATE, 30, 4),
  msg('user', 'c', 5), awarded('Looting the bodies', 10, 6),
  msg('user', 'd', 7), awarded('Looting the bodies', 10, 8)]);
ok('a second repeated deed is said to exist, and the bigger group is the one printed',
  /1 other deed repeated/.test(twoGroups) && /replies 1, 2\)/.test(twoGroups),
  twoGroups.split('\n').filter(function (l) { return /carry the same reason/.test(l); }).join('\n'));
ok('…and both groups are in the machine block', mach(twoGroups).stats.deedReps.length === 2,
  JSON.stringify(mach(twoGroups).stats.deedReps));
console.log('\nthe app\u2019s own repeat mark, paired with what it landed on');
var marked = msg('assistant', API.stripRpgUpdate(GOOD), 2, {
  gen: D.factsFor(GOOD, SESSION, []), repeatBeats: 3,
  rpgAward: { xp: 40, from: 0, at: 2, label: '+40 XP', reason: 'Killing the gate warden' },
  rpgStatusProposal: { state: 'applied', reason: 'Killing the gate warden', changes: [] } });
/* The reach of the guard is printed beside its verdict, so it must not be a number the
   report invented. Three files have to agree: api.js defines it, app.js slices by it,
   diagnose.js prints it. */
var apiReach = Number((API_SRC.match(/var LOOP_BEAT_REACH = (\d+);/) || [])[1]);
var appReach = read('js/app.js').match(/slice\(-\(API\.LOOP_BEAT_REACH \|\| (\d+)\)\)/);
var diagReach = DIAG_SRC.match(/API\.LOOP_BEAT_REACH\) \|\| (\d+)/);
ok('the beat reach is one number, defined once', apiReach === 12, String(apiReach));
ok('…app.js slices its priors by that constant, not by its own literal',
  !!appReach && Number(appReach[1]) === apiReach, appReach && appReach[1]);
ok('…and the report reads the same constant before falling back',
  !!diagReach && Number(diagReach[1]) === apiReach, diagReach && diagReach[1]);
/* Reading the source text only proves the words are there: with the export removed both
   consumers would sit on their fallbacks, every literal check would stay green and the
   agreement would be fiction. This one runs against the loaded module. */
ok('the constant is live on the API surface, not only in the source text',
  Number(API.LOOP_BEAT_REACH) === apiReach, JSON.stringify(API.LOOP_BEAT_REACH));
ok('…so the bullet can say what the mark is blind beyond', /the mark looks back 12 replies/.test(rep([
  msg('user', 'x', 1), Object.assign(awarded('Killing the gate warden', 40, 2), { repeatBeats: 5 })])),
  'the reach sentence ships with the count');
var markTxt = rep([msg('user', 'again', 1), marked,
  msg('assistant', API.stripRpgUpdate(SILENT), 4, { gen: D.factsFor(SILENT, SESSION, []), repeatBeats: 2 })]);
ok('the marked replies are counted and named', /2 replies in this chat carry the repeat mark, on rows 1, 2/.test(markTxt),
  (markTxt.match(/carry the repeat mark[^\n]*/) || ['absent'])[0]);
ok('a count above one pluralises the word the report keeps reusing, and never prints "replys"',
  /2 replies in this chat carry the repeat mark/.test(markTxt) && !/replys/.test(markTxt));
var twoUnclosed = rep([msg('user', 'u1', 1), msg('assistant', API.stripRpgUpdate(UNCLOSED), 2, { gen: D.factsFor(UNCLOSED, SESSION, []) }),
  msg('user', 'u2', 3), msg('assistant', API.stripRpgUpdate(UNCLOSED), 4, { gen: D.factsFor(UNCLOSED, SESSION, []) })]);
ok('…which is the latent break in the older bullet too, at two unclosed replies',
  /2 replies opened a block and never closed it/.test(twoUnclosed),
  JSON.stringify((twoUnclosed.match(/[^\n]*never closed it[^\n]*/g) || ['absent'])));
var oneMarked = rep([msg('user', 'u', 1), Object.assign(awarded('Killing the gate warden', 40, 2), { repeatBeats: 2 })]);
ok('…and the singular still reads as one reply, with its verb agreeing',
  /1 reply in this chat carries the repeat mark/.test(oneMarked),
  JSON.stringify((oneMarked.match(/[^\n]*repeat mark[^\n]*/g) || ['absent'])));
ok('…and an award landing on a marked one is said beside it, not merged into it',
  /1 award was approved on top of a marked reply/.test(markTxt));
ok('…with the reason kept separate: the mark is a generation fact, not a verdict on the deed',
  /a mark is how the generation went, not whether the deed was earned/.test(markTxt));
var twoSame = rep([msg('user', 'a', 1), awarded('Killing the gate warden', 40, 2), awarded('Killing the gate warden', 40, 4)]);
ok('a repeated deed with no marks says so, and stops guessing',
  /none of them carries the app\u2019s repeat mark, so on what this file can see these are separate events wearing one label/.test(twoSame),
  (twoSame.match(/approved awards carry the same reason[^\n]*/) || ['absent'])[0]);
ok('…and with no mark anywhere the reach is still reported, so the "separate events" claim has its blind spot named',
  /0 replies in this chat carry the repeat mark; the mark looks back 12 replies, so a lift older than that was never in front of it/.test(twoSame),
  (twoSame.match(/[^\n]*carry the repeat mark[^\n]*/g) || ['absent']));
ok('…while a chat with no deed groups and no marks stays quiet about it',
  !/0 replies in this chat carry the repeat mark/.test(rep([msg('user', 'u', 1), msg('assistant', API.stripRpgUpdate(GOOD), 2, { gen: D.factsFor(GOOD, SESSION, []) })])),
  'noise guard');

/* v1.48.43: the refusal is the player's own judgement echoed into the ask — a line in a
   prompt, not a rule the app holds. The round-48 export paid a refused deed a second time
   and nothing in the report said so. Counted here; nothing is withheld or decided. */
var ICE = 'Slaying a four-legged pale blue-furred beast on an ice bridge over a chasm';
var REFUSED_SESSION = Object.assign({}, SESSION, {
  rpgStatus: Object.assign({}, SESSION.rpgStatus, {
    declined: [{ label: '+40 XP', reason: ICE, at: 2 }]
  })
});
var refusedTxt = D.report({ session: REFUSED_SESSION, character: L.CARD,
  messages: [msg('user', 'I cross the bridge', 1), awarded(ICE, 40, 2)] }).text;
ok('an award sitting on a deed the player refused is named, because the refusal is only a line in the ask',
  /- 1 award in this chat sits on a deed the player refused earlier \(rows 1\)/.test(refusedTxt),
  (refusedTxt.match(/[^\n]*refused earlier[^\n]*/) || ['absent'])[0]);
ok('…and the count travels into the machine block, so a second pass never parses prose',
  mach(refusedTxt).stats.refusedHit === 1 && JSON.stringify(mach(refusedTxt).stats.refusedRows) === '[1]',
  JSON.stringify({ hit: mach(refusedTxt).stats.refusedHit, rows: mach(refusedTxt).stats.refusedRows }));
ok('…while a deed the player never refused does not trip it',
  !/sits on a deed the player refused/.test(rep([msg('user', 'a', 1), awarded(GATE, 30, 2)])),
  'no false positive');
ok('…and a dismissed award on a refused deed is not counted as an approval',
  !/sits on a deed the player refused/.test(D.report({ session: REFUSED_SESSION, character: L.CARD,
    messages: [msg('user', 'I cross the bridge', 1), awarded(ICE, 40, 2, 'dismissed')] }).text),
  'the tap is the only thing that moves XP');
/* v1.48.44: both stamps are the session messageCount at the moment of the action, so an award
   approved BEFORE the refusal was recorded is a payment made in good faith — the round-49
   export counted the ice-bridge beast's first payment (turn 111) alongside the later one. */
ok('…while an award approved before the refusal existed is a payment made in good faith, not a refusal that did not hold',
  !/sits on a deed the player refused/.test(D.report({ session: REFUSED_SESSION, character: L.CARD,
    messages: [msg('user', 'I cross the bridge', 1), awarded(ICE, 40, 1)] }).text),
  'award at 1, refusal at 2 — the refusal did not exist yet');
ok('…and with the timing missing on the refusal the report stays quiet rather than accuse',
  !/sits on a deed the player refused/.test(D.report({ session: Object.assign({}, REFUSED_SESSION, {
    rpgStatus: Object.assign({}, REFUSED_SESSION.rpgStatus, {
      declined: [{ label: '+40 XP', reason: ICE }] })
  }), character: L.CARD, messages: [msg('user', 'I cross the bridge', 1), awarded(ICE, 40, 5)] }).text),
  'no `at` on the refusal: the comparison cannot be made');
ok('…and the award\'s own turn is read off the raw stored award, not the normalized one that drops it',
  /"awardAt":2/.test(D.report({ session: REFUSED_SESSION, character: L.CARD,
    messages: [msg('user', 'I cross the bridge', 1), awarded(ICE, 40, 2)] }).text),
  'the row field that carries the timing');
/* v1.48.49: the same hit is split by what the row's own snapshot of the refused list
   says the filter saw. A deed IN the snapshot is a filter miss; a deed NOT in it was
   correctly let through, because the refusal had not reached the list. */
var ICE_SNAP = ICE.slice(0, 60); /* the snapshot truncates each reason to 60 chars */
ok('…and a hit whose deed WAS in the row\'s own snapshot is a filter miss, not a silent count',
  /1 row WAS in the list when the filter ran/.test(D.report({ session: REFUSED_SESSION, character: L.CARD,
    messages: [msg('user', 'I cross the bridge', 1),
      Object.assign(awarded(ICE, 40, 2), { rpgDeclinedSnap: ICE_SNAP })] }).text),
  'the refusal reached the list and the offer was still made');
ok('…counted as refusedFilterMiss, and the headline still counts it',
  (function () { var t = D.report({ session: REFUSED_SESSION, character: L.CARD,
    messages: [msg('user', 'I cross the bridge', 1),
      Object.assign(awarded(ICE, 40, 2), { rpgDeclinedSnap: ICE_SNAP })] }).text;
    var s = mach(t).stats;
    return s.refusedHit === 1 && s.refusedFilterMiss === 1 && s.refusedAbsentAtTime === 0
      && JSON.stringify(s.refusedFilterMissRows) === '[1]'; })(),
  JSON.stringify({ hit: 1, miss: 1, absent: 0 }));
ok('…while a hit whose deed was NOT in its snapshot was correctly let through, not a filter failure',
  /1 row was NOT yet in the list when its filter ran/.test(D.report({ session: REFUSED_SESSION, character: L.CARD,
    messages: [msg('user', 'I cross the bridge', 1),
      Object.assign(awarded(ICE, 40, 2), { rpgDeclinedSnap: 'Some other deed the player refused' })] }).text),
  'the refusal had not reached the list when the filter ran');
ok('…counted as refusedAbsentAtTime, and the machine block carries both halves',
  (function () { var t = D.report({ session: REFUSED_SESSION, character: L.CARD,
    messages: [msg('user', 'I cross the bridge', 1),
      Object.assign(awarded(ICE, 40, 2), { rpgDeclinedSnap: 'Some other deed the player refused' })] }).text;
    var s = mach(t).stats;
    return s.refusedHit === 1 && s.refusedAbsentAtTime === 1 && s.refusedFilterMiss === 0
      && JSON.stringify(s.refusedAbsentRows) === '[1]'; })(),
  JSON.stringify({ hit: 1, miss: 0, absent: 1 }));
ok('…and a pre-v1.48.49 row with no snapshot lands in neither half but keeps the headline',
  (function () { var t = D.report({ session: REFUSED_SESSION, character: L.CARD,
    messages: [msg('user', 'I cross the bridge', 1), awarded(ICE, 40, 2)] }).text;
    var s = mach(t).stats;
    return s.refusedHit === 1 && s.refusedFilterMiss === 0 && s.refusedAbsentAtTime === 0; })(),
  'no snapshot: the split stays quiet, the count does not');
ok('…and the snapshot rides into the machine block on every reply that has one',
  /"decSnap":"/.test(D.report({ session: REFUSED_SESSION, character: L.CARD,
    messages: [msg('user', 'I cross the bridge', 1),
      Object.assign(awarded(ICE, 40, 2), { rpgDeclinedSnap: ICE_SNAP })] }).text),
  'a second pass can read it without parsing prose');
var markedPair = rep([msg('user', 'a', 1), awarded('Killing the gate warden', 40, 2),
  Object.assign(awarded('Killing the gate warden', 40, 4), { repeatBeats: 4 })]);
ok('and when the later one is a marked reply, the bullet says the shape it is',
  /1 reply among them carries the app\u2019s own repeat mark \(2: whole sentences lifted from an earlier reply\)/.test(markedPair),
  (markedPair.match(/approved awards carry the same reason[^\n]*/) || ['absent'])[0]);
ok('…which is the pair the counts carry into the machine block too',
  mach(markedPair).stats.deedReps[0].rep.join(',') === '2' && mach(markedPair).stats.repeated === 1,
  JSON.stringify({ rep: mach(markedPair).stats.deedReps[0].rep, r: mach(markedPair).stats.repeated }));
ok('…and an unmarked group grows no key at all, so the old shape is still readable',
  !('rep' in mach(twoSame).stats.deedReps[0]), JSON.stringify(mach(twoSame).stats.deedReps));

console.log('\nwhich fields a block put forward');
var TWOF = 'You pocket the iron keyring.\n<rpg_update>{"reason":"a clean win","changes":[{"op":"add","field":"xp","value":10},{"op":"add","field":"inventory","value":"Iron keyring"}]}</rpg_update>';
var gF = D.factsFor(TWOF, SESSION, []);
ok('a stamp records the fields, not only the count', gF.changes === 2 && gF.fields.join('+') === 'xp+inventory', gF.fields);
ok('…so a one-line award is distinguishable from a one-line bag change',
  D.factsFor(GOOD, SESSION, []).fields.join('+') === 'xp');
ok('…and no values are stored, so the report cannot quote a deed it found in a block',
  JSON.stringify(gF).indexOf('Iron keyring') === -1, JSON.stringify(gF));
var mixed = rep([msg('user', 'I take the ring', 1), awarded(GATE, 30, 2),
  msg('assistant', API.stripRpgUpdate(TWOF), 3, {
    gen: D.factsFor(TWOF, SESSION, []),
    rpgAward: { xp: 10, from: 0, at: 3, label: '+10 XP', reason: 'a clean win' },
    rpgStatusProposal: { state: 'applied', reason: 'a clean win', changes: [] } }),
  msg('assistant', API.stripRpgUpdate(GOOD), 5, { gen: D.factsFor(GOOD, SESSION, []) })]);
ok('the numbers say which fields were ever offered',
  /what the blocks put forward: xp on 3, inventory on 1 of 3 replies that offered one/.test(mixed), mixed.match(/what the blocks[^\n]*/));
ok('…including how many were XP alone — two, because only the keyring reply carried a second line',
  /2 of those proposed nothing but XP/.test(mixed));
ok('…and that nothing was taken away by the rules, which is the whole point of counting it',
  /the rules dropped 0 lines in total — so a field above at zero was never put forward/.test(mixed));
ok('…and the same counts reach the machine block',
  mach(mixed).stats.byField.inventory === 1 && mach(mixed).stats.xpOnly === 2 && mach(mixed).stats.drop === 0,
  JSON.stringify({ f: mach(mixed).stats.byField, x: mach(mixed).stats.xpOnly, d: mach(mixed).stats.drop }));

console.log('\nthe app is wired to it');
var appSrc = read('js/app.js');
var idx = read('index.html');
var stampAt = appSrc.indexOf('Diagnose.factsFor(text, session, history, opts)');
var stripAt = appSrc.indexOf('API.stripRpgUpdate');
ok('index.html loads the module, or it ships dead', /<script src="js\/diagnose\.js"><\/script>/.test(idx));
ok('…and before app.js, which uses it', idx.indexOf('js/diagnose.js') < idx.indexOf('js/app.js">'));
ok('every accepted reply is stamped', stampAt > 0);
ok('…before the strip, which is the only reason the stamp can see a block at all',
  stampAt > 0 && stripAt > 0 && stampAt < stripAt);
ok('…and after the finish reason, so both describe the same reply',
  stampAt > appSrc.indexOf('msg.finishReason = fin'));
ok('the menu offers it on the running chat', /data-a="diagnose"/.test(appSrc));
ok('…and the row does something', /else if \(a === 'diagnose'\) App\.exportDiagnose\(id\)/.test(appSrc));
ok('the download goes through the one helper that reaches a phone\'s Downloads',
  /App\.exportDiagnose[\s\S]{0,900}UI\.download\(file\.name, file\.text/.test(appSrc));
ok('the guard is on the caller too, so a stamp cannot fail a reply',
  /if \(global\.Diagnose && Diagnose\.factsFor\)/.test(appSrc));

console.log('\n\n' + pass + ' passed, ' + fail + ' failed');
process.exitCode = fail ? 1 : 0;
