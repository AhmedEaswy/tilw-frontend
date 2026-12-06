import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { signIn } from './r2'

// Feature 010 US1 + US2: the corner card asks after every saved take until the person has rated once (it lands on
// Recordings); it rates with or without a review; Not now waits for the next take; never by just browsing; keyboard
// only; and "Rate Tilw" from the menu at any time.

test.skip(({ isMobile }) => isMobile, 'Desktop flows; the phone layout is checked by eye (T038).')
test.use({
  permissions: ['camera', 'microphone'],
  launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] },
})

const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('tilw:mock:ratings:v1') ?? '{}').ratings?.filter((r: { userId: string }) => r.userId === 'u_layan') ?? [])
const card = (page: Page) => page.getByTestId('rating-card')
const fakeInstallPrompt = (page: Page) => page.evaluate(() => window.dispatchEvent(Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt: () => Promise.resolve(), userChoice: Promise.resolve({ outcome: 'dismissed' }) })))

/** Records a short take with Chromium's fake camera and saves it; the studio then opens the take's details page. */
async function saveTake(page: Page) {
  await page.goto('/app/scripts/s_opening/record')
  await page.getByRole('button', { name: 'تفعيل الكاميرا والميكروفون' }).click()
  await expect(page.getByText('معاينة مباشرة')).toBeVisible()
  // The card never shows on the record page.
  await expect(card(page)).toHaveCount(0)
  await page.getByRole('button', { name: 'ابدأ التسجيل' }).click()
  await expect(page.getByText('جارٍ التسجيل')).toBeVisible({ timeout: 6000 })
  await page.waitForTimeout(1500)
  await page.getByRole('button', { name: 'إيقاف وحفظ' }).click()
  await expect(page).toHaveURL(/\/app\/recordings\/[^/]+$/)
}

test('browsing alone never asks', async ({ page }) => {
  await signIn(page)
  await page.goto('/app/recordings')
  await page.waitForTimeout(5000)
  await page.goto('/app/scripts')
  await page.waitForTimeout(5000)
  await expect(card(page)).toHaveCount(0)
})

test('a saved take asks; 4 stars with a review shows thanks and Install the app; no more asking after that', async ({ page }) => {
  await signIn(page)
  await saveTake(page)
  await expect(card(page)).toBeVisible({ timeout: 10_000 })
  await expect(card(page).getByRole('heading', { name: 'كيف تجد تلو حتى الآن؟' })).toBeVisible()
  // The card never takes focus.
  await expect(card(page).locator(':focus')).toHaveCount(0)
  const send = card(page).getByTestId('rating-send')
  await expect(send).toBeDisabled()
  await card(page).getByRole('radio', { name: '4 من 5، جيد جداً' }).check({ force: true })
  await expect(card(page).getByText('جيد جداً', { exact: true })).toBeVisible()
  const typed = '  القراءة مريحة  '
  await card(page).getByTestId('rating-review').fill(typed)
  await expect(card(page).getByText(`${typed.length} / 1000`)).toBeVisible()
  await send.click()
  await expect(card(page).getByRole('heading', { name: 'شكراً لك!' })).toBeVisible()
  // A browser that can install shows the offer for a happy score.
  await fakeInstallPrompt(page)
  await expect(card(page).getByRole('button', { name: /ثبّت/ })).toBeVisible()
  expect((await stored(page)).at(-1)).toMatchObject({ score: 4, review: 'القراءة مريحة', source: 'prompt', via: 'web' })
  await card(page).getByTestId('rating-close').click()
  await expect(card(page)).toBeHidden()

  // Rated once: the next take doesn't ask.
  await saveTake(page)
  await page.waitForTimeout(4000)
  await expect(card(page)).toHaveCount(0)
})

test('2 stars with no review: no install offer', async ({ page }) => {
  await signIn(page)
  await saveTake(page)
  await card(page).getByRole('radio', { name: '2 من 5، مقبول' }).check({ force: true, timeout: 10_000 })
  await card(page).getByTestId('rating-send').click()
  await expect(card(page).getByRole('heading', { name: 'شكراً لك!' })).toBeVisible()
  await fakeInstallPrompt(page)
  await expect(card(page).getByRole('button', { name: /ثبّت/ })).toHaveCount(0)
  expect((await stored(page)).at(-1)).toMatchObject({ score: 2, review: null })
})

test('Not now hides it until the next saved take, which asks again', async ({ page }) => {
  await signIn(page)
  await saveTake(page)
  await card(page).getByTestId('rating-later').click({ timeout: 10_000 })
  await expect(card(page)).toBeHidden()
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('tilw:mock:ratings:v1')!).prompt?.u_layan?.dismissals)).toBe(1)
  await page.reload()
  await page.waitForTimeout(4000)
  await expect(card(page)).toHaveCount(0)

  await saveTake(page)
  await expect(card(page)).toBeVisible({ timeout: 10_000 })
})

test('keyboard only: Tab to the stars, arrows to pick, Send; Esc dismisses; axe on the card', async ({ page }) => {
  await signIn(page)
  await saveTake(page)
  await expect(card(page)).toBeVisible({ timeout: 10_000 })
  const { violations } = await new AxeBuilder({ page }).include('[data-testid="rating-card"]').withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze()
  expect(violations.map(v => v.id)).toEqual([])
  // Esc inside the card dismisses it.
  await card(page).getByTestId('rating-review').focus()
  await page.keyboard.press('Escape')
  await expect(card(page)).toBeHidden()

  await saveTake(page)
  await expect(card(page)).toBeVisible({ timeout: 10_000 })
  await card(page).getByRole('button', { name: 'إغلاق' }).focus()
  await page.keyboard.press('Tab')
  await expect(card(page).getByRole('radio').first()).toBeFocused()
  await page.keyboard.press('Space')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  await expect(card(page).getByRole('radio', { name: '3 من 5، جيد' })).toBeChecked()
  await page.keyboard.press('Tab')
  await expect(card(page).getByTestId('rating-review')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(card(page).getByTestId('rating-send')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(card(page).getByRole('heading', { name: 'شكراً لك!' })).toBeVisible()
  expect((await stored(page)).at(-1)).toMatchObject({ score: 3 })
})

test('US2: rates from the menu at any time; reopening shows the last rating; a later take doesn\'t ask', async ({ page }) => {
  await signIn(page)
  await page.getByRole('button', { name: /حساب/ }).first().click()
  await page.getByTestId('menu-rate').click()
  await expect(card(page)).toBeVisible()
  await card(page).getByRole('radio', { name: '2 من 5، مقبول' }).check({ force: true })
  await card(page).getByTestId('rating-review').fill('ينقصه خط أكبر')
  await card(page).getByTestId('rating-send').click()
  await expect(card(page).getByRole('heading', { name: 'شكراً لك!' })).toBeVisible()
  expect((await stored(page)).at(-1)).toMatchObject({ score: 2, source: 'menu' })
  await card(page).getByTestId('rating-close').click()

  // Settings → Account opens it prefilled.
  await page.goto('/app/settings/account')
  await page.getByTestId('settings-rate').getByRole('button', { name: 'قيّم الآن' }).click()
  await expect(card(page).getByRole('radio', { name: '2 من 5، مقبول' })).toBeChecked()
  await expect(card(page).getByTestId('rating-review')).toHaveValue('ينقصه خط أكبر')
  await card(page).getByTestId('rating-review').focus()
  await page.keyboard.press('Escape')

  // The main Settings list has the row too.
  await page.goto('/app/settings')
  await page.getByTestId('settings-rate-row').click()
  await expect(card(page).getByRole('radio', { name: '2 من 5، مقبول' })).toBeChecked()
  await card(page).getByTestId('rating-review').focus()
  await page.keyboard.press('Escape')

  await saveTake(page)
  await page.waitForTimeout(4000)
  await expect(card(page)).toHaveCount(0)
})

test('in English, the card reads left to right with its own copy', async ({ page }) => {
  await signIn(page)
  await page.getByRole('button', { name: /حساب/ }).first().click()
  await page.getByRole('menuitemradio', { name: 'English' }).click()
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: /account/i }).first().click()
  await page.getByTestId('menu-rate').click()
  await expect(card(page).getByRole('heading', { name: 'How are you finding Tilw so far?' })).toBeVisible()
  await expect(card(page).getByRole('radio', { name: '5 of 5, Excellent' })).toBeAttached()
  await expect(card(page).getByRole('button', { name: 'Not now' })).toBeVisible()
})
