/** 时间戳格式化：界面与导出 PNG 共用，避免两处写法不一致 */

/** 回放上传时间（毫秒）→ YYYY-MM-DD（本地时区）；没有时间或时间非法时返回空串 */
export function dayLabel(at?: number): string {
  if (!at) return ''
  const d = new Date(at)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
