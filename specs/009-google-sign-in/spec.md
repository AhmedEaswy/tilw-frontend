# Feature 009: Sign in with Google (web)

Approved by the owner 2026-12-03. The API's half, with the contract and the confirmed decisions (D1–D6), is
`backend/specs/009-google-sign-in`.

- "Continue with Google" on sign-in (always), sign-up (only while open) and invitation pages. It only starts the
  flow; the API answers on `/auth/google`, the "Signing you in…" page.
- Settings → Account → Sign-in methods: link or unlink Google (unlink needs a password); "Set a password".
- "Verify it's you" dialog (password or emailed code) before delete account, change email, set or change password,
  export, unlink and signing out a device. Those screens no longer ask for the password themselves.
- On sign-up and invitation pages the terms box must be ticked before the Google button starts; on sign-in, while
  sign-up is open, a line under the button names the terms.

Out of scope: native mobile sign-in, other providers, One Tap, authenticator apps.
