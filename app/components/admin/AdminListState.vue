<script setup lang="ts">
/**
 * Feature 006 (FR-005): the shared states under an admin list, in the console's look. Which state shows is decided
 * by UiListState; this only supplies the admin markup (skeleton band, error + Retry, empty text, "N shown" + Load more).
 */
defineProps<{ loading: boolean; loaded: boolean; error: unknown; empty: boolean; done?: boolean; paged?: boolean; emptyText?: string; count?: number }>()
const emit = defineEmits<{ retry: []; more: [] }>()
const { t } = useI18n()
</script>

<template>
  <UiListState
    :loading="loading" :loaded="loaded" :error="error" :empty="empty" :done="done" :paged="paged" :count="count"
    @retry="emit('retry')" @more="emit('more')"
  >
    <template #skeleton><div class="adm-more"><UiSkeleton h="120px" /></div></template>
    <template #error="{ message, retry }">
      <div class="adm-more" role="alert">
        <span class="adm-err">{{ message }}</span>
        <button type="button" class="adm-btn" @click="retry">{{ t('common.retry') }}</button>
      </div>
    </template>
    <template #empty><UiEmptyLine class="adm-empty" centered bare motion="blink" :text="emptyText ?? t('admin.list.empty')" /></template>
    <template #more="{ more, loading: busy }">
      <div class="adm-more">
        <span v-if="count !== undefined" class="adm-muted" aria-live="polite">{{ t('admin.list.shown', { n: count }) }}</span>
        <button type="button" class="adm-btn" :disabled="busy" @click="more">{{ busy ? t('admin.list.loading') : t('admin.list.more') }}</button>
      </div>
    </template>
    <template #end>
      <div class="adm-more">
        <span v-if="count !== undefined" class="adm-muted" aria-live="polite">{{ t('admin.list.shown', { n: count }) }}</span>
        <span class="adm-muted">{{ t('admin.list.end') }}</span>
      </div>
    </template>
  </UiListState>
</template>
