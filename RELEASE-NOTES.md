**Nothing to install.** v1.48.40 is signed with the same key as v1.42.0 through v1.48.39, and it changes what the app
shows the model about your bag. Take it through **Settings → App updates → Check for update** (the app also applies it
by itself on the next start).

## Two things your last export settled, and one gap you found that no field could see

**The deed-name fix worked.** The rule since v1.48.37 is that the ask lists the deeds already settled and paid for, and
since v1.48.39 it says out loud that a new award must not borrow a name from that list. Your file, 28 replies deep:

> `deedReps: [{why: "Clearing three goblins at the edge gate", n: 4, rows: [8, 9, 10, 13]}]`

Those four rows are from before the sentence. Everything awarded since has named its own event — reply 21
`Slaying two ice goblins inside the D-rank gate`, reply 25 `Slaying a large multi-legged creature in the D-rank gate
chamber`, reply 27 `Slaying an ice humanoid in the D-rank gate grotto`, +40 each. And that is evidence rather than
anecdote because of how the list is built: it keeps only the **three most recent distinct deeds**, so when reply 21's
request was assembled the closed list held exactly one entry — the goblins, all four stale rows folded into it — and
replies 25 and 27 were written with it still in the window. Three awards, each declining the only name on offer. It has
now aged out of the list, which is why this thread closes here: **the wording did its job, and no further wording round
is coming.** Your ledger agrees throughout — `7 approved for 240 in total` against `level 13 · 240 into it`, `0
dismissed · 0 still open · 0 offered lines the rules dropped`.

**The loot gap is yours, and it was an omission of ours.** You wrote that XP prompts come when you kill something or
search a body, but never for the loot itself — no item has ever been offered to the sheet. Checked, not assumed: nine
replies in that chat carried a readable block, and **every one reported `changes: 1`**. Seven were approved; each
applied an XP amount and nothing else. Here is why, in three lines of the ask:

- the `Inventory:` line is printed **only when it is not empty** — your bag is empty, so the model was shown no bag at
  all (`grep Inventory` in your ask returns nothing);
- two lines below it the same ask says `Do not invent rewards, losses, items, skill changes, or level-ups`;
- and the one worked example the request carries shows a block with a single `xp` change.

That is not three unrelated facts, it is a consistent instruction to leave the bag alone — and the loop can't start on
its own, because a first item can only arrive by a route nothing demonstrates. So:

1. **An empty bag is now said out loud**, where the list would be: `Inventory: empty — nothing is recorded here yet, so
   a held thing has no row to change; this list fills only from a change the player approves`. It names no item, so it
   gives nothing to copy, and it is skipped entirely when suggestions are off, because that ask closes the route it
   points at.
2. **The grammar now says a block is not one line**: a thing the player now holds that they did not hold before is a
   change of its own, to be named in the same block beside the XP. Nothing was loosened about counts — `never a count
   you invent` stands, a `remove` of something you don't hold is still refused where you can see it — and the per-turn
   ceiling was checked first, because if `max:40` counted *changes* instead of XP, a second line would have cost you
   the award. It doesn't: the cap is arithmetic on `next.xp`, and your XP is safe.
3. **The diagnosis can see fields now**, which is the reason this went unnoticed for 43 rounds. A stamp records which
   fields a block put forward (names only, never values), and the report prints `what the blocks put forward: xp on 3,
   inventory on 1 of 3 replies that offered one · 1 of those proposed nothing but XP, and the rules dropped 0 lines in
   total — so a field above at zero was never put forward, which is a choice the model made and not a refusal by the
   app`. Unanswered cards are counted too: an offer shows what was on it even if the swipe deleted it.

**And one correction I owed from last round.** The report used to narrate a verdict on the length gap between awarded
and silent replies on any two groups at all; across three exports of this chat it said 74% "a real gap and not noise",
then 8% "no gap at all", then 29%, and nothing about your model changed — medians of nine to eleven rows slide when one
short turn joins them. Under eight rows in either group the line now states what the medians stand on
(`on 19 silent against 9 answered`) and declines the reading. Above that, it keeps saying what it means.

**What did not change:** the ledger's arithmetic, the card, how a proposal is parsed, what the rules may drop, or
anything that decides or vetoes a proposal. No stored row is rewritten; your 240 XP and level 13 stand.

**Gates.** `tests/rpg-status-test.js` 300 → 307 assertions; `tests/diagnose-test.js` 124 → 133;
`tools/mutation-check.py` 273 → 282 with all nine new breaks killed on their own; `rpg-example-test.js` 7/0 — which is
the suite that caught my first draft of the empty-bag line, because it quoted `<rpg_update>` and would have made the
request read as carrying a third worked example; the full battery 146 files, 0 problems.
