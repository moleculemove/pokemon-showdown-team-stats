/** 赛事阶段配色（与卡片左侧色条、导出图一致） */
export const PHASE_PALETTE = ['#3a5ca8', '#c4762c', '#2e8a6c', '#964e94', '#aa8420', '#3c82a0']

export function phaseColor(phase: string, order: string[]): string {
  const i = order.indexOf(phase)
  return PHASE_PALETTE[(i < 0 ? 0 : i) % PHASE_PALETTE.length]
}
