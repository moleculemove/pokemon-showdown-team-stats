/**
 * Build the distributable single-file app:  npm run build:single  →  app/index.html
 *
 * Three steps:
 *   1. `vite build` with relative asset paths (output goes to dist/).
 *   2. Inline every JS / CSS asset into index.html
 *      (inline module scripts still execute from file://, external ones do not).
 *   3. Inline the gen5 sprites as base64 into `window.__SPRITES__`.
 *      Images loaded through relative paths under file:// taint the canvas, so
 *      `canvas.toBlob()` throws a SecurityError; data URLs do not.
 */
import { build } from 'vite'
import vue from '@vitejs/plugin-vue'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildSpriteIndex } from './lib/sprite-index.mjs'

// 以脚本所在目录为基准推导项目根，确保从任意目录运行都写对位置。
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const outDir = path.join(root, 'dist')
const finalDir = path.join(root, 'app')
const spriteDir = path.join(root, 'public/sprites/gen5')

await build({
  root,
  configFile: false,
  base: './',
  plugins: [vue()],
  build: { outDir, emptyOutDir: true, assetsInlineLimit: 0, cssCodeSplit: false },
  logLevel: 'warn'
})

let html = fs.readFileSync(path.join(outDir, 'index.html'), 'utf8')

/* ---------- 0. strip the dev-only hint block ---------- */
// 单文件产物里没有带 src 的入口脚本，这段 DOM 永远不会显示；连同它的激活脚本一起删掉。
html = html.replace(/[ \t]*<!--\s*dev-hint:start\s*-->[\s\S]*?<!--\s*dev-hint:end\s*-->[ \t]*\r?\n?/g, '')

/* ---------- 1. inline CSS ---------- */
html = html.replace(/<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g, (_m, href) => {
  const file = path.join(outDir, href.replace(/^\.\//, ''))
  const css = fs.readFileSync(file, 'utf8').replace(/<\/style/gi, '<\\/style')
  // Replaced through a function: `$&`-style patterns inside the CSS stay literal.
  return `<style>\n${css}\n</style>`
})

/* ---------- 2. inline JS ---------- */
const scriptTags = []
html = html.replace(/<script([^>]*)src="([^"]+)"([^>]*)><\/script>/g, (m, pre, src, post) => {
  if (/^https?:/.test(src)) return m
  scriptTags.push({ pre, src, post })
  return m
})
for (const { src, pre, post } of scriptTags) {
  const file = path.join(outDir, src.replace(/^\.\//, ''))
  let js = fs.readFileSync(file, 'utf8')
  if (js.includes('</script')) js = js.replace(/<\/script/gi, '<\\/script')
  const attrs = `${pre}${post}`.replace(/\scrossorigin(="[^"]*")?/g, '').trim()
  html = html.replace(
    new RegExp(`<script[^>]*src="${src.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"[^>]*></script>`),
    () => `<script ${attrs}>\n${js}\n</script>`
  )
}
// Drop module preloads: everything is already inlined.
html = html.replace(/<link rel="modulepreload"[^>]*>/g, '')

/* ---------- 3. sprites as base64 ---------- */
// 键与 src/lib/sprite-map.json 一致（同一套归一化规则），运行时按 spriteKey(name) 直接取
const { map: spriteFiles, collisions } = buildSpriteIndex(spriteDir)
const sprites = {}
for (const [key, file] of Object.entries(spriteFiles)) {
  const b64 = fs.readFileSync(path.join(spriteDir, file)).toString('base64')
  sprites[key] = `data:image/png;base64,${b64}`
}
const spriteScript = `<script>window.__SPRITES__=${JSON.stringify(sprites)}</script>`
html = html.replace('</body>', `${spriteScript}\n</body>`)

/* ---------- 4. write ---------- */
fs.mkdirSync(finalDir, { recursive: true })
const outFile = path.join(finalDir, 'index.html')
fs.writeFileSync(outFile, html, 'utf8')

const mb = (n) => (n / 1024 / 1024).toFixed(2) + ' MB'
console.log(`✔ inlined ${Object.keys(sprites).length} sprites (${collisions} duplicate keys merged)`)
console.log(`✔ single file: ${path.relative(root, outFile)}  ${mb(fs.statSync(outFile).size)}`)
