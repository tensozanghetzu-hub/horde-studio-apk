#!/usr/bin/env node
/* v1.48.21 — a scored turn ends with a block, and the request now contains one to copy.
 *
 * Twelve rounds of prose tried to make the model write `<rpg_update>`. Round 12 said why
 * none of them could be expected to work: `app.js` strips the block out of a reply before
 * the reply is stored, so a chat never shows the model an example of the shape. The three
 * rows in the round-12 export that still held one were written before v1.48.14 began
 * stripping; the moment rows 19 and 27 slid out of the 40-row window — at row 53 — the
 * awards stopped, and fourteen rows went by with the ledger frozen at 85 XP. An instruction
 * with no example, competing with forty rows of prose that never once ends that way, loses.
 * So the request now carries one worked example at its end, and says out loud why the
 * transcript is empty of them. The rows below are that export reduced to what matters.
 *
 * Run: node tests/rpg-example-test.js      or:   node tests/run-all.js */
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

/* The card note the user pasted for round 12, in the one place it matters: it must not
   smother the example by sitting after it. Its full text is not needed for that. */
const NOTE = 'A turn that settles something the rules score ends with the block the sheet asks for. ' +
  'A turn that settles nothing ends without one.';
const FROZEN = { enabled: true, suggestionsEnabled: true, characterName: 'Blu', level: '5', xp: 85,
  xpBase: 0, xpToNext: 100, rule: { type: 'linear', step: 20, base: 100, maxLevel: 40, label: '20 XP per level' },
  awards: [{ row: 53, delta: 20, status: 'applied' }] };
const OPT = { max_tokens: 1500, mode: 'story', userName: 'Blu', systemPrompt: '', styleLock: false };
const CHAR = { name: 'Blu', description: 'A hunter in a dungeon.', persona: '', first_mes: '', mes_example: '',
  postHistory: NOTE, postHistoryPlacement: 'tail' };

/* rows 45..84 of the export: nothing in them has ever ended with a block, because the app
   had already eaten the only three that did. Two carry the stale window a model wrote. */
const HIST = [];
for (let n = 0; n < 40; n++) {
  HIST.push({ role: 'user', text: 'I move on through the dark, ' + n + '.' });
  HIST.push({ role: 'assistant', text: n === 8
    ? 'The tunnel opens.\n\nLevel: 1\nXP: 15\nNext at: 30'
    : 'You cut it down and keep walking. The dark closes behind you. ' + n });
}
const session = (st) => ({ rpgStatus: st });
const req = (msgs) => msgs.map((m) => m.content).join('\n\n');

test('the transcript the model is shown holds no example — that is the bug being fixed', () => {
  assert.strictEqual(HIST.filter((m) => (m.text || '').includes('rpg_update')).length, 0,
    'not one reply in the sent window carries a block');
  assert.ok(HIST.some((m) => /XP: 15/.test(m.text || '')), 'and at least one still carries a stale window to copy');
});

test('one worked example closes the request, after the transcript', () => {
  const text = req(API.buildChat(CHAR, session(FROZEN), HIST, OPT, '', ''));
  const at = text.lastIndexOf('<rpg_update>');
  assert.ok(at > 0, 'the request carries a worked example');
  assert.ok(text.length - at < 640, 'within the last 640 chars, where an instruction is read — got ' + (text.length - at));
  assert.match(text.slice(at), /If it settled nothing, write no block\.\s*$/, 'the note closes the request');
  assert.ok(text.indexOf('You cut it down and keep walking') < at, 'and it lands after the transcript, not before it');
  /* inside the tail the order is the whole point: this repo learned that the last thing read
     is the thing obeyed, so the app's example goes after the card's own wording of the ask.
     Shuffled to the front it is still "near the end of the request" and a distance check lets
     it pass — which is exactly how this break first survived the mutation run. */
  var cardAt = text.indexOf('ends with the block the sheet asks for');
  assert.ok(cardAt > -1, 'the card note really is in this request, or the next check is vacuous');
  assert.ok(cardAt < at, 'after the card note, not before it');
  assert.ok(at < text.length - 1, 'and nothing but its own explanation follows');
  assert.match(text.slice(at), /^<rpg_update>[\s\S]*?write no block\.$/, 'the note ends the request');
  assert.strictEqual((text.match(/<rpg_update>/g) || []).length, 2, 'the card spec plus the example, nothing else');
  /* v1.48.20's half of the job still holds underneath the new sentence */
  assert.strictEqual((text.match(/XP: 15/g) || []).length, 0, 'the stale window is still elided');
  assert.match(text, /Level: 5/, 'the live window is still the one it sees');
  /* and the empty-transcript excuse is answered in words, not implied */
  assert.match(text, /a block is taken out of a reply once it has been read/, 'it says why the transcript is empty');
});

test('a card that never mentions the ledger still gets the example; off states get none', () => {
  const silent = Object.assign({}, CHAR, { postHistory: '', postHistoryPlacement: 'tail' });
  assert.ok(req(API.buildChat(silent, session(FROZEN), HIST, OPT, '', '')).includes('<rpg_update>'),
    'the app supplies it even when the card says nothing');
  /* the probe is the example's own sentence, not the tag: with offers switched off the sheet
     still explains the format, and that is v1.48.14 behaviour this fix must not disturb. */
  const MARK = 'A scored turn of this conversation ends like this';
  [['suggestions off', Object.assign({}, FROZEN, { suggestionsEnabled: false })],
   ['tracking off', Object.assign({}, FROZEN, { enabled: false })]].forEach(([name, st]) => {
    const t = req(API.buildChat(CHAR, session(st), HIST, OPT, '', ''));
    assert.strictEqual(t.includes(MARK), false, name + ': writes no example');
  });
  const off = Object.assign({}, CHAR, { postHistoryPlacement: 'off' });
  assert.strictEqual(req(API.buildChat(off, session(FROZEN), HIST, OPT, '', '')).includes('ends with the block the sheet asks for'), false,
    "placement 'off' means off — which is also the proof this fixture's placement key is the field the app reads, " +
    'the mistake v1.48.21 found in rpg-status-test.js, where a wrong key made a tail/sheet check compare a sheet with itself');
  const both = req(API.buildChat(CHAR, session(FROZEN), HIST, OPT, '', ''));
  assert.ok(both.includes(MARK), 'and with offers on it is there — the switch is what differs');
});

test('both shapes carry it, and the app keeps the last word', () => {
  [CHAR, Object.assign({}, CHAR, { postHistoryPlacement: 'sheet' })].forEach((c) => {
    const t = req(API.buildChat(c, session(FROZEN), HIST, OPT, '', ''));
    assert.ok(t.includes('<rpg_update>'), 'tail and sheet alike (' + c.postHistoryPlacement + ')');
  });
  const pt = API.buildPrompt(CHAR, session(FROZEN), HIST, OPT, '', 1500, '');
  assert.ok(pt.indexOf('ends with the block the sheet asks for') < pt.lastIndexOf('<rpg_update>'),
    'and after the card note in the prompt shape too');
  const p = API.buildPrompt(CHAR, session(FROZEN), HIST, OPT, '', 1500, '');
  assert.ok(p.includes('<rpg_update>'), 'the prompt shape gets it too');
  assert.ok(p.length - p.lastIndexOf('<rpg_update>') < 640,
    'and sits near the end there as well, before the closing cue — got ' + (p.length - p.lastIndexOf('<rpg_update>')));
  const locked = API.buildChat(CHAR, session(FROZEN), HIST, Object.assign({}, OPT, { styleLock: true }), '', '');
  assert.ok(req(locked).includes('A scored turn of this conversation ends like this'), 'style lock on, example still in');
  assert.ok(p.trimEnd().endsWith('Blu:'), 'and never at the cost of the continuation — got ' + JSON.stringify(p.slice(-24)));
});

test('the spec and the example are one string, so they cannot drift', () => {
  const src = fs.readFileSync(path.join(root, 'horde-studio-mobile/js/api.js'), 'utf8');
  const stray = (src.match(/<rpg_update>\\?{"reason"/g) || []);
  assert.deepStrictEqual(stray, [], 'no second hand-written copy of the block survives in api.js: ' + JSON.stringify(stray));
  assert.match(src, /var RPG_EXAMPLE_BLOCK = '\{"reason":"' \+ RPG_EXAMPLE_REASON \+/, 'one constant defines it');
  assert.match(src, /tags are the block: <rpg_update>' \+ RPG_EXAMPLE_BLOCK \+ '<\/rpg_update>/, 'the spec uses it');
  assert.match(src, /'<rpg_update>' \+ RPG_EXAMPLE_BLOCK \+ '<\/rpg_update>\\n'/, 'the example uses it');
  const t = req(API.buildChat(CHAR, session(FROZEN), HIST, OPT, '', ''));
  const blocks = (t.match(/<rpg_update>[\s\S]*?<\/rpg_update>/g) || [])
    .map((x) => x.replace(/^<rpg_update>/, '').replace(/<\/rpg_update>$/, ''));
  assert.strictEqual(blocks.length, 2);
  assert.strictEqual(blocks[0], blocks[1], 'byte-identical in the request the model reads');
});

test('an echo of the template is not an award; a named deed still is', () => {
  const copy = 'The scene closes.\n\n<rpg_update>{"reason":"brief reason","changes":[{"field":"xp","op":"add","value":10}]}</rpg_update>';
  assert.strictEqual(API.parseRpgUpdate(copy), null, 'the example handed back verbatim proposes nothing');
  const nearMiss = 'The scene closes.\n\n<rpg_update>{"reason":"No brief reason to wait","changes":[{"field":"xp","op":"add","value":10}]}</rpg_update>';
  const nm = API.parseRpgUpdate(nearMiss);
  assert.ok(nm && nm.changes[0].value === 10, 'a real reason containing those words still awards');
  assert.strictEqual(API.rpgReasonIsTemplate('  BRIEF   reason\n'), true, 'folded before comparing');
  assert.strictEqual(API.rpgReasonIsTemplate('No brief reason to wait'), false);
  const real = 'The scene closes.\n\n<rpg_update>{"reason":"Killed the spider and took the black key","changes":[{"field":"xp","op":"add","value":12}]}</rpg_update>';
  const got = API.parseRpgUpdate(real);
  assert.strictEqual(got.reason, 'Killed the spider and took the black key');
  assert.strictEqual(got.changes[0].value, 12);
  assert.ok(!API.stripRpgUpdate(real).includes('rpg_update'),
    'it is still stripped before storing — which is why an example is needed in the request');
});

test('the example never reaches the prose the player reads', () => {
  const msgs = API.buildChat(CHAR, session(FROZEN), HIST, OPT, '', '');
  const spoken = msgs.filter((m) => m.role === 'user' || m.role === 'assistant').map((m) => m.content).join('\n');
  assert.ok(!spoken.includes('rpg_update'), 'it rides in the system tail, not in a turn');
  assert.ok(!spoken.includes('never copy the 10'), 'and the note about it is not fed back as story text');
});
