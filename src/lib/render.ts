import type { Bucket, Game, Team } from './types'
import { pct } from './analyze'
import { replayUrl } from './parser'
import { phaseColor } from './palette'
import { dayLabel } from './time'
import spriteMap from './sprite-map.json'
import { t } from '../i18n'

/* ---------------- 常量（与页面 CSS 保持一致的视觉比例） ---------------- */
const SPRITE = 96
const GAP = 8
const PAD = 22
const CARD_W = PAD * 2 + SPRITE * 6 + GAP * 5
const COL_GAP = 22
const MARGIN = 40
const COLS = 2
const W = CARD_W * COLS + COL_GAP + MARGIN * 2
const GAME_CARD_H = 178
const TEAM_CARD_H = 200
const ROW_GAP = 16
const HEADER_H = 122

const INK = '#202630'
const SUB = '#7c8696'
const MUTED = '#929caa'
const ACCENT = '#3a5ca8'
const LINE = '#e2e6ec'
const BG = '#f6f7f9'
const CARD = '#ffffff'
const PHASE_COLORS = ['#3a5ca8', '#c4762c', '#2e8a6c', '#964e94', '#aa8420', '#3c82a0']

const FONT = '"Microsoft YaHei", "PingFang SC", "Hiragino Sans GB", "Noto Sans CJK SC", sans-serif'
const font = (size: number, weight: 400 | 500 | 700 = 400) => `${weight} ${size}px ${FONT}`

/* ---------------- 精灵图 ---------------- */
const spriteCache = new Map<string, HTMLImageElement | null>()

/**
 * 种类名 → 精灵图查找键：忽略大小写、重音符与连接符。
 *   Mr. Mime → mrmime，Urshifu-Rapid-Strike → urshifurapidstrike，Flabébé → flabebe
 * 和 `scripts/gen-sprite-index.mjs` 生成 sprite-map.json 时用的是同一套规则。
 */
export function spriteKey(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '')
}

const SPRITE_FILES: Record<string, string> = spriteMap

/** 图集里也没有的种类（多为未实装的形态）给一个浅灰占位，别让卡片开天窗 */
const PLACEHOLDER =
  'data:image/svg+xml;charset=utf-8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"><rect x="18" y="18" width="60" height="60" rx="12" fill="#eceff4"/>' +
      '<text x="48" y="59" font-family="sans-serif" font-size="26" fill="#b7c0cd" text-anchor="middle">?</text></svg>'
  )

/**
 * 单文件版（直接双击 index.html 打开）里，精灵图以 base64 内嵌在 window.__SPRITES__ 中：
 * 相对路径的图片在 file:// 下会把 canvas 标记为跨源，导致无法导出 PNG。
 */
const INLINE_SPRITES: Record<string, string> | undefined = (window as unknown as {
  __SPRITES__?: Record<string, string>
}).__SPRITES__

export function spriteUrl(name: string): string {
  const key = spriteKey(name)
  const inline = INLINE_SPRITES?.[key]
  if (inline) return inline
  const file = SPRITE_FILES[key]
  if (file) return `${import.meta.env.BASE_URL}sprites/gen5/${file}`
  return PLACEHOLDER
}

export async function loadSprite(name: string): Promise<HTMLImageElement | null> {
  const key = spriteKey(name)
  if (spriteCache.has(key)) return spriteCache.get(key)!
  const img = new Image()
  img.decoding = 'sync'
  const ok = await new Promise<boolean>((resolve) => {
    img.onload = () => resolve(true)
    img.onerror = () => resolve(false)
    img.src = spriteUrl(name)
  })
  const value = ok ? img : null
  spriteCache.set(key, value)
  return value
}

/* ---------------- 画布工具 ---------------- */
function makeCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = BG
  ctx.fillRect(0, 0, width, height)
  ctx.textBaseline = 'top'
  return { canvas, ctx }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}

function cardBg(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  ctx.save()
  ctx.shadowColor = 'rgba(20,30,50,0.08)'
  ctx.shadowBlur = 10
  ctx.shadowOffsetY = 4
  ctx.fillStyle = CARD
  roundRect(ctx, x, y, w, h, 14)
  ctx.fill()
  ctx.restore()
  ctx.strokeStyle = LINE
  ctx.lineWidth = 1
  roundRect(ctx, x, y, w, h, 14)
  ctx.stroke()
}


/** 按最大宽度挑一个能放下的字号（返回选中的 size，并把 ctx.font 留着供调用方复用） */
function fitSize(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxW: number,
  start: number,
  min: number,
  weight: 400 | 500 | 700 = 400
): number {
  let size = start
  ctx.font = font(size, weight)
  while (size > min && ctx.measureText(text).width > maxW) {
    size -= 1
    ctx.font = font(size, weight)
  }
  return size
}

function drawHeader(ctx: CanvasRenderingContext2D, player: string, title: string, sub: string) {
  ctx.fillStyle = ACCENT
  ctx.font = font(34, 700)
  ctx.fillText(player.toUpperCase(), MARGIN, 32)
  const tw = ctx.measureText(player.toUpperCase()).width
  const titleX = MARGIN + tw + 14
  ctx.fillStyle = INK
  // 英文标题更长，按剩余宽度缩字号，避免出画布
  const titleSize = fitSize(ctx, title, W - MARGIN - titleX, 19, 13, 500)
  ctx.font = font(titleSize, 500)
  ctx.fillText(title, titleX, 44)
  ctx.fillStyle = SUB
  // 副标题同样按宽度自适应（英文比中文长不少）
  ctx.font = font(fitSize(ctx, sub, W - MARGIN * 2, 12, 9))
  ctx.fillText(sub, MARGIN, 82)
  ctx.strokeStyle = LINE
  ctx.beginPath()
  ctx.moveTo(MARGIN, 108)
  ctx.lineTo(W - MARGIN, 108)
  ctx.stroke()
}

function drawMon(ctx: CanvasRenderingContext2D, img: HTMLImageElement | null, x: number, y: number, name: string, gender: string) {
  if (img) ctx.drawImage(img, x, y, SPRITE, SPRITE)
  const label = name.replace(/-/g, ' ')
  ctx.font = font(9)
  ctx.fillStyle = '#606a7a'
  ctx.fillText(label, x, y + SPRITE + 4)
  if (gender) {
    const w = ctx.measureText(label).width
    ctx.font = font(8)
    ctx.fillStyle = gender === 'M' ? '#6080c4' : '#cc688a'
    ctx.fillText(gender === 'M' ? '♂' : '♀', x + w + 3, y + SPRITE + 4)
  }
}

/** 长回放 id 截短（各世代 id 长度差别很大，按长度判断而不是写死格式） */
export function shortId(id: string): string {
  return id.length > 24 ? id.slice(0, 22) + '…' : id
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxW: number, start = 10, min = 7) {
  let size = start
  while (size > min && ctx.measureText(text).width > maxW) {
    size -= 1
    ctx.font = font(size)
  }
  return size
}

async function preload(mons: string[][]) {
  const names = new Set<string>()
  for (const list of mons) for (const n of list) names.add(n)
  await Promise.all([...names].map((n) => loadSprite(n)))
}

/** 选了某个分级时，把分级名接在标题后面 */
function withTier(title: string, bucket: Bucket): string {
  return bucket.name ? `${title} · ${bucket.name}` : title
}

/* ---------------- 三个视图 ---------------- */
export async function renderGamesPage(
  player: string,
  bucket: Bucket,
  pageGames: Game[],
  startIndex: number,
  pageLabel: string,
  phaseOrder: string[]
): Promise<Blob> {
  const rows = Math.ceil(pageGames.length / COLS)
  const H = HEADER_H + rows * (GAME_CARD_H + ROW_GAP) + MARGIN
  const { canvas, ctx } = makeCanvas(W, H)
  drawHeader(
    ctx,
    player,
    withTier(t('render.gamesTitle', { page: pageLabel, n: bucket.totalGames }), bucket),
    t('render.gamesSub')
  )

  await preload(pageGames.map((g) => g.mons.map((m) => m.name)))

  for (let i = 0; i < pageGames.length; i++) {
    const g = pageGames[i]
    const col = i % COLS
    const row = Math.floor(i / COLS)
    const x = MARGIN + col * (CARD_W + COL_GAP)
    const y = HEADER_H + row * (GAME_CARD_H + ROW_GAP)
    cardBg(ctx, x, y, CARD_W, GAME_CARD_H)

    const pc = phaseColor(g.phase, phaseOrder)
    ctx.fillStyle = pc
    roundRect(ctx, x, y, 4, GAME_CARD_H, 2)
    ctx.fill()

    const idx = '#' + String(startIndex + i + 1).padStart(2, '0')
    ctx.font = font(12, 700)
    ctx.fillStyle = pc
    ctx.fillText(idx, x + 16, y + 12)
    ctx.font = font(13, 700)
    ctx.fillStyle = INK
    ctx.fillText('vs ' + g.opp, x + 48, y + 12)

    // 右上角两个徽标：右侧队伍号，左边接分级
    ctx.font = font(10, 700)
    let bx = x + CARD_W - 14
    const teamW = ctx.measureText(g.team).width + 16
    bx -= teamW
    ctx.fillStyle = '#eef2fa'
    roundRect(ctx, bx, y + 10, teamW, 20, 5)
    ctx.fill()
    ctx.fillStyle = ACCENT
    ctx.fillText(g.team, bx + 8, y + 14)

    const tierW = ctx.measureText(g.tierName).width + 16
    bx -= tierW + 6
    ctx.fillStyle = '#f1f3f6'
    roundRect(ctx, bx, y + 10, tierW, 20, 5)
    ctx.fill()
    ctx.fillStyle = '#5b6675'
    ctx.fillText(g.tierName, bx + 8, y + 14)

    ctx.font = font(10)
    ctx.fillStyle = MUTED
    const meta = `${g.phase} · ${shortId(g.id)}`
    // 日期靠右，和左侧的阶段名 + id 各占一头；太长时把字号收小
    const day = dayLabel(g.time)
    let metaW = CARD_W - 32
    if (day) {
      const dayW = ctx.measureText(day).width
      metaW = CARD_W - 32 - dayW - 12
      ctx.fillStyle = '#7c8696'
      ctx.fillText(day, x + CARD_W - 16 - dayW, y + 44)
      ctx.fillStyle = MUTED
    }
    const metaSize = fitText(ctx, meta, metaW, 10, 8)
    ctx.font = font(metaSize)
    ctx.fillText(meta, x + 16, y + 44)

    for (let k = 0; k < g.mons.length; k++) {
      const m = g.mons[k]
      drawMon(ctx, spriteCache.get(spriteKey(m.name)) ?? null, x + 16 + k * (SPRITE + GAP), y + 62, m.name, m.gender)
    }
  }
  return toBlob(canvas)
}

export async function renderTeamsPage(
  player: string,
  bucket: Bucket,
  pageTeams: Team[],
  pageLabel: string
): Promise<Blob> {
  const rows = Math.ceil(pageTeams.length / COLS)
  const H = HEADER_H + rows * (TEAM_CARD_H + ROW_GAP) + MARGIN
  const { canvas, ctx } = makeCanvas(W, H)
  drawHeader(
    ctx,
    player,
    withTier(t('render.teamsTitle', { page: pageLabel, n: bucket.totalTeams }), bucket),
    t('render.teamsSub')
  )

  await preload(pageTeams.map((team) => team.mons.map((m) => m.name)))

  for (let i = 0; i < pageTeams.length; i++) {
    const team = pageTeams[i]
    const x = MARGIN + (i % COLS) * (CARD_W + COL_GAP)
    const y = HEADER_H + Math.floor(i / COLS) * (TEAM_CARD_H + ROW_GAP)
    cardBg(ctx, x, y, CARD_W, TEAM_CARD_H)

    ctx.fillStyle = team.games.length > 1 ? '#c4762c' : ACCENT
    roundRect(ctx, x, y, 4, TEAM_CARD_H, 2)
    ctx.fill()

    ctx.font = font(13, 700)
    ctx.fillStyle = team.games.length > 1 ? '#c4762c' : ACCENT
    ctx.fillText(team.id, x + 16, y + 12)
    ctx.font = font(10)
    ctx.fillStyle = SUB
    const usedLabel = t('render.teamsUsed', { n: team.games.length })
    ctx.fillText(usedLabel, x + 16 + ctx.measureText(team.id).width + 26, y + 15)

    // 分级（同一阵容跨分级出场时列在一枚徽标里）
    const tierLabel = team.tiers.join(' / ')
    ctx.font = font(10, 700)
    const tierW = ctx.measureText(tierLabel).width + 16
    ctx.fillStyle = '#f1f3f6'
    roundRect(ctx, x + CARD_W - 14 - tierW, y + 8, tierW, 20, 5)
    ctx.fill()
    ctx.fillStyle = '#5b6675'
    ctx.fillText(tierLabel, x + CARD_W - 14 - tierW + 8, y + 13)

    for (let k = 0; k < team.mons.length; k++) {
      const m = team.mons[k]
      drawMon(ctx, spriteCache.get(spriteKey(m.name)) ?? null, x + 16 + k * (SPRITE + GAP), y + 40, m.name, m.gender)
    }

    const ids = team.games.map(shortId).join(' / ')
    ctx.font = font(10)
    ctx.fillStyle = MUTED
    const idSize = fitText(ctx, ids, CARD_W - 32, 10)
    ctx.font = font(idSize)
    ctx.fillText(ids, x + 16, y + TEAM_CARD_H - 36)

    const opps = team.games
      .map((id) => bucket.games.find((g) => g.id === id)?.opp ?? '?')
      .join(' · ')
    ctx.font = font(10)
    ctx.fillStyle = '#78848f'
    const oppSize = fitText(ctx, opps, CARD_W - 32, 10)
    ctx.font = font(oppSize)
    ctx.fillText(opps, x + 16, y + TEAM_CARD_H - 19)
  }
  return toBlob(canvas)
}

export async function renderUsagePage(player: string, bucket: Bucket): Promise<Blob> {
  const rowH = 36
  const width = 1180
  const top = 158
  const H = top + bucket.usage.length * rowH + 90
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = BG
  ctx.fillRect(0, 0, width, H)
  ctx.textBaseline = 'top'

  ctx.fillStyle = ACCENT
  ctx.font = font(30, 700)
  ctx.fillText(player.toUpperCase(), MARGIN, 32)
  const tw = ctx.measureText(player.toUpperCase()).width
  ctx.fillStyle = INK
  ctx.font = font(18, 500)
  ctx.fillText(withTier(t('render.usageTitle', { n: bucket.totalGames }), bucket), MARGIN + tw + 12, 40)
  ctx.fillStyle = SUB
  ctx.font = font(12)
  ctx.fillText(t('render.usageSub', { n: bucket.totalGames }), MARGIN, 76)
  ctx.fillStyle = '#96a0af'
  ctx.font = font(10)
  ctx.fillText(t('render.usageTeamsCol'), width - MARGIN - 40, 80)
  ctx.strokeStyle = LINE
  ctx.beginPath()
  ctx.moveTo(MARGIN, 102)
  ctx.lineTo(width - MARGIN, 102)
  ctx.stroke()

  await preload([bucket.usage.map((u) => u.name)])
  const max = bucket.usage[0]?.games ?? 1
  const barX = 300
  const barMax = 545

  bucket.usage.forEach((row, i) => {
    const y = top + i * rowH
    const img = spriteCache.get(spriteKey(row.name))
    if (img) ctx.drawImage(img, MARGIN - 6, y - 5, 30, 30)
    ctx.font = font(13)
    ctx.fillStyle = INK
    ctx.fillText(row.name.replace(/-/g, ' '), MARGIN + 32, y + 2)

    const bw = Math.max((barMax * row.games) / max, 3)
    const ratio = row.games / (bucket.totalGames || 1)
    ctx.fillStyle = ratio >= 0.5 ? ACCENT : ratio >= 0.25 ? '#7086b0' : '#aab6c8'
    roundRect(ctx, barX, y + 5, bw, 20, 6)
    ctx.fill()

    ctx.font = font(12, 700)
    ctx.fillStyle = INK
    ctx.fillText(
      t('render.usageValue', { g: row.games, n: bucket.totalGames, pct: pct(row.games, bucket.totalGames) }),
      872,
      y + 6
    )

    ctx.font = font(10)
    ctx.fillStyle = MUTED
    const teamsLabel = t('render.usageTeams', { t: row.teams, n: bucket.totalTeams })
    ctx.fillText(teamsLabel, width - MARGIN - 6 - ctx.measureText(teamsLabel).width, y + 9)
  })
  return toBlob(canvas)
}

function toBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error(t('render.exportFailed')))), 'image/png')
  })
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
}

export { replayUrl }
