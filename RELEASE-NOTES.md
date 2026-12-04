**Nothing to install.** v1.48.39 is signed with the same key as v1.42.0 through v1.48.38, and it is one sentence in the
ask, chosen from what your last phone report showed. Take it through **Settings → App updates → Check for update** (the
app also applies it by itself on the next start).

## Your export read the fix working, and found the thing it can't fix

**First, the call you made is made.** Option A on the swipe question: a card deleted along with the take that earned it
stays silent, no toast, no restore. That closes the thread that §47, §48 and §49 each ended with a question to you, and
nothing further will be asked about it.

**What the fresh export (`app 1.48.38 · files 6f37ae94f38c`, 14 replies, 27 rows) proves about the settled-deed clause.**
The three turns where your story settled nothing — `I continue` (10 characters), a red orc rising, searching the
chamber — all came back **`no block anywhere in the reply`**. Before the clause, `I continue` at 10 characters was
exactly the shape that priced a duplicate +30. The five replies that *did* carry a block are the five where something
fell or was taken. `silentMed` 689 against `withBlockMed` 397 — the report calls that 74% "a real gap and not noise" at
14 replies. Your ledger is now `level 7 · 120 into it`, `4 approved for 120 in total`, `answered after 6s (median of 3
timed, 1 from before this build)`.

**What it did not fix is the name.** The instrument built last round fired on its first real file:

> · 4 approved awards carry the same reason, "Clearing three goblins at the edge gate" (replies 8, 9, 10, 13) — … read
> the prose on those replies.

The prose says reply 13 is `You kneel beside the red orc's body and search its belt` — the orc from reply 12, dead and
looted. **That +30 is earned.** So this is not one deed billed four times, and it is not four deeds labelled well
either: correct numbers in the ledger, a stale caption on three of them. `tools/ledger-audit.py` recomputed the count
from the rows and reported `counted off the rows here, and the report agrees` — the first time that cross-check ran on
a phone file instead of a fixture.

**Why the copy is happening, including in the build meant to stop it.** The previous release removed the deed string
from the example sentence so the ask would stop handing the model a ready-made award to imitate. It worked — and left
the string in one place only: the closed list itself. A warning written as a quotation is still a quotation, and a
model with a name on the tip of its pen looks at the only name in the room. The app cannot paraphrase a deed it never
understood, and the name has to stay in the ask for the list to be checkable at all. So the fix is what the list *says
about itself*:

> … and a new proposal must be for a different event this reply actually narrates. **Name the event this reply settles
> in its own words: a reason copied from that list claims a deed the ledger already holds, which makes a real award
> read as a second payment for a finished one.**

One sentence, because the measurement is one line of one report — and it argues from your interest, not from a rule:
nothing is forbidden, the model is told that a borrowed name damages the award it just wrote. The deed is still quoted
exactly once in the whole line, now inside a warning rather than an example, and a test pins that so it cannot quietly
become a second thing to copy.

**The limit on this, said now rather than after the next export.** If a later chat still carries the same reason across
four kills, **wording stops here and does not reopen**. At that point the label is established as model-owned prose
that prompting does not steer, and the honest response is to stop asking an ask to be an editor: read `state` and
`sum`, treat `reason` as flavour, and let the audit's count be the only claim made about it. This project has already
spent eleven rounds learning that about card text.

**What did not change:** the ledger, your XP, the card, how a proposal is parsed, or anything that decides or vetoes a
proposal. No stored row is rewritten; the four awards stand at 120 XP and level 7, correctly.

**Gates.** `tests/rpg-status-test.js` +2 assertions, 0 failed; `tools/mutation-check.py` 272 → **273** with the new
break killed on its own; `diagnose-test.js` 124/0, `card-rpg-doc-test.js` 130/0, `version-consistency-test.js` 30/0,
`transcript-rpg-test.js` 73/0, `rpg-log-test.js` 54/0, the full battery 146 files with 0 problems, and the shipped APK
verified byte-for-byte against the tree on all 30 assets. `apk-build/build.sh` also gained a build-tools preflight
before it wipes its own output directory, after two attempts this round died halfway when the SDK was not restored.
