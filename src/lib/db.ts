/**
 * 极简存储封装：优先 IndexedDB，不可用时（少数浏览器在 file:// 下禁用）退化为内存缓存。
 * 五个分区：files / replays / computed / images / meta
 */
const DB_NAME = 'showdown-team-stats'
const DB_VERSION = 1

export type StoreName = 'files' | 'replays' | 'computed' | 'images' | 'meta'

/** 各分区内置主键；computed / meta 用外部传入的 key */
const KEY_PATH: Record<StoreName, string | null> = {
  files: 'id',
  replays: 'id',
  images: 'key',
  computed: null,
  meta: null
}

let dbPromise: Promise<IDBDatabase | null> | null = null

function openDB(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise
  dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    let req: IDBOpenDBRequest
    try {
      req = indexedDB.open(DB_NAME, DB_VERSION)
    } catch {
      resolve(null)
      return
    }
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains('files')) db.createObjectStore('files', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('replays')) db.createObjectStore('replays', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('computed')) db.createObjectStore('computed')
      if (!db.objectStoreNames.contains('images')) db.createObjectStore('images', { keyPath: 'key' })
      if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta')
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => resolve(null)
    req.onblocked = () => resolve(null)
  }).then((db) => {
    // 打开失败（被占用 / file:// 下禁用）不缓存结果，允许后续调用重试；成功则继续复用
    if (!db) dbPromise = null
    return db
  })
  return dbPromise
}

/* ---------------- 内存兜底 ---------------- */
const memory = new Map<StoreName, Map<IDBValidKey, unknown>>()
const mem = (store: StoreName) => {
  let m = memory.get(store)
  if (!m) memory.set(store, (m = new Map()))
  return m
}
function keyOf<T>(store: StoreName, value: T, key?: IDBValidKey): IDBValidKey {
  if (key !== undefined) return key
  const field = KEY_PATH[store]
  if (!field) throw new Error(`${store} 分区必须显式传入 key`)
  if (!value || typeof value !== 'object') throw new Error(`${store} 记录不是对象，缺少主键 ${field}`)
  const k = (value as Record<string, unknown>)[field]
  // 主键缺失时直接抛错，避免内存模式把值塞进 undefined 键后静默丢失
  if (typeof k !== 'string' && typeof k !== 'number') throw new Error(`${store} 记录缺少有效主键 ${field}`)
  return k
}

function tx(db: IDBDatabase, store: StoreName, mode: IDBTransactionMode) {
  return db.transaction(store, mode).objectStore(store)
}

export async function getAll<T>(store: StoreName): Promise<T[]> {
  const db = await openDB()
  if (!db) {
    return [...mem(store).values()] as T[]
  }
  return new Promise((resolve, reject) => {
    const req = tx(db, store, 'readonly').getAll()
    req.onsuccess = () => resolve(req.result as T[])
    req.onerror = () => reject(req.error)
  })
}

export async function get<T>(store: StoreName, key: IDBValidKey): Promise<T | undefined> {
  const db = await openDB()
  if (!db) {
    return mem(store).get(key) as T | undefined
  }
  return new Promise((resolve, reject) => {
    const req = tx(db, store, 'readonly').get(key)
    req.onsuccess = () => resolve(req.result as T | undefined)
    req.onerror = () => reject(req.error)
  })
}

export async function put<T>(store: StoreName, value: T, key?: IDBValidKey): Promise<void> {
  const db = await openDB()
  if (!db) {
    mem(store).set(keyOf(store, value, key), value)
    return
  }
  return new Promise((resolve, reject) => {
    const os = tx(db, store, 'readwrite')
    const req = key === undefined ? os.put(value) : os.put(value, key)
    req.onsuccess = () => resolve()
    req.onerror = () => reject(req.error)
  })
}

export async function del(store: StoreName, key: IDBValidKey): Promise<void> {
  const db = await openDB()
  if (!db) {
    mem(store).delete(key)
    return
  }
  return new Promise((resolve, reject) => {
    const req = tx(db, store, 'readwrite').delete(key)
    req.onsuccess = () => resolve()
    req.onerror = () => reject(req.error)
  })
}

export async function clear(store: StoreName): Promise<void> {
  const db = await openDB()
  if (!db) {
    mem(store).clear()
    return
  }
  return new Promise((resolve, reject) => {
    const req = tx(db, store, 'readwrite').clear()
    req.onsuccess = () => resolve()
    req.onerror = () => reject(req.error)
  })
}

/** 取某分区的全部 [key, value]：meta / computed 的 key 是外部传入的，需要连 key 一起读 */
export async function entries<T>(store: StoreName): Promise<[IDBValidKey, T][]> {
  const db = await openDB()
  if (!db) {
    return [...mem(store).entries()] as [IDBValidKey, T][]
  }
  return new Promise((resolve, reject) => {
    const req = tx(db, store, 'readonly').openCursor()
    const out: [IDBValidKey, T][] = []
    req.onsuccess = () => {
      const cur = req.result
      if (!cur) return resolve(out)
      out.push([cur.key, cur.value as T])
      cur.continue()
    }
    req.onerror = () => reject(req.error)
  })
}

/** 按 key 前缀删除（computed 的 key 形如 ds3::<清单 id>::…） */
export async function delByPrefix(store: StoreName, prefix: string): Promise<number> {
  const db = await openDB()
  if (!db) {
    let n = 0
    for (const k of [...mem(store).keys()]) {
      if (String(k).startsWith(prefix)) {
        mem(store).delete(k)
        n++
      }
    }
    return n
  }
  return new Promise((resolve, reject) => {
    const os = tx(db, store, 'readwrite')
    const req = os.openCursor()
    let n = 0
    req.onsuccess = () => {
      const cur = req.result
      if (!cur) return resolve(n)
      if (String(cur.key).startsWith(prefix)) {
        cur.delete()
        n++
      }
      cur.continue()
    }
    req.onerror = () => reject(req.error)
  })
}

export async function count(store: StoreName): Promise<number> {
  const db = await openDB()
  if (!db) {
    return mem(store).size
  }
  return new Promise((resolve, reject) => {
    const req = tx(db, store, 'readonly').count()
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

/** 清除「计算缓存」：回放原文解析结果 + 派生统计（保留上传的文件清单） */
export async function clearComputation(): Promise<void> {
  await clear('replays')
  await clear('computed')
}

/** 清除「下载产物」：浏览器里留存的 PNG 图片 */
export async function clearImages(): Promise<void> {
  await clear('images')
}

/** 只保留最近 keep 张导出图，返回删掉的条数（PNG 无限堆积会触发 QuotaExceededError） */
export async function pruneImages(keep = 50): Promise<number> {
  const rows = await entries<{ createdAt: number }>('images')
  if (rows.length <= keep) return 0
  const sorted = rows.slice().sort((a, b) => (b[1].createdAt ?? 0) - (a[1].createdAt ?? 0))
  const extra = sorted.slice(keep)
  for (const [key] of extra) await del('images', key)
  return extra.length
}
