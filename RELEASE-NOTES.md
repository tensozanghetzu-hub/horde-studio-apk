**Nothing to install.** v1.48.36 is signed with the same key as v1.42.0 through v1.48.35, and it fixes two things the
first pair of phone reports proved about the diagnosis itself. Take it through **Settings → App updates → Check for
update** (the app also applies it by itself on the next start).

## What the second report said, and the two lies it caught in my own instrument

**First, the answer to the question.** You ran the test as planned: update, **⋮ → Diagnose this chat** on the same chat
before sending anything, then one message, then the diagnosis again. The first file settled the case that eleven
rounds were about. Reply 3 — `1,064 characters · block read · 1 line · state none` — prints **`no card: swiped`**. The
model *did* emit that block, the app *did* build a card from it, and swiping to another take deleted the card along
with the take it belonged to (`app.js:7014-7021`). Nothing was lost by the app and nothing was refused by the model. So of
the nine replies in that chat, six are a model that had nothing to settle on the turn, one is a card you approved, one
is a card you swiped away from, and one predates the stamps. **`unoffered` — the row that would have meant a bug —
appears nowhere.**

> · reply 9, the one you sent after updating, is the first end-to-end measurement this project has had: `mode normal`
> recorded on the phone, block at 68% through a 397-character reply, `changes 1`, `state applied`, and
> **`answered after 6s (median of 1 timed, 1 from before this build)`** — the tap time working, on your ledger, on
> your device, six seconds from the offer to your yes.

**And the two files disagreed about something that had nothing to do with your chat, which is how two defects in the
instrument got caught.**

> **1 · The fingerprint was moving for the wrong reason.** `ahr5k0` in the first file, `tqkbwa` in the second, 37
> seconds apart, with the card untouched and the rule untouched. The hash covers the ask, and the ask quotes your
> ledger back at the model — the approved line, the bank, the refusals — so *one approval is enough to change it*. A
> number that moves when you play cannot attribute a card edit, which is the only job it was built for. There are now
> **two** hashes: the run hash, unchanged, which is correct for "were these two replies made under identical
> instructions", and a **card hash** over the rule text and the card's post-history alone, which is the one to compare
> between chats. The test for this is the real case: play a chat on, the run hash moves, the card hash does not, and
> one word added to the card moves both.
> **2 · A swiped row was mixing two takes in one line.** The stamp lives on the take that was *generated*; a swipe
> replaces the stored text with a different take. So `chars`, `blk` and `at%` on that row came from one text while the
> quoted tail came from another — and the file never said so. A swiped row now prints its own provenance: `take 2 of 2
> selected · generated take 1,064 characters, the text now stored 172`, followed by which of the two each number
> belongs to.
> **3 · `swiped` was claiming more certainty than an old row can carry.** A re-roll and a swipe both leave the take
> index off zero, and no timing trick separates them (a stamp is always younger than its row by the whole generation
> wait — seconds to minutes). Only the `mode` field does, and rows written before v1.48.35 don't have one. So an old
> row now says **`swiped-or-reroll`** — *the card went with the take, or the new take was never offered one; both are
> the app behaving as designed, and this file cannot tell which* — instead of picking. Reply 3 of your first report
> will read that way on the next export, and it is the honest version of what it says today.

**One sentence got less alarmist too.** Two ask lengths in one chat used to print "these rows are not comparable to one
another". Yours did exactly that — 4,914 on the old replies, 5,440 on the new one — and the reason is benign: the ask
grows because it quotes what you approved. It now says so, names both ends, and reserves its concern for the one thing
a row can actually prove: if the **reply cap** itself differs between rows, that is said out loud as
`the reply cap itself moved during this chat: 400 → 300 tokens`, because a reply written near the smaller number really
did have less room.

**What did not change:** the card, the ask, the ledger, or anything that decides a proposal. Still detection only.
Card-side wording stays where eleven rounds left it — a sentence that authorises an action cannot also be the sentence
that withholds it — and this release has nothing to add to that argument, because the last missing card in the only
real-world file we have turned out to be a swipe.
