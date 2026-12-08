import { createApp } from 'vue'
import App from './App.vue'
import './style.css'

/**
 * 应用里的链接一律新开标签页：这一页装着解析出来的清单状态，跳走就得重来。
 * 组件里都写了 target="_blank"，这里再兜一层 —— 以后新加的链接就算忘了写，
 * 也不会把应用本身顶掉（href 在激活时才读取，改在这个时机仍然生效）。
 */
document.addEventListener('click', (e) => {
  const target = e.target as Element | null
  const a = target?.closest?.('a[href]') as HTMLAnchorElement | null
  if (!a) return
  const href = a.getAttribute('href') ?? ''
  if (!/^https?:/i.test(href)) return
  if (!a.target) a.target = '_blank'
  a.rel = 'noopener noreferrer'
})

createApp(App).mount('#app')
