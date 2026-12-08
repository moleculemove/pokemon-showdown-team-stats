import type { MessageKey } from './zh'

/**
 * English dictionary.
 * Missing keys are a compile error (`Record<MessageKey, string>`), so untranslated
 * strings can't slip through silently. `|` splits singular/plural, picked by `n`.
 */
export const en: Record<MessageKey, string> = {
  /* ---------- document / top bar ---------- */
  'doc.title': 'Showdown Team Stats · Lineup overview',
  'app.langLabel': 'Language',
  'app.langAuto': 'Following browser language (currently {lang})',
  'app.langAutoOption': 'Auto',
  'app.pasteNew': 'Paste links',
  'app.pasteShort': 'Links',
  'app.upload': 'Upload list',
  'app.chipAssigned': 'custom',
  'app.chipGames': '{n} game|{n} games',
  'app.remove': 'Remove',
  'app.historyEntry': 'History ({n})',
  'app.historyShort': 'History',
  'app.toTop': 'Back to top',

  /* ---------- empty state ---------- */
  'app.dropTitle': 'Drop a replay list here, or click to pick a file',
  'app.dropLine1':
    'Plain .txt or .csv, one link per line. A phase heading line (e.g. Mastermind / Last Chance / Seasonal) starts a new group.',
  'app.dropLine2':
    'Everything is fetched and computed locally in your browser; replays come from replay.pokemonshowdown.com.',

  /* ---------- toolbar ---------- */
  'app.playersLabel': 'Player',
  'app.playerPending': 'detecting',
  'app.assign': 'Custom…',
  'app.assignShort': 'Custom',
  'app.srcPlayers': 'custom name',
  'app.srcFilename': 'from list name',
  'app.srcAuto': 'auto-detected',
  'app.srcTitle': 'Player name source: {src}',
  'app.mergedForms': '{n} spelling merged|{n} spellings merged',
  'app.mergedTitle': 'Merged spellings: {list}',
  'app.statReplays': 'replays',
  'app.statGames': 'games',
  'app.statTeams': 'teams',
  'app.statSpecies': 'species',
  'app.statTiers': 'tiers',
  'app.statFailed': '{n} failed',
  'app.fetchRemaining': 'Fetch {n} remaining',
  'app.fetchRemainingShort': 'Fetch {n}',
  'app.fetching': '{label} {done}/{total}',
  'app.fetchingShort': '{done}/{total}',
  'app.fetchLabel': 'Fetching',
  'app.clearCache': 'Clear cache',
  'app.clearCacheShort': 'Cache',
  'app.clearArtifacts': 'Clear images ({n})',
  'app.clearArtifactsShort': 'Images ({n})',
  'app.noticeRemaining':
    '{n} replay not fetched yet (stats cover the {cached} cached)|{n} replays not fetched yet (stats cover the {cached} cached)',
  'app.warnUnmatched': 'The player name "{names}" was not found in these replays.',
  'app.useListName': 'Match by list name',

  /* ---------- tabs ---------- */
  'app.tabGames': 'Games',
  'app.tabTeams': 'Teams',
  'app.tabUsage': 'Usage',
  'app.exporting': 'Rendering…',
  'app.downloadPage': 'Download page as image',
  'app.downloadPageShort': 'Save image',

  /* ---------- tier (the replay's format, e.g. [Gen 5] OU) ---------- */
  'tier.label': 'Tier',
  'tier.all': 'All',
  'tier.hint': 'Split by the tier each replay was played in: pick one and games, lineups and usage all cover just that tier',

  /* ---------- view headings ---------- */
  'app.headGames': 'Games',
  'app.hintGames': 'Up to {n} per page · click a replay ID to open the original',
  'app.headTeams': 'Teams',
  'app.hintTeams': 'De-duplicated by the six species · expand to see every replay of a team',
  'app.headUsage': 'Usage',
  'app.hintUsage': 'Counted per appearance; repeat appearances count every game',
  'app.missingTitle': 'Left out of the stats',
  'app.missingCount': '{n} replay|{n} replays',
  'app.missingHint': 'Not fetched, fetched without team data, or the player is not in them; expand to open each replay.',
  'app.missingEmptyTag': 'no team',
  'app.missingEmptyWhy': 'This replay was fetched successfully but its log contains no Pokémon (an empty replay). It is not retried automatically; use “Clear cache” in the toolbar to try again.',
  'app.fetchingData': 'Fetching replays…',
  'app.noData': 'No data yet — click "Fetch remaining" above to start.',
  'app.unnamedList': 'Untitled list',

  /* ---------- toasts / confirms ---------- */
  'app.toastPickTxt': 'Please choose a .txt or .csv list file',
  'app.toastNoLinks': 'No replay links found in {name}',
  'app.toastCreated': 'Created "{name}"',
  'app.toastMerged': 'Merged into "{name}" · {n} new game|Merged into "{name}" · {n} new games',
  'app.toastAllDup': 'Those links are all in the list already',
  'app.toastPlayersSet': 'Player set: {names}',
  'app.toastListNameMode': 'Now matching by list name',
  'app.confirmRemove': 'Remove this list from the sidebar? (Cached replays are kept.)',
  'app.confirmClearCache':
    'Clear the cache? Fetched replays and computed results are deleted, then re-fetched automatically.',
  'app.toastCacheCleared': 'Cache cleared, re-fetching',
  'app.confirmClearImages': 'Clear the generated images? (Files already downloaded are not affected.)',
  'app.toastImagesCleared': 'Generated images cleared',
  'app.toastImageReady': 'Image generated, download started',
  'app.toastExportFailed': 'Export failed: {msg}',
  'app.toastFetchFailed': '{n} replay failed to fetch|{n} replays failed to fetch',

  /* ---------- cards ---------- */
  'teams.used': '{n} game|{n} games',
  'teams.hide': 'Hide replays',
  'teams.show': '{n} replay|{n} replays',
  'teams.repeat': 'Same lineup reused',
  'teams.once': 'Seen once',
  'usage.colPokemon': 'Pokémon',
  'usage.colRate': 'Usage (appearances / {n} games)',
  'usage.colTeams': 'Teams',
  'usage.rowGames': '{g}/{n} games · {pct}',
  'usage.rowTeams': '{t}/{n} teams',

  /* ---------- dialog: paste links ---------- */
  'picker.createTitle': 'Paste links',
  'picker.createSub':
    'No file needed — paste the replay links. The player name is optional; lists with the same name are merged and duplicates skipped.',
  'picker.playerLabel': 'Player name (optional)',
  'picker.playerHint':
    'Press Enter to add a name (✕ removes it); matching ignores case, spaces and non-ASCII characters. Leave it empty and the player appearing most in these replays is used — you can change it later on the toolbar.',
  'picker.linkLabel': 'Replay links',
  'picker.fromFile': 'From file',
  'picker.linkPlaceholder':
    'One link per line; optional phase heading lines:\nMastermind\nhttps://replay.pokemonshowdown.com/smogtours-gen5ou-995198\nhttps://replay.pokemonshowdown.com/gen5ou-2702166062-...',
  'picker.summaryParsed': 'Parsed {n} link|Parsed {n} links',
  'picker.summaryGroups': '{n} group|{n} groups',
  'picker.createBtn': 'Create / merge ({n} game)|Create / merge ({n} games)',

  /* ---------- dialog: pull links from a scouter ---------- */
  'app.scoutNew': 'Get links from fulllifegames.com',
  'app.scoutShort': 'Get links',
  'scout.createTitle': 'Get links from fulllifegames.com',
  'scout.createSub':
    'Player + tier + dates in, replay links out of the ReplayScouter API; logs are still fetched one by one.',
  'scout.playerLabel': 'Player name',
  'scout.playerHint':
    'Type an account name and press Enter (✕ removes one); add as many as you need. Each is queried separately, then merged and de-duplicated.',
  'scout.tierLabel': 'Tier',
  'scout.tierHint': 'Type a format id (e.g. gen5ou) and press Enter — several tiers are allowed. It is the part you see in a replay URL.',
  'scout.fromLabel': 'From date',
  'scout.toLabel': 'To date',
  'scout.limitLabel': 'Keep',
  'scout.limitN': '{n} links',
  'scout.limitAll': 'All',
  'scout.quick30': 'Last 30 days',
  'scout.quick90': 'Last 90 days',
  'scout.quickAll': 'Any time',
  'scout.fetch': 'Get links',
  'scout.fetching': 'Querying…',
  'scout.ready': 'Got {n} link in {ms}s|Got {n} links in {ms}s',
  'scout.truncated':
    '{total} in total — keeping the {kept} most recent. Split the date range and fetch the rest in another pass.',
  'scout.previewMore': '{n} more',
  'scout.empty': 'No replays matched. Check the tier id and the player name.',
  'scout.badRequest': 'Bad request: {msg}',
  'scout.timeout': 'The query timed out — retry, or narrow the date range.',
  'scout.failed': 'Query failed: {msg}',
  'scout.needPlayer': 'Enter a player name first.',
  'scout.needTier': 'Enter a tier id first.',
  'scout.badRange': 'The start date is after the end date.',
  'scout.createBtn': 'Create / merge ({n} game)|Create / merge ({n} games)',
  'scout.note':
    'Links come from the public ReplayScouter API on fulllifegames.com; it returns links only, never logs.',

  /* ---------- dialog: player names ---------- */
  'players.title': 'Player names',
  'players.sub': "Add names one per Enter to merge one person's alt accounts",
  'players.label': 'Player name',
  'players.hint': 'Press Enter to add a name, ✕ to remove it. Matching ignores case, spaces and non-ASCII characters (full-width letters are folded to ASCII).',
  'players.hintFallback':
    'When empty, the list name "{list}" is tried first; only if that fails does it fall back to the most frequent player.',
  'players.candidates': 'Players seen in this list (click to add)',
  'players.summary': 'Will match {n} name|Will match {n} names',
  'players.summaryNone': ' (falls back to the list name / auto-detect)',
  'players.clear': 'Clear',
  'players.save': 'Save',

  /* ---------- landing page: past queries ---------- */
  'hist.title': 'Past queries',
  'hist.sub': 'Removing a list keeps its fetched replays; restore it or clear the cache here',
  'hist.removedAt': 'removed {date}',
  'hist.restore': 'Restore',
  'hist.clear': 'Clear cache',
  'hist.clearAll': 'Clear all',
  'hist.cachedFoot': '{n} replay is still cached in this browser|{n} replays are still cached in this browser',
  'hist.onlyCache': 'No past queries, but {n} replay is still cached in this browser|No past queries, but {n} replays are still cached in this browser',
  'hist.confirmClear': 'Clear the cached replays of "{name}"? Replays also used by another list are kept.',
  'hist.toastCleared': 'Cache of "{name}" cleared',
  'hist.toastRestored': 'Restored "{name}"',
  'hist.confirmClearAll':
    'Clear all caches? Fetched replays, computed results and the history list are deleted; saved lists will need a re-fetch.',
  'hist.toastAllCleared': 'All caches cleared',

  /* ---------- common ---------- */
  'pager.prev': 'Prev',
  'pager.next': 'Next',
  'common.close': 'Close',
  'common.cancel': 'Cancel',
  'common.listSep': ', ',
  'common.ungrouped': 'Ungrouped',
  'common.games': '{n} game|{n} games',
  'common.teams': '{n} team|{n} teams',
  'common.pages': '{pages} page|{pages} pages',
  'common.species': '{n} species',

  /* ---------- exported images ---------- */
  'render.gamesTitle': 'Games · page {page} ({n} in total)',
  'render.gamesSub':
    'Six Pokémon from the player side preview in each game; the "Txx" badge is the team id after de-duplicating by species.',
  'render.teamsTitle': 'Teams · page {page} ({n} in total)',
  'render.teamsSub':
    'De-duplicated by the six species (gender/level ignored); repeat appearances count as one team, with the count at the top right.',
  'render.teamsUsed': '{n} game|{n} games',
  'render.usageTitle': 'Pokémon usage · {n} games',
  'render.usageSub':
    'Usage = games with this Pokémon ÷ {n} total games (repeat appearances count every game)',
  'render.usageTeamsCol': 'Teams',
  'render.usageValue': '{g}/{n} games · {pct}',
  'render.usageTeams': '{t}/{n} teams',
  'render.exportFailed': 'Failed to export the image',
  'render.fileGames': '{player}_games_p{page}.png',
  'render.fileTeams': '{player}_teams_p{page}.png',
  'render.fileUsage': '{player}_usage.png',

  /* ---------- footer ---------- */
  'foot.title': 'AI disclosure',
  'foot.body':
    "This project's code, documentation and UI copy were produced with the help of an AI coding assistant (WorkBuddy); features and results were reviewed by a human. Data comes from third-party public APIs — judge for yourself whether it fits your use."
}
