<script setup lang="ts">
/**
 * Feature 008: what the floating window shows. A "Mini monitor" (the rehearsal reader, small) or B "Cue strip"
 * (FloatingStrip). In the monitor the text card and its type scale with the window's width, so resizing the window is how
 * the creator makes the text bigger. The gear opens the reading settings as a popover (FloatingSettingsMenu, design S3).
 * A chip in the position row says the window shows in entire-screen shares and how to avoid it.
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

const shareOpen = ref(false)
const menuView = computed({ get: () => props.session.menuView.value, set: v => props.session.setMenuView(v) })

function speed(d: number) {
  props.session.updateSettings({ wpm: clampWpm(wpm.value + d) })
}
</script>

<template>
  <div
    class="floating-monitor"
    :class="[`is-${session.style.value}`, { 'is-menu': session.menuOpen.value }]"
    :dir="uiDir"
    :style="{ '--float-pad': `${pad}px` }"
  >
    <div class="floating-monitor__main">
      <FloatingStrip
        v-if="session.style.value === 'strip'"
        :engine="engine"
        :width="size.width"
        :height="size.height"
        :settings-open="session.menuOpen.value"
        @update="session.updateSettings"
        @settings="session.toggleMenu()"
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
          <template #row-end>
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
          :playing="engine.playing.value"
          :counting="engine.countdown.value > 0"
          :manual="settings.mode === 'manual'"
          :wpm="wpm"
          :can-prev="engine.phrase.value > 0 || engine.ended.value"
          :elapsed="elapsed"
          :total="total"
          :settings-open="session.menuOpen.value"
          @toggle="engine.toggle()"
          @prev="engine.prev()"
          @next="engine.next()"
          @rewind="engine.restart()"
          @slower="speed(-WPM_STEP)"
          @faster="speed(WPM_STEP)"
          @settings="session.toggleMenu()"
        />
      </template>
    </div>

    <FloatingSettingsMenu
      v-if="session.menuOpen.value"
      v-model:view="menuView"
      class="floating-monitor__menu"
      :settings="settings"
      :window-style="session.style.value"
      :script-direction="reader.script?.direction ?? 'auto'"
      :reading-direction="reader.direction"
      @update="session.updateSettings"
      @direction="session.setDirection"
      @window-style="session.setStyle"
      @close="session.closeMenu()"
    />
  </div>
</template>
