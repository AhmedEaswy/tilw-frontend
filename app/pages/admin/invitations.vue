<script setup lang="ts">
/**
 * Admin · invitations (feature 006 US3, Figma D5 `310:1219`): the release-1 page inside the console. Pending rows can
 * be resent or withdrawn (withdrawing asks first, since it kills the link); expired and withdrawn ones invited again.
 */
import type { Invitation, InvitationState } from '~/services/types'
import { dateOnly, utc } from '~/utils/admin'
import { qk } from '~/services/query/keys'

definePageMeta({ layout: 'admin', middleware: 'admin' })
const { t, locale } = useI18n()
useHead({ title: () => `${t('admin.nav.invitations')} · ${t('admin.title')}` })
const { show } = useToast()
const errorText = useErrorText()
const services = useServices()

const invitations = useResource({ key: qk.admin.invitations, load: () => services.admin.invitations(), staleTime: 0 })
const all = computed(() => invitations.data.value ?? [])
const pendingCount = computed(() => all.value.filter(i => i.state === 'pending').length)

// The whole list comes at once, so the search and state filter apply here, as you type (in the address too).
const STATES: InvitationState[] = ['pending', 'expired', 'withdrawn', 'used']
const { filters } = useListQuery(['q', 'state'] as const, { allowed: { state: STATES } })
const query = textModel(filters, 'q')
const statusModel = filterModel(filters, 'state')
const statusOptions = computed(() => withAll(t('admin.filterAll'), STATES.map(s => ({ value: s, label: t(`admin.state.${s}`) }))))
const rows = computed(() => {
  const q = (filters.q ?? '').trim().toLowerCase()
  return all.value.filter(i => (!filters.state || i.state === filters.state) && (!q || i.email.includes(q)))
})
const TONE: Record<InvitationState, string> = { pending: 'warning', used: 'success', expired: '', withdrawn: '' }
const inviting = ref(false)

const invite = useInvite()
const resend = useAction({ run: (id: string) => services.admin.resend(id), invalidate: [qk.admin.invitations] })
const withdrawal = useAction({ run: (id: string) => services.admin.withdraw(id), invalidate: [qk.admin.invitations] })
const busy = ref('')
async function run(i: Invitation, fn: () => Promise<unknown>, done: string) {
  busy.value = i.id
  try {
    await fn()
    show(t(done, { email: i.email }), 'success')
  } catch (e) {
    show(errorText(e, { conflict: t('admin.alreadyMember') }), 'error')
  } finally {
    busy.value = ''
  }
}
const confirming = ref<Invitation | null>(null)
const confirmOpen = useDialogRef(confirming)
async function withdraw() {
  const i = confirming.value
  if (!i) return
  await run(i, () => withdrawal.run(i.id), 'admin.toastWithdrawn')
  confirming.value = null
}
</script>

<template>
  <div class="adm-page">
    <div class="adm-head">
      <div>
        <h1>{{ t('admin.nav.invitations') }}</h1>
        <p class="adm-sub">{{ t('admin.invitations.sub', { n: pendingCount }) }}</p>
      </div>
      <div class="adm-actions"><button type="button" class="adm-btn primary" @click="inviting = true">{{ t('admin.inviteButton') }}</button></div>
    </div>

    <div class="adm-filter">
      <UiSearchField v-model="query" kind="email" size="sm" :debounce="0" :placeholder="t('admin.search')" :label="t('admin.search')" />
      <span class="adm-field"><label for="f-state">{{ t('admin.filterLabel') }}</label><UiSelect id="f-state" v-model="statusModel" :options="statusOptions" size="sm" /></span>
    </div>
    <section class="adm-card">
      <div v-if="rows.length" class="adm-scroll">
        <table class="adm-tbl">
          <caption>{{ t('admin.nav.invitations') }}</caption>
          <thead>
            <tr><th scope="col">{{ t('admin.colEmail') }}</th><th scope="col">{{ t('admin.colStatus') }}</th><th scope="col">{{ t('admin.invitations.sent') }}</th><th scope="col">{{ t('admin.invitations.expires') }}</th><th scope="col" class="act"><span class="adm-muted">{{ t('admin.list.actions') }}</span></th></tr>
          </thead>
          <tbody>
            <tr v-for="i in rows" :key="i.id">
              <td><b class="adm-ltr">{{ i.email }}</b></td>
              <td><span class="adm-chip" :class="TONE[i.state]">{{ t(`admin.state.${i.state}`) }}</span></td>
              <td class="nowrap" :title="utc(i.createdAt)">{{ dateOnly(i.createdAt, locale) }}</td>
              <td class="nowrap" :title="utc(i.expiresAt)">{{ i.state === 'pending' ? dateOnly(i.expiresAt, locale) : '—' }}</td>
              <td class="act">
                <template v-if="i.state === 'pending'">
                  <button type="button" class="adm-link" :disabled="busy === i.id" @click="run(i, () => resend.run(i.id), 'admin.toastResent')">{{ t('admin.resend') }}</button>
                  <button type="button" class="adm-link danger" :disabled="busy === i.id" @click="confirming = i">{{ t('admin.withdraw') }}</button>
                </template>
                <button v-else-if="i.state === 'expired' || i.state === 'withdrawn'" type="button" class="adm-link" :disabled="busy === i.id" @click="run(i, () => invite.run(i.email), 'admin.toastInvited')">{{ t('admin.inviteAgain') }}</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <AdminListState :loading="invitations.loading.value" :loaded="invitations.loaded.value" :error="invitations.error.value" :empty="!rows.length" :empty-text="all.length ? t('admin.noMatches') : t('admin.emptyInvitations')" @retry="invitations.reload" />
    </section>

    <AdminConfirmDialog
      v-model:open="confirmOpen"
      :title="t('admin.withdrawTitle')"
      :text="confirming ? t('admin.withdrawText', { email: confirming.email }) : ''"
      :confirm-label="t('admin.withdraw')"
      tone="danger"
      @confirm="withdraw"
    />
    <InviteDialog v-model:open="inviting" />
  </div>
</template>
