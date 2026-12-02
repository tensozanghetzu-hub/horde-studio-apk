#!/usr/bin/env python3
"""RPG award cadence for a .hordechat.json export — the round-18 diagnostic.

A status block is invisible in a stored reply on purpose (the app strips it before saving,
so bubbles and exports stay clean), so an export can never show the format directly. What
an export does carry is the outcome of every proposal: `rpgAward` plus `rpgProposalState`
on the assistant row. Decay therefore measures as a gap in that column, not as a missing
block, and this script prints exactly those gaps for any number of exports.

Card-agnostic on purpose: no field name here ever refers to a game, and "an award" means
"the row carries rpgAward", whatever the card's fields are called.

    python3 tools/rpg-cadence.py path/to/chat.hordechat.json [...]
    python3 tools/rpg-cadence.py --since 2026-12-02 google_drive/*.hordechat.json

Prints, per chat: assistant turns, which turns carry an award, the largest gap between
awards, and the tail gap (award turns of silence after the last one). A feature that decays
with context depth shows a large tail gap; a healthy one keeps awarding to the last turn.
"""
import argparse
import io
import json
import os
import sys


def turns_with_awards(messages):
    """1-based assistant turn numbers that carry a logged award, with its state."""
    out, n = [], 0
    for m in messages:
        if m.get("role") != "assistant":
            continue
        n += 1
        if m.get("rpgAward"):
            out.append((n, m.get("rpgProposalState") or "recorded", m["rpgAward"]))
    return out, n


def gaps(hits, ast_count):
    at = [h[0] for h in hits]
    if not at:
        return ast_count, ast_count
    inner = max((b - a for a, b in zip(at, at[1:])), default=ast_count)
    return inner, ast_count - at[-1]


def report(path):
    try:
        with io.open(path, encoding="utf-8") as fh:
            d = json.load(fh)
    except (ValueError, OSError) as e:
        print("%-38s unreadable: %s" % (os.path.basename(path)[:38], e))
        return
    ms = d.get("messages") or []
    hits, ast = turns_with_awards(ms)
    inner, tail = gaps(hits, ast)
    st = d.get("rpgStatus") or {}
    print("%-38s %3d ast %2d awards  max-gap %2d  tail-gap %2d  level %s / %s XP"
          % (os.path.basename(path)[:38], ast, len(hits), inner, tail,
             st.get("level"), st.get("xp")))
    print("      award turns: " + (", ".join(
        "%d:%s%s" % (n, s[0], "" if (a.get("xp") or 0) else "·inv") for n, s, a in hits)
        or "none"))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("paths", nargs="+")
    a = ap.parse_args()
    for p in a.paths:
        if os.path.isdir(p):
            for f in sorted(os.listdir(p)):
                if f.endswith(".hordechat.json"):
                    report(os.path.join(p, f))
        else:
            report(p)
    return 0


if __name__ == "__main__":
    sys.exit(main())
