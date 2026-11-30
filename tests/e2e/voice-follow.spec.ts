import { expect, test, type Page } from '@playwright/test'
import { hydrated } from './r2'

// Voice follow (specs/007-voice-follow), with the mock recognizer saying lines of the seed script. Desktop only:
// phones and tablets stay off until they pass a device test.

test.use({
  permissions: ['camera', 'microphone'],
  launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] },
})
test.skip(({ hasTouch }) => hasTouch, 'voice follow is off on touch devices')

/** The first paragraph and the start of the second. */
const SAID = ['كل حكاية تبدأ بسؤال صغير.', 'قبل أن أفتح الكاميرا']

async function setUp(page: Page, storage: Record<string, string> = {}) {
  await page.goto('/signin')
  await hydrated(page)
  await page.getByLabel('البريد الإلكتروني').fill('layan@example.com')
  await page.getByLabel('كلمة المرور', { exact: true }).fill('password123')
  await page.getByRole('button', { name: 'تسجيل الدخول' }).click()
  await expect(page).toHaveURL(/\/app\/scripts$/)
  await page.evaluate((extra) => {
    localStorage.setItem('tilw:mock:knobs', JSON.stringify({ latencyMs: 50 }))
    for (const [k, v] of Object.entries(extra)) localStorage.setItem(k, v)
  }, { 'tilw:mock:recognition-say': JSON.stringify(SAID), ...storage })
}

async function record(page: Page) {
  await page.getByRole('button', { name: 'تفعيل الكاميرا والميكروفون' }).click()
  await page.getByRole('button', { name: 'ابدأ التسجيل' }).click()
  await expect(page.getByText('جارٍ التسجيل')).toBeVisible({ timeout: 8000 })
}

test('rehearsal follows the voice, marks the word and waits', async ({ page }) => {
  await setUp(page)
  await page.goto('/app/scripts/s_opening/rehearse')
  await expect(page.getByText('الفقرة 1 من 3')).toBeVisible()
  await page.keyboard.press('Space')
  await expect(page.locator('.reader-surface__column .reader-surface__said')).toHaveText('الكاميرا', { timeout: 10_000 })
  // Silence: the text stays where the speaker is, longer than the set speed would need to move on.
  await page.waitForTimeout(10_000)
  await expect(page.getByText('الفقرة 2 من 3')).toBeVisible()
  await expect(page.locator('.reader-surface__column .reader-surface__said')).toHaveText('الكاميرا')
})

test('records with voice follow on by default', async ({ page }) => {
  await setUp(page)
  await page.goto('/app/scripts/s_opening/record')
  await expect(page.getByRole('switch', { name: 'تتبّع صوتي' })).toBeChecked()
  await record(page)
  await expect(page.locator('.reader-surface__column .reader-surface__said')).toHaveText('الكاميرا', { timeout: 10_000 })
  await page.getByRole('button', { name: 'إيقاف وحفظ' }).click()
  await expect(page).toHaveURL(/\/app\/recordings$/)
})

test('can be turned off in the recording setup, and stays off', async ({ page }) => {
  await setUp(page)
  await page.goto('/app/scripts/s_opening/record')
  await page.getByRole('switch', { name: 'تتبّع صوتي' }).click()
  await page.reload()
  await expect(page.getByRole('switch', { name: 'تتبّع صوتي' })).not.toBeChecked()
  await record(page)
  await expect(page.getByText('الفقرة 2 من 3')).toBeVisible({ timeout: 8000 })
  await expect(page.locator('.reader-surface__column .reader-surface__said')).toHaveCount(0)
})

test('a take carries on at the set speed when recognition fails', async ({ page }) => {
  await setUp(page, { 'tilw:mock:recognition': 'denied' })
  await page.goto('/app/scripts/s_opening/record')
  await record(page)
  await expect(page.getByText('توقف تتبّع الصوت')).toBeVisible()
  await expect(page.getByText('الفقرة 2 من 3')).toBeVisible({ timeout: 8000 })
  await page.getByRole('button', { name: 'إيقاف وحفظ' }).click()
  await expect(page).toHaveURL(/\/app\/recordings$/)
})
