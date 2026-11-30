<script setup lang="ts">
import { computed, ref } from 'vue'
import Modal from './Modal.vue'
import { canonId, parseList } from '../lib/parser'
import { splitNames, uniqueNames } from '../lib/names'
import { t } from '../i18n'
import type { PhaseRec } from '../lib/types'

const props = defineProps<{
  mode: 'create' | 'append'
  /** append 模式：清单里已有的链接（canonId），用于实时算「新增几条」 */
  existing?: string[]
  /** create 模式：当前玩家候选，点一下就能填进去 */
  suggestions?: string[]
}>()

const emit = defineEmits<{
  close: []
  submit: [payload: { players: string[]; phases: PhaseRec[] }]
}>()

const text = ref('')
const playerText = ref('')
const fileInput = ref<HTMLInputElement | null>(null)

const parsed = computed(() => parseList(text.value))
const total = computed(() => parsed.value.reduce((n, p) => n + p.links.length, 0))
const groups = computed(() => parsed.value.length)

/** 已经存在的（append 模式）之外，真正新增的条数 */
const fresh = computed(() => {
  const seen = new Set(props.existing ?? [])
  let n = 0
  for (const p of parsed.value) {
    for (const id of p.links) {
      const key = canonId(id)
      if (seen.has(key)) continue
      seen.add(key)
      n++
    }
  }
  return n
})

const duplicate = computed(() => total.value - fresh.value)
const players = computed(() => uniqueNames(splitNames(playerText.value)))
const canSubmit = computed(() =>
  props.mode === 'create' ? players.value.length > 0 && fresh.value > 0 : fresh.value > 0
)

function submit() {
  if (!canSubmit.value) return
  emit('submit', { players: players.value, phases: parsed.value.map((p) => ({ ...p, links: p.links.slice() })) })
}

async function loadFile(list: FileList | null) {
  const file = list?.[0]
  if (!file) return
  const content = await file.text()
  text.value = text.value ? text.value + '\n' + content : content
}

function addSuggestion(name: string) {
  const have = splitNames(playerText.value)
  playerText.value = [...have, name].join(t('common.listSep'))
}
</script>

<template>
  <Modal
    :title="mode === 'create' ? t('picker.createTitle') : t('picker.appendTitle')"
    :subtitle="mode === 'create' ? t('picker.createSub') : t('picker.appendSub')"
    wide
    @close="emit('close')"
  >
    <label v-if="mode === 'create'" class="field">
      <span class="label">{{ t('picker.playerLabel') }}</span>
      <input v-model="playerText" type="text" :placeholder="t('picker.playerPlaceholder')" />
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
      <template v-if="mode === 'append'">
        {{ t('picker.summaryFresh', { n: fresh }) }}<template v-if="duplicate">{{ t('picker.summaryDup', { n: duplicate }) }}</template>
      </template>
    </p>

    <template #footer>
      <button class="ghost" @click="emit('close')">{{ t('common.cancel') }}</button>
      <button class="primary" :disabled="!canSubmit" @click="submit">
        {{ mode === 'create' ? t('picker.createBtn', { n: fresh }) : t('picker.appendBtn', { n: fresh }) }}
      </button>
    </template>
  </Modal>
</template>
