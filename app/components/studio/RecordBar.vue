<script setup lang="ts">
/**
 * Spec 011: the record bar of a screen take, always one row. It lives in the floating prompter's window (a native,
 * always-on-top window), at the bottom, and carries the prompter's actions too (from the start, previous, play /
 * pause, next, the "Visible when sharing" note and the reading settings), so the window keeps only the text.
 *
 * "tab" is only the fallback for a take whose floating window couldn't open or was closed: the bar then sits at the
 * bottom of the studio tab, so the take can still be paused and stopped.
 *
 * Sources switched here only show or hide them in the picture (they stay connected, so no new browser prompt). Pause
 * recording is the soft-red square button next to Stop, so it can't be mistaken for the prompter's round play / pause.
 */
const props = defineProps<{
  placement: 'tab' | 'dock'
  elapsedMs: number
  paused: boolean
  saving: boolean
  screenShown: boolean
  cameraShown: boolean
  cameraAvailable: boolean
  micOn: boolean
  screenAudioOn: boolean
  screenAudioAvailable: boolean
  opacity: number
  // the prompter's actions (dock only)
  playing?: boolean
  manual?: boolean
  shareOpen?: boolean
  menuOpen?: boolean
}>()
const emit = defineEmits<{
  toggleScreen: []
  toggleCamera: []
  toggleMic: []
  toggleScreenAudio: []
  pause: []
  stop: []
  rewind: []
  prev: []
  play: []
  next: []
  share: []
  settings: []
}>()
const { t } = useI18n()

const docked = computed(() => props.placement === 'dock')
const narrow = useMediaQuery('(max-width: 560px)')
/** Sources fold into one button with a count where the row is short of room. */
const fold = computed(() => docked.value || narrow.value)
const sourcesOpen = ref(false)

const sources = computed(() => [
  { key: 'screen' as const, icon: 'screen' as const, label: t('studio.share.screen'), on: props.screenShown, show: true, click: () => emit('toggleScreen') },
  { key: 'camera' as const, icon: 'camera' as const, label: t('studio.share.camera'), on: props.cameraShown, show: props.cameraAvailable, click: () => emit('toggleCamera') },
  { key: 'mic' as const, icon: 'mic' as const, label: t('studio.share.mic'), on: props.micOn, show: true, click: () => emit('toggleMic') },
  { key: 'audio' as const, icon: 'speaker' as const, label: t('studio.share.screenAudio'), on: props.screenAudioOn, show: props.screenAudioAvailable, click: () => emit('toggleScreenAudio') },
].filter(s => s.show))
const onCount = computed(() => sources.value.filter(s => s.on).length)

// ---------- opacity (tab fallback only): docked, the floating window fades its whole content, bar included ----------
const awake = ref(false)
let sleepTimer: ReturnType<typeof setTimeout> | undefined
function wake() {
  awake.value = true
  clearTimeout(sleepTimer)
  sleepTimer = setTimeout(() => (awake.value = false), 2500)
}
const barStyle = computed(() => (docked.value ? {} : { opacity: awake.value || sourcesOpen.value ? 1 : props.opacity / 100 }))
onBeforeUnmount(() => clearTimeout(sleepTimer))
</script>

<template>
  <div
    class="rec-bar"
    :class="[`rec-bar--${placement}`, { 'is-fold': fold }]"
    :style="barStyle"
    role="toolbar"
    :aria-label="t('studio.bar.label')"
    @pointerdown="wake"
    @pointermove="wake"
    @focusin="wake"
  >
    <span class="rec-bar__time" :class="{ 'is-paused': paused }" role="status">
      <StudioIcon v-if="paused" name="pause" :size="12" />
      <i v-else class="rec-bar__tally" aria-hidden="true" />
      <span class="visually-hidden">{{ paused ? t('studio.bar.paused') : t('studio.recordingNow') }}</span>
      <span dir="ltr">{{ formatDuration(elapsedMs) }}</span>
    </span>

    <template v-if="docked">
      <span class="rec-bar__sep" aria-hidden="true" />
      <button type="button" class="rec-bar__btn rec-bar__rewind" :aria-label="t('reader.rewind')" @click="emit('rewind')"><UiGlyph name="rewind" :size="17" /></button>
      <button type="button" class="rec-bar__btn" :aria-label="t('reader.prev')" @click="emit('prev')"><UiGlyph name="prev" :size="16" /></button>
      <button
        type="button"
        class="rec-bar__play"
        :aria-label="manual ? t('reader.next') : playing ? t('reader.pause') : t('reader.play')"
        :aria-pressed="manual ? undefined : playing"
        @click="emit('play')"
      ><UiGlyph :name="manual ? 'next' : playing ? 'pause' : 'play'" :size="17" /></button>
      <button type="button" class="rec-bar__btn" :aria-label="t('reader.next')" @click="emit('next')"><UiGlyph name="next" :size="16" /></button>
    </template>

    <span class="rec-bar__sep" aria-hidden="true" />
    <template v-if="!fold">
      <button
        v-for="s in sources"
        :key="s.key"
        type="button"
        class="rec-bar__btn rec-bar__src"
        :aria-pressed="s.on"
        :aria-label="s.label"
        :title="s.label"
        @click="s.click"
      ><StudioIcon :name="s.icon" :size="17" /></button>
    </template>
    <template v-else>
      <button
        v-if="docked"
        type="button"
        class="rec-bar__btn"
        :class="{ 'is-on': shareOpen }"
        :aria-expanded="shareOpen"
        :aria-label="t('reader.float.share.visible')"
        :title="t('reader.float.share.visible')"
        @click="emit('share')"
      ><StudioIcon name="eye" :size="16" /></button>
      <span class="rec-bar__fold">
        <button
          type="button"
          class="rec-bar__btn"
          :class="{ 'is-on': sourcesOpen }"
          :aria-expanded="sourcesOpen"
          :aria-label="t('studio.bar.sources')"
          :title="t('studio.bar.sources')"
          @click="sourcesOpen = !sourcesOpen"
        ><StudioIcon name="screen" :size="16" /><b class="rec-bar__count">{{ onCount }}</b></button>
        <span v-if="sourcesOpen" class="rec-bar__pop" role="group" :aria-label="t('studio.bar.sources')">
          <span v-for="s in sources" :key="s.key" class="rec-bar__pop-row">
            <span class="rec-bar__pop-name"><StudioIcon :name="s.icon" :size="15" />{{ s.label }}</span>
            <UiSwitch :model-value="s.on" :label="s.label" @update:model-value="s.click()" />
          </span>
        </span>
      </span>
    </template>
    <button
      v-if="docked"
      type="button"
      class="rec-bar__btn"
      :class="{ 'is-on': menuOpen }"
      data-float-gear
      :aria-expanded="menuOpen"
      :aria-label="t('reader.openSettings')"
      :title="t('reader.openSettings')"
      @click="emit('settings')"
    ><UiGlyph name="settings" :size="17" /></button>
    <button
      type="button"
      class="rec-bar__pause"
      :class="{ 'is-paused': paused }"
      :aria-pressed="paused"
      :aria-label="paused ? t('studio.bar.resumeRec') : t('studio.bar.pauseRec')"
      :title="paused ? t('studio.bar.resumeRec') : t('studio.bar.pauseRec')"
      :disabled="saving"
      @click="emit('pause')"
    >
      <StudioIcon :name="paused ? 'dot' : 'pause'" :size="14" />
      <span class="rec-bar__label">{{ paused ? t('studio.bar.resume') : t('studio.bar.pause') }}</span>
    </button>
    <button type="button" class="rec-bar__stop" :disabled="saving" :aria-label="t('studio.stopSave')" @click="emit('stop')">
      <StudioIcon name="stop" :size="14" />
      <span class="rec-bar__label">{{ saving ? t('studio.saving') : docked ? t('studio.bar.stop') : t('studio.stopSave') }}</span>
    </button>
  </div>
</template>
