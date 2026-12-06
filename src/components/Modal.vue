<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useId } from 'vue'
import { t } from '../i18n'

defineProps<{ title: string; subtitle?: string; wide?: boolean }>()
const emit = defineEmits<{ close: [] }>()

const titleId = useId()
const box = ref<HTMLElement | null>(null)
/** 打开弹窗前焦点所在的元素，关闭后还给它 */
let restoreTo: HTMLElement | null = null

/** 可聚焦元素：禁用项和 tabindex="-1" 不算，隐藏的元素用 getClientRects 过滤 */
const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

function focusables(scope?: Element | null): HTMLElement[] {
  const root = scope ?? box.value
  if (!root) return []
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.getClientRects().length > 0)
}

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    emit('close')
    return
  }
  if (e.key !== 'Tab') return
  const list = focusables()
  // 卡片里没有可聚焦元素时，焦点留在卡片上，别让 Tab 跑到背后的页面
  if (!list.length) {
    e.preventDefault()
    box.value?.focus()
    return
  }
  const first = list[0]
  const last = list[list.length - 1]
  const active = document.activeElement
  const inside = !!box.value?.contains(active)
  // 点卡片空白处时焦点会落到卡片本身，也算边界
  const atStart = active === first || active === box.value
  const atEnd = active === last || active === box.value
  // 只在首尾两端打转；中间的顺序交给浏览器，别破坏正常的 Tab 顺序
  if (e.shiftKey) {
    if (atStart || !inside) {
      e.preventDefault()
      last.focus()
    }
  } else if (atEnd || !inside) {
    e.preventDefault()
    first.focus()
  }
}

onMounted(() => {
  restoreTo = document.activeElement instanceof HTMLElement ? document.activeElement : null
  window.addEventListener('keydown', onKey)
  // 初始焦点给主体里的第一个输入框；没有就退到关闭按钮，再退到卡片本身
  const target = focusables(box.value?.querySelector('.modal-body'))[0] ?? focusables()[0] ?? box.value
  target?.focus()
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
  // 触发按钮可能已随视图切换消失，确认还在文档里再还焦点
  if (restoreTo && restoreTo.isConnected) restoreTo.focus()
})
</script>

<template>
  <div class="mask" @click.self="emit('close')">
    <div
      ref="box"
      class="modal"
      :class="{ wide }"
      role="dialog"
      aria-modal="true"
      :aria-labelledby="titleId"
      tabindex="-1"
    >
      <header class="modal-head">
        <div>
          <h3 :id="titleId">{{ title }}</h3>
          <p v-if="subtitle" class="hint">{{ subtitle }}</p>
        </div>
        <button class="ghost icon" :title="t('common.close')" @click="emit('close')">✕</button>
      </header>
      <div class="modal-body"><slot /></div>
      <footer class="modal-foot"><slot name="footer" /></footer>
    </div>
  </div>
</template>
