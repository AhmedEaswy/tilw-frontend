<script setup lang="ts">
/**
 * Reader recovery (T065). 6:79: the reading position couldn't be saved — the prompter stays paused with a
 * notice, the user resumes from here or picks a paragraph. 6:80: "اختر فقرة" lists the paragraphs with the
 * current one selected. Deviation: 6:80 is drawn inside the app navigation; the reader has none, so the
 * card sits on the paper surface on its own (gaps.md).
 */
const props = defineProps<{ title: string; paragraphs: string[]; current: number }>()
const emit = defineEmits<{ resume: []; choose: [i: number]; close: [] }>()
const view = defineModel<'notice' | 'choose'>('view', { default: 'notice' })
const { t } = useI18n()
// The reader frames use Western digits in both languages ("الفقرة 2 من 3", "120 كلمة/د").
const nf = computed(() => new Intl.NumberFormat('en'))

const resumeBtn = ref<{ $el: HTMLElement }>()
const list = ref<HTMLElement>()
watch(view, v => nextTick(() => {
  if (v === 'choose') list.value?.querySelector<HTMLElement>('[aria-current="true"]')?.focus()
  else resumeBtn.value?.$el.focus()
}), { immediate: true })

const prevLine = computed(() => (props.current > 0 ? props.paragraphs[props.current - 1] : ''))
const line = computed(() => props.paragraphs[props.current] ?? '')
const short = (s: string, n = 90) => (s.length > n ? `${s.slice(0, n - 1)}…` : s)
</script>

<template>
  <div v-if="view === 'notice'" class="recovery-view recovery-view--notice" role="alertdialog" aria-labelledby="rec-title" aria-describedby="rec-lede" data-reader-panel>
    <header class="recovery-view__head">
      <p class="recovery-view__name">{{ title }}</p>
      <button type="button" class="recovery-view__link recovery-view__close" @click="emit('close')">{{ t('reader.recovery.close') }}</button>
    </header>
    <div class="recovery-view__notice">
      <div>
        <h2 id="rec-title">{{ t('reader.recovery.title') }}</h2>
        <p id="rec-lede">{{ t('reader.recovery.lede') }}</p>
      </div>
      <button type="button" class="recovery-view__link recovery-view__choose" @click="view = 'choose'">{{ t('reader.recovery.choose') }}</button>
    </div>
    <div class="recovery-view__lines" dir="auto">
      <p v-if="prevLine" class="recovery-view__dim">{{ short(prevLine, 60) }}</p>
      <p class="recovery-view__lit">{{ short(line, 70) }}</p>
    </div>
    <UiButton ref="resumeBtn" tone="cue" class="recovery-view__resume" @click="emit('resume')">{{ t('reader.recovery.resume') }}</UiButton>
  </div>

  <div v-else class="recovery-view recovery-view--choose" data-reader-panel>
    <section class="ui-card recovery-view__card" role="dialog" aria-labelledby="choose-title">
      <p class="ui-kicker">{{ t('reader.recovery.kicker') }}</p>
      <h2 id="choose-title">{{ t('reader.recovery.chooseTitle') }}</h2>
      <p class="recovery-view__sub">{{ title }}</p>
      <ol ref="list" class="recovery-view__list">
        <li v-for="(p, i) in paragraphs" :key="i">
          <button type="button" :aria-current="i === current ? 'true' : undefined" @click="emit('choose', i)">
            <span class="recovery-view__n">{{ nf.format(i + 1) }}</span>
            <span class="recovery-view__txt" dir="auto">{{ short(p) }}</span>
          </button>
        </li>
      </ol>
      <button type="button" class="recovery-view__link recovery-view__cancel" @click="view = 'notice'">{{ t('reader.recovery.cancel') }}</button>
    </section>
  </div>
</template>
