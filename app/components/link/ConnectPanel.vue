<script setup lang="ts">
/**
 * Feature 004, Connect phone (Figma L1: waiting `276:158`, connected `276:218`, locked `276:278`). Docked like the
 * reading-settings drawer on desktop, a sheet on phones. Shows the QR, the 6-digit code and its countdown while
 * waiting; the phone, the previews switch and End link once connected; a waiting second phone; why a link ended;
 * and the locked, unavailable and other-tab states.
 */
const props = defineProps<{
  scriptId: string
  /** A countdown or a take is running: no role swap (US4). */
  busy?: boolean
}>()
const emit = defineEmits<{ close: [] }>()

const { t, locale } = useI18n()
const link = useLinkStore()
const upgrade = useUpgrade()
const errorText = useErrorText()
const titleId = useId()
const now = shallowRef(new Date())
useIntervalFn(() => (now.value = new Date()), 1000)

const s = computed(() => link.state)
const status = computed(() => link.status)
const remote = computed(() => s.value?.link?.remote ?? null)

const remaining = computed(() => {
  const c = link.code
  return c ? Math.max(0, new Date(c.expiresAt).getTime() - now.value.getTime()) : 0
})
const expired = computed(() => !!link.code && remaining.value <= 0)
const countdown = computed(() => {
  const sec = Math.ceil(remaining.value / 1000)
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`
})
/** The address to type on the phone: the remote page without the one-time secret. */
const remoteUrl = computed(() => (link.code?.url ?? '').split('#')[0] ?? '')
const address = computed(() => remoteUrl.value.replace(/^https?:\/\//, ''))
const digits = computed(() => (link.code?.code ?? '').replace(/(\d{3})(\d{3})/, '$1 $2'))

const since = computed(() => {
  const at = s.value?.partnerSince
  if (!at) return ''
  const min = Math.max(1, Math.round((now.value.getTime() - at) / 60_000))
  // A duration ("3 minutes" / "3 دقائق"), read after "Connected for" / "متصل منذ".
  return new Intl.NumberFormat(localeTag(locale.value), { style: 'unit', unit: 'minute', unitDisplay: 'long' }).format(min)
})

// US4: role swap with the Tilw app (Figma L3, L7).
const player = computed(() => s.value?.link?.player ?? 'host')
const canSwap = computed(() => remote.value?.kind === 'app' && player.value === 'host' && !props.busy)
const roleRequest = computed(() => s.value?.roleRequest ?? null)

const previews = computed({
  get: () => s.value?.link?.previews ?? true,
  set: v => void link.setPreviews(v),
})

const copied = ref(false)
async function copyAddress() {
  try {
    await navigator.clipboard.writeText(remoteUrl.value)
    copied.value = true
    setTimeout(() => (copied.value = false), 2000)
  } catch { /* clipboard blocked: the address is on screen */ }
}

const endText = computed(() => linkEndText(t, s.value?.endReason))

const doneBtn = ref<{ $el: HTMLElement }>()
defineExpose({ focus: () => doneBtn.value?.$el.focus() })
</script>

<template>
  <div class="connect-panel" role="dialog" :aria-labelledby="titleId" data-link-panel>
    <div class="connect-panel__head">
      <h2 :id="titleId" class="connect-panel__title">{{ t('link.title') }}</h2>
      <UiButton ref="doneBtn" tone="secondary" class="connect-panel__done" @click="emit('close')">{{ t('link.done') }}</UiButton>
    </div>

    <div class="connect-panel__scroll">
      <!-- Not started, or a start failed -->
      <template v-if="status === 'idle'">
        <p class="connect-panel__lede">{{ t('link.intro') }}</p>
        <p v-if="s?.error" class="connect-panel__error" role="alert">{{ errorText(s.error) }}</p>
        <UiButton tone="primary" block @click="link.open(props.scriptId)">{{ t('link.connect') }}</UiButton>
      </template>

      <p v-else-if="status === 'starting'" class="connect-panel__lede" aria-busy="true">{{ t('link.status.starting') }}</p>

      <!-- A phone that typed the code waits for the owner before anything is linked -->
      <template v-else-if="status === 'waiting' && link.pendingRemote">
        <div class="ui-card connect-panel__card connect-panel__card--request" role="alert">
          <p class="connect-panel__who" dir="auto">{{ t('link.requestText', { name: link.pendingRemote.name }) }}</p>
          <div class="ui-actions">
            <UiButton tone="secondary" size="sm" @click="link.declineRemote()">{{ t('link.decline') }}</UiButton>
            <UiButton tone="primary" size="sm" @click="link.acceptRemote()">{{ t('link.accept') }}</UiButton>
          </div>
        </div>
        <p v-if="s?.error" class="connect-panel__error" role="alert">{{ errorText(s.error) }}</p>
      </template>

      <!-- Waiting for the phone (L1 waiting) -->
      <template v-else-if="status === 'waiting'">
        <p v-if="s?.requestLapsed" class="connect-panel__error" role="alert">{{ t('link.requestLapsed') }}</p>
        <p class="connect-panel__lede">{{ t('link.intro') }}</p>
        <div v-if="link.code" class="connect-panel__qr-row">
          <QrCode :value="link.code.url" :label="t('link.qrLabel')" />
        </div>
        <template v-if="link.code && !expired">
          <h3 class="connect-panel__label">{{ t('link.codeLabel') }}</h3>
          <p class="connect-panel__code" dir="ltr" :aria-label="link.code.code.split('').join(' ')">{{ digits }}</p>
          <button type="button" class="connect-panel__addr" dir="ltr" @click="copyAddress">
            <UiGlyph :name="copied ? 'check' : 'copy'" :size="18" />
            <span>{{ address }}</span>
            <span class="connect-panel__sr">{{ copied ? t('link.copied') : t('link.copyAddress') }}</span>
          </button>
          <div class="connect-panel__expiry">
            <span><UiGlyph name="clock" :size="18" /> {{ t('link.expiresIn', { time: countdown }) }}</span>
            <UiButton tone="secondary" size="sm" @click="link.newCode()">{{ t('link.newCode') }}</UiButton>
          </div>
        </template>
        <div v-else class="connect-panel__expiry">
          <span>{{ link.code ? t('link.expired') : t('link.noCode') }}</span>
          <UiButton tone="primary" size="sm" @click="link.newCode()">{{ t('link.newCode') }}</UiButton>
        </div>
        <hr class="connect-panel__rule">
        <div class="connect-panel__field">
          <span>{{ t('link.previews') }}</span>
          <UiSwitch v-model="previews" :label="t('link.previews')" />
        </div>
        <p class="ui-note ui-note--lg">{{ t('link.previewsHelp') }}</p>
      </template>

      <!-- A phone is linked (L1 connected), online or not -->
      <template v-else-if="status === 'connected' || status === 'partnerOffline'">
        <div class="ui-card connect-panel__card" :class="{ 'connect-panel__card--off': status === 'partnerOffline' }">
          <p class="connect-panel__state"><span class="connect-panel__dot" aria-hidden="true" />{{ status === 'connected' ? t('link.connectedTitle') : t('link.offlineTitle') }}</p>
          <p v-if="remote" class="connect-panel__who" dir="auto">{{ remote.name }} · {{ t(`link.kind.${remote.kind}`) }}</p>
          <p class="ui-note ui-note--lg">{{ status === 'connected' ? t('link.connectedSince', { time: since }) : t('link.offlineText') }}</p>
        </div>
        <div v-if="link.pendingRemote" class="ui-card connect-panel__card connect-panel__card--request" role="alert">
          <p class="connect-panel__who" dir="auto">{{ t('link.requestText', { name: link.pendingRemote.name }) }}</p>
          <div class="ui-actions">
            <UiButton tone="secondary" size="sm" @click="link.declineRemote()">{{ t('link.decline') }}</UiButton>
            <UiButton tone="primary" size="sm" @click="link.acceptRemote()">{{ t('link.accept') }}</UiButton>
          </div>
        </div>
        <p v-if="s?.requestLapsed" class="connect-panel__error" role="alert">{{ t('link.requestLapsed') }}</p>
        <p v-if="s?.error" class="connect-panel__error" role="alert">{{ errorText(s.error) }}</p>
        <div v-if="roleRequest" class="ui-card connect-panel__card connect-panel__card--request" role="alert">
          <p class="connect-panel__who">{{ roleRequest.player === 'remote' ? t('link.rolesAskRead') : t('link.rolesAskBack') }}</p>
          <div class="ui-actions">
            <UiButton tone="secondary" size="sm" @click="link.answerRoles(false)">{{ t('link.decline') }}</UiButton>
            <UiButton tone="primary" size="sm" @click="link.answerRoles(true)">{{ t('link.swapAccept') }}</UiButton>
          </div>
        </div>
        <div v-if="canSwap" class="connect-panel__swap">
          <UiButton tone="secondary" block @click="link.requestRoles('remote')">{{ t('link.swapRoles') }}</UiButton>
          <p class="ui-note ui-note--lg">{{ t('link.swapHelp') }}</p>
        </div>
        <UiButton v-else-if="player === 'remote'" tone="secondary" block @click="link.requestRoles('host')">{{ t('link.readHere') }}</UiButton>
        <div class="connect-panel__field">
          <span>{{ t('link.previews') }}</span>
          <UiSwitch v-model="previews" :label="t('link.previews')" />
        </div>
        <p class="ui-note ui-note--lg">{{ t('link.previewsHelp') }}</p>
        <hr class="connect-panel__rule">
        <div class="connect-panel__expiry">
          <span>{{ t('link.anotherPhone') }}</span>
          <UiButton tone="secondary" size="sm" @click="link.newCode()">{{ t('link.newCode') }}</UiButton>
        </div>
        <template v-if="link.code && !expired">
          <p class="connect-panel__code connect-panel__code--small" dir="ltr">{{ digits }}</p>
          <p class="ui-note ui-note--lg">{{ t('link.expiresIn', { time: countdown }) }}</p>
        </template>
      </template>

      <!-- Ended -->
      <template v-else-if="status === 'ended'">
        <div class="ui-card connect-panel__card">
          <p class="connect-panel__state">{{ t('link.endedTitle') }}</p>
          <p class="ui-note ui-note--lg">{{ endText }}</p>
        </div>
        <UiButton tone="primary" block @click="link.open(props.scriptId)">{{ t('link.startAgain') }}</UiButton>
      </template>

      <!-- Plan doesn't include phone link (L1 locked) -->
      <template v-else-if="status === 'locked'">
        <div class="ui-card connect-panel__card connect-panel__card--sand">
          <p class="connect-panel__state">{{ t('link.lockedTitle') }}</p>
          <p class="ui-note ui-note--lg">{{ t('link.lockedText') }}</p>
        </div>
        <div class="ui-actions ui-actions--end">
          <UiButton tone="secondary" to="/app/settings/plan">{{ t('link.myPlan') }}</UiButton>
          <UiButton v-if="upgrade.available.value" tone="primary" @click="upgrade.open()">{{ t('upgrade.cta') }}</UiButton>
        </div>
      </template>

      <p v-else-if="status === 'unavailable'" class="connect-panel__lede">{{ t('link.unavailableText') }}</p>

      <template v-else-if="status === 'otherTab'">
        <p class="connect-panel__lede">{{ t('link.otherTabText') }}</p>
        <UiButton tone="primary" block @click="link.moveHere(props.scriptId)">{{ t('link.moveHere') }}</UiButton>
      </template>

      <template v-if="status === 'waiting' || status === 'connected' || status === 'partnerOffline'">
        <div class="ui-actions ui-actions--end">
          <UiButton tone="danger" @click="link.end()">{{ t('link.end') }}</UiButton>
        </div>
      </template>
    </div>
  </div>
</template>
