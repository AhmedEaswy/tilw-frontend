# Plan: Sign in with Google (web, release 2)

**Status**: approved · ready for tasks · **Date**: 2026-12-03 · **Repos**: `tilw-backend` (API) + `tilw-frontend` (Nuxt web app)

## Summary

Add "Continue with Google" to sign-in, sign-up and invitation pages. The **backend runs the whole OAuth flow** (authorization code + PKCE, scopes `openid email profile`), checks the ID token, then signs the person in on the existing Sanctum **cookie session**, exactly like `LoginSession` does today. The frontend only starts the flow (full-page redirect) and lands on a small "finishing sign-in" page. No Google tokens are stored for sign-in. We reuse what the Google Drive link already has: the Google OAuth client in `config/tilw.php`, the one-time server-side `state` nonce pattern (`ConnectStateStore`), the Laravel HTTP client, and the redirect-back-to-frontend pattern (`GoogleCallbackController`). No Socialite and no new frontend dependency.

## What exists today

| Area | Today | Effect on this work |
|---|---|---|
| Web sign-in | `POST /login` → `LoginSession`: password check, suspended refusal, session regenerate, `TrackActivity`, `SecurityLog`, deletion-grace cancel | Google sign-in must do the same steps after its own credential check. Pull these into a shared `CompleteSignIn` step. |
| Sign-up | `SignupMode` = `invite_only` (default) or `open`; `/register` → emailed link → `ConfirmSignup` creates the user | Google sign-up has to follow the same mode rules. |
| Invitations | `/invitations/{token}/accept` with password | Add "accept with Google". |
| Users table | `password` is NOT NULL; emails are verified by link before an account exists | Make `password` nullable for Google-only accounts. |
| Password-gated actions | `ConfirmPasswordRequest` (delete account, sensitive changes), `RequestEmailChangeRequest`, `PUT /user/password` | Google-only accounts have no password. They need another way to confirm (see D3). |
| Google OAuth | Drive link: `GoogleDriveProvider` (`drive.file openid email`), `ConnectStateStore`, `/storage/google/callback` | Use the same client ID with a **second redirect URI**. The flows stay separate: sign-in never gets Drive scope. |
| Frontend | `AuthPort` (`ports.ts`), HTTP + mock adapters, `useAuthStore`, `auth.global.ts` guard, `PortError` codes | Add a port method, a callback page and error codes. |

## Decisions (all confirmed by the owner, 2026-12-03)

- **D1. Account matching.** First look up by Google `sub`. If there is no link and a Tilw account has the same email, **link it automatically**, but only when Google says `email_verified=true`. Tilw emails are already verified, so this is safe and keeps it to one click. **Confirmed: no password prompt before linking.** The person gets an email saying Google was linked.
- **D2. New accounts and sign-up mode.**
  - `open`: create the account at once (free plan, `locale` from the page). No email link is needed because Google already verified the email.
  - `invite_only`: refuse with `signup_closed`, unless the flow started from a valid invitation link. In that case accept the invitation for that Google email. The invitation email must match the Google email, otherwise `invitation_email_mismatch`.
- **D3. Identity check before sensitive actions ("verify it's you").** Sensitive actions are deleting the account, changing email, setting or changing the password, unlinking Google, and signing out other devices. Before any of them, the person picks how to prove it's them, from the methods **their account has**:
  - **Password**, when one is set.
  - **Email code**: 6 digits sent to the account email. Every account has this, so it's the fallback for Google-only accounts. The code lasts 10 minutes, is stored hashed, is single-use and allows 5 tries. Sending is throttled.
  - **Authenticator app (2FA, TOTP)**: this needs its own feature (setup, QR code, recovery codes, and 2FA at sign-in). It's left out of this plan, but the check is built so it can be added as a third method later.

  A successful check marks the session as verified for 10 minutes (`auth.verified_at` + method), the same idea as GitHub's "sudo mode". Actions inside that window don't ask again. The picker defaults to the strongest method the account has.
- **D4. Unlinking.** Settings → Account → "Sign-in methods" lets the person unlink Google, but **only if a password is set**, so nobody is locked out.
- **D5. Mobile app.** Out of scope for this plan. Phase 2 will be `POST /mobile/google` with a native ID token, checked against Google's JWKS, which then issues a device token like `IssueMobileToken`.
- **D6. Email change.** It does not affect the Google link, because the link is keyed by `sub`, not email.

## Backend (`tilw-backend`, spec `009-google-sign-in`)

### Data
- Migration `create_social_accounts_table`: `id` (ulid), `user_id` (fk, cascade), `provider` (`google`), `provider_subject` (string), `email` (at link time), `linked_at`, `last_used_at`, timestamps. Unique key on (`provider`, `provider_subject`), plus a unique index on (`user_id`, `provider`).
- Migration: `users.password` becomes nullable. `User::hasPassword()`.
- Model `SocialAccount`, `User::socialAccounts()`, repository contract + Eloquent repository (same pattern as the other repositories).

### Flow
1. `POST /auth/google/start` (web, throttled, CSRF like every other write). Body: `{ intent: signin|signup|invite|link, next?, invitationToken?, locale? }` → `{ url }`.
   - Creates a nonce, a PKCE verifier and an OIDC `nonce`. Stores them under `GoogleSignInStateStore` (cache, 10 min, one-time, same design as `ConnectStateStore`).
   - `intent=link` requires `auth:sanctum` and stores the user id in the state.
2. Google → `GET /auth/google/callback` (web, `throttle:token`), controller `GoogleSignInCallbackController`:
   - consume the state (one-time) → exchange the code with the PKCE verifier → read the `id_token`.
   - Check the ID token claims: `iss`, `aud` = our client id, `exp`, `nonce`, `email_verified`. It comes straight from Google's token endpoint over TLS, so a signature check is optional. Use JWKS anyway through a small `GoogleIdTokenVerifier` so mobile (D5) can reuse it.
   - Action `SignInWithGoogle`: find by `sub` → else match by email (D1) → else create or accept the invitation (D2) → `CompleteSignIn` (suspended check, regenerate, TrackActivity, deletion-grace cancel, SecurityLog `login` with `{client: web, method: google}`).
   - Redirect to `{FRONTEND_URL}/auth/google?status=ok&next=…`, or `?status=error&code=<code>`. Clean `next` with the same rule the frontend uses (`/app` or `/admin` only).
3. `DELETE /user/social/google` (auth): unlink (D4). `GET /api/user` gains `signInMethods: { password: bool, google: { email } | null }`.

### Shared refactor
- Pull `CompleteSignIn` out of `LoginSession` so the password and Google paths cannot drift apart. Pull user creation out of `ConfirmSignup` / `AcceptInvitation` into `CreateAccount`.
- Identity check (D3), replacing the password-only `ConfirmPasswordRequest`:
  - `GET /api/user/verify` → `{ methods: ['password','email_code'], verifiedUntil }`.
  - `POST /api/user/verify/email-code` sends the code (throttled). `POST /api/user/verify` with `{ method: 'password', password }` or `{ method: 'email_code', code }` marks the session verified.
  - A `verified.recently` middleware on the sensitive routes answers `403 verification_required` with the methods list. `RequestEmailChangeRequest`, delete, password and unlink stop reading `password` from the body.
  - Table `verification_codes` (user_id, purpose, code_hash, attempts, expires_at), or the cache. A `VerificationMethod` interface (Password, EmailCode) so TOTP plugs in later.
  - `PUT /user/password` asks for no current password: the recent check covers it. The same route sets a first password for Google-only accounts.
  - This changes the API for existing password-confirm routes. During rollout the old `password` field still works until the frontend ships.

### Config and enums
- `config/tilw.php` → `google.signin_redirect_uri` (`GOOGLE_SIGNIN_REDIRECT_URI`). Add this URI to the existing OAuth client in Google Cloud Console. Scopes `openid email profile` are non-sensitive, so no new Google verification.
- `SecurityEvent`: `social.link`, `social.unlink`, `identity.verify` (with method and outcome), `identity.code_sent`. `ApiErrorCode`: `google_failed`, `google_denied`, `google_email_unverified`, `invitation_email_mismatch`, `verification_required`, `code_invalid`, `code_expired`, `password_required` (for unlink without a password).
- Fake provider for tests (like `FakeStorageProvider`), bound in tests.

### Tests (Pest/PHPUnit, `Http::fake`)
Start: state stored, PKCE in the URL. Callback cases: new user in `open` mode; refused in `invite_only`; invitation accept and its email mismatch; existing user found by sub; auto-link by email; `email_verified=false` refused; suspended refused; replayed or expired state; bad `aud`/`nonce`; `next` open-redirect attempt; Google `error=access_denied`. Also unlink with and without a password, each verify method unlocking the sensitive routes for 10 minutes and expiring after; code expiry, reuse and attempt limit; methods list for password vs Google-only accounts; Google-linked notification email; and the session cookie set plus id regenerated. Update `postman/` and the OpenAPI contract.

## Frontend (`tilw-frontend`, spec `009-google-sign-in`)

- **Port** (`app/services/ports.ts`, `AuthPort`): `googleStart(input: { intent, next?, invitationToken?, locale }): Promise<{ url: string }>` and `unlinkGoogle(): Promise<void>`. `User` type gains `signInMethods`.
- **HTTP adapter** (`services/http/index.ts`): wire both routes. **Mock adapter**: `googleStart` returns `/auth/google?status=ok…` straight away (with `/__mock` knobs for each error code), so e2e runs without Google.
- **Error codes**: add the new codes to `CODES` in `services/http/client.ts`, to `PortErrorCode`, and to the `useErrorText` messages in ar/en.
- **UI**:
  - `components/auth/GoogleButton.vue`: Google's brand guidelines (official "G" mark, "Continue with Google" / "المتابعة باستخدام Google"), loading state, keyboard and screen-reader friendly. Divider "or" in `AuthForm`.
  - Used on `signin.vue` (always), `signup.vue` (only while sign-up is `open`), `invite/[token].vue` (intent `invite`).
  - New page `pages/auth/google.vue` (auth layout, "Signing you in…"): on `status=ok` → reset the auth store status, `auth.init()`, welcome toast, `navigateTo(next)`. On error → go to `/signin` with the mapped message (`signup_closed` → waitlist hint, `account_suspended` → the existing suspended text).
  - `settings/account.vue`: "Sign-in methods" section with a Google link/unlink button. Unlink is disabled with a hint when no password is set. A "Set a password" button opens the verify dialog (D3), then sets a first password through `PUT /user/password`.
  - `components/account/VerifyIdentityDialog.vue` ("Verify it's you"): a method picker (password / email code; authenticator later), the password field or 6-digit code input with resend and countdown, and an error state. `useVerifiedAction(fn)` runs the action, opens the dialog on `verification_required`, then retries. Delete account, email change, password, unlink Google and sign out devices all use it in place of their own password fields.
  - Port: `account.verifyMethods()`, `account.sendVerifyCode()`, `account.verify(input)`.
- **Guard**: `/auth/google` is not guest-only (it must run while the session is being set). No other change to `auth.global.ts`.
- **i18n**: ar + en keys under `auth.google.*` and `settings.signInMethods.*`.
- **Tests**: Vitest for the port contract against mock and HTTP (fake fetch), the callback page's status/next handling, and error mapping. Playwright (ar + en) for sign in with Google (mock), sign-up closed → message, invitation via Google, link/unlink in settings, delete account as a Google-only user, plus an axe check on the new page and button.

## Order of work

1. Backend: migrations, `SocialAccount`, the `CompleteSignIn`/`CreateAccount` refactor (existing tests must stay green).
2. Backend: start + callback + `SignInWithGoogle` + tests (sign-in and sign-up first, then invitations).
3. Backend: unlink, `signInMethods` on `/api/user`, identity check (password + email code) on sensitive routes, OpenAPI/Postman.
4. Frontend: port, mock and HTTP adapters, error codes.
5. Frontend: button + callback page on signin/signup/invite, then the settings section and the verify dialog, i18n, tests.
6. Ops: add the redirect URI in Google Cloud Console, `GOOGLE_SIGNIN_REDIRECT_URI` in each environment, a staging smoke test with a real Google account.

## Security checklist

One-time `state` plus PKCE plus OIDC `nonce`. Strict `aud`/`iss`/`exp` checks. `email_verified` required. `next` allow-list on both sides. Session id regenerated on sign-in. Suspended check before the session is kept. Throttles on start and callback. No Google tokens stored or logged. SecurityLog entries for login, link, unlink, code sent and verify. Sign-in and Drive flows never share a `state` store or a redirect URI.

## Out of scope

Mobile native Google sign-in (D5). Other providers: the `social_accounts` table is ready for Apple and others later. Google One Tap. Authenticator-app 2FA (its own feature next: it plugs into D3 as a third method and also protects sign-in).
