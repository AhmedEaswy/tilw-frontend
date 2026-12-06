# Quickstart: In-app rating

## Prerequisites
- `npm install`. Dev runs on the mock by default: `npm run dev`.
- For HTTP: the backend on branch with feature 010 migrated (`php artisan migrate`), and the flag `ratings.prompt` on
  (Console → Settings → Feature flags).

## Scenarios

1. **Prompt and rate (story 1)**
   1. Sign in as the seeded person `layan@example.com`.
   2. Record and save a take. The studio opens the take's details page; after about 1.5 s the corner card shows at the
      bottom-left (Arabic).
   3. Pick 4 stars, type a review, press **إرسال**.
   - **Expected**: the thanks state shows, with "Install the app" if the browser can install.
   - Save another take: no card (rated once).
2. **Not now**
   1. Reset the prompt state in `/__mock`, save a take and press **ليس الآن**.
   - **Expected**: no card on reload or while browsing.
   2. Save another take.
   - **Expected**: the card shows again.
3. **Calm surfaces**: browse the library and open a script's rehearse and record views.
   - **Expected**: no card anywhere until a take is saved, and never on the record page.
4. **Menu (story 2)**: as a brand-new account, open the profile menu → **قيّم تلو**.
   - **Expected**: the card opens, prefilled if you rated before. After sending, the admin list shows source *menu*.
5. **Admin (stories 3–4)**: as the seeded admin, open `/admin/feedback`.
   1. Pick 30 days and filter 1 star with a review.
   2. Open a person and their **Feedback** tab.
   - Then sign in as an admin without the feedback permission.
   - **Expected**: no rail item; `/admin/feedback` shows "no access".
6. **Flag off**: switch off `ratings.prompt` in Console → Settings.
   - **Expected**: no card and no menu entry.

## Commands
```bash
npm test -- rating            # unit + contract suites
npx playwright test rating admin-feedback --trace off
npm run typecheck && npm run lint
```
