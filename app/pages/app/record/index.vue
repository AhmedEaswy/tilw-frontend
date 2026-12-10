<script setup lang="ts">
/**
 * "Create record" (the recordings page): opens the recording setup on the last opened script (or the newest one),
 * where "Choose a text" swaps it for another. With no scripts yet, the library opens instead.
 */
definePageMeta({ layout: 'app' })
const { t } = useI18n()
useHead({ title: () => `${t('studio.setup')} · tilwprompter` })

onMounted(async () => {
  try {
    const page = await useServices().scripts.page({ limit: 1, filter: 'all', sort: 'opened' })
    const s = page.meta?.lastOpened ?? page.items[0]
    await navigateTo(s ? `/app/scripts/${s.id}/record` : '/app/scripts', { replace: true })
  } catch {
    await navigateTo('/app/scripts', { replace: true })
  }
})
</script>

<template>
  <div class="rec-list" aria-busy="true">
    <UiSkeleton h="40px" w="min(320px, 70%)" r="8px" />
  </div>
</template>
