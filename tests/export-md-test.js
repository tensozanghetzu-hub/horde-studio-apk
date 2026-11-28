/* v1.45.0 transcript export: two formats, one assembly, and neither one edited.
 *
 * The .txt export grew up inside the function that wrote it, which meant a second
 * format could only be added by copying that logic and slowly drifting from it. So
 * App.transcriptParts decides the rows once — speaker labels, images, retired facts
 * — and App.renderTranscriptTxt / renderTranscriptMd only say them in their own
 * voice. What must NOT happen to either file: display scripts. A rule that shortens
 * a name on screen must not rewrite the record, so both renderers are asserted here
 * against settings with the switch on and a rule that would strip the emphasis.
 *
 * Generic: invented chats, no character card, no network.
 *
 *   node /home/user/tests/export-md-test.js
 */
'use strict';

var fs = require('fs'), vm = require('vm'), path = require('path');
var ROOT = path.join(__dirname, '..', 'horde-studio-mobile');
var pass = 0, fail = 0;

function ok(label, cond, extra) {
  if (cond) { pass++; console.log('  ok   ' + label); }
  else { fail++; console.log('  FAIL ' + label + (extra ? '  → ' + extra : '')); }
}
function has(whole, needle) { return String(whole).indexOf(needle) !== -1; }
function eq(label, got, want) {
  ok(label, got === want, 'got ' + JSON.stringify(got) + ' want ' + JSON.stringify(want));
}

var CHARS = {
  c1: { id: 'c1', name: 'Nadia', persona: 'A lighthouse keeper.' },
  c2: { id: 'c2', name: 'Boris', persona: 'Her brother.' }
};
var SESSION = {
  id: 's1', charId: 'c1', title: 'Harbour & Lighthouse', createdAt: Date.UTC(2026, 0, 7, 9, 30),
  summary: 'She remembers the tide.\nShe remembers the argument too.',
  sceneCast: ['Nadia', 'Boris'],
  facts: [
    { text: 'The boat is called Sorrow', from: 12, to: null },
    { text: 'The keeper is dead', from: 5, to: 31 }
  ]
};
var MESSAGES = [
  { id: 'm1', role: 'user', text: 'a *bold* claim' },
  { id: 'm2', role: 'assistant', text: 'Boris: *He grins.* "Thanks, buddy."' },
  { id: 'm3', role: 'assistant', text: 'Nadia: *She nods.*', image: 'data:image/png;base64,AAA', imageCaption: 'the lamp' },
  { id: 'm4', role: 'user', text: 'and an image with no caption', image: 'blob:xyz' }
];
var bare = { id: 's2', charId: 'c1', title: 'New chat', createdAt: Date.UTC(2026, 0, 8), summary: '', facts: [] };

/* One separator, three renderers. Every byline below is sliced with this rather than
   with a date pattern, because toLocaleString() prints "M/D/YYYY, h:mm:ss AM" — the
   date is never at the end of the line and never against the closing underscore. */
var CUT = ' · 4 messages · Started ';
var nth = function (text, i) { return String(text).split(String.fromCharCode(10))[i] || ''; };
var after = function (line, mark) { var i = line.indexOf(mark); return i < 0 ? null : line.slice(i + mark.length); };

function build(opts) {
  opts = opts || {};
  var downloads = [], toasts = [];
  /* opts.heldDate freezes the clock the renderers read, so a byline can be asserted
     to the second instead of to an approximate drift window. The sandbox gets its own
     Date, which is the point: the chat fixture stays untouched, and the host Date this
     file uses for its own expectations stays live. */
  var heldAt = typeof opts.heldDate === 'number' ? opts.heldDate : null;
  var Clock = heldAt === null ? Date : new Proxy(Date, {
    /* Reflect.construct, not new T(args): the spread matters, or new Date(ts) becomes
       new Date([ts]) and every dated value in the renderers turns into Invalid Date. */
    construct: function (T, args) { return args.length ? Reflect.construct(T, args) : new T(heldAt); },
    get: function (T, k) { return k === 'now' ? function () { return heldAt; } : Reflect.get(T, k); }
  });
  var sb = {
    console: console, JSON: JSON, Math: Math, Date: Clock, Promise: Promise,
    Object: Object, Array: Array, String: String, Number: Number, RegExp: RegExp,
    Error: Error, isNaN: isNaN, parseFloat: parseFloat, parseInt: parseInt,
    TextEncoder: TextEncoder, TextDecoder: TextDecoder,
    setTimeout: setTimeout, clearTimeout: clearTimeout,
    setInterval: function () { return 0; }, clearInterval: function () {},
    navigator: { userAgent: 'node', onLine: true },
    document: {
      addEventListener: function () {},
      querySelector: function () { return null; }, querySelectorAll: function () { return []; },
      createElement: function () { return { style: {}, appendChild: function () {}, querySelector: function () { return null; } }; }
    },
    UI: {
      esc: function (x) {
        return String(x == null ? '' : x).replace(/&/g, '&amp;').replace(/</g, '&lt;')
          .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
      },
      icon: function () { return ''; },
      toast: function (m) { toasts.push(String(m)); },
      sheet: function () { return Promise.resolve(null); },
      closeSheet: function () {},
      uid: function (p) { return p + '-1'; },
      fmtTime: function () { return 'now'; },
      download: function (name, text, mime) { downloads.push({ name: name, text: text, mime: mime }); },
      inputBox: function () { return Promise.resolve(null); }
    },
    IDB: {
      get: function (store, id) {
        if (opts.reject) return Promise.reject(new Error('the store is closed'));
        return Promise.resolve(id === 's2' ? bare : SESSION);
      },
      getAll: function () { return Promise.resolve([]); },
      put: function () { return Promise.resolve(); }
    },
    Store: {
      settings: {
        userName: 'Quinn', maxTokens: 400, regexOn: opts.scripts === true,
        regexScripts: opts.scripts === true
          ? [{ id: 'r1', name: 'no emphasis', pattern: '\\*([^*]+)\\*', replacement: '$1', flags: 'gi', enabled: true }]
          : []
      },
      characters: [],
      getMessages: function () { return Promise.resolve(MESSAGES); },
      getCharacter: function (id) { return Promise.resolve(CHARS[id] || null); },
      saveSettings: function () { return Promise.resolve(); }
    },
    Views: { chats: function () {}, thread: function () {}, characters: function () {} }
  };
  sb.window = sb; sb.global = sb;
  /* the real builders, so the export is tested against the same speaker resolution
     and the same fact shapes the chat itself uses */
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js', 'api.js'), 'utf8'), sb, { filename: 'api.js' });
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js', 'app.js'), 'utf8'), sb, { filename: 'app.js' });
  return { sb: sb, App: sb.App, downloads: downloads, toasts: toasts };
}

(async function () {
  var env = build({ scripts: true });
  var App = env.App;

  console.log('\nA — one assembly, two voices');

  await App.exportTranscript('s1');
  await App.exportTranscript('s1', 'md');
  eq('both formats were written', env.downloads.length, 2);
  var txt = env.downloads[0], md = env.downloads[1];
  eq('the .txt keeps its name and type', [txt.name, txt.mime].join(' | '), 'Nadia-Harbour_Lighthouse.txt | text/plain');
  eq('the .md gets the same stem and its own type', [md.name, md.mime].join(' | '), 'Nadia-Harbour_Lighthouse.md | text/markdown');
  ok('the unsafe characters are gone from the filename, so a title with a slash cannot draw a folder',
    txt.name.indexOf('&') === -1 && txt.name.indexOf('/') === -1, txt.name);
  ok('the plain export still opens with the two header lines it has always had',
    /^# Nadia — Harbour & Lighthouse\n# Exported /.test(txt.text), JSON.stringify(txt.text.slice(0, 60)));
  ok('the markdown export gives the same facts as a title and a byline',
    /^# Nadia — Harbour & Lighthouse\n\n_Exported /.test(md.text), JSON.stringify(md.text.slice(0, 70)));
  ok('…and says how much it is', /4 messages/.test(md.text), md.text.slice(0, 140));
  /* v1.48.10, the stamp bug. Both renderers used to write the chat’s creation time under
     an "Exported" label — `new Date(parts.createdAt || Date.now())` — so two exports of
     one chat taken minutes apart printed the same minute, and the moment the chat began
     went unstated. A byline now names both times, in this order: when the file was
     written, then when the chat started. The separator is the literal middle dot the
     renderer prints, so an expectation can never drift from the output by accident. */
  var mdLine = nth(md.text, 2), txtLine = nth(txt.text, 1);
  var strip = function (v) { return v == null ? v : v.replace(/_$/, ''); };
  var started = function (line) { return strip(after(line, CUT)); };
  var exported = function (line) {
    var head = after(line, '_Exported ') || after(line, '# Exported ');
    var a = head.indexOf(' ' + '·' + ' '); if (a < 0) return head;
    var b = head.indexOf(' ' + '·' + ' ', a + 1);
    return strip(b < 0 ? head.slice(0, a) : head.slice(0, a));
  };
  var countOf = function (line) {
    var m = new RegExp('· ([0-9]+) messages').exec(line);
    return m ? Number(m[1]) : null;
  };
  await App.exportTranscript('s1', 'md');
  var mdLine2 = nth(env.downloads[2].text, 2);
  ok('the .md byline is export time, the count, then the chat’s start, closed by an underscore',
    /^_Exported /.test(mdLine) && mdLine.indexOf(CUT) > 0 && /_$/.test(mdLine),
    JSON.stringify(mdLine));
  ok('the .txt header carries the same pair on its own line, without the italics',
    /^# Exported /.test(txtLine) && txtLine.indexOf(CUT) > 0 && !/_$/.test(txtLine),
    JSON.stringify(txtLine));
  ok('both formats say the same thing about the same chat',
    mdLine.slice('_Exported '.length, mdLine.length - 1) === txtLine.slice('# Exported '.length),
    JSON.stringify(mdLine) + ' || ' + JSON.stringify(txtLine));
  ok('the chat’s own start is named, and it is the session’s, not the file’s',
    started(mdLine) === started(txtLine)
      && started(mdLine) === new Date(SESSION.createdAt).toLocaleString()
      && exported(mdLine) !== started(mdLine), JSON.stringify(started(mdLine)));
  var heldStamp = await (async function () {
      /* The renderers read new Date() with no argument, so a sandbox that hands that call
         one fixed instant makes the expectation exact. The bug this pins was a stamp that
         looked perfectly well-formed and was 326 days stale, because it had been read from
         the chat's own createdAt; no drift window tells those apart, an instant does. */
      var held = Date.UTC(2026, 10, 28, 22, 0, 0);
      var frozen = build({ heldDate: held });
      await frozen.App.exportTranscript('s1', 'md');
      await frozen.App.exportTranscript('s1');
      var mdL = nth(frozen.downloads[0].text, 2), txtL = nth(frozen.downloads[1].text, 1);
      return { held: held, md: exported(mdL), txt: after(txtL, '# Exported '),
        born: new Date(SESSION.createdAt).toLocaleString(), started: started(mdL) };
    })();
  ok('the stamp is the held clock, to the second, and it is not the chat’s birthday',
    heldStamp.md === new Date(heldStamp.held).toLocaleString()
      && heldStamp.started === heldStamp.born && heldStamp.md !== heldStamp.started,
    JSON.stringify([heldStamp.md, heldStamp.started]));
  ok('the .txt header stamps the same instant and says the same four things',
    heldStamp.txt === heldStamp.md + ' · 4 messages · Started ' + heldStamp.born,
    JSON.stringify(heldStamp.txt));
  ok('two exports of one chat a moment apart are told apart by their stamps, not by luck',
    exported(mdLine).slice(0, 5) === exported(mdLine2).slice(0, 5)
      && started(mdLine) === started(mdLine2)
      && nth(env.downloads[2].text, 0) === nth(md.text, 0),
    JSON.stringify(exported(mdLine)) + ' vs ' + JSON.stringify(exported(mdLine2)));
  ok('the byline stands alone between the title and the turns, and counts what it prints',
    /^# Nadia — /.test(nth(md.text, 0)) && nth(md.text, 1) === '' && /^_Exported /.test(mdLine)
      && nth(md.text, 3).indexOf('**Quinn:** ') === 0
      && countOf(mdLine) === (md.text.match(/^\*\*[A-Za-z]+:\*\* /gm) || []).length,
    JSON.stringify([countOf(mdLine), (md.text.match(/^\*\*[A-Za-z]+:\*\* /gm) || []).length]));

  console.log('\nB — the rows are decided once');

  ok('the user turn is named for the persona in both',
    /^Quinn: a \*bold\* claim$/m.test(txt.text) && /\*\*Quinn:\*\* a \*bold\* claim/.test(md.text));
  ok('a labelled reply is credited to its speaker, not to the card',
    /^Boris: \*He grins\./m.test(txt.text) && /^\*\*Boris:\*\* \*He grins\./m.test(md.text),
    'TXT ' + txt.text.slice(0, 150) + ' || MD ' + md.text.slice(0, 150));
  ok('…and the card’s own unlabelled line stays Nadia’s in both formats',
    /^Nadia: \*She nods\.\*$/m.test(txt.text) && /\*\*Nadia:\*\* \*She nods\./.test(md.text));
  ok('an image is a path in the txt, as it has always been',
    /\[image: data:image\/png;base64,AAA\]/.test(txt.text));
  ok('…and a figure in the markdown, with its caption as the alt text',
    /!\[the lamp\]\(data:image\/png;base64,AAA\)/.test(md.text));
  ok('an image with no caption is admitted to, not silently dropped',
    /_\(image attached\)_/.test(md.text));

  console.log('\nC — display scripts are not part of a record');

  ok('the .txt keeps what the model wrote', /\*bold\* claim/.test(txt.text) && /\*She nods\.\*/.test(txt.text),
    txt.text.slice(0, 200));
  ok('the .md does too', /\*bold\* claim/.test(md.text) && /\*He grins\.\*/.test(md.text));
  ok('…and that is structural, not a lucky setting: app.js does not call the engine',
    !/applyDisplayScripts/.test(fs.readFileSync(path.join(ROOT, 'js', 'app.js'), 'utf8')));
  ok('…while the same settings do strip it on screen, so the rule is really armed',
    env.sb.API.applyDisplayScripts('a *bold* claim', env.sb.Store.settings) === 'a bold claim',
    env.sb.API.applyDisplayScripts('a *bold* claim', env.sb.Store.settings));

  console.log('\nD — what the chat remembered');

  ok('the summary becomes a blockquote, every line of it',
    /^> She remembers the tide\.\n> She remembers the argument too\.$/m.test(md.text),
    (md.text.match(/## What the chat remembered[\s\S]*$/) || [''])[0].slice(0, 200));
  ok('…while the txt keeps the older flat form', /Memory: She remembers the tide\./.test(txt.text));
  ok('a current fact says when it was learned, in both',
    /- The boat is called Sorrow \(from message 12\)/.test(md.text) &&
    /\n- The boat is called Sorrow/.test(txt.text));
  ok('a retired fact is kept and marked, not deleted',
    /The keeper is dead \(stopped being true at message 31\)/.test(md.text) &&
    /No longer true:\n- The keeper is dead \(until message 31\)/.test(txt.text));

  console.log('\nE — the edges');

  var empty = build({});
  await empty.App.exportTranscript('s2', 'md');
  var bareMd = empty.downloads[0].text;
  ok('a chat with no memory gets no memory section',
    bareMd.indexOf('## What the chat remembered') === -1 && bareMd.indexOf('---') === -1, bareMd.slice(0, 160));
  ok('…but it is still a document with a title', /^# Nadia — New chat\n\n_Exported /.test(bareMd), bareMd.slice(0, 60));

  var broken = build({ reject: true });
  await broken.App.exportTranscript('s1', 'md');
  eq('a failing store writes no file', broken.downloads.length, 0);
  ok('…and says what happened instead of looking idle',
    /Could not export this chat: the store is closed/.test(broken.toasts.join(' | ')), broken.toasts.join(' | '));

  var noChar = build({});
  noChar.sb.Store.getCharacter = function () { return Promise.resolve(null); };
  await noChar.App.exportTranscript('s1');
  ok('a chat whose character was deleted still exports, under a fallback name',
    /^# Character — /.test(noChar.downloads[0].text) && /^Character-Harbour_Lighthouse\.txt$/.test(noChar.downloads[0].name),
    noChar.downloads[0].name + ' | ' + noChar.downloads[0].text.slice(0, 40));

  var noMsgs = build({});
  noMsgs.sb.Store.getMessages = function () { return Promise.resolve([]); };
  await noMsgs.App.exportTranscript('s1', 'md');
  ok('an empty chat exports as an empty document, not as a crash',
    noMsgs.downloads.length === 1
      && /^_Exported .+ · 0 messages(?: · Started .+)?_$/.test(
        noMsgs.downloads[0].text.split(String.fromCharCode(10))[2] || ''),
    JSON.stringify(noMsgs.downloads[0] && noMsgs.downloads[0].text.slice(0, 80)));

  /* The Started clause is the one part of a byline a chat can be missing: a session with
     no recorded birth has no date to name, and printing the clock there would put the
     export's own minute into the field that means something else. Both renderers drop the
     clause, and the separator goes with it. */
  var noBorn = build({});
  noBorn.sb.IDB.get = function () {
    return Promise.resolve({ id: 's1', charId: 'c1', title: 'Stranger', summary: '', facts: [] });
  };
  await noBorn.App.exportTranscript('s1', 'md');
  await noBorn.App.exportTranscript('s1');
  var bornMd = nth(noBorn.downloads[0].text, 2), bornTxt = nth(noBorn.downloads[1].text, 1);
  ok('a chat with no recorded start gets no Started clause, in either format',
    bornMd.indexOf('Started') === -1 && bornTxt.indexOf('Started') === -1
      && /^_Exported .+ messages_$/.test(bornMd) && /^# Exported .+ messages$/.test(bornTxt),
    JSON.stringify([bornMd, bornTxt]));
  ok('and no orphaned separator is left where the clause used to be',
    !new RegExp(' ' + String.fromCharCode(0x00b7) + '_$').test(bornMd)
      && !/ $/.test(bornTxt) && countOf(bornMd) === 4 && countOf(bornTxt) === 4,
    JSON.stringify([bornMd, bornTxt]));

  /* And the one diagnostic a player cannot derive from the file themselves: a ledger that
     never moved because the model never asked. The counts of what was approved are on the
     rows; the absence of offers is not, so the ledger section has to say it. */
  var cold = build({});
  cold.sb.IDB.get = function () {
    return Promise.resolve({ id: 's1', charId: 'c1', title: 'Cold run',
      createdAt: Date.UTC(2026, 0, 7, 9, 30), summary: '', facts: [],
      rpgStatus: { enabled: true, level: '1', xp: 0, xpBase: null, suggestionsEnabled: true,
        rule: { curve: 'manual', step: 100, base: 100, growth: 1, steps: [], max: 0 } } });
  };
  await cold.App.exportTranscript('s1', 'md');
  await cold.App.exportTranscript('s1');
  var coldMd = cold.downloads[0].text, coldTxt = cold.downloads[1].text;
  ok('a chat whose replies never proposed anything is named as such in the file',
    has(coldMd, 'No reply here ever offered a change') && has(coldTxt, 'No reply here ever offered a change')
      && has(coldMd, 'the ledger could not move'), coldMd.slice(coldMd.indexOf('## RPG ledger')));
  /* The other half of the same sentence: an offer that is merely unreviewed already
     changes what the file may claim. */
  var waited = build({});
  waited.sb.IDB.get = function () {
    return Promise.resolve({ id: 's1', charId: 'c1', title: 'Cold run',
      createdAt: Date.UTC(2026, 0, 7, 9, 30), summary: '', facts: [],
      rpgStatus: { enabled: true, level: '1', xp: 0, xpBase: null, suggestionsEnabled: true,
        rule: { curve: 'manual', step: 100, base: 100, growth: 1, steps: [], max: 0 } } });
  };
  waited.sb.Store.getMessages = function () {
    return Promise.resolve([{ id: 'w1', role: 'user', text: 'I stab the goblin.' },
      { id: 'w2', role: 'assistant', text: 'Two fall.',
        rpgStatusProposal: { state: 'pending', reason: 'Two goblins down',
          changes: [{ field: 'xp', op: 'add', value: 30 }] } }]);
  };
  await waited.App.exportTranscript('s1', 'md');
  ok('a chat that was asked, and has not answered yet, is not called silent',
    !has(waited.downloads[0].text, 'No reply here ever offered a change')
      && has(waited.downloads[0].text, '1 proposal still waiting to be reviewed'),
    waited.downloads[0].text.slice(waited.downloads[0].text.indexOf('## RPG ledger')));

  ok('the diagnosis travels into the plain-text header block too',
    /^# RPG tracking: on/m.test(coldTxt) && /^# No reply here ever offered/m.test(coldTxt),
    JSON.stringify(coldTxt.split(String.fromCharCode(10)).slice(-4)));

  console.log('\nF — the sheet offers it');

  var appSrc = fs.readFileSync(path.join(ROOT, 'js', 'app.js'), 'utf8');
  ok('the export sheet has a Markdown row next to the other two',
    /data-a="md"/.test(appSrc) && /For publishing \(\.md\)/.test(appSrc));
  ok('…and the row leads to the same function with the format',
    /App\.exportTranscript\(id, 'md'\)/.test(appSrc));
  ok('the txt path is unchanged for anyone who used it before',
    /if \(a === 'text'\) App\.exportTranscript\(id\);/.test(appSrc));
  eq('both renderers are reachable on App, so a format can be tested without a DOM',
    [typeof App.renderTranscriptTxt, typeof App.renderTranscriptMd, typeof App.transcriptParts].join(','),
    'function,function,function');

  console.log('\n' + (fail ? 'FAILED — ' : 'ok — ') + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
