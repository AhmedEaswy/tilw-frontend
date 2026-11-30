<script setup lang="ts">
/**
 * Feature 004, US4 (T045, Figma L7 `288:762`): with roles swapped the Tilw app reads, and the studio page shows the
 * same remote controls as the phone, fed by the link store. The page's own reader stays paused meanwhile.
 */
import type { CommandType } from '~/services/types'

const { t } = useI18n()
const link = useLinkStore()
const s = computed(() => link.state)
const live = computed(() => !!s.value?.partnerPresent && s.value.connection === 'connected')
function send(type: CommandType, extra?: { paragraph?: number; wpm?: number }) {
  void link.send(type, extra)
}
</script>

<template>
  <section class="studio-remote" data-studio-remote>
    <div class="studio-remote__note">
      <p class="studio-remote__text">{{ t('link.appReads') }}</p>
      <UiButton tone="dark" size="sm" @click="link.requestRoles('host')">{{ t('link.readHere') }}</UiButton>
    </div>
    <p v-if="!live" class="studio-remote__offline" role="status">{{ t('link.appOffline') }}</p>
    <RemoteControls
      class="studio-remote__controls"
      :state="s?.appState ?? null"
      :last-result="s?.lastResult ?? null"
      :disabled="!live"
      :previews="s?.link?.previews ?? true"
      @send="send"
    />
  </section>
</template>
