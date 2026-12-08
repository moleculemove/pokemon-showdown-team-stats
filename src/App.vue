<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import * as db from './lib/db'
import { downloadBlob, renderGamesPage, renderTeamsPage, renderUsagePage } from './lib/render'
import { followBrowserLocale, languages, locale, localeAuto, setLocale, t } from './i18n'
import { notify, toast } from './stores/ui'
import * as filesStore from './stores/files'
import * as replaysStore from './stores/replays'
import * as statsStore from './stores/stats'
import * as session from './stores/session'
import GamesView from './components/GamesView.vue'
import ViewHead from './components/ViewHead.vue'
import TeamsView from './components/TeamsView.vue'
import UsageView from './components/UsageView.vue'
import Pager from './components/Pager.vue'
import PickerDialog from './components/PickerDialog.vue'
import PlayerPicker from './components/PlayerPicker.vue'
import PlayersDialog from './components/PlayersDialog.vue'
import ScoutDialog from './components/ScoutDialog.vue'
import HistoryPanel from './components/HistoryPanel.vue'
import MissingPanel from './components/MissingPanel.vue'
import type { PhaseRec } from './lib/types'

const PER_GAMES = 50
const PER_TEAMS = 12

/* ---------- 数据：都来自 stores ---------- */
const files = filesStore.files
const linkCount = filesStore.linkCount

/** 清单胶囊里的场次：定宽两位，更多的折成 99+，免得长名字把数字挤没 */
function chipGames(n: number) {
  return t('app.chipGames', { n: n > 99 ? '99+' : String(n) })
}

const history = filesStore.history
const cachedReplays = replaysStore.cachedTotal
const busy = replaysStore.busy
const failed = replaysStore.failed
const dataset = statsStore.dataset
const bucket = statsStore.bucket
const tierId = statsStore.tierId
const candidates = statsStore.candidates
const matchSource = statsStore.matchSource
const unmatched = statsStore.unmatched
const phaseOrder = statsStore.phaseOrder
const currentId = session.currentId
const current = session.current
const totalLinks = session.totalLinks
const cachedLinks = session.cachedLinks
const scoutTiers = session.scoutTiers

/** 未纳入统计里，哪些是「抓过但日志里没读到队伍」的（不会自动重抓） */
const missingEmpty = computed(() => replaysStore.emptyIdsOf(dataset.value?.missing ?? []))

/**
 * 这批抓取是不是属于当前清单。切换清单后在后台继续抓是好事，
 * 但 A 的进度条 / 计数不能挂在 B 的界面上。
 */
const busyHere = computed(() => busy.active && busy.fileId === currentId.value)

/* ---------- 纯界面状态 ---------- */
const tab = ref<'games' | 'teams' | 'usage'>('games')
const page = reactive({ games: 1, teams: 1 })
const exporting = ref(false)
const imageCount = ref(0)
const modal = ref<'create' | 'scoutNew' | 'players' | null>(null)

/* ---------- 顶栏高度（标签页吸顶的偏移）与回到顶部 ---------- */
const topbarEl = ref<HTMLElement | null>(null)
const topbarH = ref(0)
const showTop = ref(false)
let topbarObserver: ResizeObserver | null = null

/** 只有真的往下翻过才给回顶按钮：贴顶时它只会挡住内容 */
function onScroll() {
  showTop.value = window.scrollY > 240
}
function scrollToTop() {
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

const gamePages = computed(() => Math.max(1, Math.ceil((bucket.value?.totalGames ?? 0) / PER_GAMES)))
const teamPages = computed(() => Math.max(1, Math.ceil((bucket.value?.totalTeams ?? 0) / PER_TEAMS)))
const pagedGames = computed(
  () => bucket.value?.games.slice((page.games - 1) * PER_GAMES, page.games * PER_GAMES) ?? []
)
const pagedTeams = computed(
  () => bucket.value?.teams.slice((page.teams - 1) * PER_TEAMS, page.teams * PER_TEAMS) ?? []
)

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

/** 玩家下拉框的当前值：只在候选列表里命中时才显示，否则留空显示「待识别」 */
const selectValue = computed(() => {
  const player = dataset.value?.player ?? ''
  return candidates.value.some((c) => c.name === player) ? player : ''
})

/* ---------- 界面动作：关弹窗、翻页复位，其余交给 session ---------- */
async function openFile(id: string) {
  page.games = 1
  page.teams = 1
  await session.selectFile(id)
}

function goHome() {
  page.games = 1
  page.teams = 1
  session.showHome()
}

/** 补齐当前清单缺失的回放 */
function fetchMissing() {
  const file = current.value
  void replaysStore.queueFetch(file, () => !!file && current.value?.id === file.id)
}

async function onCreateList(payload: { players: string[]; phases: PhaseRec[] }) {
  modal.value = null
  await session.createList(payload)
}

async function onSavePlayers(names: string[]) {
  modal.value = null
  await session.savePlayers(names)
}

function changeLang(e: Event) {
  const value = (e.target as HTMLSelectElement).value
  if (value === '__auto') followBrowserLocale()
  else setLocale(value)
}

/* ---------- 导入 ---------- */
const fileInput = ref<HTMLInputElement | null>(null)
function pickFiles() {
  fileInput.value?.click()
}
async function onInputChange(e: Event) {
  const input = e.target as HTMLInputElement
  if (input.files) await session.importFiles(input.files)
  input.value = ''
}
async function onDrop(e: DragEvent) {
  if (e.dataTransfer?.files?.length) await session.importFiles(e.dataTransfer.files)
}

/* ---------- 导出当前页为图片 ---------- */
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
    // 图片只是留一份底，落库失败（配额满、file:// 禁 IDB）不该影响已经生成好的下载
    try {
      await db.put('images', {
        key: `${session.currentId.value}|${tab.value}|${b.id}|${pageNo}`,
        name,
        blob,
        createdAt: Date.now()
      })
      imageCount.value = await db.count('images')
    } catch {
      /* 忽略：downloadBlob 已经给了用户文件 */
    }
    downloadBlob(blob, name)
    notify(t('app.toastImageReady'))
  } catch (e) {
    notify(t('app.toastExportFailed', { msg: e instanceof Error ? e.message : String(e) }))
  } finally {
    exporting.value = false
  }
}

async function clearArtifacts() {
  if (!confirm(t('app.confirmClearImages'))) return
  await db.clearImages()
  imageCount.value = 0
  notify(t('app.toastImagesCleared'))
}

/* ---------- 翻页与切换的收尾校正 ---------- */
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

onMounted(async () => {
  await session.boot()
  imageCount.value = await db.count('images')

  // 顶栏高度会随语言、清单条数变化：标签页要用真实高度做 sticky 的 top 偏移
  const bar = topbarEl.value
  if (bar) {
    topbarH.value = bar.offsetHeight
    topbarObserver = new ResizeObserver(() => (topbarH.value = bar.offsetHeight))
    topbarObserver.observe(bar)
  }
  window.addEventListener('scroll', onScroll, { passive: true })
  onScroll()
})

onBeforeUnmount(() => {
  topbarObserver?.disconnect()
  window.removeEventListener('scroll', onScroll)
})
</script>

<template>
  <div class="app" :style="{ '--topbar-h': `${topbarH}px` }" @dragover.prevent @drop.prevent="onDrop">
    <header class="topbar" ref="topbarEl">
      <div class="shell topbar-inner">
        <div class="brand"><b>Showdown Team Stats</b></div>
        <span class="spacer" />
        <label class="lang" :title="langTitle">
          <select :value="locale" @change="changeLang">
            <option v-for="l in languages" :key="l.code" :value="l.code">{{ l.label }}</option>
            <option value="__auto">{{ t('app.langAutoOption') }}</option>
          </select>
        </label>
        <button class="ghost" @click="modal = 'create'">
          <span class="lbl-long">{{ t('app.pasteNew') }}</span><span class="lbl-short">{{ t('app.pasteShort') }}</span>
        </button>
        <button class="ghost" @click="modal = 'scoutNew'">
          <span class="lbl-long">{{ t('app.scoutNew') }}</span><span class="lbl-short">{{ t('app.scoutShort') }}</span>
        </button>
        <button class="primary" @click="pickFiles">{{ t('app.upload') }}</button>
        <input ref="fileInput" type="file" accept=".txt,.csv,text/plain" multiple hidden @change="onInputChange" />
      </div>

      <div v-if="files.length" class="shell listbar">
        <div class="chips-line">
          <div class="filechips">
            <button
              v-for="f in files"
              :key="f.id"
              class="chip"
              :class="{ active: f.id === currentId }"
              @click="openFile(f.id)"
            >
              <span class="chip-name" :title="f.name">{{ f.name }}</span>
              <span v-if="f.players?.length" class="mini-tag">{{ t('app.chipAssigned') }}</span>
              <span class="num">{{ chipGames(linkCount(f.phases)) }}</span>
              <span class="x" :title="t('app.remove')" @click.stop="session.removeFile(f.id)">✕</span>
            </button>
          </div>
          <!-- 历史入口固定在胶囊区右端：不会被长名字挤出视野，存档清零时只要有缓存也还在 -->
          <button
            v-if="history.length || cachedReplays"
            class="chip hist"
            :title="t('app.historyEntry', { n: history.length })"
            @click="goHome"
          >
            {{ t('app.historyShort') }}<span v-if="history.length" class="num">{{ history.length }}</span>
          </button>
        </div>

        <div v-if="current" class="list-stats">
          <span>{{ t('app.statReplays') }} <b>{{ cachedLinks }}/{{ totalLinks }}</b></span>
          <span v-if="dataset">{{ t('app.statGames') }} <b>{{ dataset.overall.totalGames }}</b></span>
          <span v-if="dataset">{{ t('app.statTeams') }} <b>{{ dataset.overall.totalTeams }}</b></span>
          <span v-if="dataset">{{ t('app.statSpecies') }} <b>{{ dataset.overall.usage.length }}</b></span>
          <span v-if="dataset && dataset.tiers.length > 1" class="stat-extra">{{ t('app.statTiers') }} <b>{{ dataset.tiers.length }}</b></span>
          <span v-if="failed.length" class="stat-failed">{{ t('app.statFailed', { n: failed.length }) }}</span>
        </div>

        <div v-if="current" class="list-actions">
          <button class="ghost" :title="t('app.clearCache')" @click="session.clearCache">
            <span class="lbl-long">{{ t('app.clearCache') }}</span><span class="lbl-short">{{ t('app.clearCacheShort') }}</span>
          </button>
          <button class="ghost" :title="t('app.clearArtifacts', { n: imageCount })" :disabled="!imageCount" @click="clearArtifacts">
            <span class="lbl-long">{{ t('app.clearArtifacts', { n: imageCount }) }}</span><span class="lbl-short">{{ t('app.clearArtifactsShort', { n: imageCount }) }}</span>
          </button>
          <button class="ghost" :title="t('app.downloadPage')" :disabled="!dataset || exporting" @click="exportPage">
            <span class="lbl-long">{{ exporting ? t('app.exporting') : t('app.downloadPage') }}</span><span class="lbl-short">{{ exporting ? t('app.exporting') : t('app.downloadPageShort') }}</span>
          </button>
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
          @restore="session.restoreHistory"
          @clear="session.clearHistoryCache"
          @clear-all="session.clearAllCache"
        />
      </div>

      <template v-else>
        <section class="panel toolbar" style="margin-bottom: 14px">
          <div class="tb-row player-row">
            <div class="pr-top">
              <span class="pf-label">{{ t('app.playersLabel') }}</span>
              <PlayerPicker
                :value="selectValue"
                :candidates="candidates"
                :pending="dataset?.player || t('app.playerPending')"
                :disabled="!candidates.length"
                @select="session.choosePlayer"
              />
              <span v-if="sourceLabel" class="src-tag" :title="t('app.srcTitle', { src: sourceLabel })">{{ sourceLabel }}</span>
              <span
                v-if="dataset && dataset.aliases.length > 1"
                class="src-tag src-merged"
                :title="t('app.mergedTitle', { list: dataset.aliases.join(t('common.listSep')) })"
              >
                {{ t('app.mergedForms', { n: dataset.aliases.length }) }}
              </span>
            </div>

            <div class="pr-actions">
              <button class="mini" @click="modal = 'players'">
                <span class="lbl-long">{{ t('app.assign') }}</span><span class="lbl-short">{{ t('app.assignShort') }}</span>
              </button>
              <button
                v-if="busyHere || cachedLinks < totalLinks"
                class="primary"
                :disabled="busy.active || !current"
                @click="fetchMissing"
              >
                <template v-if="busyHere">
                  <span class="lbl-long">{{ t('app.fetching', { label: busy.label, done: busy.done, total: busy.total }) }}</span>
                  <span class="lbl-short">{{ t('app.fetchingShort', { done: busy.done, total: busy.total }) }}</span>
                </template>
                <template v-else>
                  <span class="lbl-long">{{ t('app.fetchRemaining', { n: totalLinks - cachedLinks }) }}</span>
                  <span class="lbl-short">{{ t('app.fetchRemainingShort', { n: totalLinks - cachedLinks }) }}</span>
                </template>
              </button>
            </div>
          </div>
        </section>

        <div class="progress" v-if="busyHere" style="margin: -8px 0 12px">
          <i :style="{ width: (busy.total ? (busy.done / busy.total) * 100 : 0) + '%' }" />
        </div>

        <p v-if="cachedLinks < totalLinks && !busyHere" class="notice">
          {{ t('app.noticeRemaining', { n: totalLinks - cachedLinks, cached: cachedLinks }) }}
        </p>

        <p v-if="unmatched && !busyHere && cachedLinks === totalLinks" class="notice warn">
          {{ t('app.warnUnmatched', { names: (current?.players ?? []).join(t('common.listSep')) }) }}
          <button class="mini" style="margin-left: 6px" @click="session.savePlayers([])">{{ t('app.useListName') }}</button>
        </p>

        <div class="tabs-bar">
          <div class="tabs">
            <button class="tab" :class="{ active: tab === 'games' }" @click="tab = 'games'">{{ t('app.tabGames') }}</button>
            <button class="tab" :class="{ active: tab === 'teams' }" @click="tab = 'teams'">{{ t('app.tabTeams') }}</button>
            <button class="tab" :class="{ active: tab === 'usage' }" @click="tab = 'usage'">{{ t('app.tabUsage') }}</button>
          </div>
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
            <ViewHead
              :title="t('app.headGames')"
              :hint="t('app.hintGames', { n: PER_GAMES })"
              :meta="`${t('common.games', { n: bucket.totalGames })} / ${t('common.pages', { pages: gamePages, n: gamePages })}`"
            />
            <GamesView :games="pagedGames" :start-index="(page.games - 1) * PER_GAMES" :phase-order="phaseOrder" />
            <Pager v-model:page="page.games" :pages="gamePages" />
          </div>

          <div v-else-if="tab === 'teams'">
            <ViewHead
              :title="t('app.headTeams')"
              :hint="t('app.hintTeams')"
              :meta="`${t('common.teams', { n: bucket.totalTeams })} / ${t('common.pages', { pages: teamPages, n: teamPages })}`"
            />
            <TeamsView :teams="pagedTeams" :games="bucket.games" />
            <Pager v-model:page="page.teams" :pages="teamPages" />
          </div>

          <div v-else>
            <ViewHead
              :title="t('app.headUsage')"
              :hint="t('app.hintUsage')"
              :meta="`${t('common.species', { n: bucket.usage.length })} · ${t('common.games', { n: bucket.totalGames })}`"
            />
            <UsageView :bucket="bucket" />
          </div>
        </template>

        <div v-else class="panel empty">
          {{ busyHere ? t('app.fetchingData') : t('app.noData') }}
        </div>

        <!-- 一场都没匹配上时也要能看到哪些链接被漏掉了（否则用户无从查起） -->
        <MissingPanel v-if="dataset?.missing.length" :ids="dataset.missing" :empty="missingEmpty" />
      </template>
    </main>

    <footer class="foot shell">
      <div class="ai-note">
        <p :lang="locale === 'zh' ? 'zh-CN' : locale">
          <b>{{ t('foot.title') }}</b> · {{ t('foot.body') }}
        </p>
      </div>
    </footer>

    <PickerDialog
      v-if="modal === 'create'"
      :suggestions="candidates.map((c) => c.name)"
      @close="modal = null"
      @submit="onCreateList"
    />
    <ScoutDialog
      v-if="modal === 'scoutNew'"
      :tier-suggestions="scoutTiers"
      @close="modal = null"
      @submit="onCreateList"
    />
    <PlayersDialog
      v-if="modal === 'players' && current"
      :players="current.players ?? []"
      :list-name="current.name"
      :candidates="candidates"
      @close="modal = null"
      @save="onSavePlayers"
    />

    <button
      v-if="showTop"
      class="to-top"
      :title="t('app.toTop')"
      :aria-label="t('app.toTop')"
      @click="scrollToTop"
    >
      <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
        <path d="M8 3.4 3.5 7.9l1.2 1.2L7 6.9V13h2V6.9l2.3 2.3 1.2-1.2z" fill="currentColor" />
      </svg>
    </button>

    <div v-if="toast" class="toast">{{ toast }}</div>
  </div>
</template>
