<script setup lang="ts">
/**
 * The states under every list, in one place: first-load skeleton, load error with Retry, empty, and the paged footer
 * ("N shown" + Load more, or the end). Pass the list's state straight through:
 *
 *   <UiListState v-bind="list.state.value" :empty-text="t('…')" @retry="list.reload" @more="list.more" />
 *
 * Each slot (`skeleton`, `error`, `empty`, `more`, `end`) replaces one state's markup, so an area keeps its own look
 * (AdminListState is this component with the admin console's markup) while the rules for which state shows live here.
 */
const props = defineProps<{
  loading: boolean
  loaded: boolean
  error: unknown
  empty: boolean
  done?: boolean
  paged?: boolean
  count?: number
  emptyText?: string
}>()
const emit = defineEmits<{ retry: []; more: [] }>()
const { t } = useI18n()
const errorText = useErrorText()

type State = 'skeleton' | 'error' | 'empty' | 'more' | 'end' | 'none'
const state = computed<State>(() => {
  if (!props.loaded && props.loading) return 'skeleton'
  if (props.error) return 'error'
  if (props.loaded && props.empty) return 'empty'
  if (props.paged && props.loaded) return props.done ? 'end' : 'more'
  return 'none'
})
const retry = () => emit('retry')
const more = () => emit('more')
</script>

<template>
  <slot v-if="state === 'skeleton'" name="skeleton">
    <div class="ui-list-state"><UiSkeleton h="120px" /></div>
  </slot>
  <slot v-else-if="state === 'error'" name="error" :error="error" :message="errorText(error)" :retry="retry">
    <div class="ui-list-state" role="alert">
      <span class="ui-list-state__error">{{ errorText(error) }}</span>
      <UiButton tone="secondary" size="sm" @click="retry">{{ t('common.retry') }}</UiButton>
    </div>
  </slot>
  <slot v-else-if="state === 'empty'" name="empty" :text="emptyText">
    <p class="ui-list-state__empty">{{ emptyText }}</p>
  </slot>
  <slot v-else-if="state === 'more'" name="more" :more="more" :loading="loading" :count="count">
    <div class="ui-list-state">
      <UiButton tone="secondary" size="sm" :loading="loading" @click="more">{{ t('common.loadMore') }}</UiButton>
    </div>
  </slot>
  <slot v-else-if="state === 'end'" name="end" :count="count" />
</template>
