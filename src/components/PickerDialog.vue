<script setup lang="ts">
import { computed, ref } from 'vue'
import Modal from './Modal.vue'
import TagInput from './TagInput.vue'
import { parseList } from '../lib/parser'
import { fold } from '../lib/names'
import { t } from '../i18n'
import type { PhaseRec } from '../lib/types'

defineProps<{
  /** 当前玩家候选，点一下就能填进去 */
  suggestions?: string[]
}>()

const emit = defineEmits<{
  close: []
  submit: [payload: { players: string[]; phases: PhaseRec[] }]
}>()

const text = ref('')
const players = ref<string[]>([])
const fileInput = ref<HTMLInputElement | null>(null)

const parsed = computed(() => parseList(text.value))
const total = computed(() => parsed.value.reduce((n, p) => n + p.links.length, 0))
const groups = computed(() => parsed.value.length)

// 玩家名可以留空：留空时清单名用「未命名清单」，
// 统计会自动落到「回放里出现次数最多的玩家」（见 analyze.ts 的 resolveTarget）
const canSubmit = computed(() => total.value > 0)

function submit() {
  if (!canSubmit.value) return
  emit('submit', { players: [...players.value], phases: parsed.value.map((p) => ({ ...p, links: p.links.slice() })) })
}

async function loadFile(list: FileList | null) {
  const file = list?.[0]
  if (!file) return
  const content = await file.text()
  text.value = text.value ? text.value + '\n' + content : content
}

function addSuggestion(name: string) {
  if (players.value.some((n) => fold(n) === fold(name))) return
  players.value = [...players.value, name]
}
</script>

<template>
  <Modal :title="t('picker.createTitle')" :subtitle="t('picker.createSub')" wide @close="emit('close')">
    <label class="field">
      <span class="label">{{ t('picker.playerLabel') }}</span>
      <TagInput v-model="players" />
      <span class="hint">{{ t('picker.playerHint') }}</span>
      <span v-if="suggestions?.length" class="suggest">
        <button v-for="s in suggestions.slice(0, 6)" :key="s" class="mini" @click="addSuggestion(s)">
          {{ s }}
        </button>
      </span>
    </label>

    <label class="field">
      <span class="label">
        {{ t('picker.linkLabel') }}
        <button class="mini" style="margin-left: 8px" @click="fileInput?.click()">{{ t('picker.fromFile') }}</button>
      </span>
      <textarea
        v-model="text"
        rows="10"
        spellcheck="false"
        :placeholder="t('picker.linkPlaceholder')"
      />
      <input ref="fileInput" type="file" accept=".txt,.csv,text/plain" hidden @change="loadFile(($event.target as HTMLInputElement).files)" />
    </label>

    <p class="summary">
      {{ t('picker.summaryParsed', { n: total }) }}<template v-if="groups"> · {{ t('picker.summaryGroups', { n: groups }) }}</template>
    </p>

    <template #footer>
      <button class="ghost" @click="emit('close')">{{ t('common.cancel') }}</button>
      <button class="primary" :disabled="!canSubmit" @click="submit">
        {{ t('picker.createBtn', { n: total }) }}
      </button>
    </template>
  </Modal>
</template>
