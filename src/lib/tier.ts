/**
 * 分级（tier）信息：一律取自回放本身。
 *   - 新抓的回放直接带 formatid / format（"gen5ou" / "[Gen 5] OU"）；
 *   - 老缓存只有链接，就从 id 里把格式段抠出来（smogtours-gen5ou-995198 → gen5ou），
 *     展示名再用 gen5ou → "Gen 5 OU" 兜底。
 */

/** 从回放 id 推出分级 id */
export function tierIdFromLink(id: string): string {
  const m = /^(?:smogtours-)?(.+?)-\d+(?:-|$)/.exec(id)
  return m ? m[1] : id
}

/** 世代号：gen5ou → 5；没有 gen 前缀的写法（自定义格式等）返回 null */
export function genOfTierId(id: string): number | null {
  const m = /^gen(\d+)/.exec(id)
  return m ? Number(m[1]) : null
}

/** gen5ou → "Gen 5 OU"（仅在没有 format 字段时作为兜底） */
export function tierNameFromId(id: string): string {
  const m = /^gen(\d+)([a-z].*)$/.exec(id)
  if (!m) return id.toUpperCase()
  return `Gen ${m[1]} ${m[2].toUpperCase()}`
}
