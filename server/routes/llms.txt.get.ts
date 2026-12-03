import { llmsTxt } from '../../app/utils/seo'

export default defineEventHandler(async (event) => {
  const { siteUrl, seo, signupOpen } = await landingContext(event)
  setHeader(event, 'Content-Type', 'text/markdown; charset=utf-8')
  return llmsTxt(siteUrl, seo, signupOpen)
})
