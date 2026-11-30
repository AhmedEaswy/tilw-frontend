<script setup lang="ts">
/** Feature 007 · user detail · Activity: every admin change to this account (the audit log filtered to them), paged. */
import { qk } from '~/services/query/keys'

const props = defineProps<{ userId: string }>()
const { t } = useI18n()
const services = useServices()
const list = usePagedQuery({
  key: () => qk.admin.userTab(props.userId, 'activity'),
  fetch: cursor => services.admin.auditLog({ targetType: 'User', targetId: props.userId }, cursor),
})
</script>

<template>
  <section class="adm-group" data-testid="tab-activity">
    <div class="adm-ghead">
      <h2>{{ t('admin.userTabs.activity.title') }}</h2>
      <NuxtLink class="adm-link adm-end" :to="`/admin/audit?targetType=User&targetId=${encodeURIComponent(userId)}`">{{ t('admin.detail.fullLog') }}</NuxtLink>
    </div>
    <div class="adm-panel">
      <AuditTable v-if="list.items.value.length" :entries="list.items.value" compact />
      <AdminListState v-bind="list.state.value" :empty-text="t('admin.detail.noActivity')" @retry="list.reload" @more="list.more" />
    </div>
  </section>
</template>
