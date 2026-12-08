import { ref } from 'vue'
import * as db from '../lib/db'
import { fileIdFor, mergePhases, parseList } from '../lib/parser'
import { filePrefix } from '../lib/cache'
import { fold } from '../lib/names'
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

/** 清单的身份就是名字（玩家名或文件名）：名字相同就该是同一份清单 */
function findByName(name: string): FileRec | undefined {
  const key = fold(name)
  return files.value.find((f) => fold(f.name) === key)
}

/**
 * 把新链接并进已有同名清单，返回真正新增的条数。
 * 内容变了才落盘（updatedAt 推进 → 派生缓存自动失效），顺手作废它的移除存档。
 */
async function mergeInto(target: FileRec, phases: PhaseRec[], players?: string[]): Promise<number> {
  const added = mergePhases(target.phases, phases)
  if (!added) return 0
  if (players?.length && !target.players?.length) target.players = [...players]
  await save(target)
  await db.del('meta', HISTORY_PREFIX + target.id)
  return added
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
    // 同名清单就地合并：同一个人的清单重复上传不该变成两份
    const same = findByName(name)
    if (same) {
      const added = await mergeInto(same, phases)
      notify(added ? t('app.toastMerged', { name: same.name, n: added }) : t('app.toastAllDup'))
      last = same.id
      continue
    }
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

export interface CreateResult {
  id: string
  /** 真正新增的链接条数（重复的已跳过） */
  added: number
  /** true = 并进了已有的同名清单，false = 新开了一份 */
  merged: boolean
}

/** 用粘贴/侦察得到的链接建立清单：已有同名清单时合并进去，返回清单 id */
export async function createList(payload: { players: string[]; phases: PhaseRec[] }): Promise<CreateResult> {
  // 玩家名可选：没填时清单名退回「未命名清单」，它归一化后为空，
  // 不会误当作玩家名去匹配，统计会自动识别出场最多的人
  const name = payload.players[0] ?? t('app.unnamedList')
  // 只有填了玩家名才按名字认亲：留空的清单没有身份，合并会把两个人的数据混到一处
  const same = payload.players.length ? findByName(name) : undefined
  if (same) {
    const added = await mergeInto(same, payload.phases, payload.players)
    return { id: same.id, added, merged: true }
  }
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
  return { id: rec.id, added: linkCount(rec.phases), merged: false }
}

/** 把清单写回存储：改过内容（并入新链接 / 改玩家名）后调用，updatedAt 会推进 */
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
