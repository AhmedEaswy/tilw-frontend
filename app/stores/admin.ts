import { defineStore } from 'pinia'
import type { AdminUserDetail } from '~/services/types'

/** The person open in the user detail. Every action answers the person's new state, which replaces `detail`. */
export const useAdminUserStore = defineStore('adminUser', () => {
  const detail = ref<AdminUserDetail | null>(null)
  const loading = ref(false)
  const error = ref<unknown>(null)
  /** The person no longer exists (deleted while the page was open). */
  const gone = ref(false)
  const busy = ref<string | null>(null)

  async function open(id: string) {
    if (detail.value?.id !== id) detail.value = null
    gone.value = false
    loading.value = true
    error.value = null
    try {
      detail.value = await useServices().admin.user(id)
    } catch (e) {
      if (isNotFound(e)) gone.value = true
      else error.value = e
    } finally {
      loading.value = false
    }
  }

  /** Runs an action; on success the answer (if a detail) replaces the person, then any refusal reloads them. */
  async function act<T>(name: string, fn: () => Promise<T>): Promise<T> {
    busy.value = name
    try {
      const out = await fn()
      if (out && typeof out === 'object' && 'limits' in (out as object) && 'plan' in (out as object)) detail.value = out as unknown as AdminUserDetail
      else if (detail.value) detail.value = await useServices().admin.user(detail.value.id)
      return out
    } catch (e) {
      if (isNotFound(e)) gone.value = true
      else if (detail.value) void open(detail.value.id)
      throw e
    } finally {
      busy.value = null
    }
  }

  return { detail, loading, error, gone, busy, open, act }
})

function isNotFound(e: unknown) {
  return !!e && typeof e === 'object' && (e as { code?: string }).code === 'not_found'
}
