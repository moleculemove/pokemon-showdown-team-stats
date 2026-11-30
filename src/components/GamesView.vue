<script setup lang="ts">
import type { Game } from '../lib/types'
import { replayUrl } from '../lib/parser'
import { shortId, spriteUrl } from '../lib/render'
import { phaseColor } from '../lib/palette'
import { dayLabel } from '../lib/time'

defineProps<{ games: Game[]; startIndex: number; phaseOrder: string[] }>()
</script>

<template>
  <div class="grid">
    <article
      v-for="(g, i) in games"
      :key="g.id"
      class="card"
      :style="{ '--pc': phaseColor(g.phase, phaseOrder) }"
    >
      <div class="card-head">
        <span class="idx">#{{ String(startIndex + i + 1).padStart(2, '0') }}</span>
        <span class="vs">vs {{ g.opp }}</span>
        <span class="grow" />
        <span class="tier">{{ g.tierName }}</span>
        <span class="badge">{{ g.team }}</span>
      </div>

      <div class="mons">
        <figure v-for="(m, k) in g.mons" :key="k">
          <img :src="spriteUrl(m.name)" :alt="m.name" loading="lazy" />
          <figcaption>
            {{ m.name.replace(/-/g, ' ') }}<span v-if="m.gender" class="g" :class="m.gender.toLowerCase()">{{
              m.gender === 'M' ? '♂' : '♀'
            }}</span>
          </figcaption>
        </figure>
      </div>

      <div class="card-foot">
        <a :href="replayUrl(g.linkId)" target="_blank" rel="noreferrer">{{ shortId(g.linkId) }}</a>
        <span v-if="g.time" class="when">{{ dayLabel(g.time) }}</span>
        <span class="grow" />
        <span class="phase">{{ g.phase }}</span>
      </div>
    </article>
  </div>
</template>
