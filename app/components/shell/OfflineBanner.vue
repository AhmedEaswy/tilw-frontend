<script setup lang="ts">
/**
 * Offline notice (US9, T104 — G10). A thin bar at the bottom of the screen while the browser is offline, and a
 * short "back online" message when it returns. The editor keeps its own local draft and save status; this bar
 * says why saving is paused everywhere else. Hidden on the reading and recording stages, which work offline.
 */
const { t } = useI18n()
const route = useRoute()
const online = useOnline()
const back = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined

watch(online, (now, before) => {
  if (now && before === false) {
    back.value = true
    clearTimeout(timer)
    timer = setTimeout(() => (back.value = false), 4000)
  }
})
onBeforeUnmount(() => clearTimeout(timer))

const stage = computed(() => /\/app\/scripts\/[^/]+\/(rehearse|record)$/.test(route.path))
const show = computed(() => import.meta.client && !stage.value && (!online.value || back.value))
</script>

<template>
  <div v-if="show" class="offline-banner" :class="{ 'offline-banner--ok': online }" role="status">
    <UiGlyph :name="online ? 'check' : 'clock'" :size="18" />
    <span>{{ online ? t('offline.back') : t('offline.text') }}</span>
  </div>
</template>
