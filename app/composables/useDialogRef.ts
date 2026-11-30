import { computed, type Ref, type WritableComputedRef } from 'vue'

/**
 * `v-model:open` for a dialog that shows while `target` holds something: open when it is set (truthy),
 * and closing the dialog clears it to null. Opening is done by setting `target` itself.
 */
export function useDialogRef<T>(target: Ref<T | null>): WritableComputedRef<boolean> {
  return computed({
    get: () => !!target.value,
    set: (v) => { if (!v) target.value = null },
  })
}
