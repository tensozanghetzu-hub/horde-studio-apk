# Horde Studio — Mobile (Android) · v1.50.0

A phone-native build of the Horde Studio idea: a local-first AI roleplay studio with
characters, persistent chats, story memory, lorebooks, RPG ledgers, virtual humans and
AI-generated images. It is built for a 6-inch screen and packaged as an installable APK.

## Download

**Releases → [Horde Studio v1.50.0](https://github.com/tensozanghetzu-hub/horde-studio-apk/releases/latest)**
— signed APK for Android 7.0 (API 24) and up.

Tap this on your phone to download the newest APK directly:

```
https://github.com/tensozanghetzu-hub/horde-studio-apk/releases/latest/download/HordeStudio-latest.apk
```

That URL never changes. It always points to the newest release. The same file is also
attached under its own version name, `HordeStudio-v<version>.apk`.

Only the newest release keeps an APK attached. Older releases keep their tag and notes.
The app updates from the `docs/` channel, not from release files.

### What you got

| Path | What it is |
|---|---|
| `docs/HordeStudio-latest.apk` | The signed Android app. Android 7.0 (API 24) and up. |
| `horde-studio-mobile/` | The full web/PWA source that the APK wraps. It can be hosted anywhere. |
| `apk-build/` | Android wrapper source plus `build.sh` and `setup-sdk.sh` to rebuild the APK. |
| Live preview | [The same app running as a website](https://tensozanghetzu-hub.github.io/horde-studio-apk/) — try it in a browser before installing. |

## Install on your phone

1. Download the APK from the latest release, from [`docs/HordeStudio-latest.apk`](https://github.com/tensozanghetzu-hub/horde-studio-apk/blob/main/docs/HordeStudio-latest.apk), or from `https://tensozanghetzu-hub.github.io/horde-studio-apk/HordeStudio-latest.apk`.
2. Open it. Android will ask for **Install unknown apps** or **Allow from this source**.
   Grant it for the app you used to download the file (for example Chrome or Files).
3. Tap **Install**. Play Protect may warn that the app is unverified. That is expected
   for a self-signed APK. Choose **Install anyway**.
4. Open **Horde Studio** from your home screen.
5. If you have v1.42.0 or newer, install this build over it. It uses the same signing key,
   so your characters and chats stay. If your install is older than v1.42.0, save a
   backup, uninstall the old app, install this build, then restore the backup. See
   `MIGRATION-signing-key.md`.

The signing key was rotated at v1.42.0 (2026-11-22).

No account is needed. No signup is needed. No data leaves your phone except the model
calls you configure.

<details>
<summary>Installing from a computer instead (adb)</summary>

```bash
adb install -r HordeStudio-latest.apk
```
</details>

## First run: pick a provider

Open **Settings → Connection → Provider**:

| Provider | Cost | Notes |
|---|---|---|
| **AI Horde** | Free, no key | Shared volunteer GPUs. Works out of the box. Queue-based — see below. |
| **OpenRouter** | Paid, one key | Many models. Recommended for quality and speed. |
| **OpenAI / Together / NVIDIA NIM / NanoGPT** | Paid | Use your own key. |
| **Ollama / LM Studio / KoboldCpp** | Free, local | Point at your PC's LAN IP (for example `http://192.168.1.50:11434/v1`). The phone must be on the same Wi-Fi. Cleartext is enabled for this. |
| **Custom** | Any OpenAI-compatible endpoint | For self-hosted servers not in the list above. |

Then open **Model**, tap to choose, and tap **Test connection**.

With **AI Horde** as the provider, the text model sheet has two special entries:

- **Any available (fastest)** — no filter; any free worker can take the job.
- **Any available (uncensored)** — same, but only models marked as uncensored. The app
  finds these by name markers (abliterated, uncensored, heretic) and a short list of
  known uncensored model families. If no uncensored model has an online worker, the send
  is refused instead of falling back to a censored model.

## If the Horde is slow

AI Horde is a **queue, not an API**. You share volunteer GPUs with other people, so
wait times change a lot. A job that takes seconds at one hour can take minutes at
another.

The app makes the wait visible and keeps it under control:

- **Live status bar** — shows your queue position, elapsed time and estimated wait, and
  updates every second.
- **Cancel** — a button in the bar and the stop button both abort the job at once.
- **Nothing waits forever** — requests have 30–40 second ceilings, so a stalled
  connection reports a "network stall" and retries.
- **Give up after** — Settings → AI Horde → 2–20 minutes (default 10). On timeout the
  app says so and gives advice.
- **Rate limits** — the app pauses and retries automatically when it hits a limit.
- **Offline models are refused** — the picker shows workers and queue size, and warns
  when a model has no online workers.

To make Horde faster:

- Set the text and image models to **Any available (fastest)**. This is the biggest
  speed gain.
- Use **512–640 px** images at **16–20 steps**.
- Add a free API key from **aihorde.net** to skip part of the queue. Test connection
  shows your kudos balance and online worker counts.

## Features

- **Chats** — one character, many sessions. Streaming replies, Reroll, Continue, swipe
  between replies, edit and resend your own messages, delete messages, export
  transcripts, pins, search, archive and chat health. **Choice buttons** — a reply
  that ends with `[[choice: ...]]` lines (Rin Chat cards) hides those lines and
  shows each one as a button; tap it to fill the message box for editing. **Generator tags and
  chat variables** — cards that carry `[Create ...]`, `[[set: ...]]` and `{{getvar::...}}`
  markers roll their generators once per chat and keep the values across the prompt.
- **Cards** — import SillyTavern cards (`.json` or `.png` with `chara` / `ccv3` data),
  import from a URL, and import several card files in one batch. Card avatars, scenario
  lists, lorebooks, extra images and unknown fields are kept and round-trip on export.
  Three card features that change the model prompt each sit behind an off-by-default
  switch in Settings → System prompt. See **[CARDS.md](CARDS.md)** for every field,
  limit and default.
- **Story memory** — every N messages the model compresses the thread into a summary and
  durable facts for later prompts. You can edit or delete facts by hand.
- **Recall** (opt-in) — when old messages fall out of the history budget, the app finds
  messages that share words with your latest line and adds them back as background
  context. It runs on the phone and uploads nothing.
- **Lorebook** — keyword entries per character or world, injected only when their
  keywords appear. The World screen shows which entries fired and why others did not.
- **Lore keys as patterns and chaining** (opt-in) — regex keys and recursive scanning
  for cards that ask for them. Unsafe patterns are refused and named on the entry row.
- **Continuity** (off by default) — track stage, location, time, present characters,
  objects, open events and knowledge per chat. Suggestions are hidden from replies and
  change nothing until you review and apply them.
- **Scene strip** — on multi-person cards, choose who is in the scene and who you
  address. The model is told each turn.
- **Internal state** — optional mood, intent and flags on a character, updated by the
  model in a hidden block and shown in a collapsible strip.
- **RPG ledger** — optional per-chat XP, levels, attributes, skills and inventory. Each
  skill has its own XP and a level worked out from the chat's skill curve, with a small
  bar and − / + steps of 10 XP in the sheet. A skill curve can end in `cap:N` to make
  rank N a true top, and a rank list like `E,D,C,B,A,S` shows rank letters (and the XP
  into that rank) instead of Lv numbers. A card can give the default Level curve, Skill
  curve and Skill ranks for new chats. Open it from the chat menu: ⋮ → RPG status.
  The model can suggest changes in a hidden block.
  Nothing changes until you review them: tick the lines to keep, edit a value, then
  apply. A slim progress strip above the chat shows level, XP and a bar; you can hide it
  with × or turn it off in the RPG status sheet. The sheet has its own progress bar,
  quick − and + steps for stats and items, Undo on each progress log line, and a Check
  my sheet button that asks the AI to review the last scene. Auto-approve in the sheet
  applies each new suggestion at once (with Undo kept); turn it off to review again.
  Ready-made templates fill the sheet boxes, and a small find box above Skills, Inventory
  and Notes shows the lines that match. The review sheet shows
  before → after values, and a level-up toast appears when you apply a level gain.
  Declined deeds stay declined for the chat.
- **Virtual humans** — own clock, routine, places, needs, mood and relationships,
  unprompted messages and photos, a diary, a feed and forked timelines. They leave
  in time for a diary event and stay while it runs. Photo prompts name the place and
  the camera view the caption asks for (selfie, mirror selfie, timer photo). See below.
- **Personas** — separate identities, each with its own chats, relationships and
  optional photo. See below.
- **Authored worlds** — import `.horde_world` files, or install the bundled sample world
  *Policy Panic at Bramble & Pike*. See below.
- **World packs** — real places and walking routes from OpenStreetMap. See below.
- **Images** — generate a chat image or avatar with the free AI Horde image cluster,
  with queue progress shown inline.
- **Prompt control** — global system prompt with `{{char}}` / `{{user}}` macros, plus
  pronoun macros (`{{sub}}`, `{{obj}}`, `{{poss}}`, `{{poss_p}}`, `{{ref}}`).
  Per-character overrides, temperature, top-P, max tokens, context length, repetition
  penalty and an always-appended note.
- **AI creation** — describe a person or a place in one or two lines, and the model
  drafts a character sheet, a life or a playable world. Single fields have AI draft
  chips. Drafts use small bounded requests so they work on the free Horde.
- **Offline shell** — the app is bundled in the APK and cached by a service worker on
  the web. Only model calls need a network.
- **Backups** — export and import everything as JSON. API keys are stripped from exports.
- **Native bits** — the Android Back button moves through app screens, the file picker
  works for card, world and avatar imports, and exports land in `Downloads/HordeStudio/`.

## Virtual humans

A normal character answers when you send a message. A **virtual human** also has a life
when you are away. Turn any character into one from **Cast → tap the card → Make a
virtual human**, or open the **Life** tab.

- **Clock and routine** — write what they do and when (for example "07:00 waking up, coffee").
  This drives their status, topics and photos.
- **Sleep and reply delays** — they do not answer while asleep. The message waits, and
  the reply lands when they wake. Even awake, a reply can take 15 seconds to a few
  minutes, longer if the relationship is cold.
- **Mood and relationship** — mood drifts toward neutral, tension cools, and warmth
  changes with contact and silence. Meters are on the Life screen, and sliders in their
  settings let you steer them.
- **Unprompted messages** — set the rate: Never / Rarely (~20h) / Sometimes (~6h) /
  Often (~2h). When enough real time passes and they are awake, they may send a short
  line or, about one time in five, a photo.
- **Places and journeys** — give a life places (home, work, a café) and they move
  between them. A journey takes 10–45 minutes, and they are "on the way" during it.
- **Needs** — energy, hunger, company and comfort change with time of day and contact.
  Low energy slows replies and sours mood. All four are shown as meters.
- **Other people** — a supporting cast of colleagues, neighbours and family with their
  own relationships and closeness. They appear in the prompt as topics to talk about.
- **Diary** — recurring commitments with an optional day and place. They travel to them.
- **One life, separate relationships** — affinities, trust, tension and exchange counts
  are stored per persona.
- **Feed** — everything they send on their own, messages and photos, also appears as a
  post with the place it came from.
- **Autonomy controls** — four permissions (messages, photos, posts, going out) and a
  daily budget of 12 autonomous generations by default. Your replies and manual nudges
  are free and do not use the budget.
- **Chronicle** — a record of the day's beats so they remember what happened.
- **Forked timelines** — from the chat menu, copy a conversation into a branch and keep
  the original intact.
- **Portable lives** — export a clean template (person, places, people and diary, with
  no conversations or memories of you) or a full portable human with chats. Import
  creates an isolated copy with fresh ids and overwrites nothing. Files use JSON with
  type `horde.human/1`.
- **Split replies** — when a reply looks like several short messages, it arrives as
  separate bubbles a few seconds apart. Long prose, paragraphs, markdown and text over
  220 characters are not split.

**How the clock works on a phone:** Android gives a WebView no reliable background
timers. The engine uses **catch-up** instead. When you open the app, and every minute
while it is open, it advances each life by the real time that passed, delivers replies
that came due, and lets someone reach out if enough time passed. There are no true push
notifications while the app is closed. The **Nudge** button on the Life screen makes
someone speak immediately.

**Not ported:** video clips, the multiplayer relay, MCP, map feeds, and anything that
needs a background host service.

## Personas

A persona is who *you* are in the story. You can have many and switch in one tap. The
switcher sits at the top of the Characters and Chats tabs, and the full list is in
**Settings → Personas**.

Each persona has:

- **Its own chats** — switching personas shows that persona's conversations. Nothing is
  shared and nothing is overwritten.
- **Its own relationships** — virtual humans keep affinity, trust and tension per
  persona.
- **Its own name and description** — the name fills `{{user}}` and the description
  fills `{{persona}}`.
- **An optional photo** — shown on the persona row, the identity bar and your chat
  bubbles.

Chats made before personas existed stay with your default identity, which is the name
and description in **Settings → You**. Selecting no persona uses the default. Deleting a
persona removes its chats with every character. Backups include personas.

## World packs

World packs give a virtual human real places to walk. The bundled pack is
**Tempe core · OpenStreetMap**: 120 places and 918 walking routes in Tempe, Arizona.
Data © OpenStreetMap contributors, ODbL 1.0.

Load it from **Cast → a virtual human → Places in their life → Load a world pack**.
Your own places stay and the pack's places are added beside them. Removing the pack
puts the life back as it was. Journeys use the measured walking route where the pack
knows it and a coordinate-based estimate elsewhere. Opening hours are respected, and
a place can serve every need its source data gives it. The pack ships inside the APK,
not in web updates. `tools/build-worldpack.py` can rebuild a pack from OpenStreetMap
data.

## Authored worlds (.horde_world)

An authored world is a written place with locations, a cast, factions, lore, rules,
items, tasks and a clock.

**Policy Panic at Bramble & Pike** ships with the install: 23 locations, 8 colleagues,
6 factions and 15 lore entries. Open **Worlds → Available to install → Install**, pick
a role, and play. You can also import any `.horde_world` file.

Each turn the model acts as referee and reports changes at the end of its reply, in
tags the app strips before you read the prose:

| Tag | Effect |
|---|---|
| `[[move:loc_bullpen]]` | walk somewhere reachable from here |
| `[[clock:+30]]` | time passes |
| `[[cash:-15]]` | money, named by the world |
| `[[stat:performance:-5]]` | any stat the world defines |
| `[[item:Brass key]]` / `[[drop:...]]` | pockets |
| `[[quest:...]]` / `[[quest-done:...]]` | tasks |
| `[[roll:2d6+1]]` | dice, shown as they fall |

The HUD shows the clock, stats, purse, pockets and tasks. Lore surfaces when its
keywords appear. Checks declared by the world are rolled by the engine, and the engine
applies their results. A "correct state" screen lets you fix the ledger by hand. The
world viewer lets you preview places, people, lore and sealed secrets before you
install.

**Deliberately not ported:** the turn-based Dungeon-Master kernel, faction reputation
ledgers, NPC schedules and seasons. They need a host process and a durable simulation
loop, not a phone.

## Empty replies ("job empty")

You may see `Error: The Horde returned no text (job empty)`. The problem is a worker
that returns an empty generation, not your prompt or connection.

The app handles this by asking another worker:

- up to **10 attempts** inside a **90-second budget**;
- the progress line reads **"Worker sent nothing — asking another… (2 of 10)"**;
- images retry twice;
- if every attempt is blank, the error says how many tries it made. **Continue** or
  another send usually works.

If this happens often, pick a specific model in Settings instead of
**Any available (fastest)**.

## Cut-off replies

The Horde generates raw text. There is no chat template that tells a worker where a
reply should end. Two problems follow, and both are handled:

1. **The model writes past its turn.** It may answer as one character, then keep going
   and write lines for other speakers. The app sends the Horde's `stop_sequence`
   parameter for known speaker labels and tags, and trims at the next speaker label
   afterwards in case a worker ignores it.
2. **The reply stops at the token limit.** If a reply does not end on real punctuation,
   the app asks for the rest and joins it, up to 3 passes. It handles both split words
   and word boundaries at the seam.

Turn off auto-finish in **Settings → Generation → Finish cut-off replies** if you want
raw output and to press **Continue** yourself. A cut reply and the reply that resumes it
are sent to the model as one turn, so an unfinished action is not read as a new action.

If replies are cut often, raise **Max reply length** in Settings → Generation. Tap the
number to type an exact value (64–2048 tokens).

## When a model thinks out loud

Some models plan before they answer. The plan can appear in the reply as question
headers, notes to self, or references to "the prompt says…".

- **Strip it automatically (on by default):** Settings → Generation → **Strip the
  model's thinking** removes clear reasoning before the reply is shown. It only cuts
  when planning lines outnumber story lines and some reply remains. Wrapped reasoning
  tags are always removed, even if the closing tag is missing.
- **Stop it at the source:** the default system prompt tells the character to write only
  what they do and say. A character with its own system prompt needs that line added by
  you.

## Updating the app

You do not need to download the APK again for file updates. Open **Settings → App
updates → Check for update**. The app compares what is installed with what is current:

| What it finds | What you do |
|---|---|
| Nothing new | Nothing. The app says so. |
| A new **web bundle** | Tap **Apply now**. About 160 KB downloads and the app restarts on it. No reinstall, no Android prompt, chats untouched. |
| A new **app version** | Tap **Install app update**. The app downloads the APK and opens Android's install screen. **Or in browser** does the same in your browser. |
| **Both** | Tap **Update everything**. Android confirms the install, and the files apply when you reopen the app. **Files only — keep this app** is also offered. |

The app updates from the `docs/` channel, served by GitHub Pages. It checks only when
you press the button.

**How it works:** the wrapper keeps a private folder that shadows the files shipped in
the APK. A file in that folder is served instead of the bundled one. Anything not in
the folder falls through. Three rules keep this safe:

- **Nothing is deleted.** *Reset to shipped files* removes the folder and returns to the
  shipped app.
- **A bad update undoes itself.** A watchdog rolls back an update if the app does not
  start with it.
- **An old update is dropped when the APK changes**, so a stale bundle cannot shadow a
  newer build.

**About the "potentially malicious" warning.** The app asks for
`REQUEST_INSTALL_PACKAGES` so it can install a newer version of itself. Play Protect
and most scanners warn about any app with that permission. Tap **More details →
Install anyway**. The APK is downloaded through Android, and Android's install screen
asks you to confirm. Every update install is visible to you.

**The update address** is a setting. It ships pointing at this project's GitHub Pages
site. You can point it at a home server or NAS instead; the server needs to answer
`/version.json` and `/web.zip`.

**When the update address does not work:** point it at a temporary or private address
and it may answer `403` or fail. Two ways around it:

1. **Apply from a file** — download the bundle in your browser, then use *Apply from a
   file* in Settings → App updates and pick the zip.
2. **Paste the current address** into *Update address*, copied from the download page.

### Serving your own updates

`version.json` describes what is current:

```json
{ "apk": "1.9.0", "apkCode": 26, "web": "1.9.0", "webRev": "79151a3d0898",
  "apkUrl": "HordeStudio-latest.apk",
  "apkSize": 285851, "webSize": 167786, "files": 20, "note": "…" }
```

- `apkCode` is compared with the installed `versionCode`. A higher value offers the APK.
- `webRev` is a value that changes when files change. A different value offers the
  bundle.
- `apkUrl` is optional. If present, the app fetches the APK from there. If absent, the
  app uses `<address>/app`.
- `web.zip` holds `index.html`, `css/`, `js/`, `icons/`, `sw.js` and
  `manifest.webmanifest` at the zip root, with no wrapper folder.

`tools/build-channel.py` rebuilds `docs/` from `horde-studio-mobile/`, including the app
files, `version.json`, `web.zip` and `HordeStudio-latest.apk`.

## Privacy

- Characters, chats and memories live in IndexedDB **inside the app**. Nothing is
  uploaded.
- API keys live in that same private storage and are **never** included in backups.
- The only network traffic is: your chosen model provider, `aihorde.net` if you use
  Horde text or images, and the update address when you press Check for update.

## Rebuilding the APK

```bash
cd apk-build
./setup-sdk.sh      # once: downloads cmdline-tools, platform 34 and build-tools 34 (~400 MB)
./build.sh          # -> apk-build/HordeStudio-v<version>.apk
```

`build.sh` uses only the Android SDK command line tools (`aapt2`, `javac`, `d8`,
`zipalign`, `apksigner`). It needs no Gradle, Android Studio or Node. It copies
`horde-studio-mobile/` into `assets/`, compiles the WebView host, and signs with
`apk-build/horde-studio.keystore`. That keystore is **not in the repo**. Restore it from
`keystore-backup/` before the first build on a new machine. `build.sh` refuses to create
a new key. To start a new signing key on purpose, run `HS_ROTATE_KEY=1 ./build.sh`.
Phones treat that build as a different app, so read `keystore-backup/README.txt` first.

Bump `versionCode` and `versionName` in `apk-build/AndroidManifest.xml`, then run
`python3 tools/stamp-version.py stamp` to update `horde-studio-mobile/js/store.js` and
`horde-studio-mobile/sw.js`. Keep the same keystore so phones accept the build as an
update.

### How the wrapper works

`MainActivity` serves the app from the APK's assets at **`http://localhost/`** through
`shouldInterceptRequest`. The web app gets a real HTTP origin, so IndexedDB,
localStorage, service workers and CORS behave as they do in a browser. Only
non-localhost URLs go to the internet.

## Using the web/PWA build instead

`horde-studio-mobile/` is a standalone PWA. Serve the folder from any static host and
open it in Chrome on Android, then choose **⋮ → Install app** for the same full-screen
experience. `sw.js` caches the app shell for offline use. A browser needs HTTPS for
service-worker install; the APK does not.

On the web build, AI Horde calls work because `aihorde.net` sends
`Access-Control-Allow-Origin: *` and allows the `apikey` and `Client-Agent` headers.

## Known limits

- Horde text and image generation is queue-based, and load changes often. The app shows
  what is happening. A free key cuts the wait.
- Image generation stores the result in the chat. Very old phones may feel memory
  pressure with 1024 px images (default is 640 px).
- The APK is self-signed, so Android checks it on install. A build signed with a
  different key needs an uninstall first.
- The app has no background service. Virtual humans advance by catch-up while the app
  is open, and there are no system notifications while it is closed.
