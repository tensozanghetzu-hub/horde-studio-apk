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
 *   node /home/user/tests/rpg-progression-test.js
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
function fakeBody(values) {
  values = values || {};
  var toggles = {};
  return {
    querySelectorAll: function () { return []; },
    querySelector: function (sel) {
      var id = String(sel).replace(/^#/, '');
      var v = values[id];
      if (v && typeof v === 'object' && 'on' in v) {
        if (!toggles[id]) toggles[id] = {
          classList: {
            contains: function () { return !!v.on; },
            toggle: function (cls, on) { v.on = !!on; }
          }
        };
        return toggles[id];
      }
      return { value: v === undefined ? '' : v, textContent: String(v === undefined ? '' : v) };
    }
  };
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
  var seen = { sheets: [], toasts: [], put: [], msgUpdate: [] };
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
        var entry = { opts: o, resolve: null };
        seen.sheets.push(entry);
        if (typeof o.onMount === 'function') o.onMount(fakeBody(opts.values || {}), function () {});
        return new Promise(function (res) { entry.resolve = res; });
      },
      toast: function (t) { seen.toasts.push(t); },
      esc: function (s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); },
      icon: function () { return ''; },
      confirm: function () { return Promise.resolve(true); }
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
  entry.resolve(v);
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
    ok('the review shows the proposed change', /\+500 XP/.test(body), body.slice(0, 200));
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

Promise.resolve().then(sheetSection).then(reviewSection).then(refusalSection).then(logSection).then(menuSection).then(function () {
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (fail) process.exit(1);
}).catch(function (e) {
  console.log('FAIL (threw): ' + ((e && e.stack) || e));
  process.exit(1);
});
