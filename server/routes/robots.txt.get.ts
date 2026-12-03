import { robotsTxt } from '../../app/utils/seo'

export default defineEventHandler(async (event) => {
  const { siteUrl, allowed } = await landingContext(event)
  setHeader(event, 'Content-Type', 'text/plain; charset=utf-8')
  return robotsTxt(siteUrl, allowed)
})
