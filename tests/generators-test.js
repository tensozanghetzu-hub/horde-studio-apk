#!/usr/bin/env node
/* v1.50.0 — card generators and per-chat variables.
 *
 * AICC cards can carry `[Create Name]` randomizers and `[[set: ...]]` lines.
 * A SillyTavern export drops the generator definitions and leaves only the
 * markers. This suite checks:
 *
 *   - without definitions: the marker is hidden, set lines still run, and
 *     `{{getvar::...}}` resolves in the prompt
 *   - with definitions: weighted options, ranges, pinned fields, counts,
 *     `as=` variables and hidden `[h]` results
 *   - a missing generator falls back cleanly
 *   - AICC-format cards import their fields and `data.generators`
 *   - the chat view hides markers and hidden blocks
 *   - the model may call only a `modelTriggerable` generator
 *
 *   node tests/generators-test.js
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
function eq(name, got, want) {
  ok(name, JSON.stringify(got) === JSON.stringify(want), JSON.stringify(got) + ' != ' + JSON.stringify(want));
}

var uidN = 0;
var threadEl = { innerHTML: '', children: [], scrollTop: 0, scrollHeight: 0, clientHeight: 0,
  querySelector: function () { return null; }, querySelectorAll: function () { return []; } };
function el() {
  return { innerHTML: '', outerHTML: '', className: '', hidden: false, children: [], parentNode: null,
    firstElementChild: null,
    appendChild: function (c) { this.children.push(c); return c; },
    addEventListener: function () {}, querySelector: function () { return null; },
    querySelectorAll: function () { return []; }, getAttribute: function () { return null; },
    closest: function () { return null; }, classList: { add: function () {}, remove: function () {}, toggle: function () {} } };
}
var sb = {
  console: console, JSON: JSON, Math: Math, Date: Date, Promise: Promise, Object: Object,
  Array: Array, String: String, Number: Number, Boolean: Boolean, RegExp: RegExp, Error: Error,
  setTimeout: setTimeout, clearTimeout: clearTimeout, setInterval: setInterval, clearInterval: clearInterval,
  isNaN: isNaN, parseFloat: parseFloat, parseInt: parseInt, isFinite: isFinite,
  TextEncoder: TextEncoder, TextDecoder: TextDecoder,
  localStorage: { getItem: function () { return null; }, setItem: function () {}, removeItem: function () {} },
  location: { hostname: 'localhost', origin: 'http://localhost', href: 'http://localhost/' },
  navigator: { userAgent: 'node' },
  fetch: function () { return Promise.reject(new Error('offline')); },
  IDB: { getAll: function () { return Promise.resolve([]); }, put: function () { return Promise.resolve(); }, del: function () { return Promise.resolve(); } },
  UI: {
    uid: function (p) { return p + (++uidN); },
    esc: function (v) { return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); },
    icon: function (n) { return '<svg data-icon="' + n + '"></svg>'; },
    toast: function () {}, download: function () {}, md: function (v) { return String(v || ''); },
    sheet: function () { return Promise.resolve(null); }, confirm: function () { return Promise.resolve(true); },
    input: function () { return Promise.resolve(null); }
  },
  Views: { normalizeDataUrl: function (v) { return Promise.resolve(v); }, normalizeCardImages: function (v) { return Promise.resolve(v); } },
  VH: { defaults: function () { return {}; } },
  document: {
    createElement: el,
    querySelector: function (s) { return s === '#thread' ? threadEl : null; },
    querySelectorAll: function () { return []; }, addEventListener: function () {}
  }
};
sb.window = sb; sb.global = sb;
vm.runInNewContext(fs.readFileSync(path.join(JS, 'generators.js'), 'utf8'), sb, { filename: 'generators.js' });
vm.runInNewContext(fs.readFileSync(path.join(JS, 'api.js'), 'utf8'), sb, { filename: 'api.js' });
vm.runInNewContext(fs.readFileSync(path.join(JS, 'store.js'), 'utf8'), sb, { filename: 'store.js' });
vm.runInNewContext(fs.readFileSync(path.join(JS, 'views.js'), 'utf8'), sb, { filename: 'views.js' });
var G = sb.Generators, API = sb.API, Store = sb.Store, Views = sb.Views;
var settings = { userName: 'Quinn', userPersona: '', systemPrompt: 'Base prompt.', activePersona: '',
  maxTokens: 300, temperature: 0.8, contextMessages: 40, historyTokens: 6000 };
sb.Store.settings = settings;

function seqRng(arr) {
  var i = 0;
  return function () { return arr[Math.min(i++, arr.length - 1)]; };
}

console.log('\nwithout generator definitions: markers and variables');
var bare = { id: 'c1', name: 'Narrator', avatar: '', generators: [] };
var gr = G.expandGreeting('[[set: seen = true]]\n[[set: list += one]]\n[Create Missing Thing]\nThe road is quiet.', bare);
eq('the greeting keeps its prose', gr.text, 'The road is quiet.');
eq('set lines are kept as chat variables', gr.vars, { seen: 'true', list: 'one' });
var add = G.applySets('[[set: n = 2]] [[set: n += 3]] [[set: list += one, n -= 1]]', {});
eq('+=- adds numbers and keeps a list without duplicates', add.vars, { n: '4', list: 'one' });
var dup = G.applySets('[[set: list += one]] [[set: list += ONE]]', { list: 'one' });
eq('list append ignores a duplicate in any case', dup.vars.list, 'one');

var session = { id: 's1', vars: { trace: 'old', 'trace.Trace': 'hidden value' } };
eq('getvar reads a plain variable', API.macros('A {{getvar::trace}} B', bare, settings, session), 'A old B');
eq('getvar reads a generator field', API.macros('A {{getvar::trace.Trace}} B', bare, settings, session), 'A hidden value B');
eq('getvar reads missing as empty', API.macros('A{{getvar::nope}}B', bare, settings, session), 'AB');
eq('getvar is no longer listed as an unknown macro', API.unresolvedMacros('{{getvar::trace.Trace}}', bare, settings), []);

console.log('\nrolls: weighted options, ranges, pinned fields and templates');
var defs = G.normalize([{
  name: 'Arrival Trace', template: '[h]{Cause}[/h]', modelTriggerable: false,
  fields: [{ name: 'Cause', kind: 'options', options: [
    { value: 'storm', weight: 1 }, { value: 'gate', weight: 0 }, { value: 'signal', weight: 1 }
  ] }]
}, {
  name: 'World Seed', template: '', modelTriggerable: true,
  fields: [{ name: 'Where', kind: 'options', options: [{ value: 'coast', weight: 1 }] },
           { name: 'Height', kind: 'range', min: 4, max: 8, step: 2, unit: 'm' }]
}]);
eq('normalize keeps two generators', defs.length, 2);
eq('a zero-weight option is dropped', defs[0].fields[0].options.length, 2);
var ch = { id: 'c2', name: 'Narrator', avatar: '', generators: defs };
var r = G.roll(defs[0], { rng: function () { return 0; } });
eq('weighted pick takes the first live option', r.text, '[h]storm[/h]');
eq('weight 0 option can never win at the high edge', G.roll(defs[0], { rng: function () { return 0.999 } }).text, '[h]signal[/h]');
var range = G.roll(defs[1], { rng: function () { return 0.99; } });
ok('a range rolls on its step and keeps the unit', /Height: (4|6|8)m/.test(range.text), range.text);
eq('blank template on one field prints the bare value', G.roll({ fields: defs[1].fields.slice(0, 1), template: '' }, { rng: function () { return 0; } }).text, 'coast');
eq('pinned value overrides the roll', G.roll(defs[0], { pinned: { Cause: 'signal' }, rng: function () { return 0; } }).text, '[h]signal[/h]');

var eg = G.expandGreeting('[[set: world = coast]]\n[Create Arrival Trace as=trace]\nA bell rang.', ch, { rng: function () { return 0; } });
eq('the tag is replaced by the roll', eg.text, '[h]storm[/h]\nA bell rang.');
eq('as= stores the whole roll and each field', eg.vars['trace'], '[h]storm[/h]');
eq('as= stores the field value for getvar', eg.vars['trace.Cause'], 'storm');
eq('the display hides a hidden block and command lines', G.forDisplay(eg.text), 'A bell rang.');
eq('the prompt keeps hidden content and loses its tags', G.forPrompt(eg.text), 'storm\nA bell rang.');

var counted = G.expandGreeting('[Create Arrival Trace x2 as=guards]', ch, { rng: function () { return 0; } });
eq('x2 rolls twice', counted.text, '[h]storm[/h]\n\n[h]storm[/h]');
eq('x2 saves count and numbered fields', [counted.vars['guards.count'], counted.vars['guards.2.Cause']], ['2', 'storm']);
var hidden = G.rollTag('Arrival Trace quiet as=trace', ch, { rng: function () { return 0; } });
eq('quiet saves the roll without printing it', hidden.text, '');
eq('quiet still stores the variable', hidden.vars['trace.Cause'], 'storm');

console.log('\nmodel-triggered rolls');
var replyIn = 'A gate hums. [Create World Seed] [Create Arrival Trace]';
var rep = G.expandReply(replyIn, ch, { rng: seqRng([0, 0, 0, 0]) });
ok('a modelTriggerable generator is rolled in the reply', /Where: coast/.test(rep.text) && rep.changed, rep.text);
ok('a non-triggerable tag is left alone for the display to hide', rep.text.indexOf('[Create Arrival Trace]') !== -1, rep.text);
ok('the display hides even an unexpanded tag', G.forDisplay(rep.text).indexOf('[Create') === -1, G.forDisplay(rep.text));
eq('a reply without tags is untouched', G.expandReply('Plain prose.', ch).changed, false);

console.log('\nAICC-format card import');
var aicc = { spec: 'aicc_card', spec_version: '1.0',
  data: {
    name: 'AICC Test',
    general_description: 'A quiet valley.',
    appearance: 'Green hills.',
    personality: { core: 'Calm.', behavior_rules: ['Never lies.'], speech_style: { tone: 'dry' } },
    background_history: 'Old roads.',
    world_setting_context: 'A valley at dusk.',
    dialogue: { greetings: ['Hello there.', 'Another opening.'], dialogue_examples: ['{{user}}: Hi\n{{char}}: Hello.'] },
    prompts: { system_prompt: 'Stay calm.', post_history_instructions: 'Trace: {{getvar::trace.Cause}}' },
    world: { worldbook_entries: [{ keys: ['valley'], content: 'A deep valley.', enabled: true, constant: false }] },
    metadata: { tags: ['test'] },
    generators: [{ name: 'Arrival Trace', template: '[h]{Cause}[/h]', fields: [
      { name: 'Cause', kind: 'options', options: [{ value: 'storm', weight: 1 }] }] }]
  }
};
var ac = Store.cardToCharacter(aicc);
eq('name reads from AICC data', ac.name, 'AICC Test');
eq('main greeting and alternate import', [ac.greeting, ac.alternateGreetings], ['Hello there.', ['Another opening.']]);
ok('the persona keeps the labeled parts', /A quiet valley\./.test(ac.persona) && /Behavior rules:/.test(ac.persona), ac.persona);
eq('scenario comes from world_setting_context', ac.scenario, 'A valley at dusk.');
eq('system prompt and post-history import', [ac.cardSystemPrompt, ac.postHistory], ['Stay calm.', 'Trace: {{getvar::trace.Cause}}']);
eq('lorebook entries import', ac.lorebook.length, 1);
eq('generator definitions import', ac.generators.length, 1);
eq('the generator keeps its template', ac.generators[0].template, '[h]{Cause}[/h]');
var v3 = { spec: 'chara_card_v3', spec_version: '3.0', data: { name: 'V3', description: 'x', first_mes: 'hi',
  extensions: { generators: [{ name: 'One', fields: [{ name: 'A', options: [{ value: 'a', weight: 1 }] }] }] } } };
eq('a V3 card with extension generators also imports them', Store.cardToCharacter(v3).generators.length, 1);

console.log('\nchat view hides markers and hidden blocks');
threadEl.innerHTML = '';
Views.thread(ch, { id: 's2', vars: {} }, [
  { id: 'm1', role: 'assistant', text: '[[set: x = 1]]\n[Create Arrival Trace]\nVisible line.\n[h]Secret cause[/h]' }
], null, true);
ok('visible prose is rendered', threadEl.innerHTML.indexOf('Visible line.') !== -1, threadEl.innerHTML);
ok('the set line, create tag and hidden cause are not rendered', threadEl.innerHTML.indexOf('Secret cause') === -1 &&
  threadEl.innerHTML.indexOf('[Create') === -1 && threadEl.innerHTML.indexOf('[[set:') === -1, threadEl.innerHTML);

console.log('\nprompt carries the hidden result and resolves variables');
var pchar = { id: 'c3', name: 'Narrator', persona: '', scenario: '', examples: '', postHistory: 'Trace: {{getvar::trace.Cause}}',
  lorebook: [], directives: {}, tags: [], systemPrompt: '', cardSystemPrompt: '', systemPromptSource: '',
  postHistoryPlacement: 'sheet', descText: '', persText: '', scenarioList: [], stateTracking: false };
var psession = { id: 's3', vars: { 'trace.Cause': 'storm' }, chatLorebook: [], sceneCast: [], scenePresent: [] };
var hist = [{ id: 'm1', role: 'assistant', text: '[h]storm[/h]\nA bell rang.', createdAt: 1 }];
var built = API.buildChat(pchar, psession, hist, settings, null, null);
var system = built[0].content;
var assistantLine = built.filter(function (m) { return m.role === 'assistant'; })[0];
ok('getvar in post-history resolves to the rolled value', system.indexOf('Trace: storm') !== -1, system);
ok('the hidden result reaches the model without its tags', assistantLine && assistantLine.content.indexOf('storm') !== -1 &&
  assistantLine.content.indexOf('[h]') === -1, JSON.stringify(assistantLine));

console.log('\n' + (fail ? 'FAILED ' + fail + ' of ' + (pass + fail) : 'All ' + pass + ' checks passed.'));
process.exit(fail ? 1 : 0);
