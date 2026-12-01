<script setup lang="ts" generic="F extends string, S extends string">
/**
 * A list's search box, its tabs (UiPills) and its sort (UiSelect + direction), as on the scripts library (6:18).
 * Shared by the scripts library and the recordings list. On phones the search box shows only while `open` (the page's
 * own search button toggles it). Styles: components/list-toolbar.css.
 */
defineProps<{
  filters: { value: F; label: string }[]
  sortOptions: { value: S; label: string }[]
  /** The sort's current direction: ascending (A to Z, oldest, shortest) or not. */
  ascending: boolean
  placeholder: string
  filterLabel: string
}>()
const filter = defineModel<F>('filter', { required: true })
const sort = defineModel<S>('sort', { required: true })
const reversed = defineModel<boolean>('reversed', { required: true })
const search = defineModel<string>('search', { required: true })
/** Phones: the search box is shown. */
const open = defineModel<boolean>('open', { default: true })
const { t } = useI18n()

const sortModel = computed<S | null>({
  get: () => sort.value,
  set: (v) => {
    if (v) sort.value = v
  },
})

const input = ref<HTMLInputElement>()
defineExpose({ focus: () => input.value?.focus() })
</script>

<template>
  <div class="list-tools">
    <label class="list-tools__search" :class="{ 'is-open': open }">
      <UiGlyph name="search" :size="18" />
      <span class="visually-hidden">{{ placeholder }}</span>
      <!-- Empty, dir="auto" resolves to LTR and drags the placeholder with it; so it only applies to typed text. -->
      <input ref="input" v-model="search" class="list-tools__search-input" type="search" :placeholder="placeholder" :dir="search ? 'auto' : undefined">
    </label>

    <div class="list-tools__row">
      <UiPills v-model="filter" :options="filters" :label="filterLabel" />
      <div class="list-tools__sort">
        <UiSelect v-model="sortModel" class="list-tools__sort-by" :options="sortOptions" size="sm" :label="t('library.sortTitle')" data-testid="sort-by" />
        <button
          type="button"
          class="list-tools__sort-dir"
          :aria-label="t('library.sortReverse')"
          :title="t('library.sortReverse')"
          :aria-pressed="reversed"
          :data-dir="ascending ? 'asc' : 'desc'"
          data-testid="sort-dir"
          @click="reversed = !reversed"
        >
          <UiGlyph :name="ascending ? 'sort-asc' : 'sort-desc'" :size="18" />
        </button>
      </div>
    </div>
  </div>
</template>
