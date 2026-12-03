/**
 * What search engines and AI agents read: the landing page's wording, robots.txt, sitemap.xml, llms.txt, the ARD
 * catalog and the structured data. Pure functions, shared by the pages, the prerendered server routes and the mock.
 * Relative imports only (types), so the server routes can use it too.
 */
import type { LandingSeo, LandingSeoText, PublicSettings } from '../services/types'

export const SEO_LIMITS = { title: 70, description: 200, agentSummary: 600, imageUrl: 500 } as const

/** Used until an admin saves their own wording. */
export const DEFAULT_SEO: LandingSeo = {
  ar: {
    title: 'tilwprompter · ملقّن يتحكم فيه هاتفك',
    description: 'ملقّن بالعربية والإنجليزية: اكتب نصك، تحكّم بالقراءة من هاتفك، وسجّل من المتصفح. تسجيلاتك تبقى على جهازك.',
  },
  en: {
    title: 'tilwprompter · The teleprompter your phone controls',
    description: 'Write your script, control the reading from your phone and record in the browser. Arabic and English; recordings stay on your device.',
  },
  imageUrl: null,
  indexable: true,
  agentSummary: null,
}

const DEFAULT_AGENT_SUMMARY = 'tilwprompter is a web teleprompter in Arabic and English. People write a script, rehearse it with a phone as the remote control, and record themselves in the browser. Recordings stay on the person\'s own device.'

/** The only pages search engines may list. Everything else asks not to be listed. */
export const INDEXABLE_PATHS = ['/', '/privacy', '/terms']

export const OG_IMAGE_PATH = '/og.png'

export function resolveSeo(saved: LandingSeo | null | undefined): LandingSeo {
  return saved ?? DEFAULT_SEO
}

const blank = (v: string | null | undefined) => (v?.trim() ? v.trim() : null)

/** What the form sends: trimmed, with empty optional fields as null. */
export function cleanSeo(input: LandingSeo): LandingSeo {
  const text = (t: LandingSeoText) => ({ title: t.title.trim(), description: t.description.trim() })
  return {
    ar: text(input.ar),
    en: text(input.en),
    imageUrl: blank(input.imageUrl),
    indexable: input.indexable,
    agentSummary: blank(input.agentSummary),
  }
}

export type SeoError = 'required' | 'tooLong' | 'badUrl'

/** The same rules as the service, keyed like its field errors (`ar.title`). */
export function seoErrors(seo: LandingSeo): Record<string, SeoError> {
  const errors: Record<string, SeoError> = {}
  for (const lang of ['ar', 'en'] as const) {
    for (const field of ['title', 'description'] as const) {
      const value = seo[lang][field]
      if (!value) errors[`${lang}.${field}`] = 'required'
      else if (value.length > SEO_LIMITS[field]) errors[`${lang}.${field}`] = 'tooLong'
    }
  }
  if (seo.imageUrl && (!/^https:\/\/[^\s/]+\.\S+$/.test(seo.imageUrl) || seo.imageUrl.length > SEO_LIMITS.imageUrl)) errors.imageUrl = 'badUrl'
  if (seo.agentSummary && seo.agentSummary.length > SEO_LIMITS.agentSummary) errors.agentSummary = 'tooLong'
  return errors
}

/** Staging is never listed, whatever the admin chose. */
export function indexingAllowed(seo: LandingSeo, environment: string): boolean {
  return environment !== 'staging' && seo.indexable
}

/** `path` on the public site; stays relative while the site address is not configured. */
export function siteLink(siteUrl: string, path: string): string {
  return `${siteUrl.replace(/\/+$/, '')}${path}`
}

export function shareImage(siteUrl: string, seo: LandingSeo): string {
  return seo.imageUrl ?? siteLink(siteUrl, OG_IMAGE_PATH)
}

export function robotsTxt(siteUrl: string, allowed: boolean): string {
  if (!allowed) return 'User-agent: *\nDisallow: /\n'
  const lines = ['User-agent: *', 'Disallow: /app/', 'Disallow: /admin', 'Disallow: /remote', 'Disallow: /__mock', 'Allow: /']
  if (siteUrl) lines.push('', `Sitemap: ${siteLink(siteUrl, '/sitemap.xml')}`, `Agentmap: ${siteLink(siteUrl, ARD_PATH)}`)
  return `${lines.join('\n')}\n`
}

const xml = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** A sitemap needs absolute addresses, so it is empty until the site address is configured. */
export function sitemapXml(siteUrl: string, allowed: boolean): string {
  const urls = siteUrl && allowed ? INDEXABLE_PATHS.map(p => `  <url><loc>${xml(siteLink(siteUrl, p))}</loc></url>`) : []
  return ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">', ...urls, '</urlset>', ''].join('\n')
}

/** llmstxt.org: an H1, a quoted summary, then sections of Markdown links. */
export function llmsTxt(siteUrl: string, seo: LandingSeo, signupOpen: boolean): string {
  const link = (label: string, path: string, note: string) => `- [${label}](${siteLink(siteUrl, path)}): ${note}`
  const summary = (seo.agentSummary ?? DEFAULT_AGENT_SUMMARY).replace(/\s+/g, ' ')
  return [
    '# tilwprompter',
    '',
    `> ${summary}`,
    '',
    seo.en.description,
    '',
    '## Pages',
    '',
    link('Home', '/', 'what the product does, plans and common questions (Arabic by default)'),
    signupOpen
      ? link('Create an account', '/signup', 'sign-up is open; the free plan needs no payment')
      : link('Join the waitlist', '/waitlist', 'sign-up is by invitation for now'),
    link('Sign in', '/signin', 'for existing accounts'),
    '',
    '## Optional',
    '',
    link('Privacy', '/privacy', 'what is stored and where'),
    link('Terms', '/terms', 'terms of use'),
    '',
  ].join('\n')
}

export const ARD_PATH = '/.well-known/ard.json'

/**
 * Agentic Resource Discovery catalog. Tilw offers agents no server or API yet, so the one honest entry is the
 * llms.txt description. Needs the site's host for the identifier; null when it cannot be published.
 */
export function ardCatalog(siteUrl: string, allowed: boolean): object | null {
  if (!siteUrl || !allowed) return null
  const host = new URL(siteUrl).hostname
  return {
    entries: [
      {
        identifier: `urn:air:${host}:docs:llms`,
        displayName: 'tilwprompter overview for agents',
        type: 'text/markdown',
        url: siteLink(siteUrl, '/llms.txt'),
        representativeQueries: [
          'What is tilwprompter?',
          'Find a teleprompter that a phone can control',
          'How do I join tilwprompter?',
        ],
      },
    ],
  }
}

export function structuredData(
  siteUrl: string,
  lang: 'ar' | 'en',
  seo: LandingSeo,
  questions: readonly (readonly string[])[],
): object {
  const home = siteLink(siteUrl, '/')
  return {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Organization', '@id': `${home}#org`, 'name': 'tilwprompter', 'url': home, 'logo': siteLink(siteUrl, '/pwa/pwa-512x512.png') },
      { '@type': 'WebSite', '@id': `${home}#site`, 'name': 'tilwprompter', 'url': home, 'inLanguage': lang, 'publisher': { '@id': `${home}#org` } },
      {
        '@type': 'SoftwareApplication',
        'name': 'tilwprompter',
        'description': seo[lang].description,
        'url': home,
        'image': shareImage(siteUrl, seo),
        'applicationCategory': 'MultimediaApplication',
        'operatingSystem': 'Web',
        'offers': { '@type': 'Offer', 'price': '0', 'priceCurrency': 'USD' },
      },
      {
        '@type': 'FAQPage',
        'mainEntity': questions.map(([q, a]) => ({ '@type': 'Question', 'name': q, 'acceptedAnswer': { '@type': 'Answer', 'text': a } })),
      },
    ],
  }
}

/**
 * The public settings at build time (and for the prerendered routes), so the generated pages carry what the admin
 * saved. Null in mock mode, without an absolute API address, or when the service can't be reached.
 */
export async function fetchPublicSettings(servicesMode: string, apiBaseUrl: string): Promise<PublicSettings | null> {
  if (servicesMode !== 'http' || !/^https?:\/\//.test(apiBaseUrl)) return null
  try {
    const response = await fetch(`${apiBaseUrl.replace(/\/+$/, '')}/api/settings`, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(5000) })
    if (!response.ok) throw new Error(`status ${response.status}`)
    return await response.json() as PublicSettings
  } catch (e) {
    console.warn(`SEO: the public settings could not be read, using the built-in wording (${e instanceof Error ? e.message : e})`)
    return null
  }
}
