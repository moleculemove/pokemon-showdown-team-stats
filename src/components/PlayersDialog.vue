<script setup lang="ts">
import { computed, ref } from 'vue'
import Modal from './Modal.vue'
import TagInput from './TagInput.vue'
import { fold } from '../lib/names'
import { t } from '../i18n'

const props = defineProps<{
  players: string[]
  listName: string
  candidates: { name: string; count: number }[]
}>()

const emit = defineEmits<{ close: []; save: [names: string[]] }>()

const names = ref<string[]>([...props.players])
const has = (name: string) => names.value.some((n) => fold(n) === fold(name))

const summary = computed(() => t('players.summary', { n: names.value.length }))

function add(name: string) {
  if (has(name)) return
  names.value = [...names.value, name]
}
</script>

<template>
  <Modal :title="t('players.title')" :subtitle="t('players.sub')" @close="emit('close')">
    <label class="field">
      <span class="label">{{ t('players.label') }}</span>
      <TagInput v-model="names" />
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
          :class="{ on: has(c.name) }"
          @click="add(c.name)"
        >
          {{ c.name }} · {{ c.count }}
        </button>
      </span>
    </div>

    <p class="summary">
      {{ summary }}<template v-if="!names.length">{{ t('players.summaryNone') }}</template>
    </p>

    <template #footer>
      <button class="ghost" @click="names = []">{{ t('players.clear') }}</button>
      <button class="ghost" @click="emit('close')">{{ t('common.cancel') }}</button>
      <button class="primary" @click="emit('save', names)">{{ t('players.save') }}</button>
    </template>
  </Modal>
</template>
