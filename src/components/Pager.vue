<script setup lang="ts">
import { computed } from 'vue'
import { t } from '../i18n'

const props = defineProps<{ page: number; pages: number }>()
const emit = defineEmits<{ (e: 'update:page', value: number): void }>()

const pageWindow = computed(() => {
  const total = props.pages
  const cur = props.page
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  const out: number[] = [1]
  const start = Math.max(2, cur - 1)
  const end = Math.min(total - 1, cur + 1)
  if (start > 2) out.push(-1)
  for (let i = start; i <= end; i++) out.push(i)
  if (end < total - 1) out.push(-1)
  out.push(total)
  return out
})

const go = (p: number) => {
  if (p < 1 || p > props.pages || p === props.page) return
  emit('update:page', p)
}
</script>

<template>
  <div v-if="pages > 1" class="pager">
    <button class="small" :disabled="page <= 1" @click="go(page - 1)">{{ t('pager.prev') }}</button>
    <template v-for="(p, i) in pageWindow" :key="i">
      <span v-if="p === -1" class="pages">…</span>
      <button v-else class="small" :class="{ on: p === page }" @click="go(p)">{{ p }}</button>
    </template>
    <button class="small" :disabled="page >= pages" @click="go(page + 1)">{{ t('pager.next') }}</button>
    <span class="pages">{{ page }} / {{ pages }}</span>
  </div>
</template>
