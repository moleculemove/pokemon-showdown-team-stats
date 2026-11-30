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
  /** 内容更新时间（追加链接后变化，用来让计算缓存失效） */
  updatedAt?: number
  /** 指定的玩家名（可多个，原始写法）；为空则退回用文件名匹配，再不行自动识别 */
  players?: string[]
  /** file = 上传清单；manual = 粘贴链接创建 */
  source?: 'file' | 'manual'
}

export interface Game {
  id: string
  /** 打开回放时用这个 id（已修正过的真实链接） */
  linkId: string
  phase: string
  opp: string
  mons: Mon[]
  team: string
}

export interface Team {
  id: string
  key: string
  mons: Mon[]
  games: string[]
}

export interface UsageRow {
  name: string
  games: number
  teams: number
}

export interface Dataset {
  /** 展示用的主名字（多个别名时取出现最多的那个） */
  player: string
  /** 命中的全部别名写法 */
  aliases: string[]
  /** 目标玩家是怎么定下来的 */
  matchSource: 'players' | 'filename' | 'auto' | 'none'
  games: Game[]
  teams: Team[]
  usage: UsageRow[]
  totalGames: number
  totalTeams: number
  missing: string[]
  builtAt: number
}

export interface ImageArtifact {
  key: string
  name: string
  blob: Blob
  createdAt: number
}
