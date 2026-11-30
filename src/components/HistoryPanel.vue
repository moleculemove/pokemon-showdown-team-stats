<script setup lang="ts">
import type { HistoryRec } from '../lib/types'
import { dayLabel } from '../lib/time'
import { t } from '../i18n'

defineProps<{ entries: HistoryRec[]; cached: number }>()

const emit = defineEmits<{
  restore: [h: HistoryRec]
  clear: [h: HistoryRec]
  clearAll: []
}>()
</script>

<template>
  <section class="panel history">
    <header class="hist-head">
      <h3>{{ t('hist.title') }}</h3>
      <span class="hint">{{ t('hist.sub') }}</span>
      <span class="grow" />
      <button class="mini" @click="emit('clearAll')">{{ t('hist.clearAll') }}</button>
    </header>

    <ul v-if="entries.length" class="hist-list">
      <li v-for="h in entries" :key="h.id">
        <span class="hist-name" :title="h.name">{{ h.name }}</span>
        <span class="hist-meta">
          {{ t('common.games', { n: h.count }) }} · {{ t('hist.removedAt', { date: dayLabel(h.removedAt) }) }}
        </span>
        <span class="grow" />
        <button class="mini" @click="emit('restore', h)">{{ t('hist.restore') }}</button>
        <button class="mini" @click="emit('clear', h)">{{ t('hist.clear') }}</button>
      </li>
    </ul>

    <p class="hist-foot">
      {{ entries.length ? t('hist.cachedFoot', { n: cached }) : t('hist.onlyCache', { n: cached }) }}
    </p>
  </section>
</template>
