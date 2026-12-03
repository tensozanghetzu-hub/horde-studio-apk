**Nothing to install.** v1.48.32 is signed with the same key as v1.42.0 through v1.48.31, and it moves one
sentence in the ask your model reads — the sentence that let a kill's XP wait for the reply where you searched
the bodies. Take it through **Settings → App updates → Check for update** (the app also applies it by itself on
the next start).

## An award now comes from the reply that earned it

**What was wrong.** A fresh play, a card written to teach the ledger: three goblins killed, and the reply that
killed them proposed nothing — no row to approve, nothing in the log. Two replies later, the line that went
through their belts arrived with `+30 XP` inside it, and the reason named the slaying. So the ledger ended up
right (60 XP, level 4, the bag counted in every stack the prose described) and the play still felt broken: the
fight pays nothing, and the next tap pays for both.

**Why it was the app's sentence.** The ask tells the model to set the block down "right after the moment it
settles or at the end", meaning the end of the reply. But a collection scene settles a kill just as well as the
fight does, so the reading that produced this was a *correct* reading of a loose sentence. Two rounds of card
rewriting — v1.48.31's note, then this play's evidence — pointed at the same line, and it is the line that
changed here rather than another paragraph in someone's card. That is also the point of the two rounds that
came before it: card authors were being asked to compensate for wording the app owns.

**What is new.** Position inside a reply stays free; which reply is now named:

> …as its own paragraph, set down right after the moment it settles or at the end: either is read — WHERE inside
> the reply is free. WHICH reply is not: the block belongs to the reply that narrates the event, so do not carry
> a row forward to a later reply that only counts, collects or sells what this one already settled.

Nothing else moved. The veto is the same veto, the cap and the bank are unchanged, the app still counts nothing
on your behalf, and a proposal that arrives late is still read. The one thing that changes is where the model is
told the row belongs — so the tap to approve your XP comes on the reply where the enemies fell.

Three checks in `tests/rpg-status-test.js` hold the sentence (one per clause: the bound, the do-not-defer, and
the freedom that has to sit in the same breath as the bound), and `tools/mutation-check.py` carries the break
that proves them: delete the bound, and the suite goes red. And the shipped app is clean of test-case vocabulary
in general. Five places in `js/api.js` had illustrated a rule with one player's material — a loot name twice, a
player's name twice, a card title once — and none of it is there now, so nothing from your play reaches a binary
someone else installs. `tests/generic-check.js` keeps failing on any card vocabulary that reaches `js/`,
including inside a comment: the model never reads those lines, but the next person auditing does, and a comment
that cites one chat is how a private vocabulary ends up public.

## A remembered fact that had to be shortened now says where the cut is

**What was wrong.** Your chat remembers facts — *what the party carries, what is true now* — and one of them,
written at the turn where the camp was searched, was longer than the 200 characters this record holds. The app
did what fixed-length fields do: it kept the first 200 characters and threw the rest away, silently,
mid-clause. So your export's *Still true* list ends with:

- `Blu carries a mana stone, thick hide, … cracked bone dice, and a`

…`and a` what? The words that followed were the only place the **rusted chain** existed in that chat's memory
— the model never gave it a bag row, so when the fact was cut, the item was gone, and nothing said the app
was the one that lost it.

**What you get now.** A fact that must be shortened is cut at a **word**, a dangling connector at the end is
dropped, and the cut is **marked**: that same fact now ends on `cracked bone dice…` — the `…` says
*something was here*, which is all an honest truncation can promise. Facts already stored under
the old rule are repaired **when they are read** — panels, the transcript, the model's prompt — not rewritten
on disk, so opening an old chat shows the fixed line while the file stays exactly what it was. A fact that
was never cut is untouched byte for byte, including one that happens to end at exactly the limit.

**The ledger is unchanged by this release.** Everything v1.48.30 brought stands: award lines keep their
changes beside the number, `Strength` and `strength` are one stat, `attributes add` is a raise the app
computes and refuses in words, list markers and missing colons bounce the save instead of eating a stat, and
every inventory row still shows its remainder.

---



## An award says what it changed — and a stat or a skill now says when it did not

**What was wrong.** In your last file, the turn where Blu sells to the association is recorded as
`+20 XP` and nothing else — while the same turn, in the chat's own data, says it also took out
`Dragon scale`, `Dragon mana stone` and `Red orc mana stone`. The log line was written to avoid printing the
XP number twice, and it achieved that by hiding everything else the moment an award carried XP. That is most
awards. So your `.md` export, and the *Progress log* in the app, quietly understated what had happened — and
that is how a correct ledger came to look like a removal the app had refused to carry out. Sorry: I read that
truncated line last round and told you no removal had ever been asked for. It had.

**What you get now.** Every award line keeps its changes beside the number:

- `+20 XP inventory − Dragon scale, inventory − Dragon mana stone, inventory − Red orc mana stone`
- `+40 XP inventory + Dragon scale, inventory + Dragon mana stone`

Same sentence in the *Progress log*, under the reply, and in the `*(…)*` note of a `.md` export. Awards that
only loot (`+0 XP inventory + …`) and awards that only score (`+20 XP`) read exactly as they did before.

**One bound worth knowing, now that it is written down.** That sentence holds the first **4** changes of a
turn and at most **160** characters, so a turn that moves six things describes four of them — the bag itself
still gets all six. `CARDS.md` says so where it lists what `msg.rpgAward` carries.

## And the two fields that had stayed behind

**The asymmetry, in one sentence.** Since v1.48.28 the bag knows that `Goblin ear` and `goblin  EAR` are one
thing, that spending what you hold leaves a remainder you can see, and that a removal of something you never
held gets said out loud. Attributes and skills had none of it: `Strength` and `strength` were two different
stats, a skill added twice disappeared silently, and removing a skill the ledger never counted did nothing and
said nothing. Your four questions this round were all the same question wearing different hats — *does the app
read what I wrote?* — and for those two fields the honest answer had been "sometimes".

**Names, now.** `attributes` and `skills` match the way the bag does: whatever the capitalisation, whatever the
extra spaces. `Strength → 15` overwrites the `Strength` you hold instead of standing beside it as a second
entry; `Devour` asked for twice is one skill, and the sheet says *the ledger already counts Devour, so nothing
was added*; taking out a skill that was never there says *the ledger holds no such skill, so nothing was taken
out*. `notes` keeps your sentences exactly as you wrote them, merged by nobody.

**A raise is now a raise.** When the reply proposes `attributes: Strength, add 2`, the app looks up what
`Strength` is in the ledger, adds 2, and writes the total — the review row reads `Raise Strength by 2`, not an
arrow to a number the model may have miscounted. If there is no `Strength` to add to, or it holds a word like
`Wary`, or the change is not a whole number, the app does not guess: the sheet carries the sentence saying
which, and your numbers stay yours. That is the only arithmetic this ledger does for you; XP still comes from
the curve, and a total the model states is still the number you read and approve or refuse.

**The Character sheet, at last.** `Strength: 10`, `strength : 10` and `- Strength: 10` all read the same —
bullet and number markers are stripped like they always were in the Skills box. And a line with no colon no
longer costs you a stat: saving now bounces with *Nothing saved — 1 attribute line needs a colon (Strength: 8).
First one: “Strength 12”*, because a box that rewrites itself from what it could not read is a deletion
dressed as a save. If you type more lines than the sheet can hold (40 attributes, 80 of anything else), the
save toast says how many lines the cap did not keep.

---


**The inventory behaviour from v1.48.29 stands, unchanged:** a row that spends from the bag shows
`→ 1 left in the bag` or `→ gone from the bag` before you tap, an award that touches no bag row says so and
lists what stays, and a `×0` neither adds nor spends. That remainder line is what your turn 59 needed: you
were holding two red orc mana stones, a plain `remove` takes one, and nothing used to say so at the moment of
the tap.

---


## The review sheet now says what happens to the bag — including "nothing"

**What you saw.** You approved a removal and the item was still in your bag. I read your export row by row:
across 61 rows and 18 approved awards there is not **one** `- inventory` line anywhere in it. The turn where the
story sells six things to the association asked for `+20 XP` and nothing else, so nothing was taken out — the
app was never asked to take it out. What reads as "it said item removed" is the story's own sentence ("You add
both to your inventory"), which the ledger has never treated as bookkeeping. And nothing was lost by the app
either: every `+` line in the file is accounted for, and the shortfall in the bag is the lines you retyped by
hand, which folded correctly into `×3` and `×1` — the documented way to repair counts lost before the last
release.

**What changes.** Two sentences in the review sheet, one for each direction of the same ambiguity:

- a row that spends from the bag shows its remainder:
  `Remove Item: Red orc mana stone → 1 left in the bag (a plain name spends one; ×N spends N)`, or
  `→ gone from the bag`;
- a change set that reaches no bag row at all says
  `Nothing in this update touches the bag · it still holds Goblin ear ×3, Frost shard`.

That second one is the line that would have saved the afternoon: a sale, an approval, and a bag that will not
move — all of it visible before the tap, not inferred afterwards from which items are still there.

Both are computed from the same dry run that writes the change, so a preview cannot promise something the tap
does not do.

**A loose end from the same feature, fixed.** Asking to add `×0` was refused, but asking to *spend* `×0` slipped
through and took one item. Zero now means zero in both directions: nothing is added, nothing is taken, and the
row tells you it refused. A bare name is still one of something, exactly as before.

**One thing still waiting in that chat.** Row 49 holds a proposal you never reviewed: `+5 XP` for descending
into the cavern and facing the dragon. Open it from the tag on that reply, or dismiss it — either way it stops
sitting in the tally as "offered, never answered".

**For card authors.** `CARDS.md` now states plainly that a `-` line is the only thing that takes an item out —
narrating a sale is not selling it — next to the remainder display and the symmetric zero.

---

**Nothing to install.** v1.48.28 is signed with the same key as v1.42.0 through v1.48.27, and it fixes how
your inventory counts. Take it through **Settings → App updates → Check for update** (the app also applies it
by itself on the next start). The APK is attached for a phone that has never had Horde Studio on it.

## Two of something is now two of something

**What was happening.** Your inventory was a list of *names*, not a list of *things*. When the story handed you
a red orc mana stone and you already held one, the app checked "is that name in there?", found it, and added
nothing — so the ledger said you had picked up a second one and the sheet showed one. Same for three goblin
ears in one turn: one line survived, two disappeared. On the other side, putting an item *down* removed every
copy of that name at once, and asking to sell something you never had did nothing silently, which is easy to
read as a sale that went through.

**What happens now.** Each line is a counted stack. `Goblin ear ×3` is three goblin ears on one line, and:

* picking up another raises the count instead of being thrown away;
* selling, spending or dropping one takes one, and the line disappears when the last one goes;
* asking for more than you hold empties the line and says so, rather than going negative;
* asking to give away something the ledger has never seen is refused where you can see it, in the same note
  that shows a cap refusal.

**You can type it, and old chats are untouched.** The RPG status sheet reads the same notation you write: put
three lines with the same name and they become `×3`; end a line with `×0` and it is gone. A chat from before
this release needs nothing — an item with no count on it is one item, exactly as it always meant, and nothing
is renamed, migrated or renumbered. Skills and player notes are still one-line-each lists on purpose: the app
has no idea what a second copy of *Swordsmanship* would be, and inventing one is not its business.

**The model sees your counts.** The numbers in the ledger block are what it is shown, so a model that wants to
sell you a potion reads `Inventory: ["Red orc mana stone ×2", …]` and can spend from it. It is also told — in
the same sentence that lists what it may propose — that a plain name means one, that it should never invent a
count, and that a change it was refused will be visible to you.

**For card authors: the section is now a contract.** `CARDS.md`'s ledger chapter had a wrong row (`inventory`
said "same as skills") and no summary a fixer could work from. It now carries the counted-inventory rules and
**The whole contract, for anyone editing a card**: the headline being that a card has to contain *nothing* for
the ledger to work — tracking is a switch on the chat, not a card field — followed by the seven things not to
do, each seen in a real card: don't set the curve, cap or level; don't write an example block; don't make the
reward wait for the end of a fight; don't recite numbers forward; don't name fields the parser doesn't know;
don't paste status lines into the greeting; don't add a "do not repeat yourself" paragraph to fight a loop.
And one habit that now matters more than before: call a thing one name, because two spellings of one item
become two stacks of one. Every number that section quotes — the block size, the 20-change limit, the
character bounds, the five macros — is checked against the code by the test suite, so the documentation cannot
quietly fall behind the app again.

---

**Nothing to install.** v1.48.27 is signed with the same key as v1.42.0 through v1.48.26, and it changes what
your per-turn XP cap does with a number it cannot fit. Take it through **Settings → App updates → Check for
update** (the app also applies it by itself on the next start). The APK is attached for a phone that has never
had Horde Studio on it.

## A big fight in one reply no longer loses the difference

**What was happening.** You set a cap so one turn could not rewrite your whole character — "at most 40 XP a
turn" in your own sheet. When the story settled a boss and its minions in a single reply, the model proposed
the whole score, and the app applied 40 and **threw the rest away**. Nothing told it to try again later, and
nothing on the sheet said the difference had existed. Your reading of it was exactly right: the way to avoid
being shortchanged was to not kill everything in one turn, which is a strange thing for a ledger to require of
a player.

**What happens now.** The cap paces instead of taxing. The part that fits is applied this turn; the rest is
**held in your ledger** and paid out at the same cap on the turns that follow — including on a turn where the
model only proposes an item, so a held amount cannot get stranded behind a quiet stretch. A turn still never
moves more than your cap in total; the held amount fills the room, it does not add to it. Nothing is ever
invented: the app only moves numbers the model proposed, and the only thing it changed is *when*.

**You can see and control it.** The review sheet that appears before you tap Apply now previews the hold —
"80 XP held back for later turns" — and its note says what your cap will not fit in this turn instead of
calling it a cut. While a balance is waiting, your RPG status sheet shows a **Held by your per-turn cap**
field; type 0 there and drop it if you would rather it never be paid. Both numbers are recorded on the reply
that earned them, and the Markdown export's ledger line says "80 XP held by the cap, paying out on later
turns", so a chat file you send me shows whether a hold is outstanding.

**Why the model will not double up.** The same fact is put in front of it every turn: the ledger block now
carries a line telling it the balance exists, that the app is paying it out by itself, and that those events are
already counted — so it has no reason to re-award the same kills, and no reason to hold a score back for a
later reply or split one across two. That is the same lesson the last release learned: tell the model what is
true in the text it reads, rather than hoping it remembers a rule.

**Refusals still mean refusal.** If you dismiss a proposal, nothing is held and nothing is paid — a cap never
applies to a change you said no to. And if your sheet has no cap at all (a plain `manual` rule), there is
nothing to hold: that balance is cleared rather than left dangling as a number nobody will ever pay.

---

**Nothing to install.** v1.48.26 is signed with the same key as v1.42.0 through v1.48.25, and it fixes why
RPG awards faded after a turn or two even when every rule in the chat was right. Take it through
**Settings → App updates → Check for update** (the app also applies it by itself on the next
start). The APK is attached for a phone that has never had Horde Studio on it.

## The model stopped writing blocks because its own history said blocks don't exist

**The pattern you saw is real, and it was never the model being stubborn.** "Works once or twice, then stops"
is what the last three test chats all did, and the cause shows up the moment you count the right thing: every
`<rpg_update>` block the model writes is stripped out of the reply **before it is saved**, so you never see
raw JSON in a bubble. Your two chats prove the arithmetic — nine proposals were parsed and logged across
them, and **zero** blocks remain anywhere in the stored conversation. So from the third turn on, the history
the model reads back is a wall of its own past replies that all end without the block. It is being asked to
write a format its transcript demonstrates never happens.

That is also why the last five rounds of prompt fixes each bought a burst and then faded: the instructions
were made true, card-free, and promise-proof, and each refresh renewed the model for a turn or two before
its own history out-shouted them. The old chat awarded in clusters for exactly this reason — a tap on the
review chip put fresh evidence into the ledger block (the "approved at turn 11" line), which worked for a
few turns, then the counter-examples won again.

**The fix changes what the model is shown, and nothing else.** When the app assembles the next request, every
assistant reply that contained a proposal — approved, dismissed, or still waiting on your tap — gets its
block re-attached to its own line in that request, exactly as the model wrote it. Your bubbles, your saved
chats, and your exports keep showing clean prose, as they always have. The model now reads a transcript where
the behavior actually appears, in context, where imitation learns it. A cut-off reply that continues into a
second bubble keeps working too: if the block was in the second half, the merged turn carries it.

**What changes for you:** expect the Review status update chip to keep appearing after settled fights and
found items instead of fading after a turn or two. If a chat has gone quiet on XP, you can still do what you
did in the test chat — ask the System for the tally — and the transcript itself now reminds the model, turn
after turn, that this is what its replies look like. Your XP edits on the sheet still recompute the level
under the curve exactly as before; nothing about how the numbers move changed, only how reliably the model
proposes them.

---

**Nothing to install.** v1.48.25 is signed with the same key as v1.42.0 through v1.48.24, and it closes the
last way a model could respect the RPG rules and still pay you nothing. Take it through **Settings → App
updates → Check for update** (the app also applies it by itself on the next start). The APK is attached for a
phone that has never had Horde Studio on it.

## "I'll propose it when the next event settles" is now, explicitly, not a proposal

**The last release worked — and that's how the next bug surfaced.** v1.48.24 told the model a tally you ask
for is legal to propose on the turn you ask. In the test chat that drove all of this, the model then did
something new: asked out of character why four narrated kills had no XP, it answered honestly — *"Your green
orcs, red orc, pale many-limbed creature, and giant copper serpent kills have not yet been scored. I'll
propose XP for them when the next scored event settles."* It knew the debt. It named it. And then the very
next reply was a completed kill — the settled event it had promised — and it paid nothing. No block, nothing
hidden, nothing rejected: checked at the byte level, the model simply never wrote it, exactly the promise it
made and broke, one reply apart.

**Why the app can't keep promises for the model.** The ledger only ever sees the reply currently being
written — there is no queue, no backlog, no later turn that "catches up." A promise to propose later is
therefore not a down payment; it is a receipt for nothing, and this model, like most, will not remember to
honor it. The ask paragraph that legalized your tally now ends with the other half of that truth:

> Promising to propose it when the next event settles is not proposing it: the app reads the reply you are
> writing and no other, so a deferred tally survives only if the later reply happens to carry it too.
> Wherever the ledger owes the player a number, that is the number to write in this reply.

**What this changes for you.** Ask for your unscored kills the same way — in the story or OOC — and the model
now has no legal sentence left that acknowledges the debt without also paying it in the same breath. If a
reply tells you it "will score something later," that reply is supposed to contain the block right there; a
chip (Review status update) should appear under it, and one tap from you is the whole transaction. Two
honest limits, measured in the same chats: this model's own baseline is sparse — a quiet stretch of a dozen
replies without an award is normal for it even with a healthy ledger — and if a chat keeps promising, or
keeps saying *the app handles XP*, after this update, that is a model that cannot reliably write a JSON block
at all, and the fix there is a stronger model, not a longer prompt. Either way nothing is ever lost
silently: your own hand on the sheet's XP field is the last resort, and the curve keeps the level honest
underneath it.

---

**Nothing to install.** v1.48.24 is signed with the same key as v1.42.0 through v1.48.23, and it changes one
sentence about who counts your XP. Take it through **Settings → App updates → Check for update** (the app also
applies it by itself on the next start). The APK is attached for a phone that has never had Horde Studio on it.

## The prompt told the model something false about the app. A test chat proved it, and the sentence is fixed

**What happened in play.** The RPG ledger is built from proposals: every time a reply settles something your
card scores — a kill, a clear, an item gained — the model is asked to end that moment with a machine-readable
`<rpg_update>` block, which the app hides and shows you as a **Review status update** chip to approve or
dismiss. In a fresh test chat the first awards flowed, and then they stopped: four enemies killed in two
replies, a serpent killed, a magic ring equipped — no chips anywhere. The player then typed, in the story
itself, the exact words the app's own rules had made impossible: *"the System tallies the last chamber's kills
before I touch the door."* The reply narrated the door and ignored the tally. Asked out of character, the model
said it didn't award XP because **the app handles the XP**.

**It wasn't laziness, and it wasn't the app eating anything.** Every one of those replies was checked at the
byte level: full endings, no cut tokens, no unreadable tag left behind — the model never wrote the block, on
any of those turns. The reason is a sentence the app has been showing it since v1.48.18, at the end of the
ask, in the same block as your ledger:

> A turn left unproposed is a turn no later reply can re-score.

That was written as a price — *"propose now, nobody will do it for you later"* — but the app's own reader
parses a proposal from **whatever reply is being written, on any turn**. Nothing in the app can refuse a
catch-up tally; the only thing that made it impossible was that sentence. So when the player asked for the
tally, the model obeyed the sentence and dropped the request, and when it looked at the block's header —
**APP-MANAGED LEDGER** — plus that sentence, it drew the only reasonable conclusion: the app counts
experience, not me. Every part of the app worked correctly in that chat. The prompt was lying to the model
about how the app reads, and the model acted like a good reader of it.

**What it says now** — the same one place, the RPG block in every request, a division of labor stated
truthfully:

> The app never counts the scene and grants nothing by itself: the ledger learns of the story only through
> your proposals… And a player who asks for a tally of turns that went unscored is asking for one now — that
> is readable and allowed: one block, the amount the missed turns earned.

Two sentences replace one. Nothing card-specific: no wording, ritual line, or enemy type from any card appears
in the rule, and the cap you set (`max:N`) still clamps catch-up blocks exactly like ordinary ones, visibly.

**What changes for you.** If chambers have gone unscored — in the test chat or any other — the fix is exactly
the thing you already tried: say so in the story, or out of character, and the model may now legally answer it
in that same reply, and the chip will appear the way it does for any award. Fresh chats keep proposing awards
the same way they did; what stops is the model being able to honestly claim *"the app handles the XP."* The
app handles the numbers **from your proposals**; your proposals are the only thing that sees the story.

If you are a card author, this also retires a piece of folklore: a card does **not** need a paragraph urging
the model to award XP. The ask now states the whole trade — a wrong proposal costs you one tap to dismiss, a
missing one costs the ledger, and a late tally is legal when the player asks. If XP is still not being
proposed after this update, send the export; "the model didn't write the tag" and "the app didn't offer it"
are different bugs, and the bytes can tell them apart now.

---

**Nothing to install.** v1.48.23 is signed with the same key as v1.42.0 through v1.48.22, and it is a
correction to how v1.48.22 decides when a repeated sentence is *not* a loop. Take it through
**Settings → App updates → Check for update** (the app also applies it by itself on the next
start). The APK is attached for a phone that has never had Horde Studio on it.

## The exception was written from one card, so it is now written from a rule

**What v1.48.22 got right and what it got wrong.** It added a check that catches a reply re-performing a scene
the chat already told — a sentence of twelve or more words that appears word-for-word in a recent reply. It also
added an exception, so that a card whose format *requires* the same status line every turn is not retried
forever for obeying its own instructions. That exception was a list of words: *translucent window*, *chime
sounds*, *status window*, plus the shapes of a level and XP readout. **Two of those phrases came out of one
player's card.** The fix helped that card and did nothing for every other one: a card whose readout says
`DAMAGE REPORT — Hull 60% | XP 240` matched nothing, so it would have been retried and flagged every single
turn for doing exactly what its author told it to. That is how a "fix" aimed at a card behaves — the one card
works, everyone else pays.

**What it is now.** A repeated line is exempt on either of two tests, and neither of them knows what any
particular card looks like. Either it is a ledger recital **by the app's own definition** — the same pattern
that already strips echoed status lines out of your history, which keys on `PLAYER RPG STATUS`, `Level: 7`,
`XP: 145`, `Attributes:`, `Inventory:`, rather than on any novel's furniture. Or it has the **cadence** of a
format rather than of a repeat: three or more of your last twelve replies carried it. That second one is the
part that makes this work for any card, because a mandated line comes back on a schedule and a looped scene
beat does not — a refrain returns every few turns, while a loop copies the turn before. In the chat that
started this, every sentence carried by three or more of the last twelve is the same status announcement, and
every replayed scene beat is carried by one or two.

**Does this change anything for the card you are playing?** Not in what gets rewritten: the same five replies in
your export would have been sent back for a second take, rows 87, 89, 96, 98 and 99 — the loop you described —
and rows 92 and 94 are still untouched. What changed is that the rule no longer needs your card's words to
recognise your card's display line, so an update to the prose in `post_history_instructions` cannot silently turn
the exemption off. One visible side effect: replies that share exactly **one** long sentence with a recent reply
now get the small "repeats 1 sentence from earlier in this chat" note under them where the word list used to
let them pass in silence — five more of your replies carry it. It is a note and nothing more: no extra
generation is spent, nothing is edited, and you can keep playing.

**A bug the correction found, which the original test could not have.** The shape test needed the sentence as
written, but it was being handed the punctuation-stripped copy the matcher uses — and the pattern keys on the
colons in `Level:` and `XP:`, so after stripping there was nothing left to see. It appeared to work, because the
hand-written word list was catching those lines by their words instead. That is the real cost of tuning against
one export: everything looks green. The test suite now carries a **second, different card** — a mech, a sci-fi
readout, a boarding scene — and requires that its format line is exempt while a scene beat copied from the turn
before is still counted, plus a check that strips the comments out of the shipped code and fails if a card's
vocabulary has crept back into a predicate. Nine tests where there were seven, and four new ways to break it
that all go red.

**If you are a card author**, `CARDS.md` has been corrected: it used to tell you to keep recurring display
lines under twelve words, which was advice invented to fit one regex. You do not have to shorten or vary a
line your format asks for. Repeated on a cadence or shaped like a ledger readout, the app knows what it is.

## The scene plays again, and the reason is a comma in the wrong place

**You are not imagining it, and it is not the ledger.** Your export grew from 85 rows to 99 and the first 85
are byte-for-byte what you sent last time, so this is the same chat, not a rebuilt one — and the reward half
of last release worked: **level 5 / 85 XP is now level 9 / 170 XP**, with three awards settled after row 53
(+20 at 87, +30 at 94, +35 at 96, every one of them `applied`, none needing a `{` rescue). What went wrong is
the prose: the pedestal room is entered **four times** (rows 65, 87, 96, 99), the obsidian serpent dies in
rows 61, 94 and 98, and **65 sentences of 40+ characters appear word-for-word in two or more replies**. Across
the 51 assistant replies: `dagger` 73 times, `black sand` 24, `antler` 20, `serpent` 19, `pedestal` 5.

**Read the last rows with their byte counts, because they are the whole story.**

| row | | bytes | how it ended | what it is |
|---|---|---|---|---|
| 86 | you | 9 | `I walk in` | |
| 87 | it | 931 | stop | pedestal room, copied from row 65 |
| 88 | you | 9 | `I take it` | |
| 89 | it | **2700** | **cut** | ends *"A soft chime sounds in your mind, and a"* |
| 90 | it | 616 | stop | starts *"translucent window flickers into view…"* — **47 s later** |
| 91–95 | | | | `I heqd that way`, `I move`, `I continue` (6–15 bytes each) |
| 96 | it | 1405 | stop | pedestal room **again**, 14 s after row 94 |
| 97 | you | 9 | `I take it` | byte-identical to row 88 |
| 98 | it | **2709** | **cut** | row 89's scene replayed — 2 lines verbatim from it, 17 beats in all |
| 99 | it | **2735** | **cut** | the continuation of a cut reply, **cut itself**, pedestal again |

**Three of your nine replies stopped mid-sentence, and every one of the others stopped cleanly.** That is not
the model choosing to end there: it is **Max reply length** — Settings → Generation, 400 tokens by default —
running out in the middle of a thought. And row 90 and row 99 are what **Continue** does since v1.39.28: it
never rewrites your cut bubble, it adds a new one. Correct for your reading experience, and the model pays
for it. The next request sees an assistant turn whose action *never finished* followed by a separate turn that
starts lowercase mid-clause — and an unfinished action in a transcript reads as an action that has not
happened yet. So it happens again. That is your loop: not a card forgetting, a **comma in the wrong place**,
and row 99 shows it compounding, because the row that exists to repair a cut reply is itself cut.

**The app has had an anti-repeat rule since v1.39.27, and it already said the right thing**: *"do not replay a
scene that already happened earlier in the chat"*. What it lacks is a way to measure that. What it actually
checks is how much of a reply is *lifted whole* from one of the last **five** replies, retrying at **55%**.
On your chat it never fired at all: 3.7% on row 87, 1.1% on row 89, 43.4% on row 96, 41.1% on row 98, 40.9%
on row 99 — the highest score anywhere in that range against the five replies it consults. A reply that
re-runs three scene beats inside 2.7 kB of otherwise-new prose is *mostly new* by that definition, and the
beat copied from row 65 is 22 rows back, outside five priors entirely. Widening only the window would not
have fixed it either: at twelve priors row 87 reaches 65.8% and row 89 42.9%, and the bar is 55%, so the
rule and the window both had to change.

**So there are two changes, and both are about what you show the model.** A cut reply and the reply that
resumes it are now sent as **one turn** — joined mid-sentence, where the seam is. Nothing on your phone
changes: both bubbles stay, the "↳ continued from the reply above" note stays, and **Finish cut-off replies**
keeps doing what it did. And the repeat check now works at **sentence** scale over the last **twelve** replies:
a sentence of twelve or more words that appears verbatim in a reply you already read is a copied beat, **two
of them** are a failed generation, and the retry is told *which line* — "the sentence you took from an earlier
reply, which is already in the transcript and needs no second telling: *…"*. Under that rule your rows 87, 89,
96, 98 and 99 (17 copied beats, measured against the last twelve replies, two of them straight from row 89)
would all have been rewritten, while rows 92 and 94 — which share a line only because your card asks for the
status chime — are left alone, and the chime line is exempt from the count entirely. **One** copied sentence is
marked but not retried, because one line can be an echo the story wants; marking means your reply footer says
*"repeats 3 sentences from earlier in this chat"* next to the token-limit notice that is already there. Nothing is deleted and nothing is edited without you.

**Two things you can do without this release, and one you should not.** Raise **Max reply length** to 768
(about 500 words on the app's own estimate) so long replies stop being cut at all — that is the direct answer
to the cause above. Raise **Repetition guard** (Settings → Generation, `frequency_penalty`, 0.3 by default)
toward 0.5 while a loop is hot; its hint already says it is the fix for signature phrases repeating. What does
*not* help is editing the repeated text out: neither file you sent carries the card's post-history
note (the JSON has no note field; the markdown holds only the ledger and the memory sections), so what your
instructions say today is unverified here — and adding a thirteenth "do not repeat yourself" sentence to them
is what the last four releases kept losing against. Say **"no"** to a loop instead: use the **Reroll** chip under the reply (the `+📝` beside it rerolls with a
steering note) — a reroll gets a stronger order *and* extra sampling heat, and it replaces the bubble instead
of adding one. **Continue** is what started this.

**One thing I could not prove from your file, said plainly.** Auto-recall is not stored in an export, so I
cannot tell whether you have it on. If you do: its search query is your message **plus the previous reply**,
and for a 9-byte *"I take it"* that means it is searching almost entirely with the last reply's own words —
which fetches back the very scene it just replayed. Worth a look at Settings → Memory; nothing else in the
export supports a loop, and this time it genuinely isn't memory: `sceneCast`, `scenePresent` and
`chatLorebook` are all empty, and your 11 live facts are clean, non-duplicated, and 5 of them retired at
exactly the right row.

The one-time exception is still behind you unless it is not: a phone on **v1.41.1 or older** has
no update path across the signing-key rotation done in v1.42.0, and needs **Settings → Data →**
**Backup**, uninstall, install, **Restore**, and a re-typed API key. `MIGRATION-signing-key.md` is
that walk-through.

## Twelve rounds of asking for a block, in a chat that had never seen one

**Round 12 came back clean and empty, and the two facts are not connected.** The masking half worked: your
file holds `XP: 15` on rows 15, 19, 27, 47, 49 and 53 — all of them turns from before v1.48.19 — and in
none of the seven replies this round added; replaying rows 1–84 through the request builder this release
ships sends **0** stale window lines and **0** marker residue. What did not come back was the reward. Rows
55 → 85 are sixteen assistant replies and not one carries a proposal: `rpgStatusProposal` is null on every
row, `rpgProposalState` reads `applied` on exactly 13, 47, 49 and 53, `declined` is empty, and no row is
flagged unread. So the ledger is right and frozen — **level 5, 85 XP, next threshold 100, 15 to go** —
and nothing you do in the story can move it.

**The cause is the app's own tidiness.** A block is read out of a reply and then taken out of it before the
reply is stored, which is what keeps raw JSON off your screen. The consequence is that the model is ordered
to write a shape that **this chat has never once shown it**: not one of your 85 rows contains `<rpg_update>`.
The only fossils are rows 15, 19 and 27 — bare JSON, written before v1.48.14 started stripping — and they
slide out of the 40-row window at reply 69, after which the ask competes with forty rows of prose in which
nothing ever ends this way. **Said precisely, because the neat version of this story is wrong:** replies
51, 53, 55, 57, 59, 61, 63, 65 and 67 each still had those fossils on screen and proposed nothing, so an
example in the history is not *sufficient* — untagged JSON in the middle of a paragraph is a poor teacher of
a tagged block. What is no longer arguable is that from 69 on there was nothing to learn from at all, and
every sentence we have added since has been competing with that.

**So the request now ends with one worked example.** Both shapes, after the transcript, before the app's
last word:

> `A scored turn of this conversation ends like this:`
> `<rpg_update>{"reason":"brief reason","changes":[{"field":"xp","op":"add","value":10}]}</rpg_update>`
> `That is the shape, not the size: name the deed in your own words and scale the number to it, never copy`
> `the 10. You will not find an example of it in the history above: a block is taken out of a reply once it`
> `has been read, so an empty transcript is what success looks like here, not proof that the block is`
> `unwanted. If this reply settles something the rules score, close it with that line. If it settled`
> `nothing, write no block.`

Three things are in that paragraph on purpose. The example is *byte-identical* to the block in the app's own
format sentence — both are built from one constant now, and a test fails if they are ever two strings, so a
request cannot show a field spelled two ways. It uses the sheet's placeholder wording (`brief reason`)
rather than inventing plausible prose a model could lift as content. And it says out loud why the transcript
is empty, because bare absence is read as *nobody here does this*, which is the opposite of the instruction.

**And a copied example is not an award.** A reply whose `reason` is still the literal `brief reason` has
filled in nothing, so it is dropped — same judgement v1.48.20 made about a stale figure: an echo of text the
app supplied is never content. The comparison is exact after folding case and whitespace, never a substring,
so a real line like *No brief reason to wait* still pays out. With **Status suggestions** switched off, or
tracking off, no example is added: a card that does not want offers does not get one.

**Also fixed, in the tests rather than the app.** Two shipped assertions were written against
`postHistoryPosition`, and the field is `postHistoryPlacement` — so the "tail versus sheet" check was
comparing a sheet with itself, and passed vacuously for every release since the key was invented. The tail
guard in `nowbrief-test.js` was a regex over two adjacent elements; it broke the moment this release put
anything between them, and is now a position check inside the tail array, which survives any future element.

**Measured.** The Node battery is 144 files, 142 run in this sandbox and **0 failed** (the two Playwright
suites need a browser), including a new `tests/rpg-example-test.js`; `tools/mutation-check.py` at
188 entries, 8 of them new for the sentences above, **0 survived**. Verified against this export, not just a
synthetic chat: on rows 1–84 of your file the example lands within the last 640 characters of the request,
as the only `<rpg_update>` the app adds, alongside a clean **Level 5** window.

**What is still yours, and what this release does not promise.** Nothing has paid out since row 53 and this
cannot be verified without your next reply. If row 87 also comes back with no block, the next lever is not a
fifth sentence from us — the ask is now competing with 40 rows of prose and *with* an example, which is as
close to fair as a prompt gets; what is left is the size of that window and your card's own scale. The
instrument is unchanged either way: an export's new rows will show `rpgProposalState` if the app read
something, and `rpgUpdateUnread` if it read a block you never saw.


## The note the app left in the transcript became the next thing the model copied

**Round 11 of the same chat, played on v1.48.19.** The ledger was still correct — 71 rows, level 5, 85 XP,
four applied awards, `stop` everywhere — and the stale `Level: 1 / XP: 15` window was gone: replaying your
file through the shipped build shows **0** stale figures reaching the model on the turns that wrote rows 61,
63, 67 and 71. The fix worked. What it left behind did not.

**Rows 61 and 71 read like this.** *A soft chime sounds in your mind, and a translucent window flickers into
view.* Then, as its own paragraph, in the model's own voice:

> [An earlier reply reproduced the status window here. Those were that turn's numbers, and the total has
> moved since; the PLAYER RPG STATUS block in this request is the one that is true now, so quote that and do
> not write a window from memory.]

That is v1.48.19's explanatory marker, **quoted out of the history and written as prose** — the exact
failure the marker was there to prevent, wearing a different sentence. The model stopped copying the numbers
by copying the note about the numbers. And in both rows, as in the seven fight-ending replies around them
(`{` zero times in every one), no proposal was written at all: the paragraph that had carried the window was
now carrying an explanation instead of a reward.

**So v1.48.20 stops the transcript saying anything at all.** `rpgEchoMask` still takes the ledger's own
lines out of an assistant's earlier replies — and now it leaves **nothing** in their place: no bracketed
sentence, no gap-filler, no prose in the model's voice to fall into. If a paragraph held only recital, the
paragraph goes; if it held prose as well, the prose stays. The marker v1.48.19 left in *your* chat is
recognised as app residue and elided too, so the six rows you already have stop being fed back to the model.
Why the gap exists is said once, where an order belongs rather than in the scene:

> `Your own earlier replies are not a source: a window quoted there is a copy of whatever block that turn was
> given, and it goes stale the moment the player taps. Those lines are removed from the history sent to you,
> so nothing there is yours to repeat — the numbers in this block are the only ones true as of this request.
> Quote these, and quote them in a window only if this reply earned one.`

**And your card can stop asking the model to remember.** Five macros are now expanded from the live ledger
in `post_history_instructions` and in the `progression` directive, on every request: `{{rpg.level}}`,
`{{rpg.xp}}`, `{{rpg.next}}`, `{{rpg.toNext}}` and `{{rpg.rule}}`. A card that reads *"the window shows Level
{{rpg.level}}, XP {{rpg.xp}}, next at {{rpg.next}} total"* cannot be a turn out of date, because the
sentence is rebuilt from the sheet each turn instead of recalled from the transcript. With tracking off there
is no ledger to read and each one resolves to **nothing** — never to a stale figure, never to a brace — which
is what a card's "if the block is absent, write no level line" clause needs to be true. The 600-character cap
on a directive line is still measured on *your* words, so the app's digits can neither push your sentence off
the line nor take the space you meant for prose.

**Measured.** Your round-11 file, replayed through the build this release ships: the four requests above
carry **0** stale figures, **0** marker paragraphs and the live `Level: 5` / `XP: 85` block, and the rows
handed to the builder come back byte-identical — the chat on disk still shows the marker in rows 61 and 71,
because masking is a prompt edit and this app does not rewrite what a character already said. 143 suites
green; `tools/mutation-check.py` at 180 entries (8 new, one for each load-bearing sentence above) with 0
survived.

**What is still yours.** Nothing has paid out since row 53, and nothing will until a reply puts a proposal
in — the app reads it from anywhere in the reply and asks you to tap, and it will never write the number
itself. If row 73 also comes back with no payload, that is the next thing to fix, and the honest instrument
for it is your card's own scale, not another sentence from us.

## A level the app had already moved was being read back off the story

**Your play decided this one too.** Round 10 of the same chat (`uploads/CARD-FIXES-rpg-ledger.md` §22)
is the first where the ledger itself behaved: four replies proposed XP, you tapped yes four times, and the
sheet went **0 → 85 XP, level 5**. The complaint moved somewhere else. Three of the later replies each
opened with *"a translucent window flickers into view"* and printed, inside the prose:

> PLAYER RPG STATUS — APP-MANAGED LEDGER · Level: 1 · XP: 15 · Level 1 needs 20 XP to advance … so 5 to go

**Identical in all three**, and identical to the block the app had injected on the turn *before* the first
of them. The sheet held 45 XP at the second and 65 at the third. So the model was not failing to update the
level — it was **copying the window out of its own earlier reply**, which is the most convincing example it
is given: a line it wrote itself, in the transcript, saying exactly what the card asks it to say.

**And the app was handing it a second, worse authority.** The chat's memory had kept the sentence
*"Blu is Level 1 with 15 XP, 5 XP needed to reach Level 2"* from message 43 and re-asserted it as an
established fact on every turn after, because a durable-looking line about a number is exactly what a
memory job is asked to keep.

**What changed, in four places.**

1. **The copy is taken out of what the model reads.** An assistant reply whose text recites the ledger's own
   lines — the header, `Level:`, `XP:`, the threshold arithmetic, `Attributes:` and friends — has those
   **lines** masked in the outbound prompt, and the mask says why: the block in this request is the one
   that is true now. The masking is line-by-line on purpose: a proposal `{"reason":…,"changes":[…]}` standing
   in the same block is *evidence, not recital*, and stays. Nothing is rewritten on disk — **Chat → ⋮ →
   Export transcript → For publishing (.md)** still shows the window as the model wrote it, because that is
   the record of what happened, not the input to what happens next.
2. **The block says it outranks the transcript.** One clause added where the curve is stated: *"a status
   window that appears in an earlier reply is a copy of an older block, and copies go stale"*.
3. **The one fact the block cannot know is now in it.** An approval lands on a reply *after* that reply was
   written, so the model never sees the number it just earned. When that happens, the block now adds:
   *"SINCE YOUR LAST REPLY that total moved 65 to 85 XP, and the level the curve gives it is 5, not 4."*
   Arithmetic only — the amount and the reason are already in the approval line above it, and a yes is still
   not permission to promise the next one.
4. **The memory job may not freeze a number.** On a chat with tracking on, the summariser is told to write no
   fact stating a level, an XP figure or a threshold, and to retire an old one through `"changed"` instead of
   restating it; and while tracking is on, a fact that recites those numbers is not offered to the model as
   canon. It is **not deleted** — the memory panel still shows what the model was told and when, and the same
   facts are handed back untouched the moment the sheet is switched off.

**Nothing else moved.** The app still never applies a proposal without your tap, still caps one turn at one
level's worth of XP, and typing over the sheet's XP field is still the only way to move it by hand.
`finishReason` was checked again on this export and is `stop` on every reply; nothing was truncated.

**Measured, not asserted.** Replaying your round-10 export through both request builders: **0** stale
`XP: 15` copies reach the model (6 windows masked), the live block arrives with `Level: 5` and `XP: 85`, and
the stale memory fact is gone while the ledger is on and back the moment it is off. Nine new assertions in
`tests/rpg-status-test.js`, ten new mutants in `tools/mutation-check.py` (172 entries), and
`tests/generic-check.js` is green again — a v1.48.14 code comment had quoted a payload copied from a card on
disk, which is the one thing that check exists to catch.

## A reward no longer has to survive to the end of the reply

**Your play decided this one, not a bug report.** v1.48.17 taught the app to read a progress proposal
from anywhere in a reply. Then you played five more turns of the same chat — baiting a serpent out of a
flooded ravine, taking its eye, finishing it in the water — and **nothing came up**. Not because the
reader missed it: those five replies contain the character `{` **zero times**, in all of them. The model
wrote no proposal at all, so there was nothing for any reader to find.

**What the app was asking for, and how that reads.** The line the model is given has said, since
v1.48.14: *when the scene settles something the rules score, **end the reply with** one machine-readable
proposal.* Taken literally — which is how a model takes things — that makes the award contingent on
reaching the last line of a reply. A reply that keeps narrating after the kill ("the serpent goes slack,
the gate's pull sharpens, you turn back toward the exit") never reaches a line where the sentence is
obeyed. v1.48.18 asks for the paragraph instead of the position: **put one machine-readable proposal in
that same reply, as its own paragraph, set down right after the moment it settles or at the end — either
is read.** The reader has accepted both shapes since v1.48.17; the ask was the last thing still pushing
the number to the back of a reply that runs out first.

**Nothing else moved.** No rule about *what* may be proposed, no cap, no auto-apply: a proposal is still
only a card, and the ledger still changes on your tap and never before it. The card is still where the
reward scale belongs, and `CARDS.md` now says so in the same words (the "when, not where" line).

**If your ledger is behind your story**, this release does not quietly fix it, and that is deliberate:
re-reading stored replies makes them visible in the export, not payable — one chat's own recap claimed
65 XP earned while its ledger held 15, and re-offering every missed row there would have paid 80,
because the model asked twice for the same three orcs. Move the number yourself in the status sheet's XP
field, or add the card line and let the next fight settle it properly.

## A score the model wrote in the middle of a reply is a proposal now, not scenery

**Three of your rounds of play turned on one line of the app's own reading.** The block a model writes
for the ledger is supposed to arrive as `<rpg_update>{…}</rpg_update>` at the end of its reply. Your
chats showed a second habit: the model puts the JSON in a paragraph of its own **and then keeps telling
the story underneath it**. v1.48.14 learned to read that object without its tags, but only when it was
the last thing in the reply — so a `+15 XP`, a `+20 XP` and a `+30 XP` were each read as *"the model
proposed nothing"*, your export foot said one change had ever been logged, and the numbers stayed
buried in prose where you had no way to tap them.

From this version the object is read wherever it stands alone: a paragraph of nothing but the payload,
or a fenced `json` block, anywhere in the reply. What the app does with it is the same as before — it
cuts the JSON out of the story, hides it from the transcript, and puts a card in front of **you** to
approve or refuse. Your tap is still the only thing that moves the ledger; a proposal the app reads is a
proposal you have not answered yet, nothing more.

**What is deliberately not read:** a payload inside a sentence. `He said {hello} and left.` and
`{"reason":…} and then the model kept talking` are prose, and they stay prose, whole and untouched.
The same is true of anything the field rules already refused — a change to `level` on a curve, an
unknown field: that is reported in the foot as a block the app could not build, and the text is never
deleted on a guess.

**Your foot line says which shape it saw.** Where the ledger block used to report *1 reply ends with the
ledger payload and no `<rpg_update>` around it*, it now reads *carries the ledger payload in a paragraph
of its own*, and names both releases: at the end of a reply since v1.48.14, anywhere in one since
v1.48.17. A reply written by an older build keeps its number in the prose — the app does not rewrite a
stored message to move XP — and the XP field in **Chat → ⚙ → RPG status** is still where you put it in
yourself.

**And the model is told the truth about it.** The instruction the app appends used to say that JSON
written without its tags *is not a proposal*. For three rounds that has been false, and a model that
believed it had no reason to try again after a scene ended; the line now says the tags are what carry
the block out of your sight, and that a bare payload is read when it stands in a paragraph of its own.
Nothing about the cap, the curve or your level changed, and no card needs re-typing.

## The model is now told which proposals you approved, not only which ones you refused

**Your ledger has two answers and the model could only ever see one of them.** When you *dismiss* a
proposal, the next request carries it as `REFUSED BY THE PLAYER, do not offer again in this chat: …`,
which is why a card that keeps asking for the same +30 XP is a card that was not listening. When you
*apply* one, the model was told nothing at all: the `<rpg_update>` block is stripped out of the reply
before the reply is stored, so your tap left no trace in the only text it reads. A chat where you had
accepted every proposal so far looked to the model exactly like a chat where accepting never happens.

From this version the request carries both halves of your answer. What the model now reads, beside the
refusals, is one line built from your own log:

```
APPROVED BY THE PLAYER in this chat: one of your proposals was accepted — the most recent was +15 XP “Cleared three green orcs at the quarry gate” · turn 13. A yes here is not a promise about the next one: score this event on the scale the stated rules give it, and never copy a past amount.
```

The count, the total and the wording of the latest one come off your own log, so a chat you exported and
restored tells it the same way as one you never left — and a proposal you approved that changed a skill
rather than XP is named as that, instead of looking like nothing happened. What it does not do: an
approval stays an answer to one question, never a scale, which is why the sentence says so out loud;
and it says nothing about your level or your cap, which stay computed and yours. Nothing to set, nothing
to re-type on a card, and no progress is moved.

## Your export can now tell a cut-off reply from a refusal, and a backup keeps what the ledger saw

**A silent chat has two causes that look identical in the text, and only one of them is your card.** A
reply that stopped because the reply budget ran out ends mid-sentence with nothing after it — and the
foot of the export read that as *"the model never proposed anything"*. From this version
*Chat → ⋮ → Export transcript → For publishing (.md)* says which of the two it was: when a reply
carries the app's record of stopping at the limit, the file prints how many did and points at
**max reply tokens** instead of at your card, and it holds back the sentence blaming the card. A chat where
the model genuinely asked for nothing still says so plainly. Five rounds of these exports were spent on
exactly this difference, and the file had been guessing.

**The `.json` backup is a full account of the chat now, not just its prose.** *Backup (.json) — for
Horde Studio* used to write three facts out: whether a proposal on a reply was applied or
dismissed,
whether a reply ended with a progress block the app could not read, and why the model stopped. That is
why a chat restored from a file read as a chat where nothing was ever offered, and why nobody could
tell you whether a silent run was a token limit or a model that declined to score the fight. All three
travel now, and the importer restores them without letting a hand-edited file move a number — a
restored proposal is a record of what happened, not something you can apply a second time.

**Nothing about progression changed, and no card needs re-typing.** The block the model writes, the cap
on it and the level the app derives are exactly as they shipped in v1.48.14; this is about what the
files can prove afterwards.

## A proposal written without its tags is a proposal now, and the ask says more

**The block the model is asked to write is `<rpg_update>{"reason":…,"changes":[…]}</rpg_update>`,
and two chats played on v1.48.13 showed what happens when only half of that arrives.** One of them
ended its last reply with exactly the right object —

`{"reason":"Slaying three green orcs in the D-rank gate","changes":[{"field":"xp","op":"add","value":15}]}`

— written with no `<rpg_update>` around it, because the model finished the sentence and dropped the
wrapper. Nothing could find it. The ledger stayed at `0 XP` while the number sat at the bottom of a
fight scene as raw JSON, which is the one thing your card was written to keep out of the prose.

**A reply that ends on that object is read now.** The approval card appears the same as it always
did, and **Apply** logs the XP the same way, under the same cap. Story text that merely contains a
brace is left alone: the tail has to parse as the block's JSON, carry only fields the ledger
accepts, and be the last thing in the reply. Nothing about your card needs re-typing.

**The instruction the model reads was rewritten around the two ways this failed.** It used to open
with *when a concrete event clearly warrants a status change* and close with *omit the tag entirely
when there is no well-supported change* — a permission to stay silent as the last thing read, after
a condition every model was left to interpret. It now names the scoreable turns (an opponent
killed, wounded, captured or routing you; a gate, dungeon, raid or quest cleared, lost or
abandoned; an item, skill, attribute or ally gained or lost; a threshold your rules name), states
that the tags are the block and bare JSON is not, keeps every limit it had, and ends on why
speaking is the cheaper mistake: a wrong proposal costs you one tap to refuse, a turn left
unproposed is a turn no later reply can re-score.

**The export accuses the right party.** *Chat → ⋮ → Export transcript → For publishing (.md)*
printed *"No reply here ever offered a change: the model never proposed anything"* about the chat
above, and that sentence was false — the model proposed and the app was searching for a tag. A
reply that ends in a payload the app could not read is now counted and named as that, the note
appears under the reply that did it, and a chat where the model genuinely never asked still says
so. The five cases a flat ledger can be are in `CARDS.md`.

## If your card talks about the progress block, the model can now read that sentence

**A card could write about the ledger all it liked; the app deleted the important word.** When a character
card explains how it wants progression handled, it has to name the block — *"end that reply with the
`<rpg_update>` block"* is the sentence every card guide tells authors to write, and it is the sentence in the
Solo Leveling card that has been under repair for three rounds. Before this version the app stripped that
name out on its way to the model, and the card's instruction arrived as *"the* ` `*block is the only way any of
it reaches the ledger"* — the gap is the point: that is where the tag's name used to be. Example dialogues were hit the same way: a card
that *demonstrated* a finished reply ending in the block had the wrapper deleted from the demonstration,
leaving a piece of JSON the model had no reason to copy.

**This is not your card failing to persuade the model. It was the app quieting your card.** Nothing needs
re-typing. The fix keeps the name of exactly two things the app itself reads back out of a reply — the
progress block and the state block — in every part of a card: the description, the scenario, the always-remember
note, and the examples. Everything else is cleaned the way it always was, so a card pasted off a web page
still arrives as plain prose and never as markup; a name that only *almost* matches, like
`<rpg_updates>`, is still deleted, so spell it exactly as the guide writes it.

**What to do, if you were in the middle of testing this.** Update, then start a fresh chat with the same
card and play two or three turns that clearly earn something. Chats you already played keep their old
wording in the export — the recording happens while a reply is made, and the old prompts are gone. On the
exported file, the foot of it now answers the question the last three rounds could not: whether nothing was
offered, or something was offered and could not be read.

**Thirty-second check.** Open a card you wrote, put one sentence about the progress block in its
always-remember note, and look at that chat in **⋮ → Prompt & context inspector**: the sentence should still
name the block. It used to arrive with the name cut out.

**Nothing to install.** v1.48.12 is signed with the same key as v1.42.0 through v1.48.11, and it changes one
sentence you read in an exported chat, so **Settings → App updates → Check for update** brings it (the app
also applies it by itself on the next start). The APK is attached for a phone that has never had Horde Studio
on it.

The one-time exception is still behind you unless it is not: a phone on **v1.41.1 or older** has
no update path across the signing-key rotation done in v1.42.0, and needs **Settings → Data →
Backup**, uninstall, install, **Restore**, and a re-typed API key. `MIGRATION-signing-key.md` is
that walk-through.

## An export can now tell you the difference between a card that never asks and a reply the app could not read

**The RPG ledger has been blaming your card for something that may not be its fault.** When nothing was
approved, the foot of the exported file said, in effect: *no reply ever offered a change — the model never
proposed anything, the card has to be shown the block*. That is right when the model stayed silent. It is
wrong when the model **did** end a reply with its proposal block and the app could not read it: a quote out
of place, a stray comma, or a reply cut off by the token limit in the middle of the block. The app deletes
the block either way, so in the saved chat those two look identical, and the file could not tell them apart.

**Now it can.** A reply that carried a block the app could not parse keeps that fact on the row, and the
export says so: the ledger line reads
`1 reply ended with an <rpg_update> block the app could not read`, and the reply itself carries a note
beside it. When that line appears, the *the model never proposed
anything* sentence does not, because it would not be true. So the sentence you get now points at the right
thing to fix — *your card is silent* means the card has to be rewritten; *the block could not be read*
means raise your reply budget or pick a different model, and leave the card alone.

**Chats you played before this update keep the old wording.** The mark is written while a reply is being
made, so an export of an older chat can only report what was recorded then. If you are in the middle of
testing a card fix, start the new run after updating — that is the run whose file can actually answer the
question.

**Thirty-second check.** Turn RPG status on, play a turn that clearly earns something, and open the chat's
menu → **Export transcript** → **For publishing (.md)**. If the foot of the file names a block that could
not be read, the answer was the
model's formatting, not the card's rules.

**Nothing to install.** v1.48.11 is signed with the same key as v1.42.0 through v1.48.10, and it changes
nothing you can see, so **Settings → App updates → Check for update** brings it (the app also applies it by
itself on the next start). The APK is attached for a phone that has never had Horde Studio on it.

The one-time exception is still behind you unless it is not: a phone on **v1.41.1 or older** has
no update path across the signing-key rotation done in v1.42.0, and needs **Settings → Data →
Backup**, uninstall, install, **Restore**, and a re-typed API key. `MIGRATION-signing-key.md` is
that walk-through.

## A card cannot set your level curve, and the rules for card authors now say it out loud

**If a card you imported carries a progression setting of its own, that setting does nothing.** Some cards
ship with a small private block inside them holding a level curve, and this app has never read it. The curve,
the per-turn cap and the level come from exactly one place: **the RPG status sheet on the chat**, the one you
open from the chat's menu. Everything a card can contribute about progression is *meaning* — what a rank is
worth in that world, what earns one — not numbers the app would obey.

That was already the rule, in a sentence of prose that never named the misleading block. Now it does: the
author-facing guide says the key is unread, says where the number actually goes, and tells whoever edits
cards to **leave that field alone** rather than tidy it. That last part is not pedantry. A fixer who
"corrects" an unused field to match a curve they were told to type has just put a second copy of the rules in
the card, and a card holding two sets of numbers is a card that starts contradicting itself — which is how a
level bar ends up frozen at 1, inflated past its cap, or quietly reset.

**What to do about it, in thirty seconds.** Open the chat, menu → **RPG status**, and look at the curve
there. If the card's own notes ask you to type something specific, type that; where the card's hidden field
and the sheet disagree, **the sheet wins**, always. And if a card has been printing its own level line while
the sheet reads 0 XP, that is the card asking to be rewritten, not the app miscounting: the block at the
foot of **menu → Export transcript → For publishing (.md)** now says which of the two it is — nothing
offered, or offered and not
reviewed yet.

**Nothing to install.** v1.48.10 is signed with the same key as v1.42.0 through v1.48.9, and both
changes are in the interface layer, so **Settings → App updates → Check for update** brings it (the app
also applies it by itself on the next start). The APK is attached for a phone that has never had
Horde Studio on it.

The one-time exception is still behind you unless it is not: a phone on **v1.41.1 or older** has
no update path across the signing-key rotation done in v1.42.0, and needs **Settings → Data →
Backup**, uninstall, install, **Restore**, and a re-typed API key. `MIGRATION-signing-key.md` is
that walk-through.

## An export now says when it was made, and a flat ledger now says why

**The header line was lying by about a year.** Every exported chat opens with an *Exported* stamp, and
that stamp was reading the chat's own creation time rather than the clock. Two exports of one chat,
taken a day apart, printed the same minute — so the pair of files you keep in order to compare a fix
could not be told apart, and nothing in the file said when the chat had begun. The stamp is now the
moment the file was written, and the chat's own start is named beside it, clearly labelled:

```
_Exported 28/11/2026, 21:04:11 · 27 messages · Started 07/01/2026, 09:30:00_
```

Both stamps are printed in your phone's own date format, because both come from the same clock
the rest of the app uses. What changed is which moment each one names.

A chat whose start was never recorded leaves the second part out instead of inventing one. Both
formats carry the same words — the plain-text export writes them without the underscores, and that
line has finally acquired the *Exported* label it never had.

**A level bar that never moved used to look like a bar you never approved.** RPG tracking now counts the
proposals a chat received, not only the ones you acted on, and the **RPG ledger** block at the foot of
the export says which of the two you are looking at:

- *0 approved changes · No reply here ever offered a change* — the model never asked, so there was
  nothing to approve and the ledger could not move. That is a card problem, not a forgotten tap.
- *0 approved changes · 1 proposal still waiting to be reviewed* — the card asked; the tap is what is
  missing. Open the chat and the review card is sitting on that reply.
- *Status suggestions are switched off for this chat* — no review card could have appeared at all, so
  turn that switch on in the chat's RPG status sheet before blaming the card.

If a card only ever prints its own `[Level: 2] [Exp: 40/60]` line and never offers a change, the
export now says so in one sentence, right beside the count of those lines — the whole diagnosis, in the
file, ready to paste at whoever maintains the card.

**How to check it in thirty seconds.** Open a chat with RPG status on, export it to Markdown, and read
the second line of the file plus the block after the last reply. Export it again a minute later: the
*Exported* time moves and the *Started* time does not. Then count the replies — the number after the
first dot is what the file really holds.

**Nothing to install.** v1.48.9 is signed with the same key as v1.42.0 through v1.48.8 and every
change is in the interface layer, so **Settings → App updates → Check for update** brings it (the
app also applies it by itself on the next start). The APK is attached for a phone that has never
had Horde Studio on it.

The one-time exception is still behind you unless it is not: a phone on **v1.41.1 or older** has
no update path across the signing-key rotation done in v1.42.0, and needs **Settings → Data →
Backup**, uninstall, install, **Restore**, and a re-typed API key. `MIGRATION-signing-key.md` is
that walk-through.

## Your exported chat now shows the level ledger, not just the story

**What this fixes is a question the app could not answer about itself.** You can run forty turns of a
card with RPG status on, export the chat, and read back nothing but prose. One player did exactly
that: the card had been printing its own `[Level: 2] [Exp: 40/60]` lines all the way through — a
counter that froze for eight turns, ran to `280/40` without ever levelling, then quietly restarted —
while the app's own ledger, the real one, said 0 XP because nothing had ever been approved. The
export could not tell those two apart, because the level line lives in the story and the ledger lives
somewhere the exporter never looked.

**Now the transcript says what was recorded.** At the foot of the exported file (Markdown *or* plain
text, wherever you export to) there is a **RPG ledger** block: the curve that chat was running on,
exactly as you typed it, the level, the total, what is left to the next one, your cap per turn, and
the four counts that matter — how many changes you approved, how many proposals are still waiting for
you, how many you dismissed, how many moved no XP at all.

**And each reply says what happened to it.** A reply whose approval earned XP carries a line under it:
the amount, what the story said it was for, who granted it, and the total and level the log adds up to
at that point. A reply holding a proposal you never reviewed says so, and names what it was offering —
which is usually the answer to *why is my bar not moving*. An approval that changed a skill or an
attribute and no XP says that too, instead of looking like nothing happened.

**Two sentences that settle card trouble on the spot.** If the story text is printing level or XP
lines of its own while the ledger says something different, the export counts them and says plainly
which number is the app's — that is what a card that demands its own status block does, and it used to
be invisible from outside. And if a reply still carries a raw `<rpg_update>` block, the export names
it: the app only reads that tag in a generated reply, so a leftover one came from a greeting, a hand
edit or an import.

**Quiet where it should be.** A chat that never turned RPG status on gets no ledger block at all. If
you switched it off partway, the export says that too, and whether any awards are still sitting on the
replies.
