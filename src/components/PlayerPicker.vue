<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { t } from '../i18n'

/**
 * 玩家选择按钮：自绘下拉，不用原生 `<select>`。
 * 原生 select 的选中值只能整段省略号，长名字会把后面的「N 场」一起截掉；
 * 这里把名字与场次拆成两段，名字省略、场次定宽。
 */
const props = defineProps<{
  value: string
  candidates: { name: string; count: number }[]
  /** 还没有识别结果时显示的文字 */
  pending: string
  disabled?: boolean
}>()

const emit = defineEmits<{ select: [name: string] }>()

const open = ref(false)
const root = ref<HTMLElement | null>(null)

const current = computed(() => props.candidates.find((c) => c.name === props.value) ?? null)
const label = computed(() => current.value?.name ?? props.pending)

/** 场次固定宽度：超过 99 折成 99+，数字本身不会被挤掉 */
const games = (n: number) => t('app.chipGames', { n: n > 99 ? '99+' : String(n) })

function toggle() {
  if (!props.disabled) open.value = !open.value
}

function choose(name: string) {
  open.value = false
  emit('select', name)
}

function onDocDown(e: PointerEvent) {
  if (root.value && !root.value.contains(e.target as Node)) open.value = false
}

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') open.value = false
}

onMounted(() => {
  document.addEventListener('pointerdown', onDocDown)
  document.addEventListener('keydown', onKey)
})
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onDocDown)
  document.removeEventListener('keydown', onKey)
})
</script>

<template>
  <div ref="root" class="pp" :class="{ open, disabled }">
    <button
      type="button"
      class="pp-btn"
      :disabled="disabled"
      aria-haspopup="listbox"
      :aria-expanded="open"
      :title="label"
      @click="toggle"
    >
      <span class="pp-name">{{ label }}</span>
      <span v-if="current" class="pp-n">{{ games(current.count) }}</span>
      <span class="pp-caret" aria-hidden="true">▾</span>
    </button>
    <ul v-if="open" class="pp-list" role="listbox">
      <li
        v-for="c in candidates"
        :key="c.name"
        class="pp-item"
        :class="{ sel: c.name === value }"
        role="option"
        :aria-selected="c.name === value"
        @click="choose(c.name)"
      >
        <span class="pp-item-name">{{ c.name }}</span>
        <span class="pp-item-n">{{ games(c.count) }}</span>
      </li>
    </ul>
  </div>
</template>
