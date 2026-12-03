**Nothing to install.** v1.48.37 is signed with the same key as v1.42.0 through v1.48.36, and it fixes the one real defect
the phone reports exposed once the missing card turned out to be a swipe: **the same deed paid for twice**. Take it through
**Settings → App updates → Check for update** (the app also applies it by itself on the next start).

## The duplicate award, and the sentence that was never in the ask

**What your transcript proved.** I had asked what the ten characters of reply 9 were, and guessed either a deliberate
re-price or a lazy reason label. It was neither: the turn is `I continue`, and the story on it opens a *different* gate
with two orcs that are never fought. The award attached to it is byte-identical to the previous turn's —

```
*(+30 XP “Clearing three goblins at the edge gate” · turn 15 → 30 XP · level 2)*     I loot the bodies
*(+30 XP “Clearing three goblins at the edge gate” · turn 17 → 60 XP · level 4)*     I continue
```

`state applied` both times, `level 4 · 60 into it`, under a rule that caps a turn at 40. One deed, priced twice, and the
player paid the second one. So the card question is closed and this is the live one, from the same two files.

**What the ask was actually saying.** One place in the whole request holds that exact deed string, and it was holding
it up as an example:

> APPROVED BY THE PLAYER in this chat: one of your proposals was accepted **— the most recent was +30 XP “Clearing
> three goblins at the edge gate”.** A yes here is not a promise about the next one: score this event on the scale the stated
> rules give it, **and never copy a past amount.**

The ban covers the *amount* — the one component a re-count of the same event does not need to copy. The deed is what it
repeats, and nothing anywhere said the deed was finished. The refusal side of the ledger has had that half for four
releases (`REFUSED BY THE PLAYER, do not offer again in this chat`, folded by deed so a number cannot hide behind a new
phrasing). The approval side had an amount.

**The fix is one clause, and it names each settled deed exactly once.** The amount stays in the first sentence; the
deed moves into a list of what is closed:

> APPROVED BY THE PLAYER in this chat: one of your proposals was accepted — the most recent was +30 XP. **Already
> settled and paid for in this chat: “Clearing three goblins at the edge gate”. An event on that list is closed — the
> ledger holds it, so a later reply that only walks past it, loots it or re-describes it earns nothing, and a new
> proposal must be for a different event this reply actually narrates.** A yes here is not a promise about the next
> one: score this event on the scale the stated rules give it, and never copy a past amount.

Four rules in that list are deliberate, because it is model-visible text: the three most recent deeds, newest first —
one line of a request, not a changelog (the sample above costs 540 → 556 characters, and this whole clause is 220);
folded on the **deed alone**, so a re-price of a paid event folds with it, which is the opposite of how `declined`
folds and for the opposite reason (a refusal is a number for a kind of event, a payment is an event); rows that paid
nothing are skipped, since a cap veto is not a precedent; and a row whose only text *is* a bare `+15 XP` names no
event, so nothing is listed — older chats read exactly as they did.

**What I did not ship.** The tempting version was a check inside `rpgApplyUpdate` that refuses the second payment
outright and says so on the row, in the same shape as `the ledger holds no such item, so nothing was taken out`. I
wrote it, tested it, and removed it. It decides a proposal, which this app does not do — and it would be wrong on the
one case that matters: sometimes the goblins really do come back, only the prose knows, and the reader of the prose is
you. The card still appears on a duplicate. A tap still pays it. The app's job is to make sure the model is not the
only party that does not know the ledger already holds that event.

**What did not change:** the stored ledger, your XP, your level, the card's own wording, or how a proposal is parsed.
This chat stays at 60 XP and level 4 — nothing here refunds a duplicate, and no later version will rewrite a history
you approved. Detection stayed detection-only in every place it matters; for the first time in this thread the ask
itself gained a sentence, because a measurement said the ask was the channel the duplicate travelled through.

**Gates.** `tests/rpg-status-test.js` gained 14 assertions over the new clause (356 in the file before, 370 after) and passes; `rpg-log-test.js` 54,
`transcript-rpg-test.js` 73, `rpg-progression-test.js` 63, `card-rpg-doc-test.js` 130, `diagnose-test.js` 114, all 0
failed; `tools/mutation-check.py` 261 → **267**, each new break killed individually. The build is verified byte for
byte against the tree by `tests/version-consistency-test.js`, which is the check that stops a release whose version
string is new and whose code is last week's.

**Two things to watch on the next export, and one call still yours.** (1) The number that settles whether this clause
earns its place is not the block rate: it is whether any *second* approval ever carries a reason already on the
settled list. (2) Reply 3 of your first report should now read `swiped-or-reroll` instead of `swiped` — the
instrument admitting what it cannot know about a row it did not stamp. (3) Swiping away from an unanswered card
deletes that card silently (`app.js:7014-7021`); a toast is one decision away, and it is your decision.
