#!/usr/bin/env node
/* RPG progression: the sheet, the review, and the rules that bind them.
 *
 * v1.48.7 moved the arithmetic out of the model's hands and into the app, which
 * means the promise is now made in three places at once — the sheet a player
 * types into, the prompt the model reads, and the write path that applies an
 * approved change. A test of the maths alone (rpg-status-test.js) cannot see a
 * sheet that derives nothing because it forgot to send a field, or a review that
 * shows one number while storing another. So this file drives the real
 * `App.rpgStatusSheet`, `App.reviewRpgStatusProposal` and `App.sessionMenu`
 * against a fake IDB/UI with the REAL engine, and asserts both what the player
 * is shown and what lands in the store.
 *
 *   node tests/rpg-progression-test.js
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

/* The app's chains run putSession, then Promise.all, then the re-render — a
   handful of microtasks deep. Everything here is an already-resolved promise, so
   ten ticks drains it; a sheet the app has not finished with is a sheet whose
   assertions would read nothing at all. */
function tickAll(n) {
  var p = Promise.resolve();
  for (var i = 0; i < (n || 10); i++) p = p.then(function () {});
  return p;
}

/* A sheet is a pile of inputs, so the fake DOM is a map of id -> value, and an
   id nobody gave a value for reads as an empty one. Whether a field EXISTS is a
   question about the HTML, which the assertions ask directly — a null here would
   only make the app's own onMount throw inside a promise chain and look like a
   sheet that never resolved. */
function fakeBody(values, nodes) {
  values = values || {};
  nodes = nodes || {};
  var cache = {};
  function make(id) {
    if (cache[id]) return cache[id];
    var v = values[id];
    var node;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      node = {
        checked: ('checked' in v) ? v.checked : true,
        value: ('value' in v) ? v.value : '',
        textContent: ('textContent' in v) ? v.textContent : '',
        innerHTML: '', onclick: null,
        getAttribute: function (n) { return v[n] === undefined ? null : String(v[n]); },
        querySelectorAll: function () { return []; },
        querySelector: function () { return null; },
        classList: {
          contains: function () { return !!v.on; },
          toggle: function (cls, on) { v.on = (on === undefined) ? !v.on : !!on; }
        }
      };
    } else {
      node = {
        value: v === undefined ? '' : v,
        textContent: String(v === undefined ? '' : v),
        innerHTML: '', onclick: null, checked: undefined,
        querySelectorAll: function () { return []; },
        querySelector: function () { return null; },
        classList: { contains: function () { return false; }, toggle: function () {} }
      };
    }
    cache[id] = node;
    return node;
  }
  return {
    querySelectorAll: function (sel) { return nodes[sel] || []; },
    querySelector: function (sel) {
      if (Object.prototype.hasOwnProperty.call(nodes, sel)) return nodes[sel];
      var id = String(sel).replace(/^#/, '');
      return make(id);
    }
  };
}

/* A named node for a sheet the test has to tap: a step button, a checkbox, or
   an element with children whose handlers the app sets in onMount. */
function node(extra) {
  return Object.assign({
    value: '', textContent: '', innerHTML: '', checked: undefined, onclick: null, attrs: {}, children: [],
    getAttribute: function (k) { return this.attrs[k] === undefined ? null : String(this.attrs[k]); },
    setAttribute: function (k, v) { this.attrs[k] = String(v); },
    querySelectorAll: function () { return this.children; },
    querySelector: function () { return null; },
    classList: { contains: function () { return false; }, toggle: function () {} }
  }, extra || {});
}

function world(opts) {
  opts = opts || {};
  var session = Object.assign({
    id: 's1', charId: 'c1', title: 'Trial of the Ledger', messageCount: 12,
    rpgStatus: opts.status || null
  }, opts.session || {});
  var message = Object.assign({
    id: 'm1', sessionId: 's1', role: 'assistant', text: 'The forge cools.', createdAt: 2,
    rpgStatusProposal: opts.proposal || null
  }, opts.message || {});
  var seen = { sheets: [], toasts: [], put: [], msgUpdate: [], closed: [] };
  var sb = {
    console: console, JSON: JSON, Promise: Promise, Object: Object, Array: Array,
    String: String, Number: Number, Math: Math, Date: Date, RegExp: RegExp, Error: Error,
    isNaN: isNaN, parseInt: parseInt, parseFloat: parseFloat, isFinite: isFinite,
    setTimeout: function (fn) { return fn && fn(); }, clearTimeout: function () {},
    setInterval: function () { return 0; }, clearInterval: function () {},
    /* The engine is the real one: this file asks whether the UI puts the right
       questions to it, and a stubbed API would prove nothing about that. */
    Store: {
      settings: { userName: 'Sam', provider: 'horde', hordeKey: '0000000000' },
      /* The counter and transcript claims are tests/session-counter-test.js's to
         keep; this fake Store exists so the sheet has somewhere to write. */
      putSession: function (s) { seen.put.push(JSON.parse(JSON.stringify(s))); return Promise.resolve(s); },
      updateMessage: function (m) { seen.msgUpdate.push(m); return Promise.resolve(m); },
      getMessages: function () { return Promise.resolve([message]); },
      characters: [], personas: [], init: function () { return Promise.resolve(); },
      refreshCharacters: function () { return Promise.resolve([]); }
    },
    IDB: {
      get: function (store, key) {
        if (store === 'sessions' && key === session.id) return Promise.resolve(session);
        if (store === 'messages' && key === message.id) return Promise.resolve(message);
        return Promise.resolve(null);
      },
      getAll: function () { return Promise.resolve([]); },
      getAllByIndex: function () { return Promise.resolve([message]); }
    },
    Views: { thread: function () {}, appendMessage: function () { return {}; }, stickToBottom: function () {} },
    UI: {
      /* The real sheet holds its resolve open until an action is pressed, so the
         fake has to as well: closing it early is how a test ends up asserting on
         a sheet the app had already dismissed. */
      sheet: function (o) {
        var entry = { opts: o, resolve: null, body: null, done: false };
        seen.sheets.push(entry);
        var resFn = null;
        var p = new Promise(function (res) { resFn = res; });
        entry.resolve = function (v) {
          if (entry.done) return;
          entry.done = true;
          resFn(v);
        };
        entry.body = fakeBody(opts.values || {}, opts.nodes || {});
        if (typeof o.onMount === 'function') o.onMount(entry.body, entry.resolve);
        return p;
      },
      closeSheet: function (v) { seen.closed.push(v); },
      toast: function (t) { seen.toasts.push(t); },
      esc: function (s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); },
      icon: function () { return ''; },
      confirm: opts.confirm || function () { return Promise.resolve(true); }
    },
    document: { querySelector: function () { return null; }, querySelectorAll: function () { return []; }, addEventListener: function () {}, getElementById: function () { return null; } }
  };
  sb.window = sb;
  vm.runInNewContext(fs.readFileSync(path.join(JS, 'api.js'), 'utf8'), sb, { filename: 'api.js' });
  vm.runInNewContext(fs.readFileSync(path.join(JS, 'app.js'), 'utf8'), sb, { filename: 'app.js' });
  sb.App.state = { char: { id: 'c1', name: 'Sera' }, session: session, messages: [message], busy: false };
  return { App: sb.App, API: sb.API, session: session, message: message, seen: seen, sb: sb };
}

function textOf(html) { return String(html).replace(/<[^>]*>/g, ' '); }
function find(re, s) { var m = String(s).match(re); return m ? m[0] : '<<not found>>'; }

/* Press an action the way UI.sheet does: run its onClick against the fake inputs,
   then hand the value back to the sheet's own chain. */
function press(w, sheetIndex, label, values) {
  var entry = w.seen.sheets[sheetIndex];
  if (!entry) { ok('the sheet at ' + sheetIndex + ' opened', false); return tickAll(); }
  var act = (entry.opts.actions || []).filter(function (a) { return a.label === label; })[0];
  if (!act) {
    ok('the sheet offers "' + label + '"', false, (entry.opts.actions || []).map(function (a) { return a.label; }).join(', '));
    return tickAll();
  }
  var v = act.onClick ? act.onClick(fakeBody(values || {})) : act.value;
  if (act.close !== false) entry.resolve(v);
  return tickAll(14);
}

var MANUAL = { enabled: true, level: '1', xp: 0, xpToNext: 100, rule: 'manual', attributes: {}, skills: [], inventory: [], notes: [], declined: [], suggestionsEnabled: true };

function sheetSection() {
  console.log('\nthe sheet: a curve is chosen, and the level follows it');
  var w1 = world({ status: MANUAL });
  w1.App.rpgStatusSheet('s1');
  return tickAll().then(function () {
    var sheet = w1.seen.sheets[0];
    ok('the sheet opened', !!sheet);
    var raw = sheet.opts.body, body = textOf(raw);
    ok('the sheet offers a level curve field', /id="rpg-rule"/.test(raw));
    ok('a manual sheet leaves the level editable', !/id="rpg-level"[^>]*readonly/.test(raw), find(/id="rpg-level"[^>]*/, raw));
    ok('a manual sheet still offers the typed target', /id="rpg-next"/.test(raw));
    ok('it says the AI cannot set these numbers', /the model cannot set them/.test(body));
    ok('no refusals are claimed when there are none', !/Not offered again/.test(body));
    return press(w1, 0, 'Save status', {
      'rpg-level': '7', 'rpg-xp': '0', 'rpg-rule': '100 x1.5',
      'rpg-attributes': '', 'rpg-skills': '', 'rpg-inventory': '', 'rpg-notes': '', 'rpg-suggestions': { on: true }
    });
  }).then(function () {
    var saved = w1.seen.put[0] && w1.seen.put[0].rpgStatus;
    ok('typing a curve re-derives the level from the XP, not from the box', saved && String(saved.level) === '1', 'level ' + (saved && saved.level));
    ok('the target becomes the curve\'s, not the typed one', saved && saved.xpToNext === 100, 'target ' + (saved && saved.xpToNext));
    ok('the curve is stored, not only displayed', saved && saved.rule && saved.rule.curve === 'geometric');
    var w2 = world({ status: saved });
    w2.App.rpgStatusSheet('s1');
    return tickAll().then(function () {
      var raw2 = w2.seen.sheets[0].opts.body, body2 = textOf(raw2);
      ok('the reopened sheet prints the rule in the grammar it reads back', /id="rpg-rule" type="text" maxlength="80" value="100 x1\.5"/.test(raw2), find(/id="rpg-rule"[^>]*/, raw2));
      ok('and says in plain words what it means', /100 XP per level, each one ×1\.5 the last/.test(body2), find(/level \d+ ·[^(]*/, body2));
      ok('under a curve the level box is read-only', /id="rpg-level" type="text" maxlength="40" value="1" readonly/.test(raw2), find(/id="rpg-level"[^>]*/, raw2));
      ok('under a curve the target is shown, not typed', /more XP \(at 100 total\)" readonly/.test(raw2), find(/Next level[^S]{0,60}/, body2));
      ok('and there is no editable target field left to fight with', !/id="rpg-next"/.test(raw2));
      return press(w2, 0, 'Save status', {
        'rpg-level': '1', 'rpg-xp': '325', 'rpg-rule': '100 x1.5',
        'rpg-attributes': 'Strength: 9', 'rpg-skills': '', 'rpg-inventory': '', 'rpg-notes': '', 'rpg-suggestions': { on: true }
      });
    }).then(function () {
      var s2 = w2.seen.put[0] && w2.seen.put[0].rpgStatus;
      ok('XP typed by the player walks the curve on its own', s2 && String(s2.level) === '3' && s2.xpToNext === 475,
        s2 && ('level ' + s2.level + ' next ' + s2.xpToNext));
      ok('attributes still save', s2 && s2.attributes.Strength === '9');
    });
  });
}

function reviewSection() {
  console.log('\nthe review: the numbers shown are the numbers stored');
  var w3 = world({
    status: { enabled: true, level: '3', xp: 375, xpToNext: 475, rule: { curve: 'geometric', step: 100, base: 100, growth: 1.5, steps: [], max: 0 }, attributes: {}, skills: [], inventory: [], notes: [], declined: [{ label: '+10 XP', at: 4 }], suggestionsEnabled: true },
    proposal: { state: 'pending', reason: 'The forge work pays off.', changes: [{ field: 'xp', op: 'add', value: 500 }] }
  });
  w3.App.reviewRpgStatusProposal(w3.message);
  return tickAll().then(function () {
    var raw = w3.seen.sheets[0].opts.body, body = textOf(raw);
    ok('the review shows the proposed change, with a tick and a box to edit its value',
      /Add XP/.test(body) && /id="rpg-pick-0"[^>]*checked/.test(raw) && /id="rpg-val-0"[^>]*value="500"/.test(raw),
      find(/id="rpg-val-0"[^>]*/, raw));
    ok('and the before → after line under the row', /\(375 → 600 XP\)/.test(body), find(/375[^)]*XP\)/, body));
    ok('it says where the rules come from', /your curve \(100 XP per level, each one ×1\.5 the last, at most 225 XP per turn\)/.test(body), find(/curve \([^)]*\)/, body));
    ok('so the cap shown is the step at the level you are on, not at level 1', /at most 225 XP per turn/.test(body));
    ok('it shows what the cap will hold back before it happens',
      /ledger will not take from this update/.test(body) && /over the cap of 225/.test(body) && /held in the bank/.test(body) &&
      /XP held back for later turns/.test(body), find(/ledger will not take from this update[\s\S]{0,180}/, body));
    ok('it shows the ledger after Apply', /Your ledger after Apply: level 4 · 600 XP · 213 to the next one/.test(body), find(/Your ledger after Apply[\s\S]{0,110}/, body));
    ok('a past dismissal is on the sheet being decided', /Dismissed here are not offered again: \+10 XP/.test(body));
    return press(w3, 0, 'Apply changes', {});
  }).then(function () {
    var after = w3.seen.put[0] && w3.seen.put[0].rpgStatus;
    ok('Apply pays the cap, not the ask', after && after.xp === 600, after && ('xp ' + after.xp));
    ok('and the curve says what that is worth', after && String(after.level) === '4' && after.xpToNext === 813,
      after && ('level ' + after.level + ' next ' + after.xpToNext));
    var msg = w3.seen.msgUpdate[0];
    ok('the message records what was refused', msg && msg.rpgStatusProposal.state === 'applied' &&
      /cap of 225/.test((msg.rpgStatusProposal.dropped || []).join(' ')), JSON.stringify(msg && msg.rpgStatusProposal));
    /* v1.48.8: the award belongs to the reply, so it is written on the reply —
       and it is the number that was applied, not the number that was asked for. */
    ok('the award is logged on the reply that earned it', msg && msg.rpgAward && msg.rpgAward.xp === 225 && msg.rpgAward.from === 375,
      JSON.stringify(msg && msg.rpgAward));
    ok('the log line names the reason the model gave', msg && /forge work pays off/.test(msg.rpgAward.reason || ''),
      msg && msg.rpgAward.reason);
    ok('the review says the award is logged there', /logged on the reply that earned it/.test(textOf(w3.seen.sheets[0].opts.body)));
    ok('the toast says it out loud', w3.seen.toasts.some(function (t) { return /cap of 225/.test(String(t)); }),
      w3.seen.toasts.join(' | '));
  });
}

function refusalSection() {
  console.log('\nthe refusal: dismissed once, not offered again');
  var w4 = world({
    status: MANUAL,
    proposal: { state: 'pending', reason: 'A tidy hour of practice.', changes: [{ field: 'xp', op: 'add', value: 10 }] }
  });
  w4.App.reviewRpgStatusProposal(w4.message);
  return tickAll().then(function () { return press(w4, 0, 'Dismiss', {}); }).then(function () {
    var st = w4.seen.put[0] && w4.seen.put[0].rpgStatus;
    ok('a dismissal applies nothing', st && st.xp === 0, st && ('xp ' + st.xp));
    ok('a dismissal is remembered', st && st.declined.length === 1 && st.declined[0].label === '+10 XP', JSON.stringify(st && st.declined));
    ok('remembered with the turn it happened on', st && st.declined[0].at === 12, st && ('at ' + st.declined[0].at));
    var prompt = w4.API.rpgStatusPrompt({ rpgStatus: st });
    ok('and it reaches the next prompt', /REFUSED BY THE PLAYER/.test(prompt) && /\+10 XP/.test(prompt), prompt.slice(0, 200));
    /* v1.48.33: the label is an AMOUNT, and a round-30 export showed what that costs —
       the player refused +30/+15/+20 for walking and the model answered with +25 twice.
       The deed now travels with the refusal, so a number is not a licence. */
    ok('the refusal reaches the model with the DEED it refused',
      /\+10 XP for A tidy hour of practice\./.test(prompt), prompt.slice(prompt.indexOf('REFUSED'), 220));
    ok('and it says that re-pricing the same deed is the same offer',
      /re-pricing it at another number, or carrying it inside a larger row, is the same offer/.test(prompt));
    /* Two deeds, one amount: these must NOT fold, or a dismissed traversal erases a
       dismissed slay (or the reverse) and the model reads the wrong thing as refused. */
    var w4b = world({
      status: Object.assign({}, MANUAL, { declined: [{ label: '+30 XP', reason: 'Slaying the red orc', at: 20 }] }),
      proposal: { state: 'pending', reason: 'Crossing the rubble-strewn floor to the chamber', changes: [{ field: 'xp', op: 'add', value: 30 }] }
    });
    w4b.App.reviewRpgStatusProposal(w4b.message);
    return tickAll().then(function () { return press(w4b, 0, 'Dismiss', {}); }).then(function () {
      var two = w4b.seen.put[0] && w4b.seen.put[0].rpgStatus;
      ok('a refused traversal does not displace a refused kill of the same price',
        two && two.declined.length === 2 && two.declined.some(function (d) { return d.reason === 'Slaying the red orc'; }) &&
        two.declined.some(function (d) { return /rubble/.test(d.reason || ''); }), JSON.stringify(two && two.declined));
      var p2 = w4b.API.rpgStatusPrompt({ rpgStatus: two });
      ok('both deeds are legible in the next prompt',
        /\+30 XP for Slaying the red orc/.test(p2) && /\+30 XP for Crossing the rubble/.test(p2),
        p2.slice(p2.indexOf('REFUSED'), 260));
      /* A chat written by the previous build has no reason on its rows: nothing about
         those may change, and the sentence must not grow a dangling "for ". */
      var old = w4b.API.rpgNormalize({ enabled: true, declined: [{ label: '+5 XP', at: 9 }, '+15 XP'] });
      var p3 = w4b.API.rpgStatusPrompt({ rpgStatus: old });
      ok('a legacy refusal with no deed reads as it always did',
        /REFUSED BY THE PLAYER, do not offer again in this chat: \+5 XP; \+15 XP\./.test(p3),
        p3.slice(p3.indexOf('REFUSED'), 120));
      ok('and the legacy rows still fold on the amount alone', old.declined.length === 2, JSON.stringify(old.declined));
    });
  }).then(function () {
    /* Later is not a refusal: nothing is written and the model hears nothing, so
       a player who changes their mind can still find the row in the chat. */
    var w5 = world({
      status: MANUAL,
      proposal: { state: 'pending', reason: 'Practice.', changes: [{ field: 'xp', op: 'add', value: 10 }] }
    });
    w5.App.reviewRpgStatusProposal(w5.message);
    return tickAll().then(function () {
      var entry = w5.seen.sheets[0];
      var later = (entry.opts.actions || []).filter(function (a) { return a.label === 'Later'; })[0];
      ok('the review offers Later as a way to decide nothing', !!later);
      entry.resolve(later.onClick ? later.onClick(fakeBody({})) : later.value);
      return tickAll(14).then(function () {
        ok('Later writes nothing', w5.seen.put.length === 0 && w5.seen.msgUpdate.length === 0,
          w5.seen.put.length + '/' + w5.seen.msgUpdate.length);
        ok('Later leaves the proposal pending', w5.message.rpgStatusProposal.state === 'pending');
        ok('and records no refusal for it', !/REFUSED BY THE PLAYER/.test(w5.API.rpgStatusPrompt({ rpgStatus: w5.session.rpgStatus })));
      });
    });
  });
}

function logSection() {
  console.log('\nthe sheet: the log is what the total is made of');
  var logged = { enabled: true, level: '3', xp: 250, xpToNext: 300, xpBase: 0, rule: '100',
    attributes: {}, skills: [], inventory: [], notes: [], declined: [], suggestionsEnabled: true };
  var w9 = world({
    status: logged,
    message: { role: 'assistant', text: 'You hold the line.', createdAt: 3,
      rpgAward: { xp: 100, from: 0, at: 4, reason: 'The line is held.', label: '+100 XP' }, speakerName: 'Sera' },
    values: {}
  });
  w9.App.rpgStatusSheet('s1');
  return tickAll().then(function () {
    var raw = w9.seen.sheets[0].opts.body, body = textOf(raw);
    ok('the sheet lists the logged change', /Progress log · 1 approved change/.test(body), find(/Progress log[^·]*·[^·]*/, body));
    ok('with its amount, its reason and who said it', /\+100 XP.*The line is held.*Sera/s.test(body), find(/\+100 XP[^·]{0,90}/, body));
    ok('and the floor the log started from', /Your own 0 XP, then \+100 from the log/.test(body), find(/Your own[^.]*\./, body));
    ok('it says an award follows the reply that earned it', /reroll it, swipe past it or delete it/.test(body));
    /* The stored total said 250; the log says 100. The sheet reads the rows, so
       it must show the truth rather than the memo — and write it down. */
    ok('a total the log contradicts is corrected in the field, not only below it',
      /id="rpg-xp" type="number" min="0" step="1" value="100"/.test(raw) && w9.session.rpgStatus.xp === 100,
      find(/id="rpg-xp"[^>]*/, raw) + ' / xp now ' + w9.session.rpgStatus.xp);
    ok('the level box shows the level the log adds up to, not the memo',
      /id="rpg-level" type="text" maxlength="40" value="2" readonly/.test(raw), find(/id="rpg-level"[^>]*/, raw));
    ok('and the correction is stored, not only displayed', w9.seen.put.length === 1 && w9.seen.put[0].rpgStatus.xp === 100,
      w9.seen.put.length + ' write(s)');
    ok('the player is told the number moved', /The ledger said 250, so it now says 100/.test(body), find(/The ledger said[^.]*\./, body));
    /* Save with a curve: the floor is what makes the typed number stick. Rebase
       here (typed 250, log +100) so the log still explains the difference. */
    return press(w9, 0, 'Save status', {
      'rpg-level': '1', 'rpg-xp': '250', 'rpg-rule': '100', 'rpg-attributes': '', 'rpg-skills': '',
      'rpg-inventory': '', 'rpg-notes': '', 'rpg-suggestions': { on: true }
    });
  }).then(function () {
    var s2 = w9.seen.put[w9.seen.put.length - 1].rpgStatus;
    ok('typing a total moves the floor, not the log', s2.xp === 250 && s2.xpBase === 150 && s2.rule.step === 100,
      JSON.stringify({ xp: s2.xp, floor: s2.xpBase }));
    var w10 = world({ status: s2, message: w9.message });
    w10.App.rpgStatusSheet('s1');
    return tickAll().then(function () {
      ok('and the log still explains it on the next open', /Your own 150 XP, then \+100 from the log/.test(textOf(w10.seen.sheets[0].opts.body)),
        find(/Your own[^.]*\./, textOf(w10.seen.sheets[0].opts.body)));
      ok('so the total the player typed is not walked back down', /value="250"/.test(w10.seen.sheets[0].opts.body),
        find(/id="rpg-xp"[^>]*/, w10.seen.sheets[0].opts.body));
    });
  });
}

function menuSection() {
  console.log('\nthe ⋮ row, the prompt and the sheet agree');
  var w6 = world({ status: { enabled: true, level: '1', xp: 0, xpToNext: null, rule: '100', attributes: {}, skills: [], inventory: [], notes: [], declined: [], suggestionsEnabled: true } });
  w6.App.sessionMenu('s1');
  return tickAll().then(function () {
    var menu = textOf(w6.seen.sheets[0].opts.body);
    ok('the menu row carries the derived level and target', /level 1 · 0 XP · 100 to go/.test(menu), find(/RPG status[^\n]{0,60}/, menu));
    var pr = w6.API.rpgStatusPrompt({ rpgStatus: w6.session.rpgStatus });
    ok('the prompt tells the model the same cost', /needs 100 XP to advance/.test(pr));
    ok('and the same threshold', /next threshold is 100 total/.test(pr));
    ok('and the same cap', /at most 100 XP/.test(pr));
    ok('so a level in prose is refused before it is written', /a `level` or `xpToNext` change is refused/.test(pr));
    var w7 = world({ status: { enabled: true, level: 'Grandmaster', xp: 8, xpToNext: 12, rule: 'manual', attributes: {}, skills: [], inventory: [], notes: [], declined: [], suggestionsEnabled: true } });
    w7.App.sessionMenu('s1');
    return tickAll().then(function () {
      ok('a manual chat keeps its words in the menu row', /level Grandmaster · 8 XP · 4 to go/.test(textOf(w7.seen.sheets[0].opts.body)),
        find(/RPG status[^\n]{0,60}/, textOf(w7.seen.sheets[0].opts.body)));
      /* A chat that never started tracking must not sprout a curve out of nowhere. */
      var w8 = world({ status: null });
      w8.App.rpgStatusSheet('s1');
      return tickAll().then(function () {
        var b8 = w8.seen.sheets[0].opts.body;
        ok('an untracked chat opens on manual, not on a curve', /value="manual"/.test(b8), find(/id="rpg-rule"[^>]*/, b8));
        var acts8 = (w8.seen.sheets[0].opts.actions || []).map(function (a) { return a.label; });
        ok('and the save says so in one button', /Save & start tracking/.test(acts8.join(' | ')), acts8.join(' | '));
        ok('an untracked chat is not offered the way out of itself', !/Stop tracking/.test(acts8.join(' | ')), acts8.join(' | '));
      });
    });
  });
}

function pickSection() {
  console.log('\nthe review: untick a line, edit a value, apply only what was ticked');
  var w = world({
    status: { enabled: true, level: '1', xp: 0, xpToNext: 100, rule: 'manual', attributes: { Strength: '8' }, skills: [], inventory: ['Torch ×2'], notes: [], declined: [], suggestionsEnabled: true },
    proposal: { state: 'pending', reason: 'A hard drill.', changes: [
      { field: 'xp', op: 'add', value: 10 },
      { field: 'attributes', op: 'add', key: 'Strength', value: '1' },
      { field: 'inventory', op: 'add', value: 'Torch' }
    ] }
  });
  w.App.reviewRpgStatusProposal(w.message);
  return tickAll().then(function () {
    var raw = w.seen.sheets[0].opts.body;
    ok('every proposed line has its own tick, ticked by default',
      /id="rpg-pick-0"[^>]*checked/.test(raw) && /id="rpg-pick-1"[^>]*checked/.test(raw) && /id="rpg-pick-2"[^>]*checked/.test(raw));
    ok('the attribute row shows the change and its box', /Raise Strength by/.test(raw) && /id="rpg-val-1"[^>]*value="1"/.test(raw),
      find(/id="rpg-val-1"[^>]*/, raw));
    /* Untick the stat line, make the XP 25, keep the torch. */
    return press(w, 0, 'Apply changes', { 'rpg-pick-1': { checked: false }, 'rpg-val-0': '25' });
  }).then(function () {
    var st = w.seen.put[0] && w.seen.put[0].rpgStatus;
    ok('the edited XP is what was applied', st && st.xp === 25, st && ('xp ' + st.xp));
    ok('an unticked stat line is not applied', st && st.attributes.Strength === '8', JSON.stringify(st && st.attributes));
    ok('the ticked item line is applied', st && st.inventory.join(',') === 'Torch ×3', JSON.stringify(st && st.inventory));
    var msg = w.seen.msgUpdate[0];
    ok('the proposal keeps what was offered and records what was applied',
      msg && msg.rpgStatusProposal.changes.length === 3 && msg.rpgStatusProposal.applied.length === 2 &&
      msg.rpgStatusProposal.applied.some(function (c) { return c.value === 25; }),
      JSON.stringify(msg && msg.rpgStatusProposal.applied));
    ok('the award matches the ticked lines', msg && msg.rpgAward && msg.rpgAward.xp === 25 && msg.rpgAward.label.indexOf('Strength') === -1,
      JSON.stringify(msg && msg.rpgAward));
    ok('the undo snapshot has no entry for the stat that was skipped',
      msg && msg.rpgStatusProposal.undo && Object.keys(msg.rpgStatusProposal.undo.attributes).length === 0,
      JSON.stringify(msg && msg.rpgStatusProposal.undo));
  }).then(function () {
    /* Nothing ticked, or a decimal amount: the sheet says why and stays open. */
    var w0 = world({
      status: MANUAL,
      proposal: { state: 'pending', reason: 'Practice.', changes: [{ field: 'xp', op: 'add', value: 10 }] }
    });
    w0.App.reviewRpgStatusProposal(w0.message);
    return tickAll().then(function () {
      var entry = w0.seen.sheets[0];
      var act = entry.opts.actions.filter(function (a) { return a.label === 'Apply changes'; })[0];
      act.onClick(fakeBody({ 'rpg-pick-0': { checked: false } }));
      return tickAll().then(function () {
        ok('with nothing ticked nothing is saved', w0.seen.put.length === 0 && w0.seen.msgUpdate.length === 0);
        ok('the sheet says why and stays open', w0.seen.toasts.some(function (t) { return /Tick at least one change/.test(t); }) && !entry.done,
          w0.seen.toasts.join(' | '));
        ok('and the proposal is still pending', w0.message.rpgStatusProposal.state === 'pending');
        act.onClick(fakeBody({ 'rpg-val-0': '1.5' }));
        return tickAll().then(function () {
          ok('a decimal amount is refused before anything is applied',
            w0.seen.toasts.some(function (t) { return /whole number/.test(t); }) && w0.message.rpgStatusProposal.state === 'pending',
            w0.seen.toasts.join(' | '));
          return press(w0, 0, 'Dismiss', {});
        }).then(function () {
          ok('and Dismiss still refuses the whole offer', w0.message.rpgStatusProposal.state === 'dismissed');
        });
      });
    });
  });
}

function quickSection() {
  console.log('\nthe sheet: one tap moves a stat or one item');
  var attrsWrap = node(), invWrap = node();
  var taAttrs = node({ value: 'Strength: 8\nTitle: Scout' });
  var taInv = node({ value: 'Torch ×2\nRope' });
  var upStrength = node({ attrs: { 'data-rpg-qa': 'Strength', 'data-d': '1' } });
  var upTorch = node({ attrs: { 'data-rpg-qi': '0', 'data-d': '1' } });
  var downRope = node({ attrs: { 'data-rpg-qi': '1', 'data-d': '-1' } });
  attrsWrap.children = [node({ attrs: { 'data-rpg-qa': 'Strength', 'data-d': '-1' } }), upStrength];
  invWrap.children = [node({ attrs: { 'data-rpg-qi': '0', 'data-d': '-1' } }), upTorch,
    node({ attrs: { 'data-rpg-qi': '1', 'data-d': '1' } }), downRope];
  var w = world({
    status: { enabled: true, level: '1', xp: 0, xpToNext: 100, rule: 'manual', attributes: { Strength: '8', Title: 'Scout' }, skills: [], inventory: ['Torch ×2', 'Rope'], notes: [], declined: [], suggestionsEnabled: true },
    nodes: { '#rpg-quick-attrs': attrsWrap, '#rpg-quick-inv': invWrap, '#rpg-attributes': taAttrs, '#rpg-inventory': taInv }
  });
  w.App.rpgStatusSheet('s1');
  return tickAll().then(function () {
    var raw = w.seen.sheets[0].opts.body;
    ok('a numeric stat gets − and + steps', /data-rpg-qa="Strength"[^>]*data-d="-1"/.test(raw) && /data-rpg-qa="Strength"[^>]*data-d="1"/.test(raw));
    ok('a worded stat gets no steps', !/data-rpg-qa="Title"/.test(raw));
    ok('each held item gets its own step pair', /data-rpg-qi="0"[^>]*data-d="1"/.test(raw) && /data-rpg-qi="1"[^>]*data-d="-1"/.test(raw));
    upStrength.onclick();
    return tickAll();
  }).then(function () {
    ok('tapping + raises Strength by one and leaves the other stat alone',
      taAttrs.value === 'Strength: 9\nTitle: Scout', JSON.stringify(taAttrs.value));
    ok('a redraw keeps the item steps on screen, not an empty row', /data-rpg-qi="0"/.test(invWrap.innerHTML), invWrap.innerHTML.slice(0, 80));
    var st = w.seen.put[w.seen.put.length - 1] && w.seen.put[w.seen.put.length - 1].rpgStatus;
    ok('and the tap saves without asking for the Save button', st && st.attributes.Strength === '9' && st.attributes.Title === 'Scout',
      JSON.stringify(st && st.attributes));
    upTorch.onclick();
    return tickAll();
  }).then(function () {
    ok('tapping + on an item adds one to its stack', taInv.value === 'Torch ×3\nRope', JSON.stringify(taInv.value));
    downRope.onclick();
    return tickAll();
  }).then(function () {
    var lines = taInv.value.split('\n');
    ok('tapping − on a single item removes it', lines.indexOf('Rope') === -1 && lines[0] === 'Torch ×3', JSON.stringify(taInv.value));
    var st = w.seen.put[w.seen.put.length - 1] && w.seen.put[w.seen.put.length - 1].rpgStatus;
    ok('and the saved bag follows the box', st && st.inventory.join('|') === 'Torch ×3', JSON.stringify(st && st.inventory));
    ok('the quick tap is quiet (no save toast)', !w.seen.toasts.some(function (t) { return /RPG status saved/.test(t); }), w.seen.toasts.join(' | '));
  });
}

function skillSection() {
  console.log('\nskills: each skill has its own XP and a level from the skill curve');
  var skWrap = node(), taSk = node({ value: 'Tracking: 120 XP' }), skRule = node({ value: '100' });
  var plus = node({ attrs: { 'data-rpg-qs': '0', 'data-d': '1' } });
  var minus = node({ attrs: { 'data-rpg-qs': '0', 'data-d': '-1' } });
  skWrap.children = [minus, plus];
  var w = world({
    status: { enabled: true, level: '1', xp: 0, xpToNext: 100, rule: 'manual', skillRule: '100',
      attributes: {}, skills: [{ name: 'Tracking', xp: 120 }], inventory: [], notes: [], declined: [], suggestionsEnabled: true },
    nodes: { '#rpg-quick-skills': skWrap, '#rpg-skills': taSk, '#rpg-skill-rule': skRule }
  });
  w.App.rpgStatusSheet('s1');
  return tickAll().then(function () {
    var raw = w.seen.sheets[0].opts.body, body = textOf(raw);
    ok('the sheet offers a skill curve field', /id="rpg-skill-rule"[^>]*value="100"/.test(raw), find(/id="rpg-skill-rule"[^>]*/, raw));
    ok('each skill shows its derived level, a bar and its XP', /Lv 2/.test(body) && /120\/200/.test(body) &&
      /rpg-quick-bar/.test(raw) && /Tracking: 120 XP/.test(raw), find(/rpg-quick-row rpg-skill-row[\s\S]{0,160}/, raw));
    ok('the quick row offers − and + steps', /data-rpg-qs="0"[^>]*data-d="-1"/.test(raw) && /data-rpg-qs="0"[^>]*data-d="1"/.test(raw));
    plus.onclick();
    return tickAll();
  }).then(function () {
    ok('tapping + raises that skill by 10 XP', taSk.value === 'Tracking: 130 XP', JSON.stringify(taSk.value));
    var st = w.seen.put[w.seen.put.length - 1] && w.seen.put[w.seen.put.length - 1].rpgStatus;
    ok('and the saved skill follows the box, level still in step', st && st.skills[0].xp === 130 && st.skills[0].level === '2',
      JSON.stringify(st && st.skills));
    return press(w, 0, 'Save status', { 'rpg-level': '1', 'rpg-xp': '0', 'rpg-next': '100', 'rpg-rule': 'manual',
      'rpg-skill-rule': '100', 'rpg-attributes': '', 'rpg-skills': 'Tracking: 250 XP\nStealth',
      'rpg-inventory': '', 'rpg-notes': '', 'rpg-suggestions': { on: true } });
  }).then(function () {
    var st = w.seen.put[w.seen.put.length - 1].rpgStatus;
    ok('saving parses each skill line into XP and derives its level', st.skills.length === 2 && st.skills[0].xp === 250 &&
      st.skills[0].level === '3' && st.skills[1].name === 'Stealth' && st.skills[1].xp === 0 && st.skills[1].level === '1',
      JSON.stringify(st.skills));
    ok('and stores the skill curve', st.skillRule && st.skillRule.curve === 'linear' && st.skillRule.step === 100, JSON.stringify(st.skillRule));
    /* A second sheet on the saved status: an unreadable skill line refuses the save. */
    var w2 = world({ status: st });
    w2.App.rpgStatusSheet('s1');
    return tickAll().then(function () {
      return press(w2, 0, 'Save status', { 'rpg-level': '1', 'rpg-xp': '0', 'rpg-next': '100', 'rpg-rule': 'manual',
        'rpg-skill-rule': '100', 'rpg-attributes': '', 'rpg-skills': 'Tracking: lots', 'rpg-inventory': '', 'rpg-notes': '', 'rpg-suggestions': { on: true } });
    }).then(function () {
      var savedNow = w2.seen.put[0] && w2.seen.put[0].rpgStatus;
      ok('an unreadable skill line refuses the save and says why',
        w2.seen.toasts.some(function (t) { return /Nothing saved/.test(t) && /skill line/.test(t); }) &&
        !w2.seen.put.length && !(savedNow && savedNow.skills), w2.seen.toasts.join(' | '));
    });
  });
}

function skillReviewSection() {
  console.log('\nthe review and log: skill XP is logged, reverts on undo');
  var w = world({
    status: { enabled: true, level: '2', xp: 20, xpToNext: 100, rule: 'manual', skillRule: '100',
      attributes: {}, skills: [{ name: 'Tracking', xp: 90, xpBase: null }], inventory: [], notes: [], declined: [], suggestionsEnabled: true },
    proposal: { state: 'pending', reason: 'Tracked the quarry.', changes: [
      { field: 'xp', op: 'add', value: 10 },
      { field: 'skill_xp', op: 'add', key: 'Tracking', value: 30 }
    ] }
  });
  w.App.reviewRpgStatusProposal(w.message);
  return tickAll().then(function () {
    var raw = w.seen.sheets[0].opts.body, body = textOf(raw);
    ok('the review names the skill row and its XP change', /Add skill XP: Tracking/.test(body) &&
      /id="rpg-val-1"[^>]*value="30"/.test(raw), find(/Add skill XP[^<]{0,40}/, body));
    ok('the before → after shows the skill XP and its level-up', /\(90 → 120 XP · Lv 1 → Lv 2\)/.test(body), find(/\(90 → 120[^)]*\)/, body));
    ok('the review says skill levels come from the skill curve',
      /Skill levels and their thresholds come from your skill curve \(100 XP per level\)/.test(body), find(/Skill levels[^<]{0,100}/, body));
    return press(w, 0, 'Apply changes', {});
  }).then(function () {
    var st = w.seen.put[0] && w.seen.put[0].rpgStatus;
    ok('Apply moves the skill XP and derives level 2', st && st.skills[0].xp === 120 && st.skills[0].level === '2', JSON.stringify(st && st.skills));
    var msg = w.seen.msgUpdate[0];
    ok('the reply award carries the skill delta beside the main XP', msg && msg.rpgAward && msg.rpgAward.xp === 10 &&
      msg.rpgAward.skills && msg.rpgAward.skills.length === 1 && msg.rpgAward.skills[0].name === 'Tracking' &&
      msg.rpgAward.skills[0].xp === 30, JSON.stringify(msg && msg.rpgAward));
    var undoBtn = node({ attrs: { 'data-rpg-undo': 'm1' } });
    var w2 = world({ status: st, message: w.message, nodes: { '[data-rpg-undo]': [undoBtn] } });
    w2.App.rpgStatusSheet('s1');
    return tickAll().then(function () {
      var sheetRaw = w2.seen.sheets[0].opts.body, sheetBody = textOf(sheetRaw);
      ok('the progress log names the skill change', /Tracking \+30 XP/.test(sheetBody), find(/\+10 XP[\s\S]{0,140}/, sheetBody));
      undoBtn.onclick();
      return tickAll(20);
    }).then(function () {
      var back = w2.seen.put[w2.seen.put.length - 1] && w2.seen.put[w2.seen.put.length - 1].rpgStatus;
      ok('Undo takes the skill XP back off and the level with it',
        back && back.skills[0].xp === 90 && back.skills[0].level === '1' && back.xp === 20,
        JSON.stringify(back && { xp: back.xp, skills: back.skills }));
      ok('and the reply is left without its award', w2.seen.msgUpdate[0] && !w2.seen.msgUpdate[0].rpgAward);
    });
  });
}

function undoSection() {
  console.log('\nundo: a progress log line comes back off');
  var w = world({
    status: { enabled: true, level: '1', xp: 0, xpToNext: 100, rule: 'manual', attributes: { Strength: '8' }, skills: ['Tracking'], inventory: ['Torch ×2'], notes: ['A clue'], declined: [], suggestionsEnabled: true },
    proposal: { state: 'pending', reason: 'The hunt pays.', changes: [
      { field: 'xp', op: 'add', value: 20 },
      { field: 'attributes', op: 'add', key: 'Strength', value: '1' },
      { field: 'inventory', op: 'remove', value: 'Torch' },
      { field: 'skills', op: 'add', value: 'Climbing' },
      { field: 'notes', op: 'add', value: 'A new clue' }
    ] }
  });
  w.App.reviewRpgStatusProposal(w.message);
  return tickAll().then(function () {
    return press(w, 0, 'Apply changes', {});
  }).then(function () {
    var st = w.seen.put[0].rpgStatus;
    ok('the update applies all five lines', st.xp === 20 && st.attributes.Strength === '9' && st.inventory.join() === 'Torch' &&
      st.skills.some(function (s) { return s.name === 'Climbing'; }) && st.notes.indexOf('A new clue') !== -1, JSON.stringify(st));
    var undoBtn = node({ attrs: { 'data-rpg-undo': 'm1' } });
    var w2 = world({ status: st, message: w.message, nodes: { '[data-rpg-undo]': [undoBtn] } });
    w2.App.rpgStatusSheet('s1');
    return tickAll().then(function () {
      var raw = w2.seen.sheets[0].opts.body, body = textOf(raw);
      ok('each progress log line offers Undo', /data-rpg-undo="m1"/.test(raw) && /Undo/.test(body), find(/data-rpg-undo[^>]*/, raw));
      ok('the log carries the award', /\+20 XP/.test(body));
      undoBtn.onclick();
      return tickAll(20);
    }).then(function () {
      var saved = w2.seen.put[w2.seen.put.length - 1] && w2.seen.put[w2.seen.put.length - 1].rpgStatus;
      ok('undo takes the XP back off', saved && saved.xp === 0, saved && ('xp ' + saved.xp));
      ok('and puts the stat back', saved && saved.attributes.Strength === '8', JSON.stringify(saved && saved.attributes));
      ok('and puts the item back', saved && saved.inventory.join() === 'Torch ×2', JSON.stringify(saved && saved.inventory));
      ok('and removes the skill and note the update added', saved && saved.skills.map(function (s) { return s.name; }).join() === 'Tracking' && saved.notes.join() === 'A clue',
        JSON.stringify({ skills: saved && saved.skills, notes: saved && saved.notes }));
      var msg = w2.seen.msgUpdate[0];
      ok('the reply stays and loses its award', msg && msg.text === 'The forge cools.' && !msg.rpgAward && msg.rpgStatusProposal.state === 'undone',
        JSON.stringify(msg && { state: msg.rpgStatusProposal.state, award: msg.rpgAward }));
      ok('the sheet is closed and reopened on the corrected ledger', w2.seen.closed.length === 1 && w2.seen.sheets.length >= 2, w2.seen.sheets.length + ' sheets');
      var reopened = w2.seen.sheets[w2.seen.sheets.length - 1];
      ok('the reopened sheet shows no log row and xp 0', reopened && !/data-rpg-undo/.test(reopened.opts.body) && /id="rpg-xp"[^>]*value="0"/.test(reopened.opts.body),
        find(/id="rpg-xp"[^>]*/, reopened && reopened.opts.body));
    });
  });
}

function checkSection() {
  console.log('\ncheck my sheet: one tap asks the model to review the last scene');
  var checkBtn = node();
  var w = world({
    status: { enabled: true, level: '1', xp: 0, xpToNext: 100, rule: 'manual', attributes: {}, skills: [], inventory: [], notes: [], declined: [], suggestionsEnabled: true },
    nodes: { '#rpg-check': checkBtn }
  });
  var calls = [];
  w.App.generateReply = function (opts) { calls.push(opts || {}); };
  w.App.rpgStatusSheet('s1');
  return tickAll().then(function () {
    var raw = w.seen.sheets[0].opts.body;
    ok('a tracked sheet offers Check my sheet', /id="rpg-check"/.test(raw) && /Check my sheet/.test(textOf(raw)));
    checkBtn.onclick();
    ok('the button closes the sheet and asks for a reply with the check note', w.seen.closed.length === 1 && calls.length === 1, w.seen.closed.length + '/' + calls.length);
    var note = calls[0] && calls[0].note || '';
    ok('the note says it is a check, not a story turn', /SHEET CHECK/.test(note) && /not a story turn/.test(note), note.slice(0, 80));
    ok('and asks for one rpg_update block with the usual review', /<rpg_update>/.test(note) && /review sheet/.test(note));
    var msgs = w.API.buildChat({ id: 'c1', name: 'Sera' }, w.session, [{ id: 'm1', role: 'assistant', text: 'You rest.', createdAt: 2 }],
      w.sb.Store.settings, note);
    ok('the prompt the model reads carries the check note', /SHEET CHECK/.test(msgs[0].content) && /PLAYER RPG STATUS/.test(msgs[0].content),
      msgs[0].content.slice(-260));
    w.App.state.busy = true;
    calls.length = 0;
    w.App.checkRpgSheet();
    ok('a busy chat is not asked to check', calls.length === 0 && /Wait for the current reply/.test(w.seen.toasts.join(' | ')), w.seen.toasts.join(' | '));
    w.App.state.busy = false;
    w.session.rpgStatus.suggestionsEnabled = false;
    w.App.checkRpgSheet();
    ok('with AI suggestions off the check says so instead of asking', calls.length === 0 && /Turn on/.test(w.seen.toasts.join(' | ')), w.seen.toasts.join(' | '));
  }).then(function () {
    var w2 = world({ status: null });
    w2.App.rpgStatusSheet('s1');
    return tickAll().then(function () {
      ok('an untracked chat is not offered the check', !/id="rpg-check"/.test(w2.seen.sheets[0].opts.body));
    });
  });
}

function autoSection() {
  console.log('\nauto-approve: a switch, a saved setting, and Apply without the tap');
  var autoNode = node();
  autoNode.classList = {
    on: false,
    contains: function () { return this.on; },
    toggle: function (cls, v) { this.on = (v === undefined) ? !this.on : !!v; }
  };
  var w1 = world({
    status: { enabled: true, level: '1', xp: 0, xpToNext: 100, rule: 'manual', attributes: {}, skills: [], inventory: [], notes: [], declined: [], suggestionsEnabled: true },
    nodes: { '#rpg-auto-approve': autoNode }
  });
  w1.App.rpgStatusSheet('s1');
  return tickAll().then(function () {
    var raw = w1.seen.sheets[0].opts.body;
    ok('the sheet offers an auto-approve switch, off by default',
      /class="toggle" id="rpg-auto-approve"/.test(raw) && /Auto-approve status changes/.test(textOf(raw)),
      find(/class="toggle[^"]*" id="rpg-auto-approve"/, raw));
    ok('the hint names Undo and the waiting suggestion rule',
      /Undo/.test(raw) && /already waiting is not applied/.test(raw));
    autoNode.onclick();
    ok('tapping the switch turns it on', autoNode.classList.on === true);
    return press(w1, 0, 'Save status', {
      'rpg-level': '1', 'rpg-xp': '0', 'rpg-next': '100', 'rpg-rule': 'manual',
      'rpg-attributes': '', 'rpg-skills': '', 'rpg-inventory': '', 'rpg-notes': '',
      'rpg-suggestions': { on: true }, 'rpg-auto-approve': { on: true }
    });
  }).then(function () {
    var st = w1.seen.put[0] && w1.seen.put[0].rpgStatus;
    ok('the switch is saved on the chat sheet', st && st.autoApprove === true, JSON.stringify(st && { autoApprove: st.autoApprove }));
    return tickAll();
  }).then(function () {
    var autoStatus = { enabled: true, level: '1', xp: 0, xpToNext: 100, rule: 'manual', attributes: { Strength: '8' }, skills: [], inventory: ['Torch ×2'], notes: [], declined: [], suggestionsEnabled: true, autoApprove: true };
    var w2 = world({
      status: autoStatus,
      proposal: { state: 'pending', reason: 'The drill pays off.', changes: [
        { field: 'xp', op: 'add', value: 20 },
        { field: 'attributes', op: 'add', key: 'Strength', value: '1' },
        { field: 'inventory', op: 'add', value: 'Iron sword' },
        { field: 'skills', op: 'add', value: 'Climbing' },
        { field: 'notes', op: 'add', value: 'A clue' }
      ] }
    });
    var res = w2.App.autoApplyRpgProposal(w2.session, w2.message, w2.message.rpgStatusProposal);
    var st = w2.session.rpgStatus;
    ok('auto-approve applies all five lines, loot included',
      res && res.applied && st.xp === 20 && st.attributes.Strength === '9' &&
      st.inventory.indexOf('Iron sword') !== -1 && st.inventory.indexOf('Torch ×2') !== -1 &&
      st.skills.some(function (s) { return s.name === 'Climbing'; }) && st.notes.indexOf('A clue') !== -1, JSON.stringify(st));
    ok('the award is logged on the reply that earned it', w2.message.rpgAward && w2.message.rpgAward.xp === 20,
      JSON.stringify(w2.message.rpgAward));
    ok('the proposal records that it applied itself and what it applied',
      w2.message.rpgStatusProposal.state === 'applied' && w2.message.rpgStatusProposal.auto === true &&
      w2.message.rpgStatusProposal.applied.length === 5, JSON.stringify({ state: w2.message.rpgStatusProposal.state, applied: w2.message.rpgStatusProposal.applied }));
    ok('an undo snapshot is kept so the log line can reverse it', !!w2.message.rpgStatusProposal.undo);
    var undoBtn = node({ attrs: { 'data-rpg-undo': 'm1' } });
    var w3 = world({ status: st, message: w2.message, nodes: { '[data-rpg-undo]': [undoBtn] } });
    w3.App.rpgStatusSheet('s1');
    return tickAll().then(function () {
      var sheetRaw = w3.seen.sheets[0].opts.body;
      ok('the auto-approved line shows in the progress log with Undo',
        /data-rpg-undo="m1"/.test(sheetRaw) && /\+20 XP/.test(textOf(sheetRaw)), find(/data-rpg-undo[^>]*/, sheetRaw));
      undoBtn.onclick();
      return tickAll(20);
    }).then(function () {
      var back = w3.seen.put[w3.seen.put.length - 1] && w3.seen.put[w3.seen.put.length - 1].rpgStatus;
      ok('Undo still takes an auto-approved update back off', back && back.xp === 0 && back.attributes.Strength === '8' &&
        back.inventory.join() === 'Torch ×2' && back.skills.length === 0 && back.notes.length === 0, JSON.stringify(back));
    });
  }).then(function () {
    /* The switch is the gate: off, off-suggestions, or already answered all leave the proposal alone. */
    var off = { enabled: true, level: '1', xp: 0, xpToNext: 100, rule: 'manual', attributes: {}, skills: [], inventory: [], notes: [], declined: [], suggestionsEnabled: true, autoApprove: false };
    var prop = { state: 'pending', reason: 'Practice.', changes: [{ field: 'xp', op: 'add', value: 10 }] };
    var w4 = world({ status: off, proposal: prop });
    var r4 = w4.App.autoApplyRpgProposal(w4.session, w4.message, w4.message.rpgStatusProposal);
    ok('with the switch off nothing is auto-applied and the proposal stays pending',
      r4 === null && w4.message.rpgStatusProposal.state === 'pending' && w4.session.rpgStatus.xp === 0);
    var w5 = world({ status: Object.assign({}, off, { autoApprove: true, suggestionsEnabled: false }),
      proposal: { state: 'pending', reason: 'Practice.', changes: [{ field: 'xp', op: 'add', value: 10 }] } });
    ok('with AI suggestions off the auto path also stays out',
      w5.App.autoApplyRpgProposal(w5.session, w5.message, w5.message.rpgStatusProposal) === null && w5.session.rpgStatus.xp === 0);
    /* Same rules as Apply: the per-turn cap still decides. */
    var w6 = world({ status: Object.assign({}, off, { autoApprove: true, rule: 'manual max:20' }),
      proposal: { state: 'pending', reason: 'A huge haul.', changes: [{ field: 'xp', op: 'add', value: 50 }] } });
    var r6 = w6.App.autoApplyRpgProposal(w6.session, w6.message, w6.message.rpgStatusProposal);
    ok('the per-turn cap still holds on an auto-approved award',
      r6 && r6.applied && w6.session.rpgStatus.xp === 20 && r6.dropped.length > 0, JSON.stringify({ xp: w6.session.rpgStatus.xp, dropped: r6 && r6.dropped }));
    ok('the refused XP is recorded on the proposal', w6.message.rpgStatusProposal.dropped && w6.message.rpgStatusProposal.dropped.length > 0);
    var appSrc = fs.readFileSync(path.join(JS, 'app.js'), 'utf8');
    ok('a new reply asks auto-approve before it offers the review chip',
      /var auto = App\.autoApplyRpgProposal\(session, msg, msg\.rpgStatusProposal\);/.test(appSrc) &&
      /if \(auto && auto\.applied\) \{/.test(appSrc), 'the call is missing');
    ok('an applied auto proposal does not also draw a review chip',
      /msg\.rpgStatusProposal && msg\.rpgStatusProposal\.state === 'pending' && !actions\.querySelector/.test(appSrc));
  });
}

function templateSection() {
  console.log('\ntemplates: a ready-made sheet fills the four boxes');
  var taA = node({ value: '' }), taS = node({ value: '' }), taI = node({ value: '' }), taN = node({ value: '' });
  var tplHint = node();
  var fBtn = node({ attrs: { 'data-rpg-tpl': 'fantasy' } });
  var sBtn = node({ attrs: { 'data-rpg-tpl': 'scifi' } });
  var w = world({
    status: MANUAL,
    nodes: { '#rpg-templates [data-rpg-tpl]': [fBtn, sBtn], '#rpg-tpl-hint': tplHint,
      '#rpg-attributes': taA, '#rpg-skills': taS, '#rpg-inventory': taI, '#rpg-notes': taN }
  });
  w.App.rpgStatusSheet('s1');
  return tickAll().then(function () {
    var raw = w.seen.sheets[0].opts.body;
    ok('the sheet offers the templates', /id="rpg-templates"/.test(raw) && /data-rpg-tpl="fantasy"/.test(raw) &&
      /data-rpg-tpl="scifi"/.test(raw) && /data-rpg-tpl="mystery"/.test(raw) && /data-rpg-tpl="wasteland"/.test(raw),
      find(/id="rpg-templates"[^>]*/, raw));
    fBtn.onclick();
    return tickAll();
  }).then(function () {
    ok('an empty sheet loads the template at once',
      /Might: 10/.test(taA.value) && /Agility: 7/.test(taA.value) && /Swordsmanship/.test(taS.value) &&
      /Iron sword/.test(taI.value) && /Torch ×2/.test(taI.value) && /Coin: 12/.test(taN.value),
      JSON.stringify({ a: taA.value, s: taS.value, i: taI.value, n: taN.value }));
    ok('the template says it is not saved yet', w.seen.toasts.some(function (t) { return /Save status to keep it/.test(t); }), w.seen.toasts.join(' | '));
    taA.value = 'Strength: 8';
    sBtn.onclick();
    ok('one tap on a filled sheet asks instead of replacing it',
      taA.value === 'Strength: 8' && /Tap “Sci-fi crew” again to replace your sheet/.test(tplHint.textContent),
      JSON.stringify({ a: taA.value, hint: tplHint.textContent }));
    ok('and it does not close the sheet to ask', w.seen.closed.length === 0 && w.seen.sheets.length === 1,
      w.seen.closed.length + '/' + w.seen.sheets.length);
    sBtn.onclick();
    ok('the second tap on the same template replaces the boxes',
      /Brawn: 6/.test(taA.value) && /Piloting/.test(taS.value) && /Sidearm/.test(taI.value) && /Kestrel/.test(taN.value),
      JSON.stringify(taA.value));
    ok('and clears the question line', tplHint.textContent === '', JSON.stringify(tplHint.textContent));
  });
}

function cardCurveSection() {
  console.log('\ncard default curves: a new chat opens on them, and the player edits them');
  var probe = world({});
  var seed = probe.API.rpgCurveStatus({ level: '100 x1.5', skill: '10,20,40,80,160' });
  ok('a chat seeded from card curves starts with tracking off',
    seed && seed.enabled === false && seed.rule === '100 x1.5' && seed.skillRule === '10,20,40,80,160', JSON.stringify(seed));
  var w = world({ status: seed });
  w.App.rpgStatusSheet('s1');
  return tickAll().then(function () {
    var sheet = w.seen.sheets[0];
    var raw = sheet.opts.body;
    ok('the sheet opens on the card\'s level curve',
      /id="rpg-rule" type="text" maxlength="80" value="100 x1\.5"/.test(raw), find(/id="rpg-rule"[^>]*/, raw));
    ok('and on the card\'s skill curve',
      /id="rpg-skill-rule" type="text" maxlength="80" value="10,20,40,80,160"/.test(raw), find(/id="rpg-skill-rule"[^>]*/, raw));
    ok('tracking is still off, so the button starts it',
      (sheet.opts.actions || []).some(function (a) { return a.label === 'Save & start tracking'; }),
      (sheet.opts.actions || []).map(function (a) { return a.label; }).join(', '));
    return press(w, 0, 'Save & start tracking', {
      'rpg-level': '1', 'rpg-xp': '0', 'rpg-rule': '100', 'rpg-skill-rule': '100',
      'rpg-attributes': '', 'rpg-skills': '', 'rpg-inventory': '', 'rpg-notes': '', 'rpg-suggestions': { on: true }
    });
  }).then(function () {
    var saved = w.seen.put[0] && w.seen.put[0].rpgStatus;
    ok('the player\'s edit to both curves is what gets saved', saved && saved.enabled === true &&
      saved.rule && saved.rule.curve === 'linear' && saved.rule.step === 100 &&
      saved.skillRule && saved.skillRule.curve === 'linear' && saved.skillRule.step === 100,
      JSON.stringify(saved && { rule: saved.rule, skillRule: saved.skillRule }));
    var w2 = world({ status: seed });
    w2.App.rpgStatusSheet('s1');
    return tickAll().then(function () {
      var raw2 = w2.seen.sheets[0].opts.body;
      ok('a second chat from the same card still opens on the card\'s defaults',
        /id="rpg-rule"[^>]*value="100 x1\.5"/.test(raw2) && /id="rpg-skill-rule"[^>]*value="10,20,40,80,160"/.test(raw2),
        find(/id="rpg-rule"[^>]*/, raw2) + ' | ' + find(/id="rpg-skill-rule"[^>]*/, raw2));
    });
  });
}

function skillRankSection() {
  console.log('\nskill ranks: the sheet shows a rank letter and the cap holds on save');
  var TABLE = '10,20,40,80,160 cap:6', RANKS = 'E,D,C,B,A,S';
  var w = world({
    status: { enabled: true, level: '1', xp: 0, xpToNext: 100, rule: 'manual', skillRule: TABLE, skillRanks: RANKS,
      attributes: {}, skills: [{ name: 'Tracking', xp: 12 }, { name: 'Climbing', xp: 500 }], inventory: [], notes: [],
      declined: [], suggestionsEnabled: true }
  });
  w.App.rpgStatusSheet('s1');
  return tickAll().then(function () {
    var raw = w.seen.sheets[0].opts.body, body = textOf(raw);
    ok('the sheet shows the skill curve with its cap', /id="rpg-skill-rule"[^>]*value="10,20,40,80,160 cap:6"/.test(raw),
      find(/id="rpg-skill-rule"[^>]*/, raw));
    ok('the sheet shows the rank list', /id="rpg-skill-ranks"[^>]*value="E,D,C,B,A,S"/.test(raw),
      find(/id="rpg-skill-ranks"[^>]*/, raw));
    ok('the skill curve hint says max: is ignored there', /"max:" is ignored here/.test(body),
      find(/Skill curve <span class="hint">[^<]*/, body));
    ok('the curve hint names the top rank and its XP', /top at rank 6 \(310 XP\)/.test(body),
      find(/steps of 10[^<]{0,80}/, body));
    ok('each skill shows its rank letter and the XP into that rank',
      /Tracking <em>D<\/em>/.test(raw) && /<b>2\/20<\/b>/.test(raw), find(/rpg-skill-row[\s\S]{0,220}/, raw));
    ok('a skill at the top shows its top rank with a full bar',
      /Climbing <em>S<\/em>/.test(raw) && /<b>310\/310<\/b>/.test(raw) && /width:100%/.test(raw),
      find(/Climbing[\s\S]{0,160}/, raw));
    ok('no Lv label is shown on a row while rank letters are set', !/<em>Lv /.test(raw), find(/<em>Lv [^<]*<\/em>/, raw));
    return press(w, 0, 'Save status', {
      'rpg-level': '1', 'rpg-xp': '0', 'rpg-next': '100', 'rpg-rule': 'manual',
      'rpg-skill-rule': '100 cap:2', 'rpg-skill-ranks': 'Novice, Expert',
      'rpg-attributes': '', 'rpg-skills': 'Tracking: 250 XP', 'rpg-inventory': '', 'rpg-notes': '',
      'rpg-suggestions': { on: true }
    });
  }).then(function () {
    var st = w.seen.put[w.seen.put.length - 1] && w.seen.put[w.seen.put.length - 1].rpgStatus;
    ok('saving stores the edited rank list', st && st.skillRanks === 'Novice,Expert', JSON.stringify(st && st.skillRanks));
    ok('saving stores the capped skill curve', st && st.skillRule && st.skillRule.cap === 2 && st.skillRule.step === 100,
      JSON.stringify(st && st.skillRule));
    ok('the saved skill stops at the cap total', st && st.skills[0].xp === 100 && st.skills[0].level === '2',
      JSON.stringify(st && st.skills));
    /* The review shows rank letters when the status carries a list. */
    var w2 = world({
      status: { enabled: true, level: '1', xp: 0, xpToNext: 100, rule: 'manual', skillRule: TABLE, skillRanks: RANKS,
        attributes: {}, skills: [{ name: 'Tracking', xp: 8, xpBase: null }], inventory: [], notes: [],
        declined: [], suggestionsEnabled: true },
      proposal: { state: 'pending', reason: 'Practice.', changes: [
        { field: 'skill_xp', op: 'add', key: 'Tracking', value: 4 }
      ] }
    });
    w2.App.reviewRpgStatusProposal(w2.message);
    return tickAll().then(function () {
      var raw = w2.seen.sheets[0].opts.body, body = textOf(raw);
      ok('the review shows the rank change, not a Lv change', /\(8 → 12 XP · E → D\)/.test(body),
        find(/\(8 → 12[^)]*\)/, body));
      ok('the review names the rank letters it uses', /Rank letters: E, D, C, B, A, S/.test(body),
        find(/Skill levels[^<]{0,160}/, body));
    });
  });
}

function searchSection() {
  console.log('\nlist search: a find box shows the matching lines without editing the box');
  var skBox = node({ value: '' }), skOut = node();
  var skTa = node({ value: 'Swordsmanship\nTracking\nFirst aid\nClimbing' });
  var w = world({
    status: { enabled: true, level: '1', xp: 0, xpToNext: 100, rule: 'manual', attributes: {}, skills: ['Swordsmanship', 'Tracking', 'First aid', 'Climbing'], inventory: ['Iron sword', 'Torch ×2'], notes: ['A clue', 'Find the key'], declined: [], suggestionsEnabled: true },
    nodes: { '#rpg-search-skills': skBox, '#rpg-search-skills-out': skOut, '#rpg-skills': skTa }
  });
  w.App.rpgStatusSheet('s1');
  return tickAll().then(function () {
    var raw = w.seen.sheets[0].opts.body;
    ok('Skills, Inventory and Notes each get a find box',
      /id="rpg-search-skills"/.test(raw) && /id="rpg-search-inventory"/.test(raw) && /id="rpg-search-notes"/.test(raw));
    skBox.value = 'track';
    skBox.oninput();
    ok('a find shows the count and the matching line',
      skOut.textContent === '1 of 4 lines match: Tracking', JSON.stringify(skOut.textContent));
    ok('and it does not edit the list box', skTa.value === 'Swordsmanship\nTracking\nFirst aid\nClimbing', JSON.stringify(skTa.value));
    skBox.value = 'zzz';
    skBox.oninput();
    ok('a find with no hit says so', /No line matches/.test(skOut.textContent) && /zzz/.test(skOut.textContent), skOut.textContent);
    skBox.value = '';
    skBox.oninput();
    ok('an empty find clears the result', skOut.textContent === '', JSON.stringify(skOut.textContent));
  });
}

Promise.resolve().then(sheetSection).then(reviewSection).then(pickSection).then(quickSection).then(skillSection).then(skillReviewSection).then(undoSection).then(checkSection).then(autoSection).then(templateSection).then(cardCurveSection).then(skillRankSection).then(searchSection).then(refusalSection).then(logSection).then(menuSection).then(function () {
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (fail) process.exit(1);
}).catch(function (e) {
  console.log('FAIL (threw): ' + ((e && e.stack) || e));
  process.exit(1);
});
