<script setup lang="ts">
import { computed, ref } from 'vue'
import Modal from './Modal.vue'
import TagInput from './TagInput.vue'
import { canonId } from '../lib/parser'
import { ScoutError, TIER_SUGGESTIONS, scoutReplays, type ScoutResult } from '../lib/scout'
import { dayLabel } from '../lib/time'
import { t } from '../i18n'
import type { PhaseRec } from '../lib/types'

const props = defineProps<{
  mode: 'create' | 'append'
  /** append 模式：清单里已有的链接（canonId），用于算「新增几条」 */
  existing?: string[]
  /** 预填的玩家名（append 模式取当前清单已指定的玩家） */
  defaultPlayers?: string[]
  /** 分级下拉里优先列出的 id（来自当前数据） */
  tierSuggestions?: string[]
}>()

const emit = defineEmits<{
  close: []
  submit: [payload: { players: string[]; phases: PhaseRec[] }]
}>()

const LIMITS = [
  { value: '200', n: 200 },
  { value: '500', n: 500 },
  { value: 'all', n: Infinity }
]

const players = ref<string[]>([...(props.defaultPlayers ?? [])])
const tiers = ref<string[]>(props.tierSuggestions?.length ? [props.tierSuggestions[0]] : [])
const minDate = ref('')
const maxDate = ref('')
const limit = ref('200')
const loading = ref(false)
const error = ref('')
const result = ref<ScoutResult | null>(null)

const allTiers = computed(() => [...new Set([...(props.tierSuggestions ?? []), ...TIER_SUGGESTIONS])])
const rangeBad = computed(() => !!minDate.value && !!maxDate.value && minDate.value > maxDate.value)
const limitValue = computed(() => LIMITS.find((l) => l.value === limit.value)?.n ?? 200)

const hits = computed(() => result.value?.hits ?? [])
const kept = computed(() => (limitValue.value === Infinity ? hits.value : hits.value.slice(0, limitValue.value)))
const truncated = computed(() => hits.value.length > kept.value.length)

/** 阶段名：结果里出现过的分级名（多个就并列）+ 时间范围 */
const phaseName = computed(() => {
  const names = [...new Set(hits.value.map((h) => h.tierName).filter(Boolean))]
  const base = names.length ? names.join(' + ') : tiers.value.join(' + ') || 'ReplayScouter'
  if (!minDate.value && !maxDate.value) return base
  const span =
    minDate.value && maxDate.value
      ? `${minDate.value}~${maxDate.value}`
      : minDate.value
        ? `≥${minDate.value}`
        : `≤${maxDate.value}`
  return `${base} · ${span}`
})

const phases = computed<PhaseRec[]>(() => {
  const links = kept.value.map((h) => h.id)
  return links.length ? [{ name: phaseName.value, links }] : []
})

const totalLinks = computed(() => phases.value.reduce((n, p) => n + p.links.length, 0))

/** 结果预览：接口带上传时间，就在链接前面标上日期 */
const previewLines = computed(() =>
  kept.value.slice(0, 6).map((h) => (h.at ? `${dayLabel(h.at * 1000)}  ${h.link}` : h.link))
)

/** 相对清单已有的链接，真正新增的条数 */
const fresh = computed(() => {
  const seen = new Set(props.existing ?? [])
  let n = 0
  for (const p of phases.value) {
    for (const id of p.links) {
      const key = canonId(id)
      if (seen.has(key)) continue
      seen.add(key)
      n++
    }
  }
  return n
})
const duplicate = computed(() => (props.mode === 'append' ? totalLinks.value - fresh.value : 0))

const missing = computed(() => {
  if (!players.value.length) return t('scout.needPlayer')
  if (!tiers.value.length) return t('scout.needTier')
  if (rangeBad.value) return t('scout.badRange')
  return ''
})

function quick(days: number | null) {
  if (days === null) {
    minDate.value = ''
    maxDate.value = ''
    return
  }
  const now = new Date()
  const from = new Date(now.getTime() - days * 864e5)
  minDate.value = from.toISOString().slice(0, 10)
  maxDate.value = now.toISOString().slice(0, 10)
}

async function run() {
  if (missing.value) {
    error.value = missing.value
    return
  }
  loading.value = true
  error.value = ''
  result.value = null
  try {
    const res = await scoutReplays({
      users: players.value,
      tiers: tiers.value,
      minDate: minDate.value || undefined,
      maxDate: maxDate.value || undefined
    })
    result.value = res
    if (!res.hits.length) error.value = t('scout.empty')
  } catch (e) {
    if (e instanceof ScoutError && e.kind === 'bad-request') error.value = t('scout.badRequest', { msg: e.message })
    else if (e instanceof ScoutError && e.kind === 'timeout') error.value = t('scout.timeout')
    else error.value = t('scout.failed', { msg: e instanceof Error ? e.message : String(e) })
  } finally {
    loading.value = false
  }
}

function submit() {
  if (!fresh.value) return
  emit('submit', { players: props.mode === 'create' ? [...players.value] : [], phases: phases.value })
}
</script>

<template>
  <Modal
    :title="mode === 'create' ? t('scout.createTitle') : t('scout.appendTitle')"
    :subtitle="mode === 'create' ? t('scout.createSub') : t('scout.appendSub')"
    wide
    @close="emit('close')"
  >
    <div class="scout-row">
      <label class="field">
        <span class="label">{{ t('scout.playerLabel') }}</span>
        <TagInput v-model="players" :min-width="120" />
        <span class="hint">{{ t('scout.playerHint') }}</span>
      </label>
      <label class="field">
        <span class="label">{{ t('scout.tierLabel') }}</span>
        <TagInput v-model="tiers" :suggestions="allTiers" :min-width="96" />
        <span class="hint">{{ t('scout.tierHint') }}</span>
      </label>
    </div>

    <div class="scout-row dates">
      <label class="field">
        <span class="label">{{ t('scout.fromLabel') }}</span>
        <input v-model="minDate" type="date" :max="maxDate || undefined" />
      </label>
      <label class="field">
        <span class="label">{{ t('scout.toLabel') }}</span>
        <input v-model="maxDate" type="date" :min="minDate || undefined" />
      </label>
      <label class="field">
        <span class="label">{{ t('scout.limitLabel') }}</span>
        <select v-model="limit">
          <option value="200">{{ t('scout.limitN', { n: 200 }) }}</option>
          <option value="500">{{ t('scout.limitN', { n: 500 }) }}</option>
          <option value="all">{{ t('scout.limitAll') }}</option>
        </select>
      </label>
    </div>

    <div class="scout-actions">
      <button class="ghost" @click="quick(30)">{{ t('scout.quick30') }}</button>
      <button class="ghost" @click="quick(90)">{{ t('scout.quick90') }}</button>
      <button class="ghost" @click="quick(null)">{{ t('scout.quickAll') }}</button>
      <span class="grow" />
      <button class="primary" :disabled="loading" @click="run">
        {{ loading ? t('scout.fetching') : t('scout.fetch') }}
      </button>
    </div>

    <p v-if="error" class="scout-error">{{ error }}</p>

    <template v-if="result && !error">
      <p class="summary">
        <b>{{ t('scout.ready', { n: result.hits.length, ms: (result.ms / 1000).toFixed(1) }) }}</b>
        <template v-if="mode === 'create'">{{ t('scout.summaryFresh', { n: fresh }) }}</template>
        <template v-else>
          {{ t('scout.summaryFresh', { n: fresh }) }}<template v-if="duplicate">{{ t('scout.summaryDup', { n: duplicate }) }}</template>
        </template>
      </p>
      <p v-if="truncated" class="scout-hint">{{ t('scout.truncated', { total: result.hits.length, kept: kept.length }) }}</p>
      <pre class="scout-links">{{ previewLines.join('\n') }}<template v-if="kept.length > 6">
… {{ t('scout.previewMore', { n: kept.length - 6 }) }}</template></pre>
    </template>

    <p class="scout-hint scout-note">{{ t('scout.note') }}</p>

    <template #footer>
      <button class="ghost" @click="emit('close')">{{ t('common.cancel') }}</button>
      <button class="primary" :disabled="!fresh" @click="submit">
        {{ mode === 'create' ? t('scout.createBtn', { n: fresh }) : t('scout.appendBtn', { n: fresh }) }}
      </button>
    </template>
  </Modal>
</template>
