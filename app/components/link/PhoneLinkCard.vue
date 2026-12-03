<script setup lang="ts">
/**
 * The linked phone in the Connect phone panel: a picture of the link (Tilw, a line, the phone), then its state, whose
 * phone it is and what to know. The line is whole while the phone is there, dashed while it is away, and gone once the
 * link has ended.
 */
import type { LinkRemote } from '~/services/types'

defineProps<{ state: 'connected' | 'partnerOffline' | 'ended'; note: string; remote?: LinkRemote | null }>()
const { t } = useI18n()
</script>

<template>
  <div class="ui-card connect-panel__card phone-link" :class="`phone-link--${state}`">
    <div class="phone-link__picture" aria-hidden="true">
      <LogoMotion motion="open" layout="signature" surface="stage" :width="150" :autoplay="state === 'connected'" :play-key="state === 'connected'" />
      <span class="phone-link__line"><i class="phone-link__knot" /></span>
      <span class="phone-link__phone">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="6.5" y="2.5" width="11" height="19" rx="2.5" /><path d="M10.5 18.5h3" /></svg>
      </span>
    </div>
    <div class="phone-link__text">
      <p class="phone-link__state">{{ t(`link.status.${state}`) }}</p>
      <p v-if="remote" class="phone-link__who"><bdi>{{ remote.name }}</bdi><span class="phone-link__kind">{{ t(`link.kind.${remote.kind}`) }}</span></p>
    </div>
    <p class="phone-link__note">{{ note }}</p>
  </div>
</template>
