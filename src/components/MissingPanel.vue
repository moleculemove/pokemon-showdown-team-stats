<script setup lang="ts">
import { computed } from 'vue'
import { replayUrl } from '../lib/parser'
import { t } from '../i18n'

const props = defineProps<{ ids: string[]; empty?: Set<string> }>()

/** 同一条链接可能被写在两个阶段里，列出来时只留一行 */
const items = computed(() => [...new Set(props.ids)])
</script>

<template>
  <details v-if="items.length" class="missing">
    <summary class="missing-head">
      <svg class="missing-caret" viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
        <path d="M6 3.6 10.4 8 6 12.4 4.9 11.3 8.2 8 4.9 4.7z" fill="currentColor" />
      </svg>
      <span class="missing-title">{{ t('app.missingTitle') }}</span>
      <span class="missing-count">{{ t('app.missingCount', { n: items.length }) }}</span>
      <span class="missing-hint">{{ t('app.missingHint') }}</span>
    </summary>

    <ul class="missing-list">
      <li v-for="(id, i) in items" :key="id">
        <a :href="replayUrl(id)" target="_blank" rel="noopener noreferrer">
          <span class="missing-idx">{{ String(i + 1).padStart(2, '0') }}</span>
          <span class="missing-id">{{ id }}</span>
        </a>
        <!-- 抓过但日志里没有宝可梦：标出来，免得以为是漏抓 -->
        <span v-if="empty?.has(id)" class="missing-tag" :title="t('app.missingEmptyWhy')">
          {{ t('app.missingEmptyTag') }}
        </span>
      </li>
    </ul>
  </details>
</template>
