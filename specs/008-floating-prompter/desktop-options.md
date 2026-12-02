# Desktop options: hiding the floating prompter from screen shares and recordings

**Date**: 2026-12-02 | **For**: [plan.md](./plan.md), section "v2: Desktop app"

## The requirement

The floating prompter window must not show up when the creator shares their screen (Zoom, Meet, Teams) or records it
(OBS, Snipping Tool, QuickTime), **including entire-screen shares**, while staying visible to the creator.

No web API can do this. The browser version (Document Picture-in-Picture) is left out only when the creator shares a
single window or tab. Hiding needs a native window flag:

| OS | Flag | How reliable |
|---|---|---|
| Windows 10 2004+ / 11 | `SetWindowDisplayAffinity(hwnd, WDA_EXCLUDEFROMCAPTURE)` | Good. The window is removed from capture by Zoom, Meet, Teams, OBS and Snipping Tool. Before Windows 10 2004 it shows as a black box. Some paths (e.g. `PrintWindow`, capture cards, a phone camera) ignore it |
| macOS | `NSWindow.sharingType = .none` | **Unreliable.** Apple has no public API that guarantees it. On macOS 15.4+ apps that capture with ScreenCaptureKit (newer Zoom, OBS, Chrome) still see the window |
| Linux | none | Not possible |

So any desktop option comes down to "which shell lets us set that flag on a window that runs our reader". Windows is
where it works; macOS is best-effort.

## Options

| Option | Can hide the window? | Engine | Download | Voice follow (Web Speech API) | Build skills | Fit |
|---|---|---|---|---|---|---|
| **Browser, Document PiP** (v1 today) | No (only window/tab shares leave it out) | Chrome / Edge | None | Works | None | Keep as the no-install version |
| **Installed PWA** | No: still a browser window | Chrome / Edge | None | Works | None | Doesn't meet the requirement |
| **Electron** | Yes: `win.setContentProtection(true)` | Bundled Chromium | ~100–150 MB installer, ~150 MB+ RAM | **No**: Chromium's speech service needs Google's key, which only Chrome has | JS only | Viable |
| **Tauri 2** | Yes: `getCurrentWindow().setContentProtected(true)` from JS | WebView2 (Edge's Chromium) on Windows, WKWebView on Mac | ~5–15 MB installer, WebView2 already on Windows 11 | **No** on WebView2; unclear on WKWebView | JS; Rust toolchain to build; Rust only for native plugins | **Recommended** |
| **Capacitor** | Not on desktop by itself: Capacitor targets iOS, Android and web. Its desktop route is the community `@capacitor-community/electron` platform, which is Electron underneath | Electron's Chromium | Same as Electron | Same as Electron | JS | Electron with an extra layer; only worth it for mobile apps (see below) |
| **Wails (Go)** | Not in stable v2 (call Win32 ourselves); being added in v3 | WebView2 / WKWebView | Small | Same as Tauri | Go | Same engine as Tauri, less mature, adds Go |
| **Neutralinojs / NW.js** | No built-in API; needs a native extension | System webview / bundled Chromium | Small / large | Same problem | JS + native extension | Weaker than both above |
| **Native per OS** (C# WinUI + WebView2, Swift + WKWebView) | Yes, direct call | WebView2 / WKWebView | Small | Native speech APIs available | C#, Swift: two apps | Most control, double the work |
| **Flutter / React Native desktop** | Through plugins | Own renderer | Medium | Native plugins | Rewrite the UI in Dart / RN | Rewrites the reader; no |

### Electron vs Tauri 2 (the two real choices)

| | Electron | Tauri 2 |
|---|---|---|
| Capture hiding | Same Win32 / AppKit call. Had a bug where protection was lost after hide/show (fixed 2025) | Same Win32 / AppKit call |
| Always-on-top floater, no taskbar entry, resizable | Yes | Yes |
| Renders like what we test | Exactly Chrome | Windows: same as Edge (we already support it). Mac: Safari's engine (we already support iOS Safari for the PWA) |
| Size and memory | Large | Small; lighter to keep open next to a video call |
| Voice follow | Lost; fix with cloud speech or a native Node module | Lost on Windows; fix with cloud speech or a Rust plugin on `Windows.Media.SpeechRecognition` / macOS `SFSpeechRecognizer` |
| Mic and camera | Works; permission handler in main process | Works; WebView2 permission prompt, Mac needs `Info.plist` usage strings |
| Security model | Node in main process; needs care with `contextIsolation`, remote content | Capability files: we allow only window create / always-on-top / content protection for our origin |
| Updates and signing | `electron-updater`; code signing | Updater plugin; code signing |
| Team cost | JS only | JS; install Rust to build in CI |

Hiding works the same in both, and both lose browser voice follow, so neither wins on the core feature. Tauri wins on
size, memory (it sits beside Zoom or OBS) and a tighter permission model. Electron wins only if we need pixel-identical
Chrome rendering on Mac, and Mac hiding is unreliable anyway.

### Capacitor on phones

Capacitor only becomes interesting if Tilw ships store apps for phones. It doesn't help with this requirement there either:

- **Android**: `FLAG_SECURE` blacks out the whole app in screenshots and recordings. It can't hide one floating window
  and leave the rest visible. A prompter floating over another app would need an overlay window
  (`SYSTEM_ALERT_WINDOW` permission) and a native plugin.
- **iOS**: no way to hide anything from screen recording; an app can only detect it (`UIScreen.isCaptured`). It also
  can't float a custom window over other apps.

The phone already works as a remote through the PWA (feature 004), so Capacitor adds nothing to the floating prompter.

## Recommendation

1. **Tauri 2, Windows first**, as already decided in [plan.md](./plan.md). The shell loads the hosted app; one extra
   native floater window with `alwaysOnTop`, `skipTaskbar` and `setContentProtected(true)` runs the reader at
   `/app/scripts/[id]/float`.
2. **Keep the browser PiP** as the no-install version with the honest "ظاهر عند المشاركة" chip linking to `/download`.
3. **Show "مخفي عن المشاركة" only when the call succeeded** on Windows 10 2004+. On macOS, keep the browser chip (or
   say "may show in some apps") until the spike proves it with the apps people use; never claim hidden on Linux.
4. **Voice follow in the app is a separate decision**: cloud recognition (costs credits) or a native speech plugin. Until
   then the floater falls back to constant speed with the existing notice.
5. **Run the desktop spike first** (plan.md, "Gate: desktop spike"): Windows 11 and 10 22H2 against Zoom, Meet in
   Chrome, Teams, OBS display capture, Snipping Tool video, on entire-screen and window shares.

## Sources

- Tauri content protection: [tauri-apps/tauri#5132](https://www.github.com/tauri-apps/tauri/pull/5132),
  [tauri window source](https://docs.rs/tauri/2.11.1/src/tauri/window/mod.rs.html)
- Electron: [issue #19880](https://github.com/electron/electron/issues/19880),
  [hide/show fix](https://releases.electronjs.org/pr/47020)
- macOS 15.4+ capture: [Apple Developer Forums 792152](https://developer.apple.com/forums/thread/792152),
  [what broke in macOS 15](https://www.producthunt.com/p/jobpath/how-apps-hide-windows-from-screen-capture-and-what-broke-in-macos-15)
- Speech in embedded Chromium: [chromium-dev thread](https://groups.google.com/a/chromium.org/g/chromium-dev/c/RBZXqc0Zvmc),
  [Microsoft Q&A](https://learn.microsoft.com/en-us/answers/a/2054895),
  [WKWebView bug](https://bugs.webkit.org/show_bug.cgi?id=225298)
- Wails: [wailsapp/wails#4241](https://github.com/wailsapp/wails/pull/4241)
