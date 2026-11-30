import { describe, expect, it } from 'vitest'
import { ref } from 'vue'
import { useDialogRef } from '~/composables/useDialogRef'

describe('useDialogRef', () => {
  it('is open while the target holds something', () => {
    const target = ref<{ id: string } | null>(null)
    const open = useDialogRef(target)
    expect(open.value).toBe(false)
    target.value = { id: 'a' }
    expect(open.value).toBe(true)
  })

  it('closing clears the target; opening through it does nothing', () => {
    const target = ref<string | null>('row-1')
    const open = useDialogRef(target)
    open.value = true
    expect(target.value).toBe('row-1')
    open.value = false
    expect(target.value).toBeNull()
    expect(open.value).toBe(false)
  })

  it('treats falsy values as closed, as the old `!!x.value` did', () => {
    const target = ref<string | null>('')
    expect(useDialogRef(target).value).toBe(false)
  })
})
