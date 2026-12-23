# Horde Studio — Mobile (Android) · v1.48.58

A phone-native build of the Horde Studio idea: a local-first AI roleplay studio with
characters, persistent chats, story memory, lorebooks and AI-generated images —
rewritten from the ground up for a 6-inch screen and packaged as an installable APK.

## Download

**Releases → [Horde Studio v1.48.58](https://github.com/tensozanghetzu-hub/horde-studio-apk/releases/latest)**
— signed APK for Android 7.0 (API 24) and up. This is the one to use: it shows in the
**Releases** box on the repo's front page, so nobody has to go looking.

> **I called a fix on three data points; the next three went the other way, and the reason was one row outside a
> window.** A 99-row export plus its transcript showed two *new* repeated deeds on the build whose ask forbids
> borrowing one — and reading the prose split them: replies 36/49 are the same encounter paragraph re-emitted
> byte-for-byte thirteen replies apart, so the ledger paid +40 twice for one deed, while 27/50 are a different room and
> a different fight wearing a stale caption. The app's own loop guard compares a reply with the last 12 replies, so the
> verbatim lift sat one row out of sight — and it had already *marked* nothing, because the mark (`repeatBeats`, shown
> in chat as "repeats 2 sentences from earlier") had never been read by the diagnosis file at all. v1.48.41 ships no
> prompt change: the report now counts marked replies, says how many awards landed on them, cross-checks each repeated
> deed against the marks, prints the 12-reply reach and pins it across the three files that use it. Nothing was
> deducted or vetoed — and the control you already have is the dismiss tap, which reaches the model as `REFUSED BY THE
> PLAYER, do not offer again in this chat: +40 XP for <that deed>`.

> **The deed-name fix passed, and the player found the next gap.** Twenty-eight replies later the ledger has three new
> awards and `deedReps` still reports the same four rows from before the fix — `Slaying two ice goblins inside the
> D-rank gate`, `Slaying a large multi-legged creature…`, `Slaying an ice humanoid…` each named their own event, while
> the closed list held the goblins deed and nothing else beside it. That thread is done. What replaced it came from a
> line of play rather than a report: *no prompt has ever offered me the loot itself*. Checked: nine blocks in that
> chat, **nine** proposals of exactly one change, XP in every one. The reason was in our own ask — `Inventory:` prints
> only when the bag is not empty, so an empty bag was invisible; the ask also forbids inventing items; and the single
> worked example shows one change. v1.48.40 says the emptiness out loud, says a block may carry the item beside the XP,
> and starts recording which fields a proposal touched, so "the model never offered it" can finally be told apart from
> "the app dropped it". The per-turn cap was read first: it is arithmetic on XP alone, so the extra line can never cost
> you an award.

> **One sentence, and a question closed for good.** Your 14-reply export on v1.48.38 settled two things at once.
> The clause works where it was aimed: the three turns whose prose settled nothing (`I continue`, an orc rising,
> searching a chamber) came back with **no block at all**, while all five block-bearing rows are turns where something
> fell — the 10-character `I continue` that produced a duplicate +30 on v1.48.35 now produces nothing. What it did not
> change is the *name*: the new instrument caught `4 approved awards carry the same reason, “Clearing three goblins at
> the edge gate” (replies 8, 9, 10, 13)`, and reading the prose as it instructs showed reply 13 was the **red orc
> being looted** — an earned +30 wearing a stale caption. Removing the deed string from the example sentence had left
> it in exactly one place in the ask: the closed list, which is what the model then copied. v1.48.39 says out loud, in
> one sentence, that a name borrowed from that list makes a real award read as a second payment for a finished one —
> and if a later chat still copies it, wording stops here for good: `state` and `sum` are the claim, `reason` is
> flavour. Also settled by your answer: a card deleted with the take that earned it stays silent, no toast, no restore
> (“Option A”) — the question §47 to §49 kept ending on is closed and will not come back.

> **The fix went back through the chat that found it, and an idea of mine died there.** Same chat, exported before
> and after two deliberately tempting turns, both reading `app 1.48.37 · files 03fed1de742d`: the settled-deed clause
> costs **253 characters** of the ask (5,457 → 5,710 for one identical ledger), and `I continue` — the ten characters
> that produced a duplicate +30 under the old ask — produced **no block at all** under the new one. The other turn is
> the one worth knowing: `I loot the rest of the bodies` was priced at +30 with the *previous* award's reason string
> still on it, and the prose said the orcs had fallen, so a new event was wearing a copied label. A check that refused
> a second award for a deed already in the ledger — the fix I wrote, tested and removed last round — would have
> matched those bytes and taken the 30 XP you were owed, and your level 5 with them. It stays out permanently. What
> ships instead is a **count**: `3 approved awards carry the same reason, “Clearing three goblins at the edge
> gate” (replies 8, 9, 10) — … this file cannot tell which: read the prose on those replies`, with the same
> grouping in the machine block, the deed stored on each reply as `whyA` so a deleted card can't hide a repeat, and
> `tools/ledger-audit.py` recomputing it from the rows to say the report agrees. It decides nothing, ever.

> **One deed, paid twice.** The pair of phone reports closed the missing card as a swipe and left one number
> unexplained: `promptChars 10`, the turn `I continue`. The plain transcript that came back with it answers the harder
> question. That turn's story opens a *different* gate where nothing falls, and the award attached to it repeats the
> previous turn's word for word — `+30 XP “Clearing three goblins at the edge gate”` paid on turn 15 and paid again on
> turn 17, `level 4 · 60 into it` under a 40-XP-a-turn cap. Nothing in the ask had ever said the first deed was
> *closed*: the only line holding that exact string quoted it as an example (`the most recent was +30 XP “…”`) and
> then forbade copying **the amount**, which is the one part a re-count does not need. **v1.48.37** names the settled
> deeds instead — three most recent, newest first, folded on the deed so a `+25` for a paid event is the same closed
> event, rows that paid nothing excluded, a bare `+15 XP` treated as naming no event — and stops quoting the deed in
> the amount clause, so the string appears once, in the warning. What it deliberately does not do is veto anything: the
> card still asks and your tap still pays, because sometimes the goblins really do come back and only the prose knows.
> No stored XP is rewritten and no duplicate is refunded.

> **Two exports of one chat, 37 seconds apart, and what they gave back.** The same-chat test came back with an answer
> and two corrections. The answer: the one reply that had a block the parser read, a line standing to be offered, and no
> card, now prints **`no card: swiped`** — the block was emitted, the card was built, and swiping to another take
> deleted the card with the take it belonged to (`app.js:7014-7021`). Nothing was lost by the app; every reply in that
> chat is accounted for by something other than a failure, and `unoffered` — the word that would have meant a bug —
> appears nowhere. The corrections, both in this build: the **fingerprint** moved between the two exports with the card
> untouched, because it covers the ask and the ask quotes your approvals back at the model, so there are now two hashes
> and the card-only one is the number to compare between chats; and a **swiped row** was mixing two texts in one line
> (the numbers from the generated take, the quoted tail from the take you ended on), so it now says
> `take 2 of 2 selected · generated take 1,064 characters, the text now stored 172` and which half belongs to which.
> A row too old to have recorded its mode says `swiped-or-reroll` rather than picking one, because nothing on that row
> can tell them apart. And the first tap-to-tap number this project has ever had: `answered after 6s`.

> **The first report off a real phone, and what it settled.** A player ran **⋮ → Diagnose this chat** on a chat played
> under the ledger-ready Solo Leveling card and uploaded the file. Eight replies, two blocks, six without — and the
> report closed the case: `finish stop` on every stamped turn, 20,259 to 25,382 request bytes of the 128,000 available,
> `sent == turns` throughout, zero unclosed and zero unreadable blocks, and the *silent* replies the longer ones (median
> 756 against 335). So it was never room and never the strip: on those turns the model simply had nothing to propose,
> because each one ends mid-motion, and the XP for that fight arrived one reply after the fighting read as over. What
> the file could not answer was a fair question — one reply had a block the parser read, a line standing to be offered,
> and no card, which is either a bug or the app deliberately not offering twice on a continuation. That ambiguity is
> gone: **every stamp now records the mode it was generated in** (`normal`, `reroll`, `replace`, `continuation`) and
> every reply without a card says why (`spun:*`, `swiped`, `unread`, `empty`, or the one that matters, `unoffered`), in
> prose and in the machine block. Apply and Dismiss now leave a timestamp, so `proposals` can add `answered after 40s
> (median of 1 timed)` and says so plainly on a chat where it cannot. And `tools/ledger-audit.py --diagnose <file>` runs
> on a phone report alone, opening with a section that recomputes the header's counts from its own rows — which agreed
> with the device file on all ten. Still detection only: nothing here awards, caps, re-prices or touches the veto.

> **A chat can now be diagnosed from inside itself.** Ask *why a reply didn't produce the ledger row you asked for*
> and the honest answer used to be: export two files and argue about them from reply length. A `.hordechat.json` is
> written from the stored row, and the stored row is written after the block has been stripped out of the text — so it
> carries no model, no caps, no provider token counts, not one word of your rule text, and nothing about where in the
> reply a block sat. **⋮ → Diagnose this chat** now writes one `.hordiag.md` to Downloads with all of it: the build
> and the settings that ran, **your rule text and your card's instructions verbatim**, with two fingerprints over
> them — one over the ask too, which changes when the ledger changes, and one over the rule and the card alone,
> which is the one that attributes a card edit (from v1.48.36; before it the moving one was doing both jobs, so a
> chat that had simply grown looked like a card that had been edited), and **how far into each reply the block
> opened**, and whether a block was never emitted, emitted and never closed, or emitted and unreadable; the per-turn
> context numbers as the build that made them recorded them, the provider's prompt and completion counts, and which
> offered lines your own rules dropped. It is detection only: nothing in it awards, caps, re-prices or touches the
> veto, because the ledger learns a number only when you tap yes. Everything v1.48.33 brought stands with it — a
> refusal names the deed beside the amount, an event with no number under it is scenery, an award lands on the reply
> that earned it — and a chat played before this build shows em dashes where the stamped numbers go, which means
> *unrecorded*, not *nothing happened*. **v1.48.48 needs no reinstall: ⋮ → App updates → Check for update** — and this one turns the one refusal the last export showed slipping through into a rule the app holds *before* the offer: a deed you already tapped **refuse** on is matched against your declined list by the deed itself (never the amount, so a re-priced re-offer is still caught), and a proposal naming it is dropped at proposal time — never shown, never stored as pending, and the reply still reaches you. It enforces the tap you already gave; the app makes no new decision. Everything v1.48.47 brought stands with it: the model is told, in its own terms, that every kill is scored, that a level-difference rule the story establishes is to be applied and named — with the creature's level anchored to what the story has established, a zone's level range fixing the mobs in it, and a kill with no established level priced by the rank table with that fact named in the row — that a looted item is its own inventory row, and that a refused deed is closed in every form. The app still decides nothing: it instructs, and the tap is still the only thing that moves XP.

> **v1.48.51 closes the one gap the v1.48.48 rule could not hold.** A refusal is only enforced for as long as it stays on the declined list, and that list was capped at five — so in a chat that refuses more than five distinct deeds, the oldest refusal aged off the list, the refusal filter could no longer see it, and the model was no longer told not to offer the deed. A round-56 live export measured exactly that: six dismissals in one chat and the ice-bridge refusal was evicted at the old bound. The bound is now 50, named as `RPG_DECLINED_CAP` and exported so the tests assert against the real number — still bounded, so the ledger cannot accrete prose forever, but no chat refuses fifty distinct deeds, so a refusal now holds for the chat it happened in. **v1.48.51 needs no reinstall: ⋮ → App updates → Check for update.**

> **v1.48.52 imports several card files in one picker.** The Cast menu gains **Import multiple card files**: pick as many `.json`/`.png` cards as you like in a single file selection, and the app queues them — each one gets the exact per-card **Import** prompt you already know (persona preview, lorebook/intro notes, Cancel/Import), one after another, so you accept them one by one instead of running import per file. The batch labels each prompt with its place in the run (card 2 of 4), navigates once at the end, and reports the count. Cancel on a card stops the batch and says how many files were left, writing nothing; a file that can't be read fails the run without touching the files after it; and a picked file that itself holds several cards keeps the existing bulk import, with the queue continuing. **v1.48.52 needs no reinstall: ⋮ → App updates → Check for update.**

> **v1.48.53 fixes the multi-select in "Import multiple card files."** The batch import shipped in v1.48.52 worked in the logic but the Android WebView file picker ignored `multiple` when the input was created and clicked without being part of the page — the picker came back a single file no matter what. The picker input is now attached to the document before it is clicked and carries `multiple` as a content attribute as well as the property, which is what the system picker honors; the input is removed again once a selection lands. Verified by a test that drives the real picker against a stub DOM and pins both properties. **v1.48.53 needs no reinstall: ⋮ → App updates → Check for update.**

> **v1.48.56 makes the picker window see every card.** The window never filtered by format — it lists every file in a folder — but two things could still hide your cards: the storage access it needs not being granted (an empty window), and cards kept on a memory card, which the first version could not reach. The window now **opens on the drives** — Internal storage *and* the SD card — and **asks for storage access when it opens**. If the phone says no, the window says so itself and offers **Grant storage access** (which re-lists the moment it lands) and **Open system settings**, instead of an empty list that looks like there are no cards. **v1.48.56 needs no reinstall: ⋮ → App updates → Check for update.**

> **v1.48.55 gives "Import multiple card files" its own picker window, exactly as asked.** The system file dialog on some Android WebView builds ignores `multiple` outright, so no version of the platform picker could hand back several files at once. **"Import multiple card files" now opens a window of the app's own:** a checkable list over the phone's internal storage — folders first, a breadcrumb to move through the folders, a check ✅ on every file you want, **Select all** to check the visible files in one tap — and an **Import** button that hands every checked file to the familiar per-card accept prompt, one by one, in the order checked. Nothing else changed: cancel stops the batch with a report, a file that itself holds several cards keeps the bulk import, and the summary counts cards and files. (An APK whose native bridge predates the window falls back to the system picker inside one action, with the add-more pause.) **v1.48.55 needs no reinstall: ⋮ → App updates → Check for update.**

> **v1.48.54 made the batch import work no matter what the phone's picker does** with an add-more pause inside one action — superseded by the v1.48.55 picker window, which makes the multi-select explicit instead. **v1.48.54 needs no reinstall: ⋮ → App updates → Check for update.**

**v1.48.47 is a small correctness round found by tooling, not by a report:** a linter sweep of the shipped code found a duplicated `rpgStatusProposal` key in the chat-import path — the first assignment was silently shadowed by the second, so it was dead weight and a trap (an edit to it would never reach the restored rows). The shadowed line is gone; the surviving definition already carried the same clamp plus the applied/dismissed state fallback, so behavior is unchanged and the battery is green.

Tap this on your phone and it downloads without any further clicking:

```
https://github.com/tensozanghetzu-hub/horde-studio-apk/releases/latest/download/HordeStudio-latest.apk
```

That URL never changes — it follows whatever release is newest. (The same file is
attached again under its own version, `HordeStudio-v<version>.apk`, so after downloading
you can still tell which release you are holding.)

Only the newest release keeps an APK attached. Older releases stay in the list with
their tag and notes — that is the version history — but their files are pruned
automatically by the release workflow. Nothing reads them: the app updates from the
`docs/` channel, never from a release asset. If you ever need an older build, it can
be rebuilt from its tag — but note that since v1.42.0 the signing key is no longer in
the repo, so a rebuild is unsigned-by-your-identity unless you first restore the key
from `keystore-backup/`, and a build signed with the *burned* key is what an old
install needs to accept it. `apk-build/signing-identity.txt` is the record of which
key is which.

The app's own updater does **not** use releases. It reads the channel in `docs/`,
which is what GitHub Pages serves, because that is how it can check for updates
quietly. Releases are for people; `docs/` is for the app.

Then tap the download and install. If you have v1.42.0 or newer, this build uses
the same signing key, so installing over it keeps your characters and chats. The
key was rotated at v1.42.0 (2026-11-22). An install older than v1.42.0 cannot be
updated in place: save a backup, uninstall it, install this build, then restore
the backup (see `MIGRATION-signing-key.md`).

**What you got**

| Path | What it is |
|---|---|
| `docs/HordeStudio-latest.apk` | The signed Android app. Android 7.0 (API 24) and up. |
| `horde-studio-mobile/` | The full web/PWA source that the APK wraps (also hostable anywhere). |
| `apk-build/` | Android wrapper source + `build.sh` / `setup-sdk.sh` to rebuild the APK. |
| Live preview | [The same app running as a website](https://tensozanghetzu-hub.github.io/horde-studio-apk/) — try it in your browser before installing. |

---

## Install on your phone

1. Download the APK — from [`docs/HordeStudio-latest.apk`](https://github.com/tensozanghetzu-hub/horde-studio-apk/blob/main/docs/HordeStudio-latest.apk) in this repo,
   or open `https://tensozanghetzu-hub.github.io/horde-studio-apk/HordeStudio-latest.apk` on your phone.
2. Open it. Android will say **“Install unknown apps” / “Allow from this source”** —
   grant it for the app you downloaded with (Chrome / Files).
3. Tap **Install**. Play Protect may warn that the app is unverified — that’s expected
   for any self-signed APK that isn’t on the Play Store. Choose **Install anyway**.
4. Open **Horde Studio** from your home screen.
5. If you already have v1.42.0 or newer, install this over the top — same signing
   key, higher version, your characters and chats survive. If your install is older
   than v1.42.0, the signing key changed at that release, so Android will refuse the
   update. Save a backup, uninstall the old app, install this build, then restore
   the backup (see `MIGRATION-signing-key.md`).

No account, no signup, no data leaves your phone except the model calls you configure.

<details>
<summary>Installing from a computer instead (adb)</summary>

```bash
adb install -r HordeStudio-latest.apk
```
</details>

---

## First run: pick a brain

Open **Settings → Connection → Provider**:

| Provider | Cost | Notes |
|---|---|---|
| **AI Horde** | Free, no key | Crowdsourced volunteer GPUs. Works out of the box. Queue-based — see below. |
| **OpenRouter** | Paid, one key | Hundreds of models, fastest and best quality. Recommended. |
| **OpenAI / Together / NVIDIA NIM / NanoGPT** | Paid | Their own keys. |
| **Ollama / LM Studio / KoboldCpp** | Free, local | Point at your PC’s LAN IP (`http://192.168.1.50:11434/v1`). Phone must be on the same Wi-Fi; cleartext is enabled for this. |
| **Custom** | Any OpenAI-compatible endpoint | For self-hosted servers not in the list above. |

Then **Model → tap → choose**, hit **Test connection**, and go build a character.

With **AI Horde** as the provider, the text model sheet offers two special
entries: **Any available (fastest)** (no filter — whichever worker is free)
and **Any available (uncensored)** (same, but only uncensored models — see
the v1.7.0 notes below).

---

## If the Horde is slow (read this before assuming it's broken)

The AI Horde is **a queue, not an API**. You are sharing volunteer GPUs with everyone
else on the internet, and cluster load swings a lot — measured during development:
69 text workers / 44 jobs queued one minute, 341 image workers / 361 jobs the next.
A job that takes 8 seconds at 5am can take 3 minutes at 8pm.

v1.1.0 makes that visible and survivable:

- **Live status bar** — “Queued on the Horde · position 5 (42s · ~30s left)” ticks every
  second while you wait. You always know it's alive.
- **Cancel** — a button in that bar, plus the stop button, actually aborts the job
  (it aborts the network call and stops polling immediately).
- **Nothing waits forever** — every request has a 30–40 s response ceiling, so a stalled
  connection reports “network stall / retrying” instead of sitting silent.
- **Give up after** — Settings → AI Horde → 2–20 minutes (default 10). On timeout you get
  “Still queued after N minutes” with advice, not a dead spinner.
- **Rate limits** — the Horde allows ~2 submits and ~10 status calls per window.
  Hit one and the app pauses and retries automatically instead of erroring out.
- **Offline models are refused** — the model picker shows “N workers · ETA Xs · N jobs
  queued”, and if you pick one with zero workers the app tells you instead of queuing forever.

**To make Horde fast:**
- Set both the text and image model to **“Any available (fastest)”** — no model filter means
  whichever worker is free grabs your job. This is the single biggest speed win.
- Use **512–640 px** images at **16–20 steps** (kudos cost and queue time both scale up fast).
- Add a free API key from **aihorde.net** — it jumps the queue. Test connection shows
  your kudos balance and how many workers are online right now.

---

## Virtual humans

A character answers when you poke it. A **virtual human** has somewhere else to be.
Turn any character into one (Cast → tap the card → **Make a virtual human**, or open the
**Now** tab) and they get:

- **A clock and a routine** — you write what they're doing and when ("07:00 waking up,
  coffee, opening the shutters", "18:00 lighting the lamp at dusk"). That drives their
  status ("Asleep · back around 07:00"), what they talk about, and what they send photos of.
- **Hours where they simply don't answer.** Message them at 2am and you get
  *“Sera is asleep — she will answer around 07:00”*. The message waits; the reply lands
  when they wake, and they react to the delay in character. Even awake, they take a
  beat to answer — 15 s to a few minutes, longer if the relationship is cold.
- **A mood and a relationship that move on their own.** Mood drifts back toward neutral
  (~2% per hour, so a night apart doesn't wipe it), tension cools, warmth grows when you
  talk and cools during long silences. Prompted exchanges nudge it further. Watch it on
  the **Now** tab as three meters; drag the sliders in their settings to steer it.
- **They message you first.** Set how often — Never / Rarely (~20h) / Sometimes (~6h) /
  Often (~2h). When enough real time has passed and they're awake, they send a short
  unprompted line… or, about one time in five, a photo of what they're doing.
- **A chronicle** of the day's beats, so they remember they were on shift all night.
- **Forked timelines.** Chat menu → **Fork an alternate timeline** copies the whole
  conversation into a branch, so you can take the story somewhere else and keep the
  original intact.

**How the clock works on a phone:** Android gives a WebView no reliable background
timers, so instead of pretending to run while closed, the engine does **catch-up** —
whenever you open the app (and every minute while it's in front of you) it advances every
human by however much real time actually passed, delivers any reply that came due, and
lets someone reach out if they've been waiting long enough. Close the app for six hours,
come back, and there may be a message waiting.

**The honest limitation:** because of that, there are no true push notifications
(you won't get a system notification while the app is closed — that would need a native
background service). Everything lands when you open the app. The **Nudge** button on the
Now tab makes someone speak immediately if you don't want to wait.

## Virtual Humans 2.0

Ported from Horde Studio 18. Everything is simulated on the phone by catch-up: when you
open the app it advances each life by the real time that passed. Nothing simulates while
the app is closed.

**Places and journeys.** Give a life its places — home, work, the harbour café — and
they move between them. A journey takes 10–45 minutes, they're "on the way to X" the
whole time, and that's why they took so long to answer. They head out on their own, and
they leave early enough to make an appointment in their diary.

**Needs.** Energy, hunger, company and comfort drift with the time of day: energy drains
while they're awake and returns while they sleep, hunger builds and drops at mealtimes,
company builds while you're not talking and drops when you are. Low energy slows their
replies and sours their mood. All four are visible as meters.

**Other people.** A supporting cast — colleagues, neighbours, family — each with a
relation and a closeness. They show up in the prompt, so the character has something to
talk about besides you.

**A diary.** Recurring commitments ("shift at the harbour, 08:00"), optional day of the
week and place. They travel to these, and what's coming up is in their context.

**One life, distinct relationships.** Switch your persona and you get a different
relationship history with the same person — affinity, trust, tension and exchange count
are stored per persona. Her memories of you aren't her memories of someone else.

**The Life screen.** Replaces "Now": where they are, needs, the bond with you, their
people, today's diary, and the autonomy controls.

**A feed.** Everything they send on their own — messages and photos — is also a post in
their feed, with the place they sent it from. Reach it from the Life screen.

**Autonomy you control.** Four permissions (messages, photos, posts, going out) and a
**daily budget, 12 by default**, for autonomous generations. Your replies and manual
nudges are always free. When the budget is gone they stop messaging on their own until
tomorrow, and it's shown on their card.

**Portable lives.** Export a **clean template** (the person, their places, people and
diary — no conversations, no memories of you) or a **full portable human** including the
chats. Import gives you an isolated copy: fresh ids, nothing overwritten, no queued jobs
from the file. Files are JSON (`horde.human/1`) rather than upstream's ZIP — no zip
library on the device, and one file is easier to move off a phone.

**Replies as separate texts.** When a reply reads like several short messages, it
arrives as separate bubbles a few seconds apart. Structure comes first (lines the model
wrote separately), with a conservative sentence-level fallback for models that write a
burst as one run-on line. Prose, paragraphs, markdown and anything over 220 characters
are never split.

**What didn't come across:** video clips (needs a paid video provider), the multiplayer
relay and MCP (need a host machine), and map/live feeds. Upstream also needs Python and
Node running for background life; this build has no background service at all, so life
only advances while the app is open — the same catch-up model as v1.2, just deeper.

## Personas

A persona is who *you* are in the story. You can have as many as you like and
switch between them in one tap — the switcher sits at the top of the Characters
tab, and the full list lives in **Settings → Personas**.

Each persona is fully separate from the others:

- **Its own chats.** Switching to Elena shows you Elena's conversations with a
  character; switch back to Marcus and his are exactly as you left them. Nothing
  is shared and nothing is overwritten.
- **Its own relationships.** Virtual humans remember each persona independently.
  A character can trust Elena and barely tolerate Marcus, with separate
  affinity, trust and tension for each.
- **Its own name and description.** The persona's name is what the model sees as
  `{{user}}`, and its description is what fills `{{persona}}`.

Creating a persona never disturbs what you already have. Chats you made before
updating stay with your *default* identity, which is the name and description in
**Settings → You**. Selecting no persona means the default is in use.

Deleting a persona removes its chats with every character, the same way deleting
a character removes theirs. Your default identity and your other personas are
untouched. Backups include personas.

## World packs

Real geography, from OpenStreetMap. A pack gives a virtual human somewhere
actual to walk: 120 places in Tempe, Arizona, and the measured walking times
between them.

- **Load a world pack** from a virtual human's *Places in their life*. Your own
  places are preserved; the pack's are added alongside.
- **Journeys are routed across the walking graph.** 87% of pairs in the pack
  are not directly connected, so the app finds a route through the streets
  rather than guessing from a straight line. Only one place in the pack is
  genuinely unreachable, and that one falls back to an estimate.
- **A place serves every need it can.** A cafe is `food` *and* `leisure` in the
  source data, so it can answer hunger or boredom. The app used to keep only
  one, which made every place single-purpose.
- **Opening hours are respected** where the pack records them. A place with no
  hours is treated as "probably open", never as shut.
- **They won't walk further than their budget**, 60 minutes by default.
- The pack ships in the APK, not in updates, so an update stays small.

## Authored worlds (.horde_world)

The other kind of world, and the bigger one: a place someone wrote, with rooms
and streets, a cast, factions, lore and a set of rules.

**Policy Panic at Bramble & Pike** ships with the install — 23 locations, 8
colleagues, 6 factions, 15 lore entries, and a clock that starts at 8:57 on a
Monday. It is 2.5 MB as published and about 50 KB here, because the artwork is
stripped on the way in.

Open **Worlds → Available to install → Install**, pick a role, and play. Each
turn the model acts as referee and reports what changed at the end of its
reply, in tags the app strips before you read the prose:

| Tag | Effect |
| --- | --- |
| `[[move:loc_bullpen]]` | walk somewhere reachable from here |
| `[[clock:+30]]` | time passes |
| `[[cash:-15]]` | money, named by the world |
| `[[stat:performance:-5]]` | any stat the world defines |
| `[[item:Brass key]]` / `[[drop:...]]` | pockets |
| `[[quest:...]]` / `[[quest-done:...]]` | tasks |
| `[[roll:2d6+1]]` | dice, shown as they fall |

The HUD shows what the world says to show: the clock, its own stats, the purse,
your pockets and your tasks. Lore surfaces when you mention its keywords.

You can also import any `.horde_world` file. **Deliberately not ported:** the
turn-based Dungeon-Master kernel, faction reputation ledgers, NPC schedules and
seasons. They need a host process and a durable simulation loop, not a phone.


Upstream Horde Studio ships `world-packs/` — real places taken from
OpenStreetMap, with walking routes between them, so a virtual human's journey
takes a believable number of minutes instead of an invented one. They were not
in the original port; one is now included.

| Pack | What it is |
|---|---|
| **Tempe core · OpenStreetMap** | 120 places and 918 walking routes in Tempe, Arizona. © OpenStreetMap contributors, ODbL 1.0. |

**Cast → a virtual human → Places in their life → Load a world pack.**

- **Nothing you wrote is lost.** Your own places stay exactly as they were and
  the pack's are added alongside. Loading a pack should never cost you
  something you made, and *remove* puts the life back as it was.
- **Journeys take real time.** For the 918 pairs the pack knows, that is the
  measured walking route. For any other pair it is worked out from the
  coordinates — a straight line, plus an allowance for following streets —
  rather than a random number.
- **Without a pack, nothing changes.** The three default places and invented
  journey times still work as they always did.

Two things worth knowing:

- **The pack ships inside the APK, not in updates.** It is static data, so
  keeping it out of the update bundle holds an update at ~164 KB instead of
  ~175 KB (as of v1.9.0). It cannot be added by a web update — it needs the
  APK.
- **It is a real city, which may not be yours.** Tempe is upstream's own data.
  `tools/build-worldpack.py` rebuilds a pack in the same format from
  OpenStreetMap, so any covered city can be substituted later.

## Empty replies (“job empty”)

You'll see this as `Error: The Horde returned no text (job empty)`. It is not your
prompt, your settings, or your connection: **some Horde workers answer a job with
nothing in it.** Measured on the public cluster while fixing this, 12 of 24 identical
requests came back blank — and most of those failed within 0.4–4 seconds, i.e. the
worker turned straight around and returned an empty generation.

Since it's a property of the worker and not of the request, the fix is to ask a
different one. The app now resubmits the job:

- up to **10 attempts**, inside a **90-second budget**, so a worker that hangs can't
  turn one message into a long wait;
- the progress line reads **“Worker sent nothing — asking another… (2 of 10)”**, so it's
  visibly working rather than looking stuck;
- images retry twice on their own;
- if every attempt comes back blank you get an error that says how many tries it made,
  and **Continue** or another send will usually work.

While chasing this I checked whether the app's own `stop_sequence` parameter was to
blame (it was new in v1.3.0). It isn't: **9 of 12 with it, 9 of 12 without.** It stays.

If you hit it a lot anyway, picking a specific model in Settings rather than “Any
available (fastest)” avoids whichever workers are currently returning blanks.

## Cut-off replies

The Horde generates **raw text** — there's no chat template and no instruction telling a
worker where a reply should end. Two things go wrong, and both are now handled:

1. **The model keeps writing past its turn.** You ask Sera a question and she answers,
   then keeps going: `Sera: Rain again. The lamp holds.` / `Mira: Then I will stay.` /
   `Sera: Suit yourself.` — the model is writing *your* lines too.
   → The app now sends the Horde's native **`stop_sequence`** parameter (`\nMira:`,
   `\nSera:`, `<START>`, …) so the worker halts at the end of a turn, *and* trims at the
   next speaker label afterwards in case a worker ignores it. You only ever see her reply.

2. **The reply stops dead at the token limit** ("…the storm is coming in from the wes").
   → If a reply doesn't land on real punctuation, the app asks for the continuation and
   joins it — up to 3 passes. It knows the difference between a **split word**
   (`wes` + `t.` → `west.`) and a **word boundary** (`and` + `how` → `and how`), using a
   common-word list at the seam, so joins don't produce `west.` vs `andhow` errors.

Settings → Generation → **Finish cut-off replies** turns the second half off if you'd
rather see exactly what the model produced and hit **Continue** yourself. It costs
nothing when a provider already stops cleanly (one pass, then it stops).

That switch used to have a story cost, and **v1.48.22** removes it. An auto-joined reply
stays one row; a **Continue** lands in a second one (v1.39.28, so the cut bubble is never
rewritten). The model was then shown a turn ending *"…and a"* and a separate turn starting
*"translucent window flickers into view"* — an action that never finished reads as an action
that has not happened, so it happens again. A cut reply and the reply that resumes it are now
sent as **one turn**, whichever way you got it. Nothing on screen changes: both bubbles stay
exactly as they are, and the app still says *"the model hit your 400-token limit"* under the
cut one. If replies are being cut in your chats, raising **Max reply length** is the direct
answer (tap the number on Settings → Generation; 768 is roughly 500 words).

## Features

- **Virtual humans** — own clock, routine, sleep, drifting mood and relationship,
  unprompted messages and photos, forked timelines (see above). Their background
  life work never blocks your chat: they can be "typing" on their own schedule
  while you send and read freely.
- **Cast** — character cards with avatars, tags and search. Import SillyTavern cards
  (`.json` **or** `.png` with embedded `chara` / `ccv3` data) — **the card's avatar
  image comes along too**, normalized like every other imported image (a PNG-embedded
  card uses its own picture); export back to card JSON, avatar included.
  Opening a card does not damage it: fields this app has no use for are kept and put
  back on export, `post_history_instructions`, the card's own `system_prompt`, its
  regex lore keys and its recursive-scanning request are all choices you can see, and
  the lorebook matcher reads `case_sensitive`, `selective` and `secondary_keys`. The
  three card features that change what the model is shown are each behind a switch in
  Settings → System prompt, every one of them off until you turn it on — a card's keys
  are user data, not code, and a card cannot approve itself.
  **[CARDS.md](CARDS.md)** documents every field, limit, default and what stays
  unapplied.
  Cards that ship several starting scenarios (`scenario_list`) keep all of them —
  the editor offers a *Card scenarios* picker to choose which one to start from.
- **Chats** — one character, many sessions. Streaming replies, **Reroll**,
  **Continue**, swipe between alternative replies, edit-and-resend your own
  messages, delete any message, export transcripts. Deleting or editing a
  message mid-history re-renders the thread without yanking your scroll
  position. A character can carry an **internal state** (mood / intent /
  flags): the model updates it every reply in a hidden block, and a
  collapsible strip at the top of the chat shows it live.
- **Story memory** — every N messages the model compresses the thread into a summary
  plus a list of durable facts, which get injected into later prompts. Long chats stay
  coherent without paying to resend the whole transcript. Edit it by hand any time
  (World → Story memory).
- **Recall** (opt-in, Settings → Memory) — when the history budget pushes a turn out of
  the request, the app scores the messages the window left out against your last line and
  appends the few that match, before the style lock. BM25-lite on the phone: no model, no
  dependency, nothing uploaded, and nothing reordered — the block is appended after the
  transcript so the prompt prefix keeps its cache discount. A passage has to share two of
  your words to be fetched, a word the whole chat repeats does not count as one of them,
  and the block is labelled as background rather than the present moment. It matches
  words, not meanings: ask about *the Sorrow of Dunmore* and the turn where you named her
  comes back; ask *how did that all end* and nothing is invented.
- **Lorebook** — keyword-triggered world entries per character, injected only when
  their keywords show up in recent messages. The World screen reads out exactly what
  the last turn did: which entries are in, and for the rest, whether a keyword missed,
  the entry limit was reached, the byte budget was full, a stage excluded it, or the
  card asked for regex keys this app is not running because the switch is off.
- **Lore keys as patterns, and lore that chains** (both opt-in, Settings → System
  prompt) — a card can ask for either: `use_regex` on an entry makes its keys patterns
  matched against the recent transcript, and the book's `recursive_scanning` lets an
  entry that came in wake a second one. Switched off, the keys are searched as plain
  text and nothing chains, which is what every card got before this existed. Switched
  on, a pattern that will not compile — or whose shape costs exponential time to fail —
  takes its entry out of the match rather than running, and chaining is capped at three
  hops over the twenty best-matching entries, ranked behind everything the chat itself
  matched. Every one of those refusals is named on the entry's row, not swallowed.
- **Images** — generate a picture into the chat (or a character avatar) using the free
  **AI Horde** image cluster, with queue progress shown inline.
- **Prompt control** — global system prompt with `{{char}}` / `{{user}}` macros,
  per-character system-prompt/temperature overrides, temperature, top-P, max tokens,
  context length, and an always-appended “remember this” note.
- **AI creation** — describe a person in one or two lines and the model drafts
  their whole sheet and life, or describe a place and it drafts a full playable
  world (through the same importer a `.horde_world` file uses). Single fields get
  *AI draft* chips. Every draft is a few small bounded requests (under the
  Horde's 512-token anonymous limit), so it works on the free no-key Horde
  even when the cluster is busy — see the v1.9.0/1.9.1 notes.
- **Offline shell** — the app itself is bundled inside the APK and service-worker
  cached on the web; only model calls need a network.
- **Backups** — export/import everything as JSON. **API keys are stripped from exports.**
- **Native bits** — system Back button pops in-app screens, file picker works for card
  and avatar imports, exports land in `Downloads/HordeStudio/`.

---

## Why it hung, and what changed

Diagnosed against the live cluster on 2026-09-10:

| Symptom | Root cause | Fix |
|---|---|---|
| Spinner sits forever, then “timed out” | The `POST` that submits the job had **no timeout at all** — a stalled or rate-limited request waited on the browser's own (multi-minute) network timeout | 40 s ceiling on submits, 30 s on polls, with explicit “network stall” errors |
| Stop button did nothing | The abort signal was passed to `fetch` but **never into the polling loop**, so cancel couldn't stop a queued job | Signal threaded through every poll and every `sleep`; Cancel aborts instantly (verified: 1.5 s in, job dropped, no orphan message) |
| Gave up at exactly 4 / 6 minutes | Hard-coded deadlines that are shorter than a normal evening queue | Configurable 2–20 min (default 10), chosen by you |
| A job could queue forever | Nothing checked whether the selected model had **any workers online** | Model health cached 5 min; offline models refused up front with a clear message |
| Blunt failure on busy days | A single HTTP 429 or 500 killed the whole job | 429 → back off and retry; 5xx/stall → retry; only give up after repeated strikes |
| Inconsistent image sizes | The size you picked in the image sheet was ignored (always 768) | Size now honoured |
| Replies cut off mid-sentence (v1.3.0) | No `stop_sequence` was sent, so nothing told the worker where a turn ends, and a token-limit cut was returned as-is | Stop sequences + speaker trimming + auto-finish (up to 3 passes), with a split-word/word-boundary aware join |
| Timeout said "Still queued after 0 minutes" (v1.3.0) | `maxWait` is in seconds but was divided as if it were minutes | Correct units; reads "8 seconds" or "10 minutes" |
| Virtual-human photos had no picture | `res` was referenced outside its closure in `vhPhoto`, so every auto-photo silently fell back to a text-only message | Rewritten to carry the image metadata through the chain (caught by the mock-server test, not by eye) |

Also fixed: the text prompt now requests a context length computed from the real prompt
size, so workers never refuse a job for an unservable context.

**Verified** against a mock Horde server (fast path, 3-poll queue, 429 backoff, 500 retry,
timeout, cancel mid-queue, offline-model guard — all pass) and against the live cluster
(text reply in 5.4 s, image in 9.3 s, health: 69 text / 341 image workers online).

---

## When a model thinks out loud

Some models plan before they answer, and the plan comes back as part of the reply:
question headers ("What happened?", "How do they react?"), notes to self ("Let's refine
the response."), and references to "the prompt says…". You can stop that two ways.

**Strip it automatically (on by default).** Settings → Generation → **Strip the model's
thinking**. Recognisable reasoning is removed before the reply is shown, and planning
that trails a reply is trimmed too. It is deliberately cautious: it only cuts when the
planning lines clearly outnumber the story lines and a reply is left over, so a
character who speaks in short fragments, or ends on a question, is left alone. Turn it
off if you would rather see everything the model sent.

**Stop it at the source.** The default system prompt now tells the character to write
only what they do and say — no reasoning, outlines, or commentary about the prompt.
Characters that carry their own system prompt inherit it only if you add the line
yourself.

Wrapped reasoning (`<think>…</think>`, `<reasoning>`, `<analysis>` and similar) is always
removed, even when the model forgets to close the tag.

## Updating the app

You should not need to download the APK again. **Settings → App updates → Check for update**
compares what is installed with what is current and offers one of three things:

| What it finds | What you do |
|---|---|
| Nothing new | Nothing. It says so. |
| A new **web bundle** | Tap **Apply now**. ~160 KB downloads, the app restarts on it. No reinstall, no Android prompt, chats untouched. |
| A new **app version** | Tap **Install app update**. It downloads the APK and opens Android's own install screen — you confirm there. (**Or in browser** does the same through your browser instead.) |
| **Both** | Tap **Update everything** — files and install in one path. Android confirms the install, and the new files apply themselves when you reopen. A secondary **Files only — keep this app** is there if you would rather not update the APK. |

How it works: the wrapper keeps a private folder that shadows the files shipped in the APK.
A file in that folder is served instead of the bundled one; anything it does not contain
falls through untouched. So an update is just a zip unpacked into that folder. Three
things keep it safe:

- **Nothing is deleted.** Remove the folder and the app is exactly as it shipped.
  *Reset to shipped files* does that.
- **A bad update undoes itself.** The wrapper arms a watchdog before switching. If the
  app never gets far enough to call it off, the next launch rolls the update back.
- **An old update is dropped when the APK changes**, so a stale bundle can never shadow
  a newer build.

**About the "potentially malicious" warning.** The app asks for `REQUEST_INSTALL_PACKAGES`
so it can install a newer version of itself from the update screen. Play Protect and most
scanners warn about any app holding that permission — it is also what dropper malware
requests — so expect the warning and tap **More details → Install anyway**. Nothing is
ever installed behind your back: the APK is downloaded through Android, and Android's own
install screen asks you to confirm. If you would rather never see the warning, say so:
dropping the permission keeps *Apply now* (which needs none) and costs only the in-app
APK install.

Two things worth knowing:

- **The address is a setting.** It ships pointing at this project's GitHub Pages site,
  which never moves. Point it anywhere else you control — a home server, a NAS — and it
  works just as well. The server needs to answer `/version.json` and `/web.zip`; both
  are described below.
- **Nothing phones home on its own.** It checks only when you press the button.

**When the address does not work.** The address baked into the app is a GitHub Pages
site, so it should always answer. Trouble only comes from pointing the setting somewhere
temporary — a sandbox preview URL, say. Those die when the sandbox restarts (the app then
reports `502 sandbox was not found`) and the proxy in front of them answers `403` to
anything without a session token. Neither is something the app can fix. Two ways through:

1. **Apply from a file** — download the bundle in your browser (the browser can always
   reach it), then tap *Apply from a file* in Settings → App updates and pick that zip.
   No network involved, so it works regardless of what the proxy does.
2. **Paste the current address** into *Update address* — copy it from the download page in
   your browser.

A URL you control (GitHub Pages, a home server, a NAS) removes the problem entirely; see
*Serving your own updates* below for what it has to answer.

<details>
<summary>Serving your own updates</summary>

`version.json` describes what is current:

```json
{ "apk": "1.9.0", "apkCode": 26, "web": "1.9.0", "webRev": "79151a3d0898",
  "apkUrl": "HordeStudio-latest.apk",
  "apkSize": 285851, "webSize": 167786, "files": 20, "note": "…" }
```

- `apkCode` is compared with the installed `versionCode`; higher means offer the APK.
- `webRev` is any value that changes when the files change — a timestamp, or a hash of
  the files. Different from the installed revision means offer the bundle.
- `apkUrl` is optional. Send it and the app fetches the APK from exactly there; leave it
  out and the app uses `<address>/app`, which is what older servers serve.
- `web.zip` holds `index.html`, `css/`, `js/`, `icons/`, `sw.js` and
  `manifest.webmanifest` at the zip root, with no wrapper folder.

In this workspace `tools/build-channel.py` (run automatically by `sync-github.sh`)
recomputes both files from source, so editing a file in `horde-studio-mobile/` and
syncing is enough to publish an update.
</details>

## Hosting the update channel on GitHub

The update address baked into the APK is this project's GitHub Pages site, which never
moves — a sandbox URL would die with the sandbox, as earlier builds proved. This project
publishes itself to Pages, so *Check for update* keeps working from any network, and long
after this workspace is gone.

**How it fits together**

- `docs/` is the published folder. `tools/build-channel.py` regenerates it from
  `horde-studio-mobile/`: the app files, plus `version.json`, `web.zip` and
  `HordeStudio-latest.apk`.
- The address lives in exactly one place — it is derived from the git remote, so
  `git@github.com:you/repo.git` becomes `https://you.github.io/repo/`. Rename the repo and
  the next sync re-bakes it; there is nothing to edit by hand.
- `bash sync-github.sh "what changed"` rebuilds the channel, commits and pushes. That is
  the whole workflow: change a file, run it, press *Check for update* on the phone.
- `webRev` is a hash of the file contents, not a clock reading, so a sync that changes
  nothing does not offer you an update you already have.
- Nothing private can leak into the push: the script stages named folders only, never
  `git add -A`, and refuses to commit if anything staged looks like a key, a cache or a
  photo. `.ssh/` — which holds the push key — is git-ignored.

**Setting it up, once**

1. Create an empty **public** repository on GitHub. Pages needs a public repo on a free
   account. Nothing personal is published: your characters, chats and settings live in the
   app's private storage on the phone and are never uploaded.
2. Add this sandbox's key to your account: **Settings → SSH and GPG keys → New SSH key**.
   The public key is `~/.ssh/id_ed25519.pub` in this workspace. Nothing expires, so the
   sync keeps working across restarts with no re-authorisation.
3. In the repo: **Settings → Pages → Source: Deploy from a branch**, branch `main`,
   folder `/docs`.
4. Point the local repo at it and publish:

```bash
git remote add origin git@github.com:tensozanghetzu-hub/horde-studio-apk.git
bash sync-github.sh "first publish"
```

Then on the phone: **Settings → App updates → Update address** →
`https://tensozanghetzu-hub.github.io/horde-studio-apk/`. Pages needs a minute or two to
rebuild the first time; after that it follows the push within seconds.

**Before Pages is switched on**, the same files are already reachable through
`raw.githubusercontent.com`, which needs no setup at all. Paste this instead and updates
work immediately:

```
https://raw.githubusercontent.com/tensozanghetzu-hub/horde-studio-apk/main/docs/
```

That is why `apkUrl` is a bare filename rather than a full URL: the app reads it relative
to the update address, so the one channel works from Pages, from raw, from a NAS or from
a home server without being rewritten for each.

**Why it cannot be fully automatic.** Two hard limits: this sandbox only runs while you
are in a session, so there is no cron to fire when you are away; and nothing outside can
read from it, because the preview URL answers `403` to anything but a browser. A GitHub
Action polling this workspace would hit that wall. A push from here is the only direction
that works — which is fine, because the only time the files change is during a session,
when the sync is one command away.

## When text runs off the side of the screen

The formatter turns a ```fenced``` block into a `<pre>`, and a `<pre>` does not wrap by
default. So whenever a model answered with a preformatted panel — the stat readouts some
setups emit, a poem, a table — the text carried on past the edge of the bubble, past the
edge of the screen, and was clipped mid-word.

Now `<pre>` and `<code>` wrap like any other text, and they are given a proper panel
style rather than the browser's default. Long words, long URLs and unbroken tokens were
already handled. Every screen was measured at 320, 360 and 412 px wide.

## What's new in v1.39.67

Pronoun macros resolve. Cards written with {{sub}}, {{obj}}, {{poss}}, {{poss_p}} or {{ref}} now fill in the right words instead of printing braces, using the pronoun set chosen in Settings under You.

## What's new in v1.39.66

A cut reply now says why it stopped: "cut at the length limit" when the token cap ended it, "the model chose to stop" when it was not the cap. The length setting's word estimate now matches dialogue-heavy prose.

## What's new in v1.39.65

Words fused by the model at the start of a continuation ("shattereach", "Precisionover") are now separated, while real words that merely look fused ("understand", "everyone") are left alone.

## What's new in v1.39.64

Every reply now shows its word count under the text, with a "cut" marker when it stopped mid-sentence, and the reply-length setting shows roughly how many words those tokens allow. Continues no longer fuse the cut word to the next one.

## What's new in v1.39.63

Continue now picks up mid-sentence. The instruction quotes the exact words the reply stopped on and forbids treating them as a finished turn, so a cut "Place it" gets finished instead of answered with what happened next.

## What's new in v1.39.62

Looping replies are now caught and rewritten. If a new reply mostly repeats one already in the chat, the app writes it again instead of showing you the repeat. A slow free route also no longer dies at two minutes, and a provider 503 is retried instead of reported.

## What's new in v1.39.61

Reroll instructions are now delivered as the very last thing the model reads, instead of being buried in the system block where the card could outvote them. Rerolls also loosen the sampling slightly for that one request, so a locked-in reply has somewhere else to go.

## What's new in v1.39.60

Rerolls now actually change the reply. Before, a reroll removed the rejected text from the context and told the model nothing, so it saw the same input and wrote the same reply again. Now the model is told which reply was rejected and is instructed to write a different one — and never to replay a scene that already happened earlier in the transcript.

## What's new in v1.39.59

Section headings in a character sheet are no longer mistaken for people. The Scene strip used to pick up lines like "Basic Info" or "Facial Features" as cast members; it now only counts a name when the card actually uses it as someone who speaks. Existing chats correct themselves the first time you open them, unless you edited the cast yourself.

## What's new in v1.39.58

Scenarios and intros now move together. Picking a scenario in the editor also moves the Greeting to that scenario's intro, and imported scenarios double as swipeable intros — so the opening bubble in a chat can step through all of them without a re-import.

## What's new in v1.39.57

Imported JanitorAI cards now sort themselves out: when a creator writes the scenarios into the description (with the dedicated fields hidden), the importer pulls each titled scenario into the Scenario field and uses the first as the greeting, leaving Persona for the character writeup.

## What's new in v1.39.56

Link imports are more stubborn now: if the app's native download is turned away by a site's bot protection, the import automatically retries through the browser engine before giving up. JanitorAI links benefit most — they go through even when the native route is blocked.

## What's new in v1.39.55

JanitorAI links import through JanitorAI's own character API now, so they no longer fail with a 403 — JannyAI's archive sits behind bot protection that blocks most clients. When a creator has hidden the definition, the character still imports with its description, tags and portrait, and JannyAI is tried for the full card.

## What's new in v1.39.54

Character import now understands JanitorAI bulk exports — the file unwraps into one character per entry instead of a blank bot — and the Cast menu gained **Import from URL**: paste a character page link (JanitorAI, Chub, Pygmalion, Risu, AICharacterCards) or a direct link to a card file, and the card comes in like a picked file. In the app the download runs natively, so CORS and bot walls do not block it; on the web version it uses the browser's fetch.

## What's new in v1.39.53

The Scene cast instruction now sits at the very end of the prompt and is worded to override the card, so characters marked as elsewhere stay silent even when a card's examples show several speakers.

## What's new in v1.39.52

Chats with multi-person cards now have a Scene strip: tap names to say who is in the current scene, and pick who your next message addresses. The app tells the model every turn, so people in other rooms stop answering conversations they cannot hear. The cast is detected from the card automatically and can be edited per chat.

## What's new in v1.39.51

Retry now stays attached to the original failed message even if the request times out after you have already left that chat. Returning to the chat shows the Retry button without affecting the other chat or screen you moved to.

## What's new in v1.39.50

The Retry button for a failed message now survives leaving and reopening the chat. It stays available through an in-flight retry, then clears after a successful response or after you send a newer message.

## What's new in v1.39.49

An OpenRouter response that ended successfully but contained no visible text could make a reroll appear to stop without doing anything. Empty replies are now treated as failures: the old answer stays in place, the user sees an explanatory message, and the failure is saved in the Error log.

## What's new in v1.39.48

Failed chat-generation errors are now saved in **Settings → App updates → Error log**, so provider details remain available after the toast disappears. The log includes provider/model context and a longer error excerpt, redacts configured credentials, and does not log cancellations or model-test results. The existing on-device log retains its newest 200 entries.

## What's new in v1.39.46

**Conversation continuity is now available for any chat and character card.** Turn it on per chat to track the current stage, location, time, present characters, important objects, open/resolved events, and who knows what—with provenance kept separate for NPCs, `{{user}}`, shared knowledge, and narrator-only truth. Chats remain isolated, and forks and backup exports carry their own continuity state.

Characters can suggest structured updates, but suggestions are hidden from replies and never change the ledger until you review and apply them. The continuity sheet also supports manual edits. Optional stage labels on lorebook entries use exact matching, so unmatched timeline details stay out of the prompt. Continuity is off by default to avoid unexpected extra model output.

## What's new in v1.39.37

**Memory facts now actually edit and delete.** The prior controls opened a
second dialog over the Memory sheet. Because the app uses a single shared
sheet, that replaced the parent dialog and discarded the pending change.
Editing and adding are now inline. Removing a fact shows an inline
confirmation. Keep the Memory sheet open, make the changes, then tap its
main **Save** button to persist them and refresh the live chat.

## What's new in v1.39.36

**Edit chat-memory facts directly.** In a chat’s Memory sheet, each fact
now has a visible Edit button and a trash button; edit opens a prefilled
multiline box, while delete still asks for confirmation. Tap Save to persist
the changes to the chat and refresh its live memory immediately for the next
prompt. AI memory regeneration also refreshes the open chat instead of
leaving it with stale facts.

## What's new in v1.39.35

**A saved style note now reaches the next reply in the chat you already have open.**
The note was being written to the session database, but the open chat kept an
older in-memory copy without the new override. Since generation reads that
live copy, the note appeared saved in Chat Settings but was absent from the
prompt. Saving or resetting chat overrides now refreshes the active session
as well as the database. No need to retype a note that is already saved.

## What's new in v1.39.34

**Style notes save properly now.** Chat Settings closed when you tapped
Save, but the sheet cleared its form before the save handler read it. So
the note looked accepted but never reached the chat record; reopening showed
blank fields. The app now captures the values before the sheet closes, saves
them to that chat, and reloads them when you open it again. The other chat
overrides (temperature and max reply tokens) use the same save path and are
captured safely too.

## What's new in v1.39.33

**Type an exact Max reply length.** On the Generation screen, tap the
number next to Max reply length to open a numeric editor (64–2048 tokens).
Enter commits, Escape cancels; the range slider remains available, and
both controls stay synchronized.

**Correction to v1.39.32 advice:** I misread “six continues” literally and
raised the auto-finisher ceiling from three attempts to six. That was the
wrong response to your report: more finishing calls can keep extending a
reply, and your 608-token setting was not itself a mistake. This release
restores the three-attempt ceiling. I also retract the blanket 350–450
recommendation: a lower cap may make replies shorter, but it can also cut
them off sooner; it is not a general fix for unfinished sentences.

## What's new in v1.39.32 (superseded in v1.39.33)

The auto-finish ceiling was temporarily raised from three attempts to six.
After your clarification that “six” was an expression, not a counted
number, v1.39.33 restores the original three-attempt limit.

## What's new in v1.39.31

**No more seam stutters.** A reply cut mid-word ("…Fingers interl") could
come back from the finishing pass as "Fingers interl Fingers interlaced
beneath the desk" — the mill replayed a 14-character sliver, below the
40-character rerun line the stitcher guards, and both copies landed in
your prose. Two stutter shapes are now recognized and healed at the seam:
a replayed *fragment* that keeps writing into its own word ("interl" +
"aced" → "interlaced"), and a replayed *whole cut word* ("…Crabbe" +
"Crabbe and Goyle…" → "Crabbe and Goyle…"). Coincidental echoes of whole
words stay untouched — only echoes that straddle a word, or restate the
cut word itself at an unfinished sentence, are collapsible. Your text now
reads as the mill meant it, even when the mill needs two tries to say it.

## What's new in v1.39.30

**Continue now means continue.** The cut text was being re-sent to the
model as a silent partial reply — and some endpoints read such a partial
as a finished turn, so your tap on Continue came back as a brand-new beat
("…Crabbe" answered with "Draconica's expression doesn't change…"),
neatly pretending the unfinished sentence never happened. The finishing
instruction is now also pinned in plain words right at the seam, next to
the cut text: even a prefill-blind endpoint knows it is mid-reply and
closes the interrupted sentence before anything else. As a free extra, the
seam now keeps the streaming tokens' own word-boundary signal, so a
continuation after a name no longer risks welding two words together —
and if a model ever parrots the instruction, the bracket line is removed
before it can reach the prose.

## What's new in v1.39.29

**A waver no longer ends the sentence mid-word.** When a reply overruns its
token budget, the app quietly asks for the rest — and some models answer
that by replaying the tail they already wrote. The app has long stripped
such reruns (no doubled paragraphs), but as of the last fix it also gave
up at that same instant — so a story that needed one more breath was left
dangling with an open sentence exactly where you noticed it. Now a rerun
only spends that one attempt: the app keeps going through the attempts it
was already allowed, and the stitcher still guarantees the rerun can never
double your text. Worst case it ends where it always would; usually the
sentence simply closes.

## What's new in v1.39.28

**Continue gets its own bubble.** Finishing a cut-off reply used to pour the
rest of the text into the interrupted bubble, with a custom height-seam
scroll to keep your place. Now the continuation lands as a bubble of its
own — the cut message stays exactly as it was, and only the text that was
missing appears below it. If the cut landed mid-word
("…unconnected rh"), the dangling fragment moves forward and opens the new
bubble whole ("rhythms that don't…"), so neither bubble ends up showing half
a word. Rerolling a continuation takes the same sensible shape: it
re-continues from the original cut and replaces just that take — swipe left
to see the previous one.

## What's new in v1.39.27

**Replaying continuations no longer double your prose.** When the
auto-finish round re-asks for the rest of a cut reply, some models rerun a
whole paragraph instead of continuing it — the stitcher used to paste that
rerun whole (doubled blocks) and burn the pass's token budget, so the reply
still ended mid-sentence. Now the seam measures the replayed cut-tail and
keeps only the text that's actually new; word-level cut healing
("rh" + "ythms") is intact, and a pure rerun loses the single extra gamble
instead of doubling anything.

## What's new in v1.39.26

**The auto-titler no longer believes an echo.** A chat was seen named
*"The user wants me to name this conversation in at most five"* — the model
answered the one-shot titling prompt by repeating the task, and the app
saved it. Candidates are now cleaned (quotes, "Title:" prefixes, trailing
periods) and refused when they repeat the instruction, preface with meta
chatter, or run past ten words; a miss just retries on a later turn instead
of sticking forever. Your own renames were, and remain, untouchable.

## What's new in v1.39.25

**Repetition guard.** Settings → Generation gains a slider that maps to the
standard `frequency_penalty` — until now the app never sent one, so a
model's signature words freely re-entered every reply and re-seeded the
context they were read back from: a loop no amount of editing messages
could finish. 0 stays off (requests byte-identical to before); 0.3–0.5
cures most verbal tics.

## What's new in v1.39.24

**Plain-prose rendering, one toggle away.** Some models wrap every line of
narration in `*asterisks*` no matter how the prompt asks — and against a
chat history full of exemplars, a "never use asterisks" style note loses.
Settings → Generation → *Plain-prose rendering* now shows such text as
ordinary straight prose: emphasis markers strip, stray `*`/`***` leftovers
vanish with them, speech keeps its gold, and the stored story is never
rewritten. Applies to past messages too.

## What's new in v1.39.23

**Continue lands at the seam.** Finishing a cut-off reply with Continue
merges the new prose into the same bubble — and the finish-scroll now lands
where the new text begins (keeping a few lines of the old tail visible for
context), instead of dragging you back to the top of the whole merged
message. Fresh replies keep the v1.39.22 land-at-the-start behavior.

## What's new in v1.39.22

**Long replies now start at the top.** When a finished reply is taller than
the screen, the thread lands on its first line instead of its last — no
more finishing a wall of text only to scroll back up to begin reading it.
Short replies keep the classic bottom pin, readers mid-scroll up-thread are
still never moved, and streaming behavior is untouched.

## What's new in v1.39.21

**OpenRouter streams no longer die as "invalid chat stream".** OpenRouter
fires spec-legal SSE comment lines (`: OPENROUTER PROCESSING`) before and
during generation as keep-alives; the strict stream parser treated them as
corruption and killed the request. They're ignored now — and a mid-stream
error frame speaks its own message ("upstream request timed out", say)
instead of settling as a blank "…" bubble.

## What's new in v1.39.20

**Rate-limit errors now know whose fault it is.** A 429 on a `:free` model
says the shared upstream pool is saturated — not your account, not your
daily count — and offers the actual exits: try shortly, pick another free
model, or drop the `:free` suffix and spend cents against your balance.
Paid/personal models keep the account-cap wording.

## What's new in v1.39.19

**A throttled provider no longer costs you the reply — and errors speak
plainly.** A 429 (rate limit) from an OpenAI-compatible provider is now
retried on the spot — honoring the server's Retry-After header, then two
short back-offs — so a per-minute burst cap simply never surfaces. If the
cap persists (a spent daily allowance, for instance), the toast finally
says so, with the tier's actual caps, instead of the provider's hollow
"Provider returned error". 402s name the credit/quota problem and 401/403s
point at the API key.

## What's new in v1.39.18

**Confirming an edit no longer jumps the thread.** Two stacked causes: the
thread re-render measured your scroll position *after* the edit sheet's
keyboard had already shifted things, and the restore rule pinned the wrong
side of the message you were reading (offset minus depth instead of offset
plus depth), which flung the view up by twice the depth — on a long reply
that's a few messages. The scroll anchor is now captured when the edit box
opens, and restored pixel-exactly on confirm. Player-message edits keep
their pin-to-bottom behavior on resend.

## What's new in v1.39.17

**Replies that get cut mid-word get finished, not patched over.** A reply
stopped by the token limit inside a contraction ("…each other, don'") used
to pass as complete — the apostrophe looked like a closing quote — so the
auto-finish rounds never fired. And pressing **Continue** generated a brand
new beat that echoed the previous one instead of finishing the sentence.
Now: a cut mid-contraction is detected immediately, Continue hands the cut
text back to the model as its own turn-in-progress, and the seam joins
tight across the split word. "…don'" + "t you think?" comes out as one
sentence, not a paragraph break with a deja-vu echo after it.

## What's new in v1.39.16

**Cards' always-remember lines stop dying at import.** The standard V2
field `post_history_instructions` — where careful card authors put their
tone and style locks — was read and thrown away; every card carrying one
arrived silent. Imported now, washed like everything else, and written
back on export. Cards that keep all their fields under `data` only also
import whole instead of half-empty.

## What's new in v1.39.15

**Swipe the intros while editing.** The Greeting field on the character
sheet now carries the same ‹ 1 / 10 › arrows the chat puts on the opening
message — step through every first message a card brought and edit each one
in place. An **Add intro** button pins a fresh empty swipe at the end, ready
for a first message you paste in or write yourself, and a small bin appears
on any swipe past the first when one of them has to go. Saving always keeps
the edit in the intro you were looking at — never quietly overwrites the
main greeting.

## What's new in v1.39.14

**Emoji, dashes and accents stop getting mangled by PNG cards.** Importing a
card from a picture file decoded its text as raw bytes instead of UTF-8, so
anything that wasn't plain ASCII arrived damaged: 🐍 became ðŸ, the em-dash
became â€"", every curly quote and accent was quietly maimed — in the name,
the intro swipes, anywhere. ASCII-only cards had hidden it for months. Cards
import byte-for-byte intact now, and the intro swipes get the same prose-bath
as the rest of the sheet on the way in. Cards imported in the past few days
may already be carrying the damage — re-importing them cleans it up.

## What's new in v1.39.13

**"+10 intros" cards finally bring their ten intros.** Many cards carry
several opening scenes (the V2 card field `alternate_greetings`) so you can
pick how a story starts — and the importer ignored all of them, so only the
first arrival ever appeared. Now every intro imports, a **new chat seeds them
as swipes on the opening message** (tap the little ‹ › arrows on the first
bubble to step intro to intro before you ever reply), and the import sheet
tells you they're aboard: *"It also brings 10 intros."* Exporting keeps them,
too.

## What's new in v1.39.12

**Reroll no longer leaves its twin behind.** Re-spinning a reply used to give
the message a second bubble: the original stayed up top while a clone below
carried first the old text, then the new one. Press stop mid-generation and
the clone stayed — two identical replies until you revisited the chat. Now a
reroll edits its own bubble in place: the old take sits there while the new
one cooks, it is swapped whole the moment the new one lands, and stopping or
a provider error puts the original back exactly as it was. Continue rides the
same in-place path.

## What's new in v1.39.11

**A card's lorebook now actually travels with the card.** Cards that embed a
lorebook — background notes, locations, house rules written into the card
itself — carry it in the modern V2 format, which our importer had been
quietly leaving on the table (only the newest V3 import path kept it). Now
V2 and even old top-level books import with the card, land in the character's
Lorebook tab, and feed the story whenever their keywords come up. Exporting
the character back to a card keeps the book too, so a round trip no longer
amputates it. And the import sheet says it plainly either way: *"This card
carries N lorebook entries"* — or *"No lorebook embedded in this card."*

## What's new in v1.39.10

**The insurance office got its missing doors back.** Upstream Horde Studio
18.3.7 repaired the four bundled campaigns — missing routes, opening locations
and cast — and *Policy Panic at Bramble & Pike* is one of them, so the fixes
are in this build too. Ten exits return to the map: from Maplebridge you can
now actually walk to Gloria's apartment or Wade's workshop, and the parking
lot and the reception lobby finally connect straight to the office. Every
life now opens with its own written scene instead of dropping you in cold,
and the world introduction has been rewritten so it starts where you start —
in the lobby, in the rain. Because a bundled world ships inside the app
rather than in a web update, your phone will ask to install this one again.
Your saved runs, the dice table and the rest of the world are untouched.

## What's new in v1.39.9

**Mis-taps are no longer sentences.** A world turn in flight can now be
*stopped* - a stop control rides with the queue status, and a stopped turn
never happened (your words come straight back to the box). And once a turn
has landed, the **last** one can be taken back: tap Edit & resend on your
last bubble and the run rewinds to exactly before that turn - coins,
minutes, location and all - while your words return to the box to fix. One
level deep, saved like everything else. The referee also got less
forgetful: the guard that refuses a repeated answer now watches the last
FOUR scenes instead of only the most recent one, so the story can no
longer rewind from the middle of a challenge to before it started; and the
referee is told, in so many words, that the story only moves forward.
(Check for updates on your phone.)

## What's new in v1.39.8

**A quieter screen, and no more sheet-quoting referee.** The world HUD ends
at the *correct state* button now - stats, pockets and conditions live in
Life and the correction dialog instead of crowding the play field. While a
turn cooks you see only the status line (queue position, worker, ETA), not
the raw text streaming past. And the referee no longer reads its own
briefing back as the story - lines like "Time: Monday 06:35", "Stats: Mana
2", "Tasks: ..." or "The world is working toward: ..." that small models
love to copy are stripped before a turn is committed, never fed back to the
model as a pattern to repeat, and hidden in runs that already have them, so
old saves read clean too. A reply that is nothing BUT the briefing is
rejected outright and the repair lane writes a real scene instead.
(Check for updates on your phone.)

## What's new in v1.39.7

**The live preview speaks prose, not bookkeeping.** While a world turn types
itself out you will now see only the story taking shape - the [[tags]] that
move your coins, clock and factions no longer flash through raw, and a
half-written tag at the edge of the stream never leaks. (Check for updates
on your phone.)

## What's new in v1.39.6

**World turns stop sitting in silence.** A long Horde wait on an authored
world used to show three dead dots - it now says exactly what is happening:
the queue position, when a volunteer GPU picks the job up, when a worker
answers with nothing and another is asked, when a reply got cut off and is
being finished, and the repair pass is honestly labelled instead of looking
like the first silence twice. The reply streams in live under the dots as it
arrives. (Check for updates on your phone.)

## What's new in v1.39.5

**The task ledger folds.** On phones, open quests could take half the world
screen - the list now tucks behind an *N tasks* pill next to the clock,
remembered per run, so the play field breathes until you peek. Place, time
and coins never hide. (Check for updates on your phone.)

## What's new in v1.39.4

**Worlds know who you are now.** Before v1.39.4 a world run only knew your
chosen *life* ("begins as: Guild hopeful") - now your current persona (name
*and* description) freezes into each run at start, so the referee narrates
**you**, and people in-world use your name. Existing runs are untouched.
(Check for updates on your phone.)

## What's new in v1.39.3

**A way home from tinkering.** The Generation screen now carries a *Reset to
defaults* button: one confirmed tap restores temperature, reply length,
context and the reply toggles to factory values - provider, API key, model
and personas stay exactly as you left them. (Check for updates on your
phone.)

## What's new in v1.39.1

**Spoken words step out of the narration.** Dialogue in quotes - straight or
curly - is now set upright and a touch heavier in its own warm amber
(`#FFB454`, fixed on every theme), so what a character *says* reads apart from
the description around it. Nothing is hidden or relabelled; the quote marks
stay exactly where the model put them. (Check for updates on your phone.)

## What's new in v1.39.0

**Eight chat powers in one sweep.** The chats list learns **search** (every
word matches name, title or memory), **pins**, and **archives** tucked behind
a count you can peek at. Any chat can now **lean local over its character**:
its own temperature, reply budget and style note ("Chat settings…"). The
assistant action row gains **Listen** (reads replies aloud with the device's
own speech engine) and **Reroll with a note** (steer one retry), and the
rewind row shows each alternative's **word count**. A paperclip in the
composer stages a **photo with a caption** - you write what the character
should take away from the pixels; that's the part they actually see. Export
grew a **backup (.json)** that the chats screen can **import** as a fresh
session under a character you pick, "Chat health" totals what each chat
spends in tokens and rerolls, and after the third exchange an untitled chat
**names itself** - once, quietly, and it never second-guesses a name you
typed yourself. (Check for updates on your phone.)

## What's new in v1.38.0

**The world now asks what you're good at.** Worlds can declare
**classes** (archetype bundles: stat tweaks, starting skills,
obligations, an outfit) and a **skills catalog**. Begin a run in such a
world and it asks after your life is chosen: every class says what it
brings, and "No class" is a real answer. Trainings live in the ledger:
the referee can teach you (`[[skill:…]]` — one level a lesson, five is
mastery), and any dice check that names a skill you know counts your
level into the roll. Bonus, never a penalty. The world viewer shows
both pages, plain worlds are untouched. (Check for updates on your
phone; if the app wrapper changed, Android will ask once.)

## What's new in v1.37.0

**Peek before you install.** The eye button on any world — yours or a
catalogue one — now opens its lorebook: every keyword, what the world
treats as public knowledge, what's faction or someone-specific, and
which entries are **sealed secrets** — with the hinge named (a task to
reach, a witness to meet) but never the content, so browsing can never
spoil the story. Keywords the world itself never mentions are politely
hinted. Character lorebooks adopted the worlds' byte discipline too:
many facts can no longer crowd the prompt, but at least one always gets
through. (Web update — check for updates on your phone; no reinstall.)

## What's new in v1.36.1

**The lorebook learned spelling.** A keyword fires on the word it is —
"bell" no longer rings inside "labelling", "mark" stays out of
"market" — while "gossips" still find their "gossip". The same on
character lorebooks. And when you ask the phone to dream up a world, it
now writes the lorebook too: a few entries with keywords that will
really come up in play, living from the referee's first line. (Web
update — check for updates on your phone; no reinstall.)

## What's new in v1.36.0

**World runs remember their story.** Every few turns, quietly, an
authored world asks itself what just happened - and the next prompt
carries the answer as story memory, marked as memory so it is never
mistaken for the ledger's truth. Its lorebook also answers the scene
now, not just your one latest line: lore the referee *just mentioned*
surfaces, and a fact you touched stays at hand while you chase it.
(Web update - check for updates on your phone; no reinstall.)

## What's new in v1.35.1

**The world chat wears faces now.** A thread in an authored world shows
the world's banner on the referee's bubbles and your persona's photo on
your own - the same treatment the persona chat got in v1.31.0, carried
through the seam it had missed. Initials still stand in when no face
was set. (Tiny web update - check for updates on your phone; no
reinstall.)

## What's new in v1.35.0

**Worn words, open books.** Worlds with equipment slots now know the
difference between what you carry and what you wear: a pair of tags
moves things in and out of named slots, the referee sees the kit in the
state line, and the sheet shows it slot by slot. The AI world author
got ambition: the worlds it drafts come with a stat registry, task
seeds, goal programs, non-flat clocks, and people who already have
homes and days to keep. And every world is readable before you commit -
tap the eye to look inside the places, the people, their wants and
their days, exactly as the referee will see them, installing nothing.
(Small web update - no reinstall needed unless you're also picking up
the new APK.)

## What's new in v1.34.0

**The dice roll at the world's own table now.** A world that declares
its difficulty, its per-stat modifiers and its taste for drama finally
gets them: checks without a DC run at the world's difficulty, named
checks inherit their stat's authored modifier, and at tables that play
with criticals a natural max triumphs over any DC while a natural one
fails any roll. Worlds with real health get a real floor: the vital
stat is marked, and at zero the story goes downed - consequences, not
game over - until someone picks you back up. And conditions became a
system: a pair of tags names and lifts them, they ride the referee's
readout, and they sit on the sheet like they belong there. Which they
do. (Small web update - no reinstall needed unless you're also picking
up the new APK.)

## What's new in v1.33.0

**The world moves without you.** Worlds with a world-agent now breathe
on their declared tick: every so often the referee hears one line of
what shifted off-screen - a faction pressing its agenda, a plot advancing
one step - and lets it drift into the scene as background, not a ticker.
Stories that ship goal programs show their current step right in the
state block. And standing finally moves: a new `[[rep:…]]` tag turns
deeds into faction reputation, with the world's own rules policing the
deltas, and the sheet line reminds everyone who you are to the powers
that be. (Small web update - no reinstall needed unless you're also
picking up the new APK.)

## What's new in v1.32.0

**Worlds keep office hours now.** The living-world truth pack: NPCs
follow their declared daily schedules — the referee is told who is
actually present at your hour and what they should be doing. The people
you meet arrive with their strongest relationships attached. Your chosen
starting life really starts like that life: its stats, its obligations
as open tasks, your rank and your clothes on the sheet. Places carry
their authored danger and wealth into the scene. Worlds with a calendar
show the season, which drifts with the world clock. And the referee's
brief is leaner: characters you've already met read as summaries, and
the map roll-call keeps to the world's own scene limit. (Small web
update — no reinstall needed unless you're also picking up the new APK.)

## What's new in v1.31.0

**Personas get a face.** Each persona can now have its own photo: on
the personas screen, tap the picture on a persona's row to import one
(the small × removes it). The photo shows on the persona's row, in the
identity-bar chip at the top of Cast and Chats, and on your own chat
bubbles, which used to show only initials. Photos get the same 512px
diet as card avatars, so they stay tiny in storage. The default
identity keeps initials, exactly as before. (Small web update — no
reinstall needed unless you're also picking up the new APK.)

## What's new in v1.30.4

**Worlds: no more "who is with the player" at the end of every reply.**
That stray line was the referee quoting its own rulebook: the line that
teaches the model its bookkeeping tags ended in a note ("… - who is
with the player"), and some models copied the note into the story —
right after their invisible tags, so the tags vanished and only the
note stayed. The rulebook now explains the party tags in plain prose
instead of a copyable caption, and any leftover note is quietly dropped
from new replies, from what the referee is fed back, and from old runs
when you reopen them. (Small web update — no reinstall needed unless
you're also picking up a newer APK.)

## What's new in v1.30.3

**The app finally understands OOC.** Until now, an "OOC: …" line was
sent to the model as an ordinary in-fiction message — and the default
prompt's "stay in character at all times" actively encouraged ignoring
it. Now every character chat carries a standing rule: when you write an
out-of-character note (OOC:, [ooc], (ooc)), the character steps out and
answers it in one short plain line, then returns to the scene exactly
where it left off — and never comments on OOC inside the fiction. In
worlds, an OOC note is treated as a direct instruction to the referee
(time-skip, house rule, correction), carried out without narrating it as
story. (Small web update — no reinstall needed unless you're also picking
up a newer APK.)

## What's new in v1.30.2

**Worlds stop reciting your whole sheet at you.** On big worlds the
referee was handed the full state every turn (time, every stat, money,
what you're carrying) so it could keep score — and on the first turn it
would sometimes paste all of that straight back into its reply, burying
the scene under a wall of numbers. The referee is now told the sheet is
its own bookkeeping, never to be restated in the story: you already have
the sheet. Your reply is the scene, plus the score it needs to change.
(Small web update — no reinstall needed unless you're also picking up a
newer APK.)

## What's new in v1.30.1

**A small fix for world runs:** after the referee answered, your message
stayed in the input box even though it had been sent. The box is
cleared as soon as your words go into the thread, as before — and if a
turn ever fails, your words still come back into the box so nothing is
lost. (Small web update — no reinstall needed unless you're also picking
up v1.30.0's world avatars.)

## What's new in v1.30.0

**Imported worlds keep their face.** The PC version shows each world's
banner as its avatar — on the library card and in the world's header.
The APK used to strip that artwork on import, so worlds arrived
faceless. Now the world's banner comes in with it (dieted down to keep
your storage small, like card images) and is shown on the phone: on the
worlds screen, next to each installed world and each in-progress run,
and at the top of the run's status sheet. Worlds without a banner fall
back to initials, and all the world's other artwork is still stripped
as before. (If you imported a world before this version, re-import the
file to give it its face back.)

## What's new in v1.29.1

**Worlds: a turn is a transaction — the ledger can no longer disagree
with the story.** A model reply used to be applied to your run twice on
every turn (its clock shifts, cash and tags all counted double), and
when the model's first draft was refused and repaired, the draft's
changes — a task it invented, a companion it recruited, the time it
moved — were already saved into the run, invisibly, under the repaired
answer. The dice could roll for a check the answer never showed.

Now every candidate answer is judged on a private copy of your run as it
stood before your words, and only one final, validated answer is ever
committed — once. A reply that is empty, a wall of code, the model's own
planning notes ("Self-Correction Check… Ready to output"), or a repeat
of the opening instead of an answer is not a turn: it is repaired once,
and if the repair is also not a turn, nothing changes, your words go
back in the box, and you're told exactly what stood in the way. The same
applies when a save fails or you stop mid-turn: the pre-turn run stays
intact. A check the world has no definition for is refused before it
ever rolls; an unknown bookkeeping command is refused and kept out of
the story instead of narrated. And the repair is now real: the
Correct-state screen can remove a task the ledger never should have
gained and shift the clock by minutes. The world's status sheet also
says which model and worker actually answered the last turn. (Applies
to every world run; nothing else changed.)

## What's new in v1.29.0

**Character cards can carry more pictures than the avatar.** Some cards
hide extra images inside their data — reference art, alternate
portraits. Those were silently dropped on import. Now they're kept
(pictures the card carries, up to eight) and shown on the character's
details screen, below the avatar — tap any of them to view it
full-screen. They're for you to look at: they're never part of what's
sent to the model, and exporting the character carries them back out
for a round trip. (Small web update — no reinstall needed.)

## What's new in v1.28.3

**Editing a message no longer flings you up the thread.** Accepting an
edit re-rendered the whole conversation from scratch; the avatars and
generated images in it load a moment later and push the text down, so
the view kept drifting up away from the edited message and its fresh
reply. The view now stays pinned where you accepted the edit, and every
image that lands re-anchors it — unless you've scrolled up to read
something, in which case it never yanks you. (Small web update — no
reinstall needed unless you're also picking up v1.28.2's file-picker
fix.)

## What's new in v1.28.2

**Imports can see your world files again.** When the app asked the phone
for a file to import, the system picker was told to show only the first
accepted type — so in file managers that obey that hint you saw only
`.json`, and `.horde_world` files (which have no standard file type at
all) never appeared. The picker now stays open for every multi-format
import — worlds, characters, backups — and the app checks the file it
gets, as before. This one needs the APK update, not the small web
update.

## What's new in v1.28.1

**Quiet ledger.** The world's change chips no longer celebrate nothing:
zero-value tags (a `+0` on the purse, "0 minutes pass", a stat that
declares no change) and a "move" to where you already are no longer
appear as changes, and a stat the world's rules don't know doesn't get
invented into the record. (Separately: if a reply comes back as just an
echo of what you did, that's the model under-delivering on that turn —
re-ask, or give the world a stronger model.)

## What's new in v1.28.0

**You can now keep score of who's with you.** The Correct-state screen
has a **Party** section: see who the world thinks is travelling with
you, remove anyone, and add anyone — including names the game's rules
don't know, like *"a projection of Lyra."* Cast members snap to their
official spelling; everything else is recorded exactly as you wrote it.
The rest of the world follows the ledger: the status sheet shows where
and when each companion joined, and the referee keeps them in the scene
as witnesses.

## What's new in v1.27.1

**Two world fixes, one clearer answer.** Pockets could show the same item
twice (or more) when a story mentioned it in more than one turn — it
can't anymore, and a run that already duplicated its items cleans itself
the next time you open the world. The "Correct world state" screen was
opening blank — it now shows the form. And the "This world keeps no
numbers" line now tells you which is true: the world declares no tracked
stats, or the referee simply hasn't reported values yet. (A character's
own level and skill numbers live in her description, not in that panel.)

## What's new in v1.27.0

**A slimmer palette, and a voice for your characters' words.** The three
light themes (Paper, Porcelain, Orchid) are gone — thirteen remain, all
dark. And a fix for a reported oddity: NPC lines of speech sometimes
appeared faded grey, because models wrap dialogue in italics and the app
used to dim *everything* italic. Quoted speech now wears your theme's
accent tint instead — lavender in Midnight, sky in Abyss, cream in
Ember — so spoken lines read as speech.

## What's new in v1.26.1

**A one-line fix for v1.26.0.** The Appearance section — the theme picker
— was built but never drawn in the Settings list, so there was no way to
reach it. It's back, at the top of the Settings group. (The update is web
only; the app picks it up on its own.)

## What's new in v1.26.0

**Sixteen ways to wear the app — your pick, remembered.** Settings now
opens with a new **Appearance** section: sixteen color themes, each shown
as a strip of its own colors. Tap one and the whole app re-colors right
then — no restart — and the pick is saved on this phone, so it's still
yours next time you open the app. The original Midnight look is the
default, so if you never touch it, nothing changes. The other fifteen:
Abyss, Ember, Loam, Noir Rose, Paper (light), Graphite, Ultramarine,
Crimson, Gilded, Sunset, Frost, Coral, Carbon, Porcelain (light) and
Orchid (light).

## What's new in v1.25.0

**The world's stats, one tap away — from anywhere.** The desktop app
tracks your world's numbers in a side panel; on the phone there's now a
**status button in the top bar of the world screen** (the little
bar-chart icon, next to the turn count). Push it any time while you're
reading or in the middle of a scene, and a sheet opens with the whole
run: where you are and where you can go, time and turn, every stat,
your purse, your pockets, your open tasks, and who is with you (and
where they joined). If a reply finishes while it's open, the sheet
refreshes itself — no stale numbers. There's also a shortcut to set
the clock, purse or stats by hand.

## What's new in v1.24.2

**A small world fix.** When a world reply finished, the view jumped to
the end of it — and you had to scroll back up to read the scene from the
beginning. The view now lands at the start of the reply, where the scene
begins. Opening a world and sending a message still behaves as before.

## What's new in v1.24.1

**A small world fix.** The "turn N" line under the world's title used to
stay at the old count until you exited and reentered the world; it now
advances with every turn. Nothing else changed.

## What's new in v1.24.0

**Worlds now keep a party.** If NPCs travel with you — you walk to the
elder *with* two of them — the world remembers it. The referee records
companions in a ledger (who is with you, since when, where they joined),
and the scene engine is told: **they saw everything since they joined,
so they don't ask about it and they don't get surprised by it.** That
fixes the classic failure where two people who were in the same room
both turn around and ask *what happened in the room*.

The referee tags companions as they join and part, the world HUD shows
"X joins the party" / "X leaves the party", and the ledger refuses
nonsense (names that aren't in the world, joining twice, a party of
more than six). Existing runs and older worlds are unaffected.

This release also ships the **v1.23.1 scroll fix** (editing a message
no longer yanks the thread up).

## What's new in v1.23.1

**A scroll fix for editing.** When you edited a message or a response
and accepted the change, the chat jumped up (sometimes a few times) and
you had to scroll back down. The thread now keeps your place correctly
once the avatars finish loading, so the view stays where you were. If
you've deliberately scrolled away, it won't yank you back.

Everything else is unchanged.

## What's new in v1.23.0

**The model picker got tougher**, tracking fixes that landed in the
desktop app (v18.3.6):

- **More model servers understood.** Some servers answer the model
  list in a different shape than OpenRouter does; the picker now
  accepts all three shapes, and a weird answer can no longer crash it.
- **Switching providers no longer shows the wrong list.** The model
  cache now remembers which provider it came from — pick Ollama after
  OpenRouter and you get Ollama's models, not a stale list.
- **Your current model is always in the picker.** If a model falls out
  of the catalog (provider change, model retired, or an exact ID you
  typed by hand), it's pinned to the top marked *your current model*
  instead of vanishing. And if your search matches nothing, the picker
  offers **"Use exactly: \<your text\>"** — any model ID is accepted
  and saved as-is.
- **Small fix:** choosing *Any available* in the Horde model picker
  now actually clears the filter (it silently did nothing before).

Everything else — chat, worlds, Virtual Humans, updates — is unchanged.

## What's new in v1.22.1

**A launch-crash fix for the v1.22.0 build.** One line in the new error
log stored a file path at the wrong moment — before the app was fully
started — which made the v1.22.0 build stop on every launch on some
phones. It's resolved now; everything else (the install fix, the error
log, the stay-awake replies) is unchanged. If v1.22.0 won't open for
you, install this one over it — your chats and characters are untouched.

## What's new in v1.22.0

**The in-app install is fixed, errors finally leave a trace, and a reply
can no longer hang when you switch apps.**

- **In-app APK installs now actually open the installer.** On Android 14
  the app crashed (silently) the moment it set up to be told "download
  finished" — a platform rule about broadcast receivers that apps
  targeting recent Android must obey. The update was downloading fine;
  nobody was ever told to hand it to Android. It is now, and a failed
  download says so instead of pretending.
- **An error log, in Settings → App updates.** Toasts are gone in two
  seconds, and "it just failed" is not something you can send to anyone.
  Now the app keeps the last 200 things that went wrong — install and
  download failures, update failures, and crashes that used to be
  invisible without adb — with the time each happened. Newest first, one
  tap (with a confirm) to clear, and the log rolls itself over so it can
  never bloat: it keeps 200 entries and drops the oldest.
- **A reply no longer hangs when you switch apps.** The moment the app
  left the foreground, Android could sleep the CPU and freeze the whole
  process — and a frozen process ticks no timers, so a reply that was
  waiting on the Horde (or mid-stream) simply stopped until you came
  back. Now the app holds a wake lock for as long as a reply, a world
  turn or an image is in flight, so it finishes in the background just
  as if you were watching.

## What's new in v1.21.0

**Chat reliability: a hung or broken reply dies loud, and nothing you
wrote (or the model answered) disappears over one failed save.**
Ported from upstream v18.3.5 — the release the upstream project called
a "critical reliability release following a deep audit" — where it maps
onto the phone build:

- **A reply can no longer hang forever.** A streaming request that goes
  silent now dies after 120 seconds with a clear "did not complete"
  error instead of sitting in "Generating…" for as long as the app
  stays open. (Horde replies were already bounded by the 10-minute
  worker wait.) A provider that answers with an HTML error page or a
  proxy notice instead of a chat stream is an error, not a mysterious
  "…" bubble — as is a stream that ends with no text at all.
- **A failed save no longer eats text.** If the app cannot store your
  message when you hit send, your words go back into the box and the
  toast says why. If the model's finished reply cannot be stored, it
  stays on screen (the model already did its work) with a "kept on
  screen, but it could not be saved" note — instead of being deleted
  and offered as a re-spent retry, which is what a provider error
  still does.
- **You can no longer delete your way into an orphaned reply.**
  Deleting the character that is currently answering, deleting the
  active chat while a reply is generating, or applying a world
  "correct state" while a turn is still writing tags — all refused
  with a "wait for the current reply" note. Everything else behaves
  exactly as before.

## What's new in v1.20.0

**Scene discipline: the world notices when you asked for something it
never wrote down.** Prose can over-claim — "I take the key" with no
`[[item:key]]` tag used to pass silently. Now a cheap local pass (no
extra model round) compares the actions your message promises with the
tags the referee actually recorded, and when one didn't make it to the
ledger it shows up in the world HUD as a blue **"not recorded"** note
and gets the referee one chance — the same single repair round a
rejected tag gets — to fix it: add the missing tag if the action
happened, or say in the prose why it didn't.

The audit is deliberately picky, so a quiet scene stays quiet: only
verbs that promise a ledger change are checked (take, drop, move, pay,
take a task on…), a move only counts when it names a real place, a pay
only when it names an amount, a take/drop only when the object is
something the world or your pockets actually know — "I take one step"
and "I take on the challenge" are not claims, and "I refuse to take
the key" is the opposite of one. At most three notes per turn, never
a blocked turn, never a rejection — it tells you the ledger is
missing something; the "correct state" screen was always there to set
it straight by hand.

This is the last stage of the Worlds v2 program:
the ledger stopped lying (v1.17), checks started having consequences
(v1.18), the world learned what NPCs know (v1.19), and now the scene
itself keeps its own receipts.

## What's new in v1.19.0

**Worlds: the world knows what NPCs know.** Secrets used to be dead
text in a world file. Now the referee is told — carefully:

- **NPC secrets are a three-layer thing** (as upstream authored them):
  a *hint* (what anyone can observe), a *label*, and a *truth*. While
  the NPC is present, the referee gets the hint and is told to hold
  the truth; the truth is revealed — and marked as discoverable by the
  player — when the world says so: a quest flag
  (`"secretUnlock": {"quest": "Survive the audit"}`) or a stat
  threshold (`{"stat": {"id": "trust", "min": 5}}`). With no unlock
  declared, the truth stays locked to clever play.
- **Lore can be gated too.** A lorebook entry may set `"knownBy"`:
  `anyone` (the default), `faction:<id>` (visible once you have
  standing with that faction), `npc:<id>` (visible only while that
  person is with you), or `secret` with an `unlockQuest` /
  `unlockNpc` condition.
- **The lore budget.** Lore matching moved from first-match to
  word-frequency scoring with a byte budget, so a big world can't
  dump half its lorebook into one turn's prompt — the best matches
  come through, the pile stops at the budget.
- *Policy Panic* immediately benefits: all nine of its kept secrets
  (Denton's blinds, Gloria's second book, the 1998 audit drawer…)
  now flow as hints to the referee while their keepers are present —
  truths still earn their telling.

## What's new in v1.18.0

**Worlds: checks with real consequences.** If a world declares checks
(in `gameRules.checks` — a stat, a DC, and what success and failure
each do), the referee can request one with a tag like
`[[roll:1d20:check:Dexterity]]`, and **the world decides**:

- The dice are rolled **by the engine, not the model** — on a seed
  stored in the run, so the same run always rolls the same dice in the
  same order.
- The outcome is compared to the world's own DC, and the matching
  branch is applied **by the engine**: stat changes, cash, items,
  tasks, time. The model never writes the consequences — it only
  proposes the check, and it is told, in its prompt, exactly which
  checks exist, their DCs, and their consequences — plus the one rule
  that matters: *never narrate a check's outcome.*
- The verdict lands in the run as a compact line right after the
  referee's reply ("Dexterity check: 1d20 → 14 vs DC 10 — success
  (NERVE +1)"), tinted green or amber, and it's visible in the HUD as
  a chip too. It's also in the referee's context for the next turn, so
  the story continues from the result.
- A check the world doesn't know still shows its dice but is reported
  as a rejection; a malformed spec is refused outright; each check
  resolves once per reply; a world without checks plays exactly as
  before.
- *Policy Panic at Bramble & Pike* now ships with five authored checks
  — **Nerve** (DC 10), **Insight** (DC 11), **Charm** (DC 11),
  **Performance** (DC 12, pays out on success), and **Reputation**
  (DC 12) — with consequences written in the branch's own stats and
  dollars.

## What's new in v1.17.0

**Worlds: the ledger stops lying.** Authored worlds (the referee-style
games, e.g. *Policy Panic at Bramble & Pike*) already kept a ledger —
where you are, the clock, your purse, your pockets, your tasks — but
it trusted whatever the model wrote. Now the world **checks** the
referee's bookkeeping:

- **Impossible moves are refused.** You can only be moved to a place
  reachable from where you are (the world's own exit graph). No more
  one-tag teleports across the map.
- **Numbers have bounds.** Purse and stat changes are capped per turn
  (±100 by default) — a model that "finds" 5,000 cash says so, and the
  world says no.
- **Items and tasks are known.** If a world lists its items or tasks,
  the referee can only take, drop or finish things the world actually
  has. Worlds without such lists keep the old free-form behaviour.
- **Refusals are visible, not silent.** A refused change shows in the
  run's HUD with the reason, and the referee gets **one automatic
  repair round** — the same story, corrected tags. If the repair
  fails, the story stands and the refusal stays visible.
- **You can correct the ledger by hand.** A **correct state** button
  in the run's HUD opens a screen to set the place, clock numbers,
  purse, stats, pockets and tasks. Corrections are logged in the run,
  so the referee continues from the truth.
- A world file can opt out of all of it with `"ledgerV2": false` —
  old worlds and old runs keep behaving exactly as they did.

Also fixed: every world turn used to log your line **twice** (once
while waiting, once on commit), which doubled your messages in the
run's history and wasted part of the model's context.

## What's new in v1.16.0

**The app now speaks the roleplay formatting language.** The default
system prompt carries one new sentence:

> Use double quotes for spoken dialogue and asterisk italics (*like
> this*) for thoughts and actions.

So `"she is so beautiful"` is always read as something your persona
says out loud, `*she is so beautiful*` as a thought, and `*she looks
at her*` as an action — instead of the model guessing each time. The
reply display already renders asterisks as italics, so thoughts show
up italicised without any literal asterisks on screen.

The line reaches you automatically: a one-time upgrade rewrites the
default prompt only if you never edited it — if you changed even one
character, your prompt is left exactly as you wrote it. **Reset to
default** now also uses the real, current default (its button carried a
stale copy that predated this line and the prompt's closing sentence).

## What's new in v1.15.0

**Settings is now a menu of menus.** The long Settings screen is
replaced by a compact hub: one row per section, each opening its own
screen with a back arrow. It stays exactly the same length whether you
have two personas or twenty, a long system prompt or none.

The sections, each with its own screen: **Connection** (provider, API
key, model), **Generation** (temperature, reply length, context, the
reply toggles), **You** (your name and identity), **Manage personas**,
**System prompt**, **AI Horde · images & free text** (key, image model,
queue settings), **Memory**, **Data** (backup / restore / erase),
**Storage**, and **App updates**.

**Personas get their own screen, too.** Every persona used to stretch
Settings with its own row of name, description and buttons. Now the
**Manage personas · N** row opens a dedicated **Personas** screen: every
identity in one place — rename it, edit its description, **Switch to**
it, delete it — plus **Add persona**. A back arrow takes you straight
back to Settings, and switching, creating or deleting from that screen
keeps you on it (the list refreshes in place).

The small **About** block stays on the hub as a footer — it's status,
not a setting.

## What's new in v1.14.0

**You are bar on the Chats screen, like Cast.** Every persona keeps its own
conversations with every character — which meant that switching to (or
creating) a persona with no chats yet made the Chats tab go blank, and it
looked a lot like your history had vanished. It never did; it was just
another identity's shelf.

- The identity bar — "You are …" with one chip per persona plus **New** —
  now sits at the top of the **Chats** screen too, so you can flip back to
  the identity that holds a given conversation without leaving the list.
- Switching or creating a persona no longer bounces you to the Cast tab:
  you stay on the screen you were using, and it refreshes in place.
- When the active identity genuinely has no conversations but another one
  does, the empty state now says so: *"No conversations as … — Nothing was
  lost, your other conversations live under a different identity."*

## What's new in v1.13.2

**The weird symbols are gone.** If a card's text showed up in replies with
garbage like `â€™` or `â€œ` instead of an apostrophe or a quote mark, it's
because the card exporter double-encoded the text (UTF-8 bytes re-read as
Windows-1252) — and the model, which can't know any better, started
imitating the garbage it read in the card and in the greeting. Now the app
reverses the double-encoding:

- Card text is repaired on **import** and on **every request** — the
  character sheet, examples, greeting and always-remember note arrive at
  the model as proper apostrophes and quote marks, so it stops imitating
  the mangled version. No re-import needed.
- The chat context is repaired too: stored messages (the card's greeting,
  a reply that already imitated the mangled quotes) are fixed in the
  prompt before the model reads them, so an existing chat converges on
  clean text instead of feeding the model its own mistake.
- Careful about your language: the repair is only accepted when the whole
  string is provably double-encoded (strict UTF-8 re-decode), so correct
  French (`château`, `été`), euro signs and genuine curly quotes are
  never touched.

## What's new in v1.13.1

**Cards stop leaking their HTML.** SillyTavern and Janitor AI cards carry
their text as HTML — `<p>`, `<br>`, the bot's avatar as
`<img src="…">`. Models can't show images, so a character whose card had
that markup would read it out of its sheet and type it back into replies
as literal text (raw tags floating in the middle of the prose). Now:

- On **import**, the card's description, greeting, scenario, example
  dialogue, always-remember note and lorebook entries are converted to
  plain prose — line breaks survive (`<br>`, `</p>` → newlines), tags and
  their URLs drop, common entities (`&amp;`, `&quot;`, …) unescape.
- On **every request**, the character sheet and example dialogue are
  cleaned again, so characters you already imported stop echoing markup
  without re-importing the card.
- Clean cards are untouched (the conversion is a no-op for text without
  markup) and the reply renderer still shows model HTML as text — model
  output is never executed.

## What's new in v1.13.0

**Characters keep their own heads.** The idea behind upstream 18.2.1's
Freaky Frankenstein preset, rebuilt natively for the phone (no third-party
content, a few dozen tokens a reply):

- In the character editor, **Track internal state** gives the character a
  small state — **mood**, **intent** (what they're trying to do next) and
  **flags** (details worth remembering) — you can seed or edit any of the
  three by hand.
- When it's on, the current state goes into the character's prompt and the
  model ends every reply with an updated state in a hidden `<state>`
  block. The block is stripped before the message is shown or stored, and
  becomes the state the next prompt carries — so mood, plans and small
  plot turns keep continuity across long chats without you repeating them.
- A **collapsible strip at the top of the chat** shows the state live
  (mood is the headline); tap it to expand or edit. A reply without a
  usable block changes nothing — the previous state simply carries.
- Off by default, and virtual humans keep their own simulation-driven
  Inner state instead — the life sim stays in charge of their mood.

## What's new in v1.12.0

**Card import keeps the card's face.** Importing a SillyTavern character card
brought its name, persona, scenarios, lorebook and examples — but the avatar
was silently dropped, so every imported card got the generic silhouette. Now:

- **JSON cards** keep the `char_x` image from the card (data-URI or web URL);
  **PNG-embedded cards** (`.png` with `chara` / `ccv3` data) use the PNG itself
  as the avatar when the embedded JSON has no image of its own.
- Imported avatars are normalized like every other imported image — 512 px
  long edge, PNG only when the picture actually has transparency — so a 12 MP
  card art never becomes several megabytes of base64 sitting in IndexedDB.
- A `char_x` that is a relative path from some other SillyTavern install is
  dropped (it would be a broken image here), and the export round-trips the
  avatar back out on the card.
- **The update screen tells you the truth about your data.** An audit of
  every update path confirmed none of them can reach chat storage — files
  live in the app's overlay folder, chats in the WebView's private database.
  The one option that replaces the app itself (Install app update / Update
  everything) now asks first, stating it plainly: installing over the
  current app keeps all your chats and characters; data is only lost if you
  uninstall the app first.

## What's new in v1.11.2

**Empty-reply retries doubled: 5 → 10 attempts.** On a busy public cluster a
couple of blank workers in a row used to burn the whole 5-try budget. Text
jobs now resubmit up to **10 times** (the progress line reads “(2 of 10)”),
inside a **90-second** time budget so a hung worker still can't stall a
message for minutes — and the Stop button works through it all, as before.
Images still retry twice on their own.

## What's new in v1.11.1

**The Edit message sheet stops shouting.** Editing a message opened a
bright cream box with washed-out light text — the sheet's text field fell
outside the app's themed styling and the phone's default light form control
showed through. All form fields inside sheets (Edit message, paste-a-URL,
…) now use the app's dark surface with the accent focus border, like every
other field.

## What's new in v1.11.0

**Choose which scenario to start from.** Character cards can ship several
starting scenarios (the `scenario_list` field, the SillyTavern convention) —
before, the app silently kept only the card's default and threw the rest
away. Now the import keeps the whole list, and in the character editor the
Scenario field grows a **Card scenarios (n)** chip when there is more than
one to pick from. Tap it, choose one, and it lands in the Scenario field —
ready to edit, and it is what gets sent to the model as the current
situation. The card author's declared default is the one selected on import
(kept even when the card forgot to list it); your pick survives backups and
round-trips back out on export.

## What's new in v1.10.0

**Aligned with upstream Horde Studio 18.2.0** — the mobile-relevant parts of the
18.2.0 release, ported to the phone:

- **Life work no longer blocks your chat.** When a virtual human works on their
  own schedule (an unprompted message, a photo, an activity), that is now
  *background* work: it claims a per-character life slot, not the chat's busy
  flag. You can send, read and edit while they're "typing", and the working
  indicator stays off. A manual nudge (you asked them to talk) is
  user-initiated and keeps the old foreground behavior with its banner. Failed
  outreach still backs off and always gives its slot back — no stuck life
  work.
- **Stable transcript.** Deleting or editing a message mid-history re-renders
  the thread anchored on the message you were reading — the view stays put,
  and if that message was the one deleted, the one above it stands in. Opening
  a chat still lands on the last message, and near-bottom re-renders still
  follow the content (the v1.8.1/v1.8.2 rules are unchanged).
- **Imported images arrive normalized.** Avatar photos imported from the phone
  are downscaled to a 512 px long edge and re-encoded (PNG only when the
  picture has real transparency) before they land in storage, so a 12 MP photo
  doesn't become several MB of base64 in IndexedDB.
- **Storage inspection.** Settings → **Storage** → *Show storage use* is a
  read-only look at what the app holds on this phone: how many chats and
  messages, how much text, avatar and chat images, and installed worlds, each
  weighed in real bytes. The app never deletes anything on its own.

Not portable to the phone (left with upstream): the private always-on VH2
hosting story (needs a host machine), the LM Studio state-observer repair
(different provider plumbing here), the editable-export flush fix and the
5-second maintenance race (no such mechanisms in this port), and the full
storage optimizer (the port ships the inspection half; the fine-grained
ledgers here were already bounded by design — chronicle 40, feed 80, gallery
40).

## What's new in v1.9.2

**Edit your message and resend it.** When a reply — and a few rerolls of it —
doesn't sit right, the fix used to be retyping the message from scratch. Now
tap **Edit** on your own message, fix the line, and the app re-sends it: the
edited line replaces the old one, the replies that followed it are cut, and a
fresh reply is generated from the edit. If later messages would be deleted,
you confirm first and the dialog says exactly how many go; an unchanged edit
does nothing and spends no request. Deleting the reply first and then editing
still works — the edit just does that part for you. (Editing a *reply* still
only edits its text in place.)

## What's new in v1.9.1

**AI creation now works on a busy Horde, anonymous and keyless.** When the
Horde is under heavy demand it refuses jobs over 512 tokens from clients
without pre-held kudos — and the whole-person draft asked for 900 tokens,
worlds for 2,400. So on a busy evening the button failed with a kudos
message. The drafts are now split into small bounded parts, each under the
limit:

- **Draft the whole person** is now **2 requests** — the person (name,
  persona, scenario, opening line, examples), then their life (places,
  routine, sleep, people, diary) conditioned on the person. The person lands
  in the sheet as soon as it comes; if the life part fails, the person stays
  and the toast says to press again.
- **Create a world with AI** is now **3 requests** — the places, then the
  people, then the referee rules (each part is told the ids the previous
  parts created). The parts are joined and run through the same importer a
  `.horde_world` file uses; a failed part saves nothing and the status line
  says what to retry.
- The per-field *AI draft* chips were already under the limit and are
  unchanged.

Nothing else moved — this is a fix for the drafts, everything else in
v1.9.0 stands.

## What's new in v1.9.0

**You can now create your own virtual humans — and your own worlds —
with the app's AI doing the drafting.**

- **New people:** open a blank character sheet and a *Create with AI*
  card asks for one or two lines about who the person is. One request
  drafts the whole sheet — name, tagline, persona, scenario, opening
  line, example dialogue — plus the life around it: 3–5 places, a daily
  routine, sleep hours, 2–4 people in their life and a few diary beats.
  Everything lands in the normal fields, so you edit it like anything
  else before you save. The direction you give is kept exactly: a
  grumpy, obsessive or solitary person comes back grumpy, obsessive or
  solitary — not a tamed version of them.
- **Per-field drafts:** the persona, scenario and greeting fields each
  have an *AI draft* chip that fills just that field, one request at a
  time.
- **New worlds:** on the Worlds screen, *Create a world with AI* takes a
  description and drafts a full world — a connected set of places you
  can walk between, a cast with flaws and goals, factions,
  relationships, lore, a referee prompt and an opening scene. The draft
  goes through the same importer a `.horde_world` file uses, so what you
  get is a real playable world, not a text blob.

All of it runs on the provider you already configured (Horde by
default). Every button says what it costs — *1 request* — and opening
an editor or the world sheet spends nothing. If the model sends
something unusable, the app says so and you press again; it never
silently writes a half-world into place.

## What's new in v1.8.3

**Updating is now one check and one button.** The old flow was
Check → Apply now → Check → Install app update → Check → Apply again. Now a
Check leads somewhere, depending on what is new:

- **Only new files:** one button — *Apply now*. Done.
- **Only a new app:** one button — *Install app update*. Done.
- **Both:** one button — *Update everything*. Android asks you to confirm
  the install, and when you reopen the app the new files apply
  themselves. No second Check for it.

A secondary option keeps the current app and takes only the files, if you
prefer. The app never auto-downloads anything — a Check is still the only
way anything gets fetched — and the files-apply-themselves step only ever
uses the answer from the Check you pressed seconds earlier, never an old
cached one.

**The thinking dots can no longer get stuck.** The reply pipeline now
guarantees its cleanup even if the error handling itself hits a problem —
the one way the "working…" dots could run forever.

## What's new in v1.8.2

**A reply no longer yanks the view to the last word.** The follow-scroll now
behaves like a real messenger: while you're sitting at the bottom, incoming
text follows along (so a streaming reply stays in view as it's written);
the moment you scroll up to read something, nothing fights you — a
finishing reply, an arriving burst part, an autonomous message, a photo,
anything. Scroll back down near the bottom and following resumes.

What stayed: opening a chat still lands on the last message, and sending
your own message still always shows it.

## What's new in v1.8.1

**Chats now open on the last message.** Restart the app, open a long
conversation, and it used to start at the very first message — you had to
scroll all the way down. Now it opens on the latest message, the way a
messenger does.

The cause was a one-word CSS bug: the chat screen used a *minimum* height,
so long conversations grew the page and the whole window scrolled — while
the app's code was telling the (unscrolled) message list to scroll to the
bottom, which did nothing. The screen now has a fixed height, the message
list is the real scroller, and the existing "stay near the bottom while a
reply streams" logic works on long chats too. Reopening a chat from the
top of another one still lands you at the bottom of the new one; editing or
deleting a message mid-conversation keeps your reading position.

## What's new in v1.8.0

**A Retry button when a send dies.** On the public Horde, about a quarter of
workers answer a job with nothing in it, and the app already re-asks up to
five of them per message. When all five come back blank, the send used to
stop with an error toast — and you had to retype everything. Now the message
you just wrote gets a **↻ Retry** chip right under it: tap it and the exact
same message goes out again, fresh queue, fresh workers. No retyping, no
duplicate messages, no changes to your settings.

The chip appears only after a send actually fails (so you always know why
it's there), it stays if the retry fails too (tap again), and it disappears
as soon as a reply comes through or you send anything new.

## What's new in v1.7.0

**“Any available (uncensored)” for the Horde text model.** The model sheet
(**Settings → Model**, Horde text) now has a second special option under
**Any available (fastest)**: **Any available (uncensored)**. Each message is
sent to whichever uncensored model has a worker online at that moment — the
same fastest-free-worker behaviour, restricted to uncensored models.

The Horde's API does not tag models as uncensored, so the app decides by
name: the community markers **abliterated / uncensored / heretic**, plus a
short list of well-known uncensored families that ship without a marker
(Forgotten-Safeword, Stheno, Magnum). It is a best-effort heuristic — a model
that comes online with none of those in its name will not be picked, and a
name that merely sounds right will be.

Two rules keep it honest:

- only models with workers **online** count, so it never queues behind a dead
  model;
- if **no** uncensored model has a worker online, the send is refused with a
  clear error — it never silently falls back to a censored model.

The option appears for the text model only (image models carry no such tag),
and it applies to everything that uses the Horde text model: chat, persona
drafts, memory summaries and virtual-human actions.

## What's new in v1.6.0

**Aligned with upstream Horde Studio 18.1.0** — the Virtual Humans 2.0
release. Upstream is a desktop app with a Python backend, media generation
and a rebuilt creation form; the phone app is a compact port. This release
ports the behavioural fixes that make sense on a phone, and records what it
deliberately leaves behind.

**Their relationships with everyone but you finally move.** Upstream's
100-day simulation found that when completed contacts don't count as bond
evidence, relationships flatline: people you write into a life stay at the
closeness you gave them, forever. The mobile engine had the exact same bug.
Now, over real time, they spend time with the people in their life:

- a meeting moves closeness — warmer when the bond is already warm, tense
  (and slightly worse) when it is hostile;
- only warmth that was actually *earned* fades with long silence — a family
  history you only ever wrote stays as written;
- they don't seek company while asleep, and an `off` autonomy stays still.

**AI drafts keep the direction you gave.** The persona AI draft is still one
bounded request filling one field, but it now treats your tagline as the
character's direction — an unsettling, obsessive, antagonistic, eccentric or
solitary person is written as that person, not a likable version of them.
(Upstream 18.1.0 retired whole-human generation and normalisation for the
same reason.)

**A failed autonomous message costs nothing.** An outreach that comes back
empty or malformed now falls into the backoff without spending the daily
autonomy budget and without sending a "…" bubble. (18.0.3 class; the budget
was already deducted only on success — the empty-reply hole is closed.)

**Removing a place in the Life editor says what it does.** Deleting a place
that is in use cancels an ongoing trip, moves them if that's where they are,
and clears the location from diary events — each with a toast saying exactly
what happened, instead of references quietly dangling. (18.1.0 live-human
controls: "clear dependency errors for active references".)

**Audited and already at parity** — no change needed: the daily budget was
already spent only on success and failures already back off (18.0.2/18.0.3
classes); long persona/appearance text was never truncated on save (the
`slice`s in the code are display previews); template + full portable-human
export/import already shipped with the v18 life.

**Not ported — desktop-only.** The new mind/cognition/embodiment subsystems
(with uneven cognition and mobility/sensory profiles), embodiment-aware
travel routing, sleep-pressure dynamics (sleep here is a fixed window), the
money/debt model (no costs in the phone life), the page-builder creation
form and its system map, the Python live backend (flights, ticketmaster,
GTFS, weather, media), and the worker-encoding/packaging fixes. The phone
engine has none of the machinery those sit on, and porting them would be a
re-implementation, not an update.

Service-worker cache bumped to `horde-studio-v8` (cache-first worker —
without it phones keep the old `vhuman.js`/`views.js`/`app.js` from disk).

## What's new in v1.5.2

**The world character sheet no longer swallows the screen.** In a world with a
big sheet (an FF14-style one carries ~70 stat lines), the HUD rendered taller
than several phone screens, stuck to the top of the world-run screen, and the
"What do you do?" input sat unreachable below it.

- **The sheet folds.** Above six stats, the HUD collapses to one line —
  place, world clock and turn, purse, open tasks — with a `sheet (n)` button
  that expands the full stats and inventory. Tap again to fold. Small sheets
  stay flat, exactly as before.
- **The input is always on screen.** The HUD is now capped at 45% of the
  viewport and scrolls internally when expanded, so the chat thread and the
  input can never be pushed off screen again — no scrolling required to play.
- Last-turn change chips (gil, XP, items…) stay visible even while the sheet
  is folded.
- Service-worker cache bumped to `horde-studio-v7`; without it a phone keeps
  the old `views.js`/`app.css` from disk (the worker is cache-first).

## What's new in v1.5.1

Four bugs that broke **authored worlds** (` .horde_world`), plus a fifth found
while fixing them. All five are fixed at the source; none is a world-specific
hack.

**1. The narrator was never talking.** The world engine built the prompt —
narrator rules, current location, stats, inventory, open tasks, matching lore —
and handed it to the model layer, which then quietly used your *global* system
prompt instead. Every authored-world turn reached the model with the world's
rules missing. Both provider types (OpenAI-compatible and AI Horde) are fixed.

**2. Every reply was counted twice.** In the chat path the streamed text was
added to the reply buffer as it arrived, and then the finished text was added
again. A single `[[cash:+10]]` settled as **+20**, and items were picked up
twice. Streaming, non-streaming and continuation passes are each now committed
exactly once.

**3. "Streaming" was requested even when you turned it off.** The outgoing
request always said `stream: true`; only the response side respected the
setting. A provider honouring the request could answer with event-stream data
to code expecting JSON. The request now follows the setting.

**4. Backups dropped your worlds.** Export and import covered characters,
chats, messages and personas — but not `worlds` or `worldRuns`, while Settings
claimed the backup held everything except keys. Both are now included. Old
backups still restore fine and never delete existing worlds.

**5. Auto-memory had stopped working.** Found while checking #3: the memory
summariser and the "AI draft" persona button both force a non-streaming
request, but the response was parsed according to your global streaming
setting. With streaming **on** — the default — their JSON answer was fed to the
event-stream parser and came back empty. So memory never updated and the draft
button did nothing. The parser now follows the mode actually requested.

Also: the offline service worker cache is bumped. It is cache-first, so without
a new cache name a phone would keep running the previous JavaScript from disk
even after the web channel replaced it.

Note that #4 does not repair backups you already made — worlds missing from an
existing backup file stay missing.

## What's new in v1.5.0

**Personas — you can be more than one person.**

Until now the app had a single identity: one name, one description, set in
Settings. If you wanted to play a different character in the same world you had
to retype it every time, and every chat you had ever had with every character
stayed in one shared thread.

A persona is a saved identity — a name and a description — and you can have as
many as you like.

- **One-tap switching.** The switcher lives at the top of the Characters tab:
  tap a name, you are them. The full list is edited in **Settings → Personas**.
- **Each persona gets its own chats.** Switch to Elena and you see Elena's
  conversations with a character; switch back to Marcus and his are exactly as
  you left them. Neither overwrites the other.
- **Each persona builds its own relationships.** Virtual humans have always
  tracked bonds per person — that part existed but was unreachable, because
  there was only ever one of you. Now a character can warmly trust Elena and
  barely tolerate Marcus, with separate affinity, trust and tension for each,
  and it remembers which is which.
- **The chat header says who you are**, so there is no ambiguity about whose
  conversation you are reading.

**Nothing you already have changes.** Chats made before this update stay with
your default identity — the name and description in **Settings → You** — and
that default remains in force whenever no persona is selected. The persona bar
stays hidden until you create your first persona, so the screen is unchanged for
anyone who never touches the feature.

Also in this release:

- Backups now carry personas, so a restore brings your identities and their
  chats with them.
- The build no longer writes the APK under a stale filename. The name is derived
  from the manifest, so a version bump cannot silently overwrite the previous
  release.

## What's new in v1.4.11

**Worlds, done properly.** The earlier pass shipped the geography and called it
worlds. Reading upstream properly showed two separate things, and that the
geography half was wrong in ways that mattered.

**Geography, corrected:**

- Journeys now route across the walking **graph**. 87% of place pairs in the
  Tempe pack have no direct route, so the old direct-only lookup was estimating
  almost every journey from a straight line. It now walks the streets.
- Places keep **every capability** they were given. A cafe is food and leisure;
  the app had been keeping one, so no place could serve two needs.
- **Opening hours** are preserved and respected, parsed from OSM
  `opening_hours` where the pack records it.
- A **travel budget** (60 minutes) is honoured when choosing where to go.
- The one genuinely unreachable place still falls back to an estimate rather
  than refusing to move.

**Authored worlds, added.** Open a `.horde_world`: locations with exits that
cost minutes, a cast with personas and goals, factions, keyword-triggered lore,
starting roles with their kit, stats, currency, dice, and a clock. The referee
reports changes in tags; the app keeps the ledgers and strips the tags.
*Policy Panic at Bramble & Pike* ships with the install, artwork removed.

Also fixed: `newest_apk()` compared filenames, so `"v1.4.10" < "v1.4.9"` as
text picked the older APK for the update channel.

Tests: `worldgraph-test.js` (40) and `hordeworld-test.js` (76) join the suite.

## What's new in v1.4.10

**Long chats on the Horde stopped following the conversation.** Once a chat grew
past about thirty messages, every reply came back as though you had just said
hello - the model answered the start of the conversation instead of what you had
just typed.

Two numbers disagreed, and nothing connected them:

- `api.js` trimmed history only past **128,000 bytes** - roughly 32,000 tokens
- `horde.js` asked for a context of at most **8,192 tokens**, because that is
  what volunteer workers advertise

So a long chat produced a prompt larger than the worker's window. The worker
truncated it, and a backend that keeps the *head* of the prompt leaves the model
reading the character sheet and the first few turns, with the newest message cut
off the end. The cut point stays at about the same place as the chat grows, so
the reply stayed anchored to the beginning - whatever you typed.

- **The prompt is now budgeted against the context actually requested.** One
  constant, `HORDE_CTX_TOKENS` in `api.js`, read by `horde.js`, so the two cannot
  drift apart again.
- **Oldest turns are dropped first**, so the newest thing you typed always
  survives.
- A continuation round reserves room for two replies rather than one.
- `tests/hordectx-test.js` reproduces it - a 9,772-token prompt against an
  8,192-token cap - and `tests/history-test.js` checks every turn reaches the
  model on both the chat and Horde paths.

This arrives as an ordinary update: **Settings -> App updates -> Check for
update.** No reinstall, and your chats and characters are untouched.

On a chat provider rather than the Horde, the equivalent knob is **Settings ->
Messages in context**, if a model ever seems to lose the thread.

Sorting the built APKs by filename also picked the *older* one for the update
channel, because `"v1.4.10" < "v1.4.9"` as text. It now compares version numbers.

## What's new in v1.4.9

**Prebuilt worlds.** Upstream ships `world-packs/` and nothing in this app used
them — the "World" screen here is a per-character lorebook, which is a different
thing. The port had the places-and-travel machinery all along, so the packs plug
straight into it.

- **Load a world pack** from a virtual human's *Places in their life*. Your own
  places are preserved; the pack's are added alongside.
- **Journeys take as long as the walk really takes** — 918 measured walking
  routes, with a coordinate-based estimate for any pair the pack does not know.
- **The pack is in the APK, not in updates**, so an update stays ~139 KB instead
  of ~209 KB. That does mean it arrives with the install, not with a web update.
- 18 assertions in `tests/worldpack-test.js` cover the conversion, the route
  lookups in both directions, the estimate, and that loading a pack is
  non-destructive.

## What's new in v1.4.8

**Check for update now works.** It never did, on any server, and the symptom was
misleading: `Could not check: the server did not answer with a version file`.

The cause was in the wrapper, not the network. When a background job finished,
its result was passed to the web UI through a small JSON envelope. The string
going into that envelope was run through a routine written for human-readable
messages, which swaps every double quote for an apostrophe. That is harmless for
a sentence like *Downloading the update*, but `checkUpdate` carries the entire
`version.json` as its result — so

```json
{ "apk": "1.4.7", "apkCode": 12, ... }
```

arrived as

```
{ 'apk': '1.4.7', 'apkCode': 12, ... }
```

which is not JSON. The envelope itself was still valid, so the app got as far as
*the server answered us* and then failed to read its own copy. The wrapper now
escapes properly instead of substituting, so a result survives intact.

Two smaller things in the same build:

- Builds already installed cannot be reached by a web update, so the app also
  tolerates the mangled form and repairs it. Your current install starts working
  immediately, before you reinstall anything.
- The APK address in `version.json` is now a bare filename resolved against the
  update address, so one channel works from GitHub Pages, from
  `raw.githubusercontent.com`, from a NAS or from a home server.

## What's new in v1.4.7

- **The About screen shows the real version.** It said `1.0.0` because that string was
  hardcoded years ago and never updated — it now reads the installed version, and shows
  which web revision is live when one is applied.
- **Apply from a file.** Download the update bundle in your browser, then pick it in
  Settings → App updates. It needs no network, so it works even when the update address
  is unreachable — which is the case for any sandbox-hosted address.
- **The update address follows the sandbox.** Each rebuild bakes in the address of the
  sandbox it was built in, instead of pointing at one that has since been destroyed.
- **`502` and `403` now explain themselves**, and point at the two ways out above.
- The bundles (served and exported) carry a `version.json`, so an update applied from a
  file knows which revision it is.

## What's new in v1.4.6

- **The three dots only move while something is happening.** They were a permanently
  running animation: the element carried the `hidden` attribute and nothing ever showed
  it, but `.typing{display:flex}` overrode the browser's `[hidden]{display:none}` rule, so
  it was painted and bouncing on the chat screen at all times. It is now wired to real
  activity — a reply on the way, or a virtual human mid-burst — and stays hidden otherwise.
- The updater is unchanged from v1.4.4, in-app APK installs included.
- v1.4.5 briefly dropped the install permission to try to dodge the malware warning. It
  was reverted on request and never reached your phone.

## What's new in v1.4.4

- **The app can update itself.** Settings → App updates → Check for update. Interface
  fixes arrive as a ~130 KB bundle applied without a reinstall; a new app version is
  handed to Android's installer.
- **Rollback watchdog**: an update that the app never boots from is undone automatically
  on the next launch, so a bad bundle cannot wedge the app.
- **Reset to shipped files** throws the update away and returns to the copy in the APK.
- The update address is a setting, and the server that answers it is included
  (`apk-download/server.py`).

## What's new in v1.4.3

- **Text no longer escapes the bubble.** Fenced/preformatted blocks wrap instead of
  running off the right edge and being clipped mid-word.
- Fenced blocks are styled as a monospace panel instead of unstyled browser default, and
  their line breaks are no longer doubled.
- Audited every screen for horizontal overflow at 320, 360 and 412 px; nothing escapes.

## What's new in v1.4.2

- **The model's reasoning no longer lands in the chat.** Thinking that leaks into a
  reply — question headers, notes to self, "the prompt says…" — is stripped before the
  message is shown, on ordinary replies, on autonomous messages, and on every
  continuation round. Tagged blocks like `<think>…</think>` always go, closed or not.
- **Settings → Generation → Strip the model's thinking**, on by default, off if you want
  to see the raw text.
- The default system prompt now instructs the character not to include reasoning,
  planning, or commentary about the prompt.
- The stripper is deliberately narrow: it only fires when planning lines outnumber story
  lines and a reply remains, so terse in-character speech survives intact.

## What's new in v1.4.1

- **Empty jobs are retried with another worker** instead of failing the message — up to
  5 attempts inside a 45-second budget, with visible progress. This was the single most
  common error in v1.4.0.
- Images get the same treatment.
- The error, when it still happens, says how many attempts it made.

## What's new in v1.4.0

- **Virtual Humans 2.0**: places and journeys, needs, supporting people, a diary,
  per-persona relationships, a Life screen and a feed.
- **Autonomy controls**: four permissions and a daily budget (12 by default) so
  unprompted messages and photos can't drain your kudos.
- **Portable lives**: export a clean template or a full portable human; import as an
  isolated copy.
- **Replies arrive as separate texts** when a reply reads like several short messages.
- Replies that ask *"what's your response as…?"* no longer become a bubble of their own.
- Fixed: a bubble's timestamp could be dated into the future, reordering the transcript.
- Fixed: a refused autonomous message (permission or spent budget) left the app busy
  forever, blocking every later generation.
- Fixed: a failed autonomous message retried on every tick instead of backing off.
- Fixed: autonomous messages skipped the reply cleanup, so `Name:` labels and model
  junk came through.
- Fixed: the provider context cap is now enforced on the conversation only — the
  character sheet and life snapshot are never what gets trimmed (upstream 18.0.1's bug).

## What's new in v1.3.0

- Replies end where a character's turn ends: Horde `stop_sequence` support plus
  client-side trimming of speaker labels.
- Cut-off replies are finished automatically (up to 3 passes) with word-boundary-aware
  stitching; toggle in Settings → Generation.
- Timeout message now reports the right units.

## What's new in v1.2.0

- **Virtual humans**: clock, routine, sleep, mood/relationship meters, unprompted
  messages and photos, chronicles, forked timelines, and a new **Now** tab.
- Catch-up life engine: state advances by real elapsed time whenever the app opens.
- Fixed: virtual-human photos were being saved without their image.

## Privacy

- Characters, chats and memories live in IndexedDB **inside the app** — nothing is uploaded.
- API keys are stored in that same private storage and are **never** included in backups.
- The only network traffic is: your chosen model provider, `aihorde.net` if you
  use Horde text/images, and the update address (this project's GitHub Pages
  site by default) when you press Check for update.

---

## Rebuilding the APK

```bash
cd apk-build
./setup-sdk.sh      # once: downloads cmdline-tools + platform 34 + build-tools 34 (~400 MB)
                    # NB it leaves ~/android-sdk and ~/dl behind (~530 MB) - delete
                    # both afterwards, they are gitignored and not needed to run
./build.sh          # -> /home/user/HordeStudio-v<version>.apk
```

`build.sh` uses only the SDK command line tools (`aapt2`, `javac`, `d8`, `zipalign`,
`apksigner`) — no Gradle, no Android Studio, no Node. It copies `horde-studio-mobile/`
into `assets/`, compiles the WebView host, and signs with `apk-build/horde-studio.keystore`,
which is **not in the repo**: the file has to be restored from `keystore-backup/` before
the first build on a new machine, and `build.sh` refuses to invent one.

Bump `versionCode` and `versionName` in `apk-build/AndroidManifest.xml` before
shipping an update — `build.sh` derives the APK's version and filename from the
manifest — and keep the same keystore so phones accept it as an update rather
than demanding a reinstall.

### How the wrapper works

`MainActivity` serves the whole app from the APK’s assets at **`http://localhost/`** via
`shouldInterceptRequest`. That gives the web app a real HTTP origin, so IndexedDB,
localStorage, service workers and CORS behave exactly as they do in a browser — unlike
the usual `file://` WebView hack. Only non-localhost URLs go out to the internet.

---

## Using the web/PWA build instead

`horde-studio-mobile/` is a standalone PWA. Serve the folder from any static host
(GitHub Pages, Netlify, your own server) and open it in Chrome on Android →
**⋮ → Install app** for the same full-screen experience. `sw.js` caches the app shell
for offline use. It needs HTTPS in a browser for service-worker install; the APK does not.

On the web build, AI Horde calls work because `aihorde.net` sends
`Access-Control-Allow-Origin: *` and allows the `apikey` / `Client-Agent` headers
(verified by preflight).

---

## Known limits

- Horde text/image generation is queue-based and load varies wildly — the app now shows
  you what's happening rather than pretending it's instant. A free key cuts the wait.
- Image generation stores the result inside the chat; very old phones may feel memory
  pressure on 1024 px images (640 px default).
- The APK is self-signed, so Android re-verifies it on install. Future builds signed with
  a different key require uninstalling first.

---

## Maintainer handoff (for a fresh human or agent)

This repo is designed so that any maintainer — a person, or a fresh AI-agent session
on *any* platform — can become productive by reading this section plus `NOTES.md`.
There is no proprietary tooling: plain JS, plain bash, Node, and your GitHub account.

### Where things live

- `horde-studio-mobile/` — the app itself (plain JS, **no framework, no build step**).
  `index.html` + `js/` + `css/`. This is what the APK bundles and what the update
  channel serves.
- `apk-build/` — the thin Android wrapper: `MainActivity.java` (WebView + native
  bridge: file picker, save-to-Downloads, self-update swap), icons,
  `AndroidManifest.xml`, `build.sh`, `setup-sdk.sh`, and — on the machine that
  builds, never in git — **`horde-studio.keystore`** (the app's signing identity;
  see invariants, and `keystore-backup/` for where its only copy is kept), and
  `signing-identity.txt`, which is in git because it holds only the *fingerprint*
  and is what `build.sh` checks every build against.
- `tests/` — the Node test battery (146 suites at v1.48.23; the whole sweep runs in
  about 40 seconds one file at a time) plus 2 Playwright suites that additionally need
  `playwright-core`. **`TESTING.md` is the rule for what may be added to it**, and
  `tools/mutation-check.py` is the tool that proves what is there works.
- `docs/` — the update channel, served by GitHub Pages. Generated, never
  hand-edited.
- `NOTES.md` — the working memory: one entry per shipped version (report / change /
  tests / ship state) plus accumulated pitfalls. **Read it first.**
- `TESTING.md` — how a check earns its place: break the source and show the suite go
  red, render a view instead of grepping it, pin a bound from both sides, never pass a
  check that checked nothing.
- `CARDS.md` / `POLICY.md` — what a card may ask this app to do, and what the app may
  ask of a card.
- `tools/` — the build and release tooling that has to be right rather than
  hand-typed: `stamp-version.py`, `build-channel.py`, `mutation-check.py`,
  `compare-lore-prompt-against-release.js`, `git-doctor.sh`.
- `sync-github.sh` — the publish script (channel rebuild, identity/remote
  re-assert, commit, push).
- `HordeStudio-vX.Y.Z.apk` in the repo root — the current local build. `build.sh`
  deletes every other root APK after a successful build, so exactly one is kept on
  disk no matter how many versions are released in a row.

### Prerequisites

- **JDK 11** (`build.sh`/`setup-sdk.sh` read `JAVA_HOME`; javac targets release 8)
- **Node 18+** (20 in development) for the test battery
- Network access — the first build downloads the Android SDK (~400 MB) into
  `$HOME/.local/android-sdk`, which is gitignored and safe to delete at any time
  (`apk-build/setup-sdk.sh` reinstalls it). That location is deliberate: it is outside
  the workspace snapshot, so the ~10 000 files the build needs do not crowd out the
  project's own. It also means the SDK is **not** there after a workspace restore, and a
  build then needs `setup-sdk.sh` run again before `build.sh` will do anything.
- An **SSH key (or GitHub token) with push access** to this repo

**No character card is needed to build, test or publish.** The build copies only
`horde-studio-mobile/` (`index.html`, `css/`, `js/`, `icons/`, `worlds/`, `sw.js`,
`manifest.webmanifest`), and the test suite builds its fixtures in memory. A card
placed in `character-cards/` is used by exactly one optional check — the comparison
that proves no card text leaked into the shipped code — and that check reports
`skip` when the folder is empty rather than passing quietly. Nothing else reads it.
- Optional: `playwright-core` for the two browser suites

### The loop (per change)

1. Read the relevant `NOTES.md` entries for what you're touching.
2. Make the change in `horde-studio-mobile/`.
3. `node --check` each edited JS file, then run the whole battery —
   `for f in tests/*.js; do timeout 150 node "$f" >/dev/null 2>&1 || echo "FAIL $f"; done`.
   Every suite must finish with **zero FAIL lines**. (The two Playwright suites fail to
   *launch* without `playwright-core`; that's a missing dependency, not a regression.)
4. Break the source in the way the bug would actually happen and show that your new
   check goes red; add that break to `tools/mutation-check.py` and run it
   (`12 killed, 0 survived, 0 anchors lost`). A check nobody has seen fail is the thing
   this step exists to catch.
5. Bump the version in one place — `apk-build/AndroidManifest.xml`
   (`versionCode` / `versionName`) — then `python3 tools/stamp-version.py stamp`, which
   writes `js/store.js` (`VERSION`) and `js/sw.js` (CACHE) from it. Both files carry
   copies that cannot read the manifest, and `tests/version-consistency-test.js` fails
   the sweep if any of the three — or the copy in `docs/` — disagrees, or if the notes
   lead with a different release than this one.
6. Update `README.md` (header/Download links, the feature bullets) and `NOTES.md` (new
   entry: report / change / tests / ship state), and rewrite `RELEASE-NOTES.md` — that
   file is the body of the GitHub release page, so an uninstall warning that belongs to
   last release ships as this release's advice if it is not rewritten.
7. Build — **one command, no pipes** (a `| tail` can mask a failure):
   `cd apk-build && bash setup-sdk.sh && bash build.sh`.
   Output: `HordeStudio-vX.Y.Z.apk` in the repo root. Older root APKs are removed
   by the same run — one build file on disk, always.
8. **Verify in the APK**: unzip it and grep the packaged files for your change's
   markers (plus `aapt dump badging` for versionCode/Name). A build that hasn't
   been opened is not a build.
9. Delete the previous root APK (the GitHub release keeps that copy).
10. Commit locally. **Publishing happens only on explicit ask**:
   `bash sync-github.sh "<message>"` rebuilds the channel, commits and pushes;
   `.github/workflows/release.yml` then creates the release with both assets, and
   the channel goes live at
   `https://tensozanghetzu-hub.github.io/horde-studio-apk/`
   (verify `version.json` there).
10. Record the publish in `NOTES.md` (push range, release, channel rev) and push
    that record too.

### Invariants (do not break these)

- Identify APKs by **sha256, never by size** — successive versions often end up
  byte-identical in size.
- The keystore is the app's identity — it is the only way future builds keep
  in-place upgrades working. It is **no longer in the repo**, because a public
  repo cannot keep one: whoever clones it could then sign an update that
  installs over everyone's existing Horde Studio and inherits that app's chats,
  characters and API keys. So: exactly one copy, off the build machine, in
  `keystore-backup/` (gitignored) — never share it, and never let `build.sh`
  invent one, because a regenerated key is a *different* identity that every
  old install rejects permanently. `build.sh` now stops with instructions
  instead; `HS_ROTATE_KEY=1` is the deliberate way to start a new identity.
- **Rotated at v1.42.0 (2026-11-22).** The key that signed `c2a89f9` through
  `v1.41.1` (`2410dac6…b1dbbc`) was committed to a public repo for its whole
  life and is therefore public forever — untracking it protected the next clone,
  not the past four years. It is burned and archived in `keystore-backup/
  burned-2026-11-22/`, kept because it is the only thing that can verify every
  release before v1.42.0. The live key is `a1b0e423…105f6`. Consequences, since
  they are the part people forget afterwards: existing installs could not be
  updated in place and had to uninstall and restore (see
  `MIGRATION-signing-key.md`), and any install that never moved is still
  trusting a key an attacker can hold. Rotation protects the users you have not
  met yet — so it is a release-boundary decision, never a surprise fix.
- `apk-build/signing-identity.txt` records the fingerprint of the key that
  releases must be signed with, and `build.sh` refuses to finish when the built
  APK disagrees. That is what makes a restored-but-burned key, or a
  regenerated-on-a-fresh-machine key, fail loudly at build time instead of
  looking like a corrupt download on somebody's phone. `HS_ALLOW_OTHER_KEY=1`
  overrides it, and should only ever appear next to a documented rotation.
- Proof-of-rotation (APK Signature Scheme v3 `SigningCertificateLineage`, which can
  let an app change keys without a reinstall) was tried for v1.42.0 and rejected.
  build-tools 34 accepts a two-signer invocation where both keys use the same
  alias, exits 0, and produces an APK whose only surviving signer is the OLD one
  (`verify -v`: v2 true, v3 false) — a "successful" build that quietly undoes the
  rotation. `apksigner rotate --in <apk>` then throws an NPE, so there is no way to
  confirm a lineage from here. Do not attempt this without a device to check on.
- Publishing requires an explicit ask — a repair task is not a publish.
- `NOTES.md` is the handoff memory: a version entry without its test counts and
  ship state is an incomplete record.
- **Every fix is general-purpose: it targets a class of problem, never a card.**
  The full rule, and how it is enforced, is in `POLICY.md`. `tests/generic-check.js`
  is the gate — it derives forbidden names from whatever cards are on disk and
  fails the release if one appears in shipped code, prompts or comments.
- Keep the app framework-free and build-step-free — that is what makes it
  portable to any maintainer.
- Model replies render HTML as text (never executed), and API keys never enter
  backup files — both are deliberate safety properties, not bugs.

### If your workspace or platform resets

- The GitHub repo is the source of truth for everything *except* the signing
  key. A fresh `git clone` has the full source, tests, build scripts, the
  published APK and the update channel — but no keystore, and a build without
  one stops rather than inventing an identity. The key is the one thing that
  has to survive independently: `keystore-backup/`, kept offline.
- The SDK, the keystore and the push key are *not* in the repo — reinstall the
  SDK (`setup-sdk.sh`), restore the keystore (see `keystore-backup/README.txt`),
  and re-add a push key to your account.
- In snapshot-based agent environments, local commit hashes can be ephemeral;
  the working tree and `NOTES.md` carry the record. At publish time the tree is
  re-committed (`sync-github.sh` does this) — don't spend time recovering hashes.
