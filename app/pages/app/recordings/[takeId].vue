<script setup lang="ts">
/**
 * Take review (US7, T081–T083): 6:46 video / 6:58 audio, phone 6:47 / 6:59. Plays the original from this
 * browser, shows length and container, lists the script's other takes, downloads the original file and
 * confirms (6:48 / 6:60 / 6:76). Star as best take and delete (G8) have no frames yet and use the same
 * side panel with a confirm dialog for delete.
 * Release 2 (R2-7 `264:676`, R2-8 `264:732`): Storage status chip, "نسخ إلى Google Drive", a take that is only in
 * Drive plays and downloads from Drive, and deleting a take that is in both places asks where to delete it.
 */
import { takePlace } from '~/utils/storage'
import type { TakeMeta } from '~/services/takes'

definePageMeta({ layout: 'reader' })
const { t, locale } = useI18n()
const route = useRoute()
const takes = useTakesStore()
const num = useTakeNumber()
const { show } = useToast()

const id = computed(() => String(route.params.takeId))
const take = computed<TakeMeta | null>(() => takes.find(id.value))
const siblings = computed(() => (take.value && !take.value.driveOnly ? takes.forScript(take.value.scriptId) : []))
const storage = useStorageStore()
const uploads = useUploadsStore()
const place = computed(() => (take.value ? takePlace(take.value, uploads.entries[take.value.id]).place : 'device'))
const canBackUp = computed(() => place.value === 'device' && storage.linked && storage.syncMode !== 'off')
const status = ref<'loading' | 'ready' | 'missing' | 'error'>('loading')
useHead({ title: () => `${take.value?.scriptTitle ?? t('nav.recordings')} · tilwprompter` })

const src = ref<string | null>(null)
// Floating mini player: this page and the mini player hand the same file and position to each other.
const mini = usePlayerStore()
const start = ref<{ at: number; autoplay: boolean } | null>(null)
const router = useRouter()
function release() {
  if (src.value) URL.revokeObjectURL(src.value)
  src.value = null
}

async function open() {
  release()
  downloaded.value = false
  try {
    // Opened from a list, the take is already here; after a reload or from a link it is read (device, then service).
    await takes.ensure(id.value)
    if (!take.value) {
      status.value = 'missing'
      return
    }
    // The take is playing in the mini player: carry on here from the same spot, without reloading the file.
    const h = mini.handOff(id.value)
    start.value = h ? { at: h.at, autoplay: h.playing } : null
    if (h) {
      src.value = h.src
      status.value = 'ready'
      return
    }
    // Another take in the mini player gives way to this page's player (as on YouTube).
    if (mini.take) mini.close()
    // A Drive-only take streams from Drive (research §8); a device take reads from this browser.
    const blob = await takes.blobFor(id.value)
    if (!blob) {
      status.value = 'missing'
      return
    }
    src.value = URL.createObjectURL(blob)
    status.value = 'ready'
  } catch {
    status.value = 'error'
  }
}
onMounted(open)
watch(id, open)
onBeforeUnmount(release)

// ---------- download (6:48 / 6:76) ----------
const downloaded = ref(false)
const busy = ref(false)
async function download() {
  if (!take.value || busy.value) return
  busy.value = true
  try {
    const ok = await downloadTake(take.value, t('studio.takeWord'))
    if (!ok) {
      status.value = 'missing'
      return
    }
    downloaded.value = true
  } finally {
    busy.value = false
  }
}

// ---------- feature 005: captions (US5) ----------
// Offered only with speech to text on the plan.
const plan = usePlanStore()
const captionsOpen = ref(false)
const captionTitle = computed(() => (take.value ? [take.value.scriptTitle, t('recordings.take', { n: num(take.value.number) })].join(' · ') : ''))

// ---------- star / delete (G8) ----------
async function toggleStar() {
  if (!take.value) return
  const on = !take.value.starred
  try {
    await takes.setStarred(take.value.id, on)
    show(on ? t('recordings.starred') : t('recordings.unstarred'))
  } catch {
    show(t('recordings.actionFailed'), 'error')
  }
}
const confirmDelete = ref(false)
const deleting = ref(false)
const player = ref<{ pause: () => void; state: () => { at: number; playing: boolean } }>()

/** Move the take to the floating mini player (keeps the file and position) and go back to where they were. */
function toMiniPlayer(autoplay: boolean) {
  if (!take.value || !src.value || !player.value) return
  const s = player.value.state()
  player.value.pause()
  void mini.play(take.value, { at: s.at, autoplay, src: src.value })
  src.value = null // the mini player owns the URL now
}
function minimize() {
  toMiniPlayer(true)
  if (window.history.state?.back) router.back()
  else void navigateTo('/app/recordings')
}
// Leaving the page while it plays keeps it playing in the mini player, unless they go to rehearse or record.
onBeforeRouteLeave((to) => {
  if (!player.value?.state().playing) return
  if (to.path.startsWith('/app') && !/\/(record|rehearse)(\/|$)/.test(to.path)) toMiniPlayer(true)
})
async function remove(everywhere = true) {
  if (!take.value) return
  deleting.value = true
  const gone = take.value
  try {
    player.value?.pause()
    release()
    await takes.removeTake(gone.id, everywhere)
    confirmDelete.value = false
    show(gone.driveOnly ? t('uploads.deletedDrive') : t('recordings.deleted', { n: num(gone.number) }))
    // Deleted from this device only: it is still in Drive, so show it there.
    const stays = !everywhere && gone.remote?.id ? takes.find(`r_${gone.remote.id}`) : null
    if (stays) return void navigateTo(`/app/recordings/${stays.id}`, { replace: true })
    const next = takes.forScript(gone.scriptId)[0]
    await navigateTo(next ? `/app/recordings/${next.id}` : '/app/recordings', { replace: true })
  } catch {
    show(t('recordings.actionFailed'), 'error')
  } finally {
    deleting.value = false
  }
}

const container = computed(() => (take.value ? containerLabel(take.value.mimeType) : ''))
const kindLabel = computed(() => (take.value?.kind === 'video' ? t('recordings.video') : t('recordings.audio')))
const subtitle = computed(() => {
  if (!take.value) return ''
  if (take.value.driveOnly) return t('uploads.place.driveOnly')
  return [t('recordings.take', { n: num(take.value.number) }), take.value.label].filter(Boolean).join('  ·  ')
})
const endedNote = computed(() => {
  const e = take.value?.endedBy
  if (e === 'limit') {
    // Release 2: the cap is the plan's, so say the length the take actually stopped at.
    const n = Math.max(1, Math.round((take.value?.durationMs ?? 0) / 60_000))
    return t('recordings.ended.limitN', { time: `${n} ${unitFor(n, 'minute', locale.value)}` })
  }
  return e ? t(`recordings.ended.${e}`) : ''
})
</script>

<template>
  <div class="take-page">
    <header class="take-page__mast">
      <NuxtLink to="/app/scripts" class="take-page__brand" :aria-label="t('nav.scripts')"><BrandSignature :width="143" /></NuxtLink>
      <p class="take-page__mast-title">{{ t('recordings.library') }}</p>
      <NuxtLink to="/app/recordings" class="take-page__round" :aria-label="t('recordings.all')"><UiGlyph name="back" :size="20" /></NuxtLink>
    </header>

    <main class="take-page__wrap">
      <!-- Loading: the review's own layout — title row, then the details column beside the player. -->
      <SkeletonRegion v-if="status === 'loading'" data-testid="take-skeleton">
        <div class="take-page__head" aria-hidden="true">
          <div class="take-page__head-skel">
            <UiSkeleton h="44px" w="min(360px, 70vw)" r="8px" />
            <UiSkeleton h="15px" w="120px" r="4px" />
          </div>
          <div class="take-page__head-links take-page__links-skel"><UiSkeleton h="16px" w="96px" r="4px" /><UiSkeleton h="16px" w="110px" r="4px" /></div>
        </div>
        <div class="take-page__grid" aria-hidden="true">
          <div class="take-page__side">
            <UiSkeleton class="take-page__h2-skel" h="30px" w="58%" />
            <div class="take-page__stats">
              <div class="take-page__stat"><UiSkeleton h="14px" w="60%" r="4px" /><UiSkeleton h="22px" w="44%" r="4px" /></div>
              <div class="take-page__stat"><UiSkeleton h="14px" w="52%" r="4px" /><UiSkeleton h="22px" w="70%" r="4px" /></div>
            </div>
            <UiSkeleton h="18px" w="46%" r="4px" />
            <UiSkeleton h="22px" w="54%" r="4px" />
            <span class="take-page__lede-skel"><UiSkeleton h="16px" w="92%" r="4px" /><UiSkeleton h="16px" w="64%" r="4px" /></span>
            <UiSkeleton v-for="i in 3" :key="i" h="48px" r="12px" />
          </div>
          <div class="take-page__main">
            <UiSkeleton class="take-page__player" h="" r="14px" />
            <UiSkeleton h="16px" w="90px" r="4px" />
            <div class="take-page__take-list"><UiSkeleton v-for="i in 3" :key="i" h="51px" r="8px" /></div>
          </div>
        </div>
      </SkeletonRegion>

      <UiEmptyState v-else-if="status !== 'ready' || !take" icon="video" :title="status === 'error' ? t('recordings.loadFailed') : t('recordings.missingTitle')" :text="status === 'error' ? '' : t('recordings.missingText')">
        <UiButton to="/app/recordings">{{ t('recordings.all') }}</UiButton>
      </UiEmptyState>

      <template v-else>
        <div class="take-page__head">
          <div>
            <h1 class="take-page__title" dir="auto">{{ take.scriptTitle }}</h1>
            <p class="take-page__sub">{{ subtitle }}<span v-if="take.starred" class="take-page__star">{{ t('recordings.best') }}</span></p>
          </div>
          <div class="take-page__head-links">
            <NuxtLink v-if="take.scriptId !== 'none'" :to="`/app/scripts/${take.scriptId}`" class="take-page__link" data-testid="take-open-script">{{ t('recordings.openScript') }}</NuxtLink>
            <NuxtLink to="/app/recordings" class="take-page__link">{{ t('recordings.all') }}</NuxtLink>
          </div>
        </div>

        <div class="take-page__grid">
          <section class="take-page__side" :aria-label="t('recordings.reviewTake')">
            <template v-if="!downloaded">
              <h2 class="take-page__side-title">{{ t('recordings.reviewTake') }}</h2>
              <dl class="take-page__stats">
                <div class="take-page__stat"><dt class="take-page__stat-label">{{ t('recordings.duration') }}</dt><dd class="take-page__stat-value take-page__stat-value--lat">{{ formatDuration(take.durationMs) }}</dd></div>
                <div class="take-page__stat"><dt class="take-page__stat-label">{{ t('recordings.format') }}</dt><dd class="take-page__stat-value">{{ container }} · {{ kindLabel }}</dd></div>
              </dl>
              <TakeStorageStatus :take="take" actions detailed />
              <h3 class="take-page__place">{{ take.driveOnly ? t('uploads.driveOnlyTitle') : place === 'drive' ? t('uploads.bothTitle') : t('recordings.savedHere') }}</h3>
              <p class="ui-lede ui-lede--lg take-page__lede">{{ take.driveOnly ? t('uploads.driveOnlyLede') : endedNote || (place === 'drive' ? t('uploads.bothLede') : t('recordings.keepCopy')) }}</p>
              <UiButton block icon="download" :loading="busy" @click="download">{{ t('recordings.downloadOriginal') }}</UiButton>
              <UiButton v-if="canBackUp" block tone="secondary" icon="up" @click="uploads.enqueue(take.id)">{{ t('uploads.copyLong') }}</UiButton>
              <UiButton v-if="take.scriptId !== 'none'" block tone="secondary" :to="`/app/scripts/${take.scriptId}/record`">{{ t('recordings.recordAnother') }}</UiButton>
              <!-- Feature 005 (US5, A5): captions built in this browser from the provider's word timings. -->
              <UiButton v-if="plan.cloudSpeech" block tone="secondary" icon="file" data-testid="take-captions" @click="captionsOpen = true">{{ t('ai.captions.action') }}</UiButton>
            </template>
            <!-- 6:48 / 6:76 after the download starts -->
            <template v-else>
              <p class="ui-kicker">{{ t('nav.recordings') }}</p>
              <h2 class="take-page__side-title" role="status">{{ t('recordings.sentTitle') }}</h2>
              <p class="ui-lede ui-lede--lg take-page__lede">{{ t('recordings.sentLede') }}</p>
              <UiButton block to="/app/recordings">{{ t('recordings.all') }}</UiButton>
              <UiButton block tone="secondary" @click="downloaded = false">{{ t('library.back') }}</UiButton>
            </template>

            <div class="take-page__manage">
              <button type="button" class="take-page__link" :aria-pressed="take.starred" @click="toggleStar">
                {{ take.starred ? t('recordings.unstar') : t('recordings.star') }}
              </button>
              <button type="button" class="take-page__link take-page__link--danger" @click="confirmDelete = true">{{ t('recordings.delete') }}</button>
            </div>
          </section>

          <div class="take-page__main">
            <TakePlayer ref="player" class="take-page__player" :take="take" :src="src" :start="start" @mini="minimize" />
            <div v-if="siblings.length > 1" class="take-page__takes">
              <p class="take-page__takes-label">{{ t('recordings.takes') }}</p>
              <div class="take-page__take-list">
                <NuxtLink
                  v-for="s in siblings"
                  :key="s.id"
                  :to="`/app/recordings/${s.id}`"
                  :aria-current="s.id === take.id ? 'page' : undefined"
                  class="take-page__take"
                  replace
                >
                  <b class="take-page__take-name">{{ t('recordings.take', { n: num(s.number) }) }}<span v-if="s.starred" class="take-page__star take-page__star--sm">{{ t('recordings.best') }}</span></b>
                  <small class="take-page__take-time" dir="ltr">{{ formatDuration(s.durationMs) }}</small>
                </NuxtLink>
              </div>
            </div>
          </div>
        </div>

        <footer v-if="take.scriptId !== 'none'" class="take-page__foot">
          <NuxtLink :to="`/app/scripts/${take.scriptId}`" class="take-page__link">{{ t('studio.backToScript') }}</NuxtLink>
        </footer>
      </template>
    </main>

    <TakeDeleteDialog v-if="take" v-model:open="confirmDelete" :take="take" :busy="deleting" @confirm="remove" />
    <CaptionsDialog v-if="take && captionsOpen" v-model:open="captionsOpen" :take="take" :title="captionTitle" />
  </div>
</template>
