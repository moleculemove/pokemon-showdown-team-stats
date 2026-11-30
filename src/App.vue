<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import * as db from './lib/db'
import { fileIdFor, linkKeys, mergePhases, parseList } from './lib/parser'
import { CACHE_VERSION, fetchReplay, pool } from './lib/replay'
import { analyze, playerCandidates, resolveTarget } from './lib/analyze'
import { downloadBlob, renderGamesPage, renderTeamsPage, renderUsagePage } from './lib/render'
import type { Bucket, Dataset, FileRec, HistoryRec, PhaseRec, ReplayRecord } from './lib/types'
import { followBrowserLocale, languages, locale, localeAuto, setLocale, t } from './i18n'
import GamesView from './components/GamesView.vue'
import TeamsView from './components/TeamsView.vue'
import UsageView from './components/UsageView.vue'
import Pager from './components/Pager.vue'
import PickerDialog from './components/PickerDialog.vue'
import PlayersDialog from './components/PlayersDialog.vue'
import ScoutDialog from './components/ScoutDialog.vue'
import HistoryPanel from './components/HistoryPanel.vue'

const PER_GAMES = 50
const PER_TEAMS = 12

const files = ref<FileRec[]>([])
/** 已移除清单的存档（回放缓存还在，首页据此显示历史） */
const history = ref<HistoryRec[]>([])
/** 浏览器里缓存的回放总数，首页用来提示还能清掉多少 */
const cachedReplays = ref(0)
const currentId = ref('')
const replays = ref<Map<string, ReplayRecord>>(new Map())
const dataset = ref<Dataset | null>(null)
const candidates = ref<{ name: string; count: number }[]>([])
const matchSource = ref<'players' | 'filename' | 'auto' | 'none'>('none')
const unmatched = ref(false)
const busy = reactive({ active: false, label: '', done: 0, total: 0 })
const failed = ref<string[]>([])
const toast = ref('')
const imageCount = ref(0)
const tab = ref<'games' | 'teams' | 'usage'>('games')
/** 当前选中的分级（回放格式 id）；空串 = 全部分级合并 */
const tierId = ref('')
const page = reactive({ games: 1, teams: 1 })
const exporting = ref(false)
const modal = ref<'create' | 'append' | 'scoutNew' | 'scoutAppend' | 'players' | null>(null)

const phaseOrder = computed(() => [...new Set((dataset.value?.overall.games ?? []).map((g) => g.phase))])

/** 当前正在看的那一组统计：全部，或某个分级 */
const bucket = computed<Bucket | null>(() => {
  const ds = dataset.value
  if (!ds) return null
  if (!tierId.value) return ds.overall
  return ds.tiers.find((b) => b.id === tierId.value) ?? ds.overall
})

const current = computed(() => files.value.find((f) => f.id === currentId.value) ?? null)
const totalLinks = computed(() => current.value?.phases.reduce((n, p) => n + p.links.length, 0) ?? 0)

/** 队伍信息为空的记录算没缓存（解析失败或该场没读到任何宝可梦） */
function hasPokes(rec: ReplayRecord | undefined): boolean {
  if (!rec) return false
  return (rec.pokes.p1?.length ?? 0) + (rec.pokes.p2?.length ?? 0) > 0
}

/** 可直接用的缓存：有队伍，且结构版本对得上（版本不符的记录会重抓一次以补齐字段） */
function isCached(rec: ReplayRecord | undefined): boolean {
  return !!rec && hasPokes(rec) && rec.v === CACHE_VERSION
}

const cachedLinks = computed(() => {
  if (!current.value) return 0
  return current.value.phases.reduce(
    (n, p) => n + p.links.filter((id) => isCached(replays.value.get(id))).length,
    0
  )
})
const existingKeys = computed(() => (current.value ? [...linkKeys(current.value.phases)] : []))

/** 侦察站弹窗的预填值：当前清单已指定的玩家、已经出现过的分级 */
const scoutPlayers = computed(() =>
  current.value?.players?.length ? current.value.players : dataset.value?.player ? [dataset.value.player] : []
)
const scoutTiers = computed(() => dataset.value?.tiers.map((b) => b.id) ?? [])

const gamePages = computed(() => Math.max(1, Math.ceil((bucket.value?.totalGames ?? 0) / PER_GAMES)))
const teamPages = computed(() => Math.max(1, Math.ceil((bucket.value?.totalTeams ?? 0) / PER_TEAMS)))
const pagedGames = computed(() => bucket.value?.games.slice((page.games - 1) * PER_GAMES, page.games * PER_GAMES) ?? [])
const pagedTeams = computed(() => bucket.value?.teams.slice((page.teams - 1) * PER_TEAMS, page.teams * PER_TEAMS) ?? [])

const currentLangLabel = computed(() => languages.value.find((l) => l.code === locale.value)?.label ?? locale.value)
const langTitle = computed(() =>
  localeAuto.value ? t('app.langAuto', { lang: currentLangLabel.value }) : t('app.langLabel')
)

const sourceLabel = computed(() => {
  if (matchSource.value === 'players') return t('app.srcPlayers')
  if (matchSource.value === 'filename') return t('app.srcFilename')
  if (matchSource.value === 'auto') return t('app.srcAuto')
  return ''
})

const selectValue = computed(() => {
  const p = dataset.value?.player ?? ''
  return candidates.value.some((c) => c.name === p) ? p : ''
})

function showToast(msg: string) {
  toast.value = msg
  setTimeout(() => (toast.value = ''), 2600)
}

function changeLang(e: Event) {
  const value = (e.target as HTMLSelectElement).value
  if (value === '__auto') followBrowserLocale()
  else setLocale(value)
}

/* ---------------- 清单一览 ---------------- */
async function loadFiles() {
  files.value = (await db.getAll<FileRec>('files')).sort((a, b) => a.createdAt - b.createdAt)
  imageCount.value = await db.count('images')
  await loadHistory()
  if (!currentId.value && files.value.length) await selectFile(files.value[0].id)
}

/** 已移除清单存在 meta 分区里，key 前缀区分于其它元数据 */
const HISTORY_PREFIX = 'history::'

/** 历史按移除时间从新到旧；顺带更新缓存回放数 */
async function loadHistory() {
  const all = await db.entries<HistoryRec>('meta')
  history.value = all
    .filter(([key]) => String(key).startsWith(HISTORY_PREFIX))
    .map(([, rec]) => rec)
    .sort((a, b) => b.removedAt - a.removedAt)
  cachedReplays.value = await db.count('replays')
}

async function selectFile(id: string) {
  currentId.value = id
  page.games = 1
  page.teams = 1
  tierId.value = ''
  dataset.value = null
  replays.value = new Map()
  await loadReplays()
  if (current.value) await refresh()
  if (allLinks().some((l) => !isCached(replays.value.get(l)))) void queueFetch()
}

async function loadReplays() {
  const map = new Map<string, ReplayRecord>()
  for (const link of allLinks()) {
    const rec = await db.get<ReplayRecord>('replays', link)
    if (rec) map.set(link, rec)
  }
  replays.value = map
}

function allLinks(): string[] {
  return current.value?.phases.flatMap((p) => p.links) ?? []
}

async function saveRecord(rec: FileRec) {
  await db.put('files', JSON.parse(JSON.stringify(rec)))
}

/* ---------------- 创建 / 追加 ---------------- */
async function addFiles(list: FileList | File[]) {
  const arr = [...list].filter((f) => /\.(txt|text|csv)$/i.test(f.name) || f.type.startsWith('text'))
  if (!arr.length) {
    showToast(t('app.toastPickTxt'))
    return
  }
  let last = ''
  for (const f of arr) {
    const text = await f.text()
    const phases = parseList(text)
    if (!phases.length) {
      showToast(t('app.toastNoLinks', { name: f.name }))
      continue
    }
    const name = f.name.replace(/\.(txt|csv)$/i, '')
    const rec: FileRec = {
      id: fileIdFor(name, phases),
      name,
      phases,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      source: 'file'
    }
    await db.put('files', rec)
    await db.del('meta', HISTORY_PREFIX + rec.id)
    last = rec.id
  }
  await loadFiles()
  if (last) {
    await selectFile(last)
    await queueFetch()
  }
}

async function createList(payload: { players: string[]; phases: PhaseRec[] }) {
  const name = payload.players[0] ?? t('app.unnamedList')
  const now = Date.now()
  const rec: FileRec = {
    id: fileIdFor(name, payload.phases),
    name,
    phases: payload.phases,
    createdAt: now,
    updatedAt: now,
    players: [...payload.players],
    source: 'manual'
  }
  // vue 的响应式数组无法结构化克隆，存快照
  await db.put('files', JSON.parse(JSON.stringify(rec)))
  await db.del('meta', HISTORY_PREFIX + rec.id)
  modal.value = null
  await loadFiles()
  await selectFile(rec.id)
  await queueFetch()
  showToast(t('app.toastCreated', { name }))
}

async function appendLinks(payload: { phases: PhaseRec[] }) {
  const file = current.value
  if (!file) return
  const added = mergePhases(file.phases, payload.phases)
  modal.value = null
  if (!added) {
    showToast(t('app.toastAllDup'))
    return
  }
  file.updatedAt = Date.now()
  await saveRecord(file)
  await queueFetch()
  await refresh()
  showToast(t('app.toastAppended', { n: added, total: totalLinks.value }))
}

async function savePlayers(names: string[], closeDialog = true) {
  const file = current.value
  if (!file) return
  file.players = names.length ? names : undefined
  file.updatedAt = Date.now()
  await saveRecord(file)
  if (closeDialog) modal.value = null
  await refresh()
  showToast(
    names.length
      ? t('app.toastPlayersSet', { names: names.join(t('common.listSep')) })
      : t('app.toastListNameMode')
  )
}

async function choosePlayer(name: string) {
  if (!name) return
  await savePlayers([name])
}

/** 清单从列表移除时留一份存档：链接要留着，首页才能显示历史并清掉对应缓存 */
function historySnapshot(file: FileRec): HistoryRec {
  return {
    id: file.id,
    name: file.name,
    phases: JSON.parse(JSON.stringify(file.phases)),
    players: file.players ? [...file.players] : undefined,
    source: file.source,
    createdAt: file.createdAt,
    removedAt: Date.now(),
    count: file.phases.reduce((n, p) => n + p.links.length, 0)
  }
}

/** 回到首页（不选中任何清单），看历史与缓存；顶部回放清单的胶囊仍可点回来 */
function showHome() {
  currentId.value = ''
  dataset.value = null
  failed.value = []
}

async function removeFile(id: string) {
  if (!confirm(t('app.confirmRemove'))) return
  const file = files.value.find((f) => f.id === id)
  if (file) await db.put('meta', historySnapshot(file), HISTORY_PREFIX + file.id)
  await db.del('files', id)
  if (currentId.value === id) {
    currentId.value = ''
    dataset.value = null
  }
  await loadFiles()
}

/** 从历史里把清单放回来：id 不变，已抓过的回放直接命中缓存 */
async function restoreHistory(h: HistoryRec) {
  const rec: FileRec = {
    id: h.id,
    name: h.name,
    phases: JSON.parse(JSON.stringify(h.phases)),
    createdAt: h.createdAt,
    updatedAt: Date.now(),
    players: h.players ? [...h.players] : undefined,
    source: h.source
  }
  await db.put('files', rec)
  await db.del('meta', HISTORY_PREFIX + h.id)
  await loadFiles()
  await selectFile(h.id)
  showToast(t('hist.toastRestored', { name: h.name }))
}

/** 只清这份历史清单独有的回放：别的清单还在用的链接保留 */
async function clearHistoryCache(h: HistoryRec) {
  if (!confirm(t('hist.confirmClear', { name: h.name }))) return
  const live = new Set(files.value.flatMap((f) => f.phases.flatMap((p) => p.links)))
  for (const id of h.phases.flatMap((p) => p.links)) {
    if (!live.has(id)) await db.del('replays', id)
  }
  await db.delByPrefix('computed', `ds3::${h.id}::`)
  await db.delByPrefix('computed', `ds2::${h.id}::`)
  await db.del('meta', HISTORY_PREFIX + h.id)
  await loadHistory()
  showToast(t('hist.toastCleared', { name: h.name }))
}

/** 首页的「全部清除」：回放、计算结果、历史记录一起删掉 */
async function clearAllCache() {
  if (!confirm(t('hist.confirmClearAll'))) return
  await db.clear('replays')
  await db.clear('computed')
  await db.delByPrefix('meta', HISTORY_PREFIX)
  history.value = []
  cachedReplays.value = 0
  replays.value = new Map()
  dataset.value = null
  if (current.value) await queueFetch()
  showToast(t('hist.toastAllCleared'))
}

/* ---------------- 抓取 + 计算 ---------------- */
/** 抓取任务串行排队：同时只跑一个，避免两次抓取互相覆盖 */
let fetchChain: Promise<void> = Promise.resolve()

function queueFetch(): Promise<void> {
  const next = fetchChain.then(() => fetchMissing()).catch(() => undefined)
  fetchChain = next
  return next
}

async function fetchMissing() {
  const file = current.value
  if (!file) return
  const fileId = file.id
  const missing = allLinks().filter((id) => !isCached(replays.value.get(id)))
  if (!missing.length) return
  busy.active = true
  busy.total = missing.length
  busy.done = 0
  busy.label = t('app.fetchLabel')
  const errors: string[] = []
  await pool(
    missing,
    async (id) => {
      try {
        const rec = await fetchReplay(id)
        await db.put('replays', rec)
        // 抓取过程中可能已经切到别的清单，别把结果塞进当前这个清单里
        if (currentId.value === fileId) {
          replays.value.set(id, rec)
          replays.value = new Map(replays.value)
        }
      } catch {
        errors.push(id)
      }
      busy.done++
    },
    4
  )
  busy.active = false
  if (currentId.value !== fileId) return
  failed.value = errors
  // 有新数据 → 让旧的计算缓存失效
  await db.clear('computed')
  await refresh()
  if (errors.length) showToast(t('app.toastFetchFailed', { n: errors.length }))
}

async function refresh() {
  const file = current.value
  if (!file) {
    dataset.value = null
    return
  }
  candidates.value = playerCandidates(file, replays.value)
  const target = resolveTarget(file, replays.value)
  matchSource.value = target.source
  unmatched.value = target.unmatched
  if (!target.keys.length) {
    dataset.value = null
    return
  }
  const key = `ds3::${file.id}::${file.updatedAt ?? 0}::${target.keys.join('+')}`
  const cached = await db.get<Dataset>('computed', key)
  if (cached) {
    applyDataset(cached)
    return
  }
  const ds = analyze(file, replays.value, target)
  // 存一份纯数据快照（Vue 的响应式代理无法直接结构化克隆）
  await db.put('computed', JSON.parse(JSON.stringify(ds)), key)
  applyDataset(ds)
}

/** 换数据集时校正当前分级，别停在已经不存在的分级上 */
function applyDataset(ds: Dataset) {
  dataset.value = ds
  if (tierId.value && !ds.tiers.some((b) => b.id === tierId.value)) tierId.value = ''
}

/* ---------------- 导出 / 清理 ---------------- */
async function exportPage() {
  const ds = dataset.value
  const b = bucket.value
  if (!ds || !b) return
  exporting.value = true
  try {
    let blob: Blob
    let name: string
    if (tab.value === 'games') {
      blob = await renderGamesPage(
        ds.player,
        b,
        pagedGames.value,
        (page.games - 1) * PER_GAMES,
        `${page.games}/${gamePages.value}`,
        phaseOrder.value
      )
      name = t('render.fileGames', { player: ds.player, page: page.games })
    } else if (tab.value === 'teams') {
      blob = await renderTeamsPage(ds.player, b, pagedTeams.value, `${page.teams}/${teamPages.value}`)
      name = t('render.fileTeams', { player: ds.player, page: page.teams })
    } else {
      blob = await renderUsagePage(ds.player, b)
      name = t('render.fileUsage', { player: ds.player })
    }
    // 选了某个分级时，文件名带上分级 id，避免多张图重名
    if (b.id) name = name.replace(/\.png$/, `_${b.id}.png`)
    const pageNo = tab.value === 'games' ? page.games : tab.value === 'teams' ? page.teams : 1
    await db.put('images', {
      key: `${currentId.value}|${tab.value}|${b.id}|${pageNo}`,
      name,
      blob,
      createdAt: Date.now()
    })
    imageCount.value = await db.count('images')
    downloadBlob(blob, name)
    showToast(t('app.toastImageReady'))
  } catch (e) {
    showToast(t('app.toastExportFailed', { msg: e instanceof Error ? e.message : String(e) }))
  } finally {
    exporting.value = false
  }
}

async function clearCache() {
  if (!confirm(t('app.confirmClearCache'))) return
  await db.clearComputation()
  replays.value = new Map()
  dataset.value = null
  await queueFetch()
  showToast(t('app.toastCacheCleared'))
}

async function clearArtifacts() {
  if (!confirm(t('app.confirmClearImages'))) return
  await db.clearImages()
  imageCount.value = 0
  showToast(t('app.toastImagesCleared'))
}

/* ---------------- 交互 ---------------- */
const fileInput = ref<HTMLInputElement | null>(null)
function pickFiles() {
  fileInput.value?.click()
}
async function onInputChange(e: Event) {
  const input = e.target as HTMLInputElement
  if (input.files) await addFiles(input.files)
  input.value = ''
}
async function onDrop(e: DragEvent) {
  if (e.dataTransfer?.files?.length) await addFiles(e.dataTransfer.files)
}

watch(tab, () => {
  if (tab.value === 'games') page.games = Math.min(page.games, gamePages.value)
  if (tab.value === 'teams') page.teams = Math.min(page.teams, teamPages.value)
})
watch(tierId, () => {
  page.games = 1
  page.teams = 1
})
watch(gamePages, (n) => (page.games = Math.min(page.games, n)))
watch(teamPages, (n) => (page.teams = Math.min(page.teams, n)))

onMounted(loadFiles)
</script>

<template>
  <div class="app" @dragover.prevent @drop.prevent="onDrop">
    <header class="topbar">
      <div class="shell topbar-inner">
        <div class="brand"><b>Showdown Team Stats</b><span>{{ t('app.brandSub') }}</span></div>
        <span class="spacer" />
        <label class="lang" :title="langTitle">
          <select :value="locale" @change="changeLang">
            <option v-for="l in languages" :key="l.code" :value="l.code">{{ l.label }}</option>
            <option value="__auto">{{ t('app.langAutoOption') }}</option>
          </select>
        </label>
        <button class="ghost" @click="modal = 'create'">{{ t('app.pasteNew') }}</button>
        <button class="ghost" @click="modal = 'scoutNew'">{{ t('app.scoutNew') }}</button>
        <button class="primary" @click="pickFiles">{{ t('app.upload') }}</button>
        <input ref="fileInput" type="file" accept=".txt,.csv,text/plain" multiple hidden @change="onInputChange" />
      </div>
      <div class="shell">
        <div v-if="files.length" class="filechips">
          <button
            v-for="f in files"
            :key="f.id"
            class="chip"
            :class="{ active: f.id === currentId }"
            @click="selectFile(f.id)"
          >
            <span>{{ f.name }}</span>
            <span v-if="f.players?.length" class="mini-tag">{{ t('app.chipAssigned') }}</span>
            <span class="num">{{ t('app.chipGames', { n: f.phases.reduce((n, p) => n + p.links.length, 0) }) }}</span>
            <span class="x" :title="t('app.remove')" @click.stop="removeFile(f.id)">✕</span>
          </button>
          <button v-if="history.length" class="chip hist" @click="showHome">{{ t('app.historyEntry', { n: history.length }) }}</button>
        </div>
      </div>
    </header>

    <main class="shell content">
      <div v-if="!current" class="empty-wrap">
        <div class="panel empty">
          <div class="dropzone" @click="pickFiles">
            <h3>{{ t('app.dropTitle') }}</h3>
            <p>
              {{ t('app.dropLine1') }}<br />
              {{ t('app.dropLine2') }}
            </p>
            <p class="dz-actions">
              <button class="primary" @click.stop="pickFiles">{{ t('app.upload') }}</button>
              <button class="ghost" @click.stop="modal = 'create'">{{ t('app.pasteNew') }}</button>
              <button class="ghost" @click.stop="modal = 'scoutNew'">{{ t('app.scoutNew') }}</button>
            </p>
          </div>
        </div>

        <HistoryPanel
          v-if="history.length || cachedReplays"
          :entries="history"
          :cached="cachedReplays"
          @restore="restoreHistory"
          @clear="clearHistoryCache"
          @clear-all="clearAllCache"
        />
      </div>

      <template v-else>
        <section class="panel toolbar" style="margin-bottom: 14px">
          <div class="tb-row">
            <label class="meta" style="align-items: center; display: flex; gap: 8px">
              {{ t('app.playersLabel') }}
              <select :value="selectValue" :disabled="!candidates.length" @change="choosePlayer(($event.target as HTMLSelectElement).value)">
                <option v-if="!selectValue" value="" disabled>{{ dataset?.player || t('app.playerPending') }}</option>
                <option v-for="c in candidates" :key="c.name" :value="c.name">
                  {{ t('app.playerOption', { name: c.name, n: c.count }) }}
                </option>
              </select>
              <button class="mini" @click="modal = 'players'">{{ t('app.assign') }}</button>
            </label>

            <span v-if="sourceLabel" class="src-tag" :title="t('app.srcTitle', { src: sourceLabel })">{{ sourceLabel }}</span>
            <span
              v-if="dataset && dataset.aliases.length > 1"
              class="src-tag"
              :title="t('app.mergedTitle', { list: dataset.aliases.join(t('common.listSep')) })"
            >
              {{ t('app.mergedForms', { n: dataset.aliases.length }) }}
            </span>

            <span class="grow" />

            <div class="meta">
              <span>{{ t('app.statReplays') }} <b>{{ cachedLinks }}/{{ totalLinks }}</b></span>
              <span v-if="dataset">{{ t('app.statGames') }} <b>{{ dataset.overall.totalGames }}</b></span>
              <span v-if="dataset">{{ t('app.statTeams') }} <b>{{ dataset.overall.totalTeams }}</b></span>
              <span v-if="dataset">{{ t('app.statSpecies') }} <b>{{ dataset.overall.usage.length }}</b></span>
              <span v-if="dataset && dataset.tiers.length > 1">{{ t('app.statTiers') }} <b>{{ dataset.tiers.length }}</b></span>
              <span v-if="failed.length" style="color: #c4762c">{{ t('app.statFailed', { n: failed.length }) }}</span>
            </div>
          </div>

          <div class="tb-row">
            <span class="grow" />
            <button
              :class="{ primary: !busy.active && cachedLinks < totalLinks }"
              :disabled="busy.active || !current || cachedLinks === totalLinks"
              @click="queueFetch"
            >
              {{
                busy.active
                  ? t('app.fetching', { label: busy.label, done: busy.done, total: busy.total })
                  : cachedLinks < totalLinks
                    ? t('app.fetchRemaining', { n: totalLinks - cachedLinks })
                    : t('app.fetchAllCached')
              }}
            </button>
            <button class="ghost" @click="modal = 'append'">{{ t('app.appendLinks') }}</button>
            <button class="ghost" @click="modal = 'scoutAppend'">{{ t('app.scoutAppend') }}</button>
            <button class="ghost" @click="clearCache">{{ t('app.clearCache') }}</button>
            <button class="ghost" :disabled="!imageCount" @click="clearArtifacts">
              {{ t('app.clearArtifacts', { n: imageCount }) }}
            </button>
          </div>
        </section>

        <div class="progress" v-if="busy.active" style="margin: -8px 0 12px">
          <i :style="{ width: (busy.total ? (busy.done / busy.total) * 100 : 0) + '%' }" />
        </div>

        <p v-if="cachedLinks < totalLinks && !busy.active" class="notice">
          {{ t('app.noticeRemaining', { n: totalLinks - cachedLinks, cached: cachedLinks }) }}
        </p>

        <p v-if="unmatched && !busy.active && cachedLinks === totalLinks" class="notice warn">
          {{ t('app.warnUnmatched', { names: (current?.players ?? []).join(t('common.listSep')) }) }}
          <button class="mini" style="margin-left: 6px" @click="savePlayers([])">{{ t('app.useListName') }}</button>
        </p>

        <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 16px">
          <div class="tabs">
            <button class="tab" :class="{ active: tab === 'games' }" @click="tab = 'games'">{{ t('app.tabGames') }}</button>
            <button class="tab" :class="{ active: tab === 'teams' }" @click="tab = 'teams'">{{ t('app.tabTeams') }}</button>
            <button class="tab" :class="{ active: tab === 'usage' }" @click="tab = 'usage'">{{ t('app.tabUsage') }}</button>
          </div>
          <span class="grow" style="flex: 1" />
          <button class="primary" :disabled="!dataset || exporting" @click="exportPage">
            {{ exporting ? t('app.exporting') : t('app.downloadPage') }}
          </button>
        </div>

        <div v-if="dataset && dataset.tiers.length > 1" class="tierbar" :title="t('tier.hint')">
          <span class="tierbar-label">{{ t('tier.label') }}</span>
          <button class="tchip" :class="{ active: !tierId }" @click="tierId = ''">
            {{ t('tier.all') }}<span class="num">{{ t('common.games', { n: dataset.overall.totalGames }) }}</span>
          </button>
          <button
            v-for="b in dataset.tiers"
            :key="b.id"
            class="tchip"
            :class="{ active: tierId === b.id }"
            @click="tierId = b.id"
          >
            {{ b.name }}<span class="num">{{ t('common.games', { n: b.totalGames }) }}</span>
          </button>
        </div>

        <template v-if="dataset && bucket && bucket.totalGames">
          <div v-if="tab === 'games'">
            <div class="viewhead">
              <h2>{{ t('app.headGames') }}</h2>
              <span class="hint">{{ t('app.hintGames', { n: PER_GAMES }) }}</span>
              <span class="grow" />
              <span class="hint">
                {{ t('common.games', { n: bucket.totalGames }) }} / {{ t('common.pages', { pages: gamePages }) }}
              </span>
            </div>
            <GamesView :games="pagedGames" :start-index="(page.games - 1) * PER_GAMES" :phase-order="phaseOrder" />
            <Pager v-model:page="page.games" :pages="gamePages" />
          </div>

          <div v-else-if="tab === 'teams'">
            <div class="viewhead">
              <h2>{{ t('app.headTeams') }}</h2>
              <span class="hint">{{ t('app.hintTeams') }}</span>
              <span class="grow" />
              <span class="hint">
                {{ t('common.teams', { n: bucket.totalTeams }) }} / {{ t('common.pages', { pages: teamPages }) }}
              </span>
            </div>
            <TeamsView :teams="pagedTeams" :games="bucket.games" />
            <Pager v-model:page="page.teams" :pages="teamPages" />
          </div>

          <div v-else>
            <div class="viewhead">
              <h2>{{ t('app.headUsage') }}</h2>
              <span class="hint">{{ t('app.hintUsage') }}</span>
              <span class="grow" />
              <span class="hint">
                {{ t('common.species', { n: bucket.usage.length }) }} · {{ t('common.games', { n: bucket.totalGames }) }}
              </span>
            </div>
            <UsageView :bucket="bucket" />
          </div>

          <p v-if="dataset.missing.length" class="hint" style="margin-top: 14px">
            {{ t('app.missing', { list: dataset.missing.join(t('common.listSep')) }) }}
          </p>
        </template>

        <div v-else class="panel empty">
          {{ busy.active ? t('app.fetchingData') : t('app.noData') }}
        </div>
      </template>
    </main>

    <footer class="foot shell">
      <div class="ai-note">
        <p lang="zh-CN">
          <b>AI 使用声明</b> · 本项目的代码、文档与界面文案在 AI 编程助手（WorkBuddy）辅助下完成，功能设计与结果经人工核验；
          数据取自第三方公开接口，请自行判断是否适用于你的用途。
        </p>
        <p lang="en">
          <b>AI disclosure</b> · This project's code, documentation and UI copy were produced with the help of an AI coding
          assistant (WorkBuddy); features and results were reviewed by a human. Data comes from third-party public APIs —
          judge for yourself whether it fits your use.
        </p>
      </div>
    </footer>

    <PickerDialog
      v-if="modal === 'create'"
      mode="create"
      :suggestions="candidates.map((c) => c.name)"
      @close="modal = null"
      @submit="createList"
    />
    <PickerDialog
      v-if="modal === 'append'"
      mode="append"
      :existing="existingKeys"
      @close="modal = null"
      @submit="appendLinks"
    />
    <ScoutDialog
      v-if="modal === 'scoutNew'"
      mode="create"
      :default-players="[]"
      :tier-suggestions="scoutTiers"
      @close="modal = null"
      @submit="createList"
    />
    <ScoutDialog
      v-if="modal === 'scoutAppend'"
      mode="append"
      :existing="existingKeys"
      :default-players="scoutPlayers"
      :tier-suggestions="scoutTiers"
      @close="modal = null"
      @submit="appendLinks"
    />
    <PlayersDialog
      v-if="modal === 'players' && current"
      :players="current.players ?? []"
      :list-name="current.name"
      :candidates="candidates"
      @close="modal = null"
      @save="(names) => savePlayers(names)"
    />

    <div v-if="toast" class="toast">{{ toast }}</div>
  </div>
</template>
