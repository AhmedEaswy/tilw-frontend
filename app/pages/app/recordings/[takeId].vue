<script setup lang="ts">
/**
 * Take review (US7, T081–T083): 6:46 video / 6:58 audio, phone 6:47 / 6:59. Plays the original from this
 * browser, shows length and container, lists the script's other takes, downloads the original file and
 * confirms (6:48 / 6:60 / 6:76). Star as best take and delete (G8) have no frames yet and use the same
 * side panel with a confirm dialog for delete.
 * Release 2 (R2-7 `264:676`, R2-8 `264:732`): Storage status chip, "نسخ إلى Google Drive", a take that is only in
 * Drive plays and downloads from Drive, and deleting a take that is in both places asks where to delete it.
 * The logic lives in useTakePage.
 */
definePageMeta({ layout: 'reader' })
const { t } = useI18n()
const route = useRoute()
// Feature 005: captions are offered only with speech to text on the plan.
const plan = usePlanStore()

const id = computed(() => String(route.params.takeId))
const page = useTakePage(id)
const { take, siblings, status, src, start, player, downloaded, confirmDelete } = page
useHead({ title: () => `${take.value?.scriptTitle ?? t('nav.recordings')} · tilwprompter` })
const captionsOpen = ref(false)
</script>

<template>
  <div class="take-page">
    <header class="take-page__mast">
      <NuxtLink to="/app/scripts" class="take-page__brand" :aria-label="t('nav.scripts')"><BrandSignature :width="143" /></NuxtLink>
      <p class="take-page__mast-title">{{ t('recordings.library') }}</p>
      <NuxtLink to="/app/recordings" class="take-page__round" :aria-label="t('recordings.all')"><UiGlyph name="back" :size="20" /></NuxtLink>
    </header>

    <main class="take-page__wrap">
      <TakeSkeleton v-if="status === 'loading'" />

      <UiEmptyState v-else-if="status !== 'ready' || !take" icon="video" :title="status === 'error' ? t('recordings.loadFailed') : t('recordings.missingTitle')" :text="status === 'error' ? '' : t('recordings.missingText')">
        <UiButton to="/app/recordings">{{ t('recordings.all') }}</UiButton>
      </UiEmptyState>

      <template v-else>
        <div class="take-page__head">
          <div>
            <h1 class="take-page__title" dir="auto">{{ take.scriptTitle }}</h1>
            <p class="take-page__sub">{{ page.subtitle.value }}<span v-if="take.starred" class="take-page__star">{{ t('recordings.best') }}</span></p>
          </div>
          <div class="take-page__head-links">
            <NuxtLink v-if="take.scriptId !== 'none'" :to="`/app/scripts/${take.scriptId}`" class="take-page__link" data-testid="take-open-script">{{ t('recordings.openScript') }}</NuxtLink>
            <NuxtLink to="/app/recordings" class="take-page__link">{{ t('recordings.all') }}</NuxtLink>
          </div>
        </div>

        <div class="take-page__grid">
          <TakeDetailsPanel
            v-model:downloaded="downloaded"
            :take="take"
            :place="page.place.value"
            :busy="page.busy.value"
            :can-back-up="page.canBackUp.value"
            :ended-note="page.endedNote.value"
            :captions="plan.cloudSpeech"
            @download="page.download"
            @back-up="page.uploads.enqueue(take.id)"
            @captions="captionsOpen = true"
            @star="page.toggleStar"
            @delete="confirmDelete = true"
          />

          <div class="take-page__main">
            <TakePlayer ref="player" class="take-page__player" :take="take" :src="src" :start="start" @mini="page.minimize" />
            <TakeSiblings v-if="siblings.length > 1" :takes="siblings" :current="take.id" />
          </div>
        </div>

        <footer v-if="take.scriptId !== 'none'" class="take-page__foot">
          <NuxtLink :to="`/app/scripts/${take.scriptId}`" class="take-page__link">{{ t('studio.backToScript') }}</NuxtLink>
        </footer>
      </template>
    </main>

    <TakeDeleteDialog v-if="take" v-model:open="confirmDelete" :take="take" :busy="page.deleting.value" @confirm="page.remove" />
    <CaptionsDialog v-if="take && captionsOpen" v-model:open="captionsOpen" :take="take" :title="page.captionTitle.value" />
  </div>
</template>
