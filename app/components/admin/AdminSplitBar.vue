<script setup lang="ts">
/**
 * Feature 007: one total split into a few parts (recordings by kind, links by host, practice by where it ran, keys by
 * provider): a stacked SVG bar in theme-token colours, a legend with each value and share, and a hidden table for
 * screen readers. The first part starts at the inline start in both directions.
 */
import type { ProviderId } from '~/components/brand/ProviderMark.vue'

export interface SplitPart { key: string; label: string; value: number; provider?: ProviderId }
const props = defineProps<{ parts: SplitPart[]; caption: string }>()
const { locale } = useI18n()
const total = computed(() => props.parts.reduce((n, p) => n + p.value, 0))
const rtl = computed(() => locale.value === 'ar')
const share = (v: number) => (total.value ? Math.round((v / total.value) * 100) : 0)
const segs = computed(() => {
  let at = 0
  const list = props.parts.map((p, i) => {
    const w = total.value ? (p.value / total.value) * 100 : 0
    const x = at
    at += w
    return { ...p, i, w, x: rtl.value ? 100 - x - w : x }
  })
  return list.filter(s => s.w > 0)
})
</script>

<template>
  <figure class="adm-split">
    <svg class="adm-split__svg" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true">
      <rect v-if="!total" x="0" y="0" width="100" height="10" rx="2" class="adm-split__empty" />
      <rect v-for="s in segs" :key="s.key" :x="s.x" y="0" :width="s.w" height="10" :class="`adm-split__c${s.i % 4}`" />
    </svg>
    <ul class="adm-split__legend" aria-hidden="true">
      <li v-for="(p, i) in parts" :key="p.key">
        <span class="adm-split__swatch" :class="`adm-split__c${i % 4}`" />
        <ProviderMark v-if="p.provider" :provider="p.provider" :size="14" />
        <span>{{ p.label }}</span>
        <b class="adm-split__value adm-ltr">{{ p.value.toLocaleString('en') }}</b>
        <span class="adm-split__pct adm-ltr">{{ share(p.value) }}%</span>
      </li>
    </ul>
    <div class="sr-only"><table>
      <caption>{{ caption }}</caption>
      <tbody>
        <tr v-for="p in parts" :key="p.key"><th scope="row">{{ p.label }}</th><td>{{ p.value }}</td><td>{{ share(p.value) }}%</td></tr>
      </tbody>
    </table></div>
  </figure>
</template>
