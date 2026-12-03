import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { hydrated, knobs, mockState, verifyWithPassword } from './r2'

// Spec 009 — Continue with Google against the mock, which answers at once as the API's callback would.

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

const TEXT = {
  ar: {
    google: 'المتابعة باستخدام Google',
    welcome: /أهلاً بعودتك/,
    closed: 'التسجيل بالدعوة فقط حالياً',
    agree: 'أوافق',
    unlink: 'إلغاء ربط Google',
    unlinked: 'أُلغي ربط Google.',
    linked: 'رُبط Google بحسابك.',
    unlinkHint: 'عيّن كلمة مرور أولاً',
    remove: 'حذف الحساب',
    deleted: 'سيُحذف حسابك بعد 14 يوماً',
    verify: 'تأكّد من هويتك',
    send: 'أرسل لي رمزاً',
    code: 'الرمز المكوّن من 6 أرقام',
    submit: 'تحقّق',
  },
  en: {
    google: 'Continue with Google',
    welcome: /Welcome back/,
    closed: 'Sign-up is by invitation only right now',
    agree: 'I agree',
    unlink: 'Unlink Google',
    unlinked: 'Google was unlinked.',
    linked: 'Google is now linked to your account.',
    unlinkHint: 'Set a password first',
    remove: 'Delete account',
    deleted: 'Your account will be deleted in 14 days',
    verify: 'Verify it\'s you',
    send: 'Email me a code',
    code: '6-digit code',
    submit: 'Verify',
  },
} as const

async function axe(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG).exclude('#nuxt-devtools-container').analyze()
  expect(violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(', ')}`)).toEqual([])
}

for (const lang of ['ar', 'en'] as const) {
  const t = TEXT[lang]

  test.describe(`Google sign-in (${lang})`, () => {
    test.beforeEach(async ({ context, baseURL, page }) => {
      await context.addCookies([{ name: 'tilw-locale', value: lang, url: baseURL! }])
      await page.goto('/signin')
      await hydrated(page)
      await knobs(page, { latencyMs: 50 })
      await page.reload()
      await hydrated(page)
    })

    const press = (page: Page) => page.getByRole('button', { name: t.google }).click()

    test('signs in and returns to the page that asked for it', async ({ page }) => {
      await page.goto('/signin?next=/app/recordings')
      await hydrated(page)
      await press(page)
      await expect(page).toHaveURL(/\/app\/recordings$/)
      await expect(page.getByText(t.welcome)).toBeVisible()
    })

    test('says why when sign-up is closed', async ({ page }) => {
      await knobs(page, { googleEmail: 'new@example.com' })
      await page.reload()
      await hydrated(page)
      await press(page)
      await expect(page).toHaveURL(/\/signin\?google=signup_closed/)
      await expect(page.getByRole('alert')).toContainText(t.closed)
    })

    test('accepts an invitation once the terms are agreed', async ({ page }) => {
      await page.goto('/invite/demo-invite')
      await expect(page.getByRole('button', { name: t.google })).toBeVisible()
      await press(page)
      await expect(page).toHaveURL(/\/invite\/demo-invite$/)
      await page.getByRole('checkbox').check()
      await press(page)
      await expect(page).toHaveURL(/\/app\/scripts$/)
    })

    test('links and unlinks Google in settings', async ({ page }) => {
      await press(page)
      await expect(page).toHaveURL(/\/app\/scripts$/)
      await page.goto('/app/settings/account')
      const methods = page.getByTestId('sign-in-methods')
      await expect(methods).toContainText('layan@example.com')
      await methods.getByRole('button', { name: t.unlink }).click()
      await verifyWithPassword(page)
      await expect(page.getByText(t.unlinked)).toBeVisible()
      await methods.getByRole('button', { name: t.google }).click()
      await expect(page.getByText(t.linked)).toBeVisible()
      await expect(methods.getByRole('button', { name: t.unlink })).toBeEnabled()
    })

    test('lets a Google-only person delete their account with an emailed code', async ({ page }) => {
      await page.goto('/privacy')
      await mockState(page, 's.users[0].password = undefined; s.users[0].googleEmail = s.users[0].email')
      await page.goto('/signin')
      await hydrated(page)
      await press(page)
      await expect(page).toHaveURL(/\/app\/scripts$/)

      await page.goto('/app/settings/account')
      const methods = page.getByTestId('sign-in-methods')
      await expect(methods.getByRole('button', { name: t.unlink })).toBeDisabled()
      await expect(methods).toContainText(t.unlinkHint)

      await page.goto('/app/settings/delete')
      await page.getByRole('button', { name: t.remove, exact: true }).click()
      const dialog = page.getByRole('dialog', { name: t.verify })
      await dialog.getByRole('button', { name: t.send }).click()
      await expect(dialog.getByLabel(t.code)).toBeVisible()
      await axe(page)
      const code = await page.evaluate(() => JSON.parse(localStorage.getItem('tilw:mock:v1')!).outbox.find((m: { kind: string }) => m.kind === 'code').code as string)
      await dialog.getByLabel(t.code).fill(code)
      await dialog.getByRole('button', { name: t.submit, exact: true }).click()
      await expect(page.getByRole('heading', { name: t.deleted })).toBeVisible()
    })

    test('the button and the finishing page pass axe', async ({ page }) => {
      await axe(page)
      // A slow service keeps the finishing page on screen long enough to check it.
      await knobs(page, { latencyMs: 5000 })
      await page.goto('/auth/google?status=ok')
      await expect(page.getByRole('status').first()).toBeVisible()
      await axe(page)
    })
  })
}
