<script setup lang="ts">
/**
 * Feature 004, US5 (T048, Figma L8 `290:1482`, empty `290:1546`): the owner's phone links, open ones and those ended
 * in the last 30 days, newest first. Each shows the phone, the script, the studio device, whether it is connected or
 * why it ended, and when it was last used. Open links can be ended from here.
 */
import type { PhoneLink } from '~/services/types'

const { t, locale } = useI18n()
const errorText = useErrorText()
const links = ref<PhoneLink[] | null>(null)
const error = ref('')
const ending = ref<string | null>(null)

async function load() {
  try {
    links.value = await useServices().links.list()
    error.value = ''
  } catch (e) {
    error.value = errorText(e)
  }
}
onMounted(load)

async function end(l: PhoneLink) {
  ending.value = l.id
  try {
    await useServices().links.end(l.id)
    // The studio tab hosting it hears link.ended; this tab may be that studio too.
    if (useLinkStore().link?.id === l.id) useLinkStore().reset()
  } catch (e) {
    error.value = errorText(e)
  } finally {
    ending.value = null
    await load()
  }
}

function phone(l: PhoneLink) {
  const r = l.remote
  // An ended link no longer carries its phone, so it isn't "waiting" for one.
  if (!r) return t(l.state === 'ended' ? 'link.history.endedPhone' : 'link.history.noPhone')
  return `${r.name} · ${t(`link.kind.${r.kind}`)}`
}
function detail(l: PhoneLink) {
  const parts = [l.scriptTitle ?? t('link.history.noScript'), l.host.label]
  if (l.state === 'ended') parts.push(linkEndText(t, l.endReason))
  else parts.push(l.remote?.connected ? t('link.history.connected') : t('link.history.notConnected'))
  parts.push(relativeTime(l.endedAt ?? l.lastUsedAt, locale.value))
  return parts.join(' · ')
}
</script>

<template>
  <section class="link-history" aria-labelledby="links-h" data-link-history>
    <h2 id="links-h" class="link-history__title">{{ links && !links.length ? t('link.history.emptyTitle') : t('link.history.title') }}</h2>
    <p class="ui-note ui-note--lg ui-note--tight">{{ links && !links.length ? t('link.history.emptyHint') : t('link.history.lede') }}</p>
    <UiBanner v-if="error" tone="error">{{ error }}</UiBanner>
    <SkeletonRegion v-if="!links && !error" data-testid="links-skeleton">
      <SkeletonRows :count="3" height="72px" title-h="17px" meta-h="14px" trail="text" />
    </SkeletonRegion>
    <ul v-else-if="links?.length" class="link-history__list">
      <li v-for="l in links" :key="l.id" class="link-history__row" :class="{ 'link-history__row--ended': l.state === 'ended' }">
        <span class="link-history__txt">
          <b class="link-history__name" dir="auto">{{ phone(l) }}</b>
          <small class="link-history__detail" dir="auto">{{ detail(l) }}</small>
        </span>
        <button v-if="l.state !== 'ended'" type="button" class="link-history__link link-history__link--danger" :disabled="ending === l.id" @click="end(l)">
          {{ t('link.history.end') }}
        </button>
      </li>
    </ul>
  </section>
</template>
