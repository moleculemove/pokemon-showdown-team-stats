# Showdown Team Stats

[中文](README.md) | **English**

Turn a list of **Pokémon Showdown** replay links into a lineup overview and usage statistics. The whole app is one HTML file: nothing to install and no server; lists and statistics are computed locally and never uploaded — only *New / Add from fulllifegames.com* sends your query to that third-party public API.

A list can be a local `.txt` or `.csv` (one link per line, optional stage headers), or you can let *New from fulllifegames.com* find the links for a player and tier. The app then fetches each replay, reads which six Pokémon the chosen player brought, groups identical lineups into teams, and renders three visual summaries you can export as PNG. Replays from **any generation (1–9) and any tier** can be mixed in one list: every replay carries its own tier, and the statistics can be split by it.

Fetching, parsing, grouping, counting and rendering all run client-side in the browser, and results are cached in IndexedDB.

<p align="center">
  <img src="docs/screenshot-games.png" alt="Games tab" width="820"><br>
  <em>Games — six brought per replay, tier and team badges in the corner, 50 per page</em>
</p>

<p align="center">
  <img src="docs/screenshot-teams.png" alt="Lineups tab" width="820"><br>
  <em>Lineups — one card per team, labelled with the tiers it was used in</em>
</p>

<p align="center">
  <img src="docs/screenshot-usage.png" alt="Usage tab" width="820"><br>
  <em>Usage — per tier, appearances ÷ games, with lineup share as a secondary reading</em>
</p>

## Quick start

1. Download the repository, or just the [`app/`](app/) folder — it holds one `index.html`, which *is* the whole app.
2. Double-click that `index.html`.

That's it. JS, CSS and all 1,673 sprite files (1,671 unique keys after normalisation; 2 duplicate forme names merged) are inlined into that one ~2.6 MB HTML file, so it runs from `file://` and offline. Fetching the replays themselves still needs an internet connection.

The sprite set is Showdown's `gen5` folder and covers **the vast majority of species and formes**; the handful of unreleased formes missing from it fall back to a grey placeholder, so a mixed-generation list still renders completely.

> Sprites are inlined because under `file://` an image loaded from a relative path taints the `<canvas>` it is drawn into, and `canvas.toBlob()` then throws a `SecurityError`. Base64 data URLs do not taint the canvas, so PNG export keeps working.

## Build from source

Requires Node.js 20.19+ or 22.12+ (Vite 7).

```bash
npm install

npm run dev           # dev server → http://127.0.0.1:5180
npm run check         # vue-tsc type check
npm run sprites:index # regenerate src/lib/sprite-map.json after touching public/sprites
npm run build:single  # → app/index.html  (the single-file distributable)
npm run build         # → dist/  (multi-file build, needs a static server)
```

The root `index.html` is the Vite entry point only: it points at `/src/main.ts`, which the dev server has to compile, so double-clicking it shows a short developer notice rather than the app. Use `app/index.html` to actually run it.

## Usage

### Creating a list

Three ways in, and all can be extended later:

| Method | How |
| --- | --- |
| **Upload list** | Drag a `.txt` (`.csv` is accepted too) onto the window, or click *Upload list*. |
| **Paste links** | Click *New from links*, type a list name, paste URLs. |
| **New from fulllifegames.com** | Click *New from fulllifegames.com*, give player + tier (+ optional dates) and let [ReplayScouter](https://fulllifegames.com/Tools/ReplayScouter/) find the links. |

```text
Mastermind
https://replay.pokemonshowdown.com/smogtours-gen5ou-995198
https://replay.pokemonshowdown.com/gen5ou-2702166062
```

A line that is not a URL is treated as a stage header and used for grouping and colour-coding; several links may share a line.

**Appending** works for both kinds of lists: *Append links* accepts pasted URLs or a file, previews what will be added, and silently skips anything already in the list ("N new / M duplicates ignored").

### Pulling the list from fulllifegames.com

<p align="center">
  <img src="docs/screenshot-scout.png" alt="Scouter dialog" width="620"><br>
  <em>Player + tier + optional dates in, links out</em>
</p>

*New from fulllifegames.com* / *Add from fulllifegames.com* ask for player names, tier ids and an optional date range, then query the public **ReplayScouter** API (`replayscouter.api.fulllifegames.com/Scout`) and drop the resulting links in as a new stage. Nothing else changes: the logs are still fetched one by one from Showdown, and everything is computed locally.

Players and tiers are **tag inputs**: type a value and press <kbd>Enter</kbd> to commit it, ✕ to remove it. No separators to remember, and a name that happens to contain a comma stays intact.

- **Player** takes any number of accounts; each is queried separately and the results are merged, which is how alt accounts end up in one list.
- **Tier** is the format id, i.e. the `gen5ou` part of a replay URL. A datalist suggests `gen1ou … gen9doublesou`, several tiers can be stacked (they are OR-ed in one request), and any id you type is accepted.
- **Dates** filter on replay upload time and are optional; the *Last 30 / 90 days* / *Any time* buttons just fill the two fields.
- **Keep** caps how many links are imported (200 / 500 / all). Results are sorted newest first, so truncation drops the oldest games, not random ones.
- The stage is named `<tier name> · <from>~<to>`, so importing the same tier twice with different windows stays readable.
- The result preview lists the first few links newest first, each prefixed with the replay's upload date.

One limitation is worth knowing: the API returns **links only, never logs** — it saves you from collecting a list, not from fetching replays.

### Which player is "you"

The target player is resolved in three steps, and the chip in the toolbar shows which one is in effect:

1. **Explicit player names** (*Player…* dialog) — accepts several aliases, so a player's alt accounts can be merged into one dataset.
2. Otherwise the **list name** — e.g. `Raiza.txt` → `Raiza`.
3. Otherwise the **most frequent player** across the fetched replays.

Matching is case-insensitive and ignores spaces and non-ASCII characters (full-width letters are NFKC-folded first), so `Raiza`, `raiza`, `R A I Z A` and `Ｒａｉｚａ` are the same person. Names are added one per <kbd>Enter</kbd> in the player dialog.

If none of the given names match anything, the app says so and offers a one-click fallback to the list name. The toolbar dropdown switches to any other player found in the replays.

### The three tabs

- **Games** — card per replay (the six brought + the opponent), with the replay id and its upload date in the footer, 50 games per page; the id opens the original battle.
- **Lineups** — one card per distinct team, collapsed replay list per card (click to expand, each game dated), 12 teams per page.
- **Usage** — usage rate per Pokémon, ranked, with a "number of teams" column as a secondary reading.

Each tab has a *Download page as PNG* button that renders the current page with the same layout (two-column cards, or the usage bar chart) — the dates on game cards are drawn in too — and keeps a copy in IndexedDB, which *Clear downloads* removes.

### Tiers

Every replay states the format it was played in (`formatid` / `format` in the replay JSON), e.g. `gen5ou` / `[Gen 5] OU`. That is the **tier** used everywhere in the app.

- Game and team cards carry a tier badge; a team that shows up in more than one tier lists them all.
- As soon as a list contains more than one tier, a tier strip appears under the tabs: *All* plus one chip per tier with its game count.
- Picking a tier re-computes everything for that subset — games, teams and usage all use that tier's game count as the denominator, and team numbering restarts inside the tier (`T01`… per tier).
- Exported PNGs follow the selection: the tier name goes into the header and the tier id into the filename (`ABR_usage_gen3ou.png` in the English UI, `ABR_使用率_gen3ou.png` in Chinese).

Tiers are taken from the replay itself where available (falling back to the link), never guessed from species, so a gen 5 OU game and a gen 9 UU game never get mixed up even if the same six Pokémon appear in both.

### What counts as "the same team"

A team is identified by the **set of six species** the player brought. Gender, level and moveset are ignored, so the same six Pokémon count as one team regardless of the sets used. Repeat appearances are not collapsed away: they accumulate onto the same team, which is what keeps the usage numbers honest.

**Gen 1–4 have no team preview, and the lead is a tactical choice in itself**, so those gens split by lead as well: the same six led by a different Pokémon count as two teams (same lead, different order further down still counts as one). **Gen 5+** do have team preview, where that order says nothing about the lead, so only the species set matters — the card keeps the order from the first appearance.

Usage rate is therefore **appearances ÷ games** (a Pokémon that shows up in 11 of 28 games is at 39.3%), with teams ÷ total teams as the secondary reading. When a tier is selected, both denominators shrink to that tier.

### Languages

The UI ships in Chinese and English. The picker in the top bar remembers the choice; the *Auto* entry clears it and follows the browser again.

Without a stored choice the app reads `navigator.languages` in order, matches the base language tag (`zh-CN` and `zh-TW` both map to `zh`), and falls back to **English** when nothing matches. Switching updates `<html lang>`, the document title, toasts, dialogs, and the text and filenames inside exported PNGs.

#### Adding a language

1. Copy `src/i18n/en.ts` to `src/i18n/ja.ts` and translate the values (leave the keys alone).
2. Register it in `src/i18n/index.ts`:
   ```ts
   { code: 'ja', label: '日本語', dict: ja }
   ```
3. `npm run build:single` (or `npm run dev`).

Conventions:

- `zh.ts` is the single source of keys — `MessageKey` is derived from it. Other dictionaries are typed `Record<MessageKey, string>`, so a missing translation is a **compile error**, never a silent fallback.
- Interpolation uses `{name}`, called as `t('key', { name })`.
- Plurals use `'singular|plural'`, selected by the `n` argument (or `count`). Chinese has no plural form, so it simply omits the `|`.
- Separators and punctuation live inside the translations (e.g. `common.listSep` is `、` in Chinese and `, ` in English) instead of being hard-coded in components.

### Cache and cleanup

| Data | Stored in | Cleared by |
| --- | --- | --- |
| Lists (uploaded or pasted) | IndexedDB `files` | ✕ on the list chip |
| Parsed replays (six Pokémon each) | IndexedDB `replays` | *Clear cache* (then refetched) |
| Per-list results (games / teams / usage) | IndexedDB `computed` | *Clear cache* |
| Exported PNGs | IndexedDB `images` | *Clear downloads (N)* |

Removing a list chip deletes only the list itself — **its fetched replays and computed results stay cached**. With no list selected (the landing page) the *Past queries* panel appears: restore a list, or clear just the replays it owns, and the *History (N)* chip in the top bar brings you back there at any time. *Clear all* deletes **every** cached replay (including ones another list still uses), all computed results and the history; the saved lists themselves are left alone. To clear only a past query's own replays while keeping shared ones, use *Clear cache* on that history entry.

Re-uploading the same list reuses the same `fileId`, so nothing is duplicated, and switching lists loads only that list's replays. Fetches are queued one list at a time so two imports can't overwrite each other.

## Project layout

```text
.
├─ app/index.html             # the single-file app — double-click it (`app/` ships on its own)
├─ index.html                 # Vite entry (dev only)
├─ src/
│  ├─ main.ts                 # bootstrap
│  ├─ App.vue                 # UI shell: paging / dialogs / export
│  ├─ env.d.ts                # Vite client types and .vue module declarations
│  ├─ style.css
│  ├─ stores/
│  │  ├─ files.ts             # lists and their history records
│  │  ├─ replays.ts           # replay cache and fetch queue
│  │  ├─ session.ts           # open / switch list orchestration
│  │  ├─ stats.ts             # derived statistics and tier selection
│  │  └─ ui.ts                # global toast
│  ├─ components/
│  │  ├─ GamesView.vue        # game cards
│  │  ├─ TeamsView.vue        # team cards with collapsible replay lists
│  │  ├─ UsageView.vue        # usage bars
│  │  ├─ ViewHead.vue         # shared header for the three views
│  │  ├─ MonGrid.vue          # six-sprite grid
│  │  ├─ HistoryPanel.vue     # past queries and cache cleanup on the landing page
│  │  ├─ Pager.vue
│  │  ├─ Modal.vue
│  │  ├─ PickerDialog.vue     # new list / append, with de-duplication preview
│  │  ├─ PlayersDialog.vue    # explicit player names
│  │  ├─ ScoutDialog.vue      # links from fulllifegames.com
│  │  └─ TagInput.vue         # Enter to commit, ✕ to remove
│  ├─ i18n/
│  │  ├─ index.ts             # locale registry, browser detection, t()
│  │  ├─ zh.ts                # Chinese — source of truth for keys
│  │  └─ en.ts                # English
│  └─ lib/
│     ├─ types.ts             # shared data model (Game / Team / Bucket / Dataset)
│     ├─ cache.ts             # key contract for the derived-statistics cache
│     ├─ parser.ts            # list parsing (stages + links, de-duplicated)
│     ├─ replay.ts            # replay fetching, id repair, |player| / |poke| / |switch| / |drag| parsing
│     ├─ analyze.ts           # per-tier grouping, team dedupe, usage, player resolution
│     ├─ tier.ts              # tier id / display name from a replay
│     ├─ names.ts             # player-name normalisation
│     ├─ render.ts            # canvas rendering for PNG export + sprite lookup
│     ├─ sprite-map.json      # generated: species key → sprite file (npm run sprites:index)
│     ├─ scout.ts             # ReplayScouter API client (player + tier + dates → links)
│     ├─ db.ts                # IndexedDB wrapper (falls back to memory)
│     ├─ time.ts              # timestamp formatting (UI and export)
│     └─ palette.ts           # stage colours
├─ public/sprites/gen5/       # 1,673 sprite files (1,671 unique keys), embedded at build time
├─ scripts/
│  ├─ build-standalone.mjs    # vite build → inline JS/CSS/sprites → app/index.html
│  ├─ gen-sprite-index.mjs    # regenerate src/lib/sprite-map.json
│  ├─ lib/sprite-index.mjs    # shared sprite-name → key logic
│  ├─ fetch-sprites.py        # refresh public/sprites/gen5 from Showdown
│  └─ temp-open-port.ps1      # temporarily allow a LAN port (debugging)
├─ docs/                      # screenshots used by this README
├─ vite.config.ts
├─ tsconfig.json
└─ package.json
```

## Implementation notes

- `replay.pokemonshowdown.com` serves replay JSON with `Access-Control-Allow-Origin: *`, so the browser can fetch it directly — no proxy, and it also works from `file://` (where the origin is `null`).
- Some lists contain ids missing a hyphen (`smogtours-gen5ou987231`); the fetcher retries with the hyphen restored (`-987231`) and the cards show the corrected URL.
- Team reading has two paths:
  - **Gen 5+** — `|poke|` lines from team preview give the full six, in preview order, which says nothing about the lead.
  - **Gen 1–4** — there is no team preview and therefore no `|poke|` lines, so the six are rebuilt from `|switch|` / `|drag|` lines. The first Pokémon to come out is the lead, which is why this order is kept (and why a different lead counts as a different team); deduping by species relies on the Species Clause of those formats. A Pokémon that never came out cannot be recovered from the log.
- Team preview hides unrevealed formes as `Urshifu-*`; the trailing `-*` is stripped so it counts (and renders) as the base species.
- Sprites are resolved through a generated index (`src/lib/sprite-map.json`) instead of string concatenation, because Showdown's file names are irregular (`mrmime.png`, `urshifu-rapidstrike.png`). The lookup key is "lowercase, accent-folded, alphanumerics only", i.e. `Mr. Mime` and `Mime Jr.` both land correctly. Anything Showdown has no artwork for (a handful of unreleased formes) draws a small placeholder instead of a broken image.
- Tiers come from the replay JSON (`formatid` / `format`); when those fields are unavailable, the tier is derived from the link (`smogtours-gen5ou-995198` → `gen5ou`).
- Replay dates come from the replay JSON's `uploadtime` (Unix seconds); the UI and exported PNGs show them as `YYYY-MM-DD` in local time. Cached records carry a structure version, so records written with a different version are refetched once to pick up new fields — no manual cache clearing needed.
- The ReplayScouter API is a generated OpenAPI client (`GET/POST /Scout`) with `Access-Control-Allow-Origin: *`, including the preflight, so it works straight from `file://`. It occasionally drops the connection (empty reply), so `scout.ts` retries once after a short delay, gives up after 90 s, and turns a 400 `ProblemDetails` into a readable message. The same battle comes back once per queried player and is collapsed by `canonId`.
- Scouting saves list-building only: the response has no battle logs, so the app still calls `replay.pokemonshowdown.com` per link.
- Chromium may disable IndexedDB for `file://` pages; `db.ts` then degrades to an in-memory cache — everything keeps working, but the cache is gone after closing the tab.
- The language preference lives in `localStorage` under `showdown-team-stats:locale`; deleting it (or using another browser) restores *Auto*.

## AI disclosure

This project's code, documentation and UI copy were produced with the help of an AI coding assistant (WorkBuddy); features and results were reviewed by a human. Data comes from third-party public APIs — judge for yourself whether it fits your use.

**AI 使用声明** — 本项目的代码、文档与界面文案在 AI 编程助手（WorkBuddy）辅助下完成，功能设计与结果经人工核验；数据取自第三方公开接口，请自行判断是否适用于你的用途。

## Credits

Pokémon and Pokémon names are trademarks of Nintendo, Creatures Inc., and GAME FREAK Inc. Sprite images are served by [Pokémon Showdown](https://pokemonshowdown.com/). Replay discovery uses the public API behind [ReplayScouter](https://fulllifegames.com/Tools/ReplayScouter/) by FullLifeGames. This project is an unofficial fan tool, not affiliated with or endorsed by any of them.

---

[中文版 →](README.md)
