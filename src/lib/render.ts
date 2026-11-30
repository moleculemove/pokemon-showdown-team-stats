import type { Dataset, Game, Team } from './types'
import { pct } from './analyze'
import { replayUrl } from './parser'
import { phaseColor } from './palette'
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

export function spriteSlug(name: string): string {
  return name.toLowerCase()
}

/**
 * 单文件版（直接双击 index.html 打开）里，精灵图以 base64 内嵌在 window.__SPRITES__ 中：
 * 相对路径的图片在 file:// 下会把 canvas 标记为跨源，导致无法导出 PNG。
 */
const INLINE_SPRITES: Record<string, string> | undefined = (window as unknown as {
  __SPRITES__?: Record<string, string>
}).__SPRITES__

export function spriteUrl(name: string): string {
  const slug = spriteSlug(name)
  const inline = INLINE_SPRITES?.[slug]
  if (inline) return inline
  return `${import.meta.env.BASE_URL}sprites/gen5/${slug}.png`
}

export async function loadSprite(name: string): Promise<HTMLImageElement | null> {
  const key = spriteSlug(name)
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

function shortenId(id: string): string {
  return /^gen5ou-2\d{9}-/.test(id) ? id.slice(0, 16) + '…' : id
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

/* ---------------- 三个视图 ---------------- */
export async function renderGamesPage(
  ds: Dataset,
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
    ds.player,
    t('render.gamesTitle', { page: pageLabel, n: ds.totalGames }),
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

    ctx.font = font(10, 700)
    const badgeW = ctx.measureText(g.team).width + 16
    ctx.fillStyle = '#eef2fa'
    roundRect(ctx, x + CARD_W - badgeW - 14, y + 10, badgeW, 20, 5)
    ctx.fill()
    ctx.fillStyle = ACCENT
    ctx.fillText(g.team, x + CARD_W - badgeW - 6, y + 14)

    ctx.font = font(10)
    ctx.fillStyle = MUTED
    ctx.fillText(`${g.phase} · ${shortenId(g.id)}`, x + 16, y + 44)

    for (let k = 0; k < g.mons.length; k++) {
      const m = g.mons[k]
      drawMon(ctx, spriteCache.get(spriteSlug(m.name)) ?? null, x + 16 + k * (SPRITE + GAP), y + 62, m.name, m.gender)
    }
  }
  return toBlob(canvas)
}

export async function renderTeamsPage(ds: Dataset, pageTeams: Team[], pageLabel: string): Promise<Blob> {
  const rows = Math.ceil(pageTeams.length / COLS)
  const H = HEADER_H + rows * (TEAM_CARD_H + ROW_GAP) + MARGIN
  const { canvas, ctx } = makeCanvas(W, H)
  drawHeader(
    ctx,
    ds.player,
    t('render.teamsTitle', { page: pageLabel, n: ds.totalTeams }),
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

    for (let k = 0; k < team.mons.length; k++) {
      const m = team.mons[k]
      drawMon(ctx, spriteCache.get(spriteSlug(m.name)) ?? null, x + 16 + k * (SPRITE + GAP), y + 40, m.name, m.gender)
    }

    const ids = team.games.map(shortenId).join(' / ')
    ctx.font = font(10)
    ctx.fillStyle = MUTED
    const idSize = fitText(ctx, ids, CARD_W - 32, 10)
    ctx.font = font(idSize)
    ctx.fillText(ids, x + 16, y + TEAM_CARD_H - 36)

    const opps = team.games.map((id) => ds.games.find((g) => g.id === id)?.opp ?? '?').join(' · ')
    ctx.font = font(10)
    ctx.fillStyle = '#78848f'
    const oppSize = fitText(ctx, opps, CARD_W - 32, 10)
    ctx.font = font(oppSize)
    ctx.fillText(opps, x + 16, y + TEAM_CARD_H - 19)
  }
  return toBlob(canvas)
}

export async function renderUsagePage(ds: Dataset): Promise<Blob> {
  const rowH = 36
  const width = 1180
  const top = 158
  const H = top + ds.usage.length * rowH + 90
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = BG
  ctx.fillRect(0, 0, width, H)
  ctx.textBaseline = 'top'

  ctx.fillStyle = ACCENT
  ctx.font = font(30, 700)
  ctx.fillText(ds.player.toUpperCase(), MARGIN, 32)
  const tw = ctx.measureText(ds.player.toUpperCase()).width
  ctx.fillStyle = INK
  ctx.font = font(18, 500)
  ctx.fillText(t('render.usageTitle', { n: ds.totalGames }), MARGIN + tw + 12, 40)
  ctx.fillStyle = SUB
  ctx.font = font(12)
  ctx.fillText(t('render.usageSub', { n: ds.totalGames }), MARGIN, 76)
  ctx.fillStyle = '#96a0af'
  ctx.font = font(10)
  ctx.fillText(t('render.usageTeamsCol'), width - MARGIN - 40, 80)
  ctx.strokeStyle = LINE
  ctx.beginPath()
  ctx.moveTo(MARGIN, 102)
  ctx.lineTo(width - MARGIN, 102)
  ctx.stroke()

  await preload([ds.usage.map((u) => u.name)])
  const max = ds.usage[0]?.games ?? 1
  const barX = 300
  const barMax = 545

  ds.usage.forEach((row, i) => {
    const y = top + i * rowH
    const img = spriteCache.get(spriteSlug(row.name))
    if (img) ctx.drawImage(img, MARGIN - 6, y - 5, 30, 30)
    ctx.font = font(13)
    ctx.fillStyle = INK
    ctx.fillText(row.name.replace(/-/g, ' '), MARGIN + 32, y + 2)

    const bw = Math.max((barMax * row.games) / max, 3)
    const ratio = row.games / (ds.totalGames || 1)
    ctx.fillStyle = ratio >= 0.5 ? ACCENT : ratio >= 0.25 ? '#7086b0' : '#aab6c8'
    roundRect(ctx, barX, y + 5, bw, 20, 6)
    ctx.fill()

    ctx.font = font(12, 700)
    ctx.fillStyle = INK
    ctx.fillText(t('render.usageValue', { g: row.games, n: ds.totalGames, pct: pct(row.games, ds.totalGames) }), 872, y + 6)

    ctx.font = font(10)
    ctx.fillStyle = MUTED
    const teamsLabel = t('render.usageTeams', { t: row.teams, n: ds.totalTeams })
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
