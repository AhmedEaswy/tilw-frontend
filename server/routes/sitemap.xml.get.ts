import { sitemapXml } from '../../app/utils/seo'

export default defineEventHandler(async (event) => {
  const { siteUrl, allowed } = await landingContext(event)
  setHeader(event, 'Content-Type', 'application/xml; charset=utf-8')
  return sitemapXml(siteUrl, allowed)
})
