import type { Mon, ReplayRecord, SidePokes } from './types'
import { canonId, REPLAY_HOST } from './parser'

/** 单条回放 JSON 的最小结构 */
interface RawReplay {
  log: string
  players?: string[]
  /** 分级 id，如 gen5ou */
  formatid?: string
  /** 分级展示名，如 [Gen 5] OU */
  format?: string
  /** 上传时间，Unix 秒 */
  uploadtime?: number
}

/**
 * 缓存结构版本。解析结果多一个字段（或字段含义变化）时把它加一，
 * 旧记录会被当作未缓存重新抓一次，不用手动清缓存。
 */
export const CACHE_VERSION = 2

/** 有些链接少了个连字符（如 smogtours-gen5ou987231），优先试补上连字符的那个 */
function idCandidates(id: string): string[] {
  const fixed = canonId(id)
  return fixed === id ? [id] : [fixed, id]
}

export async function fetchReplay(id: string, signal?: AbortSignal): Promise<ReplayRecord> {
  let lastErr: unknown = null
  for (const candidate of idCandidates(id)) {
    try {
      const res = await fetch(`${REPLAY_HOST}/${candidate}.json`, { signal, cache: 'no-store' })
      if (!res.ok) {
        lastErr = new Error(`HTTP ${res.status}`)
        continue
      }
      const data = (await res.json()) as RawReplay
      const parsed = parseLog(data.log || '')
      const seconds = Number(data.uploadtime)
      // 抓到了但一条宝可梦都没有：多半是空回放。这个事实本身也要缓存下来，
      // 否则 isCached 一直判 false，每次打开清单都会把这批链接重抓一遍。
      const empty = parsed.pokes.p1.length + parsed.pokes.p2.length === 0
      return {
        id,
        resolvedId: candidate,
        ...parsed,
        empty: empty || undefined,
        formatId: data.formatid,
        formatName: data.format,
        uploadTime: seconds > 0 ? seconds * 1000 : undefined,
        v: CACHE_VERSION,
        fetchedAt: Date.now()
      }
    } catch (e) {
      lastErr = e
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('replay unavailable')
}

export function parseLog(log: string): { players: Record<string, string>; pokes: SidePokes } {
  const players: Record<string, string> = {}
  const pokes: SidePokes = { p1: [], p2: [] }
  /**
   * gen1~4 没有队伍预览，日志里没有 |poke| 行，只能从 |switch| / |drag| 里
   * 按出场顺序拼出这一方带了哪几只 —— 第一个上场的就是首发，所以这个顺序有意义
   * （analyze.ts 会用它区分 gen1~4 的队伍）。按种类去重依赖这些分级的 Species Clause。
   */
  const seen: Record<'p1' | 'p2', Set<string>> = { p1: new Set(), p2: new Set() }
  const order: Record<'p1' | 'p2', Mon[]> = { p1: [], p2: [] }

  for (const line of log.split('\n')) {
    if (!line) continue
    if (line.startsWith('|player|')) {
      const p = line.split('|') // ['', 'player', side, name, avatar, ...]
      const side = p[2]
      const name = (p[3] ?? '').trim()
      // 部分回放末尾会出现 |player|p2| 的空行，跳过
      if ((side === 'p1' || side === 'p2') && name && !players[side]) players[side] = name
      continue
    }
    if (line.startsWith('|poke|')) {
      const p = line.split('|')
      const side = p[2]
      const detail = p[3] ?? ''
      if (side !== 'p1' && side !== 'p2') continue
      pokes[side].push(toMon(detail))
      continue
    }
    if (line.startsWith('|switch|') || line.startsWith('|drag|')) {
      // ['', 'switch', 'p1a: Nickname', 'Gengar, L50, M', '100/100']
      const p = line.split('|')
      const side = ((p[2] ?? '').trim().split(':')[0].slice(0, 2) || '') as 'p1' | 'p2' | ''
      const detail = (p[3] ?? '').trim()
      if ((side !== 'p1' && side !== 'p2') || !detail) continue
      const mon = toMon(detail)
      if (seen[side].has(mon.name)) continue
      seen[side].add(mon.name)
      order[side].push(mon)
    }
  }

  for (const side of ['p1', 'p2'] as const) {
    if (pokes[side].length === 0) pokes[side] = order[side].slice(0, 6)
  }
  return { players, pokes }
}

export function toMon(detail: string): Mon {
  const parts = detail.split(',').map((s) => s.trim())
  // 队伍预览里没暴露的形态会写成 Urshifu-*，星号去掉，按基础种类算
  const name = (parts[0] || '?').replace(/-\*+$/, '')
  // 后面几段可能是等级（L50）、性别（M/F）或 shiny，顺序不固定，扫一遍取性别
  const gender = parts.slice(1).find((p) => p === 'M' || p === 'F') ?? ''
  return { name, gender }
}

/** 有限并发地跑任务 */
export async function pool<T, R>(
  items: T[],
  worker: (item: T, index: number) => Promise<R>,
  concurrency = 4
): Promise<R[]> {
  const results = new Array<R>(items.length)
  let cursor = 0
  const runners = new Array(Math.min(concurrency, items.length || 1)).fill(0).map(async () => {
    while (cursor < items.length) {
      const i = cursor++
      results[i] = await worker(items[i], i)
    }
  })
  await Promise.all(runners)
  return results
}
