<script setup lang="ts">
/**
 * Feature 010, design A: the corner rating card. Not a dialog: no scrim, no focus trap, and it never takes focus
 * (constitution V). Ask → sending → thanks; an error keeps the score and review for a retry. From the menu it opens
 * prefilled with the person's latest rating.
 */
import { RATING_REVIEW_MAX, isPortError, type RatingScore } from '~/services/types'

const { t } = useI18n()
const config = useRuntimeConfig()
const prompt = useRatingPrompt()
const services = useServices()

type Phase = 'ask' | 'sending' | 'sent' | 'error'
const phase = ref<Phase>('ask')
const score = ref<RatingScore | null>(null)
const review = ref('')
const sentScore = ref<RatingScore | null>(null)
const errorText = ref('')
const titleId = useId()
const reviewId = useId()

// From the menu, start from what the person said last time (FR-010).
if (prompt.state.source === 'menu' && prompt.state.latest) {
  score.value = prompt.state.latest.score as RatingScore
  review.value = prompt.state.latest.review ?? ''
}

const scoreWord = computed(() => (score.value ? t(`rating.scores.${score.value}`) : t('rating.pick')))
const count = computed(() => review.value.length)
const happy = computed(() => (sentScore.value ?? 0) >= 4)

onMounted(() => prompt.rendered())

async function send() {
  if (!score.value || phase.value === 'sending') return
  phase.value = 'sending'
  const text = review.value.trim()
  try {
    const r = await services.ratings.rate({
      score: score.value,
      ...(text ? { review: text } : {}),
      source: prompt.state.source,
      via: 'web',
      appVersion: String(config.public.appVersion ?? '') || undefined,
    })
    sentScore.value = r.score
    prompt.sent(r)
    phase.value = 'sent'
    armAutoClose()
  } catch (e) {
    errorText.value = isPortError(e, 'rate_limited') ? t('rating.errors.limit') : isPortError(e, 'network') ? t('rating.errors.network') : t('rating.errors.generic')
    phase.value = 'error'
  }
}

function dismiss() {
  if (phase.value === 'sent') prompt.close()
  else prompt.dismiss()
}

// The thanks closes itself after 8 s with no interaction (research R7).
let autoClose: ReturnType<typeof setTimeout> | undefined
function armAutoClose() {
  clearTimeout(autoClose)
  autoClose = setTimeout(() => prompt.close(), 8000)
}
const holdAutoClose = () => phase.value === 'sent' && clearTimeout(autoClose)
onBeforeUnmount(() => clearTimeout(autoClose))
</script>

<template>
  <section
    class="rating-card"
    :aria-labelledby="titleId"
    data-testid="rating-card"
    @keydown.esc.stop="dismiss"
    @pointerenter="holdAutoClose"
    @focusin="holdAutoClose"
  >
    <template v-if="phase !== 'sent'">
      <div class="rating-card__head">
        <div class="rating-card__text">
          <h2 :id="titleId" class="rating-card__title">{{ t('rating.title') }}</h2>
          <p class="rating-card__line">{{ t('rating.line') }}</p>
        </div>
        <button type="button" class="rating-card__close" :aria-label="t('rating.close')" @click="dismiss">
          <UiGlyph name="close" :size="18" />
        </button>
      </div>

      <div class="rating-card__score">
        <RatingStars v-model="score" :disabled="phase === 'sending'" />
        <span class="rating-card__word" aria-hidden="true">{{ scoreWord }}</span>
      </div>

      <div class="rating-card__review">
        <label :for="reviewId" class="rating-card__label">
          {{ t('rating.reviewLabel') }} <span class="rating-card__optional">{{ t('rating.optional') }}</span>
        </label>
        <textarea
          :id="reviewId"
          v-model="review"
          class="rating-card__textarea"
          rows="3"
          :maxlength="RATING_REVIEW_MAX"
          :placeholder="t('rating.reviewPlaceholder')"
          :disabled="phase === 'sending'"
          :aria-describedby="`${reviewId}-count`"
          data-testid="rating-review"
        />
        <span :id="`${reviewId}-count`" class="rating-card__count">{{ t('rating.count', { n: count, max: RATING_REVIEW_MAX }) }}</span>
      </div>

      <p v-if="phase === 'error'" class="rating-card__error" role="alert">{{ errorText }}</p>

      <div class="rating-card__actions">
        <UiButton class="rating-card__send" :disabled="!score" :loading="phase === 'sending'" data-testid="rating-send" @click="send">
          {{ phase === 'error' ? t('rating.retry') : t('rating.send') }}
        </UiButton>
        <UiButton tone="ghost" class="rating-card__later" :disabled="phase === 'sending'" data-testid="rating-later" @click="dismiss">
          {{ t('rating.later') }}
        </UiButton>
      </div>
    </template>

    <template v-else>
      <div class="rating-card__head" role="status">
        <span class="rating-card__done" aria-hidden="true"><UiGlyph name="check" :size="22" /></span>
        <div class="rating-card__text">
          <h2 :id="titleId" class="rating-card__title">{{ t('rating.thanksTitle') }}</h2>
          <p class="rating-card__line">{{ t('rating.thanksLine') }}</p>
        </div>
        <button type="button" class="rating-card__close" :aria-label="t('rating.close')" data-testid="rating-close" @click="dismiss">
          <UiGlyph name="close" :size="18" />
        </button>
      </div>
      <InstallAppButton v-if="happy" wrap-class="rating-card__install" button-class="rating-card__install-btn">
        {{ t('rating.install') }}
      </InstallAppButton>
    </template>
  </section>
</template>
