**Nothing to install.** v1.48.38 is signed with the same key as v1.42.0 through v1.48.37, and it is the round where the
fix you shipped went back through the same chat that found it — plus one new number in the diagnosis. Take it through
**Settings → App updates → Check for update** (the app also applies it by itself on the next start).

## The settled-deed clause, measured on the phone: the re-count stopped, and one idea of mine died

**First, what your two exports proved.** Same chat, before playing and after, both reading `app 1.48.37 · files
03fed1de742d`. The clause is in the ask the app would send now, and it costs **253 characters** on one line
(`5,457 → 5,710` for an identical ledger). Then the two turns you played:

| reply | your turn | ask it was sent under | block | result |
| --- | --- | --- | --- | --- |
| 9 | `I continue` | 5,440 · without the clause | read at 68% | **applied, +30 for a deed already paid** |
| 10 | `I loot the rest of the bodies` | 5,710 · with it | read at 72% | applied, +30 — and the prose says the orcs fell, so this one is **right** |
| 11 | `I continue` | 5,711 · with it | **no block anywhere** | nothing proposed |

Reply 11 is the answer: the same ten characters that produced the duplicate award on 1.48.35 produced **no proposal at
all** on 1.48.37, on a fresh scene where nothing had settled. Reply 10 is the more interesting row — the model priced a
genuinely new event and *copied the previous award's name onto it*. From inside the ledger those two are the same
thing, because the ledger can only match on words the model chose.

**Which killed the fix I was tempted by.** Round 38's candidate was a check that refuses a second award whose deed is
already in the ledger. It would have matched reply 10 byte for byte and taken the 30 XP: `proposals` would read 2
approved for 60 instead of 3 for 90, and the level the curve gives at 80 — `Level 5 needs 20 XP to advance; the next
threshold is 100 total` — would never have happened. A veto on a reason string doesn't prevent a double payment, it
confiscates a correct award about once every three turns, silently. It is out, permanently, and now there is a number
saying why rather than my judgement.

**What shipped instead is a count, and it stops at counting.** The diagnosis now groups the awards you approved by the
reason they were priced under:

> · 3 approved awards carry the same reason, “Clearing three goblins at the edge gate” (replies 8, 9, 10) — in a ledger
> that prices by deed, the same words on two awards is either one deed billed twice or a new event wearing the last
> award’s label, and this file cannot tell which: read the prose on those replies. Nothing was deducted, refused or
> decided here, and an award counted twice in this line is not a bug report.

It reads only awards you approved, so a refusal is never double-booked as a payment; it prints the largest group and
says `1 other deed repeated` instead of truncating; the counts go into the machine block as `stats.deedReps` so a
second pass never has to parse prose; and every reply now carries `whyA`, the deed **as the ledger stored it**, because
a swipe or an edit deletes the card and the reason with it — without that field a repeat stops being countable exactly
where it gets interesting.

**The number is cross-checked, not taken on trust.** `tools/ledger-audit.py --diagnose` recomputes the grouping from
the rows and compares it with the report's own: `1 deed name carried by more than one approved award (replies 1, 2) —
counted off the rows here, and the report agrees`, and a mismatch counts as a disagreement inside one file beside the
header checks. A report from an older build says so instead of reading as a clean zero: `repeated deed names are not in
this file: it predates v1.48.38`.

**Both instruments you already had, confirmed on real data.** `no card: swiped-or-reroll` arrived on reply 3 with its
provenance (`take 4 of 4 selected · generated take 1,064 characters, the text now stored 820`), and the fingerprint
split did its job: the run hash moved `48gsvm → oh9b0n` across four new rows while the **card** hash sat at `1ucopne`
in both files. Your second timed tap also landed — 3.4s from offer to yes, so `proposals` reads
`answered after 3s (median of 2 timed, 1 from before this build)`. Two is a datapoint, not a median.

**One figure of mine is corrected by this build.** I had recorded reply 3 as `1,134` characters stored against 1,064
generated. The report says 820, measured by the app on the stored row; mine came from a chat export and was not the
same quantity. Where the instrument and my arithmetic disagree, the instrument wins — which is the reason it prints
both lengths now instead of leaving anyone to diff files by hand.

**Gates.** `tests/diagnose-test.js` 114 → **124 assertions, 0 failed**; `tools/mutation-check.py` 267 → **272**, the
five new breaks killed one at a time (the approved-only filter, the more-than-one filter, the stored-deed fallback,
the machine field, the whole bullet). `rpg-status-test.js`, `rpg-log-test.js`, `transcript-rpg-test.js`,
`card-rpg-doc-test.js`, `version-consistency-test.js` and the rest of the 146-file battery all green; the shipped APK
is byte-identical to the tree on all 30 assets.

**What the next export can tell you.** One number, and it is already visible in these two files: `3 approved awards
carry the same reason`. If the clause is doing its job on the turns that matter, that group grows **only** alongside
prose where something actually fell — a repeated name over a reply that settled nothing is the one pattern left worth
reacting to. Nothing is required of you to make this build work, and the open call is still the small one: swiping
away from an unanswered card deletes that card silently, and a toast is one yes away.
