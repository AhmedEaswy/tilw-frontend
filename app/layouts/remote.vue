<script setup lang="ts">
import '~/assets/css/features/app/index.css'
/**
 * Feature 004 (Figma L4 `278:164`, L5 `278:273`): the phone remote's frame — brand and language only, no studio
 * chrome, on the dark stage. The phone has no account here.
 */
const { t, locale, setLocale } = useI18n()
const router = useRouter()
// Back to where the remote was opened from; a QR or a typed address has no history here, so home.
function back() {
  if (window.history.state?.back) router.back()
  else void navigateTo('/')
}
// The moment the phone links to the studio, the name comes out of the mark.
const remote = useRemoteStore()
const other = computed(() => (locale.value === 'ar' ? 'en' : 'ar'))
async function switchLocale() {
  const next = other.value
  try { localStorage.setItem('tilw:remote:locale', next) } catch { /* private mode */ }
  await setLocale(next)
}
</script>

<template>
  <div class="remote-layout">
    <header class="remote-layout__bar">
      <button type="button" class="remote-layout__back" :aria-label="t('common.back')" @click="back">
        <UiGlyph name="arrow-back" :size="20" />
      </button>
      <LogoMotion motion="open" layout="signature" surface="stage" :width="150" :autoplay="false" :play-key="remote.state?.phase === 'connected'" label="tilwprompter" />
      <button type="button" class="remote-layout__lang" @click="switchLocale">
        <UiGlyph name="language" :size="18" />
        <span :lang="other">{{ other === 'en' ? 'English' : 'العربية' }}</span>
      </button>
    </header>
    <main class="remote-layout__body">
      <slot />
    </main>
  </div>
</template>
