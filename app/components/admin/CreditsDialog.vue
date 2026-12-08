<script setup lang="ts">
/**
 * Feature 006 (D4, D8 ledger): grant credits (positive, optional end) or correct the month (±). Each opening makes one
 * idempotency key, so a double-click or a retry of the same form grants once (backend 005 review fix).
 */
import type { CreditEntry } from '~/services/types'
import { dayToIso, newIdempotencyKey } from '~/utils/admin'
import { roundCredits } from '~/services/ai/audio'

const open = defineModel<boolean>('open', { default: false })
const props = defineProps<{ userId: string; name: string; balance?: number }>()
const emit = defineEmits<{ done: [entry: CreditEntry] }>()
const { t } = useI18n()
const errorText = useErrorText()
const { show } = useToast()

const kind = ref<'grant' | 'correction'>('grant')
const amount = ref('50')
const ends = ref('')
const reason = ref('')
const busy = ref(false)
const error = ref('')
let key = newIdempotencyKey()
watch(open, (v) => {
  if (!v) return
  key = newIdempotencyKey()
  kind.value = 'grant'
  amount.value = '50'
  ends.value = ''
  reason.value = ''
  error.value = ''
})
const n = computed(() => Number(amount.value))
/** Feature 012: credits can be fractional, with up to two decimals (2.5, 0.25). */
const twoDecimals = computed(() => Number.isFinite(n.value) && Math.abs(Math.round(n.value * 100) - n.value * 100) < 1e-6)
const valid = computed(() => twoDecimals.value && n.value !== 0 && Math.abs(n.value) <= 100_000 && (kind.value === 'correction' || n.value > 0) && reason.value.trim().length > 0)

async function submit() {
  if (!valid.value || busy.value) return
  busy.value = true
  error.value = ''
  try {
    const entry = await useServices().admin.addCredits(props.userId, {
      kind: kind.value,
      amount: roundCredits(n.value),
      endsAt: kind.value === 'grant' ? (dayToIso(ends.value, true) ?? null) : undefined,
      reason: reason.value.trim(),
    }, key)
    show(t(kind.value === 'grant' ? 'admin.credits.granted' : 'admin.credits.corrected', { n: n.value, name: props.name }), 'success')
    emit('done', entry)
    open.value = false
  } catch (e) {
    error.value = errorText(e, { validation: t('admin.credits.invalid'), conflict: t('admin.credits.keyConflict') })
  } finally {
    busy.value = false
  }
}
const endsModel = optionalModel(ends)
const today = toIsoDate(new Date())
const uid = useId()
</script>

<template>
  <UiDialog v-model:open="open" :title="t('admin.credits.title', { name })">
    <form class="adm-form" @submit.prevent="submit">
      <div class="adm-seg" role="group" :aria-label="t('admin.credits.kind')">
        <button type="button" :aria-pressed="kind === 'grant'" @click="kind = 'grant'">{{ t('admin.credits.grant') }}</button>
        <button type="button" :aria-pressed="kind === 'correction'" @click="kind = 'correction'">{{ t('admin.credits.correction') }}</button>
      </div>
      <label class="adm-label">
        {{ t('admin.credits.amount') }}
        <input v-model="amount" class="adm-input adm-ltr" type="number" :min="kind === 'grant' ? 0.01 : -100000" max="100000" step="0.01" inputmode="decimal" required>
        <span class="adm-hint">{{ kind === 'grant' ? t('admin.credits.amountHintGrant') : t('admin.credits.amountHintCorrection') }}</span>
      </label>
      <div v-if="kind === 'grant'" class="adm-label">
        <label :for="`${uid}-ends`">{{ t('admin.credits.endsAt') }}</label>
        <UiDatePicker :id="`${uid}-ends`" v-model="endsModel" :min="today" />
      </div>
      <label class="adm-label">
        {{ t('admin.credits.reason') }}
        <textarea v-model="reason" class="adm-input" dir="auto" maxlength="500" required />
      </label>
      <p v-if="balance !== undefined && twoDecimals" class="adm-note">{{ t('admin.credits.after', { n: roundCredits(balance + n) }) }}</p>
      <p v-if="error" class="adm-note error" role="alert">{{ error }}</p>
      <div class="adm-dialog-actions">
        <button type="button" class="adm-btn" @click="open = false">{{ t('common.cancel') }}</button>
        <button type="submit" class="adm-btn primary" :disabled="!valid || busy">{{ kind === 'grant' ? t('admin.credits.submitGrant', { n: twoDecimals ? roundCredits(n) : 0 }) : t('admin.credits.submitCorrection') }}</button>
      </div>
    </form>
  </UiDialog>
</template>
