<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { fold } from '../lib/names'

/**
 * 标签输入框：输入内容后按回车确定成一个 ID，每个 ID 都能单独删除。
 * 不靠逗号/换行分隔，避免名字里本身带分隔符时被拆错。
 *
 * 联想面板是自绘的 `<ul>`，不走原生 `<datalist>`：Android Chrome 在
 * `autocomplete="off"` 时会完全吞掉 datalist 候选，手机上点了没反应。
 */
const props = defineProps<{
  modelValue: string[]
  /** 下拉候选；只在面板里出现，不会当成默认值 */
  suggestions?: string[]
  /** 输入框宽度不足时自动撑开的最小宽度（px） */
  minWidth?: number
}>()

const emit = defineEmits<{ 'update:modelValue': [value: string[]] }>()

const draft = ref('')
const input = ref<HTMLInputElement | null>(null)
const root = ref<HTMLElement | null>(null)
const open = ref(false)
const dropUp = ref(false)
/** 键盘高亮的下标，-1 表示没有 */
const hint = ref(-1)

const items = computed(() => props.modelValue)

/** 候选：已选过的去掉，再按输入内容做包含匹配（忽略大小写、全角与空格） */
const matches = computed(() => {
  const all = props.suggestions ?? []
  if (!all.length) return []
  const chosen = new Set(items.value.map((s) => fold(s)))
  const q = fold(draft.value)
  const out: string[] = []
  for (const s of all) {
    const key = fold(s)
    if (chosen.has(key)) continue
    if (q && !key.includes(q)) continue
    out.push(s)
    if (out.length >= 12) break
  }
  return out
})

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

function openList() {
  if (!props.suggestions?.length) return
  // 面板放不下面板就往上弹：模态框的正文是滚动容器，按它的底边算才准
  const box = root.value?.getBoundingClientRect()
  const scroller = root.value?.closest('.modal-body')
  const bottom = scroller ? scroller.getBoundingClientRect().bottom : window.innerHeight
  dropUp.value = !!box && bottom - box.bottom < 180 && box.top > 190
  open.value = true
  hint.value = -1
}

function closeList() {
  open.value = false
  hint.value = -1
}

/** 失焦先落定草稿（点「创建」时不会把刚输入的名字丢掉），再收起联想 */
function onBlur() {
  commit()
  closeList()
}

/** 选中一条候选：不移除焦点，面板继续开着，方便连着加几个 */
function pick(value: string) {
  push(value)
  draft.value = ''
  hint.value = -1
  input.value?.focus()
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    closeList()
    return
  }
  if (open.value && matches.value.length && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
    e.preventDefault()
    const step = e.key === 'ArrowDown' ? 1 : -1
    const n = matches.value.length
    hint.value = hint.value < 0 ? (step > 0 ? 0 : n - 1) : (hint.value + step + n) % n
    return
  }
  if (e.key === 'Enter') {
    e.preventDefault()
    if (open.value && hint.value >= 0 && matches.value[hint.value]) pick(matches.value[hint.value])
    else commit()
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

/** 点面板以外的地方收起联想 */
function onDocDown(e: PointerEvent) {
  if (root.value && !root.value.contains(e.target as Node)) closeList()
}

onMounted(() => document.addEventListener('pointerdown', onDocDown))
onBeforeUnmount(() => document.removeEventListener('pointerdown', onDocDown))

defineExpose({ commit })
</script>

<template>
  <div ref="root" class="tags" :class="{ 'is-blank': !items.length && !draft }" @click="focusInput">
    <span v-for="(tag, i) in items" :key="tag" class="tag">
      <span class="tag-text">{{ tag }}</span>
      <button type="button" class="tag-x" :title="tag" @click.stop="removeAt(i)">✕</button>
    </span>
    <input
      ref="input"
      v-model="draft"
      type="text"
      :style="minWidth ? { minWidth: minWidth + 'px' } : undefined"
      spellcheck="false"
      autocomplete="off"
      autocapitalize="off"
      role="combobox"
      :aria-expanded="open && matches.length > 0"
      @focus="openList"
      @input="openList"
      @keydown="onKeydown"
      @blur="onBlur"
    />
    <ul v-if="open && matches.length" class="tag-sugg" :class="{ up: dropUp }" role="listbox">
      <li
        v-for="(s, i) in matches"
        :key="s"
        class="tag-sugg-item"
        :class="{ on: i === hint }"
        role="option"
        :aria-selected="i === hint"
        @pointerdown.prevent="pick(s)"
        @pointerenter="hint = i"
      >
        {{ s }}
      </li>
    </ul>
  </div>
</template>
