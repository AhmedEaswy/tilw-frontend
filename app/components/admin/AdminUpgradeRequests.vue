<script setup lang="ts">
/**
 * Admin · upgrade requests tab (feature 006 US4, Figma D7 `311:1800`): pending first, search by reference or email
 * (the page's address filters), open a WhatsApp chat with the number the person left, Mark paid (start, end, note) or
 * Reject. Several root nodes, so the markup stays the page's.
 */
import type { AdminUpgradeRequest } from '~/services/types'
import { dateOnly, dayToIso, money, utc } from '~/utils/admin'
import { isolateLtr, whatsappChatUrl } from '~/utils/phone'
import { qk } from '~/services/query/keys'

type Filters = Partial<Record<string, string>>
/** `filters`: the page's live address filters (v-models); `applied`: the committed ones (query key and fetch). */
const props = defineProps<{ filters: Filters; applied: Filters }>()
const { t, locale } = useI18n()
const { show } = useToast()
const errorText = useErrorText()
const services = useServices()

const RSTATES = ['pending', 'fulfilled', 'rejected', 'cancelled', 'expired'] as const
const q = textModel(props.filters, 'q')
const state = filterModel(props.filters, 'state')
const rstateOptions = computed(() => withAll(t('admin.list.all'), RSTATES.map(s => ({ value: s, label: t(`admin.reqState.${s}`) }))))

const query = computed(() => {
  const f = props.applied
  // `state` is shared with the subscriptions tab, whose states differ.
  return { q: f.q?.trim() || undefined, state: RSTATES.includes(f.state as never) ? f.state as AdminUpgradeRequest['state'] : undefined }
})
const requests = useResource({ key: () => qk.admin.requests(query.value), load: () => services.admin.requests(query.value), staleTime: 0 })
const rows = computed(() => requests.data.value ?? [])

const paying = ref<AdminUpgradeRequest | null>(null)
const payOpen = useDialogRef(paying)
const pay = reactive({ startsAt: '', endsAt: '', note: '' })
const payStarts = optionalModel(toRef(pay, 'startsAt'))
const payEnds = optionalModel(toRef(pay, 'endsAt'))
const payError = ref('')
function openPay(r: AdminUpgradeRequest) {
  Object.assign(pay, { startsAt: '', endsAt: '', note: '' })
  payError.value = ''
  paying.value = r
}
const fulfilment = useAction({
  run: (x: { id: string; input: Parameters<typeof services.admin.fulfilRequest>[1] }) => services.admin.fulfilRequest(x.id, x.input),
  invalidate: [qk.admin.requestsAll],
})
const payBusy = fulfilment.busy
async function fulfil() {
  const r = paying.value
  if (!r || payBusy.value) return
  try {
    await fulfilment.run({ id: r.id, input: { startsAt: dayToIso(pay.startsAt), endsAt: dayToIso(pay.endsAt, true), note: pay.note.trim() || undefined } })
    show(t('admin.reqs.fulfilled', { ref: r.reference }), 'success')
    paying.value = null
  } catch (e) {
    payError.value = errorText(e, { conflict: t('admin.reqs.notPending') })
  }
}
const rejecting = ref<AdminUpgradeRequest | null>(null)
const rejectOpen = useDialogRef(rejecting)
const rejectError = ref('')
const rejection = useAction({ run: (x: { id: string; note?: string }) => services.admin.rejectRequest(x.id, x.note), invalidate: [qk.admin.requestsAll] })
const rejectBusy = rejection.busy
async function reject(note: string) {
  const r = rejecting.value
  if (!r || rejectBusy.value) return
  try {
    await rejection.run({ id: r.id, note: note || undefined })
    show(t('admin.reqs.rejected', { ref: r.reference }), 'success')
    rejecting.value = null
  } catch (e) {
    rejectError.value = errorText(e, { conflict: t('admin.reqs.notPending') })
  }
}
const rtone = (s: string) => (s === 'pending' ? 'warning' : s === 'fulfilled' ? 'success' : '')
</script>

<template>
  <div class="adm-filter">
    <UiSearchField v-model="q" size="sm" :placeholder="t('admin.reqs.search')" :label="t('admin.reqs.search')" />
    <span class="adm-field"><label for="f-rstate">{{ t('admin.subs.state') }}</label><UiSelect id="f-rstate" v-model="state" :options="rstateOptions" size="sm" /></span>
    <span class="adm-grow adm-muted">{{ t('admin.reqs.latest') }}</span>
  </div>
  <section class="adm-card">
    <div v-if="rows.length" class="adm-scroll">
      <table class="adm-tbl">
        <caption>{{ t('admin.reqs.tab') }}</caption>
        <thead><tr>
          <th scope="col">{{ t('admin.reqs.reference') }}</th><th scope="col">{{ t('admin.users.person') }}</th><th scope="col">{{ t('admin.reqs.whatsapp') }}</th><th scope="col">{{ t('admin.users.plan') }}</th>
          <th scope="col" class="n">{{ t('admin.reqs.price') }}</th><th scope="col">{{ t('admin.reqs.sent') }}</th><th scope="col">{{ t('admin.users.status') }}</th>
          <th scope="col" class="act"><span class="adm-muted">{{ t('admin.list.actions') }}</span></th>
        </tr></thead>
        <tbody>
          <tr v-for="r in rows" :key="r.id">
            <td><b class="adm-ltr">{{ r.reference }}</b></td>
            <td><NuxtLink :to="`/admin/users/${encodeURIComponent(r.userId)}`" class="adm-person"><b>{{ r.name }}</b><small class="adm-ltr">{{ r.email }}</small></NuxtLink></td>
            <td class="nowrap">
              <a v-if="r.phone" class="adm-link" :href="whatsappChatUrl(r.phone)" target="_blank" rel="noopener noreferrer" :aria-label="t('admin.reqs.openChat', { name: r.name, phone: isolateLtr(r.phone) })"><bdi dir="ltr">{{ r.phone }}</bdi></a>
              <span v-else class="adm-muted">—</span>
            </td>
            <td>{{ r.plan }} · {{ t(`admin.period.${r.period}`) }}</td>
            <td class="n">{{ money(r.priceCents) }}</td>
            <td class="nowrap" :title="utc(r.createdAt)">{{ dateOnly(r.createdAt, locale) }}</td>
            <td><span class="adm-chip" :class="rtone(r.state)">{{ t(`admin.reqState.${r.state}`) }}</span></td>
            <td class="act">
              <template v-if="r.state === 'pending'">
                <button type="button" class="adm-btn primary" @click="openPay(r)">{{ t('admin.reqs.markPaid') }}</button>
                <button type="button" class="adm-link danger" @click="rejectError = ''; rejecting = r">{{ t('admin.reqs.reject') }}</button>
              </template>
              <span v-else class="adm-muted">—</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <AdminListState :loading="requests.loading.value" :loaded="requests.loaded.value" :error="requests.error.value" :empty="!rows.length" @retry="requests.reload" />
  </section>
  <UiDialog v-model:open="payOpen" :title="paying ? t('admin.reqs.payTitle', { ref: paying.reference }) : ''">
    <form v-if="paying" class="adm-form" @submit.prevent="fulfil">
      <p class="adm-muted">{{ t('admin.reqs.payText', { name: paying.name, plan: paying.plan, price: money(paying.priceCents), today: money(paying.currentPriceCents) }) }}</p>
      <div class="adm-row">
        <div class="adm-label"><label for="p-starts">{{ t('admin.reqs.startsAt') }}</label><UiDatePicker id="p-starts" v-model="payStarts" aria-describedby="p-starts-h" /><span id="p-starts-h" class="adm-hint">{{ t('admin.reqs.startsHint') }}</span></div>
        <div class="adm-label"><label for="p-ends">{{ t('admin.reqs.endsAt') }}</label><UiDatePicker id="p-ends" v-model="payEnds" :min="pay.startsAt || null" aria-describedby="p-ends-h" /><span id="p-ends-h" class="adm-hint">{{ t('admin.reqs.endsHint') }}</span></div>
      </div>
      <label class="adm-label">{{ t('admin.plan.note') }}<textarea v-model="pay.note" class="adm-input" dir="auto" maxlength="500" /></label>
      <p v-if="payError" class="adm-note error" role="alert">{{ payError }}</p>
      <div class="adm-dialog-actions">
        <button type="button" class="adm-btn" @click="paying = null">{{ t('common.cancel') }}</button>
        <button type="submit" class="adm-btn primary" :disabled="payBusy">{{ t('admin.reqs.confirmPaid') }}</button>
      </div>
    </form>
  </UiDialog>

  <AdminConfirmDialog
    v-model:open="rejectOpen"
    :title="rejecting ? t('admin.reqs.rejectTitle', { ref: rejecting.reference }) : ''"
    :text="t('admin.reqs.rejectText')"
    :confirm-label="t('admin.reqs.reject')"
    tone="danger"
    :busy="rejectBusy"
    :error="rejectError"
    @confirm="reject"
  />
</template>
