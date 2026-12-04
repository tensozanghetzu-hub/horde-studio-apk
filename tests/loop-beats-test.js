#!/usr/bin/env node
/* v1.48.22 — a beat lifted whole from an earlier reply, and a cut reply presented as one turn.
 *
 * Round 13's complaint was not the ledger. The loop is in the prose, and the file says so
 * harder than any impression: 65 sentences are shared word-for-word between replies; the
 * pedestal room is entered four times (rows 65, 87, 96, 99) with the same two sentences;
 * the obsidian serpent dies in rows 61, 94 and 98 and is PAID for twice; the armored
 * dagger-take at row 89 and the one at row 98 are the same reply, 0.20 apart on the only
 * measure the app had. That measure — whole-reply containment against the last five replies,
 * gate 0.55 — is the right question for a model that re-sends 2 kB and the wrong one for a
 * model that re-runs a scene beat inside new prose, and rows 30 back are outside its window
 * entirely. Two changes follow, and both are about what the model is SHOWN.
 *
 * Run: node tests/loop-beats-test.js      or:   for f in tests/*-test.js; do node $f; done */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
function load() {
  const store = {};
  const el = () => ({
    style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    appendChild() {}, removeChild() {}, setAttribute() {}, removeAttribute() {},
    addEventListener() {}, removeEventListener() {}, remove() {}, focus() {}, blur() {},
    insertAdjacentHTML() {}, querySelector() { return null; }, querySelectorAll() { return []; },
    scrollIntoView() {}, click() {}, value: '', textContent: '', innerHTML: '',
  });
  const sandbox = {
    console, Error, TypeError, RangeError, SyntaxError, JSON, Math, Date, parseInt, parseFloat, isFinite, isNaN,
    RegExp, String, Number, Boolean, Array, Object, Function, Promise, Buffer, Symbol, Map, Set, WeakMap, WeakSet,
    encodeURIComponent, decodeURIComponent, encodeURI, decodeURI, Intl,
    setTimeout() { return 0; }, clearTimeout() {}, setInterval() { return 0; }, clearInterval() {},
    requestAnimationFrame(fn) { fn(0); return 0; }, cancelAnimationFrame() {},
    structuredClone: (o) => JSON.parse(JSON.stringify(o)),
    addEventListener() {}, removeEventListener() {},
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    navigator: { userAgent: 'HordeStudioTest', maxTouchPoints: 0 },
    location: { href: 'file:///app/index.html', search: '' },
    document: {
      documentElement: el(), head: el(), body: el(), title: '', fullscreenElement: null,
      createElement: el, createElementNS: el, createTextNode: el, createFragment: el,
      getElementById: () => null, querySelector: () => null, querySelectorAll: () => [],
      addEventListener() {}, removeEventListener() {}, exitFullscreen: () => Promise.resolve(),
    },
    localStorage: {
      getItem: (k) => (Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; },
      key: () => null, clear: () => { Object.keys(store).forEach((k) => delete store[k]); },
    },
  };
  sandbox.window = sandbox; sandbox.globalThis = sandbox; sandbox.self = sandbox; sandbox.top = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(root, 'horde-studio-mobile/js/api.js'), 'utf8'), sandbox, { filename: 'js/api.js' });
  return sandbox.API;
}
const API = load();
const apiSrc = fs.readFileSync(path.join(root, 'horde-studio-mobile/js/api.js'), 'utf8');

/* Rows 65, 87 and 96 of the round-12/13 chats, close enough to quote: the pedestal room,
   told three times with the same two sentences, and the display line the card asks for. */
const PEDESTAL = 'You push through the arch into a chamber, its ceiling lost in shadow. In the center stands ' +
  'a stone pedestal, and on it rests a single object: a black dagger, its blade curved like a crescent moon, ' +
  'its hilt wrapped in something that looks like dried leather. The moment your fingers close around the hilt, ' +
  'the chamber goes dark.';
const CHIME = 'You study the blade. A soft chime sounds in your mind, and a translucent window flickers into ' +
  'view before your eyes. Blu is stronger now.';
const FRESH = 'The ridge splits open and cold air pours up the steps, carrying the smell of iron and something ' +
  'living. You count three shapes moving beneath the ash, unhurried, as if they have all night.';
const REPEAT = PEDESTAL + ' Then you turn and walk back the way you came, because the corridor has changed.';

const CUT = 'You take the dagger and the glyphs wake, burning a steady hungry red across every wall. ' +
  'Behind them the tower groans, a sound like a throat clearing, and the floor tilts two inches to the left. ' +
  'You steady yourself on the pedestal, and the black blade hums in your hand like a living thing, casting long ' +
  'sharp shadows across the ruins. A soft chime sounds in your mind, and a';
const TAIL = 'translucent window flickers into view before your eyes. You stand among the settling ash, ' +
  'your daggers still humming with the quiet power of the kill, and the tower is silent around you at last.';

const OPT = { max_tokens: 700, mode: 'story', userName: 'Blu', systemPrompt: '', styleLock: false };
const CHAR = { name: 'Blu', description: 'A hunter.', persona: '', first_mes: '', mes_example: '' };
const sess = (extra) => Object.assign({ rpgStatus: { enabled: true, suggestionsEnabled: true, characterName: 'Blu',
  level: '9', xp: 170, xpBase: 0, xpToNext: 180, rule: { type: 'linear', step: 20, base: 100, maxLevel: 40,
  label: '20 XP per level' }, awards: [] } }, extra || {});
const req = (msgs) => msgs.map((m) => m.content).join('\n\n');

test('a cut reply and the turn that finishes it are one turn in the request', () => {
  const hist = [
    { role: 'user', text: 'I take it' },
    { role: 'assistant', text: CUT, finishReason: 'length' },
    { role: 'assistant', text: TAIL, finishReason: 'stop' },
  ];
  const before = JSON.stringify(hist);
  const out = API.joinCutTurns(hist);
  assert.strictEqual(out.length, 2, 'two assistant rows arrive as one');
  assert.strictEqual(hist.length, 3, 'and the caller\u2019s array is untouched: the bubbles stay as the player read them');
  assert.strictEqual(JSON.stringify(hist), before, 'not one byte of the input moved');
  assert.match(out[1].text, /and a translucent window flickers/, 'joined mid-sentence with a space, not a line break');
  assert.strictEqual(/  /.test(out[1].text), false, 'and the seam does not leave a double space');
  assert.strictEqual(out[1].finishReason, 'stop', 'the fused turn reports how the last part ended');
  assert.strictEqual(API.joinCutTurns.merged, 1, 'the fold is counted, not swallowed');
  /* an input with nothing to fold must come back as the SAME array, by reference: a
     rebuild on every request is how a window count shifts under a test that is not
     looking at windows. (The first version of this check re-ran it on the fixture above,
     which of course merged again and compared two different arrays.) */
  const noCut = [{ role: 'user', text: 'go on' }, { role: 'assistant', text: 'A clean turn.', finishReason: 'stop' },
    { role: 'assistant', text: 'Another clean turn.', finishReason: 'stop' }];
  assert.strictEqual(API.joinCutTurns(noCut), noCut, 'nothing merged, the same array comes back');
  assert.strictEqual(API.joinCutTurns.merged, 0);
  assert.strictEqual(API.joinCutTurns(hist).length, 2, 'a second pass folds the same pair the same way');
});

test('it folds only what truncation made into two turns', () => {
  const stopPair = [{ role: 'assistant', text: 'One scene.\n\nEnds cleanly.', finishReason: 'stop' },
    { role: 'assistant', text: 'Another scene, on its own, asked for by a swipe.' }];
  assert.strictEqual(API.joinCutTurns(stopPair).length, 2, 'a second take is not a continuation');
  const userBetween = [{ role: 'assistant', text: CUT, finishReason: 'length' },
    { role: 'user', text: 'I move' }, { role: 'assistant', text: TAIL }];
  assert.strictEqual(API.joinCutTurns(userBetween).length, 3, 'a reply the player answered is not re-joined');
  const chain = [{ role: 'assistant', text: 'first half', finishReason: 'length' },
    { role: 'assistant', text: 'second half', finishReason: 'length' },
    { role: 'assistant', text: 'third half', finishReason: 'stop' }];
  const fused = API.joinCutTurns(chain);
  assert.strictEqual(fused.length, 1, 'a scene cut three times arrives as one turn');
  assert.strictEqual(fused[0].text, 'first half second half third half');
  /* a world run pushes {role, content}; the field it used has to come back unchanged,
     or the fold turns a paragraph into nothing */
  const contentRows = [{ role: 'assistant', content: 'World opens mid-sentence, the gate is',
    finishReason: 'length' }, { role: 'assistant', content: 'already behind you and the road is long.' }];
  const wf = API.joinCutTurns(contentRows);
  assert.strictEqual(wf.length, 1);
  assert.strictEqual(wf[0].content, 'World opens mid-sentence, the gate is already behind you and the road is long.');
  assert.strictEqual(wf[0].text, undefined, 'it must not arrive as a text row a content reader will not find');
  /* the crash the first version of this had: a continuation as the LAST row of the chat
     indexed one past the end to ask it a question, and threw inside every later request */
  const lastIsTail = [{ role: 'user', text: 'go on' },
    { role: 'assistant', id: 'a', text: 'One long reply that ends mid-', finishReason: 'length' },
    { role: 'assistant', continuationOf: 'a', text: 'clause and is the last row in the file.' }];
  const ll = API.joinCutTurns(lastIsTail);
  assert.strictEqual(ll.length, 2, 'folded without throwing, and the chat still ends on one turn');
  assert.match(ll[1].text, /^One long reply that ends mid- clause and is the last row/);

  /* Two shapes of "assistant row after assistant row" that are NOT a continuation, and
     gluing either would invent a turn the player never read. */
  const burst = [{ role: 'assistant', text: 'Kael speaks, and the sentence runs long enough to be cut at the cap',
    finishReason: 'length' },
    { role: 'assistant', text: 'and then the next bubble arrives on purpose.', burst: 'b1', speakerId: 's2' }];
  assert.strictEqual(API.joinCutTurns(burst).length, 2, 'a burst part is a bubble the app made deliberately');
  const group = [{ role: 'assistant', speakerId: 's1', speakerName: 'Kael', text: 'Kael says a thing that gets cut off',
    finishReason: 'length' }, { role: 'assistant', speakerId: 's2', speakerName: 'Bryn', text: 'and Bryn answers in her own bubble.' }];
  assert.strictEqual(API.joinCutTurns(group).length, 2, 'never glue two speakers into one turn');
  const marked = [{ role: 'assistant', id: 'x', text: 'A turn that ended cleanly.', finishReason: 'stop' },
    { role: 'assistant', continuationOf: 'other-row', text: 'A continuation of something else entirely.' }];
  assert.strictEqual(API.joinCutTurns(marked).length, 2, 'a marker that points elsewhere is not a licence to glue');
  const byMarker = [{ role: 'assistant', id: 'y', text: 'Cut here but the reason never got stored', created: 11 },
    { role: 'assistant', continuationOf: 'y', text: 'so the marker alone has to be enough.' }];
  const mb = API.joinCutTurns(byMarker);
  assert.strictEqual(mb.length, 1, 'the marker is trusted with no finishReason at all');
  assert.strictEqual(mb[0].createdAt, undefined);
  assert.strictEqual(mb[0].created, 11, 'and the fields the window sorts on come through');
  assert.strictEqual(API.joinCutTurns([]).length, 0, 'and an empty chat survives the trip');
});

test('both builders send the fused turn, and the request stops dangling', () => {
  const hist = [{ role: 'user', text: 'I take it' }, { role: 'assistant', text: CUT, finishReason: 'length' },
    { role: 'assistant', text: TAIL, finishReason: 'stop' }, { role: 'user', text: 'I walk in' }];
  const chat = API.buildChat(CHAR, sess(), hist, OPT, '');
  const spoken = chat.filter((m) => m.role !== 'system');
  assert.ok(!spoken.some((m) => /and a$/.test(m.content)), 'nothing ends on a severed clause any more');
  assert.strictEqual(spoken.filter((m) => /translucent window flickers into view before your eyes\. You stand/.test(m.content)).length, 1,
    'and the scene it continues arrives attached');
  const prompt = API.buildPrompt(CHAR, sess(), hist, OPT, '', 700, '');
  assert.strictEqual((prompt.match(/Blu: You take the dagger/g) || []).length, 1, 'the prompt shape fuses it under one speaker label');
  assert.ok(prompt.indexOf('translucent window flickers into view before your eyes. You stand') >
    prompt.indexOf('Blu: You take the dagger'), 'in the same turn, after the cut');
});

test('a beat is a sentence, so the order of splitting and folding matters', () => {
  const hit = API.repeatedBeats(REPEAT, [PEDESTAL]);
  assert.strictEqual(hit.beats.length, 3, 'every one of the three long sentences is lifted, so all three count');
  assert.ok(hit.beats.every(function (b) { return b.text.length < REPEAT.length - 20; }),
    'a beat is a sentence, never the whole reply: ' + JSON.stringify(hit.beats.map(function (b) { return b.text.length; })));
  assert.match(hit.beats[1].text, /^in the center stands a stone pedestal/);
  assert.strictEqual(hit.beats[1].inN, 1, 'and it says how many of the priors carried it');
  assert.strictEqual(hit.exempt, 0);
  /* the regression this guards: normalise-away the full stops BEFORE splitting and every
     reply becomes a single "sentence", which matches nothing, which reads as a clean bill
     of health — the bug the first version of this function shipped with. */
  const two = API.repeatedBeats('Alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu.\n' +
    'Nu xi omicron pi rho sigma tau upsilon phi chi psi omega.', ['Nu xi omicron pi rho sigma tau upsilon phi chi psi omega.']);
  assert.strictEqual(two.beats.length, 1, 'a newline between sentences is still a sentence boundary');
});

test('the display line the card asks for is not a loop, and a short echo is not a beat', () => {
  const d = API.repeatedBeats(CHIME, [CHIME, CHIME, CHIME]);
  assert.strictEqual(d.beats.length, 0, 'the chime/window sentence is exempt however often it recurs');
  assert.strictEqual(d.exempt, 1, 'and the exemption is reported, not silent');
  const shorty = API.repeatedBeats('You take the dagger. ' + FRESH, ['You take the dagger. ' + REPEAT]);
  assert.strictEqual(shorty.beats.length, 0, 'a shared half-line is prose, not a re-performed scene');
  assert.strictEqual(API.repeatedBeats(FRESH, [PEDESTAL, CHIME]).beats.length, 0, 'unrelated prose is clean');
  /* api.js is loaded in a vm context, so an object it builds is NOT deepStrictEqual to a
     literal from this realm: same fields, different Object. Compare the fields. */
  const none = API.repeatedBeats(FRESH, []);
  assert.strictEqual(none.beats.length, 0, 'no priors, no verdict');
  assert.strictEqual(none.exempt, 0); assert.strictEqual(none.priors, 0);
  /* the exact failure mode the containment score was blind to: change one noun in one
     sentence of a copied passage and the whole reply looks fresh at 0.20, while two of
     its three sentences are still word-for-word what was said thirty rows ago */
  const rew = API.repeatedBeats(PEDESTAL.replace('black dagger', 'obsidian knife'), [PEDESTAL]);
  assert.strictEqual(rew.beats.length, 2, 'rewording one sentence does not retire the other two');
  assert.ok(rew.beats.every(function (b) { return b.text.indexOf('obsidian knife') === -1; }));
});

test('the retry and the chip are decided by one rule', () => {
  const noneVerdict = API.loopAssessment(0.20, [], 0);
  assert.strictEqual(noneVerdict.retry, false, 'row 98 against row 89 scored 0.20 whole-reply, and that is what the old gate saw');
  assert.strictEqual(noneVerdict.mark, 0); assert.strictEqual(noneVerdict.exempt, 0); assert.strictEqual(noneVerdict.first, '');
  const one = API.loopAssessment(0.20, [{ text: 'a b c d e f g h i j k l', inN: 1 }], 0);
  assert.strictEqual(one.retry, false, 'one shared sentence is marked, not retried');
  assert.strictEqual(one.mark, 1);
  const two = API.loopAssessment(0.20, [{ text: 'first beat that is long enough to count as a scene', inN: 1 },
    { text: 'second beat lifted whole from the same earlier reply', inN: 2 }], 1);
  assert.strictEqual(two.retry, true, 'two of them is a failed generation');
  assert.strictEqual(two.mark, 2);
  assert.strictEqual(two.exempt, 1, 'and the exempt line is carried so the chip can be honest about it');
  assert.strictEqual(two.first, 'first beat that is long enough to count as a scene');
  assert.strictEqual(API.loopAssessment(0.60, [], 0).retry, true, 'the containment gate still works on its own');
  const long = 'x'.repeat(400);
  assert.strictEqual(API.loopAssessment(0, [{ text: long, inN: 1 }], 0).first.length, 180,
    'the line quoted back to the model is capped');
});

test('the exemption is a rule about cadence, not a list of this card\u2019s words', () => {
  /* v1.48.23: the version that shipped as v1.48.22 tested the line against
   * /(?:translucent|status|magic) window|chime sounds|\u2026/ \u2014 words lifted out of ONE player's
   * card. Any other card got no exemption at all and was retried for obeying its own format.
   * This check is what keeps that from coming back: it looks at the shipped code with comments
   * stripped, so provenance in a comment is fine and vocabulary in a predicate is not. */
  const code = apiSrc.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/^\s*\/\/.*$/gm, ' ');
  const card = ['chime', 'translucent', 'obsidian', 'pedestal', 'antler', 'serpent', 'Solo Leveling',
    'twin moons', 'black sand', 'quarry', 'hunter'];
  card.forEach((w) => assert.ok(!new RegExp(w, 'i').test(code),
    'the repeat rule mentions "' + w + '", which belongs to a card and not to the feature'));
  assert.match(apiSrc, /function isStandingDisplay\(raw, inN\) \{\s*return inN >= STANDING_MIN \|\| LEDGER_LINE_RE\.test\(raw\);/,
    'two general tests: a cadence, and the app\u2019s own definition of a ledger line \u2014 on the RAW sentence, ' +
    'because folding strips the colon that makes `Level:` a recital');
  assert.ok((apiSrc.match(/LEDGER_LINE_RE/g) || []).length >= 3,
    'LEDGER_LINE_RE must be SHARED with the history mask, not re-derived here');
  assert.strictEqual(API.STANDING_MIN, 3, 'the threshold is exported so a test can pin it');
  assert.ok(!/inN \* 3 >= priors/.test(apiSrc), 'no fraction term: it would exempt a line in a 3-prior window and miss it in a 12');
});

test('a different card, with a different display format and different prose, gets the same behaviour', () => {
  /* Nothing here is Solo Leveling: a mech card, a sci-fi status block, and a replayed boarding scene.
     If the fix were about a card, this fixture would score differently and this test would be red. */
  const DISPLAY = 'DAMAGE REPORT\\nHull 60 percent | XP 240 | Reactor online. The medbay smells of ozone and ' +
    'cold metal while the ship rolls under you.';
  const priors = [];
  for (let i = 0; i < 4; i++) {
    priors.push('You strap into the frame and the gantry swings clear. ' + DISPLAY +
      ' Then the hull sings with something scraping past it, and you count the seconds to impact.');
  }
  const again = 'You brace against the bulkhead as the clamps release. ' + DISPLAY;
  const hit = API.repeatedBeats(again, priors);
  /* exact, not "every beat has a high inN": a permissive assertion here let a mutation entry
     survive that put a card\u2019s own words back into the predicate, because those words happen to
     appear in the other fixture. What must be true is that the display line is EXEMPT. */
  assert.strictEqual(hit.beats.length, 0, 'the format line is not a beat, on a card that shares no word with any other');
  assert.ok(hit.exempt >= 1, 'and the exemption is reported rather than silently dropped: ' + JSON.stringify(hit));
  const scene = 'Through the breach slides a harvesting claw, its joints weeping coolant, and it closes on the ' +
    'frame\u2019s shoulder with a sound like a bell being drowned.';
  const copied = scene + ' You fire the rivet gun twice and the claw lets go, and the deck is your own again.';
  const beat = API.repeatedBeats(copied, priors.concat([scene]));
  assert.strictEqual(beat.beats.length, 1, 'a beat copied once from the turn before is exactly what the check is for');
  assert.match(beat.beats[0].text, /^through the breach slides a harvesting claw/);
  assert.strictEqual(API.loopAssessment(0.1, beat.beats, beat.exempt).retry, false, 'one beat marks, does not spend');
  assert.strictEqual(API.loopAssessment(0.1, beat.beats.concat(beat.beats), beat.exempt).retry, true);
  /* and the ledger-shaped sentence is exempt at a single mention, because the app already knows
     what a recital looks like \u2014 the same regex that masks it out of history */
  const recital = 'Level: 9 XP: 170 — the readout the model echoed instead of narrating anything.';
  assert.strictEqual(API.repeatedBeats(recital, ['something else entirely.']).beats.length, 0, 'no priors, nothing');
  assert.strictEqual(API.repeatedBeats(recital, [recital]).exempt, 1, 'exempt on shape, at inN=1');
  assert.strictEqual(API.repeatedBeats(recital, [recital]).beats.length, 0);
});

test('the generation path asks that rule, and the player is told', () => {
  const app = fs.readFileSync(path.join(root, 'horde-studio-mobile/js/app.js'), 'utf8');
  const views = fs.readFileSync(path.join(root, 'horde-studio-mobile/js/views.js'), 'utf8');
  assert.match(app, /var verdict = API\.loopAssessment \? API\.loopAssessment\(score, found\.beats, found\.exempt\)/,
    'the gate is the rule, and it is called optionally like every other API helper');
  assert.match(app, /: \{ retry: score >= \(API\.LOOP_CONTAINMENT \|\| 0\)/,
    'the degraded path reads the threshold out of api.js too \u2014 no second 0.55 in app.js');
  assert.ok(!/retry: score >= 0\.55/.test(app), 'app.js must not carry the number itself');
  assert.match(app, /if \(verdict\.retry && loopTries < 2 && text\)/, 'the gate is the rule, not a copy of it');
  assert.match(app, /loopBeat = verdict\.first/, 'and the retry is told WHICH line it repeated');
  assert.match(app, /API\.repeatedBeats\(text, beatPriors\)/, 'the shipped reply is judged again, for the chip');
  assert.match(app, /var beatPriors = \(st\.messages \|\| \[\]\)\.filter[\s\S]{0,200}slice\(-\(API\.LOOP_BEAT_REACH \|\| 12\)\)/,
    'beats are matched against twelve replies, and the twelve is api.js’ constant, not a second literal here');
  /* Scoped to the statement, because app.js has an unrelated `slice(-12)`: the horde-world
     repair path replays twelve log entries, which is a different window about a different
     thing. A blanket ban would be a test that fails for the wrong reason and gets loosened. */
  const bp = (app.match(/var beatPriors = [\s\S]{0,300};/) || [''])[0];
  assert.ok(bp && !/slice\(-12\)/.test(bp),
    'the reach is read from api.js, never re-typed into the beatPriors statement');
  assert.ok(app.indexOf('var beatPriors') < app.indexOf('var loopTries = 0'), 'built before the first request goes out');
  assert.match(views, /repeats ' \+ m\.repeatBeats/, 'the footer names it');
  assert.match(app, /opts\.continueFor \? null : \(loopTries/, 'a continuation is exempt from the order to change the beat');
  assert.ok(!/msg\.repeatBeats = (?!mark)/.test(app), 'only the count this rule produced is stored');
});
