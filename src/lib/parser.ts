import type { PhaseRec } from './types'

const URL_RE = /https?:\/\/[^\s"'<>]+/g

/** 从粘贴/上传的清单文本里解析「赛事阶段 → 回放链接」 */
export function parseList(text: string): PhaseRec[] {
  const phases: PhaseRec[] = []
  let current: PhaseRec | null = null
  const seen = new Set<string>()

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line) continue
    const urls = line.match(URL_RE) ?? []
    if (urls.length === 0) {
      // 纯文本行 → 新的阶段标题
      current = { name: line.replace(/^#+\s*/, ''), links: [] }
      phases.push(current)
      continue
    }
    if (!current) {
      // 空名 = 没有阶段标题的行组。名字留空而不是写死文案，是因为 fileIdFor 会对阶段名做 hash：
      // 写死的话同一个文件在中文/英文界面下会算出两个 id，重复上传就变成两份清单。
      // 展示时由 i18n 的 phaseLabel() 补上「未分组」。
      current = { name: '', links: [] }
      phases.push(current)
    }
    for (const u of urls) {
      const id = replayId(u)
      // 去重按 canonId 而不是原始 id：同一条回放的两种写法（缺连字符 / 规范）
      // 若都留在清单里，抓取后都指向同一场对局，会被重复统计
      const key = canonId(id)
      if (!key || seen.has(key)) continue
      seen.add(key)
      current.links.push(id)
    }
  }
  return phases.filter((p) => p.links.length > 0)
}

/** https://replay.pokemonshowdown.com/smogtours-gen5ou-995198?p2 → smogtours-gen5ou-995198 */
export function replayId(url: string): string {
  const clean = url.split('?')[0].split('#')[0]
    // 从 Markdown 链接或聊天里粘来的地址常带尾随标点（`[x](…-123)`、`…-123,`）
    .replace(/[)\]}>.,;:!?'"」』]+$/, '')
    .replace(/\/+$/, '')
  return clean.slice(clean.lastIndexOf('/') + 1)
}

/** 去重用的规范 key：个别链接少了个连字符（smogtours-gen5ou987231），补上后视为同一条 */
export function canonId(id: string): string {
  const m = /^(smogtours-gen5ou)(\d+)$/.exec(id)
  return m ? `${m[1]}-${m[2]}` : id
}

export function linkKeys(phases: PhaseRec[]): Set<string> {
  const set = new Set<string>()
  for (const p of phases) for (const id of p.links) set.add(canonId(id))
  return set
}

/** 把新链接并进已有阶段：已存在的跳过，同名阶段就地累加，返回真正新增的条数 */
export function mergePhases(target: PhaseRec[], incoming: PhaseRec[]): number {
  const seen = linkKeys(target)
  let added = 0
  for (const phase of incoming) {
    const fresh = phase.links.filter((id) => {
      const key = canonId(id)
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
    if (!fresh.length) continue
    added += fresh.length
    const existing = target.find((p) => p.name === phase.name)
    if (existing) existing.links.push(...fresh)
    else target.push({ name: phase.name, links: fresh })
  }
  return added
}

export const REPLAY_HOST = 'https://replay.pokemonshowdown.com'

export function replayUrl(id: string): string {
  return `${REPLAY_HOST}/${id}`
}

/** 生成一个稳定 id（同名文件重复上传会合并到同一份缓存） */
export function fileIdFor(name: string, phases: PhaseRec[]): string {
  const payload = name + '|' + phases.map((p) => p.name + ':' + p.links.join(',')).join('|')
  let h = 5381
  for (let i = 0; i < payload.length; i++) h = ((h << 5) + h + payload.charCodeAt(i)) | 0
  return 'f' + Math.abs(h).toString(36) + '_' + phases.reduce((n, p) => n + p.links.length, 0)
}
