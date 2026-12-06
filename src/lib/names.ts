/**
 * 玩家名归一化：忽略大小写、空格与非 ASCII 字符（全角会先经 NFKC 折成半角）。
 * "Ｒａｉｚａ" / "Raiza" / "raiza " / "Ra iza" 都归一到同一把 key。
 */
export function normName(raw: string): string {
  return raw
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\x21-\x7e]/g, '') // 空格（0x20）与非 ASCII 一并去掉
}

/**
 * 界面去重的比较 key：ASCII 名字按 normName 归一（与统计口径一致）；
 * 纯中日韩名字 normName 会变成空串，此时退回小写比较，避免把不同中文名当成同一个。
 */
export const fold = (s: string): string => normName(s) || s.trim().toLowerCase()

export function uniqueNames(list: string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const n of list) {
    const key = normName(n)
    if (!key || seen.has(key)) continue
    seen.add(key)
    out.push(n)
  }
  return out
}
