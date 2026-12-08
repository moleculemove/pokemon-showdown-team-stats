export interface Mon {
  /** 种类名，如 Landorus-Therian */
  name: string
  /** M / F / ''（无性别） */
  gender: string
}

export interface SidePokes {
  p1: Mon[]
  p2: Mon[]
}

export interface ReplayRecord {
  id: string
  /** 实际抓取成功的 id（个别链接少了个连字符，会被自动修正） */
  resolvedId?: string
  players: Record<string, string>
  pokes: SidePokes
  /** 分级 id，来自回放的 formatid，如 gen5ou / gen9uu；老缓存可能没有 */
  formatId?: string
  /** 分级展示名，来自回放的 format，如 [Gen 5] OU */
  formatName?: string
  /** 回放上传时间（毫秒），来自回放的 uploadtime；取不到时为空 */
  uploadTime?: number
  /**
   * 抓取成功、但日志里读不到任何宝可梦（空回放 / 只有聊天行）。
   * 记下来是为了不再每次打开清单都重抓一遍；要重试就清缓存。
   */
  empty?: boolean
  /** 缓存结构版本：低于当前版本的记录会被重新抓取一次 */
  v?: number
  fetchedAt: number
}

export interface PhaseRec {
  name: string
  links: string[]
}

export interface FileRec {
  id: string
  /** 展示名：来自文件名，或手动创建时用第一个玩家名 */
  name: string
  phases: PhaseRec[]
  createdAt: number
  /** 内容更新时间（合并新链接后变化，用来让计算缓存失效） */
  updatedAt?: number
  /** 指定的玩家名（可多个，原始写法）；为空则退回用文件名匹配，再不行自动识别 */
  players?: string[]
  /** file = 上传清单；manual = 粘贴链接创建 */
  source?: 'file' | 'manual'
}

/**
 * 已移除清单的存档：清单本身从列表里拿掉了，但它抓过的回放还在缓存里，
 * 记下这些链接，才能在首页显示历史并按需清掉这些缓存。
 */
export interface HistoryRec {
  /** 原清单 id（恢复时沿用，抓取缓存可以直接命中） */
  id: string
  name: string
  phases: PhaseRec[]
  players?: string[]
  source?: FileRec['source']
  /** 建立时间（原清单的） */
  createdAt: number
  removedAt: number
  /** 移除时的链接数，省得每次展开 phases 去数 */
  count: number
}

export interface Game {
  id: string
  /** 打开回放时用这个 id（已修正过的真实链接） */
  linkId: string
  phase: string
  opp: string
  mons: Mon[]
  /** 所属队伍编号（在所在分组内编号，如 T03） */
  team: string
  /** 分级 id，如 gen5ou */
  tierId: string
  /** 分级展示名，如 [Gen 5] OU */
  tierName: string
  /** 回放上传时间（毫秒），来自回放本身；取不到时为空 */
  time?: number
}

export interface Team {
  id: string
  key: string
  mons: Mon[]
  games: string[]
  /** 这支阵容出场过的分级（展示名，按场次排序） */
  tiers: string[]
}

export interface UsageRow {
  name: string
  games: number
  teams: number
}

/**
 * 一组统计：全部分级合并（id 为空），或单个分级。
 * 队伍编号与使用率都在组内独立计算，所以按分级分割后每组各有一套 Txx 编号。
 */
export interface Bucket {
  /** 分级 id；全部合并时为空串 */
  id: string
  /** 分级展示名；全部合并时为空串 */
  name: string
  games: Game[]
  teams: Team[]
  usage: UsageRow[]
  totalGames: number
  totalTeams: number
}

export interface Dataset {
  /** 展示用的主名字（多个别名时取出现最多的那个） */
  player: string
  /** 命中的全部别名写法 */
  aliases: string[]
  /** 目标玩家是怎么定下来的 */
  matchSource: 'players' | 'filename' | 'auto' | 'none'
  /** 全部分级合并 */
  overall: Bucket
  /** 每个分级一组，按场次从多到少 */
  tiers: Bucket[]
  missing: string[]
  builtAt: number
}
