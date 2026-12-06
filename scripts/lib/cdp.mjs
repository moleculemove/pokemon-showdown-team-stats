// 极简 CDP 客户端：启动 Edge headless、建会话、evaluate、截图
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

export async function launchEdge({ port = 9222, width = 1080, height = 760, dsf = 1.4, url }) {
  const candidates = [
    process.env.EDGE_PATH,
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'
  ].filter(Boolean)
  const bin = candidates.find((p) => fs.existsSync(p))
  if (!bin) throw new Error('没找到 Edge/Chrome，可用 EDGE_PATH 指定可执行文件路径')

  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'edge-shot-'))
  const args = [
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profile}`,
    '--headless=new',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-gpu',
    '--hide-scrollbars',
    '--disable-features=Translate,MediaRouter',
    `--window-size=${width},${height}`,
    'about:blank'
  ]
  const proc = spawn(bin, args, {
    stdio: 'ignore',
    detached: false
  })

  let version
  for (let i = 0; i < 60; i++) {
    try {
      version = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json()
      break
    } catch {
      await sleep(500)
    }
  }
  if (!version) throw new Error('Edge 调试端口未就绪')

  const ws = new WebSocket(version.webSocketDebuggerUrl)
  await new Promise((res, rej) => {
    ws.addEventListener('open', res, { once: true })
    ws.addEventListener('error', rej, { once: true })
  })

  let seq = 0
  const pending = new Map()
  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(typeof ev.data === 'string' ? ev.data : ev.data.toString())
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id)
      pending.delete(msg.id)
      if (msg.error) reject(new Error(`${msg.error.message} (${msg.error.code})`))
      else resolve(msg.result)
    }
  })

  const raw = (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      const id = ++seq
      pending.set(id, { resolve, reject })
      ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }))
    })

  const { targetId } = await raw('Target.createTarget', { url: 'about:blank' })
  const { sessionId } = await raw('Target.attachToTarget', { targetId, flatten: true })
  const send = (method, params = {}) => raw(method, params, sessionId)

  await send('Page.enable')
  await send('Runtime.enable')
  await send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: dsf,
    mobile: false
  })

  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true
    })
    if (r.exceptionDetails) {
      throw new Error(`evaluate 失败: ${r.exceptionDetails.exception?.description || r.exceptionDetails.text}`)
    }
    return r.result.value
  }

  const waitFor = async (exprOrFn, label, timeout = 60000) => {
    const started = Date.now()
    while (Date.now() - started < timeout) {
      const ok = typeof exprOrFn === 'function' ? await exprOrFn() : await evaluate(exprOrFn)
      if (ok) return ok
      await sleep(500)
    }
    throw new Error(`等待超时：${label}`)
  }

  const go = async (target) => {
    await send('Page.navigate', { url: target })
    await waitFor("document.readyState === 'complete'", 'load ' + target)
    await sleep(600)
  }

  const shoot = async (file, clip) => {
    const params = { format: 'png', fromSurface: true }
    if (clip) params.clip = { ...clip, scale: clip.scale ?? 1 }
    const { data } = await send('Page.captureScreenshot', params)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, Buffer.from(data, 'base64'))
    return file
  }

  const close = async () => {
    try {
      await raw('Browser.close')
    } catch {
      /* ignore */
    }
    try {
      ws.close()
    } catch {
      /* ignore */
    }
    try {
      proc.kill()
    } catch {
      /* ignore */
    }
  }

  if (url) await go(url)
  return { send, evaluate, waitFor, go, shoot, close }
}
