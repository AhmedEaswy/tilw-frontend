<script setup lang="ts">
/**
 * The recordings list (US7, T080): 6:74 desktop, 6:103 phone, first visit 6:77. Used by the Recordings page (every
 * script) and by a script's Recordings tab (`scriptId`: only that script's takes, with the script as the title).
 * Desktop groups takes by script — a card for the newest take with older takes listed under it.
 * Phone shows the newest take as a feature card, then every take in one list (6:103).
 * A banner warns when browser storage is running low (G8).
 * Release 2 (R2-7 `262:1018`): each take shows where it is (Storage status), device takes offer "نسخ إلى Drive"
 * when sync is on, takes backed up from another device show as "In Drive only", and a line names the storage mode.
 */
import type { TakeMeta } from '~/services/takes'
import { TAKES_PAGE_SIZE } from '~/stores/takes'

const props = defineProps<{ scriptId?: string; title?: string; titlePending?: boolean }>()
const { t } = useI18n()
const takes = useTakesStore()
const all = computed(() => (props.scriptId ? takes.all.filter(x => x.scriptId === props.scriptId) : takes.all))

// ---------- load more ----------
// The list shows a page at a time. Every script's list also waits for the service's records page by page: a take
// older than the oldest record read so far may still have a Drive-only record to come, so it is held back until the
// next page is read. A script's tab gets all of its records with the script, so it pages on this device only.
const limit = ref(TAKES_PAGE_SIZE)
watch(() => props.scriptId, () => (limit.value = TAKES_PAGE_SIZE))
const placeable = computed(() => {
  const edge = takes.remoteEdge
  if (props.scriptId || !takes.remoteHasMore || !edge) return all.value
  return all.value.filter(x => x.createdAt >= edge)
})
const shown = computed(() => placeable.value.slice(0, limit.value))
/** "Load more" shows only while there is more to show. */
const hasMore = computed(() => placeable.value.length > limit.value || (!props.scriptId && takes.remoteHasMore))
const moreFailed = ref(false)
async function more() {
  moreFailed.value = false
  limit.value += TAKES_PAGE_SIZE
  if (props.scriptId || placeable.value.length >= limit.value || !takes.remoteHasMore) return
  try {
    await takes.loadMoreRemote()
  } catch {
    moreFailed.value = true
  }
}
/** Desktop: the shown takes grouped by script, newest script activity first; each group newest take first. */
const groups = computed(() => {
  const by = new Map<string, TakeMeta[]>()
  for (const x of shown.value) (by.get(x.scriptId) ?? by.set(x.scriptId, []).get(x.scriptId)!).push(x)
  return [...by.values()]
})
const num = useTakeNumber()
const phone = useMediaQuery('(max-width: 760px)')

const storage = useStorageStore()
const failed = ref(false)
onMounted(async () => {
  await takes.load().catch(() => (failed.value = true))
  // SC-005: Drive-only takes from other devices appear as soon as the list opens.
  void takes.loadRemote().catch(() => {})
})

const kindLabel = (k: TakeMeta['kind']) => (k === 'video' ? t('recordings.video') : t('recordings.audio'))
function meta(take: TakeMeta, withNumber = true) {
  return [withNumber && !take.driveOnly ? t('recordings.take', { n: num(take.number) }) : null, kindLabel(take.kind), formatDuration(take.durationMs)]
    .filter(Boolean)
    .join('  ·  ')
}
const latest = computed(() => shown.value[0] ?? null)
const modeLine = computed(() => {
  if (!storage.status) return null
  if (!storage.linked) return t('uploads.modeLine.none')
  return t(`uploads.modeLine.${storage.syncMode}`)
})
</script>

<template>
  <div class="rec-list">
    <header class="rec-list__head">
      <h1 v-if="titlePending && !title" class="rec-list__title-skel" aria-hidden="true"><UiSkeleton h="40px" w="min(320px, 70%)" r="8px" /></h1>
      <h1 v-else dir="auto">{{ title ?? (phone ? t('nav.recordings') : t('recordings.title')) }}</h1>
      <p>{{ phone ? t('recordings.onDevice') : t('recordings.lede') }}</p>
      <p v-if="modeLine" class="rec-list__mode">{{ modeLine }} <NuxtLink to="/app/settings/storage">{{ storage.linked ? t('uploads.change') : t('storage.link') }}</NuxtLink></p>
      <p v-else-if="storage.loading" class="rec-list__mode" aria-hidden="true"><UiSkeleton h="15px" w="min(300px, 80%)" r="4px" /></p>
    </header>

    <UiBanner v-if="takes.lowStorage" tone="warning" class="rec-list__banner">{{ t('recordings.lowStorage') }}</UiBanner>
    <UiBanner v-if="failed" tone="error" class="rec-list__banner">{{ t('recordings.loadFailed') }}</UiBanner>

    <!-- Loading, phone (6:103): the feature card for the newest take, then the list of the others. -->
    <SkeletonRegion v-if="!takes.loaded && !failed && phone" data-testid="recordings-skeleton">
      <div class="rec-list__feature" aria-hidden="true">
        <UiSkeleton class="rec-list__feature-cover" tone="stage" h="214px" r="0" />
        <span class="rec-list__feature-text">
          <UiSkeleton tone="stage" h="28px" w="80%" />
          <UiSkeleton tone="stage" h="14px" w="64%" r="4px" />
          <UiSkeleton class="rec-list__feature-btn-skel" tone="stage" h="48px" r="12px" />
        </span>
      </div>
      <div class="rec-list__all" aria-hidden="true"><UiSkeleton h="30px" w="40%" /></div>
      <SkeletonRows :count="3" height="76px" gap="14px" lead="square" lead-size="46px" class="rec-list__rows-skel" />
    </SkeletonRegion>

    <!-- Loading, desktop (6:74): one group per script — the newest take's card, its status line, an older take. -->
    <SkeletonRegion v-else-if="!takes.loaded && !failed" class="rec-list__grid" data-testid="recordings-skeleton">
      <section v-for="i in (scriptId ? 1 : 2)" :key="i" class="rec-list__group" aria-hidden="true">
        <SkeletonCard media="212px" padding="21px 21px 22px" radius="13px" title="35px" :title-w="i === 1 ? '62%' : '48%'" :lines="0">
          <UiSkeleton h="20px" w="46%" r="4px" />
          <span class="rec-list__card-foot-skel"><UiSkeleton h="18px" w="42%" r="4px" /></span>
        </SkeletonCard>
        <SkeletonRows class="rec-list__older-skel" :count="1" height="76px" />
      </section>
    </SkeletonRegion>

    <!-- 6:77 first visit -->
    <section v-else-if="takes.loaded && !all.length" class="rec-list__first">
      <div v-if="scriptId" class="rec-list__first-text">
        <h2>{{ t('recordings.scriptEmptyTitle') }}</h2>
        <p>{{ t('recordings.scriptEmptyLede') }}</p>
        <UiButton tone="cue" :to="`/app/scripts/${scriptId}/record`">{{ t('recordings.recordThis') }}</UiButton>
      </div>
      <div v-else class="rec-list__first-text">
        <h2>{{ t('recordings.firstTitle') }}</h2>
        <p>{{ t('recordings.firstLede') }}</p>
        <UiButton tone="cue" to="/app/scripts">{{ t('recordings.pickScript') }}</UiButton>
      </div>
      <div class="rec-list__first-art" aria-hidden="true">
        <UiGlyph name="video" :size="72" />
        <UiGlyph class="rec-list__first-mic" name="mic" :size="40" />
      </div>
    </section>

    <!-- 6:103 phone -->
    <template v-else-if="phone && latest">
      <div class="rec-list__feature-wrap">
      <NuxtLink :to="`/app/recordings/${latest.id}`" class="rec-list__feature">
        <TakeCover class="rec-list__feature-cover" :take="latest" :bars="14" />
        <span class="rec-list__feature-text">
          <b dir="auto">{{ latest.scriptTitle }}<span v-if="latest.starred" class="rec-list__star">{{ t('recordings.best') }}</span></b>
          <small>{{ meta(latest) }}</small>
          <span class="rec-list__feature-btn">{{ t('recordings.review') }}</span>
        </span>
      </NuxtLink>
      <TakeActionsMenu class="rec-list__more-at rec-list__more-at--stage" :take="latest" :open-script="!scriptId" />
      </div>
      <TakeStorageStatus class="rec-list__feature-status" :take="latest" actions />
      <h2 v-if="shown.length > 1" class="rec-list__all">{{ t('recordings.all') }}</h2>
      <ul v-if="shown.length > 1" class="rec-list__rows">
        <li v-for="take in shown.slice(1)" :key="take.id">
          <NuxtLink :to="`/app/recordings/${take.id}`" class="rec-list__row">
            <span class="rec-list__kind" :class="`rec-list__kind--${take.kind}`"><UiGlyph :name="take.kind === 'video' ? 'video' : 'mic'" :size="20" /></span>
            <span class="rec-list__row-text">
              <b dir="auto">{{ take.scriptTitle }}<span v-if="take.starred" class="rec-list__star">{{ t('recordings.best') }}</span></b>
              <small>{{ meta(take) }}</small>
            </span>
          </NuxtLink>
          <TakeActionsMenu class="rec-list__more-at rec-list__more-at--row" :take="take" :open-script="!scriptId" />
          <TakeStorageStatus class="rec-list__row-status" :take="take" actions />
        </li>
      </ul>
    </template>

    <!-- 6:74 desktop -->
    <div v-else class="rec-list__grid">
      <section v-for="group in groups" :key="group[0]!.scriptId" class="rec-list__group">
        <div class="rec-list__card-wrap">
        <NuxtLink :to="`/app/recordings/${group[0]!.id}`" class="rec-list__card ui-card ui-card--clip">
          <TakeCover class="rec-list__cover" :take="group[0]!" />
          <span class="rec-list__card-text">
            <b dir="auto">{{ group[0]!.scriptTitle }}</b>
            <small>{{ meta(group[0]!) }}<span v-if="group[0]!.starred" class="rec-list__star">{{ t('recordings.best') }}</span></small>
          </span>
        </NuxtLink>
        <!-- The card's bottom end: where the take is (sync status), then its "…" menu. -->
        <div class="rec-list__card-foot">
          <TakeStorageStatus class="rec-list__card-status" :take="group[0]!" actions />
          <TakeActionsMenu :take="group[0]!" :open-script="!scriptId" />
        </div>
        </div>
        <template v-for="take in group.slice(1)" :key="take.id">
          <div class="rec-list__older-wrap">
          <NuxtLink :to="`/app/recordings/${take.id}`" class="rec-list__older">
            <b>{{ take.driveOnly ? take.scriptTitle : t('recordings.take', { n: num(take.number) }) }}<template v-if="take.label">  ·  {{ take.label }}</template><span v-if="take.starred" class="rec-list__star">{{ t('recordings.best') }}</span></b>
            <small>{{ kindLabel(take.kind) }}  ·  {{ formatDuration(take.durationMs) }}</small>
          </NuxtLink>
          <TakeActionsMenu class="rec-list__more-at rec-list__more-at--row" :take="take" :open-script="!scriptId" />
          </div>
          <TakeStorageStatus class="rec-list__older-status" :take="take" actions />
        </template>
      </section>
    </div>

    <template v-if="takes.loaded && all.length">
      <UiBanner v-if="moreFailed" tone="error" class="rec-list__banner" data-testid="recordings-more-error">{{ t('recordings.loadFailed') }}</UiBanner>
      <div v-if="hasMore" class="rec-list__more-row">
        <UiButton tone="secondary" :loading="takes.loadingMore" data-testid="recordings-load-more" @click="more()">{{ t('library.loadMore') }}</UiButton>
      </div>
    </template>
  </div>
</template>
