/**
 * 生成 `src/lib/sprite-map.json`：归一化键 → 精灵文件名。
 *
 *   npm run sprites:index
 *
 * 换了图集（例如补齐新形态的图）之后跑一次，再 `npm run build:single`。
 * 构建脚本自己也会用同一份逻辑算键，所以这张表主要给开发模式（不走内联）用。
 */
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildSpriteIndex, writeSpriteIndex } from './lib/sprite-index.mjs'

// 以脚本所在目录为基准推导项目根，确保从任意目录运行都写对位置。
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dir = path.join(root, 'public/sprites/gen5')
const { map, collisions } = buildSpriteIndex(dir)
const out = writeSpriteIndex(root, map)

console.log(`✔ ${Object.keys(map).length} sprites → ${path.relative(root, out)}（${collisions} 个重名已合并）`)
