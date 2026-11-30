<script setup lang="ts">
import type { Dataset } from '../lib/types'
import { pct } from '../lib/analyze'
import { spriteUrl } from '../lib/render'
import { t } from '../i18n'

const props = defineProps<{ dataset: Dataset }>()

const level = (g: number) => {
  const r = g / (props.dataset.totalGames || 1)
  return r >= 0.5 ? '' : r >= 0.25 ? 'mid' : 'low'
}
const width = (g: number) => {
  const max = props.dataset.usage[0]?.games || 1
  return Math.max((g / max) * 100, 1.5) + '%'
}
</script>

<template>
  <div class="panel usage">
    <div class="usage-head">
      <div>{{ t('usage.colPokemon') }}</div>
      <div>{{ t('usage.colRate', { n: dataset.totalGames }) }}</div>
      <div />
      <div style="text-align: right">{{ t('usage.colTeams') }}</div>
    </div>

    <div v-for="row in dataset.usage" :key="row.name" class="usage-row">
      <div class="name">
        <img :src="spriteUrl(row.name)" :alt="row.name" loading="lazy" />{{ row.name.replace(/-/g, ' ') }}
      </div>
      <div><div class="usage-bar" :class="level(row.games)" :style="{ width: width(row.games) }" /></div>
      <div class="val">{{ t('usage.rowGames', { g: row.games, n: dataset.totalGames, pct: pct(row.games, dataset.totalGames) }) }}</div>
      <div class="teams">{{ t('usage.rowTeams', { t: row.teams, n: dataset.totalTeams }) }}</div>
    </div>
  </div>
</template>
