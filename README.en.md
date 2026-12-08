# Pokemon Showdown Team Stats

[中文](README.md) | **English**

Team and Pokémon usage statistics for a single player, read from a set of replays you pick, Can be saved as an image.

You still have to choose the replays to count yourself — in practice, recent ones from tournaments.

Results are cached, so switching between several opponents (playing in several tournaments at once, say) stays fast.

## Quick start

It is a single web page: `app/index.html` is the whole app. Download that one file and open it in a browser.

It can also be used online: https://moleculemove.github.io/pokemon-showdown-team-stats

Apart from *Get links from fulllifegames.com*, fetching, parsing, grouping, counting and rendering all happen locally in the browser, and results are cached in IndexedDB.

The interface is available in **Chinese** and **English**.

### Adding replays

| Method | How |
| --- | --- |
| **Upload a list** | Collect the replays into one file and upload them together.<br>Drag a `.txt` / `.csv` onto the window, or click *Upload list*. |
| **Paste links** | Click *Paste links* and paste replay links straight in. The player name is optional; without one the list is called *Untitled list*. |
| **Get links from fulllifegames.com** | Click *Get links from fulllifegames.com*, give a player and a tier (dates optional), and let [ReplayScouter](https://fulllifegames.com/Tools/ReplayScouter/) find the links. |

Once a list is added, the app fetches the replays one by one, reads the six Pokémon the target player brought to each game, groups identical lineups into one team, and renders three views that can be exported as PNG. Replays from **Gen 1–9, any tier** can be mixed in a single list: every replay carries its own tier, and the statistics can be split by it.

- Format
```
Mastermind
https://replay.pokemonshowdown.com/smogtours-gen5ou-995198
https://replay.pokemonshowdown.com/gen5ou-2702166062
```

Mostly it is one link per line; a line that is not a link becomes the heading for the batch of links below it.

Files and pasted links take the same format.

A list is identified by its name, so **there is only ever one list per name**. Adding the same name again merges the new replays into the existing list and skips links it already has.

<p align="center">
  <img src="docs/screenshot-scout.en.png" alt="Get links from fulllifegames.com" width="620"><br>
  <em>Get links from fulllifegames.com</em>
</p>

### Views

> Note: in Gen 1–4 tiers, the same six Pokémon with a different lead count as **different teams**. From Gen 5 on, order is ignored.

<p align="center">
  <img src="docs/screenshot-games.en.png" alt="Games view" width="820"><br>
  <em>Games</em>
</p>

<p align="center">
  <img src="docs/screenshot-teams.en.png" alt="Teams view" width="820"><br>
  <em>Teams</em>
</p>

<p align="center">
  <img src="docs/screenshot-usage.en.png" alt="Usage view" width="820"><br>
  <em>Usage</em>
</p>

- **Games** — one card per game (the six brought plus the opponent), with the replay id and upload date in the footer; 50 games per page, and clicking the id opens the original replay.
- **Teams** — one card per distinct lineup, expandable to list every replay of that team (each with its date). 12 teams per page.
- **Usage** — Pokémon listed and ranked by usage rate, with "teams" as a secondary reading.

You can export the current page as a PNG image by **downloading the image on this page**.

Usage rate is **appearances ÷ games** (11 out of 28 games is 39.3%); the secondary reading is teams ÷ total teams. Select a tier and both denominators shrink to that tier.

### Whose stats these are

The target player is resolved in three steps, and the chip in the toolbar shows which step is in effect:

1. **Explicit player names** (the *Custom…* dialog) — several aliases allowed, which merges one player's alt accounts into a single dataset.
2. Otherwise the **list name** — `Raiza.txt` → `Raiza`. A list created from pasted links without a player name is called *Untitled list*, which normalises to an empty string, so it never matches a player by accident.
3. Otherwise the **most frequent player in the replays**.

Matching is case-insensitive and ignores spaces and non-ASCII characters (full-width letters are NFKC-folded first), so `Raiza`, `raiza`, `R A I Z A` and `Ｒａｉｚａ` are the same person. Names are added one at a time with <kbd>Enter</kbd> in the dialog.

If none of the names match anything, the app says so and offers a one-click switch to the list name. The toolbar dropdown switches to any other player found in the replays.

### Cache and cleanup

> Note: some browsers block IndexedDB for `file://` pages. The app then falls back to an in-memory cache — nothing stops working, but the cache is gone once the tab closes.

| Data | Stored in | Cleared by |
| --- | --- | --- |
| Lists (uploaded or pasted) | IndexedDB `files` | ✕ on the list chip |
| Parsed replays (six Pokémon each) | IndexedDB `replays` | *Clear cache* (then refetched) |
| Per-list results (games / teams / usage) | IndexedDB `computed` | *Clear cache* |
| Exported PNGs | IndexedDB `images` | *Clear images (N)* |

Removing a list chip only closes it: **its replays and computed results stay cached**, and the list can be restored from *Past queries* (the *History (N)* chip in the toolbar brings you back there at any time).

*Past queries* also lets you clear cached replays, one past list at a time. *Clear all* deletes **every** cached replay (including ones another list still uses), all computed results and the history records. The saved lists themselves are left alone.

## Development

### Build

Requires Node.js 20.19+ or 22.12+ (Vite 7).

```bash
npm install

npm run dev           # dev server → http://127.0.0.1:5180
npm run dev:lan       # LAN debugging (phone access) → http://<your IP>:5173
npm run check         # vue-tsc type check
npm run sprites:index # regenerate src/lib/sprite-map.json after touching public/sprites
npm run build:single  # → app/index.html  (the single-file distributable)
npm run build         # → dist/  (multi-file build, needs a static server)
npm run shots         # re-shoot the screenshots in docs/ (needs local Edge/Chrome)
```

The root `index.html` is the Vite entry point only: it points at `/src/main.ts`, which the dev server has to compile, so double-clicking it shows a short developer notice rather than the app. Use `app/index.html` to actually run it.

`npm run shots` drives the built app with the real replays in `scripts/shot-list.txt` and writes one screenshot set per language straight into `docs/`; the images this README uses are those files.

### Implementation notes

- On fetching:

  - Each replay is requested from `https://replay.pokemonshowdown.com/<id>.json`. That endpoint sends `Access-Control-Allow-Origin: *`, so the browser can fetch it directly — no proxy, and it works from `file://` (origin `null`) as well. Requests are sent with `no-store`, so the browser's own stale copy is never used.
  - A list's uncached links are fetched in one go, **4 at a time** (the `pool` in `replay.ts`). Fetches for different lists are queued one after another in `replays.ts`, so switching lists cannot make two batches overwrite each other.
  - Fetched replays are written to IndexedDB and not requested again. Only three cases refetch: the record's structure version is out of date, nothing could be parsed out of it, or the last attempt failed.
  - A single failure (4xx/5xx, dropped connection, invalid JSON) does not abort the batch: the failed links are collected on the toolbar and a toast reports how many replays failed to fetch. They are retried the next time the list is opened. There is no backoff, so importing a few hundred links is a steady 4 concurrent requests.

**Please use this tool sensibly and do not hammer the API.**

- Scouting only saves you the list-building step: the response contains no battle logs, so the app still requests `replay.pokemonshowdown.com` for every link.

- The tier comes from the replay JSON (`formatid` / `format`); if those fields are unavailable, it is inferred from the link (`smogtours-gen5ou-995198` → `gen5ou`).

- The date comes from the replay JSON's `uploadtime` (Unix seconds); the UI and exported PNGs show it as `YYYY-MM-DD` in local time. Cached records carry a structure version, and a record written with a different version is refetched on the next load so new fields get filled in — no manual cache clearing needed.

- ReplayScouter is a generated OpenAPI client (`GET/POST /Scout`) with `Access-Control-Allow-Origin: *` (preflight included), so it can be called straight from `file://`. It occasionally drops the connection (empty reply), so `scout.ts` retries once after a short delay, gives up after 90 s, and turns a 400 `ProblemDetails` into a readable message. The same battle comes back once per queried player and is collapsed by `canonId`.

### Adding a language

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

### Project layout

```text
.
├─ .github/workflows/pages.yml # GitHub Pages deploy (Actions, serves app/ as the site root)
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
│  │  ├─ MissingPanel.vue     # collapsible list of replays left out of the stats
│  │  ├─ Pager.vue
│  │  ├─ Modal.vue
│  │  ├─ PickerDialog.vue     # build a list from pasted links (merge by name, de-duplication preview)
│  │  ├─ PlayerPicker.vue     # player picker in the toolbar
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
│  ├─ dev-lan.mjs             # LAN dev server (port 5173 on 0.0.0.0)
│  ├─ gen-sprite-index.mjs    # regenerate src/lib/sprite-map.json
│  ├─ lib/sprite-index.mjs    # shared sprite-name → key logic
│  ├─ screenshot.mjs          # re-shoot the screenshots in docs/ (one set per language)
│  ├─ lib/cdp.mjs             # minimal CDP client used by the screenshot script
│  ├─ shot-list.txt           # sample replay list used for the screenshots
│  ├─ fetch-sprites.py        # refresh public/sprites/gen5 from Showdown
│  └─ temp-open-port.ps1      # temporarily allow a LAN port (debugging)
├─ docs/                      # screenshots
├─ vite.config.ts
├─ tsconfig.json
└─ package.json
```

## License and credits

Released under the MIT license; see [LICENSE](LICENSE).

The UI is written in [Vue 3](https://vuejs.org/) (MIT) and built with Vite. Apart from Vue there are no third-party runtime dependencies. Sprites come from Pokémon Showdown; replays and search results come from public APIs.

The project was built with the help of an AI coding assistant; features and results were tested and verified by a human. Data comes from third-party public APIs — judge for yourself whether it fits your use.

Pokémon and Pokémon names are trademarks of Nintendo, Creatures Inc. and GAME FREAK Inc. Sprites are provided by [Pokémon Showdown](https://pokemonshowdown.com/). Replay discovery uses the public API behind FullLifeGames' [ReplayScouter](https://fulllifegames.com/Tools/ReplayScouter/).

This is an unofficial fan tool, not affiliated with or endorsed by any of the above.

---

[中文版 →](README.md)
