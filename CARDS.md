# Character cards — what this app reads, keeps, and applies

How Horde Studio (v1.41.0) handles a character card, field by field. Written for
people who import cards from other frontends and export them again, and for
authors who want to know what a card may safely ask this app to do.

Three sentences of policy, then the tables.

**A field this app models is never damaged on the way through.** Anything it does
not model is kept as the card wrote it and put back on export — including unknown
extensions, book-level settings, legacy spellings and values this app would not
have chosen. Editing one field changes that field and nothing else; clearing one is
an edit too, and is written down as one (see
[what an export writes back](#what-an-export-writes-back)).

**Keeping has a shape limit, and it is not unconditional.** The copy is the card's
own JSON with two bounds on its *structure* — nothing deeper than 200 levels,
nothing past 60 000 values, 2 MB of text overall. A card beyond them keeps a
shorter copy, and the import names the paths that did not fit so you can keep the
original file; the export says it again at the moment you would rely on it. Inside
those bounds nothing is trimmed: a string of any length, an array of any length,
any depth up to the bound, all come back exactly as they went in. Picture keys are
the other exception — pictures the app has no place for stay in the copy but not
always in the export, and the export counts what it could not put back.

**Nothing is called supported just because it is kept.** Each table says which of
the two it is: *applied* means it changes what the model is sent, *preserved*
means it rides back out untouched and changes nothing here. Where a field is
preserved but not applied, the importer says so out loud, on the character, where
it can still be acted on.

## Contents of a card

| Card field | Here | Where it goes |
|---|---|---|
| `description`, `personality` | applied, together or apart | the character sheet's persona. The character sheet is one box by default; *the card's two fields* mode on the same screen keeps `description` and `personality` apart, so editing either one leaves the other as the author wrote it. Edited as one box, the merged text goes into `description` and `personality` is emptied — one string cannot be split back into two, and leaving the old half in place would send the model a persona it never saw. Switching between the two modes loses nothing either: see [the persona editor](#the-persona-editor-two-boxes-or-one). |
| `scenario` | applied | the situation line, with the `scenario_list` variant picker if the card carries one |
| `first_mes` | applied | the greeting |
| `alternate_greetings` | applied | the extra intros, swipeable in the chat (a greeting that repeats `first_mes` is not carried twice) |
| `mes_example` | applied | example dialogue, labelled as a sample and kept out of the transcript |
| `post_history_instructions` | applied, position is a choice | see [placement](#where-post_history_instructions-goes) |
| `system_prompt` | kept, shown, applied only when a person says so | see [the system prompt](#the-cards-own-system_prompt), with a one-tap option on the import review and in the editor |
| `character_book` | applied | the lorebook: see [matching](#lorebook-matching) |
| `name`, `tags`, `creatorcomment` | applied to the character record | `tags` fill the character's tagline; none of the three is sent to the model |
| `creator_notes`, `creator`, `character_version` | preserved | not sent to the model, per the spec's own instruction |
| V3 character fields with no Horde equivalent (`nickname`, `language`, `depth_prompt`, `creation_date`, `modification_date`) | preserved | returned verbatim on export; `depth_prompt` is not applied, because this app has no per-depth prompt slot |
| `extensions`, at card and entry level | preserved | every key the card had, with only `horde_studio` replaced by this app's own values |
| `char_x`, `image_1…n`, other picture keys | shown | the avatar and the card gallery; pictures the app has no place for (a background, an image inside a lore entry) are preserved in the card and the export says which ones it could not put back |
| `metadata` blobs from other clients | preserved | never rewritten, never merged into |
| `.charx` archives | not supported | no unzipper in the APK. A `.charx` cannot be imported or exported; use the `.json` or `.png` card |

## Where `post_history_instructions` goes

The text is put where the character's **Always-remember note** setting says, and
it is never sent twice:

| Choice | Position in the request | Used when |
|---|---|---|
| **End of the sheet** (default) | last inside the character sheet, above the examples and the transcript | what every version of this app has done; what a card imported before v1.40.0 keeps |
| **After the history** | after the transcript, *before* the app's own continuation/reroll instruction | a card that asks for its rule to be the last thing read, without letting it outvote the app's |
| **Not sent** | — | when the note is only there for other frontends |

Both request shapes answer the choice: the chat format puts it in the trailing
system turn, the text-completion format appends it after `Chat history:`. There is
no third path and no invented player message. The Prompt inspector shows the
request as it goes out, so the position can be checked rather than trusted.

**Markup is stripped from card text; the two tags this app reads are not.** Everything in
these fields goes through a plain-text pass, so a `<div>`, a `<br>`, a `<script>` and its
contents are gone before the model sees them. `rpg_update` and `state` are kept, in both
directions — a card that writes `end the reply with the <rpg_update> block` gets that
sentence to the model with the name still in it, and so does a worked example that shows
the wrapper. That is v1.48.13, and it is a fix, not a feature: until then the pass ate the
name out of the card's own instruction, leaving *"the  block is the ONLY way any of it
reaches the ledger"* — a rule whose subject had been deleted. A near-miss is still markup,
so `<rpg_updates>` and `<rpg_update2>` disappear like any other tag; spell it exactly.
Anything else the card wants the model to see as literal text has to avoid angle brackets.

Macros in that text (`{{char}}`, `{{user}}`, `{{original}}`, the pronouns) are
expanded at build time, not at import — so changing the global prompt changes what
`{{original}}` means, for cards imported before that macro existed too.

## The card's own `system_prompt`

Imported and kept even when unused, shown in full on the character, and applied
according to a three-way choice made **by a person**:

| Choice | The model is told |
|---|---|
| **Your prompt** (default) | the global prompt from Settings, or this character's own prompt box if it is filled in |
| **The card's** | the card's text instead, and nothing of the global prompt |
| **Both** | the global prompt, then the card's |

The V2 spec's own words are that a frontend's *default behaviour MUST be to
replace* the user's system prompt with the card's, with an empty field as the
exception. **This app deliberately does not default to that.** Its global prompt
carries the rules the mobile build runs on — plain prose, no narration written for
the player, the out-of-character convention — and a card that silently deletes
them is a worse surprise than a card whose extra rules go unread. The card's text
is imported, displayed, and one tap away; `Both` is the middle that lets an author
add without letting a card take away. This divergence is a product decision, not a
claim of compliance.

There are two one-tap ways to pick **The card's** without opening Settings. On the
**import review**, a toggle named **Use the card's own system prompt** appears when
the card carries a prompt; it is off by default, and pressing Import applies it
before saving. In the character's **System prompt** section, the chip
**Use the card’s own prompt** shows while the card's prompt is not in use; tapping
it picks the card's mode and hides the chip. The character's mode, the import
toggle and the Settings switch all set the same three-way choice. Nothing else
about the card changes when the toggle is used.

**A request in the card is a request, not a grant.** `extensions.horde_studio.system_prompt_source`
is this app's own key, so a card can carry it — and importing a card that says
`"card"` or `"combine"` does **not** set the mode. The ask is recorded on the
character as *the card asked for*, shown in the editor next to the three buttons,
named in the import notes, and carried back out on export so the author's word
survives. What applies it is a choice with a person in it:

* **the character's own mode** — picking one of the three buttons on the character;
* or **Settings → System prompt → "Cards may choose their prompt"** (off by
  default), which says *every card I import that asks gets its way, because I have
  decided that once, for myself*.

A character with its own choice never has it overridden by the setting, and a card
that never asked is untouched by it. The grant is never written into the card as a
new key: a key a card may set is a key a card may grant itself, so the setting
lives in this app's preferences and the per-character choice lives on the
character. Choosing **Your prompt** on a card that asked is also an explicit
answer — it is exported as `"app"`, so the refusal survives the round trip instead
of falling back to the card's request.

*One caveat, stated:* a character imported by v1.40.0 may already have had its mode
set by its card, because that version applied the ask on import. Nothing is
changed under it — the character keeps behaving as it has been — and the fix is
the button it never had: open the character, choose **Your prompt**, save.

`{{original}}` means "the prompt the app would have used without this card" in
every mode. In `Both` it resolves to nothing rather than repeating the global
prompt twice — the reference is satisfied by the copy already in front of the
card's text. An empty or missing `system_prompt` always falls back to the global
prompt, whatever the mode says.

## Generator tags and chat variables

Some cards carry randomizers and small variables. The definitions sit in an
AICC-format card under `data.generators`; a V3 card may also keep the same list
under `extensions.generators`. A `.st.png` export does not carry the definitions,
so the markers alone remain.

| The card or reply writes | What the app does |
|---|---|
| `[Create Name]` | rolls the generator called `Name` and puts its result in place of the tag |
| `[Create Name as=var]` | rolls it, stores the result under `var` and in `var.Field` names, and puts the result in place of the tag |
| `[Create Name quiet]` | rolls and stores it without printing anything |
| `[Create Name x2]` | rolls it twice; with `as=var`, stores `var.count` and `var.1.Field`, `var.2.Field` |
| `[Create Name Field=value]` | pins one field to `value` and rolls only the other fields |
| `[[set: var = value]]` | sets a chat variable; `+=` adds a number or appends to a list, `-=` subtracts |
| `{{getvar::var}}` or `{{getvar::var.Field}}` | reads a chat variable in any macros field and in the prompt |
| `[h]...[/h]` | hidden in the chat view; the prompt keeps the text without the tags |

A generator template wraps its hidden result in `[h]...[/h]`, so the roll feeds the
model but does not clutter the bubble. A `modelTriggerable` generator also rolls
when the model writes its tag in a reply; a generator without that flag never runs
from a reply. A tag whose definition is missing is hidden in the chat, so the
card's own fallback text shows instead. Rolls happen once, when a greeting is
opened or a reply is saved, and each greeting swipe keeps its own values. Editing,
swiping or deleting a message recomputes the chat variables from the transcript.
The stored text is not rewritten; the chat view, the prompt and the exported
reply each apply the markers as described here.

## Choice lines for Rin Chat cards

A card written for Rin Chat can ask the model to end each reply with lines like
`[[choice: short action]]`, each on its own line. Rin Chat turns those lines into
tappable choices. This app now does the same in the chat, at display time.

What the app does with a reply from the model:

| The model writes | What the player sees |
|---|---|
| one or more complete `[[choice: text]]` lines at the end of a reply, with optional blank lines between them | the raw lines are hidden and each text becomes a button under the reply, in the card's order |
| a trailing `[[choice: ...` line that has no closing `]]` yet (still being streamed) | hidden until it closes; no button yet |
| a `[[choice: ...]]` line in the middle of a reply, with prose after it | left as plain prose, exactly as written |
| an empty `[[choice: ]]` line | hidden; no button is made |
| anything in the player's own message | untouched; the player's text stays as typed |

Tapping a button fills the message box with that text for editing. It does **not**
send the message; the player can change the words first. The stored reply, its
alternate replies, the prompt and the exported card keep the raw `[[choice: ...]]`
lines. Only the bubble on screen splits them. The marker is read whatever its case
and spacing (`[[Choice: ...]]`, `[[ choice : ... ]]`), and the text is escaped
before it reaches the button.

**For a card author or a fixer.** This app adds no marker of its own and reads no
card field for choices; it reads the model's reply. To make buttons appear:

* keep the `[[choice: ...]]` lines in `system_prompt` (and in example or greeting
text if the card shows them) exactly in that bracket shape, each on its own line,
and ask the model to put them at the **end** of the reply;
* turn the card's own prompt on with the one-tap option described under
[the card's own `system_prompt`](#the-cards-own-system_prompt), or use `Both` if
the card only adds the rule;
* if the rule lives only in `depth_prompt` or in a greeting this app does not
apply, copy the rule into `system_prompt` or an authoring field. Do not rely on
those fields being sent.
* do not reword the marker, wrap it in another tag, or move it into the middle of
the prose. The app will then show it as ordinary text.

A card does not need this app's namespace to work, and choosing the card's prompt
does not change the stored message, the alternate greetings or the export.

## Lorebook matching

Entries are *candidates*, then *admitted*, then *placed*. Which of the card's
fields act on each stage:

| Stage | Field | Behaviour |
|---|---|---|
| candidate | `enabled` | `false` excludes the entry |
| candidate | `stage` | a staged entry appears only in a chat whose continuity stage matches exactly; `*` means always, blank means the entry is dark until the chat sets a stage — the Lore screen says which of these it is |
| candidate | `keys` | a key must stand on its own word edges ("label" does not match "labelling"), and a bare plural still counts ("gossip" matches "gossips") |
| candidate | `case_sensitive` | applied: a key written with capitals matches only those capitals. Word edges and the plural rule still apply |
| candidate | `selective` + `secondary_keys` | applied per V2's own comment: `selective: true` needs a key from `keys` **and** a key from `secondary_keys`. When `selective` is not `true`, `secondary_keys` is ignored. A secondary key alone never wakes an entry |
| admitted | `constant` | always admitted, ahead of everything else, while the budget lasts |
| admitted | `extensions.horde_studio.essential` | this app's own flag: admitted ahead of any entry that is not `constant`, so a tight budget spends itself on what the card says the story cannot do without. It does **not** lift the budget — an essential entry larger than the whole budget is sent alone, and the rest is cut and reported |
| admitted | *(nothing in the card)* | the default order is recency: a key in the message being answered beats a key from three turns back, which beats a key from six. This is the whole point of the selection and it is never replaced by book order |
| placed | `insertion_order`, `position`, `priority`, book `token_budget`, book `scan_depth` | applied **only** when the character has *Follow the card's lore order* on. See below |

**The window.** Keyword scanning reads the last **6 player turns** — in turns, not
messages, because messages-per-turn drifts as a chat runs. The same window is what
the transcript and the style lock read, and one request computes it once. A
character may widen the scan window from 1 to **24** turns; that changes only what
the scanner is allowed to *notice*, never how much history is sent. A card's own
`scan_depth` counts messages, so in compat mode it is halved into turns and is
only ever allowed to **shorten** the window.

**Compat mode** (*Follow the card's lore order*, off by default). Horde has one
place for world facts — a block inside the character sheet — so a book's ordering
has nothing to re-order unless the card's layout is asked for. With it on:
`position: before_char` / `after_char` split the admitted entries ahead of and
below the sheet, `insertion_order` sorts each group (lower number = higher up),
and when the book's `token_budget` is exceeded the entries with the lowest
`priority` are the ones that do not fit. Who is admitted does not change: the
candidates are still the entries the scan matched, ranked by relevance.

**Not honoured, and said so.** `selectiveLogic` is SillyTavern's, with four modes
that neither card spec defines; the boolean rule above is applied instead and the
import note plus the entry's own row name the field. `comment`, `display` and the
entry `id` spellings are carried and not applied — they change nothing about what
reaches the model, and they ride back out on export untouched. A `selective` or
`case_sensitive` that is neither `true` nor `false` is treated as absent, exactly as
the spec's boolean type implies, and is reported as malformed rather than guessed at.

**Honoured, but only if the player agrees.** `use_regex` on an entry, and
`recursive_scanning` (plus SillyTavern's `recursion_depth`, which the spec does not
define) on the book, are read by the matcher behind two switches in
Settings → System prompt, **both off**, beside the system-prompt one and for the same
reason: a card's keys are user data, not code, and a card cannot approve itself. A
book with those fields and a player who never opens Settings gets exactly what the
paragraph above described before they existed — keys as plain text, one pass over the
chat, the same ranking.

*Regex keys.* With the switch on, an entry whose `use_regex` is the boolean `true`
has its keys compiled and matched against the recent transcript instead of being
looked for as strings in one turn's text. Two shapes are refused, and the entry is
then a non-match rather than a fallback to plain text — that is the spec's own rule
for invalid patterns, and an entry authored as `/cat|dog/` finding the literal
characters `/cat|dog/` would be a card quietly doing something nobody wrote:
a pattern `new RegExp` rejects, and one whose shape costs exponential time to fail,
which is the display scripts' test reused deliberately, because this runs on the
phone every turn and a timeout is not a bound. `/pattern/flags` is unwrapped so the
author's flags win; a pattern that merely begins with a slash keeps its slash.
`secondary_keys` is ignored while `use_regex` is true, as the spec asks. One thing is
**not** what the spec suggests: it says an entry's `constant` *"SHOULD be ignored"*
when `use_regex` is true, and this app keeps honouring it — a MUST ("the lorebook
field MUST be considered as a match") is not overruled by a SHOULD, and a
badly-written key should not delete a fact the author marked as always present. The
row on the Lore screen says both parts: that the entry is constant, and that its
pattern was refused.

The lorebook *decorators* — `@@additional_keys`, `@@exclude_keys`, `@@depth`,
`@@scan_depth` — are the spec's other way of qualifying a match, and this app
implements none of them, in regex mode or out of it: the fields above are the whole
of what a book can ask here. (A book's own `scan_depth` is read, but only in
compatibility mode and only to narrow the window, and `token_budget` likewise only to
cap what the Lore screen shows.)

*Chaining.* With the other switch on, an entry whose text mentions another entry's key
can bring that entry in — which is what `recursive_scanning` means, and the spec
leaves the how to the application, so the bounds are this app's and they are tight:
three hops whatever the book asks for (a book asking for 1 gets 1, one asking for
unlimited gets 3), only the first twenty entries the chat matched are read for links,
an entry is admitted once however many wake it, a circular reference terminates, and
a chained entry never displaces one the conversation itself matched — it takes only
what the count and the token budget leave over. That last part matters more than the
depth: an entry that shuffles the order of what the model sees would cost the cache
discount on every turn, so chaining only ever adds to what the plain scan already
ranked.

Neither is hidden where it bites. The Lore screen's per-entry rows say *"the switch is
off, so its pattern was searched for as plain text"*, or *"its `nested repeat` pattern
was refused"*, and the summary line counts how many entries asked for patterns, how
many matched on one, and how many were chained. The import note names both asks and
points at the two switches, so a card's request is visible at the moment the card
arrives rather than only in a settings screen nobody opens.

## Instructions a card leaves for this app

`extensions.horde_studio` is this app's own namespace and it carries six optional
authoring fields, editable on the character and round-tripped through the card:

`agency` (how much the player may say about the character's head), `style` (how the
prose should read), `canon` (what counts as settled fact), `progression` (how the
story is meant to move), `stages` (slow-burn gates), `priority` (what must survive
the budget).

Every one is off by default: nothing is added to the prompt for a card that does
not set them. A card with ranks, thresholds or a skill tree should reach for
`progression` and read [the RPG status ledger](#the-rpg-status-ledger-what-a-card-can-and-cannot-drive)
before it writes a number anywhere else: that section is the whole list of what the app
will track for you, and what it will refuse to take from you.

Four optional fields in the same namespace give the **default curves** and **rank
names** for the RPG sheet: `level_curve` (the **Level curve**), `skill_curve` (the
**Skill curve**) and `attribute_curve` (the **Attribute curve**), plus `skill_ranks`
(the **Skill ranks**). The curves use the sheet's own grammar —
`100`, `100 x1.5`, a table like `10,20,40,80,160`, and `max:20` on the level curve (`max:`
is ignored on a skill curve; use `cap:N` there instead) — and each is at most **80 characters**. A skill curve may end with `cap:N` (for example
`10,20,40,80,160 cap:6`): rank N is then the true top of every skill, its XP stops at the
total the curve costs to reach rank N, and no skill can pass it. `skill_ranks` is an
optional comma list of labels from rank 1 up, like `E,D,C,B,A,S` (at most **80
characters**), so the sheet shows `D` and the XP into that rank instead of `Lv 2`. The list
names the ranks and never changes the arithmetic. `attribute_curve` uses the same grammar
as a skill curve and takes the same `cap:N` (an optional top rank for one attribute); it
turns on **attribute training** for a new chat, described below. At import the app keeps
all four on the
character; every chat started from that character opens its RPG sheet on those curves and
ranks (tracking stays off until the player saves the sheet). The player can edit all four
fields in the sheet like any other value, and an edit stays with that chat. An absent or
unreadable value is ignored and today's default stands (`manual` for the level curve,
`manual` for the attribute curve — no attribute training, 100
XP per level for skills, no rank letters), and existing chats are never changed. The older
top-level `hs_rpg.level_curve` key is still read by nothing.

The status card is read under `extensions.horde_studio.status_card`. It holds four optional
fields, each with a safe default, and every one fills a new chat's ledger the same way the
curves do (tracking stays off until the player saves the sheet, and an edit stays with that chat):

| Field | Values | Default | What it does |
|---|---|---|---|
| `effect_limit` | whole number **1 to 12** | **6** | the most status effects a chat ledger keeps |
| `style` | `dark`, `dusk` or `compact` | `dark` | which of the app's fixed card styles the status card uses |
| `rank_source` | `level`, `level_table` or `none` | `level` | where the rank badge in the card head comes from: the chat's skill rank letters at the level, the `ranks` table, or no badge |
| `ranks` | list of `{ "minLevel": 3, "label": "Adept" }` rows, up to 24 | empty | rank labels by level for `level_table`: the row with the highest `minLevel` at or below the level wins. `minLevel` is a whole number from 1 to 9999; a label is cut at 40 characters |

A missing or invalid value uses the default. **The app draws the status card itself.** A card
may pick one of the three style names, never its own HTML, colours or layout. The player can
change all four values in the RPG status sheet, and can turn the card above the chat on or off
there (off by default).

The same fields work in a `.png` card, because a PNG card carries its full JSON
inside it (in a `ccv3` or `chara` text chunk). Put them in that embedded JSON under
`extensions.horde_studio`, the same place as in a `.json` card. The app reads them on
import the same way. A tool that re-saves the PNG without its text chunks drops them,
along with the rest of the card, so keep the JSON embedded.

The four per-character switches next to them — placement, prompt source, compat
mode, scan window — are not all the same kind of thing, and the app treats them
differently on purpose. Three of them decide **how the card's own content is laid
out**, so a card may set them at import. The fourth, `system_prompt_source`, decides
**whose instructions run the conversation**, so a card may ask and may not have: it
is recorded and shown, and applied only by the player or their own preference. See
[who decides what](#who-decides-what). Set, each becomes one labelled line under `CARD INSTRUCTIONS FOR
HORDE STUDIO`, inside the character sheet, above the examples. Macros expand as
elsewhere. Each line is cut at **600 characters** when it enters the prompt, and
the cut is marked in the prompt and shown in the editor — while the character and
the card keep the whole text up to the storage bound below.

## The RPG status ledger: what a card can and cannot drive

The app keeps one **player-owned RPG ledger per chat** (`⋮ → RPG status`): a level, an XP total, a
curve, an attribute map, three lists, and a history of what was approved. A card cannot create it,
seed it, or edit it — no card field is read into a running chat, and a card that wants levels has to
earn them through replies the player approves. The one thing a card may set is the pair of default
curves and rank names described under [Instructions a card leaves for this app](#instructions-a-card-leaves-for-this-app)
(`extensions.horde_studio.level_curve`, `skill_curve` and `attribute_curve`, plus
`skill_ranks` for rank letters): they fill a new chat's sheet, and the player can edit all
of them there. A skill
curve may carry `cap:N` to make rank N the true top; rank letters are labels only. Keys
that only look official are still unread: a card carrying the older
top-level `hs_rpg.level_curve` finds it read by nothing, so the curve written there does nothing
while the card's own arithmetic keeps talking. Put the curves in the two supported fields, and
leave a dead key in the card rather than fighting it: an unread field is harmless, an unread
field a fixer rewrote is not.

Everything below is the whole interface between a card and that
ledger: one tag in a reply, one authoring field, and a set of bounds the app enforces by truncating
or refusing rather than by trusting.

**Status effects** live in the chat ledger, not in the card. The ledger stores a short list of
`{ "name": "Bleeding", "turns": 2 }` entries. A name is trimmed, matched without case, and cut at
**40 characters**. `turns` is optional and must be a whole number from **1 to 999**; no `turns` means
the effect lasts until removed. A timed effect counts down by one each player turn after the turn
that set it, and ends when no turns are left. The count is read off the transcript each time, so
the ledger never counts a turn twice, and undoing the approval that set the effect takes it back
out. Duplicates fold to the first entry, and the list is capped by the
chat's `effect_limit` (default 6, maximum 12). Change effects through `<rpg_update>` with
`{"field":"effect","op":"add|set|remove","key":"Bleeding","value":2}`. `add` updates `turns` only
when a value is given and keeps an existing effect otherwise; `set` adds or replaces the effect and
clears `turns` when no value is given; `remove` needs only `key`. The player approves or refuses every
effect change like any other ledger proposal. If the list is already at its limit, a new `add` or
`set` is dropped and the refusal is shown.

**Say the economy in `progression`, not the arithmetic.** `extensions.horde_studio.progression`
(heading: `Story progression`, ≤ **600 characters** into the prompt, 4000 stored) is where a card
describes what a level *means* and what is worth XP in this world: "crossing a Threshold is worth a
rank, and nothing less; a rank bought in the Guild is permanent; a failed Rite costs the rank it
was trying to buy". The curve, the per-turn cap and the level number are **not** yours to set here —
the player picks them per chat (or opens a chat from the defaults in `level_curve` and
`skill_curve`), and the app already puts them in the model's head:

> `Level 3 needs 225 XP to advance; the next threshold is 475 total, so 70 to go. Curve: 100 XP per
> level, each one ×1.5 the last. The level and its threshold are computed by the app: never state, set
> or restate a level or a target of your own.` … `One turn may move at most 225 XP; a bigger number is not
> lost, only slowed: the cap applies what fits and the rest goes to the ledger bank, which the app pays out
> on later turns by itself, so there is no reason to hold a score back or split it across replies.`

Quoted rather than paraphrased — that is the generated text for a chat at 405 XP on `100 x1.5`, and
`tests/card-rpg-doc-test.js` rebuilds both sentences from the generator and fails if this prose drifts
from it. Because the text is generated from the ledger, restating figures in your card builds a second authority
the model has to reconcile, and the app wins the argument while the model writes a confused sentence.
Give the card the *judgement* ("an ambush survived is worth more than a rumour repeated") and leave
it the *numbers*.

**If your card shows the numbers, let the app write them.** Five macros are expanded in
`progression` and in `post_history_instructions` on every request, from the same ledger the sheet displays:
`{{rpg.level}}`, `{{rpg.xp}}`, `{{rpg.next}}` (the threshold total), `{{rpg.toNext}}` (what is left this
level) and `{{rpg.rule}}` (the curve in words). A card that says *"the window reads Level {{rpg.level}},
XP {{rpg.xp}}, next at {{rpg.next}} total"* can never be a turn out of date, because the sentence the model
reads is rebuilt each turn rather than recalled. With tracking off there is no ledger to read and every one
of them resolves to **nothing** — not to a stale figure, not to a brace — so put your display line under
that condition ("if these come through empty, write no window at all") and the absence reads as what it is.
The 600-character cap on a directive line is measured on *your* words before the figures are substituted, so
an app-supplied number can neither push your sentence off the line nor take space you meant for prose.

**A window the model wrote is not the window it is given.** A card that asks for a status display in
the prose gets one, and since v1.48.19 the app takes the *stale* copies out of what the model reads: an
earlier reply's lines that recite the ledger (`Level:`, `XP:`, the threshold arithmetic) are masked out of the
transcript it is shown, silently: v1.48.19 left a bracketed sentence in the gap, and round 11 came back with
the model quoting *that* as prose, so from v1.48.20 nothing is left there to copy. Only the recital is
masked — a proposal in the same paragraph stays, and the chat on disk keeps every word as written, so an
export still shows what the model actually printed. What that means for you: do not have the card quote a
number forward from a previous reply, and do not put a starting level anywhere in it. Ask for the window
and the app supplies the current figures; hard-code one and the model will be reading a sentence the app
has already marked as out of date.

**Propose in `<rpg_update>`, and only there.** One block, JSON inside, `reason` plus `changes`, and
story prose never goes in the tag. Put it after the narrative and after any `<state>` block — that is
the shape the example below uses, and the shape a reader expects — but it no longer has to *end* the
reply: since v1.48.17 a block standing on its own between blank lines is read wherever it sits. What a
scored event needs is the block existing at all. A reply that narrates the kill and stops there leaves
the player nothing to tap, and a card that keeps the reward clause waiting for the end of a reply
that never gets there is a card that pays out never:

```
The bridge holds. Sera drags you back by the collar, and the Guild clerk writes a line
against your name without being asked.
<rpg_update>{"reason":"Held the bridge through a full night against the Tide","changes":[
  {"field":"xp","op":"add","value":150},
  {"field":"attributes","op":"set","key":"Standing","value":"Tidekeeper (probationary)"},
  {"field":"skills","op":"add","value":"Bridge defence (night watch)"}
]}</rpg_update>
```

**The example the app supplies, and why you should not write one.** Since v1.48.21 every request ends
with a single worked block — `<rpg_update>{"reason":"brief reason","changes":[{"field":"xp","op":"add","value":10}]}</rpg_update>` —
appended by the app from the same constant that builds its own sentence about the format, so the two can
never disagree. It is there because a stored reply keeps no trace of the block — the app's bookkeeping
lifts it out before the message is saved, so bubbles, exports and the saved chat stay clean prose. Since
v1.48.26 the request the model reads is a different thing: every reply that proposed a change has its block
put back on its own line for that request, so a chat that has been played has its own examples to be read
from. The worked one is still needed for the first turns, which have nothing to imitate yet. Two things follow. Do not add your own example block to
`post_history_instructions` to reinforce it: the app's is the one that matches the reader, and a second one
in a different shape is a second authority — the same mistake as hard-coding a level. And do not let the
placeholder be the whole answer: a reply whose `reason` is still the literal `brief reason` is an unfilled
template rather than a settlement, and it is dropped, so the card should keep telling the model to name what
happened.

**A recurring line of your own is now measurable, and you do not have to make it short or make it vary.**
Since v1.48.22 the app compares each reply against the twelve before it, at sentence scale: a run of **twelve
or more words** that appears verbatim in an earlier reply is a copied beat, two of them get the reply rewritten
(with the copied line quoted back), one is recorded in the reply's footer. This exists because a model that
loops does not usually copy a reply — it re-performs a scene inside new prose, and whole-reply similarity never
noticed. v1.48.23 added the exemption, and it is a rule about shape and cadence rather than a list of words any
card has to guess at. A ritual sentence you *want* repeated is exempt if it earns the exemption
structurally, and the app decides that without reading your card. A line is not counted when it is a ledger
recital by the app's own definition (`Level: 7`, `XP: 145`, `Attributes:`, `Inventory:`, the `PLAYER RPG
STATUS` block — the same pattern the history mask uses to strip recited numbers out of your transcript), or
when it has the cadence of a format rather than of a repeat: carried by three or more of the last twelve
replies. A status announcement written every turn clears the second test on its own, whatever words you chose,
and a scene beat copied from the turn before clears neither. So: you do not have to shorten or vary a
recurring display line, and you should not have to. What you should not do is paste a whole paragraph of
establishing prose twice, because that is a repeat by any definition. And do not add a "do not repeat
yourself" paragraph to `post_history_instructions` to fight a loop: that order is already in the request, in
stronger form, and it is not what fails. When a chat genuinely replays itself the cause is usually a reply cut
in half by the player's **Max reply length**, which leaves a beat unfinished and the next reply finishes it a
second time — nothing your instructions can outvote.

| Field in `changes[]` | Ops | Value the app keeps | Kept when |
|---|---|---|---|
| `xp` | `add` · `set` | integer, magnitude ≤ 1000000; `set` ≥ 0 | always accepted; then capped to what one turn may move, a budget every `xp` row in the turn shares — and what does not fit is not lost, it goes to the ledger bank and pays out on later turns |
| `attributes` | `set` · `add` · `remove` | `key` ≤ 48 chars, `value` ≤ 160 chars | always; `remove` needs only the key, and an over-long key or value is cut rather than dropped. `add` is the one op the app *arithmetic* for you: the value must be a whole number, and it is added to what the ledger holds under that name (11 with `add` 2 is `13`), written back to the name **as the ledger spells it**, because `attributes` names match on case and spacing alone since v1.48.30. Refused in the sheet, never guessed: no stat of that name held, a held value that is not a whole number, a change of zero, or a total past ±1000000 (which is applied as far as it fits and says so) |
| `skills` | `add` · `remove` | string ≤ 240 chars | always; a name is held **once**, matched on case and spacing alone (v1.48.30), so `add` of a skill already counted is refused where the player can read it rather than swallowed, and `remove` of a name the list does not hold says so too. A new skill starts at 0 XP and level 1; its own progress is the `skill_xp` row below. ≤ 80 entries |
| `skill_xp` | `add` · `set` | `key` (skill name) ≤ 240 chars, `value` integer, magnitude ≤ 1000000; `set` ≥ 0 | always; one skill's own XP, matched on case and spacing alone. `add` moves it (negative lowers it; the total never goes below 0), `set` writes the total. An `add` or `set` on a name not yet listed creates the skill there; a negative `add` on a skill nothing holds is refused where the player can read why. The app computes the skill's level and next threshold from this XP and the chat's **skill curve** (`skillRule`, 100 XP per level by default), so a skill level is never proposed. Logged on the reply that earned it and reversible with Undo |
| `attribute_xp` | `add` · `set` | `key` (attribute name) ≤ 48 chars, `value` integer, magnitude ≤ 1000000; `set` ≥ 0 | only when the chat has an **attribute curve** set (otherwise refused) and the attribute holds a whole number; the ledger must already hold that attribute. One attribute's training XP, matched on case and spacing alone. `add` moves it (negative lowers it; the total never goes below 0; a negative `add` with no training XP held is refused), `set` writes the total. The app computes the attribute's level from this XP and the chat's attribute curve and writes the number as the base it had at 0 XP plus the level minus one, so a training XP change is how an attribute rises. Rejected in the sheet, never guessed: no attribute of that name, a word value, no training XP to lower, or a total past `cap:N`. Logged on the reply that earned it and reversible with Undo |
| `effect` | `add` · `set` · `remove` | `key` (effect name) ≤ 40 chars, optional `value` whole number 1 to 999 as turns | names match on case and spacing alone, and the chat keeps at most its `effectLimit` (default 6, maximum 12). `add` creates the effect or updates `turns` when a value is given and keeps an existing effect without a value; `set` adds or replaces it and clears `turns` when no value is given; `remove` needs only `key`. A new effect past the limit, or a remove of one not held, is refused where the player can read it. Logged on the reply that earned it and reversible with Undo |
| `inventory` | `add` · `remove` | string ≤ 240 chars, and it **counts**: a trailing `×N` (also `xN`, `*N`) is the quantity, a bare name is one | `add` raises the stack held under that name, `remove` spends N from it and clears the line at zero; a name the ledger does not hold is refused where the player can see it, and `×0` neither adds nor spends — it is refused, not rounded to one. The review sheet shows the remainder of every bag row before you tap (`→ 1 left in the bag`), because a bare name spending one of a stack has to be visible at the moment of the choice. ≤ 80 **lines**, whatever they count |
| `notes` | `add` · `remove` | string ≤ 240 chars | string compared **exactly**, case and all, because a note is the player's own sentence and the app will not decide two spellings are one meaning; `add` of the same string twice is a no-op with no refusal, `remove` of a string not held likewise. ≤ 80 entries. The player sees this list as *Player notes* |
| `level` | `set` | string ≤ 40 chars | parsed always, **applied only while the chat's curve is `manual`**; under a curve the review shows it as refused |
| `xpToNext` | — | — | **never**: the parser does not know the field, so a change naming it is dropped silently |

Bounds on the block itself: the JSON inside is ≤ **8000 characters**, `changes` has **1 to 20**
entries, and the shape has to be `{"changes":[…]}` — a block that misses any of those is dropped
whole, not repaired, and the valid rows in it go with it. If a field is unknown or a value has the
wrong type, that one row is dropped and the rest survive. The `reason` is read at ≤ **400 characters**
for the review; the permanent log keeps ≤ **200**, so put the story fact first.

**Four ways a well-formed block goes nowhere**, none of them an error the player is told about:

* the chat's ledger is off, or its **Status suggestions** switch is off — the tag is stripped from the
  reply before the reply is stored, so nothing shows and nothing is offered;
* the reply is a **reroll**, a **replace-bubble** or a **continue** — the block is stripped and no
  review is created, because the turn it would attach to is not a fresh answer;
* the player has already **dismissed** that change in this chat — it is in the prompt as
  `REFUSED BY THE PLAYER, do not offer again in this chat: …`, and offering it again reads as not
  listening;
* the reply carries **more than one** block — the last one wins and the earlier ones are ignored.

**What approval does to your words.** An accepted change is applied to the ledger *and logged on the
reply that earned it* (`msg.rpgAward` carries `xp` — the amount that was actually applied, after
the curve and the cap — `from`, the total before it, `at`, the turn index, `label`, the change's own
short name — the first **4** changes joined and capped at **160** characters, so a turn that moves six
things is described by four of them while the ledger still holds all six — `reason`, `speaker`, and `cut`,
what the cap refused). Since v1.48.30 the sentence a player reads for that row — the *Progress log* line, and
the `*(…)*` note under the reply in a `.md` export, which reads
`+20 XP inventory − Dragon scale, inventory − Red orc mana stone` — carries every change the `label` kept,
not just the number: before it, an
award that also moved XP printed its XP alone, so a turn that sold three things looked in the log like a turn
that sold nothing. A card that keeps one event per reply is never affected by that cap; a busy loot turn is,
and the fix is the same as it is for the model's own memory — name fewer things per reply. So the `reason` is the one line of
your prose that survives into the player's *Progress log* — write it as the event, not as a rules
citation. And since v1.48.16 it survives into your own prompt too: the next request carries
`APPROVED BY THE PLAYER in this chat: …` beside the refusals, naming how many of your proposals were
accepted and what the latest one gave. It is an answer, not a licence — the same line says to score
each event on the stated scale and never to copy a past amount. And never write `rpgAward`, `rpgStatus`, `xpBase`, `xpBank` or `declined` in a reply expecting the app
to read them: the reply pipeline reads one tag, `<rpg_update>`, and nothing else, so those names in
your prose or in your own JSON are simply part of the sentence. Do not claim a change was applied
either; the prompt forbids it and the player has the counter-evidence in their own sheet.

**Counted inventory, and the one thing a card has to get right.** Since v1.48.28 an `inventory` line is a
stack rather than a member of a set, because a chat where the ledger said *three goblin ears* and the sheet
showed one was not a model failure: the app kept one copy of a name it had been handed three times. A card
that says nothing about quantities is unaffected — a bare name is one, and `add` of a name already held
raises the count. What the app matches on is the **name alone**, case-insensitively, whole line: so the only
obligation on a card is to be consistent about *what a thing is called*. "goblin ear" in one clause and "ear
of a goblin" in another is two stacks of one, and a sale naming the second leaves the first in the bag and
reads to the player as a theft. Spell items once, in one form, and selling, spending and dropping work
without a word about counts.

What takes an item *out* is a `-` line, and nothing else. Selling, spending, dropping, losing or handing
something over is a change like any other and needs its own `inventory` line: a reply that narrates the whole
transaction in prose and then offers `+XP` with no `-` beneath it leaves the bag exactly as it was, and the
model will be asked for the removal again next turn as if it had never happened. Since v1.48.29 the review
sheet says so before the player taps — `Nothing in this update touches the bag`, with what is still in it
listed — because a sale that removed nothing looked, to the person reading it, like a removal the app had
refused to carry out.

**Skills carry their own XP and level (v1.48.65).** A `skills` line names a skill; a `skill_xp` line moves that skill
by itself, with `key` naming the skill and `value` an integer. The app turns that XP into a level with the chat's
skill curve (the sheet's **Skill curve**, 100 XP per level unless the player changes it or the card gave a
`skill_curve` default), and puts the derived level
and next threshold in the block the model reads — so the model proposes the XP and never a skill level. A negative
`add` lowers the skill and stops at 0; an `add` on a name the list does not hold yet creates it at that XP. Deleting
or rerolling the reply takes the skill XP back with it, and Undo in the progress log reverses one approved change.
The sheet writes each skill as `Name: 120 XP` and offers − / + steps of 10 XP; a chat or backup from before this
change holds plain names, and each of those reads as a skill at 0 XP, level 1.

**Attributes can carry training XP too (v1.48.68).** A card with only an attribute
progression system gives the chat its default curve through
`extensions.horde_studio.attribute_curve` (for example `100 x1.5`, or `10,20,40,80,160
cap:6`). With a curve set, an `attribute_xp` line moves one attribute's training XP, the
same way `skill_xp` moves a skill's, and the app computes the attribute's level from that
XP and the curve. When the level rises, the attribute's whole number rises with it: the
app stores the number the attribute had at 0 XP and writes `base + level - 1`, so the
model proposes the training XP and never a new attribute value. A card whose rules say
training raises a stat should state the amount of training XP in its own rules; the model
proposes `attribute_xp` for it, the player approves, and the app works out the rise.
Training needs the attribute to exist and to hold a whole number; a word value, a missing
attribute, or a chat with no attribute curve is refused where the player can read it.
The sheet writes the curve as **Attribute curve** and shows each trained attribute's XP
against its next threshold; leave it on `manual` (the default, and what every older chat
has) for no attribute training.

**Names, and what the app does with them (v1.48.30).** `attributes` and `skills` match a name the way the bag
does: case and spacing aside, `Strength` and `strength` are one stat and `Devour` twice is one skill, and a
`remove` finds the entry it means whatever the capitalisation in the reply was. What still splits an entry is a
*different wording* — `Goblin ear` and `Ear of a goblin` are two names, in the bag as anywhere — so a card's
one obligation is to call a thing one thing, consistently, and that is the whole of it. Nothing in a stat is a
number to the app except through `attributes` `add`, which is the only place this ledger does arithmetic: it
takes a whole number, adds it to what is held under that name, and writes the total back. A held value of
`Wary`, a name nothing is held under, a change of zero, or a total past ±1000000 is refused as a line the
player can read, never guessed at — so a card that says *Strength rises by 2* is better served by `add` with
`2` than by a `set` of a total the model may have miscounted. `notes` keeps exact strings on purpose: two
sentences a player wrote are theirs, not something for the app to merge.

Say a quantity when one *reply* settles several of the same thing (`loot three bodies` → `Goblin ear ×3`),
and let `remove` be a single unit unless the event itself is plural — the app will not invent a number to
spend, and a `remove` for more than is held empties the stack and says so rather than going negative. If a player says "sell the stones" and the reply proposes one bare `remove`, one stone goes; the count is what the ledger holds, and the sheet shows the remainder either way, so a half-measure reads as one instead of as a bug. The
player's sheet is the same notation, read the same way: three hand-typed lines of one name fold to `×3`, and
`×0` on a line deletes it.

**The whole contract, for anyone editing a card.** What a card must contain for the ledger to work is
**nothing**: no key, no field, no macro, no example, no starting number. Tracking is a switch on the
*chat* (`⋮ → RPG status`), and a card that never mentions progression gets the same proposals parsed, the
same cap enforced, the same counting and the same approval flow as one that does. So the contract is a list of
what not to do, each of which has been seen in a real card:

* **do not set the curve, the cap or the level in prose** — `progression` describes what a level *means*; the numbers
  come from the player's sheet and are re-read every turn. A card may give the default curves through
  `extensions.horde_studio.level_curve`, `skill_curve` and `attribute_curve`; `hs_rpg.level_curve` and any key like it is still read
  by nothing.
* **do not write an example block** into `post_history_instructions`: the app appends the one worked example
  that matches its own reader, and a second in a different shape is a second authority.
* **do not condition the reward on the end of a fight, a scene or an arc** — a clause waiting for a boundary a
  reply never reaches pays out never. Score what the reply settled, in that reply.
* **do not recite a number forward** from an earlier reply, and do not paste `[Level: …]`-shaped output into
  `first_mes` or the greeting: a block in a greeting is neither parsed nor stripped, and the transcript's
  ledger lines are masked out of what the model reads. If the card displays figures, use `{{rpg.level}}`,
  `{{rpg.xp}}`, `{{rpg.next}}`, `{{rpg.toNext}}`, `{{rpg.rule}}` — expanded per request, empty when tracking
  is off.
* **do not name a field the parser does not know** (`xpToNext`, `rpgStatus`, `rpgAward`, `xpBase`, `xpBank`,
  `skillRule`, `declined`): unknown fields are dropped silently, and in prose they are just words.
* **do not add a “do not repeat yourself” paragraph** to fight a loop; that order is already in the request in
  stronger form, and repeating it is not what fails.
* **name items consistently**, for the reason above, and nothing else about inventory is the card's business.

**When a run misbehaves, the export says so.** *Chat → ⋮ → Export transcript → For publishing (.md)*
(or *For reading (.txt)*) puts a
`## RPG ledger` block at the foot of the file: the curve and cap the chat was actually running on, how
many approved changes are logged, how many proposals are still unreviewed, and two lines that settle
most card questions without guessing. If the replies print a `[Level:`-style line of their own while the
ledger says otherwise, the export counts them and says the prose is the model's arithmetic, not the
app's — which is what a card that demands its own status block produces. If a reply still carries a raw
`<rpg_update>` block, the export names it, and that is the `first_mes` trap above showing up in the file.
A chat that never turned the ledger on gets no block at all, because an export that comments on every
system it does not use stops being read.

**A flat ledger now says which flat it is.** Five different situations used to read as the same
silence, and only one of them is a card problem: the model never proposed anything; the player has a
proposal sitting unreviewed; status suggestions are switched off for that chat so no review card
could have appeared; a reply ended with a block whose JSON the app could not read; or the model wrote
the payload and left the `<rpg_update>` tags off it — the case v1.48.14 exists for, and from that
version on a reply ending in that object is read like any other, so forgetting the wrapper no longer
costs the run its XP. v1.48.17 widened that to the whole reply, because three rounds of exports showed
the model putting the object in a paragraph of its own and then carrying on with the scene: a payload
standing alone between blank lines, or in a fence, is a proposal wherever it sits. A payload buried in
the middle of a sentence is still prose, and stays prose. The block counts each one and names the one it saw, so *0 XP after thirty turns*
is no longer a mystery to paste at someone. If the file says no reply ever offered a change, the card
is not being shown the block or is not using it, which is the paragraph above and not a bug below it.
If it names a reply that carries the payload with no tags around it, that reply was written before
the read reached its shape — at the end of a reply before v1.48.14, anywhere in one before v1.48.17:
the card is fine, and the number sits in the prose only because nothing rewrites a stored reply — the
XP field in the status sheet is where you put it in.

If nothing was ever named, the fix is a line in the card, and it should say *when*, not *where*:

```
When an event with a stated reward ends — a clear, a kill you were hired for, a threshold crossed —
write the `<rpg_update>` block in that same reply, even if the scene keeps going after it.
```

**One class, on purpose.** The ledger is one XP pool with one derived level — no tracks, no
multiclass, no subclass — because a derived level is only checkable if there is exactly one total it
comes from. A second specialisation is a `skills` string (`Smithing (journeyman)`), and if the chat
is running an **authored world** the world's own class and trainings (`run.classId`, `run.skills` with
levels 0–5, raised by `[[skill:]]`/`[[teach:]]` against the card's catalog) are a *separate* system:
the two never share XP, a level in one says nothing in the other, and a card should not narrate one
ledger's numbers as the other's progress.

**Do not** put a block in `first_mes` or an alternate greeting: the greeting is not run through the
reply pipeline, so the tag is neither parsed nor stripped and the player reads raw JSON as your
opening prose. `mes_example` is a safer demonstration if you feel the format needs one — but a card
that shows an award in its examples teaches the model to hand out awards on sight, which is the one
behaviour the ledger's whole design is built to refuse; the example worth writing is the turn where
nothing was earned and the tag is **absent**.

## The persona editor: two boxes or one

The card keeps `description` and `personality` apart; this app's prompt reads one
persona string. The character sheet therefore has a switch, and the switch is a
question of *what you are looking at*, never a licence to rewrite:

| What you do | What is saved |
|---|---|
| Open the two fields and change one | that field, under its own name. The other goes back out as the author wrote it, byte for byte |
| Type in the one box, then open the two fields | your text is kept, as the description, with a note saying the card's `personality` is set aside — and **Use the card's two fields instead** puts both halves back, so the merge is reversible while the sheet is open |
| Type in the two fields, then go back to the one box | both halves joined, in the box, exactly as it says |
| Save while the one box shows the same text the two halves say | nothing about the persona at all — the halves stay halves, so a later look at the two fields shows what the card had |
| Save an unrelated field (a greeting, a scenario) | nothing about the persona, in either mode |
| Edit the one box into something new | the merged text becomes `description` and `personality` is emptied. This is the one deliberate rewrite, and the editor says so on the row where you make it |

Two things this mode does **not** do, both deliberate:

* it never folds the scenario out of a description. `description` may repeat
  `scenario` because the author wanted the sheet to say it twice, and an app that
  deletes a field for merely agreeing with another one is not preserving, it is
  copy-editing. (The merged one-box persona keeps the fold it has always had —
  a single string that recites the scenario puts it in the sheet twice, which is
  what the fold is for. It is narrow by design: a description that merely ends with
  the scenario's words inside a sentence is left exactly as written.)
* it never treats a field this app shortened as an edit the player made — see
  [what an export writes back](#what-an-export-writes-back).

## What an export writes back

An export is the card's own JSON with this app's changes laid over it. The rule for
every key this app owns is one sentence: **the character's value is written when it
is not what the card said at import, and nothing is written when it is.**

That second half matters as much as the first. Writing only values that differ from
*this app's* default — which is what an earlier version did — means a change back
to the default is written nowhere: a cleared `post_history_instructions`, a
placement put back to the sheet, compat switched off, a window reset to 0, an
instruction emptied all left the key out of the export, the preserved copy went on
carrying the author's value, and the next import put the thing you deleted straight
back into the prompt. So a cleared field exports its emptiness on purpose
(`"lore_compat": false`, `"lore_scan_turns": 0`, `"agency": ""`), and it wins over
the preserved copy because the merge only adds.

Two consequences worth knowing:

* an untouched card exports the author's bytes, including a value this app would
  never have written (`"post_history_placement": "middle"` stays `"middle"`, and a
  `lore_scan_turns: 99` stays 99 while the app reads it as 24);
* a character saved by v1.40.0 has no record of what its card said, so the export
  reads the ask off its preserved copy instead and applies the same rule — the
  clearing fix works for cards that were already imported.

## What the app can read about who is in the room

A card that holds several people can tell the app they exist, and the Scene bar (send
one away, address the next line to one person, stop the others narrating) appears by
itself. What it takes is a name used **as a speaker**, somewhere the app looks:

| the card writes | the app sees |
|---|---|
| `Mira: *leans on the doorframe.* "He is late."` in `mes_example`, each speaker named on her own line | everyone who speaks like that |
| a `Cast:` / `Characters:` / `Who is here:` heading with `- **Name** — who they are` bullets | everyone listed, even one who has not spoken yet |
| `[MIRA - "the tease"]` blocks in `description` | nothing — a heading with no speaker attached is prose to the app |
| `{{char}}:` on every example line, whatever the prose says | **one speaker.** A card that labels its three people as a single `{{char}}` is telling the app there is one person in the room, and no amount of "they are three distinct people" overrides that |

So for a multi-person card the useful edit is in the example block: name the speaker.
`{{user}}:` and `{{char}}:` are macros the app substitutes when it builds the prompt,
and using `{{char}}:` to mean "whichever of us is talking" loses the information before
the app ever reads it.

A player can always type the list instead — Chat settings → Scene cast — and a list
typed by a person wins over the card from then on: the app never overwrites it, not
even when the card changes and disagrees. That is the door for a card that structures
its people as prose or as bracketed blocks and would rather not be edited.

## Who decides what

Three parties can say something about a card: the author, this app, and the person
holding the phone. Where they overlap, the app lets the card arrange and refuses to
let the card take over.

| A card may… | because… |
|---|---|
| place its post-history text, set compat ordering, widen its scan window | these decide **how the card's own content is laid out** |
| set the six `horde_studio` authoring fields | they add prose inside the sheet this app builds |
| carry a prompt, and *ask* for it to be used | the text is the character's; **applying** it is the player's call |
| propose XP, attributes, skills and items in one `<rpg_update>` block | that is the ledger's front door; **computing** the level and **applying** the change are the app's and the player's, in that order |
| not replace the global prompt, not write this app's preferences, not mark itself approved | a card that can silence the rules it is judged by is not a card, it is a prompt injection with artwork |

## Card HTML in chat

A card whose text carries HTML can show its own layout in the chat. The switch
**Show card layout in chat (HTML)** is off by default. It appears on the import
review when the card's greeting, persona or scenario holds allow-listed tags, and
in Settings → Generation for a later change. Turning it on at import saves the
app setting for every chat.

`js/safehtml.js` draws the text with real page nodes from a fixed allow-list. It
never uses `innerHTML`, and it never runs a card's CSS or scripts.

* Tags: `p`, `br`, `div`, `span`, `b`, `strong`, `i`, `em`, `u`, `s`, `small`,
  `sub`, `sup`, `hr`, `h1` to `h4`, `ul`, `ol`, `li`, `blockquote`, `code`,
  `pre`, `table`, `thead`, `tbody`, `tr`, `th`, `td`, `details`, `summary`,
  `img`.
* Blocked tags are never used. A link, form, button, input, select, `link`,
  `meta`, `base` or `embed` tag is dropped and its text stays. A `script`,
  `style`, `iframe`, `object`, `svg`, `math`, `video`, `audio`, `canvas`,
  `template`, `noscript`, `textarea`, `title`, `head` or frame tag is dropped
  with everything inside it.
* Any other tag is shown as plain text, so nothing vanishes.
* Attributes: `class` (only the app's own names: `hsc-center`, `hsc-right`,
  `hsc-small`, `hsc-muted`, `hsc-frame`, `hsc-card`, `hsc-indent`, `hsc-nowrap`),
  `title`, `alt`, `width` and `height` on `img` (1–2048), `colspan` and
  `rowspan` on cells (1–8), `open` on `details`. All others are dropped,
  including every `on…` handler, `id` and `name`.
* Inline `style`: a fixed property list, checked value by value and rebuilt
  from the checked parts. The raw text is never kept. Properties: `display`,
  `position` (`relative` or `absolute` only), `top`, `right`, `bottom`, `left`,
  `flex`, `flex-direction`, `flex-wrap`, `align-items`, `justify-content`,
  `gap`, `margin` and its four sides, `padding` and its four sides, `width`,
  `height`, `min-width`, `max-width`, `min-height`, `max-height`,
  `box-sizing` (`border-box`), `overflow` (`hidden` or `visible`),
  `border-radius`, `border` and its four sides, `background` (a color or a
  `linear-gradient`), `background-color`, `color`, `font-size` (8–48px, or
  0.5–3em), `font-weight`, `font-style`, `line-height`, `letter-spacing`,
  `text-align`, `text-transform`, `white-space`, `text-shadow`, `box-shadow`,
  `vertical-align`, `opacity` (0–1). Colors: `#hex`, `rgb()`, `rgba()`,
  `hsl()`, `hsla()` with plain numbers, or a short named list. No `url()`,
  `var()`, `expression()`, `!important`, custom properties, fonts, transforms,
  animations or `position: fixed`/`sticky`. Up to 24 declarations per element,
  each value up to 160 characters. The message keeps its content inside the
  bubble: the app constrains its width and clips what leaves the box.
* `img src`: only `https://`, `http://` or a `data:image/` png, jpeg, webp or
  gif. No svg, no `file:`, no other `data:` type. Images load lazy with no
  referrer.
* Limits: depth 32, 500 elements; after that the rest is plain text.
* The stored message, the prompt, the export and the model never change. The
  app only changes what it draws. Off, the tags show as text as before.
* A card whose look needs its own `<style>` sheet or scripts shows a simpler
  version: its text, blocks, tables, pictures and allowed inline styles in the
  app's own style.

## Limits

| Bound | Value | Why it is there |
|---|---|---|
| lore entries per request | 10 | four fat chapter summaries used to fill a 6-entry budget and out-rank the character |
| lore bytes per request | 5000 | ditto; a lone entry bigger than the budget is still sent, once, rather than silently dropped |
| chat-only lorebook | 6 entries / 2048 bytes | a per-chat book supplements the card's, it does not replace it |
| keyword window | 6 turns default, 1–24 allowed | measured on a 160-message chat; wider buys nothing past a few turns |
| one instruction field into the prompt | 600 characters | keeps a sheet from squeezing the transcript out of the request |
| one RPG proposal in a reply | 8000 characters of JSON, 1 to 20 changes, one block | a block that misses either bound is dropped whole rather than half-applied, and the player is not told — see [the ledger](#the-rpg-status-ledger-what-a-card-can-and-cannot-drive) |
| text this app carries from a card | 4000 characters per instruction field, 6000 for `system_prompt` | storage bound; over it the character is shortened, the card is left whole, and the import says which fields were shortened |
| source copy kept for non-destructive export | 2 MB of JSON, 200 levels deep, 60 000 values | above the size nothing is preserved and the character is told so at import; above the shape bounds the copy is kept short and every path left out is named at import and counted at export |

## Exchanging cards with other clients

* Import: `.png` (tEXt / zTXt / iTXt chunk, base64 JSON), `.json` (V1, V2, V3, top-level or `data`), and a JanitorAI bulk export. A card that declares V3 but puts its fields at the top level is read from the top level, and told.
* Export: PNG with the card JSON in a tEXt chunk, or `.json`. Both write the V2 fields at the top level **and** under `data`, because other tools read one or the other.
* `.charx`: not supported in either direction.
* A card that was opened and never edited exports byte-for-byte identical where this app models the field, and unchanged where it does not — types included, so a `"0.9"` that arrived as a string leaves as a string. Two exceptions, both reported rather than quiet: picture keys the app has no place for, and any structure past the shape bounds in [Limits](#limits).
* Deleting a lorebook empties it; it does not restore the author's copy. Deleting a *field*'s text sets that field; a card's untouched fields are never rewritten by an edit elsewhere.

## Versions this describes

Behaviour follows `character-card-spec-v2` (`spec_v2.md`, the V2.0 lorebook entry
comments) and `character-card-spec-v3` (`SPEC_V3.md`, the Lorebook and assets
sections), read 2026-09-10. Where a field means something only in SillyTavern, it
is named as such and not implemented from memory of that client's code.
