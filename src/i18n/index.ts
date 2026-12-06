import { computed, ref } from 'vue'
import { zh, type MessageKey } from './zh'
import { en } from './en'

/**
 * 语言注册表 —— 想加一门语言，只需要：
 *   1. 复制 en.ts 建个新文件，把值翻成目标语言；
 *   2. 在下面 LOCALES 里加一行（code 用小写的基础语言标签，如 'ja'）。
 * 键集合由 zh.ts 推导，漏翻会编译报错。
 */
export interface LocaleMeta {
  /** 基础语言标签（BCP 47 的 language 部分），如 zh / en / ja */
  code: string
  /** 切换器里显示的名字，用该语言自己的写法 */
  label: string
  dict: Record<MessageKey, string>
}

export const LOCALES: readonly LocaleMeta[] = [
  { code: 'zh', label: '中文', dict: zh },
  { code: 'en', label: 'English', dict: en }
]

/** 浏览器语言不在支持列表里时的回退语言 */
export const FALLBACK_LOCALE = 'en'

const STORAGE_KEY = 'showdown-team-stats:locale'

function isSupported(code: string): boolean {
  return LOCALES.some((l) => l.code === code)
}

/**
 * 按浏览器语言挑一个支持的语言：逐个看 navigator.languages（按用户偏好排序），
 * 取标签的基础部分匹配；一个都不支持就回退到英文。
 */
function detectLocale(): string {
  const tags: string[] = Array.isArray(navigator.languages) && navigator.languages.length
    ? [...navigator.languages]
    : [navigator.language || '']
  for (const tag of tags) {
    const base = tag.toLowerCase().split(/[-_]/)[0]
    if (isSupported(base)) return base
  }
  return FALLBACK_LOCALE
}

function initialLocale(): string {
  // 用户手动选过 → 尊重选择（关掉页面下次还是这门语言）
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved && isSupported(saved)) return saved
  } catch {
    /* 隐私模式下 localStorage 可能不可用，忽略 */
  }
  return detectLocale()
}

export const locale = ref<string>(initialLocale())

/** 当前语言是否为浏览器自动选择的（用于在切换器里提示） */
export const localeAuto = ref(!readSaved())

function readSaved(): boolean {
  try {
    return !!localStorage.getItem(STORAGE_KEY)
  } catch {
    return false
  }
}

export function setLocale(code: string) {
  if (!isSupported(code)) return
  locale.value = code
  localeAuto.value = false
  try {
    localStorage.setItem(STORAGE_KEY, code)
  } catch {
    /* ignore */
  }
  applyDocument()
}

/** 恢复成「跟随浏览器语言」 */
export function followBrowserLocale() {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    /* ignore */
  }
  locale.value = detectLocale()
  localeAuto.value = true
  applyDocument()
}

const dictOf = (code: string): Record<MessageKey, string> =>
  (LOCALES.find((l) => l.code === code) ?? LOCALES.find((l) => l.code === FALLBACK_LOCALE) ?? LOCALES[0]).dict

/**
 * 取文案。
 * - 插值：`{name}` 用 params.name 替换
 * - 复数：值里用 `|` 分隔「单数|复数」，按 params.n（或 params.count）选形；没写 `|` 就原样返回
 */
export function t(key: MessageKey, params?: Record<string, string | number>): string {
  const dict = dictOf(locale.value)
  let raw = dict[key] ?? zh[key] ?? key
  if (raw.includes('|')) {
    const forms = raw.split('|')
    const n = Number(params?.n ?? params?.count ?? 0)
    raw = n === 1 ? forms[0] : forms[forms.length - 1]
  }
  if (!params) return raw
  return raw.replace(/\{(\w+)\}/g, (whole, name: string) => (params[name] === undefined ? whole : String(params[name])))
}

/** 阶段名展示：解析时没有阶段标题的行组存的是空名（保证 fileId 与界面语言无关），到这里再补文案 */
export function phaseLabel(name: string): string {
  return name || t('common.ungrouped')
}

/** 当前语言的 html lang 值与标题 */
export function applyDocument() {
  if (typeof document === 'undefined') return
  document.documentElement.lang = locale.value === 'zh' ? 'zh-CN' : locale.value
  document.title = t('doc.title')
}

/** 供模板直接用的语言列表 */
export const languages = computed(() => LOCALES.map((l) => ({ code: l.code, label: l.label })))

applyDocument()
