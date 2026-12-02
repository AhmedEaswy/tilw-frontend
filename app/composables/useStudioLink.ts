/**
 * Feature 004: the Connect phone panel and link requests shared by the reading studio pages (rehearse, record).
 * Opening the panel starts a link for this script when there isn't one yet; closing it hands focus back to the
 * masthead indicator. Requests (Figma L3) wait while the page says it is busy (`quiet`) or the panel is open.
 */
import type { Ref } from 'vue'
import type { LinkParty } from '~/services/types'

export type StudioLinkRequest
  = | { kind: 'remote'; name: string; expiresAt: null }
    | { kind: 'roles'; player: LinkParty; expiresAt: string }

/** The request to show in the masthead, or null (pure: the link store's waiting requests in, one request out). */
export function pickLinkRequest(
  s: { pendingRemote?: { name: string } | null; roleRequest?: { player: LinkParty; expiresAt: string } | null },
  hidden: boolean,
): StudioLinkRequest | null {
  if (hidden) return null
  if (s.pendingRemote) return { kind: 'remote', name: s.pendingRemote.name, expiresAt: null }
  const rr = s.roleRequest
  return rr ? { kind: 'roles', player: rr.player, expiresAt: rr.expiresAt } : null
}

export function useStudioLink(opts: {
  scriptId: Ref<string>
  /** True while requests wait (a countdown or a take). */
  quiet: () => boolean
  /** Runs before the panel opens (another docked panel closes). */
  beforeOpen?: () => void
}) {
  const link = useLinkStore()
  const open = ref(false)
  const panel = ref<{ focus: () => void }>()
  const button = ref<{ focus: () => void }>()

  function openLink() {
    opts.beforeOpen?.()
    open.value = true
    const id = opts.scriptId.value
    if (link.status === 'idle' || (link.status === 'ended' && link.link?.scriptId !== id)) void link.open(id)
    nextTick(() => panel.value?.focus())
  }
  function closeLink() {
    if (!open.value) return
    open.value = false
    if (link.status === 'ended') link.reset()
    nextTick(() => button.value?.focus())
  }
  function toggleLink() {
    if (open.value) closeLink()
    else openLink()
  }

  const request = computed(() => pickLinkRequest(
    { pendingRemote: link.pendingRemote, roleRequest: link.state?.roleRequest },
    open.value || opts.quiet(),
  ))
  const badge = computed(() => !!link.pendingRemote || !!link.state?.roleRequest)
  function acceptRequest() {
    if (request.value?.kind === 'remote') void link.acceptRemote().then((ok) => { if (!ok) openLink() })
    else void link.answerRoles(true)
  }
  function declineRequest() {
    if (request.value?.kind === 'remote') void link.declineRemote()
    else void link.answerRoles(false)
  }

  return { link, open, panel, button, openLink, closeLink, toggleLink, request, badge, acceptRequest, declineRequest }
}
