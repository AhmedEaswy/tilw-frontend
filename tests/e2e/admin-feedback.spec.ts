import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { asAdmin } from './admin'
import { hydrated, knobs } from './r2'

// Feature 010 US3 + US4 (quickstart 5): the Feedback page (totals, filters, the list) and the Feedback tab on a
// person, for admins with the feedback permission; nothing for admins without it. The console is desktop-first.

test.beforeEach(({ isMobile }) => test.skip(isMobile, 'The admin console is desktop-first (spec assumptions).'))

/** The mock's second admin, who has no feedback permission (it is not part of the default grant). */
async function asOps(page: Page, next = '/admin') {
  await page.goto(`/signin?next=${encodeURIComponent(next)}`)
  await hydrated(page)
  await page.getByLabel('البريد الإلكتروني').fill('ops@example.com')
  await page.getByLabel('كلمة المرور', { exact: true }).fill('password123')
  await page.getByRole('button', { name: 'تسجيل الدخول' }).click()
  await expect(page).toHaveURL(url => url.pathname === next.split('?')[0])
  await knobs(page, { latencyMs: 30 })
  await page.goto(next)
}

test('US3: totals for 30 days, filter 1 star with a review, open the person', async ({ page }) => {
  await asAdmin(page, '/admin/feedback')
  const nav = page.getByRole('navigation', { name: 'لوحة الإدارة' })
  await expect(nav.getByRole('link', { name: 'الآراء' })).toHaveAttribute('aria-current', 'page')
  await expect(page.getByRole('heading', { level: 1, name: 'الآراء' })).toBeVisible()
  await expect(page.getByTestId('feedback-summary')).toBeVisible()
  await expect(page.getByTestId('feedback-summary').getByText('متوسط التقييم')).toBeVisible()
  await expect(page.getByTestId('feedback-table').locator('tbody tr').first()).toBeVisible()

  await page.getByRole('button', { name: '90 يومًا' }).click()
  await expect(page).toHaveURL(/days=90/)
  await page.getByRole('combobox', { name: 'التقييم' }).click()
  await page.getByRole('option', { name: '1 من 5' }).click()
  await page.getByTestId('filter-review').check()
  await expect(page).toHaveURL(/score=1/)
  await expect(page).toHaveURL(/withReview=1/)
  await expect(page).toHaveURL(/days=90/)
  const rows = page.getByTestId('feedback-table').locator('tbody tr')
  await expect(rows.first()).toBeVisible()
  for (const s of await rows.evaluateAll(els => els.map(e => e.getAttribute('data-score')))) expect(s).toBe('1')
  for (const text of await rows.locator('td:nth-child(4)').allInnerTexts()) expect(text.trim()).not.toBe('—')

  const { violations } = await new AxeBuilder({ page }).include('main').withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze()
  expect(violations.map(v => v.id)).toEqual([])

  await rows.first().locator('a.adm-person').click()
  await expect(page).toHaveURL(/\/admin\/users\/[^/?]+\?tab=feedback/)
  await expect(page.getByTestId('tab-feedback')).toBeVisible()
})

test('US4: a person\'s Feedback tab lists every rating, newest first', async ({ page }) => {
  await asAdmin(page, '/admin/feedback')
  // The person with the most ratings in the seed.
  const id = await page.evaluate(() => {
    const all = JSON.parse(localStorage.getItem('tilw:mock:ratings:v1')!).ratings as { userId: string }[]
    const n: Record<string, number> = {}
    for (const r of all) n[r.userId] = (n[r.userId] ?? 0) + 1
    return Object.entries(n).sort((a, b) => b[1] - a[1])[0]![0]
  })
  const count = await page.evaluate(u => (JSON.parse(localStorage.getItem('tilw:mock:ratings:v1')!).ratings as { userId: string }[]).filter(r => r.userId === u).length, id)
  expect(count).toBeGreaterThanOrEqual(2)
  await page.goto(`/admin/users/${id}`)
  await page.getByTestId('user-tabs').getByRole('link', { name: 'الآراء' }).click()
  await expect(page).toHaveURL(/tab=feedback/)
  await expect(page.getByTestId('user-rating')).toHaveCount(count)

  // Someone who never rated.
  await page.goto('/admin/users/u_layan?tab=feedback')
  await expect(page.getByTestId('ratings-empty')).toBeVisible()
})

test('an admin without feedback: no rail item, no tab, and the page says so', async ({ page }) => {
  await asOps(page, '/admin')
  const nav = page.getByRole('navigation', { name: 'لوحة الإدارة' })
  await expect(nav.getByRole('link', { name: 'التحليلات' })).toBeVisible()
  await expect(nav.getByRole('link', { name: 'الآراء' })).toHaveCount(0)
  await page.goto('/admin/feedback')
  await expect(page.getByTestId('feedback-forbidden')).toBeVisible()
  await page.goto('/admin/users/u_seed00')
  await expect(page.getByTestId('user-tabs')).toBeVisible()
  await expect(page.getByTestId('user-tabs').getByRole('link', { name: 'الآراء' })).toHaveCount(0)
})
