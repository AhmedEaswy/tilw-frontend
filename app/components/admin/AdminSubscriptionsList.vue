<script setup lang="ts">
/**
 * Admin · subscriptions tab (feature 006 US4, Figma D7 `311:1459`): filters by state, plan, source and person (the
 * page's address filters), move the end, end early with a reason. Several root nodes, so the markup stays the page's.
 */
import type { AdminSubscriptionRow, SubscriptionSource, SubscriptionState } from '~/services/types'
import { dateOnly, dayToIso, utc } from '~/utils/admin'
import { qk } from '~/services/query/keys'

type Filters = Partial<Record<string, string>>
/** `filters`: the page's live address filters (v-models); `applied`: the committed ones (query key and fetch). */
const props = defineProps<{ filters: Filters; applied: Filters }>()
const emit = defineEmits<{ clearPerson: [] }>()
const { t, locale } = useI18n()
const { show } = useToast()
const errorText = useErrorText()
const services = useServices()

const STATES = ['active', 'scheduled', 'ended'] as const
const SOURCES = ['request', 'admin', 'provider'] as const
const state = filterModel(props.filters, 'state')
const source = filterModel(props.filters, 'source')
const plan = pickModel(props.filters, 'plan')
const plans = useAdminPlans()
const all = () => t('admin.list.all')
const stateOptions = computed(() => withAll(all(), STATES.map(s => ({ value: s, label: t(`admin.subState.${s}`) }))))
const sourceOptions = computed(() => withAll(all(), SOURCES.map(s => ({ value: s, label: t(`admin.source.${s}`) }))))

const query = computed(() => {
  const f = props.applied
  return {
    // `state` is shared with the requests tab, whose states differ.
    state: STATES.includes(f.state as SubscriptionState) ? f.state as SubscriptionState : undefined,
    plan: f.plan,
    source: f.source as SubscriptionSource | undefined,
    userId: f.userId,
  }
})
const subs = usePagedQuery({ key: () => qk.admin.subscriptions(query.value), fetch: cursor => services.admin.subscriptions(query.value, cursor) })
const tone = (s: string) => (s === 'active' ? 'success' : s === 'scheduled' ? 'info' : '')

const editing = ref<{ row: AdminSubscriptionRow; mode: 'end' | 'move' } | null>(null)
const editOpen = useDialogRef(editing)
const form = reactive({ endsAt: '', reason: 'refund' as 'refund' | 'cancelled' | 'other', note: '' })
const formEnds = optionalModel(toRef(form, 'endsAt'))
const REASONS = ['refund', 'cancelled', 'other'] as const
const formReason = computed<string | null>({ get: () => form.reason, set: v => (form.reason = (v as (typeof REASONS)[number] | null) ?? 'refund') })
const reasonOptions = computed(() => REASONS.map(r => ({ value: r, label: t(`admin.endedReason.${r}`) })))
const formError = ref('')
function openEdit(row: AdminSubscriptionRow, mode: 'end' | 'move') {
  form.endsAt = row.endsAt.slice(0, 10)
  form.reason = 'refund'
  form.note = ''
  formError.value = ''
  editing.value = { row, mode }
}
const editBusy = ref(false)
async function saveEdit() {
  const e = editing.value
  if (!e || editBusy.value) return
  editBusy.value = true
  try {
    const next = e.mode === 'end'
      ? await services.admin.updateSubscription(e.row.id, { endedReason: form.reason, note: form.note.trim() || undefined })
      : await services.admin.updateSubscription(e.row.id, { endsAt: dayToIso(form.endsAt, true)!, note: form.note.trim() || undefined })
    // The answer is the row's new state: it replaces the row in place, no reload.
    subs.replace(x => x.id === e.row.id, { ...next, user: e.row.user })
    show(t(e.mode === 'end' ? 'admin.subs.ended' : 'admin.subs.moved'), 'success')
    editing.value = null
  } catch (err) {
    formError.value = errorText(err, { validation: t('admin.subs.invalid') })
  } finally {
    editBusy.value = false
  }
}
</script>

<template>
  <div class="adm-filter">
    <span class="adm-field"><label for="f-state">{{ t('admin.subs.state') }}</label><UiSelect id="f-state" v-model="state" :options="stateOptions" size="sm" /></span>
    <span class="adm-field"><label for="f-plan">{{ t('admin.users.plan') }}</label><AdminPlanSelect id="f-plan" v-model="plan" :plans="plans.list.value" :all-label="t('admin.list.all')" /></span>
    <span class="adm-field"><label for="f-source">{{ t('admin.detail.source') }}</label><UiSelect id="f-source" v-model="source" :options="sourceOptions" size="sm" /></span>
    <span v-if="filters.userId" class="adm-chip info">{{ t('admin.subs.onePerson') }} <button type="button" class="adm-link" :aria-label="t('common.close')" @click="emit('clearPerson')">×</button></span>
  </div>
  <section class="adm-card">
    <div v-if="subs.items.value.length" class="adm-scroll">
      <table class="adm-tbl">
        <caption>{{ t('admin.subs.tab') }}</caption>
        <thead><tr>
          <th scope="col">{{ t('admin.users.person') }}</th><th scope="col">{{ t('admin.users.plan') }}</th><th scope="col">{{ t('admin.detail.period') }}</th>
          <th scope="col">{{ t('admin.detail.from') }}</th><th scope="col">{{ t('admin.detail.to') }}</th><th scope="col">{{ t('admin.detail.source') }}</th>
          <th scope="col">{{ t('admin.users.status') }}</th><th scope="col" class="act"><span class="adm-muted">{{ t('admin.list.actions') }}</span></th>
        </tr></thead>
        <tbody>
          <tr v-for="s in subs.items.value" :key="s.id">
            <td>
              <NuxtLink v-if="s.user.email" :to="`/admin/users/${encodeURIComponent(s.user.id)}`" class="adm-person"><b>{{ s.user.name }}</b><small class="adm-ltr">{{ s.user.email }}</small></NuxtLink>
              <span v-else class="adm-muted">{{ t('admin.deletedPerson') }}</span>
            </td>
            <td class="adm-ltr">{{ s.plan }}</td>
            <td>{{ t(`admin.period.${s.period}`) }}</td>
            <td class="nowrap" :title="utc(s.startsAt)">{{ dateOnly(s.startsAt, locale) }}</td>
            <td class="nowrap" :title="utc(s.endsAt)">{{ dateOnly(s.endsAt, locale) }}</td>
            <td>{{ t(`admin.source.${s.source}`) }}</td>
            <td><span class="adm-chip" :class="tone(s.state)">{{ t(`admin.subState.${s.state}`) }}{{ s.endedReason ? ` · ${t(`admin.endedReason.${s.endedReason}`)}` : '' }}</span></td>
            <td class="act">
              <template v-if="s.state !== 'ended'">
                <button type="button" class="adm-link" @click="openEdit(s, 'move')">{{ t('admin.subs.move') }}</button>
                <button type="button" class="adm-link danger" @click="openEdit(s, 'end')">{{ t('admin.subs.end') }}</button>
              </template>
              <span v-else class="adm-muted">—</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <AdminListState v-bind="subs.state.value" @retry="subs.reload" @more="subs.more" />
  </section>
  <UiDialog v-model:open="editOpen" :title="editing ? t(editing.mode === 'end' ? 'admin.subs.endTitle' : 'admin.subs.moveTitle', { name: editing.row.user.name ?? '' }) : ''">
    <form v-if="editing" class="adm-form" @submit.prevent="saveEdit">
      <div v-if="editing.mode === 'move'" class="adm-label"><label for="e-ends">{{ t('admin.subs.newEnd') }}</label><UiDatePicker id="e-ends" v-model="formEnds" :clearable="false" /></div>
      <div v-else class="adm-label"><label for="e-reason">{{ t('admin.subs.reason') }}</label><UiSelect id="e-reason" v-model="formReason" :options="reasonOptions" /></div>
      <label class="adm-label">{{ t('admin.plan.note') }}<textarea v-model="form.note" class="adm-input" dir="auto" maxlength="500" /></label>
      <p v-if="formError" class="adm-note error" role="alert">{{ formError }}</p>
      <div class="adm-dialog-actions">
        <button type="button" class="adm-btn" @click="editing = null">{{ t('common.cancel') }}</button>
        <button type="submit" class="adm-btn" :class="editing.mode === 'end' ? 'danger' : 'primary'" :disabled="editBusy">{{ editing.mode === 'end' ? t('admin.subs.end') : t('common.save') }}</button>
      </div>
    </form>
  </UiDialog>
</template>
