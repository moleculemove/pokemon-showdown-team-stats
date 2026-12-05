import { ref } from 'vue'

/** 全局轻提示：清单、抓取、统计、导出都会用到，所以单独放一处。 */
export const toast = ref('')

let timer: ReturnType<typeof setTimeout> | null = null

/** 显示一条提示；连续调用时只保留最后一条 */
export function notify(message: string, ms = 2600) {
  toast.value = message
  if (timer) clearTimeout(timer)
  timer = setTimeout(() => (toast.value = ''), ms)
}
