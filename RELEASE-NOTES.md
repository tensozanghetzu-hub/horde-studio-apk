**Nothing to install.** v1.48.33 is signed with the same key as v1.42.0 through v1.48.32, and it answers a play
where 7 of 27 replies were tapped to dismiss XP for walking. Two sentences change; the veto does not. Take it
through **Settings → App updates → Check for update** (the app also applies it by itself on the next start).

## A refusal says what you refused, and scenery is no longer scoreable

**What was wrong.** Your export, measured: 27 replies, 16 of them carrying a proposal block — 9 you approved,
7 you dismissed. The approved ones were all real (slaying a shaman, decapitating a demon, learning an
enchantment; 220 XP in, 220 XP held, level 12 on a 20-per-level curve, nothing from a travel reply). The
dismissed ones were all the same shape:

> `+30 XP` — "You leave the rail yard and walk into the city streets."
> `+30 XP` — "You cross the rubble-strewn floor, your boots quiet against the stone."
> `+15 XP` — "You pick up three pebbles from the gritty tunnel floor."

**Why it was the app's sentence.** Your card already forbids this — *"a reply that narrates no scoring event
carries no block: travel, waiting, talk and weather earn nothing"* — and it lost, because the app's own ask
lists what counts: *"a gate, dungeon, raid or quest cleared … an item, skill, attribute or ally gained or
lost"*. Walking into a gate area is inside that list; pebbles are an item gained. A card cannot outvote the
system prompt, so the system prompt is what changed:

> …a threshold those rules name — **and SCORED here means the rule states a number for THIS kind of event,
> because an event-shaped moment with no number under it is scenery: crossing a floor, arriving, walking into a
> room, looking, waiting, weather and talk earn nothing however grand the room is** — put one machine-readable
> proposal in that same reply…

**And your taps were being thrown away.** The list of things not to offer again held the amount only —
`+30 XP, +15 XP, +20 XP` — because the label is built from the change, not the deed. So you refused +30 for
walking and the model answered with **+25, twice**: a different number, a licence to try. The record now keeps
the deed beside the amount (`+30 XP for crossing the rubble-strewn floor…`), and the ask says plainly that
re-pricing a refused deed is the same offer.

**A bug older than this round, fixed on the way.** That list folded refusals on the **label alone**, newest
first — so a dismissed traversal and an approved slay that both cost +30 collide, and the newer entry
overwrote the older record. The model could be told *"do not offer +30 XP for the slaying"* about an award you
had accepted. Folding is keyed on amount **and** deed now, by prefix, so identical phrasings still fold into one
line and a chat saved by the old build (which has no reasons at all) behaves exactly as before.

Nothing was added that counts, scores or guesses on your behalf. No row is dropped, capped or re-priced by the
app; the ledger still learns only through proposals you approve. Three prompts, one store change, nine new
assertions across `rpg-status-test.js` and `rpg-progression-test.js`, and four `tools/mutation-check.py` entries
that prove them (each one breaks the source and turns a suite red).

