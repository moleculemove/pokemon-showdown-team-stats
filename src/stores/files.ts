import { ref } from 'vue'
import * as db from '../lib/db'
import { fileIdFor, parseList } from '../lib/parser'
import { filePrefix } from '../lib/cache'
import { t } from '../i18n'
import { notify } from './ui'
import type { FileRec, HistoryRec, PhaseRec } from '../lib/types'

/**
 * 清单（用户上传或粘贴出来的回放列表）与它的历史存档。
 * 只碰存储，不碰抓取和统计：想打开一份清单得走 session.selectFile()。
 */
export const files = ref<FileRec[]>([])
export const history = ref<HistoryRec[]>([])

/** 已移除清单存在 meta 分区里，key 前缀区分于其它元数据 */
const HISTORY_PREFIX = 'history::'

/** 一份清单里的回放链接总数（模板、历史存档、按钮文案都要用） */
export function linkCount(phases: PhaseRec[]): number {
  return phases.reduce((n, phase) => n + phase.links.length, 0)
}

/** Vue 的响应式代理无法结构化克隆，写库前先取一份纯数据快照 */
export function snapshot<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

/** 已移除清单的存档：链接要留着，首页才能显示历史并清掉对应缓存 */
function historySnapshot(file: FileRec): HistoryRec {
  return {
    id: file.id,
    name: file.name,
    phases: snapshot(file.phases),
    players: file.players ? [...file.players] : undefined,
    source: file.source,
    createdAt: file.createdAt,
    removedAt: Date.now(),
    count: linkCount(file.phases)
  }
}

export async function loadHistory() {
  const all = await db.entries<HistoryRec>('meta')
  history.value = all
    .filter(([key]) => String(key).startsWith(HISTORY_PREFIX))
    .map(([, rec]) => rec)
    .sort((a, b) => b.removedAt - a.removedAt)
}

export async function loadFiles() {
  files.value = (await db.getAll<FileRec>('files')).sort((a, b) => a.createdAt - b.createdAt)
  await loadHistory()
}

/** 导入一批拖入/选择的文本文件，返回最后一个清单 id（一个都没导入成功时返回空串） */
export async function importFiles(list: FileList | File[]): Promise<string> {
  const arr = [...list].filter((f) => /\.(txt|text|csv)$/i.test(f.name) || f.type.startsWith('text'))
  if (!arr.length) {
    notify(t('app.toastPickTxt'))
    return ''
  }
  let last = ''
  for (const f of arr) {
    const text = await f.text()
    const phases = parseList(text)
    if (!phases.length) {
      notify(t('app.toastNoLinks', { name: f.name }))
      continue
    }
    const name = f.name.replace(/\.(txt|csv)$/i, '')
    const rec: FileRec = {
      id: fileIdFor(name, phases),
      name,
      phases,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      source: 'file'
    }
    await db.put('files', rec)
    await db.del('meta', HISTORY_PREFIX + rec.id)
    last = rec.id
  }
  await loadFiles()
  return last
}

/** 用粘贴/侦察得到的链接新建清单，返回新清单 id */
export async function createList(payload: { players: string[]; phases: PhaseRec[] }): Promise<string> {
  // 玩家名可选：没填时清单名退回「未命名清单」，它归一化后为空，
  // 不会误当作玩家名去匹配，统计会自动识别出场最多的人
  const name = payload.players[0] ?? t('app.unnamedList')
  const now = Date.now()
  const rec: FileRec = {
    id: fileIdFor(name, payload.phases),
    name,
    phases: payload.phases,
    createdAt: now,
    updatedAt: now,
    players: payload.players.length ? [...payload.players] : undefined,
    source: 'manual'
  }
  await db.put('files', snapshot(rec))
  await db.del('meta', HISTORY_PREFIX + rec.id)
  await loadFiles()
  return rec.id
}

/** 把清单写回存储：改过内容（追加链接 / 改玩家名）后调用，updatedAt 会推进 */
export async function save(file: FileRec) {
  file.updatedAt = Date.now()
  await db.put('files', snapshot(file))
}

/** 从列表移除清单：留一份历史存档，回放缓存保留，方便以后恢复 */
export async function remove(id: string) {
  const file = files.value.find((f) => f.id === id)
  if (file) await db.put('meta', historySnapshot(file), HISTORY_PREFIX + file.id)
  await db.del('files', id)
  await loadFiles()
}

/** 从历史里把清单放回来：id 不变，已抓过的回放直接命中缓存 */
export async function restore(h: HistoryRec) {
  const rec: FileRec = {
    id: h.id,
    name: h.name,
    phases: snapshot(h.phases),
    createdAt: h.createdAt,
    updatedAt: Date.now(),
    players: h.players ? [...h.players] : undefined,
    source: h.source
  }
  await db.put('files', rec)
  await db.del('meta', HISTORY_PREFIX + h.id)
  await loadFiles()
}

/**
 * 只清这份历史清单独有的回放：别的清单还在用的链接保留，
 * 同时回收它自己的派生统计缓存。
 */
export async function clearHistoryCache(h: HistoryRec) {
  const live = new Set(files.value.flatMap((f) => f.phases.flatMap((p) => p.links)))
  for (const id of h.phases.flatMap((p) => p.links)) {
    if (!live.has(id)) await db.del('replays', id)
  }
  await db.delByPrefix('computed', filePrefix(h.id))
  await db.del('meta', HISTORY_PREFIX + h.id)
  await loadHistory()
}

/** 首页的「全部清除」：回放、派生统计、历史记录一起删掉（保存的清单本身不动） */
export async function clearAllCaches() {
  await db.clear('replays')
  await db.clear('computed')
  await db.delByPrefix('meta', HISTORY_PREFIX)
  history.value = []
}
