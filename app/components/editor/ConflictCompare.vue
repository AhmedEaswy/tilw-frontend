<script setup lang="ts">
/**
 * "Script conflict · compare source copies" (6:72) and "confirm replacement" (6:73).
 * Shown when the account copy changed somewhere else while this device had unsaved edits.
 * Choices: save my edits as a new script, use the account copy (after confirming), or go back.
 */
const props = defineProps<{ mine: { title: string; body: string }; theirs: { title: string; body: string } }>()
const emit = defineEmits<{ saveMine: []; useTheirs: []; back: [] }>()
const { t } = useI18n()
const confirming = ref(false)
const busy = defineModel<boolean>('busy', { default: false })

/** Show the first paragraph that differs, so the difference is visible at a glance (as in 6:72). */
const diff = computed(() => {
  const a = splitParagraphs(props.mine.body)
  const b = splitParagraphs(props.theirs.body)
  const n = Math.max(a.length, b.length)
  for (let i = 0; i < n; i++) if (a[i] !== b[i]) return { mine: a[i] ?? '', theirs: b[i] ?? '', index: i }
  return { mine: a[0] ?? '', theirs: b[0] ?? '', index: 0 }
})
const titleDiffers = computed(() => props.mine.title !== props.theirs.title)
</script>

<template>
  <section v-if="!confirming" class="conflict-compare">
    <h1 class="conflict-compare__title">{{ t('editor.conflict.title') }}</h1>
    <p class="ui-lede ui-lede--lg conflict-compare__lede">{{ t('editor.conflict.lede') }}</p>
    <div class="conflict-compare__copies">
      <article class="conflict-compare__copy conflict-compare__copy--mine">
        <h2 class="conflict-compare__copy-title">{{ t('editor.conflict.mine') }}</h2>
        <p class="conflict-compare__where">{{ t('editor.conflict.mineWhere') }}</p>
        <p v-if="titleDiffers" class="conflict-compare__name" dir="auto">{{ mine.title }}</p>
        <p class="conflict-compare__txt" dir="auto">{{ diff.mine || '—' }}</p>
      </article>
      <article class="conflict-compare__copy conflict-compare__copy--theirs">
        <h2 class="conflict-compare__copy-title">{{ t('editor.conflict.theirs') }}</h2>
        <p class="conflict-compare__where">{{ t('editor.conflict.theirsWhere') }}</p>
        <p v-if="titleDiffers" class="conflict-compare__name" dir="auto">{{ theirs.title }}</p>
        <p class="conflict-compare__txt" dir="auto">{{ diff.theirs || '—' }}</p>
      </article>
    </div>
    <p v-if="diff.index > 0" class="conflict-compare__where">{{ t('editor.conflict.paragraph', { n: diff.index + 1 }) }}</p>
    <div class="ui-actions ui-actions--center conflict-compare__acts">
      <UiButton :loading="busy" @click="emit('saveMine')">{{ t('editor.conflict.saveMine') }}</UiButton>
      <UiButton tone="secondary" :disabled="busy" @click="confirming = true">{{ t('editor.conflict.useTheirs') }}</UiButton>
      <button type="button" class="conflict-compare__back" @click="emit('back')">{{ t('editor.conflict.back') }}</button>
    </div>
  </section>

  <section v-else class="conflict-compare conflict-compare--confirm" role="alertdialog" aria-labelledby="cf-t" aria-describedby="cf-d">
    <p class="ui-kicker">{{ t('editor.conflict.review') }}</p>
    <h1 id="cf-t" class="conflict-compare__title">{{ t('editor.conflict.confirmTitle') }}</h1>
    <p id="cf-d" class="ui-lede ui-lede--xl conflict-compare__lede">{{ t('editor.conflict.confirmLede') }}</p>
    <div class="ui-actions ui-actions--center ui-actions--between conflict-compare__acts">
      <UiButton @click="emit('useTheirs')">{{ t('editor.conflict.useTheirs') }}</UiButton>
      <UiButton tone="secondary" @click="confirming = false">{{ t('common.back') }}</UiButton>
    </div>
  </section>
</template>
