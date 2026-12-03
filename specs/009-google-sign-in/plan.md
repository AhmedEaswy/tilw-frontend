# Plan: 009 Sign in with Google (web)

- Ports: `AuthPort.googleStart` / `unlinkGoogle`, `AccountPort.verifyMethods` / `sendVerifyCode` / `verify`,
  `User.signInMethods`; HTTP and mock adapters; eight new `PortError` codes.
- `utils/signIn.ts` (return paths, the finishing page's query), `components/auth/GoogleButton.vue`,
  `pages/auth/google.vue`, `components/account/VerifyIdentityDialog.vue` (mounted by the app layout),
  `composables/useVerifiedAction.ts`.
- Replaces the first staging implementation (`GoogleSignIn.vue`, Google Identity Services popup,
  `NUXT_PUBLIC_GOOGLE_SIGN_IN_CLIENT_ID` / `_ORIGIN`): no Google script and no client id in the web build.
- Mock knobs on `/__mock`: the answer Google gives, and the Google account's email; codes appear in the outbox.
- Deploy with the API: the old and new halves don't work with each other.
