// @vitest-environment happy-dom
/** Web issues that only show in what a component renders: the phone link history. */
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { computed, onMounted, ref, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import LinkHistory from '~/components/link/LinkHistory.vue'
import { linkEndText } from '~/utils/link'
import { relativeTime } from '~/utils/format'
import { uiGlobal } from './ui-mount'
import { useResource } from '~/composables/useResource'
import { useAction } from '~/composables/useAction'
import { getQueryClient } from '~/services/query/client'

const stubs = Object.fromEntries(
  ['UiButton', 'UiGlyph', 'UiSkeleton', 'SkeletonRegion', 'SkeletonRows', 'UiBanner', 'UiDialog', 'UiField', 'UiSelect', 'ProviderMark', 'AiMessage'].map(n => [n, true]),
)
// Auto-imports used in a template are read off the component instance, so they go in `mocks` as well.
const global = () => ({ ...uiGlobal(), stubs, mocks: { relativeTime } })

function stubNuxt(extra: Record<string, unknown>) {
  const all = { ref, computed, watch, onMounted, useId, useI18n, relativeTime, linkEndText, useResource, useAction, ...extra }
  for (const [k, v] of Object.entries(all)) vi.stubGlobal(k, v)
}
afterEach(() => {
  vi.unstubAllGlobals()
  getQueryClient().clear()
})

describe('phone link history', () => {
  const base = { scriptTitle: 'T', host: { kind: 'web', label: 'Chrome' }, lastUsedAt: new Date().toISOString(), pendingRemote: null, remote: null }

  it('does not show an ended link as waiting for a phone', async () => {
    const list = async () => [
      { ...base, id: 'a', state: 'ended', endReason: 'owner', endedAt: new Date().toISOString() },
      { ...base, id: 'b', state: 'waiting', endReason: null, endedAt: null },
    ]
    stubNuxt({ useServices: () => ({ links: { list } }), useErrorText: () => String, useLinkStore: () => ({}) })
    const w = mount(LinkHistory, { global: global() })
    for (let i = 0; i < 20 && !w.findAll('li').length; i++) await flushPromises()
    const [ended, waiting] = w.findAll('li').map(li => li.find('b').text())
    expect(ended).toBe('Phone link')
    expect(waiting).toBe('Waiting for a phone')
  })
})
