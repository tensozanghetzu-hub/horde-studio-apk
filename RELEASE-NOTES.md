## v1.52.0 — built

**Card HTML keeps its own layout.** Cards that build their look with inline styles
now show it in the chat when the HTML switch is on: colors, gradients, padding,
flex rows, rounded corners and shadows. Every declaration passes a fixed property
list and a value check, and the app rebuilds it, so scripts, web addresses,
extra CSS and fixed placement never run. The text still stays inside its bubble.
**Settings → App updates → Check for update.**

## v1.51.1 — built

**Show a card's own HTML layout in the chat, safely.** A new switch, **Show card
layout in chat (HTML)**, is off by default. It appears on the import review when a
card carries HTML, and in Settings → Generation for a later change. On, the app draws
the card's blocks, tables, lists and pictures from a fixed allow-list. It drops
scripts, styles, frames, links, forms and every event attribute, checks every image
URL, and shows unknown tags as text. Off, the tags show as text as before. The
stored message, the prompt and the export never change. **Settings → App updates →
Check for update.**

## v1.51.0 — built

**A status card above the chat, and timed status effects that count down.** The RPG
ledger now keeps status effects. An approved change can add, set or remove one. A timed
effect loses one turn on each player turn after the turn that set it, ends when no
turns are left, and undo puts the earlier list back with its own countdown. The app
draws a status card above the chat with the level, XP, attributes, skills and effects.
It has three fixed styles: dark, dusk and compact. A card may pick a style name, a
rank badge source and an effect limit through `extensions.horde_studio.status_card`,
but the app draws the card itself and never uses HTML from a card or a model. Turn
the card on in the RPG status sheet; it is off by default. **Settings → App updates →
Check for update.**

## v1.50.0 — built

**Card generators and chat variables work without card-specific code.** A card can
carry `[Create ...]` randomizers, `[[set: ...]]` lines and `{{getvar::...}}` reads.
The app now reads AICC-format cards and rolls their generators once per chat: at
the opening, and when a reply calls a generator the card marks as model-triggerable.
A roll can use weighted options, ranges, pinned fields, repeats and a named variable.
Hidden `[h]...[/h]` results reach the prompt but stay out of the chat bubble. The
markers and variables also work when the card carries no generator definitions: the
missing tag is hidden, the set lines still run, and the variables resolve in the
prompt. **Settings → App updates → Check for update.**

## v1.49.0 — built

**Rin Chat choice lines work as buttons, and a card can use its own system prompt
in one tap.** A card written for Rin Chat can end a reply with lines like
`[[choice: short action]]`. The app now hides those lines at the end of a message
and shows each one as a button under the reply. Tap a button and its text goes
into the message box, ready to edit or send. The stored message does not change.
On the import review and in the character's **System prompt** setting, a card
that carries its own prompt now has a one-tap option to use it. It stays off by
default. **Settings → App updates → Check for update.**

## v1.48.69 — built

**Virtual humans keep their diary and ask for the right camera view.** Two fixes from
upstream Horde Studio 20.0.2 are now in the phone app. First, a virtual human leaves
early enough to reach a diary event such as a shift, stays at that place while the
event runs, and does not wander off just before it starts. Second, a photo they send
now names their current place and activity, and the prompt matches the view the caption
asks for: a mirror selfie, a front-camera selfie, a timer or propped-phone photo, or a
plain personal photo. No mirror selfie is invented at an outdoor place. The rest of
upstream 20 is a desktop rewrite (new Worlds engine, TinyBrain, local speech and guided
setup) and is not part of this app. **Settings → App updates → Check for update.**

## v1.48.68 — built

**Attributes can carry training XP, for cards with an attribute progression system.** The
RPG sheet has a new **Attribute curve** field. A card may give a default through
`extensions.horde_studio.attribute_curve`; new chats from that character open on it. With
a curve set, a training scene can earn an attribute's training XP through an approval
proposal (`attribute_xp`), the same way skill XP works. The app works out the attribute's
level from that XP and the curve and raises the attribute's number when it crosses a
threshold — the AI proposes the training XP, never a new value. Leaving the curve on
`manual` keeps today's behaviour; existing chats do not change. **Settings → App updates
→ Check for update.**

## v1.48.67 — built

**The Skill curve hint now says what it ignores.** The hint beside the Skill curve field in
the RPG sheet now says that `max:` is ignored on the skill curve; use `cap:N` there to set
a top rank. The app still ignores `max:` on the skill curve and the curve gains no per-turn
cap. **Settings → App updates → Check for update.**

## v1.48.66 — built

**RPG cards can give the default curves, and skills can have rank labels and a true top.**
A card may set a default Level curve, a default Skill curve and a default Skill ranks list
for new chats. A chat started from that character opens its RPG sheet on those values,
with tracking still off, and you can edit them in the sheet as usual — an edit stays with
that chat. A skill curve can end in `cap:N` (for example `10,20,40,80,160 cap:6`): rank N
is then the true top, and a skill's XP stops at the total the curve costs to reach it. A
comma list like `E,D,C,B,A,S` shows rank letters and the XP into that rank instead of `Lv`
numbers in the sheet, the review and the export; the model may name a rank letter the app
shows but cannot set one. An unreadable value is ignored and the old defaults stay;
existing chats do not change. **Settings → App updates → Check for update.**

## v1.48.65 — built

**Skills in the RPG status tracker now have levels and XP.** Each skill keeps its own XP.
The app works out the skill level and its next threshold from the skill curve (100 XP per
level by default; change it in the sheet). The sheet shows each skill with a level, a
progress bar, its XP and − / + taps of 10 XP. Write a skill as `Name: 120 XP`. AI
suggestions can now add or set one skill's XP; you review each one before it applies, the
progress log shows it, and Undo takes it back. Old chats keep their skills, each at level 1
with 0 XP. **Settings → App updates → Check for update.**

## v1.48.64 — built

**An install failure now shows the reason.** When Android cannot start the install, the App
updates screen says **Could not start the install** with the reason. It no longer shows the
downloading message. **Settings → App updates → Check for update.**

## v1.48.63 — built

**App updates stop when they hang, and say what happened.** The version check and the download
now have time limits: 2 minutes for the check and 10 for the download. If one passes the
limit, the app stops it and shows a message. The app now checks the version file from the
server and throws away a reply with no version number. It also refuses an update link that is
not http(s) or a plain file name, and any link with `..` in it. The address typed in **Update
URL** is saved before **Check for update** runs. The **Or in browser** button now also appears
when the app can install the update itself. After Install, the app says if it opened the
install settings, started the installer, or failed, and why. **Settings → App updates → Check
for update.**

## v1.48.62 — built

**The Scene bar now stays off single-person cards with mood lists.** A one-person card that
writes its moods as a bulleted or bold list of dialogue examples showed those moods as the
Scene cast, so the Scene bar appeared when only one person was in the card. The mood-list
rule now reads lines the same way as the label scan, with no bullet or bold markup in front,
and checks labels on both sides of a line. Chats with a wrong stored cast re-check when they
open. **Settings → App updates → Check for update.**

## v1.48.61 — built

**Auto-approve, sheet templates and list find for the RPG ledger.** A new **Auto-approve status
changes** switch in the RPG status sheet applies each new AI suggestion at once: every line,
loot included, under the same level curve, per-turn cap and progress log as Apply. Each line
still has Undo. Turn it off to review the next suggestions again; anything already waiting for
review is left alone. Four ready-made templates (Fantasy quest, Sci-fi crew, Modern mystery,
Wasteland survival) fill Attributes, Skills, Inventory and Notes while level, XP and the curve
stay as they are. On a filled sheet the first tap asks for a second tap. A small find box above
Skills, Inventory and Notes shows the matching lines and leaves the boxes untouched.
**Settings → App updates → Check for update.**

## v1.48.60 — built

**The RPG review and status sheet now give you the controls.** In the review sheet, each suggested
line has a tick box and an edit box, and the sheet shows your ledger as it will be after Apply. Untick
a line to skip it; edit a value to change it. Apply changes only the ticked lines with the values you
see. In the status sheet, Attributes numbers and Inventory stacks get − / + steps: each tap edits the
text box and saves it at once. Each line in the progress log gets an **Undo** button: it asks first,
takes the change back off the ledger, marks the proposal `undone` and keeps the reply. A new **Check
my sheet** button closes the sheet and asks the model to review the sheet in a normal reply. Apart
from that note, nothing new goes to the model. RPG suites green. **Settings → App updates → Check
for update.**

## v1.48.59 — built

**The RPG ledger now shows its progress.** A slim strip above a tracked chat shows the level, a
small progress bar and XP toward the next target. Tap it to open the RPG status sheet. A small ×
hides it, and a toggle in the sheet turns it back on. The sheet also gets its own progress bar
under XP. When a level changes, a short toast says so. The review sheet now shows before → after
for XP and attributes. None of this goes into the prompt or a chat row, so the model never sees
it. Also included: held XP now survives Save status, duplicate attributes and skills fold by
case, remove labels have no stray dash, and adding to a decimal attribute says "not a whole
number". RPG suites green. **Settings → App updates → Check for update.**

## v1.48.58 — published

**The card picker now has its drives — the storage access v1.48.57 got you is usable.** v1.48.57 fixed the
grant, but the window then opened on its title and the **Storage** breadcrumb with nothing under it and
nothing to press: the drive list was built by listing `/storage`, and from Android 11 on that folder cannot
be listed by an app — even with All files access the call comes back empty, so the list had no rows. The
drives now come from the app's own external folders, which need no permission and report one entry per
mounted volume: **Internal storage** and every SD card appear as rows you can open, and the folders and
cards below them list as before. A phone that reports no storage at all now says so in the window instead
of sitting empty, and a grant that lands after the window opened re-reads the drives. Card picker suite
45/0. **Settings → App updates → Check for update.**

## v1.48.57 — published

**The storage permission Android actually offers — so the card picker can list your files again.**
v1.48.56 shipped the picker window, but on a current phone it opened on "this phone has not given the
app access to its storage" with a **Grant storage access** button that could do nothing: the app asked
for `READ_EXTERNAL_STORAGE`, and from Android 13 that permission no longer exists for files. No dialog
appeared, and Settings showed no entry to turn on. The real switch is **All files access**
(`MANAGE_EXTERNAL_STORAGE`), which the app now declares; `READ_EXTERNAL_STORAGE` stays for Android 12
and lower. **Grant storage access** now opens Horde Studio's own All-files-access screen, and the
picker re-lists the drives the moment you come back from it with the switch on. The window also no
longer throws you out to Settings the instant it opens: an ungranted phone sees the notice with both
buttons (**Grant storage access**, **Open system settings**) and stays in the app until you press one.
Start-up stops asking for the dead permission on Android 11+, so no more prompt that can never be
answered. Card picker suite 45/0. **Settings → App updates → Check for update.**

## v1.48.56 — published

**The picker window now sees every card — on every drive, with the access it needs.** v1.48.55 shipped the
in-app window but it could go two ways wrong in the field: the storage read access the window needs not
being granted (the window then lists nothing, which looks exactly like "no cards"), and cards kept on a
memory card, which the window could not reach because it was confined to the one internal root. The window
now **opens on the drives** — Internal storage *and* every mounted SD card, listed by the bridge and shown
as top-level rows — and **asks for storage access when it opens**, before listing anything. On denial the
window explains it in its own body and offers **Grant storage access** (the system dialog comes back, and
the drives re-list the moment access lands) and **Open system settings** for the long way around; nothing
silently shows an empty list. The listing itself still shows every file in every folder — `.json` and
`.png` cards were never filtered out — and Import, the per-card prompt, the bulk path and the fallback for
older APKs are unchanged. New drive/permission coverage in `tests/card-picker-test.js` (45 checks). **Settings
→ App updates → Check for update.**

## v1.48.55 — published

**"Import multiple card files" now has its own picker window — the system file dialog cannot be relied on for a
multi-select.** v1.48.52 shipped the batch queue and v1.48.53 fixed the picker input, but some Android WebView
builds ignore `multiple` outright, so the platform picker hands back exactly one file no matter what. Per the
player's request, the action now opens **a window of the app's own**: a checkable list over the phone's internal
storage (folders first, a breadcrumb to move through the folders, a check ✅ on every file you want, **Select
all** for the visible files), and an **Import** button that hands every checked file to the familiar per-card
accept prompt, one by one, in the order checked. The window runs on two new native bridge jobs — `listFiles` and
`readFileBytes` — confined to the shared-storage root, with `READ_EXTERNAL_STORAGE` requested at runtime; files
come back as real `File` objects, so the existing card reader and the bulk path are untouched. Cancel still stops
the batch with a report, a file that itself holds several cards keeps the bulk import, and the summary counts
cards and files. An APK whose native bridge predates the window falls back to the system picker inside one action
with the add-more pause, so nothing breaks. New suite `tests/card-picker-test.js` (36 checks) drives the real
window against a stub DOM and bridge. **Settings → App updates → Check for update.**

## v1.48.54 — published

**"Import multiple card files" now works regardless of the phone's file picker.** v1.48.52's batch logic
was correct and v1.48.53 fixed the picker input (attached to the document, `multiple` set as a content
attribute) — but some Android WebView builds ignore `multiple` even on a properly attached input, and
the picker then returns one file no matter what, so the action could not get past the platform. The
action now **never depends on multi-select support**: it still tries the multi picker first, and when
the queue drains it pauses at an **"Import more card files?"** sheet — **Add another file** keeps the
*same* action going with another picker (one file at a time, which works on every device), **Done**
finishes. On phones whose picker does allow multi-select, everything is picked at once and the sheet
just closes the run. Cancelling a card pauses the run instead of ending it, and the summary counts
every file across the whole action. The batch suite is now 48 checks, including the cancel-then-
continue path. **Settings → App updates → Check for update.**

## v1.48.53 — published

**Fix: "Import multiple card files" now actually lets you select more than one.** The batch import
in v1.48.52 was correct in its logic, but the Android WebView file picker ignored the `multiple`
attribute when the input element was created and clicked without being part of the page — every
selection came back as a single file, so the queue only ever had one card. The picker input is now
attached to the document before it is clicked and carries `multiple` as a content attribute in
addition to the property, which is what the system picker honors; the input is removed again once a
selection lands. A new test drives the real `pickFile` against a stub DOM and pins both the
attachment and the content attribute, alongside the existing 41-check batch suite. **Settings →
App updates → Check for update.**

## v1.48.52 — published

**Import several character cards at once — one picker, the usual prompt, accepted one by one.** A new
**"Import multiple card files"** action beside "Import character card" in the Cast menu opens the file
picker with multi-select on: pick as many card files (`.json`/`.png`) as you like at once, and the app
queues them. Each file gets the exact per-card Import prompt the single import shows — persona
preview, lorebook and intro notes, Cancel/Import — in the order picked, each labeled with its place in
the run ("card 2 of 4"), so you accept them one by one without running import per file. The batch
navigates to the character list once at the end and toasts the count. **Nothing is guessed or
silently dropped:** cancelling a card stops the batch and reports how many files were left, writing
nothing; a file that cannot be read fails the run with the usual error without touching the files
after it; and a picked file that itself holds several cards keeps the existing bulk-import path, with
the queue continuing to the next file. New suite `tests/card-batch-import-test.js` 32/0; full sweep
green. **Settings → App updates → Check for update.**

## v1.48.51 — published

**A refusal now holds for the whole chat that made it.** The v1.48.48 rule drops a proposal naming a
deed the player already refused — but it reads the same `declined` list the prompt is built from, and
that list was capped at **five**. In a chat that refuses more than five distinct deeds, the oldest
refusal aged off the list: the filter could no longer see it and the model was no longer told not to
offer the deed. A round-56 live export measured exactly that — six dismissals in one chat and the
ice-bridge refusal was evicted at the old bound. v1.48.51 raises the bound to **50**, as a named
constant `RPG_DECLINED_CAP` (exported as `API.rpgDeclinedCap`) instead of a magic literal. Still
bounded, so the ledger cannot accrete prose forever, but no chat refuses fifty distinct deeds, so a
refusal holds for its chat. `tests/rpg-status-test.js` checks the round-56 case itself: the oldest of
six refusals — the one the old cap evicted — is still enforced by the filter and still named on the
REFUSED line; sixty declines hold exactly fifty, with the entry at the eviction edge still held. The
mutation harness's two stale anchors were refreshed with the source. **Settings → App updates →
Check for update.**

## v1.48.50 — published

**Replace a character card in place, so a running chat continues on the fixed card.** The round-55
answer to "can I upload a card over another" was no — import always creates a new character with a
fresh id, so a fixed card re-imported beside the original left an open chat bound to the old card.
v1.48.50 adds the in-place counterpart. A new **"Replace with card file…"** action sits beside Export
and Duplicate in the character menu: pick the fixed card (the same `.json`/`.png` reader import uses),
preview, confirm, and the fixed card's content lands **on the character the chat is already using, by
the same id** — so the chat and its messages stay bound and the next reply runs on the fixed card,
with no restart and no new chat. The merge is deliberately split: the card's **authored content**
(name, persona, scenario, greeting, examples, post-history, lorebook, alternate intros, avatar/images,
the card's system prompt, tags, directives) is replaced; your **identity and runtime state** are kept
— the id, the created date, the portable-human settings, the character's internal state, your
expression portraits, your per-character temperature/maxTokens, and your system-prompt choice. A file
holding several cards is refused (never guessed), Cancel writes nothing, and a busy guard waits for an
in-flight reply. New suite `tests/card-replace-test.js` 29/0; card suite + `rpg-status-test` +
`diagnose-test` all green. **Settings → App updates → Check for update.**

## v1.48.49 — published

**The measurement that tells a filter failure from a list that was empty when the filter ran.** v1.48.48 built the
refused-deed filter; the round-54 live run (`refusedHit 1`, row 81) missed it. The round-55 diagnosis proved the
filter logic is correct — a replay of the export's own action sequence through the real `rpgDeedRefused` matches at
row 81, the dismiss writes the refusal, `declined` is preserved through every normalization and persistence path,
and the ask and the filter read the same `session` object — so the miss is a **session-state divergence on the
device**, not a filter bug. The gap was also a measurement gap: the export snapshots `declined` only once, at export
time, so `refusedHit` could not say whether the refusal was in the list when the filter ran. v1.48.49 closes it.
Every reply (ledger on) now stamps `msg.rpgDeclinedSnap` — the refused list **as this turn's filter read it**, the
reasons joined and each truncated to 60 chars. `refusedHit` is unchanged and stays the headline, but it is now split
by what the row's own snapshot says: **`refusedFilterMiss`** (the deed *was* in the snapshot — a genuine filter
miss) and **`refusedAbsentAtTime`** (the deed was *not* yet in it — the refusal had not reached the list, so the
filter correctly let it through and the divergence is upstream of the filter). The membership check mirrors
`rpgDeedRefused` (exact or containment ≥25 chars) so a deed longer than the 60-char snapshot truncation is not
false-negatived; rows written before this build land in neither half. The snapshot is read-only — it changes nothing
about the ledger, the offer, the tap or the filter; it only makes the next export able to say *which* half a missed
refusal is. `diagnose-test.js` 163/0 (6 new). **Settings → App updates → Check for update.**

## v1.48.48 — published

**The one fix the last export justified, and it is enforced before the offer rather than after.** The round-53
`.hordiag.md` export (app 1.48.47, 104 replies) measured the four pre-registered targets and found exactly one genuine
defect: `refusedHit 1` — row 81 re-offered a deed the player had already tapped **refuse** on. The app has told the
model to "close a refused deed in every form" since v1.48.46, and the model still let one slip through, because that
instruction is model behavior and models drift. v1.48.48 stops the slip in code. A new matcher, `API.rpgDeedRefused`,
compares a proposal's deed reason against the player's own `declined[]` list **by the deed, never the amount** — so a
deed re-priced at another number is still the same offer and is still caught — normalized, matching exactly or by
containment with the contained string ≥25 chars (catching a restatement of the same deed, not a short fragment and not
a genuinely new deed). At the pending-proposal site in `app.js`, a matching proposal is dropped: it is never stored as
pending, never shown, the reply still reaches the player, `msg.rpgRefusedFilter` records what was held, and a toast
says "A deed you refused was not offered again." This holds **the tap the player already gave** — the app makes no new
decision for them, it simply refuses to re-present a deed they already declined. It converts `refusedHit` from
"detected after the fact" to "prevented before the offer." Battery green with a new `rpgDeedRefused` test battery;
`rpg-status-test.js` /0, `diagnose-test.js` 157/0, mutation 295 killed / 0 survived / 0 anchors lost.

**Settings → App updates → Check for update.**

**The ask is unchanged from v1.48.47** — the model is still told, in its own terms, that every kill is scored, that a
story-established level-difference rule is applied and named (creature level anchored to the story's own zone
establishment), that loot goes in the bag, and that a refused deed is closed in every form. v1.48.48 adds the code
that makes the last of those hold even when the model drifts. The app still decides nothing: it instructs, and the tap
is still the only thing that moves XP. **Settings → App updates → Check for update**.

## v1.48.47 — published

**A dead-code fix from a linter sweep.** v1.48.46's release round came with a tooling survey of the shipped codebase
(oxlint, the current JS linter pick). Of its 416 findings, the bulk were intentional test-harness patterns and
short-circuit guards; one was real. In `app.js`, the chat-import row builder assigned `rpgStatusProposal` **twice**:
the first assignment was silently shadowed by the second, which already contained the identical clamp plus the
applied/dismissed state fallback. The first was dead weight in the shipped path — and a trap: an edit to it would
look live and never reach the restored rows. The shadowed line is removed. Behavior is unchanged (the surviving
definition is a superset of the removed one), which the battery confirms: **no test changed**, all green,
`rpg-status-test.js` 315/0, `diagnose-test.js` 157/0, mutation 295 killed / 0 survived / 0 anchors lost.

**What the sweep did NOT find, stated honestly:** no app-code bug beyond this. The `eval` calls are the test harness
loading source into a sandbox; the control-character regexes are deliberate scrubbing; the `no-unused-expressions`
hits are `global.Logs && Logs.push(...)` guards. The sweep is worth keeping in the round loop — it cost 64 ms and
found one real defect in a code path no measurement had touched this session.

**Settings → App updates → Check for update.**

**This one changes the ask** — v1.48.46 carries the player's four targets in the prompt the app sends: every kill
counts, a story-established level-difference rule is applied and named (with the creature's level anchored to the
story's own zone establishment), loot goes in the bag, and a refused deed is closed in every form. The app still
decides nothing: it instructs, and the tap is still the only thing that moves XP. **Settings → App updates → Check for
update**.

## The creature's level is read off the story, not chosen — and when the story has none, the row says so

**What changed.** v1.48.45 told the model to apply a level-difference rule and name it in the row's reason. The
player's clarification sharpened the missing half: *how* the creature's level is determined. The ask now says —
`The creature's level is what the story has established, not a number you choose: a zone the story names with a level
range (a level 20 dungeon whose monsters are levels 20-30) fixes the level of the creatures in it, so take the mob's
level from that range; when the story establishes no level for the creature or its zone, price the kill by the rank
table and say in the row's reason that no level was established, so no row ever rests on a level the story did not
give.`

**Why this is the whole of what the app can do, and why that is enough to try.** The app cannot know a creature's
level, cannot correct the model's invention, and will not veto a proposal — the standing rules. What it can do is
(a) state the character's level as fact, which the ask already prints; (b) anchor the mob's level to the story's own
establishment, so the model reads a zone's level range instead of inventing a number; and (c) make the basis visible —
the row names the rule it applied, or that no level was established — so a wrong inference is checkable in the export
and correctable with one tap, instead of silent. The player has said this is a story following game mechanics to some
degree, not a game: the design goal is the inference being anchored and visible, not perfection.

**Measurement.** The pre-registered table from v1.48.45 stands unchanged and is judged on the next export: the level
target reads from the transcript — kills of far-below-level creatures propose reduced or zero XP, the row's reason
names the rule or states that no level was established, and no row rests on an invented level.

**Gates:** `rpg-status-test.js` 312 → **315/0** (three new pins on the anchoring and the fallback),
`rpg-progression-test.js` 63/0, `diagnose-test.js` 157/0, `version-consistency-test.js` 30/0,
`card-rpg-doc-test.js` 130/0, `tools/mutation-check.py` 294 → **295 killed / 0 survived / 0 anchors lost** (one entry
for the new sentence), battery 146/0, manifest 250 / 1.48.46.

## Four sentences for the player's four targets, and the measurement they will be judged by

**What changed, in the ask (`api.js`, `rpgStatusPrompt`).** The model was already told to propose on scored events,
and the card already says "whenever an event grants exp, propose the gain" — but four rounds of exports measured the
model skipping them anyway. So the ask now says it plainly:

- **Every kill counts.** `A kill is always one of those events where the rules state a number: every opponent this
  reply kills, defeats or routes earns the XP the card's table grants for its rank, and the proposal for it goes in this
  reply — a kill narrated with no block beside it is a kill the ledger never heard about.`
- **The level-difference rule.** `If the story's rules make a level difference diminish or void a kill's XP — as when
  the character is far above the creature's level — apply that rule to the amount you propose, and name the rule you
  applied in the row's reason so the player can see what you read.` The app cannot know a creature's level; the model
  applies the story's rule and the row names it, which is the only place that judgement can live without the app
  inventing narrative facts.
- **Loot in the bag.** `When the player loots a body, chest or cache and the prose establishes an item taken, that item
  is its own inventory change in the same block, with the count the prose states.`
- **Refused deeds closed in every form.** The refusal echo now ends `re-pricing it at another number, or carrying it
  inside a larger row, is the same offer: do not propose that deed again in any form.` **The honest limit:** the app
  cannot hold a refusal — that is the standing rule, no app code decides or vetoes a proposal — so this is instruction
  plus detection. The report's `refusedHit` names any re-payment, and the tap still decides.

**Pre-registered measurement (baseline from the round-46 to round-49 exports, judged on the next export):**

| target | baseline | success on the next export |
| --- | --- | --- |
| kills count | cards on ~30% of replies; kills narrated without a block | `withBlock` at ≥ 50% of replies, and approved awards ≥ 2× the 27-per-100 baseline |
| loot in the bag | inventory proposed on 2 of 22 cards (~9–18%) | `byField.inventory` ≥ 30% of cards that offered a field |
| refused deeds not re-paid | 1 re-payment in ~40 replies after the refusal | `refusedHit` 0 |
| level-difference rule | not established in the card; no instruction to honour it | kills of far-lower-level creatures propose a reduced or zero amount, and the row's reason names the rule (read from the transcript) |

If a target does not move, the next lever is named in advance: the card's own `post_history_instructions` — the ask
instructs, but the card's rules are where the model's scoring habits live, and the card is the player's to edit.

**Gates:** `rpg-status-test.js` 307 → 312 (five new pins, one moved), `rpg-progression-test.js` 63/0,
`diagnose-test.js` 157/0, `version-consistency-test.js` 30/0, `card-rpg-doc-test.js` 130/0,
`tools/mutation-check.py` 294 killed / 0 survived / 0 anchors lost (one anchor moved with the refusal sentence),
battery 146/0, manifest 249 / 1.48.45.

## The refusal check counted the payment the player made in good faith, and the stamps were there to tell it apart

**What the round-49 export measured.** 100 replies, 32 cards, 27 approved for 890 in total, 2 dismissed — and the
v1.48.43 bullet fired as `2 awards in this chat sit on a deed the player refused earlier (rows 56, 81)`. One of those
two rows is not what the bullet is about. Row 56 is the ice-bridge beast's **first** payment, approved at turn 111;
the refusal was recorded at reply 57, twenty-four replies later; row 81 is the payment that actually landed after the
refusal. The check matched every approved award against the session's *current* declined list and never asked which
came first — so it counted a legitimate payment as a refusal that did not hold.

**The fix, and the bug it exposed on the way.** Both stamps are the session's `messageCount` at the moment of the
action — the award's `at` is written by `rpgAwardOf` at approval, the refusal's `at` at dismissal — so they compare.
`diagnose.js` now counts an award only when `awardAt >= declinedAt`, and stays quiet when the timing is missing
rather than accuse. Along the way the check found that the row's `awardAt` field read `at` off the *normalized*
award, and `rpgAwardIn` drops `at` — so the field had been null on every row since it was added. It now reads the raw
stored award, and the field travels into the machine block beside `decAt` so a second pass can re-derive the same
comparison without parsing prose. Three new pins (an award before the refusal is not counted; a refusal with no `at`
stays quiet; the machine block carries the award's turn) alongside the four from v1.48.43.

**Also measured this round.** The repeat mark fired five times (rows 84, 94, 95, 97, 98; two awards approved on
marked replies) — the instrument is now exercised on real data repeatedly. Loot offered on 4 of 22 cards (~18%, up
from ~12%), still model-side, still nothing the app should force.

## The player's refusal was a line in the prompt, and the ledger moved on the deed anyway

**What the round-48 export measured.** 86 replies, 25 cards, 21 approved for 690 in total and 2 dismissed. The
ice-bridge beast — refused at reply 57, with `REFUSED BY THE PLAYER, do not offer again in this chat: +40 XP for
Slaying a four-legged pale blue-furred beast on an ice bridge over a chasm` carried in the ask from reply 58 onward —
was **proposed again, byte-identical, at reply 81, and approved**: `+40 XP "Slaying a four-legged pale blue-furred
beast on an ice bridge over a chasm" · turn 161 → 650 XP · level 33`. The deed group is now rows [56, 81] — the same
double-payment shape as §54's 36/49, except this time the ledger moved on a deed the player had explicitly declined,
twenty-four replies after the refusal. The refusal echo is the only prompt sentence carrying the player's judgement
about a specific deed, and it is advice to the model, not a rule the app enforces: nothing in the app can hold a
refusal, and the standing rule is that nothing will — no app code decides or vetoes a proposal.

**The change.** `diagnose.js` now cross-checks every approved award's deed against the session's own declined list and
prints, when they match: `N awards in this chat sit on a deed the player refused earlier (rows …) — the ask carries
REFUSED BY THE PLAYER for it, and the model offered the same deed again; the tap paid it, because a refusal is a line
in the prompt and nothing in the app holds it`. Counted and reported only — nothing is withheld, refused or decided,
and the tap remains the only thing that moves XP. The count travels into the machine block as `refusedHit` /
`refusedRows`.

**Also measured this round, both confirming shipped behaviour.** The repeat mark fired in the wild for the first time:
reply 84, one lifted sentence, one award approved on top of it — the v1.48.41/1.48.42 instrument doing its job on real
data. And the loot rate held at model-side: inventory offered on 2 of 16 cards (one of them the marked reply's own
loot deed), the same ~12% as the previous two exports. Four pins in `diagnose-test.js` (the award is named with its
row; the count reaches the machine block; a deed never refused does not trip it; a *dismissed* award on a refused
deed is not counted as an approval) and one mutation entry.

## The reach sentence was gated on the mark existing — and the one chat that needed it had no mark

**What the round-46 export measured.** 65 replies, 17 blocks, 14 approved for 480 in total and **1 dismissed** — the
ice-bridge beast the ledger had already paid at turn 111 (+40 → 440 XP), offered again on the next reply, and refused;
the `REFUSED BY THE PLAYER, do not offer again in this chat` line carried forward and the deed was never re-offered
(0 further offers of it in the eight replies that followed). `deedReps` holds the same three groups as before —
goblins at replies 8/9/10/13, ice humanoid 27/50, chitin creature 36/49 — and the mark count is **0**, so the deed
bullet correctly reads *"none of them carries the app's repeat mark, so on what this file can see these are separate
events wearing one label"*. That claim is honest, but it was printed **without the sentence that gives it its bound**:
the reach clause lived inside the bullet gated on `st.repeated`, and with zero marks that bullet never ran, so the
report said "separate events" with no way for a reader to know the mark could not have seen a lift older than 12
replies. The blind spot was the point of the sentence, and it was invisible in the one case it was built for.

**Two things were verified before anything was changed.** First, the v1.48.41 instrument itself: the mark computation
was **replayed over the real transcript** — the same `repeatedBeats` + `loopAssessment` over a sliding 12-reply window
— and agreed with the export exactly (0 marks; the transcript genuinely has no reply lifting a scene beat from the
twelve before it, including the 36/49 pair, which is thirteen apart and correctly outside the reach). The instrument
from last round works on real data; this round is not a repair of it. Second, the fix is report-only: the ask a phone
sends on v1.48.41 and on v1.48.42 is the same string, which is what the round-45 fingerprint check confirms.

**The change.** `diagnose.js` gains a second branch: when `st.repeated` is 0 and the chat has repeated deed groups, the
report prints `0 replies in this chat carry the repeat mark; the mark looks back 12 replies, so a lift older than
that was never in front of it — a repeated deed above with no mark is either a separate event or outside that reach,
and only the prose on those replies says which`. The marked case is unchanged, and a chat with no deed groups and no
marks stays quiet. Two pins in `diagnose-test.js` (the reach prints in the zero-mark case; it stays silent when there
is nothing to bound) and one mutation entry (`if (!st.repeated && st.deedReps && st.deedReps.length)` → `if (false)`
must fail the suite).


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
