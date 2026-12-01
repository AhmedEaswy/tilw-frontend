<script setup lang="ts">
import "~/assets/css/pages/landing/index.css";
import initHero from "~/landing/hero";
import initTheme from "~/landing/theme";
import initRemote from "~/landing/remote";
import initSync from "~/landing/sync";
import initPlans from "~/landing/plans";
import initFaq from "~/landing/faq";
import initJoin from "~/landing/join";
import { LANDING } from "~/content/landing";
import { LOCALE_COOKIE } from "~/plugins/locale.client";
// The h1 is IBM Plex Sans Arabic 700 (Arabic letters; Latin on the English page): preload both subsets.
import plexAr700Arabic from "~~/node_modules/@fontsource/ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-arabic-700-normal.woff2?url";
import plexAr700Latin from "~~/node_modules/@fontsource/ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-latin-700-normal.woff2?url";

// Landing styles are a standalone file attached only here: Nuxt bundles page CSS into a shared chunk,
// and the landing's global class names (.ph, .card, .wrap…) would otherwise leak into the app.
// Arabic by default, English when chosen. The landing scripts write into the DOM once, so a switch reloads the page.
const { locale, t } = useI18n();
const { other } = useLocaleChoice();
const { save } = useAccountPrefs();
const localeCookie = useCookie<"ar" | "en" | null>(LOCALE_COOKIE, { maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
const c = computed(() => LANDING[locale.value === "en" ? "en" : "ar"]);
async function switchLocale() {
  const next = other.value.code;
  localeCookie.value = next;
  await save({ locale: next });
  // useCookie writes in a watcher; let it run before reloading.
  await nextTick();
  window.location.reload();
}

// The hero cut-out is the desktop LCP: preload it with the same candidates as the <img>, so the browser picks one.
const HERO_CUT_SRCSET = "/assets/hero-cut.webp 1376w, /assets/hero-cut@2x.webp 2752w";
const HERO_CUT_SIZES = "100vw";
useHead({
  title: "tilwprompter",
  link: [
    { rel: "preload", as: "image", href: "/assets/hero-cut@2x.webp", imagesrcset: HERO_CUT_SRCSET, imagesizes: HERO_CUT_SIZES, fetchpriority: "high" },
    { rel: "preload", as: "font", type: "font/woff2", href: plexAr700Arabic, crossorigin: "" },
    { rel: "preload", as: "font", type: "font/woff2", href: plexAr700Latin, crossorigin: "" },
  ],
});

// The landing page is driven by imperative scripts ported from the v4 artifact;
// they query the DOM by id, so they run once after mount.
const services = useServices();

// Release 2 (US4, R2-13): the plans poster reads prices and limits from the service, with build-time fallback.
const { plans } = usePublicPlans();
const proOnSale = computed(() => plans.value.some(p => p.key === "pro"));
const period = ref<"monthly" | "yearly">("yearly");
// Signed out, the route guard sends this through sign-in and back to the upgrade sheet.
const getPro = () => navigateTo("/app/settings/plan?upgrade=1");
// Feature 006 (owner decision): while sign-up is open, the join section offers "Create account" instead of the
// waitlist form. The prerendered page shows the waitlist (invite-only default) and swaps after the settings load.
const { signupOpen } = usePublicSettings();

onMounted(async () => {
  // The prerendered HTML is Arabic; a saved English choice applies just after hydration, so wait for it.
  if (localeCookie.value === "en") await until(locale).toBe("en");
  await nextTick();
  const copy = c.value;
  initHero(copy);
  initTheme();
  initRemote(copy);
  initSync(copy);
  initPlans(copy);
  initFaq(copy);
  initJoin(copy, { join: (email: string) => services.waitlist.join({ email }) });
});
</script>

<template>
<div class="landing">
<div :dir="locale === 'en' ? 'ltr' : 'rtl'" :lang="locale">
<header class="hero" id="hero">
  <div class="nav"><div class="in">
    <a href="#hero" aria-label="tilwprompter"><span class="sig" style="--sw:clamp(140px,12vw,210px)"><img class="s1" src="/assets/logo-symbol-stage.svg" width="23" height="21" alt=""><img class="s2" src="/assets/logo-tilw-stage.svg" width="33" height="13" alt=""><img class="s3" src="/assets/logo-prompter-stage.svg" width="78" height="16" alt=""></span></a>
    <nav :aria-label="c.nav.label"><a href="#features">{{ c.nav.features }}</a><a href="#how">{{ c.nav.how }}</a></nav>
    <div class="side"><InstallAppButton button-class="ghost" /><a class="lang" href="#" :lang="other.code" style="padding-inline:8px" @click.prevent="switchLocale">{{ other.name }}</a><a class="ghost" href="/signin" style="text-decoration:none">{{ c.nav.signin }}</a></div>
  </div></div>

  <div class="copy">
    <h1>{{ c.hero.title1 }}<br><em>{{ c.hero.title2 }}</em></h1>
    <p class="lede">{{ c.hero.lede }}</p>
    <div class="acts">
      <a class="btn btn-cta" href="/waitlist">{{ c.hero.cta }} <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a>
      <a class="lnk" href="#features">{{ c.hero.all }}</a>
    </div>
    <div class="now" aria-live="polite">
      <div class="lbl"><small id="nowN">01 / 06</small><b id="nowT">{{ c.film.beats[0] }}</b><div class="segs" id="segs"></div></div>
      <button type="button" class="pp" id="pp" :aria-label="c.hero.pause"></button>
    </div>
  </div>

  <div class="stage" id="stage" role="img" :aria-label="c.hero.stage">
    
    <div class="clipL">
      <div class="scr glare lap" id="lap">
        <section class="ls ed" data-k="0">
          <div class="tbar"><span class="ttl">{{ c.film.scriptTitle }}</span><span class="chipx">{{ c.film.editor }}</span></div>
          <div class="body">
            <p class="ln"><mark>{{ c.film.markedWords[0] }}</mark>{{ c.film.line1Rest }}<span class="ps">{{ c.film.pauseMark }}</span></p>
            <p class="ln">{{ c.film.line2Before }}<mark>{{ c.film.markedWords[1] }}</mark>{{ c.film.line2After }}</p>
            <p class="ln">{{ c.film.lines[2] }}</p>
          </div>
          <div class="tools"><span id="tEmph">{{ c.film.emphasis }}</span><span id="tPause">{{ c.film.pause }}</span><span>{{ c.film.note }}</span></div>
        </section>
        <section class="ls rd" data-k="1" id="rd">
          <div class="tbar"><span class="ttl">{{ c.film.rehearse }}</span><span class="chipx"><span id="rdW" class="lat" style="font-family:var(--tilw-font-lat)">120</span> {{ c.film.wpm }}</span></div>
          <div class="win"><div class="cue"></div><div class="flip"><div class="col" id="col"></div></div></div>
          <span class="tag" id="rdTag">Aa +</span>
        </section>
        <section class="ls cd" data-k="3">
          <span class="cap">{{ c.film.countdown }}</span>
          <div class="ring"><svg viewBox="0 0 300 300" width="300" height="300"><circle cx="150" cy="150" r="144" fill="#223540" stroke="rgba(242,178,139,.2)" stroke-width="8"/><circle id="arc" cx="150" cy="150" r="144" fill="none" stroke="#f2b28b" stroke-width="8" stroke-dasharray="904.8" stroke-dashoffset="0" transform="rotate(-90 150 150)" style="transition:stroke-dashoffset .45s linear"/></svg><span class="num" id="cdN">3</span></div>
          <span class="cap" style="color:var(--tilw-stage-text)">{{ c.film.lines[0] }}</span>
        </section>
        <section class="ls rc" data-k="4">
          <div class="top"><span class="recb"><i></i><span id="rcT" style="font-family:var(--tilw-font-lat)">00:00</span> REC</span><span class="ttl" style="font-size:30px;font-weight:600">{{ c.film.scriptTitle }}</span></div>
          <img class="por" src="/assets/portrait-1536w.webp" srcset="/assets/portrait-768w.webp 768w, /assets/portrait-1536w.webp 1536w" sizes="720px" width="1536" height="1024" loading="lazy" decoding="async" alt="">
          <div class="lines"><p class="cur" id="rcC">{{ c.film.lines[0] }}</p><p class="nx" id="rcN">{{ c.film.lines[1] }}</p></div>
          <div class="bot"><span class="stop"><b></b>{{ c.film.stopSave }}</span><span class="lv" id="lv"></span></div>
        </section>
        <section class="ls rv" data-k="5">
          <div class="tbar"><span class="ttl">{{ c.film.take }}</span><span class="chipx" style="background:#e9e4db;color:#955239">{{ c.film.review }}</span></div>
          <div class="player">
            <div class="pic"><img src="/assets/portrait-1536w.webp" srcset="/assets/portrait-768w.webp 768w, /assets/portrait-1536w.webp 1536w" sizes="720px" width="1536" height="1024" loading="lazy" decoding="async" alt=""></div>
            <div class="bar">
              <span class="play" id="rvPlay"></span>
              <span class="lbl">{{ c.film.playPause }}</span>
              <span class="seek"><span id="tl"></span></span>
              <span class="len">00:42</span>
              <svg class="mini" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h5" /><rect x="13" y="14" width="9" height="6" rx="1.5" fill="currentColor" stroke="none" /></svg>
            </div>
          </div>
          <div class="side">
            <h4>{{ c.film.savedHere }}</h4>
            <div class="boxes"><div>{{ c.film.duration }}<b>00:42</b></div><div>{{ c.film.format }}<b>WebM</b></div></div>
            <span class="dl" id="dl">{{ c.film.download }}</span>
            <span class="again">{{ c.film.again }}</span>
          </div>
        </section>
      </div>
    </div>
    
    <div class="scr glare ph" id="ph">
      <div class="hd"><span class="sig" style="--sw:190px"><img class="s1" src="/assets/logo-symbol-stage.svg" width="23" height="21" alt=""><img class="s2" src="/assets/logo-tilw-stage.svg" width="33" height="13" alt=""><img class="s3" src="/assets/logo-prompter-stage.svg" width="78" height="16" alt=""></span></div>
      <div class="ps" data-k="0"><span class="conn"><i></i>{{ c.film.connected }}</span><div class="pcard"><span class="cur">{{ c.film.lines[0] }}</span><span class="nx">{{ c.film.lines[1] }}</span></div><div class="prow">{{ c.film.script }}<b style="font-family:var(--lp-font-ar)">{{ c.film.scriptTitle }}</b></div></div>
      <div class="ps" data-k="1">
        <div class="pcard"><span class="cur" id="pCur">{{ c.film.lines[0] }}</span><span class="nx" id="pNx">{{ c.film.lines[1] }}</span></div>
        <div class="pctl"><svg class="sk" viewBox="0 0 24 24"><path d="M6 5v14h2V5zM10 12l10 7V5z"/></svg><span class="pb" id="pPlay"><svg viewBox="0 0 24 24" id="pIcon"><path d="M17 5 6 12l11 7z"/></svg><span id="pTx">{{ c.film.play }}</span></span><svg class="sk" viewBox="0 0 24 24"><path d="M18 5v14h-2V5zM14 12 4 19V5z"/></svg></div>
        <div class="prow" id="pSpd">{{ c.film.speed }}<b><span id="pW">120</span> {{ c.film.wpm }}</b></div>
      </div>
      <div class="ps" data-k="2">
        <div class="pcard"><span class="cur">{{ c.film.lines[2] }}</span></div>
        <div class="prow" id="pSize">{{ c.film.fontSize }}<b id="pSz">M</b></div>
        <div class="prow" id="pMir">{{ c.film.mirrorMode }}<span class="sw" id="pSw"></span></div>
      </div>
      <div class="ps" data-k="3"><div class="pcard" style="text-align:center">{{ c.film.countdown }}</div><div class="bign" id="pN">3</div></div>
      <div class="ps" data-k="4"><div class="recbig"><span class="t" id="pT">00:00</span><span class="sb"><b></b></span><span>{{ c.film.tapStop }}</span></div></div>
      <div class="ps" data-k="5"><div class="saved"><span class="ok"><svg viewBox="0 0 24 24" fill="none" stroke="#f7f2e9" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span><b>{{ c.film.saved }}</b><span>take-02.webm · 00:42</span></div></div>
    </div>
    <img class="cut" src="/assets/hero-cut@2x.webp" :srcset="HERO_CUT_SRCSET" :sizes="HERO_CUT_SIZES" width="2752" height="1536" fetchpriority="high" alt="">
    <!-- Second hero slide: the phone opened like a book and held at its sides by both hands, on the scripts page.
         It fades in over the first on a timer (CSS only, no controls). The screen is one film shown twice, a half
         per panel, because each panel sits at its own angle. -->
    <div class="foldw">
      <div v-for="h in 2" :key="h" class="scr glare foldh" :class="'h' + h" :id="'fold' + h" dir="ltr">
       <div class="fold" :dir="locale === 'en' ? 'ltr' : 'rtl'">
        <div class="fbar"><span class="sig" style="--sw:200px"><img class="s1" src="/assets/logo-symbol-stage.svg" width="23" height="21" alt=""><img class="s2" src="/assets/logo-tilw-stage.svg" width="33" height="13" alt=""><img class="s3" src="/assets/logo-prompter-stage.svg" width="78" height="16" alt=""></span><span class="ftabs"><b>{{ t('nav.scripts') }}</b><span>{{ t('nav.recordings') }}</span><span>{{ t('nav.settings') }}</span></span></div>
        <div class="fhead"><h2>{{ t('nav.scripts') }}</h2><small>{{ t('limits.activeCount', { n: 3, max: 20 }) }}</small><span class="fnew">{{ t('library.new') }}</span></div>
        <div class="fgrid">
          <div class="fcard">
            <small>{{ t('library.lastOpened') }}</small>
            <b>{{ c.film.scriptTitle }}</b>
            <div class="fline"><span>{{ c.film.lines[0] }}</span><small>{{ t('library.paragraphOf', { n: 1, total: 3 }) }}</small><div class="fprog"><i class="on"></i><i></i><i></i></div></div>
            <span class="fgo">{{ t('library.rehearse') }}</span>
          </div>
          <div class="flist">
            <div class="fchips"><b>{{ t('library.filter.all') }}</b><span>{{ t('library.filter.pinned') }}</span><span>{{ t('library.filter.archived') }}</span></div>
            <div v-for="(it, i) in c.features.sync.items" :key="i" class="frow" :class="{ on: i === 0 }"><span class="fic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/></svg></span><span class="fnm">{{ it[0] }}</span><small>{{ it[1] }}</small></div>
          </div>
        </div>
       </div>
      </div>
      <img class="foldcut" src="/assets/hero-fold@2x.webp" srcset="/assets/hero-fold.webp 440w, /assets/hero-fold@2x.webp 880w" sizes="32vw" width="880" height="580" decoding="async" alt="">
    </div>
  </div>
</header>


<section class="features" id="features">
  <div class="wrap">
    <div class="sec-head">
      <h2>{{ c.features.title }}</h2>
      <p>{{ c.features.intro }}</p>
    </div>
    <div class="bento">
      <article class="card a-remote">
        <div class="rk-vis">
          <div class="rk-mon"><div class="rk-gl">
            <div class="rk-hud"><span class="rk-state" id="rk-state"><i></i><span id="rk-stx">{{ c.features.remote.stopped }}</span></span><span class="rk-w" id="rk-w">120 WPM</span></div>
            <div class="rk-cue" id="rk-cue"></div>
            <div class="rk-ls" id="rk-ls"></div>
            <div class="rk-paused" id="rk-pz">{{ c.features.remote.paused }}</div>
          </div></div>
          <div class="rk-beam"></div><span class="rk-dot" id="rk-dot"></span>
          <span class="rk-lat">~0.1s</span><span class="rk-evt" id="rk-evt"></span>
          <div class="rk-desk"><div class="rk-ph"><div class="rk-sc">
            <div class="rk-tiles">
              <button type="button" class="rk-tl" id="rk-next" :aria-label="c.features.remote.nextLine"><svg viewBox="0 0 24 24"><path d="M6 5h2v14H6zM20 5v14L9 12z"/></svg>{{ c.features.remote.next }}</button>
              <button type="button" class="rk-tl rk-play" id="rk-play" :aria-label="c.film.play"><svg viewBox="0 0 24 24" id="rk-pi"><path d="M8 5v14l11-7z"/></svg><span id="rk-pt">{{ c.film.play }}</span></button>
              <button type="button" class="rk-tl" id="rk-prev" :aria-label="c.features.remote.prevLine"><svg viewBox="0 0 24 24"><path d="M16 5h2v14h-2zM4 5v14l11-7z"/></svg>{{ c.features.remote.prev }}</button>
            </div>
            <div class="rk-st"><span>{{ c.film.speed }}</span><button type="button" id="rk-dec" :aria-label="c.features.remote.slower">−</button><b id="rk-sv">120</b><button type="button" id="rk-inc" :aria-label="c.features.remote.faster">+</button></div>
          </div></div></div>
        </div>
        <h3>{{ c.features.remote.title }}</h3>
        <p>{{ c.features.remote.text }}</p>
      </article>
      <article class="card a-speed">
        <div class="vis"><div class="spd">
          <div class="lanes" id="lanes"></div>
          <div class="dial"><span class="num" id="spdNum">120</span><small>{{ c.features.speed.unit }}</small>
            <input type="range" id="spdR" min="60" max="200" step="10" value="120" :aria-label="c.film.speed"></div>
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
        <div class="vis"><span class="viewfinder"></span><div class="recv">
          <div class="tm"><i></i><span id="recT">00:00:00</span></div>
          <div class="bars" id="bars"></div>
          <span class="mono" style="color:var(--tilw-text-muted);font-size:10px">1080p · 30fps</span>
        </div></div>
        <h3>{{ c.features.record.title }}</h3>
        <p>{{ c.features.record.text }}</p>
      </article>
      <article class="card a-sync">
        <div class="sk-vis" id="sk-vis">
          <svg class="sk-beams" aria-hidden="true"><path id="sk-beam" class="sk-beam"/></svg>
          <span class="sk-chip"><i>{{ c.features.sync.mark }}</i>{{ c.features.sync.chip }}</span>
          <div class="sk-dev sk-lap" id="sk-lap"><div class="sk-bz"><div class="sk-gl" style="height:112px"><div class="sk-hd"><span>{{ c.features.sync.scripts }}</span><span>{{ c.features.sync.synced }}<i></i></span></div><div class="sk-it sel" id="sk-L0"><span>{{ c.features.sync.items[0]![0] }}</span><b>{{ c.features.sync.items[0]![1] }}</b></div><div class="sk-it" id="sk-L1"><span>{{ c.features.sync.items[1]![0] }}</span><b>{{ c.features.sync.items[1]![1] }}</b></div><div class="sk-it" id="sk-L2"><span>{{ c.features.sync.items[2]![0] }}</span><b>{{ c.features.sync.items[2]![1] }}</b></div><div class="sk-spd" id="sk-Ls"><span>{{ c.film.speed }}</span><b>120</b></div></div></div><div class="sk-base"></div></div>
          <div class="sk-dev sk-phn" id="sk-phn"><div class="sk-bz"><div class="sk-gl" style="height:166px"><div class="sk-hd"><span>{{ c.features.sync.scripts }}</span><span>{{ c.features.sync.synced }}<i></i></span></div><div class="sk-it sel" id="sk-P0"><span>{{ c.features.sync.items[0]![0] }}</span><b>{{ c.features.sync.items[0]![1] }}</b></div><div class="sk-it" id="sk-P1"><span>{{ c.features.sync.items[1]![0] }}</span><b>{{ c.features.sync.items[1]![1] }}</b></div><div class="sk-it" id="sk-P2"><span>{{ c.features.sync.items[2]![0] }}</span><b>{{ c.features.sync.items[2]![1] }}</b></div><div class="sk-spd" id="sk-Ps"><span>{{ c.film.speed }}</span><b>120</b></div></div></div></div>
          <span class="sk-evt" id="sk-ev"></span>
        </div>
        <h3>{{ c.features.sync.title }}</h3>
        <p>{{ c.features.sync.text }}</p>
      </article>
      <article class="card a-mirror">
        <div class="vis"><div class="mir"><span class="src">{{ c.features.mirror.sample }}</span><span class="gl"></span><span class="ref">{{ c.features.mirror.sample }}</span></div></div>
        <h3>{{ c.features.mirror.title }}</h3>
        <p>{{ c.features.mirror.text }}</p>
      </article>
      <article class="card a-dl">
        <div class="vis"><div class="takes">
          <div class="take"><svg class="star off" viewBox="0 0 24 24"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/></svg><span class="st">{{ c.features.takes.first }}</span><span class="nm">take-01.webm</span></div>
          <div class="take keep"><svg class="star" viewBox="0 0 24 24"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/></svg><span class="st">{{ c.features.takes.kept }}</span><span class="nm">take-02.webm · 48 MB</span><div class="prog"><i></i></div></div>
        </div></div>
        <h3>{{ c.features.takes.title }}</h3>
        <p>{{ c.features.takes.text }}</p>
      </article>
    </div>
  </div>
</section>

<section class="how" id="how">
  <div class="wrap grid">
    <div>
      <h2>{{ c.how.title }}</h2>
      <p class="intro">{{ c.how.intro }}</p>
      <ul class="steps" role="tablist" :aria-label="c.how.label">
        <li v-for="(s, i) in c.how.steps" :key="i"><button type="button" role="tab" :aria-selected="i === 0 ? 'true' : 'false'"><span class="n">{{ i + 1 }}</span><h3>{{ s.title }}</h3><p>{{ s.text }}</p></button></li>
      </ul>
    </div>
    <div class="mock" id="mock" role="tabpanel" aria-live="polite"></div>
  </div>
</section>

<section class="pl-sec" id="plans"><div class="wrap">
  <div class="pl-head"><h2>{{ c.plans.title }}</h2><p>{{ c.plans.text }}<template v-if="proOnSale">{{ c.plans.pro }}</template></p></div>
  <PlansPoster v-model:period="period" :plans="plans" mode="landing" :ai="c.plans.ai" @cta="getPro" />
</div></section>

<section class="fq-sec" id="faq"><div class="wrap fq-in">
  <div class="fq-top">
    <h2 class="fq-h2">{{ c.faq.title }}</h2>
    <p class="fq-lede">{{ c.faq.lede }}</p>
    <a class="fq-btn" href="/app">{{ c.faq.open }}</a>
    <p class="fq-meta">{{ c.faq.meta }}</p>
  </div>
  <div>
    <h3 class="fq-h3">{{ c.faq.install }}</h3>
    <div class="fq-cards" id="fq-cards"></div>
    <div class="fq-center"><span class="fq-store"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>{{ c.faq.store }}</span></div>
  </div>
  <div class="fq-faqrow">
    <div class="fq-sticky"><h2 class="fq-h2">{{ c.faq.heading }}</h2></div>
    <div class="fq-faq" id="fq-faq"></div>
  </div>
</div></section>

<section class="jn-sec" id="join"><div class="wrap">
  <div class="jn-band" id="jn-band">
    <svg class="jn-beam" id="jn-beam" aria-hidden="true"><path id="jn-path"/></svg>
    <div class="jn-half jn-copy"><span class="jn-chip"><i></i>{{ signupOpen ? c.join.open : c.join.invite }}</span><h2>{{ c.join.title }}<span class="jn-dot" id="jn-dot">.</span></h2><p v-if="signupOpen">{{ c.join.openText }}</p><p v-else>{{ c.join.inviteText }}</p></div>
    <div class="jn-half">
      <div v-if="signupOpen" class="jn-card jn-open" data-testid="join-open" style="display:grid;gap:14px;justify-items:start"><a class="jn-go" href="/signup" style="display:inline-flex;align-items:center;justify-content:center;text-decoration:none">{{ c.join.create }}</a><a href="/signin" style="color:inherit">{{ c.join.haveAccount }}</a></div>
      <div v-show="!signupOpen" class="jn-card" id="jn-card">
        <form class="jn-form" id="jn-form" novalidate><label for="jn-email">{{ c.join.email }}</label><input id="jn-email" type="email" placeholder="name@example.com" autocomplete="email"><button class="jn-go" id="jn-go" type="submit">{{ c.join.request }}</button><span class="jn-err" id="jn-err" aria-live="polite"></span></form>
        <p class="jn-done" role="status"><i><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></i>{{ c.join.done }}</p>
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
  <div class="wrap"><div class="jn-bottom"><span dir="ltr">© 2026 tilwprompter</span><a href="#" :lang="other.code" @click.prevent="switchLocale">{{ other.name }}</a></div></div>
</footer>

</div>





<div class="theme-fab !hidden" role="group" :aria-label="c.theme.label">
  <button type="button" data-t="light" aria-pressed="false" :title="c.theme.light"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/></svg><span>{{ c.theme.light }}</span></button>
  <button type="button" data-t="dark" aria-pressed="false" :title="c.theme.dark"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg><span>{{ c.theme.dark }}</span></button>
  <button type="button" data-t="auto" aria-pressed="true" :title="c.theme.auto"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17A8.5 8.5 0 0 0 12 3.5z" fill="currentColor"/></svg><span>{{ c.theme.auto }}</span></button>
</div>
</div>
</template>
