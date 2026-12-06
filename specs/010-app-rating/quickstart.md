# Quickstart: In-app rating

## Prerequisites
- `npm install`. Dev runs on the mock by default: `npm run dev`.
- For HTTP: the backend on branch with feature 010 migrated (`php artisan migrate`), and the flag `ratings.prompt` on
  (Console → Settings → Feature flags).

## Scenarios

1. **Prompt and rate (story 1)**
   1. Sign in as the seeded person `layan@example.com`.
   2. Open `/__mock` → *Rating: always eligible*.
   3. Open `/app/scripts`. After about 4 s the corner card shows at the bottom-left (Arabic).
   4. Pick 4 stars, type a review, press **إرسال**.
   - **Expected**: the thanks state shows, with "Install the app" if the browser can install.
   - Reload: no card (rated in the last 3 days).
2. **Not now**
   1. Reset the prompt state in `/__mock`, open the library and press **ليس الآن**.
   - **Expected**: no card on reload.
   3. Move the mock clock forward 3 h on `/__mock` (or reset the prompt state).
   - **Expected**: the card can show again.
3. **Calm surfaces**: open a script's rehearse and record views while eligible.
   - **Expected**: no card. Go back to the library and it appears.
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
