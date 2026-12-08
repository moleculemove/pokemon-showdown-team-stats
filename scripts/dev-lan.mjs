#!/usr/bin/env node
/**
 * 手机 / 局域网调试入口：npm run dev:lan  → http://<本机 IP>:5173
 *
 * 起因：WorkBuddy 自带的 node.exe 有一条入站「阻止」防火墙规则（对公用网络生效），
 * 而 PATH 里排在前面的正是它，`npm run dev` 起的服务手机一连就被按下。
 * 这里挑一个不在 .workbuddy 目录下的 node 来跑 vite，端口与放行规则对齐。
 */
import { execFileSync, spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const VITE = path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js')
const HOST = '0.0.0.0'
const PORT = process.env.PORT || '5173'

/** WorkBuddy 内置的 node 被防火墙按程序路径拦掉了 */
const blocked = (exe) => exe.toLowerCase().includes(`${path.sep}.workbuddy${path.sep}`)

function nodeCandidates() {
  const list = [process.execPath]
  try {
    const out = execFileSync('where', ['node'], { encoding: 'utf8' })
    for (const line of out.split(/\r?\n/)) if (line.trim()) list.push(line.trim())
  } catch {
    /* where 不可用就只看当前解释器 */
  }
  return [...new Set(list)]
}

const exe = nodeCandidates().find((p) => fs.existsSync(p) && !blocked(p))
if (!exe) {
  console.error('没找到可用的 node：当前解释器在 .workbuddy 目录下，它有一条入站阻止规则，')
  console.error('手机连不上。装一个系统 node，或把本机网络位置改成「专用」后再试。')
  process.exit(1)
}

console.log(`node  ${exe}`)
console.log(`vite  ${HOST}:${PORT}`)

const child = spawn(
  exe,
  [VITE, '--host', HOST, '--port', PORT, '--strictPort', ...process.argv.slice(2)],
  { cwd: ROOT, stdio: 'inherit' }
)
child.on('exit', (code, signal) => process.exit(code ?? (signal ? 1 : 0)))
