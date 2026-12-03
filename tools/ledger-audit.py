#!/usr/bin/env python3
"""Measure what a play's ledger actually did, from an app export.

Written for the round-30 question - "random XP for just walking" - because three
rounds of this project have shown that an award-timing complaint needs numbers
before it needs a fix. Everything below is read out of the export; nothing is
inferred about intent, and the vocabulary lists that classify a reason are
printed in the report so a claim can be argued with.

    python3 tools/ledger-audit.py uploads/round24/chat.json
    python3 tools/ledger-audit.py ~/Downloads/'My Chat.hordechat.json' --save uploads/round30

An export holds, per reply: `rpgAward` (what was approved, with the model's own
`reason`), `rpgAward.xp`, and for a refusal `rpgStatus.declined [{label, at}]`.
The top-level `rpgStatus` holds the ledger the chat ends on: `xp`, `xpBase`,
`level`, `xpBank`, `rule`. So the two things worth knowing - did the ledger stay
arithmetically honest, and what kind of event is being paid for - are both directly
readable, and neither needs the .md prose (which has been wrong before).

Answers six questions:
  A  does the approved award chain reproduce the ledger's final XP, given the rule?
     (an economy question, not a taste question: an unapproved or misapplied number)
  B  what does each award's reason describe - combat, quest, bag, or the mundane set
     (travel / observation / social / weather)? Counts, both ways round: mundane
     awards APPROVED are the expensive ones, since they entered the ledger.
  C  do refused labels collide with approved ones? Labels are built from the change
     ("+15 XP"), not from the deed, so a refusal teaches an amount, not a rule.
  D  which awards ignore the card's own scale (a step the rule does not contain)?
  E  what the refused list looked like at the END of the chat (it is bounded, so the
     oldest refusals scroll out of the model's view as the play runs).
  F  did the model offer a block on the replies whose PROSE narrates a scoring event,
     and did it stay off the ones that do not? A-E read only replies that carry an
     award, so they can measure an over-offer (the loud failure, which costs a tap)
     and are structurally blind to a MISS (the quiet one, which costs the ledger and
     leaves nothing in the export to point at). F is the axis that catches a trigger
     narrowed too far, and it is the one every round of this project lacked.
"""
import argparse
import json
import math
import os
import re
import sys

# Word-boundary sets, so "carried" is not "carry" and "ate" is not "data".
# v1.48.33 era (round 33): the reason lists above were written for what the MODEL says it did
# ("Slaying a red orc"), and they classify prose badly - a reply that kills four orcs can do it
# with the words "throat" and "drops", which no reason list contains. Section F reads prose, so
# it gets its own list: what a body looks like in a sentence. Printed with its evidence, same
# rule as everywhere else in this file, so a claim here can be argued with too.
SLAIN = re.compile(r'\b(dead|dies|died|dying|slain|corpse|corpses|body|bodies|throat|neck|skull|'
                   r'chest|collarbone|ribs|falls?|dropped|drops|collapses?|hit the floor|'
                   r'hit the ground|lie still|lies still|washs? away)\b', re.I)

CLASSES = [
    ('combat', r'\b(kill|killed|slay|slays|slaughter\w*|defeat\w*|wound\w*|wounded|'
               r'maim\w*|ambush\w*|behead\w*|shot|shoots|strike[sd]?|duel|spar[red]?|'
               r'captur\w*|rout(?:s|ed|ing)?|fell|kills)\b'),
    ('quest', r'\b(quest|gate|dungeon|raid|clear(?:s|ed)?|mission|contract|boss|'
              r'level[- ]?up|levelled up|rank[- ]?up|trial|dive|raid)\b'),
    ('bag', r'\b(loot\w*|tak(?:es|ing)|claim(?:s|ed)?|collect\w*|receiv\w*|find(?:s|ing)?|'
            r'found|pick(?:s|ed)? up|pocket\w*|steal(?:s|ing)?|grab\w*|buy\w*|sells?|'
            r'sold|trade[ds]?|gain(?:s|ed)?|acquir\w*|learn(?:s|ing)?|earn(?:s|ed)?)\b'),
    ('mundane', r'\b(walk(?:s|ed|ing)?|travel(?:s|ling)?|cross(?:es|ing)?|crossed|reach(?:es|ed)?|'
                r'arriv\w*|enter(?:s|ed|ing)?|step(?:s|ped)? into|go(?:es)? inside|wander\w*|'
                r'tread\w*|descend\w*|climb(?:s|ed)?|entering|patrol\w*|return(?:s|ed)?|'
                r'look(?:s|ed)? around|observ\w*|study|studied|studies|watch(?:es|ed|ing)?|'
                r'see(?:s)?|notice[sd]?|survey\w*|listen\w*|hear\w*|scent\w*|examin\w*|'
                r'wait(?:s|ed|ing)?|rest(?:s|ed|ing)?|sleep\w*|camp(?:ed|ing)?|talk(?:s|ed|ing)?|'
                r'speak\w*|say[s]?|ask\w*|chat\w*|greet\w*|weather|rains?|snow\w*|wind|'
                r'scenery|stare\w*|peruse\w*|browse\w*)\b'),
]
CLASS_RE = [(name, re.compile(pat, re.I)) for name, pat in CLASSES]


def classify(reason):
    """First class whose word-list matches, in the order the model would argue.

    combat > quest > bag > mundane: a reply that both fights and walks is a fight.
    Returns (class, [classes that also matched]) so a multi-match is visible rather
    than hidden by precedence.
    """
    hit = [name for name, rx in CLASS_RE if rx.search(reason or '')]
    for name in ('combat', 'quest', 'bag', 'mundane'):
        if name in hit:
            return name, hit
    return 'other', hit


def read_export(path):
    with open(path, encoding='utf-8') as f:
        return json.load(f)


def awards_of(doc):
    out = []
    for i, m in enumerate(doc.get('messages') or []):
        aw = m.get('rpgAward')
        if not aw:
            continue
        out.append({'i': i, 'role': m.get('role'), 'xp': aw.get('xp'), 'from': aw.get('from'),
                    'at': aw.get('at'), 'label': aw.get('label') or '',
                    'reason': aw.get('reason') or ''})
    return out


def chains(doc, awards):
    """Replay the ledger from the approved rows and compare with what it ends on.

    The app writes xp as a running total and xpBase as where this level started, so
    the check is: sum of every approved award, plus xpBase of the first level, equals
    the final xp - unless a bank is holding a deferred piece, which is counted in.
    """
    st = doc.get('rpgStatus') or {}
    total = sum(a['xp'] for a in awards if isinstance(a['xp'], (int, float)))
    final = st.get('xp')
    bank = st.get('xpBank') or 0
    base = st.get('xpBase') or 0
    ok = None
    if isinstance(final, (int, float)):
        ok = (total == final or total == final - base or total - bank == final - base)
    return {'approved_xp': total, 'final_xp': final, 'xp_base': base, 'bank': bank,
            'consistent': ok, 'level': st.get('level'), 'to_next': st.get('xpToNext'),
            'rule': st.get('rule') or {}}


def class_table(awards):
    rows = {}
    for a in awards:
        name, _ = classify(a['reason'])
        r = rows.setdefault(name, {'n': 0, 'xp': 0, 'multi': 0})
        r['n'] += 1
        r['xp'] += a['xp'] if isinstance(a['xp'], (int, float)) else 0
        if len(classify(a['reason'])[1]) > 1:
            r['multi'] += 1
    return rows


def label_collisions(doc, awards):
    declined = [d.get('label') for d in ((doc.get('rpgStatus') or {}).get('declined') or [])]
    out = []
    for label in declined:
        same = [a for a in awards if a['label'] == label]
        out.append({'label': label, 'approved_with_same_label': len(same),
                    'reasons': [a['reason'] for a in same][:3]})
    return declined, out


def scale_check(awards, rule):
    """Does the card's own rule bound these numbers? Reported, never asserted."""
    step = rule.get('step')
    text = rule.get('text') or ''
    if not isinstance(step, (int, float)):
        return {'checked': False, 'why': 'no numeric step in rpgStatus.rule (%s)' % (text or 'no text')}
    vals = sorted({a['xp'] for a in awards if isinstance(a['xp'], (int, float))})
    off = [v for v in vals if v and v % step]
    return {'checked': True, 'step': step, 'values': vals, 'not_multiples_of_step': off}


def class_words(text):
    """Every class whose vocabulary matches, with the words that matched.

    The classification is a claim about prose, so it is printed with its evidence: a
    reader who disagrees can see that 'gate' pulled in the quest list and argue with it.
    """
    out = {}
    for name, rx in CLASS_RE:
        found = []
        # CLASS_RE patterns arrive pre-compiled with re.I; passing flags again is an error
        for m in rx.finditer(text or ''):
            w = m.group(1) or m.group(0)
            if w.lower() not in found:
                found.append(w.lower())
        if found:
            out[name] = found[:4]
    return out


def sweep(doc):
    """Cross-tabulate every assistant reply: what its prose narrates x whether it offered.

    `block` counts a block the app read OR one the text still shows unreconciled, because a
    miss has to be a miss of the MODEL's offer, not of the parser's luck.
    """
    scoring = ('combat', 'quest', 'bag')
    rows = []
    for i, m in enumerate(doc.get('messages') or []):
        if m.get('role') != 'assistant':
            continue
        text = m.get('text') or ''
        prose = re.sub(r'<rpg_update>[\s\S]*?</rpg_update>', ' ', text)
        block = bool(m.get('rpgAward') or m.get('rpgProposalState') or m.get('rpgUpdateUnread')
                     or '<rpg_update>' in text or '<rpgUpdate>' in text)
        words = class_words(prose)
        slain = sorted({m.group(0).lower() for m in SLAIN.finditer(prose)})
        if slain and 'combat' not in words:
            words.setdefault('slain', slain[:4])
        kind = 'scoring' if (any(k in words for k in scoring) or slain) else 'other'
        rows.append({'i': i, 'kind': kind, 'block': block,
                     'why': ({k: words[k] for k in ('slain',) + scoring if k in words}
                             or words.get('mundane', []))})
    def count(kind, block):
        return [r for r in rows if r['kind'] == kind and r['block'] is block]
    return {'rows': rows, 'n': len(rows),
            'hit': count('scoring', True), 'miss': count('scoring', False),
            'over': count('other', True), 'quiet': count('other', False)}


def trend(paths):
    """One row per export: the two rates that a card change is actually supposed to move.

    Written because rounds 31-33 each changed one sentence and each was judged on one chat of
    7-27 replies. One chat cannot separate a card edit from the model that answered it; a table
    over every run on disk can show whether a change moved the rate at all, and in which
    direction, which is the difference between tuning and guessing.
    """
    print('\n  run                                            replies   asked%   miss   over')
    print('  ' + '-' * 72)
    rows = []
    for p in paths:
        if not os.path.exists(p):
            print('  MISSING %s' % p)
            continue
        doc = read_export(p)
        sw = sweep(doc)
        ask = len(sw['hit']) + len(sw['miss'])
        pct = round(100.0 * len(sw['hit']) / ask) if ask else -1
        label = os.path.basename(os.path.dirname(p)) or os.path.basename(p)
        rows.append((label, sw['n'], pct, len(sw['miss']), len(sw['over'])))
        print('  %-44s %6d   %5s   %4d   %4d'
              % (label[:44], sw['n'], ('%d%%' % pct) if pct >= 0 else 'n/a',
                 len(sw['miss']), len(sw['over'])))
    if len(rows) > 1:
        best = max(rows, key=lambda r: (r[2] if r[2] >= 0 else -1, -r[3], -r[4]))
        print('\n  highest offer rate with the fewest misses: %s' % best[0])
        print('  asked% = scoring replies that carried a block / all scoring replies (a block on a')
        print('  non-scoring reply is `over`, and costs one tap; a `miss` costs the ledger and is')
        print('  invisible in the export unless it is counted here).')
    print()


def read_diag(path):
    """Pull the JSON out of a .hordiag.md — the fenced block at the end is the data,
    the prose above it is for reading. Accepts the raw .json too, if it is renamed."""
    with open(path, 'r', encoding='utf-8', errors='replace') as f:
        text = f.read()
    blocks = re.findall(r'```json\n([\s\S]*?)\n```', text)
    for b in blocks:
        try:
            doc = json.loads(b)
        except ValueError:
            continue
        if isinstance(doc, dict) and doc.get('k') == 'hsdiag':
            return doc, text
    raise SystemExit('no hsdiag block in %s — the file has to be the .hordiag.md the app wrote' % path)


def diag_table(dd):
    """Per reply: the block's offset is the number nothing else in this project has
    ever carried. `read=false` is the parser losing a proposal, `closed=false` is the
    reply cap eating one, and both were previously indistinguishable from the model
    deciding not to answer — which is why three rounds of wording were tried against
    all three at once."""
    print('\nG. the diagnose file')
    rep = dd.get('replies') or []
    print('   app %s · %s · %s · fingerprint %s' % (dd.get('app'), dd.get('provider'),
                                                    dd.get('model'), dd.get('fingerprint')))
    print('   rule %d chars · card %d chars · ledger %s'
          % (len(dd.get('rule') or ''), dd.get('cardChars') or 0, dd.get('ledgerOn')))
    print('   %-4s %7s %6s %5s %9s %6s %6s %9s %s' %
          ('n', 'chars', 'blkAt', 'at%', 'finish', 'sent', 'cap', 'state', 'no card'))
    for r in rep:
        p_ = r.get('p') or {}
        print('   %-4d %7s %6s %5s %9s %6s %6s %9s %s%s' % (
            r.get('n'), r.get('len'),
            '·' if r.get('blk') is None else r.get('blk'),
            '·' if r.get('atPct') is None else '%d%%' % r.get('atPct'),
            p_.get('finish') or '·', p_.get('sent', '·'), p_.get('replyCap', '·'),
            r.get('state') or 'none', r.get('whyNoCard') or '·',
            '  BARE' if r.get('via') == 'bare' else
            ('  UNCLOSED' if r.get('closed') is False else
             ('  UNREADABLE' if r.get('read') is False else ''))))
    st = dd.get('stats') or {}
    print('   %s replies · %s carried a block · %s did not'
          % (st.get('n'), st.get('withBlock'), st.get('silent')))
    print('   with: med %s p90 %s · silent: med %s p90 %s · silent above that p90: %s'
          % (st.get('withBlockMed'), st.get('withBlockP90'), st.get('silentMed'),
             st.get('silentP90'), st.get('silentOverP90')))
    print('   %s unclosed (the cap ate them) · %s unreadable (the parser lost them) · %s stamps'
          % (st.get('unclosed'), st.get('unreadable'), 'see above'))
    if not st.get('withBlockP90'):
        print('   no block in this chat at all, so there is no length to test against')
    return rep


def diag_join(dd, doc):
    """Join the diagnose to the transcript on reply index, which is the point of having
    both: the export says what the prose narrated, the diagnose says what the model
    actually emitted. A reply the words mark as scoring and the bytes mark as silent
    is the only honest definition of a miss."""
    rep = [r for r in (dd.get('replies') or [])]
    turns = [m for m in (doc.get('messages') or []) if m.get('role') == 'assistant']
    if len(rep) != len(turns):
        print('   (rows differ: %d in the diagnose, %d in the export — the export was '
              'taken before or after this file, so the join is skipped)' % (len(rep), len(turns)))
        return
    sw = sweep(doc)
    # keyed on the reply ordinal, which is what `n` is: a long chat is capped at the
    # newest 400 replies in the file, and a positional zip would shift every row.
    kinds = {i + 1: r['kind'] for i, r in enumerate(sw['rows'])}
    groups = {}
    for r in rep:
        kind = kinds.get(r.get('n'), 'other')
        had = bool(r.get('had'))
        why = 'silent' if not had else ('unreadable' if r.get('read') is False
              else ('unclosed' if r.get('closed') is False else 'block'))
        groups.setdefault((kind, why), []).append(r)
    print('\n   joined to the transcript, by reply index:')
    print('   %-9s %-11s %5s %9s %9s' % ('prose', 'emitted', 'n', 'med len', 'med at%'))
    for kind in ('scoring', 'other'):
        for why in ('block', 'silent', 'unreadable', 'unclosed'):
            g = groups.get((kind, why)) or []
            if not g:
                continue
            lens = sorted(int(x.get('len') or 0) for x in g)
            pcts = [x.get('atPct') for x in g if x.get('atPct') is not None]
            print('   %-9s %-11s %5d %9d %9s' % (kind, why, len(g), lens[len(lens) // 2],
                  ('%d%%' % sorted(pcts)[len(pcts) // 2]) if pcts else '·'))
    use = [r for r in rep if r.get('p')]
    if use:
        caps = sorted(set(int((r['p'] or {}).get('replyCap') or 0) for r in use))
        print('   reply caps in force during this chat: %s' % ', '.join(str(c) for c in caps))
    us = dd.get('usage') or {}
    ev = [e for e in (us.get('events') or []) if isinstance(e, dict)]
    if ev:
        ps = [e.get('p') for e in ev if e.get('p')]
        cs = [e.get('c') for e in ev if e.get('c')]
        print('   provider reported %d uses: prompt %s..%s, completion %s..%s'
              % (len(ev), min(ps) if ps else '·', max(ps) if ps else '·',
                 min(cs) if cs else '·', max(cs) if cs else '·'))
        print('   (a completion pinned at the cap while prose ran long is a truncation, '
              'and no card wording is the fix for it)')
    else:
        print('   no provider counts on this device for this key')


def _rank(vals, p):
    """The same rank the app's quantiles() picks, so a disagreement means a
    different number rather than a different definition."""
    if not vals:
        return 0
    return vals[min(len(vals) - 1, max(0, int(math.ceil(p * len(vals))) - 1))]


def selfcheck(diag, rep):
    """The report measured against itself, and it can fail: the header counts and
    the per-reply rows come from two different places in the app, so a chat where
    they disagree is an instrument fault and not a run of bad luck. This is the
    only check a phone report can be given at all — sections A-F need the chat
    file, and a player on a phone usually has just the one file in Downloads."""
    st = diag.get('stats') or {}
    had = [r for r in rep if r.get('had')]
    silent = [r for r in rep if not r.get('had')]
    wl = sorted(r.get('len') or 0 for r in had)
    sl = sorted(r.get('len') or 0 for r in silent)
    checks = [
        ('n', st.get('n'), len(rep)),
        ('withBlock', st.get('withBlock'), len(had)),
        ('silent', st.get('silent'), len(silent)),
        ('withBlockMed', st.get('withBlockMed'), _rank(wl, 0.5)),
        ('withBlockP90', st.get('withBlockP90'), _rank(wl, 0.9)),
        ('silentMed', st.get('silentMed'), _rank(sl, 0.5)),
        ('silentP90', st.get('silentP90'), _rank(sl, 0.9)),
        ('silentOverP90', st.get('silentOverP90'),
         sum(1 for r in silent if wl and (r.get('len') or 0) > _rank(wl, 0.9))),
        ('unclosed', st.get('unclosed'), sum(1 for r in rep if r.get('closed') is False)),
        ('unreadable', st.get('unreadable'),
         sum(1 for r in rep if (r.get('p') or {}).get('read') is False)),
    ]
    print('\nG0. the report against itself')
    bad = 0
    for name, got, want in checks:
        if got == want:
            print('   %-15s %s' % (name, got))
        else:
            bad += 1
            print('   %-15s %s in the header, %s in the rows  <- the counter and the rows disagree'
                  % (name, got, want))
    off = [r for r in rep if r.get('blk') is not None and (r.get('len') or 0) > 0]
    for r in off:
        want = int(round(100.0 * r['blk'] / r['len']))
        if r.get('atPct') != want:
            bad += 1
            print('   reply %-3d atPct %s, but blk %s of len %s is %d%%'
                  % (r.get('n'), r.get('atPct'), r['blk'], r['len'], want))
    sent = [(r.get('p') or {}) for r in rep if r.get('p')]
    dropped = [p for p in sent if p.get('sent') != p.get('turns')]
    print('   %d of %d stamped replies sent every turn they had (%s dropped anywhere)'
          % (len(sent) - len(dropped), len(sent), 'nothing' if not dropped else '%d rows' % len(dropped)))
    for p in dropped:
        bad += 1
        print('   %s of %s turns reached the request' % (p.get('sent'), p.get('turns')))
    if not any('whyNoCard' in r for r in rep):
        print('   no-card reasons are not in this file: it was written before v1.48.35, so a block read '
              'with no card on it cannot be told from an exemption (a re-roll or a continuation) here')
    elif bad == 0:
        print('   every row that could have produced a card says why it did not')
    # A ledger that prices by deed has one failure a row cannot rule out on its own: the
    # same words pricing two awards, which is either one deed billed twice or a new event
    # wearing the last award's label. The app counts it from v1.48.38; counting it here,
    # off the rows, is what makes that number worth anything.
    # the machine block's own stats — the same dict G0 compares above
    stats = st
    groups = {}
    for r in rep:
        if r.get('state') not in ('applied', 'approved'):
            continue
        w = ' '.join(str(r.get('why') or r.get('whyA') or '').split()).strip()
        if w:
            groups.setdefault(w.lower(), []).append(r.get('n'))
    reps = [v for v in groups.values() if len(v) > 1]
    if 'deedReps' not in stats:
        print('   repeated deed names are not in this file: it predates v1.48.38, so a deed priced '
              'twice has to be found by reading every approved award reason by hand')
    else:
        mine = sorted((len(v), v) for v in reps)
        theirs = sorted((int(g.get('n') or 0), list(g.get('rows') or [])) for g in stats.get('deedReps') or [])
        if mine == theirs:
            print('   %d deed name%s carried by more than one approved award%s %s — counted off the '
                  'rows here, and the report agrees'
                  % (len(reps), '' if len(reps) == 1 else 's', '' if len(reps) == 1 else 's',
                     '(replies ' + ', '.join(str(x) for x in reps[0]) + ')' if reps else ''))
            if reps:
                print('   which reading it is — one deed billed twice, or a new event wearing the last '
                      'award\u2019s label — is in the prose of those replies and nowhere in this file')
        else:
            bad += 1
            print('   repeated deeds: the rows say %s and the report says %s' % (mine, theirs))

    if bad:
        print('   %d disagreement(s) inside one file — treat the rows as the truth and the header as suspect'
              % bad)
    else:
        print('   the header and the rows agree, so either half can be quoted from')
    return bad


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('export', nargs='*',
                    help='a .hordechat.json exported from the app; give several (or --trend) '
                         'to compare the OFFER RATE across runs instead of auditing one. '
                         'Omit it with --diagnose to audit a phone report on its own, which is '
                         'what a player can actually send you')
    ap.add_argument('--trend', action='store_true',
                    help='print only section F for each export, side by side')
    ap.add_argument('--save', default='', help='copy the export here first (uploads/roundNN)')
    ap.add_argument('--md', default='', help='the .md beside it, only to record its size')
    ap.add_argument('--diagnose', default='',
                    help='the .hordiag.md the app wrote for this chat; adds section G, and '
                         'joins it to the export when both are given')
    args = ap.parse_args()

    if not args.export and not args.diagnose:
        ap.error('give a .hordechat.json, or --diagnose with a .hordiag.md, or both')
    if args.trend or len(args.export) > 1:
        return trend([os.path.expanduser(x) for x in args.export])

    if not args.export:
        # A phone report with no export beside it: the normal thing a player can send.
        # Everything A-F is a question about the ledger's arithmetic, which lives in the
        # chat file, so this prints only the half a report can answer by itself.
        dsrc = os.path.expanduser(args.diagnose)
        if not os.path.exists(dsrc):
            sys.exit('no such diagnosis: %s' % dsrc)
        print('diagnosis: %s' % dsrc)
        diag = read_diag(dsrc)[0]
        rep = diag_table(diag)
        selfcheck(diag, rep)
        return

    src = os.path.expanduser(args.export[0])
    if not os.path.exists(src):
        sys.exit('no such export: %s' % src)
    if args.save:
        dst = os.path.expanduser(args.save)
        os.makedirs(os.path.dirname(dst) or '.', exist_ok=True)
        with open(src, 'rb') as f, open(dst, 'wb') as g:
            g.write(f.read())
        print('saved export -> %s' % dst)
        src = dst

    diag = None
    if args.diagnose:
        dsrc = os.path.expanduser(args.diagnose)
        if not os.path.exists(dsrc):
            sys.exit('no such diagnosis: %s' % dsrc)
        diag = read_diag(dsrc)[0]
        print('diagnosis: %s' % dsrc)

    doc = read_export(src)
    awards = awards_of(doc)
    msgs = doc.get('messages') or []
    st = doc.get('rpgStatus') or {}
    print('\n=== %s ===' % os.path.basename(src))
    print('%d messages | %d rows carrying an approved award | suggestionsEnabled %s'
          % (len(msgs), len(awards), st.get('suggestionsEnabled')))

    ch = chains(doc, awards)
    print('\nA. ledger arithmetic')
    print('   approved XP %s, final xp %s (xpBase %s, bank %s) -> %s' % (
        ch['approved_xp'], ch['final_xp'], ch['xp_base'], ch['bank'],
        {True: 'consistent', False: 'INCONSISTENT - the ledger and the rows disagree',
         None: 'uncheckable (no numeric final xp)'}[ch['consistent']]))
    print('   level %s, next threshold %s, rule %r' % (ch['level'], ch['to_next'], ch['rule'].get('text')))

    print('\nB. what the awards are for')
    tab = class_table(awards)
    for name in ('combat', 'quest', 'bag', 'mundane', 'other'):
        r = tab.get(name)
        if not r:
            print('   %-8s 0' % name)
            continue
        print('   %-8s %2d awards, %4d XP%s' % (name, r['n'], r['xp'],
              '   (%d matched more than one class - precedence decided)' % r['multi'] if r['multi'] else ''))
    if tab.get('mundane'):
        print('   mundane ones, in full:')
        for a in awards:
            if classify(a['reason'])[0] == 'mundane':
                print('     row %2d  %s  %r' % (a['at'] if a['at'] is not None else a['i'],
                                                ('+%s' % a['xp']) if a['xp'] is not None else '?',
                                                a['reason'][:96]))
        print('   (classification is by these words only: %s)'
              % CLASS_RE[3][1].pattern.replace('\\b', ''))

    dec, coll = label_collisions(doc, awards)
    print('\nC. what a refusal actually teaches')
    if not dec:
        print('   declined list empty - nothing was refused in this chat')
    for c in coll:
        print('   refused %-10r : %d APPROVED awards carry the same label -> %s'
              % (c['label'], c['approved_with_same_label'],
                 'a label names an AMOUNT, so the model cannot tell which deed you meant'
                 if c['approved_with_same_label'] else 'no collision here'))
        for r in c['reasons']:
            print('        also approved for: %r' % r[:88])

    sc = scale_check(awards, ch['rule'])
    print('\nD. against the card\'s scale')
    if not sc['checked']:
        print('   %s' % sc['why'])
    else:
        print('   rule step %s | awarded values %s | not multiples of the step: %s'
              % (sc['step'], sc['values'], sc['not_multiples_of_step'] or 'none'))
        print('   (a step is not a minimum award: off-step numbers are a QUESTION, not a defect)')

    print('\nE. refused list as the model saw it at the end (bounded to 5, newest first)')
    print('   %s' % (json.dumps(dec) if dec else 'empty'))
    n_dec = len(msgs and [m for m in msgs if m.get('rpgProposalState') == 'declined'])
    print('   rows whose proposal state is "declined": %d | unread tags: %d'
          % (n_dec, len([m for m in msgs if m.get('rpgUpdateUnread')])))

    sw = sweep(doc)
    ask = len(sw['hit']) + len(sw['miss'])
    print('\nF. the axis A-E cannot see: what the model offered vs what the prose narrated')
    print('                 offered   stayed silent')
    print('   scoring    %5d       %5d      <- silence here is a MISSED award'
          % (len(sw['hit']), len(sw['miss'])))
    print('   other      %5d       %5d      <- an offer here is the tap you have to dismiss'
          % (len(sw['over']), len(sw['quiet'])))
    if ask:
        print('   asked on %d of %d scoring replies (%d%%)  |  %d assistant replies in all'
              % (len(sw['hit']), ask, round(100.0 * len(sw['hit']) / ask), sw['n']))
    for tag, group in (('missed', sw['miss']), ('over-offered', sw['over'])):
        if not group:
            print('   %s: none' % tag)
            continue
        print('   %s: %d' % (tag, len(group)))
        for r in group[:6]:
            print('      reply %-3d %s' % (r['i'], json.dumps(r['why'])[:104]))
    print('   (a "scoring reply" is prose the kill/quest/bag word-lists match, and the words are')
    print('    printed above so the label can be argued with; a boss fight that also walks is a fight)')
    print()

    if diag:
        diag_table(diag)
        diag_join(diag, doc)
        print()



if __name__ == '__main__':
    main()
