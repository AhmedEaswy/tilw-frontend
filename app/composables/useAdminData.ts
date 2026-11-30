import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { qk } from '~/services/query/keys'
import { getQueryClient } from '~/services/query/client'
import type { AdminPlan } from '~/services/types'

/**
 * Admin console data shared by several pages (replaces the old `useAdminStore`): the plans (plan filters and
 * dialogs), the audit action names, and the invite action (it changes both the invitations and the waitlist rows).
 */

/**
 * Every plan, cached under `qk.admin.plans` (plan actions invalidate it). `enabled: false` waits for `ensure()`;
 * `staleTime: 0` fetches again on every mount (the plans page edits them).
 */
export function useAdminPlans(opts: { enabled?: MaybeRefOrGetter<boolean>; staleTime?: number } = {}) {
  const services = useServices()
  const load = () => services.admin.plans()
  const res = useResource({ key: qk.admin.plans, load, enabled: () => toValue(opts.enabled ?? true), staleTime: opts.staleTime })
  return {
    ...res,
    list: computed(() => res.data.value ?? []),
    /** The cached plans, loading them first if needed (throws like the port). */
    ensure: () => getQueryClient().ensureQueryData({ queryKey: qk.admin.plans, queryFn: load }),
    /** The plans in the cache right now (`list` follows a tick later, e.g. just after an action's refetch). */
    current: () => getQueryClient().getQueryData<AdminPlan[]>(qk.admin.plans) ?? [],
  }
}

/** The audit log's action names with their target types, for the action filter. */
export function useAuditActions() {
  const services = useServices()
  const res = useResource({ key: qk.admin.auditActions, load: () => services.admin.auditActions() })
  return { ...res, list: computed(() => res.data.value ?? []) }
}

/** Invite an email: a new invitation, and the waitlist row (if any) turns "invited". */
export function useInvite() {
  const services = useServices()
  return useAction({ run: (email: string) => services.admin.invite({ email }), invalidate: [qk.admin.invitations, qk.admin.waitlistAll] })
}
