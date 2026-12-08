import { reactive, ref } from 'vue'
import * as db from '../lib/db'
import { CACHE_VERSION, fetchReplay, pool } from '../lib/replay'
import { t } from '../i18n'
import { notify } from './ui'
import * as stats from './stats'
import type { FileRec, ReplayRecord } from '../lib/types'

/**
 * 回放缓存与抓取队列，抓完一批就通知 stats 重算。
 *
 * 这里不存 currentId，靠调用方传进来的 isCurrent 回调判断「用户还停在这份清单上吗」，
 * 免得抓取途中切了清单、结果被写进错误的那一份。
 */
export const replays = ref<Map<string, ReplayRecord>>(new Map())
/** 浏览器里缓存的回放总数（首页用来提示还能清掉多少） */
export const cachedTotal = ref(0)
/** 抓取进度：顶部进度条与按钮文案用；fileId 标明这轮抓的是哪份清单 */
export const busy = reactive({ active: false, label: '', done: 0, total: 0, fileId: '' })
/** 本轮抓取失败的链接 */
export const failed = ref<string[]>([])

/** 能读出队伍的记录才算「有内容」；解析失败或空回放都落到这里 */
function hasPokes(rec: ReplayRecord | undefined): boolean {
  if (!rec) return false
  return (rec.pokes.p1?.length ?? 0) + (rec.pokes.p2?.length ?? 0) > 0
}

/**
 * 不用再抓的缓存：结构版本对得上，且「有队伍」或「已知抓过但没内容」。
 * empty 的记录不会进统计（analyze 会把它列进 missing 让人看到），但也不再自动重抓——
 * 否则每次打开清单都会把这批空回放重新请求一遍，「抓取剩余」也永远不消失。
 */
export function isCached(rec: ReplayRecord | undefined): boolean {
  if (!rec || rec.v !== CACHE_VERSION) return false
  return rec.empty === true || hasPokes(rec)
}

/** 这些链接里，已抓过但读不到队伍的：界面用来解释「都抓全了，为什么还有未纳入统计」 */
export function emptyIdsOf(ids: string[]): Set<string> {
  const map = replays.value
  return new Set(ids.filter((id) => map.get(id)?.empty === true))
}

/** 一份清单里的全部回放链接 */
export function linksOf(file: FileRec | null): string[] {
  return file?.phases.flatMap((phase) => phase.links) ?? []
}

/** 其中已经缓存的条数 */
export function cachedCountOf(file: FileRec | null): number {
  return linksOf(file).filter((id) => isCached(replays.value.get(id))).length
}

/** 切清单令牌：慢的那次读取不能覆盖快的那次 */
let loadSeq = 0

/** 把某份清单用到的回放从存储整份读进内存；切清单时调用，直接替换旧表 */
export async function loadFor(file: FileRec | null) {
  const seq = ++loadSeq
  const links = linksOf(file)
  // 一次读回整个分区，再按清单里的链接过滤，省掉 N 次 IDB 往返
  const all = await db.getAll<ReplayRecord>('replays')
  if (seq !== loadSeq) return
  const wanted = new Set(links)
  const map = new Map<string, ReplayRecord>()
  for (const rec of all) {
    if (wanted.has(rec.id)) map.set(rec.id, rec)
  }
  replays.value = map
}

/** 刷新「浏览器里一共缓存了多少条回放」 */
export async function refreshTotal() {
  cachedTotal.value = await db.count('replays')
}

/** 丢弃内存里的回放与进度（缓存被清空、或切到无数据状态时调用） */
export function reset() {
  replays.value = new Map()
  failed.value = []
  cachedTotal.value = 0
  busy.active = false
  busy.label = ''
  busy.done = 0
  busy.total = 0
  busy.fileId = ''
}

/* ---------------- 抓取 ---------------- */
/** 抓取任务串行排队：同时只跑一个，避免两次抓取互相覆盖 */
let chain: Promise<void> = Promise.resolve()
/** 当前这一批的取消开关：切清单可以继续在后台抓，但清单被删 / 缓存被清后不该再往里写 */
let abortCtl: AbortController | null = null

/** 取消正在跑的抓取；传 fileId 时只取消属于那份清单的批次 */
export function cancelFetch(fileId?: string) {
  if (!abortCtl) return
  if (fileId && busy.fileId !== fileId) return
  abortCtl.abort()
  abortCtl = null
}

/**
 * 排队补齐某份清单缺失的回放。
 * isCurrent 在抓取过程中被反复询问：用户切走之后，结果就不再写进「当前清单」。
 */
export function queueFetch(file: FileRec | null, isCurrent: () => boolean): Promise<void> {
  const next = chain.then(() => fetchMissing(file, isCurrent)).catch(() => undefined)
  chain = next
  return next
}

async function fetchMissing(file: FileRec | null, isCurrent: () => boolean) {
  if (!file) return
  const missing = linksOf(file).filter((id) => !isCached(replays.value.get(id)))
  if (!missing.length) return

  const ctl = (abortCtl = new AbortController())
  busy.active = true
  busy.fileId = file.id
  busy.total = missing.length
  busy.done = 0
  busy.label = t('app.fetchLabel')
  const errors: string[] = []
  /** 这批真正落库了几条（全失败时不必清派生缓存） */
  let stored = 0

  await pool(
    missing,
    async (id) => {
      if (ctl.signal.aborted) return
      try {
        const rec = await fetchReplay(id, ctl.signal)
        await db.put('replays', rec)
        stored++
        if (isCurrent()) {
          replays.value.set(id, rec)
          replays.value = new Map(replays.value)
        }
      } catch {
        // 用户主动取消（删清单 / 清缓存）不算抓取失败，别报到界面上
        if (!ctl.signal.aborted) errors.push(id)
      }
      busy.done++
    },
    4
  )

  busy.active = false
  if (abortCtl === ctl) abortCtl = null
  await refreshTotal()

  // 只要落过库，旧派生结果就不可信。这一步不能挪到 isCurrent 判断之后：
  // 抓取途中切走时记录已经写进缓存，而清单的 updatedAt 没变，那条清单下次
  // 打开会命中旧 key，数字永久少算。
  if (stored) await stats.invalidate()

  if (!isCurrent()) return
  failed.value = errors
  await stats.refresh(file, replays.value)
  if (errors.length) notify(t('app.toastFetchFailed', { n: errors.length }))
}
