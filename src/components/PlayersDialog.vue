<script setup lang="ts">
import { computed, ref } from 'vue'
import Modal from './Modal.vue'
import { splitNames, uniqueNames } from '../lib/names'
import { t } from '../i18n'

const props = defineProps<{
  players: string[]
  listName: string
  candidates: { name: string; count: number }[]
}>()

const emit = defineEmits<{ close: []; save: [names: string[]] }>()

const text = ref(props.players.join('\n'))
const names = computed(() => uniqueNames(splitNames(text.value)))

function add(name: string) {
  if (names.value.some((n) => n === name)) return
  text.value = [...names.value, name].join('\n')
}
</script>

<template>
  <Modal :title="t('players.title')" :subtitle="t('players.sub')" @close="emit('close')">
    <label class="field">
      <span class="label">{{ t('players.label') }}</span>
      <textarea v-model="text" rows="4" spellcheck="false" :placeholder="t('players.placeholder', { list: listName })" />
      <span class="hint">
        {{ t('players.hint') }}<br />
        {{ t('players.hintFallback', { list: listName }) }}
      </span>
    </label>

    <div v-if="candidates.length" class="field">
      <span class="label">{{ t('players.candidates') }}</span>
      <span class="suggest">
        <button
          v-for="c in candidates.slice(0, 10)"
          :key="c.name"
          class="mini"
          :class="{ on: names.includes(c.name) }"
          @click="add(c.name)"
        >
          {{ c.name }} · {{ c.count }}
        </button>
      </span>
    </div>

    <p class="summary">
      {{ t('players.summary', { n: names.length }) }}<template v-if="!names.length">{{ t('players.summaryNone') }}</template>
    </p>

    <template #footer>
      <button class="ghost" @click="text = ''">{{ t('players.clear') }}</button>
      <button class="ghost" @click="emit('close')">{{ t('common.cancel') }}</button>
      <button class="primary" @click="emit('save', names)">{{ t('players.save') }}</button>
    </template>
  </Modal>
</template>
