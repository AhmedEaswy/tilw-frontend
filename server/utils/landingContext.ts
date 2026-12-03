import type { H3Event } from 'h3'
import { fetchPublicSettings, indexingAllowed, resolveSeo } from '../../app/utils/seo'

/** What the prerendered text files are built from: the saved SEO, the site address and whether to be listed. */
export async function landingContext(event: H3Event) {
  const config = useRuntimeConfig(event).public
  const settings = await fetchPublicSettings(config.servicesMode, config.apiBaseUrl)
  const seo = resolveSeo(settings?.seo)
  return {
    seo,
    siteUrl: config.siteUrl,
    allowed: indexingAllowed(seo, config.environment),
    signupOpen: settings?.signupMode === 'open',
  }
}
