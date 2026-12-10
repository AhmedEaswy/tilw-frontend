<script setup lang="ts">
/**
 * Recording studio (US6, T070–T076).
 * Setup: camera / audio before permission (6:38, 6:50; phone 6:40, 6:52), preview with devices
 * (6:39, 6:41) or sound check (6:51, 6:53), permission denied (6:78; desktop per G12).
 * Then the countdown (6:42 / 6:54) and the capture screen with the prompter (6:44 / 6:56).
 * The take cycle lives in useRecordSession, devices in useRecordDevices, the plan's take length in useTakeLimit.
 * Feature 004 US3 (T037): a linked phone can Record and Stop through this page's own Start / Stop (Figma L5 recording
 * `286:424`); the link never stops a take by itself.
 * Spec 011: sources are layers (screen, camera, microphone, screen audio). With the screen shared, the take records the
 * merged picture and the script moves to the floating prompter, opened by Start.
 */
definePageMeta({ layout: 'reader' })
const { t } = useI18n()
const route = useRoute()
const takes = useTakesStore()
const errorText = useErrorText()

const id = computed(() => String(route.params.id))
const editorPath = computed(() => `/app/scripts/${id.value}`)
const rehearsePath = computed(() => `/app/scripts/${id.value}/rehearse`)

const { reader, settings, voice, engine, smooth, scriptReady, useReadingKeys } = useStudioReader()
useHead({ title: () => `${t('studio.setup')} · ${reader.script?.title ?? ''} · tilwprompter` })
const { plan, limitMs, minutesText, takeLimitText, lowStorageText } = useTakeLimit()
const devices = useRecordDevices({ inSetup: () => phase.value === 'setup' })
const { media, kind, live } = devices
const { show } = useToast()

// ---------- spec 011: screen share + camera ----------
const floating = useFloatingSession()
/** This take records the shared screen (decided when it begins). */
const screenTaking = ref(false)
const screen = useScreenTake({
  media, kind, live,
  onShareEnded: () => {
    // The browser's "Stop sharing" during a take ends it and keeps what was captured.
    if (phase.value === 'recording' && screenTaking.value) void stopTake()
    else show(t('studio.share.ended'), 'info')
  },
})
/** Something to record: the devices are live, or a screen is shared without them. */
const canRecord = computed(() => live.value || (screen.screenOn.value && !screen.cameraOn.value && !screen.micOn.value))

const session = useRecordSession({
  scriptId: id, media, kind, live: canRecord, engine, settings, limitMs, minutesText,
  afterSave: () => player.flush(),
  takeSource: () => {
    screenTaking.value = screen.screenOn.value
    if (!screenTaking.value) return null
    const f = floating.value
    return { ...screen.recording(), engine: f?.active.value ? f.engine : engine }
  },
  keepWhenHidden: () => screenTaking.value,
})
const { phase, countdown, saving, takeSaved, unsaved, recorder, startCountdown, cancelCountdown, stopTake } = session

/** Start (a click): a screen take first opens the floating prompter, which needs this click. */
async function onStart() {
  takeSaved.value = false
  const f = floating.value
  if (screen.screenOn.value && f?.float.supported.value) {
    const ok = await f.start(id.value, { from: 0 })
    // The record bar moves into the window for the take (spec 011).
    if (ok) f.recording.value = true
  }
  startCountdown()
}
// The take is over (saved, failed or cancelled): the floating prompter closes with it.
watch(phase, (p, prev) => {
  if (p !== 'setup' || prev === 'setup') return
  const f = floating.value
  // Also after a cancelled countdown: Start opened the window before the take began.
  if (f?.recording.value) {
    f.recording.value = false
    f.end()
  }
  screenTaking.value = false
  screen.reset()
})

// ---------- load ----------
onMounted(async () => {
  // Feature 008: the recording studio reads the script itself, so a floating window ends here (its place is saved).
  const floating = useFloatingSession().value
  if (floating?.active.value) floating.end()
  await reader.load(id.value)
  engine.seek(0)
  // Feature 004: a phone linked to this script before a reload reconnects without a new code.
  if (reader.status === 'ready') void link.resume(id.value)
  void takes.load().catch(() => {})
  if (!plan.my) void plan.load()
  if (!plan.plans.length) void plan.loadPublic().catch(() => {})
})

useReadingKeys(
  { escape: () => phase.value === 'countdown' && cancelCountdown() },
  computed(() => phase.value !== 'setup'),
)

// ---------- feature 004 US3/US4: Connect phone, requests and phone Record / Stop (T037) ----------
// Requests wait in the panel during a countdown or a take (research R13); the setup page is the only one showing them.
const studioLink = useStudioLink({ scriptId: id, quiet: () => phase.value !== 'setup' })
const { link, open: linkOpen, panel: linkPanel, button: linkBtn, closeLink } = studioLink
// Shortcuts are off during setup, so the panel listens for Esc itself.
useEventListener(document, 'keydown', (e: KeyboardEvent) => {
  if (e.key === 'Escape' && linkOpen.value) closeLink()
})

const player = useLinkPlayer(() => ({
  scriptId: id.value,
  apply: cmd => (cmd.type === 'recordStart' || cmd.type === 'recordStop')
    ? applyRecordCommand(cmd, {
        phase: phase.value,
        devicesOn: live.value,
        // A take that failed to save waits in its download dialog: nothing new starts until it is dealt with here.
        saving: saving.value || !!unsaved.value,
        ready: scriptReady.value,
        start: () => void onStart(),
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
    units: reader.units,
    engine,
    settings: settings.value,
    recording: recordingState({
      phase: phase.value, devicesOn: live.value, saving: saving.value, saved: takeSaved.value,
      failed: !!unsaved.value, startedAt: session.takeStartedAt.value,
    }),
  }),
}))
watch(
  () => [phase.value, saving.value, live.value, takeSaved.value, !!unsaved.value, engine.paragraph.value, phraseAt(reader.units, engine.progress.value)?.index, engine.playing.value,
    settings.value.wpm, settings.value.fontSize, reader.script?.title, reader.paragraphs.length],
  () => player.changed(),
)

// ---------- choose a text: the setup moves to the picked script ----------
const chooseOpen = ref(false)
function chooseText(s: { id: string }) {
  void navigateTo(`/app/scripts/${s.id}/record`, { replace: true })
}

// ---------- permission help ----------
const helpOpen = ref(false)
const scriptLoading = computed(() => !reader.script && (reader.status === 'idle' || reader.status === 'loading'))
</script>

<template>
  <!-- Countdown (6:42 / 6:54) -->
  <RecordCountdown
    v-if="phase === 'countdown'"
    :title="reader.script?.title"
    :seconds="countdown"
    :total="settings.countdownSec"
    :line="reader.paragraphs[0] ?? ''"
    :direction="reader.direction"
    @cancel="cancelCountdown"
  />

  <!-- Recording a screen (spec 011) -->
  <ScreenTakeView
    v-else-if="phase === 'recording' && screenTaking"
    :title="reader.script?.title ?? ''"
    :stream="screen.compositor.output.value"
    :elapsed-ms="recorder.elapsedMs.value"
    :limit-ms="limitMs"
    :paused="recorder.paused.value"
    :saving="saving"
    :take="screen"
    :session="floating"
    @pause="recorder.togglePause()"
    @stop="stopTake"
  />

  <!-- Recording (6:44 / 6:56) -->
  <RecordingView
    v-else-if="phase === 'recording'"
    :title="reader.script?.title ?? ''"
    :kind="kind"
    :stream="media.stream.value"
    :elapsed-ms="recorder.elapsedMs.value"
    :limit-ms="limitMs"
    :level="devices.level.value"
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
    <header class="rec-page__mast rec-page__mast--setup">
      <NuxtLink to="/app/scripts" class="rec-page__brand" :aria-label="t('nav.scripts')"><LogoMotion motion="pen" layout="signature" :width="200" :every="8" hover="blink" /></NuxtLink>
      <h1 class="visually-hidden rec-page__phone-title">{{ t('studio.setup') }}</h1>
      <StudioModeSwitch class="rec-page__modes" :script-id="id" current="record" surface="light" />
      <div class="tool-group tool-group--light rec-page__tools">
        <StudioLinkCorner
          ref="linkBtn"
          :status="link.status"
          :badge="studioLink.badge.value"
          :expanded="linkOpen"
          :request="studioLink.request.value"
          @toggle="studioLink.toggleLink"
          @accept="studioLink.acceptRequest"
          @decline="studioLink.declineRequest"
        />
        <NuxtLink :to="editorPath" class="tool-group__btn" :aria-label="t('studio.backToScript')" :title="t('studio.backToScript')"><UiGlyph name="back" :size="20" /></NuxtLink>
      </div>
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
        <RecordSetupPanel
          :take="screen"
          :requesting="devices.requesting.value"
          :live="live"
          :mic-id="media.micId.value"
          :cam-id="media.camId.value"
          :mics="media.mics.value"
          :cams="media.cams.value"
          :show-voice="settings.mode === 'constant'"
          :direction="reader.direction"
          @select-mic="media.selectMic"
          @select-cam="media.selectCam"
        />
        <RecordPreview
          :kind="kind"
          :composite="screen.screenOn.value ? screen.compositor.output.value : null"
          :stream="media.stream.value"
          :level="devices.level.value"
          :history="devices.history.value"
          :title="reader.script?.title"
          :loading="scriptLoading"
          :take="screen"
          @choose-text="chooseOpen = true"
        >
          <RecordAsk
            :take="screen"
            :requesting="devices.requesting.value"
            :live="live"
            :problem="devices.problem.value"
            :supported="media.supported.value"
            :heading="devices.copy.value.heading"
            :lede="devices.copy.value.lede"
            :plan-settled="plan.settled"
            :can-start="scriptReady"
            :rehearse-path="rehearsePath"
            @enable="devices.enable"
            @start="onStart"
            @close-preview="devices.closePreview"
            @help="helpOpen = true"
          />
        </RecordPreview>
      </div>

      <footer class="rec-page__foot">
        <NuxtLink :to="rehearsePath" class="rec-page__link">{{ t('studio.practise') }}</NuxtLink>
        <p class="rec-page__foot-text">{{ takeLimitText }}<template v-if="session.autoSync.value"><br><span>{{ t('studio.autoSyncHint') }}</span></template></p>
      </footer>
    </main>

    <ScriptPickerDialog v-model:open="chooseOpen" :title="t('studio.chooseTextTitle')" :current-id="id" @pick="chooseText" />
    <RecordDialogs
      v-model:help-open="helpOpen"
      :help-note="session.helpNote.value"
      :unsaved="!!unsaved"
      @retry="devices.enable"
      @download="session.downloadUnsaved"
    />
  </div>
</template>
