/**
 * ReplayScouter 客户端（fulllifegames 的公开接口）。
 *
 * 只做一件事：按「玩家 + 分级 + 时间范围」把回放链接捞回来。
 * 该接口允许任意来源跨域访问（`Access-Control-Allow-Origin: *`），所以在
 * `file://` 打开的单文件版本里也能直接调用；它**不返回对战日志**，日志仍然
 * 由 replay.ts 逐条从 replay.pokemonshowdown.com 抓。
 */
import { canonId, replayUrl } from './parser'

const ENDPOINT = 'https://replayscouter.api.fulllifegames.com/Scout'
/** 接口是现爬的，玩家场次多时要十几秒，给足时间 */
const DEFAULT_TIMEOUT_MS = 90_000
/** 偶尔会直接断连（Kestrel 空回复），重试一次 */
const RETRY_DELAY_MS = 1200

export type ScoutErrorKind = 'no-player' | 'no-tier' | 'bad-request' | 'timeout' | 'network'

export class ScoutError extends Error {
  constructor(message: string, readonly kind: ScoutErrorKind) {
    super(message)
    this.name = 'ScoutError'
  }
}

export interface ScoutQuery {
  /** 玩家名（原样传给接口；接口按账号名匹配，别名要逐个列出来） */
  users: string[]
  /** 分级 id 列表，如 ['gen5ou', 'gen9ou']；接口支持一次查多个 */
  tiers: string[]
  /** YYYY-MM-DD，可空 */
  minDate?: string
  /** YYYY-MM-DD，可空 */
  maxDate?: string
}

export interface ScoutHit {
  id: string
  link: string
  tierId: string
  /** 分级展示名，如 [Gen 5] OU；接口偶尔给空 */
  tierName: string
  /** 上传时间（秒），0 表示未知 */
  at: number
}

export interface ScoutResult {
  /** 已按 id 去重、按时间倒序 */
  hits: ScoutHit[]
  /** 接口返回的原始条数（去重前） */
  raw: number
  /** 耗时（毫秒） */
  ms: number
  /** 从结果里读到的分级展示名 */
  tierName: string
}

interface RawReplay {
  id?: string
  link?: string
  formatId?: string
  format?: string
  uploadTime?: number
}

interface RawScout {
  teams?: { replays?: RawReplay[] }[]
}

/** 分级下拉建议：世代 × 常见分级，允许自由输入别的 id */
const TIERS = ['ou', 'uu', 'ru', 'nu', 'pu', 'lc', 'ubers', 'monotype', 'randombattle', 'doublesou']

export const TIER_SUGGESTIONS: string[] = [1, 2, 3, 4, 5, 6, 7, 8, 9].flatMap((g) =>
  TIERS.map((x) => `gen${g}${x}`)
)

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** 把 400 的 ProblemDetails 翻成人话 */
function problemMessage(body: string): string {
  try {
    const data = JSON.parse(body) as { errors?: Record<string, string[]>; title?: string }
    const first = Object.entries(data.errors ?? {})[0]
    if (first) return `${first[0]}: ${first[1]?.[0] ?? ''}`
    return data.title ?? body.slice(0, 120)
  } catch {
    return body.slice(0, 120) || 'HTTP 400'
  }
}

async function getJson(url: string, signal: AbortSignal | undefined, attempt = 0): Promise<RawScout> {
  try {
    const res = await fetch(url, { signal, headers: { Accept: 'application/json' } })
    if (res.status === 400) throw new ScoutError(problemMessage(await res.text().catch(() => '')), 'bad-request')
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const text = await res.text()
    if (!text.trim()) throw new Error('empty response')
    return JSON.parse(text) as RawScout
  } catch (e) {
    if (e instanceof ScoutError) throw e
    if (signal?.aborted) throw new ScoutError('aborted', 'timeout')
    if (attempt < 1) {
      await sleep(RETRY_DELAY_MS)
      return getJson(url, signal, attempt + 1)
    }
    throw new ScoutError(e instanceof Error ? e.message : String(e), 'network')
  }
}

/**
 * 查询一组玩家的回放链接。
 * 同名对局会因为两个玩家各带一次而重复出现，这里按 canonId 合并。
 */
export async function scoutReplays(query: ScoutQuery, timeoutMs = DEFAULT_TIMEOUT_MS): Promise<ScoutResult> {
  const users = query.users.map((u) => u.trim()).filter(Boolean)
  const tiers = query.tiers.map((x) => x.trim().toLowerCase()).filter(Boolean)
  if (!users.length) throw new ScoutError('no player name', 'no-player')
  if (!tiers.length) throw new ScoutError('no tier', 'no-tier')

  const params = new URLSearchParams()
  for (const tier of tiers) params.append('Tiers', tier)
  // 每场单独成组，省掉团队聚合的额外字段
  params.set('Grouped', 'false')
  params.set('ProvideOutput', 'false')
  for (const u of users) params.append('Users', u)
  if (query.minDate) params.set('MinimumDate', query.minDate)
  if (query.maxDate) params.set('MaximumDate', query.maxDate)

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  const started = Date.now()
  try {
    const data = await getJson(`${ENDPOINT}?${params.toString()}`, controller.signal)
    const hits: ScoutHit[] = []
    let raw = 0
    for (const team of data.teams ?? []) {
      for (const r of team.replays ?? []) {
        raw++
        const id = (r.id ?? '').trim()
        if (!id) continue
        hits.push({
          id,
          link: r.link || replayUrl(id),
          tierId: r.formatId || tiers[0],
          tierName: r.format || '',
          at: Number(r.uploadTime) || 0
        })
      }
    }
    const seen = new Set<string>()
    const uniq = hits.filter((h) => {
      const key = canonId(h.id)
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
    // 新→旧，截断时留下的就是最近的比赛
    uniq.sort((a, b) => b.at - a.at)
    return {
      hits: uniq,
      raw,
      ms: Date.now() - started,
      tierName: uniq.find((h) => h.tierName)?.tierName ?? ''
    }
  } finally {
    clearTimeout(timer)
  }
}
