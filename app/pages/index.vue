<script setup lang="ts">
import '~/assets/css/pages/landing/index.css'
import initHero from '~/landing/hero'
import { BEAT_ICONS } from '~/landing/beat-icons'
import initTheme from '~/landing/theme'
import initRemote from '~/landing/remote'
import initSync from '~/landing/sync'
import initFloating from '~/landing/floating'
import initPlans from '~/landing/plans'
import initFaq from '~/landing/faq'
import initJoin from '~/landing/join'
import { LANDING } from '~/content/landing'
import { WAITLIST_TOOL } from '~/utils/webmcp'
import { LOCALE_COOKIE } from '~/plugins/locale.client'
// The h1 is IBM Plex Sans Arabic 700 (Arabic letters; Latin on the English page): preload both subsets.
import plexAr700Arabic from '~~/node_modules/@fontsource/ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-arabic-700-normal.woff2?url'
import plexAr700Latin from '~~/node_modules/@fontsource/ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-latin-700-normal.woff2?url'

// Landing styles are a standalone file attached only here: Nuxt bundles page CSS into a shared chunk,
// and the landing's global class names (.ph, .card, .wrap…) would otherwise leak into the app.
// Arabic by default, English when chosen. The landing scripts write into the DOM once, so a switch reloads the page.
const { locale, t } = useI18n()
const { other } = useLocaleChoice()
const { save } = useAccountPrefs()
const localeCookie = useCookie<'ar' | 'en' | null>(LOCALE_COOKIE, { maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' })
const c = computed(() => LANDING[locale.value === 'en' ? 'en' : 'ar'])
async function switchLocale() {
  const next = other.value.code
  localeCookie.value = next
  await save({ locale: next })
  // useCookie writes in a watcher; let it run before reloading.
  await nextTick()
  window.location.reload()
}

// The hero device photo is the desktop LCP: drawn by path from an inline SVG <image>, so preload that same file.
const HERO_MOCKUPS = '/assets/hero/mockups@2x.webp'
useHead({
  link: [
    { rel: 'preload', as: 'image', href: HERO_MOCKUPS, fetchpriority: 'high' },
    { rel: 'preload', as: 'font', type: 'font/woff2', href: plexAr700Arabic, crossorigin: '' },
    { rel: 'preload', as: 'font', type: 'font/woff2', href: plexAr700Latin, crossorigin: '' },
  ],
})

// The landing page is driven by imperative scripts ported from the v4 artifact;
// they query the DOM by id, so they run once after mount.
const services = useServices()

// Release 2 (US4, R2-13): the plans poster reads prices and limits from the service, with build-time fallback.
const { plans } = usePublicPlans()
const proOnSale = computed(() => plans.value.some(p => p.key === 'pro'))
const period = ref<'monthly' | 'yearly'>('monthly')
// Signed out, the route guard sends this through sign-in and back to the upgrade sheet.
const getPro = () => navigateTo('/app/settings/plan?upgrade=1')
// Feature 006 (owner decision): while sign-up is open, the join section offers "Create account" instead of the
// waitlist form. The prerendered page shows the waitlist (invite-only default) and swaps after the settings load.
const { settings, signupOpen, floatingOn } = usePublicSettings()
useLandingSeo(settings)

onMounted(async () => {
  // The prerendered HTML is Arabic; a saved English choice applies just after hydration, so wait for it.
  if (localeCookie.value === 'en') await until(locale).toBe('en')
  await nextTick()
  const copy = c.value
  initHero(copy)
  initTheme()
  initRemote(copy)
  initSync(copy)
  initFloating(copy)
  initPlans(copy)
  initFaq(copy)
  const join = initJoin(copy, { join: (email: string) => services.waitlist.join({ email }) })
  // The settings can arrive after the band is drawn: redraw the beam onto whichever button is now shown.
  watch(signupOpen, () => nextTick(() => join?.layout()))
})
</script>

<template>
  <div class="landing">
    <div :dir="locale === 'en' ? 'ltr' : 'rtl'" :lang="locale">
      <header id="hero" class="hero">
        <div class="nav"><div class="in">
          <!-- Arrives fully drawn, then is erased and written again every few seconds. -->
          <a href="#hero" aria-label="tilwprompter"><LogoMotion motion="pen" layout="signature" surface="stage" width="clamp(140px,12vw,210px)" :autoplay="false" :every="8" erase /></a>
          <!-- benefit labels; the download item jumps to the install cards in the FAQ (icon only on phones) -->
          <nav :aria-label="c.nav.label">
            <a class="nv" href="#features">{{ c.nav.featuresCta }}</a>
            <a class="nv" href="#how">{{ c.nav.howCta }}</a>
            <a class="nv nv-dl" href="#faq" :aria-label="c.nav.download"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></svg><span>{{ c.nav.download }}</span></a>
          </nav>
          <div class="side"><button type="button" class="lang" :lang="other.code" style="padding-inline:8px" @click="switchLocale">{{ other.name }}</button><a class="ghost" href="/signin" style="text-decoration:none">{{ c.nav.signin }}</a></div>
        </div></div>

        <div class="copy">
          <h1>{{ c.hero.title1 }}<br><em>{{ c.hero.title2 }}</em></h1>
          <p class="lede">{{ c.hero.lede }}</p>
          <div class="acts">
            <a class="btn btn-cta" :href="signupOpen ? '/signup' : '/waitlist'">{{ c.hero.cta }} <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M5 12h14M13 6l6 6-6 6" /></svg></a>
            <a class="lnk" href="#features">{{ c.hero.all }}</a>
          </div>
          <div class="now" aria-live="polite">
            <!-- circular progress across the six beats, the current beat's icon inside (landing/beat-icons.ts) -->
            <div id="nowRing" class="now-ring" role="img" aria-label="1 / 6">
              <svg class="prog" viewBox="0 0 40 40" aria-hidden="true"><circle class="trk" cx="20" cy="20" r="17" /><circle id="nowArc" class="arc" cx="20" cy="20" r="17" /></svg>
              <svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path id="nowIc" :d="BEAT_ICONS[0]" /></svg>
            </div>
            <!-- the demo stops after three beats; then the title gives way to a link down the page -->
            <div class="lbl"><b id="nowT">{{ c.film.beats[0] }}</b><a class="more" href="#features">{{ c.hero.more }}<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6" /></svg></a></div>
            <button id="pp" type="button" class="pp" :aria-label="c.hero.pause" />
          </div>
        </div>

        <!-- Layers, back to front: vector background · screen films (masked to the screen holes) · device photo.
             The box is the viewport: on phones it crops the stage to the devices (see hero.css). -->
        <div class="stagebox">
          <div id="stage" class="stage" role="img" :aria-label="c.hero.stage">
            <img class="layer bg" src="/assets/hero/bg.svg" width="1376" height="768" alt="">

            <div class="layer screens">
              <div class="clipL">
                <div id="lap" class="scr glare lap">
                  <section class="ls ed" data-k="0">
                    <div class="tbar"><span class="ttl">{{ c.film.scriptTitle }}</span><span class="chipx">{{ c.film.editor }}</span></div>
                    <div class="body">
                      <p class="ln"><mark>{{ c.film.markedWords[0] }}</mark>{{ c.film.line1Rest }}<span class="ps">{{ c.film.pauseMark }}</span></p>
                      <p class="ln">{{ c.film.line2Before }}<mark>{{ c.film.markedWords[1] }}</mark>{{ c.film.line2After }}</p>
                      <p class="ln">{{ c.film.lines[2] }}</p>
                    </div>
                    <div class="tools"><span id="tEmph">{{ c.film.emphasis }}</span><span id="tPause">{{ c.film.pause }}</span><span>{{ c.film.note }}</span></div>
                  </section>
                  <section id="rd" class="ls rd" data-k="1">
                    <div class="tbar"><span class="ttl">{{ c.film.rehearse }}</span><span class="chipx"><span id="rdW" class="lat" style="font-family:var(--tilw-font-lat)">120</span> {{ c.film.wpm }}</span></div>
                    <div class="win"><div class="cue" /><div class="flip"><div id="col" class="col" /></div></div>
                    <span id="rdTag" class="tag">Aa +</span>
                  </section>
                  <section class="ls cd" data-k="3">
                    <span class="cap">{{ c.film.countdown }}</span>
                    <div class="ring"><svg viewBox="0 0 300 300" width="300" height="300"><circle cx="150" cy="150" r="144" fill="#223540" stroke="rgba(242,178,139,.2)" stroke-width="8" /><circle id="arc" cx="150" cy="150" r="144" fill="none" stroke="#f2b28b" stroke-width="8" stroke-dasharray="904.8" stroke-dashoffset="0" transform="rotate(-90 150 150)" style="transition:stroke-dashoffset .45s linear" /></svg><span id="cdN" class="num">3</span></div>
                    <span class="cap" style="color:var(--tilw-stage-text)">{{ c.film.lines[0] }}</span>
                  </section>
                  <section class="ls rc" data-k="4">
                    <div class="top"><span class="recb"><i /><span id="rcT" style="font-family:var(--tilw-font-lat)">00:00</span> REC</span><span class="ttl" style="font-size:30px;font-weight:600">{{ c.film.scriptTitle }}</span></div>
                    <img class="por" src="/assets/portrait-1536w.webp" srcset="/assets/portrait-768w.webp 768w, /assets/portrait-1536w.webp 1536w" sizes="720px" width="1536" height="1024" loading="lazy" decoding="async" alt="">
                    <div class="lines"><p id="rcC" class="cur">{{ c.film.lines[0] }}</p><p id="rcN" class="nx">{{ c.film.lines[1] }}</p></div>
                    <div class="bot"><span class="stop"><b />{{ c.film.stopSave }}</span><span id="lv" class="lv" /></div>
                  </section>
                  <section class="ls rv" data-k="5">
                    <div class="tbar"><span class="ttl">{{ c.film.take }}</span><span class="chipx" style="background:#e9e4db;color:#955239">{{ c.film.review }}</span></div>
                    <div class="player">
                      <div class="pic"><img src="/assets/portrait-1536w.webp" srcset="/assets/portrait-768w.webp 768w, /assets/portrait-1536w.webp 1536w" sizes="720px" width="1536" height="1024" loading="lazy" decoding="async" alt=""></div>
                      <div class="bar">
                        <span id="rvPlay" class="play" />
                        <span class="lbl">{{ c.film.playPause }}</span>
                        <span class="seek"><span id="tl" /></span>
                        <span class="len">00:42</span>
                        <svg class="mini" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h5" /><rect x="13" y="14" width="9" height="6" rx="1.5" fill="currentColor" stroke="none" /></svg>
                      </div>
                    </div>
                    <div class="side">
                      <h4>{{ c.film.savedHere }}</h4>
                      <div class="boxes"><div>{{ c.film.duration }}<b>00:42</b></div><div>{{ c.film.format }}<b>WebM</b></div></div>
                      <span id="dl" class="dl">{{ c.film.download }}</span>
                      <span class="again">{{ c.film.again }}</span>
                    </div>
                  </section>
                </div>
              </div>

              <div id="ph" class="scr glare ph">
                <div class="hd"><span class="sig" style="--sw:190px"><img class="s1" src="/assets/logo-symbol-stage.svg" width="23" height="21" alt=""><img class="s2" src="/assets/logo-tilw-stage.svg" width="33" height="13" alt=""><img class="s3" src="/assets/logo-prompter-stage.svg" width="78" height="16" alt=""></span></div>
                <div class="ps" data-k="0"><span class="conn"><i />{{ c.film.connected }}</span><div class="pcard"><span class="cur">{{ c.film.lines[0] }}</span><span class="nx">{{ c.film.lines[1] }}</span></div><div class="prow">{{ c.film.script }}<b style="font-family:var(--lp-font-ar)">{{ c.film.scriptTitle }}</b></div></div>
                <div class="ps" data-k="1">
                  <div class="pcard"><span id="pCur" class="cur">{{ c.film.lines[0] }}</span><span id="pNx" class="nx">{{ c.film.lines[1] }}</span></div>
                  <div class="pctl"><svg class="sk" viewBox="0 0 24 24"><path d="M6 5v14h2V5zM10 12l10 7V5z" /></svg><span id="pPlay" class="pb"><svg id="pIcon" viewBox="0 0 24 24"><path d="M17 5 6 12l11 7z" /></svg><span id="pTx">{{ c.film.play }}</span></span><svg class="sk" viewBox="0 0 24 24"><path d="M18 5v14h-2V5zM14 12 4 19V5z" /></svg></div>
                  <div id="pSpd" class="prow">{{ c.film.speed }}<b><span id="pW">120</span> {{ c.film.wpm }}</b></div>
                </div>
                <div class="ps" data-k="2">
                  <div class="pcard"><span class="cur">{{ c.film.lines[2] }}</span></div>
                  <div id="pSize" class="prow">{{ c.film.fontSize }}<b id="pSz">M</b></div>
                  <div id="pMir" class="prow">{{ c.film.mirrorMode }}<span id="pSw" class="sw" /></div>
                </div>
                <div class="ps" data-k="3"><div class="pcard" style="text-align:center">{{ c.film.countdown }}</div><div id="pN" class="bign">3</div></div>
                <div class="ps" data-k="4"><div class="recbig"><span id="pT" class="t">00:00</span><span class="sb"><b /></span><span>{{ c.film.tapStop }}</span></div></div>
                <div class="ps" data-k="5"><div class="saved"><span class="ok"><svg viewBox="0 0 24 24" fill="none" stroke="#f7f2e9" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></span><b>{{ c.film.saved }}</b><span>take-02.webm · 00:42</span></div></div>
              </div>
            </div>
            <svg class="layer devices" viewBox="0 0 1376 768" preserveAspectRatio="none" aria-hidden="true"><image :href="HERO_MOCKUPS" width="1376" height="768" /></svg>
            <!-- Second hero slide: the phone opened like a book and held at its sides by both hands, on the scripts page.
         It fades in over the first on a timer (CSS only, no controls). The screen is one film shown twice, a half
         per panel, because each panel sits at its own angle. -->
            <div class="foldw">
              <div class="layer screens fold-screens">
                <div v-for="h in 2" :id="'fold' + h" :key="h" class="scr glare foldh" :class="'h' + h" dir="ltr">
                  <div class="fold" :dir="locale === 'en' ? 'ltr' : 'rtl'">
                    <div class="fbar"><span class="sig" style="--sw:200px"><img class="s1" src="/assets/logo-symbol-stage.svg" width="23" height="21" alt=""><img class="s2" src="/assets/logo-tilw-stage.svg" width="33" height="13" alt=""><img class="s3" src="/assets/logo-prompter-stage.svg" width="78" height="16" alt=""></span><span class="ftabs"><b>{{ t('nav.scripts') }}</b><span>{{ t('nav.recordings') }}</span><span>{{ t('nav.settings') }}</span></span></div>
                    <div class="fhead"><h2>{{ t('nav.scripts') }}</h2><small>{{ t('limits.activeCount', { n: 3, max: 20 }) }}</small><span class="fnew">{{ t('library.new') }}</span></div>
                    <div class="fgrid">
                      <div class="fcard">
                        <small>{{ t('library.lastOpened') }}</small>
                        <b>{{ c.film.scriptTitle }}</b>
                        <div class="fline"><span>{{ c.film.lines[0] }}</span><small>{{ t('library.paragraphOf', { n: 1, total: 3 }) }}</small><div class="fprog"><i class="on" /><i /><i /></div></div>
                        <span class="fgo">{{ t('library.rehearse') }}</span>
                      </div>
                      <div class="flist">
                        <div class="fchips"><b>{{ t('library.filter.all') }}</b><span>{{ t('library.filter.pinned') }}</span><span>{{ t('library.filter.archived') }}</span></div>
                        <div v-for="(it, i) in c.features.sync.items" :key="i" class="frow" :class="{ on: i === 0 }"><span class="fic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5M9 13h6M9 17h6" /></svg></span><span class="fnm">{{ it[0] }}</span><small>{{ it[1] }}</small></div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <!-- desktop: keeps the patch that hides the first slide's hand and phone; phones: a clean cut-out, since
                 there the first slide fades out underneath -->
              <svg class="layer devices" viewBox="0 0 1376 768" preserveAspectRatio="none" aria-hidden="true"><image class="fold-d" href="/assets/hero/fold@2x.webp" x="10" y="478" width="440" height="290" /><image class="fold-m" href="/assets/hero/fold-m@2x.webp" x="10" y="478" width="440" height="290" /></svg>
            </div>
          </div>
        </div>
      </header>

      <section id="features" class="features">
        <div class="wrap">
          <div class="sec-head">
            <h2>{{ c.features.title }}</h2>
            <p>{{ c.features.intro }}</p>
          </div>
          <div class="bento">
            <article class="card a-remote">
              <div class="rk-vis">
                <div class="rk-mon"><div class="rk-gl">
                  <div class="rk-hud"><span id="rk-state" class="rk-state"><i /><span id="rk-stx">{{ c.features.remote.stopped }}</span></span><span id="rk-w" class="rk-w">120 WPM</span></div>
                  <div id="rk-cue" class="rk-cue" />
                  <div id="rk-ls" class="rk-ls" />
                  <div id="rk-pz" class="rk-paused">{{ c.features.remote.paused }}</div>
                </div></div>
                <div class="rk-beam" /><span id="rk-dot" class="rk-dot" />
                <span class="rk-lat">~0.1s</span><span id="rk-evt" class="rk-evt" />
                <div class="rk-desk"><div class="rk-ph"><div class="rk-sc">
                  <div class="rk-tiles">
                    <button id="rk-next" type="button" class="rk-tl" :aria-label="c.features.remote.nextLine"><svg viewBox="0 0 24 24"><path d="M6 5h2v14H6zM20 5v14L9 12z" /></svg>{{ c.features.remote.next }}</button>
                    <button id="rk-play" type="button" class="rk-tl rk-play" :aria-label="c.film.play"><svg id="rk-pi" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg><span id="rk-pt">{{ c.film.play }}</span></button>
                    <button id="rk-prev" type="button" class="rk-tl" :aria-label="c.features.remote.prevLine"><svg viewBox="0 0 24 24"><path d="M16 5h2v14h-2zM4 5v14l11-7z" /></svg>{{ c.features.remote.prev }}</button>
                  </div>
                  <div class="rk-st"><span>{{ c.film.speed }}</span><button id="rk-dec" type="button" :aria-label="c.features.remote.slower">−</button><b id="rk-sv">120</b><button id="rk-inc" type="button" :aria-label="c.features.remote.faster">+</button></div>
                </div></div></div>
              </div>
              <h3>{{ c.features.remote.title }}</h3>
              <p>{{ c.features.remote.text }}</p>
            </article>
            <article class="card a-speed">
              <div class="vis"><div class="spd">
                <div id="lanes" class="lanes" />
                <div class="dial"><span id="spdNum" class="num">120</span><small>{{ c.features.speed.unit }}</small>
                  <input id="spdR" type="range" min="60" max="200" step="10" value="120" :aria-label="c.film.speed"></div>
              </div></div>
              <h3>{{ c.features.speed.title }}</h3>
              <p>{{ c.features.speed.text }}</p>
            </article>
            <article class="card a-emph">
              <div class="vis"><p class="emph">{{ c.features.emphasis.parts[0] }}<span class="w k">{{ c.features.emphasis.parts[1] }}</span>{{ c.features.emphasis.parts[2] }}<span class="pz">/ 2s</span>{{ c.features.emphasis.parts[3] }}<span class="w k k2">{{ c.features.emphasis.parts[4] }}</span>{{ c.features.emphasis.parts[5] }}<span class="w k k3">{{ c.features.emphasis.parts[6] }}</span>{{ c.features.emphasis.parts[7] }}</p></div>
              <h3>{{ c.features.emphasis.title }}</h3>
              <p>{{ c.features.emphasis.text }}</p>
            </article>
            <article class="card a-rec">
              <div class="vis"><span class="viewfinder" /><div class="recv">
                <div class="tm"><i /><span id="recT">00:00:00</span></div>
                <div id="bars" class="bars" />
                <span class="mono" style="color:var(--tilw-text-muted);font-size:10px">1080p · 30fps</span>
              </div></div>
              <h3>{{ c.features.record.title }}</h3>
              <p>{{ c.features.record.text }}</p>
            </article>
            <!-- Feature 008: the floating window card, shown while the admin switch is on (else the sync card below). -->
            <article v-show="floatingOn" class="card a-sync">
              <div id="fw-vis" class="fw-vis" aria-hidden="true">
                <span id="fw-chip" class="fw-chip"><i class="fw-ic"><span class="fw-pip"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2" /><rect x="12" y="11" width="6" height="5" rx="1" fill="currentColor" /></svg></span><span class="fw-off"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6C3.8 8.4 2 12 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2" /></svg></span></i><span id="fw-tx" class="fw-tx">{{ c.features.floating.chip }}</span></span>
                <div class="fw-mon"><span class="fw-cam" /><div id="fw-scr" class="fw-scr">
                  <div class="fw-call"><div class="fw-tiles"><div class="fw-tile"><i /><b /></div><div class="fw-tile t2"><i /><b /></div></div><div class="fw-tb"><span /><span /><span /><span class="end" /></div></div>
                  <!-- the window in its "cue strip" style (design B in the app): under the camera, the line to say and the next one -->
                  <div id="fw-fl" class="fw-fl">
                    <span class="fw-cue" />
                    <div class="fw-lines"><div id="fw-pair" class="fw-pair"><span id="fw-now" class="fw-now">{{ c.film.lines[0] }}</span><span id="fw-next" class="fw-next">{{ c.film.lines[1] }}</span></div></div>
                    <div class="fw-ctl"><i class="fw-play"><svg viewBox="0 0 24 24"><path d="M7 5h3v14H7zM14 5h3v14h-3z" fill="currentColor" /></svg></i><span class="fw-pill">120</span><i class="fw-btn ok"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6C3.8 8.4 2 12 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2" /></svg></i><i class="fw-btn"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="12" cy="12" r="3.2" /><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" /></svg></i></div>
                    <span class="fw-prog"><i id="fw-prog" /></span>
                  </div>
                  <div id="fw-cap" class="fw-capl"><div class="fw-call"><div class="fw-tiles"><div class="fw-tile"><i /><b /></div><div class="fw-tile t2"><i /><b /></div></div><div class="fw-tb"><span /><span /><span /><span class="end" /></div></div><span class="fw-rec">● REC</span><div class="fw-ghost">{{ c.features.floating.ghost }}</div></div>
                  <span id="fw-scan" class="fw-scan" />
                </div></div>
                <span class="fw-neck" /><span class="fw-foot" />
                <span id="fw-ev" class="fw-evt" />
              </div>
              <h3>{{ c.features.floating.title }}</h3>
              <p>{{ c.features.floating.text }}</p>
            </article>
            <article v-show="!floatingOn" class="card a-sync">
              <div id="sk-vis" class="sk-vis">
                <svg class="sk-beams" aria-hidden="true"><path id="sk-beam" class="sk-beam" /></svg>
                <span class="sk-chip"><i>{{ c.features.sync.mark }}</i>{{ c.features.sync.chip }}</span>
                <div id="sk-lap" class="sk-dev sk-lap"><div class="sk-bz"><div class="sk-gl" style="height:112px"><div class="sk-hd"><span>{{ c.features.sync.scripts }}</span><span>{{ c.features.sync.synced }}<i /></span></div><div id="sk-L0" class="sk-it sel"><span>{{ c.features.sync.items[0]![0] }}</span><b>{{ c.features.sync.items[0]![1] }}</b></div><div id="sk-L1" class="sk-it"><span>{{ c.features.sync.items[1]![0] }}</span><b>{{ c.features.sync.items[1]![1] }}</b></div><div id="sk-L2" class="sk-it"><span>{{ c.features.sync.items[2]![0] }}</span><b>{{ c.features.sync.items[2]![1] }}</b></div><div id="sk-Ls" class="sk-spd"><span>{{ c.film.speed }}</span><b>120</b></div></div></div><div class="sk-base" /></div>
                <div id="sk-phn" class="sk-dev sk-phn"><div class="sk-bz"><div class="sk-gl" style="height:166px"><div class="sk-hd"><span>{{ c.features.sync.scripts }}</span><span>{{ c.features.sync.synced }}<i /></span></div><div id="sk-P0" class="sk-it sel"><span>{{ c.features.sync.items[0]![0] }}</span><b>{{ c.features.sync.items[0]![1] }}</b></div><div id="sk-P1" class="sk-it"><span>{{ c.features.sync.items[1]![0] }}</span><b>{{ c.features.sync.items[1]![1] }}</b></div><div id="sk-P2" class="sk-it"><span>{{ c.features.sync.items[2]![0] }}</span><b>{{ c.features.sync.items[2]![1] }}</b></div><div id="sk-Ps" class="sk-spd"><span>{{ c.film.speed }}</span><b>120</b></div></div></div></div>
                <span id="sk-ev" class="sk-evt" />
              </div>
              <h3>{{ c.features.sync.title }}</h3>
              <p>{{ c.features.sync.text }}</p>
            </article>
            <article class="card a-mirror">
              <div class="vis"><div class="mir"><span class="src">{{ c.features.mirror.sample }}</span><span class="gl" /><span class="ref">{{ c.features.mirror.sample }}</span></div></div>
              <h3>{{ c.features.mirror.title }}</h3>
              <p>{{ c.features.mirror.text }}</p>
            </article>
            <article class="card a-dl">
              <div class="vis"><div class="takes">
                <div class="take"><svg class="star off" viewBox="0 0 24 24"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" /></svg><span class="st">{{ c.features.takes.first }}</span><span class="nm">take-01.webm</span></div>
                <div class="take keep"><svg class="star" viewBox="0 0 24 24"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" /></svg><span class="st">{{ c.features.takes.kept }}</span><span class="nm">take-02.webm · 48 MB</span><div class="prog"><i /></div></div>
              </div></div>
              <h3>{{ c.features.takes.title }}</h3>
              <p>{{ c.features.takes.text }}</p>
            </article>
          </div>
        </div>
      </section>

      <section id="how" class="how">
        <div class="wrap grid">
          <div>
            <h2>{{ c.how.title }}</h2>
            <p class="intro">{{ c.how.intro }}</p>
            <ul class="steps" role="tablist" :aria-label="c.how.label">
              <li v-for="(s, i) in c.how.steps" :key="i" role="presentation"><button :id="`how-tab-${i}`" type="button" role="tab" aria-controls="mock" :aria-selected="i === 0 ? 'true' : 'false'"><span class="n">{{ i + 1 }}</span><h3>{{ s.title }}</h3><p>{{ s.text }}</p></button></li>
            </ul>
          </div>
          <div id="mock" class="mock" role="tabpanel" aria-labelledby="how-tab-0" aria-live="polite" />
        </div>
      </section>

      <section id="plans" class="pl-sec"><div class="wrap">
        <div class="pl-head"><h2>{{ c.plans.title }}</h2><p>{{ c.plans.text }}<template v-if="proOnSale">{{ c.plans.pro }}</template></p></div>
        <PlansPoster v-model:period="period" :plans="plans" mode="landing" :ai="c.plans.ai" @cta="getPro" />
      </div></section>

      <section id="faq" class="fq-sec"><div class="wrap fq-in">
        <div class="fq-top">
          <h2 class="fq-h2">{{ c.faq.title }}</h2>
          <p class="fq-lede">{{ c.faq.lede }}</p>
          <a class="fq-btn" href="/app">{{ c.faq.open }}</a>
          <p class="fq-meta">{{ signupOpen ? c.faq.metaOpen : c.faq.meta }}</p>
        </div>
        <div>
          <h3 class="fq-h3">{{ c.faq.install }}</h3>
          <div id="fq-cards" class="fq-cards" />
          <div class="fq-center"><span class="fq-store"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></svg>{{ c.faq.store }}</span></div>
        </div>
        <div class="fq-faqrow">
          <div class="fq-sticky"><h2 class="fq-h2">{{ c.faq.heading }}</h2></div>
          <div id="fq-faq" class="fq-faq" />
        </div>
      </div></section>

      <section id="join" class="jn-sec"><div class="wrap">
        <div id="jn-band" class="jn-band">
          <svg id="jn-beam" class="jn-beam" aria-hidden="true"><path id="jn-path" /></svg>
          <div class="jn-half jn-copy"><span class="jn-chip"><i />{{ signupOpen ? c.join.open : c.join.invite }}</span><h2>{{ c.join.title }}<span id="jn-dot" class="jn-dot">.</span></h2><p v-if="signupOpen">{{ c.join.openText }}</p><p v-else>{{ c.join.inviteText }}</p></div>
          <div class="jn-half">
            <!-- Sign-up open: the invite form is gone; a register card takes its place and the beam lands on its button. -->
            <div v-if="signupOpen" class="jn-card jn-reg" data-testid="join-open">
              <ul class="jn-perks">
                <li v-for="(p, i) in c.join.perks" :key="i"><i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></i>{{ p }}</li>
              </ul>
              <a id="jn-create" class="jn-go jn-create" href="/signup">{{ c.join.create }}<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg></a>
              <div class="jn-reg-foot"><span class="jn-ready"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>{{ c.join.ready }}</span><a class="jn-signin" href="/signin">{{ c.join.haveAccount }}</a></div>
            </div>
            <div v-else id="jn-card" class="jn-card">
              <form id="jn-form" class="jn-form" novalidate toolname="join_waitlist" :tooldescription="WAITLIST_TOOL.description"><label for="jn-email">{{ c.join.email }}</label><input id="jn-email" name="email" required :toolparamdescription="WAITLIST_TOOL.email" type="email" placeholder="name@example.com" autocomplete="email"><button id="jn-go" class="jn-go" type="submit">{{ c.join.request }}</button><span id="jn-err" class="jn-err" aria-live="polite" /></form>
              <p class="jn-done" role="status"><i><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></i>{{ c.join.done }}</p>
            </div>
          </div>
        </div>
      </div></section>
      <footer class="jn-foot">
        <div class="wrap jn-cols">
          <div class="jn-brand"><span class="jn-sig"><img class="s1" src="/assets/logo-symbol-stage.svg" width="23" height="21" alt=""><img class="s2" src="/assets/logo-tilw-stage.svg" width="33" height="13" alt=""><img class="s3" src="/assets/logo-prompter-stage.svg" width="78" height="16" alt=""></span><p>{{ c.hero.title1 }} {{ c.hero.title2 }}</p></div>
          <div><div class="jn-fh">{{ c.footer.site }}</div><ul><li><a href="#features">{{ c.nav.features }}</a></li><li><a href="#how">{{ c.nav.how }}</a></li><li><a href="#plans">{{ c.footer.plans }}</a></li><li><a href="#faq">{{ c.footer.faq }}</a></li></ul></div>
          <div><div class="jn-fh">{{ c.footer.brand }}</div><ul><li><a href="/app">{{ c.faq.open }}</a></li><li><a href="/privacy">{{ c.footer.privacy }}</a></li><li><a href="/terms">{{ c.footer.terms }}</a></li></ul></div>
        </div>
        <div class="jn-mark" aria-hidden="true"><b>tilw</b>prompter</div>
        <div class="wrap"><div class="jn-bottom"><span dir="ltr">© 2026 tilwprompter</span><button type="button" class="jn-lang" :lang="other.code" @click="switchLocale">{{ other.name }}</button></div></div>
        <div class="wrap"><FromScratchCredit class="jn-credit" surface="dark" /></div>
      </footer>

    </div>

    <div class="theme-fab !hidden" role="group" :aria-label="c.theme.label">
      <button type="button" data-t="light" aria-pressed="false" :title="c.theme.light"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4.5" /><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" /></svg><span>{{ c.theme.light }}</span></button>
      <button type="button" data-t="dark" aria-pressed="false" :title="c.theme.dark"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" /></svg><span>{{ c.theme.dark }}</span></button>
      <button type="button" data-t="auto" aria-pressed="true" :title="c.theme.auto"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="8.5" /><path d="M12 3.5v17A8.5 8.5 0 0 0 12 3.5z" fill="currentColor" /></svg><span>{{ c.theme.auto }}</span></button>
    </div>
  </div>
</template>
