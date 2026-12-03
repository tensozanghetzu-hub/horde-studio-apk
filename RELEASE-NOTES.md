**Nothing to install.** v1.48.34 is signed with the same key as v1.42.0 through v1.48.33, and it adds one menu row
rather than changing one. Take it through **Settings → App updates → Check for update** (the app also applies it by
itself on the next start).

## A chat can now be diagnosed from inside itself

**What was wrong.** Asking *why a reply didn't produce what you asked for* meant exporting two files, sending them,
and having whoever reads them argue from reply length. That is because a chat export is written from the stored row —
and by the time a row is stored, the thing worth knowing has been taken out of it. Measured on a real export, an
assistant row carries exactly this: `role`, `text`, `createdAt`, `image`, `imageCaption`, `autonomous`,
`continuityProposal`, `finishReason`, `rpgAward`, `rpgProposalState`, `rpgStatusProposal`, `rpgUpdateUnread`. No model.
No provider. No temperature or reply cap. No token counts from the provider. **Not one word of your rule text or of
your card's instructions.** So two runs made under two different cards were indistinguishable in the file, and
"was that reply cut off, or did it simply not answer?" could only be guessed at from its length.

**What exists now.** The running chat's **⋮ → Diagnose this chat** writes one `.hordiag.md` to your Downloads — about
26 KB, no prompt text, no completion text, no API key (the provider counters it keeps are metadata by design, and
this file uses exactly those). It carries:

> · the app build, provider, model, and the caps the chat actually ran under — including its own overrides, so a
> tuned chat is not described by the defaults
> · **your rule text and your card's post-history instructions, verbatim**, with a fingerprint over both: two chats
> share a fingerprint only if the strings match byte for byte, which is what makes a card edit attributable instead
> of a guess about a folder name
> · **per reply: how far into it the block opened**, as a percent — and three verdicts that a stored row cannot
> tell apart: never emitted, emitted and never closed, emitted and unreadable
> · the per-turn context facts, written by the build that made the call: turns sent, turns cut, rows dropped by the
> history budget and the byte cap, card tokens, reply cap, model window, recall spend
> · the provider's own account — status, rate limits, prompt and completion tokens per request — which is the only
> way to see how much room a reply actually had
> · what you did with each proposal: approved for how much, dismissed with which reason, and **which offered lines
> your rules dropped**, plus the tail of every reply so a block that was never stripped is visible as itself

**Why the numbers are written at send time and not read back at export time.** The app's record of the last prompt
assembly is the last *build*, not the last *generation* — and **⋮ → Prompt & context inspector** calls the builder
again for its own preview. Open the inspector after a bad run and the only record of what was sent describes the
preview. So each reply now carries its own facts, stamped the moment it was accepted and before the block is
stripped. Nothing about the inspector changed; it just can no longer be the only copy of anything.

**What it deliberately does not do.** It is detection only. Nothing in it awards, caps, re-prices or drops a line,
and it does not touch the veto: a proposal still becomes a number only because you tapped yes. Earlier rounds in
this project produced a pattern of "make the app notice the missed awards", and this is not that — it notices
nothing, it reports what already happened, to a file you can hand over.

**Read it honestly.** A chat played before this build has no stamps, so its rows show an em dash where the
interesting numbers go. That means *unrecorded*, never *nothing happened*.

82 new assertions in `tests/diagnose-test.js`, and six `tools/mutation-check.py` entries that break the shipped
source to prove them: drop the stamp, unhand the ask builder, read a missing number as zero, call an unreadable
block readable, leave the module out of `index.html` — every one turns a suite red.
