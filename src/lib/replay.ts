import type { Mon, ReplayRecord, SidePokes } from './types'
import { REPLAY_HOST } from './parser'

/** 单条回放 JSON 的最小结构 */
interface RawReplay {
  log: string
  players?: string[]
}

/** 有些链接少了个连字符（如 smogtours-gen5ou987231），优先试补上连字符的那个 */
function idCandidates(id: string): string[] {
  const m = /^(smogtours-gen5ou)(\d+)$/.exec(id)
  if (m) return [`${m[1]}-${m[2]}`, id]
  return [id]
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
      const parsed = parseLog(candidate, data.log || '')
      return { id, resolvedId: candidate, ...parsed, fetchedAt: Date.now() }
    } catch (e) {
      lastErr = e
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('无法获取回放')
}

export function parseLog(logId: string, log: string): { players: Record<string, string>; pokes: SidePokes } {
  const players: Record<string, string> = {}
  const pokes: SidePokes = { p1: [], p2: [] }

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
    }
  }
  return { players, pokes }
}

export function toMon(detail: string): Mon {
  const parts = detail.split(',').map((s) => s.trim())
  const name = parts[0] || '?'
  const gender = parts[1] === 'M' || parts[1] === 'F' ? parts[1] : ''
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
