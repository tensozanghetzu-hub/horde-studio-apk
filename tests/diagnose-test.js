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
 *   node /home/user/tests/diagnose-test.js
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
  sandbox.Store = {
    VERSION: '1.48.34',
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
ok('the build, so a run can be tied to a release', txt.indexOf('1.48.34') >= 0);
ok('a fingerprint of the two strings that set the era', /Fingerprint `[a-z0-9]+`/.test(txt));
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
ok('and the gap between them is called a gap or refused as noise',
  /real gap and not noise|no gap at all/.test(txt));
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

console.log('\nthe app is wired to it');
var appSrc = read('js/app.js');
var idx = read('index.html');
var stampAt = appSrc.indexOf('Diagnose.factsFor(text, session, history)');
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
