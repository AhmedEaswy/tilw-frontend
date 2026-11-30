import { useMutation, type QueryKey } from '@tanstack/vue-query'
import { computed } from 'vue'
import { getQueryClient } from '~/services/query/client'

/**
 * A write (save, delete, approve…) with its busy and error state, refreshing the lists it affects:
 *
 *   const approve = useAction({ run: (id: string) => services.admin.approve(id), invalidate: [qk.admin.all] })
 *   await approve.run(id)          // throws on failure, like the port call
 *   // approve.busy.value, approve.error.value
 */
export function useAction<In, Out>(opts: {
  run: (input: In) => Promise<Out>
  /** Query key prefixes to refetch after success. */
  invalidate?: QueryKey[]
  onSuccess?: (out: Out, input: In) => void
}) {
  const qc = getQueryClient()
  const m = useMutation(
    {
      mutationFn: opts.run,
      onSuccess: async (out, input) => {
        opts.onSuccess?.(out, input)
        await Promise.all((opts.invalidate ?? []).map(queryKey => qc.invalidateQueries({ queryKey })))
      },
    },
    qc,
  )
  const busy = computed(() => m.isPending.value)
  const error = computed<unknown>(() => m.error.value)
  return { run: (input: In) => m.mutateAsync(input), busy, error, reset: m.reset }
}
