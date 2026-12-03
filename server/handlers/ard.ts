import { ardCatalog } from '../../app/utils/seo'

/** /.well-known/ard.json (registered in nuxt.config: file routes skip dot folders). Empty = not published. */
export default defineEventHandler(async (event) => {
  const { siteUrl, allowed } = await landingContext(event)
  const catalog = ardCatalog(siteUrl, allowed)
  setHeader(event, 'Content-Type', 'application/json; charset=utf-8')
  return catalog ? `${JSON.stringify(catalog, null, 2)}\n` : ''
})
