**Nothing to install if you are on v1.48.40 and don't care about diagnosis** — v1.48.41 changes no prompt bytes at all.
It changes what the app's own diagnosis file can see. If you export reports, take it: **Settings → App updates → Check
for update**.

## I called a fix on three data points. The next three went the other way — and this release is about seeing that sooner

**What your last export says.** The ledger is at `level 19 · 360 into it`, `10 approved for 360 in total · 0 dismissed ·
0 still open · 0 offered lines the rules dropped`. And the deed-repeats line, which is the one I said in the last
release was settled, grew:

> `4 approved awards carry the same reason, "Clearing three goblins at the edge gate" (replies 8, 9, 10, 13), and 2
> other deeds repeated`

Those two new groups are replies **36/49** and **27/50** — written on v1.48.40, with the "name the event in your own
words" sentence in the ask and the earlier deed sitting inside the closed list while the next one was being priced. So
the honest summary is: that sentence changed how often the model borrows a name, it did not stop it, and my "the thread
closes here" was three awards of evidence behind the claim. No further wording round is coming either way — this project
decided in advance that a third attempt against the same measurement is churn, and the copy is model prose.

**But your transcript showed the two groups are not the same thing, and that is the finding of the round.**

- **36 and 49 are one deed paid twice.** The story text at those two points is *byte-identical* — `A creature emerges
  from the shadows, hunched and six-limbed, its body covered in pale chitin. It drags a broken length of bone behind
  it…` — the model re-emitted the encounter, and the log paid `+40` at turn 71 (level 15) and again at turn 97 (level
  17). This is the double payment we spent rounds chasing, arriving by a new road: not a turn that only re-counted a
  deed, but a **repeated scene** presenting it as fresh.
- **27 and 50 are an earned award wearing an old caption.** Different room, different fight (`A humanoid figure steps
  through the ice…` against `You raise your sword and meet it. The ice cleaver comes down…`), no shared prose at all.
  That +40 is right; only its label is stale.

**Why the app let the first one through.** Its own anti-loop guard compares a new reply against the last **12**
assistant replies. Reply 36 → reply 49 is thirteen. The identical paragraph was one row outside its sight, so there
was no repeat mark, no retry, and the ledger did what a ledger does — it paid the deed the story had just retold.
Nothing about the thresholds was wrong; the guard simply couldn't see it.

**And why I couldn't see that from the export: the fact was already stored and the report never read it.** Every reply
that lifts whole sentences from an earlier one carries `repeatBeats`, and the chat shows it as a chip — `repeats 2
sentences from earlier`. After 43 rounds of building a diagnosis around this exact ledger, the diagnosis file had never
once looked at it. That's what ships:

1. The report now counts marked replies and, crucially, **pairs them with what landed on them**: `N replies in this
   chat carry the repeat mark, on rows …; M awards were approved on top of a marked reply`.
2. The deed-repeat bullet answers its own question where the data allows: `… and 1 reply among them carries the app's
   own repeat mark (49: whole sentences lifted from an earlier reply), which is the shape of the same scene told again
   rather than a new event with an old name` — or, when nothing is marked, `none of them carries the app's repeat mark,
   so on what this file can see these are separate events wearing one label`. Same restraint as before: it points, it
   never deducts, refuses or decides.
3. The blind spot is printed beside the verdict — `the mark looks back 12 replies, so a lift older than that was never
   in front of it` — and that number is now defined once (`LOOP_BEAT_REACH`) and shared by the three files that use it,
   with a test failing if any of them drifts. A report that quietly keeps quoting an old reach is worse than one that
   quotes none.
4. A side-discovery, because it's true and it's funny: the report's pluraliser was `word + 's'`, so two of them printed
   `replys`. It has shipped that way since `0ac184d`, the v1.48.34 release the diagnosis file arrived in, hidden because
   every one of its callers usually fires at a single reply (`1 reply opened a block and never closed it`). Fixed.

**The one thing that fixes today's duplicate without a new build: dismiss it.** A refusal is quoted into the next ask
as `REFUSED BY THE PLAYER, do not offer again in this chat: +40 XP for Slaying a six-limbed chitin creature in the
lower chamber` — keyed to the deed, not the number, which makes it the only sentence in the whole prompt that carries
your judgement about a specific event. Your chat has 10 approvals and **0 dismissals**: the control that means "not
again" rather than "not now" has never been used on it.

**What I am not doing, and why.** Not widening the 12-reply window on the strength of one case: 24 priors doubles a
scan that runs inside every generation and starts treating old echoes as failures. If your next export shows awards
landing on marked replies more than once — which is now one readable line — the window becomes worth weighing, cost
included. And per the verdict I published last round, the loot line stays where it is: 3 offers under the new ask, all
XP-only, `0 lines dropped`, with your bag visible to the model (`Inventory: ["Rusty dagger"]`) — so the sheet is the
place held things go, by hand, and no more prompting.

**Gates.** `tests/diagnose-test.js` 133 → 148 assertions (one break survived its first mutation run and the new
assertion is what killed it: my reach pins only read source text, so deleting the export left everyone on a fallback
with three green checks); `tools/mutation-check.py` 282 → 292, all ten new breaks
killed on their own; `rpg-status-test.js` unchanged at 307 because the ask did not move; `card-rpg-doc-test.js` 130/0;
battery 146 files, 0 problems.
