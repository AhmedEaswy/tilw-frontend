<script setup lang="ts">
/**
 * Admin · one AI call (feature 013): what went in and came out side by side, what it cost, and why it failed. The text
 * shows only with the `content` permission; the server records every such view in the audit log.
 */
import { dateTime, num, usd } from '~/utils/admin'
import { qk } from '~/services/query/keys'

definePageMeta({ layout: 'admin', middleware: 'admin' })
const { t, locale } = useI18n()
useHead({ title: () => `${t('admin.ai.detail.title')} · ${t('admin.title')}` })
const route = useRoute()
const services = useServices()
const id = computed(() => String(route.params.id))
const call = useResource({ key: () => qk.admin.aiCall(id.value), load: () => services.admin.aiCall(id.value), staleTime: 0 })
const { data, error, loading, reload } = call
const trace = computed(() => data.value?.trace ?? null)
const request = computed(() => (trace.value ? JSON.stringify(trace.value.request, null, 2) : ''))
const facts = computed(() => {
  const c = data.value
  if (!c) return []
  return [
    [t('admin.audit.when'), dateTime(c.createdAt, locale.value)],
    [t('admin.users.person'), c.user.email ?? t('admin.deletedPerson')],
    [t('admin.ai.provider'), c.provider],
    [t('admin.ai.model'), c.model ?? '—'],
    [t('admin.ai.detail.prompt'), c.promptVersion ?? '—'],
    [t('admin.ai.style'), c.style ? t(`admin.ai.styles.${c.style}`) : '—'],
    [t('admin.users.status'), t(`admin.ai.status.${c.status}`)],
    [t('admin.ai.detail.tokens'), c.inputTokens != null ? t('admin.ai.tokensLine', { input: num(c.inputTokens), output: num(c.outputTokens ?? 0) }) : '—'],
    [t('admin.ai.cost'), c.costUsd != null ? usd(c.costUsd) : '—'],
    [t('admin.ai.credits'), c.heldCredits != null ? t('admin.ai.detail.heldLine', { charged: num(c.credits), held: num(c.heldCredits) }) : num(c.credits)],
    [t('admin.ai.detail.time'), c.elapsedMs != null ? t('admin.ai.detail.ms', { n: num(c.elapsedMs) }) : '—'],
  ] as [string, string][]
})
</script>

<template>
  <div class="adm-page">
    <div class="adm-head">
      <div>
        <h1>{{ t('admin.ai.detail.title') }}</h1>
        <p class="adm-sub"><NuxtLink to="/admin/ai/calls" class="adm-link">{{ t('admin.ai.detail.back') }}</NuxtLink></p>
      </div>
    </div>
    <AdminListState :loading="loading" :loaded="!!data" :error="error" :empty="false" @retry="reload" />

    <template v-if="data">
      <section class="adm-card adm-card-pad">
        <dl class="adm-call__facts">
          <div v-for="[label, value] in facts" :key="label"><dt>{{ label }}</dt><dd dir="auto">{{ value }}</dd></div>
        </dl>
      </section>

      <p v-if="!trace" class="adm-note">{{ t('admin.ai.detail.noTrace') }}</p>
      <template v-else>
        <section v-if="trace.error" class="adm-card adm-card-pad" data-testid="call-error">
          <h2>{{ t('admin.ai.detail.failure') }}</h2>
          <dl class="adm-call__facts">
            <div><dt>{{ t('admin.ai.reason') }}</dt><dd class="adm-mono adm-calls__error">{{ trace.error.reason }}</dd></div>
            <div><dt>{{ t('admin.ai.detail.detail') }}</dt><dd dir="auto">{{ trace.error.detail }}</dd></div>
            <div v-if="trace.error.httpStatus"><dt>HTTP</dt><dd>{{ trace.error.httpStatus }}</dd></div>
            <div v-if="trace.error.chunk != null"><dt>{{ t('admin.ai.detail.chunk') }}</dt><dd>{{ trace.error.chunk + 1 }}</dd></div>
            <div v-if="trace.error.firstDifference">
              <dt>{{ t('admin.ai.detail.firstDifference', { n: trace.error.firstDifference.word }) }}</dt>
              <dd dir="auto">{{ trace.error.firstDifference.original }} → {{ trace.error.firstDifference.answer }}</dd>
            </div>
          </dl>
          <pre v-if="trace.error.providerMessage" class="adm-call__pre" dir="ltr">{{ trace.error.providerMessage }}</pre>
        </section>

        <p v-if="!data.canReadText" class="adm-note">{{ t('admin.ai.detail.noPermission') }}</p>
        <div v-else class="adm-call__compare">
          <section class="adm-card adm-card-pad" data-testid="call-before">
            <h2>{{ t('admin.ai.detail.before') }}</h2>
            <MarkedPreview :body="trace.input ?? ''" :marks="[]" />
          </section>
          <section class="adm-card adm-card-pad" data-testid="call-after">
            <h2>{{ t('admin.ai.detail.after') }}</h2>
            <MarkedPreview v-if="trace.output" :body="trace.output.body" :marks="trace.output.marks" />
            <p v-else class="adm-muted">{{ t('admin.ai.detail.noResult') }}</p>
            <p v-if="trace.droppedMarks" class="adm-muted">{{ t('admin.ai.detail.dropped', { n: num(trace.droppedMarks) }) }}</p>
          </section>
        </div>

        <section class="adm-card adm-card-pad">
          <details>
            <summary>{{ t('admin.ai.detail.request') }}</summary>
            <pre class="adm-call__pre" dir="ltr">{{ request }}</pre>
          </details>
          <details v-for="(a, i) in trace.answers" :key="i">
            <summary>{{ t('admin.ai.detail.answer', { n: i + 1 }) }} · {{ t('admin.ai.tokensLine', { input: num(a.inputTokens), output: num(a.outputTokens) }) }}{{ a.stopReason ? ` · ${a.stopReason}` : '' }}</summary>
            <pre v-if="a.text != null" class="adm-call__pre" dir="auto">{{ a.text }}</pre>
          </details>
        </section>
      </template>
    </template>
  </div>
</template>
