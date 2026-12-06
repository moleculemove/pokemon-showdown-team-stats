import type { Bucket, Dataset, FileRec, Game, Mon, ReplayRecord, Team, UsageRow } from './types'
import { normName, uniqueNames } from './names'
import { genOfTierId, tierIdFromLink, tierNameFromId } from './tier'

export interface Candidate {
  name: string
  count: number
}

interface NameStat {
  key: string
  count: number
  /** 同一 key 的多种写法 → 出现次数（WildPokerRabbit / wildpokerrabbit） */
  forms: Map<string, number>
}

/** 收集清单里出现过的玩家名（键是归一化后的名字，同一人不同写法会合并） */
function nameStats(file: FileRec, replays: Map<string, ReplayRecord>): Map<string, NameStat> {
  const stats = new Map<string, NameStat>()
  for (const phase of file.phases) {
    for (const id of phase.links) {
      const rec = replays.get(id)
      if (!rec) continue
      const seen = new Set<string>()
      for (const raw of Object.values(rec.players)) {
        const name = (raw ?? '').trim()
        const key = normName(name)
        if (!key || seen.has(key)) continue
        seen.add(key)
        const entry = stats.get(key) ?? { key, count: 0, forms: new Map<string, number>() }
        entry.count++
        entry.forms.set(name, (entry.forms.get(name) ?? 0) + 1)
        stats.set(key, entry)
      }
    }
  }
  return stats
}

/** 同一名字多种写法时，取出现最多、且更「有大小写」的那个作为展示 */
function displayForm(forms: Map<string, number>): string {
  return [...forms.entries()].sort((a, b) => {
    const ca = /[A-Z]/.test(a[0]) ? 1 : 0
    const cb = /[A-Z]/.test(b[0]) ? 1 : 0
    return b[1] - a[1] || cb - ca || a[0].localeCompare(b[0])
  })[0][0]
}

export function playerCandidates(file: FileRec, replays: Map<string, ReplayRecord>): Candidate[] {
  return [...nameStats(file, replays).values()]
    .map((e) => ({ name: displayForm(e.forms), count: e.count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
}

export interface Target {
  /** 归一化后的名字集合，用来在回放里匹配 */
  keys: string[]
  /** 展示名（多个别名时取场次最多的） */
  display: string
  /** 命中的全部写法 */
  aliases: string[]
  /** 名字是怎么定下来的：指定的 / 文件名 / 自动识别 */
  source: Dataset['matchSource']
  /** 指定了名字但一场都没匹配上 */
  unmatched: boolean
}

/**
 * 决定「看谁的数据」：
 *   1. 清单上指定的玩家名（可多个，忽略大小写/空格/非 ASCII）
 *   2. 没指定 → 用清单文件名去匹配
 *   3. 还对不上 → 自动取出现场次最多的人
 */
export function resolveTarget(file: FileRec, replays: Map<string, ReplayRecord>): Target {
  const stats = nameStats(file, replays)
  const specified = uniqueNames(file.players ?? [])
  const specifiedKeys = specified.map(normName).filter(Boolean)

  if (specifiedKeys.length) {
    const hits = specifiedKeys.filter((k) => stats.has(k))
    if (hits.length) {
      const sorted = hits.slice().sort((a, b) => (stats.get(b)!.count - stats.get(a)!.count) || a.localeCompare(b))
      return {
        keys: hits,
        display: displayForm(stats.get(sorted[0])!.forms),
        aliases: sorted.map((k) => displayForm(stats.get(k)!.forms)),
        source: 'players',
        unmatched: false
      }
    }
    return {
      keys: specifiedKeys,
      display: specified[0] ?? file.name,
      aliases: [],
      source: 'players',
      unmatched: true
    }
  }

  const fileKey = normName(file.name)
  if (fileKey && stats.has(fileKey)) {
    return {
      keys: [fileKey],
      display: displayForm(stats.get(fileKey)!.forms),
      aliases: [displayForm(stats.get(fileKey)!.forms)],
      source: 'filename',
      unmatched: false
    }
  }

  const top = [...stats.values()].sort((a, b) => b.count - a.count || a.key.localeCompare(b.key))[0]
  if (top) {
    return {
      keys: [top.key],
      display: displayForm(top.forms),
      aliases: [displayForm(top.forms)],
      source: 'auto',
      unmatched: false
    }
  }
  return { keys: [], display: '', aliases: [], source: 'none', unmatched: false }
}

/**
 * 计算整份清单：队伍按「6 只种类」去重（不计性别/等级），规则见 teamKey() ——
 * gen1~4 首发不同算两支队伍，gen5+ 只看种类集合。使用率按「出场场次」统计
 * （同一队伍重复出场逐场计入）。
 */
export function analyze(file: FileRec, replays: Map<string, ReplayRecord>, target: Target): Dataset {
  const games: Game[] = []
  const missing: string[] = []
  const wanted = new Set(target.keys)

  for (const phase of file.phases) {
    for (const id of phase.links) {
      const rec = replays.get(id)
      if (!rec) {
        missing.push(id)
        continue
      }
      const side = wanted.size
        ? Object.keys(rec.players).find((s) => wanted.has(normName(rec.players[s] ?? ''))) ?? ''
        : ''
      if (!side) {
        missing.push(id)
        continue
      }
      const oppSide = side === 'p1' ? 'p2' : 'p1'
      const mons: Mon[] = rec.pokes[side as 'p1' | 'p2'] ?? []
      if (mons.length === 0) {
        missing.push(id)
        continue
      }
      // 分级只信回放自己：新抓的带 formatid / format，老缓存从链接里兜底推断
      const tierId = rec.formatId || tierIdFromLink(rec.resolvedId || id)
      games.push({
        id,
        linkId: rec.resolvedId || id,
        phase: phase.name,
        opp: rec.players[oppSide] ?? '?',
        mons,
        team: '',
        tierId,
        tierName: rec.formatName || tierNameFromId(tierId),
        time: rec.uploadTime
      })
    }
  }

  const overall = buildBucket('', '', games)

  const byTier = new Map<string, Game[]>()
  for (const g of games) {
    const list = byTier.get(g.tierId)
    if (list) list.push(g)
    else byTier.set(g.tierId, [g])
  }
  const tiers = [...byTier.entries()]
    .map(([id, list]) => buildBucket(id, dominantTierName(list), list))
    .sort((a, b) => b.totalGames - a.totalGames || a.name.localeCompare(b.name))

  return {
    player: target.display,
    aliases: target.aliases,
    matchSource: target.source,
    overall,
    tiers,
    missing,
    builtAt: Date.now()
  }
}

/** 同一分级下不同回放的 format 写法可能有细微差别（带 suspect 后缀等），取出现最多的那个 */
function dominantTierName(games: Game[]): string {
  const counts = new Map<string, number>()
  for (const g of games) counts.set(g.tierName, (counts.get(g.tierName) ?? 0) + 1)
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0]
}

/**
 * 队伍指纹：先按 6 只种类集合判定「是不是同一支队伍」。
 * gen1~4 没有队伍预览，出场顺序就是从首发开始的真实顺序，首发是战术的一部分，
 * 所以把首发也并进 key —— 同样的 6 只、首发不同算两支队伍。
 * gen5+ 的 |poke| 行是队伍预览顺序、与首发无关，只按种类集合归并；
 * 显示时沿用第一次遇到的那份排列。gen 取不到时退化为只看种类集合。
 */
function teamKey(mons: Mon[], gen: number | null): string {
  const names = mons.map((m) => m.name)
  const species = names.slice().sort().join('|')
  return gen !== null && gen <= 4 ? `${species}#${names[0] ?? ''}` : species
}

/**
 * 把一批对局归组成一组统计，口径见 analyze() 的说明；
 * 队伍编号在组内重新从 T01 开始，所以按分级分割后每组是独立编号。
 */
function buildBucket(id: string, name: string, source: Game[]): Bucket {
  const teamMap = new Map<string, Team>()
  const tierCounts = new Map<string, Map<string, number>>()

  const games: Game[] = source.map((g) => {
    const key = teamKey(g.mons, genOfTierId(g.tierId))
    let team = teamMap.get(key)
    if (!team) {
      team = {
        id: 'T' + String(teamMap.size + 1).padStart(2, '0'),
        key,
        // 保留回放里的出场顺序：gen1~4 的第一只就是首发，按字母重排会丢掉这个信息
        mons: g.mons.slice(),
        games: [],
        tiers: []
      }
      teamMap.set(key, team)
      tierCounts.set(key, new Map())
    }
    team.games.push(g.id)
    const counts = tierCounts.get(key)!
    counts.set(g.tierName, (counts.get(g.tierName) ?? 0) + 1)
    return { ...g, team: team.id }
  })

  const teams = [...teamMap.values()]
  for (const team of teams) {
    const counts = tierCounts.get(team.key)!
    team.tiers = [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map((e) => e[0])
  }
  teams.sort((a, b) => b.games.length - a.games.length || a.id.localeCompare(b.id))

  const gameCount = new Map<string, number>()
  const teamCount = new Map<string, number>()
  for (const g of games) {
    for (const m of g.mons) gameCount.set(m.name, (gameCount.get(m.name) ?? 0) + 1)
  }
  for (const t of teams) {
    for (const m of t.mons) teamCount.set(m.name, (teamCount.get(m.name) ?? 0) + 1)
  }
  const usage: UsageRow[] = [...gameCount.entries()]
    .map(([n, g]) => ({ name: n, games: g, teams: teamCount.get(n) ?? 0 }))
    .sort((a, b) => b.games - a.games || b.teams - a.teams || a.name.localeCompare(b.name))

  return { id, name, games, teams, usage, totalGames: games.length, totalTeams: teams.length }
}

export function pct(part: number, total: number): string {
  if (!total) return '0%'
  return ((part / total) * 100).toFixed(1) + '%'
}
