<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Game, Team } from '../lib/types'
import { replayUrl } from '../lib/parser'
import { shortId } from '../lib/render'
import { dayLabel } from '../lib/time'
import { t } from '../i18n'
import MonGrid from './MonGrid.vue'

const props = defineProps<{ teams: Team[]; games: Game[] }>()

const open = ref<Set<string>>(new Set())
const toggle = (id: string) => {
  const next = new Set(open.value)
  next.has(id) ? next.delete(id) : next.add(id)
  open.value = next
}
const gameOf = (id: string) => props.games.find((g) => g.id === id)
const oppOf = (id: string) => gameOf(id)?.opp ?? '?'
const linkOf = (id: string) => gameOf(id)?.linkId ?? id
const dayOf = (id: string) => dayLabel(gameOf(id)?.time)

/**
 * 左侧色条：两支队伍的对手换了就翻一次颜色（只用两色轮换）。
 * 同一对手的连续几支队伍保持同色，扫一眼就能看出「这一段打的是同一个人」。
 */
const tones = computed(() => {
  const out: boolean[] = []
  let flip = false
  let prev: string | null = null
  for (const team of props.teams) {
    const opp = oppOf(team.games[0])
    if (prev !== null && opp !== prev) flip = !flip
    prev = opp
    out.push(flip)
  }
  return out
})
</script>

<template>
  <div class="grid grid-teams">
    <article
      v-for="(team, i) in teams"
      :key="team.id"
      class="card"
      :class="{ 'tone-b': tones[i] }"
    >
      <div class="card-head">
        <span class="idx">{{ team.id }}</span>
        <span class="grow" />
        <span v-for="tn in team.tiers" :key="tn" class="tier">{{ tn }}</span>
        <span class="badge" :class="{ warm: team.games.length > 1 }">
          {{ t('teams.used', { n: team.games.length }) }}
        </span>
      </div>

      <MonGrid :mons="team.mons" />

      <div class="card-foot">
        <button class="team-toggle" @click="toggle(team.id)">
          {{ open.has(team.id) ? t('teams.hide') : t('teams.show', { n: team.games.length }) }}
        </button>
        <span class="grow" />
        <span>{{ team.games.length > 1 ? t('teams.repeat') : t('teams.once') }}</span>
      </div>

      <div v-if="open.has(team.id)" class="replay-list">
        <a v-for="id in team.games" :key="id" :href="replayUrl(linkOf(id))" target="_blank" rel="noreferrer">
          {{ shortId(id) }}<span class="opp">vs {{ oppOf(id) }}</span>
          <span v-if="dayOf(id)" class="when">{{ dayOf(id) }}</span>
        </a>
      </div>
    </article>
  </div>
</template>
