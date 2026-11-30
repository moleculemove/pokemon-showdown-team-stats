# Showdown Team Stats

Turn a list of **Pokémon Showdown** replay links into a lineup overview and usage statistics — in a single HTML file, with no server, no build step for end users, and no data leaving the browser.

Drop in a `.txt` of replay URLs (one per line, optional stage headers) and the app fetches each replay, reads which six Pokémon the chosen player brought, groups identical lineups together, and renders three visual summaries you can export as PNG.

Everything — fetching, parsing, grouping, counting, rendering — runs client-side in a Web Worker–free main thread, and results are cached in IndexedDB.

<p align="center">
  <img src="docs/screenshot-games.png" alt="Games tab" width="820"><br>
  <em>Games — six brought per replay, 50 per page</em>
</p>

<p align="center">
  <img src="docs/screenshot-usage.png" alt="Usage tab" width="820"><br>
  <em>Usage — appearances ÷ games, with lineup share as a secondary reading</em>
</p>

## Quick start (no install)

1. Download the repository (or just [`release/index.html`](release/index.html)).
2. Double-click the file.

That's it: JS, CSS, and all 1,673 gen5 sprites are inlined into that one ~2.5 MB HTML file, so it works from `file://` and offline. You still need an internet connection to fetch the replays themselves.

> **Why sprites are inlined:** under `file://`, an image loaded from a relative path taints the `<canvas>` it is drawn into, and `canvas.toBlob()` then throws a `SecurityError`. Base64 data URLs do not taint the canvas, so PNG export keeps working.

## Build from source

Requires Node.js 20.19+ or 22.12+ (Vite 7).

```bash
npm install

npm run dev          # dev server → http://127.0.0.1:5180
npm run check        # vue-tsc type check
npm run build:single # → release/index.html  (the distributable)
npm run build        # → dist/  (multi-file build, needs a static server)
```

The root `index.html` is the Vite entry point only: it points at `/src/main.ts`, which the dev server has to compile, so double-clicking it shows a short notice rather than the app. Use `release/index.html` to actually run it.

## Usage

### Creating a list

Two ways in, and both can be extended later:

| Method | How |
| --- | --- |
| **Upload file** | Drag a `.txt` onto the window, or click *Upload list*. |
| **Paste links** | Click *New from links*, type a list name, paste URLs. |

```text
Mastermind
https://replay.pokemonshowdown.com/smogtours-gen5ou-995198
https://replay.pokemonshowdown.com/gen5ou-2702166062
```

A line that is not a URL is treated as a stage header and used for grouping and colour-coding; several links may share a line.

**Appending** works for both kinds of lists: *Append links* accepts pasted URLs or a file, previews what will be added, and silently skips anything already in the list ("N new / M duplicates ignored").

### Which player is "you"

The target player is resolved in three steps, and the chip in the toolbar shows which one is in effect:

1. **Explicit player names** (*Player…* dialog) — accepts several aliases, so a player's alt accounts can be merged into one dataset.
2. Otherwise the **list name** — e.g. `Raiza.txt` → `Raiza`.
3. Otherwise the **most frequent player** across the fetched replays.

Matching is case-insensitive and ignores spaces and non-ASCII characters (full-width letters are NFKC-folded first), so `Raiza`, `raiza`, `R A I Z A` and `Ｒａｉｚａ` are the same person. Names can be separated by newlines, commas, or ideographic commas.

If none of the given names match anything, the app says so and offers a one-click fallback to the list name. The toolbar dropdown switches to any other player found in the replays.

### The three tabs

- **Games** — card per replay (the six brought + the opponent), 50 games per page, replay ID opens the original battle.
- **Lineups** — one card per distinct team, collapsed replay list per card (click to expand), 12 lineups per page.
- **Usage** — usage rate per Pokémon, ranked, with a secondary "share of lineups" column.

Each tab has a *Download page as PNG* button that renders the current page with the same layout (two-column cards, or the usage bar chart) and keeps the file in IndexedDB so it can be downloaded again.

### What counts as "the same team"

A lineup is identified by the **set of six species** the player brought. Gender, level, and moveset are ignored, so the same six Pokémon count as one lineup regardless of the sets used. Repeat appearances are not collapsed away: they accumulate onto the same lineup, which is what keeps the usage numbers honest.

Usage rate is therefore **appearances ÷ games** (a Pokémon that shows up in 11 of 28 games is at 39.3%), with lineups ÷ total lineups as the secondary reading.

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
| Per-list results (games / lineups / usage) | IndexedDB `computed` | *Clear cache* |
| Exported PNGs | IndexedDB `images` | *Clear downloads (N)* |

Re-uploading the same list reuses the same `fileId`, so nothing is duplicated, and switching lists loads only that list's replays. Fetches are queued one list at a time so two imports can't overwrite each other.

## Project layout

```text
.
├─ index.html                 # Vite entry (dev only)
├─ src/
│  ├─ main.ts                 # bootstrap
│  ├─ App.vue                 # state: lists / player / fetching / paging / export
│  ├─ style.css
│  ├─ components/
│  │  ├─ GamesView.vue        # game cards
│  │  ├─ TeamsView.vue        # lineup cards with collapsible replay lists
│  │  ├─ UsageView.vue        # usage bars
│  │  ├─ Pager.vue
│  │  ├─ Modal.vue
│  │  ├─ PickerDialog.vue     # new list / append, with de-duplication preview
│  │  └─ PlayersDialog.vue    # explicit player names
│  ├─ i18n/
│  │  ├─ index.ts             # locale registry, browser detection, t()
│  │  ├─ zh.ts                # Chinese — source of truth for keys
│  │  └─ en.ts                # English
│  └─ lib/
│     ├─ types.ts             # shared data model
│     ├─ parser.ts            # list parsing (stages + links, de-duplicated)
│     ├─ replay.ts            # replay fetching, id repair, |player| / |poke| parsing
│     ├─ analyze.ts           # lineup grouping, usage, player resolution
│     ├─ names.ts             # player-name normalisation
│     ├─ render.ts            # canvas rendering for PNG export
│     ├─ db.ts                # IndexedDB wrapper (falls back to memory)
│     └─ palette.ts           # stage colours
├─ public/sprites/gen5/       # 1,673 icons, embedded at build time
├─ scripts/
│  ├─ build-standalone.mjs    # vite build → inline JS/CSS/sprites → release/index.html
│  └─ fetch-sprites.py        # refresh public/sprites/gen5 from Showdown
├─ release/index.html         # committed single-file build — the thing you double-click
├─ docs/                       # screenshots used by this README
├─ vite.config.ts
├─ tsconfig.json
└─ package.json
```

## Implementation notes

- `replay.pokemonshowdown.com` serves replay JSON with `Access-Control-Allow-Origin: *`, so the browser can fetch it directly — no proxy, and it also works from `file://` (where the origin is `null`).
- Some lists contain ids missing a hyphen (`smogtours-gen5ou987231`); the fetcher retries with the hyphen restored (`-987231`) and the cards show the corrected URL.
- `|player|` lines give the two sides, `|poke|` lines the team preview order, `|switch|` lines what actually appeared. Species are taken from team preview, de-duplicated by nickname so a team with two of the same species stays two.
- Chromium may disable IndexedDB for `file://` pages; `db.ts` then degrades to an in-memory cache — everything keeps working, but the cache is gone after closing the tab.
- The language preference lives in `localStorage` under `showdown-team-stats:locale`; deleting it (or using another browser) restores *Auto*.

## Credits

Pokémon and Pokémon names are trademarks of Nintendo, Creatures Inc., and GAME FREAK Inc. Sprite images are served by [Pokémon Showdown](https://pokemonshowdown.com/). This project is an unofficial fan tool, not affiliated with or endorsed by any of them.
