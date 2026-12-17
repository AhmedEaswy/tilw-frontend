<script setup lang="ts">
/**
 * Reviewing one take (US7, T081–T083; R2-7 `264:676`, R2-8 `264:732`): title row, the details column (TakeDetailsPanel)
 * beside the player, and the script's tries as a slider under the player; switching tries swaps the player in place.
 * Shared by the take page (`/app/recordings/:id`) and a script's Recordings tab, which opens tries in the tab itself
 * (`link`) and already sits on the script (`inScript`: no "Open script" link). The logic lives in useTakePage.
 * Styles: pages/take.css (.take-page --embedded).
 */
const props = defineProps<{
  takeId: string
  /** Where a try opens; the take's own page by default. */
  link?: (id: string) => string
  /** Where to go when a delete leaves nothing to show. */
  listPath?: string
  inScript?: boolean
}>()
const { t } = useI18n()
// Feature 005: captions are offered only with speech to text on the plan.
const plan = usePlanStore()

const id = computed(() => props.takeId)
const page = useTakePage(id, { link: props.link, listPath: props.listPath })
const { take, siblings, status, src, start, player, downloaded, confirmDelete, streaming } = page
const captionsOpen = ref(false)
</script>

<template>
  <div class="take-page take-page--embedded">
    <TakeSkeleton v-if="status === 'loading'" />

    <UiEmptyState v-else-if="status !== 'ready' || !take" icon="video" :title="status === 'error' ? t('recordings.loadFailed') : t('recordings.missingTitle')" :text="status === 'error' ? '' : t('recordings.missingText')">
      <UiButton to="/app/recordings">{{ t('recordings.all') }}</UiButton>
    </UiEmptyState>

    <template v-else>
      <div class="take-page__head">
        <div>
          <h1 class="take-page__title" dir="auto">{{ take.scriptTitle }}</h1>
          <p class="take-page__sub">{{ page.subtitle.value }}</p>
        </div>
        <div class="take-page__head-links">
          <NuxtLink v-if="!inScript && take.scriptId !== 'none'" :to="`/app/scripts/${take.scriptId}`" class="take-page__link" data-testid="take-open-script">{{ t('recordings.openScript') }}</NuxtLink>
          <!-- Best take: a star that fills when this take is the script's best. -->
          <button
            type="button"
            class="take-page__best"
            :class="{ 'is-on': take.starred }"
            :aria-pressed="take.starred"
            :aria-label="take.starred ? t('recordings.unstar') : t('recordings.star')"
            :title="take.starred ? t('recordings.unstar') : t('recordings.star')"
            data-testid="take-star"
            @click="page.toggleStar"
          >
            <UiGlyph :name="take.starred ? 'star' : 'star-outline'" :size="22" />
          </button>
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
          @archive="page.toggleArchive"
          @delete="confirmDelete = true"
        />

        <div class="take-page__main">
          <TakePlayer ref="player" class="take-page__player" :take="take" :src="src" :start="start" :lazy="!!take.driveOnly" :loading="streaming" @load="page.streamRemote" @mini="page.minimize" />
          <section v-if="siblings.length > 1" class="take-page__takes" :aria-label="t('recordings.takes')">
            <p class="take-page__takes-label">{{ t('recordings.takes') }}</p>
            <TakeChipStrip :takes="siblings" :current="take.id" :link="link" replace />
          </section>
        </div>
      </div>
    </template>

    <TakeDeleteDialog v-if="take" v-model:open="confirmDelete" :take="take" :busy="page.deleting.value" @confirm="page.remove" />
    <CaptionsDialog v-if="take && captionsOpen" v-model:open="captionsOpen" :take="take" :title="page.captionTitle.value" />
  </div>
</template>
