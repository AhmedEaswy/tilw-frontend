// https://nuxt.com/docs/api/configuration/nuxt-config
import { readFileSync } from 'node:fs'
import tailwindcss from '@tailwindcss/vite'

// Feature 010: ratings carry the web build's version, so feedback can be matched to a release.
const APP_VERSION: string = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')).version ?? '0.0.0'

// --tilw-surface-paper (light), for the manifest and <meta name="theme-color">.
const PAPER = '#f2eee7'

// Phase 1 ships as a static site (`npm run generate`): no server runtime, data via the in-browser mock.
export default defineNuxtConfig({

  modules: [
    '@pinia/nuxt',
    '@nuxtjs/i18n',
    '@vueuse/nuxt',
    '@vite-pwa/nuxt',
    '@nuxt/eslint',
    // A release build must say which backend it talks to: without this, a missing env var silently ships the
    // in-browser mock (data in localStorage). Dev, `nuxt prepare` and tests keep the 'mock' default.
    (_options, nuxt) => {
      if (nuxt.options.dev || nuxt.options._prepare || nuxt.options.test) return
      const mode = process.env.NUXT_PUBLIC_SERVICES_MODE
      if (!mode) {
        throw new Error(
          'NUXT_PUBLIC_SERVICES_MODE is not set. Set it to "http" for a release build, or "mock" for a demo/e2e build.',
        )
      }
      const env = process.env.NUXT_PUBLIC_ENVIRONMENT
      if (mode !== 'http' && (env === 'production' || env === 'staging')) {
        throw new Error(`NUXT_PUBLIC_ENVIRONMENT=${env} needs NUXT_PUBLIC_SERVICES_MODE=http (got "${mode}").`)
      }
    },
  ],

  // Components register by file name only (components/scripts/ScriptRow.vue → <ScriptRow>).
  // Folders organise files; they don't prefix names.
  components: [{ path: '~/components', pathPrefix: false }],
  devtools: { enabled: true },

  app: {
    head: {
      // The SPA shell (200.html) for client-rendered routes (/app/**) ships before any page sets its own head, so it
      // needs a language and a title of its own (WCAG html-has-lang, document-title). app.vue and pages override both.
      htmlAttrs: { lang: 'ar', dir: 'rtl' },
      title: 'tilwprompter',
      charset: 'utf-8',
      viewport: 'width=device-width, initial-scale=1, viewport-fit=cover',
      link: [
        // public/favicon.svg is brand/sig-symbol.svg in a square viewBox, so the mark isn't stretched in the tab.
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
        // IBM Plex is self-hosted (assets/css/fonts.css); the landing preloads its h1 weight (pages/index.vue).
        // Installable app (pwa below): manifest and the iOS home-screen icon.
        { rel: 'manifest', href: '/manifest.webmanifest' },
        { rel: 'apple-touch-icon', href: '/pwa/apple-touch-icon-180x180.png' },
      ],
      meta: [{ name: 'theme-color', content: PAPER }],
      script: [
        {
          // Apply the saved theme before first paint (shared key with the landing page's theme switch).
          innerHTML:
            'try{var t=localStorage.getItem(\'tp-theme\');if(t===\'light\'||t===\'dark\')document.documentElement.setAttribute(\'data-theme\',t)}catch(e){}',
          tagPosition: 'head',
        },
      ],
    },
  },

  // Global: self-hosted fonts (assets/css/fonts.css), then tokens, reset and the shared UI kit (assets/css/main.css). Area styles load with their layout and the
  // landing styles with pages/index.vue, so they never leak into each other.
  css: ['~/assets/css/fonts.css', '~/assets/css/main.css'],

  runtimeConfig: {
    public: {
      appVersion: APP_VERSION,
      /** 'mock' (in-browser) or 'http' (Laravel API). Override with NUXT_PUBLIC_SERVICES_MODE. */
      servicesMode: 'mock',
      /** Laravel API origin for servicesMode 'http' (NUXT_PUBLIC_API_BASE_URL). Cookie auth needs the same site. */
      apiBaseUrl: 'http://localhost:8000',
      /**
       * The public web address, e.g. https://app.example.com (NUXT_PUBLIC_SITE_URL). Canonical links, social cards,
       * sitemap.xml and the agent catalog need it; they are left out while it is empty.
       */
      siteUrl: '',
      /** Placeholder until the owner supplies the real address (G16). */
      contactEmail: 'contact@example.com',
      /** Feature 006: the admin console's environment badge: local, staging or production (NUXT_PUBLIC_ENVIRONMENT). */
      environment: 'local',
      /** Feature 006: named in the "account suspended" message when set (NUXT_PUBLIC_SUPPORT_EMAIL). */
      supportEmail: '',
      /**
       * "New from audio" → From Google Drive (Google Picker). Both come from the Google Cloud project that owns the
       * OAuth client: a browser API key with the Picker API allowed (NUXT_PUBLIC_GOOGLE_PICKER_API_KEY) and the
       * project number (NUXT_PUBLIC_GOOGLE_APP_ID). Empty in http mode: the Drive option stays hidden.
       */
      googlePickerApiKey: '',
      googleAppId: '',
      /**
       * Release 2: plans shown on the prerendered landing when GET /api/plans can't be reached. The real prices and
       * limits always come from the service (FR-001); these are only the starting values, in US cents.
       */
      landingPlansFallback: {
        free: { priceMonthlyCents: 0, priceYearlyCents: 0 },
        pro: { priceMonthlyCents: 800, priceYearlyCents: 7700 },
      },
      /**
       * Feature 004 (phone link): the realtime server the studio connects to (Laravel Reverb, Pusher protocol).
       * NUXT_PUBLIC_REALTIME_KEY / _HOST / _PORT / _SCHEME. An empty key in http mode means phone link is unavailable.
       * The phone remote gets these from the pairing answer instead.
       */
      realtime: { key: '', host: '', port: 443, scheme: 'https' },
    },
  },

  routeRules: {
    // The studio is client-rendered; its HTML shell is still prerendered for static hosting.
    '/app/**': { ssr: false },
    // Feature 006: the admin console, client-rendered like the studio.
    '/admin/**': { ssr: false },
    '/admin': { ssr: false },
    // Feature 006: the sign-up page is only linked while sign-up is open, so the crawler may not find it.
    '/signup': { prerender: true },
    '/__mock': { ssr: false },
    // Release 2: the email-confirmation link carries its token in the query; render it in the browser like the app.
    '/confirm-email': { ssr: false },
    // Feature 009: the way back from Google carries its outcome in the query, like the emailed links.
    '/auth/google': { ssr: false },
    // The desktop app's Google sign-in ends here in the browser; its outcome is in the query.
    '/auth/app-done': { ssr: false },
    // Feature 004: the public phone remote. Its pairing secret is in the hash; it runs only in the browser.
    '/remote': { ssr: false },
    // Phone-app links (`/m/...`, claimed by App Links / universal links); this page only shows when the app didn't open.
    '/m/**': { ssr: false },
    // iOS reads this file as JSON although it has no extension; static hosts must send the same header.
    '/.well-known/apple-app-site-association': { headers: { 'content-type': 'application/json' } },
  }, compatibilityDate: '2025-07-15',

  nitro: {
    preset: 'static',
    // Dev only: when the API is on another site (e.g. https://tilw-backend.test), browsers block its session cookie as
    // third-party. Set DEV_API_PROXY to the API origin and NUXT_PUBLIC_API_BASE_URL=/_api so the API is same-origin.
    devProxy: process.env.DEV_API_PROXY
      ? { '/_api': { target: process.env.DEV_API_PROXY, changeOrigin: true, secure: false } }
      : {},
    prerender: {
      crawlLinks: false,
      // Add routes here as their pages land (waitlist, forgot-password, privacy, terms…).
      routes: ['/', '/signin', '/auth/google', '/auth/app-done', '/forgot-password', '/forgot-password/sent', '/reset-password', '/waitlist', '/waitlist/confirmed', '/privacy', '/terms', '/app', '/__mock', '/remote', '/robots.txt', '/sitemap.xml', '/llms.txt', '/.well-known/ard.json'],
    },
    hooks: {
      // An empty catalog means "not published" (no site address, staging or indexing off): write no file.
      'prerender:generate': (route) => {
        if (route.route === '/.well-known/ard.json' && !route.contents) route.skip = true
      },
    },
  },

  // File routes skip dot folders, so the agent catalog is registered by hand.
  serverHandlers: [{ route: '/.well-known/ard.json', method: 'get', handler: '~~/server/handlers/ard' }],

  // These are imported lazily (date picker, Drive queue, realtime), so Vite would only discover them mid-session and
  // re-optimise deps, reloading the page against stale chunks (seen as "x is not defined" errors). Pre-bundle them.
  vite: {
    // Tailwind v4: token-only theme (assets/css/theme.css), used through @apply in the CSS files.
    plugins: [tailwindcss()],
    optimizeDeps: {
      include: ['flatpickr', 'flatpickr/dist/l10n/ar.js', 'idb-keyval', 'pusher-js'],
    },
  },

  typescript: { strict: true },

  // Lint and code style in one tool (`npm run lint`); the stylistic rules match the existing code.
  eslint: {
    config: {
      stylistic: { indent: 2, quotes: 'single', semi: false },
    },
  },

  i18n: {
    strategy: 'no_prefix',
    defaultLocale: 'ar',
    locales: [
      { code: 'ar', language: 'ar', dir: 'rtl', name: 'العربية', file: 'ar.json' },
      { code: 'en', language: 'en', dir: 'ltr', name: 'English', file: 'en.json' },
    ],
    // Arabic is the default for everyone; English only when the user picks it (plugins/locale.client.ts).
    detectBrowserLanguage: false,
  },

  /**
   * Installable app (@vite-pwa/nuxt, Workbox generateSW). The service worker is registered by plugins/pwa.client.ts
   * after load (registerType 'prompt': an update waits until the person reloads). It precaches the hashed build
   * (/_nuxt: JS, CSS, fonts), the i18n messages and the SPA shell; studio, admin and remote navigations fall back to
   * the shell offline. API calls are never cached (NetworkOnly, and cross-origin API calls match no route).
   */
  pwa: {
    registerType: 'prompt',
    injectRegister: false,
    client: { registerPlugin: false, installPrompt: false },
    manifest: {
      name: 'tilwprompter',
      short_name: 'tilwprompter',
      lang: 'ar',
      dir: 'rtl',
      start_url: '/app',
      scope: '/',
      display: 'standalone',
      theme_color: PAPER,
      background_color: PAPER,
      icons: [
        { src: '/pwa/pwa-64x64.png', sizes: '64x64', type: 'image/png' },
        { src: '/pwa/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
        { src: '/pwa/pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
        { src: '/pwa/maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
      shortcuts: [
        { name: 'نصوصي', short_name: 'نصوصي', url: '/app/scripts', icons: [{ src: '/pwa/pwa-192x192.png', sizes: '192x192' }] },
        { name: 'تسجيلاتي', short_name: 'تسجيلاتي', url: '/app/recordings', icons: [{ src: '/pwa/pwa-192x192.png', sizes: '192x192' }] },
      ],
    },
    generateSW: {
      globPatterns: ['_nuxt/**/*.{js,css,woff2}', '_i18n/**/*.json', '200.html', 'pwa/*.png'],
      // The SPA shell answers studio, admin and remote navigations offline; every other page goes to the network.
      navigateFallback: '/200.html',
      navigateFallbackAllowlist: [/^\/app(?:\/|$)/, /^\/admin(?:\/|$)/, /^\/remote(?:\/|$)/],
      navigateFallbackDenylist: [/^\/_api\//, /^\/api\//],
      cleanupOutdatedCaches: true,
      runtimeCaching: [
        // Never cache the API (same-origin dev proxy or API paths); cross-origin API calls match no route at all.
        { urlPattern: ({ url }) => url.pathname.startsWith('/_api/') || url.pathname.startsWith('/api/'), handler: 'NetworkOnly' },
        {
          urlPattern: ({ request, sameOrigin }) => sameOrigin && request.destination === 'image',
          handler: 'CacheFirst',
          options: { cacheName: 'tilw-images', expiration: { maxEntries: 80, maxAgeSeconds: 60 * 60 * 24 * 30 } },
        },
      ],
    },
    devOptions: { enabled: false },
  },
})
