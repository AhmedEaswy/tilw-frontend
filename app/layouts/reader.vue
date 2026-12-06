<script setup lang="ts">
import '~/assets/css/features/app/index.css'
/** Full-bleed dark stage for rehearsal and recording (Figma 6:26, 6:38–6:56). No app nav. */

// Feature 010: a take's details page uses this layout and is where a saved take lands, so the rating card can ask
// there. The card itself never shows on the reading or recording stages (useRatingPrompt's route rules).
const rating = useRatingPrompt({ host: true })
</script>

<template>
  <div class="reader-layout">
    <slot />
    <!-- Feature 004: the Connect phone panel's locked state offers the release-2 upgrade path from the stage. -->
    <LimitDialog />
    <UpgradeDialog />
    <ClientOnly><LazyRatingCard v-if="rating.state.visible" /></ClientOnly>
  </div>
</template>
