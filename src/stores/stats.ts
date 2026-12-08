import { computed, ref } from 'vue'
import * as db from '../lib/db'
import { analyze, playerCandidates, resolveTarget } from '../lib/analyze'
import { computedKey } from '../lib/cache'
import type { Bucket, Dataset, FileRec, ReplayRecord } from '../lib/types'

/**
 * 一份清单的派生统计（对局 / 队伍 / 使用率），以及「看哪个分级」的选择。
 * 入参就是「清单 + 回放表」，不读 currentId、不发起抓取，所以能单独跑。
 */

/** 当前清单的统计结果（null = 还没算，或没有任何可用数据） */
export const dataset = ref<Dataset | null>(null)
/** 当前选中的分级（回放格式 id）；空串 = 全部分级合并 */
export const tierId = ref('')
/** 清单里出现过的玩家名及场次（给下拉框和「歧义」提示用） */
export const candidates = ref<{ name: string; count: number }[]>([])
/** 主玩家名的来源：手填 / 按清单名 / 自动识别 / 没有 */
export const matchSource = ref<Dataset['matchSource']>('none')
/** 指定了玩家名但一场都没匹配上 */
export const unmatched = ref(false)

/** 当前正在看的那一组统计：全部，或某个分级 */
export const bucket = computed<Bucket | null>(() => {
  const ds = dataset.value
  if (!ds) return null
  if (!tierId.value) return ds.overall
  return ds.tiers.find((b) => b.id === tierId.value) ?? ds.overall
})

/** 阶段（赛事轮次）的出场顺序，用来给卡片左侧色条分配颜色 */
export const phaseOrder = computed(() => [
  ...new Set((dataset.value?.overall.games ?? []).map((game) => game.phase))
])

/** 清空所有统计状态（切清单、回首页、清缓存时调用） */
export function reset() {
  dataset.value = null
  candidates.value = []
  matchSource.value = 'none'
  unmatched.value = false
  tierId.value = ''
}

/** 换数据集时校正当前分级，别停在已经不存在的分级上 */
function apply(ds: Dataset) {
  dataset.value = ds
  if (tierId.value && !ds.tiers.some((b) => b.id === tierId.value)) tierId.value = ''
}

/** 有新回放进来后，旧的派生结果不再可信 */
export async function invalidate(): Promise<void> {
  try {
    await db.clear('computed')
  } catch {
    // 清不掉（IDB 异常）不该把整条抓取流程打断；refresh 会照常重算当前这份
  }
}

/**
 * 重算（或命中缓存）一份清单的统计。
 * 缓存 key 由 lib/cache.ts 统一生成，清单内容或目标玩家一变就自然失效。
 */
/** 重算令牌：快速切清单时，先发起的那次不能后落地覆盖新清单的结果 */
let refreshSeq = 0

export async function refresh(file: FileRec | null, map: Map<string, ReplayRecord>) {
  const seq = ++refreshSeq
  if (!file) {
    dataset.value = null
    return
  }
  candidates.value = playerCandidates(file, map)
  const target = resolveTarget(file, map)
  matchSource.value = target.source
  unmatched.value = target.unmatched
  if (!target.keys.length) {
    dataset.value = null
    return
  }
  const key = computedKey(file.id, file.updatedAt ?? 0, target.keys)
  // 读缓存失败（IDB 异常 / 配额）当作没命中，往下重算；不能因此把结果丢掉
  const cached = await db.get<Dataset>('computed', key).catch(() => undefined)
  if (seq !== refreshSeq) return
  if (cached) {
    apply(cached)
    return
  }
  const ds = analyze(file, map, target)
  try {
    // 存一份纯数据快照：Vue 的响应式代理无法直接结构化克隆
    await db.put('computed', JSON.parse(JSON.stringify(ds)), key)
  } catch {
    // 写不进去（配额满 / 隐私模式）不影响这次显示，下次打开再算一遍而已
  }
  // 写库期间可能已经切走；缓存照存（key 属于这份清单），但界面不再更新
  if (seq !== refreshSeq) return
  apply(ds)
}
