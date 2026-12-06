<script setup lang="ts">
import { spriteUrl } from '../lib/render'
import type { Mon } from '../lib/types'

/**
 * 六只宝可梦的精灵网格 —— 对局卡片与队伍卡片共用同一份排版，
 * 改精灵尺寸或性别的显示方式只需要动这里。
 * （导出用的 canvas 版本在 lib/render.ts，它必须自己绘制，无法复用 DOM。）
 */
defineProps<{ mons: Mon[] }>()
</script>

<template>
  <div class="mons">
    <figure v-for="m in mons" :key="m.name">
      <img :src="spriteUrl(m.name)" :alt="m.name" loading="lazy" />
      <figcaption>
        {{ m.name.replace(/-/g, ' ') }}<span v-if="m.gender" class="g" :class="m.gender.toLowerCase()">{{
          m.gender === 'M' ? '♂' : '♀'
        }}</span>
      </figcaption>
    </figure>
  </div>
</template>
