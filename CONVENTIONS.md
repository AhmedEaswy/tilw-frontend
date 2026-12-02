# Conventions

## Naming

- Components: PascalCase files, named by what they are (`TakeReview.vue`). Folders group by area; they don't prefix names.
- Composables: `useXxx.ts`, one exported `useXxx()`. Stores: `useXxxStore` in `stores/xxx.ts`.
- Utils: camelCase files of plain exported functions. Types and interfaces: PascalCase.
- Variables say what they hold (`laptopQuad`, not `QL`); short names only for tiny local scopes (`i`, `e`).

## Where logic lives

- **utils/**: pure logic. Same input, same output; no Vue reactivity, DOM or network. Unit-test it here.
- **stores/**: state shared across pages (Pinia).
- **composables/**: side effects (queries, timers, browser APIs, listeners), with cleanup on unmount.
- **components/pages**: thin. Render state, forward events, call a composable or store.
- **services/**: reached only through `useServices()`. Never import `services/http` or `services/mock` from the UI.

## Types

- Props and emits are typed: `defineProps<{ … }>()`, `defineEmits<{ … }>()`.
- No `any`; prefer `unknown` plus a narrowing check. Port data types live in `services/types.ts`.

## Style

- 2 spaces, single quotes, no semicolons. `npm run lint:fix` enforces it.
- Text shown to people comes from `i18n/` (ar and en), never hard-coded.

## Comments

- A comment explains **why** in plain words: the reason, the constraint, the trap avoided. Don't restate the code.
- A spec reference may follow the explanation, e.g. `(spec 004 FR-014)`, but is never the whole comment.
- No Figma node IDs in code.
