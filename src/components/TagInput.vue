<script setup lang="ts">
import { computed, ref } from 'vue'
import { fold } from '../lib/names'

/**
 * 标签输入框：输入内容后按回车确定成一个 ID，每个 ID 都能单独删除。
 * 不靠逗号/换行分隔，避免名字里本身带分隔符时被拆错。
 */
const props = defineProps<{
  modelValue: string[]
  /** 只做下拉建议，不会当成默认值 */
  suggestions?: string[]
  /** 输入框宽度不足时自动撑开的最小宽度（px） */
  minWidth?: number
}>()

const emit = defineEmits<{ 'update:modelValue': [value: string[]] }>()

const draft = ref('')
const input = ref<HTMLInputElement | null>(null)
const listId = `taglist-${Math.random().toString(36).slice(2, 9)}`

const items = computed(() => props.modelValue)

function push(value: string) {
  const v = value.trim()
  if (!v) return
  const key = fold(v)
  if (items.value.some((x) => fold(x) === key)) return
  emit('update:modelValue', [...items.value, v])
}

function commit() {
  if (!draft.value.trim()) return
  push(draft.value)
  draft.value = ''
}

function removeAt(index: number) {
  const next = items.value.slice()
  next.splice(index, 1)
  emit('update:modelValue', next)
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Enter') {
    e.preventDefault()
    commit()
    return
  }
  // 输入框为空时按退格，删掉最后一个标签
  if (e.key === 'Backspace' && !draft.value && items.value.length) {
    e.preventDefault()
    removeAt(items.value.length - 1)
  }
}

/** 点空白处聚焦输入框，整块区域都可以输入 */
function focusInput(e: MouseEvent) {
  if (e.target === e.currentTarget) input.value?.focus()
}

defineExpose({ commit })
</script>

<template>
  <div class="tags" :class="{ empty: !items.length && !draft }" @click="focusInput">
    <span v-for="(tag, i) in items" :key="tag" class="tag">
      <span class="tag-text">{{ tag }}</span>
      <button type="button" class="tag-x" :title="tag" @click.stop="removeAt(i)">✕</button>
    </span>
    <input
      ref="input"
      v-model="draft"
      type="text"
      :list="suggestions?.length ? listId : undefined"
      :style="minWidth ? { minWidth: minWidth + 'px' } : undefined"
      spellcheck="false"
      autocomplete="off"
      @keydown="onKeydown"
      @blur="commit"
    />
    <datalist v-if="suggestions?.length" :id="listId">
      <option v-for="s in suggestions" :key="s" :value="s" />
    </datalist>
  </div>
</template>
