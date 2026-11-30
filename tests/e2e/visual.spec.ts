import { expect, test, type Page } from '@playwright/test'
import { hydrated, knobs } from './r2'

// v2.4 refactor safety net: pixel snapshots of every screen, taken before the CSS moves out of the components and
// compared after each phase. Time is frozen, motion is reduced and live media is masked so only styling can differ.
// Refresh the baselines on purpose only: `npx playwright test visual --update-snapshots`.

test.use({
  permissions: ['camera', 'microphone'],
  launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] },
  reducedMotion: 'reduce',
})

const NOW = new Date('2026-06-01T09:00:00Z')
type Theme = 'light' | 'dark'
type Locale = 'ar' | 'en'

const PUBLIC = ['/', '/signin', '/signup', '/forgot-password', '/forgot-password/sent', '/reset-password', '/waitlist', '/waitlist/confirmed', '/privacy', '/terms', '/dev/controls']
const STUDIO = ['/app/scripts', '/app/scripts/s_opening', '/app/scripts/s_opening/rehearse', '/app/scripts/s_opening/record', '/app/scripts/s_opening/recordings', '/app/recordings', '/app/settings', '/app/settings/account', '/app/settings/plan', '/app/settings/storage', '/app/settings/ai', '/app/settings/phone-links', '/app/settings/export', '/app/settings/recover', '/app/settings/delete']
const ADMIN = ['/admin', '/admin/users', '/admin/users/u_seed', '/admin/subscriptions', '/admin/payments', '/admin/plans', '/admin/waitlist', '/admin/invitations', '/admin/audit', '/admin/analytics', '/admin/admins', '/admin/settings', '/admin/ai/usage', '/admin/ai/calls', '/admin/ai/ledger']
/** English runs on a sample of each area, Arabic (the default, RTL) on everything. */
const EN = new Set(['/', '/signin', '/dev/controls', '/app/scripts', '/app/scripts/s_opening', '/app/settings', '/admin', '/admin/users'])

async function prepare(page: Page, theme: Theme, locale: Locale, freeze = true) {
  if (freeze) await page.clock.setFixedTime(NOW)
  await page.addInitScript(([t, l]) => {
    localStorage.setItem('tp-theme', t)
    document.cookie = `tilw-locale=${l}; path=/`
  }, [theme, locale] as const)
}

async function signInAs(page: Page, email: string, next: string) {
  await page.goto(`/signin?next=${encodeURIComponent(next)}`)
  await hydrated(page)
  // Sign-in labels follow the locale; fill by input type so both languages work.
  await page.locator('input[type="email"]').fill(email)
  await page.locator('input[type="password"]').first().fill('password123')
  await page.locator('form button[type="submit"]').click()
  await expect(page).toHaveURL(url => !url.pathname.startsWith('/signin'))
  await knobs(page, { latencyMs: 0 })
  // Sign-in with a frozen clock fails in the mock (session timing), so time is frozen only after it.
  await page.clock.setFixedTime(NOW)
}

async function shoot(page: Page, path: string, name: string) {
  await page.goto(path)
  await page.waitForLoadState('networkidle')
  await page.evaluate(() => document.fonts.ready)
  // Skeleton delays and toasts settle.
  await page.waitForTimeout(400)
  await expect.soft(page).toHaveScreenshot(`${name}.png`, {
    fullPage: true,
    animations: 'disabled',
    caret: 'hide',
    mask: [page.locator('video'), page.locator('canvas')],
    maxDiffPixelRatio: 0.002,
  })
}

const slug = (p: string) => (p === '/' ? 'landing' : p.slice(1).replace(/\//g, '_'))

for (const theme of ['light', 'dark'] as const) {
  for (const locale of ['ar', 'en'] as const) {
    const pick = (paths: string[]) => (locale === 'ar' ? paths : paths.filter(p => EN.has(p)))

    test(`public pages · ${theme} · ${locale}`, async ({ page }) => {
      await prepare(page, theme, locale)
      for (const p of pick(PUBLIC)) await shoot(page, p, `${slug(p)}-${theme}-${locale}`)
    })

    test(`studio · ${theme} · ${locale}`, async ({ page }) => {
      await prepare(page, theme, locale, false)
      await signInAs(page, 'layan@example.com', '/app/scripts')
      for (const p of pick(STUDIO)) await shoot(page, p, `${slug(p)}-${theme}-${locale}`)
    })

    test(`admin · ${theme} · ${locale}`, async ({ page }) => {
      await prepare(page, theme, locale, false)
      await signInAs(page, 'admin@example.com', '/admin')
      for (const p of pick(ADMIN)) await shoot(page, p, `${slug(p)}-${theme}-${locale}`)
    })
  }
}
