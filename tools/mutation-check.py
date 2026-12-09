#!/usr/bin/env python3
"""Mutation check: prove the tests can fail.

A test that cannot be broken is not a test. Each entry below is a deliberate,
tiny break to shipped source, and the suites named beside it MUST go red with
that break in place. A break that everything passes is a check that is checking
nothing — which is how a switch that was supposed to ship off, a bound nobody
reads, and a screen that tells the author something the engine did not do all
get released.

Run from the repo root:

    python3 tools/mutation-check.py           # every entry (a couple of minutes)
    python3 tools/mutation-check.py --list    # names only
    python3 tools/mutation-check.py --only regex

An entry is (name, file, find, replace, [suites]). `file` is a name in
`horde-studio-mobile/js/`, or a repo-root path with a slash in it —
`apk-build/src/…/MainActivity.java` — for the few checks that reach the wrapper.
`find` has to occur exactly once in the file: that is also what keeps this list honest as the source moves,
because a stale anchor is reported as ANCHOR rather than the mutation quietly
replacing nothing. `tests/mutation-harness-test.js` re-runs those anchor checks
and the suite-name checks on every sweep, so this file cannot rot in silence.

Add to it with every release: for each check you write, break the thing it
guards and show it fails. That is the whole quality bar for this repo.
"""
import json
import os
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JS = os.path.join(ROOT, 'horde-studio-mobile', 'js')
TESTS = os.path.join(ROOT, 'tests')

MUTATIONS = [
    # ---- v1.48.33: "scored" means a rule names a number, and a refusal names a deed ----
    ('the enumeration of scoring events is left unbounded again, so scenery reads as scoreable',
     'api.js',
     " and SCORED here means the rule states a number for THIS kind of event, because an event-shaped moment "
     "with no number under it is scenery: crossing a floor, arriving, walking into a room, looking, waiting, "
     "weather and talk earn nothing however grand the room is \u2014 ",
     '',
     ['rpg-status-test.js']),
    ('a refusal is sent back to the model as an amount only, which is how +25 answered a refused +30',
     'api.js',
     "return d && d.reason ? d.label + ' for ' + d.reason : (d && d.label) || '';",
     "return d && d.label;",
     ['rpg-progression-test.js']),
    ('refusals fold on the amount alone again, so a dismissed traversal overwrites a dismissed kill',
     'api.js',
     "var key = label.toLowerCase() + '@@' + why.toLowerCase().slice(0, 40);",
     "var key = label.toLowerCase();",
     ['rpg-progression-test.js']),
    ('the re-pricing sentence is dropped, so the number is all the model is told',
     'api.js',
     ". A refusal names the deed as much as the number: a row for that deed was refused, so that deed earns "
     "no row, and re-pricing it at another number, or carrying it inside a larger row, is the same offer: do not "
     "propose that deed again in any form.",
     '',
     ['rpg-progression-test.js']),
    # ---- v1.48.32: which reply carries a row is the contract, not the scene -------------
    ('the ask stops naming the reply that earns the row, so a later collection reply may carry it',
     'api.js',
     "WHICH reply is not: the block belongs to the reply that narrates the event, so do not carry a row forward to a later reply that only counts, collects or sells what this one already settled. ",
     "",
     ['rpg-status-test.js']),
    # ---- v1.48.31: a fact the ceiling cuts has to say so --------------------------------
    ('the read-time repair is switched off, and stored 200-slices dangle again',
     'api.js',
     "if (s.length !== CHAT_FACT_TEXT_MAX) return s;",
     "if (true) return s;",
     ['chatfacthistory-test.js']),
    ('the dangling connector survives the cut — "…and a " comes back',
     'api.js',
     "while (CHAT_FACT_DANGLING.test(cut)) cut = cut.replace(CHAT_FACT_DANGLING, '');",
     "while (false) cut = cut.replace(CHAT_FACT_DANGLING, '');",
     ['chatfacthistory-test.js']),
    ('the writer stores the raw slice again, unmarked, exactly as the old build did',
     'api.js',
     "var text = chatClipFact((raw && raw.text) || raw);",
     "var text = String((raw && raw.text) || raw || '').replace(/\\s+/g, ' ').trim().slice(0, 200);",
     ['chatfacthistory-test.js']),
    ('the writer stops clipping at all, and long facts grow past the ceiling they are asserted at',
     'api.js',
     "if (!s || (!forceCut && s.length <= CHAT_FACT_TEXT_MAX)) return s;",
     "if (!s || s.length <= CHAT_FACT_TEXT_MAX * 4) return s;",
     ['chatfacthistory-test.js']),
    # ---- v1.48.30: skills and attributes join the bag's rules ---------------------------
    ('names stop folding — `Strength` and `strength` are two stats again',
     'api.js',
     "return String(name === undefined || name === null ? '' : name).replace(/\\s+/g, ' ').trim().toLowerCase();",
     "return String(name === undefined || name === null ? '' : name);",
     ['rpg-status-test.js', 'card-rpg-doc-test.js']),
    ('the `attributes add` bound is widened, and `1.5` becomes half a point of Strength',
     'api.js',
     "var delta = /^[+-]?\\d+$/.test(String(c.value).trim()) ? Number(String(c.value).trim()) : null;",
     "var delta = /^.+/.test(String(c.value).trim()) ? Number(String(c.value).trim()) : null;",
     ['rpg-status-test.js']),
    ('the held stat is added to without checking it is a number, and `wary` + 2 is `NaN`',
     'api.js',
     "} else if (!/^\\s*[+-]?\\d+\\s*$/.test(String(attrs[heldKey] || ''))) {",
     "} else if (false) {",
     ['rpg-status-test.js']),
    ('the clamp goes quiet again — a total trimmed to 1000000 with nothing said',
     'api.js',
     "if (fit !== sum) dropped.push(",
     "if (false) dropped.push(",
     ['rpg-status-test.js', 'card-rpg-doc-test.js']),
    ('a `skills remove` of an unheld skill stops being narrated — the inventory theft shape',
     'api.js',
     "if (skAt === -1) dropped.push(rpgChangeLabel(c) + ' \u2014 the ledger holds no such skill",
     "if (skAt === -2) dropped.push(rpgChangeLabel(c) + ' \u2014 the ledger holds no such skill",
     ['rpg-status-test.js']),
    ('a duplicate `skills add` is swallowed instead of answered',
     'api.js',
     "else dropped.push(rpgChangeLabel(c) + ' \u2014 the ledger already counts ",
     "else if (skAt < -1) dropped.push(rpgChangeLabel(c) + ' \u2014 the ledger already counts ",
     ['rpg-status-test.js', 'card-rpg-doc-test.js']),
    ('the parser stops accepting `attributes add` — the row the doc promises goes silent',
     'api.js',
     "field === 'attributes' && (op === 'set' || op === 'add' || op === 'remove')",
     "field === 'attributes' && (op === 'set' || op === 'remove')",
     ['rpg-status-test.js', 'card-rpg-doc-test.js']),
    ('the Attributes box stops stripping list markers, and `- Strength` is a stat name',
     'app.js',
     "return String(line || '').replace(/^\\s*(?:[-*\u2022]|\\d+[.)])\\s*/, '').trim();",
     "return String(line || '').trim();",
     ['rpg-status-test.js']),
    ('the unreadable-line check only catches empty lines, and a lost stat is a save again',
     'app.js',
     "if (!t || rpgAttrPair(t)) return;",
     "if (!t) return;",
     ['rpg-status-test.js']),
    ('the clipped-line count always says zero, whatever the cap ate',
     'app.js',
     "return n > cap ? n - cap : 0;",
     "return 0;",
     ['rpg-status-test.js']),
    ('a raise is labelled like an overwrite — the player sees an arrow to a total',
     'app.js',
     "return (dv.charAt(0) === '-' ? 'Lower ' : 'Raise ') + change.key + ' by ' + dv.replace(/^[+-]/, '');",
     "return change.key + ' \u2192 ' + change.value;",
     ['rpg-status-test.js']),
    # ---- v1.48.29: a spend you approve has to show its remainder ------------------------
    ('a `×0` is rounded up, so a zero either adds an item or takes one',
     'api.js',
     'if (want.count <= 0) {',
     'if (false) {',
     ['rpg-status-test.js', 'card-rpg-doc-test.js']),

    ('the review sheet stops showing what a bag row leaves behind',
     'app.js',
     "left + ' left in the bag'",
     "left + ' in the bag'",
     ['rpg-status-test.js', 'card-rpg-doc-test.js']),

    ('the stack readers stop being exported, leaving the UI to count on its own',
     'api.js',
     'rpgStack: rpgStack, rpgStacks: rpgStackList,',
     'rpgStack: rpgStack,',
     ['rpg-status-test.js']),

    ('the one-unit spend hint disappears from the approval the player is about to make',
     'app.js',
     "' (a plain name spends one; ",
     "' (",
     ['rpg-status-test.js']),

    ('an award that does reach the bag also swears it is untouched',
     'app.js',
     'if (!touchesBag && bag.length) {',
     'if (bag.length) {',
     ['rpg-status-test.js']),

    ('the bag named in that promise is listed without its counts',
     'app.js',
     "bag.map(function (e) { return esc(e.name) + (e.count > 1 ? ' \\u00d7' + e.count : ''); }).join(', ')",
     "bag.map(function (e) { return esc(e.name); }).join(', ')",
     ['rpg-status-test.js']),

    ('an award that carries XP loses every other change from the log line',
     'api.js',
     'if (rest) bits.push(rest);',
     'if (false && rest) bits.push(rest);',
     ['rpg-status-test.js']),

    ('the XP part is printed twice instead of stripped from the label',
     'api.js',
     "var rest = String(e.label).replace(/^\\s*[+-]?\\d+\\s*XP[,]?\\s*/, '');",
     'var rest = String(e.label);',
     ['rpg-status-test.js']),

    # ---- v1.48.28: an inventory line counts, it is not a set member ------------------
    ('a second copy of an item you hold is dropped instead of counted',
     'api.js',
     'inv[at] = { name: inv[at].name, count: Math.min(1000000, inv[at].count + held) };',
     'inv[at] = { name: inv[at].name, count: inv[at].count };',
     ['rpg-status-test.js']),

    ('an explicit count in an add is ignored',
     'api.js',
     'inv.push({ name: want.name, count: held });',
     'inv.push({ name: want.name, count: 1 });',
     ['rpg-status-test.js']),

    ('a remove takes the whole stack whatever it said',
     'api.js',
     'var left = inv[at].count - held;',
     'var left = 0;',
     ['rpg-status-test.js']),

    ('selling an item the ledger never held stays unreported',
     'api.js',
     "' — the ledger holds no such item, so nothing was taken out'",
     "''",
     ['rpg-status-test.js']),

    ('an emptied stack is left behind at zero instead of cleared',
     'api.js',
     'if (left > 0) inv[at] = { name: inv[at].name, count: left };',
     'if (left >= 0) inv[at] = { name: inv[at].name, count: left };',
     ['rpg-status-test.js']),

    ('counted lines stop being folded on read',
     'api.js',
     'out.inventory = rpgStackList(out.inventory).map(function (e) { return rpgStackEntry(e.name, e.count); });',
     'out.inventory = out.inventory.map(function (x) { return String(x).trim(); });',
     ['rpg-status-test.js']),

    ('a zero count is refused in either direction, not only when adding',
     'api.js',
     "if (want.count <= 0) {",
     'if (false) {',
     ['rpg-status-test.js', 'card-rpg-doc-test.js']),

    # ---- v1.48.27: the cap paces, it does not tax ---------------------------------
    ('a capped turn throws the remainder away instead of holding it',
     'api.js',
     'next.xpBank = owed - payout + (asked - now);',
     'next.xpBank = 0;',
     ['rpg-status-test.js']),

    ('a turn under its cap never pays out what the bank is holding',
     'api.js',
     'var payout = (room && owed && (owed > 0 ? sign > 0 : sign < 0))',
     'var payout = (false && owed && (owed > 0 ? sign > 0 : sign < 0))',
     ['rpg-status-test.js']),

    ('a held reward is spent to soften a penalty',
     'api.js',
     '(owed > 0 ? sign > 0 : sign < 0)',
     '(owed > 0 ? true : true)',
     ['rpg-status-test.js']),

    ('the model is never told a balance exists, so it re-awards the same kills',
     'api.js',
     "if (st.xpBank) lines.push('HELD IN THE LEDGER BANK",
     "if (false) lines.push('HELD IN THE LEDGER BANK",
     ['rpg-status-test.js']),

    ('a ledger with no cap at all keeps being told it owes XP',
     'api.js',
     'if (!rpgLimits(rule, 0).max) out.xpBank = 0;',
     'if (false) out.xpBank = 0;',
     ['rpg-status-test.js']),

    ('the review sheet promises a deletion where the app now defers',
     'app.js',
     'What the ledger will not take from this update: ',
     'The curve will cut this down: ',
     ['rpg-progression-test.js']),

    # ---- v1.48.26: the format must be demonstrated in the transcript, not just commanded ----
    ("the re-attach is switched off, restoring the strip-everything history",
     'api.js',
     "    if (!p || !Array.isArray(p.changes) || !p.changes.length) return '';",
     "    if (true) return '';",
     ['rpg-status-test.js']),

    ("the block rides every assistant row, not just the one that wrote it",
     'api.js',
     "    var p = m.rpgStatusProposal;\n    if (!p || !Array.isArray(p.changes) || !p.changes.length) return '';",
     "    var p = { reason: 'x', changes: [{ field: 'xp', op: 'add', value: 1 }] };\n    if (!p) return '';",
     ['rpg-status-test.js']),

    ("the cut-tail's proposal is dropped again when turns merge",
     'api.js',
     "      if (carriedProp) joined.rpgStatusProposal = carriedProp;",
     "      if (false) joined.rpgStatusProposal = carriedProp;",
     ['rpg-status-test.js']),

    # ---- v1.48.25: a promise to propose later may not stand in for the block ----
    ("a deferred promise counts as a proposal",
     'api.js',
     "Promising to propose it when the next event settles is not proposing it: the app reads the reply you are writing and no other, so a deferred tally survives only if the later reply happens to carry it too. Wherever the ledger owes the player a number, that is the number to write in this reply. ",
     "If you tell the player you will propose it when the next event settles, that counts as proposing it. ",
     ['rpg-status-test.js']),

    ("the reader described as re-reading older replies, so deferral looks safe",
     'api.js',
     "the app reads the reply you are writing and no other",
     "the app keeps every earlier reply open and will pick the tally up later",
     ['rpg-status-test.js']),

    # ---- v1.48.24: the cost sentence must stay a cost, not a wall ----
    ("the wall against re-scoring comes back",
     'api.js',
     "so when the scene settled something, say how much in that same reply. And a player who asks for a tally of turns that went unscored is asking for one now — that is readable and allowed: one block, the amount the missed turns earned. Promising to propose it when the next event settles is not proposing it: the app reads the reply you are writing and no other, so a deferred tally survives only if the later reply happens to carry it too. Wherever the ledger owes the player a number, that is the number to write in this reply.",
     "so when the scene settled something, say how much. A turn left unproposed is a turn no later reply can re-score; a promise to fix that later is all the ledger will ever get.",
     ['rpg-status-test.js']),

    ("the app described as able to count the scene itself",
     'api.js',
     "The app never counts the scene and grants nothing by itself: the ledger learns of the story only through your proposals, so when",
     "The app can grade the scene on your behalf, so when",
     ['rpg-status-test.js']),

    ("the player-requested tally made impossible again",
     'api.js',
     "And a player who asks for a tally of turns that went unscored is asking for one now — that is readable and allowed: one block, the amount the missed turns earned. ",
     "A player who asks for a tally of turns that went unscored is asking for what no reply can give. ",
     ['rpg-status-test.js']),

    # ---- v1.48.23: the exemption must stay a rule about cadence, not a list of one card's words ----
    ("the exemption is re-tuned to one card\u2019s vocabulary",
     'api.js',
     "    return inN >= STANDING_MIN || LEDGER_LINE_RE.test(raw);",
     "    return /chime sounds|translucent window/.test(raw);",
     ['loop-beats-test.js']),

    ("the cadence floor removed, so every repeated line is exempt",
     'api.js',
     "    return inN >= STANDING_MIN || LEDGER_LINE_RE.test(raw);",
     "    return true;",
     ['loop-beats-test.js']),

    ("the ledger test dropped, so a recital is charged as a loop",
     'api.js',
     "    return inN >= STANDING_MIN || LEDGER_LINE_RE.test(raw);",
     "    return inN >= STANDING_MIN;",
     ['loop-beats-test.js']),

    ("the ledger test run on the folded text, which has no colons left",
     'api.js',
     "      if (isStandingDisplay(s.raw, inN)) { exempt++; return; }",
     "      if (isStandingDisplay(s.text, inN)) { exempt++; return; }",
     ['loop-beats-test.js']),

    # ---- v1.48.22: a beat copied from an earlier reply, and a cut reply shown as one turn ----
    ("the fold is turned off, so a cut turn dangles again",
     'api.js',
     "      if (!took) { out.push(m); continue; }",
     "      if (false) { out.push(m); continue; }",
     ['loop-beats-test.js']),

    ("a beat matched against the unsplit reply, so it can never be found",
     'api.js',
     "    var priors = (prevTexts || []).filter(function (x) { return x && String(x).length > 40; });",
     "    var priors = (prevTexts || []).filter(function (x) { return x && String(x).length > 40 && false; });",
     ['loop-beats-test.js']),

    ("the cadence floor set so high that nothing is ever format",
     'api.js',
     "  var STANDING_MIN = 3;             /* recent replies that must carry a line for it to be format */",
     "  var STANDING_MIN = 99;            /* recent replies that must carry a line for it to be format */",
     ['loop-beats-test.js']),

    ("one shared sentence spends two generations",
     'api.js',
     "    return { retry: score >= LOOP_CONTAINMENT || n >= 2, mark: n, exempt: exempt || 0,",
     "    return { retry: score >= LOOP_CONTAINMENT || n >= 1, mark: n, exempt: exempt || 0,",
     ['loop-beats-test.js']),

    ("the fused turn keeps reporting the cut it repaired",
     'api.js',
     "        if (list[j + 1].finishReason) fr = list[j + 1].finishReason;",
     "        if (false) fr = list[j + 1].finishReason;",
     ['loop-beats-test.js']),

    ("no sentence is long enough to be a beat, so nothing is ever found",
     'api.js',
     "      }).filter(function (x) { return x.text.split(' ').length >= 12; });",
     "      }).filter(function (x) { return x.text.split(' ').length >= 99999; });",
     ['loop-beats-test.js']),

    # ---- v1.47.0: card `use_regex`, behind the player's switch ---------------
    ("a card can approve itself (regex gate dropped)",
     'api.js',
     "var patterns = !!(o.regex && e.useRegex === true);",
     "var patterns = (e.useRegex === true);",
     ['lore-card-features-test.js']),

    ("regex keys fall back to plain text when they will not compile",
     'api.js',
     "var hay = raw, matched = keys.filter(function (k) { return k && stands(e, patterns, k, hay, text); });",
     "var hay = raw, matched = keys.filter(function (k) { return k && stands(e, false, k, hay, text); });",
     ['lore-card-features-test.js']),

    ("the exponential-shape refusal is turned off",
     'api.js',
     "if (scriptLooksEvil(src)) out = { re: null, why: 'nested repeat' };",
     "if (false) out = { re: null, why: 'nested repeat' };",
     ['lore-card-features-test.js']),

    ("the Lore readout stops counting entries that asked for patterns",
     'api.js',
     "patternAsked: (entries || []).filter(function (e) { return e && e.useRegex === true; }).length,",
     "patternAsked: 0,",
     ['lore-card-features-test.js']),

    # ---- v1.47.0: recursive_scanning, bounded -------------------------------
    ("the hop ceiling is removed",
     'api.js',
     "var LORE_CHAIN_MAX = 3;",
     "var LORE_CHAIN_MAX = 999;",
     ['lore-card-features-test.js']),

    ("the pool a hop is drawn from is unbounded",
     'api.js',
     "var LORE_CHAIN_FROM = 20;",
     "var LORE_CHAIN_FROM = 999999;",
     ['lore-card-features-test.js']),

    ("a chained entry may out-rank one the chat matched",
     'api.js',
     ": (isChain ? LORE_CHAIN_FROM + isChain : recencyOf(e, patterns, matched.length ? matched : keys)),",
     ": recencyOf(e, patterns, matched.length ? matched : keys),",
     ['lore-card-features-test.js']),

    # ---- v1.47.0: what the store keeps, and what it defaults to -------------
    ("the importer stops mirroring use_regex",
     'store.js',
     "useRegex: e.use_regex,",
     "useRegex: undefined,",
     ['lore-card-features-test.js', 'card-roundtrip-test.js']),

    ("both switches ship on instead of off",
     'store.js',
     "honorCardRegex: false, honorCardRecursion: false,",
     "honorCardRegex: true, honorCardRecursion: true,",
     ['lore-card-features-test.js']),

    # ---- v1.47.0: the screen and the import note ---------------------------
    ("the Lore readout is computed without the player's settings",
     'views.js',
     "stage, API.loreOpts(c, Store.settings));",
     "stage, API.loreOpts(c));",
     ['lore-card-features-test.js', 'lore-stage-test.js']),

    ("a row's own flags no longer earn it a badge line",
     'views.js',
     "r.useRegex || r.patterns || r.chained || r.insertionOrder !== null",
     "r.insertionOrder !== null",
     ['lore-card-features-test.js']),

    ("the import note never mentions regex keys",
     'app.js',
     "if (regexed) {",
     "if (false) {",
     ['import-warnings-test.js']),

    # ---- v1.48.0: coming back to them --------------------------------------
    ("an arrival cannot be counted, only announced",
     'app.js',
     "    VH.arrived(char, count);",
     "    /* VH.arrived(char, count); */",
     ['vhuman-away-test.js']),

    ("the badge survives opening their chat",
     'app.js',
     "if (c && c.vh && (c.vh.unread > 0 || c.vh.unreadAt)) { VH.read(c); App.persistVH(c); }",
     "if (c && c.vh) { App.persistVH(c); }",
     ['vhuman-away-test.js']),

    ("a toast is fired into a screen nobody is looking at",
     'app.js',
     "    else App.notifyAway(char, note);",
     "    else void 0;",
     ['vhuman-away-test.js']),

    ("the notification is built whether or not it was allowed",
     'app.js',
     "    if (window.Notification.permission !== 'granted') return false;",
     "",
     ['vhuman-away-test.js']),

    ("the notify switch turns itself on even when refused",
     'app.js',
     "      var granted = p === 'granted';",
     "      var granted = true;",
     ['vhuman-away-test.js']),

    ("the away switch does not actually gate the clock",
     'app.js',
     "      if ((Store.settings || {}).lifeWhileAway === true) App.lifeTick({ background: true });",
     "      App.lifeTick({ background: true });",
     ['vhuman-away-test.js']),

    ("a background tick redraws screens nobody can see",
     'app.js',
     "    if (!opts.background) {",
     "    if (true) {",
     ['vhuman-away-test.js']),

    ("a zero count becomes an arrival",
     'vhuman.js',
     "      if (!isFinite(n) || !(n > 0)) return vh;",
     "      if (!isFinite(n)) return vh;",
     ['vhuman-away-test.js']),

    ("the unread count can grow without bound",
     'vhuman.js',
     "      vh.unread = Math.min(999, (vh.unread || 0) + n);",
     "      vh.unread = (vh.unread || 0) + n;",
     ['vhuman-away-test.js']),

    ("every arrival rewrites when they first wrote",
     'vhuman.js',
     "      if (!(vh.unread > 0)) vh.unreadAt = Date.now();",
     "      vh.unreadAt = Date.now();",
     ['vhuman-away-test.js']),

    ("a published human carries the publisher's unread state",
     'vhuman.js',
     "      copy.vh.unread = 0; copy.vh.unreadAt = 0; copy.vh.seenAt = 0;",
     "      copy.vh.unreadAt = 0;",
     ['vhuman-away-test.js']),

    ("the away cost switch ships on",
     'store.js',
     "    lifeWhileAway: false,",
     "    lifeWhileAway: true,",
     ['vhuman-away-test.js', 'regex-scripts-test.js']),

    ("the Life card says the hint, and nothing about the messages",
     'views.js',
     "    var unreadLine = VH.unreadLine(vh, UI.fmtTime);",
     "    var unreadLine = '';",
     ['vhuman-away-test.js']),

    ("the Life screen's sentence about the day ignores the setting",
     'views.js',
     "    var away = (Store.settings || {}).lifeWhileAway === true;",
     "    var away = true;",
     ['vhuman-away-test.js']),

    ("every chat of theirs claims the new messages",
     'views.js',
     "        var marks = (c.vh && c.vh.unread > 0 && newestOf[s.charId] === s.id) ? c.vh.unread : 0;",
     "        var marks = (c.vh && c.vh.unread > 0) ? c.vh.unread : 0;",
     ['vhuman-away-test.js']),

    ("the away switch is on the screen but wired to nothing",
     'views.js',
     "    sc.toggle('#t-away', 'lifeWhileAway');",
     "",
     ['vhuman-away-test.js']),

    # ---- v1.48.1: a cast the player vouched for ----------------------------
    ("the one-person-card clear deletes a cast the player typed",
     'app.js',
     "if (session.sceneCast && session.sceneCast.length && !session.castEdited) {",
     "if (session.sceneCast && session.sceneCast.length) {",
     ['scenecast-test.js']),

    ("eight names is a suggestion",
     'app.js',
     "    return names.slice(0, 8);",
     "    return names;",
     ['scenecast-test.js']),

    ("a 25-character label becomes a person",
     'app.js',
     "      if (!n || n.length > 24 || seen[n.toLowerCase()]) return;",
     "      if (!n || seen[n.toLowerCase()]) return;",
     ['scenecast-test.js']),

    ("a name that left the scene is still being spoken to",
     'app.js',
     "    if (session.addressedTo && list.indexOf(session.addressedTo) === -1) session.addressedTo = '';",
     "    /* left as it was */;",
     ['scenecast-test.js']),

    ("a save that changed nothing rewrites the chat",
     'app.js',
     "    if (same) return false;",
     "    if (false) return false;",
     ['scenecast-test.js']),

    ("the cast box opens empty, whatever the chat holds",
     'app.js',
     "      var castNames = Array.isArray(s.sceneCast) ? s.sceneCast : [];",
     "      var castNames = [];",
     ['chat-settings-save-test.js']),

    ("the sheet's excuse is invented rather than read from the card",
     'app.js',
     "      var castSeen = castChar ? App.detectCast(castChar) : [];",
     "      var castSeen = [];",
     ['scenecast-test.js']),

    ("a group chat is handed a cast field its strip will not show",
     'app.js',
     "      if (groupChat) {",
     "      if (false) {",
     ['scenecast-test.js']),

    ("a living character is handed the field too",
     'app.js',
     "      } else if (castChar && castChar.vh && castChar.vh.enabled) {",
     "      } else if (false) {",
     ['scenecast-test.js']),

    ("the cast is read after the sheet has cleared its form",
     'app.js',
     "              cast: b.querySelector('#cs-cast') ? b.querySelector('#cs-cast').value : null",
     "              cast: null",
     ['chat-settings-save-test.js']),

    ("resetting a chat empties its room as well",
     'app.js',
     "          s.sceneNotePlacement = 'end';",
     "          s.sceneNotePlacement = 'end'; s.sceneCast = [];",
     ['chat-settings-save-test.js']),

    ("the strip is left showing the old cast after a save",
     'app.js',
     "          if (castChanged && App.state.session && App.state.session.id === s.id) App.renderSceneCast();",
     "          void castChanged;",
     ['chat-settings-save-test.js']),

    # ---- v1.48.2: what an export is called on the phone ---------------------
    ("a markdown export is declared as plain text again",
     'apk-build/src/com/hordestudio/mobile/MainActivity.java',
     'if (n.endsWith(".md")) return "text/markdown";',
     'if (n.endsWith(".md")) return "text/plain";',
     ['export-name-test.js']),

    ("the export path stops using the tested table",
     'apk-build/src/com/hordestudio/mobile/MainActivity.java',
     'return mimeForExport(name);',
     'return "application/octet-stream";',
     ['export-name-test.js']),

    ("the append is never recognised, so nothing is taken back",
     'apk-build/src/com/hordestudio/mobile/MainActivity.java',
     'if (wanted.equals(stored)) return false;',
     'if (true) return false;',
     ['export-name-test.js']),

    ("the saved file is never read back after the write",
     'apk-build/src/com/hordestudio/mobile/MainActivity.java',
     'String stored = queryDisplayName(uri);',
     'String stored = name;',
     ['export-name-test.js']),

    ("a person who speaks once in quoted speech is not believed",
     'app.js',
     "      if (!c.strong) {",
     "      if (true) {",
     ['scenecast-test.js']),

    # ---- v1.48.3: what the footer claims about how a reply ended ------------
    ("the footer goes back to its own list of endings",
     'views.js',
     "    if (typeof API !== 'undefined' && API && API.looksTruncated) {",
     "    if (false) {",
     ['message-footer-test.js']),

    ("an action beat is treated as a cut again",
     'api.js',
     "    if (/\\*\\s*$/.test(t)) return false;",
     "    if (false) return false;",
     ['message-footer-test.js']),

    ("a greeting gets diagnosed as a reply that stopped early",
     'views.js',
     "    if (m && m.fromGreeting) return words;",
     "    if (false) return words;",
     ['message-footer-test.js']),

    ("the greeting is no longer marked as one",
     'app.js',
     "alts: alts, altIdx: 0, fromGreeting: true }",
     "alts: alts, altIdx: 0 }",
     ['message-footer-test.js']),

    ("the toast names the file it hoped for, not the one it got",
     'apk-build/src/com/hordestudio/mobile/MainActivity.java',
     'final String shown = savedName;',
     'final String shown = name;',
     ['export-name-test.js']),

    # ---- v1.48.4: the two bars that frame every screen ----------------------
    ("a shell bar goes back onto a composited layer",
     'horde-studio-mobile/css/app.css',
     "  background-color:var(--bg-2);background-image:linear-gradient(var(--bar-bg),var(--bar-bg));",
     "  background:var(--bar-bg);backdrop-filter:blur(16px);",
     ['shell-chrome-test.js']),

    ("the bottom bar's colour turns translucent again",
     'horde-studio-mobile/css/app.css',
     "  background-color:var(--bg-2);background-image:linear-gradient(var(--bar-bg),var(--bar-bg));",
     "  background-color:rgba(11,10,18,.94);background-image:linear-gradient(var(--bar-bg),var(--bar-bg));",
     ['shell-chrome-test.js']),

    ("the top bar loses the colour behind its tint",
     'horde-studio-mobile/css/app.css',
     "  background-color:var(--bg-2);background-image:linear-gradient(to bottom,",
     "  background-image:linear-gradient(to bottom,",
     ['shell-chrome-test.js']),

    ("the top bar goes back onto a composited layer",
     'horde-studio-mobile/css/app.css',
     "background-image:linear-gradient(to bottom,rgba(11,10,18,.96),rgba(11,10,18,.72));",
     "background-image:linear-gradient(to bottom,rgba(11,10,18,.96),rgba(11,10,18,.72));backdrop-filter:blur(16px);",
     ['shell-chrome-test.js']),

    ("a theme tints its bars with alpha only",
     'themes.js',
     "t('#0b0a12','#12101c'",
     "t('#0b0a12','rgba(18,16,28,.94)'",
     ['shell-chrome-test.js']),

    ("the viewport upgrade is written for the wrong unit",
     'horde-studio-mobile/css/app.css',
     ".view{min-height:100dvh}",
     ".view{min-height:100vh}",
     ['shell-chrome-test.js']),

    ("the chats search field refuses to shrink",
     'horde-studio-mobile/css/app.css',
     '.chat-tools input[type="search"]{flex:1;min-width:0;',
     '.chat-tools input[type="search"]{flex:1;',
     ['shell-chrome-test.js']),

    ("the chats tools row cannot wrap",
     'horde-studio-mobile/css/app.css',
     '.chat-tools{display:flex;flex-wrap:wrap;',
     '.chat-tools{display:flex;',
     ['shell-chrome-test.js']),

    ("one message is counted in the plural",
     'views.js',
     "n + ' message' + (n === 1 ? '' : 's')",
     "n + ' messages' + (n === 1 ? '' : 's')",
     ['shell-chrome-test.js']),

    # ---- v1.48.5: a stored memory that is really a JSON answer --------------
    ("the warning forgets the JSON wrapper",
     'api.js',
     "    if (memoryIsWrapper(t)) return true;",
     "    if (false) return true;",
     ['memory-wreckage-test.js']),

    ("the salvage path grows a second copy of the wrapper test",
     'api.js',
     "    if (!memoryIsWrapper(t)) return t;",
     "    if (!/^\\[{/.test(t)) return t;",
     ['memory-wreckage-test.js']),

    ("the chats list prints whatever is stored",
     'views.js',
     "                  return esc(unreadable || !s.summary",
     "                  return esc(!s.summary",
     ['memory-wreckage-test.js']),

    ("recovery writes straight to the store",
     'app.js',
     "            body.querySelector('#sum').value = r.text;",
     "            s.summary = r.text; Store.putSession(s); UI.toast('Fixed');",
     ['memory-wreckage-test.js']),

    ("a failed recovery empties the field anyway",
     'app.js',
     "            if (!r.ok) { UI.toast('Nothing to recover — ' + r.reason); return; }",
     "            if (!r.ok) { body.querySelector('#sum').value = ''; UI.toast('Cleared'); return; }",
     ['memory-wreckage-test.js']),

    ("the sheet keeps the warning but drops the repair",
     'app.js',
     "? '<button type=\"button\" class=\"btn ghost sm\" id=\"recoverbad\">Recover the summary</button> '",
     "? ''",
     ['memory-wreckage-test.js']),

    # ---- v1.48.6: the message counter, its owner, and the memory gate --------
    ("a generic session save can move the counter",
     'store.js',
     "        if (cur) s.messageCount = cur.messageCount;",
     "        /* the belt is off: last writer wins, as it was */",
     ['session-counter-test.js']),

    ("the counter counts a status notice as a turn",
     'store.js',
     "        if (msg.role !== 'system') s.messageCount = (s.messageCount || 0) + 1;",
     "        s.messageCount = (s.messageCount || 0) + 1;",
     ['session-counter-test.js']),

    ("a bookmark past the end of the transcript is left there",
     'store.js',
     "    if (at > n) s.memAt = n;",
     "    /* no clamp */",
     ['session-counter-test.js']),

    ("the memory gate can answer negative",
     'store.js',
     "      return Math.max(0, seen - at);",
     "      return seen - at;",
     ['session-counter-test.js']),

    ("the pre-v1.39 bookmark name is forgotten",
     'store.js',
     "      var at = s.memAt || s.memoryAt || 0;",
     "      var at = s.memAt || 0;",
     ['session-counter-test.js']),

    ("the recount becomes a read",
     'store.js',
     # v1.48.8: this line gained a second fact to check; the break is the same
     # one — recount, then refuse to write it down.
     "          if (!dirty) return n;",
     "          return n;",
     ['session-counter-test.js']),

    ("opening a chat no longer heals the cache",
     'app.js',
     "            return Store.reconcile(s, msgs);",
     "            return null;",
     ['session-counter-test.js']),

    ("an edit-and-resend deletes rows and keeps the total",
     'app.js',
     "        return Store.removeMessages(after).then(function () {",
     "        return Promise.all(after.map(function (x) { return Store.delMessage(x.id); })).then(function () {",
     ['session-counter-test.js', 'editresend-test.js']),

    ("the prompt history decides for itself which rows are turns",
     'app.js',
     "          history: Store.transcript(msgs), note: note",
     "          history: msgs, note: note",
     ['session-counter-test.js']),

    ("the channel cannot tell what an APK really is",
     'tools/build-channel.py',
     "var VERSION = '([^']+)'",
     "var NOPE = '([^']+)'",
     ['version-consistency-test.js']),

    ("a refusal that reports success",
     'tools/build-channel.py',
     "    sys.exit(main())",
     "    main()",
     ['version-consistency-test.js']),
    # ---- v1.48.7: the app owns the RPG arithmetic -----------------------------
    ('a model-set level is trusted again under a curve',
     'api.js',
     "if (lim.curve) dropped.push(rpgChangeLabel(c) + ' — the app computes ' + (c.field === 'level' ? 'the level' : 'the target') + ' from the curve');",
     'if (lim.curve && false) dropped.push(rpgChangeLabel(c));',
     ['rpg-status-test.js']),
    ('the per-turn XP cap is stated but not enforced',
     'api.js',
     '      var now = Math.abs(asked) > cap ? sign * cap : asked;',
     '      var now = asked;',
     ['rpg-status-test.js', 'rpg-progression-test.js']),
    ('the cap is enforced but never told to the model',
     'api.js',
     "+ (lim.max ? 'One turn may move at most '",
     "+ (lim.max && false ? 'One turn may move at most '",
     ['rpg-status-test.js', 'rpg-progression-test.js']),
    ('two xp rows in one turn each get their own budget',
     'api.js',
     "if (c && c.field === 'xp') asked += c.op === 'add' ? c.value : (c.value - (Math.floor(Number(before.xp) || 0)));",
     "if (c && c.field === 'xp') asked = c.op === 'add' ? c.value : (c.value - (Math.floor(Number(before.xp) || 0)));",
     ['rpg-status-test.js']),
    ('a curve stops deriving the target that gets stored',
     'api.js',
     'out.xpToNext = st.nextAt;',
     'out.xpToNext = out.xpToNext;',
     ['rpg-status-test.js', 'rpg-progression-test.js']),
    ('the refused list is never shown to the model',
     'api.js',
     "if (Array.isArray(st.declined) && st.declined.length) lines.push('REFUSED ",
     "if (false && st.declined.length) lines.push('REFUSED ",
     ['rpg-status-test.js', 'rpg-progression-test.js']),
    ('the refused list grows without bound',
     'api.js',
     'out.declined = dec.slice(0, 5);',
     'out.declined = dec;',
     ['rpg-status-test.js']),
    ('the rule field prints what the parser cannot read back',
     'api.js',
     "else if (r.curve === 'geometric') body = (r.base || 100) + ' x' + (r.growth > 1 ? r.growth : 1);",
     "else if (r.curve === 'geometric') body = rpgRuleText(r);",
     ['rpg-status-test.js', 'rpg-progression-test.js']),
    ("a curve's level box stays editable",
     'app.js',
     "(v.curve ? ' readonly' : '')",
     "''",
     ['rpg-progression-test.js']),
    ('a dismissal is invisible to the model again',
     'app.js',
     'decline: true, at: session.messageCount || 0',
     'decline: false, at: session.messageCount || 0',
     ['rpg-progression-test.js']),
    ('the menu row keeps a target the curve already passed',
     'app.js',
     "(rpg.limits.toNext > 0 ? ' · ' + rpg.limits.toNext + ' to go' : '')",
     "''",
     ['rpg-progression-test.js']),
    # ---- v1.48.8: the ledger has a history, and the rows are its source ----
    ('the award is never written on the reply that earned it',
     'app.js',
     'if (notes.award) message.rpgAward = notes.award;',
     'if (false) message.rpgAward = notes.award;',
     ['rpg-progression-test.js', 'rpg-log-test.js']),
    ('a re-spun reply keeps the award its old words earned',
     'app.js',
     '           cap and the curve are still applied by their one owner. */\n        delete msg.rpgAward;',
     '           cap and the curve are still applied by their one owner. */',
     ['rpg-log-test.js']),
    ('an imported award is trusted instead of clamped',
     'app.js',
     'rpgAward: API.rpgAwardIn ? API.rpgAwardIn(m.rpgAward, null) : null,',
     'rpgAward: m.rpgAward || null,',
     ['rpg-log-test.js']),
    ('a typed total rebases the log instead of the floor',
     'app.js',
     'xpBase: ledger.awards ? (Math.max(0, Math.floor(Number(result.xp) || 0)) - ledger.sum) : null,',
     'xpBase: null,',
     ['rpg-progression-test.js']),
    ('the sheet stops reading the rows it summarizes',
     'app.js',
     "    Promise.all([IDB.get('sessions', sessionId), Store.getMessages(sessionId)]).then(function (got) {",
     "    Promise.all([IDB.get('sessions', sessionId), Promise.resolve([])]).then(function (got) {",
     ['rpg-progression-test.js']),
    ('the floor is read off whatever entries survive',
     'api.js',
     '    var floor = (status.xpBase === null || status.xpBase === undefined)\n      ? (entries.length ? entries[0].from : null) : status.xpBase;',
     '    var floor = entries.length ? entries[0].from\n      : (status.xpBase === null || status.xpBase === undefined ? null : status.xpBase);',
     ['rpg-log-test.js']),
    ('opening a chat no longer reconciles the ledger',
     'store.js',
     '      var dirty = applyCount(s, n);\n      if (Store.reconcileLedger(s, list)) dirty = true;',
     '      var dirty = applyCount(s, n);',
     ['rpg-log-test.js']),
    ('a batch delete no longer brings the ledger down with it',
     'store.js',
     '          var dirty = applyCount(s, n);\n          if (Store.reconcileLedger(s, list)) dirty = true;',
     '          var dirty = applyCount(s, n);',
     ['rpg-log-test.js']),
    ("an approval that moved nothing is logged anyway",
     'api.js',
     "if (to === from && !dropped.length && !o.reason) return null;",
     "if (false) return null;",
     ['rpg-log-test.js']),

    ("an edited reply keeps the award its old words earned",
     'app.js',
     "including when the player edits the reply by hand. */\n          delete msg.rpgAward;",
     "including when the player edits the reply by hand. */",
     ['rpg-log-test.js']),

    ("a swiped-to alternative take keeps the award the first one earned",
     'app.js',
     "the award the other take earned is withdrawn with it. */\n        delete msg.rpgAward;",
     "the award the other take earned is withdrawn with it. */",
     ['rpg-log-test.js']),

    ("a stored blank award is not clamped away",
     'api.js',
     "if (!xp && !cut.length && !reason) return null;",
     "if (false) return null;",
     ['rpg-log-test.js']),


    # ---- v1.48.9: the transcript has to say what the ledger recorded ----
    ('the export stops naming the approved change on its reply',
     'app.js',
     "byId[e.id] = API.rpgAwardText(e) + ' \\u2192 ' + total + ' XP' +\n        (v.curve ? ' \\u00b7 level ' + API.rpgStanding(total, v.rule).level : '');",
     'byId[e.id] = API.rpgAwardText(e);',
     ['transcript-rpg-test.js']),
    ('the running total ignores the floor the player typed',
     'app.js',
     'var byId = {}, total = ledger.floor === null ? v.xp : ledger.floor;',
     'var byId = {}, total = v.xp;',
     ['transcript-rpg-test.js']),
    ('an unreviewed proposal is not counted',
     'app.js',
     'out.pending++;',
     'out.pending += 0;',
     ['transcript-rpg-test.js']),
    ('an approval that moved no XP is passed over in silence',
     'app.js',
     'out.quiet++;',
     'out.quiet += 0;',
     ['transcript-rpg-test.js']),
    ("the model's own level lines stop being noticed",
     'app.js',
     "if (/\\[(?:level|exp|xp)[:\\s]/i.test(m.text || '')) out.bars++;",
     'if (false) out.bars++;',
     ['transcript-rpg-test.js']),
    ('a leaked tag is no longer reported',
     'app.js',
     "if (/<rpg_update/i.test(m.text || '')) out.leaks++;",
     'if (false) out.leaks++;',
     ['transcript-rpg-test.js']),
    ('the header drops the curve the chat is running on',
     'app.js',
     "var lines = ['RPG tracking: on \\u00b7 curve ' + API.rpgRuleInput(v.rule) + ' \\u00b7 level ' + String(v.level) +",
     "var lines = ['RPG tracking: on \\u00b7 level ' + String(v.level) +",
     ['transcript-rpg-test.js']),
    ('a log that contradicts the cache is smoothed over',
     'app.js',
     "if (ledger.changed) lines.push('The log and the stored total disagree: ' + ledger.note + '.');",
     "if (false) lines.push('x');",
     ['transcript-rpg-test.js']),
    ('the plain-text export loses the per-reply note',
     'app.js',
     "(t.note ? '\\n(ledger: ' + t.note + ')' : '')",
     "''",
     ['transcript-rpg-test.js']),
    ('the markdown export loses the ledger section',
     'app.js',
     "if ((parts.rpgLines || []).length) {\n      out += '\\n\\n---\\n\\n## RPG ledger\\n\\n' + parts.rpgLines.join('\\n\\n');",
     "if (false) {\n      out += '';",
     ['transcript-rpg-test.js']),
    ("a turn's note is looked up but never rendered in markdown",
     'app.js',
     "if (t.note) block += '\\n\\n*(' + t.note + ')*';",
     "if (false) block += '';",
     ['transcript-rpg-test.js']),

    # ---- v1.48.10: what an export used to get wrong ---------------------------------
    # The stamp was the chat's own birthday, so two files written minutes apart printed
    # the same minute; and a ledger that never moved said nothing, which no reader can
    # tell from a ledger the model never touched. The finds below are copied from the
    # shipped source, wrapping and all, because a hand-typed anchor goes stale the
    # moment the line it quoted is re-wrapped for the 90-column rule.

    ('a chat that never used the ledger is given a section anyway',
     'app.js',
     r"""      if (!(notes.awards || notes.pending || notes.dismissed || notes.quiet || notes.leaks ||
        notes.offered || notes.unread || notes.unwrapped)) return [];""",
     '      if (true) return [];',
     ['export-md-test.js', 'transcript-rpg-test.js']),

    ('the markdown stamp reverts to the chat’s birthday, so two exports collide',
     'app.js',
     r"""    var head = '_Exported ' + new Date().toLocaleString() + ' · ' + parts.turns.length + ' messages';""",
     r"""    var head = '_Exported ' + new Date(parts.createdAt || Date.now()).toLocaleString() +
 ' · ' + parts.turns.length + ' messages';""",
     ['export-md-test.js']),

    ('the plain-text stamp reverts to the chat’s birthday',
     'app.js',
     r"""    var head = '# Exported ' + new Date().toLocaleString() + ' · ' + parts.turns.length + ' messages';""",
     r"""    var head = '# Exported ' + new Date(parts.createdAt || Date.now()).toLocaleString() +
 ' · ' + parts.turns.length + ' messages';""",
     ['export-md-test.js']),

    ('a byline invents a start date for a chat that never recorded one',
     'app.js',
     r"""    if (parts.createdAt) head += ' · Started ' + new Date(parts.createdAt).toLocaleString();
    return '# ' + charName + ' — ' + title + '\n' + head + '\n\n' +""",
     r"""    if (true) head += ' · Started ' + new Date(parts.createdAt || Date.now()).toLocaleString();
    var out = ['# ' + charName + ' — ' + title, '', head + '_', ''].join('\n');""",
     ['export-md-test.js', 'transcript-rpg-test.js']),

    ('offers stop being counted, so a silent card and an unread chat look alike',
     'app.js',
     '      if (p) out.offered++;',
     '      if (false) out.offered++;',
     ['export-md-test.js', 'transcript-rpg-test.js']),

    ('the silence line is printed whatever the chat holds',
     'app.js',
     '    if (!notes.offered && !notes.awards && !notes.quiet && !notes.unread && !notes.unwrapped) {',
     '    if (true) {',
     ['export-md-test.js', 'transcript-rpg-test.js']),

    ('the bar sentence keeps one verb for every count',
     'app.js',
     r"""      lines.push(notes.bars + ' repl' + (notes.bars === 1 ? 'y prints' : 'ies print') +""",
     r"""      lines.push(notes.bars + ' repl' + (notes.bars === 1 ? 'y' : 'ies') + ' print' +""",
     ['transcript-rpg-test.js']),

    ('a chat that lost its tracking is still told that no proposal was ever read',
     'app.js',
     '      var offAsked = notes.offered',
     '      var offAsked = 0',
     ['transcript-rpg-test.js']),

    ('with review cards switched off, the file still blames the model',
     'app.js',
     '      lines.push((v.status && v.status.suggestionsEnabled === false)',
     '      lines.push((false)',
     ['transcript-rpg-test.js']),

    ('the plain-text export loses the ledger block',
     'app.js',
     r"""      ((parts.rpgLines || []).length
        ? '\n\n---\n' + parts.rpgLines.map(function (l) { return '# ' + l; }).join('\n')
        : '') +""",
     r"""      ((parts.rpgLines || []).length
        ? ''
        : '') +""",
     ['transcript-rpg-test.js']),
    # ---- v1.48.12: a block the app could not read, counted -----------------
    ("a discarded block never reaches the file (predicate always false)",
     'api.js',
     """    var t = String(text || '');
    if (parseRpgUpdate(t)) return false;
    if (/<rpg_update\\b/i.test(t)) return true;""",
     '    var t = String(text || "");\n    return false;',
     ['transcript-rpg-test.js']),
    ("the discarded-block line is dropped from the export",
     'app.js',
     "    if (notes.unread) {\n      /* The one case the offer count cannot see",
     "    if (false) {\n      /* The one case the offer count cannot see",
     ['transcript-rpg-test.js']),
    ("the file still swears the model never asked, beside a discarded block",
     'app.js',
     "if (!notes.offered && !notes.awards && !notes.quiet && !notes.unread && !notes.unwrapped) {",
     "if (!notes.offered && !notes.awards && !notes.quiet) {",
     ['transcript-rpg-test.js']),
    ("a tracking-off chat with only discarded blocks says nothing at all",
     'app.js',
     "notes.offered || notes.unread || notes.unwrapped)) return [];",
     "notes.offered)) return [];",
     ['transcript-rpg-test.js']),
    ("a reroll keeps the previous take's discarded verdict",
     'app.js',
     "        delete msg.rpgUpdateUnread;\n",
     '',
     ['transcript-rpg-test.js']),
    ("the discarded note is written even where a real note already stands",
     'app.js',
     "        if (!byId[m.id]) byId[m.id] = 'an <rpg_update> block here could not be read",
     "        byId[m.id] = 'an <rpg_update> block here could not be read",
     ['transcript-rpg-test.js']),
    # ---- v1.48.16: the model is told which of its proposals were accepted ----------
    # Six rounds of this investigation turned on one asymmetry: the prompt carried the
    # refusals and never the approvals, so a card that had been tapped Apply on every
    # turn was still being told, in the only language it can read, that asking gets
    # refused. Each entry below puts the silence back and a suite has to notice.
    ('the approval echo is never built',
     'api.js',
     "    var approved = rpgApprovedLine(rows);\n",
     '',
     ['rpg-status-test.js']),
    ('a proposal still waiting is counted as one the player accepted',
     'api.js',
     "      if (state !== 'applied') return;\n",
     "      if (state === 'no-such-state') return;\n",
     ['rpg-status-test.js']),
    ('the echo reads only the live proposal, so a restored chat loses its approvals',
     'api.js',
     "      var state = (m.rpgStatusProposal && m.rpgStatusProposal.state) || m.rpgProposalState || '';",
     "      var state = (m.rpgStatusProposal && m.rpgStatusProposal.state) || '';",
     ['rpg-status-test.js']),
    ('an approval that moved no XP is described as one that did',
     'api.js',
     "      if (!m.rpgAward) quiet++;\n",
     '',
     ['rpg-status-test.js']),
    ('the echo writes its own award wording instead of the ledger\u2019s',
     'api.js',
     "      : (rpgAwardText(last) || ((last.xp >= 0 ? '+' : '') + last.xp + ' XP')));",
     "      : ('+' + last.xp + ' XP')));",
     ['rpg-status-test.js']),
    ('the echo reads the raw row, so a stored reason is no longer bounded',
     'api.js',
     "    var entries = rpgAwardList(list);",
     "    var entries = list.filter(function (m) { return m && m.rpgAward; }).map(function (m) { return m.rpgAward; });",
     ['rpg-status-test.js']),
    ('the chat builder goes back to the one-argument prompt',
     'api.js',
     "    var rpg = rpgStatusPrompt(session, history);\n    if (rpg) system += '\\n\\n' + rpg;",
     "    var rpg = rpgStatusPrompt(session);\n    if (rpg) system += '\\n\\n' + rpg;",
     ['rpg-status-test.js']),
    ('the text-format builder goes back to the one-argument prompt',
     'api.js',
     "    var rpg = rpgStatusPrompt(session, history);\n    if (rpg) head += '\\n\\n' + rpg;",
     "    var rpg = rpgStatusPrompt(session);\n    if (rpg) head += '\\n\\n' + rpg;",
     ['rpg-status-test.js']),
    # ---- v1.48.15: the backup has to carry what the app saw ------------------
    # Six rounds of diagnosis ran on files that could not answer the last question,
    # because the whitelist at the download dropped the fields. Each entry below
    # re-breaks one of them and a suite has to notice.
    ('the backup drops the proposal state again',
     'app.js',
     "              rpgProposalState: m.rpgStatusProposal ? String(m.rpgStatusProposal.state || '') : null,",
     '              /* mutant: the state is not written */',
     ['transcript-rpg-test.js']),
    ('the backup drops the discarded-block flag again',
     'app.js',
     "              rpgUpdateUnread: m.rpgUpdateUnread === true ? true : null,",
     '              /* mutant: unread is not written */',
     ['transcript-rpg-test.js']),
    ('the backup drops the finish reason again',
     'app.js',
     "              finishReason: m.finishReason ? String(m.finishReason).slice(0, 24) : null };",
     '              /* mutant: the reason is not written */',
     ['transcript-rpg-test.js']),
    ('a restored chat forgets its discarded blocks',
     'app.js',
     "        rpgUpdateUnread: m.rpgUpdateUnread === true,\n",
     '',
     ['transcript-rpg-test.js']),
    ('a reply that ended at the limit is counted as a silent one',
     'app.js',
     "        if (m.finishReason === 'length') out.truncated++;",
     '        /* mutant: nobody looks at the reason */',
     ['transcript-rpg-test.js']),
    ('the file still swears the model never asked, after a cut-off reply',
     'app.js',
     "        : notes.truncated\n          /* Never blame a card",
     "        : false\n          /* Never blame a card",
     ['transcript-rpg-test.js']),
    # ---- v1.48.14: a proposal the model wrote without its wrapper ------------
    # Two exports of 30/11: the chat whose note sat After the history ended its last
    # reply with the payload and no <rpg_update> around it, and the app reported
    # "the model never proposed anything". Every entry below removes one load-bearing
    # line of the answer to that, and a suite has to notice.
    ('the wrapper-less payload is not read at all',
     'api.js',
     "    var bare = rpgBareUpdate(source);\n    return bare ? bare.proposal : null;",
     '    return null;',
     ['rpg-status-test.js']),
    ('a payload read from the tail is left in the story for the reader to see',
     'api.js',
     "    if (stripped === t) {\n      var bare = rpgBareUpdate(t);",
     "    if (false) {\n      var bare = rpgBareUpdate(t);",
     ['rpg-status-test.js']),
    ('the live stream shows the raw JSON while it is being written',
     'api.js',
     "    var bare = rpgBareUpdate(t);\n    return bare ? cutRpgSpan(t, bare) : t;",
     "    var bare = rpgBareUpdate(t);\n    return t;",
     ['rpg-status-test.js']),
    ('a fenced payload is refused, so only the bare one counts',
     'api.js',
     "    if (fence && fence[1].indexOf('\"changes\"') !== -1) {",
     '    if (false && fence) {',
     ['rpg-status-test.js']),
    ('a payload that could not be built is swallowed by the export',
     'app.js',
     "      if (m.role !== 'user' && !p && !m.rpgUpdateUnread && API.rpgBarePayload &&",
     "      if (false &&",
     ['transcript-rpg-test.js']),
    # ---- v1.48.20: the elision says nothing, and the card gets its numbers from the app ----
    # Round 11 came back with rows 61 and 71 holding the marker sentence v1.48.19 set down in the
    # window's place — written out as the model's own prose, with no payload under it. A paragraph
    # in the model's voice is a template whatever it says. So the elision is silent now, it eats the
    # residue of the release before it, and the figure the card wanted is filled in by the app.
    ('the elision leaves its own explanation for the model to copy next',
     'api.js',
     "      if (kept) out.push(kept);",
     "      out.push(kept || '[An earlier reply reproduced the status window here.]');",
     ['rpg-status-test.js']),
    ("a marker a previous release left in a stored reply keeps being fed back",
     'api.js',
     "      if (!/^\\s*PLAYER RPG STATUS/m.test(para) && para.indexOf('[An earlier reply reproduced') === -1) {",
     "      if (!/^\\s*PLAYER RPG STATUS/m.test(para)) {",
     ['rpg-status-test.js']),
    ('the mask drops the paragraph it emptied, and the scene with it',
     'api.js',
     r"      var kept = para.split('\n').filter(function (line) { return !LEDGER_LINE_RE.test(line); }).join('\n').trim();",
     "      var kept = para;",
     ['rpg-status-test.js']),
    ('a card that asks for the ledger\u2019s number is still recalling it',
     'api.js',
     "    if (t.indexOf('{{rpg.') === -1) return t;",
     "    return t;",
     ['rpg-status-test.js']),
    ('a stale figure is served up after the sheet is switched off',
     'api.js',
     "    var v = raw && raw.enabled === true ? rpgView(raw) : null;",
     "    var v = raw ? rpgView(raw) : null;",
     ['rpg-status-test.js']),
    ('the note is rendered without the ledger in reach',
     'api.js',
     "    return raw ? rpgMacros(macros(plainText(raw), char, s), session) : '';",
     "    return raw ? macros(plainText(raw), char, s) : '';",
     ['rpg-status-test.js']),
    ('a directive line is rendered without the ledger in reach',
     'api.js',
     "      lines.push(pair[1] + ': ' + rpgMacros(macros(txt, char, s), session) +",
     "      lines.push(pair[1] + ': ' + macros(txt, char, s) +",
     ['rpg-status-test.js']),
    ('the ask is worded so that quoting the block reads as the whole job',
     'api.js',
     "Quote these, and quote them in a window only if this reply earned one.",
     "Quote these numbers in your reply.",
     ['rpg-status-test.js']),

    # ---- v1.48.19: a copied window is masked, and the ledger says what moved ------
    # Round 10 of uploads/CARD-FIXES-rpg-ledger.md: rows 14, 18, 26, 46, 48 and 52
    # all print `Level: 1 · XP: 15`, the block from row 14's turn, while the sheet had
    # gone to 85 XP and level 5. The injected numbers were correct in every one of
    # those requests; the transcript was the better-liked source. These entries take
    # apart each of the four things that answer that.
    ('an echoed status window is shown to the model again, whole',
     'api.js',
     "    if (t.indexOf('PLAYER RPG STATUS') === -1 && t.indexOf('[An earlier reply reproduced') === -1) return t;",
     "    return t;",
     ['rpg-status-test.js']),
    ('the mask runs on a chat that has stopped tracking progression',
     'api.js',
     "    if (!(session && session.rpgStatus && session.rpgStatus.enabled === true)) return t;",
     "    if (!session) return t;",
     ['rpg-status-test.js']),
    ('the mask takes the payload down with the window it covers',
     'api.js',
     r"      var kept = para.split('\n').filter(function (line) { return !LEDGER_LINE_RE.test(line); }).join('\n').trim();",
     "      var kept = '';",
     ['rpg-status-test.js']),
    ('the mask writes itself into the row, not just into the request',
     'api.js',
     "        content = rpgEchoMask(content, session);",
     "        m.text = content = rpgEchoMask(content, session);",
     ['rpg-status-test.js']),
    ('the prompt format still sends the stale window',
     'api.js',
     "      var sp = splitSpeaker(character, session, rpgEchoMask(repairMojibake(m.text || ''), session));",
     "      var sp = splitSpeaker(character, session, repairMojibake(m.text || ''));",
     ['rpg-status-test.js']),
    ('the block never says the transcript copy is stale',
     'api.js',
     "Your own earlier replies are not a source: a window quoted there is a copy of whatever block that turn was given, and it goes stale the moment the player taps.",
     "Do not add a line of your own to this ledger.",
     ['rpg-status-test.js']),
    ('an approval that landed after the model wrote is not mentioned to it',
     'api.js',
     "    var drift = rpgDriftLine(rows, v);\n    if (drift) lines.push(drift);",
     "    var drift = '';\n    if (drift) lines.push(drift);",
     ['rpg-status-test.js']),
    ('the drift line is emitted when nothing actually moved',
     'api.js',
     "    if (!(from >= 0) || from === to) return '';",
     "    if (!(from >= 0)) return '';",
     ['rpg-status-test.js']),
    ('the memory job is free to copy the ledger into a durable fact',
     'api.js',
     "    if (!(session && session.rpgStatus && session.rpgStatus.enabled === true)) return '';",
     "    if (!session) return '';",
     ['rpg-status-test.js']),
    ('a stale level fact keeps its place in the prompt',
     'api.js',
     "      if (session.rpgStatus && session.rpgStatus.enabled === true) {\n        chatNow = chatNow.filter(function (f) {",
     "      if (false) {\n        chatNow = chatNow.filter(function (f) {",
     ['rpg-status-test.js']),
    ('the ask puts the proposal back at the end of the reply, so a long scene costs the award',
     'api.js',
     "put one machine-readable proposal in that same reply, as its own paragraph, set down right after the moment it settles or at the end: either is read \u2014 WHERE inside the reply is free.",
     'end the reply with one machine-readable proposal.',
     ['rpg-status-test.js']),
    ('the ask stops saying the tags are the block',
     'api.js',
     "The tags are what carry it: JSON left bare in the prose is read only when it stands alone in a paragraph of its own, and the player sees the raw text of it either way.",
     'A bare JSON object anywhere in the reply is just as good, tags or no tags.',
     ['rpg-status-test.js']),
    ('the ask goes back to closing on permission to stay silent',
     'api.js',
     "Omit the block only when the turn settled nothing the rules score; if it settled something and you cannot settle an amount, propose the smallest the stated rules support.",
     'Omit the tag entirely when there is no well-supported change.',
     ['rpg-status-test.js']),
    ('the ask never names a trigger, leaving the model to decide what counts',
     'api.js',
     "an opponent killed, wounded, captured or routing you, a gate, dungeon, raid or quest cleared, lost or abandoned",
     'a concrete event that clearly warrants a status change',
     ['rpg-status-test.js']),
    # ---- v1.48.17: a payload standing on its own, anywhere in the reply --------
    # Rounds 6 to 8 (uploads/CARD-FIXES-rpg-ledger.md §16, §19) are why this exists:
    # three replies carried a complete `{"reason":…,"changes":[…]}` object in a
    # paragraph of its own with the scene continuing underneath, and a reader
    # anchored to the closing brace filed all three as "the model proposed
    # nothing". Each entry below removes one load-bearing line of the wider read,
    # and rpg-status-test.js has to notice.
    ('a payload mid-reply is not read at all, only a trailing one',
     'api.js',
     "    var mid = rpgMidUpdate(t);\n    return mid || null;",
     "    return null;",
     ['rpg-status-test.js']),
    ('a payload with prose after it on the same line is read anyway',
     'api.js',
     "      if (!RPG_MID_CLOSE.test(after)) continue;",
     "      if (false) continue;",
     ['rpg-status-test.js']),
    ('a brace inside a reason string closes the object early',
     'api.js',
     "      if (c === '\"') inStr = true;\n      else if (c === '{') depth++;",
     "      if (false) inStr = true;\n      else if (c === '{') depth++;",
     ['rpg-status-test.js']),
    ('the cut eats the scene that followed the payload',
     'api.js',
     "    return (head && rest ? head + '\\n\\n' + rest : head + rest).trim();",
     "    return head.trim();",
     ['rpg-status-test.js']),
    ('a fenced payload loses its closing fence to the story',
     'api.js',
     "      out.push({ at: at, open: open, objEnd: close, end: close + (fence ? fence[0].length : 0) });",
     "      out.push({ at: at, open: open, objEnd: close, end: close });",
     ['rpg-status-test.js']),
    ('a fenced payload is cut from its brace, leaving the opening fence visible',
     'api.js',
     "      var tri = m[0].indexOf('```');\n      var at = tri === -1 ? open : m.index + tri;",
     "      var at = open;",
     ['rpg-status-test.js']),
    ('a mid-reply payload the parser refused is not counted as unread',
     'api.js',
     "      (tailEndsInBrace(t) || rpgMidSpans(t).length > 0);",
     "      tailEndsInBrace(t);",
     ['rpg-status-test.js']),
    ('the export names a shape the reader cannot actually see',
     'app.js',
     "          API.rpgBarePayload(m.text || '')) {",
     "          false) {",
     ['transcript-rpg-test.js']),

    # ---- v1.48.13: the tags a card NAMES are vocabulary, not markup ----------
    ("a card's tag names are never hidden, so the strip eats them (v1.48.13)",
     'api.js',
     "    var kept = false;\n    PLAIN_KEEP.forEach(function (k) {\n      /* a card cannot write its way to a tag by typing the sentinel itself: the\n         marker is dropped first, so the only way to earn one is the real tag */\n      t = t.split(k.open).join('').split(k.close).join('');\n      t = t.replace(k.re, function (_, end) { kept = true; return end ? k.close : k.open; });\n    });\n",
     '    var kept = false;\n',
     ['card-placement-lore-test.js']),
    ('the hidden tag is never put back: the model is shown a sentinel',
     'api.js',
     "      PLAIN_KEEP.forEach(function (k) {\n        t = t.split(k.open).join('<' + k.tag + '>').split(k.close).join('</' + k.tag + '>');\n      });",
     '      /* mutant: no restore */',
     ['card-placement-lore-test.js']),
    ('nothing is stripped at all, so any card markup reaches the model',
     'api.js',
     "      t = t.replace(/<[^>]*>/g, '');",
     '      /* mutant: the generic tag strip is gone */',
     ['card-placement-lore-test.js']),
    ("only rpg_update is kept — the state block's name still disappears",
     'api.js',
     "    { tag: 'state', open: '@@HS_STATE@@', close: '@@HS_END_STATE@@',\n      re: /<\\s*(\\/?)\\s*state\\b[^>]*>/gi }",
     "    { tag: 'state', open: '@@HS_STATE@@', close: '@@HS_END_STATE@@',\n      re: /<\\s*(\\/?)\\s*states\\b[^>]*>/gi }",
     ['card-placement-lore-test.js']),
    ('a card can type the sentinel itself instead of writing a real tag',
     'api.js',
     "      t = t.split(k.open).join('').split(k.close).join('');",
     '      /* mutant: pre-clean dropped */',
     ['card-placement-lore-test.js']),
    # ---- v1.48.21: the request carries one worked example of a scored turn ----------
    ("the example is dropped, and a shape nobody can copy is asked for again",
     'api.js',
     r"      '<rpg_update>' + RPG_EXAMPLE_BLOCK + '</rpg_update>\n' +",
     r"      /* mutant: the example block itself is gone, note left in place */",
     ['rpg-example-test.js']),
    ("the chat shape stops appending it, so the tail loses the only example",
     'api.js',
     "    var rpgExample = rpgExampleNote(session);",
     "    var rpgExample = '';",
     ['rpg-example-test.js']),
    ("the prompt shape stops appending it — one shape fixed, one still broken",
     'api.js',
     "        rpgExampleNote(session),\n        finalNote || '', styleLock(win.messages), character.name + ':']",
     "        finalNote || '', styleLock(win.messages), character.name + ':']",
     ['rpg-example-test.js']),
    ("buried before the transcript instead of closing the request",
     'api.js',
     "    var tail = [recalled && recalled.text, styleLock(win.messages), tailPost, rpgExample, finalNote]",
     "    var tail = [rpgExample, recalled && recalled.text, styleLock(win.messages), tailPost, finalNote]",
     ['rpg-example-test.js']),
    ("an offer switch left on, so a player who refuses tips gets the example anyway",
     'api.js',
     "    if (raw.suggestionsEnabled === false) return '';",
     "    if (false) return '';",
     ['rpg-example-test.js']),
    ("an echo of the template becomes a real award",
     'api.js',
     "    if (rpgReasonIsTemplate(reason)) return null;   /* the example echoed back, not a settlement */",
     "    /* mutant: the guard is gone */",
     ['rpg-example-test.js']),
    ("the guard compares loosely, and a real reason containing the words is swallowed",
     'api.js',
     r"    return String(reason || '').replace(/\s+/g, ' ').trim().toLowerCase() === RPG_EXAMPLE_REASON;",
     r"    return String(reason || '').toLowerCase().indexOf(RPG_EXAMPLE_REASON) !== -1;",
     ['rpg-example-test.js']),
    ("the example and the card spec drift into two different shapes",
     'api.js',
     "  var RPG_EXAMPLE_REASON = 'brief reason';",
     "  var RPG_EXAMPLE_BLOCK = '{\"reason\":\"what the reply settled\",\"changes\":[{\"field\":\"xp\",\"op\":\"add\",\"value\":25}]}';\n  var RPG_EXAMPLE_REASON_UNUSED = 'brief reason';",
     ['rpg-example-test.js']),

    # ---- v1.48.34: the diagnose file, whose whole value is that it is read at accept time ----
    ("the diagnose stamp is dropped, so a chat file is the only record again",
     'app.js',
     "      if (global.Diagnose && Diagnose.factsFor) msg.gen = Diagnose.factsFor(text, session, history, opts);\n",
     "",
     ['diagnose-test.js']),
    ("the ask is no longer handed out, so the diagnosis measures its own paraphrase",
     'api.js',
     "    rpgStatusPrompt: rpgStatusPrompt, parseRpgUpdate: parseRpgUpdate,",
     "    parseRpgUpdate: parseRpgUpdate,",
     ['diagnose-test.js']),
    ("a missing number is read as zero, and every silent reply gains a block at offset 0",
     'diagnose.js',
     "    if (x === null || x === undefined || x === '') return null;",
     "    if (x === undefined || x === '') return null;",
     ['diagnose-test.js']),
    ("an unreadable block is recorded as a readable one, collapsing two failures into one",
     'diagnose.js',
     "        out.read = !!parsed;",
     "        out.read = true;",
     ['diagnose-test.js']),
    ("the diagnose file is handed the whole status object as if it were the rule, so a curve reads as manual",
     'diagnose.js',
     "      input: (function () { try { return API.rpgRuleInput ? String(API.rpgRuleInput(nr) || '') : ''; } catch (e) { return ''; } })(),",
     "      input: (function () { try { return API.rpgRuleInput ? String(API.rpgRuleInput(raw) || '') : ''; } catch (e) { return ''; } })(),",
     ['diagnose-test.js']),
    # ---- v1.48.35: the report has to say WHY a reply produced no card, not just that it did ----
    ("an offer that exists is still reported as a missing card, so every good reply looks broken",
     'diagnose.js',
     "    if (of) return null;\n",
     "",
     ['diagnose-test.js']),
    ("a continuation is no longer recognisable from its own row, so the exemption goes unexplained again",
     'diagnose.js',
     "    var mode = (g && g.mode) || (m.continuationOf ? 'continuation' : null);",
     "    var mode = (g && g.mode) || null;",
     ['diagnose-test.js']),
    ("the mode is stamped as plain whatever happened, which is the state of the art one release ago",
     'diagnose.js',
     "        mode: !opts ? 'normal' : opts.continueFor ? 'continuation'",
     "        mode: !opts ? 'normal' : opts.continueFor ? 'normal'",
     ['diagnose-test.js']),
    ("a card being answered stops recording when, so the wait is unknowable again",
     'app.js',
     "          proposal.state = 'dismissed';\n          proposal.decidedAt = Date.now();",
     "          proposal.state = 'dismissed';",
     ['diagnose-test.js']),
    # ---- v1.48.41: the repeat mark, read by the report for the first time ----
    ("the report’s reach number drifts from the guard that made the mark",
     'diagnose.js',
     "    var beatReach = (typeof API !== 'undefined' && API && API.LOOP_BEAT_REACH) || 12;",
     "    var beatReach = 12;",
     ['diagnose-test.js']),
    ("app.js goes back to a literal of its own for the window",
     'app.js',
     "    }).slice(-(API.LOOP_BEAT_REACH || 12)).map(function (m) { return m.text; });",
     "    }).slice(-12).map(function (m) { return m.text; });",
     ['diagnose-test.js']),
    ("the reach is computed but never said, so a blind spot stays silent",
     'diagnose.js',
     "          'the mark looks back ' + st.beatReach + ' replies, so a lift older than that was never in front of it');",
     "          'and no claim is made here about how far back it looked');",
     ['diagnose-test.js']),
    ("the constant is defined but not exported, so every reader falls back",
     'api.js',
     "    LOOP_BEAT_REACH: LOOP_BEAT_REACH,",
     "",
     ['diagnose-test.js']),

    ("the plural is built by appending s, so two of them print \"replys\"",
     'diagnose.js',
     "    if (n === 1) return word;\n    return /[^aeiou]y$/.test(word) ? word.slice(0, -1) + 'ies' : word + 's';",
     "    return n === 1 ? word : word + 's';",
     ['diagnose-test.js']),
    ("the reply row stops carrying the mark the app already stored on it",
     'diagnose.js',
     "        rep: int(m.repeatBeats, 0),",
     "        rep: 0,",
     ['diagnose-test.js']),
    ("and the bullet that counts marked replies never prints",
     'diagnose.js',
     "    if (st.repeated) {",
     "    if (false) {",
     ['diagnose-test.js']),
    ("and with no mark at all the reach is never reported, so an unmarked deed group reads as a clean bill of health",
     'diagnose.js',
     "    if (!st.repeated && st.deedReps && st.deedReps.length) {",
     "    if (false) {",
     ['diagnose-test.js']),
    ("the deed group is never crossed against the marks, so a retold scene reads as a new event",
     'diagnose.js',
     "      x.rep = rows.filter(function (r) { return x.rows.indexOf(r.n) >= 0 && r.rep; })",
     "      x.rep = [].filter(function (r) { return r; })",
     ['diagnose-test.js']),
    ("and an award on a refused deed is counted as if the player had never refused it",
     'diagnose.js',
     "        if (dr && dr === why && decAt > 0 && awardAt >= decAt) { refusedHit++; refusedRows.push(r.n); break; }",
     "        if (false) { refusedHit++; refusedRows.push(r.n); break; }",
     ['diagnose-test.js']),
    ("an award on a marked reply is counted as if it were unmarked",
     'diagnose.js',
     "      if (r.state === 'applied' || r.state === 'approved') repAwarded++;",
     "      if (false) repAwarded++;",
     ['diagnose-test.js']),
    ("the machine block grows an empty rep key on every deed group",
     'diagnose.js',
     "          if (x.rep && x.rep.length) o.rep = x.rep;",
     "          o.rep = x.rep;",
     ['diagnose-test.js']),
    # ---- v1.48.40: the empty bag, and which fields a block ever touched ----
    ("the gap verdict is still printed on two groups of any size",
     'diagnose.js',
     "      var thin = st.noB.n < 8 || st.withB.n < 8;",
     "      var thin = false;",
     ['diagnose-test.js']),
    ("and the other way, so no chat is ever told about its own length",
     'diagnose.js',
     "      var thin = st.noB.n < 8 || st.withB.n < 8;",
     "      var thin = true;",
     ['diagnose-test.js']),

    ("an empty bag stays unprinted, so the model is shown an absence where a list belongs",
     'api.js',
     "    else if (st.suggestionsEnabled !== false) lines.push('Inventory: empty \u2014 nothing is recorded here yet, so a held thing has no row to change; this list fills only from a change the player approves');",
     "    else if (false) lines.push('');",
     ['rpg-status-test.js']),
    ("the empty line is printed even when the chat is not being asked for a block",
     'api.js',
     "    else if (st.suggestionsEnabled !== false) lines.push('Inventory: empty",
     "    else if (true) lines.push('Inventory: empty",
     ['rpg-status-test.js']),
    ("the ask stops saying a block may carry the item beside the XP",
     'api.js',
     "One block may carry more than one change, and a thing the player now holds that they did not hold before is one of those changes: name it in the same block, beside the XP, because the item list above is the only place a found thing outlives the sentence that found it. ",
     "",
     ['rpg-status-test.js']),
    ("the stamp stops recording which fields a block put forward",
     'diagnose.js',
     "        if (fs.length) out.fields = fs;",
     "        if (fs.length) out.noFields = fs;",
     ['diagnose-test.js']),
    ("the field counts are computed and never printed",
     'diagnose.js',
     "    if (st.offered) {",
     "    if (false) {",
     ['diagnose-test.js']),
    ("a field at zero is reported as though the rules had refused it",
     'diagnose.js',
     "      line += ', and the rules dropped ' + st.drop + ' line' + (st.drop === 1 ? '' : 's') +",
     "      line += ', and the rules dropped ' + (st.drop + 1) + ' line' +",
     ['diagnose-test.js']),
    ("the machine block keeps the bullet but loses the numbers",
     'diagnose.js',
     "        byField: st.byField || {}, offered: st.offered || 0, xpOnly: st.xpOnly || 0, drop: st.drop || 0,",
     "        byField: {}, offered: st.offered || 0, xpOnly: st.xpOnly || 0, drop: st.drop || 0,",
     ['diagnose-test.js']),
    # ---- v1.48.39: a copied deed name, said out loud in the ask ----
    ("the ask names closed deeds without saying their wording must not be reused",
     'api.js',
     "        ' Name the event this reply settles in its own words: a reason copied from that list claims a deed the ledger already holds, which makes a real award read as a second payment for a finished one.';",
     "        '';",
     ['rpg-status-test.js']),
    # ---- v1.48.38: counting a deed name twice, and nothing more than that ----
    ("a dismissal starts counting as a second payment for the deed it refused",
     'diagnose.js',
     "    var byDeed = [];\n    rows.forEach(function (r) {\n      if (r.state !== 'applied' && r.state !== 'approved') return;",
     "    var byDeed = [];\n    rows.forEach(function (r) {\n      if (false) return;",
     ['diagnose-test.js']),
    ("every award becomes a \"repeated deed\" the moment one is logged",
     'diagnose.js',
     "    var deedReps = byDeed.filter(function (x) { return x.n > 1; })",
     "    var deedReps = byDeed.filter(function (x) { return true; })",
     ['diagnose-test.js']),
    ("the repeat is read off the card only, so it vanishes when the card does",
     'diagnose.js',
     "    var byDeed = [];\n    rows.forEach(function (r) {\n      if (r.state !== 'applied' && r.state !== 'approved') return;\n      var why = ((r.offer && r.offer.reason) || (r.award && r.award.reason) || '')",
     "    var byDeed = [];\n    rows.forEach(function (r) {\n      if (r.state !== 'applied' && r.state !== 'approved') return;\n      var why = ((r.offer && r.offer.reason) || '')",
     ['diagnose-test.js']),
    ("the stored award reason stays out of the machine block, so no second pass can re-count it",
     'diagnose.js',
     "          whyA: r.award && r.award.reason ? r.award.reason.slice(0, 160) : null,\n",
     "",
     ['diagnose-test.js']),
    ("the count is computed and never said, which is an instrument nobody reads",
     'diagnose.js',
     "    if (st.deedReps && st.deedReps.length) {",
     "    if (false) {",
     ['diagnose-test.js']),
    # ---- v1.48.37: the settled-deed list, the one line the duplicate award was missing ----
    ("a cut or zero award becomes a precedent for refusing the deed",
     'api.js',
     "      if (!en || Number(en.xp) <= 0) continue;   /* a refused or zero row sets no precedent */",
     "      if (!en) continue;",
     ['rpg-status-test.js']),
    ("the settled list folds on the amount too, so a re-priced deed slips past it",
     'api.js',
     "      var dk = deed.toLowerCase();",
     "      var dk = (lbl + '@@' + deed).toLowerCase();",
     ['rpg-status-test.js']),
    ("the settled list is left unbounded, one line of the ask growing into a changelog",
     'api.js',
     "    for (var q = entries.length - 1; q >= 0 && deeds.length < 3; q--) {",
     "    for (var q = entries.length - 1; q >= 0; q--) {",
     ['rpg-status-test.js']),
    ("a bare \"+15 XP\" label is recited back to the model as if it were a closed deed",
     'api.js',
     "      if (!deed && !/^[+-]?\\d+ XP$/.test(lbl)) deed = lbl;",
     "      if (!deed) deed = lbl;",
     ['rpg-status-test.js']),
    ("the settled-deed clause is dropped, leaving only the ban on copying an amount",
     'api.js',
     "    if (deeds.length) {\n      line += ' Already settled and paid for in this chat: '",
     "    if (false) {\n      line += ' Already settled and paid for in this chat: '",
     ['rpg-status-test.js']),
    ("the ask keeps quoting the most recent award whole beside the ban on copying it",
     'api.js',
     "    var what = !last ? '' : (deeds.length ? ((last.xp >= 0 ? '+' : '') + last.xp + ' XP')",
     "    var what = !last ? '' : (false ? ((last.xp >= 0 ? '+' : '') + last.xp + ' XP')",
     ['rpg-status-test.js']),
    # ---- v1.48.36: the pair of phone reports, and the three claims they retired ----
    ("a moved alt-index is called a swipe even on a row that never recorded its mode",
     'diagnose.js',
     "    if (num(m.altIdx) > 0) return g && g.mode ? 'swiped' : 'swiped-or-reroll';",
     "    if (num(m.altIdx) > 0) return 'swiped';",
     ['diagnose-test.js']),
    ("a swiped row stops saying which take its numbers were taken on",
     'diagnose.js',
     "      if (r.altIdx > 0 && r.alts > 0) {\n",
     "      if (false) {\n",
     ['diagnose-test.js']),
    ("the card hash is dropped, so a chat growing looks like a card edit again",
     'diagnose.js',
     "      fingerprintCard: fingerprint(rule.rule + '\\u0000' + (char ? char.postHistory || '' : '')),\n",
     "",
     ['diagnose-test.js']),
    ("a reply cap that moved mid-chat is left unmentioned",
     'diagnose.js',
     "      if (caps.length > 1) {\n",
     "      if (false) {\n",
     ['diagnose-test.js']),
    ("the diagnose module is left out of index.html, where it can never run",
     'horde-studio-mobile/index.html',
     '<script src="js/diagnose.js"></script>\n',
     "",
     ['diagnose-test.js']),
]

TIMEOUT = 240


def run_suite(name):
    """(ok, first failure line). A suite that cannot start is a failure."""
    try:
        p = subprocess.run(['timeout', str(TIMEOUT), 'node', os.path.join(TESTS, name)],
                           cwd=ROOT, capture_output=True, text=True)
    except Exception as e:                                    # pragma: no cover
        return False, 'could not run: %s' % e
    why = ''
    for line in (p.stdout or '').split('\n'):
        if 'FAIL' in line:
            why = line.strip()[:160]
            break
    if p.returncode not in (0, 1):
        why = why or ('exit %d: %s' % (p.returncode, (p.stderr or '').strip()[:160]))
    return p.returncode == 0, why


def resolve(rel):
    """A bare name is a file in horde-studio-mobile/js; a path with a slash in it is
    relative to the repo root, which is how the Android wrapper is covered too."""
    return rel if '/' in rel else os.path.join(JS, rel)


def read(rel):
    with open(resolve(rel), encoding='utf-8') as f:
        return f.read()


def write(rel, text):
    with open(resolve(rel), 'w', encoding='utf-8') as f:
        f.write(text)


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    only = ''
    if '--only' in sys.argv:
        only = args[0] if args else ''
    entries = [m for m in MUTATIONS if not only or only.lower() in m[0].lower()]

    if '--dump' in sys.argv:
        # The list is data, and a test that re-parses this file to read it will get
        # it wrong the way tests/mutation-harness-test.js did twice: a row written
        # with single quotes, or an anchor carrying a newline, slipped past its
        # anchor check. So the harness is asked what it holds, in its own terms.
        print(json.dumps([{'name': m[0], 'file': m[1], 'find': m[2], 'repl': m[3],
                           'suites': list(m[4])} for m in MUTATIONS], indent=1))
        return 0

    if '--list' in sys.argv:
        for m in MUTATIONS:
            print('%-58s %s  [%s]' % (m[0], m[1], ', '.join(m[4])))
        print('\n%d mutations, each killing at least one suite.' % len(MUTATIONS))
        return 0

    print('mutation-check: %d breaks\n' % len(entries))

    # A suite that is already red proves nothing about the break, so check first.
    needed = sorted({s for m in entries for s in m[4]})
    baseline = [(s, run_suite(s)[0]) for s in needed]
    bad = [s for s, ok in baseline if not ok]
    if bad:
        print('REFUSING to run: these suites are already failing on the source as it is:')
        for b in bad:
            print('   ' + b)
        print('Fix them first — a red baseline makes every result below meaningless.')
        return 2

    killed = lost = survived = 0
    for name, rel, old, new, suites in entries:
        src = read(rel)
        n = src.count(old)
        if n != 1:
            print('ANCHOR  %-58s %s: %r found %d times, want 1' % (name, rel, old[:48], n))
            lost += 1
            continue
        try:
            write(rel, src.replace(old, new, 1))
            died = []
            for s in suites:
                ok, why = run_suite(s)
                if not ok:
                    died.append(s)
                    print('  killed by %-34s %s' % (s, why))
            if died:
                print('KILLED  %s' % name)
                killed += 1
            else:
                print('SURVIVED %s — every named suite still passes, so nothing here '
                      'tests what this break changes' % name)
                survived += 1
        finally:
            write(rel, src)

    print('\n%d killed, %d survived, %d anchors lost.' % (killed, survived, lost))
    if survived or lost:
        print('A survived break means the check is decorative; an anchor lost means this '
              'list went stale when the source moved. Both need fixing before release.')
        return 1
    print('Every break is caught by at least one suite.')
    return 0


if __name__ == '__main__':
    sys.exit(main())
