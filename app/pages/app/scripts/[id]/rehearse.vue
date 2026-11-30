<script setup lang="ts">
/**
 * Rehearsal (US5, T060–T066): paused / playing (6:26, 6:27; phone 6:31, 6:32), reading settings docked
 * on desktop (6:28, 6:29) or as a sheet on phones (6:33, 6:34), more controls (6:30, 6:35), recovery when
 * the reading position can't be saved (6:79 → 6:80), and the end-of-script state (G12).
 */
import type { ReadingSettings, TextDirection } from '~/services/types'

definePageMeta({ layout: 'reader' })
const { t, localeProperties } = useI18n()
const route = useRoute()
const reader = useReaderStore()
const errorText = useErrorText()
const { show } = useToast()

const id = computed(() => String(route.params.id))
useHead({ title: () => `${t('reader.title')} · ${reader.script?.title ?? ''} · tilwprompter` })

const settings = computed(() => reader.settings)
const voice = useVoiceFollow({ units: computed(() => reader.units), direction: computed(() => reader.direction), settings })
const engine = useReaderEngine({ words: computed(() => reader.paragraphWords), pauses: computed(() => reader.pauses), settings, following: voice.following })
voice.attach(engine)
const link = useLinkStore()
// Feature 007: each finished run (10 s or more) is logged as practice in the background; driven from a linked phone
// it counts as `phone`. Manual mode has no playing state, so each step is activity.
const practice = usePracticeRun({
  scriptId: () => reader.script?.id ?? null,
  playing: engine.playing,
  ended: engine.ended,
  via: () => (link.status === 'connected' ? 'phone' : 'web'),
})
watch(() => engine.paragraph.value, () => {
  if (settings.value.mode === 'manual' && reader.status === 'ready') practice.touch()
})

const uiDir = computed<'rtl' | 'ltr'>(() => (localeProperties.value.dir === 'rtl' ? 'rtl' : 'ltr'))
const reducedMotion = usePreferredReducedMotion()
const smooth = computed(() => reducedMotion.value !== 'reduce')

// ---------- load ----------
async function load() {
  await reader.load(id.value)
  engine.stop()
  engine.seek(positionToProgress(engine.timeline.value, reader.script?.lastPosition))
  // Feature 004: a phone linked to this script before a reload reconnects to the studio without a new code.
  if (reader.status === 'ready') void link.resume(id.value)
}
onMounted(load)
watch(id, load)

// ---------- settings panel ----------
const settingsOpen = ref(false)
const settingsView = ref<'main' | 'more'>('main')
const panel = ref<{ focus: () => void }>()
const settingsBtn = ref<HTMLButtonElement>()
function openSettings(view: 'main' | 'more' = 'main') {
  linkOpen.value = false
  settingsView.value = view
  settingsOpen.value = true
  nextTick(() => panel.value?.focus())
}

// ---------- feature 004: Connect phone (Figma L1, L2) ----------
const linkOpen = ref(false)
const linkPanel = ref<{ focus: () => void }>()
const linkBtn = ref<{ $el: HTMLElement }>()
function openLink() {
  settingsOpen.value = false
  linkOpen.value = true
  // Opening the panel starts the link when there isn't one for this script yet.
  if (link.status === 'idle' || (link.status === 'ended' && link.link?.scriptId !== id.value)) void link.open(id.value)
  nextTick(() => linkPanel.value?.focus())
}
function closeLink() {
  if (!linkOpen.value) return
  linkOpen.value = false
  if (link.status === 'ended') link.reset()
  nextTick(() => linkBtn.value?.$el.focus())
}
const docked = computed(() => settingsOpen.value || linkOpen.value)
// The rehearsal shows requests unless the countdown runs.
const requestQuiet = computed(() => engine.countdown.value > 0)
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
// Roles swapped: the app reads, so this page's own reader stays paused.
watch(() => link.studioIsRemote, (on) => { if (on) engine.stop() })

/** The phone drives this page through the same functions as its buttons and shortcuts (research R6). */
const player = useLinkPlayer(() => ({
  scriptId: id.value,
  apply: cmd => applyReadingCommand(cmd, {
    engine,
    settings: settings.value,
    update: updateSettings,
    ready: reader.status === 'ready' && reader.paragraphs.length > 0,
    blocked: recoveryOpen.value,
  }),
  snapshot: () => readingSnapshot({ title: reader.script?.title, paragraphs: reader.paragraphs, engine, settings: settings.value }),
  takeOver: paragraph => engine.goTo(paragraph),
}))
watch(
  () => [engine.paragraph.value, engine.playing.value, engine.ended.value, settings.value.wpm, settings.value.fontSize, settings.value.mode, reader.script?.title, reader.paragraphs.length],
  () => player.changed(),
)
function closeSettings() {
  if (!settingsOpen.value) return
  settingsOpen.value = false
  nextTick(() => settingsBtn.value?.focus())
}
function updateSettings(patch: Partial<ReadingSettings>) {
  reader.updateSettings(patch)
}
async function setDirection(d: TextDirection) {
  try {
    await reader.setDirection(d)
  } catch (e) {
    show(`${t('reader.settings.directionFailed')} ${errorText(e)}`, 'error')
  }
}
watch(() => reader.settingsError, (v) => {
  if (v) show(t('reader.settings.saveFailed'), 'error', 6000)
})

// ---------- position saving (every 5 s while playing, on pause, after stepping) ----------
const position = computed(() => progressToPosition(engine.timeline.value, engine.progress.value))
function savePosition() {
  if (reader.status !== 'ready' || !reader.paragraphs.length) return
  void reader.savePosition(position.value)
}
useIntervalFn(() => {
  if (engine.playing.value) savePosition()
}, 5000)
watch(engine.playing, (p) => {
  if (!p) savePosition()
})
watchDebounced(() => engine.paragraph.value, () => {
  if (!engine.playing.value) savePosition()
}, { debounce: 1000 })

// ---------- recovery (6:79 / 6:80) ----------
const recoveryOpen = ref(false)
const recoveryView = ref<'notice' | 'choose'>('notice')
let recoveryDismissed = false
watch(() => reader.positionError, (failed) => {
  if (!failed) {
    recoveryDismissed = false
    return
  }
  if (recoveryDismissed) return
  engine.stop()
  closeSettings()
  recoveryView.value = 'notice'
  recoveryOpen.value = true
})
function resume() {
  recoveryOpen.value = false
  recoveryDismissed = true
}
function choose(i: number) {
  engine.goTo(i)
  resume()
}
const editorPath = computed(() => `/app/scripts/${id.value}`)
function closeReader() {
  recoveryOpen.value = false
  recoveryDismissed = true
  navigateTo(editorPath.value)
}

// ---------- shortcuts (T064) ----------
useShortcuts(
  {
    toggle: () => {
      if (settings.value.mode === 'manual') engine.next()
      else engine.toggle()
    },
    escape: () => {
      if (engine.countdown.value) engine.stop()
      else if (recoveryOpen.value && recoveryView.value === 'choose') recoveryView.value = 'notice'
      else if (settingsOpen.value && settingsView.value === 'more') settingsView.value = 'main'
      else if (linkOpen.value) closeLink()
      else closeSettings()
    },
    next: () => engine.next(),
    prev: () => engine.prev(),
    faster: () => settings.value.mode === 'constant' && updateSettings({ wpm: clampWpm(settings.value.wpm + WPM_STEP) }),
    slower: () => settings.value.mode === 'constant' && updateSettings({ wpm: clampWpm(settings.value.wpm - WPM_STEP) }),
  },
  { direction: computed(() => reader.direction), enabled: computed(() => reader.status === 'ready' && !recoveryOpen.value) },
)

onBeforeRouteLeave(() => {
  engine.stop()
  savePosition()
  reader.flushSettings()
})
onBeforeUnmount(() => {
  reader.flushSettings()
})

</script>

<template>
  <div class="rehearse" :class="{ 'is-docked': docked }">
    <div class="rehearse__main">
      <header class="rehearse__top">
        <NuxtLink :to="editorPath" class="rehearse__round" :aria-label="t('library.backToScripts')">
          <UiGlyph name="back" :size="20" />
        </NuxtLink>
        <h1 class="rehearse__name" dir="auto"><UiSkeleton v-if="!reader.script && (reader.status === 'idle' || reader.status === 'loading')" tone="stage" h="22px" w="min(220px, 100%)" r="6px" inline /><template v-else>{{ reader.script?.title ?? '' }}</template></h1>
        <p class="rehearse__mode">{{ t('reader.title') }}</p>
        <div class="rehearse__link-ind">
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
        <NuxtLink :to="`/app/scripts/${id}/record`" class="rehearse__rec">{{ t('library.setupRecording') }}</NuxtLink>
        <button
          ref="settingsBtn"
          type="button"
          class="rehearse__round rehearse__round--settings"
          :aria-label="t('reader.openSettings')"
          :aria-expanded="settingsOpen"
          @click="settingsOpen ? closeSettings() : openSettings()"
        >
          <UiGlyph name="settings" :size="20" />
        </button>
      </header>

      <div class="rehearse__stage-body">
        <SkeletonRegion v-if="reader.status === 'idle' || reader.status === 'loading'" class="rehearse__surface rehearse__wait" data-testid="reader-skeleton">
          <ReaderSkeleton />
        </SkeletonRegion>
        <div v-else-if="reader.status === 'missing' || reader.status === 'error'" class="rehearse__state">
          <p class="rehearse__state-text">{{ reader.status === 'missing' ? t('editor.missingTitle') : errorText(reader.loadError) }}</p>
          <UiButton v-if="reader.status === 'error'" tone="cue" @click="load">{{ t('common.retry') }}</UiButton>
          <UiButton v-else tone="cue" to="/app/scripts">{{ t('library.backToScripts') }}</UiButton>
        </div>
        <StudioRemote v-else-if="link.studioIsRemote" class="rehearse__surface rehearse__studio-remote" />
        <ReaderSurface
          v-else
          class="rehearse__surface"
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
        >
          <div v-if="!reader.paragraphs.length" class="rehearse__overlay">
            <p class="rehearse__overlay-text">{{ t('reader.empty') }}</p>
            <UiButton tone="cue" :to="editorPath">{{ t('reader.openEditor') }}</UiButton>
          </div>
          <div v-else-if="engine.ended.value" class="rehearse__overlay rehearse__end" role="status">
            <h2 class="rehearse__end-title">{{ t('reader.end.title') }}</h2>
            <p class="rehearse__overlay-text">{{ t('reader.end.lede') }}</p>
            <div class="rehearse__end-acts">
              <UiButton tone="cue" icon="rewind" @click="engine.restart()">{{ t('reader.end.restart') }}</UiButton>
              <UiButton tone="dark" :to="`/app/scripts/${id}/record`">{{ t('library.setupRecording') }}</UiButton>
            </div>
          </div>
        </ReaderSurface>
      </div>

      <!-- The transport bar's place while the script loads, so the monitor does not grow and shrink back. -->
      <div v-if="reader.status === 'idle' || reader.status === 'loading'" class="rehearse__controls rehearse__transport-skel" aria-hidden="true">
        <span class="rehearse__t-main"><UiSkeleton tone="stage" h="44px" w="44px" r="50%" /><UiSkeleton tone="stage" h="48px" w="132px" r="12px" /><UiSkeleton tone="stage" h="44px" w="44px" r="50%" /></span>
        <span class="rehearse__t-extra"><UiSkeleton tone="stage" h="44px" w="44px" r="50%" /><UiSkeleton tone="stage" h="16px" w="90px" r="4px" /></span>
      </div>
      <ReaderControls
        v-else-if="reader.status === 'ready' && reader.paragraphs.length && !link.studioIsRemote"
        class="rehearse__controls"
        :playing="engine.playing.value"
        :counting="engine.countdown.value > 0"
        :manual="settings.mode === 'manual'"
        :wpm="settings.wpm"
        :can-prev="engine.paragraph.value > 0 || engine.ended.value"
        @toggle="engine.toggle()"
        @prev="engine.prev()"
        @next="engine.next()"
        @rewind="engine.rewind()"
        @settings="openSettings()"
      />

      <!-- 6:42 / 6:43: the countdown takes the whole stage below the header. -->
      <CountdownView
        v-if="engine.countdown.value"
        class="rehearse__countdown"
        :seconds="engine.countdown.value"
        :total="settings.countdownSec"
        :label="t('reader.startsIn')"
        :line="reader.paragraphs[engine.paragraph.value] ?? ''"
        :direction="reader.direction"
        @cancel="engine.stop()"
      />
    </div>

    <div v-if="settingsOpen" class="ui-scrim ui-scrim--stage rehearse__scrim" aria-hidden="true" @click="closeSettings" />
    <div v-if="linkOpen" class="ui-scrim ui-scrim--stage rehearse__scrim" aria-hidden="true" @click="closeLink" />
    <ConnectPanel v-if="linkOpen" ref="linkPanel" class="rehearse__side" :script-id="id" @close="closeLink" />
    <SettingsPanel
      v-if="settingsOpen"
      ref="panel"
      v-model:view="settingsView"
      class="rehearse__side"
      :settings="settings"
      :direction="reader.script?.direction ?? 'auto'"
      :ui-direction="uiDir"
      :voice-direction="reader.direction"
      @update="updateSettings"
      @direction="setDirection"
      @close="closeSettings"
    />

    <RecoveryView
      v-if="recoveryOpen"
      v-model:view="recoveryView"
      :title="reader.script?.title ?? ''"
      :paragraphs="reader.paragraphs"
      :current="engine.paragraph.value"
      @resume="resume"
      @choose="choose"
      @close="closeReader"
    />
  </div>
</template>
