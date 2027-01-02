# Horde Studio Mobile — release notes

## v1.52.0 — built

**Safe inline styles for card HTML.** No card names and no card-specific code.

1. `js/safehtml.js` reads a `style` attribute into a fixed property list, checks
   every value and rebuilds each declaration in a canonical form. The raw style
   text is never kept. Properties: `display`, `position` (`relative`/`absolute`
   only), `top`, `right`, `bottom`, `left`, `flex`, `flex-direction`,
   `flex-wrap`, `align-items`, `justify-content`, `gap`, `margin` + sides,
   `padding` + sides, `width`, `height`, `min-width`, `max-width`, `min-height`,
   `max-height`, `box-sizing` (`border-box`), `overflow` (`hidden`/`visible`),
   `border-radius`, `border` + sides, `background` (color or `linear-gradient`),
   `background-color`, `color`, `font-size` (8–48px, 0.5–3em, 50–250%),
   `font-weight`, `font-style`, `line-height`, `letter-spacing`, `text-align`,
   `text-transform`, `white-space`, `text-shadow`, `box-shadow`,
   `vertical-align`, `opacity`. Colors: `#hex`, `rgb()`/`rgba()`,
   `hsl()`/`hsla()` with plain numbers, or a short named list. No `url()`,
   `var()`, `expression()`, `!important`, custom properties, fonts, transforms,
   animations or `position: fixed`/`sticky`. Limits: 24 declarations per
   element, 160 characters per value; a duplicate property keeps the first
   allowed value. Unknown or bad declarations are dropped one by one.
2. `css/app.css` makes `.mtext.hsc-html` the positioning box and clips overflow,
   sets `border-box` on the message and its descendants, and caps every
   descendant at `max-width: 100%` so a card's own sizes cannot push the bubble
   sideways.
3. Tests: `tests/safehtml-test.js` now has 78 checks, adding the style
   allow-list, colors, gradients, shadows, limits, `url()`/`expression()`/`!important`
   rejection and the class/event mix. Six mutation entries cover the style
   checks. The version is 1.52.0 / apkCode 278.

## v1.51.1 — built

**Safe card HTML in the chat, behind a switch that is off by default.** No card
names and no card-specific code.

1. `js/safehtml.js` is the renderer. `SafeHtml.hasMarkup(text)` reports whether the
text holds an allow-listed tag; `SafeHtml.render(el, text)` clears `el` and draws
real nodes with `createElement`, `createTextNode` and `setAttribute` — it never
uses `innerHTML`, `eval` or `new Function`. Allow-listed tags: `p`, `br`, `div`,
`span`, `b`, `strong`, `i`, `em`, `u`, `s`, `small`, `sub`, `sup`, `hr`, `h1` to
`h4`, `ul`, `ol`, `li`, `blockquote`, `code`, `pre`, `table`, `thead`, `tbody`,
`tr`, `th`, `td`, `details`, `summary`, `img`. Link, form, button, input, select,
`link`, `meta`, `base` and `embed` tags are dropped with their text kept; `script`,
`style`, `iframe`, `object`, `svg`, `math`, `video`, `audio`, `canvas`, `template`,
`noscript`, `textarea`, `title`, `head` and frame tags are dropped with their
content. An unknown tag is shown as text. Attributes allowed: `class` from the
fixed list (`hsc-center`, `hsc-right`, `hsc-small`, `hsc-muted`, `hsc-frame`,
`hsc-card`, `hsc-indent`, `hsc-nowrap`), `title`, `alt`, `width`/`height` on `img`
(1–2048), `colspan`/`rowspan` on cells (1–8), `open` on `details`. All others are
dropped, including every `on…`, `style`, `id` and `name`. `img src` allows only
`http(s)://` and `data:image/` png, jpeg, webp or gif. Limits: depth 32, 500
elements. A failed draw falls back to plain text.
2. `views.js` keeps the normal markdown path when the switch is off. On, a message
whose shown text has markup becomes a slot carrying the escaped text
(`data-sh-html`, `data-sh-text`); `hydrateCardHtml` fills it with safe nodes right
after the thread HTML lands, in `Views.thread`, `Views.refreshMessage` and
`Views.appendMessage`. The streaming update in `app.js` uses `SafeHtml.render` too.
`index.html` and `sw.js` load the module; `css/app.css` styles the fixed classes.
3. `store.js` adds `renderCardHtml: false`. `views.js` adds the Settings →
Generation switch. `app.js` offers the same switch on the import review when the
card's greeting, persona or scenario holds allow-listed tags; it starts off and
saves the app setting only when the player turns it on and imports.

Tests: `tests/safehtml-test.js` (allow-list, blocked tags, attributes, image
sources, entity tricks, broken tags, limits, fallback, 59 checks) and
`tests/safehtml-view-test.js` (switch, slot hydration, fallback, wiring, 26
checks). Eight mutation entries cover the renderer and the chat hook. The version
is 1.51.1 / apkCode 277.

## v1.51.0 — built

**Status effects in the ledger, a safe status card above the chat, and a countdown that
survives undo.** No card names or card-specific code: every rule is generic ledger and
view code.

1. `api.js` keeps status effects in the chat ledger (`rpgStatus.effects`, cap
   `effectLimit` default 6, set by `extensions.horde_studio.status_card.effect_limit`)
   and accepts `effect` add/set/remove changes from `<rpg_update>`, approved or refused
   like any change and reversible with Undo. `rpgEffectsList` trims and folds names,
   keeps a whole-number turn count from 1 to 999 and the countdown anchor `at`.
2. Timed effects count down by player turn. `rpgTurnCount` counts player messages in
   the transcript; `rpgEffectsAt` derives the turns left; `rpgEffectsReconcile` (inside
   `rpgLedger`) drops spent effects and anchors a legacy timed effect. The stored effect
   keeps its total and anchor, so a read never counts a turn twice and a deleted turn
   gives the time back. Approvals anchor new turns through `opts.turn` from
   `applyRpgProposal`; `rpgUndoSnap` / `rpgUndoUpdate` keep and restore the anchors.
   The view, the prompt, the progress bar and the card all show the turns left.
3. The status card is a fixed view. `rpgStatusCard` turns the ledger view into plain
   data; `Views.rpgCard` draws it in `dark`, `dusk` or `compact` (unknown names fall
   back to dark) with fixed HTML and escapes every string. A card can set `style`,
   `rank_source` (`level`, `level_table`, `none`) and `ranks` rows (`{minLevel, label}`)
   under `extensions.horde_studio.status_card`; a new chat inherits them with tracking
   still off. The RPG status sheet has style and rank controls and a **Show status card
   above chats** switch, off by default (`Store.DEFAULTS.rpgCard`).

Tests: `tests/rpg-effects-test.js` (ledger, parser, apply, prompt, undo),
`tests/rpg-status-card-test.js` (card fields, validation, badge rule, card data and
source checks), `tests/rpg-effect-turns-test.js` (anchor, countdown, expiry, ledger
reconcile, undo) and `tests/status-card-view-test.js` (renders `Views.rpgCard` against a
stub DOM: switch, style class, escaping, turn countdown, hide button). Fifteen mutation
entries cover the ledger, countdown and card view. The version is 1.51.0 / apkCode 276.

## v1.50.0 — built

**Card generators and chat variables, with no card names in the code.** Cards in
AICC format can carry `data.generators`; the app now reads them, rolls them once
per chat and keeps their values for the prompt.

1. `js/generators.js` is the whole engine: `normalize`, `fromCard`, `find`, `roll`,
   `parseTag`, `rollTag`, `applySets`, `expandGreeting`, `expandText`,
   `expandReply`, `forDisplay`, `forPrompt`, `replaceVars`, `getVar` and
   `varsFromMessages`. Options are weighted (a zero weight never rolls), ranges
   follow their step and unit, a tag may pin a field, repeat with `xN` and store
   with `as=var`; `quiet` stores without printing. `[h]...[/h]` is hidden in the
   chat view and unwrapped in the prompt. A missing definition hides its tag, so
   the card's fallback text remains.
2. `store.js` reads AICC cards (`spec: "aicc_card"`) into a character: description,
   persona parts, scenario, greetings, dialogue examples, prompts, lorebook and
   generators. V3 `extensions.generators` is read too. `blankCharacter` keeps an
   empty `generators` list and `newSession` starts with `vars: {}`.
3. `app.js` expands the greeting and every alternate greeting when a chat opens,
   and saves each take's rolled values (`genVars`, `altVars`). A reply expands its
   model-triggerable tags before it is saved. `App.syncGenVars` rebuilds
   `session.vars` from the messages after open, save, edit, delete and swipe, so
   `[[set: ...]]` lines follow the transcript. The import review shows how many
   generators the card carries, and the import note says when marker text exists
   but no definitions came with the card.
4. `api.js` resolves `{{getvar::...}}` in every macro call and prompt path, passes
   the session through, and replaces tags with their values without the hidden
   markers in the prompt. `views.js` cleans the displayed text in `shownText`, so
   the stream and the saved bubble both hide markers and `[h]` blocks. `index.html`
   and `sw.js` include the new module.

Tests: `tests/generators-test.js` has 41 checks (markers without definitions,
weights, ranges, pinned fields, repeats, `as=`, `quiet`, model triggers, AICC
import, chat rendering and prompt integration). Eight mutation entries were added.
The version is 1.50.0 / apkCode 275.

## v1.49.0 — built

**Rin Chat choice lines and a one-tap card prompt.** A real card posted for Rin Chat
(V3, 46 lorebook entries) imported cleanly but showed `[[choice: ...]]` lines as raw
text: its system prompt asks the model to close a reply with two or three such lines,
and Rin Chat turns them into buttons. The app now does the same at display time.

1. `Views.splitChoices` reads complete `[[choice: ...]]` lines at the end of a message
   (any case, spacing around the colon, blank lines between them). It returns the
   prose without those lines and the choice texts in order. A trailing line still
   being streamed (`[[choice: ...` with no closing brackets) is hidden until it
   closes. A choice line anywhere else in the reply stays prose. `messageHtml` shows
   the choices as chips (`data-act="choice"`) under the reply; the app's thread click
   handler fills `#input` with the text, fires `input` so the box resizes, and focuses
   it. It does not send. Stored text, alts, prompt and export are untouched. Own
   bubbles are left alone. 26 checks in `tests/choices-test.js`.
2. `Store.applyCardPromptChoice(c, on)` sets `systemPromptSource = 'card'` only when
   the switch is on and the card has a prompt. The import review shows a toggle
   (`#imp-use-card`) when the card carries a system prompt, off by default; Import
   applies it before saving. The editor's **System prompt** group shows a
   `Use the card’s own prompt` chip (`data-act="sys-use-prompt"`) while the card
   prompt is not in use; tapping sets the segment to the card's and hides the chip.
   Editor smoke test gained 3 checks. Four mutation entries added.

**What the fixer can use from this.** The card was not broken and needed no edit.
Its own `system_prompt` already asks for the choice lines, and the importer kept
every field: nothing was lost (including `extensions.depth_prompt` and the
greetings, which this app keeps but does not apply). The two things that were
missing were on the app side: it showed the marker text raw, and the card's prompt
needed a settings trip to switch on. Both have a one-step path now.

* To get the buttons: keep the `[[choice: ...]]` lines in the card and in its
  prompt; do not rewrite them as bullets or plain text. Each line must be on its
  own line at the **end** of the reply, with both closing brackets `]]`. A line in
  the middle of a reply stays prose on purpose, and a half-streamed line shows no
  button until it closes.
* To turn the card's prompt on: use the **Use the card's own system prompt**
  switch on the import review (off by default), or the `Use the card’s own prompt`
  chip in the character's **System prompt** section. `Both` is still there for a
  card that adds to the global prompt without replacing it.
* If a card keeps its choice rule only in `depth_prompt` (or in a greeting that
  is group-only), this app does not apply that text. Move the rule into
  `system_prompt`, or into an authoring field, and say so in the import note.
* The stored reply, alt intros, exported card and prompt are never changed: the
  split happens when the bubble is drawn. Tapping a button fills `#input` for
  editing and does not send the message.

`CARDS.md` has a new section, **Choice lines for Rin Chat cards**, with the same
rules for card authors and fixers, and `tests/choices-test.js` now also reads the
doc to keep the guide from drifting away from the code.

## v1.48.69 — built

**Upstream review: Horde Studio 20.0.2 (published 2026-12-31).** Upstream shipped
18.3.7, 18.3.8, 20.0.0, 20.0.1 and 20.0.2 since the last port (18.3.6, v1.23.0).
20 replaces the application tree with a modular desktop rewrite: new Worlds engine
(room plans, live maps, NPC plans, TinyBrain 3), local Kokoro/Ming speech, guided
setup, themes, and bundled human Ren. Those need a host process or are desktop-scale,
so they are not ported. Two phone-sized fixes map onto `vhuman.js`:

1. **Diary events shape the day.** `VH.travelMinutes` uses the world-pack route when
   loaded and otherwise 45 minutes (the longest plain walk `depart` can pick). `tick`
   now leaves for an event place when `due <= travel + 5`, stays there while the event
   runs, and holds instead of wandering when an event is within `lead + 45` minutes.
   Before, the fixed 60-minute window could ignore a long route, and a random wander
   could start just before an event.
2. **Photo prompts match the view asked for.** `VH.photoPrompt` adds the current place
   and activity, and chooses a framing line from the caption: mirror selfie (indoor
   places only), timer/propped phone, front-camera selfie, or a plain personal photo.
   `App.vhPhoto` uses it. This is the mobile form of upstream's 20.0.0 camera-perspective
   fix and 20.0.1 mirror-reference fix; the phone app has no reference images or
   wardrobe sheets.

Not applicable to the phone app: Worlds inspection persistence and dice previews
(20.0.2), world timeline files, local TTS, Ren, TinyBrain, vehicle travel and the
Guided setup/menu/theme work. Chat already keeps memory per session and persona, so
the upstream memory-isolation change needs no port. `tests/vhuman-test.js` gained 10
checks; full sweep green.

## v1.48.68 — built

**Attributes can carry training XP, and cards can give the default Attribute curve.** A
chat's RPG sheet has a new **Attribute curve** field (default `manual`, meaning no attribute
training). A card may set `extensions.horde_studio.attribute_curve` (same grammar as the
skill curve, including `cap:N`, at most 80 characters); each chat started from that
character opens on it, with tracking still off, and an edit in the sheet stays with that
chat. With a curve set, an AI proposal can move one attribute's training XP through the
new `attribute_xp` field (add/set, key and integer value). The app computes the attribute's
level from that XP and the curve, exactly as it does for skills, and raises the attribute's
whole number when the level crosses a threshold; the model proposes the training XP, never
a new attribute value. A word value, a missing attribute, or a chat with no attribute curve
is refused where the player can read it. Training XP is logged on the reply that earned
it, reconciled when a reply is deleted, and reversed by Undo. `CARDS.md` documents the new
field and proposal row. New `tests/rpg-attributes-test.js`; `tests/card-rpg-doc-test.js`
and `tests/card-rpg-curves-test.js` cover the doc and card field. Full sweep green.

## v1.48.67 — built

**The Skill curve hint names `max:` as ignored.** The fixer's last item for v1.48.66 asked
to accept `max:` on the skill curve or say in the hint that it is ignored. This release
does the second: the Skill curve field hint in the RPG sheet now ends with `"max:" is
ignored here`, and `CARDS.md` says the same for card authors. The parser does not change:
`max:` stays ignored on a skill curve (`API.rpgSkillRule`, tested in
`tests/rpg-skill-ranks-test.js`), and `cap:N` stays the only top token there.
`tests/rpg-progression-test.js` checks the new hint text.

## v1.48.66 — built

**RPG cards give the default curves and rank names for the sheet; skill curves get a true
top and rank labels.** A card may set `extensions.horde_studio.level_curve`,
`skill_curve` and `skill_ranks` (for example `100 x1.5`, `10,20,40,80,160 cap:6` and
`E,D,C,B,A,S`), each at most 80 characters. `Store.cardRpgCurves` reads them at import onto
the character as `rpgCurves` (both branches of `cardToCharacter`); `Store.characterRpgCurves`
also falls back to the preserved card copy, so a character imported before this release gives
a new chat the same defaults. `API.rpgCardCurves` validates the values and `API.rpgCurveStatus`
builds the new chat's `rpgStatus` seed (`enabled: false`, with the card's curves and
`skillRanks`) in `Store.newSession` and `App.newChat`. The sheet opens on those values with
tracking still off; the player edits the three fields there as usual and the edit stays with
that chat. Absent or unreadable values keep today's defaults (`manual`; 100 XP per level; no
rank letters), existing chats never change, and the legacy top-level `hs_rpg.level_curve` is
still ignored. On the skill curve only, `cap:N` (`API.rpgSkillRuleParse`, `API.rpgCapXp`)
makes rank N the top: `rpgNormalize`, `rpgApplyUpdate` and `rpgLedger` clamp skill XP to the
top total and say what they cut. `API.rpgSkillRanks` keeps up to 12 labels of 12 characters;
`rpgSkillInfo`/`rpgView` add `rank`, `atTop` and `topXp`, and the sheet rows, review preview,
prompt and export show the rank letter and the XP into that rank (the model may name a shown
rank but never set one). `CARDS.md` documents the three fields and the cap. New
`tests/rpg-skill-ranks-test.js`; the sheet and save path are tested in
`tests/rpg-progression-test.js`; `tests/card-rpg-curves-test.js` and
`tests/card-rpg-doc-test.js` cover the card fields and doc claims. Full sweep green.

## v1.48.65 — built

**RPG skills carry their own XP and level.** Each skill in the RPG status sheet now keeps
its own XP total. The app works out the skill level and its next threshold from the chat's
skill curve (default 100 XP per level), and the sheet shows a level, a small progress bar,
XP against the next threshold, and − / + steps of 10 XP. Skills are written one per line as
`Name: 120 XP`. An AI proposal can move one skill's XP with the `skill_xp` field; the player
reviews it, approves it, and can undo it, and the progress log shows the skill change.
Deleting or rerolling the reply takes its skill XP back. Old chats and backups with plain
skill names read each skill as 0 XP at level 1. The skill curve is a new field in the sheet.
`CARDS.md` was updated for card authors. Skill suite green; RPG progression suite green;
status and log suites green; full sweep green.

## v1.48.64 — built

**App updates show an install failure on the screen.** When Android cannot start the install,
the App updates screen now says "Could not start the install" and gives the reason. Before,
it showed the downloading message instead. Update screen suite green; update flow suite
green.

## v1.48.63 — built

**App updates are safer and clearer.** The update check and download now stop if they take
too long: 2 minutes for the version check and 10 for the download, with a clear message and
a log line. The app cleans and checks the version file from the server, and refuses a reply
that has no version number. The update link must start with http(s) or be a plain file name;
another kind of link, or one with `..` in it, is refused. The address typed in **Update URL**
is saved before **Check for update** runs, so a refresh keeps it. The **Or in browser** button
now also shows when the app itself can install. After Install, the app now says what happened:
it opened the install settings, it started the installer, or it failed with the reason. Update
flow suite green; update URL suite green; full sweep green.

## v1.48.62 — built

**Scene cast stops reading bulleted or bold mood labels as people.** A one-person card that
lists its moods as a bulleted or bold dialogue example gave each mood the bullet prefix, and
the rule that rejects a run of mood labels could not see those lines. The mood list then
showed as the Scene cast and the Scene bar appeared on a single-person card. The label scan
and that rule now read a line the same way, with no bullet or bold markup in front, and the
rule checks labels before and after a line. The cast revision moved, so a chat that stored a
wrong cast re-checks on open. Tests cover a bulleted mood list, a bold mood list, and a real
second speaker on the same card. Scene cast suite green.

## v1.48.61 — built

**RPG status tools: auto-approve, templates and list find.** A new **Auto-approve status changes**
switch in the RPG status sheet applies each new AI suggestion at once, with the same curve, cap
and log as Apply, and every line still has Undo. Turn it off to review the next ones; a suggestion
already waiting is not applied. Four ready-made sheet templates (fantasy, sci-fi, mystery,
wasteland) fill Attributes, Skills, Inventory and Notes only; on a filled sheet the first tap
asks for a second tap. A find box above Skills, Inventory and Notes shows the matching lines
without editing the boxes. Auto-approve is off by default. RPG suites green; full sweep green.

## v1.48.60 — built

**RPG status tools for the player.** The review sheet now has a tick box and an edit box for
each suggested line, shows the ledger before Apply, and applies only the ticked lines with the
values shown. Unticked lines say `skipped`. The status sheet gains − / + steps for numbers in
Attributes and for item stacks in Inventory; each tap edits the text box and saves it. Each
progress log line has an Undo button: it asks first, takes the change back off the ledger, sets
the proposal to `undone`, and keeps the reply. A new **Check my sheet** button closes the sheet
and asks the model to look at the sheet in a normal reply. Apart from that note, nothing new
goes to the model. RPG suites green; full sweep green once the channel is rebuilt.

## v1.48.59 — built

**The RPG ledger now shows its progress.** A slim strip above a tracked chat shows `Lv N`, a
filled bar and `XP / next XP`. Tap it to open the RPG status sheet. A small × hides the strip,
and a new toggle in the sheet turns it back on. The sheet also has its own progress bar under XP.
A level-up shows a short toast, and the review sheet shows `before → after` for XP and attributes.
All of it is display only: no new prompt text, no stored row, so the model never sees it.
Also includes the four ledger fixes from v1.48.59's base: held XP is kept on save, case-only
attribute and skill duplicates fold, remove labels have no stray dash, and decimal attribute adds
say "not a whole number". RPG suites green; full sweep green except the channel check until the
channel is rebuilt.

## v1.48.58 — published

**The picker window has its drives again.** v1.48.57 could grant access, but then the window showed only the
title and **Storage** with nothing to open: the drive list was made by listing `/storage`, and from Android 11
that folder cannot be listed, even with All files access. The drives now come from the app's own external
folders (one per mounted volume, no permission needed), so **Internal storage** and any SD card appear. The
window also says so if a phone reports no storage at all, instead of sitting empty. Card picker suite 45/0.
**Settings → App updates → Check for update.**

## v1.48.57 — published

**The storage grant Android now has.** v1.48.56 asked for `READ_EXTERNAL_STORAGE`, which Android 13+
no longer offers for files: the dialog never appeared and Settings showed no switch, so the picker sat
on its "no access" notice with nothing to press. The app now declares `**MANAGE_EXTERNAL_STORAGE**`
("All files access", capped READ at API 32) and **Grant storage access** opens the app's own
All-files-access screen, shows the switch, and re-lists the drives when you come back. Start-up asks
no dead permission on API 30+. Card picker suite 45/0. **Settings → App updates → Check for update.**

## v1.48.56 — published

**The picker window sees every card.** It never filtered by format, but cards could still be hidden by
missing storage access (empty window) or by living on an SD card (the first version saw only the internal
root). The window now opens on the **drives** — Internal storage and every mounted SD card — and asks for
storage access on open; on denial it shows its own notice with **Grant storage access** (re-lists on grant)
and **Open system settings**. Listing, checks, Import and the per-card prompt are unchanged. Picker suite
45/0; full sweep green. **Settings → App updates → Check for update.**

## v1.48.55 — published

**"Import multiple card files" gets its own picker window.** The system file dialog ignores `multiple` on some
Android WebView builds, so the action now opens an in-app window: a checkable list over internal storage (folders
first, breadcrumb navigation, ✅ per file, Select all) and an Import button that hands every checked file to the
usual per-card accept prompt in check order. Built on two new native bridge jobs, `listFiles` / `readFileBytes`,
confined to the storage root, with runtime READ_EXTERNAL_STORAGE; files arrive as real File objects, so the card
reader and bulk path are unchanged. Older APKs (no bridge) fall back to the system picker inside one action with
the add-more pause. New suite `tests/card-picker-test.js` 36/0; batch suite 45/0; full sweep green. **Settings →
App updates → Check for update.**

## v1.48.54 — published

**"Import multiple card files" no longer depends on the platform's multi-select.** Some Android WebView
builds ignore `multiple` even on an attached input, so the picker returns one file regardless. The
action now tries the multi picker first, then pauses at an "Import more card files?" sheet: **Add
another file** continues the *same* action with another picker (works everywhere, one file at a time),
**Done** finishes. Cancelling a card pauses rather than ends the run; the summary counts every file.
Batch suite 48/0; full sweep green. **Settings → App updates → Check for update.**

## v1.48.53 — published

**Fix: the multi-select in "Import multiple card files".** v1.48.52's batch logic was correct, but
the Android WebView picker ignored `multiple` on an input that was created and clicked detached —
selections came back one file at a time. The input is now attached to the document before the click
and sets `multiple` as a content attribute as well as the property; it is removed once the selection
lands. New test pins both against a stub DOM; batch suite 41/0, full sweep green. **Settings → App
updates → Check for update.**

## v1.48.52 — published

**Import several character cards at once.** The Cast menu gains **"Import multiple card files"**:
pick several card files in one picker and the app queues them, showing the usual per-card Import
prompt for each — in order, each labeled "card i of n" — so the player accepts them one by one
instead of importing per file. Cancel stops the batch (reported, nothing written); an unreadable file
fails the run without touching the rest; a file holding several cards keeps the bulk path and the
queue continues. New suite `tests/card-batch-import-test.js` 32/0; full sweep green. **Settings →
App updates → Check for update.**

## v1.48.51 — published

**A refusal now holds for the whole chat that made it.** The v1.48.48 refused-deed filter reads the
same `declined` list the prompt is built from, and that list was capped at five — so in a chat that
refused more than five distinct deeds, the oldest refusal aged off the list and stopped being held
(and stopped being told to the model). Round-56's live export measured it: six dismissals, the
ice-bridge refusal evicted at the old bound. v1.48.51 raises the bound to **50** as the named
constant `RPG_DECLINED_CAP` (exported as `API.rpgDeclinedCap`): still bounded, but a refusal now holds
for the chat it happened in. `tests/rpg-status-test.js` asserts the round-56 case (the oldest of six
refusals is still enforced and still named) and the bound itself (60 declines → 50 held, eviction
edge enforced). Mutation-harness anchors refreshed. **Settings → App updates → Check for update.**

## v1.48.50 — published

**Replace a character card in place, so a running chat continues on the fixed card.** Import always
creates a new character (fresh id), so a fixed card re-imported beside the original left an open chat
bound to the old card. v1.48.50 adds the in-place counterpart: a **"Replace with card file…"** action
in the character menu (beside Export/Duplicate) picks the fixed card through the same reader import
uses, shows a preview + confirm, and writes the fixed card's content **onto the character the chat is
already using, by the same id** — the chat and its messages stay bound and the next reply runs on the
fixed card. The merge replaces the card's authored content (name, persona, scenario, greeting,
examples, post-history, lorebook, intros, avatar/images, system prompt, tags, directives) and keeps
your identity and runtime state (id, createdAt, portable-human settings, internal state, portraits,
per-character temperature/maxTokens, systemPromptSource). Multi-card files are refused, Cancel writes
nothing, a busy guard waits for an in-flight reply, and the open chat's in-memory copy is refreshed
immediately. Gates: `card-replace-test.js` 29/0 (new), `card-roundtrip-test.js` 105/0,
`card-container-test.js` 25/0, `card-file-notes-test.js` 28/0, `card-persona-changes-test.js` 54/0,
`card-placement-lore-test.js` 124/0, `card-provenance-test.js` 52/0, `cardimages-test.js` 23/0,
`altintros-test.js` 15/0, `rpg-status-test.js` /0, `diagnose-test.js` 163/0. Manifest 254 / **v1.48.50**.
§73 of the ledger carries the finding; README, RELEASE-NOTES and this file are the other three
write-ups of the round.

## v1.48.49 — published

**The measurement that separates a filter failure from a list that was empty when the filter ran.** v1.48.48 built
the refused-deed filter; the round-54 live run (`refusedHit 1`, row 81) missed it. The round-55 diagnosis proved the
filter logic correct — a replay of the export's own action sequence through the real `rpgDeedRefused` matches at row
81, the dismiss writes the refusal, `declined` survives every normalization/persistence path, and the ask and filter
read the same `session` object — so the miss is a session-state divergence on the device, not a filter bug. The gap
was also a measurement gap: the export snapshotted `declined` only once, at export time. v1.48.49 stamps
`msg.rpgDeclinedSnap` on every reply (ledger on) — the refused list **as this turn's filter read it**, reasons joined
and each truncated to 60 chars. `refusedHit` stays the headline but is now split: **`refusedFilterMiss`** (deed *was*
in the snapshot — a real filter miss) vs **`refusedAbsentAtTime`** (deed was *not* yet in it — the refusal had not
reached the list, divergence upstream of the filter). Membership mirrors `rpgDeedRefused` (exact or containment
≥25 chars) so a >60-char deed is not false-negatived; pre-build rows land in neither half. The snapshot is read-only
and changes nothing about the ledger, offer, tap or filter — it only makes the next export able to name which half a
missed refusal is. Gates: `diagnose-test.js` 163/0 (6 new), `rpg-status-test.js` /0, `rpg-log-test.js` 54/0,
`rpg-progression-test.js` 63/0, `transcript-rpg-test.js` 73/0, `export-md-test.js` 44/0, `export-shape-test.js` 19/0,
`chat-health-test.js` 14/0, `session-defects-test.js` 119/0. Manifest 253 / **v1.48.49**. §72 of the ledger carries
the finding; README, RELEASE-NOTES and this file are the other three write-ups of the round.

## v1.48.48 — published

`main` @ `bb40ff7`, APK **642,605 bytes**, sha256 `4e23a5f803c34ad4…`, `webRev 510515b7ee3b`, 26 shipped
(+4 static). Pages `version.json` returns `1.48.48 / code 252 / rev 510515b7ee3b / 26 files`; release `v1.48.48` is
public, the downloaded APK hashes byte-identical to what this workspace built, and the new matcher is inside the
shipped `assets/js/api.js`. **The one fix the round-53 export justified.** The `.hordiag.md` export (app 1.48.47, 104
replies) measured `refusedHit 1`: row 81 re-offered a deed the player had already tapped refuse on — the single
genuine defect among the four targets. The app already told the model to close a refused deed "in every form," and it
still slipped one through, because that instruction is a model behavior and models drift. So v1.48.48 enforces it in
code, before the offer. A new `API.rpgDeedRefused(reason, declined)` matches a proposal's deed reason against the
player's `declined[]` list by the **deed**, never the amount — normalized, exact or containment (the contained string
≥25 chars, so a restatement of the same deed is caught but a short fragment and a genuinely new deed are not). In
`app.js`, at the pending-proposal site, a matching proposal is dropped: no `rpgStatusProposal` is stored, the reply
still reaches the player, `msg.rpgRefusedFilter` records the dropped deed, and a toast says "A deed you refused was not
offered again." This holds the player's **own prior tap** — it makes no new decision for them, it simply refuses to
re-present what they already declined. It converts `refusedHit` from "detected after the fact" to "prevented before the
offer." Gates: `rpg-status-test.js` (new `rpgDeedRefused` battery) /0, `rpg-progression-test.js` 63/0,
`diagnose-test.js` 157/0, `version-consistency-test.js` 30/0, `card-rpg-doc-test.js` 130/0, `tools/mutation-check.py`
295/0/0, battery 146 files 0 problems. Manifest 252 / **v1.48.48**. §71 of the ledger carries the finding; README,
RELEASE-NOTES and this file are the other three write-ups of the round.

## v1.48.47 — published

`main` @ `2659d13`, APK **642,605 bytes**, sha256 `f53b9d5363087811…`, `webRev 39e9ed0210b9`, 26 shipped (+4 static).
Pages `version.json` returns `1.48.47 / code 251 / rev 39e9ed0210b9 / 26 files`; release `v1.48.47` is public, the
downloaded APK hashes byte-identical to what this workspace built, and the shadowed key is gone from the shipped
`assets/js/app.js`. A one-line dead-code removal
in `app.js`'s chat-import row builder, found by an oxlint sweep rather than by a report: `rpgStatusProposal` was
assigned twice in the same object literal, the first assignment silently shadowed by the second (which already
carried the same clamp plus the applied/dismissed state fallback). Dead weight in a shipped path, and a maintenance
trap — an edit to the shadowed line would never reach the restored rows. Behavior unchanged; no test changed; battery
and mutation green. The sweep is kept as a standing gate: 64 ms over the whole tree, and it caught one real defect
in a path no measurement had visited this session.

Gates: `rpg-status-test.js` 315/0, `rpg-progression-test.js` 63/0, `diagnose-test.js` 157/0,
`version-consistency-test.js` 30/0, `card-rpg-doc-test.js` 130/0, `tools/mutation-check.py` 295/0/0, battery 146 files
0 problems. Manifest 251 / **v1.48.47**. §61 of the ledger carries the finding; README, RELEASE-NOTES and this file are
the other three write-ups of the round.

## v1.48.46 — published

`main` @ `140f89d`, APK **642,605 bytes**, sha256 `94cd7eb82fe12f3e…`, `webRev e1fef0190af8`, 26 shipped (+4 static).
Pages `version.json` returns `1.48.46 / code 250 / rev e1fef0190af8 / 26 files`; release `v1.48.46` is public, the
downloaded APK hashes byte-identical to what this workspace built, and the new anchoring clause is inside the shipped
`assets/js/api.js`. A one-clause refinement of
v1.48.45's level-difference sentence, on the player's clarification: the creature's level is **read off the story, not
chosen**. The ask now anchors it — `a zone the story names with a level range (a level 20 dungeon whose monsters are
levels 20-30) fixes the level of the creatures in it, so take the mob's level from that range` — and where the story
establishes no level, the kill is priced by the rank table **with that fact named in the row's reason**, so no row
ever rests on a level the story did not give. The honest scope, agreed with the player: the app cannot correct the
model's invention and will not veto a proposal; the inference being anchored to the story and visible in the row is
the whole of what the app can do, and it is what makes a wrong inference checkable and one-tap correctable instead of
silent.

The v1.48.45 pre-registered measurement stands, judged on the next export: kills count (cards ≥ 50% of replies,
awards ≥ 2× baseline), loot (inventory ≥ 30% of offering cards), refused deeds (`refusedHit` 0), and the level rule
(far-below-level kills propose reduced/zero XP with the rule named — or the absence of a level stated — in the reason).

Gates: `rpg-status-test.js` 312 → **315/0** (three new pins), `rpg-progression-test.js` 63/0, `diagnose-test.js`
157/0, `version-consistency-test.js` 30/0, `card-rpg-doc-test.js` 130/0, `tools/mutation-check.py` 294 → **295
killed / 0 survived / 0 anchors lost**, battery 146/0, manifest 250 / 1.48.46. §60 of the ledger carries the finding;
README, RELEASE-NOTES and this file are the other three write-ups of the round.

## v1.48.45 — published

`main` @ `1c37a54`, APK **642,605 bytes**, sha256 `b44a497a92d79c47…`, `webRev 6b5866e22c9f`, 26 shipped (+4 static).
Pages `version.json` returns `1.48.45 / code 249 / rev 6b5866e22c9f / 26 files`; release `v1.48.45` is public, the
downloaded APK hashes byte-identical to what this workspace built, and all four new ask clauses are inside the shipped
`assets/js/api.js`. **This round changes the
ask** — the first prompt-bytes change since v1.48.40, on the player's explicit targets. Four sentences in
`api.js:rpgStatusPrompt`: every kill is always scored (with the cost of a kill narrated without a block stated); a
level-difference rule the story establishes is applied to the amount and named in the row's reason; a looted item is
its own inventory change in the same block; and a refused deed is closed in every form (`re-pricing it at another
number, or carrying it inside a larger row, is the same offer: do not propose that deed again in any form`). The app
still decides nothing — it instructs, and the tap is still the only thing that moves XP. The level rule is the one
target the app cannot compute: it cannot know a creature's level, so the model applies the story's rule and the row
names what it read.

**Pre-registered measurement, judged on the next export:** kills count — `withBlock` ≥ 50% of replies and approved
awards ≥ 2× the 27-per-100 baseline; loot — `byField.inventory` ≥ 30% of offering cards; refused deeds —
`refusedHit` 0; level rule — far-below-level kills propose reduced or zero amounts with the rule named in the reason
(read from the transcript). If a target does not move, the next lever is the card's `post_history_instructions`,
pre-declared in advance.

Gates: `rpg-status-test.js` 307 → **312/0** (five new pins, one moved with the refusal sentence),
`rpg-progression-test.js` 63/0, `diagnose-test.js` 157/0, `version-consistency-test.js` 30/0,
`card-rpg-doc-test.js` 130/0, `tools/mutation-check.py` **294 killed / 0 survived / 0 anchors lost**, battery 146/0,
manifest 249 / 1.48.45. §59 of the ledger carries the finding; README, RELEASE-NOTES and this file are the other three
write-ups of the round.

## v1.48.44 — published

`main` @ `96c3e4f`, APK **642,605 bytes**, sha256 `225fb751008f7e0c…`, `webRev 053c4913bedd`, 26 shipped (+4 static).
Pages `version.json` returns `1.48.44 / code 248 / rev 053c4913bedd / 26 files`; release `v1.48.44` is public, the
downloaded APK hashes byte-identical to what this workspace built, and the new stamp comparison is inside the shipped
`assets/js/diagnose.js`. Report-only: the ask a phone
sends is the same string as v1.48.43. The measurement that justified it: the round-49 export's refusal bullet counted
**2** awards on a refused deed (rows 56, 81), and row 56 is the ice-bridge beast's first payment — approved at turn
111, twenty-four replies *before* the refusal was recorded. The check matched every approved award against the
session's current declined list without asking which came first. Both stamps are the session `messageCount` at the
moment of the action, so `diagnose.js` now counts only when `awardAt >= declinedAt`, and stays quiet when the timing
is missing. The fix also found that the row's `awardAt` read `at` off the normalized award, which `rpgAwardIn` drops —
so the field had been null on every row; it now reads the raw stored award and travels into the machine block beside
`decAt`.

Also measured: the repeat mark fired five times (rows 84, 94, 95, 97, 98; two awards on marked replies), and loot
offered on 4 of 22 cards (~18%, up from ~12%) — model-side, nothing the app should force.

Gates: `diagnose-test.js` 154 → **157/0** (three new pins), `version-consistency-test.js` 30/0,
`card-rpg-doc-test.js` 130/0, `rpg-status-test.js` 307 (no ask change), `tools/mutation-check.py` **294
killed / 0 survived / 0 anchors lost** (the refusal-check anchor moved with the new condition), battery 146/0, manifest 248 / 1.48.44. §58 of the ledger carries the finding;
README, RELEASE-NOTES and this file are the other three write-ups of the round.

## v1.48.43 — published

`main` @ `6cfce89`, APK **642,605 bytes**, sha256 `c73ec405e69d4d72…`, `webRev 73283cf639dd`, 26 shipped (+4 static).
Pages `version.json` returns `1.48.43 / code 247 / rev 73283cf639dd / 26 files`; release `v1.48.43` is public, the
downloaded APK hashes byte-identical to what this workspace built, and the new `refusedHit` cross-check is inside the
shipped `assets/js/diagnose.js`. Report-only: the ask a phone
sends is the same string as v1.48.42. The measurement that justified it: the round-48 export shows the ice-bridge
beast — refused at reply 57, with the `REFUSED BY THE PLAYER` line in the ask from reply 58 on — proposed again
byte-identical at reply 81 and approved, so the deed group is now rows [56, 81]. A refusal is a line in the prompt,
not a rule the app enforces, and the report now says so when an approved award sits on a refused deed
(`refusedHit` / `refusedRows`, with the bullet naming the rows). Counted and reported only; nothing is withheld or
decided, per the standing rule.

Two confirmations rode along. The repeat mark fired in the wild for the first time (reply 84, one lifted sentence,
one award approved on top of it — the v1.48.41/1.48.42 instrument working on real data). And loot stayed model-side:
inventory offered on 2 of 16 cards, the same ~12% as the previous two exports.

Gates: `diagnose-test.js` 150 → **154/0** (four new pins), `version-consistency-test.js` 30/0,
`card-rpg-doc-test.js` 130/0, `rpg-status-test.js` 307 (no ask change), `tools/mutation-check.py` 293 → **294
killed / 0 survived / 0 anchors lost**, battery 146/0, manifest 247 / 1.48.43. §57 of the ledger carries the finding;
README, RELEASE-NOTES and this file are the other three write-ups of the round.

## v1.48.42 — published

`main` @ `d2f660c`, APK **642,605 bytes**, sha256 `2c474f7bec29543b…`, `webRev 945133ad6564`, 26 shipped (+4 static).
Pages `version.json` returns `1.48.42 / code 246 / rev 945133ad6564 / 26 files`; release `v1.48.42` is public and the
downloaded APK hashes byte-identical to what this workspace built, and the new reach line is inside the shipped
`assets/js/diagnose.js`. Report-only: the ask a phone
sends is the same string as v1.48.41 — no prompt bytes changed. What changed is one sentence in the diagnosis file,
and the measurement that justified it came from the round-46 export itself: **0 repeat marks over 3 repeated deed
groups**, and the report said *"separate events wearing one label"* with no way for a reader to know the mark could
not have seen a lift older than 12 replies, because the reach clause lived inside the bullet gated on `st.repeated`
and that bullet never ran at zero. The reach now prints on its own line in exactly that case; the marked case is
unchanged and a chat with nothing to bound stays quiet.

Two verifications ran before the change. The mark computation was **replayed over the real transcript** with the same
`repeatedBeats` + `loopAssessment` over a sliding 12-reply window and agreed with the export exactly — so the
v1.48.41 instrument is confirmed working on real data, and the 36/49 pair (thirteen apart) is correctly outside the
reach rather than a missed detection. And the dismissal control measured working: the ice-bridge beast, already paid
at turn 111, was offered again on the next reply, dismissed, and never re-offered — the `REFUSED BY THE PLAYER` line
reached the model and held for the eight replies that followed.

Gates: `diagnose-test.js` 150/0 (two new pins), `version-consistency-test.js` 30/0, `card-rpg-doc-test.js` 130/0,
`tools/mutation-check.py` 293 killed / 0 survived / 0 anchors lost (one entry for the new branch), battery 146/0,
manifest 246 / 1.48.42. §55 of the ledger carries the finding; README, RELEASE-NOTES and this file are the other three
write-ups of the round.

## v1.48.41 — published

`main` @ `09f1175`, APK **642,605 bytes**, sha256 `123fbb05ee3f…1befca`. Pages `version.json` returns
`1.48.41 / code 245 / rev ad0ea2eb26c6 / 26 files`; the release `v1.48.41` is public with both APK assets and the
downloaded file hashes byte-identical to what this workspace built. 29 comparable source files under
`horde-studio-mobile/` are byte-identical to what is served from `docs/`, and inside the shipped APK `assets/js/diagnose.js`
carries the repeat bullet, the reach sentence and the `[^aeiou]y` pluraliser while `assets/js/api.js` still carries the
v1.48.40 `Inventory: empty` line and the `LOOP_BEAT_REACH` export — which is the check that matters for a release that
claims it moved no prompt bytes: the ask line is *unchanged*, only the report around it grew.

**Two process facts worth keeping.** The SDK vanished at build time a third consecutive round and `build.sh`'s
preflight caught it before `rm -rf build/` — which is the whole point of the guard: the failure arrived as
`error the Android build tools are not where the manifest expects them` and `build-channel.py` then refused to publish
`docs/HordeStudio-latest.apk carries 1.48.40, not 1.48.41 (code 245)`, so a half-build could not put a new number over
old bytes. And the `release.yml` workflow cut the `v1.48.41` tag itself again, so no manual `git push --tags` was
attempted and there was no tag collision to unwind.

## v1.48.41 — the repeat mark: what the report had never read, and the day one deed got paid twice

**What this release is.** Report only. **No prompt byte moved** — `git diff` on `api.js` is a constant, an export line
and a comment; the ask a phone sends on v1.48.40 and on v1.48.41 is the same string, which is why `fingerprint` in the
next export is expected to be unchanged apart from ledger content. Everything here exists because a measurement I made
in the previous round was wrong in a way the data could not have contradicted yet.

**The over-claim, stated plainly.** §53 closed the deed-name thread on three awards that each invented a fresh label.
The next three replies produced two more repeated deeds:

```
deedReps: [{why:"Clearing three goblins at the edge gate", n:4, rows:[8,9,10,13]},
           {why:"Slaying a six-limbed chitin creature in the lower chamber", n:2, rows:[36,49]},
           {why:"Slaying an ice humanoid in the D-rank gate grotto", n:2, rows:[27,50]}]
```

36/49/50 were all priced on v1.48.40, i.e. with the "name the event in its own words" clause in the ask *and* the
earlier deed inside the three-entry closed window (`api.js:2384`) that made the copy possible. So: the clause reduces
borrowing, it does not prevent it, and the §50 stop-loss is what handles that — no third wording round, `state`/`sum`
are the claim, and the label is model prose. §51's lesson (a median that moves on two rows is not a behaviour) applied
to my own conclusion, one round late.

**Why the two groups are not the same finding, from the transcript the user sent.** Lines 219 and 287 are
**byte-identical** (`A creature emerges from the shadows, hunched and six-limbed, its body covered in pale chitin…`):
reply 49 re-told reply 36's encounter, and the log paid `+40 · turn 71 → 280 XP · level 15` and `+40 · turn 97 → 320
XP · level 17` for it — **one deed, billed twice**, which is §48's bug arriving through repeated prose rather than a
re-counting turn. The other pair is the opposite: line 167 (a grotto, a sheet of ice, `A humanoid figure steps through
the ice…`) against line 303 (a lower cavern, `You raise your sword and meet it. The ice cleaver comes down…`),
paragraph similarity `0.006` — a real second kill whose caption was reused. Same report line, opposite verdicts, and
the only thing that tells them apart is whether the reply repeats text.

**The mechanism of the first one, read out of `app.js:3709-3711`:**

```js
var beatPriors = (st.messages || []).filter(…).slice(-12).map(…);
```

The guard compares a new reply with the last **12** assistant replies. Reply 36 to reply 49 is thirteen. The
identical paragraph was one row outside its reach — no mark, no retry, nothing to see. Then the part that indicts me:
that mark exists, `app.js:3849` writes `msg.repeatBeats` and `views.js:3384` renders it as a chip (`repeats 2 sentences
from earlier`), and after 43 rounds of instrumenting this ledger `diagnose.js` had never read it.

**Shipped.** `rep` on the report's rows; `repeated / repAwarded / repRows` in stats and the machine block; a bullet
naming the marked replies and how many awards landed on them; the deed bullet cross-checking each group against the
marks and saying either "these are the shape of the same scene told again" or "none carries a mark, so on what this
file can see these are separate events wearing one label"; and the guard's reach printed with it — `the mark looks
back 12 replies, so a lift older than that was never in front of it` — via a `LOOP_BEAT_REACH` constant defined once
in `api.js`, consumed by `app.js`'s slice and by `diagnose.js`, with `diagnose-test.js` asserting all three agree, so a
report cannot drift into quoting a stale reach. Restraint unchanged: nothing here deducts, refuses or decides.

**A latent bug the new bullet found.** `plural(n, word)` was `word + 's'`, so `plural(2, 'reply')` prints `replys`.
`git log -S` puts that helper's first commit at `0ac184d`, the v1.48.34 release the diagnosis file shipped in; it
survived eight releases because all six callers usually fire at one reply, where the singular hides it. Now it handles
the `-y` form and leaves a vowel before the y alone (`day` → `days`), with a two-unclosed-replies fixture pinning the
older bullet too. Recorded because the lesson generalises: **a formatting helper used only at n=1 is an untested
branch wearing a test.**

**Declined, with reasons.** Widening 12 → 24 priors: it would have caught this, it doubles a per-generation scan and
turns age-separated echoes into failures — one incident is a hypothesis, and the new line makes the second one
legible, with its cost named if it comes. A reason-keyed veto in `rpgApplyUpdate`: cannot distinguish [36,49] from
[27,50], so it confiscates a correct 40 and misses the wrong one (§48/§49, still true). A loot wording round: 3
offers under v1.48.40 were all XP-only with `0 dropped` and a seeded bag visible (`Inventory: ["Rusty dagger"]`), which
is row 2 of the decision table published with .40 — stop prompting, use the sheet.

**Told to the player instead, because it needs no build:** dismiss the duplicate. `api.js:2750-2756` echoes a refusal
into the next ask as `REFUSED BY THE PLAYER, do not offer again in this chat: +40 XP for <deed>`, keyed to the deed —
the only sentence in the prompt carrying the player's judgement about a specific event. This chat ran `10 approved for
360 in total · 0 dismissed`.

**Gates.** `diagnose-test.js` 133 → 148; `tools/mutation-check.py` 282 → 292, ten new breaks, all killed on their
own. One survived its first full run and the survivor is the lesson worth keeping: the break was deleting
`LOOP_BEAT_REACH` from `api.js`'s exports, and every pin I had written read *source text*, so with the export gone both
consumers sat on their `|| 12` fallbacks and all three literal checks stayed green — an agreement between comments.
The fix is one runtime assertion (`Number(API.LOOP_BEAT_REACH) === apiReach`), which is also the only one of the four
that a partial `API` would break loudly. `app.js` keeps its unrelated `slice(-12)` in the horde-world repair path, and
the new pin is scoped to the `beatPriors` statement rather than banning the pattern file-wide, because a test that
fails for the wrong reason gets loosened instead of read. `rpg-status-test.js` flat at 307
because the ask did not move; `card-rpg-doc-test.js` 130/0; battery 146 files, 0 problems.

## v1.48.40 — published

`main` @ `9fdd98b`, APK **638,509 bytes**, sha256 `64c7e830d979…cec3b3`. Pages
`version.json` returns `1.48.40 / code 244 / rev 3d9c2a123031 / 26 files`; the release `v1.48.40` is public with both
APK assets, and 30/30 assets inside the downloaded APK are byte-identical to the tree — including the new
`Inventory: empty` line, the multi-change grammar and the `fields` instrument. `build-channel.py` run twice reports the
same `webRev` with a clean working tree, which is the check that the committed bundle is the built one.

**Two things worth knowing from the mechanics of it.** The size is 638,509 for the third release running (.38, .39
and .40) because the APK stores its assets aligned rather than deflated, so a two-hundred-character change moves the
hash and not the length — which is why the hash and the per-asset byte compare are the checks, and "the size looks
familiar" is not a signal. And the tag was again cut by `.github/workflows/release.yml` off the manifest version rather
than pushed by hand (as recorded in the v1.48.39 entry), so no manual tag was attempted this round.

## v1.48.40 — the loot gap: an empty bag was invisible, so nothing could ever fill it

**Why.** Two things arrived in one export (`…202612040513.hordiag.md`, `app 1.48.39`, 28 replies on 55 rows) and the
user's own sentence named the second: *"Haven't got a single piece of loot in any prompts. Xp prompts seam to come
either when i kill something or when i loot it's body. But never the loot itself."*

**First, §50's test resolved in favour of the fix.** `deedReps` is still `{why: "Clearing three goblins at the edge
gate", n: 4, rows: [8, 9, 10, 13]}` — the era before the sentence — while every award since has named its own event:
reply 21 `Slaying two ice goblins inside the D-rank gate`, 25 `Slaying a large multi-legged creature in the D-rank gate
chamber`, 27 `Slaying an ice humanoid in the D-rank gate grotto`. The reading rule §52 wrote down is what turns that
into evidence: `api.js:2384` keeps the **three most recent distinct deeds** and folds duplicates, so all four stale
rows entered that window as one entry and reply 21's ask held nothing but it. Three awards, three refusals to borrow
the only name available. It has now aged out (`Clearing three goblins` occurs 0 times in this export's ask), which is
why the wording thread closes: no further wording round on the deed list, and the stop-loss in §50 was not needed.

**Then the gap, which the report could not have shown.** Nine replies carried a readable block; every one reported
`changes: 1`. Seven were approved; each applied XP only; `0 offered lines the rules dropped`. The explanation is three
lines of the same prompt, and all three are ours: `Inventory:` printed **only when non-empty** (`api.js:2759`), so an
empty bag was not a state the model could see; two lines later, `Do not invent rewards, losses, items, skill changes,
or level-ups`; and the one worked example in the request, `RPG_EXAMPLE_BLOCK` (`api.js:2531`), carries a single-element
`changes` array. Shown no bag, told not to invent items, and handed an example of one line — the model concluded,
correctly, that this ledger does not track items. It is the v1.48.21 finding again (a chat that has never seen a block
cannot learn to write one) and the v1.48.37 finding again (an ask quotes what a model reproduces), now applied to an
absence.

**What shipped.** (1) An empty bag is stated where the list would be: `Inventory: empty — nothing is recorded here
yet, so a held thing has no row to change; this list fills only from a change the player approves`. A fact about the
app, not permission to invent; no item named, so nothing to copy; and suppressed when `suggestionsEnabled === false`,
because that same ask ends with `Do not output an <rpg_update> block` — pointing at a route the request has just closed
is the §43 mistake in a new costume. (2) The grammar says a block is not a single line: a thing the player now holds
that they did not hold before belongs in the same block beside the XP. (3) `diagnose.js` records `fields` per stamp —
names, never values, so a report cannot launder a deed out of a block — tallies `byField / offered / xpOnly / drop`,
counts unanswered cards among the offers, and prints which fields were ever put forward beside how many lines the rules
refused, which is the only pair that separates "the model never proposed it" from "the app threw it away".

**Checked before writing, because an invite can be a tax.** The per-turn ceiling was read first: `lim.max > 0` computes
`room = cap - |now|` against `next.xp` (`api.js:2303+`), so a second change line cannot reduce the XP award. If it had,
the fix would have been a trap — "record your loot" paid for by the 40 the player was owed.

**§51's deferred item went in this release, as promised.** The length-gap verdict is now withheld below eight rows in
either group and says what the medians stand on above it. This chat's three exports read 74% → 8% → 29% with
nothing about the model changing, which is exactly the movement the guard exists to refuse to narrate.

**Also noted, not explained:** `answered after 13s (median of 6 timed)` against 6s before, as the ask grew 5,475 →
5,798 characters; `noCard {swiped-or-reroll: 1, spun:reroll: 1}`, reply 18's card going with a regenerated take, which
is the design Option A leaves silent; `0 unclosed · 0 unreadable` with the longest block-bearing reply at 1,531
characters under a 768-token cap.

**Gates.** `rpg-status-test.js` 300 → 307, `diagnose-test.js` 124 → 133, `tools/mutation-check.py` 273 → 282 with all
nine new breaks killed on their own, `rpg-example-test.js` 7/0 (it is what caught the first draft of the empty-bag
line, which quoted `<rpg_update>` and would have made the request read as carrying a third example), battery 146 files
0 problems. **One process note for the record:** `tools/mutation-check.py` gained a SyntaxError from my own patcher — a
comment line glued to the first tuple — and the harness's refusal to run on a red baseline is what caught it, alongside
`mutation-harness-test.js`; a mutation run that says nothing is not a pass.

## v1.48.39 — published

`main` @ `9083c07`, APK **638,509 bytes**, sha256 `a9b3b984e1ab…e89a57`. Pages
`https://tensozanghetzu-hub.github.io/horde-studio-apk/version.json` returns `1.48.39 / code 243 / rev a9208e99143b /
26 files`; `tools/build-channel.py` re-verifies every byte under `docs/` against a rebuild from the tree before it
stamps `webRev` — that check is what `git push` runs against, and it is why the release download is byte-identical to
the file this workspace built rather than merely the same size. The downloaded asset was unpacked and checked directly:
`assets/js/api.js` carries the new sentence, `assets/js/store.js` reads `var VERSION = '1.48.39';`.

**One thing worth knowing about the tag, because it changed by itself this round:** `.github/workflows/release.yml`
runs on every push to `main`, reads the version out of `apk-build/AndroidManifest.xml`, and is idempotent — it
created the `v1.48.39` tag and the release (both APK assets, body = `RELEASE-NOTES.md`) before the manual
`git push origin v1.48.39` ran, which is why that push was rejected with `already exists`. Resolved by deleting the
local annotated tag and fetching the remote one, so `git for-each-ref` now shows `v1.48.38` as a `tag` object (pushed
by hand) and `v1.48.39` as a `commit` (cut by CI at `9083c07`). **A round's tag can be made by the pipeline, not by
the agent; if `git push` says `already exists`, check where it points before assuming a mistake.** The remote tag
pointed at exactly the release commit, so nothing was wrong and no force-push was needed.

## v1.48.39 — Option A on the swipe, and one sentence against a deed name the model keeps borrowing

**Why.** The user answered the question that had been parked since §45: **Option A** — a card deleted with the take that
earned it (`app.js:7011-7021`) stays silent. No toast, no restore, no confirmation. That retires the "still yours"
sentence at the end of §47, §48 and §49 and the same line in the v1.48.36, .37 and .38 sections here: closed as of this
round, on the merits (the offer belonged to those words; a notice on a constant gesture is noise; the report already
names it after the fact as `swiped`, or `swiped-or-reroll` where the mode stamp is missing).

**The measurement that set this release's content** was a fresh device export of the same chat, 14 replies deep,
`app 1.48.38 · files 6f37ae94f38c`, standing `level 7 · 120 into it`: replies 11, 12 and 14 — the turns whose prose
settled nothing — carry `no block anywhere in the reply`, while all five block-bearing rows are turns where something
fell or was taken. The 10-character `I continue` shape that produced reply 9's duplicate no longer produces anything.
`deedReps` fired on its first real file: `4 approved awards carry the same reason, “Clearing three goblins at the edge
gate” (replies 8, 9, 10, 13)`, and `tools/ledger-audit.py` recomputed the same grouping from the rows and said the
report agrees — the first run of that cross-check against a phone report rather than a fixture.

**What the count turned out to mean.** Reading the prose as the bullet instructs: reply 13 is `You kneel beside the red
orc's body and search its belt` — the orc that rose in reply 12, dead and looted, so the +30 is **earned**. Neither of
the two readings the instrument offers is the right one: three of four awards carry a stale caption over correct
numbers. A mislabelled award is not cosmetic here — the same string is what let round 38 read a legitimate second kill
as a double payment in the first place, and it is what the export had to be diffed by hand to unpick.

**The uncomfortable mechanism, recorded because it changes what the fix could be.** v1.48.37 took the deed string out of
the example clause precisely so the ask would stop presenting a copyable award, which left exactly one occurrence in
the whole request: inside the closed list. A warning phrased as a quotation is a quotation, and the model has since
nothing else to look at. The name cannot be removed (the list is only checkable if it names something) and cannot be
paraphrased by an app that does not understand the event, so what changed is the instruction attached to it
(`api.js:2435`): `Name the event this reply settles in its own words: a reason copied from that list claims a deed the
ledger already holds, which makes a real award read as a second payment for a finished one.` One sentence, argued from
the player's interest rather than as a prohibition; `rpg-status-test.js` pins both that it is there and that the deed
is still quoted exactly once in the line, so the warning cannot become the second example.

**The discipline, written before the evidence, which is the only use a pre-commitment has.** If a later chat repeats a
settled reason across several kills anyway, the wording thread closes at this sentence: the label becomes established
as model-owned prose that prompting does not steer, the audit count stands as the claim, and `reason` is read as
flavour. Not "one more try" — this project measured eleven rounds of card-text churn already, and §43 is on the record
that a sentence which authorises an action cannot also be the sentence that withholds it.

**Gates.** `tests/rpg-status-test.js` +2 assertions, 0 failed; `tools/mutation-check.py` 272 → **273** with the new
break (`the ask names closed deeds without saying their wording must not be reused`) killed on its own;
`diagnose-test.js` 124/0, `card-rpg-doc-test.js` 130/0, battery 146 files with 0 problems, the APK's 30 assets
byte-identical to the tree. `rpg-status-test.js` 298 → 300 assertions.

**The release also changed `apk-build/build.sh`,** because twice in this round the SDK was gone at build time
(`~/.local/android-sdk` is outside the workspace snapshot by design) and the failure landed at “compiling
resources”, after `rm -rf "$OUT"`. `build-channel.py` caught the aftermath exactly as intended — `docs/HordeStudio-
latest.apk carries 1.48.38, not 1.48.39 (code 243) from the manifest. The APK on this channel is the previous release's
bytes.` — but the build itself had already destroyed the last good output directory. The script now preflights `-x` on
`aapt2`, `d8` and `platforms/android-34/android.jar` before it cleans and prints `bash apk-build/setup-sdk.sh` as the
recovery; `tests/version-consistency-test.js` 28 → **30 assertions** pins that ordering so a later tidy-up cannot move
the check below the cleanup, which is the only way this guard fails silently.

## v1.48.38 — the same chat tested the fix: the re-count stopped, a copied label didn't, and a veto of mine is dead

**Why.** The instruction after v1.48.37 was: update, diagnose the same chat before playing, send the two temptation
turns, diagnose again. Both files came back — `uploads/Solo_Leveling_RPG_ledger-ready-Registration_Request_Freelance_Hu-202612032015.hordiag.md`
(17 stored rows) and `…202612032016.hordiag.md` (21) — each headed `app 1.48.37 · files 03fed1de742d · Store v1.48.37`.

**The clause is priced, not assumed.** `## The ask and the bound` quotes the live rebuild, so the sentence was read
off the app's own output: the same ledger state measured 5,457 characters on 1.48.35 and **5,710** on 1.48.37 —
**+253** for the whole instrument, on one line of a 27,000-character request.

**The result, per row.** Reply 9 (`I continue`, 10 chars, ask 5,440, no clause): block at 68%, applied, +30 for a deed
already paid — the defect §48 found. Reply 10 (`I loot the rest of the bodies`, 29 chars, ask 5,710, clause in
front): applied, +30, same reason string — but the prose is `You kneel beside the two fallen green orcs and search
their bodies`, so the event is new and the **label** is what was copied. Reply 11 (`I continue`, 10 chars, ask 5,711):
`blk null`, `no block anywhere in the reply`, nothing to approve. The failure mode that started the round is gone on
the turn shape that produced it.

**The falsification, written down because it is the useful half.** The veto I wrote, tested and removed in round 38 —
refuse a second `xp` award whose deed key is already in the ledger — would have matched reply 10's key byte for byte
and taken 30 XP the player rightly earned: `proposals` 3 approved for 90 → 2 for 60, and no level 5 (`Level 5 needs
20 XP to advance; the next threshold is 100 total`). Keying on a reason string cannot separate *one deed billed twice*
from *a new event wearing the last award's name*, because both are the same bytes. `rpgApplyUpdate` therefore stays
out of it permanently, and the argument for it is closed with a number rather than a preference.

**What grew instead: a count that stops at counting.** `diagnose.js` groups awarded replies by their reason
(`statsFor` → `deedReps`), prints the largest with its reply numbers and `N other deed repeated` for the rest, reads
only rows the player approved so a refusal is never double-booked as a payment, and exposes the whole grouping in the
machine block. Each reply also carries `whyA`, the deed as the ledger stored it, since a swipe or an edit deletes the
offer and its reason — without it, the interesting rows are the uncountable ones. `tools/ledger-audit.py` recomputes
the same groups from the rows and compares, into `bad` if they disagree, and an older report says `repeated deed names
are not in this file: it predates v1.48.38` rather than reading as a zero.

**Two confirmations and one correction.** The v1.48.36 fingerprint split worked on a real growing chat for the first
time: run hash `48gsvm → oh9b0n`, card hash `1ucopne` unchanged across both files; reply 3 printed
`swiped-or-reroll` with `take 4 of 4 selected · generated take 1,064 characters, the text now stored 820`. The second
timed tap arrived (3.4s), so `answered after 3s (median of 2 timed, 1 from before this build)` is now a sample of two,
which is said in the same breath. And my round-37 figure for reply 3's stored length — `1,134` — was measured by me
off a chat export, not by the app: the report says **820**, the instrument wins, and that is the case for printing the
stored length instead of leaving it to be reconstructed.

**Gates.** `tests/diagnose-test.js` 114 → **124 assertions, 0 failed** (+10: the bullet's wording and its two
readings, `deedReps` as an exact machine shape, no-repeat chats printing nothing, dismissals excluded, two groups with
the larger first, and the card-less approved row counted through `whyA`); `tools/mutation-check.py` 267 → **272**,
each new break killed individually; the audit cross-check exercised end to end on a report generated by the shipping
`diagnose.js`, printing `counted off the rows here, and the report agrees`.

**Publish record (same turn).** `sync-github.sh` pushed `7025ad3..f8426f8`; tag `v1.48.38` carries both assets at
638,509 bytes, and the downloaded copy hashes to `d1c1f1944d5ad35c1d11e6496b263348858f36e6864c0e678975c8716732276e`,
the local build byte for byte. Pages: `apk 1.48.38 / code 242 / web 1.48.38 / rev 6f37ae94f38c / 26 files / web.zip
511,886 B`; the release body is the new `RELEASE-NOTES.md` at 5,821 characters. The shipped APK was opened and read
back: 30 assets, 30 byte-identical to the tree, with `deedReps`, `whyA` and `carry the same reason` all present in its
`assets/js/diagnose.js`. Gates on the shipped tree: `diagnose-test.js` 124/0, `card-rpg-doc-test.js` 130/0,
`version-consistency-test.js` 28/0, `mutation-harness-test.js` 6/0, **146 test files, 0 problems**,
`mutation-check.py` **272 killed / 0 survived / 0 anchors lost**.

**One sandbox event worth recording, because it nearly shipped a stale release.** `~/.local/android-sdk` is excluded
from workspace snapshots, so on this restore `aapt2` was simply gone and `build.sh` died at “compiling resources”.
The failure was safe in both directions: `build-channel.py` refused to publish and said why —
`docs/HordeStudio-latest.apk carries 1.48.37, not 1.48.38 … The APK on this channel is the previous release's bytes` —
which is the guard written after the round-36 near-miss, and it is the only reason a half-built channel cannot go out
with a fresh version number on old code. Recovery is `bash apk-build/setup-sdk.sh` (~400 MB, a few minutes), then
build again. The same restore had also dropped `git remote` and the commit identity; `sync-github.sh` re-asserts both
on every run, which is why `build-channel.py` printed `(no Pages address yet)` when run by hand first and the real
address after. Root APK is now `HordeStudio-v1.48.38.apk` (1.48.37 deleted; only the newest release keeps files).

## v1.48.37 — the transcript answered the harder question: one deed, priced twice, and no sentence anywhere saying it was closed

**Why.** v1.48.36 closed the missing card as a swipe and left one loose end: reply 9 of the device pair carried
`promptChars 10` and a second `+30 XP`, and I asked what those ten characters were. The answer came as the plain
transcript — `uploads/Solo_Leveling_RPG_ledger-ready-Registration_Request_Freelance_Hunter.md`, 7,857 B, 92 lines,
exported 8:15:11 PM — and it was `I continue`, not a request to price the same fight again. Which is worse, not
better: the prose on that turn opens *another* gate (`The purple sky dims as another gate pulses open behind you …
two green orcs shamble forward`) where nothing falls, and the award attached to it repeats the previous turn's
byte for byte — `*(+30 XP “Clearing three goblins at the edge gate” · turn 17 → 60 XP · level 4)*` against the
`· turn 15 → 30 XP · level 2` line under `I loot the bodies`. `state applied` twice, `rule '20 XP per level' ·
ruleCap 40`, standing `level 4 · 60 into it`. One deed, paid for twice, with the player's yes on both.

**A working hypothesis of mine, dropped on the way.** I had assumed the `· turn 15` in the note meant a second award
renderer, since `rpgLedgerNotes` writes `API.rpgAwardText(e) + ' \u2192 ' + total + ' XP' + ' · level ' + \u2026`
(`app.js:2935`) with no `turn` in it. There is one renderer: `rpgAwardText` itself appends `· turn N`
(`api.js:1982`), beside the reason at 1980 and the speaker at 1981. That matters for evidence hygiene — note text
proves nothing about double payment, since a row can only produce one note; the *totals* do (30, then 60), and so does
`ruleCap 40` sitting beside two 30s on consecutive turns.

**The channel.** `rpgApprovedLine` (`api.js:2371-2427`) is the only place in the request that holds the exact deed
string, and it quoted it whole inside a sentence that then forbade copying *the amount* — the one component a re-count
of the same event has no use for. `what = rpgAwardText(last)` was the culprit line, and `never copy a past amount`
the one rule the duplicate did not violate. The `declined` list has had the right shape since v1.48.33: fold by deed
(`label.toLowerCase() + '@@' + why.toLowerCase().slice(0, 40)`, `api.js:2090`) and tell the model `do not offer again
in this chat`. The approved side had a number.

**The fix, and the veto I took back out.** Shipped: the settled deeds are now named as closed, each one exactly once,
and `what` degrades to `+30 XP` when there is a deed list to carry the name — three most recent, newest first, rows
with `xp <= 0` or a `cut` skipped because a veto is not a precedent, a label that is nothing but `+15 XP` treated as
naming no event at all, the reason bounded by `rpgAwardIn`'s own 200 and by nothing else. Folded on the **deed
alone**, deliberately the other way round from `declined`: what is refused there is a number for a kind of event, what
is settled here is an event, and keying on the label would have let a `+25` re-count through under the very name the
ledger holds. Written and then removed: the mirror check in `rpgApplyUpdate` that zeroes a duplicate award and
reports it on the row like `the ledger holds no such item, so nothing was taken out`. It decides a proposal, which
the app must not do, and it would be wrong when the goblins genuinely come back — only the prose knows, and the
player reads the prose. So the card still asks and the tap still pays; the ask now says what the ledger already holds.

**Gates.** `tests/rpg-status-test.js` +15 assertions on the clause (named once; not quoted in the amount clause;
+30 and +25 for one deed fold to one entry with the newest wording kept; four deeds print three, newest first; a cut
row and a bare-amount row list nothing; one line only), 283 assertions in the file before this round and 298 after,
0 failed. `rpg-log-test.js` 54, `transcript-rpg-test.js` 73, `rpg-progression-test.js` 63, `card-rpg-doc-test.js` 130,
`diagnose-test.js` 114, all 0 failed; `tools/mutation-check.py` **261 → 267 entries**, the six new breaks killed
individually with `--only`. `tests/version-consistency-test.js` is what makes an `api.js` edit incomplete until
`build.sh` and `build-channel.py` have run: it opens the APK on the channel and compares `assets/js/app.js` and
`assets/js/api.js` with the tree byte for byte, so a release whose version string is new and whose code is last
week's fails the run (it caught this one at `1 != 2` before the stamp, and passes at 2/2 after).

**One mutation entry went stale the way it is supposed to.** `the echo writes its own award wording instead of the
ledger's` — a v1.48.30 break aimed at `var what = last ? (rpgAwardText(last) || …)` — reported `found 0 times, want 1`
the moment I rewrote that line, because its anchor is a quote of the source it is meant to break. That is the check
doing its job rather than failing: a list of 267 breaks is only worth what its anchors are, and an anchor that no
longer exists means nobody re-read the entry when the code moved. It is now aimed at the fallback branch, and a new
assertion makes that branch non-decorative — with no deed listable, the clause must still print the ledger's own
sentence, `+5 XP · turn 7 (cut down: the cap left 15 XP in the bank)`, which a hand-rolled `'+5 XP'` cannot.
`tests/mutation-harness-test.js` (the anchor self-check the release runs on) went 5/1 → 6/0, and
`tools/mutation-check.py` finished at **267 killed / 0 survived / 0 anchors lost**.

**Publish record (same turn).** `sync-github.sh` pushed `b2b3129..2bd372b`; tag `v1.48.37` carries both assets at
634,413 bytes, and the downloaded copy hashes to
`c18722bb3a1b245f3dca0411d9c6823a747c1abd7a57eae50209303d2916741f`, the local build byte for byte. Pages:
`apk 1.48.37 / code 241 / web 1.48.37 / rev 03fed1de742d / 26 files / web.zip 510,980 B`; the release body is the new
`RELEASE-NOTES.md` at 5,607 characters. The shipped APK was opened and read back: 30 assets, 30 byte-identical to the
tree, and `Already settled and paid for in this chat` is present in its `assets/js/api.js`. Gates on the shipped tree:
`rpg-status-test.js` and `card-rpg-doc-test.js` 130/0, `diagnose-test.js` 114/0, `version-consistency-test.js` 28/0,
`mutation-harness-test.js` 6/0, whole battery with no suite failing, `tools/ledger-audit.py --diagnose` still clean on
both device files. Root APK is now `HordeStudio-v1.48.37.apk` (the 1.48.36 copy deleted; only the newest release keeps
files attached).

**What the next export can actually settle.** Two numbers, and neither is the block rate. (1) Whether any second
approval carries a `reason` already on the settled list — the clause earns its place only if that stays at zero. (2)
Whether reply 3 of the first report now reads `swiped-or-reroll` rather than `swiped`, which is the instrument
admitting what it cannot know about a row it did not stamp. The product call that is still nobody's but the user's:
swiping away from an unanswered card deletes that card silently, and a toast is one yes away.

## v1.48.36 — two exports of one chat, 37 seconds apart, retired a fingerprint and a label

**Why.** The instruction at the end of v1.48.35 was: update, diagnose the same chat *before* sending anything, then
send one message and diagnose again. That was done, and both files are in `uploads/` —
`…Registration_Request_Freelance_Hu-202612031746.hordiag.md` and `…202612031747.hordiag.md`, `app 1.48.35 · files
be317ec9883b · Store v1.48.35`, so the web overlay reached the phone and the report could read its own build back.
The first file closed the case; the pair exposed two defects in the instrument, and one of them was in a number this
project has been quoting since v1.48.34.

**The case, closed.** Reply 3 — 1,064 characters, block at 87%, `changes 1`, `state none`, the row that three
hypotheses were spent on — prints `no card: swiped`. A re-roll or a swipe replaces `msg.text` with another take and
deletes `rpgStatusProposal` with it (`app.js:7014-7021`), so the block was emitted, the card was built, and the player's
own gesture removed it. `unoffered`, the one word that would have meant an offer-layer bug, appears in neither file, and
`stats.noCard` is `{swiped: 1}` in both. Accounting for all nine replies: six with nothing settled on the turn, one
approved card, one swipe-deleted card, one reply predating the stamps. The chat is *correct*, and the model's arc-end
pricing (reply 7 ends the fight silently, reply 8 pays it) stands as the only real behavioural finding.

**Defect 1 · the fingerprint moved when nothing was edited.** `ahr5k0` → `tqkbwa` between two exports of the same chat
37 seconds apart. `fingerprint(ask + NUL + rule + NUL + postHistory)` covers the ask, and the ask quotes the ledger —
`APPROVED BY THE PLAYER in this chat: …` is assembled by `rpgApprovedLine` from the rows in the request — so one
approval rewrites the hash. Two of the claims shipped with v1.48.34 are therefore false as written: the hash does not
identify a card era, and "two runs share it only if all three match byte for byte" cannot attribute a card edit,
because a run also moves it. The fix is to stop asking one number to do two jobs: the run hash stays (it is exactly
right for "were these two replies made under identical instructions", which is what §45 used it for) and
`fingerprintCard(rule + NUL + postHistory)` is added beside it, in the header sentence and in the machine block, as
the one that survives a chat growing. `tests/diagnose-test.js` proves all three halves of that on the real case:
playing a chat on moves the run hash, leaves the card hash alone, and one word added to the card's post-history moves
both.

**Defect 2 · a swiped row mixed two texts in one line.** `gen` is stamped on the take the model generated; the swipe
then replaces the stored `text` with a different alt. `replyRows` takes `len` from the stamp and `text` from the row,
so on that one row `chars`, `blk`, `at%` describe one text and the quoted tail another, and nothing said so — the same
class of artifact as the ask-size "discrepancy", found the same way. The row now carries `rawLen`, `alts` and `altIdx`
and prints `take 2 of 2 selected · generated take 1,064 characters, the text now stored 172`, with the sentence
naming which measurement belongs to which text, and the coincidence-guard when the two lengths happen to match.

**Defect 3 · `swiped` over-claimed on a row too old to have a mode.** A re-roll and a swipe both leave `altIdx` off
zero. An age rule was written first — a re-roll restamps `gen` onto a row whose `createdAt` belongs to the first take
— and it was thrown out before it shipped: `gen.at` is always younger than the row by the entire generation wait,
which on this provider runs to minutes (reply 3's own `wait` is 3m), so every slow plain reply would have been called
a re-roll. The mode field is the only sound separator, and pre-1.48.35 rows do not have one, so the label splits:
`swiped` when the mode was recorded and says `normal`, `swiped-or-reroll` when it was not, with a summary line saying
plainly that the file cannot tell them apart. Reply 3 reads `swiped-or-reroll` on the next export. That is a weaker
claim about the past and a true one.

**Also: the ask-version line stopped crying wolf.** Two ask lengths printed `these rows are not comparable to one
another`, and in this pair the difference (4,914 → 5,440) is the ask quoting a fresh approval — growth, not a changed
setting. The line now names both ends, says growth is expected and why, and keeps its alarm for the one thing a row
can prove: a `replyCap` that differs across the run prints `the reply cap itself moved during this chat: 400 → 300
tokens`. The rule text and the suggestions switch still cannot be checked per reply — they only ever show up as the ask
changing size for a reason that is not growth — and the sentence says that instead of implying coverage it does not
have.

**The first proposal ever measured from tap to tap.** Reply 9, sent after the update: `mode normal · blk 271 · atPct
68 · changes 1 · state applied · ask 5,440 · sent 16/16`, and `proposals | 2 approved for 60 in total · … · answered
after 6s (median of 1 timed, 1 from before this build)`. Six seconds between the offer and the yes, and the untimed
one correctly labelled as predating the field rather than counted as instant. `withBlockMed` moved 335 → 397 and the
silent-versus-block gap narrowed from 126% to 90% on one more data point — direction of the §46 reading, not proof of
it.

**Gates.** `tests/diagnose-test.js` 103 → **114 assertions, 0 failed** (+11: the swipe provenance and its two
lengths, `swiped-or-reroll` on an unstamped row and `swiped` on a stamped one, the absence of the sentence when nobody
swiped, the three fingerprint halves, the growth sentence, the cap-movement sentence). Four `tools/mutation-check.py`
entries added (261 total, each individually killed): the mode-less `swiped` shortcut, the provenance block switched
off, `fingerprintCard` deleted, the cap check disabled. `tools/ledger-audit.py` gained a `no card` column so the word
sits beside the row instead of below it, and its G0 line reads `every row that could have produced a card says why it
did not` on both device files.

**Still open, and it is a product question now, not a diagnostic one.** The mechanism that swallowed reply 3 is
silent by design: swiping to another take deletes its card and says nothing. A one-line toast (`that take had an
unanswered status card — it goes with it`) would cost nothing and is the obvious next thing; it is UI, not ledger, so
it does not touch the veto. Held back pending a yes or no, because everything else in this thread is now settled.

**Publish record (same turn).** `sync-github.sh` pushed `4eb8a2c..48a9850`; tag `v1.48.36` carries both assets at
634,413 bytes and the downloaded copy hashes to `71010a2cc65f0fdc8f7cde109cab73d50d018c191c2e418781c41bacd29ba8e0`,
the local build byte for byte. Pages: `apk 1.48.36 / code 240 / web 1.48.36 / rev 5e9f4a41da85 / 26 files`. The
published asset was unzipped and read back: `fingerprintCard`, the `swiped-or-reroll` split, the swipe provenance and
the cap-movement sentence are all present in its `js/diagnose.js`. Gates on the shipped tree: `diagnose-test.js`
114/0, `version-consistency-test.js` 28/0, `card-rpg-doc-test.js` 130/0, whole battery with no suite failing,
`mutation-check.py` **261 killed / 0 survived / 0 anchors lost**.

**And one thing the second file said that is not a diagnostic problem at all.** Reply 9 is clean by every measure this
project has ever cared about — `mode normal`, a block at 68% of a 397-character reply, `changes 1`, approved in 6
seconds — and it is a **duplicate**: its reason is `Clearing three goblins at the edge gate` for +30 XP, byte-identical
to reply 8's, and the standing row reads `2 approved for 60 in total · level 4 · 60 into it`. Read against the ask,
the mechanism is visible: the approved line names the most recent deed and amount verbatim (`the most recent was +30
XP “Clearing three goblins at the edge gate” · turn 15`) and forbids copying the *amount*, which is not the same
as forbidding copying the deed — so the ask holds out the exact string to re-use and then asks the model not to.
The refused half of that machinery already has the other shape: `REFUSED BY THE PLAYER, do not offer again in this
chat` with a list that folds on `label@@reason`. Whether the ledger needs a paid-deed mirror of that line is an open
call, not a finding: reply 8 and reply 9 are 21 seconds apart and the prompting turn was 10 characters long, so
either the model re-scored one fight or the player asked for the same beat again and the reason text is merely lazy.
The report can show both rows and cannot tell them apart; the chat can.


## v1.48.35 — the first report from a phone: capacity exonerated, and the report learned to say why

**Why.** v1.48.34 built the instrument and said, in its own release notes, that a sandbox fixture is not evidence: the
question had to be answered by a file a player uploaded from a real chat. It has now been answered that way. The file
is `uploads/Solo_Leveling_RPG_ledger-ready-Registration_Request_Freelance_Hu-202612031638.hordiag.md` — 42,316 bytes,
235 lines, written on a handset under `openrouter / nvidia/nemotron-3.5-super-vl:free`, temperature 0.85, top-p 0.95,
repetition 1.1, reply cap 768, fingerprint `ahr5k0`. Everything §45 predicted the build would carry is in it: per-reply
`p` stamps on 7 of 8 rows, block offsets as percentages (87% and 62%), the last 90 characters of every reply, the
rule setting as `| 20 max:40 |` rather than the `manual` that v1.48.34 fixed, the ask quoted verbatim, the card's
post-history verbatim (3,739 characters), 60 provider requests, and the rebuilt request with its offsets inline.

**What the file says, before anyone interprets it.** 8 replies · 2 carried a block · 6 did not · `unclosed 0` ·
`unreadable 0` · `finish stop` on all 7 stamped rows · request bytes 20,259 to 25,382 against a 128,000 cap ·
`sent == turns` on every row · silent replies *longer* than the ones that answered (median 756 against 335, and
`silentOverP90 0`, i.e. not one silent reply even approached the longest block-bearing one). The provider's own log for
this key: 60 requests, all 200, completions 7 to 391 tokens against a 768 cap.

**So the two hypotheses this cycle began with are both dead.** Not room — three quarters of the request budget was
unspent on every turn, and no reply came within 377 tokens of its cap. And not the strip: `stripRpgUpdate` has exactly
one call site (`app.js:3861`), 18 lines *after* the stamp at `app.js:3843`, so a `blk yes` in the report is a block
that was really in the reply and a missing block is a block that was really missing. What is left is eligibility in the
only sense that matters here: on most turns this model decided there was nothing to propose. The tails say which turns
those were — every silent reply ends mid-motion ("the screen flickers, waiting to lock onto a result", "the door to
Chamber 9 rattles as someone tests the handle from the hall", "something small and green shifts in the gloom"), and the
+30 XP for that same fight appears one reply *after* it reads as over (reply 7 ends "No more green shapes move in the
gloom" carrying nothing; reply 8, 335 characters, carries the block with the reason "Clearing three goblins at the edge
gate"). A model that settles an arc at its end rather than in each turn inside it produces exactly this file: a low
block rate, a perfect block quality rate, and a ledger that is correct.

**What shipped, then, is not a card edit. It is three ways in which this report could print something that looked like
a finding and was an artifact of the instrument.**

> **1 · The mode a reply was generated in was never recorded.** `App.generateReply` attaches a proposal only on a plain
> turn (`app.js:3876`: `enabled && suggestionsEnabled !== false && !(opts.rerollFor || opts.replaceBubble ||
> opts.continueFor)`) so that a continuation cannot spawn a second status prompt for words the player is about to read
> once. That is correct behaviour with a catastrophic side effect on a phone report: a reply that emitted a block and
> was never going to be offered prints `state none`, byte-identical to a reply the model refused to answer. `factsFor`
> now stamps `mode` (`normal` / `reroll` / `replace` / `continuation`), `app.js` passes `opts` into it, and the stamp is
> taken before the strip, so it is free.
> **2 · `whyNoCard`, the word that separates an exemption from a failure.** Every reply row now carries the reason it
> produced no card — `spun:continuation`, `spun:reroll`, `spun:replace`, `swiped`, `unread`, `empty`, or `unoffered` —
> read off the mode, `m.continuationOf` (which is stored on the bubble, so a continuation is still identifiable in a
> chat that predates this build), the parse verdict, and `altIdx`. `unoffered` is the one with no innocent reading —
> block read, lines standing to be offered, no exemption — and it is now also a summary line and a field in the machine
> block. The section that lists replies that did not land gained these rows to its filter, which previously could not
> contain a reply that had produced a block, however badly it had been mishandled.
> **3 · A field read that no code ever wrote.** `offered()` had `asked: p.at` and `decided: p.decidedAt`; the only
> fields the app writes on a proposal are `state`, `reason`, `changes`, `createdAt` (`app.js:3877`), so `decAt null` in
> the real file is a fact about `diagnose.js`, not about the chat. `asked` is gone, `made` reads the field that exists,
> and both exits from a card now stamp `proposal.decidedAt = Date.now()`. The standing row can therefore say
> `answered after 40s (median of 1 timed)` — and, on a chat from before this build, `no tap times in this chat, so how
> long a card waited is not knowable here` instead of a null dressed up as a measurement.

**One apparent defect that was checked and cleared.** `askChars 5,440` in the header against `ask 4,914` on every row
is not a disagreement between two measurements of one thing: the rows rebuild the ask inside the turn, the header
rebuilds it now, and the ask quotes numbers counted off the rows it is given — 15 turns in the rebuild against the 4
that reply 3 had. The report already said to believe the row. What it did not have was the comparison that means
something, so it now prints the set of ask lengths over the stamped replies: `one version only` is a real exoneration
(it means no reply ran under a different rule, ceiling or suggestions switch, since all three are quoted into that
length and the sentence inviting a block is one of them), and more than one version says plainly that the rows are not
comparable to one another.

**Verified on the real file, not only on the fixture.** `tools/ledger-audit.py --diagnose <file>` used to require a
chat export beside it, which a phone player does not have; `export` is now optional and the run opens with **G0, the
report against itself** — the header's ten counts recomputed from the per-reply rows, every `atPct` recomputed from
`blk / len`, and `sent` checked against `turns`. On the device file all ten agreed, both percentages recomputed exact,
and 7 of 7 stamped rows sent every turn they had. G0 also prints, on that file, that no-card reasons are absent because
it was written by v1.48.34 — a report from this build will not be able to hide that.

**Gates.** `tests/diagnose-test.js` 82 → **103 assertions, 0 failed** (+21: the four modes, the mode's inability to move
`blk` or `changes` — observation only — each `whyNoCard` word, that a card which was made ends the accusation, that a
spun reply stays spun after a swipe, that a silent reply is handed no reason it did not earn, and the three timed-row
cases). Four of those are load-bearing in `tools/mutation-check.py` (257 mutations, each killing at least one suite):
ignoring an existing offer, dropping the stored-row fallback for continuations, stamping every mode as `normal`, and
removing the dismiss-side timestamp. The `1.48.34` literal in the test is gone: the sandbox store version is now read
out of `js/store.js`, so the assertion checks that the shipping number reaches the file rather than that a release
happened.


**Still open, and it is not a code problem.** Capacity, parsing and the strip are finished hypotheses; card-side
eligibility wording is the proven dead end (six rounds: any condition sharing the trigger sentence drops proposals from
70–80% to 22% to 0%, because a sentence that authorises an action cannot also be the sentence that withholds it). What
is left is whether an ask can make a model price the *middle* of an arc as well as its end without breaking the end —
and the only honest way to test that is a second phone report on this build, which will also show, for the first time,
which of the replies in that chat were never eligible for a card at all.

**Publish record (same turn).** `sync-github.sh` pushed `eb53ef9..a92cabe`; the release workflow created tag
`v1.48.35` with both assets (`HordeStudio-latest.apk` and `HordeStudio-v1.48.35.apk`, 634,413 bytes each) and the
downloaded copy hashes to `c069938e18544ddc1f37adc90f90491de877410186628d1d33851f3e20b0b9f5`, which is the local
build byte for byte. Pages `version.json` re-read after publishing: `apk 1.48.35 / code 239 / web 1.48.35 / rev
be317ec9883b / 26 files / apkSize 634,413`, notes 6,392 characters taken from `RELEASE-NOTES.md`. The published
asset was unzipped and read back rather than trusted: `mode` and `whyNoCard` are in its `js/diagnose.js` and both
`proposal.decidedAt = Date.now()` writes are in its `js/app.js`. What the record does not cover: the three fixes in
this release are unverified on a handset — unlike the report they came out of, which was written on one. The next
`.hordiag.md` is the one that either shows a `no card: unoffered` row or closes the question for good.

## v1.48.34 — a chat can be diagnosed from inside itself

**Why.** Rounds 21 through 33 answered "why did that reply not carry a block?" by exporting a `.md` and a `.json` and
arguing from reply length. That was never going to get further, and the reason is structural rather than a matter of
patience: an export is built from the stored row, and the stored row is the text *after* `stripRpgUpdate` has taken
the proposal out of it. Checked against `store.js`, an assistant row carries `role`, `text`, `createdAt`, `image`,
`imageCaption`, `autonomous`, `continuityProposal`, `finishReason`, `rpgAward`, `rpgProposalState`,
`rpgStatusProposal`, `rpgUpdateUnread` — no model, no provider, no temperature/topP/topK/repetition penalty, no
reply cap, no prompt or completion tokens, **no rule text, no card instructions**, and no statement of where in the
reply a block sat or whether it was closed at all. Two runs made under two different cards are indistinguishable in
the file, so every card-side conclusion this project has drawn was drawn from prose the model wrote, not from the
conditions it wrote it under. And because `lastAssembly` holds the last *build* rather than the last generation —
`⋮ → Prompt & context inspector` calls the builder again for its preview — opening the inspector after a bad run
destroyed the only record of what had been sent.

**Change.** `js/diagnose.js`, `global.Diagnose = { factsFor, report, quantiles, fingerprint, _open }`. (1) `factsFor`
stamps the context facts and the rules block onto the payload at the moment the reply is accepted, before
`rpgAward`/`rpgProposalState` are computed and before the strip, so the export reads them off the stored row and no
later build can overwrite them. (2) The ask string is handed out (`API.rpgStatusPrompt`) and carried verbatim,
alongside the stored rule text, its raw JSON when the rule is a curve object, and the card's `postHistory` verbatim;
`fingerprint` is a 32-bit hash over those three strings, so a card edit changes it and two chats share it only on a
byte-for-byte match. (3) Per reply: length, the block's offset as a percent, and three verdicts a stored row cannot
express — never emitted, emitted and never closed, emitted and unreadable — plus the raw tail, so a block that was
never stripped is visible as itself. (4) The provider's own account from the usage counters (status, rate limits,
prompt/completion tokens) and the app's own log tail. (5) A machine-readable ```json fence the audit tool parses.
`⋮ → Diagnose this chat` writes `<Character>-<Chat title>-<YYYYMMDDHHMM>.hordiag.md` to Downloads, ~26 KB, and the
file names the build, the chat and the moment. It is **detection only by construction**: no award, no cap, no
re-pricing, no dropped line, nothing that touches the veto.

**Tests.** `tests/diagnose-test.js`, 82 assertions: every row of the header (including a chat's own overrides rather
than the defaults), the three verdicts proven on three crafted replies, the em dash for unrecorded numbers,
`num(null)` returning null and not zero, the fingerprint changing on a one-character card edit, the JSON fence
parsing, and the wiring (menu row, dispatch, the stamp sitting before the strip, `index.html` loading the module,
`API.rpgStatusPrompt` exported exactly once — a duplicate export once made a mutation survive, so the count is now
asserted), and the `| rule setting |` row's curve reads `20 max:40` and not `manual`. Six entries added to
`tools/mutation-check.py`: 253 breaks, each of the six individually `killed /
0 survived`. Whole battery 146/147 with only `version-consistency-test.js` red, and that test is the release gate:
it compares shipped assets against the APK, `diagnose.js` is new and `app.js` moved, so it goes green the moment
this version is built.

**Ship state.** v1.48.34, versionCode 238, `tools/stamp-version.py stamp` run, same signing key
(`a1b0e423…105f6`, verified against `apk-build/signing-identity.txt` by `build.sh`), no reinstall.
Built here: `HordeStudio-v1.48.34.apk`, sha256 `e4c99be0cc8fa3a42b4aaa2339e9939568fd0672f2ead4c30f7a9167eed4fc0f`
— identified by hash, not by size — 630,317 bytes on the wire. Assets inside it match the tree file for file
(`diff -rq` clean), and the packaged `diagnose.js` carries the `rpgRuleInput(nr)` fix, `app.js` carries
`Diagnose this chat` + `data-a="diagnose"` + `Diagnose.factsFor`, `index.html:232` loads the module, `store.js`
says 1.48.34 and `sw.js` caches `horde-studio-v1.48.34`. Whole battery 147/147 green after the build — including
`version-consistency-test.js`, which was the gate that had been red. `python3 tools/mutation-check.py` run whole
for the first time in three rounds: **253 killed, 0 survived, 0 anchors lost** (it refuses a whole run while any
named suite is red, so the rebuild was what unlocked it).

**Publish record (same turn).** `sync-github.sh` pushed `8b5add6..0ac184d`; the release workflow created tag
`v1.48.34` with both assets (`HordeStudio-latest.apk` and `HordeStudio-v1.48.34.apk`, 630,317 bytes each; the
downloaded copy hashes to the build above) and 4,139 characters of notes from `RELEASE-NOTES.md`. Pages
`version.json` re-read after publishing: `apk 1.48.34 / code 238 / web 1.48.34 / rev ff0210a78fed / 26 files`.
`build-channel.py` printed `channel (no Pages address yet)` because it runs before the sandbox re-adds the git
remote, and that is the one place the address comes from — harmless here, since `update.js:16` already holds
`https://tensozanghetzu-hub.github.io/horde-studio-apk/`, which `bake_default_url` leaves alone rather than
clearing. What the record does not cover: nothing in this release has been run on a phone yet. The stamps exist
only once this build is installed, and the first `.hordiag.md` that says anything new is the one the player
uploads from a chat played after it.

## v1.48.33 — a refusal names the deed, and an event with no number under it is scenery

**Why.** Round 30 was a fresh play on v1.48.32 with the v3 card, and the export measures it exactly: 27
assistant replies, 16 with a block (9 approved, 7 dismissed), 11 with nothing. Approved Σ 220 XP == final 220,
level 12 on a 20-per-level curve, 0 echoes of the status window, 0 stray tags in stored text, and the bag
holding the three rows the loot reply named. The ledger was honest; the asking was not. All 7 dismissals were
traversal or scenery — *walk into the city streets*, *sign the waiver*, *pick up three pebbles*, *cross the
rubble-strewn floor* — and 4 more refusals had already scrolled out of the model's five-row memory.

**What changed, in the prompt.** The enumeration of scoring events got a test attached to it, not more
examples: *SCORED here means the rule states a number for THIS kind of event, because an event-shaped moment
with no number under it is scenery: crossing a floor, arriving, walking into a room, looking, waiting, weather
and talk earn nothing however grand the room is.* v1.48.32's freedom (position inside a reply is free, which
reply is the contract) is untouched and sits in the same sentence family.

**What changed, in the record.** `{label, at}` became `{label, reason, key, at}`: the refused row now carries
the model's own reason, shown to the model ("+30 XP for crossing the rubble-strewn floor…") and in the sheet
and review hints. The reason is stored where the label already was — `rpgApplyUpdate(…, {decline:true})` — so
no new write path, and no heuristics: the app still never decides whether an event is worth anything.

**The bug that fell out of it.** `rpgNormalize` folded the refused list on the LABEL alone. Labels are amounts
(`+30 XP`), so two refusals of different deeds collapsed into one entry, and because the new entry is prepended
the OLDER refusal was the one discarded — a dismissed traversal could delete a dismissed kill worth the same
number, and the model could be told not to offer an award the player had approved. Measured on the round-30
shape before the fix: 3 distinct refusals at +30 arrived as 1 row. Keyed on amount + deed prefix now; identical
phrasings still fold, and a legacy row without a reason folds on the amount exactly as it used to.

**How it is held.** Three assertions in `tests/rpg-status-test.js` for the bound; six in
`tests/rpg-progression-test.js` driving the real review→Dismiss path, including the legacy-shape case and the
two-deeds-one-amount case that the old fold got wrong. Four entries in `tools/mutation-check.py`: drop the bound,
drop the re-pricing sentence, send the amount only, or fold on the label again — each turns a suite red.

**Not done.** Whether the bound changes what a model writes is measurable only on a phone, in a play, on the
next export. The rate to look for is in `uploads/round30/notes.md`: 16/27 replies with a block, 7 of them
dismissed-for-walking. If a later run still proposes on travel, the next lever is the enumeration itself
(removing "a gate … cleared" from the app's list, since a card is the right place to name a game's events) —
and that is a decision to make with a measurement, not with a hunch.

## v1.48.32 — the ask named the reply, not the scene: an award may not wait for the loot

**Why.** Round 27 was a fresh play on the ledger-ready card, and the export is exact: 23 rows, two approved
awards, and the kill replies carry `rpgStatusProposal: null`, `rpgAward: null`, `rpgUpdateUnread: null` while
the loot replies of the same scenes carry `+30 XP` with the *slaying* named in the reason. The bag came through
counted (`Goblin ear ×3`, `Cracked bone dice ×2`), so the card's teaching worked; the timing did not. Two
things produced it — the card's example turn bundled an `xp` row into a loot block (v3, now fixed at the
source, and the generator refuses to build a bag example that bundles an award), and the app's own ask:
"set down right after the moment it settles or at the end". That is the reply-end rule, but "the moment it
settles" is a scene-level noun, and a search of the bodies settles a kill as far as a narrator is concerned.
A loose sentence in the prompt is a bug the card author gets blamed for, which is what the last two rounds of
card rewriting were.

**What changed.** `api.js` `rpgStatusPrompt`, one sentence, no new rules: *either is read — WHERE inside the
reply is free. WHICH reply is not: the block belongs to the reply that narrates the event, so do not carry a
row forward to a later reply that only counts, collects or sells what this one already settled.* The freedom
v1.48.x bought in round 9 (a reply that keeps narrating must still pay, so position may not be the price of a
reward) is kept and made explicit; only the deferral is closed. Parser, veto, cap, bank, refusal and the
back-tally permission are untouched — this is wording, and the app still counts nothing by itself.

**How it is held.** Three assertions in `tests/rpg-status-test.js` (the bound, the do-not-defer, and the
freedom-and-bound-in-one-sentence), plus one new entry in `tools/mutation-check.py`: removing the bound clause
makes `rpg-status-test.js` red — `KILLED 1`, not a silent pass. `tests/mutation-harness-test.js` re-checks the
anchor on every sweep, so the entry cannot rot with the file it points at.

**Also in this release, the general-hygiene half.** Five places in `js/api.js` illustrated themselves with one
player's material: the `v1.48.28` stack comment named `Red orc mana stone ×2` (it says `Torch ×2` now, the same
object that comment's own `remove` example used); the inventory-`add` comment quoted `+ Goblin ear ×3`; the two
`v1.48.19` notes on stale level-facts named the test player inside the remembered sentence; and the
`v1.48.13` note about tags that must not be stripped named the card it was learned from. All five now describe
the behaviour without the case's nouns, and `grep -in "goblin\|mana stone\|bone dice\|rusted chain\|Blu\|Solo
Leveling" horde-studio-mobile/js/*.js` returns nothing in the shipped app.

**And the class is checked now, not cleaned by hand.** `tests/generic-check.js` derived its banned names from
cards' *names* only, which could not have caught any of the five: a card on disk does not own the loot a play
invents, and this card's suggested inventory is empty. It reads the `inventory` lists of the recorded exports
under `uploads/` too (8 phrases, 4 exports, derived by the same rule that strips a stack count), and it decides
"this word is app vocabulary, so it may appear" from **comments removed** — prompts, strings and UI text only.
That last part is the fix: the old filter let a name become "vocabulary" the moment it was written into a
comment, which licensed every later comment to reuse it. Sabotage-tested — one round-24 item name pasted back
into an `api.js` comment fails the check by line number; the same name in a fixture's bag with the comment
removed does not, because a word the prompt needs is a word the app has. `tests/generic-check.js` derives its banned names from the cards on disk, and with
`character-cards/` holding the rebuilt card it compares 576 card strings against `js/`; that is the check that
catches this class, and it now runs for real instead of printing `skip`.

**Not done.** The ledger-ready card itself keeps moving in `character-cards/` (regenerable by
`uploads/card-fixes/make-card-ledger-ready.py`, asserted by `add-round26-card-edit.py` into
`uploads/CARD-FIXES-rpg-ledger.md` §38); it is not shipped in the app and the app must never depend on it.
Whether this sentence changes what a model writes can only be measured on a phone, in a play, on the next
export — three rounds have now shown that a prompt sentence can be read in a way its author did not mean.

## v1.48.31 — the fact ceiling cut sentences and did not say so

**Why.** Round 24's audit was aimed at the fields that shipped in v1.48.30, and the fields held: the four
stats and two skills in the turn-46 export are clean single-case entries, the award chain replays to 470 XP
without a unit of drift, five dismissed proposals left three unique labels in `declined` (the dedup is by
label, which is the design), and every award footer in the `.md` now carries its rows. What the audit found
instead was in the memory layer, in a line the export quoted verbatim: fact 13 of 15 read
`Blu carries a mana stone, … cracked bone dice, and a` — a stored fact of exactly 200 characters ending on a
dangling article. `applyChatMemory` clipped every fact with `.trim().slice(0, 200)`, so a longer fact lost its
tail with no marker; in this chat the lost tail was `short length of rusted chain`, which was also the only
place the chain existed in memory at all: the model had omitted it from the block twice (rows 69 and 85 narrate
the loot, the labels carry no `inventory +` row for it), and the bag's `Rusted chain ×2` exists only because
the player typed it. The clip was the app's own damage, on top of a card-side omission, and this is the half
we can fix here: the app must not silently unwrite the one record that contradicts the omission it inherits.

**What.** `chatClipFact` (api.js): word-boundary cut, a `CHAT_FACT_DANGLING` loop that drops a trailing
connector/article/preposition (`and a` — the shape that read as corruption), trailing punctuation trimmed, the
cut marked with `…`, the result guaranteed ≤200. `chatUnclipFact` is the read-time repair the old data needs:
a stored fact at exactly 200 that does not end on sentence punctuation is re-cut through the same function —
`chatFactObjects` is the one reader the sheet, the `.md`/`.txt` exports and the model's prompt all share, so
repair happens everywhere at once and nothing is rewritten on disk; a fact the app never clipped, and one that
legitimately ends at the bound on real punctuation, are byte-identical. The writer now stores the clipped,
marked fact, so new chats are born clean and the reader repair converges rather than diverging: the 193-char
result of clipping the player's own chain fact re-clips to itself and un-clips to itself (both asserted
idempotent). No migration exists for this repo and none was invented: read-time repair is the migration.
Four mutation entries (242 now, was 238) break the reader repair, the dangling-connector loop, the marked
write, and the writer's bound itself; `chatfacthistory-test.js` grew fourteen checks (85, was 71), including
the player's exact 228-character fact as fixture.

**What round 24 also settled, recorded here so it is not relitigated.** The card in play is the round-2 fix
and nothing since: §3 through §36 of the fixer brief were never pasted, by the player's choice, waiting for
the functions to be finished. That fully explains the model's prose-then-silence behavior (loot lines omitted,
turn 59's six sold items reduced to three rows, no `attributes`/`skills` line ever proposed, a `pair of dice`
sent as one) — it is not a regression, and no app change can fix it without becoming a prose parser, which
the rules refuse. What the release must instead do is keep its half of the bargain, which is what this
section is; and when the app is declared complete, the fixer gets ONE consolidated paste, not thirty rounds —
that is §37 of the brief.
## v1.48.30 — two silences: the award line hid the changes, and stats and skills hid their refusals

**Why.** The turn-31 export forced a re-read of the turn-30 conclusion, and the earlier conclusion was wrong.
I had counted `inventory` operations in the `.md` footers, found 14 `+` and no `-`, and reported that no
removal had ever been requested. It had: row 59 stores
`label: "+20 XP, inventory − Dragon scale, inventory − Dragon mana stone, inventory − Red orc mana stone"`.
The `.md` line for that row printed only `+20 XP` because `rpgAwardText` guarded the label with
`if (e.label && e.label.indexOf('XP') === -1)` — and `rpgDeclinedLabel` always begins a label with its own
`+N XP`, so *every* award that moved XP lost every other change from the sentence. The guard existed to keep
the number from being said twice and bought that by swallowing the rest. Row 55 (`+40 XP` for looting the
dragon) was invisible the same way, which is why I said the dragon loot had never been added. So the file
everybody treats as ground truth understated the app, and the player's "it said item removed, I approved it,
the item stayed" was a partial spend of a stack of two on v1.48.28 — exactly the ambiguity 1.48.29's remainder
line closes — plus their own repair of counts lost before 1.48.28, which rewrites the whole bag and is why
`Red orc mana stone` is present after a recorded removal of it, `Orc hide scrap` is absent, the ears read ×3
and the fingers ×1.

**What.** Strip the duplicated number, print the rest:
`var rest = String(e.label).replace(/^\s*[+-]?\d+\s*XP[,]?\s*/, ''); if (rest) bits.push(rest);`. One function
feeds three surfaces — the *Progress log* row, the line under a reply, and the `*(…)*` note in a `.md` export —
so all three are fixed at once and cannot drift apart. Checked on the player's own awards: turn 55 now renders
`+40 XP inventory + Dragon scale, inventory + Dragon mana stone`, turn 59 renders all three removals.
`+0 XP inventory + …` awards are byte-identical to before and a bare `+20 XP` award gains nothing, which is
the regression the old guard was written for.

**Also documented, never stated before.** The record's own bounds: `rpgDeclinedLabel` keeps the first **4**
changes joined and cuts at **160** characters, so a six-item turn is *described* by four while the ledger holds
all six. `CARDS.md` now says it beside the `msg.rpgAward` key list, and the example sentence it quotes is
compared against what the renderer produces rather than typed by hand.

**Verified.** `tests/rpg-status-test.js` renders six `API.rpgAwardText` cases (mixed award keeps removals, the
number said once, reason beside it, loot-only unchanged, XP-only unchanged, `(cut down: …)` intact);
`tests/card-rpg-doc-test.js` lifts `4` and `160` out of `rpgDeclinedLabel` and requires the doc to state those
numbers, and requires the doc's quoted line to equal the rendered line. 146 suites green; the unzipped
`HordeStudio-v1.48.30.apk` still carries no word from the player's card in `api.js`/`app.js`, and the
round-22 sheet lines are all still in the shipped bytes.

**Why the second half.** Round 23 asked four questions of the ledger and three of them were answered "the app
does not read that". Learning *Stealth* from a scroll reaches `skills` only if the model happens to emit a
line; a manually typed `Devour` changes nothing the model is told beyond the name; and `Strength:11` with no
colon, saved once, deletes the stat — because the box's parser reads only `Name: value` lines and saving
rewrites the whole field from what it could read. The bag had been given case-insensitive matching, counted
stacks and narrated refusals in v1.48.28; attributes and skills had been left with exact-string comparisons
that produced *two* entries for one name (`set key=strength` on a held `Strength: 11` stored
`{"Strength":"11","strength":"15"}`) and *zero* words when a `remove` hit the wrong entry. Same asymmetry,
same fix: one name rule for every named field.

**What.** Six pieces, all pinned in `tests/rpg-status-test.js` against the shipped functions:
`parseRpgUpdate`'s attributes branch now accepts `add` (a line dropped at the parser is a proposal that never
exists — the model is not even told, and asks again next turn); `rpgApplyUpdate` folds names through
`rpgNameKey` (case, trim, whitespace runs) for `attributes` and `skills` while `notes` deliberately keeps exact
strings; `attributes add` is the only place the ledger does arithmetic — a whole number added to a held whole
number, refused with a sentence on any other shape, clamped at ±1000000 *and saying so* when it clamps;
duplicate `skills add` and unheld `skills remove` each get their `dropped.push`, shown on the review sheet
under *What the ledger will not take from this update* (retitled from the cap-only wording — refusals are not
all cap) and in the log line as *the ledger refused* (was *the curve refused*); `rpgChangeLabel` spells a
raise `Raise Strength by 2` / `Lower Vigor by 3` instead of an arrow to a total nobody computed; and the
Character sheet strips `[-*•]` and `1.`-style markers in the Attributes box the way the Skills box always
has, bounces a save containing a colonless line with a toast that names it instead of deleting the stat
silently, and counts the lines the 40/80 caps will cut into the save toast. `rpgDeclinedLabel`'s `+ +3`
double-sign is gone. `CARDS.md` gained an *attributes add* row in the table, a paragraph on names, and the
doc test that drives the table both ways now exercises `add` as a promise; eleven new mutation entries (list
at **238**, was 227) each break one of these and are each killed by at least one suite; `card-rpg-doc-test.js`
is at **130 checks** (was 119) and `rpg-status-test.js` grew a v1.48.30 block of assertions. The prompt
sentence telling the model the rules gained the `add` contract in backticks — not single quotes, which closed
the JS string early; `node --check` caught it before anything shipped.

**Design line kept.** No app-side award heuristics: `add` does not decide what a stat *should* be, it adds
the number the change names to the number the ledger holds, and every case where that is undefined is a
refusal the player reads, not a guess. Loot-only and XP-only award rendering is untouched and still asserted
byte-identical. No new CSS: the refusals ride the sheet lines v1.48.29 already renders.

## v1.48.29 — a spend you approve shows its remainder, and `×0` is refused in both directions

**Why.** The player's next export was the test the feature needed: *"it went good. The inventory kind of
worked. It said item removed. I approved it. Still got a few of the things that were supposed to be removed."*
The first replay of it — reading the `.md` footer for `- inventory` labels — suggested a partial spend, and
that reading was **wrong**: this export stores the award as `{xp, from, at, label, reason}` with the block text
gone, so the labels in the footer are all the record there is, and there are **14 `+` lines and no `-` line
anywhere** in either file (`"op": "remove"` occurs zero times in the JSON). Across 61 rows and 18 approved
awards, five awards touched the bag and all five were adds. Turn 59 is the complaint in one line:
`+20 XP "Blu sells dragon scale, dragon mana stone, red orc mana stone, orc hide scrap, frostbitten fingers,
and goblin ears to the association"` — six things sold, no `inventory` line, so nothing left the bag, and two
of the six (the dragon loot) were never in it either. The bag's shortfalls against the replayed adds
(`goblin ear` +6 → stored ×3, `orc hide scrap` +2 → gone, `red orc mana stone` +2 → 1, `frostbitten fingers`
+2 → 1) are the player's own hand edits, which is the documented repair path and folded correctly — the `×3`
is the proof. So the counting was never the bug, and there was no removal misapplied: the app was silent about
a bag it was not being asked to touch.

**What.** In the review sheet, every `inventory` row now carries what the change does: `→ 1 left in the bag`,
`→ gone from the bag`, and for a bare-name spend that leaves something behind, `(a plain name spends one; ×N
spends N)`. It is computed from `after.status.inventory`, which is the same dry-run `API.rpgApplyUpdate` that
writes the real thing, so the preview cannot disagree with the result — the property the sheet was built on
(v1.48.24's “promises nothing the sheet has not already shown”), extended to the one field it did not cover.
To do that without the UI counting, `rpgStack` and `rpgStacks` are exported from `API`: the app reads stacks
through the app's own parser rather than reimplementing it, which is the rule every earlier round of this
ledger exists to keep. `rpgStacks` is `rpgStackList`, so the preview and the fold share one implementation.

**Also: `×0` is now refused symmetrically.** The v1.48.28 guard was `if (c.op !== 'remove' && want.count <= 0)`
— it stopped `add ×0` rounding up to one, but let `remove ×0` through as a spend of one, which is the same
lie in the other direction. The guard is now `if (want.count <= 0)` with the message `a count of zero neither
adds nor spends, so nothing changed`. A bare name is still one, which is the whole point of the notation, and
an explicit zero never silently becomes something else.

**Also: the sheet now states what an award does NOT do.** `reviewRpgStatusProposal` prints, for a change set
with no `inventory` row while the bag is non-empty, `Nothing in this update touches the bag · it still holds
<the bag, with counts>`, built from the same `after.status.inventory` the apply will write. It is the
general form of "the preview cannot disagree with the result": silence about a bag that is not changing is
how a narrated sale read as a refused removal, and no card vocabulary is involved — the check is
`changes.some(c => c.field === 'inventory')`, nothing else.

**Verified.** `tests/rpg-status-test.js` refuses both directions of `×0`, asserts the exported stack readers
are still there, and now **renders the review sheet**: the slice from `App.rpgStatusDefaults` to
`App.sessionMenu` is run in a `vm` with thenable stubs for `IDB`/`UI.sheet`, so the sale-with-no-lines case
is asserted from the HTML the player sees (`still holds Goblin ear ×3, Frost shard`) rather than from a grep of
the source — and the spend case asserts the opposite, that the promise is not made when the bag is touched.
`tests/card-rpg-doc-test.js` exercises `remove Torch ×0` through the real writer (**117 checks**, was 113),
requires `left in the bag` in the `inventory` row, and pins the new `CARDS.md` rule that a `-` line is the only
thing that removes — including checking that the sentence the doc quotes is the sentence `app.js` prints.
Six mutation entries take the list to **225** (the `×0` guard re-pointed at the shipped line, the remainder
text, the exported pair, the spends-one hint, and two aimed at the new bag sentence: its guard and its counts),
all killed, 0 anchors lost. 146 suites green; `version-consistency-test.js` 28/28 after the APK and channel
were rebuilt off the final source. `CARDS.md`'s `inventory` row states the remainder display and the symmetric
zero, and the counted-inventory paragraph now says a half-measure must read as half *and* that prose about
selling is not a ledger write.

## v1.48.28 — an inventory line counts: the ledger and the sheet cannot disagree about what is carried

**Why.** The player's export said it plainly: two red orcs, two mana stones in the ledger, **one** in the
inventory. The writer was a set: `rpgApplyUpdate`'s list branch did `else if (list.indexOf(c.value) === -1)
list.push(c.value)`, so a name handed to it three times in one turn (`+ Goblin ear ×3`) was kept once — the
award record and the sheet told different stories, which is the exact class of defect v1.48.26's ledger work
exists to prevent. The same branch made `remove` a `filter(x => x !== value)`, i.e. *delete every copy*, so a
sale could not have been half-right even by accident. Both are one design decision: a bag is a **counted
stack**, not a membership test.

**What.** `RPG_STACK_RE` (`/\s*[×xX*]\s*(\d{1,6})\s*$/`) reads the count out of the end of the value, so
`Torch`, `Torch ×2`, `Torch x2` and `Torch*2` all parse, and `rpgStackEntry` writes the canonical
`Name ×N` — omitting `×1`, which is what keeps every chat saved before this release reading correctly: a bare
name *is* one. `rpgStackList` folds a list into stacks (merging case-insensitively on the name alone) and is
applied in `rpgNormalize`, so a hand-typed sheet with three identical lines becomes `×3` rather than three
lines, and folding is idempotent on re-open. `add` raises the stack, `remove` spends `N` and clears it at zero
(`left > 0` keeps a partial stack, otherwise `splice`), and three silent failures became said ones: a
`remove` of a name the ledger does not hold, a spend larger than the stack, and `×0` used as an add
(`if (c.op !== 'remove' && want.count <= 0)`) are each refused with a `dropped` note, because an unreported
refusal reads as a completed transaction. `skills` and `notes` keep the set semantics on purpose — the app has
no idea what a second copy of *Swordsmanship* means, and pretending otherwise would be the app inventing
rules a card never asked for. The 80-entry bound is now on **lines**, not units, so a stack does not eat the
list.

**One storage decision, and why.** The count lives inside the string rather than in a parallel map or an
object-shaped entry, because `inventory` is read by the sheet textarea, the `.md`/`.json` exports, the
model's `Inventory: [...]` line and every backup taken since the field existed. A second structure would have
had to be reconciled in four places and would have broken the first old chat that got opened; `Name ×2` needs
no migration anywhere, reads identically in all four, and a player can type or delete it.

**The model is told, per the round-18 rule.** The ask's allowed-changes sentence now carries the notation and
the spending rule (`selling one of three is remove with the plain name — never a count you invent`), the
prompt's `Inventory:` line shows the counts the sheet shows, and the sheet's own hint says what to type. No
card has to change: a card that never mentions quantities is unaffected, and the only real obligation is
naming a thing consistently — the section says so, because stacks that match on the name turn two spellings of
one item into two stacks of one.

**Documentation, which is what this release was mostly about.** `CARDS.md`'s `inventory` row was wrong (it
said "as `skills`"), and the section had no contract a card fixer could work from. It now has: the corrected
row, a *Counted inventory* paragraph, and **The whole contract, for anyone editing a card** — a checklist
opening with the fact that a card must contain *nothing* for the ledger to work (tracking is a switch on the
chat), followed by the seven things not to do, each of which has been seen in a real card. `tests/card-rpg-doc-test.js`
grew from 75 checks to **113**, and the new ones are the load-bearing part: the inventory experiment is run
against `API.rpgApplyUpdate` rather than read off the prose, every bound the doc quotes (8000-char block,
`changes` 1–20, 240-char value, 80 lines, 48/160 attribute bounds, 40-char level, reason 400 read / 200 kept,
±1000000 xp) is checked against `api.js` **and** against the sentence in the doc, the five `{{rpg.*}}` macros
are compared as sets against the ones the code expands, and one assertion exists solely to fail if anyone
reintroduces the stale claim that the model never sees a block. Doc drift is now a red suite rather than a
worse card.

**Verified.** 146 suites, `219 mutations, 219 killed, 0 survived` — seven new entries target the merge, the
explicit count, the partial spend, the two refusals, the emptying, the normalize fold and the `×0` guard.

## v1.48.27 — the per-turn cap defers instead of deleting: a fight settled in one reply no longer loses its XP

**Why.** A player killed a boss plus its minions in a single turn, the model proposed the whole score, and the
cap applied `max` and **threw the rest away** (`rpgApplyUpdate`: `if (lim.max > 0 && Math.abs(asked) > lim.max)`
→ `next.xp = before.xp + ±lim.max`, the remainder only ever mentioned in a `dropped` note). The consequence is
a bad instruction the app was silently giving: *spread a fight across turns or be punished for finishing it*.
That is also the shape of the boss-fight worry the player raised — six minions and a boss in one reply is one
big number, and under a deleting cap the safe play is to hold awards back, which is the failure mode v1.48.25
was written to close.

**What.** `xpBank`, a signed balance on the status: what a turn cannot pay goes there
(`next.xpBank = owed - payout + (asked - now)`) and **drains at the cap on later turns**, including on turns
whose own ask is `+0` (a loot-only proposal still pays out `min(owed, cap)`), so a balance cannot strand. A
turn's *total* movement never exceeds the cap — `now + payout` is capped, not `now` — so the player's pacing
rule stays true instead of being renamed a suggestion. Payout only ever follows a balance **of the same sign**,
so a withheld penalty cannot subsidise a reward and vice versa; the balance nets, and nothing is discarded.
Where the cap is not the model's to fight: `rpgNormalize` clears `xpBank` when the rule has no cap at all
(a manual sheet without `max:` cannot be told it owes XP), and a `decline` writes nothing, so refusing a
proposal neither banks nor releases. Under a curve the cap defaults to one level's cost
(`rpgLimits`: `max: r.max > 0 ? r.max : cost`), unchanged, so banking is live by default there.

**Told, not done silently.** Three surfaces, all from the same numbers: `rpgStatusPrompt` puts
`HELD IN THE LEDGER BANK … the app pays that out at the cap on later turns by itself, so those events are
already counted: do not propose them again, and do not split one score across several replies to work around
the cap` in the block the model reads (the round-18 lesson: a fact the model can see beats a rule it has to
remember); the ask's cap sentence now reads *"a bigger number is not lost, only slowed"* instead of promising a
deletion; the review sheet previews `' · 80 XP held back for later turns'` and renames its hint from *"The
curve will cut this down"* to *"What your per-turn cap will not fit in this turn"*, computed by the same
dry-run `rpgApplyUpdate` that will write it. The `.md` export's ledger line carries
`· 80 XP held by the cap, paying out on later turns`, so a bank is auditable from a file alone — and
`award.cut` already recorded the hold in the reply-level log, which is what keeps `rpgLedger`'s
`floor + Σ` repair agreeing through a whole drain sequence (`changed: false` at every step in the test).

**General, per standing rule.** No card word, no field name from a player's card, no card-specific
predicate: this is arithmetic on the numbers the model itself proposed, applied to any card that has a leveling
system. `CARDS.md` was corrected in the same commit because it had become a lie twice over — it quoted the
old cap sentence verbatim (`tests/card-rpg-doc-test.js` rebuilds that sentence from the generator and it went
red on contact) and it told card authors that *no* chat history contains a block, which v1.48.26 made false.
`xpBank` was added to its documented key set (`rpgStatusDefaults()` is the compared list, so a new ledger key
without a doc row fails the suite).

**Verified.** `tests/rpg-status-test.js` gained a `capDefersInsteadOfDeleting` block: the +120 over a 40 cap
pays 40 and banks 80; a following `+10` pays 10 and draws 30 (total 40, never 70); a `+0` loot turn drains 40
more; `+5` empties the bank at 15; the log stays consistent through all of it and the levels came off the
curve throughout. Plus: a refusal banks and releases nothing; a `-300` penalty banks `-260` with its sign
intact; a positive balance is **not** spent to soften a penalty; a no-cap manual sheet cannot hold a balance;
the prompt says the words when a balance exists and says nothing when it does not. Six mutation entries
(212 total) kill the bank write, the payout, the sign guard, the prompt line, the no-cap clear, and the review
sheet's deferral wording. 146 suites green, `212 killed, 0 survived, 0 anchors lost`.

## v1.48.26 — the transcript held zero proof the format exists; blocks now ride their own rows into the request

Rounds 16-18 kept fixing sentences the model reads. The export pattern finally showed the sentence was not
the whole cause: **the model's own history never contains an `<rpg_update>` block, because the app strips
every one from the reply before storing it** (`app.js:3726`, so the player never sees raw JSON). Measured on
the two test chats: nine parsed blocks between them, **zero** remaining in stored text. So from turn three
onward the transcript is a continuous demonstration that assistant turns end after the prose, and the ask's
static example in the system block competes with dozens of in-context counter-examples. That is exactly the
decay the player reported ("works once or twice, then stops"), and it is why awards came in bursts: whatever
refreshed the reminder (the approved line, the v1.48.21 example, a direct ask) bought a turn or two, then
imitation won again. Old chat: bursts at 47/49/53 and 87/94/96 separated by 16- and 34-reply gaps; new chat:
5 and 11, then twelve silent replies. Same shape, both chats, one mechanism the prompt edits could not reach.

The fix re-attaches, at request time, what the row actually wrote: `rpgReattachBlock(m)` returns
`\n<rpg_update>{"reason":…,"changes":…}</rpg_update>` from the stored `msg.rpgStatusProposal` (which keeps
`changes` and `reason` through review, flipping only `state`), and both transports append it to their
assistant rows (`buildChat`'s message map, `buildPrompt`'s line builder). **Stored text, bubbles, and exports
are untouched** — this changes only what the model is shown, which is what every fix in this feature has had
to respect. State is not filtered: pending, applied and dismissed rows all demonstrate the shape; the
APPROVED and REFUSED lines already carry the outcomes, and the anti-copy sentence rides in the same block.
`joinCutTurns` gained the matching carry: a cut turn's proposal usually lives on the tail row, so the merged
row now inherits the first one it finds (head row preferred), and the re-attached block rides the joined
turn exactly once — the round-13 discovery that a cut reply loses its tail now loses its ledger entry twice
over if this is missed.

`tests/rpg-status-test.js` grows a block of assertions that go through the shipped functions rather than
re-implementing them: the suffix re-reads through `API.parseRpgUpdate` to the same changes and reason;
`API.buildChat` puts the block on its own turn and no other; empty-`changes` proposals (which several older
tests use) attach nothing; stored text is not mutated; and the cut-pair test asserts exactly one block on the
one merged turn. Three mutation entries (reattach off — restoring the strip-everything history; the block
spreading to every assistant row; the cut-tail dropped again) bring the list to 206. This is the first
RPG-side change that does not touch the prompt block's sentences at all: rounds 14-18 made the instructions
true and card-free; the remaining failure was that instructions were never the whole mechanism.

## v1.48.25 — a promise to "propose when the next event settles" is now explicitly not a proposal

v1.48.24 made the player-requested back-tally legal, and the round-17 export shows the model reading that
permission and answering it in the only way the block still allowed: **deferral**. Asked OOC at row 33, it
listed the debt exactly ("Your green orcs, red orc, pale many-limbed creature, and giant copper serpent kills
have not yet been scored") and promised: *"I'll propose XP for them when the next scored event settles."* Row
34 offered the settling event — a kill, narrated to completion, `finishReason: stop` — and row 35 settled it
and paid nothing: no tag, no proposal, no `rpgProposalState`, every row after 11 empty on all three fields.
Verified that the fix was actually in front of it: rebuilding row 35's request through the shipped
`API.rpgStatusPrompt` (state from the export) carries the tally permission and the no-granting clause (3,460
chars, both regexes true). The wall fell; the model walked around it.

The honesty check before calling this an app defect: this model's baseline is sparse — the old chat's longest
gap between ledger events was 16 assistant replies (measured both exports), and 12 silent replies since the
+15 sits inside that band. What is NOT baseline is row 33: the model has never before *told the player it
owed them a proposal*. That behavior is a new consequence of the new permission, and it is exactly the class
v1.48.17/.18/.24 have each caught once — a true sentence the model completes into inaction. Only one reply
is ever read; a promise is a later reply's problem, and later replies don't remember it (row 35 proved
that). So the paragraph that legalized the tally now closes the escape: **"Promising to propose it when the
next event settles is not proposing it: the app reads the reply you are writing and no other, so a deferred
tally survives only if the later reply happens to carry it too. Wherever the ledger owes the player a number,
that is the number to write in this reply."** Same place, no card vocabulary, still one instruction to speak
where the block's own rule is what makes deferral lossy. `rpg-status-test.js` asserts both halves (promise-is-
nothing, and the owes-a-number close), and `tools/mutation-check.py` gained 2 entries — the promise accepted
as payment, and the reader described as re-reading older replies — 203 total. If a later chat promises and
still skips after this, the next lever is not prompt text anymore; it is the model.

## v1.48.24 — the ask said "no later reply can re-score"; the reader can, and a player found the difference

A prompt sentence written as a cost was read as a wall, and it starved the ledger. `rpgStatusPrompt` used to
close its ask with "a turn left unproposed is a turn no later reply can re-score, so when the scene settled
something, say how much." The intent — v1.48.18, measured then — was to price silence, not to forbid it. But
our own reader parses `<rpg_update>` out of **whatever reply is being written**, any turn; the app has no
"turns that can still be scored" ledger state at all. So the sentence was a lie about our own reader, the same
class v1.48.17's comment had already recorded once ("'end the reply with' was a lie about our own reader, and a
lie the model could not act on either way"). Round 16 is the replay, caught by play: after four kills narrated
without tags, the player typed the words the sentence made impossible — *"the System tallies the last chamber's
kills before I touch the door"* — and row 21 narrated past the request entirely (385 B, `finishReason: stop`,
no tag, and `app.js:2862`'s leak test confirms nothing parseable was ever emitted). The serpent kill and the
ring pickup passed untagged too; the player's report was that the model, asked OOC, said **the app handles the
XP** — the most consistent reading of a block whose two loudest lines are "APP-MANAGED LEDGER" and "no later
reply can re-score." The model was not lazy. It was obeying: deferring to an app that cannot count the scene,
and skipping a tally our own sentence had declared unrecoverable.

The replacement states the division honestly, still one sentence pair, no card vocabulary: **"The app never
counts the scene and grants nothing by itself: the ledger learns of the story only through your proposals"**
(which kills the "the app handles XP" escape by naming what the app cannot do), and **"a player who asks for a
tally of turns that went unscored is asking for one now — that is readable and allowed: one block, the amount
the missed turns earned"** (which makes the player-initiated back-tally legal, matching the reader's actual
behavior, while keeping the same-turn nudge from v1.48.14). The cap sentence rides along unchanged, so a
catch-up block larger than `max:40` gets cut and disclosed exactly like any other. `tests/rpg-status-test.js`
flipped its assertion: it used to require the lie ("a missing one is not recoverable"); it now forbids the
phrase, requires the tally permission, and requires the no-granting clause. Three mutation entries — the wall
back, the app able to grade the scene, the tally impossible again — bring the list to 201.

## v1.48.23 — the repeat exemption was tuned to one card, and is now a rule about cadence

**The rule this project runs on is that a fix is general or it is not a fix: nothing may be written for
`Solo Leveling RPG`, because the feature is RPG status tracking for every card that has a leveling system.**
v1.48.22 broke that rule in one place, and the break is worth writing down in full because it is the easy
version of the mistake rather than an exotic one: the fix was correct, the *exemption* inside it was tuned
against the only export on the desk.

What shipped in 1.48.22 and what was wrong with it. `repeatedBeats` counts a sentence of 12+ words that
appears verbatim in a recent reply, and `BEAT_DISPLAY` exempted a sentence that was "the card's status display
being announced" by testing it against `/translucent|status|magic) window|chime sounds|\blevel\b\s*\d|…/i`.
Two of those phrases are not a category; they are **your card's prose** — the sentence that opens ten replies
of `uploads/round13/` is "a soft chime sounds in your mind, and a translucent window flickers into view". For a
second card, whose readout is `DAMAGE REPORT — Hull 60% | XP 240`, the regex matches nothing, so a card doing
exactly the right thing gets its replies retried and flagged. The harm lands on every other card, which is the
signature of a card-specific fix: the one card it was written for works, everybody else eats the change.

The general form was already in the file, and the comment I wrote said to use it, and then I did not.
`LEDGER_LINE_RE` (`api.js:2242`) is the app's single definition of "this line recites the ledger" — `rpgEchoMask`
uses it to strip echoed status lines out of history, and it keys on `PLAYER RPG STATUS`, `Level: 7`, `XP: 145`,
`Attributes:`, `Inventory:`, `Player notes:`, the player's own refusals. So the exemption is now two tests and
neither one knows what a solo-leveling card looks like:

1. `LEDGER_LINE_RE.test(raw)` — **the same regex the mask uses, not a second opinion of it**, so a recital is
   recognised in one place for both features;
2. `inN >= STANDING_MIN` (3) — the line has the cadence of a format rather than of a repeat. Chosen on data,
   not on a feel: across all 48 judgeable replies in the round-13 export, every sentence carried by 3+ of the
   last 12 is the *same* status-announcement line (rows 61, 92, 94, 98) and every replayed scene beat is
   carried by 1 or 2. A refrain comes back every few turns; a loop copies the turn before. That holds for any
   card that mandates a fixed line, in any vocabulary, and the verdicts on the real chat did not move: 5 retries
   (rows 87, 89, 96, 98, 99), 6 marked, 0 false positives.

An intermediate version I discarded, recorded because the reason matters: I first tried a rate rule
("carried by at least a third of the recent replies") and it is window-dependent — in a 3-prior window three
replies carrying a line is a majority, which is how the v1.48.22 first attempt exempted the very repeats it was
written to find, and in a 12-prior window a third demands 4, which would have missed rows 61 and 92. A bare
absolute floor has no such cliff. `STANDING_MIN` is exported so the test pins the number instead of restating
it, and the fraction term is now asserted *absent*.

**A bug the generality work found, which one-card testing could not have:** `LEDGER_LINE_RE` keys on the colons
in `Level:` and `XP:`, and the matcher was feeding it the folded text — the fold strips punctuation to make
matching tolerant, so by the time the exemption asked, `Level: 9 XP: 170` had become `level 9 xp 170` and the
regex could not see a recital. It worked in v1.48.22 by accident, because the hand-written word list tested
words that survive folding. `sentences()` now carries `{raw, text}` — fold for matching, raw for the shape test —
and the mech-card fixture is what catches it. Which is the actual lesson for the next round: **a test suite
built from one card's export can only ever prove that card works.**

`tests/loop-beats-test.js` grew from 7 tests to 9. The new ones are the guard against this regression
specifically: one strips comments out of `api.js` and fails if any card word appears in the shipped *code*
(`chime`, `translucent`, `obsidian`, `pedestal`, `antler`, `serpent`, `Solo Leveling`, `twin moons`, `black sand`,
`quarry`, `hunter`), asserting `LEDGER_LINE_RE` is shared with the mask rather than re-derived; the other
replays a different card entirely — a mech, a sci-fi readout, a boarding scene — and requires that its format
line is **exempt** (an exact count, after a permissive `every(inN>=3)` assertion let a re-tuned-to-words
mutation survive its first run: a check that passes either way is the thing this whole section is about) and
that a beat copied from the turn before is still counted. `tools/mutation-check.py` gained 4 entries — the
exemption re-tuned to one card's vocabulary, the cadence floor removed, the ledger test dropped, and the ledger
test run on the folded text — 198 total. `CARDS.md`'s author paragraph now describes the general rule instead of
telling authors to shorten their display lines, which was advice invented to fit one regex.

## v1.48.22 — a cut reply is shown as one turn, and a copied sentence is measured

Round 13 (`uploads/round13/`, 99 rows — the same chat as round 12 continued: rows 1–85 are byte-identical to
that export). The complaint was not the ledger, and the ledger confirms it: level 5 / 85 XP has moved to
**level 9 / 170 XP / next 180** with three new `applied` awards (row 87 +20, 94 +30, 96 +35), so v1.48.21's
example works and stays out of it. What the player described was the prose — *"It keeps replaying the same
scenes. The black dagger. The antler monster and its minions. The serpent"* — and the file says so harder than
any impression does: **65 sentences over 40 characters appear verbatim in two or more replies**; the pedestal
room is entered four times (rows 65, 87, 96, 99) with the same two sentences; the obsidian serpent dies in
rows 61, 94 and 98 and is paid for twice; rows 88 and 97 are the **same 9-byte input** (`I take it`) and rows
89 and 98 are the **same reply** (Jaccard 0.38 on 4-gram token sets, `dagger` ×8 vs ×9).

The mechanism, from the rows and their timestamps rather than from a story. **Rows 89, 98 and 99 end with
`finishReason: "length"` at 2700 / 2709 / 2735 bytes while every other reply in the range is 931–1807 bytes
with `"stop"`** — the cap is `Max reply length`, default **400 tokens** (`store.js:67`), and it cuts mid-
sentence. Row 89 ends *"A soft chime sounds in your mind, and a"*; row 90 begins *"translucent window flickers
into view…"* **47 seconds later**, with no user row between them (row 98 → row 99 is the same shape 35 s
apart). That pair is a manual Continue, which v1.39.28 deliberately puts in its **own** row, so what the model
is next shown is an assistant turn whose action never finished followed by a separate turn that starts
lowercase mid-clause — and an unfinished action in a transcript is an action that has not happened yet, so it
happens again. Row 99 is the compounding: the row that exists to finish a cut reply **is itself cut**, and it
re-enters the pedestal chamber a fourth time. Ruled out with data, because each was a plausible story:
`sceneCast`, `scenePresent` and `chatLorebook` are all `[]` (no lore amplification); the 11 live facts have max
pairwise content-word Jaccard < 0.30 and 5 were correctly retired at `to=89`; no level/XP fact is injected at
all (v1.48.19's filter, `api.js:1448` — the line that reads
`return !/\blevel\b\s*\d|\b\d+\s*(?:XP|EXP)\b|...`, and the stale `XP: 15` narration exists only at rows 15/19/27/47/49/53;
and the 40-row window is **not yet overflowing** at these cuts (33–40 transcript rows sent), so this is not
history falling off the end. Auto-recall is not exported, so whether `recallOn` is on for this player is
unproven here — but note that `recallFor` (`api.js:2917`) builds its query as
`lastUser + ' ' + (lastReply || '')`, which for a 9-byte
*"I take it"* is mostly the previous reply's own words: a loop that fetches the scene it just replayed.

The guard that was supposed to catch it already had the right sentence and no way to measure it (`app.js:3485` in the reroll path:
*"do not replay a scene that already happened earlier in the chat"*, and `app.js:3589` for every reply:
*"Do not retell, replay or reword anything already in this chat. Continue from the last message and let something
happen that has not happened yet."*). What it actually tests is
`App.repeatScore` (`app.js:1451`): five-word shingle **containment of the whole reply**, against the **last five
replies**, retrying at **0.55**. Run against these rows out of the shipped `app.js` — not reimplemented — the
gate **never fired on this chat once**: 0.037 on row 87, 0.011 on row 89, 0.434 on row 96, 0.411 on row 98,
0.409 on row 99, and the highest anywhere in the range is 0.434. Widening only the window to twelve priors
lifts 87 to 0.658 and 89 to 0.429 and *still* clears nothing, which is why this release changes the rule and
the window together. A model that re-runs three beats inside 2.7 kB of new prose is *mostly* new by
containment, and the beat lifted from row 65 is 22 rows back, outside five priors entirely.
**(Stated as measured, because the number I first read out this round was wrong:** 0.658 for row 87 is that
function against **twelve** priors, and the shipped call site passes five. The paragraph above had that
mistake until the generator recomputed both columns; the §26 table keeps both so nobody has to trust which
window a number came from.)

Two changes, both about what the model is shown. (1) `joinCutTurns(history)` in `api.js`, applied in `buildChat`
and `buildPrompt` before the window is computed: an assistant row cut at the cap and the assistant row that
resumes it are presented as **one turn**, joined with a space because the seam is mid-sentence. Storage is
untouched — the bubbles the player read stay two, "Finish cut-off replies" is unaffected, and the fold never
invents a turn: `continuationOf` is honoured when present (the exact marker `app.js:3408` writes, trusted even
when `finishReason` was never recorded, and refused when it points at another row), and the adjacency fallback
is narrowed to exclude burst parts (`app.js:5237` gives one reply several bubbles) and mismatched
`speakerId` (a group scene must not be glued). Chains fold too — a scene cut twice arrives as one turn — and
the merged row carries `createdAt`/`created`/`id`/`speakerName` forward so nothing downstream sees a speaker
vanish. On this chat: 99 rows → 97, and the **dangling seam count in the built request goes 1 → 0** for the
requests at rows 91 and 99. (2) `repeatedBeats(text, prevTexts)` + `loopAssessment(score, beats, exempt)`: a
beat is a sentence of **12+ words appearing verbatim** in a prior reply, matched against the last **12**
replies (`beatPriors` in app.js), and `loopAssessment` is the one place both thresholds live so the retry and
the chip cannot drift — retry at **2+ beats**, mark at 1. Judged on the real rows: 87, 89, 96, 98, 99 fire (98 carries 17
beats against the twelve priors, 2 of them verbatim from 89); 92, 94 and 81 produce nothing, and 92/94 each
exempt exactly the chime line — that discrimination is the whole point of the change. Motif totals across the
51 assistant replies, for the record: `dagger` 73, `black sand` 24, `antler` 20, `serpent` 19, `pedestal` 5.
Across the whole chat the rule is quiet: of **48** assistant replies with three or more priors, **5 retry and
1 is marked**, and those six are rows 87, 89, 90, 96, 98, 99 — exactly the range the player complained about;
the other 42 produce nothing, including rows 81/83/85 which each carry the ten-times chime sentence (they are
clean because it is display-shaped, not because they were skipped). `CARDS.md` gained the author-facing
consequence: a ritual sentence of 12+ words pasted every turn is now indistinguishable from a loop, so keep it
short or vary it, and do not write a "do not repeat yourself" paragraph to fight this — that order already
exists and is not what fails.

- **Ship state:** published, not staged. `1c2d21e..8801aba` on `main` (8801aba, 16d06ff), `HEAD == origin/main` while this was written, so the tree the entry describes is the tree that shipped. CI #286 *Publish APK release* and #292 *pages build and deployment* are both `completed / success`; release `v1.48.22` carries two assets at `605674` bytes; the channel answers `apk 1.48.22 / code 226 / webRev 2428ad811f3f / 25 files`. The card brief's **§26** is generated from these same files by `uploads/card-fixes/add-round13-loop.py`, which refuses to write the section unless the published release asset, the channel copy and the built APK are one byte-identical file \u2014 so a re-run cannot leave a stale claim behind.
The `.md` half of the pair carries no author's note either (its only sections are the ledger and the memory),
so the round-11 note's current text stays unverified — the fix does not rest on it, because it changes what is
shown rather than what is commanded. And the player-side lever is named exactly: the **Reroll** chip under the
reply, `views.js:3465`, with `+📝` beside it for a steering note. One exemption, and it is **semantic, not
a count**: `BEAT_DISPLAY` skips lines shaped like a status readout, because this chat opens ten replies with
*"a soft chime sounds in your mind, and a translucent window flickers into view before your eyes"* — that is the
card being obeyed. My first version exempted anything shared by ≥half the priors, which is unmeasurable in both
directions (three priors sharing a line is a majority, so it exempted the very sentences it was written to
catch); the shape test is the same judgement the ledger mask already makes, so it cannot need a second opinion.
The player is told rather than left to wonder: `Views.replyFooter` gains *"repeats N sentences from earlier in
this chat"*, next to the truncation line that already names the cap.

Two of my own bugs, found only by measuring, both pinned now. (a) The exemption bug above, which reported **0
beats on rows 96 and 98 whose prose is word-for-word identical**. (b) I normalised away punctuation *before*
splitting on it, so every reply became one long "sentence" that could match nothing — a check that cannot fire
is worse than no check because it reads as a clean bill of health. Also my first run of the reference-count
probe mixed user rows into the priors (off-by-one) and every "no repeats found" it printed was an artefact; and
`joinCutTurns` indexed one row past the end to ask it a question, which **threw inside every request** for a
chat whose last row is a continuation — the new suite catches it in `lastIsTail`.

New suite `tests/loop-beats-test.js` (7 tests, `node:test` + `vm`, no browser): the fold (one turn, input array
byte-identical, `merged` counted, same array back when nothing folds, chains, `{role,content}` rows, the two
shapes it must not merge, the marker in both directions), both builders (nothing ends on a severed clause; the
prompt shape fuses under one speaker label), the sentence split (a beat is a sentence not a reply; a newline is
a boundary), the exemption, `loopAssessment`'s thresholds and its 180-char cap, and a source check that app.js
asks the rule instead of restating it. `tools/mutation-check.py` gained **6** entries (**194**, and the full run is
194 killed / 0 survived / 0 anchors lost): the fold switched off, beats matched against text that was never
split, the display line charged as a repeat, one shared sentence spending two generations, the fused turn
still reporting the cut it repaired, and the sentence-length floor raised past every sentence in the fixture.
Battery after the stamp and the channel rebuild: **146 files, 0 FAIL lines — 144 ran and passed here, 2
skipped** (`typing-test.js`, `update-test.js`, which print `SKIP … playwright-core is not installed`; a green
sweep is not those two being green, and saying so is the difference between a battery and a guess).
`version-consistency-test.js` goes red the moment `api.js` or `app.js` changes — it compares the channel APK's
embedded bytes with the source — and is made green again only by the stamp + build + `build-channel.py`, which
is the point of it: 28 passed, 0 failed after the build. One flake worth recording rather than burying: the
harness's baseline gate reported `export-md-test.js` failing once and refused to run; 13 standalone runs and 3
under load afterwards are all 44/0, and that suite reads only the export path in `api.js`/`app.js`, so it is a
`timeout 90` under contention, not this change. `loopAssessment`'s optional call came out of it too: four
suites stub `API` with a partial object (`sendfail`, `msgtail`, `rerollswap`, `wakelock`), and my first version
threw `API.loopAssessment is not a function` inside the reply handler for them — 24 assertions red, all fixed
by calling it the way this file calls every helper, with the degraded path reading `API.LOOP_CONTAINMENT`
rather than a second `0.55` typed into app.js.

## v1.48.21 — the request carries a worked example of the block it asks for

Round 12 (uploads/round12/, 85 rows): the masking is done — `XP: 15` survives only on rows 15/19/27/47/49/53,
all of them pre-v1.48.19 turns, in none of the seven new replies, and a replay of rows 1–84 through the
shipped builder sends 0 stale window lines and 0 marker residue. The reward loop is what stopped: rows 55→85
are 16 assistant replies with no proposal on any of them (`rpgStatusProposal` null everywhere,
`rpgProposalState` `applied` on 13/47/49/53 only, `declined` empty), so the ledger sits correct and frozen at
level 5 / 85 XP / next 100. The reason is the app's own bookkeeping: `app.js` strips a block out of a reply
before the reply is stored, so `any <rpg_update> in any row` is false across all 85 — the model is told to
write a shape its transcript has never once contained. (Stated precisely because the tidy version is wrong:
replies 51–67 each still had rows 15/19/27 — bare pre-strip JSON — inside the 40-row window and proposed
nothing, so history is not sufficient; from reply 69 there is not even that.) Fix: `rpgExampleNote(session)`
appends one worked block to the end of the request in both shapes, after the transcript and before the app's
closing note, built from `RPG_EXAMPLE_BLOCK` — the same constant the format sentence in the sheet now uses, so
the two cannot drift — and it says why the transcript is empty ("a block is taken out of a reply once it has
been read, so an empty transcript is what success looks like here") because bare absence reads as *nobody
here does this*. Nothing is added when tracking or **Status suggestions** is off. `parseRpgBlock` now drops a
proposal whose `reason` is still the placeholder `brief reason` — an echoed template is not a settlement, the
same judgement `rpgEchoMask` makes about a stale figure — compared by folded exact equality, never substring,
so "No brief reason to wait" still pays. New suite `tests/rpg-example-test.js` (7 tests) asserts placement in
the last 640 chars, one-per-request, both shapes, the off states, spec/example byte-identity read back out of
the request, and the echo guard, and that the note text is the card's own name rather than a literal written into a test. The battery is 144 files, 142 green here, 0 failing (`rpg-status-test.js` is one of the three that then
stopped being vacuous). `tools/mutation-check.py` gained 8 entries (188 total), one of which — the
example shuffled to the front of the tail — survived the first version of the suite and is what made the
position check explicit. Two shipped test bugs found on the way: `rpg-status-test.js` asserted tail-vs-sheet
placement through `postHistoryPosition`, which the app never reads (`postHistoryPlacement` is the field), so
three assertions compared a sheet with itself and are now real; `nowbrief-test.js`'s tail guard was a regex
over adjacent array elements and is now a position check that survives any future element. `CARDS.md` gained
"The example the app supplies, and why you should not write one."
## v1.48.20 — the elision is silent, and the ledger's numbers are written into the card

Round 11 (uploads/round11/): the masking in v1.48.19 worked — replaying the export through the shipped build
shows 0 stale `XP: 15` figures reaching the model, and `Blu is Level 1 with 15 XP` was retired at message 71
(`to: 71`) with no replacement level fact written. But rows 61 and 71 contain the *marker sentence*
v1.48.19 left in the window's place, reproduced verbatim as the model's own prose, and neither carries a
payload (`{` appears zero times in all nine replies from row 55 on, several of which settle a kill). A
paragraph in the assistant's voice is a template whatever it says. So: `rpgEchoMask` now elides silently (no
replacement text; a recital-only paragraph disappears, a mixed one keeps its prose), it also recognises the
v1.48.19 marker as app residue so existing chats stop feeding it back, and the reason for the gap moved into
the block itself — where it reads as an order and not as the next line of the scene. New in the same release:
`rpgMacros` expands `{{rpg.level}}`, `{{rpg.xp}}`, `{{rpg.next}}`, `{{rpg.toNext}}` and `{{rpg.rule}}` from
the live `rpgView` in `postHistoryText` (tail and sheet) and in `directiveBlock`'s `progression` line, so a
card can state the figures without asking the model to remember them; with the sheet off each resolves to the
empty string, and the 600-char directive cap is still measured on the card's own text before expansion. Tests:
`rpgEchoMask` asserts the marker is gone from the prompt and that the input rows are byte-identical
afterwards, `rpgMacros` asserts both placements, the off-state, an unknown key, and truncation;
`tools/mutation-check.py` gained 8 entries (180 total). `CARDS.md` gained the macro paragraph.
## v1.48.19 — an echoed status window is masked out of what the model reads

Round 10 of the ledger chat (§22): the reward loop worked — 4 proposals, all applied, 0 to 85 XP, level 5 —
and the complaint moved to the narration. Rows 46, 48 and 52 each print `PLAYER RPG STATUS — APP-MANAGED
LEDGER / Level: 1 / XP: 15 / … 5 to go`, byte-identical, copied from the window that was current on row 14's
turn, while the ledger sat at 45 and then 65. Two authorities were outranking the injected block: the
model's own earlier reply (which the card tells it to write in exactly that shape), and a stored auto-memory
fact `"Blu is Level 1 with 15 XP, 5 XP needed to reach Level 2"` from message 43, which the recap kept
re-asserting. Fix on all four fronts: `rpgEchoMask` removes ledger-shaped *lines* (not paragraphs, so a
payload in the same block survives) from assistant history in both request builders while tracking is on;
the curve line adds "a status window in an earlier reply is a copy of an older block, and copies go stale";
`rpgDriftLine` states the movement an approval caused after the model wrote ("that total moved 65 to 85 XP,
and the level the curve gives it is 5, not 4") with arithmetic only, since the amount and reason are already
in `rpgApprovedLine`; and `rpgMemoryRule` + a filter in `charSheet` stop durable facts from carrying ledger
numbers. Stored replies are never rewritten, the mask is prompt-only, and a chat with the sheet off keeps
every fact it had. Replaying the export: 0 stale `XP: 15` in either shape, 6 windows masked, `Level: 5`/
`XP: 85` standing. Also: `tests/generic-check.js` was red at HEAD because a v1.48.14 comment quoted a card
payload verbatim — reworded, and the leak check passes again.

## v1.48.18 — the ask stopped making the award wait for the end of the reply

Round 9 of the ledger chat (uploads/CARD-FIXES-rpg-ledger.md §21) is the first round played on the widened
reader, and the first where the app had nothing to do wrong: five replies, `{` zero times in every one, no
`EXP`/`reward`/`System window` wording, all `stop`. The card never mentions the block either (0 occurrences
in `description`, `scenario`, `post_history_instructions`, `mes_example` of the card as imported), so the
only instruction the model is given about the payload is the app's own ask — and that ask said **end the
reply with** it. A reply that keeps narrating after the kill cannot obey a sentence like that without
putting the number somewhere the scene no longer wants it, so it obeys the shape and pays nothing.

The ask now asks for the paragraph, not the position: *"put one machine-readable proposal in that same
reply, as its own paragraph, set down right after the moment it settles or at the end: either is read."*
Two assertions in `tests/rpg-status-test.js` hold both halves (the new wording present, the old wording
gone), and `tools/mutation-check.py` gained a mutant that puts the old sentence back — 162 entries now.
Nothing else changed: no new trigger, no cap movement, no auto-apply, and `CARDS.md`'s author paragraph
carries the same "when, not where" rule so a card that fixes it in prose says the same thing.
## v1.48.17, 2026-11-30 — the reader was anchored to the tail, and three rounds of exports said so

**§16 of `uploads/CARD-FIXES-rpg-ledger.md` was wrong, and §19 measured how.** The census that cleared
the app of round 7's silence asserted `PAYLOAD_TAIL` — a regex anchored to the end of the reply, i.e.
the exact limit under audit — so it reported "no payload left in the prose" about rows 14 and 18 whose
payloads were in the prose. Round 8 re-ran the same chat after v1.48.16: 4 new turns, row 26 carrying a
complete `{"reason":"Slayed a rank-C red orc in the quarry gate","changes":[{"field":"xp","op":"add",
"value":30}]}` at character 409 of 611 with 96 characters of scene after it, `finish_reason: stop`,
0 new awards, foot unchanged. The card asked on rows 12, 14, 18 and 26; the ledger moved once. That is
not a model problem any more and never was a token problem.

**The read is delimited, not trailing.** `rpgBareUpdate` tries the fenced block, then the old tail scan,
then `rpgMidUpdate` — every span in the reply that a blank line or a fence sets apart and whose braces
balance. `rpgCloseBrace` tracks strings so a `}` inside `reason` cannot close the object early;
`RPG_MID_CLOSE` demands a blank line, a closing fence or end-of-reply after it, so a payload with a
clause glued to it is prose and stays prose. `rpgMidSpans` is shared with `rpgUpdateUnread`, which is how
a payload that fails the field rules mid-reply is still counted instead of vanishing. `cutRpgSpan`
replaces the old `slice(0, at)`: the tail case is byte-identical, and the mid case hands the prose back
to the story instead of eating it, fence included.

**The prompt stops describing a reader it does not have.** `rpgStatusPrompt` said `JSON written without
its tags is not a proposal`, which v1.48.14 made half-true and this release makes false; it now states
the actual rule (tags carry it out of the player's sight; a bare payload is read when it stands alone).
§16's lesson applied to us: a sentence about the app that the app does not honour is not a guard, it is
noise the model cannot act on.

**`API.rpgBareTail` is `API.rpgBarePayload` now** (old name still exported; app.js's `unwrapped` count
uses the new one), and the foot's `unwrapped` line names both releases so an old chat reads as old, not
as broken. Eight new entries in `tools/mutation-check.py` kill the mid read, the delimiter test, the
string tracking, the prose-preserving cut, the fence span at both ends, the unread count, and the ask's
new sentence; the three entries this change moved were re-anchored, not dropped.

## v1.48.16, 2026-11-30 — the prompt's missing half: an approval the model never heard about

**Round 7 killed the truncation theory with a field this release exists to carry.** Zero-play
re-exports of the two round-6 chats, plus the continued chat, give **23 generated replies and 0 of
them `finish_reason: "length"`** (474–1,018 characters, mean 690, every one ending on terminal
punctuation). `uploads/CARD-FIXES-rpg-ledger.md` §16 and §17 are the census. So the silence in the
chats we have files for is the model's own choice, and the only measured asymmetry left is the one
§16 named: `rpgStatusPrompt` hands the model `REFUSED BY THE PLAYER, do not offer again in this chat: …`
and has never once told it that `+15 XP` was approved on turn 12 of the same chat.

**This release says the second half.** `rpgApprovedLine(rows)` walks the rows the request is being built
from and counts accepted proposals, describing the most recent one with `rpgAwardText` — the same
formatter the export's *Progress log* uses — so the file and the prompt cannot tell the story
differently. `rpgStatusPrompt(session, rows)` is called with `history` from both builders
(`buildChat`, `buildPrompt`); the state is read from `rpgStatusProposal.state` when the row still has
the object and from `rpgProposalState` when it does not, which is what a restored backup looks like, and
from `rpgAward` alone when a file was hand-edited. A proposal that was applied and moved no XP —
`out.quiet` in the export — is named as such rather than being folded into an XP total that cannot show
it.

**Bounded, because it is model-visible text.** Every field comes back through `rpgAwardIn`, so a
900-character reason is cut to the 200 the log keeps and a newline smuggled into a `label` cannot start
a line of its own: the prompt gains exactly one line, hostile row or not. And the sentence itself is
written to close the door it opens — *a yes here is not a promise about the next one … never copy a past
amount* — and says nothing about `level` or the per-turn cap, which `tests/rpg-status-test.js` asserts
by rejecting any line that mentions either. Eight new mutants in `tools/mutation-check.py` drop the call,
loosen `'applied'` to accept a pending row, remove either of the two state sources, remove the quiet
count, hand-roll the wording, bypass `rpgAwardList`, or revert one builder — each dies.

## v1.48.15, 2026-11-30 — the files can finally answer the last question, and they were the reason it went unanswered for six rounds

**Round 6 said the opposite of round 5, and the app is not the variable any more.** Two fresh chats, same
card, one per placement, seven turns each, exported in both formats from Drive:
*End of the sheet* — 15 rows · 7 turns · 8 replies, and **one award**: `+15 XP "Cleared three green orcs
at the quarry gate"`, sheet at `level 1 · 15 XP · 5 to go`. *After the history* — 15 rows · 7 turns · 8
replies, **zero** offers, `level 1 · 0 XP`, and the foot correctly says *No reply here ever offered a
change*. The phone's own `.md` feet and `check/realchat-export.js` over the `.json` agree line for line,
so this is the shipped build talking, not the sandbox. §13's correction therefore over-reached: one pair
earned at the tail, the next pair earned at the sheet, so **distance is not the lever** and what is left
is the model's own threshold. The scoreable turns were there in the silent chat too — three goblins
routed, a serpent pinned to a pillar by a thrown blade — and nothing was offered.

**And the `.json` could not tell me whether that was truncation, because the backup never carried the
answer.** `msg.finishReason` is written by the pipeline (`app.js`, `if (fin) msg.finishReason = fin;`) and
`rpgUpdateUnread` beside it, but the download whitelist maps rows through a fixed field list — role,
text, createdAt, image, caption, autonomous, `rpgStatusProposal` **only while pending**, continuity,
`rpgAward` — so a backup silently asserted "0 discarded blocks" for every chat that ever existed, and
said nothing at all about the token limit. `check/realchat-export.js` rebuilt rows through the same list,
which is how the blind spot survived being measured repeatedly: the tool mirrored the bug.

**So the file carries what the app saw.** The backup map adds `rpgProposalState` (the state, whatever it
is), `rpgUpdateUnread` and `finishReason` (clamped to 24 chars); the importer restores all three, and a
non-pending state comes back as a record only — `{ state, reason: '', changes: [] }` — which
`reviewRpgStatusProposal` refuses to act on and `API.rpgLedger` ignores in favour of `rpgAward`, so a
restored chat cannot re-apply an approval or mint XP from a hand-edited file.

**And the export stops accusing a card for the model's budget.** `rpgLedgerNotes` counts
`m.finishReason === 'length'` as `out.truncated`; `rpgLedgerLines` prints *N replies end at the model's
token limit (finish_reason "length") … Raise max reply tokens before this chat's card is blamed for the
silence* **in place of** the never-proposed sentence, not beside it. Verified on the round-6 silent chat
with two rows marked `length`: the false accusation disappears, the number appears; unmarked, the file
says what it said before. `tests/transcript-rpg-test.js` pins all of it (71 assertions, 0 failed) plus
the whitelist and the restore by source, and six new mutants in `tools/mutation-check.py` each drop one
field or one clause and die.

**What is left standing.** The card earns at both distances; the rate is the model's. If the next run
shows `finish_reason: "length"` on the silent turns, this release is the answer and the fix is a number
in **Settings**, not a sentence in a prompt. If it shows `stop` with the ask intact, the lever that
remains is the reward scale the card states at the cue — §13's outcome (c) — and no further wording in
`rpgStatusPrompt` is going to move it.

## v1.48.14, 2026-11-30 — the reply that answered, and the parser that could not see it

**Round 5 was the first measurement that found an answer, and it was in the bytes all along.** The two
chats played on v1.48.13 with the tag-preserving card export (`Solo Leveling RPG`, 51,865 B,
`79a88542f9db587d…`) were read straight from their `.hordechat.json` rather than from a card PNG:
*The Awakening Center Hunt* (note at **End of the sheet**) is 9 rows / 4 turns / 5 replies, and
*Blu enters the D-rank gate* (note at **After the history**) is 11 rows / 5 turns / 6 replies. Both
report `0` blocks offered, `0` approved, `0` unread, `0` printed bars, `0` leaked tags, and both
sheets read `level 1 · 0 XP · curve 20 max:40 · suggestions on · declined []`. Rebuilding each chat
through the shipped builder confirms v1.48.13 did its job: the card's paragraph arrives at **1559 of
1559 characters** with **9** `rpg_update` tokens in the prompt and `mangling=0`, sitting **1561 bytes**
before the reply cue at *After the history* and **8528** before it at *End of the sheet*.

**Then the last row of the *After the history* chat was printed in full.** It ends with

`{"reason":"Slaying three green orcs in the D-rank gate","changes":[{"field":"xp","op":"add","value":15}]}`

and the whole reply contains **no `<` character at all** (positions of `<`: `[]`, length 437). The model
read the ask, produced the object the ask describes, kept `level` out of it, and stayed inside the
`max:40` cap — and dropped the wrapper. `parseRpgUpdate` only ever searched inside `<rpg_update…>…
</rpg_update>`, so nothing was recorded, no review card appeared, and the JSON stayed in the story. The
*End of the sheet* chat has no such row: there the model never engaged with the block at all, which is
what the trailing *omit the tag entirely when there is no well-supported change* asks for.

**So two things were wrong, and both are in this app.** `parseRpgUpdate` now falls back to a trailing
payload: `rpgBareUpdate` (api.js, above `parseRpgUpdate`) accepts a fenced or bare object only when it
is the last thing in the reply, parses whole, and yields changes `rpgChangesFrom` accepts — the same
function the tagged path uses, so the two shapes cannot drift apart. `stripRpgUpdate` and
`hideRpgUpdate` remove what was read, which is what keeps raw JSON out of the scene, and
`rpgUpdateUnread` counts a tail that looks like a payload and was not readable, so the export cannot
call that silence. `rpgBareTail` is exported for `rpgLedgerNotes`, which counts `notes.unwrapped` per
row and makes `rpgLedgerLines` say *the model did ask, the app found no block to read* instead of
*the model never proposed anything*.

**And the ask was rebuilt around both failures** (`api.js`, the `suggestionsEnabled` branch of
`rpgStatusPrompt`, now opening *Name the change instead of narrating it*): triggers named instead of
implied, the wrapper declared to be part of the block, the anti-invention guard and the refused-list
guard kept intact, the opt-out moved off the last position, and the sentence it closes on being the
one that says a wrong proposal costs the player one tap while an unproposed turn cannot be re-scored.
The old closer — *Omit the tag entirely when there is no well-supported change* — is pinned dead by
`tests/rpg-status-test.js`, and eight new mutants in `tools/mutation-check.py` die for the rest
(139 breaks, none surviving).

**What this does not claim.** Two qualifying replies across two chats is a real signal about the parser
and about the ask, not a rate. 15 XP for three orcs was one model's number; the app still does not
score anything, it only reads what is written. Whether the rewrite of the ask changes the *End of the
sheet* silence is the next thing to measure, on this build, on the same card: `0 offered` there with
`0` raw payloads in the text would mean the distance is the problem and the wording is not.

## v1.48.13, 2026-11-29 — a card's own tag names survive the trip to the model

**Three rounds of card edits bought nothing, and the reason is in this app, not in the card.** Every card
field goes through `plainText` before the prompt is built (api.js: `persona` 1303+, `scenario`, the moved
note via `postHistoryText`, and the example dialogue via `examplesToMessages`), and that pass ends in
't = t.replace(/<[^>]*>/g, '')' — it deletes every angle-bracket tag it finds, which is right for a
`<div>` and was wrong for the two words the app itself defines. The round-3 Solo Leveling card names the
proposal block in four fields. Measured through the shipped builder on the two chats the player just
exported: `post_history_instructions` arrived at 1559 characters and left for the model at **1547**, and the
sentence whose entire job was to require the block read:

> *"…and the  block is the ONLY way any of it reaches the ledger — the app never counts a reward it was not
handed."*

The name was gone; the double space is where it had been. The card's worked example in `mes_example` — the
one artifact that teaches a format better than any instruction — lost its wrapper too, reaching the model as
`Down goes the mark.` followed by a bare `{"reason":…}` with nothing to attach it to. The whole prompt
carried **2** `rpg_update` tokens: both from the app's own ask, zero from the card.

**The fix is the trick this file already used for `<START>`.** `examplesToMessages` had the same bug in 2025
and answers it by holding the separator behind a sentinel across the plain-text pass; `PLAIN_KEEP` now does
that for `<rpg_update>` and `<state>` — the only two tags whose *spelling* a card has to be able to show,
because they are the only two read back out of a reply. Rebuilt over the same chats: **9** tokens, 1559
characters in and out, *"the `<rpg_update>` block is the ONLY way"*, and the example's wrapper intact.

**Held deliberately narrow, each half pinned by a check.** Only those two names, so `<rpg_updatefoo>`,
`<rpg_updates>` and `<div>` still vanish with their contents, and a `<script>` is still removed as a block.
The match is `<\s*(\/?)\s*rpg_update\b[^>]*>`, so the closing half is kept as well — a kept opener without
its closer would hand the model a broken example. Before hiding anything, the sentinel text itself is
stripped from the input: a card cannot type `@@HS_RPG_UPDATE@@` to win a tag, and no sentinel reaches the
model in either case (`kept` also means a card quoting the marker without a real tag nearby is left as the
literal text it wrote). Both directions are asserted in `tests/card-placement-lore-test.js`, which gained 10
checks (124 total), and 5 `tools/mutation-check.py` entries prove them: drop the hide loop, skip the restore,
stop stripping in general, narrow the table to one name, remove the pre-clean — each one killed.

**What this does and does not settle.** The app's own ask (`rpgStatusPrompt`) was never sanitised — it is
appended raw to the head — so a model that ignored *that* sentence is not excused by this. What was broken is
the reinforcement: the card's demand, its example, and the position the A/B tested. Rebuilding both chats
through the shipped builder, with each placement, puts the card's paragraph **1561 bytes** before the reply
cue at **After the history** and **8298 bytes** before it at **End of the sheet** — and the two chats produced
the same nothing at either distance, which is what you would expect of moving text whose tag name had already
been deleted. Neither chat carries an unread mark; on v1.48.12 that reads as *nothing was discarded and the
silence was real*. The file cannot prove which build wrote those rows (a row records no version), so the
inference rests on timestamps: both chats begin 17 and 27 minutes after the release landed, and the app takes
the overlay at startup.

**Also in this bump:** the export sentences added in v1.48.12 stay as they were; nothing player-visible in
the ledger changed. `docs/` and the APK are rebuilt from this tree (code 217).

## v1.48.12, 2026-11-29 — the export can now tell 'never asked' from 'asked unreadably'

**One sentence in the export was a claim the file could not support.** `rpgLedgerLines` printed *No reply
here ever offered a change: the model never proposed anything* whenever the offer count came out zero, and
the offer count comes from `msg.rpgStatusProposal` — which is only written when `parseRpgUpdate` succeeds.
A reply that ends with a block whose JSON will not parse is indistinguishable in the stored row, because
`stripRpgUpdate` deletes `<rpg_update…>` up to its close **or to end of text** (api.js, the `|$` in that
regex) and then trims: the text left behind is byte-identical to a reply that never had a tag. Five shapes
were run through the shipped pair to check it — single-quoted JSON, a trailing comma, a missing `changes`,
an empty `changes`, a generation cut off mid-block — and all five strip to exactly the silence text. So
the file has been telling players "the model never asked" about chats where the model asked and the app
threw the question away, which is the opposite diagnosis: one is a card to rewrite, the other is a max
-tokens number to raise. (The Solo Leveling round-3 run is what forced the question: 25 rows, 13 replies,
three of them ending a fight, `0 offered`, and nothing in the file able to say which of the two it was.)

**So the fact is recorded where it is still knowable.** `API.rpgUpdateUnread(text)` — `!parseRpgUpdate(text)
&& /<rpg_update\b/i.test(text)` — is asked in the reply pipeline immediately *before* the strip, and the
answer goes on the row as `msg.rpgUpdateUnread`. A reroll clears it beside the proposal it belongs to.
`rpgLedgerNotes` counts it (`notes.unread`) and writes a per-reply note; `rpgLedgerLines` prints one more
line naming the count, and the silence sentence is now gated on `!notes.unread`, so the two can never
appear beside each other. A chat whose tracking went off mid-run also keeps reporting discarded blocks:
`notes.unread` joined the gate that decides whether the off-branch says anything at all.

**Nothing that was true before changed its wording.** The accepted-block, pending, dismissed, quiet, bar and
leak lines are byte-identical, which is what lets the new pins be written as *adjacency* checks: the file
for the discarded case is asserted to contain the new line and to not contain the old one, so deleting the
gate fails as loudly as deleting the line. 57 passed in `tests/transcript-rpg-test.js` (37 before), and six
new entries in `tools/mutation-check.py` kill it: forcing the predicate to `false`, deadening the new line,
dropping the `!notes.unread` gate, dropping the off-branch clause, deleting the reroll clear, and letting
the discard note overwrite a real award note. Two older entries — the `if (true) return []` gate and the
`if (true) {` silence break — quoted source lines this change re-wrapped, so their anchors were re-cut
against the shipped file rather than left to rot into an ANCHOR report; `tests/mutation-harness-test.js`
checks that every anchor in the list still occurs exactly once, and it is that check which caught the drift
before the harness could quietly report a false green.

**Two things this does not do, said plainly.** It cannot retroactively diagnose a chat played on an earlier
build: those rows have no flag, so their exports still print the old sentence, and the claim inherits the
same limit it always had. And it does not make an unread block recoverable — nothing parses it, the player
sees no review card, and the fix is still on the model's side: a bigger reply budget, or a model that can
hold JSON inside a tag.

## v1.48.11, 2026-11-29 — the engine stops pointing at a card key that nothing reads

**`js/api.js` described a card field that does not exist.** The comment above `rpgRule` explained where a
chat's curve comes from and named `hs_rpg.level_curve` on the way, which reads as *a card may set this*.
Nothing may: no code path in the app takes a rule off a card — `grep -c hs_rpg js/api.js` returns 1, the
comment itself, and `CARDS.md` already said a card cannot create, seed or edit the ledger. The trap is real
because cards genuinely arrive carrying the key: Solo Leveling RPG has shipped with `hs_rpg` in it for as
long as anyone has read one, and its value is whatever the author last believed the app would honour. A
source reader, or an author grepping their own card, walks away believing a number in their JSON is wired to
something. The comment now says the opposite, in one sentence: the RPG sheet on the chat is the only place a
curve is chosen, and all a card can do is tell its player what to type there, which is what `creator_notes`
is for.

**`CARDS.md` says it to the author as well.** The ledger section names the dead key, states plainly that
nothing reads it, points at `creator_notes` for the number that does count, and warns against deleting the
field: an unread key is harmless, an unread key a fixer *rewrote* is not. That last clause is measured, not
rhetoric — round 2 of the Solo Leveling fix left `hs_rpg` holding `20 max:40` while the card's own
`description` taught different arithmetic, which is one step from a card contradicting itself into silence.
Three new checks in `tests/card-rpg-doc-test.js` pin the paragraph to the shipped text — the key named, the
claim made, the redirect pointing at `creator_notes` — and each of them is mutation-live: deleting the
paragraph fails all three, genericising the key's name fails all three, softening *is read by nothing* while
leaving the other two true claims fails one, and repointing the advice at `progression` fails the redirect.

**No behaviour changed, which is why this release exists at all.** The channel compares the APK's
`assets/js/app.js` and `assets/js/api.js` with the repo byte for byte, so a comment edit in a shipped file
leaves the published binary telling a different story from the source beside it — 26 of 27
version-consistency checks green and the 27th naming exactly that. A bump was the only honest way to close
it: the number on the channel, the number the About screen prints and the bytes in the APK are one release
again. 143 suites, 0 failures; `tools/mutation-check.py` 120/120.

## v1.48.10, 2026-11-28 — an export says when it was written, and a flat ledger says why

**The byline was the chat's birthday, not the file's.** `renderTranscriptMd` stamped
`new Date(parts.createdAt)` under the words *Exported*, so two Markdown exports of one chat, taken a day
apart, printed the same minute, and nothing in the file said when the chat had started. Reading the
header of an old export to find out which of two files is the newer one — the thing you do when you are
comparing a card fix — was therefore impossible. `parts.createdAt` is the chat's own creation time and is
still worth having, but it is a different fact, so the byline now carries both: the write moment, then
` · Started ·` and the chat's date, the whole clause dropped — separator included — for a chat
that never recorded one, rather than falling back to `Date.now()` and inventing a birthday. The
plain-text renderer was worse still: its header had **no label at all** and no message count, so it read as
`# 28/11/2026, 20:31` with nothing saying what that was. Both formats now print the same sentence in their
own markup, and the count is the derived `parts.turns.length`, never a stored number.

**A ledger that never moved and a ledger nobody was asked to move looked identical.** `rpgLedgerNotes`
counted what the player did with a proposal — approved, pending, dismissed, XP-less — and nothing else,
and `rpgLedgerLines` opened with `if (!notes.awards && !notes.pending && !notes.dismissed && !notes.quiet)`
and returned nothing. So a card that never emitted one `<rpg_update>` in thirty turns produced exactly the
same export as a card whose offers the player had dismissed: a `## RPG ledger` block of one line, or no
block at all. Those are opposite problems — one is a broken card, the other is a tap not made — and the
file could not tell them apart. Notes now carry `offered`, incremented for **every** proposal row found
whatever became of it, and the gate reads `if (!notes.offered && !notes.awards && !notes.quiet)`; a chat
that was asked and has not answered yet gets its pending line, and a chat that was never asked gets a
sentence naming the cause and the fix, pointing at the card's `<rpg_update>` block rather than at the
player. `dismissed` dropped out of the gate on purpose: a dismissal is an offer, so `offered` already
covers it, and the pair could not be separated by any state the store can hold.

**The two sentences that blame the wrong party got fixed with it.** A chat switched off partway through
printed “No proposal was read in this chat” while its rows were full of proposals; it now says how many the
model put up while tracking ran, so this chat **lost** the ledger rather than never having one, and whether
any approved award is still sitting on a reply below. And the bar-leak sentence declined: `notes.bars +
' replies print a …'` printed *“1 reply print a”*, now `1 reply prints a` / `3 replies print a`.

**Measured**: `tests/transcript-rpg-test.js` is at 37 checks and `tests/export-md-test.js` at 44, both
green, including a fixture that holds a pending proposal but no `## RPG ledger` silence line, and one bar
row so the singular verb is pinned by the sentence it breaks. `tools/mutation-check.py` grew 10 rows (120
in all) and every one of them kills; each `find` is read out of the shipped source rather than typed, which
is the only reason three of them survived the re-wrapping this release did. `tests/mutation-harness-test.js`
caught the two stale anchors and the one duplicate entry that rewrite produced. **Not measured**: no
browser here, so the byline is asserted as text; and `offered` counts proposals on rows that still exist —
delete a reply and its offer leaves the count with it, which is the same rule the awards follow.

## v1.48.9, 2026-11-28 — the transcript now says what the ledger recorded

**A run nobody could diagnose.** A player tested the Solo Leveling card for 38 turns, exported the
chat, and the file showed the story and nothing else. The card had been printing its own
`[Level: 2] [Exp: 40/60]` lines the whole way — a counter frozen for eight turns, then a numerator
running to `280/40` with the level never moving, then a quiet re-base to `40/60` that stayed there
through a giant and a dragon. The screenshots that came with it showed the real ledger: tracking ON,
curve `20 max:40`, and **0 XP after 38 turns**. Two ledgers in one chat, one of them fiction — and the
one artefact that could have proved which was which said nothing about either.

**The export could not have said anything, in its old shape.** `App.transcriptParts` returned
`who`, `text`, `image`, `caption` and the memory, and `renderTranscriptMd` rendered exactly that; the
ledger's facts live in `msg.rpgAward` and `msg.rpgStatusProposal.state`, which no renderer read. The
tag is stripped from a reply before it is stored, so the file could not even show that a proposal had
been *offered*. Silence in the export was indistinguishable from silence in the chat.

**So the file now reads the ledger the sheet reads.** `rpgLedgerNotes(session, rows)` walks the rows
once — through `API.rpgLedger`, `API.rpgAwardText`, `API.rpgStanding`, `API.rpgRuleInput`, the same four
the prompt, the review and the sheet use — and produces a per-reply note plus a `## RPG ledger` block
naming the curve as the player typed it, the level, the total, what is left to the next one, the cap,
and how many changes were approved, how many proposals are still unreviewed, how many were dismissed,
how many moved no XP. The running total in each note comes from `floor + Σ` in row order, so the number
beside a reply is the same number the sheet shows at the top. Nothing in api.js changed; there is no
second arithmetic to drift.

**Two sentences that settle most card questions without guessing.** When replies print a
`[Level:`-style line, the export counts them and says plainly that the prose is the model's arithmetic
and the ledger above is the app's — the diagnosis the screenshots needed, made from the file itself.
And a stored reply still carrying a raw `<rpg_update>` block is named as such, because the reply
pipeline strips the tag before storage: a raw one arrived by another route, which is the `first_mes`
trap `CARDS.md` warns about showing up in evidence rather than in a doc.

**Quiet is part of it**: a chat that never turned the ledger on gets no block at all, which is the
assertion `tests/export-md-test.js` already made about the memory section and which broke the first
time I shipped this — "helpful about a system nobody enabled" is noise, and noise gets the whole
section unread. A ledger switched off *after* awards exist is different, and says which of the two it
is.

**Measured**: `tests/transcript-rpg-test.js` is new (22 checks: the header's curve/level/total/cap, the
per-reply award line asserted equal to `API.rpgAwardText` plus the derived level rather than to a number
written into the test, pending and dismissed and XP-less approvals counted once, a reply with nothing
to say saying nothing, both renderers, the poisoned-cache line, and both silence rules).
`tools/mutation-check.py` gained 12 rows (111 in all) — one per sentence the export can print,
including the one that decides whether to print at all — and all 111 kill. `CARDS.md`'s ledger section
gained the paragraph telling authors the export is where to look, pinned by two new checks in
`tests/card-rpg-doc-test.js` (65 now). **Not measured**: no browser here, so the file's shape is
asserted as text; and the export reports what the rows hold, which means a run with no ledger on tells
you nothing about what the model was asked.

## maintenance, 2026-11-28 — `uploads/` cleared to its fixer handoff only

21 files, 10.2 MB, deleted by name from `uploads/`: the 12 phone screenshots that came in as bug
evidence across v1.48.3–v1.48.9 (every bug they showed is shipped fixed), the `Rio_Mika_Nat` card set
(json + two fixed PNGs + its md, from a review that closed two releases ago), the two
`.hordechat.json` chats and the two exported `Solo_Leveling_RPG-Blu’s_Secret_S-Rank_Awakening.md`
transcripts whose measurement is now written into the fixer brief, and
`FOR-DEVELOPMENT-CHARACTER-CARD-RESEARCH.md` — which leaves the citation at the v1.42.2 entry above
pointing at a file this workspace no longer holds. That is deliberate: the entry is a record of what
arrived and what was measured, not a pointer into a live directory.

Kept, because they are the handoff rather than its history: `CARD-FIXES-rpg-ledger.md` (29,663 B, §8 is
Round 2), `Solo Leveling RPG (round 2).card.png` (51,089 B — the file fixer is told to import, not to
hand-edit), the three original card PNGs the generators read by name, and the 13 paste-ready field
texts with their three scripts in `card-fixes/`. Deleting the originals would have quietly disarmed
`build-fixes.py` and `round2-solo-leveling.py`, both of which open those exact paths, and a round 3
would then start from a re-upload. 952 KB remains.

The rule from the 2026-11-22 note above held: **delete by name in `uploads/`**, since that folder's whole
purpose is card exports and session dumps sent in from outside — the list was written out, counted (21 of
43), and each entry `os.path.isfile`-checked before one `unlink` per name, not a pattern sweep. Verified
afterwards: `git status --porcelain` empty (the folder is gitignored, so no tracked file could reference
it — `git grep` for each deleted name returns only that v1.42.2 citation), and nothing in `tests/` or
`tools/` reads any `uploads/` path at all.

## v1.48.8, 2026-11-27 — the ledger has a history: every XP award lives on the reply that earned it

**The number was right and the answer to "why" did not exist.** v1.48.7 made XP arithmetically
trustworthy — one curve, one cap, `level` derived from the total — and the first thing it made
possible was the complaint that follows a single mutable counter: a chat said `305 XP`, and nothing
in the app could say which turn earned it, whether the model had been greedy, whether a delete had
taken its share back, or whether the player had typed the number themselves. `session.rpgStatus.xp`
was a sum with no addends. A group chat made it worse: `speakerName` was dropped before
`parseRpgUpdate` saw the proposal, so an award granted by Sera and one granted by the narrator were
the same event with the same right to the same number, and no way to tell them apart afterwards.

**The fix is the v1.48.6 lesson, taken literally.** A *count* is the sum of rows, so v1.48.6 stopped
trusting the number in the cache and recomputed it from the rows on open, after every batch delete,
after edit-and-resend and after a failed generation. XP is the same shape of fact: an award is an
event that happened at a turn, and the total is what the events add up to. So an approved change is
now written **on the reply that earned it**, as `msg.rpgAward = {xp, from, at, label?, reason?,
speaker?, cut?}`, and `session.rpgStatus.xp` is derived from those rows by `API.rpgLedger` rather
than accumulated. Edit-and-resend and single-delete need no special case: the reply goes, its award
goes with it, the total comes down. The sheet reads the same rows the total is computed from, so a
disagreement between them is a bug that shows itself.

**Two owners had to be settled first.** `putSession` copies the stored `messageCount` forward because
a caller's in-memory session is a snapshot from before the write — v1.48.6's lesson, and the same
trap here: `Store.reconcile` and `Store.recountSession` were both wired to `Store.reconcileLedger`,
which delegates the *arithmetic* to `API.rpgLedger` and mutates only when the numbers actually move.
Store does not own the maths (its harnesses don't load `api.js`, hence the `typeof API === 'undefined'`
guard), and it must not recompute the whole `rpgStatus`, or it would rewrite the player's rule and cap
on every open.

**The floor, because the player is also a writer.** Typing `50` into the XP field is a fact with a
date, not a row to derive, so it moves `xpBase` — the ledger keeps saying `+100 XP` for the turn that
earned it, and the total becomes `xpBase + Σ awards`. The alternative, rebasing `xpBase` away on every
open, would silently eat the player's own numbers. `xpBase` is deliberately **not** clamped to ≥ 0: a
player who types 50 over a log that says 120 has corrected it by −70, and a floor clamped at 0 hands
the 70 back on the next re-open. A chat with no log and no floor keeps its typed number exactly —
`changed` is false, nothing is written, nothing is rebased.

**One clamp, in one direction.** `rpgAwardIn(entry, row)` is the single validator for the writer, the
reader and the importer: `xp` ±1e6, `label` 160, `reason` 200, `speaker` 40 (taken from
`m.speakerName`, `e.speaker` only as fallback), `cut` ≤ 3 entries of 200, whitespace collapsed, and
`null` for an award that moved nothing and explains nothing — a blank receipt is not a line of the
ledger. Import runs through the same function, so a hand-edited JSON file cannot smuggle a 1e9 award
or a log entry that is a script. Export carries `rpgAward` verbatim, which is what makes a chat
portable *with* its history.

**Measured**: `tests/rpg-log-test.js` is new (54 checks: award construction, `rpgLedger` derivation
against forged and negative rows, the oldest-award delete, an award that moved nothing not becoming a
line, a real-`Store` heal of a poisoned cache, a chat with nothing logged not being written at all,
plus the source-contract block) and `tests/rpg-progression-test.js` grew to 57 with the sheet's log
rendering, the floor rebase and the review's "logged on the reply that earned it" line. All 141
suites pass. `tools/mutation-check.py` gained 12 rows (99 in all), one per decision the ledger now
relies on — and one of them is the bug this release nearly shipped with: my own patch script replaced an anchor that
*contained* `delete msg.rpgAward;` with text that omitted it, so the award-withdrawal line vanished
from all three sites (reroll, reply edit, alt swipe) while every anchor assertively matched exactly
once. `grep -c` found it; the source-contract check now pins the count to three, so it cannot recur.
The harness that is supposed to catch stale anchors had its own hole, found while adding these rows:
`tests/mutation-harness-test.js` re-parsed `mutation-check.py` with a regex that only recognised
double-quoted literals and unescaped `\n` into the letter `n` — so every row a patch script emitted
with `repr()` (all 9 of this release's first batch) was anchor-checked by nobody, and the list
reported itself clean. `mutation-check.py --dump` now prints the rows as JSON and the test reads
that, so the strings compared are the strings the sweep will use; a deliberately stale row injected
into the list fails it (checked, then removed).
**Card authoring docs, same day**: `CARDS.md` gained `The RPG status ledger: what a card can and
cannot drive` — the field table a card author has to write against (which `field`/`op` pairs the parser
takes, which it drops, every bound that truncates rather than errors), the four ways a well-formed
`<rpg_update>` goes nowhere silently, and the two things a card may not do: set the curve, or put a
block in `first_mes` where nothing strips it. The section is not prose pinned to nothing —
`tests/card-rpg-doc-test.js` (64 checks) probes the real `parseRpgUpdate` for each documented pair in
both directions, finds the accepted-field set out of the parser's own source so a field added to the
grammar without a doc row goes red, derives every bound by offering the parser one more character than
allowed, and rebuilds the section's worked example from `API.rpgStatusPrompt` so a quoted sentence
that stops being what the app writes fails the run. Verified in both directions: a stale anchor row in
the doc's table, a digit changed in the quoted example, and `DIRECTIVE_CHARS` moved from 600 to 500 in
`api.js` each produce failures (the source was restored from git afterwards, `git status` clean).

**Not measured**: no browser in this workspace — the sheet's log lines are asserted as text, not as
pixels on the phone.

**What was wrong is not that the RPG status was missing. It was that nothing in it could be
depended on.** The sheet had a `level` and an `xpToNext`, and the prompt called them
"APP-MANAGED LEDGER" while the app managed neither. `level` was a string the model could write:
`parseRpgUpdate` accepted any `level set` of ≤ 40 characters and `applyRpgProposal` assigned it
verbatim, so pressing Apply could move a character from 1 to 999, or set them to `∞`, and the app
would store it as its own number. `xpToNext` was an absolute the player typed once and nothing
decremented, so a chat at 12 XP, at 88 XP and at 188 XP each went on telling the model "target
100" — and the model, being told the target, wrote the level to match. The prompt then deferred
every judgement to "the stated game rules", which lived nowhere in the app, so there was no
ceiling to enforce even had something wanted one.

**Progression is per chat, and the rules live where the data does** (the player's call): the curve
is a field on `session.rpgStatus`, edited in the sheet that `⋮` already opens. No new screen, and
nothing crosses between chats — two campaigns with the same character can run on different
systems, and a card cannot rewrite numbers a player has been playing by.

**One copy of the maths, read by both sides.** `API.rpgRule` parses a rule, `rpgCost` prices one
step, `rpgStanding` walks the pile of XP from level 1 (so an answer is a fact about the ledger,
not about the model's arithmetic), `rpgLimits` says what is allowed, and `rpgView` is the single
place a raw ledger becomes a displayable, enforceable one. The prompt quotes `rpgView`; the sheet
prints it; the write path enforces it. That is the same lesson as v1.48.3's bubble footer and
v1.48.6's counter, applied before the bug was reported rather than after: a rule told in one place
and checked in another drifts, so they read one object.

**The grammar is deliberately small** — `manual`, `100`, `100 x1.5`, `100,150,300`, and `max:20`
appended to any of them, with `linear 100` and friends accepted too, because a player who types the
word deserves the answer they typed. Anything unreadable stays `manual`: a default that silently
turns "the maths is yours" into "the maths is the model's" is how a ledger starts inventing levels.
A sheet in `manual` keeps the level as a *string*, because "Apprentice" is a rank someone wanted,
not arithmetic to correct.

**A curve is derived on every write** — the sheet, an approved proposal, an imported chat backup —
through `rpgNormalize`, which recomputes `level` and `xpToNext` from `xp`. Under a curve the level
box is read-only and the target is shown rather than typed: a field a player edits and the app
overwrites is a field that lies. A model `level` or `xpToNext` change is refused, and the refusal
is *named* on the review sheet and in the toast — silently repaired is what a cap that nobody can
see working is for.

**The cap spends one budget per turn, not one per line**: two `xp add` rows in the same turn are
summed before they are judged, which is the same class of bug v1.48.6 found in N parallel
`messageCount - 1` writes. The default ceiling is one step at the level the character is *at*
(`100 x1.5` at level 3 permits 225, not 100), so a growing curve keeps letting the story pay for
itself instead of freezing every turn at the price of level 1. Going over it is cut to it and
shown — the prompt says so in the same words `rpgLimits` produces, so the ceiling told and the
ceiling enforced cannot disagree.

**A dismissal is now a fact the model is told.** `<rpg_update>` is stripped from the reply before
the reply is stored, so a "No thanks" left no trace anywhere: the same +10 XP came back every turn
for ever, politely, forever. `rpgStatus.declined` is newest-first, capped at five, built by
`rpgDeclinedLabel` (the same function that writes the row label, so three surfaces cannot invent
three ways of saying "+10 XP"), quoted into the next prompt under `REFUSED BY THE PLAYER, do not
offer again in this chat`, shown in the sheet and in the review, and bounded to 160 characters per
entry — it is pasted into a prompt, so it is not a place to smuggle prose. **`Later` is not a
refusal**: it writes nothing and the row stays pending, because deciding later must not be
recorded as never.

**Two traps the shape of this feature sets, closed deliberately.** `rpgRuleInput` exists because a
field that displays `100 XP per level, each one ×1.5 the last` and re-parses its own display would
turn a curve into `manual` on the second save — the level stops moving and nothing says why; the
round-trip through the parser is asserted for every shape. And `manual` with a cap is stored as an
object rather than the plain string, because flattening it to `manual` deletes the one rule the
player asked for the moment the sheet closes.

**What is not here, on purpose.** No event log: the ledger is still a snapshot, so edit-and-resend
deletes the turns that granted XP without subtracting the credit, and a group chat cannot be
audited back to the message that awarded a level. That is the reconciliation shape v1.48.6 just
proved out, and it is the next release's own version, not a rider on this one. Nothing migrates
existing chats either: every chat in the world starts on `manual` and reads exactly as it did
yesterday until somebody types a curve.

**Tests.** `tests/rpg-status-test.js` was extended to the grammar, the derived numbers, the
told-equals-enforced ceiling, the bounded refusals and the round-trip. It was not enough: it
checks the maths, and the failures this feature could still have had were UI-shaped — a sheet that
never sends the rule field, a review that shows one number and stores another. So
`tests/rpg-progression-test.js` is new and drives the real `App.rpgStatusSheet`,
`App.reviewRpgStatusProposal` and `App.sessionMenu` against a fake IDB/UI with the real engine,
including pressing the buttons and reading what reached `putSession`. 43 checks. Two of its
assertions were wrong before the code was, and the code was right: the review sheet's arithmetic
(`213 to the next one`, `next 813`) came out of `100 x1.5` walked honestly, and I had hand-guessed
linear numbers. 140 test files, 0 failures. 11 mutation rows added — each one a shipped break that
must go red (a trusted model level, an unenforced cap, an unmentioned cap, per-line budgets, an
undeived target, an invisible refused list, an unbounded one, a display form that will not
re-parse, an editable box under a curve, a dismissal that says nothing, a stale menu target) — and
all 11 are killed; the full sweep is 87 rows, 0 survived, 0 anchors lost.

**One more check, because shipping taught it.** `version-consistency-test.js` now unpacks the
channel APK and compares the `app.js` and `api.js` inside it with the files in this repo, byte for
byte. v1.48.6's guard asks the binary for its version string, which is right about the release
number and silent about everything else — a stamp is one edit, and a build that carries a fresh
`store.js` beside a stale `app.js` is exactly the failure that nearly shipped. Proved red before it
was trusted: one appended comment line in `app.js`, no rebuild, and the check reports `1 != 2`;
take the line back out and it passes again.

**Limits.** There is no browser in this workspace, so the sheet's layout is reasoned from the
markup it emits and the assertions are about the HTML and the stored record, not about pixels. And
the derivation applies from the next write onward: a chat whose `xp` was already wrong stays wrong
until something writes to it, because there is nothing here yet to reconcile it against — that is
the deferred log.

## v1.48.6, 2026-11-26 — the message count is derived, and a wrong one heals itself

**Reported as "a chat of thirty turns listed 1 message", and left open through v1.48.4 and
v1.48.5 because the first explanation did not fit.** The player's chat had been created after
their restore, so the archive was not the source. What is, is a shape in the store: `messageCount`
is a cache of a fact the message rows own, and it was maintained by a single `+1`
(`store.js:479`, in `addMessage`) that nothing ever subtracted from. `Store` has no
`getSession(id)` — only `getSessions`/`allSessions` — so a caller that wants one session loads a
list and keeps the object; 33 places in `app.js` hand such an object to `putSession`, which wrote
the whole record, last writer wins, every field. A job that read the row, waited on a model, and
saved it back rewrote the count as whatever it had been when the job started.

**Reproduced against the shipped `Store` before anything was designed** (a fake IndexedDB whose
reads return copies, as IDB's structured-clone does — without that, a "stale snapshot" test
mutates the live row and proves nothing): 12 rows on disk, `messageCount` 1, and `memAt` stamped
to 1 by the same write. Then the part that makes this more than a label: the auto-memory gate is
`since = messageCount - memAt >= memoryEvery` (`app.js:3606`, `3611`), so `since` reads 0 and
**stays** 0 — the chat cannot reach its own memory again, and nothing anywhere says so.

**The counter has an owner now.** `Store.transcript(list)` / `countTranscript(list)` define what
a turn is — every row except the vhuman "is busy right now" notice, which is a bubble in the
thread and is already excluded from the prompt history and the export — and `reconcile(s, list)`
/ `recountSession(id)` are the only way the number is written. `addMessage` keeps its cheap
`+1`, because it runs on every reply and its base is reconciled whenever the chat is opened;
it skips the increment for a notice, which is where the app's two definitions of "message" had
disagreed (the importer's recount excluded notices, the `+1` did not). `Store.removeMessages(list)`
is the batch door for edit-and-resend: one recount after the deletes, because N parallel
`messageCount - 1` writes read the same row and lose all but one of them. `delMessage` stays the
raw delete, with a comment saying so.

**`putSession` carries the stored value forward** rather than the one in the caller's hand, so a
stale snapshot cannot move the counter — and it still writes everything else the job came to
write (asserted: the title lands, `memAt` lands, the count does not). That guard alone was the
plan until a probe showed what it cannot do: it preserves whatever number is in the row,
*including a poisoned one*, so 999 stayed 999 and `addMessage` dutifully incremented to 1000.
Hence the second half.

**Opening a chat reconciles, and that is what makes forgetting the door survivable.**
`App.openSession` already loads every message row for the thread, so comparing the cache with
`countTranscript` costs nothing and heals any chat by looking at it — including a chat whose
number an archive restore wrote back, which was the other open item and needs no migration.
`reconcile` writes only when something disagrees (checked: opening a healthy chat performs
zero session writes), and `App.checkMemoryBasis` and "clear memory" still move `memAt` freely —
the guard touches the count and nothing else.

**A bookmark past the end of the transcript is clamped in the same breath**, which is not
decoration: with the count healed to 7 and `memAt` still 999, `since` would be negative forever
and the chat would remain unable to summarise *after* being repaired. `Store.sinceMemory` is now
the single answer to "how many turns since the memory bookmark" for all three callers (the gate
twice, and the health readout — which had a third variant that preferred `messages.length`),
it clamps at 0, and it still honours the pre-v1.39 name `memoryAt`, because dropping that alias
in the move would have read every legacy session as never-summarised.

**What the build almost shipped, and the check that now stops it.** The first `build.sh` run of
this release died halfway (its Android SDK had gone missing from the restored workspace — the
directory is excluded from snapshots), so there was no new APK at the workspace root and
`build-channel.py` copied the *previous* release's bytes into `docs/` while announcing
`app 1.48.6 (code 210)`. Size matched, existence matched, and `version-consistency-test.js`
passed all 23 of its checks: only the binary knew. So the tool now asks it — `apk_version(path)`
reads the release out of `assets/js/store.js` inside the APK, which `stamp-version.py` wrote — and
refuses before anything lands in `docs/`, and `main()`'s return value is wired to `sys.exit`, so a
refusal fails `build.sh` and `sync-github.sh` instead of reading to them as a publish. Two
mutation rows cover it (a reader that cannot read, a refusal that reports success); the
"checked before the copy" ordering is asserted as a labelled source contract, because a
single-line break of the copy step cannot be observed against an already-built `docs/`.

**`tests/session-counter-test.js`, 42 checks**, runs the real `Store` throughout: the notice
pairing, the lost-update scenario from the report, batch deletes, `reconcile` and `recountSession`
both healing a poisoned row, zero writes when the cache is right, and the gate agreeing with the
readout on the same chat. Two source contracts are named as such (openSession reconciles; nothing
in `app.js` assigns `messageCount` at all — only the store does). Nine rows in
`tools/mutation-check.py` (74 total, all killed, 0 anchors lost); removing the belt alone turns
four checks red.

**The cost of changing the store's surface:** three test files hand `App` a fake `Store` and each
needed the new methods — and where a stub copies a shipped rule, it is now commented to say which
file owns the claim, so nobody reads a stub's copy as evidence about the real one
(`TESTING.md` has the rule).

## v1.48.5, 2026-11-26 — a chat's memory stops being the model's raw answer

**Spotted in the v1.48.4 screenshot, not reported as a bug.** One row of the Chats list
read `{ "summary": "Blu …` where its description should have been. The row is the only
thing saying what that chat is about, so it was saying: braces, quotes, key names — and the
same string is handed back to the model on every later turn as "the story so far", which is
the expensive half of the problem.

**The data was genuinely wrong, not the display.** `session.summary` can hold a whole JSON
memory answer: stored by a version before v1.39.106 taught the summariser's reader to
salvage those, or typed straight into the Memory sheet's field, which keeps whatever it is
given (`app.js:5795`). Nothing in the app disputes that afterwards. `proseOnly` in `api.js`
has recognised the shape since v1.39.106 — that is how a cut-off answer is rescued — while
`memoryLooksBroken`, the predicate the Memory sheet consults before it warns anybody, only
noticed text under 24 characters or a refusal. Two implementations of one question, drifted,
and the one that talks to the player was the narrower of the two.

**Fixed by making it one question.** `memoryIsWrapper(text)` now answers it — a leading brace
or bracket, a fence, or a `{"summary"`-shaped key anywhere — and three callers share it:
`proseOnly`'s gate, `memoryLooksBroken`, and `Views.chats` before it prints a summary as a
chat's description. `proseOnly`'s own inline copy of the test is gone, so the pairing cannot
drift again. The wrapper test stays deliberately narrow: `Here is a summary: the mill burned`
is prose, and prose must not be nagged about.

**`API.recoverMemory(text)` reads the stored string the way a fresh reply is read** —
whole wrapper: summary *and* facts; cut off by the token ceiling: the summary, which is
written first and is usually intact, marked as salvaged, with no half-written fact kept;
wrapper holding nothing: it says so, and does not invent a sentence. **It writes nothing.**
The Memory sheet puts the result in the textarea the player is already editing, says "check
it, then tap Save", and a failed recovery touches neither the field nor the store — the
`Store.putSession` that does exist in that sheet belongs to Save and nowhere else. The sheet
also distinguishes the two shapes now: a refusal still reads "does not read like a summary",
a wrapper is named as the model's raw answer, because "does not read like" is not what you
want to be told about text you can read perfectly well.

**The list falls back to what it knows.** A chat whose memory the engine calls broken shows
its message count and the words `· memory needs a look` instead of the wreckage — the count
is the same line a chat with no summary gets, so nothing new is invented, and the nag only
appears where there is something to fix.

**Measured before and after, in `tests/memory-wreckage-test.js` (38 checks).** The pairing is
asserted as a rule rather than a list: for a corpus of five wrapper shapes (pretty-printed,
compact, fenced, preamble-then-JSON, cut off mid-array) and four prose strings, **anything the
salvage path would rewrite must be something the warning flags** — the direction the bug went.
Plus: `proseOnly` must call the shared predicate, not keep a copy; the view checks render
`Views.chats` for real with the *same* `API` object the engine loaded, so the row cannot pass
by disagreeing with it; and the sheet's wiring is read out of `app.js` — the recover handler
must be found, must call `API.recoverMemory`, must fill `#sum`, and must not contain a store
write. Six rows went into `tools/mutation-check.py` (59 → 65, all killed, 0 anchors lost); one
of them — the warning forgetting the wrapper — turns four of these checks red at once,
including the rendered row printing raw JSON.

**An apology carried in the release notes.** v1.48.4 told you the fix needed the APK
reinstalled. Reading `MainActivity` for this one showed that was over-cautious: the app
opens `http://localhost/index.html` served from the update overlay and only falls back to
the bundled `file:///android_asset/` copy when that fails, so an interface fix arrives with
**Settings → App updates** and swaps in as one rename with a rollback watchdog. The APK is
for a fresh install. This version's notes say so, and both are attached either way.

## v1.48.4, 2026-11-26 — the bottom bar comes back on the Chats tab

**Reported from the phone, and the wording did most of the diagnosis.** "when i switch to
chat tabs the lower bar with the Cast/Life/Chats/Lore/Worlds/Settings disappears. i need
to scroll max below and tap in the general area the bar/buttons was … or enter a chat just
to see the bar." A bar that has been *hidden* by code does not take a tap where it used to
be; a bar that has simply stopped being **painted** does exactly that, and starts again on
any scroll, because scrolling is a repaint. The screenshot that came with the earlier report
showed the same screen's other half: the header read "Chats · 2" with one icon, the
import control's glyph and label gone past the right edge.

**Layout was ruled out before anything was changed.** `#nav` is a child of `<body>`
(`index.html:172`, after `</main>` at 169) with `position:fixed;bottom:0`, and `App.go`
ends by scrolling the document to the top (`app.js:160`), so on a tab switch the bar is on
screen by definition. `grep` for `'#nav'`, `nav.hidden`, `hideNav`, `nav-hidden` across
`js/*.js`: zero hits. No ancestor between the nav and the root carried a `transform`,
`filter` or `backdrop-filter` — the only one nearby was `.screen{animation:fade}`, and the
nav is not inside a `.screen`.

**The mechanism is a hypothesis, stated as one.** `.nav` (and `.appbar`) painted a 94 %-alpha
`--bar-bg` (86 % in the day theme) **on top of `backdrop-filter:blur(16px)`**. That filter
puts the bar on a GPU layer of its own, and a compositor that skips the layer on a repaint
takes everything painted only on it — the six icons — while hit-testing keeps working. There
is no browser in this workspace (`require('playwright')` fails; no chromium, no
`~/.cache/ms-playwright`), so nothing here is measured on a device: what shipped is the
removal of the thing the symptom points at, plus an opaque colour under the theme tint so
the bar no longer needs anything behind it to be visible. `backdrop-filter` stays on the
sheet and the composer, where content genuinely is meant to be readable through it (6 uses
left, was 8).

**Confirmed on the device the day it shipped.** The player's screenshot of the same Chats
screen — six icons on the bar, the ⤓ import control back beside *New group*, the row reading
*1 message* — arrived with the words "bar and button is back". That upgrades the layer from a
reasoned guess to the explanation that survived contact with the phone it was reported on, and
it is worth recording that the diagnosis came from the *shape* of the complaint (gone, but
tappable; back after a scroll) rather than from anything measured locally.

**The scroll the report mentioned was a second, real bug.** `.view` measured itself against
`100vh`, which is the *largest* viewport the device offers — URL bar hidden, keyboard away —
so the page was routinely taller than what you can see by about the height of the bar
reserving space at the bottom, and the last row sat below the fold. The chat screen had been
moved to `100dvh` some versions ago; the shell never was. `@supports (height:100dvh)` now
gives the whole shell the viewport as it is, with `100vh` still the fallback for engines that
do not know it.

**One census while the file was open.** A `flex:1` child of a `display:flex` row that is not
told `min-width:0` refuses to shrink below its content and pushes the rest of the row off the
screen — which is how "Import a chat backup" (the only route to a chat archive) left the
Chats header. A census of `app.css` found seven rules with that shape; the three that hold
typed text — `.chat-tools input[type="search"]`, `.field.row input`, `.composer textarea` —
now carry `min-width:0`, and `.chat-tools` can wrap. The other four (`.seg button`,
`.sheet-actions .btn`, `.vh-acts .btn`, `.attach-stage .attach-cap`) are labels and
fixed-size buttons with no text that could overflow, so they were left alone.

**What keeps it fixed.** `tests/shell-chrome-test.js` (22 checks) polices the rules rather
than the pixels, and does it as invariants, not today's list: a bar that the page makes room
for by height must paint from an opaque `background-color` with no `backdrop-filter`; **every**
theme in `themes.js` must set an opaque `--bg-2`, so a future palette cannot make the bars
translucent again; **every** rule sized to `100vh` must have a `100dvh` upgrade for the same
selector, so the next screen added cannot repeat the mistake; no `flex:1` form control in a
flex row may lack `min-width:0`. The chat row's "1 messages" is fixed in `views.js:569` and
covered by rendering `Views.chats` for real, which also keeps "a chat with a summary shows
the summary, not a count" from being un-said. Nine rows went into
`tools/mutation-check.py`: 59 killed, 0 survived, 0 anchors lost.

**Deliberately not in this version.** The count itself. `Store.putSession`
(`store.js:471`) writes the whole record with `IDB.put('sessions', s)` — last writer wins, on
every field — and 33 call sites in `app.js` hand it an object they loaded earlier, any one of
which can rewind `messageCount` (and `memAt`) to whatever it was when that object was read.
That fits "a chat of 30 turns listed as 1 message" far better than the restore does, and
explains why it looks one-off: it only bites when a slow background job lands after the turns
it never saw. Left open on purpose — the fix is a guard in the store, not a tweak at the call
site, and that is a decision to make next.

## v1.48.3, 2026-11-26 — a bubble footer stopped inventing reasons

**Reported from a screenshot:** a card's own greeting, 403 words, ending
`…she's very obviously listening.*`, carried the line *"it stopped mid-sentence;
Continue finishes it"*. The player's words: "Greeting is actually complete. Doesn't need
a continue. But why did it detect it as stopped mid sentence?"

**Reproduced, then read back to the cause.** The card came out of the PNG's `tEXt chara`
chunk and its `first_mes` counted 403 words — the number on screen, so the same string.
`Views.replyFooter` decides with its **own** list of acceptable endings,
`/[.!?…""')\\]]\\s*$/`, and that list has no `*`. `API.looksTruncated` — the rule the
auto-continue actually acts on — has had the clause `// ended on an action beat` since
v1.39.17. Two implementations of one question, drifted: called "cut" by the view and
"complete" everywhere else, on the most common ending a roleplay card writes. Measured
over 17 realistic endings, exactly three disagreed and all three closed on `*`.

**The second half was worse, and is why the wording was a lie rather than a mistake.**
A greeting has no `finishReason` — that field is stamped only on generated replies — and
`replyFooter` treats "no reason" as "an unexplained stop", falling through to a diagnosis
it never checked. So: the footer now asks `API.looksTruncated` (one rule; the fallback
list survives only for a context where `api.js` isn't loaded, which is a test harness, not
a phone), and the message that is a greeting prints its word count and **no verdict**.
`app.js` stamps `fromGreeting: true` where the greeting is written, because only the write
side knows. Existing chats have no flag; they get the correct "· complete" from the shared
rule instead of silence, which is the honest outcome for text we can no longer label.

**Tested as a pairing, not as an outcome.** `message-footer-test.js` (37 → 51) now loads
the real `api.js` behind the view — otherwise it would exercise only the fallback and pass
while the shipped pairing stayed broken — and asserts *for every ending* that the footer's
verdict equals `!looksTruncated(text)`, which is the assertion that cannot go stale the way
"and here we also accept `*`" could. Plus: a beat-ending reply rendered through
`Views.messageHtml` reads complete, a genuine dangling word still reads cut, a greeting
carries no verdict at all, and the flag is written exactly once and only for the card's
greeting.

**One break I deleted, and why that is the finding.** My first mutation row removed
`shaped()`'s `[{}<>]` guard, expecting the `{{char}}:` checks to go red; nothing moved, so
the harness reported SURVIVED. `{{char}}` is stopped twice over — the dialogue-label regex
requires a capital letter, so a macro never reaches `shaped` at all. A break no suite can
see means either a weak test or a redundant line, and the answer here was the line. The row
now aims at the evidence rule the new checks *do* depend on (`if (!c.strong)`), which fails
them loudly. **50 rows, 0 survived, 0 anchors lost.**

**What the player's card taught, now documented.** Their fixer run produced a working
Scene bar, and the reason was not the description: the app found nothing until
`mes_example` stopped writing `{{char}}:` on every line and started naming each speaker
(`Mira: *leans on the doorframe.* "He is late."`). Measured: same persona, examples
untouched → `[]`; examples relabelled → the three names. That is not a quirk of one card —
it is what the detector reads — so `CARDS.md` gained a section on it and
`scenecast-test.js` (114 → 118) pins all four cases so the guidance can't rot.

**Version.** 1.48.3 / code 207. **Interface update only** — no APK needed for this one;
`Settings → App updates → Check for update` and the download is enough. (v1.48.2's export
filename fix does need the APK, and is unchanged here.)

## v1.48.2, 2026-11-26 — an export is saved under the name it asked for

**Reported by the player, one line long:** "the export transcript option for .md saves
the file as .md.txt, that makes users need to delete the .txt part for it to remain a
.md." A manual step on every transcript. It was not the web layer: `app.js:2924` already
asks for `stem + '.md'` and hands `UI.download` the `text/markdown` type. The name was
being changed on the way into storage.

**The cause.** `NativeBridge.saveFile` inserts into `MediaStore.Downloads` with
`MIME_TYPE = guessMime(name)`, and that table said `text/plain` for `.md`
(`MainActivity.java:1097`). Android's provider corrects a display name whose extension
does not match the MIME it was given — canonical extension for `text/plain` is `txt` — so
`chat.md` was stored as `chat.md.txt`. The pre-API-29 branch writes the file itself and
was never affected, which is why this looked like a per-phone mystery rather than a bug.

**The fix, three parts.** `guessMime` now delegates to a new `mimeForExport`, which says
`text/markdown` for `.md` — nothing to correct, nothing appended. Then `saveFile` *asks
the provider what the file is actually called* (`queryDisplayName`) and, if the only
difference is an appended extension (`renamedByThePlatform`, which recognises
`.txt`/`.json`/`.png`/`.jpe?g`/`.webp`/`.gif`/`.bin` tacked onto the requested name and
nothing else), updates `DISPLAY_NAME` back once. A numbered copy (`chat (1).md`) is
deliberately *not* fought over: that is the system deciding there was already a file, and
renaming it would be the app making a mess to win an argument. Finally the toast prints
the name that came back from the read — not the name that was asked for — so on a ROM that
refuses the rename the user is told what they have instead of being told what we wanted.
`mimeFor` (the little server that previews files inside the app) still serves `.md` as
`text/plain`, and the suite pins that, because a preview wants a text viewer and a
"consistency" tidy-up would quietly change how exports open.

**How a Java change gets tested here.** `mimeForExport` and `renamedByThePlatform` are
plain statics with no Android types, written between two markers, and
`tests/export-name-test.js` (35 checks) slices them out of `MainActivity.java`, compiles
them with `javac -encoding UTF-8` and **runs** 18 cases through a generated `main` — the
same compiler and `--release 8` level the APK build uses. Everything that needs a device
(the query, the update, the toast) is asserted as a contract on the source that compiles
it, under labels that say so. Two rules this exercised: the test harness for `tools/
mutation-check.py` and its own anchor check both learned that a file with a `/` in it is
repo-root-relative, so the wrapper is now breakable like everything else (5 new breaks,
45 total, all killed — each fails with a line naming the behaviour, e.g.
`FAIL mime("chat.md") → got "text/plain" want "text/markdown"`); and two of my own test
expectations were wrong before they were fixed — `chat.md.md` is not an append worth
reversing, and a case I had labelled "a different file" actually compared a name to
itself. A fixture that agrees with a wrong assumption is the same failure as a grep that
agrees with a dead branch.

**Version.** 1.48.2 / code 206. **This one does need the APK** — nothing else in it
changes behaviour, but the filename is fixed in the wrapper, so a phone that only takes
the web download keeps the `.txt` suffix. The web bundle is still where the fix's other
half lives (the truthful toast needs no JS change; the exports themselves are unchanged).

## v1.48.1, 2026-11-26 — a Scene cast the player vouched for is not the scanner's to take back

**Reported from a real card.** "Did we get rid of scene? I am in a multiple character card chat
and it's not there." It was not removed — `git diff b6cac80 b407b33` over `app.js`, `views.js`
and `index.html` has no line mentioning scene or cast — and a probe that booted the shipped
`app.js` at both revisions gave the same table for a group chat, a living character, a card
whose people speak, and a card whose people are headings. The Scene strip is for **one card
holding several people**; a chat built from several characters gets *Next speaker* instead
(`App.initSceneCast` and `App.renderSceneCast` both bail on `members.length > 1`, as of
v1.39.52). What the user was in was the last case, and there the strip really was broken.

**The defect.** `detectCast` counts a name as a person only when the card uses it to speak, or
prose vouches for it (`CAST_REV = 9`) — deliberately, since v1.39.77 put "Main INTRO" and
"Relationship" in the strip as people. When that reads fewer than two names, the v1.39.95
"one-person card has no scene" clear wipes `session.sceneCast`. It did so **even when the
player had typed the cast in by hand**, and since the ✎ editor lives inside the strip, a
hidden strip left no way to put it back: the editor's own comment said "player's call — leave
it alone", and the clear path did not read it.

**The fix, and the door.** `App.applyCast` / `App.parseCast` are now the one rule for what a
cast is (one name per line, ≤24 chars, dedup, first eight) and what stays coherent with it
(present, addressed, last speaker, `castEdited`, `castRev`); both the strip's ✎ and the new
**Chat settings → Scene cast** field go through them, so the two entry points cannot drift.
The clear now honours `castEdited`, and only that: an unvouched cast on a one-person card is
still dropped, so v1.39.95 remains true for the case it was written for. The settings field is
offered only where the strip can appear — a group chat and a living character are *told* why
there is no bar, and are not handed a textarea whose effect the screen would hide.
`chatSettingsSheet` now reads the chat's character (`Store.getCharacter`) purely to phrase
that: "Read from this card: 3 people (Vlad, Mira, Ivan)" versus "this card names its people in
a way the app will not infer…". Saving repaints the strip when — and only when — that chat is
the one on screen, and *Reset to defaults* does not touch the cast: who is in the room is not
a style setting.

**Tests.** `scenecast-test.js` 69 → 114 checks, and one of the new ones is a *counter*-check:
`a shape grep alone would not have caught this`. The file's old `ok('hand-edited casts are
still left alone', /!session\.castEdited/.test(appAll))` had passed the entire time the clear
path ignored that flag — the string exists, in the other branch. It stays, renamed to say what
it is not, and the behaviour is now tested by running the real `initSceneCast` twice: once
with `castEdited`, where the cast and `addressedTo` must survive and `putSession` must not be
called, once without, where they must not. The rendered checks call the real
`App.chatSettingsSheet` and read the HTML it hands `UI.sheet`, and `chat-settings-save-test.js`
(6 → 11 checks) picked up the new field because that suite exists to catch exactly this sheet's
"values read after the form was cleared" bug — with a stub `querySelector` that returns `null`
for anything the body did not render, because a stub that answers every selector turns
"absent" into "empty" and the group-chat case would have passed on an invisible textarea.
12 new breaks, `tools/mutation-check.py` at 40, all killed.

**Version.** 1.48.1 / code 205. `js/` only; no phone needs the APK.

## v1.48.0, 2026-11-25 — what they sent while the app was in your pocket

**What shipped.** Three helpers, and one of them is a number. `VH.arrived` records on the
human that something landed they have not seen (`unread`, capped at 999 by `Math.min`, and
`unreadAt`, stamped by the *first* arrival only, so "since 02:14" is when they started
writing and not when they stopped). `VH.read` clears both and stamps `seenAt`; it returns
whether anything was there to clear, which is what lets opening a chat stay the read-only
operation it was before. `VH.unreadLine` renders "2 messages since 09:00" or nothing, and is
the only place the wording lives, so the Life card, the Life screen's summary line and the
chat list cannot drift into three phrasings of one fact.

**One door for the announcement.** `App.vhArrived(char, count, note)` is the single place
that decides *how* you are told, and it decides from `document.hidden`: toast when you are
looking, `Notification` when you are not, count either way. The three delivery sites
(`saveAutonomous`, `vhPhoto`, and the background branch of `deliverPending`) each lost their
hand-rolled `UI.toast` + `Views.chats` re-render for one call, which is where the old
double-toast risk was. A burst counts as the number of bubbles that landed in that chat —
two messages, not one — because that is what the chat holds when you open it.

**What does not count.** Diary beats, feed posts, world events: they stay on their own
screens. A reply to *your* message counts only if their chat was not on screen at the moment
delivery ran, which is re-checked there rather than trusted from the top of the function — you
may have opened it while the reply was being written, and a message in front of you is not
one you came back to. The marks are the app's own record, deliberately not re-derived from the
message list: deleting bubbles by hand does not quietly move a count you already saw.
`VH.portable` zeroes all three fields in both export modes and `VH.adopt` zeroes them again on
the way in — `unreadAt`/`seenAt` are timestamps of the publisher's attention, and on the
receiving phone nobody has unread anything yet.

**The two switches.** `lifeWhileAway` lets the app's own per-minute clock call
`App.lifeTick({ background: true })` while hidden; `notifyAway` is what permits the system
notice. Both off, both in `DEFAULTS`, and — decided against the first instinct — both in
`GEN_KEYS`, because they are cost/announcement knobs that live on Settings → Generation, and a
reset that left the spend-model-calls one stuck on would be the surprise. That meant
re-anchoring the two source-shape guards that enumerate the key list (`genreset-test.js`,
`regex-scripts-test.js`) in the same commit, per the rule in `TESTING.md`. A backgrounded
`lifeTick` does no view work at all: the screen redraws are gated on `!opts.background`, since
a minute in a pocket has no viewer to repaint for.

**Notifications, and the limit of them.** `App.notifyAway` is feature-detected with
`typeof window.Notification === 'function'` — not `in`, because a key can exist and still be
nothing — wrapped in `try`, tagged `horde-vh-<id>` so three messages from one person update
one notice instead of stacking three, and auto-dismissed after 8 s. The Android wrapper has no
notification channel and this release does not add one: no `POST_NOTIFICATIONS`, no
`WorkManager`, no foreground service. On a phone with the APK the count is the signal, and the
settings row says so rather than offering a switch that could only ever lie. Permission is
requested by the switch (`App.setNotifyAway`) and written only on a `granted` answer — denied
writes `false`, absent writes *nothing* and toasts why, because a toggle lit beside a notice
that never arrives is a screen telling the author something the platform did not do.

**Why the arithmetic was already safe.** `VH.tick` advances from `vh.lastTick` by elapsed time
and caps `simHours` at 36, and `shouldReachOut` hard-caps one outreach per real hour with
`VH.canSpend` over it. So letting the clock run hidden cannot fan out a backlog or start a
loop; the worst it does is spend a call you were not watching, which is why the switch says
exactly that. `App.vhOutreach` still claims `state.lifeBusy[id]` and `break`s after one per
tick.

**Tests.** `tests/vhuman-away-test.js`, 73 checks in five sections: the engine's counting rules
(zero/negative/blank/NaN no-ops, the cap, the string case, fractional flooring, export/import),
the app's one door (toast vs notice vs neither, all three landing sites, the read receipt *and*
its no-write case), the rendered `Views.life` and `Views.chats` HTML, the rendered Generation
screen (both rows, click-through, refusal), and the clock. Section E fires the installed
callback rather than waiting a minute, having got at it by firing the real `DOMContentLoaded`
handler so the shipped `bindGlobal` installs it; that needed the sandbox to carry `themes.js`,
`navigator` and `location`, because boot touches them before it reaches the timer. 16 new
breaks in `tools/mutation-check.py` (28 total), all killed. The first version of the "does not
move since" check compared two `Date.now()` calls and so passed against a break that re-stamps
on every arrival — on this machine both land in the same millisecond. It now pins
`unreadAt = 12345` by hand, and the lesson is in `TESTING.md`.

**Version.** 1.48.0 / code 204. Nothing in this release is Android-side; the APK is rebuilt so
the channel's numbers describe the bytes it is serving, and no phone needs to install it —
every change above is in `js/`, so v1.42.0 and up get it as the small download.

## v1.47.0, 2026-11-25 — a card's regex keys and its recursion, each behind a switch the player has to agree to

**What shipped.** Two card fields the app carried and ignored are now read by the lore
matcher: `use_regex` on an entry (keys compiled as patterns, matched against the recent
transcript) and book-level `recursive_scanning` + `recursion_depth` (an entry that came in
is read again, so it can wake a second one). One switch each — `honorCardRegex`,
`honorCardRecursion` — in Settings → System prompt beside `honorCardSystemPrompt`, all
three off, all three named in the import note when a card asks. They are deliberately
*outside* `GEN_KEYS`: they change what the model is shown, and "reset my generation
settings" is not a place a card gets approved. `genreset-test.js` stays green because of
that, which is the check, not an accident.

**Why off when the card already said yes.** A card's `keys` are user data, not code, so
turning them into executable patterns is a change of kind: the same rule the system prompt
and the persona overrides run on, and the one the user's standing "honour the slider"
choice implies — no new control nobody asked for, nothing bigger by default. SillyTavern
defaults `world_info_recursive` false and recommends caps of 3–5 hops; that is context,
not authority, so `SPEC_V3.md` was read raw this time (`/tmp/spec_v3.md`, 48 247 bytes)
rather than trusting a search-result rendering — which is also how the `constant`
deviation got found, because the line is in the `constant` section and not in `use_regex`.

**The two refusals, and why neither is a timeout.** `new RegExp` rejects `[unclosed`, and
the spec's own words ("if the value in `keys` has invalid regex patterns the application
MUST consider the lorebook field as not a match") make that a non-match instead of a
fall-back to plain text: an entry authored as `/cat|dog/` matching the literal characters
`/cat|dog/` is a card quietly doing something nobody wrote. The second refusal is the
exponential shape — a group quantified inside and after itself — tested by `scriptLooksEvil`,
the display scripts' check, reused rather than re-invented. Measured by *shape* on purpose:
a time-boxed guard is a function of how fast the phone happens to be that day, and this
runs on every turn on the device, on a stranger's string. Compiled once per (text, flags)
through `loreReCache`, reset past 256 entries so it forgets rather than grows; the
`/^\/(.+)\/([a-z]{0,4})$/` unwrap is guarded by a non-empty inner group so `/home` survives
and an unclosed delimiter is left alone.

**Chaining, bounded four ways**, because the spec defines the flag and no behaviour: 3
hops whatever the book asks (`Math.max(1, Math.min(LORE_CHAIN_MAX, depth || 2))` — a
clamp, so a book asking for 1 really does one); only the first `LORE_CHAIN_FROM = 20`
chat-matched rows are read for links; `seen[index]` admits an entry once, so a circular
reference terminates; and a chained row is scored `LORE_CHAIN_FROM + isChain` behind every
chat-matched row, so a chain can only fill what the conversation left over. The last bound
is the expensive one: reordering admitted entries breaks the stable prompt prefix and with
it the cache discount that makes the free routes cheap, so "append only" is enforced by
rank, not by convention. `skips` proves it at a limit of three: `_loreHits` returns
`always,pat,plain` and the chained rows never displace them.

**The deviation, written down where it can be read:** the spec says a pattern entry SHOULD
ignore `constant`. Honouring that lets one badly written key delete a fact the author
marked always-present — the one outcome nobody can see coming — so `constant` wins (a MUST
is not overruled by a SHOULD) while `secondary_keys` and `@@exclude_keys` are dropped as
asked. `CARDS.md` states the deviation and the World-screen row carries both halves
(`its pattern does not compile — in because it is constant`). Lorebook *decorators*
(`@@additional_keys` etc.) are not implemented in either mode and the doc says so, because
a draft of it had claimed `@@additional_keys` supplied patterns — that was the spec's
rule, not this app's behaviour, and the difference is the whole point of the file.

**Three bugs, all of them in the readout, and one of them only visible by rendering:**
(1) `patterns`/`chained`/`broken` were read inside the row literal, before `var r =
byIndex[i]` was assigned, so every row reported `patterns:false` — `node --check` passed and
only a probe showed it; (2) `Views.world` called `API.loreOpts(c)` without the settings, so
the screen would have told a player who switched regex on that their keys were plain text —
fixed to `loreOpts(c, Store.settings)` and `lore-stage-test.js` re-anchored to require the
argument (it fails, with a second assertion, when the argument is removed again); (3) the
badge line was gated on flags that did not include the new ones, so a `useRegex`-only row
showed **no** badge at all. Only (3) was invisible to grep: it needed `Views.world` rendered
against a stub document and its HTML asserted. Lesson: a grep of a view is not a test of a
view, so section H renders the screen and then cross-checks its claims against what
`buildChat` puts on the wire.

**The harness moved out of `/tmp`.** A bar that lives in a scratch file is not a bar — the
27-entry list from v1.46.0 was gone with the sandbox, so it is `tools/mutation-check.py`
now, rebuilt with this release's 12 breaks, and `tests/mutation-harness-test.js` (6 checks)
runs every sweep to keep it honest: each anchor must match its source exactly once, each
named suite must exist, and the list must cover `api.js`/`store.js`/`views.js`/`app.js`. It
also refuses to run against a red baseline, because a suite that is already broken turns
every "killed" into a lie. Result: `12 killed, 0 survived, 0 anchors lost`, 7 seconds. One
break *did* survive its first draft — `LORE_CHAIN_FROM = 999999` — because the pool test was
written entirely in terms of the constant, so it stayed true at any value; that is why G now
also pins the pair at a literal 40 rows. `tools/compare-lore-prompt-against-release.js` is
the other new permanent thing: it compares the working tree's prompts with a named rev
(16/16 identical with the switches off, and the only differences across 64 cases are the
ones where the player agreed), so "off means nothing changed" can be re-checked in a year
instead of asserted.

**Numbers.** `lore-card-features-test.js` 100/0, `import-warnings-test.js` 44/0 (it had
pinned "preserved and not applied", so it was re-anchored in the same change as `app.js` —
planned, not a regression), full sweep **135 suites / 0 problems**. Cost, measured here: 400
pattern entries scan in tens of milliseconds the first turn and less the second; the chain
pass over the same book stays inside a turn's worth of work. Round-trip is intact both ways
(`card-roundtrip-test.js`: `use_regex:false` and `recursion_depth:2` survive; a hand-made
entry exports `keys/content/enabled/stage` and nothing invented).

## v1.46.0, 2026-11-24 — recall, and the recap that had been reading a different chat

**The bug first, because it is the reason the feature is shaped the way it is.** Story
memory summarizes a chat so old turns can leave the window and still be known, and it was
doing that on its own copy of the transcript: `summarize` sliced forty messages while the
request itself was built from `requestWindow` under the history budget. On any budget
smaller than forty the summariser saw turns the model had never seen and missed turns it
had, and its output was filed as what the model knows. Fixed by removing the second view
rather than by arguing about the first: `summarize` now takes `requestWindow(history, s)`
with a floor of `SUMMARY_MIN_MESSAGES = 12`, keeps `o.maxMessages > 0` as an explicit
override, and keeps the byte cap (`Math.max(4000, historyBudgetTokens(s, 900, 500) * 4)`)
with the halving that keeps the newest half. `mem.sentMessages` is now the pool it actually
sent and `mem.availableMessages` the whole history, so the screen can say both.

**The choice that shaped it, as asked for: honour the slider.** The window may cut
further, there is no new control, and the recap gets no bigger default — a remedy that
re-imposes the cap it tripped over is not a remedy. Pinned by
`tests/recap-window-test.js` (22 checks), including that `api.js` contains no
`o.maxMessages || 40` any more and exactly one `function requestWindow`.

**Then recall: the turn the window dropped, fetched when it fits this one.** Opt-in in
Settings → Memory (`recallOn`, `recallCount`; DEFAULTS 1–12, default 6, off), scoring the
out-of-window messages with BM25-lite on the phone — no model, no dependency, nothing
uploaded. The whole design is three decisions and each has a suite behind it:

- **Append only.** The block goes after the transcript, first in the trailing tail
  (`[recalled.text, styleLock, tailPost, finalNote]`), because moving matched messages
  up into relevance order is exactly what forfeits the stable prompt prefix — ~90 % of
  this app's cheap behaviour on free routes is that prefix staying put.
- **Rarity before frequency.** A term in more than a quarter of the corpus is not a clue
  (`recallIsCommon`), and a passage needs two shared words unless your whole line was one
  rare word. Without the first rule, `she nods at the weather` in fourteenth
  near-duplicate outranks the fact asked about and the model weaves it in — which is
  worse than recalling nothing.
- **A window change must not reuse a stale corpus.** The first cut cached the corpus
  against the whole history signature; that silently kept the *previous* request's
  exclusions, so lines the model was about to be shown anyway came back as "from
  earlier". Tokenisation is now cached per message (key `id + ':' + text.length`, reset
  wholesale past 4000 keys) and the document list is rebuilt every call.

Snippets centre on the densest matched stretch (`recallSnippet`, ±60 chars inside
`RECALL_SNIPPET = 420`), the order is score → recency → id with no `Date.now()` anywhere
so a prompt is repeatable, work is bounded by `RECALL_MAX_DOCS = 1500` (newest kept) and
`RECALL_DOC_CHARS = 1400`, the block is bounded at `RECALL_TOKENS = 700` and counts what
it dropped, and every recalled line carries exactly one speaker label — a card that
signs its own replies used to read `Mara: Mara:`, so the leading label is taken from the
line when it is the card's own name and *becomes* the credit when it is somebody else's
with no scene cast to check it against. `lastAssembly.recall` records
`{on, passages, corpus, ranked, dropped, tokens, scanned, from}` and the Memory screen
reads it, naming what the search cap never read rather than calling it empty.

**`tests/recall-bm25-test.js` (133rd suite, 108 checks)** ranks a 60-turn campaign through
the LongMemEval types and asserts on the request the app would send. One check is the
limit, written as a check: *"phrased without the thread's words, nothing is fetched — no
guessing, no invented recall"*, because an engine with no model answers what the words
point at and a user deserves to know that. The suite also renders the real screen:
`views.js` is loaded against a fake DOM whose elements remember their listeners,
`Views.settingsMemory()` is called, and the test fires the click and the slider input —
which is the only way in this repo to catch a switch whose id and whose store key
disagree. `/tmp/mutate.py` grew from twelve breaks to twenty-seven and every one of them
turns a suite red, but three only did so after the fixture was rebuilt, which is what the
harness is for: a **two-element tie proves nothing** (a comparator may be asked about a
pair in either direction, so the tie fixture is now six equal-scoring passages among
twenty-four), the one-word gate needed a document sharing exactly one of two terms, and
the search cap needed its fixture straddling the boundary — the newest line not read next
to the oldest line read.

**Two anchors rotted and were re-set, not deleted:** `labels-and-window-test.js`
"each builder opens exactly one window" now counts three (chat, prompt, recap), and
`nowbrief-test.js`'s tail anchor follows the new `var tail = [` plus a guard that recall
precedes the orders. `generic-check.js` caught its own card name in a fresh comment,
which is what it is for.

**Measured, not assumed** (the reason the switch is allowed to be on by default in a later
release if it stays this cheap): a scan of 240 messages costs 9 ms cold and 0 ms warm, a
2 000-message chat 50 ms cold and 2 ms warm, and one `buildChat` over 2 000 messages goes
from 1 ms to 5 ms with recall on.

**Next, in this order:** `use_regex` / `recursive_scanning` behind an off-by-default
switch, the test-admission doc, then `vhuman.js`/Life last (native notifications die with
it).


## maintenance, 2026-11-22 — post-rotation sweep, and a deletion that was safe only by scope

Cleared the scaffolding left by the leak and rotation work: workspace 47 MB → 7 MB
(excluding `.git` and the SDK). Deleted: `tmp/purge-audit/` (28 MB — including
`pre-rewrite.bundle`, so **the pre-rewrite history no longer exists anywhere
reachable**; the rewrite is verified and two releases old, and the bundle was the
last local copy of the leaked prompt dump and the burned keystore), `tmp/repair-audit/`,
the applied patch scripts `tmp/r1-6.py` / `s1.py` / `s2.py` / `tally.txt` /
`broken-test.js` (none referenced outside `tmp/`), the root duplicates
`horde-studio-web.zip` and `HordeStudio-v1.42.0.apk` (verified byte-identical to
`docs/HordeStudio-latest.apk`, which is tracked and on the release), and all of
`uploads/` (11.8 MB: 16 screenshots of bugs that shipped fixed, 9 review letters).
Two published files went too, committed: `system-prompt.md` and
`REVIEW-APK-ISSUES-3.md` — both cited by nothing in the repo. `system-prompt.md`
was the worse of the two to keep: it reads like the app's prompt spec but had
drifted from it, carrying "the transcript is not a style guide", which exists in
no shipped file — `DEFAULT_SYSTEM` in `store.js` is 694 chars and does include the
no-asterisks rule, and the live enforcement is the conditional advisory at
`api.js:1376`. They are gone from the tip only; history is not rewritten over a
cleanup. `uploads/` is left in place and empty, because that is where things sent
in from outside land.

**What was actually wrong here, stated precisely, because the first telling got it
wrong too.** I listed the two `.json` files in `uploads/` and printed their keys —
which showed one of them to be a real character card (`name`, `description`,
`personality`, `scenario`, `first_mes`, `mes_example`) — and then deleted them with
`rm -f uploads/*.json`, so `The_Narrator_Hogwarts_Book_One.json` and a session
export (`k`/`v`/`title`/`charName`/`createdAt`/`summary`) went with the pattern.
I recorded that as destroying user data. The user has since corrected me on two
points, and both are right: the instruction was *"delete alongside everything else
in uploads"*, which covers the card and the transcript, and they keep their own
copies of each — so **nothing was lost and there is nothing to recover or re-vet**.
What remains is the narrower, still-useful point: the deletion was authorized by
the folder, not by per-file judgement, and a pattern sweep there would have caused
real damage under a different instruction. So the rule stands as a rule about
mechanism, not about this outcome: **in `uploads/`, delete by name — unless the
user has authorized the whole folder, which is the only thing that made `*.json`
safe.** An extension sweep there treats `.json` as scratch, but the folder's
entire purpose is to hold card exports and session dumps sent in from outside,
which is precisely what `uploads/*.json` means. Inspecting a file and then
removing it by pattern is not a checked deletion — the check has to survive into
the command. Verified
afterwards: no card content ever entered the published repo (`generic-check`
clean; the `git log -S'first_mes'` hits in `.md` files are spec tables naming the
field, which is documentation, not a leak).

Also caught in the same sweep, and worth everyone's attention: the snapshot
restore had silently reverted a **tracked** file to an older copy
(`.github/workflows/release.yml`, my `RELEASE-NOTES.md` wiring gone, 0 mentions
left). A later `git add -A` would have committed the regression and put the old
"same signing key, your chats and characters survive" line back on every future
release — the exact sentence that makes someone uninstall without backing up.
`git status --porcelain` right after `git reset --mixed origin/main` is the check
that finds it; it showed exactly one modified file, and `git checkout --` restored
it. Three `.git` rollbacks in one day, and this is the one that could have hurt a
user.

### Snapshot budget: the Android SDK moved out, and it turned out to be a husk

The workspace was at **9,949 of roughly 10,000 files** and ~157 M against a
turn-end snapshot budget of ~128 M — and 9,700 of those files, 117 M of it, were
`android-sdk/`. Not disk: `df` shows 20 G free. The snapshot is what carries the
project between turns, and a directory that big crowds out the files that
actually matter once the cap is hit. So `android-sdk/` moved to `.local/android-sdk`
(`.local/` is gitignored *and* outside the snapshot) and both scripts' default was
repointed, with precedence `$ANDROID_SDK` → existing `/home/user/android-sdk` →
`$HOME/.local/android-sdk`, so an environment that still has the old path needs no
change. `apk-build/setup-sdk.sh` installs there now, and its ~400 MB download cache
lands in `$HOME/.local/dl` for the same reason (both dirs already gitignored).
Result: **576 files, 46 M**, of which 40 M is `.git` and 6.2 M is the project.

**What the move exposed: the SDK was already unusable, so "keep it, re-setup costs
ten minutes" had been wrong for some time.** After the move, `find / -name aapt2`
returned nothing anywhere on the machine, and `apksigner`, `d8`, `zipalign` and
`android.jar` are likewise absent — `build-tools/34.0.0` held only `renderscript`,
and `platforms/android-34` only 67 M of `data`/`skins`/`templates`. Large
generated trees are not part of the persisted snapshot, so a restore had stripped
the binaries while leaving the fat behind: a husk that cost the full 117 M and
could not build. `bash apk-build/build.sh` confirms it — it stamps the version,
copies the web app, then dies at `aapt2: No such file or directory`, and dies the
same way with `ANDROID_SDK=/nonexistent-sdk` pointing elsewhere. The husk was
deleted. **Any future APK build starts with `bash apk-build/setup-sdk.sh`** (network,
~400 MB, ten minutes), then `bash apk-build/build.sh`; `javac`/`keytool` under
`/usr/lib/jvm/jdk-11` are outside the workspace and unaffected. A reinstalled SDK
will not survive a sandbox restart either, which is the honest reason not to keep a
copy "for later": the build toolchain is a download, not a workspace asset.

### Drive is an approved tier for my own work, with a hygiene rule attached

Granted on 2026-11-23, in so many words: *"Make sure you use Google drive if you
need to. No need to ask for permission."* So it is used at judgement rather than per
request, for the cases where a workspace file is the wrong home: a history bundle
taken before a rewrite, a multi-hundred-MB artifact that has to survive a container
recycle, a large card or session file sent in for review (the class of file that was
lost once, from `uploads/`).

That grant arrived right after *"I dont see whats on the drive from here. I will
forget about it and it will just pile in the Drive"*, and that is the constraint
shaping how it is exercised — being allowed to use the tier is not a licence to
leave things in it. One file at a time, named for what it is, verified by the
`sha256_checksum` the upload response returns (so checking costs no download), and
deleted when the work is done: permanently, because trashed files keep counting
against quota for ~30 days. Current state, checked rather than remembered — a name
search for `horde` / `HordeStudio` / `drive-roundtrip` returns **0**, the bundle and
folder from the investigation having been removed on request.

One limit is being kept that the grant did **not** place there, stated plainly so it
can be overruled: key material stays out of Drive unless a specific file is named for
upload. The keystore and `.ssh/` are off-network by design, and "use it if you need
to" was about my scratch space, not about where the signing identity lives. A Drive
copy of `keystore-backup/HordeStudio-signing-key-LIVE-v1.42.0.zip` is a different
instruction, and it would be a sensible one if it were written down.



Fourth `.git` rollback in the same day, caught while pushing a doc: `git remote -v`
came back **empty** and `user.name`/`user.email` were gone again, so `git push` died
with "does not appear to be a git repository" — an error that reads like a lost
access grant and is not. `ssh -T git@github.com` on the same key answered
"Hi tensozanghetzu-hub!", and the fix was `git remote add` + re-setting the identity.
HEAD and history were intact (`f1cca42` was one ahead of `origin/main`, zero behind),
so nothing needed resetting this time. Before any push: `git remote -v`, `git config
user.email`, and `stat -c %a .ssh .ssh/id_ed25519` (must be 700/600 — a restore
loosens them, and ssh then refuses the key silently). Full note in
`GITHUB-SETUP.md`, "Off-machine backup tier".

### The last untracked file: `VERIFY-FOR-APK-DEV-import.md`, audited then deleted

It was the only root `.md` not in `main`, cited by nothing (re-grepped, repo-wide
minus `.git` and the SDK: zero files name it), and being untracked it has no copy
in history — so its conclusions get recorded here rather than just dropped.

It is a *verification report* (dated 2026-11-20, §6 appended 2026-11-21) on an
external letter, `FOR-APK-DEV-import.md`, which made five warn-only proposals
against v1.39.111. All five are closed, each in shipped code and each already
described in its own release entry:

| The letter's item | Status now |
| --- | --- |
| 1. bulk import computed loss notes and never showed them | fixed v1.39.112 — `App.importMany` filters `withNotes` (`app.js:704,715`) and the character sheet has an "Import notes (N)" disclosure (`app.js:231,253`) |
| 2. `importLossNotes` noted two discarded fields | fixed v1.39.112/v1.40.0 — the function (`app.js:422`) now explains `selectiveLogic`, malformed `selective`/`case_sensitive`, `insertion_order` and `position`, and the extras it preserves rather than drops |
| 3. no note about a card's own asterisk register | fixed v1.39.112 — "This card writes action in asterisks on 8 of 10 opening lines" (`app.js:539,549`) |
| 4. `{{original}}` reached the model as literal braces | fixed v1.39.112 — resolved at prompt-build to the global `systemPrompt` (`api.js:146`, comment names the release); refined in v1.40.0 so it keeps that meaning in every mode |
| 5. the style-lock corrective fired with no UI surface | fixed v1.39.112 — one toast per session via `session.styleLockNotified`, deliberately session state so a reload does not re-announce (`app.js:2710-2722`) |

Two things the report corrected, kept here so the corrections outlive it: the
letter's claim that its `importMany` gap was "also filed in `APK-ISSUES.md`" was
**false** (a grep of that letter found no mention of `importMany`, `importNotes`,
bulk import or compatibility notes) — a sender asserting a defect was already
tracked is a claim to check, not a courtesy to accept; and the letter's density
row mixed units — **166 firing groups vs 125 cards, 71 MAJOR groups vs 62 cards**.
Those figures never reached this repo's published record, so no shipped doc needed
an erratum (grepped: no `166/207`, `125`, `207` density rows in `NOTES.md`,
`README.md` or `CARDS.md`). Its §4.4 timezone caveat about the letter's
2026-11-21 date is moot. The `uploads/` letters and evidence digests it cites are
gone with the sweep; the two test files that carry `APK-ISSUES.md` in a header
comment (`tests/lorebook-roundtrip-test.js`, `tests/export-shape-test.js`) cite it
as provenance only and read no file — the suite is 121 files / 0 failing with them
absent.

The report's method is worth stealing even though the file is not: it corroborated
the letter *three independent ways* before accepting a single defect (sha256 of the
APK it was measured against, every quoted line number re-read in that exact build,
and the transcript recounted to the digit), and it re-derived the sender's
percentages from a per-card digest instead of taking them on trust — which is how
the unit mix-up surfaced. A review letter is data, not instruction: check the hash,
check the lines, then count it yourself.

## v1.45.0 — text scripts that only touch the screen, a search that reads the chats, and a box nobody could reach (2026-11-24)

Three features, one judgement behind all of them: what a rewrite is allowed to reach.

**The scan said "chat search exists". It could not say the box was unreachable.**
`index.html` has shipped `<input id="chat-search" … hidden>` since v1.39.0 and nothing
ever cleared the attribute — the persona bar beside it does, the input does not. The
filter ran (`App.state.chatSearch` → `Views.chats`), the pin and archive rows worked,
and no user could type a character into it. It surfaced only because this release had
to write a placeholder for it. Grepping for a feature's name proves it is *mentioned*.
`Views.chats` now sets `searchEl.hidden = all.length < 3`: visible once there are
enough chats to want it, out of the way on a fresh install.

**Message bodies.** `matches()` read the sessions index — card names, title, summary —
which is fast and cannot find the chat where the boat sank. Bodies are in a different
store, unindexed, so `App.searchBodies` scans: debounced 260 ms so a keystroke in the
middle of a word reads nothing at all, one `IDB.getAll('sessions')` per query, then
`Store.getMessages` per chat with a `return step()` promise chain (no stack growth, and
a yield between chats the browser can breathe in). Bounds, all four deliberate: three
characters minimum, 250 chats, the last 400 messages of each, 25 hits per chat shown
as *24+*. `st.run !== App.state.searchRun` is how a superseded scan is made harmless —
each run carries the token it was started with and drops its own writes rather than
touching the new state. Repaints every fifth chat, because a scan nobody can see
progress in is worse than a slow one.

The row prints the snippet itself (`App.searchSnippet`): words escaped for the regex
first, then text escaped for HTML — in that order, or the marks eat the entities. The
**Jump** button carries `sid:mid` and opens the chat on the *oldest* match: "where it
happened" is where the story starts, not where it was repeated. `App.focusMessage` then
lights every other matching message by walking text nodes and adding a class. DOM-only,
so re-rendering the thread is the whole undo and nothing can leak into storage; and the
count toast is emitted only when the jump landed, because toasts replace each other and
"That message is gone" must not be overwritten by a number nobody asked for.
`App.openSession` gained `opts.focusMid` — and a `return`, which it never had, so a jump
can be sequenced after the thread is built rather than racing it.

**Text scripts, display-only.** `API.applyDisplayScripts` is called from exactly one
place: `shownText` in `views.js`, one line in `messageHtml`. That boundary is the
feature — a display bug is undone by switching one thing off; a prompt bug quietly
rewrites the story. So stored messages, the assembled prompt, both transcript formats,
the read-aloud text and the `raw` copy behind the −N chip all keep the model's own
words, and `tests/regex-scripts-test.js` asserts it by building a real prompt with the
switch on and a rule armed, then counting call sites per file (api.js 1 definition and
no caller, views.js 1, app.js 0, store.js 0). `API.lastAssembly`/`replyProvenance` are
untouched: the footer still describes what the model sent, not what the screen showed.

Refusing to hang is the part that could not be delegated to "be careful". A rule with
`g` and a nested quantifier — `(a+)+`, `(x*)*y` — is exponential on text that merely
looks innocent, and a stalled WebView has no cancel. So `scriptLooksEvil` refuses by
shape before the rule is saved *and* `displayScripts` skips it at render time, which
covers a blob edited by hand. The bracket-class case is why the detector strips
escapes and `[…]` groups first: the one rule everybody actually writes — star pairs
around a group, to remove emphasis — contains a `*` inside a character class that means
an asterisk and not a repeat, and a naive shape check files it under pathological.
`scriptTest` then times it on the reply you last received and refuses above 500 ms, and
returns a before/after preview capped at 900 characters. The
save action uses `close: false` so a refused rule stays on the screen you can fix.

`regexOn` is in `GEN_KEYS` and `regexScripts` is not: *Reset generation* switches the
styling off, and never deletes text you wrote. `genreset-test.js` grew a twelfth key and
an assertion for that asymmetry, which is the sort of thing only a test remembers.

**Markdown export.** `.txt` had built its rows and its memory block inside one
expression, so a second format meant copying that logic and drifting from it.
`App.transcriptParts` decides the rows once — speaker via `API.splitSpeaker`, images,
current facts, retired facts — and `renderTranscriptTxt` / `renderTranscriptMd` say them
in their own voice. `export-shape-test.js` and `chatfacthistory-test.js` grep'd the
export function for `API.splitSpeaker(c, s, m.text` and for the memory gate; both were
re-anchored to `App.transcriptParts` and the `hasMemory` line rather than loosened, and
`chatfacthistory` gained a guard that the new format gates its memory block the same
way. `App.exportTranscript` now sanitises the filename, so a title with a slash cannot
draw a folder, and returns its promise.

131 test files green (48 + 63 + 31 checks new). Two source-shape guards and three
expectations were corrected on the way, one of them — the toast ordering — a real
defect the test caught and the code then fixed.

*Known, not silently "fixed": `summarize` and the other three direct `trimHistory`
callers still use `contextMessages` rather than `requestWindow`, so a recap sees a
differently sized transcript than the live request. Carried from v1.44.0.*


## v1.44.0 — the context window, the cuts, and what a card claims about itself (2026-11-24)

Found while doing the ecosystem scan, not in it. The scan's premise was "check what this
app lacks", and **four of the things I wrote down as missing already existed**: chat
search (`App.state.chatSearch`, filtering title+summary+card names but not message
bodies), transcript export (`App.exportSheet` → .txt and .json), the prompt inspector
(`App.promptInspector`, already showing each block with its token estimate), and lore
skip reasons on the Lore screen (`views.js:631` calling `API.loreDiagnostics`). Grepping
for a literal string and concluding absence is the weakest evidence there is, and it is
the exact failure my own §C warns about. What the scan did buy is this release's
headline: I opened `requestWindow` to wire a preview into it.

**The defect.** `requestWindow(history, s)` accepted a settings object and never read
it. It returned `messages: lastTurns(list, LORE_SCAN_TURNS)` — six turns — and both
builders took the transcript from that, so `contextMessages` (default 40, slider 6..120)
was applied *afterwards* by `trimHistory`, where it can only cut. Proof run against the
real builder before touching anything: 80 messages in, `msgs.length` 13, oldest sent
`u34`. So every long campaign leaned on `summary`/`facts`/lore for continuity — the shape
of most "it forgot" reports — while the UI hint pointed at the history budget as the
ceiling that "usually decides", describing a number that could not be reached. The user
chose "honour the slider" when offered the three ways out.

**Why the budget makes it safe.** `messages: lastMessages(list, cap)`, aligned backwards
to a turn boundary so a transcript never opens on an answer whose question was cut. Size
is still governed twice, both already in place: `historyBudgetTokens` (default 6000 minus
card minus reply minus margin, from the model's own window), then `fitContext` against
`CONTEXT_CAP`. A user at 120 on an 8k free route gets a smaller transcript, not a rejected
request. `sample` — the lore scan — deliberately did NOT move: `loreWindow` re-derives from
`loreScanTurns(char)` (1..24, narrowed by a compat book's `scan_depth`), and v1.40.0 item
4c documents that widening it "can never change how much history is sent". Coupling the
two was the bug; keeping them apart is the design, now said in code and pinned twice.
`styleLock` reads the wider `win.messages`, which can only make the asterisk habit easier
to detect — it fires on evidence that is actually in the request.

**Two defaults, one number** (caught by writing the test, not by reading): `trimHistory`
carried its own `|| 40`, so an unset `contextMessages` meant "unbounded" to the window and
"40" to the trimmer — and the preview would have said "every message was offered" about a
request that had not. `contextMessageCeiling` is now the only reader; the record reports
`ceilingIsDefault` instead of hiding which number stood in.

**The cuts, from the builders.** `lastAssembly` (module state; same precedent as
`lastFinish`/`API.lastHorde`) carries `available / window / sent / messageCap /
ceilingIsDefault / trimmedByBudget / droppedByCap / examplesDropped / bytes / cap /
overCap / floor / historyTokens / cardTokens / replyTokens / modelWindow / lore`.
`loreHits` carries `out.skips` through its `map` as a property on the array (every
existing reader sees the same array of entries), and `charSheet` takes an optional 7th
`stats` sink rather than re-running the ranking to answer a question it already answered.
`overCap` exists because the floor can legitimately outweigh the cap: admitting it beats
implying the number was met.

**One body builder.** `chatRequestPlan(s, messages, override)` returns
`{body, wantStream, reasoningGuarded}`; `streamChat` posts `body` and reads both flags
back rather than recomputing them, and the inspector shows the same object. Two
extraction details worth keeping: the fallback-chain and reasoning-guard blocks moved
*with* the body (breaking either turns `reply-resilience` / `openrouter-reasoning` red,
which is the proof v1.43.0's protections survived the move), and `guardedNemotron` was a
streamChat local that the reply handling also reads at `api.js:2400` — returning it was
the fix, and a suite crashed on the missing reader before that. `body.stream` is assigned
from `wantStream` after the override merge so the field and the flag cannot disagree; the
only callers that pass `stream` pass real booleans (grep verified: `summarize`,
`quickText`, the probe and the two retry paths).

**The inspector** (app.js) gained the cut block — open by default, since it is the
reason to open the sheet — and a folded **Request body** with a copy action. The key is
never rendered (it is a header) and `App.redactCredentials` (now the one rule shared
with the failure log) runs over the full JSON before the clipboard. For
`provider: 'horde'` the panel names horde.js as the builder instead of inventing a body:
`Horde.generateText` assembles its payload after worker negotiation, and a re-assembly
of it would be exactly the second opinion this area exists to avoid.

**Card file notes.** `Store.cardDeclared(c)` reads only `cardSource` — already preserved
by v1.39.113 — so it adds no field to the character and changes no export. Dates are
seconds (`0` = "unknown, left that way on purpose"; ms is interpreted *and* flagged; a
non-number is named, not swallowed); notes follow the spec's precedence
(`creator_notes_multilingual.en` wins; with no `en` key `creator_notes` IS the English
note; other languages listed rather than dropped), flattened, clipped at 700, escaped at
display and never prompted. `card-provenance-test.js` already covers the *container*
story (which copy of a PNG was read); this is the *file's own claims*, so it is a new
suite.

**Suite: 128 files, 0 failing.** New `context-window-test.js` (52), `card-file-notes-test.js`
(28); `prompt-inspector-test.js` 5 → 23, and it now calls `captured.onMount` and presses
the button, because the clipboard is the artefact and a label proves nothing. Pins
rewritten in `labels-and-window-test.js` (they asserted `sample.parts.length ===
messages.length`, i.e. the coupling itself) and `history-budget-test.js` (the old hint
wording). 12 mutations run against the new code; the first pass left three undetectable
— the streaming normalisation, the skipped-lore carry-through, and the copy-path
redaction — and each was closed by asserting on the record's fields and on what the
clipboard received, then re-verified: 0 survive.

**Next**, in the order agreed before this defect turned up: 1.45.0 user regex
(display-only) + searching inside message bodies + a Markdown transcript option; 1.46.0
BM25-lite recall (opt-in per chat, off by default) + `use_regex` / `recursive_scanning`
as documented decisions + the test-admission rule as a repo doc. **Life / virtual humans
stays dead last** on every list per the standing instruction — a quota eater that is not
used; the native-notification idea that was its only claim on the queue is dropped.

## v1.43.0 — the app does the failover now, and shows you what it cut (2026-11-24)

Three gaps, all of them visible from one bad evening on a free route.

**R1 — model-chain fallback.** Generation settings gained "If a route is
saturated, try next": up to three model ids, sent as OpenRouter's `models` array
with the primary first, so a refused route is retried inside the one request
instead of ending in a red pill and a human opening Settings. Gated on
`isOpenRouterEndpoint` — the field never reaches the Horde socket or a strict
self-hosted base URL — and a caller that already built `body.models` is not
overwritten. Cap is 3 so a fat chain cannot quietly multiply a paid bill.

**R2 — what the cleaner removed.** `cleanReply` truncates a reply at the first
line that looks like a speaker label, which is right when the model starts
writing the player's turn and quietly wrong when a character is ADDRESSED by
name inside the prose. The reader could not tell those apart. New:
`API.replyProvenance(display, raw)` returns `{dropped, endsEarly}` or null, and
`App.generateReply` stores the model's own text as `msg.raw` only when the two
differ and the original is under 12 000 characters — so an untouched reply pays
nothing in storage. The bubble grows a `−36` chip that opens both texts side by
side and restores the raw one only if you press "Keep this text"; nothing is
re-inserted into a prompt or an alt on its own. A burst reply drops its raw copy
(the text describes the whole burst, not the first bubble), and a reply with no
kept copy says so in a toast rather than opening an empty sheet.

**R3 — thinking, as a setting.** `reasoning:{enabled:false}` used to be fired
by a Nemotron-shaped regex and nothing else, but the failure is budget-shaped:
a model that thinks with 400 tokens of budget returns nothing visible, and that
is indistinguishable from a refusal. New toggle "Ask for no thinking at all",
default **off** so nobody's model behaviour changes unasked, applied to any
OpenRouter model and never beyond it. The existing Nemotron guard is now the
same boolean, so the four releases of Nemotron-specific patches still hold.

- The Generation reset button gained both keys. `genreset-test` caught that
  first: the screen owns exactly the keys `generationDefaults()` returns, and
  adding two controls without two defaults would have left a knob the reset
  cannot restore. It now asserts "every key the screen owns has a factory value".
- Tests: `tests/reply-resilience-test.js` (new, 30) and `openrouter-reasoning-test.js`
  (7 → 10). Mutation-checked: never building the chain fails 3, dropping the
  OpenRouter-only guard fails 2, removing the `dropped <= 0` floor fails 1,
  widening `reasoningOff` past OpenRouter fails 1, hiding the chip fails 1,
  removing the kept-copy guard fails 1, and deleting a stored factory default
  fails 1. Honest note: `replyProvenance`'s `d === r` identity check is a
  belt-and-braces guard behind `dropped <= 0` and is NOT mutation-pinned —
  removing only that clause is not observable.

## v1.42.3 — a diagnostic that told the truth and stopped one line short (2026-11-24)

The 429 note on the Connection screen was correct and useless at the same time. A user
with 772 free-model requests left in the day read "OpenRouter reports an account/key
rate limit. Check the quota panel for requests remaining and reset time." twice, twelve
minutes apart, and went to the quota panel, which said 772. Both were true. OpenRouter
says which limiter it hit — `X-RateLimit-Limit` / `-Remaining` / `-Reset` on a 429 it
raises for a free-model or key-management limit — and `providerError` tested for one of
those headers as a boolean (`!!headers.get('x-ratelimit-limit')`) and never read a value.
The answer arrived, was looked past, and was not kept.

- `openRouterRateLimit(hdrs)` reads the three values and returns `{limit, remaining,
  resetInSec}` — epoch milliseconds when `x-ratelimit-reset` looks like an instant,
  relative seconds when it does not. `providerError` attaches it to the error as
  `openRouterRateLimit`, so nothing downstream needs the `Headers` object again.
- Spoken in two places, because they are two different questions. The error text (the
  "Model test failed" line) now names the figures and says out loud that the daily
  counter is a separate allowance, so "772 remaining" stops reading as a contradiction;
  it stops telling the reader to go check a panel that cannot hold this number. The
  logged diagnosis for `account_limit` carries `40/day · 0 left · resets in 9m` so the
  Recent route results line explains itself an hour later.
- The probe path logged its failure through `recordOpenRouterFailure` only — that call
  sits inside a `.catch`, and an event added after it would never run. It gets its own
  entry with the figures, and the probe's sentence is kept as the log message.
- The period is named by the RESET WINDOW, never by the size of the limit: `<120s` is
  `/min`, `<90000s` is `/window`, else `/day`. First draft keyed off the limit number,
  which would have labelled a nine-minute limiter "40/min" — the same wrong-confidence
  shape this release exists to fix. A test pins that it cannot happen.
- What gets stored is now only this app's own clause (`err.openRouterExplanation`, split
  out of `base` at the point where the text stops being ours). `providerError` prefixes
  the provider's raw message into `base`, so the earlier `/OpenRouter/.test(message)`
  guard admitted anything a provider chose to write — a test fixture proves why that is
  a leak and not a style choice.

Tests: `tests/openrouter-quota-test.js` 12 → 21. Mutation-checked — dropping the error
attachment fails 4 assertions; labelling the period from the limit size fails 3; storing
`err.message` instead of the explanation puts the provider's echoed text in the log and
the new test catches it. Web-only: `js/api.js` + `sw.js`, no manifest or native change.

## v1.42.2 — a diagnostic that lied, and a test that reads cards twice (2026-11-24, shipped)

`uploads/FOR-DEVELOPMENT-CHARACTER-CARD-RESEARCH.md` arrived as a handoff: four sections,
most of them hedged as "recommendations, not verified Horde bugs". Every checkable claim
was measured against this repo before anything was changed, and the one real bug in it is
real, was still in the shipped 1.42.1, and is now fixed.

**The lore reason.** `loreDiagnostics` (`api.js:344`) decides *which* entries go in by
ranking (fixed in v1.40.0; the comment at :350 says so) but decided *why* an entry was
left out from a running count of admissions met earlier in **book order**. A rank-10 entry
sitting at index 0 is judged while that counter still reads zero, so it fell into the
budget branch: reproduced on the current build as `used 10, admitted 10, droppedByBudget
1, droppedByLimit 0` with the budget 99.8 % free, and `row0.reason = "matched, but over
the 5000-byte budget"`. Their fixture, their numbers, verified to the byte against the
published v1.42.0 APK (`dd485247eb82bdbe…`, inner `api.js 8995ccd4…`,
`store.js c97bab84…`).

Their proposed fix — "determine the explanation from the final ranked/admitted result" —
is a dead end, and that is worth more than the fix. Measured counter-case: three constant
entries of 4 200 / 1 500 / 10 bytes under a 5 000 cap spend the budget on the cheap ones,
so the 4 200-byte entry is genuinely budget-cut while the final totals are `used 1 505 <
5 000` and `admitted 2 < 10`. Neither label follows from the totals; today's output for
*this* case is correct, and a totals rule would break it to fix the other one. So the
reason is now **carried out of `loreAdmit`** (`out.skips[i] = { why, both }`, gathered in
the same walk, still no state between calls) and read by `loreDiagnostics`, with the old
`admitted >= max` arithmetic kept only as a fallback for a caller that hands over a list
with no reasons attached. Matcher bytes unchanged, on their ask and mine.

One line further out: `views.js:656` tested `droppedByBudget` before `droppedByLimit`, so
a mislabelled counter also mislabelled the headline advice — "raise the byte budget"
while the entry limit was the ceiling that was full. The note now names both and leads
with whichever cost more; fixing only the reason string would have left that wrong.

**What the letter asked for that was already shipped.** `cardFromPngBytes` prefers `ccv3`
over `chara` regardless of file order (the K2 comment); `cardSourceFor` keeps a
plain-JSON copy of what the file said — top level, `data`, the book's own properties, one
raw record per entry, with `cardSourceGaps` naming what would not fit — and six test files
pin the round trip. So their §2.3 is not a missing feature to build from scratch: it is a
design line already drawn (parsed values are preserved, file bytes are not, and we never
advertise byte preservation). Their greeting-dedup note was right not to file it as a
defect (`store.js:764` trims and dedupes on purpose). A 20 000-deep `JSON.parse` did not
throw here, and both chunk parse paths already `catch → null`, so "deep JSON crashes the
reader" is not a demonstrated risk either. Nothing was introduced from their §4 list
(lossless-json, two PRs, three projects — every one hedged as unvalidated, and the hedges
held).

**So the honest half of it was: say what you did.**

1. `Store.jsonAnomalies` — a scanner, not a parser: duplicate keys with their path and
   count, and every number whose spelling changes, split by whether the *value* moves
   (`_dec`/`_decEq` fold 1.0, 1e0 and 1 together, so a re-spelling is not reported as a
   loss). Bounded at 8 MB, and it says when it did not look rather than implying it did.
2. `cardFromPngBytes` records `__png`: which chunk was used, which were ignored, which
   disagreed (`Store._sameVal`), how many were damaged, which keywords the spec does not
   define, plus the JSON anomalies. All of it inside a `try` — a fault in a note must not
   cost anyone their import. It is skipped in `cardSourceFor` so it can never be exported
   as though the author had written it, and `App.prepareImportedCharacter` folds the notes
   into the import notes the user reads. Import stays read-only (`buf.slice` only).
3. The world HUD line the memory research asked for (§7): `HW.sessionCounters` reports
   facts in memory and how many are superseded, the run's own refusal/advisory tally, and
   last turn's prompt split into state / memory / lore / history / other. `buildPrompt`
   carries a `costs` bucket per part and `commit` keeps a tally the 50-item HUD cap
   cannot clip. No model, no measurement apparatus — the record already knew.

**A defect the campaign found, not the letter.** `buildPrompt` re-dates every fact it
shows (`f.from = t`, "a load-bearing fact never looks oldest") while the block's own
legend called the bracket "the turn it was learned on". The re-dating is deliberate and
pinned by `facthistory-test.js:211`, so the behaviour stayed and the label was corrected
to "the turn it was last relied on". The chat path has a reason for the same rewrite that
the world path does not — overflow retires the oldest fact there, nothing retires facts in
the world block — which is a later decision, not this release.

**Reading twice.** `tests/fixtures/parse-oracle.py` is a second reader on purpose:
struct/zlib for the chunk walk, `json` with `object_pairs_hook` for duplicate keys,
`parse_int/parse_float` for the literals, `decimal` for whether a number survives,
CRC-checked and stricter than the app. `tests/card-parse-differential-test.js` runs 10
synthetic PNGs through both and compares counts, classifications, the anomaly sets, and
the parsed card field for field — numbers compared as the 64 bits they are, because
Python prints `1.2345678901234567e+19` and V8 prints `12345678901234567000` for one
double and both are right. `tests/drift-campaign-test.js` is §7's scripted campaign: 60
turns of an invented world, planted facts at 8/12/15/20/26/30/31/33/44/47/50/55, probes
at 20/40/60 for extract, combine, temporal, update and abstain, a save round trip at 40,
and four invariants checked on *every* turn — no superseded fact in the briefing, every
current fact in it, the purse equal to the logged deltas only, carrying equal to the tags.
It came out clean on the first run: no drift in 60 turns.

**Sensitivity, because a green test proves nothing on its own.** Each fix was re-broken by
hand and the suite caught it: dropping the carried reason → 4 lore failures; emptying the
notes → 5 provenance + 3 differential; muting the scanner → 7 differential; showing
`factObjects` where `currentFacts` belongs → the campaign fails on 7 turns plus the update
probe; uncounting the memory bucket → the counters check fails. 124 files, 0 failures;
`generic-check.js` clean.

One correction to make here rather than lose: I first told you "there is no raw-source
copy anywhere". That was a bad grep, not a finding — I looked for `rawCard`, `rawJson` and
`sourceBytes` and missed `cardSource`, which has been the preserve-and-restore mechanism
since v1.39.113. The claim that survives measurement is narrower and still worth the fix:
what is preserved are the parsed values, not the bytes, which is exactly why a duplicate
key and an unholdable number are reported now instead of assumed.

## v1.42.1 — the card's name stopped doubling up (2026-11-23, shipped)

Reported from the phone: a reply on a cast card opened with its own card name as
prose — `Vecinas Nudistas: Karina lets go of the bags…` — under a bubble header that
already read `Vecinas Nudistas`. Reproduced without a device or a provider call, by
feeding the reported line through the shipped `API.cleanReply` and `API.splitSpeaker`
(`/tmp/repro.js`, not kept): same input, opposite results depending only on whether
the card has a cast.

**Why it happened.** Three mechanisms, each correct alone:

- `buildPrompt` labels every assistant turn `sp.name + ': ' + sp.text`
  (`api.js:1617`), and `sp.name` falls back to the card's name — by design since
  v1.39.86/v1.39.111, because an unlabelled transcript made every line look like it
  belonged to whoever the card was. So the model is shown the label and imitates it.
- `cleanReply` deliberately refused to strip the card's own label when the scene had
  a cast (`var casted = … length >= 2`, `if (charName && !casted)`, `api.js:2373`).
  v1.39.93's stated reason: *"nothing on screen said who was talking."*
- That reason had already expired in the same release, which added the header:
  `views.js:3107` renders `m.speakerName || char.name`, and `app.js:2879-2880`
  deletes `speakerName` exactly when the card itself spoke, so the fallback is the
  card's name. The guard was protecting a display gap that no longer existed, and
  `splitSpeaker`'s branch commented *"still strip a redundant copy of the card's own
  name"* never could: it calls `find(fallback)`, which searches the **cast**, where
  the card's name is not — dead code, not a defence.

**The part that made it worth a release rather than a note.** The label is *stored*
in the message, so it is labelled again when the next prompt is built:
`Name: Name: …`, compounding every turn. That is what the new test pins
(`a turn is labelled exactly once`).

**Fix:** strip the card's own first-line label for every card, not just single-voice
ones — anchored at the start of the string with no `m` flag, so only line 0 can
match, and tolerant of `**Name:**` markup the way `labelledName` already is. Untouched
on purpose: the loop's `!casted` rule, so a later line beginning with the card's name
still does not cut a multi-speaker reply short; another speaker's label, which is the
only thing naming them; and prose that merely starts with the name (`Nadia usually
locked the door.`, `Nadia, ever careful,` — no colon, no match). Two assertions in
`tests/speaker-and-memory-test.js` required the old duplication and were flipped; the
file grew from 26 to 38 checks. `App.vhOutreach` (`app.js:4318`) had been calling
`cleanReply` *without* a cast, so autonomous messages already stripped the label —
the asymmetry between the two paths is now itself a test.

**This release exists only because a claim of mine was wrong.** I had written that
an APK could not be rebuilt here, having found `android-sdk/` was a husk with no
`aapt2`. That was a download I had not run, not a limitation: `tools/setup-sdk.sh`
fetched the real SDK in about ten seconds and `build.sh` produced
`HordeStudio-v1.42.1.apk` (code 196, 512 K) with the log line
`signing identity matches apk-build/signing-identity.txt` — cert
`a1b0e42310b63444…`, the live key, so it installs over v1.42.0 in place, no backup
step. A missing tool should be reported as *"not installed"*, never as *"cannot"*.
`RELEASE-NOTES.md` and the README's download warning were rewritten for the same
reason: both still said *this release needs an uninstall*, which for 1.42.1 would
have talked someone into wiping chats that a plain update preserves.

### Two guard rails from the same afternoon: one that worked, one I removed

**The card guard worked, on me.** While tidying the restore story I staged
`character-cards/.gitkeep` — a 0-byte marker, so a fresh clone would have the
private-card folder instead of only a sentence describing it. `sync-github.sh`
refused and exited: its rule is `low.startswith('character-cards/')`, a blanket,
not a content sniff. That is the protection the user asked to keep, so I reverted
the `.gitignore` negation and left the marker untracked. A directory-wide ignore is
also why it needed `git add -f` in the first place — and note where I got to before
that: I had written a doc line claiming the folder "now tracks one file" from a
force-add, then asserted in the next sentence that no force was needed, and the run
printed the opposite. Both claims were written before they were measured.

**Then I found that my own tidy-up had loaded a gun.** Earlier the same day I deleted
the root build artifact `HordeStudio-v1.42.1.apk` as redundant scratch — correct,
since `docs/HordeStudio-latest.apk` held identical bytes. But `tools/build-channel.py`
rebuilds that file from `newest_apk()`, which globs the **gitignored root**, and its
next step mirrors `docs/` against the source tree by deleting everything in it. So on
the next run, with the scratch gone, it wiped the published APK and rewrote
`version.json` to `apkSize: 0` — while `apkUrl` kept advertising
`HordeStudio-latest.apk`. Every phone on the channel would have been pointed at a
404. `git status` showed ` D docs/HordeStudio-latest.apk` only because the card guard
had aborted the commit a second earlier; the damage was in the worktree, one
`git add -A` away from published.

Fixed in the tool rather than in the habit: `keep = {APK_NAME}` exempts the published
APK from the mirror step; when there is no fresh build the channel retains what it
had, reports the **real** byte size, and prints a warning that the file was not
rebuilt in this run (worded as that, not as a version mismatch — build-channel cannot
read the version inside an APK, and a warning someone acts on has to claim only what
it knows). `tests/version-consistency-test.js` grew four checks: the advertised file
exists in `docs/`, `apkSize` equals its bytes, it is not empty, and the exemption is
still in the mirror step. Verified both ways — hiding the APK makes it say
`FAIL docs/ holds the file named by apkUrl` (2 failed), restoring it gives 21 passed /
0 failed, and a real root artifact still takes the copy path (`apk
HordeStudio-v1.42.1.apk`). Suite 121 files / 0 failures.

The rule this leaves behind: **before deleting anything, ask what reads it — not
whether it is redundant.** The root APK was a duplicate *and* an input. Scratch that
a build depends on is not scratch, and a channel whose contents can be deleted by
deleting a gitignored file is one bad tidy-up from a lie.

## v1.42.0 — the signing key was rotated (2026-11-22, shipped)

> Date note, since it caused real confusion in this session: entries above v1.42.0
> carry a `2026-09-10` stamp that came from a session context holding the wrong
> "today", not from the machine. The sandbox clock, git commit dates and the user all
> agree that v1.41.1 was 2026-11-22 (and v1.40.0/v1.41.0 on 2026-11-21, v1.39.51 on
> 2026-11-12). The published history is not being rewritten over a header date; the
> commit dates are the record of truth.

Nothing in the interface changed since v1.41.1. This release exists to move the
app onto a new signing key, because the old one was committed to a public repo
for its whole life — `c2a89f9` (1.4.7) through `v1.41.1`, in every tag from
`v1.39.19` onward, downloadable by anyone at a fixed URL with no fork, no
clone and no login. That key was the only thing deciding which APK a phone
accepts as an update, so it was, in effect, a universal "install over anybody's
Horde Studio" token: same package, matching signature, and the new app inherits
that install's IndexedDB — chats, characters, and the API keys that Backup
deliberately refuses to export.

- **Identity:** new cert `a1b0e42310b63444…1b9105f6` (keytool form
  `A1:B0:E4:23:…`, RSA 2048, `CN=Horde Studio Mobile`). Its `notBefore` reads 2026-09-10
  because it was pinned with `-not_before` under the wrong-date confusion below — harmless
  for an APK signing cert, which only has to be valid at install time (it is, to 2056), and
  left alone rather than re-keying a build already handed to the user. Old key burned and
  archived at `keystore-backup/burned-2026-11-22/`
  (`2410dac6…b1dbbc`, file `735a6fdb…`), *not* deleted: it is what proves every
  release before this one was ours, and Android has no revocation to lean on.
- **New invariant, and it earned its keep:** `apk-build/signing-identity.txt`
  holds the fingerprint of record (public information — a fingerprint, not a
  key), and `build.sh` compares the built APK against it and stops on a
  mismatch. That is what catches the failure mode this whole rotation is about:
  a burned key restored out of habit, or a fresh key invented on a new machine,
  both otherwise ship an APK that no existing install will take, and on the
  phone it looks like a bad download. `HS_ALLOW_OTHER_KEY=1` overrides; a
  deliberate rotation is the only honest use of it. (Correction: the restore hint
  in `build.sh` kept naming the *burned* key's file hash, `735a6fdb…`, until it
  was fixed to the LIVE key's `9e173033…`; the cert fingerprint in
  `signing-identity.txt` was right all along, so the guard itself never passed
  the wrong key.)
- **Two mistakes worth remembering, one of them mine.**
  (1) `grep … | head -1` inside a `$(…)` assignment, under `set -euo pipefail`,
  aborts the script with **no output at all** when grep matches nothing — the
  guard was silently killing builds before it printed a word. Now `sed -n … ||
  true`, and the test asserts the shape. (2) A date handed over in conversation
  was believed over the machine and over the user, and a `keytool`-generated key
  was scrapped for being 'future-dated' when the clock was correct all along.
  The fix for a genuinely wrong clock is not a back-dated certificate either —
  ask, or read the git log, which is the project's own timestamps. Still worth
  knowing: OpenSSL 3's default PKCS12 primitives are unreadable by JDK 11
  (`keytool` blames the password, wrongly); `-certpbe PBE-SHA1-3DES
  -keypbe PBE-SHA1-3DES -macalg sha1` round-trips, and that is the only reason
  the OpenSSL route is documented in `keystore-backup/README.txt`.
- **Migration is the cost, and it is the user's to pay:** existing installs
  cannot be updated in place. `MIGRATION-signing-key.md` is the walk-through —
  Settings → Data → Backup (lands in `Downloads/HordeStudio/`, survives the
  uninstall), uninstall, install, Restore, re-enter API keys. No API key can
  travel in that file by design, so the reinstall always costs a re-paste.
  `RELEASE-NOTES.md` carries the warning to the release page, and `release.yml`
  now reads its notes from that file when present instead of hardcoding "same
  signing key, your chats and characters survive" — a sentence that would have
  been false here, and the release page is the only place an existing install
  can be warned, since the app reads `apkCode` from `version.json` and nothing
  else.
- **Ship state:** manifest 1.42.0 / code 195. APK 523 754 B,
  sha256 `dd485247eb82bdbeb2f0073629fadf09c705e07868d0e1ebe31124491c54ca6b` —
  and v1.41.1 was also exactly 523 754 B with sha256 `fa5e52dc…`, which is the
  README's "identify APKs by sha256, never by size" invariant demonstrating
  itself. Channel built locally: `webRev ba277e7994f1`, `web.zip` 398 852,
  25 files (+4 static), `docs/HordeStudio-latest.apk` byte-identical to the
  release APK. Suite **121 files, 0 failing, 3 530 counted checks**;
  `keystore-hygiene` 36 checks; `version-consistency` 17/0 (it is what caught my
  stale README headline).
- **Shipped** as `6f7e5cc` after the migration was carried out once by hand, on the
  author's own phone: backup → uninstall → install 1.42.0 → restore → API key,
  reported as working. That gate is why the push waited: a rotated build on the
  channel asks *every* existing install to reinstall. CI: `build`, `deploy`,
  `release`, `report-build-status` all success; release `v1.42.0` created on
  `main` with both assets at 523 754 B, carrying `RELEASE-NOTES.md` as its body
  (verified: it opens with "Read the first line before you install this one" and no
  longer contains the old "same signing key, your chats and characters survive"
  promise). Channel: `apk 1.42.0 / code 195 / webRev ba277e7994f1 / 25 files`;
  `docs/HordeStudio-latest.apk` on Pages is `dd485247eb82bdbe…`, signer
  `a1b0e423…`. Tag `v1.42.0` → `6f7e5cc`, 181 tags.
- **Rollback no longer lives on the release page.** The prune step removed the
  v1.41.1 assets, as designed — the old-signed APK is still reachable, forever, at
  `raw.githubusercontent.com/<repo>/v1.41.1/docs/HordeStudio-latest.apk`
  (`fa5e52dcb6af884e…`), because tag trees are not pruned. `MIGRATION-signing-key.md`
  now points there instead of at the channel, which has moved on.
- **Still unverified, and unverifiable from here:** nothing beyond what one phone
  reported. Specifically unconfirmed — whether the *next* release installs over
  this one without a reinstall. That is the real proof the rotation landed on the
  device, and it will show itself the day v1.42.1 or v1.43.0 ships: an in-place
  update that succeeds means the phone now trusts `a1b0e423…`. If it ever refuses,
  the rotation did not take, and the identity guard plus this entry are where to
  start looking.

## maintenance, 2026-09-10 — the signing key leaves the repo (no version bump, nothing shipped)

> Superseded by the v1.42.0 entry above: the rotation this entry left open as "the
> only closure" is done there, with the migration cost and the fingerprint record.
> It is kept because it explains why the old key must be treated as public forever.

`apk-build/horde-studio.keystore` was committed from `c2a89f9` (1.4.7) through
`v1.41.1`, and the repo is public, so the app's signing identity — and the
password for it, spelled out in `build.sh` — was downloadable by anyone. A clone
needed no fork and no permission. That is not a data leak: a signature seals
nothing, and the key cannot open anyone's chats. It is an *identity* leak: the
signature is the only thing that makes an APK acceptable as an update over an
existing install, so whoever holds the file can publish one that every phone
installs without complaint.

- Untracked it (`git rm --cached`) and ignored `apk-build/*.keystore`,
  `*.jks` and `/keystore-backup/`. CI never builds the APK — `release.yml`
  republishes `docs/HordeStudio-latest.apk` — so nothing in the pipeline broke.
- `build.sh` no longer generates a key when one is missing. Silently inventing a
  new identity was the real trap: it produces a build that every existing install
  rejects with an error that reads like a corrupt download. It now exits 1 with
  the restore command; `HS_ROTATE_KEY=1` is the deliberate way to start a new
  identity, which is a decision with a cost (see the last bullet).
- The key's only copies are the working file and `keystore-backup/` — raw file,
  base64 text, and a README with fingerprints, restore steps and what losing it
  means. Both copies verified byte-identical (`735a6fdb…`), and the working key
  was verified to sign a rebuild with certificate `3bf8897895de…`, the same
  signer as the shipped `v1.41.1`.
- `tests/keystore-hygiene-test.js` (22 checks here; a couple are conditional, so a
  machine missing the working key or the backup runs fewer) guards all of it,
  including the README sentences that used to promise the opposite. Verified non-vacuous by
  force-adding a keystore in a scratch repo: the tracked-file checks fail.
- Not fixed, on purpose: the key stays reachable in history and by commit sha
  from `main`'s past, so treat it as public forever. Untracking protects the next
  clone, not the last four years. Rotation is the only closure, and it protects
  *new* installs — every existing install keeps trusting the old, public key
  until that user reinstalls, so it is a phased decision, not a fix. A key
  rotation would need: a new `applicationId` or an uninstall-and-restore for
  everyone (Settings → Data → Backup first; that export carries chats,
  characters, worlds and settings but never API keys, by design).

## v1.41.1 — the editor may not lose what you typed, or answer a question nobody asked (2026-09-10)

The follow-up review of v1.41.0 accepted the four fixes and found three edge cases
in the two-field persona editor that shipped with them. All three reproduced against
the released bundle, all three are fixed here, and two of them were destroying
text:

- **Switching between *one box* and *the card's two fields* no longer discards
  typing.** It used to: the box's new sentence never reached the halves, and
  switching back overwrote the box with them, so the save exported the stale text.
  If the two representations disagree at the moment you switch, the text you were
  looking at wins — kept as the description, with the card's `personality` set
  aside — and a note beside the boxes says so and offers
  **Use the card's two fields instead**, which puts both halves back while the sheet
  is open. Typing in either one keeps showing up in the other, so the box never
  displays something other than what will be saved.
- **Saving an unrelated field no longer collapses the split persona.** Every save
  made while the one box was showing wrote `description = persona,
  personality = ''`, edited or not — so fixing a greeting undid the card's two
  fields, and reopening them showed a description holding both halves. An
  unchanged save now changes nothing: when the box says what the halves already
  say, the halves go back as they were. The documented merge still happens on a
  real edit of the merged text, and only then.
- **A description that repeats the scenario is left alone.** The split export ran
  the scenario fold over the description before comparing it with the card, so a
  card whose `description` is verbatim its `scenario` exported an empty
  description for merely opening the two-field editor. The fold is a rule about the
  *merged* shape (one string reciting the scenario puts it in the sheet twice) and
  it stays exactly there, at the same narrowness; nothing is copy-edited out of a
  field you never typed in.
- Also: a control label is now looked up by its own id instead of climbing
  `parentNode` from the switch — found by the new tests, not by eye.

### Verification

`tests/editor-smoke-test.js` 33 → **48 checks**, and it is no longer only a render
check: the harness keeps one node per selector, seeds every field from the markup the
view wrote, and fires the shipped handlers — flip the switch, read the textareas,
click *Save character*, and assert on the object handed to `App.saveCharacter`. That
is how A and B are pinned (one box → two fields → one box, halves edited → box →
halves, the undo button, an unrelated save in both modes, the deliberate merge, and
cancel persisting nothing). No browser or device is involved: Playwright is not
installed in this workspace, so two existing browser tests still skip and no
UI claim is made beyond the simulated DOM.
`tests/card-persona-changes-test.js` 42 → **54 checks**: finding C at the boundary
the fold is really defined at, in split and merged modes, with and without a source
copy behind the character. Two of my own v1.41.0 expectations there were wrong about
that boundary and are restated, not deleted.

Full suite: **120 files, 0 failures** — 3 294 counted passing checks, no file
reporting a failed one. `tests/generic-check.js` clean,
`tests/version-consistency-test.js` 17/0.

`CARDS.md` gains [the persona editor](CARDS.md#the-persona-editor-two-boxes-or-one):
one table of what each action saves, and the two things the mode never does.

Shipped as v1.41.1 / APK code 194.

## v1.41.0 — a card may ask, a person decides, and a change back is still a change (2026-09-10)

The review of v1.40.0 came back with three defects and one request that had stayed
open. All three reproduced on the release source with invented cards, so all three
were fixed, and the fourth is shipped too. One rule covers the lot: **keep whatever
a card says, apply only what a person agreed to, and say out loud every limit the
app has.** `CARDS.md` is the reference again, and it no longer promises
losslessness without conditions.

- **A card's `system_prompt_source` is a request, not a grant.** Importing a card
  that asked for its own prompt used to set the mode the prompt builder reads, so
  the card took over the conversation and quietly replaced whatever the player had
  chosen. The ask is now kept as its own field (`systemPromptAsked`), shown on the
  character next to the three mode buttons, named in the import notes, and exported
  back out — and applied by nobody. A person applies it: per character, or once for
  their whole library through **Settings → System prompt → "Cards may choose their
  prompt"**, which is the setting that prompt builder always looked for but never
  had. Off by default; a card that never asked is untouched by it either way; a
  choice on a character outranks it. A card imported by v1.40.0 keeps the mode its
  card set — nothing is changed under anyone — and the way out is the button that
  did not exist then.
- **Clearing a field is an edit.** An export wrote a `horde_studio` key only when it
  differed from this app's default, so a cleared Horde instruction, a placement put
  back on the sheet, compat switched off or a window reset to 0 wrote nothing, and
  the preserved copy restored the deleted text at the next import. The rule is now:
  write the character's value when it is not what the card said at import, write
  nothing when it is — which keeps an untouched card byte-for-byte the author's
  (unrecognised values and all) while a change *back* to a default lands as an
  explicit `"lore_compat": false`, `"lore_scan_turns": 0`, `"agency": ""`.
  Characters saved by v1.40.0 get the same rule by reading the ask off their
  preserved copy.
- **The preserved copy's shape limits are raised, and reported instead of quiet.**
  Nothing deeper than 12 levels and no array longer than 64 was kept, with no word
  about either. The bound is 200 levels and 60 000 values now — there to stop a
  malformed file exhausting the stack, not to trim real cards — arrays are copied
  whole, and whatever cannot be kept is named at import (`custom.lore.under —
  nested past 200 levels`) and counted again at export. The character always keeps
  its full text; it is the *copy* that is short, and the original file that should
  be kept. What is reported is kept readable: a path a thousand segments deep is
  named `data.custom.lore.under ×200 — nested past 200 levels`, because a note
  nobody can read says nothing.
- **`description` and `personality` are separately editable.** The character sheet
  has two modes now: the one Persona box it has always had, and *the card's two
  fields*, where editing the description leaves the personality exactly as the
  author wrote it and the other way round. `{{description}}` and `{{personality}}`
  mean their own fields in that mode. Editing as one box still merges the two and
  empties `personality` — one string cannot be split back in two — and the editor
  says so on the screen where the choice is made, not only in a markdown file.
- The Prompt-inspector-facing copy and the settings hint describe what the code
  does, including the one case where the reviewer's summary of the preference and
  the implementation disagreed: the preference is live, so switching it on reaches
  the cards that asked and switching it off lets go again.

### Verification

New `tests/card-persona-changes-test.js` — 42 checks on the three defects and the
split persona, invented cards only. `tests/card-placement-lore-test.js` grew from
109 to 114 with the consent gate (V2 and V3 paths, the grant, the refusal, the
preference, the import notes), and two of its assertions were **restated rather
than worked around**: the round trip that expected an imported card's four choices
to come back live now expects the prompt request to come back *unapplied*, and the
"capped field is what the card says" assertion now expects the author's whole text,
since a value this app shortened is not an edit the player made.
`tests/cardimages-test.js` had two source-window contracts widened to real function
boundaries, which is what they meant.

Full suite: **120 files, 0 failures** — 3 267 counted passing checks, no file
reporting a failed one (2 browser tests skip without Playwright, and a few files
summarise in prose rather than a number). `tests/generic-check.js` clean — no card text or player names
in the repo. The ad-hoc editor harness is now a permanent one, `tests/editor-smoke-test.js`
(33 checks: the v1.40.0 controls plus the two-field persona, the ask shown but not
granted, and the settings switch), and it fails the run if `Views.editor` throws —
checked by breaking views.js in a copy and watching it exit 1.
`tests/version-consistency-test.js` 17/0.

Shipped as v1.41.0 / APK code 193. `CARDS.md` carries the field-by-field tables, the
new [who decides what](CARDS.md#who-decides-what) section, and the limits; the
implementation account of each fix is
[IMPL-card-improvements.md §9](IMPL-card-improvements.md).

## v1.40.0 — what a card asks for, and what this app answers (2026-09-10)

Six changes, all of them about the border between a card and this app. The rule
throughout: **preserve everything, apply what is documented, and say out loud
what is not applied.** `CARDS.md` is the reference for every field, placement,
matching rule, limit and default below.

- **Opening a card no longer damages it.** The card's own JSON is kept beside the
  character (up to 2 MB of it) and export overlays the player's edits onto it,
  deciding "unedited" by re-running the import's own derivation and comparing
  values *and types*. So `talkativeness: "0.9"` leaves as a string, `description`
  and `personality` stay two fields until the persona box is edited, unknown
  client extensions ride along untouched, and lorebook entry properties follow
  their entry through reorder, delete, add, duplicate ids and missing ids.
  Pictures the app has no place for are named by the export toast instead of
  vanishing quietly. (`tests/card-roundtrip-test.js`, 105 checks.)
- **`post_history_instructions` is placed by choice, and never twice.** The
  character's *Always-remember note* now has three positions — end of the
  character sheet (what this app has always done, and still the default), after
  the history, or not sent. The chat format puts it in the trailing system turn
  *before* the app's own continuation instruction, so a card cannot outvote the
  line that has to survive a reroll; the text-completion format appends it after
  `Chat history:`. No invented player message, and the Prompt inspector shows the
  request as sent.
- **The card's `system_prompt` is imported, shown, and applied on request.** Three
  modes per character: your prompt, the card's, or both. The V2 spec asks apps to
  *default* to replacing the global prompt with the card's; this app deliberately
  does not, because its global prompt carries the rules the mobile build runs on —
  the divergence is written down in `CARDS.md` rather than claimed as compliance.
  `{{original}}` keeps meaning the app's own prompt in every mode, resolving to
  nothing in *both* so the same paragraph is never inserted twice, and an empty
  field still falls back to the global prompt, as the spec's exception says.
- **The lorebook matcher reads the fields, not just the keys.** `case_sensitive`
  matches the casing the key was written with (word edges and the plural allowance
  intact); `selective` + `secondary_keys` follow V2's own comment — a key from
  both lists, and `secondary_keys` ignored when `selective` is not `true`.
  `selectiveLogic` is SillyTavern's and is in neither spec, so it is preserved,
  reported on the entry and on the import, and *not* honoured: the documented
  boolean rule decides. `insertion_order`, `position`, `priority` and the book's
  `token_budget` are applied only by the new per-character *Follow the card's lore
  order* switch, and even then they change where an admitted entry sits and what a
  tight budget discards — never who was admitted, which stays relevance-ranked.
  The keyword window is now overridable per character, 1 to 24 turns against the
  measured default of 6, and a card's own `scan_depth` (in messages) may only
  shorten it.
- **Silent text becomes a named warning.** A card that asks for a macro this app
  does not implement now says so at import, with the macro's name, the field that
  carries it, and the list of what does resolve — asked of the resolver itself, so
  the note cannot fall behind the code. Example dialogue additionally recognises a
  speaker label that is bulleted or wrapped in emphasis (`- {{char}}:`,
  `**{{char}}:**`), and an unrecognised line still joins the turn above it: no
  line is discarded on the way in.
- **Six instructions a card may leave for this app.** `extensions.horde_studio`
  carries *player agency*, *narration and style*, *canon boundaries*, *story
  progression*, *stage controls* and *essential information*. All optional, all
  off: a card that sets nothing gets nothing added to its prompt. Each one that is
  set becomes a labelled line at the end of the character sheet, macros expanded,
  cut at 600 characters where it enters the prompt and marked when it is cut —
  while the character and the card keep the whole text (up to the 4000-character
  carry bound, which the import names when it bites). They round-trip: another
  client sees them as this app's own extension keys and can leave them alone.
  `extensions.horde_studio.essential` on a lorebook entry is this app's way of
  saying what a tight budget must keep.

The per-entry lorebook editor gained switches for everything the matcher now reads
(always-on, essential, case-sensitive, second keys, placement, order), so a card
can be fixed here instead of only elsewhere. The Lore screen reports the window and
mode it checked with, and counts what the ceilings cost — including the case an
author most needs to hear about, where an entry marked essential still did not fit.

`tests/card-placement-lore-test.js` (109 checks) pins items 2 to 6 on invented
cards; the whole suite is 118 files, 0 failing, with `tools/generic-check.js`
clean. Four existing tests were restated rather than loosened: the tail-order
assertions that pinned two adjacent literals in `api.js`, the two import notes that
used to call `selective`/`secondary_keys`/`position` unused, and the round-trip
check that used "no `position` on the entry" as a proxy for "no foreign fields" —
now that those fields are modelled, the real invariant (nothing from a neighbour,
`comment` included) is asserted directly.

## v1.39.112 — what the importer tells you (2026-11-20)

Five fixes from a user report about importing cards. Each one is a
*warning* problem, not a correctness problem: the app was doing the right
thing with what it understood and saying nothing about what it did not.

- **Bulk import keeps its notes.** `importMany` ran each card through
  `prepareImportedCharacter`, which computed loss notes and threw them away
  — the single-import path showed them, the batch path did not, so importing
  twenty cards hid every warning those cards had generated. The toast now
  counts the cards that carry notes ("2 of 3 cards carry import notes —
  open each character to read them"), and each character's menu grows an
  "Import notes (N)" row that shows them whenever you want to reread them.
  A clean batch keeps the plain "Imported N characters" toast.
- **Discarded lorebook fields are named.** `bookFromCard` keeps only
  `id/keys/content/enabled/constant/stage` — the engine genuinely has no use
  for more — but the import note only mentioned `secondary_keys`, `selective`
  and `insertion_order`. Everything else (`position`, `priority`,
  `scan_depth`, `use_regex`, `comment`) vanished silently. The importer now
  scans every entry's fields, subtracts what it keeps and what it already
  named, and lists whatever is left with counts.
- **The asterisk register is named at import.** A card whose example lines
  are written in the *action-register* style teaches that style; nothing in
  the prompt asks for it, but the pattern is a strong prior. When at least
  15% of a card's opening lines (`first_mes` + `alternate_greetings` +
  `mes_example`) contain a `*...*` pair, the import note says so, counts it
  ("This card writes action in asterisks on 8 of 10 opening lines"), and says
  where to fix it: strip the `*` pairs in the card editor.
- **`{{original}}` resolves.** It is SillyTavern's name for the user's own
  global system prompt. Our `macros()` chain had no rule for it, so a card
  carrying `{{original}}` reached the model as a literal string — and because
  no prompt ever *did* carry it, every card author who used it got the braces.
  `{{original}}` now substitutes the global `systemPrompt` at prompt-build
  time. It is read from the settings, not frozen into the card, which is the
  same contract SillyTavern uses.
- **The style lock announces itself.** When the recent window is
  asterisk-heavy (20+ in total, or one reply with 12+), `styleLock` appends a
  "FORMAT FOR THIS REPLY: write plain prose and quoted dialogue, with no
  asterisks anywhere" line after the transcript. That has been firing
  silently since v1.39.108 — a user watching the tell happen had no way to
  know the app had already corrected it. It now toasts once per chat, only
  when the lock actually fires, with the count from the same window it
  measured ("Style lock: recent replies carried 60 asterisks, so this reply
  was asked for in plain prose."). The flag lives on the session
  (`styleLockNotified`), not in memory, so a reload does not re-announce.
  The wording says what the app did and does not blame the card: in the
  reported case the card's greeting, examples and description carried zero
  asterisks between them, so the habit the lock is correcting is the model's,
  not the author's.

Test coverage is `tests/import-warnings-test.js` (33 checks), written on the
same rule as the rest of the suite: invented cards only, nothing real.

## v1.39.111 — who is speaking, and what counts as recent (2026-11-18)

Four general fixes, in the order they matter. None is card-specific; all four
reproduce on invented cards.

- **An example keeps its own speaker.** Every card that writes a multi-speaker
  example uses inline labels — it is the only way to write one — and the block
  prefixed each assistant line with the card's own name while leaving the label
  in place, so a narrator card reached the model as `The Narrator: Mara: "..."`.
  It reads correctly in every other viewer, which is why the author never sees
  it. An assistant example now keeps the speaker the card names for it, and a
  bare line is still attributed to the card.
- **The transcript path had the same fault.** Assistant history was labelled
  only when the detected cast had two names, so before the cast existed a reply
  carrying its own label came out double-labelled too. A line that already names
  a speaker is now left alone; a single-voice card's turns stay bare.
- **The scene address stands.** "Speaking to" was a one-shot, cleared the moment
  it was read — so nothing carried who was being spoken to from one turn to the
  next, and a reply could re-stage a room the player had already left. It now
  holds until the player changes it, `lastSpeaker` rides beside it, and both are
  cleared by the events that remove someone from the cast. A picker no longer
  promises a reset that no longer happens.
- **One window per request, counted in turns.** `buildChat` opened three
  windows on one history: the lore scan over 20 messages, the transcript trimmed
  to 8 by budget, and the style lock over those 8. The lore selector was
  choosing which facts to inject from story the request had already dropped, and
  the style lock was sizing a habit from however much history happened to fit.
  `requestWindow()` answers "what is recent" once; all three read it.
- **…and it is counted in turns.** Messages-per-turn drifts as a chat runs, so a
  constant in messages covered 19 player turns early in the reported chat and 4
  at the end of the same chat. `LORE_SCAN_TURNS = 6` says what the number was
  always trying to say, and is stable across card shapes.
- **A consequence worth naming:** sizing the style lock by reply length meant an
  identical habit went unnoticed on long-reply cards. Long replies hit the
  trim's floor of four messages, the star count fell with the message count, and
  the lock went quiet — on exactly the cards the lock exists for. Pinned now at
  reply lengths from 407 to 21,400 characters.
- The stale "four messages" comment is gone; its reasoning is in the code.
- `tests/labels-and-window-test.js` is new — 38 checks over labelling, label
  detection, the standing address, window coherence, the style-lock regression
  and turn accounting.

## v1.39.110 — a dark entry says why it is dark (2026-11-17)

Reported as a general finding: a stage-gated entry is invisible in every chat
whose stage is blank, and blank is the default. An author who stages a book and
tests it in an ordinary chat concludes the lorebook is broken. The engine was
excluding those entries correctly — it just never said so.

- **The Lore screen now reports staging.** "3 entries are hidden because this
  chat has no stage set", with what to do about it: set a stage on this
  conversation, or clear the stage on those entries so they are available
  everywhere.
- **Blank and wrong are different, and are now worded differently.** A chat
  with no stage gets *"needs stage \"act two\" - this chat has no stage set, so it
  is dark"*; a chat in the wrong act gets *"wrong stage (entry needs \"act one\",
  chat is \"act two\")"*. The first is a setup problem, the second is expected.
- **The diagnostic counts them**: `stageSkipped`, `stageBlank` and
  `stageDarkWithoutStage`, so the distinction is visible to anything that reads
  it, not only in the sentence.
- **Found while investigating: the Lore screen had its own copies of the
  ceilings.** v1.39.109 moved the prompt to 10 entries / 5000 bytes and left
  `6, 1536` hardcoded here, so the screen reported entries "over the byte
  budget" that the request was in fact sending — 4 of 28 on a real card while
  the prompt carried 10. It reads `API.LORE_LIMIT` / `API.LORE_BUDGET` now, and
  a test fails if the two ever diverge again.
- `tests/lore-stage-test.js` is new — 27 checks over blank, matching and
  differing stages, the no-staging case, the screen's wording, and screen-versus
  -prompt agreement.

## v1.39.109 — a lorebook that answers the scene (2026-11-17)

Reported from a 66-turn chat whose lorebook had stopped being useful. Three
defects in how entries are chosen, measured on the real card:

- **Nothing configured the answer.** On a given turn the model received the
  scope rule, a Hagrid scene from the Hogwarts Express and the Sorting
  ceremony — both from sixty turns earlier — while the character the current
  scene was about was dropped for budget. The book was being sampled, not read.
- **The scan read the entire history.** `loreSample` joined every message, so
  by turn 66 every proper noun ever mentioned still matched: 28 of 28 entries
  fired and the budget was spent on whichever the book listed first. It now
  reads a bounded window of 20 messages.
- **There was no relevance ordering at all.** Entries were taken in book order,
  and cards list chapters before characters. Selection now ranks by how
  *recently* the key was seen — an entry mentioned in the message being
  answered outranks one mentioned forty turns ago — then by how many of its
  keys matched, then by specificity, then by cost. Constant entries still lead.
- **The ceiling was too small to hold the answer.** 6 entries / 1536 bytes; on
  the reported card four chapter summaries consumed 1,533 of it. Now 10 entries
  / 5000 characters, still well inside the usual share of context.
- On the reported chat the result is ten entries, 3,634 characters, the
  character entry present and the stale chapters gone — at every window size
  tested from 4 to 40 messages.
- The diagnostic reports the decision the prompt actually makes, including each
  entry's rank, so the Lore screen no longer describes a selection nobody used.
- `tests/lore-selection-test.js` is new — 36 checks over windowing, recency
  scoring, constant precedence, stage gating, the ceilings, and the diagnostic
  agreeing with the prompt. The C2 guarantee from v1.39.74 is preserved and
  re-pinned: something mentioned earlier in the window still fires.

## v1.39.108 — stop the asterisks being written (2026-11-17)

Reported: asterisks get denser the longer a chat runs until replies are
unreadable — in one export, 55 of 94 replies carried more asterisks than words,
and the chats were being deleted rather than finished. The previously offered
answer hid them; this removes the request and resists the amplification.

- **The default system prompt asked for them.** "Use asterisk italics
  (\*like this\*) for thoughts and actions" is read by the model as its own
  house style, so a narrator began marking its prose. That line is gone; the
  default now asks for plain prose with no markers and dialogue in quotes.
- **Installs holding the old default are upgraded.** The migration now compares
  against both previous defaults. A prompt the user has edited by even one
  character is never touched — that is their text, not ours.
- **A style lock after the transcript.** A plain-prose instruction now rides in
  the tail turn, after the card, the examples and the history. This is the only
  position that survives a long chat: 6,000 characters of starred replies teach
  the habit far better than a system message read before them can forbid it.
- **It only fires when the habit is really there.** A greeting that italicises
  one line, or a handful of italic beats, gets no instruction at all — nothing
  changes for a chat that was never afflicted. The trigger is a reply carrying
  a dozen or more, or twenty across the window.
- **Both request paths carry it**, chat-format and prompt-format, so the fix
  does not hold on one provider and fail on another.
- `tests/style-lock-test.js` is new — 36 checks over the default text, the
  migration's exact-match rule, the trigger threshold in both directions, and
  the lock's position as the last thing read. Three suites that pinned the old
  behaviour were updated to the new one rather than deleted.

## v1.39.107 — the summary fix stops eating ordinary prose (2026-11-17)

v1.39.106 detected a wrecked memory answer by looking for the word `summary:`
anywhere in it. That was too broad, and it rejected prose that had always been
stored correctly:

- `Here is a summary: the mill burned and the yard went quiet.`
- `She read the line that began "summary:" and stopped reading.`

Both reverted to stored memories now. The evidence of wreckage is a brace, a
bracket or a fence — never the word. The quoted key is taken before an
unquoted one, so a preamble containing "the summary:" no longer captures
nothing.

Verified by diffing the parser against v1.39.105 across thirteen shapes: the
only three that change are the three that were broken (a bare cut fragment,
a prefixed cut fragment, a fenced cut fragment). Complete JSON, `changed`
lists, plain prose, over-long prose, refusals, stubs and empty replies are
byte-identical. `tests/summary-cut-test.js` is 49 checks and now pins the
prose cases too.

- Found by testing rather than by report: the first version of 1.39.106 broke
  two shapes while fixing three.

## v1.39.106 — a summary that was JSON wreckage is recovered (2026-11-17)

Reported from a real 66-turn chat whose exported memory read
`{"summary":"…who m` — the raw JSON wrapper, cut mid-word, standing in for the
whole past of the chat.

- **The unfinished-JSON guard only looked at the first character.** A model
  that opens with a line of its own — "Here is the summary:" — and is then cut
  off by the token ceiling produces `Here is the summary: {"summary":"…` with
  no closing brace. Because the answer did not *start* with a brace, the guard
  never fired, and the byte-cut prose branch stored the wrapper as the summary.
  Every later prompt then began with `Story so far: {"summary":"…`. Such an
  answer is now recognised by the summary key wherever it appears, and the
  sentence is recovered from the fragment (`API.proseOnly`).
- **A rejected JSON answer used to lose the summary it did contain.** The same
  fragment, with no preamble, was refused outright — the memory pass wrote
  nothing at all, which reads as "the chat simply stopped remembering". It is
  recovered now.
- **A recovered fragment is always marked.** If the JSON never closed, the text
  recovered from it is the end of a sentence the model did not finish, so it
  ends in an ellipsis the model can see — even when it is short enough not to
  be clipped. A complete answer is not marked.
- Prose that never mentions a summary key, a JSON stub, and the too-short floor
  all behave exactly as before; only the wrecked answers change.
- `tests/summary-cut-test.js` grows to 43 checks: bare, prefixed, newline-less
  and fenced preambles all recover the sentence and never store the wrapper;
  mid-sentence recoveries are marked; prose and stubs are untouched.

## v1.39.105 — an empty ledger keeps quiet, a cut summary says so (2026-11-17)

Two more reports, both app bugs rather than card bugs. Both held up; one was
worse than reported.

- **An empty continuity ledger used to say a great deal.** With the switch on
  and nothing approved, the prompt carried ~1,500 characters of protocol that
  stated nothing — and `Stage: (not set)`, `Location: (not set)`, `Time: (not
  set)` invited the model to write the placeholder into the story as though it
  were a place. **Worse, a partly-filled ledger could freeze the scene:** the
  cast rule — "only characters listed as present may speak or act" — was
  printed even when no cast was listed, so a chat whose ledger had a location
  and nothing else was told that nobody present could act. Nothing approved now
  means nothing said (`API.continuityHasState`), the switch stays on so it
  starts appearing the moment there is something to say, unapproved fields are
  omitted rather than filled with "(not set)", and the cast rule only appears
  when there is a cast to obey. A ledger with no cast is told to keep the cast
  it already has instead of being forbidden one.
- **A truncated summary stopped mid-sentence with no sign it was cut.** When a
  memory pass answers in prose instead of JSON, the answer was cut at 800
  characters — straight through a word if that is where 800 landed — and stored
  as the summary, which then went back into the next prompt as remembered fact.
  The next prompt read a sentence that simply stops; nothing told it there was
  more. The cut now lands on the last real sentence end inside the budget and
  marks itself with an ellipsis the model can see, falls back to a word boundary
  (never mid-word) when a single sentence is longer than the whole budget, and
  never touches a JSON summary. Abbreviations, closing quotes and parenthetical
  endings are handled.
- **Still standing: the protocol is a fixed cost.** A ledger holding one fact
  still pays ~960 characters of instructions to report it. That is the price of
  the proposal loop, it is charged once per turn, and it is only paid when
  continuity is on and the ledger holds something.
- `tests/continuity-test.js` grows to 47 checks (silence when blank, no
  placeholder state, no cast rule without a cast, the player-protection line
  survives, one protocol per prompt, cost grows only with approved facts).
  `tests/summary-cut-test.js` is new — 28 checks over sentence-boundary cuts,
  the word-boundary fallback, short answers left untouched, JSON summaries never
  truncated, and the marker being visible. Suite 112 files / 0 failing; generic
  gate clean.

## v1.39.104 — a chat remembers like a world does (2026-11-17)

Asked whether the memory work had reached chats or only worlds. Checked: **only
worlds.** All three changes — the NOW anchor, facts that keep a history, and the
instruction to roll before prose — had been built inside the world engine, and a
persona chat was still on the older model. Then, of the three, you picked: facts
with a history always, the NOW anchor only where continuity is switched on, and
no roll-before-prose because a chat has no dice. That is what this is.

- **A chat's facts had no life.** `session.facts` was an array of plain strings,
  thrown away and rewritten in full on every memory pass. A fact learned at
  message 20 and the fact that replaced it at message 200 arrived side by side
  with no date and no order — so when the two disagreed, nobody could tell which
  was true now. This is the identical bug the world side had before v1.39.100,
  and it is fixed the same way: each fact is now a record with an id, the message
  it became true at, and (once it stops being true) the message that ended it.
- **The same problem, the same cure.** Restating a load-bearing fact refreshes
  its date instead of adding a copy, so a promise from chapter one does not age
  out while the chat leans on it. A statement that replaces an older one retires
  the old record rather than deleting it — the history stays readable.
- **The summariser can now say what changed.** The chat memory pass wrote a new
  summary and a new fact list but had no way to report that a stored fact had
  become false. The world summariser has asked for `"changed"` since v1.39.100;
  the chat one never did, and that was half of why a chat's memory could argue
  with itself. It is asked now, and it is shown the list of what the chat
  currently holds true, not the raw array.
- **A model cannot delete a fact by implying it.** `"changed"` retires a fact
  only when it names one word for word — a vague "everything is different now"
  retires nothing, and only the player can truly delete. Same conservatism as
  the world side (`API.sameFact`).
- **The prompt carries only what is true now, newest first, each dated.** Retired
  facts are not sent; they are kept for the sheet and the export.
- **The memory sheet shows the history.** Current facts carry the message they
  were learned at; a retired one is dimmed and reads "no longer true since N".
  Editing keeps the record's id and date, adding one mints a new dated record,
  and delete is still a real delete — the player's, and nobody else's.
- **The NOW anchor, for chats with continuity on.** Where the chat stands is
  restated as the last thing the model reads before writing: stage, where and
  when, who is present, and the events still open. With continuity off, nothing
  is added — the request is unchanged, so a plain chat costs nothing.
- **Found while wiring it:** `App.chatHealth` counted the context as
  `session.facts.join('\n')`, which after this change would have measured
  `[object Object]` once per fact, and the transcript export wrote `- [object
  Object]` for every memory. Both read the wording now, and the export prints
  what a fact *was* under "No longer true", so a saved chat does not look as if
  it simply forgot.
- Existing chats and exports open unchanged: plain-string facts are read as
  current records, dated by the last memory write.
- `tests/chatfacthistory-test.js` is new — 70 checks over record identity,
  supersede-not-delete, the conservative `"changed"` path, prompt ordering,
  the continuity gate, migration of old chats, the ceilings retiring rather
  than deleting, and the two `[object Object]` bugs above. Suite 111 files /
  0 failing; generic gate clean.

## v1.39.103 — a drafted world is a playable one (2026-11-17)

Reported: "AI create a world" produces a social sandbox — `gameRules.modules`
gets quests, relationships and livingWorld and nothing else, no checks, no
dice, no `statBound` — then asks for 2-3 skills and 1-2 classes and stops.
Verified against the shipped prompt and the engine: **accurate on every point**,
and the consequences were real.

- **The drafted world had no dice.** With no `checks`, the prompt never offers
  the check grammar and the two-phase turn is skipped, so a referee could never
  call for a roll. It now asks for 2-4 checks with a DC, the stat each rides
  on, and a consequence **in both directions** — plus `dice` and a `statBound`
  of 2-5, so a single turn cannot move a number by a hundred.
- **It asked for a training it could never test.** The drafter spent a whole
  request on 2-3 skills and 1-2 classes while offering no check that could use
  one. Skills are now something the world can actually call on.
- **No vital stat.** `health` was never asked for, so there was no floor and no
  downed state; it is now offered, conditional, with the stat named in
  `vitalStatId`.
- **Two of the three modules it asked for are read by nothing.**
  `relationships` and `livingWorld` are consumed nowhere in the engine — the
  social web comes from the people draft's own `relationships` array, and the
  world moving on its own comes from `worldAgent`. Asking for them was asking
  the model to fill in keys that do nothing. The shape now declares only
  modules the code reads.
- **Found next door:** the referee draft asked for `kernel.sceneLocationLimit`
  — which the engine reads, but only to reorder the location list — while the
  pacing that actually makes the world breathe is `worldAgent.intervalTurns`,
  which was never asked for. Drafted worlds never had an off-screen pulse. It
  is asked for now (8-20 turns).
- **And `HW.assemble` was dropping keys on the floor:** a draft's `worldAgent`
  and its `items` registry were thrown away during the join, so an item-registry
  world silently lost the check on its owns item tags. Both are carried now.
- `tests/aicreate-test.js` grows 20 checks that play a *drafted* world rather
  than reading the prompt: it has a vital floor, offers the check grammar,
  rolls a check and pays both consequences, refuses an over-bound change, and
  teaches a skill. Suite 110 files / 0 failing; generic gate clean.

## v1.39.102 — the continuity scene fields, verified (2026-11-17)

Reported: `parseContinuityUpdate` accepts stage/location/time changes but
`normalizeContinuity` drops them. Investigated against the shipped code, with
the round trip run end to end — **the report does not reproduce**, but the
investigation found a real inconsistency in the same place.

- **What was checked:** a model proposal setting stage, location and time is
  parsed in full; `applyContinuityProposal` writes all three onto the ledger;
  saving that ledger through `normalizeContinuity` keeps all three; and the
  next prompt says `Stage: Act Two / Location: The Cellar / Time: Night`. A
  stage change also flips stage-gated lore as it should. Refusals — unknown
  field, empty value — are deliberate: the ledger is not blanked by a bad
  proposal.
- **Not reproduced:** `normalizeContinuity` reads all three fields from the
  ledger it is given. The guess in the report — that the fields "come from
  somewhere else" — does not hold: nothing else supplies them.
- **What was wrong anyway:** a scene change was clipped to 160 characters on
  the way through the parser, but the ledger stores stage and time at 120. A
  long stage or time was therefore shown to the reviewer in full and silently
  cut on save — the approved change and the saved change were not the same
  string. Each field is now clipped to its own ceiling, so what the reviewer
  approves is exactly what is stored.
- `tests/continuity-test.js` grows 10 checks over the whole scene round trip,
  including the "unrelated proposal must not roll the scene back" case.
  Suite 110 files / 0 failing; generic gate clean.

## v1.39.101 — the die is rolled before the scene is written (2026-11-17)

The third and last change from `MEMORY-AND-STATE-RESEARCH.md`. The die was
never fake — it came from the run's own seeded generator — but the referee
requested the check inside the reply it was already writing, so it chose the
moment, and a model that has written the outcome keeps writing toward it.

- **A turn is two phases for a world that names checks.** First the referee is
  asked only what the player is attempting and which check settles it — no
  scene. The engine rolls that check then, before a word of prose exists.
  Second, the scene is written *from* the verdict, which the prompt states as
  fact: number, DC, modifiers, outcome, and what success or failure changed.
- **The result cancels the roll.** The settled check's effects are applied and
  its line logged before the prose arrives (so the die is on screen while you
  wait, as a roll bar beside the scene rather than inside it), and the second
  prompt is told it may not request that check again. The commit path refuses
  to resolve it a second time — one action, one roll.
- **A repair re-writes the scene, it does not re-roll the dice.** The rolls
  that settled this turn are still settled through the repair, and they ride
  the turn's receipt marked `preRolled`.
- **Nothing changes for a world that names no checks**: phase one is skipped
  entirely and the turn is exactly what it was. Phase one is also an aid, not
  a gate — if it fails, the turn is narrated without a pre-rolled check rather
  than costing the player their turn. Unknown check names it hallucinates are
  reported as rejections; it cannot invent a rule.
- The per-turn check marker is cleared at commit, so a run cannot accumulate
  one turn's rolls into the next.
- New `tests/preroll-test.js` (50 checks). Suite 110 files / 0 failing; generic
  gate clean.

## v1.39.100 — facts keep a history (2026-11-17)

The second of the three changes from `MEMORY-AND-STATE-RESEARCH.md`. The first
(the NOW anchor, v1.39.99) stopped the state going stale in the middle of a
prompt. This one stops the *memory* arguing with itself.

- **A fact is a record now, not a line of text.** `{id, text, from, to, by}` —
  the turn it was learned on, the turn it stopped being true, and the id of the
  fact that replaced it. The prompt is shown what is true **now**, newest first
  and dated; the run keeps everything else.
- **Superseded, never deleted.** A memory used to be replaced wholesale every
  pass, and when the list overflowed the oldest lines were dropped silently —
  exactly the ones a long run rests on. Now a change marks the old fact with
  the turn it ended and the id that replaced it, and the overflow *retires*
  rather than deletes. The sheet has a "No longer true" section, so the player
  can see that the old level or the finished task was replaced on a turn.
- **The model may report a change, but not decree one.** The world summariser
  is asked for a third field, `"changed"` — facts this transcript has made
  untrue. A stored fact is retired only when the report names it (an exact
  restatement, or three of its own subject words), so a vague "things changed"
  cannot empty the memory, and an unknown line is dropped rather than stored.
- **Restatement is detected in code, on the cautious side.** `sameFact()` finds
  the same subject with a different claim only when three subject words and
  three quarters of the shorter statement match; a near miss is deliberate — a
  miss leaves both facts on the record with dates, which the referee can read,
  while a false hit would retire something still true.
- **What is cited stays young.** A fact shown in the prompt is re-dated to the
  current turn, so a load-bearing fact never looks like the oldest thing in the
  memory when the ceiling has to choose.
- Old runs migrate on read: plain-string facts become dated records stamped
  with the last memory write. Nothing on disk has to be rewritten.
- New `tests/facthistory-test.js` (55 checks). Suite 109 files / 0 failing;
  generic gate clean.

## v1.39.99 — the state, said again where it is actually read (2026-11-17)

The research in `MEMORY-AND-STATE-RESEARCH.md` named one cause of late-game
fuzziness with a cheap fix, so this release takes it.

- **A NOW anchor on every world turn.** The briefing — time, stats, money,
  carrying, tasks — sits at the top of the system prompt. On a long run the
  transcript grows between it and the player's newest line, and the middle of a
  long context is where a model reads worst, so the numbers a run is honouring
  were the ones easiest to lose: the purse refills, a level slides back, an open
  task stops being mentioned. The same state is now restated in a few short
  lines immediately *before* the newest turn: where, when, who is present, the
  vital number and the purse, and at most three open tasks.
- **It is bookkeeping, not a second briefing.** No stat dump, no inventory, no
  lore, no memory, three tasks at most, and the same "never restate this" ban
  applies. Nothing new is invented and it costs no model call.
- **It rides the seam, not the middle.** For a chat provider it is a trailing
  system turn after the newest user line (where the reroll note already goes);
  for a prompt provider it is joined after the transcript and immediately before
  the cue to answer. A repaired turn gets it too, from the pre-turn state.
- Worlds are untouched: the block is built from the run, so nothing in an
  installed world file changes, and a world with no clock, no numbers and no
  open tasks simply gets no anchor.
- New `tests/nowbrief-test.js` (31 checks) pins the position, the contents, the
  terseness and the silence. Suite 108 files / 0 failing; generic gate clean.
- Research only, no card involved: the world in the test is invented here.

## v1.39.98 — the bundled sample world, and the last of it (2026-11-17)

The v1.39.97 sweep caught the docs, the comments and the tests. It missed the one
place a name could still ship: the sample world that every install can open.

- **The sample world now uses the same invented cast as the tests** — the
  investigator is Tessa Holt, and her id is `npc_investigator`, not a name. The
  fixture and the bundled copy are the same people again, so a test that reads a
  name from one and joins it in the other cannot drift apart.
- Nothing else changed: no prompt, no rule, no threshold. A world already
  installed on a phone is untouched — this only affects a fresh copy.
- Suite 106 files / 0 failing, generic gate clean.

## v1.39.97 — no card names left anywhere (2026-11-17)

Requested: go through the docs, the comments and the tests and remove any
mention of a specific card or character, keeping invented examples as examples.
Nothing in the app's behaviour changed in this release; the only shipped bytes
that differ are one code comment. It is a release because an APK is the only
way to hand over a build, and because a workspace that still names real cards
is the exact condition that lets a fix drift toward one card.

- **Docs.** The release notes, the policy and the setup guide were re-read and
  rewritten where they quoted a name. Prose that described a shape ("the
  character is labelled eight times and speaks throughout") was kept — that is
  the evidence a future fix needs; the names attached to it were not.
- **Comments.** Shipped comments now use invented speakers only. The generic
  gate scans comments as well as code, which is why this happened at all.
- **Tests and fixtures.** Every fixture name that came from a card was replaced
  with an invented one, then every touched test was run and its failures read.
  Two of them had been passing for the wrong reason: a blind rename had
  collapsed a two-speaker label test into one repeated name, and a world
  fixture referred to a character the fixture never declared, so the join was
  correctly refused. Both are fixed by giving the fixture a real second person
  rather than by loosening the assertion.
- **The gate.** The forbidden-word list is a second net, not the rule; it now
  covers the new fixture names so a future blind copy-paste is caught. It also
  stopped quoting a card title in its own explanation.
- No behaviour change: `detectCast`, the scene bar, the world companions, the
  reply rules and the 600-token cap are exactly as they were in v1.39.96.
  Full suite 106 files / 0 failing, and the generic gate is clean.

## v1.39.96 — v1.39.95 did not fix it; here is why (2026-11-17)

The report after v1.39.95 was the correct one: the bar was still there. The card
was then supplied, and it showed a shape the previous fix could not see.

- **The moods are quoted lines.** The card lists them under a "Dialogue
  Examples:" heading — `Warm: "Sweetheart, you're home…"`, `Upset: "I'm sorry…"`.
  Every rule that calls a quoted line speech was therefore correct to fire.
  What the previous version got wrong was where the new veto sat: after the
  evidence test, so nothing reachable. Both vetoes now run first.
- **The distinguishing facts are structural, and measured on this card:**
  a mood is *labelled once* and sits inside *a run of other labels*
  (`Humor:`, `Speech:`, `Greeting:`, `Warm:`, `Teasing:` …); the character is
  labelled eight times and speaks throughout; a second character recurs.
  Occurrence counts outside labels are useless here — "Warm" appears eleven
  times, all as an ordinary adjective ("Humor: Warm, dry, self-deprecating").
- Verified against the reported card: `detectCast` returns only the character
  herself, so a one-person card carries no cast and the strip hides. A
  three-person card still returns all three of its people. `CAST_REV` is 9.
- Tests: scenecast 63 → 69; the mood list is reproduced with invented words, and
  a real second speaker added to the same card is still found.
- The generic gate was extended: a card title made of ordinary English words no
  longer forbids those words — vocabulary the app itself uses cannot be a leak
  indicator. It also caught a card phrase in one of my own comments, which is
  now rewritten. Suite 106/0.

## v1.39.95 — a mood tracker is not a cast (2026-11-17)

Reported from a single-person card: the Scene bar listed the character plus
five of her own moods.

- **The cause is a counting accident, and the fix does not depend on it.** Blank
  lines between the labels used to break the old line-by-line act count, so each
  mood was seen once — which should already have been below the threshold. It is
  now measured on the whole card, and the threshold is no longer the only guard.
- **A label whose value reads as a state is vetoed.** The rule is about how the
  card *uses* the word, not what the word is: if a name appears only as a label
  and the sentence beside it describes somebody ("Warm: she likes company and
  always puts the kettle on"), it is a state, not a speaker. `Warm:` followed by
  a quoted line is still a speaker, because the card is using it as one. Nothing
  in that test is card vocabulary, so no card has to be named to make it work.
- **A one-person card can never carry a cast.** Whatever an old chat holds — a
  cast from a previous version of the card, or a scan that mistook a mood for a
  person — is dropped when the chat opens, and the bar hides itself. `CAST_REV`
  is 8, so stored chats re-detect.
- Tests: scenecast 48 → 63 — the reported shape, moods that are spoken lines
  (kept), a real recurring cast (untouched), and `initSceneCast` clearing a
  stored cast on a one-person card while leaving a real one alone.
  Suite 106/0, generic checks clean.

## v1.39.94 — a 503 says what it is, and offers a way out (2026-11-16)

Reported: a free route worked, then every request was 503 from 8 PM onward.

- **The diagnosis was already right, the advice was missing.** `providerError`
  returned the bare provider message for any 5xx. It now says: the provider
  behind this model is unavailable; on a `:free` route that means the shared
  pool is full and no availability is guaranteed; the app already retried twice;
  nothing was lost. A 429 and a 401 keep their own, different advice — this is
  the distinction that matters, because a 503 is not quota and not the key.
- **A failed send now offers `Later` / `Try again` / `Choose model`** instead of
  a toast that scrolls away. Only for provider outages; every other error keeps
  the toast it had.
- `providerError` is exported so the wording can be tested directly — the old
  path could only be reached through a real failing request.
- Tests: new `route-outage-test` (31) — 502/503/504 flagged, free versus paid
  wording, 429 and 401 unchanged, and the sheet's three actions. Suite 105 → 106
  files, 0 failing; generic checks clean.

## v1.39.93 — who is speaking, and memory that remembers what it described (2026-11-16)

Two reports from real use.

- **The card's own name is a speaker label on a cast card.** `cleanReply` cut a
  reply at the first line beginning with the character's name and stripped that
  name off the front — rules for a single-character card, where `Name:` means
  the model started a turn it should not have written. On a card with a cast it
  is how the story says who is talking, so whenever the loaded character spoke
  her name vanished. Those two rules now apply only when the scene cast has
  fewer than two names; the player's own name still ends the reply either way.
- **The bubble header follows the speaker.** It showed the card's name whoever
  had spoken, so another character's line sat under the card's name. On a cast
  card the resolved speaker is stored with the message and the bubble uses it.
- **Memory knows what it described.** Generating a memory now records a digest
  of the turns it covered (`memAnchorHash`, `memAnchorCount`). When the
  conversation continues — the next message the player sends — the digest is
  compared; if a covered reply was rerolled, edited or deleted, the memory is
  dropped with an explanation and rebuilt from the story that is actually
  there. Checking on send rather than at the reroll means a player who rerolls
  and then swipes back keeps their memory. Memory written by hand in the Memory
  sheet is marked and never auto-cleared.
- Tests: new `speaker-and-memory-test` (29) — her label kept at the start and
  mid-reply, the player's fake turn still cut, a one-character card unchanged,
  and the digest behaving for reroll, append, delete and empty. Suite 104 → 105
  files, 0 failing; generic checks clean (the gate caught a card name in one of
  my own comments — rewritten).

## v1.39.92 — a failed automatic run says so (2026-11-16)

Reported: memory had generated itself, by itself, on an earlier turn — so the
pipeline works, and the failure is intermittent rather than absolute. That fits
v1.39.91's diagnosis (a request that grows past the route's window as the chat
grows) and rules out a broken path.

What was wrong from the user's side is that an **automatic** attempt failed in
total silence: memory simply stopped advancing and nothing said so. It now
reports, once, and then stays quiet for five minutes per chat so a persistent
failure does not toast after every reply.

- session-defects 116 → 119. Suite 104/0, generic checks clean.

## v1.39.91 — the summariser sent the whole chat and got nothing back (2026-11-16)

Two regenerates, both "the model refused", with the sheet reporting an **empty**
reply. That combination pointed at the request, not the model.

- **The summariser ignored the history budget.** It sent `history.slice(-40)` —
  forty whole messages, however long. On turn 16 of a long chat that is a prompt
  larger than a free route's window, and a provider that cannot fit it answers
  with an empty completion. It now caps its transcript to the same
  `historyBudgetTokens` the chat uses, halving the message count until the text
  fits.
- **Three attempts, each cheaper than the last:** JSON → plain prose on the same
  transcript → a hard-capped 3 500-character slice of the newest turns with
  `reasoning: {enabled:false}` on OpenRouter (a reasoning route can spend the
  entire output budget thinking and return nothing visible).
- **The failure record now says what was asked:** message count, approximate
  tokens, the model, and its context window, alongside the raw reply — shown in
  the Memory sheet. Empty from an oversized request and empty from a model that
  simply said nothing were indistinguishable before.
- Tests: session-defects 102 → 116, driving the real `summarize()` against a fake
  transport: capped request, three attempts, shrinking sizes, reasoning disabled
  only on the third, and each attempt's outcome accepted where it should be.
  Suite 104/0, generic checks clean.

## v1.39.90 — the refusal test was eating honest summaries (2026-11-16)

The toast said "the model refused" twice running, on a chat where the model had
nothing to refuse. It was the guard, not the model.

- **`MEMORY_REFUSAL` matched anywhere in the text.** Its alternatives included
  bare fragments — `there is no`, `no (roleplay|content|conversation|history)`,
  `i can't` — so a real summary of a scene where nobody had agreed on the rent
  yet ("there is no agreement about it") was classified as a refusal and thrown
  away, and the prose retry was thrown away for the same reason. The pattern is
  now anchored to the start of the text and names refusal *openings* only.
- **Parsed JSON is authoritative.** A summary that came out of valid JSON is the
  field the model was asked for; it is only rejected if it IS a refusal, first
  words and all (under 240 characters).
- **A self-inflicted bug found while fixing it:** the first version of the new
  pattern was assembled from single-quoted strings, where `\s` and `\b` are
  not what they look like — the escapes became a literal `s` and a backspace
  character, so nothing matched. It is a regex literal now, and the tests pin
  both directions.
- **Both attempts are reported.** The reason now carries the retry's outcome,
  including "the retry failed" when the request itself throws, and the first
  attempt's text is kept even then. The Memory sheet shows what the model
  actually returned, in a read-only box, instead of only a sentence about it.
- Tests: session-defects 80 → 102 — honest summaries containing "there is no",
  "cannot", "no agreement" are kept, and seven refusal shapes are still caught.
  Suite 104/0, generic checks clean.

## v1.39.89 — memory that fails says why, and salvages what it can (2026-11-16)

The v1.39.86 guard did its job — it refused to store junk — but it was catching
more than refusals, and it said nothing about which case it was.

- **A truncated answer is not a refusal.** The summariser asked for up to 900
  tokens' worth of output while the request ceiling was 500, so on a long chat
  the JSON was cut mid-object, `JSON.parse` failed, and the whole memory was
  discarded. The ceiling is now 900, the fact count is trimmed to 8, and
  `parseMemory` salvages the `"summary"` field from an incomplete object —
  the summary is written first, so it is usually whole.
- **One retry, in prose.** If the model will not produce JSON, it will usually
  write five sentences: the second attempt asks for plain prose with no JSON and
  no headings, and accepts it.
- **Every rejection now carries a reason** — "the model returned nothing",
  "the model refused", "unfinished JSON", "too short to be a summary" — and the
  raw reply is kept. The toast names the reason and points to the Memory sheet,
  which shows the reason, what the model actually said, and confirms nothing was
  overwritten. A silent guard is only half a fix.
- The world summariser gets the same ceiling.
- Tests: session-defects 61 → 80. Suite 104/0, generic checks clean.

## v1.39.88 — the general-purpose rule, enforced (2026-11-16)

The standing rule is now written down and **tested**, not remembered.

- **`POLICY.md`** states it: a fix targets a class of problem, never a card. It
  names no card; it fixes the cause; it leaves every other card — present or
  future — exactly as it was; and it helps anyone, not only the reporter. Corollaries: import problems are fixed for all imports, chat problems for all
  chats.
- **`tests/generic-check.js` now derives the forbidden names from the cards
  themselves.** It reads every `.json`, `.png` and `.charx` on disk — the PNG
  `chara`/`ccv3` chunks included, so an attached card counts — and takes the
  character name, the author, and the names in the card's own cast rota. Any of
  those words in shipped code fails the release. Dropping a new card in for
  testing forbids its names from that moment; the hand-maintained list is kept
  only as a second net.
- **Card words that are app vocabulary are excluded automatically.** A rota
  entry of the form "Your Wife (Name)" must not forbid the word "your": the
  shipped code is its own dictionary, and a word it uses constantly cannot be a
  detection signal.
- **Three real leaks surfaced on the first run** and were fixed: a personal name
  inside the world-generation JSON shape, the same name in two continuity
  placeholders, and one in a sentence-splitting comment. All now use role words.
  Nothing about behaviour changed.
- README points at the policy; the release checklist gains the step.
- Suite 104/0, generic checks clean.

## v1.39.87 — why the reply was pure OOC (2026-11-16)

On turn 1 of a fresh chat the model answered with nothing but:

> OOC: This appears to be a scene reset or alternate opening. The previous scene
> had boxes already inside, a fourth name in the doorway … Which version would
> you like to continue?

It was right about what it had been given, and the app had given it that.

- **The example dialogue was being sent as prior turns.** `buildChat` pushed
  `mes_example` messages into the request *before* the history, so the model
  read the card's samples as the oldest part of this conversation. This card's
  examples show a later moment — boxes inside, the wife in the doorway — so the
  story appeared to have advanced and then restarted at its own opening line.
  Examples are now a labelled block in the system message ("a sample of the
  intended voice … NOT events that have already happened"), and the transcript
  begins at the opening message. The same label goes on the continuation format.
- **The OOC rule invited it.** v1.39.86 widened the rule with "if you are unsure
  what they are asking, say so in that line" — an escape hatch offered with no
  invitation, which a model can use for any inconsistency it thinks it sees. The
  rule now applies only to an actual OOC note, and says plainly: otherwise write
  the scene, do not open with "OOC:", do not ask which version of events to
  continue, do not comment on the prompt or the examples, and treat the opening
  message plus the most recent turns as the truth.
- Tests: new `ooc-and-examples-test` (22) builds a request from this card shape
  and asserts the request opens with the greeting, not an example. Suite 103 →
  104 files, 0 failing; generic checks clean.

## v1.39.86 — the memory that remembered nothing, and four quieter defects (2026-11-16)

All five from a real 11-turn transcript on a three-speaker card. Two were silent:
they damaged the chat without ever showing an error.

- **A refusal was stored as the memory summary** — the worst of them. The
  summariser put the transcript in the *system* message and sent a user turn
  whose whole content was "Return the JSON now." A model reading the user turn
  as the request saw an instruction with no data and refused. `parseMemory` then
  stored that refusal, up to 800 characters, as the story so far — and past the
  history budget that summary is the only record of the past. The transcript now
  travels in the user turn and the rules in the system turn (the world
  summariser too); a reply that reads like a refusal is rejected rather than
  stored, a summary under 40 characters is rejected, and the caller leaves the
  existing memory untouched and says so. The Memory sheet flags a chat whose
  stored summary already reads like a refusal, with one button to clear it.
- **The OOC rule asked for a line the cleanup deleted.** `[ooc] …` was classified
  as planning and stripped, so the answer the rule asked for could vanish. OOC
  tags are now exempt; `[note]`/`[meta]`/`[aside]` are still planning, and a bare
  `Note:` is no longer a meta line at all — that is how a character leaves a note
  on the table.
- **The cast never invalidated when the card changed.** `CAST_REV` only moves
  when the app ships a rule, so editing a card kept the old chips forever.
  Sessions now carry a fingerprint of everything detection reads (name, persona,
  greeting, scenario, examples) and re-detect when it differs, unless the player
  has edited the cast by hand.
- **Every reply was labelled with the card's own name.** In a chat-format prompt
  the turns were unattributed; in the string prompt and the export, a second
  character's dialogue was labelled with the card's own name — and the
  summariser fed it to the model that way, so the memory recorded everyone's
  lines as one person's.
  `splitSpeaker` reads a leading label against the scene cast, keeps the one
  nearest the prose, strips the redundant stack, and falls back to the card name.
  Applied to the prompt, the export and the summariser.
- Tests: new `session-defects-test` (61). Suite 102 → 103 files, 0 failing;
  generic checks clean.

## v1.39.85 — read the card's own rota (2026-11-16)

A card that lists its people under a "Cast" heading had one of them invisible:
she never speaks in the greeting, so the dialogue scan could not see her, and
she could not be sent away, addressed, or kept out of a reply.

- `detectCast` now reads a rota too: a heading line that is a cast heading —
  Cast, Cast list, Characters, Main/Supporting/Other characters, NPCs, People,
  "Who's here", "In this scene" — followed by bullets. The bullet's bold name,
  or the text before a dash or colon, is a person. General by construction:
  the heading vocabulary and the bullet shape, no names anywhere.
- A rota cannot invent people out of an unrelated list: the heading must be a
  cast heading, a non-bullet line ends the rota, and field words are still
  rejected (`- **Overall** — …` stays a field).
- A declared name is proof, so it can rescue a card whose only speakers were
  labelled once — but dialogue keeps the order, so the rota only appends.
- The loaded character is listed under her own name in the header; a rota entry
  for her marks her as present rather than adding a second chip.
- Re-detection treats newly learned names as present. Sending someone away was
  a choice about a name the player could see; it says nothing about a name that
  was invisible until now.
- Tests: scenecast 33 → 48, covering eight heading spellings, four bullet
  styles, the field-word guard, the prose-instead-of-bullets case and the cap.
  Suite 102/0, generic checks clean.

## v1.39.84 — a description is not dialogue (2026-11-16)

Same card, one layer deeper: the chips read the character, a second person,
and a field called **Overall**.

- **Cause.** The block-written card ends each character with an `Overall:` line
  ("A loyal, easygoing father who is trying to get his life back together.").
  v1.39.83 had just taught the detector that one full sentence after a label is
  speech — a good rule, and the reason this got through: the sentence was real,
  it just was not dialogue. Two of them were enough to outrank the speakers.
- **Fix.** Two general tests replace the word-count shortcut. Quotation marks
  are now the only single-line proof of speech. Failing that, a label must
  recur, and its values must not all read as description — a description opens
  with an article, runs on, and never uses the first or second person. Heading
  nouns (Overall, Summary, Notes, Details, …) join the field vocabulary and can
  never become a person, even inside quotes.
- Verified against the reported card itself: `detectCast` returns exactly its
  two people. Stored chats re-detect through `CAST_REV` 5.
- Tests: scenecast 27 → 33. Suite 102/0, generic checks clean.

## v1.39.83 — field headers are not people (2026-11-16)

Reported from a three-person card: the Scene bar showed one person's name and
then the field headers Name, Age, Role, Appearance and Likes.

- **Cause.** A card written as blocks — Name, Age, Role, Appearance, Likes, once
  per character — repeats every field header three times. The detector counted
  each colon-line as an act of speech and required two to be a person, so the
  headers scored three each while the people who actually spoke scored one and
  were dropped. The more characters a card listed, the more certainly its field
  names outranked its cast.
- **Fix, in three parts.** Card field vocabulary is rejected outright; a label
  followed by a quoted line or a full sentence counts as speech on its own,
  because that is a far stronger signal than repetition; and the loaded
  character is allowed into the cast on a multi-person card — she could never
  appear in it before, which left two-person cards with a cast of one and hid
  the whole strip.
- Nothing in the detector is card-specific. Stored chats re-detect through
  `CAST_REV` 4 unless the player has edited the cast by hand, and the chat's own
  character stays present through the re-detect.
- Tests: scenecast 16 → 27, including the exact block-written shape that was
  reported and the one-quoted-line rule in both directions. Suite 102/0.

## v1.39.82 — the history budget, and a scene cast with rules (2026-11-16)

Both from a review of multi-character cards. Both confirmed in the code first.

- **The history cap was invisible and outranked the slider.** `maxContextChars`
  appeared exactly once in the whole app — as the literal `26000` in the one
  call that trims history. No setting, no UI, and it beat "Messages in context"
  silently: at 250-word replies the slider reads 40 and 17 messages are sent.
  It is now `historyTokens`, a real setting in Settings → Generation with a
  slider, a tappable exact value, and a hint that says what it does and does
  not cover.
- **It is not raised blindly.** The review suggested 100k characters as "free on
  a 25.6k-token window", which holds only for models that have one. On
  OpenRouter's free routes 8 192-token windows are common, and a prompt bigger
  than the window is not more memory: the provider truncates it and the
  character answers the start of the conversation forever — the failure the
  Horde budget code already documents. The default is 6 000 tokens, which
  leaves 1 080 tokens of room in an 8 192-token window for a card and a reply.
  Above that, the app fits itself to the model: `listModels` now keeps each
  catalogue entry's `context_length` (no extra request — the picker already
  fetched it), and `historyBudgetTokens` shrinks the budget to what the window
  leaves once the sheet and the reply are paid for.
- **`sceneCastPrompt` was a roster with no rules.** It said who was present and
  who was elsewhere, and forbade the absent from acting — and nothing else, so
  a model given three names either blends them into one un-attributed narrator
  or writes a round-robin where everyone gets a paragraph. It now also asks for
  attributed speech, says not to give each present character a turn, and
  forbids writing the player's words — which is exactly where multi-person
  prompts go wrong, and `OOC_RULE` was far away in the system block.
- Tests: history-budget-test (33) covers the maths, the storage round trip, the
  UI being wired, and the cast rules appearing in the built prompt. Suite
  101 → 102 files, 0 failing.

## v1.39.81 — the reply footer says what it means (2026-11-16)

- The line under a bubble read "116 words · cut", which can be read two ways:
  how long this reply is, or how much the app withheld because the reply ran
  long. It was the first — and the second is not a thing this app does. A cut
  reply is short, not trimmed; the model simply hit its token budget and
  stopped mid-thought.
- The footer now names its own subject and its own state:
  - `116 words in this reply · complete`
  - `116 words in this reply · the model hit your 600-token limit, so it
    stopped mid-thought · Continue finishes it`
  - `… · the model chose to stop before finishing` (provider said `stop`)
  - `… · it stopped mid-sentence; Continue finishes it` (no reason reported)
- The token limit named is the one actually in settings, so the sentence and
  the slider cannot disagree.
- Tests: message-footer-test grew 26 → 37, including "nothing suggests text was
  withheld" and "a complete reply has no Continue nudge". Suite 101 files,
  0 failing.

## v1.39.80 — Chat health that opens, and a turn you can still read (2026-11-16)

- **Chat health did nothing.** The sheet called `IDB.all('messages')`; the store
  has `getAll` and `getAllByIndex` and has never had `all`. The throw happened
  while `Promise.all([...])` was building its argument array — synchronously —
  so the `.catch()` chained after it never ran: no sheet, no toast, no error.
  The menu had already called `close()`, so the whole visible result was a menu
  that vanished. It now reads through `Store.getMessages(sessionId)`, the
  indexed getter the rest of the app uses, and a missing session says so
  instead of silently returning.
- **The turn went off the edge.** v1.39.79 appended `· turn N` to the header
  line, which is a single ellipsised row: a real chat title ("First Night on
  Coruscant · t…") pushed the turn out of sight. It is now a prefix —
  `turn 4 · as Player · First Night on Coruscant` — where truncation cannot
  reach it. The title is already in the Chats list; the turn is not.
- Tests: chat-health-test (14) drives the sheet end to end against a fake IDB
  and scans every file for calls to IDB methods that do not exist, so this
  class of bug cannot come back silently. Suite 100 → 101 files, 0 failing.

## v1.39.79 — the footer under a reply, and knowing what turn you are on (2026-11-16)

- Reported from a screenshot: a reply with two full paragraphs under it read
  "**0 words · cut**". The footer was rendered once, when the bubble was
  created — before the first chunk arrived, so `_stream` was `''` — and every
  later update patched only `.mtext`. The number under a reply was whatever the
  streaming render happened to leave behind, and "cut" appeared because an
  empty string does not end in punctuation.
- Two changes, because either alone would leave a way to lie:
  an empty `_stream` now falls back to the stored text (empty means "nothing
  has streamed yet"), and `Views.refreshMessage` rebuilds the whole bubble from
  the finished message — text, word count, cut marker, continuation label,
  swipe row — instead of patching the text and leaving the rest stale. All
  four completion paths use it: normal, Continue, reroll, and Stop.
- A continued bubble now says "↳ continued from the reply above". A reply that
  opens mid-sentence ("around your wrist.") otherwise looks like the app lost
  text; it is the model resuming where the cut was, and the label says so.
- Turn indicator: the chat header now ends with `· turn N` (or `· opening`
  before your first message). A turn is one message you sent — a reply, a
  reroll and a Continue all belong to the same turn, which is the only reading
  that survives continuing a cut reply. Recomputed when you send and when a
  reply lands, not just when the chat opens.
- Tests: message-footer-test (26). Suite 99 → 100 files, 0 failing.

## v1.39.78 — the empty bar under the chat (2026-11-15)

- Reported from a screenshot: a purple rounded outline sitting under the
  conversation with nothing in it, which the user could not identify. It is the
  generating banner (`#gen-banner`) — the "Generating on a volunteer GPU… · 24s"
  strip — still on screen after the reply finished, emptied and hidden in the
  DOM but visible anyway.
- Cause: `hidden` is a USER-AGENT rule (`[hidden]{display:none}`) and every
  author rule outranks the UA sheet. `.gen-banner{display:flex}` therefore beat
  `b.hidden = true`, leaving an empty bordered pill behind every reply.
- It had been found six times before, one symptom at a time: `.typing[hidden]`,
  `.toast[hidden]`, `.sheet-wrap[hidden]`, `.icon-btn[hidden]`,
  `.attach-stage[hidden]` and `.wr-hud-*[hidden]` are all patches for the same
  bug. The banner was the seventh component and had no patch. The general form
  now sits once at the top of the stylesheet: `[hidden]{display:none !important}`,
  so the next component cannot repeat it.
- Two other elements were in the same hole and are fixed by the same rule: the
  persona bars (`#persona-bar`, `#chat-persona-bar`) and the world HUD
  (`#wr-hud`), which could each leave an empty strip when hidden.
- Tests: hidden-attribute-test (10) reads the markup and the stylesheet
  together — every element marked `hidden` whose component sets its own
  `display` must be covered by the global guard. Removing the guard fails it.
  Suite 98 → 99 files, 0 failing.

## v1.39.77 — Scene cast stops reading field labels as people (2026-11-15)

- Reported from a real card: the Scene strip showed a section heading, the
  character, and a profile field as if three people were on the porch. They came
  from the label scan, which treated any `Capitalised words:` line as a
  speaker — a heading and a field are shaped exactly like a spoken line.
- A name is now a person only when the card uses it to speak, more than once:
  words after the colon, or a two-word proper name beside a speech verb
  ("Ada Vane said", "asked Ada Vane"). A bare `Heading:` proves nothing; a
  single mention does not either. All-caps headings ("Main INTRO") are
  rejected outright. v1.39.59 fixed the header scan; this is the other half,
  the label scan it never covered.
- `sceneCastPrompt` no longer injects for a one-name cast. The strip hides
  below two names, so a single-character chat was still carrying "SCENE
  CAST — THIS OVERRIDES THE CARD: Present in this scene: …" on every turn — an instruction the user never asked for, on a card with one person
  in it. Screen and prompt now agree.
- `CAST_REV` 2 → 3, so chats that stored the old picks re-detect once on open.
  Casts edited by hand are still left alone.
- Tests: scenecast-test (16) reproduces the reported card, checks headings in
  every shape, checks that real speakers are still found, and pins the
  one-name prompt rule. Suite 97 → 98 files, 0 failing.

## v1.39.76 — card containers (§K, APK-ISSUES-2) (2026-11-15)

All five findings confirmed against the code at `b84df09` before anything was
touched; every fixture in the new test is a real PNG built byte by byte.

- **K1 (critical)** — `ccv3` is base64 UTF-8 JSON per the V3 spec, and the
  reader parsed it as literal text. Any conforming exporter that writes only
  `ccv3` failed with "No character data embedded in this PNG". It now decodes
  base64 first and falls back to raw JSON, exactly like `chara` does.
- **K2** — `chunks.forEach` took the first parseable chunk in file order, so a
  stale V2 copy in `chara` shadowed the real V3 card. All chunks are read, then
  `ccv3` wins, as the spec says.
- **K3** — `zTXt` and compressed `iTXt` were collected and parsed as plain text.
  Both are now inflated (via `DecompressionStream`), and a WebView too old to
  inflate says that specifically instead of "no character data".
- **K4** — the V3 branch read `data` alone, so a V3 tag with top-level fields
  imported as an empty character with no warning. `mergeCardData` merges top
  level and `data` with `data` winning (the same rule the V2 branch always had),
  and `App.v3ShapeNote` explains in the import preview when a file is shaped
  that way.
- **K5** — the reader was chosen by file name. It now sniffs the PNG signature
  and falls back to JSON, so a PNG named `.json` and a JSON named `.png` both
  import, and a file that is neither gets "that file is not a character card"
  rather than a complaint about the extension.
- Found while fixing K4: the merge left the card's own `data` object inside the
  merged result, so `cardImages` walked it a second time and imported every
  picture twice under `data_`-prefixed names. `mergeCardData` deletes it.
- Tests: card-container-test (25) covers every finding with real PNG bytes,
  including zlib-compressed chunks and non-ASCII round trips. Suite 96 → 97
  files, 0 failing.

## v1.39.75 — the version string the app reports (2026-11-15)

- `store.js` carried `var VERSION = '1.39.51'` — six releases behind. It is what
  the About screen shows whenever the updater has not answered yet, which is
  precisely the moment someone writes down a bug report, so every report would
  have quoted a version that matched no release. The stale copy had also already
  reached `docs/js/store.js`, so phones were serving it.
- It was hand-maintained in two places that cannot read the manifest (`store.js`
  for display, `sw.js` for the cache name). Both are now stamped from
  `android:versionName` by `tools/stamp-version.py`, which runs at the top of
  `build.sh` and `build-channel.py`. There is no manual step left to forget.
- `sw.js` no longer counts its own cache (`horde-studio-v142` vs app `1.39.74`
  was a third number to keep in your head). The cache is now
  `horde-studio-v<version>`, so a release always installs a fresh shell; the
  worker's activate step deletes every other cache, so nothing accumulates.
- Its banner comment named `v1.39.53`, a third stale literal in a comment nobody
  greps. Replaced with a version-neutral one the stamp owns.
- Tests: version-consistency-test (17) ties the manifest to store.js, sw.js,
  `docs/`, the README headline, and checks the stamp is wired into both build
  paths — so the next drift fails CI instead of reaching a phone. Suite 96
  files, 0 failing.

## v1.39.74 — C2 (match window) and D2 (say what context costs) (2026-11-15)

- C2: the lorebook was matched against the last six messages — three
  exchanges. An entry keyed to "the ridge" fired while the ridge was being
  discussed and went quiet four messages later, though the ridge was still in
  the prompt, still in the story, and still underfoot. `loreSample(history)`
  now hands the matcher the same transcript the request carries, already cut to
  the "Messages in context" setting by `trimHistory`. Prompt cost does not
  change: admission is still capped at 6 entries and 1536 bytes, so this widens
  what can *fire* an entry, never what is sent.
- The Lore screen reads the same sample through `API.loreSample`, and its copy
  changed from "comparing the last few messages" to "checking the conversation"
  — the readout cannot describe a different window from the one in use.
- D2: the settings sheet now says that context is measured in bytes (about four
  per Latin character, four per emoji, two or three for CJK and Cyrillic), so
  "same card, different language, less memory" is documented rather than
  surprising. It also says the same number is how far back the lorebook looks.
- Tests: lore-diagnostics-test grew 32 → 45 (the widening, the old window
  missing the same entry, the caps still holding). Suite 95 files, 0 failing.

## v1.39.73 — H2, export shape (2026-11-15)

- The export wrote every character field at the top level and left `data` with
  nothing but the name. The V2 spec asks for both, and tools that read only
  `data` saw a card with no description, no scenario and no greeting — it looked
  truncated everywhere except here. Every field is now mirrored into `data` with
  the same value, so our own import (which merges with `data` winning) is
  byte-for-byte unaffected and other tools see a complete card.
- `personality` stays empty on purpose. This app keeps one persona string, so
  there is no split to write back; copying the same text into `personality` as
  well would double the sheet for any tool that joins the two fields. The loss
  is real and unfixable without a second field in the editor — an empty field is
  the honest representation of it.
- Tests added: export-shape-test (19). Suite 94 → 95 files, 0 failing.

## v1.39.72 — stale import notes (2026-11-15)

- Two lines in the import preview described losses that v1.39.70 had already
  fixed, so the app was telling authors their card was broken when it was not:
  lorebook `constant` ("that is not supported — they only fire on a keyword
  match") and V3 expression portraits ("not carried for V3 cards"). Both notes
  are gone; `import-notes-test` now asserts the silence, so a note cannot outlive
  its defect again. Every remaining note (secondary keys / `selective`,
  `insertion_order`, a card's own system prompt) is still a real, unaddressed
  loss.
- Suite unchanged at 94 files, 0 failing.

## v1.39.71 — A4, D1, C2, D3 (2026-11-15)

- A4: six prompt-building sites expanded `{{char}}`/`{{user}}` *before* stripping
  tags. A name interpolated inside an attribute or a `<script>` block was written
  into markup that was then deleted, so the text the model saw depended on where
  the tag boundaries fell. Every site now strips first and expands second
  (`macros(plainText(x))`). A `<span title="{{user}}">` and a `<script>` payload
  both come out as `Her eyes narrow. Done.`, and a macro in plain prose still
  expands.
- D1: the reply length had three different implicit defaults (200 in the API,
  400 in two UI sites, unset in a fourth). `API.DEFAULT_MAX_TOKENS = 400` and
  `API.maxTokensOf(settings)` replace all of them, so the budget shown, the
  budget sent and the number in the settings sheet cannot disagree. The saved
  600-token setting is untouched; the constant only supplies a default.
- C2: the Lore screen reports, per entry, whether it is in the prompt this turn
  and why not — `matched`, `no keyword matched in the recent messages`,
  `disabled`, `wrong stage (…)`, `matched, but the 6-entry limit was reached`,
  `matched, but over the 1536-byte budget`. The readout reads the newest
  conversation's last six messages, the same window `loreHits` scans, and falls
  back to "open a conversation" rather than guessing. `API.loreDiagnostics` is
  the implementation, and a test pins it against `loreHits` so the summary can
  never drift from what is actually sent.
- D3: the Lore screen shows what the character sheet costs on every single turn
  ("About N tokens of character text"). The sheet is never trimmed, so this is
  the number that explains a prompt that grows without the chat growing.
- The Lore screen's "Add lore entry" button was rebuilt into a plain template.
  The first pass wrapped the block in an IIFE that assigned two undeclared
  variables; it parsed but was unverified. `worldview-test` now renders the
  screen and checks the groups, the token count, tag balance and the button.
- Tests added: lore-diagnostics-test (32), worldview-test (18).
  Suite 92 → 94 files, 0 failing; `generic-check` clean.

## v1.39.70 — A2, C3, C1, B1 (2026-11-15)

- A2: the V3 import branch never set `expressionPortraits`, so a V3 card's
  portraits imported as undefined and re-exported without them — a round trip
  deleted them. Same line as V2, and the export already handled the rest.
- C3: checked rather than trusted. The doc called it SUSPECTED and read
  `enabled: e.enabled !== false` as "always true"; it is a boolean expression,
  so a disabled entry exports as `enabled: false` and round-trips correctly.
  No product change; `lorebook-roundtrip-test` pins it.
- C1: `constant` lorebook entries now always join the prompt (they used to be
  dropped at import, and matching required a keyword). Still gated by
  `enabled`, `stage` and the byte budget, so a book cannot flood a prompt.
  The flag also survives export.
- B1: `<START>` was deleted by `plainText` before the parser could match it, so
  conventional example blocks merged into one wall of text. The separator is now
  held behind a sentinel through the plain-text pass; `---` is accepted too.
  The §G warning about dropped `<START>` is removed because it no longer happens.
- Tests added: lorebook-roundtrip-test (25). Suite 91 -> 92 files, 0 failing.

## v1.39.69 — card import review (2026-11-15)

From APK-ISSUES.md, worked §E → CI → §F → §G.

- §E suite green: `btoa` added to three vm sandboxes (card-avatar, pngutf8,
  cardimages); continuefix's assertion counted the seam note as duplication
  (the doc blamed the user turn — it was the v1.39.63 note quoting the cut
  tail); card-avatar's two PNG assertions compared the FileReader placeholder
  instead of the file bytes; ratelimit's "500s never retry" predates the
  v1.39.62 retry, so it now asserts retry-then-resolve plus exhausted-rejects;
  typing/update skip cleanly without playwright-core.
- §E2 CI: a `tests` job gates the `release` job, so a red suite cannot publish.
- §F A1: the V3 persona no longer folds in the scenario. Git history shows the
  fold predates the `scenario` field (v1.11.0 started using it separately and
  left the fold) — it was never load-bearing; V2 never folded.
- §F H1: `characterToCard` drops a scenario that duplicates the scenario field
  as an exact trailing block. Narrow by design — an exact match only, so a
  persona that merely mentions the scenario keeps its text, and nothing is lost
  because the scenario is written to its own field.
- §G: `App.importLossNotes` reports dropped `<START>` separators, lorebook
  `constant` / `secondary_keys` / `insertion_order`, a card system prompt, and
  V3 expression portraits — rendered in the import sheet.
- Tests added: v3-scenario-fold-test (15), import-notes-test (10).

## Build artefact policy (2026-11-14)

- Exactly one root APK exists at a time: `build.sh` deletes every other
  `HordeStudio-v*.apk` after a successful build. Before this, one file per
  release accumulated to fifteen.
- Exactly one release carries files: the release workflow prunes APKs from
  every older tag after each publish. Tags and notes remain as the version
  history; nothing reads release assets, because the updater uses the `docs/`
  channel (`version.json` -> `HordeStudio-latest.apk`).
- `docs/HordeStudio-latest.apk` is the only APK tracked by git, and it must stay
  where it is: the GitHub Pages URL is built from that path.
- Anything that names a version in prose (README download box, "also carries a
  copy named ...") must be bumped with every release, or it goes stale silently.
- The workspace holds only what the app build, test and publish need. Card
  fixtures, screenshots and card-repair tooling are not part of it: they live in
  the chat they are used in, so `uploads/` and `character-cards/` stay empty.
- Nothing in the build, test or publish path needs a character card. Verified:
  the APK assets are copied from `horde-studio-mobile/` only (29 files, no card
  or upload content), and every test builds its fixtures in memory.
- `tests/generic-check.js` compares shipped code against any card JSON found in
  `character-cards/` or `uploads/`. With both empty it prints `skip` and says how
  to enable it — it no longer reports a hollow pass. The hardcoded card-name check
  and an always-on rule ("the build pipeline never reads a card folder", plus
  "sync-github.sh still refuses to publish card files") run regardless.
- If the deep text-leak check has not run for a long stretch, ask the user for one
  card to drop into `character-cards/` for a release check, then delete it.

## v1.39.68 — Pronoun capitalisation (2026-11-14)

- {{Poss_p}} carries a capital P as part of its name (possessive pronoun), not as a case signal, so it no longer capitalises its output mid-sentence ("takes Hers hand" -> "takes hers hand"). Only a plain title-case name such as {{Sub}} or {{Poss}} capitalises.
- Regression checks added for both forms.

## v1.39.67 — Pronoun macros (2026-11-14)

- JanitorAI cards use {{sub}} {{obj}} {{poss}} {{poss_p}} {{ref}} so one card works for any player. The app only substituted {{char}}, {{user}} and the sheet macros, so these printed literally into the prompt and the model echoed the braces back.
- All five now resolve from a pronoun set: she/her, he/him, they/them, it/its, or per-word overrides. Default is they/them, so nothing prints braces out of the box.
- Settings > You gains a pronoun picker plus five fine-tune boxes. Values are stored per persona when one is active, so two characters can be played with different pronouns; switching persona carries its own set.
- A capitalised macro keeps its capital ({{Sub}} at the start of a sentence).
- {{poss_p}} is matched before {{poss}}, so the longer name is not clipped.
- No character cards or lorebooks are included in the release.

## v1.39.66 — Why a reply stopped (2026-11-14)

- The provider's stop reason is now captured from the stream (and from non-streaming replies) and stored on the message: 'length' means the max-token cap ended the reply, 'stop' means the model finished on its own.
- The word count under a cut bubble now reads "N words · cut at the length limit" or "N words · cut (the model chose to stop)", so the cap can be adjusted from evidence instead of guesswork.
- The Max reply length estimate is recalibrated from 0.75 to 0.65 words per token: a real reply measured 364 words on a 600-token cap, which is about 1.65 tokens per word in dialogue-heavy prose.
- Fixed a load-time crash introduced while adding the accessor (API was referenced before it existed).
- No character cards or lorebooks are included in the release.

## v1.39.65 — Fused continuation words are separated (2026-11-14)

- v1.39.64 fixed fusion created by the seam glue, but the model also fuses words inside its own output: a reply cut at "Or they can" continued with "shattereach other apart", and an earlier one with "Precisionover power".
- A continuation's first word is now split when it is long, its tail is a common word and its head is not. Real words fail that test because their head is a common word ("every|one", "under|stand", "with|out"), and the four-letter minimum on both halves stops three-letter tails from catching them.
- Verified against the live examples and against "understand", "everyone", "without", "another" and "something"; ordinary continuation openings are untouched.
- No character cards or lorebooks are included in the release.

## v1.39.64 — Word counts, and a seam that keeps its spaces (2026-11-14)

- Seam repair: when a continuation re-emits the cut word fused to the next one ("Precision" + "over power" arriving as "Precisionover power"), the app now strips the duplicate and restores the word boundary. It only does this when what follows reads as a whole word, so a genuinely split word ("interl" + "aced") still joins tight.
- The continue note also tells the model not to re-emit the final word at all.
- Every assistant bubble now shows its word count permanently, and marks the bubble "cut" when the text stops without closing punctuation — the same number the swipe strip shows.
- The Max reply length setting now displays the approximate word count for its token value (tokens x 0.75), so a cut reply can be matched to the limit that produced it.
- No character cards or lorebooks are included in the release.

## v1.39.63 — Continue finishes the cut sentence (2026-11-14)

- A seeded Continue tells the model the trailing text is one reply cut off mid-stream, but models still read it as a finished turn and wrote what happened NEXT: a cut at "Remove your outer robe. Place it" came back as "You fold the outer robe and set it on the bench by the door."
- The seam note now quotes the exact stopping point (last 90 characters of the cut text), states that the events in it are unresolved, requires the first words to finish that sentence and complete the action being described, and forbids starting a new paragraph, describing the result of an order still being given, or speaking as the player.
- Continuation passes run at a steadier temperature (capped at 0.7) so the finished sentence follows the seam instead of wandering into a new beat.
- No character cards or lorebooks are included in the release.

## v1.39.62 — Loops are caught instead of repeated (2026-11-14)

- Repeat guard: after a reply arrives, it is compared against the last five assistant replies using 5-word shingles and containment. A score of 0.55 or more means the reply is largely lifted from an earlier one; the app then writes it again with a hard anti-repetition order and a small temperature bump, up to two extra passes, and keeps the least repetitive result.
- The order names the failure directly: no retelling, replaying, rewording, and no re-running the same sequence (arrival, instruction, training, dismissal, rest); move time, place or situation forward instead.
- Once three replies exist, every generation also carries a standing seam rule telling the model to continue rather than retell. This prevents most loops before they start.
- Free-route ceiling raised from 120s to 240s: queued free models routinely exceeded two minutes and were reported as failures.
- 502/503/504 are retried with the existing backoff instead of surfacing as "Provider returned error".
- No character cards or lorebooks are included in the release.

## v1.39.61 — The reroll order is read last (2026-11-14)

- v1.39.60 added the rewrite note but appended it to the system message, ahead of the card sheet, the examples and the whole transcript — a weak position that a forceful card or chat style note can outvote.
- The rewrite order is now sent as its own trailing system message, after the transcript and immediately before the reply is written, which is the position models actually follow.
- Rerolls raise temperature by 0.15 (capped at 1.2) and set frequency_penalty 0.3 for that one request only, when no penalty is already configured. Instructing a model to differ rarely works if it is still free to walk the same token path; this gives it somewhere else to go. Settings are not modified.
- Plain-text (Horde) prompts carry the same trailing order before the speaker cue.
- No character cards or lorebooks are included in the release.

## v1.39.60 — Rerolls tell the model what it already wrote (2026-11-14)

- Root cause: a reroll dropped the rejected reply from the context and added no note about it, so the model received byte-identical input and reproduced the same reply. Repeated rerolls therefore converged on the same text, and a guided reroll changed little.
- Rerolls now append a rewrite block to the system note: it names the rejected attempt (its opening lines, up to four of them, deduplicated) and states plainly that the new reply must differ in opening, imagery and sequence of events.
- The same block forbids replaying an encounter that already appears earlier in the transcript, and tells the model to move forward from the last message instead — the failure the player hit was a copied encounter from several replies earlier.
- The block is labelled as overriding the card and any chat style note, so a card's own length or style absolutes no longer silently win.
- No character cards or lorebooks are included in the release.

## v1.39.59 — Scene cast stops reading headings as people (2026-11-13)

- The header scan behind Scene detection now requires a name to recur and to appear in a speaking context ("Ada said", "Ada:", "said Ada"), so profile headings such as "Basic Info", "Facial Features", "Composure First", "Battlefield Precision" and "Emotional Suppression" are no longer added as cast.
- A card's own name is excluded even when given in full or with a curly apostrophe.
- Chats that stored the old picks re-detect once on open; casts the player edited by hand are left untouched.

## v1.39.58 — Scenarios and intros move together (2026-11-13)

- Picking a scenario in the character editor now also moves the Greeting to that scenario's intro, so the two stay in step.
- Scenarios extracted from an imported JanitorAI description now double as swipeable intros: the chat's opening bubble steps through all of them, and the editor's Greeting switcher shows the full set.
- No character cards or lorebooks are included in the release.

## v1.39.57 — Imported JanitorAI cards split their description into scenarios (2026-11-13)

- When a JanitorAI card carries a "Scenarios" section in its description ("Scenario 1 — Title" entries) with the dedicated fields hidden, the importer now extracts each scenario into the Scenario field, uses the first as the greeting, and keeps Persona for the character writeup. Cards without such a section import exactly as before.
- No character cards or lorebooks are included in the release.

## v1.39.56 — Link imports retry through the browser when the native fetch is blocked (2026-11-13)

- URL imports (and JanitorAI links in particular) now fall back to the web view's fetch when the native download is turned away, e.g. by bot protection that blocks the app's HTTP client but lets a real browser through. The import only fails when both routes fail.
- Clearer failure message when a JanitorAI character cannot be reached at all. No character cards or lorebooks are included in the release.

## v1.39.55 — JanitorAI links import via JanitorAI's own API (2026-11-13)

- JanitorAI character links now resolve through JanitorAI's hampter API (name, description, tags, creator and portrait from its CDN), which answers without a login and allows cross-origin reads — instead of relying on JannyAI's archive, whose Cloudflare bot protection 403s most clients.
- When a creator has hidden the definition (no public first message), the character still imports with its metadata, and JannyAI's archive is tried for the full card as a fallback. No character cards or lorebooks are included in the release.

## v1.39.54 — JanitorAI bulk exports and import from URL (2026-11-13)

- The character importer now recognizes JanitorAI bulk exports ({exported_at, characters, skipped}) and unwraps them into one character per entry — name, description, greetings, tags and avatar carried over — instead of importing a blank bot. When the export could not fetch a definition, the first alternate greeting becomes the opening and the card says so in its creator comment.
- Added **Import from URL** to the Cast menu, mirroring Sillytavern's External Import: JanitorAI pages resolve through JannyAI's archive, Chub pages through Chub's API, and Pygmalion, Risu and AICharacterCards pages through their export endpoints; a direct link to a .png/.json card works too. Perchance links report as unsupported.
- In the APK the download runs through a new native bridge method (HSAndroid.fetchUrl), so CORS and bot walls that stop a web page do not block the import; the web version falls back to fetch(). No character cards or lorebooks are included in the release.

## v1.39.53 — Scene cast prompt priority (2026-11-13)

- The Scene cast block now sits at the very end of the prompt, worded to override the card, so characters marked as elsewhere stay silent even when a card's examples show several speakers.
- No character cards or lorebooks are included in the release.

## v1.39.52 — Scene cast for multi-person cards (2026-11-13)

- Added a per-chat Scene strip for cards holding several people: presence chips (who is in the current scene) and a "Speaking to" pick for the next message. The cast is auto-detected from the card's dialogue labels and profiles, editable per chat, and injected into the prompt so absent characters do not speak or react.
- The "Speaking to" pick applies to one reply and resets after sending. Single-character cards are unaffected (no cast detected, strip hidden). No character cards or lorebooks are included in the release.

## v1.39.51 — Session-safe persistent Retry action (2026-09-10)

- Retry is saved on the message that failed, and the failed generation retains the original session reference if the user navigates away before the provider fails.
- Returning to that chat shows Retry; other chats and the destination screen are left untouched. The marker clears only after success or a newer user message in that same chat.

## v1.39.50 — Retry button survives leaving a chat (2026-09-10)

- Saved the failed-turn Retry marker on the user's message in IndexedDB. The button remains when leaving and reopening the conversation, and also survives an app restart.
- A successful retry or a newer user message clears the saved marker. An in-flight retry keeps it until success so leaving the chat cannot discard it.

## v1.39.49 — Empty chat responses reported (2026-09-10)

- A successful streaming response with valid frames but no visible text no longer silently completes a reroll. The existing answer remains intact; the user receives an explanatory failure message and the issue is recorded in the Error log.
- Reroll and continue failures now show their error instead of quietly restoring the previous bubble.

## v1.39.48 — Persistent chat generation errors (2026-09-10)

- Failed chat responses are saved to **Settings → App updates → Error log** so longer provider errors can be reviewed after the toast disappears.
- Entries include provider/model context and up to 1,200 characters of the error; credentials are redacted. Prompts, replies, cancellations, and model-test results are not logged.
- Kept the existing 200-entry on-device limit; longer diagnostics are scrollable in the Error log.

## v1.39.47 — OpenRouter quota and route diagnostics (2026-09-10)

- Added an OpenRouter account-quota panel to **Settings → Connection**. It reads the API key's actual free-model request count and limit from OpenRouter, refreshes automatically while open, and displays a local countdown to the next UTC-midnight reset.
- Added a user-initiated **Test selected model** probe (one short request; counts against free request quota) and a recent route-results log. Errors distinguish account limits when OpenRouter identifies them, provider throttling, timeouts, invalid routes, and authentication/budget errors. Ambiguous 429s are explicitly marked ambiguous rather than guessed.
- Logs store only timestamps, model/provider names, status/error summaries, and reported usage metadata locally. They do not store API keys, prompts, or replies. Daily input/output token totals are shown only when the response reports usage; they are observed usage, not a remaining token allowance.
- Preserved the user's 600-token maximum reply setting; the separate diagnostic probe is capped at 12 tokens. No character cards or lorebooks are included in the release.

## v1.39.46 — per-chat conversation continuity (2026-09-10)

- Added generic, opt-in continuity for any conversation and character card. The per-chat ledger records scene stage/location/time and present characters, object states, open/resolved events, and knowledge with provenance kept separate for NPCs, {{user}}, shared knowledge, and narrator-only truth.
- Model updates are parsed into hidden proposals and require explicit review before application. Added a manual editor, pending-proposal review actions, prompt injection, and per-chat state isolation.
- Forks and `.hordechat.json` backups preserve continuity. Optional exact-stage lorebook labels withhold stage-gated entries when the active stage does not match.
- Continuity defaults off to avoid unexpected extra model output. No setting-specific facts or character cards were added to the app.
- Focused continuity tests plus the JavaScript suite pass: 86 passed, 0 failed; 2 browser-dependent tests skipped (Chromium not available).
- Bumped app version to 1.39.46 (versionCode 125) and service-worker cache to v114. Built the signed APK with the existing keystore; v2/v3 signature verification passed and the packaged APK contains the continuity prompt and approval UI.
- Published commit `51f3311` to `main`; the `v1.39.46` release workflow succeeded with both APK assets. GitHub Pages reports web revision `6ebc0fbcdc71` and version 1.39.46.

## v1.39.45 — per-chat RPG status ledger (2026-11-03)

- Added an optional RPG status sheet to normal and group chats, opened from
  the chat menu. It stores the player's level, XP, optional next-level target,
  attributes, skills, inventory, and notes per conversation; a group shares
  one player sheet across speakers.
- When enabled, the current sheet is included in the model context. The model
  may suggest evidence-based changes in a hidden structured block; suggestions
  are stripped from the visible reply and appear as a **Review status update**
  action. Changes apply only after explicit approval. Users can edit the sheet
  directly or turn suggestions/tracking off.
- RPG status is copied when a timeline is forked and included in chat exports.
  Added focused prompt/parser/application/rendering regression tests.

## v1.39.44 — download generated chat images (2026-11-03)

- Added a **Download image** action to chat messages that contain an image.
  It saves fetched image bytes to `Downloads/HordeStudio/` in the APK, or uses
  the browser's standard download path. File extensions and MIME types are
  preserved for PNG, JPEG, WebP, and GIF images.
- If a remote image host blocks CORS fetching, the app opens the image viewer
  and explains that the image can be saved manually.
- Bumped the offline cache; regression tests cover rendering, successful save
  and the cross-origin fallback.

## v1.39.43 — image provider options (2026-11-02)

- Added an image-provider selector for AI Horde, Pollinations Classic, and
  Cloudflare Workers AI. Manual images, character avatars, and virtual-human
  photos use the configured provider; AI Horde remains the default and keeps
  its model/queue controls.
- Pollinations uses its anonymous Classic image endpoint, enforces a local
  45-second cooldown, caps requests at 768×768, and surfaces its best-effort
  rate limits and JPEG logo in the UI. Safe filtering is on unless the user
  requests less restrictive generation.
- Cloudflare uses the user-owned Worker template at
  `tools/cloudflare-image-worker/`; the APK contains no Cloudflare account
  API credential. The Worker checks a separate APP_TOKEN secret, handles CORS
  preflight, and calls FLUX.1 Schnell. Worker setup instructions are included.
  The personal Worker token is excluded from app backups.
- Bumped the offline service-worker cache and added the provider adapter to
  its precache. APK rebuilt and signature-verified as **1.39.43** (versionCode
  122). Focused provider tests plus the complete local test battery pass; 3
  browser tests remain skipped because Chromium is unavailable.
- Built locally; not yet pushed or published to the public update channel.

## Web patch 2026-11-02 — chat lore, groups, prompt tools, and expressions

- Added per-chat keyword lorebooks, isolated from character-wide lore and
  copied into forked timelines. Entries support add/edit/remove, enabled
  state, and keyword-triggered prompt injection.
- Added per-chat scene reminders with placement controls and a cadence of
  every 1–20 assistant replies. Existing character post-history instructions
  remain unchanged.
- Added group chats with manual next-speaker selection by default and an
  explicitly chosen round-robin mode. Replies retain speaker identity.
- Added a prompt/context inspector that previews the provider-specific prompt
  and estimates token weight; Horde previews use the same plain-text builder.
- Added optional mood-matched expression portraits, with upload/URL support
  and private card-extension round-tripping. Portrait images never enter the
  model prompt.
- Added focused regression tests for all five features. Full suite: 84 files,
  82 passed, 2 browser tests skipped because Chromium is not installed.
- Web revision: `8f2ddc273f67` (app version remains 1.39.42; no APK rebuild).

## Web patch 2026-11-02 — start image prompts blank

- The AI Horde image-generation dialog now opens with an empty prompt every
  time. Removed the automatic prefill from the active character description
  or recent chat; added a placeholder instead. Model, NSFW checkbox, and size
  choices are unchanged.
- Regression: `tests/image-prompt-empty-test.js` confirms the prompt starts
  empty and is not inferred from chat or character state. Focused test and
  JavaScript syntax check pass.
- Web revision: `50f61286627b` (app version remains 1.39.42; no APK rebuild).

## Web patch 2026-11-02 — Horde image NSFW model routing

- AI Horde image-model picker adds **Any available (NSFW-tagged)**. At
  generation time it joins the live worker/model list with Horde's official
  image-model reference (`nsfw: true`), so the request is restricted to
  tagged models that currently have workers online. This is an NSFW capability
  tag, not a claim that the model is uncensored.
- Image generation adds a per-request **Allow NSFW for this image** checkbox.
  Checked sets the Horde request's `nsfw: true` and `censor_nsfw: false`; it
  signals that workers must accept NSFW jobs. Unchecked behavior is unchanged.
  Horde's other content checks still apply.
- Model-reference metadata is cached for one hour; live worker availability
  is refreshed on the existing five-minute status cache. Missing metadata or
  no eligible workers fails with a clear message; it never silently broadens
  the model filter.
- Added `tests/horde-image-nsfw-test.js` (12 checks) for tagged-model/live-
  worker intersection, payload flags, default-safe behavior and empty-pool
  handling. Full local battery: 76 test files pass; 2 browser tests are blocked
  because `playwright-core` is not installed in this workspace.
- Web revision: `d13a7dcc1764` (app version remains 1.39.42; no APK rebuild).

## v1.39.37 — repair inline memory fact editing and deletion
- Root cause: UI.input/UI.confirm opened a nested singleton sheet, replacing
  the Memory sheet; its in-memory edits were then lost. Replace fact edit,
  add, and delete confirmation with inline controls in the same sheet.
- Regression now exercises the real App.memorySheet handlers: edit, confirm
  delete, add, save to DB, and active-session refresh. 17/17 green.

## v1.39.36 — explicit edit/delete for chat memory facts
- Memory sheet facts now render visible Edit and Delete controls; Edit uses
  a prefilled multiline UI.input, Delete keeps confirmation. Save persists
  a copied fact array and refreshes App.state.session so the next generation
  sees changes immediately; AI memory regeneration also refreshes active
  session state.
- Added hint explaining Save applies edits. memory-facts-edit-test 7/7.

## v1.39.35 — apply chat overrides to the already-open session
- Chat Settings correctly persisted v1.39.34, but App.state.session still
  held the pre-save object. Generation reads that in-memory object, so a
  newly saved note was visible on reopen but absent from the next prompt.
- After save/reset succeeds, refresh App.state.session when the edited chat
  is the active one. Regression suite now pins stale-session update and reset.
- chat-settings-save-test 5/5; full test battery clean.

## v1.39.34 — persist chat style notes
- Root cause: UI.sheet invokes the action callback and clears its form before
  resolving its promise. chatSettingsSheet read fields in `.then`, after the
  controls had been removed; Save closed normally but then crashed without
  writing overrides. Capture all form values in Save's onClick payload before
  close; promise handler now consumes that snapshot and persists it.
- Regression suite simulates the real close-before-resolve contract and
  verifies save + reopen prefill. chat-settings-save-test 3/3; full battery
  clean.

## v1.39.33 — exact max-reply entry; restore bounded auto-finish
- Generation screen: tap the displayed Max reply length number to open a
  numeric editor (64–2048, integer). Enter/change/blur commits; Escape
  cancels. Slider remains, saved value and controls stay synchronized.
- Corrective follow-up to v1.39.32: user's "six continues" was figurative,
  so raising maxRounds 3→6 was a misread and risked longer narration. Restore
  3 attempts. Retract blanket 350–450 token advice: smaller caps can cause
  earlier cutoffs; 608 is not a wrong setting, just a larger allowed reply.
- manual-max-tokens suite: 11/11; stitchreplay: 20/20; full battery clean.

## v1.39.32 — auto-finish budget 3 → 6 attempts (superseded in v1.39.33)
- Shipped, then reverted after clarification: the quoted "six" was a figure
  of speech, not a measured count. See v1.39.33 correction above.

## v1.39.31 — seam stutter repair below the replay line
- User screenshot: "Fingers interl Fingers interlaced" — a 14-char
  fragment replay under replayedTail's 40-char floor, welded by the seam.
- api.js loop(): two stutter shapes, only at mid-sentence cuts (full must
  not end in terminal punctuation and must end letter-ish):
  1) fragment straddle — piece re-emits a 6–24-char suffix of `full` and
     continues INTO the word (next char letter) → strip the run, the
     splitWord glue closes the word tight;
  2) whole-word repeat — piece opens by restating full's trailing word
     (≥3 letters) followed by a space → strip the restated word, force a
     space seam (kills the old "CrabbeCrabbe" tight-weld on names).
  Coincidence echoes ("water is cold…") continue after a space in neither
  shape — legacy glue untouched (suite K pins it, equal to D).
- stitchreplay-test 20 assertions (I fragment + J whole-word + K echo
  negative). Full battery clean.

## v1.39.30 — the continue nudge: instruction in words, not prefill alone
- Reproduced from a user screenshot: Continue after a cut at "…Crabbe"
  answered with a fresh beat ("Draconica's expression doesn't change…").
  Cause: the trailing assistant PREFILL is honored by classic completion
  stacks but treated as a finished turn by some chat endpoints (this
  OpenRouter route among them). Yesterday's whole-paragraph replays were
  the same leak seen from the other side.
- api.js generate/round: every seeded pass (manual Continue or round>0)
  preceding the seed gets a system message pinning it in words: the
  following assistant text is CUT OFF mid-stream; continue from exactly
  where it stops, finish a cut word first, no repetition, no new beat.
- loop(): the raw stream's leading whitespace is the token boundary
  evidence — cleanReply trims it, which used to tight-glue a
  word-boundary seam after a non-common word ("Crabbe" + "and" →
  "Crabbeand"); leadSpace is now preserved and handed back before glue.
- loop(): a parroted continue-note bracket (^\[[…]…ontinue…\]$ prefix) is
  stripped before the seam rules see it.
- stitchreplay-test +F/G/H (wire shape: user, system nudge, assistant
  seed; echo strip; no nudge on plain replies): 16 assertions.
  continuefix-test re-pinned: nudge-then-seed framing replaces the old
  "user directly before prefix" pin.

## v1.39.29 — a rerun spends a round, it doesn't end the story

## v1.39.29 — a rerun spends a round, it doesn't end the story
- api.js generate() loop: `if (!piece) return full;` → `return after();`.
  v1.39.27's replayedTail stripped a pure rerun and HARD-STOPPED the pass
  right there — while `full` still ended mid-sentence. Observed as Continue
  bubbles that trail off open: the model rerun an attempt, the app stopped
  with budget to spare. Now a rerun only consumes the round; after()
  still applies looksTruncated + maxRounds, so the model gets its full
  three chances to close, and the stitcher still strips reruns to nothing
  (they cannot double, ceiling or not).
- stitchreplay-test: new E (rerun round then a real finish → sentence
  closes, single copy, seam heals, 3 calls); C re-pinned: rerun streak now
  spends the round ceiling (3 calls) still single-copy. Suite 12 assertions.

## v1.39.28 — Continue writes a new bubble

## v1.39.28 — Continue writes a new bubble
- DELIBERATE UX reversal of the v1.39.17 merge-in-place behavior.
- app.js generateReply: opts.continueFor appends a NEW record
  {…, continuationOf: target.id} via Store.addMessage; onDelta slices the
  seed prefix off the live stream when the text starts with it; at finish,
  text.slice(seed.length) minus leading whitespace/punctuation-run is the
  continuation. Tight-join detection (seed ends letter & newPart starts
  letter, no glue space, actually seeded) moves the trailing word fragment
  forward: Store.updateMessage(target) with it trimmed, new bubble opens
  with the whole word. Space-glued seams and unseeded replies never fire it.
- rerollFor on a continuationOf record: history drops BOTH source and the
  old take, continueFrom re-seeds from the ORIGINAL cut text, finish
  replaces the take in place (alts.push, altIdx = last).
- abort of a Continue: the fresh bubble is simply removed; the source was
  never touched.
- views.js followReply: fromPx/seam branch retired (it existed only for
  merge-in-place), back to a plain head/bottom anchor.
- rerollswap-test D re-pinned for the new semantics + D2 (reroll of a
  continuation) + new D3 (mid-word heals across the divide): 33 assertions.
  msgtail-test G/H re-pinned: new record, suffix-only, source untouched.

## v1.39.27 — replay-proof auto-finish stitching
- api.js replayedTail(before, piece): verbatim run starting in `before` AND
  reaching its end, ≥ 40 chars = a rerun of the cut tail; loop() strips it
  before glue, stops the pass on a pure rerun.
- Test: stitchreplay-test.js (8): replay+continue heals to one copy,
  mid-word seam intact, ordinary continuation byte-identical, pure rerun
  single copy + stops, short echo < threshold unpinned behavior.

## v1.39.26 — auto-title refuses echoes
- App.validAutoTitle(raw): strip quotes/Title:/meta prefaces; null on
  instruction echoes ("the user wants", "name this conversation", "at most
  N words"), >10-word sentences, >60 chars, empties.
- maybeAutoTitle: invalid candidate → _titleFails++ and nothing saved;
  3 misses → give up quietly (titleAuto = true).
- chatwork-test carve list gains App.validAutoTitle (harness slicing).
- Test: autotitle-test.js (11) incl. the exact reported echo string.

## v1.39.25 — repetition guard (frequency_penalty)
- api.js: body.frequency_penalty = settings.frequencyPenalty when set (>0);
  omitted otherwise on both stream and non-stream chat-completions paths.
- views.js generation settings: "Repetition guard" slider 0–1 step 0.05.
- Test: repeatguard-test.js (5).

## v1.39.24 — plain-prose rendering toggle
- UI.md(): when Store.settings.plainEmphasis is on, asterisk emphasis
  renders as plain text and unmatched/triplet asterisks are stripped;
  speech spans, blockquotes and code fences unchanged. Default off.
- views.js settingsGeneration: "Plain-prose rendering" toggle row (t-plain)
  after Strip-thinking, with explainer hint.
- Test: uiplain-test.js (11): default-mode pins, marker stripping, stray
  removal, speech survival.

## v1.39.23 — continuation scrolling lands at the seam
- generateReply records el.offsetHeight when a Continue begins (seamPx) and
  hands it to followReply; Views.followReply(thread, el, fromPx) anchors at
  offsetTop + seam − 90px instead of the bubble head.
- msgtail-test.js +4 (14 total): seam landing vs head vs tail; app wiring.

## v1.39.22 — walls of text open at their first line
- App.generateReply finish: Views.followReply(thread, el) replaces the raw
  stickToBottom pin; guarded call keeps every old Views stub valid.
- views.js followReply(): near-bottom readers follow; bubble taller than
  (viewport − 60px) → anchor at el.offsetTop − 8; otherwise bottom pin;
  up-thread readers never moved; no element → classic semantics.
- Test: msgtail-test.js (10): head-anchor vs tail, short-pin, no-yank,
  element-less fallback, app-level finish wiring + stub fallback.

## v1.39.21 — SSE comments don't kill the stream
- streamChat line(): lines starting with ':' are SSE comments (spec) —
  ignored; OpenRouter sends ': OPENROUTER PROCESSING' heartbeats, so every
  streaming request on a working :free model failed as "invalid chat
  stream" (the user hit it the moment they switched to nemotron).
- mid-stream data frames carrying {"error": ...} now reject with the real
  provider message rather than resolving ''.
- strictness kept: non-comment junk (HTML error page) still fails loud.
- Test: ssecomment-test.js (4): comments between/before deltas, comment
  split across chunks, junk still fails, error frame speaks.

## v1.39.20 — free-pool 429s stop blaming the user
- providerError() takes the model name; for IDs ending :free the 429 text
  explains the shared upstream pool (verified live: google/gemma-4-31b-it:free
  has 429ed every daily probe for a week straight, 0/7) and offers the
  exits; account wording kept for everything else.
- ratelimit-test.js +4 (18 total).

## v1.39.19 — 429s retry themselves, errors explain themselves
- streamChat wraps its connect in attemptFetch(): on 429 wait Retry-After
  (capped 30s) or backoff [5s, 15s], up to 2 retries, all inside the
  existing stream deadline; retries stay silent after settle/abort.
- providerError() classifies: 429 → rate-limit explanation incl. the real
  free-tier caps; 402 → credits/quota; 401/403 → key rejected. Anything
  else keeps the historic "API <code>: <body>" string (stream-test pin).
- Test: ratelimit-test.js (14): lone-429 invisibility, Retry-After timing,
  bounded retries on a daily cap, 402/401 no-retry, 5xx shape guard.

## v1.39.18 — edit-confirm scroll jump, for real this time
- restoreThreadScroll added anchor.dy where it must have been ALL ALONG
  (offsetTop − dy snapped the anchor fully into view = a 2×dy yank upward;
  on a long reply, "a few messages up" exactly. Encoded in two suites as a
  feature — re-pinned to pixel-exact).
- Edit sheet captures Views.threadAnchor at OPEN, before the IME reflows
  the viewport; the confirm re-render (incl. alts array sync) restores via
  Views.thread's new preAnchor param.
- Tests: editanchor-test.js (6: drift documented, pre-anchor restore,
  shifted-layout restore, forceBottom/streaming callers untouched);
  threadscroll 21 + lifework 43 re-pinned.

## v1.39.17 — Continue actually continues
- looksTruncated: a trailing apostrophe glued to a letter ("don'") is a
  mid-word cut, not punctuation — the whitelist made it look complete and
  auto-finish never engaged (the user's live report).
- API.generate gains continueFrom: the partial text seeds the assembly and
  rides the wire as the assistant turn-in-progress (chat) / appended to the
  prompt (horde); history no longer duplicates the cut message (app side
  filters it out).
- Seam rule: "{contraction stem}'" + letter joins tight for real stems
  (don', can', it'…) but never for plural possessives; dash/open-paren
  endings stopped force-joining ("x —" + "and…" keeps its space).
- continueFor completion is now text = generated (assembled), replacing the
  msg.text + "\n\n" + tail glue.
- Tests: continuefix-test.js (16: truncation shapes, seam tight/loose,
  prefix wire shape, multi-round continuation); rerollswap D updated to
  the seed-contract (23).

## v1.39.16 — cardsu0027 always-remember lines survive import
- cardToCharacter dropped data.post_history_instructions entirely (the
  field was hardcoded to "" — any author tone-lock arrived silent).
  Mapped in both V2/V3 branches; it rides the existing plainText wash,
  and export writes it back.
- V2 import now merges top-level fields with data.* (data wins): cards
  that keep everything under data only — against the old both-copies
  convention — import whole instead of half-empty.
- Test: tests/posthistory-test.js (5 checks: V2/V3 mapping, empty-field
  degrade, export round trip, no phantom field).

## v1.39.15 — intro swipes in the editor
- Views.introNavModel: greeting + alternateGreetings as swipeable slots
  (copy-in, collect-out — browsing never mutates the sheet by aliasing).
- Editor greeting field gains ‹ n / N › arrows like the chat opening
  bubble, an Add intro chip (fresh empty slot, paste or write), and a bin
  chip on alternates only; the main greeting cannot be removed.
- collect() folds the textarea into the slot on show first — saving while
  looking at intro k no longer risks clobbering the main greeting.
- Test: tests/editintros-test.js — 27 checks over build/move/set/add/
  remove/collect incl. wrap-around, blank-slot drop and array aliasing.

Will loop steady until the llama sleeps.

## v1.39.14 — PNG cards stop maiming non-ASCII
- store.js readCardFile PNG branch decoded the `chara` base64 with
  `JSON.parse(atob(...))` — atob hands back bytes-as-chars, so any
  multibyte UTF-8 (emoji, em/en dashes, smart quotes, accents) arrived as
  mojibake (🐍→ðŸ, —→â€""). ccv3 branch was right all along: same
  decode-then-UTF-8 dance ported.
- Hidden for months because the repair pass covered name/description/etc.
  on plain-text paths but PNG-import surfaces (esp. name and the
  alternateGreetings added in 1.39.11) had no bath — now they do.
- Test: tests/pngutf8-test.js builds a synthetic PNG card whose name,
  alt-intro and lorebook entry carry every glyph class that was seen
  mangled in screenshots and asserts byte-equality through import-
  character and the newChat alt-seed path.

# Horde Studio — Mobile

Current build: `HordeStudio-v1.39.13.apk` (versionCode 92).
Same day, third drop: cards with multiple intros (V2 `alternate_greetings`)
import them all now; a new chat seeds them as swipeable alts on the opening
message; the import sheet counts them ("It also brings N intros").
Suite: tests/altintros-test.js (13 checks). Asked by the user about a
JannyAI "+10 intros" card importing with only one.

Previous build, same day: `HordeStudio-v1.39.12.apk` (versionCode 91).
Same day, second fix: reroll/Continue now edit the bubble IN PLACE
(`document.querySelector('[data-mid=...]')` on the target instead of
appendMessage) — cancel puts the original text back, a provider error keeps
the message. Suite: tests/rerollswap-test.js (21 checks). Reported by the
user with screenshots of the twin bubbles after a cancel.

Previous build, same day: `HordeStudio-v1.39.11.apk` (versionCode 90).
Built 2026-10-24: release `v1.39.11` imports a card's EMBEDDED lorebook on the
V2/legacy paths too (was V3-only), exports it back out in
`data.character_book`, and the import sheet states plainly whether a book is
aboard. Suite: tests/cardlore-test.js (12 checks).

Previous build, same day: `HordeStudio-v1.39.10.apk` (versionCode 89).
Built 2026-10-24: `docs/` serves v1.39.10 and
release `v1.39.10` ports the upstream 18.3.7 "worlds recovery" refresh of the
bundled Policy Panic world: 10 repaired exits (Maplebridge -> NPC flats,
parking lot & reception -> office), the rewritten opening-intro, and per-life
opening scenes. Kept OURS on purpose: the world id (installs bind to it), the
dice `gameRules.checks` table (upstream 18.x dropped it; our turn engine needs
it), and the art-stripped shape (no media payload in the APK). NOTE: worlds are
static data shipped in the APK, NOT in web.zip — so this fix only reaches a
phone through the wrapper update (versionCode 88 -> 89), never via a web update.

Published as a GitHub Release (see `.github/workflows/release.yml`); the app's updater
reads the channel in `docs/`, not the release.
Permissions: INTERNET, ACCESS_NETWORK_STATE, REQUEST_INSTALL_PACKAGES (kept on purpose — it makes Play Protect warn; user accepts 'install anyway'), storage (maxSdk 28).

Rebuild: `cd apk-build && bash ./setup-sdk.sh && bash ./build.sh` — the SDK
does not survive a turn boundary (see the HAZARD below), so setup + build must
run as one command.
Tests: 50 suites in `/home/user/tests/`, one file per fix —
`node /home/user/tests/<suite>-test.js` (v1.39.4: 1660+ checks in total).
Self-update test: `update-test.js` (29 checks, simulates the native bridge, real HTTP)
and `typing-test.js` — the two Playwright suites, the only ones that need a browser.
Test scripts live in `/home/user/tests/` (durable). After a sandbox restart: `cd tests && npm i playwright-core`, `pip install playwright && python3 -m playwright install --with-deps chromium`.
Deps are vendored in `tests/vendor` (run with NODE_PATH=tests/vendor); chromium in ~/.cache does not survive a restart.
The sandbox ID changes on restart — `build.sh` re-bakes the update address from $E2B_SANDBOX_ID, and a stale one 502s.
Needs the static server on port 8000: `python3 -m http.server 8000 --bind 0.0.0.0 --directory /home/user/horde-studio-mobile`.


## GitHub update channel

- Repo: the workspace itself is the git repo (`/home/user/.git`). `docs/` is what
  GitHub Pages publishes; `tools/build-channel.py` regenerates it from
  `horde-studio-mobile/`.
- `bash /home/user/sync-github.sh "message"` = rebuild channel + commit + push over SSH.
- Push key: `~/.ssh/id_ed25519` (ed25519). **`.ssh/` is git-ignored** and the sync script
  refuses to commit anything matching a key/cache/photo pattern. `~/.ssh` is NOT in the
  snapshot exclusion list, so it survives restarts — but re-`chmod 600` if ssh complains.
- The channel address is derived from `git remote get-url origin`
  (`git@github.com:u/r.git` -> `https://u.github.io/r/`), so it is written in one place.
  Override with `PAGES_URL=... python3 tools/build-channel.py`.
- `version.json` gained **`apkUrl`**; the app uses it for the APK and falls back to
  `<address>/app` when it is absent. GitHub cannot serve `/app`, hence the field.
- `webRev` in the GitHub channel is a **content hash** (12 hex of sha256 over the file
  manifest), not a timestamp — rebuilding with no changes produces no update offer.
- `tests/apkurl-test.js` — 8 assertions, pure node via `vm`, no browser needed
  (Playwright's browser lives in `.cache`, which is not durable). Run:
  `node /home/user/tests/apkurl-test.js`.
- `GITHUB-SETUP.md` is the user-facing 3-step sheet (SSH key + repo + Pages).
- Repo: **https://github.com/tensozanghetzu-hub/horde-studio-apk** (public), branch main,
  publishing `docs/`. Channel address https://tensozanghetzu-hub.github.io/horde-studio-apk/
  Immediate fallback with no Pages config:
  https://raw.githubusercontent.com/tensozanghetzu-hub/horde-studio-apk/main/docs/
- PUSHED. Pages is enabled and has served the channel since v1.5.1 (verified
  after each release).
- **apkUrl is a bare filename**, resolved against the update address, so one
  channel works from Pages, raw.githubusercontent, a NAS or a home server.
- At setup (2026-09-14) the current APK was **HordeStudio-v1.4.8.apk**,
  228,071 B, sha256 a134739efb7a68179c37a549bc0b2c6fa882
  79a83890b51ac352075aedb02fb7, code 13. Dex-verified: all 10 bridge methods present.
- **THE 1.4.8 BUG (root-caused, fixed):** `jobStatus` embedded `j.result` via
  `jsonEscape()`, which replaces every `"` with `'`. `checkUpdate` puts the whole
  version.json body in `result`, so it arrived unparseable and the app reported
  "the server did not answer with a version file" - for EVERY server, always.
  Fixed by adding `jsonString()` (real escaping) and using it for message+result.
  `jsonEscape()` is kept only for the overlay revision, which nobody parses.
- `update.js` also grew `parseVersionFile()`, which repairs the mangled form, so
  already-installed builds work without a reinstall. Covered by 2 new assertions.


## HAZARD: turn boundaries roll .git back to a stale state (×9, diagnosed 2026-10-16)

Observed 9 times (8 before, 4 in one session on 2026-10-16). Fingerprint,
always the same: the **worktree is current**, but git has been restored to
the last snapshot state in which `.git` was captured *completely* — here
always `b22b121` (the v1.28.1 era). HEAD and the remote-tracking ref
rewind, the object DB is missing every commit made after that state,
`origin` and the local identity are gone, and
`MainActivity.java` comes back in an old partial state. Servers are down,
`tests/node_modules` and the Playwright browser are wiped.

**Cause (confirmed parts):** at a boundary the workspace is rebuilt from a
snapshot that is **best-effort, capped at ~128 MB / 10,000 files**, and
that **excludes** `node_modules`, `.cache`, build dirs, and credential
paths — **`.git/config` is on that exclusion list**, which is why the
remote and identity vanish every time. Processes don't survive at all,
and `apk-build/android-sdk` is wiped (setup + build must stay one command).

**Cause of the .git rollback (evidence-based):** the snapshot drops the
loose-object cloud. Before the fix below, `.git` held **1,166 loose
object files (30.6 MB)** — a file-count target under the 10k cap, so its
capture is partial; a restore then merges the current worktree with the
stale last-complete `.git`. Everything pushed to GitHub is never lost —
every one of the 9 losses touched only unpushed commits, and all of them
were cheap to reconstruct because the worktree survived.

**The permanent fix is on the platform side** (snapshot `.git` reliably,
or make it a first-class restore target) — report it to Arena with this
fingerprint. In the meantime, losses are made harmless:

1. **`bash tools/git-doctor.sh`** (add `--fix` to restore victim files) —
   the full recovery as one idempotent command: key perms, identity,
   remote, fetch, reset-to-origin (only when strictly behind), victim-file
   check, and a `git gc`. Run it at the start of any turn that touches git.
2. **Commit AND push in the same turn.** The remote is the durable source
   of truth; an unpushed commit is the only thing a loss can eat.
3. **`git gc` after every push** (the doctor does it automatically):
   packs loose objects into a single ~1 MB pack file instead of a
   thousand tiny files — the shape that survives the snapshot cap.
4. Re-warm the wiped deps when needed: `cd tests && npm i` +
   `npx playwright-core install chromium` (apt libs persist, the browser
   binary and node_modules do not).

---

## HAZARD: snapshots silently revert MainActivity.java

Found on 2026-09-14: a restore dropped `pickUpdateZip`, `openDownload`, `finishSwap`,
`revFromBundle`, REQ_UPDATE/updateJob and put `return "1.0.0"` back in `version()`. This
is the **third** time (v1.4.5, v1.4.7, and this session). The web sources were untouched.

- **The source tree is not evidence of what shipped.** Grep the compiled dex:
  `unzip -q -o HordeStudio-*.apk -d /tmp/x && grep -a -c pickUpdateZip /tmp/x/classes.dex`
- Recompile before rebuilding: `javac --release 8 -encoding UTF-8 -cp $SDK/android.jar`.
  `--release` and `-bootclasspath` cannot be combined.
- `finishSwap`/`revFromBundle` live on `NativeBridge`, so `onActivityResult` (an outer
  method) reaches them through the `bridge` field. Static methods are illegal in an
  inner class under Java 8.
- Other reverts seen this session: `tests/vendor/` came back empty (the Playwright browser
  was in `.cache`, which is excluded), and both servers were down. Probe, never assume.


## CONFIRMED WORKING ON THE USER'S PHONE (2026-09-14)

- User installed 1.4.8 via the GitHub channel and reported "works perfect".
- **Check for update → Install app update → About shows 1.4.8**: verified end to end from
  a real device over GitHub Pages. The update channel is no longer theoretical.
- What this retires: the dead-sandbox 502, the hardcoded `1.0.0`, and the mangled
  version file. All three were reported by the user and all three are now closed.
- The phone is permanently on `https://tensozanghetzu-hub.github.io/horde-studio-apk/`.
  From here, shipping a fix is `bash /home/user/sync-github.sh "what changed"` and the
  user pressing Check for update. No reinstall, no address typing, no sandbox.
- Next session: probe before assuming. The layout-test server (8000) and the SDK do not survive a
  restart, and `dl/` reappears whenever `setup-sdk.sh` runs (it is gitignored now).


## APK visibility: GitHub Releases (2026-09-14)

- The user could not find the APK on the repo front page. It lives in `docs/`
  because **Pages publishes `docs/`**, and the updater resolves `apkUrl` against
  the channel address - so it cannot simply be moved without breaking updates.
- Instead: `.github/workflows/release.yml` publishes a GitHub Release on every
  push to main, using the built-in `GITHUB_TOKEN` (no PAT needed). Releases show
  in the front-page **Releases** box + "Latest" badge.
- Each release carries two assets, both the same file:
  - `HordeStudio-v<version>.apk`  (you can tell which version you downloaded)
  - `HordeStudio-latest.apk`      (permanent URL that never changes)
- Permanent direct download:
  `https://github.com/tensozanghetzu-hub/horde-studio-apk/releases/latest/download/HordeStudio-latest.apk`
- **sync-github.sh now also stages `.github/`** - it only adds named folders, so
  the workflow would never have reached the repo otherwise.
- Releases are for humans; `docs/` is for the app's updater. Do not point the
  updater at a release - the tag changes every version.


## World packs (v1.4.9)

- Upstream `world-packs/` = real OpenStreetMap places + walking routes. NOT a
  lorebook. Our "World" screen is a lorebook; the packs feed VH **places/travel**.
- `tools/build-worldpack.py` converts upstream -> `horde-studio-mobile/worlds/`:
  drops route geometry (maps only, 1.1 MB of 1.3 MB) and dedupes routes to one
  per pair. Result: 120 places + 918 routes = 70 KB.
- `js/worlds.js` = loader. `Worlds.minutes(pack,a,b)` uses a measured route when
  known, else haversine/80m-per-min x1.3 for detours.
- `apply()` is NON-DESTRUCTIVE on purpose: it keeps every existing place and
  appends the pack's. A test caught the first version, which kept only home/work
  and silently deleted anything the user had written.
- The pack is in `docs/` and the APK, but **excluded from web.zip** (SKIP_DIRS)
  so updates stay ~139 KB. Consequence: a pack cannot be delivered by a web
  update - it needs the APK, hence the bump to code 14.
- ODbL 1.0: attribution is carried in the pack and shown in the load dialog.

## The Horde context bug (v1.4.10)

Symptom the user reported: "no matter what I type, the response is always the
first message from the start of the conversation."

Not a history bug. `tests/history-test.js` proves all six turns of a
conversation reach the model, on both the chat-completions and Horde paths.

The cause was two caps that were never connected:

- `api.js` trimmed history past `CONTEXT_CAP` = 128,000 bytes (~32,000 tokens)
- `horde.js` requested `min(8192, promptTokens + maxLength + 64)`

A chat of ~40 roleplay turns produces ~9,772 tokens. The worker's window is
8,192, so ~1,580 tokens get truncated. A backend that keeps the head of the
prompt leaves the model reading the character sheet and the earliest turns, so
the answer is anchored to the start of the conversation - and stays there as the
chat grows, because the cut point barely moves.

Fix: `buildPrompt` takes a `budgetTokens` argument, and `generate()` passes
`HORDE_CTX_TOKENS - maxTokens - 64` (twice the reply room on a continuation
round). History is trimmed oldest-first down to that budget. `horde.js` reads
the same `API.HORDE_CTX_TOKENS` instead of its own literal 8192.

## HAZARD: `.git/config` is excluded from snapshots

The remote disappears after every turn boundary, so `sync-github.sh` fails with
"no remote yet" and `build-channel.py` prints "no Pages address yet". Re-add it
in the same command as the sync:

    git remote add origin git@github.com:tensozanghetzu-hub/horde-studio-apk.git

The baked-in `DEFAULT_URL` in `update.js` survives, because `build-channel.py`
only rewrites it when a remote is found - so the app never loses its address.

## HAZARD: the Android SDK does not survive a turn boundary

Snapshots are capped around 128 MB and the SDK is ~400 MB, so it is silently
dropped. Downloading it and building the APK have to happen in **one** command:

    bash apk-build/setup-sdk.sh && bash apk-build/build.sh

Otherwise the build dies at `aapt2: No such file or directory`.

## HAZARD: field initializers must not touch the context

Found 2026-10-10 (v1.22.1): `private final File logFile =
new File(getFilesDir(), …)` in MainActivity crash-looped every launch —
field initializers run during construction, before `attach()`, so
`getFilesDir()` NPEs. Compile-clean, invisible to the Node battery,
present in the dex as a string: **the marker was in the dex; the bug was
in when the line runs.** Guard: `tests/initializers-test.js` scans for
context calls in `private … = …;` lines and fails the battery. Any new
wrapper state that depends on a context is a method or an onCreate
assignment, never a field initializer.

## HAZARD: `newest_apk()` sorted by filename

`max(cands, key=lambda p: (os.path.basename(p), mtime))` picked `v1.4.9` over
`v1.4.10`, because "1.4.10" < "1.4.9" as text - so the OLD apk was copied into
docs/ for the update channel. Now compares a parsed version triple.

## Worlds, researched properly (v1.4.11)

Upstream "worlds" is TWO subsystems. The v1.4.9 pass shipped one of them and
called it worlds.

1. `world-packs/*.json` (schema v1) - real OSM geography. 120 places, 1836
   directed routes (== 918 undirected pairs; walking times are symmetric, so
   upstream's reverse edge carries the same minutes and deduping is lossless).
   Consumed by `vh2-geography-engine.js`, `vh2-travel-engine.js`,
   `vh2-npc-travel.js`.
2. `.horde_world` (format v2) - authored worlds. `vh-world-engine.js` (50 KB),
   `video-worlds.js` (112 KB). Policy Panic is 23 locations, 8 NPCs, 6 factions,
   15 lorebook entries, 14 relationships, gameRules/hudConfig/sandboxConfig,
   kernel + worldAgent (a turn-based DM loop). 2.5 MB, of which ~98% is base64
   art.

### What was actually wrong with the v1.4.9 geography port

- capabilities collapsed to one `kind`. Upstream gives `["food","leisure"]` to a
  cafe; ALL 120 places carry `leisure` and 94 also carry `food`. Every place had
  become single-purpose.
- `minutes()` only looked up direct pairs. 87% of pairs (6222 of 7140) have no
  direct route, so nearly every journey was a haversine guess. Now Dijkstra over
  the undirected route graph.
- no travel budget. Upstream has `maxTravelMinutes` (default 60).
- hours dropped. In truth only 2/120 places carry upstream's `hours` shape - the
  builder only sets it for `24/7` - but 36 places carry a real
  `sourceTags.opening_hours` string, which is now preserved and parsed.

One place (`SDFC Field`, osm:way/65014628) has degree 0: upstream could not snap
it to the walking network. It is unreachable by design and falls back to an
estimate.

### Authored-world scope decision

Ported: locations + exits + travelTime, entities, factions, relationships,
lorebook (keyword-triggered), startingLives with inventory, gameRules (stats,
currency, dice, module flags), hudConfig (clock, stats, timeStep), sandboxConfig
principles, dmPrompt/authorNote/intro.

Not ported: the DM kernel (`kernel`/`worldAgent`), NPC schedules, faction
reputation ledgers, seasons/growth, video. These need a host process and a
durable turn loop. `vh-world-engine.js` also depends on activity, plans, people,
transport, exploration and humanDynamics engines that do not exist here.

Art is stripped by key at any depth: `visuals`, `banner`, `mediaAssets`,
`_mediaManifest`, `presentation`, plus any `data:` string. 2.5 MB -> 50 KB.

### The referee tag protocol

The model ends its reply with `[[move:id]]`, `[[clock:+N]]`, `[[cash:+N]]`,
`[[stat:id:+N]]`, `[[item:x]]`, `[[drop:x]]`, `[[quest:x]]`, `[[quest-done:x]]`,
`[[roll:2d6+1]]`. Unknown tags are LEFT VISIBLE on purpose, so a typo shows up
instead of silently doing nothing.

### Storage

DB_VERSION 1 -> 2, adding `worlds` and `worldRuns` stores. The upgrade is
additive (createObjectStore guarded by `objectStoreNames.contains`), so existing
characters, sessions and messages survive.

## Personas (v1.5.0, 2026-09-14)

The app had exactly one player identity: `settings.userName` + `settings.userPersona`,
edited in Settings. Virtual humans already tracked bonds **per persona**
(`vhuman.js` `bonds{}`, keyed by the user's name) — that half existed since the
v18 port, but was unreachable, because there was only ever one of you. v1.5.0
makes personas a first-class thing.

User's two decisions (asked, not assumed): switcher in **both** places (a chip
bar on the Characters tab for switching, a full list in Settings for managing),
and each persona keeps **its own resumable thread** per character.

### The key design choice: swap in place, don't add a resolver

~25 call sites read `Store.settings.userName` / `userPersona` directly, across
`api.js`, `vhuman.js`, `views.js` and `app.js`. Introducing a `Store.who()`
resolver would have been cleaner on paper but meant touching all of them, on an
app I cannot test on a device.

Instead the **existing** fields always hold the *effective* identity, and
switching swaps them:

- `settings.userName` / `userPersona` — effective identity; every existing path
  keeps working untouched
- `settings.defaultName` / `defaultPersona` — the fallback, stashed when you
  leave the default and restored when you come back
- `settings.activePersona` — persona id, or `''` for the default

Zero call sites changed. `setIdentity()` routes Settings edits to the persona
record when one is active, else to the default pair.

### Migration: key on a schema number, not on `undefined`

First attempt checked `if (s.defaultName === undefined)` and **silently never
fired**, because `DEFAULTS` supplies `defaultName` — so `Object.assign` always
populates it and it is never undefined. Same trap with a `personaSchema: 1`
marker that lives in `DEFAULTS`.

The rule: **a migration marker must default to the un-migrated value (`0`), not
the migrated one.** `personaSchema: 0` in DEFAULTS; `init()` migrates when
`!== 1`. Existing installs keep `userName`/`userPersona` verbatim and gain
`defaultName`/`defaultPersona` as copies — behaviour is bit-identical.

### Session scoping without a schema change

Sessions gained one optional field, `personaId`, written at creation. Reads
filter with `(s.personaId || '') === active`, so pre-1.5.0 sessions (no field)
naturally belong to the default identity. **No compound index, no backfill, no
reindex** — deliberately, to keep the on-device upgrade failure surface at zero.

### Traps hit while building

- **`data-pdel` was already taken** by the virtual-human places editor in
  `Views.editor`. A blanket rename then renamed *that* too, creating the very
  collision being avoided. Persona attributes are now `data-persona-*`; the
  editor keeps `data-pdel`.
- **`build.sh` had `FINAL` hardcoded** to `v1.4.11`, so the 1.5.0 build silently
  overwrote the previous release. Now derived from the manifest.
- `allSessions()` (the Conversations tab) had to be scoped too, not just
  `getSessions()` — otherwise the tab leaked every persona's chats.
- Settings were never part of a backup (pre-existing). So a restore brings back
  personas and their chats but starts on the default identity; switching to a
  restored persona reveals its chats. Left as-is — importing settings would drag
  provider and key config across devices.

### Tests

`tests/persona-test.js` — 62 assertions over a fake IndexedDB: migration leaves
an existing install untouched, session scoping both ways, switching swaps what
every code path reads and round-trips without losing the default, Settings edits
land on the right record, deleting an inactive persona leaves you where you were
while deleting the active one falls back, backup/restore, wipe.

## v1.5.1 — authored-world compatibility repair (2026-09-19)

A third party supplied a written handoff (`uploads/Horde_Studio_1.5.0_Developer_Handoff.md`,
removed in the 2026-09-23 workspace cleanup — the findings below are the record)
pinning baseline `49e16d0` — which is exactly the v1.5.0 commit pushed minutes
earlier, so the findings applied to live code. It described four defects, gave a
reference patch, and supplied a standalone VM regression test.

I did **not** blindly apply the patch. I verified each finding in source, wrote
the test first and reproduced the failures, then made the changes.

### The four reported defects

1. **World prompt never reached the model.** `App.worldTurn()` passes
   `HW.buildPrompt(...).system` as `character.systemPrompt`, but `buildChat()`
   and `buildPrompt()` read `settings.systemPrompt`. Every authored-world turn
   went out with the narrator rules, location, stats, inventory, tasks and lore
   missing. Fixed in both builders: `character.systemPrompt || s.systemPrompt`.
2. **Chat replies were appended twice.** `round()` accumulated streamed chunks
   into `full` via `onDelta`; `loop()` then cleaned the returned text and
   appended it again. One `[[cash:+10]]` settled as **+20**. Fixed with a
   separate `streamed` preview buffer; `full` is committed only in `loop()`.
   The non-streaming branch had the same fault (`onDelta(txt)` with the whole
   text) and is covered by the same fix.
3. **`stream: true` was hardcoded.** Only the response side honoured
   `settings.streaming`. Now derived from the setting.
4. **Backups omitted `worlds` / `worldRuns`** while Settings claimed otherwise.
   Added to export and import. Absent keys must never clear existing data, so
   import guards on `Array.isArray(...)` and only writes when non-empty.

### A fifth defect the handoff did not list

While checking #3 I found `streamChat()` chose its **parser** from
`s.streaming`, but its **request** could be forced to `stream: false` by an
override. `summarize()` (auto-memory) and `quickText()` (AI persona draft) both
force that override. With streaming **on** — the shipped default — their JSON
response was fed to the SSE parser and returned `''`.

So **auto-memory had never recorded anything** for a default user, and the
"AI draft" persona button did nothing. Fixed by deriving one `wantStream` value
and using it for both request and response.

This is why the new tests assert the `streaming: true` and `streaming: false`
cases separately: the bug only manifests when streaming is on.

### Service worker cache is part of the fix, not decoration

`sw.js` is **cache-first** (`return hit || net`). Without a new `CACHE` name a
phone keeps running the previous `api.js` / `store.js` from disk even after the
web channel has replaced the files. Bumped `horde-studio-v5` → `-v6`. Skip this
and the web-channel update silently does nothing.

### Verification

`tests/world-compatibility-regression-test.js` (15 checks, no dependencies, no
network). Run against a pristine `git archive` of the baseline:

| | baseline | patched |
|---|---:|---:|
| handoff's own 10 checks | 2 passed / 8 failed | 10 / 0 |
| full suite (incl. 5 added) | 4 passed / 11 failed | **15 / 0** |

The baseline figures match the handoff's stated 2/8 exactly, which is good
evidence the report was accurate. Existing suites unchanged afterwards:
hordeworld 76, persona 62, worldgraph 40, worldpack 18, apkurl 11, history 7,
hordectx 4 — 218 total, 0 failures (originally noted as 228, which
double-counted the handoff's own 10 checks; v1.5.2's 257 = 218 + 15 + 24
confirms the 218 base).

### Published

Done in two steps, as the handoff required. The first turn stopped at source
only — no build, commit or push — because the handoff withholds that
permission until it is asked for. The user then approved it explicitly.

`49e16d0..7fc1467` — **v1.5.1 / code 18**, `HordeStudio-v1.5.1.apk`,
277,659 B, sha256 `0de0a87d73456a15ba4763e4edfc92b1a8ffb5d05e0aa6264b19c29ec89bb398`.
Channel `webRev f58a67a46396`, web.zip 158,417 B, 20 files.

Verified after publishing: Pages serves 1.5.1; the served `sw.js` carries
`horde-studio-v6`, `api.js` carries `wantStream`, `store.js` carries the worlds
export; release `v1.5.1` holds both APK assets; the downloaded APK is
byte-identical to the local build.

Coincidence worth noting, since size alone is used as a quick identity check
elsewhere: 1.5.0 and 1.5.1 are both exactly 277,659 B. **Do not identify a
build by size** — check the sha256.

---

## v1.5.2 — collapsible world HUD (2026-09-19)

### The report

A player imported an FF14-style world ("The Unwritten Adventurer"). Its
character sheet carries ~70 stat lines (25 jobs × level/XP, gauges, gil,
gear). On the world-run screen the HUD is `position:sticky; top:0` with
`flex-wrap` and no height cap, so it rendered as a block roughly four phone
screens tall. The "What do you do?" input sits *below* the HUD in the DOM;
with the HUD eating the whole viewport it was unreachable. The player
confirmed the scroll hard-stops at the sheet's last line — on their device
the page simply does not scroll past it, so no amount of swiping reaches
the input. They were unable to play at all.

### The fix (two parts)

1. **The sheet folds.** `Views.worldHud` (js/views.js) now renders a
   permanent one-line summary — place, world clock + turn, purse, open
   tasks — and, when the world defines more than six stats, moves the stats
   and inventory into a `.wr-hud-more` block that is hidden by default,
   behind a `sheet (n)` / `hide sheet` toggle. `Views.bindWorldHud` flips
   the block in place (no re-render, so the last-turn change chips survive).
   Small worlds (≤6 stats) render flat, exactly as before. The open/closed
   state persists across per-turn re-renders.
2. **The input can never be buried again.** `.wr-hud` is capped at
   `max-height:45vh` with internal scrolling (css/app.css). Even fully
   expanded, the HUD can cover at most 45% of the viewport; the thread and
   the composer always have the rest. On the player's screen no scrolling
   is needed at all to reach the input.

`sw.js` cache bumped `horde-studio-v6` → `horde-studio-v7` — the worker is
cache-first (`return hit || net`), so a SHELL change without a new cache
name would silently no-op on phones that already ran the previous web
bundle.

### Verification

New suite `tests/worldhud-test.js` (24 checks — retired by the v1.39.8 HUD slim-down; its coverage moved to `tests/hudslim-test.js` — zero dependencies, real
`hordeworld.js` + real `views.js` in a VM with a stubbed UI/Store/document,
fake HUD element for the toggle binding):

- 7-stat sheet folds by default; summary carries place/clock/turn/purse/tasks
- toggle label and `hidden` state flip correctly, in place, no re-render
- state survives a re-render; re-binding on a fresh element does not
  double-flip
- ≤6-stat sheet stays flat with no toggle
- change chips render outside the fold

Full suite after the change: **257 passed, 0 failed** — hordeworld 76,
persona 62, worldgraph 40, worldpack 18, apkurl 11, history 7, hordectx 4,
world-compat 15, worldhud 24. `node --check` clean on every js file and
sw.js. The 45vh cap is layout and is confirmed on device, not in the VM.

Not covered here: on-device confirmation on the POCO X3 Pro (the screen that
failed), and a live-provider turn. The player's existing run (turn 0) is
untouched — the fix is purely presentational; the web-channel update
applies it without an APK reinstall.

### Published

`7509322..dad35aa` — **v1.5.2 / code 19**, `HordeStudio-v1.5.2.apk`,
277,659 B, sha256 `ead9412a51408a998db7ffb87ccbb7341556c7ec0e8b1c32cf155a296aaabd03`.
Channel `webRev 71f2b00cca9e`, web.zip 159,032 B, 20 files. Release `v1.5.2`
holds both APK assets.

Verified after publishing: Pages serves 1.5.2; the served `sw.js` carries
`horde-studio-v7`, `views.js` carries the fold markers, `app.css` carries the
45vh cap; all key files 200. The downloaded release APK is byte-identical to
the local build (first download attempt raced the asset upload and returned
empty — retry confirmed the hash). A third 277,659 B APK in the row: the
sha256 remains the only identity.

---

## Upstream review — 18.3 "Worlds release" (2026-10-08)

Checked at the user's ask (after the v1.16.0 publish): 18.3
(`10fcf10`, 1 commit, 63 files, +3865/−428, released Oct 8) reworks the
desktop Worlds engine around explicit turn context (`worlds/turn-context.js`
+84) and a `scene_draft_v2` JSON scene-draft transport
(`worlds/scene-draft.js` +351), action-resolution and outcome validation
against the world ledger (`worldActionResolutionFailures`,
`worldFinalNarrativeConflicts`, `settleWorldCheckStateOutcome`,
`canonicalizeWorldCheckNarrativeOutcomes`), committed state, a new
"Correct world state…" dialog, NPC-knowledge conditional search, and
receipt rescue / re-prompting when the model's `commit_world_turn`
tool call is incomplete or malformed (including "provider
function-call channel failed → return plain JSON"). Plus: desktop VH2
workspace (full-backup ZIP packing incl. media, vh2 message
projection/dedupe/protocol-leak repair, ComfyUI reference planning
"fit" vs "all"), VH card menu UI, life-seed made opt-in,
companion-thread scroll anchoring (double-rAF + scrollRevision), and
~25 scratch audit scripts.

**Port decision: nothing to port** (consistent with 18.2.0/18.2.1).
The mobile port has no world engine to apply this to: mobile Worlds =
curated static context files (`worlds/*.json` → "Relevant world facts"
in the prompt) — no ledger, no receipts, no checks, no
location/inventory state, no tool calls. The "narrated actions match
the world ledger" rework has no target here; porting it means building
the whole ledger system first (a v1.13-class feature, not a backport).
The "recovery when a model response is incomplete" machinery is bound
to the receipt contract (rescue, re-prompt and the "DM is
reconciling…" status labels are all world-DM turns); the generic parts
the mobile app needs already exist (autoFinish on truncation, Horde
empty-retry, state-extraction salvage, provider diagnostics from the
18.2.0 mapping). No ComfyUI/VH2 media to port (declined feature; the
mobile VH has no media pipeline). The release note's "tighten mobile
navigation" items are the VH workspace card menu and companion-thread
scroll fix — neither surface exists in the mobile port (mobile thread
scroll is separate code; the known restore-sign bug is a sign flip
18.3 doesn't touch). `worlds/model-client.js`'
provider_error/empty_completion split: already present in mobile
equivalent paths.

---

## Upstream review — 18.2.1 "Freaky Frankenstein 5.4" (2026-09-30)

Checked upstream after the v1.12.0 publish: 18.2.1 (`f63fee2`, 1 commit,
11 files, released Sep 30) is a single-purpose compatibility release —
dptgreg's third-party **Freaky Frankenstein 5.4 Internal States**
SillyTavern preset (+ FF5 Regex 3.0) added to the desktop's preset system:
preset selector in Character Chat, its SillyTavern variables,
history-depth modules, internal-state continuity, collapsible state
panels, dialogue styling and graphics; in World Play only compatible
preset modules run while Horde's canonical clock/rules/inventory/quests/
NPC state stay authoritative (incompatibles marked in Fine-Tune and
excluded from context estimates); Virtual Humans excluded by design.

**Port decision: nothing to port.** The mobile build has no preset /
modular-prompt subsystem — the character carries a plain `systemPrompt`,
macros are the fixed seven ({{char}}/{{user}}/{{name}}/{{personality}}/
{{description}}/{{scenario}}/{{persona}}), context is a single message
count, and worlds carry only Horde's own canonical `gameRules.modules`.
The two clauses that map to existing mobile behavior are already satisfied
by construction: canonical state stays authoritative in worlds, and the VH
prompt has no preset slot at all. Bundling the preset would also mean
redistributing third-party content (upstream records the author's archive
+ source sha256 in THIRD_PARTY_NOTICES), and the upstream README steers
the full FF default toward ~32k-context models with ~4k output — beyond
the phone build's Horde budget (maxTokens ≤ 2048, context ≤ 120
messages). 18.2.1 carries no bug fixes, so there is no parity urgency.

The *idea* was built natively as **v1.13.0** — see that entry: per-
character internal state (mood/intent/flags), a hidden `<state>` block
the model updates every reply, a collapsible strip at the top of the
chat, off by default, VHs excluded. No third-party content.

---

---

---

## v1.39.5 - the task ledger folds (2026-10-20)

On a phone, two or three open quests made the world HUD's inline task list
swallow half the screen. The ledger now lives in its own block BELOW the
head row (location, clock, coins stay put), with an "N tasks" pill that
folds and reveals it. The choice persists WITH the run (run.hudTasksOpen -
this run's pocket, not a global), so his phone stays readable across
sessions. Old runs default open; done quests never weigh in; correct-state
stay in the head. The old task prefix string is unchanged (`tasks: ...`),
so v1.22-era HUD suites still pass word-for-word. Suite:
`tests/worldfold-test.js` (20 checks).

## v1.39.4 - worlds learn the player's name (2026-10-20)

World runs previously knew only the picked LIFE ("The player begins as:
Guild hopeful") - the referee never saw who you actually are. `HW.start`
now accepts the effective identity ({name, persona} from settings - the
switch handle the personas screen already swaps in place) and FREEZES it
into the run at start, like the life and the class: later persona swaps
abroad never rewrite a run mid-flight. The referee prompt layers it above
the life ("The player is Ramiros... Narration stays second person, but
named characters know and use the name" + the persona blurb itself), and
old-shape runs prompt exactly as before. Also shipped same-day on the
workspace: `tools/verify-world.js` - the 19-check authored-world validator
(real HW.parse gate + reference integrity), and the worked example it
grew from — an Azarinth-Healer-inspired draft world, pruned 2026-10-24. Suite:
`tests/worldpersona-test.js` (10 checks, incl. regression guard).

## v1.39.3 - a way home from tinkering (2026-10-20)

The Generation settings screen gains a "Reset to defaults" button at the
foot of the page. It restores exactly the nine keys that screen owns -
temperature .85, max reply length 400, top P .95, context 40, plus the five
behaviour toggles - behind one confirmation. Provider, API key, model,
personas, theme and everything else stay precisely put: the source of truth
is `Store.generationDefaults()` (nine keys from the DEFAULTS table,
re-composable, never aliased). Suite: `tests/genreset-test.js` (19 checks -
scope, confirm guard, and a live tinker-reset-and-survive round in the vm
harness).

## v1.39.2 - speech picks its color (2026-10-19)

The v1.39.1 speech span now carries ONE dedicated color - warm amber gold
(`--say: #FFB454`) - fixed across every theme (theme palettes may not recolor
the voice). Picked live from a four-way rendered A/B/C/D
preview (`say-colors.html`, pruned 2026-10-24); the two other spacing tweaks from v1.39.1 (upright,
heavier) stay. Suite grew to 15 checks.

## v1.39.1 - spoken words step out of the narration (2026-10-19)

The renderer now wraps dialogue (straight `"..."` and curly smart quotes) in
a `<span class="say">` inside every bubble, and one CSS rule lifts spoken text
out of the italic narration: upright, heavier, and warmer through the theme's
accent tint. Apostrophes inside speech ride along (they are `&#39;`, not
`&quot;`), unmatched quotes mark nothing, code fences are untouched, and
emphasis still works inside speech. Tests: `tests/saybubble-test.js` (13
checks). The rendered preview that judged the contrast (`speech-preview.html`) has been pruned.

## v1.39.0 - eight small chat powers, one release (2026-10-18)

A sweep across the single most-lived-in screen of the app. All additive, all
migrating cleanly from v1.38.x sessions (new fields default off/absent).

**A. Find, pin, tidy.** The chats list gains a search box (every word must be
found in the character name, chat title or memory summary - query `night blue`
finds chats owning both). Chats can be **pinned** (they ride above the rest,
newest-first inside the pin pile) and **archived** (tucked away behind a
"Show archived (N)" row - nothing is deleted). Pin/archive chips mark their
holders in the list; manual renames set `titleAuto:false` so the app never
overwrites a name you chose.

**B. Take chats with you - both ways.** The chat menu's Export opens a
two-way sheet: "For reading (.txt)" is the old prose transcript; "Backup
(.json)" emits a `.hordechat.json` (kind-tagged, `k:"hordesession", v:1`)
holding title, memory, facts and every message. The chats screen's Import
button reads such a file back as a brand-new session under a character you
pick (import always creates, never overwrites); the payload kind is
validated up front.

**C. A chat may lean local over its character.** "Chat settings…" in the
session menu carries temperature, max-reply-tokens and a per-chat style note.
These are the most local generation layer (chat over character over global
defaults): an empty field defers downward, a filled one wins. The style note
joins any one-off generation note in the prompt.

**D. Rerolls compare and can be steered.** The alternate-reply swipe row now
shows each alternate's word count, and a new 📝 chip on the assistant action
row asks "Steer the reroll" - the answer rides that generation only as a
reroll instruction.

**E. Say it with a photo.** A paperclip in the composer stages a picture:
it is downscaled to 640px through the existing `normalizeImage`, then you
write the caption the character actually *reads* (the honest pixel-to-words
translation). The message stores `image` + `imageCaption`; prompt history
decorates it `[photo: caption]`, so the text model sees what was meant, not
opaque binary. A photo alone is a complete send (no text required).

**F. Every reply can be heard.** A Listen chip on every assistant message
reads the reply with the platform's own speech engine (works offline; text is
stripped of markdown first, `Views.speechText`). One voice at a time, a
second tap stops it, and navigating away or switching chats always silences
speech (`App.stopSpeech`).

**G. The health sheet.** "Chat health" totals what the chat is spending:
message/reply counts, average reply length, rerolls spent, messages since the
last memory write (against the memory cadence), and an estimated prompt
weight in tokens (~chars/4 of memory + facts + the rolling window). Pure
`App.chatHealth` for tests.

**H. Chats name themselves.** After three full exchanges, an untitled chat
gets exactly one tiny one-shot title call (`API.generateFree`, ≤5 words) and
saves it with `titleAuto:true`. Failures are silent - a title is a nicety,
not an availability problem - and user-chosen names are never overwritten.

Tests: new suite `tests/chatwork-test.js` (39 checks, A-H, vm-sandbox +
fakeIDB; loadCoreLite carves `App.chatHealth`/`App.maybeAutoTitle` out of
app.js so the pure helpers run for real). Full battery: 47 suites, zero
failures.

## v1.38.1 - the honest budget: the AI world-creator vs the 512-token wall (2026-10-18)

The real-model quality pass (bench rig: `tools/ai-world-bench.cjs`, runs the app's own
prompt strings live against Horde models, judges the answers) found a production-fatal
bug hiding behind the "each under the Horde's 512-token anonymous limit" comment: the
three-request flow's asks had drifted to 480/700/800, and the Horde **rejects anything
over 512 without kudos** - proven live ("Due to heavy demand... requires kudos").
Anonymous players could never finish a world draft; every run died at part 2 of 3 with
a queue wait and a kudos error.

- The AI world-creator is now **five small bounded requests, every one at most 480
  tokens**: the places, the people, the referee, the ways in (lives, quests, stats),
  and the book and the bent (skills, classes, lore). Same stop-on-failure semantics,
  same assemble -> parse -> save chain, button says "Create (5 requests)". The referee,
  the ways in and the book merge into the same single rules tape the old three-part
  machine knew, so HW.parse/assemble is untouched.
- Each ask echoes a tiny **example object** of the exact one-line shape it wants back
  (built with JSON.stringify, no quote soup) and pre-anchors the output ("Answer with
  ONE JSON object only, first and last characters curlies"). All spec text demonstrates
  quoted identifiers - an early bones draft died copying bare `id:origin_main` style.
- `API.parseAiJson` gained a deterministic **salvage pass** after the direct attempts:
  several top-level objects in a row (one entity each, a live-model pathology) are
  closed by brace depth, parsed, deep-merged by key; a single clean chunk beats
  nothing when the model writes one good object and then commentary or a truncated
  echo; junk bracket endings get trimming retries. Applies everywhere aiJson is used,
  not just world creation.
- Live bench validation, anonymous Stheno class worker (the realistic anon target):
  all five stages produce structurally clean, playable output (4 connected places, 2
  major people with schedules, referee prompt, 1-2 walk-in lives with stats, skills
  catalog, classes left empty when the model judged the world wouldn't wear them,
  concrete one-word lore keywords). Model-style flake modes catalogued: pretty-print
  budget burn, "Here's how you can add more locations" tutorial slop, multi-object
  distribution, repetition past the close, blank replies on some worker families -
  the app surfaces them as "press Create to try again", never a partial save.
- The bench tool stays in the repo: `node tools/ai-world-bench.cjs "<idea>" <model>
  <outdir>` / `--print-only`. It lifts the ask expressions straight out of app.js so
  the bench can never drift from what the phone sends.

## v1.38.0 — Classwork: the world asks what you're good at (2026-10-18)

The classless shelf is off the waiting list (authored-worlds gap #18,
parked on the record, requested today). New format keys, all optional:
`skillsCatalog` (trainings with the stat they lean on) and `classes`
(archetype bundles: statOverrides, starting skills, obligations,
outfit). At begin, a world that declares classes asks after the life is
chosen - every row says what the class brings, and "No class" is always
a legitimate door; plain worlds pass straight through unchanged. Runs
record `classId`, `className`, and `skills: {id: level}`. The referee
can teach: `[[skill:Rudderwork]]` levels the training in the ledger,
one level per lesson, five is mastery, lessons past mastery land as a
line saying so - and the catalog is the only syllabus (unknown skills
are rejected with a reason, same table as the other tags). Checks gain
`skill`: a named check attached to a catalog skill counts the player's
level into the roll ("+1 (Lockpicking)"), known trainings tip the dice,
unknown ones withhold nothing - a bonus, never a penalty. The ledger
line in buildPrompt names the class and trainings, so prose and
catalogue agree; the book's viewer got a Classes page (no secrets
involved); assemble() carries both keys, and the AI author's rules
draft offers them (with explicit permission to say: this world would
not wear classes).

Engine-first as always: hordeworld-test +29 (parse/assemble keep the
keys, class-topped stats with clamps, quests+outfit from both origins,
seed-matched dice differing by exactly the level, mastery caps, catalog
rejection, the ledger line), new suite worldclass-test (14: the begin
sheet for classed worlds, the no-class door, many-lived chains into the
class gate, plain worlds never quizzed, saved-run payloads),
worldlore-test +3 (the classes page, no page when no classes),
aicreate-test +3 (assemble carries both keys; the draft offers them).
Git house note: the local main pointer reverted mid-turn again - the
commit was staged **mixed** on top of origin/main instead of rebased on
the stale pointer, so no surprise rebase conflict sweep this time.
Full battery: **46 suites, 1627 checks, 0 failed**.

APK `HordeStudio-v1.38.0.apk` — 359,779 B, sha256
`a3dae432e8d400f0b8b294e1f7727391f5bfaeaf06762c40c05c60807ede86b9`;
in-APK verified (VERSION 1.38.0 / CACHE v64 / aapt code 77 / the
skillDef, worldClasses and skillsCatalog strands present). The web
channel serves 1.38.0 (rev `97344824a144`) — "Check for update" on the
phone picks it up, no reinstall. Published 2026-10-18.

Bumps: 1.38.0 (minor), apk code 77, sw cache v64. Next: v1.38.1 - the
AI-creator quality pass against a live model (the second half of
today's request).

---

## v1.37.0 — The open book (2026-10-18)

The lore series closes with the reader's chair (gaps #5, #6 and #7 of
the lore analysis). The world viewer — the eye button on any
installed or catalogue world — now shows **the known book**: every lore
entry with its keywords and what it says, *except* secret-gated entries,
which stay sealed forever: no content, but the hinge named (a task
reaching «...», or the witness whose presence opens it), so a peek
teaches the mechanism without printing the spoiler. An entry whose
keyword the world's own text never says gets a quiet "may go unheard"
hint — the dead-key lint, honest as a hint because a player can still
type anything (HW.deadKey: corpus = places and exits, people, factions,
ways in, plans, opening, and the OTHER entries, matched with the same
word edges play uses). Character-side lore injection gains the world
side's byte budget: the pile stops at 1536 bytes with first-come order
kept, and one fact may still exceed it alone. That closes the lore
series: memory that remembers (v1.36.0), words with edges and books
that arrive written (v1.36.1), and now a book you can trust without
being spoiled (v1.37.0).

New suite worldlore-test (15: sealed content never, hinges named, gates
labelled, dead-key hinted, empty book hides the section), aicreate-test
+3 (budget pile stop at 2×600, latecomer waits, lone 2000-char floor).
Full battery: **45 suites, 1618 checks, 0 failed**.

APK `HordeStudio-v1.37.0.apk` — 355,683 B, sha256
`367616d0e6f9f5d5c2181f68ed207e5b54a1961359d64533298d5a7e860377bf`;
in-APK verified (VERSION 1.37.0 / CACHE v63 / aapt code 76 / the
deadKey, open-book and char-budget strands present). The web channel
serves 1.37.0 (rev `81413b072b18`) — "Check for update" on the phone
picks it up, no reinstall. Published 2026-10-18.

Bumps: 1.37.0 (minor), apk code 76, sw cache v63. The lore series is
complete.

---

## v1.36.1 — Words with edges, books with spines (2026-10-18)

Second fold of the lore series (gaps #3 and
#4 of the lore analysis). **Keywords know their own edges now.** The world matcher no longer
treats a substring as a sighting — "bell" stays quiet for "labelling",
"mark" for "market" — while a bare plural keeps working ("gossip" still
finds "gossips"): the good half of the old rule kept deliberately
instead of by accident. The match is a regex built at trigger time
(match-time only; stored keywords untouched), the >2-char floor stands,
and a multi-word key must meet its whole self. The character-side
lorebooks learned the same rule, minus a floor they never had — word
edges already blunt the short-key risk. **The AI author drafts a book
now.** The third draft (the rules) asks for 3–5 lore entries whose
keywords will really come up in play — a place name, a family name, an
artefact, never a word hiding inside a longer word — and assemble()
finally carries `lorebook` through to parse, gates (npc/faction/secret)
intact. A created world arrives with a living book instead of an empty
one.

hordeworld-test +10 (labelling/market false positives, plural carry,
multi-word and punctuation keys, the floor, repeat-outranks),
aicreate-test +6 (assemble carries the book with gates, char-side word
edges through the real buildChat, and the draft asks for it). Full
battery: **44 suites, 1560 checks, 0 failed**.

APK `HordeStudio-v1.36.1.apk` — 355,683 B, sha256
`2779ca70e376b3e965996c3799859199308af1c73f57e3106db5770b1a950c5d`;
in-APK verified (VERSION 1.36.1 / CACHE v62 / aapt code 75 / the
edge-matcher and lorebook-draft strands present). The web channel serves
1.36.1 (rev `18622dc9a411`) — "Check for update" on the phone picks it
up, no reinstall. Published 2026-10-18.

Bumps: 1.36.1 (patch), apk code 75, sw cache v62. Next: v1.37.0 "the
open book" — the lore browser in the world viewer (secrets sealed), the
character-side byte budget, and the import-time dead-key lint.

---

## v1.36.0 — Recall: the story remembers itself (2026-10-18)

First cut of the lore series (the map lives in the lore analysis (`lore-aspect-analysis.md`, pruned 2026-10-24)):
a saved world run knew only its ledger and its last twelve messages -
two hours in, every earlier beat was gone. Two quiet mechanisms now keep
the past alive. **World memory:** on the persona-chat cadence (autoMemory,
every N turns, the same settings) the run asks the model once for a
strict-JSON {summary, facts} - dice verdicts and tag mechanics explicitly
excluded - and the next prompt carries it as "Story memory", prose
subordinate by instruction to the ledger above it. The hook is
fire-and-forget in commitTurn, so a memory pass can never hold up or
break a turn; the write-side (HW.memoryDue / HW.applyMemory) is bounded
(1500-char summary, 12 deduped facts) and an empty pass does not burn the
cadence marker. **Lore recall:** the trigger text is now the player's
line plus the last exchange's referee reply - "Tell me more" about a
place the referee just named finally surfaces its entry - and a fresh hit
lingers warm for two turns (loreFired, pruned after three) inside the
existing byte budget, so a conversation can chase a fact without
re-uttering the keyword every line.

hordeworld-test +21 (cadence / write-side bounds / the prompt carries
memory labelled / window / linger-then-expire), aicreate-test +3
(summarizeWorld: world-flavoured transcript, ledger-off-the-menu
instruction, noisy output still parses). Full battery: **44 suites,
1544 checks, 0 failed**.

APK `HordeStudio-v1.36.0.apk` — 355,683 B, sha256
`83a8e0ecd00bf39ae3ac251bbc358f1a95249dfdcb48da7f400b13a75e37896f`;
in-APK verified (VERSION 1.36.0 / CACHE v61 / aapt code 74 / the
summarizeWorld, Story-memory and loreFired strands present). The web
channel serves 1.36.0 (rev `8769c5ea717b`) - "Check for update" on the
phone picks it up, no reinstall. Published 2026-10-18.

Bumps: 1.36.0 (minor), apk code 74, sw cache v61; the series continues
with v1.36.1 (word-boundary keyword matching, the AI author drafting a
lorebook) and v1.37.0 (the lore browser in the world viewer, secrets
sealed).

---

## v1.35.1 — Faces in the world chat (2026-10-18)

Day-after report from play: "Persona avatar and world avatars don't show
in authored world chat." True: worldBubble hard-coded initials into both
sides of the thread and never looked at either face - v1.30.0 had covered
cards and the status sheet, v1.31.0 the persona chat, and the thread
itself slipped through the seam between them. The fix mirrors
messageHtml's semantics exactly: the referee bubble wears the world's
banner, the player's bubble the active persona's photo when it has one,
initials stand in when a face was never set (never an empty <img>).

worldavatar-test gains section F: banner on the referee side, persona
photo on the player side, and both fallbacks asserted against a
bannerless world and a photo-less persona. Full battery: **44 suites,
1520 checks, 0 failed**.

APK `HordeStudio-v1.35.1.apk` — 351,587 B, sha256
`1254b6870f72c4ab80dd37e77498a0d239b0719743103a624bb74fc71c1ba279`;
in-APK verified (VERSION/CACHE v60/aapt code 73 + 1.35.1, both avatar
paths present in views.js). The web channel carries the fix - avatar
rendering is pure web code, so "Check for update" on the phone picks it
up without a reinstall. Published 2026-10-18.

Bumps: 1.35.1 (patch), apk code 73, sw cache v60.

---

## v1.35.0 — Worn words, open books (living-world pack, 4 of 4 — series complete) (2026-10-18)

Final plank of the gap series. Three changes that give breadth: the
equipment module becomes real, the AI world author stops drafting thin
worlds, and every world — installed or merely offered — can be read
before anyone lives in it.

### What changed

- **Equipment: carried vs worn.** Worlds that switch the module on and
  declare slots (array or {slots:[...]}) get [[equip:SLOT:ITEM]] and
  [[unequip:SLOT]] under the ledger's discipline: equips move the thing
  from pockets to slot (what you do not carry, you do not wear), a full
  slot swaps rather than clobbers, one-slot tables forgive the shorthand,
  empty unequips and unnamed slots are told off in prose that names the
  slots. An "Equipped:" line rides the state block in declared slot
  order, the grammar teaches the tags only at equipped tables, HUD chips
  and a proper Equipment corner of the status sheet show the kit, and old
  runs grow the pockets for worn things quietly.
- **The AI author drafts lived-in worlds.** The second draft now knows
  the place ids and gives every person a home and a 2–4-stop day with
  real rooms; factions come with goals. The third draft can name task
  seeds (startingQuests), goal programs (schemes with ordered steps), a
  stat registry (3–5 tracked numbers), stat overrides + obligations +
  outfit on the lives, a non-flat start time, and the scene cap. The
  three-part budget grew with the shape (700/800 tokens) and assemble()
  passes the new pieces through. What the model returns is what the v1.32
  truth pack now knows how to honor - the plumbing was built first, on
  purpose.
- **Every world is an open book.** A ✧-no, an eye chip on every installed
  world and every catalogue offering opens a read-only summary: the clock,
  the systems, every place, every person with their want and their day,
  the factions, the lives, and an honest under-the-hood count. Peeking at
  a catalogue world parses it without saving; peeking is the same truth
  the referee runs on. The catalogue (worlds/authored.json) continues as
  the single index of what ships - one fetch, shared by the offer, the
  install, and now the peephole.

### Verification

hordeworld-test: slots order/gating, equip pocket→slot ledger lines,
swap semantics, state line, grammar gating, all five refusal shapes,
one-slot shorthand, normalizeRun backfill; peek-bundled happy path plus
unknown-id rejection, inside the install flow. aicreate-test: the whole
rich schema (schedules + home, goal programs, stat registry, scene cap,
lives that start lived) driven through assemble→parse→start, and the
ask itself asserted against app.js (schema keys, placeIds, budgets).
worldstatus-test: Equipment corner with both empty and module-off
states; the summary viewer against the real fixture (clock line, days,
counts: 23 places · 8 people · 6 factions · 14 ties). Full battery:
**44 suites, 1516 checks, 0 failed**.

APK `HordeStudio-v1.35.0.apk` — 351,587 B, sha256
`851925e1789c144574f19e3f4224c585e03b0d0872b65bb0255d615836db43f5`;
in-APK verified (VERSION/CACHE v59/aapt code 72 + 1.35.0, all feature
markers, incl. the new eye icon). The v1.34.0 APK was dropped; release
keeps its copy. **Published 2026-10-18** under the standing series
go-ahead - the four-version plan from that gap analysis
is now complete, all additive.

Bumps: 1.35.0 (minor), apk code 72, sw cache v59.

---

## v1.34.0 — The dice are the world's own (living-world pack, 3 of 4) (2026-10-17)

Third plank: gameRules.dice, zeroHpMode and the conditions module stop
being parsed-but-decorative and start governing play. Everything is
read off the authored table; nothing was invented.

### What changed

- **The dice table is honored.** defaultDifficulty becomes the DC a
  check falls back to when it declares none (Policy Panic: 11, said
  once in the rules); modifierMode "per_stat" makes a named check
  inherit its stat's authored fixedModifier from the sheet (only
  numbers the world actually wrote - normalized curves remain the
  author's job); dice.criticals turns an all-max roll into a critical
  success that beats any DC and an all-one into a critical fumble that
  fails any roll, marked in the check line. Tables that never opted in
  just honor the numbers - criticals are opt-in, never imposed.
- **The floor means something.** Worlds that switch the health module
  on AND name vitalStatId get the zeroHp flow: at or below zero the run
  is downed ("the next scene begins from consequences, not game over -
  take their agency, never their story"), back above it they are on
  their feet again; the ledger narrates both transitions. The vital
  stat carries a ✧ in the referee's readout and on both sheets.
  Half-declared health (Policy Panic: module off, empty vital id) stays
  decor - the comedy's stats can dive without consequence.
- **Conditions are a system, not a tag graveyard.** [[condition:NAME]]
  / [[clear:NAME]] at tables that switched the module on (deduped,
  case-insensitive, clear-of-nothing told off, module-off refused rather
  than dropped); the grammar line teaches the tags only when the module
  is on; the state block lists them; both sheets show them (compact
  chips + a full Conditions corner in the status sheet) and the Downed
  banner sits by the clock. Old runs grow the new fields quietly.

### Verification

hordeworld-test gains the three blocks: dice (fallback DC in words,
branch landing, seeds found via the exported PRNG for natural-max and
natural-one, opt-out world, per-stat modifier and its mode gate),
conditions (dedupe, clear by case-insensitive name, refusals, grammar
gating, state line) and the floor (vitalStat requiring both halves,
downed/up transitions with ledger lines, the ✧ mark, the no-health
world unaffected, normalizeRun backfill). worldstatus-test gains sheet
coverage (Conditions corner with its kind empty state, module-off
absence, vital mark, Downed banner). Full battery: **44 suites, 1477
checks, 0 failed**.

APK `HordeStudio-v1.34.0.apk` — 347,491 B, sha256
`b3018156dd0c0ca93dc68f7b130e20fe223b54f7997f685a8353cd98ebcf34eb`;
in-APK verified (VERSION/CACHE v58/aapt code 71 + 1.34.0, all feature
markers). The v1.33.0 APK was dropped; release keeps its copy.
**Published 2026-10-17** under the standing series go-ahead.

Bumps: 1.34.0 (minor), apk code 71, sw cache v58.

---

## v1.33.0 — The world moves without you (living-world pack, 2 of 4) (2026-10-17)

Second plank of the approved plan (after the v1.32.0 truth pack): the
off-screen pulse and standing with consequences. Still no invention -
everything on the wire comes from the authored files.

### What changed

- **The world ticks.** `worldAgent` is parsed and normalized
  (`{enabled, intervalTurns}`; enabled is opt-out, interval defaults to
  15). On every turn that lands exactly on the interval, the referee's
  brief gains one line of off-screen momentum ("Off-screen, the world
  has moved: …") and a nudge to weave it in as background. buildPrompt
  stays pure: the beat is a pure function of the turn number.
- **Goal programs surface and advance.** `goalPrograms` parse to
  `{name, actor, steps[]}`; the state block always names what the world
  is working toward ("…now: 'whispers from corporate'"), advancing one
  step per landed beat and pinning on the final step once the program
  runs out - the deterministic world does not invent endings. Worlds
  without programs beat through their factions' own goals instead,
  rotating one per beat so each breath says something different
  (Policy Panic: six goal-bearing factions, a different agenda every
  18 turns).
- **Standing has consequences.** New ledger tag `[[rep:FACTION:±N]]`
  (id or name, zero is not a change, unknown factions told off, per-turn
  deltas obey the same ±bound as stats, the score itself clamps ±100).
  The state block now shows "Standing: The Switchboard +4; …" (up to 4
  entries), and the ledger-V2 rules explain the tag with the world's own
  faction ids. The starting life's `factionReputation` seeds the ledger
  as before - now it visibly continues from there.

### Verification

New hordeworld-test section ("off-screen"): pulse math (tick/multiples/
off-by-one/turn-zero), agent parsing (absent/disabled/default interval),
goal-needle progression and pinning, beat text rotation across the
fixture's six goal-bearing factions, rep-tag ledger behavior (seed from
the life - policy-panic's new hire starts `fac_frontdesk:5`, id vs name,
accumulation, zero-silent, unknown-rejected, ±100 clamp) and the
Standing/goal lines in the state block. Full battery: **44 suites,
1443 checks, 0 failed** (typing+update re-run after the by-now-routine
post-boundary dep wipe).

APK `HordeStudio-v1.33.0.apk` — 347,491 B, sha256
`ea67e25d1d4a26132173efaa7b0e055544706da3745e35161000cd620bc69161`;
in-APK verified (VERSION/CACHE v57/aapt code 70 + 1.33.0, all feature
markers). The v1.32.0 APK was dropped; release keeps its copy.
**Published 2026-10-17** under the standing series go-ahead.

Bumps: 1.33.0 (minor), apk code 70, sw cache v57.

---

## v1.32.0 — The world you are looking at (the living-world truth pack, 1 of 4) (2026-10-17)

### From research to roadmap

"Research the concept for authored worlds... what does it need to be
better... closer to the initial concept" produced the authored-worlds gap analysis
(`authored-worlds-gap-analysis.md`, pruned 2026-10-24): the .horde_world format is a
living-world spec (schedules, goal programs, faction state, an off-screen
agent tick, weather/seasons, full starting lives), and the APK parsed
most of it away or left it unread (grep-verified zeros for schedule,
goalSteps, statOverrides; relationshipsFor exported with zero callers).
"Start in the order you decided" began the plan: v1.32.0 truth pack →
v1.33.0 pulse+standing → v1.34.0 RPG depth → v1.35.0 breadth.

### What changed (all read-side, no new tags)

- **Schedules honored.** The parser keeps `entity.schedule`; a
  `scheduleActiveAt` resolver (weekday/weekend/named days, "governs
  until the next entry") drives "who is actually present" — the single
  most-violated upstream covenant. Present NPCs also get a
  "should be: <activity>" line so the scene is true to the hour.
- **Relationships in the prompt.** Present NPCs bring their strongest
  three ties ("Denton ↔ Eli: desperate for approval (51)");
  `relationshipsFor` finally has a caller.
- **Started lives actually start like the life.** statOverrides apply
  (clamped; a world's `max: 0` reads as "no cap" — the data's own
  convention for currency); obligations and `startingQuests` arrive as
  open tasks the ledger can complete by name; socialRank/legalStatus
  become the identity line; the authored outfit is the "Wearing" state.
- **Place texture.** Authored danger/prosperity reaches the referee
  as-is ("Referee texture: danger 8, prosperity 58 of 100"), no invented
  thresholds.
- **Seasons.** Worlds declaring a calendar get "Season: Maplebridge
  civic year · early spring · day 1" in state and on the status sheet —
  from the run clock, no live weather on the phone.
- **Prompt budget foundation.** A played NPC (name in any past reply)
  downgrades from full dossier to a ~200-char synopsis; the location-id
  roll-call obeys `kernel.sceneLocationLimit` (current + reachable
  first, "+N more"); validation keeps the whole map either way.
- **Status sheet** gains Season / You are / Wearing rows.

### Verification

New assertions in `hordeworld-test.js` (schedule math on the real
fixture's 6-entry days, presence/activity/relationship lines, texture,
life application incl. the cash `max: 0` no-cap convention, seeded-quest
completion, synopsis-vs-dossier, scene-cap roll-call) and
`worldstatus-test.js` (sheet rows). The classic "starting a run" block
was re-pinned to the life now honored (performance 40, 3 obligations,
35 after -5, 4 tasks after one more). Full battery: **44 suites, 1414
checks, 0 failed** (typing+update re-run after the nth boundary dep
wipe — system libs this time; install-deps cured it).

APK `HordeStudio-v1.32.0.apk` — 343,395 B, sha256
`434b8f9a6f3b1feaaf37b7d1d0e740d4e7a7e466dc4c2f36992dc02642fd0383`;
in-APK verified (`VERSION = '1.32.0'`, sw `horde-studio-v56`, aapt
badging code 69 / 1.32.0, all feature markers present). The superseded
v1.31.0 APK was dropped (release asset retains its copy).
**Published 2026-10-17** under the standing series go-ahead.

Bumps: 1.32.0 (minor — feature), apk code 69, sw cache v56.

---

## v1.31.0 — Personas get a face (2026-10-17)

### The ask

"Personas should have the option to import a photo for the avatar."

### The shape

A persona now carries its own photo. `avatar` lives on the persona
record — never in settings — so each identity keeps its own face, and
switching still swaps only name and text. Old installs need no
migration: a persona record without the key simply reads as no photo.

- **Import** — every persona row on the personas screen gained a thumb;
  tap it to pick a picture, and a small × removes a set photo. The
  picture goes through the shared image normalizer before IndexedDB —
  the same 512px diet as card avatars and world banners, so a 12 MP
  phone photo never becomes megabytes of base64.
- **Where the face shows** — the persona row itself, the identity-bar
  chip on Cast and Chats, and the player's own chat bubbles (they had
  an avatar slot all along; it only ever rendered initials). The
  default identity (no persona selected) and personas without a photo
  keep initials everywhere.
- Editing stays smooth: the thumb and the remove dot update in place
  instead of re-rendering the screen, so the name/text fields never
  lose the caret.

### Verification

New suite `personaavatar-test.js` (19 checks: rows, chips, chat
bubbles, the avatar helper, every fallback) plus persona-record checks
in `persona-test.js` (field shape, round-trip, pre-avatar records, the
avatar-never-in-settings contract). Full battery, 44 suites:
**1371 node checks, 0 failed.**

APK `HordeStudio-v1.31.0.apk` — 343,395 B, sha256
`00025fff7a6bf996871f8d7b740fe8540538983022d0e4fe434b1e51475cd379`;
in-APK bundle verified: `VERSION = '1.31.0'`, sw `horde-studio-v55`,
aapt badging versionCode 68 / versionName 1.31.0, avatar field +
row/chip/bubble wiring + pavat styles all present. The superseded `HordeStudio-v1.30.4.apk` was dropped (the release
asset retains its copy). **Published 2026-10-17** on the user's go-ahead.

Bumps: 1.31.0 (minor — new feature), apk code 68, sw cache v55.

---

## v1.30.4 — The referee stops quoting its own rulebook (2026-10-17)

### The bug (on-device, reported 2026-10-17)

"Why does it always say who is with the player at the end of every
reply?" — a screenshot of The Elos Wayfinder, turn 1: the referee's
answer ends with a bare "- who is with the player" line.

### The diagnosis

The referee's tag-grammar line was the only one carrying an inline note:
`[[with:NAME]] [[part:NAME]] - who is with the player` — the note was
meant as documentation of what the two tags track. Models copied the
line into their replies: with real tags (the ledger strips [[...]] spans
in place, leaving the bare words behind) or, when nothing about the
party had changed, just the note on its own. The leftover is neither a
tag nor a planning/thinking line, so neither applyTags nor cleanReply
removed it; it surfaced in the story every turn, and once stored in the
run it went back to the model as history and was parroted again.

### The change

- **`js/hordeworld.js`, rules** — the grammar line is now just
  `[[with:NAME]] [[part:NAME]]`, like every other tag. What they mean
  is told in prose instead: the "Party" rule, hoisted out of the
  ledgerV2-only block so every world gets it.
- **`js/hordeworld.js`, `stripTagArtifacts`** — a line that is just the
  note (optional dash/bullet, optional trailing punctuation) is dropped;
  prose that merely mentions it, and anything the player typed, is never
  touched. Applied in three places: `applyTags` (the displayed and
  stored reply), `buildPrompt` (stored turns going back to the model as
  history), and `normalizeRun` (runs saved before the fix are scrubbed
  when they are opened).

### Verification

New checks in `tests/hordeworld-test.js`: the grammar line carries no
annotation (v2 and opted-out worlds), the Party rule is told to every
world, the tag-plus-note and the bare note both vanish from the reply,
mentioning the phrase inside prose is kept, stored notes never reach
the referee again, old runs are scrubbed on open, player lines are
never scrubbed. Full battery, 43 suites: **1346 node checks, 0 failed.**

APK `HordeStudio-v1.30.4.apk` — 339,299 B, sha256
`c1fdf82f360204144c1985298b0942802bb2023d8b19a5c36ee3e66b2110dd7a`;
in-APK bundle verified: `VERSION = '1.30.4'`, sw `horde-studio-v54`,
aapt badging versionCode 67 / versionName 1.30.4, grammar line clean,
Party rule and stripTagArtifacts present. The superseded
`HordeStudio-v1.30.3.apk` was dropped (release asset retains its copy).

Bumps: 1.30.4 (patch — on-device prompt fix), apk code 67, sw cache v54.

---

## v1.30.3 — The app finally understands OOC (2026-10-17)

### The question (on-device, reported 2026-10-17)

"Do the app understand ooc: out of character? Because it always seems not
to react to what's mentioned in an ooc: situation."

### The diagnosis

The app had NO OOC feature. An "OOC: …" line was sent to the model as an
ordinary in-fiction message, and three things made it look ignored:
(1) the default character prompt says "Stay in character at all times"
and forbids commentary — an active instruction against answering OOC;
(2) no prompt anywhere told the model what to do with an OOC note;
(3) on AI Horde, each answer may come from a different volunteer model,
so whatever a model guessed about the convention varied turn to turn.

### The change

- **`js/api.js`** — a standing `OOC_RULE` is now appended to the system
  prompt of every character chat, in both wire formats (chat-provider
  `buildChat` and Horde plain-text `buildPrompt`): if the player writes an
  OOC note (OOC:, [ooc], (ooc)), the character steps out and answers it in
  one short plain line, then returns to the scene exactly where it left
  off; the character never comments on OOC inside the fiction. `{{user}}`
  / `{{char}}` are substituted, and it applies on top of any custom
  system prompt.
- **`js/hordeworld.js`, `buildPrompt`** — the referee's rules gained a
  world-specific OOC rule: an OOC note is a direct instruction to the
  referee, not in-fiction speech — carry it out (time-skip, house rule,
  correction), continue the scene from the new state, never narrate the
  OOC itself in-fiction. (World runs also flow through `API.generate`, so
  they get the generic rule too — the two are consistent.)

### Verification

New checks: "both wire formats carry the OOC rule, names substituted"
(`cardhtml-test.js`) and "the referee is told OOC notes are direct
instructions, not in-fiction speech" (`hordeworld-test.js`). Full battery,
43 suites: **1336 node checks, 0 failed.**

APK `HordeStudio-v1.30.3.apk` — 339,299 B, sha256
`cb0f1500d839670e8c6e42aa05d7df0f0e4e8106d67a2710669c5e41985e2f45`;
in-APK bundle verified: `VERSION = '1.30.3'`, sw `horde-studio-v53`,
versionCode 66, the OOC rule in both api.js and hordeworld.js. The
superseded `HordeStudio-v1.30.2.apk` was dropped (release asset retains
the copy).

Bumps: 1.30.3 (patch — OOC understanding), apk code 66, sw cache v53.

---

## v1.30.2 — The referee stops pasting the whole sheet into the story (2026-10-16)

### The bug (on-device, reported 2026-10-16)

On the first turn of a heavy authored world ("The Lantern Marches", 64
hudConfig stats), the model's reply ended with the ENTIRE character sheet
pasted back as prose — "Time: Thursday 15:20 / Stats: … 64 lines … /
Money: 0 copper marks / Carrying: …" — appended to the scene, making the
story text unreadable.

### The diagnosis (model vs world)

The app feeds the referee a state block every turn
(`hordeworld.js: describeState`): `Time: …`, `Stats: …` (every hudConfig
stat), `Money: …`, `Carrying: …`, `Tasks: …`. The pasted text in the
player's reply matched that block **word for word, line for line** — it is
the referee's own bookkeeping block echoed verbatim into the answer, not
an app bug and not a double-applied state. Two things made it likely:
(1) the world declares a large sheet (64 stats), so the block is long and
tempting to "confirm"; (2) some models on turn one dump the current state
as a baseline before playing. The fix is a standing prompt rule.

### The change

- **`js/hordeworld.js`, `buildPrompt`** — the Rules block now tells the
  referee: the state given above (Time/Stats/Money/Carrying/Tasks) is for
  its own record-keeping; **NEVER repeat, paste, or restate it in the
  reply** — the player has the sheet for that; the reply is the scene only,
  plus the tags it needs.

### Verification

`tests/hordeworld-test.js` gained the regression check ("the referee is
told not to paste the state block back into the story"). Full battery,
43 suites: **1334 node checks, 0 failed** (1333 + the new one).

APK `HordeStudio-v1.30.2.apk` — 339,299 B, sha256
`41a9dae16b026c7d269ca91cc0561e21cad5e96bd6ef2aa205a54cffbce6ff86`;
in-APK bundle verified: `VERSION = '1.30.2'`, sw `horde-studio-v52`,
versionCode 65, the new rule in `hordeworld.js`, baked-in update address =
the Pages channel. The superseded `HordeStudio-v1.30.1.apk` was dropped
(release asset retains the copy).

Bumps: 1.30.2 (patch — on-device prompt fix), apk code 65, sw cache v52.

---

## v1.30.1 — The world's answer no longer leaves your words in the box (2026-10-16)

### The bug (on-device, reported 2026-10-16)

The v1.29.1 transaction rewrite changed when the world's input box gets
cleared. The old code cleared it the instant the player hit send; the
new code only ever RESTORED the text (on a failed turn) and never
cleared it on success. So a perfectly committed turn — the message in
the thread, the referee's answer arriving, the HUD updated — left the
player's words sitting in the input box, looking un-sent.

### The change

- **`js/app.js`, `App.worldTurn`** — clear the input box at the moment
  the words go into the thread (the original send-time behaviour). The
  transaction's failure paths already put the words back into the box
  when a turn fails or is stopped, so nothing is lost either way.

### Verification

`tests/worldturn-integrity-test.js` gained the regression check
("the input box is cleared once the turn commits" — 89 checks now); the
failed-turn sections already assert the words come BACK into the box.
Full battery, 43 suites: **1333 node checks, 0 failed.**

APK `HordeStudio-v1.30.1.apk` — 339,299 B, sha256
`12a6408ee93b4a1f3b2a1cc6ff87fe90d7797f94cf76e3ec82e049c80b4b1929`;
in-APK bundle verified: `VERSION = '1.30.1'`, sw `horde-studio-v51`,
the clear in app.js. The superseded `HordeStudio-v1.30.0.apk` was
dropped (release asset retains the copy).

Bumps: 1.30.1 (patch — on-device regression fix), apk code 64,
sw cache v51.

---

## v1.30.0 — Worlds keep their face (2026-10-16)

### The ask

"Worlds on the PC version have an avatar. The APK doesn't import the
avatar. Can you make it so it does?"

The PC version renders `world.banner` — one top-level image in the
`.horde_world` JSON — as the world's avatar: the library card's banner
and the world's DM-header face (a 🌐 fallback when absent). The mobile
import used to strip it: `banner` was in `MEDIA_KEYS`, and any
top-level `data:` URI went with it, so a 2.5 MB world arrived at about
50 KB of pure text and looked faceless on the phone.

### The change

- **`js/hordeworld.js`, `parse`** — `banner` is out of the strip list and
  is now kept, exactly one image: the world's face. Every OTHER
  top-level `data:` URI and the bulk media keys (`mediaAssets`,
  `_mediaManifest`, `visuals`, `presentation`) are still stripped, so a
  2.5 MB world still arrives small. A world without a banner gets a
  stable empty `banner` field.
- **`js/app.js`, `App.importWorld`** — the banner gets the same storage
  diet as card images (512px long edge, via the existing
  `normalizeDataUrl` canvas path, now exposed as
  `Views.dietDataUrl`) BEFORE the world is stored. Web-URL banners and
  anything undecodable pass the diet untouched.
- **`js/views.js`**
  - The worlds screen wears the face: installed-world cards and
    in-progress run cards (a run card shows its WORLD's banner) get the
    avatar box — image when there is one, initials when there isn't.
  - The run's status sheet opens with the world's face and name, the
    same banner the PC version shows in the world header.
  - `avatarHtml`'s src was already attribute-escaped; banners from
    imported files are safe.
- **`css/app.css`** — `.ws-head` (the sheet's face row).

### Verification

`tests/worldavatar-test.js` (new, 23 checks): a bannered world parses
with its banner byte-for-byte while every other top-level data: URI and
the bulk media keys are still stripped; unknown keys still pass through;
a bannerless world gets the stable empty banner; the import path stores
the banner (dieted on a real device, pass-through in the bare sandbox),
says so in the toast, and keeps web-URL banners untouched; the worlds
screen shows the banner on installed and in-progress cards and initials
for bannerless worlds; the status sheet shows the face (or initials)
and keeps its sections; and the banner survives parse → JSON → parse
and an IDB reload. The two legacy "banner is dropped" assertions in
`hordeworld-test` now encode the stable-empty shape. Full battery, 43
suites: **1332 node checks, 0 failed.**

APK `HordeStudio-v1.30.0.apk` — 339,299 B, sha256
`cc4660e04770e65b052d4a6c94792bc69f9ce445302faff28f22de5321d6b7b1`;
in-APK bundle verified: `VERSION = '1.30.0'`, sw `horde-studio-v50`,
`dietDataUrl` in views.js and app.js, the banner keep in hordeworld.js,
`.ws-head` in app.css. The superseded `HordeStudio-v1.29.1.apk` was
dropped (release asset retains the copy).

Note: worlds imported BEFORE this version have no banner to show —
re-import the file and it gets its face back.

Bumps: 1.30.0 (minor — user-visible feature), apk code 63, sw cache v50.

---

## v1.29.1 — Worlds: a turn is a transaction (2026-10-16)

### The bug (P1, data integrity)

`App.worldTurn` ran `HW.applyTags` on the **live** run to judge the first
model reply, then `finishTurn` ran it on the **same** live run again.
Every clean turn double-applied its tags (a `[[clock:+5]]` became +10);
on a repair the draft's effects — the player never saw that reply — were
already persisted, and the repaired answer was applied on top of them.
The dice seed could advance for a check the player never saw. The same
screen could not undo what had happened: the Correct-state screen had no
way to remove a task, and no way to shift the clock. Meanwhile the Horde
answered with model output that the thinking filter could not see — a
scene, a divider, `Self-Correction Check: …`, `Ready to output.` — and
the planning trailer was saved into the story along with the scene.

### The change

- **`js/hordeworld.js`**
  - New `cloneRun` (a `JSON.parse(JSON.stringify(run))` deep copy — the
    old Android WebViews have no `structuredClone`) — the transaction's
    unit: candidates are judged on copies, the live run is only ever
    written by one final, validated answer.
  - New `validateReply(world, run, playerText, raw)`, run BEFORE any tag
    is parsed: an empty answer, a reply containing a code block, a reply
    that ends in a planning trailer (`Self-Correction Check` / `Ready to
    output`, matched only when they START a line — a story line merely
    containing the words is prose), a reply with no scene in it, or a
    near-verbatim repeat of the opening (turn 0) / the referee's last
    line (token containment ≥ 0.8) is not a turn; the reasons are safe to
    show the player.
  - New `preflightChecks(world, applied)`: a `[[roll:…:check:NAME]]` for a
    check the world has no definition for is refused BEFORE the turn
    commits — not after the die has already been rolled and the seed
    consumed.
  - `applyTags`: on a validating (v2) world an unknown bracket command is
    refused and kept out of the story instead of left visible (a typo or
    the model's private bookkeeping); a world that opts out with
    `ledgerV2: false` keeps the old leniency.
  - `correctState`: new `removeQuest` (a task the ledger never should have
    gained can actually go) and `clockDelta` (a manual shift in
    `extraMinutes`, the same field `[[clock:+N]]` writes).
- **`js/api.js`**
  - `stripThinking` and `cleanReply` now pop a planning TRAILER from the
    end of a reply (the observed Horde pattern), including the divider
    and blanks around it — while a story that merely ends on the
    author's own divider is left exactly as written.
  - The Horde text branch records `API.lastHorde` — the model and worker
    that ACTUALLY answered, kudos/tries, and what was requested —
    instead of dropping everything but `r.text`.
- **`js/app.js`** — `App.worldTurn` rewritten as a transaction:
  - snapshot the pre-turn run; every candidate (first reply, then the one
    repair) is evaluated on a fresh deep copy — validation, tags, scene
    audit, check preflight — and never touches the live run;
  - only a validated final answer is committed: `HW.commit` + check
    resolution + the Horde receipt (`lastModel`/`lastWorker`) happen in
    the transaction, then the run is saved;
  - a save failure, a failed API call, a stop, or a repair that is not a
    valid turn restores the pre-turn state (same run object, pre-turn
    contents), puts the player's words back in the box, and says exactly
    what stood in the way — nothing is committed, nothing is half-made;
  - a repair's refusals are kept on the run (the ledger says what the
    draft tried and why it did not stand), but the draft's state and
    prose never do.
- **`js/views.js`**
  - Correct-state screen: every task (open or done) has a **Remove**
    button, and a **Time** field shifts the clock by minutes — both flow
    through the same one-correction-per-change path as the rest.
  - The status sheet gains a **Referee** line: the model and worker that
    answered the last turn (when a Horde worker answered it).

### Verification

`tests/worldturn-integrity-test.js` (new, 88 checks) + fixture
`tests/fixtures/lantern-marches.horde_world` — written FIRST, run against
the unpatched code (38 passed / 50 failed: the whole P1 surface
reproduced — double clock/cash, the draft's phantom quest and companion
persisted with no repair ever called, the failed repair and failed save
still committing, the code fence's `[[clock:+30]]` running twice, the
planning trailer committed, the intro-echo's tags running), then green
against the fix. Covers: single-apply clean turn; rejected draft leaves
no trace and the repair is authoritative (seed untouched, no draft
prose, no draft check line); a duplicate companion vs the pre-turn party
is still refused AND the refusal survives onto the run; a failed repair /
failed first answer / failed save changes nothing and returns the input;
a valid check resolves exactly once (seed advances exactly one step);
code, trailer, unknown tag, empty reply, and intro echo are not
committed and their tags never run; `correctState` removes tasks and
shifts the clock; the trailer is stripped from output; and the Horde
receipt (model/worker/requested) survives the API. The two legacy
unknown-tag assertions (`hordeworld-test`, `worldcompanions-test`) now
encode the v2 contract (refused + kept out of the story; opt-out keeps
the old visibility). Full battery, 42 suites: **1309 node checks,
0 failed.**

APK `HordeStudio-v1.29.1.apk` — 339,299 B, sha256
`8e87da10af2c31e54477a68e9399eec61a2ede0c9589b2683d08148e2876f766`;
in-APK bundle verified: `VERSION = '1.29.1'`, sw `horde-studio-v49`,
`cloneRun`/`validateReply` in hordeworld.js, `lastHorde` in api.js, the
transaction in app.js, `removeQuest`/`clockDelta` in views.js. The
superseded `HordeStudio-v1.29.0.apk` was dropped (release asset retains
the copy).

Bumps: 1.29.1 (patch — data-integrity fix), apk code 62, sw cache v49.

---

## v1.29.0 — Character cards can carry more pictures than the avatar (2026-10-15)

### The ask

"Some character cards come with images (beside the avatar one). Can the app
show them, or don't they get imported?" — Answer at the time: they were
dropped at import. The v3 spec allows arbitrary fields in a card's `data`
block, and card authors often stash extra pictures there (data-URLs or
image web URLs). Decision: **details screen only** — no in-chat strip,
never part of the prompt.

### The change

- `js/store.js`, new `Store.cardImages(data, avatar)`: walks the card's
  data (v3 `data` block or v2 root, objects nested up to 3 levels deep)
  and collects string values that are `data:image/…` or http(s) image
  URLs (`.png/.jpg/.jpeg/.webp/.gif`, query strings allowed) as
  `[{name, src}]` — field names preserved, with the parent key prefixed
  when nested (`gallery.cover` → `gallery_cover`). `char_x` is excluded
  by name, any value duplicating the avatar is excluded by content,
  non-image strings are ignored, and the haul is capped at 8 pictures.
  Wired into `cardToCharacter` (v2 and v3 branches).
- `js/views.js`, new `Views.normalizeCardImages`: the imported pictures
  get the avatar's storage diet — data-URLs downsized to a 512px long
  edge, web URLs (and anything undecodable) pass through untouched.
  The editor gains a **Card images** group (grid below the avatar,
  shown only when the character has pictures); tap opens the existing
  lightbox full-screen. The hint says what they are: from the card,
  never sent to the model.
- `js/app.js`, `App.importCard`: runs `normalizeCardImages` right after
  the avatar is normalized, before the import-confirmation sheet.
- `js/store.js`, `characterToCard`: the pictures ride back out in the
  exported card's `data` as `image_1…image_n`, so export → import keeps
  them.

Web-only: ships as the small in-app web update (sw cache v48).

### Verification

`tests/cardimages-test.js` (new, 21 checks): v3 nested + web-URL
pictures found with their names, text and non-image URLs ignored,
avatar duplicates excluded, v2 cards covered, empty cards get an empty
list, the 8-picture cap keeps the first eight in key order,
normalization downsizes data-URLs and leaves web URLs alone (plus the
source contract that importCard runs it), the editor renders the
guarded "Card images" group wired to the lightbox, and the export →
re-import round trip preserves everything. Full battery, 41 suites:
**1205 node checks, 0 failed.**

APK `HordeStudio-v1.29.0.apk` — 335,203 B, sha256
`49eb3aa192bebd404dbcdab3455c1138b38680136ce280c224f2943f9fb7f1b1`;
in-APK bundle verified: `VERSION = '1.29.0'`, sw `horde-studio-v48`,
`cardImages` in store.js, the "Card images" group in views.js. The
superseded `HordeStudio-v1.28.3.apk` was dropped (release asset retains
the copy).

Bumps: 1.29.0 (minor — user-visible feature), apk code 61, sw cache v48.

---

## v1.28.3 — Editing a message no longer flings you up the thread (2026-10-15)

### The report

"Every time I edit a message and accept the changes, the text scrolls up
a few times. Then I need to scroll back down to the edited message and
its response."

### Finding

Two halves, both in the chat re-render:

1. `App.editAndResend` (the accept-edit flow) re-rendered the thread
   **without** the forced bottom pin — so the reader landed wherever the
   natural-stick/anchor logic decided, not on the message they just
   edited.
2. The re-render rebuilds the whole thread's HTML; the avatars and
   generated images in it are zero-height until they load. The
   bottom-pinning jump happens once, at layout time — then every image
   that lands **below the fold** pushes the content down and strands the
   pinned view higher in the thread (one visible "up" shift per image).
   The guard that re-pins on image load existed, but was attached **only
   on forced opens** (chat opening) — never on a bottom-stick that
   happened naturally, which is exactly what the edit flow produced.

### The change

- `js/app.js`, `App.editAndResend`: the re-render after accepting an edit
  is now the forced kind (`Views.thread(..., null, true)`). Accepting an
  edit is an explicit "take me to the new bottom" — the fresh reply
  lands below the edited message.
- `js/views.js`, `Views.thread`: the image re-pin (re-jump to the bottom
  when an unloaded image below the fold lands, if the reader is still
  within 160px of the bottom) is now attached on **every** bottom stick,
  forced or natural. The guard is unchanged: a reader who has scrolled
  up to read something is never yanked back. Mid-thread anchored
  re-renders (delete, swipe) keep the anchor-restore path.

Web-only: the fix arrives as the small in-app web update (sw cache
v47); the APK wrapper is rebuilt for the release as usual (code 60).

### Verification

`tests/threadscroll-test.js` gained the v1.28.3 section (6 checks): a
forced bottom open re-pins when images land below the fold, a **natural**
near-bottom pin does too (failed pre-patch), a reader who moved on is
never yanked, and the edit-and-resend re-render is the forced kind
(source contract; failed pre-patch).

Full battery, all 40 suites: **1184 node checks, 0 failed** — with the
two Playwright suites genuinely running (see below).

### Also this release — test-battery repair (no app change)

The turn boundary had wiped `node_modules`, the Playwright browser and
`apk-download/server.py` (the :8010 channel server the update-test
drives). Rebuilding them surfaced that `update-test.js` had been stale
since v1.4.7 — it assumed the pre-v1.16 flat settings screen and a dead
sandbox host for the baked update address, so it crashed at section 7
while the old tally silently counted its partial passes. The suite now
navigates the hub → App updates sub-screen, asserts the real baked
default (`tensozanghetzu-hub.github.io`), and accepts the browser
fallback's `/app` address. `server.py` rebuilt: serves `docs/` on :8010
with CORS and `/app` → `HordeStudio-latest.apk`. 29/29 green.

The same boundary had rolled local HEAD back two commits (the v1.28.2
pair) and dropped the git identity + remote; origin was intact.
Restored via `reset --mixed origin/main` + re-checkout of the v1.28.2
`MainActivity.java` — the filepicker suite caught the worktree drift
immediately (its 2 native checks failed until the restore).

APK `HordeStudio-v1.28.3.apk` — 331,107 B, sha256
`a350f154b1b1defc63abc2fcf98e14f45d1baff1ff5d866a9ebb0ebdbcde7548`;
in-APK bundle verified: `VERSION = '1.28.3'`, sw `horde-studio-v47`,
the re-pin block in `views.js`, the forced pin in `app.js`. The
superseded `HordeStudio-v1.28.2.apk` was dropped (release asset retains
the copy).

Bumps: 1.28.3 (patch — fix), apk code 60, sw cache v47.

---

## v1.28.2 — Import: the file picker actually shows the files it accepts (2026-10-11)

### The report

From the device: importing a world, the system file picker (Xplore)
showed only JSON files — "Filter: application/json" — although the app
imports `.json`, `.png` and `.horde_world`.

### Finding

The web side was correct: the world import's file input declares
`accept=".horde_world,.json,application/json"`. The native side was not:
`onShowFileChooser` kept only the FIRST accept type and set it as the
intent's type. Pickers that honor the intent's type (Xplore) then showed
exactly that one family — and extension types like `.horde_world` have
no MIME of their own to begin with, so those files could never appear,
no matter how many times the web side named them.

### The change

`apk-build/.../MainActivity.java`, `onShowFileChooser`: the picker now
stays open (`*/*`) unless the page asks for exactly one well-known
family (`image/*` for pictures, `application/json` for JSON-only
imports). Anything else — every multi-format import — shows all files,
and the app validates whatever comes back (world parse, JSON parse,
image processing), as before. No web change; the update arrives as an
APK install (webRev unchanged, sw cache unchanged).

### Verification

`tests/filepicker-contract-test.js` (new, 8 checks) pins both halves of
the contract: the world import's accept list names `.horde_world`,
`.json` and `application/json` as more than one type, and the native
handler defaults to the wildcard, narrows only on a single accepted
type, and can never narrow on an extension type. All three native-side
checks failed pre-patch. Full battery: **1153 node checks, 0 failed.**

APK `HordeStudio-v1.28.2.apk` — 331,107 B, sha256
`6f7a8d0d0c756958d738fbf83811815a23ab0f2b2811eedb05de35d9ad7905b7`;
in-APK bundle verified: `VERSION = '1.28.2'`, the recompiled
`onShowFileChooser` in classes.dex. This is the first release since
v1.25.0 whose fix lives in the native layer — the update is an APK
install (webRev changed only by the version string). The superseded
`HordeStudio-v1.28.1.apk` was dropped (release asset retains the copy).

Bumps: 1.28.2 (patch — fix), apk code 59, sw cache v46 (unchanged).

---

## v1.28.1 — Worlds: the ledger no longer celebrates nothing (2026-10-11)

### The report

From a live world (The Elos Wayfinder): a turn whose reply was only an
italic echo of the player's action, a `***`, and "What do you do?" — and
the change-chip row reading `moved to Pine-Covered Ridge`, `0 minutes
pass`, `+0 copper`, `ID +0` on a turn the player explicitly did not move.

### Findings & the change

- **The echo turn — world/model, not app.** The app displayed exactly
  what the model returned; the constrained re-ask got a proper reply, so
  the pipeline is fine. No app change; the lever is the world's model or
  dmPrompt.
- **The junk chips — model junk the app let through and celebrated.**
  The model tagged `[[clock:0]]`, `[[cash:+0]]`, `[[stat:ID:+0]]` (a stat
  id the world never declares — v2 validation checks places, items and
  tasks but never stat ids) and a move to the location the player
  already occupied. `js/hordeworld.js`:
  - zero-value clock/cash/stat tags produce no change line and no ledger
    entry;
  - a move tag to the current location is a no-op (no chip, no log);
  - a stat id the world never declares is not recorded — worlds that
    declare stats are protected, stat-less worlds (Elos et al.) stay
    free-form;
  - the scene-discipline move advisory, which used to say "the move
    went to X instead" when the model tagged the player's current place
    (misleading — the player went nowhere), now says "no move was
    recorded — you are still at X".
- **Test-harness honesty:** the battery tally now also fails on
  "N failed" (N > 0) in a suite's summary — it had been silently
  accepting a failing suite whose summary line read "365 passed, 1
  failed".

### Verification

Test-first: 7 new checks in `tests/hordeworld-test.js` (zero chips,
same-place move no-op, real move/cash/clock still chip, undeclared stat
id refused, declared stat still works, stat-less world free-form) — 3
failed pre-patch. The audit-note change kept the existing
scene-discipline check green (its "Reception" assertion now comes from
"you are still at Reception"). Post-patch: full battery **1145 node
checks, 0 failed**, under the stricter tally.

APK `HordeStudio-v1.28.1.apk` — 331,107 B, sha256
`ade64a378de399cd03fbfd914c7c9f54d9d5358b4bd2f9a91e89774dcfa2f8ee`;
in-APK bundle verified: the v1.28.1 ledger guards present in
`hordeworld.js`, `VERSION = '1.28.1'`, sw cache `horde-studio-v46`. The
superseded `HordeStudio-v1.28.0.apk` was dropped (release asset retains
the copy).

Bumps: 1.28.1 (patch — ledger hygiene), apk code 58, sw cache v46.

---

## v1.28.0 — Worlds: the party, correctable by hand (2026-10-11)

### The ask

Reported from the device: the scene clearly has the player with Elias and
a projection of Lyra, but the status sheet's PARTY line says no one is
with them. Finding: the party ledger is filled only by the referee's
`[[with:NAME]]`/`[[part:NAME]]` tags, which demand names from the
world's cast — a projection is not one — and the model in this world
simply isn't tagging companions at all. With no tags, there was no way to
fix the party by hand: Correct state had Pockets and Tasks editors but
no Party editor.

### The change

- **`js/hordeworld.js`:** `correctState` takes `addCompanion` /
  `removeCompanion`. A hand join writes the same ledger entry a tag
  would (`{name, since, at}` — the sheet's "joined at …, turn …" and the
  prompt's witnessed-scene rules work unchanged), obeys the same six
  companion cap, and normalizes casing. Unlike the referee's grammar it
  is lenient about names: a cast member is stored under the canonical
  spelling, and anything else the story actually uses ("a projection of
  Lyra") is recorded as written.
- **`js/views.js`:** the Correct-state screen gains a Party section —
  chip list with `×` removal and an "Add a companion… (any name the
  story uses)" field, same pattern as Pockets. Applying diffs names:
  removed ones `removeCompanion`, new ones `addCompanion`.
- No prompt, tag, or tag-validation changes — the referee keeps its
  existing grammar; this is the player's hand on the same ledger.

### Verification

Test-first: `tests/worldcompanions-test.js` gained five checks (hand
join carries place and turn; casing never duplicates; removal; an
unknown name is still recorded; the six cap holds) — all failed
pre-patch. `tests/worldstatus-test.js` asserts the rendered correction
screen contains the Party section (failed pre-patch).
`tests/worldbusy-test.js` registers the new form ids. Post-patch:
companions 28/0, worldstatus 29/0, full battery **1138 node checks,
0 failed.**

APK `HordeStudio-v1.28.0.apk` — 331,107 B, sha256
`cb9240d4abd5ec116e1fc176af2b089a7aa89be3908207b2749aee8dc32b4a22`;
in-APK bundle verified: `addCompanion`/`removeCompanion` in the engine,
the `wc-companion` form in the views, `VERSION = '1.28.0'`, sw cache
`horde-studio-v45`. The superseded `HordeStudio-v1.27.1.apk` was dropped
(release asset retains the copy).

Bumps: 1.28.0 (minor — user-visible feature), apk code 57, sw cache v45.

---

## v1.27.1 — Worlds: the pockets stop duplicating; Correct state renders (2026-10-11)

### The report

From a real world (The Elos Wayfinder), three observations: pockets listed
"Hose Coil" twice and "Obsidian_Stone" four times though the player
carried one of each; the **Correct world state** screen opened **blank**;
and the status sheet said "This world keeps no numbers" in a world of
levels and skills.

### Findings & the change

- **Duplicate pockets — app bug, fixed.** Worlds without an item registry
  (most authored worlds; the Policy Panic fixture included) let the
  referee's `[[item:…]]` tag push the name into `run.inventory` blindly,
  so every turn that mentioned the item again grew another copy. All add
  paths now dedupe case-insensitively: the tag path, the manual
  correction (`corr.addInventory`), and `HW.normalizeRun` — a new
  self-heal that runs when a world opens, so a saved run that already
  carries duplicates cleans itself on the next open (first spelling wins).
- **Blank Correct-state screen — app bug, fixed.** `Views.worldCorrect`
  resolved its body with `root.querySelector('#world-correct-body')`, but
  the root it receives is `document.querySelector('.screen')` — the FIRST
  screen section in the DOM — while the body div lives in the
  worldcorrect section. On a real device the lookup returned null and the
  view silently returned, leaving the title over an empty screen. The
  view now resolves the body by id at document level, like every other
  view. (The VM harness had been masking this: its fake `.screen` answered
  every `querySelector` with a deep fake. It is now honest — `'.screen'`
  resolves to a first section that does not contain the body — and
  asserts the screen actually renders.)
- **"Keeps no numbers" — not an app bug, clarified.** The Numbers panel
  shows the numbers the world's rules *declare* (`hudConfig.stats`),
  updated by the referee's `STAT:` tags. A character like Azarin can be
  "full of numbers" in her description while the world declares no
  tracked stats, in which case the panel is honestly empty. The hint now
  says which case it is: "its rules declare no tracked stats" vs
  "the referee has not reported a value for any of them yet."

### Verification

Test-first: `tests/hordeworld-test.js` gained the dedup section (double
mention → one item; casing; correction path; stored-run heal) — 5 fails
pre-patch; `tests/worldstatus-test.js` now renders the correction screen
against an honest fake DOM — 1 fail pre-patch (the blank screen);
`tests/worldbusy-test.js` updated to the document-level body contract.
Post-patch: **all green. Full battery: 1132 node checks, 0 failed.**

APK `HordeStudio-v1.27.1.apk` — 331,107 B, sha256
`1821fa2baa15cafdc14bff99c156fbb752182dc330b5269ccd86d3bbd0eee145`;
in-APK bundle verified: `normalizeRun` present, the document-level
`#world-correct-body` resolution, the clarified hint,
`VERSION = '1.27.1'`, sw cache `horde-studio-v44`. The superseded
`HordeStudio-v1.27.0.apk` was dropped (release asset retains the copy).

Bumps: 1.27.1 (patch — defect fixes), apk code 56, sw cache v44.

---

## v1.27.0 — Appearance trimmed to thirteen; quoted speech gets a voice (2026-10-11)

### The ask

User request: remove the Orchid, Porcelain and Paper colour schemes, and —
reported from the device — "sometimes the spoken text that is between `"`
is grey. Investigate why, and maybe make it a different color altogether."

### The change

- **`js/themes.js`:** Paper, Porcelain and Orchid (the three light
  schemes) removed; thirteen themes remain, all dark. The unused
  light-mode ok/warn/err constants went with them.
- **`css/app.css`:** the grey-quotes fix. Models habitually wrap NPC
  speech in asterisks (`*"Watch the door."*`); the `md()` formatter turns
  `*…*` into `<em>`, and the old rule painted every `<em>` in a bubble
  with `--dim` — the faintest text tone, originally there to soften
  narration. Whether a model italicizes its quotes varies by model and by
  reply, which is why the grey appeared only sometimes. The rule is now
  `.bubble em{color:var(--accent-tint)}`: speech stays italic but wears
  the theme's own pale tint (lavender in Midnight, sky in Abyss, cream in
  Ember, pale yellow in Carbon) — speech reads as speech, per theme.
- **`theme-variants.html`:** the preview page trimmed to the same
  thirteen.

### Verification

Test-first: the suite asserted thirteen themes, thirteen Appearance rows,
and a pinned `.bubble em` rule using the accent tint — all three failed
pre-patch (16/16/dim), all pass post-patch. Theming suite **71/71**. Full
battery: **1125 node checks, 0 failed.**

APK `HordeStudio-v1.27.0.apk` — 331,107 B, sha256
`aac09c6839df9d98d22e567518ec775a46020bfbf76d8d53ba58eabbd31585ea`;
in-APK bundle verified: thirteen theme names, no trace of the three cut
schemes, `VERSION = '1.27.0'`, sw cache `horde-studio-v43`, the
`.bubble em` rule on the accent tint. The superseded
`HordeStudio-v1.26.1.apk` was dropped (release asset retains the copy).

Bumps: 1.27.0 (minor — user-visible feature change: three themes cut,
new speech colour), apk code 55, sw cache v43.

---

## v1.26.1 — The Appearance row, actually visible in Settings (2026-10-11)

### The problem

v1.26.0 registered the Appearance section in `SETTINGS_SECTIONS` — and the
sub-screen worked — but the Settings hub draws its rows from a separate
hardcoded `ORDER` list in `Views.settings`, which never got the new key.
Result: a published feature with no door to it. Reported from a real
device (screenshots of the Settings hub showing ten rows, no Appearance).

### The change

`js/views.js`: `'appearance'` prepended to the hub's `ORDER` list. One
line; the section registry, the picker screen, persistence and theming
code are untouched.

### Verification

`tests/theming-test.js` gained two checks — the Settings hub renders a
`data-gosec="appearance"` row, labeled Appearance. Pre-fix: reproduced the
reported state (ten rows, no Appearance — 2 fails); post-patch:
**81/81**. Full battery: **1135 node checks, 0 failed.**

APK `HordeStudio-v1.26.1.apk` — 331,107 B, sha256
`571175d5ad32bfc35da29a20b68af8d2cbf45e728e35e9a03d302ef3214f8508`;
in-APK bundle verified: `VERSION = '1.26.1'`, sw cache
`horde-studio-v42`, the ORDER fix present in `assets/js/views.js`. The
superseded `HordeStudio-v1.26.0.apk` was dropped (release asset retains
the copy).

Bumps: 1.26.1 (patch — fix to v1.26.0), apk code 54, sw cache v42. The web
update re-delivers the fixed `views.js`; existing installs pick it up in
the app without reinstall.

---

## v1.26.0 — Appearance: sixteen color themes, a persisted setting (2026-10-11)

### The ask

User request: generate different color styles for the app ("show me a few
variants to pick from"), then "make it a setting. But generate ten more for
me to see." Acceptance: an in-app Appearance setting with a sixteen-theme
picker — tap applies in place and persists — plus the expanded preview page
showing all sixteen.

### The change

- **`js/themes.js`** (new): the theme registry. A theme is a map of 20 CSS
  custom properties (bg/surface/line/text tones, accent + accent-2 + deep +
  tint + soft, the two ambient glows, bar background, ok/warn/err).
  `THEMES.list/get/apply` — apply writes the tokens onto
  `document.documentElement`, so the whole app re-colors in place, no
  reload, nothing else touched. The `:root` defaults in app.css ARE
  Midnight, so the look before the theme code ever runs is exactly what it
  always was. Sixteen themes: Midnight (default), Abyss, Ember, Loam, Noir
  Rose, Paper, Graphite, Ultramarine, Crimson, Gilded, Sunset, Frost, Coral,
  Carbon, Porcelain, Orchid. Light themes (Paper, Porcelain, Orchid) carry
  deeper ok/warn/err so status colors stay readable on light surfaces.
- **`css/app.css`:** the last hardcoded accent values became tokens — new
  `:root` tokens `--accent-deep/--accent-tint/--glow-1/--glow-2/--bar-bg`,
  translucent accent surfaces switched to `color-mix` over the accent
  tokens, and the world's verdict lines ride the theme's ok/warn. Plus the
  `.theme-row` styles.
- **`js/store.js`:** `settings.theme` (default `'midnight'`).
- **`js/views.js`:** a new first Settings section — Appearance (palette
  icon) — one row per theme: five swatches of the theme's own colors, its
  name, and an "on" mark on the current pick. **`js/app.js`:**
  `App.chooseTheme` (apply + persist; an unknown name falls back to
  Midnight) and the boot-time apply before first paint. **`js/ui.js`:** the
  `palette` icon.
- **`theme-variants.html`:** the browse page — sixteen phone mockups of the
  same world screen, one per theme, tap to pick.

### Verification

`tests/theming-test.js` (new, 79 checks): every theme carries a display
name and all 20 required tokens, with values that are valid colors; apply
re-colors the document root (including a light theme's light bg); an
unknown id falls back to Midnight without writing anything unknown;
`chooseTheme` persists the pick and re-falls-back on a bogus name; the
Appearance screen renders sixteen rows and exactly one is marked "on" —
the current pick. `tests/worldstatus-test.js` gained the themes.js load and
a `documentElement` stub, because boot now applies the saved theme. Full
battery: **1133 node checks, 0 failed** (35 suites).

APK `HordeStudio-v1.26.0.apk` — 331,107 B, sha256
`30ef89f00068eb25c8d320795b8029905adcd0c5eb2dbe0b1618f2bc5abb5915`;
in-APK bundle verified: 23 web files including `js/themes.js`,
`VERSION = '1.26.0'`, sw cache `horde-studio-v41`. The superseded
`HordeStudio-v1.25.0.apk` was dropped (the release asset retains the copy).

Bumps: 1.26.0 (minor — user-visible feature), apk code 53, sw cache v41.

---

## v1.25.0 — Worlds: the status button — the desktop sidebar, on demand (2026-10-11)

### The ask

User request: the desktop app tracks the world's stats in a side panel;
the phone can't show that alongside a conversation, but there should be
**a button that, from anywhere in the world conversation, brings up the
status**.

### The change

- **`js/app.js`:** the top bar's action slot (always visible — the bar
  sits above the thread, so it is reachable wherever the conversation
  has scrolled) is now a status button on the world screen: a
  bar-chart icon, wired to the new `App.openWorldStatus`. The button
  reverts to the usual "more" icon on every other screen (set once, per
  navigation, in `App.go`).
- **`js/views.js`:** new `Views.worldStatusSheet(world, run)` — the
  whole run, always expanded: **where you are** (plus where you can
  go), **time** (clock + turn), **numbers** (every stat, with maxes,
  and the purse in the world's currency), **pockets**, **tasks** (open,
  plus finished count), and **party** (the companion ledger — who's
  with you, where and on what turn they joined). Empty corners say so
  quietly.
- **Live refresh:** a turn that finishes while the sheet is open
  re-renders it (`finishTurn` checks `App.state.worldStatusOpen`), so
  it never shows stale numbers.
- The sheet offers **Correct state…** (jumps to the correction screen)
  and Close.
- **`css/app.css`:** `ws-*` row styles for the sheet (section headers,
  stat rows, items). No native changes.

### Verification

`tests/worldstatus-test.js` (new, 27 checks): the sheet renders every
part of the run (place, exits, clock + turn, each stat, purse in the
world's currency, pockets, open tasks only, the party with join
details); empty corners render quiet lines; the button is hidden off
the world screen and visible on it; pushing it opens a sheet titled
with the world and carrying the state; **a finishing turn refreshes an
open sheet** (turn count visible in the live body); the correct-state
action navigates to the correction screen; Close resolves and clears
`worldStatusOpen`. Full battery: **1054 node checks, 0 failed.**

Bumps: 1.25.0 (minor — user-visible feature), apk code 52, sw cache
v40.

---

## v1.24.2 — World thread: a finished turn lands at the start of the reply (2026-10-11)

### The problem

User report: *after you type in your message, the response scrolls you to
its end. Then you need to scroll back up to its start so you can read it
from its beginning.*

**Root cause** in `Views.worldRun`: a world reply is not streamed — one
model call per turn, the whole scene lands at once — and the
turn-completion re-render unconditionally did
`thread.scrollTop = thread.scrollHeight`. For a scene that just appeared
in full, the bottom of the thread is the *end* of the reply: the reader
stranded at the last line. (Chat doesn't hit this — it streams and
auto-scrolls while the reader follows.)

### The change

`js/views.js`, `Views.worldRun`: when the call carries the applied turn
(`changes` — i.e. a turn finished), the scroll anchors at the **top of
the reply that just arrived** (the last non-player `.msg` in the
rebuilt thread) instead of the bottom. Check-result lines and correction
notes that follow the reply in the log don't move the anchor. Opening a
run and sending a message still land at the bottom, exactly as before.
No native changes.

### Verification

`tests/worldthreadscroll-test.js` (new, 6 checks): a fake thread with an
honest cumulative layout (top-level rows at real `offsetTop`s). Fresh
open and send → bottom (unchanged); finished turn → top of the reply,
not the bottom; a `check` line or a `correction` note after the reply
keeps the anchor on the reply. **Reproduced the end-of-scene landing
pre-fix (4 fails), 6/6 post-patch.** Full battery: **1027 node checks,
0 failed.**

Bumps: 1.24.2, apk code 51, sw cache v39.

---

## v1.24.1 — World run: the "turn N" bar follows the run (2026-10-11)

### The problem

User report (screenshot, phone): the world run header sat at **turn 0**
through an entire session and only showed the real count after exiting
and reentering the world. (The same session's other visible oddities —
four `rejected:` banners and "No move was recorded…" — were the model
emitting empty-argument tags, which the v2 ledger refused and repaired
exactly as designed; see the report for the full verdict. Nothing was
wrong with the world file.)

**Root cause** in `App.go`: the bar subtitle `'turn N'` is written only
when *navigating* to the worldrun screen. A finished turn re-renders the
screen (`Views.worldRun` — HUD chips + thread) but never the top bar, so
the label froze at whatever the last navigation showed. `run.turn`
itself was counted and persisted correctly (that's why reentering
revealed the true number — reentry re-runs the one `App.go` line).

### The change

`js/app.js`, `App.worldTurn`'s `finishTurn`: after `HW.commit` (where
`run.turn` increments) and the screen re-render, refresh `#bar-sub`
— guarded on `App.state.screen === 'worldrun'`, so a turn that finishes
after the player has walked away cannot write a turn count onto another
screen's bar. No native changes.

### Verification

`tests/worldturnbar-test.js` (new, 7 checks): drives a real
`App.worldTurn` with a scripted referee (stubbed `API.generate`, small
honest DOM): the bar opens at the true count, follows turns 1 and 2,
and a turn that completes after the screen changed leaves the other
screen's bar untouched while the run still counts.
**Reproduced the frozen "turn 0" pre-fix.** Full battery:
**1021 node checks, 0 failed.**

Bumps: 1.24.1, apk code 50, sw cache v38.

---

## v1.24.0 — Worlds: the companion ledger (2026-10-10)

### The problem

User report from a live run: two NPCs the player had **just walked to the
elder with** both turned around and asked, separately, *what the elder
said*. The same shared scene, two people both claiming to not know.

Diagnosis (code-grounded): the world engine makes **one model call per
turn** and that call writes the whole scene — both men's lines were the
model's writing, not an app duplication bug. The app's own `Present:`
list was correct. But three app-side gaps made it likely:

1. **Presence is static.** `Present:` lists NPCs by their *start* or
   *home* location only; the ledger never records that an NPC went
   somewhere with the player, so the model has no record the men were
   in the room.
2. **The context window is 12 messages.** The elder scene can fall out
   of the recent log before the next beat.
3. **No shared-knowledge record.** Nothing tells the referee "these
   people were there; they know what happened."

Fix C (chosen by the user): a real **companion ledger**.

### The change (`js/hordeworld.js` only)

- **New referee grammar:** `[[with:NAME]]` — an NPC joins the player;
  `[[part:NAME]]` — they part ways. Comma lists split on commas only
  (names like "Bramble and Pike" are one name), one name per tag part.
- **Ledger state:** `run.companions = [{ name, since, at }]` — canonical
  name, the turn they joined, the place. Added to the run factory
  (`start`); capped at **6** (`COMPA_MAX`).
- **Validation (v2 worlds):** unknown name → rejected with the cast
  listed (≤8 names); double-join → "already with the player"; parting
  with a non-companion → refused; over the cap → "the party is full".
  Case-insensitive matching, canonical spelling stored. Non-v2 worlds
  are lenient (no rejection), mirroring the item tags.
- **Prompt:** when the party is non-empty, a `Companions -` section
  lists each companion with where/when they joined and a discipline
  line: they **witnessed every scene since they joined** — never have
  them ask about or be surprised by what they saw; distinct voices;
  **at most one** asks the obvious question. The tag grammar is taught
  in the rules block (tag list + a Party bullet).
- **HUD:** the change lines "X joins the party" / "X leaves the party"
  render in the world HUD automatically. The repair path picks up
  rejections via the existing `repairOnce`. Old runs (no `companions`
  field) normalize to `[]` and work unchanged. No native changes.

### Verification

`tests/worldcompanions-test.js` (new, 23 checks): join/leave + HUD
lines; canonical storage; place/turn of joining; unknown-name rejection
that names the cast; double-join and wrong-part rejections (as
rejections, not silent no-ops); comma-list join; the six-companion cap
with a "full" rejection; case-insensitivity; the prompt section (present
with names + "witnessed every scene since" + "at most one", absent when
the party is empty); the grammar in the rules; `move` + `clock` +
`with` coexisting in one reply; old-run compatibility; and the
unchanged rule that unknown tags stay visible in text.
**Reproduced 19 failures pre-patch** (the tags were unknown, left
visible, no state, no prompt section), 23/23 post-patch.

Full battery: **1014 node checks, 0 failed** (33 node suites; the two
Playwright suites — `typing-test`, `update-test` — need chromium, which
the sandbox lost mid-turn; both were green earlier this turn on the
identical code).

Bumps: 1.24.0, apk code 49, sw cache v37.
Ships together with the v1.23.1 scroll fix (single release).

---

## v1.23.1 — Edit-accept scroll jump fix (2026-10-10)

### The problem

User report: *edit a message or a response, accept the edit → the thread
jumps up (a few times) and you have to scroll back down manually.*

**Root cause** in `Views.thread` (the anchor-restore path for
mid-thread re-renders — exactly what edit-accept triggers): the anchor
("first message in view, offset into it") is measured from the rebuilt
DOM **before its images have loaded**. Every message row carries an
avatar `<img>`; in the first layout pass those images are zero-height,
so all `offsetTop`s are compressed toward the top and the restored
`scrollTop` lands near the top of the thread. As the avatars load and
the content regrows, the reader is stranded up the thread. (The
fresh-open path already had a re-jump for this — the anchored path was
missing it.)

### The change

`js/views.js` `Views.thread`, anchored branch only: after the initial
restore, if any `<img>` in the rebuilt thread is not yet `complete`,
re-apply `restoreThreadScroll` once the pending images settle (each
`load`/`error` counted; an 800 ms timer as the floor for a broken or
slow image). A guard respects the reader: if they scrolled away more
than 60 px from the restored position in the meantime, the re-apply is
skipped — the fix cannot fight the reader, matching the v1.13.0
"never yank" rule this file was written around. Threads with no
pending images behave exactly as before (synchronous restore, no timer).

The other edit paths (delete, swipe-alts, user edit-and-resend) run
through the same `Views.thread` anchored branch, so they are all
covered by this one fix. No wrapper change.

### Verification

`tests/threadscroll-test.js` extended from 12 to 15 checks: the anchor
mechanism itself (a mid-thread re-render restores message + offset —
previously untested, the old fake thread had no `children` so the
anchor path never ran), the reported bug (collapsed first layout →
reader stranded at 0; after the avatars "load" the reader is back at
the anchored position — **reproduced failing pre-fix**), and the
scrolled-away guard. Full battery: **991 checks, 0 failed**.

APK: sha256 `36b7806e7cc4a30bdaccbd60a1af5abf36b592b5e552a8d9ae0fe74443cb0a4e`.

Bumps: 1.23.1, apk code 48, sw cache v36.

---

## v1.23.0 — Model picker robustness (upstream 18.3.6 port) (2026-10-10)

### Upstream review — v18.3.6 (published 2026-10-10)

Upstream shipped: (1) Pip can answer with a user-chosen LLM grounded in
product knowledge; (2) an illustrated, searchable user manual (75 topics,
172 control explanations, 51 screenshots, optional embedding-based
retrieval); (3) model-discovery fixes: the catalog parser accepts
`{models: [...]}` responses, a provider switch must not poison the next
catalog, and exact typed model IDs are accepted even when absent from
the catalog (which is also what keeps a Virtual Human's model after a
refresh); (4) NanoGPT metadata fixes (desktop-only provider).

**Not portable:** the manual and the Pip assistant. In the v18.3.6 git
tag their code files (`horde-manual.js`, `horde-handbook.js`,
`pip-assistant.js`, `pip-knowledge.js`, `horde-support.css`) are **0
bytes** — the tag is a skeleton (935 files emptied, index.html included);
the real content ships only in the 509 MB portable ZIP. On top of that
they are desktop sidebar features with provider-charge-bearing
embedding indexing, which the curated phone port deliberately avoids.
The NanoGPT fixes target a local provider the mobile app doesn't offer.

**Ported** (all of it small, additive, wrapper-untouched):

1. **Catalog parser** (`js/api.js` `listModels`): accepts all three
   response shapes — bare array, `{data: [...]}`, `{models: [...]}` —
   tolerates plain-string entries, and degrades to `[]` instead of
   crashing. (Pre-patch, a malformed body like `{data: "…"}` threw
   `arr.map is not a function` — caught by the new tests.)
2. **Cache source stamping** (`js/app.js` `chooseModel`): the `hs-models`
   cache is now `{source: "provider|baseUrl", models: [...]}`. Switching
   providers can no longer show the previous provider's catalog; legacy
   bare-array entries (pre-stamp) are treated as stale and refetched once.
3. **Model retention + exact IDs** (`js/app.js` `modelSheet`): if the
   current model is absent from the catalog (provider changed, model
   retired, hand-typed ID) it is **pinned to the top** of the picker,
   marked "your current model", and selectable. A filter that matches
   nothing offers a **"Use exactly: \<typed\>"** row — any model ID can
   be selected and is saved as-is. Applies to both the provider and the
   Horde picker.
4. **Mobile-specific bug the new tests surfaced:** choosing
   "Any available" (value `''`) in the Horde picker never saved, because
   the sheet resolved through `if (v && onPick)` and `''` is falsy. The
   guard is now `v !== undefined && v !== null`, so `''` saves
   (clears the filter) and a dismissed sheet still saves nothing.

### Verification

`tests/modelcatalog-test.js` — 22 checks: the three parser shapes,
string entries, malformed-body degradation, error propagation; cache
first-open/reuse, provider-switch non-poisoning, new-cache reuse,
legacy-cache staleness; pinned-current retention (both pickers),
single-listing regression, exact-ID offer + save-as-is, no-duplicate-row,
and "Any available" clearing the filter. **Reproduced pre-patch:**
`{models: [...]}` → `[]`, malformed body → `TypeError: arr.map is not a
function`, and all picker behaviors absent. Full battery after the
patch: **987 checks, 0 failed** (965 + 22). No wrapper change —
MainActivity.java untouched, so the v1.22.1 launch-crash fix, install
fix, error log and wake lock are byte-identical in this build.

Bumps: 1.23.0, apk code 47, sw cache v35.

---

## v1.22.1 — launch crash fix (2026-10-10)

### The problem

After installing v1.22.0 the app crash-looped on launch ("Horde Studio
keeps stopping" on the user's Mi phone).

**Root cause:** the error-log store declared its file as a field
initializer —

```java
private final File logFile = new File(getFilesDir(), "errorlog.jsonl");
```

Field initializers run while the `Activity` is being **constructed**,
before `attach()` gives it a context. `getFilesDir()` there throws NPE on
every launch. It compiled clean and no Node test could see it (none of
them instantiates an Android Activity), so it sailed through the whole
battery and the dex marker check alike — the marker string was in the
dex; the crash was in *when* the line runs.

### The change

- `logFile` is now a **method** (`logFile()`) — the path resolves lazily,
  only once the activity actually has a context. All five call sites
  updated.
- New **`tests/initializers-test.js`** — a static scan that fails the
  battery if any `private … = …;` field initializer in the wrapper
  calls a context method (`getFilesDir`, `getSystemService`,
  `getSharedPreferences`, …). This is the class of bug, not this
  instance.
- Bumps: 1.22.1, apk code 46, sw cache v34 (store.js changed).

No other v1.22.0 code touched: the install fix, the error log and the
wake lock all stay exactly as shipped.

### Verification

Full battery: **965 checks, 0 failed** (962 + 3 new initializers
checks). The dex was disassembled and audited method by method:
`getFilesDir` appears in 13 call sites, **zero of them in
`MainActivity.<init>`** — the constructor now only calls
`Activity.<init>`, `HashMap.<init>`, `Object.<init>`; the log path is
built inside `logFile()` at first use. That is the strongest proof
available without a device; the constructor is byte-for-byte clean of
context calls.

APK: 322,850 B, sha256 `7c6ae611b1c911a4bdc5876119ee235388c0b767e5a6a50865c7cc9eb6bcaa95`,
code 46 / 1.22.1, signed with the same key (v1.22.0 stays installed-
compatible — this is an in-place upgrade, all user data kept).

---

## v1.22.0 — Install repair, error log, stay-awake replies (2026-10-10)

### The problem

The in-app APK install failed on the user's Android 14 phone: the file
downloaded, then a one-line "Install failed: com.hordestudio.mobil…" toast
flashed and vanished, and the APK had to be installed by hand from
Downloads.

**Root cause:** Android 14 (targeting S+) throws `SecurityException` when
`registerReceiver` is called for the `DownloadManager.ACTION_DOWNLOAD_COMPLETE`
broadcast without an export flag — and the exception message starts with
the app's package name, which is exactly the toast the user saw. Because
the throw happened *after* `dm.enqueue`, the download finished anyway but
the completion receiver was never registered, so nobody ever handed the
file to the installer.

### The change

1. **`MainActivity.java` — the install actually opens now.**
   - `registerReceiver(…, Context.RECEIVER_EXPORTED)` with an API 24/25
     fallback branch (the constant is a compile-time int, so it is a
     harmless no-op on API 26-32 where the flag is unknown).
   - A finished-but-failed download no longer reports a bare
     "did not finish": it is recorded in the error log with the URL.
   - Every install failure path (register, open-installer, download-not-
     finished, could-not-start, open-browser) and every update job
     failure (`jobFail`) now lands in the error log, as do main-frame
     WebView load errors.

2. **Error log (the suggestion became a feature).**
   - The wrapper keeps the last **200** errors — one JSON line each in
     private storage (`filesDir/errorlog.jsonl`), rewritten from memory on
     every add, so it cannot grow past the cap; a broken disk degrades to
     "no log", never a crash.
   - Bridge: `HSAndroid.logError(msg)`, `.errorLog()`, `.clearErrorLog()`.
   - `js/errorlog.js` (loaded first): `Logs.push/list/clear`, plus
     `window` `error` / `unhandledrejection` hooks, so JS crashes that
     used to be invisible without adb are captured too. `Logs.push`
     normalises whitespace, truncates at 300 chars, and never throws.
   - `js/update.js`: update-job failures and the boot auto-apply failure
     are pushed to the log.
   - **Settings → App updates** now has an **Error log** section: newest
     first, scrollable, timestamps, a confirmed **Clear** button, and a
     hint explaining the automatic 200-entry rollover.

3. **A reply can no longer hang when you switch apps** (user report:
   "the moment I switch to another app, the response hangs or times
   out").
   - **Root cause:** MainActivity had no lifecycle code at all, so
     nothing kept the process alive. The moment the app left the
     foreground, Android may sleep the CPU and freeze the process
     (Android 12+ freezes background processes unless they hold a
     wake lock). A frozen process ticks no timers — the Horde queue
     poll, the 35-second read timeouts that drive its retries, the
     stream deadline — so the in-flight request simply stops until the
     app is foregrounded again.
   - **`js/keepawake.js`** (loaded first): a tiny refcounted
     `KeepAwake.hold()/release()` that calls
     `HSAndroid.setReplyInFlight(bool)`; refcounted because a chat
     reply, a world turn and an image can be in flight at once.
   - Hold sites: chat `generateReply` (busy → final cleanup, so
     success, provider failure and save failure all settle it),
     `worldTurn` (worldBusy → turn settle), and `horde.js pollJob`
     (every Horde queue wait — text AND image — holds it for the whole
     poll, releasing on resolve, timeout and abort alike).
   - **`MainActivity.java`**: a `PARTIAL_WAKE_LOCK`
     (`hordestudio:reply-in-flight`) acquired while the refcount is
     above zero, **capped at 30 minutes** in `acquire()` so a lost
     release can never drain the battery, released in `onDestroy`.
     PARTIAL_WAKE_LOCK needs no permission.

   Not done (noted for a future release if this proves not to be
   enough on some devices): a foreground service with a
   "Generating…" notification — the only mechanism that also survives
   aggressive OEM process killers; a wake lock is the standard
   proportionate fix.

### Verification

`tests/errorlog-test.js` — 20 checks: rendering (newest first, escaped,
timestamps), the empty state, clear confirmed/declined, the Logs module
(normalisation, truncation, never-throws against a throwing bridge), and
both crash hooks. `tests/wakelock-test.js` — 16 checks: the chat path
holds/releases on success, provider failure and save failure; the busy
guard holds nothing; refcounting across overlapping generations; the
web-only (no bridge) case; and the Horde queue wait holding the lock for
the whole poll, including abort. Full suite: **962 passed, 0 failed**
(926 + 20 + 16). `MainActivity.java` compiles clean against platform 34.

The install and stay-awake fixes are in the wrapper, so they need the
v1.22.0 APK installed once (which the fixed flow will then be able to
do).

---

## v1.21.0 — Chat reliability (2026-10-10)

### The ask

Upstream v18.3.5 ("critical reliability release following a deep audit")
reviewed against the phone build: port what applies without touching the
fixes already shipped. Three items are portable; everything else
(multiplayer, video worlds, the MCP bridge, VH2 life-clock machinery,
embeddings, the HordeDB identity/cross-tab rework, the storage-failure
banner + emergency export) has no mobile equivalent — `exportAll` reads
the IDB directly, so the banner's data path does not exist here.

### The change

Purely additive; no existing fix is removed or reverted.

1. **`js/api.js` — the streaming request now dies loud.**
   - A **120 s per-request deadline** (`STREAM_TIMEOUT_MS`) on the
     OpenAI-compatible path: a reader that hangs mid-stream used to wedge
     the app in "Generating…" forever. The deadline raises
     `TimeoutError`, cancels the reader, and is cleared on settle. The
     Horde path is untouched (already bounded by `hordeMaxWait`, 600 s).
   - A **non-SSE body** (an HTML error page, a proxy notice — any line
     that is not empty, `data:`, `event:`, `id:` or `retry:`) now throws
     "invalid chat stream" instead of dissolving into an empty reply.
   - A stream that **ends with no text and not one parseable completion
     frame** throws "completed without visible text". A frame that parsed
     but carried no content is legitimate and keeps resolving `''` —
     the existing "…" bubble behaviour is preserved.
   - The non-stream JSON path is byte-identical in behaviour; the only
     new requirement for test sandboxes is the `setTimeout` pair.

2. **`js/app.js` — a storage failure no longer eats text or replies.**
   - `App.send`: the draft is captured before the input is cleared; if
     saving the user message fails, the text goes back into the box and
     the toast says "message was not sent — saving failed".
   - `App.generateReply`: a **finished reply stays in the thread** when
     its save fails — the storage error gets its own toast ("Reply kept
     on screen, but it could not be saved…"), the message is marked
     `saveFailed`, `afterReply` is not re-armed while the ledger is
     down, and the provider-failure path (remove bubble + re-spent retry
     chip) is not used. Burst delivery does not queue the remaining
     bubbles behind a failed save.
   - The abort-time partial save is no longer fire-and-forget: its
     failure gets its own toast too.
   - The provider-failure path is unchanged (reply removed, retry chip
     armed, `Error:` toast).

3. **Mid-turn guards (upstream's `chatTurnInProgress` destructive-op
   checks, mobile equivalents).**
   - `App.deleteCharacter` — refused while the reply for that character
     is generating; a failed delete now toasts instead of resolving
     silently.
   - Session menu **Delete chat** — refused while the active session is
     generating.
   - **Worlds correct-state** — the HUD button and the "Apply
     corrections" button are refused while `App.state.worldBusy` (a turn
     applying tags is mutating the same run object); the idle apply path
     is unchanged.

### Verification

Three new suites (real `api.js` / `app.js` / `views.js` + `hordeworld.js`
in VM sandboxes, stubbed storage):

- `tests/stream-test.js` — 16: happy path across chunk boundaries, the
  deadline killing a hung read (50 ms via `API._setStreamTimeoutMs`, a
  test-only hook), junk-body rejection + reader cancel, frameless /
  all-malformed streams, the preserved empty-delta `''` behaviour, SSE
  metadata tolerance, a final frame without trailing newline, the
  non-stream JSON path, HTTP errors.
- `tests/sendfail-test.js` — 41: draft restore + success path of
  `App.send`; character-delete guard / idle / failed-delete; chat-menu
  delete guard + idle; finished-reply survival on save failure (kept,
  marked, not removed, no `Error:` toast, `afterReply` off, busy
  cleared); the unchanged provider-failure path; empty-abort removal;
  reroll-abort partial-save failure; burst parts not queued behind a
  down ledger.
- `tests/worldbusy-test.js` — 13: HUD button and Apply button refused
  while `worldBusy` (nothing saved, run untouched, no navigation), and
  the idle apply still corrects, logs and navigates.

Full suite: **926 passed, 0 failed** (previous 856 + 70 new; the two
Playwright suites need chromium and are skipped in the sandbox, as
before). `hordeworld.js` 353/0 unchanged.

Not ported (no mobile equivalent): HordeDB identity/cross-tab rework +
storage banner + emergency export (the banner's in-memory export path
does not exist — `exportAll` reads the IDB), multiplayer, video worlds,
MCP bridge, VH2 life-clock/worker diagnostics, embeddings, Worlds
urgency/NPC-condition fixes (no scene-draft or NPC-condition machinery),
origin-freeze and draft retention.

---

## v1.20.0 — Worlds: scene discipline (2026-10-09)

### The ask

"Stage 4" — the final, optional stage of the Worlds v2 scope: catch DM
prose that over-claims, without upstream's JSON transport.

### The change

- `js/hordeworld.js` — **`auditClaims(world, run, input, applied)`**, a
  cheap local pass (pure string work, no model round-trip) that compares
  the actions the player's message promises with the tags the referee
  actually recorded. An action that landed in prose but not in the
  ledger becomes an **advisory** — `{ claim, note, kind }`, capped at
  three per turn — never a rejection, never a blocked turn (the whole
  pass is total: any internal failure degrades to "none").
  - **Claim extraction** is verb-driven, longest phrase first
    ("take on" before "take", "throw away" before "throw"). Kinds:
    item (take/grab/pick up/steal/lift/…), drop (drop/put down/leave
    behind/…), move (go/walk/run/head/enter/leave/return/…), cash
    (pay/spend/buy/offer/bet/tip), quest (take on/agree to).
  - **Precision beats recall** — the false-positive classes are
    designed out: a negated ask ("I refuse to take the key", a 30-char
    window before the verb) is not a claim; a move fires only when its
    target **resolves to a real place** (every prefix of the captured
    words is tried, so "the reception desk" still finds Reception); a
    cash claim needs a stated amount (digits or number words to
    twenty); an item/drop/quest object must be **verifiable** —
    against the world's item registry, the run's inventory, or the
    quest registry — or be at least two significant words on a
    registry-less world. "I take one step", "I steal a glance",
    "I take on the challenge", "I buy a ticket" (no amount) and
    "Let's go." (no target) all stay silent.
  - **Phrasal verbs with the particle behind the object** —
    "leave the key behind", "put the binder down", "throw the key
    away": the object is what sits between verb and particle; if that
    object names a place it is a move after all ("leave the office
    behind").
  - **Matching** against the applied turn: `picked up X` / `lost X`
    changes via `softMatch` (substring either direction, then
    all-words-of-the-shorter, so "the key" matches "Brass key"); a
    move matches `applied.moved` by location (a move to a different
    place is its own note — "the move went to Reception instead");
    a pay matches any negative cash change (the world may set its own
    price); a quest matches a `quest:` change or an open run quest.
  - **`commit`** now persists `applied.advisories` on the run
    (`run.advisories`, capped at 50, same shape as rejections).
- `js/app.js` — in `App.worldTurn`, the audit runs on the final reply
  (so a repaired turn is judged by what it stood as); an unmatched
  claim may spend the **one** repair round, exactly like a rejection —
  the repair message gains a "The player asked for things the reply did
  not record" section ("If an action happened, add its missing tag; if
  it did not, say so in the prose"), and the rejection-only message is
  byte-for-byte the v1.17.0 one. Opted-out worlds (`ledgerV2: false`)
  are untouched, as with rejections.
- `js/views.js` + `css/app.css` — the world HUD renders advisories
  under rejections as blue **"not recorded:"** notes (`.wr-advisories`
  / `.wr-adv`), deliberately softer than the amber rejections: the
  prose may be right and the tags wrong.
- **Deliberately NOT built** (per the scope): the `scene_draft_v2`
  JSON transport — passage IDs, typed action lists, the tool-call
  channel. It needs function-calling providers and a 32k-class
  context; the tags are this app's scene draft, and Stages 1–2 made
  them honest.

### Tests

`tests/hordeworld-test.js` 309 → **353** (+44): every kind fires and
is silenced by its matching tag; wrong-object and wrong-place cases;
the world's own price; gain-is-not-a-spend; the idioms and negations
that stay silent; sentence-boundary discipline ("I pay. It was five."
and "I take. The key is stuck." are not claims); the phrasal particles
all three ways; two asks in one sentence; the cap at three; the
totality contract (null world, garbage input); and `commit`
persisting + capping advisories. Full battery: 25 node suites /
**856 checks, 0 failing** (the two Playwright suites still need a
browser).

### Ship state (this segment)

Bumped 1.20.0 / code 43 / sw v31. Built
`HordeStudio-v1.20.0.apk` (318,619 B;
1afdca5284001dacfe5d545e746daa36a64cad2e64b11dda2d6788e228f71569 —
same keystore, in-place upgrade from code 42) and in-APK verified:
`auditClaims` + `CLAIM_PARTICLE` in hordeworld.js, `not recorded` in
views.js, `wr-adv` in app.css, sw v31, VERSION 1.20.0. Superseded
v1.19.0 root APK removed. Committed locally. Publish only on explicit
ask. This closes the Worlds v2 program: v1.17 ledger honesty, v1.18
checks, v1.19 knowledge gating, v1.20 scene discipline.

---

## v1.19.0 — Worlds: the world knows what NPCs know (2026-10-09)

### The ask

"Stage 3" — third stage of the Worlds v2 scope: knowledge gating. Lore
entries gain `knownBy`, NPC `secrets` stop being dead text, lore
matching gets scoring + a byte budget. Backward compatible: no
`knownBy` → `anyone`, exactly as before.

### The change

- `js/hordeworld.js`:
  - **parse** keeps the new fields: lorebook entries carry
    `knownBy` / `unlockQuest` / `unlockNpc`; entities carry
    `secretUnlock`.
  - **`loreVisible(world, run, entry)`** — the gate: `anyone`
    (default) | `faction:<id>` (player has standing with the faction —
    any score, being in the loop is what matters) | `npc:<id-or-name>`
    (present at the run's location) | `secret` (unlock via
    `unlockQuest` — the quest is open or done — or `unlockNpc` — the
    witness is present; no unlock condition = stays locked). Unknown
    gate words show rather than silently hide.
  - **`loreScore` / `loreHits`** — matching moved from
    first-come-substring to word-frequency scoring (occurrence count
    per keyword), best matches first, capped at 8 entries and a 1,536
    char budget (a single matching entry always gets in alone). This
    is what keeps a 120-place pack from eating the prompt. Signature
    gained the run (`loreHits(world, run, text, limit, budget)`).
  - **`secretLines(world, run, n)`** — upstream secrets are
    `{label, hint, truth}` (a plain string degrades to hint-only).
    While the NPC is present the referee gets the hint and, where a
    truth exists, an explicit "do not reveal the truth; it may only
    surface if the player earns it." When the entity's
    `secretUnlock` is met (`{quest}` flag or `{stat:{id,min}}`), the
    truth is injected marked "is revealed to the player." Secrets
    travel with the NPC, not the place.
  - **`describeLocation`** appends the secret lines per present NPC;
    **`buildPrompt`** passes the run to the gated/budgeted loreHits.
  - Policy Panic was NOT re-authored: all nine of its secrets work
    out of the box in hint-only mode (no `secretUnlock` declared),
    which is the safe default — truths still earn their telling.
- No api.js, views.js, css or index.html changes: this is pure
  prompt-engine work (the world files and engine are web-channel
  updates).

### Tests

`tests/hordeworld-test.js` 275 → **309** (+34): every gate (open,
faction with/without standing, npc present/absent, locked secret,
quest-unlock open AND done, witness-unlock present/absent); scoring
(repeated keyword outranks single, both still surface); the byte
budget (pile stops at the budget, total respected, a lone big match
still gets in); old-vs-new matcher snapshot on four Policy Panic
queries (same entry sets); the three-layer secret behaviour (hint
flows, truth out, "do not reveal" present; truth revealed at the quest
flag and at the stat threshold; secrets follow the NPC); and the
bundled world (its kept secrets now appear as hints — blinds, second
book — truths absent, in a place with a keeper, and absent where there
is no keeper). Two test bugs caught on the first run (a 1-char keyword
under the matcher's >2 rule; assuming reception had no
secret-keeper — it does). Full battery: 25 node suites / **812 checks,
0 failing** (the two Playwright suites still need a browser).

### Ship state (this segment)

Bumped 1.19.0 / code 42 / sw v30. Built
`HordeStudio-v1.19.0.apk` (310,427 B — same size as the v1.18.0
builds again, so the sha256 is the identity:
6b411a802fe70dee392943e9de266284639ef3a296bb78d545586386f108ac8c —
same keystore, in-place upgrade from code 41) and in-APK verified:
`loreVisible` + `secretLines` + budgeted `loreHits` in hordeworld.js,
sw v30, VERSION 1.19.0. Superseded v1.18.0 root APK removed. Committed
locally. Publish only on explicit ask.

---

## v1.18.0 — Worlds: checks with real consequences (2026-10-09)

### The ask

"Stage 2" — the second stage of the Worlds v2 scope: checks with real
consequences. Design per the scope: `[[roll:SPEC:check:NAME]]`, DC and
typed branches defined **on the world** (the model never writes
outcomes — upstream's core principle, "the engine derives the outcome
from applied state changes"), seeded dice, engine-applied branches,
HUD receipt, fail-safes.

### The change

- `js/hordeworld.js`:
  - **Seeded dice** — `imul32` + `nextRand(run)` (mulberry32); the seed
    is created in `start()` (`run.seed`) and persists with the run;
    old runs without a seed start from a constant. `roll()` takes an
    optional `rnd()` (defaults to `Math.random` for other callers), so
    plain rolls and checks roll the same seeded sequence. Same seed +
    same roll order → same outcomes, reproducibly (the battery
    relies on it).
  - **`parseCheckRequest`** — `"1d20:check:DEX"` → `{spec, name}`; a
    plain spec → null. On an opted-out world the whole tag is just an
    unparsable roll spec and is silently dropped, exactly as before.
  - **`checkDef(world, name)`** — worlds declare checks in
    `gameRules.checks` (`{stat, name, dc, on_success, on_failure}`);
    lookup by name or stat, case-insensitive.
  - **Branch vocabulary** — `parseBranchEffects` / `effectSummary` /
    `applyCheckEffects`: stats `{id:delta}`, cash, items, quests,
    clock minutes. World-authored data, trusted and applied by the
    engine; unknown keys ignored (the "malformed branch" clause of the
    scope loses its referent — the model can't author branches).
  - **`applyTags`** — a `roll` tag with a `:check:` suffix is recorded
    in `applied.checkRequests` (stripped, NOT rolled, nothing applied);
    malformed spec → rejection at parse time. Plain rolls now roll on
    the run's seeded generator.
  - **`resolveChecks(world, run, applied)`** — runs once per turn, in
    `finishTurn`, AFTER commit (so the verdict lands in the log right
    after the referee's line, and a repaired turn rolls exactly once):
    rolls each unique request (deduped by name), compares to the DC,
    applies the matching branch, pushes a `role: 'check'` log entry
    ("Dexterity check: 1d20 → 14 vs DC 10 — success (NERVE +1)").
    Unknown check name → dice still shown + rejection; malformed spec
    → rejection only.
  - **`buildPrompt`** — v2 worlds with checks are told: each check's
    name, DC and both branches' consequences (capped 10), the request
    format, and "never narrate or guess a check outcome, and request
    each check at most once per reply".
  - The `check` log role is kept as-is by the engine; the API layer
    already maps any non-user role to assistant (OpenAI path) or the
    referee name (Horde path), so no api.js change.
- `js/app.js` — `finishTurn` calls `resolveChecks` after commit,
  appends its rejections to the run's capped list, and renders the
  merged HUD object (changes + rejections + checks).
- `js/views.js` — `worldBubble` renders `check` entries as a compact
  centered verdict line, tinted green (success) / amber (failure);
  `worldHud` renders check chips (`DEX 14 vs 10 ✓`) under the change
  chips.
- `css/app.css` — `.wr-check-line.ok/.fail`, `.wr-check-chip.ok/.fail`.
- The bundled *Policy Panic* shipped with a small authored set of five
  checks (Nerve DC 10, Insight DC 11, Charm DC 11, Performance DC 12,
  Reputation DC 12 — branches using its own stats and dollars), added
  at the user's "publish with" — it was the first check-carrying
  world in the port; check-less worlds (and `ledgerV2:false` ones)
  play byte-identical to v1.17.0.

### Tests

`tests/hordeworld-test.js` 136 → **275** (+139): seeded determinism
(same seed → same dice, both across runs and across full
apply/commit/resolve sequences; different seed differs), request
parsing (stripped, recorded, nothing rolled early), the
total-vs-DC invariant over 25 fixed seeds with each seed asserting the
*matching* branch is the only one applied (and nothing else moved —
inventory/cash/quests/minutes), the guaranteed-success (dc 1) and
guaranteed-failure (dc 21) branches exercising the full effect
vocabulary, once-per-reply dedupe, unknown-check (dice shown +
rejection, nothing applied), malformed spec, opt-out legacy behaviour,
prompt contents (names, DCs, both branches, request format, the
never-narrate rule, absent for check-less worlds), and the verdict in
the next turn's context. Full battery: 25 node suites / **778 checks,
0 failing** (the two Playwright suites still need a browser).

### Ship state (this segment)

Bumped 1.18.0 / code 41 / sw v29. Built
`HordeStudio-v1.18.0.apk` (310,427 B — the pre-check build was the same
size, so the sha256 is the identity:
ba922f548980804fa8a3702de832247e15420b1266c7350e8f70d2dbfd46cec3 —
same keystore, in-place upgrade from code 40) and
in-APK verified:
`resolveChecks` + `nextRand` + `checkDef` in hordeworld.js,
`resolveChecks` call in app.js, `wr-check-line` / `wr-check-chip` in
views.js + css, the five checks in the bundled policy-panic world
file, sw v29, VERSION 1.18.0. Superseded v1.17.0 root APK
removed. Committed locally. Publish only on explicit ask.

---

## v1.17.0 — Worlds: the ledger stops lying (2026-10-09)

### The ask

"Scope the worlds idea" → scope written (4 stages; the scope doc, `WORLDSCOPE.md`, was pruned in the 2026-10-24 cleanup) →
"Start building stage 1 first". Stage 1 from the scope: validate every
referee tag against the world, show refusals, one bounded repair
round, a Correct-world-state screen. (Decision points in the scope doc
resolved by default: 1.x numbering, v2-on by default with per-world
opt-out, no items/quests registries exist in the bundled pack so those
validations are naturally no-ops there, repair always on.)

### The change

- `js/hordeworld.js`:
  - `ledgerV2(world)` — `world.ledgerV2 !== false` (opt-out for world
    files); `reachable(world, run, target)` — one-move reachability
    through the exit graph, lenient when the current place defines no
    exits (sketchy maps); `statBound(world)` — `gameRules.statBound`,
    default ±100; `itemNames(world)` / `questRegistry(world)` — null
    when the world declares no list (free-form, as before).
  - `applyTags` now refuses, per tag: unknown places; one-move
    teleports; cash/stat changes beyond the bound; items not in the
    world's list (and duplicates); dropping what you don't carry;
    tasks the world doesn't know / finishing tasks that aren't open;
    malformed rolls; non-numeric clock/cash/stat values. Every refusal
    is dropped from the text AND reported in `applied.rejections`
    `{tag, reason}`. Legacy (`ledgerV2:false`) path is byte-identical
    to the old behaviour.
  - `commit` — idempotent on the player's line (the app pushes the
    user message optimistically before the request; commit no longer
    duplicates it — fixes a long-standing bug where every world turn
    logged the player line twice, doubling bubbles and wasting prompt
    context), and records `applied.rejections` on the run (capped 50).
  - `correctState(world, run, corr)` — player-side ledger edits:
    location (any — corrections force), cash, per-stat values,
    inventory add/remove, task add/finish; returns the change list,
    keeps an audit trail in `run.corrections`.
  - `buildPrompt` — v2 worlds are told their tags will be checked and
    the bound; the item/task lists are named (capped 25/20);
    `role: 'correction'` log entries are filtered out of the referee's
    message context (the corrected state itself is in the system
    prompt).
- `js/app.js` `App.worldTurn` — when the applied turn has rejections
  (and the world is v2), ONE repair round: the model gets its own
  reply back plus the rejection reasons ("keep the same story beats,
  fix the tags"), with the system prompt rebuilt so partially applied
  (valid) changes are visible. Repair fails or comes back empty → the
  first reply stands, refusals stay on record. `App.go` branch
  `worldcorrect` + back arrow.
- `js/views.js` — HUD head gains a **correct state** pill (own class
  `wr-correct-btn`; the worldhud suite asserts small sheets carry no
  `wr-hud-toggle`, so it does not reuse that class); refused changes
  render under the change chips with reasons (`applied` object is now
  the third arg to `worldRun`/`worldHud`, arrays still accepted);
  `worldBubble` renders `correction` entries as a centered ledger note;
  new `Views.worldCorrect` screen: place (with reachability hint /
  "will be forced"), purse + per-stat number inputs, pockets chips
  with remove + add, tasks with Done + add; save loops one
  `correctState` call per change, logs `State corrected: …`, re-renders
  the run with the chips.
- `index.html` — `data-screen="worldcorrect"` section.
- `css/app.css` — `.wr-rej` (amber warning lines), `.wr-note` (dashed
  ledger note), `.wr-correct-btn`, `.wc-*` (correction screen).
- The tag FORMAT is unchanged — existing runs and worlds load and play
  exactly as before; validation is per-world and non-fatal (a run can
  never get stuck: refusals log, prose is kept, the turn completes).

### Tests

`tests/hordeworld-test.js` 76 → **136** (60 new): reachability
(real-world teleport refused with reason, no-exit leniency, id + name
fallbacks, same-place moves), bounds (±statBound, default 100,
malformed values), items (registry membership, canonical names,
duplicates, drop-what-you-don't-carry, free-form without a registry,
opt-out), tasks (known/unknown, ghost finishes, free-form), rolls
(malformed refused v2 / silently dropped legacy, valid still rolls),
rejection bookkeeping (recorded on the run, capped 50, turn-numbered),
commit idempotency (optimistic push not duplicated; fresh commit still
logs both sides), `correctState` (every mutation + empty + audit
trail), prompt (rules line v2-only, item/task lists, correction notes
excluded from context). One regression caught and fixed during the
segment: the correction button initially reused the `wr-hud-toggle`
class, which the worldhud suite pins to the sheet fold only — own
class added. Full battery: 25 node suites / **639 checks, 0 failing**
(the two Playwright suites still need a browser).

### Ship state (this segment)

Bumped 1.17.0 / code 40 / sw v28. Built
`HordeStudio-v1.17.0.apk` (306,331 B; sha256
92b9b372579c2a13cc31b533cbc9a6a2acfa5ef4e2d13d6e77ee86fba79350d1 is
the identity — same keystore, in-place upgrade from code 39) and
in-APK verified:
`ledgerV2` + `correctState` + rejection code in hordeworld.js,
`repairOnce` + `worldcorrect` branch in app.js, `Views.worldCorrect`
+ `wr-rej` markup in views.js, `worldcorrect` section in index.html,
sw v28, VERSION 1.17.0. Superseded v1.16.0 root APK removed. Committed
locally. Publish only on explicit ask.

---

## v1.16.0 — the default system prompt speaks the RP formatting language (2026-10-06)

### The ask

While roleplaying, the user noticed the model reads `"she is so
beautiful"` (quoted) as spoken dialogue and bare `she is so beautiful`
as a thought — and asked for a specific "quotation" for thoughts.
Answer (RP convention, not app behaviour): double quotes = speech,
**asterisk italics** = thoughts/actions. The user then asked for the
convention to be added to the default system prompt so the model
follows it consistently instead of guessing each time.

### The change

- `store.js`: `DEFAULT_SYSTEM` gains one sentence — "Use double quotes
  for spoken dialogue and asterisk italics (*like this*) for thoughts
  and actions." — placed after the style sentence. The pre-1.16.0 text
  is kept verbatim as `LEGACY_SYSTEM`.
- `store.js` `init()`: one-time migration, same pattern as the
  personaSchema migration — if the saved `systemPrompt` is
  **byte-identical** to `LEGACY_SYSTEM` (never edited), it is replaced
  with the new default and persisted. Any edit, even one character,
  leaves the user's prompt completely untouched.
- `store.js`: `Store.defaultSystem` exported.
- `views.js`: **Reset to default** now sets `Store.defaultSystem`
  instead of a hardcoded copy — which had gone stale (predated the
  formatting line AND the prompt's closing "write only what the
  character does and says" sentence). Duplication eliminated.
- The display side needed no change: `md()` in ui.js already renders
  `*text*` as italics, so model thoughts show italicised with no
  literal asterisks on screen. The prompt field is a plain textarea
  (escaped text), so the asterisks in the default render literally
  where the user edits them.

### Tests

New suite `tests/sysprompt-test.js` (9 checks, fake-IDB harness in the
persona-test mould): fresh install gets the line; legacy-default
install is upgraded in memory AND persisted; one-char-edit and fully
custom prompts are byte-identical after init; `Store.defaultSystem`
export matches. Full battery: 25 node suites / 579 checks, 0 failing
(the two Playwright suites — update, typing — still need a browser and
don't run in this sandbox).

### Ship state (this segment)

Bumped 1.16.0 / code 39 / sw v27. Built
`HordeStudio-v1.16.0.apk` (302,235 B; sha256
728d13a3fe4042dbcd6be7adcfb2ae4b3498d89c6108963870fc6ba7e14d1658 is
the identity — same keystore, in-place upgrade from code 38) and
in-APK verified:
`DEFAULT_SYSTEM` with the line + `LEGACY_SYSTEM` + migration +
`defaultSystem` export in store.js, `Store.defaultSystem` in the
views.js reset handler, sw v27, VERSION 1.16.0. Superseded
v1.15.0 root APK removed after build. Committed locally. Publish
(push + release + channel) only on explicit ask.

---

## v1.15.0 — settings menu overhaul: personas and section screens (2026-10-04/06)

### The report

Two requests, one overhaul. First: "In settings, with each persona
added, the settings menu gets longer. Can you create a button for
Personas that opens its dedicated menu, in which you can manage your
personas? The button should stay in settings." Then, on the same
theme: "Do the same for the other ones. Connections, Generation,
System prompt, AI Horde · images &amp; free text, Memory, Data,
Storage."

Built in two local segments (persona screen, then the hub). The first
was never published on its own, so this single release ships both and
the published series goes 1.14.0 → 1.15.0. (Originally versioned as
1.15.0 + 1.16.0; renumbered at the user's suggestion before the
publish ask, because shipping the hub as 1.16.0 would have left a
hole in the published series for the unpublished persona screen.)

### The change

Part 1 — the persona screen:

- `index.html`: new `<section data-screen="personas">` with
  `#personas-body`.
- `views.js`: the per-persona row builder extracted into shared
  `personaRowsHtml(personas, activeId)` (same markup: name input,
  description, active pill / Switch-to, delete). `Views.personas`
  renders the list + "Add persona" and binds the same handlers.
  Settings keeps a fixed-length **Manage personas · N** row.
- `app.js`: `App.go` `personas` branch (title, "N identities" sub,
  back arrow); `personaReturnScreen`'s `MAIN_SCREENS` gains
  `'personas'` (create/switch from that screen stay on it);
  `App.editPersona`'s in-place row-label refresh keys off
  `'personas'` (caret/scroll preserved); `App.deletePersona`
  returns to `'personas'` when deleted from there.

Part 2 — the hub (every remaining group on its own screen):

- `index.html`: one shared sub-screen
  `<section data-screen="settings-x"><div id="settings-x-body">` —
  all nine sections render into the same body, per section.
- `views.js`: the monolithic `Views.settings` is split:
  - `Views.SETTINGS_SECTIONS` — key → {title, hint, icon, view} for
    Connection, Generation, You, System prompt, AI Horde, Memory,
    Data, Storage, App updates (icons restricted to existing ICONS;
    the old Storage `icon('map')` referenced a non-existent icon and
    rendered an empty svg — Storage now uses `copy`).
  - `settingsScope(body)` — shared bind/set/range/toggle helpers,
    scoped to the sub-screen body (ids can't collide).
  - `settingsUpdateInfo()` — version/update-channel facts shared by
    the hub (About) and the update screen.
  - `Views.settings` — the hub: one row per section (icon, title,
    hint, chevron; the personas row carries the live count) + About
    footer. Row tap → `App.openSettings(k)` (or `App.go('personas')`).
  - Nine sub-views — `settingsConnection` … `settingsUpdate` — each
    with the group's markup and handlers moved over verbatim;
    re-render targets changed from the whole screen to the current
    sub-view (provider change, name change, system-prompt reset,
    restore).
- `app.js`: `App.state.settingsSection` (default 'connection');
  `App.openSettings(sec)`; the `App.go` `settings-x` branch (title
  from the section table, dispatch to the sub-view); back arrow on
  `settings-x`; the bottom nav keeps the Settings tab highlighted on
  sub-screens (`navName`). `App.mountInstall` still appends its PWA
  button to the hub's last group (now About) — unchanged.
- Back navigation is stack-based as before: hub → section pushes
  'settings'; the back button / arrow pops to the hub.

### Tests

No data-layer change — the full battery (24 node suites / 570 checks)
stays green across both segments. The new surface is DOM navigation:
verified by code review + `node --check` + grep (all nine sub-views
present, no stale references to the old inline groups; the
`activeId` used by the "You" hint is intact in its new scope —
caught by grep after the first move).

### Ship state (this segment)

Renumbered 1.16.0 → **1.15.0 / code 38 / sw v26** (sw stays one step
ahead of the live v25). README: one merged "What's new in v1.15.0"
section covering both parts, header/Download → v1.15.0. Built
`HordeStudio-v1.15.0.apk` (302,235 B; sha256
70178394068b9a67b1ddfb0eb2147c36630368e177c4769cd776099682efcdca is
the identity — same keystore, in-place upgrade from code 37) and
in-APK verified:
personas + settings-x sections in index.html, `Views.personas` +
`SETTINGS_SECTIONS` + the nine sub-views in views.js, the App.go
branches + `App.openSettings` in app.js, sw v26, store 1.15.0.
Superseded v1.16.0 root APK removed (it was a renumber of this build).
Committed locally. Publish (push + release + channel) only on
explicit ask.

---

## v1.14.0 — persona bar on the Chats screen (2026-10-01)

### The report

"I once got scared that my chats were gone, because I created a new
persona and my chats page was empty." True — and by design: every persona
keeps its own threads with every character, and a fresh persona has none.
But the persona switcher bar only existed on Cast, and switching/creating
a persona always bounced to Cast, so from Chats the blank list read as
data loss.

### The change

- `index.html`: new `#chat-persona-bar` (class `persona-bar`) at the top
  of the Chats screen, above `#chat-list`. Same CSS, same chips as Cast.
- `views.js` `renderPersonaBar()` now fills **every** `.persona-bar`
  element from one code path (Cast + Chats stay in step; listeners live on
  the chips, which are replaced each render — no duplicates).
  `Views.chats` calls it on render.
- Empty state: when the active identity's list is empty,
  `Views.chats` asks `Store.sessionTotal()`; if another identity holds
  conversations, the text swaps to "No conversations as <identity> —
  Nothing was lost, your other conversations live under a different
  identity. Switch to it with the bar above." (Default text stays for a
  truly empty install.)
- `app.js`: `personaReturnScreen(was)` — after a persona switch or
  create, land on the current screen when it is a top-level screen
  (characters/life/chats/world/worlds/settings); sub-screens (a thread,
  the editor) still fall back to Cast. So tapping a chip on Chats
  re-renders Chats in place.
- `store.js`: new `sessionTotal()` — session count across all personas.

### Tests

New `tests/personachats-test.js` (13 checks, fake-IDB harness from
persona-test): both counts zero on an empty install; 2+2+1 distribution
across two personas + default; the scared moment (new persona sees zero
while the total says five); switching back restores exactly the same
lists; deleting a persona drops its chats from both counts. 24 node
suites green — 570 checks (557 + 13). The DOM behavior (bar rendering,
in-place re-render) is not unit-testable in this sandbox — verified by
code review + node --check, as before.

### Ship state (this segment)

Bumped 1.14.0 / code 37 / sw v25, README (v1.14.0 section + header/
Download) and NOTES updated. Built `HordeStudio-v1.14.0.apk`
(298,139 B — same size as v1.13.2; sha256
ea7cf19be64eff00a5f5c6abcab556f99d989efbe2aa7b7a64beac10a9438476 is the
identity — same keystore, in-place upgrade) and in-APK verified: the
chat-persona-bar element in the packaged index.html, the shared
multi-bar render in views.js, sessionTotal in store.js,
personaReturnScreen in app.js, sw v25, store 1.14.0.
Superseded v1.13.2 root APK removed.
**Published** on explicit ask: push `26c71d2..697f9a2`, release
`v1.14.0` with both assets (298,139 B each) downloading byte-identical
to the local build (sha256 above), live channel serving 1.14.0 / 37 /
`950b9c509ce4`.

---

## v1.13.2 — the weird symbols: repairing double-encoded card text (2026-10-01)

### The report

Screenshot of a fresh chat with "Along for the Ride": the reply is full of
`â` + boxes where apostrophes and quotes should be — `whereâs the
challenge`, `sheâd probably`, `work with.â□□`. Same family as the
v1.13.0 diagnosis, now visible end-to-end: the card's text (greeting,
persona) is **double-encoded** — UTF-8 bytes re-read as Windows-1252, so
the apostrophe of "she's" (E2 80 99) became the three characters â€™.
The model reads that in the card's greeting/persona and in its own older
replies, and starts **imitating** the mangled pattern in new text.

### The change

- `api.js` new `repairMojibake(text)` — the reverse transform:
  characters → cp1252 bytes (26-symbol table for the non-Latin-1 slots;
  C1 controls map back to their raw byte) → **strict** UTF-8 decode
  (`TextDecoder('utf-8', {fatal:true})`). The fatal decode is the safety
  net: it only succeeds when the whole byte string is genuinely
  double-encoded, so correct French (`château`, `été`), genuine euro
  signs and real curly quotes fail to decode and come back untouched. A
  repair that does not shorten the text or still carries markers (â Ã Â
  É È Ê Ë Î Ï æ) is rejected; a char beyond cp1252 aborts the whole
  repair. Idempotent — repaired text has no markers.
- Wired into `plainText` (after tag strip + entity unescape), so import
  and every character-sheet/example/always-remember field are repaired
  for **existing cards without re-import**.
- Wired into the stored-message context: `buildPrompt` history,
  `buildChat` history, `summarize` transcript + existing summary/facts,
  and the sheet's "Story so far"/"Established facts" — so an existing
  chat stops feeding the model its own imitated mojibake, and new
  summaries are generated from clean context. Converges within a few
  replies; the old visible messages keep the stored text (delete/edit
  them if wanted), same as the v1.13.1 HTML case.
- No stored-data migration: repair is prompt-side only, by design
  (never silently rewrite what the user sees).

### Tests

New `tests/mojibake-test.js` (25 checks): the reported patterns
(`sheâ€™d`, `whereâ€™s`, closing-quote shape, em dash), cp1252 round-trips
for quotes/accents, clean-text guarantees (English, correct French with
and without a marker, euro, genuine curly apostrophe, beyond-cp1252,
incomplete sequences), idempotence, plainText composition (tags +
entities + mojibake in one string), and the wire prompt / chat messages
carrying no mojibake with persona, stored reply, user message, summary
and facts all verified. 23 node suites green — 557 checks (532 + 25).

### Ship state (this segment)

Bumped 1.13.2 / code 36 / sw v24, README (v1.13.2 section + header/
Download) and NOTES updated. Built `HordeStudio-v1.13.2.apk`
(298,139 B — same size as v1.13.1; sha256
d16a03733cc9ba59253c576d923fa25b8fd73d0fb9e83f663514edca2fbacc3b is the
identity — same keystore, in-place upgrade) and in-APK verified: the
repairMojibake definition + its eight wired call sites (plainText,
sheet memory, both prompt builders, summarize) in the packaged api.js,
sw v24, store 1.13.2.
Superseded v1.13.1 root APK removed.
**Published** on explicit ask: push `9b33fe6..07db9e0`, release
`v1.13.2` with both assets (298,139 B each) downloading byte-identical
to the local build (sha256 above), live channel serving 1.13.2 / 36 /
`984fb605e12a`.

---

## v1.13.1 — cards stop leaking their HTML (2026-10-01)

### The report

Screenshot: a Janitor AI card ("Along for the Ride") whose description
embeds the bot's avatar as
`<p><img src="https://ella.janitorai.com/media-approved/…webp?width=600"></p>`.
The model read the markup from the character sheet and typed it back into
the reply as literal text; the reply renderer (correctly) showed it as
text. "Was that supposed to load an image, or random link?" — answered:
the link is the card's own avatar; nothing is supposed to load it (model
replies are text, never rendered HTML — a volunteer model must not be able
to inject scripts); the model just echoed the card's markup.

### The change

- `api.js` new `plainText(text)` — card HTML → plain prose: script/style
  blocks removed with contents, `<br>`/`</p>`/`</div>`/… → line breaks,
  all other tags dropped (with their URLs), numeric + common named
  entities unescaped (`&nbsp; &amp; &lt; &gt; &quot; &apos;`; unknown
  entities left as written), excess blank lines collapsed. No-op for text
  without `<` or `&`; idempotent.
- Prompt time: `charSheet` cleans persona, scenario, lorebook contents
  and the always-remember note; `examplesToMessages` cleans the example
  dialogue first (so a `<br>` between speakers splits into turns).
  Already-imported cards stop echoing markup with no re-import.
- Import time: `App.importCard` runs persona/scenario/greeting/examples/
  postHistory/lorebook contents through `plainText` right after
  `cardToCharacter`, so new cards arrive clean (greeting included).
- Reply rendering unchanged: model HTML still shows as text, never
  executed.

### Tests

New `tests/cardhtml-test.js` (19 checks): no-op/stray-`<` safety, br/
paragraph breaks, img drop, link caption kept, script removal, entities,
unknown entities, the exact reported Janitor greeting, idempotence,
examples `<br>` splitting, and the wire prompt (Horde `buildPrompt` and
chat `buildChat`) carrying no markup with the prose intact. 22 node
suites green — 532 checks (513 + 19); the two Playwright suites remain
unrunnable in this sandbox, unchanged.

### Ship state (this segment)

Bumped 1.13.1 / code 35 / sw v23, README (v1.13.1 section + header/
Download) and NOTES updated. Built `HordeStudio-v1.13.1.apk`
(298,139 B — same size as v1.13.0; sha256
c4b7abab66739346e91b466a62e18d46d1e425ef4cb332c1057d64c874bf2fa5 is the
identity — same keystore, in-place upgrade) and in-APK verified: the
plainText definition + the five charSheet/examples call sites in the
packaged api.js, the import cleaning in app.js, sw v23, store 1.13.1.
Superseded v1.13.0 root APK removed.
**Published** on explicit ask: push `5c4aa4d..d20c606`, release
`v1.13.1` with both assets (298,139 B each) downloading byte-identical
to the local build (sha256 above), live channel serving 1.13.1 / 35 /
`06cfeec74ebe`.

---

## v1.13.0 — internal state: characters keep their own heads (2026-09-30)

### The ask

From the 18.2.1 upstream review: build the *concept* behind the Freaky
Frankenstein preset, natively — "a per-character internal state block
(mood/intents/flags, collapsible in chat, carried in the prompt each
turn). Do this one please."

### The change

- `api.js`: new `statePrompt(char)` — when `char.stateTracking === true`
  (and the character is not a virtual human), the character sheet gains
  "Your current internal state:" (only the non-empty fields; "not
  established yet" before the first) plus a fixed instruction to end every
  reply with `<state>\nmood: …\nintent: …\nflags: …\n</state>`, hidden from
  the reader. `parseState(text)` (last block wins; case-insensitive;
  unknown keys ignored; >1200 chars or no usable key → null) and
  `stripState(text)` (removes every block). The tag is `<state>` on
  purpose — `internal` is in the stripThinking tag list and would be eaten.
- `app.js` `generateReply`: after the final text, when tracking is on the
  block is parsed out, the visible text stripped, and the character's
  `state` updated (`by: 'model'`) before the message is stored/shown; the
  strip re-renders. `App.editCharState(char)` — sheet from the strip to
  set mood/intent/flags by hand (`by: 'user'`).
- `views.js`: `stateStrip(char)` renders the collapsible strip in
  `#char-state` (mood is the collapsed headline; expanded: three rows +
  Edit button); the editor gains an **Internal state** group (toggle +
  three inputs, hidden for VH characters, who keep the simulation-driven
  Inner state sliders); `collect()` carries the fields into the save.
- `index.html`/`app.css`: the `#char-state` slot above the thread +
  `.char-state` styling. `store.js` `blankCharacter` defaults
  (`stateTracking: false`, empty state) — existing characters are
  unaffected until switched on.
- Data rides the character document: backups, exports and the IDB all
  carry it with no schema change. World runs (synthetic character without
  `stateTracking`) and VH background delivery (no parse path) are excluded
  by construction — the same VH-separation clause upstream 18.2.1 keeps.

### Tests

New `tests/internalstate-test.js` (28 checks): statePrompt on/off/partial/
fresh/VH, parseState (case-insensitivity, last-block-wins, unknown keys,
runaway size, no usable keys), stripState (end/middle/multiple/none),
buildPrompt integration (section present, history intact, VH excluded,
fresh state) and a reply round trip. 21 node suites green — 513 checks
(485 + 28); the two Playwright suites remain unrunnable in this sandbox,
unchanged.

### Ship state (this segment)

Bumped 1.13.0 / code 34 / sw v22, README (v1.13.0 section + Chats line +
header/Download) and NOTES updated. Built `HordeStudio-v1.13.0.apk`
(298,139 B — a different size at last; sha256
c04baac8494c715a6c01cec3fb948d74fed474369dd85708d28cc412c2c0ef8b — same
keystore, in-place upgrade) and in-APK verified: statePrompt/parseState
markers in the
packaged api.js, the generateReply parse block in app.js, stateStrip +
editor group in views.js, `#char-state` in index.html, `.char-state` in
app.css, sw v22, store 1.13.0. Superseded v1.12.0 root APK removed.
Committed locally (the local commit was again lost to a workspace
snapshot restore at the turn boundary; the working tree carried it
intact). Published on explicit ask: push `7716a47`; the release
workflow made release `v1.13.0` (two assets, downloaded byte-identical,
sha above) and the live channel now serves webRev `924f20bd6343`
(verified against the Pages URL).

---

## v1.12.0 — card import keeps the card's face (2026-09-30)

### The ask

Screenshot of the Cast: every imported card shows the generic silhouette.
"When you import a character card, it imports the data but not the image.
Can you make it import the image too?"

### The change

- `store.js` `cardToCharacter`: the avatar was hard-coded to `''` in both
  branches — now v2 and v3 pick up `char_x` (the SillyTavern avatar field).
  New `Store.cardAvatar` validator accepts data: image URIs and http(s)
  URLs; a relative path (another install's `charx/...` file) is dropped —
  it would be a broken `<img>` here.
- `store.js` `readCardFile` PNG branch: a PNG-embedded card IS its own
  avatar (ST stores the picture in the file, not the JSON) — when the
  embedded JSON has no usable char_x of its own, the PNG file itself is
  attached as a data URI (v3 cards carry it inside `data`, v2 top-level).
- `store.js` `characterToCard`: export writes `char_x` back out (round trip).
- `views.js` `normalizeDataUrl(dataUrl, maxDim)`: the same normalization as
  the file-based `normalizeImage` (512 px long edge, PNG only with real
  transparency, JPEG 0.85 otherwise) for data URIs. Web URLs, non-image
  data URIs, images already under the cap, and decode failures pass through
  unchanged — the card's original bytes are never lost.
- `app.js` `importCard`: runs the avatar through the normalizer before the
  import sheet.

### The update-path audit (pre-publish ask)

"Remove or modify any update option that will result in deleting all your
chats." Full audit of every update path — the files-only swap (`finishSwap`:
`files/web.tmp` → `files/web`, a single rename), Reset to shipped files
(`clearWebUpdate`: deletes only `files/web*`), the SW/cache reload, the
boot-time auto-apply and watchdog rollbacks, and the APK install
(DownloadManager + Android's own install screen): **none of them can reach
chat storage**. Chats live in the WebView's IndexedDB (DOM storage, default
data path — the app sets no custom database path), a directory no update
code ever opens; the IDB migrations are purely additive (v3,
`if (!contains) createObjectStore`), so a files update cannot drop stores
either. The only in-app eraser stays the explicit "Erase all characters and
chats" button (danger confirm, Data section — a data action, not an update).
The one update option that replaces the app itself (Install app update /
Update everything) is now gated with a confirm that states the data promise
before the download starts — "Installing over the current app keeps all your
chats and characters — data is only lost if you uninstall the app first" —
and both install prompts now carry the same sentence in their descriptions
(`views.js` `beginInstall`).

### Tests

New `tests/card-avatar-test.js` (23 checks): cardAvatar pass/reject, v2 + v3
import keeping data URIs / web URLs, relative paths dropped, the
PNG-embedded branch attaching the file itself with a fake PNG carrying a
real tEXt ccv3 chunk (v3 → `data.char_x`, v2 → top-level), the JSON's own
char_x winning, export round trip, and the normalizer (800×600 → 512×384
JPEG, alpha → PNG, under-cap kept, web URL / non-image / decode failure
unchanged). 20 node suites green — 485 checks (462 + 23 new); the two
Playwright suites remain unrunnable in this sandbox (no playwright-core /
browser), unchanged from before.

### Ship state (this segment)

Bumped 1.12.0 / code 33 / sw v21, README (v1.12.0 section + Cast line +
header/Download) and NOTES updated. Built `HordeStudio-v1.12.0.apk`
(294,043 B — four builds running at the same size; sha256
1c99bfeaa448b4f91e261df85db68ed5491df7a60e9e67d3c47f6792df4091d1 is the
identity — same keystore, in-place upgrade) and in-APK verified: the
cardAvatar/char_x markers in the packaged store.js, normalizeDataUrl in
views.js, the importCard normalizer call in app.js, the beginInstall
confirm in views.js, sw v21, store 1.12.0. Superseded v1.11.2 root APK
removed after the first v1.12.0 build; the gate rebuild overwrote the
v1.12.0 APK in place (same version name, new sha above).
Committed locally — squashed with the v1.11.2 changes into a single commit
(the per-version local commits were lost to a workspace snapshot restore;
see the v1.11.2 entry). Published on explicit ask: push `625a6db` carried
both versions; the release workflow made release `v1.12.0` (two assets,
downloaded byte-identical, sha above) and the live channel now serves
webRev `e5db10aaabab` (verified against the Pages URL).

---

## v1.11.2 — empty-reply retries 5 → 10 (2026-09-30)

### The ask

"Can you up the tries from 5 to 10?" — the Horde's blank-worker retry
budget (v1.8.0 era: 5 attempts / 45 s) ran out on busy days, where the
public cluster's empty rate means several blanks in a row.

### The change

`horde.js` text path: default `emptyTries` 5 → 10, clamp 6 → 10, and the
time budget 45 s → 90 s so 10 attempts are actually reachable (the budget
is the guard that keeps a hung worker from turning one message into a
long wait; 10 fast empties ≈ 30–60 s in practice). The error message and
the “(X of Y)” progress line are dynamic, so they update with the count —
no other change. Images keep their own 2-try budget.

### Tests

New `tests/horde-empty-retry-test.js` (10 checks) against the real
horde.js with a mocked API: an explicit count is honored (3 tries → 3
posts, “after 3 tries”), two blanks then success → tries=3, **the default
runs 10** (9 blanks then success on attempt 10 → 10 posts, progress “(1
of 10) … (9 of 10)”), and the time budget still caps the loop (a 1 ms
budget stops after the first blank — the mock gets a 30 ms poll delay so
the test is deterministic against Date.now() millisecond granularity).

### Ship state (this segment)

Bumped 1.11.2 / code 32 / sw v20, README (v1.11.2 section + Empty-replies
behavior + header/Download) and NOTES updated. 19 suites green — 462
checks (452 + 10 new). Built `HordeStudio-v1.11.2.apk` (294,043 B — three
builds running at the same size; sha256
ed8832839fb431a09f5a49dae4804239a9ef4dff885794138a7d33f28c4fdc29 is the
identity — same keystore, in-place upgrade) and in-APK verified: the
10-attempt / 90 s retry block is in the packaged horde.js, the v1.11.1
`.sheet-body` rule set still in app.css, sw v20, store 1.11.2.
Superseded v1.11.1 root APK removed (release assets keep that copy).
The per-version local commit (`d5c5674`) was lost to a workspace snapshot
restore (the .git directory reverted to the last published state at a turn
boundary); the changes ship folded into the v1.12.0 commit and were
published with it (`625a6db`) — content identical.
(Superseded by v1.12.0 — its root APK was removed after the v1.12.0 build.)

---

## v1.11.1 — the Edit message sheet stops shouting (2026-09-30)

### The report

Screenshot: the "Edit message" sheet rendered as a bright cream box with
washed-out light text on the dark app — "very disturbing to the eyes".

### The cause

Themed form-control styling only existed scoped to `.field` (the editor,
Settings) and `.composer` (the chat input). The Edit message sheet renders
its textarea directly into `.sheet-body`, so it fell back to the WebView's
default light form control while `color:inherit` gave it the app's light
text — light on light. Every sheet form field (Edit message, paste-a-URL,
…) had the same latent bug; the edit sheet just has the biggest one.

### The fix

`css/app.css` — form controls inside `.sheet-body` (text/password/url/
number inputs, textareas, selects) now get the same dark treatment as
`.field`: `--bg-2` background, `--text` color, `--line` border with the
accent focus border, `--dim` placeholders, tall vertical resize for
textareas. Pure CSS, no JS change. sw cache v18 → v19 (cache-first worker).

### Ship state (this segment)

Bumped 1.11.1 / code 31 / sw v19, README (v1.11.1 section + header/Download)
and NOTES updated. 18 suites unchanged (no JS touched) — rerun green for
the record. Built `HordeStudio-v1.11.1.apk` (294,043 B — again the same
size as v1.11.0; sha256
6c61d7a3028504c3fb50cffe2887b8dca346508a19eb7b65431e46d0324f44de is the
identity — same keystore, in-place upgrade) and in-APK verified: the
`.sheet-body` rule set is in the packaged app.css, sw v19, store 1.11.1.
Superseded v1.11.0 root APK removed (release assets keep that copy).
Published on explicit ask: push `b13b8e9..7098533`, release `v1.11.1`
(both assets; the downloaded release asset verified byte-identical to the
local build), channel verified after publish (1.11.1 / webRev
`4b6ef161b260`, sw v19, the `.sheet-body` rule set in the served app.css).

---

## v1.11.0 — choose which scenario to start from (2026-09-25)

### The ask

"some character cards have different scenarios. can the app let you choose
which one you want to start?"

SillyTavern cards can carry `scenario_list` — several starting scenarios.
The importer (`Store.cardToCharacter`) only read `data.scenario`, so every
card arrived with a single scenario and the rest of the list was dropped on
the floor.

### Implementation

- `store.js` — new pure `Store.scenarioList(data)`: trims, drops empties,
  dedupes order-preserving, and appends the card's declared default if the
  list forgot it (never lost). Both import branches now keep it:
  `scenarioList: [...]` on the character, and the character's `scenario`
  field (the one the prompt already injects as "Current situation:") holds
  the chosen one — v3: the card's declared default (or the first listed
  when the card has none), v2: the declared scenario or the first listed.
  `characterToCard` exports `scenario_list` back out, so the choices survive
  an export → re-import round trip.
- `views.js` — the editor's Scenario field head renders
  `Views.scenarioChip(char.scenarioList)` (empty for 0/1, a
  "Card scenarios (n)" chip from 2 up). Tapping it opens a `UI.sheet`
  listing the scenarios numbered with a 160-char preview; picking one puts
  the full text in the Scenario textarea — the user still reviews/edits and
  saves like any field (no hidden save path). `draft = Object.assign({},
  char)` already carried `scenarioList` into saves, so nothing else in the
  editor or the prompt changed.
- `tests/scenarios-test.js` — 30 checks: the normalizer (trim/dedupe/empty/
  order, default appended when unlisted, lone default, empty, non-array),
  v3 import (default selected, default-missing-from-list appended and still
  winning, no default → first listed, no scenarios at all → empty as
  before, persona merge unchanged), v2 import (empty scenario + list →
  first, declared wins, no list → single), export round trip (list out,
  chosen scenario alongside, re-import keeps it, absent when empty), and
  the chip helper (0/1 → none, 2+ → chip with the count).

### Ship state (this segment)

Bumped 1.11.0 / code 30 / sw v18, README (v1.11.0 section + Cast bullet +
header/Download) and NOTES updated. 18 suites green — 452 checks (422 + 30
new). Built `HordeStudio-v1.11.0.apk` (294,043 B, sha256
c433049b7e10a0590268778a84b704ea0b7d130ffee75541aeeb2fc673d7e9b2 — same
keystore, in-place upgrade from 1.10.0) and in-APK verified: scenarioList /
scenarioChip / 'Card scenarios' markers present, all v1.10.0 + older shipped
markers still present, store 1.11.0, sw v18. Superseded v1.10.0 root APK
removed (release assets keep that copy). Published on explicit ask: push
`e6eff6b..5a3aefe`, release `v1.11.0` (both assets; the downloaded release
asset verified byte-identical to the local build), channel verified after
publish (1.11.0 / webRev `04cefda4c30c`, sw v18, scenario markers in the
served bundle).

---

## v1.10.0 — upstream 18.2.0 alignment (2026-09-25)

### The ask

"horde studio 18.2.0 came out. please update the apk to this version. please
check that this update doesnt break the fixes you already made to the apk."

18.2.0 ("Virtual Human reliability, long-life storage and private always-on
hosting") is mostly desktop-scale. I ported the mobile-relevant parts and
documented what was intentionally left upstream. The acceptance criterion was
explicit: verify the shipped fixes don't regress.

### What 18.2.0 actually changed (fetched 2026-09-25)

Conversations: stable long-transcript DOM, separate foreground replies from
optional background work, LM Studio state-observer repair, editable-export
read-only, removed 5s maintenance race. Storage: bounded ledgers with
checkpoints, retention policies, compacted job prompts, resize/compress/dedup
imported images (keep transparency), service-wide storage inspection +
verified optimizer. Private always-on hosting (VH2 on a host machine).

### Mobile mapping — what I did

- **Foreground/background split (bug was real).** `App.vhOutreach` claimed
  `App.state.busy = true` up front and ran `genStart('…is typing…')` for
  AUTONOMOUS outreach, so a life tick blocked the user's `App.send` /
  `generateReply` and lit the working indicator. Now outreach claims a
  per-character slot `App.state.lifeBusy[char.id]` (a map, so two characters
  may run at once but one may not double-generate). Autonomous work never
  sets `busy` and never calls `genStart`; a manual nudge (`forced`) keeps the
  old foreground flag + banner. `bail()` releases whatever was claimed on
  every exit (success, failure, early return) — the 1.8.3 no-stuck-dots
  guarantee, extended to the life slot. `renderTyping`'s `working` formula
  (`genInfo || busy || bursting`) is untouched, so background work is
  invisible to the indicator.
- **Stable transcript / preserve scroll.** `Views.thread` (views.js) did a
  full `#thread` innerHTML rebuild, which reset `scrollTop`. Added
  `Views.threadAnchor(children, scrollTop)` (first message in view + depth +
  predecessor) and `Views.restoreThreadScroll(thread, anchor)` (restores
  offset; if the anchor message was deleted, the predecessor stands in at its
  top). The rebuild now captures the anchor pre-render (only when
  `!forceBottom`) and restores it post-render when `stickToBottom` declines.
  Fresh opens (forceBottom) still land on the last message (v1.8.1) and
  near-bottom re-renders still follow (v1.8.2) — both re-verified by
  threadscroll-test and new anchor checks.
- **Image normalization on avatar import.** `Views.normalizeImage(file,
  512)` downscales to a 512 px long edge and re-encodes PNG only when the
  picture has real transparency, JPEG 0.85 otherwise; falls back to the raw
  data URL if any step throws. The `av-file` handler now routes through it.
  Pure math (`imageTargetSize`, `imageMime`) is unit-tested.
- **Storage inspection (read-only).** Settings → Storage → "Show storage use"
  gathers characters/sessions/messages/worlds and renders
  `App.storageReport(data)` — a pure, unit-tested function that weighs text in
  UTF-16 bytes and base64 images at 3/4, reporting per-category and total.
  No optimizer: the port ships the inspection half.

### Mobile mapping — intentionally left upstream

- Private always-on VH2 hosting: needs a host machine (Docker/Caddy), not a
  phone. N/A.
- LM Studio state-observer 400 repair: our provider plumbing is the AI Horde
  + custom OpenAI-compatible, no LM Studio path. N/A.
- Editable-export read-only + 5s maintenance race: this port has no queued
  life-command flush on export and no periodic storage-maintenance timer.
  N/A (verified by grep: no `setInterval` in idb/store/vhuman).
- Full storage optimizer: desktop-scale (pauses lives, checks free space,
  replays). The port's fine-grained ledgers were already bounded by design
  (chronicle 40, feed 80, gallery 40), so "bound the ledgers" is already met.

### Regression check (the explicit criterion)

All 17 suites green (16 prior + new lifework-test, 43 checks) — including
threadscroll (11, the scroll fixes), editresend (25), retry (9),
horde-uncensored (20), aicreate (30), vhuman (16), updateflow (11), and the
world/persona suites. New `tests/lifework-test.js` covers the foreground/
background split (autonomous is background + a send mid-outreach goes
through; nudge is foreground; per-char slots; failure releases the slot),
the scroll anchor (mid-line restore, deleted-anchor predecessor, untouched
anchor, fresh open, near-bottom), the storage report (weights, empty, MB),
and the image math (downscale, no upscale, custom edge, jpeg/png).

### Ship state (this segment)

Bumped 1.10.0 / code 29 / sw v17, README (v1.10.0 section + VH/Chats bullets +
Download) and NOTES updated. Built `HordeStudio-v1.10.0.apk` (289,947 B,
sha256 3c67c8ab75c9457aa487c4dfe524906586d93dd34664fb9f2aacc68075324a34 —
same keystore, in-place upgrade from 1.9.2) and in-APK verified: the four new
feature markers plus the shipped-fix markers (editAndResend, 'Edit & resend',
retry, stickToBottom) and the versions (store 1.10.0, sw v17) are all in the
packaged assets. The superseded v1.9.2 root APK was removed (the release
assets keep that copy). Published on explicit ask: push
`a43f4bc..c9faad7`, release `v1.10.0` (both assets; the downloaded release
asset verified byte-identical to the local build), channel verified after
publish (1.10.0 / webRev `7bf5e7e106cb`, sw v17, new feature + shipped-fix
markers in the served bundle). The 422-check suite count above is the
no-regression record.

---

## v1.9.2 — edit-and-resend (2026-09-24)

### The ask

"if i type in a message and the response i get isnt to my liking. and after
a few rerolls i still dont like the response. can you make it so that after
i delete the response. i can edit my initial message and resend it after
the edit?"

### What existed

User messages already had Edit (in-place text swap, replies left stranded —
the reply no longer matched the message) and Delete; assistant replies had
Reroll/Continue/Edit/Copy/Delete. Nothing re-generated from an edited user
message.

### Implementation

- `App.send`'s post-arrival tail (retry-offer cleanup, VH pending-schedule
  vs immediate generation) extracted to `App.afterUserMessage(m)` — shared
  by a fresh send and by edit-and-resend, so a virtual human who is busy or
  asleep still answers a resent line on their own schedule.
- New `App.editAndResend(msg, text)`: guards (busy → 'busy', unchanged text
  → 'unchanged', both spend nothing) → if the message has successors, a
  danger confirm names exactly how many will be deleted → persists the edit
  (`Store.updateMessage`), deletes everything after it, re-renders the
  thread, then `App.afterUserMessage(msg)` — a plain `generateReply()` that
  answers the edited tail.
- The message-menu Edit handler: user messages now route through
  editAndResend (empty result rejected with a toast); assistant messages
  keep the plain in-place edit.
- `tests/editresend-test.js` (25 checks, app.js loaded in a VM with stubbed
  Store/Views/VH and a recorded generateReply): tail edit (no confirm, one
  generation, aimed at the edited tail), mid-thread edit (confirm names the
  2 cut messages, danger style, 'Edit & resend' label, both deleted, thread
  cut), declined confirm (nothing deleted/generated, text untouched), busy
  guard, unchanged no-op, and the VH pending path (no immediate generation,
  pending parked + persisted, system notice shown).

### Ship state (this segment)

Bumped 1.9.2 / code 28 / sw v16, README (v1.9.2 section + Chats bullet +
Download) updated, 16 suites green. Build + publish only on explicit ask.

## v1.9.1 — AI drafts under the Horde's 512-token limit (2026-09-24)

### The report

User screenshot: "Draft failed: Due to heavy demand, for requests over 512
tokens, the client needs to already have the required kudos. This request
requires 1328.57 kudos to fulfil." — pressed *Draft the whole person* with
the anonymous Horde.

### The cause

The AI Horde's demand-spike policy: when thailed: Due to heavy demand, for requests over 512
tokens, the client needs to already have the required kudos. This request
requires 1328.57 kudos to fulfil." — pressed *Draft the whole person* with
the anonymous Horde.

### The cause

The AI Horde's demand-spike policy: when the cluster is under heavy demand,
jobs with `max_length` **over 512 tokens** must be pre-paid with kudos. The
v1.9.0 whole-person draft asked for 900; world creation for 2,400. The
per-field chips (320/160/120), story summarise (320) and VH outreach (≤120)
were all already under the line — only the two v1.9.0 draft calls exceeded
it.

### The fix (upstream 18.1.0's bounded-drafting model)

- `hordeworld.js`: new pure `HW.assemble({places, people, rules})` — joins
  the three world-draft parts into one `.horde_world`-shaped object ready
  for `parse()` (missing parts degrade to parse defaults; no locations →
  parse still rejects). Exported for tests.
- Person draft (views.js): one 900-token request → **two** bounded requests
  (450 the person — name/tagline/persona<150w/scenario/greeting/examples;
  350 the life — 3 places, 5 routine entries, sleep, 2-3 people, diary,
  conditioned on the persona). The person lands in the fields as it comes;
  a failed life part keeps it and the toast says "press again to finish it".
  Button now reads "(2 requests)".
- World draft (app.js): one 2400-token request → **three** bounded requests
  (480 the places — 5-7 connected locations; 480 the people — 3-4 entities,
  factions, relationships; 480 the rules — dmPrompt 150-220 words, intro,
  startingLives told the real location ids, gameRules, hudConfig).
  `HW.assemble` → `HW.parse` → `HW.save`; stop-on-failure, nothing partial
  saved, status line per stage with live queue position. Button now reads
  "(3 requests)".
- All draft `max_length`s are now ≤ 480 < 512 — the anonymous client passes
  the kudos check even under heavy demand.
- `tests/aicreate-test.js`: 23 → 30 checks (assemble join, per-part
  survival, missing-places rejection, empty assemble rejection).

### Ship state (this segment)

Bumped 1.9.1 / code 27 / sw v15, README (v1.9.1 section + Features bullet +
Download) updated. Build + publish only on explicit ask.

## v1.9.0 — AI-assisted creation (2026-09-23)

### The ask

"horde studio 18.1.1 has a function to create your own virtual human. is
that function possible to be implemented into the apk? same with worlds.
you can use ai to help you create your own vh or world"

### What upstream actually is

The creation feature is **v18.1.0** (v18.1.1 is only VH reply-recovery +
a Windows patch): a rebuilt, page-scoped creation experience and "Safer
AI drafting" — retired whole-human generation, ONE bounded plain-text
request per selected field, the exact request count shown before
submission, opening a builder spends nothing, stop-on-failure (keep what
is done, retry only the affected field), and direction preservation
(unsettling/obsessive/antagonistic/eccentric/solitary stays that way,
not normalised into an agreeable template). The phone port applies the
same rules at phone scale.

### Implementation

- `api.js`:
  - `parseAiJson(text)` — pulls one JSON object out of a model reply,
    tolerating code fences, surrounding prose and trailing commas;
    returns null (never throws) when there is no usable object.
  - `aiJson(settings, prompt, maxTokens, onProgress)` — one bounded JSON
    request at temperature 0.3; Horde path maxWait 600, onProgress
    forwarded so a long world draft shows queue position instead of
    looking frozen.
- Editor (`views.js`): a *Create with AI* card shown on an empty sheet
  only (persona AND scenario AND greeting all blank) — one line of who
  they are → ONE request (900 tokens) → name/tagline (only if empty),
  persona/scenario/greeting/examples, and the VH life: places (3–5,
  snake-id, current place set to the first), routine (HH:MM-validated,
  ≤12), sleep (validated), people (closeness clamped -1..1,
  `VH.uid('pe')` ids), chronicle (diary beats). Direction preserved by
  the same clause the persona chip already carried. Re-renders the
  editor with the filled draft (the card disappears once the sheet is
  non-empty).
- Per-field *AI draft* chips now also on **scenario** (160 tokens) and
  **greeting** (120 tokens), same pattern as the existing persona chip.
- Worlds screen: *Create a world with AI* → sheet with a description →
  ONE request (2400 tokens) in the exact `.horde_world` shape →
  `HW.parse()` (the same importer a file import uses) → `HW.save()` →
  worlds screen. Malformed = status line in the sheet + press again; no
  auto-retry (app culture). Sheet stays open during generation with
  live queue status; Cancel is the other button.
- Prompt shape verified key-by-key against `HW.parse` (hordeworld.js
  :51): `_format` falls back to horde-world when locations+entities are
  present; locations[] is the only hard requirement; entities/factions/
  relationships/lorebook/startingLives/gameRules/hudConfig all
  normalise with defaults.
- `tests/aicreate-test.js` (23 checks): extractor (clean / fenced /
  prose-wrapped / trailing comma / garbage / empty / top-level array /
  unbalanced / nested), aiJson knobs (model, maxTokens, temp 0.3,
  apikey, maxWait 600, onProgress wired), malformed → null, and a
  model-shaped world through `HW.parse` end to end.

### Ship state (this segment)

Source done, 15 suites green (14 + aicreate), bumped 1.9.0 / code 26 /
sw v14, README + NOTES updated. **Build + publish only on explicit ask.**

## v1.8.3 — one-check updates + stuck-thinking fix (2026-09-23)

### The asks

1. "the thinking animation never stops" — the typing dots / working banner
   keep running after a reply.
2. "is there a way to make updating simpler. now its Check for updates →
   Apply now → Check for update → Install app update → Check for update →
   Apply now" — the update flow needs six actions and three re-checks.

### The stuck thinking dots

`working = App.genInfo || App.state.busy || App.state.bursting`. Every
`busy=true`/`genStart` site (generateReply, vhOutreach) clears in a final
`.then` chained after `.catch` — so **any throw inside the error handler
skips the cleanup and the dots run forever**. The error handler is exactly
the code path a Horde user hammers (≈1 in 4 jobs empty → 5 retries → throw
→ my v1.8.0 retry-chip block re-renders the thread inside the catch).
Fix: both error handlers wrapped in try/catch so they cannot throw, and
the final cleanup (`busy=false`, `abort=null`, `setStop(false)`,
`renderTyping()`) now runs unconditionally. Audited: only two `busy=true`
sites exist; `bursting` is balanced on both settle paths of deliverBurst;
`deliverPending` checks busy BEFORE clearing the pending session, so no
reply is silently dropped; api.js does not swallow Horde errors (no phantom
"…" replies); the image path uses no busy/genInfo state.

### The simpler update

Root cause of the six-tap flow: nothing was remembered between the three
Check presses, and applying web + installing APK + re-checking was left as
manual bookkeeping.

- **Guided check result (views.js):** one path per situation —
  newWeb only → *Apply now*; newApk only → *Install app update* (+ or in
  browser); both → primary **Update everything** (the install) with the
  promise "reopen the app — the new files apply themselves", plus a
  secondary *Files only — keep this app*.
- **Boot auto-apply (update.js):** the boot IIFE now records
  `hs.lastApkCode` each start. When the code goes up (fresh install or
  upgrade) and a remembered `hs.remote` exists that is **fresh** (<48h — a
  week-old remembered check would apply files OLDER than the new APK ships)
  and not already the overlay's revision, it runs `applyWebUpdate` with the
  remembered revision, flags `hs.pendingRev` (the existing boot watchdog
  covers crash-rollback), and reloads fresh. A failed auto-apply marks the
  version as seen (no retry loop on every boot) and says so.
- **Resulting flows:** files-only = Check, Apply (2 taps). Full update =
  Check, Update everything, Android's confirm, reopen — files apply
  themselves (3 taps, zero re-checks).
- Nothing here auto-downloads on its own: the check remains manual, and the
  auto-apply only consumes the answer to a check the user pressed.

### Where it landed

- `app.js` — generateReply + vhOutreach error handlers try/caught; final
  cleanup guaranteed.
- `views.js` — check-result rebuilt into guided single paths +
  `btn-upd-all` handler.
- `update.js` — boot IIFE: version-code marker + guarded auto-apply.
- `tests/updateflow-test.js` — new suite, 11 checks: fresh upgrade applies
  the remembered rev (+pending flag, +marker), no misfire on same code /
  no remote / stale remote / current overlay, one-behind overlay applies,
  first boot records the marker.

### Verification

- 14/14 runnable suites green (update-test is the playwright one, absent in
  sandbox — same as always).
- APK content-checked after build (btn-upd-all, auto-apply block,
  try/catch handlers, sw v13, store 1.8.3).
- Native wrapper untouched — the whole release is web + version bump, no
  new permissions.

## v1.8.2 — don't fight the reader (2026-09-23)

### The ask

"Ok so now it scrolls down by itself. But the moment i get a message it
scrolls to the last word. Then i need to scroll back up so i can read the
recieved message from it start. Can you make it so it scrolls to last
message. But when i send a message and i recieve the response, it doesant
go to the bottom" — keep open-at-last-message; stop the view jumping to the
last word while a reply is being read from its start.

### Root cause

Seven places in the chat path scrolled `#thread` unconditionally: the
reply-finished handler (the main yank — a completed reply always jumped to
its last word), the VH burst parts, autonomous outreach, photos, image
replies, `appendMessage` itself, and (guarded but separately) the stream
deltas. The streaming delta already respected a 260px near-bottom
threshold; everything else didn't.

### The fix

- **One helper, one rule.** `Views.stickToBottom(thread, force)` — scroll
  only if `force` or the user is within 260px of the bottom. Every
  main-chat scroll in app.js/views.js now goes through it; no raw
  `#thread.scrollTop` writes remain (only the open-time image re-jump and
  the world-run log, both deliberate).
- **Force** (always jump): opening a chat (forceBottom), your own send,
  the "they're asleep/busy" system note right after a send.
- **Guarded** (follow only if at the bottom): streaming deltas, a finished
  reply, burst parts, autonomous outreach, photos, image replies, and
  `appendMessage` (which now carries the guard, so the four call sites
  that scrolled after it needed no scroll of their own anymore).

### Where it landed

- `views.js` — `stickToBottom` (exported, returns whether it scrolled);
  `Views.thread` and `appendMessage` use it.
- `app.js` — onDelta, reply-finished, send, VH-delay note, burst, outreach,
  photo, image reply — all through the helper.
- `tests/threadscroll-test.js` — extended to 11 checks: follows at the
  bottom, follows within 260px, does NOT yank when 500px up, force still
  wins, appendMessage keeps a reader at 1000px and follows at the bottom.

### Verification

- Full suite 13/13 (307 + 6 new checks).
- Grepped the whole scroll inventory: zero unconditional `#thread`
  scrolls left; worldrun's log (separate screen, turn-based) untouched.
- CSS/layout: unchanged from 1.8.1 (no device re-verification needed).

## v1.8.1 — chats open on the last message (2026-09-22)

### The ask

"Every time you close the app and restart it. The chats start at the first
message, and you need to scroll down until last message. Can you make it so
it start at last message or a button that appears just at the start to
scroll automatically to last message" — open chats should start on the
latest message (or offer a jump-to-latest button).

### Root cause (found by reading, not guessing)

The chat screen was `.screen-chat{min-height:calc(100vh - bars)}` — a
**minimum** height, so a long conversation grew `.view` (min-height:100vh)
and the **window** became the scroller. The code, meanwhile, was written
for the other case: `Views.thread`, `appendMessage` and the streaming
`onDelta` all do `thread.scrollTop = thread.scrollHeight` on `#thread`,
which is a silent no-op when `.thread` (flex:1, overflow-y:auto) never
overflows because its container grew instead. And `App.go` ends with
`window.scrollTo(0,0)` — so every chat open reset the window to the top.
Short chats (content shorter than the viewport) never hit this, which is
why it looked like a fresh-start problem.

### The fix

- **CSS:** `.screen-chat` — `min-height` → `height` (100vh, with a
  `@supports (height:100dvh)` enhancement for mobile viewports). `.thread`
  is now always the real scroller, and every existing scrollTop call in the
  codebase works as written: bottom-on-open, follow-while-streaming,
  near-bottom re-renders.
- **JS:** `Views.thread(char, session, messages, streamingId, forceBottom)`
  — new 5th parameter. `App.openSession` (the funnel for every chat open:
  character card resume, chat list, new-chat greeting, fork) passes
  `true`, so a fresh open always lands on the last message even if the
  previous content's scroll position was mid-way. Images below the fold
  (generated art, avatars) load after the first jump and push the content
  down — a one-time `load` handler re-jumps as long as the user hasn't
  scrolled away (<160 px from the bottom).
- No jump button: with auto-scroll-on-open the button's job is done;
  offering the alternative the user suggested would have added UI for a
  state that no longer happens.

### Where it landed

- `css/app.css` — `.screen-chat` fixed height + comment explaining the trap.
- `views.js` — `Views.thread` forceBottom param + image-load re-jump.
- `app.js` — `App.openSession` passes forceBottom.
- `tests/threadscroll-test.js` — new suite, 5 checks, on a fake `#thread`
  with real scroll math: fresh open → bottom; top of a long previous chat →
  bottom; mid-scroll re-render keeps position; near-bottom re-render
  follows; streaming reply scrolls to bottom.

### Verification

- Full suite 13/13, all green (302 + 5 checks).
- CSS half (the actual scroller swap) is layout — verified on device per
  project convention, pinned in code comment + README.
- Worldrun (`#wr-thread`, different screen) and every other screen
  untouched — the change is scoped to `.screen-chat`.

## v1.8.0 — Retry button on a failed send (2026-09-20)

### The ask

"In horde mode. After 5 tryes the process stops. Can you add a button to the
last thing user send. To retry" — when a Horde send dies after the built-in
5-worker empty retry, the process stops with an error toast and the user has
to retype the message. They want a button on their last sent message to send
it again.

### Design

- **Flag on the message, chip in the renderer.** On failure, `generateReply`
  marks the last *user* message `retry = true` and re-renders the thread.
  `Views.messageHtml` renders a highlighted `↻ Retry` chip (first in the
  user bubble's `.msg-actions`) exactly when that flag is set. Assistant
  messages never get it. The flag survives re-renders (navigate away and
  back, the offer is still there) until it's cleared.
- **Retry = same message, fresh attempt.** The chip's handler clears the
  flag and calls `App.generateReply()` with no options — the existing user
  message stays put (no duplicate bubble, context identical to the original
  send) and a new assistant bubble is generated against the same history.
  The Horde re-dispatches to whatever worker is free. If that also fails,
  the catch flags it again — the chip stays, tap again.
- **Cleared when moot.** Any successful reply (the `generateReply` success
  path) and any fresh `App.send` clear all `retry` flags and remove any
  leftover `.chip.retry` from the DOM.
- **Only honest triggers.** The flag is set in the non-abort error branch,
  and only when the last stored message is a user message — so a failed VH
  outreach or a failed reroll (last message is an assistant bubbs.js` — chip in `messageHtml` (user bubbles only, `m.retry` gated);
  `Views.messageHtml` exported for testing.
- `css/app.css` — `.chip.retry` styling (accent colour, soft background).
- `tests/retry-test.js` — new suite, 9 checks: chip rendered for flagged
  user messages (with icon + highlight class + sibling chips intact), absent
  when unflagged, absent on assistant messages even when flagged, present
  for an empty message body.

### Verification

- Full suite 12/12, all green (293 + 9 checks).
- APK content-checked after build (chip string in views.js, retry action in
  app.js, `.chip.retry` in app.css, sw v10, store 1.8.0).

## v1.7.0 — “Any available (uncensored)” Horde text model (2026-09-20)

### The ask

“in horde text model theres an option that says Any available (fastest), can
you make an option any available (Uncensored) that targets any available
model but Uncensored ones only?” — a text-model option that uses any
available Horde model, restricted to uncensored ones.

### The API has no uncensored flag (verified empirically)

`GET /api/v2/status/models?type=text&model_state=all`
(Client-Agent + `apikey: 0000000000`) → 29 text models; each row carries
exactly `{name,count,eta,jobs,performance,queued,type}`. No safety or
uncensored field exists in the response, and the older endpoints
(`/api/v2/models`, `/api/v2/text/models`) 404. So “uncensored” must be a
name-pattern filter over the live model list — the community convention
(abliterated / heretic / uncensored), the same tags used in the
Termux/llama.cpp context.

### Design decisions

- **Sentinel value, not a model name.** `s.hordeTextModel =
  '__any_uncensored__'` (`Horde.ANY_UNCENSORED`), alongside `''` = no
  filter. All four Horde-text call sites in api.js (chat, memory summary,
  persona quickText, VH generateFree) keep passing the stored value through;
  resolution happens exactly once, inside `Horde.generateText`, before the
  payload is built.
- **Detection by name.** `Horde.isUncensored(name)`: marker
  `/abliterat|uncens|heretic/i` plus a short curated family list for the
  well-known uncensored models that ship without a marker
  (forgotten-safeword, stheno, magnum). Against the live 29-model list of
  2026-09-20 it flags exactly the marker models (Qwen3.8-27B-Uncensored,
  gemma-4-31B-it-heretic, Gemma-4-E4B-it-Ultra-Uncensored-Heretic,
  Judas-Uncensored, gemma-4-E4B-it-ultra-uncensored-heretic-Q4_K_M,
  Gemma-4-E4B-Uncensored-HauhauCS) plus Stheno ×3, Forgotten-Safeword and
  mini-magnum — and skips plain instruct and unmarked RP models (Skyfall,
  Behemoth, Cydonia, Angelic Eclipse, Nymphaea, Super-Nova).
- **“Any available” = has workers right now.** `anyUncensored()` =
  `onlineTextModels()` filtered by `isUncensored` — reuses the existing
  5-minute model-list cache, so no extra requests.
- **No silent censored fallback.** If zero uncensored models are online,
  `generateText` rejects with “No uncensored workers are online right now —
  use ‘Any available (fastest)’ or pick a specific model.” Falling back to a
  random instruct model would defeat the purpose of the option.
- **guardModel skips the sentinel** (it is not one model); the refusal lives
  in generateText, where the list is known.

### Where it landed

- `horde.js` — `ANY_UNCENSORED`, `isUncensored`, `anyUncensored`,
  `modelLabel`; `generateText` is now a thin wrapper over
  `generateTextCore(o, models)` that resolves the model first;
  `payload.models` is built from the resolved list.
- `app.js` — model sheet gains a third entry (text type only):
  value = sentinel, label “Any available (uncensored)”.
- `api.js` — `guardModel` passes the sentinel through.
- `views.js` — settings button shows `Horde.modelLabel(...)` so the sentinel
  renders as its option name.
- `store.js` — comment on `hordeTextModel`.
- `tests/horde-uncensored-test.js` — new suite, 20 checks: detector
  positives/negatives, availability filter (offline uncensored model
  excluded), the exact payload for '' / sentinel / named model (captured
  from the mocked `/generate/text/async` POST), and the refusal message.

### Verification

- Full suite 11/11 suites, 293 checks (273 + 20 new).
- Live sanity: on today's live list the sentinel resolves to 10 models, all
  count>0 (Qwen3.8-27B-Uncensored 4 workers, Forgotten-Safeword-22B 4,
  L3-8B-Stheno-v3.2 4, gemma-4-31B-it-heretic 3, mini-magnum-12b-v1.1 2, …).

### Limits / not ported

- Heuristic only: a model with no marker in its name and no family on the
  list is invisible to the option. `UNCENS_FAMILIES` is deliberately short;
  extend it when a new staple appears.
- No per-worker verification — the filter decides which *models* to ask for,
  not what a worker actually serves.
- Images: no equivalent option (the image model sheet is unchanged).

## v1.6.0 — upstream 18.1.0 alignment (2026-09-20)

### The ask

"Update the APK to the latest version" — clarified to mean upstream
`ddkhan24/hordestudio` 18.1.0, released 2026-09-20 08:22 UTC. Upstream
18.1.0 is a Virtual Humans 2.0 desktop release: rebuilt creation forms
(page builder, system map), three new engine subsystems (mind 685 lines,
cognition 95, embodiment 138), 52 Python backend modules reorganised into
`virtual_humans/backend/`, and behavioural fixes found by a 100-day
end-to-end scenario (docs/vh2/complex-100-day-e2e-20260920). Scope decided
with the user: **aligned port** — the behavioural fixes that make sense on
a phone, the desktop-only subsystems documented as not ported.

Method: GitHub compare API for `v18.0.4...v18.1.0` (2 commits, 296 files —
the repo tarballs are ~320 MB each and /tmp is a 1 GB tmpfs, so no
extracting), patches read for the simulation-relevant engines
(vh2-social-bonds, vh2-lifestyle/geography, vh2-decision, vh2-transport,
vh-simulation-core, vh-life-schema), plus the 18.0.2/18.0.3 release notes
to close the gap since the mobile app's last port (18.0.1, context budget).

### What the 100-day test actually found (and what the phone shared)

- **Social bonds:** completed contact activities never counted as bond
  evidence — only calendar-plan co-location did, so over 100 days
  relationships with supporting people flatlined. **The mobile engine had
  the identical bug**: `people[].closeness` was authored once and nothing
  in the engine ever touched it. → Ported.
- **Sleep:** urgent-sleep-pressure gate (pressure ≥ 85 → only sleep goals;
  ≥ 75 at home → propose sleep). Mobile sleep is a fixed window
  (`isAsleep` by time) — no pressure dynamics exist to fix. → Not
  applicable.
- **Meals:** poverty no longer suppresses essential meals (eat, record
  debt; home meals free). Mobile lives have no money/cost model — meals
  always happen. → Not applicable.
- **Travel:** embodiment-aware mode filtering (new embodiment subsystem).
  Mobile travel is a single walking/routed leg, no modes, no body profile.
  → Not applicable.
- **Decision temperature scaling** (uneven cognition) — mobile wander is a
  plain probability, no temperature. → Not applicable.

### Changes

1. `js/vhuman.js` — `VH.tickPeople` (wired into `tick` after needs, so
   travel/meal beats still win the chronicle slot): per-person
   `lastContact`; contact probability per awake hour by autonomy
   (off 0 / low 0.03 / medium 0.08 / high 0.16, ×1.5 when social need >
   0.7); a meeting is 15–120 min and moves closeness by 0.025–0.135
   (positive when the bond is not hostile, negative when it is); drift:
   only people with a recorded meeting fade, 0.012/day after 14 days of
   silence, capped at neutral. `CONTACT` table beside `WANDER`.
2. `js/views.js` — AI persona draft: the tagline becomes the character's
   direction with an explicit anti-normalisation instruction; "strengths,
   flaws" reworded to "strengths and flaws as they actually are". Still
   one bounded `quickText` request (320 tokens) filling the persona field
   only.
3. `js/app.js` — `vhOutreach`: a reply that is empty after
   `stripThinking`/`cleanReply` now throws into the existing backoff
   handler — no budget spent, no "…" bubble, no auto-resubmit. (18.0.3
   class.)
4. `js/views.js` — Life-editor place delete: cancels an ongoing trip to/from
   the place, moves them if it's where they are, clears `placeId` from
   diary events, and toasts exactly what happened.
5. Audits with no change needed: outreach budget was already deducted only
   on success with backoff (18.0.2/18.0.3 parity); no save-path truncation
   of long character text (all `slice`s are display/prompt-context);
   template + full portable-human export/import already v18-era. The
   *interactive* reply path keeps its "…" placeholder on an empty reply
   (app.js main generateReply): that flow has a built-in 3-attempt Horde
   retry, no budget to burn, nothing to wedge, and the bubble is
   re-rollable — so upstream's malformed-reply recovery changes behaviour
   there only for the worse.
6. `sw.js` cache `horde-studio-v7` → `horde-studio-v8` (SHELL changed;
   cache-first worker).

### Verification

New suite `tests/vhuman-test.js` — 16 checks, real `vhuman.js` in a VM
with a frozen `Date` (2026-09-20T10:00Z) and a steerable `Math.random`,
so the 100-day-class behaviour is provable: authored unmet people stay
exactly as written; met people drift gently and stop at neutral; a 24h
high-autonomy tick guarantees a recorded meeting that warms a warm bond
and sours a hostile one; no contact while asleep, at autonomy off, or when
the low-autonomy roll fails.

Full suite: **273 passed, 0 failed** (previous 257 + 16 new).

Not ported (desktop-only, documented in README): mind/cognition/embodiment
subsystems, embodiment-aware routing, sleep-pressure dynamics,
money/debt model, page-builder creation form, Python live backend,
worker-encoding/packaging fixes.

Not ported (desktop-only, documented in README): mind/cognition/embodiment
subsystems, embodiment-aware routing, sleep-pressure dynamics,
money/debt model, page-builder creation form, Python live backend,
worker-encoding/packaging fixes.
