<script setup lang="ts">
/**
 * Feature 007: counts by category as a table whose rows carry a token-coloured bar (recordings by duration range,
 * drives by provider). A real table, so screen readers read label, count and share; the bars are decoration.
 */
import type { ProviderId } from '~/components/brand/ProviderMark.vue'

const props = defineProps<{
  rows: { key: string; label: string; value: number; provider?: ProviderId }[]
  caption: string
  labelHead: string
  valueHead: string
}>()
const { t } = useI18n()
const total = computed(() => props.rows.reduce((n, r) => n + r.value, 0))
const max = computed(() => Math.max(1, ...props.rows.map(r => r.value)))
const share = (v: number) => (total.value ? Math.round((v / total.value) * 100) : 0)
</script>

<template>
  <table class="adm-brk">
    <caption>{{ caption }}</caption>
    <thead>
      <tr><th scope="col">{{ labelHead }}</th><th scope="col" class="adm-brk__bar"><span class="sr-only">{{ t('admin.analytics.share') }}</span></th><th scope="col" class="adm-brk__num">{{ valueHead }}</th><th scope="col" class="adm-brk__num">%</th></tr>
    </thead>
    <tbody>
      <tr v-for="r in rows" :key="r.key">
        <th scope="row"><span class="adm-brk__label"><ProviderMark v-if="r.provider" :provider="r.provider" :size="16" />{{ r.label }}</span></th>
        <td class="adm-brk__bar" aria-hidden="true"><span class="adm-brk__track"><span class="adm-brk__fill" :style="{ inlineSize: `${r.value ? Math.max(2, (r.value / max) * 100) : 0}%` }" /></span></td>
        <td class="adm-brk__num adm-ltr">{{ r.value.toLocaleString('en') }}</td>
        <td class="adm-brk__num adm-ltr ui-muted">{{ share(r.value) }}%</td>
      </tr>
    </tbody>
  </table>
</template>
