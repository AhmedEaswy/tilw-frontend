# Styles

All CSS lives here. Components have **no `<style>` blocks**: each one has a CSS file under this folder, imported once
from its area's `index.css`.

## Layout

```
fonts.css             self-hosted IBM Plex @font-face + metric fallbacks (nuxt.config.ts `css`, before main.css)
main.css              global entry (nuxt.config.ts `css`): tailwind, tokens, base/*, components/*
tailwind.css          Tailwind v4 utilities + theme.css (no Preflight)
theme.css             Tailwind theme = the --tilw-* tokens only (default palette/spacing are switched off)
tokens.css            design tokens (--tilw-*), light + dark via light-dark()
base/                 reset, typography, a11y (.sr-only, focus, reduced motion)
components/           the shared UI kit (components/ui/*): btn.css, field.css, dialog.css…  → components/index.css
features/<area>/      studio areas (editor, reader, studio, recordings, scripts, settings, link, ai, shell…) and admin
pages/landing/        the landing page (imported by pages/index.vue): tokens.css (--lp-*) + one file per section
vendor/               third-party skins (flatpickr)
```

Entries and who imports them:

| Entry | Imported by | Pages |
|---|---|---|
| `main.css` | `nuxt.config.ts` | all |
| `features/app.css` | `layouts/app.vue`, `layouts/reader.vue`, other studio layouts | `/app/**`, auth |
| `features/admin/index.css` | `layouts/admin.vue` | `/admin/**` |
| `pages/landing/index.css` | `pages/index.vue` | `/` |

## Cascade layers

`@layer tokens, base, components, features, pages, utilities;` (declared at the top of every entry, same order).
A later layer always wins over an earlier one, whatever the specificity, so an area can restyle a kit component without
`!important`, `:deep()` or long selectors. Put the import in the right layer in its entry:
`@import "./x.css" layer(features);`.

## Naming (BEM, prefixed)

- Block = component, with its prefix: `.ui-btn` (kit), `.adm-*` (admin), or a short component name (`.rec-view`).
- Element: `.block__part` — modifier: `.block--variant` — state: `.is-open`, `.is-active`, `.is-loading`.
- No bare generic classes (`.row`, `.bar`, `.card`, `.acts`, `.err`…): without scoping they would collide.
- Keyframes are prefixed too: `@keyframes transcribe-panel-pulse`.

## Nesting

Native CSS nesting — it does **not** concatenate like Sass, so `&--sm` / `&__part` don't work. Write:

```css
.ui-btn {
  @apply inline-flex items-center rounded-control px-24 type-control;

  &.ui-btn--sm { @apply px-16 type-label; }      /* modifier on the block */
  &:disabled { @apply bg-quiet text-muted; }     /* state */
  & .ui-btn__label { … }                         /* element */
}
```

## Tokens and @apply

- Use a token for every colour, spacing step, radius, font, shadow and z-index: `var(--tilw-*)`, or `@apply` with
  the token utilities from `theme.css`: `bg-paper text-muted border-subtle p-16 gap-8 rounded-card shadow-pop
  type-label z-menu font-lat`.
- Only exact values become tokens; a value that isn't on the scale stays as written (no rounding — pixel parity).
- Files imported by an entry must **not** use `@reference` (it can't sit inside `@layer`). Only a new standalone
  entry starts with `@reference "~/assets/css/tailwind.css";`.
- Logical properties only (`margin-inline-start`, `inset-inline-end`, `inline-size`): the app is RTL first.

## Where a component's CSS goes

| Component lives in | CSS file | Index it's imported from | Layer |
|---|---|---|---|
| `components/ui/*` | `components/<name>.css` | `components/index.css` | components |
| studio components (`components/<area>/*`) | `features/app/<area>/<name>.css` | `features/app/<area>/index.css` | features |
| studio pages (`pages/app/**`) | `features/app/pages/<name>.css` | `features/app/pages/index.css` | pages |
| public pages, `error.vue` | `features/app/public/<name>.css` | `features/app/public/index.css` | pages |
| studio layouts | `features/app/layouts/<name>.css` | `features/app/layouts/index.css` | features |
| mounted by `app.vue` on every page | `features/global/<name>.css` | `features/global/index.css` | features |
| admin (`layouts/admin.vue`, `pages/admin/**`, `components/admin/**`) | `features/admin/<name>.css` | `features/admin/index.css` | features / pages |
| landing | `pages/landing/<section>.css` | `pages/landing/index.css` | pages |

## Converting a scoped component (checklist)

1. Move the `<style scoped>` block into the file from the table above; delete the block; add the import line.
2. BEM-prefix every class and update the template (`class`, `:class`, script `querySelector`/`classList`, tests'
   `locator('.x')`). Element selectors (`p`, `svg`, `footer`) become classes or stay nested under the block.
3. `:deep(.x)` becomes a plain descendant selector in the parent's file.
4. Precedence changes when scoping goes away; check each of these:
   - A rule of the same component: keep the original rule order; a scoped selector was one attribute heavier, so
     compare specificities after renaming and reorder or nest when a different rule would win.
   - A parent restyling a child component (`.parent :deep(.child__x)`): the parent's selector must still win.
     Pages are in a higher layer than components and features, so their overrides always win. For a parent in the
     same layer as the child, make the selector strictly heavier (`.parent .child.child--x`).
   - CSS outside any layer beats every layer. The one exception is `components/plans-poster.css`
     (imported by `PlansPoster.vue`, shared by the landing and the upgrade sheet), which must win over the landing's
     section styles. Keep everything else layered (import
     every file with `layer(...)`), and never use a class name that is also a Tailwind utility (`grow`, `grid`,
     `inline`, `flex`…): the utilities layer is the highest.
5. Use the shared kit patterns where a copy is identical (`.ui-actions`, `.ui-card`, `.ui-chip`, `.ui-segbar`,
   `.ui-glass`, `.ui-meter`, `.ui-scrim`, `.ui-drawer`, text helpers). Each pattern file starts with an adoption table.
6. Tokens only for identical values; keyframes prefixed with the block; logical properties.

## Checking a change

`npm run test:visual` compares every screen (light/dark, ar/en, desktop/phone) with the committed snapshots.
A styling refactor must keep it green; update snapshots only for an intended visual change
(`npx playwright test visual --update-snapshots`).
