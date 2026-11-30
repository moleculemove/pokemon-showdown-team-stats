import type { Dataset, FileRec, Game, Mon, ReplayRecord, Team, UsageRow } from './types'
import { normName, uniqueNames } from './names'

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
 * 计算整份清单：队伍按「6 只种类」去重（不计性别/等级），
 * 使用率按「出场场次」统计（同一队伍重复出场逐场计入）。
 */
export function analyze(file: FileRec, replays: Map<string, ReplayRecord>, target: Target): Dataset {
  const games: Game[] = []
  const missing: string[] = []
  const teamMap = new Map<string, Team>()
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
      const key = mons
        .map((m) => m.name)
        .slice()
        .sort()
        .join('|')

      let team = teamMap.get(key)
      if (!team) {
        team = {
          id: 'T' + String(teamMap.size + 1).padStart(2, '0'),
          key,
          mons: mons.slice().sort((a, b) => a.name.localeCompare(b.name)),
          games: []
        }
        teamMap.set(key, team)
      }
      team.games.push(id)
      games.push({
        id,
        linkId: rec.resolvedId || id,
        phase: phase.name,
        opp: rec.players[oppSide] ?? '?',
        mons,
        team: team.id
      })
    }
  }

  const teams = [...teamMap.values()].sort((a, b) => b.games.length - a.games.length || a.id.localeCompare(b.id))

  const gameCount = new Map<string, number>()
  const teamCount = new Map<string, number>()
  for (const g of games) {
    for (const m of g.mons) gameCount.set(m.name, (gameCount.get(m.name) ?? 0) + 1)
  }
  for (const t of teams) {
    for (const m of t.mons) teamCount.set(m.name, (teamCount.get(m.name) ?? 0) + 1)
  }
  const usage: UsageRow[] = [...gameCount.entries()]
    .map(([name, g]) => ({ name, games: g, teams: teamCount.get(name) ?? 0 }))
    .sort((a, b) => b.games - a.games || b.teams - a.teams || a.name.localeCompare(b.name))

  return {
    player: target.display,
    aliases: target.aliases,
    matchSource: target.source,
    games,
    teams,
    usage,
    totalGames: games.length,
    totalTeams: teams.length,
    missing,
    builtAt: Date.now()
  }
}

export function pct(part: number, total: number): string {
  if (!total) return '0%'
  return ((part / total) * 100).toFixed(1) + '%'
}

export function phaseStats(ds: Dataset, file: FileRec): { name: string; count: number }[] {
  return file.phases.map((p) => ({
    name: p.name,
    count: ds.games.filter((g) => g.phase === p.name).length
  }))
}
