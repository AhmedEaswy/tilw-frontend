<script setup lang="ts">
/**
 * Placeholder list rows in the shape of the real ones: a leading mark, a title line, a meta line and a trailing
 * action. Title widths vary row to row (a fixed cycle, so it never jumps between renders) to read like text.
 *
 * - `variant`: `plain` — bare rows with a hairline between them (the library's ScriptRow);
 *   `card` — each row its own rounded surface (settings lists, phone links, devices, phone recordings);
 *   `divided` — rows inside one rounded surface, split by hairlines (credit entries).
 * - `height`: the real row's min block size, so nothing moves when the rows arrive.
 * - `lead`: `square` (a cover), `circle` (an avatar), `icon` (a small glyph) or `none`; `leadSize` sets it.
 * - `trail`: `menu` (a round options button), `text` (a link like "End"), `amount` (a short figure) or `none`.
 * - `meta`: show the second, muted line.
 */
import { computed } from 'vue'
import UiSkeleton from '~/components/ui/UiSkeleton.vue'

const props = withDefaults(defineProps<{
  count?: number
  variant?: 'plain' | 'card' | 'divided'
  height?: string
  gap?: string
  lead?: 'none' | 'square' | 'circle' | 'icon'
  leadSize?: string
  titleH?: string
  metaH?: string
  meta?: boolean
  trail?: 'none' | 'menu' | 'text' | 'amount'
}>(), {
  count: 3,
  variant: 'card',
  height: '72px',
  gap: '',
  lead: 'none',
  leadSize: '',
  titleH: '18px',
  metaH: '13px',
  meta: true,
  trail: 'none',
})

const TITLE_W = ['58%', '44%', '67%', '51%', '62%', '39%']
const META_W = ['34%', '41%', '28%', '37%', '31%', '44%']
const rows = computed(() => Array.from({ length: Math.max(0, props.count) }, (_, i) => ({
  title: TITLE_W[i % TITLE_W.length]!,
  meta: META_W[i % META_W.length]!,
})))
const leadPx = computed(() => props.leadSize || (props.lead === 'circle' ? '44px' : props.lead === 'icon' ? '22px' : '43px'))
const gapPx = computed(() => props.gap || (props.variant === 'plain' ? '4px' : props.variant === 'divided' ? '0px' : '10px'))
</script>

<template>
  <div class="skeleton-rows" :class="`skeleton-rows--${variant}`" :style="{ gap: gapPx }" aria-hidden="true">
    <div v-for="(r, i) in rows" :key="i" class="skeleton-rows__row" :style="{ minBlockSize: height }" data-skeleton-row>
      <UiSkeleton
        v-if="lead !== 'none'"
        class="skeleton-rows__lead"
        :h="leadPx"
        :w="leadPx"
        :r="lead === 'circle' ? '50%' : lead === 'icon' ? '5px' : '6px'"
      />
      <span class="skeleton-rows__text">
        <UiSkeleton :h="titleH" :w="r.title" />
        <UiSkeleton v-if="meta" :h="metaH" :w="r.meta" r="4px" />
      </span>
      <UiSkeleton v-if="trail === 'menu'" class="skeleton-rows__trail skeleton-rows__trail--menu" h="6px" w="22px" r="3px" />
      <UiSkeleton v-else-if="trail === 'text'" class="skeleton-rows__trail" h="15px" w="52px" r="4px" />
      <UiSkeleton v-else-if="trail === 'amount'" class="skeleton-rows__trail" h="18px" w="44px" r="4px" />
    </div>
  </div>
</template>
