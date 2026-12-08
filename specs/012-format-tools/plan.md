# 012 · Format styles and reading tools — plan

Status: draft, 2026-12-08. Web client and API; the API half goes in `backend/specs/012-format-tools`.

Builds on:

- The format styles plan and its AI engineering review: `specs/format-styles-uiux-plan.html` on `docs/format-styles-plan`
  ([artifact](https://claude.ai/artifact/BwpbgZ3f41v5qTNTrMujy5)).
- Design canvas M, the chosen flow ([artifact](https://claude.ai/artifact/9x567eBUK1cqjQAXpVcB9M)). The build follows
  these two boards; the English and setup boards mirror them:
  - **M · Web in Arabic (RTL)**: your script → what Tilw adds + style → preview.
  - **M · Phone (Arabic): result**: Formatted / Original, tags, Restyle · Discard · Apply.

## 1. What changes

1. **Formatting gets tools and styles.** The person picks which reading tools the formatter may use and a style
   (Natural, Short lines, Calm, Punchy, Minimal, or a custom rule).
2. **Four new reading tools**: **lists** (bulleted and numbered), **bold**, **quote** and **poem**. They join the
   three marks that exist today (pause, emphasis, note).
3. Each new tool works everywhere a script is shown: the **text editor** (added by hand), the **formatter** (added by
   AI), and the **prompter and recorder** (rehearse, record, floating window, phone link, take review).

Your words never change. A tool only marks a range of the text; list numbers, bullets, quote bars and poem layout are
drawn, never typed into the script.

## 2. The tool strip (canvas M, updated)

"What Tilw adds" is a row of badges that scrolls sideways, because more tools will come.

- Badges: Pauses, Emphasis, Notes, Bold, Lists, Quote, Poem (Arabic: وقفات، تأكيد، ملاحظات، خط عريض، قوائم، اقتباس،
  شعر).
- **All on by default**, each with a check mark. Pressing a badge turns that tool off or on (`aria-pressed`).
- Under the row: "7 of 7 tools on · scroll for more" and **Turn all on / Turn all off**.
- A fade at the row's end edge hints there is more; it sits on the left in Arabic.
- Picking a style no longer changes the tools. The style sets how much (line length, how many pauses); the tools set
  what may be used.
- The help line: all on → "Every tool is on. Tilw uses each one only where your script fits it." Otherwise it names the
  tools that are on.
- Result tags: the style, then "All tools" or the names of the tools on.
- The choice is remembered on this device, like the style. A tool that is new since the last visit starts on.

Phone: the same strip inside the "What Tilw adds" card of the bottom sheet; badges are 40 px high with 44 px of
touch area including the gap.

## 3. The new tools as data

`DeliveryMark.type` gains four values. Offsets stay UTF-16 code units, as today.

| Type | Range | Extra fields | Rules |
|---|---|---|---|
| `bold` | any words | none | No overlap with another `bold`. May overlap emphasis and notes. |
| `list` | whole lines | `listStyle: 'ul' \| 'ol'` | Starts at a line start, ends at a line end. Each line in it is one item. |
| `quote` | whole lines | none | Same line rule. |
| `poem` | whole lines | none | Same line rule. Each line is one verse; a tab inside a line splits the two halves (صدر and عجز). |

- `list`, `quote` and `poem` are **blocks**: blocks don't overlap or nest. Inline marks (pause, emphasis, note, bold)
  may sit inside a block.
- Bold is visual weight for the reader's eye (names, numbers, headings). Emphasis stays "stress this word".
  They look different: emphasis in the accent colour, bold in heavy ink.
- Numbered lists number from 1 in the script's digits setting; the number is not read by voice follow.

Backend: `MarkRules::check` learns the four types and the line rule, `FormatTags` learns the tags (section 5). Script,
version, suggestion, duplicate, restore and export already carry marks as a list and need no change beyond the
rules. Confirm marks are stored as JSON, so no migration.

## 4. Text editor

- **Marks toolbar** (`MarksToolbar.vue`): adds **Bold** next to Emphasis, and a **Block** menu: Bulleted list,
  Numbered list, Quote, Poem, Remove block. A block applies to every whole line the selection touches.
- Shortcuts: Ctrl/⌘+B bold; Ctrl/⌘+Shift+8 bulleted list; Ctrl/⌘+Shift+7 numbered list. The rest from the menu.
- **Drawing in the editor** (`EditorCanvas.vue`): the body is a textarea over a backdrop that must keep the same
  glyph widths, so the editor can't draw real bold or insert bullets.
  - Bold: a darker highlight with a thick underline in the backdrop.
  - List, quote, poem: drawn in the gutter beside the lines (bullet or number, a quote bar, a poem mark), on the
    inline-start side, so on the right in Arabic.
- **Marks dialog** (`MarksDialog.vue`): lists the new types with their swatches; jump and remove work as today.
- **Editor store** (`stores/editor.ts`): `shiftMarks` and `cleanMarks` keep blocks on whole lines after typing
  (grow or shrink to the lines they touch; drop a block whose lines are all deleted).
- **Writing tools menu**: the marks count includes the new types.
- Read-only scripts (R2-3) show the marks and can't change them.

## 5. Formatter

Request: `POST /scripts/{id}/format` gains `tools`, the list of tools that are on
(`pauses, emphasis, notes, bold, lists, quote, poem`). Missing means all, so today's clients keep working.

- **Prompt** (`Prompts::FORMAT`): lists only the tools that are on. New tags:
  `<b>…</b>`, `<ul>` / `<ol>` around lines (each line an item), `<quote>…</quote>`, `<poem>…</poem>` with a tab
  between the halves of a verse.
- Guidance in the prompt:
  - Lists only where the text already enumerates ("three things: a, b, c" becomes three lines).
  - Quote only for words the script itself quotes or attributes.
  - Poem only for verse already in the script.
  - Bold for names, numbers and headings, at most 1 word in 10.
- **Parser** (`FormatTags::parse`):
  - Reads the new tags and snaps blocks to whole lines.
  - Drops tags for tools that are off, and extras over a cap; neither fails the format.
  - Fails only when the words changed: the review's rule that the provider has already been paid.
- **The text is rebuilt from the original** (review fix 1). The answer contributes line breaks, tabs inside poems and
  marks only. This also stops a model from "fixing" verse.
- When structured output lands (review step 4), the same tools come back as ranges in JSON instead of tags. The
  data model above doesn't change.
- **Preview** (`MarkedPreview.vue`, `FormatDrawer.vue`): draws all seven tools as the prompter will. Original shows
  plain text.
- Price and estimate are unchanged: tools don't change the cost.
- **Buttons never show credits.** Format, Restyle and Apply carry no credit amount. The cost appears only as
  information on the screen (the script card's word count and balance).
- Wording: the custom option is "أسلوب خاص" in Arabic (not "قاعدة خاصة").
- Mock adapter: knobs to return each new tool and to return a tool that is off (it must be dropped).

### Format tries are kept in the script's history

Every format run (each "try") is saved in the script's history, whether it is applied, discarded or left waiting.

- **Data**:
  - `ScriptVersionSummary.reason` gains `'format_try'`.
  - A try version holds the suggested body and marks, plus `style`, `tools` and, for a custom style, the rule's
    hash only, never its text.
  - Applying a try adds the usual `'ai'` version, as today; the try itself stays in history.
- **History drawer** (`HistoryDrawer.vue`):
  - A try reads "Format try · Short lines · 7 tools" with its time, and a badge "Applied" or "Not applied".
  - Opening a try shows it in the reader's look (`MarkedPreview`).
  - **Apply this try** restores it as a new version, with no new charge.
  - Tries are never shown as the current script.
- **Format screen**: the result view shows "Earlier tries" (from history) so the person can go back to a previous try
  without formatting again.
- **Keeping**:
  - Tries follow the history's own retention, not the 24-hour suggestion expiry.
  - The waiting suggestion still expires after 24 hours, but its try stays in history.
- **Backend**:
  - `FormatScript` writes a try version after a successful answer.
  - `ScriptVersioning` and `ScriptVersionResource` expose the new reason and fields.
  - `RestoreScriptVersion` restores a try like any version.
  - Account export (`ExportAccountData`) includes tries.

## 6. Prompter and recorder

The rehearsal, recording studio, floating window and phone link all read through `useStudioReader` and the reader
store, so the work is in one path.

- **Reader store** (`stores/reader.ts`) and **phrases** (`utils/phrases.ts`):
  - A phrase gains `bold` ranges, like `emph`.
  - A paragraph's lines gain a `block`: `{ kind: 'li', n, style }`, `'quote'` or `'poem'`.
  - `splitPhrases`: each list item and each verse is its own phrase. `splitLong` never splits a verse.
- **Drawing** (`ReaderSurface.vue`, `FloatingMonitor.vue`):
  - Lists: number or bullet in the margin, with a hanging indent.
  - Quote: a bar on the inline-start side and a softer ink colour.
  - Poem, wide screen: the two halves side by side, centred, with a gap between them.
  - Poem, narrow screen or the floating window: the halves stacked, the second set towards the inline end.
  - Bold: heavy ink.
  - All sizes follow the reader's text-size setting.
- **Voice follow and the engine**: words are unchanged, so word tokens, timing and position saving are unchanged.
  Bullets and numbers are not words and are never listened for. A list item or verse ends a phrase, like a line
  break does today.
- **Recorder**:
  - The record page uses the same reader, so it gets the tools.
  - A take keeps the version of the script it was read from (body and marks), so take review and the recording
    reader show the same layout later, even after edits. Check today's take record and add the version if it is
    missing.
- **Captions** (`services/ai/captions.ts`): text only. A poem's tab becomes a space; no markers are added.
- **Download** (writing tools): plain text keeps the words as they are. Markdown export, if wanted, writes `- `,
  `1. `, `> ` and line breaks (decision D4).
- **Mobile app**: add the four types to `docs/mobile-handoff` (data, drawing, editor) so the app shows them the same
  way.

## 7. Order of work

1. **Review fixes** (from the earlier plan, backend): rebuild the text from the original; cap AI notes. Small, and
   needed before more tools.
2. **Data**: mark types, `MarkRules`, frontend types, editor store rules, mock seed with every tool.
3. **Prompter and recorder**: phrases, reader store, reader surface, floating window; take keeps its version.
4. **Editor**: toolbar Bold and Block menu, gutter drawing, marks dialog, shortcuts.
5. **Formatter**: `tools` field, prompt, parser, caps, preview, mock knobs; each try saved in history.
6. **Format screen** (canvas M): tool strip, styles, custom rule, result view; web and phone, Arabic first.
7. Measure and structured output (review steps 3–4), then the remaining styles work.

Steps 3 and 4 can run in parallel once step 2 lands; 5 and 6 need 2 and 3.

## 8. Tests

- Unit:
  - `MarkRules`: line rule, no block overlap, bold overlap.
  - `FormatTags`: every tag; tags of tools that are off are dropped; nested or unclosed tags.
  - Glued or split words still fail.
  - Phrases: list items, verses, bold ranges; `shiftMarks` on blocks.
- Feature (API): format with `tools` subsets, Arabic and English; the hostile-rule set from the earlier plan.
- Frontend:
  - Vitest for the reader and editor units.
  - Playwright, Arabic and English, keyboard only, axe:
    - Make each tool in the editor and see it in rehearse and record.
    - Format with all tools, then with some tools off.
  - Each try appears in history; apply an earlier try from history without a charge.
    - Apply, and check take review shows the same layout.
  - Visual snapshots of the reader with each tool, wide and narrow.

## 9. To decide

- **D1 Digits** in numbered lists: the script's own digits, or always 1, 2, 3?
- **D2 Bold vs emphasis**: keep both (recommended), or merge bold into emphasis?
- **D3 Poem halves**: is a tab the separator (invisible in the editor), or a visible ` … ` we never send to the model?
- **D4 Download**: plain text only, or also Markdown with list and quote markers?
- **D5 Default tools**: all on for everyone (as drawn), or remember the last choice on the account?
