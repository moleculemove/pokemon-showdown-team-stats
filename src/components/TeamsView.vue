<script setup lang="ts">
import { ref } from 'vue'
import type { Game, Team } from '../lib/types'
import { replayUrl } from '../lib/parser'
import { shortId, spriteUrl } from '../lib/render'
import { dayLabel } from '../lib/time'
import { t } from '../i18n'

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
</script>

<template>
  <div class="grid">
    <article
      v-for="team in teams"
      :key="team.id"
      class="card"
      :class="{ 'is-repeat': team.games.length > 1 }"
    >
      <div class="card-head">
        <span class="idx">{{ team.id }}</span>
        <span class="grow" />
        <span v-for="tn in team.tiers" :key="tn" class="tier">{{ tn }}</span>
        <span class="badge" :class="{ warm: team.games.length > 1 }">
          {{ t('teams.used', { n: team.games.length }) }}
        </span>
      </div>

      <div class="mons">
        <figure v-for="(m, k) in team.mons" :key="k">
          <img :src="spriteUrl(m.name)" :alt="m.name" loading="lazy" />
          <figcaption>
            {{ m.name.replace(/-/g, ' ') }}<span v-if="m.gender" class="g" :class="m.gender.toLowerCase()">{{
              m.gender === 'M' ? '♂' : '♀'
            }}</span>
          </figcaption>
        </figure>
      </div>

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
