import { describe, expect, it } from 'vitest'
import { ardCatalog, cleanSeo, DEFAULT_SEO, indexingAllowed, llmsTxt, robotsTxt, seoErrors, SEO_LIMITS, sitemapXml, structuredData } from '../../app/utils/seo'

const SITE = 'https://app.example.com'

describe('landing SEO', () => {
  it('ships built-in wording within the limits', () => {
    expect(seoErrors(DEFAULT_SEO)).toEqual({})
  })

  it('trims and rejects what the service rejects', () => {
    const seo = cleanSeo({ ...DEFAULT_SEO, ar: { title: '  ', description: 'd' }, en: { title: 'a'.repeat(SEO_LIMITS.title + 1), description: 'd' }, imageUrl: 'javascript:alert(1)', agentSummary: '  ' })
    expect(seo.agentSummary).toBeNull()
    expect(seoErrors(seo)).toEqual({ 'ar.title': 'required', 'en.title': 'tooLong', 'imageUrl': 'badUrl' })
  })

  it('never lists staging or a site switched off', () => {
    expect(indexingAllowed(DEFAULT_SEO, 'production')).toBe(true)
    expect(indexingAllowed(DEFAULT_SEO, 'staging')).toBe(false)
    expect(indexingAllowed({ ...DEFAULT_SEO, indexable: false }, 'production')).toBe(false)
    expect(robotsTxt(SITE, false)).toBe('User-agent: *\nDisallow: /\n')
    expect(sitemapXml(SITE, false)).not.toContain('<url>')
    expect(ardCatalog(SITE, false)).toBeNull()
  })

  it('writes robots, sitemap, llms.txt and the agent catalog with absolute addresses', () => {
    expect(robotsTxt(`${SITE}/`, true)).toContain(`Sitemap: ${SITE}/sitemap.xml\nAgentmap: ${SITE}/.well-known/ard.json`)
    expect(sitemapXml(SITE, true)).toContain(`<loc>${SITE}/privacy</loc>`)
    const llms = llmsTxt(SITE, { ...DEFAULT_SEO, agentSummary: 'Two\nlines' }, false)
    expect(llms.split('\n').slice(0, 3)).toEqual(['# tilwprompter', '', '> Two lines'])
    expect(llms).toContain(`(${SITE}/waitlist)`)
    expect(llmsTxt(SITE, DEFAULT_SEO, true)).toContain(`(${SITE}/signup)`)
    const { entries } = ardCatalog(SITE, true) as { entries: { identifier: string; url: string; representativeQueries: string[] }[] }
    expect(entries[0]!.identifier).toBe('urn:air:app.example.com:docs:llms')
    expect(entries[0]!.url).toBe(`${SITE}/llms.txt`)
    expect(entries[0]!.representativeQueries.length).toBeGreaterThanOrEqual(2)
  })

  it('leaves out what needs the site address while it is unknown', () => {
    expect(robotsTxt('', true)).not.toContain('Sitemap')
    expect(sitemapXml('', true)).not.toContain('<url>')
    expect(ardCatalog('', true)).toBeNull()
  })

  it('describes the questions as structured data', () => {
    expect(JSON.stringify(structuredData(SITE, 'en', DEFAULT_SEO, [['Q?', 'A.']]))).toContain('"FAQPage"')
  })
})
