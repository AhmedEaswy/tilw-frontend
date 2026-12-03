<script setup lang="ts">
/**
 * Pending upgrade request (R2-5 `252:297`): reference with a copy control, period, price, sent date, the WhatsApp
 * number we'll write to with "Change number", and "Cancel request" (with confirm). A request made before the number
 * was asked for has none, and offers to add it.
 */
import type { UpgradeRequest } from '~/services/types'

const props = defineProps<{ request: UpgradeRequest }>()
const { t, locale } = useI18n()
const { show } = useToast()
const errorText = useErrorText()
const plan = usePlanStore()
const upgrade = useUpgrade()

const confirming = ref(false)
const busy = ref(false)

async function copy() {
  try {
    await navigator.clipboard.writeText(props.request.reference)
    show(t('upgrade.copied'))
  } catch {
    show(t('upgrade.copyFailed'), 'error')
  }
}

async function cancel() {
  busy.value = true
  try {
    await plan.cancelRequest()
    confirming.value = false
    show(t('upgrade.cancelled'))
  } catch (e) {
    show(errorText(e), 'error')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section class="request-panel" aria-labelledby="req-h">
    <h2 id="req-h" class="request-panel__title">{{ t('upgrade.pendingTitle') }}</h2>
    <p class="ui-lede request-panel__lede">{{ request.phone ? t('upgrade.pendingLede') : t('upgrade.pendingNoPhone') }}</p>
    <div class="request-panel__ref">
      <span class="request-panel__ref-label">{{ t('upgrade.reference') }}</span>
      <code class="request-panel__code" dir="ltr">{{ request.reference }}</code>
      <button type="button" class="request-panel__copy" @click="copy"><UiGlyph name="copy" :size="18" />{{ t('upgrade.copy') }}</button>
    </div>
    <!-- What was asked for (price, period) on the first row, how it's being followed up (number, date) on the second. -->
    <dl class="request-panel__facts">
      <div class="request-panel__fact request-panel__fact--price"><dt class="request-panel__term">{{ t('upgrade.price') }}</dt><dd class="request-panel__value"><bdi dir="ltr">{{ formatPrice(request.priceCents) }}</bdi></dd></div>
      <div class="request-panel__fact"><dt class="request-panel__term">{{ t('upgrade.periodLabel') }}</dt><dd class="request-panel__value">{{ t(`plan.period.${request.period}`) }}</dd></div>
      <div v-if="request.phone" class="request-panel__fact"><dt class="request-panel__term">{{ t('upgrade.phoneLabel') }}</dt><dd class="request-panel__value"><bdi dir="ltr">{{ request.phone }}</bdi></dd></div>
      <div class="request-panel__fact"><dt class="request-panel__term">{{ t('upgrade.sentOn') }}</dt><dd class="request-panel__value">{{ formatDay(request.createdAt, locale) }}</dd></div>
    </dl>
    <div class="ui-actions ui-actions--center ui-actions--between">
      <UiButton :tone="request.phone ? 'secondary' : 'primary'" @click="upgrade.askPhone(request.period)">{{ request.phone ? t('upgrade.changePhone') : t('upgrade.addPhone') }}</UiButton>
      <button type="button" class="request-panel__cancel" @click="confirming = true">{{ t('upgrade.cancel') }}</button>
    </div>

    <UiDialog v-model:open="confirming" :title="t('upgrade.cancelTitle')">
      <p>{{ t('upgrade.cancelLede', { ref: request.reference }) }}</p>
      <template #actions>
        <UiButton tone="danger" :loading="busy" @click="cancel">{{ t('upgrade.cancelConfirm') }}</UiButton>
        <UiButton tone="secondary" @click="confirming = false">{{ t('library.back') }}</UiButton>
      </template>
    </UiDialog>
  </section>
</template>
