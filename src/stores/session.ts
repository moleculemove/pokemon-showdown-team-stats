import { computed, ref } from 'vue'
import * as db from '../lib/db'
import { t } from '../i18n'
import { notify } from './ui'
import * as files from './files'
import * as replays from './replays'
import * as stats from './stats'
import type { HistoryRec, PhaseRec } from '../lib/types'

/**
 * 用户动作 → 调用顺序。打开一份清单要先读缓存、再算统计、最后补抓缺的回放，
 * 这种先后关系只写在这里一次；App.vue 只管弹窗和翻页。
 */
export const currentId = ref('')
export const current = computed(() => files.files.value.find((f) => f.id === currentId.value) ?? null)

/** 当前清单的链接总数 / 已缓存条数（按钮与提示都要用） */
export const totalLinks = computed(() => files.linkCount(current.value?.phases ?? []))
export const cachedLinks = computed(() => replays.cachedCountOf(current.value))

/** 侦察弹窗的预填值：当前清单出现过的分级 */
export const scoutTiers = computed(() => stats.dataset.value?.tiers.map((b) => b.id) ?? [])

/** 启动：读清单与历史，有的话自动打开第一份 */
export async function boot() {
  await files.loadFiles()
  await replays.refreshTotal()
  if (!currentId.value && files.files.value.length) await selectFile(files.files.value[0].id)
}

/** 切清单令牌：快速连点时，只让最后一次的异步结果落盘，避免旧清单覆盖新清单 */
let selectSeq = 0

/** 打开某份清单：读回放缓存 → 算统计 → 缺的顺手在后台补抓 */
export async function selectFile(id: string) {
  const seq = ++selectSeq
  currentId.value = id
  stats.reset()
  replays.failed.value = []
  const file = current.value
  await replays.loadFor(file)
  if (seq !== selectSeq) return
  if (!file) return
  await stats.refresh(file, replays.replays.value)
  if (seq !== selectSeq) return
  if (replays.linksOf(file).some((link) => !replays.isCached(replays.replays.value.get(link)))) {
    void replays.queueFetch(file, () => currentId.value === file.id)
  }
}

/** 从拖入/选择的文件导入清单，并打开最后一份 */
export async function importFiles(list: FileList | File[]) {
  const last = await files.importFiles(list)
  if (last) await selectFile(last)
}

/** 用粘贴 / 侦察得到的链接建立清单：已有同名清单时就并进去 */
export async function createList(payload: { players: string[]; phases: PhaseRec[] }) {
  const res = await files.createList(payload)
  await selectFile(res.id)
  const name = current.value?.name ?? t('app.unnamedList')
  if (!res.merged) notify(t('app.toastCreated', { name }))
  else if (res.added) notify(t('app.toastMerged', { name, n: res.added }))
  else notify(t('app.toastAllDup'))
}

/** 设定 / 清空清单的玩家名（清空 = 退回按清单名匹配，再不行自动识别） */
export async function savePlayers(names: string[]) {
  const file = current.value
  if (!file) return
  file.players = names.length ? names : undefined
  await files.save(file)
  await stats.refresh(file, replays.replays.value)
  notify(
    names.length
      ? t('app.toastPlayersSet', { names: names.join(t('common.listSep')) })
      : t('app.toastListNameMode')
  )
}

export async function choosePlayer(name: string) {
  if (name) await savePlayers([name])
}

/** 回到首页（不选中任何清单），看历史与缓存 */
export function showHome() {
  currentId.value = ''
  stats.reset()
  replays.failed.value = []
}

export async function removeFile(id: string) {
  if (!confirm(t('app.confirmRemove'))) return
  const wasCurrent = currentId.value === id
  // 删掉的清单不必再抓了；占着队列只会拖住下一份
  replays.cancelFetch(id)
  await files.remove(id)
  if (wasCurrent) showHome()
}

/** 从历史里恢复清单 */
export async function restoreHistory(h: HistoryRec) {
  await files.restore(h)
  await selectFile(h.id)
  notify(t('hist.toastRestored', { name: h.name }))
}

/** 只清这份历史清单的回放缓存 */
export async function clearHistoryCache(h: HistoryRec) {
  if (!confirm(t('hist.confirmClear', { name: h.name }))) return
  await files.clearHistoryCache(h)
  await replays.refreshTotal()
  notify(t('hist.toastCleared', { name: h.name }))
}

/** 工具栏的「清除缓存」：丢掉派生结果并重抓（保留清单） */
export async function clearCache() {
  if (!confirm(t('app.confirmClearCache'))) return
  // 先停掉在跑的批次，否则清完之后它还会把旧记录写回刚清空的分区
  replays.cancelFetch()
  await db.clearComputation()
  replays.reset()
  stats.reset()
  const file = current.value
  await replays.queueFetch(file, () => !!file && currentId.value === file.id)
  notify(t('app.toastCacheCleared'))
}

/** 首页的「全部清除」：回放、派生结果、历史一起清掉 */
export async function clearAllCache() {
  if (!confirm(t('hist.confirmClearAll'))) return
  replays.cancelFetch()
  await files.clearAllCaches()
  replays.reset()
  stats.reset()
  const file = current.value
  if (file) void replays.queueFetch(file, () => currentId.value === file.id)
  notify(t('hist.toastAllCleared'))
}
