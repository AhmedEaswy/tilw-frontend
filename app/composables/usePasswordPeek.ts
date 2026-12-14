import type { InjectionKey } from 'vue'
import { peekState, type PeekField } from '~/utils/passwordPeek'

/**
 * Password fields tell the logo around them what they are doing, so it can watch the typing and shut its eyes while a
 * password is shown. A layout or page provides the link; UiField reports to it; LogoPeek reads it. Without a provider
 * nothing is reported and the logo stays still.
 */
type PeekFields = Map<string, PeekField>
const PEEK_FIELDS: InjectionKey<PeekFields> = Symbol('password-peek')

export function providePasswordPeek() {
  const fields = reactive(new Map()) as PeekFields
  provide(PEEK_FIELDS, fields)
  return fields
}

export function usePasswordPeekField(id: string, read: () => PeekField) {
  const fields = inject(PEEK_FIELDS, null)
  if (!fields) return
  watchEffect(() => fields.set(id, read()))
  onScopeDispose(() => fields.delete(id))
}

export function usePasswordPeek() {
  const fields = inject(PEEK_FIELDS, null)
  return computed(() => peekState(fields ? fields.values() : []))
}
