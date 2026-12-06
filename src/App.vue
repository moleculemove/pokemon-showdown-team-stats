<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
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
import PlayersDialog from './components/PlayersDialog.vue'
import ScoutDialog from './components/ScoutDialog.vue'
import HistoryPanel from './components/HistoryPanel.vue'
import type { PhaseRec } from './lib/types'

const PER_GAMES = 50
const PER_TEAMS = 12

/* ---------- 数据：都来自 stores ---------- */
const files = filesStore.files
const linkCount = filesStore.linkCount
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
const existingKeys = session.existingKeys
const scoutPlayers = session.scoutPlayers
const scoutTiers = session.scoutTiers

/* ---------- 纯界面状态 ---------- */
const tab = ref<'games' | 'teams' | 'usage'>('games')
const page = reactive({ games: 1, teams: 1 })
const exporting = ref(false)
const imageCount = ref(0)
const modal = ref<'create' | 'append' | 'scoutNew' | 'scoutAppend' | 'players' | null>(null)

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
  void replaysStore.queueFetch(current.value, () => true)
}

async function onCreateList(payload: { players: string[]; phases: PhaseRec[] }) {
  modal.value = null
  await session.createList(payload)
}

async function onAppendLinks(payload: { phases: PhaseRec[] }) {
  modal.value = null
  await session.appendLinks(payload)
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
      await db.pruneImages()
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
})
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
            @click="openFile(f.id)"
          >
            <span>{{ f.name }}</span>
            <span v-if="f.players?.length" class="mini-tag">{{ t('app.chipAssigned') }}</span>
            <span class="num">{{ t('app.chipGames', { n: linkCount(f.phases) }) }}</span>
            <span class="x" :title="t('app.remove')" @click.stop="session.removeFile(f.id)">✕</span>
          </button>
          <button v-if="history.length" class="chip hist" @click="goHome">{{ t('app.historyEntry', { n: history.length }) }}</button>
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
          <div class="tb-row">
            <label class="meta" style="align-items: center; display: flex; gap: 8px">
              {{ t('app.playersLabel') }}
              <select :value="selectValue" :disabled="!candidates.length" @change="session.choosePlayer(($event.target as HTMLSelectElement).value)">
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
              @click="fetchMissing"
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
            <button class="ghost" @click="session.clearCache">{{ t('app.clearCache') }}</button>
            <button class="ghost" :disabled="!imageCount" @click="clearArtifacts">
              {{ t('app.clearArtifacts', { n: imageCount }) }}
            </button>
          </div>
        </section>

        <div class="progress" v-if="busy.active && busy.fileId === currentId" style="margin: -8px 0 12px">
          <i :style="{ width: (busy.total ? (busy.done / busy.total) * 100 : 0) + '%' }" />
        </div>

        <p v-if="cachedLinks < totalLinks && !busy.active" class="notice">
          {{ t('app.noticeRemaining', { n: totalLinks - cachedLinks, cached: cachedLinks }) }}
        </p>

        <p v-if="unmatched && !busy.active && cachedLinks === totalLinks" class="notice warn">
          {{ t('app.warnUnmatched', { names: (current?.players ?? []).join(t('common.listSep')) }) }}
          <button class="mini" style="margin-left: 6px" @click="session.savePlayers([])">{{ t('app.useListName') }}</button>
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
            <ViewHead
              :title="t('app.headGames')"
              :hint="t('app.hintGames', { n: PER_GAMES })"
              :meta="`${t('common.games', { n: bucket.totalGames })} / ${t('common.pages', { pages: gamePages })}`"
            />
            <GamesView :games="pagedGames" :start-index="(page.games - 1) * PER_GAMES" :phase-order="phaseOrder" />
            <Pager v-model:page="page.games" :pages="gamePages" />
          </div>

          <div v-else-if="tab === 'teams'">
            <ViewHead
              :title="t('app.headTeams')"
              :hint="t('app.hintTeams')"
              :meta="`${t('common.teams', { n: bucket.totalTeams })} / ${t('common.pages', { pages: teamPages })}`"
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
        <p :lang="locale === 'zh' ? 'zh-CN' : locale">
          <b>{{ t('foot.title') }}</b> · {{ t('foot.body') }}
        </p>
      </div>
    </footer>

    <PickerDialog
      v-if="modal === 'create'"
      mode="create"
      :suggestions="candidates.map((c) => c.name)"
      @close="modal = null"
      @submit="onCreateList"
    />
    <PickerDialog
      v-if="modal === 'append'"
      mode="append"
      :existing="existingKeys"
      @close="modal = null"
      @submit="onAppendLinks"
    />
    <ScoutDialog
      v-if="modal === 'scoutNew'"
      mode="create"
      :default-players="[]"
      :tier-suggestions="scoutTiers"
      @close="modal = null"
      @submit="onCreateList"
    />
    <ScoutDialog
      v-if="modal === 'scoutAppend'"
      mode="append"
      :existing="existingKeys"
      :default-players="scoutPlayers"
      :tier-suggestions="scoutTiers"
      @close="modal = null"
      @submit="onAppendLinks"
    />
    <PlayersDialog
      v-if="modal === 'players' && current"
      :players="current.players ?? []"
      :list-name="current.name"
      :candidates="candidates"
      @close="modal = null"
      @save="onSavePlayers"
    />

    <div v-if="toast" class="toast">{{ toast }}</div>
  </div>
</template>
