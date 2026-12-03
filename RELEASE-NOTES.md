**Nothing to install.** v1.48.35 is signed with the same key as v1.42.0 through v1.48.34, and it changes what the
diagnosis can prove rather than what your chat does. Take it through **Settings → App updates → Check for update** (the
app also applies it by itself on the next start).

## The first report from a phone, and the three things it let us fix

**What this release is for.** v1.48.34 put **⋮ → Diagnose this chat** in the running chat. The first file that came back
was written on a handset — `Solo Leveling RPG (ledger-ready)`, `Registration Request Freelance Hunter`, OpenRouter
`nvidia/nemotron-3.5-super-vl:free`, temperature 0.85, reply cap 768 — and it answered the question the last thirteen
rounds could not: **the card is not being crowded out, and nothing was eaten on the way in.**

> · 8 replies · 2 carried a block · 6 did not · **0 unclosed and 0 unreadable**, so no block was cut off by the reply
> cap and none arrived broken
> · every one of the 7 stamped replies finished with `stop`, not `length`, and sent 20,259 to 25,382 request bytes of
> the 128,000 available — **there was room, on every turn, with 80% of it spare.** And in the 60 most recent requests
> the app had logged on this key, every one was 200 OK with a completion between 7 and 391 tokens, against a cap of
> 768: nothing in that chat was ever cut off for length
> · the silent replies are the *longer* ones (median 756 characters against 335), so "it ran out of space" is not what
> happened here; the length axis points the other way
> · `sent == turns` on all 7 rows: nothing was dropped by the history budget or the byte cap, and the ask — rule,
> ceiling, grammar — was in the request from character 11,031 of 26,058

**What it says instead.** Read against the tails, which the file prints: the six silent replies end *mid-motion* —
"the screen flickers, waiting to lock onto a result", "the door to Chamber 9 rattles as someone tests the handle",
"something small and green shifts in the gloom". Nothing settled, so nothing was proposed. The one block that paid for
that fight arrived **a reply after the fighting read as over** — reply 7 ends "No more green shapes move in the gloom"
with nothing in it, and reply 8, 335 characters long, is where the +30 XP appears with the reason "Clearing three
goblins at the edge gate". This model settles an arc once, at its end, rather than in each turn inside it. That is a fact about how a proposal gets
earned, not about how much room there was for one — and it is the first such fact ever measured on the device players
actually use.

**The report itself had three holes, and this release closes them.** They were found by trying to explain one row of
that file, so they are all of the same kind: the report printed something that looked like a finding and was an
artifact.

> **1 · A reply's mode was never recorded.** The app deliberately does not offer a card on a re-roll, a replaced take
> or a continuation (it would be a second prompt for the same words), but the report had no field for that. A reply
> whose block the parser read and no card followed printed `state none`, exactly like a real failure — and the first
> phone report contains one of those, `1,064 characters · block read · 1 line · state none`, which the file cannot
> settle in either direction. Each stamp now carries `mode` (`normal`, `reroll`, `replace`, `continuation`), and every reply
> without a card says why: `spun:continuation`, `swiped`, `unread`, `empty`, or `unoffered` — the last of which is
> the only one that has no innocent explanation. The summary counts them, so a designed exemption can no longer be
> mistaken for the fault it resembles.
> **2 · One field was read that the app never wrote.** `decAt null` in that file is not a missing decision; it is
> `diagnose.js` asking for `decidedAt`, a field no code path in the app has ever set. So both exits from a card —
> Apply and Dismiss — now stamp the moment, and the standing row reads `answered after 40s (median of 1 timed)`. A
> chat from before this build is told the same way it should be: `no tap times in this chat, so how long a card waited
> is not knowable here`, rather than a null dressed up as a number.
> **3 · The header's ask size was not comparable to the rows'.** `askChars 5,440` against the rows' `4,914` looks like
> a measurement error and is neither. The rows are built inside the turn that made each reply; the header rebuilds the
> ask from the transcript as it stands *now*, and the ask quotes numbers counted off the rows it is given — the
> report's own rebuild had 15 turns behind it where reply 3 had 4. So the two lengths describe two different requests,
> and the file already says which row to believe. What was missing was the comparison that means something, and that
> the report now prints: `the ask each stamped reply was sent with: 4,914 characters · one version only` — one version
> across a chat means no reply there ran under a different rule, ceiling or suggestions switch, because all three are
> quoted into that length and the sentence inviting a block is one of them.

**Also, for whoever reads the files.** `tools/ledger-audit.py --diagnose <file.hordiag.md>` no longer demands a chat
export beside it, because a player on a phone usually has only the one file in Downloads. It now opens with **G0, the
report against itself**: the header's ten counts recomputed from the per-reply rows, the block percentage recomputed
from the offsets, the turns-sent column checked against the turns available. On the real phone file all of it agreed,
which is the first time this instrument has been audited on data it did not generate.

**What this release does not do.** It awards nothing, caps nothing and decides nothing: the diagnosis stays
observation-only, and the offer still comes from the model's block and from nowhere else. Card-side wording is not
touched — six rounds showed that a sentence which authorises an action cannot also be the sentence that withholds it,
and nothing in this release pretends otherwise.

**Read it honestly.** `state none` is not a complaint on its own; read the per-reply rows before believing that
column. A row with no numbers is a reply written before this build, not a clean turn. And the ask printed at the
bottom of the file is the one for your *next* turn, which is why the two ask numbers are allowed to differ.
