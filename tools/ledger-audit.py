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

Answers five questions:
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
"""
import argparse
import json
import os
import re
import sys

# Word-boundary sets, so "carried" is not "carry" and "ate" is not "data".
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


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('export', help='a .hordechat.json exported from the app')
    ap.add_argument('--save', default='', help='copy the export here first (uploads/roundNN)')
    ap.add_argument('--md', default='', help='the .md beside it, only to record its size')
    args = ap.parse_args()

    src = os.path.expanduser(args.export)
    if not os.path.exists(src):
        sys.exit('no such export: %s' % src)
    if args.save:
        dst = os.path.expanduser(args.save)
        os.makedirs(os.path.dirname(dst) or '.', exist_ok=True)
        with open(src, 'rb') as f, open(dst, 'wb') as g:
            g.write(f.read())
        print('saved export -> %s' % dst)
        src = dst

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
    print()


if __name__ == '__main__':
    main()
