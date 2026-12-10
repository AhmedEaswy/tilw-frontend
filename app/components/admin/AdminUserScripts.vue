<script setup lang="ts">
/** Feature 007 · user detail · Scripts: most recently updated first, with takes and practice counts. Feature 013: the text and saved
 * tries open for admins with the `content` permission. */
import { dateOnly, dateTime, num, utc } from '~/utils/admin'
import { qk } from '~/services/query/keys'
import type { AdminScriptContent } from '~/services/types'

const props = defineProps<{ userId: string }>()
const { t, locale } = useI18n()
const services = useServices()
const list = usePagedQuery({ key: () => qk.admin.userTab(props.userId, 'scripts'), fetch: cursor => services.admin.userScripts(props.userId, cursor, 25) })

// ---------- feature 013: read one script and its saved tries (permission `content`, audited by the server) ----------
const { can } = useAdminPermissions()
const open = ref<AdminScriptContent | null>(null)
const failed = ref(false)
async function read(id: string) {
  failed.value = false
  try {
    open.value = await services.admin.userScript(props.userId, id)
  } catch {
    open.value = null
    failed.value = true
  }
}
</script>

<template>
  <section class="adm-group" data-testid="tab-scripts">
    <div class="adm-ghead"><h2>{{ t('admin.userTabs.scripts.title') }}</h2></div>
    <div class="adm-panel">
      <div v-if="list.items.value.length" class="adm-scroll">
        <table class="adm-tbl">
          <caption>{{ t('admin.userTabs.scripts.title') }}</caption>
          <thead>
            <tr>
              <th scope="col">{{ t('admin.userTabs.scripts.script') }}</th>
              <th scope="col" class="n">{{ t('admin.userTabs.scripts.words') }}</th>
              <th scope="col" class="n">{{ t('admin.userTabs.scripts.takes') }}</th>
              <th scope="col" class="n">{{ t('admin.userTabs.scripts.practice') }}</th>
              <th scope="col">{{ t('admin.userTabs.scripts.opened') }}</th>
              <th scope="col">{{ t('admin.userTabs.scripts.updated') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="x in list.items.value" :key="x.id">
              <td>
                <span class="adm-user-scripts__title">
                  <button v-if="can('content')" type="button" class="adm-link" data-testid="script-read" @click="read(x.id)"><b dir="auto">{{ x.title || t('admin.userTabs.scripts.untitled') }}</b></button>
                  <b v-else dir="auto">{{ x.title || t('admin.userTabs.scripts.untitled') }}</b>
                  <span v-if="x.pinned" class="adm-chip info">{{ t('admin.userTabs.scripts.pinned') }}</span>
                  <span v-if="x.archived" class="adm-chip">{{ t('admin.userTabs.scripts.archived') }}</span>
                </span>
              </td>
              <td class="n adm-ltr">{{ num(x.wordCount) }}</td>
              <td class="n adm-ltr">{{ num(x.takes) }}</td>
              <td class="n adm-ltr">{{ num(x.practiceSessions) }}</td>
              <td class="nowrap" :title="utc(x.lastOpenedAt)">{{ x.lastOpenedAt ? dateTime(x.lastOpenedAt, locale) : '—' }}</td>
              <td class="nowrap" :title="utc(x.updatedAt)">{{ dateOnly(x.updatedAt, locale) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <AdminListState v-bind="list.state.value" :empty-text="t('admin.userTabs.scripts.empty')" @retry="list.reload" @more="list.more" />
    </div>

    <p v-if="failed" class="adm-note" role="alert">{{ t('admin.userTabs.scripts.readFailed') }}</p>
    <div v-if="open" class="adm-panel adm-card-pad" data-testid="script-content">
      <div class="adm-ghead">
        <h2 dir="auto">{{ open.title || t('admin.userTabs.scripts.untitled') }}</h2>
        <button type="button" class="adm-link adm-end" @click="open = null">{{ t('common.close') }}</button>
      </div>
      <MarkedPreview :body="open.body" :marks="open.marks" />
      <h3>{{ t('admin.userTabs.scripts.tries') }}</h3>
      <p v-if="!open.tries.length" class="adm-muted">{{ t('admin.userTabs.scripts.noTries') }}</p>
      <details v-for="v in open.tries" :key="v.id">
        <summary>{{ dateTime(v.createdAt, locale) }} · {{ t(`admin.ai.styles.${v.style ?? 'natural'}`) }} · {{ v.applied ? t('history.applied') : t('history.notApplied') }}</summary>
        <MarkedPreview :body="v.body" :marks="v.marks" />
        <NuxtLink v-if="v.aiCallId && can('ai')" :to="`/admin/ai/call/${encodeURIComponent(v.aiCallId)}`" class="adm-link">{{ t('admin.ai.detail.open') }}</NuxtLink>
      </details>
    </div>
  </section>
</template>
