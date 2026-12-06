# Tilw web app

Tilw is a teleprompter studio. This Nuxt 4 app is where people write scripts, read them on the prompter, record
takes, drive the prompter from their phone (phone remote), and where staff run the admin console.

- Full setup (backend, env vars, realtime, Drive): [../docs/setup.md](../docs/setup.md)
- Domain terms (script, take, link, credits…): [../docs/glossary.md](../docs/glossary.md)
- Code conventions and the comments rule: [CONVENTIONS.md](CONVENTIONS.md)

## Commands

Install with `npm install` (the repo uses `package-lock.json`).

| Command | What it does |
|---|---|
| `npm run dev` | Dev server on http://localhost:3000 (mock services by default) |
| `npm run generate` | Static build into `.output/public` (needs `NUXT_PUBLIC_SERVICES_MODE`, see below) |
| `npm test` | Unit tests (Vitest) |
| `npm run test:e2e` | End-to-end tests (Playwright) |
| `npm run test:visual` | Screenshot tests only (`tests/e2e/visual.spec.ts`) |
| `npm run typecheck` | `vue-tsc` over the app |
| `npm run lint` | ESLint (code + style) |
| `npm run lint:fix` | ESLint with autofix |

## Services mode: `mock` vs `http`

All data goes through service ports. Which implementation the app uses is set by
`NUXT_PUBLIC_SERVICES_MODE`:

- **`mock`** (default in dev and tests): an in-browser backend that keeps its data in `localStorage`. No server
  needed. `/__mock` has knobs for failure cases (network down, speech recognition unsupported, …).
- **`http`**: the Laravel API at `NUXT_PUBLIC_API_BASE_URL` (cookie auth, so it must be the same site).

**In-app rating** (feature 010) follows the `ratings.prompt` flag in Console → Settings (the API creates it off; the
mock seeds it on). When on, the corner card asks for 1–5 stars and an optional review after every saved take (on its
details page) until the person has rated once, and "Rate Tilw" sits in the profile menu and Settings → Account. Admins with the
`feedback` permission read the results on `/admin/feedback` and a person's Feedback tab. `/__mock` has "always
eligible" and "reset prompt state" knobs.

**Own AI keys** are off. `NUXT_PUBLIC_OWN_KEYS=true` shows the own-key card on Settings → AI & credits; the API
needs `AI_OWN_KEYS=true` too.

**Build guard.** An inline module in `nuxt.config.ts` fails any release build (`build` / `generate`) when
`NUXT_PUBLIC_SERVICES_MODE` is not set, so a missing env var can never ship the mock by accident. It also refuses
`NUXT_PUBLIC_ENVIRONMENT=production` or `staging` with any mode other than `http`. Dev, `nuxt prepare` and tests
skip the check.

```bash
NUXT_PUBLIC_SERVICES_MODE=http NUXT_PUBLIC_API_BASE_URL=https://api.example.com npm run generate
NUXT_PUBLIC_SERVICES_MODE=mock npm run generate   # demo / e2e build
```

## Folder map (`app/`)

```
app/
  pages/          routes (file-based); app/ = studio, admin/ = console, remote.vue = phone remote
  layouts/        app, admin, auth, reader, remote
  components/     by area (editor, reader, recordings, link, plans, admin, ui, …); registered by file name only
  composables/    useXxx: side effects, queries, browser APIs (auto-imported)
  stores/         Pinia stores: shared state (auth, editor, link, plan, ai, admin)
  utils/          pure functions, no Vue or DOM state (auto-imported)
  services/
    types.ts      data types shared by every layer
    ports.ts      the port interfaces (AuthPort, ScriptsPort, …): the only contract the UI sees
    http/         adapter for the Laravel API
    mock/         in-browser backend (db in localStorage, seed data, fake realtime and recognition)
    query/        TanStack Query client and query keys (keys.ts)
    ai/ drive/ link/   helpers for AI, Google Drive and the phone link
    (ratings: RatingPort in ports.ts, mock/ratings.ts; the card's rules in composables/useRatingPrompt.ts)
  plugins/
    services.ts   picks mock or http and provides `$services` (read it with `useServices()`)
  middleware/     route guards (auth.global, admin)
  landing/        scripts for the marketing landing page (pages/index.vue)
  content/        static copy: landing text (landing.ts), legal pages (legal.ts)
  assets/css/     tokens, shared UI kit, and per-area styles
```

Other top-level folders: `i18n/` (ar/en strings; admin strings load lazily), `public/`, `server/`, `modules/`, `specs/` (feature specs and
gap logs), `tests/unit` (Vitest) and `tests/e2e` (Playwright).

Utils and composables are auto-imported by Nuxt: no `import` needed in pages and components.

## Adding a feature

1. **Type**: add the data shapes to `app/services/types.ts`.
2. **Port**: add the method to the right interface in `app/services/ports.ts`.
3. **Implementations**: add it to both `services/http/` and `services/mock/`. Mock and http must stay in step:
   `tests/unit/http-services.test.ts` checks the http adapter's requests, and the mock is what e2e tests run on.
4. **Query key**: add a key to `app/services/query/keys.ts` (so the screen and the action that invalidates it agree).
5. **Composable or store**: call the port through `useServices()`; shared state goes in a Pinia store.
6. **Page / components**: keep them thin; they render state and call the composable.
7. **Strings**: add both `ar` and `en` text under `i18n/locales/` (console text: `i18n/admin/`).
8. **Tests**: unit tests for the logic, an e2e spec for the flow (mock mode).

## Testing notes

- E2E runs against a mock build: `NUXT_PUBLIC_SERVICES_MODE=mock npx playwright test <spec>`.
- Visual snapshots live in `tests/e2e/visual.spec.ts-snapshots`. A diff means the UI changed: fix it, or update the
  snapshot only when the change is intended.
- `npm run test:live` runs the http adapter against a running backend.
