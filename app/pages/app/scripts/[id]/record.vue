<script setup lang="ts">
/**
 * Recording studio (US6, T070–T076).
 * Setup: camera / audio before permission (6:38, 6:50; phone 6:40, 6:52), preview with devices
 * (6:39, 6:41) or sound check (6:51, 6:53), permission denied (6:78; desktop per G12).
 * Then the countdown (6:42 / 6:54) and the capture screen with the prompter (6:44 / 6:56).
 * Takes are saved to IndexedDB; a take that stops on its own (the plan's take length, device lost, storage full) is
 * still saved (G8). Camera and microphone are requested only from the enable button (constitution IV).
 * Feature 004 US3 (T037): a linked phone can Record and Stop through this page's own Start / Stop (Figma L5 recording
 * `286:424`); the link never stops a take by itself.
 */
import type { FinishedTake } from '~/composables/useRecorder'

definePageMeta({ layout: 'reader' })
const { t, locale } = useI18n()
const route = useRoute()
const reader = useReaderStore()
const takes = useTakesStore()
const plan = usePlanStore()
const link = useLinkStore()

// ---------- release 2: plan-based take length (R2-6) ----------
// Start waits until the plan is read (or the read failed: then the last known limit applies).
const limitMs = computed(() => recordLimitMs(plan.knownLimit('takes.max_minutes')))
const limitMinutes = computed(() => Math.round(limitMs.value / 60_000))
const proMinutes = computed(() => {
  const v = plan.plans.find(p => p.key === 'pro')?.limits.find(l => l.key === 'takes.max_minutes')?.value
  return typeof v === 'number' ? v : null
})
const minutesText = (n: number) => `${n} ${unitFor(n, 'minute', locale.value)}`
const takeLimitText = computed(() => {
  if (!Number.isFinite(limitMs.value)) return t('studio.takeNoLimit')
  const base = t('studio.takeLimitN', { time: minutesText(limitMinutes.value) })
  return !plan.isPro && proMinutes.value && proMinutes.value > limitMinutes.value
    ? `${base} · ${t('studio.takeLimitPro', { n: proMinutes.value })}`
    : base
})
const { show } = useToast()
const errorText = useErrorText()

const id = computed(() => String(route.params.id))
const editorPath = computed(() => `/app/scripts/${id.value}`)
const rehearsePath = computed(() => `/app/scripts/${id.value}/rehearse`)
useHead({ title: () => `${t('studio.setup')} · ${reader.script?.title ?? ''} · tilwprompter` })

// ---------- devices ----------
const media = useMediaDevices({
  onLost: () => {
    if (phase.value === 'setup') {
      media.stop()
      show(t('studio.deviceLost'), 'error')
    }
  },
})
const { level, history } = useLevelMeter(media.stream)
const kind = computed({
  get: () => media.kind.value,
  set: (k) => {
    if (k === media.kind.value) return
    const wasLive = media.state.value === 'ready'
    media.stop()
    media.kind.value = k
    media.state.value = 'idle'
    if (wasLive) void media.start(k)
  },
})
const live = computed(() => media.state.value === 'ready' && !!media.stream.value)
const problem = computed(() => (['denied', 'unavailable', 'error'] as const).find(s => s === media.state.value) ?? null)
const modeOptions = computed(() => [
  { value: 'video' as const, label: t('studio.video'), icon: 'video' as const },
  { value: 'audio' as const, label: t('studio.audio'), icon: 'mic' as const },
])

async function enable() {
  const ok = await media.start(kind.value)
  if (ok) void takes.refreshEstimate()
}
function closePreview() {
  media.stop()
}

// ---------- load ----------
onMounted(async () => {
  await reader.load(id.value)
  engine.seek(0)
  // Feature 004: a phone linked to this script before a reload reconnects without a new code.
  if (reader.status === 'ready') void link.resume(id.value)
  void takes.load().catch(() => {})
  if (!plan.my) void plan.load()
  if (!plan.plans.length) void plan.loadPublic().catch(() => {})
})

// ---------- prompter ----------
const settings = computed(() => reader.settings)
const voice = useVoiceFollow({ units: computed(() => reader.units), direction: computed(() => reader.direction), settings })
const engine = useReaderEngine({ words: computed(() => reader.paragraphWords), pauses: computed(() => reader.pauses), settings, following: voice.following })
voice.attach(engine)
const reducedMotion = usePreferredReducedMotion()
const smooth = computed(() => reducedMotion.value !== 'reduce')

// ---------- countdown → recording ----------
type Phase = 'setup' | 'countdown' | 'recording'
const phase = ref<Phase>('setup')
const countdown = ref(0)
let countdownTimer: ReturnType<typeof setInterval> | undefined
const saving = ref(false)

const recorder = useRecorder({ onAutoStop: take => void keep(take) })

// ---------- release 2: uploads wait while the studio counts down or records (constitution V) ----------
const uploads = useUploadsStore()
const storage = useStorageStore()
onMounted(() => !storage.status && storage.load().catch(() => {}))
const autoSync = computed(() => storage.linked && storage.syncMode === 'auto')
// With Drive backup on, "never uploaded" would not be true.
const helpNote = computed(() => t(storage.syncMode === 'off' ? 'studio.helpNote' : 'studio.helpNoteDrive'))
const lowStorageText = computed(() => Number.isFinite(limitMs.value)
  ? t('studio.lowStorage', { time: minutesText(limitMinutes.value) })
  : t('studio.lowStorageNoLimit'))
watch(phase, p => (p === 'setup' ? uploads.resume() : uploads.pause()))
onBeforeUnmount(() => uploads.resume())

function startCountdown() {
  if (!live.value || !plan.settled) return
  const sec = settings.value.countdownSec
  if (!sec) return beginTake()
  countdown.value = sec
  phase.value = 'countdown'
  countdownTimer = setInterval(() => {
    countdown.value -= 1
    if (countdown.value <= 0) {
      clearInterval(countdownTimer)
      void beginTake()
    }
  }, 1000)
}
function cancelCountdown() {
  clearInterval(countdownTimer)
  countdown.value = 0
  phase.value = 'setup'
}

async function beginTake() {
  const s = media.stream.value
  if (!s) return cancelCountdown()
  const free = await takes.refreshEstimate()
  const ok = await recorder.start(s, kind.value, free, limitMs.value)
  if (!ok) {
    phase.value = 'setup'
    show(t('studio.recordFailed'), 'error')
    return
  }
  phase.value = 'recording'
  takeStartedAt.value = new Date().toISOString()
  takeSaved.value = false
  engine.seek(0)
  if (settings.value.mode === 'constant') engine.play({ countdown: false })
}

async function stopTake() {
  if (saving.value) return
  const take = await recorder.stop('user')
  if (take) await keep(take)
}

// A failed save keeps the file here so it can still be downloaded (6:48 pattern).
const unsaved = shallowRef<{ blob: Blob; mimeType: string } | null>(null)

async function keep(take: FinishedTake) {
  engine.stop()
  // Feature 007: a take is a practice run with a recording (logged in the background, never blocking the save).
  logPractice({
    scriptId: id.value,
    startedAt: takeStartedAt.value ?? new Date(Date.now() - take.durationMs).toISOString(),
    durationMs: take.durationMs,
    recorded: true,
    via: link.status === 'connected' ? 'phone' : 'web',
  })
  saving.value = true
  try {
    if (!take.blob.size) throw new Error('empty')
    const meta = await takes.save({
      scriptId: id.value,
      scriptTitle: reader.script?.title ?? '',
      kind: kind.value,
      mimeType: take.mimeType,
      durationMs: take.durationMs,
      blob: take.blob,
      ...(take.reason === 'user' ? {} : { endedBy: take.reason }),
    })
    media.stop()
    phase.value = 'setup'
    takeSaved.value = true
    saving.value = false // stored: the phone may show "saved" now
    // Auto sync: the take starts uploading once the studio is back on setup (R2-6).
    if (autoSync.value) void uploads.enqueue(meta.id)
    const msg = take.reason === 'limit'
      ? t('studio.savedLimitN', { time: minutesText(Math.round(take.durationMs / 60_000)) })
      : take.reason === 'interrupted'
        ? t('studio.savedInterrupted')
        : take.reason === 'quota'
          ? t('studio.savedQuota')
          : t('studio.saved', { n: meta.number })
    show(msg, take.reason === 'user' ? 'success' : 'info', 7000)
    // A linked phone sees "saved" before this page hands over to the recordings list.
    await player.flush().catch(() => {})
    await navigateTo('/app/recordings')
  } catch {
    unsaved.value = { blob: take.blob, mimeType: take.mimeType }
    phase.value = 'setup'
  } finally {
    saving.value = false
  }
}
function downloadUnsaved() {
  const u = unsaved.value
  if (!u) return
  const name = takeFileName(reader.script?.title ?? '', takes.nextNumber(id.value), u.mimeType, t('studio.takeWord'))
  const url = URL.createObjectURL(u.blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
  unsaved.value = null
}

// Hidden tab or leaving mid-take: stop and keep what was captured (G8).
useEventListener(document, 'visibilitychange', () => {
  if (document.hidden && recorder.recording.value) void recorder.stop('interrupted').then(take => take && keep(take))
})
useEventListener(window, 'beforeunload', (e: BeforeUnloadEvent) => {
  if (recorder.recording.value || saving.value) e.preventDefault()
})
onBeforeRouteLeave(async () => {
  clearInterval(countdownTimer)
  if (recorder.recording.value) {
    const take = await recorder.stop('interrupted')
    if (take) await keep(take)
  }
  media.stop()
})

useShortcuts(
  {
    toggle: () => (settings.value.mode === 'manual' ? engine.next() : engine.toggle()),
    escape: () => phase.value === 'countdown' && cancelCountdown(),
    next: () => engine.next(),
    prev: () => engine.prev(),
  },
  { direction: computed(() => reader.direction), enabled: computed(() => phase.value !== 'setup') },
)

// ---------- feature 004 US3: Connect phone and phone Record / Stop (T037) ----------
const takeStartedAt = ref<string | null>(null)
const takeSaved = ref(false)
const linkOpen = ref(false)
const linkPanel = ref<{ focus: () => void }>()
const linkBtn = ref<{ $el: HTMLElement }>()
function openLink() {
  linkOpen.value = true
  if (link.status === 'idle' || (link.status === 'ended' && link.link?.scriptId !== id.value)) void link.open(id.value)
  nextTick(() => linkPanel.value?.focus())
}
function closeLink() {
  if (!linkOpen.value) return
  linkOpen.value = false
  if (link.status === 'ended') link.reset()
  nextTick(() => linkBtn.value?.$el.focus())
}
// Shortcuts are off during setup, so the panel listens for Esc itself.
useEventListener(document, 'keydown', (e: KeyboardEvent) => {
  if (e.key === 'Escape' && linkOpen.value) closeLink()
})
// Requests wait in the panel during a countdown or a take (research R13); the setup page is the only one showing them.
const requestQuiet = computed(() => phase.value !== 'setup')
// ---------- feature 004 US4: requests (Figma L3) and the studio as remote (L7) ----------
const linkRequest = computed(() => {
  if (linkOpen.value || requestQuiet.value) return null
  if (link.pendingRemote) return { kind: 'remote' as const, name: link.pendingRemote.name, expiresAt: null }
  const rr = link.state?.roleRequest
  return rr ? { kind: 'roles' as const, player: rr.player, expiresAt: rr.expiresAt } : null
})
const linkBadge = computed(() => !!link.pendingRemote || !!link.state?.roleRequest)
function acceptRequest() {
  if (linkRequest.value?.kind === 'remote') void link.acceptRemote().then((ok) => { if (!ok) openLink() })
  else void link.answerRoles(true)
}
function declineRequest() {
  if (linkRequest.value?.kind === 'remote') void link.declineRemote()
  else void link.answerRoles(false)
}

const scriptReady = computed(() => reader.status === 'ready' && reader.paragraphs.length > 0)
const player = useLinkPlayer(() => ({
  scriptId: id.value,
  apply: cmd => (cmd.type === 'recordStart' || cmd.type === 'recordStop')
    ? applyRecordCommand(cmd, {
        phase: phase.value,
        devicesOn: live.value,
        // A take that failed to save waits in its download dialog: nothing new starts until it is dealt with here.
        saving: saving.value || !!unsaved.value,
        ready: scriptReady.value,
        start: () => { takeSaved.value = false; startCountdown() },
        stop: () => void stopTake(),
        cancelCountdown,
      })
    : applyReadingCommand(cmd, {
        engine,
        settings: settings.value,
        update: patch => reader.updateSettings(patch),
        ready: scriptReady.value,
        // The prompter is on screen only while a take runs.
        blocked: phase.value !== 'recording',
      }),
  snapshot: () => readingSnapshot({
    title: reader.script?.title,
    paragraphs: reader.paragraphs,
    engine,
    settings: settings.value,
    recording: recordingState({
      phase: phase.value, devicesOn: live.value, saving: saving.value, saved: takeSaved.value,
      failed: !!unsaved.value, startedAt: takeStartedAt.value,
    }),
  }),
}))
watch(
  () => [phase.value, saving.value, live.value, takeSaved.value, !!unsaved.value, engine.paragraph.value, engine.playing.value,
    settings.value.wpm, settings.value.fontSize, reader.script?.title, reader.paragraphs.length],
  () => player.changed(),
)

// ---------- permission help ----------
const helpOpen = ref(false)

const heading = computed(() => {
  if (problem.value === 'denied') return kind.value === 'video' ? t('studio.deniedVideo') : t('studio.deniedAudio')
  if (problem.value) return t('studio.problemTitle')
  return kind.value === 'video' ? t('studio.videoHeading') : t('studio.audioHeading')
})
const lede = computed(() => {
  if (problem.value === 'denied') return t('studio.deniedLede')
  if (problem.value === 'unavailable') return media.supported.value ? t('studio.unavailable') : t('studio.unsupported')
  if (problem.value === 'error') return t('studio.errorGeneric')
  if (live.value) return kind.value === 'video' ? t('studio.videoReady') : t('studio.audioReady')
  return kind.value === 'video' ? t('studio.videoLede') : t('studio.audioLede')
})
const firstLine = computed(() => reader.paragraphs[0] ?? '')
</script>

<template>
  <!-- Countdown (6:42 / 6:54) -->
  <div v-if="phase === 'countdown'" class="rec-page rec-page--countdown">
    <header class="rec-page__mast rec-page__mast--stage">
      <span class="rec-page__brand"><BrandSignature surface="stage" :width="143" /></span>
      <p class="rec-page__mast-title" dir="auto">{{ reader.script?.title }}</p>
    </header>
    <CountdownView
      :seconds="countdown"
      :total="settings.countdownSec"
      :label="t('studio.startsIn')"
      :line="firstLine"
      :direction="reader.direction"
      @cancel="cancelCountdown"
    />
  </div>

  <!-- Recording (6:44 / 6:56) -->
  <RecordingView
    v-else-if="phase === 'recording'"
    :title="reader.script?.title ?? ''"
    :kind="kind"
    :stream="media.stream.value"
    :elapsed-ms="recorder.elapsedMs.value"
    :limit-ms="limitMs"
    :level="level"
    :saving="saving"
    :paragraphs="reader.paragraphs"
    :units="reader.units"
    :hold-at="engine.holdAt.value"
    :said-word="voice.said.value"
    :timeline="engine.timeline.value"
    :progress="engine.progress.value"
    :paragraph="engine.paragraph.value"
    :direction="reader.direction"
    :settings="settings"
    :smooth="smooth"
    @stop="stopTake"
  />

  <!-- Setup (6:38 / 6:39 / 6:50 / 6:51, phone 6:40 / 6:41, denied 6:78) -->
  <div v-else class="rec-page rec-page--setup">
    <header class="rec-page__mast">
      <NuxtLink to="/app/scripts" class="rec-page__brand" :aria-label="t('nav.scripts')"><BrandSignature :width="143" /></NuxtLink>
      <p class="rec-page__mast-title">{{ t('studio.title') }}</p>
      <h1 class="rec-page__phone-title">{{ t('studio.setup') }}</h1>
      <div class="rec-page__link-ind">
        <LinkIndicator
          ref="linkBtn"
          :status="link.status"
          :badge="linkBadge"
          :expanded="linkOpen"
          @open="linkOpen ? closeLink() : openLink()"
        />
        <LinkRequest
          v-if="linkRequest"
          :kind="linkRequest.kind"
          :name="linkRequest.kind === 'remote' ? linkRequest.name : undefined"
          :player="linkRequest.kind === 'roles' ? linkRequest.player : undefined"
          :expires-at="linkRequest.expiresAt"
          @accept="acceptRequest"
          @decline="declineRequest"
        />
      </div>
      <NuxtLink :to="editorPath" class="rec-page__round" :aria-label="t('studio.backToScript')"><UiGlyph name="back" :size="20" /></NuxtLink>
    </header>
    <div v-if="linkOpen" class="ui-scrim ui-scrim--stage" aria-hidden="true" @click="closeLink" />
    <ConnectPanel v-if="linkOpen" ref="linkPanel" class="rec-page__link-side" :script-id="id" :busy="phase !== 'setup' || saving" @close="closeLink" />

    <main v-if="link.studioIsRemote" class="rec-page__wrap">
      <StudioRemote />
    </main>
    <main v-else class="rec-page__wrap">
      <div class="rec-page__head">
        <h1 class="rec-page__title">{{ t('studio.setup') }}</h1>
        <NuxtLink :to="editorPath" class="rec-page__link">{{ t('studio.backToScript') }}</NuxtLink>
      </div>

      <UiBanner v-if="takes.lowStorage" tone="info" class="rec-page__low">{{ lowStorageText }}</UiBanner>
      <UiBanner v-if="reader.status === 'error' || reader.status === 'missing'" tone="error" class="rec-page__low">
        {{ reader.status === 'missing' ? t('editor.missingTitle') : errorText(reader.loadError) }}
      </UiBanner>

      <div class="rec-page__grid">
        <section class="rec-page__side" :aria-label="t('studio.setup')">
          <div class="rec-page__type">
            <p class="rec-page__label">{{ t('studio.type') }}</p>
            <div class="rec-page__modes" role="radiogroup" :aria-label="t('studio.type')">
              <button
                v-for="o in modeOptions"
                :key="o.value"
                type="button"
                class="rec-page__mode"
                role="radio"
                :aria-checked="kind === o.value"
                :disabled="media.state.value === 'requesting'"
                @click="kind = o.value"
              >
                <UiGlyph :name="o.icon" :size="19" />{{ o.label }}
              </button>
            </div>
          </div>

          <div v-if="live" class="rec-page__devices">
            <p class="rec-page__label">{{ t('studio.devices') }}</p>
            <DeviceSelect
              :model-value="media.micId.value"
              :label="t('studio.mic')"
              icon="mic"
              :devices="media.mics.value"
              :fallback="t('studio.defaultMic')"
              @update:model-value="media.selectMic"
            />
            <DeviceSelect
              v-if="kind === 'video'"
              :model-value="media.camId.value"
              :label="t('studio.cam')"
              icon="video"
              :devices="media.cams.value"
              :fallback="t('studio.defaultCam')"
              @update:model-value="media.selectCam"
            />
          </div>

          <VoiceFollowSetting v-if="settings.mode === 'constant'" class="rec-page__voice" :direction="reader.direction" />

          <div class="rec-page__ask">
            <h2 v-if="!live" class="rec-page__ask-title">{{ heading }}</h2>
            <p class="rec-page__lede">{{ lede }}</p>
            <template v-if="live">
              <UiButton block :loading="!plan.settled" :disabled="reader.status !== 'ready' || !reader.paragraphs.length || !plan.settled" @click="startCountdown">{{ t('studio.start') }}</UiButton>
              <button type="button" class="rec-page__link" @click="closePreview">{{ t('studio.closePreview') }}</button>
            </template>
            <template v-else-if="problem === 'denied'">
              <UiButton block @click="enable">{{ t('studio.retry') }}</UiButton>
              <UiButton block tone="secondary" :to="rehearsePath">{{ t('studio.continueRehearsal') }}</UiButton>
              <button type="button" class="rec-page__link" @click="helpOpen = true">{{ t('studio.permissionHelp') }}</button>
            </template>
            <template v-else>
              <UiButton block :loading="media.state.value === 'requesting'" :disabled="problem === 'unavailable' && !media.supported.value" @click="enable">
                {{ problem ? t('studio.retry') : kind === 'video' ? t('studio.enableVideo') : t('studio.enableAudio') }}
              </UiButton>
              <button type="button" class="rec-page__link" @click="helpOpen = true">{{ t('studio.permissionHelp') }}</button>
            </template>
          </div>
        </section>

        <div class="rec-page__preview">
          <Viewfinder class="rec-page__vf" :kind="kind" :stream="media.stream.value" :level="level" :history="history" />
          <div class="rec-page__script">
            <span class="rec-page__script-name"><UiGlyph name="file" :size="20" /><UiSkeleton v-if="!reader.script && (reader.status === 'idle' || reader.status === 'loading')" h="18px" w="180px" r="4px" inline /><span v-else dir="auto">{{ reader.script?.title }}</span></span>
            <NuxtLink to="/app/scripts" class="rec-page__link rec-page__link--sm">{{ t('studio.changeScript') }}</NuxtLink>
          </div>
        </div>
      </div>

      <footer class="rec-page__foot">
        <NuxtLink :to="rehearsePath" class="rec-page__link">{{ t('studio.practise') }}</NuxtLink>
        <p class="rec-page__foot-text">{{ takeLimitText }}<template v-if="autoSync"><br><span>{{ t('studio.autoSyncHint') }}</span></template></p>
      </footer>
    </main>

    <UiDialog v-model:open="helpOpen" :title="t('studio.helpTitle')">
      <ol class="rec-page__steps">
        <li>{{ t('studio.helpStep1') }}</li>
        <li>{{ t('studio.helpStep2') }}</li>
        <li>{{ t('studio.helpStep3') }}</li>
      </ol>
      <p>{{ helpNote }}</p>
      <template #actions>
        <UiButton @click="helpOpen = false; enable()">{{ t('studio.retry') }}</UiButton>
        <UiButton tone="secondary" @click="helpOpen = false">{{ t('library.back') }}</UiButton>
      </template>
    </UiDialog>

    <UiDialog :open="!!unsaved" :title="t('studio.saveFailedTitle')" :dismissible="false">
      <p>{{ t('studio.saveFailed') }}</p>
      <template #actions>
        <UiButton icon="download" @click="downloadUnsaved">{{ t('studio.downloadNow') }}</UiButton>
      </template>
    </UiDialog>
  </div>
</template>
