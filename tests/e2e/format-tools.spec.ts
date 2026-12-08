import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { aiKnobs, signIn } from './r2'

// Feature 012: reading tools (bold, lists, quote, poem) in the editor, the formatter and the prompter, and format tries
// kept in history (frontend/specs/012-format-tools/plan.md §8).

async function openDrawer(page: Page, id: string) {
  await page.goto(`/app/scripts/${id}`)
  await page.getByTestId('tools-format').click()
  const drawer = page.getByTestId('format-drawer')
  await expect(drawer).toBeVisible()
  return drawer
}

test('the tool strip: all on by default, toggles by keyboard, and formats with only the tools that are on', async ({ page }) => {
  await signIn(page)
  await aiKnobs(page, { everyTool: true })
  const drawer = await openDrawer(page, 's_letter')
  const tools = drawer.getByTestId('format-tools')
  await expect(tools.getByRole('button', { pressed: true })).toHaveCount(7)
  await expect(drawer.getByText('7 من 7 أدوات مفعّلة · مرّر لترى المزيد')).toBeVisible()
  const { violations } = await new AxeBuilder({ page }).include('[data-testid="format-drawer"]').withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze()
  expect(violations.map(v => v.id)).toEqual([])

  // Keyboard only: turn every tool off, then Bold back on.
  await drawer.getByTestId('format-tools-all').focus()
  await page.keyboard.press('Enter')
  await expect(tools.getByRole('button', { pressed: true })).toHaveCount(0)
  await tools.getByRole('button', { name: 'خط عريض' }).focus()
  await page.keyboard.press('Space')
  await expect(tools.getByRole('button', { name: 'خط عريض' })).toHaveAttribute('aria-pressed', 'true')
  await drawer.getByTestId('format-style-calm').check()

  await expect(drawer.getByTestId('format-go')).not.toContainText('رصيد') // buttons never show credits
  await drawer.getByTestId('format-go').click()
  await expect(drawer.getByTestId('format-preview')).toBeVisible()
  await expect(drawer.getByTestId('format-tags')).toContainText('هادئ')
  await expect(drawer.getByTestId('format-tags')).toContainText('خط عريض')
  // The fake model answered with a quote and a list too: those tools were off, so they are dropped.
  await expect(drawer.locator('.marked-preview__line.is-quote, .marked-preview__line.is-li')).toHaveCount(0)
})

test('a custom style refused for a link costs nothing', async ({ page }) => {
  await signIn(page)
  const drawer = await openDrawer(page, 's_letter')
  await drawer.getByTestId('format-style-custom').check()
  await drawer.getByTestId('format-rule').fill('افعل مثل www.example.com تماماً')
  await drawer.getByTestId('format-go').click()
  await expect(drawer.getByRole('alert')).toHaveText('لا يمكن استخدام روابط في الأسلوب الخاص.')
  await expect(drawer.getByTestId('format-balance')).toHaveText('رصيدك الآن: 20')
})

test('each try is kept in history and an earlier try applies again without a charge', async ({ page }) => {
  await signIn(page)
  let drawer = await openDrawer(page, 's_opening')
  await drawer.getByTestId('format-style-short_lines').check()
  await drawer.getByTestId('format-go').click()
  await expect(drawer.getByTestId('format-preview')).toBeVisible()
  // Wide screens keep the styles beside the result; the phone goes back to them.
  const restyle = drawer.getByTestId('format-restyle')
  if (await restyle.isVisible()) await restyle.click()
  await drawer.getByTestId('format-style-minimal').check()
  await drawer.getByTestId('format-go').click()
  await expect(drawer.getByTestId('format-tries')).toContainText('أسطر قصيرة')
  await drawer.getByRole('button', { name: 'إغلاق' }).click()

  await page.getByRole('button', { name: 'السجل' }).click()
  const history = page.getByRole('dialog', { name: 'السجل' })
  await expect(history.getByText(/محاولة تنسيق · أسطر قصيرة · 7 أدوات/)).toBeVisible()
  await expect(history.getByText('لم تُطبّق').first()).toBeVisible()
  await history.getByText(/محاولة تنسيق · أسطر قصيرة/).click()
  await expect(page.getByTestId('history-try')).toBeVisible()
  const balance = await page.evaluate(() => JSON.parse(localStorage.getItem('tilw:mock:ai:v1') ?? '{}').entries?.length ?? 0)
  await page.getByTestId('history-restore').click()
  await page.getByRole('button', { name: 'تطبيق هذه المحاولة' }).last().click()
  await expect(page.getByText('طُبّق التنسيق. النص السابق في السجل.')).toBeVisible()
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tilw:mock:ai:v1') ?? '{}').entries?.length ?? 0)).toBe(balance)

  drawer = await openDrawer(page, 's_opening')
  await expect(drawer.getByTestId('format-tries')).toContainText('طُبّقت')
})

test('bold and blocks from the editor show in rehearsal', async ({ page }) => {
  await signIn(page)
  await page.goto('/app/scripts/s_letter')
  const body = page.getByLabel('نص الحلقة')
  await body.click()
  await page.keyboard.press('Control+Home')
  await page.keyboard.press('Shift+End')
  await page.keyboard.press('Control+b')
  await page.keyboard.press('Control+Shift+Digit8')
  await expect(page.locator('.editor-canvas__backdrop .editor-canvas__bold')).toHaveCount(1)
  await expect(page.locator('.editor-canvas__backdrop .editor-canvas__gut--li')).toHaveCount(1)
  await expect(page.getByText('حُفظ في حسابك')).toBeVisible({ timeout: 10_000 })

  await page.goto('/app/scripts/s_letter/rehearse')
  await expect(page.locator('.reader-surface__ph.is-li .reader-surface__li').first()).toHaveText('•')
  await expect(page.locator('.reader-surface__b').first()).toBeVisible()
})

test('the seed script shows every tool in the prompter', async ({ page }) => {
  await signIn(page)
  await page.goto('/app/scripts/s_backstage/rehearse')
  await expect(page.locator('.reader-surface__ph.is-quote')).toHaveCount(1)
  await expect(page.locator('.reader-surface__ph.is-li .reader-surface__li')).toHaveText(['1.', '2.', '3.'])
  await expect(page.locator('.reader-surface__ph.is-poem .reader-surface__half')).toHaveCount(2)
  await expect(page.locator('.reader-surface__b')).toHaveText('ساعات')
})
