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

/** 把「多个玩家名」的输入拆开：换行、逗号、分号、顿号都算分隔符（不拆空格，名字里可能有空格） */
export function splitNames(text: string): string[] {
  return text
    .split(/[\n\r,，;；、]+/)
    .map((s) => s.trim())
    .filter(Boolean)
}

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
