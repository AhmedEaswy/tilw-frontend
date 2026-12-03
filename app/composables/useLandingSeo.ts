import { LANDING } from '~/content/landing'
import type { PublicSettings } from '~/services/types'
import { ARD_PATH, fetchPublicSettings, indexingAllowed, resolveSeo, shareImage, siteLink, structuredData } from '~/utils/seo'

/**
 * The landing page's head: title, description, social cards, structured data. The prerendered HTML carries what the
 * admin had saved when the site was built; the browser then applies the current public settings.
 */
export function useLandingSeo(settings: Ref<PublicSettings | null>) {
  const config = useRuntimeConfig().public
  const { locale } = useI18n()
  const { data: built } = useAsyncData('landing-seo', async () =>
    import.meta.server ? (await fetchPublicSettings(config.servicesMode, config.apiBaseUrl))?.seo ?? null : null,
  )
  const lang = computed(() => (locale.value === 'en' ? 'en' : 'ar'))
  // An answer without `seo` is an unreachable or older service: keep what the page was built with.
  const seo = computed(() => resolveSeo(settings.value?.seo !== undefined ? settings.value.seo : built.value))
  const allowed = computed(() => indexingAllowed(seo.value, config.environment))
  const siteUrl = config.siteUrl

  useSeoMeta({
    title: () => seo.value[lang.value].title,
    description: () => seo.value[lang.value].description,
    robots: () => (allowed.value ? 'index, follow, max-image-preview:large' : 'noindex'),
    ogType: 'website',
    ogSiteName: 'tilwprompter',
    ogTitle: () => seo.value[lang.value].title,
    ogDescription: () => seo.value[lang.value].description,
    ogUrl: siteUrl ? siteLink(siteUrl, '/') : undefined,
    ogImage: () => shareImage(siteUrl, seo.value),
    ogLocale: () => (lang.value === 'en' ? 'en_US' : 'ar_AR'),
    twitterCard: 'summary_large_image',
  })
  if (siteUrl) useHead({ link: [{ rel: 'canonical', href: siteLink(siteUrl, '/') }] })
  // `ard` is newer than the head library's list of link types, hence the cast.
  const agentCatalog = { rel: 'ard' as 'alternate', href: siteLink(siteUrl, ARD_PATH) }
  useHead(() => ({
    link: siteUrl && allowed.value ? [agentCatalog] : [],
    script: [{
      key: 'ld-json',
      type: 'application/ld+json' as const,
      // "<" escaped so saved wording can never close the script element.
      innerHTML: JSON.stringify(structuredData(siteUrl, lang.value, seo.value, LANDING[lang.value].faq.questions)).replace(/</g, '\\u003c'),
    }],
  }))
}
