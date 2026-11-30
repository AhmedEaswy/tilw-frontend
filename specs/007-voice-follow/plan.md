# Plan: Voice follow (rehearsal and recording)

**Date**: 2026-11-30 | **Status**: draft | **Spike**: `../../../spikes/voice-follow/` (tested well on a PC; not yet on a phone)

## Goal

While a creator reads, the script follows their voice and marks the last word said, in rehearsal and during a take.

## Decisions

| Topic | Decision | Why |
|---|---|---|
| Setting | "Follow my voice" is **on by default** where supported, on top of constant mode. The person turns it off in the recording settings; saved on this device (localStorage). Not a third `mode` | Support differs per device; no backend, mobile or phone-link contract change |
| Recognition | Browser only, through the existing `createRecognizer` | Free, already handles restarts and errors, has a mock |
| Fallback | If recognition is unsupported or stops for good, scrolling continues at the set speed with a quiet notice | A take is never interrupted |
| Language | Same choice and storage as dictation (`dictationLang`) | One setting to understand |
| Highlight | Current phrase stays lit as today; the last said word gets a soft underline | Calm surface (constitution V), no reflow |

Out of scope: cloud recognition, the script player, scoring, the mobile app, remembering voice follow across devices.

## Gate: phone test (before Phase 2)

Run the spike on one Android phone and one iPhone, recording video. Pass: the take's audio is clean and complete, the text keeps up for 2–3 minutes, and it recovers after a skip.

- Passes: ship on that platform.
- Fails: voice follow stays off and the switch hidden there. Cloud recognition becomes a separate decision (it costs credits).

Because it is on by default, an untested platform could spoil takes without anyone choosing it. Until a platform passes, it is off there.

Phase 1 can start before the gate. It is pure logic.

## Design

```text
mic → createRecognizer → heard words → follow() → engine.seek(position)
                                                 → ReaderSurface underlines the word
```

| File | Change |
|---|---|
| `app/utils/voiceFollow.ts` (new) | Port of the spike's `matcher.js`. Builds script tokens with the **same regex as `countWords`**, so one token is one unit of engine progress |
| `app/composables/useVoiceFollow.ts` (new) | Switch, support check, recognizer lifecycle, last 8 heard words, fallback state |
| `app/composables/useReaderEngine.ts` | `following` option: while true, `playing` stays true but the timer does not advance and pause marks do not hold. Reaching the last word ends the run |
| `app/components/reader/ReaderSurface.vue` | Optional `saidWord` prop; underline that word, keeping emphasis colour |
| `app/pages/app/scripts/[id]/record.vue` (setup) | The switch (on) and language in the recording settings, shown only when supported |
| `app/components/reader/SettingsPanel.vue` | Same saved switch for rehearsal; speed is labelled as the fallback speed |
| `app/pages/app/scripts/[id]/rehearse.vue` | Wire it: Play starts listening, Pause stops, manual steps move the cursor |
| `app/pages/app/scripts/[id]/record.vue`, `app/components/studio/RecordingView.vue` | Same, starting after the recorder and stopping with the take |
| `i18n/locales/ar.json`, `en.json` | Switch, notices, privacy line |

Behaviour notes:

- The matcher moves the cursor on `step`, `skip` and `back`; it holds while the speaker is off script.
- Keyboard, tap and phone-remote moves reset the matcher to the new position and clear the heard words.
- `follow()` returns the next word expected; the last word needs an explicit end, because `seek` stops one short.
- A hidden tab or leaving the page stops recognition.

## Privacy

Browser recognition sends audio to the browser maker (Google, Apple). As it is on by default, say so in a line under the switch on the recording setup screen, visible before the first take, and add it to the privacy policy. Nothing goes to Tilw, so constitution IV holds.

## Design gap

Figma has no voice-follow switch or word mark (constitution II). Record both in `gaps.md` and reuse existing controls until designed.

## Phases

1. **Matcher**: `voiceFollow.ts` and unit tests (the spike's 7 cases, plus numbers, mixed Arabic/English, repeated phrases, end of script).
2. **Rehearsal**: composable, engine option, surface, settings, copy. E2e with the mock recognizer.
3. **Recording**: studio wiring and fallback. E2e: a take still saves when recognition fails.
4. **Release**: real-device pass (desktop Chrome and Edge, Safari, Android, iPhone), privacy line, support list.

## Risks

| Risk | Handling |
|---|---|
| Phone microphone conflict | The gate above |
| Dialect or mixed-language speech matches poorly | Test real scripts; tapping a word corrects the position; switch off any time |
| Highlight trails the voice | Phrase-level lighting leads; the underline is secondary |
| Numbers written as digits but spoken as words | The matcher tolerates unmatched words; covered by a test |
| Uncommitted work in `record.vue` and `rehearse.vue` | Commit it before Phase 2 |
