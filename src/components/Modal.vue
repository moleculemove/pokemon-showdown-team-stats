<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'
import { t } from '../i18n'

defineProps<{ title: string; subtitle?: string; wide?: boolean }>()
const emit = defineEmits<{ close: [] }>()

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') emit('close')
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <div class="mask" @click.self="emit('close')">
    <div class="modal" :class="{ wide }" role="dialog" aria-modal="true">
      <header class="modal-head">
        <div>
          <h3>{{ title }}</h3>
          <p v-if="subtitle" class="hint">{{ subtitle }}</p>
        </div>
        <button class="ghost icon" :title="t('common.close')" @click="emit('close')">✕</button>
      </header>
      <div class="modal-body"><slot /></div>
      <footer class="modal-foot"><slot name="footer" /></footer>
    </div>
  </div>
</template>
