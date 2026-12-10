<script setup lang="ts">
/**
 * Feature 004, US5 (T048, Figma L8 `290:1482`, empty `290:1546`): the owner's phone links, open ones and those ended
 * in the last 30 days, newest first. Each shows the phone, the script, the studio device, whether it is connected or
 * why it ended, and when it was last used. Open links can be ended from here.
 */
import type { PhoneLink } from '~/services/types'
import { qk } from '~/services/query/keys'

const { t, locale } = useI18n()
const errorText = useErrorText()
// Fetched again on every visit; ending a link refetches it.
const history = useResource({ key: qk.link.history, load: () => useServices().links.list(), staleTime: 0 })
const links = computed(() => history.data.value ?? null)
const ending = ref<string | null>(null)
const endLink = useAction({
  run: (id: string) => useServices().links.end(id),
  invalidate: [qk.link.history],
  // The studio tab hosting it hears link.ended; this tab may be that studio too.
  onSuccess: (_, id) => useLinkStore().link?.id === id && useLinkStore().reset(),
})

// A failed end shows its error while the list reloads; the list's own load error otherwise.
const failure = computed(() => history.error.value ?? (history.loading.value ? endLink.error.value : null))
const error = computed(() => (failure.value ? errorText(failure.value) : ''))

async function end(l: PhoneLink) {
  ending.value = l.id
  try {
    await endLink.run(l.id)
  } catch {
    // The list shows the link's real state after a failed end (it may have ended anyway).
    ending.value = null
    await history.reload()
  } finally {
    ending.value = null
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
    <h2 id="links-h" class="link-history__title">{{ t('link.history.title') }}</h2>
    <!-- No phone linked yet: the logo talks, as to a phone across the room. -->
    <UiEmptyState v-if="links && !links.length" class="link-history__empty" compact motion="talk" :title="t('link.history.emptyTitle')" :text="t('link.history.emptyHint')" />
    <p v-else class="ui-note ui-note--lg ui-note--tight">{{ t('link.history.lede') }}</p>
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
