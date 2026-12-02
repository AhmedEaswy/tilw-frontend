# Plan: Floating prompter (mini monitor)

**Date**: 2026-12-02 | **Status**: draft | **Design**: direction A, "Mini monitor" — [canvas](https://claude.ai/artifact/QLZWoZxsJ3CzksMkvd5dGZ#artboard-Main)

## Goal

From Rehearse, the creator pops the prompter into a small, resizable, always-on-top window that stays above any app (a
video call, OBS, slides) and plays the script there, with the same engine, settings, voice follow and phone remote. A
settings button in the window opens the reading settings as a sidebar inside it.

**Browser first.** v1 runs in Chrome and Edge with no install. Hiding the window from screen capture needs a native app
and comes later (Phase 6).

## What v1 can and cannot hide

| Sharing / recording | Prompter visible to others? |
|---|---|
| Share a **window** (Zoom, Meet, Teams) or a **tab** | No: the floating window is not part of it |
| OBS window capture, recording one app | No |
| Share **entire screen**, OS screen recorder, OBS display capture | **Yes**: no browser API can exclude a window |
| A second monitor the share does not include | No |

So the browser window carries a share chip that points to the desktop app, and the desktop app shows "مخفي عن
المشاركة" instead (see Decisions: share chip).

## Decisions

| Topic | Decision | Why |
|---|---|---|
| Platform API | **Document Picture-in-Picture** (`window.documentPictureInPicture.requestWindow`). Chrome and Edge desktop 116+ | The only web API that gives a real always-on-top window with our own HTML |
| Where it opens | A **Float** button in the Rehearse header (next to Settings), and **Play in floating window** in each script's menu in the library (opens the window, loads the script, starts reading with the countdown). Record comes later | Rehearse has no camera or take to protect |
| Across pages | The floating session is **app-wide** (`useFloatingSession`, owned by `FloatingHost` in `app.vue`): it keeps reading while the creator moves to other pages. It has its own engine on the shared reader store and saves the position like the rehearsal. Rehearse for the same script attaches (stage placeholder, page controls hidden, phone remote drives the window's engine); Rehearse for another script or Record ends it first, saving its place | The reader store holds one script at a time |
| Support | Button shown only when the API exists. Safari, Firefox and phones: hidden in v1 | No half-working mode |
| One engine | The floating session's engine (with voice follow) reads in the window; the reader store and account settings are shared with the pages | No new protocol; settings changed anywhere apply everywhere |
| Rendering | Vue `<Teleport>` of a new `FloatingMonitor` into the PiP document's `<body>`; the tab's stylesheets are cloned into its `<head>` | Reuses `ReaderSurface`, `SettingsPanel` and the tokens |
| Window size | Opens at 480 × 262. The user resizes it with the window's own edges (the browser keeps it ≥ its minimum). Position is the user's; the browser remembers it | API sets size only, not position |
| Resize → text card | The card fills the window: glass height = window height − title bar − position row − actions bar. Scale `k = clamp(readerWidth / 478, 0.85, 1.6) × fontSizeStep`; font 18·k px, phrase row 34·k px, cue band row + 10px, side padding 26·min(k, 1.3). Reading point at 30% of the glass. Re-measured on the PiP window's `resize`, no transition while resizing | Bigger window = bigger text, no settings change |
| Settings | Gear opens a popover menu inside the window (design S3 "Quick panel + more", canvas row S): window style tiles, speed, font size S–XL, mirror and voice follow at the top; under "More": reading mode, text direction, countdown, each a sub-list with a back row. A window shorter than 400px grows while the menu is open (`resizeBy`, from the click) and shrinks back; else the menu scrolls. Esc steps back then closes; a click outside closes | The sidebar was bad UX in a small window |
| Window style | Settings sidebar starts with **Window style**: A "Mini monitor" (default) or B "Cue strip" (720 × 134 under the camera: the line to say, big; the next line, dim; cue mark, progress line; play, speed, share chip and gear at the end, fading after 2 s while reading). Saved on this device (`tilw:floatstyle`). Switching closes the settings and resizes the window to the look's size; the window opens at the saved look's size. In the strip, the settings grow the window 300px taller and cover it | B was asked for as an option, not a separate window |
| Font size setting | Saved `fontSize` is a step on the window scale here (S 0.9, M 1, L 1.15, XL 1.3) | Saved sizes (40–64px) are for the full stage |
| Speed | Same `wpm` as the main transport (± `WPM_STEP`), saved through `updateSettings`. Pill shows "120"; sidebar shows "120 كلمة/د" | One speed concept |
| Share chip | **Browser**: a chip in the window bar, "ظاهر عند المشاركة" (eye icon). Its tooltip (hover and focus): "Shows when you share your entire screen or record it. Download the Tilw app to hide it from screen shares and recordings." with a **Download the app** link (until the app exists: "Share a window or tab instead"). **Desktop app** (Phase 6): the chip reads "مخفي عن المشاركة" (eye-off, success colour), no tooltip action. If the OS refuses protection, the app falls back to the browser chip | We can't detect sharing; one honest, quiet signal that also sells the app |
| Tab while floating | The stage shows a quiet placeholder: "Reading in the floating window" + **Bring back**. The main transport stays live | Avoids two scrolling copies |
| Close | Closing the window, Bring back, leaving the page or closing the tab end it; playback state is kept | Never lose the position |

Out of scope (v1): capture hiding, the Record page, Safari/Firefox fallbacks, rail and pill layouts, mobile.

## Gate: background timing spike (before Phase 2)

The engine advances on `requestAnimationFrame` (`useReaderEngine.ts:55–80`) and voice follow stops when
`document.hidden` (`useVoiceFollow.ts:110`). With the PiP window over another app, **the tab is often hidden or
occluded**, so it gets no frames and the text would freeze.

Spike in `spikes/floating-prompter/` on Windows (Chrome, Edge) and macOS (Chrome):

1. Drive the frame loop from the **PiP window's** `requestAnimationFrame` while floating. Pass: smooth for 3 minutes with
   the tab minimized and with another app full screen.
2. `ResizeObserver`, `getComputedStyle` and web fonts on teleported nodes measure correctly (`ReaderSurface.measure`),
   including while the user drags the window edge.
3. `resizeBy` from the gear click widens the window (else: overlay sidebar).
4. Voice follow keeps listening while the tab is hidden and the PiP window is visible.
5. Keyboard events reach the handlers when the PiP window has focus.
6. Confirm the table above: Zoom / Meet / Teams "share window" and Chrome "share tab" leave the window out.

- 1, 2, 5 pass: build as designed. 1 fails: stop; floating is not usable without timing.
- 4 fails: voice follow pauses while floating, with the existing fallback notice.

## Design

```text
Rehearse page ── useStudioReader (engine, settings, voice) ── useLinkPlayer (phone)
     │                         ▲
     │ Float click             │ same refs
     ▼                         │
useFloatingPrompter ──► PiP window ──<Teleport>── FloatingMonitor
   (open/close, styles,          ├─ ReaderSurface (compact, window scale)
    frame source, keys,          ├─ FloatingTransport (… speed · gear)
    resize, sidebar width)       └─ SettingsPanel (compact sidebar)
```

| File | Change |
|---|---|
| `app/composables/useFloatingPrompter.ts` (new) | `supported`, `open()`, `close()`, `win`/`body`, `size` (reactive from `resize`), `widen(px)`/`narrow(px)`. Clones `<link rel=stylesheet>` and `<style>` into the PiP head, copies `dir`/`lang`/`data-theme`, closes on `pagehide` and page unmount |
| `app/composables/useReaderEngine.ts` | Optional `frames` source (`{ request, cancel }`), default `window`; the page passes the PiP window's while floating. Reset `last` when it changes |
| `app/composables/useVoiceFollow.ts` | "Hidden" = `document.hidden && !floatingVisible` |
| `app/composables/useShortcuts.ts` | Accept several targets; also listen on the PiP window |
| `app/components/reader/FloatingMonitor.vue` (new) | Position row, glass, actions bar, share chip, sidebar slot; computes the scale from `size` |
| `app/components/reader/FloatingTransport.vue` (new) | Three zones: start = rewind + time; centre = prev / play / next; end = speed pill + gear (`aria-expanded`). Manual mode: play steps, speed hidden |
| `app/components/reader/ReaderSurface.vue` | `compact` + `scale` props: smaller housing, glass radius 14, band inset 12, font and row from the scale instead of `FONT_PX` |
| `app/components/reader/SettingsPanel.vue` | `compact` prop: narrow sidebar layout (no scrim, no sheet), "Done" closes it |
| `app/components/reader/FloatShareChip.vue` (new) | The share chip and its tooltip; `hidden` prop switches to "مخفي عن المشاركة" for the desktop app |
| `app/components/reader/RehearseStage.vue` | `floating` prop: placeholder + Bring back |
| `app/pages/app/scripts/[id]/rehearse.vue` | Float button (`supported` only), wiring, frame source, extra key target |
| `app/assets/css/features/app/reader/floating-monitor.css` (new) | BEM `.floating-monitor`, tokens only |
| `i18n/locales/ar.json`, `en.json` | `reader.float`, `reader.floating`, `reader.bringBack`, `reader.share.visible`, `reader.share.tip`, `reader.share.download`, `reader.share.hidden` |

Behaviour notes:

- `open()` runs inside the click handler (user activation). Float again focuses the open window.
- Countdown shows "3, 2, 1" in the window's glass; recovery and settings dialogs of the tab show a one-line notice in the
  window.
- Wake lock stays on while floating. Reduced motion and theme follow the app.

## Design gap

Figma has no floating monitor (constitution II). Record direction A (resize, settings sidebar, share chip) in `gaps.md`
with the canvas link until it is drawn in Figma.

## Phases

1. **Spike** (gate above).
2. **Window**: `useFloatingPrompter`, frame source, key targets, resize tracking. Unit tests with a mocked
   `documentPictureInPicture`.
3. **Monitor**: `FloatingMonitor`, `FloatingTransport`, compact `ReaderSurface` and `SettingsPanel`, scale, share chip,
   stage placeholder, copy, styles.
4. **Rehearse wiring**: Float button, Bring back. E2e (Chromium): Float → window → play/pause/next →
   gear opens the sidebar → close keeps the position. If headless Chromium lacks the API, e2e covers gating and the
   placeholder; the window is a manual check.
5. **Release**: Windows + macOS, Chrome + Edge, Arabic and English, dark/light, voice follow, phone remote linked, the
   share table above.
6. **v2: desktop app (Tauri)**, see the section below.

## Risks

| Risk | Handling |
|---|---|
| Frames stop when the tab is hidden | The gate; PiP window's rAF |
| User shares the entire screen and the script shows | Share chip + tooltip; desktop app later |
| Styles or fonts missing in the window | Clone stylesheets on open; spike check 2 |
| `resizeBy` refused | Overlay sidebar fallback |
| Key handlers fire twice | One handler per target, same `enabled` ref |
| Chromium-only API | Feature-detect only; no UA sniffing |
| Uncommitted work in `rehearse.vue` and reader files | Commit it before Phase 2 |

## v2: Desktop app (Tauri)

**Goal**: the same floating monitor, **hidden from screen shares and recordings**. Hiding is app-only; the browser
version never hides (a PWA install does not help: it is still a browser window).

### Decisions

| Topic | Decision | Why |
|---|---|---|
| Shell | **Tauri 2** (chosen over Electron, 2026-12-02; comparison in [desktop-options.md](./desktop-options.md)) | Thin wrapper; ~10–60 MB download vs ~100–300 MB; capture hiding is one call in both; Electron 45 (Oct 2026) improved file reads, not its bundled-Chromium size |
| What the app loads | The hosted web app (same URL, cookies, deploys). No UI in the shell | One codebase; web deploys update the app without a new installer |
| Floater window | A second native window: `alwaysOnTop`, no taskbar entry, resizable 360 × 200 – 760 × 560, opens at 480 × 262, `setContentProtected(true)` | Windows: `WDA_EXCLUDEFROMCAPTURE`; macOS: `sharingType = .none` |
| Session | The floater **becomes the rehearsal** (route `/app/scripts/[id]/float`, layout `float`): it loads the script and runs the engine, voice follow and phone link. The main window shows "Reading in the floating window" + **Bring back** | Two webviews are separate JS worlds; moving the session avoids live sync. The phone link already resumes after a reload (`link.resume`) |
| Detecting the app | `useDesktopShell()` checks `window.__TAURI__`; Rehearse's Float uses it before Document PiP | Same button, best window available |
| Share chip | "مخفي عن المشاركة" (eye-off, success colour) when protection is on; if the OS refuses, the browser chip "ظاهر عند المشاركة" | Never claim hidden when it isn't |
| Download link | The browser chip's tooltip links to `/download` (new page: Windows first, Mac when it passes) | The app is the upsell for hiding |
| Rust | None needed for v1 of the app: window creation, always-on-top and content protection are available from JS (`@tauri-apps/api`) | Team stays in JS |
| Updates and signing | Tauri updater plugin; Windows code-signing certificate; Apple notarization if Mac ships | Unsigned installers get blocked by SmartScreen / Gatekeeper |
| Platforms | **Windows first.** Mac ships only if the spike shows hiding works with the apps people use | macOS `sharingType = .none` is reported unreliable with ScreenCaptureKit (newer Zoom, OBS, Chrome) |

### Gate: desktop spike (before v2 work)

A bare Tauri 2 app in `spikes/desktop-floater/`: main window on the hosted app, one protected floater running the
reader.

| Check | Pass |
|---|---|
| Hiding, Windows 11 and 10 22H2 | Floater absent in Zoom, Google Meet (Chrome), Teams, OBS display capture, Snipping Tool video; entire-screen and window share |
| Hiding, macOS 14 and 15 | Record which of the same apps still see it |
| **Voice follow** | Browser speech recognition works in WebView2 (Windows) and WKWebView (Mac). Likely **not** on WebView2; if it fails, voice follow in the app needs cloud recognition (credits) or a native speech plugin: a separate decision |
| Microphone / camera permissions | Granted inside the webview on both OSes |
| Sign-in | Session cookie survives app restart; expiry sends the user to sign in inside the app |
| Smoothness | Floater scrolls smoothly with the main window minimized and another app full screen |

- Windows hiding passes: build v2 for Windows.
- Windows hiding fails: stop v2; there is no other way to hide it.
- Mac partial: ship Mac later with the honest chip, or hold it (product decision).

### Files

| File | Change |
|---|---|
| `desktop/` (new, repo root) | Tauri 2 project: `tauri.conf.json` (main window → app URL, allowed origins), capability file allowing `window` create / `setContentProtected` / `setAlwaysOnTop` for the app origin only, updater config, icons |
| `app/composables/useDesktopShell.ts` (new) | `isDesktop`, `openFloater(scriptId)`, `closeFloater()`, `onFloaterClosed`, `protected` (result of `setContentProtected`) |
| `app/pages/app/scripts/[id]/float.vue` (new) | The floater page: script, rehearsal session, phone link resume, keys, `FloatingMonitor` |
| `app/layouts/float.vue` (new) | No header or nav; stage background; drag region for the title bar |
| `app/components/reader/FloatShareChip.vue` | `hidden` state from `protected` |
| `app/composables/useRehearsalSession.ts` | Hand-off: save the position before the floater opens; reload it on Bring back |
| `app/components/reader/RehearseStage.vue` | Placeholder reused for the app |
| `app/pages/download.vue` (new) | Installers, system needs, what "hidden from sharing" covers |
| `i18n/locales/ar.json`, `en.json` | `download.*`, `reader.share.hidden` |

`FloatingMonitor`, `FloatingTransport`, compact `ReaderSurface` and `SettingsPanel` from v1 are reused unchanged.

### Phases

1. Desktop spike (gate above).
2. Shell: `desktop/`, floater window, protection report, updater, Windows signing.
3. Floater route and session hand-off; e2e of `/float` in the browser (layout, controls, sidebar).
4. Download page; browser chip links to it.
5. Release, Windows: the spike's matrix on real machines, Arabic and English, phone remote linked. Mac after its own
   pass.

### Risks

| Risk | Handling |
|---|---|
| macOS ignores protection for newer capture apps | Spike; honest chip; Windows-only until it passes |
| Voice follow unavailable in the webview | Spike; fall back to constant speed with the existing notice; cloud or native speech is a later decision |
| A capture tool that ignores the flag (some drivers, a phone camera) | Copy says "hidden from screen shares and recordings on this computer", not "invisible" |
| A new product surface (installers, updates, signing, support) | Keep the shell thin; all UI stays in the web app |
| Rendering differences in Safari's engine on Mac | The app already supports Safari (iOS PWA); check the reader in the spike |
