<script setup lang="ts">
import { ref } from 'vue'
import type { Game, Team } from '../lib/types'
import { replayUrl } from '../lib/parser'
import { spriteUrl } from '../lib/render'
import { t } from '../i18n'

const props = defineProps<{ teams: Team[]; games: Game[] }>()

const open = ref<Set<string>>(new Set())
const toggle = (id: string) => {
  const next = new Set(open.value)
  next.has(id) ? next.delete(id) : next.add(id)
  open.value = next
}
const shortId = (id: string) => (/^gen5ou-2\d{9}-/.test(id) ? id.slice(0, 16) + '…' : id)
const gameOf = (id: string) => props.games.find((g) => g.id === id)
const oppOf = (id: string) => gameOf(id)?.opp ?? '?'
const linkOf = (id: string) => gameOf(id)?.linkId ?? id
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
        </a>
      </div>
    </article>
  </div>
</template>
