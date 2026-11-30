/**
 * 精灵图索引的共享实现（构建脚本与 `npm run sprites:index` 共用）。
 *
 * 回放里的种类名是 `Mr. Mime` / `Urshifu-Rapid-Strike`，而 Showdown 的文件名是
 * `mrmime.png` / `urshifu-rapidstrike.png`，规则并不统一。这里统一用
 * 「小写 + 去重音符 + 只留字母数字」的键来索引，运行时用同一套规则算键即可命中。
 * `public/sprites/gen5/` 是 Showdown 的 gen5 图集，实际覆盖 1~9 世代全部种类。
 */
import fs from 'node:fs'
import path from 'node:path'

/** 与 src/lib/render.ts 的 spriteKey() 必须保持一致 */
export function spriteKey(name) {
  return name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '')
}

/**
 * 扫描图集目录，返回 { [键]: 文件名 }。
 * 键冲突时（如 nidoran-f.png 与 nidoranf.png）优先保留不带连字符的那个。
 */
export function buildSpriteIndex(dir) {
  const map = {}
  let collisions = 0
  for (const file of fs.readdirSync(dir).sort()) {
    if (!file.endsWith('.png')) continue
    const base = file.slice(0, -4)
    const key = spriteKey(base)
    if (!key) continue
    const prev = map[key]
    if (prev) {
      collisions++
      if (prev.includes('-') && !base.includes('-')) map[key] = file
      continue
    }
    map[key] = file
  }
  return { map, collisions }
}

export function writeSpriteIndex(root, map) {
  const out = path.join(root, 'src/lib/sprite-map.json')
  const sorted = Object.fromEntries(Object.keys(map).sort().map((k) => [k, map[k]]))
  fs.writeFileSync(out, JSON.stringify(sorted, null, 0) + '\n', 'utf8')
  return out
}
