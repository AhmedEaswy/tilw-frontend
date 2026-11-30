<script setup lang="ts">
/**
 * Off / Manual / Auto (R2-6). On a plan without automatic sync, Auto shows a lock and a "Pro" tag, and choosing it
 * emits `locked` (the page opens the upgrade sheet) instead of changing the mode. Disabled until Drive is linked.
 */
import type { SyncMode } from '~/services/types'

const props = defineProps<{ mode: SyncMode; autoAllowed: boolean; disabled?: boolean }>()
const emit = defineEmits<{ change: [mode: SyncMode]; locked: [] }>()
const { t } = useI18n()

const modes: SyncMode[] = ['off', 'manual', 'auto']
function pick(m: SyncMode) {
  if (props.disabled || m === props.mode) return
  if (m === 'auto' && !props.autoAllowed) return emit('locked')
  emit('change', m)
}
</script>

<template>
  <section class="sync-mode" aria-labelledby="sync-h">
    <h2 id="sync-h" class="sync-mode__title">{{ t('storage.syncTitle') }}</h2>
    <div class="sync-mode__opts" role="radiogroup" :aria-labelledby="'sync-h'" :aria-disabled="disabled || undefined">
      <button
        v-for="m in modes"
        :key="m"
        type="button"
        role="radio"
        class="sync-mode__opt"
        :aria-checked="mode === m"
        :disabled="disabled"
        @click="pick(m)"
      >
        <span class="sync-mode__radio" aria-hidden="true" />
        <span class="sync-mode__txt">
          <b class="sync-mode__name">{{ t(`storage.mode.${m}`) }}<span v-if="m === 'auto' && !autoAllowed" class="sync-mode__pro"><UiGlyph name="privacy" :size="14" />Pro</span></b>
          <small class="sync-mode__hint">{{ t(`storage.modeHint.${m}`) }}</small>
        </span>
      </button>
    </div>
  </section>
</template>
