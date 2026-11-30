<script setup lang="ts">
/**
 * A script's Recordings tab: the same "Back to my scripts" row as the editor, with the Script / Recordings tabs at its
 * end, then this script's takes (RecordingsView filtered to the script).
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
const title = computed(() => scripts.items.find(s => s.id === id.value)?.title)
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
    <RecordingsView :script-id="id" :title="title" :title-pending="titlePending" />
  </div>
</template>
