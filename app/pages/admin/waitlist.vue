<script setup lang="ts">
/**
 * Admin · waitlist (feature 006 US3, Figma D5 `310:974`): the release-1 page inside the console, with search, the
 * invited filter (in the address), a "has an account" mark, and Remove (with confirmation).
 */
import type { WaitlistEntry } from '~/services/types'
import { dateOnly, utc } from '~/utils/admin'
import { qk } from '~/services/query/keys'

definePageMeta({ layout: 'admin', middleware: 'admin' })
const { t, locale } = useI18n()
useHead({ title: () => `${t('admin.nav.waitlist')} · ${t('admin.title')}` })
const { show } = useToast()
const errorText = useErrorText()
const services = useServices()

const { filters, applied } = useListQuery(['q', 'invited'] as const, { allowed: { invited: ['true', 'false'] } })
const q = textModel(filters, 'q')
const query = computed(() => {
  const { q, invited } = applied.value
  return { q: q?.trim() || undefined, invited: invited === undefined ? undefined : invited === 'true' }
})
const waitlist = useResource({ key: () => qk.admin.waitlist(query.value), load: () => services.admin.waitlist(query.value), staleTime: 0 })
const rows = computed(() => waitlist.data.value ?? [])
const waitingCount = computed(() => rows.value.filter(w => !w.invited && !w.hasAccount).length)
const inviting = ref(false)

const invitation = useInvite()
const busy = ref('')
async function invite(w: WaitlistEntry) {
  busy.value = w.id
  try {
    await invitation.run(w.email)
    show(t('admin.toastInvited', { email: w.email }), 'success')
  } catch (e) {
    show(errorText(e, { conflict: t('admin.alreadyMember') }), 'error')
  } finally {
    busy.value = ''
  }
}
const removing = ref<WaitlistEntry | null>(null)
const removeOpen = useDialogRef(removing)
const removeError = ref('')
const removal = useAction({ run: (id: string) => services.admin.removeWaitlist(id), invalidate: [qk.admin.waitlistAll] })
async function remove() {
  const w = removing.value
  if (!w) return
  removeError.value = ''
  try {
    await removal.run(w.id)
    show(t('admin.waitlist.removed', { email: w.email }), 'success')
    removing.value = null
  } catch (e) {
    removeError.value = errorText(e)
  }
}
const state = (w: WaitlistEntry) => (w.hasAccount ? 'account' : w.invited ? 'invited' : 'waiting')
const TONE = { account: 'success', invited: 'info', waiting: '' } as const
</script>

<template>
  <div class="adm-page">
    <div class="adm-head">
      <div>
        <h1>{{ t('admin.nav.waitlist') }}</h1>
        <p class="adm-sub">{{ t('admin.waitlist.sub', { n: rows.length, waiting: waitingCount }) }}</p>
      </div>
      <div class="adm-actions"><button type="button" class="adm-btn primary" @click="inviting = true">{{ t('admin.inviteButton') }}</button></div>
    </div>

    <div class="adm-filter">
      <UiSearchField v-model="q" kind="email" size="sm" :placeholder="t('admin.search')" :label="t('admin.search')" />
      <div class="adm-seg" role="group" :aria-label="t('admin.waitlist.filter')">
        <button type="button" :aria-pressed="filters.invited === undefined" @click="filters.invited = undefined">{{ t('admin.list.all') }}</button>
        <button type="button" :aria-pressed="filters.invited === 'false'" @click="filters.invited = 'false'">{{ t('admin.waitlist.notInvited') }}</button>
        <button type="button" :aria-pressed="filters.invited === 'true'" @click="filters.invited = 'true'">{{ t('admin.waitlist.invited') }}</button>
      </div>
      <span class="adm-grow adm-muted">{{ t('admin.users.newest') }}</span>
    </div>
    <section class="adm-card">
      <div v-if="rows.length" class="adm-scroll">
        <table class="adm-tbl">
          <caption>{{ t('admin.nav.waitlist') }}</caption>
          <thead>
            <tr><th scope="col">{{ t('admin.colEmail') }}</th><th scope="col">{{ t('admin.colJoined') }}</th><th scope="col">{{ t('admin.colStatus') }}</th><th scope="col" class="act"><span class="adm-muted">{{ t('admin.list.actions') }}</span></th></tr>
          </thead>
          <tbody>
            <tr v-for="w in rows" :key="w.id">
              <td><b class="adm-ltr">{{ w.email }}</b></td>
              <td class="nowrap" :title="utc(w.joinedAt)">{{ dateOnly(w.joinedAt, locale) }}</td>
              <td><span class="adm-chip" :class="TONE[state(w)]">{{ t(`admin.waitlist.state.${state(w)}`) }}</span></td>
              <td class="act">
                <button v-if="state(w) === 'waiting'" type="button" class="adm-btn primary" :disabled="busy === w.id" @click="invite(w)">{{ t('admin.invite') }}</button>
                <button type="button" class="adm-link danger" @click="removeError = ''; removing = w">{{ t('admin.waitlist.remove') }}</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <AdminListState :loading="waitlist.loading.value" :loaded="waitlist.loaded.value" :error="waitlist.error.value" :empty="!rows.length" :empty-text="t('admin.emptyWaitlist')" @retry="waitlist.reload" />
    </section>

    <AdminConfirmDialog
      v-model:open="removeOpen"
      :title="t('admin.waitlist.removeTitle')"
      :text="removing ? t('admin.waitlist.removeText', { email: removing.email }) : ''"
      :confirm-label="t('admin.waitlist.remove')"
      tone="danger"
      :error="removeError"
      @confirm="remove"
    />
    <InviteDialog v-model:open="inviting" />
  </div>
</template>
