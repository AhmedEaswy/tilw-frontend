/** Whether people may add their own AI key. Off unless NUXT_PUBLIC_OWN_KEYS=true; the API's AI_OWN_KEYS must match. */
export function useOwnKeys(): boolean {
  return String(useRuntimeConfig().public.ownKeys) === 'true'
}
