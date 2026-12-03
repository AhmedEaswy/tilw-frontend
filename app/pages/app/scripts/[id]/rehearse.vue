<script setup lang="ts">
/**
 * Rehearsal (US5, T060–T066): paused / playing (6:26, 6:27; phone 6:31, 6:32), reading settings docked
 * on desktop (6:28, 6:29) or as a sheet on phones (6:33, 6:34), more controls (6:30, 6:35), recovery when
 * the reading position can't be saved (6:79 → 6:80), and the end-of-script state (G12).
 * Loading, position saving and recovery live in useRehearsalSession; the Connect phone panel in useStudioLink.
 */
definePageMeta({ layout: 'reader' })
const { t, localeProperties } = useI18n()
const route = useRoute()

const id = computed(() => String(route.params.id))
const editorPath = computed(() => `/app/scripts/${id.value}`)
const recordPath = computed(() => `/app/scripts/${id.value}/record`)
const studio = useStudioReader()
const { reader, settings, voice, engine, smooth, scriptReady } = studio
useHead({ title: () => `${t('reader.title')} · ${reader.script?.title ?? ''} · tilwprompter` })
const uiDir = computed<'rtl' | 'ltr'>(() => (localeProperties.value.dir === 'rtl' ? 'rtl' : 'ltr'))

const session = useRehearsalSession({ scriptId: id, studio, onRecovery: () => closeSettings() })
const { updateSettings, recoveryOpen, recoveryView } = session

// ---------- feature 008: the floating window (app-wide session, see useFloatingSession) ----------
const floating = useFloatingSession()
const floatSupported = ref(false)
onMounted(() => (floatSupported.value = floatingSupported()))
const { floatingOn } = usePublicSettings()
/** This script is reading in the floating window: the stage says so and the window's engine is the live one. */
const floatHere = computed(() => !!floating.value?.active.value && floating.value.scriptId.value === id.value)
/** The engine the phone remote and the page's state follow. */
const liveEngine = computed(() => (floatHere.value ? floating.value!.engine : engine))
async function openFloat() {
  const s = floating.value
  if (!s) return
  if (floatHere.value) return s.float.win.value?.focus()
  closeSettings()
  const from = engine.progress.value
  engine.stop()
  await s.start(id.value, { from })
}
/** Bring back: close the window and carry on here from where it stopped. */
function bringBack() {
  const s = floating.value
  if (!s) return
  engine.seek(s.end())
}

// ---------- settings panel (docked on desktop, a sheet on phones) ----------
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
function closeSettings() {
  if (!settingsOpen.value) return
  settingsOpen.value = false
  nextTick(() => settingsBtn.value?.focus())
}

// ---------- feature 004: Connect phone (Figma L1, L2), requests (L3) and the studio as remote (L7) ----------
// The rehearsal shows requests unless the countdown runs.
const studioLink = useStudioLink({
  scriptId: id,
  quiet: () => engine.countdown.value > 0,
  beforeOpen: () => (settingsOpen.value = false),
})
const { link, open: linkOpen, panel: linkPanel, button: linkBtn, closeLink } = studioLink
const docked = computed(() => settingsOpen.value || linkOpen.value)

/** The phone drives this page through the same functions as its buttons and shortcuts (research R6). */
const player = useLinkPlayer(() => ({
  scriptId: id.value,
  apply: cmd => applyReadingCommand(cmd, {
    engine: liveEngine.value,
    settings: settings.value,
    update: updateSettings,
    ready: scriptReady.value,
    blocked: recoveryOpen.value,
  }),
  snapshot: () => readingSnapshot({ title: reader.script?.title, paragraphs: reader.paragraphs, units: reader.units, engine: liveEngine.value, settings: settings.value }),
  takeOver: paragraph => liveEngine.value.goTo(paragraph),
}))
watch(
  // The phrase index too: the phone's preview follows the phrase the stage highlights.
  () => [liveEngine.value.paragraph.value, phraseAt(reader.units, liveEngine.value.progress.value)?.index, liveEngine.value.playing.value, liveEngine.value.ended.value, settings.value.wpm, settings.value.fontSize, settings.value.mode, reader.script?.title, reader.paragraphs.length],
  () => player.changed(),
)

// ---------- shortcuts (T064) ----------
studio.useReadingKeys(
  {
    escape: () => {
      if (engine.countdown.value) engine.stop()
      else if (recoveryOpen.value && recoveryView.value === 'choose') recoveryView.value = 'notice'
      else if (settingsOpen.value && settingsView.value === 'more') settingsView.value = 'main'
      else if (linkOpen.value) closeLink()
      else closeSettings()
    },
    faster: () => settings.value.mode === 'constant' && updateSettings({ wpm: clampWpm(settings.value.wpm + WPM_STEP) }),
    slower: () => settings.value.mode === 'constant' && updateSettings({ wpm: clampWpm(settings.value.wpm - WPM_STEP) }),
  },
  computed(() => reader.status === 'ready' && !recoveryOpen.value && !floatHere.value),
)
</script>

<template>
  <div class="rehearse" :class="{ 'is-docked': docked }">
    <div class="rehearse__main">
      <header class="rehearse__top">
        <div class="rehearse__start">
          <NuxtLink :to="editorPath" class="rehearse__round" :aria-label="t('library.backToScripts')">
            <UiGlyph name="back" :size="20" />
          </NuxtLink>
          <h1 class="rehearse__name" dir="auto"><UiSkeleton v-if="!reader.script && (reader.status === 'idle' || reader.status === 'loading')" tone="stage" h="22px" w="min(220px, 100%)" r="6px" inline /><template v-else>{{ reader.script?.title ?? '' }}</template></h1>
        </div>
        <StudioModeSwitch class="rehearse__modes" :script-id="id" current="rehearse" />
        <!-- Phones have no room for the switch: recording is a button there. -->
        <NuxtLink :to="recordPath" replace class="rehearse__round rehearse__rec" :aria-label="t('library.setupRecording')" :title="t('library.setupRecording')"><UiGlyph name="video" :size="20" /></NuxtLink>
        <div class="tool-group rehearse__tools">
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
          <button
            v-if="floatSupported && floatingOn && scriptReady"
            type="button"
            class="tool-group__btn rehearse__float"
            :class="{ 'is-on': floatHere }"
            :aria-label="t('reader.float.open')"
            :aria-pressed="floatHere"
            :title="t('reader.float.open')"
            @click="openFloat"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" /><rect x="12" y="11" width="7" height="6" rx="1" fill="currentColor" stroke="none" /></svg>
          </button>
          <button
            ref="settingsBtn"
            type="button"
            class="tool-group__btn"
            :aria-label="t('reader.openSettings')"
            :aria-expanded="settingsOpen"
            @click="settingsOpen ? closeSettings() : openSettings()"
          >
            <UiGlyph name="settings" :size="20" />
          </button>
        </div>
      </header>

      <RehearseStage
        :engine="engine"
        :said-word="voice.said.value"
        :smooth="smooth"
        :remote="link.studioIsRemote"
        :editor-path="editorPath"
        :record-path="recordPath"
        :floating="floatHere"
        @retry="session.load"
        @bring-back="bringBack"
      />

      <RehearseTransport
        v-if="!floatHere"
        :engine="engine"
        :remote="link.studioIsRemote"
        :listening="voice.listening.value"
        :heard-at="voice.heardAt.value"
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
      @direction="session.setDirection"
      @close="closeSettings"
    />

    <RecoveryView
      v-if="recoveryOpen"
      v-model:view="recoveryView"
      :title="reader.script?.title ?? ''"
      :paragraphs="reader.paragraphs"
      :current="engine.paragraph.value"
      @resume="session.resume"
      @choose="session.choose"
      @close="session.closeReader(editorPath)"
    />
  </div>
</template>
