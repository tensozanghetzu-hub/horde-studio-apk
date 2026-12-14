/* v1.48.34 — one file that answers why a turn did or did not produce a block.
 *
 * Why this exists beside the transcript export and not inside it: a
 * `.hordechat.json` is a transcript, and a transcript cannot answer the
 * questions a generation failure asks. It carries no model, no caps, no
 * provider token counts, not one word of the rule text or of the card's own
 * instructions, and nothing about WHERE in a reply a block sat — because a chat
 * file is written from the stored row, and the stored row is written after the
 * block has been stripped out of the text. So "the long replies are the ones
 * that stay silent" is a pattern that could only be argued from reply length,
 * from two files and a folder label, by someone who cannot see the app.
 *
 * This reads, and only reads. No message is edited, no proposal is decided, and
 * nothing here grants or withholds anything: the player's veto stays the only
 * way a number lands. The one call with a side effect is the request builder,
 * which overwrites the app-wide assembly record — so the rebuild happens LAST,
 * after every other number has come from the per-turn stamps written by
 * `factsFor` at the moment each reply was accepted.
 */
(function (global) {
  'use strict';

  var Store = global.Store, API = global.API;

  /* The block's two halves, spelled the way the parser spells them. Finding the
     open tag in the text BEFORE the strip is what tells "emitted and rejected"
     apart from "never emitted" — after the strip the two are the same bytes. */
  var OPEN = /<\s*rpg_update\s*>/i;
  var CLOSE = /<\s*\/\s*rpg_update\s*>/i;
  var CUT = /<\s*(?:SCENE_CUT|SCENE_SKIP)\s*>/i;
  var ASK_HEAD = 'PLAYER RPG STATUS';
  var MAX_ROWS = 400;
  var TAIL = 90;
  var VERBATIM = 9000;

  function esc(x) {
    return String(x == null ? '' : x)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  /* null has to stay null. Number(null) is 0, and a stamp full of zeros would
     read as "recorded, and the answer was nothing" — worse than a gap. */
  function num(x) {
    if (x === null || x === undefined || x === '') return null;
    var n = Number(x);
    return isFinite(n) ? n : null;
  }
  function int(x, d) { var n = num(x); return n === null ? d : Math.round(n); }
  function one(x) { return x == null || x === '' ? '—' : String(x); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function day(ts) {
    var n = num(ts);
    if (n === null) return '—';
    var d = new Date(n);
    if (isNaN(d.getTime())) return '—';
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }
  function clip(s, n) { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n) + '…' : s; }
  /* One table cell out of anything. A reply's tail carries newlines and pipes,
     and both would break the table the cell belongs to. */
  function cell(s, n) {
    return clip(String(s == null ? '' : s).replace(/\s+/g, ' ').trim(), n)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/\|/g, '\\|');
  }
  function shortModel(m) { return clip(String(m || '—').split('/').pop(), 40); }
  function h(t) { return '\n## ' + t + '\n\n'; }
  /* A card-era fingerprint. The text itself is printed too, so this is only for
     telling two runs apart at a glance when both are on screen. */
  function fingerprint(s) {
    var str = String(s == null ? '' : s), hash = 2166136261;
    for (var i = 0; i < str.length; i++) {
      hash ^= str.charCodeAt(i);
      hash = (hash * 16777619) >>> 0;
    }
    return hash.toString(36);
  }

  /* Percentiles the small-sample way (nearest rank), which is all a chat of a
     few dozen turns can support. Zeros for an empty list, so the caller can
     print "nothing to count" without a special case. */
  function quantiles(vals) {
    var v = (vals || []).map(num).filter(function (x) { return x !== null; }).sort(function (a, b) { return a - b; });
    if (!v.length) return { n: 0, med: 0, p90: 0, max: 0, min: 0 };
    function rank(p) { return v[Math.min(v.length - 1, Math.max(0, Math.ceil(p * v.length) - 1))]; }
    return { n: v.length, med: rank(0.5), p90: rank(0.9), max: v[v.length - 1], min: v[0] };
  }

  /* ------------------------------------------------------------------ *
   * 1. the per-turn stamp — the only place that ever sees a reply while
   *    its block is still in the text
   * ------------------------------------------------------------------ */

  /** What just happened, observed now, while it is still true.
   *
   *  Called from the accept path: the reply still holds the block, the provider
   *  has just reported why it stopped, and the assembly record still describes
   *  THIS request. Every field is a length, an offset or a number somebody else
   *  computed. Nothing here decides whether the reply deserved a block — the
   *  card states the rule and the player applies it, and an app-side guess would
   *  turn the ledger into the thing it exists to check.
   *
   *  Returns null rather than throwing: a stamp is worth having and never worth
   *  a failed reply over.
   */
  function factsFor(text, session, turns, opts) {
    try {
      var t = String(text == null ? '' : text);
      var s = settingsFor(session);
      var out = {
        at: Date.now(),
        len: t.length,
        blk: null,
        closed: null,
        finish: (API && API.lastFinish ? API.lastFinish() : null) || null,
        provider: s.provider || 'horde',
        model: shortModel(s.model),
        temp: num(s.temperature),
        topP: num(s.topP),
        topK: num(s.topK),
        repPen: num(s.repPen),
        replyCap: API && API.maxTokensOf ? API.maxTokensOf(s) : int(s.maxTokens, 400),
        ledger: !!(session && session.rpgStatus && session.rpgStatus.enabled === true),
        ask: 0,
        /* Which reply this was, from the options the send path was handed. A
           re-roll, a replaced bubble and a continuation are deliberately not
           offered a card to review (app.js:3866), so a block parsed in one of
           those modes was read and dropped by design. Without the mode on the
           row, the first phone report could not tell that from a failure: the
           reply that proved this chat worked (reply 3, `changes 1 · state none`)
           was ambiguous for exactly this reason. */
        mode: !opts ? 'normal' : opts.continueFor ? 'continuation'
          : opts.replaceBubble ? 'replace' : opts.rerollFor ? 'reroll' : 'normal'
      };
      /* The ask's size is worth one rebuild of the one string the app already
         builds per turn, because "the rule was in there" is the question every
         diagnosis starts from and the transcript can never answer it. */
      if (out.ledger && API && API.rpgStatusPrompt) {
        try {
          out.ask = String(API.rpgStatusPrompt(session, turns || []) || '').length;
        } catch (e) { out.ask = -1; }
      }
      /* The parser runs either way, because it also reads a fenced or trailing
         object with no tag around it — and the three outcomes must not collapse
         into one. Silence leaves `read` unset, so it can never be counted as a
         parse failure; a tag with unreadable JSON sets read=false, which is the
         parser's problem and not the card's; a proposal without the tag is the
         model cooperating anyway. A stored chat row shows all three as the same
         text, which is precisely why this is written here and not derived later. */
      var o = t.search(OPEN);
      var parsed = null;
      try { parsed = API && API.parseRpgUpdate ? API.parseRpgUpdate(t) : null; } catch (e) { parsed = null; }
      if (o >= 0) {
        out.blk = o;
        out.closed = t.slice(o).search(CLOSE) >= 0;
        out.read = !!parsed;
      } else if (parsed) {
        out.bare = true;
        out.read = true;
      }
      if (parsed && parsed.changes) out.changes = parsed.changes.length;
      /* Which FIELDS a block put forward, not just how many lines. A player noticed the
         card had never once offered the loot the prose handed over, and the reply text
         cannot answer that: the block is stripped before the row is stored, and a count
         of changes says "1" whether it was an award or a bag. Names only — no values, so
         this records the shape of an offer and never copies a deed out of it. */
      if (parsed && Array.isArray(parsed.changes) && parsed.changes.length) {
        var fs = [];
        parsed.changes.forEach(function (c) {
          var k = String((c && c.field) || '').toLowerCase().replace(/\s+/g, '');
          if (k && fs.indexOf(k) < 0) fs.push(k);
        });
        if (fs.length) out.fields = fs;
      }
      var c = t.search(CUT);
      if (c >= 0) out.cutAt = c;
      var asm = API && API.lastAssembly ? API.lastAssembly() : null;
      if (asm) {
        out.sent = int(asm.sent, 0);
        out.turns = int(asm.available, 0);
        out.turnsCut = int(asm.cut, 0);
        out.budgetCut = int(asm.trimmedByBudget, 0);
        out.capCut = int(asm.droppedByCap, 0);
        out.examplesCut = int(asm.examplesDropped, 0);
        out.bytes = int(asm.bytes, 0);
        out.cap = int(asm.cap, 0);
        out.overCap = asm.overCap === true;
        out.cardTokens = int(asm.cardTokens, 0);
        out.historyCap = int(asm.historyTokens, 0);
        out.replyTokens = int(asm.replyTokens, 0);
        out.window = int(asm.modelWindow, 0);
        out.recallTokens = asm.recall && asm.recall.on === true ? int(asm.recall.tokens, 0) : 0;
      }
      return out;
    } catch (e) { return null; }
  }

  /* The settings a turn really ran under: the app's, then the character's, then
     the chat's. Same order as the send path, so a stamp describes the request
     that was made and not the number in the settings screen. */
  function settingsFor(session) {
    var base = Object.assign({}, Store.settings || {});
    var ch = null, list = Store.characters || [], li;
    /* The in-memory cache, not Store.getCharacter: that one answers sync-or-async
       depending on whether the id is cached, and a stamp cannot await anything. */
    for (li = 0; li < list.length; li++) {
      if (list[li] && session && list[li].id === session.charId) { ch = list[li]; break; }
    }
    if (ch) {
      if (ch.temperature !== null && ch.temperature !== undefined) base.temperature = ch.temperature;
      if (ch.maxTokens) base.maxTokens = ch.maxTokens;
      if (ch.model) base.model = ch.model;
    }
    var ov = (session && session.overrides) || {};
    if (ov.temperature !== null && ov.temperature !== undefined && ov.temperature !== '') base.temperature = ov.temperature;
    if (ov.maxTokens) base.maxTokens = ov.maxTokens;
    return base;
  }

  /* ------------------------------------------------------------------ *
   * 2. reading a chat
   * ------------------------------------------------------------------ */

  function replyRows(msgs) {
    var rows = [], ai = 0, prev = null;
    (msgs || []).forEach(function (m) {
      if (!m) return;
      if (m.role !== 'assistant') { prev = m; return; }
      ai++;
      var g = m.gen || null, raw = String(m.text || ''), aw = awardOf(m), of = offered(m);
      /* A stamped row is measured on the reply as it arrived, block still inside
         it; an unstamped one can only be measured on what survived, and the two
         lengths must never be read as if they were the same quantity. */
      var len = (g && num(g.len) !== null) ? num(g.len) : raw.length;
      var blkAt = (g && num(g.blk) !== null) ? num(g.blk) : null;
      var via = g && g.bare ? 'bare' : (blkAt !== null ? 'tag' : null);
      var state = of && of.state ? of.state : (m.rpgAward ? 'approved' : '');
      rows.push({
        n: ai, text: raw, g: g, stamped: !!g, len: len, blkAt: blkAt, via: via,
        /* The stored length, kept beside the stamped one rather than instead of it:
           on a reply the player swiped to another take the two are lengths of two
           different texts, and only the stamp saw the one that carried the block. */
        rawLen: raw.length,
        /* How many whole sentences this reply lifted from an earlier one, as the app
           already decided it (views.js puts a chip on it). Read here so the report can
           pair it with an award; never written back, never a reason to withhold. */
        rep: int(m.repeatBeats, 0),
        alts: int(m.alts && m.alts.length, 0), altIdx: int(m.altIdx, 0),
        pct: (blkAt !== null && len > 0) ? Math.round((blkAt / len) * 100) : null,
        had: blkAt !== null || via === 'bare' || !!m.rpgAward || state === 'dismissed' || state === 'pending'
          || (g && g.read === true),
        closed: (g && blkAt !== null) ? g.closed !== false : null,
        read: g ? g.read !== false : null,
        state: state, award: aw, offer: of,
        sum: aw ? int(aw.xp, 0) : 0,
        dropped: aw && aw.cut ? aw.cut.length : 0,
        /* The proposal's tap time. An award's own `at` is a turn ordinal and not a
           timestamp, so it is reported separately rather than blended in. */
        /* v1.48.35: the offer is built from the same parse that filled `read`, and
           then attached only if the reply qualifies — so `read true · changes 1`
           with no offer on the message is a real state, not a contradiction. Name
           why: the mode the reply was generated in, or a later edit or swipe that
           deleted the card with the words that earned it. */
        whyNoCard: whyNoCard(m, g, of),
        decAt: of ? of.decided : null,
        /* The award's own turn, read off the RAW stored award rather than the normalized one:
           `rpgAwardIn` keeps xp, from, label, reason, speaker and cut, and drops `at`, so reading
           it off `aw` made this field null on every row. Both this and a refusal's `at` are the
           session's messageCount at the moment of the action, which is what lets the report tell
           a payment made in good faith before a refusal from one that landed after it. */
        awardAt: num(m.rpgAward && m.rpgAward.at),
        promptChars: prev ? String(prev.text || '').length : null,
        gap: (prev && num(prev.createdAt) !== null && num(m.createdAt) !== null)
          ? Math.round(num(m.createdAt) - num(prev.createdAt)) : null,
        /* v1.48.49: the refused-deed list as this reply's filter read it, stamped on
           the message at generation time (app.js). Null on rows written before this
           build. This is what separates "the filter failed to drop the deed" from
           "the list was empty when the filter ran": a refused row whose deed IS in
           its own snapshot is a filter miss; one whose deed is NOT in its snapshot
           was correctly not dropped, because the refusal had not reached the list. */
        decSnap: m.rpgDeclinedSnap == null ? null : String(m.rpgDeclinedSnap)
      });
      prev = null;
    });
    return rows;
  }

  function tally(msgs) {
    var out = { approved: 0, dismissed: 0, pending: 0, unread: 0, dropped: 0, granted: 0 };
    var waits = [];
    (msgs || []).forEach(function (m) {
      if (!m || m.role !== 'assistant') return;
      var of = offered(m), aw = awardOf(m);
      if (m.rpgAward) { out.approved++; out.granted += aw ? int(aw.xp, 0) : 0; }
      else if (of && of.state === 'pending') out.pending++;
      else if (of && of.state === 'dismissed') out.dismissed++;
      if (aw && aw.cut) out.dropped += aw.cut.length;
      if (m.rpgUpdateUnread === true) out.unread++;
      /* How long a card sat before it was answered. Both ends are stored on the
         card, so a chat from an older build simply has none and says so — an
         unmeasured wait is reported as unmeasured, never as zero. */
      if (of && of.made !== null && of.decided !== null && of.decided >= of.made) waits.push(of.decided - of.made);
    });
    out.timed = waits.length;
    out.waitMed = waits.length ? quantiles(waits).med : null;
    return out;
  }

  function dur(ms) {
    var n = num(ms);
    if (n === null) return '—';
    if (n < 1000) return n + 'ms';
    if (n < 90000) return Math.round(n / 1000) + 's';
    if (n < 5400000) return Math.round(n / 60000) + 'm';
    return (n / 3600000).toFixed(1) + 'h';
  }

  function statsFor(rows, session) {
    var withB = [], noB = [], silentLate = 0, unclosed = 0, unreadable = 0, stamped = 0, noCard = {};
    rows.forEach(function (r) { (r.had ? withB : noB).push(r.len); });
    var w = quantiles(withB), q = quantiles(noB);
    rows.forEach(function (r) {
      if (r.closed === false) unclosed++;
      if (r.g && r.g.read === false) unreadable++;
      if (r.stamped) stamped++;
      if (!r.had && w.p90 > 0 && r.len > w.p90) silentLate++;
      /* Who is missing a card, and on what grounds. `spun:continuation` and
         friends are the app declining to offer by design; `unoffered` is the one
         that has no innocent reading, and before the mode was recorded the two
         could not be told apart from a phone report at all. */
      if (r.whyNoCard) noCard[r.whyNoCard] = int(noCard[r.whyNoCard], 0) + 1;
    });
    /* v1.48.38: the same words pricing two awards. A round-38 phone chat paid
       “Clearing three goblins at the edge gate” three times over nine turns, and the two
       readings of that are opposite — either one deed billed twice, or a new event
       (looting the orcs that fell after it) wearing the previous award's label. Only
       the prose can tell, which is exactly why this counts and nothing more: it points
       at the replies to read. An award's `why` is preferred, and the stored award's own
       reason is the fallback, because a swipe deletes the offer and an edit deletes the
       card, while a row the player approved keeps what the ledger was actually moved by. */
    var byDeed = [];
    rows.forEach(function (r) {
      if (r.state !== 'applied' && r.state !== 'approved') return;
      var why = ((r.offer && r.offer.reason) || (r.award && r.award.reason) || '')
        .replace(/\s+/g, ' ').trim();
      if (!why) return;
      var k = why.toLowerCase();
      var g = null;
      byDeed.forEach(function (x) { if (!g && x.k === k) g = x; });
      if (g) { g.n++; g.rows.push(r.n); return; }
      byDeed.push({ k: k, why: why, n: 1, rows: [r.n] });
    });
    var deedReps = byDeed.filter(function (x) { return x.n > 1; })
      .sort(function (a, b) { return b.n - a.n || a.rows[0] - b.rows[0]; });

    /* v1.48.41: this report has told a player to \u201cread the prose on those replies\u201d every
       time a deed name recurred, because only prose says whether the second award is a new
       event or the same scene retold. The app already knew half of that and never used it
       here: `msg.repeatBeats` counts the whole sentences a reply lifted from an earlier one.
       Counted, not acted on \u2014 a retold scene is often an earned one, and a repeat mark is a
       generation fact rather than a ledger one. What the pairing buys is the shape: a
       repeated deed whose later award sits on a marked reply is one event told twice, and
       a ledger that prices by deed will happily pay for the telling. */
    var beatReach = (typeof API !== 'undefined' && API && API.LOOP_BEAT_REACH) || 12;
    var repeated = 0, repAwarded = 0, repRows = [];
    rows.forEach(function (r) {
      if (!r.rep) return;
      repeated++; repRows.push(r.n);
      if (r.state === 'applied' || r.state === 'approved') repAwarded++;
    });
    byDeed.forEach(function (x) {
      x.rep = rows.filter(function (r) { return x.rows.indexOf(r.n) >= 0 && r.rep; })
        .map(function (r) { return r.n; });
    });
    /* Counted off every reply that carried a readable block — an unanswered card is
       included, because the offer still shows what was on it. `drop` is the separate
       count of lines the RULES threw away, which is what tells a field the model never
       proposed apart from one it proposed and the app refused. */
    var byField = {}, offered = 0, xpOnly = 0, drop = 0;
    rows.forEach(function (r) {
      drop += int(r.dropped, 0);
      var f = r.g && Array.isArray(r.g.fields) ? r.g.fields : null;
      if (!f || !f.length) return;
      offered++;
      f.forEach(function (k) { byField[k] = int(byField[k], 0) + 1; });
      if (f.length === 1 && f[0] === 'xp') xpOnly++;
    });
    /* v1.48.43: the refusal the app writes into the ask is the player's own judgement —
       "REFUSED BY THE PLAYER, do not offer again in this chat: +40 XP for <deed>" — and it is
       advice to the model, not a rule the app enforces. Measured on the round-48 export: the
       ice-bridge beast was refused at reply 57, the line stayed in the ask for every reply
       after it, the model proposed the identical deed again at reply 81, and the tap paid it.
       Counted here so the report can say when the line did not hold. Nothing is withheld,
       refused or decided by this count: the tap is still the only thing that moves XP. */
    var declined = (session && session.rpgStatus && Array.isArray(session.rpgStatus.declined))
      ? session.rpgStatus.declined : [];
    var refusedHit = 0, refusedRows = [];
    /* v1.48.49: the same count, split by what the row's own snapshot says. `refusedHit`
       stays the headline — a deed the player refused, re-offered and paid — but the two
       halves are different faults. A hit whose deed WAS in the row's `decSnap` (the list
       as the filter read it) is a filter miss: the list held the refusal and the offer
       was still made. A hit whose deed was NOT in its snapshot was not a filter failure —
       the refusal had not reached the list when the filter ran, so the filter correctly
       let it through and the divergence is upstream of the filter. Rows written before
       this build carry no snapshot and land in neither half, keeping the headline honest. */
    var refusedFilterMiss = 0, refusedFilterMissRows = [], refusedAbsentAtTime = 0, refusedAbsentRows = [];
    rows.forEach(function (r) {
      if (r.state !== 'applied' && r.state !== 'approved') return;
      var why = ((r.offer && r.offer.reason) || (r.award && r.award.reason) || '')
        .replace(/\s+/g, ' ').trim().toLowerCase();
      if (!why) return;
      var awardAt = Math.floor(Number(r.awardAt) || 0);
      /* The deed as this row's own filter saw it, if this build stamped one. The
         snapshot stores each reason truncated to 60 chars, so an exact comparison
         would miss any deed longer than that — the ice-bridge reason is ~73. Match
         the same way the filter does: exact, or one side containing the other with
         the contained string long enough to be a deed. */
      var inSnap = r.decSnap == null ? null
        : String(r.decSnap).split(' || ').some(function (x) {
          var sx = x.replace(/\s+/g, ' ').trim().toLowerCase();
          if (!sx) return false;
          if (sx === why) return true;
          var contained = (why.indexOf(sx) !== -1) ? sx : ((sx.indexOf(why) !== -1) ? why : null);
          return !!(contained && contained.length >= 25);
        });
      for (var di = 0; di < declined.length; di++) {
        var dr = String((declined[di] && declined[di].reason) || '').replace(/\s+/g, ' ').trim().toLowerCase();
        var decAt = Math.floor(Number(declined[di] && declined[di].at) || 0);
        /* v1.48.44: both stamps are the session's messageCount at the moment of the action, so
           they compare. The round-49 export counted row 56 — the ice-bridge beast's FIRST payment,
           approved at turn 111, twenty-four replies BEFORE the refusal was recorded — alongside
           row 81, the one the bullet is actually about. An award approved before the refusal
           existed is a payment the player made in good faith, not a refusal that did not hold.
           When the timing is not on either side the report stays quiet rather than accuse. */
        if (dr && dr === why && decAt > 0 && awardAt >= decAt) {
          refusedHit++; refusedRows.push(r.n);
          if (inSnap === true) { refusedFilterMiss++; refusedFilterMissRows.push(r.n); }
          else if (inSnap === false) { refusedAbsentAtTime++; refusedAbsentRows.push(r.n); }
          break;
        }
      }
    });
    return { n: rows.length, withB: w, noB: q, silentLate: silentLate, unclosed: unclosed,
      unreadable: unreadable, stamped: stamped, noCard: noCard, deedReps: deedReps,
      byField: byField, offered: offered, xpOnly: xpOnly, drop: drop,
      repeated: repeated, repAwarded: repAwarded, repRows: repRows, beatReach: beatReach,
      refusedHit: refusedHit, refusedRows: refusedRows,
      refusedFilterMiss: refusedFilterMiss, refusedFilterMissRows: refusedFilterMissRows,
      refusedAbsentAtTime: refusedAbsentAtTime, refusedAbsentRows: refusedAbsentRows };
  }

  /* Read through rpgView rather than off the raw record: the view is the same
     reading the app's own sheet uses, including the per-turn ceiling and what
     the curve refused, so a diagnosis cannot quote a number the app never used. */
  function ruleView(session) {
    var raw = session && session.rpgStatus;
    var on = !!(raw && raw.enabled === true);
    var v = null, nr = null;
    try { v = on && API.rpgView ? API.rpgView(raw) : null; } catch (e) { v = null; }
    /* rpgRule is what the app solved the setting into — a curve, a step, a ceiling,
       and the one line of text the player typed or the card shipped. Read it
       through the same view the sheet reads, because `rpgRule` wants the RULE and
       `session.rpgStatus` is the whole status object: hand it that and a chat
       playing a 20-step curve answers "manual", which is the one wrong number a
       diagnosis cannot afford. The fallback is the same path for a chat whose
       ledger is off, where there is no view to agree with. */
    try { nr = (v && v.rule) || (API.rpgRule ? API.rpgRule(raw && raw.rule) : null); } catch (e) { nr = null; }
    var lim = (v && v.limits) || {};
    return {
      on: on,
      /* The chat's own words, not the app's rendering of them: a typed sentence
         survives as itself, a curve arrives as an object with a `text` line. */
      rule: (typeof (raw && raw.rule) === 'string') ? raw.rule
        : (raw && raw.rule && raw.rule.text != null ? String(raw.rule.text) : ''),
      input: (function () { try { return API.rpgRuleInput ? String(API.rpgRuleInput(nr) || '') : ''; } catch (e) { return ''; } })(),
      raw: raw && raw.rule != null ? raw.rule : null,
      step: nr ? num(nr.step) : null,
      base: nr ? num(nr.base) : null,
      growth: nr ? num(nr.growth) : null,
      steps: nr && Array.isArray(nr.steps) ? nr.steps.join(', ') : '',
      rendered: v && v.text ? String(v.text) : '',
      curve: nr ? String(nr.curve || 'manual') : 'manual',
      level: v ? num(v.level) : null,
      xp: v ? num(v.xp) : null,
      bank: v ? num(v.bank) : null,
      toNext: v ? num(v.toNext) : null,
      refused: v ? int(v.refused, 0) : 0,
      cap: int(lim.max, 0),
      cost: int(lim.cost, 0),
      suggestions: !(raw && raw.suggestionsEnabled === false),
      logged: raw && Array.isArray(raw.log) ? raw.log.length : 0,
      reset: int(raw && raw.resetCount, 0)
    };
  }

  /** One reply's own record: what was offered, what was kept, what the parser
   *  threw away, and what was said about it. The dropped lines matter as much as
   *  the kept ones — a reply whose block was read and refused is a reply the
   *  transcript shows as silent. */
  function awardOf(m) {
    var a = null;
    try { if (m.rpgAward && API.rpgAwardIn) a = API.rpgAwardIn(m.rpgAward, m); } catch (e) { a = null; }
    return a;
  }
  function offered(m) {
    var p = m.rpgStatusProposal;
    if (!p) return null;
    return {
      state: String(p.state || ''),
      reason: String(p.reason == null ? '' : p.reason).replace(/\s+/g, ' ').trim(),
      changes: Array.isArray(p.changes) ? p.changes.length : 0,
      /* The offer's own two timestamps, and only those: `at` is not a field the app
         ever writes, so reading it produced a null that looked like a fact about the
         chat rather than a fact about this file. `decided` is real from v1.48.35 on,
         when the apply and dismiss taps started stamping it. */
      made: p.createdAt == null ? null : num(p.createdAt),
      decided: p.decidedAt == null ? null : num(p.decidedAt)
    };
  }

  /* Why a reply that could have produced a card did not, as far as the stored row
     can still say. Three of these are design and one is a fault, which is the
     whole reason the function exists: a block the app read and did not offer is
     not automatically a bug. `spun:*` covers the replies `generateReply`
     deliberately never offers — a re-roll, a replaced take, a continuation
     (app.js:3866) — and a continuation still carries `continuationOf` on the row
     itself, so that one is provable even in a chat made before this field was
     stamped. `swiped` is the alt-index having moved; `unread` and `empty` are the
     parser's own verdicts. Anything else is `unexplained`, and says so rather
     than guessing at an edit, which leaves no mark on a row at all. */
  function whyNoCard(m, g, of) {
    if (of) return null;
    var mode = (g && g.mode) || (m.continuationOf ? 'continuation' : null);
    if (mode && mode !== 'normal') return 'spun:' + mode;
    if (g && g.read === false) return 'unread';
    /* `altIdx` off zero means a take was moved to after the first one landed, and two
       different things do that: a re-roll, where the offer gate never made a card for
       the new take, and a swipe, where a card existed and was deleted with the take it
       belonged to (app.js:7014). Nothing about the row's own times separates them — a
       stamp is always younger than its row by the whole generation wait, seconds to
       minutes — so the mode field is the only thing that does, and only for a reply
       written from v1.48.35 on. An older row gets the honest answer instead of a
       guess: reply 3 of the first phone run is one, and it is still worth saying that
       either way the model was not the one that stayed silent. */
    if (num(m.altIdx) > 0) return g && g.mode ? 'swiped' : 'swiped-or-reroll';
    if (g && g.blk !== null && (g.changes || 0) === 0) return 'empty';
    /* A block was read, lines were standing to be offered, and no card exists.
       That one is worth a look, so it gets its own word instead of silence. */
    return (g && g.read === true && (g.changes || 0) > 0) ? 'unoffered' : null;
  }

  /* ------------------------------------------------------------------ *
   * 3. the report
   * ------------------------------------------------------------------ */

  function providerSection(settings, out) {
    out.push('The provider keeps its own account of every request, written by the code that made '
      + 'them. Metadata only — the app stores no prompt and no completion here and never will. '
      + 'An empty list means this device has not talked to this endpoint, not that nothing happened.');
    out.push('');
    var ev = [];
    try { ev = (API.openRouterActivity ? API.openRouterActivity(settings) : []) || []; } catch (e) { ev = []; }
    if (!ev.length) out.push('_No provider events on this device for this key._');
    else {
      out.push('| when | kind | status | provider | model | prompt | completion | note |');
      out.push('| --- | --- | --- | --- | --- | --- | --- | --- |');
      ev.slice(0, 60).forEach(function (e) {
        if (!e) return;
        out.push('| ' + day(e.at) + ' | ' + cell(one(e.kind), 12) + ' | ' + cell(one(e.status), 8)
          + ' | ' + cell(one(e.provider), 18) + ' | ' + cell(one(e.model), 32) + ' | ' + cell(one(num(e.promptTokens)), 9)
          + ' | ' + cell(one(num(e.completionTokens)), 9) + ' | ' + cell(one(e.diagnosis || e.message), 40) + ' |');
      });
      var today = null;
      try { today = API.openRouterActivityToday ? API.openRouterActivityToday(settings) : null; } catch (e) { today = null; }
      if (today && today.stats) {
        var t = today.stats;
        out.push('');
        out.push('Today: ' + int(t.requests, 0) + ' requests, ' + int(t.successes, 0) + ' ok, '
          + int(t.failures, 0) + ' failed, ' + int(t.promptTokens, 0).toLocaleString()
          + ' prompt tokens and ' + int(t.completionTokens, 0).toLocaleString() + ' completion tokens over '
          + int(t.tokenReports, 0) + ' reported uses. A reported `prompt` near the model\'s window, with a '
          + '`completion` at or under the reply cap, is the whole of the headroom question.');
      }
      var rate = ev.filter(function (e) { return e && e.rateLimit; });
      if (rate.length) {
        out.push('');
        out.push('Rate-limit headers on ' + rate.length + ' of these responses: `'
          + cell(JSON.stringify(rate[0].rateLimit), 380) + '`');
      }
    }
  }

  /* The request that would be made right now. Rebuilt rather than replayed, and
     labelled so: it is the only way to see the ask and the transcript in the
     order the model sees them, and it is written after every stamped number has
     already been taken, so overwriting the shared record costs nothing. */
  function rebuildSection(input, out) {
    var session = input.session, char = input.character, msgs = input.messages;
    out.push('Rebuilt on the tap, not recorded at send time. The per-reply numbers came from the build '
      + 'that made each reply; this is the request that would be made NOW. Where the two disagree, the '
      + 'row is the one to believe. Doing this rewrites the app-wide assembly record, which is why it is '
      + 'the last thing here and why nothing above reads that record back.');
    out.push('');
    try {
      var ov = session.overrides || {};
      var s = settingsFor(session);
      var turns = (msgs || []).filter(function (m) { return m && (m.role === 'user' || m.role === 'assistant'); });
      var built = s.provider === 'horde'
        ? [API.buildPrompt(char, session, turns, s, ov.note || null,
          API.HORDE_CTX_TOKENS - (API.maxTokensOf ? API.maxTokensOf(s) : 400) - 64)]
        : API.buildChat(char, session, turns, s, ov.note || null);
      var askTxt = API.rpgStatusPrompt ? String(API.rpgStatusPrompt(session, turns) || '') : '';
      var head = askTxt.slice(0, 48);
      var askAt = -1, askRole = '', total = 0, i;
      for (i = 0; i < (built || []).length; i++) total += String(built[i] && built[i].content || '').length;
      for (i = 0; i < (built || []).length; i++) {
        var c = String(built[i] && built[i].content || '');
        if (askAt < 0 && head && c.indexOf(head) >= 0) { askAt = c.indexOf(head); askRole = built[i].role; }
      }
      out.push('- request: ' + (built || []).length + ' block(s), ' + total.toLocaleString() + ' characters'
        + (ov.note ? ' · this turn carries an extra instruction of ' + String(ov.note).length + ' characters' : ''));
      for (i = 0; i < (built || []).length; i++) {
        var cc = String(built[i] && built[i].content || '');
        out.push('  - ' + (i + 1) + '. ' + esc(one(built[i].role)) + ' · ' + cc.length.toLocaleString()
          + ' chars · ends `' + cell(cc.slice(-TAIL), TAIL) + '`');
      }
      if (askTxt && askAt >= 0) {
        out.push('- the ask is ' + askTxt.length.toLocaleString() + ' characters, in the `' + esc(askRole)
          + '` block at offset ' + askAt.toLocaleString() + ' — '
          + Math.round((askAt / Math.max(1, total)) * 100) + '% through the request, so '
          + (askAt / Math.max(1, total) > 0.5 ? 'the model reads most of the payload before it is asked' : 'it is asked early'));
        out.push('- the ask\'s last ' + TAIL + ' characters: `' + cell(askTxt.slice(-TAIL), TAIL) + '`');
      } else if (askTxt) {
        /* Said plainly, because it is the interesting case: the builder would make
           an ask and the request that was actually assembled does not contain it. */
        out.push('- the ask is ' + askTxt.length.toLocaleString() + ' characters and is NOT in the request that was built — '
          + 'something between the builder and the payload dropped it, and no reply in this chat can be blamed for ignoring a rule it never saw.');
      } else {
        out.push('- no ask is being sent: the ledger is off for this chat, so nothing in the request '
          + 'invites a block. Silent replies are then expected, and are not what this file is for.');
      }
      var asm = API.lastAssembly ? API.lastAssembly() : null;
      if (asm) {
        out.push('- turn window: ' + int(asm.sent, 0) + ' of ' + int(asm.available, 0) + ' sent · '
          + int(asm.trimmedByBudget, 0) + ' dropped by the history budget · '
          + int(asm.droppedByCap, 0) + ' by the byte cap · ' + int(asm.examplesDropped, 0) + ' examples'
          + (asm.overCap === true ? ' · deliberately over the cap' : '')
          + (asm.floor ? ' · floor of ' + int(asm.floor, 0) + ' turns' : ''));
      }
    } catch (e) {
      out.push('_The request could not be rebuilt: ' + cell(e && e.message, 200) + '_');
    }
  }

  function headSection(input, out) {
    var session = input.session, char = input.character, s = Store.settings || {};
    var U = global.Updates, up = null;
    try { up = (U && U.supported && U.supported()) ? U.info() : null; } catch (e) { up = null; }
    out.push('| | |');
    out.push('| --- | --- |');
    out.push('| built | ' + day(Date.now()) + ' — every number below is as of this moment |');
    /* The same label Settings → About shows, so the run can be matched to the
       build the player is reading off their own screen. */
    var ver = (up && up.apk && up.apk !== '?') ? up.apk : (Store.VERSION || 'unknown');
    if (up && up.overlay && up.rev) ver += ' · files ' + up.rev;
    out.push('| app | ' + cell(ver, 48) + ' · Store v' + cell(one(Store.VERSION), 12) + ' |');
    out.push('| chat | ' + cell(one(session.title), 60) + ' · `' + cell(one(session.id).slice(-10), 20) + '` · '
      + (input.messages || []).length + ' stored rows |');
    out.push('| character | ' + (char ? cell(one(char.name), 70) : '_(the character behind this chat is gone)_') + ' |');
    out.push('| provider | ' + cell(one(s.provider), 16) + ' · ' + cell(one(s.model), 60) + ' · key '
      + (s.apiKey ? 'set' : 'not set') + ' |');
    out.push('| this chat runs | ' + cell(one(s.temperature), 8) + ' temperature · top-p ' + cell(one(s.topP), 8)
      + ' · top-k ' + cell(one(s.topK), 8) + ' · repetition ' + cell(one(s.repPen), 8)
      + ' · reply cap ' + cell(one(API.maxTokensOf ? API.maxTokensOf(s) : s.maxTokens), 8) + ' tokens |');
    var ovs = Object.keys(session.overrides || {}).filter(function (k) {
      return session.overrides[k] !== null && session.overrides[k] !== undefined && session.overrides[k] !== '';
    });
    if (ovs.length) {
      out.push('| chat overrides | ' + cell(ovs.map(function (k) {
        return k + '=' + (k === 'note' ? int(String(session.overrides[k]).length, 0) + ' chars' : String(session.overrides[k]).slice(0, 24));
      }).join(', '), 300) + ' |');
    }
  }

  /** One diagnosis of one chat, as Markdown. `input` is { session, character,
   *  messages } — the caller loads them, so nothing here touches IndexedDB and
   *  the whole function can be run on a fixture in a test. */
  function build(input) {
    var session = input.session, msgs = input.messages || [];
    var rows = replyRows(msgs), shown = rows.slice(-MAX_ROWS);
    var st = statsFor(shown, session), rule = ruleView(session), counts = tally(msgs);
    /* The ask, taken from the builder rather than retyped: it is the one string
       that says what the model was told about the ledger, and it embeds the rule,
       the ceiling and the grammar, so nothing here has to reconstruct them. Built
       once here and reused by the headroom rows, so both quote the same render. */
    var ask = '';
    try {
      if (rule.on && API.rpgStatusPrompt) {
        ask = String(API.rpgStatusPrompt(session, (msgs || []).filter(function (m) {
          return m && (m.role === 'user' || m.role === 'assistant');
        })) || '');
      }
    } catch (e) { ask = ''; }
    var out = [];
    out.push('# Diagnosis · ' + cell(one(session.title), 60) + ' · ' + day(Date.now()));
    headSection(input, out);
    out.push('');
    out.push('This is what a transcript export cannot be. A `.hordechat.json` carries the replies and the '
      + 'ledger\'s state, and nothing that explains them: no model, no caps, no token counts from the provider, '
      + 'not one word of the rule text or of the card\'s own instructions — so two runs made under two different '
      + 'cards were indistinguishable in the file, and whether a reply ran out of room could only be guessed at '
      + 'from its length. It also cannot know where in a reply a block sat, because a stored row is written after '
      + 'the block has been stripped out of the text. An em dash in the per-reply numbers means the row predates '
      + 'this build and cannot be recovered — not that the reply was bad.');
    out.push(h('The ask and the bound'));
    out.push('| | |');
    out.push('| --- | --- |');
    out.push('| ledger | ' + (rule.on ? 'on for this chat' : '**off** — nothing in this chat\'s requests asks for a block') + ' |');
    out.push('| suggestions | ' + (rule.on ? (rule.suggestions ? 'offered to the model' : 'suppressed: the model is told not to output a block') : 'n/a') + ' |');
    out.push('| rule setting | ' + cell(one(rule.input), 40) + ' |');
    out.push('| rule text | ' + (rule.rule ? rule.rule.length.toLocaleString() + ' characters' : '**empty** — the ask carries no numbers of its own, so every row is scored on the card alone') + ' |');
    out.push('| per turn | ' + (rule.cap ? rule.cap + ' is the ceiling the app enforces' : 'no ceiling the setting states')
      + (rule.cost ? ' · ' + rule.cost + ' cost per change' : '') + (rule.steps ? ' · steps ' + cell(rule.steps, 40) : '') + ' |');
    out.push('| standing | level ' + one(rule.level) + ' · ' + one(rule.xp) + ' into it · bank ' + one(rule.bank)
      + (rule.toNext === null ? '' : ' · next at ' + one(rule.toNext)) + ' · ' + rule.logged + ' logged · '
      + rule.reset + ' resets' + (rule.refused ? ' · ' + rule.refused + ' refused by the ceiling' : '') + ' |');
    out.push('| proposals | ' + counts.approved + ' approved for ' + counts.granted + ' in total · '
      + counts.dismissed + ' dismissed · ' + counts.pending + ' still open · ' + counts.unread
      + ' never looked at · ' + counts.dropped + ' offered lines the rules dropped'
      /* From v1.48.35 a decision carries the moment it was made, so "the player sat
         on it for an hour" and "the player never saw it" stop being the same row.
         A chat with no timings says that out loud instead of answering zero. */
      + (counts.timed ? ' · answered after ' + dur(counts.waitMed) + ' (median of '
        + counts.timed + ' timed' + (counts.approved + counts.dismissed > counts.timed
          ? ', ' + (counts.approved + counts.dismissed - counts.timed) + ' from before this build' : '') + ')'
        : ' · no tap times in this chat, so how long a card waited is not knowable here') + ' |');
    out.push('');
    out.push('The ask, verbatim. It is the one place the rule, the per-turn ceiling and the block grammar exist '
      + 'together as a single string, and it is a rendering — the rows above name what it was rendered from. '
      + 'Printed in full because it is what the model is told, and because a diagnosis that paraphrased it would be '
      + 'arguing with its own paraphrase.');
    out.push('');
    out.push('```text');
    out.push(clip(ask || '(no ask is sent: the ledger is off for this chat)', VERBATIM * 2));
    out.push('```');
    out.push('');
    out.push('The rule as this chat stores it:');
    out.push('```text');
    out.push(clip(rule.rule || '(empty)', VERBATIM));
    out.push('```');
    if (rule.raw && typeof rule.raw === 'object') {
      out.push('');
      out.push('The same setting as an object, which is where a step, a ceiling or a list of steps lives and the '
        + 'sentence above does not:');
      out.push('```json');
      out.push(JSON.stringify(rule.raw));
      out.push('```');
    }
    out.push('');
    var cardTxt = input.character ? String(input.character.postHistory || '') : '';
    out.push('The card\'s own post-history instructions, verbatim — the half no builder renders, so the only '
      + 'other copy of it is the card file on disk:');
    out.push('```text');
    out.push(clip(cardTxt || '(none on this character record)', VERBATIM));
    out.push('```');
    out.push('');
    /* Two fingerprints, because they answer two different questions and one number
       cannot answer both. The run hash covers the ask, and the ask quotes the ledger
       — the approved line, the bank, the refusals — so it moves when a chat grows,
       which is what it is for (two exports of one chat at different moments are
       different runs). The card hash covers only what the player can edit in the
       card and the rule, so it is the one that says "same card, same instructions"
       across two chats at two different XP totals. Proven on the pair of files from
       the first phone run: `ahr5k0` became `tqkbwa` between two exports 37 seconds
       apart, with one approval in between and nothing about the card touched. */
    out.push('Fingerprint `' + fingerprint(ask + '\u0000' + rule.rule + '\u0000' + cardTxt) + '` of the ask, the '
      + 'rule and the card together, and `' + fingerprint(rule.rule + '\u0000' + cardTxt)
      + '` of the rule and the card alone. Two runs share the first only if all three match byte for byte, which is '
      + 'what makes a card edit attributable instead of a guess about a folder name; the second is the one to compare '
      + 'across chats, because it does not move when the ledger does.');
    var note = input.character && input.character.systemPrompt ? String(input.character.systemPrompt) : '';
    if (note.trim()) {
      out.push('');
      out.push('Character note, sent ahead of the card:');
      out.push('```text');
      out.push(clip(note, 4000));
      out.push('```');
    }
    out.push(h('Every reply'));
    out.push('`at%` is how far into the finished reply the block opened, and it exists nowhere else — not in the '
      + 'app, not in a chat file, because the block is stripped before the row is written. `blk` distinguishes the '
      + 'three failures a reply can have: `no` never emitted one, `open` emitted one whose closing half never came '
      + '(a reply cap, not a rule problem), and `no-read` held a block the parser could not use. `in` is the '
      + 'length of the user turn that prompted it, `wait` is how long the model took, and `cut` is how many turns '
      + 'of this chat never reached the request at all. A `none` in `state` is not by itself a complaint: a '
      + 're-roll, a replaced take and a continuation are not offered a card, so read the per-reply rows below '
      + 'before believing that one column.');
    out.push('');
    out.push('| # | chars | blk | at% | in | wait | state | sum | finish | sent | cap |');
    out.push('| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
    shown.forEach(function (r) {
      var g = r.g || {};
      out.push('| ' + r.n + ' | ' + r.len.toLocaleString()
        + ' | ' + (r.had ? (r.closed === false ? 'open' : (g.read === false ? 'no-read' : 'yes')) : 'no')
        + ' | ' + (r.pct === null ? '—' : r.pct + '%')
        + ' | ' + (r.promptChars === null ? '—' : r.promptChars.toLocaleString())
        + ' | ' + (r.gap === null ? '—' : (r.gap > 90000 ? Math.round(r.gap / 60000) + 'm' : Math.round(r.gap / 1000) + 's'))
        + ' | ' + cell(one(r.state || 'none'), 10)
        + ' | ' + (r.sum ? r.sum : (r.dropped ? '0/' + r.dropped : '—'))
        + ' | ' + cell(one(r.g ? r.g.finish : null), 10)
        + ' | ' + (g.sent == null ? '—' : g.sent)
        + ' | ' + (g.cap == null ? '—' : Math.round(g.cap / 1000) + 'k' + (g.overCap ? '!' : '')) + ' |');
    });
    out.push('');
    out.push('The last ' + TAIL + ' characters of each reply as stored. A block that is visible here was never '
      + 'stripped, which is a different bug from silence; a reply that stops mid-word and shows `length` above '
      + 'ran out of room.');
    out.push('');
    out.push('| # | tail |');
    out.push('| --- | --- |');
    shown.forEach(function (r) {
      out.push('| ' + r.n + ' | `' + cell(r.text.replace(OPEN, '\u200b<rpg_update>'), TAIL) + '` |');
    });
    return { out: out, input: input, rows: rows, shown: shown, stats: st, rule: rule, counts: counts, ask: ask };
  }

  /* v1.48.41: `reply + 's'` is not a word, and the six callers that pass 'reply' here looked
     healthy for 40 releases only because the sentences they print fire when a count is above
     zero and are usually read at one — "1 reply opened a block", never the plural. The first
     caller that routinely prints two or more (replies carrying the repeat mark) turned it up.
     Fix it once here, and leave a vowel before the y alone: day is days, not daies. */
  function plural(n, word) {
    if (n === 1) return word;
    return /[^aeiou]y$/.test(word) ? word.slice(0, -1) + 'ies' : word + 's';
  }

  /* Sections that need no chat rows: what the numbers add up to, how much room
     there was, what the provider said, and what the request looks like now. */
  function tailSections(ctx) {
    var out = ctx.out, st = ctx.stats, rule = ctx.rule, shown = ctx.shown;
    var session = ctx.input.session, char = ctx.input.character;
    var s = settingsFor(session);
    out.push(h('What the numbers say'));
    out.push('Counted in the app, on the live rows, so the shape of a run is visible before anyone has to '
      + 'line two files up beside a folder label.');
    out.push('');
    out.push('- ' + st.n + ' replies · ' + st.withB.n + ' carried a block · ' + st.noB.n + ' did not');
    out.push('- with a block: ' + (st.withB.n ? 'median ' + st.withB.med + ' characters, p90 ' + st.withB.p90 + ', max ' + st.withB.max : 'none, so there is no length to compare against'));
    out.push('- without one: ' + (st.noB.n ? 'median ' + st.noB.med + ' characters, p90 ' + st.noB.p90 + ', max ' + st.noB.max : 'none — every reply answered'));
    if (st.withB.p90 && st.noB.n) out.push('- ' + st.silentLate + ' of the silent replies are longer than the p90 of the block-bearing ones (' + st.withB.p90 + ' characters)');
    if (st.withB.n && st.noB.n) {
      var ratio = st.noB.med / Math.max(1, st.withB.med);
      /* v1.48.40: the verdict used to be printed for any two groups at all, and one phone
         chat walked it from “a real gap and not noise” (14 replies, 74%) to “no gap at all”
         (16 replies, 8%) because two short turns joined an 11-row median — nothing about the
         model changed between the two files. A median of nine slides on a single reply, so
         under eight rows in either group this prints the numbers, says what they stand on,
         and declines the reading. */
      var thin = st.noB.n < 8 || st.withB.n < 8;
      out.push('- a silent reply runs ' + Math.round(Math.abs(ratio - 1) * 100) + '% '
        + (ratio >= 1 ? 'longer' : 'shorter') + ' than the median reply that answered, on '
        + st.noB.n + ' silent against ' + st.withB.n + ' answered'
        + (thin ? ' — too few rows to call that a behaviour either way, so no verdict is offered'
                : ', which is ' + (ratio > 1.15 || ratio < 0.87 ? 'a real gap and not noise' : 'no gap at all')));
    }
    var offs = shown.filter(function (r) { return r.pct !== null; }).map(function (r) { return r.pct; });
    if (offs.length) {
      var oq = quantiles(offs);
      out.push('- where a block opens: median ' + oq.med + '% through the reply, earliest ' + oq.min + '%, latest ' + oq.max + '%');
    }
    if (st.offered) {
      var fkeys = Object.keys(st.byField).sort(function (a, b) { return st.byField[b] - st.byField[a] || (a < b ? -1 : 1); });
      if (!fkeys.length) fkeys = ['xp'];
      var line = '- what the blocks put forward: ' + fkeys.map(function (k) {
        return k + ' on ' + st.byField[k];
      }).join(', ') + ' of ' + st.offered + ' replies that offered one';
      line += ' · ' + st.xpOnly + ' of those proposed nothing but XP';
      /* The point of counting fields is to be able to say which way a missing one went, so
         say it only as far as the two counts allow: a field at zero with no refused line was
         never asked for, and this file cannot say why. Nothing here withholds a field — the
         rules keep their own refusals in `drop`, printed beside it. */
      line += ', and the rules dropped ' + st.drop + ' line' + (st.drop === 1 ? '' : 's') +
        ' in total' + (st.drop ? ' — read them in the per-reply stamps below'
          : ' — so a field above at zero was never put forward, which is a choice the model made and not a refusal by the app');
      out.push(line);
    }
    /* The ask length on the row is the fingerprint of the whole gate. The sentence
       that invites a block is only in the ask while suggestions are on (api.js
       2715) and the rule, the ceiling and the bank are all quoted into it, so two
       replies stamped with the same number were sent the same instruction — and a
       chat that flipped a setting mid-run cannot hide it here. The rebuild at the
       top of this file is not comparable to these: it is the ask for the NEXT
       turn, with every reply in this chat already behind it. */
    var asks = [];
    shown.forEach(function (r) {
      var a = r.g ? num(r.g.ask) : null;
      if (a !== null && a > 0 && asks.indexOf(a) < 0) asks.push(a);
    });
    if (asks.length) {
      out.push('- the ask each stamped reply was sent with: '
        + asks.map(function (a) { return a.toLocaleString() + ' characters'; }).join(', '));
      out.push(asks.length === 1
        ? '  one version only — every reply on this page was handed the same rule, ceiling and invitation, so a '
          + 'silent row is not a chat that had its settings changed under it'
        : '  ' + asks.length + ' versions, ' + asks[0].toLocaleString() + ' on the earliest stamped reply and '
          + asks[asks.length - 1].toLocaleString() + ' on the latest. Growing is expected and means nothing was '
          + 'touched: the ask quotes the ledger back at the model, so an approval, a banked amount or a refusal each '
          + 'add a line. The per-turn ceiling is stamped beside it and either agrees across the run or says so '
          + 'below; what no row can show is the rule text or the suggestions switch moving mid-chat, because those '
          + 'are not stamped — they only ever show up as the ask changing size for a reason other than growth');
      var caps = [];
      shown.forEach(function (r) {
        var c = r.g ? num(r.g.replyCap) : null;
        if (c !== null && caps.indexOf(c) < 0) caps.push(c);
      });
      if (caps.length > 1) {
        out.push('  and the reply cap itself moved during this chat: ' + caps.join(' → ')
          + ' tokens, so a reply near the smaller number was written under different room than one near the larger');
      }
    }
    if (st.deedReps && st.deedReps.length) {
      var dg = st.deedReps[0];
      out.push('- ' + dg.n + ' approved awards carry the same reason, \u201c' + cell(dg.why, 90)
        + '\u201d (replies ' + dg.rows.join(', ') + ')'
        + (st.deedReps.length > 1 ? ', and ' + (st.deedReps.length - 1) + ' other '
            + plural(st.deedReps.length - 1, 'deed') + ' repeated' : '')
        + (dg.rep && dg.rep.length
            ? ' \u2014 and ' + dg.rep.length + ' ' + plural(dg.rep.length, 'reply') + ' among them '
              + (dg.rep.length === 1 ? 'carries' : 'carry') + ' the app\u2019s own repeat mark ('
              + dg.rep.join(', ') + ': whole sentences lifted from an earlier reply), which is the '
              + 'shape of the same scene told again rather than a new event with an old name'
            : ' \u2014 none of them carries the app\u2019s repeat mark, so on what this file can see '
              + 'these are separate events wearing one label')
        + ' \u2014 in a ledger that prices by deed, the same words on two awards is either one '
          + 'deed billed twice or a new event wearing the last award\u2019s label, and only the prose '
          + 'on those replies says which. Nothing was deducted, refused or decided here, and an '
          + 'award counted twice in this line is not a bug report.');
    }
    if (st.repeated) {
      out.push('- ' + st.repeated + ' ' + plural(st.repeated, 'reply') + ' in this chat '
        + (st.repeated === 1 ? 'carries' : 'carry') + ' the repeat mark, on rows '
        + st.repRows.slice(0, 8).join(', ') + (st.repRows.length > 8 ? ', \u2026' : '')
        + (st.repAwarded ? '; ' + st.repAwarded + ' ' + plural(st.repAwarded, 'award') + ' '
          + (st.repAwarded === 1 ? 'was' : 'were') + ' approved on top of a marked reply'
            : ', and no approved award sits on one')
        + ' \u2014 a mark is how the generation went, not whether the deed was earned: a story may '
        + 'repeat a line on purpose, and the tap is still the only thing that moves XP. '
        + /* The reach of the guard belongs in the same sentence as its verdict: a scene lifted
           from further back than this is not missed by a threshold, it is simply out of sight,
           and a reader who knows the number can tell the two apart. Pinned to app.js by a test,
           because a report that quietly keeps printing an old reach is worse than one that
           prints nothing. */
          'the mark looks back ' + st.beatReach + ' replies, so a lift older than that was never in front of it');
    }
    if (!st.repeated && st.deedReps && st.deedReps.length) {
      /* v1.48.42: the reach sentence lived inside the bullet gated on the mark existing, so the
         one chat that most needs it never printed it — measured on the round-46 export: 0 marks
         over 3 repeated deeds, and the report said "separate events wearing one label" with no
         way for a reader to know the mark could not have seen a lift older than 12 replies. The
         blind spot is the point of the sentence, so it reports on its own line. */
      out.push('- 0 replies in this chat carry the repeat mark; the mark looks back '
        + st.beatReach + ' replies, so a lift older than that was never in front of it — a repeated '
          + 'deed above with no mark is either a separate event or outside that reach, and only the '
          + 'prose on those replies says which');
    }
    if (st.refusedHit) {
      /* The refusal is the player's own judgement, echoed into the ask. Since v1.48.48 the app
         also holds it: a proposal whose deed matches a refused one is dropped before the offer.
         When the model offers the refused deed again and the tap pays it, the report has to say
         so — and since v1.48.49 it says WHICH half of the fault it is, using the row's own
         snapshot of the list as the filter read it. */
      out.push('- ' + st.refusedHit + ' ' + plural(st.refusedHit, 'award') + ' in this chat '
        + (st.refusedHit === 1 ? 'sits' : 'sit') + ' on a deed the player refused earlier (rows '
        + st.refusedRows.join(', ') + ') — the ask carries REFUSED BY THE '
        + 'PLAYER for it, and the model offered the same deed again; the tap paid it. The app drops a '
        + 'matching proposal before the offer (v1.48.48), so a paid re-offer means the drop did not '
        + 'happen. Of these, ' + st.refusedFilterMiss + ' ' + plural(st.refusedFilterMiss, 'row') +
        (st.refusedFilterMiss === 1 ? ' WAS' : ' were') + ' in the list when the filter ran (rows '
        + (st.refusedFilterMissRows.join(', ') || '—') + ') — a filter miss, the refusal reached the '
        + 'list and the offer was still made. ' + st.refusedAbsentAtTime + ' '
        + plural(st.refusedAbsentAtTime, 'row') + (st.refusedAbsentAtTime === 1 ? ' was' : ' were') +
        ' NOT yet in the list when its filter ran (rows ' + (st.refusedAbsentRows.join(', ') || '—') +
        ') — not a filter failure: the refusal had not reached the list, so the filter correctly let '
        + 'it through and the divergence is upstream of the filter');
    }
    if (st.unclosed) out.push('- ' + st.unclosed + ' ' + plural(st.unclosed, 'reply') + ' opened a block and never closed it — that is the reply cap, and no wording fixes it');
    if (st.unreadable) out.push('- ' + st.unreadable + ' ' + plural(st.unreadable, 'block') + ' reached the parser and could not be read');
    out.push('- ' + st.stamped + ' of ' + st.n + ' replies carry per-turn numbers; the rest predate this build');
    var spun = Object.keys(st.noCard).filter(function (k) { return k.indexOf('spun:') === 0; });
    var spunN = spun.reduce(function (a, k) { return a + st.noCard[k]; }, 0);
    if (spunN) {
      out.push('- ' + spunN + ' ' + plural(spunN, 'reply') + ' ' + (spunN === 1 ? 'was' : 'were')
        + ' re-rolled or continued — ' + spun.map(function (k) {
          return st.noCard[k] + ' ' + k.slice(5) + (st.noCard[k] === 1 ? '' : 's');
        }).join(', ') + '. The app does not offer a card on a reply it is replacing or carrying on, so a block '
        + 'read in that mode is dropped on purpose: nothing was missed, and this is not evidence about the card.');
    }
    if (st.noCard.unoffered) {
      out.push('- ' + st.noCard.unoffered + ' ' + plural(st.noCard.unoffered, 'reply')
        + ' with a block the parser read, and lines that were standing to be offered, '
        + (st.noCard.unoffered === 1 ? 'has' : 'have') + ' no card at all and no exemption either. That is the '
        + 'one row on this page worth opening the chat for.');
    }
    if (st.noCard['swiped-or-reroll']) {
      var ind = st.noCard['swiped-or-reroll'];
      out.push('- ' + ind + ' ' + plural(ind, 'reply') + ' with a block and a take moved after it landed, on a row '
        + 'written before the mode was recorded: either the swipe deleted the card that belonged to the take it '
        + 'replaced, or the new take was never offered one. Both are the app behaving as designed, and the file '
        + 'says it cannot tell which rather than picking one.');
    }

    out.push(h('Every reply that did not land'));
    out.push('The rows worth reading, one per reply that stayed silent or was refused. `why` is what the model '
      + 'gave as its reason and `dropped` is what the rules threw away — the two together separate a card that '
      + 'is not asking from a card that asks for something the ceiling will not fit, and only this file can show '
      + 'the difference, because a chat file drops both the reason and the refused lines. `no card` names why a '
      + 'reply that could have produced one did not: `spun:continuation` and `spun:reroll` are the app '
      + 'deliberately not offering twice on the same words, `swiped` is a card deleted along with the take it '
      + 'belonged to, `swiped-or-reroll` is that same situation on a row too old to have recorded its mode, and '
      + '`unoffered` is the case with no innocent reading.');
    out.push('');
    /* A reply with no card behind it belongs here even when the reply itself was
       fine: the interesting half of `block read · state none` is the reason, and it
       is the reason the whole section exists. */
    var bad = ctx.rows.filter(function (r) {
      return !r.had || r.dropped || r.state === 'dismissed' || r.whyNoCard;
    }).slice(-30);
    if (!bad.length) out.push('_Nothing to report: every reply in this chat produced a block that the rules could use._');
    bad.forEach(function (r) {
      var g = r.g || {}, bits = [];
      bits.push('reply ' + r.n + ' · ' + r.len.toLocaleString() + ' characters');
      bits.push(r.had ? (r.closed === false ? 'block opened and never closed' : (r.read === false ? 'block unreadable' : 'block read')) : 'no block anywhere in the reply');
      if (r.pct !== null) bits.push('at ' + r.pct + '% through');
      if (r.via === 'bare') bits.push('without the tag');
      bits.push('finish ' + one(g.finish));
      if (g.replyCap) bits.push('cap ' + g.replyCap);
      if (r.promptChars !== null) bits.push('prompted by ' + r.promptChars + ' characters');
      if (g.capCut) bits.push(g.capCut + ' turns dropped by the byte cap');
      if (g.sent !== undefined) bits.push(g.sent + ' of ' + one(g.turns) + ' turns sent');
      if (r.state) bits.push(r.state + (r.sum ? ' for ' + r.sum : ''));
      /* The one line that tells a designed exemption from a failure. A re-roll and a
         continuation are never offered a card (app.js:3866) and a swipe deletes the
         card with the take it belonged to, so "block read, no offer" is a normal
         outcome in those three modes and a report that cannot say so reads as a bug
         report — which is exactly how reply 3 of the first phone diagnosis was
         misread. */
      if (r.whyNoCard) bits.push('no card: ' + r.whyNoCard);
      out.push('- ' + bits.join(' · '));
      if (r.offer && r.offer.reason) out.push('  - reason given: `' + cell(r.offer.reason, 240) + '`');
      if (r.offer && r.offer.changes) out.push('  - ' + r.offer.changes + ' line(s) offered');
      if (r.award && r.award.cut) r.award.cut.slice(0, 3).forEach(function (d) {
        out.push('  - dropped: `' + cell(d, 200) + '`');
      });
      out.push('  - ends `' + cell(r.text.slice(-TAIL), TAIL) + '`');
      /* A swipe swaps the whole text and deletes the card with it (`app.js:7016`),
         while the stamp stays on the take that was generated. On reply 3 of the
         first phone run that is the difference between "this reply carried a block"
         and "the reply you are looking at carries a block" — and the row has to say
         which one it is measuring, because both lengths are real and only one of
         them is the text on the screen. */
      if (r.altIdx > 0 && r.alts > 0) {
        out.push('  - take ' + (r.altIdx + 1) + ' of ' + r.alts + ' selected · generated take '
          + r.len.toLocaleString() + ' characters, the text now stored ' + r.rawLen.toLocaleString()
          + (r.len === r.rawLen ? ' (the same length, which is a coincidence and not a measurement)' : ''));
        out.push('    the numbers on this row were taken on the take that was generated, not the one on screen; '
          + (r.whyNoCard === 'swiped'
            ? 'and a swipe deletes the card that belonged to the take it replaced, which is what happened here'
            : 'and this row predates the mode stamp, so whether the card was deleted by the swipe or was never '
              + 'made for the new take cannot be told from the file'));
      }
    });

    out.push(h('How much room there was'));
    out.push('| | |');
    out.push('| --- | --- |');
    out.push('| reply cap | ' + cell(one(API.maxTokensOf ? API.maxTokensOf(s) : s.maxTokens), 8)
      + ' tokens, which is what the block has to fit inside after the prose |');
    out.push('| sampling | temperature ' + cell(one(s.temperature), 6) + ' · top-p ' + cell(one(s.topP), 6)
      + ' · top-k ' + cell(one(s.topK), 6) + ' · repetition ' + cell(one(s.repPen), 6)
      + ' · seed ' + (s.seed === null || s.seed === undefined || s.seed === '' ? 'none, so a re-run is not reproducible' : 'fixed') + ' |');
    out.push('| budgets | history ' + cell(one(s.historyTokens), 8) + ' · card and lore '
      + cell(one(char && char.loreBookBudget), 8) + ' · recall ' + (s.recallOn === true ? 'on' : 'off') + ' |');
    out.push('| window | ' + cell(one(API.modelContextTokens ? (int(API.modelContextTokens(s.model), 0) || 'unknown') : 'unknown'), 10)
      + ' tokens for this model · request cap ' + cell(one(API.CONTEXT_CAP), 8) + ' bytes |');
    out.push('| scene cut | ' + (s.allowSceneCut === true
      ? 'permitted — a reply may skip ahead, and a skip that swallows the block is a lost proposal'
      : 'not offered to the model') + ' |');
    out.push('| what the request held | ' + (st.stamped ? 'per reply above: `sent` turns, `cap` bytes' : 'not stamped in these rows')
      + ' · the ask costs ' + (ctx.ask ? ctx.ask.length.toLocaleString() + ' characters of it' : 'nothing, it is not sent') + ' |');

    out.push(h('What the provider said'));
    providerSection(s, out);

    var log = [];
    try { log = (global.HSLogs && global.HSLogs.list ? global.HSLogs.list() : []) || []; } catch (e) { log = []; }
    out.push(h('What the app logged'));
    if (!log.length) {
      out.push('_Nothing on this device. The Android build keeps the last 200 failures in a native log; an '
        + 'empty list means no error was recorded, which is not the same as nothing going wrong — a reply that '
        + 'was merely not what you wanted never reaches it._');
    } else {
      out.push('| when | message |');
      out.push('| --- | --- |');
      log.slice(0, 15).forEach(function (e) { out.push('| ' + day(e && e.t) + ' | ' + cell(one(e && e.m), 220) + ' |'); });
    }

    out.push(h('The request as it would be made now'));
    rebuildSection(ctx.input, out);
  }

  /** The file: everything above, then the same per-reply numbers as rows for a
   *  program to read, so a second pass does not have to parse a Markdown table.
   *  Returns { name, text, bytes } and never writes anything itself. */
  function report(input) {
    var session = input.session, char = input.character;
    var ctx = build(input);
    tailSections(ctx);
    var rows = ctx.rows, st = ctx.stats, rule = ctx.rule, s = settingsFor(session);
    var out = ctx.out;
    out.push(h('Machine-readable'));
    out.push('`p` is the per-turn stamp, null for a reply written before this build. `blk` is the offset of the '
      + 'block inside the reply as it arrived, before anything was stripped.');
    out.push('```json');
    out.push(JSON.stringify({
      k: 'hsdiag', v: 1, app: Store.VERSION, at: new Date().toISOString(),
      chat: session.id, title: session.title || '', charName: char ? char.name : '',
      provider: s.provider || 'horde', model: s.model || '',
      /* The provider's counts, in the machine-readable half too: they are the only
         numbers that say how much room the reply actually had, and reading them
         out of a Markdown table is not a thing to ask of a second pass. */
      usage: (function () {
        var ev = [], t = null;
        try { ev = (API.openRouterActivity ? API.openRouterActivity(s) : []) || []; } catch (e) { ev = []; }
        try { t = (API.openRouterActivityToday ? API.openRouterActivityToday(s) : null) || null; } catch (e) { t = null; }
        return {
          today: t && t.stats ? t.stats : null,
          events: ev.slice(0, 40).map(function (e) {
            return { at: num(e.at), kind: e.kind || '', status: num(e.status), p: num(e.promptTokens),
              c: num(e.completionTokens), note: e.diagnosis ? String(e.diagnosis).slice(0, 60) : null };
          })
        };
      })(),
      fingerprint: fingerprint((ctx.ask || '') + '\u0000' + rule.rule + '\u0000'
        + (char ? char.postHistory || '' : '')),
      /* The same hash without the ask in it, so two chats on one card can be compared
         without the ledger's own progress being mistaken for a card edit. */
      fingerprintCard: fingerprint(rule.rule + '\u0000' + (char ? char.postHistory || '' : '')),
      rule: rule.rule, ruleRaw: rule.raw, ruleInput: rule.input,
      askChars: (ctx.ask || '').length, ask: ctx.ask || null,
      ruleCurve: rule.curve, ruleCap: rule.cap || null,
      ruleStep: rule.step, ruleBase: rule.base, ruleGrowth: rule.growth,
      ledgerOn: rule.on, cardChars: (char && char.postHistory ? String(char.postHistory).length : 0),
      stats: { n: st.n, withBlock: st.withB.n, silent: st.noB.n, withBlockMed: st.withB.med,
        withBlockP90: st.withB.p90, silentMed: st.noB.med, silentP90: st.noB.p90,
        silentOverP90: st.silentLate, unclosed: st.unclosed, unreadable: st.unreadable, noCard: st.noCard,
        deedReps: (st.deedReps || []).map(function (x) {
          var o = { why: x.why.slice(0, 160), n: x.n, rows: x.rows };
          /* Only when there is something to say: a report shape that grows a key on every row
             makes a reader (or a script) ask what the empty ones meant. */
          if (x.rep && x.rep.length) o.rep = x.rep;
          return o;
        }),
        byField: st.byField || {}, offered: st.offered || 0, xpOnly: st.xpOnly || 0, drop: st.drop || 0,
        repeated: st.repeated || 0, repAwarded: st.repAwarded || 0, repRows: st.repRows || [],
        beatReach: st.beatReach || null,
        refusedHit: st.refusedHit || 0, refusedRows: st.refusedRows || [],
        refusedFilterMiss: st.refusedFilterMiss || 0, refusedFilterMissRows: st.refusedFilterMissRows || [],
        refusedAbsentAtTime: st.refusedAbsentAtTime || 0, refusedAbsentRows: st.refusedAbsentRows || [] },
      replies: rows.map(function (r) {
        return { n: r.n, len: r.len, blk: r.blkAt, via: r.via, atPct: r.pct, had: r.had,
          closed: r.closed, read: r.read, state: r.state || null, sum: r.sum, dropped: r.dropped, rep: r.rep || null,
          why: r.offer && r.offer.reason ? r.offer.reason.slice(0, 160) : null,
          /* The deed as the LEDGER stored it, which survives what the offer does not: a
             swipe or an edit deletes the card and its reason with it, and before this
             field a second pass could not re-count repeated deeds at all. */
          whyA: r.award && r.award.reason ? r.award.reason.slice(0, 160) : null,
          whyNoCard: r.whyNoCard || null,
          decSnap: r.decSnap,
          decAt: r.decAt, awardAt: r.awardAt, promptChars: r.promptChars, gap: r.gap, p: r.g || null };
      })
    }));
    out.push('```');
    var text = out.join('\n');
    var stem = ((char && char.name ? char.name : 'chat') + '-' + (session.title || 'chat'))
      .replace(/[^\w\- ]+/g, '').replace(/\s+/g, '_').slice(0, 64) || 'diagnose';
    return {
      name: stem + '-' + new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '') + '.hordiag.md',
      text: text,
      bytes: text.length,
      rows: rows.length,
      withBlock: st.withB.n
    };
  }

  global.Diagnose = {
    /* exposed for the test, which checks a stamp against a fixture reply */
    factsFor: factsFor,
    report: report,
    quantiles: quantiles,
    fingerprint: fingerprint,
    _open: OPEN
  };
})(typeof window !== 'undefined' ? window : globalThis);
