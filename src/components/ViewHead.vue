<script setup lang="ts">
/**
 * 三个标签页共用的标题栏：左边标题与说明，右边当前统计量。
 */
defineProps<{ title: string; hint: string; meta: string }>()
</script>

<template>
  <div class="viewhead">
    <h2>{{ title }}</h2>
    <span class="hint">{{ hint }}</span>
    <span class="grow" />
    <span class="hint">{{ meta }}</span>
  </div>
</template>
