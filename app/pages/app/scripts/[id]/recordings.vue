<script setup lang="ts">
/**
 * A script's Recordings tab: the same "Back to my scripts" row as the editor, with the Script / Recordings tabs at its
 * end, then the same take review as a take's own page (TakeReview): the player, its details and the script's tries as
 * a slider. It opens the newest try; picking another sets `?take=` and swaps the player in place.
 */
definePageMeta({ layout: 'app' })
const { t } = useI18n()
const route = useRoute()
const id = computed(() => String(route.params.id))
const scripts = useScriptsStore()
// The heading waits for the script's title (a skeleton line), unless it came with the navigation (the library or
// the editor already has the script). The script's details are read either way: they carry its take records, which the
// recordings list (paged across every script) may not have reached.
const titlePending = ref(!scripts.items.some(s => s.id === id.value))
const takes = useTakesStore()
onMounted(async () => {
  try {
    const details = await useServices().scripts.get(id.value)
    takes.remember(details.takes ?? [])
    scripts.upsert(details)
  } catch { /* the heading falls back to "Recordings"; device takes still show */ } finally {
    titlePending.value = false
  }
})
const failed = ref(false)
onMounted(() => takes.load().catch(() => (failed.value = true)))

const title = computed(() => scripts.items.find(s => s.id === id.value)?.title)
/** The try on screen: the one in `?take=` when it belongs to this script, else the newest. */
const mine = computed(() => takes.all.filter(x => x.scriptId === id.value))
const takeId = computed(() => {
  const q = typeof route.query.take === 'string' ? route.query.take : null
  return (q && mine.value.some(x => x.id === q) ? q : mine.value[0]?.id) ?? null
})
const tabPath = computed(() => `/app/scripts/${id.value}/recordings`)
const link = (takeIdToOpen: string) => `${tabPath.value}?take=${encodeURIComponent(takeIdToOpen)}`
useHead({ title: () => `${title.value ?? t('nav.recordings')} · ${t('scriptTabs.recordings')} · tilwprompter` })
</script>

<template>
  <div class="script-takes">
    <div class="script-takes__bar">
      <NuxtLink to="/app/scripts" class="script-takes__back">
        <UiGlyph class="script-takes__back-icon" name="back" :size="22" />
        <span class="script-takes__back-label">{{ t('library.backToScripts') }}</span>
      </NuxtLink>
      <ScriptTabs :script-id="id" current="recordings" />
    </div>
    <UiBanner v-if="failed" tone="error" class="script-takes__banner">{{ t('recordings.loadFailed') }}</UiBanner>
    <div v-else-if="!takes.loaded || (titlePending && !takeId)" class="take-page take-page--embedded script-takes__review"><TakeSkeleton /></div>
    <TakeReview v-else-if="takeId" class="script-takes__review" :take-id="takeId" :link="link" :list-path="tabPath" in-script />
    <div v-else class="rec-list script-takes__review"><RecordingsEmpty :script-id="id" /></div>
  </div>
</template>
