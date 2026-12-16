<script setup lang="ts">
/**
 * Feature 008: what the floating window shows. A "Mini monitor" (the rehearsal reader, small) or B "Cue strip"
 * (FloatingStrip). In the monitor the text card and its type scale with the window's width, so resizing the window is how
 * the creator makes the text bigger. The gear opens the reading settings as a popover (FloatingSettingsMenu, design S3).
 * A chip in the position row says the window shows in entire-screen shares and how to avoid it.
 *
 * Spec 011: the window's background follows the opacity setting (text stays solid) and comes back to full for a moment
 * when used. During a screen take the record bar docks at the bottom of the window and carries the prompter's actions, so the
 * window keeps only the text.
 *
 * Drives nothing itself: FloatingHost passes the floating session, and every change goes through it.
 */
import type { FloatingSession } from '~/composables/useFloatingSession'
import type { ReadingSettings } from '~/services/types'

const props = defineProps<{ session: FloatingSession }>()
const { t } = useI18n()
const reader = useReaderStore()
const settings = computed(() => reader.settings)
const engine = computed(() => props.session.engine)
const size = computed(() => props.session.float.size)
const uiDir = computed(() => (document.documentElement.getAttribute('dir') === 'ltr' ? 'ltr' : 'rtl'))

/** The width the reader had at the design size (480 window, minus the 1px frame). */
const BASE_W = 478
/** The saved font size is a step on top of the window's own scale here (S 0.9 … XL 1.3). */
const SIZE_STEP: Record<ReadingSettings['fontSize'], number> = { S: 0.9, M: 1, L: 1.15, XL: 1.3 }

const scale = computed(() => Math.min(1.6, Math.max(0.85, size.value.width / BASE_W)) * SIZE_STEP[settings.value.fontSize])
const fontPx = computed(() => Math.round(18 * scale.value))
const pad = computed(() => Math.round(26 * Math.min(scale.value, 1.3)))

const wpm = computed(() => settings.value.wpm)
const elapsed = computed(() => (engine.value.progress.value / Math.max(1, wpm.value)) * 60)
const total = computed(() => (engine.value.timeline.value.total / Math.max(1, wpm.value)) * 60)
const smooth = computed(() => props.session.studio.smooth.value)
const said = computed(() => props.session.studio.voice.said.value)

const shareOpen = computed({ get: () => props.session.shareOpen.value, set: v => props.session.setShareOpen(v) })
const menuView = computed({ get: () => props.session.menuView.value, set: v => props.session.setMenuView(v) })

// ---------- spec 011: opacity, waking to full while used ----------
const awake = ref(false)
let sleepTimer: ReturnType<typeof setTimeout> | undefined
function wake() {
  awake.value = true
  clearTimeout(sleepTimer)
  sleepTimer = setTimeout(() => (awake.value = false), 2500)
}
onBeforeUnmount(() => clearTimeout(sleepTimer))
const opacity = computed(() => (awake.value || props.session.menuOpen.value ? 1 : props.session.opacity.value / 100))
/** A screen take runs: the record bar docks below the text and carries the actions, so the window shows the text only. */
const attached = computed(() => props.session.recording.value)
const dock = ref<HTMLElement>()
watch(dock, el => props.session.setDock(el ?? null), { immediate: true })
onBeforeUnmount(() => props.session.setDock(null))
</script>

<template>
  <div
    class="floating-monitor"
    :class="[`is-${session.style.value}`, { 'is-menu': session.menuOpen.value, 'is-attached': attached }]"
    :dir="uiDir"
    :style="{ '--float-pad': `${pad}px`, '--float-op': opacity }"
    @pointerdown="wake"
    @pointermove="wake"
    @focusin="wake"
  >
    <div class="floating-monitor__main">
      <FloatingStrip
        v-if="session.style.value === 'strip'"
        :engine="engine"
        :width="size.width"
        :height="size.height"
        :settings-open="session.menuOpen.value"
        :share-open="shareOpen"
        :bare="attached"
        :said-word="said"
        @update="session.updateSettings"
        @settings="session.toggleMenu()"
        @share="shareOpen = $event"
      />
      <template v-else>
        <ReaderSurface
          class="floating-monitor__surface"
          compact
          :font-px="fontPx"
          :paragraphs="reader.paragraphs"
          :units="reader.units"
          :hold-at="engine.holdAt.value"
          :said-word="said"
          :timeline="engine.timeline.value"
          :progress="engine.progress.value"
          :paragraph="engine.paragraph.value"
          :direction="reader.direction"
          :settings="settings"
          :smooth="smooth"
        >
          <template v-if="!attached" #row-end>
            <button
              type="button"
              class="floating-monitor__share"
              :aria-expanded="shareOpen"
              aria-controls="floating-share-note"
              @click="shareOpen = !shareOpen"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg>
              {{ t('reader.float.share.visible') }}
            </button>
          </template>

          <p v-if="shareOpen" id="floating-share-note" class="floating-monitor__note" role="note">
            {{ t('reader.float.share.tip') }}
            <button type="button" class="floating-monitor__note-close" :aria-label="t('reader.recovery.close')" @click="shareOpen = false">
              <UiGlyph name="close" :size="14" />
            </button>
          </p>
          <div v-if="reader.status === 'loading'" class="floating-monitor__overlay" role="status">
            <p class="floating-monitor__overlay-text">{{ t('reader.float.loading') }}</p>
          </div>
          <div v-else-if="engine.countdown.value" class="floating-monitor__overlay" role="status">
            <span class="floating-monitor__count">{{ engine.countdown.value }}</span>
          </div>
          <div v-else-if="!reader.paragraphs.length" class="floating-monitor__overlay">
            <LogoMotion motion="glass" surface="stage" :width="64" :every="5" />
            <p class="floating-monitor__overlay-text">{{ t('reader.empty') }}</p>
          </div>
          <div v-else-if="engine.ended.value" class="floating-monitor__overlay" role="status">
            <p class="floating-monitor__overlay-text">{{ t('reader.end.title') }}</p>
            <button type="button" class="floating-monitor__again" @click="engine.restart()">
              <UiGlyph name="rewind" :size="16" />{{ t('reader.end.restart') }}
            </button>
          </div>
        </ReaderSurface>

        <FloatingTransport
          v-if="!attached"
          :playing="engine.playing.value"
          :counting="engine.countdown.value > 0"
          :manual="settings.mode === 'manual'"
          :can-prev="engine.phrase.value > 0 || engine.ended.value"
          :elapsed="elapsed"
          :total="total"
          :settings-open="session.menuOpen.value"
          @toggle="engine.toggle()"
          @prev="engine.prev()"
          @next="engine.next()"
          @rewind="engine.restart()"
          @settings="session.toggleMenu()"
        />
      </template>
      <!-- Spec 011: the record page's bar is teleported here while it is attached to the window. -->
      <div v-show="attached" ref="dock" class="floating-monitor__dock" />
    </div>

    <FloatingSettingsMenu
      v-if="session.menuOpen.value"
      v-model:view="menuView"
      class="floating-monitor__menu"
      :settings="settings"
      :window-style="session.style.value"
      :script-direction="reader.script?.direction ?? 'auto'"
      :reading-direction="reader.direction"
      :opacity="session.opacity.value"
      @opacity="session.setOpacity($event)"
      @update="session.updateSettings"
      @direction="session.setDirection"
      @window-style="session.setStyle"
      @close="session.closeMenu()"
    />
  </div>
</template>
